# auspex design (v2, condensed)

- Static, client-only. Birth data never leaves the browser. Hash routing, Vite `base: './'`.
- `src/engine/` is pure TypeScript (no DOM, no Vite imports). Python only in `tools/`.
- Conventions are explicit and versioned; every result carries a receipt (trace of rules).
- Time: recorded clock -> UTC via Intl (gaps/overlaps go to the user); solar time =
  UTC + lon/15 h (+ EoT); 节 instants from `data/jieqi.json` (1900-2100), absolute-instant basis.
  Civil mode uses the standard (non-DST) offset. Out-of-range instants throw RangeError.
- Accuracy: table within 3 s of lunar-typescript through 2026 (rms 0.9 s); after 2026 delta-T is a
  prediction, so uncertainty grows (up to minutes by 2100) and the UI must say so.
- Defaults: true solar time, 23:00 day rollover (late-子 hour stem = next day), 立春 year start.
- 起运: 3 days = 1 year, 1 day = 4 months, 1 时辰 (2 h) = 10 days (1 hour = 5 days).
- Modules: generic `Module<P,R>` registry (deps, needs, params schema); name scoring renormalizes
  over enabled modules; 三才五格 + 81数理 is opt-in; veto flags display or cap.
- Sensitivity: time-axis ribbon and rule-axis matrix; a chart is "unstable" if either changes a pillar.
- Tests use independent oracles (lunar-javascript, tyme4ts, HKO as oracle only), never the generator.
- Privacy: share modes (rules only by default); fixtures are synthetic or public figures only.
- Share link: `#/chart?s=<base64url(deflate-raw(JSON))>`, JSON = `{v:1, rules, birth?}`; decoded input is
  validated, never trusted. Profile ID = 8-char non-cryptographic hash of canonical JSON of
  `{conventions version, rules}`.
- Stability: time axis = pillar changes within +-120 min (scan, bisect to 1 s; "near" = within 15 min);
  rule axis = 3 solar modes x 2 rollovers. Unknown hour: year/month/day uncertainty from 00:00 vs 23:59.

Milestones: M0 scaffold (done) - M1 time core + data + pillars (done) - M2 chart UI + receipt + sensitivity +
share (done) - M3 module registry + tally + strength + 扶抑 + simplified 调候 (done) - M4 luck + relations +
strength spread + unknown-hour range (done) - M5 cities + name modules - M6 suggest worker - M7 lunar input +
compare - M8 zh-Hant + polish. Round 0 (parallel-work baseline: extension points, ownership) is done. Work split,
contracts and next steps: `docs/NEXT.md`; how to extend: `docs/EXTENDING.md`.

- Modules (M3): `defineModule` + `createRegistry`: declared deps (auto-added, cycle/unknown/duplicate checks at
  registration), params schema (boolean/number/enum; values clamped or defaulted, since selections come from URLs),
  `plan()` and memoized `evaluate()` (a module returning null makes its dependents unavailable). UI controls
  are generated from the schemas. The profile ID covers rules and module selection.
- Tally layers: raw count, hidden stems (70:30 / 60:30:10), month-branch weight (default x1.5), 旺相休囚死 (off by
  default, as it double-counts the month). Strength = 100 * support / total (support = same element + resource);
  bands 25/42/58/75 and +-3 borderline are provisional until calibrated on classic cases.
- 扶抑 is the primary 用神 method. 调候 is a simplified seasonal temperature rule (`data/tiaohou.json`, unreviewed),
  not the per-stem 穷通宝鉴 tables; both are shown side by side and never merged.
- Module context (M4): `ModuleContext.birth` / `EvalInput.birth` carry the physical instant (`utcMs`), the recorded
  clock as UTC fields (`localMs`, for calendar arithmetic) and the optional gender. Modules that need them return
  null without them. `analyze()` returns `localMs` and, with an unknown hour, one chart per 时辰 (`candidates`).
- Luck (大运, `modules/luck.ts`): forward for yang year + man or yin year + woman (else reverse; `direction` overrides,
  needed without gender). Start = distance to the next/previous 节, 4320 min = 1 year, 360 = 1 month, 12 = 1 day,
  1 min = 2 hours (the minutes method; `precise` uses the exact fraction and a tropical year). Periods step the
  month pillar +-1 in the 60-cycle and span ten calendar years from the start year; 流年 are the year pillars of those
  years. Ages: `xu` = exact 虚岁 (+1 at each 春节, from the lunar calendar; calendar-year difference + 1 after 2101-01-28),
  `zhou` = completed years. `minutes`/`precise` verified against lunar-typescript `Yun` (sect 2) on random births; the
  traditional day-and-时辰 method is `start: 'days'` (Dev A, Round 1, see the Dev A section below).
- Relations (`modules/relations.ts`): 天干五合/相冲, 地支六合/六冲/六害/六破, 三合 (+ optional 半合), 三会, 三刑, 自刑;
  合化 is listed with its element but never applied; `adjacent` marks neighbouring pillars. Tables are checked
  structurally and against lunar-typescript (branch clash, stem combine, stem clash).
