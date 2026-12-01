import { Decimal } from './core';
import { civilEpoch, normalizeTimestamp } from './data';
import {
  CatalogError,
  choice,
  define,
  integer,
  modern,
  numberField,
  strNumber,
  table,
  textField,
  type CatalogBar,
  type CatalogContext,
  type Cell,
  type Entry,
  type Values,
} from './catalog-types';

const stockSelector = 'W. D. Gann, Wall Street Stock Selector (1930)';
const sampleValues = [
  ['100', '102', '99', '100', '40'],
  ['100', '101', '97', '98', '50'],
  ['98', '99', '96', '97', '45'],
  ['97', '98', '95', '96', '55'],
  ['96', '98', '95', '97', '60'],
  ['97', '99', '96', '98', '50'],
  ['98', '100', '97', '99', '40'],
  ['99', '100', '98', '99', '50'],
  ['99', '104', '98', '102', '95'],
  ['102', '105', '101', '103', '100'],
];
const exampleTape = sampleValues.map(([open, high, low, close, volume], i) => ({
  timestamp: new Date(Date.UTC(2024, 0, i + 1, 16)).toISOString(),
  open,
  high,
  low,
  close,
  volume,
}));

const tapeSource = choice('inputSource', 'Bar source', [
  'study if attached, else synthetic example',
  'attached study only',
  'synthetic example',
]);
const endBar = numberField('asOfBar', 'Last observed bar · 1-based, 0 for latest', '0');
const volumeUnit = textField('volumeUnit', 'Volume unit reported by the source', 'reported units');

function tape(v: Values, context: CatalogContext) {
  if (v.inputSource === 'attached study only' && !context.bars?.length) {
    throw new CatalogError('inputSource', 'Attach an OHLC file or select the synthetic example.');
  }
  if (context.bars?.length && v.inputSource !== 'synthetic example') {
    const origin =
      context.source === 'synthetic'
        ? 'Synthetic study'
        : context.source === 'local'
          ? 'Local study'
          : 'Attached study';
    return {
      bars: context.bars,
      origin: origin + ' · ' + (context.symbol || context.datasetId || 'attached bars'),
      id: context.datasetId ?? 'attached bars',
      unit: context.unit?.trim() || 'quote units',
    };
  }
  return {
    bars: exampleTape,
    origin: 'Synthetic worked example',
    id: 'atlas-tape-example/1',
    unit: 'example points',
  };
}

function stamp(bar: CatalogBar, index: number) {
  return bar.timestamp ?? bar.time ?? 'Observation ' + (index + 1);
}
function atBar(v: Values, length: number) {
  return (integer(v, 'asOfBar', 0, length) || length) - 1;
}
function unitLabel(v: Values) {
  const unit = v.volumeUnit.trim();
  if (!unit)
    throw new CatalogError('volumeUnit', 'Name the volume unit or enter “reported units”.');
  return unit;
}
function volumeOf(bar: CatalogBar): Decimal | null {
  if (bar.volume === undefined || bar.volume.trim() === '') return null;
  const value = strNumber(bar.volume, 'inputSource');
  if (value.lt(0)) throw new CatalogError('inputSource', 'Volume must be zero or positive.');
  return value;
}
function rangeOf(bar: CatalogBar) {
  const span = strNumber(bar.high, 'inputSource').minus(strNumber(bar.low, 'inputSource'));
  if (span.lt(0)) throw new CatalogError('inputSource', 'A bar high must be at least its low.');
  return span;
}
function sum(numbers: Decimal[]) {
  return numbers.reduce((total, next) => total.plus(next), new Decimal(0));
}
function againstPrior(current: Decimal | null, samples: Decimal[], size: number) {
  const coverage = samples.length + '/' + size;
  const mean = samples.length === size ? sum(samples).div(size) : null;
  const ratio = current !== null && mean !== null && !mean.isZero() ? current.div(mean) : null;
  const reason =
    current === null
      ? 'Current value missing'
      : !mean
        ? 'Prior coverage ' + coverage
        : mean.isZero()
          ? 'Zero prior mean'
          : '';
  return { mean, ratio, reason, coverage };
}

