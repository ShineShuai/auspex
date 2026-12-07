import type { ModuleSelection } from './modules/registry';
import type { TimeRules } from './pillars';

export interface SharedBirth {
  date: string;
  time: string;
  hourKnown: boolean;
  lon: number;
  tz: string;
  placeId?: string;
}

/** What a share link carries. Rules only by default; birth data only when the user opts in. */
export interface SharedState {
  v: 1;
  rules: TimeRules;
  modules?: ModuleSelection;
  birth?: SharedBirth;
}

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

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

export async function encodeShared(state: SharedState): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(state));
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

function parseBirth(x: unknown): SharedBirth | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x)) return null;
  const { date, time, hourKnown, lon, tz, placeId } = x;
  if (typeof date !== 'string' || typeof time !== 'string' || typeof tz !== 'string') return null;
  if (typeof hourKnown !== 'boolean' || typeof lon !== 'number') return null;
  if (placeId !== undefined && typeof placeId !== 'string') return null;
  return { date, time, hourKnown, lon, tz, ...(placeId === undefined ? {} : { placeId }) };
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
  try {
    const raw = await pipe(fromBase64Url(token), new DecompressionStream('deflate-raw'));
    return parseShared(JSON.parse(new TextDecoder().decode(raw)));
  } catch {
    return null;
  }
}
