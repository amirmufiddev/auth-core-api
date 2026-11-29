import { Inject, Injectable } from '@nestjs/common';
import { asc, eq, and, ne, sql } from 'drizzle-orm';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DRIZZLE } from '@/database/database.constants';
import * as schema from '@/database/schema';
import type {
  AuthFeature,
  AuthFeatureConfigRow,
  AuthFeatureStatus,
  AuthTier,
  TenantAuthFeatureConfigRow,
} from '@/database/schema';
import type {
  CreateTierRepoInput,
  IFeatureTierRepository,
  TierUsageCounts,
  TierWithFeatures,
  UpdateTierPricingRepoInput,
  UpsertTenantFeatureConfigInput,
} from '../interfaces/feature-tier-repository.interface';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class FeatureTierRepository implements IFeatureTierRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async listFeatures(): Promise<AuthFeature[]> {
    return this.db
      .select()
      .from(schema.authFeatures)
      .orderBy(
        asc(schema.authFeatures.category),
        asc(schema.authFeatures.code),
      );
  }

  async findFeatureByIdOrCode(idOrCode: string): Promise<AuthFeature | null> {
    const condition = UUID_REGEX.test(idOrCode)
      ? eq(schema.authFeatures.id, idOrCode)
      : eq(schema.authFeatures.code, idOrCode);
    const [row] = await this.db
      .select()
      .from(schema.authFeatures)
      .where(condition)
      .limit(1);
    return row ?? null;
  }

  async updateFeatureStatus(
    featureId: string,
    status: AuthFeatureStatus,
  ): Promise<AuthFeature | null> {
    const [updated] = await this.db
      .update(schema.authFeatures)
      .set({ status, updatedAt: new Date() })
      .where(eq(schema.authFeatures.id, featureId))
      .returning();
    return updated ?? null;
  }

  async listTiersWithFeatures(): Promise<TierWithFeatures[]> {
    const tiers = await this.db
      .select()
      .from(schema.authTiers)
      .orderBy(asc(schema.authTiers.sortOrder), asc(schema.authTiers.name));

    const mappings = await this.db
      .select({
        tierId: schema.authTierFeatures.tierId,
        featureId: schema.authTierFeatures.featureId,
        featureCode: schema.authFeatures.code,
      })
      .from(schema.authTierFeatures)
      .innerJoin(
        schema.authFeatures,
        eq(schema.authTierFeatures.featureId, schema.authFeatures.id),
      );

    const byTier = new Map<
      string,
      { featureIds: string[]; featureCodes: string[] }
    >();
    for (const row of mappings) {
      const entry = byTier.get(row.tierId) ?? {
        featureIds: [],
        featureCodes: [],
      };
      entry.featureIds.push(row.featureId);
      entry.featureCodes.push(row.featureCode);
      byTier.set(row.tierId, entry);
    }

    return tiers.map((tier) => {
      const mapped = byTier.get(tier.id);
      return {
        ...tier,
        featureIds: mapped?.featureIds ?? [],
        featureCodes: mapped?.featureCodes ?? [],
      };
    });
  }

  async findTierById(tierId: string): Promise<AuthTier | null> {
    const [row] = await this.db
      .select()
      .from(schema.authTiers)
      .where(eq(schema.authTiers.id, tierId))
      .limit(1);
    return row ?? null;
  }

  async findTierByCode(code: string): Promise<AuthTier | null> {
    const [row] = await this.db
      .select()
      .from(schema.authTiers)
      .where(eq(schema.authTiers.code, code))
      .limit(1);
    return row ?? null;
  }

  async getMaxSortOrder(): Promise<number | null> {
    const [row] = await this.db
      .select({ value: sql<number | null>`max(${schema.authTiers.sortOrder})` })
      .from(schema.authTiers);
    return row?.value ?? null;
  }

  async findDefaultTier(): Promise<AuthTier | null> {
    const [row] = await this.db
      .select()
      .from(schema.authTiers)
      .where(eq(schema.authTiers.isDefault, true))
      .orderBy(asc(schema.authTiers.sortOrder), asc(schema.authTiers.name))
      .limit(1);
    return row ?? null;
  }

  async insertTier(input: CreateTierRepoInput): Promise<AuthTier> {
    return this.db.transaction(async (tx) => {
      if (input.isDefault) {
        await tx
          .update(schema.authTiers)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(ne(schema.authTiers.id, input.id));
      }
      const [created] = await tx
        .insert(schema.authTiers)
        .values(input)
        .returning();
      return created;
    });
  }

  async deleteTier(tierId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(schema.authTiers)
      .where(eq(schema.authTiers.id, tierId))
      .returning({ id: schema.authTiers.id });
    return deleted.length > 0;
  }

  async countTierUsage(tierId: string): Promise<TierUsageCounts> {
    const [tenants] = await this.db
      .select({ value: sql<number>`count(*)::int` })
      .from(schema.tenant)
      .where(eq(schema.tenant.tierId, tierId));
    const [billing] = await this.db
      .select({ value: sql<number>`count(*)::int` })
      .from(schema.tenantBillingRecords)
      .where(eq(schema.tenantBillingRecords.tierId, tierId));
    return {
      tenantCount: Number(tenants?.value ?? 0),
      billingCount: Number(billing?.value ?? 0),
    };
  }

  async updateTierPricing(
    tierId: string,
    input: UpdateTierPricingRepoInput,
  ): Promise<AuthTier | null> {
    return this.db.transaction(async (tx) => {
      if (input.isDefault === true) {
        await tx
          .update(schema.authTiers)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(ne(schema.authTiers.id, tierId));
      }

      const patch: Partial<typeof schema.authTiers.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (input.name !== undefined) patch.name = input.name;
      if (input.description !== undefined)
        patch.description = input.description;
      if (input.monthlyPrice !== undefined)
        patch.monthlyPrice = input.monthlyPrice;
      if (input.yearlyPrice !== undefined)
        patch.yearlyPrice = input.yearlyPrice;
      if (input.currency !== undefined) patch.currency = input.currency;
      if (input.isPopular !== undefined) patch.isPopular = input.isPopular;
      if (input.isCustomPrice !== undefined)
        patch.isCustomPrice = input.isCustomPrice;
      if (input.maxOAuthClients !== undefined)
        patch.maxOAuthClients = input.maxOAuthClients;
      if (input.ctaLabel !== undefined) patch.ctaLabel = input.ctaLabel;
      if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;
      if (input.isDefault !== undefined) patch.isDefault = input.isDefault;

      const [updated] = await tx
        .update(schema.authTiers)
        .set(patch)
        .where(eq(schema.authTiers.id, tierId))
        .returning();

      return updated ?? null;
    });
  }

  async getTierFeatureIds(tierId: string): Promise<string[]> {
    const rows = await this.db
      .select({ featureId: schema.authTierFeatures.featureId })
      .from(schema.authTierFeatures)
      .where(eq(schema.authTierFeatures.tierId, tierId));
    return rows.map((r) => r.featureId);
  }

  async replaceTierFeatures(
    tierId: string,
    featureIds: string[],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(schema.authTierFeatures)
        .where(eq(schema.authTierFeatures.tierId, tierId));

      if (featureIds.length > 0) {
        await tx
          .insert(schema.authTierFeatures)
          .values(featureIds.map((featureId) => ({ tierId, featureId })))
          .onConflictDoNothing();
      }
    });
  }

  async listPlatformFeatureConfigs(): Promise<AuthFeatureConfigRow[]> {
    return this.db.select().from(schema.authFeatureConfig);
  }

  async listTenantFeatureConfigs(
    tenantId: string,
  ): Promise<TenantAuthFeatureConfigRow[]> {
    return this.db
      .select()
      .from(schema.tenantAuthFeatureConfig)
      .where(eq(schema.tenantAuthFeatureConfig.tenantId, tenantId));
  }

  async findTenantFeatureConfig(
    tenantId: string,
    featureId: string,
  ): Promise<TenantAuthFeatureConfigRow | null> {
    const [row] = await this.db
      .select()
      .from(schema.tenantAuthFeatureConfig)
      .where(
        and(
          eq(schema.tenantAuthFeatureConfig.tenantId, tenantId),
          eq(schema.tenantAuthFeatureConfig.featureId, featureId),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async upsertTenantFeatureConfig(
    input: UpsertTenantFeatureConfigInput,
  ): Promise<TenantAuthFeatureConfigRow> {
    const [row] = await this.db
      .insert(schema.tenantAuthFeatureConfig)
      .values({
        tenantId: input.tenantId,
        featureId: input.featureId,
        enabled: input.enabled,
        settings: input.settings,
        secrets: input.secrets,
        updatedBy: input.updatedBy ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          schema.tenantAuthFeatureConfig.tenantId,
          schema.tenantAuthFeatureConfig.featureId,
        ],
        set: {
          enabled: input.enabled,
          settings: input.settings,
          secrets: input.secrets,
          updatedBy: input.updatedBy ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  }

  async bumpTenantConfigVersion(tenantId: string): Promise<number> {
    const [updated] = await this.db
      .update(schema.tenant)
      .set({
        configVersion: sql`${schema.tenant.configVersion} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(schema.tenant.id, tenantId))
      .returning({ configVersion: schema.tenant.configVersion });
    return updated?.configVersion ?? 1;
  }
}
