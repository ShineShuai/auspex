# Work split, protocol and next steps (after Round 0)

Two developers work in parallel: **Dev A** and **Dev B**. The integrator (the author of Round 0) owns the shared
files and merges. This file is the single source of truth for who does what; it is updated at the end of every round.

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

Contract changes: (none yet)

## 4. Rounds

| Round | Dev A                                                                                                               | Dev B                                                                                                   | Done when                                                                        |
| ----- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 0     | Generators and data checks only (`gen_cities.py`, `gen_lunar.py` with tests against lunar-typescript): no hot files | Name engine core without UI                                                                             | Round 0 (this baseline) is applied by both                                       |
| 1     | M5a: cities dataset, lazy search UI. M7 engine core: `engine/lunar/`                                                | M5b engine: `chars.json`, element fit, 音律, 避讳字, optional 三才五格, aggregator, `share/name.ts` use | Both merge cleanly; every feature has an independent oracle and a mutation check |
| 2     | Lunar input UI, exact 虚岁 in luck, compare view                                                                    | `NamePage`, `nameState.ts` (+ `registerShareHook`), M6 suggest worker with a benchmark                  | End-to-end test: city, lunar date, chart, name score, share link round trip      |
| 3     | zh-Hant, a11y pass, candidate-hour list, luck day-and-时辰 method, CI smoke test                                    | Per-stem 调候 table (reviewed flag), strength calibration on `classic-cases.json`                       | Gate green on Node 22 and 24; this file updated                                  |

### Dev A: details and acceptance criteria

1. **Cities (`gen_cities.py`)**: GeoNames `cities15000` to `data/cities.json` (`{ meta, rows }`, deterministic, under ~400 kB
   gzipped; CC BY 4.0 attribution in the Learn page and `THIRD_PARTY_NOTICES.md`). **China rule:** every CN row gets
   `tz = 'Asia/Shanghai'` (IANA says `Asia/Urumqi`, UTC+6, but birth records use Beijing time; the engine uses the true
   longitude for solar time). Lazy-load with `import()`; type-ahead in zh and en; keep the `custom` longitude entry; main
   chunk grows by at most ~2 kB. Tests: every `tz` passes `isValidTimeZone`; lat/lon ranges; unique ids; all CN rows
   use `Asia/Shanghai`; a 20-city snapshot.
2. **Lunar (`gen_lunar.py`, `engine/lunar/`)**: new moons at UTC+8 with the 无中气 leap rule; validate against
   `lunar-typescript` (`Lunar.fromYmd`, leap months, 1900-2100) and, if you can fetch it, the HKO table. Flag dates before
   1929 (different standard meridian). `BirthInput` gets `calendar` and `leap` (extend `SharedBirth` the same way, bounded).
3. **Luck**: make `age: 'xu'` exact (虚岁 changes at 春节) once lunar data exists; later add the day-and-时辰 start method
   (lunar-typescript `sect 1`) as a third `start` value. Keep the differential test in `test/golden/luck.test.ts`.
4. **Compare view**: two `RuleProfile` + module selections for one birth, keyed by `profileId`. **Candidate-hour list**:
   `analysis.candidates` already holds clock + four pillars per 时辰.
5. M8: zh-Hant (typed message files per language), a11y pass, LICENSE file, a CI smoke test of the built site.

### Dev B: details and acceptance criteria

1. **Characters (`gen_chars.py`)**: reuse the Python scorer's `build_elements.py` / `elements.json` (Unihan-based, at least
   5000 characters). Per character: strokes (Kangxi and modern; `kTotalStrokes` can hold two values), pinyin and tone
   (`kMandarin`), element with `source: radical | wuyin | manual`, variants. Lazy-load. Provenance in
   `data/PROVENANCE.md`.
2. **Name modules**: `engine/name/` with its own registry. A score module returns `{ score 0-100, parts, flags, trace }` or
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
