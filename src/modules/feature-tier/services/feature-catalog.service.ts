import { Inject, Injectable, Optional } from '@nestjs/common';
import { BusinessError } from '@/common/errors/business-error';
import type {
  AuthFeature,
  AuthFeatureStatus,
  AuthTier,
} from '@/database/schema';
import { AuthRuntimeRegistry } from '@/modules/auth';
import type {
  CreateTierDto,
  PublicPricingCatalogResponse,
  UpdateTierPricingDto,
} from '../dto/feature-tier.dto';
import {
  FEATURE_TIER_REPOSITORY_TOKEN,
  type IFeatureTierRepository,
  type TierWithFeatures,
} from '../interfaces/feature-tier-repository.interface';

const TIER_CODE_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;

@Injectable()
export class FeatureCatalogService {
  constructor(
    @Inject(FEATURE_TIER_REPOSITORY_TOKEN)
    private readonly repo: IFeatureTierRepository,
    @Optional()
    private readonly authRuntimeRegistry?: AuthRuntimeRegistry,
  ) {}

  async listFeatures(): Promise<AuthFeature[]> {
    return this.repo.listFeatures();
  }

  async updateFeatureStatus(
    featureIdOrCode: string,
    status: AuthFeatureStatus,
  ): Promise<{ feature: AuthFeature; catalogVersion: number }> {
    const existing = await this.repo.findFeatureByIdOrCode(featureIdOrCode);
    if (!existing) {
      throw BusinessError.notFound('Feature', featureIdOrCode);
    }

    const updated = await this.repo.updateFeatureStatus(existing.id, status);
    if (!updated) {
      throw BusinessError.notFound('Feature', featureIdOrCode);
    }

    const catalogVersion =
      (await this.authRuntimeRegistry?.invalidateCatalog()) ?? 0;

    return { feature: updated, catalogVersion };
  }

  async listTiers(): Promise<TierWithFeatures[]> {
    return this.repo.listTiersWithFeatures();
  }

