import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  isNull,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DRIZZLE } from '@/database/database.constants';
import * as schema from '@/database/schema';
import type { PortalOAuthClientType } from '../interfaces/portal-oauth-client-repository.interface';
import type {
  DailyUtcCount,
  IPortalTenantOverviewRepository,
  TenantOverviewDbAggregates,
} from '../interfaces/portal-tenant-overview-repository.interface';

type TenantScopedTable = PgTable & {
  tenantId: AnyPgColumn;
};

type TenantTimestampedTable = TenantScopedTable & {
  createdAt: AnyPgColumn;
};

function toValidDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toIsoString(
  value: Date | string | null | undefined,
  fallbackNow: Date,
): string {
  return (toValidDate(value) ?? fallbackNow).toISOString();
}

function toNullableIsoString(
  value: Date | string | null | undefined,
): string | null {
  return toValidDate(value)?.toISOString() ?? null;
}

@Injectable()
export class PortalTenantOverviewRepository implements IPortalTenantOverviewRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  private mapOAuthClientType(
    metadata: unknown,
    tokenEndpointAuthMethod: string | null,
  ): PortalOAuthClientType {
    const meta = (metadata ?? {}) as {
      clientType?: PortalOAuthClientType;
    };
    return (
      meta.clientType ??
      (tokenEndpointAuthMethod === 'none' ? 'oidc-public' : 'oidc-confidential')
    );
  }

  private async countTenantRows(
    table: TenantScopedTable,
    tenantId: string,
    ...extraConditions: SQL[]
  ): Promise<number> {
    const whereClause =
      extraConditions.length > 0
        ? and(eq(table.tenantId, tenantId), ...extraConditions)
        : eq(table.tenantId, tenantId);
    const [row] = await this.db
      .select({ total: count() })
      .from(table)
      .where(whereClause);
    return Number(row?.total ?? 0);
  }

  private async countCreatedByDay(
    table: TenantTimestampedTable,
    tenantId: string,
    since: Date,
  ): Promise<DailyUtcCount[]> {
    const dayExpr = sql<string>`to_char(date_trunc('day', ${table.createdAt} AT TIME ZONE 'UTC', 'UTC') AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;
    const rows = await this.db
      .select({
        day: dayExpr,
        total: count(),
      })
      .from(table)
      .where(and(eq(table.tenantId, tenantId), gte(table.createdAt, since)))
      .groupBy(dayExpr);

    return rows.map((row) => ({
      day: row.day,
      count: Number(row.total ?? 0),
    }));
  }

  async getTenantAggregates(
    tenantId: string,
    since24h: Date,
    since14d: Date,
  ): Promise<TenantOverviewDbAggregates> {
    const now = new Date();
    const authMethodExpr = sql<string>`upper(coalesce(nullif(trim(${schema.user.lastLoginMethod}), ''), 'email'))`;

    const [
      userCountRows,
      authMethodRows,
      recentUserRows,
      activeSessions,
      activeOAuthTokens,
      passkeyCount,
      ssoRows,
      totalOrganizations,
      totalMembers,
      pendingInvitations,
      recentOrgRows,
      oauthClientRows,
      recentOAuthClientRows,
      apiKeyRows,
      recentApiKeyRows,
      authEvents24h,
      sessionDaily,
      tokenDaily,
      auditDaily,
      recentAuditRows,
    ] = await Promise.all([
      this.db
        .select({
          total: count(),
          verified: sql<number>`count(*) filter (where ${schema.user.emailVerified} = true)`,
          twoFactorEnabled: sql<number>`count(*) filter (where ${schema.user.twoFactorEnabled} = true)`,
          banned: sql<number>`count(*) filter (where ${schema.user.banned} = true)`,
        })
        .from(schema.user)
        .where(eq(schema.user.tenantId, tenantId)),
      this.db
        .select({
          method: authMethodExpr,
          total: count(),
        })
        .from(schema.user)
        .where(eq(schema.user.tenantId, tenantId))
        .groupBy(authMethodExpr)
        .orderBy(desc(count())),
      this.db
        .select({
          id: schema.user.id,
          name: schema.user.name,
          email: schema.user.email,
          emailVerified: schema.user.emailVerified,
          twoFactorEnabled: schema.user.twoFactorEnabled,
          banned: schema.user.banned,
          lastLoginMethod: schema.user.lastLoginMethod,
          createdAt: schema.user.createdAt,
        })
        .from(schema.user)
        .where(eq(schema.user.tenantId, tenantId))
        .orderBy(desc(schema.user.createdAt))
        .limit(5),
      this.countTenantRows(
        schema.session,
        tenantId,
        gt(schema.session.expiresAt, now),
      ),
      this.countTenantRows(
        schema.oauthAccessToken,
        tenantId,
        gt(schema.oauthAccessToken.expiresAt, now),
        isNull(schema.oauthAccessToken.revoked),
      ),
      this.countTenantRows(schema.passkey, tenantId),
      this.db
        .select({
          total: count(),
          verifiedDomains: sql<number>`count(*) filter (where ${schema.ssoProvider.domainVerified} = true)`,
        })
        .from(schema.ssoProvider)
        .where(eq(schema.ssoProvider.tenantId, tenantId)),
      this.countTenantRows(schema.organization, tenantId),
      this.countTenantRows(schema.member, tenantId),
      this.countTenantRows(
        schema.invitation,
        tenantId,
        eq(schema.invitation.status, 'pending'),
        gt(schema.invitation.expiresAt, now),
      ),
      this.db
        .select({
          id: schema.organization.id,
          name: schema.organization.name,
          slug: schema.organization.slug,
          createdAt: schema.organization.createdAt,
          memberCount: count(schema.member.id),
        })
        .from(schema.organization)
        .leftJoin(
          schema.member,
          and(
            eq(schema.member.organizationId, schema.organization.id),
            eq(schema.member.tenantId, tenantId),
          ),
        )
        .where(eq(schema.organization.tenantId, tenantId))
        .groupBy(
          schema.organization.id,
          schema.organization.name,
          schema.organization.slug,
          schema.organization.createdAt,
        )
        .orderBy(desc(schema.organization.createdAt))
        .limit(5),
      this.db
        .select({
          total: count(),
          active: sql<number>`count(*) filter (where coalesce(${schema.oauthClient.disabled}, false) = false)`,
          pkceCount: sql<number>`count(*) filter (where coalesce(${schema.oauthClient.requirePKCE}, true) = true)`,
        })
        .from(schema.oauthClient)
        .where(eq(schema.oauthClient.tenantId, tenantId)),
      this.db
        .select({
          id: schema.oauthClient.id,
          clientId: schema.oauthClient.clientId,
          name: schema.oauthClient.name,
          disabled: schema.oauthClient.disabled,
          requirePKCE: schema.oauthClient.requirePKCE,
          redirectUris: schema.oauthClient.redirectUris,
          tokenEndpointAuthMethod: schema.oauthClient.tokenEndpointAuthMethod,
          metadata: schema.oauthClient.metadata,
          createdAt: schema.oauthClient.createdAt,
        })
        .from(schema.oauthClient)
        .where(eq(schema.oauthClient.tenantId, tenantId))
        .orderBy(desc(schema.oauthClient.createdAt))
        .limit(5),
      this.db
        .select({
          total: count(),
          active: sql<number>`count(*) filter (where ${schema.apikey.enabled} = true)`,
          totalRequests: sql<number>`coalesce(sum(${schema.apikey.requestCount}), 0)`,
        })
        .from(schema.apikey)
        .where(eq(schema.apikey.tenantId, tenantId)),
      this.db
        .select({
          id: schema.apikey.id,
          name: schema.apikey.name,
          prefix: schema.apikey.prefix,
          enabled: schema.apikey.enabled,
          requestCount: schema.apikey.requestCount,
          lastRequest: schema.apikey.lastRequest,
          expiresAt: schema.apikey.expiresAt,
          createdAt: schema.apikey.createdAt,
        })
        .from(schema.apikey)
        .where(eq(schema.apikey.tenantId, tenantId))
        .orderBy(desc(schema.apikey.createdAt))
        .limit(5),
      this.countTenantRows(
        schema.auditTrailLogs,
        tenantId,
        gte(schema.auditTrailLogs.createdAt, since24h),
      ),
      this.countCreatedByDay(schema.session, tenantId, since14d),
      this.countCreatedByDay(schema.oauthAccessToken, tenantId, since14d),
      this.countCreatedByDay(schema.auditTrailLogs, tenantId, since14d),
      this.db
        .select({
          id: schema.auditTrailLogs.id,
          action: schema.auditTrailLogs.action,
          category: schema.auditTrailLogs.category,
          severity: schema.auditTrailLogs.severity,
          actorEmail: schema.auditTrailLogs.actorEmail,
          target: schema.auditTrailLogs.target,
          ipAddress: schema.auditTrailLogs.ipAddress,
          createdAt: schema.auditTrailLogs.createdAt,
        })
        .from(schema.auditTrailLogs)
        .where(eq(schema.auditTrailLogs.tenantId, tenantId))
        .orderBy(desc(schema.auditTrailLogs.createdAt))
        .limit(6),
    ]);

    const userCounts = userCountRows[0];
    const ssoCounts = ssoRows[0];
    const oauthCounts = oauthClientRows[0];
    const apiKeyCounts = apiKeyRows[0];

    return {
      users: {
        total: Number(userCounts?.total ?? 0),
        verified: Number(userCounts?.verified ?? 0),
        twoFactorEnabled: Number(userCounts?.twoFactorEnabled ?? 0),
        banned: Number(userCounts?.banned ?? 0),
        authMethodDistribution: authMethodRows.map((row) => ({
          method: row.method || 'EMAIL',
          count: Number(row.total ?? 0),
        })),
        recent: recentUserRows.map((row) => ({
          id: row.id,
          name: row.name ?? row.email ?? 'Pengguna',
          email: row.email,
          emailVerified: Boolean(row.emailVerified),
          twoFactorEnabled: Boolean(row.twoFactorEnabled),
          banned: Boolean(row.banned),
          lastLoginMethod: row.lastLoginMethod ?? null,
          createdAt: toIsoString(row.createdAt, now),
        })),
      },
      sessions: {
        active: activeSessions,
        activeOAuthTokens,
        authEvents24h,
      },
      security: {
        passkeyCount,
        ssoProviderCount: Number(ssoCounts?.total ?? 0),
        verifiedSsoDomainCount: Number(ssoCounts?.verifiedDomains ?? 0),
      },
      organizations: {
        total: totalOrganizations,
        totalMembers,
        pendingInvitations,
        recent: recentOrgRows.map((row) => ({
          id: row.id,
          name: row.name ?? row.slug ?? 'Organisasi',
          slug: row.slug ?? null,
          memberCount: Number(row.memberCount ?? 0),
          createdAt: toIsoString(row.createdAt, now),
        })),
      },
      oauthClients: {
        total: Number(oauthCounts?.total ?? 0),
        active: Number(oauthCounts?.active ?? 0),
        pkceCount: Number(oauthCounts?.pkceCount ?? 0),
        recent: recentOAuthClientRows.map((row) => ({
          id: row.id,
          clientId: row.clientId,
          name: row.name ?? row.clientId,
          type: this.mapOAuthClientType(
            row.metadata,
            row.tokenEndpointAuthMethod,
          ),
          active: !Boolean(row.disabled),
          pkceRequired: Boolean(row.requirePKCE ?? true),
          redirectUriCount: Array.isArray(row.redirectUris)
            ? row.redirectUris.length
            : 0,
          createdAt: toIsoString(row.createdAt, now),
        })),
      },
      apiKeys: {
        total: Number(apiKeyCounts?.total ?? 0),
        active: Number(apiKeyCounts?.active ?? 0),
        totalRequests: Number(apiKeyCounts?.totalRequests ?? 0),
        recent: recentApiKeyRows.map((row) => ({
          id: row.id,
          name: row.name ?? 'API Key',
          prefix: row.prefix ?? null,
          enabled: Boolean(row.enabled),
          requestCount: Number(row.requestCount ?? 0),
          lastRequest: toNullableIsoString(row.lastRequest),
          expiresAt: toNullableIsoString(row.expiresAt),
          createdAt: toIsoString(row.createdAt, now),
        })),
      },
      sessionDaily,
      tokenDaily,
      auditDaily,
      recentEvents: recentAuditRows.map((row) => ({
        id: row.id,
        action: row.action,
        category: row.category || 'auth',
        severity: row.severity || 'info',
        actorEmail: row.actorEmail ?? null,
        target: row.target ?? null,
        ipAddress: row.ipAddress ?? null,
        createdAt: toIsoString(row.createdAt, now),
      })),
    };
  }
}
