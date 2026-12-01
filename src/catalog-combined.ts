import { Decimal, houseLadder, rotation, divisorLevel } from './core';
import {
  type Entry,
  type Values,
  type Cell,
  CatalogError,
  define,
  here,
  price,
  low,
  high,
  unit,
  multiplier,
  quote,
  timeframe,
  policy,
  choice,
  date,
  tol,
  numberField,
  bounds,
  num,
  seq,
  table,
  display,
  modern,
  house,
  math,
} from './catalog-types';
import { ratios } from './catalog-prices';
import { cycleCounts, timeFields, timeColumns, timeRow, calendarFields } from './catalog-time';

export interface Contributor {
  name: string;
  family: string;
  value: string;
  source: string;
}
export interface Band {
  low: string;
  high: string;
  center: string;
  families: string[];
  items: Contributor[];
}
export function cluster(contributors: Contributor[], delta: string): Band[] {
  const half = new Decimal(delta);
  if (!half.isFinite() || half.lt(0))
    throw new CatalogError('tolerance', 'Enter a finite nonnegative clustering tolerance.');
  const sorted = contributors
    .slice()
    .sort((a, b) => new Decimal(a.value).cmp(b.value) || a.name.localeCompare(b.name));
  const bands: Band[] = [];
  for (const item of sorted) {
    const value = new Decimal(item.value),
      prev = bands.at(-1);
    if (!prev || value.minus(prev.low).gt(half.mul(2))) {
      bands.push({
        low: item.value,
        high: item.value,
        center: item.value,
        families: [item.family],
        items: [item],
      });
    } else {
      prev.high = item.value;
      prev.center = value.plus(prev.low).div(2).toString();
      prev.items.push(item);
      if (!prev.families.includes(item.family)) prev.families.push(item.family);
    }
  }
  return bands;
}
function contributors(v: Values, mode: 'conf' | 'heat' | 'grid', legacy = false): Contributor[] {
  const p = num(v, 'price', 'positive'),
    out: Contributor[] = [];
  const m = v.m ? num(v, 'm', 'positive').toString() : '1',
    q = v.q ? num(v, 'q', 'positive') : new Decimal(1);
  const add = (name: string, family: string, value: string | null, source: string) => {
    if (value !== null) out.push({ name, family, value, source });
  };
  if (mode !== 'grid')
    for (const l of houseLadder(p, v.timeframe || '1D'))
      if (mode !== 'heat' || l.label !== 'Open')
        add('House ' + l.label, 'House ladder', l.raw, 'House');
  if (mode === 'grid') add('Anchor', 'Anchor', p.toString(), 'Anchor');
  const angles =
    mode === 'grid' ? [90, 180, 270, 360] : seq(1, 8).flatMap((i) => [i * 45, -i * 45]);
  for (const theta of angles) {
    const r = rotation(p.toString(), String(theta), q.toString(), m);
    if (mode === 'grid' || (r.raw !== null && (theta >= 0 || new Decimal(r.raw).gt(0))))
      add('Rotation ' + theta + '°', 'Root displacement', r.raw, 'Rotation');
  }
  for (const step of seq(1, mode === 'conf' ? 7 : 3))
    for (const sign of [-1, 1]) {
      const d = step * sign;
      let raw = rotation(p.toString(), String(d * 180), q.toString()).raw;
      if (legacy && mode === 'heat' && raw === null)
        raw = p.div(q).sqrt().plus(d).pow(2).mul(q).toString();
      if (legacy && mode === 'grid' && d < 0)
        raw = Decimal.max(q.mul('0.0001'), raw ?? '0').toString();
      if (mode !== 'conf' || d > 0 || (raw !== null && new Decimal(raw).gt(0)))
        add('Root step ' + (d > 0 ? '+' : '') + d, 'Root displacement', raw, 'Root steps');
      if (mode === 'grid') {
        const h = divisorLevel(p.div(q), 6, step, sign === 1 ? 1 : -1, legacy).raw;
        add(
          'Hexagon ' + d,
          'Divisor grid',
          h === null ? null : new Decimal(h).mul(q).toString(),
          'Hexagon',
        );
      }
    }
  if (mode === 'conf') {
    for (const [a, t] of ratios) {
      add(
        'Ratio ' + t + '×' + a + ' direct',
        'Price ratio',
        p.mul(a).div(t).toString(),
        'Ratio table',
      );
      add(
        'Ratio ' + t + '×' + a + ' reciprocal',
        'Price ratio',
        p.mul(t).div(a).toString(),
        'Ratio table',
      );
    }
    if (v.high || v.low) {
      const { lo, range } = bounds(v);
      for (const f of ['0', '0.236', '0.382', '0.5', '0.618', '0.786', '1'])
        add('Range ' + f, 'Range division', lo.plus(range.mul(f)).toString(), 'Range divisions');
    }
  }
  return out;
}
function legacyBands(items: Contributor[], fraction: Decimal): Band[] {
  const bins: { sum: Decimal; items: Contributor[]; center: Decimal }[] = [];
  for (const item of items.slice().sort((a, b) => new Decimal(a.value).cmp(b.value))) {
    const value = new Decimal(item.value);
    if (!value.gt(0)) continue;
    const bin = bins.find((b) => b.center.minus(value).abs().div(value).lte(fraction));
    if (bin) {
      bin.sum = bin.sum.plus(value);
      bin.items.push(item);
      bin.center = bin.sum.div(bin.items.length);
    } else bins.push({ sum: value, items: [item], center: value });
  }
  return bins.map((b) => ({
    low: b.items[0].value,
    high: b.items[b.items.length - 1].value,
    center: b.center.toString(),
    families: [...new Set(b.items.map((x) => x.source))],
    items: b.items,
  }));
}
function measuredDates(id: string, name: string, evidence = false): Entry {
  return define(
    id,
    name,
    evidence ? 'Evidence' : 'Price × Time',
    modern,
    'Which projected dates pair with fractions of the measured range?',
    'Date = anchor + count. Price = L + (H−L) × count/360.',
    [low, high, ...timeFields],
    (v) => {
      const { lo, range } = bounds(v);
      const counts = evidence ? [45, 90, 135, 180, 225, 270, 315, 360, 540, 720] : cycleCounts;
      const rows: Cell[][] = counts.map((n) => [
        ...timeRow(v, n, 'Range degrees'),
        lo.plus(range.mul(n).div(360)),
      ]);
      if (evidence)
        rows.push(...[144, 360, 720].map((n) => [...timeRow(v, n, 'Elapsed time'), 'N/A']));
      return table([...timeColumns, 'Level · points'], rows, [
        'The range and angle determine a constructed price. The selected count basis determines its date.',
      ]);
    },
    evidence ? ['projection ledger'] : ['pricetimesquare'],
    here(evidence ? 'calcBT' : 'calcPTS'),
  );
}
function scaledDates(id: string, name: string): Entry {
  const archive = id === 'pst';
  const counts = archive ? cycleCounts : [7, 14, 21, 30, 45, 60, 90, 120, 144, 180, 270, 360];
  return define(
    id,
    name,
    'Price × Time',
    modern,
    'Which two price coordinates accompany each elapsed cycle count?',
    'Upper = P + nu, lower = P − nu.',
    [price, { ...unit, label: 'Price per elapsed count · points', default: '1' }, ...timeFields],
    (v) => {
      const p = num(v, 'price', 'positive'),
        u = num(v, 'u', 'positive');
      const rows: Cell[][] = counts.map((n) => {
        const x = u.mul(n),
          below = p.minus(x);
        return [
          ...timeRow(v, n, archive ? 'Price/time degrees' : 'Equality set'),
          p.plus(x),
          archive ? Decimal.max(0, below) : below.gt(0) ? below : 'Outside price range',
        ];
      });
      return table([...timeColumns, 'Upper · points', 'Lower · points'], rows, [
        'Multiply each count by its stated price unit. ' +
          (archive
            ? 'The archived lower projection floors at zero.'
            : 'The archived ledger suppresses nonpositive lower levels.'),
      ]);
    },
    archive ? ['pricesquarestime'] : ['time price equality'],
    here(archive ? 'calcPST' : 'calcTPE'),
  );
}
export const combinedMethods: Entry[] = [
  measuredDates('pts', 'Range-degree dates'),
  measuredDates('bt', 'Projection ledger', true),
  scaledDates('pst', 'Price/time projections'),
  scaledDates('tpe', 'Price/time equality'),
  define(
    'sq144',
    'Square of 144',
    'Price × Time',
    modern,
    'Which grid prices and elapsed counts belong to their respective 144 sets?',
    'P ± n × u for the price set. Project the independent archival time set.',
    [
      price,
      { ...unit, label: 'Price grid unit · points', default: '1' },
      { ...date, optional: true },
      ...calendarFields,
    ],
    (v) => {
      const p = num(v, 'price', 'positive'),
        u = num(v, 'u', 'positive'),
        fs = [18, 36, 48, 72, 96, 108, 144];
      const rows: Cell[][] = [];
      for (const n of [...fs].reverse()) rows.push(['Price grid', n, p.plus(u.mul(n)), 'N/A']);
      rows.push(['Anchor', 0, p, v.date || 'N/A']);
      for (const n of fs)
        if (p.minus(u.mul(n)).gt(0)) rows.push(['Price grid', -n, p.minus(u.mul(n)), 'N/A']);
      if (v.date)
        for (const n of [18, 36, 72, 108, 144, 288, 432, 576, 720])
          rows.push(['Time set · ' + v.basis, n, 'N/A', timeRow(v, n, '144')[6]]);
      return table(['Set', 'Offset', 'Level · points', 'Date'], rows, [
        'Retain the independent price and time arrays. Numerical coincidences share their documented construction.',
      ]);
    },
    ['square-144'],
    here('calcSq144'),
  ),
  define(
    'backtest',
    'Single-window touch audit',
    'Evidence',
    house,
    'How many of six non-anchor ladder levels touched this supplied range?',
    '[low,high] intersects [L−δ,L+δ], δ = |L| × pct/100.',
    [price, low, high, timeframe, tol('0.15')],
    (v) => {
      const p = num(v, 'price', 'positive'),
        l = num(v, 'low'),
        h = num(v, 'high'),
        t = num(v, 'tolerance', 'nonnegative').div(100);
      if (h.lt(l)) throw new CatalogError('high', 'High must equal or exceed low.');
      let hits = 0;
      const rows = houseLadder(p, v.timeframe).map((x) => {
        const level = new Decimal(x.raw),
          d = level.abs().mul(t),
          hit = h.gte(level.minus(d)) && l.lte(level.plus(d));
        if (x.label !== 'Open' && hit) hits++;
        return [
          x.label,
          level,
          level.minus(d),
          level.plus(d),
          x.label === 'Open' ? 'Anchor · excluded' : hit ? 'Touched' : 'Missed',
        ];
      });
      return table(
        ['Tier', 'Level · points', 'Band low', 'Band high', 'Observation'],
        rows,
        [
          'Use inclusive range intersections. The anchor is excluded from the denominator.',
          hits + ' of 6 eligible levels touched this one range.',
        ],
        { metadata: { touched: hits, eligible: 6, unit: 'levels in one range' } },
      );
    },
    ['node-backtest'],
    here('calcBTest'),
  ),
  define(
    'conf',
    'Candidate inspector',
    'Confluence',
    house,
    'Which constructions fall inside the tolerance around a target?',
    '|level − target| ≤ |target| × pct/100.',
    [
      price,
      quote,
      numberField('target', 'Target price · points', '23603.38'),
      tol('0.5'),
      { ...low, default: '', optional: true },
      { ...high, default: '', optional: true },
    ],
    (v) => {
      const target = num(v, 'target', 'positive'),
        t = num(v, 'tolerance', 'nonnegative'),
        threshold = target.mul(t).div(100);
      const candidates = contributors(v, 'conf')
        .filter((c) => new Decimal(c.value).minus(target).abs().lte(threshold))
        .sort((a, b) =>
          new Decimal(a.value).minus(target).abs().cmp(new Decimal(b.value).minus(target).abs()),
        );
      return table(
        ['Contributor', 'Family', 'Level · points', 'Signed distance · %'],
        candidates.map((c) => [
          c.name,
          c.family,
          new Decimal(c.value),
          new Decimal(c.value).minus(target).div(target).mul(100),
        ]),
        [
          'Evaluate every contributing construction against the target using price units. The list includes coincident formulas.',
        ],
      );
    },
    ['confluence'],
    here('calcCnf'),
  ),
  define(
    'grid',
    'Mixed root grid',
    'Confluence',
    modern,
    'Which levels do the root-step, divisor and rotation constructions share?',
    'Combine three signed root steps, three signed divisor steps and four positive rotations.',
    [price, quote, policy],
    (v) => {
      const items = contributors(v, 'grid', v.policy === 'v18.2 replay').sort((a, b) =>
        new Decimal(b.value).cmp(a.value),
      );
      return table(
        ['Contributor', 'Formula family', 'Level · points'],
        items.map((c) => [c.name, c.family, new Decimal(c.value)]),
        [
          'Sort all emitted levels by price and retain identical levels from multiple constructions.',
        ],
      );
    },
    ['mixed grid'],
    here('calcGrid'),
  ),
  define(
    'heat',
    'Terrain',
    'Confluence',
    house,
    'Which narrow price bands contain distinct formula families?',
    'Sort by price. Keep a band only while max − min ≤ 2δ, with δ fixed at the anchor.',
    [
      price,
      quote,
      multiplier,
      timeframe,
      tol('0.25'),
      choice('clustering', 'Clustering convention', ['bounded span', 'v18.2 replay']),
    ],
    (v) => {
      const p = num(v, 'price', 'positive'),
        t = num(v, 'tolerance', 'nonnegative').div(100),
        legacy = v.clustering === 'v18.2 replay';
      const items = contributors(v, 'heat', legacy),
        delta = p.mul(t);
      let bands = legacy ? legacyBands(items, t) : cluster(items, delta.toString());
      bands.sort(
        (a, b) =>
          b.families.length - a.families.length ||
          new Decimal(a.center).minus(p).abs().cmp(new Decimal(b.center).minus(p).abs()),
      );
      if (legacy) bands = bands.slice(0, 14);
      const details: Record<string, string[][]> = {};
      const rows = bands.map((b, i) => {
        const id = 'Band ' + (i + 1);
        details[id] = b.items.map((c) => [c.name, c.family, new Decimal(c.value).toString()]);
        return [
          id,
          new Decimal(b.center),
          new Decimal(b.high).minus(b.low),
          b.families.length,
          b.items.length,
          b.families.join(' · '),
        ];
      });
      return table(
        [
          'Band',
          'Centre · points',
          'Width · points',
          legacy ? 'Archive modules' : 'Distinct families',
          'Contributors',
          'Contributing families',
        ],
        rows,
        [
          legacy
            ? 'Replay the v18.2 running-centre matcher and module count.'
            : 'Use the midpoint of the closed minimum–maximum span. Each family contributes one vote.',
          'Inspect an individual band to read every contributor and its raw level.',
        ],
        {
          details,
          metadata: {
            clustering: legacy ? 'ATELIER v18.2 running centre' : 'bounded-span/1.0',
            delta: delta.toString(),
            quoteUnit: 'points',
            quoteScale: v.q,
          },
        },
      );
    },
    ['confluence-heat', 'terrain', 'heat map'],
    here('heatSources / calcHeat'),
  ),
  define(
    'alert',
    'Proximity bands',
    'Confluence',
    house,
    'Where does an observed price sit inside the house ladder?',
    'Locate the enclosing ladder levels and measure signed distance from each.',
    [price, numberField('observed', 'Observed price · points', '23510'), timeframe, tol('0.15')],
    (v) => {
      const p = num(v, 'price', 'positive'),
        o = num(v, 'observed', 'positive'),
        t = num(v, 'tolerance', 'nonnegative').div(100);
      const levels = houseLadder(p, v.timeframe).map((x) => ({
        label: x.label,
        value: new Decimal(x.raw),
      }));
      const floor = levels.filter((x) => x.value.lte(o)).at(-1),
        ceil = levels.find((x) => x.value.gte(o));
      const band =
        floor?.label === ceil?.label
          ? 'At ' + floor?.label
          : [floor?.label ?? 'Below ladder', ceil?.label ?? 'Above ladder'].join(' → ');
      return table(
        ['Tier', 'Level · points', 'Observed − level', 'Local reading'],
        levels.map((x) => [
          x.label,
          x.value,
          o.minus(x.value),
          o.minus(x.value).abs().lte(o.mul(t)) ? 'Near' : 'Outside tolerance',
        ]),
        [
          band + '. Compare the supplied observation with each constructed level.',
          'This reading is local to the study.',
        ],
        { metadata: { observation: o.toString(), band } },
      );
    },
    ['alert bands'],
    here('calcAlert'),
  ),
];
