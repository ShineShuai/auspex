# Hand-off after M4 (and next steps)

Written by the developer of M4. Read together with `docs/DESIGN.md`. Everything below was verified with
`npm run lint && npm run typecheck && npm test && npm run build` on Node 22 and 24.

## 1. What changed in M4 (the contract you build on)

Engine (`src/engine`), all pure and JSON-serializable:

| Area            | API                                                                                                      | Notes                                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Module context  | `ModuleContext.birth?` / `EvalInput.birth?: BirthFacts { utcMs, localMs, gender? }`                      | `localMs` = recorded clock as UTC fields. Modules needing it return `null` without it.                        |
| Analysis result | `analyze()` ok-variant gained `localMs` and `candidates: HourCandidateChart[]`                           | `candidates` = one chart per 时辰 (13 clocks) when the hour is unknown, `[]` otherwise.                       |
| New modules     | `relations` (no deps), `luck` (no deps)                                                                  | Both default-enabled. `luck` is null until a gender or a direction is set.                                    |
| Spread          | `strengthSpread(pillars, hourKnown, selection)`, `hourRange(candidates, selection)`                      | Null when `strength` is not in the selection.                                                                 |
| Identity        | `normalizeSelection(selection)`; `profileId` hashes it; `CONVENTIONS_VERSION = 2`                        | Order, duplicates, unknown ids, default-valued params and dependency-implied modules no longer change the ID. |
| Ganzhi          | `pillarIndex(pillar)` (inverse of `pillarFromIndex`)                                                     |                                                                                                               |
| Share           | `SharedBirth.gender?: 'm' \| 'f'`; decode limits `MAX_TOKEN_CHARS` (4096), `MAX_INFLATED_BYTES` (32 KiB) | Tokens are untrusted. Keep every new field optional and validated.                                            |
| Registry layout | `modules/all.ts` builds the registry; `modules/index.ts` only re-exports                                 | Avoids an import cycle (`spread.ts` imports the registry). Put new modules in `all.ts`.                       |

UI: `Luck.tsx`, `Relations.tsx`, spread and hour-range blocks inside `Strength.tsx`, a gender select in
`InputPanel.tsx`, `BirthInput.gender` in `chartState.ts`, enum option labels in `ModulesPanel.tsx`.

Fixed defects found while reviewing M3 (each has a regression test):

1. `tally` weighted the month pillar by object identity (`pillar === month`); pillars sharing one object were all
   treated as the month. Now by position. Because `evaluate` memoizes by content, the bug also made results depend on
   call order.
2. Profile IDs changed with module order, explicit defaults and unknown ids (see table above).
3. A longitude of `-0` leaked into the receipt and broke JSON round trips (`-0` becomes `0`). Normalized in `analyze`.
4. Share tokens had no size limit (decompression bomb). `String.fromCharCode(...bytes)` is now chunked.
5. Equation of time: the Meeus ch. 28 series was off by up to 3.1 s; now the ch. 25 form (max 1.6 s). The tolerance in
   `test/golden/solar.test.ts` is 3 s.

Merge hot spots (both of us edit them): `src/ui/app.tsx`, `src/ui/chartState.ts`, `src/ui/components/InputPanel.tsx`,
`src/i18n/en.ts`, `src/i18n/zh.ts`, `src/ui/styles.css`, `package.json`. Rebase on this commit before starting M5;
keep message keys in alphabetical or grouped order to keep conflicts trivial.

## 2. Next steps for you (M5, then M6 and M7)

### M5a: cities (do this first, it unblocks accurate input)

1. `tools/gen_cities.py` (offline, Python, deterministic output): GeoNames `cities15000` to `data/cities.json`
   `{ meta, rows: [id, nameEn, nameZh?, country, lat, lon, tz] }`. CC BY 4.0: add attribution to the app (Learn page)
   and `THIRD_PARTY_NOTICES.md`. Keep the file under ~400 kB gzipped; sort and delta-encode if needed.
2. **China rule (accuracy):** for every place with country `CN`, set `tz = 'Asia/Shanghai'` whatever GeoNames says.
   IANA gives Xinjiang `Asia/Urumqi` (UTC+6), but birth records use Beijing time; the engine already uses the true
   longitude for solar time. `src/data/places.ts` already does this for Urumqi. Add a test over the whole dataset.
