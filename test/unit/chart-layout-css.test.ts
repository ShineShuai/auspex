// the CSS of the chart page grid. jsdom has no layout, so the rules are read as text; the positions are checked in
// a browser (`export place` in tools/browser-check/check.mjs).
import { describe, expect, it } from 'vitest';

// Vitest hands a stylesheet import over as an empty string, and @types/node is not installed: read the file
// through a computed module name (the test runs on Node).
const nodeFs = 'node:fs';
const { readFileSync } = (await import(nodeFs)) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
};
const css = readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8');

describe('styles.css: the chart page grid', () => {
  it('puts input, results, tools in one column below 676 px', () => {
    expect(css).toMatch(
      /\.layout\.chart-layout\s*{[^}]*grid-template-areas:\s*"input"\s*"results"\s*"tools"/,
    );
    for (const cell of ['input', 'tools', 'results']) {
      expect(css).toMatch(new RegExp(`\\.chart-area-${cell}\\s*{\\s*grid-area:\\s*${cell};`));
    }
  });

  it('puts input and tools on the left and the results on the right from 676 px', () => {
    const media = css.slice(css.indexOf('@media (min-width: 676px)'));
    expect(media).toMatch(/grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
    // the second row takes the slack, so the tools sit under the input however tall the results are
    expect(media).toMatch(/grid-template-rows:\s*auto 1fr/);
    expect(media).toMatch(/grid-template-areas:\s*"input results"\s*"tools results"/);
  });

  it('leaves room above a second heading in a card (Rules under Birth)', () => {
    expect(css).toMatch(/\.card > h2 ~ h2\s*{\s*margin-top:\s*16px;/);
  });
});
