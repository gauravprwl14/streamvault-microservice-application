import { Controller, Post, Body, Logger, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '@streamvault/common';
import { RtmpService } from './rtmp.service';

/**
 * RTMP Callback Controller
 *
 * Nginx-RTMP calls these endpoints to authenticate streams:
 * - on_publish: Called when a streamer starts publishing
 * - on_publish_done: Called when a streamer stops publishing
 * - on_play: Called when a viewer starts watching
 * - on_play_done: Called when a viewer stops watching
 */
@ApiTags('RTMP Callbacks')
@Controller('rtmp')
@Public()
export class RtmpController {
  private readonly logger = new Logger(RtmpController.name);

  constructor(private readonly rtmpService: RtmpService) {}

  @Post('auth/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'RTMP publish authentication callback' })
  async onPublish(@Body() body: any) {
    this.logger.log(`RTMP Publish Request: ${JSON.stringify(body)}`);

    const { name: streamKey } = body;

    if (!streamKey) {
      this.logger.warn('RTMP Publish rejected: No stream key provided');
      return { allowed: false, error: 'No stream key provided' };
    }

    try {
      const result = await this.rtmpService.authenticatePublish(streamKey);
      this.logger.log(`RTMP Publish ${result.allowed ? 'allowed' : 'rejected'} for key: ${streamKey}`);
      return result;
    } catch (error) {
      this.logger.error(`RTMP Publish error: ${error.message}`, error.stack);
      return { allowed: false, error: error.message };
    }
  }

  @Post('auth/publish_done')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'RTMP publish done callback' })
  async onPublishDone(@Body() body: any) {
    this.logger.log(`RTMP Publish Done: ${JSON.stringify(body)}`);

    const { name: streamKey } = body;

    if (!streamKey) {
      return { success: false };
    }

    try {
      await this.rtmpService.onPublishDone(streamKey);
      return { success: true };
    } catch (error) {
      this.logger.error(`RTMP Publish Done error: ${error.message}`, error.stack);
      return { success: false, error: error.message };
    }
  }

  @Post('auth/play')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'RTMP play authentication callback' })
  async onPlay(@Body() body: any) {
    this.logger.log(`RTMP Play Request: ${JSON.stringify(body)}`);

    const { name: streamKey } = body;

    if (!streamKey) {
      return { allowed: false, error: 'No stream key provided' };
    }

    try {
      const result = await this.rtmpService.authenticatePlay(streamKey);
      return result;
    } catch (error) {
      this.logger.error(`RTMP Play error: ${error.message}`, error.stack);
      return { allowed: false, error: error.message };
    }
  }

  @Post('auth/play_done')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'RTMP play done callback' })
  async onPlayDone(@Body() body: any) {
    this.logger.log(`RTMP Play Done: ${JSON.stringify(body)}`);

    const { name: streamKey } = body;

    if (!streamKey) {
      return { success: false };
    }

    try {
      await this.rtmpService.onPlayDone(streamKey);
      return { success: true };
    } catch (error) {
      this.logger.error(`RTMP Play Done error: ${error.message}`, error.stack);
      return { success: false, error: error.message };
    }
  }
}
