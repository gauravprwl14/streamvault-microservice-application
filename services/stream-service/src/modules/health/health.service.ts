import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check() {
    const dbHealth = await this.checkDatabase();

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'stream-service',
      version: '1.0.0',
      checks: {
        database: dbHealth ? 'up' : 'down',
      },
    };
  }

  async ready() {
    const dbHealth = await this.checkDatabase();

    return {
      ready: dbHealth,
      checks: {
        database: dbHealth ? 'up' : 'down',
      },
    };
  }

  async live() {
    return {
      alive: true,
      timestamp: new Date().toISOString(),
    };
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      return false;
    }
  }
}