- Strength spread (`modules/spread.ts`): strength under 12 tally settings (hidden stems x month weight x 旺相休囚死):
  the score range, whether the weak/strong verdict flips, and the single-parameter changes that flip it. With an
  unknown hour, `hourRange` summarizes strength across the possible hours.
- Profile IDs hash the normalized selection (active modules in registry order, only non-default parameters), so
  equivalent selections share an ID. `CONVENTIONS_VERSION` = 2 marks that change; 3 marks the new luck default (`start: 'days'`).
- Equation of time: Meeus ch. 25 apparent-Sun form (max 1.6 s vs the ERFA oracle; was 3.1 s with the ch. 28 series).
- Share links are untrusted input: tokens over 4096 characters and inflated payloads over 32 KiB are refused.
- Extension points (Round 0): per-feature message files (`i18n/messages/`), auto-discovered result cards
  (`ui/cards/*.tsx` + `import.meta.glob`), one page per route (`ui/pages/`), share fields as per-field parsers
  (`engine/share/`) plus UI share hooks (`ui/shareHooks.ts`), feature-local CSS. Contracts shared between developers are
  pinned by a type-level test; ownership is a machine-readable map checked by `npm run check:patch`.

## Dev A: cities, lunar calendar, luck `days` (Round 1)

- **Cities** (`tools/gen_cities.py` -> `data/cities.json`, `src/data/cities.ts`, `ui/components/PlaceSearch.tsx`).
  Source: GeoNames through PyPI `geonamescache` (geonames.org is not reachable from the sandbox). Selection: every CN, HK, MO,
  TW city plus every other city of 100,000+ people: 7,793 rows, 399 kB raw (408 kB as a chunk), 196 kB gzipped, a lazy chunk (`import()` on
  first search). Main bundle: +1.9 kB gzipped for the search itself, +1.2 kB for the Learn-page credits and the luck option (143.63 -> 150.69 kB
  raw, 62.66 -> 65.72 kB gzipped in total). Format `{ meta, tz: [IANA...], rows: [[id, name, zh ("a|b"), cc,
  lat, lon, tzIndex]] }`, sorted by population so a search that keeps file order ranks big cities first. **China rule:** every
  CN row is `Asia/Shanghai` (GeoNames says `Asia/Urumqi`, UTC+6; birth records use Beijing time and solar time comes from
  the true longitude). Chinese names: a name X whose X+市 also exists is the proper name (深圳, not the old districts 宝安 /
  新安 that GeoNames also lists), otherwise the two shortest. 499 of 2,106 CN rows have no Chinese name (small counties):
  English search still finds them. Place ids: the built-in list keeps its ids; a chosen city is `city:<geonameid>`
  (`cityIdOf`), so `BirthInput` did not change. Search: accent-insensitive English prefix before substring, Chinese by
  prefix before substring with a trailing 市 ignored. Checked by `test/data/cities.verify.test.ts` (shape, every zone known to
  Intl, CN rule, standard offset within 35 degrees of the longitude for non-CN rows, a hand-written 20-city snapshot, size
  budget) and `test/unit/place-search.test.tsx`.
- **Lunar calendar** (`tools/gen_lunar.py` -> `data/lunar.json`, 3.4 kB; `engine/lunar/`). A month starts on the Beijing civil
  day of the apparent new moon (Sun as in `gen_jieqi.py`, Moon from ERFA `moon98`, checked to the second against published
  new moons); the month containing the winter solstice is month 11; with 13 months between two such months the first month
  without a principal term (中气) is the leap month; a lunar year starts at month 1. API: `solarToLunar`, `lunarToSolar`,
  `lunarYear`, `springFestival`, `nominalAge` (exact 虚岁: +1 at every 春节). Range: lunar years 1899-2100 (solar 1899-02-10
  to 2101-01-28). **Verification:** all 73,414 days of 1900-2100 against lunar-typescript: identical except one lunation
  (1906-04-23 .. 05-22: the new moon is at 23:52 local mean time / 00:06 UTC+8 and the historical almanac starts the month
  a day later; pinned as `KNOWN_DIFFERENCES` in the test). **Beijing time before 1929:** local mean time (UTC+7:45:40) agrees
  with the oracle far better than UTC+8 (30 differing days instead of 90, in 1 lunation instead of 3); from 1929 on all
  dates agree. A month can hold two principal terms (4 times in 1899-2102) and the sequential numbering then differs from
  the 中气 name in 5 months; the sequential rule is the official one and matches the oracle.
- **Luck `days`** (`modules/luck.ts`): the traditional count by whole calendar days and 时辰 (1 day = 4 months, 1 时辰 = 10
  days; 23:xx counts with 亥 so the index grows all day), both ends read on the clock of the birth record (offset
  `localMs - utcMs`). Equals lunar-typescript sect 1 exactly on 1,600 random births (start age, start date, ten periods);
  the test skips only births whose 节 lies within 15 s of a 时辰 boundary, where the 3 s table tolerance could flip a unit.
  The default `start` is `days` since Round 2 (`docs/NEXT.md` section 9.2).

