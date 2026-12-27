#!/usr/bin/env python3
"""Compare the actual Core Seven readings with independent arithmetic and dated hand cases."""
import json
import subprocess
from calendar import monthrange
from datetime import date, datetime, timedelta
from decimal import Decimal as D, ROUND_HALF_EVEN, localcontext
from fractions import Fraction as F
from math import isqrt
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "tests/fixtures/seven-v1.json").read_text(encoding="utf8"))


def check(actual, expected, label):
    if actual != expected:
        raise SystemExit(f"{label}\nexpected {expected}\nreceived {actual}")


def decimal(x):
    return D(x.numerator) / x.denominator if isinstance(x, F) else D(x)


def raw(x, digits=50):
    with localcontext() as ctx:
        ctx.prec = digits
        d = decimal(x).normalize()
        if d.is_zero():
            return "0"
        if -30 < d.adjusted() < 70:
            return format(d, "f")
        return format(d, "e")


def rotation(price, unit, shift, tick):
    """Exact rational sign test, rational arithmetic on square ratios, Decimal otherwise."""
    ratio = F(price) / F(unit)
    root = F(isqrt(ratio.numerator), isqrt(ratio.denominator))
    exact = root * root == ratio
    if not exact:
        root = decimal(ratio).sqrt()
    end = root + (shift if exact else decimal(shift))
    trace = dict(baseRoot=raw(root), shift=raw(shift), root=raw(end))
    if shift < 0 and shift ** 2 > ratio:
        return dict(status="outside-domain", raw=None, display=None, tickSnapped=None, **trace)
    level = (F(unit) if exact else D(unit)) * end ** 2
    # Rounding an exact Fraction to an integer resolves half ties to even.
    snapped = round(F(level) / F(tick)) * F(tick)
    places = max(2, -D(tick).normalize().as_tuple().exponent)
    return dict(status="ok", raw=raw(level), display=f"{decimal(level):.2f}",
                tickSnapped=f"{decimal(snapped):.{places}f}", **trace)


def cases():
    for row in DATA["hand"]:
        yield row[:6]
    angles = [-360, -180, -112.5, -90, -60, -30, -0.125, 0, 22.5, 45, 90, 150, 180, 360, 540]
    for p, q, tick in [
        ("1", "9", "0.5"), ("2", "18", "0.2"), ("23450", "1", "0.05"),
        ("2345000", "100", "5"), ("0.99871", "0.0001", "0.00001"),
        ("150.009", "0.01", "0.001"), ("0.00000098236", "0.000001", "0.00000001"),
        ("0.9999999999999999", "1", "0.01"), ("1.0000000000000001", "1", "0.01"),
    ]:
        for m in ["0.75", "1", "2"]:
            for k, theta in enumerate(angles, -7):
                yield [p, q, m, theta, k, tick]


def symbols(name):
    letters = [ch for ch in name.upper() if "A" <= ch <= "Z"]

    def cipher(groups):
        values = [next(i for i, group in enumerate(groups, 1) if ch in group) for ch in letters]
        chain = [sum(values)]
        while chain[-1] > 9 and chain[-1] not in {11, 22, 33}:
            chain.append(sum(map(int, str(chain[-1]))))
        return dict(values=values, chain=chain, root=chain[-1])

    return dict(letters=letters, py=cipher("AJS BKT CLU DMV ENW FOX GPY HQZ IR".split()),
                ch=cipher("AIJQY BKR CGLS DMT EHNX UVW OZ FP".split()))


