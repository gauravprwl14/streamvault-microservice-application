import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsEnum, IsBoolean, MaxLength, MinLength } from 'class-validator';

export enum QualityPreset {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  ULTRA = 'ULTRA',
}

export class CreateStreamDto {
  @ApiProperty({ description: 'Stream title', example: 'My Gaming Stream' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(100)
  title: string;

  @ApiPropertyOptional({ description: 'Stream description', example: 'Playing Valorant with friends!' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: 'Stream thumbnail URL' })
  @IsString()
  @IsOptional()
  thumbnail?: string;

  @ApiPropertyOptional({ description: 'Stream quality preset', enum: QualityPreset, default: QualityPreset.HIGH })
  @IsEnum(QualityPreset)
  @IsOptional()
  quality?: QualityPreset;

  @ApiPropertyOptional({ description: 'Is stream private?', default: false })
  @IsBoolean()
  @IsOptional()
  isPrivate?: boolean;

  @ApiProperty({ description: 'User ID', example: 'cmjr123abc...' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({ description: 'Tenant ID', example: 'tenant-001' })
  @IsString()
  @IsNotEmpty()
  tenantId: string;
}
