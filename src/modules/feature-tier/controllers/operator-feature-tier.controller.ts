import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Put,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePlatformPermission } from '@/modules/rbac';
import {
  UpdateFeatureStatusDto,
  UpdateTierFeaturesDto,
  UpdateTierPricingDto,
} from '../dto/feature-tier.dto';
import { FeatureCatalogService } from '../services/feature-catalog.service';

@ApiTags('Operator Feature & Tier')
@ApiBearerAuth()
@Controller({ path: 'api/admin', version: VERSION_NEUTRAL })
export class OperatorFeatureTierController {
  constructor(private readonly catalogService: FeatureCatalogService) {}

  @Get('features')
  @RequirePlatformPermission('tier:read')
  @ApiOperation({ summary: 'Daftar seluruh fitur pada katalog Auth Core' })
  async listFeatures() {
    return this.catalogService.listFeatures();
  }

  @Patch('features/:featureId/status')
  @RequirePlatformPermission('tier:update')
  @ApiOperation({
    summary:
      'Ubah status fitur (active/disabled/coming_soon) dan invalidasi catalogVersion secara O(1)',
  })
  async updateFeatureStatus(
    @Param('featureId') featureId: string,
    @Body() body: UpdateFeatureStatusDto,
  ) {
    return this.catalogService.updateFeatureStatus(featureId, body.status);
  }

  @Get('tiers')
  @RequirePlatformPermission('tier:read')
  @ApiOperation({ summary: 'Daftar seluruh tier beserta matriks fiturnya' })
  async listTiers() {
    return this.catalogService.listTiers();
  }

  @Put('tiers/:tierId/features')
  @RequirePlatformPermission('tier:update')
  @ApiOperation({
    summary:
      'Perbarui matriks fitur untuk tier tertentu dan invalidasi catalogVersion secara O(1)',
  })
  async updateTierFeatures(
    @Param('tierId') tierId: string,
    @Body() body: UpdateTierFeaturesDto,
  ) {
    return this.catalogService.updateTierFeatures(tierId, body.features);
  }

  @Patch('tiers/:tierId/pricing')
  @RequirePlatformPermission('tier:update')
  @ApiOperation({
    summary:
      'Perbarui harga bulanan/tahunan, badge populer, kuota OAuth, dan label CTA tier',
  })
  async updateTierPricing(
    @Param('tierId') tierId: string,
    @Body() body: UpdateTierPricingDto,
  ) {
    return this.catalogService.updateTierPricing(tierId, body);
  }
}
