# Dev A: plan, state, requests and answers

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).
> Moved here **unchanged** from `docs/NEXT.md` / `docs/DESIGN.md` / `docs/REVIEW-ROUND0.md` when documents became per developer. Where
> the text says `docs/NEXT.md`, read `docs/PROTOCOL.md` (sections 1-6) or this file (plan and sections 7-9); `docs/handoff/` is now
> `docs/handoff-A/`; `docs/REVIEW-ROUND0.md` is now `docs/review-A-round0.md`; the "Dev A" sections of `docs/DESIGN.md` are
> `docs/design-A.md`. Section numbers 7-9 are kept so that references still work.

## Plan: details and acceptance criteria

1. **Cities (`gen_cities.py`): done in Round 1.** `data/cities.json` is `{ meta, tz, rows }` (the zone list is a table, rows hold an
   index), deterministic, 7,793 rows, 196 kB gzipped (budget 400 kB), source GeoNames through `geonamescache` (geonames.org is
   unreachable from the sandbox; `cities15000` is what that package contains). Selection: all of CN/HK/MO/TW and every other city of
   100,000+. China rule as planned (`Asia/Shanghai`). Lazy chunk, type-ahead in zh and en, `custom` entry kept, main chunk +1.9 kB
   gzipped for the search (+1.2 kB more for the Learn credits and the luck option). Attribution in the Learn page, the search box and `THIRD_PARTY_NOTICES.md`. Tests as listed, except the zone check uses
   Intl directly (there is no `isValidTimeZone`, review R2).
2. **Lunar (`gen_lunar.py`, `engine/lunar/`): engine and data done in Round 1, the lunar input UI in Round 2.** Differences from the plan: months
   start on the Beijing civil day of the new moon in **UTC+8 from 1929 and local mean time (UTC+7:45:40) before**, because that
   agrees with `lunar-typescript` on all 73,414 days of 1900-2100 except one lunation (1906, documented and pinned in the
   test); the HKO table is not reachable from the sandbox. `BirthInput` gets `calendar` and `leap` in Round 2 (section 7.3).
3. **Luck**: the day-and-时辰 start method is done (`start: 'days'`, lunar-typescript sect 1, 1,600 random births agree exactly) and has
   been the default since Round 2. Exact 虚岁 for `age: 'xu'` was done in Round 2: lunar-typescript's `getStartAge` is calendar-year
   based, so the differential test compares the start year with the oracle and the exact age with the oracle's own lunar years.
4. **Compare view**: done in Round 2 for two sets of _time rules_ on one birth (`ComparePage`); Round 3 added the family tab (parents,
   section 10). Still open: two module selections (for example `days` against `minutes`), keyed by `profileId` ([A-S5](next-A.md)).
   **Candidate-hour list**: `analysis.candidates` already holds clock + four pillars per 时辰.
5. M8: zh-Hant (typed message files per language), a11y pass, LICENSE file, a CI smoke test of the built site.

## 7. State after Round 1 (Dev A)

### 7.1 What was delivered, and the patch order

Two patches on top of the Round 0 baseline (a unified diff each, plus one ZIP of the changed files):

1. `A-round1.patch`: **A-owned paths only** (`npm run check:patch -- A A-round1.patch` -> OK). Cities: `tools/gen_cities.py`,
   `data/cities.json`, `src/data/cities.ts`, `ui/components/PlaceSearch.tsx` + `input-city.css`, `messages/cities.ts`, wired
   into `InputPanel.tsx` and `chartState.ts` (`city:<id>` place ids survive share links). Lunar: `tools/gen_lunar.py`,
   `data/lunar.json`, `src/engine/lunar/`. Luck: `start: 'days'` in `modules/luck.ts`. Learn page credits. Tests:
   `test/data/{cities,lunar}.verify.test.ts`, `test/golden/lunar.test.ts`, `test/golden/luck.test.ts` (extended),
   `test/unit/place-search.test.tsx`, `test/fixtures/cities-snapshot.json`. Docs: this file, `docs/DESIGN.md`,
   `docs/REVIEW-ROUND0.md`, `docs/handoff/*`.
2. `A-hotfiles.patch` (`--hot`, apply **after** patch 1): 3 shared lines the first patch cannot avoid: `ModulesPanel.tsx`
   (`'luck.start.days'` option label), `i18n/explain.ts` (receipt wording for the `days` rule), `tools/requirements.txt`
   (`geonamescache`), plus `THIRD_PARTY_NOTICES.md` and one test in `test/unit/explain.test.ts`. Without it the app works but the
   `days` option shows its raw id and the receipt says "by minutes".

Acceptance (section 4, Dev A items 1-3): every feature has an independent oracle (cities: hand-written snapshot + Intl; lunar:
lunar-typescript on every day + hand-written 春节 and leap-month facts; luck `days`: lunar-typescript Yun sect 1) and was broken
on purpose once (swapped prefix/substring order; dropped the 市 rule; swapped 29/30-day decoding; 虚岁 counted per January;
dropped the 亥 rule; changed the 时辰 divisor): each broke a named test.

### 7.2 For Dev B: please cross-check and use

- Break my code once, as the protocol asks. Suggestions: in `src/data/cities.ts` change `normalize`; in `luck.ts` change the
  `days` branch; in `engine/lunar/calendar.ts` change `solarToLunar` year selection. Each should turn a test red.
- Nothing of mine changes a name-module interface. If your `NamePage` shows the birth place, read it from `birth.value`
  (`placeId` may now be `city:<id>`; `cityLabel(placeId, zh)` in `PlaceSearch.tsx` gives the display name).
- `docs/handoff/chars-data-sources.md`: the research for your `gen_chars.py` (read the corrections in section 1 first).

### 7.3 Round 2 contract changes (done: see section 9)

Lunar input needs `BirthInput` and the share format to carry a calendar choice. Spec (additive, bounded):

- `BirthInput.calendar?: 'solar' | 'lunar'` and `BirthInput.leap?: boolean` (optional, default solar). When `calendar` is `lunar`,
  `date` holds the **lunar** date `YYYY-MM-DD` (month 1-12, day 1-30) and `leap` says whether the month is the leap month; Dev A's
  `chartState.ts` converts to a Gregorian date with `lunarToSolar` before calling `analyze()`, so `analyze()` and `AnalysisInput`
  do not change.
- `SharedBirth.calendar?` / `leap?` parsed in `engine/share/birth.ts` (A-owned) with the same bounds as the other fields; update
  `test/unit/contracts.test.ts`.
