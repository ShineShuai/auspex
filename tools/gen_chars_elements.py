#!/usr/bin/env python3
"""Builds data/chars-elements*.json from the multi-school table data/chars-elements.csv.gz.

Usage: gen_chars_elements.py [--import TABLE.csv]
--import replaces the committed source with a new CSV export before building.
Output is deterministic (no timestamps); only the standard library is used.
"""

import argparse
import csv
import gzip
import hashlib
import io
import json
import pathlib

DATA = pathlib.Path(__file__).resolve().parent.parent / "data"
SOURCE = DATA / "chars-elements.csv.gz"

# School id (the app's name) -> column header in the source. The order is the file's order.
SCHOOLS = {
    "strokesKangxi": "康熙笔画数理",
    "strokesModern": "现代笔画数理",
    "radicalFull": "部首五行",
    "sound": "字音声母",
    "soundAll": "字音声母_多读音",
    "soundHEarth": "字音声母_h归土",
    "soundJqxWood": "字音声母_jqx归木",
    "soundRFire": "字音声母_r归火",
    "meaningBaidu": "字义五行_百度汉语",
    "meaningZidian": "字义五行_字典网",
}
ELEMENTS = "木火土金水"  # bit i of a mask is element i, as everywhere in the engine
# Printable ASCII without '"' and '\', so that no code needs escaping in JSON.
ALPHABET = "".join(chr(n) for n in range(33, 127) if chr(n) not in '"\\')


def code(n: int) -> str:
    if not 0 <= n < len(ALPHABET):
        raise ValueError(f"{n} does not fit in one code character")
    return ALPHABET[n]


def mask(cell: str) -> str:
    bits = 0
    for element in filter(None, cell.split("/")):
        bits |= 1 << ELEMENTS.index(element)
    return code(bits)


def document(rows: list[dict], known: set[str], sha256: str) -> dict:
    """Columnar document; identical school tuples are stored once and indexed."""
    tuples = ["".join(mask(r[col]) for col in SCHOOLS.values()) for r in rows]
    unique = sorted(set(tuples))
    index = {t: i for i, t in enumerate(unique)}
    base = len(ALPHABET)
    # Strokes and a reading only for characters that data/chars.json does not have.
    extra = [r for r in rows if r["字"] not in known]
    x = {
        "c": "".join(r["字"] for r in extra),
        "k": "".join(code(int(r["康熙笔画"] or 0)) for r in extra),
        "m": "".join(code(int(r["现代笔画"] or 0)) for r in extra),
        "p": "|".join((r["读音"].split() or [""])[0] for r in extra),
    }
    chars = "".join(r["字"] for r in rows)
    if x["c"] == chars:
        del x["c"]  # covers every character: do not store the string twice
    return {
        "meta": {
            "generator": "tools/gen_chars_elements.py",
            "sha256": sha256,
            "count": len(rows),
        },
        "schools": list(SCHOOLS),
        "c": chars,
        "t": "".join(unique),
        "i": "".join(code(index[t] // base) + code(index[t] % base) for t in tuples),
        "x": x,
    }


def write(name: str, doc: dict) -> None:
    text = json.dumps(doc, ensure_ascii=False, indent=2) + "\n"
    (DATA / name).write_text(text, encoding="utf-8")
    print(f"{name}: {doc['meta']['count']} characters, {len(text.encode())} bytes")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--import", dest="table", type=pathlib.Path)
    args = parser.parse_args()
    if args.table:
        with SOURCE.open("wb") as out:
            with gzip.GzipFile("", "wb", 9, out, mtime=0) as packed:
                packed.write(args.table.read_bytes())

    raw = gzip.decompress(SOURCE.read_bytes())
    rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
    known = set(json.loads((DATA / "chars.json").read_text(encoding="utf-8"))["c"])
    sha256 = hashlib.sha256(raw).hexdigest()

    # Core: everything a name is likely to use. The rest loads only when typed.
    def is_core(r: dict) -> bool:
        return r["字"] in known or any(r[k] for k in ("通用规范级", "GB2312级", "Big5级"))

    write("chars-elements.json", document([r for r in rows if is_core(r)], known, sha256))
    write("chars-elements-ext.json", document([r for r in rows if not is_core(r)], known, sha256))


if __name__ == "__main__":
    main()
