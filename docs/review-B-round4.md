# Review by Dev B of Dev A's work (Rounds 5 to 15), and the closed findings of earlier rounds

> Owner: Dev B. Only Dev B edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).
> It replaces `review-B-round1.md`, `review-B-round2.md` and `review-B-round3.md`: every finding in them is closed, and the
> text is in the git history. The old IDs of round 1 (X1-X8, B1-B13) are answered in `docs/next-B.md`.

Scope: the tree as uploaded for Dev B's Round 3 patch 10 (Dev A's Round 15 plus my patches 1 to 9), and Dev A's report on my
readings (A-R12, A-R13). Nothing of Dev A's code was changed.

## What was run

- **Gate** on the tree: lint, typecheck, build, tests (Node 22).
- **Dev A's browser check**: `check.mjs` gives 0 FAIL, 0 WARN and 28 flows passed; `explore.mjs` gives 29 passed, 0 failed. Both ran
  with `puppeteer-core` and the sandbox's headless Chromium: I replaced the one `@sparticuz/chromium` line ([B-R8](review-B-round4.md)).
- **My own width sweep** (Playwright, Chromium; 375, 600, 768, 820, 900, 960, 1024, 1100, 1280 and 1440 px; all five routes, both languages):
  the page is as wide as the screen except for the name page in English from 768 to 960 px (mine, fixed in patch 10) and the compare
  page in English from 420 to 620 px ([B-R10](review-B-round4.md)); no console message. The name page with surname 覃 and given name 长青 reads qín (tán offered) and cháng, and the suggest worker
  returns names. This is the first time the worker ran in a real browser.
- **Four breakages of Dev A's code**, each a named test turned red and then reverted (checked with `diff`): the start-age highlight of
  the luck tab set to always true (`compare-luck.test.tsx`: the per-column test), 23:xx counted as 子 instead of 亥 in the luck 时辰 index
  (`luck.test.ts`: the worked examples and the differential test, 5 tests), the longitude bound 180 raised to 1800 in `share/birth.ts`
  (`lunar-input.test.ts`: "bounds every field"; the share tests alone do not catch it), the leap month pushed as a normal one in
  `lunar/calendar.ts` (`lunar.test.ts`: 5 tests).

## What holds (verified)

- [B-Q4](next-B.md) (sideways scrolling at 375 px in English) is fixed: A-S11 in `docs/next-A.md`.
- [B-R4](review-B-round4.md) is fixed: the luck tab test asserts every column.
- Dev A's report on the readings is right in what it says: the 194 flagged defaults are the ones the list marks `->`, and the CSV is
  identical to the one in `docs/handoff-A/`.

## Findings

