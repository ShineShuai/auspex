# Dev B: plan, state, requests and answers

> Owner: Dev B. Only Dev B edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).
> Moved here **unchanged** from `docs/NEXT.md` / `docs/DESIGN.md` when documents became per developer.

## Plan: details and acceptance criteria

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
