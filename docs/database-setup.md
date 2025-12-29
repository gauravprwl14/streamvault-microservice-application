# Database Setup Guide

This document explains the database architecture, setup process, and management for StreamVault.

## Architecture Overview

StreamVault uses a **PostgreSQL cluster** with the following components:

```
┌─────────────────────────────────────────────────────────┐
│                    Application Layer                     │
│         (NestJS Services - User, Stream, Chat)          │
└─────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────┐
│                      PgBouncer                          │
│              (Connection Pooling - Port 6432)           │
│    • Pool Mode: Transaction                             │
│    • Max Connections: 1000                              │
│    • Default Pool Size: 25                              │
└─────────────────────────────────────────────────────────┘
                          ↓
        ┌─────────────────┴─────────────────┐
        ↓                                     ↓
┌───────────────────┐              ┌──────────────────────┐
│ PostgreSQL Master │              │  PostgreSQL Replicas │
│   (Port 5432)     │──────────────│   Replica 1: 5433    │
│   READ + WRITE    │  Streaming   │   Replica 2: 5434    │
│                   │  Replication │   READ ONLY          │
└───────────────────┘              └──────────────────────┘
```

## Components

### 1. PostgreSQL Master

**Purpose**: Primary database for all write operations

**Configuration**:
- Port: `5432`
- User: `streamvault`
- Password: `streamvault123`
- Database: `streamvault`

**Key Settings** (`postgresql-master.conf`):
```conf
# Replication
wal_level = replica
max_wal_senders = 3
max_replication_slots = 3
hot_standby = on

# Performance
max_connections = 200
shared_buffers = 256MB
effective_cache_size = 1GB
work_mem = 16MB
maintenance_work_mem = 64MB

# Logging
logging_collector = on
log_directory = 'pg_log'
log_filename = 'postgresql-%Y-%m-%d.log'
log_statement = 'all'
```

### 2. PostgreSQL Replicas

**Purpose**: Read-only replicas for scaling read operations

**Replica 1**:
- Port: `5433`
- Replication from master via streaming replication

**Replica 2**:
- Port: `5434`
- Replication from master via streaming replication

