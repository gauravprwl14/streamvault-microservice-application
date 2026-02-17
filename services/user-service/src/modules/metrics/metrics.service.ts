import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  createMeter,
  createCounter,
  createHistogram,
  createUpDownCounter,
  type Counter,
  type Histogram,
  type UpDownCounter,
  type Meter,
} from '@streamvault/telemetry';

@Injectable()
export class MetricsService implements OnModuleInit {
  private meter: Meter;

  // HTTP Metrics
  public httpRequestsTotal: Counter;
  public httpRequestDuration: Histogram;

  // Auth Metrics
  public authAttemptsTotal: Counter;
  public loginAttemptsTotal: Counter;
  public registerAttemptsTotal: Counter;
  public jwtGenerationDuration: Histogram;
  public authDuration: Histogram;

  // User Business Metrics
  public userRegistrationsTotal: Counter;
  public userLoginsTotal: Counter;
  public userLogoutsTotal: Counter;
  public activeUsersGauge: UpDownCounter;
  public tokenRefreshTotal: Counter;
  public passwordResetTotal: Counter;

  // Database Metrics
  public dbQueryDuration: Histogram;
  public dbConnectionsActive: UpDownCounter;
  public dbReadReplicaUsage: Counter;
  public dbMasterUsage: Counter;

  // Cache Metrics
  public cacheHitsTotal: Counter;
  public cacheMissesTotal: Counter;

  // Error Metrics
  public errorsTotal: Counter;

  onModuleInit() {
    // Create OTEL Meter for this service
    this.meter = createMeter({
      serviceName: 'user-service',
      version: '1.0.0',
    });

    // HTTP Metrics
    this.httpRequestsTotal = createCounter(
      this.meter,
      'http_server_requests_total',
      'Total number of HTTP requests',
    );

    this.httpRequestDuration = createHistogram(
      this.meter,
      'http_server_request_duration_ms',
      'HTTP request duration in milliseconds',
      'ms',
    );

    // Auth Metrics
    this.authAttemptsTotal = createCounter(
      this.meter,
      'auth_attempts_total',
      'Total number of authentication attempts',
    );

    this.loginAttemptsTotal = createCounter(
      this.meter,
      'login_attempts_total',
      'Total number of login attempts',
    );

    this.registerAttemptsTotal = createCounter(
      this.meter,
      'register_attempts_total',
      'Total number of registration attempts',
    );

    this.jwtGenerationDuration = createHistogram(
      this.meter,
      'jwt_generation_duration_ms',
      'JWT token generation duration in milliseconds',
      'ms',
    );

    this.authDuration = createHistogram(
      this.meter,
      'auth_duration_ms',
      'Total authentication flow duration in milliseconds',
      'ms',
    );

    // User Business Metrics
    this.userRegistrationsTotal = createCounter(
      this.meter,
      'user_registrations_total',
      'Total number of user registrations',
    );

    this.userLoginsTotal = createCounter(
      this.meter,
      'user_logins_total',
      'Total number of user logins',
    );

    this.userLogoutsTotal = createCounter(
      this.meter,
      'user_logouts_total',
      'Total number of user logouts',
    );

    this.activeUsersGauge = createUpDownCounter(
      this.meter,
      'active_users_total',
      'Number of currently active users',
    );

    this.tokenRefreshTotal = createCounter(
      this.meter,
      'token_refresh_total',
      'Total number of token refresh operations',
    );

    this.passwordResetTotal = createCounter(
      this.meter,
      'password_reset_total',
      'Total number of password reset requests',
    );

    // Database Metrics
    this.dbQueryDuration = createHistogram(
      this.meter,
      'db_query_duration_ms',
      'Database query duration in milliseconds',
      'ms',
    );

    this.dbConnectionsActive = createUpDownCounter(
      this.meter,
      'db_connections_active',
      'Number of active database connections',
    );

    this.dbReadReplicaUsage = createCounter(
      this.meter,
      'db_read_replica_usage_total',
      'Total number of queries routed to read replicas',
    );

    this.dbMasterUsage = createCounter(
      this.meter,
      'db_master_usage_total',
      'Total number of queries routed to master',
    );

    // Cache Metrics
    this.cacheHitsTotal = createCounter(
      this.meter,
      'cache_hits_total',
      'Total number of cache hits',
    );

    this.cacheMissesTotal = createCounter(
      this.meter,
      'cache_misses_total',
      'Total number of cache misses',
    );

    // Error Metrics
    this.errorsTotal = createCounter(
      this.meter,
      'errors_total',
      'Total number of errors',
    );
  }

  // Helper methods for tracking metrics
  trackUserRegistration(tenant: string = 'default', source: string = 'web') {
    this.userRegistrationsTotal.add(1, { tenant, source });
    this.registerAttemptsTotal.add(1, { status: 'success' });
  }

  trackUserLogin(tenant: string = 'default', method: string = 'password') {
    this.userLoginsTotal.add(1, { tenant, method });
    this.loginAttemptsTotal.add(1, { status: 'success' });
  }

  trackFailedLogin() {
    this.loginAttemptsTotal.add(1, { status: 'failure' });
  }

  trackTokenRefresh(status: 'success' | 'failure') {
    this.tokenRefreshTotal.add(1, { status });
  }

  trackDbQuery(operation: string, table: string, durationMs: number) {
    this.dbQueryDuration.record(durationMs, { operation, table });
  }

  trackCacheHit(cacheType: string = 'redis') {
    this.cacheHitsTotal.add(1, { cache_type: cacheType });
  }

  trackCacheMiss(cacheType: string = 'redis') {
    this.cacheMissesTotal.add(1, { cache_type: cacheType });
  }

  trackError(type: string, code: string) {
    this.errorsTotal.add(1, { type, code });
  }

  // Note: OTEL metrics are automatically exported via OTEL Collector
  // No need for getMetrics() or getRegister() methods
}
