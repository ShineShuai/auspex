import data from '../../../data/jieqi.json';

/**
 * Solar-term instants (节气), generated offline by tools/gen_jieqi.py.
 * t[(year - from) * 24 + k]: k = 0 小寒, 1 大寒, 2 立春, ..., 22 大雪, 23 冬至 (unix seconds, UT).
 * Even k are the 12 节 that open the BaZi months.
 */
export const TERM_NAMES = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
] as const; // biome-ignore format: keep 12 per row

export const FIRST_YEAR = 1900;
export const LAST_YEAR = 2100;

const FROM: number = data.from;
const T: readonly number[] = data.t;

/** Unix seconds of term `k` (0-23) in `year` (UTC calendar year, FROM..to). */
export function termSeconds(year: number, k: number): number {
  const v = T[(year - FROM) * 24 + k];
  if (v === undefined) throw new RangeError(`solar-term table has no entry for ${year}/${k}`);
  return v;
}

export interface Jie {
  /** 0 小寒, 1 立春, 2 惊蛰, ..., 11 大雪. */
  index: number;
  /** BaZi month index: 0 = 寅 (立春), ..., 10 = 子 (大雪), 11 = 丑 (小寒). */
  month: number;
  /** Start of this month (unix seconds) and of the next one. */
  start: number;
  end: number;
}

const inRange = (utcSec: number): boolean =>
  utcSec >= Date.UTC(FIRST_YEAR, 0, 1) / 1000 && utcSec < Date.UTC(LAST_YEAR + 1, 0, 1) / 1000;

/** The BaZi month (the last 节 at or before `utcSec`) for an instant in 1900-2100. */
export function jieAt(utcSec: number): Jie {
  if (!inRange(utcSec)) {
    throw new RangeError(`instant outside the supported range ${FIRST_YEAR}-${LAST_YEAR}`);
  }
  const year = new Date(utcSec * 1000).getUTCFullYear();
  // 节 sequence across the year edges: last year's 大雪 .. this year's 大雪 .. next 小寒.
  const seq: { j: number; t: number }[] = [{ j: 11, t: termSeconds(year - 1, 22) }];
  for (let j = 0; j < 12; j++) seq.push({ j, t: termSeconds(year, 2 * j) });
  seq.push({ j: 11, t: termSeconds(year, 22) });
  seq.push({ j: 0, t: termSeconds(year + 1, 0) });
  let i = seq.length - 1;
  while (i > 0 && (seq[i]?.t ?? Number.POSITIVE_INFINITY) > utcSec) i--;
  const cur = seq[i];
  const next = seq[i + 1];
  if (!cur || !next) throw new RangeError('solar-term lookup failed');
  return { index: cur.j, month: (cur.j + 11) % 12, start: cur.t, end: next.t };
}

/** BaZi year: the Gregorian year of the most recent 立春 at or before `utcSec`. */
export function baziYearAt(utcSec: number): number {
  if (!inRange(utcSec)) {
    throw new RangeError(`instant outside the supported range ${FIRST_YEAR}-${LAST_YEAR}`);
  }
  const year = new Date(utcSec * 1000).getUTCFullYear();
  return termSeconds(year, 2) <= utcSec ? year : year - 1;
}
