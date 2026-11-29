import {
  getVerificationResendRemainingSeconds,
  markVerificationEmailSent,
  resetVerificationResendCooldownForTests,
  resolveResendCooldownSeconds,
  verificationResendKey,
} from './email-verification-resend.plugin';

describe('email verification resend cooldown', () => {
  beforeEach(() => {
    resetVerificationResendCooldownForTests();
  });

  it('uses 60 seconds when the setting is missing or invalid', () => {
    expect(resolveResendCooldownSeconds(undefined)).toBe(60);
    expect(resolveResendCooldownSeconds('abc')).toBe(60);
    expect(resolveResendCooldownSeconds(-5)).toBe(60);
  });

  it('keeps an explicit zero cooldown', () => {
    expect(resolveResendCooldownSeconds(0, 0)).toBe(0);
  });

  it('blocks a resend until the configured wait elapses', () => {
    const key = verificationResendKey('tenant-a', 'User@Example.com');
    const sentAt = Date.parse('2026-11-29T03:00:00.000Z');
    markVerificationEmailSent(key, sentAt);

    expect(
      getVerificationResendRemainingSeconds(key, 60, sentAt + 15_000),
    ).toBe(45);
    expect(
      getVerificationResendRemainingSeconds(key, 60, sentAt + 60_000),
    ).toBe(0);
    expect(
      getVerificationResendRemainingSeconds(
        verificationResendKey('tenant-b', 'user@example.com'),
        60,
        sentAt + 1_000,
      ),
    ).toBe(0);
  });
});
