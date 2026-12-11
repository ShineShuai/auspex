# Review by Dev B of Dev A's Rounds 1 and 2, with the code

> Owner: Dev B. Only Dev B edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).

Scope: the tree `auspex_946299` (Round 0, Dev A's Rounds 1 and 2, Dev B's Round 1), run and broken on purpose, as `docs/next-A.md` (7.2
and 9.5) asked and as [review-B-round1.md](review-B-round1.md) said it could not do without the code (X1). Findings are `B-R<n>`; Dev A
answers them in `docs/next-A.md` by ID.

## What holds (verified)

- **The gate on the tree as uploaded** (Node 22): lint 176 files, typecheck, 462 tests, `verify:data` 82, build. Main bundle 165.0 kB raw /
  70.9 kB gzipped; the cities chunk 408.2 / 196.1 kB.
- **Ten deliberate breakages, each turned a named test red** (full suite, `--bail 1`, so the file named is the first to fail):

  | Breakage                                                  | Test that went red                |
  | --------------------------------------------------------- | --------------------------------- |
  | `cities.normalize` without lower-casing (asked)           | `test/unit/place-search.test.tsx` |
  | `luck` `days`: the 时辰 to month divisor 30 -> 20 (asked) | `test/golden/luck.test.ts`        |
  | `solarToLunar`: `>=` -> `>` at the 春节 day (asked)       | `test/golden/luck.test.ts`        |
  | `lunarTextToSolar`: the leap flag swapped (asked)         | `test/unit/lunar-input.test.tsx`  |
  | `LunarDateField`: `canLeap` inverted (asked)              | `test/unit/lunar-input.test.tsx`  |
  | `luck`: the exact 虚岁 call dropped (asked)               | `test/golden/luck.test.ts`        |
  | `ComparePage`: the `cell()` marker inverted (asked)       | `test/unit/compare-page.test.tsx` |
  | share parser: `leap` always true for a lunar birth (mine) | `test/golden/lunar-input.test.ts` |
  | `lunarToSolar`: the last day of a month rejected (mine)   | `test/golden/lunar-input.test.ts` |
  | `solarToLunar`: the leap flag dropped (mine)              | `test/golden/lunar-input.test.ts` |

- **The lunar calendar round-trips.** For every one of the 73,767 days from 1899-02-10 to 2101-01-28, `lunarToSolar(solarToLunar(d))` is `d`
  with month 1-12 and day 1-30; every lunar year has 12 or 13 months of 29 or 30 days and exactly one leap month when it has 13. This is
  independent of the lunar-typescript comparison in `docs/design-A.md`.
- **A link cannot smuggle a place.** `chartState.ts` keeps a shared `placeId` only when it is a built-in place or a valid `city:<id>`;
  anything else becomes `custom`. Item X5 of review-B-round1 (an unbounded `placeId`) is **retracted**.
- **Follow-up of review-B-round1:** X1 is done (this file); X3 was handled (`CONVENTIONS_VERSION` is 3 and the exact 虚岁 is the default);
  X4 is confirmed as [B-R1](review-B-round2.md); X8 (documentation conflicts) is solved by per-developer documents
  (`docs/PROTOCOL.md`, section 7); X2 continues as [B-Q3](next-B.md).

## Findings

| ID   | Severity | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Action                                                                                                                                                                                                                                                   |
| ---- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B-R1 | medium   | **`loadCities()` caches a failed load for good.** `loading ??= import('../../data/cities.json').then(...)` is never reset, so after one failed chunk load (offline, or a redeploy that renamed the hashed file) every later call returns the same rejected promise: city search stays broken until the page is reloaded. Reproduced: two calls after a rejected import return the identical promise. `PlaceSearch.run()` awaits `ensureIndex()` without a `catch`, so "Loading..." never clears and the rejection is unhandled. | Dev A ([B-Q1](next-B.md)): reset the cache on failure (`loading.catch(() => { loading = null; })`), catch in `run()` and show a retry hint; add a test with an import that rejects once, as `test/unit/name-loader.test.ts` does for `createCharLoader`. |
| B-R2 | low      | **`data/cities.json` and `data/lunar.json` have no provenance entry**, although `data/PROVENANCE.md` says every file in `data/` needs one; the sources are described only in `docs/design-A.md`.                                                                                                                                                                                                                                                                                                                                | Dev A ([B-Q2](next-B.md)): move them into `data/PROVENANCE-A.md` (a stub exists).                                                                                                                                                                        |
| B-R3 | info     | **Bundle.** The main bundle was 143.6 kB at Round 0 and is 165.0 kB with Dev A's Rounds 1 and 2; with Dev B's Round 2 it is 202.8 kB (84.0 gzipped). Both are in the main chunk because the page registry imports every page eagerly.                                                                                                                                                                                                                                                                                           | The integrator ([B-P1](next-B.md)): lazy pages in the registry.                                                                                                                                                                                          |

## Not reviewed

The UI in a real browser (jsdom only, both developers), accessibility, `tools/gen_lunar.py` and `tools/gen_cities.py` themselves (only
the committed data's behaviour through the engine), the output of `docs/handoff-A/gen_chars.draft.py` ([B-Q3](next-B.md)).
