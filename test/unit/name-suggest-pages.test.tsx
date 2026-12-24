// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_NAME_SELECTION, DEFAULT_SUGGEST } from '../../src/engine/name';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, modules, rules } from '../../src/ui/chartState';
import {
  avoidText,
  nameInput,
  nameSelection,
  setNameEnabled,
  suggestGender,
  suggestOptions,
  suggestView,
  tableState,
} from '../../src/ui/nameState';
import { NamePage } from '../../src/ui/pages/NamePage';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
async function waitUntil(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 300 && !cond(); i++) await sleep(20);
  expect(cond()).toBe(true);
}
const click = (el: Element | null | undefined) =>
  act(() => {
    (el as HTMLElement).click();
  });
const view = () => {
  const v = suggestView.value;
  if (v.status !== 'done') throw new Error(`view is ${v.status}`);
  return v;
};

describe('pages of suggestions', () => {
  let root: HTMLElement;
  const button = (text: string) =>
    Array.from(root.querySelectorAll('.name-pager button')).find((b) => b.textContent === text);
  const names = () =>
    Array.from(root.querySelectorAll('.name-suggest-list li strong')).map(
      (e) => e.textContent?.slice(1) ?? '',
    );
  const search = async () => {
    await click(
      Array.from(root.querySelectorAll('button')).find((b) =>
        b.textContent?.startsWith('Suggest'),
      ),
    );
    await waitUntil(() => suggestView.value.status === 'done' && !view().busy);
  };

  beforeEach(async () => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = { ...DEFAULT_BIRTH, date: '1992-12-29', time: '10:30', gender: 'm' };
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    nameInput.value = { surname: '李', given: '炎垚' };
    avoidText.value = '';
    nameSelection.value = DEFAULT_NAME_SELECTION;
    suggestOptions.value = { ...DEFAULT_SUGGEST, poolSize: 12, count: 5 };
    suggestGender.value = 'auto';
    suggestView.value = { status: 'idle' };
    render(<NamePage />, root);
    await waitUntil(() => tableState.value.status === 'ready');
  });
  afterEach(() => render(null, root));

  it('gives a listed name with a numeral its other score as well', async () => {
    const counts = { pool: 2, evaluated: 2, top: 90, ties: 1, left: 0, hidden: 0 };
    const candidates = [
      { given: '九思', total: 90 },
      { given: '思文', total: 80 },
    ];
    await act(() => {
      setNameEnabled('wuge', true);
      suggestView.value = {
        status: 'done',
        result: { candidates, evidence: false, ...counts },
        ...{ ms: 1, page: 1, pages: 1, offset: 0, hasNext: false, busy: false },
      };
    });
    const rows = Array.from(
      root.querySelectorAll('.name-suggest-list li'),
      (li) => li.textContent,
    );
    expect(rows[0]).toMatch(/90\.0 \(as written: \d+\.\d\)/);
    expect(rows[1]).not.toContain('as written');
  });

  it('shows one badge a score, although equal sums can differ in the last digit', async () => {
    const candidates = [
      { given: '甲乙', total: 97.17142857142856, same: 3 },
      { given: '丙丁', total: 97.17142857142855, same: 3 },
      { given: '戊己', total: 96, same: 1 },
    ];
    const counts = { pool: 6, evaluated: 10, top: 97.17142857142856, ties: 5, left: 4, hidden: 4 };
    await act(() => {
      suggestView.value = {
        status: 'done',
        result: { candidates, evidence: false, ...counts },
        ...{ ms: 1, page: 1, pages: 1, offset: 0, hasNext: false, busy: false },
      };
    });
    expect(Array.from(root.querySelectorAll('.name-badge'), (b) => b.textContent)).toEqual([
      '+3 same score',
      '+1 same score',
    ]);
  });

  it('has no pager before there is a second page, and a Next after a search with more names', async () => {
    expect(root.querySelector('.name-pager')).toBeNull();
    await search();
    expect(names()).toHaveLength(5);
    expect(root.querySelector('.name-suggest-list')?.getAttribute('start')).toBe('1');
    expect((button('Previous') as HTMLButtonElement).disabled).toBe(true);
    expect((button('Next') as HTMLButtonElement).disabled).toBe(false);
    expect(root.querySelector('.name-pager')?.textContent).toContain('Page 1:');
  });

  it('Next shows other names, numbered on; Previous brings the first page back unchanged', async () => {
    await search();
    const first = names();
    await click(button('Next'));
    await waitUntil(() => view().page === 2);
    const second = names();
    expect(second).toHaveLength(5);
    expect(second.filter((n) => first.includes(n))).toEqual([]);
    expect(root.querySelector('.name-suggest-list')?.getAttribute('start')).toBe('6');
    expect((button('Previous') as HTMLButtonElement).disabled).toBe(false);
    await click(button('Previous'));
    expect(view().page).toBe(1);
    expect(names()).toEqual(first);
    await click(button('Next')); // a page already computed comes back at once
    expect(view().page).toBe(2);
    expect(names()).toEqual(second);
  });

  it('walks through every name once and ends with Next off', async () => {
    await search();
    const total = view().result.candidates.length + view().result.left;
    const seen = [...names()];
    for (let i = 0; i < 80 && !(button('Next') as HTMLButtonElement).disabled; i++) {
      const page = view().page;
      await click(button('Next'));
      await waitUntil(() => suggestView.value.status === 'done' && view().page === page + 1);
      seen.push(...names());
    }
    expect((button('Next') as HTMLButtonElement).disabled).toBe(true);
    expect(view().hasNext).toBe(false);
    expect(new Set(seen).size).toBe(seen.length); // no name twice over the pages
    expect(seen.length).toBe(total); // and none left out
  });

  it('a new search starts again on the first page', async () => {
    await search();
    await click(button('Next'));
    await waitUntil(() => view().page === 2);
    await search();
    expect(view().page).toBe(1);
    expect(view().pages).toBe(1);
  });

  it('speaks Chinese', async () => {
    await search();
    lang.value = 'zh';
    await sleep(0);
    expect(root.querySelector('.name-pager')?.textContent).toContain('下一页');
    expect(root.querySelector('.name-pager')?.textContent).toContain('第 1 页');
  });
});
