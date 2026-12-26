// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import names from '../../data/chars-names.json';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import {
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  GENDER_STRONG,
  nameRegistry,
} from '../../src/engine/name';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { encodeShared } from '../../src/engine/share';
import { en } from '../../src/i18n/en';
import { zh } from '../../src/i18n/zh';
import { birth, DEFAULT_BIRTH, modules, rules, updateBirth } from '../../src/ui/chartState';
import { optionKey, paramKey } from '../../src/ui/components/NameLabels';
import {
  adoptGiven,
  avoidText,
  ensureTable,
  nameInput,
  nameSelection,
  otherCount,
  setNameEnabled,
  setNameParam,
  suggestGender,
  suggestOptions,
  suggestView,
  tableState,
  typedNumerals,
} from '../../src/ui/nameState';
import { NamePage } from '../../src/ui/pages/NamePage';
import { collectShared, loadFromHash } from '../../src/ui/share';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
async function waitUntil(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !cond(); i++) await sleep(20);
  expect(cond()).toBe(true);
}
const click = (el: Element | null) => act(() => (el as HTMLElement).click());
const setValue = (el: Element | null, value: string) =>
  act(() => {
    (el as HTMLInputElement).value = value;
    el?.dispatchEvent(new Event('input', { bubbles: true }));
  });
/** The checkbox that switches a whole module on or off (not one of its parameters): 0 fit, 1 sound, 2 avoid-list, 3 wuge. */
const moduleToggle = (root: ParentNode, i: number) =>
  root.querySelectorAll('.module > label:first-child input')[i] ?? null;
const byText = (root: ParentNode, selector: string, text: string) =>
  Array.from(root.querySelectorAll(selector)).find((e) => e.textContent?.includes(text)) ?? null;

