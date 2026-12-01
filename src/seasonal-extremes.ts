import { Decimal } from './core';
import { normalizeTimestamp } from './data';
import {
  CatalogError,
  choice,
  define,
  integer,
  modern,
  numberField,
  strNumber,
  table,
  type CatalogBar,
  type CatalogContext,
  type Cell,
  type Entry,
  type Values,
} from './catalog-types';

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const primaryPage =
  'https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf#page=87';

// One synthetic observation per listed month. The last year ends in April.
const sampleLevels = [
  [2022, [102, 105, 110, 115, 118, 120, 118, 115, 112, 109, 106, 104]],
  [2023, [104, 102, 99, 96, 98, 103, 108, 115, 120, 118, 114, 111]],
  [2024, [110, 111, 114, 112]],
] as const;
const exampleBars: CatalogBar[] = sampleLevels.flatMap(([year, levels]) =>
  levels.map((level, month) => ({
    timestamp: new Date(Date.UTC(year, month, 15, 16)).toISOString(),
    open: String(level),
    high: String(level + 2),
    low: String(level - 2),
    close: String(level + 1),
  })),
);

interface DatedExtreme {
  value: Decimal;
  date: string;
  instant: string;
  month: number;
}
interface ObservedYear {
  year: number;
  first: string;
  last: string;
  count: number;
  months: Set<number>;
  high: DatedExtreme;
  low: DatedExtreme;
}
function seasonalData(v: Values, c: CatalogContext) {
  if (v.inputSource === 'attached study only' && !c.bars?.length)
    throw new CatalogError('inputSource', 'Attach a dated study or select the synthetic example.');
  if (v.inputSource !== 'synthetic example' && c.bars?.length) {
    const kind =
      c.source === 'synthetic'
        ? 'Synthetic study'
        : c.source === 'local'
          ? 'Local study'
          : 'Attached study';
    return {
      bars: c.bars,
      zone: c.zone || 'UTC',
      unit: c.unit?.trim() || 'quote units',
      origin: kind + ' · ' + (c.symbol || c.datasetId || 'attached bars'),
      id: c.datasetId ?? null,
    };
  }
  return {
    bars: exampleBars,
    zone: 'UTC',
    unit: 'example quote units',
    origin: 'Synthetic multi-year example',
    id: 'seasonal-extremes-example/1',
  };
}

function localDay(format: Intl.DateTimeFormat, instant: string) {
  const parts = format.formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value;
  const year = Number(part('year'));
  const month = Number(part('month'));
  return {
    year,
    month,
    date: String(year).padStart(4, '0') + '-' + part('month') + '-' + part('day'),
  };
}

