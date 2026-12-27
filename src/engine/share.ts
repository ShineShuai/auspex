import type { ModuleSelection } from './modules/registry';
import type { NameSelection } from './nameSelection';
import type { TimeRules } from './pillars';

/**
 * Share links: the state a link carries, one bounded parser per field, and the token codec
 * (deflate-raw + base64url). A link comes from the URL, i.e. from anyone: every field is validated
 * and the token and its inflated size are capped.
 */
export const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null;

// --- rules ---
/** The time rules, or null when they are not a supported pair. */
export function parseRules(x: unknown): TimeRules | null {
  if (!isRecord(x)) return null;
  const { solar, rollover } = x;
  if (solar !== 'true' && solar !== 'mean' && solar !== 'civil') return null;
  return rollover === '23' || rollover === '00' ? { solar, rollover } : null;
}

// --- birth ---
export interface SharedBirth {
  date: string;
  time: string;
  hourKnown: boolean;
  lon: number;
  tz: string;
  placeId?: string;
  /** Needed for the luck-pillar direction; optional. */
  gender?: 'm' | 'f';
  /** 'lunar': `date` is a lunar date (year-month-day) and `leap` marks the leap month. Absent = solar. */
  calendar?: 'solar' | 'lunar';
  leap?: boolean;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const ZONE = /^[A-Za-z0-9_+/-]{0,64}$/; // IANA names such as America/Argentina/Buenos_Aires, Etc/GMT-8
const PLACE_ID = /^[A-Za-z0-9:_-]{1,40}$/; // 'beijing', 'custom', 'city:1815286'

/**
 * undefined = absent, null = invalid (the whole link is then rejected). Every field is bounded:
 * a link is untrusted input.
 */
export function parseBirth(x: unknown): SharedBirth | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x)) return null;
  const { date, time, hourKnown, lon, tz, placeId, gender, calendar, leap } = x;
  if (typeof date !== 'string' || !DATE.test(date)) return null;
  if (typeof time !== 'string' || !TIME.test(time)) return null;
  if (typeof tz !== 'string' || !ZONE.test(tz)) return null;
  if (typeof hourKnown !== 'boolean') return null;
  if (typeof lon !== 'number' || !Number.isFinite(lon) || Math.abs(lon) > 180) return null;
  if (placeId !== undefined && (typeof placeId !== 'string' || !PLACE_ID.test(placeId)))
    return null;
  if (gender !== undefined && gender !== 'm' && gender !== 'f') return null;
  if (calendar !== undefined && calendar !== 'solar' && calendar !== 'lunar') return null;
  if (leap !== undefined && (typeof leap !== 'boolean' || calendar !== 'lunar')) return null; // a leap flag only means something in the lunar calendar
  return {
    date,
    time,
    hourKnown,
    lon,
    tz,
    ...(placeId === undefined ? {} : { placeId }),
    ...(gender === undefined ? {} : { gender }),
    ...(calendar === 'lunar' ? { calendar, leap: leap === true } : {}),
  };
}

// --- name ---
/**
 * The name being scored. The name-score module weights do not travel in links.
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

// --- module selection ---
const MAX_MODULES = 32;

/** Module parameters: primitives only, or null for a shape that is not one. */
function parseParams(x: Record<string, unknown>): ModuleSelection['params'] | null {
  const params: ModuleSelection['params'] = {};
  for (const [id, value] of Object.entries(x).slice(0, MAX_MODULES)) {
    // `__proto__` is an ordinary key in parsed JSON, but assigning to it replaces the prototype of `params`
    if (id === '__proto__' || !isRecord(value)) return null;
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value).slice(0, MAX_MODULES)) {
      if (k === '__proto__') continue;
      if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') clean[k] = v;
    }
    params[id] = clean;
  }
  return params;
}

const isIdList = (x: unknown): x is string[] =>
  Array.isArray(x) &&
  x.length <= MAX_MODULES &&
  x.every((id) => typeof id === 'string' && id.length <= 32);

