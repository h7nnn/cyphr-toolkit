import {
  calculate,
  defaultsFor,
  methods,
  type CatalogContext,
  type Method,
  type Values,
} from './catalog';
import { marketRows } from './catalog-types';
import { describeChoice, type AnchorOptions } from './anchor-choice';
import { Decimal, rotation } from './core';
import type { Bar, Dataset } from './data';
import { benchmarkFor, ending, type Market } from './live-feed';
import { buildIntelligence, type IntelligenceReport } from './intelligence-engine';

import {
  anchorTimeline,
  atrAt,
  fanAt,
  walkForward,
  selectedAnchor,
  closeChange,
  type Anchor,
  type WalkCheck,
} from './live-anchor';
export { anchorTimeline, walkForward, type Anchor, type WalkCheck } from './live-anchor';

export interface AutoMethod {
  id: string;
  name: string;
  group: string;
  status: 'computed' | 'waiting';
  reason: string;
  inputs: Values;
  columns: string[];
  rows: string[][];
  total: number;
  steps: string[];
}
export interface LiveReport {
  anchor: Anchor;
  options: AnchorOptions;
  anchorState: ReturnType<typeof selectedAnchor>['state'];
  automatic: Anchor;
  change: ReturnType<typeof closeChange>;
  history: { kind: 'low' | 'high'; time: string; confirmed: string; price: string }[];
  anchorStart: string;
  knownThrough: string;
  cutoff: string;
  levels: { angle: number; price: string | null }[];
  fan: string | null;
  range: { low: string; high: string; midpoint: string };
  check: WalkCheck;
  methods: AutoMethod[];
  readings: IntelligenceReport['findings'];
}
const day = (iso: string) => iso.slice(0, 10);
const iso = (n: number) => new Date(n).toISOString();
const D = (v: string | number) => new Decimal(v);

function extrema(b: Bar[]) {
  let lo = 0,
    hi = 0;
  for (let i = 1; i < b.length; i++) {
    if (D(b[i].low).lt(b[lo].low)) lo = i;
    if (D(b[i].high).gt(b[hi].high)) hi = i;
  }
  return { lo, hi, low: b[lo].low, high: b[hi].high };
}
function requireData(condition: unknown, message: string): asserts condition {
  if (!condition) throw Error(message);
}
const structure = ['swing', 'ohlc-swing', 'overbalance'];
const charts = ['period-range-chart', 'three-point-chart', 'prior-extreme-retests'];
const tapes = ['volume-range', 'campaign-comparison', 'close-balance', 'seasonal-extremes'];

