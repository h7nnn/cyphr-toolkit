import test from 'node:test';
import assert from 'node:assert/strict';
import { Decimal } from '../src/core';
import { methods } from '../src/catalog';
import { type Bar } from '../src/data';
import {
  byPair,
  benchmarkFor,
  cachePayload,
  ending,
  fresh,
  intervals,
  lastTrade,
  marketDataset,
  markets,
  observedWindow,
  readOHLC,
  restoreTape,
  uninterrupted,
  type MarketTape,
} from '../src/live-feed';
import { anchorTimeline, analyzeMarket, walkForward, type Anchor } from '../src/live-analysis';
import { runLive } from '../src/live-job';
import { freezeMarketStudy } from '../src/live-study';
import { portable, reopen } from '../src/exports';
import { snapshot, values } from '../src/model';
import { tapeChart } from '../src/live-chart';

const base = Date.UTC(2026, 9, 1);
const closePath = [12, 13, 15, 14, 11, 8, 9, 12, 15, 20, 16, 13, 9, 6, 10, 14, 13, 16, 12, 10];
function tape(pair = 'XBTUSD', n = 80, minutes = 15) {
  const m = byPair(pair)!,
    step = minutes * 60000,
    fx = m.group === 'FX';
  const levels = Array.from({ length: n + 1 }, (_, i) =>
    new Decimal(fx ? '1.08' : '950').plus(
      new Decimal(closePath[i % closePath.length] + Math.floor(i / closePath.length)).times(
        fx ? '0.0001' : '1',
      ),
    ),
  );
  const rows = levels.map((v, i) => {
    const open = levels[Math.max(0, i - 1)],
      pad = fx ? '0.00001' : '0.1';
    return [
      (base + i * step) / 1000,
      open.toString(),
      Decimal.max(v, open).plus(pad).toString(),
      Decimal.min(v, open).minus(pad).toString(),
      v.toString(),
      v.toString(),
      String(i % 9),
      i % 9,
    ];
  });
  return readOHLC(
    { error: [], result: { [pair]: rows, last: 0 } },
    m,
    minutes,
    base + n * step + 1000,
  );
}
function bars(closes: number[]): Bar[] {
  return closes.map((v, i) => ({
    timestamp: new Date(base + i * 60000).toISOString(),
    open: String(v),
    high: String(v + 1),
    low: String(Math.max(0.1, v - 1)),
    close: String(v),
    volume: '1',
  }));
}

test('selection is closed over eleven instruments, six intervals and a distinct comparable market', () => {
  assert.equal(markets.length, 11);
  assert.equal(markets.filter((m) => m.group === 'FX').length, 7);
  assert.deepEqual(intervals, [1, 5, 15, 60, 240, 1440]);
  assert.equal(new Set(markets.map((m) => m.pair)).size, 11);
  for (const m of markets) {
    assert.notEqual(benchmarkFor(m).pair, m.pair);
    assert.equal(benchmarkFor(m).group, m.group);
  }
  assert.equal(byPair('USDJPY')!.q, '0.01');
  assert.equal(byPair('EURUSD')!.tick, '0.00001');
});

