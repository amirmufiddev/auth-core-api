import { describe, expect, it } from 'bun:test';
import { isDefaultOrganizationPermission } from './organization-permission.defaults';

describe('isDefaultOrganizationPermission', () => {
  it('returns true for a catalog pair', () => {
    expect(isDefaultOrganizationPermission('member', 'read')).toBe(true);
  });

  it('returns false for a code outside the catalog', () => {
    expect(isDefaultOrganizationPermission('invoice', 'export')).toBe(false);
  });

  it('returns false when only the resource matches', () => {
    expect(isDefaultOrganizationPermission('user', 'create')).toBe(false);
  });
});