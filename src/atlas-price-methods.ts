import { Decimal } from './core';
import { civilEpoch, normalizeTimestamp } from './data';
import {
  CatalogError,
  choice,
  define,
  integer,
  modern,
  num,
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

const tape = 'https://archive.org/details/in.ernet.dli.2015.166248/page/n';
const priceSources = {
  halfWeek:
    'https://www.ganngrids.com/__static/cad49e14ae74c1e3f140c1a941a1e0d3/w-d-gannmasterstockmarketcourse.pdf#page=122',
  weekly: tape + '97/mode/1up',
  monthly: tape + '104/mode/1up',
  moves: tape + '125/mode/1up',
  oldLevels: tape + '141/mode/2up',
};
const exampleText = [
  '2025-03-03,100,102,99,101',
  '2025-03-04,101,105,100,104',
  '2025-03-05,104,109,103,108',
  '2025-03-06,106,107,102,103',
  '2025-03-07,103,105,100,101',
  '2025-03-10,102,108,101,107',
  '2025-03-11,107,109,105,108',
  '2025-03-12,106,108,101,102',
  '2025-03-13,102,104,98,99',
  '2025-03-14,101,105,100,104',
].join('\n');
const inputs = [
  choice('inputSource', 'Bar source', ['Synthetic example', 'Attached dataset', 'Manual OHLC']),
  textField(
    'ohlc',
    'Manual OHLC rows · timestamp, open, high, low, close',
    exampleText,
    'textarea',
  ),
  textField('barZone', 'Calendar and unzoned input · IANA zone', 'Dataset zone'),
  textField('priceUnit', 'Price unit for manual or example bars', 'points'),
];
interface PriceBar {
  timestamp: string;
  open: Decimal;
  high: Decimal;
  low: Decimal;
  close: Decimal;
}
interface PriceSeries {
  bars: PriceBar[];
  zone: string;
  unit: string;
  source: string;
  datasetId: string | null;
}
const noValue = '∅';
const day = 86400000;

function readSeries(v: Values, context: CatalogContext): PriceSeries {
  const attached = v.inputSource === 'Attached dataset';
  const zone =
    v.barZone === 'Dataset zone' ? (attached ? context.zone || 'UTC' : 'UTC') : v.barZone.trim();
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
  } catch {
    throw new CatalogError('barZone', 'Enter a valid IANA timezone.');
  }
  const unit = (attached ? context.unit || v.priceUnit : v.priceUnit).trim();
  if (!unit) throw new CatalogError('priceUnit', 'Enter the quote unit for the data.');
  let data: CatalogBar[];
  let source: string;
  if (attached) {
    if (!context.bars?.length)
      throw new CatalogError('inputSource', 'Attach a dated OHLC dataset to this study.');
    data = context.bars;
    source =
      context.source === 'synthetic' ||
      (context.source === undefined && context.datasetId?.startsWith('synthetic-'))
        ? 'Synthetic attached dataset'
        : 'Attached dataset';
  } else {
    const example = v.inputSource === 'Synthetic example';
    if (!example && v.inputSource !== 'Manual OHLC')
      throw new CatalogError('inputSource', 'Select a supported bar source.');
    source = example ? 'Synthetic example' : 'Manual OHLC';
    const text = example ? exampleText : v.ohlc;
    data = text
      .trim()
      .split(/\r?\n/)
      .filter((row) => row.trim())
      .map((row, i) => {
        const cells = row.trim().split(/\s*,\s*/);
        if (cells.length !== 5)
          throw new CatalogError(
            'ohlc',
            'Row ' + (i + 1) + ' needs timestamp, open, high, low and close.',
          );
        return {
          timestamp: cells[0],
          open: cells[1],
          high: cells[2],
          low: cells[3],
          close: cells[4],
        };
      });
  }
  if (!data.length) throw new CatalogError('ohlc', 'Enter at least one dated OHLC row.');
  let previous = '';
  const bars = data.map((raw, i) => {
    let timestamp: string;
    try {
      timestamp = normalizeTimestamp(raw.timestamp ?? raw.time ?? '', zone);
    } catch (e) {
      throw new CatalogError(
        'ohlc',
        'Row ' + (i + 1) + ' has an invalid timestamp. ' + (e instanceof Error ? e.message : ''),
      );
    }
    if (timestamp <= previous)
      throw new CatalogError(
        'ohlc',
        'Timestamps must be unique and increasing at row ' + (i + 1) + '.',
      );
    previous = timestamp;
    const open = strNumber(raw.open, 'ohlc'),
      high = strNumber(raw.high, 'ohlc'),
      low = strNumber(raw.low, 'ohlc'),
      close = strNumber(raw.close, 'ohlc');
    if (high.lt(low) || open.lt(low) || close.lt(low) || open.gt(high) || close.gt(high))
      throw new CatalogError(
        'ohlc',
        'The high and low must contain open and close on row ' + (i + 1) + '.',
      );
    return { timestamp, open, high, low, close };
  });
  return { bars, zone, unit, source, datasetId: attached ? (context.datasetId ?? null) : null };
}
function provenance(series: PriceSeries) {
  return {
    dataOrigin: series.source,
    datasetId: series.datasetId,
    zone: series.zone,
    priceUnit: series.unit,
    sourceBars: series.bars.length,
  };
}
function isoDay(epoch: number) {
  return new Date(Math.max(-62135596800000, Math.min(253402214400000, epoch)))
    .toISOString()
    .slice(0, 10);
}
function localDates(series: PriceSeries) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: series.zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return series.bars.map((b) => {
    const p = Object.fromEntries(
      fmt.formatToParts(new Date(b.timestamp)).map((x) => [x.type, x.value]),
    );
    return p.year.padStart(4, '0') + '-' + p.month + '-' + p.day;
  });
}
type Period = 'week' | 'month' | 'half-week';
function interval(key: string, period: Period): [string, string] {
  const epoch = civilEpoch(key);
  if (period === 'half-week') {
    const weekday = new Date(epoch).getUTCDay();
    const first = epoch - (weekday <= 3 ? weekday - 1 : weekday - 4) * day;
    return [isoDay(first), isoDay(first + 2 * day)];
  }
  if (period === 'week') {
    const monday = epoch - ((new Date(epoch).getUTCDay() + 6) % 7) * day;
    return [isoDay(monday), isoDay(monday + 6 * day)];
  }
  const end = new Date(epoch);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return [key.slice(0, 7) + '-01', isoDay(+end)];
}
interface PeriodBars {
  first: number;
  last: number;
  high: number;
  low: number;
  count: number;
  observed: Map<string, number>;
}
function aggregate(v: Values, ctx: CatalogContext) {
  const series = readSeries(v, ctx),
    dates = localDates(series),
    period: Period =
      v.period === 'Monthly' ? 'month' : v.period === 'Historical half-week' ? 'half-week' : 'week';
  const mode = v.coverage,
    assessed = mode !== 'Observed bars only',
    listed = mode === 'One bar per listed session';
  let sessionStart = '',
    sessionEnd = '';
  const declared = new Set<string>();
  if (listed) {
    sessionStart = v.sessionStart;
    sessionEnd = v.sessionEnd;
    try {
      civilEpoch(sessionStart);
      civilEpoch(sessionEnd);
    } catch {
      throw new CatalogError('sessionStart', 'Enter valid first and last coverage dates.');
    }
    if (sessionStart > sessionEnd)
      throw new CatalogError('sessionEnd', 'The last coverage date must follow the first.');
    for (const d of v.expectedSessions
      .trim()
      .split(/[\s,;]+/)
      .filter(Boolean)) {
      try {
        civilEpoch(d);
      } catch {
        throw new CatalogError(
          'expectedSessions',
          'Use one YYYY-MM-DD civil date per expected session.',
        );
      }
      if (d < sessionStart || d > sessionEnd)
        throw new CatalogError(
          'expectedSessions',
          'Each listed session must lie within the coverage dates.',
        );
      if (declared.has(d))
        throw new CatalogError('expectedSessions', 'Each session date must appear once.');
      declared.add(d);
    }
  }
  const grouped = new Map<string, PeriodBars>();
  let excludedSundays = 0;
  for (let i = 0; i < series.bars.length; i++) {
    if (period === 'half-week' && new Date(civilEpoch(dates[i])).getUTCDay() === 0) {
      excludedSundays++;
      continue;
    }
    const start = interval(dates[i], period)[0];
    const g = grouped.get(start) ?? {
      first: i,
      last: i,
      high: i,
      low: i,
      count: 0,
      observed: new Map<string, number>(),
    };
    g.count++;
    g.last = i;
    if (series.bars[i].high.gt(series.bars[g.high].high)) g.high = i;
    if (series.bars[i].low.lt(series.bars[g.low].low)) g.low = i;
    g.observed.set(dates[i], (g.observed.get(dates[i]) || 0) + 1);
    grouped.set(start, g);
  }
  const rows: Cell[][] = [],
    details: Record<string, string[][]> = {};
  const keys = [...grouped.keys()].sort();
  let start = keys[0];
  const last = keys.at(-1);
  let complete = 0,
    partial = 0;
  while (start && last && start <= last) {
    const [_, end] = interval(start, period),
      g = grouped.get(start);
    const expected = new Set<string>();
    const covered = !listed || (start >= sessionStart && end <= sessionEnd);
    if (assessed && covered)
      for (let t = civilEpoch(start); t <= civilEpoch(end); t += day) {
        const wd = new Date(t).getUTCDay();
        const d = isoDay(t);
        if (listed ? declared.has(d) : mode === 'One bar per civil day' || (wd !== 0 && wd !== 6))
          expected.add(d);
      }
    const days = g?.observed ?? new Map<string, number>();
    const missing = assessed && covered ? [...expected].filter((d) => !days.has(d)) : [];
    const extra =
      assessed && covered ? [...days].filter(([d]) => !expected.has(d)).map(([d]) => d) : [];
    const repeated = assessed && covered ? [...days].filter(([, n]) => n > 1).map(([d]) => d) : [];
    const state = !covered
      ? 'Calendar outside coverage'
      : !g
        ? listed && !expected.size
          ? 'No sessions expected'
          : 'No observations'
        : !assessed
          ? 'Unverified'
          : extra.length || repeated.length
            ? 'Cadence mismatch'
            : missing.length
              ? 'Partial'
              : 'Complete for declared cadence';
    if (state === 'Complete for declared cadence') complete++;
    else if (assessed) partial++;
    const lo = g ? series.bars[g.low].low : null,
      hi = g ? series.bars[g.high].high : null;
    rows.push([
      start,
      end,
      lo ?? noValue,
      hi ?? noValue,
      lo && hi ? lo.plus(hi).div(2) : noValue,
      g?.count ?? 0,
      days.size,
      assessed && covered ? expected.size : noValue,
      state,
      g ? series.bars[g.last].timestamp : noValue,
      ...(period === 'half-week'
        ? [new Date(civilEpoch(start)).getUTCDay() === 1 ? 'Mon–Wed' : 'Thu–Sat']
        : []),
    ]);
    if (g) {
      details[start] = [
        ['Earliest low', series.bars[g.low].timestamp, lo!.toString()],
        ['Earliest high', series.bars[g.high].timestamp, hi!.toString()],
        ['First open', series.bars[g.first].timestamp, series.bars[g.first].open.toString()],
        ['Last close', series.bars[g.last].timestamp, series.bars[g.last].close.toString()],
      ];
    } else details[start] = [];
    if (missing.length) details[start].push(['Missing dates', missing.join(', '), '']);
    if (extra.length) details[start].push(['Unexpected dates', extra.join(', '), '']);
    if (repeated.length)
      details[start].push(['Multiple bars in a daily slot', repeated.join(', '), '']);
    if (start === last) break;
    let next = civilEpoch(end) + day;
    if (period === 'half-week' && new Date(next).getUTCDay() === 0) next += day;
    start = isoDay(next);
  }
  return table(
    [
      'Period start',
      'Period end',
      'Low · ' + series.unit,
      'High · ' + series.unit,
      'Midrange · ' + series.unit,
      'Bars',
      'Observed days',
      'Expected days',
      'Coverage',
      'Last observed timestamp',
      ...(period === 'half-week' ? ['Historical group'] : []),
    ],
    rows,
    [
      'Group dated bars in ' +
        series.zone +
        '. A week starts on Monday. A month starts on its first civil date.',
      ...(period === 'half-week'
        ? [
            'Gann’s historical half-week runs Monday to Wednesday and Thursday to Saturday. Excluded Sunday bars: ' +
              excludedSundays +
              '.' +
              (grouped.size ? '' : ' No bars fall inside the historical groups.'),
          ]
        : []),
      'Read the lowest low and highest high. The midrange is their arithmetic mean. Ties retain the earliest observed timestamp.',
      'A declared daily cadence checks the entire period, including its edges. Weekday coverage models Monday through Friday, with holidays unmodeled. Observed-only coverage leaves completeness unverified.',
    ],
    {
      details,
      metadata: {
        ...provenance(series),
        period,
        coverageMode: mode,
        sourceLocator:
          period === 'week'
            ? priceSources.weekly
            : period === 'month'
              ? priceSources.monthly
              : priceSources.halfWeek,
        excludedSundayBars: excludedSundays,
        completePeriods: complete,
        partialOrMismatchedPeriods: partial,
        synthetic: series.source.startsWith('Synthetic') ? 'Yes' : 'No',
      },
    },
  );
}

