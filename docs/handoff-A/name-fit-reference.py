"""Reference implementation of the proposed name element fit ("coverage"), docs/design-A-name-fit.md.

It is a specification you can run, not app code: every number of the design document comes from it, and it is
meant to be ported to `src/engine/name/modules/elementFit.ts` (Dev B) and used there as an oracle. Elements are
indexed 0 wood, 1 fire, 2 earth, 3 metal, 4 water, as in the app.

    python3 docs/handoff-A/name-fit-reference.py          # prints the examples and checks the properties
"""

import random
from dataclasses import dataclass
from itertools import combinations_with_replacement

EL = "木火土金水"


@dataclass
class Chart:
    useful: tuple = ()  # 扶抑
    avoid: tuple = ()
    needs: tuple = ()  # 调候
    temperature: float = 0.0  # -3 coldest .. +3 hottest
    shares: tuple = (0.2,) * 5  # the weighted tally as shares
    balanced: bool = False  # the strength is in the balanced band: both readings are fair
    useful_other: tuple = ()
    avoid_other: tuple = ()


@dataclass
class Params:
    alpha: float = 1.0  # 扶抑: the weight of a useful element
    tiaohou: float = 1.0  # 调候: the weight of a season element at full strength
    season_scaling: bool = True  # the season weighs 0.5 (mild) .. 1 (|temperature| 2) .. 1.5 (|temperature| 3) of that
    scarcity: float = 0.5  # extra weight of a wanted element that the chart lacks
    delta: float = 0.3  # a second unit of the same element is worth this much of the first
    nu: float = 2.0  # an avoided element weighs this many times a plain useful one
    include_surname: bool = False


def _weights(useful, avoid, chart: Chart, p: Params) -> list[float]:
    beta = p.tiaohou * (min(1.5, max(0.5, abs(chart.temperature) / 2)) if p.season_scaling else 1.0)
    w = []
    for e in range(5):
        need = p.alpha * (e in useful) + beta * (e in chart.needs)
        if need > 0:  # a wanted element that the chart lacks is worth more
            need += p.scarcity * min(1.0, max(0.0, (0.2 - chart.shares[e]) / 0.2))
        w.append(need - p.nu * p.alpha * (e in avoid))
    return w


def weights(chart: Chart, p: Params) -> list[float]:
    """The signed weight of every element: > 0 the chart wants it, < 0 it avoids it."""
    w = _weights(chart.useful, chart.avoid, chart, p)
    if chart.balanced:  # both readings of the strength are fair: the mean of the two
        other = _weights(chart.useful_other, chart.avoid_other, chart, p)
        w = [(a + b) / 2 for a, b in zip(w, other)]
    return w


def gain(c: int, delta: float) -> float:
    """What c units of one element are worth: 1, 1 + delta, 1 + delta + delta^2 ..."""
    return sum(delta**k for k in range(c))


def value(w: list[float], counts: list[int], delta: float) -> float:
    return sum(w[e] * gain(counts[e], delta) if w[e] > 0 else w[e] * counts[e] for e in range(5))


def counts_of(*groups) -> list[int]:
    c = [0] * 5
    for g in groups:
        for e in g:
            c[e] += 1
    return c


def score(chart: Chart, given: tuple, surname: tuple = (), p: Params = Params()):
    """0 = the worst name the chart allows, 50 = nothing helped or harmed, 100 = the best name of this length.

    None when the chart asks for nothing and avoids nothing. When nothing is wanted but something is avoided,
    100 is a name without the avoided element (there is no better one).
    """
    w = weights(chart, p)
    fixed = surname if p.include_surname else ()
    values = [
        value(w, counts_of(g, fixed), p.delta)
        for g in combinations_with_replacement(range(5), len(given))
    ]
    best, worst = max(values), min(values)
    v = value(w, counts_of(given, fixed), p.delta)
    if best <= 0 and worst >= 0:
        return None
    if v >= 0:
        return 50 + 50 * v / best if best > 0 else 100.0
    top = 50 if best > 0 else 100
    return top * (1 - v / worst)


