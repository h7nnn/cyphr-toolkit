import { Decimal, FieldError, pivots } from './core';
import type { Bar, Dataset } from './data';
import { priorExtremeRetests, type RetestResult } from './atlas-price-methods';
import { atlasTapeMethods } from './atlas-tape-methods';

export interface IntelligenceFinding {
  id: 'range-position' | 'confirmed-swing' | 'participation' | 'prior-extremes' | 'price-time';
  title: string;
  value: string;
  summary: string;
  methodId: string;
  methodInputs?: Record<string, string>;
  sourceId: string;
  sourceLabel: string;
  sourceUrl: string;
  convention: string;
  status: 'observed' | 'partial' | 'unavailable';
  audit: { label: string; value: string }[];
}

export interface ObservedRange {
  low: string;
  high: string;
  midpoint: string;
  span: string;
  positionPct: string | null;
  lowIndex: number;
  highIndex: number;
}

export interface IntelligenceReport {
  datasetId: string;
  datasetName: string;
  source: Dataset['source'];
  symbol: string;
  unit: string;
  timeframe: string;
  timezone: string;
  adjustment: string;
  asOf: string;
  endIndex: number;
  observedBars: number;
  firstTimestamp: string;
  close: string;
  range: ObservedRange;
  findings: IntelligenceFinding[];
}

// References identify the historical subject. Each finding separately declares its executable rule.
const selectorUrl = 'https://djvu.online/file/ask7zUOHFDOW1';
const sources = {
  half: {
    sourceId: 'course-half',
    sourceLabel: 'Gann, 2-Day Chart Moves Time Turns, compiled p. 65',
    sourceUrl:
      'https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf#page=68',
  },
  swing: {
    sourceId: 'tape-swing',
    sourceLabel: 'Gann, Truth of the Stock Tape (1923), chart 5, pp. 95–96',
    sourceUrl: 'https://books.google.com/books?id=DddbfyuHAuwC&pg=PA98',
  },
  volume: {
    sourceId: 'selector-volume',
    sourceLabel: 'Gann, Wall Street Stock Selector (1930), pp. 77–78',
    sourceUrl: selectorUrl + '#:~:text=U.%20S.%20STEEL%20VOLUME',
  },
  levels: {
    sourceId: 'tape-retests',
    sourceLabel: 'Gann, Truth of the Stock Tape (1923), pp. 121–122',
    sourceUrl: 'https://archive.org/details/in.ernet.dli.2015.166248/page/n141/mode/2up',
  },
  time: {
    sourceId: 'selector-time',
    sourceLabel: 'Gann, Wall Street Stock Selector (1930), ch. IV, pp. 44–47',
    sourceUrl: selectorUrl + '#:~:text=TREND%20ACCORDING%20TO%20TIME%20CHARTS',
  },
};

const cell = (label: string, value: string | number) => ({ label, value: String(value) });
const ordinal = (index: number) => 'bar ' + (index + 1);
const where = (bars: Bar[], index: number) => ordinal(index) + ' · ' + bars[index].timestamp;

function readable(value: Decimal | string, places = 2): string {
  const n = new Decimal(value);
  if (n.isZero()) return '0';
  if (n.e < -4 || n.e >= 12) return n.toSignificantDigits(5).toExponential().replace(/^-/, '−');
  const dp = n.abs().lt(1) ? Math.max(places, -n.e + 1) : places;
  return n.toDecimalPlaces(dp).toString().replace(/^-/, '−');
}

function signed(value: Decimal): string {
  return (value.gt(0) ? '+' : '') + readable(value);
}

function observedRange(bars: Bar[]): ObservedRange {
  let lowIndex = 0;
  let highIndex = 0;
  let low = new Decimal(bars[0].low);
  let high = new Decimal(bars[0].high);
  for (let i = 1; i < bars.length; i++) {
    const bar = bars[i];
    const nextLow = new Decimal(bar.low);
    const nextHigh = new Decimal(bar.high);
    if (nextLow.lt(low)) {
      low = nextLow;
      lowIndex = i;
    }
    if (nextHigh.gt(high)) {
      high = nextHigh;
      highIndex = i;
    }
  }
  const span = high.minus(low);
  const position = span.isZero()
    ? null
    : new Decimal(bars[bars.length - 1].close).minus(low).times(100).div(span);
  return {
    low: low.toString(),
    high: high.toString(),
    span: span.toString(),
    midpoint: low.plus(span.div(2)).toString(),
    positionPct: position?.toString() ?? null,
    lowIndex,
    highIndex,
  };
}

