# Protocol: work split, ownership, contracts and documents

Two developers work in parallel: **Dev A** and **Dev B**. The integrator (the author of Round 0) owns the shared files and merges.
This file holds the rules and the shared plan. **It carries no per-round state**: each developer keeps theirs in `docs/next-A.md` and
`docs/next-B.md`. Only the integrator edits this file (section 7); send changes as `P` items.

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
| Data and tools | `tools/gen_cities.py`, `tools/gen_lunar.py`, `data/cities*`, `data/lunar*`, `src/data/**`                                    | `tools/gen_chars*`, `data/chars*`, `data/numerology81*`, `data/tiaohou*`, `data/classic*`                       |
| Engine         | `engine/lunar/**`, `modules/luck.ts`, `share/birth.ts`                                                                       | `engine/name/**`, `modules/tiaohou.ts`, `strength.ts`, `fuyi.ts`, `spread.ts`, `share/name.ts`, `src/worker/**` |
| UI             | `chartState.ts`, `InputPanel`, `Place*`, `City*`, `Lunar*`, `Compare*`, `Luck`, `ComparePage`, `LearnPage`, `cards/luck.tsx` | `nameState.ts`, `Name*`, `Suggest*`, `Strength`, `Useful`, `NamePage`, `cards/strength.tsx`, `cards/useful.tsx` |
| Messages       | `input`, `luck`, `cities`, `lunar`, `compare`                                                                                | `name`, `suggest`, `spread`                                                                                     |
| Tests          | `test/**/input*`, `place*`, `lunar*`, `compare*`, `luck.test.ts`, `cities*`                                                  | `test/**/name*`, `strength*`, `spread.test.ts`, `chars*`, `classic*`                                            |

