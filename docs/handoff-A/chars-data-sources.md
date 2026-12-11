# Handoff for Dev B: character data (research by Dev A)

Status: research and a working **draft** generator (`gen_chars.draft.py`, `radical_elements.draft.json`). B owns
`tools/gen_chars*` and `data/chars*`; take what is useful, delete the rest. Nothing here is imported by the build.

## 1. Corrections to the plan in `docs/NEXT.md`

- `build_elements.py` / `elements.json` **do not exist in this repository** (checked: no such file anywhere in the
  tree). Dev B's task 1 cannot "reuse" them; generate the data from the sources below.
- Unicode **withdrew `kRSKangXi`** (and related fields) from recent Unihan releases: the Unicode 18 data in the
  `elixir-unicode/unicode_unihan` HEAD has only `kRSAdobe_Japan1_6` in `Unihan_RadicalStrokeCounts.txt`. The last copy
  that still carries Kangxi radical + residual strokes (63,696 entries) is **tag `v0.3.0`, commit
  `5ec9580d56f1b2f9e08deb917e6228866818d418`** (Unicode 15.0). Kangxi stroke counts do not change, so a frozen snapshot is
  fine; record it in `data/PROVENANCE.md`.
- In that snapshot `kTotalStrokes` is in `Unihan_IRGSources.txt` (not `DictionaryLikeData`).
- unicode.org and geonames.org are not reachable from the sandbox; GitHub raw, npm and PyPI are. The draft fetches
  from pinned GitHub raw URLs (`--fetch`).

## 2. Sources (all pinned)

| Data                                                                                    | Source                                                            | License         |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------- |
| Kangxi radical + residual strokes (`kRSKangXi`), `kTotalStrokes`, `kTraditionalVariant` | `elixir-unicode/unicode_unihan` @ `5ec9580` (`priv/unihan/`)      | Unicode License |
| The 8,105 characters of the 《通用规范汉字表》 with their most common reading           | `mozillazg/pinyin-data` @ `056e333` `kMandarin_8105.txt`          | MIT             |
| All readings (polyphones)                                                               | same repo, `pinyin.txt`                                           | MIT             |
| Order of traditional candidates (台 -> 臺 檯 颱)                                        | PyPI `opencc-python-reimplemented`, `dictionary/STCharacters.txt` | Apache-2.0      |

## 3. Method that worked

1. **Radical strokes**: radical _n_ (1-214) is `unicodedata.normalize('NFKC', chr(0x2F00 + n - 1))`; its stroke count is the
   first value of `kTotalStrokes` of that ideograph. Check 20 anchors (1:1, 9:2, 64:4, 85:4, 140:6, 149:7, 163:7, 167:8,
   195:11, 214:17, ...). **Kangxi total = radical strokes + residual** (so 氵 counts 4, 艹 counts 6, 阝 counts 8 or 7: the
   "还本归元" rule comes for free).
2. **Simplified characters** take the strokes of their traditional form: first candidate of OpenCC that has a `kRSKangXi`
   entry. Exception: a simplified character that is _also_ a traditional character (OpenCC lists itself among its
   candidates: 周 于 后 万 干 里 台 征) keeps its **own** strokes, because surnames such as 周 and 于 are written that
   way. Both cases set an "ambiguous" flag (1,685 of 10,967 entries); the UI should show it and allow a manual stroke
   override.
3. **Scope**: the 8,105 standard characters plus their traditional forms: 10,967 entries, 227 KB raw (lazy chunk).
4. **Tone**: from the pinyin diacritics (5 = neutral); alternatives from `pinyin.txt` (polyphones: 乐 长 行 重 华 ...).
5. **Element**: curated radical table (`radical_elements.draft.json`, **unreviewed**, only radicals with wide agreement), else
   the 五音 rule on the pinyin initial (木 g k h; 火 d t n l; 土 y w and vowel-initial; 金 j q x zh ch sh r z c s; 水 b p m f),
   else manual overrides. Store `source: radical | wuyin | manual` per character.

## 4. Anchors (verify any data you generate; all pass with the draft)

浩 11 · 然 12 · 瀚 20 · 泽 17 (澤) · 张 11 (張) · 刘 15 (劉) · 陈 16 (陳) · 杨 13 (楊) · 铭 14 · 钧 12 · 锐 15 · **城 10** · 悦 11 ·
恒 10 · 涵 12 · 昊 8 · 晨 11 · 煜 13 · 梓 11 · 楠 13 · 森 12 · 林 8 · 培 11 · 坤 8 · 思 9 · 王 4 · 李 7 · 辰 7 · 华 14 (華) · 国 11 (國) ·
学 16 (學) · 汉 15 (漢) · 龙 16 (龍) · 长 8 (長) · 马 10 (馬) · 鸟 11 (鳥) · 鱼 11 (魚) · 周 8 · 于 3 · 万 3 · 发 12 (發).

Note **城 = 10**, not 9: in the Kangxi dictionary 成 is written with 7 strokes, so 城 is 土 (3) + 7. My own first prototype
used the modern count (9); the data is right and the prototype was wrong. Expect similar differences wherever the Kangxi
form has extra strokes.

## 5. Open points for B

- Whether to ship traditional-form entries at all (zh-Hant users) or convert on input.
- The radical -> element table is the riskiest curated data: keep it small, mark it `reviewed: false`, show the source tag in
  the character card.
- `kRSKangXi` disagreements with other tables (some naming books count differently) are a school issue: expose "strokes
  basis" as a module parameter if you want both.
