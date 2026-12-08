import { describe, expect, it } from 'vitest';

import { safeNextPath } from '../../lib/auth/next-path';

describe('safeNextPath', () => {
  it('allows same-origin paths with queries and fragments', () => {
    expect(safeNextPath('/results?filters=cashback#cards')).toBe(
      '/results?filters=cashback#cards',
    );
  });

  it.each([
    '/results',
    '/results?mode=survey&filters=a,b#top',
    '/account/card-requests',
  ])('keeps local next value %s', (value) => {
    expect(safeNextPath(value)).toBe(value);
  });

  it.each([
    'https://example.com/results',
    '//example.com/results',
    'javascript:alert(1)',
    '\\\\example.com/results',
  ])('rejects unsafe next value %s', (value) => {
    expect(safeNextPath(value)).toBe('/results');
  });

  it.each([
    '/.//evil.com',
    '/..//evil.com',
    '/%2e//evil.com',
    '/a/..//evil.com',
    '/\t/evil.com',
    '/\n/evil.com',
    '/./\\evil.com',
  ])('falls back for unsafe next value %j', (value) => {
    expect(safeNextPath(value)).toBe('/results');
  });

  it.each([undefined, null, '', 42])(
    'falls back for invalid next value %j',
    (value) => {
      expect(safeNextPath(value)).toBe('/results');
    },
  );

  it('returns the custom fallback when supplied', () => {
    expect(safeNextPath('', '/account/card-requests')).toBe(
      '/account/card-requests',
    );
  });
});
