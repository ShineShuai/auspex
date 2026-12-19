#!/usr/bin/env python3
"""Builds data/chars-names-whole.json: which whole given names exist, how many people carry them, and the share of men.

Source: `58M Names/gd_origin_firstname.csv` of the CHGAT repository (ZhangDataLab/CHGAT, a2e73c6), the dataset of
Pan, Peng, Ling and Zhang (AAAI 2023): 58,393,173 records of 421,758 different given names (the paper counts
560,706 name-and-sex rows). The names are those of companies registered with China's State Administration for
Industry and Commerce; the numbers of men and women under each come from a Guangdong government service.
So: mostly adults, and Guangdong only. The repository has no licence; the authors answered that the data is for
research, may be used and copied as one likes, and must be cited (see THIRD_PARTY_NOTICES-B.md).

Only names whose characters are all among the first COMMON characters of data/chars-names.json (the characters
that given names use), and that were carried by at least MIN_PEOPLE people, are kept: a dense table of
COMMON x COMMON pairs, one byte each (0: not in the data), plus a short table for one-character names.
A byte is 1 + 16 * (size class of the count) + (class of the share of men).

    python3 tools/gen_chars_names_whole.py                  # download
    python3 tools/gen_chars_names_whole.py names.csv        # a copy of the file (it must have the pinned SHA-256)
"""

import base64
import collections
import csv
import hashlib
import io
import json
import math
import pathlib
import sys
import urllib.request

COMMIT = "a2e73c65b31ee87f318a108f59216de8c1678831"
URL = (
    f"https://raw.githubusercontent.com/zhangdatalab/chgat/{COMMIT}/58M%20Names/gd_origin_firstname.csv"
)
SHA256 = "f56ddc9444130daddcc07c17a48fd112f86dbdc14c4133ac51b51377a93c6815"
MIN_PEOPLE = 50
SIZES = 8  # count classes: 50-99, 100-199, 200-399 ... 6400 and more
SHARES = 16  # classes of the share of men: 0 .. 15
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "chars-names-whole.json"


def size_class(n: int) -> int:
    return min(SIZES - 1, int(math.log2(n / MIN_PEOPLE)))


def share_class(men: int, women: int) -> int:
    g = 100 * (men - women) / (men + women)  # -100 .. 100
    return round((g + 100) * (SHARES - 1) / 200)


def main() -> None:
    raw = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(URL).read()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise SystemExit("the csv does not have the pinned SHA-256: the source has changed")
    names = json.loads((ROOT / "data" / "chars-names.json").read_text(encoding="utf-8"))
    common = names["c"][: names["meta"]["common"]]
    rank = {ch: i for i, ch in enumerate(common)}
    count = collections.defaultdict(lambda: [0, 0])  # name -> [men, women]
    total = 0
    for r in csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))):
        count[r["first_name"]][0 if r["gender"] == "male" else 1] += int(r["number"])
        total += int(r["number"])
    size = len(common)
    matrix = bytearray(size * size)
    single: dict[str, int] = {}
    kept = people = 0
    for name, (men, women) in sorted(count.items()):
        n = men + women
        if n < MIN_PEOPLE or not all(ch in rank for ch in name):
            continue
        code = 1 + 16 * size_class(n) + share_class(men, women)
        if len(name) == 2:
            matrix[rank[name[0]] * size + rank[name[1]]] = code
        elif len(name) == 1:
            single[name] = code
        else:
            continue
        kept += 1
        people += n
    doc = {
        "meta": {
            "generator": "tools/gen_chars_names_whole.py",
            "source": {
                "name": "CHGAT dataset '58M Names'",
                "url": "https://github.com/ZhangDataLab/CHGAT",
                "commit": COMMIT,
                "file": "58M Names/gd_origin_firstname.csv",
                "sha256": SHA256,
                "terms": "no licence; the authors allow use and copying, citing the paper",
                "citation": "Zihao Pan, Kai Peng, Shuai Ling, and Haipeng Zhang. 2023. For the Underrepresented in Gender Bias Research: Chinese Name Gender Prediction with Heterogeneous Graph Attention Network. Proceedings of the AAAI Conference on Artificial Intelligence, V37, 12 (June 2023), 14436-14443.",
                "population": "names of companies registered with China's State Administration for Industry and Commerce, with the numbers of men and women from a Guangdong government service: mostly adults, Guangdong only",
            },
            "names": kept,
            "coverage": round(people / total, 4),
            "minPeople": MIN_PEOPLE,
            "byte": "0: not in the data; else 1 + 16 * s + h, s = size class of the count (0: 50-99 people, doubling, 7: 6400 or more), h = class of the share of men (0: only women .. 15: only men)",
            "matrix": "row = rank of the first character in `chars`, column = rank of the second; base64",
        },
        "chars": common,
        "m": base64.b64encode(bytes(matrix)).decode("ascii"),
        "one": single,
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{OUT.name}: {kept:,} names ({doc['meta']['coverage']:.1%} of {total:,} people), {OUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
