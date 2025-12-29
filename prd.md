# Project Description: Enterprise-Scale Live Streaming & Real-Time Communication Platform

## 1. Project Overview

### 1.1 High-Level Description

Build a production-grade, multi-tenant live streaming platform similar to Twitch/Hotstar that demonstrates **real-time communication at scale**. This platform combines live video streaming, real-time chat, user presence tracking, and content delivery with comprehensive coverage of WebSocket management, database optimization, caching strategies, observability, and distributed systems patterns - all running locally on MacBook using Docker.

### 1.2 Platform Name: **StreamVault**

A unified platform where:

- **Content Creators** can live stream video content to millions of viewers
- **Viewers** can watch streams, participate in real-time chat, react, and interact
- **Moderators** can manage chat, ban users, and control content in real-time
- **Platform Admins** can monitor system health, manage features, and analyze metrics

### 1.3 Why This Project is Unique

**The Problem:** There's no single open-source project that demonstrates:

- WebSocket management at scale (100K+ concurrent connections)
- Live streaming infrastructure patterns
- Real-time chat with message persistence
- Feature flag implementation for gradual rollouts
- Complete observability stack (OpenTelemetry + Prometheus + Jaeger)
- Database pooling with read-write separation
- Advanced Redis caching patterns
- Queue-based async processing
- Security best practices for real-time systems

**Our Solution:** StreamVault is a **reference architecture** that junior/mid-level developers can study, run locally, and learn enterprise patterns from a working system.

### 1.4 Scale Requirements (Simulated Locally)

- Support **100,000+ concurrent WebSocket connections** (simulated)
- Handle **10,000+ concurrent live streams**
- Process **1 million+ chat messages per minute**
- Manage **50 million+ user records**
- Store **100 million+ chat message history**
- Handle **10,000+ requests per second** to REST APIs
- Deliver live video with < 3 second latency

---

## 2. System Architecture Overview

### 2.1 Microservices Architecture (8 Core Services)

1. **Stream Service** - Live stream management, stream metadata, RTMP ingestion
2. **Chat Service** - Real-time chat, message persistence, moderation
3. **User Service** - Authentication, profiles, user presence tracking
4. **Notification Service** - Real-time notifications, push messages, email alerts
5. **Analytics Service** - Real-time viewership metrics, engagement tracking
6. **Moderation Service** - Content moderation, user bans, chat filtering
7. **Feature Flag Service** - Dynamic feature toggling, A/B testing, gradual rollouts
8. **Video Processing Service** - Transcoding, thumbnail generation, VOD storage

### 2.2 Frontend Applications

1. **Next.js Web App** - Viewer application (watch streams, chat, browse)
2. **Next.js Admin Dashboard** - Platform management, analytics, moderation tools
3. **Next.js Streamer Dashboard** - Content creator tools, stream management, analytics

For the second and third app will not be building right now.
Instead, we will be building a small page where we can generate random data using scripts or some backend end point, which can generate and simulate the data instead of filling out the data one by one, but rather use scripts, which can simulate such scenarios for us.

### 2.3 Infrastructure Components

**Real-Time Layer:**

- WebSocket Gateway (Socket.IO cluster)
- Redis Pub/Sub for WebSocket message distribution
- Sticky sessions with Redis for connection management

**Streaming Layer:**

- RTMP Server (Nginx-RTMP module)
- HLS/DASH conversion for adaptive streaming
- CDN simulation with Nginx reverse proxy

**Data Layer:**

- PostgreSQL (Master + 2 Read Replicas)
- Redis Cluster (3 masters, 3 replicas)
- Message Queue (RabbitMQ with multiple exchanges)

**Observability Stack:**

- OpenTelemetry Collector
- Prometheus (metrics)
- Jaeger (distributed tracing)
- Grafana (visualization)
- Loki (logging)

---

## 3. Database Architecture & Scalability

### 3.1 PostgreSQL Cluster Setup (Docker-based)

#### 3.1.1 Master-Replica Architecture

```
┌─────────────────┐
│  Master (Write) │ ←── All INSERT, UPDATE, DELETE
│   Port: 5432    │
└────────┬────────┘
         │ Streaming Replication
         ├──────────────┬──────────────┐
         ▼              ▼              ▼
┌────────────────┐ ┌────────────────┐ ┌────────────────┐
│ Replica 1      │ │ Replica 2      │ │ Replica 3      │
│ (Read Only)    │ │ (Read Only)    │ │ (Analytics)    │
│ Port: 5433     │ │ Port: 5434     │ │ Port: 5435     │
└────────────────┘ └────────────────┘ └────────────────┘
```

**Docker Compose Configuration:**

- Master with WAL archiving enabled
- Replicas with hot standby mode
- Automatic failover with pg_auto_failover
- Replication lag monitoring

#### 3.1.2 Database Sharding Strategy

**Shard by Stream ID (for chat messages):**

```
Shard 1: stream_id % 4 = 0 → Messages for streams 0, 4, 8, 12...
Shard 2: stream_id % 4 = 1 → Messages for streams 1, 5, 9, 13...
Shard 3: stream_id % 4 = 2 → Messages for streams 2, 6, 10, 14...
Shard 4: stream_id % 4 = 3 → Messages for streams 3, 7, 11, 15...
```

**Benefits:**

- Chat messages isolated by stream (no cross-shard joins needed)
- Independent scaling per shard
- Parallel query execution across shards

### 3.2 Connection Pooling Architecture

#### 3.2.1 PgBouncer Configuration

```yaml
# Docker setup with PgBouncer in front of PostgreSQL
PgBouncer Pool Manager:
  - Transaction pooling mode
  - Pool size: 25 per database
  - Max client connections: 1000
  - Connection timeout: 30s
  - Idle timeout: 600s
```

**Connection Pool Distribution:**

```
Application → PgBouncer (6432) → PostgreSQL Master (5432)
Application → PgBouncer (6433) → Read Replica 1 (5433)
Application → PgBouncer (6434) → Read Replica 2 (5434)
```

#### 3.2.2 TypeORM Connection Strategy

```typescript
// Multi-database connection management in NestJS
- Master connection pool (writes only)
- Read replica connection pool (load-balanced reads)
- Analytics replica (heavy queries)
- Shard-specific connection pools
```

### 3.3 Database Schema Design

**Core Tables:**

**users table:**

- `id` (bigserial) - Primary key
- `username` (varchar) - Unique, indexed
- `email` (varchar) - Unique, indexed
- `created_at`, `updated_at` (timestamp)
- **Partitioned by:** created_at (monthly partitions)

**streams table:**

- `id` (bigserial) - Primary key
- `user_id` (bigint) - Foreign key, indexed
- `title`, `description` (text)
- `status` (enum: live, ended, scheduled)
- `viewer_count` (integer) - Updated in real-time
- `started_at`, `ended_at` (timestamp)
- **Index:** (status, started_at) for live stream queries

**chat_messages table (Sharded):**

- `id` (bigserial) - Primary key
- `stream_id` (bigint) - Shard key
- `user_id` (bigint) - Foreign key
- `message` (text)
- `created_at` (timestamp)
- **Partitioned by:** created_at (daily partitions for retention)
- **Index:** (stream_id, created_at) for message retrieval

**stream_analytics table (TimescaleDB):**

