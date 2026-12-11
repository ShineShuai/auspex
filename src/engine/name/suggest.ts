/**
 * Name suggestions. A full search over the table (about 20,000 characters, hundreds of millions of
 * pairs) is out of the question, so the candidates come from a small pool: GB 2312 characters (level 1,
 * optionally level 2) that fit the chart, spread over the four tones, ranked by element fit, how common
 * they are and a typical stroke count. Every pair of the pool is then scored with the real modules,
 * so a suggestion's score is the score `scoreName` gives that name.
 */
import taboo from '../../../data/chars-taboo.json';
import { resolveParams } from '../modules/registry';
import { nameRegistry, scoreName } from './all';
import type { CharTable, ElementScheme } from './chars';
import type { NameChart } from './chart';
import { parsePinyin } from './pinyin';
import type { NameSelection } from './registry';
import type { NameChar, NameContext } from './types';

export interface SuggestOptions {
  /** One or two characters in the given name. */
  givenLength: 1 | 2;
  /** How many names to return. */
  count: number;
  /** Characters in the pool; two-character names score about poolSize squared pairs. */
  poolSize: number;
  /** Only GB 2312 level 1 (3755 most common characters); false adds level 2 (3008 more). */
  commonOnly: boolean;
}

export const DEFAULT_SUGGEST: SuggestOptions = {
  givenLength: 2,
  count: 10,
  poolSize: 200,
  commonOnly: true,
};

export interface SuggestRequest {
  surname: string;
  chart: NameChart | null;
  avoid: string[];
  selection: NameSelection;
  options: SuggestOptions;
}

export interface Candidate {
  given: string;
  total: number;
}

export interface SuggestResult {
  candidates: Candidate[];
  /** Characters in the pool. */
  pool: number;
  /** Names that were scored. */
  evaluated: number;
}

const BUILTIN_TABOO: Record<string, string> = taboo.chars;
const TYPICAL_STROKES = 11;
const TONES = [1, 2, 3, 4] as const;

const NEUTRAL = 50;
const FAVORABLE = 100;
const AVOIDED = 0;

interface Ranked {
  ch: string;
  tone: number;
  points: number;
  level: 1 | 2;
  strokes: number;
}

/** The candidate characters, best first within each tone, interleaved so that every tone is present. */
export function buildPool(table: CharTable, req: SuggestRequest): string[] {
  const { chart, selection, options } = req;
  const fitSpec = nameRegistry.modules.find((m) => m.id === 'element-fit');
  const fit = fitSpec ? resolveParams(fitSpec.params, selection.params['element-fit']) : {};
  const scheme = (fit.scheme ?? 'auto') as ElementScheme;
  const useTiaohou = fit.useTiaohou !== false;
  const tabooOn = selection.enabled.includes('taboo') && selection.params.taboo?.builtin !== false;
  // The chart steers the pool only when the element module counts (enabled, weight above zero).
  const fitCounts =
    selection.enabled.includes('element-fit') && selection.weights['element-fit'] !== 0;
  const steer = fitCounts ? chart : null;
  const favorable = new Set(steer ? [...steer.useful, ...(useTiaohou ? steer.needs : [])] : []);
  const avoidedElements = new Set(steer?.avoid ?? []);
  const excluded = new Set([...Array.from(req.surname), ...req.avoid]);

  const levels: (1 | 2)[] = options.commonOnly ? [1] : [1, 2];
  const ranked: Ranked[] = [];
  for (const level of levels) {
    for (const ch of table.common(level)) {
      if (excluded.has(ch) || (tabooOn && ch in BUILTIN_TABOO)) continue;
      const record = table.get(ch);
      const syllable = record ? parsePinyin(record.pinyin) : null;
      if (!record || !syllable || record.kangxi <= 0) continue;
      let points = NEUTRAL;
      if (steer) {
        const { element } = table.element(ch, scheme);
        if (element !== null) {
          if (favorable.has(element)) points = FAVORABLE;
          else if (avoidedElements.has(element)) points = AVOIDED;
        }
      }
      if (points === AVOIDED) continue;
      ranked.push({ ch, tone: syllable.tone, points, level, strokes: record.kangxi });
    }
  }
  const better = (a: Ranked, b: Ranked): number =>
    b.points - a.points ||
    a.level - b.level ||
    Math.abs(a.strokes - TYPICAL_STROKES) - Math.abs(b.strokes - TYPICAL_STROKES) ||
    (a.ch.codePointAt(0) ?? 0) - (b.ch.codePointAt(0) ?? 0);
  ranked.sort(better);

  const quota = Math.ceil(options.poolSize / TONES.length);
  const groups = TONES.map((tone) => ranked.filter((r) => r.tone === tone));
  const picked = new Set<string>();
  const out: string[] = [];
  const take = (r: Ranked | undefined): void => {
    if (r && !picked.has(r.ch) && out.length < options.poolSize) {
      picked.add(r.ch);
      out.push(r.ch);
    }
  };
  for (let i = 0; i < quota; i++) for (const g of groups) take(g[i]);
  for (const r of ranked) take(r); // top up when a tone has fewer than its quota
  return out;
}

/** Scores every one- or two-character given name from the pool and returns the best `count`. */
export function suggestNames(table: CharTable, req: SuggestRequest): SuggestResult {
  const surname = Array.from(req.surname);
  const surnameChars: NameChar[] = surname.map((ch) => ({
    ch,
    role: 'surname',
    record: table.get(ch),
  }));
  if (surname.length < 1 || surname.length > 2 || surnameChars.some((c) => !c.record)) {
    return { candidates: [], pool: 0, evaluated: 0 };
  }
  const pool = buildPool(table, req);
  const records = pool.map((ch) => ({ ch, record: table.get(ch) }));
  const scored: Candidate[] = [];
  let evaluated = 0;
  const score = (given: { ch: string; record: ReturnType<CharTable['get']> }[]): void => {
    const ctx: NameContext = {
      name: { surname: req.surname, given: given.map((g) => g.ch).join('') },
      chars: [
        ...surnameChars,
        ...given.map((g) => ({ ch: g.ch, role: 'given' as const, record: g.record })),
      ],
      table,
      chart: req.chart,
      avoid: req.avoid,
    };
    evaluated++;
    const total = scoreName(ctx, req.selection).total;
    if (total !== null) scored.push({ given: ctx.name.given, total });
  };
  if (req.options.givenLength === 1) {
    for (const a of records) score([a]);
  } else {
    for (const a of records) for (const b of records) if (a.ch !== b.ch) score([a, b]);
  }
  scored.sort((x, y) => y.total - x.total || (x.given < y.given ? -1 : x.given > y.given ? 1 : 0));
  return {
    candidates: scored.slice(0, Math.max(0, req.options.count)),
    pool: pool.length,
    evaluated,
  };
}
