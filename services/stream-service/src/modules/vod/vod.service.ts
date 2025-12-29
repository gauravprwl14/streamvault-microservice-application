import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { randomBytes } from 'crypto';

@Injectable()
export class VodService {
  private readonly logger = new Logger(VodService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createVodStream(data: {
    title: string;
    description?: string;
    userId: string;
    tenantId: string;
    filename: string;
    filepath: string;
    size: number;
  }) {
    const streamKey = this.generateStreamKey();
    const videoUrl = `http://localhost:8080/videos/${data.filename}`;

    const stream = await this.prisma.stream.create({
      data: {
        title: data.title,
        description: data.description,
        userId: data.userId,
        tenantId: data.tenantId,
        streamType: 'VOD',
        streamKey,
        videoUrl,
        status: 'AVAILABLE',
      },
    });

    this.logger.log(`VOD stream created: ${stream.id} - ${data.filename}`);
    return stream;
  }

  async createVodStreamFromFile(data: {
    title: string;
    description?: string;
    userId: string;
    tenantId: string;
    filename: string;
  }) {
    const streamKey = this.generateStreamKey();
    const videoUrl = `http://localhost:8080/videos/${data.filename}`;

    const stream = await this.prisma.stream.create({
      data: {
        title: data.title,
        description: data.description,
        userId: data.userId,
        tenantId: data.tenantId,
        streamType: 'VOD',
        streamKey,
        videoUrl,
        status: 'AVAILABLE',
      },
    });

    this.logger.log(`VOD stream created from file: ${stream.id} - ${data.filename}`);
    return stream;
  }

  async listVodStreams() {
    const streams = await this.prisma.stream.findMany({
      where: {
        streamType: 'VOD',
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      streams,
      total: streams.length,
    };
  }

  private generateStreamKey(): string {
    return randomBytes(32).toString('hex');
  }
}
