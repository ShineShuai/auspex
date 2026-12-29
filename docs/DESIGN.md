# auspex design

State of the code, with the reasons. Open items: `docs/TODO.md`. History: git.

## Principles

- Static, client-only. Birth data never leaves the browser. Hash routing, Vite `base: './'`. `index.html` carries a
  CSP (`default-src 'self'`, `worker-src 'self'`; `test/unit/csp.test.ts`): no inline script or style.
- `src/engine/` is pure TypeScript (no DOM, no Vite imports). Python only in `tools/`, offline.
- Conventions are explicit and versioned. `CONVENTIONS_VERSION` (`engine/profile.ts`, now 7) is bumped with every change
  of a default or a calculation. Share links carry it; `ConventionsNotice` says so when a link of another version is
  opened, until the first edit. Every result carries a receipt (the trace of rules).
- Profile ID: 8-character non-cryptographic hash of the canonical JSON of the conventions version, the rules and the
  normalized module selection (active modules in registry order, non-default parameters only).
- Links are untrusted input: tokens over 4096 characters and inflated payloads over 32 KiB are refused; every field is
  bounded; the app never produces a link it cannot open. The relatives' births of the compare page are saved with a profile in this browser and never in links.

## Time and calendar

- Recorded clock to UTC via Intl (gaps and overlaps go to the user). Solar time = UTC + lon/15 h + equation of time
  (Meeus ch. 25 apparent-Sun form, max 1.6 s against ERFA). 节 instants from `data/jieqi.json` (1900-2100).
  Civil mode uses the standard (non-DST) offset. Out-of-range instants throw `RangeError`.
