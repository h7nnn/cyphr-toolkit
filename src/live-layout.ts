import { esc, icon } from './html';
import { anchorPanel } from './anchor-panel';
import { researchTools } from './market-tools';
import { gold, intervals, intervalLabel, markets, type Market } from './live-feed';

const assetNames: Record<string, string> = {
  BTC: 'Bitcoin',
  ETH: 'Ethereum',
  SOL: 'Solana',
  EUR: 'Euro',
  GBP: 'British pound',
  USD: 'US dollar',
  AUD: 'Australian dollar',
  XAU: 'Gold',
};
export const instrumentName = (market: Market) =>
  assetNames[market.symbol.split('/')[0]] ?? market.symbol;

export function liveLayout(m: Market, minutes: number) {
  const marketOptions = ['Metals', 'Crypto', 'FX']
    .map((group) => {
      const list = markets
        .filter((item) => item.group === group)
        .map(
          (item) =>
            `<option value="${item.pair}" ${item.pair === m.pair ? 'selected' : ''}>${esc(item === gold ? 'Gold · XAU/USD' : item.symbol)}</option>`,
        );
      return `<optgroup label="${group === 'FX' ? 'Foreign exchange' : group}">${list.join('')}</optgroup>`;
    })
    .join('');
  return `<div class="lt-desk">
  <div id="seven"></div><header class="lt-mast"><div class="md-research"><span>Market research</span><button type="button" data-return-dial>Back to Relief ${icon('upRight',18)}</button></div>
    <div class="lt-identity"><p id="lt-source"></p><h1 id="lt-instrument">${esc(instrumentName(m))}</h1><div class="lt-ident-line"><strong id="lt-symbol"></strong><span id="lt-frame"></span></div></div>
    <div class="lt-price-block"><p id="lt-price-label">Venue quote</p><strong id="lt-quote">Waiting</strong><p id="lt-quote-utc"></p></div>
  </header>
  <div class="lt-controls">
    <label>Market<select id="lt-market">${marketOptions}</select></label>
    <label>Interval<select id="lt-interval">${intervals.map((n) => `<option value="${n}" ${n === minutes ? 'selected' : ''}>${intervalLabel(n)}</option>`).join('')}</select></label>
    <button class="btn" type="button" id="lt-gold">Open gold</button>
    <div class="lt-connection"><span class="lt-state" role="status"><i aria-hidden="true"></i><b id="lt-status">Connecting</b></span><button class="btn" id="lt-pause" type="button"></button><button class="btn" id="lt-retry" type="button" hidden>Retry feed</button></div>
  </div>
  <div class="lt-board"><div class="lt-price-plot"><div id="lt-detail-chart"></div>
    <details class="lt-inspect" id="lt-inspect" hidden><summary>Inspect a candle</summary><div class="lt-inspect-body">
      <label for="lt-candle">Closed candle <output id="lt-candle-date"></output></label><input id="lt-candle" type="range" min="0" max="0" value="0" step="1">
      <dl id="lt-candle-values"></dl><button type="button" class="btn" id="lt-use-inspected">Choose this candle</button></div></details></div>
    <aside class="lt-summary" aria-labelledby="lt-anchor-label"><h2 id="lt-anchor-label">Gann anchor</h2><p id="lt-summary-kind">Awaiting candles</p><strong id="lt-summary-price">Pending</strong><dl>
    <div><dt id="lt-known-label">Confirmed at</dt><dd id="lt-summary-time">Pending</dd></div><div><dt>Gann 1×1 level</dt><dd id="lt-summary-ray">Pending</dd></div></dl>
    <div class="lt-anchor-actions"><button type="button" id="lt-choose-anchor" aria-controls="lt-anchor-editor" aria-expanded="false" disabled>Choose anchor</button><button type="button" id="lt-auto-anchor" hidden>Restore Auto</button><button type="button" id="lt-anchor-details" disabled>Calculation</button></div></aside></div>
  <p id="lt-anchor-state" class="lt-choice-state" role="status" hidden></p>${anchorPanel}
  <div class="lt-auditline"><div class="lt-actions"><button class="primary-btn" id="lt-card" disabled>Export card</button><button class="btn" id="lt-replay" disabled>Replay tape</button><button class="btn" id="lt-export" disabled>Report JSON</button></div>
    <details class="lt-feed-details"><summary>Feed details</summary><div><p id="lt-poll"></p><p id="lt-stream"></p><p id="lt-reference-note"></p><p id="lt-export-note" hidden>Gold exports save the settings and UTC cutoff. Opening a saved setup requests the broker history again.</p></div></details></div>
  <p id="lt-feed-note"></p>
  <section id="lt-history" class="lt-history" aria-label="Gold replay" hidden><h2>Replay gold</h2><p>Show only candles that had closed by this UTC time.</p><div><label>UTC cutoff <input type="datetime-local" id="lt-cutoff" step="60"></label><button class="primary-btn" id="lt-pin">Apply cutoff</button><button class="btn" id="lt-previous">Previous candle</button><button class="btn" id="lt-now">Return to live</button><button class="btn" id="lt-hide-replay" hidden>Close replay settings</button><button class="btn" id="lt-copy">Copy setup link</button></div><p id="lt-link-note" role="status"></p></section>
  <section id="lt-brief" class="lt-brief" aria-label="Since the last close" hidden></section>
  <section class="lt-matrix" aria-labelledby="lt-matrix-title"><div class="lt-section-head"><h2 id="lt-matrix-title">Automatic timeframes</h2><p id="lt-matrix-clock"></p></div><button type="button" class="lt-map-expand" id="lt-map-expand" aria-expanded="false" aria-controls="lt-frames">Show times and scores</button><div id="lt-frames"></div></section>
  <div class="lt-blind-entry" id="lt-blind-entry" hidden><div><h2>Blind replay</h2><p>Mark a price level, then reveal one closed candle at a time.</p></div><button type="button" id="lt-blind-start" class="btn">Start a window</button></div>
  <details id="lt-anchor-history" class="lt-tool" hidden><summary>Anchor history</summary><p>Each automatic closing swing and the candle that confirmed it. Select a swing to inspect its candle.</p><div id="lt-history-rows" class="lt-table-scroll"></div></details>
  ${researchTools}
  <details class="lt-guide"><summary>How to read the chart and scores</summary><ol><li><b>Read the closed candles.</b> Each mark covers the selected interval. The quote above can move before the next close.</li><li><b>Find the anchor.</b> Auto marks a closing swing after two later candles confirm it. Choose anchor lets you set a candle and price yourself. The 1×1 line uses a measured price change per observed candle.</li><li><b>Compare the two scores.</b> Rule and previous move count correct next-candle calls on the same eligible observations. Each timeframe calculates its own anchor.</li></ol></details>
  <div id="lt-results"></div><dialog id="lt-method-dialog" aria-labelledby="lt-method-title"><header class="dialog-head"><h2 id="lt-method-title"></h2><button class="icon-btn" id="lt-method-close" aria-label="Close calculation">${icon('close')}</button></header><div id="lt-method-content"></div></dialog></div>`;
}
