// @vitest-environment jsdom
// The shortlist on the name page: stars on the result and on the suggestions, one card with the scores side by side.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_NAME_SELECTION, DEFAULT_SUGGEST } from '../../src/engine/name';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, modules, rules } from '../../src/ui/chartState';
import {
  avoidText,
  nameInput,
  nameSelection,
  suggestGender,
  suggestOptions,
  suggestView,
  tableState,
} from '../../src/ui/nameState';
import { NamePage } from '../../src/ui/pages/NamePage';
import { MAX_SHORTLIST, shortlist } from '../../src/ui/shortlistState';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
async function waitUntil(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !cond(); i++) await sleep(20);
  expect(cond()).toBe(true);
}
const click = (el: Element | null | undefined) => act(() => (el as HTMLElement).click());
const byText = (root: ParentNode, selector: string, text: string) =>
  Array.from(root.querySelectorAll(selector)).find((e) => e.textContent?.includes(text)) ?? null;

describe('the shortlist on the name page', () => {
  let root: HTMLElement;
  const card = () => root.querySelector('.name-shortlist-card') as HTMLElement;
  const rows = () => Array.from(card().querySelectorAll('.name-shortlist > li'));
  const resultStar = () => root.querySelector('.name-total .name-star') as HTMLButtonElement;
  const typed = async (given: string) => {
    await act(() => {
      nameInput.value = { surname: '李', given };
    });
  };

  beforeEach(async () => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    nameInput.value = { surname: '李', given: '沐宸' };
    avoidText.value = '';
    nameSelection.value = DEFAULT_NAME_SELECTION;
    suggestOptions.value = { ...DEFAULT_SUGGEST, poolSize: 40, count: 5 };
    suggestView.value = { status: 'idle' };
    suggestGender.value = 'auto';
    shortlist.value = [];
    render(<NamePage />, root);
    await waitUntil(() => tableState.value.status === 'ready');
  });

  it('starts with a hint, in the same cell as the result', () => {
    expect(card().textContent).toContain('Star (☆) a name');
    expect(rows()).toHaveLength(0);
    expect(card().parentElement?.classList.contains('name-area-result')).toBe(true);
    expect(resultStar().getAttribute('aria-pressed')).toBe('false');
    expect(resultStar().getAttribute('aria-label')).toBe('Shortlist 李沐宸');
  });

  it('keeps the name of the star, with its whole-number score and band, and takes it off again', async () => {
    await click(resultStar());
    expect(resultStar().getAttribute('aria-pressed')).toBe('true');
    expect(card().querySelector('h2')?.textContent).toContain('1 of 12');
    const [row] = rows();
    expect(row?.querySelector('.name-short-name')?.textContent).toBe('李沐宸');
    expect(row?.querySelector('.name-short-score')?.textContent).toBe(
      root.querySelector('.name-total-num')?.textContent, // the same number as the headline of the result
    );
    expect(row?.querySelector('.name-band')?.textContent).toMatch(/fit$/);
    expect(row?.querySelector('.name-short-modules')?.textContent).toMatch(
      /Element fit.* \d+ · Sound.* \d+/,
    );
    await click(resultStar());
    expect(rows()).toHaveLength(0);
  });

  it('lists the names best first, and "Use" puts one into the form', async () => {
    await click(resultStar());
    await typed('文雨');
    await click(resultStar());
    await typed('沐宸');
    const scores = rows().map((r) => Number(r.querySelector('.name-short-score')?.textContent));
    expect(scores).toHaveLength(2);
    expect(scores[0]).toBeGreaterThanOrEqual(scores[1] as number);
    const second = rows()[1] as HTMLElement;
    const given = second.querySelector('.name-short-name')?.textContent?.slice(1) as string;
    await click(byText(second, 'button', 'Use'));
    expect(nameInput.value.given).toBe(given);
    expect(card().textContent).toContain('In the form now');
  });

  it('removes a name with its ×', async () => {
    await click(resultStar());
    await click(card().querySelector('button[aria-label="Remove 李沐宸 from the shortlist"]'));
    expect(shortlist.value).toEqual([]);
  });

  it('stars a suggestion', async () => {
    await click(byText(root, 'button', 'Suggest'));
    await waitUntil(() => suggestView.value.status === 'done');
    const first = root.querySelector('.name-suggest-list li');
    const full = first?.querySelector('strong')?.textContent ?? '';
    await click(first?.querySelector('.name-star'));
    expect(shortlist.value).toEqual([{ surname: '李', given: full.slice(1) }]);
    expect(first?.querySelector('.name-star')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('copies the list as text, one name a line', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await click(resultStar());
    await click(byText(card(), 'button', 'Copy the list'));
    await sleep(0); // the clipboard promise settles
    expect(writeText).toHaveBeenCalledOnce();
    expect(writeText.mock.calls[0]?.[0]).toMatch(
      /^1\. 李沐宸 {2}\d+ {2}(Very good|Good|Fair|Weak) fit$/,
    );
    expect(card().querySelector('[role="status"]')?.textContent).toBe('Copied.');
  });

  it(`stops at ${MAX_SHORTLIST} names: the star of a new one is disabled and says why`, async () => {
    await act(() => {
      shortlist.value = Array.from({ length: MAX_SHORTLIST }, (_, i) => ({
        surname: '王',
        given: `名${i}`,
      }));
    });
    expect(resultStar().disabled).toBe(true);
    expect(resultStar().title).toContain('full (12 names)');
    expect(
      card().querySelectorAll('.name-shortlist > li .muted.small:not(.name-short-modules)').length,
    ).toBeGreaterThan(0); // "no score" for names the data does not know
  });

  it('speaks Chinese', async () => {
    await click(resultStar());
    await act(() => {
      lang.value = 'zh';
    });
    expect(card().querySelector('h2')?.textContent).toContain('备选名单');
    expect(resultStar().getAttribute('aria-label')).toBe('加入备选名单：李沐宸');
    expect(card().textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
  });
});
