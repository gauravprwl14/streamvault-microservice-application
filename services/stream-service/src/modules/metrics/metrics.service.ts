import { Injectable, OnModuleInit } from '@nestjs/common';
import { register, collectDefaultMetrics, Counter, Histogram, Gauge } from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  // HTTP Metrics
  public httpRequestsTotal: Counter<string>;
  public httpRequestDuration: Histogram<string>;

  // Stream Metrics
  public streamCreatedTotal: Counter<string>;
  public streamActiveCount: Gauge<string>;
  public streamViewerCount: Gauge<string>;

  // Database Metrics
  public dbQueryDuration: Histogram<string>;

  onModuleInit() {
    // Clear default registry
    register.clear();

    // Collect default metrics (CPU, memory, etc.)
    collectDefaultMetrics({ register, prefix: 'stream_service_' });

    // HTTP Metrics
    this.httpRequestsTotal = new Counter({
      name: 'http_server_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status'],
      registers: [register],
    });

    this.httpRequestDuration = new Histogram({
      name: 'http_server_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'route', 'status'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5],
      registers: [register],
    });

    // Stream Metrics
    this.streamCreatedTotal = new Counter({
      name: 'stream_created_total',
      help: 'Total number of streams created',
      labelNames: ['userId', 'quality'],
      registers: [register],
    });

    this.streamActiveCount = new Gauge({
      name: 'stream_active_count',
      help: 'Number of currently active streams',
      registers: [register],
    });

    this.streamViewerCount = new Gauge({
      name: 'stream_viewer_count',
      help: 'Number of viewers per stream',
      labelNames: ['streamId'],
      registers: [register],
    });

    // Database Metrics
    this.dbQueryDuration = new Histogram({
      name: 'db_query_duration_seconds',
      help: 'Database query duration in seconds',
      labelNames: ['operation', 'table'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
      registers: [register],
    });
  }

  async getMetrics(): Promise<string> {
    return register.metrics();
  }

  getRegister() {
    return register;
  }
}
