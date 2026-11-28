import { resolveAbsoluteAssetUrl } from './asset-url.util';

describe('resolveAbsoluteAssetUrl', () => {
  it('should return undefined for empty values', () => {
    expect(
      resolveAbsoluteAssetUrl(null, 'https://api.example.com'),
    ).toBeUndefined();
    expect(
      resolveAbsoluteAssetUrl('', 'https://api.example.com'),
    ).toBeUndefined();
    expect(
      resolveAbsoluteAssetUrl(undefined, 'https://api.example.com'),
    ).toBeUndefined();
  });

  it('should return absolute URL unchanged when it is a safe http/https URL', () => {
    expect(
      resolveAbsoluteAssetUrl(
        'https://cdn.example.com/logo.webp',
        'https://api.example.com',
      ),
    ).toBe('https://cdn.example.com/logo.webp');
    expect(
      resolveAbsoluteAssetUrl(
        'http://cdn.example.com/logo.webp',
        'https://api.example.com',
      ),
    ).toBe('http://cdn.example.com/logo.webp');
  });

  it('should prepend baseUrl for relative paths', () => {
    expect(
      resolveAbsoluteAssetUrl('/uploads/logo.webp', 'https://api.example.com'),
    ).toBe('https://api.example.com/uploads/logo.webp');
    expect(
      resolveAbsoluteAssetUrl('uploads/logo.webp', 'https://api.example.com/'),
    ).toBe('https://api.example.com/uploads/logo.webp');
  });

  it('should return undefined when baseUrl is empty/undefined and path is relative', () => {
    expect(
      resolveAbsoluteAssetUrl('/uploads/logo.webp', undefined),
    ).toBeUndefined();
    expect(resolveAbsoluteAssetUrl('/uploads/logo.webp', null)).toBeUndefined();
    expect(resolveAbsoluteAssetUrl('/uploads/logo.webp', '')).toBeUndefined();
    expect(resolveAbsoluteAssetUrl('uploads/logo.webp', '')).toBeUndefined();
  });

  it('should still resolve absolute http/https URLs when baseUrl is empty/undefined', () => {
    expect(
      resolveAbsoluteAssetUrl('https://cdn.example.com/logo.webp', undefined),
    ).toBe('https://cdn.example.com/logo.webp');
    expect(
      resolveAbsoluteAssetUrl('https://cdn.example.com/logo.webp', null),
    ).toBe('https://cdn.example.com/logo.webp');
    expect(
      resolveAbsoluteAssetUrl('https://cdn.example.com/logo.webp', ''),
    ).toBe('https://cdn.example.com/logo.webp');
  });

  it('should return undefined when resolved relative URL is not a safe http/https URL', () => {
    // Base URL must itself be a safe http/https URL; otherwise resolution
    // produces an unsafe value and we reject it.
    expect(
      resolveAbsoluteAssetUrl('/uploads/logo.webp', 'not-a-valid-url'),
    ).toBeUndefined();
    expect(
      resolveAbsoluteAssetUrl('/uploads/logo.webp', 'javascript:alert(1)'),
    ).toBeUndefined();
  });
});
