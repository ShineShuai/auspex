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
- Share link: `#/chart?s=<base64url(deflate-raw(JSON))>`, JSON = `{v:1, rules, birth?}`; decoded input is
  validated, never trusted. Profile ID = 8-char non-cryptographic hash of canonical JSON of
  `{conventions version, rules}`.
- Stability: time axis = pillar changes within +-120 min (scan, bisect to 1 s; "near" = within 15 min);
  rule axis = 3 solar modes x 2 rollovers. Unknown hour: year/month/day uncertainty from 00:00 vs 23:59.

Milestones: M0 scaffold - M1 time core + data + pillars (done)

- M2 chart UI + receipt + sensitivity + share (done) - M2 chart UI + receipt + sensitivity

- M3 modules/strength/用神 - M4 luck - M5 cities + name modules - M6 suggest worker - M7 lunar + compare.
