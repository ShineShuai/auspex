# Dev A: state and open items

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).

State: the merged tree (Dev A through the Round 25 work, Dev B through patch 14, Dev C's name-fit) plus the patch
of this round. How Dev A's parts work and why: `docs/design-A.md`. Per-feature history lives in the commits, not here.

## 1. What Dev A owns

| Area               | Code                                                                                                                                         | Checked by                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Cities             | `tools/gen_cities.py`, `data/cities.json`, `PlaceSearch.tsx`                                                                                 | `test/data/cities.verify.test.ts`, `test/unit/place-search.test.tsx` |
| Lunar calendar     | `tools/gen_lunar.py`, `data/lunar.json`, `engine/lunar/`, `LunarDateField.tsx`                                                               | `test/data/lunar.verify.test.ts`, `test/golden/lunar-hko.test.ts`    |
| Export             | `engine/export.ts`, `i18n/summary.ts`, `cards/export.tsx`, `ExportCard.tsx`, `PrintHead.tsx`, print rules in `styles.css`: JSON, text, print | `test/unit/export.test.tsx`, browser check flow "print"              |
| Pillar extras      | `modules/extras.ts`, `cards/extras.tsx`, `Extras.tsx`: 纳音, 空亡, 十二长生 (星运, 自坐), 胎元, 命宫                                         | `test/golden/extras.test.ts`, `test/unit/extras-card.test.tsx`       |
| Luck, months, now  | `modules/luck.ts`, `engine/lunar/months.ts`, `now.ts`, `Luck.tsx`                                                                            | `test/golden/luck.test.ts`, `lunar-months`, `lunar-now`              |
| Date finder        | `engine/lunar/finder.ts`, `LunarPillarFinder.tsx`                                                                                            | `test/golden/lunar-finder.test.ts`                                   |
| Share links        | `share/birth.ts`, `chartState.ts` (`resolvedSelection`)                                                                                      | `test/unit/input-share-links.test.tsx`, `share-hooks.test.ts`        |
| Compare route      | `ComparePage.tsx`, `Compare*.tsx`, `engine/lunar/tiaohouCompare.ts`; tabs: time rules, luck, family, partner (facts only), hours, 调候       | `test/unit/compare*`, `test/golden/lunar-tiaohou.test.ts`            |
| 穷通宝鉴 edition   | `src/data/tiaohouEdition.json` (the one copy; the engine and the compare tab both read it)                                                   | `test/golden/strength-tiaohou-disputed.test.ts`                      |
| Real-browser check | `docs/handoff-A/browser-check/` (README there)                                                                                               | CI step in `.github/workflows/ci.yml`                                |

## 2. Conventions that are decided

- Demo birth 2026-12-01 12:00 Beijing (丙午 己亥 己酉 庚午). `BirthInput` carries `calendar` and `leap`.
- Luck: `start: 'days'` by default; `age: 'xu'` is exact 虚岁 (+1 at every 春节). Month instants are shown in Beijing time.
- Lunar calendar before 1929 uses Beijing local mean time (UTC+7:45:40), from 1929 UTC+8. Every CN city is `Asia/Shanghai`.
- Links spell out every module parameter (`resolvedSelection`) and carry `conventions`, the version of these conventions; a link from
  another version shows a notice (`ConventionsNotice`) until the first edit. Parents and the partner are page state, never in links.
- The compare view shows facts, no verdict or score. Option labels are short (30 characters in English, 16 in Chinese).
- 调候 default is the 穷通宝鉴 table (`CONVENTIONS_VERSION` 5); the simple method stays selectable. A cell where two sources
  differ asks for nothing. 9 cells were settled by reading the full text (甲申 甲戌 庚寅 甲丑 乙未 丁寅 己申 己酉 己戌),
  3 stay disputed because the book itself names both orders (丁亥, 辛午, 辛子).
- Export: the JSON (`format: 'auspex-chart'`, `version: 1`) holds the input, rules, resolved module settings, every module value
  and the full receipt, with the conventions version and the profile ID: a result can be checked elsewhere. It is made in the
  browser on a click; nothing is sent. Paper shows the cards only, in light colours, under a header with the birth and the profile.
- Pillar extras: a yin stem runs its 十二长生 backward (阴阳顺逆); 戊 and 己 are born with 丙 and 丁 (火土同宫) unless the
  setting says 壬 and 癸 (水土同宫). Only 胎元 and 命宫 are shown: 身宫 has no second source to check it against, and 神煞 lists differ
  by school. The 命宫 needs the hour.
- DST reading of a recorded time is parked by the owner (`docs/handoff-A/dst-reading.md`).

## 3. Open items

### Project owner

| ID   | Decision                                                                                                                                                                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-D1 | Done: partner compatibility (合婚) as facts only. A score needs a school and weights; not built.                                                                                                                                                                          |
| A-D2 | Done: share links carry `conventions` (the `CONVENTIONS_VERSION` that made them); a link from another version shows a notice until the first edit. Links from before it have no version and show no notice. Bump the version whenever a default or a calculation changes. |
| A-D3 | Done: accessibility fixes.                                                                                                                                                                                                                                                |
| A-D4 | Done: `LICENSE` (MIT, holder "the auspex repository owner"; put the GitHub account name there when you want it). Data keeps its own terms.                                                                                                                                |
| A-D5 | Traditional Chinese (zh-Hant). Large and cross-lane. Recommendation: only if users ask. Default: no.                                                                                                                                                                      |
| A-D6 | Default of the name element fit: `coverage` exists (Dev C), the default stays `useful`. Recommendation: switch only after you have looked at five names.                                                                                                                  |
| A-D7 | Done: the table is the default 调候 method. To undo: `default` of `method` in `modules/tiaohou.ts` and `CONVENTIONS_VERSION`.                                                                                                                                             |

### Dev B

| ID    | Request                                                                                                                                                                                                                                                                                                          | Status                                                                                                             |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A-Q1  | Rename `REVIEW-B-ROUND1.md` to lower case                                                                                                                                                                                                                                                                        | done                                                                                                               |
| A-Q2  | Name page: sideways scrolling and text contrast                                                                                                                                                                                                                                                                  | done                                                                                                               |
| A-Q3  | Withdrawn (wrong addressee): the relation detector is shared; see A-P9                                                                                                                                                                                                                                           | done                                                                                                               |
| A-Q4  | Deliver the readings fix (A-R1)                                                                                                                                                                                                                                                                                  | done                                                                                                               |
| A-Q5  | Name page between 768 and 900 px                                                                                                                                                                                                                                                                                 | done                                                                                                               |
| A-Q6  | Rule the 12 cells of the 穷通宝鉴 table that differ from the edition                                                                                                                                                                                                                                             | done as far as the text allows: disputed in patch 12; 9 settled in this round, 3 left (the book names both orders) |
| A-Q7  | A real name-frequency source with a licence                                                                                                                                                                                                                                                                      | done                                                                                                               |
| A-Q8  | Point links at the review file                                                                                                                                                                                                                                                                                   | done (the files are gone)                                                                                          |
| A-Q9  | Three sentences sit in a pill (`spreadFlips`, `strengthBorderline` in `Strength.tsx`, `nameCapped` in `NameResult.tsx`): say `<p class="note warn">`; then Dev A removes the three selectors from the stylesheet                                                                                                 | open                                                                                                               |
| A-Q10 | Name element fit by coverage                                                                                                                                                                                                                                                                                     | done (Dev C, at the owner's request)                                                                               |
| A-Q11 | Take over the day-master strength bands (`strength.ts`, `spread.ts`, `Strength.tsx`, `fuyi.ts`, `Useful.tsx`)                                                                                                                                                                                                    | in the tree; Dev B's review not confirmed                                                                          |
| A-Q12 | Say what the simple 调候 does                                                                                                                                                                                                                                                                                    | done in this round (label, hint line, no "unreviewed" badge)                                                       |
| A-Q13 | Four lines in your files still say the edition is in `data/tiaohou.json` (`classic.edition`) and that 12 cells are disputed (it is 3 now): `design-B.md`, `next-B.md` (A-R15 row), `data/PROVENANCE-B.md`, `THIRD_PARTY_NOTICES-B.md`. It is `src/data/tiaohouEdition.json` now; 3 cells are disputed, 9 settled | open                                                                                                               |

### Integrator

| ID    | Proposal                                                                                                                     | Status                                                                                                                                                         |
| ----- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-P1  | `docs/EXTENDING.md`: a component with a form and a result keeps the same tree shape in every state                           | done in this round                                                                                                                                             |
| A-P2  | `test/unit/app.test.tsx` derives the first luck pillars of `DEFAULT_BIRTH` from lunar-typescript                             | done in this round                                                                                                                                             |
| A-P3  | `app.test.tsx` compares the meaning of the default link, not its spelling                                                    | done                                                                                                                                                           |
| A-P4  | CI browser check (Node 24)                                                                                                   | done in this round: green on the merged tree (0 FAIL, 28 flows, 11-width sweep, 29 of 29 form scenarios), so `continue-on-error` is removed; not run on GitHub |
| A-P5  | Shared stylesheet: tracks shrink (`minmax(0, 1fr)`, `minmax(min(320px, 100%), 1fr)`)                                         | done                                                                                                                                                           |
| A-P6  | Text-safe element colours                                                                                                    | done                                                                                                                                                           |
| A-P7  | Ownership patterns for the luck code                                                                                         | withdrawn: every luck and lunar file is already Dev A's (checked with `tools/ownership.ts`)                                                                    |
| A-P8  | Refresh the shared documents (README status, Node matrix, `bench` script)                                                    | done in this round                                                                                                                                             |
| A-P9  | One relation detector for chart, luck, months and the partner view                                                           | done                                                                                                                                                           |
| A-P10 | Lazy pages: only the name page is worth it                                                                                   | done (Dev B patch 14)                                                                                                                                          |
| A-P11 | `docs/PROTOCOL.md` rule 3: an ID that is defined only in a patch that is not merged yet is written in code style until it is | done in this round                                                                                                                                             |

## 4. How to check and deliver

```
npm ci && npm run lint && npm run typecheck && npm test && npm run build
npm run check:patch -- A <patch>        # ownership; add --hot for shared files
# real browser, in a temporary directory outside the repo (README in docs/handoff-A/browser-check/):
npm i puppeteer-core @sparticuz/chromium && cp <repo>/docs/handoff-A/browser-check/*.mjs .
node check.mjs --dist <repo>/dist --out out        # on macOS: CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node explore.mjs --dist <repo>/dist --repo <repo>  # the birth form against lunar-typescript
```

## 5. Pitfalls

- A mutation check must change the file and fail a named test: verify with `diff` that the mutation was applied.
- Oracle tests use a fixed UTC+8 zone (Shanghai had daylight saving in 1940-45 and 1986-91).
- jsdom cannot judge layout: only `check.mjs` can. Tests that render `App` unmount it in `afterEach`.
- `engine/lunar/finder.ts`, `months.ts` and `now.ts` must not be exported from `engine/lunar/index.ts` (import cycle).
- Biome reformats Markdown tables and code: match document IDs with `\s*`.
- Vitest hands a stylesheet import over as an empty string: read CSS through `node:fs`.
- Never put `node_modules` in a commit. Sites that forbid scraping (the Chinese Text Project) are not fetched.

## 6. Findings that other documents cite

| ID    | Finding                                                                                                     | Status                                         |
| ----- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| A-R1  | 100 characters had a primary reading that is not a reading of the character (王颖 scored 60 instead of 100) | fixed by Dev B (Round 3)                       |
| A-R2  | 71 Kangxi stroke counts contradicted by Dev B's own cross-check                                             | 22 corrected in patch 4, rest withdrawn        |
| A-R3  | Polyphone data: 2,630 characters have more than one reading                                                 | used by the reading chooser                    |
| A-R4  | The gate was red: a document linked to a file name in the wrong case                                        | fixed                                          |
| A-R6  | The name page scrolled sideways on a phone and on a desktop                                                 | fixed by Dev B                                 |
| A-R7  | Two texts of the name page were below AA contrast                                                           | fixed                                          |
| A-R10 | Controls under 24 px (sliders, inputs, `summary`)                                                           | fixed                                          |
| A-R11 | Wrong readings flipped the `yinlv` score of real names                                                      | fixed by Dev B                                 |
| A-R12 | Surnames missing from the reading table (覃 洗 乜 隗 重)                                                    | fixed in Dev B's patch 10                      |
| A-R13 | 208 defaults that the 8105 list itself flags                                                                | 11 changed, 86 level-1 ones audited (patch 10) |
| A-R14 | The name page did not fit between 900 and 1280 px                                                           | fixed in Dev B's patch 10 and 14               |
| A-R15 | The 穷通宝鉴 table differed from the edition in 12 of 120 first stems                                       | 9 settled, 3 disputed (A-Q6)                   |
| A-R16 | The name suggestions rested on 278 invented names                                                           | replaced by real counts (patch 12, 13)         |
| A-R17 | Shared files were stale (README status, Node matrix, `bench`)                                               | see A-P8                                       |
| A-S1  | The city loader cached a rejected import                                                                    | fixed                                          |
| A-S11 | A 46-character option label made the chart page scroll sideways on a phone                                  | fixed; a test guards the length                |
