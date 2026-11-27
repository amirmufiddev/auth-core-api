import { ApiProperty } from '@nestjs/swagger';
import { BillingRecordResponseDto } from '@/modules/billing';
import { TenantResponseDto } from '@/modules/tenant';
import type { PortalOAuthClientType } from '../interfaces/portal-oauth-client-repository.interface';

export class PortalTenantOverviewQuotasDto {
  @ApiProperty({ nullable: true, example: 1 })
  maxOAuthClients!: number | null;

  @ApiProperty({ example: false })
  apiKeyAllowed!: boolean;

  @ApiProperty({ example: false })
  apiKeyEnabled!: boolean;
}

export class PortalTenantOverviewAuthMethodDto {
  @ApiProperty({ example: 'EMAIL' })
  method!: string;

  @ApiProperty({ example: 30 })
  count!: number;
}

export class PortalTenantOverviewRecentUserDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  emailVerified!: boolean;

  @ApiProperty()
  twoFactorEnabled!: boolean;

  @ApiProperty()
  banned!: boolean;

  @ApiProperty({ nullable: true })
  lastLoginMethod!: string | null;

  @ApiProperty()
  createdAt!: string;
}

export class PortalTenantOverviewUsersDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  verified!: number;

  @ApiProperty()
  twoFactorEnabled!: number;

  @ApiProperty()
  banned!: number;

  @ApiProperty({ type: [PortalTenantOverviewAuthMethodDto] })
  authMethodDistribution!: PortalTenantOverviewAuthMethodDto[];

  @ApiProperty({ type: [PortalTenantOverviewRecentUserDto] })
  recent!: PortalTenantOverviewRecentUserDto[];
}

export class PortalTenantOverviewActivityPointDto {
  @ApiProperty({ example: '27 Nov' })
  date!: string;

  @ApiProperty()
  signIns!: number;

  @ApiProperty()
  tokensIssued!: number;
}

export class PortalTenantOverviewSessionsDto {
  @ApiProperty()
  active!: number;

  @ApiProperty()
  activeOAuthTokens!: number;

  @ApiProperty()
  authEvents24h!: number;

  @ApiProperty({ type: [PortalTenantOverviewActivityPointDto] })
  activityTrend!: PortalTenantOverviewActivityPointDto[];
}

export class PortalTenantOverviewSecurityDto {
  @ApiProperty()
  passkeyCount!: number;

  @ApiProperty()
  ssoProviderCount!: number;

  @ApiProperty()
  verifiedSsoDomainCount!: number;
}

export class PortalTenantOverviewRecentOrganizationDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true })
  slug!: string | null;

  @ApiProperty()
  memberCount!: number;

  @ApiProperty()
  createdAt!: string;
}

export class PortalTenantOverviewOrganizationsDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  totalMembers!: number;

  @ApiProperty()
  pendingInvitations!: number;

  @ApiProperty({ type: [PortalTenantOverviewRecentOrganizationDto] })
  recent!: PortalTenantOverviewRecentOrganizationDto[];
}

export class PortalTenantOverviewRecentOAuthClientDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  clientId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: ['oidc-confidential', 'oidc-public', 'mcp-client'] })
  type!: PortalOAuthClientType;

  @ApiProperty()
  active!: boolean;

  @ApiProperty()
  pkceRequired!: boolean;

  @ApiProperty()
  redirectUriCount!: number;

  @ApiProperty()
  createdAt!: string;
}

export class PortalTenantOverviewOAuthClientsDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  active!: number;

  @ApiProperty()
  pkceCount!: number;

  @ApiProperty({ type: [PortalTenantOverviewRecentOAuthClientDto] })
  recent!: PortalTenantOverviewRecentOAuthClientDto[];
}

export class PortalTenantOverviewRecentApiKeyDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true })
  prefix!: string | null;

  @ApiProperty()
  enabled!: boolean;

  @ApiProperty()
  requestCount!: number;

  @ApiProperty({ nullable: true })
  lastRequest!: string | null;

  @ApiProperty({ nullable: true })
  expiresAt!: string | null;

  @ApiProperty()
  createdAt!: string;
}

export class PortalTenantOverviewApiKeysDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  active!: number;

  @ApiProperty()
  totalRequests!: number;

  @ApiProperty({ type: [PortalTenantOverviewRecentApiKeyDto] })
  recent!: PortalTenantOverviewRecentApiKeyDto[];
}

export class PortalTenantOverviewFeatureCategoryDto {
  @ApiProperty()
  category!: string;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  allowedInTier!: number;

  @ApiProperty()
  enabled!: number;

  @ApiProperty()
  missingSecrets!: number;
}

export class PortalTenantOverviewAttentionFeatureDto {
  @ApiProperty()
  featureCode!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: [String] })
  missingSecretKeys!: string[];
}

export class PortalTenantOverviewFeaturesDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  allowedInTier!: number;

  @ApiProperty()
  enabled!: number;

  @ApiProperty()
  missingSecretsCount!: number;

  @ApiProperty({ type: [PortalTenantOverviewFeatureCategoryDto] })
  categories!: PortalTenantOverviewFeatureCategoryDto[];

  @ApiProperty({ type: [PortalTenantOverviewAttentionFeatureDto] })
  attentionFeatures!: PortalTenantOverviewAttentionFeatureDto[];
}

export class PortalTenantOverviewRbacDto {
  @ApiProperty()
  roleTemplateCount!: number;

  @ApiProperty()
  permissionCount!: number;

  @ApiProperty()
  resourceCount!: number;
}

export class PortalTenantOverviewBillingDto {
  @ApiProperty()
  totalRecords!: number;

  @ApiProperty({ type: [BillingRecordResponseDto] })
  recentRecords!: BillingRecordResponseDto[];
}

export class PortalTenantOverviewRecentAuditEventDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  action!: string;

  @ApiProperty()
  category!: string;

  @ApiProperty()
  severity!: string;

  @ApiProperty({ nullable: true })
  actorEmail!: string | null;

  @ApiProperty({ nullable: true })
  target!: string | null;

  @ApiProperty({ nullable: true })
  ipAddress!: string | null;

  @ApiProperty()
  createdAt!: string;
}

export class PortalTenantOverviewAuditLogsDto {
  @ApiProperty({ type: [PortalTenantOverviewRecentAuditEventDto] })
  recent!: PortalTenantOverviewRecentAuditEventDto[];
}

export class PortalTenantOverviewResponse {
  @ApiProperty({ type: TenantResponseDto })
  tenant!: TenantResponseDto;

  @ApiProperty({ type: PortalTenantOverviewQuotasDto })
  quotas!: PortalTenantOverviewQuotasDto;

  @ApiProperty({ type: PortalTenantOverviewUsersDto })
  users!: PortalTenantOverviewUsersDto;

  @ApiProperty({ type: PortalTenantOverviewSessionsDto })
  sessions!: PortalTenantOverviewSessionsDto;

  @ApiProperty({ type: PortalTenantOverviewSecurityDto })
  security!: PortalTenantOverviewSecurityDto;

  @ApiProperty({ type: PortalTenantOverviewOrganizationsDto })
  organizations!: PortalTenantOverviewOrganizationsDto;

  @ApiProperty({ type: PortalTenantOverviewOAuthClientsDto })
  oauthClients!: PortalTenantOverviewOAuthClientsDto;

  @ApiProperty({ type: PortalTenantOverviewApiKeysDto })
  apiKeys!: PortalTenantOverviewApiKeysDto;

  @ApiProperty({ type: PortalTenantOverviewFeaturesDto })
  features!: PortalTenantOverviewFeaturesDto;

  @ApiProperty({ type: PortalTenantOverviewRbacDto })
  rbac!: PortalTenantOverviewRbacDto;

  @ApiProperty({ type: PortalTenantOverviewBillingDto })
  billing!: PortalTenantOverviewBillingDto;

  @ApiProperty({ type: PortalTenantOverviewAuditLogsDto })
  auditLogs!: PortalTenantOverviewAuditLogsDto;
}
