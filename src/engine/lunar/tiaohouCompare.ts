// Owner: Dev A. Three views of the season's need ("调候") for one chart, for comparison: the simplified method of the
// app, the 穷通宝鉴 table of the app, and a second edition of the book (src/data/tiaohouEdition.json). Facts and
// counts only: nothing here feeds a score. Not exported from `index.ts` (it imports the modules).
import tiaohouData from '../../../data/tiaohou.json';
import edition from '../../data/tiaohouEdition.json';
import { stemChar, stemElement } from '../ganzhi';
import { evaluate } from '../modules';
import { classicStems, type TiaohouValue } from '../modules/tiaohou';
import type { Pillars } from '../pillars';
import type { PillarKey } from '../sensitivity';
import { HIDDEN_STEMS, HIDDEN_WEIGHTS } from '../stems';

/** The months of both tables, 寅 first (branch 2). */
export const TABLE_MONTHS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1] as const;
const tableIndex = (branch: number): number => (branch + 10) % 12;

export interface EditionNote {
  en: string;
  zh: string;
}

/** The stems that the edition's paragraph for this day stem and month names, the first one preferred. */
export function editionStems(dayStem: number, monthBranch: number): number[] {
  const cells = (edition.stems as Record<string, string[]>)[stemChar(dayStem)];
  const cell = cells?.[tableIndex(monthBranch)] ?? '';
  return Array.from(cell, (ch) => Array.from({ length: 10 }, (_, i) => stemChar(i)).indexOf(ch));
}

/** The note of the edition's cell ("it depends"), and whether the paragraph is inferred from a summary. */
export function editionNote(dayStem: number, monthBranch: number): EditionNote | undefined {
  const key = `${stemChar(dayStem)}${'子丑寅卯辰巳午未申酉戌亥'[monthBranch]}`;
  return (edition.notes as Record<string, EditionNote>)[key];
}
export function editionInferred(dayStem: number, monthBranch: number): boolean {
  const key = `${stemChar(dayStem)}${'子丑寅卯辰巳午未申酉戌亥'[monthBranch]}`;
  return (edition.inferred as string[]).includes(key);
}

/** The simplified method's fixed scale: a temperature for each month branch (子 first). */
export function simplifiedScale(): { branch: number; temperature: number; needs: number[] }[] {
  const temperature = tiaohouData.temperature as number[];
  return temperature.map((t, branch) => ({
    branch,
    temperature: t,
    needs: t <= tiaohouData.coldAtOrBelow ? [1] : t >= tiaohouData.hotAtOrAbove ? [4] : [],
  }));
}

/** What the module itself says for a day stem and a month branch (the other pillars do not matter to it). */
export function tiaohouOf(
  dayStem: number,
  monthBranch: number,
  method: TiaohouValue['method'],
): TiaohouValue {
  const filler = { stem: 0, branch: 0 };
  const pillars: Pillars = {
    year: filler,
    month: { stem: 0, branch: monthBranch },
    day: { stem: dayStem, branch: 0 },
    hour: filler,
  };
  const out = evaluate(
    { pillars, hourKnown: true },
    { enabled: ['tiaohou'], params: { tiaohou: { method } } },
  );
  return out.results.tiaohou?.value as TiaohouValue;
}

export interface Presence {
  /** The stem is the day master itself. */
  dayMaster: boolean;
  /** Shown as the heavenly stem of these other pillars (透干). */
  revealed: PillarKey[];
  /** Inside the branches of these pillars (藏干), with its share of the branch's hidden stems. */
  hidden: { pillar: PillarKey; weight: number }[];
}

/** Where a stem is in the chart: revealed, hidden, or nowhere. Facts of the chart, no weighting of ours. */
export function presenceOf(pillars: Pillars, hourKnown: boolean, stem: number): Presence {
  const keys = (['year', 'month', 'day', 'hour'] as const).filter(
    (k) => hourKnown || k !== 'hour',
  );
  const revealed = keys.filter((k) => k !== 'day' && pillars[k].stem === stem);
  const hidden: Presence['hidden'] = [];
  for (const k of keys) {
    const list = HIDDEN_STEMS[pillars[k].branch] ?? [];
    const at = list.indexOf(stem);
    if (at >= 0) hidden.push({ pillar: k, weight: HIDDEN_WEIGHTS[list.length - 1]?.[at] ?? 0 });
  }
  return { dayMaster: pillars.day.stem === stem, revealed, hidden };
}

export interface TiaohouComparison {
  dayStem: number;
  monthBranch: number;
  temperature: number;
  /** The elements that the simplified method asks for (none in the mild months). */
  simplifiedNeeds: number[];
  /** The app's table: its stems in order, with where each is in the chart. */
  table: { stem: number; presence: Presence }[];
  /** The edition's stems in order. */
  edition: number[];
  firstDiffers: boolean;
  note?: EditionNote;
  inferred: boolean;
}

export function compareTiaohou(pillars: Pillars, hourKnown: boolean): TiaohouComparison {
  const dayStem = pillars.day.stem;
  const monthBranch = pillars.month.branch;
  const simple = tiaohouOf(dayStem, monthBranch, 'seasonal');
  const ed = editionStems(dayStem, monthBranch);
  const note = editionNote(dayStem, monthBranch);
  return {
    dayStem,
    monthBranch,
    temperature: simple.temperature,
    simplifiedNeeds: simple.needs,
    table: simple.classic.map((stem) => ({
      stem,
      presence: presenceOf(pillars, hourKnown, stem),
    })),
    edition: ed,
    firstDiffers: ed[0] !== simple.classic[0],
    ...(note ? { note } : {}),
    inferred: editionInferred(dayStem, monthBranch),
  };
}

export interface Agreement {
  cells: number;
  /** Cells where the simplified method asks for nothing. */
  silent: number;
  /** Cells where it asks, and how often its element is the first stem's element of the table / the edition. */
  speaks: number;
  agreeTable: number;
  agreeEdition: number;
  /** The day stem and month branch of the cells where the table and the edition name another first stem. */
  differing: { dayStem: number; monthBranch: number }[];
}

/** The simplified method against the table and the edition over all 120 day stem and month combinations. */
export function agreement(): Agreement {
  const out: Agreement = {
    cells: 0,
    silent: 0,
    speaks: 0,
    agreeTable: 0,
    agreeEdition: 0,
    differing: [],
  };
  for (let dayStem = 0; dayStem < 10; dayStem++) {
    for (const monthBranch of TABLE_MONTHS) {
      out.cells++;
      const table = classicStems(dayStem, monthBranch);
      const ed = editionStems(dayStem, monthBranch);
      if (table[0] !== ed[0]) out.differing.push({ dayStem, monthBranch });
      const need = tiaohouOf(dayStem, monthBranch, 'seasonal').needs[0];
      if (need === undefined) {
        out.silent++;
        continue;
      }
      out.speaks++;
      if (table[0] !== undefined && stemElement(table[0]) === need) out.agreeTable++;
      if (ed[0] !== undefined && stemElement(ed[0]) === need) out.agreeEdition++;
    }
  }
  return out;
}
