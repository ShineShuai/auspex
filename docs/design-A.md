# Dev A: design notes

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).

How Dev A's parts work and why. State, open items and registers are in `docs/next-A.md`.

## Data

- **Cities** (`tools/gen_cities.py` to `data/cities.json`; `src/data/cities.ts`; `PlaceSearch.tsx`). GeoNames through the PyPI package `geonamescache`. All of CN, HK, MO, TW plus every other city
  of 100,000+: 7,793 rows, 196 kB gzipped, a lazy chunk loaded on the first search. Format `{ meta, tz: [IANA...], rows: [[id, name, "zh a|b", cc, lat, lon, tzIndex]] }`, sorted by population so
  that file order ranks big cities first. **China rule:** every CN row is `Asia/Shanghai` (GeoNames says `Asia/Urumqi` in the far west; birth records use Beijing time and solar time comes from the true
  longitude). A Chinese name X whose X+市 also exists is the proper name. A chosen city is `city:<geonameid>`, so `BirthInput` did not change. Search: accent-insensitive English prefix before
  substring; Chinese by prefix before substring with a trailing 市 ignored.
- **Lazy data must be retryable.** `loadCities()` caches the promise but forgets a failure; `ensureIndex()` never rejects and exposes `cityLoad: idle | loading | ready | failed`; the search box shows a
  failure with a retry. A test helper that restores the importer must not also clear the cache, or it hides the bug.
- **Lunar calendar** (`tools/gen_lunar.py` to `data/lunar.json`; `engine/lunar/`). A month starts on the Beijing civil day of the apparent new moon (Sun as in `gen_jieqi.py`, Moon from ERFA `moon98`).
  The month with the winter solstice is month 11; with 13 months between two such months the first month without a principal term (中气) is the leap month. Lunar years 1899-2100 (solar 1899-02-10 to
  2101-01-28). API: `solarToLunar`, `lunarToSolar`, `lunarYear`, `springFestival`, `nominalAge` (exact 虚岁: +1 at every 春节). **Before 1929 the clock is local mean time (UTC+7:45:40), from 1929 UTC+8**:
  that agrees with lunar-typescript on all 73,414 days of 1900-2100 except one lunation (1906, pinned as `KNOWN_DIFFERENCES`). Also checked against the Hong Kong Observatory (see Verification).

## Input and links

- **Lunar birth input.** `BirthInput.calendar?/leap?`; `date` is `YYYY-MM-DD` in either calendar and `chartState.birthSolarDate()` resolves it to Gregorian before `analyze()`
  (`engine/lunar/input.ts`). UI in `LunarDateField.tsx`. The lunar year field shows what is typed (it can be emptied); the date follows only a whole year of one to four digits.
- **Links are untrusted input, and also output.** `share/birth.ts` bounds every field and ties `leap` to the lunar calendar; the share hook leaves out a birth the parser would refuse, so the app never
  produces a link it cannot open. `resolvedSelection(modules)` spells out every parameter of every active module, so an omitted parameter can never mean "the default of the day". A changed
  module _algorithm_ is not caught by this, so the link also carries `conventions` (the `CONVENTIONS_VERSION` of the app that made it). `ConventionsNotice` (in the shell) says so when a link of another version is
  opened, until the first edit; a link from before the field has none and shows nothing. Bump the version with every change of a default or a calculation (decision A-D2).

## Luck, months, now

- **Luck** (`modules/luck.ts`). `start: 'days'` (default) is the traditional count by whole calendar days and 时辰 (1 day = 4 months, 1 时辰 = 10 days; 23:xx counts with 亥), both ends read on the clock of
  the birth record; equal to lunar-typescript sect 1 on 1,600 random births. `minutes` and an exact fraction are the other options. `age: 'xu'` is exact 虚岁. Every period carries its start date
  (`start`), and the value carries the birth date. `interactionsOf(pillar, natal, half)` gives the relations of a pillar from outside the chart with the natal pillars. There is **one detector**, `detectRelations` in `relations.ts`, which
  `relationsModule` runs on the chart: `interactionsOf` puts the pillar last into the chart and keeps the relations that name it. A group is reported on the first pillar that has each branch, so a pillar that
  repeats a branch of the chart completes nothing and one that is new completes the group: no `focus` argument is needed. A new relation kind or a changed rule is made in `detectRelations` only and reaches the
  chart, luck, months and the partner view. `test/golden/lunar-interactions.test.ts` pins the behaviour against a frozen copy of the earlier implementation (every combination of branches and of stems).
