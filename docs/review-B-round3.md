# Review by Dev B of Dev A's Rounds 3 and 4, with the code

> Owner: Dev B. Only Dev B edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).

Scope: the tree as uploaded for Dev B's Round 3 (it contains Dev A's Rounds 3 and 4). The gate was green on it (Node 22: lint,
typecheck, 577 tests, build). Then ten deliberate breakages, none repeating `docs/next-A.md` 12.3 exactly. Findings are `B-R<n>`.

## What holds (verified)

Each of these failed a test: a wrong 六害 pair, a dropped 六破 pair, a wrong 三合 element, two branches counting as a triad, no
longitude bound in a shared birth, a leap flag accepted on a solar date, a failed city load kept for good, a wrong start date in
the luck tab, and age rows that ignore their counting. At 375 px in Chromium, in both languages, the three compare tabs do not
scroll sideways.

## Findings

| ID   | Severity | Finding                                                                                                                                                                                                                                                                                                                                   |
| ---- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B-R4 | low      | **The start-age highlight of the luck tab is not asserted.** With `cell(startAge(v) === startAge(base))` replaced by `cell(true)` in `CompareLuck.tsx` the whole suite passes: `compare-luck.test.tsx` only needs some `td.diff` in the Minutes row. Suggested: assert each column, with a birth whose start age differs between methods. |

The chart page's sideways scroll in English ([B-Q4](next-B.md)) is still open.
