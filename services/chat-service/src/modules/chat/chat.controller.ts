import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard, CurrentUser, CurrentUserData, Roles, RolesGuard, UserRole } from '@streamvault/common';
import { ChatService } from './chat.service';
import {
  ChatHistoryResponseDto,
  GetChatHistoryDto,
} from './dto/chat-message.dto';

@ApiTags('chat')
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('streams/:streamId/history')
  @ApiOperation({ summary: 'Get chat history for a stream' })
  @ApiParam({ name: 'streamId', description: 'Stream ID' })
  @ApiResponse({
    status: 200,
    description: 'Chat history retrieved successfully',
    type: ChatHistoryResponseDto,
  })
  async getChatHistory(
    @Param('streamId') streamId: string,
    @Query() query: GetChatHistoryDto,
  ): Promise<ChatHistoryResponseDto> {
    return this.chatService.getChatHistory(streamId, query);
  }

  @Get('streams/:streamId/settings')
  @ApiOperation({ summary: 'Get chat room settings' })
  @ApiParam({ name: 'streamId', description: 'Stream ID' })
  @ApiResponse({ status: 200, description: 'Room settings retrieved' })
  async getRoomSettings(@Param('streamId') streamId: string) {
    return this.chatService.getRoomSettings(streamId);
  }

  @Post('streams/:streamId/settings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.MODERATOR, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update chat room settings' })
  @ApiParam({ name: 'streamId', description: 'Stream ID' })
  @ApiResponse({ status: 200, description: 'Room settings updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - requires moderator or admin role' })
  async updateRoomSettings(
    @Param('streamId') streamId: string,
    @CurrentUser() user: CurrentUserData,
    @Body()
    settings: {
      slowModeEnabled?: boolean;
      slowModeInterval?: number;
      subscriberOnly?: boolean;
      emoteOnlyMode?: boolean;
      followerOnlyMode?: boolean;
      followerMinAge?: number;
      maxMessageLength?: number;
    },
  ) {
    return this.chatService.updateRoomSettings(streamId, settings);
  }

  @Delete('messages/:messageId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.MODERATOR, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a chat message (moderation)' })
  @ApiParam({ name: 'messageId', description: 'Message ID to delete' })
  @ApiResponse({ status: 204, description: 'Message deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - requires moderator or admin role' })
  @ApiResponse({ status: 404, description: 'Message not found' })
  async deleteMessage(
    @Param('messageId') messageId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    await this.chatService.deleteMessage(messageId, user.id);
  }

  @Post('streams/:streamId/ban')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.MODERATOR, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Ban a user from stream chat' })
  @ApiParam({ name: 'streamId', description: 'Stream ID' })
  @ApiResponse({ status: 200, description: 'User banned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - requires moderator or admin role' })
  async banUser(
    @Param('streamId') streamId: string,
    @CurrentUser() user: CurrentUserData,
    @Body()
    body: {
      userId: string;
      reason?: string;
      durationMinutes?: number;
    },
  ) {
    await this.chatService.banUser(
      streamId,
      body.userId,
      user.id,
      body.reason,
      body.durationMinutes,
    );
    return { success: true };
  }

  @Delete('streams/:streamId/ban/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.MODERATOR, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Unban a user from stream chat' })
  @ApiParam({ name: 'streamId', description: 'Stream ID' })
  @ApiParam({ name: 'userId', description: 'User ID to unban' })
  @ApiResponse({ status: 204, description: 'User unbanned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - requires moderator or admin role' })
  async unbanUser(
    @Param('streamId') streamId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    await this.chatService.unbanUser(streamId, userId);
  }

  @Get('streams/:streamId/stats')
  @ApiOperation({ summary: 'Get chat statistics for a stream' })
  @ApiParam({ name: 'streamId', description: 'Stream ID' })
  @ApiResponse({ status: 200, description: 'Chat stats retrieved' })
  async getChatStats(@Param('streamId') streamId: string) {
    const messageCount = await this.chatService.getMessageCount(streamId);
    return {
      streamId,
      messageCount,
    };
  }
}