- Then (A-owned): lunar date fields in `InputPanel`, month-existence validation with messages, exact 虚岁, the compare view.

### 7.4 Decisions that needed the project owner (both answered)

- Default luck start method: **`days`** (section 9.2).
- Default demo birth: **2026-12-01** (section 9.2); the DST reading is not needed for it and is parked.

## 8. Proposals to the integrator (all in `docs/REVIEW-ROUND0.md`)

R1 DST reading (spec in `docs/handoff/dst-reading.md`), R4 message keys and explain templates by convention (removes the shared
edits every new module needs), R6 `ownership.test.ts` should ignore generated files, R5 convention-version bump if the luck
default changes.

## 9. State after Round 2 (Dev A)

### 9.1 What was delivered, and the patch order

Three patches on top of the Round 1 state. **Apply all three, in this order, then run the gate**: the contract test and the shared tests
cannot be green without the types and defaults they describe.

1. `A-round2-contract.patch` (class: integrator): `test/unit/contracts.test.ts` lists `calendar` and `leap` (section 3).
2. `A-round2.patch` (class: A, `npm run check:patch -- A`): lunar birth input (`engine/lunar/input.ts`, `LunarDateField.tsx`,
   `input-lunar.css`, `messages/lunar.ts`, `InputPanel.tsx`, `chartState.ts`, `engine/share/birth.ts`), exact 虚岁 and the new `days`
   default in `modules/luck.ts`, the compare view (`pages/ComparePage.tsx`, `CompareRules.tsx`, `compare.css`, `messages/compare.ts`),
   tests (`test/unit/{lunar-input,compare-page}.test.tsx`, `test/golden/{lunar-input,luck}.test.ts`), docs.
3. `A-round2-hotfiles.patch` (`--hot`): `engine/profile.ts` (`CONVENTIONS_VERSION` = 3) and one shared test (`app.test.tsx`: the luck
   expectations now follow the 2026-12-01 demo birth, checked against lunar-typescript).

### 9.2 Decisions taken (project owner's answers) and why

- **Demo birth: 2026-12-01 12:00.** Only the date was given; the time stays a neutral noon (the repository and its Pages site are public:
  keep real birth times out of defaults and fixtures). The DST reading (`docs/handoff/dst-reading.md`) is parked: the owner cares about
  correct conversion and calculation, not about this input convention.
- **Luck default: `days`** (whole calendar days and 时辰: 3 days = 1 year, 1 day = 4 months, 1 时辰 = 10 days). Reasons: (1) it is the
  classical rule as written, so what is displayed can be checked by hand with a calendar; (2) it is the default of lunar-typescript
  (`getYun(gender)` equals `sect 1`, verified), so charts agree with tools built on it; (3) the other two methods are refinements, not
  corrections: on 200 sampled births the start ages of `days` and `minutes` differ by a median of 2.6 days of life (maximum 10.7),
  so the choice moves nothing beyond that; (4) simplest to explain. `minutes` and `precise` stay as options.
  `CONVENTIONS_VERSION` is 3.
- **Exact 虚岁** (`age: 'xu'`, still the default age counting): 1 at birth and +1 at every 春节 (`nominalAge`), not +1 per January;
  after 2101-01-28, where the lunar tables end, it falls back to the old calendar-year count. Verified on 300 random births x 8 periods
  against lunar-typescript's own lunar years; the old count was wrong for more than 5% of periods.

### 9.3 Lunar birth input

`BirthInput.date` is a `YYYY-MM-DD` string in either calendar. In lunar mode its three numbers are year (1899-2100), month (1-12) and
day (1-29/30) and `leap` marks the leap month. The calendar selector converts the date both ways, so switching keeps the same day;
the leap box is enabled only in the month that is the year's leap month; the day list follows the month length; the Gregorian date is
shown (`= 2023-03-22`), and in Gregorian mode the lunar date is shown. Before 1929 a note warns that month starts can differ by a day from
historical almanacs. Nonexistent dates give the existing "invalid date" status plus a specific message. Share links carry
`calendar`/`leap` only for lunar births.

### 9.4 Compare view

The same birth under two sets of time rules (solar mode, rollover): the current rules next to alternative rules chosen on the page.
Pillars are listed with the differing cells marked, plus day-master strength, useful elements (扶抑) and luck for both. Year and month
cannot differ (absolute instants), which the page says. State: `altRules` (a signal in `CompareRules.tsx`); the data comes from
`analyzeWith(rules)` and `evaluateFor(analysis)` which `chartState.ts` now exports (the chart uses the same two functions).

### 9.5 For Dev B: please cross-check

- Break once, as the protocol asks: `engine/lunar/input.ts` (swap the leap flag), `LunarDateField.tsx` (`canLeap`), `luck.ts` (the
  `nominalAge` call), `ComparePage.tsx` (the `cell()` marker). Each should turn a named test red (I did these four).
- If `NamePage` shows or edits the birth date, use `birthSolarDate(birth.value)` for the Gregorian date: `birth.value.date` may now be a
  lunar date.
- Main bundle: +14.3 kB raw / +5.2 kB gzipped over Round 1 (lunar engine and data now reach the app through luck, plus the lunar
  field, the compare page and their messages). If B needs room, lazy-loading `ComparePage` is the next saving (the page registry is
  shared, so that is an integrator change).

### 9.6 Next for Dev A (Round 3, suggestions)

- Compare view: choose any two _module selections_ too (for example `days` against `minutes`), and a "compare to another birth"
  mode only if the owner asks.
- Accessibility pass over my components (labels, focus order, contrast of the diff colour) and the `zh-Hant` interface (M8).
- A convention-version field in share links (review R9) if the project goes public.

## 10. State after Round 3 (Dev A)

### 10.1 The patch, and how it was rebased