- `stream_id` (bigint)
- `timestamp` (timestamptz) - Hypertable
- `viewer_count` (integer)
- `chat_message_count` (integer)
- `engagement_score` (float)
- **Hypertable:** Auto-partitioned by time

### 3.4 Data Retention & Archival

**Automated Data Lifecycle:**

- Chat messages: Keep 90 days in hot storage, archive to cold storage
- Stream analytics: Keep raw data 30 days, aggregated data 1 year
- User activity logs: Keep 180 days
- Audit logs: Keep indefinitely

**Archive Strategy:**

- Daily cron job moves old partitions to archive DB
- Archive DB runs on slower storage (simulated with Docker volumes)
- Restore scripts for accessing archived data

---

## 4. Redis Architecture & Caching Strategy

### 4.1 Redis Cluster Setup (Docker)

```yaml
Redis Cluster Architecture:
  Master 1 (6379): Hash slots 0-5461
  Master 2 (6380): Hash slots 5462-10922
  Master 3 (6381): Hash slots 10923-16383

  Replica 1 → Master 1 (6479)
  Replica 2 → Master 2 (6480)
  Replica 3 → Master 3 (6481)
```

**Docker Compose Configuration:**

- 6-node cluster with automatic failover
- Redis Sentinel for monitoring
- Persistence: AOF + RDB snapshots
- Memory limit: 2GB per node

### 4.2 Redis Usage Patterns

#### 4.2.1 WebSocket Session Management

```
Key: ws:session:{connection_id}
Type: Hash
TTL: 24 hours
Data: {
  user_id: 12345,
  stream_id: 789,
  connected_at: timestamp,
  server_id: "ws-server-01"
}
```

#### 4.2.2 User Presence Tracking

```
Key: presence:stream:{stream_id}
Type: Sorted Set
Score: last_activity_timestamp
Members: user_id

// Active viewers in last 30 seconds
ZRANGEBYSCORE presence:stream:789 (now-30) +inf
```

#### 4.2.3 Real-Time Viewer Count

```
Key: stream:viewers:{stream_id}
Type: HyperLogLog
Operation: PFADD stream:viewers:789 user_id

// Get unique viewer count
PFCOUNT stream:viewers:789
```

#### 4.2.4 Chat Message Cache

```
Key: chat:stream:{stream_id}:recent
Type: List
Size: 100 latest messages
TTL: 1 hour

// Push new message
LPUSH chat:stream:789:recent {message_json}
LTRIM chat:stream:789:recent 0 99
```

#### 4.2.5 Stream Metadata Cache

```
Key: stream:meta:{stream_id}
Type: Hash
TTL: 5 minutes
Data: {
  title, description, status,
  viewer_count, started_at
}
```

#### 4.2.6 Feature Flags Storage

```
Key: feature:flag:{flag_name}
Type: Hash
Data: {
  enabled: true/false,
  rollout_percentage: 50,
  whitelist_users: [id1, id2],
  rules: {json_rules}
}
```

#### 4.2.7 Rate Limiting

```
Key: ratelimit:chat:{user_id}
Type: String (counter)
TTL: 60 seconds

// Allow 10 messages per minute
INCR ratelimit:chat:12345
EXPIRE ratelimit:chat:12345 60
```

### 4.3 Redis Pub/Sub for WebSocket Distribution

```
Channel: stream:{stream_id}:chat
Publisher: Chat Service
Subscribers: All WebSocket servers

// Publish chat message
PUBLISH stream:789:chat {message_json}

// Subscribe on WebSocket servers
SUBSCRIBE stream:789:chat
```

**Pub/Sub Architecture:**

```
Chat Service → Redis Pub/Sub → WebSocket Server 1 → Clients
                            → WebSocket Server 2 → Clients
                            → WebSocket Server 3 → Clients
```

### 4.4 Cache Invalidation Strategy

**Event-Driven Invalidation:**

```typescript
// Stream updated → Invalidate stream metadata
eventBus.publish('stream.updated', { stream_id });
→ DEL stream:meta:{stream_id}

// Stream ended → Clear viewer presence
eventBus.publish('stream.ended', { stream_id });
→ DEL presence:stream:{stream_id}
→ DEL stream:viewers:{stream_id}
```

**Cache Warming:**

- Pre-load popular streams into cache on startup
- Background job refreshes top 100 streams every minute
- Predictive caching based on scheduled streams

---

## 5. WebSocket Architecture & Management

### 5.1 Socket.IO Cluster Setup

```yaml
WebSocket Gateway Architecture:
  Load Balancer (Nginx) → Round-robin to WS servers
    ├─ WS Server 1 (Port 3001) - Handles 30K connections
    ├─ WS Server 2 (Port 3002) - Handles 30K connections
    └─ WS Server 3 (Port 3003) - Handles 30K connections

  Redis Adapter: Synchronize state across servers
```

**Docker Compose Setup:**

```yaml
services:
  ws-server-1:
    scale: 3
    environment:
      - REDIS_ADAPTER_HOST=redis-cluster
      - SERVER_ID=ws-server-${HOSTNAME}
```

### 5.2 WebSocket Connection Lifecycle

**Connection Flow:**

```
1. Client connects → Nginx load balancer
2. Nginx routes to WS server (sticky sessions)
3. WS server authenticates JWT token
4. Create session in Redis (ws:session:{connection_id})
5. Subscribe to relevant Redis channels
6. Join Socket.IO rooms (stream rooms, user room)
7. Send connection acknowledgment
```

**Disconnect Flow:**

```
1. Client disconnects (graceful or ungraceful)
2. Remove from Socket.IO rooms
3. Unsubscribe from Redis channels
4. Update user presence (remove from sorted set)
5. Delete session from Redis
6. Emit user_left event to stream
```

### 5.3 WebSocket Event Types

**Client → Server Events:**

- `join_stream` - Join a stream's chat room
- `leave_stream` - Leave a stream's chat room
- `send_message` - Send chat message
- `react_to_stream` - Send emoji reaction
- `update_presence` - Heartbeat for presence tracking

**Server → Client Events:**

- `new_message` - New chat message broadcast
- `user_joined` - User joined stream
- `user_left` - User left stream
- `viewer_count_update` - Live viewer count update
- `stream_status_change` - Stream started/ended
- `moderation_action` - User banned/message deleted

### 5.4 WebSocket Scalability Patterns

#### 5.4.1 Sticky Sessions with Redis

```typescript
// Nginx configuration for sticky sessions
upstream websocket_servers {
  ip_hash; // Sticky sessions based on IP
  server ws-server-1:3001;
  server ws-server-2:3002;
  server ws-server-3:3003;
}
```

#### 5.4.2 Horizontal Scaling with Redis Adapter

```typescript
// Socket.IO Redis adapter for cross-server communication
const io = new Server({
  adapter: createAdapter(redisClient, redisSubscriber),
});

// Broadcast to all servers
io.to(`stream:${streamId}`).emit("new_message", message);
```

#### 5.4.3 Connection Limits & Backpressure

```typescript
// Limit connections per server
const MAX_CONNECTIONS = 30000;

io.on("connection", (socket) => {
  if (io.engine.clientsCount > MAX_CONNECTIONS) {
    socket.emit("server_full");
    socket.disconnect(true);
  }
});
```

### 5.5 WebSocket Security

**Authentication:**

