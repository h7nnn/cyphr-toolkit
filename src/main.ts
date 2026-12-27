import { chartTape, chartLimit } from './chart-tape';
import { studyEvidence } from './study-evidence';
import { blindSchema,readBlindSetup,readMarketReview,reviewSchema,openBlind } from './blind-replay';
import { checkedSetup, previousRule, setupHash, setupSchema } from './live-setup';
import './style.css';
import './atlas.css';
import { atlasDataset } from './atlas-dataset';
import './method-directory.css';
import './seven.css';
import './studio.css';
import { Decimal, FieldError, positive } from './core';
import { getMethod, resolveLegacy } from './catalog';
import {
  parseOHLC,
  hashBars,
  syntheticDataset,
  validateDataset,
  type Dataset,
  type ImportReport,
} from './data';
import { captureLegacy, parseLegacyBackup, hasLegacyData, type LegacyImport } from './legacy';
import { esc, icon, mark, download, table } from './html';
import { readLocalFile } from './import-file';
import {
  saveStudy,
  read,
  list,
  commit,
  migrate,
  updatePref,
  newStudy,
  type Prefs,
  type Study,
  type Watch,
} from './store';
import { build, snapshot, values, type Snapshot } from './model';
import { cancelJob, catalogJob } from './jobs';
import { portable, reopen, saveCSV, savePNG, previewStudyCard, mountCover, plate } from './exports';
import {
  workspace,
  inspector,
  button,
  methodButton,
  refreshReading,
  refreshBoard,
  syncAtlasForm,
} from './workspace';
import {
  command,
  overview,
  palette,
  paletteResults,
  studyRows,
  updateInputs,
} from './desk';
import type { EvidenceRecord } from './evidence';
import type { MarketSheet } from './live-job';
import { markets, type Market } from './live-feed';
import { freezeMarketStudy } from './live-study';
let liveSelection: {sheet: MarketSheet; market: Market; minutes: number}|undefined;
type Screen =
  | 'live'
  | 'intelligence'
  | 'methods'
  | 'workspace'
  | 'overview'
  | 'evidence'
  | 'plate'
  | 'sourcebook'
  | 'retired'
  | 'meridian'
  | 'studio'
  | 'demo';
const screens: Screen[] = [
  'studio',
  'live',
  'intelligence',
  'methods',
  'workspace',
  'evidence',
  'sourcebook',
  'plate',
  'overview',
];
const names: Record<string, string> = {
  studio: 'Chart',
  meridian: 'Meridian',
  demo: 'Core Seven',
  live: 'Live',
  intelligence: 'Replay',
  methods: 'Methods',
  workspace: 'Workspace',
  evidence: 'Evidence',
  sourcebook: 'Sourcebook',
  plate: 'Exports',
  overview: 'Studies',
};
let studyRequest = 0;
let directoryGroup = '',
  directoryQuery = '',
  sourceRef = '';
let cursorIndex: number | undefined;
const app = document.querySelector<HTMLElement>('#app')!,
  modal = document.querySelector<HTMLDialogElement>('#overlay')!;
let study = newStudy(),
  data: Dataset | undefined,
  prefs: Prefs = { theme: 'dark' },
  studies: Study[] = [],
  watch: Watch[] = [],
  history: LegacyImport['history'] = [];
let screen: Screen = 'live',
  result: Snapshot,
  record: EvidenceRecord | undefined,
  previewEvidence: EvidenceRecord | undefined,
  report: ImportReport | undefined,
  dispose: (() => void) | undefined;
let ready = false,
  queuedPalette = false;
let viewSerial = 0,
  jobSerial = 0,
  saveSerial = 0,
  storageIssue = '',
  offlineState = location.protocol === 'file:' ? 'Standalone edition' : 'Local workspace',
  toastTimer = 0;
let trigger: HTMLElement | null = null,
  triggerSelector = '',
  currentDialog = '';
