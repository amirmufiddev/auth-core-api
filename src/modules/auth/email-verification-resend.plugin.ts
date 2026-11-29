import { APIError } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';

export const VERIFICATION_RESEND_COOLDOWN_ERROR =
  'VERIFICATION_RESEND_COOLDOWN';

const sentAtByKey = new Map<string, number>();

export function resolveResendCooldownSeconds(
  raw: unknown,
  fallback = 60,
): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.min(86_400, Math.floor(parsed));
}

export function verificationResendKey(
  tenantId: string | null | undefined,
  email: string,
): string {
  const scope = tenantId?.trim() || 'platform';
  return `${scope}:${email.trim().toLowerCase()}`;
}

export function markVerificationEmailSent(
  key: string,
  now = Date.now(),
): void {
  sentAtByKey.set(key, now);
}

export function getVerificationResendRemainingSeconds(
  key: string,
  cooldownSeconds: number,
  now = Date.now(),
): number {
  if (cooldownSeconds <= 0) return 0;
  const sentAt = sentAtByKey.get(key);
  if (!sentAt) return 0;
  const remaining = cooldownSeconds - Math.floor((now - sentAt) / 1000);
  if (remaining <= 0) {
    sentAtByKey.delete(key);
    return 0;
  }
  return remaining;
}

export function resetVerificationResendCooldownForTests(): void {
  sentAtByKey.clear();
}

export function buildEmailVerificationResendPlugin(input: {
  cooldownSeconds: number;
  tenantId?: string | null;
}) {
  const cooldownSeconds = resolveResendCooldownSeconds(input.cooldownSeconds, 0);

  return {
    id: 'tenauth-email-verification-resend',
    hooks: {
      before: [
        {
          matcher: (ctx: { path?: string }) =>
            Boolean(ctx.path?.includes('send-verification-email')),
          handler: createAuthMiddleware(async (ctx) => {
            if (cooldownSeconds <= 0) return;
            const email = readEmail(ctx.body);
            if (!email) return;
            const remaining = getVerificationResendRemainingSeconds(
              verificationResendKey(input.tenantId, email),
              cooldownSeconds,
            );
            if (remaining <= 0) return;
            throw new APIError('TOO_MANY_REQUESTS', {
              code: VERIFICATION_RESEND_COOLDOWN_ERROR,
              message: `Tunggu ${remaining} detik sebelum mengirim ulang email verifikasi.`,
            });
          }),
        },
      ],
    },
  };
}

function readEmail(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const email = (body as { email?: unknown }).email;
  return typeof email === 'string' && email.trim() ? email : null;
}
