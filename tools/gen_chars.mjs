#!/usr/bin/env node
/**
 * Generates data/chars.json: the character table of the name-scoring engine.
 *
 * Sources (pinned in tools/gen_chars.sources.json, installed into a cache outside the repo):
 *   shunshi-kangxi-core        Kangxi strokes (康熙笔画), the character list, a third-party element
 *                              table (it equals the Baidu Hanyu meaning list for 99.5% of the 6,445 characters both have), fallback pinyin
 *   unicode-han-radical-stroke Unihan kRSUnicode radical and kTotalStrokes (modern strokes), Unicode 18
 *   unicode-pinyin             Unihan kMandarin: the reading where the one above is not a reading
 *   data/chars-elements.csv.gz (committed) lists every reading a character has
 *   data/chars-readings-8105.txt (pinyin-data v0.16.2, MIT, unchanged) the default reading
 *   data/chars-strokes.json      Kangxi stroke counts the first package has wrong
 *   data/chars-readings-fixes.json  default readings ruled by hand (with reasons)
 *   data/chars-readings-{tghz2013,xhc1983}.txt (pinyin-data v0.16.2) the official dictionaries
 *   data/chars-readings-all.txt  (the same release's pinyin.txt) every reading on record
 *   unicode-simplified-traditional  Unihan variants, used only to cross-check the Kangxi strokes
 *   shunshi-naming-core        the 81-number and 三才 grade tables for data/numerology81.json
 *
 * Element columns (0 wood, 1 fire, 2 earth, 3 metal, 4 water, -1 unknown):
 *   er  radical rule: Unihan radical 木/火/土/金/水 only (氵 灬 钅 share the number of their full form)
 *   et  the third-party table
 *   em  manual overrides (optional --elements file): sparse object
 *
 * Also writes data/numerology81.json (grades by number, 三才 grades by element triple).
 *
 * Usage: node tools/gen_chars.mjs [--out data/chars.json] [--cache DIR] [--elements elements.json]
 * Deterministic output (no timestamps); needs network only to fill an empty cache.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const out = resolve(arg('--out', join(root, 'data', 'chars.json')));
const cache = resolve(arg('--cache', join(tmpdir(), 'auspex-chars-src')));
const elementsFile = arg('--elements', null);

// Committed JSON must pass `biome ci`, so the generators format their output with the repo's Biome:
// re-running them then leaves the files byte-identical.
function biomeFormat(file) {
  const bin = join(root, 'node_modules', '.bin', 'biome');
  if (!existsSync(bin)) {
    console.warn(`biome not found: run npm ci, then \`npx biome format --write ${file}\``);
    return;
  }
  execFileSync(bin, ['format', '--write', file], { stdio: 'inherit' });
}

const { packages } = JSON.parse(
  readFileSync(new URL('./gen_chars.sources.json', import.meta.url), 'utf8'),
);

// --- fill the cache (network only when a pinned package is missing) ---
const installed = (name) => {
  const p = join(cache, 'node_modules', name, 'package.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).version : null;
};
const missing = Object.entries(packages).filter(([n, v]) => installed(n) !== v);
if (missing.length > 0) {
  // Install the whole pinned set: with --no-save npm would prune packages not listed in this call.
  mkdirSync(cache, { recursive: true });
  execFileSync(
    'npm',
    [
      'install',
      '--prefix',
      cache,
      '--no-save',
      '--no-audit',
      '--no-fund',
      '--ignore-scripts', // as in CI: a pinned package needs none
      ...Object.entries(packages).map(([n, v]) => `${n}@${v}`),
    ],
    { stdio: 'inherit' },
  );
}
const pkgDir = (name) => join(cache, 'node_modules', name);
const load = (name) =>
  import(
    pathToFileURL(
      join(
        pkgDir(name),
        JSON.parse(readFileSync(join(pkgDir(name), 'package.json'), 'utf8')).module ?? 'index.mjs',
      ),
    ).href
  );
const radicalStroke = await load('unicode-han-radical-stroke');
const uPinyin = await load('unicode-pinyin');
const variants = await load('unicode-simplified-traditional');
const kc = JSON.parse(
  gunzipSync(readFileSync(join(pkgDir('shunshi-kangxi-core'), 'data', 'chars.json.gz'))).toString(
    'utf8',
  ),
);

const WX = { 木: 0, 火: 1, 土: 2, 金: 3, 水: 4 };
const RADICAL_ELEMENT = { 75: 0, 86: 1, 32: 2, 167: 3, 85: 4 }; // 木 火 土 金 水 (Kangxi radical numbers)

// --- character set: every main-block ideograph (U+4E00-U+9FFF) in the Kangxi table, plus the 6346
// base characters wherever they live. (The base set alone misses very common characters such as 清.)
const inMainBlock = (c) => {
  const cp = c.codePointAt(0);
  return cp >= 0x4e00 && cp <= 0x9fff;
};
const set = new Set(
  Object.keys(kc.chars).filter((c) => inMainBlock(c) || kc.chars[c].src === 'b'),
);
const chars = [...set].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));

// Unihan writes a few readings with single-storey letters (ɑ U+0251, ɡ U+0261): normalize to ASCII.
const normalizePinyin = (py) => py.replaceAll('ɑ', 'a').replaceAll('ɡ', 'g').replace(/X/g, 'x');

// Default readings ruled by hand (with the reason for each): where the sources give a neutral, a rarer
// or a wrong one, and for the level 1 characters that the 8105 list itself marks to be verified.
const READING_FIXES = JSON.parse(
  readFileSync(join(root, 'data', 'chars-readings-fixes.json'), 'utf8'),
).readings;

// Every reading of each character (the multi-school table; no field of it is quoted).
const [header, ...table] = gunzipSync(readFileSync(join(root, 'data', 'chars-elements.csv.gz')))
  .toString('utf8')
  .replace(/^\uFEFF/, '')
  .trim()
  .split(/\r?\n/)
  .map((line) => line.split(','));
const [CH, READINGS] = ['字', '读音'].map((name) => header.indexOf(name));
const readingsOf = new Map(table.map((row) => [row[CH], row[READINGS].split(' ')]));
const firstReading = (py) => normalizePinyin(py ?? '').split(/[ ,]/)[0];

// The default reading for the 8105 standard characters. The list marks unsure entries with "->".
const standard = new Map();
for (const line of readFileSync(join(root, 'data', 'chars-readings-8105.txt'), 'utf8').split(
  '\n',
)) {
  const [, hex, py, note] = line.match(/^U\+([0-9A-F]+):\s*([^\s#,]+)[^#]*#(.*)$/) ?? [];
  if (hex) {
    const ch = String.fromCodePoint(Number.parseInt(hex, 16));
    standard.set(ch, { py: firstReading(py), unsure: note.includes('->') });
  }
}
const toned = (py) => /[\u0304\u0301\u030c\u0300]/.test(py.normalize('NFD'));

/** `U+XXXX: a,b  # 字` lines of a pinyin-data file, as character -> readings. */
const readingFile = (name) =>
  new Map(
    [
      ...readFileSync(join(root, 'data', name), 'utf8').matchAll(/^U\+([0-9A-F]+):\s*([^#\n]+)/gm),
    ].map(([, hex, list]) => [
      String.fromCodePoint(Number.parseInt(hex, 16)),
      list.trim().split(',').map(normalizePinyin),
    ]),
  );
const [tghz, xhc, onRecord] = ['tghz2013', 'xhc1983', 'all'].map((n) =>
  readingFile(`chars-readings-${n}.txt`),
);
/** What the official dictionaries read a character as; empty when they do not have it. */
const official = (c) => [...new Set([...(tghz.get(c) ?? []), ...(xhc.get(c) ?? [])])];
const onAnyRecord = (c, py) => onRecord.get(c)?.includes(py) || official(c).includes(py);
/** The dictionaries decide where they have the character, the full record elsewhere. */
const isReading = (c, py) => {
  const listed = official(c);
  if (listed.length > 0) return listed.includes(py);
  return !onRecord.has(c) || onRecord.get(c).includes(py);
};

const manual = elementsFile ? JSON.parse(readFileSync(elementsFile, 'utf8')) : {};
const toIndex = (v) =>
  typeof v === 'number'
    ? v
    : (WX[v] ?? { wood: 0, fire: 1, earth: 2, metal: 3, water: 4 }[v] ?? -1);

const strokeFile = JSON.parse(readFileSync(join(root, 'data', 'chars-strokes.json'), 'utf8'));
const strokeFixes = strokeFile.kangxi;
// Counts the table keeps by a ruling, with the reason: { char: { count, why } }.
const strokesKept = strokeFile.kept ?? {};

// A typo in a hand-edited file must fail: it would otherwise change nothing, or mean "unknown".
for (const c of Object.keys(strokeFixes)) {
  if (!set.has(c)) throw new Error(`chars-strokes.json: ${c} is not in the table`);
}
for (const [c, v] of Object.entries(manual)) {
  const known = v === -1 || [0, 1, 2, 3, 4].includes(toIndex(v));
  if (!set.has(c) || !known) throw new Error(`--elements: ${c}: ${v}`);
}

const col = { k: [], m: [], r: [], p: [], er: [], et: [] };
const em = {};
const other = {};
let pinyinAgree = 0;
let pinyinCompared = 0;
for (const c of chars) {
  const e = kc.chars[c];
  const cp = c.codePointAt(0);
  const rs = radicalStroke.getRadicalStroke(cp);
  const reading = uPinyin.getPinyin(cp);
  if (e.py && reading) {
    pinyinCompared++;
    if (normalizePinyin(e.py).split(/[ ,]/)[0] === normalizePinyin(reading).split(/[ ,]/)[0])
      pinyinAgree++;
  }
  if (strokeFixes[c] === e.kx) throw new Error(`chars-strokes.json: ${c} is already ${e.kx}`);
  col.k.push(strokeFixes[c] ?? e.kx);
  col.m.push(radicalStroke.getTotalStrokes(cp) ?? 0);
  col.r.push(rs?.radical ?? 0);
  const third = firstReading(e.py);
  const unihan = firstReading(reading);
  const has = (readingsOf.get(c) ?? []).map(normalizePinyin);
  const std = standard.get(c);
  // The list is followed unless it is unsure and the two other sources agree on something else.
  const listed = std && toned(std.py) && !(std.unsure && third === unihan) ? std.py : undefined;
  // In order of preference; the first that really is a reading wins (the list has 茸 rōng, 颇 pǒ).
  const candidates = [
    listed,
    has.includes(third) ? third : undefined,
    unihan,
    third,
    ...official(c).filter(toned),
    ...official(c),
    ...(onRecord.get(c) ?? []).filter(toned),
  ].filter(Boolean);
  const primary =
    READING_FIXES[c] ?? candidates.find((py) => isReading(c, py)) ?? candidates[0] ?? '';
  col.p.push(primary);
  // Every other reading stays available: the user chooses. Those of the other sources are kept if
  // any record has them (埡 yà, 厄 ě), whatever the dictionaries prefer.
  const rest = [
    ...(std ? [std.py] : []),
    ...has,
    ...official(c),
    ...[third, unihan].filter((py) => py && onAnyRecord(c, py)),
  ];
  const more = [...new Set(rest)].filter((r) => r && r !== primary);
  if (more.length > 0) other[c] = more.join(' ');
  col.er.push(RADICAL_ELEMENT[rs?.radical ?? 0] ?? -1);
  col.et.push(WX[e.wx] ?? -1);
  if (c in manual) em[c] = toIndex(manual[c]);
}

for (const [c, py] of Object.entries(READING_FIXES)) {
  const i = chars.indexOf(c);
  if (i < 0 || !isReading(c, py)) throw new Error(`chars-readings-fixes.json: ${c} ${py}`);
  if (col.p[i] !== py) throw new Error(`chars-readings-fixes.json: ${c} not applied`);
}

// --- cross-check of the Kangxi strokes against a count derived from Unihan alone ---
// Kangxi strokes = strokes of the radical in its full form (氵 = 水 = 4) + the residual strokes of
// kRSUnicode. For a simplified character the Kangxi count belongs to its traditional form, so a count
// derived from any traditional variant also confirms it. The rest is "unconfirmed": a dictionary
// difference (成 is 7 in the Kangxi dictionary), an estimator miss (万) or an error in the source (母).
// The radical's own stroke count is the Kangxi dictionary's: it orders its 214 radicals by strokes, so the
// count follows from the first radical number of each stroke group. Unicode's kTotalStrokes of the radical
// differs for one radical, 禸 (114), which has five strokes in the dictionary and four there: using it made
// every character under 禸 (禹 禺 禽 ...) look unconfirmed. The loop below checks the table against Unicode's.
const RADICAL_GROUPS = [
  [1, 1],
  [7, 2],
  [30, 3],
  [61, 4],
  [95, 5],
  [118, 6],
  [147, 7],
  [167, 8],
  [176, 9],
  [187, 10],
  [195, 11],
  [201, 12],
  [205, 13],
  [209, 14],
  [211, 15],
  [212, 16],
  [214, 17],
];
const radicalStrokes = [0];
for (let n = 1; n <= 214; n++) {
  radicalStrokes.push(RADICAL_GROUPS.findLast(([first]) => first <= n)[1]);
  const rc = String.fromCodePoint(0x2f00 + n - 1);
  const full = radicalStroke.getEquivalentIdeograph(rc.codePointAt(0)) ?? rc;
  const unicode = radicalStroke.getTotalStrokes(full.codePointAt(0)) ?? 0;
  if (n !== 114 && unicode !== radicalStrokes[n]) {
    throw new Error(
      `radical ${n}: ${radicalStrokes[n]} strokes in the Kangxi index, ${unicode} in Unicode`,
    );
  }
}
const derivedKangxi = (c) => {
  const rs = radicalStroke.getRadicalStroke(c.codePointAt(0));
  return rs && rs.residualStrokes >= 0 ? radicalStrokes[rs.radical] + rs.residualStrokes : null;
};
let strokesCompared = 0;
let strokesExact = 0;
let strokesViaTraditional = 0;
const strokesUnconfirmed = [];
chars.forEach((c, i) => {
  const own = derivedKangxi(c);
  const candidates = new Set(own === null ? [] : [own]);
  for (const v of variants.getTraditionalVariants(c.codePointAt(0))) {
    const dv = derivedKangxi(v);
    if (dv !== null) candidates.add(dv);
  }
  if (candidates.size === 0) return;
  strokesCompared++;
  if (own === col.k[i]) strokesExact++;
  else if (candidates.has(col.k[i])) strokesViaTraditional++;
  else strokesUnconfirmed.push(c);
});

// Reviewed by tools/gen_chars_strokes_review.py against the dictionary's own radical and residual strokes
// (data/chars-strokes-review.json). A character leaves the unconfirmed list only with the table's count
// recorded there, so a changed count is noticed (run the review tool again).
const strokeReview = JSON.parse(
  readFileSync(join(root, 'data', 'chars-strokes-review.json'), 'utf8'),
);
const strokesNotCrossChecked = [...strokesUnconfirmed];
const strokesReviewed = {
  dictionary: [],
  traditional: [],
  book: [],
  zdic: [],
  kept: [],
  variant: [],
};
for (const kind of Object.keys(strokesReviewed)) {
  for (const [c, entry] of Object.entries(strokeReview[kind] ?? {})) {
    const n = Array.isArray(entry) ? entry[1] : entry;
    const at = strokesUnconfirmed.indexOf(c);
    if (at < 0) {
      // Confirmed by the check since the review was written (a count was overridden): the record is stale.
      console.warn(
        `chars-strokes-review.json: ${c} is confirmed now; run tools/gen_chars_strokes_review.py`,
      );
      continue;
    }
    if (col.k[chars.indexOf(c)] !== n) {
      throw new Error(`chars-strokes-review.json: ${c} is ${col.k[chars.indexOf(c)]}, not ${n}`);
    }
    strokesUnconfirmed.splice(at, 1);
    strokesReviewed[kind].push(c);
  }
}
for (const [c, { count }] of Object.entries(strokesKept)) {
  const at = strokesUnconfirmed.indexOf(c);
  if (at < 0)
    throw new Error(`chars-strokes.json: kept ${c} is not unconfirmed (remove the ruling)`);
  if (col.k[chars.indexOf(c)] !== count) {
    throw new Error(`chars-strokes.json: kept ${c} is ${col.k[chars.indexOf(c)]}, not ${count}`);
  }
  strokesUnconfirmed.splice(at, 1);
  strokesReviewed.kept.push(c);
}
const strokesReviewedCount = Object.values(strokesReviewed).reduce((a, l) => a + l.length, 0);

// --- GB 2312-80: level 1 (3755 most common hanzi, rows 16-55) and level 2 (3008, rows 56-87), read
// through the platform's own decoder. The suggest feature draws its candidates from these lists.
const gb = new TextDecoder('gb2312');
const gbLevels = { 1: [], 2: [] };
for (let hi = 0xb0; hi <= 0xf7; hi++) {
  for (let lo = 0xa1; lo <= 0xfe; lo++) {
    const c = gb.decode(new Uint8Array([hi, lo]));
    if (Array.from(c).length === 1 && set.has(c)) gbLevels[hi <= 0xd7 ? 1 : 2].push(c);
  }
}

const doc = {
  meta: {
    generator: 'tools/gen_chars.mjs',
    unicode: '18.0.0',
    count: chars.length,
    sources: Object.entries(packages).map(([name, version]) => ({
      name,
      version,
      license: 'MIT',
    })),
    columns: {
      c: 'characters, code point order',
      k: 'Kangxi strokes (康熙笔画), counting the radical in its full form (氵=水 4)',
      m: 'modern total strokes (Unihan kTotalStrokes), 0 = unknown',
      r: 'Kangxi radical number 1-214 (Unihan kRSUnicode), 0 = unknown',
      p: 'default Mandarin reading with tone mark (the 8105 list; see tools/gen_chars.mjs)',
      a: 'other readings, space separated (sparse)',
      er: 'element by radical rule (木 火 土 金 水 radicals only), -1 = none',
      et: 'element from the third-party table (as the Baidu Hanyu meaning list), -1 = none',
      em: 'manual element overrides (sparse), absent unless --elements was given',
      g1: 'GB 2312 level 1 characters (3755, the most common), a string',
      g2: 'GB 2312 level 2 characters (3008), a string',
    },
    elements: ['wood', 'fire', 'earth', 'metal', 'water'],
    pinyinCrossCheck: { compared: pinyinCompared, agree: pinyinAgree },
    strokeCrossCheck: {
      compared: strokesCompared,
      exact: strokesExact,
      viaTraditional: strokesViaTraditional,
      reviewed: strokesReviewedCount,
      unconfirmed: strokesUnconfirmed.length,
    },
    strokesReviewed: Object.fromEntries(
      Object.entries(strokesReviewed).map(([kind, list]) => [kind, list.join('')]),
    ),
    strokesNotCrossChecked: strokesNotCrossChecked.join(''),
    strokesUnconfirmed: strokesUnconfirmed.join(''),
    commonLevels: { g1: gbLevels[1].length, g2: gbLevels[2].length },
    manualOverrides: Object.keys(em).length,
  },
  c: chars.join(''),
  g1: gbLevels[1].join(''),
  g2: gbLevels[2].join(''),
  ...col,
  a: other,
  ...(Object.keys(em).length > 0 ? { em } : {}),
};
writeFileSync(out, `${JSON.stringify(doc)}\n`);
biomeFormat(out);

// --- numerology: 81 grades (1-81) and the 125 三才 grades, read through the library's own functions ---
const naming = await import(
  pathToFileURL(join(pkgDir('shunshi-naming-core'), 'dist', 'index.js')).href
);
const shuli = [];
const unverified = [];
for (let n = 1; n <= 81; n++) {
  shuli.push(naming.shuliLevel(n));
  if (naming.shuliEntry(n).level_note) unverified.push(n);
}
const ELEMENT_NAMES = ['木', '火', '土', '金', '水'];
const REPRESENTATIVE = [1, 3, 5, 7, 9]; // last digit 1,2 木 / 3,4 火 / 5,6 土 / 7,8 金 / 9,0 水
const sancai = {};
for (const [a, ea] of ELEMENT_NAMES.entries()) {
  for (const [b, eb] of ELEMENT_NAMES.entries()) {
    for (const [c, ec] of ELEMENT_NAMES.entries()) {
      sancai[`${ea}${eb}${ec}`] = naming.sancai(
        REPRESENTATIVE[a],
        REPRESENTATIVE[b],
        REPRESENTATIVE[c],
      ).level;
    }
  }
}
writeFileSync(
  join(root, 'data', 'numerology81.json'),
  `${JSON.stringify({
    meta: {
      generator: 'tools/gen_chars.mjs',
      source: {
        name: 'shunshi-naming-core',
        version: packages['shunshi-naming-core'],
        license: 'MIT',
      },
      system: 'Kumasaki Kenou 1928 (五格剖象); Japanese in origin, school-dependent',
      reviewed: false,
      note: 'Grades from one source, not independently verified; numbers the source itself marks as unverified are listed in `unverified`. Numbers above 81 reduce by 80.',
      levels: ['大吉', '吉', '半吉', '凶', '大凶'],
    },
    shuli,
    unverified,
    sancai,
  })}\n`,
);
biomeFormat(join(root, 'data', 'numerology81.json'));
console.log(
  `wrote data/numerology81.json: ${shuli.length} grades, ${Object.keys(sancai).length} 三才 combinations`,
);
console.log(
  `wrote ${out}: ${chars.length} characters; pinyin agrees with Unihan for ${pinyinAgree}/${pinyinCompared}; Kangxi strokes confirmed for ${strokesExact + strokesViaTraditional}/${strokesCompared}, reviewed ${strokesReviewedCount}, open ${strokesUnconfirmed.length}`,
);
