import { describe, expect, it } from 'bun:test';
import {
  assertStrongPassword,
  firstUnmetPasswordRequirement,
  isStrongPassword,
  WEAK_PASSWORD_ERROR,
} from './password-policy.util';

describe('password-policy.util', () => {
  it('should reject password without uppercase', () => {
    expect(isStrongPassword('validpass1!')).toBe(false);
    expect(firstUnmetPasswordRequirement('validpass1!')).toMatch(/huruf besar/i);
  });

  it('should accept strong password', () => {
    expect(isStrongPassword('Validpass12!')).toBe(true);
  });

  it('should throw with WEAK_PASSWORD_ERROR code from assertStrongPassword', () => {
    try {
      assertStrongPassword('short1!');
      expect.unreachable('expected throw');
    } catch (err) {
      expect(err).toBeInstanceOf(Error);
      expect((err as Error & { code?: string }).code).toBe(WEAK_PASSWORD_ERROR);
    }
  });
});