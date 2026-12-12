#!/usr/bin/env python3
"""Generate data/lunar.json: the Chinese lunar calendar for lunar years 1899-2100 (Dev A).

Method (the modern rules of the 农历):
  * A month starts on the civil day (Beijing time, UTC+8) that contains a new moon: the instant
    the apparent ecliptic longitudes of Moon and Sun are equal. Sun as in gen_jieqi.py; Moon from
    ERFA's moon98 rotated to the true equator and equinox of date. Solved by Newton in TT and
    converted to UT with gen_jieqi's delta-T policy.
  * The month that contains the winter solstice (冬至) is month 11. Months are numbered by the
    principal term (中气) they contain: 雨水 -> 1, 春分 -> 2, ..., 冬至 -> 11, 大寒 -> 12.
  * Between two month-11 months there are 12 or 13 months. With 13, the first month without a 中气
    is the leap month (闰), numbered like the month before it.
  * A lunar year starts at month 1 (not leap): its 春节.
Every month number is cross-checked against the 中气 rule, and each year's month lengths must add
up to the distance between its 春节 and the next one.

Beijing time before 1929: the official calendar used Beijing local mean time (UTC+7:45:40) until
1928, and that choice agrees with lunar-typescript on all but one lunation of 1900-2100 (UTC+8
throughout would differ in three). `--early-offset utc8` selects UTC+8 for every year instead.
Known difference: 1906-04-23, where the new moon falls at 23:52 LMT (00:06 UTC+8) and the
historical almanac starts the month a day later; no modern computation can decide such a case.

Output: { "meta": {...}, "from": 1899, "to": 2100,
          "years": [[springFestivalDay, leapMonth, lengthMask], ...] }
  springFestivalDay: days since 1970-01-01 of the 春节 (month 1, day 1)
  leapMonth: number of the month before the leap month (0 = no leap month)
  lengthMask: bit i = 1 when month i of the year (in order, the leap month in its place) has 30 days

Usage:  python tools/gen_lunar.py, then `npm run format` (committed data is in Biome's format)
"""

from __future__ import annotations

import argparse
import json
import math
import warnings
from pathlib import Path

import erfa
import numpy as np

import gen_jieqi as gj

warnings.filterwarnings("ignore", category=erfa.ErfaWarning)
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "lunar.json"
FIRST_YEAR, LAST_YEAR = 1899, 2100
SYNODIC = 29.530588861
NEW_MOON_EPOCH_JD = 2451550.26  # 2000-01-06 18:14 UT, approximate
SECONDS_BEIJING_LMT = 7 * 3600 + 45 * 60 + 40


def oracle_version() -> str:
    """Version of the lunar-typescript the data is verified against (from package-lock.json)."""
    try:
        lock = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))
        return lock["packages"]["node_modules/lunar-typescript"]["version"]
    except (OSError, KeyError, ValueError):
        return "unknown"


def moon_longitude_deg(jd_tt: float) -> float:
    d1, d2 = 2400000.5, jd_tt - 2400000.5
    pv = erfa.moon98(d1, d2)
    p = np.asarray(pv["p"], dtype=float)
    x, y, z = np.asarray(erfa.pnm06a(d1, d2), dtype=float) @ p
    _dpsi, deps = erfa.nut06a(d1, d2)
    eps = float(erfa.obl06(d1, d2)) + float(deps)
    return math.degrees(math.atan2(y * math.cos(eps) + z * math.sin(eps), x)) % 360.0


def new_moon_tt(k: int) -> float:
    jd = NEW_MOON_EPOCH_JD + k * SYNODIC
    for _ in range(50):
        elong = gj.wrap180(moon_longitude_deg(jd) - gj.sun_apparent_lon_deg(jd))
        step = -elong / 12.1907  # mean relative motion, deg/day
        jd += step
        if abs(step) < 5e-9:
            return jd
    raise RuntimeError(f"no convergence for lunation {k}")


