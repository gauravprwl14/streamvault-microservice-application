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

  // Stream Lifecycle Metrics
  public streamsCreatedTotal: Counter;
  public streamsStartedTotal: Counter;
  public streamsEndedTotal: Counter;
  public streamsCancelledTotal: Counter;
  public streamsFailedTotal: Counter;
  public activeStreams: UpDownCounter;
  public streamCreationDuration: Histogram;

  // Viewer Metrics
  public viewerJoinsTotal: Counter;
  public viewerLeavesTotal: Counter;
  public concurrentViewers: UpDownCounter;
  public peakViewers: UpDownCounter;
  public totalViewers: Counter;

  // RTMP Metrics
  public rtmpConnectionsTotal: Counter;
  public rtmpAuthSuccessTotal: Counter;
  public rtmpAuthFailureTotal: Counter;
  public rtmpBytesReceived: Counter;

  // VOD Metrics
  public vodUploadsTotal: Counter;
  public vodViewsTotal: Counter;

  // Database Metrics
  public dbQueryDuration: Histogram;
  public dbReadReplicaUsage: Counter;
  public dbMasterUsage: Counter;

  // Error Metrics
  public errorsTotal: Counter;

  onModuleInit() {
    // Create OTEL Meter for this service
    this.meter = createMeter({
      serviceName: 'stream-service',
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

    // Stream Lifecycle Metrics
    this.streamsCreatedTotal = createCounter(
      this.meter,
      'streams_created_total',
      'Total number of streams created',
    );

    this.streamsStartedTotal = createCounter(
      this.meter,
      'streams_started_total',
      'Total number of streams started (went live)',
    );

    this.streamsEndedTotal = createCounter(
      this.meter,
      'streams_ended_total',
      'Total number of streams ended normally',
    );

    this.streamsCancelledTotal = createCounter(
      this.meter,
      'streams_cancelled_total',
      'Total number of streams cancelled',
    );

    this.streamsFailedTotal = createCounter(
      this.meter,
      'streams_failed_total',
      'Total number of streams that failed',
    );

    this.activeStreams = createUpDownCounter(
      this.meter,
      'active_streams',
      'Number of currently active/live streams',
    );

    this.streamCreationDuration = createHistogram(
      this.meter,
      'stream_creation_duration_ms',
      'Time to create a stream in milliseconds',
      'ms',
    );

    // Viewer Metrics
    this.viewerJoinsTotal = createCounter(
      this.meter,
      'viewer_joins_total',
      'Total number of viewer joins',
    );

    this.viewerLeavesTotal = createCounter(
      this.meter,
      'viewer_leaves_total',
      'Total number of viewer leaves',
    );

    this.concurrentViewers = createUpDownCounter(
      this.meter,
      'concurrent_viewers',
      'Number of concurrent viewers across all streams',
    );

    this.peakViewers = createUpDownCounter(
      this.meter,
      'peak_viewers',
      'Peak number of concurrent viewers (session max)',
    );

    this.totalViewers = createCounter(
      this.meter,
      'total_viewers',
      'Total unique viewers count',
    );

    // RTMP Metrics
    this.rtmpConnectionsTotal = createCounter(
      this.meter,
      'rtmp_connections_total',
      'Total number of RTMP connection attempts',
    );

    this.rtmpAuthSuccessTotal = createCounter(
      this.meter,
      'rtmp_auth_success_total',
      'Total number of successful RTMP authentications',
    );

    this.rtmpAuthFailureTotal = createCounter(
      this.meter,
      'rtmp_auth_failure_total',
      'Total number of failed RTMP authentications',
    );

    this.rtmpBytesReceived = createCounter(
      this.meter,
      'rtmp_bytes_received_total',
      'Total bytes received via RTMP',
    );

    // VOD Metrics
    this.vodUploadsTotal = createCounter(
      this.meter,
      'vod_uploads_total',
      'Total number of VOD uploads',
    );

    this.vodViewsTotal = createCounter(
      this.meter,
      'vod_views_total',
      'Total number of VOD views',
    );

    // Database Metrics
    this.dbQueryDuration = createHistogram(
      this.meter,
      'db_query_duration_ms',
      'Database query duration in milliseconds',
      'ms',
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

    // Error Metrics
    this.errorsTotal = createCounter(
      this.meter,
      'errors_total',
      'Total number of errors',
    );
  }

  // Helper methods for tracking metrics
  trackStreamCreated(type: string = 'live', quality: string = 'high') {
    this.streamsCreatedTotal.add(1, { type, quality });
  }

  trackStreamStarted(type: string = 'live') {
    this.streamsStartedTotal.add(1, { type });
    this.activeStreams.add(1, { type });
  }

  trackStreamEnded(type: string = 'live') {
    this.streamsEndedTotal.add(1);
    this.activeStreams.add(-1, { type });
  }

  trackStreamFailed(reason: string = 'unknown') {
    this.streamsFailedTotal.add(1, { reason });
  }

  trackViewerJoin(streamType: string = 'live') {
    this.viewerJoinsTotal.add(1, { stream_type: streamType });
    this.concurrentViewers.add(1);
  }

  trackViewerLeave() {
    this.viewerLeavesTotal.add(1);
    this.concurrentViewers.add(-1);
  }

  trackRtmpAuth(success: boolean, reason?: string) {
    if (success) {
      this.rtmpAuthSuccessTotal.add(1);
      this.rtmpConnectionsTotal.add(1, { status: 'success' });
    } else {
      this.rtmpAuthFailureTotal.add(1, { reason: reason || 'unknown' });
      this.rtmpConnectionsTotal.add(1, { status: 'failure' });
    }
  }

  trackDbQuery(operation: string, table: string, durationMs: number) {
    this.dbQueryDuration.record(durationMs, { operation, table });
  }

  trackError(type: string, code: string) {
    this.errorsTotal.add(1, { type, code });
  }

  updatePeakViewers(count: number) {
    // OTEL UpDownCounter doesn't have set(), so we calculate the difference
    // In practice, you might track this differently or use an ObservableGauge
    // For now, we'll just add the difference
    this.peakViewers.add(count);
  }

  // Note: OTEL metrics are automatically exported via OTEL Collector
  // No need for getMetrics() or getRegister() methods
}
