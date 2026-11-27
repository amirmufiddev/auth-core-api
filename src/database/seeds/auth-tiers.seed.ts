import type { Seeder, SeederContext } from './seeder.interface';

export interface AuthTierSeedRow {
  id: string;
  code: string;
  name: string;
  description: string;
  sortOrder: number;
  isDefault: boolean;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  isPopular: boolean;
  isCustomPrice: boolean;
  maxOAuthClients: number | null;
  ctaLabel: string;
}

export function buildAuthTierRows(): AuthTierSeedRow[] {
  return [
    {
      id: 'tier_free',
      code: 'free',
      name: 'Free',
      description:
        'Tier dasar gratis untuk autentikasi inti dan maksimal 1 OAuth client.',
      sortOrder: 1,
      isDefault: true,
      monthlyPrice: 0,
      yearlyPrice: 0,
      currency: 'IDR',
      isPopular: false,
      isCustomPrice: false,
      maxOAuthClients: 1,
      ctaLabel: 'Mulai Gratis',
    },
    {
      id: 'tier_basic',
      code: 'basic',
      name: 'Basic',
      description:
        'Menambahkan 2FA, magic link, email OTP, captcha, API key, dan social login dasar.',
      sortOrder: 2,
      isDefault: false,
      monthlyPrice: 199000,
      yearlyPrice: 1910000,
      currency: 'IDR',
      isPopular: false,
      isCustomPrice: false,
      maxOAuthClients: null,
      ctaLabel: 'Pilih Basic',
    },
    {
      id: 'tier_business',
      code: 'business',
      name: 'Business',
      description:
        'Menambahkan seluruh social provider, passkey, device auth, SIWE, dan multi OAuth client.',
      sortOrder: 3,
      isDefault: false,
      monthlyPrice: 499000,
      yearlyPrice: 4790000,
      currency: 'IDR',
      isPopular: true,
      isCustomPrice: false,
      maxOAuthClients: null,
      ctaLabel: 'Pilih Business',
    },
    {
      id: 'tier_enterprise',
      code: 'enterprise',
      name: 'Enterprise',
      description:
        'Menambahkan kapabilitas enterprise penuh termasuk SSO, SCIM, MCP, Agent Auth, dan OpenAPI.',
      sortOrder: 4,
      isDefault: false,
      monthlyPrice: 0,
      yearlyPrice: 0,
      currency: 'IDR',
      isPopular: false,
      isCustomPrice: true,
      maxOAuthClients: null,
      ctaLabel: 'Hubungi Sales',
    },
  ];
}

export const authTiersSeeder: Seeder = {
  name: 'auth-tiers',
  async run({ pool }: SeederContext): Promise<void> {
    const tiers = buildAuthTierRows();

    for (const tier of tiers) {
      await pool.query(
        `
        INSERT INTO "auth_tiers" (
          "id",
          "code",
          "name",
          "description",
          "sort_order",
          "is_default",
          "monthly_price",
          "yearly_price",
          "currency",
          "is_popular",
          "is_custom_price",
          "max_oauth_clients",
          "cta_label",
          "created_at",
          "updated_at"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now(), now())
        ON CONFLICT ("id") DO UPDATE
          SET "code" = EXCLUDED.code,
              "name" = EXCLUDED.name,
              "description" = EXCLUDED.description,
              "sort_order" = EXCLUDED.sort_order,
              "is_default" = EXCLUDED.is_default,
              "monthly_price" = EXCLUDED.monthly_price,
              "yearly_price" = EXCLUDED.yearly_price,
              "currency" = EXCLUDED.currency,
              "is_popular" = EXCLUDED.is_popular,
              "is_custom_price" = EXCLUDED.is_custom_price,
              "max_oauth_clients" = EXCLUDED.max_oauth_clients,
              "cta_label" = EXCLUDED.cta_label,
              "updated_at" = now();
        `,
        [
          tier.id,
          tier.code,
          tier.name,
          tier.description,
          tier.sortOrder,
          tier.isDefault,
          tier.monthlyPrice,
          tier.yearlyPrice,
          tier.currency,
          tier.isPopular,
          tier.isCustomPrice,
          tier.maxOAuthClients,
          tier.ctaLabel,
        ],
      );
    }
  },
};