The baseline is `auspex_1` (Round 0, my Rounds 1-2, Dev B's Rounds 1-2, per-developer documents). My earlier Round 3 was written on my
Round 2 tree and edited shared documents; it is **redone on `auspex_1`** under the new rules: one patch, `A-round3.patch`, **class A only**
(`npm run check:patch -- A A-round3.patch` -> OK). No hot patch, no contract change, no shared file. Every file of mine in `auspex_1` was
byte-identical to my Round 2 state, so the code applied without a conflict; the documents were moved: what I had written into
`docs/NEXT.md`, `docs/DESIGN.md`, `docs/REVIEW-ROUND0.md` is here, in `docs/design-A.md`, in `docs/review-A-round3.md` and in
`docs/handoff-A/`; what belonged to shared documents became the proposals [A-P1](next-A.md) and [A-P2](next-A.md).

Gate on `auspex_1` + this patch (Node 22): lint, typecheck and build pass; 552 of 553 tests pass; the one failure is **not mine and
was there before**: [A-R4](review-A-round3.md) (a docs link in Dev B's files). Main bundle 214.6 kB raw / 87.6 kB gzipped (202.8 / 84.0
before): +3.6 kB gzipped, nearly all of it the family view.

### 10.2 Delivered

- **Fixes to what I shipped.** The city loader cached a rejected import for good ([B-R1](review-B-round2.md): fixed, with the retry
  button, a usable manual longitude and zone, one load for a city named by a link, a prefetch on focus); every field of a shared birth is
  bounded and `leap` is valid only with `calendar: 'lunar'`; a birth the parser would refuse (a cleared longitude gave `lon: null`) is
  left out of a link instead of making the whole link unopenable; `data/lunar.json` records the pre-1929 rule and the oracle version;
  hand-worked fixtures pin the `days` luck method exactly on a 时辰 and a midnight boundary. Register: [A-S1](next-A.md), [A-S2](next-A.md).
- **Parents and the family view** (compare route, tab "Family"): per person the four pillars, day master, the zodiac by 立春 and by
  春节, element shares, a pooled family column, and relations between zodiac branches (六合 六冲 六害 六破, 三合 for a triad). Facts only. The
  parents' data is page state: never in a share link, never stored (a test asserts it). Found by the tests and fixed: a component that
  returned differently shaped trees rebuilt the form when the table appeared (focus loss while typing) ([A-S3](next-A.md)).
- **B-Q2:** provenance of `data/cities.json` and `data/lunar.json` in `data/PROVENANCE-A.md`.
- **B-Q3:** the comparison with `data/chars.json`: `docs/handoff-A/chars-comparison.md` with data and a script. It found errors in the
  primary readings of common characters ([A-R1](review-A-round3.md)) and 71 Kangxi strokes to check ([A-R2](review-A-round3.md)).

### 10.3 Why these features (the reasoning, for the owner)

The owner's first message listed parents' birth times as an input; nobody had built it, it reuses my lunar and city input, and my lunar
engine makes one thing exact that other tools get wrong (the two zodiacs). Not chosen: the DST reading (the owner does not need it),
zh-Hant (Chinese and English were asked for), export and print (a chart-page feature), a 时辰 picker (the unknown-hour candidates cover
it). The fixes come first because they are defects of shipped code that Dev B's review reproduced.

## 11. Requests, answers, proposals and register

### Requests to Dev B

| ID   | Request                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-Q1 | Rename `docs/REVIEW-B-ROUND1.md` to `docs/review-B-round1.md`: your documents already link to the lower-case name and `test/unit/docs.test.ts` fails on the baseline ([A-R4](review-A-round3.md)). On macOS: `git mv docs/REVIEW-B-ROUND1.md docs/tmp.md && git mv docs/tmp.md docs/review-B-round1.md`.                                                                                                                                                                                                                                                                                                                          |
| A-Q2 | Fix the name page in a phone and a desktop window: it scrolls sideways by 328 px and 72 px ([A-R6](review-A-round5.md)), and two of its texts are below AA contrast ([A-R7](review-A-round5.md)). The check that found it is `docs/handoff-A/browser-check/check.mjs` (README next to it); it takes a minute.                                                                                                                                                                                                                                                                                                                     |
| A-Q3 | Export the relation detection of `modules/relations.ts` as a function over any list of pillar slots (`detectRelations(slots, params)`), so that luck and annual pillars can reuse it instead of the copy in `luck.ts` ([A-S12](next-A.md)). The differential test stays as the check that nothing drifted until then.                                                                                                                                                                                                                                                                                                             |
| A-Q4 | Deliver Round 3, patch 2 (the readings of [A-R1](review-A-round3.md)) before more name features: with the readings as merged, 王颖 scores 60 and 李颖 100 for sound where the correct readings give 100 and 60 ([A-R11](review-A-round10.md)). Acceptance: every one of the 100 "not a reading" rows of `docs/handoff-A/chars-compare-pinyin.csv` gets a reading that is in its "all readings" column, and the six scores of A-R11 come out as the "corrected" values. **Delivered by Dev B** (Round 3, patches 2, 3 and 5) and checked in Round 14: [A-R12](review-A-round14.md), [A-R13](review-A-round14.md) are what is left. |

### Answers

| Request or finding                                             | Answer                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B-Q1 (retryable `loadCities`) and B-R1                         | Done in `A-round3.patch`: a rejected import is forgotten, `ensureIndex()` never rejects and reports `cityLoad`, the search shows the failure with a retry, a link that names a city triggers one load. Tests with an importer that fails once (`test/unit/place-search.test.tsx`); breaking the cache reset fails two of them. |
| B-Q2 and B-R2 (provenance of `cities.json`, `lunar.json`)      | Done: `data/PROVENANCE-A.md`.                                                                                                                                                                                                                                                                                                  |
| B-Q3 (run the draft, compare with `data/chars.json`)           | Done: `docs/handoff-A/chars-comparison.md`, `compare_chars.py` and three CSV files. Findings for you: [A-R1](review-A-round3.md), [A-R2](review-A-round3.md), [A-R3](review-A-round3.md).                                                                                                                                      |
| B-R3 (bundle) and B-P1 (lazy pages)                            | Agree. My share is +3.6 kB gzipped in Round 3 (the family view). `ComparePage` has no state that needs to load early; a lazy page needs only the registry change.                                                                                                                                                              |
| review-B-round1.md X1                                          | Done by Dev B ([review-B-round2.md](review-B-round2.md)).                                                                                                                                                                                                                                                                      |
| X2                                                             | Answered by B-Q3 above.                                                                                                                                                                                                                                                                                                        |
| X3 (exact 虚岁 changes results)                                | Handled in Round 2: `CONVENTIONS_VERSION` is 3. I kept one meaning for `xu`; the calendar-year count was a placeholder until the lunar data existed.                                                                                                                                                                           |
| X4 (lazy chunk failure)                                        | Fixed (see B-Q1).                                                                                                                                                                                                                                                                                                              |
| X5 (bounds of the shared birth)                                | You retracted the `placeId` part. Round 3 still bounds every field and ties `leap` to the lunar calendar ([A-S2](next-A.md)).                                                                                                                                                                                                  |
| X6 (record the pre-1929 rule and oracle)                       | Done: `data/lunar.json` `meta.earlyOffsetRule`, `meta.verifiedAgainst`. The HKO comparison stays open ([A-S4](next-A.md)).                                                                                                                                                                                                     |
| X7 (a fixture on a boundary)                                   | Done: four hand-worked boundary cases in `test/golden/luck.test.ts`.                                                                                                                                                                                                                                                           |
| X8 (documentation conflicts)                                   | Solved by the per-developer documents; this round is the first one written under them.                                                                                                                                                                                                                                         |
| B-Q4 (chart page scrolls sideways by 64 px at 375 px, English) | Done in Round 5 ([A-S11](next-A.md)): the 46-character luck option label was the cause; labels are 30 characters at most (16 in Chinese), `test/unit/input-labels.test.ts` guards it. Checked again on the merged tree in Round 7: no route scrolls sideways at 390 px.                                                        |
| B-R4 (the start-age highlight of the luck tab is not asserted) | Done in Round 14: `compare-luck.test.tsx` checks every column of every method row, with births two whole days before a 节 for which the three ways of counting agree on the start age, and four mutations of the highlight (always on or never on, per column) fail it.                                                        |

### Proposals to the integrator

| ID   | Proposal                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-P1 | Add a rule to `docs/EXTENDING.md`: a component that shows a form and a result must not return differently shaped trees for different states (`return sections` in one state, `<>{sections}{table}</>` in another), because Preact then rebuilds the form and a user typing in it loses focus. Keep fixed slots with `null` placeholders and test that the form keeps its DOM element.                                                                                                                                                                                                                               |
| A-P2 | In `test/unit/app.test.tsx` derive the expected first luck pillars for `DEFAULT_BIRTH` from the oracle (lunar-typescript) instead of hard-coding 庚子 and 戊戌, so a change of an A-owned default never needs a shared edit ([A-R5](review-A-round3.md)).                                                                                                                                                                                                                                                                                                                                                           |
| A-P3 | Apply `A-round4-shared.patch` (class integrator, one test): `test/unit/app.test.tsx` compares the meaning of the default link's modules (`normalizeSelection`) instead of its spelling, because links now spell out every parameter ([A-S10](next-A.md)). Without it the gate has one more red test.                                                                                                                                                                                                                                                                                                                |
| A-P4 | A CI smoke test of the built site: the script exists now (`docs/handoff-A/browser-check/check.mjs`, README next to it). What is left for the integrator is the workflow step: `npm run build`, install the two packages outside the repository (`npm i --no-save` in a temporary directory), run the script, upload `out/` as an artifact. It exits 1 on a FAIL.                                                                                                                                                                                                                                                    |
| A-P5 | Harden the shared stylesheet so that one long label or sentence cannot break a phone page: `.stack > .card { min-width: 0 }`, `select { max-width: 100% }`, `.fields label { min-width: 0 }`, no blanket `white-space: nowrap` on table cells, and a 24 px minimum height for inputs, selects, buttons and `summary` ([A-R9](review-A-round5.md), [A-R10](review-A-round5.md)). **Round 9 delivered the 24 px minimum heights** (also for checkbox and radio labels, which are tapped through their label) in `A-round9-hot.patch`; the overflow hardening is not needed now (the browser check finds no overflow). |
| A-P6 | Text-safe element colours (`--wood-text`, `--earth-text`, `--metal-text`, `--fire-text`) for every place where an element name or character is text on a light card ([A-R8](review-A-round5.md); values in the finding). The dark scheme already passes. **Round 9 delivered it** in `A-round9-hot.patch`, by darkening the light-scheme element colours (and `--water`) in the stylesheet instead of adding `-text` variants: one file, no component touched.                                                                                                                                                      |
| A-P7 | Ownership: add `src/engine/modules/luck*`, `test/golden/luck*` and `test/golden/lunar*` to Dev A's patterns (`docs/ownership.json`), so that luck code and tests can be split into files without a shared edit; today everything about luck lives in `luck.ts` and `luck.test.ts`. Round 7 adds `src/ui/components/Luck*` and `test/unit/luck*` for the same reason: `Luck.tsx` now holds the months component and a second file needs a name that matches one of my patterns.                                                                                                                                      |

### Decisions needed from the project owner

| ID   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-D1 | **Partner compatibility (合婚): option (b), facts only, built in Round 13** (the owner asked for features). Option (c), a score by school, is not built: it needs the owner's choice of school and weights.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| A-D2 | Conventions version in share links ([A-S6](next-A.md)): now, or later? Context: a link spells out every parameter since Round 4, so a changed default no longer changes an old link. What is left is a changed _algorithm_ (for example a corrected 节 table): the old link then shows the new result silently. A version field means a contract change (`SharedState`, announced as a P item, `contracts.test.ts`, a parser, a notice on opening an older link) and it only _warns_: old algorithms are not kept, so it cannot reproduce them. Options: **(a) later**, when an algorithm first changes or before a public announcement; **(b) now**, as a separate integrator patch (like `A-round2-contract.patch`), about half a round. Recommendation: (a): no algorithm has changed since Round 4, the change touches three shared files, and your rule is to confirm every critical change. Default without an answer: (a). |
| A-D3 | **Decided by the owner: fix the accessibility issues. Delivered in Round 9** (`A-round9-hot.patch`: text contrast of the element colours in the light scheme, minimum tap-target height of 24 px).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

### Own register

| ID    | Item                                                                                                                                                                                                              | Status                                                                                                                                                                                                                                                                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-S1  | The city loader cached a rejected import; `cityLabel` started a load on every render                                                                                                                              | done in Round 3                                                                                                                                                                                                                                                                           |
| A-S2  | Share-link birth unbounded; a cleared longitude made the whole link unopenable                                                                                                                                    | done in Round 3                                                                                                                                                                                                                                                                           |
| A-S3  | A form was rebuilt when a table appeared (conditional return shapes)                                                                                                                                              | done in Round 3 for the family view; the rule is proposed as [A-P1](next-A.md)                                                                                                                                                                                                            |
| A-S4  | Pre-1929 lunar months not compared with the HKO table (not reachable from the sandbox)                                                                                                                            | done in Round 14, with the web tool (not the sandbox): the HKO solar-term pages of 2014 and 2015, the 2026 conversion table and 17 pre-1929 month starts of 1905, 1924, 1925 and 1927 agree (`test/golden/lunar-hko.test.ts`); the other years of HKO's 1901-2100 tables are not compared |
| A-S5  | Compare view for two module selections                                                                                                                                                                            | done in Round 4 for the part that matters and is mine: the luck conventions tab (every start method and age counting side by side). A generic two-selection editor would need the parameter labels of the shared modules panel, which are not exported; not planned                       |
| A-S6  | The conventions version is not in share links: a changed default changes what an old link shows (`review-A-round0.md` R9)                                                                                         | half done in Round 4: links spell out every parameter, so a later change of a default no longer changes an old link. Still open: a change of a module's algorithm changes old links silently; a version field in `SharedState` is a contract change, wanted before any public release     |
| A-S7  | Accessibility pass over my components; a CI smoke test of the built site                                                                                                                                          | done in Rounds 4-5 for my components: structure checks in jsdom and, in a real browser, contrast, focus, tap targets, sideways scrolling in both languages (`docs/handoff-A/browser-check/`). The CI smoke test needs shared files ([A-P4](next-A.md))                                    |
| A-S8  | No UI of mine has been looked at in a real browser (jsdom only, like Dev B's)                                                                                                                                     | done in Round 5: Chromium 158 from an npm package, the built site, screenshots looked at; the check is reusable and found one regression of mine ([A-S11](next-A.md)) and five findings in other files ([A-R6](review-A-round5.md) to [A-R10](review-A-round5.md))                        |
| A-S9  | The family table had an empty header cell (a screen reader announced nothing for the row-header column)                                                                                                           | done in Round 4, found by the new accessibility test                                                                                                                                                                                                                                      |
| A-S10 | A shared test pins the spelling of the default link (`modules: DEFAULT_SELECTION`), so spelling parameters out needed a shared edit                                                                               | the edit is proposed as [A-P3](next-A.md)                                                                                                                                                                                                                                                 |
| A-S11 | A 46-character option label (`optLuckAgeXu`, Round 2) and an 18-character Chinese one made the chart page scroll sideways on a phone: a select is as wide as its longest option                                   | done in Round 5: labels shortened to 30 characters (English) and 16 (Chinese), explanation moved into the luck conventions tab, `test/unit/input-labels.test.ts` guards it                                                                                                                |
| A-S12 | `interactionsOf` (luck.ts) re-implements the pair and group detection of `relationsModule` for one external pillar; the two can drift apart                                                                       | guarded by a differential test (20,000 random charts, with and without 半合) in `test/golden/luck.test.ts`; the clean fix is [A-Q3](next-A.md)                                                                                                                                            |
| A-S13 | The finder assumes the chart's current place and time rules; a birth recorded under other conventions finds other dates                                                                                           | by design and said in the panel ("Searched at …"); a place field inside the finder is possible later                                                                                                                                                                                      |
| A-S14 | The annual list is labelled by Gregorian year ("2028 戊申") but the pillar runs from 立春 (2028-02-04) to the next 立春: January and early February belong to the previous pillar, and the list could not show it | done in Round 7: the months under each year show every 节 and a note says it; the list itself is unchanged (it is the usual convention)                                                                                                                                                   |
| A-S15 | Month instants are shown in Beijing time (UTC+8), not in the zone of the birth place                                                                                                                              | by design (section 15.4); the place zone is possible later and would need a zone parameter for `monthlyPillars` callers                                                                                                                                                                   |
| A-S16 | The lunar year field cannot be emptied (clearing shows 0) and a year typed with too many digits resets to 2026                                                                                                    | fixed in Round 14 at the owner's request: the field shows what is typed, the date follows a whole year of one to four digits, and the field shows the date's year again on blur                                                                                                           |

## 12. State after Round 4 (Dev A)

### 12.1 The patches

On top of my Round 3 (which is on `auspex_1`): `A-round4.patch` (class A, `npm run check:patch -- A` OK) and `A-round4-shared.patch` (class
integrator: one line of one shared test, [A-P3](next-A.md)). Gate with both patches and the rename of [A-Q1](next-A.md) applied: lint,
typecheck, build and all tests pass. Main bundle +1.1 kB gzipped (88.7 kB).

### 12.2 Delivered, and why these

The open register decided it (section 11), in this order:

1. **Links reproduce the chart** ([A-S6](next-A.md), half). The app's difference from other tools is the receipt: what was computed, under
   which conventions. A link that omits a parameter means "whatever the default is when somebody opens it": my own Round 2 changed
   the luck default and would have changed every link made before. `resolvedSelection()` now writes every parameter of every active
   module (dependencies included) into the link; old links without parameters still open and take the defaults. No contract change: the
   parser already accepted explicit parameters. A link of rules and modules stays under 400 characters (tested). What remains is the
   change of an algorithm, which needs a version field (contract).
2. **Luck conventions tab** ([A-S5](next-A.md)). The luck start is where conventions disagree and the module is mine, so the labels and
   the oracle are mine too. One birth, every start method (`days`, `minutes`, `precise`) and both age countings side by side, the current
   setting marked, differing cells highlighted. The `days` and `minutes` rows are checked against lunar-typescript's `Yun` (sect 1 and 2).
   Also corrected: the doc comment of `age: 'xu'` in `luck.ts`, stale since Round 2.
3. **Accessibility smoke test** ([A-S7](next-A.md), half) of my interface in both languages: every control has a name, groups have
   legends, tables have header cells and row headers, ids are unique. It found a real defect on its first run ([A-S9](next-A.md)).

Not chosen, with reasons: a real-browser check ([A-S8](next-A.md): no browser in the sandbox, nothing to install from the allowed hosts);
the HKO comparison ([A-S4](next-A.md): unreachable); the DST reading (the owner does not need it); the version field (contract change,
nobody has asked for a public release).

### 12.3 Mutation checks

Each of these failed a named test, and each change was confirmed by a diff before running: link written without parameters (5 tests),
parameters of disabled modules written (2), a panel row that ignores its own method (1, after the test was strengthened: the first
version did not notice), the highlight removed (1), the empty header cell (2).

## 13. State after Round 5 (Dev A)

### 13.1 The patch

On top of Round 4: `A-round5.patch` (class A, `npm run check:patch -- A` OK, no shared file, no contract). Gate: lint, typecheck, build and all
tests pass (with the rename of [A-Q1](next-A.md) and the shared test patch of [A-P3](next-A.md) applied, as before).

### 13.2 Why this, and what it found

Every test of both developers runs in jsdom: no layout, no CSS, no fonts, no focus. [A-S8](next-A.md) had stayed open for four rounds because
the sandbox has no browser. A headless Chromium turns out to ship inside the npm package `@sparticuz/chromium` (the registry is reachable), so
Round 5 is the first look at the real site: `docs/handoff-A/browser-check/check.mjs` (checks and limits in its README), screenshots viewed.

- **A regression of mine** ([A-S11](next-A.md)): my Round 2 option label made the chart page 49 px too wide on a phone; the Chinese one too. Fixed, and a
  jsdom test guards the label length (it found the Chinese label before the browser did).
- **My own layout:** the compare tables kept every cell on one line (inherited from the shared stylesheet), so a phone showed only the
  first column; the parent form was one long column. Both fixed and looked at again in the browser.
- **Findings for others:** the name page does not fit a screen ([A-R6](review-A-round5.md)), colour and tap-target problems in the shared stylesheet
  ([A-R8](review-A-round5.md), [A-R9](review-A-round5.md), [A-R10](review-A-round5.md)), with proposals [A-P5](next-A.md) and [A-P6](next-A.md) and the request [A-Q2](next-A.md).
- **Confirmed in the browser:** the lazy city chunk, the share link round trip, the lunar input, and that the parent form keeps focus.

### 13.3 Not chosen

The conventions version in links (needs a contract change and nobody has asked for a public release), the HKO comparison (unreachable), the
DST reading (not needed).

## 14. State after Round 6 (Dev A): features first

### 14.1 The patch, and the owner's instruction

The owner asked for functionality and features before UI work, unless UI is requested. Round 6 is therefore two new functions, with only the
minimum of interface they need to be usable. `A-round6.patch` on top of Round 5: class A (`npm run check:patch -- A` OK), no shared file, no
contract change. Gate: lint, typecheck, build and all tests pass (with the rename of [A-Q1](next-A.md) and the shared test patch of [A-P3](next-A.md), as before).

### 14.2 Delivered, and why these two

Chosen from what a BaZi user can do in other tools and cannot yet do here, inside my lane (input, calendar, luck):

1. **Date from pillars (八字反推).** Pick the four pillars (the hour optional) and list every clock reading between 1900 and 2100 whose chart
   has them, under the place and the time rules of the chart; "Use this date" puts one into the input. Why: many people have their chart
   from a fortune teller or an older app and no birth date, and a chart can be checked against its own date. It starts on the current
   chart, so it also shows the other dates with the same pillars (a chart repeats about every 60 years). Engine: `engine/lunar/finder.ts`,
   built on the same pure `computePillars` as the forward direction: only the BaZi years that carry the year pillar, only the month window
   from the solar-term table, sampling every 30 minutes, every edge bisected to the minute, each result confirmed by `analyze`; about 45 ms
   per search. Impossible combinations (a month stem that does not follow the year stem, an hour stem that does not follow the day stem)
   are reported with the reason instead of an empty list. Verified: against lunar-typescript on 120 random dates; round trip with `analyze`
   for all 3 x 2 time rules in four places including three DST zones (40 charts); the minute before and after each range does not match (15
   charts, edges); 3 mutations caught.
2. **How luck periods and years meet the chart (大运和流年 × 原局).** Each luck period and each annual pillar now carries its relations with
   the natal pillars: 五合 and 相冲 of stems; 六合 六冲 六害 六破 刑 自刑 of branches; 三合 (and 半合), 三会 and 三刑 groups that the new pillar
   completes. Why: this is the part of a chart reading that looks forward, and the data was already there (the annual pillars) without
   their meaning. Verified against `relationsModule` of Dev B as an oracle: the luck pillar is placed as the fourth pillar of a chart and
   the two lists must be equal, on 20,000 random charts (with and without 半合); three mutations caught; 2032 壬子, 2029, 2030 and the first period were worked out by hand for the default chart and are asserted in the card.
   Facts only, no verdict (as the family view).

### 14.3 Not done, on purpose

Partner compatibility (合婚) between any two charts (the family view could be generalised; it would need a second person form and a decision
about which relations count), saved profiles (personal data), the conventions version in links (contract change), UI polish (not requested).

## 15. State after Round 7 (Dev A): months of a year

### 15.1 The patch

Baseline: `auspex.zip`, the integrator's merge (all my patches, the rename of [A-Q1](next-A.md) and the shared test patch of [A-P3](next-A.md) are in
it): lint, typecheck, build and 626 tests pass before the patch. `A-round7.patch` on top: class A (`npm run check:patch -- A` OK), no shared
file, no contract change. Gate on the baseline plus the patch (Node 22): lint, typecheck, build and 645 tests pass (+19). Main bundle 235.7 kB raw /
94.4 kB gzipped (+2.3 / +0.4).

### 15.2 Delivered, and why this

**流月: the twelve month pillars of a BaZi year, under each annual pillar of the luck card**, each with its 节 and the instant it opens (Beijing time),
and how the month meets the natal chart (the same 合冲刑害 rules as the luck and annual pillars, from `interactionsOf`). Engine:
`engine/lunar/months.ts` (`monthlyPillars(year, natal)`); UI: a closed section per year in `Luck.tsx`, built when opened.

1. It closes a gap in what I shipped ([A-S14](next-A.md)): the annual list says "2028 戊申", but the pillar changes at 立春 (2028-02-04 15:31),
   so January and early February 2028 are still 丁未. A reader could not see that. The months list every 节, and a note says it.
2. It completes the forward-looking part of a reading: 大运 to 流年 to 流月. Every BaZi tool offers it, and nothing is new in the data: the solar-term
   table and `interactionsOf` are the existing, tested sources. So the new code is small (42 lines of engine code) and almost all of the work is the check.
3. It is inside my lane without a shared file: a new file in `engine/lunar/`, the luck component, card and messages.

Not chosen, with reasons: 合婚 ([A-D1](next-A.md): needs your decision on scope); 小运 (the pillars before the first luck pillar: little used, and the
conventions differ); 流日 (a calendar, not a chart feature); a "current month" mark (depends on the clock: not deterministic, not testable the way the rest is).

### 15.3 Verification

- **Oracle: lunar-typescript**, all 2,400 months of 1900-2099: the month pillar and the year pillar at the middle of each month; the 节 instants of its
  table within 3 s up to 2026 and 20 s after (measured: 3 s and 17 s: the predicted deltaT, as in `data/PROVENANCE.md`).
- **Forward engine** (`jieAt`, `computePillars`), every 7th year: each month opens exactly at its `jieAt` start, the second before belongs to the previous
  month, and `computePillars` in the middle of the month gives the same month and year pillar.
- **By hand**: 2024 (甲辰: 丙寅 to 丁丑 and the 12 节 names), the first month of each of the ten year stems, and two months of 2024 against 壬申 甲午 丁酉
  (丙寅: stem clash, 六冲, 刑, 半合 fire; 丙子: stem clash, 六冲, 破, 半合 water), worked by hand before the first test run. The UI test works out 2028 (戊申: 甲寅 to 乙丑,
  丙辰 六合 酉, 戊午 repeats 午 twice, once with the hour unknown) and the 节 instants against the oracle's table.
- **Mutations** (each confirmed by a diff, each failed a named test): the 丑 month opened at this year's 小寒; the 五虎遁 stem shifted by one; the 节 index
  shifted; the natal list cut; the year limit widened; the card passing the hour pillar when the hour is unknown; Beijing time as UTC+7; months built while closed; the
  节 names shifted; the 2100 bound removed.
- **Real browser** (`docs/handoff-A/browser-check/`, new flow): on 390 px the first year of the first period lists 12 months, the page does not scroll sideways, the
  first row is 甲寅 from 立春; the screenshot was looked at.

### 15.4 Conventions

- The 节 instants are shown in **Beijing time (UTC+8)**, the convention of almanacs: one fixed zone, no daylight saving to explain, and a link or screenshot
  reads the same everywhere ([A-S15](next-A.md)). Before 1929 Beijing local mean time would differ by 14 minutes; the display ignores that.
- Interactions are with the **natal** pillars only (as for the luck and annual pillars), not with the period or the year above.
- The months exist for BaZi years 1900-2100 (the term table); a year past 2100 shows no months section.
- `engine/lunar/months.ts` is not exported from `engine/lunar/index.ts` (it imports `modules/luck`, which imports that index).

### 15.5 Status of the open requests, and what is next

Browser check on the merged tree: 5 FAIL, 12 WARN, 20 flow checks passed. No route scrolls sideways at 390 or 1280 px: [A-R6](review-A-round5.md) is
fixed by Dev B's Round 3. What remains is in shared code or B's pages: text contrast in the light scheme (the element colours as text: Earth 3.26:1 on the
chart page, Metal 3.7:1 on the name page: [A-R7](review-A-round5.md), [A-R8](review-A-round5.md), which [A-P6](next-A.md) fixes) and tap targets under 24 px
(inputs 20 px, a `summary` 18 px: [A-P5](next-A.md)). So [A-Q2](next-A.md) is half done and [A-Q3](next-A.md) has no answer yet. Nothing in this round depends on them.

Next candidates for me, in this order unless you say otherwise: (1) the conventions version in share links ([A-S6](next-A.md)): a contract change that I
would send as a separate integrator patch (as `A-round2-contract.patch`), worth doing before any public announcement; (2) the HKO comparison
([A-S4](next-A.md)) when the site is reachable; (3) [A-D1](next-A.md), if you want it.

## 16. State after Round 8 (Dev A): the new section audited, and why there is no new feature

### 16.1 The patch

`A-round8.patch` on top of Round 7: class A, three files (`docs/next-A.md` and two files of `docs/handoff-A/browser-check/`), no code, no shared file,
no contract change. Gate: lint, typecheck, build and 645 tests pass (as in Round 7).

### 16.2 What I did

Round 7 looked at the months in a real browser only on a phone in the default theme. The browser check now has an audit state `months` (a man's chart,
the first period's annual list and the first year's months open, everything else on the page removed so that only the luck card is audited): phone
(English and Chinese) and desktop, light and dark. A failing contrast now reports how many elements fail at each ratio.

- **Dark scheme: clean. No sideways scrolling. No console error.**
- **Light scheme: three FAILs of one kind**: 127 text elements, at three ratios only: 3.26:1 (51), 3.7:1 (36), 4.07:1 (40). These are earth, metal and wood
  exactly as in [A-R8](review-A-round5.md): the pillar characters are coloured by element. So the section adds instances of a known defect and no new kind of
  defect (the section's own muted text passes). The fix is [A-P6](next-A.md) (see [A-D3](next-A.md)).
- **Tap targets (warning)**: `summary` 18 and 22 px high, the same as the existing annual summary ([A-P5](next-A.md)).

### 16.3 Why no new feature this round

What is left in my lane is blocked on you or is not worth its cost, so I did not invent a feature:

- 合婚 needs your scope ([A-D1](next-A.md)); the conventions version is a contract change that your rule asks me to confirm first ([A-D2](next-A.md)); the shared
  accessibility fixes need your word on UI ([A-D3](next-A.md)); the HKO comparison needs a site the sandbox cannot reach ([A-S4](next-A.md)).
- Considered and rejected: the exact start date of every luck period (the first one is shown already, the others are the same day ten years later, and the
  grouping by calendar year is the one lunar-typescript and the usual tools use); 小运 and 流日 (little used, conventions differ); a mark for the current month
  (depends on the clock, so it cannot be tested like the rest).
- Best use of your time: answer A-D1 to A-D3 (each has a default, so silence is also an answer). Each is one line from you.

## 17. State after Round 9 (Dev A): accessibility fixes

Decision [A-D3](next-A.md) was yes. Two patches on top of Round 8:

- `A-round9-hot.patch` (`npm run check:patch -- A A-round9-hot.patch --hot`): the shared stylesheet `src/ui/styles.css` and a new test `test/unit/contrast.test.ts`.
  The integrator applies it last. Light scheme only: `--wood` #2f8f4e to #287a42, `--fire` #d2433d to #bd3c37, `--earth` #b9852a to #8b6420, `--metal` #7a8696 to
  #626b78, `--water` #2f78c0 to #2b6cb0 (every element colour is text somewhere, at least 4.5:1 on `--card` and on `--bg`; the dark scheme already passed and is
  unchanged). A 24 px minimum height for buttons, selects, text-like inputs, `summary` and `label.inline` (checkbox and radio labels).
- `A-round9.patch`: this file only.

`test/unit/contrast.test.ts` computes the WCAG ratio of every text token in the three theme blocks of the stylesheet and checks that the height rules exist; five
mutations (old earth, old water, a lighter `--muted`, a dark `--metal` in the dark scheme, each rule removed) each fail a named test. Browser check on the build:
0 FAIL, 0 WARN, 20 flow checks passed (before: 8 FAIL, 17 WARN).

## 18. State after Round 10 (Dev A): what the open reading errors cost

No code. [A-R11](review-A-round10.md) measures the open finding [A-R1](review-A-round3.md) on real names (the sound score of 王颖 and 李颖 is wrong, in opposite
directions), and [A-Q4](next-A.md) asks Dev B to deliver the readings patch first. The suggestion pool is nearly clean (two of 217 characters), so the effect is
on typed names with one of the 100 characters.

## 19. State after Round 11 (Dev A): an exploratory pass over the birth form

`docs/handoff-A/browser-check/explore.mjs` (new; usage in its header and in the README next to it) drives the birth form in a real browser and exits with 1 when an
expectation fails: 28 checks, all pass on the merged tree plus Rounds 9 and 10. It covers the edges of the date range and empty fields (with their messages), the lunar
year field typed key by key, a custom place with a bad longitude and a bad time zone, a clock time that did not exist and one that happened twice (New York), luck
for a woman in a yang year (reverse), an unknown hour, a share link with birth data opened in a new page (gender, unknown hour and pillars come back), and 60
random births on the Beijing civil clock against lunar-typescript (year, month and day pillars and the hour branch; not 1940-1949, when Shanghai kept daylight
saving and the "civil clock (standard time)" reading removes it by design). One mutation (the month stem rule shifted by one) turns four of the checks red.

No functional defect in my area. One cosmetic finding, [A-S16](next-A.md). No console error or uncaught exception in any scenario.

## 20. State after Round 12 (Dev A): "now" in the luck card

The luck card now says where the chart stands today. Engine `engine/lunar/now.ts` (`luckNow`, not exported from `engine/lunar/index.ts`: same import cycle as
`months.ts`); two additive fields of the luck value: `LuckPeriod.start` (the exact start of every period) and `LuckValue.birth`.

- **A "Now" block** above the list: the luck pillar in force (dates, 虚岁 now, its relations with the natal chart), the BaZi year (from its 立春) with its relations, the
  year against the luck pillar in force (岁运: 半合, 六冲 and so on, named as luck stem or luck branch), and the month (from its 节). Before the first luck pillar it says
  when that starts; after the last listed one it says so and tells you to raise the number of pillars.
- **Marks and open lists:** a "now" badge on the period, the year and the month in force; the period's annual list and that year's months are open when the page loads.
- **Every period shows the date it starts** ("from 2038-11-21"), not only the first.
- **Conventions:** today is the viewer's calendar date (device clock and time zone). A luck pillar changes on its start date, which is a date on the birth record's clock,
  so for a viewer far from the birth place the change can come a day early or late. The year changes at 立春 and the month at its 节, both to the second. The annual
  rows keep their Gregorian labels; the badge goes to the row of the BaZi year in force, so in January and early February it is on the previous year's row.
- **Checks:** engine, 300 births x 8 period starts and 600 moments (period in force, year and month pillars, 虚岁) against lunar-typescript, plus hand-worked dates
  (the pillar changes on 2028-11-21, the year on the second of 立春) and 5 mutations; UI, 9 tests with the clock pinned and 5 mutations; real browser, a new flow at a
  pinned 2030-05-10 on a phone. The browser check now pins every page's clock (`DEFAULT_NOW` in `check.mjs`), because the card reads it. Gate: lint, typecheck,
  build, 669 tests; browser check 0 FAIL, 0 WARN, 23 flows; `explore.mjs` 28 of 28.

## 21. State after Round 13 (Dev A): partner view (合婚)

A fourth tab on the compare route, "Partner (合婚)": the chart on the Chart page against a partner's birth. Facts only, no score and no verdict (option (b) of [A-D1](next-A.md)).

- **Input:** the same birth form as for the parents (solar or lunar date, optional hour, place, daylight-saving readings). Page state only: not in share links, not stored.
- **Side by side:** the four pillars, the day masters, the zodiac by 立春 and by 春节, the useful elements (扶抑) of each, the elements missing from each chart, and the five-element shares of each and of both pooled.
- **Day masters as ten gods of each other:** seen from yours, the partner's is 食神 (for example), and the reverse.
- **Useful elements across:** the partner's share of your useful elements and yours of theirs.
- **Relations between the two charts** (`ComparePartnerLogic.crossRelations`): each pillar of the partner against all of yours, with the rules of the luck and annual pillars (`interactionsOf`): 五合 and 相冲 of stems; 六合 六冲 六害 六破 刑 自刑 of branches; the triads a pillar completes with two of your branches. A pair of pillars is listed once, under the partner's pillar.
- **Spouse palace (夫妻宫):** the relation between the two day branches only.
- **Files:** `ComparePartner.tsx`, `ComparePartnerLogic.ts`, `ComparePartnerState.ts`; messages in `compare.ts`; `tallyOf` of the family view is exported and reused.
- **Checks:** hand-worked relations (丙寅 and 丙子 against 壬申 甲午 丁酉, the spouse palace, the ten gods table) and the symmetry of pair relations over 600 random pairs of charts (what B shows against A is what A shows against B); UI tests with hand-worked cases for a real partner (1990-06-15: 庚午 壬午 辛亥, from lunar-typescript), the useful-element lists read back from the table, a skipped clock time, the form keeping its place when the table appears, nothing reaching a link or storage, Chinese; 9 mutations, each failing a named test; the accessibility smoke test; in a real browser the partner audit (contrast, targets) is clean and a new phone flow passes; `explore.mjs` now checks 40 random partner dates against lunar-typescript (29 checks).

## 22. State after Round 14 (Dev A): Dev B's fixes checked, the lunar year field, the HKO comparison

Baseline: `auspex_1.zip`, the integrator's merge with Dev B's Round 3 patches 2 to 5 (and all of my rounds): lint, typecheck, 760 tests and build pass.

- **Dev B's readings fix checked** ([A-R1](review-A-round3.md)): all 100 characters have a default that is a valid reading in Unicode's data and in pypinyin; 子 is zǐ, 颖 yǐng; across the table 90 defaults are unknown to pypinyin (87 rare characters and the radicals 忄扌氵). Dev B's rulings on the 11 disputed and on 晟 are fair. Of [A-R2](review-A-round3.md) I withdraw what is left: his reasons (禸 and 者 undercounted, 𦣞 overcounted) are specific. New, small: [A-R12](review-A-round14.md), [A-R13](review-A-round14.md).
- **The lunar year field** ([A-S16](next-A.md)) shows what is typed; tests in `lunar-input.test.tsx`, four mutations.
- **HKO** ([A-S4](next-A.md)): the solar-term times of 2014 and 2015 agree within 31 s (HKO gives whole minutes), the 2026 table agrees for all 365 lunar days and 24 term dates, and 17 lunar month starts before 1929 (including the leap 4th month of 1925) agree. `test/golden/lunar-hko.test.ts` keeps the facts. HKO's pages are reachable with the web tool, not from the sandbox; the facts were copied by hand.
- **B-R4 closed** (answers table above).
