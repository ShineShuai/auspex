// @vitest-environment jsdom
import { Solar } from 'lunar-typescript';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { termSeconds } from '../../src/engine/time/terms';
import { birth, DEFAULT_BIRTH, rules } from '../../src/ui/chartState';
import { compareMode } from '../../src/ui/compareState';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { lang } from '../../src/ui/state';

// The hours view: thirteen charts of the birth date, one per possible hour (early and late 子 apart).
// The chart: 2026-12-01 12:00 Beijing, 丙午 己亥 己酉 庚午.
describe('hours view', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    compareMode.value = 'hours';
  });

  const rows = (): HTMLTableRowElement[] => [
    ...root.querySelectorAll<HTMLTableRowElement>('.hours-table tbody tr'),
  ];
  /** [label, clock, year, month, day, hour] of each row. */
  const grid = (): string[][] =>
    rows().map((r) => [
      r.querySelector('th')?.textContent ?? '',
      ...[...r.querySelectorAll('td')].map((td) => td.textContent ?? ''),
    ]);
  const set = async (patch: Partial<typeof DEFAULT_BIRTH>) => {
    await act(() => {
      birth.value = { ...birth.value, ...patch };
    });
  };

  it('thirteen rows, early 子 to late 子, each with the clock it was computed at', () => {
    render(<ComparePage />, root);
    const g = grid();
    expect(g).toHaveLength(13);
    expect(g.map((r) => r[1])).toEqual([
      '00:30',
      '02:00',
      '04:00',
      '06:00',
      '08:00',
      '10:00',
      '12:00',
      '14:00',
      '16:00',
      '18:00',
      '20:00',
      '22:00',
      '23:30',
    ]);
    expect(g[0]?.[0]).toBe('子 early (00–01)');
    expect(g[1]?.[0]).toMatch(/^丑 \(01–03\)/);
    expect(g[12]?.[0]).toBe('子 late (23–24)');
  });

  it('hand-worked for 己酉 day: 甲子 乙丑 ... 乙亥, then the late 子 hour belongs to the next day, 庚戌: 丙子', () => {
    render(<ComparePage />, root);
    const g = grid();
    expect(g.map((r) => r[5]).join(' ')).toBe(
      '甲子 乙丑 丙寅 丁卯 戊辰 己巳 庚午 辛未 壬申 癸酉 甲戌 乙亥 丙子',
    );
    expect(g.map((r) => r[4]).join(' ')).toBe(`${'己酉 '.repeat(12)}庚戌`);
    expect(new Set(g.map((r) => r[2]))).toEqual(new Set(['丙午']));
    expect(new Set(g.map((r) => r[3]))).toEqual(new Set(['己亥']));
  });

  it('labels each row with the hour of its pillar, not of the clock (76°E: solar time -2 h 45 min)', async () => {
    render(<ComparePage />, root);
    await set({ placeId: 'custom', lon: 76 });
    const g = grid();
    for (const r of g) expect(r[0]?.charAt(0)).toBe(r[5]?.charAt(1));
    expect(g[1]?.[0]).toMatch(/^子 late/); // the 02:00 clock is 23:15 solar time
  });

  it('marks the entered hour, and nothing when the hour is unknown', async () => {
    render(<ComparePage />, root);
    const marked = rows().filter((r) => r.classList.contains('current'));
    expect(marked).toHaveLength(1);
    expect(marked[0]?.querySelector('th')?.textContent).toContain('午');
    expect(marked[0]?.querySelector('th')?.textContent).toContain('entered');
    expect(marked[0]?.getAttribute('aria-current')).toBe('true');
    await set({ hourKnown: false });
    expect(rows().filter((r) => r.classList.contains('current'))).toHaveLength(0);
    expect(root.textContent).toContain('differ from the first row');
    await set({ hourKnown: true, time: '03:10' }); // 寅
    const again = rows().filter((r) => r.classList.contains('current'));
    expect(again).toHaveLength(1);
    expect(again[0]?.querySelector('th')?.textContent).toContain('寅');
  });

  it('a 节 inside the day: the pillars change after it and exactly those cells are shaded (立春 2027)', async () => {
    // 立春 2027 falls on 2027-02-04 at 09:xx Beijing time (lunar-typescript: its 节 table): 丙午 辛丑 before, 丁未 壬寅 after
    const oracle = Solar.fromYmd(2027, 6, 15).getLunar().getJieQiTable().立春;
    expect([oracle?.getMonth(), oracle?.getDay(), oracle?.getHour()]).toEqual([2, 4, 9]);
    const lichun = new Date((termSeconds(2027, 2) + 8 * 3600) * 1000);
    expect([lichun.getUTCMonth() + 1, lichun.getUTCDate(), lichun.getUTCHours()]).toEqual([
      2, 4, 9,
    ]);
    render(<ComparePage />, root);
    await set({ date: '2027-02-04', hourKnown: false });
    const g = grid();
    // the clocks 00:30 to 08:00 are before it, 10:00 to 23:30 after; the 节 splits 巳, which adds a row
    expect(g.slice(0, 6).map((r) => `${r[2]} ${r[3]}`)).toEqual(Array(6).fill('丙午 辛丑'));
    expect(g[5]?.[5]).toBe(g[6]?.[5]); // the same hour pillar on both sides of the 节
    expect(g.slice(6).every((r) => r[2] === '丁未' && r[3] === '壬寅')).toBe(true);
    expect(g.slice(6)).toHaveLength(8);
    const shaded = rows().map((r) => [...r.querySelectorAll('td.diff')].length);
    // the year and month cells of the eight later rows; the last row (late 子, 23:30) also has the next day's pillar
    expect(shaded).toEqual([0, 0, 0, 0, 0, 0, ...Array(7).fill(2), 3]);
  });

  it('with the hour known the shading is against the entered chart: born at noon on 立春 2027 (丁未 壬寅)', async () => {
    render(<ComparePage />, root);
    await set({ date: '2027-02-04', time: '12:00', hourKnown: true });
    const shaded = rows().map((r) => [...r.querySelectorAll('td.diff')].length);
    // the six rows before the 节 differ in year and month; the late 子 row (23:30) has the next day's pillar
    expect(shaded).toEqual([2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(root.textContent).toContain('differ from the entered chart');
  });

  it('against lunar-typescript: year, month and day pillars of all thirteen clocks, 60 dates 1950-2099', async () => {
    rules.value = { ...DEFAULT_RULES, solar: 'civil' };
    render(<ComparePage />, root);
    let seed = 20_261_216;
    const rnd = () => {
      seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const pad = (n: number) => String(n).padStart(2, '0');
    let compared = 0;
    while (compared < 60) {
      const y = 1950 + Math.floor(rnd() * 150);
      if (y >= 1986 && y <= 1991) continue; // Shanghai kept daylight saving: the oracle reads plain UTC+8
      const [m, d] = [1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28)];
      await set({ date: `${y}-${pad(m)}-${pad(d)}`, hourKnown: false });
      for (const r of grid()) {
        const [hh, mm] = (r[1] as string).split(':').map(Number) as [number, number];
        const l = Solar.fromYmdHms(y, m, d, hh, mm, 0).getLunar();
        expect(r.slice(2, 5), `${y}-${m}-${d} ${r[1]}`).toEqual([
          l.getYearInGanZhiExact(),
          l.getMonthInGanZhiExact(),
          l.getDayInGanZhiExact(),
        ]);
        expect((r[5] as string).charAt(1), `${y}-${m}-${d} ${r[1]} hour branch`).toBe(
          l.getTimeZhi(),
        );
      }
      compared++;
    }
  });

  it('says so when the birth is not valid', async () => {
    render(<ComparePage />, root);
    await set({ date: '' });
    expect(root.querySelector('.hours-table')).toBeNull();
    expect(root.textContent).toContain('Enter a valid birth on the Chart page first.');
  });

  it('the Chinese interface', async () => {
    lang.value = 'zh';
    render(<ComparePage />, root);
    expect([...root.querySelectorAll('.tabs button')][4]?.textContent).toBe('时辰');
    expect(grid()[0]?.[0]).toBe('子 早 (00–01)');
    expect(grid()[12]?.[0]).toBe('子 晚 (23–24)');
    expect(root.textContent).toContain('已输入');
  });
});
