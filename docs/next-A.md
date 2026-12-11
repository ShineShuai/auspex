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
2. **Lunar (`gen_lunar.py`, `engine/lunar/`): engine and data done in Round 1; the UI is Round 2.** Differences from the plan: months
   start on the Beijing civil day of the new moon in **UTC+8 from 1929 and local mean time (UTC+7:45:40) before**, because that
   agrees with `lunar-typescript` on all 73,414 days of 1900-2100 except one lunation (1906, documented and pinned in the
   test); the HKO table is not reachable from the sandbox. `BirthInput` gets `calendar` and `leap` in Round 2 (section 7.3).
3. **Luck**: the day-and-时辰 start method is done (`start: 'days'`, lunar-typescript sect 1, 1,600 random births agree exactly). Still
   open: exact 虚岁 for `age: 'xu'` (Round 2; lunar-typescript's `getStartAge` is calendar-year based, so the differential test
   compares the start _year_ and checks the exact age separately with `nominalAge`).
4. **Compare view**: two `RuleProfile` + module selections for one birth, keyed by `profileId`. **Candidate-hour list**:
   `analysis.candidates` already holds clock + four pillars per 时辰.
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
