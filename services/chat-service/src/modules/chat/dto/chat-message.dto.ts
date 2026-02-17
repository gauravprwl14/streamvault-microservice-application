import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsNumber, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ChatMessageDto {
  @ApiProperty({ description: 'Message ID' })
  id: string;

  @ApiProperty({ description: 'Stream ID' })
  streamId: string;

  @ApiProperty({ description: 'User ID' })
  userId: string;

  @ApiProperty({ description: 'Username' })
  username: string;

  @ApiProperty({ description: 'Message content' })
  content: string;

  @ApiProperty({ description: 'Message type' })
  type: string;

  @ApiProperty({ description: 'Timestamp' })
  timestamp: Date;

  @ApiProperty({ description: 'Optional metadata', required: false })
  metadata?: Record<string, any>;
}

export class GetChatHistoryDto {
  @ApiProperty({
    description: 'Number of messages to retrieve',
    minimum: 1,
    maximum: 100,
    default: 50,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 50;

  @ApiProperty({
    description: 'Cursor for pagination (message ID to start from)',
    required: false,
  })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiProperty({
    description: 'Direction: "before" or "after" the cursor',
    required: false,
    default: 'before',
  })
  @IsOptional()
  @IsString()
  direction?: 'before' | 'after' = 'before';
}

export class ChatHistoryResponseDto {
  @ApiProperty({ type: [ChatMessageDto] })
  messages: ChatMessageDto[];

  @ApiProperty({ description: 'Next cursor for pagination', required: false })
  nextCursor?: string;

  @ApiProperty({ description: 'Whether there are more messages' })
  hasMore: boolean;
}

export class WebSocketMessageDto {
  @ApiProperty({ description: 'Event type' })
  event: string;

  @ApiProperty({ description: 'Message data' })
  data: ChatMessageDto | any;
}

export class UserJoinedDto {
  @ApiProperty({ description: 'User ID' })
  userId: string;

  @ApiProperty({ description: 'Username' })
  username: string;

  @ApiProperty({ description: 'Stream ID' })
  streamId: string;

  @ApiProperty({ description: 'Timestamp' })
  timestamp: Date;
}

export class UserLeftDto {
  @ApiProperty({ description: 'User ID' })
  userId: string;

  @ApiProperty({ description: 'Username' })
  username: string;

  @ApiProperty({ description: 'Stream ID' })
  streamId: string;

  @ApiProperty({ description: 'Timestamp' })
  timestamp: Date;
}

export class TypingIndicatorDto {
  @ApiProperty({ description: 'User ID' })
  userId: string;

  @ApiProperty({ description: 'Username' })
  username: string;

  @ApiProperty({ description: 'Stream ID' })
  streamId: string;
}

export class ErrorDto {
  @ApiProperty({ description: 'Error code' })
  code: string;

  @ApiProperty({ description: 'Error message' })
  message: string;
}
