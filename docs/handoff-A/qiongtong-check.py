"""Compares the 穷通宝鉴 table of the app (data/tiaohou.json, `classic`) with an edition of the book.

Edition: 《穷通宝鉴(简)》, ascribed to 余春台, as digitised by the open project 殆知阁
(https://daizhige.org/易藏/术数/穷通宝鉴.html, from github.com/daizhige-org/daizhigev20), read on 2026-12-17.
`EDITION` holds, for every day stem and month (寅 first, 丑 last), the stems that the *main sentence* of that
month's paragraph names, in the order it names them (e.g. 七月甲木，丁火为尊，庚金次之 -> 丁庚). It is a
transcription by Dev A, not the text; `NOTES` marks the cells where the book says "it depends".
Months the book gives no paragraph of their own are marked in `INFERRED` (the stems come from a season summary).

    python3 docs/handoff-A/qiongtong-check.py          # prints the differences; exit code 0
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MONTHS = "寅卯辰巳午未申酉戌亥子丑"
ELEMENT = dict(zip("甲乙丙丁戊己庚辛壬癸", "木木火火土土金金水水"))

EDITION = {
    "甲": "丙癸 庚 庚壬 癸丁 癸丁庚 丁庚 丁庚 丁丙庚 丁壬癸 庚丁丙 丁庚丙 庚丁",
    "乙": "丙癸 丙癸 癸丙 癸丙 癸丙 丙癸 丙癸 癸丙 癸辛 丙戊 丙 丙",
    "丙": "壬庚 壬己 壬甲 壬庚 壬庚 壬庚 壬戊 壬癸 甲壬 甲戊庚 壬戊 壬甲",
    "丁": "庚 庚甲 甲庚 甲庚 壬甲 甲壬 甲庚丙 甲庚丙 甲庚 庚甲 甲庚 甲庚",
    "戊": "丙甲癸 丙甲癸 甲丙癸 甲丙癸 壬甲丙 癸丙甲 丙癸甲 丙癸 甲癸丙 甲丙 丙甲 丙甲",
    "己": "丙 甲癸 丙癸甲 癸丙 癸丙 癸丙 癸丙 癸丙 癸丙 丙甲 丙甲 丙甲",
    "庚": "丙甲丁 丁甲庚 甲丁 壬戊丙 壬癸 丁甲 丁甲 丁甲丙 甲壬 丁丙 丁甲丙 丙丁甲",
    "辛": "己壬庚 壬甲 壬甲 壬癸甲 己壬癸 壬庚甲 壬甲戊 壬甲 壬甲 壬丙 壬丙 丙壬戊己",
    "壬": "庚丙戊 戊辛庚 甲庚 壬辛庚 癸庚辛 辛甲癸 戊丁 甲庚 甲丙 戊丙庚 戊丙 丙甲",
    "癸": "辛丙庚 庚辛 丙辛甲 辛庚 庚辛壬 庚辛 丁甲 辛丙 辛甲 庚辛 丙辛 丙",
}

# cells where the book names a different first stem under a condition (the main sentence is what EDITION has)
NOTES = {
    "甲卯": "庚金得所; 丁 when it shows, 戊 with 庚",
    "甲戌": "独爱丁火; but with much wood 庚 first ('端用庚金为妙')",
    "乙午": "first half of the month 癸, second half 丙癸; 柱多金水 -> 丙 first",
    "乙未": "柱多金水 -> 丙 first; before 夏至 癸",
    "乙酉": "before 秋分 癸 first, after it 丙 first",
    "丁巳": "取甲引丁, 必用庚劈甲; 甲多 -> 庚 first",
    "丁午": "壬 or 甲 (with 庚) depending on the chart",
    "丙亥": "甲戊庚 named together; 木旺宜庚 水旺宜戊 火旺用壬",
    "丁亥": "端用庚甲, but the summary of 三冬 says 甲木为尊, 庚金佐之",
    "己戌": "三秋 summary: 癸先丙後, 九月土盛宜甲木疏之",
    "辛午": "己壬兼用, 壬癸己 all three used",
    "辛子": "须丙温暖; 壬丙两透",
    "戊戌": "见金先用癸水, 後取丙火",
}

# months with no paragraph of their own: the stems come from a summary of the season
INFERRED = {"乙丑", "丁酉", "丁子", "丁丑"}

table = json.loads((ROOT / "data/tiaohou.json").read_text(encoding="utf8"))["classic"]["stems"]

first_diff, matches = [], 0
for stem, text in EDITION.items():
    cells = text.split()
    assert len(cells) == 12, stem
    for i, book in enumerate(cells):
        cell = stem + MONTHS[i]
        app = table[stem][i]
        if app[0] == book[0]:
            matches += 1
        else:
            first_diff.append((cell, app, book))

print(f"first stem agrees in {matches} of 120 cells; differs in {len(first_diff)}:")
changes = sum(ELEMENT[a[0]] != ELEMENT[b[0]] for _, a, b in first_diff)
for cell, app, book in first_diff:
    flag = []
    if cell in NOTES:
        flag.append("book: " + NOTES[cell])
    if cell in INFERRED:
        flag.append("inferred from the season summary")
    named = "named later in the book's sentence" if app[0] in book else "not in the book's sentence"
    print(f"  {cell}: table {app}, book {book} (table's first stem {named}){'; ' + '; '.join(flag) if flag else ''}")
print(f"in {changes} of them the element that becomes `needs` is another one")
