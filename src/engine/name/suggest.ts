/**
 * Name suggestions. A full search over the table (about 20,000 characters, hundreds of millions of
 * pairs) is out of the question, so the candidates come from a small pool: GB 2312 characters (level 1,
 * optionally level 2), by default only those that given names use (data/chars-names.json), that fit the
 * chart, spread over the four tones, ranked by element fit, how many traditions back that fit and how
 * much names use them. Every pair of the pool is then scored with the real modules, so a suggestion's
 * score is the score `scoreName` gives that name. Equal scores are ordered by how much given names use their
 * characters (the latest birth cohort), then by how many traditions back their elements,
 * and the list does not repeat a character. With `gender` the pool leaves out the characters of the other
 * sex. `ties` counts the names that share the best score: their order is that tie-break, not a score.
 * Where the whole-name table is given (`names`, data/chars-names-whole.json), names that exist in it come first among
 * equal scores (those that the chosen sex bears more often first), and with `gender` a name that is at least 80% of the other sex is left out whatever its
 * characters say: 胜男 is a girl's name.
 */
import nameChars from '../../../data/chars-names.json';
import taboo from '../../../data/chars-taboo.json';
import { resolveParams } from '../modules/registry';
import { nameRegistry, scoreName } from './all';
import type { CharTable, ElementScheme } from './chars';
import type { NameChart } from './chart';
import { parsePinyin } from './pinyin';
import type { NameSelection } from './registry';
import type { School } from './schools';
import { surnameChars } from './surname';
import { applyReadings, type NameContext, type ReadingChoices } from './types';
import type { NameUse, WholeNames } from './whole';

export interface SuggestOptions {
  /** One or two characters in the given name. */
  givenLength: 1 | 2;
  /** How many names to return. */
  count: number;
  /** Characters in the pool; two-character names score about poolSize squared pairs. */
  poolSize: number;
  /** Only GB 2312 level 1 (3755 most common characters); false adds level 2 (3008 more). */
  commonOnly: boolean;
  /** Only characters that given names use: element fit alone also offers 剖, 凄 and their like. */
  nameCharsOnly: boolean;
  /** Leaves out the characters that at least 80% of their bearers of the other sex carry; `any` leaves out none. */
  gender: Gender;
}

export type Gender = 'any' | 'boy' | 'girl';

export const DEFAULT_SUGGEST: SuggestOptions = {
  givenLength: 2,
  count: 10,
  poolSize: 200,
  commonOnly: true,
  nameCharsOnly: true,
  gender: 'any',
};

export interface SuggestRequest {
  surname: string;
  /** Picked readings; only the surname's apply to suggestions. */
  readings?: ReadingChoices;
  chart: NameChart | null;
  avoid: string[];
  selection: NameSelection;
  options: SuggestOptions;
}

export interface Candidate {
  given: string;
  total: number;
  /** What the whole-name table says about this name: absent where it has no record or no table was given. */
  use?: NameUse;
}

export interface SuggestResult {
  candidates: Candidate[];
  /** Characters in the pool. */
  pool: number;
  /** Names that were scored. */
  evaluated: number;
  /** The best score, or null when no name was scored. */
  top: number | null;
  /** How many names share the best score: inside that group the order is a tie-break, not a score. */
  ties: number;
  /** The whole-name table was used (names that exist in it come first among equal scores). */
  evidence: boolean;
}

const BUILTIN_TABOO: Record<string, string> = taboo.chars;
const TYPICAL_STROKES = 11;
const TONES = [1, 2, 3, 4] as const;

/**
 * A character is "of one sex" when at least 80% of the people who carry it in a given name are of that sex
 * (`g` of data/chars-names.json is 100 x (men - women) / (men + women), so 60 and -60 are 80% and 20%).
 */
export const GENDER_STRONG = 60;
const BOYS = new Set(
  Array.from(nameChars.c).filter((_, i) => (nameChars.g[i] ?? 0) >= GENDER_STRONG),
);
const GIRLS = new Set(
  Array.from(nameChars.c).filter((_, i) => (nameChars.g[i] ?? 0) <= -GENDER_STRONG),
);
/** Scores that differ by less than this are the same score: sums in a different order differ by rounding. */
const SAME_SCORE = 1e-9;

