# auspex design (v2, condensed)

- Static, client-only. Birth data never leaves the browser. Hash routing, Vite `base: './'`.
- `src/engine/` is pure TypeScript (no DOM, no Vite imports). Python only in `tools/`.
- Conventions are explicit and versioned; every result carries a receipt (trace of rules).
- Time: recorded clock -> UTC via Intl (gaps/overlaps go to the user); solar time =
  UTC + lon/15 h (+ EoT); 节 instants from `data/jieqi.json` (1900-2100), absolute-instant basis.
  Civil mode uses the standard (non-DST) offset. Out-of-range instants throw RangeError.
- Accuracy: table within 3 s of lunar-typescript through 2026 (rms 0.9 s); after 2026 delta-T is a
  prediction, so uncertainty grows (up to minutes by 2100) and the UI must say so.
- Defaults: true solar time, 23:00 day rollover (late-子 hour stem = next day), 立春 year start.
- 起运: 3 days = 1 year, 1 day = 4 months, 1 时辰 (2 h) = 10 days (1 hour = 5 days).
- Modules: generic `Module<P,R>` registry (deps, needs, params schema); name scoring renormalizes
  over enabled modules; 三才五格 + 81数理 is opt-in; veto flags display or cap.
- Sensitivity: time-axis ribbon and rule-axis matrix; a chart is "unstable" if either changes a pillar.
- Tests use independent oracles (lunar-javascript, tyme4ts, HKO as oracle only), never the generator.
- Privacy: share modes (rules only by default); fixtures are synthetic or public figures only.
- Share link: `#/chart?s=<base64url(deflate-raw(JSON))>`, JSON = `{v:1, rules, modules?, birth?, name?, conventions?}`; decoded input is
  validated, never trusted. Profile ID = 8-char non-cryptographic hash of canonical JSON of
  `{conventions version, rules}`.
- Stability: time axis = pillar changes within +-120 min (scan, bisect to 1 s; "near" = within 15 min);
  rule axis = 3 solar modes x 2 rollovers. Unknown hour: year/month/day uncertainty from 00:00 vs 23:59.

Milestones: M0 scaffold (done) - M1 time core + data + pillars (done) - M2 chart UI + receipt + sensitivity +
share (done) - M3 module registry + tally + strength + 扶抑 + simplified 调候 (done) - M4 luck + relations +
strength spread + unknown-hour range (done) - M5 cities + name modules - M6 suggest worker - M7 lunar input +
compare - M8 zh-Hant + polish. Round 0 (parallel-work baseline: extension points, ownership) is done. Rules,
ownership and contracts: `docs/PROTOCOL.md`; each developer's plan and state: `docs/next-A.md`, `docs/next-B.md`; their designs:
`docs/design-A.md`, `docs/design-B.md`; how to extend: `docs/EXTENDING.md`.

- Modules (M3): `defineModule` + `createRegistry`: declared deps (auto-added, cycle/unknown/duplicate checks at
  registration), params schema (boolean/number/enum; values clamped or defaulted, since selections come from URLs),
  `plan()` and memoized `evaluate()` (a module returning null makes its dependents unavailable). UI controls
  are generated from the schemas. The profile ID covers rules and module selection.
- Tally layers: raw count, hidden stems (70:30 / 60:30:10), month-branch weight (default x1.5), 旺相休囚死 (off by
  default, as it double-counts the month). Strength = 100 * support / total (support = same element + resource);
  bands 25/42/58/75 and +-3 borderline are provisional until calibrated on classic cases.
- 扶抑 is the primary 用神 method. 调候 is a simplified seasonal temperature rule (`data/tiaohou.json`, unreviewed),
  not the per-stem 穷通宝鉴 tables; both are shown side by side and never merged.
- Module context (M4): `ModuleContext.birth` / `EvalInput.birth` carry the physical instant (`utcMs`), the recorded
  clock as UTC fields (`localMs`, for calendar arithmetic) and the optional gender. Modules that need them return
  null without them. `analyze()` returns `localMs` and, with an unknown hour, one chart per 时辰 (`candidates`).
- Luck (大运, `modules/luck.ts`): forward for yang year + man or yin year + woman (else reverse; `direction` overrides,
  needed without gender). Start = distance to the next/previous 节, 4320 min = 1 year, 360 = 1 month, 12 = 1 day,
  1 min = 2 hours (the minutes method; `precise` uses the exact fraction and a tropical year). Periods step the
  month pillar +-1 in the 60-cycle and span ten calendar years from the start year; 流年 are the year pillars of those
  years. Ages: `xu` = exact 虚岁 (+1 at each 春节, from the lunar calendar; calendar-year difference + 1 after 2101-01-28),
  `zhou` = completed years. `minutes`/`precise` verified against lunar-typescript `Yun` (sect 2) on random births; the
  traditional day-and-时辰 method is `start: 'days'` (Dev A, Round 1, see the Dev A section below).
- Relations (`modules/relations.ts`): 天干五合/相冲, 地支六合/六冲/六害/六破, 三合 (+ optional 半合), 三会, 三刑, 自刑;
  合化 is listed with its element but never applied; `adjacent` marks neighbouring pillars. Tables are checked
  structurally and against lunar-typescript (branch clash, stem combine, stem clash).
- Strength spread (`modules/spread.ts`): strength under 12 tally settings (hidden stems x month weight x 旺相休囚死):
  the score range, whether the weak/strong verdict flips, and the single-parameter changes that flip it. With an
  unknown hour, `hourRange` summarizes strength across the possible hours.
- Profile IDs hash the normalized selection (active modules in registry order, only non-default parameters), so
  equivalent selections share an ID. `CONVENTIONS_VERSION` = 2 marks that change; 3 marks the new luck default (`start: 'days'`).
- Equation of time: Meeus ch. 25 apparent-Sun form (max 1.6 s vs the ERFA oracle; was 3.1 s with the ch. 28 series).
- Share links are untrusted input: tokens over 4096 characters and inflated payloads over 32 KiB are refused.
- Extension points (Round 0): per-feature message files (`i18n/messages/`), auto-discovered result cards
  (`ui/cards/*.tsx` + `import.meta.glob`), one page per route (`ui/pages/`), share fields as per-field parsers
  (`engine/share/`) plus UI share hooks (`ui/shareHooks.ts`), feature-local CSS. Contracts shared between developers are
  pinned by a type-level test; ownership is a machine-readable map checked by `npm run check:patch`.
