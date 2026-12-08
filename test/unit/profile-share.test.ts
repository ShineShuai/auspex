import { describe, expect, it } from 'vitest';
import {
  CONVENTIONS_VERSION,
  canonicalJson,
  DEFAULT_PROFILE,
  DEFAULT_RULES,
  DEFAULT_SELECTION,
  decodeShared,
  encodeShared,
  MAX_INFLATED_BYTES,
  MAX_TOKEN_CHARS,
  parseShared,
  profileId,
} from '../../src/engine';

describe('profile', () => {
  it('canonical JSON ignores key order and undefined values', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [3, { y: 1, x: 2 }] }, z: undefined })).toBe(
      '{"a":{"c":[3,{"x":2,"y":1}],"d":2},"b":1}',
    );
  });

  it('profile ID is stable, 8 characters, and depends on rules, modules and version', () => {
    const id = profileId(DEFAULT_PROFILE);
    expect(id).toMatch(/^[0-9a-z]{8}$/);
    expect(
      profileId({ rules: { rollover: '23', solar: 'true' }, modules: DEFAULT_SELECTION }),
    ).toBe(id);
    expect(profileId({ ...DEFAULT_PROFILE, rules: { ...DEFAULT_RULES, solar: 'mean' } })).not.toBe(
      id,
    );
    expect(
      profileId({ ...DEFAULT_PROFILE, rules: { ...DEFAULT_RULES, rollover: '00' } }),
    ).not.toBe(id);
    expect(
      profileId({
        ...DEFAULT_PROFILE,
        modules: { ...DEFAULT_SELECTION, params: { tally: { monthK: 1.2 } } },
      }),
    ).not.toBe(id);
    expect(
      profileId({ ...DEFAULT_PROFILE, modules: { enabled: ['tally'], params: {} } }),
    ).not.toBe(id);
    expect(profileId(DEFAULT_PROFILE, CONVENTIONS_VERSION + 1)).not.toBe(id);
  });
});

describe('share links', () => {
  const rules = { solar: 'mean', rollover: '00' } as const;
  const birth = {
    date: '1990-06-15',
    time: '12:00',
    hourKnown: true,
    lon: 116.41,
    tz: 'Asia/Shanghai',
  };

  it('round-trips rules only, without any birth data', async () => {
    const token = await encodeShared({ v: 1, rules });
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = await decodeShared(token);
    expect(back).toEqual({ v: 1, rules });
    expect(back?.birth).toBeUndefined();
    expect(atob(token.replaceAll('-', '+').replaceAll('_', '/')).includes('1990')).toBe(false);
  });

  it('round-trips rules plus birth when the user opts in', async () => {
    const back = await decodeShared(await encodeShared({ v: 1, rules, birth }));
    expect(back).toEqual({ v: 1, rules, birth });
  });

  describe('limits on untrusted tokens', () => {
    const pack = async (bytes: Uint8Array): Promise<string> => {
      const body = new Response(bytes as BodyInit).body?.pipeThrough(
        new CompressionStream('deflate-raw'),
      );
      const packed = new Uint8Array(await new Response(body).arrayBuffer());
      return btoa(String.fromCharCode(...packed))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '');
    };
    const state = { v: 1, rules, birth };
    const tokenOf = (json: string) => pack(new TextEncoder().encode(json));

    it('accepts a normal state well inside the limits', async () => {
      const token = await encodeShared({ v: 1, rules, birth });
      expect(token.length).toBeLessThan(MAX_TOKEN_CHARS / 4);
      expect(await decodeShared(token)).not.toBeNull();
    });

    it('refuses a long token even when its content is a valid state', async () => {
      // Seeded pseudo-random hex: incompressible enough that the token stays long.
      let seed = 12345;
      let noise = '';
      for (let i = 0; i < 12_000; i++) {
        seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0;
        noise += ((seed >>> 16) & 15).toString(16);
      }
      const token = await tokenOf(JSON.stringify({ ...state, birth: { ...birth, tz: noise } }));
      expect(token.length).toBeGreaterThan(MAX_TOKEN_CHARS);
      expect(await decodeShared(token)).toBeNull();
    });

    it('refuses a short token that inflates beyond the cap, even if the content is a valid state', async () => {
      const padded = JSON.stringify(state) + ' '.repeat(MAX_INFLATED_BYTES * 4); // legal JSON whitespace
      const token = await tokenOf(padded);
      expect(token.length).toBeLessThan(MAX_TOKEN_CHARS);
      expect(await decodeShared(token)).toBeNull();
      // The same state with little padding is fine.
      expect(await decodeShared(await tokenOf(`${JSON.stringify(state)}   `))).not.toBeNull();
    });

    it('survives a decompression bomb quickly', async () => {
      const token = await pack(new Uint8Array(3_000_000));
      expect(token.length).toBeLessThan(MAX_TOKEN_CHARS);
      const started = Date.now();
      expect(await decodeShared(token)).toBeNull();
      expect(Date.now() - started).toBeLessThan(1000);
    });
  });

  it('round-trips the optional gender and rejects other values', async () => {
    const withGender = { ...birth, gender: 'f' as const };
    expect(await decodeShared(await encodeShared({ v: 1, rules, birth: withGender }))).toEqual({
      v: 1,
      rules,
      birth: withGender,
    });
    expect(parseShared({ v: 1, rules, birth: { ...birth, gender: 'x' } })).toBeNull();
    expect(parseShared({ v: 1, rules, birth: { ...birth, gender: 1 } })).toBeNull();
    expect(parseShared({ v: 1, rules, birth })?.birth?.gender).toBeUndefined();
  });

  it('round-trips the module selection, and ignores unsupported parameter value types', async () => {
    const modules = {
      enabled: ['tally', 'fuyi'],
      params: { tally: { monthK: 1.2, hidden: false } },
    };
    expect(await decodeShared(await encodeShared({ v: 1, rules, modules }))).toEqual({
      v: 1,
      rules,
      modules,
    });
    expect(
      parseShared({
        v: 1,
        rules,
        modules: { enabled: [], params: { tally: { x: { y: 1 }, z: 2 } } },
      }),
    ).toEqual({
      v: 1,
      rules,
      modules: { enabled: [], params: { tally: { z: 2 } } },
    });
  });

  it('rejects malformed or oversized module selections', () => {
    expect(parseShared({ v: 1, rules, modules: { enabled: 'tally', params: {} } })).toBeNull();
    expect(parseShared({ v: 1, rules, modules: { enabled: [1], params: {} } })).toBeNull();
    expect(
      parseShared({ v: 1, rules, modules: { enabled: Array(40).fill('a'), params: {} } }),
    ).toBeNull();
    expect(parseShared({ v: 1, rules, modules: { enabled: [], params: { a: 1 } } })).toBeNull();
  });

  it('rejects garbage, wrong versions and invalid rule values', async () => {
    expect(await decodeShared('not a token')).toBeNull();
    expect(await decodeShared('')).toBeNull();
    expect(parseShared({ v: 2, rules })).toBeNull();
    expect(parseShared({ v: 1, rules: { solar: 'x', rollover: '23' } })).toBeNull();
    expect(parseShared({ v: 1, rules, birth: { date: 1 } })).toBeNull();
  });
});
