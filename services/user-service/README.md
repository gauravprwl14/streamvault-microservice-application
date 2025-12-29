# User Service

Authentication and User Management microservice for StreamVault platform.

## Features

- **Authentication**
  - User registration with validation
  - Email/password login
  - JWT access tokens (15min expiry)
  - Refresh tokens (7 days expiry)
  - Token rotation on refresh
  - Logout functionality

- **User Management**
  - Get user profile
  - Update user profile
  - Soft delete accounts
  - Multi-tenancy support
  - Role-based access control (USER, MODERATOR, ADMIN)

- **Security**
  - Password hashing with bcrypt (12 rounds)
  - Rate limiting on auth endpoints
  - JWT validation with Passport
  - Multi-tenancy isolation

- **Observability**
  - OpenTelemetry tracing
  - Custom metrics
  - Structured logging
  - Health check endpoints

## Tech Stack

- **Framework**: NestJS (TypeScript)
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis
- **Message Queue**: RabbitMQ
- **Auth**: Passport JWT
- **Validation**: class-validator
- **Documentation**: Swagger/OpenAPI

## API Endpoints

### Health
- `GET /api/health` - Service health check
- `GET /api/health/ready` - Readiness probe
- `GET /api/health/live` - Liveness probe

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout (invalidate tokens)

### Users
- `GET /api/users/me` - Get current user profile
- `GET /api/users/:id` - Get user by ID
- `PATCH /api/users/:id` - Update user profile
- `DELETE /api/users/:id` - Soft delete user

## Setup

### Prerequisites

- Node.js 20+
- pnpm
- PostgreSQL 15+
- Redis 7+
- RabbitMQ

### Environment Variables

Copy `.env.example` to `.env` and update values:

```bash
cp .env.example .env
```

### Install Dependencies

From monorepo root:

```bash
pnpm install
```

### Database Setup

Run Prisma migrations:

```bash
pnpm exec prisma migrate deploy
```

Generate Prisma client:

```bash
pnpm exec prisma generate
```

### Development

Run in development mode:

```bash
pnpm run dev
```

### Build

Build the service:

```bash
pnpm run build
```

### Production

Run in production mode:

```bash
pnpm run start:prod
```

## Docker

### Build Image

```bash
docker build -t streamvault-user-service -f Dockerfile ../..
```

### Run with Docker Compose

From `infrastructure` directory:

```bash
docker-compose up user-service
```

## Testing

### Unit Tests

```bash
pnpm run test
```

### E2E Tests

```bash
pnpm run test:e2e
```

### Test Coverage

```bash
pnpm run test:cov
```

## Documentation

- **Swagger UI**: http://localhost:3010/api/docs
- **OpenAPI JSON**: http://localhost:3010/api/docs-json

## Database Schema

### User Model

```prisma
model User {
  id           String   @id @default(cuid())
  email        String   @unique
  username     String   @unique
  passwordHash String
  avatar       String?
  role         Role     @default(USER)
  tenantId     String
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}
```

### RefreshToken Model

```prisma
model RefreshToken {
  id        String   @id @default(cuid())
  token     String   @unique
  userId    String
  expiresAt DateTime
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

## Multi-Tenancy

All queries are scoped by `tenantId` to ensure data isolation between tenants.

## Rate Limiting

- Registration: 5 requests/minute
- Login: 10 requests/minute
- Refresh: 20 requests/minute

## Monitoring

### Metrics

- `auth_register_total` - Registration attempts
- `auth_login_total` - Login attempts
- `auth_refresh_total` - Token refresh attempts
- `http_request_duration_seconds` - Request latency

### Traces

Distributed tracing with OpenTelemetry, exported to Jaeger.

### Logs

Structured JSON logs with Pino, exported to Loki.

## License

MIT
