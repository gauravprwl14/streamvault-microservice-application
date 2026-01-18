# Monitoring Infrastructure

**Last Updated**: 2026-01-18  
**Status**: 🟢 Operational (SDK 2.0 Upgraded)

---

## Overview

StreamVault uses OpenTelemetry (OTEL) SDK 2.0 for comprehensive observability across traces, metrics, and logs. This document covers the monitoring architecture, configuration, and usage.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Services Layer                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ User Service │  │Stream Service│  │   Web App    │  │
│  │   :3010      │  │   :3011      │  │   :3000      │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
│         │                  │                  │          │
│         └──────────────────┼──────────────────┘          │
│                            │                             │
│              OTLP HTTP (Port 4318)                       │
└────────────────────────────┼─────────────────────────────┘
                             │
                    ┌────────▼────────┐
                    │ OTEL Collector  │
                    │   :4317 (gRPC)  │
                    │   :4318 (HTTP)  │
                    │   :8889 (Prom)  │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
   ┌────▼────┐         ┌─────▼─────┐       ┌────▼────┐
   │ Jaeger  │         │Prometheus │       │  Loki   │
   │  :16686 │         │   :9090   │       │  :3100  │
   │ (Traces)│         │ (Metrics) │       │  (Logs) │
   └─────────┘         └─────┬─────┘       └─────────┘
                             │
                       ┌─────▼─────┐
                       │  Grafana  │
                       │   :3001   │
                       │(Dashboards)│
                       └───────────┘
```

---

## Components

### 1. OpenTelemetry SDK 2.0

**Shared Package**: `/shared/telemetry`

**Key Features**:
- ✅ Auto-instrumentation for HTTP, Express, PostgreSQL, Redis, NestJS, Pino
- ✅ Trace, metrics, and logs exporters
- ✅ Resource attributes for service identification
- ✅ Automatic span creation for all requests
- ✅ Log correlation with trace IDs

**Package Versions**:
```json
{
  "@opentelemetry/api": "^1.9.0",
  "@opentelemetry/sdk-node": "^0.210.0",
  "@opentelemetry/auto-instrumentations-node": "^0.68.0",
  "@opentelemetry/sdk-metrics": "^2.4.0",
  "@opentelemetry/resources": "^2.4.0",
  "pino": "^10.2.0",
  "pino-opentelemetry-transport": "^2.0.0"
}
```

---

### 2. Tracer Configuration

**File**: `/shared/telemetry/src/tracer.ts`

**Initialization**:
```typescript
import { initTracer } from '@streamvault/telemetry';

initTracer({
  serviceName: 'user-service',
  serviceVersion: '1.0.0',
  environment: 'development',
  otlpEndpoint: 'http://otel-collector:4318',
});
```

**Auto-Instrumented Components**:
- ✅ **HTTP**: All incoming/outgoing HTTP requests
- ✅ **Express**: Route handlers, middleware
- ✅ **PostgreSQL**: Database queries (via `pg` driver)
- ✅ **Redis**: Cache operations
- ✅ **NestJS**: Controllers, services, interceptors
- ✅ **Pino**: Log correlation with trace/span IDs

**Disabled Instrumentations**:
- ❌ File System (too noisy)

---

### 3. Structured Logging with Trace Correlation

**File**: `/shared/telemetry/src/logger.ts`

**Usage**:
```typescript
import { createLogger } from '@streamvault/telemetry';

const logger = createLogger({
  serviceName: 'user-service',
  level: 'info',
});

// Logs automatically include trace_id and span_id
logger.info({ userId: '123' }, 'User logged in');
```

**Log Format (Production)**:
```json
{
  "level": "info",
  "time": 1737158400000,
  "name": "user-service",
  "msg": "User logged in",
  "userId": "123",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
  "span_id": "00f067aa0ba902b7",
  "trace_flags": 1
}
```

**Log Format (Development)**:
```
[10:00:00.000] INFO (user-service): User logged in
    userId: "123"
    trace_id: "4bf92f3577b34da6a3ce929d0e0e4736"
```

---

### 4. OTEL Collector

**File**: `/infrastructure/docker/otel/config.yaml`

**Receivers**:
- `otlp/grpc` - Port 4317 (server-side traces/metrics)
- `otlp/http` - Port 4318 (browser traces + all telemetry)

**Processors**:
- `batch` - Batches telemetry for efficiency
- `memory_limiter` - Prevents OOM (512MB limit)
- `resource` - Adds environment metadata

**Exporters**:
- **Traces**: `otlp/jaeger` → Jaeger UI
- **Metrics**: `prometheus` → Prometheus (Port 8889)
- **Logs**: `otlphttp/loki` → Loki

**Pipelines**:
```yaml
traces:
  receivers: [otlp]
  processors: [memory_limiter, batch, resource]
  exporters: [otlp/jaeger, debug]

