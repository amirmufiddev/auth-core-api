import 'reflect-metadata';
import { describe, expect, mock, test } from 'bun:test';
import { BusinessError } from '@/common/errors/business-error';
import type {
  OrganizationRoleTemplate,
  Tenant,
  TenantBillingRecord,
} from '@/database/schema';
import type { TenantFeatureConfigView } from '@/modules/feature-tier';
import { PLATFORM_PERMISSION_META_KEY } from '@/modules/rbac';
import { CustomerPortalController } from '../controllers/customer-portal.controller';
import { OperatorTenantUsersController } from '../controllers/operator-tenant-users.controller';
import { TenantOwnerGuard } from '../guards/tenant-owner.guard';
import type {
  IPortalTenantOverviewRepository,
  TenantOverviewDbAggregates,
} from '../interfaces/portal-tenant-overview-repository.interface';
import { PortalTenantOverviewService } from './portal-tenant-overview.service';

function makeTenant(overrides: Partial<Tenant> = {}): Tenant {
  return {
    id: 'ten_1',
    name: 'Acme Corp',
    slug: 'acme',
    ownerUserId: 'usr_owner',
    tierId: 'tier_business',
    status: 'active',
    billingStatus: 'active',
    configVersion: 3,
    createdAt: new Date('2026-01-15T00:00:00.000Z'),
    updatedAt: new Date('2026-11-20T12:30:00.000Z'),
    ...overrides,
  };
}

function makeAggregates(
  overrides: Partial<TenantOverviewDbAggregates> = {},
): TenantOverviewDbAggregates {
  return {
    users: {
      total: 42,
      verified: 38,
      twoFactorEnabled: 12,
      banned: 2,
      authMethodDistribution: [
        { method: 'EMAIL', count: 30 },
        { method: 'GOOGLE', count: 12 },
      ],
      recent: [
        {
          id: 'usr_1',
          name: 'Siti Rahma',
          email: 'siti@acme.test',
          emailVerified: true,
          twoFactorEnabled: true,
          banned: false,
          lastLoginMethod: 'google',
          createdAt: '2026-11-27T10:00:00.000Z',
        },
      ],
    },
    sessions: {
      active: 15,
      activeOAuthTokens: 24,
      authEvents24h: 118,
    },
    security: {
      passkeyCount: 7,
      ssoProviderCount: 3,
      verifiedSsoDomainCount: 2,
    },
    organizations: {
      total: 4,
      totalMembers: 19,
      pendingInvitations: 5,
      recent: [
        {
          id: 'org_1',
          name: 'Engineering',
          slug: 'engineering',
          memberCount: 8,
          createdAt: '2026-11-25T08:30:00.000Z',
        },
      ],
    },
    oauthClients: {
      total: 3,
      active: 2,
      pkceCount: 2,
      recent: [
        {
          id: 'oa_1',
          clientId: 'web_portal_01',
          name: 'Web Portal',
          type: 'oidc-confidential',
          active: true,
          pkceRequired: true,
          redirectUriCount: 2,
          createdAt: '2026-11-26T09:00:00.000Z',
        },
      ],
    },
    apiKeys: {
      total: 2,
      active: 1,
      totalRequests: 1450,
      recent: [
        {
          id: 'key_1',
          name: 'POS Production',
          prefix: 'ak_live_',
          enabled: true,
          requestCount: 950,
          lastRequest: '2026-11-27T12:00:00.000Z',
          expiresAt: '2027-01-01T00:00:00.000Z',
          createdAt: '2026-11-20T00:00:00.000Z',
        },
      ],
    },
    sessionDaily: [],
    tokenDaily: [],
    auditDaily: [],
    recentEvents: [
      {
        id: 'aud_1',
        action: 'auth.login.success',
        category: 'auth',
        severity: 'info',
        actorEmail: 'siti@acme.test',
        target: 'session/ses_1',
        ipAddress: '10.0.0.12',
        createdAt: '2026-11-27T11:00:00.000Z',
      },
    ],
    ...overrides,
  };
}

function makeFeature(
  overrides: Partial<TenantFeatureConfigView> = {},
): TenantFeatureConfigView {
  return {
    featureId: 'feat_default',
    featureCode: 'emailAndPassword',
    name: 'Email & Password',
    category: 'auth',
    status: 'active',
    allowedInTier: true,
    enabled: true,
    configuredEnabled: true,
    settings: {},
    availableSetting: [],
    secretsConfigured: {},
    ...overrides,
  };
}

