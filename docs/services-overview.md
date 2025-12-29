# Services Overview

This document provides an overview of all microservices in the StreamVault platform.

## Architecture

StreamVault follows a **microservices architecture** where each service is:
- **Independent**: Can be developed, deployed, and scaled separately
- **Single Responsibility**: Handles one specific domain
- **API-First**: Communicates via REST APIs and message queues
- **Technology Agnostic**: Can use different tech stacks if needed

## Service Map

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

## Implemented Services

### 1. User Service ✅

**Status**: Implemented

**Port**: 3010

**Responsibility**: Authentication and user management

**Features**:
- User registration with validation
- Email/password authentication
- JWT access tokens (15min) + refresh tokens (7 days)
- Token rotation on refresh
- User profile management
- Multi-tenancy support
- Role-based access control (USER, MODERATOR, ADMIN)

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

**Technology**:
- NestJS + TypeScript
- Prisma ORM
- PostgreSQL
- bcrypt for password hashing
- Passport JWT

**Swagger Docs**: http://localhost:3010/api/docs

---

## Planned Services

### 2. Stream Service 🔜

**Status**: Not implemented

**Port**: 3011

**Responsibility**: Live stream management

**Planned Features**:
- Create/update/delete streams
- RTMP authentication callbacks
- HLS manifest generation
- Stream metadata management
- Viewer count tracking (Redis HyperLogLog)
- Stream analytics
- Stream status (SCHEDULED, LIVE, ENDED)

**Planned Endpoints**:
```
POST   /api/streams           - Create stream
GET    /api/streams           - List streams
GET    /api/streams/:id       - Get stream details
PATCH  /api/streams/:id       - Update stream
DELETE /api/streams/:id       - Delete stream
GET    /api/streams/live      - Get live streams
POST   /api/rtmp/auth         - RTMP publish auth (Nginx callback)
POST   /api/rtmp/done         - RTMP publish done (Nginx callback)
GET    /api/streams/:id/analytics - Stream analytics
```

**Database Tables**:
- `streams` - Stream metadata
- `stream_analytics` - Viewer statistics

**Integration**:
- Nginx-RTMP for streaming
- Redis for viewer counts
- RabbitMQ for stream events

---

### 3. Chat Service 🔜

**Status**: Not implemented

**Port**: 3012

**Responsibility**: Real-time chat

**Planned Features**:
- WebSocket chat rooms (Socket.IO)
- Message persistence
- Chat history (100 recent messages cached)
- Real-time message delivery
- User presence tracking
- Message moderation
- Rate limiting (10 messages/minute per user)
- Redis Pub/Sub for message distribution

**Planned Endpoints**:
```
GET    /api/chat/:streamId/messages - Get chat history
POST   /api/chat/:streamId/messages - Send message
DELETE /api/chat/messages/:id       - Delete message (moderation)

WebSocket Events:
- join_stream     - Join chat room
- leave_stream    - Leave chat room
- send_message    - Send message
- new_message     - Receive message
- user_joined     - User joined notification
- user_left       - User left notification
```

**Database Tables**:
- `chat_messages` - Sharded by stream_id
- Daily partitioning

**Technology**:
- Socket.IO with Redis adapter
- PostgreSQL (sharded)
- Redis for caching and Pub/Sub

---

### 4. Notification Service 🔜

**Status**: Not implemented

**Port**: 3013

**Responsibility**: User notifications

**Planned Features**:
- Email notifications
- Push notifications
- In-app notifications
- Notification templates
- Delivery tracking
- RabbitMQ consumer for events

**Planned Endpoints**:
```
GET    /api/notifications        - Get user notifications
POST   /api/notifications        - Create notification
PATCH  /api/notifications/:id    - Mark as read
DELETE /api/notifications/:id    - Delete notification
POST   /api/notifications/send   - Send notification
```

**Database Tables**:
- `notifications` - User notifications
- `notification_templates` - Email/push templates

**Events Consumed**:
- `user.registered` - Welcome email
- `stream.started` - Notify followers
- `chat.mentioned` - User mentioned in chat

---

### 5. Analytics Service 🔜

**Status**: Not implemented

**Port**: 3014

**Responsibility**: Platform analytics

**Planned Features**:
- Real-time viewership tracking
- Stream engagement metrics
- User activity analytics
- Platform-wide statistics
- TimescaleDB for time-series data
- Aggregation queries

**Planned Endpoints**:
```
GET /api/analytics/dashboard       - Platform overview
GET /api/analytics/streams/:id     - Stream analytics
GET /api/analytics/users/:id       - User analytics
GET /api/analytics/trends          - Trending streams
GET /api/analytics/realtime        - Real-time stats
```

**Database Tables**:
- `stream_analytics` - Stream metrics (TimescaleDB)
- `user_analytics` - User engagement
- `platform_metrics` - Overall stats

---

### 6. Moderation Service 🔜

**Status**: Not implemented

**Port**: 3015

**Responsibility**: Content moderation

**Planned Features**:
- Content moderation queue
- User banning system
- Report management
- Auto-moderation rules
- Profanity filter
- Moderator dashboard

