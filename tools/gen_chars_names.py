#!/usr/bin/env python3
"""Builds data/chars-names.json: the characters that given names use, most used first, with their use by sex.

Source: `data-csv/givenname.csv` of the R package ChineseNames 2025.8 (psychbruce/ChineseNames on GitHub), fetched from a
pinned commit and checked against a pinned SHA-256. It holds, for 2,614 characters, how many people carry the character
in a given name, men and women apart: the national citizen identity database of 2008, about 1.2 billion Han Chinese
born 1930 to 2008. Use is the count in the latest birth cohort (2000 to 2008): names changed a lot, and a child
born now is named by today's fashion; the share of the sexes uses all cohorts (the file has no sex split per cohort).
The data is licensed CC BY-NC-SA (with a citation, non-commercial use only), the package GPL-3:
`THIRD_PARTY_NOTICES-B.md`. The 2025.8 counts are identical to the 2023.8 ones (the release changed help pages only).

Output is deterministic and needs only the standard library (and network on the first run).
    python3 tools/gen_chars_names.py                 # download
    python3 tools/gen_chars_names.py givenname.csv   # use a copy of the file (must have the pinned SHA-256)
"""

import csv
import hashlib
import io
import json
import pathlib
import sys
import urllib.request

COMMIT = "dd948e738da42d22f5158877d359df359b190589"
URL = f"https://raw.githubusercontent.com/psychbruce/ChineseNames/{COMMIT}/data-csv/givenname.csv"
SHA256 = "d85e2cd23cd1dffaa4b64fe22c2220fe31ceec4daaa70d66ce4d5e99c32ee58e"
# The characters kept: the 1,000 most used in the latest cohort cover 98.5% of its uses. The first COMMON of them
# (91.2%) are the characters that "names use"; the rest are known but rare.
POOL = 1000
COMMON = 500
COHORT = "n.2000_2008"
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "chars-names.json"


def main() -> None:
    raw = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(URL).read()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise SystemExit("givenname.csv does not have the pinned SHA-256: the source has changed")
    table = set(json.loads((ROOT / "data" / "chars.json").read_text(encoding="utf-8"))["c"])
    rows = []
    for r in csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))):
        male, female = int(float(r["n.male"])), int(float(r["n.female"]))
        use = int(float(r[COHORT]))
        if r["character"] in table and male + female > 0 and use > 0:
            rows.append((r["character"], male, female, use))
    total = sum(x[3] for x in rows)
    rows.sort(key=lambda x: (-x[3], x[0]))
    kept = rows[:POOL]
    doc = {
        "meta": {
            "generator": "tools/gen_chars_names.py",
            "source": {
                "name": "ChineseNames",
                "version": "2025.8",
                "url": "https://github.com/psychbruce/ChineseNames",
                "commit": COMMIT,
                "file": "data-csv/givenname.csv",
                "sha256": SHA256,
                "license": "CC BY-NC-SA (data), GPL-3 (package): with a citation, non-commercial use only",
                "citation": "Bao, H. W. S. (2021). ChineseNames: Chinese Name Database 1930-2008. https://doi.org/10.32614/CRAN.package.ChineseNames",
                "population": "about 1.2 billion Han Chinese born 1930 to 2008 (national citizen identity database, 2008)",
            },
            "characters": len(kept),
            "common": COMMON,
            "coverage": round(sum(x[3] for x in kept) / total, 4),
            "commonCoverage": round(sum(x[3] for x in kept[:COMMON]) / total, 4),
            "n": "people born 2000 to 2008 who carry the character in a given name, both sexes",
            "g": "100 x (men - women) / (men + women) over all cohorts: +100 only men, -100 only women",
        },
        "c": "".join(x[0] for x in kept),
        "n": [x[3] for x in kept],
        "g": [round(100 * (x[1] - x[2]) / (x[1] + x[2])) for x in kept],
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{OUT.name}: {len(kept)} characters, {doc['meta']['coverage']:.1%} of {total:,} uses (latest cohort)")


if __name__ == "__main__":
    main()
