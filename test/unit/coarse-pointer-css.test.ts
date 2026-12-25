// the tap targets of a touch screen. jsdom has no media queries or layout, so the rules are read as text; the sizes
// are measured in a browser (the audit of tools/browser-check/check.mjs asks for 44 px under touch emulation).
import { describe, expect, it } from 'vitest';

// Vitest hands a stylesheet import over as an empty string, and @types/node is not installed: read the file
// through a computed module name (the test runs on Node).
const nodeFs = 'node:fs';
const { readFileSync } = (await import(nodeFs)) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
};
const css = readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8');
const block = css.slice(css.indexOf('@media (pointer: coarse)'));

describe('styles.css: coarse pointers', () => {
  it('makes every kind of control at least 44 px high', () => {
    expect(css).toContain('@media (pointer: coarse)');
    for (const selector of [
      'button',
      'select',
      'input:not([type="checkbox"], [type="radio"])',
      'summary',
      '.finder summary',
      'nav a',
      'label.inline',
    ]) {
      expect(block.slice(0, block.indexOf('min-height: 44px'))).toContain(selector);
    }
    expect(block).toMatch(/min-height:\s*44px/);
  });

  it('makes buttons at least 44 px wide, the weight stepper of the name page included', () => {
    expect(block).toMatch(/button\s*{\s*min-width:\s*44px;/);
    expect(block).toMatch(/html \.name-weight button\s*{\s*min-width:\s*44px;/);
  });

  it('keeps the 24 px floor for a fine pointer (WCAG 2.5.8)', () => {
    expect(css).toMatch(/summary\s*{\s*box-sizing: border-box;\s*min-height:\s*24px;/);
  });
});
