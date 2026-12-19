# Data provenance: Dev B

> Owner: Dev B. Only Dev B edits this file. Same rules as `data/PROVENANCE.md`.

| File                | Source                                                                                 | Generator           | License / terms     | Verified by                                                                                                                                                                  |
| ------------------- | -------------------------------------------------------------------------------------- | ------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data/tiaohou.json` | Hand-curated seasonal temperature scale by month branch (-3..+3); `classic`: see below | none (hand-written) | No third-party data | `test/golden/modules.test.ts` (shape, flags). **The seasonal scale is a simplified approximation; the per-stem 穷通宝鉴 table is `classic` (below). Both `reviewed: false`** |

## Name data (Dev B)

| File                              | Source                                                                                                                                                                                                                                                                                                                                                                              | Generator                                                                                | License                                                             | Verified by                                                                                                                                                                                                                                               |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data/chars.json`                 | `shunshi-kangxi-core` 0.1.1 (Kangxi strokes from the 1716 dictionary, pinyin, a third-party element table), `unicode-han-radical-stroke` 1.0.0 (Unihan kRSUnicode radical, kTotalStrokes; Unicode 18), `unicode-pinyin` 1.1.0 (Unihan kMandarin, reading fallback); `data/chars-elements.csv.gz` (which readings a character has); `data/chars-readings-8105.txt` (default reading) | `tools/gen_chars.mjs` (pinned versions in `tools/gen_chars.sources.json`; deterministic) | MIT (packages); Kangxi text public domain; Unicode License (Unihan) | `test/data/chars-table.test.ts`: structure, 35 Kangxi stroke counts worked out by hand, pronunciations, radical rule vs third-party table (>= 90%), nine once-wrong readings; with `chars-elements.test.ts`, every GB 2312 reading is listed by the table |
| `data/numerology81.json`          | `shunshi-naming-core` 0.1.0: 81-number grades and 125 三才 grades (Kumasaki 1928). **One source, not independently verified: `reviewed: false`**                                                                                                                                                                                                                                    | `tools/gen_chars.mjs`                                                                    | MIT                                                                 | `test/golden/name-engine.test.ts`: lookups and 五格 arithmetic against the library on random cases (`test/fixtures/chars-oracle.json`)                                                                                                                    |
| `data/chars-taboo.json`           | Hand-curated conventional avoid-list (46 characters, meaning-based). Cultural, not authoritative; `reviewed: false`                                                                                                                                                                                                                                                                 | none                                                                                     | No third-party data                                                 | `test/data/chars-table.test.ts` (shape, every character in the table)                                                                                                                                                                                     |
| `test/fixtures/chars-oracle.json` | `shunshi-naming-core` (independent implementation): 五格, 数理五行 for 1-120, 三才                                                                                                                                                                                                                                                                                                  | `tools/gen_chars_oracle.mjs` (seeded)                                                    | MIT                                                                 | used by `test/golden/name-engine.test.ts`                                                                                                                                                                                                                 |

Character elements: three columns, never merged silently. `er` is a radical rule defined here (Kangxi radical
木 火 土 金 水 only; 氵 灬 钅 share the number of their full form). `et` is the third-party table (equal to the Baidu Hanyu
meaning list for 99.5% of the 6,445 characters both have, so its method is that list's; it agrees with `er` on 98.3% of
the 3,913 characters that have both).
`em` holds manual overrides: `node tools/gen_chars.mjs --elements elements.json` takes the Python scorer's file.

Added in Rounds 1.1 and 2 (same file, `data/chars.json`):

- `g1` and `g2` (GB 2312 level 1 and 2, 3,754 and 3,005 characters in the table): read by `tools/gen_chars.mjs` through the platform's
  own GB 2312 decoder (no third-party data). The standard has 3,755 + 3,008; four characters are absent from the source table.
  Verified by `test/data/chars-table.test.ts`, which enumerates the standard independently.
- `meta.strokeCrossCheck` and `meta.strokesUnconfirmed`: a second derivation of the Kangxi strokes from Unihan (`unicode-han-radical-stroke`,
  `unicode-simplified-traditional`, MIT; Unicode License), recorded at generation time (99.3% confirmed: 20,623 of 20,777).

## Element schools and name characters (Round 3)

