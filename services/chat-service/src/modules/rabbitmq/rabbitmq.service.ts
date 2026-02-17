import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqplib from 'amqplib';

export interface ChatEvent {
  type: 'message.sent' | 'message.deleted' | 'user.banned' | 'user.unbanned' | 'user.kicked';
  streamId: string;
  userId: string;
  data: any;
  timestamp: Date;
}

@Injectable()
export class RabbitMQService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMQService.name);
  private connection: any = null;
  private channel: any = null;
  private readonly exchange = 'streamvault.chat.events';
  private isConnected = false;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    await this.disconnect();
  }

  private async connect() {
    try {
      const rabbitMQUrl = this.configService.get<string>('rabbitmq.url');

      if (!rabbitMQUrl) {
        this.logger.warn('RabbitMQ URL not configured, event publishing disabled');
        return;
      }

      this.connection = await amqplib.connect(rabbitMQUrl);
      this.channel = await this.connection.createChannel();

      // Declare topic exchange for chat events
      await this.channel.assertExchange(this.exchange, 'topic', { durable: true });

      this.isConnected = true;
      this.logger.log(`Connected to RabbitMQ at ${rabbitMQUrl}`);

      // Handle connection errors
      this.connection.on('error', (err: Error) => {
        this.logger.error('RabbitMQ connection error:', err);
        this.isConnected = false;
      });

      this.connection.on('close', () => {
        this.logger.warn('RabbitMQ connection closed');
        this.isConnected = false;
        // Auto-reconnect after 5 seconds
        setTimeout(() => this.connect(), 5000);
      });
    } catch (error) {
      this.logger.error('Failed to connect to RabbitMQ:', error);
      this.isConnected = false;
      // Retry connection after 10 seconds
      setTimeout(() => this.connect(), 10000);
    }
  }

  private async disconnect() {
    try {
      if (this.channel) {
        await this.channel.close();
        this.channel = null;
      }
      if (this.connection) {
        await this.connection.close();
        this.connection = null;
      }
      this.isConnected = false;
      this.logger.log('Disconnected from RabbitMQ');
    } catch (error) {
      this.logger.error('Error disconnecting from RabbitMQ:', error);
    }
  }

  /**
   * Publish a chat event to RabbitMQ
   * Routing key format: chat.{streamId}.{eventType}
   * Example: chat.stream123.message.sent
   */
  async publishEvent(event: ChatEvent): Promise<void> {
    if (!this.isConnected || !this.channel) {
      this.logger.warn('RabbitMQ not connected, skipping event publish');
      return;
    }

    try {
      const routingKey = `chat.${event.streamId}.${event.type}`;
      const message = JSON.stringify(event);

      const published = this.channel.publish(
        this.exchange,
        routingKey,
        Buffer.from(message),
        {
          persistent: true,
          contentType: 'application/json',
          timestamp: event.timestamp.getTime(),
        },
      );

      if (!published) {
        this.logger.warn(`Failed to publish event: ${routingKey}`);
      }
    } catch (error) {
      this.logger.error('Error publishing event to RabbitMQ:', error);
    }
  }

  /**
   * Publish message sent event
   */
  async publishMessageSent(streamId: string, userId: string, messageId: string, content: string) {
    await this.publishEvent({
      type: 'message.sent',
      streamId,
      userId,
      data: { messageId, content },
      timestamp: new Date(),
    });
  }

  /**
   * Publish message deleted event
   */
  async publishMessageDeleted(
    streamId: string,
    userId: string,
    messageId: string,
    deletedBy: string,
  ) {
    await this.publishEvent({
      type: 'message.deleted',
      streamId,
      userId,
      data: { messageId, deletedBy },
      timestamp: new Date(),
    });
  }

  /**
   * Publish user banned event
   */
  async publishUserBanned(
    streamId: string,
    userId: string,
    bannedBy: string,
    reason?: string,
    durationMinutes?: number,
  ) {
    await this.publishEvent({
      type: 'user.banned',
      streamId,
      userId,
      data: { bannedBy, reason, durationMinutes },
      timestamp: new Date(),
    });
  }

  /**
   * Publish user unbanned event
   */
  async publishUserUnbanned(streamId: string, userId: string) {
    await this.publishEvent({
      type: 'user.unbanned',
      streamId,
      userId,
      data: {},
      timestamp: new Date(),
    });
  }

  /**
   * Publish user kicked event
   */
  async publishUserKicked(streamId: string, userId: string, kickedBy: string, reason?: string) {
    await this.publishEvent({
      type: 'user.kicked',
      streamId,
      userId,
      data: { kickedBy, reason },
      timestamp: new Date(),
    });
  }
}
