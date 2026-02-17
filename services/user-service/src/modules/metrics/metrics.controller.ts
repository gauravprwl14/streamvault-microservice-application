import { Controller, Get, Header, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Response } from 'express';
import { MetricsService } from './metrics.service';
import { Public } from '@streamvault/common';

@ApiExcludeController()
@Controller('metrics')
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Public()
  @Get()
  async getMetrics(@Res() res: Response): Promise<void> {
    // Metrics are now exported via OpenTelemetry Collector
    // Prometheus scrapes from: http://otel-collector:8889/metrics
    res.setHeader('Content-Type', 'text/plain; version=0.0.4');
    res.send(`# DEPRECATED: Direct metrics endpoint
# Metrics are now exported via OpenTelemetry Collector
# Please scrape from: http://otel-collector:8889/metrics
#
# This service exports metrics using OpenTelemetry SDK 2.0
# All metrics are automatically collected and exported to OTEL Collector
# Then made available in Prometheus format at the collector's endpoint
`);
  }
}
