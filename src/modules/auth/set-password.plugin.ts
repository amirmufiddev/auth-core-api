import { createRequire } from 'node:module';
import { APIError } from 'better-auth';
import {
  createAuthEndpoint,
  sensitiveSessionMiddleware,
} from 'better-auth/api';
import {
  WEAK_PASSWORD_ERROR,
  firstUnmetPasswordRequirement,
} from './password-policy.util';

const requireFromBetterAuth = createRequire(require.resolve('better-auth'));
const z = requireFromBetterAuth('zod') as {
  object: (shape: { newPassword: unknown }) => any;
  string: () => unknown;
};

export const SET_PASSWORD_PATH = '/set-password';

/** Default Have I Been Pwned paths, plus the initial credential password route. */
export const PASSWORD_COMPROMISE_PATHS = [
  '/sign-up/email',
  '/change-password',
  '/reset-password',
  '/email-otp/reset-password',
  '/phone-number/reset-password',
  '/admin/create-user',
  '/admin/set-user-password',
  SET_PASSWORD_PATH,
];

export const CREDENTIAL_PASSWORD_ALREADY_SET =
  'Kata sandi sudah diatur. Gunakan ubah kata sandi.';

type CredentialAccount = {
  id: string;
  password?: string | null;
};

export async function applyInitialCredentialPassword(input: {
  userId: string;
  passwordHash: string;
  findCredentialAccount: (userId: string) => Promise<CredentialAccount | null>;
  linkAccount: (account: {
    userId: string;
    providerId: 'credential';
    accountId: string;
    password: string;
  }) => Promise<unknown>;
  updateAccount: (id: string, data: { password: string }) => Promise<unknown>;
}): Promise<void> {
  const account = await input.findCredentialAccount(input.userId);
  if (!account) {
    await input.linkAccount({
      userId: input.userId,
      providerId: 'credential',
      accountId: input.userId,
      password: input.passwordHash,
    });
    return;
  }

  if (!account.password) {
    await input.updateAccount(account.id, { password: input.passwordHash });
    return;
  }

  throw new APIError('BAD_REQUEST', {
    message: CREDENTIAL_PASSWORD_ALREADY_SET,
    code: 'PASSWORD_ALREADY_SET',
  });
}

export function buildSetPasswordPlugin() {
  return {
    id: 'tenauth-set-password',
    endpoints: {
      setCredentialPassword: createAuthEndpoint(
        SET_PASSWORD_PATH,
        {
          method: 'POST',
          body: z.object({
            newPassword: z.string(),
          }),
          use: [sensitiveSessionMiddleware],
        },
        async (ctx) => {
          if (!ctx.context.options.emailAndPassword?.enabled) {
            throw new APIError('BAD_REQUEST', {
              message: 'Login email dan kata sandi sedang dinonaktifkan.',
            });
          }

          const newPassword = ctx.body.newPassword;
          const minPasswordLength =
            ctx.context.password?.config?.minPasswordLength ?? 8;
          const maxPasswordLength =
            ctx.context.password?.config?.maxPasswordLength ?? 128;
          const violation = firstUnmetPasswordRequirement(newPassword, {
            minLength: minPasswordLength,
            maxLength: maxPasswordLength,
          });
          if (violation) {
            throw new APIError('BAD_REQUEST', {
              message: violation,
              code: WEAK_PASSWORD_ERROR,
            });
          }

          const session = ctx.context.session;
          const passwordHash = await ctx.context.password.hash(newPassword);
          await applyInitialCredentialPassword({
            userId: session.user.id,
            passwordHash,
            findCredentialAccount: (userId) =>
              ctx.context.internalAdapter.findCredentialAccount(userId),
            linkAccount: (account) =>
              ctx.context.internalAdapter.linkAccount(account),
            updateAccount: (id, data) =>
              ctx.context.internalAdapter.updateAccount(id, data),
          });

          return ctx.json({ status: true });
        },
      ),
    },
  };
}
