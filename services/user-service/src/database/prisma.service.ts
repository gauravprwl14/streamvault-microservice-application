import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { readReplicas } from '@prisma/extension-read-replicas';

interface ReplicaHealth {
  url: string;
  healthy: boolean;
  consecutiveFailures: number;
  lastChecked: Date;
  circuitOpen: boolean;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private primaryClient: PrismaClient;
  private extendedClient: PrismaClient;
  private replicaUrls: string[];
  private replicaHealth: Map<string, ReplicaHealth>;
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private readonly circuitBreakerThreshold: number;
  private readonly healthCheckIntervalMs: number;

  constructor(private configService: ConfigService) {
    const logLevel = configService.get<string>('DB_LOG_LEVEL', 'error,warn').split(',') as any;

    super({
      datasources: {
        db: {
          url: configService.get<string>('DATABASE_URL'),
        },
      },
      log: logLevel,
      errorFormat: 'colorless',
    });

    // Store primary client reference
    this.primaryClient = this;

    // Get replica URLs from config
    this.replicaUrls = [
      configService.get<string>('DATABASE_REPLICA_1_URL'),
      configService.get<string>('DATABASE_REPLICA_2_URL'),
    ].filter((url): url is string => Boolean(url));

    // Initialize health tracking
    this.replicaHealth = new Map();
    this.replicaUrls.forEach((url) => {
      this.replicaHealth.set(url, {
        url,
        healthy: true,
        consecutiveFailures: 0,
        lastChecked: new Date(),
        circuitOpen: false,
      });
    });

    // Circuit breaker configuration
    this.circuitBreakerThreshold = configService.get<number>(
      'REPLICA_CIRCUIT_BREAKER_THRESHOLD',
      5,
    );
    this.healthCheckIntervalMs = configService.get<number>(
      'REPLICA_HEALTH_CHECK_INTERVAL_MS',
      30000,
    );

    // Extend with read replicas if replicas are configured
    if (this.replicaUrls.length > 0) {
      this.extendedClient = this.primaryClient.$extends(
        readReplicas({
          url: this.replicaUrls,
        }),
      ) as PrismaClient;
      this.logger.log(`🔄 Configured ${this.replicaUrls.length} read replicas`);
    } else {
      this.extendedClient = this.primaryClient;
      this.logger.warn('⚠️ No read replicas configured - all queries will use primary database');
    }
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('✅ Database connected successfully');

      // Start health checks for replicas
      if (this.replicaUrls.length > 0) {
        this.startHealthChecks();
      }
    } catch (error) {
      this.logger.error('❌ Database connection failed', error);
      throw error;
    }
  }

  async onModuleDestroy() {
    // Stop health checks
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }

    await this.$disconnect();
    this.logger.log('Database disconnected');
  }

  /**
   * Get read client (uses replicas if available and healthy, falls back to primary)
   */
  getReadClient(): PrismaClient {
    // Check if any replicas are healthy
    const hasHealthyReplicas = Array.from(this.replicaHealth.values()).some(
      (health) => health.healthy && !health.circuitOpen,
    );

    if (hasHealthyReplicas) {
      return this.extendedClient;
    }

    // Fallback to primary if all replicas are unhealthy
    this.logger.warn('⚠️ All replicas unhealthy, falling back to primary for read query');
    return this.primaryClient;
  }

  /**
   * Get write client (always uses primary)
   */
  getWriteClient(): PrismaClient {
    return this.primaryClient;
  }

  /**
   * Start periodic health checks for replicas
   */
  private startHealthChecks() {
    this.logger.log(`🏥 Starting replica health checks (interval: ${this.healthCheckIntervalMs}ms)`);

    this.healthCheckInterval = setInterval(async () => {
      await this.checkReplicaHealth();
    }, this.healthCheckIntervalMs);

    // Run initial health check immediately
    this.checkReplicaHealth().catch((err) => {
      this.logger.error('Initial health check failed:', err);
    });
  }

  /**
   * Check health of all replicas
   */
  private async checkReplicaHealth() {
    for (const url of this.replicaUrls) {
      const health = this.replicaHealth.get(url);
      if (!health) continue;

      try {
        // Create a temporary client for this replica
        const replicaClient = new PrismaClient({
          datasources: {
            db: { url },
          },
        });

        // Simple health check query
        await replicaClient.$queryRaw`SELECT 1`;
        await replicaClient.$disconnect();

        // Reset failures on success
        if (!health.healthy || health.circuitOpen) {
          this.logger.log(`✅ Replica recovered: ${this.maskUrl(url)}`);
        }

        health.healthy = true;
        health.consecutiveFailures = 0;
        health.circuitOpen = false;
        health.lastChecked = new Date();
      } catch (error) {
        health.consecutiveFailures++;
        health.lastChecked = new Date();

        // Open circuit breaker if threshold exceeded
        if (health.consecutiveFailures >= this.circuitBreakerThreshold && !health.circuitOpen) {
          health.circuitOpen = true;
          health.healthy = false;
          this.logger.error(
            `🚨 Circuit breaker OPEN for replica: ${this.maskUrl(url)} (${health.consecutiveFailures} consecutive failures)`,
          );
        } else if (health.healthy) {
          health.healthy = false;
          this.logger.warn(
            `⚠️ Replica unhealthy: ${this.maskUrl(url)} (${health.consecutiveFailures} failures)`,
          );
        }
      }
    }
  }

  /**
   * Mask sensitive parts of database URL for logging
   */
  private maskUrl(url: string): string {
    try {
      const parsed = new URL(url);
      return `${parsed.protocol}//*****:*****@${parsed.host}${parsed.pathname}`;
    } catch {
      return 'invalid-url';
    }
  }

  /**
   * Get replica health status (for monitoring/debugging)
   */
  getReplicaHealth(): Record<string, Omit<ReplicaHealth, 'url'>> {
    const status: Record<string, Omit<ReplicaHealth, 'url'>> = {};
    this.replicaHealth.forEach((health, url) => {
      const maskedUrl = this.maskUrl(url);
      status[maskedUrl] = {
        healthy: health.healthy,
        consecutiveFailures: health.consecutiveFailures,
        lastChecked: health.lastChecked,
        circuitOpen: health.circuitOpen,
      };
    });
    return status;
  }

  /**
   * Clean database (for testing)
   */
  async cleanDatabase() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clean database in production');
    }

    const models = Reflect.ownKeys(this).filter((key) => typeof key === 'string' && key[0] !== '_');

    return Promise.all(models.map((modelKey) => (this as any)[modelKey].deleteMany()));
  }
}
