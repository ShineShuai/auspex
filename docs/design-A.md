# Dev A: design notes

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).
> Moved here **unchanged** from `docs/NEXT.md` / `docs/DESIGN.md` / `docs/REVIEW-ROUND0.md` when documents became per developer. Where
> the text says `docs/NEXT.md`, read `docs/PROTOCOL.md` (sections 1-6) or this file (plan and sections 7-9); `docs/handoff/` is now
> `docs/handoff-A/`; `docs/REVIEW-ROUND0.md` is now `docs/review-A-round0.md`; the "Dev A" sections of `docs/DESIGN.md` are
> `docs/design-A.md`. Section numbers 7-9 are kept so that references still work.

## Dev A: cities, lunar calendar, luck `days` (Round 1)

- **Cities** (`tools/gen_cities.py` -> `data/cities.json`, `src/data/cities.ts`, `ui/components/PlaceSearch.tsx`).
  Source: GeoNames through PyPI `geonamescache` (geonames.org is not reachable from the sandbox). Selection: every CN, HK, MO,
  TW city plus every other city of 100,000+ people: 7,793 rows, 399 kB raw (408 kB as a chunk), 196 kB gzipped, a lazy chunk (`import()` on
  first search). Main bundle: +1.9 kB gzipped for the search itself, +1.2 kB for the Learn-page credits and the luck option (143.63 -> 150.69 kB
  raw, 62.66 -> 65.72 kB gzipped in total). Format `{ meta, tz: [IANA...], rows: [[id, name, zh ("a|b"), cc,
  lat, lon, tzIndex]] }`, sorted by population so a search that keeps file order ranks big cities first. **China rule:** every
  CN row is `Asia/Shanghai` (GeoNames says `Asia/Urumqi`, UTC+6; birth records use Beijing time and solar time comes from
  the true longitude). Chinese names: a name X whose X+市 also exists is the proper name (深圳, not the old districts 宝安 /
  新安 that GeoNames also lists), otherwise the two shortest. 499 of 2,106 CN rows have no Chinese name (small counties):
  English search still finds them. Place ids: the built-in list keeps its ids; a chosen city is `city:<geonameid>`
  (`cityIdOf`), so `BirthInput` did not change. Search: accent-insensitive English prefix before substring, Chinese by
  prefix before substring with a trailing 市 ignored. Checked by `test/data/cities.verify.test.ts` (shape, every zone known to
  Intl, CN rule, standard offset within 35 degrees of the longitude for non-CN rows, a hand-written 20-city snapshot, size
  budget) and `test/unit/place-search.test.tsx`.
- **Lunar calendar** (`tools/gen_lunar.py` -> `data/lunar.json`, 3.4 kB; `engine/lunar/`). A month starts on the Beijing civil
  day of the apparent new moon (Sun as in `gen_jieqi.py`, Moon from ERFA `moon98`, checked to the second against published
  new moons); the month containing the winter solstice is month 11; with 13 months between two such months the first month
  without a principal term (中气) is the leap month; a lunar year starts at month 1. API: `solarToLunar`, `lunarToSolar`,
  `lunarYear`, `springFestival`, `nominalAge` (exact 虚岁: +1 at every 春节). Range: lunar years 1899-2100 (solar 1899-02-10
  to 2101-01-28). **Verification:** all 73,414 days of 1900-2100 against lunar-typescript: identical except one lunation
  (1906-04-23 .. 05-22: the new moon is at 23:52 local mean time / 00:06 UTC+8 and the historical almanac starts the month
  a day later; pinned as `KNOWN_DIFFERENCES` in the test). **Beijing time before 1929:** local mean time (UTC+7:45:40) agrees
  with the oracle far better than UTC+8 (30 differing days instead of 90, in 1 lunation instead of 3); from 1929 on all
  dates agree. A month can hold two principal terms (4 times in 1899-2102) and the sequential numbering then differs from
  the 中气 name in 5 months; the sequential rule is the official one and matches the oracle.
