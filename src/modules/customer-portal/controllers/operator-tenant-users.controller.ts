import { Controller, Get, Param, Query, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePlatformPermission } from '@/modules/rbac';
import { TenantService } from '@/modules/tenant';
import {
  ListPortalTenantUsersQueryDto,
  PortalTenantUserResponseDto,
} from '../dto/customer-portal.dto';
import { PortalTenantOverviewResponse } from '../dto/portal-tenant-overview.dto';
import { PortalTenantOverviewService } from '../services/portal-tenant-overview.service';
import { PortalTenantUsersService } from '../services/portal-tenant-users.service';

@ApiTags('Operator / Aplikasi')
@ApiBearerAuth()
@Controller({ path: 'api/admin/tenants', version: VERSION_NEUTRAL })
export class OperatorTenantUsersController {
  constructor(
    private readonly tenantService: TenantService,
    private readonly portalTenantUsersService: PortalTenantUsersService,
    private readonly portalTenantOverviewService: PortalTenantOverviewService,
  ) {}

  @Get(':tenantId/overview')
  @RequirePlatformPermission('tenant:read')
  @ApiOperation({
    summary: 'Ringkasan metrik dan kesiapan aplikasi untuk operator platform',
  })
  async getTenantOverview(
    @Param('tenantId') tenantId: string,
  ): Promise<PortalTenantOverviewResponse> {
    return this.portalTenantOverviewService.getOverview(tenantId);
  }

  @Get(':tenantId/users')
  @RequirePlatformPermission('user:read')
  @ApiOperation({
    summary: 'Daftar user terisolasi milik aplikasi untuk operator platform',
  })
  async listTenantUsers(
    @Param('tenantId') tenantId: string,
    @Query() query: ListPortalTenantUsersQueryDto,
  ): Promise<{
    items: PortalTenantUserResponseDto[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    await this.tenantService.getTenantById(tenantId);
    return this.portalTenantUsersService.listTenantUsers(tenantId, query);
  }
}
