import { type BirthPlace, chartFromWallClock, type WallClock } from './chart';
import type { HourCandidateChart } from './modules/spread';
import { formatPillars, type Instant, type PillarResult, type TimeRules } from './pillars';
import type { Step } from './receipt';
import {
  type BoundaryEvent,
  changedKeys,
  type MatrixCell,
  PILLAR_KEYS,
  type PillarKey,
  ruleMatrix,
  timeEvents,
} from './sensitivity';
import { offsetMsAt, standardOffsetMs } from './time/tz';

export interface AnalysisInput {
  /** 'YYYY-MM-DD' (Gregorian, as recorded). */
  date: string;
  /** 'HH:MM'; ignored when `hourKnown` is false. */
  time: string;
  hourKnown: boolean;
  lon: number;
  tz: string;
  /** Index into the candidates after a gap or overlap was reported. */
  pick?: number;
}

/** A candidate hour as `analyze` lists it. */
export interface HourCandidate extends HourCandidateChart {
  /** Hour of day (0-23) on the clock the pillars were read from; tells early from late 子. */
  solarHour: number;
}

export const WINDOW_MIN = 120;
export const NEAR_BOUNDARY_MIN = 15;
export const LAST_OBSERVED_YEAR = 2026;

export interface Stability {
  /** Smallest |minutes| to a pillar change under the current rules (null when none in the window). */
  nearestMin: number | null;
  timeSensitive: boolean;
  conventionSensitive: boolean;
  /** Solar-term times after 2026 rest on a predicted delta-T. */
  predicted: boolean;
}

export type Analysis =
  | { status: 'invalid'; reason: 'date' | 'time' | 'tz' | 'lon' }
  | { status: 'range' }
  | { status: 'gap' | 'ambiguous'; candidates: number[]; localMs: number }
  | {
      status: 'ok';
      utcMs: number;
      /** The recorded wall clock read as UTC fields (noon when the hour is unknown). */
      localMs: number;
      hourKnown: boolean;
      result: PillarResult;
      trace: Step[];
      matrix: MatrixCell[];
      events: BoundaryEvent[];
      stability: Stability;
      /** Pillars that depend on the unknown hour (hourKnown = false). */
      uncertain: PillarKey[];
      /**
       * When the hour is unknown: every chart the birth date can have, by clock (empty otherwise).
       * One per 时辰, plus those that solar time or a 节 squeeze in between.
       */
      candidates: HourCandidate[];
    };

function parseDate(s: string): { y: number; mo: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  // not Date.UTC: it reads the years 0 to 99 as 1900 to 1999 (a year typed with two digits is year 26, not 1926)
  const check = new Date(0);
  check.setUTCFullYear(y, mo - 1, d);
  const real = check.getUTCFullYear() === y && check.getUTCMonth() === mo - 1;
  return real && check.getUTCDate() === d ? { y, mo, d } : null;
}

function parseTime(s: string): { h: number; mi: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  if (!m) return null;
  const [h, mi] = [Number(m[1]), Number(m[2])];
  return h < 24 && mi < 60 ? { h, mi } : null;
}

/** Whether `tz` names a time zone this runtime knows. */
export function validZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Parse, resolve the recorded clock, compute the pillars and judge how stable they are. */
export function analyze(input: AnalysisInput, rules: TimeRules): Analysis {
  const date = parseDate(input.date);
  if (!date) return { status: 'invalid', reason: 'date' };
  // far outside the tables: a year such as 0026 is out of range, and `Date.UTC` below would read it as 1926
  if (date.y < 1899 || date.y > 2101) return { status: 'range' };
  const time = input.hourKnown ? parseTime(input.time) : { h: 12, mi: 0 };
  if (!time) return { status: 'invalid', reason: 'time' };
  if (!validZone(input.tz)) return { status: 'invalid', reason: 'tz' };
  if (!Number.isFinite(input.lon) || Math.abs(input.lon) > 180) {
    return { status: 'invalid', reason: 'lon' };
  }
  const wall: WallClock = { ...date, ...time };
  // `+ 0` turns -0 into 0: results are JSON-serialized (share links, snapshots) and -0 does not survive.
  const place: BirthPlace = { tz: input.tz, lon: input.lon + 0 };

  try {
    const out = chartFromWallClock(wall, place, rules, input.pick);
    if (out.status !== 'ok') {
      const localMs = Date.UTC(wall.y, wall.mo - 1, wall.d, wall.h, wall.mi);
      return { status: out.status, candidates: out.candidates, localMs };
    }
    const at = {
      utcMs: out.utcMs,
      lon: place.lon,
      civilOffsetMs: standardOffsetMs(place.tz, out.utcMs),
    };
    const known = input.hourKnown;
    const events = known ? timeEvents(at, rules, WINDOW_MIN) : [];
    const candidates = known ? [] : hourCandidates(wall, place, rules, at);
    const matrix = known ? ruleMatrix(at, rules) : [];
    const nearest = events.reduce<number | null>(
      (m, e) => (m === null || Math.abs(e.deltaMin) < m ? Math.abs(e.deltaMin) : m),
      null,
    );
    return {
      status: 'ok',
      utcMs: out.utcMs,
      localMs: Date.UTC(wall.y, wall.mo - 1, wall.d, wall.h, wall.mi),
      hourKnown: known,
      result: out.result,
      trace: out.trace,
      matrix,
      events,
      stability: {
        nearestMin: nearest,
        timeSensitive: nearest !== null && nearest <= NEAR_BOUNDARY_MIN,
        conventionSensitive: matrix.some((c) => c.differs),
        predicted: date.y > LAST_OBSERVED_YEAR,
      },
      uncertain: uncertainKeys(candidates),
      candidates,
    };
  } catch (e) {
    if (e instanceof RangeError) return { status: 'range' };
    throw e;
  }
}

