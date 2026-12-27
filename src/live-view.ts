import './live.css';
import {mountSeven} from './seven-view';
import {ids,type Tape} from './seven';
export function mountChart(root:HTMLElement,notice:(message:string)=>void,hash:string,surface=false,local?:Tape,meridian=false){
  const tool=ids.indexOf(hash.split('/').at(-1)!);
  return mountSeven(root,notice,true,tool<0?3:tool,surface,local,meridian).dispose;
}
import { goldSetupCard, liveCard } from './live-card';
import { previewCard } from './export-card';
import { download, esc, icon, table } from './html';
import { read, commit } from './store';
import {
  benchmarkFor,
  byPair,
  cachePayload,
  fetchTape,
  ending,
  gold,
  fresh,
  intervalLabel,
  intervals,
  lastTrade,
  markets,
  restoreTape,
  type Market,
  type MarketTape,
  type Trade,
} from './live-feed';
import { quote, tapeChart, utc } from './live-chart';
import { instrumentName, liveLayout } from './live-layout';
import { sheetHTML } from './live-sheet';
import { runLive, type MarketSheet } from './live-job';

import { fetchGold, brokerQuote, publicSocket } from './gold-feed';
import { frameReading } from './live-anchor';
import { openBlind } from './blind-replay';
import { anchorName, anchorHistory, closeBrief } from './anchor-panel';
import { calendarPanel, scalesPanel, zonesPanel } from './market-tools';
import {
  recallChoice,
  saveChoice,
  readChoice,
  type AnchorChoice,
  type AnchorOptions,
  type AnchorField,
} from './anchor-choice';
import { frameHTML, type FrameState } from './live-frames';
import type { EvidenceRecord } from './evidence';
import { calculate as calculateMethod, getMethod } from './catalog';
import { marketRows } from './catalog-types';
import { makeSetup, parseSelection, setupHash, isGoldView, type GoldView } from './live-setup';

type OpenStudy = (
  sheet: MarketSheet,
  market: Market,
  minutes: number,
  method: string,
  replay: boolean,
) => Promise<void>;
const optionsKey = 'cyphr.atlas.live.selection.1';
const cacheKey = (market: Market, minutes: number) =>
  'kraken.ohlc.1/' + market.pair + '/' + minutes;
