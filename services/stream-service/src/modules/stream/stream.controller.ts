import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { StreamService } from './stream.service';
import { CreateStreamDto } from './dto/create-stream.dto';
import { UpdateStreamDto } from './dto/update-stream.dto';
import { JwtAuthGuard, Public } from '@streamvault/common';
import { StreamStatus } from '@prisma/client';
import { createSpan } from '@streamvault/telemetry';

@ApiTags('Streams')
@Controller('streams')
export class StreamController {
  constructor(private readonly streamService: StreamService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new stream' })
  create(@Body() createStreamDto: CreateStreamDto) {
    return this.streamService.create(createStreamDto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Get all streams' })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'tenantId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: StreamStatus })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  findAll(
    @Query('userId') userId?: string,
    @Query('tenantId') tenantId?: string,
    @Query('status') status?: StreamStatus,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return createSpan('GET /streams', async (span) => {
      if (userId) span.setAttribute('query.userId', userId);
      if (tenantId) span.setAttribute('query.tenantId', tenantId);
      if (status) span.setAttribute('query.status', status);

      const result = await this.streamService.findAll({
        userId,
        tenantId,
        status,
        limit: limit ? parseInt(limit) : undefined,
        offset: offset ? parseInt(offset) : undefined,
      });

      span.setAttribute('result.count', result.streams.length);
      span.setAttribute('result.total', result.total);
      return result;
    });
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Get stream by ID' })
  findOne(@Param('id') id: string) {
    return createSpan('GET /streams/:id', async (span) => {
      span.setAttribute('stream.id', id);
      const result = await this.streamService.findOne(id);
      span.setAttribute('stream.key', result.streamKey);
      span.setAttribute('stream.status', result.status);
      return result;
    });
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update stream' })
  update(@Param('id') id: string, @Body() updateStreamDto: UpdateStreamDto) {
    return this.streamService.update(id, updateStreamDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete stream' })
  remove(@Param('id') id: string) {
    return this.streamService.remove(id);
  }

  @Post(':id/start')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Start stream (for testing)' })
  async start(@Param('id') id: string) {
    const stream = await this.streamService.findOne(id);
    return this.streamService.startStream(stream.streamKey);
  }

  @Post(':id/end')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'End stream (for testing)' })
  async end(@Param('id') id: string) {
    const stream = await this.streamService.findOne(id);
    return this.streamService.endStream(stream.streamKey);
  }

  @Post(':id/viewers/join')
  @Public()
  @ApiOperation({ summary: 'Join stream (increment viewer count)' })
  async joinStream(@Param('id') id: string, @Query('userId') userId?: string) {
    return createSpan('POST /streams/:id/viewers/join', async (span) => {
      span.setAttribute('stream.id', id);
      if (userId) span.setAttribute('user.id', userId);
      const result = await this.streamService.incrementViewers(id, userId);
      span.setAttribute('stream.viewerCount', result.viewerCount);
      return result;
    });
  }

  @Post(':id/viewers/leave')
  @Public()
  @ApiOperation({ summary: 'Leave stream (decrement viewer count)' })
  async leaveStream(@Param('id') id: string, @Query('userId') userId?: string) {
    return createSpan('POST /streams/:id/viewers/leave', async (span) => {
      span.setAttribute('stream.id', id);
      if (userId) span.setAttribute('user.id', userId);
      const result = await this.streamService.decrementViewers(id, userId);
      span.setAttribute('stream.viewerCount', result.viewerCount);
      return result;
    });
  }
}
