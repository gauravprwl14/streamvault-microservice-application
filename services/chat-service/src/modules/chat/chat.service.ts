import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { ModerationService } from '../moderation/moderation.service';
import { MetricsService } from '../metrics/metrics.service';
import { PresenceService } from '../presence/presence.service';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';
import { createSpan } from '@streamvault/telemetry';
import {
  ChatMessageDto,
  ChatHistoryResponseDto,
  GetChatHistoryDto,
} from './dto/chat-message.dto';
import { MessageType } from './dto/send-message.dto';

export interface CreateMessageParams {
  streamId: string;
  userId: string;
  username: string;
  content: string;
  type?: MessageType;
  metadata?: Record<string, any>;
}

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
  filteredContent?: string;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly moderationService: ModerationService,
    private readonly metricsService: MetricsService,
    private readonly presenceService: PresenceService,
    private readonly configService: ConfigService,
    private readonly rabbitMQService: RabbitMQService,
  ) {}

  /**
   * Validate user against room rules
   * Returns error message if validation fails, null if passes
   */
  private async validateRoomRules(
    streamId: string,
    userId: string,
    content: string,
    userMetadata?: { isSubscriber?: boolean; isFollower?: boolean; followedAtDays?: number },
  ): Promise<{ allowed: boolean; reason?: string }> {
    const settings = await this.getRoomSettings(streamId);

    // Check message length
    if (settings.maxMessageLength && content.length > settings.maxMessageLength) {
      return {
        allowed: false,
        reason: `Message too long. Maximum ${settings.maxMessageLength} characters allowed`,
      };
    }

    // Check slow mode
    if (settings.slowModeEnabled && settings.slowModeInterval > 0) {
      const slowModeKey = `slowmode:${streamId}:${userId}`;
      const lastMessageTime = await this.presenceService['redis'].get(slowModeKey);

      if (lastMessageTime) {
        const timeSinceLastMessage = Date.now() - parseInt(lastMessageTime, 10);
        const requiredInterval = settings.slowModeInterval * 1000; // Convert to ms

        if (timeSinceLastMessage < requiredInterval) {
          const remainingSeconds = Math.ceil((requiredInterval - timeSinceLastMessage) / 1000);
          return {
            allowed: false,
            reason: `Slow mode: Please wait ${remainingSeconds} more seconds before sending another message`,
          };
        }
      }

      // Update last message time
      await this.presenceService['redis'].set(
        slowModeKey,
        Date.now().toString(),
        'EX',
        settings.slowModeInterval + 60, // TTL slightly longer than interval
      );
    }

    // Check subscriber-only mode
    if (settings.subscriberOnly) {
      if (!userMetadata?.isSubscriber) {
        return {
          allowed: false,
          reason: 'This chat is in subscriber-only mode',
        };
      }
    }

    // Check emote-only mode
    if (settings.emoteOnlyMode) {
      // Simple check: message should be mostly emojis/emotes
      const emojiRegex = /[\p{Emoji}\p{Emoji_Component}]/gu;
      const emojis = content.match(emojiRegex) || [];
      const textWithoutEmojis = content.replace(emojiRegex, '').trim();

      if (textWithoutEmojis.length > 0) {
        return {
          allowed: false,
          reason: 'This chat is in emote-only mode',
        };
      }
    }

    // Check follower-only mode
    if (settings.followerOnlyMode) {
      if (!userMetadata?.isFollower) {
        return {
          allowed: false,
          reason: 'This chat is in follower-only mode',
        };
      }

      // Check follower minimum age
      if (settings.followerMinAge && userMetadata.followedAtDays !== undefined) {
        if (userMetadata.followedAtDays < settings.followerMinAge) {
          return {
            allowed: false,
            reason: `You must have followed for at least ${settings.followerMinAge} days to chat`,
          };
        }
      }
    }

    return { allowed: true };
  }

  /**
   * Create a new chat message
   */
  async createMessage(params: CreateMessageParams): Promise<{
    message: ChatMessageDto | null;
    moderation: ModerationResult;
  }> {
    return createSpan('chat.createMessage', async (span) => {
      const { streamId, userId, username, content, type = MessageType.CHAT, metadata } = params;

      // Add attributes to the span
      span.setAttribute('chat.streamId', streamId);
      span.setAttribute('chat.userId', userId);
      span.setAttribute('chat.messageType', type);

    // Check if user is banned
    const isBanned = await this.isUserBanned(streamId, userId);
    if (isBanned) {
      return {
        message: null,
        moderation: {
          allowed: false,
          reason: 'You are banned from this chat',
        },
      };
    }

    // Validate room rules (slow mode, subscriber-only, emote-only, follower-only)
    const roomRulesValidation = await this.validateRoomRules(
      streamId,
      userId,
      content,
      metadata as any, // Can include isSubscriber, isFollower, followedAtDays
    );
    if (!roomRulesValidation.allowed) {
      this.metricsService.trackMessageBlocked(roomRulesValidation.reason || 'room_rules');
      return {
        message: null,
        moderation: {
          allowed: false,
          reason: roomRulesValidation.reason,
        },
      };
    }

    // Check moderation
    const moderationResult = await this.moderationService.checkMessage(content, streamId);
    if (!moderationResult.allowed) {
      this.metricsService.trackMessageBlocked(moderationResult.reason || 'moderation');
      return {
        message: null,
        moderation: moderationResult,
      };
    }

    // Use filtered content if available
    const finalContent = moderationResult.filteredContent || content;

    // Create the message
    const message = await this.prisma.chatMessage.create({
      data: {
        streamId,
        userId,
        username,
        content: finalContent,
        type,
        metadata: metadata || undefined,
      },
    });

      this.metricsService.trackMessageSent(streamId);

      // Publish message sent event to RabbitMQ
      await this.rabbitMQService.publishMessageSent(streamId, userId, message.id, finalContent);

      span.setAttribute('chat.messageId', message.id);
      span.setAttribute('chat.moderation.allowed', true);

      return {
        message: this.toMessageDto(message),
        moderation: { allowed: true },
      };
    });
  }

  /**
   * Get chat history for a stream
   */
  async getChatHistory(
    streamId: string,
    options: GetChatHistoryDto = {},
  ): Promise<ChatHistoryResponseDto> {
    const { limit = 50, cursor, direction = 'before' } = options;

    const where: any = { streamId };

    if (cursor) {
      const cursorMessage = await this.prisma.chatMessage.findUnique({
        where: { id: cursor },
        select: { createdAt: true },
      });

      if (cursorMessage) {
        where.createdAt =
          direction === 'before'
            ? { lt: cursorMessage.createdAt }
            : { gt: cursorMessage.createdAt };
      }
    }

    const messages = await this.prisma.chatMessage.findMany({
      where,
      orderBy: { createdAt: direction === 'before' ? 'desc' : 'asc' },
      take: limit + 1, // Get one extra to check if there are more
    });

    const hasMore = messages.length > limit;
    const resultMessages = hasMore ? messages.slice(0, limit) : messages;

    // Reverse if we're getting messages before cursor
    if (direction === 'before') {
      resultMessages.reverse();
    }

    return {
      messages: resultMessages.map((m) => this.toMessageDto(m)),
      nextCursor: hasMore ? resultMessages[resultMessages.length - 1]?.id : undefined,
      hasMore,
    };
  }

  /**
   * Delete a message (moderation)
   */
  async deleteMessage(messageId: string, moderatorId: string): Promise<boolean> {
    try {
      // Get message before deleting to get streamId and userId
      const message = await this.prisma.chatMessage.findUnique({
        where: { id: messageId },
      });

      if (!message) {
        return false;
      }

      await this.prisma.chatMessage.delete({
        where: { id: messageId },
      });

      this.logger.log(`Message ${messageId} deleted by moderator ${moderatorId}`);

      // Publish message deleted event
      await this.rabbitMQService.publishMessageDeleted(
        message.streamId,
        message.userId,
        messageId,
        moderatorId,
      );

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if user is banned from a stream's chat
   */
  async isUserBanned(streamId: string, userId: string): Promise<boolean> {
    const ban = await this.prisma.chatBan.findUnique({
      where: {
        streamId_userId: {
          streamId,
          userId,
        },
      },
    });

    if (!ban || !ban.isActive) {
      return false;
    }

    // Check if ban has expired
    if (ban.expiresAt && ban.expiresAt < new Date()) {
      // Deactivate expired ban
      await this.prisma.chatBan.update({
        where: { id: ban.id },
        data: { isActive: false },
      });
      return false;
    }

    return true;
  }

  /**
   * Ban a user from a stream's chat
   */
  async banUser(
    streamId: string,
    userId: string,
    bannedBy: string,
    reason?: string,
    durationMinutes?: number,
  ): Promise<boolean> {
    const expiresAt = durationMinutes
      ? new Date(Date.now() + durationMinutes * 60 * 1000)
      : null;

    await this.prisma.chatBan.upsert({
      where: {
        streamId_userId: {
          streamId,
          userId,
        },
      },
      create: {
        streamId,
        userId,
        bannedBy,
        reason,
        expiresAt,
        isActive: true,
      },
      update: {
        bannedBy,
        reason,
        expiresAt,
        isActive: true,
      },
    });

    this.metricsService.trackUserBanned(streamId);
    this.logger.log(`User ${userId} banned from stream ${streamId} by ${bannedBy}`);

    // Publish user banned event
    await this.rabbitMQService.publishUserBanned(streamId, userId, bannedBy, reason, durationMinutes);

    return true;
  }

  /**
   * Unban a user from a stream's chat
   */
  async unbanUser(streamId: string, userId: string): Promise<boolean> {
    try {
      await this.prisma.chatBan.update({
        where: {
          streamId_userId: {
            streamId,
            userId,
          },
        },
        data: { isActive: false },
      });

      this.metricsService.trackUserUnbanned(streamId);
      this.logger.log(`User ${userId} unbanned from stream ${streamId}`);

      // Publish user unbanned event
      await this.rabbitMQService.publishUserUnbanned(streamId, userId);

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get or create room settings
   */
  async getRoomSettings(streamId: string) {
    let settings = await this.prisma.chatRoomSettings.findUnique({
      where: { streamId },
    });

    if (!settings) {
      settings = await this.prisma.chatRoomSettings.create({
        data: { streamId },
      });
    }

    return settings;
  }

  /**
   * Update room settings
   */
  async updateRoomSettings(
    streamId: string,
    settings: Partial<{
      slowModeEnabled: boolean;
      slowModeInterval: number;
      subscriberOnly: boolean;
      emoteOnlyMode: boolean;
      followerOnlyMode: boolean;
      followerMinAge: number;
      maxMessageLength: number;
    }>,
  ) {
    return this.prisma.chatRoomSettings.upsert({
      where: { streamId },
      create: { streamId, ...settings },
      update: settings,
    });
  }

  /**
   * Get message count for a stream
   */
  async getMessageCount(streamId: string): Promise<number> {
    return this.prisma.chatMessage.count({
      where: { streamId },
    });
  }

  /**
   * Convert database message to DTO
   */
  private toMessageDto(message: any): ChatMessageDto {
    return {
      id: message.id,
      streamId: message.streamId,
      userId: message.userId,
      username: message.username,
      content: message.content,
      type: message.type,
      timestamp: message.createdAt,
      metadata: message.metadata || undefined,
    };
  }
}
