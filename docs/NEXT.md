# Work split, protocol and next steps (after Round 0)

Two developers work in parallel: **Dev A** and **Dev B**. The integrator (the author of Round 0) owns the shared
files and merges. This file is the single source of truth for who does what; it is updated at the end of every round.

<<<<<<< HEAD
**Last update: Dev A and Dev B, end of Round 1. Dev A: section 7 (state, patch order, what Dev B should cross-check). Dev B:
section 9 (state, positions on the open points, cross-check status). Review findings: `docs/REVIEW-ROUND0.md` (Dev A's review of
the baseline) and `docs/REVIEW-B-ROUND1.md` (Dev B's review of Dev A's Round 1 and register of Dev B's own bugs).**
=======
**Last update: Dev A, end of Round 2 (sections 7 and 9: state, patch order, what Dev B should cross-check;
review findings are in `docs/REVIEW-ROUND0.md`).**
>>>>>>> main

## 1. Principle

Split by **feature** (vertical), on **disjoint paths**. Cities, lunar input, name scoring and the suggest worker only
touch the chart through `analyze()` and `evaluate()`, so each of us can build a feature end to end without waiting
for the other. Round 0 removed the files that both of us would have edited (see `docs/EXTENDING.md`):

| Hot spot before                                              | Now                                                                                    |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `src/i18n/en.ts`, `zh.ts`                                    | one file per feature in `src/i18n/messages/` (typed merge; duplicate keys fail a test) |
| `src/ui/app.tsx` result list                                 | cards are discovered from `src/ui/cards/*.tsx` (`export const card`)                   |
| `src/ui/app.tsx` routes                                      | one page per route in `src/ui/pages/`                                                  |
| `src/engine/share.ts`, `SharePanel`, `chartState` share code | `engine/share/` with one parser per field; UI `registerShareHook`                      |
| `src/ui/styles.css`                                          | feature CSS next to its component                                                      |

## 2. Ownership (machine-readable: `docs/ownership.json`)

|                | **Dev A**: input, calendar, comparison                                                                                       | **Dev B**: naming and interpretation                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Milestones     | M5a cities, M7 lunar input, luck refinements, compare view, M8 (zh-Hant, a11y)                                               | M5b name modules, M6 suggest worker, 调候 per stem, strength calibration                                        |
| Data and tools | `tools/gen_cities.py`, `tools/gen_lunar.py`, `data/cities*`, `data/lunar*`, `src/data/**`                                    | `tools/gen_chars.py`, `data/chars*`, `data/numerology81*`, `data/tiaohou*`, `data/classic*`                     |
| Engine         | `engine/lunar/**`, `modules/luck.ts`, `share/birth.ts`                                                                       | `engine/name/**`, `modules/tiaohou.ts`, `strength.ts`, `fuyi.ts`, `spread.ts`, `share/name.ts`, `src/worker/**` |
| UI             | `chartState.ts`, `InputPanel`, `Place*`, `City*`, `Lunar*`, `Compare*`, `Luck`, `ComparePage`, `LearnPage`, `cards/luck.tsx` | `nameState.ts`, `Name*`, `Suggest*`, `Strength`, `Useful`, `NamePage`, `cards/strength.tsx`, `cards/useful.tsx` |
| Messages       | `input`, `luck`, `cities`, `lunar`, `compare`                                                                                | `name`, `suggest`, `spread`                                                                                     |
| Tests          | `test/**/input*`, `place*`, `lunar*`, `compare*`, `luck.test.ts`, `cities*`                                                  | `test/**/name*`, `strength*`, `spread.test.ts`, `chars*`, `classic*`                                            |

Everything else is **shared** (integrator only: one writer per round) or **frozen** (contract files: integrator
only, announced here, with an updated `test/unit/contracts.test.ts`). `docs/**` and `README.md` are free: edit your
own sections. Note one change from the first plan: luck refinements (exact 虚岁, the day-and-时辰 start method) moved
to Dev A, because they depend on the lunar data and `luck.ts` is then edited by one developer only.

Check any patch before sending it:

```
npm run check:patch -- A  my.patch            # or B; exit 1 and a list of offending files if not allowed
npm run check:patch -- B  hotfiles.patch --hot # the separate patch for shared files
npm run check:patch -- integrator round.patch
```

Round 0 itself is exempt (it edited files that are now A- or B-owned: it created the map). Deleted or renamed files
count as touched. Moved in Round 0: `src/engine/share.ts` -> `src/engine/share/index.ts`, `src/ui/components/RulesPage.tsx`
-> `src/ui/pages/RulesPage.tsx`. Apply deletions when overlaying a changed-files ZIP, or a stale `share.ts` shadows
the new `share/` directory.

## 3. Contracts (frozen; additive changes only, announced in this file)

`Analysis` (ok variant), `EvalInput` / `BirthFacts` / `ModuleContext` / `ModuleSelection`, `SharedState` (+ `SharedBirth`,
`SharedName`), `BirthInput`, `CardDef` / `CardContext`, `ShareHook`. They are pinned by `test/unit/contracts.test.ts`
(a type-level test: `npm run typecheck` fails if one changes). To change one: edit the type and the test in the same
patch, list it under "Contract changes" below, and tell the other developer. Name modules use their own registry in
`engine/name/` (Dev B) and read `ctx.get('fuyi')` / `ctx.get('tiaohou')` values; they do not edit `modules/all.ts`.

Contract changes:

- Round 1: none.
- **Round 2 (Dev A): additive.** `BirthInput.calendar?: 'solar' | 'lunar'` and `BirthInput.leap?: boolean`; the same two optional fields
  on `SharedBirth` (a solar birth carries neither, so existing links are unchanged). Applied together with `test/unit/contracts.test.ts`
  in `A-round2-contract.patch`. `Analysis` and `AnalysisInput` did **not** change: `chartState.ts` converts a lunar date to its Gregorian date
  before calling `analyze()` (an impossible lunar date becomes `{ status: 'invalid', reason: 'date' }`).

## 4. Rounds

| Round | Dev A                                                                                                               | Dev B                                                                                                   | Done when                                                                        |
| ----- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 0     | Generators and data checks only (`gen_cities.py`, `gen_lunar.py` with tests against lunar-typescript): no hot files | Name engine core without UI                                                                             | Round 0 (this baseline) is applied by both                                       |
| 1     | M5a: cities dataset, lazy search UI. M7 engine core: `engine/lunar/`                                                | M5b engine: `chars.json`, element fit, 音律, 避讳字, optional 三才五格, aggregator, `share/name.ts` use | Both merge cleanly; every feature has an independent oracle and a mutation check |
| 2     | Lunar input UI, exact 虚岁 in luck, compare view                                                                    | `NamePage`, `nameState.ts` (+ `registerShareHook`), M6 suggest worker with a benchmark                  | End-to-end test: city, lunar date, chart, name score, share link round trip      |
| 3     | zh-Hant, a11y pass, candidate-hour list, luck day-and-时辰 method, CI smoke test                                    | Per-stem 调候 table (reviewed flag), strength calibration on `classic-cases.json`                       | Gate green on Node 22 and 24; this file updated                                  |

Rows are delivery rounds. The baseline ZIP is "Round 0: done"; the Dev A cell of row 0 (generators and data checks) was delivered
together with row 1 in Round 1.
Dev B's cell of row 1 (the character data and the name engine) was delivered after Dev A's, as three patches (section 9.1).

### Dev A: details and acceptance criteria

1. **Cities (`gen_cities.py`): done in Round 1.** `data/cities.json` is `{ meta, tz, rows }` (the zone list is a table, rows hold an
   index), deterministic, 7,793 rows, 196 kB gzipped (budget 400 kB), source GeoNames through `geonamescache` (geonames.org is
   unreachable from the sandbox; `cities15000` is what that package contains). Selection: all of CN/HK/MO/TW and every other city of
   100,000+. China rule as planned (`Asia/Shanghai`). Lazy chunk, type-ahead in zh and en, `custom` entry kept, main chunk +1.9 kB
   gzipped for the search (+1.2 kB more for the Learn credits and the luck option). Attribution in the Learn page, the search box and `THIRD_PARTY_NOTICES.md`. Tests as listed, except the zone check uses
   Intl directly (there is no `isValidTimeZone`, review R2).
2. **Lunar (`gen_lunar.py`, `engine/lunar/`): engine and data done in Round 1; the UI is Round 2.** Differences from the plan: months
   start on the Beijing civil day of the new moon in **UTC+8 from 1929 and local mean time (UTC+7:45:40) before**, because that
   agrees with `lunar-typescript` on all 73,414 days of 1900-2100 except one lunation (1906, documented and pinned in the
   test); the HKO table is not reachable from the sandbox. `BirthInput` gets `calendar` and `leap` in Round 2 (section 7.3).
3. **Luck**: the day-and-时辰 start method is done (`start: 'days'`, lunar-typescript sect 1, 1,600 random births agree exactly). Still
   open: exact 虚岁 for `age: 'xu'` (Round 2; lunar-typescript's `getStartAge` is calendar-year based, so the differential test
   compares the start _year_ and checks the exact age separately with `nominalAge`).
4. **Compare view**: two `RuleProfile` + module selections for one birth, keyed by `profileId`. **Candidate-hour list**:
   `analysis.candidates` already holds clock + four pillars per 时辰.
5. M8: zh-Hant (typed message files per language), a11y pass, LICENSE file, a CI smoke test of the built site.

### Dev B: details and acceptance criteria

1. **Characters: done in Round 1 (`tools/gen_chars.mjs`, Node, not `gen_chars.py`).** `build_elements.py` / `elements.json` do not exist in
   this repository (review R3); `gen_chars.mjs --elements elements.json` accepts the project owner's file as manual overrides
   (column `em`) whenever it is supplied. Sources are npm packages pinned in `tools/gen_chars.sources.json`: Kangxi strokes from
   `shunshi-kangxi-core` (a table derived from the Kangxi dictionary; `kRSKangXi` is not used), Unihan radical, modern strokes
   and pinyin, and three element columns (radical rule, third-party table, manual). Two cross-checks are recorded in `meta`: the
   pinyin agrees with Unihan for 92.7% of the characters (rare characters have several readings), and 99.2% of the Kangxi strokes
   are confirmed by a count derived from Unihan alone (175 unconfirmed characters are listed in `meta.strokesUnconfirmed`). Not
   done: polyphone alternatives (`kMandarin_8105`) and traditional-form folding (register B3, B6). Dev A's research in
   `docs/handoff/` is used as a second derivation: section 9.3.
2. **Name modules (engine done in Round 1; UI in Round 2)**: `engine/name/` with its own registry. A score module returns `{ score 0-100, parts, flags, trace }` or
   `null` when an input is missing (then it is excluded and weights renormalize). Order: element fit (one module with a
   `mode` for "useful" and "balance", so they do not double-count), 音律, 避讳字, optional 三才五格 (off by default;
   school-selectable 81 table). Aggregation: weighted mean over enabled, computable modules.
3. **UI**: `NamePage`, `nameState.ts` registering a share hook (`name` is already parsed and bounded by
   `share/name.ts`), `Name*` components, per-character cards. Cards for the chart page go in `ui/cards/name*.tsx`.
4. **Suggest worker (M6)**: pre-filter the pool to about 500 characters (about 250k two-character pairs), then score in a
   Web Worker. A full 6,500 x 6,500 search (about 42M pairs) is infeasible. Benchmark with a script (not a unit test) and
   record numbers in `docs/DESIGN.md`. Target: top-N under 1 s.
5. **Interpretation data**: replace the simplified 调候 with the per-stem 穷通宝鉴 table (`source`, `school`, `reviewed` flag
   shown as a badge); build `test/fixtures/classic-cases.json` and calibrate `STRENGTH_BANDS` / `BORDERLINE`.
6. Tests: strokes against Unihan fixtures; every character has an element; the aggregator on hand-computed cases;
   mutation-check the aggregator and each module.

## 5. Protocol (asynchronous, relayed by the project owner)

1. Each round starts from **one baseline ZIP** (full tree) that both of us receive.
2. Each of us delivers on top of that baseline: a unified diff, a ZIP of the changed files (same paths), and a terse
   commit message. Disjoint paths mean the patches apply in any order. Run `npm run check:patch` on your own patch first.
3. Edits to shared files go into a separate small `hotfiles.patch` (`--hot`), applied last by the round's integrator.
4. `package.json`: one dependency commit per round; regenerate `package-lock.json` with `npm install` after merging.
5. **Merge gate** (run by the integrator on the merged tree, Node 22 and 24): `npm run lint`, `npm run typecheck`,
   `npm test`, `npm run build`. Plus a cross-check: the other developer re-runs the oracle tests on each patch and
   breaks the new code on purpose once (a mutation check) to see a test fail.
6. Decisions go into `docs/DESIGN.md`; each round ends with this file updated (state, contract changes, next round).
7. Fixtures: synthetic or public figures only (the repo and the site are public); never real personal births.

## 6. Open items anyone can pick up (not scheduled)

- Terms after ~2030 depend on a predicted deltaT: the two independent sources differ by up to 17 s (see
  `data/PROVENANCE.md`). Revisit when IERS publishes better predictions.
- A visual check in a real browser, and the first deployment of each baseline (jsdom tests only so far).
- `LICENSE` file before accepting contributions.

## 7. State after Round 1 (Dev A)

### 7.1 What was delivered, and the patch order

Two patches on top of the Round 0 baseline (a unified diff each, plus one ZIP of the changed files):

1. `A-round1.patch`: **A-owned paths only** (`npm run check:patch -- A A-round1.patch` -> OK). Cities: `tools/gen_cities.py`,
   `data/cities.json`, `src/data/cities.ts`, `ui/components/PlaceSearch.tsx` + `input-city.css`, `messages/cities.ts`, wired
   into `InputPanel.tsx` and `chartState.ts` (`city:<id>` place ids survive share links). Lunar: `tools/gen_lunar.py`,
   `data/lunar.json`, `src/engine/lunar/`. Luck: `start: 'days'` in `modules/luck.ts`. Learn page credits. Tests:
   `test/data/{cities,lunar}.verify.test.ts`, `test/golden/lunar.test.ts`, `test/golden/luck.test.ts` (extended),
   `test/unit/place-search.test.tsx`, `test/fixtures/cities-snapshot.json`. Docs: this file, `docs/DESIGN.md`,
   `docs/REVIEW-ROUND0.md`, `docs/handoff/*`.
2. `A-hotfiles.patch` (`--hot`, apply **after** patch 1): 3 shared lines the first patch cannot avoid: `ModulesPanel.tsx`
   (`'luck.start.days'` option label), `i18n/explain.ts` (receipt wording for the `days` rule), `tools/requirements.txt`
   (`geonamescache`), plus `THIRD_PARTY_NOTICES.md` and one test in `test/unit/explain.test.ts`. Without it the app works but the
   `days` option shows its raw id and the receipt says "by minutes".

Acceptance (section 4, Dev A items 1-3): every feature has an independent oracle (cities: hand-written snapshot + Intl; lunar:
lunar-typescript on every day + hand-written 春节 and leap-month facts; luck `days`: lunar-typescript Yun sect 1) and was broken
on purpose once (swapped prefix/substring order; dropped the 市 rule; swapped 29/30-day decoding; 虚岁 counted per January;
dropped the 亥 rule; changed the 时辰 divisor): each broke a named test.

### 7.2 For Dev B: please cross-check and use

- Break my code once, as the protocol asks. Suggestions: in `src/data/cities.ts` change `normalize`; in `luck.ts` change the
  `days` branch; in `engine/lunar/calendar.ts` change `solarToLunar` year selection. Each should turn a test red.
- Nothing of mine changes a name-module interface. If your `NamePage` shows the birth place, read it from `birth.value`
  (`placeId` may now be `city:<id>`; `cityLabel(placeId, zh)` in `PlaceSearch.tsx` gives the display name).
- `docs/handoff/chars-data-sources.md`: the research for your `gen_chars.py` (read the corrections in section 1 first).

### 7.3 Round 2 contract changes (done: see section 9)

Lunar input needs `BirthInput` and the share format to carry a calendar choice. Spec (additive, bounded):

- `BirthInput.calendar?: 'solar' | 'lunar'` and `BirthInput.leap?: boolean` (optional, default solar). When `calendar` is `lunar`,
  `date` holds the **lunar** date `YYYY-MM-DD` (month 1-12, day 1-30) and `leap` says whether the month is the leap month; Dev A's
  `chartState.ts` converts to a Gregorian date with `lunarToSolar` before calling `analyze()`, so `analyze()` and `AnalysisInput`
  do not change.
- `SharedBirth.calendar?` / `leap?` parsed in `engine/share/birth.ts` (A-owned) with the same bounds as the other fields; update
  `test/unit/contracts.test.ts`.
- Then (A-owned): lunar date fields in `InputPanel`, month-existence validation with messages, exact 虚岁, the compare view.

### 7.4 Decisions that needed the project owner (both answered)

- Default luck start method: **`days`** (section 9.2).
- Default demo birth: **2026-12-01** (section 9.2); the DST reading is not needed for it and is parked.

## 8. Proposals to the integrator (all in `docs/REVIEW-ROUND0.md`)

R1 DST reading (spec in `docs/handoff/dst-reading.md`), R4 message keys and explain templates by convention (removes the shared
edits every new module needs), R6 `ownership.test.ts` should ignore generated files, R5 convention-version bump if the luck
default changes.

## 9. State after Round 2 (Dev A)

### 9.1 What was delivered, and the patch order

Three patches on top of the Round 1 state. **Apply all three, in this order, then run the gate**: the contract test and the shared tests
cannot be green without the types and defaults they describe.

1. `A-round2-contract.patch` (class: integrator): `test/unit/contracts.test.ts` lists `calendar` and `leap` (section 3).
2. `A-round2.patch` (class: A, `npm run check:patch -- A`): lunar birth input (`engine/lunar/input.ts`, `LunarDateField.tsx`,
   `input-lunar.css`, `messages/lunar.ts`, `InputPanel.tsx`, `chartState.ts`, `engine/share/birth.ts`), exact 虚岁 and the new `days`
   default in `modules/luck.ts`, the compare view (`pages/ComparePage.tsx`, `CompareRules.tsx`, `compare.css`, `messages/compare.ts`),
   tests (`test/unit/{lunar-input,compare-page}.test.tsx`, `test/golden/{lunar-input,luck}.test.ts`), docs.
3. `A-round2-hotfiles.patch` (`--hot`): `engine/profile.ts` (`CONVENTIONS_VERSION` = 3) and one shared test (`app.test.tsx`: the luck
   expectations now follow the 2026-12-01 demo birth, checked against lunar-typescript).

### 9.2 Decisions taken (project owner's answers) and why

- **Demo birth: 2026-12-01 12:00.** Only the date was given; the time stays a neutral noon (the repository and its Pages site are public:
  keep real birth times out of defaults and fixtures). The DST reading (`docs/handoff/dst-reading.md`) is parked: the owner cares about
  correct conversion and calculation, not about this input convention.
- **Luck default: `days`** (whole calendar days and 时辰: 3 days = 1 year, 1 day = 4 months, 1 时辰 = 10 days). Reasons: (1) it is the
  classical rule as written, so what is displayed can be checked by hand with a calendar; (2) it is the default of lunar-typescript
  (`getYun(gender)` equals `sect 1`, verified), so charts agree with tools built on it; (3) the other two methods are refinements, not
  corrections: on 200 sampled births the start ages of `days` and `minutes` differ by a median of 2.6 days of life (maximum 10.7),
  so the choice moves nothing beyond that; (4) simplest to explain. `minutes` and `precise` stay as options.
  `CONVENTIONS_VERSION` is 3.
- **Exact 虚岁** (`age: 'xu'`, still the default age counting): 1 at birth and +1 at every 春节 (`nominalAge`), not +1 per January;
  after 2101-01-28, where the lunar tables end, it falls back to the old calendar-year count. Verified on 300 random births x 8 periods
  against lunar-typescript's own lunar years; the old count was wrong for more than 5% of periods.

### 9.3 Lunar birth input

`BirthInput.date` is a `YYYY-MM-DD` string in either calendar. In lunar mode its three numbers are year (1899-2100), month (1-12) and
day (1-29/30) and `leap` marks the leap month. The calendar selector converts the date both ways, so switching keeps the same day;
the leap box is enabled only in the month that is the year's leap month; the day list follows the month length; the Gregorian date is
shown (`= 2023-03-22`), and in Gregorian mode the lunar date is shown. Before 1929 a note warns that month starts can differ by a day from
historical almanacs. Nonexistent dates give the existing "invalid date" status plus a specific message. Share links carry
`calendar`/`leap` only for lunar births.

### 9.4 Compare view

The same birth under two sets of time rules (solar mode, rollover): the current rules next to alternative rules chosen on the page.
Pillars are listed with the differing cells marked, plus day-master strength, useful elements (扶抑) and luck for both. Year and month
cannot differ (absolute instants), which the page says. State: `altRules` (a signal in `CompareRules.tsx`); the data comes from
`analyzeWith(rules)` and `evaluateFor(analysis)` which `chartState.ts` now exports (the chart uses the same two functions).

### 9.5 For Dev B: please cross-check

- Break once, as the protocol asks: `engine/lunar/input.ts` (swap the leap flag), `LunarDateField.tsx` (`canLeap`), `luck.ts` (the
  `nominalAge` call), `ComparePage.tsx` (the `cell()` marker). Each should turn a named test red (I did these four).
- If `NamePage` shows or edits the birth date, use `birthSolarDate(birth.value)` for the Gregorian date: `birth.value.date` may now be a
  lunar date.
- Main bundle: +14.3 kB raw / +5.2 kB gzipped over Round 1 (lunar engine and data now reach the app through luck, plus the lunar
  field, the compare page and their messages). If B needs room, lazy-loading `ComparePage` is the next saving (the page registry is
  shared, so that is an integrator change).

### 9.6 Next for Dev A (Round 3, suggestions)

- Compare view: choose any two _module selections_ too (for example `days` against `minutes`), and a "compare to another birth"
  mode only if the owner asks.
- Accessibility pass over my components (labels, focus order, contrast of the diff colour) and the `zh-Hant` interface (M8).
- A convention-version field in share links (review R9) if the project goes public.
