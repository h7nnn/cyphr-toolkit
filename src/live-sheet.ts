import { esc, table } from './html';
import type { MarketSheet } from './live-job';
import { anchorName } from './anchor-panel';
import { ending, type Market } from './live-feed';
import { quote, utc } from './live-chart';

const pair = (dt: string, dd: string) => `<div><dt>${esc(dt)}</dt><dd>${esc(dd)}</dd></div>`;
const rate = (n: number, total: number) =>
  total ? ((100 * n) / total).toFixed(1) + '%' : 'No trials';

export function sheetHTML(
  { data, report: r, gaps, reference }: MarketSheet,
  m: Market,
  minutes: number,
) {
  const a = r.anchor,
    c = r.check,
    k = data.bars.length - 1;
  const computed = r.methods.filter((rec) => rec.status === 'computed').length;
  const lastClose = Number(data.bars[k].close),
    guide = r.fan === null ? null : Number(r.fan);
  const side =
    guide === null
      ? 'Awaiting a scale'
      : lastClose > guide
        ? 'Close above ray'
        : lastClose < guide
          ? 'Close below ray'
          : 'Close on ray';
  const name = anchorName({ data, report: r, gaps, reference });
  const quiet = data.bars.filter((x) => x.volume === '0').length;
  const families = [...new Set(r.methods.map((x) => x.group))];
  const readout =
    guide === null
      ? 'A measured slope needs more closed candles.'
      : 'The last close is ' +
        (lastClose > guide ? 'above' : lastClose < guide ? 'below' : 'on') +
        ' the ' +
        (a.sign === 1 ? 'rising' : 'falling') +
        ' Gann 1×1. The line advances by one measured price step every candle.';
  const starter = [
    ['rotation', 'Find price levels'],
    ['swing', 'Locate swing turns'],
    m.venue === 'Deriv' ? ['fan', 'Inspect the price fan'] : ['volume-range', 'Compare volume'],
  ]
    .map(([id, label]) => {
      const rec = r.methods.find((item) => item.id === id);
      return rec?.status === 'computed'
        ? `<button type="button" class="btn" data-live-study="${id}">${label}</button>`
        : '';
    })
    .join('');
  return `<div class="lt-section-head"><div><h2>Anchor calculation</h2></div><p>Through <time>${esc(utc(r.cutoff))}</time></p></div>
  <p class="lt-readout">${esc(readout)}</p>
  <div class="lt-plates"><section class="lt-anchor"><div class="lt-rule-label">Starting price / anchor</div><h3>${esc(name)}</h3><div class="lt-anchor-price">${esc(quote(a.price, m))}<small>${esc(data.unit)}</small></div><dl class="lt-facts">
  ${pair('Anchor candle opens', utc(r.anchorStart))}${pair(r.anchorState === 'manual' ? 'Candle closed' : a.kind === 'opening' ? 'Opening known at' : 'Confirmed after close', utc(r.knownThrough))}${r.anchorState === 'manual' ? pair('Selected at cutoff', utc(r.options.manual!.chosenAt * 1000)) : ''}${pair('Scale source', a.scale ? a.calibration : 'Awaiting a measurable range')}${a.scaleKnown === null ? '' : pair('Scale known at', utc(ending(data.bars[a.scaleKnown], minutes)))}${pair('1×1 slope', a.scale ? (a.sign === 1 ? '+' : '−') + Number(a.scale).toLocaleString('en-US', { maximumSignificantDigits: 7 }) + ' ' + data.unit + ' / bar' : 'Waiting')}${pair('Gann 1×1 level', quote(r.fan, m))}${pair('Price position', side)}</dl></section>
  <section class="lt-levels"><div class="lt-rule-label">Square of Nine</div><h3>Price levels</h3><div class="lt-level-set" role="table" aria-label="Tick-rounded square of nine price levels"><div class="lt-level-title" role="row"><b role="columnheader">Angle</b><b role="columnheader">${esc(data.unit)}</b></div>${r.levels
    .slice()
    .reverse()
    .map(
      (v) =>
        `<div role="row" class="${v.angle === 0 ? 'lt-zero' : ''}"><span role="rowheader">${v.angle > 0 ? '+' : ''}${v.angle}°</span><b role="cell">${v.price === null ? 'Outside domain' : esc(quote(v.price, m))}</b></div>`,
    )
    .join('')}</div><p>Root unit ${esc(m.q)} ${esc(data.unit)} · tick ${esc(m.tick)}</p></section>
  <section class="lt-check"><div class="lt-rule-label">Automatic rule · historical check</div><h3>Next-candle direction</h3><div class="lt-score">${esc(rate(c.hits, c.eligible))}</div><p>${c.hits} correct of ${c.eligible} eligible forecasts${c.eligible < 30 ? ' · small sample' : ''}</p><dl class="lt-facts">${pair('Repeat the prior move', rate(c.baseline, c.eligible) + ' · ' + c.baseline + ' / ' + c.eligible)}${c.eligible ? pair('When the rules disagreed', 'Gann ' + c.ruleOnly + ' · prior move ' + c.baselineOnly) : ''}${pair('Omitted origins', String(c.omitted))}</dl><details class="lt-note" data-detail="check"><summary>Scoring rule</summary><p>At each completed candle, a close above the known 1×1 predicts an up close for the next bar. Below predicts down. The baseline repeats the prior close direction. Both use the same eligible observations within the latest 240 origins. The disagreement row counts how often each rule was correct when their forecasts differed. Ties, flat moves, gaps next to the forecast origin, missing scales and opening fallbacks are omitted.</p>${c.first ? `<p>${esc(utc(c.first))} to ${esc(utc(c.last))}.</p>` : ''}<p>Historical direction only. Trading costs and returns are outside this measure.</p></details>${m.venue === 'Deriv' ? '<button type="button" class="btn lt-evidence-button" id="lt-evidence">Test a Square of Nine level</button>' : ''}</section></div>
  <div class="lt-section-head"><div><h2>Gann readings</h2></div><p>${data.bars.length} ${m.venue === 'Deriv' ? 'observed closed candles · volume unavailable' : 'consecutive closed candles · ' + quiet + ' zero-volume'} · ${gaps} gap${gaps === 1 ? '' : 's'} in venue history</p></div>
  <div class="lt-findings">${r.readings.map((v) => `<details data-detail="finding-${esc(v.id)}"><summary><span>${esc(v.title)}</span><strong>${esc(v.value)}</strong></summary><p>${esc(v.summary)}</p><p>${esc(v.convention)}</p></details>`).join('')}</div>
  <div class="lt-section-head"><div><h2>Method calculations</h2></div><p>${computed} of ${r.methods.length} computed · ${r.methods.length - computed} waiting</p></div>
  <label class="lt-filter">Find a method<input id="lt-method-filter" type="search" placeholder="Name or family" autocomplete="off"></label>
  <p class="lt-filter-status" id="lt-filter-status" role="status"></p>
  <div class="lt-shortcuts" aria-label="Start a study">${starter}</div>
  <div class="lt-ledger">${families
    .map((family) => {
      const members = r.methods.filter((rec) => rec.group === family);
      return `<details data-detail="family-${esc(family)}"><summary><strong>${esc(family)}</strong><span>${members.filter((x) => x.status === 'computed').length} / ${members.length}</span></summary><div class="lt-list">${members.map((rec) => `<details data-detail="method-${esc(rec.id)}"><summary><span>${esc(rec.name)}</span><b>${rec.status === 'computed' ? 'Computed' : 'Waiting'}</b></summary><div class="lt-method-body"><p>${esc(rec.reason)}</p>${rec.status === 'computed' ? table(rec.columns, rec.rows, rec.name) + '<p>' + rec.rows.length + ' of ' + rec.total + ' result rows shown.</p>' : ''}${rec.steps.length ? '<ul>' + rec.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' : ''}${rec.status === 'computed' ? `<button class="btn" data-live-study="${esc(rec.id)}">${m.venue === 'Deriv' ? 'View full calculation' : 'Open in workspace'}</button>` : ''}</div></details>`).join('')}</div></details>`;
    })
    .join('')}</div>
  <details class="lt-provenance lt-note" data-detail="source"><summary>Source &amp; calculation conventions</summary><p>${m.venue === 'Deriv' ? 'Deriv OTC broker quotes · USD per troy ounce' : 'Kraken spot trades'} · ${esc(m.symbol)} · ${minutes} minutes per candle · UTC bucket opens. Receipt SHA-256 <code>${esc(data.checksum)}</code>. Reference market ${reference ? esc(reference.symbol) + ' · ' + esc(reference.checksum) : 'pending'}.</p><p>Auto uses two completed closes on each side. Under the current rule, equal consecutive closes share one swing at the last equal candle. Archived strict setups require a single extreme. Manual uses the selected candle field. Direction scores always use automatic anchors. Its price becomes available at the end of the second confirming candle. The slope uses the distance to the previous opposite pivot divided by the number of bars. A manual setup uses observations known by its candle close and records the later cutoff at which you chose it. A 14-bar mean true range supplies the fallback slope. Before the first confirmed pivot, the first observed open supplies the price anchor.</p>${m.venue === 'Deriv' ? '<p>Each observed quote candle counts as one bar. Sessions can close and reopen. Empty intervals have no candle, and direction scoring skips trials touching a gap. The broker supplies no traded volume. Gold history stays in this tab. Saved setups contain the instrument, interval, rule and cutoff. Reopening requests available history again. <a href="https://developers.deriv.com/docs/data/ticks-history/" target="_blank" rel="noreferrer">Deriv candles</a> · <a href="https://deriv.com/terms-and-conditions/api-users" target="_blank" rel="noreferrer">API terms</a></p>' : '<p>Only consecutive completed venue bars enter this report. UTC civil projections count calendar days. A market with no recorded trades can have flat candles. <a href="https://docs.kraken.com/api/docs/rest-api/get-ohlc-data/" target="_blank" rel="noreferrer">Kraken candles</a> · <a href="https://docs.kraken.com/api/docs/websocket-v2/trade/" target="_blank" rel="noreferrer">Kraken trades</a></p>'}</details>`;
}
