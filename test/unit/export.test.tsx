// @vitest-environment jsdom
// Export: the JSON file, the text summary, and the card with its three buttons (copy, download, print).
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportChart } from '../../src/engine/export';
import { CONVENTIONS_VERSION, DEFAULT_RULES, profileId } from '../../src/engine/profile';
import { chartSummary } from '../../src/i18n/summary';
import { App } from '../../src/ui/app';
import {
  analyzeBirth,
  type BirthInput,
  birth,
  DEFAULT_BIRTH,
  evaluateFor,
  modules,
  resolvedSelection,
  rules,
} from '../../src/ui/chartState';
import { lang } from '../../src/ui/state';

const male = { ...DEFAULT_BIRTH, gender: 'm' as const };
function chart(input: BirthInput = male) {
  birth.value = input;
  const a = analyzeBirth(input, DEFAULT_RULES);
  if (a.status !== 'ok') throw new Error(a.status);
  return { a, ev: evaluateFor(a) };
}
const selection = () => resolvedSelection(modules.value);
const nonFinite = (x: unknown, path = ''): string[] =>
  typeof x === 'number'
    ? Number.isFinite(x)
      ? []
      : [path]
    : x && typeof x === 'object'
      ? Object.entries(x).flatMap(([k, v]) => nonFinite(v, `${path}.${k}`))
      : [];

describe('the JSON export', () => {
  it('says what it is, which conventions and which profile made it', () => {
    const { a, ev } = chart();
    const out = exportChart({
      a,
      ev,
      input: { ...male },
      rules: DEFAULT_RULES,
      selection: selection(),
    });
    expect(out.format).toBe('auspex-chart');
    expect(out.version).toBe(1);
    expect(out.conventions).toBe(CONVENTIONS_VERSION);
    expect(out.profile).toBe(profileId({ rules: DEFAULT_RULES, modules: selection() }));
    expect(out.rules).toEqual(DEFAULT_RULES);
    expect(out.input).toMatchObject({ date: '2026-12-01', gender: 'm' });
  });

  it('holds the four pillars as text, and no hour while the hour is unknown', () => {
    const { a, ev } = chart();
    const out = exportChart({ a, ev, input: {}, rules: DEFAULT_RULES, selection: selection() });
    expect(out.pillars).toEqual({ year: '丙午', month: '己亥', day: '己酉', hour: '庚午' });
    const noHour = chart({ ...male, hourKnown: false });
    const out2 = exportChart({
      a: noHour.a,
      ev: noHour.ev,
      input: {},
      rules: DEFAULT_RULES,
      selection: selection(),
    });
    expect(out2.pillars.hour).toBeNull();
    expect(out2.hourKnown).toBe(false);
  });

  it('holds the value of every module that produced one, and the steps in order', () => {
    const { a, ev } = chart();
    const out = exportChart({ a, ev, input: {}, rules: DEFAULT_RULES, selection: selection() });
    expect(Object.keys(out.values).sort()).toEqual(
      ['extras', 'fuyi', 'luck', 'relations', 'strength', 'tally', 'tiaohou'].sort(),
    );
    expect(out.values.extras).toBe(ev?.results.extras?.value);
    expect(out.trace[0]?.id).toBe('resolve'); // the chart's steps come first ...
    expect(out.trace.at(-1)?.id).toBe('luck'); // ... then the modules' steps in evaluation order
    expect(out.trace.length).toBe(a.trace.length + (ev?.order ?? []).length);
    // without a gender the luck module has nothing to say
    const none = chart({ ...DEFAULT_BIRTH, gender: '' });
    const out3 = exportChart({
      a: none.a,
      ev: none.ev,
      input: {},
      rules: DEFAULT_RULES,
      selection: selection(),
    });
    expect('luck' in out3.values).toBe(false);
  });

  it('survives JSON unchanged: no NaN, no Infinity, same text twice', () => {
    const { a, ev } = chart();
    const make = () =>
      exportChart({ a, ev, input: { ...male }, rules: DEFAULT_RULES, selection: selection() });
    const text = JSON.stringify(make());
    expect(nonFinite(JSON.parse(text))).toEqual([]);
    expect(JSON.stringify(JSON.parse(text))).toBe(text);
    expect(JSON.stringify(make())).toBe(text);
  });
});

