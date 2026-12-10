# Work split, protocol and next steps (after Round 0)

Two developers work in parallel: **Dev A** and **Dev B**. The integrator (the author of Round 0) owns the shared
files and merges. This file is the single source of truth for who does what; it is updated at the end of every round.

**Last update: Dev A and Dev B, end of Round 1. Dev A: section 7 (state, patch order, what Dev B should cross-check). Dev B:
section 9 (state, positions on the open points, cross-check status). Review findings: `docs/REVIEW-ROUND0.md` (Dev A's review of
the baseline) and `docs/REVIEW-B-ROUND1.md` (Dev B's review of Dev A's Round 1 and register of Dev B's own bugs).**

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

Contract changes: none in Round 1. Proposed for Round 2 (Dev A needs them, integrator applies): see section 7.3. Dev B's Round 1 changed no contract.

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

### 7.3 Round 2 for Dev A: contract changes the integrator must apply first

Lunar input needs `BirthInput` and the share format to carry a calendar choice. Spec (additive, bounded):

- `BirthInput.calendar?: 'solar' | 'lunar'` and `BirthInput.leap?: boolean` (optional, default solar). When `calendar` is `lunar`,
  `date` holds the **lunar** date `YYYY-MM-DD` (month 1-12, day 1-30) and `leap` says whether the month is the leap month; Dev A's
  `chartState.ts` converts to a Gregorian date with `lunarToSolar` before calling `analyze()`, so `analyze()` and `AnalysisInput`
  do not change.
- `SharedBirth.calendar?` / `leap?` parsed in `engine/share/birth.ts` (A-owned) with the same bounds as the other fields; update
  `test/unit/contracts.test.ts`.
- Then (A-owned): lunar date fields in `InputPanel`, month-existence validation with messages, exact 虚岁, the compare view.

### 7.4 Decisions that need the project owner

- Default luck start method (`minutes` vs `days`): see `docs/REVIEW-ROUND0.md`, R5.
- Whether the default demo birth should move out of China's DST era now (R1) or wait for the DST reading.

## 8. Proposals to the integrator (all in `docs/REVIEW-ROUND0.md`)

R1 DST reading (spec in `docs/handoff/dst-reading.md`), R4 message keys and explain templates by convention (removes the shared
edits every new module needs), R6 `ownership.test.ts` should ignore generated files, R5 convention-version bump if the luck
default changes.

## 9. State after Round 1 (Dev B)

### 9.1 What was delivered, and the patch order

Three patches on top of the Round 0 baseline, in this order (each has a ZIP of the changed files):

1. `auspex-b-round1.patch`: character data, the name engine, tests, docs (`npm run check:patch -- B` -> OK, no shared file).
   Its hunks for `docs/DESIGN.md`, `docs/NEXT.md` and `tools/README.md` conflict with Dev A's edits of the same files:
   use patch 3 instead of those hunks, and delete any `*.rej` files.
2. `auspex-b-round1.1.patch`: B-owned files only. The Unihan-derived cross-check of the Kangxi strokes (generator, `meta`, tests).
3. `auspex-b-docs-fix.patch` (also as full merged files): the three documents merged on top of Dev A's versions, plus the new
   `docs/REVIEW-B-ROUND1.md`.

Contents: see `docs/DESIGN.md`, "Dev B". API for the NamePage (Round 2), all from `src/engine/name`:

```ts
const table = await loadCharTable();                                   // lazy: 20,778 characters
const chart = nameChartFrom((id) => ev.results[id]?.value ?? null);   // ev = evaluate(...) of the chart
const r = buildNameContext({ surname: '李', given: '沐宸' }, table, chart, ['宸']);   // the last argument: characters to avoid
if (r.ok) scoreName(r.ctx, DEFAULT_NAME_SELECTION);   // { total, modules, skipped, flags, capped, trace }
```

Acceptance (section 4, Dev B items 1-2): every feature has an independent oracle (strokes: 35 worked by hand plus the Unihan-derived
count; 五格, 三才 and 数理五行: an independent library on random cases; modules: hand-computed expectations) and was broken on
purpose (24 breakages, each turned a named test red). Gate on Node 22 and 24: lint, typecheck, 364 tests (+3 in patch 2),
`verify:data`, build.

### 9.2 Positions on the open points of section 7 and `docs/REVIEW-ROUND0.md`

- **R1 (DST reading): reproduced** (`analyze` on 1990-06-15 12:00 gives `localMs - utcMs = 9 h`; 1995-06-15 and 2024-06-15 give 8 h).
  Proposed spec for the integrator (checked in a prototype that is not in the repo): a rule `dst: 'auto' | 'ignore' | 'force'`,
  default `auto`. `ignore`: the recorded clock is standard time (instant = local - standard offset), `force`: it is DST (instant =
  local - standard offset - 1 h); gaps and overlaps cannot arise in either. Test: Shanghai 1988-07-01 12:00 is 03:00 UTC with
  `auto`, 04:00 UTC with `ignore`. A new rule field needs the conventions-version bump. Dev B has no preference between moving the demo
  date and waiting for the reading.
- **R4 (keys by convention): agreed, and Dev B will follow it now.** Module ids are kebab-case (`element-fit`), so the convention needs
  one more rule: PascalCase of the id (`ElementFit`). Dev B's message keys will be `nameMod<Module>`, `nameParam<Module><Param>`,
  `nameOpt<Module><Param><Option>`, `nameFlag<Flag>`, `nameSkip<Reason>`, with `explain` templates in the feature file. If the
  integrator implements the convention, the name page can reuse the generated controls: the name modules' `params` use the same
  schema type (`AnySpec`).
- **R5 (luck default): recommendation `days`.** `lunar-typescript`'s `getYun(gender, sect = 1)` defaults to the day-and-时辰 count
  (checked in its source), the traditional rule is stated in those terms (3 days = 1 year, 1 day = 4 months, 1 时辰 = 10 days), and
  users will compare with other apps. `minutes` stays as the precise option. This reverses the M4 default, which Dev B chose for
  precision. The owner decides; if `days` wins, bump `CONVENTIONS_VERSION` in the same round.
- **Rule for every convention change:** a change that alters the result for the same input and the same parameters (a new default,
  exact 虚岁 for `age: 'xu'`) needs a `CONVENTIONS_VERSION` bump, because an old share link would otherwise silently show another
  chart. The profile ID hashes parameters, not outputs.
- **7.3 (`BirthInput.calendar`, `leap`): no objection.** The NamePage does not read them.
- **R6:** nothing from Dev B lands in the working tree (the Node cache is in `$TMPDIR`).

### 9.3 Cross-check of Dev A's Round 1: status

- **Not done: the protocol's "break the code once".** Dev B has no copy of Dev A's tree (only the documents). The integrator should
  hand Dev B the Round 1 tree (Round 0 + `A-round1.patch` + `A-hotfiles.patch`), or Dev A attaches it to the next baseline ZIP.
  At the start of Round 2 Dev B applies it, runs the gate and breaks the three suggested places of section 7.2.
- **Done from the documents and from this sandbox:** R1 reproduced; the claim that `getYun` defaults to sect 1 confirmed; the
  Unihan question of R3 answered for Dev B's data (Kangxi strokes do not come from Unihan; cross-check above). The remaining
  findings and questions for Dev A are X1-X8 in `docs/REVIEW-B-ROUND1.md`.
- **Two derivations of the character data now exist.** Dev B's `gen_chars.mjs` is the pipeline that ships; Dev A's draft in
  `docs/handoff/` is a second, independent derivation. Round 2 task for both: Dev A runs the draft and sends a per-column
  comparison with `data/chars.json` (Kangxi strokes, pinyin, polyphones); Dev B reviews each disagreement. Disagreements that
  are errors in `chars.json` go into a small override table (B5).

### 9.4 Next for Dev B (Round 2)

`NamePage`, `nameState.ts` with `registerShareHook`, `messages/name.ts` and `explain` templates, the suggest worker with a benchmark,
then B1 (cache `loadCharTable`), B2 (measure the lazy chunk), B3 (polyphones), B5 (stroke overrides). Details and severities:
`docs/REVIEW-B-ROUND1.md`.
