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

describe('the total: the merit mean minus penalties', () => {
  let root: HTMLElement;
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

  it('has no choice of total any more, and says how the total is made', () => {
    const labels = Array.from(root.querySelectorAll('label')).map(
      (l) => l.firstChild?.textContent,
    );
    expect(labels).not.toContain('Total');
    expect(root.textContent).toContain('is the most points each can take off');
  });

  it('the sound and the taboo check show what they take off, the merit module its share', () => {
    const sound = rowOf(/Sound|音律|Tone/i);
    expect(sound).toBeDefined();
    expect(root.textContent).toMatch(/−\d+\.\d points \(at most 15\)/);
    expect(root.textContent).toContain('nothing off (at most 10)'); // clean: no sign, no "0.0"
    expect(root.textContent).not.toMatch(/−0\.0/);
    expect(root.textContent).toMatch(/100% of the score/); // the one merit module carries the mean
  });

  it('speaks Chinese', async () => {
    lang.value = 'zh';
    await sleep(0);
    expect(root.textContent).toContain('最多可扣的分数');
    expect(root.textContent).toMatch(/扣 \d+\.\d 分（最多 15）/);
    expect(root.textContent).toContain('不扣分（最多 10）');
    expect(root.textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
  });
});