- JWT token validation on connection
- Token refresh mechanism over WebSocket
- Automatic disconnect on token expiration

**Authorization:**

- Room-based access control
- Moderator permission checks
- Rate limiting per user per room

**DDoS Protection:**

- Connection rate limiting (10 connections/minute per IP)
- Message rate limiting (10 messages/minute per user)
- Automatic banning for abuse

---

## 6. Live Streaming Infrastructure

### 6.1 RTMP Ingestion (Nginx-RTMP)

```yaml
Docker Service:
  nginx-rtmp:
    image: alfg/nginx-rtmp
    ports:
      - "1935:1935" # RTMP ingestion
      - "8080:80" # HLS playback
```

**RTMP Configuration:**

```nginx
rtmp {
  server {
    listen 1935;

    application live {
      live on;

      # HLS conversion
      hls on;
      hls_path /tmp/hls;
      hls_fragment 3s;
      hls_playlist_length 60s;

      # Authentication callback
      on_publish http://stream-service:3000/rtmp/auth;
      on_publish_done http://stream-service:3000/rtmp/done;
    }
  }
}
```

### 6.2 Adaptive Bitrate Streaming

**Transcoding Pipeline:**

```
RTMP Input → FFmpeg → Multiple Quality Variants
  ├─ 1080p @ 6 Mbps
  ├─ 720p @ 3 Mbps
  ├─ 480p @ 1.5 Mbps
  └─ 360p @ 0.8 Mbps
```

**HLS Manifest Generation:**

```typescript
// Generate master playlist
#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1920x1080
1080p.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1280x720
720p.m3u8
```

### 6.3 CDN Simulation with Nginx

```yaml
# Nginx reverse proxy for HLS delivery
location /hls/ {
add_header Cache-Control "max-age=3";
add_header Access-Control-Allow-Origin "*";

root /tmp;
}
```

---

## 7. Message Queue Architecture

### 7.1 RabbitMQ Setup (Docker)

```yaml
rabbitmq:
  image: rabbitmq:3-management
  ports:
    - "5672:5672" # AMQP
    - "15672:15672" # Management UI
  environment:
    RABBITMQ_DEFAULT_USER: admin
    RABBITMQ_DEFAULT_PASS: password
```

### 7.2 Exchange & Queue Topology

**Exchange Types:**

**1. Direct Exchange: `stream.events`**

```
Routing Keys:
  - stream.started → stream_analytics_queue
  - stream.ended → stream_analytics_queue
  - stream.updated → cache_invalidation_queue
```

**2. Fanout Exchange: `chat.messages`**

```
Bindings:
  - chat_persistence_queue (save to DB)
  - chat_moderation_queue (filter profanity)
  - chat_analytics_queue (track engagement)
```

**3. Topic Exchange: `notifications.*`**

```
Routing Patterns:
  - notifications.email.* → email_queue
  - notifications.push.* → push_notification_queue
  - notifications.*.urgent → urgent_notification_queue
```

### 7.3 Queue Processing Patterns

#### 7.3.1 Chat Message Persistence

```typescript
// Consumer for chat messages
@RabbitSubscribe({
  exchange: 'chat.messages',
  queue: 'chat_persistence_queue',
  prefetchCount: 100 // Batch processing
})
async handleChatMessage(message: ChatMessage) {
  // Batch insert to database
  await this.batchInsert(message);
}
```

#### 7.3.2 Video Transcoding Jobs

```typescript
// Producer
await this.queueService.publish('video.processing', {
  streamId: 123,
  action: 'transcode',
  priority: 'high'
});

// Consumer
@RabbitSubscribe({
  queue: 'video_processing_queue',
  options: { durable: true }
})
async processVideo(job: VideoJob) {
  await this.ffmpegService.transcode(job);
}
```

### 7.4 Dead Letter Queue & Retry Logic

```typescript
// Queue with DLQ and retry
{
  queue: 'email_queue',
  options: {
    deadLetterExchange: 'dlx',
    messageTtl: 60000, // 1 minute
    maxRetries: 3
  }
}
```

---

## 8. Feature Flag Service

### 8.1 Feature Flag Architecture

**Flag Storage in Redis:**

```typescript
interface FeatureFlag {
  name: string;
  enabled: boolean;
  rollout_percentage: number;
  whitelist_users: number[];
  blacklist_users: number[];
  rules: {
    user_segments?: string[];
    geo_locations?: string[];
    device_types?: string[];
  };
}
```

### 8.2 Flag Evaluation Engine

```typescript
class FeatureFlagService {
  async isEnabled(flagName: string, context: UserContext): Promise<boolean> {
    const flag = await this.getFlag(flagName);

    // Check blacklist
    if (flag.blacklist_users.includes(context.userId)) {
      return false;
    }

    // Check whitelist
    if (flag.whitelist_users.includes(context.userId)) {
      return true;
    }

    // Check rollout percentage (deterministic hash)
    const userHash = this.hashUserId(context.userId);
    if (userHash % 100 < flag.rollout_percentage) {
      return true;
    }

    // Check segment rules
    return this.evaluateRules(flag.rules, context);
  }
}
```

### 8.3 Dynamic Flag Updates

**Real-Time Flag Distribution:**

```typescript
// Admin updates flag
await flagService.updateFlag("new_chat_ui", {
  rollout_percentage: 50, // Gradual rollout from 10% to 50%
});

// Invalidate cache
await redis.del(`feature:flag:new_chat_ui`);

// Notify all services via Redis Pub/Sub
redis.publish("feature-flags:updated", "new_chat_ui");
```

### 8.4 Feature Flag Use Cases

**1. New Chat UI Rollout:**

```typescript
if (await flagService.isEnabled("new_chat_ui", { userId })) {
  return <NewChatComponent />;
} else {
  return <LegacyChatComponent />;
}
```

**2. A/B Testing:**

```typescript
const variant = await flagService.getVariant("chat_color_test", { userId });
// Returns: 'red', 'blue', or 'green' based on user hash
```

**3. Kill Switch:**

```typescript
// Emergency disable feature
if (!(await flagService.isEnabled("live_reactions"))) {
  throw new ServiceUnavailableException("Feature temporarily disabled");
}
```

---

## 9. Observability Stack (OpenTelemetry + Prometheus + Jaeger)

### 9.1 OpenTelemetry Instrumentation

#### 9.1.1 Automatic Instrumentation

```typescript
// NestJS OpenTelemetry setup
import { NodeSDK } from "@opentelemetry/sdk-node";
import { JaegerExporter } from "@opentelemetry/exporter-jaeger";
import { PrometheusExporter } from "@opentelemetry/exporter-prometheus";

const sdk = new NodeSDK({
  traceExporter: new JaegerExporter({
    endpoint: "http://jaeger:14268/api/traces",
  }),
  metricReader: new PrometheusExporter({
    port: 9464,
  }),
  instrumentations: [
    new HttpInstrumentation(),
    new ExpressInstrumentation(),
    new PgInstrumentation(),
    new RedisInstrumentation(),
  ],
});
```

#### 9.1.2 Custom Spans for Business Logic

```typescript
@Injectable()
export class ChatService {
  @Span("ChatService.sendMessage")
  async sendMessage(message: CreateMessageDto) {
    const span = trace.getActiveSpan();
    span?.setAttributes({
      "chat.stream_id": message.streamId,
      "chat.user_id": message.userId,
      "chat.message_length": message.content.length,
    });

    // Business logic
    const savedMessage = await this.messageRepo.save(message);

    span?.addEvent("message_saved", {
      "message.id": savedMessage.id,
    });

    return savedMessage;
  }
}
```

