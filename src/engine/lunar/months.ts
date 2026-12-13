import { monthBranch, monthStem, type Pillar, yearPillar } from '../ganzhi';
import { type Interaction, interactionsOf } from '../modules/luck';
import { FIRST_YEAR, LAST_YEAR, TERM_NAMES, termSeconds } from '../time/terms';

/**
 * 流月: the twelve month pillars of a BaZi year, with the 节 that opens each one. Owner: Dev A.
 *
 * Not exported from `engine/lunar/index.ts`: it imports `modules/luck`, which imports that index
 * (the same import cycle as `finder.ts`). Import it by its path.
 */
export interface MonthlyPillar {
  /** 0 = 寅 (opens at 立春), 1 = 卯, ..., 10 = 子 (大雪), 11 = 丑 (小寒 of the next Gregorian year). */
  index: number;
  pillar: Pillar;
  /** The 节 that opens the month, e.g. '立春'. */
  jie: string;
  /** Unix seconds (UT) of the 节 that opens the month and of the one that closes it. */
  startSec: number;
  endSec: number;
  /** How this month's pillar meets the natal chart (same rules as the luck and annual pillars). */
  interactions: Interaction[];
}

/** BaZi years whose twelve months the solar-term table covers (the last one ends at 立春 of year + 1). */
export const MONTHS_FIRST_YEAR = FIRST_YEAR;
export const MONTHS_LAST_YEAR = LAST_YEAR;

/**
 * The 节 that opens month `j` of BaZi year `year`, as the term table's (year, k): 立春 .. 大雪 are
 * k = 2, 4, ..., 22 of `year`; the 丑 month opens at 小寒 (k = 0) of the next year; `j = 12` is the
 * next 立春, which closes the last month.
 */
const opening = (year: number, j: number): { year: number; k: number } =>
  j === 11
    ? { year: year + 1, k: 0 }
    : j === 12
      ? { year: year + 1, k: 2 }
      : { year, k: 2 * j + 2 };

/**
 * The months of BaZi year `year` (the Gregorian year of its 立春; the annual pillar of `year`),
 * oldest first. The stem follows the 五虎遁 rule from the year stem; the instants are the 节 of the
 * solar-term table. `natal` is year, month, day (and hour when known), in that order. Returns an
 * empty list outside 1900-2100 or for a non-integer year.
 */
export function monthlyPillars(
  year: number,
  natal: readonly Pillar[],
  half = true,
): MonthlyPillar[] {
  if (!Number.isInteger(year) || year < MONTHS_FIRST_YEAR || year > MONTHS_LAST_YEAR) return [];
  const { stem: yearStem } = yearPillar(year);
  const at = (j: number): number => {
    const o = opening(year, j);
    return termSeconds(o.year, o.k);
  };
  return Array.from({ length: 12 }, (_, j) => {
    const pillar = { stem: monthStem(yearStem, j), branch: monthBranch(j) };
    return {
      index: j,
      pillar,
      jie: TERM_NAMES[opening(year, j).k] ?? '',
      startSec: at(j),
      endSec: at(j + 1),
      interactions: interactionsOf(pillar, natal, half),
    };
  });
}
