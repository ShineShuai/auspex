import type { ModuleSelection } from './modules/registry';
import type { TimeRules } from './pillars';

export interface SharedBirth {
  date: string;
  time: string;
  hourKnown: boolean;
  lon: number;
  tz: string;
  placeId?: string;
  /** Needed for the luck-pillar direction; optional. */
  gender?: 'm' | 'f';
}

/** What a share link carries. Rules only by default; birth data only when the user opts in. */
export interface SharedState {
  v: 1;
  rules: TimeRules;
  modules?: ModuleSelection;
  birth?: SharedBirth;
}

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

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const body = new Response(bytes as BodyInit).body;
  if (!body) throw new Error('no stream body');
  return new Uint8Array(await new Response(body.pipeThrough(stream)).arrayBuffer());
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

export async function encodeShared(state: SharedState): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(state));
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

function parseBirth(x: unknown): SharedBirth | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x)) return null;
  const { date, time, hourKnown, lon, tz, placeId, gender } = x;
  if (typeof date !== 'string' || typeof time !== 'string' || typeof tz !== 'string') return null;
  if (typeof hourKnown !== 'boolean' || typeof lon !== 'number') return null;
  if (placeId !== undefined && typeof placeId !== 'string') return null;
  if (gender !== undefined && gender !== 'm' && gender !== 'f') return null;
  return {
    date,
    time,
    hourKnown,
    lon,
    tz,
    ...(placeId === undefined ? {} : { placeId }),
    ...(gender === undefined ? {} : { gender }),
  };
}

const MAX_MODULES = 32;

function parseModules(x: unknown): ModuleSelection | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x) || !Array.isArray(x.enabled) || !isRecord(x.params)) return null;
  if (
    x.enabled.length > MAX_MODULES ||
    !x.enabled.every((id) => typeof id === 'string' && id.length <= 32)
  ) {
    return null;
  }
  const params: ModuleSelection['params'] = {};
  for (const [id, value] of Object.entries(x.params).slice(0, MAX_MODULES)) {
    if (!isRecord(value)) return null;
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value).slice(0, MAX_MODULES)) {
      if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') clean[k] = v;
    }
    params[id] = clean;
  }
  return { enabled: x.enabled as string[], params };
}

/** Validate untrusted decoded JSON; returns null when it is not a supported SharedState. */
export function parseShared(x: unknown): SharedState | null {
  if (!isRecord(x) || x.v !== 1 || !isRecord(x.rules)) return null;
  const { solar, rollover } = x.rules;
  if (solar !== 'true' && solar !== 'mean' && solar !== 'civil') return null;
  if (rollover !== '23' && rollover !== '00') return null;
  const birth = parseBirth(x.birth);
  const modules = parseModules(x.modules);
  if (birth === null || modules === null) return null;
  return {
    v: 1,
    rules: { solar, rollover },
    ...(modules ? { modules } : {}),
    ...(birth ? { birth } : {}),
  };
}

export async function decodeShared(token: string): Promise<SharedState | null> {
  if (token.length > MAX_TOKEN_CHARS) return null;
  try {
    const raw = await inflateCapped(fromBase64Url(token), MAX_INFLATED_BYTES);
    return parseShared(JSON.parse(new TextDecoder().decode(raw)));
  } catch {
    return null;
  }
}
