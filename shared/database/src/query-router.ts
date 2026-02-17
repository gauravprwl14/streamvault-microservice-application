import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { ReplicaPool } from './replica-client';

export interface QueryRouterOptions {
  /**
   * If true, always use master for this operation
   */
  forceMaster?: boolean;
  /**
   * If true, allow stale reads (default: true for read operations)
   */
  allowStaleReads?: boolean;
}

@Injectable()
export class QueryRouter {
  private readonly logger = new Logger(QueryRouter.name);
  private readCount = 0;
  private writeCount = 0;
  private replicaReadCount = 0;
  private masterReadCount = 0;

  constructor(
    private readonly masterClient: PrismaClient,
    private readonly replicaPool: ReplicaPool,
  ) {}

  /**
   * Get the appropriate client based on operation type
   */
  getClient(isReadOnly: boolean, options: QueryRouterOptions = {}): PrismaClient {
    if (!isReadOnly || options.forceMaster) {
      this.writeCount++;
      return this.masterClient;
    }

    this.readCount++;

    // Try to get a replica client
    const replicaClient = this.replicaPool.getReplicaClient();

    if (replicaClient) {
      this.replicaReadCount++;
      return replicaClient;
    }

    // Fallback to master if no replicas available
    this.masterReadCount++;
    this.logger.debug('No replicas available, falling back to master for read');
    return this.masterClient;
  }

  /**
   * Get the master client (for writes and transactions)
   */
  getMasterClient(): PrismaClient {
    this.writeCount++;
    return this.masterClient;
  }

  /**
   * Get a read replica client
   */
  getReadClient(options: QueryRouterOptions = {}): PrismaClient {
    return this.getClient(true, options);
  }

  /**
   * Get metrics for monitoring
   */
  getMetrics() {
    return {
      totalReads: this.readCount,
      totalWrites: this.writeCount,
      replicaReads: this.replicaReadCount,
      masterReads: this.masterReadCount,
      availableReplicas: this.replicaPool.getReplicaCount(),
      readDistribution: {
        replicaPercent:
          this.readCount > 0 ? ((this.replicaReadCount / this.readCount) * 100).toFixed(2) : '0',
        masterPercent:
          this.readCount > 0 ? ((this.masterReadCount / this.readCount) * 100).toFixed(2) : '0',
      },
    };
  }

  /**
   * Reset metrics (useful for testing)
   */
  resetMetrics() {
    this.readCount = 0;
    this.writeCount = 0;
    this.replicaReadCount = 0;
    this.masterReadCount = 0;
  }
}
