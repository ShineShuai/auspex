import { isRecord } from './util';

export interface SharedBirth {
  date: string;
  time: string;
  hourKnown: boolean;
  lon: number;
  tz: string;
  placeId?: string;
  /** Needed for the luck-pillar direction; optional. */
  gender?: 'm' | 'f';
  /** 'lunar': `date` is a lunar date (year-month-day) and `leap` marks the leap month. Absent = solar. */
  calendar?: 'solar' | 'lunar';
  leap?: boolean;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const ZONE = /^[A-Za-z0-9_+/-]{0,64}$/; // IANA names such as America/Argentina/Buenos_Aires, Etc/GMT-8
const PLACE_ID = /^[A-Za-z0-9:_-]{1,40}$/; // 'beijing', 'custom', 'city:1815286'

/**
 * undefined = absent, null = invalid (the whole link is then rejected). Every field is bounded:
 * a link is untrusted input.
 */
export function parseBirth(x: unknown): SharedBirth | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x)) return null;
  const { date, time, hourKnown, lon, tz, placeId, gender, calendar, leap } = x;
  if (typeof date !== 'string' || !DATE.test(date)) return null;
  if (typeof time !== 'string' || !TIME.test(time)) return null;
  if (typeof tz !== 'string' || !ZONE.test(tz)) return null;
  if (typeof hourKnown !== 'boolean') return null;
  if (typeof lon !== 'number' || !Number.isFinite(lon) || Math.abs(lon) > 180) return null;
  if (placeId !== undefined && (typeof placeId !== 'string' || !PLACE_ID.test(placeId)))
    return null;
  if (gender !== undefined && gender !== 'm' && gender !== 'f') return null;
  if (calendar !== undefined && calendar !== 'solar' && calendar !== 'lunar') return null;
  if (leap !== undefined && (typeof leap !== 'boolean' || calendar !== 'lunar')) return null; // a leap flag only means something in the lunar calendar
  return {
    date,
    time,
    hourKnown,
    lon,
    tz,
    ...(placeId === undefined ? {} : { placeId }),
    ...(gender === undefined ? {} : { gender }),
    ...(calendar === 'lunar' ? { calendar, leap: leap === true } : {}),
  };
}