let nextRequest = 0;
function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    if (signal.aborted) stop();
    else signal.addEventListener('abort', stop, { once: true });
  });
}
async function request(m: Market, minutes: number, outer: AbortSignal, asOf: number) {
  while (Date.now() < nextRequest) await sleep(nextRequest - Date.now(), outer);
  if (outer.aborted) throw new DOMException('Cancelled', 'AbortError');
  nextRequest = Date.now() + 1150;
  const controller = new AbortController(),
    abort = () => controller.abort();
  outer.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 14000);
  try {
    if (outer.aborted) throw Error('Cancelled.');
    if (m.venue === 'Deriv') return await fetchGold(m, minutes, controller.signal, asOf);
    const result = await fetchTape(m, minutes, controller.signal);
    const bars = result.bars.filter((b) => ending(b, minutes) <= asOf * 1000);
    if (!bars.length) throw Error('No completed candles at the requested UTC cutoff.');
    return { ...result, bars };
  } finally {
    clearTimeout(timer);
    outer.removeEventListener('abort', abort);
  }
}
function selection() {
  try {
    const v = JSON.parse(localStorage.getItem(optionsKey) ?? 'null');
    if (v && byPair(v.pair) && intervals.includes(v.minutes))
      return { m: byPair(v.pair)!, minutes: v.minutes as number, paused: v.paused === true };
  } catch {
    /* settings are optional */
  }
  return { m: markets[0], minutes: 15, paused: false };
}
function emptyChart(m: Market) {
  return `<div class="lt-empty-chart"><strong id="lt-empty-title">Waiting for ${esc(m.symbol)} candles</strong><p id="lt-empty-text">Requesting the first completed candles.</p></div>`;
}
export function mountLive(
  root: HTMLElement,
  openStudy: OpenStudy,
  notice: (message: string) => void,
  onSelection: (value: { sheet: MarketSheet; market: Market; minutes: number } | undefined) => void,
) {
  let { m, minutes, paused } = selection();
  let pinned: number | undefined,
    activeView: GoldView | undefined,
    activeMethod: string | undefined;
  let manual: AnchorChoice | undefined = recallChoice(m.pair, minutes),
    legacy: true | undefined;
  let pendingInspection: string | undefined,
    blindStart: number | undefined,
    blindDialog: HTMLDialogElement | undefined;
  const choices = new Map<string, AnchorChoice>();
  let pendingView = false,
    viewAction = 0,
    cardDialog: HTMLDialogElement | undefined;
  try {
    const link = parseSelection(location.hash);
    if (link) {
      m = link.m;
      minutes = link.minutes;
      pinned = link.cutoff;
      legacy = link.legacy;
      blindStart = link.blind;
      manual = link.manual ?? (pinned === undefined ? recallChoice(m.pair, minutes) : undefined);
      activeView = link.view;
      activeMethod = link.method;
      pendingView = !!activeView;
      if (pinned) paused = false;
    }
  } catch (error) {
    window.history.replaceState({}, '', setupHash(minutes, undefined, m.pair));
    notice(error instanceof Error ? error.message : 'Invalid market link.');
  }
  let scopePair = m.pair,
    scopeMinutes = minutes,
    scopeReplay = !!pinned;
  const scopeKey = () => m.pair + '/' + minutes + '/' + (pinned === undefined ? 'live' : 'replay');
  if (manual) choices.set(scopeKey(), manual);
  const settings = (): AnchorOptions => ({
    ...(legacy ? { legacy } : {}),
    ...(manual ? { manual } : {}),
  });
  function refreshScope() {
    if (scopePair === m.pair && scopeMinutes === minutes && scopeReplay === !!pinned) return;
    const same = scopePair === m.pair && scopeMinutes === minutes;
    manual =
      choices.get(scopeKey()) ??
      (pinned === undefined ? recallChoice(m.pair, minutes) : same ? manual : undefined);
    if (manual) choices.set(scopeKey(), manual);
    if (pinned === undefined) legacy = undefined;
    scopePair = m.pair;
    scopeMinutes = minutes;
    scopeReplay = !!pinned;
  }
  function liveHash(
    span: number,
    cutoff?: number,
    pair = m.pair,
    view?: GoldView,
    method?: string,
  ) {
    const options =
      pinned !== undefined && cutoff === undefined
        ? { manual: recallChoice(pair, span) }
        : settings();
    return setupHash(span, cutoff, pair, view, method, options);
  }
  let lastAsOf = 0,
    frameAsOf = 0,
    frameController: AbortController | undefined;
  const frames = new Map<number, FrameState>();
  const clock = () => pinned ?? Math.floor(Date.now() / 60000) * 60;
  const latest = (v: MarketTape) => v.bars[v.bars.length - 1];

  let tape: MarketTape | undefined,
    benchmark: MarketTape | undefined,
    trade: Trade | undefined,
    sheet: MarketSheet | undefined;
  let worker: Worker | undefined,
    evidenceWorker: Worker | undefined,
    controller: AbortController | undefined,
    socket: WebSocket | undefined;
  let netGen = 0,
    series = 0,
    closed = false,
    loading = false,
    fromNetwork = false,
    missed = 0,
    socketFailures = 0;
  let pollTimer = 0,
    socketTimer = 0,
    frameRetryTimer = 0,
    beat = 0,
    referenceAttempt = 0,
    receivedPacket = 0,
    quoteReceived = 0;
  let methodQuery = '',
    inspectedTime: string | undefined,
    benchmarkIssue = false;
  const filterOpen = new Set<string>();
  let calculationTimer = 0,
    calculationSerial = 0;
  let signature = '',
    issue = '',
    computeIssue = '',
    stream = 'Connecting',
    busy = false,
    saving = false;
  const status = (id: string, value: string) => {
    const node = root.querySelector<HTMLElement>('#' + id);
    if (node && node.textContent !== value) node.textContent = value;
  };
  const current = () => !closed && !paused && !document.hidden && navigator.onLine;
  const compact = matchMedia('(max-width:620px)');
  root.innerHTML = liveLayout(m, minutes);
  const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    root.querySelector<T>('#' + id)!;
  const seven=mountSeven(byId('seven'),notice);
  function remember() {
    try {
      localStorage.setItem(optionsKey, JSON.stringify({ pair: m.pair, minutes, paused }));
    } catch {}
  }
  function updateStatus() {
    if (closed) return;
    const now = Date.now(),
      offline = !navigator.onLine;
    const state =
      pinned && tape && !issue
        ? 'Historical replay'
        : paused
          ? 'Paused'
          : offline
            ? 'Offline'
            : document.hidden
              ? 'Suspended'
              : !tape
                ? issue
                  ? 'Feed unavailable'
                  : 'Connecting'
                : issue
                  ? 'Update failed'
                  : !fromNetwork
                    ? 'Saved snapshot'
                    : !fresh(tape, now)
                      ? tape.previousSession
                        ? 'Previous session'
                        : 'Delayed candles'
                      : 'Candles current';
    status('lt-status', state);
    seven.showStatus(state);
    byId('lt-status').parentElement!.dataset.fresh = String(state === 'Candles current');
    status('lt-pause', paused ? 'Resume feed' : 'Pause feed');
    byId('lt-pause').setAttribute('aria-pressed', String(paused));
    const retry = byId<HTMLButtonElement>('lt-retry');
    retry.hidden =
      !(issue || computeIssue || benchmarkIssue || [...frames.values()].some((f) => f.error)) ||
      ((paused || offline) && !(tape && computeIssue));
    retry.disabled = loading;
    status('lt-symbol', m.symbol);
    if (!sheet) {
      status(
        'lt-empty-title',
        issue
          ? 'Candle history unavailable'
          : paused
            ? 'Feed paused'
            : offline
              ? 'Offline'
              : 'Waiting for ' + m.symbol + ' candles',
      );
      status(
        'lt-empty-text',
        issue ||
          (paused
            ? 'Resume the feed to load this chart.'
            : offline
              ? 'Reconnect to load venue history.'
              : busy
                ? 'Calculating the anchor from closed candles.'
                : 'Requesting completed candles from ' + m.venue + '.'),
      );
    }
    byId<HTMLButtonElement>('lt-previous').disabled = !tape || tape.bars.length < 2;
    status('lt-frame', intervalLabel(minutes) + ' candles');
    const bar = tape ? (tape.forming ?? latest(tape)) : undefined;
    const barTime = bar ? (tape?.forming ? Date.parse(bar.timestamp) : ending(bar, minutes)) : 0;
    const showTrade = !pinned && trade && (!bar || trade.at >= barTime);
    const label = showTrade
      ? m.venue === 'Deriv'
        ? 'Last broker quote'
        : 'Last venue trade'
      : tape?.forming
        ? 'Forming candle close'
        : bar
          ? 'Last completed close'
          : 'Venue quote';
    status('lt-price-label', label);
    status('lt-quote', showTrade ? quote(trade!.price, m) : bar ? quote(bar.close, m) : 'Waiting');
    status(
      'lt-quote-utc',
      showTrade
        ? utc(trade!.at)
        : bar
          ? (tape?.forming ? 'Bucket opened ' : '') + utc(barTime)
          : 'Awaiting ' + m.venue + ' public data',
    );
    status(
      'lt-poll',
      tape
        ? 'Candles checked ' + utc(tape.receivedAt)
        : loading
          ? 'Requesting candles'
          : 'No candle receipt',
    );
    status(
      'lt-stream',
      pinned
        ? 'Quotes off during replay'
        : (m.venue === 'Deriv' ? 'Broker stream' : 'Trade stream') +
            (paused || offline || document.hidden ? ' suspended' : ' · ' + stream),
    );
    let msg = issue || computeIssue;
    if (!msg)
      msg = busy
        ? 'Calculating confirmed anchors and methods…'
        : sheet
          ? 'Analysis through ' + utc(sheet.report.cutoff)
          : paused
            ? 'Resume to request venue history.'
            : offline
              ? m.venue === 'Deriv'
                ? 'Gold history requires a connection to Deriv.'
                : 'Offline. Any saved venue candles will appear here.'
              : 'Waiting for completed candles.';
    status('lt-feed-note', msg);
    byId('lt-feed-note').dataset.problem = String(Boolean(issue || computeIssue));
    status(
      'lt-reference-note',
      benchmarkIssue
        ? 'Reference history unavailable. The main market analysis uses the displayed cutoff.'
        : '',
    );
    const waiting = !sheet || saving || busy || !!computeIssue;
    root.querySelector<HTMLElement>('.lt-desk')!.setAttribute('aria-busy', String(busy));
    for (const btn of root.querySelectorAll<HTMLButtonElement>(
      '#lt-card,#lt-replay,#lt-export,#lt-evidence,[data-live-study],#lt-choose-anchor,#lt-use-inspected,#lt-manual-apply',
    ))
      btn.disabled = waiting;
    byId<HTMLButtonElement>('lt-blind-start').disabled =
      waiting || (sheet?.data.bars.length ?? 0) < 5;
  }
  function paint(next: MarketSheet) {
    sheet = next;
    seven.update({bars:next.data.bars,market:m,minutes,options:next.report.options,historical:!!pinned},m,minutes);
    onSelection(m.venue === 'Kraken' ? { sheet: next, market: m, minutes } : undefined);
    root.dispatchEvent(new CustomEvent('atlas-report-ready', { bubbles: true }));
    const panel = byId('lt-results');
    const opened = new Set(
      Array.from(panel.querySelectorAll<HTMLDetailsElement>('details[open]')).map(
        (d) => d.dataset.detail,
      ),
    );
    const active = document.activeElement as HTMLElement | null;
    const searchSelection =
      active instanceof HTMLInputElement && active.id === 'lt-method-filter'
        ? [active.selectionStart, active.selectionEnd]
        : undefined;
    const focus =
      active && panel.contains(active)
        ? { detail: active.closest('details')?.dataset.detail, btn: active.dataset.liveStudy }
        : null;
    if (pendingInspection) {
      inspectedTime = pendingInspection;
      pendingInspection = undefined;
      byId<HTMLDetailsElement>('lt-inspect').open = true;
    }
    updateChart();
    const a = next.report.anchor;
    status('lt-summary-kind', anchorName(next));
    status('lt-summary-price', quote(a.price, m));
    status(
      'lt-known-label',
      next.report.anchorState === 'manual'
        ? 'Candle closed'
        : a.kind === 'opening'
          ? 'Opening known at'
          : 'Confirmed at',
    );
    status('lt-summary-time', utc(next.report.knownThrough).slice(0, 16) + ' UTC');
    status('lt-summary-ray', a.scale ? quote(next.report.fan, m) : 'Awaiting scale');
    byId<HTMLButtonElement>('lt-anchor-details').disabled = false;
    byId<HTMLButtonElement>('lt-choose-anchor').disabled = false;
    byId('lt-auto-anchor').hidden = !manual;
    const note =
      next.report.anchorState === 'outside-history'
        ? 'The saved candle is outside this history. Auto is active.'
        : next.report.anchorState === 'before-selection'
          ? 'This cutoff precedes your manual selection. Auto is active.'
          : '';
    status('lt-anchor-state', note);
    byId('lt-anchor-state').hidden = !note;
    if (!byId('lt-anchor-editor').hidden) syncPicker();
    byId('lt-anchor-history').hidden = false;
    if (byId<HTMLDetailsElement>('lt-anchor-history').open)
      byId('lt-history-rows').innerHTML = anchorHistory(next, m);
    byId('lt-blind-entry').hidden = false;
    byId<HTMLButtonElement>('lt-blind-start').disabled = next.data.bars.length < 5;
    if (blindStart !== undefined) {
      const start = blindStart;
      blindStart = undefined;
      try {
        blindDialog = openBlind(next, m, minutes, start, pinned);
      } catch (err) {
        notice(err instanceof Error ? err.message : 'Replay unavailable.');
      }
    }
    byId('lt-research').hidden = false;
    const custom = byId<HTMLInputElement>('lt-custom-scale');
    if (!custom.dataset.edited) custom.value = a.scale ?? '';
    refreshResearch();
    paintBrief();
    panel.innerHTML = sheetHTML(next, m, minutes);
    for (const d of panel.querySelectorAll<HTMLDetailsElement>('details'))
      if (opened.has(d.dataset.detail)) d.open = true;
    if (focus?.detail) {
      const d = panel.querySelector('details[data-detail="' + CSS.escape(focus.detail) + '"]');
      (focus.btn
        ? d?.querySelector<HTMLElement>('button')
        : d?.querySelector<HTMLElement>('summary')
      )?.focus({ preventScroll: true });
    }
    if (methodQuery) {
      byId<HTMLInputElement>('lt-method-filter').value = methodQuery;
      filterMethods();
    }
    if (pendingView) showView();
    if (searchSelection) {
      const search = byId<HTMLInputElement>('lt-method-filter');
      search.focus({ preventScroll: true });
      search.setSelectionRange(searchSelection[0], searchSelection[1]);
    }
    updateStatus();
  }
  function updateChart() {
    if (!sheet) return;
    const bars = sheet.data.bars;
    const range = byId<HTMLInputElement>('lt-candle'),
      inspector = byId<HTMLDetailsElement>('lt-inspect');
    let i = inspectedTime ? bars.findIndex((b) => b.timestamp === inspectedTime) : bars.length - 1;
    if (i < 0) {
      i = bars.length - 1;
      inspectedTime = undefined;
    }
    const row = bars[i],
      date = utc(row.timestamp);
    inspector.hidden = false;
    range.min = '0';
    range.max = String(bars.length - 1);
    range.value = String(i);
    range.setAttribute('aria-valuetext', date + ', close ' + quote(row.close, m));
    status('lt-candle-date', date);
    byId('lt-candle-values').innerHTML = (['open', 'high', 'low', 'close'] as const)
      .map(
        (k) =>
          '<div><dt>' +
          k[0].toUpperCase() +
          k.slice(1) +
          '</dt><dd>' +
          esc(quote(row[k], m)) +
          '</dd></div>',
      )
      .join('');
    byId('lt-detail-chart').innerHTML = tapeChart(
      sheet,
      m,
      compact.matches,
      inspector.open ? i : undefined,
    );
  }
  function refreshResearch(tool?: string) {
    if (!sheet) return;
    for (const section of root.querySelectorAll<HTMLDetailsElement>('[data-market-tool][open]')) {
      const key = section.dataset.marketTool;
      if (tool && key !== tool) continue;
      if (key === 'calendar')
        byId('lt-calendar-body').innerHTML = calendarPanel(
          sheet,
          m,
          minutes,
          byId<HTMLSelectElement>('lt-calendar-basis').value === 'bars' ? 'bars' : 'days',
        );
      if (key === 'scales')
        byId('lt-scales-body').innerHTML = scalesPanel(
          sheet,
          m,
          byId<HTMLInputElement>('lt-custom-scale').value,
        );
      if (key === 'zones') {
        const last = byId('lt-zones-body'),
          opened = new Set(
            Array.from(last.querySelectorAll('details[open] summary b')).map((b) => b.textContent),
          );
        last.innerHTML = zonesPanel(sheet, m, minutes, frames);
        for (const row of last.querySelectorAll('details'))
          row.open = opened.has(row.querySelector('b')?.textContent ?? '');
      }
    }
  }
  let visitKey = '',
    visit: number | undefined,
    recordedVisit = 0,
    briefMarkup = '';
  function previousVisit(current: number) {
    if (pinned !== undefined) return undefined;
    const key = 'cyphr.visit.2.4.' + m.pair + '.' + minutes;
    if (visitKey !== key) {
      visitKey = key;
      recordedVisit = 0;
      visit = undefined;
      try {
        const last = Number(localStorage.getItem(key));
        if (Number.isSafeInteger(last) && last > 0) {
          visit = last;
          recordedVisit = last;
        }
      } catch {}
    }
    if (current > recordedVisit) {
      recordedVisit = current;
      try {
        localStorage.setItem(key, String(current));
      } catch {}
    }
    return visit;
  }
  function paintBrief() {
    if (!sheet) return;
    const panel = byId('lt-brief');
    const html = closeBrief(
      sheet,
      m,
      minutes,
      frames,
      previousVisit(Date.parse(sheet.report.cutoff)),
    );
    if (html !== briefMarkup) {
      const focused =
        document.activeElement instanceof HTMLElement && panel.contains(document.activeElement)
          ? document.activeElement.dataset.briefFrame
          : undefined;
      panel.innerHTML = html;
      briefMarkup = html;
      if (focused)
        panel
          .querySelector<HTMLElement>('[data-brief-frame="' + CSS.escape(focused) + '"]')
          ?.focus({ preventScroll: true });
    }
    panel.hidden = false;
  }
  function inspectTime(time: string) {
    if (!sheet?.data.bars.some((b) => b.timestamp === time)) return;
    inspectedTime = time;
    const inspect = byId<HTMLDetailsElement>('lt-inspect');
    inspect.open = true;
    updateChart();
    byId<HTMLInputElement>('lt-candle').focus();
  }
  function syncPicker(preferred?: string) {
    if (!sheet) return;
    const bars = sheet.data.bars,
      select = byId<HTMLSelectElement>('lt-pick-candle');
    const before = preferred || select.value || inspectedTime || sheet.report.anchorStart;
    const key = bars[0].timestamp + bars.at(-1)!.timestamp + bars.length;
    if (select.dataset.window !== key) {
      select.replaceChildren(
        ...bars
          .slice()
          .reverse()
          .map((b) => new Option(utc(b.timestamp).slice(0, 16), b.timestamp)),
      );
      select.dataset.window = key;
    }
    select.value = bars.some((b) => b.timestamp === before) ? before : sheet.report.anchorStart;
    const field = byId<HTMLSelectElement>('lt-pick-field').value as AnchorField;
    const row = bars.find((b) => b.timestamp === select.value)!;
    status(
      'lt-pick-detail',
      quote(row[field], m) +
        ' ' +
        sheet.data.unit +
        ' · candle closed ' +
        utc(ending(row, minutes)),
    );
  }
  function editAnchor(time?: string) {
    if (!sheet) return;
    byId('lt-anchor-editor').hidden = false;
    byId('lt-choose-anchor').setAttribute('aria-expanded', 'true');
    byId<HTMLSelectElement>('lt-pick-field').value =
      manual?.field ?? (sheet.report.anchor.sign === 1 ? 'low' : 'high');
    byId<HTMLSelectElement>('lt-pick-sign').value = String(
      manual?.sign ?? sheet.report.anchor.sign,
    );
    syncPicker(
      time ?? (manual ? new Date(manual.time * 1000).toISOString() : sheet.report.anchorStart),
    );
    byId('lt-pick-candle').focus();
  }
  function hideEditor() {
    byId('lt-anchor-editor').hidden = true;
    byId('lt-choose-anchor').setAttribute('aria-expanded', 'false');
  }
  function setManual(choice?: AnchorChoice) {
    manual = choice;
    if (choice) choices.set(scopeKey(), choice);
    else choices.delete(scopeKey());
    if (pinned === undefined) saveChoice(m.pair, minutes, choice);
    history.replaceState(
      history.state,
      '',
      liveHash(minutes, pinned, m.pair, activeView, activeMethod),
    );
    hideEditor();
    byId('lt-auto-anchor').hidden = !manual;
    syncMarketLinks();
    calculate();
    byId('lt-choose-anchor').focus({ preventScroll: true });
  }
  function filterMethods() {
    const words = methodQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const family of root.querySelectorAll<HTMLDetailsElement>('.lt-ledger > details')) {
      let matched = 0;
      const familyName = family.dataset.detail?.slice(7) ?? '';
      for (const item of family.querySelectorAll<HTMLDetailsElement>('.lt-list > details')) {
        const name = (
          item.querySelector('summary span')?.textContent +
          ' ' +
          item.dataset.detail +
          ' ' +
          familyName
        ).toLowerCase();
        const match = words.every((w) => name.includes(w));
        item.hidden = !match;
        if (match) matched++;
      }
      family.hidden = !matched;
      if (words.length) family.open = matched > 0;
      else family.open = filterOpen.has(familyName);
      count += matched;
    }
    status(
      'lt-filter-status',
      words.length ? count + (count === 1 ? ' matching method' : ' matching methods') : '',
    );
  }
  function drawFrames() {
    const container = byId('lt-frames');
    const focused =
      document.activeElement instanceof HTMLElement && container.contains(document.activeElement)
        ? document.activeElement.dataset.frame
        : undefined;
    status(
      'lt-matrix-clock',
      frameAsOf
        ? 'As of ' + utc(frameAsOf * 1000)
        : !navigator.onLine
          ? 'Offline'
          : paused
            ? 'Feed paused'
            : 'Waiting for closed candles',
    );
    container.innerHTML = frameHTML(
      frames,
      m,
      minutes,
      frameAsOf,
      !navigator.onLine ? 'No saved data' : paused ? 'Not loaded' : 'Awaiting history',
    );
    refreshResearch('zones');
    paintBrief();
    if (focused)
      container
        .querySelector<HTMLButtonElement>('[data-frame="' + CSS.escape(focused) + '"]')
        ?.focus({ preventScroll: true });
  }
  function recordFrame(v: MarketTape, asOf: number, cached = false, render = true) {
    const span = v.minutes;
    const reading = frameReading(v, m, asOf, legacy);
    frames.set(span, {
      reading,
      window: Math.floor(asOf / (60 * span)),
      receipt: v.receivedAt,
      cached,
    });
    frameAsOf = Math.max(frameAsOf, asOf);
    if (render) drawFrames();
  }
  async function scanFrames(gen: number, asOf: number) {
    if (frameController || gen !== netGen || !current()) return;
    const c = new AbortController();
    frameController = c;
    frameAsOf = Math.max(frameAsOf, asOf);
    try {
      for (const span of intervals) {
        if (c.signal.aborted || gen !== netGen || !current()) return;
        const saved = frames.get(span),
          window = Math.floor(asOf / (60 * span));
        if (
          span === minutes ||
          (saved?.window === window && !saved.error && !saved.cached) ||
          (saved?.retryAfter ?? 0) > Date.now()
        )
          continue;
        try {
          const v = await request(m, span, c.signal, asOf);
          if (c.signal.aborted || gen !== netGen || !current()) return;
          recordFrame(v, asOf);
          storeTape(v);
        } catch (e) {
          if (c.signal.aborted || gen !== netGen) return;
          frames.set(span, {
            ...saved,
            retryAfter: Date.now() + 30000,
            error: e instanceof Error ? e.message : 'History unavailable.',
          });
          drawFrames();
        }
      }
    } finally {
      if (frameController === c) {
        frameController = undefined;
        if (
          pinned &&
          current() &&
          gen === netGen &&
          [...frames.entries()].some(([span, f]) => span !== minutes && f.error)
        )
          frameRetryTimer = window.setTimeout(() => void scanFrames(gen, asOf), 32000);
      }
    }
  }
  function navigate(keepFrames = false) {
    activeView = undefined;
    activeMethod = undefined;
    viewAction++;
    remember();
    refreshScope();
    window.history.replaceState({}, '', liveHash(minutes, pinned));
    reset(keepFrames);
  }
  function openReplay() {
    byId('lt-history').hidden = false;
    byId('lt-hide-replay').hidden = !!pinned;
    const field = byId<HTMLInputElement>('lt-cutoff');
    field.value = new Date((pinned ?? lastAsOf) * 1000).toISOString().slice(0, 16);
    field.max = new Date().toISOString().slice(0, 16);
    field.focus();
  }
  async function inspectMethod(id: string) {
    if (!sheet || m.venue !== 'Deriv') return;
    const rec = sheet.report.methods.find((v) => v.id === id);
    if (!rec || rec.status !== 'computed') {
      notice(rec?.reason ?? 'Method unavailable.');
      return;
    }
    const d = sheet.data;
    try {
      const result = calculateMethod(id, rec.inputs, {
        bars: d.bars,
        datasetId: d.id,
        zone: 'UTC',
        symbol: m.symbol,
        unit: d.unit,
        timeframe: d.timeframe,
        source: 'market',
      });
      status('lt-method-title', rec.name);
      const rows = marketRows(result);
      byId('lt-method-content').innerHTML =
        '<p>' +
        esc(m.symbol + ' · ' + d.timeframe + ' · Deriv · through ' + utc(sheet.report.cutoff)) +
        '</p><p>' +
        esc(rec.reason) +
        '</p>' +
        table(rec.columns, rows, rec.name) +
        '<ol>' +
        result.steps.map((step) => '<li>' + esc(step) + '</li>').join('') +
        '</ol>' +
        '<details><summary>Calculation inputs</summary><dl class="lt-inputs">' +
        (getMethod(id)?.fields ?? [])
          .filter((field) => rec.inputs[field.key])
          .map(
            (field) =>
              '<dt>' + esc(field.label) + '</dt><dd>' + esc(rec.inputs[field.key]) + '</dd>',
          )
          .join('') +
        '</dl></details>';
      byId<HTMLDialogElement>('lt-method-dialog').showModal();
    } catch (err) {
      notice(err instanceof Error ? err.message : 'Calculation unavailable.');
    }
  }
  function testLevel() {
    if (!sheet) return;
    evidenceWorker?.terminate();
    const dataset = sheet.data,
      cutoff = sheet.report.cutoff,
      token = series;
    const panel = byId('lt-method-content'),
      dialog = byId<HTMLDialogElement>('lt-method-dialog');
    status('lt-method-title', 'Square of Nine level test');
    panel.textContent = 'Checking held-out windows…';
    if (!dialog.open) dialog.showModal();
    try {
      const active = new Worker(new URL('./evidence.worker.ts', import.meta.url), {
        type: 'module',
      });
      evidenceWorker = active;
      active.onmessage = (ev: MessageEvent<{ record?: EvidenceRecord; error?: string }>) => {
        if (token !== series || closed || active !== evidenceWorker) return;
        active.terminate();
        evidenceWorker = undefined;
        if (!ev.data.record) {
          panel.textContent = ev.data.error ?? 'The price-level test is unavailable.';
          return;
        }
        const r = ev.data.record.result;
        panel.innerHTML =
          '<p>' +
          esc(dataset.name + ' · through ' + utc(cutoff)) +
          '</p><h3>' +
          esc(r.status) +
          '</h3><p>' +
          esc(r.statusReason) +
          '</p>' +
          table(
            ['Held-out result', 'Count'],
            [
              ['Eligible paired windows', String(r.eligible)],
              ['Excluded windows', String(r.excluded)],
              ['Square of Nine touches', String(r.methodTouches)],
              ['Comparison touches', String(r.twinTouches)],
            ],
            'Observed touches in paired windows',
          ) +
          '<p>Each confirmed closing low sets a +90° level. The following four candles after confirmation can touch a band of ±0.1%. The comparison uses a reproducible level drawn from the +45° to +135° price range. Windows with missing candles are excluded.</p>' +
          '<details><summary>Fold results and uncertainty</summary>' +
          table(
            ['Fold', 'Eligible', 'Level touches', 'Comparison touches'],
            r.foldResults.map((f) => [
              String(f.id),
              String(f.eligible),
              String(f.methodTouches),
              String(f.twinTouches),
            ]),
            'Chronological test folds',
          ) +
          '<p>' +
          esc(
            r.ensembleInterval95
              ? 'Paired 95% block interval against the comparison ensemble: ' +
                  r.ensembleInterval95.map((n) => n.toFixed(2)).join(' to ') +
                  ' percentage points.'
              : 'The available sample has no interval estimate.',
          ) +
          '</p></details>';
      };
      active.onerror = () => {
        if (evidenceWorker === active) {
          active.terminate();
          evidenceWorker = undefined;
          panel.textContent = 'Level test unavailable. Reopen to retry.';
        }
      };
      active.postMessage({
        type: 'walk',
        dataset,
        settings: {
          horizon: 4,
          tolerancePct: '0.1',
          seed: 1729,
          tick: m.tick,
          q: m.q,
          anchorRule: 'confirmed-low',
          expectedStepMinutes: String(minutes),
        },
      });
    } catch {
      panel.textContent = 'Level test unavailable. Reopen to retry.';
    }
  }
  function calculate() {
    if (!tape || closed) return;
    const key = JSON.stringify([tape.bars, benchmark?.bars, settings()]);
    if (key === signature) return;
    signature = key;
    onSelection(undefined);
    worker?.terminate();
    worker = undefined;
    busy = true;
    computeIssue = '';
    updateStatus();
    const token = series,
      id = ++calculationSerial,
      job = { tape, benchmark, options: settings() };
    const currentJob = () => token === series && id === calculationSerial && !closed;
    window.clearTimeout(calculationTimer);
    const fail = (message: string) => {
      if (!currentJob()) return;
      window.clearTimeout(calculationTimer);
      busy = false;
      signature = '';
      computeIssue = message;
      updateStatus();
    };
    const fallback = async () => {
      if (!currentJob()) return;
      window.clearTimeout(calculationTimer);
      worker?.terminate();
      worker = undefined;
      try {
        const result = await runLive(job);
        if (currentJob()) {
          busy = false;
          paint(result);
        }
      } catch (err) {
        fail(err instanceof Error ? err.message : 'The market calculation could not finish.');
      }
    };
    try {
      const w = new Worker(new URL('./live.worker.ts', import.meta.url), { type: 'module' });
      worker = w;
      w.onmessage = (e: MessageEvent<{ sheet?: MarketSheet; error?: string }>) => {
        if (!currentJob() || worker !== w) return;
        window.clearTimeout(calculationTimer);
        w.terminate();
        worker = undefined;
        busy = false;
        if (e.data.sheet) paint(e.data.sheet);
        else fail(e.data.error || 'Analysis unavailable.');
      };
      w.onerror = (event) => {
        if (currentJob() && worker === w) {
          event.preventDefault();
          void fallback();
        }
      };
      calculationTimer = window.setTimeout(() => {
        if (worker === w) void fallback();
      }, 15000);
      w.postMessage(job);
    } catch {
      void fallback();
    }
  }
  function storeTape(v: MarketTape) {
    if (byPair(v.pair)?.venue !== 'Kraken') return;
    void commit([
      { bucket: 'settings', key: cacheKey(byPair(v.pair)!, v.minutes), value: cachePayload(v) },
    ]).catch(() => {});
  }
  async function cached(token: number) {
    if (m.venue !== 'Kraken') return;
    const selected = m,
      span = minutes,
      ref = benchmarkFor(m);
    const [history, secondary] = await Promise.all([
      Promise.all(
        intervals.map(async (n) =>
          restoreTape(
            await read('settings', cacheKey(selected, n)).catch(() => undefined),
            selected,
            n,
          ),
        ),
      ),
      read('settings', cacheKey(ref, span)).catch(() => undefined),
    ]);
    if (token !== series || closed) return;
    for (const saved of history) {
      if (!saved || frames.has(saved.minutes)) continue;
      recordFrame(saved, Math.min(clock(), Math.floor(saved.receivedAt / 1000)), true, false);
    }
    if (!fromNetwork) {
      tape = history.find((t) => t?.minutes === span);
      if (!benchmark) benchmark = restoreTape(secondary, ref, span);
      calculate();
    }
    drawFrames();
    updateStatus();
  }
  function stopIO() {
    netGen++;
    window.clearTimeout(pollTimer);
    window.clearTimeout(socketTimer);
    window.clearTimeout(frameRetryTimer);
    frameController?.abort();
    frameController = undefined;
    controller?.abort();
    controller = undefined;
    loading = false;
    const old = socket;
    socket = undefined;
    if (old) {
      old.onclose = null;
      old.onerror = null;
      old.onmessage = null;
      old.onopen = null;
      old.close();
    }
  }
  function connectStream(gen: number) {
    if (gen !== netGen || !current()) return;
    stream = 'Connecting';
    updateStatus();
    const retry = () => {
      if (gen !== netGen || !current()) return;
      stream = 'Reconnecting';
      updateStatus();
      socketTimer = window.setTimeout(
        () => connectStream(gen),
        Math.min(60000, 5000 * 2 ** Math.min(socketFailures++, 4)),
      );
    };
    try {
      const ws = new WebSocket(m.venue === 'Deriv' ? publicSocket : 'wss://ws.kraken.com/v2');
      socket = ws;
      receivedPacket = Date.now();
      ws.onopen = () => {
        if (gen === netGen && socket === ws) {
          receivedPacket = Date.now();
          ws.send(
            JSON.stringify(
              m.venue === 'Deriv'
                ? { ticks: 'frx' + m.pair, subscribe: 1, req_id: 2 }
                : {
                    method: 'subscribe',
                    params: { channel: 'trade', symbol: [m.symbol], snapshot: true },
                  },
            ),
          );
        }
      };
      ws.onmessage = (e) => {
        if (gen !== netGen || socket !== ws || typeof e.data !== 'string' || e.data.length > 250000)
          return;
        receivedPacket = Date.now();
        try {
          const message = JSON.parse(e.data);
          if (message === null || typeof message !== 'object') return;
          if (message.error || (message.method === 'subscribe' && message.success === false)) {
            ws.close();
            return;
          }
          if (message.method === 'subscribe' && message.success === true) {
            stream = 'Subscribed';
            socketFailures = 0;
          }
          const tick =
            m.venue === 'Deriv'
              ? brokerQuote(message, m, receivedPacket)
              : lastTrade(message, m.symbol, receivedPacket);
          if (tick && (!trade || tick.at >= trade.at)) {
            trade = tick;
            quoteReceived = receivedPacket;
            stream = 'Subscribed';
            socketFailures = 0;
          }
        } catch {
          /* ignore non-trade frames */
        }
      };
      ws.onerror = () => ws.close();
      ws.onclose = () => {
        if (socket === ws) {
          socket = undefined;
          retry();
        }
      };
    } catch {
      socket = undefined;
      retry();
    }
  }
  async function poll(gen: number) {
    if (gen !== netGen || !current() || loading) return;
    const c = new AbortController();
    controller = c;
    const asOf = clock();
    loading = true;
    updateStatus();
    try {
      const result = await request(m, minutes, c.signal, asOf);
      if (gen !== netGen || !current()) return;
      if (tape && latest(result).timestamp < latest(tape).timestamp)
        throw Error('The venue returned an older window. Keeping the last checked tape.');
      tape = result;
      lastAsOf = asOf;
      recordFrame(result, asOf);
      fromNetwork = true;
      issue = '';
      missed = 0;
      storeTape(tape);
      calculate();
      updateStatus();
      const cutoff = tape.bars.at(-1)!.timestamp;
      if (
        benchmarkIssue ||
        !benchmark ||
        benchmark.bars.at(-1)!.timestamp < cutoff ||
        Date.now() - referenceAttempt > 180000
      ) {
        referenceAttempt = Date.now();
        try {
          const ref = await request(benchmarkFor(m), minutes, c.signal, asOf);
          if (gen !== netGen || !current()) return;
          if (!benchmark || latest(ref).timestamp >= latest(benchmark).timestamp) {
            benchmark = ref;
            benchmarkIssue = false;
            storeTape(ref);
            calculate();
          }
        } catch {
          if (gen === netGen && !c.signal.aborted) benchmarkIssue = true;
        }
      }
    } catch (e) {
      if (gen !== netGen || c.signal.aborted) return;
      missed++;
      const existing = frames.get(minutes);
      frames.set(minutes, { ...existing, error: 'Selected interval unavailable.' });
      drawFrames();
      issue =
        e instanceof Error && e.name !== 'AbortError' && e.name !== 'TypeError'
          ? e.message
          : m.venue + ' candles unavailable. Reconnecting automatically.';
    } finally {
      if (gen === netGen) {
        loading = false;
        controller = undefined;
        updateStatus();
        if (current()) void scanFrames(gen, asOf);
        if (current() && (!pinned || missed > 0 || benchmarkIssue)) {
          const untilClose = 60000 - (Date.now() % 60000) + 2200;
          const delay = missed
            ? Math.min(120000, 15000 * 2 ** Math.min(missed - 1, 3))
            : Math.max(6000, Math.min(45000, untilClose));
          pollTimer = window.setTimeout(() => void poll(gen), delay);
        }
      }
    }
  }
  function resume() {
    stopIO();
    if (current()) {
      if (!pinned) connectStream(netGen);
      void poll(netGen);
    }
    updateStatus();
  }
  function reset(keepFrames = false) {
    stopIO();
    window.clearTimeout(calculationTimer);
    series++;
    worker?.terminate();
    worker = undefined;
    signature = '';
    busy = false;
    onSelection(undefined);
    tape = undefined;
    benchmark = undefined;
    trade = undefined;
    sheet = undefined;
    seven.update(undefined,m,minutes);
    fromNetwork = false;
    issue = '';
    computeIssue = '';
    missed = 0;
    socketFailures = 0;
    referenceAttempt = 0;
    inspectedTime = undefined;
    if (blindDialog?.open) blindDialog.close();
    blindDialog = undefined;
    byId('lt-blind-entry').hidden = true;
    briefMarkup = '';
    byId('lt-brief').replaceChildren();
    byId('lt-research').hidden = true;
    delete byId<HTMLInputElement>('lt-custom-scale').dataset.edited;
    for (const key of ['lt-calendar-body', 'lt-scales-body', 'lt-zones-body'])
      byId(key).replaceChildren();
    hideEditor();
    byId('lt-brief').hidden = true;
    byId('lt-anchor-history').hidden = true;
    byId('lt-anchor-state').hidden = true;
    byId('lt-auto-anchor').hidden = !manual;
    byId<HTMLButtonElement>('lt-choose-anchor').disabled = true;
    byId('lt-history-rows').replaceChildren();
    benchmarkIssue = false;
    const inspector = byId<HTMLDetailsElement>('lt-inspect');
    inspector.open = false;
    inspector.hidden = true;
    status('lt-instrument', instrumentName(m));
    status('lt-summary-kind', 'Waiting for candles');
    status('lt-summary-price', 'Pending');
    status('lt-summary-ray', 'Pending');
    status('lt-summary-time', 'Pending');
    byId<HTMLButtonElement>('lt-anchor-details').disabled = true;
    evidenceWorker?.terminate();
    evidenceWorker = undefined;
    methodQuery = '';
    filterOpen.clear();
    if (!keepFrames) {
      frames.clear();
      frameAsOf = 0;
    }
    lastAsOf = 0;
    if (!activeView) activeMethod = undefined;
    pendingView = !!activeView;
    const metal = m.venue === 'Deriv';
    byId('lt-source').textContent = metal
      ? 'Deriv OTC · USD per troy ounce'
      : 'Kraken spot · ' + (m.group === 'FX' ? 'Foreign exchange' : 'Crypto');
    root.querySelector<HTMLElement>('.lt-desk')!.dataset.metal = String(metal);
    if (metal) syncMarketLinks();
    else {
      for (const link of document.querySelectorAll<HTMLAnchorElement>('.masthead a[data-screen]')) {
        link.hash = '#/' + link.dataset.screen;
        if (link.closest('nav') && link.dataset.screen === 'live')
          link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      document.title = 'Live · CYPHR GRATICULE';
    }
    byId('lt-gold').hidden = metal;
    byId('lt-export-note').hidden = !metal;
    byId('lt-pause').hidden = pinned !== undefined;
    byId('lt-now').hidden = !pinned;
    byId('lt-hide-replay').hidden = !!pinned;
    byId('lt-history').hidden = !pinned;
    status('lt-link-note', '');
    status('lt-card', metal ? 'Export setup card' : 'Export card');
    status('lt-export', metal ? 'Save setup JSON' : 'Report JSON');
    status('lt-replay', metal ? (pinned ? 'Change cutoff' : 'Replay gold') : 'Replay tape');
    byId<HTMLSelectElement>('lt-market').value = m.pair;
    byId<HTMLSelectElement>('lt-interval').value = String(minutes);
    byId<HTMLInputElement>('lt-cutoff').value = new Date(clock() * 1000).toISOString().slice(0, 16);
    byId<HTMLDialogElement>('lt-method-dialog').close();
    byId('lt-method-content').replaceChildren();
    drawFrames();
    byId('lt-detail-chart').innerHTML = emptyChart(m);
    byId('lt-results').replaceChildren();
    void cached(series);
    resume();
  }
  const change = (e: Event) => {
    const el = e.target as HTMLSelectElement;
    if (el.id === 'lt-calendar-basis') {
      refreshResearch('calendar');
      return;
    }
    if (['lt-pick-candle', 'lt-pick-field', 'lt-pick-sign'].includes(el.id)) {
      if (el.id === 'lt-pick-field' && (el.value === 'low' || el.value === 'high'))
        byId<HTMLSelectElement>('lt-pick-sign').value = el.value === 'low' ? '1' : '-1';
      syncPicker();
      if (el.id === 'lt-pick-candle') {
        inspectedTime = el.value;
        byId<HTMLDetailsElement>('lt-inspect').open = true;
        updateChart();
      }
      return;
    }
    if (el.id === 'lt-market') {
      m = byPair(el.value) ?? markets[0];
      pinned = undefined;
    } else if (el.id === 'lt-interval' && intervals.some((n) => n === Number(el.value)))
      minutes = Number(el.value);
    else return;
    activeView = undefined;
    activeMethod = undefined;
    viewAction++;
    remember();
    refreshScope();
    window.history.replaceState({}, '', liveHash(minutes, pinned));
    reset(el.id === 'lt-interval');
  };
  const click = async (e: Event) => {
    const el = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button') : null;
    if (!el) {
      const rect = e.target instanceof Element ? e.target.closest('[data-inspect-bar]') : null;
      if (rect && sheet) {
        const bar = sheet.data.bars[Number(rect.getAttribute('data-inspect-bar'))];
        if (bar) {
          inspectedTime = bar.timestamp;
          if (!byId('lt-anchor-editor').hidden) syncPicker(bar.timestamp);
          byId<HTMLDetailsElement>('lt-inspect').open = true;
          updateChart();
        }
      }
      return;
    }
    if (el.disabled) return;
    if (el.id === 'lt-blind-start' && sheet) {
      try {
        blindDialog = openBlind(sheet, m, minutes);
      } catch (err) {
        notice(err instanceof Error ? err.message : 'Insufficient history.');
      }
      return;
    }
    if (el.id === 'lt-choose-anchor' || el.id === 'lt-use-inspected') {
      editAnchor(
        el.id === 'lt-use-inspected' && sheet
          ? sheet.data.bars[Number(byId<HTMLInputElement>('lt-candle').value)]?.timestamp
          : undefined,
      );
      return;
    }
    if (el.id === 'lt-editor-close') {
      hideEditor();
      byId('lt-choose-anchor').focus();
      return;
    }
    if (el.id === 'lt-auto-anchor') {
      setManual();
      return;
    }
    if (el.id === 'lt-manual-apply' && sheet) {
      const choice = readChoice(
        {
          time: Date.parse(byId<HTMLSelectElement>('lt-pick-candle').value) / 1000,
          field: byId<HTMLSelectElement>('lt-pick-field').value,
          sign: Number(byId<HTMLSelectElement>('lt-pick-sign').value),
          chosenAt: Date.parse(sheet.report.cutoff) / 1000,
        },
        minutes,
      );
      if (choice) setManual(choice);
      else notice('Select a closed candle in this window.');
      return;
    }
    if (el.dataset.historyCandle) {
      inspectTime(el.dataset.historyCandle);
      return;
    }
    if (el.dataset.briefTime) {
      const target = new Date(Number(el.dataset.briefTime)).toISOString(),
        tf = Number(el.dataset.briefFrame);
      if (tf === minutes) inspectTime(target);
      else {
        pendingInspection = target;
        minutes = tf;
        navigate(true);
      }
      return;
    }
    if (el.id === 'lt-anchor-details') {
      const section = root.querySelector<HTMLElement>('.lt-anchor');
      if (section) {
        section.tabIndex = -1;
        section.focus();
      }
      return;
    }
    if (el.id === 'lt-map-expand') {
      const expanded = el.getAttribute('aria-expanded') !== 'true';
      el.setAttribute('aria-expanded', String(expanded));
      el.textContent = expanded ? 'Hide times and scores' : 'Show times and scores';
      root.querySelector<HTMLElement>('.lt-matrix')!.dataset.expanded = String(expanded);
      return;
    }
    if (el.id === 'lt-pause') {
      paused = !paused;
      remember();
      resume();
      drawFrames();
      return;
    }
    if (el.id === 'lt-retry') {
      issue = '';
      for (const f of frames.values()) f.retryAfter = undefined;
      window.clearTimeout(pollTimer);
      if (current()) void poll(netGen);
      calculate();
      return;
    }
    if (el.id === 'lt-gold') {
      m = gold;
      pinned = undefined;
      navigate();
      return;
    }
    if (el.dataset.frame) {
      const span = Number(el.dataset.frame);
      if (span !== minutes && intervals.some((n) => n === span)) {
        minutes = span;
        navigate(true);
      }
      return;
    }
    if (el.id === 'lt-method-close') {
      if (activeView) closeContext();
      else byId<HTMLDialogElement>('lt-method-dialog').close();
      return;
    }
    if (el.id === 'lt-hide-replay') {
      if (activeView) closeContext();
      else byId('lt-history').hidden = true;
      byId('lt-replay').focus({ preventScroll: true });
      return;
    }
    if (el.id === 'lt-now') {
      pinned = undefined;
      paused = false;
      navigate();
      return;
    }
    if (el.id === 'lt-pin') {
      const value = byId<HTMLInputElement>('lt-cutoff').value;
      const at = Number.isFinite(Date.parse(value + 'Z')) ? Date.parse(value + 'Z') / 1000 : 0;
      if (!Number.isSafeInteger(at) || at < 946684800 || at > Date.now() / 1000 || at % 60) {
        status('lt-link-note', 'Enter a past date and time in UTC.');
        return;
      }
      pinned = at;
      paused = false;
      navigate();
      return;
    }
    if (el.id === 'lt-copy' && m.venue === 'Deriv') {
      const link = new URL(liveHash(minutes, pinned ?? lastAsOf), location.href).href;
      try {
        await navigator.clipboard.writeText(link);
        status('lt-link-note', 'Setup link copied.');
      } catch {
        status('lt-link-note', link);
      }
      return;
    }
    if (el.id === 'lt-previous' && tape && tape.bars.length > 1) {
      pinned = ending(tape.bars.at(-2)!, minutes) / 1000;
      paused = false;
      navigate();
      return;
    }
    if (!sheet || saving || busy) return;
    if (el.id === 'lt-evidence') {
      applyView('evidence', undefined, true);
      return;
    }
    if (m.venue === 'Deriv') {
      if (el.id === 'lt-card') applyView('plate', undefined, true);
      else if (el.id === 'lt-export')
        download(
          'CYPHR-XAUUSD-' + intervalLabel(minutes) + '-setup.json',
          JSON.stringify(makeSetup(minutes, pinned ?? lastAsOf, settings()), null, 2),
        );
      else if (el.id === 'lt-replay') applyView('intelligence', undefined, true);
      else if (el.dataset.liveStudy) applyView('workspace', el.dataset.liveStudy, true);
      return;
    }
    if (el.id === 'lt-card') {
      previewCard(liveCard(sheet, m, minutes), 'square');
      return;
    }
    if (el.id === 'lt-export') {
      const body = {
        schema: 'cyphr.live-report/1',
        engine: 'atlas-live/1.0',
        venue: m.venue,
        timeframes: intervals.map((span) => ({ minutes: span, ...(frames.get(span) ?? {}) })),
        pair: m.symbol,
        intervalMinutes: minutes,
        rootQuoteUnit: m.q,
        tick: m.tick,
        timestamps: 'UTC bucket starts',
        rule: anchorName(sheet),
        automaticRule: legacy
          ? 'Strict closing pivots'
          : 'Confirmed closing swings with equal-price runs',
        historicalScore: 'Automatic rule only',
        dataset: sheet.data,
        reference: sheet.reference ?? null,
        gaps: sheet.gaps,
        report: sheet.report,
      };
      download(
        'CYPHR-' +
          m.pair +
          '-' +
          intervalLabel(minutes) +
          '-' +
          sheet.report.cutoff.slice(0, 16).replaceAll(':', '') +
          '.json',
        JSON.stringify(body, null, 2),
      );
      return;
    }
    if (el.id === 'lt-replay' || el.dataset.liveStudy) {
      saving = true;
      updateStatus();
      try {
        await openStudy(
          sheet,
          m,
          minutes,
          el.dataset.liveStudy ?? 'rotation',
          el.id === 'lt-replay',
        );
      } catch (err) {
        notice(err instanceof Error ? err.message : 'Could not open the study.');
      } finally {
        saving = false;
        if (!closed) updateStatus();
      }
    }
  };
  function syncMarketLinks() {
    if (m.venue !== 'Deriv') return;
    const nav = document.querySelector('.nav-main');
    for (const link of nav?.querySelectorAll<HTMLAnchorElement>('a[data-screen]') ?? []) {
      const screen = link.dataset.screen!;
      if (screen === 'live' || isGoldView(screen)) {
        link.hash = liveHash(
          minutes,
          screen === 'live' ? undefined : pinned,
          m.pair,
          isGoldView(screen) ? screen : undefined,
        );
        if (screen === (activeView ?? 'live')) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
    }
    const label = nav?.querySelector('[aria-current="page"]')?.textContent ?? 'Live';
    document.title = m.symbol + ' · ' + label + ' · CYPHR GRATICULE';
  }
  // history.back() finishes asynchronously. If the user selects another view
  // while a dialog is closing, open it after the matching traversal completes.
  let closingView = false;
  let queuedView: { view: GoldView; method?: string } | undefined;
  function closeContext() {
    if (closed || !activeView || closingView) return;
    if (
      history.state?.atlasGoldView &&
      location.hash === liveHash(minutes, pinned, m.pair, activeView, activeMethod)
    ) {
      closingView = true;
      history.back();
      return;
    }
    applyView(undefined, undefined, false);
    history.replaceState({}, '', liveHash(minutes, pinned, m.pair));
  }
  function showView() {
    if (!activeView || !pendingView || !sheet || closed) return;
    pendingView = false;
    if (activeView === 'intelligence') openReplay();
    if (activeView === 'methods') byId('lt-method-filter').focus();
    if (activeView === 'evidence') testLevel();
    if (activeView === 'workspace') {
      const id = activeMethod ?? 'rotation',
        rec = sheet.report.methods.find((r) => r.id === id);
      if (rec?.status === 'computed') void inspectMethod(id);
      else {
        notice(rec?.reason ?? 'Unknown gold calculation.');
        applyView('methods', undefined, false);
        history.replaceState(history.state, '', liveHash(minutes, pinned, m.pair, 'methods'));
      }
    }
    if (activeView === 'plate') {
      const own = viewAction;
      cardDialog = previewCard(
        goldSetupCard(minutes, pinned ?? lastAsOf, settings()),
        'square',
        () => {
          if (!closed && own === viewAction && activeView === 'plate') closeContext();
        },
      );
    }
  }
  function applyView(view: GoldView | undefined, method: string | undefined, push: boolean) {
    if (closingView && push && view) {
      queuedView = { view, method };
      return;
    }
    viewAction++;
    activeView = view;
    activeMethod = method;
    if (cardDialog?.open) cardDialog.close();
    cardDialog = undefined;
    const methodDialog = byId<HTMLDialogElement>('lt-method-dialog');
    if (methodDialog.open) methodDialog.close();
    if (!view && !pinned) byId('lt-history').hidden = true;
    pendingView = !!view;
    if (push) {
      const hash = liveHash(minutes, pinned, m.pair, view, method);
      if (location.hash !== hash) {
        if (!location.hash.includes('pair='))
          history.replaceState({}, '', liveHash(minutes, pinned, m.pair));
        history.pushState({ atlasGoldView: true }, '', hash);
      }
    }
    syncMarketLinks();
    showView();
  }
  const metalNav = (ev: Event) => {
    if (m.venue !== 'Deriv') return;
    const target = (ev as CustomEvent<unknown>).detail;
    if (typeof target !== 'string') return;
    if (target.startsWith('method/')) applyView('workspace', target.slice(7), true);
    else if (isGoldView(target)) applyView(target, undefined, true);
  };
  const localLocation = (event: Event) => {
    if (m.venue !== 'Deriv' || closed) return;
    try {
      const link = parseSelection(location.hash);
      if (link?.m.pair !== m.pair || link.minutes !== minutes || link.cutoff !== pinned) return;
      if (link.legacy !== legacy || JSON.stringify(link.manual) !== JSON.stringify(manual)) return;
      event.preventDefault();
      closingView = false;
      if (queuedView) {
        const next = queuedView;
        queuedView = undefined;
        applyView(next.view, next.method, true);
        return;
      }
      applyView(link.view, link.method, false);
      if (!link.view && !pinned) window.scrollTo(0, 0);
    } catch {
      /* Invalid routes use the shell's recovery path. */
    }
  };
  document.addEventListener('atlas-live-location', localLocation);
  document.addEventListener('atlas-metal-view', metalNav);
  function expireBrokerData() {
    if (m.venue !== 'Deriv') return false;
    const limit = Date.now() - 86400000;
    if (
      (tape && tape.receivedAt <= limit) ||
      (benchmark && benchmark.receivedAt <= limit) ||
      (trade && quoteReceived <= limit) ||
      [...frames.values()].some((f) => f.receipt && f.receipt <= limit)
    ) {
      reset();
      return true;
    }
    return false;
  }
  const net = () => {
    if (!expireBrokerData()) {
      resume();
      drawFrames();
    }
  };
  const resize = () => {
    updateChart();
    drawFrames();
  };
  compact.addEventListener('change', resize);
  const search = (event: Event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.id === 'lt-custom-scale') {
      input.dataset.edited = 'yes';
      refreshResearch('scales');
      return;
    }
    if (input.id === 'lt-candle' && sheet) {
      const i = Number(input.value);
      inspectedTime = i === sheet.data.bars.length - 1 ? undefined : sheet.data.bars[i]?.timestamp;
      if (!byId('lt-anchor-editor').hidden && sheet.data.bars[i])
        syncPicker(sheet.data.bars[i].timestamp);
      updateChart();
      return;
    }
    if (input.id !== 'lt-method-filter') return;
    if (!methodQuery.trim()) {
      filterOpen.clear();
      for (const el of root.querySelectorAll<HTMLDetailsElement>('.lt-ledger > details[open]'))
        filterOpen.add(el.dataset.detail?.slice(7) ?? '');
    }
    methodQuery = input.value;
    filterMethods();
  };
  const closeResult = () => {
    if (root.querySelector<HTMLDialogElement>('#lt-method-dialog')?.open) return;
    evidenceWorker?.terminate();
    evidenceWorker = undefined;
    root.querySelector('#lt-method-content')?.replaceChildren();
  };
  byId('lt-method-dialog').addEventListener('close', closeResult);
  byId('lt-method-dialog').addEventListener('cancel', (event) => {
    if (activeView) {
      event.preventDefault();
      closeContext();
    }
  });
  for (const section of root.querySelectorAll<HTMLDetailsElement>('[data-market-tool]'))
    section.addEventListener('toggle', () => {
      if (section.open) refreshResearch(section.dataset.marketTool);
    });
  byId('lt-anchor-history').addEventListener('toggle', () => {
    if (sheet && byId<HTMLDetailsElement>('lt-anchor-history').open)
      byId('lt-history-rows').innerHTML = anchorHistory(sheet, m);
  });
  byId('lt-inspect').addEventListener('toggle', updateChart);
  root.addEventListener('input', search);
  root.addEventListener('change', change);
  root.addEventListener('click', click);
  document.addEventListener('visibilitychange', net);
  window.addEventListener('online', net);
  window.addEventListener('offline', net);
  beat = window.setInterval(() => {
    if (expireBrokerData()) return;
    if (socket && current() && Date.now() - receivedPacket > 45000) socket.close();
    else if (
      socket?.readyState === WebSocket.OPEN &&
      m.venue === 'Deriv' &&
      Date.now() - receivedPacket > 28000 &&
      Math.floor(Date.now() / 1000) % 10 === 0
    )
      socket.send(JSON.stringify({ ping: 1 }));
    updateStatus();
  }, 1000);
  reset();
  return () => {
    onSelection(undefined);
    seven.dispose();
    closed = true;
    window.clearTimeout(calculationTimer);
    series++;
    stopIO();
    worker?.terminate();
    evidenceWorker?.terminate();
    window.clearInterval(beat);
    compact.removeEventListener('change', resize);
    root.removeEventListener('input', search);
    root.removeEventListener('change', change);
    root.removeEventListener('click', click);
    if (cardDialog?.open) cardDialog.close();
    if (blindDialog?.open) blindDialog.close();
    document.removeEventListener('atlas-live-location', localLocation);
    document.removeEventListener('atlas-metal-view', metalNav);
    document.removeEventListener('visibilitychange', net);
    window.removeEventListener('online', net);
    window.removeEventListener('offline', net);
  };
}
