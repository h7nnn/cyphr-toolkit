import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIntelligence,
  buildResearchPrompt,
  type IntelligenceFinding,
} from '../src/intelligence-engine';
import { calculate } from '../src/catalog';
import { sourceReadings } from '../src/atlas-sources';
import { FieldError } from '../src/core';
import { syntheticBars, type Bar, type Dataset } from '../src/data';

function tape(bars: Bar[]): Dataset {
  return {
    id: 'intelligence-fixture',
    name: 'Observed bars',
    source: 'local',
    symbol: 'TEST',
    unit: 'cents/bushel',
    timeframe: '1h',
    timezone: 'America/Chicago',
    adjustment: 'unadjusted',
    checksum: '',
    bars,
  };
}
function row(i: number, close: string, high = close, low = close, volume?: string): Bar {
  return {
    timestamp: new Date(Date.UTC(2024, 0, 8, 16 + i)).toISOString(),
    open: close,
    high,
    low,
    close,
    ...(volume === undefined ? {} : { volume }),
  };
}
function find(d: Dataset, end: number, id: IntelligenceFinding['id']): IntelligenceFinding {
  return buildIntelligence(d, end).findings.find((f) => f.id === id)!;
}
function receipt(f: IntelligenceFinding, key: string) {
  const cell = f.audit.find((row) => row.label === key);
  assert.ok(cell, key);
  return cell.value;
}

test('as-of report and exported ledger cannot observe a later bar', () => {
  const seed = syntheticBars('23450', 48);
  const prefix = tape(seed.slice(0, 31));
  const suffix = Object.defineProperty({}, 'close', {
    get() {
      throw new Error('A future bar was read');
    },
  }) as Bar;
  const withUnseen = tape([...prefix.bars, suffix]);
  const report = buildIntelligence(prefix, 30);
  assert.deepEqual(buildIntelligence(withUnseen, 30), report);
  assert.deepEqual(buildIntelligence(tape(seed), 30), report);
  const prompt = buildResearchPrompt(report);
  assert.equal(buildResearchPrompt(buildIntelligence(withUnseen, 30)), prompt);
  assert.ok(prompt.includes(prefix.bars[30].timestamp));
  assert.ok(!prompt.includes(seed[31].timestamp));
  assert.equal(report.observedBars, 31);
  assert.equal(report.findings.length, 5);
});

test('flat and fractional ranges preserve raw precision, arithmetic midpoint and earliest timestamp on ties', () => {
  const d = tape([
    row(0, '0.000003', '0.000004', '0.000001'),
    row(1, '0.0000025', '0.000004', '0.000001'),
  ]);
  const report = buildIntelligence(d, 1);
  assert.deepEqual(report.range, {
    low: '0.000001',
    high: '0.000004',
    span: '0.000003',
    midpoint: '0.0000025',
    positionPct: '50',
    lowIndex: 0,
    highIndex: 0,
  });
  const flat = buildIntelligence(tape([row(0, '0')]), 0);
  assert.equal(flat.range.positionPct, null);
  assert.equal(flat.findings[0].status, 'partial');
  assert.equal(flat.findings[0].methodInputs, undefined);
  assert.equal(flat.findings.find((f) => f.id === 'price-time')!.status, 'unavailable');
});

test('strict close swings first become known at i plus two and tied neighbours disqualify an extreme', () => {
  const d = tape(['10', '11', '14', '12', '11', '13'].map((v, i) => row(i, v)));
  assert.equal(find(d, 3, 'confirmed-swing').status, 'unavailable');
  const f = find(d, 4, 'confirmed-swing');
  assert.equal(receipt(f, 'Pivot close'), '14');
  assert.ok(receipt(f, 'Pivot occurred').startsWith('bar 3 ·'));
  assert.ok(receipt(f, 'Confirmation available').startsWith('bar 5 ·'));
  assert.equal(receipt(f, 'First eligible subsequent bar'), 'bar 6');
  const tied = tape(['10', '11', '14', '14', '11'].map((v, i) => row(i, v)));
  assert.equal(find(tied, 4, 'confirmed-swing').value, 'No strict pivot');
});

test('five prior reported volumes, missing quantity, observed zero and zero denominators remain distinct', () => {
  const d = tape(['1', '2', '3', '4', '5', '9'].map((v, i) => row(i, '4', '6', '2', v)));
  assert.equal(find(d, 4, 'participation').status, 'unavailable');
  const original = find(d, 5, 'participation');
  assert.equal(receipt(original, 'Mean of five prior volumes'), '3');
  assert.equal(receipt(original, 'Volume divided by mean'), '3');
  assert.equal(receipt(original, 'Price span divided by mean'), '1');
  const currentZero = tape(d.bars.map((b, i) => (i === 5 ? { ...b, volume: '0' } : b)));
  assert.equal(receipt(find(currentZero, 5, 'participation'), 'Volume divided by mean'), '0');
  const missing = tape(d.bars.map((b, i) => (i === 3 ? { ...b, volume: undefined } : b)));
  const partial = find(missing, 5, 'participation');
  assert.equal(partial.status, 'partial');
  assert.equal(receipt(partial, 'Prior volume coverage'), '4/5');
  assert.match(receipt(partial, 'Volume divided by mean'), /coverage/i);
  const none = tape(d.bars.map((b) => ({ ...b, volume: '0' })));
  assert.match(receipt(find(none, 5, 'participation'), 'Volume divided by mean'), /zero prior/i);
});

