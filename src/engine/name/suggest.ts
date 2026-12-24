/**
 * Name suggestions. The search covers every name of the chosen set of characters: the national standard
 * list (data/chars-standard.json, 8,105), the commonest of them, or those that given names use
 * (data/chars-names.json), minus what the 吉凶, sex, taboo and avoid filters leave out. Names are grouped by
 * score (./space.ts), so a suggestion's score is the score `scoreName` gives that name, and every name
 * turns up at its place when one pages or opens a score. Equal scores are ordered by how much given names
 * use their characters (the latest birth cohort), then by how many traditions back their elements, and the
 * list does not repeat a character. `ties` counts the names that share the best score: their order is that
 * tie-break, not a score. Where the whole-name table is given (`names`, data/chars-names-whole.json), names
 * that exist in it come first among equal scores (those that the chosen sex bears more often first), and
 * with `gender` a name that is at least 80% of the other sex is left out whatever its characters say: 胜男
 * is a girl's name.
 */
import nameChars from '../../../data/chars-names.json';
import standard from '../../../data/chars-standard.json';
import taboo from '../../../data/chars-taboo.json';
import { resolveParams } from '../modules/registry';
import { nameRegistry, scoreName, scorer, traitsFor } from './all';
import type { CharTable, ElementScheme } from './chars';
import type { NameChart } from './chart';
import { fitWeights, wantedElements } from './fit';
import { type LuckFilter, type LuckStats, luckStats, passesLuck } from './luck';
import { type ElementFitParams, fitParamsOf, usefulPoints } from './modules/elementFit';
import { parsePinyin } from './pinyin';
import type { NameSelection } from './registry';
import type { School } from './schools';
import { cell, createSpace, type Level, type NameSpace, SAME_SCORE } from './space';
import { surnameChars } from './surname';
import { avoidedBy, isSound, parseTerms, termMet } from './terms';
import { applyReadings, type NameContext, type ReadingChoices } from './types';
import type { NameUse, WholeNames } from './whole';

export interface SuggestOptions {
  /** One or two characters in the given name. */
  givenLength: 1 | 2;
  /** How many names to return. */
  count: number;
  /**
   * A cap on the characters searched, the best for the chart first (tests and benchmarks). Absent, as in
   * the app: every character of the chosen set, in every combination.
   */
  poolSize?: number;
  /**
   * Which characters to combine. `names`: those that given names use most (element fit alone also offers 剖, 凄 and
   * their like). `common`: GB 2312 level 1 (3,755) and the characters that given names use (the 1,000 of
   * data/chars-names.json). `all`: every character of the 通用规范汉字表, the 8,105 standard characters.
   */
  candidates: Candidates;
  /** Filters the candidates by the 吉凶 of their meaning (./luck.ts). */
  luck: LuckFilter;
  /** Leaves out the characters that at least 80% of their bearers of the other sex carry; `any` leaves out none. */
  gender: Gender;
  /**
   * What the user wishes a name to have, up to six characters or sounds (./terms.ts): one of
   * them, or all with `preferAll`. A character is searched whatever the filters say about it; a
   * sound only chooses among the characters that pass them, by their usual reading. Where it
   * clashes with the avoid-list, the more specific entry wins (`avoidedBy`).
   */
  prefer: string;
  /** With `prefer`: a name must meet every wish, not only one. */
  preferAll: boolean;
  /**
   * Each name once: the names that fold under "+n same score" on a page (the others with a listed name's score)
   * do not come back on the pages after it; they stay one click away. Off: they come back, a reminder.
   */
  uniqueNames: boolean;
}

export type Gender = 'any' | 'boy' | 'girl';

export type Candidates = 'names' | 'common' | 'all';

export const DEFAULT_SUGGEST: SuggestOptions = {
  givenLength: 2,
  count: 10,
  candidates: 'names',
  luck: 'any',
  gender: 'any',
  prefer: '',
  preferAll: false,
  uniqueNames: false,
};

