import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '@streamvault/common';
import { HealthService } from './health.service';
import { createSpan } from '@streamvault/telemetry';

@ApiTags('Health')
@Controller('health')
@Public()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Get service health status' })
  async check() {
    return createSpan('GET /health', async (span) => {
      const result = await this.healthService.check();
      span.setAttribute('health.status', result.status);
      return result;
    });
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe' })
  async ready() {
    return this.healthService.ready();
  }

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe' })
  async live() {
    return this.healthService.live();
  }
}
