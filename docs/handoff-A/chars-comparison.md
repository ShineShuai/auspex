# Comparison of Dev A's draft character data with `data/chars.json` (answer to B-Q3)

Method: `docs/handoff-A/gen_chars.draft.py` is the draft (Unihan snapshot, `kMandarin_8105` and `pinyin.txt` of pinyin-data, hand-made
radical table). It never writes into the repository: its output is `chars-draft.json` in the current directory. `compare_chars.py`
compares that output with `data/chars.json` over the **10,646 characters present in both** (commands in its docstring; the draft's
output is not committed, it is reproduced in a minute from the pinned sources). Data files next to this one:
`chars-compare-strokes.csv` (307 rows), `chars-compare-pinyin.csv` (279), `chars-polyphones.csv` (2,630 characters with all readings).

The two derivations are independent in method, not in source: both lean on Unihan, so agreement is evidence, not proof. I did not
adjudicate every row by hand; the lists say which side I would suspect, and why.

## Kangxi strokes

| Result                                                         | Count          |
| -------------------------------------------------------------- | -------------- |
| Same value                                                     | 10,339 (97.1%) |
| Different                                                      | 307            |
| of which the draft itself is unsure (ambiguous or modern form) | 140 + 16       |
| of which both are confident ("clean")                          | 151            |

The 151 clean differences split in two, and the split matters:

1. **71 are in Dev B's own `meta.strokesUnconfirmed`**: Dev B's Unihan-derived cross-check and my draft both contradict the table
   value. Two derivations against one table: these are the likely errors of `shunshi-kangxi-core`. Examples I can verify by hand:
   母 (table 4, Kangxi 5), 剩 (11, Kangxi 12: 乘 10 + 刂 2). Take them first (filter `draft_flag = clean`, `in_B_unconfirmed = yes`).
2. **80 are not in `strokesUnconfirmed`**: the table agrees with Dev B's cross-check and only my draft differs. I suspect the draft: it
   counts some radicals in their modern form where the Kangxi form has more strokes (鬼 table 10, draft 9; 骨 10, 9; 鼎 13, 12;
   瓦 5, 4; 魂 魄 魏 魔 髓 follow 鬼). No action unless a hand check disagrees with the table.

By character set (GB 2312): level 1: 44 clean differences, level 2: 71, other: 36. Level 1 holds the most common name characters.

## Pronunciation (tone of the default reading)

The primary reading in `data/chars.json` (`p`) has a different tone from the draft's first reading for 279 characters:

- **179: the table's reading is another reading of the same character** in pinyin-data (a choice of primary, for example 血 xiě
  against xuè, 吗 má against ma). A convention, not an error. For names the 通用规范汉字表 primary (`kMandarin_8105`) is the safer one.
- **100: the table's reading is not a reading of the character at all** in pinyin-data: 19 characters of GB 2312 level 1, 33 of level 2,
  48 elsewhere. **These look like errors**, and level 1 is where names live: 颖 yíng (is yǐng), 子 zì (zǐ), 娘 niàn (niáng), 爽 shuàng
  (shuǎng), 甲 jiá (jiǎ), 赖 lái (lài), 莱 lāi (lái), 恶 é (è), 饿 ě (è), 扼 遏 鄂 ě (è), 剁 堕 惰 舵 跺 duǒ (duò), 蘸 zhan (zhàn),
  扒 ba (bā). The errors come in **phonetic-series families** (ě for the whole 厄 series, duǒ for the 朵 series, lāi / lái for the 来
  and 赖 series), which suggests the source guesses a reading from the sound component for some characters and copies the wrong tone.
  That is a hypothesis; the evidence is the lists in `chars-compare-pinyin.csv`.

Tones feed `yinlv` (音律): a wrong tone changes a score.

## Polyphones

`chars-polyphones.csv` has 2,630 of the compared characters with more than one reading (1,180 in GB 2312 level 1, 705 in level 2): the
table's primary reading, the `kMandarin_8105` primary and all readings of pinyin-data in order. For 107 of them the table's primary
differs from `kMandarin_8105`. This is the input for the alternatives and the chooser of B-S3.

## What I suggest

1. Take the `kMandarin_8105` reading as primary for the 8,105 characters of the 通用规范汉字表 (the current standard for modern use) and
   keep the table's reading only for characters outside it. That removes most of the 279 differences, including the common errors.
2. Review the 71 strokes of category 1 above by hand and put the confirmed ones in the override table (B-S5).
3. Add a test with the 19 level-1 characters above and their readings, so a regeneration cannot bring them back.
