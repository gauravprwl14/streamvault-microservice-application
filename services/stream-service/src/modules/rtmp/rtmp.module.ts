import { Module } from '@nestjs/common';
import { RtmpController } from './rtmp.controller';
import { RtmpService } from './rtmp.service';
import { StreamModule } from '../stream/stream.module';

@Module({
  imports: [StreamModule],
  controllers: [RtmpController],
  providers: [RtmpService],
})
export class RtmpModule {}
