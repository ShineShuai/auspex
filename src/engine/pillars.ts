import {
  dayIndex,
  hourBranch,
  hourStem,
  monthBranch,
  monthStem,
  type Pillar,
  pillarFromIndex,
  pillarName,
  yearPillar,
} from './ganzhi';
import type { Step } from './receipt';
import { adjustedMs, type SolarMode } from './time/solar';
import { baziYearAt, jieAt, TERM_NAMES } from './time/terms';

export interface TimeRules {
  /** Which clock the day and hour pillars follow. */
  solar: SolarMode;
  /** '23': day changes at 23:00 (late 子 belongs to the next day); '00': at midnight. */
  rollover: '23' | '00';
}

export interface Instant {
  utcMs: number;
  /** Longitude in degrees east. */
  lon: number;
  /** Standard (non-DST) offset of the recorded clock, used by solar 'civil'. */
  civilOffsetMs: number;
}

export interface Pillars {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
}

export interface PillarResult {
  pillars: Pillars;
  /** The wall-clock reading (as UTC fields) that the day and hour pillars were derived from. */
  adjustedMs: number;
  trace: Step[];
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const JDN_UNIX_EPOCH = 2440588;

const jdnOf = (ms: number): number => Math.floor(ms / DAY_MS) + JDN_UNIX_EPOCH;

/**
 * Four pillars for an instant. Year and month follow the absolute instant of 立春 and the 节;
 * day and hour follow the (optionally solar-corrected) clock. Supported range: 1900-2100.
 */
export function computePillars(at: Instant, rules: TimeRules): PillarResult {
  const trace: Step[] = [];
  const sec = at.utcMs / 1000;

  const baziYear = baziYearAt(sec);
  const year = yearPillar(baziYear);
  const jie = jieAt(sec);
  const month: Pillar = {
    stem: monthStem(year.stem, jie.month),
    branch: monthBranch(jie.month),
  };
  trace.push({
    id: 'month',
    rule: 'jie-instant',
    in: { utcMs: at.utcMs, baziYear },
    out: {
      jie: TERM_NAMES[jie.index * 2],
      month: pillarName(month),
      start: jie.start,
      end: jie.end,
    },
  });

  const adj = adjustedMs(at.utcMs, rules.solar, at.lon, at.civilOffsetMs);
  trace.push({
    id: 'clock',
    rule: `solar-${rules.solar}`,
    in: { utcMs: at.utcMs, lon: at.lon, civilOffsetMs: at.civilOffsetMs },
    out: { adjustedMs: adj },
  });

  const dayShift = rules.rollover === '23' ? HOUR_MS : 0;
  const day = pillarFromIndex(dayIndex(jdnOf(adj + dayShift)));
  // Late 子 (23:00-24:00) takes the hour stem of the NEXT day under both rollover rules.
  const stemDay = pillarFromIndex(dayIndex(jdnOf(adj + HOUR_MS)));
  const hoursOfDay = (((adj % DAY_MS) + DAY_MS) % DAY_MS) / HOUR_MS;
  const hb = hourBranch(hoursOfDay);
  const hour: Pillar = { stem: hourStem(stemDay.stem, hb), branch: hb };
  trace.push({
    id: 'day-hour',
    rule: `rollover-${rules.rollover}`,
    in: { adjustedMs: adj, hoursOfDay },
    out: { day: pillarName(day), hour: pillarName(hour) },
  });

  return { pillars: { year, month, day, hour }, adjustedMs: adj, trace };
}

export const formatPillars = (p: Pillars): string =>
  [p.year, p.month, p.day, p.hour].map(pillarName).join(' ');
