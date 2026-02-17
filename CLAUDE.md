# StreamVault - AI Assistant Reference Guide

> **Purpose**: This file serves as the central reference for AI assistants (Claude, GPT, etc.) working on the StreamVault project. It provides a complete overview of the project structure, architecture, current status, and development workflows.

**Last Updated**: 2026-01-17
**Project Status**: ~50% Complete (In Active Development)

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Current Status](#current-status)
6. [Services](#services)
7. [Infrastructure](#infrastructure)
8. [Development Workflow](#development-workflow)
9. [Testing & Quality](#testing--quality)
10. [Observability](#observability)
11. [Known Issues](#known-issues)
12. [Quick Reference](#quick-reference)

---

## Project Overview

**StreamVault** is a scalable live streaming platform (like Twitch) built with a microservices architecture. It demonstrates enterprise-grade design patterns for handling high-traffic, real-time applications.

### Goals
- **Educational**: Demonstrate scalable microservices architecture
- **Production-Ready**: Build with enterprise patterns (connection pooling, read replicas, distributed tracing)
- **Real-World**: Handle 100K+ concurrent WebSocket connections, 10K RPS
- **Complete Stack**: Backend services + frontend + infrastructure + observability

### Key Features
- Live streaming (RTMP ingestion, HLS playback)
- User authentication & authorization (JWT)
- Real-time chat (WebSocket)
- Video on Demand (VOD)
- Analytics & metrics
- Distributed tracing
- Multi-tenancy support

---

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Nginx Load Balancer                     │
│                         (Port 80)                            │
└──────────────┬──────────────────────────────────────────────┘
               │
     ┌─────────┼────────┬────────┬────────┬────────┐
     │         │        │        │        │        │
┌────▼───┐ ┌──▼──┐ ┌───▼──┐ ┌───▼──┐ ┌──▼──┐ ┌──▼──┐
│  User  │ │Stream│ │ Chat │ │Notif.│ │Analy│ │More │
│ :3010  │ │:3011 │ │:3012 │ │:3013 │ │:3014│ │...  │
└────┬───┘ └──┬──┘ └───┬──┘ └───┬──┘ └──┬──┘ └──┬──┘
     │        │        │        │       │       │
     └────────┴────────┴────────┴───────┴───────┘
                       │
          ┌────────────┼────────────┐
          │            │            │
     ┌────▼────┐  ┌───▼────┐  ┌───▼────┐
     │PostgreSQL│  │ Redis  │  │RabbitMQ│
     │  Cluster │  │Cluster │  │        │
     └──────────┘  └────────┘  └────────┘
```

### Database Architecture

```
Application Layer → PgBouncer (Connection Pooling)
                         ↓
           ┌─────────────┴─────────────────┐
           ↓                               ↓
    PostgreSQL Master           PostgreSQL Replicas
    (Port 5432)                 (Ports 5433, 5434)
    READ + WRITE                READ ONLY
```

### Observability Flow

```
Services → OTEL Collector → Jaeger (Traces)
                          → Prometheus (Metrics)
                          → Loki (Logs)
                          → Grafana (Dashboards)
```

---

## Technology Stack

### Backend Services
- **Runtime**: Node.js 20+
- **Framework**: NestJS (TypeScript)
- **ORM**: Prisma
- **Validation**: class-validator, class-transformer
- **Authentication**: Passport.js (JWT, Local)
- **API Docs**: Swagger/OpenAPI

### Databases
- **Primary**: PostgreSQL 15 (Master + 2 Replicas)
- **Cache**: Redis 7 (3-node cluster)
- **Connection Pool**: PgBouncer
- **Message Queue**: RabbitMQ 3

### Media Processing
- **RTMP Server**: Nginx-RTMP
- **Video Transcoding**: FFmpeg
- **Streaming Protocol**: HLS (HTTP Live Streaming)

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **Forms**: React Hook Form
- **Video Player**: Video.js

### Observability
- **Tracing**: OpenTelemetry + Jaeger
- **Metrics**: Prometheus + Grafana
- **Logs**: Loki
- **Collector**: OTEL Collector (Contrib)

### DevOps
- **Containerization**: Docker/Podman
- **Orchestration**: Docker Compose (dev), Kubernetes (planned)
- **Package Manager**: pnpm (monorepo)
- **Version Control**: Git

---

## Project Structure

```
scalable-projects/
├── services/                    # Microservices
│   ├── user-service/           # ✅ Authentication & user management (100%)
│   ├── stream-service/         # ✅ Stream management & RTMP (100%)
│   ├── chat-service/           # ❌ Real-time chat (0%)
│   ├── notification-service/   # ❌ Push/email notifications (0%)
│   ├── analytics-service/      # ❌ Platform analytics (0%)
│   ├── moderation-service/     # ❌ Content moderation (0%)
│   ├── feature-flag-service/   # ❌ Feature toggles (0%)
│   └── video-processing-service/ # ❌ VOD processing (0%)
│
├── shared/                      # Shared packages
│   ├── common/                 # ✅ Guards, filters, interceptors, DTOs
│   ├── config/                 # ✅ Environment config & validation
│   ├── telemetry/              # ✅ OpenTelemetry setup
│   └── database/               # ❌ Shared DB utilities (planned)
│
├── web/                        # Frontend applications
│   └── streaming-app/          # ✅ Next.js web app (100%)
│
├── infrastructure/             # Docker Compose & configs
│   ├── docker-compose.yml      # All services definition
│   ├── docker/                 # Service-specific configs
│   │   ├── postgres/           # PostgreSQL master/replica configs
│   │   ├── redis/              # Redis cluster setup
│   │   ├── nginx/              # Nginx-RTMP + Load Balancer
│   │   ├── otel/               # OpenTelemetry collector config
│   │   ├── prometheus/         # Prometheus config + alerts
│   │   ├── grafana/            # Grafana dashboards
│   │   └── alertmanager/       # Alertmanager config
│   └── storage/                # Persistent storage
│       └── videos/             # VOD files
│
├── scripts/                    # Utility scripts
│   ├── convert-video.sh        # Video format conversion
│   ├── convert-all-videos.sh   # Batch video conversion
│   └── README.md
│
├── e2e/                        # End-to-end tests (planned)
├── load-tests/                 # ✅ k6 load testing scripts
│   ├── auth-load-test.js       # Authentication load tests
│   ├── stream-read-test.js     # Read-heavy replica tests
│   ├── stream-write-test.js    # Write-heavy master tests
│   ├── mixed-workload-test.js  # Production simulation
│   └── run-all-tests.sh        # Test runner
│
├── docs/                       # Documentation
│   ├── README.md               # Documentation index
│   ├── getting-started.md      # Setup guide
│   ├── services-overview.md    # Services architecture
│   ├── database-setup.md       # Database configuration
│   ├── docker-compose.md       # Docker Compose guide
│   ├── load-testing-plan.md    # Load testing strategy
│   ├── video-and-tracing-setup.md
│   └── container-restart-guide.md
│
├── .github/                    # GitHub workflows (planned)
├── CHANGELOG.md                # ✅ Detailed project history
├── DEPLOYMENT_GUIDE.md         # ✅ Deployment instructions
├── CLAUDE.md                   # This file
└── README.md                   # Project overview
```

---

## Current Status

### Overall Completion: ~50%

#### Completed Components ✅

**Services (2/8 - 25%)**:
- ✅ User Service (100%) - Auth, JWT, user management
- ✅ Stream Service (100%) - CRUD, RTMP callbacks, analytics
- ✅ Frontend Web App (100%) - Next.js, auth, video player

**Infrastructure (70%)**:
- ✅ PostgreSQL cluster (master + 2 replicas) - Fully operational
- ✅ PgBouncer connection pooling
- ✅ Redis cluster (3 nodes running)
- ✅ RabbitMQ
- ✅ Nginx-RTMP
- ✅ Observability stack (Prometheus, Grafana, Jaeger, OTEL, Loki)
- ✅ Grafana dashboards (4 comprehensive dashboards)

**Shared Packages (3/4 - 75%)**:
- ✅ @streamvault/common - Filters, guards, interceptors
- ✅ @streamvault/config - Environment configuration
- ✅ @streamvault/telemetry - OpenTelemetry setup

**Documentation (80%)**:
- ✅ Comprehensive README files
- ✅ API documentation (Swagger)
- ✅ Setup guides
- ✅ Load testing plan
- ✅ Deployment guide

#### In Progress / Needs Work ⚠️

**Infrastructure**:
- ⚠️ Redis cluster mode not initialized
- ⚠️ Application-level read/write splitting not implemented
- ⚠️ Database exporters not added to Prometheus

**Testing (5%)**:
- ✅ Load test scripts created
- ❌ Load tests not executed
- ❌ Unit tests (0% coverage)
- ❌ Integration tests (0%)
- ❌ E2E tests (0%)

**Production Readiness (20%)**:
- ✅ Containerization (Docker)
- ✅ Health checks
- ✅ Basic monitoring
- ❌ CI/CD pipeline
- ❌ Automated testing
- ❌ Alerting
- ❌ Production deployment
- ❌ Backup/recovery

#### Not Started ❌

**Services (0%)**:
- ❌ Chat Service
- ❌ Notification Service
- ❌ Analytics Service
- ❌ Moderation Service
- ❌ Feature Flag Service
- ❌ Video Processing Service

---

## Services

### 1. User Service ✅ (Port 3010)

**Status**: 100% Complete

**Responsibility**: Authentication and user management

**Features**:
- User registration with validation
- Email/password authentication
- JWT access tokens (15min) + refresh tokens (7 days)
- Token rotation on refresh
- User profile management (CRUD)
- Multi-tenancy support
- RBAC (USER, MODERATOR, ADMIN)
- Rate limiting

**API Endpoints**:
```
POST   /api/auth/register     - Register new user
POST   /api/auth/login        - Login
POST   /api/auth/refresh      - Refresh token
POST   /api/auth/logout       - Logout
GET    /api/users/me          - Get current user
GET    /api/users/:id         - Get user by ID
PATCH  /api/users/:id         - Update user
DELETE /api/users/:id         - Soft delete user
GET    /api/health            - Health check
```

**Database Tables**:
- `users` - User accounts
- `refresh_tokens` - JWT refresh tokens

**Swagger Docs**: http://localhost:3010/api/docs

---

### 2. Stream Service ✅ (Port 3011)

**Status**: 100% Complete

**Responsibility**: Live stream management

**Features**:
- Create/update/delete streams
- RTMP authentication callbacks (on_publish, on_publish_done, on_play, on_play_done)
- HLS manifest generation
- Stream metadata management
- Viewer tracking (join/leave events)
- Stream status (IDLE, LIVE, ENDED, CANCELLED, FAILED)
- Quality presets (LOW, MEDIUM, HIGH, ULTRA)
- Stream analytics
- Multi-tenancy support

**API Endpoints**:
```
POST   /api/streams                    - Create stream
GET    /api/streams                    - List streams (with filters)
GET    /api/streams/:id                - Get stream details
PATCH  /api/streams/:id                - Update stream
DELETE /api/streams/:id                - Delete stream
GET    /api/streams/status/:status     - Get streams by status
POST   /api/streams/:id/viewer-join    - Track viewer join
POST   /api/streams/:id/viewer-leave   - Track viewer leave
GET    /api/streams/:id/analytics      - Stream analytics
POST   /api/rtmp/on-publish            - RTMP publish callback
POST   /api/rtmp/on-publish-done       - RTMP done callback
```

**Database Tables**:
- `streams` - Stream metadata
- `stream_viewers` - Active viewers
- `stream_analytics` - Viewer statistics

**Swagger Docs**: http://localhost:3011/api/docs

---

### 3-8. Planned Services ❌ (0% Complete)

See `docs/services-overview.md` for detailed specifications of:
- Chat Service (Port 3012)
- Notification Service (Port 3013)
- Analytics Service (Port 3014)
- Moderation Service (Port 3015)
- Feature Flag Service (Port 3016)
- Video Processing Service (Port 3017)

---

## Infrastructure

### PostgreSQL Cluster

**Master**: Port 5432 (READ + WRITE)
**Replica 1**: Port 5433 (READ ONLY)
**Replica 2**: Port 5434 (READ ONLY)
**PgBouncer**: Port 6432 (Connection Pooling)

**Replication Status**:
- ✅ Streaming replication configured
- ✅ 0 lag between master and replicas
- ✅ Both replicas healthy and running
- ⚠️ Application not using read replicas yet

**Connection String**:
```bash
# Via PgBouncer (recommended)
postgresql://streamvault:streamvault123@localhost:6432/streamvault

# Direct to master
postgresql://streamvault:streamvault123@localhost:5432/streamvault

# Direct to replicas
postgresql://streamvault:streamvault123@localhost:5433/streamvault
postgresql://streamvault:streamvault123@localhost:5434/streamvault
```

---

### Redis Cluster

**Nodes**:
- Node 1: Port 6379
- Node 2: Port 6380
- Node 3: Port 6381

**Status**:
- ✅ All 3 nodes running
- ⚠️ Cluster mode not initialized

**Configuration**:
- Cluster enabled
- AOF persistence
- Cluster bus ports: 16379, 16380, 16381

---

### RabbitMQ

**Ports**:
- AMQP: 5672
- Management UI: 15672

**Credentials**:
- Username: `admin`
- Password: `admin123`

**Status**: ✅ Healthy

---

### Nginx-RTMP

**Ports**:
- RTMP: 1935 (for OBS/streaming software)
- HLS: 8080 (for video playback)

**Features**:
- RTMP stream ingestion
- HLS transcoding (1080p, 720p, 480p, 360p)
- Stream authentication callbacks to Stream Service
- Stream events (publish, done, play)

**Status**: ✅ Healthy

---

### Observability Stack

**Prometheus** (Port 9090):
- ✅ Scraping 3 targets
- ⚠️ Database exporters not added

**Grafana** (Port 3001):
- ✅ 4 comprehensive dashboards created
- Login: `admin` / `admin123`

**Dashboards**:
1. **System Overview** - Request rate, error rate, response time, resource usage
2. **Database Performance** - Master/replica metrics, replication lag, connection pools
3. **Application Performance** - Service-specific metrics, endpoint latency
4. **Infrastructure Health** - Redis, RabbitMQ, Nginx-RTMP metrics

**Jaeger** (Port 16686):
- ✅ UI accessible
- ✅ Receiving traces from user-service and stream-service
- ✅ Browser tracing configured

**OTEL Collector** (Ports 4317, 4318):
- ✅ gRPC endpoint (4317) for server traces
- ✅ HTTP endpoint (4318) for browser traces

**Loki** (Port 3100):
- ✅ Running and ready for log aggregation

---

## Development Workflow

### Initial Setup

```bash
# 1. Clone repository
git clone <repository-url>
cd scalable-projects

# 2. Install dependencies
pnpm install

# 3. Start infrastructure
cd infrastructure
podman-compose up -d

# 4. Verify services
podman-compose ps

# 5. Start a microservice
cd ../services/user-service
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm run dev

# 6. Start frontend
cd ../../web/streaming-app
pnpm install
pnpm run dev
```

### Daily Workflow

```bash
# Start infrastructure
cd infrastructure
podman-compose start

# Start service in dev mode (hot reload)
cd ../services/user-service
pnpm run dev

# Run tests
pnpm run test

# Check logs
podman logs streamvault-user-service
```

### Making Changes

**Code Changes**:
- Development mode: ❌ No restart needed (hot reload)
- Production mode: ✅ Rebuild + restart container

**Dependencies (package.json)**:
- ✅ Always rebuild + restart
```bash
cd infrastructure
podman-compose build user-service
podman-compose up -d user-service
```

**Environment Variables**:
- Regular env vars: ✅ Restart only
- `NEXT_PUBLIC_*` vars: ✅ Rebuild + restart

**Database Schema**:
- ❌ No container restart needed
```bash
cd services/user-service
pnpm exec prisma migrate dev --name migration_name
pnpm exec prisma generate
```

**Docker Compose / Dockerfile**:
- ✅ Rebuild + restart

See `docs/container-restart-guide.md` for complete details.

---

## Testing & Quality

### Unit Tests
- **Status**: ❌ 0% coverage
- **Framework**: Jest (configured but no tests written)

### Integration Tests
- **Status**: ❌ Not written
- **Framework**: Jest + Supertest (planned)

### E2E Tests
- **Status**: ❌ Not written
- **Framework**: Playwright (planned)

### Load Tests
- **Status**: ✅ Scripts created, ❌ Not executed
- **Framework**: k6
- **Scripts**: 4 comprehensive test scenarios
  - `auth-load-test.js` - Authentication testing
  - `stream-read-test.js` - Database replica testing
  - `stream-write-test.js` - Master database testing
  - `mixed-workload-test.js` - Production simulation

**To Run Load Tests**:
```bash
# Install k6
brew install k6

# Run a test
cd load-tests
k6 run stream-read-test.js

# Run all tests
./run-all-tests.sh
```

See `docs/load-testing-plan.md` for complete testing strategy.

---

## Observability

### Metrics Collection

**Application Metrics** (via OpenTelemetry):
- HTTP request count
- Request duration (p50, p95, p99)
- Error rates
- Active connections

**Infrastructure Metrics** (via exporters):
- Database connections
- Query performance
- Replication lag
- Cache hit ratio
- Queue depth

### Distributed Tracing

**Server-Side**:
- Service: `user-service`, `stream-service`, `web-app`
- Protocol: gRPC (port 4317)

**Browser-Side**:
- Service: `web-app-browser`
- Protocol: HTTP (port 4318)
- Tracks: Fetch requests, page loads, user interactions

**View Traces**:
1. Open Jaeger: http://localhost:16686
2. Select service
3. Click "Find Traces"

### Logging

**Structured Logging** (Pino):
- JSON format
- Request IDs for correlation
- Log levels: debug, info, warn, error

**Aggregation**:
- Loki ready for log aggregation
- Not yet fully integrated

---

## Known Issues

### Critical Issues (Blockers)

**None** - Core functionality working

### High Priority Issues

1. **Redis Cluster Not Initialized** ⚠️
   - Nodes running but cluster mode not configured
   - Need to run cluster initialization
   - Impact: No high availability, no automatic sharding

2. **Application-Level Read/Write Splitting** ❌
   - Replicas working but application not using them
   - Need to configure Prisma for read replicas
   - Impact: All queries hitting master database

3. **No Automated Testing** ❌
   - 0% test coverage
   - No CI/CD pipeline
   - Impact: Risk of regressions

### Medium Priority Issues

1. **Database Exporters Missing** ⚠️
   - Prometheus not scraping database metrics
   - Dashboard queries using placeholders
   - Need: postgres_exporter, redis_exporter

2. **Load Tests Not Executed** ⚠️
   - Scripts ready but not run
   - Don't know actual performance limits
   - Need: Baseline metrics

3. **No Alerting** ❌
   - Monitoring but no alerts
   - Need: Prometheus alerting rules + AlertManager

### Low Priority Issues

1. **Nginx Load Balancer Health** ⚠️
   - Container showing unhealthy
   - Need: Investigation and fix

2. **Missing Services** ❌
   - 6 services not implemented (Chat, Notification, etc.)

See `CHANGELOG.md` for complete issue history.

---

## Quick Reference

### Service URLs

| Service | URL | Credentials |
|---------|-----|-------------|
| **Frontend App** | http://localhost:3000 | - |
| **User Service API** | http://localhost:3010/api | - |
| **User Service Docs** | http://localhost:3010/api/docs | - |
| **Stream Service API** | http://localhost:3011/api | - |
| **Stream Service Docs** | http://localhost:3011/api/docs | - |
| **Grafana** | http://localhost:3001 | admin / admin123 |
| **Jaeger UI** | http://localhost:16686 | - |
| **Prometheus** | http://localhost:9090 | - |
| **RabbitMQ UI** | http://localhost:15672 | admin / admin123 |
| **HLS Streams** | http://localhost:8080/hls | - |

### Essential Commands

```bash
# Start all services
cd infrastructure && podman-compose up -d

# Stop all services
podman-compose down

# View logs
podman-compose logs -f <service-name>

# Rebuild service
podman-compose build <service-name>
podman-compose up -d <service-name>

# Check service health
podman-compose ps

# Database connection
PGPASSWORD=streamvault123 psql -h localhost -p 5432 -U streamvault -d streamvault

# Redis connection
podman exec -it streamvault-redis-node1 redis-cli

# Check replication status
podman exec -it streamvault-postgres-master psql -U streamvault -c "SELECT * FROM pg_stat_replication;"
```

### Video Conversion

```bash
# Convert MKV to MP4
./scripts/convert-video.sh ./infrastructure/storage/videos/file.mkv mp4

# Convert MKV to HLS
./scripts/convert-video.sh ./infrastructure/storage/videos/file.mkv hls

# Batch convert all MKV files
./scripts/convert-all-videos.sh mp4
```

### Common Development Tasks

```bash
# Create database migration
cd services/user-service
pnpm exec prisma migrate dev --name migration_name

# Generate Prisma client
pnpm exec prisma generate

# Apply migrations
pnpm exec prisma migrate deploy

# Run load tests
cd load-tests
k6 run auth-load-test.js
```

---

## Next Steps & Priorities

### Week 1: Execute Load Testing & Optimize
1. ✅ Run all load tests (COMPLETE)
2. Analyze results and identify bottlenecks
3. Implement application-level read/write splitting
4. Add database exporters and fix metrics
5. Re-run load tests to verify improvements

### Week 2-3: Build Core Missing Services
6. Chat Service (3 days)
7. Notification Service (3 days)
8. Analytics Service (3 days)

### Week 4: Testing & Quality
9. Unit tests for all services (3 days)
10. Integration tests (2 days)
11. Security audit (2 days)

### Week 5: Production Readiness
12. CI/CD pipeline (2 days)
13. Alerting configuration (1 day)
14. Backup/recovery setup (1 day)
15. Production deployment guide (2 days)

### Future
- Moderation Service
- Feature Flag Service
- Video Processing Service
- E2E tests
- Performance optimization

---

## Important Notes for AI Assistants

### When Working on This Project:

1. **Always read CHANGELOG.md first** - Contains detailed history and context
2. **Check docs/ folder** - Comprehensive guides for each component
3. **Respect the architecture** - Follow microservices patterns
4. **Test before committing** - Even without automated tests
5. **Update documentation** - Keep CHANGELOG.md and relevant docs updated
6. **Use shared packages** - Don't duplicate code, use @streamvault/* packages
7. **Follow naming conventions**:
   - Services: kebab-case (user-service)
   - Files: kebab-case (auth.controller.ts)
   - Classes: PascalCase (AuthController)
   - Variables: camelCase (accessToken)
8. **Container restart rules** - See `docs/container-restart-guide.md`

### Code Quality Standards:

- TypeScript strict mode enabled
- ESLint + Prettier configured
- No console.log in production (use structured logging)
- Always validate DTOs
- Always handle errors properly
- Always include JSDoc for complex functions
- Always add Swagger decorators for API endpoints

### Security Considerations:

- Never commit secrets or .env files
- Always validate user input
- Always sanitize database queries (use Prisma, avoid raw SQL)
- Always use parameterized queries if using raw SQL
- Rate limiting on all public endpoints
- JWT tokens properly validated
- CORS properly configured

---

## Documentation Links

### Core Documentation
- [Main README](./README.md) - Project overview
- [CHANGELOG](./CHANGELOG.md) - Detailed project history (1620+ lines)
- [DEPLOYMENT_GUIDE](./DEPLOYMENT_GUIDE.md) - Deployment instructions

### Getting Started
- [Getting Started Guide](./docs/getting-started.md) - Initial setup
- [Services Overview](./docs/services-overview.md) - Architecture details
- [Database Setup](./docs/database-setup.md) - PostgreSQL cluster setup
- [Docker Compose Guide](./docs/docker-compose.md) - Container management

### Operations
- [Container Restart Guide](./docs/container-restart-guide.md) - When to restart containers
- [Video & Tracing Setup](./docs/video-and-tracing-setup.md) - Video conversion & browser tracing
- [Load Testing Plan](./docs/load-testing-plan.md) - Comprehensive testing strategy

### Service Documentation
- [User Service README](./services/user-service/README.md)
- [Scripts README](./scripts/README.md) - Utility scripts

---

## Project Statistics

### Lines of Code (Estimated)
- Infrastructure config: ~1,500 lines
- Shared packages: ~2,000 lines
- User Service: ~2,500 lines
- Stream Service: ~2,500 lines
- Frontend Web App: ~3,000 lines
- Documentation: ~5,000 lines
- **Total**: ~16,500 lines

### Files Created
- Infrastructure: ~50 files
- Shared packages: ~30 files
- Services: ~50 files
- Frontend: ~40 files
- Documentation: ~15 files
- **Total**: ~185 files

### Time Investment (Estimated)
- Infrastructure setup: ~6 hours
- Shared packages: ~4 hours
- User Service: ~8 hours
- Stream Service: ~8 hours
- Frontend: ~10 hours
- Observability: ~8 hours
- Documentation: ~6 hours
- **Total**: ~50 hours

---

## Contributors

- **Gaurav Porwal** - Developer
- **Claude Sonnet 4.5** - AI Assistant

---

## License

MIT

---

**End of CLAUDE.md**

*This file is maintained for AI assistants. Keep it updated as the project evolves.*
