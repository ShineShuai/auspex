# Review by Dev A: the merged tree after Dev B's Round 3, patches 6 to 9 (Round 16)

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).
> It replaces `review-A-round0.md`, `review-A-round5.md`, `review-A-round10.md` and `review-A-round14.md`; their findings are closed or listed at the end.
> The review of the baseline `auspex_1` and Dev B's character data is still `review-A-round3.md` (Dev B's answers link to it).

Scope: the tree `auspex.zip` (Dev A through Round 15, Dev B through Round 3 patch 9), read in full for the engine, the lunar code, the share code, the state and the compare pages; the name engine, the modules and the name page read for correctness and layout. Date of the review: 2026-12-17.

## What holds (checked)

- Gate on the tree as uploaded (Node 22.23): lint (261 files), typecheck, 799 tests in 62 files, build. The next-A.md of Round 15 said 778: Dev B's patches 6 to 9 added the rest.
- `check.mjs` (the version of Round 15) gave 0 FAIL, 0 WARN and 28 flow checks on that tree, and `explore.mjs` 29 of 29. The tree includes the 穷通宝鉴 option, the school table and the new name page.
- The "Now" block at the end of the tables: no exception from 2100-12-31 to 2102-06-01; the year and month are empty after the 立春 of 2101 and the age after 2101-01-28, as designed.
- `analyze()` refuses dates before 1900 and after 2100 with a range message; years 0000 to 0099 give "invalid date" instead (see [A-R17](review-A-round16.md)).
- The share-link parser accepts an empty time zone on purpose: the app produces it when the zone field of a custom place is cleared, a link then reproduces what the sender saw ("invalid time zone"), and `test/golden/lunar-input.test.ts` lists it as a value the app itself produces. I first took it for a defect and changed the parser; the test showed the decision, and the change is reverted.

## Findings

| ID    | Severity | Finding                                                                                                                                                                                                                                                               | Action                                                                                                                                |
| ----- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| A-R14 | high     | **The name page does not fit between 900 and 1280 px.** The left cards run under the Result card (overlap 147 to 259 px wide) and the result table is 31 px too wide at 900 px.                                                                                       | Shared: `.stack` track (delivered in `A-round16-hot.patch`). Dev B ([A-Q5](next-A.md)): the table, and the 90-character option label. |
| A-R15 | medium   | **The 穷通宝鉴 table is not reviewed, and two cells are disputed.** Details below.                                                                                                                                                                                    | Dev B ([A-Q6](next-A.md)): mark the cells, keep disputed ones out of `needs`, name an edition.                                        |
| A-R16 | medium   | **The name suggestions rest on 278 invented names.** `data/chars-names.json` comes from the fake-data library `@faker-js/faker`; there is no gender and no frequency.                                                                                                 | Dev B ([A-Q7](next-A.md)): a real source with a licence; use the chart's gender.                                                      |
| A-R17 | low      | **Shared files are stale.** README status line (M4, "Rounds 1-2"); PROTOCOL asks for Node 22 and 24, CI runs only `.nvmrc` (24); no `bench` script ([B-P2](next-B.md)); `analyze()` gives "invalid date" for years 0 to 99 (`Date.UTC` turns them into 1900 to 1999). | Integrator ([A-P8](next-A.md)).                                                                                                       |

### The name page: cause and evidence (A-R14)

The check of Round 15 compared only the width of the page with the window, so a card that is wider than its column passes. The new audit of `check.mjs` also compares every element with its card and every card with its neighbours, at 900 px as well. On the Round 15 tree it records 9 FAIL: the date finder (below), and on the name page at 1280 px, in both colour schemes, and at 900 px: "Name score" and "Scoring modules" overlap "Result".

Cause: `.layout` has two `.stack` children; `.stack` is a grid with one implicit column of size `auto`, which takes the minimum content width of its widest child. A `select` is as wide as its longest option, and the option "Automatic: radical (extended) → meaning (Zidian) → meaning (Baidu Hanyu) → initial sound" (`nameOptElementFitSchemeAuto`, 90 characters) makes the left column wider than its track (the overlap is 147 to 259 px, by window width). `min-width: 0` on `.stack` does not help, because the overflow is inside the grid, not of the grid. The same defect made the 46-character label of [A-S11](next-A.md) a problem in Round 5.

