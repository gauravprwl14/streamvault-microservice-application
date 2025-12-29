import { Injectable, Logger } from '@nestjs/common';
import { StreamService } from '../stream/stream.service';

@Injectable()
export class RtmpService {
  private readonly logger = new Logger(RtmpService.name);

  constructor(private readonly streamService: StreamService) {}

  /**
   * Authenticate RTMP publish request
   * Called when a streamer tries to start publishing
   */
  async authenticatePublish(streamKey: string): Promise<{ allowed: boolean; error?: string }> {
    try {
      // Check if stream exists with this key
      const stream = await this.streamService.findByStreamKey(streamKey);

      if (!stream) {
        return { allowed: false, error: 'Invalid stream key' };
      }

      // Start the stream (update status to LIVE)
      await this.streamService.startStream(streamKey);

      this.logger.log(`Stream publish authenticated: ${stream.id}`);
      return { allowed: true };
    } catch (error) {
      this.logger.error(`Publish authentication failed: ${error.message}`);
      return { allowed: false, error: error.message };
    }
  }

  /**
   * Handle publish done event
   * Called when a streamer stops publishing
   */
  async onPublishDone(streamKey: string): Promise<void> {
    try {
      // End the stream (update status to ENDED)
      await this.streamService.endStream(streamKey);
      this.logger.log(`Stream publish ended: ${streamKey}`);
    } catch (error) {
      this.logger.error(`Publish done error: ${error.message}`);
    }
  }

  /**
   * Authenticate RTMP play request
   * Called when a viewer tries to watch a stream
   */
  async authenticatePlay(streamKey: string): Promise<{ allowed: boolean; error?: string }> {
    try {
      // Check if stream exists and is live
      const stream = await this.streamService.findByStreamKey(streamKey);

      if (!stream) {
        return { allowed: false, error: 'Stream not found' };
      }

      if (stream.status !== 'LIVE') {
        return { allowed: false, error: 'Stream is not live' };
      }

      // Private streams would need additional authentication here
      if (stream.isPrivate) {
        // TODO: Implement private stream authentication
        return { allowed: false, error: 'Private stream - authentication required' };
      }

      this.logger.log(`Stream play authenticated: ${stream.id}`);
      return { allowed: true };
    } catch (error) {
      this.logger.error(`Play authentication failed: ${error.message}`);
      return { allowed: false, error: error.message };
    }
  }

  /**
   * Handle play done event
   * Called when a viewer stops watching
   */
  async onPlayDone(streamKey: string): Promise<void> {
    try {
      this.logger.log(`Stream play ended: ${streamKey}`);
      // Could update analytics here if needed
    } catch (error) {
      this.logger.error(`Play done error: ${error.message}`);
    }
  }
}
