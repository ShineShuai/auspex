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

  book         the count of the character itself or of a traditional form, decided by the book's own order:
               the Kangxi dictionary lists the characters of a radical by their strokes beyond the radical,
               so the entries before and after a character (whose count the table and kRSKangXi agree on)
               bracket its count; the character is "book" when both sides give the same count and it is the
               table's. This is independent of Unihan: the digitised text of the dictionary gives each entry
               its page and position.

  zdic         the count that zdic.net prints for the character or a traditional form (`康熙筆画`),
               read by tools/gen_chars_zdic_kangxi.py into data/chars-strokes-zdic.json.

What is in none of the five stays "unconfirmed" and needs a printed dictionary. "variant" says what the
number counts, not that this is the form that should be counted. The tool also prints proposals: counts that
the book's order and kRSKangXi both give for a character that has no other form and that differ from the
table's; they are applied by hand in data/chars-strokes.json.

Usage:  python3 tools/gen_chars_strokes_review.py [--cache DIR]   (the first run downloads 14 MB)
Standard library only; the network fills an empty cache (pinned below, verified by hash).
Run after `node tools/gen_chars.mjs` (it lists `meta.strokesNotCrossChecked`), then run that again: it reads
the file this writes.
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
import unicodedata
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

# The digitised Kangxi dictionary (MIT): one line per entry, with volume, radical, page and position.
BOOK_REPO = "7468696e6b/kangxiDictText"
BOOK_COMMIT = "b6d94ad625a8a332a44a3b4d5133d08e18c95ff4"
BOOK_FILE = "kangxizidian-v3f.txt"
BOOK_SHA256 = "c8758d3cf693315a4ed2d0d2b49b9a77fce1c8fd7562fd5b8b36b07abecae8a7"
BOOK_URL = "https://raw.githubusercontent.com/%s/%s/%s" % (BOOK_REPO, BOOK_COMMIT, BOOK_FILE)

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
    book = cache / BOOK_FILE
    fetch(BOOK_URL, book, lambda data: hashlib.sha256(data).hexdigest() == BOOK_SHA256)
    return db, tables["STCharacters.txt"], tables["TSCharacters.txt"], book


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


ENTRY = re.compile(r"^(\S+)\t\t《康熙字典》〈([^〉]*)〉【([^】]*)】頁(\d+)第(\d+)")


class Book:
    """The digitised dictionary in book order, and the counts that the order alone allows."""

    def __init__(self, path, unihan, count_of, unsure):
        self.unihan = unihan
        self.count_of = count_of
        self.unsure = unsure
        radicals = {
            unicodedata.normalize("NFKC", chr(0x2F00 + n - 1)): n for n in range(1, 215)
        }
        self.entries = []
        for line in path.read_text(encoding="utf8").splitlines():
            m = ENTRY.match(line)
            if not m:
                continue
            ch, volume, section = m.group(1), m.group(2), m.group(3)
            radical = radicals.get(section.replace("字部", "").replace("部", ""))
            if radical is not None:
                self.entries.append((ch, volume, section, radical))
        self.sections = {}
        self.first = {}
        for i, (ch, volume, section, _) in enumerate(self.entries):
            self.sections.setdefault((volume, section), []).append(i)
            self.first.setdefault(ch, i)

    def agreed(self, ch):
        """The table's count of a character it and kRSKangXi agree on (and that is not under review)."""
        if ch in self.unsure:
            return None
        count = self.count_of.get(ch)
        return count if count in self.unihan.kangxi(ch) else None

    def window(self, ch):
        """(low, high, radical strokes) of a character's count from its nearest agreed neighbours, or None."""
        i = self.first.get(ch)
        if i is None:
            return None
        _, volume, section, radical = self.entries[i]
        order = self.sections[(volume, section)]
        at = order.index(i)
        strokes = radical_strokes(radical)
        low = high = None
        for j in range(at - 1, max(-1, at - 25), -1):
            low = self.agreed(self.entries[order[j]][0])
            if low is not None:
                break
        for j in range(at + 1, min(len(order), at + 25)):
            high = self.agreed(self.entries[order[j]][0])
            if high is not None:
                break
        if low is None or high is None or low > high:
            return None
        return low, high, strokes

    def decided(self, ch):
        """The count of a character when the entries on both sides give the same one, else None."""
        w = self.window(ch)
        return w[0] if w and w[0] == w[1] else None


