// I/O adapter for verify-seven.py. All reference arithmetic is outside the app.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rotation } from '../src/core.ts';
import { calendar, compareLevel, defaults, inverseAngle, readSeven } from '../src/seven.ts';

const { bars, minutes, rotations, inverse, studies } = JSON.parse(readFileSync(0, 'utf8'));
const market = { symbol: 'TEST/USD', q: '1', tick: '0.01' };
const tape = { bars, minutes, market };
const results = {
  rotations: rotations.map(([base, unit, multiplier, angle, ring, tick]) => {
    const r = readSeven({ ...tape, market: { ...market, tick } }, 0, {
      ...defaults(), base, unit, multiplier, angle, ring,
    });
    return [r.v, r.square];
  }),
  inverse: inverse.map(([price, target, unit, multiplier]) => {
    const angle = inverseAngle(price, target, unit, multiplier);
    assert.equal(rotation(price, String(angle), unit, multiplier).status, 'ok', 'inverse at ' + price);
    return angle;
  }),
  studies: studies.map(([
    base, scale, elapsed, direction, low, high, divisions, open, frame, offset, date, days, name,
  ]) => {
    const r = readSeven(tape, 0, {
      ...defaults(), base, scale, bars: elapsed, direction, low, high, divisions,
      open, frame, offset, date, days, name,
    });
    return {
      ladder: r.ladder.map((x) => x.raw),
      fans: r.fans,
      box: r.box,
      day: r.when,
      month: calendar(date, base, direction, 3)[0].date,
      year: calendar(date, base, direction, 4)[0].date,
      zones: calendar(date, base, direction, 5).map((x) => x.price),
      symbols: r.chars,
    };
  }),
  replay: bars.map((_, i) => {
    const settings = { ...defaults(), frame: '1D' };
    const r = readSeven(tape, i, settings);
    const prefix = { ...tape, bars: bars.slice(0, i + 1) };
    assert.deepEqual(r, readSeven(prefix, i, settings), 'physical truncation at ' + i);
    return {
      cutoff: new Date(r.cutoff).toISOString(),
      events: r.events,
      anchor: [r.a.at, r.a.known, r.a.kind, r.price, r.scale],
      fan: r.levels[4],
      midpoint: r.levels[5],
      opening: r.levels[0],
      wickDistance: compareLevel(r, 5).dist,
    };
  }),
};
process.stdout.write(JSON.stringify(results));
