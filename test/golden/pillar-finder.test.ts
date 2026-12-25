import { Lunar, Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import { BRANCHES, type Pillar, STEMS } from '../../src/engine/ganzhi';
import { findBirths, impossibleReason, type PillarQuery } from '../../src/engine/pillarFinder';
import type { TimeRules } from '../../src/engine/pillars';

// Reverse lookup of pillars -> dates. Oracles: the forward `analyze` (round trip, with the minute before and
// after each range checked) and lunar-typescript's own eight characters.
const pillarOf = (s: string): Pillar => ({
  stem: STEMS.indexOf(s.charAt(0)),
  branch: BRANCHES.indexOf(s.charAt(1)),
});
// Random samples, fixed seeds. Each date needs a search over 200 years, which is the cost. 40 dates find a bug
// that touches one month in twelve with 97% probability (1 - (11/12)^40); a rarer one is a hand-worked case.
const DATES = 40;
const BIRTHS = 20;
const FIXED = { lon: 120, tz: 'Etc/GMT-8' }; // UTC+8 all year: no DST to confound an oracle
const CIVIL00: TimeRules = { solar: 'civil', rollover: '00' };

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const parse = (s: string): number => {
  const [d = '', t = ''] = s.split(' ');
  const [y = 0, m = 1, day = 1] = d.split('-').map(Number);
  const [h = 0, mi = 0] = t.split(':').map(Number);
  return Date.UTC(y, m - 1, day, h, mi);
};
const fmt = (ms: number): string => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
};

describe('findBirths: impossible combinations', () => {
  const rules = { solar: 'true', rollover: '23' } as const;
  it('the month stem must follow the year stem (五虎遁): 甲 year starts with 丙寅', () => {
    expect(
      impossibleReason(
        { year: pillarOf('甲子'), month: pillarOf('丙寅'), day: pillarOf('甲子') },
        rules,
      ),
    ).toBeUndefined();
    expect(
      impossibleReason(
        { year: pillarOf('甲子'), month: pillarOf('戊寅'), day: pillarOf('甲子') },
        rules,
      ),
    ).toBe('month');
    expect(
      findBirths(
        { year: pillarOf('甲子'), month: pillarOf('戊寅'), day: pillarOf('甲子') },
        FIXED,
        rules,
      ),
    ).toEqual({
      impossible: 'month',
      matches: [],
    });
  });

  it('the hour stem must follow the day stem (五鼠遁); with a midnight rollover the late 子 takes the next day', () => {
    const base = { year: pillarOf('甲子'), month: pillarOf('丙寅'), day: pillarOf('甲子') };
    expect(impossibleReason({ ...base, hour: pillarOf('甲子') }, rules)).toBeUndefined();
    expect(impossibleReason({ ...base, hour: pillarOf('丙子') }, rules)).toBe('hour');
    expect(
      impossibleReason({ ...base, hour: pillarOf('丙子') }, { solar: 'true', rollover: '00' }),
    ).toBeUndefined();
    expect(
      impossibleReason({ ...base, hour: pillarOf('丙丑') }, { solar: 'true', rollover: '00' }),
    ).toBe('hour');
  });
});