test('venue reader holds the last row out of history even when the delivery is delayed', () => {
  const t = tape(),
    m = byPair(t.pair)!,
    v = cachePayload(t);
  const replay = readOHLC(v.response, m, t.minutes, t.receivedAt + 86400000);
  assert.deepEqual(replay.bars, t.bars);
  assert.equal(replay.forming.timestamp, t.forming.timestamp);
  assert.equal(t.bars.length, 80);
  assert.equal(ending(t.bars.at(-1)!, 15), Date.parse(t.forming.timestamp));
  assert.equal(fresh(t, t.receivedAt), true);
  assert.equal(fresh(replay, replay.receivedAt), false);
  assert.equal(fresh(t, t.receivedAt + 101000), false);
});
test('a Kraken candle cannot close even one millisecond after receipt', () => {
  const t = tape(),
    market = byPair(t.pair)!,
    { response } = cachePayload(t),
    close = Date.parse(t.forming!.timestamp);
  assert.throws(() => readOHLC(response, market, 15, close - 1), /ahead/);
  assert.throws(() => readOHLC(response, market, 15, NaN), /clock|receipt/);
  assert.deepEqual(readOHLC(response, market, 15, close).bars, t.bars);
});
test('freshness requires the latest completed interval and a valid receipt', () => {
  const t = tape('XBTUSD', 2, 1),
    close = base + 120000;
  assert.equal(fresh(t, close + 59999), true);
  assert.equal(fresh(t, close + 60000), false);
  assert.equal(fresh(t, t.receivedAt - 1), false);
  assert.equal(fresh({ ...t, receivedAt: close - 1 }, close), false);
  assert.equal(fresh({ ...t, bars: [] }, t.receivedAt), false);
});
test('saved Kraken bars retain their interval even when all opens also fit a shorter grid', () => {
  const t = tape('XBTUSD', 3, 15),
    market = byPair(t.pair)!,
    saved = cachePayload(t);
  assert.equal(restoreTape(saved, market, 5), undefined);
  assert.deepEqual(restoreTape(saved, market, 15), t);
  const legacy = { receivedAt: saved.receivedAt, response: saved.response };
  assert.deepEqual(restoreTape(legacy, market, 15), t);
});
test('a cached snapshot received in the future stays unavailable', () => {
  const t = tape('XBTUSD', 3, 15),
    market = byPair(t.pair)!,
    saved = cachePayload(t);
  assert.equal(restoreTape({ ...saved, receivedAt: Date.now() + 4000 }, market, 15), undefined);
});
test('bad pair, clock, ordering, price bounds, precision, oversized history and corrupt cache are rejected', () => {
  const t = tape(),
    m = byPair(t.pair)!,
    v = cachePayload(t),
    make = (f: (rows: unknown[][]) => void) => {
      const copy = structuredClone(v.response);
      f(copy.result[m.pair]);
      return () => readOHLC(copy, m, 15, t.receivedAt);
    };
  assert.throws(
    make((r) => {
      r[0][1] = 'NaN';
    }),
  );
  assert.throws(
    make((r) => {
      r[0][2] = '1';
    }),
  );
  assert.throws(
    make((r) => {
      r[0][6] = '-1';
    }),
  );
  assert.throws(
    make((r) => {
      r[0][6] = '0.001234567890123456789';
    }),
  );
  assert.throws(
    make((r) => {
      r[1][0] = r[0][0];
    }),
  );
  assert.throws(
    make((r) => {
      r[0][0] = Number(r[0][0]) + 4;
    }),
  );
  assert.throws(
    make((r) => {
      r.push(...Array(730).fill(r[0]));
    }),
  );
  assert.throws(
    make((r) => {
      r.splice(1);
    }),
  );
  assert.throws(() => readOHLC(v.response, byPair('EURUSD')!, 15, t.receivedAt), /another market/);
  assert.throws(() => readOHLC(v.response, m, 15, base), /ahead/);
  assert.equal(
    restoreTape({ receivedAt: Date.now() + 100000, response: v.response }, m, 15),
    undefined,
  );
  assert.deepEqual(restoreTape(v, m, 15), t);
});
test('trade ticks require the chosen market and a past venue timestamp, retaining the newest valid entry', () => {
  const ts = (i: number) => new Date(base + i * 1000).toISOString();
  const msg = {
    channel: 'trade',
    type: 'snapshot',
    data: [
      { symbol: 'BTC/USD', price: 123, timestamp: ts(7) },
      { symbol: 'ETH/USD', price: 456, timestamp: ts(8) },
      { symbol: 'BTC/USD', price: 100, timestamp: ts(2) },
      { symbol: 'BTC/USD', price: 999, timestamp: ts(90) },
    ],
  };
  assert.deepEqual(lastTrade(msg, 'BTC/USD', base + 9000), { price: '123', at: base + 7000 });
  assert.equal(lastTrade({ ...msg, channel: 'heartbeat' }, 'BTC/USD', base + 9000), undefined);
});
test('Kraken ticks reject future and impossible timestamps without losing valid subsecond trades', () => {
  const message = (timestamp: string) => ({
    channel: 'trade',
    type: 'update',
    data: [{ symbol: 'BTC/USD', price: 123, timestamp }],
  });
  assert.equal(lastTrade(message('2026-10-01T00:00:00.001Z'), 'BTC/USD', base), undefined);
  assert.equal(lastTrade(message('2026-10-01T00:00:00.000001Z'), 'BTC/USD', base), undefined);
  assert.equal(lastTrade(message('2026-02-30T00:00:00Z'), 'BTC/USD', base), undefined);
  assert.equal(lastTrade(message('2026-09-30T23:59:59Z'), 'BTC/USD', NaN), undefined);
  assert.deepEqual(lastTrade(message('2026-09-30T23:59:59.999456Z'), 'BTC/USD', base), {
    price: '123',
    at: base - 1,
  });
});
test('within a Kraken batch the latest trade wins even inside one millisecond', () => {
  const data = [
    { symbol: 'BTC/USD', price: 124, timestamp: '2026-09-30T23:59:59.999987Z' },
    { symbol: 'BTC/USD', price: 123, timestamp: '2026-09-30T23:59:59.999011Z' },
  ];
  assert.deepEqual(lastTrade({ channel: 'trade', type: 'update', data }, 'BTC/USD', base), {
    price: '124',
    at: base - 1,
  });
});
test('no pivot or slope can travel backwards when later closes are appended', () => {
  const b = bars(closePath.concat(closePath)),
    { track } = anchorTimeline(b);
  assert.equal(track[3].kind, 'opening');
  assert.equal(track[4].kind, 'high');
  assert.equal(track[4].at, 2);
  assert.equal(track[4].known, 4);
  assert.equal(track[7].kind, 'low');
  assert.equal(track[7].at, 5);
  assert.equal(track[7].known, 7);
  assert.equal(track[7].scale, new Decimal(7).div(3).toSignificantDigits(18).toString());
  for (let i = 0; i < b.length; i++)
    assert.deepEqual(track[i], anchorTimeline(b.slice(0, i + 1)).track.at(-1));
});
test('first ATR calibration preserves the earlier pivot confirmation time; flat tape has no directional predictions', () => {
  const b = bars([3, 6, 12, 9, 8, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7]);
  const { track } = anchorTimeline(b);
  assert.equal(track[12].scale, null);
  assert.equal(track[13].known, 4);
  assert.equal(track[13].scaleKnown, 13);
  const flat = bars(Array(30).fill(8)),
    a = anchorTimeline(flat);
  assert.equal(a.events.length, 0);
  assert.equal(a.track.at(-1)!.kind, 'opening');
  assert.equal(walkForward(flat, a.track, 1).eligible, 0);
});
test('the direction score and prior-direction comparator share a strictly forward denominator', () => {
  const b = bars([9, 10, 12, 11, 11, 13, 12]);
  const a: Anchor = {
    at: 0,
    known: 0,
    kind: 'low',
    sign: 1,
    price: '7.5',
    scale: '1',
    scaleKnown: 0,
    calibration: 'test',
  };
  const c = walkForward(
    b,
    b.map(() => a),
    1,
  );
  assert.equal(c.eligible, 3);
  assert.equal(c.hits, 1);
  assert.equal(c.baseline, 1);
  assert.equal(c.omitted, 2);
});
test('a gap restarts analysis, and a newer, old, or mismatched reference cannot introduce future quotes', async () => {
  const t = tape(),
    ref = tape('ETHUSD'),
    last = t.bars.at(-1)!.timestamp;
  const missing = { ...t, bars: t.bars.filter((_, i) => i !== 65) };
  assert.equal(uninterrupted(missing.bars, 15).gaps, 1);
  const g = await runLive({ tape: missing, benchmark: tape('EURUSD') });
  assert.equal(g.data.bars.length, 14);
  assert.equal(g.report.anchor.at < 14, true);
  assert.equal(g.reference, undefined);
  const newer = await runLive({ tape: t, benchmark: tape('ETHUSD', 83) });
  assert.equal(newer.reference!.bars.at(-1)!.timestamp, last);
  const old = await runLive({ tape: t, benchmark: { ...ref, bars: ref.bars.slice(0, -1) } });
  assert.equal(old.report.methods.find((x) => x.id === 'relative-strength')!.status, 'waiting');
});
test('only forward gaps on the UTC grid can split a market history', () => {
  const [first, second, third] = tape('XBTUSD', 3, 15).bars;
  for (const market of [byPair('XBTUSD')!, byPair('XAUUSD')!]) {
    for (const invalid of [
      [first, first, second],
      [second, first, third],
      [{ ...first, timestamp: '2026-10-01T00:00:01.000Z' }, second],
      [{ ...first, timestamp: 'invalid' }],
    ])
      assert.throws(() => observedWindow(invalid, 15, market), /grid|order/);
    assert.deepEqual(observedWindow([first, third], 15, market), {
      gaps: 1,
      bars: market.venue === 'Deriv' ? [first, third] : [third],
    });
  }
});
test('all registered methods receive venue inputs, including FX tick-level precision and the actual UTC opening', async () => {
  const t = tape('EURUSD', 150),
    m = byPair(t.pair)!,
    ref = tape('GBPUSD', 150);
  const s = await runLive({ tape: t, benchmark: ref }),
    r = s.report;
  assert.equal(
    r.methods.length,
    methods.filter((x) => !['Desk', 'Archive'].includes(x.group)).length,
  );
  const rec = (id: string) => r.methods.find((x) => x.id === id)!;
  assert.equal(rec('rotation').inputs.q, '0.0001');
  assert.equal(rec('rotation').inputs.tick, m.tick);
  assert.equal(rec('compare').inputs.price2 === '23500', false);
  const bucket = Math.floor(Date.parse(t.bars.at(-1)!.timestamp) / 3600000) * 3600000;
  assert.equal(
    rec('golden').inputs.price,
    t.bars.find((b) => Date.parse(b.timestamp) === bucket)!.open,
  );
  assert.equal(rec('relative-strength').inputs.labelB, 'GBP/USD');
  assert.equal(rec('relative-strength').inputs.seriesA, '');
  assert.equal(rec('swing').inputs.closes, '');
  assert.equal(rec('three-point-chart').inputs.ohlc, '');
  assert.equal(rec('volume-range').inputs.volumeUnit, 'EUR');
  assert.equal(rec('relative-strength').status, 'computed');
  assert.ok(
    rec('relative-strength').rows.some((row) =>
      row.slice(1, 3).some((v) => v.startsWith('1.08') && v.length >= 6),
    ),
  );
  assert.equal(r.cutoff, t.forming.timestamp);
  assert.equal(s.data.source, 'market');
  assert.equal(r.anchorStart, s.data.bars[r.anchor.at].timestamp);
  const other: MarketTape = { ...t, forming: { ...t.forming, close: '999999' } };
  const changed = await runLive({ tape: other, benchmark: ref });
  assert.deepEqual(changed.report, r);
  assert.equal(changed.data.checksum, s.data.checksum);
});
test('sparse tape preserves observed prices and marks unavailable methods explicitly', async () => {
  const t = tape('EURUSD', 1),
    m = byPair(t.pair)!,
    d = await marketDataset(m, 15, t.bars);
  const r = analyzeMarket(d, m, 15);
  assert.equal(r.anchor.kind, 'opening');
  assert.equal(r.knownThrough, d.bars[0].timestamp);
  assert.equal(r.fan, null);
  assert.equal(r.check.eligible, 0);
  for (const id of [
    'fan',
    'three-point-chart',
    'campaign-comparison',
    'relative-strength',
    'volume-range',
    'compare',
  ])
    assert.equal(r.methods.find((x) => x.id === id)?.status, 'waiting', id);
});
test('frozen studies reopen with venue provenance, the exact benchmark, calibrated fan, and independent house open', async () => {
  const t = tape('EURUSD', 90),
    m = byPair(t.pair)!,
    s = await runLive({ tape: t, benchmark: tape('GBPUSD', 90) });
  const st = freezeMarketStudy(s, m, 15, 'relative-strength'),
    snap = snapshot(st, s.data);
  const portableStudy = await portable(st, snap, s.data),
    opened = await reopen(portableStudy);
  assert.equal(opened.study.source, 'market');
  assert.equal(opened.data?.checksum, s.data.checksum);
  assert.deepEqual(opened.snapshot.rawRows, snap.rawRows);
  assert.deepEqual(opened.study.marketRecord, st.marketRecord);
  for (const id of ['golden', 'fan', 'rotation', 'relative-strength']) {
    assert.equal(
      values(opened.study, id).price,
      s.report.methods.find((x) => x.id === id)!.inputs.price,
      id,
    );
  }
  const fan = snapshot({ ...opened.study, method: 'fan' }, s.data);
  assert.ok(new Decimal(fan.raw!).sub(s.report.fan!).abs().lt('0.0000000001'));
  assert.match(tapeChart(s, m), /72 closed candles/);
  assert.match(tapeChart(s, m), /Confirmed 1×1/);
});


test('fan chart and table share elapsed bar zero on a confirmed market anchor', async () => {
  const {fanBars} = await import('../src/exports');
  const {workspace} = await import('../src/workspace');
  const t = tape(), sheet = await runLive({tape:t});
  const st = freezeMarketStudy(sheet, byPair(t.pair)!, t.minutes, 'fan');
  st.figureTable = true;
  const frozen = snapshot(st,sheet.data);
  assert.notEqual(sheet.report.anchorStart, sheet.data.bars[0].timestamp);
  assert.equal(fanBars(st,frozen,sheet.data)[0].timestamp, sheet.report.anchorStart);
  assert.ok(workspace(st,frozen,sheet.data).includes('<th scope="row">0</th><td>' + sheet.report.anchorStart + '</td>'));
  const equivalent = {...frozen,inputs:{...frozen.inputs,price:new Decimal(st.marketRecord!.anchorPrice).toFixed(12)}};
  assert.equal(fanBars(st,equivalent,sheet.data)[0].timestamp, sheet.report.anchorStart);
  const edited = {...frozen,inputs:{...frozen.inputs,price:'77'}};
  assert.equal(fanBars(st,edited,sheet.data)[0].timestamp,sheet.data.bars[0].timestamp);
});
