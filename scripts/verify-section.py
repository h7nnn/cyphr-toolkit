#!/usr/bin/env python3
"""Check a CYPHR section against its exported observations, independently of the app."""
import argparse
from datetime import datetime, timedelta
from decimal import Decimal as D, DecimalException, localcontext
import json
from pathlib import Path
import sys

TOLERANCE = D("1e-11")
MAX_BYTES = 512 * 1024


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def number(value):
    require(type(value) in (str, int, D), "Expected a decimal")
    result = D(value)
    require(result.is_finite() and abs(result.adjusted()) <= 512, "Expected a bounded decimal")
    return result


def utc(value):
    require(isinstance(value, str) and value.endswith("Z"), "Expected a UTC instant")
    return datetime.fromisoformat(value[:-1] + "+00:00")


def check(record):
    require(record["model"] == "cyphr/close-field/1", "Unknown model")
    require(record["source"] in ("Kraken", "Synthetic lesson", "Local CSV"), "Unknown source")
    minutes = record["minutes"]
    require(type(minutes) is int and minutes in (1, 5, 15, 60, 240, 1440), "Invalid interval")
    step = timedelta(minutes=minutes)
    rows = record["observations"]
    require(isinstance(rows, list) and 2 <= len(rows) <= 230, "Invalid window")
    instants = [utc(row["timestamp"]) for row in rows]
    for i, stamp in enumerate(instants):
        require(not (stamp.second or stamp.microsecond or
                     (stamp.hour * 60 + stamp.minute) % minutes), "Off-grid candle")
        require(not i or stamp > instants[i - 1], "Out-of-order or duplicate candle")
    require(instants[-1] + step == utc(record["cutoff"]), "Incorrect cutoff")
    if "pinnedOpen" in record:
        require(utc(record["pinnedOpen"]) in instants, "Selected sample missing")
    lows = [number(row["low"]) for row in rows]
    highs = [number(row["high"]) for row in rows]
    closes = [number(row["close"]) for row in rows]
    for low, close, high in zip(lows, closes, highs):
        require(0 < low <= close <= high, "Close outside recorded range")
    tick = number(record["tick"])
    require(tick > 0 and number(record["quoteUnit"]) > 0, "Invalid tick or price scale")
    sigma = max(D("1.2"), D(len(rows)) * 32 / 1000)
    band = max(tick, (max(highs) - min(lows)) / 10)
    require(abs(number(record["timeWidth"]) - sigma) <= D("1e-14"), "Time width mismatch")
    require(number(record["priceWidth"]) == band, "Price width mismatch")
    level = record["level"]
    if level is not None:
        level = number(level)
    floor = max(D(0), min(lows) - 2 * band)
    visible = level is not None and floor <= level <= max(highs) + 2 * band
    section = level if visible else closes[-1]
    require(number(record["section"]) == section, "Wrong price selected for the section")

    # Sum in the original time and price units. No mesh, binary64, camera,
    # normalized depth or precomputed time weights enter the reference.
    max_error = D(0)
    for i, row in enumerate(rows):
        expected = sum(
            (-((D(i - j) / sigma) ** 2 + ((close - section) / band) ** 2) / 2).exp()
            for j, close in enumerate(closes)
        )
        error = abs(number(row["score"]) - expected)
        require(error <= TOLERANCE, f"Score mismatch at observation {i + 1}, error {error:.4E}")
        max_error = max(max_error, error)
    return len(rows), max_error


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("section", help="CYPHR-section.json or - to read JSON from stdin")
    args = parser.parse_args()
    try:
        if args.section == "-":
            raw = sys.stdin.buffer.read(MAX_BYTES + 1)
        else:
            with Path(args.section).open("rb") as stream:
                raw = stream.read(MAX_BYTES + 1)
        require(len(raw) <= MAX_BYTES, "Section file exceeds 512 KiB")
        record = json.loads(raw, parse_float=D)
        with localcontext() as ctx:
            ctx.prec = 64
            n, error = check(record)
        print(f"PASS {n} scores, largest absolute error {error:.4E}, tolerance {TOLERANCE}")
    except (OSError, KeyError, TypeError, ValueError, DecimalException, OverflowError, RecursionError) as exc:
        parser.exit(1, f"Section check failed. {exc}\n")


if __name__ == "__main__":
    main()