- **Months** (`engine/lunar/months.ts`, `monthlyPillars(year, natal)`): the twelve months of a BaZi year, the stem by 五虎遁, opened by the 节 (立春 to 大雪, then 小寒 of the next January), with relations. A
  function and not a field of the luck value: 80 years x 12 months would put about 960 interaction lists into every evaluation. The luck card builds a year's months only while its section is open.
  Instants are shown in Beijing time.
- **Now** (`engine/lunar/now.ts`, `luckNow(v, natal, {ms, offsetMin})`): the luck pillar in force (compared by calendar date), the year and month (compared to the second), 虚岁 now, the year against the
  luck pillar in force. The card marks them and opens their lists. The clock is read at render time; tests and the browser check pin it.
- **Date finder** (`engine/lunar/finder.ts`, `LunarPillarFinder.tsx`): for each BaZi year with the year pillar, the window of the month pillar from `termSeconds`; `computePillars` sampled every 30 minutes,
  each transition bisected to the minute, the middle of every range checked with `analyze`. The result is on the local wall clock of the place; `impossibleReason` knows 五虎遁 and 五鼠遁.
- **Import cycle.** `finder.ts`, `months.ts` and `now.ts` import `modules/luck`, which imports `engine/lunar/index.ts`: they are not exported from that index.

## Compare route

Five tabs (`ComparePage.tsx`): **time rules** (two sets of rules on one birth), **luck conventions** (`CompareLuck.tsx`: the luck module once per option of `start` and of `age`, read from the module's own
schema, with the other luck parameters of the chart), **family** (`CompareFamily.tsx`, `CompareFamilyLogic.ts`: parents, pillars, zodiac by 立春 and 春节, element shares, zodiac relations) and **partner** (合婚:
`ComparePartner.tsx`, `ComparePartnerLogic.ts`). The partner view is facts only: pillars, day masters as ten gods of each other, useful and missing elements, shares, every pillar of the partner against all of
yours with `interactionsOf`, and the spouse palace (the two day branches). **Hours** (`CompareHours.tsx`): the date and place of the chart with the hour taken as unknown, so that `analyze` lists the thirteen candidate charts (early 子, 丑 to 亥, late 子), shown with the clock each was computed at;
the entered hour is marked and cells that differ from the entered chart (or from the first row when the hour is unknown) are shaded. The tab bar wraps: five tabs do not fit one line on a phone.
The partner's and the parents' data are page state, outside `SharedState`: not in links, not stored, and a test asserts it.
**Stable slots:** a component that shows a form and a result returns the same tree shape in every state (`{needsBirth}{sections}{results}`), otherwise Preact rebuilds the form and the user loses focus.
**Option labels are short** (30 characters in English, 16 in Chinese; `test/unit/input-labels.test.ts`): a `select` is as wide as its longest option.

## Accessibility

Text colours reach WCAG AA on both surfaces (`test/unit/contrast.test.ts` computes the ratio of every text token of the three theme blocks); controls and `summary` are at least 24 px high. Structure is checked in
jsdom (`compare-a11y.test.tsx`); contrast, focus, tap targets and sideways scrolling are checked in a real browser (`docs/handoff-A/browser-check/`).

## Seasonal regulation, three views

The compare route has a tab "调候" (`CompareTiaohou.tsx`, `engine/lunar/tiaohouCompare.ts`): the simplified method (its fixed temperature scale, the month marked), the 穷通宝鉴 table of the app (its stems in order, each with where it is in the chart: revealed in another pillar's stem, hidden in a branch with its share of the branch's hidden stems, or absent) and a second edition (`src/data/tiaohouEdition.json`) with its notes. The tab shows facts and counts only. The edition is also the cross-check of the table: `modules/tiaohou.ts` reads the same file, and where the first stems differ the table method asks for nothing (a disputed cell). Cells settled by reading a third text are corrected in `data/tiaohou.json` (`classic.meta.ruled`, with the text that decided each); the others stay disputed. The counts (how often the simplified method is silent or agrees) are computed from the module and the data on every render, so they move when the table is ruled; `test/golden/lunar-tiaohou.test.ts` recomputes them with an independent loop.

## Export