  async getTierById(tierId: string): Promise<AuthTier> {
    const tier = await this.repo.findTierById(tierId);
    if (!tier) {
      throw BusinessError.notFound('Tier', tierId);
    }
    return tier;
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === '23505'
    );
  }

  async createTier(
    dto: CreateTierDto,
  ): Promise<{ tier: TierWithFeatures; catalogVersion: number }> {
    const code = dto.code.trim();
    if (!TIER_CODE_PATTERN.test(code)) {
      throw BusinessError.badRequest(
        'Kode tier harus diawali huruf kecil dan hanya berisi huruf kecil, angka, atau garis bawah.',
        'TIER_CODE_INVALID',
        { code },
      );
    }
    const taken = await this.repo.findTierByCode(code);
    if (taken) {
      throw BusinessError.conflict(
        `Kode tier '${code}' sudah dipakai.`,
        'TIER_CODE_TAKEN',
        { code },
      );
    }

    const currentDefault = await this.repo.findDefaultTier();
    const isDefault = dto.isDefault === true || !currentDefault;
    const maxSort = await this.repo.getMaxSortOrder();
    const sortOrder = dto.sortOrder ?? (maxSort === null ? 0 : maxSort + 1);

    let created: AuthTier;
    try {
      created = await this.repo.insertTier({
        id: `tier_${code}`,
        code,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        sortOrder,
        isDefault,
        monthlyPrice: dto.monthlyPrice ?? 0,
        yearlyPrice: dto.yearlyPrice ?? 0,
        currency: dto.currency?.trim().toUpperCase() || 'IDR',
        isPopular: dto.isPopular ?? false,
        isCustomPrice: dto.isCustomPrice ?? false,
        maxOAuthClients: dto.maxOAuthClients ?? null,
        ctaLabel: dto.ctaLabel?.trim() || null,
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw BusinessError.conflict(
          `Kode tier '${code}' sudah dipakai.`,
          'TIER_CODE_TAKEN',
          { code },
        );
      }
      throw error;
    }

    const catalogVersion =
      (await this.authRuntimeRegistry?.invalidateCatalog()) ?? 0;
    return {
      tier: { ...created, featureIds: [], featureCodes: [] },
      catalogVersion,
    };
  }

  async deleteTier(
    tierId: string,
  ): Promise<{ deleted: true; tierId: string; catalogVersion: number }> {
    const existing = await this.repo.findTierById(tierId);
    if (!existing) {
      throw BusinessError.notFound('Tier', tierId);
    }
    if (existing.isDefault) {
      throw BusinessError.conflict(
        `Tier ${existing.name} adalah paket default dan tidak dapat dihapus.`,
        'TIER_IS_DEFAULT',
        { tierId },
      );
    }
    const usage = await this.repo.countTierUsage(tierId);
    if (usage.tenantCount > 0 || usage.billingCount > 0) {
      throw BusinessError.conflict(
        `Tier ${existing.name} masih dipakai dan tidak dapat dihapus.`,
        'TIER_IN_USE',
        { tierId, ...usage },
      );
    }
    await this.repo.deleteTier(tierId);
    const catalogVersion =
      (await this.authRuntimeRegistry?.invalidateCatalog()) ?? 0;
    return { deleted: true, tierId, catalogVersion };
  }

  async updateTierPricing(
    tierId: string,
    dto: UpdateTierPricingDto,
  ): Promise<{ tier: AuthTier; catalogVersion: number }> {
    const existing = await this.repo.findTierById(tierId);
    if (!existing) {
      throw BusinessError.notFound('Tier', tierId);
    }

    if (dto.isDefault === false && existing.isDefault) {
      throw BusinessError.conflict(
        `Tier ${existing.name} adalah satu-satunya paket default.`,
        'TIER_DEFAULT_REQUIRED',
        { tierId },
      );
    }

    const updated = await this.repo.updateTierPricing(tierId, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.description !== undefined
        ? { description: dto.description?.trim() || null }
        : {}),
      ...(dto.monthlyPrice !== undefined
        ? { monthlyPrice: dto.monthlyPrice }
        : {}),
      ...(dto.yearlyPrice !== undefined
        ? { yearlyPrice: dto.yearlyPrice }
        : {}),
      ...(dto.currency !== undefined
        ? { currency: dto.currency.trim().toUpperCase() || 'IDR' }
        : {}),
      ...(dto.isPopular !== undefined ? { isPopular: dto.isPopular } : {}),
      ...(dto.isCustomPrice !== undefined
        ? { isCustomPrice: dto.isCustomPrice }
        : {}),
      ...(dto.maxOAuthClients !== undefined
        ? { maxOAuthClients: dto.maxOAuthClients }
        : {}),
      ...(dto.ctaLabel !== undefined
        ? { ctaLabel: dto.ctaLabel?.trim() || null }
        : {}),
      ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
    });

    if (!updated) {
      throw BusinessError.notFound('Tier', tierId);
    }

    const catalogVersion =
      (await this.authRuntimeRegistry?.invalidateCatalog()) ?? 0;

    return { tier: updated, catalogVersion };
  }

  async getPublicPricingCatalog(): Promise<PublicPricingCatalogResponse> {
    const [tiers, features] = await Promise.all([
      this.repo.listTiersWithFeatures(),
      this.repo.listFeatures(),
    ]);

    const visibleFeatures = features
      .filter((feature) => feature.status !== 'disabled')
      .map((feature) => ({
        code: feature.code,
        name: feature.name,
        description: feature.description,
        category: feature.category,
        status: feature.status,
      }));

    const visibleCodeSet = new Set(visibleFeatures.map((f) => f.code));

    return {
      tiers: [...tiers]
        .sort(
          (a, b) =>
            a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
        )
        .map((tier) => ({
          code: tier.code,
          tierId: tier.id,
          name: tier.name,
          description: tier.description,
          sortOrder: tier.sortOrder,
          isDefault: tier.isDefault,
          monthlyPrice: tier.monthlyPrice,
          yearlyPrice: tier.yearlyPrice,
          currency: tier.currency,
          isPopular: tier.isPopular,
          isCustomPrice: tier.isCustomPrice,
          maxOAuthClients: tier.maxOAuthClients,
          ctaLabel: tier.ctaLabel,
          featureCodes: tier.featureCodes.filter((code) =>
            visibleCodeSet.has(code),
          ),
        })),
      features: visibleFeatures,
    };
  }

  async updateTierFeatures(
    tierId: string,
    featureIdsOrCodes: string[],
  ): Promise<{ tierId: string; featureIds: string[]; catalogVersion: number }> {
    const tier = await this.repo.findTierById(tierId);
    if (!tier) {
      throw BusinessError.notFound('Tier', tierId);
    }

    const allFeatures = await this.repo.listFeatures();
    const byId = new Map(allFeatures.map((f) => [f.id, f]));
    const byCode = new Map(allFeatures.map((f) => [f.code, f]));

    const resolvedIds = new Set<string>();
    for (const item of featureIdsOrCodes) {
      const found = byId.get(item) ?? byCode.get(item);
      if (!found) {
        throw BusinessError.badRequest(
          `Feature '${item}' tidak ditemukan di katalog.`,
          'FEATURE_NOT_FOUND',
          { feature: item },
        );
      }
      resolvedIds.add(found.id);
    }

    const featureIds = Array.from(resolvedIds);
    await this.repo.replaceTierFeatures(tierId, featureIds);

    const catalogVersion =
      (await this.authRuntimeRegistry?.invalidateCatalog()) ?? 0;

    return { tierId, featureIds, catalogVersion };
  }
}
