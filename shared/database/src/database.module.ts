import { Module, DynamicModule, Global, Provider, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { ReplicaPool } from './replica-client';
import { QueryRouter } from './query-router';

export const MASTER_PRISMA = 'MASTER_PRISMA';
export const READ_PRISMA = 'READ_PRISMA';
export const QUERY_ROUTER = 'QUERY_ROUTER';
export const REPLICA_POOL = 'REPLICA_POOL';

export interface DatabaseModuleOptions {
  isGlobal?: boolean;
}

@Global()
@Module({})
export class DatabaseModule {
  private static readonly logger = new Logger(DatabaseModule.name);

  static forRoot(options: DatabaseModuleOptions = {}): DynamicModule {
    const { isGlobal = true } = options;

    const masterPrismaProvider: Provider = {
      provide: MASTER_PRISMA,
      useFactory: async (configService: ConfigService) => {
        const masterUrl = configService.get<string>('database.master.url');
        const logLevel = configService.get<string>('DB_LOG_LEVEL', 'error,warn').split(',') as any;

        const client = new PrismaClient({
          datasources: {
            db: {
              url: masterUrl,
            },
          },
          log: logLevel,
          errorFormat: 'colorless',
        });

        await client.$connect();
        this.logger.log('✅ Master database connected');

        return client;
      },
      inject: [ConfigService],
    };

    const replicaPoolProvider: Provider = {
      provide: REPLICA_POOL,
      useFactory: async (configService: ConfigService) => {
        const pool = new ReplicaPool(configService);
        await pool.onModuleInit();
        return pool;
      },
      inject: [ConfigService],
    };

    const queryRouterProvider: Provider = {
      provide: QUERY_ROUTER,
      useFactory: (masterClient: PrismaClient, replicaPool: ReplicaPool) => {
        return new QueryRouter(masterClient, replicaPool);
      },
      inject: [MASTER_PRISMA, REPLICA_POOL],
    };

    // Convenience provider for read operations
    const readPrismaProvider: Provider = {
      provide: READ_PRISMA,
      useFactory: (queryRouter: QueryRouter) => {
        return queryRouter.getReadClient();
      },
      inject: [QUERY_ROUTER],
    };

    return {
      module: DatabaseModule,
      imports: [ConfigModule],
      providers: [
        masterPrismaProvider,
        replicaPoolProvider,
        queryRouterProvider,
        readPrismaProvider,
      ],
      exports: [MASTER_PRISMA, REPLICA_POOL, QUERY_ROUTER, READ_PRISMA],
      global: isGlobal,
    };
  }
}
