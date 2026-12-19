# Design by Dev A: name element fit by coverage (喜用 and 调候 weigh together)

> Owner: Dev A. A proposal for Dev B's name engine (`src/engine/name/`), written at the project owner's request; Dev A changes none of Dev B's code. The numbers come from `docs/handoff-A/name-fit-reference.py`, a runnable specification (run it; it also checks the properties below).

## 1. The request

姓名五行匹配，要考虑命盘细节和五行分布。 Three things, as I read them:

1. An element that is wanted twice (喜用 and 调候) weighs more than one that is wanted once.
2. A name that has 火 and 土 is better than a name that has only 土, when 土 and 火 are useful and the season asks for 火.
3. The chart's details and its distribution of the five elements enter the score (what is missing, how cold the season is, how strong the day master is).

## 2. What the code does today (measured)

`element-fit`, mode `useful` (`elementFit.ts`): every character scores 100 if its element is in `useful ∪ needs`, 0 if it is in `avoid`, else 50; the name is the mean. On the chart of `test/golden/name-suggest.test.ts` (useful 火土, the season needs 火, avoid 水), given names of two single-element characters:

| given name | 火土 | 火火 | 土土 | 火金 | 土金 | 火水 | 土水 | 金金 | 水水 |
| ---------- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- |
| today      | 100  | 100  | 100  | 75   | 75   | 50   | 50   | 50   | 0    |

Measured with the engine, except 水水, which the formula gives.

- 火土, 火火 and 土土 tie: the score cannot say that the name which covers both wanted elements, or the one with the doubly wanted 火, is better. 火金 and 土金 tie for the same reason.
- 火水 equals 金金: a bad character cancels a good one, so a name with the avoided element can score like a name with nothing.
- Of the 300 best suggestions for that chart, **all 300 have element fit 100**, only 3 different totals occur, and 112 of them are 火火. The order inside the list is decided by the other modules and the tie-breaks, not by the chart (the saturation that Dev B calls `B-S14`).

## 3. Insights and feedback

1. **Membership, not weight.** `favorable` is a set union, so "wanted by two reasons" and "wanted by one" look the same. The season's `temperature` (-3..+3) is read only for the list `needs`, never for how much the season matters.
2. **A mean over characters rewards repetition.** A name is a small set of elements; what matters is which of the wanted ones it supplies. The mean gives 土土 the same value as 火土.
3. **The distribution is unused in this mode.** `weighted` (the tally) is read only by `balance`. A wanted element that the chart lacks (share 0%) and one that it has plenty of (40%) get the same 100.
4. **One bad character cancels one good one** (火水 = 金金). An avoided element should cost more than a neutral one gains.
5. **The strength band is lost.** With Dev B's patch 10 `fuyi` carries the second reading when the strength is balanced; the name chart passes only one list, so an element that is useful in one reading and avoided in the other counts fully either way.
6. **The surname is ignored by default.** For a coverage score it is a fixed part of the name (a surname that already supplies 火 changes what the given name should add); `includeSurname` exists, but the normalisation does not know the surname.
7. **The module is otherwise sound**: pure, tested, traced, and each school selectable. The weakness is the model, not the code, and the fix is local to one module plus a richer `NameChart`.
8. **Amplification.** Doubling the weight of the season makes the 穷通宝鉴 table more consequential: its 12 differing cells ([A-R15](review-A-round16.md)) should be ruled (`B-D10`) before this becomes the default.

## 4. Design

### 4.1 Idea

Turn the chart into **one signed weight per element**, count the elements of the name as **units**, give a unit **full value the first time and a fraction for repeats**, and scale the result so that **100 is the best name of that length under this chart**, 50 is a name that neither helps nor harms, 0 the worst. A name is good for what it _covers_.

### 4.2 Inputs

Existing: `useful`, `avoid`, `needs`, `weighted` of `NameChart`. Add (all optional, so that callers and tests keep working):

| field                                   | from                                                                         | use                                              |
| --------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------ |
| `temperature`                           | `TiaohouValue.temperature`                                                   | how much the season weighs                       |
| `needsOrder`                            | the elements of `TiaohouValue.classic`, preferred first (method `qiongtong`) | second and third stems weigh less (optional, v2) |
| `balanced`, `usefulOther`, `avoidOther` | the second reading of `FuyiValue`                                            | the balanced band                                |

### 4.3 The weight of an element `e` (`w_e`)

```
beta     = tiaohouWeight × clamp(|temperature| / 2, 0.5, 1.5)        (1 when seasonScaling is off)
need_e   = alpha × [e useful] + beta × [e in needs]                   a wanted element, wanted twice: both terms
need_e  += scarcityBonus × clamp((0.2 - share_e) / 0.2, 0, 1)        only if need_e > 0; share_e = weighted_e / Σ weighted
w_e      = need_e - avoidWeight × alpha × [e avoided]                 > 0 wanted, < 0 avoided
balanced band: w_e = (w_e of reading 1 + w_e of reading 2) / 2
```

