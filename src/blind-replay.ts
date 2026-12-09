import { Decimal } from './core';
import { atrAt } from './live-anchor';
import { hashBars, type Bar } from './data';
import type { MarketSheet } from './live-job';
import { byPair, ending, intervals, intervalLabel, marketDataset, type Market } from './live-feed';
import { download, esc } from './html';
import { quote, utc } from './live-chart';
import { makeSetup, checkedSetup } from './live-setup';

export const blindSchema = 'cyphr.blind-replay/1';
export function readBlindSetup(value: Record<string, unknown>) {
  if (
    value.schema !== blindSchema ||
    !value.decision ||
    !value.outcome ||
    typeof value.decision !== 'object' ||
    typeof value.outcome !== 'object'
  )
    throw Error('Invalid blind replay file.');
  const decision = checkedSetup(value.decision as Record<string, unknown>),
    outcome = checkedSetup(value.outcome as Record<string, unknown>);
  if (
    decision.minutes !== outcome.minutes ||
    decision.engine !== outcome.engine ||
    decision.cutoff >= outcome.cutoff
  )
    throw Error('The replay cutoffs or intervals do not match.');
  return { decision, outcome };
}
export function revealOutcome(
  bars: Bar[],
  start: number,
  shown: number,
  target: string,
  minutes: number,
) {
  if (start < 0 || shown < 0 || start + shown >= bars.length)
    throw Error('Replay window outside available candles.');
  const p = new Decimal(target);
  let first: number | null = null,
    gaps = 0;
  for (let i = start + 1; i <= start + shown; i++) {
    if (ending(bars[i - 1], minutes) !== Date.parse(bars[i].timestamp)) gaps++;
    if (first === null && new Decimal(bars[i].low).lte(p) && new Decimal(bars[i].high).gte(p))
      first = i - start;
  }
  return { first, gaps };
}
function blindChart(bars: Bar[], cursor: number, target: string | undefined, m: Market) {
  const visible = bars.slice(Math.max(0, cursor - 45), cursor + 1),
    prices = visible.flatMap((b) => [Number(b.high), Number(b.low)]);
  const bottom = Math.min(...prices),
    top = Math.max(...prices),
    pad = Math.max((top - bottom) * 0.1, Number(m.tick) * 2);
  const y = (v: string) => 9 + ((top + pad - Number(v)) / (top - bottom + 2 * pad)) * 149,
    n = visible.length;
  const candles = visible
    .map((b, i) => {
      const x = 12 + (i * 620) / Math.max(1, n - 1),
        o = y(b.open),
        c = y(b.close);
      return `<path d="M${x} ${y(b.high)}V${y(b.low)}" stroke="currentColor"/><rect x="${x - 3}" y="${Math.min(o, c)}" width="6" height="${Math.max(1, Math.abs(o - c))}" fill="${c <= o ? 'var(--paper)' : 'currentColor'}" stroke="currentColor"/>`;
    })
    .join('');
  const line =
    target && y(target) >= 3 && y(target) <= 161
      ? `<path d="M6 ${y(target)}H638" stroke="var(--accent)" stroke-dasharray="6 3" stroke-width="2"/>`
      : '';
  return `<svg viewBox="0 0 646 166" class="lt-blind-chart" role="img" aria-label="${n} revealed candles, last close ${esc(quote(bars[cursor].close, m))}">${candles}${line}</svg>`;
}
export const reviewSchema = 'cyphr.market-review/1';
type BlindSheet = Pick<MarketSheet, 'data'> & { report: Pick<MarketSheet['report'], 'options'> };
export async function readMarketReview(v: Record<string, unknown>) {
  const m = typeof v.pair === 'string' ? byPair(v.pair) : undefined;
  const n = v.minutes,
    decision = v.decision,
    outcome = v.outcome,
    horizon = v.horizon,
    target = v.target;
  if (
    v.schema !== reviewSchema ||
    m?.venue !== 'Kraken' ||
    v.venue !== m.venue ||
    typeof n !== 'number' ||
    !intervals.some((i) => i === n) ||
    typeof target !== 'string' ||
    !/^\d{1,16}(?:\.\d{1,18})?$/.test(target) ||
    !new Decimal(target).gt(0) ||
    !Array.isArray(v.bars) ||
    v.bars.length < 2 ||
    v.bars.length > 100 ||
    typeof v.checksum !== 'string' ||
    typeof decision !== 'number' ||
    typeof outcome !== 'number' ||
    typeof horizon !== 'number' ||
    !Number.isInteger(horizon) ||
    horizon < 1 ||
    horizon > 32 ||
    !Number.isSafeInteger(decision) ||
    !Number.isSafeInteger(outcome) ||
    outcome > Date.now() / 1000
  )
    throw Error('Invalid market replay settings.');
  const data = await marketDataset(m, n, v.bars);
  if (
    data.checksum !== v.checksum ||
    data.bars.some((b) => Date.parse(b.timestamp) % (n * 60000)) ||
    ending(data.bars.at(-1)!, n) !== outcome * 1000
  )
    throw Error('Replay candles differ from the saved window.');
  const start = data.bars.findIndex((b) => ending(b, n) === decision * 1000);
  if (start < 0 || data.bars.length - start - 1 !== horizon)
    throw Error('Replay horizon differs from its candle window.');
  const result = revealOutcome(data.bars, start, horizon, target, n);
  if (result.first !== v.first || result.gaps !== v.gaps)
    throw Error('The observed outcome differs from its candles.');
  return { data, m, minutes: n, decision, outcome, target };
}
function secureIndex(count: number) {
  let index: number;
  do index = crypto.getRandomValues(new Uint8Array(1))[0];
  while (index >= count);
  return index;
}
export function openBlind(
  sheet: BlindSheet,
  m: Market,
  minutes: number,
  startCutoff?: number,
  endCutoff?: number,
  savedTarget?: string,
) {
  const bars = sheet.data.bars;
  if (bars.length < (startCutoff === undefined ? 5 : 2))
    throw Error('A new blind replay needs at least five completed candles.');
  const end =
    endCutoff === undefined
      ? bars.length - 1
      : bars.findIndex((b) => ending(b, minutes) === endCutoff * 1000);
  const pool = Math.min(160, Math.max(1, bars.length - 34));
  const starts = Array.from({ length: pool }, (_, k) => Math.max(1, bars.length - 33 - k));
  const random = () => starts[secureIndex(pool)];
  let start =
    startCutoff === undefined
      ? Math.min(bars.length - 4, random())
      : bars.findIndex((b) => ending(b, minutes) === startCutoff * 1000);
  if (start < 0 || end <= start || (startCutoff !== undefined && end - start > 32))
    throw Error('The venue no longer has the complete saved exercise window.');
  let horizon = Math.min(startCutoff === undefined ? 8 : 32, end - start),
    shown = 0,
    locked = false,
    target = '';
  function seed() {
    const atr =
      atrAt(bars, start) ?? new Decimal(bars[start].high).minus(bars[start].low).toString();
    return new Decimal(bars[start].close)
      .plus(Decimal.max(m.tick, atr))
      .div(m.tick)
      .round()
      .times(m.tick)
      .toFixed(new Decimal(m.tick).decimalPlaces());
  }
  target = savedTarget ?? seed();
  if (savedTarget) {
    locked = true;
    shown = horizon;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'lt-blind';
  dialog.setAttribute('aria-labelledby', 'lt-blind-title');
  document.body.append(dialog);
  const original =
    document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
  const decision = () => ending(bars[start], minutes) / 1000;
  function render(focus?: string) {
    const cursor = start + shown,
      through = ending(bars[cursor], minutes),
      finish = locked && shown === horizon;
    const { first, gaps } = revealOutcome(bars, start, shown, target, minutes);
    const last = bars[cursor],
      max = Math.min(32, end - start);
    dialog.innerHTML = `<header><div><p>${esc(m.symbol)} · ${intervalLabel(minutes)}</p><h2 id="lt-blind-title">Blind replay</h2></div><button class="btn" type="button" data-blind="close">Close</button></header>
    <div class="lt-blind-asof"><b>Visible through ${utc(through)}</b><span>${locked ? shown + ' / ' + horizon + ' revealed' : 'Decision candle'}</span></div>${blindChart(bars, cursor, locked ? target : undefined, m)}
    <p class="lt-blind-price">Last revealed close <strong>${quote(last.close, m)}</strong></p>
    ${
      locked
        ? `<div class="lt-blind-review"><section><h3>Your call</h3><strong>${quote(target, m)}</strong><p>Touch within ${horizon} candles · locked at ${utc(decision() * 1000)}.</p></section><section><h3>${finish ? 'Outcome' : 'So far'}</h3><strong>${first !== null ? 'Touched on candle ' + first : finish ? (gaps ? 'Indeterminate across gap' : 'Level untouched') : 'Awaiting touch'}</strong><p>${gaps ? gaps + ' gap' + (gaps === 1 ? '' : 's') + ' in the revealed window.' : 'Each observed candle covers its full interval.'}</p></section></div>`
        : `<p>Choose a level before revealing the following candles. A touch requires a candle’s high and low to include that level.</p>
    <div class="lt-anchor-fields"><label>Target price<input id="lt-blind-price" inputmode="decimal" value="${esc(target)}"></label><label>Candles to reveal<input id="lt-blind-horizon" type="number" min="1" max="${max}" step="1" value="${horizon}"></label></div>`
    }
    ${finish && m.venue === 'Deriv' ? '<p>Gold reviews save both UTC cutoffs. Reopen the window to make a fresh call.</p>' : ''}<p class="lt-blind-error" role="status"></p><div class="lt-blind-actions">${!locked ? '<button class="primary-btn" data-blind="lock">Lock the call</button>' : !finish ? '<button class="primary-btn" data-blind="next">Next candle</button><button class="btn" data-blind="finish">Reveal remaining candles</button>' : '<button class="primary-btn" data-blind="save">Save review</button>'}${finish || !locked ? '<button class="btn" data-blind="new">New window</button>' : ''}</div>`;
    if (focus)
      dialog
        .querySelector<HTMLElement>('[data-blind="' + focus + '"]')
        ?.focus({ preventScroll: true });
  }
  dialog.addEventListener('click', async (e) => {
    const action = (
      e.target instanceof Element ? e.target.closest<HTMLElement>('[data-blind]') : null
    )?.dataset.blind;
    if (action === 'close') {
      dialog.close();
      return;
    }
    if (action === 'new') {
      start = Math.max(0, Math.min(end - 1, random()));
      horizon = Math.min(8, end - start);
      shown = 0;
      locked = false;
      target = seed();
      render('lock');
      return;
    }
    if (action === 'lock') {
      const value = dialog.querySelector<HTMLInputElement>('#lt-blind-price')!.value.trim(),
        n = dialog.querySelector<HTMLInputElement>('#lt-blind-horizon')!.valueAsNumber;
      if (
        !/^\d{1,16}(?:\.\d{1,18})?$/.test(value) ||
        !new Decimal(value).gt(0) ||
        !Number.isInteger(n) ||
        n < 1 ||
        n > Math.min(32, end - start)
      ) {
        dialog.querySelector('.lt-blind-error')!.textContent =
          'Enter a positive price and a whole candle count within the shown limit.';
        return;
      }
      target = value;
      horizon = n;
      locked = true;
      render('next');
      return;
    }
    if (locked && (action === 'next' || action === 'finish')) {
      shown = action === 'next' ? Math.min(horizon, shown + 1) : horizon;
      render(shown === horizon ? 'save' : 'next');
      return;
    }
    if (action === 'save' && locked && shown === horizon) {
      const through = ending(bars[start + horizon], minutes) / 1000,
        options = { legacy: sheet.report.options.legacy };
      const observed = bars.slice(Math.max(0, start - 60), start + horizon + 1);
      const payload =
        m.venue === 'Deriv'
          ? {
              schema: blindSchema,
              decision: makeSetup(minutes, decision(), options),
              outcome: makeSetup(minutes, through, options),
            }
          : {
              schema: reviewSchema,
              venue: m.venue,
              pair: m.pair,
              minutes,
              decision: decision(),
              outcome: through,
              target,
              horizon,
              ...revealOutcome(bars, start, shown, target, minutes),
              bars: observed,
              checksum: await hashBars(observed),
            };
      download(
        'CYPHR-' + m.pair + '-' + intervalLabel(minutes) + '-blind-review.json',
        JSON.stringify(payload, null, 2),
      );
    }
  });
  dialog.addEventListener(
    'close',
    () => {
      dialog.remove();
      if (original?.isConnected) original.focus({ preventScroll: true });
    },
    { once: true },
  );
  render();
  dialog.showModal();
  return dialog;
}
