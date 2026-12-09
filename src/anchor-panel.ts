import { esc } from './html';
import { intervalLabel, type Market, intervals } from './live-feed';
import { utc, quote } from './live-chart';
import type { MarketSheet } from './live-job';
import type { FrameState } from './live-frames';
import { describeChoice } from './anchor-choice';

const stamp = (value: string | number) => utc(value).slice(0, 16);
export const anchorPanel = `<section id="lt-anchor-editor" class="lt-anchor-editor" hidden aria-labelledby="lt-edit-title">
<header><div><h2 id="lt-edit-title">Choose an anchor</h2><p>Select a closed candle here or tap one on the chart. The remaining calculations update automatically.</p></div><button class="btn" id="lt-editor-close" type="button">Close</button></header>
<div class="lt-anchor-fields"><label>Candle opening · UTC<select id="lt-pick-candle"></select></label><label>Anchor price<select id="lt-pick-field"><option value="low">Low</option><option value="high">High</option><option value="close">Close</option><option value="open">Open</option></select></label><label>Fan direction<select id="lt-pick-sign"><option value="1">Rising</option><option value="-1">Falling</option></select></label></div>
<p id="lt-pick-detail"></p><button class="primary-btn" type="button" id="lt-manual-apply">Use this anchor</button></section>`;
export function anchorName(sheet: MarketSheet) {
  const { anchor, anchorState, options } = sheet.report;
  return anchorState === 'manual'
    ? describeChoice(options.manual!)
    : anchor.kind === 'opening'
      ? 'Opening fallback'
      : 'Confirmed ' + anchor.kind;
}
export function closeBrief(
  sheet: MarketSheet,
  m: Market,
  minutes: number,
  frames: Map<number, FrameState>,
  visit?: number,
) {
  const own = sheet.report.change,
    frame = intervalLabel(minutes);
  const line = (time: number, label: string, tf = minutes) =>
    `<button type="button" data-brief-time="${time}" data-brief-frame="${tf}">${esc(label)}</button>`;
  const subject = own.kind === 'opening' ? 'opening anchor' : own.kind;
  let primary = own.changed
    ? frame + ' swing ' + subject + ' confirmed at ' + stamp(own.cutoff).slice(11) + ' UTC.'
    : own.kind === 'opening'
      ? 'Auto is using the first observed open while a swing forms.'
      : frame + ' ' + subject + ' anchor held through the latest close.';
  if (!own.previous) primary = 'First completed candle in this window.';
  const items = [
    line(own.changed ? own.at : Date.parse(sheet.data.bars.at(-1)!.timestamp), primary),
  ];
  if (own.side !== null && own.previousSide !== null && own.side !== own.previousSide)
    items.push(
      line(
        Date.parse(sheet.data.bars.at(-1)!.timestamp),
        'The close moved ' +
          (own.side > 0 ? 'above' : own.side < 0 ? 'below' : 'onto') +
          ' the automatic 1×1 ray.',
      ),
    );
  const higher = intervals.find(
    (span) => span > minutes && frames.get(span)?.reading && !frames.get(span)?.error,
  );
  if (higher) {
    const r = frames.get(higher)!.reading!;
    if (r.cutoff <= own.cutoff && own.cutoff - r.cutoff < higher * 60000) {
      const label = r.kind === 'opening' ? 'opening anchor' : r.kind + ' anchor';
      const fresh = !!own.previous && r.change.changed && r.cutoff > own.previous;
      items.push(
        line(
          r.change.at,
          intervalLabel(higher) +
            ' ' +
            label +
            (fresh ? ' confirmed on its latest close.' : ' still in effect.'),
          higher,
        ),
      );
    }
  }
  if (
    visit &&
    own.previous &&
    visit < own.previous &&
    visit >= Date.parse(sheet.data.bars[0].timestamp)
  ) {
    const count = sheet.data.bars.filter(
      (b) => Date.parse(b.timestamp) + minutes * 60000 > visit,
    ).length;
    const changes = sheet.report.history.filter((h) => Date.parse(h.confirmed) > visit);
    const last = changes.at(-1);
    items.push(
      line(
        last ? Date.parse(last.time) : Date.parse(sheet.data.bars.at(-1)!.timestamp),
        count +
          ' closes since your visit, ' +
          changes.length +
          ' new automatic swing' +
          (changes.length === 1 ? '.' : 's.'),
      ),
    );
  }
  if (own.gap) items.push('<span>A gap separates the latest two observed candles.</span>');
  return `<div class="lt-brief-head"><h2>Since the last close</h2><p>Auto · ${esc(m.symbol)} · ${stamp(own.cutoff)} UTC</p></div><div class="lt-brief-lines">${items.join('')}</div>`;
}
export function anchorHistory(sheet: MarketSheet, m: Market) {
  const rows = sheet.report.history.slice().reverse();
  if (!rows.length) return '<p>Waiting for two closes on either side of a swing.</p>';
  return `<table class="lt-research-table"><thead><tr><th>Automatic swing</th><th>Candle · UTC</th><th>Confirmed · UTC</th><th>Price</th></tr></thead><tbody>${rows.map((e, i) => `<tr><th><button type="button" data-history-candle="${esc(e.time)}">${e.kind === 'high' ? 'High' : 'Low'}</button><small>${rows[i + 1] ? 'Replaces ' + rows[i + 1].kind : 'Replaces opening anchor'}</small></th><td>${stamp(e.time)}</td><td>${stamp(e.confirmed)}</td><td>${esc(quote(e.price, m))}</td></tr>`).join('')}</tbody></table>`;
}
