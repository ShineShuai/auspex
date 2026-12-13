#!/usr/bin/env python3
"""Compare Dev A's draft character data with Dev B's data/chars.json (B-Q3).

Usage:  python3 docs/handoff-A/gen_chars.draft.py --fetch      # once: sources to $TMPDIR/auspex-chars-draft
        python3 docs/handoff-A/gen_chars.draft.py              # writes ./chars-draft.json
        python3 docs/handoff-A/compare_chars.py chars-draft.json [OUT_DIR] [PINYIN_DATA_DIR]

chars-draft.json  the draft's own output ({meta, chars: {char: [strokes, tones, element, source, flags]}})
OUT_DIR           where the three CSV files go (default: the current directory)
PINYIN_DATA_DIR   a directory with kMandarin_8105.txt and pinyin.txt of mozillazg/pinyin-data (commit
                  056e333e26926c3f532519264ec32a6c71aafed2); default: the draft's cache
Writes chars-compare-strokes.csv, chars-compare-pinyin.csv and chars-polyphones.csv and prints the numbers
quoted in chars-comparison.md. Owner: Dev A.
"""
import csv
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

TONE_MARK = {"\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4}


def tone(syllable: str) -> int:
    t = None
    for ch in unicodedata.normalize("NFD", syllable):
        t = TONE_MARK.get(ch, t)
    return t or 5


def readings(path: Path) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"U\+([0-9A-F]+):\s*([^#]+?)\s*(?:#.*)?$", line)
        if m:
            out[chr(int(m.group(1), 16))] = [s.strip() for s in m.group(2).split(",") if s.strip()]
    return out


def draft_entry(v: list) -> dict:
    """The draft's compact entry as named fields (flags: 1 ambiguous strokes, 2 modern strokes)."""
    strokes, tones, _element, _source, flags = v
    out = {"strokes": strokes, "tones": tones}
    if flags & 1:
        out["strokesAmbiguous"] = True
    if flags & 2:
        out["strokesFromModernForm"] = True
    return out


def main() -> None:
    draft_path = Path(sys.argv[1])
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(".")
    pin_dir = (Path(sys.argv[3]) if len(sys.argv) > 3
               else Path(os.environ.get("TMPDIR", "/tmp")) / "auspex-chars-draft")
    root = Path(__file__).resolve().parents[2]
    b = json.loads((root / "data" / "chars.json").read_text(encoding="utf-8"))
    mine = {ch: draft_entry(v) for ch, v in json.loads(draft_path.read_text(encoding="utf-8"))["chars"].items()}
    primary8105 = readings(pin_dir / "kMandarin_8105.txt")
    allread = readings(pin_dir / "pinyin.txt")
    chars, kangxi, modern, pinyin = b["c"], b["k"], b["m"], b["p"]
    unconfirmed = set(b["meta"]["strokesUnconfirmed"])

    both = [i for i, c in enumerate(chars) if c in mine]
    stroke_rows, pin_rows, poly_rows = [], [], []
    agree = 0
    for i in both:
        c, a = chars[i], mine[chars[i]]
        if kangxi[i] == a["strokes"]:
            agree += 1
        else:
            flag = "ambiguous" if a.get("strokesAmbiguous") else (
                "modern-form" if a.get("strokesFromModernForm") else "clean")
            stroke_rows.append([c, f"U+{ord(c):04X}", kangxi[i], a["strokes"], modern[i], flag,
                                "yes" if c in unconfirmed else "no"])
        mine_tones = a["tones"]
        tb = tone(pinyin[i]) if pinyin[i] else None
        if tb is not None and str(tb) != mine_tones[0]:
            cls = "other reading of the draft" if str(tb) in mine_tones else "not a reading of the draft"
            pin_rows.append([c, f"U+{ord(c):04X}", pinyin[i], "|".join(allread.get(c, [])),
                             primary8105.get(c, [""])[0], cls])
        if len(mine_tones) > 1:
            poly_rows.append([c, f"U+{ord(c):04X}", pinyin[i], primary8105.get(c, [""])[0],
                              "|".join(allread.get(c, []))])
    for name, header, rows in (
        ("chars-compare-strokes.csv",
         ["char", "codepoint", "B_kangxi", "draft_strokes", "B_modern", "draft_flag", "in_B_unconfirmed"],
         stroke_rows),
        ("chars-compare-pinyin.csv",
         ["char", "codepoint", "B_primary", "pinyin_data_all_readings", "kMandarin_8105", "class"], pin_rows),
        ("chars-polyphones.csv",
         ["char", "codepoint", "B_primary", "kMandarin_8105", "pinyin_data_all_readings"], poly_rows),
    ):
        with (out_dir / name).open("w", encoding="utf-8", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(header)
            w.writerows(rows)
    print(f"B characters {len(chars)}, draft {len(mine)}, in both {len(both)}")
    flags: dict[str, int] = {}
    for r in stroke_rows:
        flags[r[5]] = flags.get(r[5], 0) + 1
    print(f"strokes: agree {agree}, differ {len(stroke_rows)} {flags}; "
          f"of the differing, in B's strokesUnconfirmed: {sum(1 for r in stroke_rows if r[6] == 'yes')}")
    clean = [r for r in stroke_rows if r[5] == "clean"]
    print(f"clean differences: {len(clean)}; draft equals B's modern count in "
          f"{sum(1 for r in clean if r[3] == r[4])}; B's Kangxi equals B's modern count in "
          f"{sum(1 for r in clean if r[2] == r[4])}; "
          f"in B's strokesUnconfirmed: {sum(1 for r in clean if r[6] == 'yes')}")
    cls: dict[str, int] = {}
    for r in pin_rows:
        cls[r[5]] = cls.get(r[5], 0) + 1
    print(f"tone of the default reading differs for {len(pin_rows)}: {cls}")
    g1, g2 = set(b["g1"]), set(b["g2"])
    level = lambda ch: "GB2312 level 1" if ch in g1 else ("GB2312 level 2" if ch in g2 else "other")
    for title, rows, col in (("strokes", stroke_rows, 5), ("tone of the default reading", pin_rows, 5)):
        by: dict[tuple[str, str], int] = {}
        for r in rows:
            by[(level(r[0]), r[col])] = by.get((level(r[0]), r[col]), 0) + 1
        print(f"{title} by character set: {dict(sorted(by.items()))}")
    triage = [r for r in clean if r[3] != r[4]]
    print(f"clean stroke differences where the draft is not simply B's modern count (to review): "
          f"{len(triage)}: " + " ".join(f"{r[0]}({r[2]}/{r[3]})" for r in triage))
    print(f"polyphones in the draft (more than one reading), in both: {len(poly_rows)}; "
          f"B's primary differs from kMandarin_8105 for "
          f"{sum(1 for r in poly_rows if r[2] and r[3] and r[2] != r[3])}")


if __name__ == "__main__":
    main()