function makeBillingRecord(
  overrides: Partial<TenantBillingRecord> = {},
): TenantBillingRecord {
  return {
    id: 'bill_1',
    tenantId: 'ten_1',
    tierId: 'tier_business',
    status: 'paid',
    amount: 499000,
    currency: 'IDR',
    periodStart: new Date('2026-11-01T00:00:00.000Z'),
    periodEnd: new Date('2026-12-01T00:00:00.000Z'),
    note: 'Invoice November 2026',
    recordedBy: 'usr_admin',
    createdAt: new Date('2026-11-01T00:00:00.000Z'),
    ...overrides,
  };
}

function makeRoleTemplate(
  roleName: string,
  tenantId = 'ten_1',
): OrganizationRoleTemplate {
  return {
    tenantId,
    tenantScope: tenantId,
    roleName,
    permission: '{}',
    permissionScopes: '{}',
    createdAt: new Date('2026-01-15T00:00:00.000Z'),
    updatedAt: new Date('2026-01-15T00:00:00.000Z'),
  };
}

function createServiceDeps(opts?: {
  tenant?: Tenant;
  aggregates?: TenantOverviewDbAggregates;
  features?: TenantFeatureConfigView[];
  billingItems?: TenantBillingRecord[];
  billingTotal?: number;
  roleTemplates?: OrganizationRoleTemplate[];
  permissionCount?: number;
  resourceCount?: number;
}) {
  const tenant = opts?.tenant ?? makeTenant();
  const aggregates = opts?.aggregates ?? makeAggregates();
  const features = opts?.features ?? [
    makeFeature(),
    makeFeature({
      featureId: 'feat_apikey',
      featureCode: 'apiKey',
      name: 'API Key',
      category: 'integration',
      allowedInTier: tenant.tierId !== 'tier_free',
      enabled: tenant.tierId !== 'tier_free',
      configuredEnabled: tenant.tierId !== 'tier_free',
    }),
  ];
  const billingItems = opts?.billingItems ?? [makeBillingRecord()];
  const billingTotal = opts?.billingTotal ?? billingItems.length;
  const roleTemplates = opts?.roleTemplates ?? [
    makeRoleTemplate('owner'),
    makeRoleTemplate('admin'),
    makeRoleTemplate('member'),
  ];
  const permCount = opts?.permissionCount ?? 12;
  const resCount = opts?.resourceCount ?? 4;

  const overviewRepo: IPortalTenantOverviewRepository = {
    getTenantAggregates: mock(() => Promise.resolve(aggregates)),
  };

  const tenantService = {
    getTenantById: mock(() => Promise.resolve(tenant)),
  } as any;

  const featureConfigService = {
    getTenantFeatureConfigs: mock(() => Promise.resolve(features)),
  } as any;

  const billingService = {
    listRecords: mock(() =>
      Promise.resolve({
        items: billingItems,
        total: billingTotal,
        page: 0,
        pageSize: 3,
      }),
    ),
  } as any;

  const templateService = {
    list: mock(() => Promise.resolve(roleTemplates)),
  } as any;

  const permissionService = {
    getCatalog: mock(() =>
      Promise.resolve({
        resources: Array.from({ length: resCount }, (_, i) => ({
          resource: `res_${i}`,
          displayName: `Resource ${i}`,
          actions: {},
        })),
        permissions: Array.from({ length: permCount }, (_, i) => ({
          id: `perm_${i}`,
          code: `res_0:act_${i}`,
          resource: 'res_0',
          action: `act_${i}`,
          displayName: `Action ${i}`,
        })),
      }),
    ),
  } as any;

  const featureCatalogService = {
    getTierById: mock((tierId: string) =>
      Promise.resolve({
        id: tierId,
        maxOAuthClients:
          tierId === 'tier_free' ? 1 : tierId === 'tier_startup' ? 2 : null,
      }),
    ),
  } as any;

  const service = new PortalTenantOverviewService(
    overviewRepo,
    tenantService,
    featureConfigService,
    billingService,
    templateService,
    permissionService,
    featureCatalogService,
  );

  return {
    service,
    overviewRepo,
    tenantService,
    featureConfigService,
    billingService,
    templateService,
    permissionService,
    featureCatalogService,
  };
}

