// @vitest-environment jsdom
// the name page is a grid of four cells (the form, the modules, the result, the suggestions), not two
// independent columns. jsdom has no layout: this checks the cells and their order in the document; the CSS
// rules are in name-layout-css.test.ts and the positions in the browser check.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { tableState } from '../../src/ui/nameState';
import { NamePage } from '../../src/ui/pages/NamePage';
import { lang } from '../../src/ui/state';

describe('the name page layout', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    await act(() => render(<NamePage />, root));
    for (let i = 0; i < 300 && tableState.value.status !== 'ready'; i++) {
      await act(() => new Promise<void>((r) => setTimeout(r, 20)));
    }
  });

  it('has four cells in document order: the form, the modules, the result, the suggestions', () => {
    const cells = Array.from(root.querySelectorAll('.name-layout > *'));
    expect(
      cells.map((c) =>
        c.className
          .replace(/\bname-area\b/, '')
          .replace(/\bstack\b/, '')
          .trim(),
      ),
    ).toEqual(['name-area-form', 'name-area-modules', 'name-area-result', 'name-area-suggest']);
    expect(cells[0]?.querySelectorAll(':scope > section.card')).toHaveLength(1); // the form card
    expect(cells[1]?.querySelectorAll(':scope > section.card')).toHaveLength(1); // the modules card
    expect(cells[1]?.textContent).toContain('Scoring modules');
    expect(cells[2]?.textContent).toContain('Result');
    expect(cells[3]?.textContent).toContain('Suggest names');
  });

  it('starts with a skip link that gives the result the focus (the modules are some thirty controls)', () => {
    const first = root.querySelector('.name-area-form')?.querySelector('button, a, input, select');
    expect(first?.classList.contains('skip-link')).toBe(true);
    expect(first?.textContent).toBe('Skip to the results');
    act(() => (first as HTMLButtonElement).click());
    expect(document.activeElement).toBe(root.querySelector('.name-area-result'));
  });
});