**Use Cases**:
- Analytics queries (don't impact master)
- Report generation
- Read-heavy operations
- Load balancing read traffic

### 3. PgBouncer

**Purpose**: Connection pooling to optimize database connections

**Configuration**:
- Port: `6432`
- Pool Mode: `transaction`
- Max Client Connections: `1000`
- Default Pool Size: `25`
- Server Idle Timeout: `600s`
- Server Lifetime: `3600s`

**Why PgBouncer?**
- PostgreSQL has limited connections (200)
- Microservices can create 100+ connections
- PgBouncer pools connections efficiently
- Reduces connection overhead

## Database Schema

### User Service Schema

**File**: `services/user-service/prisma/schema.prisma`

#### Users Table

```sql
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "avatar" TEXT,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "tenant_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE INDEX "users_email_idx" ON "users"("email");
CREATE INDEX "users_username_idx" ON "users"("username");
CREATE INDEX "users_tenant_id_idx" ON "users"("tenant_id");
CREATE INDEX "users_role_idx" ON "users"("role");
```

**Columns**:
- `id`: CUID (Collision-resistant Unique ID)
- `email`: User email (unique)
- `username`: Display name (unique)
- `password_hash`: bcrypt hashed password (12 rounds)
- `avatar`: Profile picture URL
- `role`: USER | MODERATOR | ADMIN
- `tenant_id`: Multi-tenancy support
- `is_active`: Soft delete flag
- `created_at` / `updated_at`: Timestamps

#### Refresh Tokens Table

```sql
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "refresh_tokens_token_key" ON "refresh_tokens"("token");
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

-- Foreign Key
ALTER TABLE "refresh_tokens"
ADD CONSTRAINT "refresh_tokens_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
```

**Purpose**: Store JWT refresh tokens
- Token rotation on refresh
- Cascade delete when user is deleted
- Automatic cleanup of expired tokens

## Initial Setup

### 1. Start PostgreSQL Cluster

```bash
cd infrastructure

# Start master and replicas
podman-compose up -d postgres-master postgres-replica1 postgres-replica2 pgbouncer
```

### 2. Verify Replication

```bash
# Check master status
podman exec -it streamvault-postgres-master psql -U streamvault -c "SELECT * FROM pg_stat_replication;"

# Check replica status
podman exec -it streamvault-postgres-replica1 psql -U streamvault -c "SELECT pg_is_in_recovery();"

# Expected: t (true - in recovery mode = replica)
```

### 3. Create Database Schema

```bash
cd services/user-service

# Generate Prisma Client
pnpm exec prisma generate

# Run migrations
pnpm exec prisma migrate deploy

# OR run SQL directly
podman exec -i streamvault-postgres-master psql -U streamvault -d streamvault < prisma/migrations/20240101000000_init/migration.sql
```

### 4. Verify Schema

```bash
# List tables
podman exec -it streamvault-postgres-master psql -U streamvault -d streamvault -c "\dt"

# Expected output:
#  Schema |      Name       | Type  |    Owner
# --------+-----------------+-------+-------------
#  public | refresh_tokens  | table | streamvault
#  public | users           | table | streamvault

# Check indexes
podman exec -it streamvault-postgres-master psql -U streamvault -d streamvault -c "\di"
```

## Database Migrations

### Using Prisma Migrate

```bash
cd services/user-service

# Create a new migration
pnpm exec prisma migrate dev --name add_user_preferences

# Apply migrations in production
pnpm exec prisma migrate deploy

# Reset database (WARNING: Deletes all data)
pnpm exec prisma migrate reset
```

### Manual SQL Migrations

```bash
# Create migration file
touch services/user-service/prisma/migrations/$(date +%Y%m%d%H%M%S)_migration_name/migration.sql

# Edit the file with your SQL

# Apply migration
podman exec -i streamvault-postgres-master psql -U streamvault -d streamvault < path/to/migration.sql
```

## Connection Strings

### From Application (via PgBouncer)

```bash
# Write operations (master)
DATABASE_URL=postgresql://streamvault:streamvault123@localhost:6432/streamvault

# Read operations (can use replicas)
DATABASE_READ_URL_1=postgresql://streamvault:streamvault123@localhost:5433/streamvault
DATABASE_READ_URL_2=postgresql://streamvault:streamvault123@localhost:5434/streamvault
```

### Direct Connection (bypassing PgBouncer)

```bash
# Master (for admin tasks)
postgresql://streamvault:streamvault123@localhost:5432/streamvault

# Replica 1
postgresql://streamvault:streamvault123@localhost:5433/streamvault

# Replica 2
postgresql://streamvault:streamvault123@localhost:5434/streamvault
```

## Multi-Tenancy

All tables include a `tenant_id` column for multi-tenancy support.

**How it works**:
1. Each organization gets a unique `tenant_id`
2. All queries filter by `tenant_id`
3. Users can only access data from their tenant
4. Enforced at application level (Prisma middleware)

**Example**:
```typescript
// All queries automatically scoped to tenant
const users = await prisma.user.findMany({
  where: {
    tenantId: currentUser.tenantId, // Always included
    role: 'ADMIN'
  }
});
```

## Performance Optimization

### Indexes

All frequently queried columns have indexes:
- Email (unique + index for login)
- Username (unique + index for profiles)
- Tenant ID (index for multi-tenancy queries)
- Role (index for authorization queries)

### Connection Pooling

```typescript
// Prisma connection pool
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// Application configuration
DB_POOL_MIN=2
DB_POOL_MAX=10
```

### Query Optimization

```bash
# Enable query logging
podman exec -it streamvault-postgres-master psql -U streamvault -c "ALTER SYSTEM SET log_statement = 'all';"
podman exec -it streamvault-postgres-master psql -U streamvault -c "SELECT pg_reload_conf();"

# View slow queries
podman exec -it streamvault-postgres-master psql -U streamvault -d streamvault -c "
SELECT query, calls, total_time, mean_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;
"
```

## Backup & Restore

### Backup

```bash
# Backup entire database
podman exec streamvault-postgres-master pg_dump -U streamvault streamvault > backup_$(date +%Y%m%d).sql

# Backup specific table
podman exec streamvault-postgres-master pg_dump -U streamvault -t users streamvault > users_backup.sql

# Backup with compression
podman exec streamvault-postgres-master pg_dump -U streamvault streamvault | gzip > backup_$(date +%Y%m%d).sql.gz
```

### Restore

```bash
# Restore from backup
podman exec -i streamvault-postgres-master psql -U streamvault streamvault < backup.sql

# Restore compressed backup
gunzip -c backup.sql.gz | podman exec -i streamvault-postgres-master psql -U streamvault streamvault
```

## Monitoring

### Check Connection Stats

```bash
podman exec -it streamvault-postgres-master psql -U streamvault -c "
SELECT datname, numbackends, xact_commit, xact_rollback
FROM pg_stat_database
WHERE datname = 'streamvault';
"
```

### Check Table Sizes

```bash
podman exec -it streamvault-postgres-master psql -U streamvault -d streamvault -c "
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
"
```

### Check Index Usage

```bash
podman exec -it streamvault-postgres-master psql -U streamvault -d streamvault -c "
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
ORDER BY idx_scan DESC;
"
```

## Troubleshooting

### Connection Refused

```bash
# Check if PostgreSQL is running
podman ps | grep postgres

# Check PostgreSQL logs
podman logs streamvault-postgres-master

# Restart PostgreSQL
podman restart streamvault-postgres-master
```

### Replication Lag

```bash
# Check replication lag
podman exec -it streamvault-postgres-master psql -U streamvault -c "
SELECT
  client_addr,
  state,
  sent_lsn,
  write_lsn,
  flush_lsn,
  replay_lsn,
  pg_wal_lsn_diff(sent_lsn, replay_lsn) AS lag_bytes
FROM pg_stat_replication;
"
```

### Locked Tables

```bash
# Find blocking queries
podman exec -it streamvault-postgres-master psql -U streamvault -d streamvault -c "
SELECT
  pid,
  usename,
  pg_blocking_pids(pid) as blocked_by,
  query as blocked_query
FROM pg_stat_activity
WHERE cardinality(pg_blocking_pids(pid)) > 0;
"
```

## Security

### Change Default Passwords

```bash
# Connect to master
podman exec -it streamvault-postgres-master psql -U postgres

# Change password
ALTER USER streamvault WITH PASSWORD 'new_secure_password';

# Update .env files and docker-compose.yml
```

### SSL/TLS Configuration

For production, enable SSL:

```conf
# postgresql.conf
ssl = on
ssl_cert_file = '/path/to/server.crt'
ssl_key_file = '/path/to/server.key'
```

### Row-Level Security (Future Enhancement)

```sql
-- Enable RLS on users table
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Create policy for tenant isolation
CREATE POLICY tenant_isolation ON users
  USING (tenant_id = current_setting('app.current_tenant')::text);
```

## Future Enhancements

- [ ] Automated backups (daily)
- [ ] Point-in-time recovery (PITR)
- [ ] Read-write splitting in application
- [ ] Database sharding for chat messages
- [ ] TimescaleDB for analytics data
- [ ] Automated failover with Patroni