| ID    | Severity | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Action                                                                                                                                                                                                                                                                             |
| ----- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B-R5  | info     | **The CSV of A-R13 leaves out the 14 entries the list marks as disputed (`?->`).** 10 are in level 1 (丧 为 乾 予 仔 们 似 佛 俩 倒), 4 in level 2 (仡 伲 伽 俟). The 194 are exactly the plain `->` entries, so the CSV is right; the text "the list's own to-be-verified entries" is true of 208, not 194. 佛 fú (fó is the common reading) and 似 shì (sì) are the two defaults I find least convincing; both are left as listed, with the other reading selectable.                                                                         | None for Dev A. Ruled in Round 3 patch 10 (`data/chars-readings-fixes.json`, key `kept`).                                                                                                                                                                                          |
| B-R6  | low      | **A-Q3 is addressed to the wrong owner.** `src/engine/modules/relations.ts` matches `src/engine/modules/*.ts`, which is shared: I can only change it in a separate hotfile, and `luck.ts` (Dev A's) must change in the same round, or the two copies are still two. Also, as far as I read them, the two do not do the same thing: `interactionsOf` reports the relations an outside pillar has with the chart and the groups that pillar completes, while the module reports all pairs of the chart. A shared function needs a focus argument. | Decision for the integrator and Dev A: the refactor is worth a round only if a third caller appears (the partner view is the second). Until then the differential test is the guard. I will deliver the `relations.ts` half as a hotfile if you both want it ([B-S18](next-B.md)). |
| B-R7  | low      | **The doc comment of the luck computation sits above `NATAL_KEYS`.** In `luck.ts` the block "大运 (luck pillars). The month pillar steps forward or backward..." precedes two unrelated constants, and the function it describes is further down.                                                                                                                                                                                                                                                                                               | Dev A: move it to the function.                                                                                                                                                                                                                                                    |
| B-R8  | low      | **`check.mjs` and `explore.mjs` need `@sparticuz/chromium`.** Where that package cannot be installed or its binary cannot run (here), the scripts do not start. I ran them by replacing one import with the path of the Chromium that was already there.                                                                                                                                                                                                                                                                                        | Dev A ([B-Q6](next-B.md)): take the path from an environment variable (`CHROME_PATH`) and fall back to `@sparticuz/chromium`.                                                                                                                                                      |
| B-R9  | info     | **Dev A's documents still name a file that this patch removes.** `docs/next-A.md` (answers table) says "review-B-round1 X1 to X8" as plain text (no link, so no test fails).                                                                                                                                                                                                                                                                                                                                                                    | Dev A ([B-Q5](next-B.md)): say "answered in `docs/next-B.md`, section 4". Also: `docs/handoff-A/readings-flagged-defaults.csv` is answered and can go.                                                                                                                             |
| B-R10 | medium   | **The compare page scrolls sideways in English between 420 and 620 px.** The select "Day changes at" is 310 px wide inside a narrower label: the page is 524 px wide at 420 px and 614 px at 600 px (104 px and 14 px too wide). Chinese and 375 px are fine; at 375 px the layout stacks. Found by sweeping the width, not by `check.mjs` (which looks at 375 px and a desktop width).                                                                                                                                                         | Dev A ([B-Q7](next-B.md)): let the select shrink (`max-width: 100%`) and add a width sweep from 360 to 1440 px to `check.mjs`.                                                                                                                                                     |

## Status after Dev A's Round 17

Checked on the Round 17 tree (`auspex_1.zip`, which contains my patch 10):

- B-R5: corrected by Dev A (208 flagged defaults, 14 of them disputed; `flagged-defaults.py` reproduces the old 194 rows and adds the 14). After patch 10
  the script lists 197: the 11 changed defaults are gone and none is added. Closed.
- B-R6: withdrawn by Dev A and delivered differently (`detectRelations` in `relations.ts`, A-P9). Closed.
- B-R7: the comment is moved above `luckModule`. Closed.
- B-R8: `launch.mjs` takes `CHROME_PATH` and falls back to `@sparticuz/chromium`; Dev A tested a Linux binary, not Chrome on macOS. Closed.
- B-R9: reworded. Closed.
- B-R10: **still open**. A width sweep (375 to 1440 px, every route, both languages, any element sticking out of its card) on this tree finds only
  the compare page: English at 420, 480 and 600 px (the page is 524, 554 and 614 px wide), and Chinese at 420 px (the select sticks out of its
  card by 6 px). The name page is clean at every width.
- The CI failure of this round was my doing and the rule's: my documents linked to Dev A's review files that he merged away
  (27 links). Fixed in patch 11; the rule is proposed as B-P7 in `docs/next-B.md`.

## Closed findings of earlier rounds

| ID   | Severity | Finding                                                                                                                                                                                                   | Status                                                                                                         |
| ---- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| B-R1 | medium   | `loadCities()` cached a failed load for good, and `PlaceSearch` did not catch the rejection, so "Loading..." never cleared. Reproduced: two calls after a rejected import returned the identical promise. | Closed: [B-Q1](next-B.md), done by Dev A (A-S1).                                                               |
| B-R2 | low      | `data/cities.json` and `data/lunar.json` had no provenance entry.                                                                                                                                         | Closed: [B-Q2](next-B.md), done by Dev A (`data/PROVENANCE-A.md`).                                             |
| B-R3 | info     | The main bundle grew from 143.6 kB at Round 0 to 202.8 kB with the name page, because the page registry imports every page eagerly.                                                                       | Open as [B-P1](next-B.md): 260.5 kB raw, 102.7 kB gzipped on the uploaded tree, 265.6 and 104.9 with patch 10. |
| B-R4 | low      | The start-age highlight of the luck tab was not asserted: with the cell replaced by `cell(true)` the whole suite passed.                                                                                  | Closed: Dev A asserts every column; the breakage above turns the per-column test red.                          |