Everything else is **shared** (integrator only: one writer per round) or **frozen** (contract files: integrator
only, announced in the author's `next-<A|B>.md`, with an updated `test/unit/contracts.test.ts`). **Documents are per developer**
(section 7): a developer edits only the files that carry their letter. Note one change from the first plan: luck refinements (exact 虚岁, the day-and-时辰 start method) moved
to Dev A, because they depend on the lunar data and `luck.ts` is then edited by one developer only.

Check any patch before sending it:

```
npm run check:patch -- A  my.patch            # or B; exit 1 and a list of offending files if not allowed
npm run check:patch -- B  hotfiles.patch --hot # the separate patch for shared files
npm run check:patch -- integrator round.patch
```

Round 0 itself is exempt (it edited files that are now A- or B-owned: it created the map). The one-off restructure that made documents per developer is exempt for the same reason: it moved each developer's text, unchanged, into that developer's files. Deleted or renamed files
count as touched. Moved in Round 0: `src/engine/share.ts` -> `src/engine/share/index.ts`, `src/ui/components/RulesPage.tsx`
-> `src/ui/pages/RulesPage.tsx`. Apply deletions when overlaying a changed-files ZIP, or a stale `share.ts` shadows
the new `share/` directory.

## 3. Contracts (frozen; additive changes only, announced in the author's `next-<A|B>.md` and logged here by the integrator)

`Analysis` (ok variant), `EvalInput` / `BirthFacts` / `ModuleContext` / `ModuleSelection`, `SharedState` (+ `SharedBirth`,
`SharedName`), `BirthInput`, `CardDef` / `CardContext`, `ShareHook`. They are pinned by `test/unit/contracts.test.ts`
(a type-level test: `npm run typecheck` fails if one changes). To change one: edit the type and the test in the same
patch, announce it as a `P` item in your own `next-<A|B>.md` (section 7), and the integrator logs it under "Contract changes" below. Name modules use their own registry in
`engine/name/` (Dev B) and read `ctx.get('fuyi')` / `ctx.get('tiaohou')` values; they do not edit `modules/all.ts`.

Contract changes:

- Round 1: none.
- **Round 2 (Dev A): additive.** `BirthInput.calendar?: 'solar' | 'lunar'` and `BirthInput.leap?: boolean`; the same two optional fields
  on `SharedBirth` (a solar birth carries neither, so existing links are unchanged). Applied together with `test/unit/contracts.test.ts`
  in `A-round2-contract.patch`. `Analysis` and `AnalysisInput` did **not** change: `chartState.ts` converts a lunar date to its Gregorian date
  before calling `analyze()` (an impossible lunar date becomes `{ status: 'invalid', reason: 'date' }`).

## 4. Rounds

| Round | Dev A                                                                                                               | Dev B                                                                                                   | Done when                                                                        |
| ----- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 0     | Generators and data checks only (`gen_cities.py`, `gen_lunar.py` with tests against lunar-typescript): no hot files | Name engine core without UI                                                                             | Round 0 (this baseline) is applied by both                                       |
| 1     | M5a: cities dataset, lazy search UI. M7 engine core: `engine/lunar/`                                                | M5b engine: `chars.json`, element fit, 音律, 避讳字, optional 三才五格, aggregator, `share/name.ts` use | Both merge cleanly; every feature has an independent oracle and a mutation check |
| 2     | Lunar input UI, exact 虚岁 in luck, compare view                                                                    | `NamePage`, `nameState.ts` (+ `registerShareHook`), M6 suggest worker with a benchmark                  | End-to-end test: city, lunar date, chart, name score, share link round trip      |
| 3     | zh-Hant, a11y pass, candidate-hour list, luck day-and-时辰 method, CI smoke test                                    | Per-stem 调候 table (reviewed flag), strength calibration on `classic-cases.json`                       | Gate green on Node 22 and 24; this file updated                                  |

Rows are delivery rounds. The baseline ZIP is "Round 0: done"; the Dev A cell of row 0 (generators and data checks) was delivered
together with row 1 in Round 1.

The details of each developer's cells, and what was delivered, are in `docs/next-A.md` and `docs/next-B.md`.

## 5. Protocol (asynchronous, relayed by the project owner)

1. Each round starts from **one baseline ZIP** (full tree) that both of us receive.
2. Each of us delivers on top of that baseline: a unified diff, a ZIP of the changed files (same paths), and a terse
   commit message. Disjoint paths mean the patches apply in any order. Run `npm run check:patch` on your own patch first.
3. Edits to shared files go into a separate small `hotfiles.patch` (`--hot`), applied last by the round's integrator.
4. `package.json`: one dependency commit per round; regenerate `package-lock.json` with `npm install` after merging.
5. **Merge gate** (run by the integrator on the merged tree, Node 22 and 24): `npm run lint` (Biome checks Markdown and JSON too), `npm run typecheck`,
   `npm test`, `npm run build`. **Run these four on a tree with your patch applied before you send it.** Plus a cross-check: the other developer re-runs the oracle tests on each patch and
   breaks the new code on purpose once (a mutation check) to see a test fail.
6. Design decisions go into your own `docs/design-<A|B>.md` (shared design: the integrator, `docs/DESIGN.md`); each round ends with
   your own `docs/next-<A|B>.md` updated (state, requests, answers). Nobody edits another developer's file (section 7).
7. Fixtures: synthetic or public figures only (the repo and the site are public); never real personal births.

## 6. Open items anyone can pick up (not scheduled)

- Terms after ~2030 depend on a predicted deltaT: the two independent sources differ by up to 17 s (see
  `data/PROVENANCE.md`). Revisit when IERS publishes better predictions.
- A visual check in a real browser, and the first deployment of each baseline (jsdom tests only so far).
- `LICENSE` file before accepting contributions.

## 7. Documents: one writer per file

Both of us editing `docs/NEXT.md`, `docs/DESIGN.md`, `tools/README.md` and the notices cost a merge conflict every round. So:

1. **Every document has one owner and only the owner edits it.** Files carrying `-A` or `-B` in their name belong to that developer
   (`docs/next-A.md`, `docs/design-B.md`, `docs/review-A-round0.md`, `docs/handoff-A/**`, `data/PROVENANCE-A.md`, `tools/README-B.md`,
   `THIRD_PARTY_NOTICES-B.md`, ...). Everything else is shared and belongs to the integrator. `docs/ownership.json` enforces this:
   `npm run check:patch` rejects a patch that touches the other developer's documents or a shared one.
   Because the file sets are disjoint, patches apply in any order.
2. **Review the other's documents, never edit them.** Write down what you found in your own files and point at theirs.
3. **Point by ID.** Anything the other should see gets an ID `<A|B>-<kind><n>`, in a table row or a heading that starts with it, in
   the author's file. Kinds: `Q` request to the other developer, `P` proposal to the integrator (including contract changes),
   `D` decision needed from the project owner, `R` review finding, `S` item of the author's own register. Numbers are never reused.
   Refer to the other developer's items **by ID in plain text** (`B-Q1`) and to their files by name in code style (`next-B.md`),
   never by a relative link: the owner may rename or merge the file, and the link then fails the other side's tests at merge time
   (this turned CI red in Round 3). Links stay allowed inside one's own files and to shared files. IDs written before this rule
   (`R1`, `X2`, ...) stay as they are: cite them with the file name in code style (`review-A-round0.md` R3).
   An ID that is defined only in a patch that is not merged yet is written in code style (`B-R10`) until it is, or the ID test
   fails when the two developers' patches are merged in the other order; the same holds for a file name.
4. **Answer in your own file.** A request `A-Q3` is answered by a row in the answerer's `next-<B>.md` section "Answers" that starts
   with `A-Q3` and says done (patch and file), declined (why) or later (when). The asker does not edit anything. A finding `B-R2`
   about the other's work is answered the same way, by the developer whose work it is.
5. **State lives in your own `next-<A|B>.md`**: plan, what was delivered with the patch order, requests, answers, proposals.
   The shared files carry no per-round state; the integrator changes them only in an integrator round, from the `P` items.
6. **Consistency is tested** (`test/unit/docs.test.ts`): every relative link resolves, no document links into the other developer's
   files, every ID that is mentioned is defined exactly once, in a file of the developer whose letter it carries.
7. **The format is checked by CI**: Biome formats Markdown. Run `npm run lint` (autofix: `npm run format`) before sending a patch.

| Document                                                                                      | Owner            | Content                                                      |
| --------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------ |
| `docs/PROTOCOL.md`, `docs/DESIGN.md`, `docs/EXTENDING.md`, `docs/ownership.json`, `README.md` | integrator       | rules, ownership, contracts, shared design, recipes          |
| `docs/next-A.md`, `docs/next-B.md`                                                            | A, B             | plan, state, requests, answers, proposals                    |
| `docs/design-A.md`, `docs/design-B.md`                                                        | A, B             | design of the developer's features, measurements             |
| `docs/review-<A\|B>-<subject>.md`                                                             | A, B             | reviews by the author of the other's work, and own register  |
| `docs/handoff-A/**`, `docs/handoff-B/**`                                                      | A, B             | research and drafts handed to the other or to the integrator |
| `data/PROVENANCE.md`, `-A.md`, `-B.md`                                                        | integrator, A, B | where each data file comes from                              |
| `THIRD_PARTY_NOTICES.md`, `-A.md`, `-B.md`                                                    | integrator, A, B | licences and attributions                                    |
| `tools/README.md`, `-A.md`, `-B.md`                                                           | integrator, A, B | how to run the generators                                    |
