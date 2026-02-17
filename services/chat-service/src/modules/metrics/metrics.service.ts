import { Injectable, OnModuleInit } from '@nestjs/common';
import { register, collectDefaultMetrics, Counter, Histogram, Gauge } from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  // HTTP Metrics
  public httpRequestsTotal: Counter<string>;
  public httpRequestDuration: Histogram<string>;

  // WebSocket Metrics
  public wsConnectionsTotal: Counter<string>;
  public wsDisconnectionsTotal: Counter<string>;
  public wsActiveConnections: Gauge<string>;

  // Chat Message Metrics
  public messagesSentTotal: Counter<string>;
  public messagesBlockedTotal: Counter<string>;
  public messageDeliveryDuration: Histogram<string>;

  // Room Metrics
  public roomJoinsTotal: Counter<string>;
  public roomLeavesTotal: Counter<string>;
  public activeRooms: Gauge<string>;
  public usersPerRoom: Gauge<string>;

  // Moderation Metrics
  public usersBannedTotal: Counter<string>;
  public usersUnbannedTotal: Counter<string>;
  public messagesDeletedTotal: Counter<string>;

  // Database Metrics
  public dbQueryDuration: Histogram<string>;

  onModuleInit() {
    // Clear default registry
    register.clear();

    // Collect default metrics (CPU, memory, etc.)
    collectDefaultMetrics({ register, prefix: 'chat_service_' });

    // HTTP Metrics
    this.httpRequestsTotal = new Counter({
      name: 'http_server_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status'],
      registers: [register],
    });

    this.httpRequestDuration = new Histogram({
      name: 'http_server_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'route', 'status'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5],
      registers: [register],
    });

    // WebSocket Metrics
    this.wsConnectionsTotal = new Counter({
      name: 'ws_connections_total',
      help: 'Total number of WebSocket connections',
      registers: [register],
    });

    this.wsDisconnectionsTotal = new Counter({
      name: 'ws_disconnections_total',
      help: 'Total number of WebSocket disconnections',
      registers: [register],
    });

    this.wsActiveConnections = new Gauge({
      name: 'ws_active_connections',
      help: 'Number of active WebSocket connections',
      registers: [register],
    });

    // Chat Message Metrics
    this.messagesSentTotal = new Counter({
      name: 'chat_messages_sent_total',
      help: 'Total number of chat messages sent',
      labelNames: ['stream_id'],
      registers: [register],
    });

    this.messagesBlockedTotal = new Counter({
      name: 'chat_messages_blocked_total',
      help: 'Total number of chat messages blocked by moderation',
      labelNames: ['reason'],
      registers: [register],
    });

    this.messageDeliveryDuration = new Histogram({
      name: 'chat_message_delivery_duration_seconds',
      help: 'Time to deliver chat message to all recipients',
      buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25],
      registers: [register],
    });

    // Room Metrics
    this.roomJoinsTotal = new Counter({
      name: 'chat_room_joins_total',
      help: 'Total number of room joins',
      labelNames: ['stream_id'],
      registers: [register],
    });

    this.roomLeavesTotal = new Counter({
      name: 'chat_room_leaves_total',
      help: 'Total number of room leaves',
      labelNames: ['stream_id'],
      registers: [register],
    });

    this.activeRooms = new Gauge({
      name: 'chat_active_rooms',
      help: 'Number of active chat rooms',
      registers: [register],
    });

    this.usersPerRoom = new Gauge({
      name: 'chat_users_per_room',
      help: 'Number of users in each chat room',
      labelNames: ['stream_id'],
      registers: [register],
    });

    // Moderation Metrics
    this.usersBannedTotal = new Counter({
      name: 'chat_users_banned_total',
      help: 'Total number of users banned',
      labelNames: ['stream_id'],
      registers: [register],
    });

    this.usersUnbannedTotal = new Counter({
      name: 'chat_users_unbanned_total',
      help: 'Total number of users unbanned',
      registers: [register],
    });

    this.messagesDeletedTotal = new Counter({
      name: 'chat_messages_deleted_total',
      help: 'Total number of messages deleted by moderators',
      registers: [register],
    });

    // Database Metrics
    this.dbQueryDuration = new Histogram({
      name: 'db_query_duration_seconds',
      help: 'Database query duration in seconds',
      labelNames: ['operation', 'table'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
      registers: [register],
    });
  }

  // Helper methods
  trackConnection() {
    this.wsConnectionsTotal.inc();
    this.wsActiveConnections.inc();
  }

  trackDisconnection() {
    this.wsDisconnectionsTotal.inc();
    this.wsActiveConnections.dec();
  }

  trackMessageSent(streamId: string) {
    this.messagesSentTotal.inc({ stream_id: streamId });
  }

  trackMessageBlocked(reason: string) {
    this.messagesBlockedTotal.inc({ reason });
  }

  trackRoomJoin(streamId: string) {
    this.roomJoinsTotal.inc({ stream_id: streamId });
  }

  trackRoomLeave(streamId: string) {
    this.roomLeavesTotal.inc({ stream_id: streamId });
  }

  trackUserBanned(streamId: string) {
    this.usersBannedTotal.inc({ stream_id: streamId });
  }

  trackUserUnbanned(streamId: string) {
    this.usersUnbannedTotal.inc({ stream_id: streamId });
  }

  updateRoomUserCount(streamId: string, count: number) {
    this.usersPerRoom.set({ stream_id: streamId }, count);
  }

  async getMetrics(): Promise<string> {
    return register.metrics();
  }

  getRegister() {
    return register;
  }
}
