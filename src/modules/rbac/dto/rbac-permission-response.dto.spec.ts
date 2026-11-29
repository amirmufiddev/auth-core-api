import { describe, expect, it } from 'bun:test';
import type { RbacPermission } from '@/database/schema';
import { RbacPermissionResponseDto } from './rbac-permission-response.dto';

function row(overrides: Partial<RbacPermission> = {}): RbacPermission {
  return {
    id: 'id-1',
    tenantId: 'ten_1',
    tenantScope: 'ten_1',
    resource: 'member',
    action: 'read',
    actionDisplayName: 'Lihat anggota',
    actionDescription: null,
    resourceDisplayName: 'Anggota',
    resourceDescription: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  } as RbacPermission;
}

describe('RbacPermissionResponseDto.fromEntity', () => {
  it('sets system true for a default catalog permission', () => {
    const dto = RbacPermissionResponseDto.fromEntity(row());
    expect(dto.system).toBe(true);
    expect(dto.code).toBe('member:read');
  });

  it('sets system false for a custom permission', () => {
    const dto = RbacPermissionResponseDto.fromEntity(
      row({ resource: 'invoice', action: 'export' }),
    );
    expect(dto.system).toBe(false);
    expect(dto.code).toBe('invoice:export');
  });
});