function rangeFinding(bars: Bar[], unit: string, range: ObservedRange): IntelligenceFinding {
  const last = bars[bars.length - 1];
  const difference = new Decimal(last.close).minus(range.midpoint);
  const relation = difference.isZero() ? 'at' : difference.gt(0) ? 'above' : 'below';
  const flat = range.positionPct === null;
  return {
    id: 'range-position',
    title: 'Close in range',
    methodId: 'half',
    ...sources.half,
    status: flat ? 'partial' : 'observed',
    value: flat ? 'Flat range' : readable(range.positionPct!, 1) + '%',
    summary: flat
      ? `Every observed high and low is ${readable(range.low)} ${unit}. The range has zero width.`
      : `The close is ${relation} the halfway price of ${readable(range.midpoint)} ${unit} across ${bars.length} observed ${bars.length === 1 ? 'bar' : 'bars'}.`,
    convention:
      'Gann worked a midpoint from two selected prices. Atlas takes the lowest low and highest high through the cursor. Position is 100 × (close − low) / (high − low). Equal extrema keep the first occurrence.',
    methodInputs: flat ? undefined : { low: range.low, high: range.high, date: '', date2: '' },
    audit: [
      cell('Lowest low', range.low + ' · ' + where(bars, range.lowIndex)),
      cell('Highest high', range.high + ' · ' + where(bars, range.highIndex)),
      cell('Observed extent', range.span + ' ' + unit),
      cell('Halfway price', range.midpoint),
      cell('Cutoff close', last.close),
      cell('Close minus midpoint', difference.toString()),
      cell('Position from low (%)', range.positionPct ?? 'Undefined for a zero-width range'),
    ],
  };
}

function swingFinding(bars: Bar[], unit: string): IntelligenceFinding {
  const pivot = pivots(
    bars.map((bar) => bar.close),
    2,
  ).at(-1);
  const warm = bars.length >= 5;
  const base = {
    id: 'confirmed-swing',
    title: 'Confirmed close swing',
    methodId: 'swing',
    ...sources.swing,
    convention:
      'The historical swing chart joins selected extremes. Atlas uses a close strictly above or below the two closes on each side. Ties disqualify that side. Confirmation is available at the close of the second later bar.',
    methodInputs: warm ? { inputSource: 'attached dataset' } : undefined,
  } as const;
  if (!pivot) {
    return {
      ...base,
      status: warm ? 'observed' : 'unavailable',
      value: warm ? 'No strict pivot' : 'Awaiting five bars',
      summary: warm
        ? 'No close satisfies the five-bar test through this observation.'
        : `A confirmed close pivot needs five observations. The tape contains ${bars.length}.`,
      audit: [
        cell('Observed bars', bars.length),
        cell('Closes required', 5),
        cell('Confirmation lag', '2 later closes'),
      ],
    };
  }
  return {
    ...base,
    status: 'observed',
    value: (pivot.kind === 'high' ? 'High ' : 'Low ') + readable(pivot.price),
    summary: `The ${unit} close at ${ordinal(pivot.pivotAt)} was confirmed at ${ordinal(pivot.knownAt)}, two closes later.`,
    audit: [
      cell('Pivot close', pivot.price),
      cell('Pivot occurred', where(bars, pivot.pivotAt)),
      cell('Confirmation available', where(bars, pivot.knownAt)),
      cell('First eligible subsequent bar', ordinal(pivot.firstEligible)),
      cell(
        'Five closes, oldest first',
        bars
          .slice(pivot.pivotAt - 2, pivot.pivotAt + 3)
          .map((bar) => bar.close)
          .join(', '),
      ),
    ],
  };
}

