// @vitest-environment jsdom
import { Solar } from 'lunar-typescript';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { encodeShared } from '../../src/engine/share';
import { analysis, birth, DEFAULT_BIRTH, loadFromHash, rules } from '../../src/ui/chartState';
import { InputPanel } from '../../src/ui/components/InputPanel';
import { collectShared } from '../../src/ui/shareHooks';
import { lang } from '../../src/ui/state';

// The lunar-date input: calendar switch, leap month, day limits, validation, share link. Owner: Dev A.
describe('lunar birth input', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
  });

  const pillarsText = (): string => {
    const a = analysis.value;
    return a.status === 'ok' ? JSON.stringify(a.result.pillars) : a.status;
  };
  const select = (label: string): HTMLSelectElement => {
    const el = [...root.querySelectorAll('label')]
      .find((l) => l.textContent?.startsWith(label))
      ?.querySelector('select');
    if (!(el instanceof HTMLSelectElement)) throw new Error(`no select "${label}"`);
    return el;
  };
  const choose = async (label: string, value: string) => {
    const el = select(label);
    await act(() => {
      el.value = value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };
  const setYear = async (year: string) => {
    const el = root.querySelector('.lunar-field input[type="number"]');
    if (!(el instanceof HTMLInputElement)) throw new Error('no year input');
    await act(() => {
      el.value = year;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const leapBox = (): HTMLInputElement => {
    const el = root.querySelector('.lunar-field input[type="checkbox"]');
    if (!(el instanceof HTMLInputElement)) throw new Error('no leap checkbox');
    return el;
  };

  it('solar mode shows the lunar date of the chosen day (oracle: lunar-typescript)', () => {
    render(<InputPanel />, root);
    const l = Solar.fromYmd(2026, 12, 1).getLunar();
    const month = Math.abs(l.getMonth());
    expect(root.textContent).toContain(
      `Lunar: year ${l.getYear()}, month ${month}, day ${l.getDay()}`,
    );
  });

  it('switching to lunar converts the date and leaves the chart unchanged; switching back restores it', async () => {
    render(<InputPanel />, root);
    const before = pillarsText();
    await choose('Calendar', 'lunar');
    const l = Solar.fromYmd(2026, 12, 1).getLunar();
    expect(birth.value.calendar).toBe('lunar');
    expect(birth.value.date).toBe(
      `${l.getYear()}-${String(Math.abs(l.getMonth())).padStart(2, '0')}-${String(l.getDay()).padStart(2, '0')}`,
    );
    expect(root.querySelector('.lunar-field')).not.toBeNull();
    expect(root.textContent).toContain('= 2026-12-01 (Gregorian)');
    expect(pillarsText()).toBe(before);
    await choose('Calendar', 'solar');
    expect(birth.value.date).toBe('2026-12-01');
    expect(birth.value.calendar).toBe('solar');
    expect(pillarsText()).toBe(before);
  });

  it('a leap month needs its checkbox: 闰二月初一 of 2023 is 2023-03-22', async () => {
    birth.value = { ...DEFAULT_BIRTH, calendar: 'lunar', date: '2023-02-01', leap: false };
    render(<InputPanel />, root);
    expect(leapBox().disabled).toBe(false); // 2023 has a leap 2nd month
    expect(root.textContent).toContain('= 2023-02-20 (Gregorian)');
    await act(() => leapBox().click());
    expect(birth.value.leap).toBe(true);
    expect(root.textContent).toContain('= 2023-03-22 (Gregorian)');
    const a = analysis.value;
    expect(a.status).toBe('ok');
    await choose('Month', '3');
    expect(leapBox().disabled).toBe(true); // month 3 of 2023 is an ordinary month
    expect(birth.value.leap).toBe(false);
  });

  it('changing to a year without that leap month clears the flag', async () => {
    birth.value = { ...DEFAULT_BIRTH, calendar: 'lunar', date: '2023-02-01', leap: true };
    render(<InputPanel />, root);
    await setYear('2024');
    expect(birth.value.leap).toBe(false);
    expect(leapBox().disabled).toBe(true);
  });

  it('the day list follows the month length (29 or 30)', async () => {
    birth.value = { ...DEFAULT_BIRTH, calendar: 'lunar', date: '2024-01-30', leap: false };
    render(<InputPanel />, root);
    const optionCount = () => select('Day').options.length;
    const first = optionCount();
    expect([29, 30]).toContain(first);
    await choose('Month', '2');
    expect([29, 30]).toContain(optionCount());
    // a 30th day chosen in a long month is clamped when the new month has 29 days
    birth.value = { ...birth.value, date: '2024-01-30' };
    await choose('Month', '2');
    const d = Number(birth.value.date.slice(8, 10));
    expect(d).toBeLessThanOrEqual(select('Day').options.length);
  });

  it('a lunar year outside 1899-2100 shows a message and no chart', async () => {
    birth.value = { ...DEFAULT_BIRTH, calendar: 'lunar', date: '2024-01-01', leap: false };
    render(<InputPanel />, root);
    await setYear('1800');
    expect(root.textContent).toContain('does not exist');
    expect(analysis.value.status).toBe('invalid');
  });

  it('the year field can be emptied and retyped; the date follows only a whole year', async () => {
    birth.value = { ...DEFAULT_BIRTH, calendar: 'lunar', date: '2024-01-01', leap: false };
    render(<InputPanel />, root);
    const field = (): HTMLInputElement => {
      const el = root.querySelector('.lunar-field input[type="number"]');
      if (!(el instanceof HTMLInputElement)) throw new Error('no year input');
      return el;
    };
    const el = field();
    expect(el.value).toBe('2024');
    await setYear('');
    expect(field()).toBe(el); // the same element: it keeps focus
    expect(el.value).toBe(''); // shows what is typed, not 0 or the old year
    expect(birth.value.date).toBe('2024-01-01'); // nothing to follow yet
    for (const typed of ['1', '19', '198', '1985']) await setYear(typed);
    expect(el.value).toBe('1985');
    expect(birth.value.date.slice(0, 4)).toBe('1985');
    // too many digits: shown as typed, the date stays on the last whole year, and the field returns to it on blur
    await setYear('19851');
    expect(el.value).toBe('19851');
    expect(birth.value.date.slice(0, 4)).toBe('1985');
    await act(() => {
      el.dispatchEvent(new Event('blur'));
    });
    expect(el.value).toBe('1985');
    // emptied and left: the last whole year comes back
    await setYear('');
    await act(() => {
      el.dispatchEvent(new Event('blur'));
    });
    expect(el.value).toBe('1985');
    expect(analysis.value.status).toBe('ok');
  });

  it('a four-digit year outside the tables is a typed value with a message, not a reset', async () => {
    birth.value = { ...DEFAULT_BIRTH, calendar: 'lunar', date: '2024-01-01', leap: false };
    render(<InputPanel />, root);
    await setYear('2101');
    const el = root.querySelector('.lunar-field input[type="number"]') as HTMLInputElement;
    expect(el.value).toBe('2101');
    expect(root.textContent).toContain('does not exist');
  });

  it('before 1929 the interface warns about almanac differences', () => {
    birth.value = { ...DEFAULT_BIRTH, date: '1925-05-05' };
    render(<InputPanel />, root);
    expect(root.textContent).toContain('Before 1929');
  });

  it('Chinese interface: month and day names', async () => {
    lang.value = 'zh';
    birth.value = { ...DEFAULT_BIRTH, calendar: 'lunar', date: '2024-01-01', leap: false };
    render(<InputPanel />, root);
    expect(select('月').textContent).toContain('正月');
    expect(select('日').textContent).toContain('初一');
    expect(root.textContent).toContain('= 公历 2024-02-10');
  });

  it('a share link keeps the calendar and the leap flag, and solar births stay plain', async () => {
    birth.value = { ...DEFAULT_BIRTH, calendar: 'lunar', date: '2023-02-01', leap: true };
    const shared = collectShared({ includeBirth: true });
    expect(shared?.birth).toMatchObject({ date: '2023-02-01', calendar: 'lunar', leap: true });
    birth.value = DEFAULT_BIRTH;
    expect(collectShared({ includeBirth: true })?.birth).not.toHaveProperty('calendar');
    const token = await encodeShared({
      v: 1,
      rules: DEFAULT_RULES,
      ...(shared?.birth ? { birth: shared.birth } : {}),
    });
    expect(await loadFromHash(`#/chart?s=${token}`)).toBe(true);
    expect(birth.value).toMatchObject({ calendar: 'lunar', leap: true, date: '2023-02-01' });
    expect(analysis.value.status).toBe('ok');
  });

  it('a birth the link parser would refuse is left out of the link instead of breaking it', async () => {
    birth.value = { ...DEFAULT_BIRTH, lon: Number.NaN }; // the longitude field was cleared
    expect(collectShared({ includeBirth: true })?.birth).toBeUndefined();
    birth.value = { ...DEFAULT_BIRTH, tz: 'Asia/Shanghai ' }; // a stray space
    expect(collectShared({ includeBirth: true })?.birth).toBeUndefined();
    birth.value = { ...DEFAULT_BIRTH, lon: 120 };
    expect(collectShared({ includeBirth: true })?.birth?.lon).toBe(120);
    // the rules still travel
    birth.value = { ...DEFAULT_BIRTH, lon: Number.NaN };
    expect(collectShared({ includeBirth: true })?.rules).toEqual(DEFAULT_RULES);
  });
});