def classify(unihan, book, zdic, ch, count):
    """('dictionary', n), ('traditional', form, n), ('book', form, n), ('zdic', form, n), ('variant', form, n) or None."""
    if count in unihan.kangxi(ch):
        return ("dictionary", count)
    forms = unihan.traditional(ch)
    for form in forms:
        if count in unihan.kangxi(form):
            return ("traditional", form, count)
    for form in [ch, *forms]:
        if book.decided(form) == count:
            return ("book", form, count)
    for form in [ch, *forms]:
        if count in zdic.get(form, []):
            return ("zdic", form, count)
    for base in [ch, *forms]:
        for form in sorted(unihan.variants(base)):
            if count in unihan.kangxi(form):
                return ("variant", form, count)
    return None


def proposal(unihan, book, ch, count):
    """A count that the book's order and kRSKangXi both give and that is not the table's, or None.

    Only for a character that has no other form to count as, whose table count no named variant
    explains (those were classified before), or for a simplified character without an entry of its
    own whose traditional forms all agree on one count.
    """
    forms = unihan.traditional(ch)
    own = unihan.kangxi(ch)
    if not forms:
        n = book.decided(ch)
        if n is not None and own == [n] and n != count:
            return ch, n
        return None
    if book.first.get(ch) is not None:
        return None  # an entry of its own and a traditional form: which one counts is a convention
    agreed = {
        (form, book.decided(form))
        for form in forms
        if book.decided(form) is not None and unihan.kangxi(form) == [book.decided(form)]
    }
    counts = {n for _, n in agreed}
    if len(counts) == 1 and len(agreed) == len([f for f in forms if unihan.kangxi(f)]):
        n = counts.pop()
        if n != count:
            return sorted(agreed)[0]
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
    # What the generator's own check could not confirm: still open, or explained by an earlier run of this tool.
    candidates = set(doc["meta"]["strokesNotCrossChecked"])
    fixes = json.loads((ROOT / "data" / "chars-strokes.json").read_text(encoding="utf8"))["kangxi"]
    zdic_path = ROOT / "data" / "chars-strokes-zdic.json"
    zdic = json.loads(zdic_path.read_text(encoding="utf8"))["totals"] if zdic_path.exists() else {}

    db, st, ts, book_path = prepare(args.cache)
    unihan = Unihan(db, st, ts)
    book = Book(book_path, unihan, count_of, candidates | set(fixes))
    review = {"dictionary": {}, "traditional": {}, "book": {}, "zdic": {}, "variant": {}}
    proposals = []
    for ch in sorted(candidates):
        verdict = classify(unihan, book, zdic, ch, count_of[ch])
        if verdict is None:
            found = proposal(unihan, book, ch, count_of[ch])
            if found:
                proposals.append((ch, count_of[ch], *found))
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
            "confirm, looked up elsewhere. dictionary: the count of the character itself in the "
            "dictionary's own radical and residual strokes (kRSKangXi). traditional: the count of "
            "the listed traditional form. book: the count of the listed form that the order of the "
            "dictionary itself gives (the entries before and after it have that count). zdic: the "
            "count of the listed form that zdic.net prints. variant: the count of the listed variant "
            "form (it says what the number counts, not that this is the form to count). Each value "
            "is the table's count, which the generator checks. Characters in none of the five stay "
            "unconfirmed."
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
                "name": "kangxiDictText",
                "repo": BOOK_REPO,
                "commit": BOOK_COMMIT,
                "license": "MIT (the text is the public-domain dictionary)",
                "sha256": BOOK_SHA256,
                "field": "volume, radical, page and position of each entry: the order of the book",
            },
            {
                "name": "zdic.net",
                "file": "data/chars-strokes-zdic.json",
                "field": "康熙筆画, read by tools/gen_chars_zdic_kangxi.py (run by hand, not pinned)",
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
        "wrote %s: %d of %d reviewed (dictionary %d, traditional %d, book %d, zdic %d, variant %d)"
        % (
            review_path.relative_to(ROOT),
            total,
            len(candidates),
            len(review["dictionary"]),
            len(review["traditional"]),
            len(review["book"]),
            len(review["zdic"]),
            len(review["variant"]),
        )
    )
    for ch, count, form, n in proposals:
        print("proposal: %s %d -> %d (counting %s)" % (ch, count, n, form))


if __name__ == "__main__":
    main()
