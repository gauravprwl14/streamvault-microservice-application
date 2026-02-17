import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './modules/health/health.module';
import { StreamModule } from './modules/stream/stream.module';
import { RtmpModule } from './modules/rtmp/rtmp.module';
import { VodModule } from './modules/vod/vod.module';
import { MetricsModule } from './modules/metrics/metrics.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Rate Limiting
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 1 minute
        limit: 100, // 100 requests per minute
      },
    ]),

    // Database
    DatabaseModule,

    // Feature Modules
    HealthModule,
    StreamModule,
    RtmpModule,
    VodModule,
    MetricsModule,
  ],
})
export class AppModule {}