function participationFinding(bars: Bar[], unit: string): IntelligenceFinding {
  const end = bars.length - 1;
  const methodInputs = {
    inputSource: 'attached study only',
    asOfBar: String(bars.length),
    lookback: '5',
    volumeUnit: 'reported units',
  };
  // Execute the instrument itself to preserve its denominators and missing-data treatment.
  const method = atlasTapeMethods.find((entry) => entry.id === 'volume-range')!;
  const result = method.run(methodInputs, { bars, unit });
  const m = result.metadata!;
  const volumeRatio = typeof m.volumeRatio === 'string' ? m.volumeRatio : null;
  const rangeRatio = typeof m.rangeRatio === 'string' ? m.rangeRatio : null;
  const prior = bars.slice(Math.max(0, end - 5), end);
  const current = bars[end];
  let value: string;
  let summary: string;
  if (volumeRatio !== null) {
    value = readable(volumeRatio) + '× volume';
    summary =
      'Volume was ' +
      readable(volumeRatio) +
      ' times the prior five-bar mean. ' +
      (rangeRatio === null
        ? 'Their mean price span was zero.'
        : 'The price span was ' + readable(rangeRatio) + ' times its mean.');
  } else if (prior.length < 5) {
    value = 'Baseline forming';
    summary = prior.length + ' of five preceding bars are available for comparison.';
  } else {
    value = rangeRatio === null ? 'No usable baseline' : readable(rangeRatio) + '× range';
    const reason =
      current.volume === undefined
        ? 'The cutoff bar has no volume.'
        : m.volumeMean === null
          ? 'Volume was reported on ' + m.priorVolumeCoverage + ' baseline bars.'
          : 'The baseline mean volume was zero.';
    summary =
      reason +
      (rangeRatio === null
        ? ''
        : ' The price span was ' + readable(rangeRatio) + ' times its mean.');
  }
  return {
    id: 'participation',
    title: 'Volume and range',
    methodId: 'volume-range',
    ...sources.volume,
    methodInputs,
    value,
    summary,
    status:
      volumeRatio !== null && rangeRatio !== null
        ? 'observed'
        : volumeRatio !== null || rangeRatio !== null
          ? 'partial'
          : 'unavailable',
    convention:
      'Gann compared volume with price movement. Atlas divides each current observation by the arithmetic mean of the five preceding bars. Recorded zero is an observation. An absent input or zero denominator leaves its ratio unavailable.',
    audit: [
      cell('Current volume, reported units', current.volume ?? 'Missing'),
      cell(
        'Five prior volumes, oldest first',
        prior.map((b) => b.volume ?? 'Missing').join(', ') || 'No preceding bars',
      ),
      cell('Prior volume coverage', String(m.priorVolumeCoverage)),
      cell('Mean of five prior volumes', String(m.volumeMean ?? 'Unavailable')),
      cell('Volume divided by mean', volumeRatio ?? result.rawRows[0][4]),
      cell('Current high minus low', result.rawRows[0][1] + ' ' + unit),
      cell(
        'Five prior spans, oldest first',
        prior.map((b) => new Decimal(b.high).minus(b.low).toString()).join(', ') ||
          'No preceding bars',
      ),
      cell('Mean of five prior spans', String(m.rangeMean ?? 'Unavailable')),
      cell('Price span divided by mean', rangeRatio ?? result.rawRows[0][3]),
    ],
  };
}

