#!/usr/bin/env python3
"""Reviews the Kangxi stroke counts that the generator's Unihan-derived check does not confirm.

Writes data/chars-strokes-review.json. For every character in `meta.strokesUnconfirmed` of
data/chars.json (and every character already in the review file, so that a re-run is idempotent) it
asks the Kangxi dictionary's own radical and residual strokes (Unihan `kRSKangXi`, in an old Unihan
release that still has the field) whether the table's count is the dictionary's:

  dictionary   the count of the character itself: radical in full form + kRSKangXi residual strokes
  traditional  the count of a traditional form of the character (a simplified character counts as its
               traditional form): Unihan's variants, and OpenCC's simplified-traditional tables
  variant      the count of a variant form that Unihan names (semantic, z-, specialized or
               compatibility variant), of the character or of its traditional form

What is in none of the three stays "unconfirmed" and needs a printed dictionary. "variant" says what
the number counts, not that this is the form that should be counted.

Usage:  python3 tools/gen_chars_strokes_review.py [--cache DIR]
Standard library only; the network fills an empty cache (pinned below, verified by hash).
Run after `node tools/gen_chars.mjs`, then run that again: it reads the file this writes.
The two sources are only read here: nothing of them is shipped, only the counts derived from them.
"""

import argparse
import base64
import hashlib
import json
import re
import sqlite3
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# cjk-unihan 0.0.3 (MIT): an SQLite copy of an old Unihan release, with kRSKangXi.
NPM_URL = "https://registry.npmjs.org/cjk-unihan/-/cjk-unihan-0.0.3.tgz"
NPM_INTEGRITY = (
    "sha512-DZIlhKGqqjTFDgfIeurTrf2iAdSahm7RtWwXLyMI4nuzWyYE8llz3yXHEC0beISaqiR1IEyIE9Ycc1PppQ9O/Q=="
)
# OpenCC (Apache-2.0), tag ver.1.4.2.
OPENCC_COMMIT = "025f371dc76b598d77384fbdab90c937471844d8"
OPENCC_FILES = {
    "STCharacters.txt": "a0ca1601c70648cf48b33c3c6210ccbecc5c7eead4b4c3daf76587ba2c03582b",
    "TSCharacters.txt": "737c21c66f55a419dd6956cb3089476cdefc5a36877452631617696df1e5d925",
}
OPENCC_URL = "https://raw.githubusercontent.com/BYVoid/OpenCC/%s/data/dictionary/%s"

# The Kangxi dictionary orders its 214 radicals by strokes: (first radical number, strokes).
RADICAL_GROUPS = [
    (1, 1),
    (7, 2),
    (30, 3),
    (61, 4),
    (95, 5),
    (118, 6),
    (147, 7),
    (167, 8),
    (176, 9),
    (187, 10),
    (195, 11),
    (201, 12),
    (205, 13),
    (209, 14),
    (211, 15),
    (212, 16),
    (214, 17),
]
VARIANT_FIELDS = [
    "kSemanticVariant",
    "kZVariant",
    "kSpecializedSemanticVariant",
    "kCompatibilityVariant",
]


def radical_strokes(radical):
    return [s for first, s in RADICAL_GROUPS if first <= radical][-1]


def fetch(url, dest, check):
    if not dest.exists():
        print("downloading", url, file=sys.stderr)
        with urllib.request.urlopen(url, timeout=60) as response:
            dest.write_bytes(response.read())
    if not check(dest.read_bytes()):
        dest.unlink()
        sys.exit("hash mismatch: %s (removed from the cache)" % url)


def prepare(cache):
    cache.mkdir(parents=True, exist_ok=True)
    tgz = cache / "cjk-unihan-0.0.3.tgz"

    def npm_ok(data):
        got = "sha512-" + base64.b64encode(hashlib.sha512(data).digest()).decode()
        return got == NPM_INTEGRITY

    fetch(NPM_URL, tgz, npm_ok)
    db = cache / "unihan.db"
    if not db.exists():
        with tarfile.open(tgz) as tar:
            member = tar.getmember("package/data/unihan.db")
            db.write_bytes(tar.extractfile(member).read())
    tables = {}
    for name, sha in OPENCC_FILES.items():
        path = cache / name
        fetch(
            OPENCC_URL % (OPENCC_COMMIT, name),
            path,
            lambda data, sha=sha: hashlib.sha256(data).hexdigest() == sha,
        )
        mapping = {}
        for line in path.read_text(encoding="utf8").splitlines():
            parts = line.split("\t")
            if len(parts) == 2:
                mapping[parts[0]] = parts[1].split()
        tables[name] = mapping
    return db, tables["STCharacters.txt"], tables["TSCharacters.txt"]


def code_points(text):
    return [chr(int(m, 16)) for m in re.findall(r"U\+([0-9A-Fa-f]{4,6})", text)]


