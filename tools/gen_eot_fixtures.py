#!/usr/bin/env python3
"""Write test/golden/eot.json: equation-of-time reference values for the TS solar tests.

Independent of the TS series: E = L0 - 0.0057183 - RA_apparent + dpsi*cos(eps) (Meeus eq. 28.1),
with the apparent right ascension from the ERFA pipeline in gen_jieqi.py. Minutes, true - mean.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import erfa
from gen_jieqi import sun_true_of_date, wrap180

OUT = Path(__file__).resolve().parent.parent / "test" / "golden" / "eot.json"
# 12:00 UTC on the 1st and 15th of each month of 2024, plus a few other years.
POINTS = [(2024, m, d) for m in range(1, 13) for d in (1, 15)]
POINTS += [(1950, 2, 11), (1950, 11, 3), (1990, 6, 15), (2000, 11, 3), (2050, 2, 11), (2090, 11, 3)]


def eot_minutes(y: int, m: int, d: int) -> float:
    jd_utc = sum(erfa.cal2jd(y, m, d)) + 0.5  # 12:00 UT; UT vs TT differs by ~1 min (negligible here)
    x, yy, _z, eps, dpsi = sun_true_of_date(jd_utc)
    ra = math.degrees(math.atan2(yy, x))
    t = (jd_utc - 2451545.0) / 36525.0
    l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t
    e = wrap180(l0 - 0.0057183 - ra + math.degrees(dpsi) * math.cos(eps))
    return e * 4.0


def main() -> None:
    rows = []
    for y, m, d in POINTS:
        import datetime as dt

        ms = int(dt.datetime(y, m, d, 12, tzinfo=dt.timezone.utc).timestamp() * 1000)
        rows.append({"utcMs": ms, "minutes": round(eot_minutes(y, m, d), 3)})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rows, indent=1) + "\n")
    print(f"wrote {OUT} ({len(rows)} points)")
    for r in rows[:3] + rows[22:24]:
        print(r)


if __name__ == "__main__":
    main()