export function analyzeMarket(
  data: Dataset,
  m: Market,
  minutes: number,
  benchmark?: Dataset,
  options: AnchorOptions = {},
): LiveReport {
  const b = data.bars,
    k = b.length - 1;
  const { track, events } = anchorTimeline(b, minutes, options.legacy),
    { anchor: a, state: anchorState } = selectedAnchor(
      b,
      minutes,
      events,
      track[k],
      options.manual,
    ),
    end = b[k],
    current = end.close;
  const cutoff = iso(ending(end, minutes)),
    { lo, hi, low, high } = extrema(b),
    anchorDate = day(b[a.at].timestamp);
  const ctx: CatalogContext = {
    bars: b,
    datasetId: data.id,
    zone: 'UTC',
    symbol: m.symbol,
    unit: data.unit,
    timeframe: data.timeframe,
    source: 'market',
  };
  const tick = m.tick,
    places = D(tick).decimalPlaces(),
    q = m.q;
  const baseline: Values = {
    price: a.price,
    q,
    m: '1',
    tick,
    low,
    high,
    date: anchorDate,
    asOf: day(end.timestamp),
    basis: 'civil',
    calendar: '24×7',
    roll: 'none',
    source: 'UTC civil calendar',
    u: a.scale ?? '',
    bars: String(k - a.at),
    direction: a.sign === 1 ? 'up' : 'down',
    timeframe: minutes === 1440 ? '1D' : minutes === 240 ? '4H' : '1H',
    observed: current,
    current,
    target: current,
    priceUnit: data.unit,
    volumeUnit: m.symbol.split('/')[0],
  };
  const frameMinutes = minutes >= 60 ? minutes : 60;
  const frameStart =
    Math.floor(Date.parse(end.timestamp) / (frameMinutes * 60000)) * frameMinutes * 60000;
  const frameIndex = b.findIndex((x) => Date.parse(x.timestamp) === frameStart);
  const cutoffBenchmark = benchmark?.bars.filter((x) => x.timestamp <= end.timestamp);
  const noSamples: Values = {
    ohlc: '',
    closes: '',
    amplitudes: '',
    durations: '',
    sessions: '',
    seriesA: '',
    seriesB: '',
    expectedSessions: '',
    sessionStart: '',
    sessionEnd: '',
    price2: '',
    date2: '',
    pairs: '',
    currentAmplitude: '',
    currentDuration: '',
    labelA: m.symbol,
    labelB: benchmarkFor(m).symbol,
  };
  function run(method: Method): AutoMethod {
    const id = method.id,
      inputs = defaultsFor(id);
    const record: AutoMethod = {
      id,
      name: method.name,
      group: method.group,
      status: 'waiting',
      reason: '',
      inputs,
      columns: [],
      rows: [],
      total: 0,
      steps: [],
    };
    try {
      for (const [key, value] of Object.entries({ ...noSamples, ...baseline }))
        if (key in inputs) inputs[key] = value;
      let note =
        'Observed venue tape and ' +
        (anchorState === 'manual'
          ? describeChoice(options.manual!) + '.'
          : a.kind === 'opening'
            ? 'the first observed open.'
            : 'the latest confirmed closing swing.');
      if (['vibration', 'sq9', 'hex', 'sq12', 'sq5', 'angles', 'sqr', 'doctrine'].includes(id))
        note += ' This instrument uses native quote units.';
      if (!a.scale && method.fields.some((f) => f.key === 'u'))
        throw Error('Waiting for a measurable price-per-bar scale.');
      if (['fan', 'rotation'].includes(id))
        note =
          (anchorState === 'manual'
            ? 'From the manual candle. Root quote unit '
            : 'From the automatic anchor. Root quote unit ') +
          q +
          ' ' +
          data.unit +
          '.';
      if (['golden', 'alert', 'backtest', 'heat'].includes(id)) {
        requireData(frameIndex >= 0, 'Opening candle for the selected house timeframe is missing.');
        inputs.price = b[frameIndex].open;
        note = 'House ladder from the ' + baseline.timeframe + ' UTC bucket open.';
        if (id === 'backtest') {
          const span = extrema(b.slice(frameIndex));
          inputs.low = span.low;
          inputs.high = span.high;
          note += ' Touches use only the observed portion of that bucket.';
        }
      }
      if (id === 'half') {
        inputs.date = day(b[Math.min(lo, hi)].timestamp);
        inputs.date2 = day(b[Math.max(lo, hi)].timestamp);
      }
      if (id === 'sq12') inputs.date = anchorDate;
      if (id === 'sync') {
        const previous = events
          .slice()
          .reverse()
          .find((e) => day(b[e.pivotAt].timestamp) < anchorDate);
        requireData(previous, 'Waiting for confirmed anchors on two distinct UTC dates.');
        inputs.date = day(b[previous.pivotAt].timestamp);
        inputs.date2 = anchorDate;
      }
      if (id === 'compare') {
        requireData(events.length >= 2, 'Waiting for two confirmed pivots.');
        const left = events[events.length - 2],
          right = events[events.length - 1];
        Object.assign(inputs, {
          price: left.price,
          price2: right.price,
          anchorTypeA: 'confirmed swing',
          anchorTypeB: 'confirmed swing',
          indexA: String(left.knownAt),
          indexB: String(right.knownAt),
        });
      }
      if (['pst', 'tpe', 'sq144'].includes(id) && a.scale) {
        inputs.u = D(a.scale).times(1440).div(minutes).toSignificantDigits(18).toString();
        note =
          m.venue === 'Deriv'
            ? 'Observed price per bar scaled to a full 24 hours at this interval. Session closures change elapsed time.'
            : 'Measured price per bar converted to quote units per UTC day.';
      }
      if (id === 'campaign-comparison')
        requireData(b.length >= 3, 'Waiting for three completed candles.');
      if (id === 'volume-range') {
        requireData(
          b.some((row) => row.volume !== undefined),
          'This feed supplies quotes without traded volume.',
        );
        requireData(b.length > Number(inputs.lookback), 'Waiting for the full comparison window.');
      }
      if (structure.includes(id)) inputs.inputSource = 'attached dataset';
      if (id === 'overbalance')
        Object.assign(inputs, {
          mode: 'confirmed close pivots',
          currentAmplitude: '',
          currentDuration: '',
        });
      if (charts.includes(id)) inputs.inputSource = 'Attached dataset';
      if (tapes.includes(id)) inputs.inputSource = 'attached study only';
      if (id === 'three-point-chart') {
        const atr = atrAt(b, k);
        requireData(atr, 'Waiting for 14 completed candles with a nonzero true range.');
        inputs.reversalPoints = Decimal.max(
          tick,
          D(atr).times(3).div(tick).ceil().times(tick),
        ).toString();
        note =
          'Reversal threshold is three 14-bar mean true ranges at this cutoff, rounded up to a venue tick. A descriptive chart.';
      }
      if (id === 'lm') {
        const pairs = [];
        for (let i = Math.max(1, b.length - 24); i < b.length; i++) {
          const level = rotation(b[i - 1].close, '90', q, '1', tick, places).raw;
          if (level) pairs.push(level + ',' + b[i].high);
        }
        requireData(
          pairs.length >= 2,
          'Waiting for two completed level-versus-extreme observations.',
        );
        inputs.pairs = pairs.join('\n');
        note = 'Prior close +90° level compared with the next closed candle’s high, last 24 pairs.';
      }
      if (id === 'relative-strength') {
        requireData(
          benchmark &&
            benchmark.source === 'market' &&
            benchmark.symbol === benchmarkFor(m).symbol &&
            benchmark.timeframe === data.timeframe &&
            cutoffBenchmark?.length &&
            cutoffBenchmark.at(-1)?.timestamp === end.timestamp,
          'Waiting for the reference market to reach the same candle close.',
        );
        const times = new Set(cutoffBenchmark.map((x) => x.timestamp));
        requireData(
          b.filter((x) => times.has(x.timestamp)).length >= 2,
          'Waiting for two shared candle closes.',
        );
        Object.assign(inputs, {
          primarySource: 'attached study',
          labelA: m.symbol,
          labelB: benchmark.symbol,
          seriesB: cutoffBenchmark.map((x) => x.timestamp + ',' + x.close).join('\n'),
          through: end.timestamp,
        });
        note = 'Compared on shared UTC timestamps with ' + benchmark.symbol + '.';
      }
      const res = calculate(id, inputs, ctx);
      record.columns = res.metadata?.dataOrigin
        ? res.columns
        : res.columns.map((c) => c.replace(/\bpoints\b/gi, data.unit));
      record.rows = marketRows(res).slice(0, 5);
      record.total = res.rows.length;
      record.steps = res.steps.slice(0, 3);
      const eligibleRows = id === 'seasonal-extremes' ? b.length >= 2 : true;
      if (!record.total || !eligibleRows)
        throw Error('The available history has no eligible observations.');
      record.status = 'computed';
      record.reason = note;
    } catch (err) {
      record.reason = err instanceof Error ? err.message : 'Insufficient observed inputs.';
    }
    return record;
  }
  return {
    anchor: a,
    options,
    anchorState,
    automatic: track[k],
    change: closeChange(b, track, minutes),
    history: events.map((e) => ({
      kind: e.kind,
      time: b[e.pivotAt].timestamp,
      confirmed: iso(ending(b[e.knownAt], minutes)),
      price: e.price,
    })),
    anchorStart: b[a.at].timestamp,
    knownThrough: a.kind === 'opening' ? b[0].timestamp : iso(ending(b[a.known], minutes)),
    cutoff,
    levels: [-180, -90, -45, 0, 45, 90, 180].map((angle) => ({
      angle,
      price: rotation(a.price, String(angle), q, '1', tick, places).tickSnapped,
    })),
    fan: fanAt(a, k)?.toSignificantDigits(18).toString() ?? null,
    range: { low, high, midpoint: D(low).plus(high).div(2).toString() },
    check: walkForward(b, track, minutes),
    methods: methods.filter((x) => x.group !== 'Desk' && x.group !== 'Archive').map(run),
    readings: buildIntelligence(data, k).findings,
  };
}
