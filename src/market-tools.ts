import { Decimal, rotation } from './core';
import { atrAt, fanAt } from './live-anchor';
import type { MarketSheet } from './live-job';
import { intervalLabel, type Market } from './live-feed';
import type { FrameState } from './live-frames';
import { quote, utc } from './live-chart';
import { esc } from './html';
const D = (n: string | number) => new Decimal(n);
const date = (n: number | string) => utc(n).slice(0, 16);
const bandWidth = (s: MarketSheet, m: Market) =>
  Decimal.max(m.tick, D(atrAt(s.data.bars, s.data.bars.length - 1) ?? '0').div(4));
const nearest = (price: Decimal, levels: MarketSheet['report']['levels']) =>
  levels
    .filter((x) => x.price !== null)
    .sort((a, b) => D(a.price!).minus(price).abs().cmp(D(b.price!).minus(price).abs()))[0];
export const researchTools = `<section class="lt-research" id="lt-research" hidden aria-labelledby="lt-research-title"><h2 id="lt-research-title">Price and time</h2>
<details class="lt-tool" data-market-tool="calendar"><summary>Time and price calendar</summary><p>Counts start at the active anchor. Compare future time windows with the 1×1 fan and the nearest Square of Nine level.</p><label class="lt-tool-field">Count by<select id="lt-calendar-basis"><option value="bars">Observed candles</option><option value="days">UTC calendar days</option></select></label><div id="lt-calendar-body"></div></details>
<details class="lt-tool" data-market-tool="scales"><summary>Scale comparison</summary><p>Three price-per-candle scales share the same anchor, time axis and observed price range.</p><label class="lt-tool-field">Custom price per candle<input id="lt-custom-scale" type="text" inputmode="decimal" placeholder="Price change"></label><div id="lt-scales-body"></div></details>
<details class="lt-tool" data-market-tool="zones"><summary>Price-zone map</summary><p>Nearby constructions grouped by price. Expand a band to see the exact level, timeframe and method family.</p><div id="lt-zones-body"></div></details>
</section>`;
export function calendarRows(s: MarketSheet, m: Market, minutes: number, basis: 'bars' | 'days') {
  const a = s.report.anchor,
    bars = s.data.bars,
    start = Date.parse(s.report.anchorStart),
    cut = Date.parse(s.report.cutoff);
  const elapsed = basis === 'bars' ? bars.length - 1 - a.at : Math.floor((cut - start) / 86400000);
  const counts = [7, 14, 21, 30, 45, 60, 90, 120, 144, 180, 270, 360];
  let next = 360 * (Math.floor(elapsed / 360) + 1);
  while (counts.filter((x) => x > elapsed).length < 6) {
    if (!counts.includes(next)) counts.push(next);
    next += 360;
  }
  return counts
    .filter((x) => x > elapsed)
    .slice(0, 6)
    .map((n) => {
      const scheduled =
        basis === 'days'
          ? start + n * 86400000
          : m.group === 'Crypto'
            ? Date.parse(bars.at(-1)!.timestamp) + (n - elapsed) * minutes * 60000
            : null;
      const offset = basis === 'bars' ? n : m.group === 'Crypto' ? (n * 1440) / minutes : null;
      const ray = offset === null ? null : fanAt(a, a.at + offset);
      const level = ray?.gt(0) ? nearest(ray, s.report.levels) : undefined;
      return {
        n,
        scheduled,
        remaining: n - elapsed,
        ray: ray?.gt(0) ? ray.toString() : null,
        level,
        near: !!(ray && level && D(level.price!).minus(ray).abs().lte(bandWidth(s, m))),
      };
    });
}
export function calendarPanel(s: MarketSheet, m: Market, minutes: number, basis: 'bars' | 'days') {
  const rows = calendarRows(s, m, minutes, basis);
  return `<div class="lt-table-scroll"><table class="lt-research-table"><thead><tr><th>Count</th><th>Window</th><th>Projected 1×1</th><th>Nearest rotation</th></tr></thead><tbody>${rows.map((r) => `<tr><th>${r.n} ${basis === 'bars' ? 'bars' : 'days'}</th><td>${r.scheduled === null ? r.remaining + ' closes ahead' : date(r.scheduled) + ' UTC'}</td><td>${r.ray ? quote(r.ray, m) : 'Awaiting bars'}</td><td>${r.level ? esc(r.level.angle + '° · ' + quote(r.level.price, m) + (r.near ? ' · within band' : '')) : 'Pending'}</td></tr>`).join('')}</tbody></table></div><p class="lt-tool-note">${basis === 'days' && m.group !== 'Crypto' ? 'For markets with closed sessions, the future candle count at a calendar date is unknown. Use observed candles for projected levels.' : m.group === 'Crypto' ? 'Future UTC windows assume uninterrupted candles.' : 'The next observed candle may arrive after a session break.'} Band width ${esc(quote(bandWidth(s, m).toString(), m))} ${esc(s.data.unit)}.</p>`;
}
export function scaleRows(s: MarketSheet, custom: string) {
  const b = s.data.bars,
    a = s.report.anchor;
  const prev = s.report.history
    .filter(
      (h) =>
        Date.parse(h.time) < Date.parse(b[a.at].timestamp) &&
        Date.parse(h.confirmed) <= Date.parse(s.report.knownThrough) &&
        h.kind === (a.sign === 1 ? 'high' : 'low'),
    )
    .at(-1);
  const prior = prev ? b.findIndex((x) => x.timestamp === prev.time) : -1;
  const swing =
    prev && prior >= 0
      ? D(a.price)
          .minus(prev.price)
          .abs()
          .div(a.at - prior)
      : null;
  const atr = atrAt(b, a.known);
  const valid = /^\d{1,16}(?:\.\d{1,18})?$/.test(custom) && D(custom).gt(0);
  const scales = [swing?.gt(0) ? swing.toString() : null, atr, valid ? D(custom).toString() : null];
  return scales.map((step, i) => ({
    name: ['Swing', 'Volatility · ATR 14', 'Custom'][i],
    step,
    end: step
      ? D(a.price)
          .plus(
            D(step)
              .times(a.sign)
              .times(b.length - 1 - a.at),
          )
          .toString()
      : null,
  }));
}
export function scalesPanel(s: MarketSheet, m: Market, custom: string) {
  const b = s.data.bars,
    a = s.report.anchor,
    series = scaleRows(s, custom),
    rows = b.slice(a.at),
    n = Math.max(1, rows.length - 1);
  const top = Math.max(...rows.map((x) => Number(x.high))),
    bottom = Math.min(...rows.map((x) => Number(x.low))),
    pad = Math.max((top - bottom) * 0.1, Number(m.tick) * 2);
  const x = (i: number) => 12 + (i / n) * 600,
    y = (v: number) => 12 + ((top + pad - v) / (top - bottom + 2 * pad)) * 146;
  const line = rows
    .map((r, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(Number(r.close)).toFixed(1))
    .join('');
  const stroke = ['var(--accent)', 'var(--muted)', 'var(--ink)'];
  return `<svg class="lt-scale-plot" viewBox="0 0 628 176" role="img" aria-label="Observed closes and three projections on a common scale"><defs><clipPath id="lt-scale-clip"><rect x="10" y="8" width="605" height="153"/></clipPath></defs><g clip-path="url(#lt-scale-clip)"><path d="${line}" fill="none" stroke="var(--rule)" stroke-width="3"/>${series.map((v, i) => (v.end ? `<path d="M12 ${y(Number(a.price)).toFixed(2)}L${x(rows.length - 1)} ${y(Number(v.end)).toFixed(2)}" fill="none" stroke="${stroke[i]}" stroke-width="2.4" stroke-dasharray="${['none', '7 4', '2 3'][i]}"/>` : '')).join('')}</g></svg><div class="lt-table-scroll"><table class="lt-research-table"><thead><tr><th>Scale</th><th>Price per candle</th><th>1×1 at cutoff</th></tr></thead><tbody>${series.map((v, i) => `<tr><th>${v.name}</th><td>${v.step ? esc(D(v.step).toSignificantDigits(7).toString()) : i === 2 ? 'Enter a positive value' : 'Insufficient history'}</td><td>${v.end ? esc(quote(v.end, m)) : 'Pending'}</td></tr>`).join('')}</tbody></table></div><p class="lt-tool-note">Solid line for swing, long dashes for volatility, dots for custom. The plot clips levels outside the observed price range.</p>`;
}
type Level = { family: string; tf: string; label: string; price: string };
export function zoneRows(
  s: MarketSheet,
  m: Market,
  minutes: number,
  frames: Map<number, FrameState>,
) {
  const list: Level[] = [];
  const add = (family: string, span: number, label: string, price: string | null) => {
    if (price && D(price).gt(0)) list.push({ family, tf: intervalLabel(span), label, price });
  };
  for (const x of s.report.levels)
    if (x.angle) add('Square of Nine', minutes, x.angle + '°', x.price);
  add('Gann fan', minutes, 'Active 1×1', s.report.fan);
  add('Observed range', minutes, 'Window high', s.report.range.high);
  add('Observed range', minutes, 'Window low', s.report.range.low);
  for (const [span, f] of frames) {
    const r = f.reading;
    if (
      span === minutes ||
      !r ||
      f.error ||
      r.cutoff > Date.parse(s.report.cutoff) ||
      Date.parse(s.report.cutoff) - r.cutoff >= span * 60000
    )
      continue;
    add('Gann fan', span, 'Auto 1×1', r.fan);
    for (const angle of [-90, 90])
      add(
        'Square of Nine',
        span,
        angle + '°',
        rotation(r.price, String(angle), m.q, '1', m.tick, D(m.tick).decimalPlaces()).tickSnapped,
      );
  }
  const width = bandWidth(s, m),
    bands: { low: string; high: string; levels: Level[]; families: string[] }[] = [];
  for (const l of list.sort((a, b) => D(a.price).cmp(b.price))) {
    let group = bands.at(-1);
    if (!group || D(l.price).minus(group.low).gt(width)) {
      group = { low: l.price, high: l.price, levels: [], families: [] };
      bands.push(group);
    }
    group.high = l.price;
    group.levels.push(l);
    if (!group.families.includes(l.family)) group.families.push(l.family);
  }
  const last = D(s.data.bars.at(-1)!.close);
  const distance = (g: (typeof bands)[number]) =>
    Decimal.max(0, D(g.low).minus(last), last.minus(g.high));
  return {
    width: width.toString(),
    bands: bands.sort((a, b) => distance(a).cmp(distance(b))).slice(0, 6),
  };
}
export function zonesPanel(
  s: MarketSheet,
  m: Market,
  minutes: number,
  frames: Map<number, FrameState>,
) {
  const { width, bands } = zoneRows(s, m, minutes, frames);
  return `<p class="lt-tool-note">Six nearest bands · maximum spread ${esc(quote(width, m))} ${esc(s.data.unit)} · one family count per construction type. Width is one quarter of ATR 14, with a one-tick minimum.</p>${bands.map((g) => `<details class="lt-zone"><summary><b>${quote(g.low, m)}${D(g.low).eq(g.high) ? '' : ' to ' + quote(g.high, m)}</b><span>${g.families.length} ${g.families.length === 1 ? 'family' : 'families'} · ${g.levels.length} ${g.levels.length === 1 ? 'level' : 'levels'}</span></summary><ul>${g.levels.map((l) => `<li>${esc(l.tf + ' · ' + l.family + ' · ' + l.label + ' · ' + quote(l.price, m))}</li>`).join('')}</ul></details>`).join('')}`;
}