interface Turn {
  kind: 'high' | 'low';
  value: Decimal;
  pivotAt: number;
  knownAt: number | null;
}
function closeReversals(closes: Decimal[], threshold: Decimal): Turn[] {
  const turns: Turn[] = [];
  let low = 0,
    high = 0,
    leg: 'up' | 'down' | 'undecided' = 'undecided',
    candidate = 0;
  for (let i = 1; i < closes.length; i++) {
    const p = closes[i];
    if (leg === 'undecided') {
      if (p.lt(closes[low])) low = i;
      if (p.gt(closes[high])) high = i;
      if (closes[high].minus(closes[low]).lt(threshold)) continue;
      leg = high > low ? 'up' : 'down';
      const first = leg === 'up' ? low : high;
      turns.push({
        kind: leg === 'up' ? 'low' : 'high',
        value: closes[first],
        pivotAt: first,
        knownAt: i,
      });
      candidate = leg === 'up' ? high : low;
      continue;
    }
    const up: boolean = leg === 'up';
    if (up ? p.gt(closes[candidate]) : p.lt(closes[candidate])) {
      candidate = i;
      continue;
    }
    const reaction = up ? closes[candidate].minus(p) : p.minus(closes[candidate]);
    if (reaction.gte(threshold)) {
      turns.push({
        kind: up ? 'high' : 'low',
        value: closes[candidate],
        pivotAt: candidate,
        knownAt: i,
      });
      leg = up ? 'down' : 'up';
      candidate = i;
    }
  }
  if (leg === 'undecided') {
    turns.push(
      { kind: 'low', value: closes[low], pivotAt: low, knownAt: null },
      { kind: 'high', value: closes[high], pivotAt: high, knownAt: null },
    );
  } else {
    turns.push({
      kind: leg === 'up' ? 'high' : 'low',
      value: closes[candidate],
      pivotAt: candidate,
      knownAt: null,
    });
  }
  return turns;
}
function reversals(v: Values, ctx: CatalogContext) {
  const series = readSeries(v, ctx),
    threshold = num(v, 'reversalPoints', 'positive'),
    bars = series.bars;
  const turns = closeReversals(
    bars.map((b) => b.close),
    threshold,
  );
  const rows = turns.map((t, i) => {
    const prior = i ? turns[i - 1] : null;
    const label =
      t.knownAt === null
        ? turns.every((x) => x.knownAt === null)
          ? 'Undecided'
          : 'Provisional'
        : 'Confirmed';
    const move = prior && prior.knownAt !== null ? t.value.minus(prior.value) : null;
    return [
      label,
      t.kind,
      t.pivotAt,
      bars[t.pivotAt].timestamp,
      t.value,
      t.knownAt ?? noValue,
      t.knownAt === null ? noValue : bars[t.knownAt].timestamp,
      t.knownAt === null ? noValue : t.knownAt + 1,
      move ?? noValue,
    ];
  });
  return table(
    [
      'Status',
      'Turning extreme',
      'Extreme bar',
      'Extreme timestamp',
      'Close · ' + series.unit,
      'Known at bar',
      'Confirmation bar timestamp',
      'First eligible bar',
      'Signed leg · ' + series.unit,
    ],
    rows,
    [
      'Read one close per bar in timestamp order. The first excursion of at least ' +
        threshold.toString() +
        ' ' +
        series.unit +
        ' establishes the direction.',
      'Track the strict running extreme. An opposite close at least one threshold away confirms that extreme. Equal extrema retain their first bar.',
      'The confirmation timestamp identifies the completed input bar. A forward observation may begin on its next bar. The terminal extreme stays provisional.',
      'Gann’s U.S. Steel plate records three-point moves. This executable close-only rule and its initialization are modern conventions.',
    ],
    {
      metadata: {
        ...provenance(series),
        rule: 'close-extreme-reversal/1.0',
        threshold: threshold.toString(),
        confirmed: turns.filter((t) => t.knownAt !== null).length,
        priceBasis: 'Close',
        sourceLocator: priceSources.moves,
      },
    },
  );
}

