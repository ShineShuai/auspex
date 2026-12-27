#!/usr/bin/env python3
"""Looks up the Kangxi dictionary's own stroke count of the characters that are still open.

For each character of `meta.strokesUnconfirmed` in data/chars.json (or the characters given on the
command line) it fetches the page of the character on
zdic.net (汉典), which prints the dictionary entry with its stroke counts, for example

    【子集下】【十】 卍·康熙筆画:6 ·部外筆画:4

and compares the Kangxi count (`康熙筆画`, the radical in full form + the strokes beyond it) with the
table's. A simplified character has no entry of its own: the traditional form is looked up as well.

Usage:  python3 tools/gen_chars_zdic_kangxi.py [--out FILE] [--delay SECONDS] [CHAR ...]
Needs the network (zdic.net); it asks for one page every 1.5 s and keeps what it got in FILE (by default
data/chars-strokes-zdic.json, which tools/gen_chars_strokes_review.py reads), so a second run only fetches
the rest. It prints a table to read; the counts in data/chars-strokes.json are changed by hand.
Not run by the tests (they never use the network); `parse` was checked on page text copied from zdic.
"""

import argparse
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://www.zdic.net/hans/"
# The traditional forms of the simplified characters that are open (Unihan and OpenCC agree on them).
TRADITIONAL = {
    "导": "導",
    "响": "響",
    "笾": "籩",
    "芈": "羋",
    "览": "覽",
    "赜": "賾",
    "荆": "荊",
    "漤": "灠",
    "疴": "痾",
    "厩": "廄",
    "碱": "鹼",
    "颐": "頤",
}
ENTRY = re.compile(r"康熙[筆笔]画\s*[:：]\s*(\d+)\s*[·・.]?\s*部外[筆笔]画\s*[:：]\s*(\d+)")


def parse(page):
    """[(Kangxi strokes, strokes beyond the radical)] of every entry on a zdic page (tags are ignored)."""
    text = re.sub(r"<[^>]+>", "", page)
    return [(int(total), int(rest)) for total, rest in ENTRY.findall(text)]


def fetch(ch, base):
    url = base + urllib.parse.quote(ch)
    request = urllib.request.Request(url, headers={"User-Agent": "auspex-stroke-review/1.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read().decode("utf8", errors="replace")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("chars", nargs="*")
    parser.add_argument("--out", type=Path, default=ROOT / "data" / "chars-strokes-zdic.json")
    parser.add_argument("--delay", type=float, default=1.5)
    parser.add_argument("--base", default=BASE)
    args = parser.parse_args()

    doc = json.loads((ROOT / "data" / "chars.json").read_text(encoding="utf8"))
    count_of = dict(zip(doc["c"], doc["k"]))
    chars = list("".join(args.chars)) or list(doc["meta"]["strokesUnconfirmed"])
    saved = json.loads(args.out.read_text(encoding="utf8")) if args.out.exists() else {}
    meta = saved.get("meta", {"source": "zdic.net/hans/<char>: the field 康熙筆画", "reviewed": False})
    got = saved.get("totals", {})
    for ch in chars:
        for form in dict.fromkeys((ch, TRADITIONAL.get(ch, ch))):  # a set has no fixed order
            if form in got:
                continue
            try:
                totals = [total for total, _ in parse(fetch(form, args.base))]
            except OSError as error:
                print("%s: %s" % (form, error), file=sys.stderr)
                continue
            if not totals:  # no entry, or not the dictionary's page (a block page): ask again next time
                continue
            got[form] = totals
            args.out.write_text(
                json.dumps({"meta": meta, "totals": got}, ensure_ascii=False, indent=2) + "\n",
                encoding="utf8",
            )
            time.sleep(args.delay)

    print("char  table  zdic (Kangxi strokes)         verdict")
    for ch in chars:
        table = count_of.get(ch)
        own = got.get(ch, [])
        trad = TRADITIONAL.get(ch)
        other = got.get(trad, []) if trad else []
        if table in own:
            verdict = "the table is right (own entry)"
        elif table in other:
            verdict = "the table is right (as %s)" % trad
        elif own or other:
            verdict = "differs: set %s" % ", ".join(str(n) for n in own + other)
        else:
            verdict = "no entry found: look it up by hand"
        found = "%s%s" % (own, " %s%s" % (trad, other) if trad else "")
        print("%s     %-5s  %-28s  %s" % (ch, table, found, verdict))


if __name__ == "__main__":
    main()
