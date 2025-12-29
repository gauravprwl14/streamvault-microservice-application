import { registerAs } from '@nestjs/config';

export interface DatabaseConfig {
  // Master database (writes)
  master: {
    url: string;
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
  };

  // Read replicas
  replicas: {
    url: string;
    host: string;
    port: number;
  }[];

  // Connection pool settings
  pool: {
    min: number;
    max: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
  };

  // Prisma specific
  prisma: {
    logLevel: ('query' | 'info' | 'warn' | 'error')[];
    errorFormat: 'pretty' | 'colorless' | 'minimal';
  };
}

export default registerAs(
  'database',
  (): DatabaseConfig => ({
    master: {
      url: process.env.DATABASE_URL || 'postgresql://streamvault:streamvault123@pgbouncer:5432/streamvault',
      host: process.env.DB_MASTER_HOST || 'pgbouncer',
      port: parseInt(process.env.DB_MASTER_PORT || '5432', 10),
      username: process.env.DB_USERNAME || 'streamvault',
      password: process.env.DB_PASSWORD || 'streamvault123',
      database: process.env.DB_NAME || 'streamvault',
    },
    replicas: [
      {
        url: process.env.DATABASE_READ_URL_1 || 'postgresql://streamvault:streamvault123@postgres-replica1:5432/streamvault',
        host: process.env.DB_REPLICA1_HOST || 'postgres-replica1',
        port: parseInt(process.env.DB_REPLICA1_PORT || '5432', 10),
      },
      {
        url: process.env.DATABASE_READ_URL_2 || 'postgresql://streamvault:streamvault123@postgres-replica2:5432/streamvault',
        host: process.env.DB_REPLICA2_HOST || 'postgres-replica2',
        port: parseInt(process.env.DB_REPLICA2_PORT || '5432', 10),
      },
    ],
    pool: {
      min: parseInt(process.env.DB_POOL_MIN || '2', 10),
      max: parseInt(process.env.DB_POOL_MAX || '10', 10),
      idleTimeoutMillis: parseInt(process.env.DB_POOL_IDLE_TIMEOUT || '30000', 10),
      connectionTimeoutMillis: parseInt(process.env.DB_POOL_CONNECTION_TIMEOUT || '10000', 10),
    },
    prisma: {
      logLevel: (process.env.DB_LOG_LEVEL?.split(',') as any) || ['error', 'warn'],
      errorFormat: (process.env.DB_ERROR_FORMAT as any) || 'colorless',
    },
  }),
);
