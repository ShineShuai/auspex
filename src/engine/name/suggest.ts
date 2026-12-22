/**
 * Name suggestions. A full search over the table (about 20,000 characters, hundreds of millions of
 * pairs) is out of the question, so the candidates come from a small pool: characters of the national
 * standard list (data/chars-standard.json, 8,105; by default the commonest of them), by default only those
 * that given names use (data/chars-names.json), that fit the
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
import standard from '../../../data/chars-standard.json';
import taboo from '../../../data/chars-taboo.json';
import { resolveParams } from '../modules/registry';
import { nameRegistry, scoreName } from './all';
import type { CharTable, ElementScheme } from './chars';
import type { NameChart } from './chart';
import { fitWeights, wantedElements } from './fit';
import { type LuckFilter, type LuckStats, luckStats, passesLuck } from './luck';
import { type ElementFitParams, fitParamsOf, usefulPoints } from './modules/elementFit';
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
  /**
   * Only the commonest characters: GB 2312 level 1 (3,755) and the characters that given names use (the 1,000 of
   * data/chars-names.json); false offers every character of the 通用规范汉字表, the 8,105 standard characters.
   */
  commonOnly: boolean;
  /** Only characters that given names use: element fit alone also offers 剖, 凄 and their like. */
  nameCharsOnly: boolean;
  /** Filters the candidates by the 吉凶 of their meaning (./luck.ts). */
  luck: LuckFilter;
  /** Leaves out the characters that at least 80% of their bearers of the other sex carry; `any` leaves out none. */
  gender: Gender;
  /** Characters the user prefers (up to six): a name must contain one of them, or all of them with `preferAll`. */
  prefer: string;
  /** With `prefer`: a name must contain every preferred character, not only one. */
  preferAll: boolean;
  /**
   * Each name once: the names that fold under "+n same score" on a page (the others with a listed name's score)
   * do not come back on the pages after it; they stay one click away. Off: they come back, a reminder.
   */
  uniqueNames: boolean;
}

export type Gender = 'any' | 'boy' | 'girl';

