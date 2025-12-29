# Docker Compose Configuration Guide

This document explains the complete Docker Compose setup for StreamVault infrastructure and microservices.

## Overview

The `infrastructure/docker-compose.yml` file defines **18+ services** organized into logical groups:

1. **Database Layer**: PostgreSQL cluster + PgBouncer
2. **Cache Layer**: Redis cluster
3. **Message Queue**: RabbitMQ
4. **Media Processing**: Nginx-RTMP + FFmpeg
5. **Observability**: OpenTelemetry, Jaeger, Prometheus, Grafana, Loki
6. **Microservices**: User, Stream, Chat, etc.
7. **Load Balancer**: Nginx

## File Structure

```yaml
version: '3.8'

networks:
  streamvault-network:
    driver: bridge

volumes:
  postgres-master-data:
  postgres-replica1-data:
  # ... (17 volumes total)

services:
  # PostgreSQL Cluster (4 services)
  # Redis Cluster (4 services)
  # RabbitMQ (1 service)
  # Nginx-RTMP (1 service)
  # Observability (5 services)
  # Microservices (8 services)
  # Load Balancer (1 service)
```

## Networks

### streamvault-network

**Type**: Bridge network

**Purpose**: All services communicate through this network

**Benefits**:
- Services can reference each other by name
- Isolated from host network
- Controlled communication between services

**Example**:
```yaml
# Service can connect to postgres-master by name
DATABASE_URL: postgresql://user:pass@postgres-master:5432/db
```

## Volumes

### Named Volumes

All data is persisted using named Docker volumes:

```yaml
volumes:
  # PostgreSQL data
  postgres-master-data:      # Master database data
  postgres-replica1-data:    # Replica 1 data
  postgres-replica2-data:    # Replica 2 data

  # Redis data
  redis-node1-data:          # Redis node 1
  redis-node2-data:          # Redis node 2
  redis-node3-data:          # Redis node 3

  # Message queue
  rabbitmq-data:             # RabbitMQ messages

  # Observability
  prometheus-data:           # Metrics storage
  grafana-data:              # Dashboards and settings

  # Media
  hls-data:                  # HLS stream fragments
```

**Volume Management**:
```bash
# List volumes
podman volume ls

# Inspect volume
podman volume inspect streamvault_postgres-master-data

# Backup volume
podman run --rm -v streamvault_postgres-master-data:/data -v $(pwd):/backup alpine tar czf /backup/postgres-backup.tar.gz /data

# Restore volume
podman run --rm -v streamvault_postgres-master-data:/data -v $(pwd):/backup alpine tar xzf /backup/postgres-backup.tar.gz -C /

# Remove all volumes (WARNING: Deletes all data)
podman-compose down -v
```

## PostgreSQL Cluster

### postgres-master

```yaml
postgres-master:
  image: postgres:15-alpine
  container_name: streamvault-postgres-master
  environment:
    POSTGRES_USER: streamvault
    POSTGRES_PASSWORD: streamvault123
    POSTGRES_DB: streamvault
    POSTGRES_INITDB_ARGS: "-E UTF8"
  ports:
    - "5432:5432"
  volumes:
    - postgres-master-data:/var/lib/postgresql/data
    - ./docker/postgres/init-master.sh:/docker-entrypoint-initdb.d/init-master.sh
    - ./docker/postgres/postgresql-master.conf:/etc/postgresql/postgresql.conf
  command: postgres -c config_file=/etc/postgresql/postgresql.conf
  networks:
    - streamvault-network
  healthcheck:
    test: ["CMD-SHELL", "pg_isready -U streamvault"]
    interval: 10s
    timeout: 5s
    retries: 5
```

**Key Points**:
- Uses Alpine Linux (smaller image)
- Custom initialization script for replication setup
- Custom PostgreSQL configuration
- Health check ensures database is ready
- Exposed on port 5432 for direct access

### postgres-replica1 & postgres-replica2

```yaml
postgres-replica1:
  image: postgres:15-alpine
  container_name: streamvault-postgres-replica1
  environment:
    POSTGRES_USER: streamvault
    POSTGRES_PASSWORD: streamvault123
    PGUSER: replicator
    PGPASSWORD: replicator123
  ports:
    - "5433:5432"
  volumes:
    - postgres-replica1-data:/var/lib/postgresql/data
    - ./docker/postgres/init-replica.sh:/docker-entrypoint-initdb.d/init-replica.sh
  depends_on:
    postgres-master:
      condition: service_healthy
  networks:
    - streamvault-network
```