describe('NamePage', () => {
  let root: HTMLElement;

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
    render(<NamePage />, root);
    await waitUntil(() => tableState.value.status === 'ready');
  });

  it('shows the score of the default name with its three modules and three character cards', () => {
    // a whole number and a word; the exact total is in the tooltip
    expect(root.querySelector('.name-total-num')?.textContent).toMatch(/^\d+$/);
    expect(root.querySelector('.name-total-num')?.getAttribute('title')).toMatch(
      /^Exact total: \d+\.\d$/,
    );
    expect(root.querySelector('.name-band')?.textContent).toMatch(
      /^(Very good|Good|Fair|Weak) fit$/,
    );
    expect(root.querySelectorAll('.name-char')).toHaveLength(3);
    expect(root.querySelectorAll('.name-table tr')).toHaveLength(3); // element fit, sound, avoid-list
    expect(root.textContent).toContain('Kangxi 8 strokes · modern 7'); // 沐
    expect(root.textContent).toContain('Chart: useful');
  });

  it('rescoring follows the name; an invalid name shows the reason', async () => {
    const before = root.querySelector('.name-total-num')?.textContent;
    await setValue(root.querySelectorAll('.fields input')[1] ?? null, '轩');
    expect(root.querySelectorAll('.name-char')).toHaveLength(2);
    expect(root.querySelector('.name-total-num')?.textContent).not.toBe(before);
    await setValue(root.querySelectorAll('.fields input')[1] ?? null, 'ab');
    expect(root.textContent).toContain('Use Han characters only.');
    expect(root.querySelector('.name-total-num')).toBeNull();
  });

  it('unticking a module removes it; the merit modules share the mean, the defect modules show their penalty', async () => {
    const notes = () =>
      Array.from(root.querySelectorAll('.name-table td.muted')).map((e) => e.textContent ?? '');
    expect(notes()[0]).toBe('100% of the score'); // the one merit module is the whole mean
    expect(notes()[1]).toMatch(/^−\d+\.\d points \(at most 15\)$/); // sound
    expect(notes()[2]).toBe('nothing off (at most 10)'); // taboo: a clean name, not "−0.0 points"
    await click(moduleToggle(root, 1)); // sound off
    expect(root.querySelectorAll('.name-table tr')).toHaveLength(2);
    expect(notes()[1]).toMatch(/at most 10/);
    await click(moduleToggle(root, 3)); // three talents / five grids on: a second merit module
    expect(notes()).toEqual([
      '80% of the score', // element fit 40 of 50
      expect.stringMatching(/at most 10/),
      '20% of the score', // five grids 10 of 50
    ]);
    await click(root.querySelector('button[aria-label="Lower the weight"]')); // element fit 40 -> 35
    expect(nameSelection.value.weights['element-fit']).toBe(35);
  });

  it('three talents / five grids is opt-in, shows its note and five parts', async () => {
    expect(root.textContent).not.toContain('Kumasaki');
    await click(moduleToggle(root, 3));
    expect(root.textContent).toContain('Kumasaki');
    const row = byText(root, '.name-table tr', 'Three talents');
    expect(row?.textContent).toContain('人格');
    expect(row?.textContent).toContain('三才');
  });

  it('a character on the avoid-list is flagged, and the total can be capped', async () => {
    await setValue(root.querySelectorAll('.fields input')[2] ?? null, '宸');
    expect(root.textContent).toContain('宸: on your avoid-list');
    const free = Number(root.querySelector('.name-total-num')?.textContent);
    expect(free).toBeGreaterThan(40);
    const select = Array.from(root.querySelectorAll('select')).find((s) =>
      s.textContent?.includes('Cap the total'),
    );
    await act(() => {
      (select as HTMLSelectElement).value = 'cap';
      select?.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(root.querySelector('.name-total-num')?.textContent).toBe('40');
    expect(root.querySelector('.name-total-num')?.getAttribute('title')).toBe('Exact total: 40.0');
    expect(root.querySelector('.name-band')?.textContent).toBe('Weak fit');
    expect(root.textContent).toContain('capped at 40');
  });

  it('takes an avoid-list of any length', async () => {
    const input = root.querySelectorAll('.fields input')[2] ?? null;
    // Setting a value from a script ignores a length limit, so the attribute itself is checked.
    expect(input?.hasAttribute('maxlength')).toBe(false);
    await setValue(input, '甲乙丙丁戊己庚辛壬癸子丑寅卯宸'); // the fifteenth is in the default name
    expect(root.textContent).toContain('宸: on your avoid-list');
  });

  it('avoids a sound typed in pinyin and says how it read the list', async () => {
    await setValue(root.querySelectorAll('.fields input')[2] ?? null, 'chén zzz');
    expect(root.textContent).toContain('Read as: chen2 · zzz');
    expect(root.textContent).toContain('No data for: zzz');
    expect(root.textContent).toContain('宸: can sound like chen2, on your avoid-list');
  });

  it('says why the typed name can never be suggested', async () => {
    // 沐 is not among the 500 characters that the search combines by default
    expect(root.textContent).toContain(
      'never list this name: 沐 is not in the chosen characters.',
    );
    await setValue(root.querySelectorAll('.fields input')[2] ?? null, '宸');
    expect(root.textContent).toContain('宸 is on your avoid-list');
  });

  it('shows both ways of counting a numeral, and lets the setting choose the one that scores', async () => {
    const given = root.querySelectorAll('.fields input')[1] ?? null;
    await act(() => setNameEnabled('wuge', true));
    await setValue(given, '九思');
    expect(root.textContent).toContain('Numerals: both ways of counting');
    expect(root.textContent).toContain('by value (scores)');
    // the score beside a listed name is the one of the other column, not the ranking one again
    const [value, written] = typedNumerals.value?.counts ?? [];
    expect(written?.total).not.toBe(value?.total);
    expect(otherCount('九思')).toEqual({ numerals: 'written', total: written?.total });
    await act(() => setNameParam('wuge', 'numerals', 'written'));
    expect(root.textContent).toContain('as written (scores)');
    await setValue(given, '思文');
    expect(root.textContent).not.toContain('Numerals: both ways of counting');
  });

  it('flags characters outside the table and leaves out the modules that need them', async () => {
    await setValue(root.querySelectorAll('.fields input')[1] ?? null, '龘龘');
    expect(root.querySelectorAll('.name-char')).toHaveLength(3);
    nameInput.value = { surname: '李', given: '々' }; // no data, not even in the extra characters
    await sleep(0);
    expect(root.textContent).toContain('not in the character table');
    expect(root.textContent).toContain('Left out');
  });

  it('without a chart the element module is left out, with the reason', async () => {
    modules.value = { enabled: ['relations'], params: {} }; // no tally, fuyi or tiaohou
    await sleep(0);
    expect(root.textContent).toContain('No chart: the element module is skipped');
    expect(root.textContent).toContain('needs a chart');
    expect(root.textContent).toContain('Suggestions need a chart');
  });

  it('the receipt explains each step in the page language', async () => {
    expect(root.querySelector('.receipt')?.textContent).toMatch(/carry the elements/);
    lang.value = 'zh';
    await sleep(0);
    expect(root.querySelector('.receipt')?.textContent).toMatch(/的五行为/);
    expect(root.textContent).toContain('姓名评分');
    expect(root.textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
  });

  it('suggests names, and "Use" puts one into the form', async () => {
    const run = () => byText(root, 'button', 'Suggest') as HTMLButtonElement;
    expect(run().disabled).toBe(false);
    await click(run());
    await waitUntil(() => suggestView.value.status === 'done');
    const items = root.querySelectorAll('.name-suggest-list li');
    expect(items).toHaveLength(5);
    expect(root.textContent).toMatch(
      /5 names from a pool of 40 characters \(1560 names ranked in \d+ ms\)/,
    );
    // The scores saturate: the list says that the best names tie and what orders them.
    const view = suggestView.value;
    expect(view.status === 'done' && view.result.ties > 1).toBe(true);
    expect(root.textContent).toMatch(
      /names tie at 100\.0, so the order inside the tie is a tie-break/,
    );
    // the explanation is one click away, under the summary line: how to read the list
    const notes = root.querySelector('details.name-notes') as HTMLDetailsElement | null;
    expect(notes?.open).toBe(false);
    expect(notes?.querySelector('summary')?.textContent).toBe('How to read this list');
    expect(notes?.textContent).toContain('tie-break');
    expect(notes?.previousElementSibling?.textContent).toMatch(/names ranked in/);
    const given = items[0]?.querySelector('strong')?.textContent?.slice(1) ?? '';
    const use = Array.from(items[0]?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent === 'Use',
    );
    await click(use ?? null);
    expect(nameInput.value.given).toBe(given);
    expect((root.querySelectorAll('.fields input')[1] as HTMLInputElement).value).toBe(given);
  });

  it("suggests for the chart's gender, or for the sex that is chosen", async () => {
    const ofSex = (sign: 1 | -1) =>
      new Set(Array.from(names.c).filter((_, i) => sign * (names.g[i] ?? 0) >= GENDER_STRONG));
    const boysChars = ofSex(1);
    const girlsChars = ofSex(-1);
    const given = () =>
      Array.from(
        root.querySelectorAll('.name-suggest-list li strong'),
        (e) => e.textContent ?? '',
      );
    const run = async () => {
      suggestView.value = { status: 'idle' };
      await click(byText(root, 'button', 'Suggest'));
      await waitUntil(() => suggestView.value.status === 'done');
    };
    expect(root.textContent).toContain('Follow the chart (Any)');
    expect(root.textContent).toContain('ChineseNames');
    await act(() => updateBirth({ gender: 'm' }));
    expect(root.textContent).toContain('Follow the chart (Boy)');
    await act(() => updateBirth({ gender: 'f' }));
    expect(root.textContent).toContain('Follow the chart (Girl)');
    await run();
    const chars = (names: string[]) => names.flatMap((n) => Array.from(n.slice(1)));
    expect(chars(given()).filter((c) => boysChars.has(c))).toEqual([]);
    // The names that exist in the Guangdong data carry their count and the share of the sexes.
    expect(root.textContent).toMatch(/\d+\+ people, \d+% (men|women)/);
    expect(root.textContent).toContain('Pan et al. (AAAI 2023)');
    // An explicit choice beats the chart.
    suggestGender.value = 'boy';
    await sleep(0);
    await run();
    expect(chars(given()).filter((c) => girlsChars.has(c))).toEqual([]);
  });

  it('a failed table load shows an error and a retry that works', async () => {
    tableState.value = { status: 'error', message: 'chunk failed to load' };
    await sleep(0);
    expect(root.textContent).toContain('The character table could not be loaded.');
    expect(root.textContent).toContain('chunk failed to load');
    await click(byText(root, 'button', 'Retry'));
    await waitUntil(() => tableState.value.status === 'ready');
    expect(root.querySelector('.name-total-num')).not.toBeNull();
  });

  it('notes the order of the schools and underlines the cell each character uses', async () => {
    nameInput.value = { surname: '李', given: '明' };
    await waitUntil(() => root.querySelectorAll('.name-schools td').length > 0);
    // 李 and 明 both take their radical (the first row), whatever the later schools say.
    const rows = root.querySelectorAll('.name-schools tbody tr');
    expect(rows[0]?.querySelectorAll('td.used')).toHaveLength(2);
    expect(
      Array.from(rows, (r) => r.querySelector('th')?.textContent?.charAt(0)).slice(0, 4),
    ).toEqual(['1', '2', '3', '4']);
    expect(root.querySelectorAll('.name-schools td.used')).toHaveLength(2);
    const note = root.querySelector('.name-schools')?.nextElementSibling?.textContent ?? '';
    expect(note.split('→')).toHaveLength(4); // four schools in the order
    expect(root.querySelector('.name-schools')?.parentElement?.textContent).toContain(
      'one supplied table',
    );
  });

  it('shows the contested badge only where the first two schools differ', async () => {
    nameInput.value = { surname: '李', given: '熙' };
    await waitUntil(() => root.querySelectorAll('.name-char').length === 2);
    const badged = Array.from(
      root.querySelectorAll('.name-char'),
      (c) => c.querySelector('.badge.warn') !== null,
    );
    expect(badged).toEqual([false, true]);
  });

  it('lets the user pick between the readings of a character', async () => {
    nameInput.value = { surname: '王', given: '兴' };
    await waitUntil(() => root.querySelectorAll('select.name-reading').length > 0);
    const select = () =>
      Array.from(root.querySelectorAll('select.name-reading')).find((e) =>
        e.getAttribute('aria-label')?.endsWith('兴'),
      ) as HTMLSelectElement;
    expect(Array.from(select().options, (o) => o.value)).toEqual(['xīng', 'xìng']);
    await act(() => {
      select().value = 'xìng';
      select().dispatchEvent(new Event('change', { bubbles: true }));
    });
    await sleep(20);
    expect(select().value).toBe('xìng');
    adoptGiven('兴');
    await sleep(20);
    expect(select().value).toBe('xīng');
  });
});

describe('name state', () => {
  it('shares the name only when the birth data is included', async () => {
    nameInput.value = { surname: '王', given: '一' };
    expect(collectShared({ includeBirth: false })?.name).toBeUndefined();
    expect(collectShared({ includeBirth: true })?.name).toEqual({ surname: '王', given: '一' });
    nameInput.value = { surname: '李', given: '' };
    expect(collectShared({ includeBirth: true })?.name).toBeUndefined();
  });

  it('a link with a name restores it', async () => {
    const token = await encodeShared({
      v: 1,
      rules: DEFAULT_RULES,
      name: { surname: '张', given: '三' },
    });
    expect(await loadFromHash(`#/name?s=${token}`)).toBe(true);
    expect(nameInput.value).toEqual({ surname: '张', given: '三' });
  });

  it('ensureTable is safe to call repeatedly', async () => {
    ensureTable();
    ensureTable();
    await waitUntil(() => tableState.value.status === 'ready');
    updateBirth({});
    expect(tableState.value.status).toBe('ready');
  });
});

describe('messages follow the naming convention for every name module', () => {
  it('has a module name, every parameter and every option, in both languages', () => {
    for (const m of nameRegistry.modules) {
      const keys = [
        `nameMod${m.id
          .split('-')
          .map((w) => w[0]?.toUpperCase() + w.slice(1))
          .join('')}`,
      ];
      for (const [p, spec] of Object.entries(m.params)) {
        keys.push(String(paramKey(m.id, p)));
        if (spec.type === 'enum')
          for (const o of spec.options) keys.push(String(optionKey(m.id, p, o)));
      }
      for (const key of keys) {
        expect(key, `${m.id}: ${key}`).not.toBe('null');
        expect(key in en && key in zh, `${m.id}: ${key}`).toBe(true);
      }
    }
  });
});