- Defaults: true solar time, 23:00 day rollover (late 子 hour takes the next day's stem), 立春 year start.
- Accuracy: within 3 s of lunar-typescript through 2026. After 2026 delta-T is a prediction (two sources differ by up
  to 17 s after about 2030; the uncertainty reaches minutes by 2100) and the UI says so.
- Lunar calendar (`data/lunar.json`, `engine/lunar/`): a month starts on the Beijing civil day of the apparent new
  moon; the month with the winter solstice is month 11; the first month without a 中气 in a 13-month year is the leap
  month. Lunar years 1899-2100. Before 1929 the clock is local mean time (UTC+7:45:40), from 1929 UTC+8: this matches
  lunar-typescript on all days of 1900-2100 except one lunation (1906, `KNOWN_DIFFERENCES`).
- Cities (`data/cities.json`, lazy): GeoNames via `geonamescache`; all of CN, HK, MO, TW plus every city of 100,000+.
  Every CN row is `Asia/Shanghai` (records use Beijing time; solar time comes from the true longitude). Lazy data must
  be retryable: loaders cache the promise but forget a failure.
- Known limits: `standardOffsetMs` takes the smaller of the 1 January and 1 July offsets, so zones with negative DST
  (Ireland) and a standard offset that changes mid-year are wrong in civil mode only. Reading a recorded time as
  standard time in the DST years (China 1986-91) is not built (`docs/TODO.md`).

## Chart modules (`src/engine/modules/`)

- `defineModule` + `createRegistry`: declared deps (auto-added; cycle, unknown and duplicate checks at registration),
  parameter schema (boolean, number, enum; values from links are clamped or defaulted), `plan()`, memoized `evaluate()`
  (a null result makes dependents unavailable). UI controls are generated from the schemas.
- Tally: raw count, hidden stems (70:30 / 60:30:10), month-branch weight (default x1.5), 旺相休囚死 (off by default: it
  double-counts the month).
- Strength = 100 x (day master's element + the element that produces it) / all five. Bands 25 / 42 / 58 / 75, within 3 of an
  edge is borderline. The user sets the four edges and the window; everything that says "balanced" reads the edges in
  use. The defaults are symmetric around 50, chosen and not fitted: there is no common standard and the few cases that
  exist (`test/fixtures/classic-cases.json`, four charts) cannot fix four thresholds.
- 扶抑 (primary 用神): a weak day master is supported, a strong one drained. The lean flips at exactly 50; inside the
  balanced band the card shows the score and the other lists. It labels all five elements, never a neutral one.
  The card also shows an order of use (`engine/usefulRank.ts`, display only): the ten-god group weighing most against the
  balance comes first in the question (weak: 官杀 or 食伤 → 印 then 比劫, 财 → 比劫 then 印; strong: 印 → 财, 食伤, 官杀;
  比劫 → 官杀, 食伤, 财). The common 子平 rule; sources differ on 官杀 or 食伤 second under 印 (官杀 feeds 印, so last here).
  A group the chart lacks is marked, and the first one present is emphasised. Ties go to the group named first.
- 调候: `tiaohou.method` is `qiongtong` (default, the 穷通宝鉴 table of 120 cells) or `seasonal` (simplified temperature
  scale -3..+3). The first stem of a cell counts as the element; the other stems are shown, and scored only when element fit's `otherStems`
  is on (`coverage` mode: 1, 0.5, 0.25 by rank; off by default). These weights are a rough choice: in the book a later stem
  may support the first, stand in when it is absent, or apply only to some charts. A second
  edition (`classic.edition` in `data/tiaohou.json`) is the cross-check: where the first stems differ the table asks for nothing.
  9 cells were settled by reading the full text (`classic.meta.ruled`, with the deciding text); 3 stay disputed because
  the book names both orders (丁亥 辛午 辛子). 扶抑 and 调候 are shown side by side and never merged.
- Luck (大运): forward for yang year + man or yin year + woman, else reverse. `start: 'days'` (default) is the traditional
  count by whole calendar days and 时辰 (1 day = 4 months, 1 时辰 = 10 days; 23:xx counts with 亥); `minutes` and `precise`
  are the other options (checked against lunar-typescript on random births). `age: 'xu'` is exact 虚岁 (+1 at each 春节).
  `monthlyPillars` (五虎遁, opened by the 节) and `luckNow` are functions, not fields of the luck value (80 years x 12
  months of interactions would bloat every evaluation).
- Relations: 天干五合/相冲, 地支六合/六冲/六害/六破, 三合 (+ optional 半合), 三会, 三刑, 自刑. 合化 is listed, never applied.
  There is one detector, `detectRelations`; `interactionsOf` (a pillar from outside the chart) is a filter over it. A new
  relation is made there only and reaches chart, luck, months and the partner view. The `half` setting
  applies in all of these; `adjacentOnly` shapes the chart's card only. A complete 三刑 is listed once, without the pairs
  among its members; a further pillar that repeats one of its branches keeps its pairs.
- Strength spread: strength under 12 tally settings; whether the verdict flips and which single change flips it. With an
  unknown hour, `hourRange` gives the range over the possible hours.
- Pillar extras: 纳音, 空亡, 十二长生 (星运, 自坐), 胎元, 命宫. The one school choice is where 戊 and 己 are born (`earth`,
  default `fire`). Not built on purpose: 身宫 (one source) and 神煞 (no agreed list).
- Sensitivity: time axis (pillar changes within +-120 min, clipped to the term table, bisected to 1 s) and rule axis (3 solar modes x 2 rollovers); a
  chart is "unstable" if either changes a pillar. Unknown hour: one chart per 时辰 (`candidates`), labelled in the hours
  view by its solar hour; where the clock skips or repeats an end of the day, the nearest existing instant counts.
- Export: one language-free JSON object (input, rules, resolved parameters, every module value, receipt, conventions
  version, profile ID) built in the browser; `i18n/summary.ts` writes a plain-text summary; print styles hide the
  inputs and show the birth, rules and profile. An image (PNG, `ui/chartImage.ts`, one light palette) shows the pillars,
  elements and reading; the birth date and time only when ticked, and never in the file name.

## Characters and names

- Data (provenance: `data/PROVENANCE.md`): `chars.json` (20,778 characters: Kangxi and modern strokes, radical, default
  reading, 2,074 alternative readings), ten element schools (`chars-elements*`), surnames, reading fixes, strokes,
  `chars-names.json` and `chars-names-whole.json` (suggestion pool), `numerology81.json`, `chars-taboo.json`,
  `chars-luck.json` (吉凶 flags). These three and the gender labels are `reviewed: false`. Generators are deterministic: a second run leaves no diff.
- Kangxi strokes come from `shunshi-kangxi-core`, not from Unihan (`kRSKangXi` is wrong where the dictionary prints a
  component with other strokes than the modern glyph). The generator cross-checks against Unihan; the rest was looked up
  by the order of the dictionary and zdic.net. 78 counts are overridden in `data/chars-strokes.json`. Rule for which
  form counts: a character with a traditional form named by Unihan or OpenCC counts as that form, any other as written.
  芈 is kept at 6 by a ruling (`kept`).
- Readings: the 8105 list's default only where an official dictionary (kTGHZ2013, kXHC1983) has it, then
  `chars-readings-fixes.json` overrides, each with a reason. A flagged default changes only where the list's flag, an
  independent source and the usage agree; where usage is split it stays (干 gān/gàn, 处 chù/chǔ). All readings are kept
  and picked per position; a pick is not saved in links. Surnames use their own table (compounds first). Sound schools
  are computed from the reading in use.
- Element schools are rows of one table, not independent sources. `auto` takes the first school with a value in the order
  部首·扩展表, 字义·字典网, 字义·百度汉语, 字音声母 (radicals alone cover 42% of name characters; 字典网 follows the radical where
  it differs from Baidu in 204 of 207). "Contested" means the first two schools differ. A character with several
  elements averages its points in element fit and splits its weight in balance mode. The two first sources of the project stay: the radical rule (`er`) and the third-party table (`et`),
  both columns of `chars.json`. They can be chosen as a scheme, and they stand in for `auto` and for "contested" while the
  school data is not loaded.
- Name engine (`src/engine/name/`, own registry): a score module returns 0-100 with parts, flags and a trace, or null.
  `scoreName` renormalizes over the modules that computed (a missing chart, unknown character, zero weight or null skips
  a module). Veto flags (the user's avoid list) report or cap the total at 40. Modules: `element-fit`, `yinlv` (100 minus
  penalties: one tone 30, three third tones 20, same tone class 10, same syllable 20 or 30), `taboo` (built-in 25 per
  warning, own list 60 per veto), `wuge` (opt-in; 五格 from Kangxi strokes, but 四 to 十 count their value (setting `numerals`; the page shows both counts where they differ); 81 grades from `numerology81.json`, compared with published tables in `numerology81-crosscheck.json`; 三才 adds 20%). The total is the weighted mean of the merit modules (`element-fit`, `wuge`) minus what the defect modules
  (`yinlv`, `taboo`) take off: weight x (100 - score) / 100 each. A clean name gains nothing from having no defect. Weights and penalties are
  conventions covered by tests, not findings.
- Element fit has three modes: `useful` (default: 100 / 50 / 0 per character by useful / neutral / avoided element),
  `balance`, and `coverage` (fit by sources, below). `NameChart` is built by `nameChartFrom` from `fuyi`, `tiaohou` and `tally`.
- Fit by sources (`fit.ts`; runnable specification `tools/name_fit_reference.py`; goldens `test/golden/name-fit.test.ts`).
  Real charts: 扶抑 labels all five elements; 调候 names at most one and contradicts 扶抑 in 44-53% of charts with a
  need; the strength is in the balanced band in 40-47% of charts; the lean itself flips under some of the 12 tally
  settings in 43%. Four sources add into one signed weight per element: 扶抑 (`wFuyi`, scaled by a confidence `a` that
  falls toward `aMin` near score 50, or by the agreement of the 12 settings), 调候 (`wSeason`, scaled by temperature, gated by
  how much the chart already has), 补缺 (`wLack`: what the chart lacks), and the user's own 喜/忌 (`wManual`). A character
  is one unit of its element (split if several); a repeated element is worth `delta` of the first, clamped per chart so
  火土 always beats 火火 when both are wanted. The score is 50 + 100 (V - mid) / max(hi - lo, ref) over all names of the same
  length, so a vague chart is squeezed toward 50 (`scale: confidence`) unless `full` is chosen. 喜用 is not a source (it is
  the result of 扶抑 plus 调候: counting it again would double it); 旺相休囚死 is a chart setting, not a name option. Five
  presets (综合, 扶抑, 调候, 补缺, 手动). A selection that tells names apart not at all makes the module return null and
  the card names the silent sources. The pool follows the same weights as the score.
- Suggestions (`suggest.ts`, `space.ts`, `terms.ts`, in a worker; inline where there is no `Worker`; `worker/run.ts` is the one
  place that maps a request to an engine call). Candidates: every name
  of the chosen set of characters (`candidates`: `names`, the default, is the 500 that given names use most; `common` is GB 2312 level 1 plus the name
  characters; `all` is the 8,105 standard characters. Saved profiles with the old two flags are migrated on load), minus the surname, the avoid lists, the built-in taboo list, the 吉凶 filter and the sex
  filter. There is no size cap and the chart does not narrow the set: the score ranks it (`poolSize` is for tests and
  benchmarks). 吉凶 (`luck.ts`, `data/chars-luck.json`): `any`, `ji` (吉 only) or `notXiong`; 凶 is the data's 凶 plus the taboo
  list and wins over 吉. Avoid and prefer take characters and pinyin (`ming`, `ming2`, `míng`), up to six wishes, one of them
  or all (`preferAll`): an avoided sound matches any reading of a character, a preferred sound only the usual one; a
  preferred character bypasses the filters, a sound does not. Where the inputs clash (in the search and on the
  score card, `avoidedBy`), the more specific entry wins, else the preferred one: a preferred `ming2` lifts an avoided `ming`
  for the characters usually read so (明 also has a neutral `ming`, which must not drop it); an avoided `ming2` or character
  stays. A click on a character of a listed name opens a dialog (`NameCharWish.tsx`): list its names, prefer it or avoid it.
- Search (`space.ts`): every module declares what it reads from one character (`traits`), so characters that score alike
  form a class and a pair of classes is scored once (at most about 270,000 scores for 62 million names). Names with a shared
  syllable or a whole-name record are held one by one; the rest are generated in tie-break order when a page asks. A test
  compares the list with brute force; a module without `traits` stays correct but turns the grouping off. Every name is
  scored with the real modules, so a suggestion's score is the score `scoreName` gives. Ties are broken by: the name exists
  in the whole-name data (and the chosen sex bears it more often), then character use, then traditions, then code point.
  `listingOf` (the same character filters as the search) says why a typed name is never suggested. The list is flagged when an input it depends on has changed since the search; the form's alternatives close then.
- Benchmark (`npm run bench`, Node): first page on one container core, weights 50/15/35 with 三才五格: 500 characters 1.0 s,
  common 4.2 s, all 8,105 7.0 s; without 三才五格 under 0.9 s. Next pages under 20 ms. About 90 MB is kept for the worst case.
- Gender: "names for" follows the chart, any, boy or girl. A character is of one sex where at least 80% of the people
  carrying it are (`GENDER_STRONG` = 60 on -100..100). Whole names (CHGAT, one province, mostly adults) say whether a
  name exists and which sex bears it: with boy or girl a name at least 80% of the other sex is left out; the typed name
  gets the same evidence on its card. None of it changes a score. Loaded in the background once a name is shown, unless
  the browser says Save-Data or 2G (then a button, and the first search loads it).
- The name page is lazy: `NamePage.tsx` is the registered component and loads `NameBody.tsx` on first visit (error with
  Retry if the chunk fails). `ui/share.ts` holds the `nameInput` and `nameSelection` signals eagerly, so a link
  applies them on every route. The character data is requested together with the page chunk.
  `test/unit/name-lazy.test.tsx` fails when the main bundle's static imports reach the name engine, state or worker.
  In links, the name selection (modules, weights, parameters) travels like the chart modules; `{surname, given}` only
  with the birth data; picked readings not at all. With an unknown birth hour the page says so and gives `hourRange`.
- Licence: `chars-names.json` is CC BY-NC-SA 4.0: the app may not be used commercially while it ships that file.

## UI

- Pages: one component per route in `src/ui/pages/`, mapped to routes in `app.tsx`. Chart cards: one explicit list in
  `src/ui/cards.tsx`, in page order. State: signals in `ui/state.ts`, `chartState.ts`, `compareState.ts`, `nameState.ts` (the public face of
  `ui/name/`: inputs, table, score, listing, request, search, more, whole names, saved).
  Share: `engine/share.ts` (state, one parser per field, token codec) and `ui/share.ts` (collect and apply).
- Saved profiles (`ui/profilesState.ts`): named snapshots of everything typed (birth, rules, modules, name, the relatives of
  the compare page), autosaved in this browser. A feature opts in with `persist(key, signal, codec)`; lazy chunks may register
  late. The codec (`ui/codec.ts`) is the one reader of a saved value: a bad entry or field is dropped or defaulted, a
  wrong shape rejects the value. A stored list that cannot be read in full is copied to `auspex.profiles.damaged` before the first save;
  a notice offers recover, download and delete. A passphrase, a move to a file and erase delete the copy. A file that
  cannot be read in full is never written; on request the app repairs it, after downloading the original. Recovery and
  import read each entry on its own (`ui/profileList.ts`): whole ones, and a cut one as far as it can be closed, marked
  incomplete. Encrypted data that is damaged cannot be recovered (AES-GCM). One earlier copy of the browser's
  list is kept (`ui/previousCopy.ts`): the list before the first change of a day, encrypted like the list; a passphrase
  change, a move to a file and erase delete it. Bringing back only adds profiles. An encrypted list that does not open
  falls back to it. A wiped list does not replace it. It is no backup: clearing site data removes both, so Settings shows the day of the last export.
  Making or importing a profile and setting a passphrase ask for persistent storage (`ui/storage.ts`). With a passphrase the list is stored encrypted (PBKDF2-SHA-256, 600,000 iterations, AES-256-GCM; passphrase and key
  are never stored; `ui/vault.ts`) and stays locked until typed. The list can live in a file the user picks (File System
  Access API, Chromium only; the handle is kept in IndexedDB, `ui/fileStore.ts`), and then in no other place. `Settings.tsx`
  holds profiles, backup, passphrase and the unlock screen; `draftBirth.ts` accepts a relative's birth whose date is not typed.
- Compare route: time rules, luck conventions, family, partner (facts only: no score, no verdict), hours, 调候 (simplified
  method, table and edition side by side). A component with a form and a result keeps the same tree shape in every state
  (fixed slots, `null` for an empty one), or Preact rebuilds the form and the field loses focus and text.
- Layout rules (jsdom has no layout; `tools/browser-check/check.mjs` sweeps every route through 11 widths from 320 to 1440
  px in both languages): a select is as wide as its longest option, and a grid track of `auto` takes its widest child's
  minimum width, so grid columns with forms are `minmax(0, 1fr)` or their selects are `width: 100%` with `min-width: 0`
  on the label; a track that asks for a minimum asks for `min(Npx, 100%)`; option labels stay short (30 characters in
  English, 16 in Chinese; `test/unit/input-labels.test.ts`). A tag (`.badge`, `.chip`) is a word or two on one line; a
  sentence that deserves emphasis is a `<p class="note">` (an inline box that wraps draws its border in pieces).
- Chart page: three stacks (`chart-area-input`, `-tools`, `-results`; the tools are the time rules and Modules) in the
  document order input, tools, results. Narrow: input, results, tools; from 676 px: input and tools on the left, results
  on the right (`styles.css`; `test/unit/chart-layout-css.test.ts` and the `export place` flow in the browser check).
- Calculation: whatever changes the result stays on the chart page (time rules and module switches in
  one column; the lower half on phones), so it updates in view. "Pin to compare" lists and marks
  what a change moved.
- Chart page: profile and birth data open in sheets; a summary (day master, strength, helpful
  elements, time rule) leads; luck, relations and steps are tabs, all printed. Navigation is a tab
  bar on phones and a side rail from 676 px.
- Settings page (`#/settings/<tab>`) holds only what does not change the calculation: profile data,
  appearance, share and export, about. `#/rules` opens the chart, `#/learn` opens About. Share and
  export renders the chart print-only, so that Print prints it.
- Number fields (`NumberField`: longitude, name count): the field keeps what the user typed until it loses focus and passes on
  only a finite number, because half a number ("-", "12.", nothing) is not a number and showing the state back overwrote
  it (a cleared field became 0, the minus of a west longitude vanished). The lunar year field has its own draft.
- Name result: the headline is a whole number and a band in words (`src/ui/nameScore.ts`: 90, 75 and 60 on the unrounded
  total; a name that is not exactly 100.0 is never shown as 100), because a tenth of a point is a tie-break and not a
  measure; the exact total is the tooltip, and the suggestions keep one decimal because they are ranked to it. The notes
  that explain the order of the suggestions (ties, names left out) sit in one closed `<details>` under the summary line.
  From 1000 px the names of a page stand in two columns, filled column by column (`--rows` set in the markup) so that an
  item that opens more names never moves a name into the other column.
- Shortlist (`src/ui/shortlistState.ts`, `NameShortlist.tsx`): up to 12 names, starred on the result and on each suggestion,
  in one card under the result. It opts in with `persist('shortlist', ...)`, so it is saved with the profile and follows
  it through switching, copying, deleting, the passphrase and a profile file. Only the names are stored: the scores are
  computed like the score of the typed name, from the chart and the settings that are current, and listed best first.
- Text size and high contrast: every font size is in `rem` (the browser's text-size setting applies; the `text size` flow
  checks that every text follows a 200% root size, and that nothing scrolls sideways at 200% on a desktop and 150% on a
  phone). Under `forced-colors: active` the states that a colour alone showed (the current page, the selected tab, the
  day-master card, the current profile) get a thicker border, and the bars and the gauge a system colour
  (`test/unit/text-size-css.test.ts`, the `forced colors` flow). SVG text is sized by the drawing, not by the setting.
- Errors that no boundary sees (an event handler, a timer, a promise nobody awaits): `src/ui/errorState.ts` listens to
  `error` and `unhandledrejection` (installed in `main.tsx`), and `ErrorBanner` says so under the header, with the message in
  a details, Reload and Dismiss. A browser's muted "Script error." and ResizeObserver notices are ignored. A worker that
  fails is reported by the suggestions themselves (`suggestView`). `tools/browser-check/monkey.mjs` (seeded random input,
  nightly in `.github/workflows/monkey.yml`) looks for what these catch.
- Offline (`tools/service-worker.template.js`, written into `dist/sw.js` by `tools/service-worker.mjs`, registered by
  `src/ui/updateState.ts`; no dependency): the first visit saves every file of the build in one cache named after a hash of
  the build, so the app opens and works with the network off (a cold start, a reload, the pages and data chunks that were
  never opened, the suggestion worker, the city list). A page load is answered with the one page of the app. A newer
  build installs beside the old one and waits: an open page keeps the files it was loaded with (the data chunks that it asks
  for later belong to its build) until the user chooses "Reload to update" (`SKIP_WAITING`), then the old cache is
  deleted. `UpdateBanner` says "Saved for offline use" once and "A new version is ready". The page checks for a newer
  build when it returns to the front. Without the worker (before the first install, an unsupported browser) a page or
  data that was not fetched yet says so, with a Retry (the name page: `NamePage.tsx`; the city list). The worker is off in
  development and when the key `auspex.nosw` is set in the storage of the page (the browser checks set it, except the
  `offline worker` flow). The icons are drawn by `tools/make-icons.py`; replace the files in `public/` for a logo. The build
  is about 2.7 MB (1 MB gzipped), which is the size of the cache.
- Guardrails in CI (`.github/workflows`): `ci.yml` runs lint, the tests and the build on Node 22 and 24, and on Node 24 the size
  budget (`npm run budget`: every file of `dist/` has a gzipped limit in `tools/size-budget.json`, 8% above what it weighed when
  the budget was last written, and a new file or a total over its limit fails; `npm run budget:update` rewrites it after a
  change that is meant to be bigger, with the reason in the commit). The browser check runs as two jobs side by side,
  `browser-flows` (`check.mjs --no-sweep`, then `explore.mjs`) and `browser-sweep` (`check.mjs --sweep-only`), and the deploy waits
  for all three. `audit.yml` (weekly, on request, and when a lockfile changes) fails on any advisory in the dependencies of the
  page (`npm audit --omit=dev`; none today) and only warns about the build and test tools (high and critical). Today `npm audit`
  reports six advisories in one build-time chain (`@preact/preset-vite` -> `vite-prerender-plugin` -> an HTML parser): the site
  is not prerendered, no user input reaches it, and the fix that npm offers is a downgrade of the preset, so it stays a
  warning. `monkey.yml` is the nightly random-input test.
- Person blocks on the Family and Partner tabs (`PersonBody.tsx`): each person is a `fieldset` with its legend (the name of the
  group, and the hook of the tests), and the form inside it is a `details` whose summary is the birth in one line (date, time if
  known, place). A person who is being entered starts open; one whose chart is complete when the tab opens (it came back with
  the profile) starts folded on a phone (max-width 675 px) and open on a wide screen. The page never folds or opens it by
  itself (typing would make the form jump); "Done" folds it from the bottom of the form and moves the focus to the summary.
  Errors and the choice for a time that does not exist sit outside the fold, so a folded block never hides them. On a phone
  the folded blocks are 82 px each instead of 741 px, and the table starts 1,300 px higher.
- Failures: `ErrorBoundary` wraps each page (keyed by route and profile, so another route starts clean), each chart
  card (its render function runs inside the boundary) and the export card. A part that throws while it renders shows an
  error card with the message and a retry; the rest works. Event handlers and promises are not caught.
- Accessibility: text reaches WCAG AA on both surfaces (`test/unit/contrast.test.ts`); controls and `summary` are at least
  24 px high, and 44 px high and wide where the pointer is coarse (`@media (pointer: coarse)`); structure is checked in
  jsdom; contrast, focus, tap targets, sideways scrolling and the axe-core rules (WCAG 2.2 A and AA, best practice) in the
  browser check, which fails on any violation. The chart page and the name page start with a skip link to the results.
- i18n: zh and en typed against each other; keys unique, same `{placeholders}` in both (`test/unit/messages.test.ts`).
  Traditional Chinese is not built.
- Bundle: the main bundle holds every message and all pages except the name page; lazy chunks are the name page, the
  character data, the rare characters, the whole-name data, the worker and the cities.

## Verification and rules

- Tests use independent oracles (lunar-typescript, tyme4ts, astronomy-engine, ERFA, Intl), never the generator.
  Observatory tables (HKO) are oracles only: do not commit them without checking their terms.
- Random differential tests use a fixed seed and a stated number of samples. The number sets how rare a bug may be and still
  be found: N samples find a bug that touches a fraction p of the inputs with probability 1 - (1 - p)^N (200 births: 98% for
  p = 2%). Rarer cases get a hand-worked test. When a sample is cut, plausible bugs are put into the code one at a time
  (a wrong table entry, an off-by-one at a year wrap, a clamp) and the shorter test must still fail on each. Checking a table
  against a copy that shares the table proves nothing (the frozen `interactionsOf` copy shares the relation tables).
- A new test is seen to fail: break the code on purpose once, confirm with `diff`, and see a named test fail. For CSS the
  mutation is the unfixed build.
- Fixtures are synthetic or public figures only: the repository and the site are public. Never real personal births.
- Data: a generator in `tools/` (deterministic, no timestamps, dependencies pinned), the output committed under `data/`
  with an entry in `data/PROVENANCE.md`, a TypeScript check in `test/data/` against an independent oracle
  (`npm run verify:data`). Run `npm run format` after generating. Do not fetch sites that forbid scraping.
- Gate: `npm ci && npm run lint && npm run typecheck && npm test && npm run build` on Node 22 and 24, plus the real-browser
  check on Node 24 (CI). Regenerate `package-lock.json` after a dependency change. Never commit `node_modules`.
- Vitest's timeout is 60 s (`vite.config.ts`). The oracle tests against lunar-typescript take 2 to 8 s on a free core and several
  times that on a CI runner that shares its cores between workers; the default of 5 s failed them at random.
- Oracle tests use a fixed UTC+8 zone (Shanghai had DST in 1940-45 and 1986-91). jsdom cannot judge layout. Vitest hands a
  stylesheet import over as an empty string: read CSS through `node:fs`. Biome reformats Markdown tables and code.
- Benchmark of the suggest search (not in `npm test`): `npm run bench`.

## Extending

- Message: add the key to `en` in `src/i18n/en.ts` and to `zh` in `src/i18n/zh.ts` (`zh` is typed against `en`; a
  duplicate key is a compile error; `test/unit/messages.test.ts` checks placeholders).
- Result card: an entry `{ id, render: ({ a, ev, val }) => ... }` in `CARDS` in `src/ui/cards.tsx`, at its place in the page.
- Analysis module: `src/engine/modules/<name>.ts` with `defineModule({ id, deps, params, run })`;
  return null when an input is missing. Register in `modules/all.ts` and `modules/index.ts`; add `mod<Name>` and
  `param<Name><Param>` messages and an `explain()` template for each trace step id (`i18n/explain.ts`). Name-score
  modules live in `src/engine/name/` with their own registry.
- Page: a route needs `ROUTES` (`state.ts`), `NAV_KEYS` and `PAGES` (`app.tsx`) and a message.
- Share field: a bounded parser in `src/engine/share.ts` returning the value, `undefined` (absent) or `null` (invalid: the
  whole link is rejected); add it to `SharedState` and `FIELD_PARSERS`. Put the UI side into `collectShared` and
  `applyShared` in `src/ui/share.ts`; `collectShared` honours `includeBirth` for personal data.
- CSS: a section of `src/ui/styles.css` with a feature prefix; the lazy name page keeps `components/name.css`, which loads
  with it.