export interface SuggestRequest {
  surname: string;
  /** Picked readings; only the surname's apply to suggestions. */
  readings?: ReadingChoices;
  chart: NameChart | null;
  avoid: string[];
  selection: NameSelection;
  options: SuggestOptions;
  /**
   * Given names that earlier pages already showed: they are left out, so that the next page continues with
   * other names. Each page keeps the order of its own names, but is not ordered against the earlier ones.
   */
  skip?: readonly string[];
  /** Scores whose names are left out (the names that fold under a score on earlier pages; see `uniqueNames`). */
  skipLevels?: readonly number[];
}

export interface Candidate {
  given: string;
  total: number;
  /** What the whole-name table says about this name: absent where it has no record or no table was given. */
  use?: NameUse;
  /** Names with exactly this score that this page does not show (absent: none). */
  same?: number;
}

export interface SuggestResult {
  candidates: Candidate[];
  /** Characters searched. */
  pool: number;
  /** Names that the search ranked. */
  evaluated: number;
  /** The best score, or null when no name was scored. */
  top: number | null;
  /** How many names share the best score: inside that group the order is a tie-break, not a score. */
  ties: number;
  /** The whole-name table was used (names that exist in it come first among equal scores). */
  evidence: boolean;
  /** Scored names that neither this page nor `skip` shows: a next page has something to show while this is above zero. */
  left: number;
  /** Names that this page does not show although they score at least as much as its last name: they share a character with a listed one. */
  hidden: number;
  /** Wishes that none of the searched characters meets (absent: none). */
  unmet?: string[];
}

const BUILTIN_TABOO: Record<string, string> = taboo.chars;
const TYPICAL_STROKES = 11;
const TONES = [1, 2, 3, 4] as const;

/**
 * A character is "of one sex" when at least 80% of the people who carry it in a given name are of that sex
 * (`g` of data/chars-names.json is 100 x (men - women) / (men + women), so 60 and -60 are 80% and 20%).
 */
export const GENDER_STRONG = 60;

/**
 * True when a whole name's own record says it belongs to the other sex than the one chosen: for a boy a
 * name that at least 80% of its bearers (women) share, for a girl one that men share. `any` never is.
 * The suggestions leave such names out; the page warns about a typed one.
 */
export function isOtherSexsName(use: NameUse, gender: Gender): boolean {
  return (
    (gender === 'boy' && use.g <= -GENDER_STRONG) || (gender === 'girl' && use.g >= GENDER_STRONG)
  );
}
const BOYS = new Set(
  Array.from(nameChars.c).filter((_, i) => (nameChars.g[i] ?? 0) >= GENDER_STRONG),
);
const GIRLS = new Set(
  Array.from(nameChars.c).filter((_, i) => (nameChars.g[i] ?? 0) <= -GENDER_STRONG),
);
/** The characters that "names use": the first of `data/chars-names.json`, the most used in the latest birth cohort. */
const COMMON = nameChars.meta.common;
/** The 8,105 characters of the 通用规范汉字表 (2013): every candidate is one of them. */
const STANDARD: readonly string[] = Array.from(standard.c);
const NAME_RANK = new Map(Array.from(nameChars.c).map((ch, i) => [ch, i]));
/** 0 = the character given names use most; characters they do not use share the last place. */
const nameRank = (ch: string): number => NAME_RANK.get(ch) ?? NAME_RANK.size;

type DatasetOptions = Pick<SuggestOptions, 'candidates'>;

/** Is a standard character in the chosen set of candidates? */
function inDataset(table: CharTable, ch: string, { candidates }: DatasetOptions): boolean {
  if (candidates === 'all') return true;
  // The commonest: GB 2312 level 1 and the characters given names use (梓 睿 昊 are not in level 1)
  if (candidates === 'common') return table.commonLevel(ch) === 1 || NAME_RANK.has(ch);
  return nameRank(ch) < COMMON;
}

/** The 吉凶 counts of the chosen set of candidates, before any other filter. */
export function datasetStats(table: CharTable, options: DatasetOptions): LuckStats {
  return luckStats(STANDARD.filter((ch) => inDataset(table, ch, options)));
}

const NEUTRAL = 50;

