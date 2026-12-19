import data from '../../../data/tiaohou.json';
import { stemChar, stemElement } from '../ganzhi';
import { defineModule } from './registry';

export interface TiaohouValue {
  /** -3 coldest .. +3 hottest. */
  temperature: number;
  /** Element indices the chosen method asks for. */
  needs: number[];
  /** Which method set `needs`. */
  method: 'seasonal' | 'qiongtong';
  /** The 穷通宝鉴 table's stems for this day stem and month, the preferred one first. */
  classic: number[];
  /**
   * Set when a second source (an edition of the book) names another first stem for this cell: the
   * `qiongtong` method then asks for nothing, because two sources do not settle it.
   */
  disputed: { cell: string; edition: number[]; note: string } | null;
}

const STEMS = Array.from({ length: 10 }, (_, i) => stemChar(i));

/** The table's cell for a day stem and a month branch (its months start at 寅, branch 2). */
export function classicStems(dayStem: number, monthBranch: number): number[] {
  const months = (data.classic.stems as Record<string, string[]>)[stemChar(dayStem)];
  const cell = months?.[(monthBranch + 10) % 12] ?? '';
  return Array.from(cell, (s) => STEMS.indexOf(s));
}

const MONTH_NAMES = '寅卯辰巳午未申酉戌亥子丑';
const EDITION = data.classic.edition as {
  stems: Record<string, string[]>;
  notes: Record<string, string>;
};

/** Cells of the table, and the number of day stems times months. */
export const CLASSIC_CELLS = 120;

function cellName(dayStem: number, monthBranch: number): string {
  return stemChar(dayStem) + (MONTH_NAMES[(monthBranch + 10) % 12] ?? '');
}

/** The edition's stems for a cell (the main sentence of its paragraph), in the order it names them. */
export function editionStems(dayStem: number, monthBranch: number): number[] {
  const cell = EDITION.stems[stemChar(dayStem)]?.[(monthBranch + 10) % 12] ?? '';
  return Array.from(cell, (s) => STEMS.indexOf(s));
}

/** The edition's first stem differs from the table's: null when they agree (or a cell is missing). */
export function classicDispute(dayStem: number, monthBranch: number): TiaohouValue['disputed'] {
  const table = classicStems(dayStem, monthBranch);
  const edition = editionStems(dayStem, monthBranch);
  if (table.length === 0 || edition.length === 0 || table[0] === edition[0]) return null;
  const cell = cellName(dayStem, monthBranch);
  return { cell, edition, note: EDITION.notes[cell] ?? '' };
}

/** The disputed cells as day stem and month branch: 12 of 120 against the edition. */
export function disputedCells(): { dayStem: number; monthBranch: number }[] {
  const out: { dayStem: number; monthBranch: number }[] = [];
  for (let dayStem = 0; dayStem < 10; dayStem++) {
    for (let i = 0; i < 12; i++) {
      const monthBranch = (i + 2) % 12;
      if (classicDispute(dayStem, monthBranch)) out.push({ dayStem, monthBranch });
    }
  }
  return out;
}

/** The name of a cell for display: day stem and month branch (甲申). */
export const classicCellName = cellName;

/**
 * 调候. seasonal: the season's temperature decides whether warmth or cooling helps (simplified).
 * qiongtong: the element of the preferred stem in the 穷通宝鉴 table (unreviewed), unless a second source
 * names another first stem (12 of 120 cells): then it asks for nothing.
 */
export const tiaohouModule = defineModule<{ method: 'seasonal' | 'qiongtong' }, TiaohouValue>({
  id: 'tiaohou',
  kind: 'analysis',
  deps: [],
  params: {
    method: { type: 'enum', options: ['seasonal', 'qiongtong'], default: 'seasonal' },
  },
  run(ctx, { method }) {
    const { branch } = ctx.pillars.month;
    const temperature = data.temperature[branch] ?? 0;
    const classic = classicStems(ctx.pillars.day.stem, branch);
    const seasonal =
      temperature <= data.coldAtOrBelow ? [1] : temperature >= data.hotAtOrAbove ? [4] : [];
    const disputed = classicDispute(ctx.pillars.day.stem, branch);
    const stops = method === 'qiongtong' && disputed !== null;
    const needs =
      method === 'qiongtong' ? (stops ? [] : classic.slice(0, 1).map(stemElement)) : seasonal;
    return {
      value: { temperature, needs, method, classic, disputed },
      trace: [
        {
          id: 'tiaohou',
          rule: stops ? 'tiaohou-qiongtong-disputed' : `tiaohou-${method}`,
          in: { monthBranch: branch, dayStem: ctx.pillars.day.stem },
          out: { temperature, needs, classic, edition: disputed?.edition ?? [] },
        },
      ],
    };
  },
});