### 9.2 Prometheus Metrics

#### 9.2.1 Custom Metrics

```typescript
// Counter: Total chat messages sent
const chatMessagesTotal = new Counter({
  name: "chat_messages_total",
  help: "Total number of chat messages sent",
  labelNames: ["stream_id", "status"],
});

// Histogram: Message processing duration
const messageProcessingDuration = new Histogram({
  name: "message_processing_duration_seconds",
  help: "Message processing duration in seconds",
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
});

// Gauge: Active WebSocket connections
const activeWebSocketConnections = new Gauge({
  name: "websocket_connections_active",
  help: "Number of active WebSocket connections",
});
```

#### 9.2.2 Service-Level Metrics

```typescript
// Stream Service metrics
-stream_started_total -
  stream_ended_total -
  stream_viewer_count(gauge) -
  stream_duration_seconds(histogram) -
  // Chat Service metrics
  chat_messages_sent_total -
  chat_messages_failed_total -
  chat_rate_limit_exceeded_total -
  message_moderation_latency_seconds -
  // WebSocket Gateway metrics
  websocket_connections_total -
  websocket_disconnections_total -
  websocket_message_bytes_sent -
  websocket_message_bytes_received;
```

### 9.3 Distributed Tracing with Jaeger

#### 9.3.1 Trace Context Propagation

```typescript
// HTTP request trace
POST /api/chat/message
  → Span: HTTP POST /api/chat/message
    → Span: ChatService.sendMessage
      → Span: PostgreSQL INSERT chat_messages
      → Span: Redis PUBLISH stream:123:chat
      → Span: RabbitMQ publish chat.messages
```

#### 9.3.2 WebSocket Trace Propagation

```typescript
// Inject trace context into WebSocket events
socket.on("send_message", async (data) => {
  const tracer = trace.getTracer("websocket-gateway");
  const span = tracer.startSpan("websocket.send_message", {
    attributes: {
      "websocket.connection_id": socket.id,
      "websocket.event": "send_message",
    },
  });

  await context.with(trace.setSpan(context.active(), span), async () => {
    await chatService.sendMessage(data);
  });

  span.end();
});
```

### 9.4 Grafana Dashboards

**Pre-configured Dashboards:**

**1. System Overview Dashboard:**

- Total RPS across all services
- P50, P95, P99 latency
- Error rate percentage
- Active WebSocket connections
- Database connection pool usage

**2. Stream Performance Dashboard:**

- Active live streams count
- Total viewer count
- Average viewers per stream
- Stream start/end rate
- Transcoding queue depth

**3. Chat Service Dashboard:**

- Messages per second
- Chat latency histogram
- Rate limit violations
- Moderation actions per minute
- Message persistence lag

**4. Database Dashboard:**

- Query latency by operation type
- Connection pool saturation
- Replication lag (master → replicas)
- Transaction rate
- Cache hit ratio

**5. Redis Dashboard:**

- Operations per second
- Cache hit/miss ratio
- Memory usage per node
- Pub/Sub message rate
- Key eviction rate

---

## 10. Security Implementation

### 10.1 Authentication & Authorization

#### 10.1.1 JWT Authentication

```typescript
// Token structure
interface JWTPayload {
  sub: number; // user_id
  username: string;
  roles: string[];
  iat: number;
  exp: number;
}

// Token issuance
const accessToken = jwt.sign(payload, SECRET, { expiresIn: "15m" });
const refreshToken = jwt.sign(payload, REFRESH_SECRET, { expiresIn: "7d" });

// Store refresh token in Redis
await redis.set(`refresh:${userId}`, refreshToken, "EX", 604800);
```

#### 10.1.2 WebSocket Authentication

```typescript
io.use((socket, next) => {
  const token = socket.handshake.auth.token;

  try {
    const payload = jwt.verify(token, SECRET);
    socket.data.userId = payload.sub;
    socket.data.roles = payload.roles;
    next();
  } catch (err) {
    next(new Error("Authentication failed"));
  }
});
```

### 10.2 Rate Limiting

#### 10.2.1 API Rate Limiting (Token Bucket)

```typescript
@UseGuards(ThrottlerGuard)
@Throttle(10, 60) // 10 requests per 60 seconds
@Post('chat/message')
async sendMessage() { }
```

#### 10.2.2 WebSocket Rate Limiting

```typescript
// Redis-based rate limiter
async checkRateLimit(userId: number, limit: number, window: number) {
  const key = `ratelimit:ws:${userId}`;
  const current = await redis.incr(key);

  if (current === 1) {
    await redis.expire(key, window);
  }

  if (current > limit) {
    throw new RateLimitExceededException();
  }
}
```

### 10.3 Content Security

#### 10.3.1 Chat Message Moderation

```typescript
// Profanity filter
const badWords = await redis.smembers("moderation:profanity");
const hasProfanity = badWords.some((word) =>
  message.toLowerCase().includes(word)
);

if (hasProfanity) {
  // Auto-delete and warn user
  await this.moderationService.flagMessage(messageId, "profanity");
}
```

#### 10.3.2 XSS Prevention

```typescript
import sanitizeHtml from "sanitize-html";

const sanitized = sanitizeHtml(userInput, {
  allowedTags: [], // No HTML allowed in chat
  allowedAttributes: {},
});
```

### 10.4 DDoS Protection

**Connection Limits:**

```typescript
// Max 10 connections per IP per minute
@UseGuards(IPRateLimitGuard)
class WebSocketGateway {}
```

**Request Size Limits:**

```typescript
app.use(express.json({ limit: "10kb" })); // Small payload size
```

---

## 11. Data Generation Scripts

### 11.1 Seed Data Generators

#### 11.1.1 User Data Generator

```typescript
// scripts/seed-users.ts
async function generateUsers(count: number) {
  const faker = require("@faker-js/faker");
  const users = [];

  for (let i = 0; i < count; i++) {
    users.push({
      username: faker.internet.userName(),
      email: faker.internet.email(),
      password_hash: await bcrypt.hash("password123", 10),
      created_at: faker.date.past(2),
    });

    if (users.length >= 1000) {
      await db.users.insertMany(users);
      users.length = 0;
    }
  }
}

// Generate 10 million users
await generateUsers(10_000_000);
```

#### 11.1.2 Stream Data Generator

```typescript
// Generate 100K streams with realistic distribution
async function generateStreams(count: number) {
  const categories = ["Gaming", "Music", "Talk Shows", "Sports"];
  const statuses = ["live", "ended", "scheduled"];

  for (let i = 0; i < count; i++) {
    const status = weightedRandom(statuses, [0.05, 0.9, 0.05]);
    const viewerCount =
      status === "live" ? faker.number.int({ min: 10, max: 50000 }) : 0;

    await db.streams.insert({
      user_id: faker.number.int({ min: 1, max: 10_000_000 }),
      title: faker.lorem.sentence(),
      category: faker.helpers.arrayElement(categories),
      status,
      viewer_count: viewerCount,
      started_at: status === "live" ? faker.date.recent() : null,
    });
  }
}
```

#### 11.1.3 Chat Message Generator

