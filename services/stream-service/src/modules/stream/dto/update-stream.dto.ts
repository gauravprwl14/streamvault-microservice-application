import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsBoolean, MaxLength, MinLength } from 'class-validator';
import { QualityPreset } from './create-stream.dto';

export class UpdateStreamDto {
  @ApiPropertyOptional({ description: 'Stream title' })
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(100)
  title?: string;

  @ApiPropertyOptional({ description: 'Stream description' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: 'Stream thumbnail URL' })
  @IsString()
  @IsOptional()
  thumbnail?: string;

  @ApiPropertyOptional({ description: 'Stream quality preset', enum: QualityPreset })
  @IsEnum(QualityPreset)
  @IsOptional()
  quality?: QualityPreset;

  @ApiPropertyOptional({ description: 'Is stream private?' })
  @IsBoolean()
  @IsOptional()
  isPrivate?: boolean;
}