describe('PortalTenantOverviewService', () => {
  test('builds_14_day_activity_trend_and_maps_all_overview_sections', async () => {
    const originalNow = Date.now;
    // 2026-11-27T17:30:00Z is 2026-11-28 00:30:00 in UTC+7
    Date.now = () => Date.parse('2026-11-27T17:30:00.000Z');

    try {
      const aggregates = makeAggregates({
        sessionDaily: [
          { day: '2026-11-14', count: 3 },
          { day: '2026-11-27', count: 10 },
        ],
        auditDaily: [
          { day: '2026-11-14', count: 2 },
          { day: '2026-11-27', count: 4 },
        ],
        tokenDaily: [
          { day: '2026-11-14', count: 7 },
          { day: '2026-11-26', count: 5 },
        ],
      });

      const { service, overviewRepo, billingService } = createServiceDeps({
        aggregates,
        billingTotal: 5,
        billingItems: [makeBillingRecord()],
        roleTemplates: [makeRoleTemplate('owner'), makeRoleTemplate('admin')],
        permissionCount: 18,
        resourceCount: 5,
      });

      const result = await service.getOverview('ten_1');

      const [repoTenantId, since24h, since14d] = (
        overviewRepo.getTenantAggregates as ReturnType<typeof mock>
      ).mock.calls[0] as [string, Date, Date];
      expect(repoTenantId).toBe('ten_1');
      expect(since24h.toISOString()).toBe('2026-11-26T17:30:00.000Z');
      expect(since14d.toISOString()).toBe('2026-11-14T00:00:00.000Z');

      expect(billingService.listRecords).toHaveBeenCalledWith({
        tenantId: 'ten_1',
        page: 0,
        pageSize: 3,
      });

      expect(result.tenant).toEqual({
        id: 'ten_1',
        name: 'Acme Corp',
        slug: 'acme',
        ownerUserId: 'usr_owner',
        tierId: 'tier_business',
        status: 'active',
        billingStatus: 'active',
        configVersion: 3,
        createdAt: '2026-01-15T00:00:00.000Z',
        updatedAt: '2026-11-20T12:30:00.000Z',
      });

      expect(result.sessions.active).toBe(15);
      expect(result.sessions.activeOAuthTokens).toBe(24);
      expect(result.sessions.authEvents24h).toBe(118);
      expect(result.sessions.activityTrend).toHaveLength(14);

      const expectedFirstDate = new Date(
        '2026-11-14T00:00:00.000Z',
      ).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC',
      });
      const expectedDay13Date = new Date(
        '2026-11-26T00:00:00.000Z',
      ).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC',
      });
      const expectedLastDate = new Date(
        '2026-11-27T00:00:00.000Z',
      ).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC',
      });

      expect(result.sessions.activityTrend[0]).toEqual({
        date: expectedFirstDate,
        signIns: 5,
        tokensIssued: 7,
      });
      expect(result.sessions.activityTrend[1]).toEqual({
        date: new Date('2026-11-15T00:00:00.000Z').toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          timeZone: 'UTC',
        }),
        signIns: 0,
        tokensIssued: 0,
      });
      expect(result.sessions.activityTrend[12]).toEqual({
        date: expectedDay13Date,
        signIns: 0,
        tokensIssued: 5,
      });
      expect(result.sessions.activityTrend[13]).toEqual({
        date: expectedLastDate,
        signIns: 14,
        tokensIssued: 0,
      });

      expect(result.users).toEqual(aggregates.users);
      expect(result.security).toEqual(aggregates.security);
      expect(result.organizations).toEqual(aggregates.organizations);
      expect(result.oauthClients).toEqual(aggregates.oauthClients);
      expect(result.apiKeys).toEqual(aggregates.apiKeys);
      expect(result.auditLogs).toEqual({ recent: aggregates.recentEvents });

      expect(result.rbac).toEqual({
        roleTemplateCount: 2,
        permissionCount: 18,
        resourceCount: 5,
      });

      expect(result.billing).toEqual({
        totalRecords: 5,
        recentRecords: [
          {
            id: 'bill_1',
            tenantId: 'ten_1',
            tierId: 'tier_business',
            status: 'paid',
            amount: 499000,
            currency: 'IDR',
            periodStart: '2026-11-01T00:00:00.000Z',
            periodEnd: '2026-12-01T00:00:00.000Z',
            note: 'Invoice November 2026',
            recordedBy: 'usr_admin',
            createdAt: '2026-11-01T00:00:00.000Z',
          },
        ],
      });
    } finally {
      Date.now = originalNow;
    }
  });

  test('counts_missing_secrets_only_for_enabled_features_with_required_secrets', async () => {
    const features: TenantFeatureConfigView[] = [
      makeFeature({
        featureId: 'f_email',
        featureCode: 'emailAndPassword',
        name: 'Email & Password',
        category: 'auth',
        allowedInTier: true,
        enabled: true,
        configuredEnabled: true,
        availableSetting: [],
        secretsConfigured: {},
      }),
      makeFeature({
        featureId: 'f_google',
        featureCode: 'socialGoogle',
        name: 'Google OAuth',
        category: 'social',
        allowedInTier: true,
        enabled: true,
        configuredEnabled: true,
        availableSetting: [
          {
            key: 'clientId',
            label: 'Client ID',
            type: 'string',
            required: true,
          },
          {
            key: 'clientSecret',
            label: 'Client Secret',
            type: 'secret',
            required: true,
          },
        ],
        secretsConfigured: { clientSecret: false },
      }),
      makeFeature({
        featureId: 'f_hibp',
        featureCode: 'haveIBeenPwned',
        name: 'Have I Been Pwned',
        category: 'security',
        allowedInTier: true,
        enabled: true,
        configuredEnabled: true,
        availableSetting: [
          {
            key: 'apiKey',
            label: 'API Key',
            type: 'secret',
            required: false,
          },
        ],
        secretsConfigured: { apiKey: false },
      }),
      makeFeature({
        featureId: 'f_github',
        featureCode: 'socialGithub',
        name: 'GitHub OAuth',
        category: 'social',
        allowedInTier: false,
        enabled: false,
        configuredEnabled: true,
        availableSetting: [
          {
            key: 'clientSecret',
            label: 'Client Secret',
            type: 'secret',
            required: true,
          },
        ],
        secretsConfigured: { clientSecret: false },
      }),
    ];

    const { service } = createServiceDeps({ features });
    const result = await service.getOverview('ten_1');

    expect(result.features.total).toBe(4);
    expect(result.features.allowedInTier).toBe(3);
    expect(result.features.enabled).toBe(3);
    expect(result.features.missingSecretsCount).toBe(1);
    expect(result.features.attentionFeatures).toEqual([
      {
        featureCode: 'socialGoogle',
        name: 'Google OAuth',
        missingSecretKeys: ['clientSecret'],
      },
    ]);
    expect(result.features.categories).toEqual([
      {
        category: 'auth',
        total: 1,
        allowedInTier: 1,
        enabled: 1,
        missingSecrets: 0,
      },
      {
        category: 'social',
        total: 2,
        allowedInTier: 1,
        enabled: 1,
        missingSecrets: 1,
      },
      {
        category: 'security',
        total: 1,
        allowedInTier: 1,
        enabled: 1,
        missingSecrets: 0,
      },
    ]);
  });

  test('reads maxOAuthClients from a non-free tier row', async () => {
    const deps = createServiceDeps({
      tenant: makeTenant({ tierId: 'tier_startup' }),
    });
    const result = await deps.service.getOverview('ten_1');
    expect(result.quotas.maxOAuthClients).toBe(2);
  });

  test('derives_quotas_for_free_vs_paid_and_disabled_api_key_feature', async () => {
    const freeDeps = createServiceDeps({
      tenant: makeTenant({ tierId: 'tier_free' }),
      features: [
        makeFeature({
          featureId: 'f_apikey',
          featureCode: 'apiKey',
          name: 'API Key',
          category: 'integration',
          allowedInTier: false,
          enabled: false,
          configuredEnabled: false,
        }),
      ],
    });
    const freeResult = await freeDeps.service.getOverview('ten_1');
    expect(freeResult.quotas).toEqual({
      maxOAuthClients: 1,
      apiKeyAllowed: false,
      apiKeyEnabled: false,
    });

    const basicDisabledDeps = createServiceDeps({
      tenant: makeTenant({ tierId: 'tier_basic' }),
      features: [
        makeFeature({
          featureId: 'f_apikey',
          featureCode: 'apiKey',
          name: 'API Key',
          category: 'integration',
          allowedInTier: true,
          enabled: false,
          configuredEnabled: false,
        }),
      ],
    });
    const basicResult = await basicDisabledDeps.service.getOverview('ten_1');
    expect(basicResult.quotas).toEqual({
      maxOAuthClients: null,
      apiKeyAllowed: true,
      apiKeyEnabled: false,
    });

    const paidEnabledDeps = createServiceDeps({
      tenant: makeTenant({ tierId: 'tier_business' }),
      features: [
        makeFeature({
          featureId: 'f_apikey',
          featureCode: 'apiKey',
          name: 'API Key',
          category: 'integration',
          allowedInTier: true,
          enabled: true,
          configuredEnabled: true,
        }),
      ],
    });
    const paidResult = await paidEnabledDeps.service.getOverview('ten_1');
    expect(paidResult.quotas).toEqual({
      maxOAuthClients: null,
      apiKeyAllowed: true,
      apiKeyEnabled: true,
    });
  });

  test('counts_feature_once_when_multiple_required_secrets_are_missing', async () => {
    const { service } = createServiceDeps({
      features: [
        makeFeature({
          featureId: 'f_stripe',
          featureCode: 'stripe',
          name: 'Stripe',
          category: 'billing',
          allowedInTier: true,
          enabled: true,
          configuredEnabled: true,
          availableSetting: [
            {
              key: 'secretKey',
              label: 'Secret Key',
              type: 'secret',
              required: true,
            },
            {
              key: 'webhookSecret',
              label: 'Webhook Secret',
              type: 'secret',
            },
          ],
          secretsConfigured: {},
        }),
        makeFeature({
          featureId: 'f_polar',
          featureCode: 'polar',
          name: 'Polar',
          category: 'billing',
          allowedInTier: true,
          enabled: false,
          configuredEnabled: false,
          availableSetting: [
            {
              key: 'accessToken',
              label: 'Access Token',
              type: 'secret',
              required: true,
            },
          ],
          secretsConfigured: { accessToken: false },
        }),
      ],
    });

    const result = await service.getOverview('ten_1');
    expect(result.features.missingSecretsCount).toBe(1);
    expect(result.features.attentionFeatures).toEqual([
      {
        featureCode: 'stripe',
        name: 'Stripe',
        missingSecretKeys: ['secretKey', 'webhookSecret'],
      },
    ]);
    expect(result.features.categories).toEqual([
      {
        category: 'billing',
        total: 2,
        allowedInTier: 2,
        enabled: 1,
        missingSecrets: 1,
      },
    ]);
  });

  test('propagates_not_found_without_querying_overview_aggregates', async () => {
    const deps = createServiceDeps();
    (
      deps.tenantService.getTenantById as ReturnType<typeof mock>
    ).mockRejectedValue(BusinessError.notFound('Tenant', 'ten_missing'));

    await expect(deps.service.getOverview('ten_missing')).rejects.toThrow(
      BusinessError,
    );
    expect(deps.overviewRepo.getTenantAggregates).not.toHaveBeenCalled();
    expect(
      deps.featureConfigService.getTenantFeatureConfigs,
    ).not.toHaveBeenCalled();
    expect(deps.billingService.listRecords).not.toHaveBeenCalled();
    expect(deps.templateService.list).not.toHaveBeenCalled();
    expect(deps.permissionService.getCatalog).not.toHaveBeenCalled();
  });

  test('exposes_overview_routes_with_owner_guard_and_tenant_read_permission', async () => {
    const mockOverview = { tenant: { id: 'ten_1' } } as any;
    const overviewService = {
      getOverview: mock(() => Promise.resolve(mockOverview)),
    } as any;

    const portalController = new CustomerPortalController(
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      overviewService,
    );
    const operatorController = new OperatorTenantUsersController(
      {} as any,
      {} as any,
      overviewService,
    );

    const portalGuards = Reflect.getMetadata(
      '__guards__',
      CustomerPortalController,
    ) as unknown[];
    expect(portalGuards).toContain(TenantOwnerGuard);

    expect(
      Reflect.getMetadata(
        'path',
        CustomerPortalController.prototype.getTenantOverview,
      ),
    ).toBe(':tenantId/overview');

    expect(
      Reflect.getMetadata(
        'path',
        OperatorTenantUsersController.prototype.getTenantOverview,
      ),
    ).toBe(':tenantId/overview');
    expect(
      Reflect.getMetadata(
        PLATFORM_PERMISSION_META_KEY,
        OperatorTenantUsersController.prototype.getTenantOverview,
      ),
    ).toEqual({
      resource: 'tenant',
      action: 'read',
    });

    const portalRes = await portalController.getTenantOverview('ten_1');
    const operatorRes = await operatorController.getTenantOverview('ten_1');
    expect(portalRes).toBe(mockOverview);
    expect(operatorRes).toBe(mockOverview);
    expect(overviewService.getOverview).toHaveBeenCalledTimes(2);
    expect(overviewService.getOverview).toHaveBeenCalledWith('ten_1');
  });
});