const volumeRange = define(
  'volume-range',
  'Volume and range',
  'Structure',
  modern,
  'Compare the latest reported volume and high-low span with the same preceding bars.',
  'For each measure, divide the current value by the arithmetic mean of the preceding N bars.',
  [tapeSource, endBar, numberField('lookback', 'Prior observations', '5'), volumeUnit],
  (v, c) => {
    const record = tape(v, c);
    const end = atBar(v, record.bars.length);
    const size = integer(v, 'lookback', 1, 500);
    const start = Math.max(0, end - size);
    const prior = record.bars.slice(start, end);
    const ranges = prior.map(rangeOf);
    const volumes = prior.map(volumeOf);
    const current = record.bars[end];
    const span = rangeOf(current);
    const qty = volumeOf(current);
    const range = againstPrior(span, ranges, size);
    const volume = againstPrior(
      qty,
      volumes.filter((x): x is Decimal => x !== null),
      size,
    );
    const observedAt = stamp(current, end);
    const rows: Cell[][] = [
      [
        'Current · ' + observedAt,
        span,
        qty ?? 'Missing',
        range.ratio ?? range.reason,
        volume.ratio ?? volume.reason,
      ],
      [
        'Prior mean',
        range.mean ?? range.coverage + ' bars',
        volume.mean ?? volume.coverage + ' reported',
        'Reference',
        'Reference',
      ],
    ];
    prior.forEach((bar, i) =>
      rows.push([
        'Prior · ' + stamp(bar, start + i),
        ranges[i],
        volumes[i] ?? 'Missing',
        'Input',
        'Input',
      ]),
    );
    return table(
      [
        'Observation',
        'High − low · ' + record.unit,
        'Volume · ' + unitLabel(v),
        'Range / mean · ×',
        'Volume / mean · ×',
      ],
      rows,
      [
        record.origin +
          '. Bar ' +
          (end + 1) +
          ' is the observation. The baseline ends at the preceding bar.',
        'Each mean requires ' +
          size +
          ' preceding values. Recorded zero counts as a value. Missing volume leaves the range calculation available.',
        'Ratios measure relative size. The arithmetic window and its length are Atlas conventions.',
      ],
      {
        metadata: {
          dataOrigin: record.origin,
          datasetId: record.id,
          bar: end + 1,
          observedAt,
          lookback: size,
          volumeUnit: unitLabel(v),
          priceUnit: record.unit,
          priorVolumeCoverage: volume.coverage,
          priorRangeCoverage: range.coverage,
          volumeMean: volume.mean?.toString() ?? null,
          rangeMean: range.mean?.toString() ?? null,
          volumeRatio: volume.ratio?.toString() ?? null,
          rangeRatio: range.ratio?.toString() ?? null,
        },
      },
    );
  },
  [
    'relative volume',
    'volume of sales',
    'normal or average moves',
    'participation',
    'high-low span',
  ],
  stockSelector + ', p. 62 and pp. 77–78 · normal moves and U. S. Steel volume',
);

