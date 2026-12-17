# Dev B: plan, state, requests and answers

> Owner: Dev B. Only Dev B edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).
> The plan below was moved here from `docs/NEXT.md` when documents became per developer; its status lines are updated.

## Plan: details and acceptance criteria

1. **Characters: done in Round 1 (`tools/gen_chars.mjs`, Node, not `gen_chars.py`).** `build_elements.py` / `elements.json` do not exist in
   this repository (review R3); `gen_chars.mjs --elements elements.json` accepts the project owner's file as manual overrides
   (column `em`) whenever it is supplied. Sources are npm packages pinned in `tools/gen_chars.sources.json`: Kangxi strokes from
   `shunshi-kangxi-core` (a table derived from the Kangxi dictionary; `kRSKangXi` is not used), Unihan radical, modern strokes
   and pinyin, and three element columns (radical rule, third-party table, manual). Two cross-checks are recorded in `meta`: the
   pinyin agrees with Unihan for 92.7% of the characters (rare characters have several readings), and 99.2% of the Kangxi strokes
   are confirmed by a count derived from Unihan alone (175 unconfirmed characters are listed in `meta.strokesUnconfirmed`). Not
   done: polyphone alternatives (`kMandarin_8105`) and traditional-form folding (register [B-S3, B-S6](next-B.md)). Dev A's research in
   `docs/handoff-A/` is a second derivation to compare against ([B-Q3](next-B.md)).
2. **Name modules (engine done in Round 1, UI in Round 2: both delivered)**: `engine/name/` with its own registry. A score module returns `{ score 0-100, parts, flags, trace }` or
   `null` when an input is missing (then it is excluded and weights renormalize). Order: element fit (one module with a
   `mode` for "useful" and "balance", so they do not double-count), 音律, 避讳字, optional 三才五格 (off by default;
   school-selectable 81 table). Aggregation: weighted mean over enabled, computable modules.
3. **UI (done in Round 2)**: `NamePage`, `nameState.ts` registering a share hook (`name` is already parsed and bounded by
   `share/name.ts`), `Name*` components, per-character cards. Cards for the chart page go in `ui/cards/name*.tsx`.
4. **Suggest worker (M6; done in Round 2, numbers in `docs/design-B.md`)**: pre-filter the pool to about 500 characters (about 250k two-character pairs), then score in a
   Web Worker. A full 6,500 x 6,500 search (about 42M pairs) is infeasible. Benchmark with a script (not a unit test) and
   record numbers in `docs/design-B.md`. Target: top-N under 1 s.
5. **Interpretation data**: replace the simplified 调候 with the per-stem 穷通宝鉴 table (`source`, `school`, `reviewed` flag
   shown as a badge); build `test/fixtures/classic-cases.json` and calibrate `STRENGTH_BANDS` / `BORDERLINE`.
6. Tests: strokes against Unihan fixtures; every character has an element; the aggregator on hand-computed cases;
   mutation-check the aggregator and each module.

## State: what was delivered, and the patch order