interface Ranked {
  ch: string;
  tone: number;
  /** The character's element (the first, when it has several); null when unknown or not asked for. */
  primary: number | null;
  points: number;
  /** GB 2312 level 1 or 2, or 3 for a character outside GB 2312. */
  level: number;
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

interface Steering {
  /** The elements the chart wants; empty when the pool is not steered by the chart. */
  favorable: Set<number>;
  /** The elements of the weight order, heaviest first (`coverage` only). */
  wanted: number[];
  /** What a character with these elements is worth to the chart (the score's own rule). */
  points(elements: readonly number[]): number;
  /** A character with these points is left out of the pool. */
  excludes(points: number): boolean;
}

const UNSTEERED: Steering = {
  favorable: new Set(),
  wanted: [],
  points: () => NEUTRAL,
  excludes: () => false,
};

const mean = (elements: readonly number[], of: (e: number) => number): number =>
  elements.reduce((a, e) => a + of(e), 0) / elements.length;

/**
 * How the chart steers the pool, by the rule the element module scores with (the same functions), so the
 * pool never drops a character the score would like. Unsteered when the element module does not count,
 * when it rates balance (a character of an avoided element may then be what the chart lacks), or when
 * the chart says nothing.
 */
function steeringOf({ chart, selection }: SuggestRequest, fit: ElementFitParams): Steering {
  const counts =
    selection.enabled.includes('element-fit') && selection.weights['element-fit'] !== 0;
  if (!chart || !counts || fit.mode === 'balance') return UNSTEERED;
  if (fit.mode === 'coverage') {
    const w = fitWeights(chart, fitParamsOf(fit)).total;
    const wanted = wantedElements(w);
    if (wanted.length === 0) return UNSTEERED;
    return {
      favorable: new Set(wanted),
      wanted,
      points: (elements) => mean(elements, (e) => w[e] ?? 0),
      excludes: (points) => points < -SAME_SCORE,
    };
  }
  const favorable = new Set([...chart.useful, ...(fit.useTiaohou ? chart.needs : [])]);
  if (favorable.size === 0) return UNSTEERED;
  const points = usefulPoints(chart, fit.useTiaohou);
  return {
    favorable,
    wanted: [],
    points: (elements) => mean(elements, points),
    excludes: (p) => p === 0,
  };
}

function fitParamsFor(selection: NameSelection): ElementFitParams {
  const spec = nameRegistry.modules.find((m) => m.id === 'element-fit');
  return (spec
    ? resolveParams(spec.params, selection.params['element-fit'])
    : {}) as unknown as ElementFitParams;
}

export const MAX_PREFERRED = 6;

/** The characters and sounds the user prefers: once each, the first six. */
export function preferredTerms(options: Pick<SuggestOptions, 'prefer'>): string[] {
  return parseTerms(options.prefer ?? '').slice(0, MAX_PREFERRED);
}

/** A request as the search reads it: the surname in NFC, the preferred entries split out. */
type Prepared = SuggestRequest & { keep: readonly string[] };

const prepared = (request: SuggestRequest): Prepared => ({
  ...request,
  surname: request.surname.normalize('NFC'),
  keep: preferredTerms(request.options),
});

let syllables: Set<string> | null = null;

/** Terms that can never match: a character without data, a syllable no standard character has. */
export function unknownTerms(table: CharTable, terms: readonly string[]): string[] {
  syllables ??= new Set(
    STANDARD.flatMap((ch) => {
      const record = table.get(ch);
      const readings = record ? (record.readings ?? [record.pinyin]) : [];
      return readings.map((py) => parsePinyin(py)?.base ?? '');
    }),
  );
  return terms.filter((t) =>
    isSound(t) ? !syllables?.has(t.replace(/[1-5]$/, '')) : !table.get(t),
  );
}

/** Why no search with a request can list a name; `ch` is the character concerned. */
export type Bar =
  | { why: 'length' | 'repeat' | 'nameSex' | 'wish' }
  | { why: 'data' | 'surname' | 'set' | 'luck' | 'sex' | 'taboo'; ch: string }
  | { why: 'avoid'; ch: string; term: string };

const STANDARD_SET: ReadonlySet<string> = new Set(STANDARD);

/**
 * The filters on a character of a given name, as the search applies them: null when it passes. A
 * preferred character (not a sound) passes all of them but the surname's.
 */
function charFilter(table: CharTable, req: SuggestRequest): (ch: string) => Bar | null {
  const { selection, options } = req;
  const tabooOn = selection.enabled.includes('taboo') && selection.params.taboo?.builtin !== false;
  const surname = new Set(Array.from(req.surname));
  const list = { avoid: req.avoid, keep: preferredTerms(options) };
  const otherSex = options.gender === 'boy' ? GIRLS : options.gender === 'girl' ? BOYS : null;
  return (ch) => {
    if (surname.has(ch)) return { why: 'surname', ch };
    const record = table.get(ch);
    if (list.keep.includes(ch) && record) return null;
    if (!record || !STANDARD_SET.has(ch)) return { why: 'data', ch };
    if (!inDataset(table, ch, options)) return { why: 'set', ch };
    if (!passesLuck(ch, options.luck)) return { why: 'luck', ch };
    if (otherSex?.has(ch)) return { why: 'sex', ch };
    if (tabooOn && ch in BUILTIN_TABOO) return { why: 'taboo', ch };
    if (!parsePinyin(record.pinyin) || record.kangxi <= 0) return { why: 'data', ch };
    const term = avoidedBy(list, ch, record.readings ?? [record.pinyin]);
    return term === undefined ? null : { why: 'avoid', ch, term };
  };
}

/** Bit i is set when the character, read the usual way, grants the i-th wish. */
const wishBits = (wishes: readonly string[], ch: string, reading: string): number =>
  wishes.reduce((bits, w, i) => bits | (termMet([w], ch, [reading]) ? 1 << i : 0), 0);

/**
 * The characters a search combines: best first within each tone, interleaved so that every
 * tone is present. `all` is for replacing one character of a name: every candidate the options
 * allow, in no order and without the chart steering the choice (the score ranks them), no size limit.
 */
export function buildPool(table: CharTable, req: SuggestRequest, all = false): string[] {
  const { selection, options } = req;
  const fit = fitParamsFor(selection);
  // Steering decides who makes a cap. Without one there is nothing to decide: the score ranks every name.
  const limit = all ? Number.POSITIVE_INFINITY : (options.poolSize ?? Number.POSITIVE_INFINITY);
  const capped = Number.isFinite(limit);
  const scheme = (fit.scheme ?? 'auto') as ElementScheme;
  const steer = capped ? steeringOf(req, fit) : UNSTEERED;
  const favorable = steer.favorable;
  const bar = charFilter(table, req);
  const preferred = preferredTerms(options).filter((t) => !isSound(t));

  const ranked: Ranked[] = [];
  for (const ch of STANDARD) {
    // a preferred character that the filters would drop is added at the end
    const record = bar(ch) ? null : table.get(ch);
    const syllable = record ? parsePinyin(record.pinyin) : null;
    if (!record || !syllable) continue;
    let points = NEUTRAL;
    let primary: number | null = null;
    if (favorable.size > 0) {
      const info = table.element(ch, scheme, record.pinyin);
      primary = info.element;
      if (info.element !== null) points = steer.points(info.elements ?? [info.element]);
    }
    if (steer.excludes(points)) continue;
    const backing = support(table, ch, favorable);
    ranked.push({
      ch,
      tone: syllable.tone,
      primary,
      points,
      level: table.commonLevel(ch) || 3, // GB 2312 level 1, level 2, or neither
      strokes: record.kangxi,
      support: backing,
    });
  }
  const better = (a: Ranked, b: Ranked): number =>
    b.points - a.points ||
    b.support - a.support ||
    a.level - b.level ||
    nameRank(a.ch) - nameRank(b.ch) ||
    Math.abs(a.strokes - TYPICAL_STROKES) - Math.abs(b.strokes - TYPICAL_STROKES) ||
    (a.ch.codePointAt(0) ?? 0) - (b.ch.codePointAt(0) ?? 0);
  ranked.sort(better);

  const quota = Math.ceil(Math.min(limit, ranked.length) / TONES.length);
  const picked = new Set<string>();
  const out: string[] = [];
  const take = (r: Ranked | undefined): void => {
    if (r && !picked.has(r.ch) && out.length < limit) {
      picked.add(r.ch);
      out.push(r.ch);
    }
  };
  // `coverage`: every wanted element gets its turn (the heaviest first), so that 火 characters, which may
  // be many more, cannot crowd out the 土 ones a 火土 name needs. Tones are interleaved inside an element.
  if (steer.wanted.length > 1) {
    const lists = steer.wanted.map((e) => {
      const own = ranked.filter((r) => r.primary === e && steer.points([e]) > 0);
      const byTone = TONES.map((tone) => own.filter((r) => r.tone === tone));
      const length = Math.max(...byTone.map((g) => g.length));
      const list: Ranked[] = [];
      for (let i = 0; i < length; i++) for (const g of byTone) if (g[i]) list.push(g[i] as Ranked);
      return list;
    });
    const longest = Math.max(...lists.map((l) => l.length));
    for (let i = 0; i < longest; i++) for (const list of lists) take(list[i]);
  }
  const groups = TONES.map((tone) => ranked.filter((r) => r.tone === tone));
  for (let i = 0; i < quota; i++) for (const g of groups) take(g[i]);
  for (const r of ranked) take(r); // top up when a tone has fewer than its quota
  if (!all) {
    // A character the user prefers is searched whatever its element or rank: the score says how well it fits.
    for (const ch of preferred) if (!out.includes(ch) && !bar(ch)) out.push(ch);
  }
  return out;
}

/** The best names that share no character; repeats fill the list only when it would run short. */
function distinct(sorted: Iterable<Candidate>, count: number): Candidate[] {
  const used = new Set<string>();
  const picked: Candidate[] = [];
  const repeats: Candidate[] = [];
  if (count <= 0) return picked;
  for (const candidate of sorted) {
    const chars = Array.from(candidate.given);
    if (chars.some((ch) => used.has(ch))) {
      if (repeats.length < count) repeats.push(candidate);
      continue;
    }
    picked.push(candidate);
    if (picked.length === count) break;
    for (const ch of chars) used.add(ch);
  }
  return picked.concat(repeats.slice(0, count - picked.length));
}

type Family = ReturnType<typeof applyReadings>;
type Rec = { ch: string; record: ReturnType<CharTable['get']> };

/** The surname as characters with their readings, or null when the search cannot use it. */
function familyOf(table: CharTable, req: SuggestRequest): Family | null {
  const surname = Array.from(req.surname);
  const family = applyReadings(surnameChars(req.surname, table), req.readings ?? {});
  return surname.length < 1 || surname.length > 2 || family.some((c) => !c.record) ? null : family;
}

/** The names of these levels in order, without the ones in `skip`. */
function* namesOf(
  space: NameSpace,
  levels: readonly Level[],
  skip: ReadonlySet<string>,
): Generator<Candidate> {
  for (const level of levels) {
    for (const name of space.walk(level)) if (!skip.has(name.given)) yield name;
  }
}

/** How many of these names each level holds. */
function perLevel(names: Iterable<Candidate | null>): Map<number, number> {
  const out = new Map<number, number>();
  for (const name of names) {
    if (name) out.set(cell(name.total), (out.get(cell(name.total)) ?? 0) + 1);
  }
  return out;
}

/** Ranks every given name of the search and returns the best `count`. */
export function suggestNames(
  table: CharTable,
  request: SuggestRequest,
  names?: WholeNames,
): SuggestResult {
  const req = prepared(request);
  const family = familyOf(table, req);
  if (!family) {
    return {
      candidates: [],
      pool: 0,
      evaluated: 0,
      top: null,
      ties: 0,
      evidence: names !== undefined,
      left: 0,
      hidden: 0,
    };
  }
  const { pool, space, order, unmet } = scanOf(table, req, family, names);
  const skip = new Set(req.skip);
  const folded = new Set(req.skipLevels?.map(cell));
  const skipped = perLevel(Array.from(skip, space.get));
  /** The names of a level that are still to be shown. */
  const open = (level: Level): number =>
    folded.has(level.cell) ? 0 : level.count - (skipped.get(level.cell) ?? 0);
  const levels = space.levels.filter((level) => open(level) > 0);
  const [best] = levels;
  const picked = distinct(namesOf(space, levels, skip), req.options.count).sort(order);
  // Names with the same score that the page does not show, for the badge of a score; and the names that score
  // as much as the page's last one and are not on it (they share a character with a listed name).
  const onPage = perLevel(picked);
  const behind = (level: Level): number => open(level) - (onPage.get(level.cell) ?? 0);
  const lowest = Math.min(...picked.map((c) => cell(c.total)));
  const byCell = new Map(levels.map((level) => [level.cell, level]));
  const candidates = picked.map((c) => {
    const level = byCell.get(cell(c.total));
    const same = level ? behind(level) : 0;
    return same > 0 ? { ...c, same } : c;
  });
  return {
    candidates,
    pool,
    evaluated: space.size,
    top: best?.total ?? null,
    ties: best ? open(best) : 0,
    evidence: names !== undefined,
    left: levels.reduce((n, level) => n + open(level), 0) - picked.length,
    hidden: levels
      .filter((level) => level.cell >= lowest)
      .reduce((n, level) => n + behind(level), 0),
    ...(unmet.length > 0 && { unmet }),
  };
}

/** Everything a search computes that the pages of one search share. */
interface Scan {
  pool: number;
  space: NameSpace;
  order: (x: Candidate, y: Candidate) => number;
  unmet: string[];
}

/** The last scan: the next page of the same search only picks again, it does not score anew. */
let lastScan: { table: CharTable; names: WholeNames | undefined; key: string; scan: Scan } | null =
  null;

/** What decides the scores: the request without the page (`skip`) and the page size (`count`). */
function scanKey(req: SuggestRequest): string {
  const { skip: _skip, skipLevels: _levels, ...rest } = req;
  const { count: _count, ...options } = rest.options;
  return JSON.stringify({ ...rest, options });
}

function scanOf(
  table: CharTable,
  req: Prepared,
  family: Family,
  names: WholeNames | undefined,
): Scan {
  const key = scanKey(req);
  if (lastScan && lastScan.table === table && lastScan.names === names && lastScan.key === key) {
    return lastScan.scan;
  }
  lastScan = null; // free the old one before building the new
  const scan = scanAll(table, req, family, names);
  lastScan = { table, names, key, scan };
  return scan;
}

interface Scored {
  given: string;
  /** Null when no module could score the name. */
  total: number | null;
  use?: NameUse;
  modules: Record<string, number | null>;
}

/** One given name as the modules see it. */
function contextOf(table: CharTable, req: Prepared, family: Family, given: Rec[]): NameContext {
  return {
    name: { surname: req.surname, given: given.map((g) => g.ch).join('') },
    chars: [
      ...family,
      ...given.map((g) => ({ ch: g.ch, role: 'given' as const, record: g.record })),
    ],
    table,
    chart: req.chart,
    avoid: req.avoid,
    keep: req.keep,
  };
}

/** One given name scored; null when the whole-name table says it is the other sex's. */
function scoreGiven(
  table: CharTable,
  req: Prepared,
  family: Family,
  names: WholeNames | undefined,
  given: Rec[],
): Scored | null {
  const name = given.map((g) => g.ch).join('');
  const use = names?.get(name);
  if (use && isOtherSexsName(use, req.options.gender)) {
    return null; // the name, not only its characters, is the other sex's
  }
  const report = scoreName(contextOf(table, req, family, given), req.selection);
  return {
    given: name,
    total: report.total,
    ...(use && { use }),
    modules: Object.fromEntries(report.modules.map((m) => [m.id, m.score])),
  };
}

/** The order of two names: score, then names that exist, the chosen sex's, common characters, the chart's backing. */
function makeOrder(
  table: CharTable,
  req: SuggestRequest,
  pool: readonly string[],
): (x: Candidate, y: Candidate) => number {
  const favorable = steeringOf(req, fitParamsFor(req.selection)).favorable;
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
  return (x, y) =>
    cell(y.total) - cell(x.total) ||
    (y.use ? 1 : 0) - (x.use ? 1 : 0) ||
    lean(y) - lean(x) ||
    usage(x.given) - usage(y.given) ||
    backed(y.given) - backed(x.given) ||
    (x.given < y.given ? -1 : x.given > y.given ? 1 : 0);
}

function scanAll(
  table: CharTable,
  req: Prepared,
  family: Family,
  names: WholeNames | undefined,
): Scan {
  const pool = buildPool(table, req);
  const order = makeOrder(table, req, pool);
  const traits = traitsFor(
    { table, avoid: req.avoid, keep: req.keep, chars: family },
    req.chart !== null,
    req.selection,
  );
  const report = scorer(req.selection);
  const records = new Map(pool.map((ch) => [ch, { ch, record: table.get(ch) }]));
  const recordOf = (ch: string): Rec => records.get(ch) as Rec;
  const wishes = preferredTerms(req.options);
  const wishesOf = (ch: string): number => wishBits(wishes, ch, recordOf(ch).record?.pinyin ?? '');
  const granted = pool.reduce((bits, ch) => bits | wishesOf(ch), 0);
  const space = createSpace({
    chars: pool,
    length: req.options.givenLength,
    wishesOf,
    wanted: (1 << wishes.length) - 1,
    wantAll: req.options.preferAll,
    traits: (ch) => traits({ ...recordOf(ch), role: 'given' }),
    score: (given) => report(contextOf(table, req, family, Array.from(given, recordOf))).total,
    use: (given) => names?.get(given),
    rejects: (use) => isOtherSexsName(use, req.options.gender),
    recorded: names ? pool.filter((ch) => NAME_RANK.has(ch)) : [],
    order,
  });
  const unmet = wishes.filter((_, i) => !(granted & (1 << i)));
  return { pool: pool.length, space, order, unmet };
}

// --- more of the same search -----------------------------------------------------------------------

/** What to list from a search: the names with a character, or with one score; best first, repeats allowed. */
export interface MoreQuery {
  /** Names that contain this character. */
  contains?: string;
  /** Names with exactly this score. */
  total?: number;
  /** Names already on screen. */
  skip: readonly string[];
  count: number;
}

export interface MoreResult {
  candidates: Candidate[];
  /** Matching names not in `candidates` and not skipped. */
  left: number;
}

/** The total a name has under `request`, by the usual readings and whatever the filters say. */
export function totalOf(table: CharTable, request: SuggestRequest, given: string): number | null {
  const req = prepared(request);
  const family = familyOf(table, req);
  if (!family) return null;
  const chars = Array.from(given, (ch) => ({ ch, record: table.get(ch) }));
  return scoreGiven(table, req, family, undefined, chars)?.total ?? null;
}

/**
 * What the search of `request` makes of one given name, without running it: everything that bars the
 * name, or the total it has there (by the usual readings, which may differ from the typed name's).
 * Null when the surname cannot be searched.
 */
export function listingOf(
  table: CharTable,
  request: SuggestRequest,
  given: string,
  names?: WholeNames,
): { bars: Bar[]; total: number | null } | null {
  const req = prepared(request);
  const family = familyOf(table, req);
  if (!family) return null;
  const chars = Array.from(given.normalize('NFC'));
  const { givenLength, preferAll, gender } = req.options;
  const bars: Bar[] = [];
  if (chars.length !== givenLength) bars.push({ why: 'length' });
  if (chars.length > 1 && new Set(chars).size < chars.length) bars.push({ why: 'repeat' });
  const bar = charFilter(table, req);
  for (const ch of new Set(chars)) {
    const found = bar(ch);
    if (found) bars.push(found);
  }
  const use = names?.get(chars.join(''));
  if (use && isOtherSexsName(use, gender)) bars.push({ why: 'nameSex' });
  const wishes = preferredTerms(req.options);
  const granted = chars.reduce(
    (bits, ch) => bits | wishBits(wishes, ch, table.get(ch)?.pinyin ?? ''),
    0,
  );
  const wanted = (1 << wishes.length) - 1;
  if (wanted !== 0 && (preferAll ? granted !== wanted : granted === 0)) bars.push({ why: 'wish' });
  if (bars.length > 0) return { bars, total: null };
  const recs = chars.map((ch) => ({ ch, record: table.get(ch) }));
  return { bars, total: scoreGiven(table, req, family, names, recs)?.total ?? null };
}

/** A view of the search's names: it reads the scan the page of names came from, so it costs no scoring. */
export function suggestMore(
  table: CharTable,
  request: SuggestRequest,
  query: MoreQuery,
  names?: WholeNames,
): MoreResult {
  const req = prepared(request);
  const family = familyOf(table, req);
  if (!family) return { candidates: [], left: 0 };
  const { space } = scanOf(table, req, family, names);
  const skip = new Set(query.skip);
  const at = query.total === undefined ? null : cell(query.total);
  const count = Math.max(0, query.count);
  if (query.contains !== undefined) {
    const rest = space
      .containing(query.contains)
      .filter((c) => !skip.has(c.given) && (at === null || cell(c.total) === at));
    const candidates = rest.slice(0, count);
    return { candidates, left: rest.length - candidates.length };
  }
  const levels = space.levels.filter((level) => at === null || level.cell === at);
  const skipped = perLevel(Array.from(skip, space.get));
  const matching = levels.reduce((n, l) => n + l.count - (skipped.get(l.cell) ?? 0), 0);
  const candidates: Candidate[] = [];
  for (const name of namesOf(space, levels, skip)) {
    if (candidates.length >= count) break;
    candidates.push(name);
  }
  return { candidates, left: matching - candidates.length };
}

// --- replacing one character -----------------------------------------------------------------------

export interface AltQuery {
  /** The name whose character is replaced, and which one (0-based). */
  given: string;
  index: number;
  /** Alternatives already on screen (given names). */
  skip: readonly string[];
  count: number;
}

export interface Alternative {
  /** The character that takes the place. */
  ch: string;
  given: string;
  total: number;
  /** Against the name as it is (null when that name has no score). */
  delta: number | null;
  /** The score of each module for this name. */
  modules: Record<string, number | null>;
  use?: NameUse;
}

export interface AltResult {
  /** The score of the name as it is. */
  current: number | null;
  candidates: Alternative[];
  left: number;
}

/**
 * The characters that could replace one character of a name, best name first. The other characters stay; every
 * character the options allow is tried (the chart does not narrow the choice: the score ranks them).
 */
export function suggestAlternatives(
  table: CharTable,
  request: SuggestRequest,
  query: AltQuery,
  names?: WholeNames,
): AltResult {
  const req = prepared(request);
  const family = familyOf(table, req);
  const given = Array.from(query.given.normalize('NFC'));
  if (!family || query.index < 0 || query.index >= given.length) {
    return { current: null, candidates: [], left: 0 };
  }
  const record = (ch: string): Rec => ({ ch, record: table.get(ch) });
  const here = given.map(record);
  const current = here.every((r) => r.record)
    ? (scoreGiven(table, req, family, names, here)?.total ?? null)
    : null;
  const pool = buildPool(table, req, true);
  const keep = new Set(given.filter((_, i) => i !== query.index));
  const skip = new Set(query.skip);
  const order = makeOrder(table, req, pool);
  const found: (Candidate & { ch: string; modules: Scored['modules'] })[] = [];
  for (const ch of pool) {
    if (ch === given[query.index] || keep.has(ch)) continue;
    const next = given.map((g, i) => (i === query.index ? record(ch) : record(g)));
    const r = scoreGiven(table, req, family, names, next);
    if (!r || r.total === null || skip.has(r.given)) continue;
    found.push({
      given: r.given,
      total: r.total,
      ch,
      modules: r.modules,
      ...(r.use && { use: r.use }),
    });
  }
  found.sort(order);
  const candidates = found.slice(0, Math.max(0, query.count)).map((c) => ({
    ch: c.ch,
    given: c.given,
    total: c.total,
    delta: current === null ? null : c.total - current,
    modules: c.modules,
    ...(c.use && { use: c.use }),
  }));
  return { current, candidates, left: found.length - candidates.length };
}
