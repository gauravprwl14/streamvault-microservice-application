import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
  WsException,
} from '@nestjs/websockets';
import { Logger, UseFilters, UsePipes, ValidationPipe, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import { PresenceService } from '../presence/presence.service';
import { MetricsService } from '../metrics/metrics.service';
import { SendMessageDto, JoinRoomDto, LeaveRoomDto, TypingDto } from './dto/send-message.dto';
import { WsExceptionFilter } from './filters/ws-exception.filter';
import { WsJwtAuthGuard } from '../auth/guards/ws-jwt-auth.guard';

interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  role: string;
  tenantId: string;
}

interface AuthenticatedSocket extends Socket {
  data: {
    user?: AuthenticatedUser;
    userId?: string;
    username?: string;
    rooms: Set<string>;
  };
}

@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: '*',
    credentials: true,
  },
})
@UseFilters(new WsExceptionFilter())
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class ChatGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly presenceService: PresenceService,
    private readonly metricsService: MetricsService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  afterInit() {
    this.logger.log('Chat WebSocket Gateway initialized');
  }

  async handleConnection(client: AuthenticatedSocket) {
    try {
      // Validate JWT token
      const wsAuthGuard = new WsJwtAuthGuard(this.jwtService, this.configService);

      const canActivate = await wsAuthGuard.canActivate({
        switchToWs: () => ({ getClient: () => client }),
      } as any);

      if (!canActivate) {
        this.logger.warn(`Client ${client.id} failed authentication`);
        client.emit('error', { code: 'AUTH_FAILED', message: 'Authentication failed' });
        client.disconnect();
        return;
      }

      // User is now attached to client.data.user by the guard
      const user = client.data.user;

      if (!user) {
        this.logger.warn(`Client ${client.id} connected without user data after auth`);
        client.emit('error', { code: 'AUTH_REQUIRED', message: 'Authentication required' });
        client.disconnect();
        return;
      }

      // Initialize client data with backward compatibility
      client.data.userId = user.id;
      client.data.username = user.username;
      client.data.rooms = new Set();

      this.metricsService.trackConnection();
      this.logger.log(`Client connected: ${client.id} (user: ${user.username}, role: ${user.role})`);

      // Send welcome message
      client.emit('connected', {
        message: 'Connected to chat server',
        socketId: client.id,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
        },
      });
    } catch (error) {
      this.logger.error(`Connection error for client ${client.id}:`, error);
      client.emit('error', { code: 'CONNECTION_ERROR', message: 'Connection failed' });
      client.disconnect();
    }
  }

  async handleDisconnect(client: AuthenticatedSocket) {
    try {
      const { userId, username, rooms } = client.data || {};

      if (rooms && userId) {
        // Leave all rooms and update presence
        for (const streamId of rooms) {
          await this.presenceService.removeUser(streamId, userId);

          // Notify room that user left
          this.server.to(`stream:${streamId}`).emit('user_left', {
            userId,
            username,
            streamId,
            timestamp: new Date(),
          });
        }
      }

      this.metricsService.trackDisconnection();
      this.logger.log(`Client disconnected: ${client.id} (user: ${username || 'unknown'})`);
    } catch (error) {
      this.logger.error(`Disconnect error for client ${client.id}:`, error);
    }
  }

  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: JoinRoomDto,
  ) {
    const { userId, username } = client.data;
    const { streamId } = data;

    if (!userId || !username) {
      throw new WsException({
        code: 'NOT_AUTHENTICATED',
        message: 'User not authenticated',
      });
    }

    try {
      // Check if user is banned
      const isBanned = await this.chatService.isUserBanned(streamId, userId);
      if (isBanned) {
        throw new WsException({
          code: 'USER_BANNED',
          message: 'You are banned from this chat',
        });
      }

      // Join the socket room
      const roomName = `stream:${streamId}`;
      await client.join(roomName);
      client.data.rooms.add(streamId);

      // Update presence
      await this.presenceService.addUser(streamId, userId, username);
      const viewers = await this.presenceService.getRoomUserCount(streamId);

      this.metricsService.trackRoomJoin(streamId);

      // Notify room that user joined
      this.server.to(roomName).emit('user_joined', {
        userId,
        username,
        streamId,
        timestamp: new Date(),
        viewerCount: viewers,
      });

      // Send recent chat history to the joining user
      const history = await this.chatService.getChatHistory(streamId, { limit: 50 });

      return {
        event: 'room_joined',
        data: {
          streamId,
          viewerCount: viewers,
          history: history.messages,
        },
      };
    } catch (error) {
      this.logger.error(`Join room error for user ${userId}:`, error);
      throw error instanceof WsException
        ? error
        : new WsException({ code: 'JOIN_ERROR', message: 'Failed to join room' });
    }
  }

  @SubscribeMessage('leave_room')
  async handleLeaveRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: LeaveRoomDto,
  ) {
    const { userId, username } = client.data;
    const { streamId } = data;

    if (!userId || !username) {
      throw new WsException({
        code: 'NOT_AUTHENTICATED',
        message: 'User not authenticated',
      });
    }

    try {
      const roomName = `stream:${streamId}`;
      await client.leave(roomName);
      client.data.rooms.delete(streamId);

      // Update presence
      await this.presenceService.removeUser(streamId, userId);
      const viewers = await this.presenceService.getRoomUserCount(streamId);

      this.metricsService.trackRoomLeave(streamId);

      // Notify room that user left
      this.server.to(roomName).emit('user_left', {
        userId,
        username,
        streamId,
        timestamp: new Date(),
        viewerCount: viewers,
      });

      return {
        event: 'room_left',
        data: { streamId },
      };
    } catch (error) {
      this.logger.error(`Leave room error for user ${userId}:`, error);
      throw new WsException({ code: 'LEAVE_ERROR', message: 'Failed to leave room' });
    }
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: SendMessageDto,
  ) {
    const { userId, username } = client.data;
    const { streamId, content, type } = data;

    if (!userId || !username) {
      throw new WsException({
        code: 'NOT_AUTHENTICATED',
        message: 'User not authenticated',
      });
    }

    try {
      // Verify user is in the room
      if (!client.data.rooms.has(streamId)) {
        throw new WsException({
          code: 'NOT_IN_ROOM',
          message: 'You must join the room before sending messages',
        });
      }

      // Create the message
      const { message, moderation } = await this.chatService.createMessage({
        streamId,
        userId,
        username,
        content,
        type,
      });

      if (!moderation.allowed) {
        // Send error only to the sender
        client.emit('error', {
          code: 'MESSAGE_BLOCKED',
          message: moderation.reason,
        });
        return;
      }

      // Broadcast to all users in the room
      this.server.to(`stream:${streamId}`).emit('message', message);

      return { event: 'message_sent', data: { messageId: message?.id } };
    } catch (error) {
      this.logger.error(`Send message error for user ${userId}:`, error);
      throw error instanceof WsException
        ? error
        : new WsException({ code: 'SEND_ERROR', message: 'Failed to send message' });
    }
  }

  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: TypingDto,
  ) {
    const { userId, username } = client.data;
    const { streamId } = data;

    // Broadcast typing indicator to other users in the room
    client.to(`stream:${streamId}`).emit('typing_indicator', {
      userId,
      username,
      streamId,
    });
  }

  /**
   * Send a system message to a room
   */
  async sendSystemMessage(streamId: string, content: string) {
    const { message } = await this.chatService.createMessage({
      streamId,
      userId: 'system',
      username: 'System',
      content,
      type: 'SYSTEM' as any,
    });

    if (message) {
      this.server.to(`stream:${streamId}`).emit('message', message);
    }
  }

  /**
   * Kick a user from a room (for moderation)
   */
  async kickUser(streamId: string, userId: string, reason?: string) {
    const roomName = `stream:${streamId}`;

    // Find all sockets for this user
    const sockets = await this.server.in(roomName).fetchSockets();

    for (const socket of sockets) {
      if ((socket as any).data?.userId === userId) {
        socket.emit('kicked', { streamId, reason });
        socket.leave(roomName);
        (socket as any).data?.rooms?.delete(streamId);
      }
    }

    // Update presence
    await this.presenceService.removeUser(streamId, userId);

    this.logger.log(`User ${userId} kicked from stream ${streamId}`);
  }

  /**
   * Broadcast viewer count update
   */
  async broadcastViewerCount(streamId: string) {
    const count = await this.presenceService.getRoomUserCount(streamId);
    this.server.to(`stream:${streamId}`).emit('viewer_count', { streamId, count });
  }
}
