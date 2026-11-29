import { pgTable, text, boolean, jsonb, timestamp } from 'drizzle-orm/pg-core';

export type RolePermissionMatrix = Record<string, string[]>;

export const tenAuthRole = pgTable('ten_auth_role', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').default('').notNull(),
  isSystem: boolean('is_system').default(false).notNull(),
  permissions: jsonb('permissions')
    .$type<RolePermissionMatrix>()
    .default({})
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export type TenAuthRoleRow = typeof tenAuthRole.$inferSelect;
export type NewTenAuthRoleRow = typeof tenAuthRole.$inferInsert;
