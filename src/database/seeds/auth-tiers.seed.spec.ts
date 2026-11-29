import { describe, expect, it, mock } from 'bun:test';
import { authTiersSeeder, buildAuthTierRows } from './auth-tiers.seed';

describe('Auth Tiers Seeder', () => {
  it('should expose seeder name as auth-tiers', () => {
    expect(authTiersSeeder.name).toBe('auth-tiers');
  });

  it('should produce exactly 4 tiers (Free, Basic, Business, Enterprise) without Pro', () => {
    const tiers = buildAuthTierRows();

    expect(tiers).toHaveLength(4);
    expect(tiers.map((t) => t.id)).toEqual([
      'tier_free',
      'tier_basic',
      'tier_business',
      'tier_enterprise',
    ]);
    expect(tiers.map((t) => t.name)).toEqual([
      'Free',
      'Basic',
      'Business',
      'Enterprise',
    ]);
    expect(tiers.map((t) => t.code)).toEqual([
      'free',
      'basic',
      'business',
      'enterprise',
    ]);
    expect(tiers.some((t) => t.name.toLowerCase() === 'pro')).toBe(false);
    expect(tiers.find((t) => t.id === 'tier_free')?.isDefault).toBe(true);
    expect(tiers.find((t) => t.id === 'tier_free')?.monthlyPrice).toBe(0);
    expect(tiers.find((t) => t.id === 'tier_free')?.maxOAuthClients).toBe(1);
    expect(tiers.find((t) => t.id === 'tier_business')?.isPopular).toBe(true);
    expect(tiers.find((t) => t.id === 'tier_enterprise')?.isCustomPrice).toBe(
      true,
    );
    expect(
      tiers.filter((t) => t.id !== 'tier_free').every((t) => !t.isDefault),
    ).toBe(true);
  });

  it('inserts the 4 bootstrap tiers only when auth_tiers is empty', async () => {
    const calls: Array<{ sql: string; params: unknown[] }> = [];
    const queryMock = mock((sql: string, params: unknown[] = []) => {
      calls.push({ sql, params });
      if (sql.includes('SELECT COUNT')) {
        return Promise.resolve({ rows: [{ count: 0 }] });
      }
      return Promise.resolve({ rows: [] });
    });

    await authTiersSeeder.run({
      db: {} as any,
      pool: { query: queryMock } as any,
    });

    const inserts = calls.filter((call) =>
      call.sql.includes('INSERT INTO "auth_tiers"'),
    );
    expect(inserts).toHaveLength(4);
    expect(inserts.some((call) => call.sql.includes('DO UPDATE'))).toBe(false);
    expect(inserts.map((call) => call.params[0])).toEqual([
      'tier_free',
      'tier_basic',
      'tier_business',
      'tier_enterprise',
    ]);
  });

  it('does not write when auth_tiers already has a row', async () => {
    const calls: Array<{ sql: string }> = [];
    const queryMock = mock((sql: string) => {
      calls.push({ sql });
      return Promise.resolve({ rows: [{ count: 2 }] });
    });

    await authTiersSeeder.run({
      db: {} as any,
      pool: { query: queryMock } as any,
    });

    expect(calls.some((call) => call.sql.includes('INSERT INTO "auth_tiers"'))).toBe(
      false,
    );
  });
});
