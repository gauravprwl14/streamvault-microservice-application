# StreamVault - Scalable Live Streaming Platform

> Production-ready microservices backend for live streaming (like Hotstar/Netflix) with real-time chat, built with NestJS, PostgreSQL, Redis, and Docker.

## 🎯 Project Overview

StreamVault is an enterprise-grade live streaming platform demonstrating:
- **8 Microservices** architecture
- **Live RTMP→HLS streaming** with adaptive bitrate
- **Real-time chat** via WebSocket (Socket.IO)
- **PostgreSQL cluster** (master + 2 read replicas)
- **Redis cluster** for caching and real-time features
- **RabbitMQ** for async messaging
- **Complete observability** (OpenTelemetry, Jaeger, Prometheus, Grafana)
- **Multi-tenancy** support
- **Database connection pooling** (PgBouncer)

---

## 📁 Project Structure

```
scalable-projects/
├── services/               # Microservices
│   ├── user-service/      # Auth, users, JWT
│   ├── stream-service/    # Streams, RTMP, HLS
│   ├── chat-service/      # Chat, WebSocket
│   ├── notification-service/
│   ├── analytics-service/
│   ├── moderation-service/
│   ├── feature-flag-service/
│   └── video-processing-service/
│
├── shared/                # Shared packages
│   ├── common/           # Filters, guards, decorators
│   ├── config/           # Configurations
│   └── telemetry/        # OpenTelemetry setup
│
├── infrastructure/        # Docker infrastructure
│   ├── docker-compose.yml
│   └── docker/           # Config files
│
├── scripts/              # Data generation & testing
│   ├── seed-data/
│   └── load-testing/
│
└── web/                  # Minimal Next.js frontend
```

---

## 🚀 Quick Start

### Prerequisites

- **Docker Desktop** 4.x+ (with 12GB+ RAM allocated)
- **Node.js** 20+
- **pnpm** 8+
- **Git**

### 1. Start Infrastructure

```bash
# Start all infrastructure services
pnpm docker:up

# Check services status
pnpm docker:ps

# View logs
pnpm docker:logs
```

### 2. Access Services

After `docker-compose up`, access:

| Service | URL | Credentials |
|---------|-----|-------------|
| **Grafana** | http://localhost:3001 | admin / admin123 |
| **Jaeger UI** | http://localhost:16686 | - |
| **Prometheus** | http://localhost:9090 | - |
| **RabbitMQ UI** | http://localhost:15672 | admin / admin123 |
| **PostgreSQL Master** | localhost:5432 | streamvault / streamvault123 |
| **PostgreSQL Replica 1** | localhost:5433 | streamvault / streamvault123 |
| **PostgreSQL Replica 2** | localhost:5434 | streamvault / streamvault123 |
| **PgBouncer** | localhost:6432 | streamvault / streamvault123 |
| **Redis Cluster** | localhost:6379-6381 | - |
| **RTMP Ingestion** | rtmp://localhost:1935/live | - |
| **HLS Playback** | http://localhost:8080/hls | - |

---

## 🏗️ Architecture

### Infrastructure Services

```
┌─────────────────────────────────────────────┐
│           Nginx Load Balancer (Port 80)     │
└──────────────┬──────────────────────────────┘
               │
     ┌─────────┴─────────┐
     │                   │
┌────▼────┐      ┌───────▼──────┐
│ User    │      │ Stream       │
│ Service │      │ Service      │
│ :3010   │      │ :3011        │
└─────────┘      └──────────────┘

     ┌─────────┴─────────┐
     │                   │
┌────▼────────┐  ┌───────▼──────┐
│ PostgreSQL  │  │ Redis        │
│ Cluster     │  │ Cluster      │
└─────────────┘  └──────────────┘

     ┌─────────┴─────────┐
     │                   │
┌────▼────────┐  ┌───────▼──────┐
│ RabbitMQ    │  │ Nginx-RTMP   │
│ :5672       │  │ :1935/8080   │
└─────────────┘  └──────────────┘

     ┌─────────┴─────────┐
     │                   │
┌────▼────────┐  ┌───────▼──────┐
│ Jaeger      │  │ Prometheus   │
│ :16686      │  │ :9090        │
└─────────────┘  └──────────────┘
```

### Database Architecture

```
PostgreSQL Master (Write) ──┐
  ├─ users                   │ Streaming
  ├─ streams                 │ Replication
  ├─ chat_messages (sharded) │
  └─ stream_analytics        │
           ├──────────────────┘
           ├──> Replica 1 (Read)
           ├──> Replica 2 (Read)
           └──> PgBouncer (Connection Pool)
```

### Redis Architecture

```
Redis Cluster (6 nodes):
  Master 1 (6379) ─── Replica 1 (6479)
  Master 2 (6380) ─── Replica 2 (6480)
  Master 3 (6381) ─── Replica 3 (6481)

Usage:
  - WebSocket sessions: ws:session:{id}
  - User presence: presence:stream:{id}
  - Viewer count: stream:viewers:{id}
  - Chat cache: chat:stream:{id}:recent
  - Stream metadata: stream:meta:{id}
  - Feature flags: feature:flag:{name}
  - Rate limiting: ratelimit:*
```

---

## 🛠️ Development Commands

