import type { TimeRules } from './pillars';

/** Bump when a default convention changes; shared links keep the version they were made with. */
export const CONVENTIONS_VERSION = 1;

export const DEFAULT_RULES: TimeRules = { solar: 'true', rollover: '23' };

/** JSON with object keys sorted, so equal values always serialize identically. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

// cyrb53: small non-cryptographic 53-bit hash; the profile ID is an identifier, not a secret.
function cyrb53(str: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** Short stable ID of a rule profile (conventions version + rules), shown in the UI and exports. */
export function profileId(rules: TimeRules, version = CONVENTIONS_VERSION): string {
  const hash = cyrb53(canonicalJson({ v: version, rules }));
  return hash.toString(36).padStart(11, '0').slice(0, 8);
}
