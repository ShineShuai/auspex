"""Lists the GB 2312 characters whose default reading is a value that the 8105 list itself flags.

The list (data/chars-readings-8105.txt) marks a reading with `->` ("to be verified") or `?->` ("disputed,
no most common reading can be told"). A character is listed when it is in GB 2312 and the app's default
(`p` in data/chars.json) still equals the list's value. Run it again after a ruling: the count falls.

    python3 docs/handoff-A/flagged-defaults.py > docs/handoff-A/readings-flagged-defaults.csv
"""

import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LINE = re.compile(r"^U\+([0-9A-F]+):\s*(\S+)\s*#\s*(\S)\s*(.*)$")

table = json.loads((ROOT / "data/chars.json").read_text(encoding="utf8"))
names = set(json.loads((ROOT / "data/chars-names.json").read_text(encoding="utf8"))["c"])
index = {ch: i for i, ch in enumerate(table["c"])}
level = {**{ch: 1 for ch in table["g1"]}, **{ch: 2 for ch in table["g2"]}}

out = csv.writer(sys.stdout, lineterminator="\n")
out.writerow(
    [
        "char",
        "8105 list value (kept as default)",
        "what the list itself marks as to be verified",
        "list marker",
        "app default now",
        "other readings in the app",
        "GB 2312 level",
        "used in name suggestions",
    ]
)
for line in (ROOT / "data/chars-readings-8105.txt").read_text(encoding="utf8").splitlines():
    m = LINE.match(line)
    if not m:
        continue
    ch, value, note = chr(int(m[1], 16)), m[2], m[4]
    if ch not in level or ch not in index or "->" not in note:
        continue
    default = table["p"][index[ch]]
    if default != value:
        continue  # already ruled: the default is no longer the flagged value
    marker = "disputed" if "?" in note else "to verify"
    flagged = note.split("->", 1)[1].strip()
    others = [r for r in table["a"].get(ch, "").split() if r != default]
    out.writerow(
        [
            ch,
            value,
            flagged,
            marker,
            default,
            " ".join(others),
            f"GB2312 level {level[ch]}",
            "yes" if ch in names else "no",
        ]
    )
