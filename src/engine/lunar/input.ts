import { type LunarDate, lunarToSolar, solarToLunar } from './calendar';

/**
 * Text forms used by the birth input: dates are 'YYYY-MM-DD' strings in both calendars. In the lunar
 * calendar the three numbers are year, month (1-12) and day (1-30), and the leap flag is separate.
 * Pure helpers, no DOM. Owner: Dev A.
 */

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n: number, w: number): string => String(n).padStart(w, '0');

export interface DateParts {
  y: number;
  m: number;
  d: number;
}

/** Split 'YYYY-MM-DD' without checking that the date exists. */
export function parseDateText(text: string): DateParts | null {
  const m = DATE.exec(text);
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
}

export const formatDateText = (y: number, m: number, d: number): string =>
  `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`;

/** The Gregorian 'YYYY-MM-DD' of a lunar date text; null when that lunar date does not exist. */
export function lunarTextToSolarText(text: string, leap: boolean): string | null {
  const p = parseDateText(text);
  if (!p) return null;
  const s = lunarToSolar({ year: p.y, month: p.m, day: p.d, leap });
  return s ? formatDateText(s.y, s.m, s.d) : null;
}

/** The lunar date text (and leap flag) of a Gregorian 'YYYY-MM-DD'; null outside the calendar. */
export function solarTextToLunarText(text: string): { date: string; leap: boolean } | null {
  const p = parseDateText(text);
  const l: LunarDate | null = p ? solarToLunar({ y: p.y, m: p.m, d: p.d }) : null;
  return l ? { date: formatDateText(l.year, l.month, l.day), leap: l.leap } : null;
}
