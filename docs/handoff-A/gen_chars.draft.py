# DRAFT by Dev A, a second and independent derivation of the character data (not part of the build; B owns
# tools/gen_chars*). It ran against the pinned sources below and passed the anchor table in
# docs/handoff-A/chars-data-sources.md. It NEVER writes into the repository: the output is `chars-draft.json`
# in the current directory (or --out) and the downloaded sources go to $TMPDIR (or --cache). Its schema is not
# the schema of data/chars.json; compare with docs/handoff-A/compare_chars.py.
#!/usr/bin/env python3
"""Generate data/chars.json: Kangxi stroke counts, tones and elements for naming.

Sources (pinned; see SOURCES): the Unihan snapshot shipped as unicode_unihan v0.3.0 (Unicode 15.0;
the kRSKangXi field was later withdrawn upstream, so this frozen snapshot is the source), and
mozillazg/pinyin-data (MIT) for the 8105 characters of the 通用规范汉字表 and their readings.

Strokes   Kangxi total = Kangxi radical's strokes + residual strokes (kRSKangXi). A simplified
          character takes the strokes of its traditional form (kTraditionalVariant) when it has
          one; disagreements are flagged. Radical strokes come from kTotalStrokes of the radical
          character (U+2F00..U+2FD5 normalised to the unified ideograph).
Tones     default reading from kMandarin_8105.txt; other readings of polyphones from pinyin.txt.
Element   curated radical table, else the 五音 rule (pinyin initial), else manual overrides.

Usage:  python3 docs/handoff-A/gen_chars.draft.py --fetch     (downloads the pinned sources to the cache)
        python3 docs/handoff-A/gen_chars.draft.py             (uses the cache; writes ./chars-draft.json)
        options: --out FILE, --cache DIR, --overrides FILE (manual element overrides, optional)
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
CACHE = Path(os.environ.get("TMPDIR", "/tmp")) / "auspex-chars-draft"  # outside the repository
OUT = Path("chars-draft.json")  # in the current directory, never data/chars.json
UNIHAN = "https://raw.githubusercontent.com/elixir-unicode/unicode_unihan/5ec9580d56f1b2f9e08deb917e6228866818d418/priv/unihan/"
PINYIN = "https://raw.githubusercontent.com/mozillazg/pinyin-data/056e333e26926c3f532519264ec32a6c71aafed2/"
SOURCES = {
    "Unihan_RadicalStrokeCounts.txt": UNIHAN,
    "Unihan_IRGSources.txt": UNIHAN,
    "Unihan_Variants.txt": UNIHAN,
    "kMandarin_8105.txt": PINYIN,
    "pinyin.txt": PINYIN,
}
# Known Kangxi radical stroke counts, checked against the derived table.
RADICAL_ANCHORS = {1: 1, 9: 2, 18: 2, 32: 3, 38: 3, 61: 4, 64: 4, 75: 4, 85: 4, 86: 4, 96: 5,
                   120: 6, 140: 6, 149: 7, 162: 7, 163: 7, 167: 8, 170: 8, 181: 9, 195: 11, 214: 17}
TONE_MARKS = {"āēīōūǖ": 1, "áéíóúǘḿ": 2, "ǎěǐǒǔǚň": 3, "àèìòùǜǹ": 4}
INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x",
            "r", "z", "c", "s", "y", "w"]
# 五音: 木 g k h | 火 d t n l | 土 y w and vowel-initial | 金 j q x zh ch sh r z c s | 水 b p m f
WUYIN = {**dict.fromkeys(["g", "k", "h"], 0), **dict.fromkeys(["d", "t", "n", "l"], 1),
         **dict.fromkeys(["y", "w", ""], 2),
         **dict.fromkeys(["j", "q", "x", "zh", "ch", "sh", "r", "z", "c", "s"], 3),
         **dict.fromkeys(["b", "p", "m", "f"], 4)}
SRC_RADICAL, SRC_WUYIN, SRC_MANUAL = 0, 1, 2
FLAG_AMBIGUOUS, FLAG_MODERN = 1, 2


def fetch() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    for name, base in SOURCES.items():
        subprocess.run(["curl", "-fsSL", "-o", str(CACHE / name), base + name], check=True)


def read_fields(path: Path, field: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("U+"):
            code, f, value = line.split("\t", 2)
            if f == field:
                out[chr(int(code[2:], 16))] = value
    return out


def tone_and_initial(reading: str) -> tuple[int, str]:
    tone = 5
    plain = []
    for ch in reading:
        for marks, t in TONE_MARKS.items():
            if ch in marks:
                tone = t
        plain.append(unicodedata.normalize("NFD", ch)[0] if ch not in "ü" else "u")
    syllable = "".join(plain)
    initial = next((i for i in INITIALS if syllable.startswith(i)), "")
    return tone, initial


def parse_8105(path: Path) -> dict[str, str]:
    out = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"U\+([0-9A-F]+):\s*(\S+)", line)
        if m:
            out[chr(int(m.group(1), 16))] = m.group(2).split(",")[0]
    return out


def parse_all_readings(path: Path) -> dict[str, list[str]]:
    out = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"U\+([0-9A-F]+):\s*([^#\s]+)", line)
        if m:
            out[chr(int(m.group(1), 16))] = m.group(2).split(",")
    return out


def main() -> None:
    global CACHE, OUT
    ap = argparse.ArgumentParser()
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--cache", type=Path, default=CACHE)
    ap.add_argument("--overrides", type=Path, default=None, help="JSON {overrides: {char: element}}")
    args = ap.parse_args()
    CACHE, OUT = args.cache, args.out
    if args.fetch:
        fetch()
    rs = read_fields(CACHE / "Unihan_RadicalStrokeCounts.txt", "kRSKangXi")
    total = read_fields(CACHE / "Unihan_IRGSources.txt", "kTotalStrokes")
    trad = read_fields(CACHE / "Unihan_Variants.txt", "kTraditionalVariant")

    radical_strokes = {}
    for n in range(1, 215):
        ideograph = unicodedata.normalize("NFKC", chr(0x2F00 + n - 1))
        radical_strokes[n] = int(total[ideograph].split()[0])
    for n, expected in RADICAL_ANCHORS.items():
        assert radical_strokes[n] == expected, (n, radical_strokes[n], expected)

    def kangxi(c: str) -> tuple[int, int] | None:
        v = rs.get(c)
        if not v:
            return None
        radical, residual = v.split()[0].rstrip("'").split(".")
        return int(radical), radical_strokes[int(radical)] + int(residual)

    # Candidate order matters (台 -> 臺 檯 颱): OpenCC's STCharacters lists the usual form first.
    import glob, os
    import opencc
    st_path = glob.glob(os.path.dirname(opencc.__file__) + "/dictionary/STCharacters.txt")[0]
    st_map = {}
    for line in open(st_path, encoding="utf-8"):
        key, _, rest = line.rstrip("\n").partition("\t")
        st_map[key] = rest.split()

    def traditional_forms(c: str) -> list[str]:
        if c in st_map:
            return [t for t in st_map[c] if t != c]
        out = []
        for token in trad.get(c, "").split():
            code = token.split("<")[0]
            if code.startswith("U+"):
                t = chr(int(code[2:], 16))
                if t != c:
                    out.append(t)
        return out

    default = parse_8105(CACHE / "kMandarin_8105.txt")
    readings = parse_all_readings(CACHE / "pinyin.txt")
    radical_element = {int(k): v for k, v in
                       json.loads((HERE / "radical_elements.draft.json").read_text())["elements"].items()}
    overrides = json.loads(args.overrides.read_text())["overrides"] if args.overrides else {}

    # character -> (strokes, radical, flags, source reading character)
    chars: dict[str, list] = {}
    stats = {"ambiguous": 0, "modern": 0, "skipped": 0}

    def add(c: str, reading_from: str) -> None:
        if c in chars:
            return
        flags = 0
        own = kangxi(c)
        forms = [kangxi(t) for t in traditional_forms(c)]
        forms = [f for f in forms if f]
        # A simplified character that is also a traditional character (周, 于, 后, 万, 干, 里, 台:
        # OpenCC lists itself among its candidates) keeps its own strokes: surnames like 周 and 于
        # are written that way. Everything else takes the first traditional candidate.
        also_traditional = c in st_map and c in st_map[c]
        chosen = own if (also_traditional and own) else (forms[0] if forms else own)
        if forms and (any(f[1] != forms[0][1] for f in forms) or (own and own[1] != forms[0][1])):
            flags |= FLAG_AMBIGUOUS
        if chosen is None:
            if c in total:
                chosen = (0, int(total[c].split()[0]))
                flags |= FLAG_MODERN
            else:
                stats["skipped"] += 1
                return
        radical, strokes = chosen
        main_reading = default.get(reading_from) or (readings.get(reading_from) or [""])[0]
        tone, initial = tone_and_initial(main_reading)
        tones = [tone]
        for r in readings.get(reading_from, []):
            t, _ = tone_and_initial(r)
            if t not in tones:
                tones.append(t)
        if c in overrides:
            element, source = int(overrides[c]), SRC_MANUAL
        elif radical in radical_element:
            element, source = radical_element[radical], SRC_RADICAL
        else:
            element, source = WUYIN[initial], SRC_WUYIN
        chars[c] = [strokes, "".join(map(str, tones)), element, source, flags]
        stats["ambiguous"] += flags & FLAG_AMBIGUOUS and 1
        stats["modern"] += flags & FLAG_MODERN and 1

    for c in default:
        add(c, c)
    for c in list(default):  # traditional forms of the standard characters
        for t in traditional_forms(c):
            add(t, c)

    meta = {
        "generator": "docs/handoff-A/gen_chars.draft.py",
        "sources": {
            "opencc": "opencc-python-reimplemented STCharacters.txt (Apache-2.0): order of traditional candidates",
            "unihan": "elixir-unicode/unicode_unihan@5ec9580 (Unicode 15.0 data; kRSKangXi, kTotalStrokes, kTraditionalVariant)",
            "pinyin": "mozillazg/pinyin-data@056e333 (MIT): kMandarin_8105.txt, pinyin.txt",
            "radicalElements": "radical_elements.draft.json (hand-curated, unreviewed)",
        },
        "fields": ["strokes", "tones (default reading first; 5 = neutral)", "element 0-4",
                   "source 0 radical, 1 wuyin, 2 manual", "flags 1 ambiguous strokes, 2 modern strokes"],
        "wuyin": "木 g k h; 火 d t n l; 土 y w and vowel-initial; 金 j q x zh ch sh r z c s; 水 b p m f",
        "stats": {"characters": len(chars), **stats},
    }
    OUT.write_text(json.dumps({"meta": meta, "chars": chars}, ensure_ascii=False, separators=(",", ":")) + "\n",
                   encoding="utf-8")
    print(f"wrote {OUT}: {len(chars)} characters, stats {stats}, {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
