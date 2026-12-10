# Review of Dev A's Round 1 and register of Dev B's own findings (by Dev B)

Scope: Dev A's Round 1 **as described in the documents** (`docs/NEXT.md` section 7, `docs/DESIGN.md` "Dev A",
`docs/REVIEW-ROUND0.md`, `tools/README.md`). Dev B did not have Dev A's tree, so nothing of Dev A's code was run or broken
(finding X1). What was checked independently, in a sandbox with the Round 0 baseline plus Dev B's Round 1: the claims that
touch Dev B's area or that can be reproduced without Dev A's code. Findings about Dev A's work are **X1-X8**, Dev B's own
bugs and improvements are **B1-B10** (same style as `docs/REVIEW-ROUND0.md`).

## What holds (verified here)

- **R1 reproduced.** `analyze` on 1990-06-15 12:00 Beijing gives `localMs - utcMs = 9 h`; 1995-06-15 and 2024-06-15 give 8 h.
- **R5's premise is right.** `lunar-typescript`'s `getYun(gender, sect = 1)` defaults to the day-and-时辰 count (read in its source).
- **R3 is right, and it was checked from Dev B's side.** Dev B's Kangxi strokes do not use `kRSKangXi`. A count derived from Unihan
  alone (strokes of the radical in its full form + residual strokes of `kRSUnicode`, through a simplified character's traditional
  variants) confirms 20,602 of 20,777 of them (99.2%); the 35 counts Dev B worked out by hand are all confirmed.
- **The ownership tool works for Dev B too.** `npm run check:patch -- B` reports OK on Round 1 (27 files) and on Round 1.1; the
  Node cache of the generators lives in `$TMPDIR`, so nothing from Dev B reaches the working tree (R6).
- **Dev A's numbers are internally consistent** (sizes, row counts, the lunar differences listed once and pinned). They could not
  be recomputed without the tree.

## Findings about Dev A's Round 1

