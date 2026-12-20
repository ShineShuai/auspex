const MAX_VERSION = 9999;

/**
 * The version of the calculation conventions (`CONVENTIONS_VERSION`) that made the link.
 * undefined = absent (a link from before it existed), null = invalid (reject the link).
 */
export function parseConventions(x: unknown): number | undefined | null {
  if (x === undefined) return undefined;
  return typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= MAX_VERSION ? x : null;
}