def table(title, chart, pairs, p=Params(), old=None):
    print(f"\n{title}\n  weights {dict(zip(EL, (round(x, 2) for x in weights(chart, p))))}")
    for pair in pairs:
        s = score(chart, pair, (), p)
        print(f"  {''.join(EL[e] for e in pair)}  {'-' if s is None else round(s):>3}" + (f"   (old {old[pair]})" if old else ""))


def main():
    # 1. the owner's example: useful 土 火, the season asks for 火, 水 is to be avoided
    chart = Chart(useful=(1, 2), avoid=(4,), needs=(1,), temperature=-2, shares=(0.3, 0.1, 0.2, 0.2, 0.2))
    pairs = [(1, 2), (1, 1), (1, 3), (2, 2), (2, 3), (1, 4), (3, 0), (2, 4), (3, 3), (4, 4)]
    old = {(1, 2): 100, (1, 1): 100, (1, 3): 75, (2, 2): 100, (2, 3): 75, (1, 4): 50, (3, 0): 50, (2, 4): 50, (3, 3): 50, (4, 4): 0}
    table("1. useful 火土, season 火 (-2), avoid 水; 火 is scarce (10%)", chart, pairs, old=old)

    # 2. sensitivity of the order to delta and nu
    print("\n2. sensitivity (火土 / 火火 / 土土 / 火水):")
    for delta in (0.0, 0.3, 0.5):
        for nu in (1.0, 2.0):
            q = Params(delta=delta, nu=nu)
            print(f"  delta {delta}, nu {nu}: " + "  ".join(f"{''.join(EL[e] for e in pr)} {round(score(chart, pr, (), q))}" for pr in [(1, 2), (1, 1), (2, 2), (1, 4)]))

    # 3. the season in a mild month weighs half
    mild = Chart(useful=(1, 2), avoid=(4,), needs=(1,), temperature=-0.5, shares=(0.3, 0.1, 0.2, 0.2, 0.2))
    table("3. the same chart in a mild month (temperature -0.5): the season weighs 0.5", mild, [(1, 2), (1, 1), (2, 2), (1, 3), (2, 3)])

    # 4. the season element is not a useful one: it is wanted, but less than a useful one in a mild month
    split = Chart(useful=(3, 4), avoid=(0,), needs=(1,), temperature=-3, shares=(0.2,) * 5)
    table("4. useful 金水, the season asks for 火 (-3), avoid 木", split, [(1, 3), (3, 4), (1, 4), (3, 3), (4, 4), (1, 1), (0, 1)])

    # 5. the chart's distribution decides between two useful elements
    lack_fire = Chart(useful=(1, 2), shares=(0.25, 0.0, 0.25, 0.25, 0.25))
    lack_earth = Chart(useful=(1, 2), shares=(0.25, 0.25, 0.0, 0.25, 0.25))
    print("\n5. distribution: 火 or 土 missing from the chart (useful 火土, no season, no avoid)")
    for label, c in (("火 missing", lack_fire), ("土 missing", lack_earth)):
        print(f"  {label}: weights {dict(zip(EL, (round(x, 2) for x in weights(c, Params()))))}  " + "  ".join(f"{''.join(EL[e] for e in pr)} {round(score(c, pr))}" for pr in [(1, 2), (1, 3), (2, 3), (1, 1), (2, 2)]))

    # 6. the season wants an element that 扶抑 avoids: the weights are net
    conflict = Chart(useful=(0, 4), avoid=(1, 2), needs=(1,), temperature=-3, shares=(0.2,) * 5)
    table("6. weak 木 in winter: useful 木水, avoid 火土, but the season asks for 火 (-3)", conflict, [(0, 4), (0, 1), (4, 1), (1, 1), (0, 0), (2, 2)])

    # 7. the balanced band: the two readings of the strength are averaged
    bal = Chart(useful=(1, 2), avoid=(4,), useful_other=(3, 4), avoid_other=(1,), balanced=True)
    table("7. balanced strength: reading 1 useful 火土 avoid 水, reading 2 useful 金水 avoid 火", bal, [(1, 2), (3, 4), (2, 3), (1, 4), (1, 1), (0, 0)])

    # 8. the surname is part of the name
    fixed = Chart(useful=(1, 2), avoid=(4,), needs=(1,), temperature=-2, shares=(0.3, 0.1, 0.2, 0.2, 0.2))
    q = Params(include_surname=True)
    print("\n8. with the surname counted (a surname of element 火): the best name of the length is the reference")
    for pr in [(1, 2), (2, 2), (2, 3), (3, 3), (1, 1)]:
        print(f"  {''.join(EL[e] for e in pr)}  {round(score(fixed, pr, (1,), q))}")

    owner_statements(chart)
    properties()