test('known OHLC levels must be eligible before a retest; a jump across a level records a gap', () => {
  const d = tape([
    row(0, '9'),
    row(1, '10'),
    row(2, '13'),
    row(3, '11'),
    row(4, '10'),
    row(5, '14', '14.5', '13.5'),
    row(6, '13', '14', '12.5'),
  ]);
  assert.equal(find(d, 4, 'prior-extremes').value, 'No eligible level');
  const open = find(d, 5, 'prior-extremes');
  assert.equal(open.value, 'Window open');
  assert.ok(receipt(open, 'High gap through price').startsWith('bar 6 ·'));
  const touched = find(d, 6, 'prior-extremes');
  assert.equal(touched.value, 'Retested on bar 7');
  assert.ok(receipt(touched, 'High first overlap').startsWith('bar 7 ·'));
});

test('two adjacent measured rates count observed intervals, including when timestamps are unevenly spaced', () => {
  const d = tape(['10', '11', '13', '12', '9'].map((x, i) => row(i === 4 ? 32 : i, x)));
  const movement = find(d, 4, 'price-time');
  assert.equal(receipt(movement, 'Earlier signed change'), '3');
  assert.equal(receipt(movement, 'Later signed change'), '-4');
  assert.equal(receipt(movement, 'Earlier rate'), '1.5 cents/bushel/bar');
  assert.equal(receipt(movement, 'Later rate'), '-2 cents/bushel/bar');
  assert.deepEqual(movement.methodInputs, {
    inputSource: 'attached study only',
    volumeUnit: 'reported units',
    startA: '1',
    endA: '3',
    startB: '3',
    endB: '5',
  });
});

test('every ready finding reopens with its actual numerical inputs against the observed prefix', () => {
  const d = tape(syntheticBars('23450', 80));
  const end = 63;
  const report = buildIntelligence(d, end);
  const context = {
    bars: d.bars.slice(0, end + 1),
    datasetId: d.id,
    zone: d.timezone,
    symbol: d.symbol,
    unit: d.unit,
  };
  for (const f of report.findings) {
    assert.ok(
      sourceReadings.some((r) => r.id === f.sourceId),
      f.sourceId,
    );
    assert.ok(f.methodInputs, f.id);
    const instrument = calculate(f.methodId, f.methodInputs!, context);
    const rows = instrument.rawRows;
    if (f.id === 'range-position')
      assert.equal(rows.find((row) => row[1] === 'Midpoint')![2], report.range.midpoint);
    else if (f.id === 'confirmed-swing') {
      const pivot = rows.filter((r) => r[0].startsWith('Confirmed')).at(-1)!;
      assert.equal(receipt(f, 'Pivot close'), pivot[4]);
      assert.ok(receipt(f, 'Confirmation available').includes(pivot[5]));
    } else if (f.id === 'participation')
      assert.equal(receipt(f, 'Volume divided by mean'), instrument.metadata!.volumeRatio);
    else if (f.id === 'prior-extremes') {
      const level = rows.find((r) => r[0] === 'high' && r[2] === '23504.2')!;
      assert.equal(f.value, 'Retested on bar ' + (Number(level[9]) + 1));
    } else {
      const rate = rows.find((r) => r[0].startsWith('Signed rate'))!;
      assert.equal(receipt(f, 'Later rate'), rate[2] + ' ' + d.unit + '/bar');
    }
  }
});

test('invalid cursors fail closed and the brief quotes imported labels and their source', () => {
  const d = tape([row(0, '-1', '2', '-2')]);
  for (const end of [-1, 1, Infinity, NaN, 0.4]) {
    assert.throws(
      () => buildIntelligence(d, end),
      (e: unknown) => e instanceof FieldError && e.field === 'endIndex',
    );
  }
  assert.throws(
    () => buildIntelligence(tape([]), 0),
    (e: unknown) => e instanceof FieldError && e.field === 'dataset',
  );
  const name = 'Line one\n# imported heading ' + String.fromCharCode(96);
  const report = buildIntelligence({ ...d, source: 'synthetic', name }, 0);
  const prompt = buildResearchPrompt(report);
  assert.ok(prompt.includes('\\n# imported heading \\u0060'));
  assert.ok(prompt.includes('"origin":"synthetic"'));
  for (const f of report.findings) assert.ok(prompt.includes(f.sourceUrl));
});
