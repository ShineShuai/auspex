"""Reference for the name element fit "role weights" (`docs/DESIGN.md`, "Element fit by sources").

A runnable specification, not app code. Elements: 0 wood, 1 fire, 2 earth, 3 metal, 4 water.
It uses only shapes the app can produce: 扶抑 splits all five elements into useful and avoid.
Four sources add up to one signed weight per element; each has a weight (0 = off).

    python3 tools/name_fit_reference.py     # prints the examples, checks properties and goldens
"""

import json
import random
from dataclasses import dataclass, replace
from itertools import combinations_with_replacement as multisets
from pathlib import Path

EL = "木火土金水"
CASES = Path(__file__).resolve().parent.parent / "test/fixtures/name-fit-cases.json"


@dataclass
class Chart:
    useful: tuple = ()  # 扶抑 (with `avoid`: a partition of 0..4 in the app)
    avoid: tuple = ()
    needs: tuple = ()  # 调候 (at most one element today)
    score: float = 30.0  # strength 0-100 (FuyiValue.score)
    temperature: float = 0.0  # -3 .. +3
    shares: tuple = (0.2,) * 5  # tally shares
    agree: float | None = None  # share of the 12 tally settings that give the same lean (spread)
    band: tuple | None = None  # the user's balanced band (weakBelow, strongAbove); None = 50 +- a_edge
    classic: tuple = ()  # elements of the cell's stems, first first; empty when nothing is asked


@dataclass
class Params:
    w_fuyi: float = 1.0  # source 1: 扶抑
    conf: str = "score"  # confidence of 扶抑: score | agreement | both (the smaller)
    a_edge: float = 8.0  # |score - 50| at which 扶抑 has full weight, for a chart without its band
    a_min: float = 0.2  # 扶抑 never drops below this share: the lean still breaks ties
    nu: float = 1.0  # an avoided element weighs this many plain useful ones (1 to 2)
    w_season: float = 1.0  # source 2: 调候, at |temperature| 2; scaled 0.5 .. 1.5 by temperature
    gate: bool = True  # a season element the chart already has plenty of weighs less
    other_stems: bool = False  # the season also asks, less, for the table's second and third stem
    w_lack: float = 0.5  # source 3: 补缺, the distribution
    w_manual: float = 0.0  # source 4: the user's own elements (off by default)
    manual: tuple = (0, 0, 0, 0, 0)  # per element: -1 avoid, 0 nothing, +1 wanted
    delta: float = 0.3  # a second unit of the same element is worth this much of the first
    full_name: bool = True  # count the surname's units
    scale: str = "confidence"  # confidence: vague charts are squeezed toward 50; full: min-max


clamp = lambda x, lo, hi: min(hi, max(lo, x))
STEM_RANK = (1.0, 0.5, 0.25)  # the table's first, second, third stem


def confidence(c: Chart, p: Params) -> float:
    # fully sure at the edge of the balanced band on the lean's side of 50 (8 away by default)
    edge = p.a_edge if c.band is None else (c.band[1] - 50 if c.score > 50 else 50 - c.band[0])
    by_score = 1.0 if edge <= 0 else clamp(abs(c.score - 50) / edge, p.a_min, 1.0)
    by_agree = clamp(2 * c.agree - 1, p.a_min, 1.0) if c.agree is not None else 1.0
    return {"score": by_score, "agreement": by_agree, "both": min(by_score, by_agree)}[p.conf]


def weights(c: Chart, p: Params) -> list[float]:
    a = confidence(c, p)
    season = p.w_season * clamp(abs(c.temperature) / 2, 0.5, 1.5)
    w = []
    for e in range(5):
        lack = clamp((0.2 - c.shares[e]) / 0.2, -1.0, 1.0)  # 1 absent, 0 even, -1 at 40% or more
        v = p.w_fuyi * a * ((e in c.useful) - p.nu * (e in c.avoid))
        if p.other_stems and c.classic:  # an element named twice counts once, at its best rank
            rank = c.classic.index(e) if e in c.classic else len(STEM_RANK)
            asked = STEM_RANK[rank] if rank < len(STEM_RANK) else 0.0
        else:
            asked = float(e in c.needs)
        if asked:
            v += asked * season * (clamp(1 + lack, 0.25, 1.0) if p.gate else 1.0)
        v += p.w_manual * p.manual[e]
        if abs(v) < 1e-9:  # nothing else speaks for or against it: the distribution alone
            v = p.w_lack * lack
        elif v > 0:  # a scarce wanted element gains
            v += p.w_lack * max(0.0, lack)
        else:  # an abundant avoided element is worse, a scarce one less bad
            v += p.w_lack / 2 * lack
        w.append(v)
    return w


