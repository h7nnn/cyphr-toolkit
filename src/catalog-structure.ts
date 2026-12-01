import { Decimal, pivots, overbalance } from './core';
import {
  type Entry,
  type Cell,
  type CatalogBar,
  type CatalogContext,
  type Values,
  CatalogError,
  define,
  here,
  textField,
  numberField,
  choice,
  table,
  series,
  strNumber,
  num,
  integer,
  modern,
  math,
  house,
} from './catalog-types';

const closeField = textField(
  'closes',
  'Closing prices · oldest first',
  '10 11 14 12 11 13 12',
  'textarea',
);
const dataChoice = choice('inputSource', 'Price data', ['form', 'attached dataset']);
const observations = textField(
  'ohlc',
  'OHLC · one open, high, low, close row per bar',
  '10,11,9,10\n11,13,10,12\n12,14,11,13\n12,13,10,11\n11,12,9,10\n10,11,8,9\n11,13,10,12\n12,14,11,13',
  'textarea',
);
function stamp(bar: CatalogBar | undefined): string {
  return bar?.timestamp ?? bar?.time ?? 'N/A';
}
function readCloses(v: Values, c: CatalogContext) {
  if (v.inputSource === 'attached dataset') {
    if (!c.bars?.length || c.bars.length < 5)
      throw new CatalogError('inputSource', 'Attach at least five bars.');
    return c.bars.map((b) => strNumber(b.close, 'closes'));
  }
  return series(v, 'closes', 5);
}
function readOHLC(v: Values, c: CatalogContext): CatalogBar[] {
  let input: CatalogBar[];
  if (v.inputSource === 'attached dataset') {
    if (!c.bars?.length) throw new CatalogError('inputSource', 'Attach a local OHLC dataset.');
    input = c.bars;
  } else {
    input = v.ohlc
      .trim()
      .split(/\n+/)
      .map((row, i) => {
        const fields = row.trim().split(/[,;\s]+/);
        if (fields.length !== 4)
          throw new CatalogError('ohlc', 'Enter four OHLC values on row ' + (i + 1) + '.');
        return { open: fields[0], high: fields[1], low: fields[2], close: fields[3] };
      });
  }
  return input.map((row, i) => {
    const o = strNumber(row.open, 'ohlc'),
      h = strNumber(row.high, 'ohlc'),
      l = strNumber(row.low, 'ohlc'),
      c = strNumber(row.close, 'ohlc');
    if (l.gt(h) || o.lt(l) || o.gt(h) || c.lt(l) || c.gt(h))
      throw new CatalogError(
        'ohlc',
        'High and low must contain the open and close on row ' + (i + 1) + '.',
      );
    return row;
  });
}

interface Leg {
  direction: 1 | -1;
  extreme: Decimal;
  index: number;
}
export function ohlcSwing(data: CatalogBar[], n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 3)
    throw new CatalogError('width', 'Choose a width of one, two or three bars.');
  if (data.length < n + 1)
    throw new CatalogError('ohlc', 'Insufficient bars for the selected swing.');
  let leg: Leg | null = null,
    run: Leg | null = null,
    count = 0;
  const rows: Cell[][] = [];
  for (let i = 1; i < data.length; i++) {
    const h = new Decimal(data[i].high),
      l = new Decimal(data[i].low),
      ph = new Decimal(data[i - 1].high),
      pl = new Decimal(data[i - 1].low);
    const highOrder = h.cmp(ph),
      lowOrder = l.cmp(pl);
    const outside = highOrder > 0 && lowOrder < 0;
    if (outside) {
      rows.push(['Outside bar · order unresolved', i, 'N/A', 'N/A', 'N/A', stamp(data[i])]);
      run = null;
      count = 0;
      continue;
    }
    const dir = highOrder > 0 && lowOrder >= 0 ? 1 : lowOrder < 0 && highOrder <= 0 ? -1 : 0;
    if (!dir) continue;
    if (leg && dir === leg.direction) {
      const value = dir === 1 ? h : l;
      if (dir === 1 ? value.gt(leg.extreme) : value.lt(leg.extreme)) {
        leg.extreme = value;
        leg.index = i;
      }
      run = null;
      count = 0;
      continue;
    }
    const extreme: Decimal = dir === 1 ? h : l;
    if (!run || run.direction !== dir) {
      run = { direction: dir, extreme, index: i };
      count = 1;
    } else {
      count++;
      if (dir === 1 ? extreme.gt(run.extreme) : extreme.lt(run.extreme)) {
        run.extreme = extreme;
        run.index = i;
      }
    }
    if (count >= n) {
      if (leg)
        rows.push([
          leg.direction === 1 ? 'Confirmed high' : 'Confirmed low',
          leg.index,
          i,
          i + 1,
          leg.extreme,
          stamp(data[i]),
        ]);
      leg = run;
      run = null;
      count = 0;
    }
  }
  if (leg)
    rows.push([
      leg.direction === 1 ? 'Provisional high' : 'Provisional low',
      leg.index,
      'N/A',
      'N/A',
      leg.extreme,
      'N/A',
    ]);
  return rows;
}

