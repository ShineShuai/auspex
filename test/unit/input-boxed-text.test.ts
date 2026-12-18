// Text in a box: a tag (`.badge`, `.chip`, a nav link) is a word or two on one line, a sentence is a `.note`.
// jsdom has no layout, so this reads the stylesheets; the layout itself is checked in a real browser by
// docs/handoff-A/browser-check/check.mjs (boxed text that wraps in pieces, a capsule that holds several lines).
import { describe, expect, it } from 'vitest';

// Vitest hands a stylesheet import over as an empty string: read the files through `node:fs`.
const nodeFs = 'node:fs';
const fs = (await import(nodeFs)) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
  readdirSync: (path: URL) => string[];
};
const dir = new URL('../../src/ui/components/', import.meta.url);
const sheets = [
  {
    name: 'styles.css',
    text: fs.readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8'),
  },
  ...fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => ({ name: f, text: fs.readFileSync(new URL(f, dir), 'utf8') })),
];

interface Rule {
  sheet: string;
  selector: string;
  body: string;
}
const rules: Rule[] = sheets.flatMap(({ name, text }) =>
  [...text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    sheet: name,
    selector: (m[1] as string).trim().replace(/\s+/g, ' '),
    body: m[2] as string,
  })),
);
const rule = (selector: string): Rule => {
  const found = rules.find((r) => r.selector === selector);
  if (!found) throw new Error(`no rule ${selector}`);
  return found;
};
const px = (body: string): number | null => {
  const m = /border-radius:\s*(\d+)px/.exec(body);
  return m ? Number(m[1]) : null;
};

describe('boxed text', () => {
  it('a tag is an inline-block on one line with the radius of one line, not of 999px', () => {
    const badge = rule('.badge').body;
    expect(badge).toMatch(/display:\s*inline-block/); // an inline box that wraps is drawn in pieces
    expect(badge).toMatch(/white-space:\s*nowrap/);
    expect(px(badge)).toBeLessThanOrEqual(16);
  });

  it('a note is a block that wraps and balances its lines; the places that still use a badge for a sentence get it', () => {
    const note = rules.find((r) => r.selector.split(', ').includes('.note'));
    expect(note, 'a rule for .note').toBeDefined();
    expect(note?.body).toMatch(/display:\s*block/);
    expect(note?.body).toMatch(/white-space:\s*normal/);
    expect(note?.body).toMatch(/text-wrap:\s*balance/);
    // the spread card, the borderline mark under the gauge and a paragraph that is a badge
    for (const legacy of ['.spread .badge', '.gauge + .badge', 'p.badge']) {
      expect(note?.selector.split(', '), `${legacy} is a note`).toContain(legacy);
    }
  });

  it('every rule with a radius of 100px or more (a capsule) keeps its text on one line', () => {
    const capsules = rules.filter((r) => (px(r.body) ?? 0) >= 100);
    expect(capsules.length).toBeGreaterThan(0); // the nav links and the chips
    for (const r of capsules) {
      expect(r.body, `${r.sheet}: ${r.selector} has a capsule radius`).toMatch(
        /white-space:\s*nowrap/,
      );
    }
  });
});
