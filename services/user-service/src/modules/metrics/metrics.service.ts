import { Injectable, OnModuleInit } from '@nestjs/common';
import { register, collectDefaultMetrics, Counter, Histogram, Gauge } from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  // HTTP Metrics
  public httpRequestsTotal: Counter<string>;
  public httpRequestDuration: Histogram<string>;

  // Auth Metrics
  public authAttemptsTotal: Counter<string>;
  public loginAttemptsTotal: Counter<string>;
  public registerAttemptsTotal: Counter<string>;
  public jwtGenerationDuration: Histogram<string>;

  // Database Metrics
  public dbQueryDuration: Histogram<string>;
  public dbConnectionsActive: Gauge<string>;

  onModuleInit() {
    // Clear default registry
    register.clear();

    // Collect default metrics (CPU, memory, etc.)
    collectDefaultMetrics({ register, prefix: 'user_service_' });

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

    // Auth Metrics
    this.authAttemptsTotal = new Counter({
      name: 'auth_attempts_total',
      help: 'Total number of authentication attempts',
      labelNames: ['type', 'status'],
      registers: [register],
    });

    this.loginAttemptsTotal = new Counter({
      name: 'login_attempts_total',
      help: 'Total number of login attempts',
      labelNames: ['status'],
      registers: [register],
    });

    this.registerAttemptsTotal = new Counter({
      name: 'register_attempts_total',
      help: 'Total number of registration attempts',
      labelNames: ['status'],
      registers: [register],
    });

    this.jwtGenerationDuration = new Histogram({
      name: 'jwt_generation_duration_seconds',
      help: 'JWT token generation duration in seconds',
      buckets: [0.001, 0.005, 0.01, 0.02, 0.05, 0.1],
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

    this.dbConnectionsActive = new Gauge({
      name: 'db_connections_active',
      help: 'Number of active database connections',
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
