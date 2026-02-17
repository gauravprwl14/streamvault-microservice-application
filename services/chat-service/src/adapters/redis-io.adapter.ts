import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export class RedisIoAdapter extends IoAdapter {
  private readonly logger = new Logger(RedisIoAdapter.name);
  private adapterConstructor: ReturnType<typeof createAdapter> | null = null;

  constructor(
    app: INestApplication,
    private readonly configService: ConfigService,
  ) {
    super(app);
  }

  async connectToRedis(): Promise<void> {
    const clusterEnabled = this.configService.get<boolean>('REDIS_CLUSTER_ENABLED', false);

    if (clusterEnabled) {
      // For cluster mode, use the first node as pub/sub endpoint
      // Socket.IO Redis adapter works with standalone Redis for pub/sub
      const host = this.configService.get<string>('REDIS_NODE1_HOST', 'redis-node1');
      const port = this.configService.get<number>('REDIS_NODE1_PORT', 6379);

      const pubClient = createClient({ url: `redis://${host}:${port}` });
      const subClient = pubClient.duplicate();

      await Promise.all([pubClient.connect(), subClient.connect()]);

      this.adapterConstructor = createAdapter(pubClient, subClient);
      this.logger.log(`Connected to Redis cluster node for WebSocket pub/sub: ${host}:${port}`);
    } else {
      const host = this.configService.get<string>('REDIS_HOST', 'redis-node1');
      const port = this.configService.get<number>('REDIS_PORT', 6379);

      const pubClient = createClient({ url: `redis://${host}:${port}` });
      const subClient = pubClient.duplicate();

      await Promise.all([pubClient.connect(), subClient.connect()]);

      this.adapterConstructor = createAdapter(pubClient, subClient);
      this.logger.log(`Connected to Redis for WebSocket pub/sub: ${host}:${port}`);
    }
  }

  createIOServer(port: number, options?: ServerOptions): any {
    const server = super.createIOServer(port, {
      ...options,
      cors: {
        origin: this.configService.get<string>('CORS_ORIGIN', '*').split(','),
        credentials: this.configService.get<boolean>('CORS_CREDENTIALS', true),
        methods: ['GET', 'POST'],
      },
      pingInterval: 25000,
      pingTimeout: 20000,
      transports: ['websocket', 'polling'],
    });

    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
      this.logger.log('Socket.IO Redis adapter configured');
    }

    return server;
  }
}