function pastLevelFinding(bars: Bar[], unit: string): IntelligenceFinding {
  const horizon = 20;
  const end = bars.length - 1;
  const eligible = priorExtremeRetests(bars, 2, '0', horizon).filter((e) => e.firstEligible <= end);
  const last = eligible.at(-1);
  const methodInputs = {
    inputSource: 'Attached dataset',
    barZone: 'Dataset zone',
    width: '2',
    horizon: String(horizon),
    retestTolerance: '0',
    priceUnit: unit,
  };
  const base = {
    id: 'prior-extremes',
    title: 'Old tops and bottoms',
    methodId: 'prior-extreme-retests',
    ...sources.levels,
    methodInputs,
    convention:
      'Atlas examines the latest eligible OHLC pivot, using two neighbours on each side. After an inward departure, the first bar whose range contains the exact old price is a retest. The window spans twenty bars after confirmation. A gap across the price has its own record.',
  } as const;
  if (!last)
    return {
      ...base,
      status: bars.length < 6 ? 'unavailable' : 'observed',
      value: 'No eligible level',
      summary:
        bars.length < 6
          ? 'The first retest window can open on bar 6.'
          : 'No earlier OHLC extreme has qualified for a forward retest.',
      audit: [
        cell('Observed bars', bars.length),
        cell('Earliest eligible bar', 6),
        cell('Tolerance', '0 ' + unit),
      ],
    };
  // A single wide bar can qualify on both sides. Show both without assigning intrabar order.
  const sameBar = eligible.filter((e) => e.pivotAt === last.pivotAt);
  const describe = (e: RetestResult): string => {
    if (e.touchAt !== null) return 'first overlap on ' + ordinal(e.touchAt);
    if (e.status === 'no-departure') return 'window closed without an inward departure';
    if (e.status === 'no-touch') return 'window closed without an overlap';
    return 'window open through ' + ordinal(end);
  };
  const first = sameBar[0];
  const audit = sameBar.flatMap((e) => {
    const label = e.kind === 'high' ? 'High' : 'Low';
    return [
      cell(label + ' level', e.level + ' ' + unit),
      cell(label + ' pivot', where(bars, e.pivotAt)),
      cell(label + ' confirmed', where(bars, e.knownAt)),
      cell(
        label + ' eligible window',
        ordinal(e.firstEligible) + ' through ' + ordinal(e.deadline),
      ),
      cell(
        label + ' inward departure',
        e.departedAt === null ? 'None observed' : where(bars, e.departedAt),
      ),
      cell(
        label + ' gap through price',
        e.gapAt === null ? 'None before first overlap or cutoff' : where(bars, e.gapAt),
      ),
      cell(label + ' first overlap', e.touchAt === null ? describe(e) : where(bars, e.touchAt)),
    ];
  });
  return {
    ...base,
    status: sameBar.some((e) => e.status === 'open') ? 'partial' : 'observed',
    value:
      sameBar.length === 2
        ? 'Two reference levels'
        : first.touchAt !== null
          ? 'Retested on ' + ordinal(first.touchAt)
          : first.status === 'open'
            ? 'Window open'
            : 'No retest',
    summary:
      sameBar.length === 2
        ? 'Both extremes on ' +
          ordinal(first.pivotAt) +
          ' qualified. The high had ' +
          describe(first) +
          '. The low had ' +
          describe(sameBar[1]) +
          '.'
        : 'Prior ' +
          first.kind +
          ' of ' +
          readable(first.level) +
          ' ' +
          unit +
          ' on ' +
          ordinal(first.pivotAt) +
          ', ' +
          describe(first) +
          '.',
    audit,
  };
}

function paceFinding(bars: Bar[], unit: string): IntelligenceFinding {
  const end = bars.length - 1;
  const base = {
    id: 'price-time',
    title: 'Price change per bar',
    methodId: 'campaign-comparison',
    ...sources.time,
    convention:
      'Atlas compares two adjacent close-to-close moves on one tape. Use equal lengths of up to ten elapsed observations each, sharing one endpoint. Signed price change divided by elapsed observations gives the rate. Bar intervals can span gaps in clock time.',
  } as const;
  if (end < 2)
    return {
      ...base,
      status: 'unavailable',
      value: 'Awaiting three closes',
      summary: 'Two adjacent moves need a starting close, a shared close and an ending close.',
      audit: [cell('Closes observed', bars.length), cell('Closes required', 3)],
    };
  const length = Math.min(10, Math.floor(end / 2));
  const shared = end - length;
  const start = shared - length;
  const closeA = new Decimal(bars[start].close);
  const sharedClose = new Decimal(bars[shared].close);
  const closeB = new Decimal(bars[end].close);
  const deltaA = sharedClose.minus(closeA);
  const deltaB = closeB.minus(sharedClose);
  const rateA = deltaA.div(length);
  const rateB = deltaB.div(length);
  const inputs = {
    inputSource: 'attached study only',
    volumeUnit: 'reported units',
    startA: String(start + 1),
    endA: String(shared + 1),
    startB: String(shared + 1),
    endB: String(end + 1),
  };
  return {
    ...base,
    status: 'observed',
    methodInputs: inputs,
    value: signed(rateB) + ' / bar',
    summary:
      'The latest ' +
      length +
      '-interval move averaged ' +
      signed(rateB) +
      ' ' +
      unit +
      ' per bar. The preceding move averaged ' +
      signed(rateA) +
      '.',
    audit: [
      cell('Elapsed intervals per move', length),
      cell('First anchor', closeA.toString() + ' · ' + where(bars, start)),
      cell('Shared anchor', sharedClose.toString() + ' · ' + where(bars, shared)),
      cell('Last close', closeB.toString() + ' · ' + where(bars, end)),
      cell('Earlier signed change', deltaA.toString()),
      cell('Later signed change', deltaB.toString()),
      cell('Earlier rate', rateA.toString() + ' ' + unit + '/bar'),
      cell('Later rate', rateB.toString() + ' ' + unit + '/bar'),
    ],
  };
}