def study(row):
    base, u, elapsed, sign, low, high, n, opening, frame, spacing, start, count, name = row
    factor = {"1H": F(2, 5), "4H": F(13, 20), "1D": 1, "1W": F(11, 5), "1M": 4}[frame]
    ladder = [raw(F(opening) * (1 + F(bp, 10000) * factor * F(spacing)))
              for bp in (-400, -200, -120, 0, 120, 200, 400)]
    fans = [raw(F(base) + sign * int(elapsed) * F(u) * F(2) ** k) for k in range(-3, 4)]
    box = [raw(F(low) + (F(high) - F(low)) * i / n) for i in range(n + 1)]
    zones = [raw(F(base) * (1 + sign * F(x, 360))) for x in (30, 45, 60, 90, 120, 144, 180, 240, 270, 360)]
    day = date.fromisoformat(start)

    def anniversary(year, month):
        return date(year, month, min(day.day, monthrange(year, month)[1])).isoformat()

    return dict(ladder=ladder, fans=fans, box=box, zones=zones, day=(day + timedelta(days=count)).isoformat(),
                month=anniversary(day.year + day.month // 12, day.month % 12 + 1),
                year=anniversary(day.year + 1, day.month), symbols=symbols(name))


def iso(stamp):
    return stamp.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def replay(tape):
    start = datetime.fromisoformat(tape["start"].replace("Z", "+00:00"))
    period = timedelta(minutes=tape["minutes"])
    opening = tape["open"]
    wick = tape["wick"]
    bars, readings = [], []
    for i, close in enumerate(tape["closes"]):
        at = start + (i + int(i >= tape["gapBefore"])) * period
        lo, hi = min(opening, close) - wick, max(opening, close) + wick
        bars.append(dict(timestamp=iso(at), open=str(opening), low=str(lo), high=str(hi), close=str(close)))
        opening = close
        events = [e for e in tape["events"] if e["knownAt"] <= i]
        at_index, known, kind, price = 0, 0, "opening", bars[0]["open"]
        scale = fan = None
        if events:
            e = events[-1]
            at_index, known, kind, price = e["pivotAt"], e["knownAt"], e["kind"], e["price"]
        if len(events) >= 2:
            prev = events[-2]
            scale = raw(abs(F(price) - F(prev["price"])) / (at_index - prev["pivotAt"]), 18)
            fan = raw(F(price) + (-1 if kind == "high" else 1) * F(scale) * (i - at_index))
        mid = (min(F(b["low"]) for b in bars) + max(F(b["high"]) for b in bars)) / 2
        midnight = iso(at.replace(hour=0, minute=0))
        daily = next((raw(F(b["open"]) * F(253, 250)) for b in bars if b["timestamp"] == midnight), None)
        readings.append(dict(cutoff=iso(at + period), events=events,
                             anchor=[at_index, known, kind, price, scale], fan=fan, midpoint=raw(mid),
                             opening=daily, wickDistance=raw(max(0, lo - mid, mid - hi))))
    return bars, readings


def main():
    check(DATA["version"], "cyphr-core-seven/1", "fixture schema")
    inputs = list(cases())
    expected = []
    for i, (p, q, m, angle, k, tick) in enumerate(inputs):
        pair = [rotation(p, q, shift, tick) for shift in (F(str(angle)) * F(m) / 180, F(k))]
        if i < len(DATA["hand"]):
            check([v["raw"] for v in pair], DATA["hand"][i][6:], f"hand case {i}")
        expected.append(pair)
    bars, readings = replay(DATA["replay"])
    payload = dict(rotations=inputs, inverse=DATA["inverse"], studies=DATA["studies"],
                   bars=bars, minutes=DATA["replay"]["minutes"])
    result = subprocess.run(["node", "--import", "tsx", "scripts/seven-bridge.mjs"], cwd=ROOT,
                            input=json.dumps(payload), stdout=subprocess.PIPE, text=True, check=True)
    actual = json.loads(result.stdout)
    for i, (got, want) in enumerate(zip(actual["rotations"], expected, strict=True)):
        check(got, want, f"rotation and step case {i} {inputs[i]}")
    for got, values in zip(actual["inverse"], DATA["inverse"], strict=True):
        p, dest, q, m = map(D, values)
        want = ((dest / q).sqrt() - (p / q).sqrt()) * 180 / m
        if abs(D(str(got)) - want) > abs(want) * D("2e-16"):
            raise SystemExit(f"inverse {values}: expected {want}, received {got}")
    for got, row in zip(actual["studies"], DATA["studies"], strict=True):
        check(got, study(row), f"study {row}")
    for i, (got, want) in enumerate(zip(actual["replay"], readings, strict=True)):
        check(got, want, f"replay close {i}")
    print(f"{DATA['version']} passed {len(inputs)} paired rotation and Square of 9 cases, "
          f"{len(DATA['inverse'])} inverses, {len(DATA['studies'])} studies and {len(readings)} replay cutoffs.")


if __name__ == "__main__":
    with localcontext() as context:
        context.prec = 140
        context.rounding = ROUND_HALF_EVEN
        main()
