// B-S19: the CSS of the name page grid. jsdom has no layout, so the rules are read as text; the heights were
// measured in a browser at 390, 768, 899, 900, 1024, 1280 and 1440 px (in `docs/design-B.md`).
import { describe, expect, it } from 'vitest';

// Vitest hands a stylesheet import over as an empty string, and @types/node is not installed: read the file
// through a computed module name (the test runs on Node).
const nodeFs = 'node:fs';
const { readFileSync } = (await import(nodeFs)) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
};
const css = readFileSync(new URL('../../src/ui/components/name.css', import.meta.url), 'utf8');

describe('name.css: the name page grid', () => {
  it('puts the cells in one column below 900 px and in two columns with a full-width last row from 900 px', () => {
    const base = css.slice(0, css.indexOf('@media'));
    expect(base).toMatch(
      /\.layout\.name-layout\s*{[^}]*grid-template-areas:\s*"left"\s*"result"\s*"suggest"/,
    );
    const media = css.slice(css.indexOf('@media (min-width: 900px)'));
    expect(media).toMatch(/grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(media).toMatch(/grid-template-areas:\s*"left result"\s*"suggest suggest"/);
    for (const cell of ['left', 'result', 'suggest']) {
      expect(css).toMatch(new RegExp(`\\.name-area-${cell}\\s*{\\s*grid-area:\\s*${cell};`));
    }
  });

  it('lets the cells shrink (a grid track is as wide as its widest content unless it may)', () => {
    expect(css).toMatch(/\.name-area\s*{\s*min-width:\s*0;/);
    expect(css).not.toMatch(/\.name-layout\s*>\s*\.stack/);
  });

  it('lets a text input in an inline label shrink and wrap under its caption (it stuck out of the card at 320 px)', () => {
    const rule = (selector: string) =>
      new RegExp(`${selector.replace(/[.[\]()>']/g, '\\$&')}\\s*{([^}]*)}`).exec(
        css.replaceAll('"', "'"),
      )?.[1] ?? '';
    expect(rule("label.inline:has(> input[type='text'])")).toMatch(/flex-wrap:\s*wrap/);
    const input = rule("label.inline > input[type='text']");
    expect(input).toMatch(/min-width:\s*0/);
    expect(input).toMatch(/max-width:\s*100%/);
  });
});