**Key Points**:
- Waits for master to be healthy before starting
- Uses replicator user for streaming replication
- Initialization script sets up replication from master
- Read-only replicas for scaling reads

### pgbouncer

```yaml
pgbouncer:
  image: edoburu/pgbouncer:latest
  container_name: streamvault-pgbouncer
  environment:
    DATABASE_URL: "postgres://streamvault:streamvault123@postgres-master:5432/streamvault"
    POOL_MODE: transaction
    MAX_CLIENT_CONN: 1000
    DEFAULT_POOL_SIZE: 25
    SERVER_IDLE_TIMEOUT: 600
    SERVER_LIFETIME: 3600
  ports:
    - "6432:5432"
  depends_on:
    postgres-master:
      condition: service_healthy
  networks:
    - streamvault-network
```

**Configuration Explained**:
- `POOL_MODE: transaction` - Releases connection after each transaction
- `MAX_CLIENT_CONN: 1000` - Up to 1000 client connections
- `DEFAULT_POOL_SIZE: 25` - 25 actual connections to PostgreSQL
- `SERVER_IDLE_TIMEOUT: 600` - Close idle connections after 10 minutes
- `SERVER_LIFETIME: 3600` - Recycle connections after 1 hour

## Redis Cluster

### redis-node1, redis-node2, redis-node3

```yaml
redis-node1:
  image: redis:7-alpine
  container_name: streamvault-redis-node1
  command: redis-server --port 6379 --cluster-enabled yes --cluster-config-file nodes.conf --cluster-node-timeout 5000 --appendonly yes --appendfilename appendonly.aof
  ports:
    - "6379:6379"
    - "16379:16379"  # Cluster bus port
  volumes:
    - redis-node1-data:/data
  networks:
    - streamvault-network
  healthcheck:
    test: ["CMD", "redis-cli", "ping"]
    interval: 10s
    timeout: 5s
    retries: 5
```

**Cluster Configuration**:
- `--cluster-enabled yes` - Enable cluster mode
- `--appendonly yes` - Persistence via AOF
- Port 6379 for client connections
- Port 16379 for cluster communication

### redis-cluster-init

```yaml
redis-cluster-init:
  image: redis:7-alpine
  container_name: streamvault-redis-cluster-init
  command: >
    sh -c "sleep 10 &&
           redis-cli --cluster create
           redis-node1:6379
           redis-node2:6380
           redis-node3:6381
           --cluster-replicas 0
           --cluster-yes"
  depends_on:
    redis-node1:
      condition: service_healthy
    redis-node2:
      condition: service_healthy
    redis-node3:
      condition: service_healthy
  networks:
    - streamvault-network
  restart: "no"
```

**Purpose**: One-time initialization to create Redis cluster

## RabbitMQ

```yaml
rabbitmq:
  image: rabbitmq:3-management-alpine
  container_name: streamvault-rabbitmq
  environment:
    RABBITMQ_DEFAULT_USER: admin
    RABBITMQ_DEFAULT_PASS: admin123
    RABBITMQ_DEFAULT_VHOST: /
  ports:
    - "5672:5672"    # AMQP
    - "15672:15672"  # Management UI
  volumes:
    - rabbitmq-data:/var/lib/rabbitmq
  networks:
    - streamvault-network
  healthcheck:
    test: ["CMD", "rabbitmq-diagnostics", "ping"]
    interval: 30s
    timeout: 10s
    retries: 5
```

**Ports**:
- `5672` - AMQP protocol for message queue
- `15672` - Web-based management UI

## Nginx-RTMP

```yaml
nginx-rtmp:
  image: tiangolo/nginx-rtmp
  container_name: streamvault-nginx-rtmp
  ports:
    - "1935:1935"  # RTMP
    - "8080:8080"  # HLS
  volumes:
    - ./docker/nginx/nginx.conf:/etc/nginx/nginx.conf
    - hls-data:/tmp/hls
  networks:
    - streamvault-network
```

**Purpose**:
- Receives RTMP streams on port 1935
- Converts to HLS and serves on port 8080
- Stores HLS fragments in shared volume

## Observability Stack

