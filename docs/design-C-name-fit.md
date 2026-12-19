# Design by Dev C: name element fit by selectable sources

> Owner: Dev C. A proposal for `src/engine/name/` (Dev B), written at the project owner's request after `review-C-round1.md`. It keeps Dev A's units and stacking (`design-A-name-fit.md`) and replaces the parts that fail on real charts. The numbers come from `handoff-C/name-fit-v2.py`, a runnable specification that also checks the properties below.

## Status

Implemented at the project owner's request, because the Dev B round was late; rebased onto the baseline with Dev B's patches 12 and 13 (`src/engine/name/fit.ts`, `modules/elementFit.ts`, `suggest.ts`, `src/ui/components/NameModules.tsx`, `NameResult.tsx`). Tests: `test/golden/name-fit.test.ts` (the cases of the script as `test/fixtures/name-fit-cases.json`, properties, the partition contract, the module, the pool) and `test/unit/name-fit-ui.test.tsx`. Where the code differs from the text below:

| design                                                    | code                                                                                                                                                                                                               |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| default mode `coverage` after the owner has seen examples | the default stays `useful` (`A-D6`); the page's "Reading" list switches to the combined reading or to one source alone                                                                                             |
| `useTiaohou` off sets `wSeason` to 0                      | `coverage` ignores `useTiaohou` (it belongs to `useful`); the page shows `wSeason` instead                                                                                                                         |
| flag `element-no-signal`                                  | the module returns `null`; the card names the silent sources (`silentSources`) and says so when every source is off                                                                                                |
| `NameChart.classic`                                       | not added (no `qiongtong` weights yet)                                                                                                                                                                             |
| the selection travels in share links                      | not done: `SharedState` is a frozen contract (an integrator item)                                                                                                                                                  |
| parameters are shown in a table of their own              | the generated list, filtered by mode (`ELEMENT_FIT_PARAM_MODES`), the finer ones under "advanced"; the five own elements are sliders from -1 to 1                                                                  |
| the distance for full 扶抑 is a parameter `aEdge`         | removed from the page: it follows the user's own band edges (`NameChart.band`, from `strength.edges`, which Dev B made adjustable); `aEdge` stays in the pure functions as the fallback for a chart without a band |
| part ids `char:${ch}`                                     | `char:${index}:${ch}` (review C4)                                                                                                                                                                                  |

The pool follows the same weights as the score (review C3), and the review's C1 to C5 are fixed in the same patch.

## 1. The request

姓名五行匹配 must use the chart's details and the distribution of its five elements:

1. An element wanted twice (喜用 and 调候) weighs more than one wanted once.
2. With 喜用 土 火 and 调候 火, a name with 火 and 土 beats a name with only 土 (and than one with only 火).
3. The distribution enters: what the chart lacks is worth more.
4. The weights follow the chart, and the user may choose which parts of the chart count, besides the default weights.

## 2. What real charts look like

Measured on 20,456 charts (`review-C-round1.md`, section 2). The design rests on five facts:

- 扶抑 labels **all five elements** (useful or avoid). There is no neutral element. A weak chart has 2 useful, 3 avoid; a strong one 3 and 2.
- 调候 names **at most one** element, and none in half of the charts (`seasonal`).
- 调候 contradicts 扶抑 (the season element is avoided) in 44% to 53% of the charts that have a need. This is the normal case, not an edge case.
- The strength is in the **balanced band** (42 to 58) in 40% to 47% of charts (two samples). There 扶抑 says little, and its second reading is the exact opposite of the first.
- The weak/strong lean itself depends on the tally conventions: under some of the 12 settings of `strengthSpread` it flips in 43% of charts (67% inside the balanced band). Alone, 旺相休囚死 flips it in 22.7 of 100 charts, hidden stems in 18.9, the month weight in 11.1 (3,410 charts).

## 3. Model

### 3.1 Four sources, one signed weight per element

Each source gives every element a signed value; the weight of an element is their sum. A source with weight 0 is off.