const closeBalance = define(
  'close-balance',
  'Closing balance ledger',
  'Structure',
  modern,
  'Record each closing gain, loss or unchanged close and count consecutive observations.',
  'Credit = max(0, C[t] − C[t−1]). Debit = max(0, C[t−1] − C[t]). Count successive changes with the same sign.',
  [
    tapeSource,
    endBar,
    numberField('threshold', 'Run length · Gann example 3', '3'),
    numberField('showRows', 'Latest ledger rows to display', '12'),
  ],
  (v, c) => {
    const record = tape(v, c);
    const end = atBar(v, record.bars.length);
    const threshold = integer(v, 'threshold', 1, 1000);
    const show = integer(v, 'showRows', 1, 500);
    const rows: Cell[][] = [];
    let previous: Decimal | null = null;
    let previousSign = 0;
    let run = 0;
    let hits = 0;
    for (let i = 0; i <= end; i++) {
      const bar = record.bars[i];
      const close = strNumber(bar.close, 'inputSource');
      const change = previous === null ? null : close.minus(previous);
      const sign = change?.cmp(0) ?? 0;
      run = sign === 0 ? 0 : sign === previousSign ? run + 1 : 1;
      if (run === threshold) hits++;
      if (i >= end - show + 1) {
        rows.push([
          stamp(bar, i),
          close,
          change === null ? 'Opening balance' : Decimal.max(change, 0),
          change === null ? 'Opening balance' : Decimal.max(change.neg(), 0),
          sign > 0 ? 'Credit' : sign < 0 ? 'Debit' : change === null ? 'Anchor' : 'Unchanged',
          run,
          run === threshold ? 'Threshold reached' : run > threshold ? 'Continuing run' : 'No event',
        ]);
      }
      previous = close;
      previousSign = sign;
    }
    return table(
      [
        'Observation',
        'Close · ' + record.unit,
        'Credit · ' + record.unit,
        'Debit · ' + record.unit,
        'Entry',
        'Run · changes',
        'At this close',
      ],
      rows,
      [
        record.origin +
          '. Read every close through bar ' +
          (end + 1) +
          ' before selecting the latest ' +
          rows.length +
          ' rows.',
        'An equal close resets both runs. Mark the first close that reaches the selected run length, once per uninterrupted run.',
        'Gann illustrates three daily changes. Applying other thresholds or bar frequencies is an explicit adaptation.',
      ],
      {
        metadata: {
          dataOrigin: record.origin,
          datasetId: record.id,
          observedAt: stamp(record.bars[end], end),
          bar: end + 1,
          threshold,
          thresholdEvents: hits,
          lastRun: run,
          lastDirection: previousSign,
          priceUnit: record.unit,
        },
      },
    );
  },
  ['credit and debit', 'how to balance a stock', 'consecutive closes', 'three closing gains'],
  stockSelector + ', ch. V, pp. 67–73 · closing ledger and U. S. Steel',
);

function elapsedHours(bars: CatalogBar[], start: number, end: number) {
  const from = bars[start].timestamp ?? bars[start].time;
  const to = bars[end].timestamp ?? bars[end].time;
  if (!from || !to) return null;
  const explicitZone = /T.*(?:Z|[+-]\d{2}:?\d{2})$/i;
  if (!explicitZone.test(from) || !explicitZone.test(to)) return null;
  const ms = Date.parse(to) - Date.parse(from);
  return Number.isFinite(ms) && ms >= 0 ? new Decimal(ms).div(3_600_000) : null;
}

function measuredCampaign(bars: CatalogBar[], start: number, end: number) {
  const open = strNumber(bars[start].close, 'inputSource');
  const close = strNumber(bars[end].close, 'inputSource');
  const intervals = end - start;
  const delta = close.minus(open);
  const volumes = bars.slice(start + 1, end + 1).map(volumeOf);
  const known = volumes.filter((value): value is Decimal => value !== null);
  const volume = known.length === intervals ? sum(known) : null;
  return {
    start: stamp(bars[start], start),
    end: stamp(bars[end], end),
    open,
    close,
    intervals,
    delta,
    rate: delta.div(intervals),
    hours: elapsedHours(bars, start, end),
    coverage: known.length + '/' + intervals,
    volume,
    averageVolume: volume?.div(intervals) ?? null,
  };
}

