# Dev B: design notes (current state)

> Owner: Dev B. Only Dev B edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).
> This file describes how things are now. Earlier versions of a section are in the git history; a superseded rule is named as such.

## Character data

- **Files** (provenance in `data/PROVENANCE-B.md`): `data/chars.json` (20,778 characters of the main block: Kangxi and modern strokes,
  Unihan radical, default reading and 2,074 alternative readings, three element columns), `data/chars-elements*` (ten element schools,
  see below), `data/chars-surnames.json`, `data/chars-readings-fixes.json`, `data/chars-strokes.json`, `data/chars-names.json` and
  `data/chars-names-gender.json` (the suggestion pool), `data/numerology81.json`, `data/chars-taboo.json`. The last three and the
  gender labels are `reviewed: false`. `tools/gen_chars.mjs` generates `chars.json` from pinned packages (deterministic, idempotent;
  `node tools/gen_chars.mjs`; a second run must leave no diff); `loadCharTable()` loads it lazily (132.2 kB gzipped as a chunk).
- **Kangxi strokes** come from `shunshi-kangxi-core`, **not** from Unihan (`kRSKangXi` is withdrawn: `docs/review-A-round0.md`, R3). The
  generator cross-checks them against a count derived from Unihan alone: the radical's strokes as the Kangxi dictionary counts them (it
  orders its 214 radicals by strokes; Unicode's count differs for one radical, 禸, which has five strokes there, and the generator checks
  the other 213) plus the residual strokes of `kRSUnicode`, through a simplified character's traditional variants. 20,682 of 20,777 are
  confirmed (99.5%). The other 95 were looked up with `tools/gen_chars_strokes_review.py` (record `data/chars-strokes-review.json`,
  [B-S5](next-B.md)), which takes exactly the list the generator leaves (`meta.strokesNotCrossChecked`): 17 are the count of the character
  itself in `kRSKangXi` (the dictionary's own radical and residual strokes, from an old Unihan release in `cjk-unihan` 0.0.3), 32 the
  count of its traditional form, 27 are decided by **the order of the book**, and 18 by **zdic.net**; none stays open: 芈 is kept at 6 by a ruling (`kept` in `data/chars-strokes.json`): kangxizidian.org prints the same entry for 芈 and 羋 (羊 radical, page 951, entry 2) with 6 strokes, the table and the modern glyph have 6, zdic has no entry, and Unihan's 7 is the lone dissent. The book order
  is independent of Unihan: the dictionary lists the characters of a radical by their strokes beyond the radical, and the digitised text
  (`kangxiDictText`) gives every entry its page and position, so the entries before and after a character, whose count the table and
  `kRSKangXi` agree on, bracket its count. Checked on 3,000 characters whose count is agreed, the bracket holds for 98.3% (the rest are
  supplement sections, where the order is not by strokes), so it only counts where both neighbours give the same number. zdic prints the
  dictionary's own count (`康熙筆画`) for each character; the owner ran `tools/gen_chars_zdic_kangxi.py` on 2026-12-20 for the 27 that the
  other sources left (`data/chars-strokes-zdic.json`). Both show that `kRSKangXi` is wrong where the dictionary prints a component with other
  strokes than the modern glyph: 暑 is 13 (not 12), 姬 9 (not 10), 廊 13, 妍 7 (not 9), 导 16 (not 15), 响 22 (not 20), 颐 15. **78 counts the
  table has wrong are overridden** in `data/chars-strokes.json`: 22 in patch 4 (arithmetic from the parts), 35 in patch 14 (the rare
  characters under 立, one above both derivations while 站 童 端 竣 竦 竭 agree with them), 13 in patch 15 (勐 咴 埝 幞 捻 桊 沓 狍 珉 肷 苘
  count as their own entry; 绁 and 鳌 as 紲 and 鰲) and 8 in patch 17 from the zdic run (咔 檐 莜 郄 as their own entry; 厩 漤 疴 碱 as their
  traditional forms 廄 灠 痾 鹼). **The rule for which form counts** (B-S24): a character that Unihan or OpenCC give a traditional form
  counts as that form (the generator's documented convention for a simplified character); any other counts as written, as its own entry
  in the dictionary. The table had followed the older form for 檐 (簷, 19), 莜 (蓧, 17) and 郄 (郤, 14), which none of the sources names as
  the traditional form. No automatic rule is safe (\"lower than the modern count\" would change 熙, which is 13, and \"simplified differs
  from traditional\" changes 线 and 节). A stroke school of an overridden character is computed from the corrected count.
- **Variants.** Traditional forms have their own records. Compatibility ideographs (459, e.g. U+F914 for 樂) had none: names and the
  avoid list are NFC-normalised.

## Readings

- **Default reading** (patches 3, 5 and 10): the 8105 list's, only where an official dictionary (kTGHZ2013, kXHC1983) has that reading
  (the list gives 茸 rōng, 颇 pǒ and 碡 dú, which neither has). Not followed either where it is unsure (`->`) and both other sources
  agree on something else, or where it is neutral (子). Else the third-party reading if the character has it, else Unihan's, always
  checked against the dictionaries. **Then `data/chars-readings-fixes.json` overrides**, each with a reason: 了 liǎo, 卜 bǔ, 珩 héng and,
  from A-R13, 勒 lè, 匙 chí, 掺 chān, 杠 gàng, 椎 zhuī, 泊 bó, 琢 zhuó, 肋 lèi, 茄 qié, 长 cháng, 辗 zhǎn.
- **The 8105 list marks 409 entries as to be verified** (377 `->`, 32 disputed `?->`); 259 are in GB 2312. In 208 of those the default
  stayed the list's value because the other sources disagree (194 plain, 14 disputed). The 87 plain and 10 disputed ones of level 1
  were ruled by hand (11 changed, 86 in `kept`); a test fails when a flagged level 1 character is in neither list. The method: change a default only where the
  list's own flag, an independent source and the way names and words use the character agree (泊 bó in 淡泊 and in names, pō only in
  湖泊); leave it where the usage is split (干 gān/gàn, 处 chù/chǔ, 载 zài/zǎi). Patch 14 ruled the rest the same way ([B-S17](next-B.md)): 佛 is fó
  (fú only in 仿佛) and 似 is sì (shì only in 似的). Of the 111 flagged level 2 characters, 19 changed and 92 stay (`keptLevel2`). The
  national standard table (TGHZ2013, the table the list comes from) is the new evidence: where it lists **one** reading and that is the one
  the list flags, the reading changes (隗 wěi, 窨 yìn, 遛 liù, 铍 pí, 铤 tǐng, 菟 tù, 虺 huǐ, 孱 chán, 珲 hún, 剌 là, 呷 xiā, 嗄 shà,
  嘬 zuō, 坻 dǐ, 綮 qìng, 纥 hé, 酢 zuò, 酾 shī: 18); 伽 is jiā by usage (瑜伽, 伽利略; the list calls it disputed). The 92 that stay:
  in 47 the standard table lists only the default (晟 chéng and 掴 guāi among them, although names read 晟 shèng), in 42 it lists several and
  the usage is split, and for 伲 嗳 镦 the sources disagree with each other. 氇 lu and 蓿 xu are neutral in both dictionaries and no toned
  reading is on record, so they stay neutral, which weakens the tone checks for those two characters.
- **All readings** are kept (`a`) and picked per position on the character card. A pick changes the tone checks and the sound
  schools; it is not saved in share links ([B-D2](next-B.md)). Rare extension characters show one.
- **Surnames** (`data/chars-surnames.json`, 54 entries): a separate table applies to the surname position only; a compound surname
  (单于, 令狐) is looked up first. The entries were written by hand and compared with the surname mode of pinyin-pro (not copied).
  A reading that changes the initial moves the sound school (覃 tán is fire, qín is metal); one that changes the tone moves the
  tone checks. 长孙 is listed because 长 is cháng by default. Not listed: 盖, 乐, 宓, where the family decides.
- **What counts as a reading.** Official: kTGHZ2013 and kXHC1983. Any reading: `pinyin.txt` of the same release, which contains the
  8105 list and so cannot judge it. Judging by the element table, as patch 2 did, lost 392 valid readings.
- **Sound schools** are computed from the reading in use by the initial rule, which matches the table's five sound columns for every
  character it lists, so card and element always agree.

## Element schools

- **One source.** `data/chars-elements.csv.gz` is the owner's table (五行_综合总表.csv); the ten schools are its columns plus the
  sound and stroke rules, which `tools/gen_chars_elements.py` and the tests apply. They are rows of one table, not independent
  sources: the app says so under the schools table.
- **Encoding.** A character stores two code characters that point at one of the distinct ten-school tuples; a mask holds several
  elements (147 kB, about 85 kB gzipped). 21,111 likely characters load with the name page, the other 80,873 when one is typed.
  A character with several elements (`soundAll`) averages their points in element fit and splits its weight in balance mode.
- **`auto`** (`AUTO_ORDER`): 部首·扩展表 → 字义·字典网 → 字义·百度汉语 → 字音声母; the first school with a value decides. The older
  schemes (radical rule, third-party table) stay selectable, and `auto` falls back to them when no element data is loaded. Why this
  order: apps that say how they decide put the radical first; the radical list covers only 42% of the 217 name characters, so a chain
  is needed; 字典网 follows the radical where it differs from Baidu Hanyu (204 of 207 characters). 25 of 217 name characters change
  against the older order (明 水→火, 辉 水→火, 晨 金→火, 萍 水→木, 秀 金→木). Decided by the owner ([B-D4](next-B.md)).
- **In the app:** the option label (radical → Zidian → Baidu Hanyu → sound), numbered rows, an underline on the cell each character uses
  and a note under the table.
- **Contested** (the badge and the `element-contested` flag) means that the first two schools of the order differ: 9 of 217 name
  characters, 358 of 6,759 in GB 2312 (flagging every disagreement among four schools would mark 148 of 217). A school chosen on
  purpose never flags.

## Name engine and page

- **`src/engine/name/`** has its own registry, so it never edits `modules/all.ts`. A score module returns 0-100 with `parts`, `flags`
  and a trace, or null. `scoreName(ctx, selection)` is the weighted mean over the modules that computed: a missing chart, an unknown
  character, a zero weight or a null result skips a module and renormalizes. Veto flags (the user's avoid list) only report, or cap
  the total at 40.
- **Modules:** `element-fit` (mode `useful`: 100 / 50 / 0 per given-name character by whether its element is useful / neutral /
  avoided, with the 调候 elements when asked; mode `balance`: 100 × (1 − imbalance) of the chart's tally plus the name), `yinlv`
  (100 minus penalties: all one tone 30, three third tones in a row 20, neighbours of the same tone class 10 each, the same syllable
  next to each other 20, or 30 with the same tone), `taboo` (built-in list 25 per warning, the user's list 60 per veto), `wuge` (opt-in;
  五格 from Kangxi strokes, but 四 to 十 count their value (setting `numerals`; the page shows both counts where they differ); grades from `numerology81.json`, compared with published tables in
  `numerology81-crosscheck.json`; 三才 adds 20%). `listingOf` (same character filters as the search) says why a typed name is
  never suggested. The weights and penalties are conventions, covered by
  tests, not findings ([B-S7](next-B.md)). `nameChartFrom(val)` builds the chart input from `fuyi`, `tiaohou` and `tally`.
- **Page.** `ui/pages/NamePage.tsx` (a small eager wrapper), `ui/components/NameBody.tsx` and the `ui/components/Name*.tsx` cards, `ui/nameState.ts`: the name and an avoid list, the modules (on/off,
  weight, parameters generated from the module specs, veto mode), the result (total, per-module scores with parts, flags, skipped
  modules, a card per character, a receipt in both languages) and the suggestions. A test fails when a registered module, parameter
  or option has no message. Between 768 and 960 px the page was up to 160 px wider than the screen (a grid track grows to its widest
  content): the name layout's tracks may shrink and the row labels of the score table wrap (patch 10).
  **Layout** (patch 14, [B-S19](next-B.md)): three cells of one grid, in reading order: the form with the modules, the result, the
  suggestions. Below 900 px one column; from 900 px the first two side by side and the suggestions in a full-width row below both. The two
  independent columns left the left one 700 to 1,400 px shorter than the right one; now the blank under the left cell is 0 to 300 px
  (measured in Chromium at 900, 1024, 1280 and 1440 px, both languages, with and without suggestions; 768 to 899 px, one column, is
  new: two columns of 330 px were cramped).
- **A lazy page** (patch 14, [B-P1](next-B.md)). `NamePage.tsx` is registered in the page registry as before and loads `NameBody.tsx` with
  `import()` on the first visit (it says that it loads, shows an error with a Retry button when the chunk fails). `components/NameShare.ts`
  holds the `nameInput` signal and its share hook and is eager, so a link with a name works on every route; `nameState.ts` re-exports the
  signal. No registry change was needed, because the wrapper is the registered component. Main bundle 304.5 kB raw (122.8 gzipped) before,
  242.9 (96.6) after; the page chunk is 66.2 (27.8) with 2.5 of CSS. The wrapper also requests the character data (`chars.json`, `chars-elements.json`) in the same call that loads the page chunk, instead of after the page has rendered ([B-S23](next-B.md); the engine imports the same chunks later, nothing is fetched twice). Measured in Chromium against a gzip server, cache off: on Slow 4G (1.6 Mbit/s, 150 ms) the first result came after 2,500 ms before and 2,242 ms after, on Fast 4G (9 Mbit/s, 100 ms) after 850 and 724 ms; the form appears 250 ms (Slow 4G) and 64 ms (Fast 4G) later, because the downloads share the bandwidth. `test/unit/name-lazy.test.tsx` walks the static imports from
  `main.tsx` and fails when they reach the name engine, the name state, the worker or a name component other than `NameShare`.
- **Share.** Only the name travels (`{ surname, given }`), and only with the birth data: `SharedName` is a frozen contract ([B-D2](next-B.md)).
- **Loader.** `createCharLoader` caches the parsed table and forgets a failed load, so Retry works. The page hands the document to the
  worker by message; new data goes as another `init` to the running worker.

## Suggestions

- **Candidates** (`engine/name/suggest.ts`): every name of the chosen set of characters (by default the 500 that given names use
  most, `data/chars-names.json`; GB 2312 level 1 plus name characters; or all 8,105), without the surname, the avoid lists, the
  built-in taboo list and the 吉凶 and sex filters. There is no size cap and the chart does not narrow the set: the score ranks it
  (`poolSize`, with the earlier chart steering, remains for tests and benchmarks only). The avoid and prefer
  inputs take characters and pinyin (`engine/name/terms.ts`: `ming`, `ming2`, `míng`). An avoided sound matches any reading of a
  character (better to leave one out), a preferred sound only the usual one. Wishes are part of a character's class in the
  search, so they narrow it without a second code path. A preferred character bypasses the filters; a sound does not.
  Where the inputs clash, in the search and on the score card (`avoidedBy`), the more specific entry wins, else the
  preferred one: a preferred character beats any sound; a preferred `ming2` lifts an avoided `ming` for the characters
  usually read so (明 also has a neutral `ming`, which must not drop it); an avoided `ming2` or character stays. A click on a
  character of a listed name (also in the expanded lists) opens a dialog: list its names, prefer it or avoid it.
- **Search** (`engine/name/space.ts`): each module says what it reads from one character (`traits`), so characters that score alike
  form a class and a pair of classes is scored once (at most about 270,000 scores for 62 million names). Names with a shared syllable
  or a whole-name record are held one by one; the rest are generated in tie-break order when a page asks. A test compares the list
  with brute force. A new module without `traits` stays correct but turns the grouping off.
- **The data** ([B-D9](next-B.md), patch 12). `data/chars-names.json` comes from ChineseNames 2025.8 (the national identity database,
  about 1.2 billion people born 1930 to 2008): the 1,000 characters most used by people born 2000 to 2008 (98.5% of that cohort's
  uses), their count in that cohort and the share of men and women over all cohorts. The newest cohort is used for "name use" because
  fashion changed (宇 文 佳 杰 雨 子 欣 浩 head 2000 to 2008; 英 and 秀 headed 1930 to 1959). **Licence:** CC BY-NC-SA 4.0, with a citation, non-commercial
  only; the derived file is CC BY-NC-SA too and the page names the source (`THIRD_PARTY_NOTICES-B.md`). The earlier source (278 invented
  names of a test-data generator) and my hand labels are gone; the labels agreed with the counts in 108 of 110 cases. The second dataset, for whole names, is described below.
- **Gender** ([B-D7](next-B.md)). A "names for" choice: follow the chart's gender (none set: any), any, boy, girl. A character is of one sex
  where at least 80% of the people who carry it in a given name are (`GENDER_STRONG` = 60 on a scale of -100 to 100); boy leaves out the
  characters of girls (e.g. 丽 芳 婷), girl those of boys (伟 勇 浩), every other character stays: Chinese given names are mostly
  neutral, so a character that stays can still suit one sex better. 266 characters of the 1,000 are of boys, 175 of girls.
- **Whole names** ([B-D9](next-B.md), patch 13). A character has a sex tendency, but a name can differ from its characters (胜男 is a girl's
  name) and 浩宇 is not 宇浩. `data/chars-names-whole.json` (the CHGAT dataset of Pan et al., AAAI 2023; the authors allow use and copying with a
  citation) says, for 49,152 names of the 500 common characters that at least 50 people have, how many people (eight size classes) and the
  share of men (sixteen classes); it is a 500 x 500 table of one byte per pair, 78 kB gzipped, loaded as its own chunk in the background once a valid name is
  shown, unless the browser says the user saves data (`Save-Data`, or a 2G connection; `navigator.connection`, Chrome only): then the result card has a
  \"Check against real names (about 80 kB)\" button instead (the first search loads it either way, [B-S22](next-B.md)) and handed to the worker in a message of its own (without it the search and the name score still work). It is **one province and mostly adults**: the names are
  those of company registrants, the counts come from a Guangdong government service; 俊杰 秀英 海燕 志强 are its commonest names. So it is
  used for what it can tell (a name exists; which sex bears it), not for fashion. Three effects, none of them changes a score: with boy or girl a
  name at least 80% of the other sex is left out whatever its characters say; among equal scores the names that exist come first, those that the
  chosen sex bears more often before the others; and each such name shows its count (`n+ people, x% men`).
  **The typed name** (patch 14, [B-S21](next-B.md)) gets the same evidence on the result card: whether the given name exists (`n+ people, x% men`),
  not a verdict when it does not (the data is mostly adults, so 沐宸 and most recent fashions are missing), and a warning when the name is at
  least 80% of the other sex than the one chosen (the chart's, or the suggestions' "Names for" choice). `isOtherSexsName` is the one rule of
  the suggestions and the card. The evidence is not part of the score.
- **Ties** ([B-D8](next-B.md)). Many names tie at 100 (4,004 of 39,800 for one chart and surname). The list says so and says what orders a tie:
  names that exist in the whole-name data, among them those that the chosen sex bears more often, then characters that more people carry in
  their names (the latest cohort), then characters that more traditions back, then the character code; no character repeats. A finer score
  was not added: it would be a convention nobody has tested. Scores within 1e-9 are the same score (sums in another order differ by rounding).
  The pool is spread over four tones and no character repeats, which is the diversity the list has.
- **Worker** (`worker/suggest.worker.ts`; inline where there is no `Worker`, as in tests). It ran in a real browser for the first time in
  Round 3 (Chromium, 375 to 1280 px).
- **Benchmark** (`npm run bench`, Node). First page on one container core, weights 50/15/35 with 三才五格: 500 characters 1.0 s,
  common 4.2 s, all 8,105 7.0 s; without 三才五格 under 0.9 s. Next pages under 20 ms. About 90 MB is kept for the worst case.
- **Sizes** (built, Node 22): characters 515.3 kB raw / 132.2 gzipped, element schools 147.4 / 84.7, rare characters 826.6 / 329.2, worker
  21.9 kB; main bundle 265.6 / 104.9 (165.0 / 70.9 at Round 0; the page registry imports every page eagerly: [B-P1](next-B.md)).

## 调候 and 扶抑

- **调候** `tiaohou.method`: `seasonal` (default) or `qiongtong`, the 穷通宝鉴 table. Options travel in share links, so a default that
  changed would change old links, and the table is unreviewed ([B-D5](next-B.md)). The first stem of the cell counts as an element; the
  other stems are shown, not scored (a cell like 甲 卯 (庚丙丁戊己) would make nearly every element favorable). The table is the
  circulated one, not a transcription: two tables found agree on the first stem in 118 of 120 cells and the text decides the other two
  (甲未, 甲酉). 甲申 keeps 庚 first ([B-D6](next-B.md)). The chart card lists the table's stems with an "unreviewed" badge.
  **Disputed cells** ([B-D10](next-B.md), patch 12): a second source, the edition 《穷通宝鉴(简)》 (transcribed by Dev A into
  `classic.edition`), names another first stem in 12 of 120 cells (甲申 甲戌 甲丑 乙未 丁寅 丁亥 己申 己酉 己戌 庚寅 辛午 辛子), and each difference
  changes the element that would count. For such a cell the `qiongtong` method asks for no element (`needs` is empty, the trace rule is
  `tiaohou-qiongtong-disputed`); the card shows the count (108 of 120 agree), a "disputed" badge with a tooltip and the same in words, with
  both stems and the book's own condition where it has one. The seasonal default is unchanged. This replaces B-D6 for 甲申.
- **扶抑** (`fuyi`): a weak day master is supported (its element, its resource); a strong one is drained (output, wealth, officer). The
  lean flips at a score of exactly 50, but the "balanced" band is 42 to 58. In that band the card now says the score, which side of 50
  it is on, and shows the other lists (`FuyiValue.other`, `FuyiValue.score`); the name chart still uses the lean's lists.

## Strength, and why it is not calibrated

- **Method.** `score` = 100 × (weight of the day master's element and of the element that produces it) / (weight of all five), from the
  weighted tally (hidden stems counted, month position ×1.5). It covers 得令, 得地 and 得助. Bands: below 25 very weak, to 42 weak, to 58
  balanced, to 75 strong, above very strong; within 3 of an edge is `borderline`. Those are the defaults; the user sets the four edges and
  the window (module parameters of `strength`, each in a range of its own, so the edges stay in order and the balanced band always holds
  50). The defaults are symmetric around 50 and were chosen, not fitted. **Everything that says \"balanced\" reads the edges in use** (patch
  15): `FuyiValue.band` is the user's `weakBelow` and `strongAbove`, the useful-elements card prints it, and the name fit takes the
  confidence of 扶抑 from the edge on the lean's side of 50 (`NameChart.band`; a band that starts at 50 leaves no doubt, an asymmetric
  band is read on the side of the lean). Before, the card printed 42 to 58 whatever the user had set.
- **Decision: do not fit the defaults to cases for now.** (The user's own edges need no fitting: they are the user's.) There is no common standard (practitioners decide the useful elements by 调候, 格局,
  病药 and 专旺, and in summer and winter 调候 comes first); the cases that exist state a verdict in prose by their author's own method;
  about twenty-five cases cannot fix four thresholds; the owner cannot judge such verdicts and will compare when there is enough data.
- **What exists.** `test/fixtures/classic-cases.json` has four charts whose source says weak or strong (`reviewed: false`);
  `test/golden/strength-cases.test.ts` lists every disagreement with the method's score (all four agree). To add data, append cases.

## Known gaps

Four GB 2312 characters (酚 嗯 肀 鲼) are missing from the source table ([B-S11](next-B.md)); no Kangxi count is open (B-S5); the
weights and the 81/三才 grades are conventions; the name data ends with people born in 2008 and says nothing about whole names.