```typescript
// Generate 500 million historical chat messages
async function generateChatMessages(count: number) {
  const batchSize = 10000;

  for (let batch = 0; batch < count / batchSize; batch++) {
    const messages = [];

    for (let i = 0; i < batchSize; i++) {
      messages.push({
        stream_id: faker.number.int({ min: 1, max: 100_000 }),
        user_id: faker.number.int({ min: 1, max: 10_000_000 }),
        message: faker.lorem.sentence(),
        created_at: faker.date.past(1),
      });
    }

    await db.chatMessages.insertMany(messages);
    console.log(`Inserted batch ${batch + 1}`);
  }
}
```

### 11.2 Load Testing Scripts

#### 11.2.1 WebSocket Load Test

```typescript
// scripts/load-test-websockets.ts
import { io } from "socket.io-client";

async function simulateConnections(count: number) {
  const sockets = [];

  for (let i = 0; i < count; i++) {
    const socket = io("http://localhost:3000", {
      auth: { token: generateTestToken() },
    });

    socket.on("connect", () => {
      socket.emit("join_stream", { streamId: Math.floor(i / 1000) });

      // Send random message every 5-10 seconds
      setInterval(() => {
        socket.emit("send_message", {
          streamId: Math.floor(i / 1000),
          content: faker.lorem.sentence(),
        });
      }, faker.number.int({ min: 5000, max: 10000 }));
    });

    sockets.push(socket);

    if (i % 1000 === 0) {
      await sleep(1000); // Gradual ramp-up
    }
  }
}

// Simulate 100K concurrent connections
await simulateConnections(100_000);
```

#### 11.2.2 API Load Test (Artillery)

```yaml
# artillery-config.yml
config:
  target: "http://localhost:3000"
  phases:
    - duration: 60
      arrivalRate: 100 # 100 requests/second
      name: "Warm up"
    - duration: 300
      arrivalRate: 1000 # 1000 requests/second
      name: "Peak load"

scenarios:
  - name: "Browse and join stream"
    flow:
      - get:
          url: "/api/streams/live"
      - post:
          url: "/api/streams/{{ streamId }}/join"
      - loop:
          - post:
              url: "/api/chat/message"
              json:
                streamId: "{{ streamId }}"
                content: "{{ $randomString() }}"
        count: 10
```

### 11.3 Database Performance Scripts

#### 11.3.1 Index Analysis Script

```sql
-- scripts/analyze-indexes.sql
-- Find missing indexes
SELECT
  schemaname, tablename,
  seq_scan, seq_tup_read,
  idx_scan, idx_tup_fetch,
  seq_tup_read / seq_scan AS avg_seq_tup_read
FROM pg_stat_user_tables
WHERE seq_scan > 0
  AND seq_tup_read / seq_scan > 10000
ORDER BY seq_tup_read DESC
LIMIT 25;

-- Find unused indexes
SELECT
  schemaname, tablename, indexname,
  idx_scan, pg_size_pretty(pg_relation_size(indexrelid))
FROM pg_stat_user_indexes
WHERE idx_scan = 0
  AND indexrelname NOT LIKE 'pg_toast%'
ORDER BY pg_relation_size(indexrelid) DESC;
```

#### 11.3.2 Partition Management Script

```typescript
// scripts/manage-partitions.ts
async function createMonthlyPartitions() {
  const tableName = "chat_messages";
  const startDate = new Date("2024-01-01");
  const endDate = new Date("2025-12-31");

  let currentDate = startDate;

  while (currentDate <= endDate) {
    const partitionName = `${tableName}_${currentDate.getFullYear()}_${
      currentDate.getMonth() + 1
    }`;
    const startRange = currentDate.toISOString().split("T")[0];
    currentDate.setMonth(currentDate.getMonth() + 1);
    const endRange = currentDate.toISOString().split("T")[0];

    await db.query(`
      CREATE TABLE IF NOT EXISTS ${partitionName}
      PARTITION OF ${tableName}
      FOR VALUES FROM ('${startRange}') TO ('${endRange}')
    `);
  }
}
```

---

## 12. Docker Compose Setup

### 12.1 Complete Docker Compose File