- **Luck `days`** (`modules/luck.ts`): the traditional count by whole calendar days and 时辰 (1 day = 4 months, 1 时辰 = 10
  days; 23:xx counts with 亥 so the index grows all day), both ends read on the clock of the birth record (offset
  `localMs - utcMs`). Equals lunar-typescript sect 1 exactly on 1,600 random births (start age, start date, ten periods);
  the test skips only births whose 节 lies within 15 s of a 时辰 boundary, where the 3 s table tolerance could flip a unit.
  The default `start` is `days` since Round 2 (`docs/NEXT.md` section 9.2).

## Dev A: lunar birth input, exact 虚岁, compare view (Round 2)

- **Lunar input**: `BirthInput.calendar?/leap?`; `date` is a `YYYY-MM-DD` text in either calendar; `chartState.birthSolarDate()` resolves it
  to a Gregorian date before `analyze()` (`engine/lunar/input.ts`: `lunarTextToSolarText`, `solarTextToLunarText`, verified against
  lunar-typescript on 600 lunar dates and every day of 1990-2030 round trip). UI in `LunarDateField.tsx`; details in `docs/NEXT.md`
  section 9.3.
- **Luck**: default `start: 'days'`; `age: 'xu'` is exact 虚岁 through `nominalAge`.
- **Compare view**: two sets of time rules on one birth (`ComparePage.tsx`); `chartState.analyzeWith(rules)` and `evaluateFor(a)` are the
  shared entry points.

## Dev A: robustness, the family view (Round 3)

- **Lazy data must be retryable.** `loadCities()` caches the promise but forgets a failure; `ensureIndex()` (UI) never rejects and
  exposes `cityLoad: idle | loading | ready | failed`, so a label never starts a load while one is under way or has failed, and the
  search box shows the failure with a retry. Test hook: `setCityImporter`. A test helper that restores the importer must not also clear
  the cache, or it hides the bug (mutation checks must change the code and fail a test).
- **Links are untrusted input, and also output.** `share/birth.ts` bounds every field (date, time, zone, place id, longitude) and ties
  `leap` to the lunar calendar; the share hook leaves out a birth that the parser would refuse, so the app never produces a link it
  cannot open (a cleared longitude gave `lon: null`).
- **Family view** (`CompareFamily.tsx`; pure logic in `CompareFamilyLogic.ts`; page state in `CompareFamilyState.ts`). Facts only: per
  person the four pillars, the day master, the zodiac by 立春 (the year pillar's branch) and by 春节 (the lunar year, from
  `solarToLunar`), the share of each element from the tally module with the user's own tally parameters, a family column in which every
  counted character weighs the same, and relations between zodiac branches (六合, 六冲, 六害, 六破 for pairs, 三合 when all three form a
  triad) from the read-only tables of `modules/relations.ts`. A switch chooses which zodiac the relations use. A new parent starts with an
  empty date and an unknown hour: nothing is assumed. Skipped or repeated clock times ask for a reading, as for the child.
- **Privacy.** The parents are page state, outside `SharedState`: not in links, not stored. A test asserts it.
- **Verification.** Zodiac against lunar-typescript's `getYearShengXiao` and `getYearShengXiaoExact` on 1,500 dates of 1930-2090 (a fixed
  UTC+8 zone: the tz database has wartime DST in Shanghai that moves 立春 by an hour; the oracle is asked for the same 12:00); a
  parent's pillars against the oracle's eight characters; pooled shares and relations by hand-worked cases.
- **Stable slots.** The component returns `{needsBirth}{sections}{results}` in every state: returning different shapes rebuilt the
  parent form when the table appeared. Proposed as a rule for shared recipes: [A-P1](next-A.md).
- **`days` method at the boundaries.** The clock offset is chosen so that the 2024 立春 falls exactly on 17:00:00 or 16:59:59, 00:00:00 or
  23:59:59, 23:00:00 and 01:00:00 of the birth's clock; expectations are worked by hand from the rule (day difference, 时辰 index
  difference with a borrowed day, 23:xx counts with 亥).

## Dev A: links that reproduce the chart, luck conventions, accessibility checks (Round 4)

- **A link spells out every parameter.** `resolvedSelection(modules)` (in `chartState.ts`) expands the selection with `resolveParams` for each
  active module, dependencies included, so an omitted parameter can never mean "the default of the day". Parsing is unchanged (it
  always accepted explicit values), old links still open. The profile ID keeps hashing only non-default parameters, so equivalent
  selections keep one ID. A changed module algorithm is not caught by this: that needs a conventions version in the link (a contract change).
