import { registerAs } from '@nestjs/config';

export interface RedisConfig {
  // Cluster mode
  cluster: {
    enabled: boolean;
    nodes: {
      host: string;
      port: number;
    }[];
    options: {
      maxRedirections: number;
      retryDelayOnFailover: number;
      retryDelayOnClusterDown: number;
    };
  };

  // Single instance mode (for development)
  standalone: {
    host: string;
    port: number;
    password?: string;
    db: number;
  };

  // Common options
  options: {
    maxRetriesPerRequest: number;
    enableReadyCheck: boolean;
    enableOfflineQueue: boolean;
    lazyConnect: boolean;
    keyPrefix?: string;
  };

  // TTL defaults (in seconds)
  ttl: {
    session: number;
    userPresence: number;
    chatCache: number;
    streamMetadata: number;
    featureFlags: number;
  };
}

export default registerAs(
  'redis',
  (): RedisConfig => ({
    cluster: {
      enabled: process.env.REDIS_CLUSTER_ENABLED === 'true',
      nodes: [
        {
          host: process.env.REDIS_NODE1_HOST || 'redis-node1',
          port: parseInt(process.env.REDIS_NODE1_PORT || '6379', 10),
        },
        {
          host: process.env.REDIS_NODE2_HOST || 'redis-node2',
          port: parseInt(process.env.REDIS_NODE2_PORT || '6380', 10),
        },
        {
          host: process.env.REDIS_NODE3_HOST || 'redis-node3',
          port: parseInt(process.env.REDIS_NODE3_PORT || '6381', 10),
        },
      ],
      options: {
        maxRedirections: 16,
        retryDelayOnFailover: 100,
        retryDelayOnClusterDown: 300,
      },
    },
    standalone: {
      host: process.env.REDIS_HOST || 'redis-node1',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0', 10),
    },
    options: {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      enableOfflineQueue: false,
      lazyConnect: false,
      keyPrefix: process.env.REDIS_KEY_PREFIX || 'streamvault:',
    },
    ttl: {
      session: 86400, // 24 hours
      userPresence: 30, // 30 seconds
      chatCache: 3600, // 1 hour
      streamMetadata: 300, // 5 minutes
      featureFlags: 300, // 5 minutes
    },
  }),
);