**Planned Endpoints**:
```
GET    /api/moderation/queue     - Moderation queue
POST   /api/moderation/reports   - Create report
PATCH  /api/moderation/reports/:id - Handle report
POST   /api/moderation/ban       - Ban user
POST   /api/moderation/unban     - Unban user
GET    /api/moderation/logs      - Moderation logs
```

**Database Tables**:
- `moderation_reports` - User reports
- `moderation_actions` - Ban/warn logs
- `bad_words` - Profanity filter

---

### 7. Feature Flag Service 🔜

**Status**: Not implemented

**Port**: 3016

**Responsibility**: Feature toggles

**Planned Features**:
- Feature flag CRUD
- Flag evaluation endpoint
- Gradual rollout (percentage-based)
- User/tenant targeting
- A/B testing support
- Cache flags in Redis

**Planned Endpoints**:
```
GET    /api/features              - List flags
POST   /api/features              - Create flag
PATCH  /api/features/:key         - Update flag
DELETE /api/features/:key         - Delete flag
POST   /api/features/evaluate     - Evaluate flags for user
```

**Database Tables**:
- `feature_flags` - Feature definitions
- `feature_rollouts` - Rollout rules

---

### 8. Video Processing Service 🔜

**Status**: Not implemented

**Port**: 3017

**Responsibility**: Video processing

**Planned Features**:
- FFmpeg integration
- Thumbnail generation
- VOD (Video on Demand) storage
- Transcoding queue
- Multiple quality levels
- Video storage (S3-compatible)

**Planned Endpoints**:
```
POST   /api/video/upload          - Upload VOD
POST   /api/video/:id/transcode   - Start transcoding
GET    /api/video/:id/status      - Transcoding status
GET    /api/video/:id/thumbnail   - Get thumbnail
DELETE /api/video/:id             - Delete video
```

**Database Tables**:
- `videos` - VOD metadata
- `transcoding_jobs` - Processing queue

**Technology**:
- FFmpeg
- RabbitMQ for job queue
- Object storage (MinIO/S3)

---

## Service Communication

### Synchronous (REST APIs)

Services call each other via REST APIs:

```typescript
// User Service calling Stream Service
const response = await axios.get('http://stream-service:3011/api/streams/123');
```

### Asynchronous (RabbitMQ)

Services publish events to RabbitMQ:

```typescript
// Stream Service publishes event
await rabbitMQ.publish('stream.started', {
  streamId: '123',
  userId: '456',
  title: 'My Stream'
});

// Notification Service consumes event
rabbitMQ.consume('stream.started', async (event) => {
  await sendNotification(event.userId, 'Your stream is live!');
});
```

## Shared Dependencies

All services share:

### @streamvault/common
- Exception filters
- Logging interceptor
- Transform interceptor
- Auth guards (JWT)
- Decorators (@CurrentUser, @Roles, @Public)
- Common DTOs

### @streamvault/config
- Database configuration
- Redis configuration
- RabbitMQ configuration
- JWT configuration
- Environment validation

### @streamvault/telemetry
- OpenTelemetry tracing
- Custom metrics
- Structured logging

## Development Status

| Service | Status | Completion | Priority |
|---------|--------|-----------|----------|
| User Service | ✅ Implemented | 95% | High |
| Stream Service | 🔜 Planned | 0% | High |
| Chat Service | 🔜 Planned | 0% | High |
| Notification Service | 🔜 Planned | 0% | Medium |
| Analytics Service | 🔜 Planned | 0% | Medium |
| Moderation Service | 🔜 Planned | 0% | Low |
| Feature Flag Service | 🔜 Planned | 0% | Low |
| Video Processing | 🔜 Planned | 0% | Medium |

## Service Dependencies

```
User Service
  ├─ PostgreSQL (users, refresh_tokens)
  ├─ Redis (session cache)
  └─ RabbitMQ (user.* events)

Stream Service (Planned)
  ├─ PostgreSQL (streams, analytics)
  ├─ Redis (viewer counts)
  ├─ RabbitMQ (stream.* events)
  ├─ Nginx-RTMP (streaming)
  └─ User Service (authentication)

Chat Service (Planned)
  ├─ PostgreSQL (messages - sharded)
  ├─ Redis (cache, Pub/Sub)
  ├─ RabbitMQ (chat.* events)
  ├─ Socket.IO (WebSocket)
  └─ User Service (authentication)
```

## Deployment

Each service can be deployed independently:

### Development
```bash
cd services/user-service
pnpm run dev
```

### Production (Docker)
```bash
podman-compose up -d user-service
```

### Scaling
```bash
# Scale to 3 instances
podman-compose up -d --scale user-service=3
```

## Monitoring

All services expose:
- **Health endpoint**: `/api/health`
- **Readiness probe**: `/api/health/ready`
- **Liveness probe**: `/api/health/live`
- **Metrics**: OpenTelemetry metrics
- **Traces**: Distributed tracing via Jaeger
- **Logs**: Structured logging to Loki

## Next Steps

1. Complete User Service deployment
2. Implement Stream Service
3. Implement Chat Service
4. Implement remaining services
5. Integration testing
6. Load testing
7. Production deployment

## Resources

- [Getting Started](./getting-started.md)
- [Database Setup](./database-setup.md)
- [Docker Compose Guide](./docker-compose.md)
- [API Documentation](http://localhost:3010/api/docs)
