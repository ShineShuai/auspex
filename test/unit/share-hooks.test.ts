import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine';
import { decodeShared, encodeShared, parseName, parseShared } from '../../src/engine/share';
import {
  applyShared,
  collectShared,
  loadFromHash,
  registerShareHook,
} from '../../src/ui/shareHooks';

describe('share fields: parsers per field', () => {
  const base = { v: 1 as const, rules: DEFAULT_RULES };

  it('accepts a name and round-trips it', async () => {
    const state = { ...base, name: { surname: '李', given: '沐宸' } };
    expect(await decodeShared(await encodeShared(state))).toEqual(state);
  });

  it.each([
    ['not an object', 'x'],
    ['empty surname', { surname: '', given: '宸' }],
    ['missing given', { surname: '李' }],
    ['too long', { surname: '李', given: '一二三四五六七八九' }],
    ['control character', { surname: '李', given: '沐\n宸' }],
    ['wrong type', { surname: '李', given: 5 }],
  ])('rejects the whole link for an invalid name (%s)', (_label, name) => {
    expect(parseName(name)).toBeNull();
    expect(parseShared({ ...base, name })).toBeNull();
  });

  it('ignores unknown top-level fields so newer links still open', () => {
    expect(parseShared({ ...base, futureField: { a: 1 } })).toEqual(base);
  });
});

describe('share hooks: features contribute to and read from one link', () => {
  const seen: string[] = [];
  registerShareHook({
    collect: ({ includeBirth }) => ({
      rules: DEFAULT_RULES,
      ...(includeBirth ? { name: { surname: '王', given: '一' } } : {}),
    }),
    apply: (s) => {
      if (s.name) seen.push(`${s.name.surname}${s.name.given}`);
    },
  });
  registerShareHook({
    collect: () => ({ modules: { enabled: ['tally'], params: {} } }),
    apply: () => {
      seen.push('second');
    },
  });

  it('merges what every hook collects and passes the birth opt-in through', () => {
    expect(collectShared({ includeBirth: false })).toEqual({
      v: 1,
      rules: DEFAULT_RULES,
      modules: { enabled: ['tally'], params: {} },
    });
    expect(collectShared({ includeBirth: true })?.name).toEqual({ surname: '王', given: '一' });
  });

  it('applies a decoded link to every hook, and ignores bad tokens', async () => {
    const token = await encodeShared({
      v: 1,
      rules: DEFAULT_RULES,
      name: { surname: '李', given: '宸' },
    });
    expect(await loadFromHash(`#/chart?s=${token}`)).toBe(true);
    expect(seen).toEqual(['李宸', 'second']);
    expect(await loadFromHash('#/chart?s=%%%')).toBe(false);
    expect(await loadFromHash('#/chart')).toBe(false);
    applyShared({ v: 1, rules: DEFAULT_RULES });
    // The name hook ignores states without a name; the second hook runs on every apply.
    expect(seen).toEqual(['李宸', 'second', 'second']);
  });
});
