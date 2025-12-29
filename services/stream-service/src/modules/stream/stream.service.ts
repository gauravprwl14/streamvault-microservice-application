import { Injectable, NotFoundException, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateStreamDto } from './dto/create-stream.dto';
import { UpdateStreamDto } from './dto/update-stream.dto';
import { StreamStatus } from '@prisma/client';
import { randomBytes } from 'crypto';

@Injectable()
export class StreamService {
  private readonly logger = new Logger(StreamService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new stream
   */
  async create(createStreamDto: CreateStreamDto) {
    const streamKey = this.generateStreamKey();
    const rtmpUrl = `rtmp://localhost:1935/live/${streamKey}`;
    const hlsUrl = `http://localhost:8080/hls/${streamKey}.m3u8`;

    const stream = await this.prisma.stream.create({
      data: {
        ...createStreamDto,
        streamKey,
        rtmpUrl,
        hlsUrl,
        status: StreamStatus.IDLE,
      },
    });

    this.logger.log(`Stream created: ${stream.id} by user ${stream.userId}`);
    return stream;
  }

  /**
   * Find all streams with optional filters
   */
  async findAll(filters?: {
    userId?: string;
    tenantId?: string;
    status?: StreamStatus;
    limit?: number;
    offset?: number;
  }) {
    const { userId, tenantId, status, limit = 50, offset = 0 } = filters || {};

    const where: any = {};
    if (userId) where.userId = userId;
    if (tenantId) where.tenantId = tenantId;
    if (status) where.status = status;

    const [streams, total] = await Promise.all([
      this.prisma.stream.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.stream.count({ where }),
    ]);

    return {
      streams,
      total,
      limit,
      offset,
    };
  }

  /**
   * Find one stream by ID
   */
  async findOne(id: string) {
    const stream = await this.prisma.stream.findUnique({
      where: { id },
      include: {
        viewers: {
          where: { leftAt: null },
          select: { userId: true, joinedAt: true },
        },
      },
    });

    if (!stream) {
      throw new NotFoundException(`Stream with ID ${id} not found`);
    }

    return stream;
  }

  /**
   * Find stream by stream key
   */
  async findByStreamKey(streamKey: string) {
    const stream = await this.prisma.stream.findUnique({
      where: { streamKey },
    });

    if (!stream) {
      throw new NotFoundException(`Stream with key ${streamKey} not found`);
    }

    return stream;
  }

  /**
   * Update a stream
   */
  async update(id: string, updateStreamDto: UpdateStreamDto) {
    const stream = await this.findOne(id);

    const updated = await this.prisma.stream.update({
      where: { id },
      data: updateStreamDto,
    });

    this.logger.log(`Stream updated: ${id}`);
    return updated;
  }

  /**
   * Delete a stream
   */
  async remove(id: string) {
    const stream = await this.findOne(id);

    await this.prisma.stream.delete({
      where: { id },
    });

    this.logger.log(`Stream deleted: ${id}`);
    return { message: 'Stream deleted successfully' };
  }

  /**
   * Start a stream (called when RTMP connection begins)
   */
  async startStream(streamKey: string) {
    const stream = await this.findByStreamKey(streamKey);

    if (stream.status === StreamStatus.LIVE) {
      throw new BadRequestException('Stream is already live');
    }

    const updated = await this.prisma.stream.update({
      where: { id: stream.id },
      data: {
        status: StreamStatus.LIVE,
        startedAt: new Date(),
      },
    });

    this.logger.log(`Stream started: ${stream.id} (${streamKey})`);
    return updated;
  }

  /**
   * End a stream (called when RTMP connection ends)
   */
  async endStream(streamKey: string) {
    const stream = await this.findByStreamKey(streamKey);

    if (stream.status !== StreamStatus.LIVE) {
      throw new BadRequestException('Stream is not live');
    }

    const duration = stream.startedAt
      ? Math.floor((new Date().getTime() - stream.startedAt.getTime()) / 1000)
      : 0;

    const updated = await this.prisma.stream.update({
      where: { id: stream.id },
      data: {
        status: StreamStatus.ENDED,
        endedAt: new Date(),
        duration,
      },
    });

    // End all active viewers
    await this.prisma.streamViewer.updateMany({
      where: {
        streamId: stream.id,
        leftAt: null,
      },
      data: {
        leftAt: new Date(),
      },
    });

    this.logger.log(`Stream ended: ${stream.id} (${streamKey}), duration: ${duration}s`);
    return updated;
  }

  /**
   * Increment viewer count
   */
  async incrementViewers(streamId: string, userId?: string) {
    const stream = await this.prisma.stream.update({
      where: { id: streamId },
      data: {
        viewerCount: { increment: 1 },
        totalViews: { increment: 1 },
        peakViewers: {
          set: await this.prisma.stream
            .findUnique({ where: { id: streamId } })
            .then((s) => Math.max((s?.peakViewers || 0), (s?.viewerCount || 0) + 1)),
        },
      },
    });

    // Create viewer record if userId provided
    if (userId) {
      await this.prisma.streamViewer.create({
        data: {
          streamId,
          userId,
          tenantId: stream.tenantId,
        },
      });
    }

    return stream;
  }

  /**
   * Decrement viewer count
   */
  async decrementViewers(streamId: string, userId?: string) {
    const stream = await this.prisma.stream.update({
      where: { id: streamId },
      data: {
        viewerCount: { decrement: 1 },
      },
    });

    // Update viewer record if userId provided
    if (userId) {
      const viewer = await this.prisma.streamViewer.findFirst({
        where: {
          streamId,
          userId,
          leftAt: null,
        },
        orderBy: { joinedAt: 'desc' },
      });

      if (viewer) {
        const duration = Math.floor((new Date().getTime() - viewer.joinedAt.getTime()) / 1000);
        await this.prisma.streamViewer.update({
          where: { id: viewer.id },
          data: {
            leftAt: new Date(),
            duration,
          },
        });
      }
    }

    return stream;
  }

  /**
   * Generate a unique stream key
   */
  private generateStreamKey(): string {
    return randomBytes(32).toString('hex');
  }
}
