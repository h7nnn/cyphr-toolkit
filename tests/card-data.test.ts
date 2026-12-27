import assert from 'node:assert/strict';
import test from 'node:test';
import { sevenCard } from '../src/card-data';
import { studyCard } from '../src/exports';
import { gold } from '../src/live-feed';
import { snapshot } from '../src/model';
import { defaults, example, ids, readSeven, type Setup } from '../src/seven';
import { newStudy } from '../src/store';

function card(t: number, setup: Partial<Setup> = {}) {
  const o = { ...defaults(), ...setup };
  return sevenCard(readSeven(example(), 74, o), o, t, 'Selected candle');
}

test('all seven exports are frozen at the same cutoff, with a single selected row', () => {
  for (const [t, id] of ids.entries()) {
    const result = card(t);
    assert.equal(result.method, id);
    assert.match(result.source, /Synthetic/);
    assert.match(result.subtitle, /BTC\/USD.*4H.*2026-01-12 04:00 UTC/);
    assert.equal(result.facts.length, 3);
    assert.ok(result.rows!.every((row) => row.length === result.columns!.length));
    const selected = result.rows![result.highlight!];
    assert.ok(selected);
    if (t !== 6) assert.ok(selected.includes(result.reading));
  }
});

test('manual root inputs, zero boundary, out-of-domain and tick ties stay distinct', () => {
  const custom = card(1, { base: '100', angle: 22.5 });
  assert.equal(custom.reading, '102.52');
  assert.equal(custom.rows![custom.highlight!][0], '+22.5°');
  assert.match(custom.facts[0][0], /Manual/);
  assert.equal(card(3, { base: '1', ring: -1 }).reading, '0.00');
  const invalid = card(3, { base: '0.25', ring: -1 });
  assert.match(invalid.reading, /Outside/);
  assert.ok(invalid.rows![invalid.highlight!].includes(invalid.reading));
  // A 90° turn from 100 produces 110.25. The 0.1 lesson tick uses half-even.
  const tie = card(1, { angle: 90, base: '100' });
  assert.deepEqual(tie.rows![tie.highlight!], ['+90°', '110.25', '110.20']);
});

test('root step, opening ladder, descending calibrated fan and divided range', () => {
  const spiral = card(3);
  assert.deepEqual(spiral.rows![spiral.highlight!], ['+1', '+180°', '69,169.00']);
  const ladder = card(0, { open: '100', frame: '1D', tier: 6 });
  assert.deepEqual(ladder.rows![ladder.highlight!], ['Upper 3', '+4%', '104.00']);
  const fan = card(4, { base: '100', scale: '2', direction: -1, bars: '3', ratio: 4 });
  assert.deepEqual(fan.rows![fan.highlight!], ['2×1', '−4', '88.00']);
  const range = card(5, { low: '100', high: '220', divisions: 3, fraction: 2 });
  assert.equal(range.reading, '180.00');
  const unavailable = card(5, { low: '99999' });
  assert.equal(unavailable.reading, 'Unavailable');
  assert.equal(unavailable.rows!.length, 0);
  assert.equal(unavailable.highlight, undefined);
});

test('adhoc date and symbolic reductions keep their own units', () => {
  const date = card(2, { days: 1, date: '2024-02-28' });
  assert.equal(date.reading, '2024-02-29');
  assert.equal(date.unit, 'UTC');
  assert.equal(date.rows![date.highlight!][0], '+1 day');
  const symbol = card(6, { name: 'KR' });
  assert.deepEqual(symbol.rows![symbol.highlight!], ['Reduction', '11', '4']);
  assert.equal(symbol.reading, '11 / 4');
  assert.doesNotMatch(symbol.unit, /USD/);
});

test('manual precision, tiny prices and unavailable levels do not become spurious zeros', () => {
  const o = defaults();
  const tape = example();
  const first = readSeven(tape, 0, o);
  assert.equal(sevenCard(first, o, 4, '').reading, 'Unavailable');
  assert.equal(card(3, { base: '0.0000000000000001', ring: 0 }).reading, '0.0000000000000001');
  const extreme = card(3, { base: '9999999999999999.9999999999999999', ring: 0 });
  assert.match(extreme.reading, /^≈/);
  const revised = { ...o, frame: '1W' };
  const missing = sevenCard(readSeven(tape, 0, revised), revised, 0, '');
  assert.equal(missing.reading, 'Unavailable');
  assert.deepEqual(missing.rows, []);
  assert.equal(missing.highlight, undefined);
});

test('a Core export cannot leak Deriv data and local filenames are safe', () => {
  const tape = example();
  const o = defaults();
  const restricted = readSeven({ ...tape, market: gold }, 74, o);
  assert.throws(() => sevenCard(restricted, o, 3, ''), /setup/);
  const local = readSeven(
    {
      ...tape,
      demo: false,
      market: {
        pair: '../A/B',
        symbol: 'A/B',
        unit: 'points',
        venue: 'Local CSV',
        q: '1',
        tick: '0.125',
        adjustment: 'none',
        gaps: 0,
        total: 96,
      },
    },
    74,
    o,
  );
  const exported = sevenCard(local, o, 3, '');
  assert.match(exported.source, /Local CSV/);
  assert.match(exported.fingerprint, /0\.125/);
  assert.doesNotMatch(exported.filename, /[/.]/);
});

test('workspace cards select the active construction, with independent copies of exported rows', () => {
  const study = newStudy('Manual', 'manual');
  for (const method of ['rotation', 'fan']) {
    study.method = method;
    const s = snapshot(study);
    const result = studyCard(study, s);
    assert.equal(result.method, method);
    assert.equal(result.highlight, method === 'rotation' ? 2 : 1);
    assert.match(result.source, /Manual/);
    assert.deepEqual(result.rows, s.rows);
    s.rows[result.highlight!][0] = 'changed';
    assert.notEqual(result.rows![result.highlight!][0], 'changed');
  }
});

import { pageIndex, pageSize, tableColumns, tableView } from '../src/card-model';
test('card pages cover the ledger exactly once and open to the selected row', () => {
  for (const t of [0, 1, 2, 3, 4, 5, 6]) {
    const c = card(t);
    for (const shape of ['landscape', 'portrait', 'square'] as const) {
      const size = pageSize(c, shape);
      assert.ok(size >= 1 && size <= (shape === 'square' ? 7 : 9));
      const pages = [...Array(Math.ceil(c.rows!.length / size))].map((_, page) => {
        const from = pageIndex(c, shape, { page }) * size;
        return c.rows!.slice(from, from + size);
      });
      assert.deepEqual(pages.flat(), c.rows);
      assert.ok(pages[pageIndex(c, shape, {})].includes(c.rows![c.highlight!]));
      assert.equal(pageIndex(c, shape, { page: 99999 }), pages.length - 1);
      assert.equal(pageIndex(c, shape, { page: -1 }), 0);
    }
  }
});
test('Workspace card omits duplicate raw traces without altering reproduction data', () => {
  const st = newStudy('Manual', 'manual');
  for (const method of ['rotation', 'fan']) {
    st.method = method;
    const s = snapshot(st),
      c = studyCard(st, s);
    assert.deepEqual(
      tableColumns(c).map((x) => x.i),
      method === 'rotation' ? [0, 1, 3] : [0, 1, 2, 3],
    );
    assert.deepEqual(c.rows, s.rows);
    assert.ok(tableView(c, {}));
    assert.ok(!tableView(c, { view: 'chart' }));
  }
});