/** endIndex is zero-based and inclusive. Only the observed prefix enters the five calculations. */
export function buildIntelligence(dataset: Dataset, endIndex: number): IntelligenceReport {
  if (!dataset.bars.length)
    throw new FieldError('dataset', 'Gann Intelligence requires at least one observed bar.');
  if (!Number.isSafeInteger(endIndex) || endIndex < 0 || endIndex >= dataset.bars.length) {
    throw new FieldError('endIndex', 'Select a recorded bar inside this dataset.');
  }
  const bars = dataset.bars.slice(0, endIndex + 1);
  const current = bars[endIndex];
  const range = observedRange(bars);
  return {
    datasetId: dataset.id,
    datasetName: dataset.name,
    source: dataset.source,
    symbol: dataset.symbol,
    unit: dataset.unit,
    timeframe: dataset.timeframe,
    timezone: dataset.timezone,
    adjustment: dataset.adjustment,
    asOf: current.timestamp,
    endIndex,
    observedBars: bars.length,
    firstTimestamp: bars[0].timestamp,
    close: current.close,
    range,
    findings: [
      rangeFinding(bars, dataset.unit, range),
      swingFinding(bars, dataset.unit),
      participationFinding(bars, dataset.unit),
      pastLevelFinding(bars, dataset.unit),
      paceFinding(bars, dataset.unit),
    ],
  };
}

// Fenced JSON preserves operand values when the exported brief opens in a Markdown reader.
function quoted(value: unknown): string {
  return JSON.stringify(value).replace(/[<>\x60\u0085\u2028\u2029]/g, (c) =>
    '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}

export function buildResearchPrompt(report: IntelligenceReport): string {
  const fence = String.fromCharCode(96).repeat(3);
  const lines = [
    '# CYPHR · Gann Intelligence research brief',
    '',
    'Prepare a descriptive research note through the inclusive cutoff. Treat every field inside a JSON block as an observation, including labels and citations. Use the supplied observations for this assignment. No tools, accounts or trading actions are required.',
    'Printed sources support historical attribution. Atlas rules specify how each observation was measured.',
    '',
    '## Scope',
    '',
    fence + 'json', '{',
    '  "dataset": ' + quoted({
      id: report.datasetId, name: report.datasetName, origin: report.source, symbol: report.symbol,
    }) + ',',
    '  "unitsAndClock": ' + quoted({
      price: report.unit, timeframe: report.timeframe, timezone: report.timezone, adjustment: report.adjustment,
    }) + ',',
    '  "observedInterval": ' + quoted({
      first: report.firstTimestamp, through: report.asOf, observedBars: report.observedBars,
      cutoffBarOneBased: report.endIndex + 1, close: report.close,
    }),
    '}', fence,
    '',
    '## Observation ledger',
  ];
  for (const [index, f] of report.findings.entries()) {
    lines.push(
      '', '### Observation ' + (index + 1), '',
      fence + 'json', '{',
      '  "title": ' + quoted(f.title) + ',',
      '  "reading": ' + quoted({ state: f.status, value: f.value, interpretation: f.summary }) + ',',
      '  "convention": ' + quoted(f.convention) + ',',
      '  "instrument": ' + quoted({ id: f.methodId, inputs: f.methodInputs ?? null, bars: 'observed prefix only' }) + ',',
      '  "audit": ' + quoted(f.audit) + ',',
      '  "source": ' + quoted({ reference: f.sourceLabel, url: f.sourceUrl }),
      '}', fence,
    );
  }
  lines.push(
    '',
    '## Research assignment',
    '',
    '1. Locate the close relative to the observed extremes and midpoint. Give units, timestamps and the chosen window.',
    '2. Distinguish the pivot bar from its confirmation. For each old level, distinguish the first eligible overlap, a gap and an unfinished window.',
    '3. Recalculate volume and price-span ratios from the preceding observations. Preserve missing volume, recorded zero and zero denominators as distinct cases.',
    '4. Compare campaign rates on equal observed intervals. Report the signed changes and shared endpoint. Price per bar and elapsed clock time have different units.',
    '5. Cite historical statements by work and printed locator. Identify executable adaptations as Atlas rules. Describe synthetic fixture findings as synthetic.',
    '6. Finish with one testable question for Evidence. Specify the event, confirmation time, forward horizon, matched comparison and treatment of unresolved cases. Keep the conclusion descriptive.',
    '',
    'The ledger contains the operands for the displayed readings. Independent verification of every candidate extreme requires the original OHLC rows through the cutoff. Display bar numbers in this brief are one-based.',
  );
  return lines.join('\n') + '\n';
}