Why: stacking (`alpha + beta`) is the owner's rule 1; the season's weight follows the temperature (a mild month asks half as much, an extreme month more than 扶抑: 调候 comes first in 穷通宝鉴 when the season is extreme); the scarcity term is the chart's distribution (what the chart already has is worth less); the net weight means that an element that 扶抑 avoids and the season wants is only mildly negative (shown as contested), not a plain avoided one.

### 4.4 The value of a name

`c_e` = the units of element `e` in the name (a character with several elements splits its unit; the surname's units are added when `includeSurname`).

```
g(c)   = 1 + δ + δ² + … (c terms)                a second unit of the same element is worth δ of the first
V      = Σ_{w_e > 0} w_e × g(c_e)  +  Σ_{w_e < 0} w_e × c_e
best   = max V over all names of the same length (5 elements, at most 4 units: a loop over multisets)
worst  = min V
score  = 50 + 50 V / best           if V ≥ 0                  (best = 0: 100)
       = 50 × (1 - V / worst)       if V < 0                  (best = 0: 100 × (1 - V / worst))
       = none                       if best ≤ 0 and worst ≥ 0 (the chart asks for nothing and avoids nothing)
```

`δ = 0.3`. The order "火土 beats 火火" holds while the second element is worth more than δ times the first: with the heaviest element at 2.25 and a plain useful one at 1 the limit is δ < 0.44; at the extreme (weight 3) it is 0.33.

### 4.5 Parameters (a new mode, `coverage`)

| id              | default                              | range                           | meaning                                                   |
| --------------- | ------------------------------------ | ------------------------------- | --------------------------------------------------------- |
| `mode`          | `useful` (until A-D6 says otherwise) | `useful`, `balance`, `coverage` | the old modes stay, so links and tests keep their meaning |
| `delta`         | 0.3                                  | 0 to 0.5                        | value of a repeated element                               |
| `avoidWeight`   | 2                                    | 1 to 4                          | an avoided element weighs this many plain useful ones     |
| `tiaohouWeight` | 1                                    | 0 to 2                          | the season, at full strength (`useTiaohou` off sets 0)    |
| `seasonScaling` | on                                   |                                 | the season weighs 0.5 to 1.5 of that, by temperature      |
| `scarcityBonus` | 0.5                                  | 0 to 1                          | extra weight of a wanted element that the chart lacks     |

`includeSurname` stays as it is. Links spell out every parameter, so an old link keeps `mode=useful`.

### 4.6 Worked examples (from the script)

Chart 1: useful 火土, the season asks for 火 at temperature -2, avoid 水, 火 has 10% of the tally. Weights: 火 2.25 (1 + 1 + 0.25 scarcity), 土 1, 水 -2.

| given name | 火土 | 火火 | 火金 | 土土 | 土金 | 火水 | 金金 | 土水 | 水水 |
| ---------- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- |
| today      | 100  | 100  | 75   | 100  | 75   | 50   | 50   | 50   | 0    |
| coverage   | 100  | 95   | 85   | 70   | 65   | 54   | 50   | 38   | 0    |

Then, from the same script (full tables there):

- **Sensitivity.** δ = 0 gives 火火 85, δ = 0.5 turns 火火 into 100 and 火土 into 98: the order needs δ below about 0.44. `avoidWeight` changes only the names with an avoided element (火水 69 at 1, 54 at 2).
- **A mild month** (temperature -0.5): the season weighs 0.5, 火 1.75; 土土 74 (it gains), 火火 91.
- **The season element is not a useful one** (useful 金水, the season asks for 火 at -3, avoid 木): 火 weighs 1.5 and 金, 水 1; 火金 and 火水 100, 金水 90, 火火 89.
- **Distribution.** Useful 火土 and nothing else: with 火 missing from the chart 火火 89 and 土土 76; with 土 missing 土土 89 and 火火 76.
- **Conflict.** Weak 木 in winter (useful 木水, avoid 火土, the season asks for 火): 火 is -0.5 (a plain avoided element is -2): 木火 62, 土土 0.
- **Balanced band** (two readings): an element that is useful in one reading and avoided in the other ends at -0.5 to 0.5; 土金 100, 火土 50.
- **Surname counted** (a surname of 火): the best given name is 火土 (100); 土土 95, 火火 90, 金金 79.

### 4.7 Edge cases

| case                                                      | result                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| no chart                                                  | `null`, as today                                                                           |
| the chart asks for nothing and avoids nothing             | `null` with the flag `element-no-needs`                                                    |
| nothing is wanted, something is avoided                   | 100 = a name without the avoided element                                                   |
| a character without element                               | left out, flagged (as today); the best name is computed for the number of known characters |
| a character with several elements                         | its unit is split evenly; `g` is interpolated between whole units                          |
| `weighted` missing                                        | no scarcity bonus                                                                          |
| an element in both `useful` and `avoid` (a bug in `fuyi`) | the weights net out; a test that `fuyi` never does it                                      |

### 4.8 What the card shows

The trace has one step with the table that a reader needs: per element the weight with its parts (扶抑, 调候, scarcity, avoid), the name's units, `V`, `best`, `worst`. The card says in words, for example: _"The chart wants 火 most (喜用, 调候 and scarce) and 土. Your name supplies both: 100."_ and, for a miss, _"Missing: 火."_ Messages are Dev B's to write.

### 4.9 Suggestions

The ranking improves by itself, because the totals separate. The pool must contain both of the best elements: draw it by quota from the wanted elements in the order of their weight (at least a third of the pool for each element with `w > 0`), not "favorable first", so that 火土 and 土火 pairs exist. The list should show the covered and the missing elements next to each name.

### 4.10 Tests (for Dev B's patch)

- The worked examples above as a table-driven test (within 0.5), taken from the script; the chart of `name-suggest.test.ts` is chart 1.
- The properties of the script as seeded random tests: bounds; the order of the characters does not matter; scaling every weight by k keeps the score; a heavier element that the name lacks never lowers the score; an avoided element lowers it; 100 and 0 are reached.
- The owner's three statements as named tests (火土 > 土土 and 火土 > 火火; 火 outweighs 土 without scarcity; 水 below 金).
- Mutations that must fail by name: δ to 0.5, the season term removed, the avoid weight 0, the scarcity term removed (the first three I checked on the script: each fails its assertion).
- A golden test of the top ten suggestions for chart 1: the first are 火土 and 土火, then 火火; more than 3 different totals among the top 300.
- `check.mjs`: a state of the name page with the new card text at every width of the sweep.

## 5. Risks and dependencies

| risk                                                                           | reading                                                                                                               |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| The season weighs more, so errors in the 穷通宝鉴 table weigh more.            | `B-D10` (the 12 cells) before the default changes; until then the default stays `useful` and `coverage` is an option. |
| The model is a convention, not a rule of a school.                             | Every term is a parameter with a stated reason; the card shows the weights; the old modes stay.                       |
| Changing the default changes the numbers that people know.                     | Links spell out every parameter. The default switch is the owner's ([A-D6](next-A.md)).                               |
| `fuyi` lists are flat: 印 and 比劫 weigh the same.                             | Not in v1. A ranked 用神 (weak chart: 印 first) is possible later from the strength score; it adds a school choice.   |
| Chart data for names grows (`temperature`, the second reading).                | Optional fields in `NameChart`; `nameChartFrom` fills them.                                                           |
| The name source (`B-D9`) changes the suggestions' frequencies, not this score. | Independent; both can proceed.                                                                                        |

## 6. Decisions

[A-D6](next-A.md) in `next-A.md` asks the owner; the recommendation is in the right column.

| decision          | options                                      | recommendation                                                                           |
| ----------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Add or replace    | a third mode `coverage`; or replace `useful` | **add**: old links and tests keep their meaning                                          |
| Default           | `useful` until reviewed; `coverage` at once  | `coverage` after Dev B ruled the 12 cells and the owner looked at five names under it    |
| `delta`           | 0 (no credit for repeats), 0.3, 0.5          | **0.3**: the diverse name wins and a repeat still counts                                 |
| `avoidWeight`     | 1, 2                                         | **2**: an avoided element is a real harm                                                 |
| Season scaling    | flat 1; 0.5 to 1.5 by temperature            | **0.5 to 1.5**: 调候 leads when the season is extreme                                    |
| Surname           | ignored (today); counted                     | ignored by default, as today; counted as an option (the owner may prefer the whole name) |
| 扶抑 against 调候 | the net weight; 调候 first; 扶抑 first       | **the net weight**, shown as contested                                                   |

## 7. Plan

| step                                                                                                                 | who              | size             |
| -------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------------- |
| 1. `elementWeights` and `coverageScore` as pure functions with the tests of 4.10, ported from the script             | Dev B            | one round, no UI |
| 2. the `coverage` mode, the parameters, messages, trace and card; `NameChart` extended                               | Dev B            | one round        |
| 3. the suggestion pool by quota; the default decision                                                                | Dev B, the owner | half a round     |
| 4. Dev A re-runs the width sweep and the boxed-text check on the new card, and checks the numbers against the script | Dev A            | half a round     |

Not in v1: a ranked 用神, a weight by position in the name (first or second character), the hidden stems of the day branch, the 五格 (`wuge` stays a separate module).
