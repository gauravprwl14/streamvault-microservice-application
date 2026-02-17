import { PrismaClient } from '@prisma/client';
import { QueryRouter } from './query-router';
import { Logger } from '@nestjs/common';

/**
 * Abstract base repository with read/write splitting support
 * Extend this class to create repositories that automatically route
 * read operations to replicas and write operations to master
 *
 * @example
 * ```typescript
 * @Injectable()
 * export class UserRepository extends BaseRepository<User, 'user'> {
 *   constructor(queryRouter: QueryRouter) {
 *     super(queryRouter, 'user');
 *   }
 *
 *   async findByEmail(email: string) {
 *     return this.findFirst({ where: { email } });
 *   }
 * }
 * ```
 */
export abstract class BaseRepository<T, ModelName extends string> {
  protected readonly logger: Logger;

  constructor(
    protected readonly queryRouter: QueryRouter,
    protected readonly modelName: ModelName,
  ) {
    this.logger = new Logger(`${this.constructor.name}`);
  }

  /**
   * Get the Prisma model for read operations
   */
  protected get readModel(): any {
    const client = this.queryRouter.getReadClient();
    return (client as any)[this.modelName];
  }

  /**
   * Get the Prisma model for write operations
   */
  protected get writeModel(): any {
    const client = this.queryRouter.getMasterClient();
    return (client as any)[this.modelName];
  }

  /**
   * Get master client for transactions
   */
  protected get masterClient(): PrismaClient {
    return this.queryRouter.getMasterClient();
  }

  // Read operations (use replica)
  async findUnique(args: any): Promise<T | null> {
    return this.readModel.findUnique(args);
  }

  async findUniqueOrThrow(args: any): Promise<T> {
    return this.readModel.findUniqueOrThrow(args);
  }

  async findFirst(args?: any): Promise<T | null> {
    return this.readModel.findFirst(args);
  }

  async findFirstOrThrow(args?: any): Promise<T> {
    return this.readModel.findFirstOrThrow(args);
  }

  async findMany(args?: any): Promise<T[]> {
    return this.readModel.findMany(args);
  }

  async count(args?: any): Promise<number> {
    return this.readModel.count(args);
  }

  async aggregate(args: any): Promise<any> {
    return this.readModel.aggregate(args);
  }

  async groupBy(args: any): Promise<any> {
    return this.readModel.groupBy(args);
  }

  // Write operations (always use master)
  async create(args: any): Promise<T> {
    return this.writeModel.create(args);
  }

  async createMany(args: any): Promise<{ count: number }> {
    return this.writeModel.createMany(args);
  }

  async update(args: any): Promise<T> {
    return this.writeModel.update(args);
  }

  async updateMany(args: any): Promise<{ count: number }> {
    return this.writeModel.updateMany(args);
  }

  async upsert(args: any): Promise<T> {
    return this.writeModel.upsert(args);
  }

  async delete(args: any): Promise<T> {
    return this.writeModel.delete(args);
  }

  async deleteMany(args?: any): Promise<{ count: number }> {
    return this.writeModel.deleteMany(args);
  }

  /**
   * Execute a transaction (always uses master)
   */
  async transaction<R>(fn: (prisma: PrismaClient) => Promise<R>): Promise<R> {
    return this.masterClient.$transaction(fn);
  }

  /**
   * Execute raw read query (uses replica)
   */
  async queryRaw<R>(query: TemplateStringsArray, ...values: any[]): Promise<R> {
    const client = this.queryRouter.getReadClient();
    return client.$queryRaw(query, ...values);
  }

  /**
   * Execute raw write query (uses master)
   */
  async executeRaw(query: TemplateStringsArray, ...values: any[]): Promise<number> {
    return this.masterClient.$executeRaw(query, ...values);
  }

  /**
   * Force read from master (for strongly consistent reads after writes)
   */
  async findUniqueMaster(args: any): Promise<T | null> {
    return this.writeModel.findUnique(args);
  }

  async findFirstMaster(args?: any): Promise<T | null> {
    return this.writeModel.findFirst(args);
  }

  async findManyMaster(args?: any): Promise<T[]> {
    return this.writeModel.findMany(args);
  }
}