const campaignComparison = define(
  'campaign-comparison',
  'Campaign comparison',
  'Price × Time',
  modern,
  'Measure two recorded moves between chosen closing prices on one tape.',
  'Move = end close − start close. Rate = move / elapsed bar intervals. Volume sums (start, end].',
  [
    tapeSource,
    numberField('startA', 'A · start bar (all four 0 for automatic)', '0'),
    numberField('endA', 'A · end bar', '0'),
    numberField('startB', 'B · start bar', '0'),
    numberField('endB', 'B · end bar', '0'),
    volumeUnit,
  ],
  (v, c) => {
    const record = tape(v, c);
    const { bars } = record;
    const columns = ['Measurement', 'Campaign A', 'Campaign B', 'B minus A'];
    const origins = {
      dataOrigin: record.origin,
      datasetId: record.id,
      priceUnit: record.unit,
      volumeUnit: unitLabel(v),
    };
    const keys = ['startA', 'endA', 'startB', 'endB'] as const;
    let endpoints = keys.map((key) => integer(v, key, 0, bars.length));
    const auto = endpoints.every((n) => n === 0);
    if (auto) {
      if (bars.length < 3)
        return table(
          columns,
          [['Observed bars', String(bars.length), 'Three required', 'Insufficient history']],
          [record.origin + '. Two adjacent intervals require three closing observations.'],
          { metadata: { ...origins, status: 'insufficient history' } },
        );
      const width = Math.min(10, Math.floor((bars.length - 1) / 2));
      endpoints = [bars.length - 2 * width, bars.length - width, bars.length - width, bars.length];
    } else if (endpoints.includes(0)) {
      const field = keys[endpoints.indexOf(0)];
      throw new CatalogError(
        field,
        'Enter all four 1-based bar numbers or enter 0 in all four for automatic windows.',
      );
    }
    const [a0, a1, b0, b1] = endpoints.map((n) => n - 1);
    if (a0 >= a1) throw new CatalogError('endA', 'End A must follow start A.');
    if (b0 < a1) throw new CatalogError('startB', 'Start B may share end A or follow it.');
    if (b1 <= b0) throw new CatalogError('endB', 'End B must follow start B.');
    const a = measuredCampaign(bars, a0, a1);
    const b = measuredCampaign(bars, b0, b1);
    const diff = (label: string, left: Decimal | null, right: Decimal | null): Cell[] => [
      label,
      left ?? 'Unavailable',
      right ?? 'Unavailable',
      left !== null && right !== null ? right.minus(left) : 'Unavailable',
    ];
    const p = record.unit;
    const q = unitLabel(v);
    const rows: Cell[][] = [
      ['Start bar · 1-based', a0 + 1, b0 + 1, 'Anchor'],
      ['End bar · 1-based', a1 + 1, b1 + 1, 'Endpoint'],
      ['Start observation', a.start, b.start, 'Anchor'],
      ['End observation', a.end, b.end, 'Endpoint'],
      diff('Start close · ' + p, a.open, b.open),
      diff('End close · ' + p, a.close, b.close),
      ['Elapsed · bar intervals', a.intervals, b.intervals, b.intervals - a.intervals],
      diff('Elapsed · clock hours', a.hours, b.hours),
      diff('Signed move · ' + p, a.delta, b.delta),
      diff('Absolute move · ' + p, a.delta.abs(), b.delta.abs()),
      diff('Signed rate · ' + p + '/bar', a.rate, b.rate),
      ['Volume coverage · supplied/expected', a.coverage, b.coverage, 'Coverage'],
      diff('Total volume · ' + q, a.volume, b.volume),
      diff('Average volume · ' + q + '/bar', a.averageVolume, b.averageVolume),
    ];
    return table(
      columns,
      rows,
      [
        record.origin +
          '. ' +
          (auto
            ? 'Automatic windows take the latest two equal blocks of up to ten intervals.'
            : 'Anchors are the four supplied 1-based bar numbers.'),
        'Read only through end B. Both prices are observed closes. Clock hours include market closures between the two instants.',
        'Volume excludes the starting bar and includes the ending bar. A missing volume makes that interval’s total and mean unavailable.',
      ],
      {
        metadata: {
          ...origins,
          startA: a0 + 1,
          endA: a1 + 1,
          startB: b0 + 1,
          endB: b1 + 1,
          observedAt: b.end,
          observedThrough: b1 + 1,
          intervalPolicy: '(start, end]',
          priceBasis: 'observed closes',
          moveA: a.delta.toString(),
          moveB: b.delta.toString(),
          rateA: a.rate.toString(),
          rateB: b.rate.toString(),
          volumeA: a.volume?.toString() ?? null,
          volumeB: b.volume?.toString() ?? null,
        },
      },
    );
  },
  [
    'measured moves',
    'campaigns',
    'reaction duration',
    'time and price comparison',
    'volume per bar',
  ],
  stockSelector + ', pp. 23–24 and 77–78 · measured reactions and U. S. Steel intervals',
);

type SeriesKind = 'civil date' | 'UTC instant';
interface ClosingPoint {
  key: string;
  kind: SeriesKind;
  close: Decimal;
}