### OpenTelemetry Collector

```yaml
otel-collector:
  image: otel/opentelemetry-collector-contrib:latest
  container_name: streamvault-otel-collector
  command: ["--config=/etc/otel-collector-config.yaml"]
  volumes:
    - ./docker/otel/config.yaml:/etc/otel-collector-config.yaml
  ports:
    - "4317:4317"   # OTLP gRPC
    - "4318:4318"   # OTLP HTTP
    - "8888:8888"   # Prometheus metrics
    - "8889:8889"   # Prometheus exporter
  networks:
    - streamvault-network
```

**Purpose**: Central collection point for traces, metrics, and logs

### Jaeger

```yaml
jaeger:
  image: jaegertracing/all-in-one:latest
  container_name: streamvault-jaeger
  environment:
    COLLECTOR_OTLP_ENABLED: "true"
  ports:
    - "16686:16686"  # Jaeger UI
    - "14268:14268"  # Jaeger collector
  networks:
    - streamvault-network
```

**Purpose**: Distributed tracing UI and storage

### Prometheus

```yaml
prometheus:
  image: prom/prometheus:latest
  container_name: streamvault-prometheus
  command:
    - '--config.file=/etc/prometheus/prometheus.yml'
    - '--storage.tsdb.path=/prometheus'
  volumes:
    - ./docker/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
    - prometheus-data:/prometheus
  ports:
    - "9090:9090"
  networks:
    - streamvault-network
```

**Purpose**: Time-series metrics storage and querying

### Grafana

```yaml
grafana:
  image: grafana/grafana:latest
  container_name: streamvault-grafana
  environment:
    GF_SECURITY_ADMIN_PASSWORD: admin
    GF_SECURITY_ADMIN_USER: admin
  volumes:
    - grafana-data:/var/lib/grafana
    - ./docker/grafana/provisioning:/etc/grafana/provisioning
  ports:
    - "3001:3000"
  depends_on:
    - prometheus
  networks:
    - streamvault-network
```

**Purpose**: Visualization dashboards for metrics

### Loki

```yaml
loki:
  image: grafana/loki:latest
  container_name: streamvault-loki
  command: -config.file=/etc/loki/local-config.yaml
  ports:
    - "3100:3100"
  networks:
    - streamvault-network
```

**Purpose**: Log aggregation and querying

## Microservices

### user-service

```yaml
user-service:
  build:
    context: ..
    dockerfile: services/user-service/Dockerfile
  container_name: streamvault-user-service
  environment:
    NODE_ENV: development
    PORT: 3010
    DATABASE_URL: postgresql://streamvault:streamvault123@pgbouncer:5432/streamvault
    REDIS_HOST: redis-node1
    REDIS_PORT: 6379
    RABBITMQ_URL: amqp://admin:admin123@rabbitmq:5672
    JWT_SECRET: dev-jwt-secret-change-in-production-32chars
    OTEL_SERVICE_NAME: user-service
    OTEL_EXPORTER_OTLP_ENDPOINT: http://otel-collector:4317
  ports:
    - "3010:3010"
  depends_on:
    pgbouncer:
      condition: service_healthy
    postgres-master:
      condition: service_healthy
    redis-node1:
      condition: service_healthy
    rabbitmq:
      condition: service_healthy
  networks:
    - streamvault-network
  healthcheck:
    test: ["CMD-SHELL", "wget --spider -q http://localhost:3010/api/health/live || exit 1"]
    interval: 30s
    timeout: 3s
    start_period: 40s
    retries: 3
  restart: unless-stopped
```

**Key Features**:
- Builds from Dockerfile
- Environment variables for configuration
- Health check on `/api/health/live`
- Waits for dependencies to be healthy
- Auto-restart on failure

### Additional Services (To Be Added)

Similar configuration for:
- stream-service (Port 3011)
- chat-service (Port 3012)
- notification-service (Port 3013)
- analytics-service (Port 3014)
- moderation-service (Port 3015)
- feature-flag-service (Port 3016)
- video-processing-service (Port 3017)

## Load Balancer

### nginx-lb

```yaml
nginx-lb:
  image: nginx:alpine
  container_name: streamvault-nginx-lb
  volumes:
    - ./docker/nginx/lb.conf:/etc/nginx/nginx.conf
  ports:
    - "80:80"
  networks:
    - streamvault-network
  healthcheck:
    test: ["CMD", "wget", "--spider", "-q", "http://localhost/health"]
    interval: 10s
    timeout: 5s
    retries: 3
```

