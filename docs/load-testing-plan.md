# Load Testing Plan for StreamVault

## Executive Summary

This document outlines a comprehensive load testing strategy for the StreamVault platform, including observability setup, metrics collection, and testing scenarios.

---

## 1. Current System Status

### ✅ Ready Components
- **User Service** (port 3010): Healthy, API endpoints available
- **Stream Service** (port 3011): Healthy, API endpoints available
- **PostgreSQL Master**: Healthy, accepting connections
- **PostgreSQL Replicas**: Need verification (currently exited)
- **Redis Cluster**: Healthy (3 nodes)
- **RabbitMQ**: Healthy
- **Prometheus**: Healthy, scraping 3 targets
- **Grafana**: Healthy (port 3001)

### ⚠️ Components Needing Attention
- **Jaeger**: Unhealthy - needs investigation for tracing
- **OTEL Collector**: Unhealthy - needs configuration fix
- **Web App**: Unhealthy - may need rebuild for browser tracing
- **Loki**: Unhealthy - log aggregation needs setup
- **Nginx LB**: Unhealthy - load balancer needs verification
- **PostgreSQL Replicas**: Exited - replication needs setup

---

## 2. Observability Stack Overview

### Current Setup

```
┌─────────────────────────────────────────────────────────────┐
│                     Observability Stack                      │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────┐  ┌───────────┐  ┌─────────┐  ┌──────────┐   │
│  │ Services │→ │   OTEL    │→ │ Jaeger  │  │   Loki   │   │
│  │          │  │ Collector │  │ (Traces)│  │  (Logs)  │   │
│  └──────────┘  └───────────┘  └─────────┘  └──────────┘   │
│       │                              │             │         │
│       │                              └─────────────┘         │
│       ↓                                      │               │
│  ┌──────────┐                               ↓               │
│  │Prometheus│  ←────────────────────→  ┌─────────┐         │
│  │(Metrics) │                          │ Grafana │         │
│  └──────────┘                          │(Dashbrd)│         │
│                                        └─────────┘         │
└─────────────────────────────────────────────────────────────┘
```

### What You'll See During Load Testing

| Component | Port | Purpose | What to Monitor |
|-----------|------|---------|-----------------|
| **Grafana** | 3001 | Unified dashboards | Real-time metrics, traces, logs |
| **Jaeger** | 16686 | Distributed tracing | Request flows, latency, bottlenecks |
| **Prometheus** | 9090 | Metrics collection | Query raw metrics, alerts |

---

## 3. Metrics & Dashboards Plan

### Dashboard 1: System Overview
**Purpose**: High-level health at a glance

**Metrics to Display**:
- Request rate (req/sec) per service
- Error rate (%) per service
- Response time (p50, p95, p99)
- Active connections
- System resources (CPU, Memory, Network)

**Data Sources**:
- Prometheus: HTTP request metrics from services
- Node exporter: System metrics

---

### Dashboard 2: Database Performance
**Purpose**: Monitor PostgreSQL master-replica setup

**Metrics to Display**:

**Write Operations (Master)**:
- Write queries/sec
- Write latency (avg, p95, p99)
- Transaction rate
- Lock waits
- Replication lag

**Read Operations (Replicas)**:
- Read queries/sec per replica
- Read latency (avg, p95, p99)
- Connection pool usage (PgBouncer)
- Cache hit ratio
- Query distribution across replicas

**Replication Health**:
- Replication lag (bytes, seconds)
- WAL segments pending
- Replica sync status

**Data Sources**:
- PostgreSQL exporter
- PgBouncer stats
- Custom queries via Prometheus

---

### Dashboard 3: Application Performance
**Purpose**: Monitor service-level metrics

**User Service Metrics**:
- Login requests/sec
- Registration requests/sec
- JWT token generation time
- User lookup latency
- Active sessions

**Stream Service Metrics**:
- Stream creation rate
- Active streams count
- Viewer connections
- RTMP publish rate
- VOD playback requests
- Video transcoding queue

**Data Sources**:
- Application metrics (Prometheus client library)
- Custom business metrics

---

### Dashboard 4: Infrastructure Health
**Purpose**: Monitor infrastructure components

**Metrics**:
- Redis cluster status (per node)
- Redis hit/miss ratio
- RabbitMQ queue depth
- RabbitMQ message rate
- Nginx-RTMP active streams
- Container resource usage

**Data Sources**:
- Redis exporter
- RabbitMQ exporter
- cAdvisor (if added)

---

### Dashboard 5: Request Tracing
**Purpose**: Visualize request flows

**What You'll See**:
- Complete request journey across services
- Time spent in each service
- Database query timing
- External API calls
- Error propagation

**Tool**: Jaeger UI (port 16686)
**Filter By**:
- Service name
- Operation name
- Duration threshold
- Error status

---

## 4. Load Testing Strategy

### Phase 1: Baseline Testing (Low Load)
**Goal**: Establish baseline performance metrics

