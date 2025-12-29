import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { JwtAuthGuard } from '@streamvault/common';
import { VodService } from './vod.service';
import { diskStorage } from 'multer';
import { extname } from 'path';

@ApiTags('VOD (Video on Demand)')
@Controller('vod')
export class VodController {
  constructor(private readonly vodService: VodService) {}

  @Post('upload')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload video file for VOD' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('video', {
      storage: diskStorage({
        destination: './storage/videos',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${extname(file.originalname)}`);
        },
      }),
      limits: {
        fileSize: 5 * 1024 * 1024 * 1024, // 5GB max
      },
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(mp4|mkv|avi|mov|webm|flv)$/)) {
          return cb(new BadRequestException('Only video files are allowed!'), false);
        }
        cb(null, true);
      },
    })
  )
  async uploadVideo(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { title: string; description?: string; userId: string; tenantId: string }
  ) {
    if (!file) {
      throw new BadRequestException('No video file uploaded');
    }

    return this.vodService.createVodStream({
      title: body.title,
      description: body.description,
      userId: body.userId,
      tenantId: body.tenantId,
      filename: file.filename,
      filepath: file.path,
      size: file.size,
    });
  }

  @Post('create-from-file')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create VOD stream from existing file' })
  async createFromFile(
    @Body()
    body: {
      title: string;
      description?: string;
      userId: string;
      tenantId: string;
      filename: string;
    }
  ) {
    return this.vodService.createVodStreamFromFile(body);
  }

  @Get('list')
  @ApiOperation({ summary: 'List all VOD content' })
  async listVod() {
    return this.vodService.listVodStreams();
  }
}
