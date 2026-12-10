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

/** undefined = absent, null = invalid (the whole link is then rejected). */
export function parseBirth(x: unknown): SharedBirth | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x)) return null;
  const { date, time, hourKnown, lon, tz, placeId, gender, calendar, leap } = x;
  if (typeof date !== 'string' || typeof time !== 'string' || typeof tz !== 'string') return null;
  if (typeof hourKnown !== 'boolean' || typeof lon !== 'number') return null;
  if (placeId !== undefined && typeof placeId !== 'string') return null;
  if (gender !== undefined && gender !== 'm' && gender !== 'f') return null;
  if (calendar !== undefined && calendar !== 'solar' && calendar !== 'lunar') return null;
  if (leap !== undefined && typeof leap !== 'boolean') return null;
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
