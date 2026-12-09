import data from '../../../data/lunar.json';
import { jdn } from '../ganzhi';

/**
 * The Chinese lunar calendar (农历) for lunar years 1899-2100, from data/lunar.json
 * (tools/gen_lunar.py). Months start on the Beijing civil day of the new moon; the leap month is
 * the first month without a principal term in a 13-month year. Owner: Dev A.
 *
 * Caveat: before 1929 the official calendar used Beijing local mean time, so a few month starts
 * may differ by a day from historical almanacs (see `EARLY_CALENDAR_END_YEAR`).
 */

/** Days between the Julian Day Number of 1970-01-01 and day number 0. */
const EPOCH_JDN = 2440588;

export const LUNAR_FIRST_YEAR: number = data.from;
export const LUNAR_LAST_YEAR: number = data.to;
/** Solar years before this one used another standard meridian: month starts may differ by a day. */
export const EARLY_CALENDAR_END_YEAR = 1929;

export interface SolarDay {
  y: number;
  m: number;
  d: number;
}

export interface LunarDate {
  /** The lunar year (the Gregorian year of its 春节). */
  year: number;
  /** 1-12. */
  month: number;
  day: number;
  /** The month is the leap month (闰) of `month`. */
  leap: boolean;
}

export interface LunarMonth {
  number: number;
  leap: boolean;
  length: 29 | 30;
  /** Days since 1970-01-01 of the month's first day. */
  startDay: number;
}

export interface LunarYear {
  year: number;
  /** Number of the month before the leap month, or 0. */
  leapMonth: number;
  months: LunarMonth[];
  /** Day number of the first day of the next lunar year. */
  endDay: number;
}

const cache = new Map<number, LunarYear>();

/** The months of a lunar year, or null outside 1899-2100. */
export function lunarYear(year: number): LunarYear | null {
  const hit = cache.get(year);
  if (hit) return hit;
  const row = data.years[year - data.from];
  if (!row || !Number.isInteger(year)) return null;
  const [springFestival, leapMonth, mask] = row as [number, number, number];
  const months: LunarMonth[] = [];
  let day = springFestival;
  let bit = 0;
  const push = (number: number, leap: boolean): void => {
    const length = (mask >> bit) & 1 ? 30 : 29;
    months.push({ number, leap, length, startDay: day });
    day += length;
    bit += 1;
  };
  for (let number = 1; number <= 12; number++) {
    push(number, false);
    if (number === leapMonth) push(number, true);
  }
  const out: LunarYear = { year, leapMonth, months, endDay: day };
  cache.set(year, out);
  return out;
}

const dayNumber = (s: SolarDay): number => jdn(s.y, s.m, s.d) - EPOCH_JDN;

function solarOf(day: number): SolarDay {
  const t = new Date(day * 86_400_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** The Gregorian date of the 春节 (lunar new year) of `year`, or null outside the data. */
export function springFestival(year: number): SolarDay | null {
  const ly = lunarYear(year);
  return ly?.months[0] ? solarOf(ly.months[0].startDay) : null;
}

/** The lunar date of a Gregorian date, or null outside 1899-02-10 .. 2101-01-28. */
export function solarToLunar(s: SolarDay): LunarDate | null {
  const day = dayNumber(s);
  // The lunar year is s.y, or s.y - 1 before that year's 春节.
  const first = lunarYear(s.y);
  const year =
    first && day >= (first.months[0]?.startDay ?? Number.POSITIVE_INFINITY) ? s.y : s.y - 1;
  const ly = lunarYear(year);
  if (!ly || day < (ly.months[0]?.startDay ?? 0) || day >= ly.endDay) return null;
  for (let i = ly.months.length - 1; i >= 0; i--) {
    const m = ly.months[i];
    if (m && day >= m.startDay) {
      return { year, month: m.number, day: day - m.startDay + 1, leap: m.leap };
    }
  }
  return null;
}

/** The Gregorian date of a lunar date, or null when it does not exist (e.g. day 30 of a short month). */
export function lunarToSolar(l: LunarDate): SolarDay | null {
  const ly = lunarYear(l.year);
  if (!ly) return null;
  const m = ly.months.find((x) => x.number === l.month && x.leap === l.leap);
  if (!m || !Number.isInteger(l.day) || l.day < 1 || l.day > m.length) return null;
  return solarOf(m.startDay + l.day - 1);
}

/**
 * Exact 虚岁 (nominal age) on a date: 1 at birth, plus 1 at every 春节 after it. Null when a date
 * is outside the calendar.
 */
export function nominalAge(birth: SolarDay, at: SolarDay): number | null {
  const a = solarToLunar(birth);
  const b = solarToLunar(at);
  return a && b ? b.year - a.year + 1 : null;
}
