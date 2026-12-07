import { type BirthPlace, chartFromWallClock, type WallClock } from './chart';
import type { PillarResult, Pillars, TimeRules } from './pillars';
import type { Step } from './receipt';
import {
  type BoundaryEvent,
  changedKeys,
  type MatrixCell,
  type PillarKey,
  ruleMatrix,
  timeEvents,
} from './sensitivity';
import { standardOffsetMs } from './time/tz';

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
      hourKnown: boolean;
      result: PillarResult;
      trace: Step[];
      matrix: MatrixCell[];
      events: BoundaryEvent[];
      stability: Stability;
      /** Pillars that depend on the unknown hour (hourKnown = false). */
      uncertain: PillarKey[];
    };

function parseDate(s: string): { y: number; mo: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  const real = check.getUTCFullYear() === y && check.getUTCMonth() === mo - 1;
  return real && check.getUTCDate() === d ? { y, mo, d } : null;
}

function parseTime(s: string): { h: number; mi: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  if (!m) return null;
  const [h, mi] = [Number(m[1]), Number(m[2])];
  return h < 24 && mi < 60 ? { h, mi } : null;
}

function validZone(tz: string): boolean {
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
  const time = input.hourKnown ? parseTime(input.time) : { h: 12, mi: 0 };
  if (!time) return { status: 'invalid', reason: 'time' };
  if (!validZone(input.tz)) return { status: 'invalid', reason: 'tz' };
  if (!Number.isFinite(input.lon) || Math.abs(input.lon) > 180) {
    return { status: 'invalid', reason: 'lon' };
  }
  const wall: WallClock = { ...date, ...time };
  const place: BirthPlace = { tz: input.tz, lon: input.lon };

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
    const matrix = known ? ruleMatrix(at, rules) : [];
    const nearest = events.reduce<number | null>(
      (m, e) => (m === null || Math.abs(e.deltaMin) < m ? Math.abs(e.deltaMin) : m),
      null,
    );
    return {
      status: 'ok',
      utcMs: out.utcMs,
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
      uncertain: known ? [] : unknownHourUncertainty(wall, place, rules),
    };
  } catch (e) {
    if (e instanceof RangeError) return { status: 'range' };
    throw e;
  }
}

/** With the hour unknown: which of year/month/day change between 00:00 and 23:59 of that date. */
function unknownHourUncertainty(
  wall: WallClock,
  place: BirthPlace,
  rules: TimeRules,
): PillarKey[] {
  const first = chartFromWallClock({ ...wall, h: 0, mi: 0 }, place, rules);
  const last = chartFromWallClock({ ...wall, h: 23, mi: 59 }, place, rules);
  if (first.status !== 'ok' || last.status !== 'ok') return [];
  const a: Pillars = first.result.pillars;
  const b: Pillars = last.result.pillars;
  return changedKeys(a, b).filter((k) => k !== 'hour');
}
