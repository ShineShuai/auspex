// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_NAME_SELECTION } from '../../src/engine/name';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, modules, rules } from '../../src/ui/chartState';
import { avoidText, nameInput, nameSelection, tableState } from '../../src/ui/nameState';
import { NamePage } from '../../src/ui/pages/NamePage';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
async function waitUntil(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 300 && !cond(); i++) await sleep(20);
  expect(cond()).toBe(true);
}

describe('the total: mean or penalties', () => {
  let root: HTMLElement;
  const totalSelect = () =>
    Array.from(root.querySelectorAll('label'))
      .find((l) => ['Total', '总分算法'].includes(l.firstChild?.textContent ?? ''))
      ?.querySelector('select') as HTMLSelectElement;
  const choose = (value: string) =>
    act(() => {
      const s = totalSelect();
      s.value = value;
      s.dispatchEvent(new Event('change', { bubbles: true }));
    });
  const rowOf = (name: RegExp) =>
    Array.from(root.querySelectorAll('.name-table tr')).find((r) =>
      name.test(r.textContent ?? ''),
    );

  beforeEach(async () => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = { ...DEFAULT_BIRTH, date: '1992-12-29', time: '10:30' };
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    nameInput.value = { surname: '李', given: '沐宸' };
    avoidText.value = '';
    nameSelection.value = DEFAULT_NAME_SELECTION;
    render(<NamePage />, root);
    await waitUntil(() => tableState.value.status === 'ready');
  });
  afterEach(() => render(null, root));

  it('starts with the weighted mean: every module shows its share of the score', () => {
    expect(totalSelect().value).toBe('mean');
    expect(root.textContent).not.toContain('can take off');
    expect(root.textContent).toMatch(/\d+% of the score/);
    expect(root.textContent).not.toContain('points (at most');
  });

  it('penalties: the sound and the taboo check show what they take off, the others their share', async () => {
    await choose('penalty');
    expect(nameSelection.value.combine).toBe('penalty');
    expect(root.textContent).toContain('is the most points each can take off');
    const sound = rowOf(/Sound|音律|Tone/i);
    expect(root.textContent).toMatch(/−\d+\.\d points \(at most 15\)/);
    expect(root.textContent).toMatch(/−\d+\.\d points \(at most 10\)/);
    expect(sound).toBeDefined();
    expect(root.textContent).toMatch(/100% of the score/); // the one merit module carries the mean
    await choose('mean');
    expect(nameSelection.value.combine).toBe('mean');
    expect(root.textContent).not.toContain('points (at most');
  });

  it('speaks Chinese', async () => {
    await choose('penalty');
    lang.value = 'zh';
    await sleep(0);
    expect(root.textContent).toContain('最多可扣的分数');
    expect(root.textContent).toMatch(/扣 \d+\.\d 分（最多 15）/);
    expect(root.textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
  });
});
