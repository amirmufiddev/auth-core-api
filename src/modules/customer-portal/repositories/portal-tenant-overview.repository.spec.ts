import { describe, expect, mock, test } from 'bun:test';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import * as schema from '@/database/schema';
import { PortalTenantOverviewRepository } from './portal-tenant-overview.repository';

interface CapturedQuery {
  table: unknown;
  projectionKeys: string[];
  projectionValues: unknown[];
  whereClause?: SQL;
  hasLeftJoin: boolean;
  leftJoinTable?: unknown;
  hasGroupBy: boolean;
  groupByArgs: unknown[];
  hasOrderBy: boolean;
  orderByArgs: unknown[];
  limitArg?: number;
}

const pgDialect = new PgDialect();

function compileSql(expr: SQL | undefined): { sql: string; params: unknown[] } {
  if (!expr) return { sql: '', params: [] };
  return pgDialect.sqlToQuery(expr);
}

interface MockFixtureData {
  userCounts?: unknown[];
  authMethodRows?: unknown[];
  recentUsers?: unknown[];
  activeSessions?: unknown[];
  activeOAuthTokens?: unknown[];
  passkeyCounts?: unknown[];
  ssoCounts?: unknown[];
  orgCounts?: unknown[];
  memberCounts?: unknown[];
  pendingInvitationCounts?: unknown[];
  recentOrganizations?: unknown[];
  oauthClientCounts?: unknown[];
  recentOAuthClients?: unknown[];
  apiKeyCounts?: unknown[];
  recentApiKeys?: unknown[];
  authEvents24h?: unknown[];
  sessionDaily?: unknown[];
  tokenDaily?: unknown[];
  auditDaily?: unknown[];
  recentEvents?: unknown[];
}

function createOverviewDbMock(fixtures: MockFixtureData) {
  const capturedQueries: CapturedQuery[] = [];

  const resolveQuery = (query: CapturedQuery): unknown[] => {
    const keys = new Set(query.projectionKeys);

    if (query.table === schema.user) {
      if (keys.has('verified')) return fixtures.userCounts ?? [];
      if (keys.has('method')) return fixtures.authMethodRows ?? [];
      if (keys.has('emailVerified')) return fixtures.recentUsers ?? [];
    }

    if (query.table === schema.session) {
      if (keys.has('day')) return fixtures.sessionDaily ?? [];
      return fixtures.activeSessions ?? [];
    }

    if (query.table === schema.oauthAccessToken) {
      if (keys.has('day')) return fixtures.tokenDaily ?? [];
      return fixtures.activeOAuthTokens ?? [];
    }

    if (query.table === schema.passkey) {
      return fixtures.passkeyCounts ?? [];
    }

    if (query.table === schema.ssoProvider) {
      return fixtures.ssoCounts ?? [];
    }

    if (query.table === schema.organization) {
      if (keys.has('memberCount')) return fixtures.recentOrganizations ?? [];
      return fixtures.orgCounts ?? [];
    }

    if (query.table === schema.member) {
      return fixtures.memberCounts ?? [];
    }

    if (query.table === schema.invitation) {
      return fixtures.pendingInvitationCounts ?? [];
    }

    if (query.table === schema.oauthClient) {
      if (keys.has('pkceCount')) return fixtures.oauthClientCounts ?? [];
      if (keys.has('clientId')) return fixtures.recentOAuthClients ?? [];
    }

    if (query.table === schema.apikey) {
      if (keys.has('totalRequests')) return fixtures.apiKeyCounts ?? [];
      if (keys.has('prefix')) return fixtures.recentApiKeys ?? [];
    }

    if (query.table === schema.auditTrailLogs) {
      if (keys.has('day')) return fixtures.auditDaily ?? [];
      if (keys.has('action')) return fixtures.recentEvents ?? [];
      return fixtures.authEvents24h ?? [];
    }

    throw new Error(
      `Unexpected query on table with projection [${query.projectionKeys.join(', ')}]`,
    );
  };

  const dbMock = {
    select: mock((projection?: Record<string, unknown>) => {
      const projectionKeys = projection ? Object.keys(projection) : [];
      const projectionValues = projection ? Object.values(projection) : [];

      return {
        from: mock((table: unknown) => {
          const record: CapturedQuery = {
            table,
            projectionKeys,
            projectionValues,
            hasLeftJoin: false,
            hasGroupBy: false,
            groupByArgs: [],
            hasOrderBy: false,
            orderByArgs: [],
          };
          capturedQueries.push(record);

          const chain: Record<string, unknown> = {
            leftJoin: mock((joinTable: unknown) => {
              record.hasLeftJoin = true;
              record.leftJoinTable = joinTable;
              return chain;
            }),
            where: mock((clause?: SQL) => {
              record.whereClause = clause;
              return chain;
            }),
            groupBy: mock((...args: unknown[]) => {
              record.hasGroupBy = true;
              record.groupByArgs = args;
              return chain;
            }),
            orderBy: mock((...args: unknown[]) => {
              record.hasOrderBy = true;
              record.orderByArgs = args;
              return chain;
            }),
            limit: mock((n: number) => {
              record.limitArg = n;
              return chain;
            }),
            then: (
              onFulfilled?: (value: unknown[]) => unknown,
              onRejected?: (reason: unknown) => unknown,
            ) =>
              Promise.resolve(resolveQuery(record)).then(
                onFulfilled,
                onRejected,
              ),
          };

          return chain;
        }),
      };
    }),
  };

  return { dbMock, capturedQueries };
}

