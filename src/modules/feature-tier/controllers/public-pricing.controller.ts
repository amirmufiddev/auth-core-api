import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { FeatureCatalogService } from '../services/feature-catalog.service';

@ApiTags('Public / Pricing')
@Controller({ path: 'api/public/pricing-plans', version: VERSION_NEUTRAL })
export class PublicPricingController {
  constructor(private readonly catalogService: FeatureCatalogService) {}

  @Get()
  @AllowAnonymous()
  @ApiOperation({
    summary:
      'Katalog paket harga dan matriks perbandingan fitur IAM publik (tanpa UUID internal)',
  })
  async getPublicPricingPlans() {
    return this.catalogService.getPublicPricingCatalog();
  }
}