- **Luck conventions tab** (`CompareLuck.tsx`): `evaluate()` of the `luck` module alone, once per option of `start` (read from the module's
  own schema, so a new option appears without a code change; the label falls back to the option id) and once per option of `age`, with
  the chart's other luck parameters. Rows show the start age (hours only when non-zero), the start date on the recorded clock and the
  first pillar with its years; ages show the first three pillars. Labels are the keys of `messages/luck.ts`.
- **Accessibility checks** (`test/unit/compare-a11y.test.tsx`): an in-house check of structure, no new dependency. It does not replace
  a real-browser check of contrast, focus order and screen-reader output.

## Dev A: what the real browser changed (Round 5)

- **Option labels are short** (30 characters in English, 16 in Chinese; `test/unit/input-labels.test.ts`): a `select` is as wide as its longest
  option and the module panel puts it next to its label, so one long label widens the whole phone page. Explanations belong to the text
  of the tab (`luckConvIntro`), not to the option.
- **Tables with sentences override the shared `white-space: nowrap`** and wrap at word boundaries; pillars (`.cell-big`) stay on one line; on a
  phone the font and padding shrink. A relative's form uses as many columns as fit.
- **A real-browser check exists** (`docs/handoff-A/browser-check/`): contrast and focus are computed there, not guessed in jsdom.

## Dev A: reverse lookup and interactions of luck pillars (Round 6)

- **`findBirths(query, place, rules)`** (`engine/lunar/finder.ts`, not exported from `engine/lunar/index.ts`: it imports `analyze`, which would
  close an import cycle through the modules). For each BaZi year with the year pillar it takes the window of the month pillar from
  `termSeconds`, samples `computePillars` every 30 minutes (day and hour pillars last at least 2 hours; the window edges are sampled, so no
  interval can fall between samples), bisects each transition to the minute and checks the middle of every range with `analyze`
  (`check`: ok, clock = skipped or repeated by DST, mismatch). The result is in the local wall clock of the place. `impossibleReason` knows
  that the month stem follows the year stem (五虎遁) and the hour stem the day stem (五鼠遁), and that with a midnight rollover the late 子 hour takes the next day's stem.
- **`interactionsOf(pillar, natal, half)`** (`modules/luck.ts`): relations of a pillar from outside the chart with the natal pillars, same
  tables and rules as `relationsModule`. Groups (三合, 三会, 三刑, 半合) are reported only when the new pillar's branch is new to the natal
  chart and completes the group (a repeated branch does not complete anything). `half` is fixed to true (the relations module's default); a
  luck parameter for it would need a label in the shared modules panel.

## Dev A: months of a year (Round 7)

- **`monthlyPillars(year, natal, half)`** (`engine/lunar/months.ts`, not exported from `engine/lunar/index.ts`: it imports `interactionsOf` from `modules/luck`, which
  imports that index). For BaZi year `year` (1900-2100) it returns the twelve months, oldest first: the stem by 五虎遁 from the year stem
  (`monthStem`), the branch from 寅, the opening 节 (立春, 惊蛰, ..., 大雪 of `year`, then 小寒 of the next January) with its unix second and the second the next
  month opens, and `interactionsOf(pillar, natal)`. Outside the table or for a non-integer year it returns an empty list.
- **Why a function and not a field of `LuckValue`**: 80 years x 12 months would put about 960 interaction lists into every evaluation, the receipt and the JSON round
  trip of the fuzz test, for something that is read one year at a time. The luck module's value is unchanged.
- **UI** (`Luck.tsx`): a `details` under each annual pillar, built only while open (`useState` fed by `toggle`), so the card keeps its DOM small. The card passes
  the natal pillars (three when the hour is unknown: with the noon assumption the hour pillar would be invented). Without `natal` the component shows no months
  (the older tests of the card render it that way).
- **Time**: Beijing time, from the unix second (`+ 8 h`), see `docs/next-A.md` section 15.4. Month rows show `YYYY-MM-DD HH:mm`, so the 丑 month's January is
  unambiguous.
- **Not the oracle's job to share a bug**: the month and year pillars are compared with lunar-typescript at mid-month, and the instants with its 节 table; the
  forward engine is a second, independent reading (`jieAt`, `computePillars`).
