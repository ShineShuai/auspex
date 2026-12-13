import { analyze } from '../analysis';
import {
  hourStem,
  monthBranch,
  monthStem,
  type Pillar,
  pillarFromIndex,
  pillarIndex,
  yearPillar,
} from '../ganzhi';
import { computePillars, type Pillars, type TimeRules } from '../pillars';
import { FIRST_YEAR, LAST_YEAR, termSeconds } from '../time/terms';
import { offsetMsAt, standardOffsetMs } from '../time/tz';

/**
 * Reverse lookup: the dates (and clock times) whose chart has given pillars, under given time rules at
 * a given place. The inverse of `analyze`, built on the same pure `computePillars`. Owner: Dev A.
 *
 * Only the BaZi years that carry the year pillar are searched (about 3 in 1900-2100), and in each only the
 * month window of the month pillar (taken from the solar-term table); inside it the pillars are sampled
 * every 30 minutes and every edge is bisected to the minute. Day and hour pillars last 2 hours or more,
 * and the window edges are sampled, so no matching interval can fall between two samples.
 */
export interface PillarQuery {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  /** Omit when the hour is unknown: then all clock times of the day are matches. */
  hour?: Pillar;
}

export interface FinderPlace {
  lon: number;
  tz: string;
}

export interface FinderOptions {
  /** Gregorian years of the clock readings to keep (default: all of 1900-2100). */
  fromYear?: number;
  toYear?: number;
}

export interface FinderMatch {
  /** The BaZi year (the Gregorian year of the 立春 that starts it). */
  baziYear: number;
  /** Local clock readings 'YYYY-MM-DD HH:MM' of the first and of the last minute that give the pillars. */
  from: string;
  to: string;
  /** A reading in the middle of the range, ready for the birth input. */
  date: string;
  time: string;
  /** `analyze` at the middle reading: 'ok' agrees; 'clock' the reading is skipped or repeated by the clock. */
  check: 'ok' | 'clock' | 'mismatch';
}

/** Why no date can exist: the month stem does not follow the year stem (五虎遁), or the hour stem the day stem (五鼠遁). */
export type FinderImpossible = 'month' | 'hour';

export interface FinderResult {
  impossible?: FinderImpossible;
  matches: FinderMatch[];
}

const MIN = 60_000;
const STEP = 30; // minutes between samples
const RANGE_START_MS = Date.UTC(FIRST_YEAR, 0, 1);
const RANGE_END_MS = Date.UTC(LAST_YEAR + 1, 0, 1);

const same = (a: Pillar, b: Pillar): boolean => a.stem === b.stem && a.branch === b.branch;
const two = (n: number): string => String(n).padStart(2, '0');

/** 'YYYY-MM-DD HH:MM' of an instant on the wall clock of `tz` (the real offset, DST included). */
function clock(utcMs: number, tz: string): string {
  const d = new Date(utcMs + offsetMsAt(tz, utcMs));
  return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}

/** Month windows [startMs, endMs) of month index `k` (0 = 寅) in BaZi year `year`, or null outside the term table. */
function monthWindow(year: number, k: number): [number, number] | null {
  try {
    const start = k <= 10 ? termSeconds(year, 2 + 2 * k) : termSeconds(year + 1, 0);
    const end =
      k <= 9
        ? termSeconds(year, 4 + 2 * k)
        : k === 10
          ? termSeconds(year + 1, 0)
          : termSeconds(year + 1, 2);
    return [start * 1000, end * 1000];
  } catch {
    return null;
  }
}

/** Is the pillar combination possible at all? (The stems follow the year and the day stem.) */
export function impossibleReason(q: PillarQuery, rules: TimeRules): FinderImpossible | undefined {
  const k = (q.month.branch - monthBranch(0) + 12) % 12;
  if (monthStem(q.year.stem, k) !== q.month.stem) return 'month';
  if (q.hour) {
    const ok = hourStem(q.day.stem, q.hour.branch) === q.hour.stem;
    // With a midnight rollover the late 子 hour (23:00-24:00) keeps the day pillar but takes the next day's stem.
    const lateZi =
      rules.rollover === '00' &&
      q.hour.branch === 0 &&
      hourStem(q.day.stem + 1, 0) === q.hour.stem;
    if (!ok && !lateZi) return 'hour';
  }
  return undefined;
}

