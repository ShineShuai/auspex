import { Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import { computePillars } from '../../src/engine';
import { type Pillar, pillarIndex, pillarName, yearPillar } from '../../src/engine/ganzhi';
import { monthlyPillars } from '../../src/engine/lunar/months';
import { jieAt, TERM_NAMES, termSeconds } from '../../src/engine/time/terms';

// 流月: the months of a BaZi year by 节. Oracle: lunar-typescript (month pillar at an instant, 节
// table), plus the forward engine (`computePillars`, `jieAt`) and hand-worked fixtures. Owner: Dev A.
const BJT = 8 * 3_600_000;
const names = (ps: readonly Pillar[]): string => ps.map(pillarName).join(' ');
const pillar = (s: string): Pillar => ({
  stem: '甲乙丙丁戊己庚辛壬癸'.indexOf(s.charAt(0)),
  branch: '子丑寅卯辰巳午未申酉戌亥'.indexOf(s.charAt(1)),
});
/** lunar-typescript's reading of an instant (unix seconds) on the Beijing clock. */
function oracleAt(sec: number) {
  const d = new Date(sec * 1000 + BJT);
  return Solar.fromYmdHms(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
  ).getLunar();
}

describe('monthlyPillars: hand-worked', () => {
  it('甲辰 year (2024): 五虎遁 gives 丙寅 for the first month, then the 60-cycle steps', () => {
    const ms = monthlyPillars(2024, []);
    expect(names(ms.map((m) => m.pillar))).toBe(
      '丙寅 丁卯 戊辰 己巳 庚午 辛未 壬申 癸酉 甲戌 乙亥 丙子 丁丑',
    );
    expect(ms.map((m) => m.jie).join(' ')).toBe(
      '立春 惊蛰 清明 立夏 芒种 小暑 立秋 白露 寒露 立冬 大雪 小寒',
    );
  });

  it('the first month of each year stem: 甲己 丙, 乙庚 戊, 丙辛 庚, 丁壬 壬, 戊癸 甲', () => {
    // years 1984 (甲子) .. 1993 (癸酉) cover the ten stems once
    const first = [1984, 1985, 1986, 1987, 1988, 1989, 1990, 1991, 1992, 1993].map((y) =>
      pillarName((monthlyPillars(y, [])[0] as { pillar: Pillar }).pillar),
    );
    expect(first.join(' ')).toBe('丙寅 戊寅 庚寅 壬寅 甲寅 丙寅 戊寅 庚寅 壬寅 甲寅');
  });

  it('the 丑 month belongs to the year that began at the previous 立春 (it opens at 小寒 of the next January)', () => {
    const last = monthlyPillars(2024, [])[11];
    expect(last?.startSec).toBe(termSeconds(2025, 0));
    expect(last?.endSec).toBe(termSeconds(2025, 2));
    const d = new Date((last?.startSec ?? 0) * 1000 + BJT);
    expect([d.getUTCFullYear(), d.getUTCMonth() + 1]).toEqual([2025, 1]);
  });

  const natal = [pillar('壬申'), pillar('甲午'), pillar('丁酉')];
  const key = (i: {
    kind: string;
    with: { pillar: string; part: string }[];
    element: number | null;
  }) => `${i.kind}|${i.with.map((w) => `${w.pillar}.${w.part}`).join(',')}|${i.element}`;
  const of = (j: number) => (monthlyPillars(2024, natal)[j]?.interactions ?? []).map(key).sort();

  it('hand-worked: 丙寅 against 壬申 甲午 丁酉', () => {
    // 丙 clashes 壬 (year). 寅 clashes 申 (year) and punishes it (寅巳申 is incomplete: 巳 is missing, so
    // only the pair); 寅 with 午 (month) is a 半合 of the fire triad 寅午戌, fire = 1.
    expect(of(0)).toEqual(
      [
        'stem-clash|year.stem|null',
        'six-clash|year.branch|null',
        'punish|year.branch|null',
        'half-combine|month.branch|1',
      ].sort(),
    );
  });

  it('hand-worked: 丙子 (大雪 month) against 壬申 甲午 丁酉', () => {
    // 丙 clashes 壬 (year). 子 clashes 午 (month), breaks 酉 (day), and with 申 (year) is a 半合 of the
    // water triad 申子辰 (子 is its strong branch), water = 4.
    expect(of(10)).toEqual(
      [
        'stem-clash|year.stem|null',
        'six-clash|month.branch|null',
        'break|day.branch|null',
        'half-combine|year.branch|4',
      ].sort(),
    );
  });
});

describe('monthlyPillars: structure', () => {
  it('every year 1900-2100: twelve months, 节 in order, each month closes where the next opens, 28-33 days', () => {
    for (let y = 1900; y <= 2100; y++) {
      const ms = monthlyPillars(y, []);
      expect(ms, `${y}`).toHaveLength(12);
      for (const [j, m] of ms.entries()) {
        expect(m.index).toBe(j);
        expect(m.endSec, `${y}/${j}`).toBeGreaterThan(m.startSec);
        const days = (m.endSec - m.startSec) / 86_400;
        expect(days, `${y}/${j}`).toBeGreaterThan(28);
        expect(days, `${y}/${j}`).toBeLessThan(33);
        const next = ms[j + 1];
        if (next) expect(next.startSec).toBe(m.endSec);
      }
      expect(ms[0]?.startSec).toBe(termSeconds(y, 2)); // 立春
      expect(ms[0]?.jie).toBe(TERM_NAMES[2]);
      expect(ms[11]?.endSec).toBe(termSeconds(y + 1, 2));
    }
  });

  it('within a year each month is the next in the 60-cycle', () => {
    for (let y = 1900; y <= 2100; y++) {
      const idx = monthlyPillars(y, []).map((m) => pillarIndex(m.pillar));
      for (let j = 0; j < 11; j++) {
        expect(((idx[j + 1] ?? -1) - (idx[j] ?? 0) + 60) % 60, `${y}/${j}`).toBe(1);
      }
    }
  });

  it('is empty outside 1900-2100 and for a year that is not an integer', () => {
    for (const y of [1899, 2101, 2024.5, Number.NaN, -1])
      expect(monthlyPillars(y, [])).toEqual([]);
  });

  it('with an unknown hour only the three natal pillars count; a fourth adds relations', () => {
    const three = [pillar('壬申'), pillar('甲午'), pillar('丁酉')];
    const four = [...three, pillar('庚子')];
    const a = monthlyPillars(2024, three).flatMap((m) => m.interactions);
    const b = monthlyPillars(2024, four).flatMap((m) => m.interactions);
    expect(b.length).toBeGreaterThan(a.length);
    expect(a.every((i) => i.with.every((w) => w.pillar !== 'hour'))).toBe(true);
  });
});

describe('monthlyPillars: independent oracles', () => {
  it('the month pillar and the year pillar agree with lunar-typescript at the middle of every month, 1900-2099', () => {
    for (let y = 1900; y <= 2099; y++) {
      for (const m of monthlyPillars(y, [])) {
        const mid = Math.floor((m.startSec + m.endSec) / 2);
        const o = oracleAt(mid);
        expect(pillarName(m.pillar), `${y}/${m.index}`).toBe(o.getMonthInGanZhiExact());
        expect(pillarName(yearPillar(y)), `${y}/${m.index}`).toBe(o.getYearInGanZhiExact());
      }
    }
  });

  it('the 节 instants agree with the lunar-typescript table: 3 s up to 2026, 20 s after (predicted deltaT)', () => {
    const keys = [
      '立春',
      '惊蛰',
      '清明',
      '立夏',
      '芒种',
      '小暑',
      '立秋',
      '白露',
      '寒露',
      '立冬',
      '大雪',
      'XIAO_HAN',
    ];
    for (let y = 1900; y <= 2099; y++) {
      const table = Solar.fromYmd(y, 6, 15).getLunar().getJieQiTable();
      for (const m of monthlyPillars(y, [])) {
        const s = table[keys[m.index] as string];
        if (!s) throw new Error(`${y} ${keys[m.index]}`);
        const theirs =
          Date.UTC(
            s.getYear(),
            s.getMonth() - 1,
            s.getDay(),
            s.getHour(),
            s.getMinute(),
            s.getSecond(),
          ) /
            1000 -
          8 * 3600;
        expect(Math.abs(theirs - m.startSec), `${y}/${m.jie}`).toBeLessThanOrEqual(
          y <= 2026 ? 3 : 20,
        );
      }
    }
  });

  it('the forward engine agrees: jieAt opens each month at its start, and computePillars reads the pillar inside', () => {
    for (let y = 1900; y <= 2100; y += 7) {
      for (const m of monthlyPillars(y, [])) {
        expect(jieAt(m.startSec).month, `${y}/${m.index} at start`).toBe(m.index);
        expect(jieAt(m.startSec).end, `${y}/${m.index} end`).toBe(m.endSec);
        expect(jieAt(m.startSec - 1).month, `${y}/${m.index} before`).toBe((m.index + 11) % 12);
        const mid = Math.floor((m.startSec + m.endSec) / 2) * 1000;
        const got = computePillars(
          { utcMs: mid, lon: 120, civilOffsetMs: BJT },
          { solar: 'civil', rollover: '23' },
        ).pillars;
        expect(pillarName(got.month), `${y}/${m.index}`).toBe(pillarName(m.pillar));
        expect(pillarName(got.year), `${y}/${m.index}`).toBe(pillarName(yearPillar(y)));
      }
    }
  });
});
