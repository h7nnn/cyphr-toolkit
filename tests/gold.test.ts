import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gold,
  benchmarkFor,
  byPair,
  cachePayload,
  ending,
  fresh,
  observedWindow,
  restoreTape,
} from '../src/live-feed';
import { brokerQuote, quoteWindow, readGold } from '../src/gold-feed';
import { frameReading, anchorTimeline, walkForward } from '../src/live-anchor';
import { runLive } from '../src/live-job';
import { makeSetup, checkedSetup, setupHash, parseSelection } from '../src/live-setup';
import { goldSetupCard, liveCard } from '../src/live-card';
import { freezeMarketStudy } from '../src/live-study';
import { readLocalFile } from '../src/import-file';

const cutoff = Date.UTC(2026, 4, 12, 16, 5) / 1000;
function response(minutes = 15, instrument = gold) {
  const w = quoteWindow(instrument, minutes, cutoff);
  const close = (i: number) => 200 + Math.round(10 * Math.sin(i));
  const candles = Array.from({ length: 65 }, (_, i) => {
    const t = w.end + 1 - (65 - i + (i < 35 ? 3 : 0)) * w.step;
    return { epoch: t, open: close(i), close: close(i), high: close(i) + 2, low: close(i) - 2 };
  });
  return {
    msg_type: 'candles',
    echo_req: {
      style: 'candles',
      ticks_history: w.symbol,
      start: w.start,
      end: w.end,
      granularity: w.step,
    },
    candles,
  };
}
const tape = (minutes = 15, m = gold) =>
  readGold(response(minutes, m), m, minutes, cutoff, cutoff * 1000);
test('gold uses native metal quotes on six UTC grids, one troy ounce scale and a same-broker reference', () => {
  assert.equal(byPair('XAUUSD'), gold);
  assert.equal(benchmarkFor(gold).pair, 'XAGUSD');
  for (const span of [1, 5, 15, 60, 240, 1440]) {
    const t = tape(span),
      w = quoteWindow(gold, span, cutoff);
    assert.equal(w.end + 1, Math.floor(cutoff / (60 * span)) * 60 * span);
    assert.equal(t.bars.length, 65);
    assert.ok(
      t.bars.every((row) => row.volume === undefined && ending(row, span) <= cutoff * 1000),
    );
    assert.equal(t.forming, undefined);
  }
  assert.throws(() => quoteWindow(byPair('EURUSD')!, 1, cutoff));
});
test('broker candle reader enforces echoed identity, clock, monotonicity, OHLC and a bounded payload', () => {
  const read = (r: ReturnType<typeof response>) => readGold(r, gold, 15, cutoff, cutoff * 1000);
  const a = response();
  a.candles[0].epoch++;
  assert.equal(read(a).bars.length, 64);
  const b = response();
  b.candles[2].epoch++;
  assert.throws(() => read(b), /grid/);
  const c = response();
  c.candles[3].epoch = c.candles[2].epoch;
  assert.throws(() => read(c), /time/);
  const d = response();
  d.candles[4].high = 10;
  assert.throws(() => read(d), /bounds/);
  const e = response();
  e.echo_req.ticks_history = 'frxXAGUSD';
  assert.throws(() => read(e), /different/);
  const f = response();
  f.echo_req.end += 3600;
  assert.throws(() => read(f), /different/);
  const g = response();
  g.candles.at(-1)!.epoch = g.echo_req.end + 1;
  assert.throws(() => read(g), /time/);
  const h = response();
  h.candles = [];
  assert.throws(() => read(h), /unavailable/);
});
test('gold ticks use venue identity, finite positive price and broker UTC time', () => {
  const msg = { msg_type: 'tick', tick: { symbol: 'frxXAUUSD', epoch: cutoff, quote: 3212.41 } };
  assert.deepEqual(brokerQuote(msg, gold, cutoff * 1000), { price: '3212.41', at: cutoff * 1000 });
  assert.equal(brokerQuote(msg, benchmarkFor(gold), cutoff * 1000), undefined);
  assert.equal(brokerQuote(msg, gold, (cutoff - 12) * 1000), undefined);
  assert.equal(
    brokerQuote({ ...msg, tick: { ...msg.tick, quote: -1 } }, gold, cutoff * 1000),
    undefined,
  );
});
test('Deriv candles and quotes require a valid receipt at or after the observation', () => {
  const tick = { msg_type: 'tick', tick: { symbol: 'frxXAUUSD', epoch: cutoff, quote: 3212.41 } };
  assert.equal(brokerQuote(tick, gold, cutoff * 1000 - 1), undefined);
  assert.equal(brokerQuote(tick, gold, NaN), undefined);
  assert.throws(() => readGold(response(), gold, 15, cutoff, NaN), /clock|receipt/);
});
test('a preceding-session response cannot be current even if it arrives promptly', () => {
  const t = tape();
  assert.equal(fresh(t, t.receivedAt), true);
  assert.equal(fresh({ ...t, previousSession: true }, t.receivedAt), false);
});
test('six independent anchor readings agree with full method reports, including confirmation and historical counts', async () => {
  for (const span of [1, 5, 15, 60, 240, 1440]) {
    const t = tape(span),
      f = frameReading(t, gold, cutoff);
    const sheet = await runLive({ tape: t, benchmark: tape(span, benchmarkFor(gold)) });
    assert.equal(sheet.report.methods.length, 53);
    assert.equal(sheet.report.methods.find((m) => m.id === 'volume-range')?.status, 'waiting');
    assert.match(
      sheet.report.methods.find((m) => m.id === 'volume-range')!.reason,
      /without traded volume/,
    );
    assert.equal(
      sheet.report.methods.find((m) => m.id === 'relative-strength')?.status,
      'computed',
    );
    assert.equal(sheet.data.bars.length, t.bars.length);
    assert.equal(f.gaps, 1);
    assert.equal(f.price, sheet.report.anchor.price);
    assert.equal(f.knownAt, Date.parse(sheet.report.knownThrough));
    assert.equal(f.cutoff, Date.parse(sheet.report.cutoff));
    assert.deepEqual(f.check, sheet.report.check);
    assert.equal(f.check.hits - f.check.baseline, f.check.ruleOnly - f.check.baselineOnly);
    const early = Math.floor(ending(t.bars[45], span) / 1000);
    const fEarly = frameReading(t, gold, early);
    assert.deepEqual(fEarly, frameReading({ ...t, bars: t.bars.slice(0, 46) }, gold, early));
  }
});
test('gold keeps a weekend as a gap and excludes forecasts on both sides', () => {
  const b = tape().bars,
    kraken = byPair('XBTUSD')!;
  assert.equal(observedWindow(b, 15, gold).bars.length, 65);
  assert.equal(observedWindow(b, 15, kraken).bars.length, 30);
  const regular = b.map((v, i) => ({
    ...v,
    timestamp: new Date(Date.parse(b[0].timestamp) + i * 900000).toISOString(),
  }));
  const active = anchorTimeline(b).track.map((t) => ({
    ...t,
    kind: 'low' as const,
    at: 0,
    price: '1',
    scale: '0.01',
    sign: 1 as const,
  }));
  const noGap = walkForward(regular, active, 15),
    gap = walkForward(b, active, 15);
  assert.equal(noGap.eligible - gap.eligible, 2);
  assert.equal(gap.omitted - noGap.omitted, 2);
});
test('gold setups reopen with validated settings only and no durable broker data path', async () => {
  const recipe = makeSetup(15, cutoff);
  assert.deepEqual(
    Object.keys(recipe).sort(),
    ['schema', 'engine', 'pair', 'minutes', 'cutoff'].sort(),
  );
  assert.deepEqual(checkedSetup(recipe, cutoff * 1000), recipe);
  const loaded = await readLocalFile(
    new File([JSON.stringify(recipe)], 'gold.json', { type: 'application/json' }),
  );
  assert.equal(loaded.kind, 'json');
  assert.deepEqual(parseSelection(setupHash(15, cutoff)), { m: gold, minutes: 15, cutoff });
  assert.throws(() => checkedSetup({ ...recipe, engine: 'unknown' }));
  assert.throws(() => checkedSetup({ ...recipe, cutoff: cutoff + 60 }, cutoff * 1000));
  assert.throws(() => parseSelection('#/live?pair=EURUSD&tf=15&at=' + cutoff));
  const t = tape(),
    sheet = await runLive({ tape: t });
  assert.throws(() => cachePayload(t), /memory/);
  assert.equal(restoreTape({ receivedAt: cutoff * 1000 }, gold, 15), undefined);
  assert.throws(() => freezeMarketStudy(sheet, gold, 15, 'rotation'));
  assert.throws(() => liveCard(sheet, gold, 15));
  const card = goldSetupCard(15, cutoff);
  assert.equal(card.candles, undefined);
  assert.equal(card.diagram, 'pivot-rule');
  assert.ok(!JSON.stringify(card).includes('checksum'));
});