export function findBirths(
  q: PillarQuery,
  place: FinderPlace,
  rules: TimeRules,
  opts: FinderOptions = {},
): FinderResult {
  const impossible = impossibleReason(q, rules);
  if (impossible) return { impossible, matches: [] };
  const yearIdx = pillarIndex(q.year);
  if (Number.isNaN(yearIdx)) return { matches: [] };
  const k = (q.month.branch - monthBranch(0) + 12) % 12;

  const matchAt = (utcMs: number): boolean => {
    const p: Pillars = computePillars(
      { utcMs, lon: place.lon, civilOffsetMs: standardOffsetMs(place.tz, utcMs) },
      rules,
    ).pillars;
    return (
      same(p.day, q.day) &&
      (!q.hour || same(p.hour, q.hour)) &&
      same(p.year, q.year) &&
      same(p.month, q.month)
    );
  };

  const out: FinderMatch[] = [];
  for (let by = FIRST_YEAR - 1; by <= LAST_YEAR; by++) {
    if (!same(yearPillar(by), pillarFromIndex(yearIdx))) continue;
    const w = monthWindow(by, k);
    if (!w) continue;
    // Minute indices (UTC minutes) inside the window and inside the supported range.
    const first = Math.ceil(Math.max(w[0], RANGE_START_MS) / MIN);
    const last = Math.ceil(Math.min(w[1], RANGE_END_MS) / MIN) - 1;
    if (last < first) continue;

    const samples: number[] = [];
    for (let m = first; m < last; m += STEP) samples.push(m);
    samples.push(last);
    const hit = samples.map((m) => matchAt(m * MIN));

    // First true minute in (lo, hi] given that lo is false and hi is true; last true minute in [lo, hi) the other way round.
    const firstTrue = (lo: number, hi: number): number => {
      let a = lo;
      let b = hi;
      while (b - a > 1) {
        const mid = Math.floor((a + b) / 2);
        if (matchAt(mid * MIN)) b = mid;
        else a = mid;
      }
      return b;
    };
    const lastTrue = (lo: number, hi: number): number => {
      let a = lo;
      let b = hi;
      while (b - a > 1) {
        const mid = Math.floor((a + b) / 2);
        if (matchAt(mid * MIN)) a = mid;
        else b = mid;
      }
      return a;
    };

    let i = 0;
    while (i < samples.length) {
      if (!hit[i]) {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < samples.length && hit[j + 1]) j++;
      const sFirst = samples[i] as number;
      const sLast = samples[j] as number;
      const start = i === 0 ? sFirst : firstTrue(samples[i - 1] as number, sFirst);
      const end = j === samples.length - 1 ? sLast : lastTrue(sLast, samples[j + 1] as number);
      i = j + 1;

      const mid = Math.floor((start + end) / 2);
      const [date = '', time = ''] = clock(mid * MIN, place.tz).split(' ');
      const year = Number(date.slice(0, 4));
      if (
        (opts.fromYear !== undefined && year < opts.fromYear) ||
        (opts.toYear !== undefined && year > opts.toYear)
      ) {
        continue;
      }
      const a = analyze({ date, time, hourKnown: true, lon: place.lon, tz: place.tz }, rules);
      let check: FinderMatch['check'] = 'mismatch';
      if (a.status === 'gap' || a.status === 'ambiguous') check = 'clock';
      else if (a.status === 'ok') {
        const p = a.result.pillars;
        const ok =
          same(p.year, q.year) &&
          same(p.month, q.month) &&
          same(p.day, q.day) &&
          (!q.hour || same(p.hour, q.hour));
        check = ok ? 'ok' : 'mismatch';
      }
      out.push({
        baziYear: by,
        from: clock(start * MIN, place.tz),
        to: clock(end * MIN, place.tz),
        date,
        time,
        check,
      });
    }
  }
  out.sort((x, y) => (x.from < y.from ? -1 : x.from > y.from ? 1 : 0));
  return { matches: out };
}
