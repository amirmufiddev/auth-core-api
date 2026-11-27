ALTER TABLE "auth_tiers" ADD COLUMN IF NOT EXISTS "monthly_price" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "auth_tiers" ADD COLUMN IF NOT EXISTS "yearly_price" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "auth_tiers" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'IDR' NOT NULL;
--> statement-breakpoint
ALTER TABLE "auth_tiers" ADD COLUMN IF NOT EXISTS "is_popular" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "auth_tiers" ADD COLUMN IF NOT EXISTS "is_custom_price" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "auth_tiers" ADD COLUMN IF NOT EXISTS "max_oauth_clients" integer;
--> statement-breakpoint
ALTER TABLE "auth_tiers" ADD COLUMN IF NOT EXISTS "cta_label" text;
--> statement-breakpoint
UPDATE "auth_tiers"
SET "monthly_price" = 0,
    "yearly_price" = 0,
    "currency" = 'IDR',
    "is_popular" = false,
    "is_custom_price" = false,
    "max_oauth_clients" = 1,
    "cta_label" = 'Mulai Gratis'
WHERE "id" = 'tier_free';
--> statement-breakpoint
UPDATE "auth_tiers"
SET "monthly_price" = 199000,
    "yearly_price" = 1910000,
    "currency" = 'IDR',
    "is_popular" = false,
    "is_custom_price" = false,
    "max_oauth_clients" = NULL,
    "cta_label" = 'Pilih Basic'
WHERE "id" = 'tier_basic';
--> statement-breakpoint
UPDATE "auth_tiers"
SET "monthly_price" = 499000,
    "yearly_price" = 4790000,
    "currency" = 'IDR',
    "is_popular" = true,
    "is_custom_price" = false,
    "max_oauth_clients" = NULL,
    "cta_label" = 'Pilih Business'
WHERE "id" = 'tier_business';
--> statement-breakpoint
UPDATE "auth_tiers"
SET "monthly_price" = 0,
    "yearly_price" = 0,
    "currency" = 'IDR',
    "is_popular" = false,
    "is_custom_price" = true,
    "max_oauth_clients" = NULL,
    "cta_label" = 'Hubungi Sales'
WHERE "id" = 'tier_enterprise';
