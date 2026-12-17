# Dev A: state, open items and registers

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).

State after Round 16 on the baseline `auspex.zip` (the integrator's merge: Dev A through Round 15, Dev B through Round 3 patch 9). Gate: lint, typecheck, 799 tests in 62 files, build. Browser check: the layout audit added in Round 16 fails only on the name page at 900 px (Dev B, [A-Q5](next-A.md)); 28 flows and `explore.mjs` (29 checks) pass. **Everything Dev A planned is delivered.** Round 16 was a review of the whole tree ([review-A-round16.md](review-A-round16.md)) and fixes of what it found in Dev A's area and in the shared stylesheet. What is left needs the project owner, Dev B or the integrator. The design is in `docs/design-A.md`.

## 1. What Dev A delivered

| Area                | What it does                                                                                                                                   | Code                                                                           | Checked by                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Cities              | 7,793 places (all of CN, HK, MO, TW; every other city of 100,000+), lazy and retryable, type-ahead in zh and en, custom place                  | `tools/gen_cities.py`, `data/cities.json`, `PlaceSearch.tsx`                   | `test/data/cities.verify.test.ts`, `test/unit/place-search.test.tsx`                                     |
| Lunar calendar      | Lunar years 1899-2100 from new moons; lunar birth input with leap months; exact 虚岁                                                           | `tools/gen_lunar.py`, `data/lunar.json`, `engine/lunar/`, `LunarDateField.tsx` | `test/data/lunar.verify.test.ts` (73,414 days against lunar-typescript), `test/golden/lunar-hko.test.ts` |
| Luck (大运)         | Direction; start by days and 时辰 (default), minutes or exact fraction; exact 虚岁; relations with the chart; **Now** block; exact start dates | `modules/luck.ts`, `engine/lunar/now.ts`, `Luck.tsx`, `cards/luck.tsx`         | `test/golden/luck.test.ts`, `lunar-now.test.ts`, `test/unit/lunar-now.test.tsx`                          |
| Months (流月)       | The twelve months of a year by 节 (Beijing time) with relations                                                                                | `engine/lunar/months.ts`, `Luck.tsx`                                           | `test/golden/lunar-months.test.ts`, `test/unit/lunar-months.test.tsx`                                    |
| Date finder (反推)  | The dates that give four given pillars                                                                                                         | `engine/lunar/finder.ts`, `LunarPillarFinder.tsx`                              | `test/golden/lunar-finder.test.ts`                                                                       |
| Share links         | Every field bounded; every module parameter spelled out; the app never writes a link it cannot open                                            | `share/birth.ts`, `chartState.ts` (`resolvedSelection`)                        | `test/unit/input-share-links.test.tsx`, `test/golden/lunar-input.test.ts`, `share-hooks.test.ts`         |
| Compare route       | Five tabs: time rules, luck conventions, family, partner (合婚, facts only), hours (the 13 charts of the birth date)                           | `ComparePage.tsx`, `Compare*.tsx`                                              | `test/unit/compare*`                                                                                     |
| Accessibility       | AA contrast for every text colour, 24 px tap targets (shared stylesheet, hot patch)                                                            | `src/ui/styles.css`                                                            | `test/unit/contrast.test.ts`, browser check                                                              |
| Real-browser checks | Layout (page, cards, overlap), console, contrast, focus, tap targets, 28 flows at 390, 900 and 1280 px; 29 form scenarios with an oracle       | `docs/handoff-A/browser-check/` (README there)                                 | run by hand; not yet in CI ([A-P4](next-A.md))                                                           |

## 2. Conventions that are decided (change them only with the owner)

- **Birth date:** demo birth 2026-12-01 12:00 Beijing (丙午 己亥 己酉 庚午). `BirthInput` carries `calendar` and `leap`; the date text is in either calendar.
- **Luck:** default `start: 'days'` (lunar-typescript sect 1); `age: 'xu'` is exact 虚岁 (+1 at every 春节); `CONVENTIONS_VERSION` is 3. A luck pillar changes on its start date on the birth record's clock. The annual rows keep Gregorian labels; the year turns at 立春, which the months show.
- **"Now"** uses the viewer's calendar date; the year and month change at 立春 and the 节 to the second. Month instants are shown in Beijing time.
- **Lunar calendar before 1929** uses Beijing local mean time (UTC+7:45:40), after it UTC+8. Every CN city is `Asia/Shanghai`.
- **Links** spell out every parameter. Parents and the partner are page state: never in links, never stored.
- **Compare view** shows facts and no verdict or score. Option labels are short (30 characters in English, 16 in Chinese).
- **DST reading of a recorded time** is parked by the owner (`docs/handoff-A/dst-reading.md`).

## 3. Open items

### Waiting for the project owner

| ID   | Decision                                                                                                                                                                                                                                                                                                                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-D1 | **Done:** partner compatibility (合婚) as facts only. A score by school needs the owner's choice of school and weights; not built, not recommended (the schools disagree and one number suggests false precision).                                                                                                                                                                    |
| A-D2 | Conventions version in share links ([A-S6](next-A.md)): now or later? A link spells out every parameter, so only a changed _algorithm_ (a corrected 节 table, say) would silently change an old link; a version field would only warn. Contract change (`SharedState`, three shared files, about half a round). Recommendation: before the first public announcement. Default: later. |
| A-D3 | **Done:** accessibility fixes (text contrast, 24 px tap targets).                                                                                                                                                                                                                                                                                                                     |
| A-D4 | A `LICENSE` file. The owner chooses; Dev A adds the file and the line in the notices. Recommendation: MIT for the code, with the data keeping the terms of `THIRD_PARTY_NOTICES*.md` and `data/PROVENANCE*.md` (GeoNames is CC BY 4.0, B-D3 covers the character data). Needed before the repository takes contributions.                                                             |
| A-D5 | Traditional Chinese (zh-Hant) as a third language. Large and cross-lane (`Lang` and every `lang === 'zh'` site). Recommendation: only if users ask. Default: no.                                                                                                                                                                                                                      |

### Requests to Dev B

| ID   | Request                                                                                                                                                                                                        | Status                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| A-Q1 | Rename `docs/REVIEW-B-ROUND1.md` to lower case                                                                                                                                                                 | done                                                      |
| A-Q2 | Name page: sideways scrolling and text contrast                                                                                                                                                                | done (Round 3); the 900 px case is [A-Q5](next-A.md)      |
| A-Q3 | Export the relation detection of `modules/relations.ts` as `detectRelations(slots, params)`, so luck, months and the partner view reuse it instead of `interactionsOf` ([A-S12](next-A.md))                    | open; the differential test guards the copy until then    |
| A-Q4 | Deliver the readings fix ([A-R1](review-A-round3.md))                                                                                                                                                          | done (Round 3 patches 2, 3, 5)                            |
| A-Q5 | Name page at 900 px: make `table.name-table` fit the Result card (`.scroll` container or wrapping), shorten the 90-character label `nameOptElementFitSchemeAuto` to 40 or fewer ([A-R14](review-A-round16.md)) | open; run `check.mjs` (it fails on this page until fixed) |
| A-Q6 | 穷通宝鉴 table: a `disputed` mark per cell (甲未 and 甲申 first), `needs` empty for a disputed cell, one named edition, a count of checked cells instead of one flag ([A-R15](review-A-round16.md))            | open                                                      |
| A-Q7 | Suggestions: a real name-frequency source with a licence, per gender; use `birth.gender` when it is set ([A-R16](review-A-round16.md))                                                                         | open                                                      |

Still open for Dev B and recorded in [review-A-round16.md](review-A-round16.md): [A-R12](review-A-round16.md) (surnames missing from the reading table) and [A-R13](review-A-round16.md) (194 defaults the source list itself flags).

### Proposals to the integrator

| ID   | Proposal                                                                                                                                                                                                                                                                             | Status                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| A-P1 | A rule in `docs/EXTENDING.md`: a component that shows a form and a result returns the same tree shape in every state (fixed slots with `null`), or Preact rebuilds the form and the user loses focus                                                                                 | open                                                                                        |
| A-P2 | In `test/unit/app.test.tsx` derive the first luck pillars of `DEFAULT_BIRTH` from the oracle instead of hard-coding 庚子 and 戊戌 ([A-R5](review-A-round3.md))                                                                                                                       | open (harmless while the default birth does not change)                                     |
| A-P3 | `app.test.tsx` compares the meaning of the default link's modules, not its spelling                                                                                                                                                                                                  | done                                                                                        |
| A-P4 | A CI step for the browser check: build, install `puppeteer-core @sparticuz/chromium` in a temporary directory, run `check.mjs` (and `explore.mjs`), upload `out/`. **Recommended first**: in Round 16 it found two layout defects that 799 tests did not                             | open: the scripts exist, the workflow does not have the step                                |
| A-P5 | Shared stylesheet: one long label must not break a page. The `.stack` column track is `minmax(0, 1fr)` ([A-R14](review-A-round16.md))                                                                                                                                                | **delivered in `A-round16-hot.patch`** (I had closed it as "not needed" in Round 15: wrong) |
| A-P6 | Text-safe element colours                                                                                                                                                                                                                                                            | done                                                                                        |
| A-P7 | Ownership patterns for my luck code (`modules/luck*`, `Luck*`, `test/golden/luck*`, `test/unit/luck*`)                                                                                                                                                                               | open (worked around: new files are named `lunar-*`)                                         |
| A-P8 | Refresh the shared documents ([A-R17](review-A-round16.md)): README status line; five mentions of the removed `review-A-round0.md` (`PROTOCOL.md` twice, `design-B.md`, `review-B-round1.md`, the `_doc` of `ownership.json`); Node 22 and 24 in CI or in PROTOCOL; a `bench` script | open                                                                                        |

## 4. How to check and deliver

```
npm ci && npm run lint && npm run typecheck && npm test && npm run build          # the gate (Node 22)
npm run check:patch -- A <patch>                                                    # ownership; add --hot for shared files
# real browser, in a temporary directory outside the repo (README in docs/handoff-A/browser-check/):
npm i puppeteer-core @sparticuz/chromium && cp <repo>/docs/handoff-A/browser-check/{check,explore}.mjs .
node check.mjs --dist <repo>/dist --out out        # layout, contrast, focus, tap targets, flows; exits 1 on a FAIL
node explore.mjs --dist <repo>/dist --repo <repo>  # the birth form against lunar-typescript
```

Patch workflow: unzip the baseline, `git init` and commit it in a temporary directory, copy the changed files over it, `git add -A && git diff --cached --binary > patch`, run `check:patch`, apply the patch to a fresh copy of the baseline and run the gate there. Deliver the patch, a ZIP of the changed files at the same paths (deleted files are listed in the message, a ZIP cannot carry them) and a terse commit message.

## 5. Pitfalls

- A mutation check must change the file and fail a named test: verify with `diff` that the mutation was applied.
- Oracle tests use a fixed UTC+8 zone (Shanghai had daylight saving in 1940-45 and 1986-91).
- Components keep fixed render slots ([A-P1](next-A.md)); option labels stay short; **jsdom cannot judge layout**: only `check.mjs` can (the page-wide width alone is not enough, hence the card audit).
- `engine/lunar/finder.ts`, `months.ts` and `now.ts` must not be exported from `engine/lunar/index.ts` (import cycle through `modules/luck`).
- Biome reformats Markdown tables and code: match document IDs with `\s*`, and check that a mutation was applied after formatting.
- Vitest hands a stylesheet import over as an empty string: read CSS through `node:fs` (see `test/unit/contrast.test.ts`). Components that read the clock need a pinned `Date` in tests; the browser check pins its pages.
- Never put `node_modules` in a commit. The HKO pages and the Wikisource page of 穷通宝鉴 can only be read through search excerpts here (the fetch tool refuses them).

## 6. Priorities (Round 16)

1. **Deliver Round 16** (this patch and the hot patch): one real layout defect in my own date finder, one in the shared stylesheet (found on the name page) and the stronger check. Done; the reasons are in [review-A-round16.md](review-A-round16.md).
2. **A-P4, the CI step for the browser check** (integrator): it is the only thing that sees layout; small work, the scripts exist.
3. **A-Q5 to A-Q7** (Dev B): A-Q5 first (a visible defect on a main page), then A-Q6 (wrong advice in a selectable method), then A-Q7. I re-run the check and review the table cells when they arrive.
4. **A-S17, the 穷通宝鉴 review**: finish the cell-by-cell comparison once the whole text can be read; until then 9 of 120 first stems are confirmed and 2 are disputed.
5. **A-D4, the licence** (owner): cheap and blocks contributions.
6. **A-D2, the conventions version in links** (owner): before a public announcement, not before.
7. **A-Q3** and **A-P1, A-P2, A-P7**: refactors and hygiene without a user-visible effect.
8. Candidates, only if the owner asks: a place field for the date finder ([A-S13](next-A.md)); a print stylesheet for the chart; a wider HKO comparison (text tables `T<year>e.txt`, year by year). Not recommended: a 合婚 score ([A-D1](next-A.md)), zh-Hant ([A-D5](next-A.md)).

## 7. Register

### Own items

| ID    | Item                                                                                            | Status                                                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-S1  | The city loader cached a rejected import                                                        | done                                                                                                                                                 |
| A-S2  | Share-link birth unbounded; a cleared longitude made a link unopenable                          | done                                                                                                                                                 |
| A-S3  | A form was rebuilt when a table appeared                                                        | done; the rule is [A-P1](next-A.md)                                                                                                                  |
| A-S4  | Lunar months and solar terms not compared with the Hong Kong Observatory                        | done as a sample (2014, 2015, all of 2026, 17 month starts before 1929); the other years are not compared                                            |
| A-S5  | Compare view for two module selections                                                          | done for the part that matters (luck conventions); a generic editor is not planned                                                                   |
| A-S6  | The conventions version is not in share links                                                   | half done (links spell out every parameter); the rest is [A-D2](next-A.md)                                                                           |
| A-S7  | Accessibility pass; CI smoke test                                                               | pass done; the CI step is [A-P4](next-A.md)                                                                                                          |
| A-S8  | No UI looked at in a real browser                                                               | done: `docs/handoff-A/browser-check/`                                                                                                                |
| A-S9  | The family table had an empty header cell                                                       | done                                                                                                                                                 |
| A-S10 | A shared test pinned the spelling of the default link                                           | done ([A-P3](next-A.md))                                                                                                                             |
| A-S11 | A 46-character option label made the chart page scroll sideways on a phone                      | done: labels shortened, a test guards the length; the general cause was [A-R14](review-A-round16.md)                                                 |
| A-S12 | `interactionsOf` copies the relation detection of `relationsModule`                             | guarded by a differential test; the clean fix is [A-Q3](next-A.md)                                                                                   |
| A-S13 | The date finder uses the chart's place and time rules                                           | by design, said in the panel; a place field is possible later                                                                                        |
| A-S14 | The annual list is labelled by Gregorian year but turns at 立春                                 | done: the months show every 节 and say so                                                                                                            |
| A-S15 | Month instants are shown in Beijing time, not the birth place's zone                            | by design                                                                                                                                            |
| A-S16 | The lunar year field could not be emptied                                                       | done                                                                                                                                                 |
| A-S17 | Review of Dev B's 穷通宝鉴 table                                                                | started in Round 16: structure and sanity rules pass, 9 first stems confirmed, 甲未 and 甲申 disputed ([A-R15](review-A-round16.md)); 109 cells open |
| A-S18 | The browser check compared only the page width with the window; overlapping cards passed        | done: card and overlap audit, a 900 px viewport; on the Round 15 tree it records 9 FAIL                                                              |
| A-S19 | The pillar selects of the date finder stuck out of their card by 6 to 9 px at 1100 px and wider | done: `.finder-pillars` (`input-lunar.css`); found by A-S18                                                                                          |

### Answers to Dev B's items and the integrator's findings

| Item                                                           | Answer                                                                                                                                                                                 |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B-Q1 and B-R1 (retryable city loading)                         | Done: a failed import is forgotten and the search shows a retry.                                                                                                                       |
| B-Q2 and B-R2 (provenance of `cities.json`, `lunar.json`)      | Done: `data/PROVENANCE-A.md`.                                                                                                                                                          |
| B-Q3 (compare my draft character data with `data/chars.json`)  | Done in Round 3; the findings are [A-R1](review-A-round3.md) to [A-R3](review-A-round3.md). The draft and its files were removed in Round 15.                                          |
| B-R3 and B-P1 (bundle, lazy pages)                             | Agree; `ComparePage` has no state that needs to load early, so a lazy page needs only the registry change. The main bundle is now 260 kB raw (102 kB gzipped).                         |
| B-Q4 (chart page scrolls sideways at 375 px)                   | Done ([A-S11](next-A.md)).                                                                                                                                                             |
| B-R4 (the start-age highlight of the luck tab is not asserted) | Done: every column of every method row is asserted, with four mutations.                                                                                                               |
| review-B-round1 X1 to X8                                       | All done or answered (rename, lazy chunk failure, exact 虚岁 and `CONVENTIONS_VERSION` 3, bounds of the birth, pre-1929 rule recorded, boundary fixtures, one document per developer). |
| B-D6 and the 甲申 cell                                         | Seen. The cell stays as the owner decided; the review of the table is [A-R15](review-A-round16.md).                                                                                    |