| Round      | Patch (class)                                       | Content                                                                                                                                             | Verified on                                                                                                                                           |
| ---------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1          | `auspex-b-round1.patch` (B)                         | character data, name engine (registry, `element-fit`, `yinlv`, `taboo`, `wuge`), tests                                                              | applied in the tree `auspex_946299`                                                                                                                   |
| 1.1 and 2  | `auspex-b-code-r1.1-r2.patch` (B)                   | Kangxi stroke cross-check; GB 2312 lists; cached loader; suggest search, worker, benchmark; `NamePage`, `nameState.ts`, share hook, messages; tests | `auspex_946299` plus this patch: lint 195 files, typecheck, 510 tests, build                                                                          |
| docs       | `auspex-b-docs.patch` (B)                           | this file, `docs/design-B.md`, `docs/review-B-round2.md`, `data/PROVENANCE-B.md`, `tools/README-B.md`                                               | after `auspex-docs-restructure.patch`                                                                                                                 |
| 3, patch 1 | `auspex-b-round3-p1.patch` (B)                      | ten element schools for 101,984 characters; suggestions from given-name characters, no repeats; phone overflow on the name page; tests              | the uploaded baseline plus this patch: lint, typecheck, 595 tests, build (Node 22); Chromium at 375 and 1280 px                                       |
| 3, patch 2 | `auspex-b-round3-p2.patch` (B)                      | 1,302 character readings corrected; surname readings; tests                                                                                         | patch 1, `hotfiles.patch` and this patch: lint, typecheck, 618 tests, build (Node 22 and 24); Chromium at 375 px                                      |
| 3, patch 3 | `auspex-b-round3-p3.patch` (B)                      | 8105 list as default reading; every reading kept and selectable; tests                                                                              | the earlier patches and this one: lint, typecheck, 629 tests, build (Node 22 and 24); Chromium at 375 px                                              |
| 3, patch 4 | `auspex-b-round3-p4.patch` (B)                      | 22 Kangxi stroke counts corrected; compatibility ideographs folded; review of your Rounds 3 and 4 ([review](review-B-round3.md))                    | the earlier patches and this one: lint, typecheck, 640 tests, build (Node 22 and 24)                                                                  |
| 3, patch 5 | `auspex-b-round3-p5.patch` (B)                      | your readings report: defaults judged by the official dictionaries; lost readings restored; your acceptance test and score table                    | the earlier patches and this one: lint, typecheck, 662 tests, build (Node 22 and 24)                                                                  |
| 3, patch 6 | `auspex-b-round3-p6.patch` (B), `hotfiles-p6.patch` | 穷通宝鉴 table as a selectable 调候 method, shown on the chart card; labels in the hotfile                                                          | the earlier patches and this one: lint, typecheck, 672 tests, build (Node 22 and 24); the patch alone builds, only the option labels need the hotfile |
| 3, patch 7 | `auspex-b-round3-p7.patch` (B)                      | `auto` takes the schools in a fixed, shown order; the table lists and numbers them; wording of the third-party table corrected                      | the earlier patches and this one: lint, typecheck, 678 tests, build (Node 22 and 24); Chromium at 375 px                                              |
| 3, patch 8 | `auspex-b-round3-p8.patch` (B)                      | the "contested" mark means: 部首·扩展表 and 字义·字典网 differ; licence decision recorded                                                           | the earlier patches and this one: lint, typecheck, 681 tests, build (Node 22 and 24)                                                                  |
| 3, patch 9 | `auspex-b-round3-p9.patch` (B)                      | strength: decision not to fit thresholds, with a four-case sample and a comparison test                                                             | the earlier patches and this one: lint, typecheck, 683 tests, build (Node 22 and 24)                                                                  |

**Order:** `auspex-docs-restructure.patch` first (it creates the per-developer files), then the code patch and the docs patch in any
order. The code patch touches no document, so it applies before or after the restructure.

