const FALLBACK_PATH = '/results';

export function safeNextPath(
  candidate: unknown,
  fallback = FALLBACK_PATH,
): string {
  if (
    typeof candidate !== 'string' ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.startsWith('/\\') ||
    candidate.includes('\\')
  ) {
    return fallback;
  }

  try {
    const base = new URL('https://credit-card-match.local');
    const resolved = new URL(candidate, base);
    const path = `${resolved.pathname}${resolved.search}${resolved.hash}`;
    if (
      resolved.origin !== base.origin ||
      !path.startsWith('/') ||
      path.startsWith('//') ||
      path.startsWith('/\\') ||
      /\p{Cc}/u.test(path)
    ) {
      return fallback;
    }
    return path;
  } catch {
    return fallback;
  }
}
