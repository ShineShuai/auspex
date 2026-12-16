import { describe, expect, it } from 'vitest';
import { solarToLunar } from '../../src/engine/lunar';
import { termSeconds } from '../../src/engine/time/terms';

// Hong Kong Observatory (HKO) as a second, independent source for the calendar engine. HKO computes the
// 24 solar terms from data of HM Nautical Almanac Office and the US Naval Observatory, and publishes them
// to the minute in Hong Kong Time (UTC+8), and a Gregorian-Lunar conversion table for every year.
// Facts copied from:
//   https://www.hko.gov.hk/en/gts/astron2014/Solar_Term_2014.htm  (and the same page for 2015)
//   https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2026e.pdf
//   https://www.hko.gov.hk/en/gts/time/calendar/text/files/T1905e.txt (and T1924e, T1925e, T1927e)
// Owner: Dev A.
const MONTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** `D H:MM` per solar term, 小寒 first; the month is the one the term falls in (two terms per month). */
const TERMS_HKO: Record<number, string[]> = {
  2014: [
    '1/5 18:24',
    '1/20 11:51',
    '2/4 06:03',
    '2/19 01:59',
    '3/6 00:02',
    '3/21 00:57',
    '4/5 04:47',
    '4/20 11:56',
    '5/5 21:59',
    '5/21 10:59',
    '6/6 02:03',
    '6/21 18:51',
    '7/7 12:15',
    '7/23 05:41',
    '8/7 22:02',
    '8/23 12:46',
    '9/8 01:01',
    '9/23 10:29',
    '10/8 16:47',
    '10/23 19:57',
    '11/7 20:07',
    '11/22 17:38',
    '12/7 13:04',
    '12/22 07:03',
  ],
  2015: [
    '1/6 00:21',
    '1/20 17:43',
    '2/4 11:58',
    '2/19 07:50',
    '3/6 05:56',
    '3/21 06:45',
    '4/5 10:39',
    '4/20 17:42',
    '5/6 03:53',
    '5/21 16:45',
    '6/6 07:58',
    '6/22 00:38',
    '7/7 18:12',
    '7/23 11:30',
    '8/8 04:01',
    '8/23 18:37',
    '9/8 07:00',
    '9/23 16:21',
    '10/8 22:43',
    '10/24 01:47',
    '11/8 01:59',
    '11/22 23:25',
    '12/7 18:53',
    '12/22 12:48',
  ],
};

/**
 * 2026 as the HKO table shows it, per Gregorian month: the lunar day numbers of the days before the first
 * day of a lunar month (from, to), the number of the lunar month that starts that month (from the label of
 * the table), and the last lunar day number after it. A month of the table reads `from..to`, `1`, `2..last`.
 */
const TABLE_2026: [from: number, to: number, startsMonth: number, last: number][] = [
  [13, 30, 12, 13], // Jan: the 12th lunar month starts on 19 Jan
  [14, 29, 1, 12], // Feb: 春节 on 17 Feb
  [13, 30, 2, 13],
  [14, 29, 3, 14],
  [15, 30, 4, 15],
  [16, 29, 5, 16],
  [17, 29, 6, 18],
  [19, 30, 7, 19],
  [20, 29, 8, 20],
  [21, 29, 9, 22],
  [23, 30, 10, 22],
  [23, 30, 11, 23],
];
/** Gregorian dates (month, day) of the 24 solar terms in 2026, 小寒 first. */
const TERM_DATES_2026: [number, number][] = [
  [1, 5],
  [1, 20],
  [2, 4],
  [2, 18],
  [3, 5],
  [3, 20],
  [4, 5],
  [4, 20],
  [5, 5],
  [5, 21],
  [6, 5],
  [6, 21],
  [7, 7],
  [7, 23],
  [8, 7],
  [8, 23],
  [9, 7],
  [9, 23],
  [10, 8],
  [10, 23],
  [11, 7],
  [11, 22],
  [12, 7],
  [12, 22],
];

/**
 * Lunar months HKO gives before 1929 (first day of the month: Gregorian date, number, leap), and solar term dates
 * of the same years. HKO converts every year with the same method; our engine uses the almanac clock of its day.
 */