export interface RetestResult {
  kind: 'high' | 'low';
  level: string;
  pivotAt: number;
  knownAt: number;
  firstEligible: number;
  deadline: number;
  departedAt: number | null;
  gapAt: number | null;
  touchAt: number | null;
  status: 'touched' | 'open' | 'no-touch' | 'no-departure';
}
interface RangeBar {
  high: Decimal;
  low: Decimal;
  close: Decimal;
}
function retestsOf(bars: RangeBar[], width: number, tol: Decimal, horizon: number): RetestResult[] {
  const out: RetestResult[] = [];
  for (let i = width; i + width < bars.length; i++) {
    let isHigh = true,
      isLow = true;
    for (let j = i - width; j <= i + width && (isHigh || isLow); j++) {
      if (j === i) continue;
      isHigh = isHigh && bars[i].high.gt(bars[j].high);
      isLow = isLow && bars[i].low.lt(bars[j].low);
    }
    for (const kind of ['high', 'low'] as const) {
      if (kind === 'high' ? !isHigh : !isLow) continue;
      const upper = kind === 'high',
        level = bars[i][kind],
        lo = level.minus(tol),
        hi = level.plus(tol);
      const knownAt = i + width,
        firstEligible = knownAt + 1,
        deadline = firstEligible + horizon - 1;
      const event: RetestResult = {
        kind,
        level: level.toString(),
        pivotAt: i,
        knownAt,
        firstEligible,
        deadline,
        departedAt: null,
        gapAt: null,
        touchAt: null,
        status: 'open',
      };
      for (let j = i + 1; j <= Math.min(deadline, bars.length - 1); j++) {
        const bar = bars[j];
        if (event.departedAt === null) {
          if (upper ? bar.high.lt(lo) : bar.low.gt(hi)) event.departedAt = j;
          continue;
        }
        if (j < firstEligible) {
          if (bar.low.lte(hi) && bar.high.gte(lo)) event.departedAt = null;
          continue;
        }
        if (bar.low.lte(hi) && bar.high.gte(lo)) {
          event.touchAt = j;
          event.status = 'touched';
          break;
        }
        if (event.gapAt === null) {
          const previous = bars[j - 1].close;
          if (upper ? previous.lt(lo) && bar.low.gt(hi) : previous.gt(hi) && bar.high.lt(lo))
            event.gapAt = j;
        }
      }
      if (event.touchAt === null && deadline < bars.length)
        event.status = event.departedAt === null ? 'no-departure' : 'no-touch';
      out.push(event);
    }
  }
  return out;
}
/** Bar indices refer to the caller's chronological OHLC array. Tolerance is in quote units. */
export function priorExtremeRetests(
  bars: readonly CatalogBar[],
  width = 2,
  tolerance = '0',
  horizon = 20,
): RetestResult[] {
  if (!Number.isSafeInteger(width) || width < 1 || width > 50)
    throw new CatalogError('width', 'Choose 1 to 50 neighbours.');
  if (!Number.isSafeInteger(horizon) || horizon < 1 || horizon > 10000)
    throw new CatalogError('horizon', 'Choose a horizon of 1 to 10000 bars.');
  const band = strNumber(tolerance, 'retestTolerance');
  if (band.lt(0))
    throw new CatalogError('retestTolerance', 'Enter zero or a positive tolerance in quote units.');
  const ranges = bars.map((b, i) => {
    const high = strNumber(b.high, 'ohlc'),
      low = strNumber(b.low, 'ohlc'),
      close = strNumber(b.close, 'ohlc'),
      open = strNumber(b.open, 'ohlc');
    if (low.gt(high) || close.lt(low) || close.gt(high) || open.lt(low) || open.gt(high))
      throw new CatalogError('ohlc', 'Invalid OHLC range on bar ' + i + '.');
    return { high, low, close };
  });
  return retestsOf(ranges, width, band, horizon);
}
function retests(v: Values, ctx: CatalogContext) {
  const series = readSeries(v, ctx),
    bars = series.bars,
    width = integer(v, 'width', 1, 50),
    horizon = integer(v, 'horizon', 1, 10000),
    delta = num(v, 'retestTolerance', 'nonnegative');
  const events = retestsOf(bars, width, delta, horizon);
  const labels: Record<RetestResult['status'], string> = {
    touched: 'First retest',
    open: 'Open window',
    'no-touch': 'No overlap in horizon',
    'no-departure': 'No inward departure',
  };
  const rows = events.map((e) => [
    e.kind,
    e.pivotAt,
    new Decimal(e.level),
    e.knownAt,
    bars[e.knownAt].timestamp,
    e.firstEligible,
    e.deadline,
    e.departedAt ?? noValue,
    e.gapAt ?? noValue,
    e.touchAt ?? noValue,
    e.touchAt === null ? noValue : bars[e.touchAt].timestamp,
    labels[e.status],
  ]);
  return table(
    [
      'Extreme',
      'Pivot bar',
      'Level · ' + series.unit,
      'Known at bar',
      'Confirmation bar timestamp',
      'First eligible bar',
      'Last eligible bar',
      'Inward departure bar',
      'First gap bar',
      'First overlap bar',
      'Overlap timestamp',
      'Observation',
    ],
    rows,
    [
      bars.length < 2 * width + 1
        ? 'Insufficient bars to confirm a pivot. This width needs ' +
          (2 * width + 1) +
          ' completed bars.'
        : 'Examined ' + bars.length + ' completed bars for strict extrema.',
      'A pivot high strictly exceeds neighbouring highs and a pivot low falls strictly below neighbouring lows. Compare ' +
        width +
        ' bars on each side. The level is known when the rightmost neighbour completes.',
      'Establish a departure inside the old range first. At a prior high one bar must lie wholly below the tolerance band. At a prior low it must lie wholly above. Confirmation bars may establish that departure. An overlap before eligibility clears it.',
      'Score the first inclusive intersection with the closed band from the bar after confirmation through the declared horizon. A gap from the prior close to a bar wholly beyond the band is recorded separately.',
      'An open window has incomplete forward coverage. Each eligible level contributes at most one retest. A bar can confirm both a high and a low without assigning within-bar order.',
    ],
    {
      metadata: {
        ...provenance(series),
        rule: 'strict-ohlc-departure-first-overlap/1.0',
        width,
        horizon,
        tolerance: delta.toString(),
        toleranceUnit: series.unit,
        confirmedExtremes: events.length,
        touches: events.filter((e) => e.touchAt !== null).length,
        openWindows: events.filter((e) => e.status === 'open').length,
        sourceLocator: priceSources.oldLevels,
      },
    },
  );
}