Fix in the hot patch: `grid-template-columns: minmax(0, 1fr)` on `.stack`. With it the overlaps are gone at 900, 1280 and in both colour schemes. What stays at 900 px is Dev B's: `table.name-table` is 31 px wider than the Result card (19 px page scroll). The `.scroll` container or wrapping text fixes it. This also reopens [A-P5](next-A.md): I had closed it with "not needed" because the old check found no page-wide overflow.

Two more things for Dev B: a label that long should be 40 characters or fewer (`test/unit/input-labels.test.ts` limits the labels of the input and compare pages; the name pages are not covered), and the cards of the name page should be added to the browser check when Dev B changes them.

### The 穷通宝鉴 table (A-R15, A-S17)

The table (`data/tiaohou.json`, `classic`) is selectable (`tiaohou.method: 'qiongtong'`), unreviewed, and only the first stem of a cell becomes `needs`. What I checked, and what I did not:

- **Structure (script, all 120 cells):** every day stem has 12 months, no cell is empty, no stem repeats inside a cell. Passes.
- **Sanity rules:** winter cells start with a warming stem except 甲亥 (庚), 丙子 and 丙丑 (壬), 辛亥 (壬), 癸亥 (庚); summer cells start with 水 or 金 except 甲未, 丁巳, 丁未, 戊巳, 庚未. Apart from **甲未** (wood in the hot month starting with fire) these fit the usual advice of the school (splitting wood for fuel, cooling a fire day master, loosening earth); I did not re-read them in the text.
- **Against the text (excerpts of the Chinese Wikisource edition of 穷通宝鉴 and retellings that quote it; I could not open the whole page: the fetch tool refused it):** the first stem agrees for 甲辰 (先取庚金), 甲巳 (先癸後丁), 甲午 (先癸), 乙寅 and 乙卯 (丙癸), 戊寅, 戊卯, 戊辰 (先丙后甲, 三月先甲后丙) and 癸午 (庚辛, then 壬癸): 9 cells. Not the second stem of 甲辰: the text says 壬, the table 丁 (and adds that in 辰月 丁 is not used unless the branches form a metal bureau).
- **Disputed:** 甲未. The table starts with 丁. The sources I could read say 癸 first (a commentary attributed to 徐乐吾), or 庚 first (a retelling), so three sources give three different first stems; this contradicts the note in `data/tiaohou.json` that quotations of the text agree with the grid. 甲申 is known (Dev B's `open` note, B-D6); a commentary I read starts with 丙. A first stem of 火, 水 or 金 gives opposite advice, so the two cells change the score in `element-fit` when the 调候 elements count.
- **Not checked:** the other 109 cells. The source of the grid is a web page that says it is compiled by AI from circulated tables; the second list is a blog. That is two circulated copies, not two editions, and they can share an error.

Suggested: (1) a `disputed` mark per cell, and `needs` empty for a disputed cell while the card shows the stems; (2) cite one edition (a scan or the Wikisource page) and key the 120 cells in by hand from it, with a script that lists every cell where the table and the transcription differ; (3) a `reviewed` count on the card ("N of 120 cells checked"), not one flag for the whole table; (4) keep `seasonal` as the default (B-D5 agrees). I will finish the cell-by-cell comparison when the whole page can be read ([A-S17](next-A.md)).

### The name data (A-R16)

`tools/gen_chars_names.py` reads 278 given names from the zh_CN locale of `@faker-js/faker` (MIT), which gives 217 characters. They are generated test names, not statistics of real names. The ranking by "name use" ([B-S12](next-B.md)) is therefore the order in which a test library lists characters, and the 100-point ties ([B-S14](next-B.md)) are broken by it. The module list of the chart already knows the gender (it is an input for the luck pillars), the name page ignores it, and the suggestions mix male and female names ([B-S15](next-B.md)).

Suggested: take the characters and their frequencies per gender from a published statistic whose licence allows redistribution, record it in `data/PROVENANCE-B.md`, use `birth.gender` to pick the list when it is set (both lists otherwise), and show the tie-break order in the card, because a list of ten names that all score 100 looks like a ranking.

## Feedback on Dev B's work (summary)

Good: every data file has a provenance entry; decisions carry their reasons and the deciding person (B-D3 to B-D6); the unreviewed state is shown in the UI (badges), not hidden; the readings work (1,302 corrected, every reading selectable) was checked against two dictionaries and my report, and the strength decision (no fitting to four cases) is argued honestly; tests use oracles and the school table is generated from one source.

To improve: layout was not looked at between 900 and 1280 px ([A-R14](review-A-round16.md)); the new table has one source family ([A-R15](review-A-round16.md)); the suggestion data is not real ([A-R16](review-A-round16.md)); `fuyi` decides the lean at a score of exactly 50, so a chart with score 49.9 and one with 50.1 get opposite lists, although the card says "balanced" for the band 42 to 58 (suggestion: show both lists in that band, or say which side the tie went); the main bundle grew from 202.8 to 260 kB raw (102 kB gzipped) and the lazy pages ([B-P1](next-B.md)) are still not done, which is the integrator's.

## Closed findings of earlier rounds

| ID    | Status | Finding                                                                                                                                                                                                                                                                                  |
| ----- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-R6  | closed | The name page scrolled sideways on a phone and on a desktop. Fixed by Dev B (Round 3); the 900 px case is [A-R14](review-A-round16.md).                                                                                                                                                  |
| A-R7  | closed | Two texts on the name page were below AA contrast. Fixed with the shared text colours.                                                                                                                                                                                                   |
| A-R8  | closed | Element colours failed as text colours in the light scheme. Fixed in `A-round9-hot.patch` (darker light-scheme colours; `test/unit/contrast.test.ts`).                                                                                                                                   |
| A-R9  | closed | One long label could break every phone page. The 46-character label was shortened ([A-S11](next-A.md)); the cause is the same as [A-R14](review-A-round16.md), and the guard now is the layout audit.                                                                                    |
| A-R10 | closed | Controls under 24 px (sliders, inputs, `summary`). Fixed in `A-round9-hot.patch`.                                                                                                                                                                                                        |
| A-R11 | closed | The wrong readings of [A-R1](review-A-round3.md) flipped the `yinlv` score of real names (王颖 60 against 100). Fixed by Dev B (Round 3, patches 2, 3 and 5); checked.                                                                                                                   |
| A-R12 | open   | Dev B: `data/chars-surnames.json` lacks 覃 qín, 洗 xiǎn, 乜 niè, 隗 wěi, 重 chóng. 覃 and 洗 change the initial (sound schools), 乜, 隗 and 重 the tone (`yinlv`). 长孙 works only because 长 defaults to zhǎng.                                                                         |
| A-R13 | open   | Dev B: 194 GB 2312 defaults are the 8105 list's own "to be verified" entries (87 in level 1), list in `handoff-A/readings-flagged-defaults.csv`. Some flags are wrong (场 chǎng is right), some right (长, 匙). A ruling by hand for the level 1 characters of given names is suggested. |

Round 0 findings (legacy numbers `R1` to `R9`, all answered): R1 the demo birth lay in the 1986-91 DST era (the owner chose 2026-12-01; the reading of a recorded time is `handoff-A/dst-reading.md`); R3 the plan's `build_elements.py` did not exist and the Unihan field `kRSKangXi` is withdrawn (Dev B uses `shunshi-kangxi-core`); R4 an enum option or a module needed edits in two shared files (the extension recipes of `docs/EXTENDING.md`); R5 the luck default became `days` (`CONVENTIONS_VERSION` 3); R9 links did not carry the conventions version (every parameter is spelled out now, the rest is [A-D2](next-A.md)).