describe('PortalTenantOverviewRepository', () => {
  test('aggregates_all_tenant_scoped_metrics_without_exposing_secrets', async () => {
    const since24h = new Date('2026-11-26T16:00:00.000Z');
    const since14d = new Date('2026-11-14T00:00:00.000Z');

    const { dbMock, capturedQueries } = createOverviewDbMock({
      userCounts: [
        { total: 42, verified: 38, twoFactorEnabled: 12, banned: 2 },
      ],
      authMethodRows: [
        { method: 'EMAIL', total: 30 },
        { method: 'GOOGLE', total: 12 },
      ],
      recentUsers: [
        {
          id: 'usr_1',
          name: 'Siti Rahma',
          email: 'siti@acme.test',
          emailVerified: true,
          twoFactorEnabled: true,
          banned: false,
          lastLoginMethod: 'google',
          createdAt: new Date('2026-11-27T10:00:00.000Z'),
        },
      ],
      activeSessions: [{ total: 15 }],
      activeOAuthTokens: [{ total: 24 }],
      passkeyCounts: [{ total: 7 }],
      ssoCounts: [{ total: 3, verifiedDomains: 2 }],
      orgCounts: [{ total: 4 }],
      memberCounts: [{ total: 19 }],
      pendingInvitationCounts: [{ total: 5 }],
      recentOrganizations: [
        {
          id: 'org_1',
          name: 'Engineering',
          slug: 'engineering',
          createdAt: new Date('2026-11-25T08:30:00.000Z'),
          memberCount: 8,
        },
      ],
      oauthClientCounts: [{ total: 3, active: 2, pkceCount: 2 }],
      recentOAuthClients: [
        {
          id: 'oa_1',
          clientId: 'web_portal_01',
          name: 'Web Portal',
          disabled: false,
          requirePKCE: true,
          redirectUris: [
            'https://app.acme.test/cb',
            'https://staging.acme.test/cb',
          ],
          tokenEndpointAuthMethod: 'client_secret_basic',
          metadata: { clientType: 'mcp-client' },
          createdAt: new Date('2026-11-26T09:00:00.000Z'),
        },
        {
          id: 'oa_2',
          clientId: 'mobile_app_02',
          name: 'Mobile App',
          disabled: true,
          requirePKCE: false,
          redirectUris: ['myapp://cb'],
          tokenEndpointAuthMethod: 'none',
          metadata: null,
          createdAt: new Date('2026-11-24T09:00:00.000Z'),
        },
        {
          id: 'oa_3',
          clientId: 'backend_svc_03',
          name: 'Backend Service',
          disabled: false,
          requirePKCE: true,
          redirectUris: ['https://api.acme.test/cb'],
          tokenEndpointAuthMethod: 'client_secret_basic',
          metadata: {},
          createdAt: new Date('2026-11-23T09:00:00.000Z'),
        },
      ],
      apiKeyCounts: [{ total: 3, active: 2, totalRequests: 1450 }],
      recentApiKeys: [
        {
          id: 'key_1',
          name: 'POS Production',
          prefix: 'ak_live_',
          enabled: true,
          requestCount: 950,
          lastRequest: new Date('2026-11-27T12:00:00.000Z'),
          expiresAt: new Date('2027-01-01T00:00:00.000Z'),
          createdAt: new Date('2026-11-20T00:00:00.000Z'),
        },
      ],
      authEvents24h: [{ total: 118 }],
      sessionDaily: [{ day: '2026-11-26', count: 14, total: 14 }],
      tokenDaily: [{ day: '2026-11-26', count: 29, total: 29 }],
      auditDaily: [{ day: '2026-11-26', count: 6, total: 6 }],
      recentEvents: [
        {
          id: 'aud_1',
          action: 'auth.login.success',
          category: 'auth',
          severity: 'info',
          actorEmail: 'siti@acme.test',
          target: 'session/ses_1',
          ipAddress: '10.0.0.12',
          createdAt: new Date('2026-11-27T11:00:00.000Z'),
        },
      ],
    });

    const repo = new PortalTenantOverviewRepository(dbMock as never);
    const result = await repo.getTenantAggregates('ten_1', since24h, since14d);

    expect(result.users).toEqual({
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
    });

    expect(result.sessions).toEqual({
      active: 15,
      activeOAuthTokens: 24,
      authEvents24h: 118,
    });

    expect(result.security).toEqual({
      passkeyCount: 7,
      ssoProviderCount: 3,
      verifiedSsoDomainCount: 2,
    });

    expect(result.organizations).toEqual({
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
    });

    expect(result.oauthClients).toEqual({
      total: 3,
      active: 2,
      pkceCount: 2,
      recent: [
        {
          id: 'oa_1',
          clientId: 'web_portal_01',
          name: 'Web Portal',
          type: 'mcp-client',
          active: true,
          pkceRequired: true,
          redirectUriCount: 2,
          createdAt: '2026-11-26T09:00:00.000Z',
        },
        {
          id: 'oa_2',
          clientId: 'mobile_app_02',
          name: 'Mobile App',
          type: 'oidc-public',
          active: false,
          pkceRequired: false,
          redirectUriCount: 1,
          createdAt: '2026-11-24T09:00:00.000Z',
        },
        {
          id: 'oa_3',
          clientId: 'backend_svc_03',
          name: 'Backend Service',
          type: 'oidc-confidential',
          active: true,
          pkceRequired: true,
          redirectUriCount: 1,
          createdAt: '2026-11-23T09:00:00.000Z',
        },
      ],
    });

    expect(result.apiKeys).toEqual({
      total: 3,
      active: 2,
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
    });

    expect(result.sessionDaily).toEqual([{ day: '2026-11-26', count: 14 }]);
    expect(result.tokenDaily).toEqual([{ day: '2026-11-26', count: 29 }]);
    expect(result.auditDaily).toEqual([{ day: '2026-11-26', count: 6 }]);
    expect(result.recentEvents).toEqual([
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
    ]);

    expect(capturedQueries.length).toBeGreaterThanOrEqual(19);
    for (const q of capturedQueries) {
      expect(q.projectionKeys.length).toBeGreaterThan(0);
      expect(q.whereClause).toBeDefined();
      const compiled = compileSql(q.whereClause);
      expect(compiled.sql).toContain('"tenant_id" = ');
      expect(compiled.params).toContain('ten_1');

      expect(q.projectionKeys).not.toContain('clientSecret');
      expect(q.projectionKeys).not.toContain('key');
      expect(q.projectionKeys).not.toContain('token');
      expect(q.projectionValues).not.toContain(schema.oauthClient.clientSecret);
      expect(q.projectionValues).not.toContain(schema.apikey.key);
      expect(q.projectionValues).not.toContain(schema.session.token);
      expect(q.projectionValues).not.toContain(schema.oauthAccessToken.token);
    }

    const recentOrgQuery = capturedQueries.find(
      (q) =>
        q.table === schema.organization &&
        q.projectionKeys.includes('memberCount'),
    );
    expect(recentOrgQuery?.hasLeftJoin).toBe(true);
    expect(recentOrgQuery?.leftJoinTable).toBe(schema.member);
    expect(recentOrgQuery?.hasGroupBy).toBe(true);
    expect(recentOrgQuery?.limitArg).toBe(5);

    const recentAuditQuery = capturedQueries.find(
      (q) =>
        q.table === schema.auditTrailLogs &&
        q.projectionKeys.includes('action'),
    );
    expect(recentAuditQuery?.limitArg).toBe(6);

    const authMethodQuery = capturedQueries.find(
      (q) => q.table === schema.user && q.projectionKeys.includes('method'),
    );
    expect(authMethodQuery?.hasGroupBy).toBe(true);
    expect(authMethodQuery?.hasOrderBy).toBe(true);
    const methodExprIdx =
      authMethodQuery?.projectionKeys.indexOf('method') ?? -1;
    const compiledMethodExpr = compileSql(
      authMethodQuery?.projectionValues[methodExprIdx] as SQL | undefined,
    );
    expect(compiledMethodExpr.sql).toBe(
      `upper(coalesce(nullif(trim("user"."last_login_method"), ''), 'email'))`,
    );
    const compiledGroupExpr = compileSql(
      authMethodQuery?.groupByArgs[0] as SQL | undefined,
    );
    expect(compiledGroupExpr.sql).toBe(compiledMethodExpr.sql);
    const compiledOrderExpr = compileSql(
      authMethodQuery?.orderByArgs[0] as SQL | undefined,
    );
    expect(compiledOrderExpr.sql).toBe('count(*) desc');

    const oauthAggregateQuery = capturedQueries.find(
      (q) =>
        q.table === schema.oauthClient &&
        q.projectionKeys.includes('pkceCount'),
    );
    const pkceExprIdx =
      oauthAggregateQuery?.projectionKeys.indexOf('pkceCount') ?? -1;
    const compiledPkceExpr = compileSql(
      oauthAggregateQuery?.projectionValues[pkceExprIdx] as SQL | undefined,
    );
    expect(compiledPkceExpr.sql).toBe(
      `count(*) filter (where coalesce("oauth_client"."require_pkce", true) = true)`,
    );
  });

  test('normalizes_blank_auth_methods_and_counts_null_pkce_as_enabled', async () => {
    const since24h = new Date('2026-11-26T16:00:00.000Z');
    const since14d = new Date('2026-11-14T00:00:00.000Z');

    const { dbMock } = createOverviewDbMock({
      authMethodRows: [
        { method: '', total: 4 },
        { method: 'GITHUB', total: 2 },
      ],
      oauthClientCounts: [{ total: 1, active: 1, pkceCount: 1 }],
      recentOAuthClients: [
        {
          id: 'oa_legacy',
          clientId: 'legacy_client',
          name: 'Legacy Client',
          disabled: null,
          requirePKCE: null,
          redirectUris: [],
          tokenEndpointAuthMethod: null,
          metadata: null,
          createdAt: new Date('2026-11-26T00:00:00.000Z'),
        },
      ],
    });

    const repo = new PortalTenantOverviewRepository(dbMock as never);
    const result = await repo.getTenantAggregates(
      'ten_edge',
      since24h,
      since14d,
    );

    expect(result.users.authMethodDistribution).toEqual([
      { method: 'EMAIL', count: 4 },
      { method: 'GITHUB', count: 2 },
    ]);
    expect(result.oauthClients.pkceCount).toBe(1);
    expect(result.oauthClients.recent[0]?.pkceRequired).toBe(true);
  });

  test('handles_empty_tenant_and_nullable_columns_gracefully', async () => {
    const since24h = new Date('2026-11-26T16:00:00.000Z');
    const since14d = new Date('2026-11-14T00:00:00.000Z');

    const { dbMock } = createOverviewDbMock({
      userCounts: [],
      authMethodRows: [],
      recentUsers: [
        {
          id: 'usr_null',
          name: null,
          email: 'anon@acme.test',
          emailVerified: false,
          twoFactorEnabled: null,
          banned: null,
          lastLoginMethod: null,
          createdAt: null,
        },
      ],
      activeSessions: [],
      activeOAuthTokens: [],
      passkeyCounts: [],
      ssoCounts: [],
      orgCounts: [],
      memberCounts: [],
      pendingInvitationCounts: [],
      recentOrganizations: [
        {
          id: 'org_null',
          name: null,
          slug: null,
          createdAt: null,
          memberCount: null,
        },
      ],
      oauthClientCounts: [],
      recentOAuthClients: [
        {
          id: 'oa_null',
          clientId: 'fallback_client_id',
          name: null,
          disabled: null,
          requirePKCE: null,
          redirectUris: null,
          tokenEndpointAuthMethod: null,
          metadata: null,
          createdAt: null,
        },
      ],
      apiKeyCounts: [{ total: 0, active: 0, totalRequests: null }],
      recentApiKeys: [
        {
          id: 'key_null',
          name: null,
          prefix: null,
          enabled: null,
          requestCount: null,
          lastRequest: null,
          expiresAt: null,
          createdAt: null,
        },
      ],
      authEvents24h: [],
      sessionDaily: [],
      tokenDaily: [],
      auditDaily: [],
      recentEvents: [
        {
          id: 'aud_null',
          action: 'user.signup',
          category: null,
          severity: null,
          actorEmail: null,
          target: null,
          ipAddress: null,
          createdAt: null,
        },
      ],
    });

    const repo = new PortalTenantOverviewRepository(dbMock as never);
    const result = await repo.getTenantAggregates(
      'ten_empty',
      since24h,
      since14d,
    );

    expect(result.users.total).toBe(0);
    expect(result.users.verified).toBe(0);
    expect(result.users.twoFactorEnabled).toBe(0);
    expect(result.users.banned).toBe(0);
    expect(result.users.authMethodDistribution).toEqual([]);
    expect(result.users.recent[0]).toMatchObject({
      id: 'usr_null',
      name: 'anon@acme.test',
      email: 'anon@acme.test',
      emailVerified: false,
      twoFactorEnabled: false,
      banned: false,
      lastLoginMethod: null,
    });
    expect(Number.isNaN(Date.parse(result.users.recent[0]!.createdAt))).toBe(
      false,
    );

    expect(result.sessions).toEqual({
      active: 0,
      activeOAuthTokens: 0,
      authEvents24h: 0,
    });
    expect(result.security).toEqual({
      passkeyCount: 0,
      ssoProviderCount: 0,
      verifiedSsoDomainCount: 0,
    });

    expect(result.organizations.total).toBe(0);
    expect(result.organizations.totalMembers).toBe(0);
    expect(result.organizations.pendingInvitations).toBe(0);
    expect(result.organizations.recent[0]).toMatchObject({
      id: 'org_null',
      name: 'Organisasi',
      slug: null,
      memberCount: 0,
    });

    expect(result.oauthClients.total).toBe(0);
    expect(result.oauthClients.active).toBe(0);
    expect(result.oauthClients.pkceCount).toBe(0);
    expect(result.oauthClients.recent[0]).toMatchObject({
      id: 'oa_null',
      clientId: 'fallback_client_id',
      name: 'fallback_client_id',
      type: 'oidc-confidential',
      active: true,
      pkceRequired: true,
      redirectUriCount: 0,
    });

    expect(result.apiKeys.total).toBe(0);
    expect(result.apiKeys.active).toBe(0);
    expect(result.apiKeys.totalRequests).toBe(0);
    expect(result.apiKeys.recent[0]).toMatchObject({
      id: 'key_null',
      name: 'API Key',
      prefix: null,
      enabled: false,
      requestCount: 0,
      lastRequest: null,
      expiresAt: null,
    });

    expect(result.sessionDaily).toEqual([]);
    expect(result.tokenDaily).toEqual([]);
    expect(result.auditDaily).toEqual([]);
    expect(result.recentEvents[0]).toMatchObject({
      id: 'aud_null',
      action: 'user.signup',
      category: 'auth',
      severity: 'info',
      actorEmail: null,
      target: null,
      ipAddress: null,
    });
  });
});
