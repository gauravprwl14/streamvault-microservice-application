import { Module, DynamicModule, Global, Provider } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis, { Cluster, ClusterOptions, RedisOptions } from 'ioredis';

export const REDIS_CLIENT = 'REDIS_CLIENT';
export const REDIS_SUBSCRIBER = 'REDIS_SUBSCRIBER';
export const REDIS_PUBLISHER = 'REDIS_PUBLISHER';

export interface RedisModuleOptions {
  isGlobal?: boolean;
  useCluster?: boolean;
}

@Global()
@Module({})
export class RedisModule {
  static forRoot(options: RedisModuleOptions = {}): DynamicModule {
    const { isGlobal = true } = options;

    const redisClientProvider: Provider = {
      provide: REDIS_CLIENT,
      useFactory: (configService: ConfigService) => {
        return RedisModule.createClient(configService, 'client');
      },
      inject: [ConfigService],
    };

    const redisSubscriberProvider: Provider = {
      provide: REDIS_SUBSCRIBER,
      useFactory: (configService: ConfigService) => {
        return RedisModule.createClient(configService, 'subscriber');
      },
      inject: [ConfigService],
    };

    const redisPublisherProvider: Provider = {
      provide: REDIS_PUBLISHER,
      useFactory: (configService: ConfigService) => {
        return RedisModule.createClient(configService, 'publisher');
      },
      inject: [ConfigService],
    };

    return {
      module: RedisModule,
      imports: [ConfigModule],
      providers: [redisClientProvider, redisSubscriberProvider, redisPublisherProvider],
      exports: [REDIS_CLIENT, REDIS_SUBSCRIBER, REDIS_PUBLISHER],
      global: isGlobal,
    };
  }

  private static createClient(
    configService: ConfigService,
    type: 'client' | 'subscriber' | 'publisher',
  ): Redis | Cluster {
    const clusterEnabled = configService.get<boolean>('redis.cluster.enabled', false);
    const keyPrefix = configService.get<string>('redis.options.keyPrefix', 'streamvault:');

    if (clusterEnabled) {
      return RedisModule.createClusterClient(configService, type, keyPrefix);
    }

    return RedisModule.createStandaloneClient(configService, type, keyPrefix);
  }

  private static createClusterClient(
    configService: ConfigService,
    type: string,
    keyPrefix: string,
  ): Cluster {
    const nodes = configService.get<{ host: string; port: number }[]>('redis.cluster.nodes', [
      { host: 'redis-node1', port: 6379 },
      { host: 'redis-node2', port: 6380 },
      { host: 'redis-node3', port: 6381 },
    ]);

    const clusterOptions: ClusterOptions = {
      redisOptions: {
        keyPrefix,
        maxRetriesPerRequest: configService.get<number>('redis.options.maxRetriesPerRequest', 3),
        enableReadyCheck: configService.get<boolean>('redis.options.enableReadyCheck', true),
        enableOfflineQueue: configService.get<boolean>('redis.options.enableOfflineQueue', false),
        lazyConnect: configService.get<boolean>('redis.options.lazyConnect', false),
      },
      clusterRetryStrategy: (times: number) => {
        if (times > 10) {
          console.error(`[Redis Cluster ${type}] Max retries reached, giving up`);
          return null;
        }
        const delay = Math.min(times * 100, 3000);
        console.log(`[Redis Cluster ${type}] Retrying connection (attempt ${times}), delay: ${delay}ms`);
        return delay;
      },
      maxRedirections: configService.get<number>('redis.cluster.options.maxRedirections', 16),
      retryDelayOnFailover: configService.get<number>('redis.cluster.options.retryDelayOnFailover', 100),
      retryDelayOnClusterDown: configService.get<number>('redis.cluster.options.retryDelayOnClusterDown', 300),
      scaleReads: 'slave',
      enableReadyCheck: true,
    };

    const cluster = new Cluster(nodes, clusterOptions);

    cluster.on('connect', () => {
      console.log(`[Redis Cluster ${type}] Connected`);
    });

    cluster.on('ready', () => {
      console.log(`[Redis Cluster ${type}] Ready`);
    });

    cluster.on('error', (err) => {
      console.error(`[Redis Cluster ${type}] Error:`, err.message);
    });

    cluster.on('close', () => {
      console.warn(`[Redis Cluster ${type}] Connection closed`);
    });

    cluster.on('reconnecting', () => {
      console.log(`[Redis Cluster ${type}] Reconnecting...`);
    });

    cluster.on('+node', (node) => {
      console.log(`[Redis Cluster ${type}] Node added:`, node.options.host, node.options.port);
    });

    cluster.on('-node', (node) => {
      console.log(`[Redis Cluster ${type}] Node removed:`, node.options.host, node.options.port);
    });

    return cluster;
  }

  private static createStandaloneClient(
    configService: ConfigService,
    type: string,
    keyPrefix: string,
  ): Redis {
    const options: RedisOptions = {
      host: configService.get<string>('redis.standalone.host', 'redis-node1'),
      port: configService.get<number>('redis.standalone.port', 6379),
      password: configService.get<string>('redis.standalone.password'),
      db: configService.get<number>('redis.standalone.db', 0),
      keyPrefix,
      maxRetriesPerRequest: configService.get<number>('redis.options.maxRetriesPerRequest', 3),
      enableReadyCheck: configService.get<boolean>('redis.options.enableReadyCheck', true),
      enableOfflineQueue: configService.get<boolean>('redis.options.enableOfflineQueue', false),
      lazyConnect: configService.get<boolean>('redis.options.lazyConnect', false),
      retryStrategy: (times: number) => {
        if (times > 10) {
          console.error(`[Redis Standalone ${type}] Max retries reached, giving up`);
          return null;
        }
        const delay = Math.min(times * 100, 3000);
        console.log(`[Redis Standalone ${type}] Retrying connection (attempt ${times}), delay: ${delay}ms`);
        return delay;
      },
    };

    const client = new Redis(options);

    client.on('connect', () => {
      console.log(`[Redis Standalone ${type}] Connected`);
    });

    client.on('ready', () => {
      console.log(`[Redis Standalone ${type}] Ready`);
    });

    client.on('error', (err) => {
      console.error(`[Redis Standalone ${type}] Error:`, err.message);
    });

    client.on('close', () => {
      console.warn(`[Redis Standalone ${type}] Connection closed`);
    });

    client.on('reconnecting', () => {
      console.log(`[Redis Standalone ${type}] Reconnecting...`);
    });

    return client;
  }
}
