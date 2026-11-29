import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { AuthFeatureStatus } from '@/database/schema';

export class UpdateFeatureStatusDto {
  @ApiProperty({ enum: ['active', 'disabled', 'coming_soon'] })
  @IsIn(['active', 'disabled', 'coming_soon'])
  status!: AuthFeatureStatus;
}

export class UpdateTierFeaturesDto {
  @ApiProperty({
    type: [String],
    description:
      'Daftar feature ID (UUID) atau feature code yang diizinkan pada tier ini',
  })
  @IsArray()
  @IsString({ each: true })
  features!: string[];
}

export class UpdateTenantFeatureConfigDto {
  @ApiProperty({ example: 'socialGoogle' })
  @IsString()
  featureCode!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  enabled!: boolean;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    example: { clientId: 'google-client-id' },
  })
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string' },
    description:
      'Secret fields (e.g. clientSecret). Empty string preserves existing ciphertext.',
  })
  @IsOptional()
  @IsObject()
  secrets?: Record<string, string | null | undefined>;

  @ApiPropertyOptional({
    type: [String],
    description: 'Daftar key secret yang ingin dihapus secara eksplisit',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  clearSecretKeys?: string[];
}

export class CreateTierDto {
  @ApiProperty({ example: 'startup' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{0,31}$/)
  code!: string;

  @ApiProperty({ example: 'Startup' })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({ example: 499000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  monthlyPrice?: number;

  @ApiPropertyOptional({ example: 4790000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  yearlyPrice?: number;

  @ApiPropertyOptional({ example: 'IDR' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(6)
  currency?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isCustomPrice?: boolean;

  @ApiPropertyOptional({ nullable: true, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxOAuthClients?: number | null;

  @ApiPropertyOptional({ nullable: true, example: 'Pilih Business' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  ctaLabel?: string | null;
}

export class UpdateTierPricingDto {
  @ApiPropertyOptional({ example: 'Business' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ example: 499000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  monthlyPrice?: number;

  @ApiPropertyOptional({ example: 4790000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  yearlyPrice?: number;

  @ApiPropertyOptional({ example: 'IDR' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(6)
  currency?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isCustomPrice?: boolean;

  @ApiPropertyOptional({ nullable: true, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxOAuthClients?: number | null;

  @ApiPropertyOptional({ nullable: true, example: 'Pilih Business' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  ctaLabel?: string | null;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export interface PublicPricingTierDto {
  code: string;
  tierId: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isDefault: boolean;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  isPopular: boolean;
  isCustomPrice: boolean;
  maxOAuthClients: number | null;
  ctaLabel: string | null;
  featureCodes: string[];
}

export interface PublicPricingFeatureDto {
  code: string;
  name: string;
  description: string | null;
  category: string;
  status: AuthFeatureStatus;
}

export interface PublicPricingCatalogResponse {
  tiers: PublicPricingTierDto[];
  features: PublicPricingFeatureDto[];
}
