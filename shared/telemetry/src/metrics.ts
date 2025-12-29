import { metrics, ValueType } from '@opentelemetry/api';

// Get meter for creating metrics
const meter = metrics.getMeter('streamvault-metrics', '1.0.0');

// ==========================================
// Counters
// ==========================================

export const httpRequestsTotal = meter.createCounter('http_requests_total', {
  description: 'Total number of HTTP requests',
  valueType: ValueType.INT,
});

export const streamStartedTotal = meter.createCounter('stream_started_total', {
  description: 'Total number of streams started',
  valueType: ValueType.INT,
});

export const streamEndedTotal = meter.createCounter('stream_ended_total', {
  description: 'Total number of streams ended',
  valueType: ValueType.INT,
});

export const chatMessagesSentTotal = meter.createCounter('chat_messages_sent_total', {
  description: 'Total number of chat messages sent',
  valueType: ValueType.INT,
});

export const chatMessagesFailedTotal = meter.createCounter('chat_messages_failed_total', {
  description: 'Total number of failed chat messages',
  valueType: ValueType.INT,
});

export const websocketConnectionsTotal = meter.createCounter('websocket_connections_total', {
  description: 'Total number of WebSocket connections',
  valueType: ValueType.INT,
});

export const websocketDisconnectionsTotal = meter.createCounter('websocket_disconnections_total', {
  description: 'Total number of WebSocket disconnections',
  valueType: ValueType.INT,
});

export const authAttemptsTotal = meter.createCounter('auth_attempts_total', {
  description: 'Total number of authentication attempts',
  valueType: ValueType.INT,
});

export const authFailuresTotal = meter.createCounter('auth_failures_total', {
  description: 'Total number of authentication failures',
  valueType: ValueType.INT,
});

// ==========================================
// Gauges (Asynchronous)
// ==========================================

export const websocketConnectionsActive = meter.createObservableGauge('websocket_connections_active', {
  description: 'Number of active WebSocket connections',
  valueType: ValueType.INT,
});

export const streamViewerCount = meter.createObservableGauge('stream_viewer_count', {
  description: 'Current viewer count per stream',
  valueType: ValueType.INT,
});

export const databaseConnectionsActive = meter.createObservableGauge('database_connections_active', {
  description: 'Number of active database connections',
  valueType: ValueType.INT,
});

export const redisConnectionsActive = meter.createObservableGauge('redis_connections_active', {
  description: 'Number of active Redis connections',
  valueType: ValueType.INT,
});

// ==========================================
// Histograms
// ==========================================

export const httpRequestDuration = meter.createHistogram('http_request_duration_seconds', {
  description: 'HTTP request duration in seconds',
  valueType: ValueType.DOUBLE,
  unit: 's',
});

export const messageProcessingDuration = meter.createHistogram('message_processing_duration_seconds', {
  description: 'Message processing duration in seconds',
  valueType: ValueType.DOUBLE,
  unit: 's',
});

export const dbQueryDuration = meter.createHistogram('db_query_duration_seconds', {
  description: 'Database query duration in seconds',
  valueType: ValueType.DOUBLE,
  unit: 's',
});

export const cacheOperationDuration = meter.createHistogram('cache_operation_duration_seconds', {
  description: 'Cache operation duration in seconds',
  valueType: ValueType.DOUBLE,
  unit: 's',
});

// ==========================================
// Helper Functions
// ==========================================

/**
 * Record HTTP request
 */
export function recordHttpRequest(method: string, route: string, statusCode: number, duration: number) {
  httpRequestsTotal.add(1, {
    method,
    route,
    status: statusCode.toString(),
  });

  httpRequestDuration.record(duration / 1000, {
    method,
    route,
    status: statusCode.toString(),
  });
}

/**
 * Record stream event
 */
export function recordStreamStart(streamId: string, userId: string) {
  streamStartedTotal.add(1, {
    streamId,
    userId,
  });
}

export function recordStreamEnd(streamId: string, userId: string, duration: number) {
  streamEndedTotal.add(1, {
    streamId,
    userId,
  });
}

/**
 * Record chat message
 */
export function recordChatMessage(streamId: string, userId: string, success: boolean) {
  if (success) {
    chatMessagesSentTotal.add(1, { streamId, userId });
  } else {
    chatMessagesFailedTotal.add(1, { streamId, userId });
  }
}

/**
 * Record WebSocket connection
 */
export function recordWebSocketConnection(userId: string) {
  websocketConnectionsTotal.add(1, { userId });
}

export function recordWebSocketDisconnection(userId: string, reason: string) {
  websocketDisconnectionsTotal.add(1, { userId, reason });
}

/**
 * Record authentication attempt
 */
export function recordAuthAttempt(success: boolean, method: string = 'password') {
  authAttemptsTotal.add(1, { method, success: success.toString() });

  if (!success) {
    authFailuresTotal.add(1, { method });
  }
}

/**
 * Record database query
 */
export function recordDbQuery(operation: string, table: string, duration: number, success: boolean) {
  dbQueryDuration.record(duration / 1000, {
    operation,
    table,
    success: success.toString(),
  });
}

/**
 * Record cache operation
 */
export function recordCacheOperation(operation: string, hit: boolean, duration: number) {
  cacheOperationDuration.record(duration / 1000, {
    operation,
    hit: hit.toString(),
  });
}
