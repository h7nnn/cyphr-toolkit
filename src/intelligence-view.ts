import './intelligence-figure.css';
import type { IntelligenceReply } from './intelligence.worker';
import type { Dataset } from './data';
import { Decimal } from './core';
import { download, esc, grouped, icon, table } from './html';
import {
  buildIntelligence,
  buildResearchPrompt,
  type IntelligenceReport,
} from './intelligence-engine';
import { intelligenceFigure } from './intelligence-figure';
import { directorySummary } from './method-directory';
import { getMethod } from './catalog';

type SaveWindow = (
  endIndex: number,
  method: string,
  fields?: Record<string, string>,
) => Promise<void>;

function displayPrice(raw: string) {
  const x = new Decimal(raw);
  if (!x.isZero() && (x.e < -4 || x.e > 12)) return x.toSignificantDigits(6).toString();
  return grouped(x.toFixed(Math.max(2, Math.min(6, x.decimalPlaces()))));
}
function dateline(date: string, zone: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(date));
}
function records(r: IntelligenceReport) {
  return r.findings
    .map(
      (f, i) => `<details class="finding" id="observation-${esc(f.id)}">
    <summary><span class="finding-no">${String(i + 1).padStart(2, '0')}</span><span class="finding-key">${esc(f.title)}</span><span class="finding-val">${esc(f.value)}</span><span class="open-cross" aria-hidden="true"></span></summary>
    <div class="finding-body"><div><p>${esc(f.summary)}</p><p class="convention">${esc(f.convention)}</p><div class="finding-actions"><a href="#/sourcebook/${encodeURIComponent(f.sourceId)}">Research source ${icon('upRight', 13)}</a><a href="#/sourcebook/${encodeURIComponent(f.methodId)}">Method notes ${icon('arrow', 13)}</a></div></div>
    <div>${table(
      ['Input or rule', 'Observed value'],
      f.audit.map((x) => [x.label, x.value]),
      f.title + ' audit',
    )}${f.methodInputs ? `<button type="button" class="text-btn slice-btn" data-save-finding="${esc(f.id)}">Save a ${esc(getMethod(f.methodId)?.name ?? 'method')} study through this bar ${icon('arrow', 14)}</button>` : ''}</div></div></details>`,
    )
    .join('');
}
function figureIdentity(r: IntelligenceReport) {
  return `<span><b>${esc(r.symbol)}</b> / ${esc(r.timeframe)} / ${esc(r.unit)}</span><span>${esc(r.source === 'synthetic' ? 'Synthetic OHLC' : r.source === 'market' ? 'Kraken snapshot' : 'Imported OHLC')}</span>`;
}
function mostUsed() {
  return `<nav class="bench-strip" aria-label="Open an instrument"><span class="mono">Open an instrument</span>${[
    ['rotation', 'Square of Nine'],
    ['three-point-chart', 'Three-point chart'],
    ['volume-range', 'Price & volume'],
    ['period-range-chart', 'Weekly & monthly ranges'],
  ]
    .map(
      ([id, name]) =>
        `<a data-method="${id}" href="#/workspace/${id}">${esc(name)} ${icon('upRight', 15)}</a>`,
    )
    .join('')}</nav>`;
}
function heading() {
  return `<div class="atlas-rubric"><span><i aria-hidden="true"></i> Price &amp; time research atlas</span><span>CYPHR Labs / Graticule</span></div>`;
}
export function mountIntelligence(
  root: HTMLElement,
  data: Dataset | undefined,
  initialIndex: number | undefined,
  saveWindow: SaveWindow,
  onCursor: (index: number) => void,
  notify: (s: string) => void,
) {
  if (!data?.bars.length) {
    root.innerHTML =
      heading() +
      `<header class="empty-intel"><h1>Gann<br>Intelligence</h1><div><p>This manual study has an anchor price. A tape reading needs timestamped open, high, low and close observations.</p><button class="primary-btn" data-action="import">Import OHLC ${icon('upload', 16)}</button></div></header>` +
      mostUsed() +
      directorySummary();
    return () => {};
  }
  const n = data.bars.length;
  let index = Math.min(n - 1, Math.max(0, initialIndex ?? n - 1));
  let report: IntelligenceReport | undefined;
  let requested = index;
  let worker: Worker | undefined;
  let workerBusy = false;
  let sentDataset = false;
  let raf = 0;
  let live = true;
  root.innerHTML =
    heading() +
    `<section class="front-spread" aria-labelledby="atlas-title"><div class="cover-type"><div><h1 id="atlas-title">Gann<br>Intelligence</h1><p class="front-deck">Read price, time and volume at a chosen bar. Trace each observation to its calculation and source.</p></div><div class="front-quote"><span class="field-label">Observed close</span><div><output id="atlas-close"></output><span id="atlas-unit"></span></div><span id="atlas-stamp"></span></div><div class="front-actions"><a class="atlas-primary" href="#/methods" data-screen="methods">Browse methods ${icon('arrow', 16)}</a><button class="atlas-secondary" data-action="import">Import data ${icon('upload', 14)}</button></div></div>
    <figure class="atlas-plate"><div class="blue-title" id="figure-dataset"></div><div id="atlas-drawing"></div>
    <figcaption class="chart-caption">OHLC stems show the span. Left ticks mark opens and right ticks mark closes.</figcaption><div class="bar-transport"><div class="bar-heading"><label for="asof-slider">Replay cursor</label><output id="asof-status" for="asof-slider"></output></div><div class="bar-rail"><button type="button" data-cursor-step="-1" aria-label="Previous observed bar">${icon('left', 14)}</button><input type="range" min="1" max="${n}" id="asof-slider" value="${index + 1}" aria-label="Last observed bar"><button type="button" data-cursor-step="1" aria-label="Next observed bar">${icon('right', 14)}</button></div></div></figure></section>` +
    mostUsed() +
    `<section class="replay-ledger" aria-labelledby="reading-ledger"><header class="folio-title"><div class="folio-side"><span class="field-label">As-of research</span><h2 id="reading-ledger">Observation ledger</h2></div><button type="button" class="file-action" data-dossier>Download research prompt ${icon('download', 15)}</button></header><div id="atlas-findings"></div><details class="tape-coordinates"><summary>Drawing convention and plotted OHLC</summary><p class="chart-key">The fan starts at the displayed low on the first plotted bar. Its 1×1 slope spans the displayed range over the plotted intervals. The halfway price uses every bar through the cursor. This construction is recalibrated when the observed range changes.</p><div id="atlas-table"></div></details></section>` +
    directorySummary();
  const get = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;
  const output = get<HTMLOutputElement>('atlas-close');
  const slider = get<HTMLInputElement>('asof-slider');
  const tableBox = get('atlas-table');
  const tableToggle = root.querySelector<HTMLDetailsElement>('.tape-coordinates')!;
  function dataTable() {
    tableBox.innerHTML = table(
      ['Bar', 'UTC timestamp', 'Open', 'High', 'Low', 'Close', 'Volume'],
      data!.bars
        .slice(Math.max(0, index - 63), index + 1)
        .map((b, i) => [
          String(Math.max(0, index - 63) + i + 1),
          b.timestamp,
          b.open,
          b.high,
          b.low,
          b.close,
          b.volume ?? 'Unavailable',
        ]),
      'Plotted observed bars',
    );
  }
  function draw(report: IntelligenceReport, figure: string) {
    const expanded = [...root.querySelectorAll<HTMLDetailsElement>('.finding[open]')].map(
      (x) => x.id,
    );
    output.value = displayPrice(report.close);
    get('atlas-unit').textContent = report.unit;
    get('atlas-stamp').textContent = dateline(report.asOf, report.timezone) + ' ' + report.timezone;
    get('figure-dataset').innerHTML = figureIdentity(report);
    get('atlas-drawing').innerHTML = figure;
    get('asof-status').textContent = 'Bar ' + (index + 1) + ' of ' + n;
    slider.value = String(index + 1);
    slider.setAttribute('aria-valuetext', 'Bar ' + (index + 1) + ' of ' + n + ', ' + report.asOf);
    slider.disabled = n < 2;
    root
      .querySelectorAll<HTMLButtonElement>('[data-cursor-step]')
      .forEach((b) => (b.disabled = b.dataset.cursorStep === '1' ? index === n - 1 : index === 0));
    get('atlas-findings').innerHTML = records(report);
    for (const id of expanded) {
      const el = root.querySelector<HTMLDetailsElement>('#' + CSS.escape(id));
      if (el) el.open = true;
    }
    if (tableToggle.open) dataTable();
  }
  function markPending(value: boolean) {
    get('atlas-findings').setAttribute('aria-busy', String(value));
    get('atlas-drawing').setAttribute('aria-busy', String(value));
    root
      .querySelectorAll<HTMLButtonElement>('[data-dossier],[data-save-finding]')
      .forEach((button) => (button.disabled = value));
    if (value) {
      get('asof-status').textContent = 'Reading bar ' + (requested + 1) + ' of ' + n;
      slider.value = String(requested + 1);
      slider.setAttribute('aria-valuetext', 'Computing bar ' + (requested + 1) + ' of ' + n);
    }
  }
  function finish(next: IntelligenceReport, figure: string) {
    index = next.endIndex;
    report = next;
    draw(next, figure);
    markPending(false);
  }
  function compute() {
    if (worker) {
      markPending(true);
      if (!workerBusy) {
        workerBusy = true;
        worker.postMessage(
          sentDataset ? { index: requested } : { index: requested, dataset: data },
        );
        sentDataset = true;
      }
    } else {
      finish(buildIntelligence(data!, requested), intelligenceFigure(data!, requested));
    }
  }
  function setCursor(value: number) {
    const next = Math.max(0, Math.min(n - 1, value));
    if (next === requested) return;
    requested = next;
    onCursor(requested);
    compute();
  }
  // A previous worker reply may repaint the slider before the next frame.
  // Only coalesce the work. Capture the input while it still belongs to this event.
  let pendingCursor: number | undefined;
  function onInput() {
    pendingCursor = Number(slider.value) - 1;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (live && pendingCursor !== undefined) setCursor(pendingCursor);
      pendingCursor = undefined;
    });
  }
  function onClick(e: Event) {
    const btn = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!btn) return;
    if (btn.dataset.cursorStep) {
      cancelAnimationFrame(raf);
      setCursor((pendingCursor ?? requested) + Number(btn.dataset.cursorStep));
      pendingCursor = undefined;
      return;
    }
    if (!report || workerBusy) return;
    if (btn.hasAttribute('data-dossier')) {
      download(
        'graticule-research-bar-' + (index + 1) + '.md',
        buildResearchPrompt(report),
        'text/markdown;charset=utf-8',
      );
      return;
    }
    const finding = report.findings.find((f) => f.id === btn.dataset.saveFinding);
    if (finding) {
      btn.disabled = true;
      void saveWindow(index, finding.methodId, finding.methodInputs).catch((e) => {
        btn.disabled = false;
        notify(e instanceof Error ? e.message : String(e));
      });
    }
  }
  if (n >= 2048 && typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./intelligence.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<IntelligenceReply>) => {
        if (!live) return;
        workerBusy = false;
        const response = event.data;
        if (response.index !== requested) {
          compute();
          return;
        }
        if ('error' in response) {
          get('asof-status').textContent = 'Reading unavailable';
          notify(response.error);
          return;
        }
        finish(response.report, response.figure);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        if (!live) return;
        worker?.terminate();
        worker = undefined;
        workerBusy = false;
        compute();
      };
    } catch {
      worker = undefined;
    }
  }
  compute();
  tableToggle.addEventListener('toggle', () => {
    if (tableToggle.open) dataTable();
  });
  root.addEventListener('click', onClick);
  slider.addEventListener('input', onInput);
  slider.addEventListener('change', onInput);
  return () => {
    live = false;
    worker?.terminate();
    cancelAnimationFrame(raf);
    root.removeEventListener('click', onClick);
  };
}
