#!/usr/bin/env python3
"""Recount the paired +90° experiment's windows, levels and touches from exported OHLC."""
import argparse
from datetime import datetime, timedelta
from fractions import Fraction as F
import json
from math import isqrt
from pathlib import Path
import re
import sys

MASK = 2**32 - 1
SEEDS = [13, 97, 211, 431, 719, 1019, 1301, 1699, 2017, 2371, 2713, 3167, 3541, 3989, 4409, 4861]
LIMIT = 64 * 1024 * 1024


def require(ok, message):
    if not ok:
        raise ValueError(message)


def price(s):
    require(isinstance(s, str) and len(s) <= 1026 and re.fullmatch(r'-?[0-9]+(?:\.[0-9]+)?', s),
            'Expected a fixed-point price')
    return F(s)


def fields(row, location, **expected):
    for key, value in expected.items():
        actual = row[key]
        if isinstance(value, F):
            actual = price(actual)
        require(actual == value and type(actual) is type(value), f'{location}, {key} disagrees')


def rotate(p, q, tick, quarter_steps):
    """Round a +45°, +90° or +135° price directly in tick coordinates.

    Write the tick index as a + sqrt(b). Its floor is the sum of the
    two floors or one larger. All branch decisions are rational.
    """
    shift = F(quarter_steps, 4)
    a = (p + q * shift**2) / tick
    b = 4 * shift**2 * p * q / tick**2
    k = a // 1 + isqrt(b // 1)
    k += (k + 1 - a)**2 <= b
    if quarter_steps == 3:
        return k
    if quarter_steps == 1:
        return k + (k < a or (k - a)**2 != b)
    distance = k + F(1, 2) - a
    return k + (distance < 0 or distance**2 < b or (distance**2 == b and k % 2 == 1))


def trace_price(p, q):
    # a <= a + sqrt(pq) <= 2a. One comparison decides whether the
    # price crosses the next decade, hence the 50-digit trace quantum.
    a = p + q / 4
    e = len(str(a.numerator)) - len(str(a.denominator))
    if a < F(10)**e:
        e -= 1
    if (F(10)**(e + 1) - a)**2 <= p * q:
        e += 1
    step = F(10)**(e - 49)
    return step * rotate(p, q, step, 2)


