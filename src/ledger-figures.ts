import { Decimal } from './core';
import { esc, grouped } from './html';
import type { Snapshot } from './model';
const bg = '#f1ede1',
  ink = '#28332c',
  muted = '#515b51',
  red = '#a53b20',
  rule = '#adb09d';
const label = (x: number, y: number, v: string, anchor = 'middle', size = 12, color = muted) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="monospace" font-size="${size}" fill="${color}">${esc(v)}</text>`;
const line = (x: number, y: number, x2: number, y2: number, color = rule, dashed = false) =>
  `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${color}" ${dashed ? 'stroke-dasharray="3 4"' : ''}/>`;
function framing(title: string, desc: string, content: string, interact = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="292" viewBox="0 0 720 292" class="instrument-figure ledger-figure" role="${interact ? 'group' : 'img'}" aria-label="${esc(title)}"><title>${esc(title)}</title><desc>${esc(desc)}</desc><rect width="720" height="292" fill="${bg}"/>${content}</svg>`;
}
export function boxFigure(s: Snapshot) {
  const rows = s.rawRows.slice().reverse();
  if (!rows.length) return '';
  const left = 93,
    right = 684,
    top = 36,
    bottom = 229;
  const n = rows.length - 1,
    parts: string[] = [];
  rows.forEach((r, i) => {
    const x = left + (i * (right - left)) / n,
      y = bottom - (i * (bottom - top)) / n;
    parts.push(line(x, top, x, bottom), line(left, y, right, y));
    if (n < 9 || i % 2 === 0 || i === n)
      parts.push(
        label(x, bottom + 20, r[2]),
        label(
          left - 10,
          y + 4,
          grouped(new Decimal(r[3]).toSignificantDigits(9).toString()),
          'end',
        ),
      );
  });
  parts.push(
    line(left, bottom, right, top, red),
    label(left, 18, 'PRICE · ' + s.units.toUpperCase(), 'start', 11),
    label(right, 276, 'ELAPSED BARS', 'end', 11),
  );
  rows.forEach((r, i) => {
    const x = left + (i * (right - left)) / n,
      y = bottom - (i * (bottom - top)) / n;
    parts.push(
      `<circle cx="${x}" cy="${y}" r="3.5" fill="${red}"><title>${esc(r[0])} · bar ${esc(r[2])} · ${esc(r[3])} points</title></circle>`,
    );
  });
  return framing(
    'Price and time range box',
    'Axis divisions are paired by the same fraction of the measured price and bar range. The table gives their exact coordinates.',
    parts.join(''),
  );
}
export function terrainFigure(s: Snapshot, selected?: string, interactive = false) {
  if (!s.rows.length) return '';
  const bands = s.rawRows.map((r) => {
    const values = (s.details?.[r[0]] ?? []).map((v) => new Decimal(v[2]));
    const center = new Decimal(r[1]);
    return {
      id: r[0],
      center,
      count: Number(r[3]),
      members: Number(r[4]),
      lo: values.length ? Decimal.min(...values) : center,
      hi: values.length ? Decimal.max(...values) : center,
    };
  });
  const min = Decimal.min(...bands.map((b) => b.lo)),
    max = Decimal.max(...bands.map((b) => b.hi)),
    span = max.minus(min),
    high = Math.max(1, ...bands.map((b) => b.count));
  const l = 66,
    r = 675,
    top = 52,
    bottom = 224;
  const pos = (v: Decimal) =>
    span.isZero() ? (l + r) / 2 : l + v.minus(min).div(span).toNumber() * (r - l);
  const y = (val: number) => bottom - ((bottom - top) * val) / high;
  const parts = [
    label(l, 20, s.columns[3].toUpperCase(), 'start', 11),
    label(r, 275, 'CONSTRUCTED PRICE · ' + s.units.toUpperCase(), 'end', 11),
  ];
  for (let i = 0; i <= high; i++)
    parts.push(line(l, y(i), r, y(i), rule, i !== 0), label(l - 14, y(i) + 4, String(i), 'end'));
  for (const [x, v, a] of [
    [l, min, 'start'],
    [(l + r) / 2, min.plus(max).div(2), 'middle'],
    [r, max, 'end'],
  ] as const)
    parts.push(label(x, bottom + 21, grouped(v.toFixed(2)), a, 11));
  bands.forEach((b) => {
    const x = pos(b.center),
      cy = y(b.count),
      x1 = pos(b.lo),
      x2 = pos(b.hi),
      active = b.id === (selected ?? bands[0].id),
      color = active ? red : ink;
    const pick = interactive
      ? `role="button" tabindex="0" data-band="${esc(b.id)}" aria-label="Inspect ${esc(b.id)}, ${b.count} ${esc(s.columns[3])}, ${b.members} constituents"`
      : '';
    parts.push(
      `<g ${pick}><title>${esc(b.id)} · ${esc(b.center.toString())} points · ${b.count} ${esc(s.columns[3])}</title><rect x="${Math.min(x - 7, x1)}" y="${cy - 10}" width="${Math.max(14, x2 - x1)}" height="${bottom - cy + 12}" fill="transparent"/><path d="M ${x1} ${bottom} L ${x} ${cy} L ${x2} ${bottom} Z" fill="${color}" fill-opacity=".13" stroke="${color}" stroke-width="1.2"/><path d="M ${x - 3.8} ${cy} l 3.8 -3.8 3.8 3.8 -3.8 3.8 z" fill="${color}"/></g>`,
    );
  });
  return framing(
    'Terrain band profile',
    'Peaks are centered on constructed bands. Heights count independent formula families in the bounded-span convention. Use the band list to inspect constituents.',
    parts.join(''),
    interactive,
  );
}