const EARLY_MONTH_STARTS: [number, number, number, number, boolean][] = [
  [1905, 1, 6, 12, false],
  [1905, 12, 26, 12, false],
  [1924, 2, 5, 1, false],
  [1924, 3, 5, 2, false],
  [1924, 4, 4, 3, false],
  [1924, 5, 4, 4, false],
  [1924, 6, 2, 5, false],
  [1924, 7, 2, 6, false],
  [1924, 8, 30, 8, false],
  [1925, 1, 24, 1, false],
  [1925, 2, 23, 2, false],
  [1925, 4, 23, 4, false],
  [1925, 5, 22, 4, true],
  [1925, 6, 21, 5, false],
  [1925, 7, 21, 6, false],
  [1925, 12, 16, 11, false],
  [1927, 1, 4, 12, false],
];
/** [year, term index (小寒 = 0), month, day] */
const EARLY_TERMS: [number, number, number, number][] = [
  [1924, 2, 2, 5],
  [1924, 4, 3, 6],
  [1924, 6, 4, 5],
  [1924, 8, 5, 6],
  [1924, 9, 5, 21],
  [1924, 10, 6, 6],
  [1924, 11, 6, 22],
  [1925, 1, 1, 20],
  [1925, 3, 2, 19],
  [1925, 9, 5, 21],
  [1925, 11, 6, 22],
  [1925, 13, 7, 23],
];

describe('against the Hong Kong Observatory', () => {
  it('the 24 solar terms of 2014 and 2015 agree to the minute (HKO rounds to the nearest minute)', () => {
    for (const [year, terms] of Object.entries(TERMS_HKO)) {
      for (const [k, text] of terms.entries()) {
        const [date, clock] = text.split(' ') as [string, string];
        const [m, d] = date.split('/').map(Number) as [number, number];
        const [h, mi] = clock.split(':').map(Number) as [number, number];
        const hko = Date.UTC(Number(year), m - 1, d, h, mi) / 1000 - 8 * 3600;
        // within 30 s for the rounding, 1 s more for our table's own precision
        expect(
          Math.abs(termSeconds(Number(year), k) - hko),
          `${year} term ${k}`,
        ).toBeLessThanOrEqual(31);
      }
    }
  });

  it('every one of the 365 days of 2026 has the lunar day number the HKO table gives, and the months start on the same days', () => {
    for (const [i, [from, to, startsMonth, last]] of TABLE_2026.entries()) {
      const month = i + 1;
      const seq = [
        ...Array.from({ length: to - from + 1 }, (_, n) => from + n),
        1,
        ...Array.from({ length: last - 1 }, (_, n) => 2 + n),
      ];
      expect(seq.length, `month ${month} of the fixture`).toBe(MONTHS[i]);
      for (const [n, lunarDay] of seq.entries()) {
        const l = solarToLunar({ y: 2026, m: month, d: n + 1 });
        expect(l?.day, `2026-${month}-${n + 1}`).toBe(lunarDay);
        if (lunarDay === 1)
          expect([l?.month, l?.leap], `2026-${month}-${n + 1}`).toEqual([startsMonth, false]);
      }
    }
  });

  it('the dates of the 24 solar terms of 2026 agree (Hong Kong Time is Beijing time)', () => {
    for (const [k, [m, d]] of TERM_DATES_2026.entries()) {
      const t = new Date((termSeconds(2026, k) + 8 * 3600) * 1000);
      expect([t.getUTCMonth() + 1, t.getUTCDate()], `term ${k}`).toEqual([m, d]);
    }
  });
  it('before 1929: the lunar months HKO lists (1905, 1924, 1925 with its leap 4th month, 1927) start on the same days', () => {
    for (const [y, m, d, month, leap] of EARLY_MONTH_STARTS) {
      const l = solarToLunar({ y, m, d });
      expect([l?.day, l?.month, l?.leap], `${y}-${m}-${d}`).toEqual([1, month, leap]);
    }
  });

  it('before 1929: the solar term dates HKO lists for 1924 and 1925 agree', () => {
    for (const [y, k, m, d] of EARLY_TERMS) {
      const t = new Date((termSeconds(y, k) + 8 * 3600) * 1000);
      expect([t.getUTCMonth() + 1, t.getUTCDate()], `${y} term ${k}`).toEqual([m, d]);
    }
  });
});
