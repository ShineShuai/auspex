import { describe, expect, it } from 'vitest';

// Vitest hands a stylesheet import over as an empty string, and @types/node is not installed: read the file
// through a computed module name (the test runs on Node).
const nodeFs = 'node:fs';
const { readFileSync } = (await import(nodeFs)) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
};
const css = readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8');

// The colours that text uses must reach WCAG AA (4.5:1) on both surfaces. The element colours are
// text colours as well as fills, so each theme is checked against the card and the page background.

/** The `--name: #rgb` or `#rrggbb` declarations of the first rule whose selector line starts with `selector`. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no rule ${selector}`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const long = (hex: string): string =>
    hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex;
  return Object.fromEntries(
    [...body.matchAll(/--([a-z]+):\s*(#[0-9a-f]{3,6})\b/g)].map((m) => [
      m[1] as string,
      long(m[2] as string),
    ]),
  );
}

const channel = (hex: string, at: number): number => {
  const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string): number =>
  0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
const ratio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT = ['text', 'muted', 'accent', 'wood', 'fire', 'earth', 'metal', 'water'] as const;
const themes = {
  light: tokens(':root'),
  'dark (system)': tokens('  :root:not([data-theme="light"])'),
  'dark (chosen)': tokens(':root[data-theme="dark"]'),
};

describe('text colours reach WCAG AA', () => {
  it('knows the formula: black on white is 21:1, the page background on white is not 4.5', () => {
    expect(ratio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(ratio('#767676', '#ffffff')).toBeGreaterThan(4.5); // the classic AA grey (4.54:1)
    expect(ratio('#777777', '#ffffff')).toBeLessThan(4.5); // 4.48:1
  });

  for (const [name, t] of Object.entries(themes)) {
    it(`${name}: every text token is at least 4.5:1 on --card and on --bg`, () => {
      expect(t.bg && t.card, `${name} defines its surfaces`).toBeTruthy();
      for (const key of TEXT) {
        const color = t[key];
        expect(color, `${name} --${key}`).toBeTruthy();
        for (const surface of ['card', 'bg'] as const) {
          expect(
            ratio(color as string, t[surface] as string),
            `${name}: --${key} ${color} on --${surface} ${t[surface]}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }

  it('controls and disclosure lines are at least 24 px high (WCAG 2.2, 2.5.8)', () => {
    const rule = /button,\s*select,\s*input:not\([^)]*\),\s*summary\s*{[^}]*min-height:\s*24px/;
    expect(css).toMatch(rule);
    expect(css).toMatch(/label\.inline\s*{[^}]*min-height:\s*24px/); // checkboxes and radios
  });
});
