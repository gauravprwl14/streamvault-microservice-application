import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ChatModule } from './modules/chat/chat.module';
import { PresenceModule } from './modules/presence/presence.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { HealthModule } from './modules/health/health.module';
import { MetricsModule } from './modules/metrics/metrics.module';
import { AuthModule } from './modules/auth/auth.module';
import { RabbitMQModule } from './modules/rabbitmq/rabbitmq.module';
import { DatabaseModule } from './database/database.module';
import {
  redisConfig,
  databaseConfig,
  rabbitmqConfig,
  jwtConfig,
  appConfig,
  validationSchema,
} from '@streamvault/config';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, redisConfig, rabbitmqConfig, jwtConfig],
      validationSchema,
      validationOptions: {
        allowUnknown: true,
        abortEarly: false,
      },
    }),

    // Database
    DatabaseModule,

    // Authentication
    AuthModule,

    // Message Queue
    RabbitMQModule,

    // Feature modules
    ChatModule,
    PresenceModule,
    ModerationModule,

    // Infrastructure
    HealthModule,
    MetricsModule,
  ],
})
export class AppModule {}
