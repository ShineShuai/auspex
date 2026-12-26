import data from '../../../data/tiaohou.json';
import { stemChar, stemElement } from '../ganzhi';
import { defineModule } from './registry';

const edition = data.classic.edition;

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
  disputed: { cell: string; edition: number[]; note: { en: string; zh: string } } | null;
  /** The table's first stem shows among the four heavenly stems of the chart (透). */
  revealed: boolean;
}

const STEMS = Array.from({ length: 10 }, (_, i) => stemChar(i));

/** The table's cell for a day stem and a month branch (its months start at 寅, branch 2). */
export function classicStems(dayStem: number, monthBranch: number): number[] {
  const months = (data.classic.stems as Record<string, string[]>)[stemChar(dayStem)];
  const cell = months?.[(monthBranch + 10) % 12] ?? '';
  return Array.from(cell, (s) => STEMS.indexOf(s));
}

const MONTH_NAMES = '寅卯辰巳午未申酉戌亥子丑';
const EDITION = edition as {
  stems: Record<string, string[]>;
  notes: Record<string, { en: string; zh: string }>;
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
  return { cell, edition, note: EDITION.notes[cell] ?? { en: '', zh: '' } };
}

/** The cells that the table had wrong against the edition and a third text settled (see the data's `classic.meta.ruled`). */
export function ruledCells(): string[] {
  return Object.keys(data.classic.meta.ruled);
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
 * 调候. seasonal: the temperature of the month decides whether warmth or cooling helps (火 in 亥 子 丑,
 * 水 in 巳 午 未, nothing else). qiongtong: the element of the first stem of the 穷通宝鉴 table for the day
 * stem and the month, unless a second source names another first stem (3 of 120 cells): then it asks for
 * nothing. chartAware (qiongtong only): ask for it only when the chart does not show that stem (透).
 */
export const tiaohouModule = defineModule<
  { method: 'seasonal' | 'qiongtong'; chartAware: boolean },
  TiaohouValue
>({
  id: 'tiaohou',
  deps: [],
  params: {
    method: { type: 'enum', options: ['seasonal', 'qiongtong'], default: 'qiongtong' },
    chartAware: { type: 'boolean', default: false },
  },
  run(ctx, { method, chartAware }) {
    const { branch } = ctx.pillars.month;
    const temperature = data.temperature[branch] ?? 0;
    const classic = classicStems(ctx.pillars.day.stem, branch);
    const seasonal =
      temperature <= data.coldAtOrBelow ? [1] : temperature >= data.hotAtOrAbove ? [4] : [];
    const disputed = classicDispute(ctx.pillars.day.stem, branch);
    const first = classic[0];
    const { year, month, hour } = ctx.pillars;
    // 透 is on another pillar: the day stem is the day master itself (as in `presenceOf`).
    const shown = ctx.hourKnown ? [year, month, hour] : [year, month];
    const revealed = first !== undefined && shown.some((p) => p.stem === first);
    const stops = method === 'qiongtong' && disputed !== null;
    const met = method === 'qiongtong' && chartAware && revealed;
    const needs =
      method === 'qiongtong'
        ? stops || met
          ? []
          : classic.slice(0, 1).map(stemElement)
        : seasonal;
    return {
      value: { temperature, needs, method, classic, disputed, revealed },
      trace: [
        {
          id: 'tiaohou',
          rule: stops
            ? 'tiaohou-qiongtong-disputed'
            : met
              ? 'tiaohou-qiongtong-revealed'
              : `tiaohou-${method}`,
          in: { monthBranch: branch, dayStem: ctx.pillars.day.stem },
          out: { temperature, needs, classic, edition: disputed?.edition ?? [] },
        },
      ],
    };
  },
});
