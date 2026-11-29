import { APIError } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import {
  WEAK_PASSWORD_ERROR,
  type PasswordBounds,
  firstUnmetPasswordRequirement,
} from './password-policy.util';

const NEW_PASSWORD_BODY_FIELD: Record<string, 'password' | 'newPassword'> = {
  '/sign-up/email': 'password',
  '/change-password': 'newPassword',
  '/reset-password': 'newPassword',
  '/email-otp/reset-password': 'password',
  '/phone-number/reset-password': 'password',
  '/admin/create-user': 'password',
  '/admin/set-user-password': 'newPassword',
  '/set-password': 'newPassword',
};

function isNewPasswordEndpoint(path: string | undefined): boolean {
  return Boolean(path && path in NEW_PASSWORD_BODY_FIELD);
}

function readNewPasswordFromBody(
  path: string | undefined,
  body: unknown,
): string | undefined {
  if (!path || typeof body !== 'object' || body === null) {
    return undefined;
  }
  const field = NEW_PASSWORD_BODY_FIELD[path];
  if (!field) {
    return undefined;
  }
  const value = (body as Record<string, unknown>)[field];
  return typeof value === 'string' ? value : undefined;
}

export function buildStrongPasswordPlugin(bounds: PasswordBounds) {
  const resolvedBounds: Required<PasswordBounds> = {
    minLength: bounds.minLength ?? 8,
    maxLength: bounds.maxLength ?? 128,
  };

  return {
    id: 'tenauth-strong-password',
    hooks: {
      before: [
        {
          matcher: (ctx: { path?: string }) =>
            isNewPasswordEndpoint(ctx.path),
          handler: createAuthMiddleware(async (ctx) => {
            const password = readNewPasswordFromBody(ctx.path, ctx.body);
            if (password === undefined || password.length === 0) {
              return;
            }

            const violation = firstUnmetPasswordRequirement(
              password,
              resolvedBounds,
            );
            if (violation) {
              throw new APIError('BAD_REQUEST', {
                code: WEAK_PASSWORD_ERROR,
                message: violation,
              });
            }
          }),
        },
      ],
    },
  };
}