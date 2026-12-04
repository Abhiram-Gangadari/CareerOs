/**
 * Strips disallowed ASCII control characters and HTML angle brackets from user-entered text
 * while preserving normal punctuation, newlines, and tabs.
 */
export function sanitizeText(input: string): string {
  if (typeof input !== 'string') return '';
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const isDisallowedControl =
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127;
    const ch = input[i];
    if (!isDisallowedControl && ch !== '<' && ch !== '>') {
      out += ch;
    }
  }
  return out;
}

/**
 * Validates that an external link uses only http: or https: protocols,
 * blocking javascript:, data:, vbscript:, or malformed URIs.
 */
export function isSafeExternalUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Returns a safe external URL or '#' when invalid/unsafe.
 */
export function toSafeExternalUrl(url: string | undefined): string {
  if (!url) return '#';
  return isSafeExternalUrl(url) ? url.trim() : '#';
}

/**
 * Safely parses a JSON string (such as persisted localStorage payloads),
 * returning the provided fallback if parsing fails or the optional validator rejects it.
 */
export function safeJsonParse<T>(
  raw: string | null,
  fallback: T,
  validator?: (value: unknown) => value is T
): T {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    if (validator && !validator(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}
