/** Readers of the saved name-page settings. */
import { DEFAULT_SUGGEST, type SuggestOptions } from '../../engine/name';
import { isRecord } from '../../engine/share';

const MAX_COUNT = 30; // what the count field allows

const oneOf = <T>(x: unknown, values: readonly T[], fallback: T): T =>
  values.includes(x as T) ? (x as T) : fallback;

/** Options saved before `candidates` had two flags; `nameCharsOnly` wins over `commonOnly`. */
function legacyCandidates(x: Record<string, unknown>): unknown {
  if ('candidates' in x) return x.candidates;
  if (x.nameCharsOnly !== false) return 'names';
  return x.commonOnly === false ? 'all' : 'common';
}

export function parseSuggestOptions(x: unknown): SuggestOptions | undefined {
  if (!isRecord(x) || !('givenLength' in x)) return undefined;
  const d = DEFAULT_SUGGEST;
  const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  const whole = (v: unknown, max: number) =>
    Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max ? (v as number) : undefined;
  const poolSize = whole(x.poolSize, Number.MAX_SAFE_INTEGER);
  return {
    givenLength: oneOf(x.givenLength, [1, 2], d.givenLength),
    count: whole(x.count, MAX_COUNT) ?? d.count,
    candidates: oneOf(legacyCandidates(x), ['names', 'common', 'all'], d.candidates),
    luck: oneOf(x.luck, ['any', 'ji', 'notXiong'], d.luck),
    gender: oneOf(x.gender, ['any', 'boy', 'girl'], d.gender),
    prefer: typeof x.prefer === 'string' ? x.prefer : d.prefer,
    preferAll: flag(x.preferAll, d.preferAll),
    uniqueNames: flag(x.uniqueNames, d.uniqueNames),
    ...(poolSize !== undefined && { poolSize }),
  };
}
