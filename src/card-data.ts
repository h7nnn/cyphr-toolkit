import { ordinate, rotation, signed } from './core';
import type { Card } from './export-card';
import { angleText } from './html';
import { intervalLabel } from './live-feed';
import {
  D,
  compactPrice,
  dayCounts,
  ids,
  kinds,
  names,
  plusDays,
  ratios,
  type Reading,
  type Setup,
} from './seven';

const weekday = (date: string) =>
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
    new Date(date + 'T00:00:00Z').getUTCDay()
  ];
const count = (days: number) => '+' + days + (days === 1 ? ' day' : ' days');

// Materialize the entire ledger here so replay and control changes cannot alter an open preview.
export function sevenCard(r: Reading, o: Setup, t: number, reading: string): Card {
  const { market, minutes, demo, options } = r.source;
  if (market.venue === 'Deriv') throw Error('Use the setup export for broker data.');
  if (!names[t]) throw Error('Choose a Core Seven method.');
  const value = (p: string | null) => compactPrice(r, p, 20);
  // An explicit input can have more decimal places than the underlying tape.
  const input = (p: string) => compactPrice({ ...r, dp: Math.max(r.dp, D(p).dp()) }, p, 20);
  const anchor: [string, string] = [
    o.base
      ? 'Manual anchor'
      : r.manual
        ? 'Manual ' + options?.manual?.field
        : r.fixture
          ? 'Pinned low'
          : 'Anchor price',
    input(r.price),
  ];
  const source = demo ? 'Synthetic example' : market.venue === 'Kraken' ? 'Kraken spot' : market.venue;
  const time = new Date(r.cutoff).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  const base = {
    method: ids[t],
    filename:
      'CYPHR-' + market.pair.replace(/[^a-z0-9_-]+/gi, '-') + '-' + names[t].replaceAll(' ', '-'),
    title: names[t],
    chartTitle: kinds[t],
    series: 'Price study',
    subtitle: [market.symbol, intervalLabel(minutes), time].join(' / '),
    unit: market.venue === 'Local CSV' ? market.unit : market.symbol.split('/')[1] || 'points',
    source: source + ' · ' + r.b.length + (r.b.length === 1 ? ' bar' : ' bars'),
    fingerprint: 'Tick ' + market.tick,
    detail: ['At close', reading] as [string, string],
    reading: r.levels[t] == null ? 'Unavailable' : value(r.levels[t]),
  };
  if (t === 0) {
    const rows = r.ladder.map(({ label, raw, factor, offset }) => [
      label === 'Open' ? label : (label.startsWith('L') ? 'Lower ' : 'Upper ') + label[1],
      signed(D(offset).times(factor).times(o.offset).times(100)) + '%',
      value(raw),
    ]);
    return {
      ...base,
      readingLabel: rows[o.tier]?.[0] ?? 'Opening level',
      facts: [
        [o.open ? 'Manual open' : 'Period open', r.open ? input(r.open) : 'Unavailable'],
        ['Period', r.frame],
        ['Spacing', o.offset + '×'],
      ],
      columns: ['Tier', 'From open', 'Level'],
      rows,
      highlight: rows.length ? o.tier : undefined,
    };
  }
  if (t === 1 || t === 3) {
    const degrees = t === 1;
    const selected = degrees ? o.angle : o.ring;
    const steps = degrees
      ? Array.from({ length: 17 }, (_, i) => (8 - i) * 45)
      : Array.from({ length: 15 }, (_, i) => 7 - i);
    if (!steps.includes(selected)) steps.push(selected);
    steps.sort((a, b) => b - a);
    const rows = steps.map((step) => {
      const angle = degrees ? step : step * 180;
      const result = rotation(
        r.price,
        String(angle),
        r.unit,
        degrees ? o.multiplier : '1',
        market.tick,
        r.dp,
      );
      const level = result.raw === null ? 'Outside domain' : value(result.raw);
      return degrees
        ? [angleText(angle), level, value(result.tickSnapped)]
        : [signed(step), angleText(angle), level];
    });
    return {
      ...base,
      reading: r.levels[t] === null ? 'Outside domain' : base.reading,
      readingLabel: degrees ? 'Rotated level' : 'Calculated level',
      facts: [
        anchor,
        degrees ? ['Rotation', angleText(o.angle)] : ['Root step', signed(o.ring)],
        degrees ? ['Multiplier', o.multiplier] : ['Close', value(r.last.close)],
      ],
      fingerprint: base.fingerprint + ' · q ' + r.unit,
      columns: degrees ? ['Rotation', 'Level', 'Nearest tick'] : ['Root step', 'Rotation', 'Level'],
      rows,
      highlight: steps.indexOf(selected),
    };
  }
  if (t === 2) {
    const days = [...new Set([...dayCounts, o.days])].sort((a, b) => a - b);
    return {
      ...base,
      series: 'Time study',
      unit: 'UTC',
      reading: r.when,
      readingLabel: 'Calendar date',
      facts: [
        [o.date ? 'Manual date' : 'Anchor date', r.date],
        ['Count', count(o.days)],
        ['Weekday', weekday(r.when)],
      ],
      fingerprint: 'Calendar days · UTC',
      columns: ['Count', 'Weekday', 'Date (UTC)'],
      rows: days.map((n) => {
        const date = plusDays(r.date, n);
        return [count(n), weekday(date), date];
      }),
      highlight: days.indexOf(o.days),
    };
  }
  if (t === 4) {
    return {
      ...base,
      readingLabel: ratios[o.ratio] + ' level',
      facts: [
        anchor,
        [o.scale ? 'Manual scale' : '1×1 per bar', r.scale ? input(r.scale) : 'Unavailable'],
        [o.bars ? 'Manual bars' : 'Elapsed bars', String(r.bars)],
      ],
      columns: ['Ratio', 'Change / bar', 'Level'],
      rows: ratios.map((ratio, i) => {
        const [a, b] = ratio.split('×');
        const slope = r.scale ? signed(ordinate('0', r.scale, 1, a, b, r.sign as 1 | -1)) : '—';
        return [ratio, slope, value(r.fans[i])];
      }),
      highlight: r.scale ? o.ratio : undefined,
    };
  }
  if (t === 5) {
    return {
      ...base,
      readingLabel: 'Range level',
      facts: [
        [o.low ? 'Manual low' : 'Range low', !o.low && r.badRange ? 'Unavailable' : input(r.low)],
        [o.high ? 'Manual high' : 'Range high', !o.high && r.badRange ? 'Unavailable' : input(r.high)],
        ['Divisions', String(o.divisions)],
      ],
      columns: ['Division', 'Range %', 'Level'],
      rows: r.badRange
        ? []
        : r.box.map((level, i) => [
            i + '/' + o.divisions,
            D(i).times(100).div(o.divisions).toDecimalPlaces(2) + '%',
            value(level),
          ]),
      highlight: r.badRange ? undefined : o.fraction,
    };
  }
  const { py, ch, letters } = r.chars;
  const rows = letters.map((letter, i) => [letter, String(py.values[i]), String(ch.values[i])]);
  if (letters.length) rows.push(['Reduction', py.chain.join(' → '), ch.chain.join(' → ')]);
  return {
    ...base,
    series: 'Symbol study',
    readingLabel: 'Letter roots',
    reading: letters.length ? py.root + ' / ' + ch.root : 'Unavailable',
    unit: 'Pythagorean / Chaldean',
    facts: [
      ['Letters', String(letters.length)],
      ['Pythagorean sum', String(py.chain[0])],
      ['Chaldean sum', String(ch.chain[0])],
    ],
    fingerprint: 'Keep 11, 22, 33',
    columns: ['Letter', 'Pythagorean', 'Chaldean'],
    rows,
    highlight: rows.length ? rows.length - 1 : undefined,
  };
}
