#!/usr/bin/env python3
"""Generate data/jieqi.json: instants of the 24 solar terms (节气), 1899-2101.

Method
  * Apparent geocentric ecliptic longitude of the Sun (true equinox of date), from ERFA's
    Earth ephemeris (epv00), stellar aberration (ab), IAU 2006/2000A bias-precession-nutation
    (pnm06a) and the true obliquity (obl06 + nut06a).
  * Each term (a multiple of 15 degrees) is found by Newton iteration in TT.
  * TT is converted to UT/UTC: leap-second UTC from 1972 on (no future leap seconds assumed),
    the Espenak-Meeus delta-T polynomials before 1972.
Output: integer unix seconds. Index t[(year - from) * 24 + k]; k = 0 小寒 (285 deg), 1 大寒,
2 立春 (315), ..., 22 大雪 (255), 23 冬至 (270). Even k are the 12 节 that open BaZi months.

Usage:  python tools/gen_jieqi.py            (writes data/jieqi.json)
"""

from __future__ import annotations

import json
import math
import warnings
from pathlib import Path

import astropy
import erfa
import numpy as np
from astropy.time import Time

# epv00 warns outside 1900-2100; only the margin years 1899/2101 are affected (edge lookups).
warnings.filterwarnings("ignore", category=erfa.ErfaWarning)

FIRST_YEAR, LAST_YEAR = 1899, 2101
C_AU_DAY = 173.1446326846693  # speed of light, AU/day
UNIX_EPOCH_JD = 2440587.5
JD_1972 = 2441317.5  # 1972-01-01 00:00 UTC
JD_2027 = 2461771.5  # 2027-01-01 00:00 UTC (end of the known leap-second era used here)
DT_2026 = 69.184  # TT - UTC after the 2017 leap second, assumed through 2026
MEAN_RATE = 0.98564736  # mean solar motion, deg/day (start value for Newton)
OUT = Path(__file__).resolve().parent.parent / "data" / "jieqi.json"


def wrap180(x: float) -> float:
    return (x + 180.0) % 360.0 - 180.0


def sun_true_of_date(jd_tt: float) -> tuple[float, float, float, float, float]:
    """Apparent Sun, true equator/equinox of date: (x, y, z, true obliquity, nutation in longitude)."""
    d1, d2 = 2400000.5, jd_tt - 2400000.5
    pvh, pvb = erfa.epv00(d1, d2)
    p = -np.asarray(pvh["p"], dtype=float)  # geocentric Sun, AU
    r = float(np.linalg.norm(p))
    v = np.asarray(pvb["v"], dtype=float) / C_AU_DAY  # Earth barycentric velocity / c
    bm1 = math.sqrt(1.0 - float(v @ v))
    p_app = erfa.ab(p / r, v, r, bm1)
    x, y, z = np.asarray(erfa.pnm06a(d1, d2), dtype=float) @ p_app
    dpsi, deps = erfa.nut06a(d1, d2)
    return float(x), float(y), float(z), float(erfa.obl06(d1, d2)) + float(deps), float(dpsi)


def sun_apparent_lon_deg(jd_tt: float) -> float:
    """Apparent ecliptic longitude of the Sun, degrees in [0, 360). TT is used as TDB (<2 ms)."""
    x, y, z, eps, _dpsi = sun_true_of_date(jd_tt)
    return math.degrees(math.atan2(y * math.cos(eps) + z * math.sin(eps), x)) % 360.0


def meeus_apparent_lon_deg(jd: float) -> float:
    """Independent low-precision check (Meeus ch. 25, about 0.01 degree)."""
    t = (jd - 2451545.0) / 36525.0
    l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t
    m = math.radians(357.52911 + 35999.05029 * t - 0.0001537 * t * t)
    c = (
        (1.914602 - 0.004817 * t - 0.000014 * t * t) * math.sin(m)
        + (0.019993 - 0.000101 * t) * math.sin(2 * m)
        + 0.000289 * math.sin(3 * m)
    )
    omega = math.radians(125.04 - 1934.136 * t)
    return (l0 + c - 0.00569 - 0.00478 * math.sin(omega)) % 360.0