**Purpose**: Routes requests to appropriate microservices

**Example routing**:
```
http://localhost/api/auth/* → user-service:3010
http://localhost/api/streams/* → stream-service:3011
http://localhost/api/chat/* → chat-service:3012
```

## Common Commands

### Start All Services

```bash
cd infrastructure

# Start everything
podman-compose up -d

# Start with build
podman-compose up -d --build

# View logs
podman-compose logs -f

# View specific service logs
podman-compose logs -f user-service
```

### Start Specific Services

```bash
# Start only database
podman-compose up -d postgres-master pgbouncer

# Start database + cache
podman-compose up -d postgres-master pgbouncer redis-node1

# Start infrastructure only (no microservices)
podman-compose up -d postgres-master pgbouncer redis-node1 rabbitmq
```

### Stop Services

```bash
# Stop all services
podman-compose down

# Stop and remove volumes (deletes data)
podman-compose down -v

# Stop specific service
podman-compose stop user-service
```

### Rebuild Services

```bash
# Rebuild all services
podman-compose build

# Rebuild specific service
podman-compose build user-service

# Rebuild and restart
podman-compose up -d --build user-service
```

### Scale Services

```bash
# Scale user-service to 3 instances
podman-compose up -d --scale user-service=3

# Scale multiple services
podman-compose up -d --scale user-service=3 --scale stream-service=2
```

## Service Dependencies

```
Load Balancer (nginx-lb)
    ↓
Microservices (user, stream, chat, etc.)
    ↓
├─ Database (pgbouncer → postgres-master)
├─ Cache (redis-node1, redis-node2, redis-node3)
├─ Queue (rabbitmq)
└─ Observability (otel-collector → jaeger, prometheus)
```

## Health Checks

All services include health checks to ensure they're ready:

```yaml
healthcheck:
  test: ["CMD-SHELL", "command to check health"]
  interval: 30s        # Check every 30 seconds
  timeout: 3s          # Timeout after 3 seconds
  start_period: 40s    # Grace period on startup
  retries: 3           # Retry 3 times before marking unhealthy
```

## Environment Variables

### Development vs Production

**Development** (current):
```yaml
NODE_ENV: development
JWT_SECRET: dev-jwt-secret-change-in-production-32chars
```

**Production** (use secrets):
```yaml
NODE_ENV: production
JWT_SECRET: ${JWT_SECRET}  # From environment or secrets manager
```

### Using .env file

```bash
# Create .env file
cat > infrastructure/.env << 'EOF'
POSTGRES_PASSWORD=secure_password
RABBITMQ_PASSWORD=secure_password
JWT_SECRET=very_secure_secret_key_32_chars
EOF

# Reference in docker-compose.yml
environment:
  POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
```

## Resource Limits

To prevent services from consuming all resources:

```yaml
user-service:
  deploy:
    resources:
      limits:
        cpus: '1.0'
        memory: 512M
      reservations:
        cpus: '0.5'
        memory: 256M
```

## Troubleshooting

### Service won't start

```bash
# Check logs
podman-compose logs service-name

# Check if dependencies are healthy
podman-compose ps

# Restart service
podman-compose restart service-name
```

### Port conflicts

```bash
# Find process using port
lsof -i :3010

# Kill process
kill -9 <PID>

# Change port in docker-compose.yml
ports:
  - "3011:3010"  # Host:Container
```

### Network issues

```bash
# Recreate network
podman-compose down
podman network rm streamvault_streamvault-network
podman-compose up -d

# Check network connectivity
podman exec user-service ping postgres-master
```

## Best Practices

1. **Use health checks** for all services
2. **Wait for dependencies** using `depends_on` with `condition: service_healthy`
3. **Persist data** with named volumes
4. **Use environment variables** for configuration
5. **Implement restart policies** (`unless-stopped`, `always`)
6. **Resource limits** to prevent resource exhaustion
7. **Logging** to stdout/stderr for container log collection
8. **Security** - change default passwords in production

## Next Steps

- [Getting Started Guide](./getting-started.md)
- [Database Setup](./database-setup.md)
- [Services Overview](./services-overview.md)
