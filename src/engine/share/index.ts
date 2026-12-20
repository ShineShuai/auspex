import type { ModuleSelection } from '../modules/registry';
import type { TimeRules } from '../pillars';
import { parseBirth, type SharedBirth } from './birth';
import { MAX_INFLATED_BYTES, MAX_TOKEN_CHARS, packToken, unpackToken } from './codec';
import { parseConventions } from './conventions';
import { parseModules } from './modules';
import { parseName, type SharedName } from './name';
import { isRecord } from './util';

export type { SharedBirth, SharedName };
export {
  MAX_INFLATED_BYTES,
  MAX_TOKEN_CHARS,
  parseBirth,
  parseConventions,
  parseModules,
  parseName,
};

/**
 * What a share link carries. Rules only by default; birth data only when the user opts in.
 * Every field except `v` and `rules` is optional and validated by its own parser (see
 * FIELD_PARSERS). Frozen contract: add fields only, each with a parser and a limit.
 */
export interface SharedState {
  v: 1;
  rules: TimeRules;
  modules?: ModuleSelection;
  birth?: SharedBirth;
  name?: SharedName;
  /** `CONVENTIONS_VERSION` of the app that made the link; absent in links from before it was written. */
  conventions?: number;
}

type OptionalField = Exclude<keyof SharedState, 'v' | 'rules'>;

/** One parser per optional field. undefined = absent, null = invalid (reject the link). */
const FIELD_PARSERS: { [K in OptionalField]: (x: unknown) => SharedState[K] | undefined | null } =
  {
    modules: parseModules,
    birth: parseBirth,
    name: parseName,
    conventions: parseConventions,
  };

export async function encodeShared(state: SharedState): Promise<string> {
  return packToken(JSON.stringify(state));
}

/** Validate untrusted decoded JSON; returns null when it is not a supported SharedState. */
export function parseShared(x: unknown): SharedState | null {
  if (!isRecord(x) || x.v !== 1 || !isRecord(x.rules)) return null;
  const { solar, rollover } = x.rules;
  if (solar !== 'true' && solar !== 'mean' && solar !== 'civil') return null;
  if (rollover !== '23' && rollover !== '00') return null;
  const out: SharedState = { v: 1, rules: { solar, rollover } };
  for (const key of Object.keys(FIELD_PARSERS) as OptionalField[]) {
    const parsed = FIELD_PARSERS[key](x[key]);
    if (parsed === null) return null;
    if (parsed !== undefined) Object.assign(out, { [key]: parsed });
  }
  return out;
}

export async function decodeShared(token: string): Promise<SharedState | null> {
  try {
    return parseShared(JSON.parse(await unpackToken(token)));
  } catch {
    return null;
  }
}