def delta_t_before_1972(jd: float) -> float:
    """TT - UT in seconds (Espenak & Meeus polynomials), valid 1899-1972."""
    y = 2000.0 + (jd - 2451545.0) / 365.25
    if y < 1920:
        t = y - 1900
        return -2.79 + 1.494119 * t - 0.0598939 * t**2 + 0.0061966 * t**3 - 0.000197 * t**4
    if y < 1941:
        t = y - 1920
        return 21.20 + 0.84493 * t - 0.076100 * t**2 + 0.0020936 * t**3
    if y < 1961:
        t = y - 1950
        return 29.07 + 0.407 * t - t**2 / 233 + t**3 / 2547
    t = y - 1975
    return 45.45 + 1.067 * t - t**2 / 260 - t**3 / 718


def delta_t_em_future(y: float) -> float:
    """Espenak-Meeus predicted delta-T, 2005-2150 (a prediction, not an observation)."""
    if y < 2050:
        t = y - 2000
        return 62.92 + 0.32217 * t + 0.005589 * t**2
    return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y)


def tt_to_unix(jd_tt: float) -> float:
    if jd_tt >= JD_2027 + DT_2026 / 86400.0:
        y = 2000.0 + (jd_tt - 2451545.0) / 365.25
        dt = DT_2026 + delta_t_em_future(y) - delta_t_em_future(2027.0)
        jd_utc = jd_tt - dt / 86400.0 - UNIX_EPOCH_JD
    elif jd_tt >= JD_1972 + 42.184 / 86400.0:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")  # dubious-year warnings beyond the leap-second table
            utc = Time(jd_tt, format="jd", scale="tt").utc
            jd_utc = float(utc.jd1 - UNIX_EPOCH_JD) + float(utc.jd2)
    else:
        jd_utc = jd_tt - delta_t_before_1972(jd_tt) / 86400.0 - UNIX_EPOCH_JD
    return jd_utc * 86400.0


def find_term(year: int, k: int) -> float:
    """TT Julian date of term k in `year` (UTC calendar year)."""
    target = (285.0 + 15.0 * k) % 360.0
    mjd = erfa.cal2jd(year, 1, 1)[1]
    jd = 2400000.5 + mjd
    jd += ((target - sun_apparent_lon_deg(jd)) % 360.0) / MEAN_RATE
    for _ in range(30):
        step = wrap180(target - sun_apparent_lon_deg(jd)) / MEAN_RATE
        jd += step
        if abs(step) < 5e-9:  # 0.4 ms; below float64 resolution of a Julian date (~2e-10 d)
            return jd
    raise RuntimeError(f"no convergence: {year} k={k}")


def main() -> None:
    values: list[int] = []
    for year in range(FIRST_YEAR, LAST_YEAR + 1):
        for k in range(24):
            jd = find_term(year, k)
            lon_err = abs(wrap180(sun_apparent_lon_deg(jd) - (285.0 + 15.0 * k) % 360.0))
            assert lon_err < 1e-7, (year, k, lon_err)
            values.append(round(tt_to_unix(jd)))
    # Sanity check against an independent low-precision formula (sign / frame bugs).
    worst = 0.0
    for i in range(200):
        jd = 2415385.0 + i * 366.7
        worst = max(worst, abs(wrap180(sun_apparent_lon_deg(jd) - meeus_apparent_lon_deg(jd))))
    assert worst < 0.01, f"ERFA vs Meeus differ by {worst} deg"
    meta = {
        "generator": "tools/gen_jieqi.py",
        "method": "ERFA epv00 + ab + pnm06a + nut06a/obl06; Newton in TT; TT->UT/UTC: leap seconds "
        "1972-2026, Espenak-Meeus delta-T before 1972",
        "futurePolicy": "2027+: delta-T = 69.184 + Espenak-Meeus growth since 2027 (prediction; "
        "uncertain by minutes near 2100)",
        "versions": {"astropy": astropy.__version__, "pyerfa": erfa.__version__, "numpy": np.__version__},
        "unit": "unix seconds (UT/UTC)",
        "indexing": "t[(year-from)*24+k]; k=0 小寒(285deg) .. 2 立春(315deg) .. 22 大雪(255deg), "
        "23 冬至(270deg); even k are 节",
        "supported": [1900, 2100],
    }
    data = {"meta": meta, "from": FIRST_YEAR, "to": LAST_YEAR, "t": values}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    li = values[(2024 - FIRST_YEAR) * 24 + 2]
    print(f"wrote {OUT} ({len(values)} terms, ERFA-vs-Meeus max {worst:.4f} deg)")
    print("2024 立春 (UTC+8):", Time(li, format="unix", scale="utc").to_datetime().isoformat())


if __name__ == "__main__":
    main()