def gain(n: float, d: float) -> float:  # n units of one wanted element: 1, 1+d, 1+d+d^2 ...
    whole = int(n)
    return sum(d**k for k in range(whole)) + (n - whole) * d**whole


def effective_delta(w, d: float) -> float:
    """Clamp d so that the two heaviest wanted elements always beat a repeat of the heavier one."""
    pos = sorted((x for x in w if x > 0), reverse=True)
    return min(d, 0.9 * pos[1] / pos[0]) if len(pos) > 1 else d


def value(w, units, d) -> float:
    return sum(x * gain(u, d) if x > 0 else x * u for x, u in zip(w, units))


def units(*names) -> list[float]:
    u = [0.0] * 5
    for chars in names:
        for ch in chars:  # a character is a tuple of elements; its unit is split evenly
            els = ch if isinstance(ch, tuple) else (ch,)
            for e in els:
                u[e] += 1 / len(els)
    return u


def score(c: Chart, given: tuple, surname: tuple = (), p: Params = Params()):
    """50 + 100 (V - mid) / max(range, ref). ref = 2n (n units times a useful minus an avoided
    element) with scale `confidence`: a clear chart gives 0 and 100 to the worst and best name, a
    vague one (balanced band, no season, even tally) is squeezed toward 50. ref = 0 with scale
    `full`. None when nothing tells names apart (every source off, or no need on a 调候-only run)."""
    w = weights(c, p)
    d = effective_delta(w, p.delta)
    fixed = surname if p.full_name else ()
    vals = [value(w, units(g, fixed), d) for g in multisets(range(5), len(given))]
    lo, hi = min(vals), max(vals)
    if hi - lo < 1e-9:
        return None
    ref = 2.0 * len(given) if p.scale == "confidence" else 0.0
    return 50 + 100 * (value(w, units(given, fixed), d) - (hi + lo) / 2) / max(hi - lo, ref)


PRESETS = {  # the options the page offers; "default" is the combined reading
    "default": Params(),
    "扶抑": Params(w_season=0, w_lack=0, scale="full"),
    "调候": Params(w_fuyi=0, w_lack=0, scale="full"),
    "补缺": Params(w_fuyi=0, w_season=0, w_lack=1.0, scale="full"),
    "manual": Params(w_fuyi=0, w_season=0, w_lack=0, w_manual=1.0, manual=(0, 1, 1, 0, -1), scale="full"),
}


def table(title, c, pairs, p=Params(), sur=()):
    w = weights(c, p)
    print(f"\n{title}\n  w {dict(zip(EL, (round(x, 2) + 0.0 for x in w)))}")
    row = []
    for g in pairs:
        s = score(c, g, sur, p)
        row.append(f"{''.join(EL[e] for e in g)} {'-' if s is None else round(s)}")
    print("  " + "  ".join(row))


def goldens():
    """The cases of test/golden/name-fit.test.ts must be what this specification computes."""
    renamed = {"wFuyi": "w_fuyi", "wSeason": "w_season", "wLack": "w_lack", "wManual": "w_manual"}
    cases = json.loads(CASES.read_text(encoding="utf-8"))
    for case in cases:
        c = case["chart"]
        total = sum(c["weighted"])
        chart = Chart(tuple(c["useful"]), tuple(c["avoid"]), tuple(c["needs"]), c["score"],
                      c["temperature"], tuple(x / total for x in c["weighted"]), c.get("agree"),
                      tuple(c["band"]) if "band" in c else None)
        p = Params(**{renamed.get(k, k): v for k, v in case["params"].items()})
        w = weights(chart, p)
        s = score(chart, tuple(case["given"]), tuple(case["surname"]), p)
        assert all(abs(a - b) < 1e-9 for a, b in zip(w, case["weights"])), case["name"]
        assert s is not None and abs(s - case["score"]) < 1e-9, case["name"]
    print(f"{len(cases)} golden cases match")


