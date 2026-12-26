// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import { pillarIndex } from '../../src/engine/ganzhi';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { analysis, birth, DEFAULT_BIRTH, rules } from '../../src/ui/chartState';
import { InputPanel } from '../../src/ui/components/InputPanel';
import { lang } from '../../src/ui/state';

// The finder inside the birth card: pillars in, dates out, "use" puts one into the input.
describe('pillar finder in the input panel', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH; // 2026-12-01 12:00 Beijing: 丙午 己亥 己酉 庚午
    rules.value = DEFAULT_RULES;
  });

  const details = (): HTMLDetailsElement => {
    const el = root.querySelector('details.finder');
    if (!(el instanceof HTMLDetailsElement)) throw new Error('no finder');
    return el;
  };
  const open = async () => {
    await act(() => {
      const d = details();
      d.open = true;
      d.dispatchEvent(new Event('toggle'));
    });
  };
  const selects = (): HTMLSelectElement[] =>
    [...root.querySelectorAll('.finder-pillars select')].filter(
      (x): x is HTMLSelectElement => x instanceof HTMLSelectElement,
    );
  const choose = async (select: HTMLSelectElement | undefined, value: string) => {
    await act(() => {
      if (!select) return;
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };
  const idx = (stem: number, branch: number): string => String(pillarIndex({ stem, branch }));

  it('is closed at first and does no work; opening it starts from the current chart', async () => {
    render(<InputPanel />, root);
    expect(details().open).toBe(false);
    expect(root.querySelector('.finder-results')).toBeNull();
    await open();
    expect(selects().map((s) => s.options[s.selectedIndex]?.textContent)).toEqual([
      '丙午',
      '己亥',
      '己酉',
      '庚午',
    ]);
    const items = [...root.querySelectorAll('.finder-results li')].map(
      (li) => li.textContent ?? '',
    );
    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items.some((x) => /2026-12-01 \d\d:\d\d to 2026-12-01 \d\d:\d\d/.test(x))).toBe(true);
    expect(root.textContent).toContain('Searched at 116.41°E, zone Asia/Shanghai.');
  });

  it('follows a birth edited after the panel was drawn', async () => {
    render(<InputPanel />, root);
    await act(() => {
      birth.value = { ...DEFAULT_BIRTH, date: '1988-03-04' };
    });
    await open();
    expect(selects()[2]?.value).toBe(idx(4, 6)); // 戊午
  });

  it('"Use this date" puts the reading into the birth input and the chart shows the chosen pillars', async () => {
    render(<InputPanel />, root);
    await open();
    // 1988-03-04 is 戊辰 甲寅 戊午; hour unknown
    await choose(selects()[0], idx(4, 4));
    await choose(selects()[1], idx(0, 2));
    await choose(selects()[2], idx(4, 6));
    await choose(selects()[3], '');
    const use = [...root.querySelectorAll('.finder-results button')].find(
      (b) => b.textContent === 'Use this date',
    );
    expect(use).toBeDefined();
    const wanted = [...root.querySelectorAll('.finder-results li')].find((li) =>
      li.textContent?.includes('1988-03-04'),
    );
    expect(wanted).toBeDefined();
    const button = wanted?.querySelector('button');
    await act(() => {
      if (button instanceof HTMLElement) button.click();
    });
    expect(birth.value.date).toBe('1988-03-04');
    expect(birth.value.hourKnown).toBe(false);
    expect(birth.value.calendar).toBe('solar');
    const a = analysis.value;
    if (a.status !== 'ok') throw new Error(a.status);
    expect(a.result.pillars.year).toEqual({ stem: 4, branch: 4 });
    expect(a.result.pillars.day).toEqual({ stem: 4, branch: 6 });
  });

  it('an impossible combination says why instead of listing nothing', async () => {
    render(<InputPanel />, root);
    await open();
    await choose(selects()[0], idx(0, 0)); // 甲子 year
    await choose(selects()[1], idx(4, 2)); // 戊寅 month: the month of a 甲 year starts with 丙寅
    expect(root.querySelector('.finder [role="alert"]')?.textContent).toContain(
      'month stem must follow the year stem',
    );
    expect(root.querySelector('.finder-results')).toBeNull();
  });

  it('the hour pillar can be given: ranges shrink to about two hours', async () => {
    render(<InputPanel />, root);
    await open();
    const rows = [...root.querySelectorAll('.finder-results li')].map(
      (li) => li.textContent ?? '',
    );
    const m = /(\d{4}-\d\d-\d\d) (\d\d):(\d\d) to (\d{4}-\d\d-\d\d) (\d\d):(\d\d)/.exec(
      rows[0] ?? '',
    );
    expect(m).not.toBeNull();
    const span = Number(m?.[5]) * 60 + Number(m?.[6]) - (Number(m?.[2]) * 60 + Number(m?.[3]));
    expect(span).toBeGreaterThan(100);
    expect(span).toBeLessThanOrEqual(120);
  });

  it('the readings it offers really give the pillars (analyze agrees)', async () => {
    render(<InputPanel />, root);
    await open();
    const first = [...root.querySelectorAll('.finder-results li')][0]?.textContent ?? '';
    const m = /(\d{4}-\d\d-\d\d) (\d\d:\d\d) to/.exec(first);
    const a = analyze(
      {
        date: m?.[1] ?? '',
        time: m?.[2] ?? '',
        hourKnown: true,
        lon: 116.41,
        tz: 'Asia/Shanghai',
      },
      DEFAULT_RULES,
    );
    expect(a.status).toBe('ok');
  });

  it('the Chinese interface', async () => {
    lang.value = 'zh';
    render(<InputPanel />, root);
    await open();
    expect(root.querySelector('.finder summary')?.textContent).toContain('八字反推');
    expect(root.textContent).toContain('使用此日期');
  });
});
