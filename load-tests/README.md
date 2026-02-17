# StreamVault Load Testing Suite

Comprehensive load testing scripts using k6 to test the StreamVault platform's performance, scalability, database replication, and WebSocket communications.

## Prerequisites

1. **Install k6**:
   ```bash
   # macOS
   brew install k6

   # Linux
   sudo gpg -k
   sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
   echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
   sudo apt-get update
   sudo apt-get install k6

   # Windows
   choco install k6
   ```

2. **Ensure all services are running**:
   ```bash
   cd infrastructure
   podman-compose ps
   ```

## Test Scripts

### 1. Authentication Load Test (`auth-load-test.js`)
**Purpose**: Tests user registration, login, and JWT token generation.

**Stages**:
- Ramp up to 10 users (1 min)
- Ramp up to 50 users (3 min)
- Sustain 50 users (2 min)
- Ramp down (1 min)

**Metrics**:
- Login attempts
- Registration attempts
- JWT generation time

**Run**:
```bash
k6 run auth-load-test.js
```

### 2. Read-Heavy Load Test (`stream-read-test.js`)
**Purpose**: Tests read replica performance with heavy read traffic.

**Stages**:
- Ramp up to 50 users (1 min)
- Ramp up to 200 users (3 min)
- Sustain 200 users (5 min)
- Spike to 300 users (2 min)
- Sustain spike (3 min)
- Ramp down (1 min)

**What it tests**:
- Database replica performance
- Read query distribution
- Cache effectiveness
- Replication lag under load

**Run**:
```bash
k6 run stream-read-test.js
```

**Monitor in Grafana**:
- Dashboard: "Database Performance"
- Check: Replica connections, replication lag, query distribution

### 3. Write-Heavy Load Test (`stream-write-test.js`)
**Purpose**: Tests master database performance with heavy write traffic.

**Stages**:
- Ramp up to 10 users (1 min)
- Ramp up to 30 users (2 min)
- Ramp up to 50 users (3 min)
- Sustain 50 users (2 min)
- Ramp down (1 min)

**What it tests**:
- Master database write performance
- Transaction throughput
- Replication lag under write pressure
- Lock contention

**Run**:
```bash
k6 run stream-write-test.js
```

**Monitor in Grafana**:
- Dashboard: "Database Performance"
- Check: Master connections, transaction rate, replication lag, deadlocks

### 4. Mixed Workload Test (`mixed-workload-test.js`)
**Purpose**: Simulates realistic production traffic with 80% reads and 20% writes.

**Stages**:
- Ramp up (2 min) - 160 read users, 40 write users
- Sustain (5 min) - 200 total users
- Spike (2 min) - 300 total users
- Sustain spike (3 min)
- Ramp down (2 min)

**What it tests**:
- Overall system performance
- Read/write balance
- Master-replica coordination
- Cache effectiveness
- Resource utilization

**Run**:
```bash
k6 run mixed-workload-test.js
```

### 5. Chat WebSocket Load Test (`chat-websocket-test.js`)
**Purpose**: Tests real-time chat WebSocket connections and message throughput.

**Stages**:
- Ramp up to 10 users (30s)
- Ramp up to 50 users (1 min)
- Ramp up to 100 users (2 min)
- Sustain 100 users (2 min)
- Spike to 200 users (1 min)
- Sustain spike (2 min)
- Ramp down (1 min)

**What it tests**:
- Concurrent WebSocket connections
- Message sending/receiving
- Room join/leave operations
- Typing indicators
- Connection duration and stability
- Redis pub/sub for horizontal scaling

**Run**:
```bash
k6 run chat-websocket-test.js
```

**Monitor in Grafana**:
- Dashboard: "Application Performance"
- Check: WebSocket connections, message rates, chat latency

### 6. Chat HTTP API Load Test (`chat-http-test.js`)
**Purpose**: Tests chat service REST API endpoints.

**Stages**:
- Ramp up to 20 users (30s)
- Ramp up to 50 users (1 min)
- Sustain 100 users (2 min)
- Spike to 150 users (1 min)
- Sustain spike (2 min)
- Ramp down (1 min)

**What it tests**:
- Chat history retrieval
- Room settings management
- Chat statistics
- Authentication and authorization
- Database read performance for chat data

**Run**:
```bash
k6 run chat-http-test.js
```

## Environment Variables

You can customize the target URLs:

