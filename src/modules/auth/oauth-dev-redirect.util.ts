/**
 * Di development/test, oidc-confidential (web) boleh pakai redirect http://
 * (Better Auth: allowInsecureRedirectUri). Production tetap HTTPS.
 */
export function isOAuthHttpRedirectAllowedInCurrentEnv(
  nodeEnv: string | undefined,
): boolean {
  const env = nodeEnv ?? process.env.NODE_ENV ?? 'development';
  return env === 'development' || env === 'test';
}

/** Tanpa kredensial di URL — menutup http://user:pass@host bypass. */
export function allowInsecureOAuthRedirectUri(url: URL): boolean {
  if (url.protocol !== 'http:') return false;
  return url.username.length === 0 && url.password.length === 0;
}