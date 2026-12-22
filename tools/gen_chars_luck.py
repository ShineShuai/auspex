#!/usr/bin/env python3
"""Builds data/chars-luck.json: which standard characters have a 吉 or 凶 meaning.

Sources, the first that has a character decides whether it is 吉:
1. characters.json, a list with a `lucky` flag per character (pages of zidian.txcx.com), supplied
   by the project owner and not in the repository. It lacks many characters of 14+ strokes.
2. For the characters it lacks: data/chars-luck-kangxizidian.txt (the 吉 lists of kangxizidian.cn)
   and the `lucky` column (吉凶寓意) of the babyname/fate v3.5.4 database.
凶 comes from that database alone. Only characters of data/chars-standard.json are kept, as
suggestions offer no others. Standard library only (and network unless the zip is given).
    python3 tools/gen_chars_luck.py characters.json [fate_sqlite3_database.zip]
"""

import hashlib
import io
import json
import pathlib
import sqlite3
import sys
import tempfile
import urllib.request
import zipfile

SHA256 = "a9d2470de3176d052dfe29ae04411591e5d8c50eb12b89de0c0d4e524fb5144d"
FATE_URL = (
    "https://github.com/babyname/fate/releases/download/v3.5.4/fate_sqlite3_database.zip"
)
FATE_SHA256 = "09cb2a96c8b5dfc11003ffd30cd3d0f922e84f05786d04200d2835f0867834fb"
ROOT = pathlib.Path(__file__).resolve().parent.parent
LISTS = ROOT / "data" / "chars-luck-kangxizidian.txt"
OUT = ROOT / "data" / "chars-luck.json"


def checked(raw: bytes, sha256: str, name: str) -> bytes:
    if hashlib.sha256(raw).hexdigest() != sha256:
        raise SystemExit(f"{name} does not have the pinned SHA-256: the source changed")
    return raw


def fate_lucky(path: str | None) -> dict[str, str]:
    """Character to 吉, 凶 or '' (not rated) from the database in the release zip."""
    raw = pathlib.Path(path).read_bytes() if path else urllib.request.urlopen(FATE_URL).read()
    raw = checked(raw, FATE_SHA256, "fate_sqlite3_database.zip")
    with zipfile.ZipFile(io.BytesIO(raw)) as archive, tempfile.TemporaryDirectory() as tmp:
        db = sqlite3.connect(archive.extract("fate", tmp))
        try:
            return dict(db.execute("SELECT ch, lucky FROM character"))
        finally:
            db.close()


def main() -> None:
    if len(sys.argv) not in (2, 3):
        raise SystemExit(__doc__)
    raw = checked(pathlib.Path(sys.argv[1]).read_bytes(), SHA256, "characters.json")
    owner = {row["char"]: row["lucky"] for row in json.loads(raw)}
    lines = LISTS.read_text(encoding="utf-8").splitlines()
    listed = {ch for line in lines if not line.startswith("#") for ch in line.strip()}
    fate = fate_lucky(sys.argv[2] if len(sys.argv) == 3 else None)
    standard = json.loads((ROOT / "data" / "chars-standard.json").read_text(encoding="utf-8"))["c"]

    def is_ji(ch: str) -> bool:
        return owner[ch] if ch in owner else ch in listed or fate.get(ch) == "吉"

    ji = "".join(ch for ch in standard if is_ji(ch))
    xiong = "".join(ch for ch in standard if fate.get(ch) == "凶")
    unrated = "".join(ch for ch in standard if ch not in owner and ch not in ji + xiong)
    doc = {
        "meta": {
            "generator": "tools/gen_chars_luck.py",
            "sources": [
                {
                    "name": "characters.json",
                    "url": "https://zidian.txcx.com",
                    "sha256": SHA256,
                    "license": "unknown: supplied by the project owner",
                },
                {
                    "name": "kangxizidian.cn",
                    "url": "https://www.kangxizidian.cn/jixiong/",
                    "sha256": hashlib.sha256(LISTS.read_bytes()).hexdigest(),
                    "license": "unknown: no terms on the pages",
                },
                {
                    "name": "babyname/fate",
                    "url": FATE_URL,
                    "sha256": FATE_SHA256,
                    "license": "MIT (repository); origin of the data not stated",
                },
            ],
        },
        "ji": ji,
        "xiong": xiong,
        "unrated": unrated,
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{OUT.name}: {len(ji):,} 吉, {len(xiong):,} 凶, {len(unrated):,} without data")


if __name__ == "__main__":
    main()