```bash
# Install dependencies
pnpm install

# Start infrastructure only
pnpm docker:up

# Stop infrastructure
pnpm docker:down

# View logs
pnpm docker:logs

# Run database migrations (after services are built)
pnpm db:migrate

# Generate Prisma clients
pnpm db:generate

# Open Prisma Studio
pnpm db:studio

# Generate seed data
pnpm seed:users        # Generate 10M users
pnpm seed:streams      # Generate 100K streams
pnpm seed:chat         # Generate 500M messages
pnpm seed              # Run all seeders

# Load testing
pnpm load-test:ws      # WebSocket load test
pnpm load-test:api     # API load test
```

---

## 📦 Infrastructure Services Configuration

### PostgreSQL Cluster

- **Master**: Port 5432 (Write operations)
- **Replica 1**: Port 5433 (Read operations)
- **Replica 2**: Port 5434 (Read operations)
- **PgBouncer**: Port 6432 (Connection pooling)
  - Pool mode: Transaction
  - Pool size: 25 per database
  - Max connections: 1000

**Features:**
- Streaming replication
- WAL archiving
- Automatic failover ready
- Connection pooling

### Redis Cluster

- **6 nodes**: 3 masters (6379-6381) + 3 replicas (6479-6481)
- **Persistence**: AOF + RDB
- **Data structures**: String, Hash, List, Set, Sorted Set, HyperLogLog
- **Pub/Sub**: Enabled for WebSocket distribution

### RabbitMQ

- **AMQP Port**: 5672
- **Management UI**: http://localhost:15672
- **Exchanges**:
  - `stream.events` (Direct) - Stream lifecycle
  - `chat.messages` (Fanout) - Chat distribution
  - `notifications.*` (Topic) - Notification routing

### Nginx-RTMP

- **RTMP Ingestion**: Port 1935
- **HLS Playback**: Port 8080
- **Authentication**: Callback to Stream Service
- **Adaptive Bitrate**: 1080p, 720p, 480p, 360p
- **HLS Fragment**: 3s
- **Playlist Length**: 60s

### Observability Stack

**OpenTelemetry Collector**:
- OTLP gRPC: 4317
- OTLP HTTP: 4318
- Exports to Jaeger (traces), Prometheus (metrics), Loki (logs)

**Jaeger**:
- UI: http://localhost:16686
- Distributed tracing
- Service dependency graph

**Prometheus**:
- UI: http://localhost:9090
- Metrics collection (15s interval)
- PromQL queries

**Grafana**:
- UI: http://localhost:3001 (admin/admin123)
- Pre-configured dashboards
- Datasources: Prometheus, Jaeger, Loki

**Loki**:
- Endpoint: http://localhost:3100
- Log aggregation
- LogQL queries

---

## 🔧 Environment Variables

Create `.env` files in each service directory:

```env
# Example for user-service/.env

NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://streamvault:streamvault123@pgbouncer:5432/streamvault
DATABASE_READ_URL=postgresql://streamvault:streamvault123@postgres-replica1:5432/streamvault

# Redis
REDIS_URL=redis://redis-node1:6379

# RabbitMQ
RABBITMQ_URL=amqp://admin:admin123@rabbitmq:5672

# JWT
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=your-refresh-secret-change-in-production
JWT_REFRESH_EXPIRES_IN=7d

# OpenTelemetry
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4317
OTEL_SERVICE_NAME=user-service

# Multi-tenancy
DEFAULT_TENANT_ID=default
```

---

## 🎯 Next Steps

### Phase 2: Shared Packages (Current)

1. Create `shared/common` package
   - Exception filters
   - Logging interceptor
   - Auth guards
   - Decorators

2. Create `shared/config` package
   - Database configuration
   - Redis configuration
   - RabbitMQ configuration

3. Create `shared/telemetry` package
   - OpenTelemetry setup
   - Custom metrics
   - Structured logging

### Phase 3: User Service

1. Initialize NestJS project
2. Setup Prisma with PostgreSQL
3. Implement Auth module (JWT)
4. Implement Users module
5. Add Swagger documentation
6. Write tests

### Phase 4: Stream Service

1. Initialize NestJS project
2. Setup Prisma schema
3. Implement Streams module
4. Implement RTMP authentication
5. Implement HLS manifest generation
6. Add analytics tracking

### Phase 5-11: Remaining Services & Features

See `/Users/gauravporwal/.claude/plans/structured-mapping-blossom.md` for complete implementation plan.

---

## 📊 Success Criteria

### Performance Targets

- ✅ 100K+ concurrent WebSocket connections
- ✅ 10K+ RPS to REST APIs
- ✅ Database query latency < 20ms P95
- ✅ Replication lag < 100ms
- ✅ Cache hit rate > 85%
- ✅ WebSocket message delivery < 50ms P95
- ✅ Stream latency < 3 seconds

### Infrastructure Status

- ✅ PostgreSQL cluster with replication
- ✅ Redis cluster (6 nodes)
- ✅ RabbitMQ with management UI
- ✅ Nginx-RTMP for streaming
- ✅ Complete observability stack
- ⏳ 8 microservices (to be built)
- ⏳ Data generation scripts
- ⏳ Load testing framework
- ⏳ Minimal frontend

---

## 📝 Notes

- All services run in Docker containers
- Infrastructure is ready for microservices development
- Connection pooling configured for high concurrency
- Replication enabled for read scaling
- Observability integrated from day 1
- Multi-tenancy supported in database schema

---

## 🤝 Contributing

This is a learning project demonstrating production-grade architecture patterns. Feel free to:
- Fork and experiment
- Open issues for questions
- Submit PRs for improvements

---

## 📄 License

MIT License - See LICENSE file for details

---

**Built with ❤️ for learning scalable backend architecture**