test('previous-session quotes require a matching closed historical request and a bounded lookback', () => {
  const raw = response(1);
  const w = quoteWindow(gold,1,cutoff);
  const lastFriday = raw.candles.map(b => ({...b,epoch:b.epoch-2*86400}));
  const prior={...raw,echo_req:{ticks_history:w.symbol,granularity:w.step,style:'candles',end:w.end,adjust_start_time:1,count:721},candles:lastFriday};
  const t=readGold(prior,gold,1,cutoff,cutoff*1000,true);
  assert.equal(t.previousSession,true); assert.ok(t.bars.every(b=>ending(b,1)<=cutoff*1000));
  assert.throws(()=>readGold({...prior,candles:[{...lastFriday[0],epoch:w.end+1}]},gold,1,cutoff,cutoff*1000,true));
  assert.throws(()=>readGold({...prior,candles:[{...lastFriday[0],epoch:w.start-18*86400}]},gold,1,cutoff,cutoff*1000,true));
  assert.throws(()=>readGold({...prior,echo_req:{...prior.echo_req,end:w.end+60}},gold,1,cutoff,cutoff*1000,true));
});
test('gold detail URLs round-trip exact context and retain the original setup format', () => {
  assert.deepEqual(parseSelection(setupHash(15,cutoff,'XAUUSD','workspace','fan')),
    {m:gold,minutes:15,cutoff,view:'workspace',method:'fan'});
  assert.throws(()=>parseSelection('#/live?pair=XBTUSD&tf=15&view=evidence'));
  assert.throws(()=>parseSelection('#/live?pair=XAUUSD&tf=15&method=fan'));
});
