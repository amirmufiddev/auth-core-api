import {
  allowInsecureOAuthRedirectUri,
  isOAuthHttpRedirectAllowedInCurrentEnv,
} from './oauth-dev-redirect.util';

describe('oauth-dev-redirect.util', () => {
  it('should allow http redirects only in development and test', () => {
    expect(isOAuthHttpRedirectAllowedInCurrentEnv('development')).toBe(true);
    expect(isOAuthHttpRedirectAllowedInCurrentEnv('test')).toBe(true);
    expect(isOAuthHttpRedirectAllowedInCurrentEnv('production')).toBe(false);
  });

  it('should reject http URLs with embedded credentials', () => {
    expect(
      allowInsecureOAuthRedirectUri(new URL('http://localhost:3100/callback')),
    ).toBe(true);
    expect(
      allowInsecureOAuthRedirectUri(
        new URL('http://user:pass@localhost:3100/callback'),
      ),
    ).toBe(false);
    expect(
      allowInsecureOAuthRedirectUri(new URL('https://localhost/callback')),
    ).toBe(false);
  });
});