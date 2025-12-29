import { registerAs } from '@nestjs/config';

export interface AppConfig {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  serviceName: string;
  apiPrefix: string;
  cors: {
    enabled: boolean;
    origins: string[];
    credentials: boolean;
  };
  swagger: {
    enabled: boolean;
    title: string;
    description: string;
    version: string;
    path: string;
  };
  rateLimit: {
    ttl: number;
    limit: number;
  };
  multiTenancy: {
    enabled: boolean;
    defaultTenantId: string;
  };
}

export default registerAs(
  'app',
  (): AppConfig => ({
    nodeEnv: (process.env.NODE_ENV as any) || 'development',
    port: parseInt(process.env.PORT || '3000', 10),
    serviceName: process.env.SERVICE_NAME || 'streamvault-service',
    apiPrefix: process.env.API_PREFIX || 'api',
    cors: {
      enabled: process.env.CORS_ENABLED !== 'false',
      origins: process.env.CORS_ORIGINS?.split(',') || ['*'],
      credentials: process.env.CORS_CREDENTIALS === 'true',
    },
    swagger: {
      enabled: process.env.SWAGGER_ENABLED !== 'false',
      title: process.env.SWAGGER_TITLE || 'StreamVault API',
      description: process.env.SWAGGER_DESCRIPTION || 'StreamVault Microservices API Documentation',
      version: process.env.SWAGGER_VERSION || '1.0.0',
      path: process.env.SWAGGER_PATH || 'api/docs',
    },
    rateLimit: {
      ttl: parseInt(process.env.RATE_LIMIT_TTL || '60', 10),
      limit: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
    },
    multiTenancy: {
      enabled: process.env.MULTI_TENANCY_ENABLED === 'true',
      defaultTenantId: process.env.DEFAULT_TENANT_ID || 'default',
    },
  }),
);
