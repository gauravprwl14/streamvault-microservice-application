import { IsString, IsNotEmpty, MaxLength, MinLength, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum MessageType {
  CHAT = 'CHAT',
  EMOTE = 'EMOTE',
}

export class SendMessageDto {
  @ApiProperty({
    description: 'Stream ID to send the message to',
    example: 'stream-123',
  })
  @IsString()
  @IsNotEmpty()
  streamId: string;

  @ApiProperty({
    description: 'Message content',
    example: 'Hello everyone!',
    minLength: 1,
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(500)
  content: string;

  @ApiProperty({
    description: 'Message type',
    enum: MessageType,
    default: MessageType.CHAT,
    required: false,
  })
  @IsOptional()
  @IsEnum(MessageType)
  type?: MessageType = MessageType.CHAT;
}

export class JoinRoomDto {
  @ApiProperty({
    description: 'Stream ID to join',
    example: 'stream-123',
  })
  @IsString()
  @IsNotEmpty()
  streamId: string;
}

export class LeaveRoomDto {
  @ApiProperty({
    description: 'Stream ID to leave',
    example: 'stream-123',
  })
  @IsString()
  @IsNotEmpty()
  streamId: string;
}

export class TypingDto {
  @ApiProperty({
    description: 'Stream ID where user is typing',
    example: 'stream-123',
  })
  @IsString()
  @IsNotEmpty()
  streamId: string;
}
