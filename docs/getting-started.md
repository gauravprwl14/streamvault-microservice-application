# Getting Started with StreamVault

This guide will help you set up and run the StreamVault backend services locally.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js**: v20 or higher
- **pnpm**: v8.15.0 or higher (or npm v10+)
- **Podman** or **Docker**: For running infrastructure services
- **Git**: For version control

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd scalable-projects
```

### 2. Install Dependencies

We use pnpm workspaces for managing the monorepo:

```bash
# Install pnpm globally (if not already installed)
npm install -g pnpm

# Install all dependencies
pnpm install
```

This will install dependencies for:
- All shared packages (`shared/common`, `shared/config`, `shared/telemetry`)
- All microservices (`services/user-service`, etc.)

## Starting Infrastructure Services

### Using Podman Compose

```bash
cd infrastructure

# Start all infrastructure services
podman-compose up -d

# Start specific services only
podman-compose up -d postgres-master pgbouncer redis-node1
```

### Using Docker Compose

```bash
cd infrastructure

# Start all infrastructure services
docker-compose up -d

# Start specific services only
docker-compose up -d postgres-master pgbouncer redis-node1
```

### Verify Services Are Running

```bash
# Check container status
podman-compose ps
# or
docker-compose ps

# Expected services:
# - streamvault-postgres-master (Port 5432)
# - streamvault-pgbouncer (Port 6432)
# - streamvault-postgres-replica1 (Port 5433)
# - streamvault-postgres-replica2 (Port 5434)
# - streamvault-redis-node1 (Port 6379)
# - streamvault-redis-node2 (Port 6380)
# - streamvault-redis-node3 (Port 6381)
# - streamvault-rabbitmq (Port 5672, 15672)
```

### Check Service Health

```bash
# PostgreSQL
podman exec -it streamvault-postgres-master psql -U streamvault -d streamvault -c "SELECT 1"

# Redis
podman exec -it streamvault-redis-node1 redis-cli ping

# RabbitMQ
curl -u admin:admin123 http://localhost:15672/api/overview
```

## Starting Microservices

### User Service

The User Service handles authentication and user management.

```bash
cd services/user-service

# 1. Set up environment variables
cp .env.example .env
# Edit .env with your local configuration

# 2. Generate Prisma Client
pnpm exec prisma generate

# 3. Run database migrations
pnpm exec prisma migrate deploy

# 4. Start in development mode
pnpm run dev

# OR start in production mode
pnpm run build
pnpm run start:prod
```

The service will be available at:
- **API**: http://localhost:3010/api
- **Swagger Docs**: http://localhost:3010/api/docs
- **Health Check**: http://localhost:3010/api/health

### Stream Service (When Implemented)

```bash
cd services/stream-service

cp .env.example .env
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm run dev
```

### Chat Service (When Implemented)

```bash
cd services/chat-service

cp .env.example .env
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm run dev
```

## Running All Services Together

### Option 1: Using Docker Compose (Recommended for Production-like Testing)

```bash
cd infrastructure

# Build and start all services
podman-compose up -d --build

# View logs
podman-compose logs -f user-service

# Stop all services
podman-compose down
```

### Option 2: Using Terminal Multiplexer (Development)

```bash
# Install tmux (if not already installed)
brew install tmux  # macOS
sudo apt install tmux  # Ubuntu

# Start infrastructure
cd infrastructure && podman-compose up -d

# Create a new tmux session
tmux new -s streamvault

# Split terminal and run services
# Ctrl+B then " (horizontal split)
# Ctrl+B then % (vertical split)

# In each pane:
cd services/user-service && pnpm run dev
cd services/stream-service && pnpm run dev
cd services/chat-service && pnpm run dev
```

### Option 3: Using pnpm Scripts (Future Enhancement)

Once configured in root `package.json`:

```bash
# Start all services in development mode
pnpm run dev