describe('the text summary', () => {
  const summary = (L: 'en' | 'zh', input: BirthInput = male) => {
    const { a, ev } = chart(input);
    const val = <R,>(id: string): R | null => (ev?.results[id]?.value as R | undefined) ?? null;
    return chartSummary({ L, a, input, rules: DEFAULT_RULES, profile: 'abcd1234', val });
  };

  it('lists the profile, the birth, the rules, the pillars, the nayin and the day master', () => {
    const s = summary('en');
    expect(s).toContain(`auspex · conventions v${CONVENTIONS_VERSION} · Rules ID abcd1234`);
    expect(s).toContain('Birth: 2026-12-01 12:00 · Asia/Shanghai · 116.41°E · Male');
    expect(s).toContain('Rules: True solar time; the day changes at 23:00');
    expect(s).toContain('Pillars (year, month, day, hour): 丙午 己亥 己酉 庚午');
    expect(s).toContain('Nayin: 天河水 · 平地木 · 大驿土 · 路旁土');
    expect(s).toContain('Day master: 己 (Earth)');
  });

  it('gives the strength, the useful and avoided elements, the seasonal need and the luck', () => {
    const s = summary('en');
    expect(s).toMatch(/Strength: (Very weak|Weak|Balanced|Strong|Very strong) \(score \d+\)/);
    expect(s).toMatch(/Useful elements: .+ · to avoid: .+/);
    expect(s).toMatch(/Seasonal need \(调候\): .+/);
    expect(s).toMatch(/Luck: forward, first pillar from \d{4}-\d{2}-\d{2}: 庚子 \d{4}–\d{4}/);
  });

  it('is in Chinese, and leaves no placeholder in either language', () => {
    const zh = summary('zh');
    expect(zh).toContain('出生：2026-12-01 12:00 · Asia/Shanghai · 东经 116.41° · 男');
    expect(zh).toContain('日主：己（土）');
    expect(zh).toContain('四柱（年月日时）：丙午 己亥 己酉 庚午');
    for (const s of [zh, summary('en')]) expect(s).not.toMatch(/[{}]/);
  });

  it('marks an unknown hour in the birth, the pillars and the nayin, and the luck start as approximate', () => {
    const s = summary('en', { ...male, hourKnown: false });
    expect(s).toContain('2026-12-01 hour unknown');
    expect(s).toContain('丙午 己亥 己酉 ?');
    expect(s).toContain('Nayin: 天河水 · 平地木 · 大驿土 · ?');
    expect(s).toMatch(/Luck: forward, first pillar from ≈ /); // the start is approximate without the hour
  });

  it('leaves out the lines of a module that is off', () => {
    modules.value = { ...modules.value, enabled: ['tally'] };
    try {
      const s = summary('en');
      expect(s).not.toContain('Strength:');
      expect(s).not.toContain('Luck:');
      expect(s).toContain('Day master: 己 (Earth)');
    } finally {
      modules.value = {
        ...modules.value,
        enabled: ['tally', 'strength', 'fuyi', 'tiaohou', 'relations', 'extras', 'luck'],
      };
    }
  });
});