3. Lazy-load the dataset (`import()`), with a type-ahead search (zh and en, pinyin optional), keeping `custom`
   longitude entry. The main chunk must not grow by more than ~2 kB.
4. Tests: every `tz` passes `isValidTimeZone`; lat/lon ranges; unique ids; every CN row uses `Asia/Shanghai`; the
   curated places in `places.ts` are a subset or are replaced consistently; a snapshot of 20 hand-picked cities.

### M5b: name modules (score kind)

1. Data: reuse the Python scorer's `build_elements.py` / `elements.json` (Unihan-based, at least 5000 characters) as
   the source for `data/chars.json` (`tools/gen_chars.py`). Per character: strokes (Kangxi and modern; note
   `kTotalStrokes` can hold two values), pinyin and tone (`kMandarin`), element with
   `source: radical | wuyin | manual`, variants. Lazy-load. Provenance in `data/PROVENANCE.md`.
2. Engine: `src/engine/name/` with `defineModule({ kind: 'score', needs, ... })`. A score module returns
   `{ score 0-100, parts, flags, trace }` or `null` when an input is missing. Aggregation is a weighted mean over the
   enabled, computable modules; weights renormalize (the prototype already shows this). Use `ctx.get('fuyi')` and
   `ctx.get('tiaohou')` for the useful elements. Merge "element fit (useful)" and "chart balance after naming" into
   one module with a `mode` param so the two do not double-count.
3. Modules, in this order: element fit; 音律 (tone pattern, homophone check); 避讳字; optional 三才五格 (off by
   default; Japanese-origin method, school-selectable 81 table in `data/numerology81.json`).
4. Name input state, `NameInput` and per-character cards; add an optional validated `name` to `SharedState` (same
   limits as everything else in share links).
5. Tests: strokes against Unihan fixtures; every character in `chars.json` has an element; the score aggregator on
   hand-computed cases; null modules are excluded and weights renormalize; mutation-check the aggregator.

### M6: suggest worker

Pre-filter the character pool to about 500 by element, strokes, tones and frequency (about 250k two-character
pairs), then score in a Web Worker. A full 6,500 x 6,500 search (about 42M pairs) is not feasible. Measure with a
benchmark script (not a unit test) and record the numbers in `docs/DESIGN.md`. Target: top-N under 1 s.

### M7: lunar input and compare view

`tools/gen_lunar.py` (new moons at UTC+8 with the 无中气 leap rule), validated against `lunar-typescript`
(`Lunar.fromYmd`, leap months) and, if you can download it, the HKO conversion table. Lunar dates before 1929 follow
a different standard meridian; flag them. With lunar data in place, make the luck `age: 'xu'` exact (虚岁 changes at
春节, today it is calendar-year difference + 1). The compare view needs two `RuleProfile` + selection pairs for the
same birth; `profileId` is the key.

## 3. Open items anyone can pick up

- 调候: replace the simplified rule with the per-stem 穷通宝鉴 table (10 stems x 12 months, with `source`, `school`
  and a `reviewed` flag shown as a badge). The text is public domain; the table needs a human reviewer.
- Strength calibration: build `test/fixtures/classic-cases.json` (cases from 《子平真诠》《滴天髓》《穷通宝鉴》《三命通会》
  with the verdict the source gives) and adjust `STRENGTH_BANDS` / `BORDERLINE`. Until then the bands are provisional.
- Luck: the day-and-时辰 start method (lunar-typescript `sect 1`) is not implemented; add it as a third `start`
  value if users ask.
- Hour-unknown UI: `analysis.candidates` has everything for a candidate list (clock, four pillars). The UI shows only
  the strength range for now.
- Terms after ~2030 depend on a predicted deltaT: the two independent sources differ by up to 17 s (documented in
  `data/PROVENANCE.md` and the data tests). Revisit when IERS publishes better predictions.
- Add a `LICENSE` file before accepting contributions. M8 (zh-Hant, polish, a11y pass) as planned.

## 4. Working agreement

- Definition of done: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` green on Node 22 and 24; new
  behaviour has a test against an **independent** oracle (never the code under test); for engine changes run a quick
  mutation check (break the code on purpose, see a test fail); document decisions in `docs/DESIGN.md`.
- Fixtures: synthetic or public figures only (the repo and the site are public); never real personal births.
- Keep message keys in both languages (`zh` is typed against `en`; a missing key fails the build).
- Not done by me: a look at the UI in a real browser (jsdom tests only), and the first deploy of this commit.
