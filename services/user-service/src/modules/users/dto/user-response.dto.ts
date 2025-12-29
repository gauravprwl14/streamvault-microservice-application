import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class UserResponseDto {
  @ApiProperty({
    description: 'User ID',
    example: 'clx1234567890',
  })
  @Expose()
  id: string;

  @ApiProperty({
    description: 'Email address',
    example: 'john.doe@example.com',
  })
  @Expose()
  email: string;

  @ApiProperty({
    description: 'Username',
    example: 'johndoe',
  })
  @Expose()
  username: string;

  @ApiProperty({
    description: 'User avatar URL',
    example: 'https://example.com/avatars/user123.jpg',
    nullable: true,
  })
  @Expose()
  avatar: string | null;

  @ApiProperty({
    description: 'User role',
    example: 'USER',
    enum: ['USER', 'MODERATOR', 'ADMIN'],
  })
  @Expose()
  role: string;

  @ApiProperty({
    description: 'Tenant ID',
    example: 'tenant_abc123',
  })
  @Expose()
  tenantId: string;

  @ApiProperty({
    description: 'Account active status',
    example: true,
  })
  @Expose()
  isActive: boolean;

  @ApiProperty({
    description: 'Account creation timestamp',
    example: '2024-01-15T10:30:00.000Z',
  })
  @Expose()
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2024-01-20T14:45:00.000Z',
  })
  @Expose()
  updatedAt: Date;

  constructor(partial: Partial<UserResponseDto>) {
    Object.assign(this, partial);
  }
}