```yaml
version: "3.8"

services:
  # PostgreSQL Master
  postgres-master:
    image: postgres:15-alpine
    container_name: streamvault-db-master
    environment:
      POSTGRES_USER: streamvault
      POSTGRES_PASSWORD: password
      POSTGRES_DB: streamvault
    ports:
      - "5432:5432"
    volumes:
      - ./docker/postgres/master:/var/lib/postgresql/data
      - ./docker/postgres/init-master.sh:/docker-entrypoint-initdb.d/init.sh
    command:
      - "postgres"
      - "-c"
      - "wal_level=replica"
      - "-c"
      - "max_wal_senders=3"
      - "-c"
      - "max_replication_slots=3"

  # PostgreSQL Read Replica 1
  postgres-replica-1:
    image: postgres:15-alpine
    container_name: streamvault-db-replica-1
    environment:
      POSTGRES_USER: streamvault
      POSTGRES_PASSWORD: password
      PGUSER: replicator
      PGPASSWORD: replicator_password
    ports:
      - "5433:5432"
    volumes:
      - ./docker/postgres/replica1:/var/lib/postgresql/data
    depends_on:
      - postgres-master
    command:
      - "bash"
      - "-c"
      - |
        until pg_basebackup -h postgres-master -D /var/lib/postgresql/data -U replicator -v -P --wal-method=stream; do
          echo 'Waiting for master to be ready...'
          sleep 1s
        done
        echo "standby_mode = 'on'" > /var/lib/postgresql/data/recovery.conf
        echo "primary_conninfo = 'host=postgres-master port=5432 user=replicator password=replicator_password'" >> /var/lib/postgresql/data/recovery.conf
        postgres

  # PostgreSQL Read Replica 2
  postgres-replica-2:
    image: postgres:15-alpine
    container_name: streamvault-db-replica-2
    environment:
      POSTGRES_USER: streamvault
      POSTGRES_PASSWORD: password
    ports:
      - "5434:5432"
    volumes:
      - ./docker/postgres/replica2:/var/lib/postgresql/data
    depends_on:
      - postgres-master

  # PgBouncer
  pgbouncer:
    image: edoburu/pgbouncer:latest
    container_name: streamvault-pgbouncer
    environment:
      DATABASE_URL: "postgres://streamvault:password@postgres-master:5432/streamvault"
      POOL_MODE: transaction
      MAX_CLIENT_CONN: 1000
      DEFAULT_POOL_SIZE: 25
    ports:
      - "6432:5432"
    depends_on:
      - postgres-master

  # Redis Cluster
  redis-node-1:
    image: redis:7-alpine
    container_name: streamvault-redis-1
    command: redis-server --port 6379 --cluster-enabled yes --cluster-config-file nodes.conf --cluster-node-timeout 5000 --appendonly yes
    ports:
      - "6379:6379"
    volumes:
      - ./docker/redis/node1:/data

  redis-node-2:
    image: redis:7-alpine
    container_name: streamvault-redis-2
    command: redis-server --port 6380 --cluster-enabled yes --cluster-config-file nodes.conf --cluster-node-timeout 5000 --appendonly yes
    ports:
      - "6380:6380"
    volumes:
      - ./docker/redis/node2:/data

  redis-node-3:
    image: redis:7-alpine
    container_name: streamvault-redis-3
    command: redis-server --port 6381 --cluster-enabled yes --cluster-config-file nodes.conf --cluster-node-timeout 5000 --appendonly yes
    ports:
      - "6381:6381"
    volumes:
      - ./docker/redis/node3:/data

  # Redis Cluster Init
  redis-cluster-init:
    image: redis:7-alpine
    container_name: streamvault-redis-init
    command: redis-cli --cluster create redis-node-1:6379 redis-node-2:6380 redis-node-3:6381 --cluster-replicas 0 --cluster-yes
    depends_on:
      - redis-node-1
      - redis-node-2
      - redis-node-3

  # RabbitMQ
  rabbitmq:
    image: rabbitmq:3-management-alpine
    container_name: streamvault-rabbitmq
    environment:
      RABBITMQ_DEFAULT_USER: admin
      RABBITMQ_DEFAULT_PASS: password
    ports:
      - "5672:5672"
      - "15672:15672"
    volumes:
      - ./docker/rabbitmq:/var/lib/rabbitmq

  # Nginx-RTMP
  nginx-rtmp:
    image: alfg/nginx-rtmp:latest
    container_name: streamvault-rtmp
    ports:
      - "1935:1935"
      - "8080:80"
    volumes:
      - ./docker/nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./docker/nginx/hls:/tmp/hls

  # OpenTelemetry Collector
  otel-collector:
    image: otel/opentelemetry-collector:latest
    container_name: streamvault-otel
    command: ["--config=/etc/otel-collector-config.yaml"]
    volumes:
      - ./docker/otel/config.yaml:/etc/otel-collector-config.yaml
    ports:
      - "4317:4317" # OTLP gRPC
      - "4318:4318" # OTLP HTTP

  # Jaeger
  jaeger:
    image: jaegertracing/all-in-one:latest
    container_name: streamvault-jaeger
    environment:
      COLLECTOR_OTLP_ENABLED: true
    ports:
      - "16686:16686" # Jaeger UI
      - "14268:14268" # Jaeger collector

  # Prometheus
  prometheus:
    image: prom/prometheus:latest
    container_name: streamvault-prometheus
    command:
      - "--config.file=/etc/prometheus/prometheus.yml"
      - "--storage.tsdb.path=/prometheus"
    volumes:
      - ./docker/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
      - ./docker/prometheus/data:/prometheus
    ports:
      - "9090:9090"

  # Grafana
  grafana:
    image: grafana/grafana:latest
    container_name: streamvault-grafana
    environment:
      GF_SECURITY_ADMIN_PASSWORD: admin
      GF_INSTALL_PLUGINS: redis-datasource
    volumes:
      - ./docker/grafana/provisioning:/etc/grafana/provisioning
      - ./docker/grafana/dashboards:/var/lib/grafana/dashboards
    ports:
      - "3001:3000"
    depends_on:
      - prometheus

  # Loki (Logging)
  loki:
    image: grafana/loki:latest
    container_name: streamvault-loki
    ports:
      - "3100:3100"
    volumes:
      - ./docker/loki/config.yaml:/etc/loki/local-config.yaml

  # Microservices
  user-service:
    build:
      context: ./services/user-service
    container_name: streamvault-user-service
    environment:
      DATABASE_URL: postgres://streamvault:password@pgbouncer:5432/streamvault
      REDIS_URL: redis://redis-node-1:6379
    ports:
      - "3010:3000"
    depends_on:
      - postgres-master
      - redis-node-1

  stream-service:
    build:
      context: ./services/stream-service
    container_name: streamvault-stream-service
    environment:
      DATABASE_URL: postgres://streamvault:password@pgbouncer:5432/streamvault
      REDIS_URL: redis://redis-node-1:6379
      RABBITMQ_URL: amqp://admin:password@rabbitmq:5672
    ports:
      - "3011:3000"
    depends_on:
      - postgres-master
      - redis-node-1
      - rabbitmq

  chat-service:
    build:
      context: ./services/chat-service
    container_name: streamvault-chat-service
    environment:
      DATABASE_URL: postgres://streamvault:password@pgbouncer:5432/streamvault
      REDIS_URL: redis://redis-node-1:6379
      RABBITMQ_URL: amqp://admin:password@rabbitmq:5672
    ports:
      - "3012:3000"
    depends_on:
      - postgres-master
      - redis-node-1
      - rabbitmq

  websocket-gateway:
    build:
      context: ./services/websocket-gateway
    container_name: streamvault-ws-gateway
    deploy:
      replicas: 3
    environment:
      REDIS_URL: redis://redis-node-1:6379
      PORT: 3000
    ports:
      - "3020-3022:3000"
    depends_on:
      - redis-node-1

  # Frontend
  web-app:
    build:
      context: ./apps/web
    container_name: streamvault-web
    ports:
      - "3000:3000"
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:3010

  # Nginx Load Balancer
  nginx-lb:
    image: nginx:alpine
    container_name: streamvault-nginx
    volumes:
      - ./docker/nginx/lb.conf:/etc/nginx/nginx.conf
    ports:
      - "80:80"
    depends_on:
      - websocket-gateway
```

### 12.2 Startup Scripts

```bash
#!/bin/bash
# start.sh - Complete environment startup

echo "🚀 Starting StreamVault..."

# Create necessary directories
mkdir -p docker/{postgres,redis,rabbitmq,nginx,otel,prometheus,grafana,loki}

# Start infrastructure services
docker-compose up -d postgres-master postgres-replica-1 postgres-replica-2 pgbouncer

echo "⏳ Waiting for PostgreSQL to be ready..."
sleep 10

# Initialize Redis cluster
docker-compose up -d redis-node-1 redis-node-2 redis-node-3
sleep 5
docker-compose up redis-cluster-init

# Start message queue
docker-compose up -d rabbitmq

# Start observability stack
docker-compose up -d otel-collector jaeger prometheus grafana loki

# Start streaming infrastructure
docker-compose up -d nginx-rtmp

# Start microservices
docker-compose up -d user-service stream-service chat-service websocket-gateway

# Start frontend
docker-compose up -d web-app nginx-lb

echo "✅ StreamVault is running!"
echo "📊 Grafana: http://localhost:3001 (admin/admin)"
echo "🔍 Jaeger: http://localhost:16686"
echo "📈 Prometheus: http://localhost:9090"
echo "🌐 Web App: http://localhost:80"
echo "🐰 RabbitMQ: http://localhost:15672 (admin/password)"
```

---

## 13. Problem Statements Covered

### 13.1 WebSocket & Real-Time Problems

1. How to manage 100K+ concurrent WebSocket connections?
2. How to implement sticky sessions for WebSocket scaling?
3. How to distribute messages across multiple WebSocket servers?
4. How to handle WebSocket reconnection and state recovery?
5. How to implement backpressure for WebSocket messages?
6. How to authenticate WebSocket connections securely?
7. How to track user presence in real-time?
8. How to implement WebSocket heartbeat and timeout?

### 13.2 Database Scalability Problems

9. How to setup PostgreSQL master-replica replication?
10. How to implement read-write splitting in application code?
11. How to handle replication lag monitoring?
12. How to implement database sharding for chat messages?
13. How to create and manage database partitions?
14. How to implement connection pooling with PgBouncer?
15. How to handle connection pool exhaustion?
16. How to sync data between master and replicas?

