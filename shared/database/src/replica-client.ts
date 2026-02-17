import { PrismaClient } from '@prisma/client';
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ReplicaConfig {
  url: string;
  host: string;
  port: number;
}

@Injectable()
export class ReplicaPrismaClient extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReplicaPrismaClient.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly replicaIndex: number = 0,
  ) {
    const replicas = configService.get<ReplicaConfig[]>('database.replicas', []);
    const replica = replicas[replicaIndex];

    if (!replica) {
      throw new Error(`Replica ${replicaIndex} not configured`);
    }

    const logLevel = configService.get<string>('DB_LOG_LEVEL', 'error,warn').split(',') as any;

    super({
      datasources: {
        db: {
          url: replica.url,
        },
      },
      log: logLevel,
      errorFormat: 'colorless',
    });
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log(`✅ Replica ${this.replicaIndex} connected successfully`);
    } catch (error) {
      this.logger.error(`❌ Replica ${this.replicaIndex} connection failed`, error);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log(`Replica ${this.replicaIndex} disconnected`);
  }
}

@Injectable()
export class ReplicaPool implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReplicaPool.name);
  private replicas: PrismaClient[] = [];
  private currentIndex = 0;
  private healthyReplicas: Set<number> = new Set();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    const replicaConfigs = this.configService.get<ReplicaConfig[]>('database.replicas', []);

    if (replicaConfigs.length === 0) {
      this.logger.warn('No read replicas configured, falling back to master for reads');
      return;
    }

    for (let i = 0; i < replicaConfigs.length; i++) {
      const replica = replicaConfigs[i];
      try {
        const client = new PrismaClient({
          datasources: {
            db: {
              url: replica.url,
            },
          },
          log: ['error', 'warn'],
          errorFormat: 'colorless',
        });

        await client.$connect();
        this.replicas.push(client);
        this.healthyReplicas.add(i);
        this.logger.log(`✅ Replica ${i} (${replica.host}:${replica.port}) connected`);
      } catch (error) {
        this.logger.error(`❌ Failed to connect to replica ${i} (${replica.host}:${replica.port})`, error);
      }
    }

    if (this.replicas.length === 0) {
      this.logger.warn('No replicas could be connected, reads will use master');
    } else {
      this.logger.log(`Replica pool initialized with ${this.replicas.length} replicas`);
    }

    // Start health check interval
    this.startHealthCheck();
  }

  async onModuleDestroy() {
    await Promise.all(this.replicas.map((r) => r.$disconnect()));
    this.logger.log('All replicas disconnected');
  }

  /**
   * Get a replica client using round-robin selection
   */
  getReplicaClient(): PrismaClient | null {
    if (this.healthyReplicas.size === 0) {
      return null;
    }

    const healthyIndices = Array.from(this.healthyReplicas);
    this.currentIndex = (this.currentIndex + 1) % healthyIndices.length;
    return this.replicas[healthyIndices[this.currentIndex]];
  }

  /**
   * Check if any replicas are available
   */
  hasReplicas(): boolean {
    return this.healthyReplicas.size > 0;
  }

  /**
   * Get replica count
   */
  getReplicaCount(): number {
    return this.healthyReplicas.size;
  }

  private startHealthCheck() {
    setInterval(async () => {
      for (let i = 0; i < this.replicas.length; i++) {
        try {
          await this.replicas[i].$queryRaw`SELECT 1`;
          if (!this.healthyReplicas.has(i)) {
            this.healthyReplicas.add(i);
            this.logger.log(`Replica ${i} recovered`);
          }
        } catch {
          if (this.healthyReplicas.has(i)) {
            this.healthyReplicas.delete(i);
            this.logger.warn(`Replica ${i} is unhealthy`);
          }
        }
      }
    }, 30000); // Check every 30 seconds
  }
}
