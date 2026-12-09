import test from 'node:test';
import assert from 'node:assert/strict';
import {
  anchorTimeline,
  frameReading,
  confirmedSwings,
  selectedAnchor,
  walkForward,
} from '../src/live-anchor';
import { readChoice, type AnchorChoice } from '../src/anchor-choice';
import { byPair, ending, gold, type MarketTape } from '../src/live-feed';
import { runLive } from '../src/live-job';
import { freezeMarketStudy } from '../src/live-study';
import { portable, reopen } from '../src/exports';
import { snapshot } from '../src/model';
import { goldSetupCard, liveCard } from '../src/live-card';
import {
  makeSetup,
  checkedSetup,
  setupHash,
  parseSelection,
  previousRule,
} from '../src/live-setup';
import { calendarRows, scaleRows, zoneRows } from '../src/market-tools';
import { readBlindSetup, revealOutcome, blindSchema } from '../src/blind-replay';
import { tapeChart } from '../src/live-chart';
const base = Date.UTC(2025, 0, 1),
  min = 15,
  step = min * 60000,
  m = byPair('EURUSD')!;
const path = [10, 11, 13, 13, 12, 11, 9, 8, 8, 9, 10, 12, 11, 10, 9, 11, 12, 13, 11, 12];
function bars(seq: number[], offset = 0) {
  return seq.map((c, i) => ({
    timestamp: new Date(base + (i + offset) * step).toISOString(),
    open: String(c),
    high: String(c + 1),
    low: String(c - 1),
    close: String(c),
  }));
}
const all = bars(Array.from({ length: 100 }, (_, i) => path[i % path.length] + Math.floor(i / 20)));
const tape: MarketTape = {
  pair: m.pair,
  minutes: min,
  bars: all,
  receivedAt: ending(all.at(-1)!, min),
};
const cutoff = tape.receivedAt / 1000;
const choice: AnchorChoice = {
  time: Date.parse(all[18].timestamp) / 1000,
  field: 'high',
  sign: -1,
  chosenAt: ending(all[48], min) / 1000,
};
test('equal closing highs and lows confirm once after two right closes; a session break cannot confirm a pending top', () => {
  const b = bars(path.slice(0, 11));
  assert.deepEqual(
    confirmedSwings(b, min).map((e) => [e.kind, e.pivotAt, e.knownAt]),
    [
      ['high', 3, 5],
      ['low', 8, 10],
    ],
  );
  for (let n = 1; n <= b.length; n++)
    assert.deepEqual(
      confirmedSwings(b.slice(0, n), min),
      confirmedSwings(b, min).filter((e) => e.knownAt < n),
    );
  assert.equal(anchorTimeline(b.slice(0, 6), min, true).track.at(-1)?.kind, 'opening');
  assert.equal(confirmedSwings(bars([2, 2, 2, 2, 2, 2, 2]), min).length, 0);
  const gap = b.map((row, i) => ({
    ...row,
    timestamp: new Date(Date.parse(row.timestamp) + (i >= 5 ? 2 * step : 0)).toISOString(),
  }));
  assert.ok(!confirmedSwings(gap, min).some((e) => e.kind === 'high'));
});
test('manual candle stays fixed across a rolling window, never leaks before selection and leaves automatic trials intact', async () => {
  const full = await runLive({ tape, options: { manual: choice } }),
    auto = await runLive({ tape });
  assert.equal(full.report.anchorStart, new Date(choice.time * 1000).toISOString());
  assert.equal(full.report.anchor.price, all[18].high);
  assert.equal(full.report.anchorState, 'manual');
  assert.equal(full.report.anchor.sign, -1);
  assert.deepEqual(full.report.check, auto.report.check);
  assert.equal(full.report.methods.find((x) => x.id === 'fan')?.inputs.price, all[18].high);
  const later = await runLive({
    tape: { ...tape, bars: all.slice(7) },
    options: { manual: choice },
  });
  assert.equal(later.report.anchorStart, full.report.anchorStart);
  const prior = await runLive({
    tape: { ...tape, bars: all.slice(0, 47) },
    options: { manual: choice },
  });
  assert.equal(prior.report.anchorState, 'before-selection');
  assert.deepEqual(prior.report.anchor, prior.report.automatic);
  const absent = await runLive({
    tape: { ...tape, bars: all.slice(30) },
    options: { manual: choice },
  });
  assert.equal(absent.report.anchorState, 'outside-history');
  assert.deepEqual(absent.report.anchor, absent.report.automatic);
  assert.match(tapeChart(full, m, true, 18), /Anchor<\/span>/);
  assert.match(tapeChart(full, m, false), /Manual 1×1/);
});
test('manual anchor provenance reproduces in a frozen Kraken study and card; older saved rules retain strict pivots', async () => {
  const s = await runLive({ tape, options: { manual: choice } }),
    st = freezeMarketStudy(s, m, min, 'fan');
  const payload = await portable(st, snapshot(st, s.data), s.data),
    opened = await reopen(structuredClone(payload));
  assert.deepEqual(opened.study.marketRecord?.anchorOptions?.manual, choice);
  assert.match(liveCard(s, m, min).facts[0][0], /Manual high/);
  const old = await runLive({ tape, options: { legacy: true } }),
    strict = freezeMarketStudy(old, m, min, 'rotation');
  delete strict.marketRecord!.anchorOptions;
  const restored = await reopen(await portable(strict, snapshot(strict, old.data), old.data));
  assert.equal(restored.study.marketRecord?.rule, strict.marketRecord?.rule);
});
test('manual gold settings round-trip with only rule inputs, validate cutoffs and preserve old bookmarks', () => {
  const options = { manual: choice },
    recipe = makeSetup(min, cutoff, options);
  assert.deepEqual(checkedSetup(recipe).manual, choice);
  assert.deepEqual(
    parseSelection(setupHash(min, cutoff, 'XAUUSD', 'workspace', 'fan', options))?.manual,
    choice,
  );
  assert.equal(parseSelection('#/live?pair=XAUUSD&tf=15&at=' + cutoff)?.legacy, true);
  assert.equal(
    checkedSetup({ ...recipe, manual: undefined, engine: previousRule }).engine,
    previousRule,
  );
  assert.equal(readChoice({ ...choice, time: choice.time + 2 }, min), undefined);
  assert.throws(() => checkedSetup({ ...recipe, manual: { ...choice, chosenAt: cutoff + 900 } }));
  const card = goldSetupCard(min, cutoff, options);
  assert.equal(card.candles, undefined);
  assert.equal(card.diagram, undefined);
  assert.deepEqual(Object.keys(recipe.manual!).sort(), ['chosenAt', 'field', 'sign', 'time']);
});
test('calendar respects closed sessions and scale and price-zone projections use the active anchor', async () => {
  const s = await runLive({ tape, options: { manual: choice } });
  const days = calendarRows(s, gold, min, 'days'),
    observed = calendarRows(s, gold, min, 'bars');
  assert.ok(days.every((d) => d.scheduled !== null && d.ray === null));
  assert.ok(observed.every((d) => d.scheduled === null && d.remaining > 0));
  const custom = scaleRows(s, '0.01').at(-1)!;
  assert.equal(custom.end, '11.19');
  const zones = zoneRows(s, m, min, new Map());
  assert.ok(zones.bands.length > 0);
  for (const band of zones.bands) {
    assert.equal(band.families.length, new Set(band.levels.map((l) => l.family)).size);
    assert.ok(Number(band.high) - Number(band.low) <= Number(zones.width) + 1e-10);
  }
});
test('blind review scores only revealed highs/lows and saved gold windows contain cutoffs only', () => {
  const b = bars([10, 10, 12, 9, 11]);
  assert.deepEqual(revealOutcome(b, 0, 1, '13', min), { first: null, gaps: 0 });
  assert.deepEqual(revealOutcome(b, 0, 2, '13', min), { first: 2, gaps: 0 });
  const d = makeSetup(min, ending(b[0], min) / 1000),
    o = makeSetup(min, ending(b[4], min) / 1000);
  assert.deepEqual(readBlindSetup({ schema: blindSchema, decision: d, outcome: o }), {
    decision: d,
    outcome: o,
  });
  assert.throws(() => readBlindSetup({ schema: blindSchema, decision: o, outcome: d }));
});
