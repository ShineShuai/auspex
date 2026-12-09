#!/usr/bin/env python3
"""Generate data/cities.json for the place search (Dev A).

Source: GeoNames (CC BY 4.0) as bundled by the `geonamescache` package (cities of 15,000+ people).
Selection: every city of CN, HK, MO and TW (births are mostly there) plus every other city of
100,000+ people. Chinese names: up to two pure-Han alternate names (see zh_names).

China rule: every CN row gets tz 'Asia/Shanghai'. GeoNames says 'Asia/Urumqi' (UTC+6) for Xinjiang,
but birth records use Beijing time (UTC+8); the engine takes solar time from the true longitude.

Output (deterministic, no timestamps):
  { "meta": {...}, "tz": [IANA zone, ...],
    "rows": [[geonameid, name, zh ("a|b" or ""), country, lat, lon, tzIndex], ...] }
Rows are sorted by population (descending), then id, so a search that keeps file order ranks big
cities first.

Usage:  python tools/gen_cities.py       (needs `pip install geonamescache`), then `npm run format`
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import geonamescache

OUT = Path(__file__).resolve().parent.parent / "data" / "cities.json"
ALWAYS = {"CN", "HK", "MO", "TW"}
MIN_POPULATION = 100_000
HAN = re.compile(r"^[\u4e00-\u9fff]{2,8}$")


def zh_names(city: dict) -> list[str]:
    """Up to two Chinese names. A name X whose X+'市' also exists is the city's proper name (深圳 and
    深圳市, not the old district names 宝安, 新安 that GeoNames also lists); other cities get the
    shortest names (法兰克福, 法蘭克福)."""
    names = {a for a in city["alternatenames"] if HAN.match(a)}
    proper = sorted((n for n in names if n + "市" in names), key=lambda s: (len(s), s))
    return (proper or sorted(names, key=lambda s: (len(s), s)))[:2]


def main() -> None:
    cities = geonamescache.GeonamesCache().get_cities().values()
    chosen = [c for c in cities if c["countrycode"] in ALWAYS or c["population"] >= MIN_POPULATION]
    chosen.sort(key=lambda c: (-c["population"], c["geonameid"]))
    zones: list[str] = []
    rows = []
    for c in chosen:
        tz = "Asia/Shanghai" if c["countrycode"] == "CN" else c["timezone"]
        if tz not in zones:
            zones.append(tz)
        rows.append([c["geonameid"], c["name"], "|".join(zh_names(c)), c["countrycode"],
                     round(c["latitude"], 2), round(c["longitude"], 2), zones.index(tz)])
    meta = {
        "generator": "tools/gen_cities.py",
        "source": f"GeoNames via geonamescache {geonamescache.__version__} (CC BY 4.0, geonames.org)",
        "selection": f"CN, HK, MO, TW: all; other countries: population >= {MIN_POPULATION}",
        "chinaRule": "every CN row has tz Asia/Shanghai (birth records use Beijing time)",
        "fields": ["geonameid", "name", "zh (names joined by |)", "country", "lat", "lon", "tz index"],
    }
    OUT.write_text(json.dumps({"meta": meta, "tz": zones, "rows": rows}, ensure_ascii=False,
                              separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"wrote {OUT}: {len(rows)} cities, {len(zones)} zones, {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