def owner_statements(chart: Chart):
    """The three things the owner asked for, as assertions."""
    p = Params()
    f = lambda *name: score(chart, name, (), p)
    # a name with 火 and 土 is better than a name with only 土 (and than one with only 火)
    assert f(1, 2) > f(2, 2) and f(1, 2) > f(1, 1), "火土 is better than 土土 and than 火火"
    # 火 is wanted by 喜用 and by 调候: it weighs more, here without the help of scarcity
    even = Chart(useful=(1, 2), needs=(1,), temperature=-2)
    q = Params(scarcity=0.0)
    assert score(even, (1, 3), (), q) > score(even, (2, 3), (), q), "火 (喜用 + 调候) outweighs 土 (喜用)"
    # an avoided element is worse than a neutral one
    assert f(2, 4) < f(2, 3) and f(1, 4) < f(1, 3), "水 is worse than 金"
    print("\nthe owner's statements hold: 火土 > 土土 and 火土 > 火火; 火 outweighs 土 without scarcity; 水 is below 金")


def properties():
    rng = random.Random(7)
    checked = 0
    for _ in range(4000):
        raw = [rng.random() for _ in range(5)]
        chart = Chart(
            useful=tuple(e for e in range(5) if rng.random() < 0.4),
            avoid=tuple(e for e in range(5) if rng.random() < 0.25),
            needs=tuple(e for e in range(5) if rng.random() < 0.25),
            temperature=rng.uniform(-3, 3),
            shares=tuple(x / sum(raw) for x in raw),
        )
        p = Params(delta=rng.choice([0.0, 0.3]), nu=rng.choice([1.0, 2.0]), season_scaling=rng.random() < 0.5)
        n = rng.choice([1, 2])
        name = tuple(rng.randrange(5) for _ in range(n))
        s = score(chart, name, (), p)
        if s is None:
            continue
        checked += 1
        w = weights(chart, p)
        assert -1e-9 <= s <= 100 + 1e-9, "bounds"
        assert abs(s - score(chart, tuple(reversed(name)), (), p)) < 1e-9, "the order of the characters does not matter"
        k = rng.uniform(0.5, 4)
        scaled = Params(alpha=k * p.alpha, tiaohou=k * p.tiaohou, scarcity=k * p.scarcity, delta=p.delta, nu=p.nu, season_scaling=p.season_scaling)
        assert abs(s - score(chart, name, (), scaled)) < 1e-9, "all weights scaled by k: the same score"
        i, new = rng.randrange(n), rng.randrange(5)
        if new not in name and w[new] >= w[name[i]]:
            changed = name[:i] + (new,) + name[i + 1 :]
            assert score(chart, changed, (), p) >= s - 1e-9, "a heavier element that the name lacks never lowers the score"
        if w[name[i]] >= 0 > w[new]:
            changed = name[:i] + (new,) + name[i + 1 :]
            assert score(chart, changed, (), p) < s, "an avoided element lowers the score"
        values = [value(w, counts_of(g), p.delta) for g in combinations_with_replacement(range(5), n)]
        top = max(values)
        assert top <= 0 or any(abs(score(chart, g, (), p) - 100) < 1e-9 for g in combinations_with_replacement(range(5), n)), "100 is reached"
        if min(values) < 0:
            assert any(abs(score(chart, g, (), p)) < 1e-9 for g in combinations_with_replacement(range(5), n)), "0 is reached"
    print(f"\nproperties hold on {checked} random charts and names: bounds, order, scale, monotone, avoided, 100 and 0 are reached")


if __name__ == "__main__":
    main()
