import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check() {
    const dbStatus = await this.checkDatabase();

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'user-service',
      version: '1.0.0',
      checks: {
        database: dbStatus,
      },
    };
  }

  async readiness() {
    const dbStatus = await this.checkDatabase();

    const isReady = dbStatus === 'up';

    return {
      ready: isReady,
      checks: {
        database: dbStatus,
      },
    };
  }

  async liveness() {
    return {
      alive: true,
      timestamp: new Date().toISOString(),
    };
  }

  private async checkDatabase(): Promise<string> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return 'up';
    } catch (error) {
      return 'down';
    }
  }
}