metrics:
  receivers: [otlp]
  processors: [memory_limiter, batch, resource]
  exporters: [prometheus, debug]

logs:
  receivers: [otlp]
  processors: [memory_limiter, batch, resource]
  exporters: [otlphttp/loki, debug]
```

---

### 5. Jaeger (Distributed Tracing)

**URL**: http://localhost:16686

**Features**:
- View request traces across services
- Identify slow database queries
- Debug error propagation
- Analyze request flow

**Usage**:
1. Open Jaeger UI
2. Select service: `user-service`, `stream-service`, or `web-app-browser`
3. Click "Find Traces"
4. Filter by operation, tags, or duration
5. Click on a trace to see detailed spans

**Trace Example**:
```
GET /api/users/me [200ms]
├─ Express: GET /api/users/me [150ms]
│  ├─ UsersController.getMe [140ms]
│  │  ├─ PostgreSQL: SELECT * FROM users [30ms]
│  │  └─ Redis: GET user:123 [5ms]
│  └─ JwtAuthGuard [10ms]
└─ HTTP Response [50ms]
```

---

### 6. Prometheus (Metrics)

**URL**: http://localhost:9090

**Metrics Collected**:
- **HTTP Metrics**:
  - `http_server_duration_milliseconds` - Request latency histogram
  - `http_server_request_count` - Total requests by status/method
  
- **Database Metrics**:
  - `db_client_connections_usage` - Active connections
  - `db_client_connections_idle` - Idle connections

- **Custom Metrics** (coming soon):
  - Stream viewer count
  - Authentication success/failure rate
  - Video encoding queue depth

**Scrape Configuration**:
```yaml
# Scrapes OTEL Collector's Prometheus exporter
- job_name: 'otel-metrics'
  static_configs:
    - targets: ['otel-collector:8889']
  scrape_interval: 15s
```

**Useful Queries**:
```promql
# Request rate by service
rate(http_server_request_count[5m])

# P95 latency
histogram_quantile(0.95, rate(http_server_duration_milliseconds_bucket[5m]))

# Error rate
rate(http_server_request_count{status_code=~"5.."}[5m])
```

---

### 7. Loki (Log Aggregation)

**URL**: http://localhost:3100

**Features**:
- Centralized log storage
- Query logs by service, level, trace ID
- Correlate logs with traces in Grafana

**LogQL Query Examples**:
```logql
# All logs from user-service
{service_name="user-service"}

# Error logs only
{service_name="user-service"} |= "level=error"

# Logs for specific trace
{service_name="user-service"} |= "trace_id=4bf92f3577b34da6a3ce929d0e0e4736"

# Login events in last hour
{service_name="user-service"} |= "User logged in" [1h]
```

---

### 8. Grafana (Visualization)

**URL**: http://localhost:3001  
**Credentials**: admin / admin123

**Dashboards**:
1. **System Overview** - Request rate, error rate, latency, resource usage
2. **Database Performance** - Master/replica metrics, connections, replication lag
3. **Application Performance** - Service-specific metrics, endpoint latency
4. **Infrastructure Health** - Redis, RabbitMQ, Nginx-RTMP metrics

**Data Sources**:
- ✅ Prometheus (metrics)
- ✅ Loki (logs)
- ✅ Jaeger (traces)

**Trace Correlation in Grafana**:
1. View logs panel in Grafana
2. Click on a log entry
3. Click "View Trace" button
4. Jaeger trace opens with full request context

---

## Configuration Guide

### Adding Monitoring to a New Service

**Step 1: Install telemetry package**
```bash
cd services/my-new-service
pnpm add @streamvault/telemetry
```

**Step 2: Initialize tracer in main.ts**
```typescript
import { initTracer, createLogger } from '@streamvault/telemetry';

// Before creating NestJS app
initTracer({
  serviceName: 'my-new-service',
  serviceVersion: '1.0.0',
});

const logger = createLogger({ serviceName: 'my-new-service' });

// Use logger instead of console
logger.info('Application starting...');
```

**Step 3: Add environment variable**
```env
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318
```

**Step 4: Verify in Jaeger**
```bash
# Start service
pnpm run dev

# Make a request
curl http://localhost:PORT/api/health

# Check Jaeger UI
open http://localhost:16686
# Select "my-new-service" and find traces
```

---

## Troubleshooting

### No Traces Appearing in Jaeger

**Check 1: OTEL Collector logs**
```bash
podman logs streamvault-otel-collector

# Look for errors like:
# "Failed to send trace to Jaeger"
```

**Check 2: Service logs**
```bash
podman logs streamvault-user-service | grep OTEL

