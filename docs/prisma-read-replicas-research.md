# Prisma Read Replicas Implementation Research

**Date**: 2026-01-18
**Module**: Database Optimization (Module 2)
**Feature**: 2.1 - Research Prisma Best Practices

---

## Executive Summary

This document summarizes research findings for implementing read/write splitting with PostgreSQL replicas using Prisma ORM. The goal is to distribute read queries across two read replicas to reduce master database load by 70-80%.

**Current State:**
- Prisma version: 5.8.0
- PostgreSQL master (port 5432) + 2 replicas (ports 5433, 5434)
- PgBouncer for connection pooling (port 6432)
- All queries currently hitting master database

**Target State:**
- Read queries distributed across replicas
- Write queries to master only
- Health checks and circuit breaker pattern
- Transaction-based test isolation

---

## 1. Read Replicas Configuration

### Prisma Official Solution

Prisma provides an official extension: **[@prisma/extension-read-replicas](https://www.npmjs.com/package/@prisma/extension-read-replicas)**

**Version Compatibility:**
- Prisma 5.x: Uses connection URL strings (v0.2.x)
- Prisma 7.x: Requires full PrismaClient instances (v0.5.x)
- **Our version (5.8.0)**: Use URL-based approach

### Installation

```bash
npm install @prisma/extension-read-replicas
```

### Basic Configuration (Prisma 5.x)

```typescript
import { PrismaClient } from '@prisma/client';
import { readReplicas } from '@prisma/extension-read-replicas';

const prisma = new PrismaClient().$extends(
  readReplicas({
    url: [
      'postgresql://user:pass@localhost:5433/streamvault', // Replica 1
      'postgresql://user:pass@localhost:5434/streamvault', // Replica 2
    ],
  })
);
```

### Query Routing Behavior

**Automatic:**
- ✅ Non-transactional read queries → Replicas (random selection)
- ✅ Write queries (create, update, delete) → Primary
- ✅ Transactions → Primary
- ✅ Raw queries → Primary (by default, since it can't determine intent)

**Manual Control:**
```typescript
// Force primary for a read query
const user = await prisma.$primary().user.findUnique({ where: { id: 1 } });

// Force replica for a query
const users = await prisma.$replica().user.findMany();
```

**Sources:**
- [Prisma Read Replicas Documentation](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/read-replicas)
- [Introducing Read Replicas Extension](https://www.prisma.io/blog/read-replicas-prisma-client-extension-f66prwk56wow)
- [@prisma/extension-read-replicas on npm](https://www.npmjs.com/package/@prisma/extension-read-replicas)

---

## 2. Connection Pooling with PgBouncer

### Critical Configuration

**PgBouncer Mode:**
- ✅ Must use **Transaction mode** for Prisma to work reliably
- ❌ Session mode not supported
- ❌ Statement mode not supported

### Dual Connection Setup

Prisma requires **two connection strings** when using PgBouncer:

1. **DATABASE_URL** - Pooled connection via PgBouncer (for queries)
2. **DIRECT_URL** - Direct connection to database (for migrations)

**Reason:** Prisma Migrate uses database transactions to check schema state, but the Schema Engine doesn't support connection pooling.

**Configuration in schema.prisma:**
```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")      // Via PgBouncer
  directUrl = env("DIRECT_URL")        // Direct to master
}
```

**Connection String Format:**
```bash
# Via PgBouncer (add ?pgbouncer=true flag)
DATABASE_URL="postgresql://user:pass@localhost:6432/streamvault?pgbouncer=true"

# Direct to master
DIRECT_URL="postgresql://user:pass@localhost:5432/streamvault"
```

### Connection Pool Sizing

**For long-running processes (our case):**
```
pool_size = (num_physical_cpus * 2 + 1) ÷ number_of_app_instances
```

**For serverless:**
- Without external pooler: Start with 1
- With external pooler: Use default formula

**PgBouncer Settings:**
```ini
# Enable prepared statements
max_prepared_statements = 100

# Transaction mode
pool_mode = transaction
```

**Sources:**
- [Prisma Database Connections](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections)
- [Configure Prisma with PgBouncer](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/pgbouncer)
- [Connection Pool Documentation](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool)

---

## 3. Test Isolation Patterns

### Transaction-Based Testing (Recommended)

**Pattern:** Wrap each test in a transaction and rollback after completion.

**Benefits:**
- ⚡ Extremely fast (no database cleanup)
- 🔒 Complete isolation between tests
- 🎯 Realistic behavior (real database)
- ✅ No manual cleanup code needed
- ✅ No reseeding required

**Approach:**
```typescript
import { PrismaClient } from '@prisma/client';

let prisma: PrismaClient;

beforeEach(async () => {
  // Start transaction
  await prisma.$executeRaw`BEGIN`;
});

afterEach(async () => {
  // Rollback transaction
  await prisma.$executeRaw`ROLLBACK`;
});
```

### Community Tools

1. **jest-prisma**: Automatic transaction rollback for Jest
2. **PrismaTestingHelper**: Used in NestJS applications

### Limitations

- ⚠️ Code under test cannot start its own transaction
- ⚠️ Nested transactions require SAVEPOINT (not yet supported by Prisma)
- ⚠️ Constraint violations rollback the transaction automatically

### Alternative: Database Truncation

For cases where transaction-based testing isn't feasible:

```typescript
afterEach(async () => {
  // Truncate all tables
  await prisma.$executeRaw`TRUNCATE TABLE users CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE streams CASCADE`;
  // ... other tables
});
```

**Sources:**
- [Prisma Integration Testing Guide](https://www.prisma.io/docs/orm/prisma-client/testing/integration-testing)
- [Testing Series: Integration Testing](https://www.prisma.io/blog/testing-series-3-aBUyF8nxAn)
- [NestJS + Prisma Transaction Testing](https://dev.to/callgent/nestjs-prisma-transaction-propagation-test-rollback-multi-tenancy-4485)
- [Blazing Fast Prisma Tests in Vitest](https://codepunkt.de/writing/blazing-fast-prisma-and-postgres-tests-in-vitest/)

---

## 4. Implementation Design

### Architecture Overview

```
┌─────────────────────────────────────────────────┐
│           NestJS Service Layer                  │
│  (users.service.ts, stream.service.ts)          │
└────────────────┬────────────────────────────────┘
                 │
                 ↓
┌─────────────────────────────────────────────────┐
│         Enhanced PrismaService                  │
│  - Health checks                                │
│  - Circuit breaker                              │
│  - Replica selection                            │
│  - Fallback to master                           │
└────┬────────────┬───────────────────────────────┘
     │            │
     ↓            ↓
┌─────────┐  ┌──────────────────────────┐
│ Master  │  │  Read Replicas           │
│ (Write) │  │  (Read - round robin)    │
│ :5432   │  │  :5433, :5434            │
└─────────┘  └──────────────────────────┘
```

### PrismaService Enhancement

**Features to implement:**

1. **Multiple Client Instances**
   - Primary client (master)
   - Extended client with read replicas

2. **Public API Methods**
   ```typescript
   getReadClient(): PrismaClient  // Returns extended client with replicas
   getWriteClient(): PrismaClient // Returns primary client
   ```

3. **Health Checks**
   - Periodic replica connectivity checks
   - Track replica availability status
   - Log health status changes

4. **Circuit Breaker Pattern**
   - Track consecutive failures per replica
   - Open circuit after threshold (e.g., 5 failures)
   - Half-open state with periodic retry
   - Close circuit on successful connection

5. **Fallback Mechanism**
   - If all replicas unhealthy → use primary
   - Log fallback events for monitoring

6. **Metrics Integration**
   - Track replica selection count
   - Track fallback to primary count
   - Track circuit breaker state changes

### Configuration Changes

**Environment Variables (add to .env):**
```bash
# Master database (existing)
DATABASE_URL="postgresql://streamvault:streamvault123@localhost:6432/streamvault?pgbouncer=true"
DIRECT_URL="postgresql://streamvault:streamvault123@localhost:5432/streamvault"

# Read replicas (new)
DATABASE_REPLICA_1_URL="postgresql://streamvault:streamvault123@localhost:5433/streamvault"
DATABASE_REPLICA_2_URL="postgresql://streamvault:streamvault123@localhost:5434/streamvault"

# Health check settings (optional)
REPLICA_HEALTH_CHECK_INTERVAL_MS=30000  # 30 seconds
REPLICA_CIRCUIT_BREAKER_THRESHOLD=5     # failures before opening circuit
```

**Validation Schema Update:**
```typescript
// shared/config/src/validation.schema.ts
DATABASE_REPLICA_1_URL: Joi.string().uri().required(),
DATABASE_REPLICA_2_URL: Joi.string().uri().required(),
REPLICA_HEALTH_CHECK_INTERVAL_MS: Joi.number().default(30000),
REPLICA_CIRCUIT_BREAKER_THRESHOLD: Joi.number().default(5),
```

### Service Layer Updates

**Pattern for services:**
```typescript
// Read operations - use replica
async findAll() {
  return this.prisma.getReadClient().user.findMany();
}

// Write operations - use primary
async create(data: CreateUserDto) {
  return this.prisma.getWriteClient().user.create({ data });
}

// Transactions - always use primary
async complexOperation() {
  return this.prisma.getWriteClient().$transaction(async (tx) => {
    // transaction logic
  });
}
```

---

## 5. Implementation Phases

### Phase 1: PrismaService Enhancement (Feature 2.2)
- ✅ Install @prisma/extension-read-replicas
- ✅ Add replica URL configuration
- ✅ Implement getReadClient() and getWriteClient()
- ✅ Add basic health checks
- ✅ Implement circuit breaker pattern

### Phase 2: Environment Configuration (Feature 2.3)
- ✅ Add replica URLs to .env files
- ✅ Update validation schema
- ✅ Update schema.prisma with directUrl

### Phase 3: Service Layer Migration (Feature 2.4)
- ✅ Identify read vs write operations
- ✅ Update user-service methods
- ✅ Update stream-service methods
- ✅ Handle transactions correctly

### Phase 4: Validation & Testing (Feature 2.5)
- ✅ Create validation script
- ✅ Monitor connection distribution
- ✅ Add Prometheus metrics
- ✅ Create Grafana dashboard panel
- ✅ Run load tests to verify

---

## 6. Expected Outcomes

### Performance Improvements

**Before:**
- 100% queries on master (port 5432)
- Master handles both read and write load
- Replicas idle

**After:**
- 70-80% queries on replicas (ports 5433, 5434)
- 20-30% queries on master (writes + transactions)
- Even load distribution

### Metrics to Track

1. **Query Distribution:**
   - `prisma_queries_total{target="master"}`
   - `prisma_queries_total{target="replica_1"}`
   - `prisma_queries_total{target="replica_2"}`

2. **Health Status:**
   - `prisma_replica_health{replica="replica_1",status="healthy"}`
   - `prisma_circuit_breaker_state{replica="replica_1",state="closed"}`

3. **Fallback Events:**
   - `prisma_replica_fallback_total{reason="all_replicas_down"}`

### Success Criteria

- ✅ 70%+ read queries on replicas
- ✅ 0 lag on replicas
- ✅ < 100ms fallback time to master
- ✅ All tests pass
- ✅ No connection errors

---

## 7. Risks & Mitigations

### Risk 1: Replication Lag
**Impact:** Stale data on replicas
**Mitigation:**
- Monitor replication lag with Prometheus
- Alert if lag > 1 second
- For critical reads, use `$primary()`

### Risk 2: Connection Pool Exhaustion
**Impact:** Database connection errors
**Mitigation:**
- Proper pool sizing per PgBouncer guidelines
- Monitor active connections
- Set connection limits

### Risk 3: Circuit Breaker False Positives
**Impact:** Unnecessary fallback to master
**Mitigation:**
- Tune threshold (start with 5)
- Add exponential backoff
- Log all state changes

### Risk 4: Breaking Service Logic
**Impact:** Application errors
**Mitigation:**
- Comprehensive testing
- Gradual rollout (one service at a time)
- Easy rollback (feature flag)

---

## 8. Alternatives Considered

### Alternative 1: Manual Client Management
**Pros:** Full control
**Cons:** More boilerplate, error-prone
**Decision:** ❌ Not chosen - Prisma extension is battle-tested

### Alternative 2: Database-Level Load Balancing
**Pros:** No application changes
**Cons:** Less control, harder to debug
**Decision:** ❌ Not chosen - Want application-level visibility

### Alternative 3: Prisma 7 Upgrade
**Pros:** Latest features
**Cons:** Breaking changes, risky mid-project
**Decision:** ❌ Defer to later - stick with 5.x for now

---

## 9. Next Steps

1. ✅ Research complete (Feature 2.1)
2. 🔄 Implement PrismaService enhancement (Feature 2.2)
3. ⏳ Configure environment variables (Feature 2.3)
4. ⏳ Update service layers (Feature 2.4)
5. ⏳ Validate and test (Feature 2.5)

---

## 10. References

### Official Documentation
- [Prisma Read Replicas](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/read-replicas)
- [Prisma with PgBouncer](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/pgbouncer)
- [Connection Pooling Guide](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool)
- [Integration Testing](https://www.prisma.io/docs/orm/prisma-client/testing/integration-testing)

### Community Resources
- [Read Replicas Blog Post](https://www.prisma.io/blog/read-replicas-prisma-client-extension-f66prwk56wow)
- [NestJS + Prisma Testing](https://dev.to/callgent/nestjs-prisma-transaction-propagation-test-rollback-multi-tenancy-4485)
- [Blazing Fast Tests](https://codepunkt.de/writing/blazing-fast-prisma-and-postgres-tests-in-vitest/)

### GitHub
- [@prisma/extension-read-replicas](https://github.com/prisma/extension-read-replicas)
- [Read Replicas Demo](https://github.com/prisma/read-replicas-demo)

---

**Document Status:** ✅ Complete
**Next Action:** Begin Feature 2.2 implementation
**Owner:** Development Team