function comparisonKey(raw: string, field: string): { key: string; kind: SeriesKind } {
  const cleaned = raw.trim();
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
      civilEpoch(cleaned);
      return { key: cleaned, kind: 'civil date' };
    }
    if (/^\d{4}-\d{2}-\d{2}[T ].*(Z|[+-]\d{2}:?\d{2})$/i.test(cleaned)) {
      return { key: normalizeTimestamp(cleaned, 'UTC'), kind: 'UTC instant' };
    }
  } catch {
    throw new CatalogError(field, 'Invalid date or timestamp: ' + cleaned);
  }
  throw new CatalogError(field, 'Use YYYY-MM-DD or a timestamp with an explicit UTC offset.');
}

function closingSeries(pairs: [string, string][], field: string) {
  const points: ClosingPoint[] = [];
  for (const [time, rawClose] of pairs) {
    const current = comparisonKey(time, field);
    const prior = points.at(-1);
    if (prior && current.kind !== prior.kind)
      throw new CatalogError(field, 'Use one time basis throughout each series.');
    if (prior && current.key <= prior.key)
      throw new CatalogError(
        field,
        'Use unique observations in increasing time order near ' + time + '.',
      );
    points.push({ ...current, close: strNumber(rawClose, field) });
  }
  if (!points.length) throw new CatalogError(field, 'Supply at least one dated closing price.');
  return points;
}

function enteredCloses(raw: string, field: string) {
  const pairs: [string, string][] = [];
  for (const [i, line] of raw.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const cells = line.split(/[,\t]/).map((cell) => cell.trim());
    if (cells.length !== 2 || cells.some((cell) => !cell)) {
      throw new CatalogError(
        field,
        'Enter a date and a close separated by a comma on row ' + (i + 1) + '.',
      );
    }
    pairs.push([cells[0], cells[1]]);
  }
  return closingSeries(pairs, field);
}

const exampleA = '2024-01-02,100\n2024-01-03,102\n2024-01-04,101\n2024-01-05,106\n2024-01-08,108';
const exampleB = '2024-01-02,200\n2024-01-03,202\n2024-01-05,204\n2024-01-08,200';

