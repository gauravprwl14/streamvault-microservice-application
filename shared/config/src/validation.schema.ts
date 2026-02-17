import * as Joi from 'joi';

export const validationSchema = Joi.object({
  // Node environment
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),

  // Database
  DATABASE_URL: Joi.string().required(),
  DATABASE_READ_URL_1: Joi.string().optional(),
  DATABASE_READ_URL_2: Joi.string().optional(),
  DB_POOL_MIN: Joi.number().default(2),
  DB_POOL_MAX: Joi.number().default(10),

  // Redis
  REDIS_CLUSTER_ENABLED: Joi.boolean().default(false),
  REDIS_HOST: Joi.string().default('redis-node1'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().optional(),
  REDIS_NODE1_HOST: Joi.string().default('redis-node1'),
  REDIS_NODE1_PORT: Joi.number().default(6379),
  REDIS_NODE2_HOST: Joi.string().default('redis-node2'),
  REDIS_NODE2_PORT: Joi.number().default(6380),
  REDIS_NODE3_HOST: Joi.string().default('redis-node3'),
  REDIS_NODE3_PORT: Joi.number().default(6381),
  REDIS_KEY_PREFIX: Joi.string().default('streamvault:'),

  // RabbitMQ
  RABBITMQ_URL: Joi.string().required(),

  // JWT
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  // OpenTelemetry
  OTEL_EXPORTER_OTLP_ENDPOINT: Joi.string().default('http://otel-collector:4317'),
  OTEL_SERVICE_NAME: Joi.string().required(),
  OTEL_TRACES_SAMPLER: Joi.string().default('always_on'),

  // Swagger
  SWAGGER_ENABLED: Joi.boolean().default(true),

  // Multi-tenancy
  MULTI_TENANCY_ENABLED: Joi.boolean().default(false),
  DEFAULT_TENANT_ID: Joi.string().default('default'),
});