export const atlasPriceMethods: Entry[] = [
  define(
    'period-range-chart',
    'Weekly and monthly ranges',
    'Structure',
    'Gann primary',
    'Which highs and lows belong to each period, and how much of that period is covered?',
    'Period high = maximum observed high. Period low = minimum observed low. Midrange = (high + low) / 2.',
    [
      ...inputs,
      choice('period', 'Period', ['Weekly', 'Monthly', 'Historical half-week']),
      choice('coverage', 'Expected coverage', [
        'Observed bars only',
        'One bar per weekday',
        'One bar per civil day',
        'One bar per listed session',
      ]),
      textField('sessionStart', 'Listed calendar coverage begins', '2025-03-03', 'date'),
      textField('sessionEnd', 'Listed calendar coverage ends', '2025-03-16', 'date'),
      textField(
        'expectedSessions',
        'Expected session dates for a listed calendar',
        exampleText
          .split('\n')
          .map((row) => row.slice(0, 10))
          .join('\n'),
        'textarea',
      ),
    ],
    aggregate,
    [
      'weekly chart',
      'monthly chart',
      'weekly mean point',
      'historical half-week',
      'semi-weekly chart',
      'Studebaker',
      'U.S. Rubber',
    ],
    'W. D. Gann, Truth of the Stock Tape (1923), charts 2 and 3, pp. 77, 84. The Basis of My Forecasting Method, GA-2, printed compilation p. 119, semi-weekly chart and weekly mean point.',
  ),
  define(
    'three-point-chart',
    'Three-point reversal chart',
    'Structure',
    modern,
    'At which later bar did a fixed price reversal confirm an earlier extreme?',
    'After an up leg, a close ≤ peak − threshold confirms the peak. Reverse the inequality after a down leg.',
    [...inputs, numberField('reversalPoints', 'Reversal threshold · price units', '3')],
    reversals,
    ['3 point chart', 'three point moves', 'fixed point reversal', 'U.S. Steel'],
    'W. D. Gann, Truth of the Stock Tape (1923), p. 104 and chart 7 on p. 105. GRATICULE close-only convention v1.',
  ),
  define(
    'prior-extreme-retests',
    'Old tops and bottoms',
    'Structure',
    modern,
    'After a prior extreme becomes knowable, when does the observed range first intersect it again?',
    'Strict N-neighbour OHLC pivot, followed by inward departure and first inclusive band overlap in a fixed forward horizon.',
    [
      ...inputs,
      numberField('width', 'Neighbours on each side · bars', '2'),
      numberField('retestTolerance', 'Tolerance each side · price units', '0'),
      numberField('horizon', 'Forward horizon · bars', '4'),
    ],
    retests,
    ['prior extreme retests', 'old highs and lows', 'old tops', 'old bottoms'],
    'W. D. Gann, Truth of the Stock Tape (1923), pp. 121–122. GRATICULE confirmed-pivot retest protocol v1.',
  ),
];
