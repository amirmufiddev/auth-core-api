import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { clampZeroBasedPagination } from '@/common/dto/pagination.helper';
import { DRIZZLE } from '@/database/database.constants';
import * as schema from '@/database/schema';
import type {
  ITenantRepository,
  ListTenantsQuery,
  NewTenantRow,
  TenantRow,
  UpdateTenantRepoOptions,
} from '../interfaces/tenant-repository.interface';

@Injectable()
export class TenantRepository implements ITenantRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async findById(id: string): Promise<TenantRow | null> {
    const [found] = await this.db
      .select({
        tenant: schema.tenant,
        ownerName: schema.user.name,
        ownerEmail: schema.user.email,
      })
      .from(schema.tenant)
      .leftJoin(schema.user, eq(schema.tenant.ownerUserId, schema.user.id))
      .where(eq(schema.tenant.id, id))
      .limit(1);
    if (!found) return null;
    return {
      ...found.tenant,
      ownerName: found.ownerName ?? null,
      ownerEmail: found.ownerEmail ?? null,
    };
  }

  async findBySlug(slug: string): Promise<TenantRow | null> {
    const [found] = await this.db
      .select()
      .from(schema.tenant)
      .where(eq(schema.tenant.slug, slug))
      .limit(1);
    return found ?? null;
  }

  async listPaginated(
    query: ListTenantsQuery,
  ): Promise<{ items: TenantRow[]; total: number }> {
    const conditions: SQL[] = [];
    const trimmedSearch = query.search?.trim();

    if (trimmedSearch) {
      const pattern = `%${trimmedSearch}%`;
      conditions.push(
        or(
          ilike(schema.tenant.name, pattern),
          ilike(schema.tenant.slug, pattern),
        )!,
      );
    }

    if (query.status) {
      conditions.push(eq(schema.tenant.status, query.status));
    }

    if (query.tierId?.trim()) {
      conditions.push(eq(schema.tenant.tierId, query.tierId.trim()));
    }

    if (query.ownerUserId !== undefined) {
      conditions.push(eq(schema.tenant.ownerUserId, query.ownerUserId.trim()));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const { pageSize, offset } = clampZeroBasedPagination(
      query.page,
      query.pageSize,
    );

    const [rows, countRows] = await Promise.all([
      this.db
        .select({
          tenant: schema.tenant,
          ownerName: schema.user.name,
          ownerEmail: schema.user.email,
        })
        .from(schema.tenant)
        .leftJoin(schema.user, eq(schema.tenant.ownerUserId, schema.user.id))
        .where(whereClause)
        .orderBy(desc(schema.tenant.createdAt))
        .limit(pageSize)
        .offset(offset),
      this.db.select({ total: count() }).from(schema.tenant).where(whereClause),
    ]);

    return {
      items: rows.map((row) => ({
        ...row.tenant,
        ownerName: row.ownerName ?? null,
        ownerEmail: row.ownerEmail ?? null,
      })),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async create(data: NewTenantRow): Promise<TenantRow> {
    const [created] = await this.db
      .insert(schema.tenant)
      .values(data)
      .returning();
    return created;
  }

  async update(
    id: string,
    patch: Partial<TenantRow>,
    options?: UpdateTenantRepoOptions,
  ): Promise<TenantRow> {
    const setValues = options?.bumpConfigVersion
      ? {
          ...patch,
          configVersion: sql`${schema.tenant.configVersion} + 1`,
        }
      : patch;

    const [updated] = await this.db
      .update(schema.tenant)
      .set(setValues)
      .where(eq(schema.tenant.id, id))
      .returning();
    return updated;
  }

  async incrementConfigVersion(id: string): Promise<number> {
    const [updated] = await this.db
      .update(schema.tenant)
      .set({
        configVersion: sql`${schema.tenant.configVersion} + 1`,
      })
      .where(eq(schema.tenant.id, id))
      .returning({ configVersion: schema.tenant.configVersion });
    return updated?.configVersion ?? 1;
  }

  async tierExists(tierId: string): Promise<boolean> {
    const [found] = await this.db
      .select({ id: schema.authTiers.id })
      .from(schema.authTiers)
      .where(eq(schema.authTiers.id, tierId))
      .limit(1);
    return Boolean(found);
  }

  async findDefaultTier(): Promise<{ id: string } | null> {
    const [row] = await this.db
      .select({ id: schema.authTiers.id })
      .from(schema.authTiers)
      .where(eq(schema.authTiers.isDefault, true))
      .orderBy(asc(schema.authTiers.sortOrder), asc(schema.authTiers.name))
      .limit(1);
    return row ?? null;
  }
}