### 13.3 Caching & Redis Problems

17. How to setup Redis cluster with failover?
18. How to implement distributed caching patterns?
19. How to use Redis Pub/Sub for message distribution?
20. How to implement cache invalidation strategies?
21. How to prevent cache stampede?
22. How to implement rate limiting with Redis?
23. How to use Redis for session management?
24. How to track real-time metrics with Redis?

### 13.4 Live Streaming Problems

25. How to setup RTMP ingestion server?
26. How to implement adaptive bitrate streaming (HLS)?
27. How to transcode video in real-time?
28. How to simulate CDN with Nginx?
29. How to handle stream authentication?
30. How to track live viewer count?
31. How to implement stream quality selection?

### 13.5 Message Queue Problems

32. How to implement queue-based async processing?
33. How to handle message retries and DLQ?
34. How to implement fanout messaging pattern?
35. How to ensure message ordering?
36. How to handle message deduplication?
37. How to implement priority queues?

### 13.6 Feature Flag Problems

38. How to implement dynamic feature flags?
39. How to implement gradual rollouts?
40. How to implement A/B testing with feature flags?
41. How to implement kill switches?
42. How to cache feature flag evaluations?

### 13.7 Observability Problems

43. How to implement distributed tracing with OpenTelemetry?
44. How to propagate trace context across services?
45. How to create custom metrics with Prometheus?
46. How to create Grafana dashboards?
47. How to implement structured logging?
48. How to correlate logs with traces?
49. How to implement alerting rules?
50. How to monitor database performance?

### 13.8 Security Problems

51. How to implement JWT authentication for APIs and WebSockets?
52. How to implement rate limiting per user?
53. How to prevent XSS in chat messages?
54. How to implement content moderation?
55. How to handle DDoS protection?
56. How to implement secure token refresh?

### 13.9 Performance Problems

57. How to optimize database queries for chat history?
58. How to implement efficient pagination?
59. How to reduce API latency?
60. How to implement batch processing?
61. How to handle N+1 query problems?
62. How to optimize JSON serialization?

---

## 14. Concepts Covered & Blog Articles

### 14.1 WebSocket & Real-Time Architecture

**Article 1: "WebSocket at Scale: Managing 100K Concurrent Connections"**

- Socket.IO cluster setup with Redis adapter
- Sticky session implementation
- Connection lifecycle management
- Memory optimization for connections
- Load balancing strategies

**Article 2: "Real-Time Presence Tracking with Redis Sorted Sets"**

- User presence data structures
- Heartbeat mechanism
- Automatic cleanup of stale connections
- Presence aggregation across servers
- Performance optimization

**Article 3: "Building a Distributed WebSocket Architecture"**

- Horizontal scaling with multiple servers
- Redis Pub/Sub for message distribution
- State synchronization across servers
- Graceful shutdown handling
- Health check implementation

### 14.2 Database Architecture

**Article 4: "PostgreSQL Master-Replica Setup: Complete Guide"**

- Streaming replication configuration
- Replica creation from base backup
- Monitoring replication lag
- Automatic failover strategies
- Read-write splitting

**Article 5: "Connection Pooling with PgBouncer: Best Practices"**

- Pool mode selection (session vs transaction)
- Pool sizing calculations
- Multi-database pooling
- Connection timeout handling
- Performance monitoring

**Article 6: "Database Sharding for Chat Applications"**

- When to shard vs partition
- Shard key selection
- Implementing shard routing
- Cross-shard query patterns
- Rebalancing strategies

**Article 7: "PostgreSQL Partitioning: Time-Series Data Management"**

- Range vs list vs hash partitioning
- Partition creation automation
- Partition maintenance scripts
- Query performance with partitions
- Retention policies

### 14.3 Redis & Caching

**Article 8: "Redis Cluster Setup and Management"**

- Cluster topology design
- Hash slot distribution
- Adding/removing nodes
- Failover handling
- Data persistence strategies

**Article 9: "Advanced Redis Data Structures for Real-Time Apps"**

- Strings, Hashes, Lists, Sets, Sorted Sets
- HyperLogLog for unique counting
- Streams for event logs
- Geo-spatial indexes
- Choosing the right structure

**Article 10: "Redis Pub/Sub: Building Real-Time Message Distribution"**

- Pub/Sub vs Streams comparison
- Channel patterns and wildcards
- Message persistence challenges
- Performance considerations
- Alternative patterns (Redis Streams)

**Article 11: "Cache Invalidation Strategies"**

- Time-based expiration
- Event-driven invalidation
- Cache-aside pattern
- Write-through caching
- Cache warming techniques

### 14.4 Live Streaming

**Article 12: "Building Live Streaming Infrastructure with RTMP"**

- RTMP protocol basics
- Nginx-RTMP setup
- Stream authentication
- Callback webhooks
- Monitoring stream health

**Article 13: "Adaptive Bitrate Streaming with HLS"**

- HLS protocol overview
- Multi-bitrate transcoding
- Manifest generation
- Player integration
- Latency optimization

**Article 14: "Video Transcoding Pipeline with FFmpeg"**

- FFmpeg command-line basics
- Quality vs file size trade-offs
- Hardware acceleration
- Queue-based processing
- Error handling

### 14.5 Message Queues

**Article 15: "RabbitMQ Patterns: Exchanges, Queues, and Routing"**

- Direct, fanout, topic exchanges
- Queue durability and persistence
- Message acknowledgments
- Consumer prefetch tuning
- Dead letter queues

**Article 16: "Async Processing with Message Queues"**

- When to use queues vs direct calls
- Idempotent message handling
- Retry strategies
- Message ordering guarantees
- Monitoring queue depth

### 14.6 Feature Flags

**Article 17: "Feature Flags: Gradual Rollouts and A/B Testing"**

- Flag evaluation logic
- Percentage-based rollouts
- User segmentation
- Kill switches
- Flag lifecycle management

**Article 18: "Dynamic Configuration with Redis"**

- Real-time flag updates
- Cache invalidation for flags
- Flag versioning
- Rollback strategies
- Testing with flags

### 14.7 Observability

**Article 19: "OpenTelemetry: Complete Instrumentation Guide"**

- Auto vs manual instrumentation
- Trace context propagation
- Creating custom spans
- Span attributes and events
- Sampling strategies

**Article 20: "Distributed Tracing with Jaeger"**

- Trace visualization
- Finding performance bottlenecks
- Cross-service tracing
- Trace sampling
- Integration with logs

**Article 21: "Prometheus Metrics: From Collection to Alerting"**

- Metric types (counter, gauge, histogram)
- Custom metric creation
- PromQL queries
- Recording rules
- Alerting rules

**Article 22: "Building Grafana Dashboards for Production"**

- Dashboard design principles
- Panel types and visualizations
- Variables and templating
- Alerting integration
- Dashboard as code

**Article 23: "Structured Logging with Loki"**

- JSON logging format
- Log labels vs fields
- LogQL queries
- Log retention policies
- Correlating logs with traces

### 14.8 Security

**Article 24: "JWT Authentication for WebSockets and APIs"**

- Token structure and claims
- Signing and verification
- Refresh token rotation
- Token revocation strategies
- Security best practices

**Article 25: "Rate Limiting Strategies with Redis"**

