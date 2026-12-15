import { Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import {
  type BirthFacts,
  computePillars,
  evaluate,
  type LuckValue,
  pillarName,
} from '../../src/engine';
import { luckNow } from '../../src/engine/lunar/now';
import { termSeconds } from '../../src/engine/time/terms';

// "Now" for a chart: the luck pillar in force, the BaZi year and month, the 虚岁. Oracle: lunar-typescript
// (the luck start by `getYun` and the pillars of an instant by its Exact methods) plus hand-worked dates. Owner: Dev A.
const H = 3_600_000;
const BJT = 8 * H;
const at = (y: number, m: number, d: number, h = 12, mi = 0): number =>
  Date.UTC(y, m - 1, d, h, mi) - BJT;

/** The luck value and natal pillars of a birth on the Beijing civil clock (default rules otherwise). */
function chart(utcMs: number, gender: 'm' | 'f', params: Record<string, unknown> = {}) {
  const pillars = computePillars(
    { utcMs, lon: 120, civilOffsetMs: BJT },
    { solar: 'civil', rollover: '23' },
  ).pillars;
  const birth: BirthFacts = { utcMs, localMs: utcMs + BJT, gender };
  const out = evaluate(
    { pillars, hourKnown: true, birth },
    { enabled: ['luck'], params: { luck: { start: 'days', ...params } } },
  ).results.luck;
  const v = out?.value as LuckValue | undefined;
  if (!v) throw new Error('no luck value');
  return { v, natal: [pillars.year, pillars.month, pillars.day, pillars.hour] };
}
const now = (y: number, m: number, d: number, h = 12, mi = 0) => ({
  ms: at(y, m, d, h, mi),
  offsetMin: 480,
});

describe('luckNow: hand-worked (born 2026-12-01 12:00 Beijing, a man: 丙午 己亥 己酉 庚午)', () => {
  const { v, natal } = chart(at(2026, 12, 1), 'm');

  it('the first luck pillar starts on 2028-11-21 and every later one ten years on', () => {
    // 1 y 11 m 20 d of life: the 大雪 (2026-12-07 ...) is 6 days and some 时辰 ahead, 1 day = 4 months
    expect(v.periods.slice(0, 3).map((p) => `${p.start.y}-${p.start.mo}-${p.start.d}`)).toEqual([
      '2028-11-21',
      '2038-11-21',
      '2048-11-21',
    ]);
    expect(v.birth).toEqual({ y: 2026, mo: 12, d: 1 });
  });

  it('a fortnight after birth: before the first luck pillar; 2026 丙午, the 子 month 庚子, aged 1', () => {
    const r = luckNow(v, natal, now(2026, 12, 14));
    expect([r.phase, r.period, r.periodEnd]).toEqual(['before', null, null]);
    expect(r.ageNow).toBe(1); // 虚岁: 1 at birth, the next 春节 is 2027-02-06
    expect(r.year?.year).toBe(2026);
    expect(r.year && pillarName(r.year.pillar)).toBe('丙午');
    expect(r.month && pillarName(r.month.pillar)).toBe('庚子'); // 丙 year: 寅 month 庚, ten months on
    expect(r.month?.jie).toBe('大雪');
    expect(r.year?.withLuck).toEqual([]);
  });

  it('the luck pillar changes on its start date: 2028-11-20 before, 2028-11-21 in force', () => {
    expect(luckNow(v, natal, now(2028, 11, 20)).phase).toBe('before');
    const r = luckNow(v, natal, now(2028, 11, 21, 0, 5));
    expect([r.phase, r.period?.index]).toEqual(['in', 1]);
    expect(r.period && pillarName(r.period.pillar)).toBe('庚子');
    expect(r.periodEnd).toEqual({ y: 2038, m: 11, d: 21 });
    expect(r.ageNow).toBe(3);
  });

  it('the second pillar takes over on 2038-11-21', () => {
    expect(luckNow(v, natal, now(2038, 11, 20)).period?.index).toBe(1);
    const r = luckNow(v, natal, now(2038, 11, 21));
    expect(r.period?.index).toBe(2);
    expect(r.period && pillarName(r.period.pillar)).toBe('辛丑');
  });

  it('past the last listed pillar: `after`, with the date it ended', () => {
    const short = chart(at(2026, 12, 1), 'm', { count: 3 });
    const r = luckNow(short.v, short.natal, now(2058, 11, 21));
    expect([r.phase, r.period, r.periodEnd]).toEqual(['after', null, { y: 2058, m: 11, d: 21 }]);
    expect(luckNow(short.v, short.natal, now(2058, 11, 20)).phase).toBe('in');
  });

  it('the year turns at 立春 to the second, not on 1 January', () => {
    const lichun = termSeconds(2027, 2);
    const before = luckNow(v, natal, { ms: (lichun - 1) * 1000, offsetMin: 480 });
    const after = luckNow(v, natal, { ms: lichun * 1000, offsetMin: 480 });
    expect(before.year && pillarName(before.year.pillar)).toBe('丙午'); // still 2026
    expect(before.year?.year).toBe(2026);
    expect(after.year && pillarName(after.year.pillar)).toBe('丁未');
    expect(after.year?.year).toBe(2027);
    expect(after.month && pillarName(after.month.pillar)).toBe('壬寅'); // 丁 year: 寅 month 壬
    expect(before.month && pillarName(before.month.pillar)).toBe('辛丑'); // 小寒 month of 丙午: 庚寅 (寅 month of a 丙 year) and eleven steps on
    expect(luckNow(v, natal, now(2027, 1, 1)).year?.year).toBe(2026);
  });

  it('the year against the luck pillar in force: 戊申 against 庚子 is a half combination of water', () => {
    const r = luckNow(v, natal, now(2028, 12, 15)); // period 1 (庚子), BaZi year 2028 (戊申)
    expect(r.year && pillarName(r.year.pillar)).toBe('戊申');
    expect(r.period && pillarName(r.period.pillar)).toBe('庚子');
    expect(r.year?.withLuck).toEqual([{ kind: 'half-combine', parts: ['branch'], element: 4 }]);
  });
});

describe('luckNow: the start dates and the moment, against lunar-typescript', () => {
  const rand = (() => {
    let a = 20_261_215;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
  })();
  const pad = (n: number) => String(n).padStart(2, '0');

  it('every period starts where lunar-typescript puts it (first start plus decades), 300 births x 8 periods', () => {
    for (let n = 0; n < 300; n++) {
      const utcMs =
        Math.floor((at(1930, 1, 3) + rand() * (at(2000, 1, 1) - at(1930, 1, 3))) / 60_000) *
        60_000;
      const gender = n % 2 ? 'm' : 'f';
      const { v } = chart(utcMs, gender);
      const w = new Date(utcMs + BJT);
      const yun = Solar.fromYmdHms(
        w.getUTCFullYear(),
        w.getUTCMonth() + 1,
        w.getUTCDate(),
        w.getUTCHours(),
        w.getUTCMinutes(),
        0,
      )
        .getLunar()
        .getEightChar()
        .getYun(gender === 'm' ? 1 : 0, 1);
      const s = yun.getStartSolar();
      for (const [i, p] of v.periods.entries()) {
        const o = s.nextYear(10 * i);
        expect(
          `${p.start.y}-${pad(p.start.mo)}-${pad(p.start.d)}`,
          `${new Date(utcMs).toISOString()} ${gender} #${i + 1}`,
        ).toBe(`${o.getYear()}-${pad(o.getMonth())}-${pad(o.getDay())}`);
      }
    }
  });

  it('the period, the year and month pillars and the 虚岁 agree on 200 births x 3 moments, 1930-2100', () => {
    const lunarYear = (y: number, m: number, d: number) =>
      Solar.fromYmd(y, m, d).getLunar().getYear();
    let compared = 0;
    for (let n = 0; n < 200; n++) {
      const utcMs =
        Math.floor((at(1930, 1, 3) + rand() * (at(2000, 1, 1) - at(1930, 1, 3))) / 60_000) *
        60_000;
      const gender = n % 2 ? 'm' : 'f';
      const { v, natal } = chart(utcMs, gender);
      const b = new Date(utcMs + BJT);
      const yun = Solar.fromYmdHms(
        b.getUTCFullYear(),
        b.getUTCMonth() + 1,
        b.getUTCDate(),
        b.getUTCHours(),
        b.getUTCMinutes(),
        0,
      )
        .getLunar()
        .getEightChar()
        .getYun(gender === 'm' ? 1 : 0, 1);
      const s = yun.getStartSolar();
      const key = (y: number, m: number, d: number) => y * 10_000 + m * 100 + d;
      for (let k = 0; k < 3; k++) {
        const t = Math.floor((utcMs + rand() * (at(2100, 12, 20) - utcMs)) / 1000) * 1000;
        const w = new Date(t + BJT);
        const [y, m, d] = [w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate()];
        const r = luckNow(v, natal, { ms: t, offsetMin: 480 });
        const tag = `${new Date(utcMs).toISOString()} ${gender} at ${new Date(t).toISOString()}`;

        // the period: the last start on or before today; `after` once the eighth has run its ten years
        const starts = v.periods.map((_, i) => {
          const o = s.nextYear(10 * i);
          return key(o.getYear(), o.getMonth(), o.getDay());
        });
        const idx = starts.filter((x) => x <= key(y, m, d)).length;
        const end = s.nextYear(80);
        const over = idx === 8 && key(y, m, d) >= key(end.getYear(), end.getMonth(), end.getDay());
        if (over) expect(r.phase, tag).toBe('after');
        else if (idx === 0) expect(r.phase, tag).toBe('before');
        else expect([r.phase, r.period?.index], tag).toEqual(['in', idx]);

        // the year and month pillars of the instant
        const l = Solar.fromYmdHms(
          y,
          m,
          d,
          w.getUTCHours(),
          w.getUTCMinutes(),
          w.getUTCSeconds(),
        ).getLunar();
        expect(r.year && pillarName(r.year.pillar), tag).toBe(l.getYearInGanZhiExact());
        expect(r.month && pillarName(r.month.pillar), tag).toBe(l.getMonthInGanZhiExact());

        // 虚岁
        expect(r.ageNow, tag).toBe(
          lunarYear(y, m, d) -
            lunarYear(b.getUTCFullYear(), b.getUTCMonth() + 1, b.getUTCDate()) +
            1,
        );
        compared++;
      }
    }
    expect(compared).toBe(600);
  });

  it("the viewer's date decides the luck day: 23:30 UTC on 2028-11-20 is already 2028-11-21 in Beijing", () => {
    const { v, natal } = chart(at(2026, 12, 1), 'm');
    const ms = Date.UTC(2028, 10, 20, 23, 30);
    expect(luckNow(v, natal, { ms, offsetMin: 0 }).phase).toBe('before');
    expect(luckNow(v, natal, { ms, offsetMin: 480 }).phase).toBe('in');
  });
});
