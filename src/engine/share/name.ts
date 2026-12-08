import { isRecord } from './util';

/**
 * The name being scored. Owner: Dev B. Add optional fields (validated, bounded) as needed; the
 * name-score module weights travel in the module selection, not here.
 */
export interface SharedName {
  surname: string;
  given: string;
}

const MAX_CHARS = 8; // code points per part: far more than any real name
// biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting control characters is the point
const CONTROL = /[\u0000-\u001f\u007f]/;

const okPart = (x: unknown): x is string =>
  typeof x === 'string' && x.length > 0 && [...x].length <= MAX_CHARS && !CONTROL.test(x);

/** undefined = absent, null = invalid (the whole link is then rejected). */
export function parseName(x: unknown): SharedName | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x) || !okPart(x.surname) || !okPart(x.given)) return null;
  return { surname: x.surname, given: x.given };
}