describe('the export card', () => {
  let root: HTMLElement;
  const button = (text: string) =>
    [...root.querySelectorAll('section.card.no-print button')].find((b) =>
      b.textContent?.includes(text),
    ) as HTMLButtonElement;
  const click = (text: string) =>
    act(async () => {
      button(text).click();
      await new Promise((r) => setTimeout(r, 0));
    });
  const readBlob = (blob: Blob): Promise<string> =>
    new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsText(blob);
    });

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    location.hash = '';
    lang.value = 'en';
    rules.value = DEFAULT_RULES;
    birth.value = male;
    act(() => render(<App />, root));
  });
  afterEach(() => {
    act(() => render(null, root));
    vi.restoreAllMocks();
  });

  it('sits under Share in the tools column, off paper, and not among the results', () => {
    const tools = root.querySelector('.layout > .stack.chart-area-tools');
    const titles = [...(tools?.querySelectorAll(':scope > section.card > h2') ?? [])].map(
      (h) => h.textContent,
    );
    expect(titles.slice(-2)).toEqual(['Share', 'Export']);
    expect(tools?.classList.contains('no-print')).toBe(true);
    expect(root.querySelector('.layout > .stack.chart-area-input.no-print')).not.toBeNull();
    const results = [
      ...root.querySelectorAll('.layout > .stack.chart-area-results > section.card'),
    ];
    expect(results.length).toBeGreaterThan(5);
    expect(results.some((c) => c.querySelector('h2')?.textContent === 'Export')).toBe(false);
    // the document order is what it always was: input, tools, results
    const order = [...(root.querySelector('.layout')?.children ?? [])].map((e) =>
      [...e.classList].find((c) => /^chart-area-/.test(c)),
    );
    expect(order).toEqual(['chart-area-input', 'chart-area-tools', 'chart-area-results']);
  });

  it('is not shown when there is no chart, and Modules and Share stay', () => {
    act(() => {
      birth.value = { ...male, date: '2026-13-45' };
    });
    const titles = [
      ...root.querySelectorAll('.layout > .stack.chart-area-tools > section.card > h2'),
    ];
    expect(titles.map((h) => h.textContent)).not.toContain('Export');
    expect(titles.map((h) => h.textContent)).toContain('Share');
  });

  it('copies the summary in the language of the page', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await click('Copy as text');
    expect(writeText).toHaveBeenCalledOnce();
    expect(writeText.mock.calls[0]?.[0]).toContain(
      'Pillars (year, month, day, hour): 丙午 己亥 己酉 庚午',
    );
    expect(root.textContent).toContain('Copied.');
  });

  it('says so when copying fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await click('Copy as text');
    expect(root.textContent).toContain('Copying failed');
  });

  it('announces the outcome of copying (a live region that exists before its text does)', async () => {
    const card = () =>
      [...root.querySelectorAll('.chart-area-tools > section.card')].find(
        (c) => c.querySelector('h2')?.textContent === 'Export',
      );
    expect(card()?.querySelector('[role="status"]')?.textContent).toBe('');
    const share = [...root.querySelectorAll('.chart-area-tools > section.card')].find(
      (c) => c.querySelector('h2')?.textContent === 'Share',
    );
    expect(share?.querySelector('[role="status"]')?.textContent).toBe('');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    await click('Copy as text');
    expect(card()?.querySelector('[role="status"]')?.textContent).toContain('Copied');
  });

  it('downloads the JSON under a name with the date and the profile', async () => {
    let blob: Blob | undefined;
    let name = '';
    URL.createObjectURL = vi.fn((b: Blob) => {
      blob = b;
      return 'blob:x';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      name = this.download;
    });
    await click('Download JSON');
    const id = profileId({ rules: DEFAULT_RULES, modules: selection() });
    expect(name).toBe(`auspex-2026-12-01-${id}.json`);
    const data = JSON.parse(await readBlob(blob as Blob));
    expect(data.format).toBe('auspex-chart');
    expect(data.profile).toBe(id);
    expect(data.pillars.day).toBe('己酉');
  });

  it('prints through the browser', async () => {
    const print = vi.fn();
    window.print = print;
    await click('Print or save as PDF');
    expect(print).toHaveBeenCalledOnce();
  });

  it('puts the birth and the profile on the paper, where the input panel is not', () => {
    const head = root.querySelector('.print-only.print-head');
    expect(head?.textContent).toContain('2026-12-01 12:00');
    expect(head?.textContent).toContain(`conventions v${CONVENTIONS_VERSION}`);
  });
});