- Token bucket algorithm
- Sliding window counters
- Per-user vs global limits
- Distributed rate limiting
- Bypass mechanisms

**Article 26: "Content Moderation in Real-Time Chat"**

- Profanity filtering
- Spam detection
- User banning systems
- Moderation queues
- Appeal mechanisms

### 14.9 Performance

**Article 27: "Database Query Optimization for Chat Apps"**

- Index strategy for message retrieval
- Pagination patterns
- Query plan analysis
- Avoiding N+1 queries
- Caching query results

**Article 28: "Optimizing WebSocket Message Serialization"**

- JSON vs MessagePack vs Protobuf
- Compression techniques
- Binary protocols
- Benchmarking strategies
- Trade-offs analysis

### 14.10 DevOps

**Article 29: "Docker Compose for Local Development"**

- Multi-service orchestration
- Environment configuration
- Volume management
- Networking setup
- Debugging containers

**Article 30: "Generating Test Data at Scale"**

- Faker.js for realistic data
- Batch insertion strategies
- Database seeding scripts
- Performance testing data
- Data anonymization

---

## 15. Implementation Roadmap

### Phase 1: Foundation (Weeks 1-3)

**Goal:** Setup core infrastructure and basic services

**Week 1:**

- Docker Compose setup for all infrastructure
- PostgreSQL master-replica configuration
- Redis cluster setup
- Basic NestJS microservice skeleton

**Week 2:**

- User Service (authentication, JWT)
- Database connection pooling
- Basic REST API endpoints
- OpenTelemetry instrumentation

**Week 3:**

- Stream Service (CRUD operations)
- RTMP server setup
- Basic video ingestion
- Prometheus metrics

**Deliverables:**

- Working Docker environment
- User authentication
- Basic stream creation
- Metrics dashboard

### Phase 2: Real-Time Features (Weeks 4-6)

**Goal:** Implement WebSocket and chat functionality

**Week 4:**

- WebSocket Gateway with Socket.IO
- Redis Pub/Sub integration
- Connection management
- Basic chat message sending

**Week 5:**

- Chat Service with message persistence
- Database sharding for messages
- Message queue integration
- Chat moderation basics

**Week 6:**

- User presence tracking
- Viewer count implementation
- Real-time notifications
- Rate limiting

**Deliverables:**

- Working real-time chat
- Scalable WebSocket architecture
- Message persistence
- Presence tracking

### Phase 3: Live Streaming (Weeks 7-9)

**Goal:** Complete live streaming pipeline

**Week 7:**

- HLS transcoding pipeline
- Multi-bitrate streaming
- Stream authentication
- FFmpeg integration

**Week 8:**

- Video Processing Service
- Thumbnail generation
- VOD storage
- Stream analytics

**Week 9:**

- CDN simulation with Nginx
- Stream quality selection
- Player integration
- Performance optimization

**Deliverables:**

- End-to-end streaming pipeline
- Adaptive bitrate streaming
- VOD functionality
- Analytics tracking

### Phase 4: Advanced Features (Weeks 10-12)

**Goal:** Feature flags, moderation, and advanced caching

**Week 10:**

- Feature Flag Service
- Gradual rollout implementation
- A/B testing framework
- Admin dashboard for flags

**Week 11:**

- Advanced caching strategies
- Cache warming
- Sophisticated invalidation
- Performance testing

**Week 12:**

- Moderation Service
- Content filtering
- User banning system
- Moderation dashboard

**Deliverables:**

- Dynamic feature control
- Optimized caching
- Content moderation
- Admin tools

### Phase 5: Observability & Production Readiness (Weeks 13-15)

**Goal:** Complete observability stack and optimization

**Week 13:**

- Jaeger distributed tracing
- Grafana dashboard creation
- Loki logging setup
- Alert configuration

**Week 14:**

- Data generation scripts
- Load testing setup
- Performance profiling
- Database optimization

**Week 15:**

- Security hardening
- Documentation completion
- Deployment guides
- Code cleanup

**Deliverables:**

- Complete observability stack
- Load testing framework
- Production-ready security
- Comprehensive documentation

### Phase 6: Frontend & Polish (Weeks 16-18)

**Goal:** Build frontend applications and polish

**Week 16:**

- Next.js viewer application
- Stream browsing
- Chat UI
- Video player integration

**Week 17:**

- Streamer dashboard
- Stream management
- Analytics views
- Admin panel

**Week 18:**

- UI polish
- Responsive design
- Accessibility
- End-to-end testing

**Deliverables:**

- Complete web applications
- Polished user experience
- End-to-end functionality
- Production-ready system

---

## 16. Success Metrics

### 16.1 Technical Metrics

- **WebSocket Performance:**

  - Support 100K concurrent connections
  - Message delivery latency < 50ms P95
  - Connection success rate > 99.9%

- **Database Performance:**

  - Query latency < 20ms P95
  - Replication lag < 100ms
  - Connection pool utilization < 80%

- **Caching Performance:**

  - Cache hit rate > 85%
  - Redis operation latency < 5ms P95
  - Zero cache stampede incidents

- **Streaming Performance:**
  - Stream latency < 3 seconds
  - Transcoding throughput > 30 FPS
  - Stream uptime > 99.5%

### 16.2 Learning Outcomes

**Junior Developer Competencies:**

1. Understand WebSocket scaling patterns
2. Implement database replication
3. Use Redis for caching and real-time features
4. Build observable distributed systems
5. Implement feature flags
6. Handle async processing with queues
7. Secure real-time applications
8. Deploy complex Docker environments

**Practical Skills:**

- Read and write TypeScript/NestJS code
- Configure PostgreSQL for production
- Operate Redis clusters
- Set up observability tools
- Write performance test scripts
- Debug distributed systems
- Optimize database queries
- Implement security best practices

---

## 17. Local Development Requirements

### 17.1 Software Requirements

```bash
# Required installations
- Docker Desktop 4.x+
- Node.js 20+
- pnpm 8+
- Git

# Optional but recommended
- VS Code with extensions
- Postman/Insomnia
- TablePlus (database GUI)
- Redis Insight
```

### 17.3 Resource Allocation

```yaml
# Docker Desktop settings
Memory: 12GB (minimum) / 16GB (recommended)
CPUs: 4 (minimum) / 8 (recommended)
Disk: 50GB

# Container resource limits
PostgreSQL: 2GB RAM each
Redis: 1GB RAM per node
RabbitMQ: 1GB RAM
Services: 512MB RAM each
```

---

## 18. Key Takeaways

This project is a **comprehensive reference implementation** that demonstrates:

✅ **Real-time communication at scale** with WebSockets
✅ **Live streaming infrastructure** with RTMP and HLS
✅ **Database scalability patterns** with replication and sharding
✅ **Advanced caching** with Redis cluster
✅ **Async processing** with message queues
✅ **Dynamic feature control** with feature flags
✅ **Complete observability** with OpenTelemetry, Prometheus, and Jaeger
✅ **Production-ready security** practices
✅ **Local development** environment with Docker

**By completing this project, developers will:**

- Understand how real-world streaming platforms work
- Gain hands-on experience with enterprise architecture patterns
- Learn to debug and optimize distributed systems
- Build production-grade applications
- Master the full stack from database to frontend

**This is not just a tutorial project—it's a production-quality reference architecture that can be studied, extended, and used as a foundation for real applications.**