# Should see:
# [OTEL] NodeSDK started successfully
```

**Check 3: Network connectivity**
```bash
# From service container, test OTEL Collector
podman exec -it streamvault-user-service curl http://otel-collector:4318/v1/traces

# Should return 200 or 405 (method not allowed is OK)
```

---

### Logs Not Appearing in Loki

**Check 1: Verify Pino transport**
```typescript
// In development, logs go to console (pretty)
// In production, logs go to OTEL → Loki
console.log('NODE_ENV:', process.env.NODE_ENV);
```

**Check 2: Query Loki directly**
```bash
curl "http://localhost:3100/loki/api/v1/query?query={service_name=\"user-service\"}"
```

**Check 3: OTEL Collector logs pipeline**
```bash
# Verify logs exporter is configured
cat infrastructure/docker/otel/config.yaml | grep -A5 "logs:"

# Should show: exporters: [otlphttp/loki, debug]
```

---

### Metrics Not Showing in Prometheus

**Check 1: Prometheus targets**
```bash
open http://localhost:9090/targets

# Should see: otel-collector:8889 (UP)
```

**Check 2: OTEL Collector metrics endpoint**
```bash
curl http://localhost:8889/metrics | grep streamvault

# Should see metrics like:
# streamvault_http_server_duration_milliseconds_bucket
```

**Check 3: Service metrics configuration**
```typescript
// Verify metrics exporter is configured in tracer.ts
grep "OTLPMetricExporter" shared/telemetry/src/tracer.ts
```

---

## Performance Impact

### Overhead Benchmarks

| Component | CPU Overhead | Memory Overhead | Latency Added |
|-----------|--------------|-----------------|---------------|
| Tracer (auto-instrumentation) | ~2-5% | ~50MB | <1ms |
| OTEL Collector | ~100-200m | ~256MB | <1ms |
| Pino Logging | <1% | ~10MB | <0.1ms |

**Recommendations**:
- ✅ Safe for production use
- ✅ Minimal impact on request latency
- ⚠️ Disable `debug` exporter in production (reduce log volume)

---

## Best Practices

### 1. Use Structured Logging
```typescript
// ❌ Bad: String interpolation
logger.info(`User ${userId} logged in`);

// ✅ Good: Structured fields
logger.info({ userId }, 'User logged in');
```

### 2. Add Context to Spans
```typescript
import { trace } from '@opentelemetry/api';

const span = trace.getActiveSpan();
if (span) {
  span.setAttribute('user.id', userId);
  span.setAttribute('user.role', userRole);
}
```

### 3. Create Custom Spans for Important Operations
```typescript
import { createSpan } from '@streamvault/telemetry';

await createSpan('encode-video', async (span) => {
  span.setAttribute('video.id', videoId);
  span.setAttribute('video.format', format);
  
  const result = await encodeVideo(videoId, format);
  
  span.setAttribute('video.duration_ms', result.duration);
  return result;
});
```

### 4. Use Log Levels Appropriately
```typescript
logger.debug({ query }, 'Database query executed'); // Development only
logger.info({ userId }, 'User authenticated'); // Important events
logger.warn({ error }, 'Rate limit exceeded'); // Warnings
logger.error({ error, stack }, 'Failed to process payment'); // Errors
```

### 5. Sample High-Volume Traces
```typescript
// For high-traffic endpoints, sample traces (not implemented yet)
// Future: Configure sampling in tracer.ts
// sampler: new TraceIdRatioBasedSampler(0.1), // 10% of traces
```

---

## Roadmap

### Completed ✅
- ✅ OpenTelemetry SDK 2.0 upgrade
- ✅ Auto-instrumentation for HTTP, Express, PG, Redis, NestJS
- ✅ Traces pipeline (Services → OTEL Collector → Jaeger)
- ✅ Logs pipeline (Services → OTEL Collector → Loki)
- ✅ Pino structured logging with trace correlation

### In Progress 🟡
- 🟡 Migrate from prom-client to OTEL Metrics SDK
- 🟡 Custom business metrics (stream viewers, encoding queue)

### Planned ⚪
- ⚪ Trace sampling for high-volume endpoints
- ⚪ Distributed context propagation for async jobs (RabbitMQ)
- ⚪ Service dependency graph visualization
- ⚪ Alerting rules (Prometheus Alertmanager)
- ⚪ SLO tracking dashboards (99.9% uptime, p99 latency < 200ms)

---

## Related Documentation

- [OTEL Collector Configuration](../infrastructure/docker/otel/config.yaml)
- [Telemetry Package README](../shared/telemetry/README.md)
- [Grafana Dashboards](../infrastructure/docker/grafana/dashboards/)
- [Prometheus Configuration](../infrastructure/docker/prometheus/prometheus.yml)
- [Implementation Task Tracker](./implementation-tracker.md)

---

**Last Updated**: 2026-01-18  
**Maintained By**: Development Team