function collectYears(bars: CatalogBar[], cutoff: number, zone: string, from: number, to: number) {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat('en', {
      timeZone: zone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    throw new CatalogError('inputSource', 'The attached study requires a valid IANA time zone.');
  }
  const years = new Map<number, ObservedYear>();
  let previous = '';
  for (let i = 0; i < cutoff; i++) {
    const bar = bars[i];
    let instant: string;
    try {
      instant = normalizeTimestamp(bar.timestamp ?? bar.time ?? '', zone);
    } catch {
      throw new CatalogError('inputSource', 'Invalid timestamp at observation ' + (i + 1) + '.');
    }
    if (instant <= previous)
      throw new CatalogError(
        'inputSource',
        'Use unique bars in time order near observation ' + (i + 1) + '.',
      );
    previous = instant;
    const { year, month, date } = localDay(format, instant);
    if ((from && year < from) || (to && year > to)) continue;
    const high = strNumber(bar.high, 'inputSource');
    const low = strNumber(bar.low, 'inputSource');
    if (high.lt(low))
      throw new CatalogError('inputSource', 'High is below low at observation ' + (i + 1) + '.');
    const row = years.get(year);
    if (!row) {
      years.set(year, {
        year,
        first: date,
        last: date,
        count: 1,
        months: new Set([month]),
        high: { value: high, date, instant, month },
        low: { value: low, date, instant, month },
      });
    } else {
      row.last = date;
      row.count++;
      row.months.add(month);
      if (high.gt(row.high.value)) row.high = { value: high, date, instant, month };
      if (low.lt(row.low.value)) row.low = { value: low, date, instant, month };
    }
  }
  return { years: [...years.values()].sort((a, b) => a.year - b.year), asOf: previous };
}

function annualLedger(years: ObservedYear[], unit: string) {
  const columns = [
    'Civil year',
    'Observed local date window',
    'Bars',
    'Months present',
    'Observed high · ' + unit,
    'High local date / UTC instant',
    'Observed low · ' + unit,
    'Low local date / UTC instant',
    'Year coverage',
  ];
  const rows: Cell[][] = years.map((y) => [
    y.year,
    y.first + ' to ' + y.last,
    y.count,
    y.months.size +
      '/12 · ' +
      [...y.months]
        .sort((a, b) => a - b)
        .map((m) => String(m).padStart(2, '0'))
        .join(', '),
    y.high.value,
    y.high.date + ' / ' + y.high.instant,
    y.low.value,
    y.low.date + ' / ' + y.low.instant,
    y.months.size < 12
      ? 'Partial month coverage · sessions unverified'
      : 'All months sampled · sessions unverified',
  ]);
  if (!rows.length)
    rows.push([
      'No observed year',
      'Outside sample',
      0,
      '0/12',
      'Unavailable',
      'Unavailable',
      'Unavailable',
      'Unavailable',
      'No observations in selected years',
    ]);
  return { columns, rows };
}

function monthTally(years: ObservedYear[], pool: string) {
  const included =
    pool === 'years with all 12 months sampled' ? years.filter((y) => y.months.size === 12) : years;
  const columns = [
    'Month',
    'Years observed in month',
    'Sampled years in pool',
    'Annual highs',
    'Annual lows',
    'High count / sampled years',
    'Low count / sampled years',
  ];
  const rows: Cell[][] = monthNames.map((label, i) => {
    const month = i + 1;
    const present = included.filter((y) => y.months.has(month)).length;
    const highs = included.filter((y) => y.high.month === month).length;
    const lows = included.filter((y) => y.low.month === month).length;
    return [
      label,
      present,
      included.length,
      highs,
      lows,
      included.length ? highs + '/' + included.length : 'No eligible years',
      included.length ? lows + '/' + included.length : 'No eligible years',
    ];
  });
  return { columns, rows, included: included.length };
}

export const seasonalExtremes: Entry = define(
  'seasonal-extremes',
  'Seasonal extremes ledger',
  'Time',
  modern,
  'Date each observed year’s high and low, then count the months in which they occurred.',
  'In each local civil year, keep the earliest observed maximum high and minimum low. Count their calendar months across sampled years.',
  [
    choice('inputSource', 'Bar source', [
      'study if attached, else synthetic example',
      'attached study only',
      'synthetic example',
    ]),
    numberField('asOfBar', 'Inclusive last bar · 1-based, 0 for latest', '0'),
    numberField('yearFrom', 'First local civil year · 0 for earliest', '0'),
    numberField('yearTo', 'Last local civil year · 0 for latest', '0'),
    choice('seasonView', 'Ledger view', ['annual observations', 'month counts']),
    choice('yearPool', 'Month count denominator', [
      'all observed years',
      'years with all 12 months sampled',
    ]),
  ],
  (v, c) => {
    const source = seasonalData(v, c);
    const cutoff = integer(v, 'asOfBar', 0, source.bars.length) || source.bars.length;
    const from = integer(v, 'yearFrom', 0, 9999);
    const to = integer(v, 'yearTo', 0, 9999);
    if (from && to && from > to)
      throw new CatalogError('yearTo', 'Last year must equal or follow the first year.');
    const { years, asOf } = collectYears(source.bars, cutoff, source.zone, from, to);
    const months = v.seasonView === 'month counts';
    const pool = months ? monthTally(years, v.yearPool) : null;
    const { columns, rows } = pool ?? annualLedger(years, source.unit);
    const first = from || years[0]?.year;
    const last = to || years.at(-1)?.year;
    const unsampled = first && last ? Math.max(0, last - first + 1 - years.length) : null;
    const partial = years.filter((y) => y.months.size < 12).length;
    const steps = [
      source.origin +
        '. Group by year and month in ' +
        source.zone +
        '. Use bars through observation ' +
        cutoff +
        ' inclusive.',
      'Equal prices keep the earliest timestamp. A year contributes at most one high and one low.',
      years.length +
        ' observed years, including ' +
        partial +
        ' with fewer than 12 months sampled. ' +
        (unsampled === null
          ? ''
          : unsampled + ' years within the selected span have no observations. ') +
        'Session and contract-roll coverage require source records.',
    ];
    if (pool)
      steps.push(
        'Month counts use ' +
          pool.included +
          ' years under the selected rule. The month-coverage column counts how many of those years supplied a bar in the month.',
      );
    return table(columns, rows, steps, {
      metadata: {
        dataOrigin: source.origin,
        datasetId: source.id,
        zone: source.zone,
        priceUnit: source.unit,
        asOfBar: cutoff,
        observedAt: asOf,
        fromYear: from || null,
        toYear: to || null,
        observedYears: years.length,
        partialYears: partial,
        unsampledYears: unsampled,
        selectedBars: years.reduce((n, year) => n + year.count, 0),
        denominatorYears: pool?.included ?? null,
        coverage: 'exchange sessions unverified',
        sourceRecord: 'commodities-season',
        sourceLocator: primaryPage,
        tie: 'earliest observed timestamp',
      },
    });
  },
  [
    'seasonality',
    'seasonal history',
    'annual high and low dates',
    'commodity seasons',
    'month of extremes',
  ],
  'W. D. Gann, Master Commodities Course, lesson p. 8, compiled p. 84 · option extreme dates',
);