describe('findBirths: against lunar-typescript', () => {
  it(`${DATES} random dates at noon: the date is among the matches and its range is the whole civil day`, () => {
    const next = rng(7);
    for (let n = 0; n < DATES; n++) {
      const y = 1901 + Math.floor(next() * 199);
      const m = 1 + Math.floor(next() * 12);
      const d = 1 + Math.floor(next() * 28);
      const ec = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar().getEightChar();
      ec.setSect(2); // the day changes at midnight
      const q: PillarQuery = {
        year: pillarOf(ec.getYear()),
        month: pillarOf(ec.getMonth()),
        day: pillarOf(ec.getDay()),
      };
      const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const r = findBirths(q, FIXED, CIVIL00);
      const hit = r.matches.find((x) => x.from <= `${date} 12:00` && `${date} 12:00` <= x.to);
      expect(hit, `${date} ${ec.getYear()} ${ec.getMonth()} ${ec.getDay()}`).toBeDefined();
      expect(r.matches.length).toBeGreaterThanOrEqual(1);
      expect(r.matches.length).toBeLessThanOrEqual(8);
    }
  });

  it('with the hour: the range is the 2 hours of that 时辰', () => {
    const ec = Solar.fromYmdHms(1988, 3, 4, 11, 30, 0).getLunar().getEightChar();
    ec.setSect(2);
    const q: PillarQuery = {
      year: pillarOf(ec.getYear()),
      month: pillarOf(ec.getMonth()),
      day: pillarOf(ec.getDay()),
      hour: pillarOf(ec.getTime()),
    };
    expect(ec.getTime()).toBe('戊午'); // 11:00-12:59
    const r = findBirths(q, FIXED, CIVIL00);
    const hit = r.matches.find(
      (x) =>
        x.date === '1988-03-04' || (x.from <= '1988-03-04 11:30' && '1988-03-04 11:30' <= x.to),
    );
    expect(hit).toBeDefined();
    expect(hit?.from).toBe('1988-03-04 11:00');
    expect(hit?.to).toBe('1988-03-04 12:59');
    expect(hit?.check).toBe('ok');
  });

  it('the late 子 hour belongs to the next day under a 23:00 rollover and to the same day under midnight', () => {
    // 2024-06-15 23:45: day 辛亥 at midnight rollover, 壬子 at 23:00 rollover (civil clock)
    const at23: TimeRules = { solar: 'civil', rollover: '23' };
    const a23 = analyze({ date: '2024-06-15', time: '23:45', hourKnown: true, ...FIXED }, at23);
    const a00 = analyze({ date: '2024-06-15', time: '23:45', hourKnown: true, ...FIXED }, CIVIL00);
    if (a23.status !== 'ok' || a00.status !== 'ok') throw new Error('unexpected status');
    const find = (a: typeof a23, rules: TimeRules) =>
      findBirths({ ...a.result.pillars }, FIXED, rules).matches.some(
        (x) => x.from <= '2024-06-15 23:45' && '2024-06-15 23:45' <= x.to,
      );
    expect(find(a23, at23)).toBe(true);
    expect(find(a00, CIVIL00)).toBe(true);
    expect(a23.result.pillars.day).not.toEqual(a00.result.pillars.day); // the two rules disagree, the finder follows each
  });
});