/** Representative local clocks of the 12 时辰: early 子, 丑 ... 亥, late 子. */
const CANDIDATE_CLOCKS: readonly (readonly [number, number])[] = [
  [0, 30], [2, 0], [4, 0], [6, 0], [8, 0], [10, 0], [12, 0], [14, 0], [16, 0], [18, 0], [20, 0],
  [22, 0], [23, 30],
]; // biome-ignore format: one row per hour pair

/** +-13 h around noon covers a civil day, including the 25 h day when DST ends. */
const DAY_WINDOW_MIN = 13 * 60;
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/**
 * The clocks of the birth date at which the pillars change: 00:00, and the whole minute before and
 * after every boundary (the boundary is known to 1 s, so it may fall on either side).
 */
function changeClocks(
  wall: WallClock,
  place: BirthPlace,
  rules: TimeRules,
  noon: Instant,
): string[] {
  const date = Date.UTC(wall.y, wall.mo - 1, wall.d);
  const clocks = new Set(['00:00']);
  for (const { utcMs } of timeEvents(noon, rules, DAY_WINDOW_MIN)) {
    const after = Math.ceil((utcMs + offsetMsAt(place.tz, utcMs)) / MINUTE_MS) * MINUTE_MS;
    for (const local of [after - MINUTE_MS, after]) {
      if (local >= date && local < date + DAY_MS) {
        clocks.add(new Date(local).toISOString().slice(11, 16));
      }
    }
  }
  return [...clocks].sort();
}

/**
 * Every chart the birth date can have: one per nominal 时辰 clock, plus any chart that none of
 * them reaches. A clock in a DST gap is skipped; a repeated one gives both of its readings.
 */
function hourCandidates(
  wall: WallClock,
  place: BirthPlace,
  rules: TimeRules,
  noon: Instant,
): HourCandidate[] {
  /** The charts a clock can mean: none in a DST gap, up to two in a repeated hour. */
  const chartsAt = (clock: string): HourCandidate[] => {
    const [h = 0, mi = 0] = clock.split(':').map(Number);
    const read = (pick?: number) => chartFromWallClock({ ...wall, h, mi }, place, rules, pick);
    const first = read();
    const readings =
      first.status === 'ambiguous' ? first.candidates.map((_, i) => read(i)) : [first];
    const charts = new Map<string, HourCandidate>();
    for (const r of readings) {
      if (r.status !== 'ok') continue;
      const solarHour = new Date(r.result.adjustedMs).getUTCHours();
      const { pillars } = r.result;
      charts.set(formatPillars(pillars), { clock, solarHour, pillars });
    }
    return [...charts.values()];
  };
  const out: HourCandidate[] = [];
  const seen = new Set<string>();
  const add = (c: HourCandidate): void => {
    out.push(c);
    seen.add(formatPillars(c.pillars));
  };
  for (const [h, mi] of CANDIDATE_CLOCKS) {
    chartsAt(`${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`).forEach(add);
  }
  for (const clock of changeClocks(wall, place, rules, noon)) {
    for (const c of chartsAt(clock)) if (!seen.has(formatPillars(c.pillars))) add(c);
  }
  return out.sort((a, b) => a.clock.localeCompare(b.clock));
}

/** Which of year/month/day differ among the possible charts. */
function uncertainKeys(candidates: readonly HourCandidate[]): PillarKey[] {
  const [first, ...rest] = candidates;
  if (!first) return [];
  const changed = new Set(rest.flatMap((c) => changedKeys(first.pillars, c.pillars)));
  return PILLAR_KEYS.filter((k) => k !== 'hour' && changed.has(k));
}