const relativeStrength = define(
  'relative-strength',
  'Relative strength comparison',
  'Evidence',
  modern,
  'Compare two closing series on dates or instants shared by both records.',
  'Index = 100 × close / first common close. Relative performance in percentage points = index A − index B.',
  [
    choice('primarySource', 'Primary series A', ['entered ledger', 'attached study']),
    textField('labelA', 'Series A name or source', 'Synthetic example A'),
    textField('seriesA', 'A · date or offset timestamp, close per line', exampleA, 'textarea'),
    textField('labelB', 'Reference B name or source', 'Synthetic example B'),
    textField('seriesB', 'B · date or offset timestamp, close per line', exampleB, 'textarea'),
    textField('through', 'Last date or instant to include · optional', '', 'text', true),
    numberField('showRows', 'Latest common rows to display', '30'),
  ],
  (v, c) => {
    const attached = v.primarySource === 'attached study';
    if (attached && !c.bars?.length)
      throw new CatalogError('primarySource', 'Attach a dated study or select the entered ledger.');
    const nameA = attached
      ? 'Study · ' + (c.symbol || c.datasetId || 'attached bars')
      : v.labelA.trim();
    const nameB = v.labelB.trim();
    if (!nameA || !nameB)
      throw new CatalogError(
        nameA ? 'labelB' : 'labelA',
        'Name the series or identify its source.',
      );
    const a = attached
      ? closingSeries(
          c.bars!.map((bar) => [bar.timestamp ?? bar.time ?? '', bar.close]),
          'primarySource',
        )
      : enteredCloses(v.seriesA, 'seriesA');
    const b = enteredCloses(v.seriesB, 'seriesB');
    const show = integer(v, 'showRows', 1, 500);
    if (a[0].kind !== b[0].kind)
      throw new CatalogError(
        'seriesB',
        'Both ledgers must use civil dates, or both must use timestamps with UTC offsets.',
      );
    const through = v.through.trim() ? comparisonKey(v.through, 'through') : null;
    if (through && through.kind !== a[0].kind)
      throw new CatalogError('through', 'Use the same date or instant basis as the ledgers.');
    const eligibleA = through ? a.filter((row) => row.key <= through.key) : a;
    const eligibleB = through ? b.filter((row) => row.key <= through.key) : b;
    const reference = new Map(
      eligibleB.map((point, index) => [point.key, { close: point.close, index }]),
    );
    const shared: (ClosingPoint & { referenceClose: Decimal; breakBefore: boolean })[] = [];
    let priorA = -1;
    let priorB = -1;
    eligibleA.forEach((point, index) => {
      const match = reference.get(point.key);
      if (!match) return;
      const breakBefore = priorA >= 0 && (index > priorA + 1 || match.index > priorB + 1);
      shared.push({ ...point, referenceClose: match.close, breakBefore });
      priorA = index;
      priorB = match.index;
    });
    const shown = shared.slice(-show);
    const columns = [
      a[0].kind === 'civil date' ? 'Common date' : 'Common UTC instant',
      'A close',
      'B close',
      'A · base 100',
      'B · base 100',
      'A − B · pp',
    ];
    const originA = attached
      ? (c.source || 'attached') + ' study'
      : v.seriesA.trim() === exampleA
        ? 'synthetic example'
        : 'entered ledger';
    const originB = v.seriesB.trim() === exampleB ? 'synthetic example' : 'entered ledger';
    const meta = {
      dataOrigin: 'A · ' + originA + ' / B · ' + originB,
      datasetId: attached ? (c.datasetId ?? null) : null,
      primary: nameA,
      reference: nameB,
      priceAOrigin: originA,
      priceBOrigin: originB,
      timeBasis: a[0].kind,
      common: shared.length,
      countA: eligibleA.length,
      countB: eligibleB.length,
      unmatchedA: eligibleA.length - shared.length,
      unmatchedB: eligibleB.length - shared.length,
      cutoff: through?.key ?? null,
      breakBefore: shown.filter((point) => point.breakBefore).map((point) => point.key),
    };
    const sources =
      'A = ' +
      nameA +
      ' (' +
      originA +
      '). B = ' +
      nameB +
      ' (' +
      originB +
      '). Pair by ' +
      a[0].kind +
      '.';
    const unmatched =
      'Unpaired observations through this cutoff: A ' +
      meta.unmatchedA +
      ', B ' +
      meta.unmatchedB +
      '. Only shared observations enter the calculation.';
    if (!shared.length) {
      return table(
        columns,
        [
          [
            'No common observation',
            'Unavailable',
            'Unavailable',
            'Unavailable',
            'Unavailable',
            'Unavailable',
          ],
        ],
        [sources, unmatched],
        { metadata: { ...meta, baseAt: null, observedAt: null, gap: null } },
      );
    }
    const base = shared[0];
    const a0 = base.close;
    const b0 = base.referenceClose;
    if (!a0.gt(0) || !b0.gt(0))
      throw new CatalogError(
        !a0.gt(0) ? (attached ? 'primarySource' : 'seriesA') : 'seriesB',
        'Both first common closing prices must be positive for base-100 comparison.',
      );
    const rows = shown.map((point): Cell[] => {
      const ref = point.referenceClose;
      const indexA = point.close.mul(100).div(a0);
      const indexB = ref.mul(100).div(b0);
      return [point.key, point.close, ref, indexA, indexB, indexA.minus(indexB)];
    });
    return table(
      columns,
      rows,
      [
        sources,
        'Both closes on ' +
          base.key +
          ' define the common base of 100. A was ' +
          a0 +
          ' and B was ' +
          b0 +
          '.',
        unmatched,
        'The spread measures percentage-point price performance. Corporate actions and distributions follow the inputs supplied.',
      ],
      {
        metadata: {
          ...meta,
          baseAt: base.key,
          baseA: a0.toString(),
          baseB: b0.toString(),
          observedAt: shared.at(-1)!.key,
          gap: String(rows.at(-1)![5]),
        },
      },
    );
  },
  [
    'benchmark',
    'paired series',
    'comparison of motor stocks',
    'comparative strength',
    'comparative performance',
  ],
  stockSelector + ', ch. IV, pp. 49–50 and ch. VII, pp. 150–152 · comparing motor stocks',
);

export const atlasTapeMethods: Entry[] = [
  volumeRange,
  relativeStrength,
  campaignComparison,
  closeBalance,
];