export const DEFAULT_SUGGEST: SuggestOptions = {
  givenLength: 2,
  count: 10,
  poolSize: 200,
  commonOnly: true,
  nameCharsOnly: true,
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
  /** Scored names that neither this page nor `skip` shows: a next page has something to show while this is above zero. */
  left: number;
  /** Names that this page does not show although they score at least as much as its last name: they share a character with a listed one. */
  hidden: number;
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
/** Scores that differ by less than this are the same score: sums in a different order differ by rounding. */
const SAME_SCORE = 1e-9;
/** A score on a grid of SAME_SCORE: comparing grid cells is a transitive order, comparing distances is not. */
const cell = (x: number): number => Math.round(x / SAME_SCORE);

/** The characters that "names use": the first of `data/chars-names.json`, the most used in the latest birth cohort. */
const COMMON = nameChars.meta.common;
/** The 8,105 characters of the 通用规范汉字表 (2013): every candidate is one of them. */
const STANDARD: readonly string[] = Array.from(standard.c);
const NAME_RANK = new Map(Array.from(nameChars.c).map((ch, i) => [ch, i]));
/** 0 = the character given names use most; characters they do not use share the last place. */
const nameRank = (ch: string): number => NAME_RANK.get(ch) ?? NAME_RANK.size;

type DatasetOptions = Pick<SuggestOptions, 'commonOnly' | 'nameCharsOnly'>;

/** Is a standard character in the chosen set of candidates? */
function inDataset(table: CharTable, ch: string, options: DatasetOptions): boolean {
  // The commonest: GB 2312 level 1 and the characters given names use (梓 睿 昊 are not in level 1)
  if (options.commonOnly && table.commonLevel(ch) !== 1 && !NAME_RANK.has(ch)) return false;
  return !options.nameCharsOnly || nameRank(ch) < COMMON;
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

/** The candidate characters, best first within each tone, interleaved so that every tone is present. */
/** The characters the user prefers: Han characters, once each, at most six. */
export function preferredChars(options: Pick<SuggestOptions, 'prefer'>): string[] {
  const han = /^\p{Script=Han}$/u;
  return Array.from(
    new Set(Array.from((options.prefer ?? '').normalize('NFC')).filter((c) => han.test(c))),
  ).slice(0, 6);
}

/**
 * The characters a search combines. `all` is for replacing one character of a name: every candidate the options
 * allow, in no order and without the chart steering the choice (the score ranks them), no size limit.
 */
export function buildPool(table: CharTable, req: SuggestRequest, all = false): string[] {
  const { selection, options } = req;
  const fit = fitParamsFor(selection);
  const scheme = (fit.scheme ?? 'auto') as ElementScheme;
  const tabooOn = selection.enabled.includes('taboo') && selection.params.taboo?.builtin !== false;
  const steer = all ? UNSTEERED : steeringOf(req, fit);
  const favorable = steer.favorable;
  const excluded = new Set([...Array.from(req.surname), ...req.avoid]);
  const limit = all ? Number.POSITIVE_INFINITY : options.poolSize;

  const ranked: Ranked[] = [];
  for (const ch of STANDARD) {
    if (!inDataset(table, ch, options) || !passesLuck(ch, options.luck)) continue;
    if (excluded.has(ch) || (tabooOn && ch in BUILTIN_TABOO)) continue;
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
    for (const ch of preferredChars(options)) {
      if (!out.includes(ch) && !excluded.has(ch) && table.get(ch)) out.push(ch);
    }
  }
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

type Family = ReturnType<typeof applyReadings>;
type Rec = { ch: string; record: ReturnType<CharTable['get']> };

/** The surname as characters with their readings, or null when the search cannot use it. */
function familyOf(table: CharTable, req: SuggestRequest): Family | null {
  const surname = Array.from(req.surname);
  const family = applyReadings(surnameChars(req.surname, table), req.readings ?? {});
  return surname.length < 1 || surname.length > 2 || family.some((c) => !c.record) ? null : family;
}

/** Scores every one- or two-character given name from the pool and returns the best `count`. */
export function suggestNames(
  table: CharTable,
  request: SuggestRequest,
  names?: WholeNames,
): SuggestResult {
  const req = { ...request, surname: request.surname.normalize('NFC') };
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
  const scan = scanOf(table, req, family, names);
  const skip = req.skip?.length ? new Set(req.skip) : null;
  const folded = req.skipLevels?.length ? new Set(req.skipLevels.map(cell)) : null;
  const rest =
    skip || folded
      ? scan.sorted.filter((c) => !skip?.has(c.given) && !folded?.has(cell(c.total)))
      : scan.sorted;
  const top = rest[0]?.total ?? null;
  const ties = top === null ? 0 : rest.filter((c) => cell(c.total) === cell(top)).length;
  const picked = distinct(rest, Math.max(0, req.options.count)).sort(scan.order);
  // Names with the same score that the page does not show, for the badge of a score; and the names that score
  // as much as the page's last one and are not on it (they share a character with a listed name).
  const onPage = new Set(picked.map((c) => c.given));
  const lowest = picked.length > 0 ? Math.min(...picked.map((c) => cell(c.total))) : null;
  const levels = new Map<number, number>();
  let hidden = 0;
  for (const c of rest) {
    const level = cell(c.total);
    if (onPage.has(c.given)) continue;
    levels.set(level, (levels.get(level) ?? 0) + 1);
    if (lowest !== null && level >= lowest) hidden++;
  }
  const candidates = picked.map((c) => {
    const same = levels.get(cell(c.total)) ?? 0;
    return same > 0 ? { ...c, same } : c;
  });
  return {
    candidates,
    pool: scan.pool,
    evaluated: scan.evaluated,
    top,
    ties,
    evidence: names !== undefined,
    left: rest.length - picked.length,
    hidden,
  };
}

/** Everything a search computes that the pages of one search share: the scored names, best first. */
interface Scan {
  pool: number;
  evaluated: number;
  sorted: Candidate[];
  order: (x: Candidate, y: Candidate) => number;
}

/** The last scan: the next page of the same search only filters and picks again, it does not score 40,000 names again. */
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
  req: SuggestRequest,
  family: Family,
  names: WholeNames | undefined,
): Scan {
  const key = scanKey(req);
  if (lastScan && lastScan.table === table && lastScan.names === names && lastScan.key === key) {
    return lastScan.scan;
  }
  const scan = scoreAll(table, req, family, names);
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

/** One given name scored; null when the whole-name table says it is the other sex's. */
function scoreGiven(
  table: CharTable,
  req: SuggestRequest,
  family: Family,
  names: WholeNames | undefined,
  given: Rec[],
): Scored | null {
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
  if (use && isOtherSexsName(use, req.options.gender)) {
    return null; // the name, not only its characters, is the other sex's
  }
  const report = scoreName(ctx, req.selection);
  return {
    given: ctx.name.given,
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

function scoreAll(
  table: CharTable,
  req: SuggestRequest,
  family: Family,
  names: WholeNames | undefined,
): Scan {
  const pool = buildPool(table, req);
  const records = pool.map((ch) => ({ ch, record: table.get(ch) }));
  let scored: Candidate[] = [];
  let evaluated = 0;
  const score = (given: Rec[]): void => {
    const r = scoreGiven(table, req, family, names, given);
    if (!r) return;
    evaluated++;
    if (r.total !== null) {
      scored.push(
        r.use
          ? { given: r.given, total: r.total, use: r.use }
          : { given: r.given, total: r.total },
      );
    }
  };
  if (req.options.givenLength === 1) {
    for (const a of records) score([a]);
  } else {
    for (const a of records) for (const b of records) if (a.ch !== b.ch) score([a, b]);
  }
  // Preferred characters: a name holds one of them (or all of them).
  const prefer = preferredChars(req.options);
  if (prefer.length > 0) {
    const holds = (given: string): boolean =>
      req.options.preferAll
        ? prefer.every((ch) => given.includes(ch))
        : prefer.some((ch) => given.includes(ch));
    scored = scored.filter((c) => holds(c.given));
  }
  const order = makeOrder(table, req, pool);
  scored.sort(order);
  return { pool: pool.length, evaluated, sorted: scored, order };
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

/** A view of the search's scored names: it reads the scan the page of names came from, so it costs no scoring. */
export function suggestMore(
  table: CharTable,
  request: SuggestRequest,
  query: MoreQuery,
  names?: WholeNames,
): MoreResult {
  const req = { ...request, surname: request.surname.normalize('NFC') };
  const family = familyOf(table, req);
  if (!family) return { candidates: [], left: 0 };
  const scan = scanOf(table, req, family, names);
  const skip = new Set(query.skip);
  const level = query.total === undefined ? null : cell(query.total);
  const rest = scan.sorted.filter(
    (c) =>
      !skip.has(c.given) &&
      (query.contains === undefined || c.given.includes(query.contains)) &&
      (level === null || cell(c.total) === level),
  );
  const candidates = rest.slice(0, Math.max(0, query.count));
  return { candidates, left: rest.length - candidates.length };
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
  const req = { ...request, surname: request.surname.normalize('NFC') };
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