**Scenario**: Normal usage
- **User Service**: 10 req/sec (login, register, profile)
- **Stream Service**: 5 req/sec (create stream, list streams)
- **VOD Playback**: 10 concurrent viewers
- **Duration**: 10 minutes

**Success Criteria**:
- Error rate < 0.1%
- p95 latency < 200ms
- Database connections stable
- No memory leaks

---

### Phase 2: Read-Heavy Load (Database Replica Testing)
**Goal**: Verify read replica performance

**Scenario**: Heavy read traffic
- **Stream Listing**: 100 req/sec (should hit replicas)
- **User Profiles**: 50 req/sec (should hit replicas)
- **VOD Metadata**: 100 req/sec (should hit replicas)
- **Minimal Writes**: 5 req/sec (only to master)
- **Duration**: 15 minutes

**What to Monitor**:
- ✅ Read queries distributed across replicas
- ✅ Replica lag stays < 1 second
- ✅ Master handles only writes
- ✅ PgBouncer connection pool efficiency
- ✅ Cache hit ratio improves over time

**Success Criteria**:
- Read latency < 100ms (p95)
- Replicas handling 90%+ of reads
- Master CPU < 50% (not overloaded with reads)
- No replication lag spikes

---

### Phase 3: Write-Heavy Load (Master Testing)
**Goal**: Test write capacity and replication

**Scenario**: User registrations, stream creation
- **Registrations**: 50 req/sec
- **Stream Creation**: 30 req/sec
- **Stream Updates**: 20 req/sec
- **Analytics Writes**: 100 req/sec
- **Duration**: 15 minutes

**What to Monitor**:
- ✅ Master database CPU/IO
- ✅ Write latency
- ✅ Replication lag under write pressure
- ✅ Transaction throughput
- ✅ Lock contention

**Success Criteria**:
- Write latency < 300ms (p95)
- Replication lag < 2 seconds
- No deadlocks
- No transaction rollbacks

---

### Phase 4: Mixed Workload (Realistic Scenario)
**Goal**: Test system under realistic conditions

**Scenario**: Combined read/write traffic
- **Reads**: 200 req/sec (80% of traffic)
- **Writes**: 50 req/sec (20% of traffic)
- **Concurrent Streams**: 100 viewers
- **Duration**: 30 minutes

**What to Monitor**:
- ✅ Overall system stability
- ✅ Resource utilization across all services
- ✅ Cache effectiveness
- ✅ Queue depths (RabbitMQ)
- ✅ Error rates

**Success Criteria**:
- Error rate < 0.5%
- p95 latency < 500ms
- No service crashes
- Graceful degradation if any

---

### Phase 5: Spike Testing
**Goal**: Test system resilience to sudden traffic spikes

**Scenario**: Viral stream event
- **Baseline**: 50 req/sec
- **Spike**: Ramp to 500 req/sec in 30 seconds
- **Hold**: Maintain for 5 minutes
- **Recovery**: Drop back to 50 req/sec

**What to Monitor**:
- ✅ Auto-scaling behavior (if implemented)
- ✅ Connection pool saturation
- ✅ Redis cache effectiveness
- ✅ Error rate during spike
- ✅ Recovery time

---

### Phase 6: Endurance Testing
**Goal**: Identify memory leaks and resource exhaustion

**Scenario**: Sustained moderate load
- **Load**: 100 req/sec
- **Duration**: 4-8 hours
- **Mix**: 70% reads, 30% writes

**What to Monitor**:
- ✅ Memory usage trends
- ✅ Connection pool leaks
- ✅ File descriptor leaks
- ✅ Disk space growth (logs, temp files)

---

## 5. Load Testing Tools Recommendation

### Option 1: k6 (Recommended)
**Pros**:
- JavaScript-based, easy to write scenarios
- Built-in metrics and dashboards
- Excellent for API testing
- Open source

**Example Script**:
```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up
    { duration: '5m', target: 100 }, // Stay at 100
    { duration: '2m', target: 0 },   // Ramp down
  ],
};

export default function() {
  // Test stream listing (read from replica)
  let res = http.get('http://localhost:3011/api/streams');
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1);
}
```

---

### Option 2: Apache JMeter
**Pros**:
- GUI for test creation
- Extensive plugins
- Good reporting

**Cons**:
- Java-based (heavier)
- Steeper learning curve

---

### Option 3: Locust
**Pros**:
- Python-based
- Web UI
- Distributed load testing

---

## 6. Database Read/Write Verification

### How to Verify Replica Usage

**Method 1: Query Logging**
```sql
-- Enable on master
ALTER SYSTEM SET log_statement = 'all';
SELECT pg_reload_conf();

-- Monitor logs
podman logs streamvault-postgres-master | grep SELECT
podman logs streamvault-postgres-replica1 | grep SELECT
```

