#!/usr/bin/env python3
"""Independent GRATICULE acceptance vectors using Python Decimal and datetime."""
import argparse
import json
from datetime import date, timedelta
from decimal import Decimal as D, ROUND_HALF_EVEN, localcontext
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / "tests" / "fixtures" / "engine-v1.json"


def raw(value):
    with localcontext() as c:
        c.prec = 50
        n = (+value).normalize()
        if n.is_zero():
            return "0"
        if -30 < n.adjusted() < 70:
            return format(n, "f")
        mantissa, exp = format(n, "E").split("E")
        return f"{mantissa}e{int(exp):+d}"


def fixed(value, places):
    return f"{value.quantize(D(1).scaleb(-places), rounding=ROUND_HALF_EVEN):.{places}f}"


def numeric_fields(value, tick, places):
    snap = (value / tick).to_integral_value(rounding=ROUND_HALF_EVEN) * tick
    return dict(raw=raw(value), display=fixed(value, places),
                tickSnapped=fixed(snap, max(places, -tick.normalize().as_tuple().exponent)))


def root(price, angle, q="1", m="1", tick="0.05", places=2):
    p, t, scale, mult, step = map(D, (price, angle, q, m, tick))
    displaced = (p / scale).sqrt() + mult * t / 180
    inputs = [price, angle, q, m, tick, places]
    if displaced < 0:
        return dict(inputs=inputs, status="outside-domain")
    output = p if t == 0 else scale * displaced ** 2
    return dict(inputs=inputs, status="ok", **numeric_fields(output, step, places))


def shell(x, y):
    k = max(abs(x), abs(y))
    edge = (2*k+1)**2
    if y == -k:
        return edge - (k-x)
    if x == -k:
        return edge - 2*k - (y+k)
    if y == k:
        return edge - 4*k - (x+k)
    return edge - 6*k - (k-y)


def civil_session(anchor, count):
    direction = 1 if count > 0 else -1
    left = abs(count)
    while left:
        anchor += timedelta(days=direction)
        if anchor.weekday() < 5 and anchor != date(2025, 4, 18):
            left -= 1
    return anchor.isoformat()


def compute():
    price = D("23450")
    with localcontext() as c:
        c.prec = 115
        c.rounding = ROUND_HALF_EVEN
        rotations = [root("23450", theta) for theta in ("-180", "-90", "45", "90", "112.5", "180", "360")]
        assert [x["display"] for x in rotations] == ["23144.73","23297.12","23526.63","23603.38","23641.81","23757.27","24066.54"]
        assert rotations[3]["tickSnapped"] == "23603.40"
        assert rotations[3]["raw"].startswith("23603.3839283111")
        rotations += [root("100","90"), root("100","-90"), root("0.25","-180"), root("1","-180"),
                      root("100.005","0"), root("100.015","0"), root("0.00000098236","45","0.000001","0.75","0.00000001",10),
                      root("2345000","90","100","1","5",4), root("100","-90","4","2","0.25",3),
                      root("0.99999999999999999999999999999999999999999999999999","-180")]
        assert [rotations[i].get("display") for i in range(7,13)] == ["110.25","90.25",None,"0.00","100.00","100.02"]
        rows = []
        for divisor in (6,12,5):
            x=(price.sqrt() + 1/D(divisor).sqrt())**2
            rows.append(dict(divisor=divisor, raw=raw(x), display=fixed(x,2)))
        assert [v["display"] for v in rows] == ["23575.20","23538.50","23587.17"]
        ladder = [raw(price * (1+D("0.4")*D(offset))) for offset in ("-.04","-.02","-.012","0",".012",".02",".04")]
        assert ladder[5] == "23637.6"
        grid = [[shell(x,y) for x in range(-4,5)] for y in range(4,-5,-1)]
        fan = [raw(price + D("2.5") * a * 24 / t) for a,t in ((1,2),(1,1),(2,1))]
        bounds = [D("23000"),D("25000")]
        width = bounds[1]-bounds[0]
        r = dict(midpoint=fixed(bounds[0]+width/2,2),third=fixed(bounds[0]+width/3,2),bars=raw(width/10))
        session = civil_session(date(2025,4,17),1)
        return dict(version="graticule-oracle/1", rotation=rotations, divisor=rows, house=ladder, spiral=grid, fan=fan,
                    rootSteps=[raw((price.sqrt()+k)**2) for k in range(1,8)],ranges=r,
                    civil=(date(2026,10,2)+timedelta(days=144)).isoformat(),syntheticSession=session)


def check_lesson():
    """Independent closed-form reconstruction of the deliberately aligned BTC example."""
    price = D(68644)
    rotation = (price.sqrt() + D(180) / 180) ** 2
    root_step = (price.sqrt() + 1) ** 2
    fan = price + D('12.5') * 42
    midpoint = (D(69694) + price) / 2
    assert rotation == root_step == fan == midpoint == 69169
    assert rotation - D('69162.5') == D('6.50')
    assert fan + D('12.5') == D('69181.5')
    assert (date(2026, 1, 5) + timedelta(days=7)) == date(2026, 1, 12)
    assert (D('69085.20') * (1 + D('0.012') * D('0.65'))) == D('69624.06456')
    print('Core Seven example verified independently at the cursor and one bar later.')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write",action="store_true",help="deliberately update the checked-in acceptance vectors")
    args=parser.parse_args()
    check_lesson()
    expected=compute()
    if args.write:
        FILE.write_text(json.dumps(expected,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    if json.loads(FILE.read_text(encoding="utf-8")) != expected:
        raise SystemExit("Acceptance vector mismatch. Inspect the formula or prepare a versioned fixture change.")
    print(f"Verified {len(expected['rotation'])} rotations, three grids, seven root steps, the house ladder, 81 spiral cells, fan, range and calendar vectors with independent 115-digit arithmetic.")


if __name__ == "__main__":
    main()