/** The characters that "names use": the first of `data/chars-names.json`, the most used in the latest birth cohort. */
const COMMON = nameChars.meta.common;
const NAME_RANK = new Map(Array.from(nameChars.c).map((ch, i) => [ch, i]));
/** 0 = the character given names use most; characters they do not use share the last place. */
const nameRank = (ch: string): number => NAME_RANK.get(ch) ?? NAME_RANK.size;

const NEUTRAL = 50;
const FAVORABLE = 100;
const AVOIDED = 0;

interface Ranked {
  ch: string;
  tone: number;
  points: number;
  level: 1 | 2;
  strokes: number;
  support: number;
}

/**
 * Traditions that can back a character's element. Stroke numbers are left out: they agree with the
 * others no more often than chance (about 20% for five elements).
 */
const TRADITIONS: readonly (readonly School[])[] = [
  ['radicalFull'],
  ['sound'],
  ['meaningBaidu', 'meaningZidian'],
];

/** How many traditions give the character a favorable element (0..3). */
export function support(table: CharTable, ch: string, favorable: ReadonlySet<number>): number {
  return TRADITIONS.filter((schools) =>
    schools.some((s) => table.school(ch, s).some((e) => favorable.has(e))),
  ).length;
}

/** The elements the chart wants; empty when the element module does not count. */
function favorableElements({ chart, selection }: SuggestRequest): Set<number> {
  const counts =
    selection.enabled.includes('element-fit') && selection.weights['element-fit'] !== 0;
  if (!chart || !counts) return new Set();
  const tiaohou = selection.params['element-fit']?.useTiaohou !== false;
  return new Set([...chart.useful, ...(tiaohou ? chart.needs : [])]);
}

