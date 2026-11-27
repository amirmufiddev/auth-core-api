import type { PortalOAuthClientType } from './portal-oauth-client-repository.interface';

export const PORTAL_TENANT_OVERVIEW_REPOSITORY_TOKEN = Symbol(
  'PORTAL_TENANT_OVERVIEW_REPOSITORY_TOKEN',
);

export interface DailyUtcCount {
  day: string;
  count: number;
}

export interface TenantOverviewRecentUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  banned: boolean;
  lastLoginMethod: string | null;
  createdAt: string;
}

export interface TenantOverviewRecentOrganization {
  id: string;
  name: string;
  slug: string | null;
  memberCount: number;
  createdAt: string;
}

export interface TenantOverviewRecentOAuthClient {
  id: string;
  clientId: string;
  name: string;
  type: PortalOAuthClientType;
  active: boolean;
  pkceRequired: boolean;
  redirectUriCount: number;
  createdAt: string;
}

export interface TenantOverviewRecentApiKey {
  id: string;
  name: string;
  prefix: string | null;
  enabled: boolean;
  requestCount: number;
  lastRequest: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface TenantOverviewRecentEvent {
  id: string;
  action: string;
  category: string;
  severity: string;
  actorEmail: string | null;
  target: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface TenantOverviewDbAggregates {
  users: {
    total: number;
    verified: number;
    twoFactorEnabled: number;
    banned: number;
    authMethodDistribution: Array<{ method: string; count: number }>;
    recent: TenantOverviewRecentUser[];
  };
  sessions: {
    active: number;
    activeOAuthTokens: number;
    authEvents24h: number;
  };
  security: {
    passkeyCount: number;
    ssoProviderCount: number;
    verifiedSsoDomainCount: number;
  };
  organizations: {
    total: number;
    totalMembers: number;
    pendingInvitations: number;
    recent: TenantOverviewRecentOrganization[];
  };
  oauthClients: {
    total: number;
    active: number;
    pkceCount: number;
    recent: TenantOverviewRecentOAuthClient[];
  };
  apiKeys: {
    total: number;
    active: number;
    totalRequests: number;
    recent: TenantOverviewRecentApiKey[];
  };
  sessionDaily: DailyUtcCount[];
  tokenDaily: DailyUtcCount[];
  auditDaily: DailyUtcCount[];
  recentEvents: TenantOverviewRecentEvent[];
}

export interface IPortalTenantOverviewRepository {
  getTenantAggregates(
    tenantId: string,
    since24h: Date,
    since14d: Date,
  ): Promise<TenantOverviewDbAggregates>;
}