## Dev A: lunar birth input, exact 虚岁, compare view (Round 2)

- **Lunar input**: `BirthInput.calendar?/leap?`; `date` is a `YYYY-MM-DD` text in either calendar; `chartState.birthSolarDate()` resolves it
  to a Gregorian date before `analyze()` (`engine/lunar/input.ts`: `lunarTextToSolarText`, `solarTextToLunarText`, verified against
  lunar-typescript on 600 lunar dates and every day of 1990-2030 round trip). UI in `LunarDateField.tsx`; details in `docs/NEXT.md`
  section 9.3.
- **Luck**: default `start: 'days'`; `age: 'xu'` is exact 虚岁 through `nominalAge`.
- **Compare view**: two sets of time rules on one birth (`ComparePage.tsx`); `chartState.analyzeWith(rules)` and `evaluateFor(a)` are the
  shared entry points.

## Dev B: character data and name engine (Round 1)

- **Data** (provenance in `data/PROVENANCE.md`): `data/chars.json` (20,778 main-block characters: Kangxi and modern strokes,
  Unihan radical, pinyin, three element columns), `data/numerology81.json` (81 + 125 grades, `reviewed: false`),
  `data/chars-taboo.json` (46 characters, `reviewed: false`). Generated by `tools/gen_chars.mjs` from pinned npm packages
  (deterministic, Biome-formatted, idempotent); lazy-loaded by `loadCharTable()` (112 kB gzipped as compact JSON; the committed
  file is Biome-formatted, about 25,000 lines, so the real chunk size is measured in Round 2).
- **Kangxi strokes** come from `shunshi-kangxi-core` (a table derived from the Kangxi dictionary), **not** from Unihan: `kRSKangXi`
  is withdrawn (`docs/REVIEW-ROUND0.md`, R3). They are cross-checked against a count derived from Unihan alone (radical strokes in
  the full form + residual strokes, through a simplified character's traditional variants): 99.2% confirmed (20,602 of 20,777);
  the 175 others are listed in `meta.strokesUnconfirmed` for review (a dictionary difference such as 成 = 7, an estimator miss such
  as 万, or a source error such as 母 = 4). The 35 counts worked out by hand in the tests are all confirmed.
- **Element schemes:** `auto` (manual override, then the radical rule, then the third-party table), `radical`, `table`. The radical
  rule covers only 木/火/土/金/水 radicals (氵 灬 钅 by number, 19% of the characters); the third-party table is a hybrid (radical first,
  then something like pronunciation) and agrees with the rule on 98.3% of the characters that have both. Characters on which they
  disagree are flagged (`element-contested`); characters without an element are left out and flagged (`element-unknown`), never
  guessed. Pronunciation-based (五音) elements are not computed: the schools disagree on the initial-to-element map.
- **`src/engine/name/`:** its own registry (`createNameRegistry`), separate from the analysis modules, so it never edits
  `modules/all.ts`. A score module returns 0-100 with `parts`, `flags` and a trace, or null. `scoreName(ctx, selection)` is the
  weighted mean over the modules that computed: a missing chart (`needs-chart`), an unknown character (`unknown-char`), a zero
  weight or a null result skips a module and renormalizes. Veto flags (the user's avoid-list) only report, or cap the total at 40.
- **Modules:** `element-fit` (mode `useful`: 100 / 50 / 0 per given-name character by whether its element is useful (扶抑, plus the
  season's 调候 elements when asked) / neutral / avoided; mode `balance`: 100 x (1 - imbalance) of the chart's element tally plus
  the name), `yinlv` (100 minus penalties: all one tone 30, three third tones in a row 20, neighbouring syllables of the same tone
  class 10 each, the same base syllable next to each other 20, or 30 with the same tone), `taboo` (built-in list 25 per warning,
  the user's avoid-list 60 per veto), `wuge` (opt-in; 五格 from Kangxi strokes, grades from `numerology81.json`; 人格 .4, 地格 .25,
  总格 .25, 外格 .1, 天格 carries no verdict; 三才 adds 20%). The weights and penalties are conventions, documented here and covered
  by tests. `nameChartFrom(val)` builds the chart input from the `fuyi`, `tiaohou` and `tally` values.
- **Verification:** strokes of 35 characters worked out by hand and the Unihan-derived cross-check above; 五格 arithmetic, 数理五行
  (1-120) and 三才 against an independent implementation (`test/fixtures/chars-oracle.json`); hand-computed expectations for every
  module on a synthetic character table; 24 deliberate breakages (23 in the engine and generator, 1 in the cross-check) are each
  caught by a test.
- **Limits:** one reading per character (no polyphone alternatives); a character typed in traditional form is looked up as typed
  (no folding); homophone taboos need a phrase dictionary; the 81-number and 三才 grades come from one source and are not reviewed.
  The full register of bugs and improvements is in `docs/REVIEW-B-ROUND1.md` (B1-B10).