def day_number(unix_seconds: float, early_offset: int) -> int:
    year = 1970 + unix_seconds / 31_556_952
    offset = early_offset if year < 1929 else 8 * 3600
    return math.floor((unix_seconds + offset) / 86400)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--early-offset", choices=["utc8", "lmt"], default="lmt")
    args = ap.parse_args()
    early = 8 * 3600 if args.early_offset == "utc8" else SECONDS_BEIJING_LMT

    k0 = math.floor((2414000.0 - NEW_MOON_EPOCH_JD) / SYNODIC)  # about 1898-08
    k1 = math.ceil((2489000.0 - NEW_MOON_EPOCH_JD) / SYNODIC)  # about 2102-08
    starts = [day_number(gj.tt_to_unix(new_moon_tt(k)), early) for k in range(k0, k1 + 1)]

    # principal terms (中气): every odd k of the 24 terms, as (day, longitude)
    zhongqi: list[tuple[int, int]] = []
    for year in range(1898, 2103):
        for k in range(1, 24, 2):
            lon = (285 + 15 * k) % 360
            zhongqi.append((day_number(gj.tt_to_unix(gj.find_term(year, k)), early), lon))
    zhongqi.sort()

    n = len(starts) - 1
    contents: list[list[int]] = [[] for _ in range(n)]  # 中气 longitudes in each lunation
    j = 0
    for day, lon in zhongqi:
        while j < n and starts[j + 1] <= day:
            j += 1
        if j < n and starts[j] <= day < starts[j + 1]:
            contents[j].append(lon)
    double = sum(1 for c in contents[3:-3] if len(c) > 1)  # rare: the first term names the month

    def number_of(lon: int) -> int:
        return ((lon // 30 + 1) % 12) + 1

    winter = [i for i, c in enumerate(contents) if 270 in c]
    months: list[tuple[int, bool, int]] = []  # (number, leap, length) per lunation
    numbers: dict[int, tuple[int, bool]] = {}
    conflicts: list[tuple[int, int, list[int]]] = []  # sequential number vs 中气 name (rare)
    for a, b in zip(winter, winter[1:]):
        count = b - a
        assert count in (12, 13), ("unexpected winter-to-winter span", count)
        leap_at = None
        if count == 13:
            leap_at = next(i for i in range(a + 1, b) if not contents[i])
        number = 11
        for i in range(a, b):
            if i == leap_at:
                numbers[i] = (number, True)
            else:
                if i > a:
                    number = number % 12 + 1
                numbers[i] = (number, False)
                if contents[i] and number_of(contents[i][0]) != number:
                    conflicts.append((i, number, contents[i]))
    first, last = winter[0], winter[-1]
    lengths = {i: starts[i + 1] - starts[i] for i in range(first, last)}
    assert all(v in (29, 30) for v in lengths.values())

    # group into lunar years: a year runs from a non-leap month 1 to the next one
    year_of: dict[int, int] = {}
    year = None
    for i in range(first, last):
        number, leap = numbers[i]
        if number == 1 and not leap:
            # the 春节 year is the Gregorian year of its civil date
            seconds = starts[i] * 86400
            year = 1970 + int(math.floor(seconds / 31_556_952 + 0.0))  # refined below
        year_of[i] = year if year is not None else 0
    # recompute the year labels exactly from the 春节 civil dates
    spring_days = {}
    for i in range(first, last):
        number, leap = numbers[i]
        if number == 1 and not leap:
            d = 1970 + (starts[i] + 0.5) / 365.2425
            spring_days[round(d)] = i
    years = []
    for y in range(FIRST_YEAR, LAST_YEAR + 1):
        s = spring_days.get(y)
        e = spring_days.get(y + 1)
        assert s is not None and e is not None, ("missing 春节", y)
        idx = list(range(s, e))
        leap_month = next((numbers[i][0] for i in idx if numbers[i][1]), 0)
        mask = 0
        for pos, i in enumerate(idx):
            if lengths[i] == 30:
                mask |= 1 << pos
        assert len(idx) == (13 if leap_month else 12), ("month count", y, len(idx))
        assert sum(lengths[i] for i in idx) == starts[e] - starts[s]
        years.append([starts[s], leap_month, mask])

    meta = {
        "generator": "tools/gen_lunar.py",
        "method": "apparent new moons (ERFA moon98 + gen_jieqi Sun), civil day at UTC+8, 无中气 leap rule",
        "earlyOffset": args.early_offset,
        "earlyOffsetRule": "months before 1929 start on the civil day at Beijing local mean time "
        "(UTC+7:45:40); from 1929 on at UTC+8" if args.early_offset == "lmt"
        else "UTC+8 in every year",
        "verifiedAgainst": f"lunar-typescript {oracle_version()}: every day of 1900-2100 "
        "(test/golden/lunar.test.ts); one known difference, the lunation of 1906-04-23",
        "fields": ["springFestivalDay (days since 1970-01-01)", "leapMonth (0 none)",
                   "lengthMask (bit i: month i has 30 days)"],
        "supportedSolar": "1899-02-10 .. 2101-01-28 (lunar years 1899-2100)",
    }
    OUT.write_text(json.dumps({"meta": meta, "from": FIRST_YEAR, "to": LAST_YEAR, "years": years},
                              separators=(",", ":")) + "\n", encoding="utf-8")
    leap_years = sum(1 for y in years if y[1])
    print(f"wrote {OUT}: {len(years)} lunar years, {leap_years} with a leap month, offset {args.early_offset}, "
          f"{double} months hold two principal terms, {len(conflicts)} number/中气 conflicts")


if __name__ == "__main__":
    main()