The owner is a researcher, so a chart can leave the app in a form that can be checked. `engine/export.ts` builds one JSON
object (language-free; the input, the rules, the module settings with every parameter spelled out, each module's value, the
receipt, the conventions version and the profile ID). `i18n/summary.ts` writes the same chart as a few lines of plain text in
the language of the page (the profile, the birth, the rules, the pillars, the nayin, the day master, the strength, the useful
elements, the seasonal need and the first three luck pillars; a line is left out when its module is off). The export card is
the last card; it makes the file with `Blob` and a link, so no server is involved. Printing is the browser's: `@media print`
hides the header, the navigation and everything marked `no-print` (the input panels and the export card), prints light
colours whatever the theme, keeps a card on one page, and shows `PrintHead` (the birth, the rules, the profile), because the
input panel is not on paper. Not built: an image export and an in-app PDF (the browser's "Save as PDF" does the job).

## Pillar extras

`modules/extras.ts` adds what the chart table lacks and every chart program shows: the 纳音 of each pillar (30 names, two
pillars each), the two void branches (空亡) of each pillar's 旬 with the pillars they hit in the day's and the year's 旬, the
十二长生 stage of the day master in each branch (星运) and of each pillar's own stem (自坐), the 胎元 and the 命宫. The data are
classical tables; `test/golden/extras.test.ts` checks them against lunar-typescript for all 60 pillars and for 2500 random
instants (including the 命宫 formula). The one choice that schools make differently is where 戊 and 己 are born: the module
parameter `earth` (default `fire`, like the oracle). Not built, on purpose: 身宫 (one source only) and 神煞 (no agreed list).

## Layout

jsdom has no layout, so layout is checked only in a real browser (`docs/handoff-A/browser-check/check.mjs`). Three things are checked, because a page can fit the window and still be broken: the page is not wider than the window; the contents of a card stay inside the card; two cards never overlap. The widths are 390 px (phone), 900 px (tablet) and 1280 px (desktop), and a sweep resizes every route through 11 widths from 320 to 1440 px in both languages (a layout breaks between two fixed widths: the compare page at 420 to 620 px in English, the name page at 768 to 1280 px); 320 px is the reflow width of WCAG 1.4.10.
**A select is as wide as its longest option** and a grid column of size `auto` takes the minimum content width of its widest child, so one long option label can push a column under its neighbour (A-R14). The rules that follow: grid columns that hold forms are `minmax(0, 1fr)` (`.stack` in the shared stylesheet) or their selects have `width: 100%` and `min-width: 0` on their labels (the date finder in `input-lunar.css`, the compare rules in `compare.css`); a track that asks for a minimum width asks for `min(Npx, 100%)` (`.layout`, `.compare-rules`); labels stay short.

**Text in a box.** A tag (`.badge`, `.chip`, a navigation link) is a word or two on one line; a sentence that deserves emphasis is a `.note` (a block as wide as its text, 8px radius, balanced lines). Two things made a sentence in a tag ugly (Round 21): an inline box that wraps draws its border in pieces, one per line, and a radius of 999px turns several lines into a capsule with half circles. So `.badge` is an inline-block with a radius of one line (12px) and `nowrap`, `.chip` is `nowrap`, and the three places of Dev B's that still put a sentence in a badge get the note box by selector (`.spread .badge`, `.gauge + .badge`, `p.badge`) until they say `note` ([A-Q9](next-A.md)). `test/unit/input-boxed-text.test.ts` guards the stylesheet; `check.mjs` finds boxed text that wraps in pieces and capsules that hold several lines at every width of the sweep.

## Verification

- **Oracles are not sources.** lunar-typescript verifies the lunar calendar, the 节, the pillars, the luck starts and the ages; Intl verifies zones. Neither produces a committed value.
- **Hong Kong Observatory** (`test/golden/lunar-hko.test.ts`): solar terms of 2014 and 2015 within 31 s (HKO gives whole minutes), all 365 lunar days and 24 term dates of 2026, 17 lunar month starts before 1929
  (including the leap 4th month of 1925). The HKO pages can only be read with the web tool, so the facts were copied by hand.
- **Boundaries are worked by hand:** the luck `days` method at the 2024 立春 on 17:00:00, 16:59:59, 00:00:00, 23:59:59, 23:00:00, 01:00:00; 立春 to the second for the year; hand-worked relations for the partner view.
- **Properties where no oracle exists:** pair relations of two charts are symmetric (600 random pairs); every column of the luck comparison is highlighted exactly where it differs.
- **Mutation checks** for every feature: change the code, confirm with `diff`, see a named test fail. For CSS the mutation is the unfixed build: `check.mjs` on the Round 15 tree records 9 FAIL (the date finder and the name page), on the fixed tree 2.