| source              | value for element `e`                                            | weight    | default |
| ------------------- | ---------------------------------------------------------------- | --------- | ------- |
| 扶抑                | `a * ([e useful] - nu * [e avoid])`                              | `wFuyi`   | 1       |
| 调候                | `clamp(\|temperature\|/2, 0.5, 1.5) * [e in needs] * gate`       | `wSeason` | 1       |
| 补缺 (distribution) | see below                                                        | `wLack`   | 0.5     |
| manual 喜用/忌      | the user's tri-state per element: +1 wanted, 0 nothing, -1 avoid | `wManual` | 0 (off) |

```
lack_e = clamp((0.2 - share_e) / 0.2, -1, 1)      1 absent, 0 even, -1 at 40% or more
a      = confidence of 扶抑 (below)
gate   = clamp(1 + lack_e, 0.25, 1)               a season element the chart has plenty of weighs less (switchable)
base_e = sum of the three sources above
w_e    = base_e + wLack * lack_e                  if |base_e| = 0   nothing else speaks: the distribution alone
w_e    = base_e + wLack * max(0, lack_e)          if base_e > 0     a scarce wanted element gains
w_e    = base_e + wLack / 2 * lack_e              if base_e < 0     an abundant avoided one is worse, a scarce one less bad
```

- **Stacking** is the sum: 火 wanted by 扶抑 and 调候 weighs `a + season`, 土 `a`.
- **Conflict** is the net: with `nu` = 1 the season wins at temperature ±3 (1.5 against 1), cancels the avoid at ±2 (1 against 1, weight 0: a real neutral), and loses below. This is the rule that 调候 leads when the season is extreme (the one Dev A's design also cites), and it follows from the numbers, not from a special case.
- **The balanced band** is handled by `a`, not by averaging the two readings: the readings are exact opposites and cancel.
- **Distribution** enters as the third source, and also as a modifier of the other two (`gate`, the gain and the penalty above).

**Confidence of 扶抑** (`conf`):

| value       | `a`                                               | why                                                                                                                                                                 |
| ----------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `score`     | `clamp(\|score - 50\| / edge, aMin, 1)` (default) | 1 at the edge of the user's balanced band on the lean's side of 50 (8 away by default); at score 50 the lean still weighs `aMin` (a tie-break)                      |
| `agreement` | `clamp(2 * agree - 1, aMin, 1)`                   | `agree` = share of the 12 tally settings of `strengthSpread` that give the same lean: 旺相休囚死, hidden stems and the month weight enter here, not as name options |
| `both`      | the smaller of the two                            | the cautious reading                                                                                                                                                |

### 3.2 The value of a name

Units: a character with one element is one unit of it; with several, its unit is split evenly. `g(c) = 1 + d + ... + d^(c-1)`, `d` = `delta` (a second unit is worth `d` of the first).

```
V   = sum over w_e > 0 of w_e * g(c_e)  +  sum over w_e < 0 of w_e * c_e
lo, hi = min and max of V over all multisets of n given-name units (n = 1 or 2: at most 15 names)
S   = 50 + 100 * (V - (hi + lo) / 2) / max(hi - lo, ref)        ref = 2n with scale `confidence`, 0 with `full`
```

`2n` is the range of a fully confident chart (n units times a useful minus an avoided element). With `confidence`, a clear chart (`hi - lo` ≥ `2n`) is min-max scaled (best name 100, worst 0), and a vague one (balanced band, no season, even distribution) is squeezed toward 50, so the other modules decide. With `full` the scores always span 0 to 100: the presets use it, because a user who picked one source wants a ranking by that source. No piecewise formula, and no claim that 50 is "neutral".

The order 火土 > 火火 needs `w₂ > d * w₁`. Clamp per chart: `d_eff = min(d, 0.9 * w₂ / w₁)` over the two heaviest wanted elements. Then the owner's rule 2 holds by construction.

Surname: with `scope` = `full` its units are added to every candidate (fixed part). A repeated element then costs `d`, so a surname of 火 makes 土 the better partner than a second 火.

### 3.3 Options the page offers

The name-fit module gets one more mode, `coverage` (the old modes stay). Visible: the four sources as checkboxes with a weight each, the confidence choice, and the preset list. Under "advanced": the rest.

| id                  | default      | range                         | meaning                                                                                                           |
| ------------------- | ------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `mode`              | `useful`     | + `coverage`                  | the old modes keep their meaning in old links                                                                     |
| `wFuyi`             | 1            | 0 to 2                        | 扶抑 (0 = off)                                                                                                    |
| `conf`              | `score`      | `score`, `agreement`, `both`  | confidence of 扶抑                                                                                                |
| `wSeason`           | 1            | 0 to 2                        | 调候 at temperature ±2; `useTiaohou` off sets 0; the method (`seasonal`, `qiongtong`) stays a `tiaohou` parameter |
| `wLack`             | 0.5          | 0 to 1                        | 补缺                                                                                                              |
| `wManual`, `manual` | 0, all 0     | 0 to 2; 忌, -, 喜 per element | the user's own elements, for a ruling from a teacher or a book                                                    |
| `scope`             | `full`       | `full`, `given`               | whose units count (the old `includeSurname` maps to `given`/`full`)                                               |
| `nu`                | 1            | 1 to 2                        | an avoided element weighs this many useful ones                                                                   |
| `gate`              | on           |                               | a season element the chart has plenty of weighs less                                                              |
| `delta`             | 0.3          | 0 to 0.5                      | value of a repeated element (clamped per chart)                                                                   |
| `aMin`              | 0.2          | 0 to 0.5                      | the share of 扶抑 left at score 50 (the distance for full 扶抑 is the user's band edge, `NameChart.band`)         |
| `scale`             | `confidence` | `confidence`, `full`          | squeeze vague charts, or always span 0 to 100                                                                     |

Presets (each a row of the table above; the page shows the name and applies the values):

| preset         | sources                  | `scale`      | use                                            |
| -------------- | ------------------------ | ------------ | ---------------------------------------------- |
| 综合 (default) | 扶抑 1, 调候 1, 补缺 0.5 | `confidence` | the combined reading                           |
| 扶抑           | 扶抑 only                | `full`       | the school that decides by strength alone      |
| 调候           | 调候 only                | `full`       | the school that decides by the season alone    |
| 补缺           | 补缺 1 only              | `full`       | the popular reading: fill what the chart lacks |
| 手动           | manual only              | `full`       | the family has a ruling                        |

Why these and not others:

- **喜用 is not a source.** In this code it is the result of 扶抑 plus 调候; offering it beside them would count both twice. The manual input is the honest form of "I already know my 喜用".
- **旺相休囚死 is not a name option.** It changes the strength and the shares, so it belongs to the chart settings, which the name page already inherits. Its effect reaches the name score through `agree` (confidence) and through the lean.
- **Not offered yet:** 格局, 通关, 病药 and a ranked 用神. They are not computed; a disabled switch with no effect would be a promise the engine cannot keep.
- **Guards.** A selection that tells names apart not at all (every source off; 调候 only on a chart with no season need, half of the charts under `seasonal`) makes the module decline with the flag `element-no-signal`; the card says which source is silent, and the total renormalises over the other modules. A low confidence (`a` < 0.5) adds the flag `element-low-confidence`.
- **The card** shows one weight column per source (扶抑, 调候, 补缺, manual) and the sum, so a user sees why 火 weighs 2.75.

### 3.4 Inputs added to `NameChart` (all optional)

`score` (`FuyiValue.score`), `band` (`StrengthValue.edges`: the user's `weakBelow` and `strongAbove`), `temperature` (`TiaohouValue.temperature`), `classic` (`TiaohouValue.classic`, for later `qiongtong` weights), `agree` (from `strengthSpread(pillars, hourKnown, selection)`, which `nameState.ts` already can call: 12 evaluations per chart). `weighted` is already there. Callers and tests without them get the current behaviour (`a` = 1, no season weight, flat shares, no agreement term).

## 4. Worked examples (from the script)

Names are two given characters. Chart 1 is the owner's case in the shape the app produces: weak 土 born in 子月, useful 火 土, avoid 木 金 水, 调候 火 at -3, 火 has 10% and 木 30% of the tally.

| given name        | 火土 | 火火 | 土土 | 火金 | 火木 | 土金 | 金水 |
| ----------------- | ---- | ---- | ---- | ---- | ---- | ---- | ---- |
| today (`useful`)  | 100  | 100  | 100  | 50   | 50   | 50   | 0    |
| Dev A, same chart | 100  | 98   | 67   | 60   | 60   | 38   | 0    |
| this design       | 100  | 97   | 59   | 67   | 65   | 38   | 4    |

Weights here: 火 2.75 (1 + 1.5 + 0.25), 土 1, 木 -1.12, 金 and 水 -1. Without the season (1b) 火 weighs 1.25 (scarcity only): 火土 100, 火火 86, 土土 79.

| case                                             | result                                                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| 2: weak 木 in 子月, 扶抑 avoids 火, season ±3    | 火 weighs +0.5: 木水 100, 木火 88, 火火 66, 土土 0 (Dev A: 62, 38: the season never wins)           |
| 2b: the same at ±2                               | 火 weighs 0: 木水 100, 木火 75, 火火 50                                                             |
| 3: score 52, no season, 火 at 3%                 | `a` = 0.25; 火 leads by scarcity: 火土 71, 火火 70, 土土 56, 金水 33 (Dev A: all 0, or 火火 > 火土) |
| 4: score 50, even tally, no season               | only the 0.2 tie-break: 火土 60, 火火 56, 金水 40; the module says little and shows it              |
| 4b: chart 1 with `nu` = 2                        | 火土 100, 土土 69, 火金 62: with `nu` 1 火金 (67) beats 土土 (59); a convention, shown in the card  |
| 5: strong 木 (score 80), useful 火土金, 火 at -3 | 火土 100, 火金 100, 火火 97, 土金 71                                                                |
| 6: surname 火, whole name                        | 火土 100, 土土 87, 火火 82                                                                          |

The sources on their own (chart 1; manual = 喜 火 土, 忌 水; `scale` = `full`):

| preset | 火土 | 火火 | 土土 | 火金 | 金水 | reading                                                               |
| ------ | ---- | ---- | ---- | ---- | ---- | --------------------------------------------------------------------- |
| 综合   | 100  | 97   | 59   | 67   | 4    | all three, confidence scaling                                         |
| 扶抑   | 100  | 82   | 82   | 50   | 0    | 火 and 土 weigh alike: 火土 wins only by coverage                     |
| 调候   | 77   | 100  | 0    | 77   | 0    | only 火 counts: 火火 beats 火土, as a season-only reading says        |
| 补缺   | 91   | 100  | 61   | 91   | 61   | the tally lacks 火 and has too much 木; 土 is even and weighs nothing |
| 手动   | 100  | 82   | 82   | 75   | 25   | the family's 喜 火 土 and 忌 水                                       |

调候 only on a chart with no season need, or every source off: the module declines. Confidence from agreement: a chart with score 30 (so `a` = 1 by score) of which only 58% of the 12 tally settings agree gets `a` = 0.2 and the scores 火土 66, 土土 56, 金水 40 instead of 100, 79, 6.

## 5. Edge cases

| case                                            | result                                                                     |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| no chart                                        | `null`, as today                                                           |
| `useful`, `avoid`, `needs` all empty            | `null` with flag `element-no-needs` (the code today returns 50: review C2) |
| every source off, or the active ones are silent | `null` with flag `element-no-signal`                                       |
| `hi - lo` < 1e-9                                | `null`                                                                     |
| character without element                       | left out and flagged; the range is computed for the known characters       |
| character with several elements                 | unit split evenly; `g` interpolated between whole units                    |
| `weighted` missing                              | flat shares: no distribution term                                          |
| `agree` missing and `conf` = `agreement`        | `a` = 1 and the flag `element-no-agreement`                                |
| hour unknown                                    | the chart is the three-pillar one: the card says so                        |
| `fuyi` missing (a hand-built chart)             | 扶抑 is silent; the other sources act alone                                |
| an element in both `useful` and `avoid`         | cannot happen; a contract test pins the partition                          |

## 6. Suggestions

The score depends only on the element multiset, so the engine computes `lo`, `hi` and the weights **once per request** and scores a pair from two table lookups. The pool must use the same weights as the score (review C3): order characters by `w_e`, then by support, and fill by element in the order of weight (round robin over elements with `w > 0`), tones interleaved inside each element. At the default pool this changes nothing (all wanted characters fit in it); with `nameCharsOnly` off it keeps 火 from crowding out 土. The selection of sources steers the pool too, since it changes `w`. Each suggestion shows the covered and the missing wanted elements. An element-only fit has at most 15 values for two characters: ties inside a level remain, and their order (support, name use) stays as `B-D8` decided.

## 7. Tests (for Dev B's patch)

- The tables of section 4 and the cases of the script, within 0.5, as a table-driven test; charts come from `analyze()` of synthetic births, not by hand.
- A **contract test**: for every day-master element and both leans, `fuyi.useful` and `fuyi.avoid` are disjoint and cover 0 to 4.
- Properties (seeded, shapes the app produces, random source choices): bounds; order of the characters; **the sources add up** (with `wLack` 0 the weights are the sum of the single-source weights); a source with weight 0 equals the chart without that input; a heavier element the name lacks never lowers the score; an avoided element lowers it; the best name is at least 50 and the worst at most 50; the spread equals `100 * min(1, (hi - lo) / ref)`; 火土 is not below 火火 when both are wanted.
- The owner's statements by name: 火土 > 土土 and 火土 > 火火; 火 (喜用 + 调候) outweighs 土 (喜用) when the tally is even.
- Presets as goldens (the table of section 4); the silent selections decline.
- Mutations that must fail by name, one per source: 扶抑 sign flipped; the season term removed; `gate` removed; the distribution term removed; the manual term ignored; `aMin` 1 (the balanced band is as loud as the rest); `delta` 0.5 without the clamp; `nu` 0.
- `NameResult` keys: a name with a doubled character (review C4).
- The options travel in share links (see section 8) and survive a round trip.

## 8. Risks and decisions

| risk                                                               | reading                                                                                                                        |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Every weight is a convention, and a user can now turn any of them. | Each is a parameter with a reason; the card shows the weight table per source; old modes and the default stay.                 |
| Too many controls.                                                 | Four checkboxes and the presets are visible; the rest is under "advanced".                                                     |
| The season gets more weight, so the 12 disputed cells matter more. | Done by `B-D10`: `qiongtong` asks for nothing in them (8% of charts); `seasonal` (the default) needs no table.                 |
| `a` rests on `score`, a provisional strength (`B-S7`).             | `a` only lowers 扶抑; it never inverts it. `conf` = `agreement` or `both` accounts for the conventions.                        |
| The name selection is not in share links (only the name is).       | An additive `SharedState` field with a parser and a limit: a `P` item for the integrator (`SharedState` is a frozen contract). |
| Flat 扶抑 lists: 印 and 比劫 weigh alike.                          | Not in v1. A ranked 用神 from the ten gods is the next source.                                                                 |
| Cold season dislikes 水, hot season dislikes 火.                   | Not in v1 (an `opposite` weight, `seasonal` method only); it would make 木火 beat 木水 in example 2.                           |

Decisions for the owner:

| decision          | options                      | recommendation                                                                     |
| ----------------- | ---------------------------- | ---------------------------------------------------------------------------------- |
| add or replace    | third mode, or replace       | **add**; default after the owner has looked at five names (`A-D6`)                 |
| whose units count | given name, whole name       | **whole name** for `coverage`; the old modes keep their default                    |
| `nu`              | 1, 2                         | **1**: symmetric, and the season can win; 2 reproduces Dev A's order               |
| default `conf`    | `score`, `agreement`, `both` | **`score`** now (no new input); `both` once the owner has seen the 12-setting note |
| presets           | the five above, fewer, more  | the five above                                                                     |
| `aMin`            | 0.2                          | keep; revisit when the strength bands are calibrated                               |

## 9. Plan

| step                                                                                          | who        | size             |
| --------------------------------------------------------------------------------------------- | ---------- | ---------------- |
| 0. fix review C1 to C4 (worker, empty chart, pool/score rules, keys)                          | Dev B      | half a round     |
| 1. contract test for the partition; `NameChart` fields; `roleWeights`, `coverageScore`, tests | Dev B      | one round, no UI |
| 2. mode, sources, presets, parameters, messages, trace, card with the weight table            | Dev B      | one round        |
| 3. pool by element weight; covered and missing elements in the list                           | Dev B      | half a round     |
| 4. `SharedState` field for the name selection                                                 | integrator | small            |
| 5. width sweep and boxed-text check on the new card; numbers against the script               | Dev A      | half a round     |
| 6. default switch                                                                             | the owner  |                  |

Not in v1: ranked 用神, opposite-season dislike, position weights, hidden stems of the day branch, 五格 (`wuge` stays separate), 格局, 通关, 病药.
