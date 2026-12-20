"""Compares the 穷通宝鉴 table of the app (data/tiaohou.json, `classic`) with an edition of the book.

Edition: 《穷通宝鉴(简)》, ascribed to 余春台, as digitised by the open project 殆知阁
(https://daizhige.org/易藏/术数/穷通宝鉴.html, from github.com/daizhige-org/daizhigev20), read on 2026-12-17.
The transcription is `src/data/tiaohouEdition.json` (the app shows it in the compare route): for every day stem and
month (寅 first, 丑 last) the stems that the *main sentence* of that month's paragraph names, in the order it names
them (e.g. 七月甲木，丁火为尊，庚金次之 -> 丁庚). It is a transcription by Dev A, not the text; its `notes` mark the
cells where the book says "it depends", `inferred` the months with no paragraph of their own.

    python3 docs/handoff-A/qiongtong-check.py          # prints the differences; exit code 0
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MONTHS = "寅卯辰巳午未申酉戌亥子丑"
ELEMENT = dict(zip("甲乙丙丁戊己庚辛壬癸", "木木火火土土金金水水"))

_edition = json.loads((ROOT / "src/data/tiaohouEdition.json").read_text(encoding="utf8"))
EDITION = {stem: " ".join(cells) for stem, cells in _edition["stems"].items()}
# cells where the book names a different first stem under a condition (the main sentence is what EDITION has)
NOTES = {cell: note["en"] for cell, note in _edition["notes"].items()}
# months with no paragraph of their own: the stems come from a summary of the season
INFERRED = set(_edition["inferred"])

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