describe('findBirths: round trip with analyze, every rule, several places', () => {
  const places = [
    { lon: 116.41, tz: 'Asia/Shanghai' },
    { lon: 8.68, tz: 'Europe/Berlin' },
    { lon: -74.0, tz: 'America/New_York' },
    { lon: 151.2, tz: 'Australia/Sydney' },
  ];
  const solars = ['true', 'mean', 'civil'] as const;
  const rollovers = ['23', '00'] as const;

  it(`every range holds the original reading and nothing outside it matches (${BIRTHS} random births)`, () => {
    const next = rng(11);
    let tested = 0;
    for (let n = 0; n < BIRTHS; n++) {
      const place = places[Math.floor(next() * places.length)] as (typeof places)[number];
      const rules: TimeRules = {
        solar: solars[Math.floor(next() * 3)] as (typeof solars)[number],
        rollover: rollovers[Math.floor(next() * 2)] as (typeof rollovers)[number],
      };
      const date = new Date(Date.UTC(1905, 0, 1) + Math.floor(next() * 190 * 365.25) * 86_400_000);
      const day = date.toISOString().slice(0, 10);
      const time = `${String(Math.floor(next() * 24)).padStart(2, '0')}:${String(Math.floor(next() * 60)).padStart(2, '0')}`;
      const a = analyze({ date: day, time, hourKnown: true, ...place }, rules);
      if (a.status !== 'ok') continue; // a skipped or repeated clock time
      const r = findBirths(a.result.pillars, place, rules);
      const reading = `${day} ${time}`;
      const hit = r.matches.find((x) => x.from <= reading && reading <= x.to);
      expect(hit, `${reading} ${place.tz} ${rules.solar}/${rules.rollover}`).toBeDefined();
      for (const x of r.matches) expect(x.check, `${x.from} ${place.tz}`).not.toBe('mismatch');
      tested++;
    }
    expect(tested).toBeGreaterThan(BIRTHS * 0.75); // most births are testable (the rest fall in a skipped or repeated clock time)
  });

  it('the edges are exact: the minute before and the minute after a range no longer match', {
    timeout: 60_000,
  }, () => {
    const next = rng(23);
    let edges = 0;
    for (let n = 0; n < 15; n++) {
      const rules: TimeRules = {
        solar: solars[n % 3] as (typeof solars)[number],
        rollover: rollovers[n % 2] as (typeof rollovers)[number],
      };
      const place = { lon: 116.41 + next() * 10, tz: 'Asia/Shanghai' };
      const day = new Date(Date.UTC(1950, 0, 1) + Math.floor(next() * 40 * 365) * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const time = `${String(Math.floor(next() * 24)).padStart(2, '0')}:30`;
      const a = analyze({ date: day, time, hourKnown: true, ...place }, rules);
      if (a.status !== 'ok') continue;
      const q = a.result.pillars;
      for (const m of findBirths(q, place, rules).matches) {
        for (const [reading, inside] of [
          [m.from, true],
          [m.to, true],
          [fmt(parse(m.from) - 60_000), false],
          [fmt(parse(m.to) + 60_000), false],
        ] as const) {
          const [d = '', t = ''] = reading.split(' ');
          const b = analyze({ date: d, time: t, hourKnown: true, ...place }, rules);
          if (b.status !== 'ok') continue; // DST edge: not judged
          const p = b.result.pillars;
          const eq = (x: Pillar, y: Pillar) => x.stem === y.stem && x.branch === y.branch;
          const matches =
            eq(p.year, q.year) && eq(p.month, q.month) && eq(p.day, q.day) && eq(p.hour, q.hour);
          expect(matches, `${reading} should ${inside ? '' : 'not '}match`).toBe(inside);
          edges++;
        }
      }
    }
    expect(edges).toBeGreaterThan(30);
  });
});

describe('findBirths: options and speed', () => {
  it('fromYear and toYear keep only the readings of those years', () => {
    const ec = Solar.fromYmdHms(1988, 3, 4, 12, 0, 0).getLunar().getEightChar();
    const q: PillarQuery = {
      year: pillarOf(ec.getYear()),
      month: pillarOf(ec.getMonth()),
      day: pillarOf(ec.getDay()),
    };
    const all = findBirths(q, FIXED, CIVIL00).matches;
    const only = findBirths(q, FIXED, CIVIL00, { fromYear: 1988, toYear: 1988 }).matches;
    expect(all.length).toBeGreaterThanOrEqual(1);
    expect(only.map((x) => x.date.slice(0, 4))).toEqual(only.map(() => '1988'));
    expect(only.length).toBeLessThanOrEqual(all.length);
    expect(
      findBirths(q, FIXED, CIVIL00, { fromYear: 2030, toYear: 2031 }).matches.every(
        (x) => x.date >= '2030',
      ),
    ).toBe(true);
  });

  it('a search over 1900-2100 takes well under a second', () => {
    const t0 = performance.now();
    findBirths(
      {
        year: pillarOf('戊辰'),
        month: pillarOf('甲寅'),
        day: pillarOf('戊午'),
        hour: pillarOf('戊午'),
      },
      { lon: 116.41, tz: 'Asia/Shanghai' },
      { solar: 'true', rollover: '23' },
    );
    expect(performance.now() - t0).toBeLessThan(1000);
  });

  it('the oracle helper itself is sane (lunar-typescript day pillar of a known date)', () => {
    expect(Lunar.fromSolar(Solar.fromYmd(2000, 1, 1)).getDayInGanZhi()).toBe('戊午');
  });
});