/** The candidate characters, best first within each tone, interleaved so that every tone is present. */
export function buildPool(table: CharTable, req: SuggestRequest): string[] {
  const { chart, selection, options } = req;
  const fitSpec = nameRegistry.modules.find((m) => m.id === 'element-fit');
  const fit = fitSpec ? resolveParams(fitSpec.params, selection.params['element-fit']) : {};
  const scheme = (fit.scheme ?? 'auto') as ElementScheme;
  const tabooOn = selection.enabled.includes('taboo') && selection.params.taboo?.builtin !== false;
  // The chart steers the pool only when the element module counts (enabled, weight above zero).
  const favorable = favorableElements(req);
  const avoidedElements = new Set(favorable.size > 0 ? chart?.avoid : []);
  const excluded = new Set([...Array.from(req.surname), ...req.avoid]);

  const levels: (1 | 2)[] = options.commonOnly ? [1] : [1, 2];
  const ranked: Ranked[] = [];
  for (const level of levels) {
    for (const ch of table.common(level)) {
      if (excluded.has(ch) || (tabooOn && ch in BUILTIN_TABOO)) continue;
      if (options.nameCharsOnly && (NAME_RANK.get(ch) ?? Number.POSITIVE_INFINITY) >= COMMON) {
        continue;
      }
      if (
        (options.gender === 'boy' && GIRLS.has(ch)) ||
        (options.gender === 'girl' && BOYS.has(ch))
      ) {
        continue;
      }
      const record = table.get(ch);
      const syllable = record ? parsePinyin(record.pinyin) : null;
      if (!record || !syllable || record.kangxi <= 0) continue;
      let points = NEUTRAL;
      if (favorable.size > 0) {
        const { element } = table.element(ch, scheme);
        if (element !== null) {
          if (favorable.has(element)) points = FAVORABLE;
          else if (avoidedElements.has(element)) points = AVOIDED;
        }
      }
      if (points === AVOIDED) continue;
      const backing = support(table, ch, favorable);
      ranked.push({
        ch,
        tone: syllable.tone,
        points,
        level,
        strokes: record.kangxi,
        support: backing,
      });
    }
  }
  const better = (a: Ranked, b: Ranked): number =>
    b.points - a.points ||
    b.support - a.support ||
    a.level - b.level ||
    nameRank(a.ch) - nameRank(b.ch) ||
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

/** The best names that share no character; repeats fill the list only when it would run short. */
function distinct(sorted: readonly Candidate[], count: number): Candidate[] {
  const used = new Set<string>();
  const picked: Candidate[] = [];
  const repeats: Candidate[] = [];
  for (const candidate of sorted) {
    if (picked.length >= count) break;
    const chars = Array.from(candidate.given);
    if (chars.some((ch) => used.has(ch))) {
      repeats.push(candidate);
      continue;
    }
    picked.push(candidate);
    for (const ch of chars) used.add(ch);
  }
  return picked.concat(repeats.slice(0, count - picked.length));
}

/** Scores every one- or two-character given name from the pool and returns the best `count`. */
export function suggestNames(
  table: CharTable,
  request: SuggestRequest,
  names?: WholeNames,
): SuggestResult {
  const req = { ...request, surname: request.surname.normalize('NFC') };
  const surname = Array.from(req.surname);
  const family = applyReadings(surnameChars(req.surname, table), req.readings ?? {});
  if (surname.length < 1 || surname.length > 2 || family.some((c) => !c.record)) {
    return {
      candidates: [],
      pool: 0,
      evaluated: 0,
      top: null,
      ties: 0,
      evidence: names !== undefined,
    };
  }
  const pool = buildPool(table, req);
  const records = pool.map((ch) => ({ ch, record: table.get(ch) }));
  const scored: Candidate[] = [];
  let evaluated = 0;
  const score = (given: { ch: string; record: ReturnType<CharTable['get']> }[]): void => {
    const ctx: NameContext = {
      name: { surname: req.surname, given: given.map((g) => g.ch).join('') },
      chars: [
        ...family,
        ...given.map((g) => ({ ch: g.ch, role: 'given' as const, record: g.record })),
      ],
      table,
      chart: req.chart,
      avoid: req.avoid,
    };
    const use = names?.get(ctx.name.given);
    const { gender } = req.options;
    if (
      use &&
      ((gender === 'boy' && use.g <= -GENDER_STRONG) ||
        (gender === 'girl' && use.g >= GENDER_STRONG))
    ) {
      return; // the name, not only its characters, is the other sex's
    }
    evaluated++;
    const total = scoreName(ctx, req.selection).total;
    if (total !== null)
      scored.push(use ? { given: ctx.name.given, total, use } : { given: ctx.name.given, total });
  };
  if (req.options.givenLength === 1) {
    for (const a of records) score([a]);
  } else {
    for (const a of records) for (const b of records) if (a.ch !== b.ch) score([a, b]);
  }
  const favorable = favorableElements(req);
  const backing = new Map(pool.map((ch) => [ch, support(table, ch, favorable)]));
  const backed = (given: string): number =>
    Array.from(given).reduce((a, ch) => a + (backing.get(ch) ?? 0), 0);
  const usage = (given: string): number =>
    Array.from(given).reduce((a, ch) => a + nameRank(ch), 0);
  // Names that exist: the ones the chosen sex bears more often first (boy: the share of men, girl: of women).
  const lean = (c: Candidate): number =>
    !c.use
      ? 0
      : req.options.gender === 'boy'
        ? c.use.g
        : req.options.gender === 'girl'
          ? -c.use.g
          : 0;
  const order = (x: Candidate, y: Candidate): number =>
    (Math.abs(y.total - x.total) < SAME_SCORE ? 0 : y.total - x.total) ||
    (y.use ? 1 : 0) - (x.use ? 1 : 0) ||
    lean(y) - lean(x) ||
    usage(x.given) - usage(y.given) ||
    backed(y.given) - backed(x.given) ||
    (x.given < y.given ? -1 : x.given > y.given ? 1 : 0);
  scored.sort(order);
  const top = scored[0]?.total ?? null;
  const ties =
    top === null ? 0 : scored.filter((c) => Math.abs(c.total - top) < SAME_SCORE).length;
  return {
    candidates: distinct(scored, Math.max(0, req.options.count)).sort(order),
    pool: pool.length,
    evaluated,
    top,
    ties,
    evidence: names !== undefined,
  };
}
