import { parseBirth } from '../engine/share';
import { isRecord } from '../engine/share/util';

/** A relative's birth as saved: absent, or valid apart from a date not typed yet. */
export const isDraftBirth = (x: unknown): boolean =>
  x === null ||
  (isRecord(x) &&
    !!parseBirth({ ...x, date: x.date || '2000-01-01', gender: x.gender || undefined }));

export const isPick = (x: unknown): boolean => x === undefined || typeof x === 'number';
