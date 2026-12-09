import type { MarketSheet } from './live-job';
import { intervals, intervalLabel, type Market } from './live-feed';
import { esc } from './html';

export const utc = (instant: string | number) =>
  new Date(instant).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
export function quote(value: string | number | null, market: Market) {
  if (value === null) return 'Unavailable';
  const digits = market.tick.split('.')[1]?.length ?? 0;
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
const coord = (n: number) => n.toFixed(2);

export const visibleStart = (count: number, compact: boolean) =>
  Math.max(0, count - (compact ? 36 : 72));
export function tapeChart(
  { data, report }: MarketSheet,
  m: Market,
  compact = false,
  selected?: number,
) {
  const a = report.anchor,
    count = data.bars.length,
    size = compact ? 36 : 72,
    latestStart = visibleStart(count, compact),
    start =
      selected !== undefined && selected < latestStart
        ? Math.max(0, selected - Math.floor(size / 2))
        : latestStart,
    shown = data.bars.slice(start, start + size);
  const l = 12,
    r = compact ? 300 : 636,
    t = 25,
    b = compact ? 177 : 205,
    pad = 8;
  const low = Math.min(...shown.map((row) => Number(row.low))),
    high = Math.max(...shown.map((row) => Number(row.high)));
  const margin = Math.max((high - low) * 0.12, Number(m.tick) * 2),
    floor = low - margin,
    ceil = high + margin;
  const slot = (r - l - pad * 2) / Math.max(1, shown.length);
  const x = (index: number) => l + pad + (index - start + 0.5) * slot,
    y = (price: number) => t + ((ceil - price) / (ceil - floor)) * (b - t);
  const valueAt = (index: number) => Number(a.price) + Number(a.scale) * a.sign * (index - a.at);
  const axis = Array.from({ length: 4 }, (_, i) => {
    const line = t + (i * (b - t)) / 3;
    return `<path class="lt-grid" d="M${l} ${line}H${r}"/><text x="${r + 8}" y="${line + 4}">${esc(quote(ceil - (i * (ceil - floor)) / 3, m))}</text>`;
  }).join('');
  const candles = shown
    .map((row, i) => {
      const xx = x(start + i),
        top = y(Number(row.high)),
        bottom = y(Number(row.low));
      const open = y(Number(row.open)),
        close = y(Number(row.close)),
        width = Math.max(1, Math.min(9, slot * 0.58));
      return `<path class="lt-wick" d="M${coord(xx)} ${coord(top)}V${coord(bottom)}"/><rect class="lt-${close <= open ? 'up' : 'down'}" x="${coord(xx - width / 2)}" y="${coord(Math.min(open, close))}" width="${coord(width)}" height="${coord(Math.max(1, Math.abs(close - open)))}"/>`;
    })
    .join('');
  const k = start + shown.length - 1,
    known = a.scaleKnown === null ? null : Math.max(start, a.known, a.scaleKnown);
  const ray =
    a.scale && known !== null && known <= k
      ? `<path class="lt-ray" d="M${coord(x(known))} ${coord(y(valueAt(known)))}L${coord(x(k))} ${coord(y(valueAt(k)))}"/><circle class="lt-ray-start" cx="${coord(x(known))}" cy="${coord(y(valueAt(known)))}" r="2.2"/>`
      : '';
  const anchor =
    a.at >= start && a.at <= k
      ? `<circle class="lt-pivot" cx="${coord(x(a.at))}" cy="${coord(y(Number(a.price)))}" r="4.3"/>`
      : '';
  const span = intervals.find((n) => intervalLabel(n) === data.timeframe);
  const breaks = shown
    .map((row, i) => {
      if (
        !i ||
        !span ||
        Date.parse(row.timestamp) - Date.parse(shown[i - 1].timestamp) === span * 60000
      )
        return '';
      const xx = coord(x(start + i) - slot / 2);
      return '<path class="lt-session-gap" d="M' + xx + ' ' + t + 'V' + b + '"/>';
    })
    .join('');
  const formatTime = (s: string) =>
    data.timeframe === '1D' ? s.slice(0, 10) : s.slice(5, 10) + ' ' + s.slice(11, 16);
  const selectedEvent =
    selected !== undefined
      ? report.history.find((e) => e.time === data.bars[selected]?.timestamp)
      : undefined;
  const confirmation =
    selectedEvent && selected !== undefined && span
      ? (() => {
          const end = data.bars.findIndex(
            (row) =>
              Date.parse(row.timestamp) + span * 60000 === Date.parse(selectedEvent.confirmed),
          );
          if (end < selected || end < start || selected > k) return '';
          const left = x(Math.max(start, selected)) - slot / 2,
            right = x(Math.min(k, end)) + slot / 2;
          return `<rect class="lt-confirmation-window" x="${coord(left)}" y="${t}" width="${coord(right - left)}" height="${b - t}"/>`;
        })()
      : '';
  const selectedMark =
    selected !== undefined && selected >= start && selected < count
      ? '<path class="lt-selected" d="M' + coord(x(selected)) + ' ' + t + 'V' + b + '"/>'
      : '';
  const hit = shown
    .map(
      (_, i) =>
        '<rect class="lt-hit" aria-hidden="true" data-inspect-bar="' +
        (start + i) +
        '" x="' +
        coord(x(start + i) - slot / 2) +
        '" y="' +
        t +
        '" width="' +
        coord(slot) +
        '" height="' +
        (b - t) +
        '"/>',
    )
    .join('');
  return `<figure class="lt-chart"><figcaption><b>Price chart</b><span>${shown.length} closed candles · UTC</span></figcaption><svg viewBox="0 0 ${compact ? 392 : 736} ${compact ? 216 : 246}" role="img" aria-label="${esc(m.symbol)} closed candles. The circle marks the selected anchor when visible. ${report.anchorState === 'manual' ? 'The manual projection uses the chosen candle.' : 'The automatic ray starts when its pivot and scale are known.'}"><defs><clipPath id="lt-plot"><rect x="${l}" y="${t - 1}" width="${r - l}" height="${b - t + 2}"/></clipPath></defs>${axis}<g clip-path="url(#lt-plot)">${confirmation}${breaks}${selectedMark}${candles}${ray}${anchor}${hit}</g><text x="${l}" y="${b + 26}">${esc(formatTime(shown[0].timestamp))}</text><text x="${r}" y="${b + 26}" text-anchor="end">${esc(formatTime(shown.at(-1)!.timestamp))}</text></svg><div class="lt-chart-key"><span><i class="lt-k-candle"></i>OHLC</span><span><i class="lt-k-anchor"></i>Anchor${a.at < start || a.at > k ? ' off chart' : ''}</span>${ray ? `<span><i class="lt-k-ray"></i>${report.anchorState === 'manual' ? 'Manual 1×1' : a.kind === 'opening' ? 'Opening 1×1' : 'Confirmed 1×1'}</span>` : ''}${confirmation ? '<span>Swing to confirmation</span>' : ''}${breaks ? '<span><i class="lt-k-gap"></i>Gap in quotes</span>' : ''}</div></figure>`;
}
