import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Metadata key for read replica decorator
 */
export const READ_REPLICA_KEY = 'read_replica';
export const FORCE_MASTER_KEY = 'force_master';

/**
 * Decorator to mark a method as using read replica
 * Use this on controller methods or service methods that only perform read operations
 *
 * @example
 * ```typescript
 * @ReadReplica()
 * async findAll() {
 *   return this.userRepository.findMany();
 * }
 * ```
 */
export const ReadReplica = () => SetMetadata(READ_REPLICA_KEY, true);

/**
 * Decorator to force using master even for read operations
 * Useful when you need strongly consistent reads
 *
 * @example
 * ```typescript
 * @ForceMaster()
 * async findByIdAfterUpdate(id: string) {
 *   return this.userRepository.findUnique({ where: { id } });
 * }
 * ```
 */
export const ForceMaster = () => SetMetadata(FORCE_MASTER_KEY, true);

/**
 * Parameter decorator to inject the appropriate Prisma client based on operation type
 * Automatically routes reads to replicas and writes to master
 *
 * @example
 * ```typescript
 * @Get(':id')
 * async findOne(
 *   @Param('id') id: string,
 *   @DbClient() prisma: PrismaClient,
 * ) {
 *   return prisma.user.findUnique({ where: { id } });
 * }
 * ```
 */
export const DbClient = createParamDecorator(
  (data: { forceMaster?: boolean } | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();

    // Determine if this should use replica or master
    // GET requests default to replica, others default to master
    const method = request.method;
    const isReadOperation = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';

    // Store the routing decision in request for interceptors/middleware
    request.dbRoutingInfo = {
      isReadOperation,
      forceMaster: data?.forceMaster ?? false,
    };

    return {
      isReadOperation,
      forceMaster: data?.forceMaster ?? false,
    };
  },
);

/**
 * Interface for repository methods that support read/write splitting
 */
export interface ReadWriteSplitRepository<T> {
  /**
   * Read operations (use replica when available)
   */
  findUnique(args: any): Promise<T | null>;
  findFirst(args?: any): Promise<T | null>;
  findMany(args?: any): Promise<T[]>;
  count(args?: any): Promise<number>;
  aggregate(args: any): Promise<any>;
  groupBy(args: any): Promise<any>;

  /**
   * Write operations (always use master)
   */
  create(args: any): Promise<T>;
  createMany(args: any): Promise<{ count: number }>;
  update(args: any): Promise<T>;
  updateMany(args: any): Promise<{ count: number }>;
  upsert(args: any): Promise<T>;
  delete(args: any): Promise<T>;
  deleteMany(args?: any): Promise<{ count: number }>;
}
