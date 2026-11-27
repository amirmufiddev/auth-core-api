import { Inject, Injectable, Optional } from '@nestjs/common';
import { BillingRecordResponseDto, BillingService } from '@/modules/billing';
import {
  FeatureCatalogService,
  TenantFeatureConfigService,
  type TenantFeatureConfigView,
} from '@/modules/feature-tier';
import {
  OrganizationRoleTemplateService,
  RbacPermissionService,
} from '@/modules/rbac';
import { TenantResponseDto, TenantService } from '@/modules/tenant';
import type {
  PortalTenantOverviewActivityPointDto,
  PortalTenantOverviewAttentionFeatureDto,
  PortalTenantOverviewFeatureCategoryDto,
  PortalTenantOverviewFeaturesDto,
  PortalTenantOverviewResponse,
} from '../dto/portal-tenant-overview.dto';
import {
  PORTAL_TENANT_OVERVIEW_REPOSITORY_TOKEN,
  type DailyUtcCount,
  type IPortalTenantOverviewRepository,
} from '../interfaces/portal-tenant-overview-repository.interface';

const DEFAULT_TIER_ID = 'tier_free';
const FREE_TIER_MAX_OAUTH_CLIENTS = 1;
const DAY_MS = 86_400_000;
const ACTIVITY_DAYS = 14;
const RECENT_BILLING_LIMIT = 3;

function toDailyCountMap(rows: DailyUtcCount[]): Map<string, number> {
  return new Map(rows.map((row) => [row.day, row.count]));
}

function buildActivityTrend(
  nowMs: number,
  sessionDaily: DailyUtcCount[],
  tokenDaily: DailyUtcCount[],
  auditDaily: DailyUtcCount[],
): PortalTenantOverviewActivityPointDto[] {
  const sessionMap = toDailyCountMap(sessionDaily);
  const tokenMap = toDailyCountMap(tokenDaily);
  const auditMap = toDailyCountMap(auditDaily);

  return Array.from({ length: ACTIVITY_DAYS }, (_, idx) => {
    const dayStart = new Date(nowMs - (ACTIVITY_DAYS - 1 - idx) * DAY_MS);
    dayStart.setUTCHours(0, 0, 0, 0);
    const isoDay = dayStart.toISOString().slice(0, 10);

    return {
      date: dayStart.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC',
      }),
      signIns: (sessionMap.get(isoDay) ?? 0) + (auditMap.get(isoDay) ?? 0),
      tokensIssued: tokenMap.get(isoDay) ?? 0,
    };
  });
}

function summarizeFeatures(
  featureConfigs: TenantFeatureConfigView[],
): PortalTenantOverviewFeaturesDto {
  const categoryMap = new Map<string, PortalTenantOverviewFeatureCategoryDto>();
  const attentionFeatures: PortalTenantOverviewAttentionFeatureDto[] = [];
  let allowedInTier = 0;
  let enabled = 0;

  for (const feature of featureConfigs) {
    let categoryEntry = categoryMap.get(feature.category);
    if (!categoryEntry) {
      categoryEntry = {
        category: feature.category,
        total: 0,
        allowedInTier: 0,
        enabled: 0,
        missingSecrets: 0,
      };
      categoryMap.set(feature.category, categoryEntry);
    }

    categoryEntry.total += 1;
    if (feature.allowedInTier) {
      allowedInTier += 1;
      categoryEntry.allowedInTier += 1;
    }
    if (feature.enabled) {
      enabled += 1;
      categoryEntry.enabled += 1;
    }

    if (!feature.enabled) {
      continue;
    }

    // Only flag active features whose required secret settings are unconfigured.
    const missingSecretKeys = (feature.availableSetting ?? [])
      .filter(
        (setting) =>
          setting.type === 'secret' &&
          setting.required !== false &&
          !feature.secretsConfigured?.[setting.key],
      )
      .map((setting) => setting.key);

    if (missingSecretKeys.length > 0) {
      categoryEntry.missingSecrets += 1;
      attentionFeatures.push({
        featureCode: feature.featureCode,
        name: feature.name,
        missingSecretKeys,
      });
    }
  }

  return {
    total: featureConfigs.length,
    allowedInTier,
    enabled,
    missingSecretsCount: attentionFeatures.length,
    categories: Array.from(categoryMap.values()),
    attentionFeatures,
  };
}

@Injectable()
export class PortalTenantOverviewService {
  constructor(
    @Inject(PORTAL_TENANT_OVERVIEW_REPOSITORY_TOKEN)
    private readonly overviewRepo: IPortalTenantOverviewRepository,
    private readonly tenantService: TenantService,
    private readonly featureConfigService: TenantFeatureConfigService,
    private readonly billingService: BillingService,
    private readonly templateService: OrganizationRoleTemplateService,
    private readonly permissionService: RbacPermissionService,
    @Optional()
    private readonly featureCatalogService?: FeatureCatalogService,
  ) {}

  async getOverview(tenantId: string): Promise<PortalTenantOverviewResponse> {
    const tenant = await this.tenantService.getTenantById(tenantId);

    const nowMs = Date.now();
    const since24h = new Date(nowMs - DAY_MS);
    const since14d = new Date(nowMs - (ACTIVITY_DAYS - 1) * DAY_MS);
    since14d.setUTCHours(0, 0, 0, 0);

    const [
      aggregates,
      featureConfigs,
      billing,
      roleTemplates,
      permissionCatalog,
      tierRecord,
    ] = await Promise.all([
      this.overviewRepo.getTenantAggregates(tenantId, since24h, since14d),
      this.featureConfigService.getTenantFeatureConfigs(tenantId),
      this.billingService.listRecords({
        tenantId,
        page: 0,
        pageSize: RECENT_BILLING_LIMIT,
      }),
      this.templateService.list(tenantId),
      this.permissionService.getCatalog(tenantId),
      this.featureCatalogService
        ? this.featureCatalogService
            .getTierById(tenant.tierId)
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    const apiKeyFeature = featureConfigs.find(
      (feature) => feature.featureCode === 'apiKey',
    );
    const maxOAuthClients = tierRecord
      ? (tierRecord.maxOAuthClients ?? null)
      : tenant.tierId === DEFAULT_TIER_ID
        ? FREE_TIER_MAX_OAUTH_CLIENTS
        : null;

    return {
      tenant: TenantResponseDto.fromEntity(tenant),
      quotas: {
        maxOAuthClients,
        apiKeyAllowed: apiKeyFeature?.allowedInTier ?? false,
        apiKeyEnabled: apiKeyFeature?.enabled ?? false,
      },
      users: aggregates.users,
      sessions: {
        active: aggregates.sessions.active,
        activeOAuthTokens: aggregates.sessions.activeOAuthTokens,
        authEvents24h: aggregates.sessions.authEvents24h,
        activityTrend: buildActivityTrend(
          nowMs,
          aggregates.sessionDaily,
          aggregates.tokenDaily,
          aggregates.auditDaily,
        ),
      },
      security: aggregates.security,
      organizations: aggregates.organizations,
      oauthClients: aggregates.oauthClients,
      apiKeys: aggregates.apiKeys,
      features: summarizeFeatures(featureConfigs),
      rbac: {
        roleTemplateCount: roleTemplates.length,
        permissionCount: permissionCatalog.permissions.length,
        resourceCount: permissionCatalog.resources.length,
      },
      billing: {
        totalRecords: billing.total,
        recentRecords: billing.items.map(BillingRecordResponseDto.fromEntity),
      },
      auditLogs: {
        recent: aggregates.recentEvents,
      },
    };
  }
}