class Unihan:
    def __init__(self, db_path, st, ts):
        columns = ["kRSKangXi", "kTraditionalVariant", "kSimplifiedVariant", *VARIANT_FIELDS]
        con = sqlite3.connect(db_path)
        query = "select character, %s from unihan" % ", ".join(columns)
        self.info = {
            row[0]: dict(zip(columns, [value or "" for value in row[1:]]))
            for row in con.execute(query)
        }
        con.close()
        self.st = st
        self.reverse = {}
        for ch, fields in self.info.items():
            for simple in code_points(fields["kSimplifiedVariant"]):
                self.reverse.setdefault(simple, set()).add(ch)
        for trad, simples in ts.items():
            for simple in simples:
                self.reverse.setdefault(simple, set()).add(trad)

    def kangxi(self, ch):
        """The Kangxi counts of a character: radical in full form + the dictionary's residual strokes."""
        fields = self.info.get(ch)
        if not fields or not fields["kRSKangXi"]:
            return []
        counts = []
        for part in fields["kRSKangXi"].split():
            radical, residual = part.split(".")
            counts.append(radical_strokes(int(radical.rstrip("'"))) + int(residual))
        return counts

    def traditional(self, ch):
        forms = set(code_points(self.info.get(ch, {}).get("kTraditionalVariant", "")))
        forms |= set(self.st.get(ch, []))
        forms |= self.reverse.get(ch, set())
        forms.discard(ch)
        return sorted(forms)

    def variants(self, ch):
        found = {}
        for field in VARIANT_FIELDS:
            for form in code_points(self.info.get(ch, {}).get(field, "")):
                if form != ch:
                    found.setdefault(form, []).append(field[1:])
        return found


def classify(unihan, ch, count):
    """('dictionary', n), ('traditional', form, n), ('variant', form, n) or None."""
    if count in unihan.kangxi(ch):
        return ("dictionary", count)
    forms = unihan.traditional(ch)
    for form in forms:
        if count in unihan.kangxi(form):
            return ("traditional", form, count)
    for base in [ch, *forms]:
        for form in sorted(unihan.variants(base)):
            if count in unihan.kangxi(form):
                return ("variant", form, count)
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    default_cache = Path(tempfile.gettempdir()) / "auspex-chars-review"
    parser.add_argument("--cache", type=Path, default=default_cache)
    args = parser.parse_args()

    chars_path = ROOT / "data" / "chars.json"
    review_path = ROOT / "data" / "chars-strokes-review.json"
    doc = json.loads(chars_path.read_text(encoding="utf8"))
    count_of = dict(zip(doc["c"], doc["k"]))
    candidates = set(doc["meta"]["strokesUnconfirmed"])
    if review_path.exists():
        old = json.loads(review_path.read_text(encoding="utf8"))
        for kind in ("dictionary", "traditional", "variant"):
            candidates |= set(old[kind])

    db, st, ts = prepare(args.cache)
    unihan = Unihan(db, st, ts)
    review = {"dictionary": {}, "traditional": {}, "variant": {}}
    for ch in sorted(candidates):
        verdict = classify(unihan, ch, count_of[ch])
        if verdict is None:
            continue
        if verdict[0] == "dictionary":
            review["dictionary"][ch] = verdict[1]
        else:
            review[verdict[0]][ch] = [verdict[1], verdict[2]]

    meta = {
        "generator": "tools/gen_chars_strokes_review.py",
        "reviewed": False,
        "note": (
            "Characters whose Kangxi count the Unihan-derived check of tools/gen_chars.mjs does not "
            "confirm, looked up in the Kangxi dictionary's own radical and residual strokes "
            "(kRSKangXi). dictionary: the count of the character itself. traditional: the count of "
            "the listed traditional form. variant: the count of the listed variant form (it says "
            "what the number counts, not that this is the form to count). Each value is the table's "
            "count, which the generator checks. Characters in none of the three stay unconfirmed."
        ),
        "sources": [
            {
                "name": "cjk-unihan",
                "version": "0.0.3",
                "license": "MIT (the data is Unihan: Unicode License)",
                "integrity": NPM_INTEGRITY,
                "field": "kRSKangXi, kTraditionalVariant, kSimplifiedVariant, k*Variant",
            },
            {
                "name": "OpenCC",
                "tag": "ver.1.4.2",
                "commit": OPENCC_COMMIT,
                "license": "Apache-2.0",
                "files": OPENCC_FILES,
            },
        ],
    }
    out = {"meta": meta, **review}
    review_path.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    biome = ROOT / "node_modules" / ".bin" / "biome"
    if biome.exists():
        subprocess.run([str(biome), "format", "--write", str(review_path)], check=True)
    total = sum(len(review[kind]) for kind in review)
    print(
        "wrote %s: %d of %d reviewed (dictionary %d, traditional %d, variant %d)"
        % (
            review_path.relative_to(ROOT),
            total,
            len(candidates),
            len(review["dictionary"]),
            len(review["traditional"]),
            len(review["variant"]),
        )
    )


if __name__ == "__main__":
    main()
