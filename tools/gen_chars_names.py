#!/usr/bin/env python3
"""Builds data/chars-names.json: characters used in given names, most used first.

Source: the zh_CN given names of @faker-js/faker (MIT), fetched with `npm pack` at a pinned
version. Output is deterministic; only the standard library and npm are used.
"""

import collections
import json
import pathlib
import re
import subprocess
import tarfile
import tempfile

PACKAGE = "@faker-js/faker"
VERSION = "10.6.0"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "chars-names.json"


def locale_source(folder: str) -> str:
    subprocess.run(
        ["npm", "pack", f"{PACKAGE}@{VERSION}", "--silent"],
        cwd=folder,
        check=True,
        capture_output=True,
    )
    [archive] = pathlib.Path(folder).glob("*.tgz")
    with tarfile.open(archive) as tar:
        [member] = [m for m in tar if re.fullmatch(r"package/dist/zh_CN-[\w-]+\.js", m.name)]
        return tar.extractfile(member).read().decode("utf-8")


def main() -> None:
    with tempfile.TemporaryDirectory() as folder:
        source = locale_source(folder)
    # first_name:{generic:`a.b`,female:`c.d`,male:`e.f`}
    block = re.search(r"first_name:\{(.*?)\}", source, re.S)
    lists = re.findall(r"\w+:`([^`]*)`", block[1]) if block else []
    names = {name for text in lists for name in text.split(".")}
    if len(names) < 200:
        raise SystemExit(f"only {len(names)} names found: has the package layout changed?")
    count = collections.Counter(c for name in names for c in set(name))
    ordered = sorted(count, key=lambda c: (-count[c], c))
    doc = {
        "meta": {
            "generator": "tools/gen_chars_names.py",
            "source": {"name": PACKAGE, "version": VERSION, "license": "MIT"},
            "names": len(names),
        },
        "c": "".join(ordered),
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{OUT.name}: {len(ordered)} characters from {len(names)} names")


if __name__ == "__main__":
    main()