# Start specific service
pnpm run dev:user
pnpm run dev:stream
pnpm run dev:chat
```

## Accessing Services

Once all services are running:

| Service | URL | Swagger Docs |
|---------|-----|--------------|
| User Service | http://localhost:3010/api | http://localhost:3010/api/docs |
| Stream Service | http://localhost:3011/api | http://localhost:3011/api/docs |
| Chat Service | http://localhost:3012/api | http://localhost:3012/api/docs |
| Notification Service | http://localhost:3013/api | http://localhost:3013/api/docs |
| Analytics Service | http://localhost:3014/api | http://localhost:3014/api/docs |

### Infrastructure Services

| Service | URL | Credentials |
|---------|-----|-------------|
| RabbitMQ Management | http://localhost:15672 | admin / admin123 |
| Prometheus | http://localhost:9090 | - |
| Grafana | http://localhost:3001 | admin / admin |
| Jaeger UI | http://localhost:16686 | - |

## Testing the API

### Using cURL

```bash
# Health check
curl http://localhost:3010/api/health

# Register a new user
curl -X POST http://localhost:3010/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePass123!",
    "username": "testuser",
    "tenantId": "default"
  }'

# Login
curl -X POST http://localhost:3010/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePass123!",
    "tenantId": "default"
  }'
```

### Using Swagger UI

1. Open http://localhost:3010/api/docs
2. Click "Authorize" button
3. Enter JWT token (after login)
4. Test endpoints interactively

### Using Postman

Import the Postman collection from `postman/StreamVault.postman_collection.json`:

1. Open Postman
2. Click "Import"
3. Select the collection file
4. Select environment (local/production)
5. Start testing

## Common Issues & Troubleshooting

### Issue: Cannot connect to database

```bash
# Check if PostgreSQL is running
podman ps | grep postgres

# Check PostgreSQL logs
podman logs streamvault-postgres-master

# Test connection
podman exec -it streamvault-postgres-master psql -U streamvault -d streamvault
```

### Issue: Prisma client not initialized

```bash
cd services/user-service

# Regenerate Prisma client
pnpm exec prisma generate

# Clear node_modules and reinstall
rm -rf node_modules
pnpm install
pnpm exec prisma generate
```

### Issue: Port already in use

```bash
# Find process using port
lsof -i :3010

# Kill the process
kill -9 <PID>
```

### Issue: Redis connection failed

```bash
# Check Redis cluster status
podman exec -it streamvault-redis-node1 redis-cli cluster info

# Initialize Redis cluster (if needed)
podman-compose up -d redis-cluster-init
```

## Development Workflow

### Making Code Changes

1. Make changes to service code
2. The service will automatically reload (if using `pnpm run dev`)
3. Test changes via Swagger or Postman
4. Run tests: `pnpm run test`

### Database Schema Changes

```bash
cd services/user-service

# 1. Modify prisma/schema.prisma
# 2. Create migration
pnpm exec prisma migrate dev --name your_migration_name

# 3. Regenerate client
pnpm exec prisma generate
```

### Adding a New Service

1. Create service directory: `services/new-service`
2. Copy structure from `user-service`
3. Update `pnpm-workspace.yaml` if needed
4. Add to `docker-compose.yml`
5. Document in this file

## Stopping Services

### Stop Microservices

```bash
# Press Ctrl+C in each terminal running a service
# OR kill the process
pkill -f "nest start"
```

### Stop Infrastructure

```bash
cd infrastructure

# Stop all containers
podman-compose down

# Stop and remove volumes (WARNING: deletes data)
podman-compose down -v

# Stop specific service
podman-compose stop postgres-master
```

## Environment Variables

Each service requires specific environment variables. See:

- User Service: `services/user-service/.env.example`
- Stream Service: `services/stream-service/.env.example`
- Chat Service: `services/chat-service/.env.example`

## Next Steps

- [Database Setup Guide](./database-setup.md)
- [Docker Compose Configuration](./docker-compose.md)
- [Services Overview](./services-overview.md)
- [API Documentation](./api-documentation.md)

## Quick Reference

```bash
# Full setup from scratch
pnpm install
cd infrastructure && podman-compose up -d
cd ../services/user-service
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm run dev

# Daily workflow
cd infrastructure && podman-compose start
cd ../services/user-service && pnpm run dev

# Cleanup
cd infrastructure && podman-compose down
```
