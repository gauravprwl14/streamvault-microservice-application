import { Injectable, Logger, OnModuleInit, OnModuleDestroy, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { Cluster } from 'ioredis';

interface UserPresence {
  username: string;
  joinedAt: number;
}

@Injectable()
export class PresenceService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PresenceService.name);
  private redis: Redis | Cluster;
  private readonly keyPrefix = 'chat:presence:';
  private readonly userPresenceTTL: number;

  constructor(private readonly configService: ConfigService) {
    this.userPresenceTTL = this.configService.get<number>('redis.ttl.userPresence', 30);
  }

  async onModuleInit() {
    await this.connectToRedis();
  }

  async onModuleDestroy() {
    await this.redis?.quit();
  }

  private async connectToRedis() {
    const clusterEnabled = this.configService.get<boolean>('REDIS_CLUSTER_ENABLED', false);

    if (clusterEnabled) {
      const nodes = [
        {
          host: this.configService.get<string>('REDIS_NODE1_HOST', 'redis-node1'),
          port: this.configService.get<number>('REDIS_NODE1_PORT', 6379),
        },
        {
          host: this.configService.get<string>('REDIS_NODE2_HOST', 'redis-node2'),
          port: this.configService.get<number>('REDIS_NODE2_PORT', 6380),
        },
        {
          host: this.configService.get<string>('REDIS_NODE3_HOST', 'redis-node3'),
          port: this.configService.get<number>('REDIS_NODE3_PORT', 6381),
        },
      ];

      this.redis = new Cluster(nodes, {
        redisOptions: {
          keyPrefix: this.keyPrefix,
        },
        enableReadyCheck: true,
      });

      this.logger.log('Connected to Redis cluster for presence tracking');
    } else {
      this.redis = new Redis({
        host: this.configService.get<string>('REDIS_HOST', 'redis-node1'),
        port: this.configService.get<number>('REDIS_PORT', 6379),
        keyPrefix: this.keyPrefix,
      });

      this.logger.log('Connected to Redis for presence tracking');
    }

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });
  }

  /**
   * Add a user to a stream's presence list
   */
  async addUser(streamId: string, userId: string, username: string): Promise<void> {
    const roomKey = `room:${streamId}`;
    const userKey = `user:${userId}`;

    const presence: UserPresence = {
      username,
      joinedAt: Date.now(),
    };

    // Add user to room set
    await this.redis.sadd(roomKey, userId);

    // Store user presence data with TTL
    await this.redis.setex(userKey, this.userPresenceTTL, JSON.stringify(presence));

    // Track which rooms the user is in
    await this.redis.sadd(`user_rooms:${userId}`, streamId);

    this.logger.debug(`User ${username} (${userId}) added to presence for stream ${streamId}`);
  }

  /**
   * Remove a user from a stream's presence list
   */
  async removeUser(streamId: string, userId: string): Promise<void> {
    const roomKey = `room:${streamId}`;

    // Remove user from room set
    await this.redis.srem(roomKey, userId);

    // Remove room from user's room list
    await this.redis.srem(`user_rooms:${userId}`, streamId);

    // Check if user is still in any rooms
    const roomCount = await this.redis.scard(`user_rooms:${userId}`);
    if (roomCount === 0) {
      // Remove user presence data if not in any rooms
      await this.redis.del(`user:${userId}`);
      await this.redis.del(`user_rooms:${userId}`);
    }

    this.logger.debug(`User ${userId} removed from presence for stream ${streamId}`);
  }

  /**
   * Get the number of users in a stream
   */
  async getRoomUserCount(streamId: string): Promise<number> {
    const roomKey = `room:${streamId}`;
    return this.redis.scard(roomKey);
  }

  /**
   * Get all users in a stream
   */
  async getRoomUsers(streamId: string): Promise<string[]> {
    const roomKey = `room:${streamId}`;
    return this.redis.smembers(roomKey);
  }

  /**
   * Get detailed user presence info for a stream
   */
  async getRoomUsersWithDetails(streamId: string): Promise<Array<{ userId: string } & UserPresence>> {
    const userIds = await this.getRoomUsers(streamId);
    const users: Array<{ userId: string } & UserPresence> = [];

    for (const userId of userIds) {
      const presenceData = await this.redis.get(`user:${userId}`);
      if (presenceData) {
        const presence = JSON.parse(presenceData) as UserPresence;
        users.push({ userId, ...presence });
      }
    }

    return users;
  }

  /**
   * Check if a user is present in a stream
   */
  async isUserInRoom(streamId: string, userId: string): Promise<boolean> {
    const roomKey = `room:${streamId}`;
    const result = await this.redis.sismember(roomKey, userId);
    return result === 1;
  }

  /**
   * Get all rooms a user is in
   */
  async getUserRooms(userId: string): Promise<string[]> {
    return this.redis.smembers(`user_rooms:${userId}`);
  }

  /**
   * Refresh user presence TTL (heartbeat)
   */
  async refreshUserPresence(userId: string): Promise<void> {
    const userKey = `user:${userId}`;
    const exists = await this.redis.exists(userKey);

    if (exists) {
      await this.redis.expire(userKey, this.userPresenceTTL);
    }
  }

  /**
   * Clean up stale presence data for a stream
   */
  async cleanupStalePresence(streamId: string): Promise<number> {
    const userIds = await this.getRoomUsers(streamId);
    let cleaned = 0;

    for (const userId of userIds) {
      const exists = await this.redis.exists(`user:${userId}`);
      if (!exists) {
        await this.redis.srem(`room:${streamId}`, userId);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      this.logger.debug(`Cleaned up ${cleaned} stale presence entries for stream ${streamId}`);
    }

    return cleaned;
  }
}