| File                                                       | Source                                                                                                                                                                                                                                                 | Generator                     | License / terms                                                                                                                                                          | Verified by                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| `data/chars-elements.csv.gz`                               | Supplied by the project owner (2026-12) as `五行_综合总表.csv`, stored unchanged and gzipped                                                                                                                                                           | none                          | No terms came with it. The project owner confirms (2026-12) that it, with the columns attributed to Baidu Hanyu and 字典网, may be published ([B-D3](../docs/next-B.md)) | `test/data/chars-elements.test.ts` (sound and stroke rules) |
| `data/chars-elements.json`, `data/chars-elements-ext.json` | the table above                                                                                                                                                                                                                                        | `tools/gen_chars_elements.py` | as the source                                                                                                                                                            | the same test, cell by cell against the source              |
| `data/chars-elements-radicals.json`                        | Supplied with the table (`五行_部首映射表.json`): the radicals of the `radicalFull` school, for reference                                                                                                                                              | none                          | as the source                                                                                                                                                            | not read by the app                                         |
| `data/chars-names.json`                                    | ChineseNames 2025.8 (psychbruce), `data-csv/givenname.csv` at commit `dd948e7`, SHA-256 pinned: the 1,000 characters most used by people born 2000 to 2008 (98.5% of that cohort's uses), their count and the share of men and women over 1930 to 2008 | `tools/gen_chars_names.py`    | **CC BY-NC-SA 4.0 (data), GPL-3 (package): attribution, non-commercial use only, share-alike**                                                                           | `test/data/chars-names.test.ts`                             |

The upload's per-school, per-charset JSON files are not committed: all 1,026,901 entries agree with the table.

The schools are conventions, not facts. Stroke numbers: last digit 1-2 木, 3-4 火, 5-6 土, 7-8 金, 9-0 水. Initial sound: b p m f 水,
d t n l 火, g k h 木, j q x zh ch sh r z c s 金, y w and vowels 土; the variants move h to 土, j q x to 木 or r to 火. The two 字义
columns are not independent evidence: 字典网 equals "radical, else sound" for 72% of its characters.

## Surname readings (Round 3, patch 2)

| File                       | Source                                                                                                                                                       | Generator | License / terms | Verified by                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- | --------------- | ---------------------------------- |
| `data/chars-surnames.json` | Written by hand (54 entries); compared with the surname mode of `pinyin-pro` 3.29.4 (MIT) and `pypinyin` 0.55 (MIT), not copied from them. `reviewed: false` | none      | none needed     | `test/golden/name-surname.test.ts` |

Every reading but 能 nài is among those the element table lists for the character. `pinyin-pro` differs on 种 (zhǒng), 秘 (mì),
祭 (jì) and the compound 单于 (shàn yú); the file keeps chóng, bì, zhài and chán yú.
Patch 10 added 覃 qín, 洗 xiǎn, 乜 niè, 隗 wěi and 重 chóng (reported by Dev A as A-R12), 折 shé, 干 gān, 占 zhān and the compounds
澹台 子车 乐正 夹谷 宰父 段干 长孙, after comparing every GB 2312 character whose surname reading differs in `pinyin-pro`. 盖, 乐 and 宓 stay out.

## 8105 reading list (Round 3, patch 3)

| File                           | Source                                                                                                            | Generator | License / terms | Verified by                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- | --------- | --------------- | ----------------------------------------------------------------- |
| `data/chars-readings-8105.txt` | `kMandarin_8105.txt` from https://github.com/mozillazg/pinyin-data, tag v0.16.2, unchanged (sha256 `3538219d...`) | none      | MIT             | `test/data/chars-readings.test.ts` (every departure is explained) |

It is a community list of the most common reading of the 8105 standard characters, not part of the official standard (which
gives no readings). 409 of its entries are marked to be verified (377 `->`, 32 disputed `?->`); 259 of them are GB 2312 characters.

## Stroke corrections (Round 3, patch 4)

| File                      | Source                                                                                                         | Generator | License / terms | Verified by                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- | --------- | --------------- | ---------------------------------------------------------------------------- |
| `data/chars-strokes.json` | Dev B, from radical + remaining strokes (Unihan). `reviewed: false`; none checked against a printed dictionary | none      | none needed     | `test/golden/name-strokes.test.ts` (radical + remaining strokes written out) |

## Dictionary readings (Round 3, patch 5)

| File                               | Source                                                                                                     | Generator | License / terms        | Verified by                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------- | ---------------------- | ---------------------------------- |
| `data/chars-readings-tghz2013.txt` | `kTGHZ2013.txt` of pinyin-data v0.16.2, unchanged (sha256 `83be5ecd...`): 通用规范汉字字典 (2013) readings | none      | MIT (data from Unihan) | `test/data/chars-readings.test.ts` |
| `data/chars-readings-xhc1983.txt`  | `kXHC1983.txt` of pinyin-data v0.16.2, unchanged (sha256 `7ade5b57...`): 现代汉语词典 (1983) readings      | none      | MIT (data from Unihan) | `test/data/chars-readings.test.ts` |
| `data/chars-readings-all.txt`      | `pinyin.txt` of pinyin-data v0.16.2, unchanged (sha256 `5242bb4f...`): every reading on record             | none      | MIT (data from Unihan) | `test/data/chars-readings.test.ts` |

## 穷通宝鉴 table (Round 3, patch 6)

| File                            | Source                                                                                                                                                            | Generator | License / terms                                                                         | Verified by                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `data/tiaohou.json` (`classic`) | The grid of knowyourbazi.com/zh-hans/qiongtong (AI-compiled from circulated tables), compared with a second circulated list (blog.sina.com.cn); `reviewed: false` | none      | The text is public domain (Qing); the table is facts (stems per month). No prose copied | `test/golden/strength-tiaohou.test.ts` (quotations of the text) |

Details and the open cell (甲申) are in `classic.meta`.

## Reading rulings (Round 3, patch 10)

| File                             | Source                                                                                                                                                                | Generator                     | License / terms | Verified by                                                    |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | --------------- | -------------------------------------------------------------- |
| `data/chars-readings-fixes.json` | Dev B, by hand, with a reason for each; evidence compared: the 8105 list's own flag, `pinyin-pro` 3.29.4, `pypinyin` 0.55 (both MIT, not copied), kTGHZ2013, kXHC1983 | read by `tools/gen_chars.mjs` | none needed     | `test/data/chars-readings.test.ts` (rulings, audit of level 1) |

`pinyin-pro` and `pypinyin` were used to compare readings only; none of their data is in the repository.

## 穷通宝鉴: the edition beside the table (Round 3, patch 12)

| File                                   | Source                                                                                                                                                                                       | Generator | License / terms                        | Verified by                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------- | ----------------------------------------------- |
| `data/tiaohou.json`, `classic.edition` | 《穷通宝鉴(简)》 (attributed to 余春台) as digitised by 殆知阁: the stems that the main sentence of each paragraph names, transcribed by Dev A on 2026-12-17 (a transcription, not the text) | none      | the book is old; only stems are stored | `test/golden/strength-tiaohou-disputed.test.ts` |

The first stem differs from the circulated table in 12 of 120 cells (甲申 甲戌 甲丑 乙未 丁寅 丁亥 己申 己酉 己戌 庚寅 辛午 辛子); decision B-D10.

## Whole given names (Round 3, patch 13)

| File                          | Source                                                                                                                                                                                                                                                                                                                                | Generator                        | License / terms                                                                                                                      | Verified by                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| `data/chars-names-whole.json` | CHGAT dataset "58M Names" (Pan et al., AAAI 2023), `gd_origin_firstname.csv` at commit `a2e73c6`, SHA-256 pinned: 58,393,173 records of 421,758 different given names (the paper's 560,706 are name-and-sex rows); kept: names of one or two of the 500 common characters with at least 50 people (49,152 names, 82.7% of the people) | `tools/gen_chars_names_whole.py` | **no licence; the authors allow use and copying, citing the paper** (their reply, 2026-12-19; wording in `THIRD_PARTY_NOTICES-B.md`) | `test/data/chars-names-whole.test.ts` |

What the data is, so that nobody reads it as more: the names are those of company registrants (mostly adults), the numbers of men and women come from a Guangdong government service, so it is one province and older people (the most common names are 俊杰, 秀英, 海燕, 志强). It tells that a name exists and which sex bears it; it says nothing about the fashion of today's babies. The counts are stored in eight size classes (50, 100, 200 ... 6400 or more) and the share of men in sixteen.
