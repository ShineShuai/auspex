// the CSS of the name page grid. jsdom has no layout, so the rules are read as text; the heights were
// measured in a browser at 390, 768, 899, 900, 1024, 1280 and 1440 px (see `docs/DESIGN.md`).
import { describe, expect, it } from 'vitest';

// Vitest hands a stylesheet import over as an empty string, and @types/node is not installed: read the file
// through a computed module name (the test runs on Node).
const nodeFs = 'node:fs';
const { readFileSync } = (await import(nodeFs)) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
};
const css = readFileSync(new URL('../../src/ui/components/name.css', import.meta.url), 'utf8');

describe('name.css: the name page grid', () => {
  it('puts the cells in one column below 900 px (the result before the modules) and in two columns with a full-width last row from 900 px', () => {
    const base = css.slice(0, css.indexOf('@media'));
    expect(base).toMatch(
      /\.layout\.name-layout\s*{[^}]*grid-template-areas:\s*"form"\s*"result"\s*"modules"\s*"suggest"/,
    );
    const media = css.slice(css.indexOf('@media (min-width: 900px)'));
    expect(media).toMatch(/grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
    // the middle row takes the slack, so the modules sit under the form however tall the result is
    expect(media).toMatch(/grid-template-rows:\s*auto 1fr auto/);
    expect(media).toMatch(
      /grid-template-areas:\s*"form result"\s*"modules result"\s*"suggest suggest"/,
    );
    for (const cell of ['form', 'modules', 'result', 'suggest']) {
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

  it('lays the characters of a name in equal cells that fit the row, and the first suggest fields in columns', () => {
    expect(css).toMatch(
      /\.name-chars\s*{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(auto-fit, minmax\(100px, 1fr\)\)/,
    );
    expect(css).toMatch(/div\.name-char\s*{\s*min-width:\s*0;/);
    expect(css).toMatch(
      /\.name-suggest-fields\s*{\s*grid-template-columns:\s*repeat\(auto-fit, minmax\(min\(100%, 200px\), 1fr\)\)/,
    );
  });

  it('stands the names of a page in two columns from 1000 px, filled column by column', () => {
    const media = css.slice(css.indexOf('@media (min-width: 1000px)'));
    expect(media).toMatch(/\.name-suggest-list\s*{[^}]*display:\s*grid;/);
    expect(media).toMatch(/grid-auto-flow:\s*column;/);
    expect(media).toMatch(/grid-template-rows:\s*repeat\(var\(--rows, 5\), auto\)/);
  });
});
