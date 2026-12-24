import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine';
import {
  decodeShared,
  encodeShared,
  parseModules,
  parseName,
  parseShared,
} from '../../src/engine/share';
import { applyShared, collectShared, loadFromHash, nameInput } from '../../src/ui/share';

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

describe('share state: the chart and the name in one link', () => {
  it('collects the chart always and the name only with the birth opt-in', () => {
    nameInput.value = { surname: '王', given: '一' };
    const without = collectShared({ includeBirth: false });
    expect(without.v).toBe(1);
    expect(without.rules).toEqual(DEFAULT_RULES);
    expect(without.modules).toBeDefined();
    expect(without.name).toBeUndefined();
    expect(collectShared({ includeBirth: true }).name).toEqual({ surname: '王', given: '一' });
    nameInput.value = { surname: '王', given: '' };
    expect(collectShared({ includeBirth: true }).name).toBeUndefined();
  });

  it('applies a decoded link, and ignores bad tokens', async () => {
    const token = await encodeShared({
      v: 1,
      rules: DEFAULT_RULES,
      name: { surname: '李', given: '宸' },
    });
    expect(await loadFromHash(`#/chart?s=${token}`)).toBe(true);
    expect(nameInput.value).toEqual({ surname: '李', given: '宸' });
    expect(await loadFromHash('#/chart?s=%%%')).toBe(false);
    expect(await loadFromHash('#/chart')).toBe(false);
    applyShared({ v: 1, rules: DEFAULT_RULES });
    expect(nameInput.value).toEqual({ surname: '李', given: '宸' }); // no name in the link: unchanged
  });
});

describe('parseModules: keys that would replace a prototype', () => {
  // JSON.parse makes `__proto__` an ordinary own key; assigning to it would swap the prototype of `params`
  const parse = (json: string) => parseModules(JSON.parse(json));

  it('rejects a module id of __proto__', () => {
    expect(parse('{"enabled":["tally"],"params":{"__proto__":{"polluted":true}}}')).toBeNull();
  });

  it('drops a parameter named __proto__ and keeps the rest', () => {
    const r = parse('{"enabled":["tally"],"params":{"tally":{"__proto__":1,"wMonth":1.5}}}');
    expect(r?.params).toEqual({ tally: { wMonth: 1.5 } });
    expect(Object.getPrototypeOf(r?.params)).toBe(Object.prototype);
  });

  it('still accepts an ordinary selection', () => {
    const r = parse('{"enabled":["tally","strength"],"params":{"tally":{"wMonth":1.5}}}');
    expect(r).toEqual({ enabled: ['tally', 'strength'], params: { tally: { wMonth: 1.5 } } });
  });
});
