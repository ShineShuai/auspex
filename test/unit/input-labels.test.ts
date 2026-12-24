import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en';
import { zh } from '../../src/i18n/zh';

// A <select> is as wide as its longest option, and the module panel puts it in a row next to its label: in
// Round 2 a 46-character option made the whole chart page scroll sideways on a phone (found by the real-browser
// check, not by jsdom). Option labels stay short; explanations go into the text of the tab or the card.
const MAX = { en: 30, zh: 16 } as const;

describe('option labels of the luck parameters fit a phone', () => {
  for (const L of ['en', 'zh'] as const) {
    it(`${L}: every optLuck* label has at most ${MAX[L]} characters`, () => {
      const entries = Object.entries(L === 'en' ? en : zh).filter(([key]) =>
        key.startsWith('optLuck'),
      );
      expect(entries.length).toBeGreaterThanOrEqual(8);
      for (const [key, label] of entries) {
        expect(label.length, `${key}: "${label}"`).toBeLessThanOrEqual(MAX[L]);
      }
    });
  }
});
