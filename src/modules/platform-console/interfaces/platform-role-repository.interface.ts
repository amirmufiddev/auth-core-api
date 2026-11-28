import type { TenAuthRoleRow } from '@/database/schema';

export const PLATFORM_ROLE_REPOSITORY_TOKEN = Symbol(
  'PLATFORM_ROLE_REPOSITORY_TOKEN',
);

export interface IPlatformRoleRepository {
  listAll(): Promise<TenAuthRoleRow[]>;
  findById(id: string): Promise<TenAuthRoleRow | null>;
  findBySlug(slug: string): Promise<TenAuthRoleRow | null>;
  create(input: {
    id: string;
    name: string;
    slug: string;
    description: string;
  }): Promise<TenAuthRoleRow>;
  update(
    id: string,
    patch: {
      name: string;
      description: string;
      permissions: Record<string, string[]>;
    },
  ): Promise<TenAuthRoleRow>;
  deleteById(id: string): Promise<void>;
}
