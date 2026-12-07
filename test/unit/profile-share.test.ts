import { describe, expect, it } from 'vitest';
import {
  CONVENTIONS_VERSION,
  canonicalJson,
  DEFAULT_RULES,
  decodeShared,
  encodeShared,
  parseShared,
  profileId,
} from '../../src/engine';

describe('profile', () => {
  it('canonical JSON ignores key order and undefined values', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [3, { y: 1, x: 2 }] }, z: undefined })).toBe(
      '{"a":{"c":[3,{"x":2,"y":1}],"d":2},"b":1}',
    );
  });

  it('profile ID is stable, 8 characters, and depends on rules and version', () => {
    const id = profileId(DEFAULT_RULES);
    expect(id).toMatch(/^[0-9a-z]{8}$/);
    expect(profileId({ rollover: '23', solar: 'true' })).toBe(id);
    expect(profileId({ ...DEFAULT_RULES, solar: 'mean' })).not.toBe(id);
    expect(profileId({ ...DEFAULT_RULES, rollover: '00' })).not.toBe(id);
    expect(profileId(DEFAULT_RULES, CONVENTIONS_VERSION + 1)).not.toBe(id);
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

  it('rejects garbage, wrong versions and invalid rule values', async () => {
    expect(await decodeShared('not a token')).toBeNull();
    expect(await decodeShared('')).toBeNull();
    expect(parseShared({ v: 2, rules })).toBeNull();
    expect(parseShared({ v: 1, rules: { solar: 'x', rollover: '23' } })).toBeNull();
    expect(parseShared({ v: 1, rules, birth: { date: 1 } })).toBeNull();
  });
});