let stagedStudy: Awaited<ReturnType<typeof reopen>> | undefined;
let stagedLegacy: LegacyImport | undefined;
let importSerial = 0;
let csvDestination: 'workspace' | 'intelligence' | 'studio' = 'workspace';
const rawMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));
function toast(msg: string) {
  const el = document.getElementById('status')!;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 4200);
}
function storageError(e: unknown) {
  storageIssue = 'Local save unavailable';
  toast('Local save unavailable. Export JSON to keep this session. ' + rawMessage(e));
  const el = document.querySelector('#local-status');
  if (el) el.textContent = storageIssue;
}
function setTheme() {
  document.documentElement.dataset.theme = prefs.theme ?? 'dark';
}
function remember() {
  study.updated = Date.now();
  const i = studies.findIndex((s) => s.id === study.id);
  if (i >= 0) studies[i] = structuredClone(study);
  else studies.push(structuredClone(study));
  const n = ++saveSerial;
  void saveStudy(study)
    .then(() => {
      if (n === saveSerial) storageIssue = '';
    })
    .catch(storageError);
}
function nav() {
  return `<nav class="nav-main" id="main-navigation" aria-label="Main navigation">${screens.map((k) => `<a href="#/${k}" data-screen="${k}" ${(screen === k || ((screen === 'demo' || screen === 'meridian') && k === 'studio')) ? 'aria-current="page"' : ''}>${names[k]}</a>`).join('')}</nav>`;
}
function setMenu(open: boolean, restoreFocus = false) {
  const button = document.getElementById('nav-toggle');
  if (!button) return;
  button.setAttribute('aria-expanded', String(open));
  const mast = button.closest('header');
  if (mast) mast.dataset.menu = String(open);
  if (restoreFocus) button.focus();
}
document.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  if (event.target.closest('#nav-toggle')) {
    setMenu(document.getElementById('nav-toggle')?.getAttribute('aria-expanded') !== 'true');
  } else if (document.getElementById('nav-toggle')?.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
  }
});
document.addEventListener('focusin', event => {
  if (event.target instanceof Element && !event.target.closest('.masthead')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.getElementById('nav-toggle')?.getAttribute('aria-expanded') === 'true') {
    event.preventDefault(); setMenu(false,true);
  }
});
matchMedia('(max-width:850px)').addEventListener('change', () => setMenu(false));
function showDialog(id: string, title: string, body: string) {
  if (!modal.open) {
    trigger = document.activeElement as HTMLElement;
    triggerSelector = trigger?.id
      ? '#' + CSS.escape(trigger.id)
      : trigger?.dataset.action
        ? '[data-action="' + CSS.escape(trigger.dataset.action) + '"]'
        : trigger?.dataset.method
          ? '[data-method="' + CSS.escape(trigger.dataset.method) + '"]'
          : '';
  }
  currentDialog = id;
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-btn" data-action="close" aria-label="Close dialog">${icon('close')}</button></div><div class="dialog-body">${body}</div>`;
  modal.setAttribute('aria-labelledby', 'dialog-title');
  if (!modal.open) modal.showModal();
  (modal.querySelector('input:not([type=file]),select') as HTMLElement | null)?.focus();
}
function closeDialog() {
  if (modal.open) modal.close();
}
modal.addEventListener('close', () => {
  if(modal.open)return;
  currentDialog = '';
  stagedStudy = undefined;
  stagedLegacy = undefined;
  report = undefined;
  if(document.querySelector('dialog.lt-blind[open]'))return;
  if (trigger?.isConnected) trigger.focus();
  else if (triggerSelector)
    (document.querySelector(triggerSelector) as HTMLElement | null)?.focus();
});
modal.addEventListener('click', (e) => {
  if (e.target === modal) {
    const b = modal.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      closeDialog();
  }
});
function context() {
  return {
    bars: data?.bars,
    datasetId: data?.id,
    symbol: data?.symbol,
    zone: data?.timezone,
    timeframe: data?.timeframe,
    unit: data?.unit,
    source: data?.source,
  };
}
function cleanView() {
  dispose?.();
  dispose = undefined;
}
function shell() {
  return `<header class="masthead"><div class="mast-inner"><a href="#/studio" data-screen="studio" class="brand" aria-label="CYPHR Toolkit chart">${mark(32)}<span>CYPHR<span class="brand-sub">TOOLKIT</span></span></a><div class="mast-actions"><button class="search-btn" data-action="palette" aria-label="Search methods and commands">${icon('search', 16)}<span>Search</span><kbd>${navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'} K</kbd></button><button class="icon-btn settings" data-action="settings" aria-label="Workspace settings">${icon('settings', 18)}</button></div><button type="button" class="nav-toggle" id="nav-toggle" aria-expanded="false" aria-controls="main-navigation">Menu</button>${nav()}</div></header><main tabindex="-1" id="main" data-page="${screen}"></main><footer class="app-footer"><span><i class="online-dot"></i><span id="local-status">${esc(storageIssue || offlineState)}</span></span><span>CYPHR TOOLKIT / 4.1 · Decision support only.</span></footer>`;
}
async function render() {
  const turn = ++viewSerial;
  cleanView();
  app.innerHTML = shell();
  const main = document.getElementById('main')!;
  document.title =
    (screen === 'workspace'
      ? study.method === 'rotation'
        ? 'Square of Nine'
        : getMethod(study.method)?.name
      : (names[screen] ?? 'Archive')) + ' · CYPHR GRATICULE';
  if (screen === 'demo' || screen === 'studio' || screen === 'meridian') {
    const m = await import('./live-view');
    if (turn !== viewSerial) return;
    let local;
    if (screen === 'studio' && data?.source === 'local' && location.hash !== '#/studio/example') {
      try {
        local = chartTape(data,study.fields.q,study.fields.tick);
      } catch (error) {
        main.innerHTML = `<section class="chart-unavailable"><h1>${esc(data.symbol)}</h1>
        <p>${esc(rawMessage(error))} You can still use the full study in Replay.</p>
        <div class="actions">${button('import','Import another file','upload')}<a href="#/intelligence">Replay</a><a href="#/studio/example">BTC example</a></div></section>`;
        return;
      }
    }
    dispose=m.mountChart(main,toast,location.hash,screen === 'studio',local,screen === 'meridian');
  } else if (screen === 'live') {
    const m = await import('./live-view');
    if (turn === viewSerial) dispose = m.mountLive(main, (sheet,market,minutes,id,replay) => openMarketStudy(sheet,market,minutes,id,replay?'intelligence':'workspace'), toast, selection => {liveSelection=selection;});
  } else if (screen === 'intelligence') {
    const m = await import('./intelligence-view');
    if (turn !== viewSerial) return;
    dispose = m.mountIntelligence(
      main,
      data,
      cursorIndex,
      saveObservedWindow,
      (index) => {
        cursorIndex = index;
        window.history.replaceState({}, '', '#/intelligence/' + (index + 1));
      },
      toast,
    );
  } else if (screen === 'methods') {
    const m = await import('./method-directory');
    if (turn !== viewSerial) return;
    main.innerHTML = m.methodDirectory(directoryQuery, directoryGroup);
    m.bindMethodDirectory(main);
  } else if (screen === 'workspace') {
    main.innerHTML = workspace(study, result, data);
    syncAtlasForm();
  } else if (screen === 'overview') main.innerHTML = overview(study, studies, watch, history);
  else if (screen === 'plate') {
    main.innerHTML = plate(study, result, data, record);
    dispose = mountCover(main,study,result,data);
  }
  else if (screen === 'retired')
    main.innerHTML = `<div class="page-kicker">Archive / Compatibility</div><div class="page-head"><div><h1>Retired method</h1><p>This archival entry has been retired. The price and time instruments remain available.</p></div></div>${methodButton('rotation', 'Open Square of Nine', 'primary-btn', 'arrow')}`;
  else if (screen === 'sourcebook') {
    const m = await import('./sourcebook');
    if (turn === viewSerial) m.mountSourcebook(main, chooseMethod, sourceRef || undefined);
  } else if (screen === 'evidence') {
    main.innerHTML =
      '<div class="page-kicker">Evidence</div><p role="status">Preparing local replay…</p>';
    const m = await import('./evidence-view');
    if (turn !== viewSerial) return;
    dispose = m.mountEvidence(main, {
      dataset: data,
      initialRecord: previewEvidence ?? record,
      externalPreview: !!previewEvidence,
      studyRecord: record,
      marketSettings: study.marketRecord ? {q:study.fields.q,tick:study.fields.tick,expectedStepMinutes:String(study.marketRecord.minutes),anchorRule:study.marketRecord.rule==='Opening fallback'?'bar-close':study.fanSign===1?'confirmed-low':'confirmed-high'} : undefined,
      onNavigate: chooseMethod,
      onRecord: (v: EvidenceRecord) => {
        if (turn !== viewSerial || !studyEvidence(v, data)) return;
        record = v;
        previewEvidence = undefined;
        void commit([{ bucket: 'research', key: study.id, value: v }]).catch(storageError);
      },
    });
  }
}
function routeHash(s: Screen) {
  return '#/' + s + (s === 'workspace' ? '/' + encodeURIComponent(study.method) : '');
}
function goto(s: Screen, write = true) {
  studyRequest++;
  cancelJob();
  jobSerial++;
  closeDialog();
  screen = s;
  if (s !== 'evidence') previewEvidence = undefined;
  if (write && s === 'methods') {
    directoryQuery = '';
    directoryGroup = '';
  }
  if (write && s === 'sourcebook') sourceRef = '';
  if (write && location.hash !== routeHash(s)) window.history.pushState({}, '', routeHash(s));
  const focusAfterNavigation = ready;
  void render()
    .then(() => {
      if (focusAfterNavigation && screen === s && document.activeElement === document.body)
        document.getElementById('main')?.focus({ preventScroll: true });
    })
    .catch((e) => toast(rawMessage(e)));
  window.scrollTo(0, 0);
}
function chooseMethod(id: string, fields?: Record<string, string>, write = true) {
  if (id === 'home') {
    goto('overview', write);
    return;
  }
  if (id === 'instructions') {
    goto('sourcebook', write);
    return;
  }
  if (id === 'numerology') {
    if (write) window.history.pushState({},'', '#/numerology');
    goto('demo',false);
    return;
  }
  const dest = getMethod(id)?.id ?? resolveLegacy(id, 'panel');
  if (!dest || !getMethod(dest)) {
    toast('Unknown method.');
    return false;
  }
  if (write && !fields && screen === 'live' && document.querySelector('.lt-desk[data-metal="true"]')) {
    closeDialog();
    document.dispatchEvent(new CustomEvent('atlas-metal-view', { detail: 'method/' + dest }));
    return true;
  }
  if (study.marketWaiting?.[dest] && !fields) { toast(study.marketWaiting[dest]); return false; }
  const next = structuredClone(study);
  next.method = dest;
  if (
    data &&
    !next.forms[dest]?.inputSource &&
    ['period-range-chart', 'three-point-chart', 'prior-extreme-retests'].includes(dest)
  )
    updateInputs(next, { inputSource: 'Attached dataset' });
  if (fields) updateInputs(next, fields);
  if (dest !== study.method) next.figureTable = false;
  try {
    const s = snapshot(next, data);
    study = next;
    result = s;
    remember();
    goto('workspace', write);
    return true;
  } catch (e) {
    toast(rawMessage(e));
    return false;
  }
}
function followURL() {
  const [rawPath, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const parts = rawPath.split('/');
  const part = parts[0];
  let id = '';
  try {
    id = decodeURIComponent(parts[1] ?? '');
  } catch {}
  if (part === 'methods') {
    directoryGroup = id;
    directoryQuery = new URLSearchParams(query).get('q') ?? '';
  }
  if (part === 'sourcebook') sourceRef = id;
  if (part === 'intelligence' || !part)
    cursorIndex = /^[1-9]\d*$/.test(id) ? Number(id) - 1 : undefined;
  if (part === 'live' && screen === 'live' && !document.dispatchEvent(new Event('atlas-live-location', {cancelable:true}))) return;
  if (part === 'main') {
    const main = document.getElementById('main');
    if (main) { main.focus(); return; }
    window.history.replaceState({}, '', routeHash('live'));
    goto('live', false); return;
  }
  if (!part) { goto('studio',false); return; }
  if (part === 'meridian') { goto('meridian',false); return; }
  if (part === 'demo') { goto('demo',false); return; }
  if (part === 'retired') { goto('retired', false); return; }
  if (part === 'workspace' && id && id !== study.method) {
    if (chooseMethod(id, undefined, false) === false) {
      window.history.replaceState({}, '', routeHash('methods'));
      directoryQuery = ''; directoryGroup = '';
      goto('methods', false);
    }
    return;
  }
  if (screens.includes(part as Screen)) {
    goto(part as Screen, false);
    return;
  }
  if (part) {
    const m = resolveLegacy(part, 'panel') ?? getMethod(part)?.id;
    if (m) {
      chooseMethod(m, undefined, false);
      return;
    }
  }
  goto('live', false);
}
function restoreInput(focus?: string) {
  if (focus) {
    const el = document.getElementById(focus) as HTMLInputElement | null;
    if (el) {
      el.focus({ preventScroll: true });
      el.select?.();
    }
  }
}
function showError(err: unknown, scope: HTMLElement | Document = document) {
  const e = err as Error & { field?: string };
  const target = scope.querySelector('#field-error,.dialog-error');
  if (target)
    target.textContent =
      (e.field ? e.field + ' · ' : '') +
      rawMessage(err) +
      (scope === document ? ' Last valid result is shown.' : '');
  else toast(rawMessage(err));
  if (e.field) {
    const f = scope.querySelector<HTMLElement>(
      '[data-field="' + CSS.escape(e.field) + '"],[name="' + CSS.escape(e.field) + '"]',
    );
    f?.setAttribute('aria-invalid', 'true');
  }
}
async function apply(
  fields: Record<string, string>,
  generic = false,
  focus?: string,
  inline = false,
) {
  const next = structuredClone(study);
  updateInputs(next, fields);
  const ticket = ++jobSerial;
  try {
    const calc = generic ? await catalogJob(next.method, values(next), context()) : undefined;
    if (ticket !== jobSerial) return false;
    const s = snapshot(next, data, calc);
    study = next;
    result = s;
    remember();
    if (inline && screen === 'workspace') refreshReading(study, s, data);
    else await render();
    restoreInput(focus);
    return true;
  } catch (e) {
    if ((e as Error).name !== 'AbortError' && ticket === jobSerial) showError(e);
    return false;
  }
}
async function openStudy(id: string, destination: StudyScreen = 'workspace') {
  const ticket = ++studyRequest;
  const next = studies.find((x) => x.id === id);
  if (!next) return;
  const candidate = next.datasetId ? await read<Dataset>('datasets', next.datasetId) : undefined;
  if (next.datasetId && !candidate)
    throw Error('Study dataset is missing. Import its portable JSON to restore the bars.');
  const verified = candidate ? await validateDataset(candidate) : undefined;
  const nextResult = snapshot(next, verified);
  const evidence = studyEvidence(await read<EvidenceRecord>('research', next.id), verified);
  if (ticket !== studyRequest) return;
  study = structuredClone(next);
  cursorIndex = undefined;
  data = verified;
  result = nextResult;
  record = evidence;
  void updatePref('active', id).catch(storageError);
  goto(destination);
}
function preferences() {
  const options = ['dark', 'light', 'system', 'contrast'];
  showDialog(
    'settings',
    'Workspace settings',
    `<label class="stack-field">Workspace appearance<select id="pref-theme">${options.map((x) => `<option value="${x}" ${prefs.theme === x ? 'selected' : ''}>${x === 'contrast' ? 'High contrast' : x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></label><dl class="pairs"><dt>Storage</dt><dd>On this device · IndexedDB</dd><dt>Feed</dt><dd>Kraken spot for crypto and FX · Deriv OTC for gold</dd><dt>Build</dt><dd>${build}</dd></dl><div class="actions"><a class="btn" href="#/meridian" data-screen="meridian">Meridian instruments</a>${button('import', 'Import local file', 'upload')}${button('legacy-backup', 'Legacy backup', 'download')}${button('core-prompt', 'Meridian master prompt v8', 'download')}${button('master-prompt', 'Atlas research prompt v2', 'download')}</div><details><summary>Move records from Atelier</summary><p class="muted">Download the local exporter, review it, then run it on the original Atelier origin. Import the resulting redacted JSON here.</p><button class="btn" data-action="export-bridge">Download local exporter</button></details>`,
  );
}
function conventions() {
  showDialog(
    'conventions',
    'Study settings',
    `<form id="conventions-form"><label class="stack-field">Quote scale q<input name="q" value="${esc(study.fields.q)}" inputmode="decimal"></label><label class="stack-field">Root multiplier m<input name="m" value="${esc(study.fields.m)}" inputmode="decimal"></label><label class="stack-field">Tick size · ${esc(result.units)}<input name="tick" value="${esc(study.fields.tick)}" inputmode="decimal"></label><label class="stack-field">Display decimal places<input name="places" value="${esc(study.fields.places)}" inputmode="numeric"></label>${study.method === 'fan' ? `<label class="stack-field">Fan direction<select name="direction"><option value="1" ${study.fanSign === 1 ? 'selected' : ''}>Ascending</option><option value="-1" ${study.fanSign === -1 ? 'selected' : ''}>Descending</option></select></label><label class="stack-field">OHLC layer<select name="showOHLC"><option value="yes" ${study.showOHLC !== false ? 'selected' : ''}>Visible</option><option value="no" ${study.showOHLC === false ? 'selected' : ''}>Hidden</option></select></label>` : ''}<p class="muted">To express the same quote in different units, change the anchor price and q together.</p><label class="stack-field">Anchor price<input name="price" value="${esc(study.fields.price)}" inputmode="decimal"></label><p class="dialog-error" role="status"></p><button class="primary-btn">Apply settings ${icon('check', 16)}</button></form>`,
  );
}
function importDialog() {
  csvDestination = screen === 'intelligence' ? 'intelligence' : screen === 'studio' || screen==='demo' ? 'studio' : 'workspace';
  report = undefined;
  stagedStudy = undefined;
  stagedLegacy = undefined;
  showDialog(
    'import',
    'Import local data',
    `<form id="import-form"><label class="stack-field">Study, replay or gold setup JSON, legacy backup, or OHLC CSV<input type="file" id="import-file" accept=".csv,.json,text/csv,application/json" required></label>${csvDestination==='studio'?'<p>Chart uses the latest '+chartLimit+' closed bars with UTC opening times on a 1m, 5m, 15m, 1H, 4H or 1D grid. Studies keeps the full file on this device.</p>':''}<details ${csvDestination==='studio'?'open':''}><summary>CSV normalization settings</summary><label class="stack-field">Symbol<input name="symbol" placeholder="Manual instrument"></label><label class="stack-field">Timeframe<input name="timeframe" value="1m"></label><label class="stack-field">Quote unit<input name="unit" value="points"></label><label class="stack-field">IANA zone<input name="timezone" value="UTC"></label><label class="stack-field">Adjustment status<select name="adjustment"><option>unspecified</option><option>unadjusted</option><option>adjusted</option></select></label></details><p class="muted">UTF-8 files up to 32 MiB and 100,000 bars. CSV requires timestamp, open, high, low and close. Volume is optional.</p><p class="dialog-error" role="status"></p><button class="primary-btn">Preview import ${icon('arrow', 16)}</button></form>`,
  );
}
async function acceptImported(
  st: Study,
  d?: Dataset,
  ev?: EvidenceRecord,
  destination: StudyScreen | 'studio' = 'workspace',
  openingView?: number,
) {
  const rs = snapshot(st, d);
  ev = studyEvidence(ev,d);
  await commit([
    { bucket: 'studies', key: st.id, value: st },
    ...(d ? [{ bucket: 'datasets' as const, key: d.id, value: d }] : []),
    ...(ev ? [{ bucket: 'research' as const, key: st.id, value: ev }] : []),
  ]);
  if (openingView !== undefined && openingView !== viewSerial) return;
  study = st;
  data = d;
  cursorIndex = undefined;
  record = ev;
  result = rs;
  studies.push(structuredClone(st));
  void updatePref('active', st.id).catch(storageError);
  goto(destination);
}
type StudyScreen = 'workspace' | 'intelligence' | 'methods' | 'evidence' | 'plate';
async function openMarketStudy(sheet: MarketSheet, market: Market, minutes: number, id: string, destination: StudyScreen) {
  const next = freezeMarketStudy(sheet, market, minutes, id);
  const prior = studies.find(st => st.datasetId === next.datasetId && st.method === id &&
    JSON.stringify(st.marketRecord?.anchorOptions) === JSON.stringify(next.marketRecord?.anchorOptions) && st.marketRecord?.cutoff === next.marketRecord?.cutoff && st.marketRecord?.anchorStart === next.marketRecord?.anchorStart &&
    JSON.stringify(st.fields) === JSON.stringify(next.fields) && JSON.stringify(st.forms) === JSON.stringify(next.forms));
  if (prior) { await openStudy(prior.id, destination); return; }
  await acceptImported(next, sheet.data, undefined, destination, viewSerial);
}
async function saveObservedWindow(
  index: number,
  method: string,
  fields: Record<string, string> = {},
) {
  const original = data;
  if (!original || index < 0 || index >= original.bars.length)
    throw Error('Select an observed bar.');
  const turn = viewSerial;
  const bars = original.bars.slice(0, index + 1);
  const checksum = await hashBars(bars);
  const subset = await validateDataset({
    ...original,
    name: original.name + ' · through ' + bars.at(-1)!.timestamp,
    bars,
    checksum,
  });
  if (turn !== viewSerial || original !== data) return;
  if(original.source==='market' && study.marketRecord){
    const venue=markets.find(m=>m.symbol===original.symbol);
    if(!venue)throw Error('Unknown venue for this snapshot.');
    const minutes=study.marketRecord.minutes;
    const {analyzeMarket}=await import('./live-analysis');
    if(turn!==viewSerial||original!==data)return;
    const reading=analyzeMarket(subset,venue,minutes,undefined,study.marketRecord.anchorOptions??{legacy:true});
    const frozen=freezeMarketStudy({data:subset,report:reading,gaps:0},venue,minutes,method);
    if(Object.keys(fields).length)updateInputs(frozen,fields);
    await acceptImported(frozen,subset,undefined,'workspace',turn);
    return;
  }
  const next = newStudy(
    original.symbol + ' · ' + method + ' · bar ' + (index + 1),
    original.source,
  );
  next.method = method;
  next.datasetId = subset.id;
  next.fields.price = bars[0].open;
  updateInputs(next, fields);
  await acceptImported(next, subset);
  toast('Saved a study with ' + bars.length + ' observed bars.');
}
async function previewImport(form: HTMLFormElement) {
  const file = (document.getElementById('import-file') as HTMLInputElement).files?.[0];
  if (!file) return;
  const ticket = ++importSerial;
  const current = () =>
    ticket === importSerial && form.isConnected && modal.open && currentDialog === 'import';
  const input = await readLocalFile(file);
  if (!current()) return;
  if (input.kind === 'csv') {
    const opt = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const preview = await parseOHLC(input.text, { ...opt, name: file.name });
    if (!current()) return;
    report = preview;
    let chartOptions='';
    if(csvDestination==='studio' && report.dataset) {
      const d=report.dataset;
      try {
        const tape=chartTape(d,'1','0.01');
        const places=tape.bars.reduce((p,b)=>Math.max(p,...[b.low,b.high,b.open,b.close].map(x=>new Decimal(x).dp())),2);
        const suggested = new Decimal(10).pow(-places).toFixed();
        chartOptions=`<p>Chart will open ${esc(d.symbol)} · ${esc(d.timeframe)} using the latest ${Math.min(chartLimit,d.bars.length)} bars. Confirm the instrument settings. The suggested tick uses file precision and may differ from the exchange tick.</p>
        <label class="stack-field">Tick size<input id="chart-tick" value="${suggested}" inputmode="decimal"></label>
        <label class="stack-field">Quote scale q<input id="chart-unit" value="1" inputmode="decimal"></label><p class="dialog-error" role="status"></p>`;
      } catch(error) {
        chartOptions=`<p>${esc(rawMessage(error))} Saving will open Workspace instead.</p>`;
        csvDestination='workspace';
      }
    }
    showDialog(
      'import-report',
      'Normalization report',
      `<p>${report.validRows} valid rows from ${report.sourceRows} source rows.</p>${[...report.errors, ...report.warnings].map((m) => `<p>${esc(m)}</p>`).join('')}${report.dataset ? `<dl class="pairs"><dt>Zone</dt><dd>${esc(report.dataset.timezone)}</dd><dt>Unit</dt><dd>${esc(report.dataset.unit)}</dd><dt>SHA-256</dt><dd>${esc(report.dataset.checksum)}</dd></dl>${chartOptions}${button('confirm-csv', csvDestination==='studio'?'Save and open chart':'Save local dataset', 'check', 'primary-btn')}` : ''}`,
    );
    return;
  }
  const payload = input.payload;
  if (payload.schema === reviewSchema) {
    const replay=await readMarketReview(payload);
    if(!current())return;
    closeDialog();
    openBlind({data:replay.data,report:{options:{}}},replay.m,replay.minutes,replay.decision,replay.outcome,replay.target);
    return;
  }
  if (payload.schema === blindSchema) {
    const {decision,outcome}=readBlindSetup(payload);
    window.history.pushState({},'',setupHash(outcome.minutes,outcome.cutoff,outcome.pair,undefined,undefined,{legacy:outcome.engine===previousRule?true:undefined})+'&blind='+decision.cutoff);
    goto('live',false);return;
  }
  if (payload.schema === setupSchema) {
    const recipe = checkedSetup(payload);
    window.history.pushState({}, '', setupHash(recipe.minutes, recipe.cutoff,recipe.pair,undefined,undefined,{manual:recipe.manual,legacy:recipe.engine===previousRule?true:undefined}));
    goto('live', false);
    return;
  }
  if (payload.schema === 'cyphr.study/1') {
    const opened = await reopen(payload);
    if (!current()) return;
    stagedStudy = opened;
    showDialog(
      'study-report',
      'Verified study',
      `<p>${esc(opened.study.name)} · ${esc(opened.snapshot.name)} · ${esc(opened.snapshot.reading)}</p><p>The dataset checksum and reproduced rows agree with the exported record.</p>${button('confirm-study', 'Open imported copy', 'check', 'primary-btn')}`,
    );
    return;
  }
  if (payload.schema === 'cyphr.evidence/1') {
    const ev = await (await import('./evidence')).runFromRecord(payload);
    if (!current()) return;
    const studyId = study.id;
    if (studyEvidence(ev,data)) {
      await commit([{ bucket: 'research', key: studyId, value: ev }]);
      if (!current() || study.id !== studyId) return;
      record = ev; previewEvidence = undefined;
    } else previewEvidence = ev;
    goto('evidence');
    return;
  }
  if (payload.schema !== 'cyphr.atelier-backup') throw Error('Unrecognized JSON schema.');
  const legacy = parseLegacyBackup(payload);
  stagedLegacy = legacy;
  showDialog(
    'legacy-report',
    'Legacy import preview',
    `<p>${legacy.history.length} history records · ${legacy.watchlist.length} watchlist entries · ${legacy.counts.skipped} skipped.</p>${legacy.warnings.map((s) => `<p>${esc(s)}</p>`).join('')}${button('confirm-legacy', 'Import records', 'check', 'primary-btn')}`,
  );
}

function allFields(form: HTMLFormElement) {
  return Object.fromEntries(
    Array.from(new FormData(form), ([k, v]) => [k, String(v).trim()]),
  ) as Record<string, string>;
}
async function refreshLists() {
  [watch, history] = await Promise.all([
    list<Watch>('watchlist'),
    list<LegacyImport['history'][number]>('history'),
  ]);
}
async function onAction(act: string, el: HTMLElement) {
  switch (act) {
    case 'close':
      closeDialog();
      return;
    case 'palette':
      showDialog('palette', 'Search the desk', palette());
      return;
    case 'methods':
      goto('methods');
      return;
    case 'studies':
      showDialog(
        'studies',
        'Local studies',
        studyRows(study, studies) +
          `<div class="actions">${button('new', 'New study', 'plus')}${button('import', 'Import', 'upload')}</div>`,
      );
      return;
    case 'new':
      showDialog(
        'new',
        'New study',
        `<form id="new-form"><label class="stack-field">Study name<input name="name" value="Manual study" required></label><label class="stack-field">Data origin<select name="source"><option value="manual">Manual price</option><option value="synthetic">Synthetic minute bars</option></select></label><label class="stack-field">Anchor price · points<input name="price" inputmode="decimal" value="23450" required></label><p class="dialog-error" role="status"></p><button class="primary-btn">Open study ${icon('arrow', 16)}</button></form>`,
      );
      return;
    case 'settings':
      preferences();
      return;
    case 'conventions':
      conventions();
      return;
    case 'inspect':
      showDialog('inspect', 'Inspect calculation', inspector(study, result, data));
      return;
    case 'scale-lens':
      showDialog('scale-lens', 'Price scale comparison', inspector(study, result, data));
      return;
    case 'to-plate':
      goto('plate');
      return;
    case 'to-workspace':
      goto('workspace');
      return;
    case 'prev':
    case 'next': {
      const step = new Decimal(study.fields.angle).div('22.5');
      const n = act === 'next' ? step.floor().plus(1) : step.ceil().minus(1);
      await apply({ angle: n.times('22.5').toString() }, false, undefined, true);
      const b = document.querySelector<HTMLElement>('[data-action="' + act + '"]');
      b?.focus({ preventScroll: true });
      return;
    }
    case 'view-oblique':
    case 'view-plan':
    case 'view-table':
    case 'view-plot':
      study.figureTable = act === 'view-table';
      if (act === 'view-oblique' || act === 'view-plan')
        study.projection = act === 'view-plan' ? 'plan' : 'oblique';
      remember();
      refreshBoard(study, result, data);
      document
        .querySelector<HTMLElement>('[data-action="' + act + '"]')
        ?.focus({ preventScroll: true });
      return;
    case 'pan-left':
    case 'pan-right':
    case 'zoom-in':
    case 'zoom-out':
      if (act.startsWith('pan'))
        study.pan = Math.max(
          0,
          Math.min(data?.bars.length ?? 64, study.pan + (act === 'pan-left' ? -4 : 4)),
        );
      else study.zoom = Math.max(0.5, Math.min(4, study.zoom * (act === 'zoom-in' ? 1.25 : 0.8)));
      remember();
      refreshBoard(study, result, data);
      return;
    case 'export-bridge':
      download('atelier-bridge.js', (await import('./companions')).legacyExporter, 'text/javascript;charset=utf-8');
      return;
    case 'core-prompt':
      download('CYPHR-Master-Prompt-v8.md', (await import('./companions')).corePrompt, 'text/markdown;charset=utf-8');
      return;
    case 'master-prompt':
      download('CYPHR-Atlas-Master-Prompt-v2.md', (await import('./companions')).masterPrompt, 'text/markdown;charset=utf-8');
      return;
    case 'csv':
      saveCSV(study, result, data);
      return;
    case 'print':
      window.print();
      return;
    case 'json':
      download(
        'graticule-' + study.method + '.json',
        JSON.stringify(await portable(study, result, data, record), null, 2),
      );
      return;
    case 'card-preview':
      previewStudyCard(study,result,data);
      return;
    case 'png':
      el.setAttribute('aria-busy', 'true');
      try {
        await savePNG(study, result, data);
        toast('PNG exported · 3840 × 2160');
      } finally {
        el.removeAttribute('aria-busy');
      }
      return;
    case 'import':
      importDialog();
      return;
    case 'confirm-csv':
      if (report?.dataset) {
        const d = report.dataset,
          s = newStudy(d.name, 'local');
        s.datasetId = d.id;
        s.fields.price = d.bars[0].open;
        s.method = new Decimal(s.fields.price).gt(0) ? 'fan' : 'period-range-chart';
        if (s.method === 'period-range-chart') updateInputs(s, { inputSource: 'Attached dataset' });
        s.fields.bars = String(Math.min(24, d.bars.length - 1));
        if(csvDestination==='studio') {
          s.fields.tick=modal.querySelector<HTMLInputElement>('#chart-tick')!.value.trim();
          s.fields.q=modal.querySelector<HTMLInputElement>('#chart-unit')!.value.trim();
          chartTape(d,s.fields.q,s.fields.tick);
        }
        await acceptImported(s, d, undefined, csvDestination);
      }
      return;
    case 'confirm-study':
      if (stagedStudy && currentDialog === 'study-report') {
        const o = stagedStudy;
        await acceptImported(o.study, o.data, o.evidence);
        toast('Study reproduced in a new local copy.');
      }
      return;
    case 'confirm-legacy':
      if (stagedLegacy && currentDialog === 'legacy-report') {
        const v = stagedLegacy;
        await migrate(v);
        await refreshLists();
        goto('overview');
        toast('Legacy import complete.');
      }
      return;
    case 'legacy-backup': {
      const legacy = (await read('settings', 'legacy-backup')) ?? captureLegacy(localStorage);
      download('cyphr-atelier-redacted.json', JSON.stringify(legacy, null, 2));
      return;
    }
    case 'watch-add':
      showDialog(
        'watch',
        'Add instrument',
        `<form id="watch-form"><label class="stack-field">Symbol<input name="symbol" required maxlength="80"></label><label class="stack-field">Manual price<input name="price" required inputmode="decimal"></label><p class="dialog-error"></p><button class="primary-btn">Save instrument</button></form>`,
      );
      return;
  }
}
function selectBand(key: string) {
  const rows = result.details?.[key];
  if (!rows) return;
  study.terrainBand = key;
  remember();
  void render();
  showDialog(
    'band',
    key + ' constituents',
    table(['Construction', 'Formula family', 'Raw level · points'], rows, key + ' constituents'),
  );
  triggerSelector = '[data-band="' + CSS.escape(key) + '"]';
}
document.addEventListener('click', (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const band = target.closest<HTMLElement>('[data-band]');
  if (band?.dataset.band) {
    selectBand(band.dataset.band);
    return;
  }
  const el = target.closest<HTMLElement>('button,a');
  if (!el) {
    const svg = target.closest<SVGSVGElement>('svg[data-domain-start]');
    if (svg && screen === 'workspace' && study.method === 'fan') {
      const box = svg.getBoundingClientRect();
      const unit = ((e.clientX - box.left) / box.width) * 720;
      const a = Number(svg.dataset.plotLeft),
        b = Number(svg.dataset.plotRight);
      if (unit >= a && unit <= b) {
        const pin = Math.round(
          Number(svg.dataset.domainStart) +
            ((unit - a) / (b - a)) *
              (Number(svg.dataset.domainEnd) - Number(svg.dataset.domainStart)),
        );
        void apply({ bars: String(Math.max(0, pin)) });
      }
    }
    return;
  }
  if (el.closest('#evidence-root') || el.closest('[data-evidence]')) {
    if (!el.dataset.screen && !el.dataset.action && !el.dataset.method) return;
  }
  if (
    el instanceof HTMLAnchorElement &&
    (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0)
  )
    return;
  if (el.classList.contains('skip-link')) {
    e.preventDefault();
    document.getElementById('main')?.focus();
    return;
  }
  const go = async () => {
    if(screen==='live' && document.querySelector('.lt-desk[aria-busy="true"]') && (el.dataset.method || ['workspace','intelligence','methods','evidence','plate'].includes(el.dataset.screen??''))){
      e.preventDefault();
      const waitRoot=document.getElementById('main')!, interval=document.querySelector<HTMLSelectElement>('#lt-interval')?.value, market=document.querySelector<HTMLSelectElement>('#lt-market')?.value;
      const done=await new Promise<boolean>(resolve=>{
        const finish=(success:boolean)=>{clearTimeout(timer);waitRoot.removeEventListener('atlas-report-ready',ready);resolve(success);};
        const ready=()=>finish(true),timer=setTimeout(()=>finish(false),10000);
        waitRoot.addEventListener('atlas-report-ready',ready,{once:true});
      });
      if(!el.isConnected||interval!==document.querySelector<HTMLSelectElement>('#lt-interval')?.value||market!==document.querySelector<HTMLSelectElement>('#lt-market')?.value)return;
      if(!done){toast('The market calculation is still unavailable. Retry the feed.');return;}
    }
    if (el.dataset.screen) {
      e.preventDefault();
      const target = el.dataset.screen as Screen;
      if (target === 'live' && screen === 'live' && el instanceof HTMLAnchorElement && el.hash.includes('pair=')) {
        if (el.hash !== location.hash) window.history.pushState({},'',el.hash);
        followURL(); return;
      }
      if (screen === 'live' && document.querySelector('.lt-desk[data-metal="true"]') && ['workspace','intelligence','evidence','plate','methods'].includes(target)) {
        document.dispatchEvent(new CustomEvent('atlas-metal-view', { detail: target }));
        return;
      }
      if(screen==='live' && liveSelection && ['intelligence','methods','workspace','evidence','plate'].includes(target)) {
        const {sheet,market,minutes}=liveSelection;
        await openMarketStudy(sheet,market,minutes,'rotation',target as StudyScreen);
      } else goto(target);
      return;
    }
    if (el.dataset.method) {
      e.preventDefault();
      if(screen==='live' && liveSelection) {
        const {sheet,market,minutes}=liveSelection;
        await openMarketStudy(sheet,market,minutes,el.dataset.method,'workspace');
      } else chooseMethod(el.dataset.method);
      return;
    }
    if (el.dataset.action) {
      e.preventDefault();
      await onAction(el.dataset.action, el);
      return;
    }
    if (el.dataset.openStudy) {
      await openStudy(el.dataset.openStudy);
      return;
    }
    if (el.dataset.angle) {
      await apply({ angle: el.dataset.angle }, false, undefined, true);
      return;
    }
    if (el.hasAttribute('data-run-command')) {
      const q = (document.getElementById('palette-query') as HTMLInputElement).value;
      const c = command(q.trim());
      if (c) chooseMethod(c.id, c.fields);
      return;
    }
    if (el.dataset.example) {
      const q = document.getElementById('palette-query') as HTMLInputElement;
      q.value = el.dataset.example;
      q.dispatchEvent(new Event('input', { bubbles: true }));
      q.focus();
      return;
    }
    if (el.dataset.watchUse) {
      const w = watch.find((x) => x.id === el.dataset.watchUse);
      if (w) {
        const p = w.lastPrice ?? w.manualPrice;
        if (!p) throw Error('Enter a manual price for this instrument.');
        const s = newStudy(w.symbol, 'manual');
        s.method = 'golden';
        s.fields.price = p;
        await acceptImported(s);
      }
      return;
    }
    if (el.dataset.watchRemove) {
      await commit([{ bucket: 'watchlist', key: el.dataset.watchRemove, remove: true }]);
      await refreshLists();
      await render();
      return;
    }
    if (el.dataset.history) {
      const h = history.find((x) => x.id === el.dataset.history);
      if (h?.methodId && h.replayable) {
        const st = newStudy('Atelier · ' + h.alias, 'manual');
        st.method = h.methodId;
        updateInputs(st, h.values);
        await acceptImported(st);
      }
      return;
    }
  };
  void go().catch((err) => {
    if (modal.open) showError(err, modal);
    else toast(rawMessage(err));
  });
});
document.addEventListener('input', (e) => {
  const f = e.target as HTMLInputElement;
  if (f.id === 'palette-query')
    document.getElementById('palette-results')!.innerHTML = paletteResults(f.value);

});
document.addEventListener('change', (e) => {
  const f = e.target as HTMLInputElement;
  if (f.dataset.field && screen === 'workspace') {
    void apply(
      { [f.dataset.field]: f.value.trim().replaceAll(',', '').replace('−', '-').replace(/°$/, '') },
      false,
      undefined,
      true,
    );
  }
  if (f.id === 'pref-theme') {
    prefs.theme = f.value as Prefs['theme'];
    setTheme();
    void updatePref('theme', f.value).catch(storageError);
  }
  if (f.form?.id === 'method-form') syncAtlasForm();
  if (f.name === 'calendar' && f.form?.id === 'method-form') {
    const v = allFields(f.form);
    const next = structuredClone(study);
    updateInputs(next, v);
    const shape = { ...result, inputs: values(next) };
    document.getElementById('main')!.innerHTML = workspace(next, shape, data);
  }
});
document.addEventListener('submit', (e) => {
  const form = e.target as HTMLFormElement;
  const id = form.id;
  if (!['method-form', 'new-form', 'conventions-form', 'import-form', 'watch-form'].includes(id))
    return;
  e.preventDefault();
  const submit = async () => {
    const v = allFields(form);
    if (id === 'method-form') {
      await apply(v, true);
      return;
    }
    if (id === 'new-form') {
      positive(v.price, 'price');
      const s = newStudy(v.name, v.source === 'synthetic' ? 'synthetic' : 'manual');
      s.fields.price = v.price;
      const d = s.source === 'synthetic' ? await syntheticDataset(v.price) : undefined;
      s.datasetId = d?.id ?? null;
      await acceptImported(s, d);
      return;
    }
    if (id === 'conventions-form') {
      const st = structuredClone(study);
      Object.assign(st.fields, { q: v.q, m: v.m, tick: v.tick, places: v.places, price: v.price });
      if (v.direction) {
        st.fanSign = v.direction === '-1' ? -1 : 1;
        st.showOHLC = v.showOHLC !== 'no';
      }
      positive(v.q, 'q');
      positive(v.m, 'm');
      positive(v.tick, 'tick');
      if (!/^\d+$/.test(v.places) || Number(v.places) > 50)
        throw new FieldError('places', 'Choose 0 to 50 decimal places.');
      const s = snapshot(st, data);
      study = st;
      result = s;
      remember();
      closeDialog();
      await render();
      return;
    }
    if (id === 'import-form') {
      await previewImport(form);
      return;
    }
    const p = positive(v.price, 'price').toString();
    const sym = v.symbol.trim().toUpperCase();
    if (!sym) throw Error('Enter a symbol.');
    const w: Watch = {
      id: 'manual:' + sym,
      symbol: sym,
      manualPrice: p,
      lastPrice: null,
      updatedAt: Date.now(),
      feedStatus: 'manual',
    };
    await commit([{ bucket: 'watchlist', key: w.id, value: w }]);
    await refreshLists();
    closeDialog();
    await render();
  };
  void submit().catch((err) => showError(err, modal.open ? modal : document));
});
document.addEventListener('keydown', (e) => {
  if(document.querySelector('.sv-dialog[open],.export-dialog[open],dialog.lt-blind[open]'))return;
  const band = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-band]') : null;
  if (band?.dataset.band && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    selectBand(band.dataset.band);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (!ready) {
      queuedPalette = true;
      return;
    }
    showDialog('palette', 'Search the desk', palette());
    return;
  }
  const f = e.target as HTMLInputElement;
  if (e.key === 'Enter' && f.dataset?.field) {
    e.preventDefault();
    f.blur();
    return;
  }
  if (e.key === 'Enter' && f.id === 'palette-query') {
    e.preventDefault();
    const c = command(f.value.trim());
    if (c) chooseMethod(c.id, c.fields);
    else modal.querySelector<HTMLButtonElement>('#palette-results button')?.click();
    return;
  }
  if (e.key === 'ArrowDown' && f.id === 'palette-query') {
    e.preventDefault();
    modal.querySelector<HTMLButtonElement>('#palette-results button')?.focus();
  }
});
window.addEventListener('popstate', followURL);
async function boot() {
  try {
    if (hasLegacyData(localStorage) && !(await read('settings', 'legacy-backup')))
      await migrate(parseLegacyBackup(captureLegacy(localStorage)));
    prefs = (await read<Prefs>('settings', 'preferences')) ?? prefs;
    studies = await list<Study>('studies');
    await refreshLists();
  } catch (e) {
    storageError(e);
  }
  setTheme();
  const prior =
    studies.find((s) => s.id === prefs.active) ??
    studies.slice().sort((a, b) => b.updated - a.updated)[0];
  try {
    if (prior) {
      const input = prior.datasetId ? await read<Dataset>('datasets', prior.datasetId) : undefined;
      if (prior.datasetId && !input) throw Error('The saved dataset is missing.');
      const d = input ? await validateDataset(input) : undefined;
      result = snapshot(prior, d);
      study = structuredClone(prior);
      data = d;
      record = studyEvidence(await read<EvidenceRecord>('research', prior.id), d);
    } else {
      data = await atlasDataset();
      study.datasetId = data.id;
      result = snapshot(study, data);
      studies.push(structuredClone(study));
      try {
        await saveStudy(study, data);
        await updatePref('active', study.id);
      } catch (e) {
        storageError(e);
      }
    }
  } catch (e) {
    toast('Saved study could not reopen. ' + rawMessage(e));
    study = newStudy('Recovery study', 'manual');
    data = undefined;
    result = snapshot(study);
  }
  if (!location.hash && location.pathname.endsWith('/CYPHR-Preview.html'))
    window.history.replaceState({}, '', '#/demo');
  followURL();
  ready = true;
  if (queuedPalette) showDialog('palette', 'Search the desk', palette());
  if (import.meta.env.PROD && location.protocol !== 'file:' && 'serviceWorker' in navigator) {
    try {
      const sw = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      await navigator.serviceWorker.ready;
      const status = () => {
        offlineState = sw.waiting ? 'Update ready · close and reopen the app' : 'Available offline';
        const label = document.getElementById('local-status');
        if (label && !storageIssue) label.textContent = offlineState;
      };
      status();
      sw.addEventListener('updatefound', () => {
        const next = sw.installing;
        next?.addEventListener('statechange', status);
      });
      void sw.update().catch(() => {});
    } catch {
      offlineState = 'Local session';
    }
  }
}
void boot().catch((e) => {
  app.innerHTML = `<main><h1>Workspace could not open</h1><p>${esc(rawMessage(e))}</p><button class="btn" id="reload-workspace">Reload</button></main>`;
  app.querySelector('#reload-workspace')?.addEventListener('click', () => location.reload());
});