/** The name-scoring selection: a weight that is not 0-100 is dropped, a wrong shape rejects it. */
export function parseNameSelection(x: unknown): NameSelection | null {
  if (!isRecord(x) || !isIdList(x.enabled) || !isRecord(x.weights) || !isRecord(x.params)) {
    return null;
  }
  const params = parseParams(x.params);
  if (!params) return null;
  const weights = Object.entries(x.weights)
    .slice(0, MAX_MODULES)
    .filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] >= 0 && e[1] <= 100);
  return {
    enabled: x.enabled,
    weights: Object.fromEntries(weights),
    params,
    veto: x.veto === 'cap' ? 'cap' : 'flag',
  };
}

export function parseModules(x: unknown): ModuleSelection | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x) || !isIdList(x.enabled) || !isRecord(x.params)) return null;
  const params = parseParams(x.params);
  return params && { enabled: x.enabled, params };
}

// --- conventions version ---
const MAX_VERSION = 9999;

/**
 * The version of the calculation conventions (`CONVENTIONS_VERSION`) that made the link.
 * undefined = absent (a link from before it existed), null = invalid (reject the link).
 */
export function parseConventions(x: unknown): number | undefined | null {
  if (x === undefined) return undefined;
  return typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= MAX_VERSION ? x : null;
}

// --- token codec ---
const toBase64Url = (bytes: Uint8Array): string => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192)); // chunked: spreading a big array overflows the stack
  }
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};

const fromBase64Url = (s: string): Uint8Array => {
  const b64 = s.replaceAll('-', '+').replaceAll('_', '/');
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const body = new Response(bytes as BodyInit).body;
  if (!body) throw new Error('no stream body');
  const stream = body.pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Share links come from the URL, i.e. from anyone. Real states are a few hundred bytes, so refuse
 * long tokens and stop inflating at a hard cap (a 1 KB deflate stream can expand to gigabytes).
 */
export const MAX_TOKEN_CHARS = 4096;
export const MAX_INFLATED_BYTES = 32 * 1024;

async function inflateCapped(bytes: Uint8Array, limit: number): Promise<Uint8Array> {
  const body = new Response(bytes as BodyInit).body;
  if (!body) throw new Error('no stream body');
  const reader = body.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      throw new RangeError('share token inflates beyond the limit');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** JSON text to token. */
export async function packToken(json: string): Promise<string> {
  return toBase64Url(await deflate(new TextEncoder().encode(json)));
}

/** Token to JSON text; throws on malformed or oversized input (callers treat that as "no state"). */
export async function unpackToken(token: string): Promise<string> {
  if (token.length > MAX_TOKEN_CHARS) throw new RangeError('share token too long');
  const raw = await inflateCapped(fromBase64Url(token), MAX_INFLATED_BYTES);
  return new TextDecoder().decode(raw);
}

// --- the link state ---
/**
 * What a share link carries. Rules only by default; birth data only when the user opts in.
 * Every field except `v` and `rules` is optional and validated by its own parser (see
 * FIELD_PARSERS). Add fields only, each with a parser and a limit.
 */
export interface SharedState {
  v: 1;
  rules: TimeRules;
  modules?: ModuleSelection;
  birth?: SharedBirth;
  name?: SharedName;
  nameSelection?: NameSelection;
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
    nameSelection: (x) => (x === undefined ? undefined : parseNameSelection(x)),
    conventions: parseConventions,
  };

export async function encodeShared(state: SharedState): Promise<string> {
  return packToken(JSON.stringify(state));
}

/** Validate untrusted decoded JSON; returns null when it is not a supported SharedState. */
export function parseShared(x: unknown): SharedState | null {
  if (!isRecord(x) || x.v !== 1) return null;
  const rules = parseRules(x.rules);
  if (!rules) return null;
  const out: SharedState = { v: 1, rules };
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
