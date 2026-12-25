// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_NAME_SELECTION, DEFAULT_SUGGEST } from '../../src/engine/name';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, modules, rules, updateBirth } from '../../src/ui/chartState';
import {
  avoidText,
  ensureTable,
  nameInput,
  nameSelection,
  runSuggest,
  suggestGender,
  suggestOptions,
  suggestView,
  tableState,
} from '../../src/ui/nameState';
import { NamePage } from '../../src/ui/pages/NamePage';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
async function waitUntil(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !cond(); i++) await sleep(20);
  expect(cond()).toBe(true);
}
const choose = (select: Element | null | undefined, value: string) =>
  act(() => {
    (select as HTMLSelectElement).value = value;
    select?.dispatchEvent(new Event('change', { bubbles: true }));
  });
const readingSelect = (root: ParentNode) =>
  Array.from(root.querySelectorAll('.module label'))
    .find((l) => ['Reading', '解读方式'].includes(l.firstChild?.textContent ?? ''))
    ?.querySelector('select');
const fitParams = () => nameSelection.value.params['element-fit'] ?? {};

describe('the element fit on the name page: choices and sources', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = { ...DEFAULT_BIRTH, date: '1992-12-29', time: '10:30' };
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    nameInput.value = { surname: '李', given: '炎垚' };
    avoidText.value = '';
    nameSelection.value = DEFAULT_NAME_SELECTION;
    suggestOptions.value = { ...DEFAULT_SUGGEST, poolSize: 40, count: 5 };
    suggestView.value = { status: 'idle' };
    suggestGender.value = 'auto';
    render(<NamePage />, root);
    await waitUntil(() => tableState.value.status === 'ready');
  });
  afterEach(() => {
    render(null, root);
    vi.unstubAllGlobals();
  });

  it('keeps the older reading by default and shows its own controls only', () => {
    expect(readingSelect(root)?.value).toBe('useful');
    expect(root.textContent).toContain('Season elements count as useful');
    expect(root.textContent).not.toContain('Weight of 扶抑');
    expect(root.querySelector('.name-weights')).toBeNull();
  });

  it('the combined reading shows the sources, the weight table and what the name covers', async () => {
    await choose(readingSelect(root), 'combined');
    expect(fitParams().mode).toBe('coverage');
    expect(readingSelect(root)?.value).toBe('combined');
    expect(root.textContent).toContain('Weight of 扶抑');
    expect(root.textContent).not.toContain('Season elements count as useful');
    const table = root.querySelector('.name-weight-table');
    expect(table).not.toBeNull();
    // the sources on, then the sum and the name's units: 扶抑, 调候, 补缺 + sum + name
    expect(table?.querySelectorAll('tbody tr')).toHaveLength(5);
    // every header cell has a name for a screen reader, the empty corner included
    expect(
      [...(table?.querySelectorAll('th') ?? [])].every(
        (th) => (th.textContent ?? '').trim() !== '',
      ),
    ).toBe(true);
    expect(root.textContent).toContain('Wanted elements the name carries: Fire, Earth.');
    expect(root.querySelector('.name-total-num')?.textContent).toMatch(/^\d+\.\d$/);
  });

  it('a preset is a whole reading: it resets the other coverage parameters', async () => {
    await choose(readingSelect(root), 'combined');
    await act(() => {
      nameSelection.value = {
        ...nameSelection.value,
        params: { 'element-fit': { ...fitParams(), nu: 2, wManual: 1 } },
      };
    });
    expect(readingSelect(root)?.value).toBe('custom');
    await choose(readingSelect(root), 'fuyi');
    expect(fitParams().wSeason).toBe(0);
    expect(fitParams().nu).toBeUndefined(); // back to its default
    expect(readingSelect(root)?.value).toBe('fuyi');
    // the scheme and the surname choices survive
    await act(() => {
      nameSelection.value = {
        ...nameSelection.value,
        params: { 'element-fit': { ...fitParams(), scheme: 'radical' } },
      };
    });
    await choose(readingSelect(root), 'combined');
    expect(fitParams().scheme).toBe('radical');
  });

  it('the own elements appear only when their weight is above zero', async () => {
    await choose(readingSelect(root), 'combined');
    expect(root.textContent).not.toContain('Own: wood');
    await choose(readingSelect(root), 'manual');
    expect(root.textContent).toContain('Own: wood');
    await choose(readingSelect(root), 'useful');
    expect(readingSelect(root)?.value).toBe('useful');
    expect(root.textContent).not.toContain('Own: wood');
  });

  it('the finer conventions sit under "advanced"', async () => {
    await choose(readingSelect(root), 'combined');
    const advanced = root.querySelector('details.param');
    expect(advanced?.textContent).toContain('An avoided element weighs');
    expect(root.querySelector('.module > .param')?.textContent).not.toContain(
      'Value of a repeated element',
    );
  });

  it('a source that has nothing to say on this chart is named, not hidden', async () => {
    updateBirth({ date: '2026-04-10', time: '12:00' }); // a mild month: no season need ...
    modules.value = { ...DEFAULT_SELECTION, params: { tiaohou: { method: 'seasonal' } } }; // ... for the simple rule
    await choose(readingSelect(root), 'tiaohou');
    expect(root.textContent).toContain('nothing to say');
    expect(root.textContent).toContain('调候');
    expect(root.querySelector('.name-weight-table')).toBeNull();
  });

  it('speaks Chinese', async () => {
    lang.value = 'zh';
    await sleep(0);
    await choose(readingSelect(root), 'combined');
    expect(root.textContent).toContain('各五行对此命盘的价值');
    expect(root.textContent).toContain('名字已有的所需五行');
  });
});

describe('the suggest worker', () => {
  beforeEach(async () => {
    nameSelection.value = DEFAULT_NAME_SELECTION;
    ensureTable();
    await waitUntil(() => tableState.value.status === 'ready');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('a worker that fails to start ends the search with an error, and the next search starts a new one', async () => {
    let started = 0;
    let stopped = 0;
    class Broken extends EventTarget {
      constructor() {
        super();
        started++;
        setTimeout(
          () => this.dispatchEvent(new ErrorEvent('error', { message: 'chunk missing' })),
          0,
        );
      }
      postMessage(): void {}
      terminate(): void {
        stopped++;
      }
    }
    vi.stubGlobal('Worker', Broken);
    await runSuggest();
    expect(suggestView.value).toEqual({ status: 'error', message: 'chunk missing' });
    expect(stopped).toBe(1);
    await runSuggest();
    expect(started).toBe(2); // not the cached dead worker
    expect(suggestView.value.status).toBe('error');
  });
});