```bash
# Default values
export USER_SERVICE_URL=http://localhost:3010
export STREAM_SERVICE_URL=http://localhost:3011

# Run with custom URLs
USER_SERVICE_URL=http://192.168.1.100:3010 k6 run auth-load-test.js
```

## Running All Tests Sequentially

Use the provided runner script:

```bash
./run-all-tests.sh
```

Or run manually:

```bash
# 1. Authentication test
k6 run auth-load-test.js

# 2. Read-heavy test (test replicas)
k6 run stream-read-test.js

# 3. Write-heavy test (test master)
k6 run stream-write-test.js

# 4. Mixed workload (realistic scenario)
k6 run mixed-workload-test.js
```

## Monitoring During Tests

### Grafana Dashboards

Open Grafana at http://localhost:3001 (admin/admin123):

1. **System Overview** - Overall request rates, error rates, response times
2. **Database Performance** - Master/replica metrics, replication lag, query distribution
3. **Application Performance** - Service-specific metrics, endpoint performance
4. **Infrastructure Health** - Redis, RabbitMQ, Nginx-RTMP status

### Jaeger Tracing

Open Jaeger at http://localhost:16686:
- Select service: `user-service` or `stream-service`
- View distributed traces
- Identify slow queries and bottlenecks

### Prometheus Queries

Open Prometheus at http://localhost:9090:
- Query custom metrics
- Check service health
- View raw metric data

## Interpreting Results

### Success Criteria

#### Authentication Test
- ✅ p95 latency < 300ms
- ✅ Error rate < 1%
- ✅ At least 100 successful logins

#### Read-Heavy Test
- ✅ p95 latency < 200ms
- ✅ Error rate < 0.5%
- ✅ Replicas handling reads
- ✅ Replication lag < 1 second
- ✅ At least 5000 read queries

#### Write-Heavy Test
- ✅ p95 latency < 500ms
- ✅ Error rate < 1%
- ✅ Master handling all writes
- ✅ Replication lag < 2 seconds
- ✅ At least 100 streams created
- ✅ No deadlocks

#### Mixed Workload Test
- ✅ Overall p95 latency < 400ms
- ✅ Error rate < 1%
- ✅ Read/write ratio approximately 80/20
- ✅ System stable for 14+ minutes
- ✅ No service crashes

### Key Metrics to Watch

1. **Response Time**:
   - p50, p95, p99 percentiles
   - Spikes indicate performance issues

2. **Error Rate**:
   - Should be < 1% for all tests
   - 5xx errors indicate server issues

3. **Replication Lag**:
   - Should be < 1 second for reads
   - Should be < 2 seconds under write load

4. **Database Connections**:
   - Master should have moderate connections
   - Replicas should have higher connections during read tests

5. **Resource Usage**:
   - CPU < 80% sustained
   - Memory stable (no leaks)
   - Event loop lag < 100ms

## Troubleshooting

### High Error Rates
- Check service logs: `podman logs streamvault-user-service`
- Check database connections
- Verify network connectivity

### High Latency
- Check database slow query logs
- Check replication lag
- Monitor CPU/memory usage
- Look for N+1 queries in Jaeger

### Replication Lag
- Check master write load
- Verify replica configuration
- Check network between master and replicas
- Monitor WAL segment backlog

## Best Practices

1. **Baseline First**: Run tests on a clean system to establish baseline metrics
2. **Gradual Load**: Don't jump to maximum load immediately
3. **Monitor Everything**: Keep Grafana dashboards open during tests
4. **Document Results**: Save screenshots and metrics for comparison
5. **Iterative Improvement**: Run tests → identify bottlenecks → optimize → repeat
6. **Clean State**: Reset database between major test runs if needed

## Advanced Usage

### Custom Test Duration
```bash
# Run for specific duration
k6 run --duration 10m mixed-workload-test.js
```

### Output Results to File
```bash
# JSON output
k6 run --out json=results.json auth-load-test.js

# InfluxDB output (if you have InfluxDB)
k6 run --out influxdb=http://localhost:8086/k6 mixed-workload-test.js
```

### Debugging
```bash
# Verbose output
k6 run --verbose auth-load-test.js

# HTTP debug
k6 run --http-debug auth-load-test.js
```

## Next Steps

After running load tests:

1. Analyze Grafana dashboards
2. Review Jaeger traces for slow requests
3. Check Prometheus metrics for anomalies
4. Document performance bottlenecks
5. Optimize identified issues
6. Re-run tests to verify improvements

---

**Note**: These tests generate significant load. Run them in a controlled environment and monitor system resources carefully.