def main():
    sh = (0.3, 0.1, 0.2, 0.2, 0.2)
    pairs = [(1, 2), (1, 1), (2, 2), (1, 3), (2, 3), (1, 0), (3, 4)]
    # the owner's case in the shape the app produces: weak 土 -> useful 火土, avoid 金水木; 子月 asks 火
    owner = Chart((1, 2), (0, 3, 4), (1,), 30, -3, sh)
    table("1. weak 土, 子月: useful 火土, avoid 木金水, needs 火 (-3); 火 is 10%", owner, pairs)
    table("1b. the same without 调候: 火 leads by scarcity only", Chart((1, 2), (0, 3, 4), (), 30, 0, sh), pairs)
    conflict = Chart((0, 4), (1, 2, 3), (1,), 20, -3)
    table("2. weak 木, 子月: 扶抑 avoids 火, the extreme season asks for it", conflict, [(0, 4), (0, 1), (1, 1), (4, 1), (2, 2)])
    table("2b. the same at |temperature| 2: the season only cancels the avoid", Chart((0, 4), (1, 2, 3), (1,), 20, -2), [(0, 4), (0, 1), (1, 1), (2, 2)])
    bal = Chart((1, 2), (0, 3, 4), (), 52, 0, (0.3, 0.03, 0.2, 0.27, 0.2))
    table("3. balanced (score 52), no season, 火 is 3%: 扶抑 weighs 0.25, the distribution decides", bal, pairs)
    flat = Chart((1, 2), (0, 3, 4), (), 50, 0)
    table("4. score 50, flat distribution, no season: only the lean's 0.2 is left, scores hug 50", flat, [(1, 2), (1, 1), (3, 4)])
    table("4b. chart 1 with nu = 2 (an avoided element weighs two useful ones)", owner, [(1, 2), (2, 2), (1, 3)], Params(nu=2.0))
    strong = Chart((1, 2, 3), (0, 4), (1,), 80, -3, sh)
    table("5. strong 木 (score 80): useful 火土金, avoid 木水, needs 火 (-3)", strong, [(1, 2), (1, 3), (2, 3), (1, 1), (0, 1), (4, 4)])
    table("6. the surname counts (a surname of 火, whole name)", owner, [(1, 2), (2, 2), (2, 3), (1, 1)], sur=(1,))

    print("\n7. the sources on their own (the page's presets), chart 1; manual = 喜 火土, 忌 水")
    for name, p in PRESETS.items():
        table(f"   preset {name}", owner, [(1, 2), (1, 1), (2, 2), (1, 3), (3, 4)], p)
    print("\n7b. 调候 only on a chart with no season need:", score(Chart((1, 2), (0, 3, 4), (), 30, 0), (1, 2), (), PRESETS["调候"]), "(None: the module declines)")
    print("7c. every source off:", score(owner, (1, 2), (), Params(w_fuyi=0, w_season=0, w_lack=0)), "(None)")

    # confidence from the agreement of the 12 tally settings (strengthSpread)
    lean = Chart((1, 2), (0, 3, 4), (), 30, 0, sh, agree=0.58)
    print("\n8. weak 土 (score 30, a = 1 by score) but only 58% of the tally settings agree:")
    for conf in ("score", "agreement", "both"):
        q = Params(conf=conf)
        print(f"  conf {conf:9} a = {confidence(lean, q):.2f}  火土 {score(lean, (1, 2), (), q):.0f}  土土 {score(lean, (2, 2), (), q):.0f}  金水 {score(lean, (3, 4), (), q):.0f}")

    print("\n9. the user's own band edges decide where 扶抑 is fully sure (score 55, lean strong):")
    for band in (None, (42, 58), (40, 60), (45, 52), (50, 50)):
        q = Chart((1, 2, 3), (0, 4), (), 55, 0, (0.2,) * 5, band=band)
        print(f"  band {str(band):10} a = {confidence(q, Params()):.2f}")

    owner_statements()
    properties()
    goldens()


def owner_statements():
    c = Chart((1, 2), (0, 3, 4), (1,), 30, -2, (0.2,) * 5)
    f = lambda *g: score(c, g)
    assert f(1, 2) > f(2, 2) and f(1, 2) > f(1, 1), "火土 beats 土土 and 火火"
    assert f(1, 3) > f(2, 3), "火 (喜用 + 调候) outweighs 土 (喜用)"
    two = Chart((1, 2), (0, 3, 4), (), 30, 0)
    assert abs(weights(two, Params())[1] - weights(two, Params())[2]) < 1e-9, "no season: equal"
    print("\nthe owner's statements hold")


