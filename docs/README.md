# StreamVault Documentation

Welcome to the StreamVault documentation! This directory contains comprehensive guides for setting up, developing, and operating the StreamVault live streaming platform.

## 📚 Documentation Index

### Getting Started

- **[Getting Started Guide](./getting-started.md)**
  - Quick start instructions
  - Prerequisites and requirements
  - Initial setup steps
  - Common troubleshooting

### Infrastructure & Setup

- **[Docker Compose Setup](./docker-compose.md)**
  - Docker Compose architecture
  - Service configuration
  - Container management
  - Networking setup

- **[Database Setup](./database-setup.md)**
  - PostgreSQL cluster configuration
  - Master-replica setup
  - PgBouncer connection pooling
  - Prisma migrations
  - Database optimization

### Services

- **[Services Overview](./services-overview.md)**
  - Microservices architecture
  - Service responsibilities
  - API endpoints
  - Inter-service communication

### Features & Operations

- **[Video & Tracing Setup](./video-and-tracing-setup.md)**
  - Video format conversion (MKV → MP4/HLS)
  - Browser-side OpenTelemetry tracing
  - Troubleshooting video playback issues
  - Viewing traces in Jaeger
  - Architecture diagrams

- **[Container Restart Guide](./container-restart-guide.md)**
  - When to restart containers
  - Code changes vs configuration changes
  - Development vs production workflows
  - Troubleshooting restart issues

- **[Load Testing Plan](./load-testing-plan.md)**
  - Current system readiness assessment
  - Observability stack setup (Prometheus, Grafana, Jaeger)
  - Dashboard specifications for monitoring
  - Load testing strategy (6 phases)
  - Database read/write verification methods
  - Tool recommendations (k6, JMeter, Locust)

### Monitoring & Observability

- **[Monitoring Infrastructure](./monitoring-infrastructure.md)**
  - OpenTelemetry SDK 2.0 setup and configuration
  - Auto-instrumentation for HTTP, Express, PostgreSQL, Redis
  - Traces, metrics, and logs pipeline architecture
  - OTEL Collector configuration
  - Pino structured logging with trace correlation
  - Grafana dashboard setup and usage

### Project Management

- **[Implementation Task Tracker](./implementation-tracker.md)**
  - Overall project progress (19% complete)
  - Module-based task breakdown
  - Feature-level tracking with percentages
  - Granular task status and descriptions
  - Next steps and priorities
  - Success criteria and metrics

## 🔧 Quick Reference

### Essential Commands

```bash
# Start all services
cd infrastructure
podman-compose up -d

# Stop all services
podman-compose down

# View logs
podman-compose logs -f <service-name>

# Rebuild a service
podman-compose build <service-name>
podman-compose up -d <service-name>

# Check service health
podman-compose ps
```

### Service URLs

- **Web App**: http://localhost:3000
- **User Service**: http://localhost:3010
  - Swagger: http://localhost:3010/api/docs
- **Stream Service**: http://localhost:3011
  - Swagger: http://localhost:3011/api/docs
- **Nginx-RTMP**:
  - RTMP: rtmp://localhost:1935
  - HLS: http://localhost:8080
- **Jaeger UI**: http://localhost:16686
- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3001
- **RabbitMQ**: http://localhost:15672

### Database Access

```bash
# Connect to PostgreSQL master
psql -h localhost -p 5432 -U streamvault -d streamvault

# Connect to PostgreSQL replica 1
psql -h localhost -p 5433 -U streamvault -d streamvault

# Connect via PgBouncer
psql -h localhost -p 6432 -U streamvault -d streamvault
```

## 🎯 Common Tasks

### Video Conversion

```bash
# Convert single video to MP4
./scripts/convert-video.sh ./infrastructure/storage/videos/movie.mkv mp4

# Convert single video to HLS
./scripts/convert-video.sh ./infrastructure/storage/videos/movie.mkv hls

# Convert all MKV files
./scripts/convert-all-videos.sh mp4
```

See [Video & Tracing Setup](./video-and-tracing-setup.md) for details.

### Database Migrations

```bash
# Create a new migration
cd services/user-service
pnpm prisma migrate dev --name migration-name

# Apply migrations
pnpm prisma migrate deploy

# Generate Prisma client
pnpm prisma generate
```

### Viewing Traces

1. Open Jaeger: http://localhost:16686
2. Select service: `web-app-browser`, `user-service`, or `stream-service`
3. Click "Find Traces"
4. Explore spans and request flows

## 📖 Additional Resources

### Scripts

- **[Scripts README](../scripts/README.md)** - Video conversion and utility scripts

### Project Files

- **[CHANGELOG.md](../CHANGELOG.md)** - Project changelog and version history
- **[README.md](../README.md)** - Main project README
- **[DEPLOYMENT_GUIDE.md](../DEPLOYMENT_GUIDE.md)** - Deployment instructions

## 🔍 Troubleshooting

### Container Issues

If containers are unhealthy or not starting:

```bash
# Check logs
podman logs <container-name>

# Restart a service
podman-compose restart <service-name>

# Rebuild and restart
podman-compose build <service-name>
podman-compose up -d <service-name>

# Remove and recreate
podman-compose down
podman-compose up -d
```

### Database Issues

```bash
# Check database connection
podman exec -it streamvault-postgres-master psql -U streamvault -c "SELECT 1"

# Check PgBouncer stats
podman exec -it streamvault-pgbouncer psql -h localhost -p 5432 -U streamvault pgbouncer -c "SHOW STATS"
```

### Redis Issues

```bash
# Check Redis cluster status
podman exec -it streamvault-redis-node1 redis-cli cluster info

# Check Redis node
podman exec -it streamvault-redis-node1 redis-cli ping
```

## 🤝 Contributing

When adding new documentation:

1. Place files in the appropriate section directory
2. Update this README.md with a link
3. Follow the existing documentation style
4. Include code examples where relevant
5. Add troubleshooting sections

## 📝 Documentation Standards

- Use clear, descriptive headings
- Include code examples with syntax highlighting
- Add diagrams for complex concepts
- Keep explanations concise but complete
- Update changelog when adding major features

---

**Last Updated**: 2026-01-18

For questions or issues, please check the [main README](../README.md) or create an issue.
