import { describe, expect, it } from 'vitest';
import { en, FEATURES, zh } from '../../src/i18n/messages';

const placeholders = (s: string): string[] =>
  [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '').sort();

describe('messages: one file per feature, merged', () => {
  it('has no duplicate keys across feature files', () => {
    const seen = new Map<string, string>();
    for (const [feature, m] of Object.entries(FEATURES)) {
      for (const key of Object.keys(m.en)) {
        expect(seen.has(key), `${key} is in both ${seen.get(key)} and ${feature}`).toBe(false);
        seen.set(key, feature);
      }
    }
    expect(seen.size).toBe(Object.keys(en).length);
  });

  it('en and zh have the same keys, no empty values', () => {
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of Object.entries(en)) expect(v.trim(), `en.${k}`).not.toBe('');
    for (const [k, v] of Object.entries(zh)) expect(v.trim(), `zh.${k}`).not.toBe('');
  });

  it('every message has the same {placeholders} in both languages', () => {
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(zh[k]), k).toEqual(placeholders(en[k]));
    }
  });

  it('still defines every key the UI used before the split (147 at the time of the split)', () => {
    expect(Object.keys(en).length).toBeGreaterThanOrEqual(147);
  });
});