def random_chart(rng):
    dm = rng.randrange(5)
    weak = rng.random() < 0.5
    sup = {dm, (dm + 4) % 5}
    useful = tuple(sorted(sup if weak else set(range(5)) - sup))
    avoid = tuple(e for e in range(5) if e not in useful)
    raw = [rng.random() + 0.01 for _ in range(5)]
    sh = tuple(x / sum(raw) for x in raw)
    need = (rng.randrange(5),) if rng.random() < 0.5 else ()
    score_ = rng.uniform(0, 49) if weak else rng.uniform(51, 100)
    band = (rng.randint(36, 50), rng.randint(50, 64)) if rng.random() < 0.5 else None
    return Chart(useful, avoid, need, score_, rng.choice([-3, -2, -1, 0, 1, 2, 3]), sh, rng.uniform(0.5, 1), band)


def properties():
    rng = random.Random(11)
    checked = 0
    for _ in range(4000):
        c = random_chart(rng)
        p = Params(
            w_fuyi=rng.choice([0.0, 1.0, 1.5]),
            conf=rng.choice(["score", "agreement", "both"]),
            w_season=rng.choice([0.0, 1.0]),
            w_lack=rng.choice([0.0, 0.5, 1.0]),
            w_manual=rng.choice([0.0, 1.0]),
            manual=tuple(rng.choice([-1, 0, 1]) for _ in range(5)),
            delta=rng.choice([0.0, 0.3, 0.5, 0.9]),
            gate=rng.random() < 0.5,
            nu=rng.choice([1.0, 2.0]),
            scale=rng.choice(["confidence", "full"]),
        )
        n = rng.choice([1, 2])
        g = tuple(rng.randrange(5) for _ in range(n))
        s = score(c, g, (), p)
        # additivity: with the distribution off, the weights are the sum of the sources
        if p.w_lack == 0:
            off = replace(p, w_fuyi=0, w_season=0, w_manual=0)
            parts = [weights(c, replace(off, **{k: getattr(p, k)})) for k in ("w_fuyi", "w_season", "w_manual")]
            whole = weights(c, p)
            assert all(abs(whole[e] - sum(x[e] for x in parts)) < 1e-9 for e in range(5)), "sources add up"
        if s is None:
            continue
        checked += 1
        assert -1e-9 <= s <= 100 + 1e-9, "bounds"
        assert abs(s - score(c, g[::-1], (), p)) < 1e-9, "order of the characters"
        vals = [score(c, x, (), p) for x in multisets(range(5), n)]
        assert max(vals) >= 50 - 1e-9 >= min(vals) - 2e-9, "the best name is at least 50, the worst at most"
        assert abs((max(vals) + min(vals)) / 2 - 50) < 1e-9, "scores are centred on 50"
        wv = weights(c, p)
        dd = effective_delta(wv, p.delta)
        vv = [value(wv, units(x, ()), dd) for x in multisets(range(5), n)]
        ref = 2.0 * n if p.scale == "confidence" else 0.0
        spread = max(vals) - min(vals)
        assert abs(spread - 100 * (max(vv) - min(vv)) / max(max(vv) - min(vv), ref)) < 1e-9, "spread = confidence"
        w = wv
        pos = sorted((e for e in range(5) if w[e] > 0), key=lambda e: -w[e])
        if len(pos) > 1:  # the owner's rule 2 by construction, whatever delta
            assert score(c, (pos[0], pos[1]), (), p) >= score(c, (pos[0], pos[0]), (), p) - 1e-9, "mix beats repeat"
        i, new = rng.randrange(n), rng.randrange(5)
        if new not in g and w[new] >= w[g[i]]:
            h = g[:i] + (new,) + g[i + 1 :]
            assert score(c, h, (), p) >= s - 1e-9, "a heavier element the name lacks never lowers it"
        if w[g[i]] >= 0 > w[new]:
            h = g[:i] + (new,) + g[i + 1 :]
            assert score(c, h, (), p) < s, "an avoided element lowers it"
    print(f"properties hold on {checked} random charts and source choices of the shapes the app produces")


if __name__ == "__main__":
    main()