export const structureMethods: Entry[] = [
  define(
    'swing',
    'Confirmed close pivots',
    'Structure',
    modern,
    'When did each close pivot first become available for replay?',
    'A close must strictly exceed or fall below the two closes on each side.',
    [dataChoice, closeField],
    (v, c) => {
      const xs = readCloses(v, c),
        p = pivots(xs),
        data = v.inputSource === 'attached dataset' ? c.bars : undefined;
      const rows: Cell[][] = p.map((s) => [
        'Confirmed ' + s.kind,
        s.pivotAt,
        s.knownAt,
        s.firstEligible,
        new Decimal(s.price),
        stamp(data?.[s.knownAt]),
      ]);
      for (let i = Math.max(2, xs.length - 2); i < xs.length; i++) {
        const near = xs.slice(i - 2, i).concat(xs.slice(i + 1, i + 3));
        const high = near.every((x) => xs[i].gt(x)),
          low = near.every((x) => xs[i].lt(x));
        if (high || low)
          rows.push([high ? 'Provisional high' : 'Provisional low', i, 'N/A', 'N/A', xs[i], 'N/A']);
      }
      const last = p.at(-1);
      return table(
        [
          'Extremum',
          'Pivot bar',
          'Known at bar',
          'First eligible bar',
          'Close · points',
          'Confirmed at',
        ],
        rows,
        [
          'Use zero-based bar indices. Strict equality disqualifies a pivot.',
          'A two-bar pivot becomes known at i + 2. The first eligible forward bar is i + 3.',
        ],
        {
          metadata: {
            swingDefinition: 'strict-close/2/1.0',
            pivotAt: last?.pivotAt ?? null,
            knownAt: last
              ? (data?.[last.knownAt]?.timestamp ?? data?.[last.knownAt]?.time ?? last.knownAt)
              : null,
            firstEligible: last?.firstEligible ?? null,
          },
        },
      );
    },
    ['strict pivots'],
    here('calcSwing'),
  ),
  define(
    'ohlc-swing',
    'OHLC swing',
    'Structure',
    modern,
    'Which price extrema are confirmed by directional bars?',
    'Reverse after N opposite directional bars, with inside and tied bars neutral.',
    [dataChoice, observations, choice('width', 'Directional bar count', ['1', '2', '3'], '2')],
    (v, c) => {
      const n = integer(v, 'width', 1, 3);
      return table(
        [
          'Extremum',
          'Pivot bar',
          'Known at bar',
          'First eligible bar',
          'Extreme · points',
          'Confirmation time',
        ],
        ohlcSwing(readOHLC(v, c), n),
        [
          'An up bar requires a higher high and a nondecreasing low. A down bar requires a lower low and a nonincreasing high.',
          'Inside and equal-range bars leave a pending count unchanged. An outside bar clears that count and records ambiguous order. The first qualifying ' +
            n +
            '-bar run establishes a leg.',
          'An opposing run confirms the preceding extreme at its final bar. Equal extrema retain their earliest index.',
        ],
        { metadata: { rule: 'directional-bars/' + n + '/1.0' } },
      );
    },
  ),
  define(
    'overbalance',
    'Overbalance Meter',
    'Structure',
    modern,
    'Has the forming reaction exceeded the previous maximum in price or time?',
    'Current amplitude / largest completed same-direction amplitude. Current duration / largest completed same-direction duration.',
    [
      choice('mode', 'Reactions', ['paired inputs', 'confirmed close pivots']),
      textField('amplitudes', 'Completed same-direction amplitudes · points', '4, 7'),
      textField('durations', 'Completed same-direction durations · bars', '3, 5'),
      numberField('currentAmplitude', 'Current amplitude · points', '8'),
      numberField('currentDuration', 'Current duration · bars', '4'),
      choice('direction', 'Reaction direction', ['up', 'down']),
      dataChoice,
      { ...closeField, default: '10 12 15 13 11 13 16 14 12 14 18 15 13 15 17' },
    ],
    (v, c) => {
      let amps: Decimal[], durs: Decimal[], a: Decimal, t: Decimal, definition: string;
      if (v.mode === 'paired inputs') {
        amps = series(v, 'amplitudes', 1);
        durs = series(v, 'durations', 1);
        a = num(v, 'currentAmplitude', 'nonnegative');
        t = num(v, 'currentDuration', 'nonnegative');
        definition = 'Manually paired completed ' + v.direction + ' reactions';
      } else {
        const xs = readCloses(v, c),
          all = pivots(xs),
          alternating: typeof all = [];
        for (const pt of all) {
          const prior = alternating.at(-1);
          if (!prior || prior.kind !== pt.kind) alternating.push(pt);
          else {
            const order = new Decimal(pt.price).cmp(prior.price);
            if (pt.kind === 'high' ? order > 0 : order < 0)
              alternating[alternating.length - 1] = pt;
          }
        }
        const last = alternating.at(-1);
        if (!last)
          throw new CatalogError(
            'closes',
            'No confirmed pivot is available for a forming reaction.',
          );
        const current = xs[xs.length - 1].minus(last.price),
          up = current.gte(0);
        amps = [];
        durs = [];
        for (let i = 1; i < alternating.length; i++) {
          const from = alternating[i - 1],
            to = alternating[i],
            d = new Decimal(to.price).minus(from.price);
          if ((up && d.gt(0)) || (!up && d.lt(0))) {
            amps.push(d.abs());
            durs.push(new Decimal(to.pivotAt - from.pivotAt));
          }
        }
        if (!amps.length)
          throw new CatalogError('closes', 'A completed same-direction reaction is required.');
        a = current.abs();
        t = new Decimal(xs.length - 1 - last.pivotAt);
        definition =
          'Strict two-sided close pivots · alternating extrema · ' + (up ? 'up' : 'down');
      }
      for (const d of [...durs, t])
        if (!d.isInteger())
          throw new CatalogError('durations', 'Reaction durations must be whole bars.');
      const r = overbalance(amps, durs, a, t);
      const row = (
        label: string,
        current: Decimal,
        prior: string,
        ratio: string | null,
      ): Cell[] => [
        label,
        current,
        new Decimal(prior),
        ratio === null ? 'Undefined · zero denominator' : new Decimal(ratio),
        ratio === null ? 'Unavailable' : new Decimal(ratio).gt(1) ? 'Exceeds' : 'Within',
      ];
      return table(
        ['Measure', 'Provisional current', 'Prior maximum', 'Current / prior', 'Observation'],
        [
          row('Amplitude · points', a, r.priorAmplitude, r.amplitudeRatio),
          row('Duration · bars', t, r.priorDuration, r.durationRatio),
        ],
        [
          'Compare ' + amps.length + ' completed same-direction reactions under one definition.',
          definition + '. Report the forming reaction as provisional.',
        ],
        { metadata: { swingDefinition: definition, completed: amps.length } },
      );
    },
    ['overbalance meter'],
  ),
  define(
    'lm',
    'Lost motion',
    'Structure',
    math,
    'How far did the supplied extremes lie from their paired levels?',
    'For every pair use |observed extreme − constructed level|.',
    [
      textField(
        'pairs',
        'Level, extreme · points per row',
        '100,104\n110,117\n120,123',
        'textarea',
      ),
      { ...numberField('target', 'Optional target · points', ''), optional: true },
      numberField('k', 'Maximum deviation multiplier', '1.25'),
    ],
    (v) => {
      const pairs = v.pairs
        .trim()
        .split(/\n+/)
        .map((line, i) => {
          const items = line
            .trim()
            .split(/[,;\t]+/)
            .map((x) => x.trim());
          if (items.length !== 2)
            throw new CatalogError(
              'pairs',
              'Enter one level and one extreme on row ' + (i + 1) + '.',
            );
          return items.map((x) => strNumber(x, 'pairs'));
        });
      if (pairs.length < 2)
        throw new CatalogError('pairs', 'Enter at least two level/extreme pairs.');
      const deviations = pairs.map(([a, b]) => a.minus(b).abs()),
        sorted = [...deviations].sort((a, b) => a.cmp(b)),
        n = pairs.length;
      const mean = deviations.reduce((a, b) => a.plus(b), new Decimal(0)).div(n),
        middle = Math.floor(n / 2);
      const median = n % 2 ? sorted[middle] : sorted[middle - 1].plus(sorted[middle]).div(2),
        max = sorted[n - 1];
      const rows: Cell[][] = pairs.map(([level, observed], i) => [
        'Pair ' + (i + 1),
        level,
        observed,
        deviations[i],
      ]);
      rows.push(['Median', 'N/A', 'N/A', median], ['Mean', 'N/A', 'N/A', mean], ['Maximum', 'N/A', 'N/A', max]);
      if (v.target) {
        const target = num(v, 'target', 'positive'),
          k = num(v, 'k', 'positive');
        rows.push(['Target level', target, 'N/A', target]);
        for (const [label, spread] of [
          ['Mean offset', mean],
          ['Maximum × ' + k, max.mul(k)],
        ] as const)
          rows.push(
            [label + ' below', target, 'N/A', target.minus(spread)],
            [label + ' above', target, 'N/A', target.plus(spread)],
          );
      }
      return table(
        ['Observation', 'Constructed level', 'Observed extreme', 'Deviation / coordinate · points'],
        rows,
        [
          'Sample size ' +
            n +
            '. Take absolute deviations before computing median, mean and maximum.',
        ],
        {
          metadata: {
            sampleSize: n,
            median: median.toString(),
            mean: mean.toString(),
            maximum: max.toString(),
          },
        },
      );
    },
    ['lost-motion'],
    here('calcLM'),
  ),
];