| #   | Severity | Finding | Action / question |
| --- | -------- | ------- | ----------------- |
| X1  | medium   | **The cross-check required by the protocol could not be done.** Section 7.2 asks Dev B to break Dev A's code once (`normalize` in `cities.ts`, the `days` branch of `luck.ts`, the year selection in `calendar.ts`); Dev B received documents only. | Integrator: hand Dev B the Round 1 tree (Round 0 + `A-round1.patch` + `A-hotfiles.patch`), or Dev A attaches it to the next baseline. Dev B does it at the start of Round 2. Dev A may break four places of Dev B's code in the same way (list at the end). |
| X2  | medium   | **Two derivations of the character data exist** (Dev A's draft in `docs/handoff/chars-data-sources.md`, Dev B's shipped `tools/gen_chars.mjs`). They use different sources (Unihan snapshot with anchors and an ambiguity rule, against npm packages built on the Kangxi dictionary) and can diverge silently. | Keep `gen_chars.mjs` as the pipeline. Use the draft as the second derivation: Dev A runs it and sends a per-column comparison with `data/chars.json` (Kangxi strokes, pinyin, polyphone alternatives); Dev B reviews every disagreement (feeds B3 and B5). |
| X3  | medium   | **Exact 虚岁 changes results for the same input and parameters.** `age: 'xu'` is calendar-year based today (and equals the oracle's `getStartAge`); making it exact silently changes every share link made before. Dev A's plan to compare the start year with the oracle and check the exact age with `nominalAge` is right. | Either bump `CONVENTIONS_VERSION` in that round, or add a new option value (for example `xu-lunar`) and leave `xu` as it is (no silent change, oracle parity kept). Dev A decides; Dev B prefers the new option. General rule in `docs/NEXT.md` 9.2. |
| X4  | low      | **Lazy chunks can fail to load.** The city file is a 196 kB gzipped chunk fetched on first search; after a new deployment a page that is still open asks for a chunk that no longer exists (hashed file names on GitHub Pages), and mobile networks drop requests. Nothing in the documents says what the search box does then. | Test with a rejected `import()`: the input must stay usable (the `custom` longitude entry), the error must be visible and a retry or reload hint offered. Dev B has the same duty for `loadCharTable()` (B1, B2). Also measure first-search latency on a slow network; prefetching on focus or at idle would hide it. |
| X5  | low      | **Share link bounds for the new fields.** `placeId` is `city:<geonameid>` (any string today), and Round 2 adds `calendar` and `leap`. | In `share/birth.ts`: a length cap and a character set for `placeId`; `leap` is valid only with `calendar: 'lunar'`; a test with hostile values for each (the token cap of 4096 characters is the only bound otherwise). |
| X6  | info     | **Lunar months before 1929 follow local mean time (UTC+7:45:40)**; the HKO table, the authority for 1901-2100, was not reachable. The 1906 lunation is pinned as a known difference. | Record the rule and the oracle version in `data/lunar.json` `meta`, so a regeneration is reviewable. Compare with the HKO table whenever it can be fetched, and say in the UI that lunar dates before 1929 follow almanac conventions. |
| X7  | info     | The `days` luck method is tested exactly on 1,600 births but skips births whose 节 lies within 15 s of a 时辰 boundary (the 3 s table tolerance could flip a unit). | Fine. Add one fixture that sits exactly on a boundary, with the expected unit worked out by hand, so the rule at the boundary itself is pinned. |
| X8  | low      | **Documentation conflicts.** Both developers appended to the end of `docs/DESIGN.md`, edited the same rounds paragraph of `docs/NEXT.md` and the same line of `tools/README.md`: the three hunks of Dev B's Round 1 failed. | Interim rule: a developer appends only to the end of the file inside their own section (`NEXT.md` section 7 is Dev A's, 9 is Dev B's, `DESIGN.md` "Dev A" / "Dev B"); the shared sections (1-6, 8) change only in the integrator's round. Better: one design file per feature (`docs/design/<feature>.md`) with one-line pointers, and per-developer state files. |

## Dev B's own register

| #   | Severity | Finding | Action |
| --- | -------- | ------- | ------ |
| B1  | medium   | `loadCharTable()` parses the 20,778-character document on every call (no cache) and has no failure handling (X4). | Round 2: memoize the promise; on failure clear it so a retry works; surface the error in the NamePage. |
| B2  | medium   | The size of the lazy chunk is **not measured**. The compact JSON is 112 kB gzipped; the committed file is Biome-formatted (about 25,000 lines) and Vite turns a JSON import into a JavaScript object. | Round 2: measure the built chunk. If it exceeds about 150 kB gzipped, pack the columns (string-encoded numbers) or drop characters outside the practical name-character set. |
| B3  | medium   | **One reading per character.** A name with a 多音字 (乐 lè / yuè, 行 xíng / háng) is scored on the first reading; `yinlv` can be wrong. | Add the alternatives (`kMandarin_8105` or `kMandarin`, as in Dev A's research) and a chooser in the NamePage; flag characters with several readings (`polyphone`, info). |
| B4  | medium   | **Element data quality.** The third-party table is a hybrid with no documented method; the radical rule I defined covers 19% of the characters. Where they disagree (1.7% of the 3,913 that have both) the radical rule wins in `auto`. | Ask the project owner for the Python scorer's `elements.json` and merge it with `--elements` (manual overrides win). Review the few hundred most common name characters by hand. |
| B5  | low      | **175 Kangxi strokes are unconfirmed** by the Unihan-derived count (`meta.strokesUnconfirmed`). Classes seen: a dictionary difference (成 = 7), an estimator miss (万), and probable source errors (母 = 4 instead of 5; 剩 11 instead of 12; 咤 6 instead of 9). | Review the list once, with the comparison of X2. Put confirmed corrections in a small override table (`data/chars-fixes.json`) applied by the generator; keep the rest as they are. |
| B6  | low      | **No folding of traditional and variant forms.** A character typed in traditional form is looked up as typed (it exists, with its own strokes) but variant forms (异体字) may be missing. | Use the Unihan variants (as in the cross-check) to map a missing character to a present variant, with a flag, only when the Kangxi counts agree. |
| B7  | info     | The weights and penalties of `yinlv`, `taboo`, `wuge` and the module weights are conventions; the 81-number and 三才 grades are from one source (`reviewed: false`), the avoid-list is my own. | Calibrate after the NamePage exists (real names, real reactions); a reviewer for the grades. `wuge` stays opt-in and off by default. |
| B8  | low      | `unknown-char`, `element-unknown` and `element-contested` are flags the UI must show; today nothing shows them. | NamePage: one line per flagged character, with the reason and what is left out of the score. |
| B9  | low      | The name engine has no messages and no `explain` templates yet; the keys must follow the R4 convention. | Round 2 (`messages/name.ts`, feature-level `explain`). |
| B10 | info     | Speed: 1,000 scored names take well under a second on the real table (a test asserts under 2 s), which is not yet a benchmark of the suggest worker. | M6: a benchmark script, with the 500-character pre-filter described in `docs/NEXT.md`. |

## Suggested breakages of Dev B's code, for Dev A's cross-check

Each should turn a test red (they did when Dev B tried them): in `engine/name/registry.ts` divide by 100 instead of the weight sum;
in `modules/wuge.ts` use `s2 + g2` for the outer grid of a compound surname with a double given name; in `engine/name/chars.ts` drop the
manual-override line; in `tools/gen_chars.mjs` map radical 85 (水) to metal and regenerate.

## Not reviewed

Dev A's code (X1), the `docs/handoff/*` files (not attached), `data/cities.json` and `data/lunar.json`. Dev A's `docs/REVIEW-ROUND0.md`
covers `engine/name/**` only as "not reviewed"; Dev A may add findings on it after the cross-check above.
