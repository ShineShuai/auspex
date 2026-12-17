# Review by Dev A: what the wrong readings do to a name's sound score (Round 10)

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).

Scope: the merged tree after Dev B's Round 3, patch 1. [A-R1](review-A-round3.md) (100 characters with a primary reading that is not a reading of
the character) was accepted in `docs/next-B.md` for Round 3, patch 2, which is not in the tree yet. This round measures what the open finding costs, so
that the patch can be ordered against the other work. No code was changed.

## Findings

| ID    | Severity | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A-R11 | medium   | **The wrong readings of [A-R1](review-A-round3.md) flip the `yinlv` score of real names.** With `data/chars.json` as merged, 颖 is read yíng (correct: yǐng) and 子 zì (correct: zǐ). Scores of the sound module (default parameters), now against corrected: 王颖 60 against 100 (wáng yíng repeats tone 2), 刘颖 60 against 100, 林颖 60 against 100, 李颖 100 against 60 (lǐ yǐng is two third tones), 张梓颖 100 against 90. Names with 子 did not change in the six cases tried (陈子涵, 李子轩, 王子豪). Reach: of the 217 characters of the suggestion pool (`data/chars-names.json`) two are outright wrong (颖, 子) and one is a polyphone (晟: the table has shèng, the 通用规范汉字表 has chéng; names use shèng); across the 20,778 characters 100 are wrong, 52 of them in GB 2312 levels 1 and 2. So the suggestions are nearly clean today, and a typed name with one of the 100 characters is not. |

## What I did not measure

Only the `yinlv` module reads the readings; `taboo` and the element modules do not. The effect on suggestions was not run through the worker: the arithmetic
above uses the module as it is.

## Status (Round 15)

Fixed: Dev B delivered the readings patches (Round 3, patches 2, 3 and 5); 颖 is yǐng and 子 is zǐ, and the scores of [A-R11](review-A-round10.md) come out as the corrected values.