Measured on the tree above (Node 22): main bundle 165.0 kB raw / 70.9 kB gzipped before my patch, 202.8 / 84.0 after; lazy chunks:
characters 487.5 kB raw / 120.7 kB gzipped, worker 14.5 kB (cities, Dev A's, 408.2 / 196.1 kB). Design and benchmark: `docs/design-B.md`.

## Requests to Dev A

| ID   | Request                                                                                                                                                                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B-Q1 | Make `loadCities()` retryable: a rejected import must not be cached, and `PlaceSearch` must catch it so "Loading..." clears (evidence and a suggested fix: [B-R1](review-B-round2.md)).                                                                                  |
| B-Q2 | Add the provenance of `data/cities.json` and `data/lunar.json` to `data/PROVENANCE-A.md` ([B-R2](review-B-round2.md)).                                                                                                                                                   |
| B-Q3 | Run `docs/handoff-A/gen_chars.draft.py` and send, as an answer in `docs/next-A.md`, a per-column comparison with `data/chars.json` (Kangxi strokes, pinyin, polyphones). I review each disagreement; the confirmed errors go into an override table ([B-S5](next-B.md)). |
| B-Q4 | The chart page scrolls sideways by 64 px at 375 px width in English (the birth card: calendar select and lunar inputs; Chinese is fine). Present before my patch; seen in Chromium.                                                                                      |

B-Q1, B-Q2 and B-Q3 are answered in `docs/next-A.md`.

## Answers to Dev A's requests

Dev A's requests have no IDs (they predate the rule); they are cited by file and section.

| Request (in `docs/next-A.md`)                                                | Answer                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 7.2 and 9.5: break your code once                                            | Done with the code in hand: ten breakages (your seven and three of mine), each turned a named test red; the lunar calendar also passes a round trip over all 73,767 days. Details: [review-B-round2.md](review-B-round2.md). One real finding: [B-R1](review-B-round2.md).   |
| 9.5: use `birthSolarDate(birth.value)` if the name page shows the birth date | The name page reads neither the date nor the place; it reads `analysis` and `moduleEval` from `chartState.ts` only (through `nameChart` in `nameState.ts`).                                                                                                                  |
| 9.5: main bundle +14.3 kB, lazy-load `ComparePage`                           | No objection. With my patch the main bundle is 202.8 kB (84.0 gzipped); see [B-P1](next-B.md).                                                                                                                                                                               |
| 9.2: luck default `days`, exact 虚岁, `CONVENTIONS_VERSION` 3                | Agree, and my earlier recommendation of `days` (review-B-round1.md) is moot. Confirmed: `CONVENTIONS_VERSION` is 3 in the tree.                                                                                                                                              |
| 7.2: `docs/handoff/chars-data-sources.md` for `gen_chars.py`                 | Read. My generator is `tools/gen_chars.mjs` (npm sources, deterministic); your research is used for the comparison in [B-Q3](next-B.md).                                                                                                                                     |
| [A-Q1](next-A.md)                                                            | Done: the file is `review-B-round1.md` in the tree and the gate is green.                                                                                                                                                                                                    |
| [A-R1](review-A-round3.md)                                                   | Fixed in Round 3 patches 2, 3 and 5; see the report answer below.                                                                                                                                                                                                            |
| [A-R2](review-A-round3.md)                                                   | 22 corrected in Round 3 patch 4 (`data/chars-strokes.json`). Please do not apply the rest of the list: the derivation undercounts 禸 and some parts (者), and overcounts 𦣞 (熙 is 13, as in the table: zdic.net). Agreement of two Unihan derivations is not evidence here. |
| [A-R3](review-A-round3.md)                                                   | Done in Round 3 patch 3: every reading is selectable ([B-S3](next-B.md)).                                                                                                                                                                                                    |

### Your readings report (100 wrong, 179 choices)

- Your acceptance test is `test/data/chars-readings.test.ts`; your section 3 table is `test/golden/name-readings.test.ts`, with
  your "Corrected" values. All 100 group 1 characters now have a reading as default.
- The 11 disputed ones (and 墶) were not wrong: your own "valid readings" column has the old value. All are offered, as default or choice.
  The default stays the dictionary's (頻 pín, not bīn).
- Where the default is not your "standard reading": the list is unsure, is neutral, or has a reading no official dictionary
  has (呒 wǔ, 碡 dú). Check against kTGHZ2013 or kXHC1983, not `pinyin.txt`, which includes the list.
- 晟 stays chéng (the only reading in kTGHZ2013); shèng is selectable.

## Proposals to the integrator

| ID   | Proposal                                                                                                                                                                                                                                                              |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B-P1 | Load pages lazily in the shared page registry (`import()` per page, one chunk each): the main bundle grew from 165.0 to 202.8 kB raw with the name engine and page, and `ComparePage` is the other large one. I will measure the saving once the registry is changed. |
| B-P2 | Add `"bench": "vitest run --config bench/vitest.config.ts"` to `package.json` (the suggest benchmark is run by hand today).                                                                                                                                           |
| B-P3 | Apply `hotfiles.patch` (`biome.json`): lift `files.maxSize` for `data/**`. Biome's 1 MiB default only warns, but it then **skips** the file, so large data would go unchecked.                                                                                        |
| B-P4 | Optional: the build warns that the character chunk (510 kB since patch 3, name page only) and the rare-character chunk (826 kB, on demand) exceed Vite's 500 kB. Raising `build.chunkSizeWarningLimit` would also hide growth of app code, so I suggest leaving it.   |
| B-P5 | Apply `hotfiles-p6.patch` (`ModulesPanel.tsx`, `messages/chart.ts`, `explain.ts`): the labels of the new 调候 option and the explanation of its trace step. Without it the select shows the option names unlabelled.                                                  |

## Decisions needed from the project owner

| ID   | Decision                                                                                                                                                                                                                                                                                                                                                                                              |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B-D1 | **Received** as a multi-school table (no override file; `--elements` stays available). Original request: send the Python scorer's `elements.json` (and `build_elements.py`): `node tools/gen_chars.mjs --elements elements.json` merges it as manual element overrides, which win over everything else. Until then the element data is the radical rule plus a third-party table ([B-S4](next-B.md)). |
| B-D2 | Should the scoring selection (weights, parameters, veto mode) travel in share links? Today only the name does, and only with the birth data: `SharedName` is a frozen contract, so this would be a contract change ([B-S13](next-B.md)). Default: no.                                                                                                                                                 |
| B-D3 | **Decided** by the project owner (2026-12): the element table, including the two 字义 columns (Baidu Hanyu, 字典网), may be published.                                                                                                                                                                                                                                                                |
| B-D4 | **Decided** by the project owner: `auto` takes 部首·扩展表, then 字义·字典网, then 字义·百度汉语, then 字音声母, and the app shows that order.                                                                                                                                                                                                                                                        |
| B-D5 | **Decided** by the project owner (on the recommendation): the 调候 default stays `seasonal`; the 穷通宝鉴 table is selectable. Revisit after the table is reviewed.                                                                                                                                                                                                                                   |
| B-D6 | **Decided** by the project owner (on the recommendation): 甲申 keeps 庚 first, as both tables have it.                                                                                                                                                                                                                                                                                                |

## Own register (S): status

The register itself is in [review-B-round1.md](review-B-round1.md) (legacy IDs B1-B13, kept there unchanged); status is kept here.

| ID    | Legacy | Item                                                             | Status                                                                      |
| ----- | ------ | ---------------------------------------------------------------- | --------------------------------------------------------------------------- |
| B-S1  | B1     | `loadCharTable()` not cached                                     | done in Round 2 (`createCharLoader`: cached, retry after failure)           |
| B-S2  | B2     | lazy chunk size unmeasured                                       | done: 120.7 kB gzipped                                                      |
| B-S3  | B3     | one reading per character (polyphones)                           | done in Round 3 patch 3                                                     |
| B-S4  | B4     | element data quality                                             | done in Round 3: ten schools, selectable and shown per character            |
| B-S5  | B5     | unconfirmed Kangxi strokes                                       | partly done: 22 corrected, 154 still unconfirmed (need a dictionary check)  |
| B-S6  | B6     | no folding of variant forms                                      | done in Round 3 patch 4: compatibility ideographs; other forms have records |
| B-S7  | B7     | weights and penalties are conventions; 81/三才 grades unreviewed | open, by design; `wuge` stays off by default                                |
| B-S8  | B8     | flags not shown                                                  | done in Round 2                                                             |
| B-S9  | B9     | no messages and no explain                                       | done in Round 2                                                             |
| B-S10 | B10    | speed unmeasured                                                 | done in Round 2 (9 microseconds per name)                                   |
| B-S11 | B11    | four GB 2312 characters missing from the source table            | open, low; pinned by a test                                                 |
| B-S12 | B12    | no frequency data for the suggest ranking                        | partly done: pool limited to 217 given-name characters; no real frequencies |
| B-S14 | new    | scores saturate: thousands of names tie at 100                   | open: ties are now ordered by school backing and name use                   |
| B-S15 | new    | suggestions mix male and female names                            | open: the name source has both lists                                        |
| B-S16 | new    | strength thresholds are reasoned, not fitted to cases            | open, by decision (see `docs/design-B.md`); compare when the owner has data |
| B-S13 | B13    | selection not in share links                                     | open, waits for [B-D2](next-B.md)                                           |

## Next (Round 3)

Round 3 is delivered. Strength calibration was decided against for now, for the reasons in `docs/design-B.md`; the owner will compare
when there is enough data (`test/fixtures/classic-cases.json`, `test/golden/strength-cases.test.ts`).
