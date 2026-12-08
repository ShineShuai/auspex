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
}

/** undefined = absent, null = invalid (the whole link is then rejected). */
export function parseBirth(x: unknown): SharedBirth | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x)) return null;
  const { date, time, hourKnown, lon, tz, placeId, gender } = x;
  if (typeof date !== 'string' || typeof time !== 'string' || typeof tz !== 'string') return null;
  if (typeof hourKnown !== 'boolean' || typeof lon !== 'number') return null;
  if (placeId !== undefined && typeof placeId !== 'string') return null;
  if (gender !== undefined && gender !== 'm' && gender !== 'f') return null;
  return {
    date,
    time,
    hourKnown,
    lon,
    tz,
    ...(placeId === undefined ? {} : { placeId }),
    ...(gender === undefined ? {} : { gender }),
  };
}
