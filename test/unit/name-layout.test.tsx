// @vitest-environment jsdom
// B-S19: the name page is a grid of three cells (the form with the modules, the result, the suggestions),
// not two independent columns. jsdom has no layout: this checks the order of the cells; the CSS rules are
// in name-layout-css.test.ts.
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

  it('has three cells in reading order: the form with the modules, the result, the suggestions', () => {
    const cells = Array.from(root.querySelectorAll('.name-layout > *'));
    expect(
      cells.map((c) =>
        c.className
          .replace(/\bname-area\b/, '')
          .replace(/\bstack\b/, '')
          .trim(),
      ),
    ).toEqual(['name-area-left', 'name-area-result', 'name-area-suggest']);
    const left = cells[0] as HTMLElement;
    expect(left.querySelectorAll(':scope > *')).toHaveLength(2); // the form card and the modules card
    expect(cells[1]?.textContent).toContain('Result');
    expect(cells[2]?.textContent).toContain('Suggest names');
  });
});