**Method 2: Connection Stats**
```sql
-- Check active connections per database
SELECT
  datname,
  count(*) as connections,
  sum(case when state = 'active' then 1 else 0 end) as active
FROM pg_stat_activity
GROUP BY datname;
```

**Method 3: PgBouncer Stats**
```bash
PGPASSWORD=streamvault123 psql -h localhost -p 6432 -U streamvault pgbouncer -c "SHOW STATS"
```

**Method 4: Custom Application Metrics**
Add to Prisma/code:
```typescript
// Tag read queries
prisma.$on('query', (e) => {
  if (e.query.includes('SELECT')) {
    prometheus.readQueries.inc();
  } else {
    prometheus.writeQueries.inc();
  }
});
```

---

## 7. Current Gaps & Recommendations

### Critical Issues to Fix Before Load Testing

1. **PostgreSQL Replicas Down** ❌
   - Fix replica initialization
   - Verify replication slots
   - Test failover

2. **Jaeger Unhealthy** ❌
   - Fix OTEL Collector connection
   - Verify trace export
   - Test trace sampling

3. **Missing Grafana Dashboards** ❌
   - Create dashboards outlined above
   - Set up alerts
   - Configure data sources

4. **No Read/Write Splitting in Code** ⚠️
   - Prisma needs read replica configuration
   - May need separate connection pools
   - Add metrics to verify routing

---

### Nice-to-Have Additions

1. **Application-Level Metrics**
   - Add Prometheus client to services
   - Expose /metrics endpoint
   - Track business metrics

2. **Database Exporters**
   - Add postgres_exporter for detailed DB metrics
   - Add redis_exporter
   - Add rabbitmq_exporter

3. **Alerting**
   - Configure Prometheus alerts
   - Set up notification channels
   - Define SLOs/SLIs

---

## 8. Can We Test NOW?

### ✅ Yes, We Can Test These:

**User Service**:
- `/api/auth/login` - Authentication
- `/api/auth/register` - User creation
- `/api/users/:id` - User lookup
- `/api/health` - Health check

**Stream Service**:
- `/api/streams` - List streams (read-heavy)
- `/api/streams/:id` - Get stream details
- `/api/health` - Health check

**What We Can Learn**:
- Baseline service performance
- Database master write performance
- Basic error handling
- Application bottlenecks

---

### ❌ We Cannot Test These Yet:

**Database Replicas**:
- Read splitting won't work (replicas down)
- Can't verify master/replica distribution

**Distributed Tracing**:
- Jaeger unhealthy
- Won't see complete request flows

**RTMP Streaming**:
- No load testing tool for RTMP yet
- Would need specialized testing

---

## 9. Recommended Approach

### Step 1: Fix Critical Issues (1-2 hours)
1. Fix PostgreSQL replicas
2. Fix OTEL Collector → Jaeger connection
3. Verify metrics endpoints

### Step 2: Create Basic Dashboards (1 hour)
1. System overview dashboard
2. Database performance dashboard
3. Application metrics dashboard

### Step 3: Write Load Test Scripts (1 hour)
1. Start with k6
2. Create baseline test
3. Create read-heavy test

### Step 4: Run Baseline Tests (30 minutes)
1. Establish baseline metrics
2. Verify observability works
3. Document results

### Step 5: Iterate on Load Tests (ongoing)
1. Gradually increase load
2. Monitor and optimize
3. Fix bottlenecks

---

## 10. Sample k6 Test Suite

I can create a comprehensive test suite that includes:

1. **auth-load-test.js**
   - Test login/register endpoints
   - Measure JWT generation time
   - Verify token validation

2. **stream-read-test.js**
   - Heavy read traffic
   - Test replica distribution
   - Measure cache effectiveness

3. **stream-write-test.js**
   - Stream creation/updates
   - Test master performance
   - Verify replication lag

4. **mixed-workload-test.js**
   - Realistic traffic patterns
   - 80/20 read/write ratio
   - End-to-end scenarios

---

## Next Steps - Your Decision

**Option A: Fix Everything First (Recommended)**
- Fix PostgreSQL replicas
- Fix Jaeger/OTEL
- Create dashboards
- Then do comprehensive load testing

**Option B: Test What We Have Now (Quick Win)**
- Create basic load tests for healthy endpoints
- Establish baseline metrics
- Fix issues in parallel
- Limited observability

**Option C: Incremental Approach (Balanced)**
- Fix PostgreSQL replicas (critical for read/write testing)
- Create basic Grafana dashboards
- Start with simple load tests
- Expand testing as we fix issues

---

## Questions for You

1. **Which approach do you prefer?** (A, B, or C)
2. **What's your primary goal?**
   - Verify read/write splitting works?
   - Find performance bottlenecks?
   - Establish baseline metrics?
   - All of the above?
3. **Time constraints?** How much time can we spend on setup vs testing?
4. **Load test tool preference?** k6, JMeter, Locust, or other?

Let me know, and I'll implement accordingly! 🚀
