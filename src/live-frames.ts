import { esc } from './html';
import { quote, utc } from './live-chart';
import { intervals, intervalLabel, type Market } from './live-feed';
import type { FrameReading } from './live-anchor';

export interface FrameState {
  reading?: FrameReading;
  window?: number;
  receipt?: number;
  cached?: boolean;
  retryAfter?: number;
  error?: string;
}
export function frameHTML(
  frames: Map<number, FrameState>,
  market: Market,
  minutes: number,
  asOf?: number,
  unavailable = 'Awaiting history',
) {
  const rows = intervals
    .map((span) => {
      const frame = frames.get(span),
        r = frame?.reading,
        active = span === minutes;
      const side =
        !r || r.side === null
          ? 'Awaiting scale'
          : r.side > 0
            ? 'Above ray'
            : r.side < 0
              ? 'Below ray'
              : 'On ray';
      const old = !!r && !!asOf && asOf * 1000 - r.cutoff >= span * 60000;
      const hint = frame?.error
        ? r
          ? 'Update failed'
          : 'Unavailable'
        : r
          ? old
            ? 'Earlier close'
            : frame?.cached
              ? 'Saved'
              : ''
          : unavailable;
      return `<tr><th scope="row"><button type="button" class="lt-frame-button" data-frame="${span}" aria-label="Open ${intervalLabel(span)} analysis" aria-pressed="${active}">${intervalLabel(span)}</button></th>
      <td class="lt-frame-anchor">${r ? `<b>${esc(quote(r.price, market))}</b><small>${r.kind === 'opening' ? 'Opening fallback' : 'Confirmed ' + r.kind}</small>${hint ? `<small class="lt-frame-hint">${esc(hint)}</small>` : ''}` : esc(hint)}</td>
      <td><span class="lt-cell-label">Known at · UTC</span>${r ? `<time datetime="${new Date(r.knownAt).toISOString()}">${compactTime(r.knownAt)}</time>` : '·'}</td>
      <td class="lt-frame-side">${r ? side : '·'}</td>
      <td><span class="lt-cell-label">Closed · UTC</span>${r ? `<time datetime="${new Date(r.cutoff).toISOString()}">${compactTime(r.cutoff)}</time>` : '·'}${r && hint ? `<small>${esc(hint)}</small>` : ''}</td>
      <td><span class="lt-cell-label">Rule score</span>${r && r.check.eligible ? `<b>${r.check.hits}/${r.check.eligible}</b><small>Previous move ${r.check.baseline}/${r.check.eligible}</small>` : r ? 'No trials' : '·'}</td></tr>`;
    })
    .join('');
  return `<table class="lt-frame-table"><caption class="sr-only">Automatic anchors for ${esc(market.symbol)} by timeframe. All times UTC.</caption><thead><tr><th>Interval</th><th>Anchor</th><th>Known at · UTC</th><th>Close vs 1×1</th><th>Candle close · UTC</th><th>Correct / eligible</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function compactTime(t: number) {
  return utc(t).slice(0, 16).replace(' ', ' · ');
}
