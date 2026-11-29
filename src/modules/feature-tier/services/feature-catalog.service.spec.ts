import { describe, expect, it, mock } from 'bun:test';
import { BusinessError } from '@/common/errors/business-error';
import type { AuthFeature, AuthTier } from '@/database/schema';
import type {
  IFeatureTierRepository,
  TierWithFeatures,
} from '../interfaces/feature-tier-repository.interface';
import { FeatureCatalogService } from './feature-catalog.service';

function makeTier(overrides: Partial<AuthTier> = {}): AuthTier {
  return {
    id: 'tier_business',
    code: 'business',
    name: 'Business',
    description: 'Business tier',
    sortOrder: 3,
    isDefault: false,
    monthlyPrice: 499000,
    yearlyPrice: 4790000,
    currency: 'IDR',
    isPopular: true,
    isCustomPrice: false,
    maxOAuthClients: null,
    ctaLabel: 'Pilih Business',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeFeature(overrides: Partial<AuthFeature> = {}): AuthFeature {
  return {
    id: 'feat-uuid-1',
    code: 'emailAndPassword',
    name: 'Email & Password',
    description: 'Core email password auth',
    category: 'core',
    packageName: 'better-auth',
    status: 'active',
    dependencies: [],
    availableSetting: [],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeRepo(
  overrides: Partial<IFeatureTierRepository> = {},
): IFeatureTierRepository {
  const tierBusiness = makeTier();
  const tierFree = makeTier({
    id: 'tier_free',
    code: 'free',
    name: 'Free',
    sortOrder: 1,
    isDefault: true,
    monthlyPrice: 0,
    yearlyPrice: 0,
    isPopular: false,
    maxOAuthClients: 1,
    ctaLabel: 'Mulai Gratis',
  });

  const tiersWithFeatures: TierWithFeatures[] = [
    {
      ...tierBusiness,
      featureIds: ['feat-uuid-1'],
      featureCodes: ['emailAndPassword', 'disabledFeat'],
    },
    {
      ...tierFree,
      featureIds: ['feat-uuid-1'],
      featureCodes: ['emailAndPassword'],
    },
  ];

  const features: AuthFeature[] = [
    makeFeature(),
    makeFeature({
      id: 'feat-uuid-2',
      code: 'sso',
      name: 'Enterprise SSO',
      category: 'enterprise',
      status: 'coming_soon',
    }),
    makeFeature({
      id: 'feat-uuid-3',
      code: 'disabledFeat',
      name: 'Disabled Feature',
      category: 'utility',
      status: 'disabled',
    }),
  ];

  return {
    listFeatures: mock(() => Promise.resolve(features)),
    findFeatureByIdOrCode: mock(() => Promise.resolve(null)),
    updateFeatureStatus: mock(() => Promise.resolve(null)),
    listTiersWithFeatures: mock(() => Promise.resolve(tiersWithFeatures)),
    findTierById: mock((id: string) =>
      Promise.resolve(
        id === 'tier_business'
          ? tierBusiness
          : id === 'tier_free'
            ? tierFree
            : null,
      ),
    ),
    updateTierPricing: mock((tierId: string, input) =>
      Promise.resolve(
        makeTier({
          id: tierId,
          ...input,
        }),
      ),
    ),
    getTierFeatureIds: mock(() => Promise.resolve([])),
    replaceTierFeatures: mock(() => Promise.resolve()),
    listPlatformFeatureConfigs: mock(() => Promise.resolve([])),
    listTenantFeatureConfigs: mock(() => Promise.resolve([])),
    findTenantFeatureConfig: mock(() => Promise.resolve(null)),
    upsertTenantFeatureConfig: mock(() => Promise.reject(new Error('unused'))),
    bumpTenantConfigVersion: mock(() => Promise.resolve(1)),
    findTierByCode: mock(() => Promise.resolve(null)),
    getMaxSortOrder: mock(() => Promise.resolve(4)),
    findDefaultTier: mock(() => Promise.resolve(tierFree)),
    insertTier: mock((input) =>
      Promise.resolve(
        makeTier({
          ...input,
          createdAt: new Date('2026-01-02T00:00:00Z'),
          updatedAt: new Date('2026-01-02T00:00:00Z'),
        }),
      ),
    ),
    deleteTier: mock(() => Promise.resolve(true)),
    countTierUsage: mock(() =>
      Promise.resolve({ tenantCount: 0, billingCount: 0 }),
    ),
    ...overrides,
  };
}

describe('FeatureCatalogService (Pricing Catalog & Updates)', () => {
  it('should update tier pricing, normalize currency, and invalidate catalog', async () => {
    const repo = makeRepo();
    const invalidateCatalog = mock(() => Promise.resolve(7));
    const service = new FeatureCatalogService(repo, {
      invalidateCatalog,
    } as any);

    const result = await service.updateTierPricing('tier_business', {
      monthlyPrice: 550000,
      yearlyPrice: 5280000,
      currency: 'idr',
      isPopular: true,
      ctaLabel: 'Pilih Business Pro',
    });

    expect(repo.updateTierPricing).toHaveBeenCalledWith('tier_business', {
      monthlyPrice: 550000,
      yearlyPrice: 5280000,
      currency: 'IDR',
      isPopular: true,
      ctaLabel: 'Pilih Business Pro',
    });
    expect(invalidateCatalog).toHaveBeenCalledTimes(1);
    expect(result.catalogVersion).toBe(7);
    expect(result.tier.monthlyPrice).toBe(550000);
  });

  it('should throw 404 when updating pricing for an unknown tier', async () => {
    const repo = makeRepo();
    const service = new FeatureCatalogService(repo);

    await expect(
      service.updateTierPricing('tier_missing', { monthlyPrice: 1000 }),
    ).rejects.toThrow(BusinessError);
  });

  it('should build public pricing catalog sorted by sortOrder, filtering disabled features without exposing UUIDs', async () => {
    const repo = makeRepo();
    const service = new FeatureCatalogService(repo);

    const catalog = await service.getPublicPricingCatalog();

    expect(catalog.tiers.map((t) => t.tierId)).toEqual([
      'tier_free',
      'tier_business',
    ]);
    expect(catalog.features.map((f) => f.code)).toEqual([
      'emailAndPassword',
      'sso',
    ]);
    expect(catalog.tiers[1].featureCodes).toEqual(['emailAndPassword']);
    expect((catalog.features[0] as Record<string, unknown>).id).toBeUndefined();
  });
});

describe('FeatureCatalogService tier catalog CRUD', () => {
  it('creates tier_{code} with an empty feature list and invalidates the catalog', async () => {
    const repo = makeRepo();
    const invalidateCatalog = mock(() => Promise.resolve(3));
    const service = new FeatureCatalogService(repo, { invalidateCatalog } as any);

    const result = await service.createTier({ code: 'startup', name: ' Startup ' });

    expect(repo.insertTier).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'tier_startup',
        code: 'startup',
        name: 'Startup',
        sortOrder: 5,
        isDefault: false,
        monthlyPrice: 0,
        yearlyPrice: 0,
        currency: 'IDR',
        isPopular: false,
        isCustomPrice: false,
        maxOAuthClients: null,
        ctaLabel: null,
        description: null,
      }),
    );
    expect(result.tier.featureIds).toEqual([]);
    expect(result.tier.featureCodes).toEqual([]);
    expect(result.catalogVersion).toBe(3);
  });

  it('forces isDefault when no default tier exists', async () => {
    const repo = makeRepo({
      findDefaultTier: mock(() => Promise.resolve(null)),
      getMaxSortOrder: mock(() => Promise.resolve(null)),
    });
    const service = new FeatureCatalogService(repo);
    await service.createTier({ code: 'solo', name: 'Solo' });
    expect(repo.insertTier).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tier_solo', isDefault: true, sortOrder: 0 }),
    );
  });

  it('rejects an invalid code with TIER_CODE_INVALID', async () => {
    const service = new FeatureCatalogService(makeRepo());
    await expect(service.createTier({ code: 'Startup', name: 'Startup' })).rejects.toMatchObject({
      code: 'TIER_CODE_INVALID',
      httpStatus: 400,
    });
  });

  it('rejects a duplicate code with TIER_CODE_TAKEN', async () => {
    const repo = makeRepo({
      findTierByCode: mock(() => Promise.resolve(makeTier({ code: 'free', id: 'tier_free' }))),
    });
    const service = new FeatureCatalogService(repo);
    await expect(service.createTier({ code: 'free', name: 'Free 2' })).rejects.toMatchObject({
      code: 'TIER_CODE_TAKEN',
      httpStatus: 409,
    });
  });

  it('maps a unique violation from insertTier to TIER_CODE_TAKEN', async () => {
    const repo = makeRepo({
      insertTier: mock(() => Promise.reject({ code: '23505' })),
    });
    const service = new FeatureCatalogService(repo);
    await expect(service.createTier({ code: 'startup', name: 'Startup' })).rejects.toMatchObject({
      code: 'TIER_CODE_TAKEN',
      httpStatus: 409,
    });
  });

  it('rejects clearing the current default with TIER_DEFAULT_REQUIRED', async () => {
    const service = new FeatureCatalogService(makeRepo());
    await expect(
      service.updateTierPricing('tier_free', { isDefault: false }),
    ).rejects.toMatchObject({ code: 'TIER_DEFAULT_REQUIRED', httpStatus: 409 });
  });

  it('passes isDefault true through to the repository', async () => {
    const repo = makeRepo();
    const service = new FeatureCatalogService(repo);
    await service.updateTierPricing('tier_business', { isDefault: true, sortOrder: 1 });
    expect(repo.updateTierPricing).toHaveBeenCalledWith(
      'tier_business',
      expect.objectContaining({ isDefault: true, sortOrder: 1 }),
    );
  });

  it('deletes an unused non-default tier and invalidates the catalog', async () => {
    const repo = makeRepo();
    const invalidateCatalog = mock(() => Promise.resolve(4));
    const service = new FeatureCatalogService(repo, { invalidateCatalog } as any);
    const result = await service.deleteTier('tier_business');
    expect(repo.deleteTier).toHaveBeenCalledWith('tier_business');
    expect(result).toEqual({ deleted: true, tierId: 'tier_business', catalogVersion: 4 });
  });

  it('rejects deleting the default tier with TIER_IS_DEFAULT', async () => {
    const service = new FeatureCatalogService(makeRepo());
    await expect(service.deleteTier('tier_free')).rejects.toMatchObject({
      code: 'TIER_IS_DEFAULT',
      httpStatus: 409,
    });
  });

  it('rejects deleting a tier that still has tenants or billing rows', async () => {
    const repo = makeRepo({
      countTierUsage: mock(() => Promise.resolve({ tenantCount: 0, billingCount: 2 })),
    });
    const service = new FeatureCatalogService(repo);
    await expect(service.deleteTier('tier_business')).rejects.toMatchObject({
      code: 'TIER_IN_USE',
      httpStatus: 409,
      context: { tenantCount: 0, billingCount: 2 },
    });
  });

  it('returns TIER_NOT_FOUND when deleting a missing tier', async () => {
    const service = new FeatureCatalogService(makeRepo());
    await expect(service.deleteTier('tier_missing')).rejects.toMatchObject({
      code: 'TIER_NOT_FOUND',
      httpStatus: 404,
    });
  });
});
