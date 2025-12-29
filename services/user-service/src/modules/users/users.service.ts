import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { UpdateUserDto, UserResponseDto } from './dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findById(
    id: string,
    currentUserId: string,
    currentUserTenantId: string,
  ): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Multi-tenancy check
    if (user.tenantId !== currentUserTenantId) {
      throw new ForbiddenException('Access denied');
    }

    return new UserResponseDto(user);
  }

  async findMe(userId: string): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return new UserResponseDto(user);
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
    currentUserId: string,
    currentUserTenantId: string,
  ): Promise<UserResponseDto> {
    // Check if user exists and belongs to same tenant
    const existingUser = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      throw new NotFoundException('User not found');
    }

    // Multi-tenancy check
    if (existingUser.tenantId !== currentUserTenantId) {
      throw new ForbiddenException('Access denied');
    }

    // Users can only update their own profile
    if (id !== currentUserId) {
      throw new ForbiddenException('You can only update your own profile');
    }

    // Check if username is being updated and already exists
    if (updateUserDto.username) {
      const usernameExists = await this.prisma.user.findFirst({
        where: {
          username: updateUserDto.username,
          tenantId: currentUserTenantId,
          id: { not: id },
        },
      });

      if (usernameExists) {
        throw new ConflictException('Username already exists');
      }
    }

    // Update user
    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: updateUserDto,
    });

    this.logger.log(`User updated: ${updatedUser.id} (${updatedUser.email})`);

    return new UserResponseDto(updatedUser);
  }

  async delete(
    id: string,
    currentUserId: string,
    currentUserTenantId: string,
    currentUserRole: string,
  ): Promise<void> {
    // Check if user exists
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Multi-tenancy check
    if (user.tenantId !== currentUserTenantId) {
      throw new ForbiddenException('Access denied');
    }

    // Users can delete their own account or admins can delete any account
    if (id !== currentUserId && currentUserRole !== 'ADMIN') {
      throw new ForbiddenException(
        'You can only delete your own account or you must be an admin',
      );
    }

    // Soft delete - mark as inactive
    await this.prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    // Delete all refresh tokens for this user
    await this.prisma.refreshToken.deleteMany({
      where: { userId: id },
    });

    this.logger.log(`User soft deleted: ${id}`);
  }
}
