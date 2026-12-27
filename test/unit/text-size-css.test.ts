// The stylesheets follow the text size of the browser (rem, not px) and the high-contrast mode of Windows. jsdom has no
// layout, so the rules are read as text; the sizes are measured in a browser (the `text size` and `forced colors` flows
// of tools/browser-check/check.mjs).
import { describe, expect, it } from 'vitest';

// Vitest hands a stylesheet import over as an empty string, and @types/node is not installed: read the files through
// a computed module name (the test runs on Node).
const nodeFs = 'node:fs';
const fs = (await import(nodeFs)) as {
  readdirSync: (path: URL) => string[];
  readFileSync: (path: URL, encoding: 'utf8') => string;
};
const dir = new URL('../../src/ui/components/', import.meta.url);
const sheets: Record<string, string> = {
  'styles.css': fs.readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8'),
  ...Object.fromEntries(
    fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.css'))
      .map((f) => [f, fs.readFileSync(new URL(f, dir), 'utf8')]),
  ),
};

describe('stylesheets: the text size of the browser', () => {
  it('sets no font size in px (a px size ignores the browser setting)', () => {
    for (const [file, css] of Object.entries(sheets)) {
      expect(css.match(/font(-size)?:\s*[^;{}]*\b\d+(\.\d+)?px/g) ?? [], file).toEqual([]);
    }
  });

  it('sets the body in rem', () => {
    expect(sheets['styles.css']).toMatch(/body\s*{[^}]*font:\s*0\.9375rem \/ 1\.5/);
  });
});

describe('stylesheets: forced colours', () => {
  const css = sheets['styles.css'] as string;
  const block = css.slice(css.indexOf('@media (forced-colors: active)'));

  it('gives the states a second cue', () => {
    expect(block).toMatch(
      /nav a\[aria-current="page"\],\s*\.tabs button\.on,\s*\.pcol\.dm,[^{]*{\s*border-width:\s*3px;/,
    );
    expect(block).toMatch(/text-decoration:\s*underline;/);
  });

  it('fills the bars and the gauge with a system colour', () => {
    expect(block).toMatch(
      /\.bar i\s*{[^}]*background:\s*Highlight !important;[^}]*forced-color-adjust:\s*none;/,
    );
    expect(block).toMatch(
      /\.gauge \.mark\s*{[^}]*background:\s*Highlight;[^}]*forced-color-adjust:\s*none;/,
    );
  });

  it('lets a part of a score row wrap inside itself (nowrap pushed the page sideways at a large text size)', () => {
    const name = sheets['name.css'] as string;
    const rule = name.slice(name.indexOf('.name-part {'));
    expect(rule.slice(0, rule.indexOf('}'))).not.toMatch(/white-space:\s*nowrap/);
    expect(rule.slice(0, rule.indexOf('}'))).toMatch(/max-width:\s*100%/);
  });
});
