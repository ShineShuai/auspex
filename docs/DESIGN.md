# auspex design (v2, condensed)

- Static, client-only. Birth data never leaves the browser. Hash routing, Vite `base: './'`.
- `src/engine/` is pure TypeScript (no DOM, no Vite imports). Python only in `tools/`.
- Conventions are explicit and versioned; every result carries a receipt (trace of rules).
- Time: recorded clock -> UTC via Intl (gaps/overlaps go to the user); solar time =
  UTC + lon/15 h (+ EoT); 节 instants from a precomputed table (1900-2100), absolute-instant basis.
- Defaults: true solar time, 23:00 day rollover (late-子 hour stem = next day), 立春 year start.
- 起运: 3 days = 1 year, 1 day = 4 months, 1 时辰 (2 h) = 10 days (1 hour = 5 days).
- Modules: generic `Module<P,R>` registry (deps, needs, params schema); name scoring renormalizes
  over enabled modules; 三才五格 + 81数理 is opt-in; veto flags display or cap.
- Sensitivity: time-axis ribbon and rule-axis matrix; a chart is "unstable" if either changes a pillar.
- Tests use independent oracles (lunar-javascript, tyme4ts, HKO as oracle only), never the generator.
- Privacy: share modes (rules only by default); fixtures are synthetic or public figures only.

Milestones: M0 scaffold (this) - M1 time core + data + pillars - M2 chart UI + receipt + sensitivity

- M3 modules/strength/用神 - M4 luck - M5 cities + name modules - M6 suggest worker - M7 lunar + compare.