def draw(seed, timestamp, low, high):
    """FNV-1a and Mulberry32, unsigned words in big-endian order."""
    width = high - low
    if not width:
        return low
    state = 2166136261
    for octet in f'{seed}/{timestamp}'.encode('ascii'):
        state = ((state ^ octet) * 16777619) & MASK
    bits = width.bit_length()
    while True:
        candidate = 0
        for _ in range((bits + 31) // 32):
            state = (state + 0x6D2B79F5) & MASK
            x = ((state ^ (state >> 15)) * (state | 1)) & MASK
            x ^= (x + (x ^ (x >> 7)) * (x | 61)) & MASK
            candidate = (candidate << 32) | (x ^ (x >> 14))
        candidate %= 1 << bits
        if candidate <= width:
            return low + candidate


def partitions(n, h, local):
    if not n:
        return []
    if not local:
        return [dict(id=1, train=None, validation=None, test=[0, n - 1])]
    validation = max(h + 1, 12 * n // 100)
    start = max(n // 2, 2 * h + validation + 1)
    if start >= n:
        return []
    count = min(3, max(1, (n - start) // (h + 1)))
    cuts = [start + (n - start) * i // count for i in range(count + 1)]
    return [dict(id=i + 1, train=[0, a - 2*h - validation - 1],
                 validation=[a - h - validation, a - h - 1], test=[a, b - 1])
            for i, (a, b) in enumerate(zip(cuts, cuts[1:]))]


def windows(folds, rule, h, cadence, bars, times):
    pivot = rule != 'bar-close'
    for fold in folds:
        first, end = fold['test']
        earliest = first
        for known in range(first, end + 1):
            if known < earliest:
                continue
            anchor = known - 2 if pivot else known
            left = known - 4 if pivot else known
            if pivot:
                if left < 0:
                    continue
                closes = [b[3] for b in bars[left:known + 1]]
                if None in closes:
                    continue
                extreme = (max if rule == 'confirmed-high' else min)(closes)
                if closes[2] != extreme or closes.count(extreme) != 1:
                    continue
            last = known + h
            earliest = last + 1
            reason = None
            if None in bars[anchor] or None in bars[known]:
                reason = 'Missing anchor observation'
            elif bars[anchor][3] <= 0:
                reason = 'Anchor outside price domain'
            elif last > end:
                reason = 'Incomplete forward horizon at fold end'
            else:
                for k in range(left, last + 1):
                    if None in bars[k]:
                        reason = 'Missing pivot OHLC' if k <= known else 'Missing forward OHLC'
                        break
                    if k != left and cadence and times[k] - times[k-1] != cadence:
                        reason = 'Missing bar on declared cadence'
                        break
            yield dict(fold=fold['id'], anchorIndex=anchor, knownIndex=known,
                       firstIndex=known + 1, lastIndex=last, exclusion=reason)


def observe(level, margin, prior, candles):
    lo, hi = level * (1 - margin), level * (1 + margin)
    touches, gaps, distances = [], [], []
    for i, (opening, low, high, close) in enumerate(candles, 1):
        distances.append(max(F(0), low - level, level - high))
        if max(low, lo) <= min(high, hi):
            touches.append(i)
        elif min(prior, opening) < lo and max(prior, opening) > hi:
            gaps.append(i)
        prior = close
    return dict(firstTouch=next(iter(touches), None), touchBars=touches,
                gapBars=gaps, minDistance=min(distances))


def delta(row, name, numerator, n):
    if not n:
        require(row[name] is None, f'{name} must be null')
    else:
        require(abs(F(row[name]) - 100 * F(numerator, n)) <= F(1, 10**12),
                f'{name} differs by more than 1e-12 percentage points')


def check(record):
    fields(record, 'record', schema='cyphr.evidence/1')
    d, m, result = record['dataset'], record['manifest'], record['result']
    kind = d['kind']
    require(kind in ('control-higher', 'tie', 'walk-forward'), 'Unknown dataset kind')
    require(m['version'] in ('paired-rotation-1.0.0', 'paired-rotation-1.1.0'), 'Unknown version')
    fields(m, 'manifest', schema='cyphr.experiment/1',
           method='continuous-root-rotation', methodVersion='root-rotation/1',
           methodAngle='90', quoteMultiplier='1', toleranceMode='percent', evidenceKind=kind)
    settings = m['settings']
    rule, horizon = settings['anchorRule'], settings['horizon']
    require(rule in ('bar-close', 'confirmed-high', 'confirmed-low'), 'Unknown anchor rule')
    if rule != 'bar-close':
        require('All five pivot bars' in m['eligibility'], 'Earlier pivot contract. Reopen in CYPHR.')
    require(type(horizon) is int and 1 <= horizon <= 365, 'Invalid horizon')
    q, tick = price(settings['q']), price(settings['tick'])
    margin = price(settings['tolerancePct']) / 100
    seed = settings['seed']
    require(q > 0 and tick > 0 and margin >= 0, 'Invalid quote, tick or tolerance')
    require(type(seed) is int and 0 <= seed <= MASK, 'Invalid fixed seed')
    fields(m['comparator'], 'comparator', fixedSeed=seed, angles=['45', '135'],
           grid=settings['tick'], ensembleSeeds=SEEDS, prng='Mulberry32 / 1 + FNV-1a seed derivation / 1')
    cadence = None
    if settings['expectedStepMinutes']:
        ms = price(settings['expectedStepMinutes']) * 60000
        require(ms > 0 and ms.denominator == 1, 'Cadence must resolve to positive whole milliseconds')
        cadence = timedelta(milliseconds=int(ms))
    bars, times = [], []
    for row in d['bars']:
        stamp = row['timestamp']
        require(isinstance(stamp, str) and stamp.endswith('Z'), 'Expected UTC opening times')
        instant = datetime.fromisoformat(stamp[:-1] + '+00:00')
        require(not times or times[-1] < instant, 'Unordered timestamps')
        times.append(instant)
        bar = tuple(price(row[key]) if row[key] is not None else None
                    for key in ('open', 'low', 'high', 'close'))
        opening, low, high, close = bar
        if low is not None and high is not None:
            require(low <= high and all(low <= p <= high for p in (opening, close) if p is not None),
                    f'Unordered OHLC at {stamp}')
        bars.append(bar)
    folds = partitions(len(bars), horizon, kind == 'walk-forward')
    fields(m, 'manifest', folds=folds)
    totals = [dict(id=f['id'], eligible=0, excluded=0, methodTouches=0, twinTouches=0)
              for f in folds]
    by_seed = [0] * len(SEEDS)
    differences = [(set(), set()) for _ in folds]
    counted = list(windows(folds, rule, horizon, cadence, bars, times))
    require(len(counted) == len(record['windows']) == len(result['events']), 'Window count mismatch')
    gaps = discordant = 0
    for index, w in enumerate(counted):
        label = f'Window {index + 1}'
        fields(record['windows'][index], label, id=index + 1, **w)
        event = result['events'][index]
        fold = totals[w['fold'] - 1]
        anchor = d['bars'][w['anchorIndex']]
        stamp = anchor['timestamp']
        fields(event, label, id=index + 1, fold=w['fold'], anchor=anchor['close'], timestamp=stamp)
        reason = w['exclusion']
        if not reason:
            p = bars[w['anchorIndex']][3]
            left, right = rotate(p, q, tick, 1), rotate(p, q, tick, 3)
            if left > right:
                reason = 'No admissible comparator tick'
        fields(event, label, exclusion=reason)
        if reason:
            fold['excluded'] += 1
            fields(event, label, method=None, twin=None, methodRaw=None, methodLevel=None,
                   twinLevel=None, bandLow=None, bandHigh=None, ensembleTouches=0,
                   unresolvedOrder=False)
            continue
        raw = event['methodRaw']
        require(isinstance(raw, str) and len(raw) <= 128 and
                re.fullmatch(r'[0-9]+(?:\.[0-9]+)?(?:e[+-]?[0-9]{1,3})?', raw) and
                F(raw) == trace_price(p, q), f'{label}, methodRaw disagrees')
        target = tick * rotate(p, q, tick, 2)
        twin = tick * draw(seed, stamp, left, right)
        fields(event, label, methodLevel=target, twinLevel=twin, bandLow=tick*left, bandHigh=tick*right)
        future = bars[w['firstIndex']:w['lastIndex'] + 1]
        prior = bars[w['knownIndex']][3]
        a, b = (observe(level, margin, prior, future) for level in (target, twin))
        fields(event['method'], label + ' method', **a)
        fields(event['twin'], label + ' twin', **b)
        hit_a, hit_b = a['firstTouch'] is not None, b['firstTouch'] is not None
        gaps += len(a['gapBars']) + len(b['gapBars'])
        discordant += hit_a != hit_b
        n_hits = 0
        for j, alternative in enumerate(SEEDS):
            level = tick * draw(alternative, stamp, left, right)
            if any(low <= level * (1 + margin) and high >= level * (1 - margin)
                   for _, low, high, _ in future):
                by_seed[j] += 1
                n_hits += 1
        fields(event, label, ensembleTouches=n_hits,
               unresolvedOrder=hit_a and a['firstTouch'] == b['firstTouch'])
        fixed, ensemble = differences[w['fold'] - 1]
        fixed.add(hit_a - hit_b)
        ensemble.add(hit_a * len(SEEDS) - n_hits)
        fold['eligible'] += 1
        fold['methodTouches'] += hit_a
        fold['twinTouches'] += hit_b
    n, method, twin = (sum(f[key] for f in totals)
                       for key in ('eligible', 'methodTouches', 'twinTouches'))
    fields(result, 'Results', eligible=n, excluded=len(counted)-n, gaps=gaps, discordant=discordant,
           methodTouches=method, twinTouches=twin, foldResults=totals)
    if m['version'] == 'paired-rotation-1.1.0':
        fields(m['uncertainty'], 'uncertainty', version='paired-stationary-block/2')
        if all(len(fixed) < 2 for fixed, _ in differences):
            fields(result, 'No fixed-pair variation', interval95=None)
        if all(len(ensemble) < 2 for _, ensemble in differences):
            fields(result, 'No ensemble variation', ensembleInterval95=None,
                   holmAdjustedP=None, status='Insufficient data')
    delta(result, 'differencePP', method - twin, n)
    delta(result, 'ensembleDifferencePP', method - F(sum(by_seed), len(SEEDS)), n)
    require(len(result['ensemble']) == len(SEEDS), 'Unexpected ensemble size')
    for experiment, expected_seed, count in zip(result['ensemble'], SEEDS, by_seed):
        fields(experiment, f'Comparator seed {expected_seed}', seed=expected_seed, touches=count)
        delta(experiment, 'differencePP', method - count, n)
    return (f'PASS {kind} / {rule}, {n} eligible, {len(counted)-n} excluded, '
            f'{method} method and {twin} fixed touches, {len(SEEDS)} comparator seeds')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file', help='Export experiment JSON or - for standard input')
    args = parser.parse_args()
    try:
        if args.file == '-':
            raw = sys.stdin.buffer.read(LIMIT + 1)
        else:
            with Path(args.file).open('rb') as stream:
                raw = stream.read(LIMIT + 1)
        require(len(raw) <= LIMIT, 'Record exceeds 64 MiB')
        print(check(json.loads(raw)))
    except (ValueError, KeyError, TypeError, OSError, ArithmeticError, RecursionError) as exc:
        parser.exit(1, f'Evidence audit failed. {exc}\n')


if __name__ == '__main__':
    main()
