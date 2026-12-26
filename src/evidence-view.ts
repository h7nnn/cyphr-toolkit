import { csv, download, esc, grouped, icon } from './html';
import { readLocalFile } from './import-file';
import { Decimal } from './core';
import { changedWindows, pairedVersion, usesLegacyPivotEligibility } from './evidence';
import type {
  EvidenceDatasetInput,
  EvidenceRecord,
  EventRow,
  Observation,
  ReplaySettings,
} from './evidence';
import type { EvidenceJob } from './evidence.worker';
import './evidence.css';

export interface EvidenceOptions {
  dataset?: EvidenceDatasetInput;
  initialRecord?: EvidenceRecord;
  externalPreview?: boolean;
  studyRecord?: EvidenceRecord;
  marketSettings?: ReplaySettings;
  onRecord?: (record: EvidenceRecord) => void;
  onNavigate?: (id: string) => void;
}
type Mode = 'reversed' | 'tie' | 'local' | 'imported';
const pageSize = 24;
const countFormat = (n: number) => Number(n).toLocaleString('en-US');
const quantity = (n: number, unit: string) => countFormat(n) + ' ' + unit + (n === 1 ? '' : 's');
const pp = (value: number | null, unit = false) => {
  if (value === null) return 'N/A';
  const rounded = Number(value.toFixed(1));
  return (
    (rounded < 0 ? '−' : rounded > 0 ? '+' : '') +
    Math.abs(rounded).toFixed(1) +
    (unit ? ' pp' : '')
  );
};
const band = (a: [number, number] | null) =>
  a ? pp(a[0]) + ' to ' + pp(a[1]) + ' pp' : 'Insufficient data';
const date = (s: string) => (s ? s.slice(0, 10) + ' ' + s.slice(11, 16) + ' UTC' : 'N/A');
const id = (n: number) => String(n).padStart(2, '0');
const compact = (v: string | null) =>
  v === null ? 'N/A' : grouped(new Decimal(v).toSignificantDigits(8).toString());
const badge = (v: string) => '<span class="ev-badge">' + esc(v) + '</span>';
const meta = (label: string, value: unknown) =>
  '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>';
const btn = (key: string, label: string, ico = '') =>
  '<button type="button" class="ev-button" data-ev="' +
  key +
  '">' +
  (ico ? icon(ico, 14) : '') +
  esc(label) +
  '</button>';
const outcome = (obs: Observation | null) =>
  !obs
    ? 'Unavailable'
    : obs.firstTouch === null
      ? obs.gapBars.length
        ? 'Gap only'
        : 'No touch'
      : 'Bar ' + obs.firstTouch;
function tabular(caption: string, columns: string[], rows: (string | number)[][]) {
  return (
    '<div class="ev-scroll" role="region" aria-label="' +
    esc(caption) +
    '" tabindex="0"><table><caption class="ev-sr">' +
    esc(caption) +
    '</caption><thead><tr>' +
    columns.map((c) => '<th scope="col">' + esc(c) + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows
      .map(
        (r) =>
          '<tr>' +
          r
            .map((v, i) => (i ? '<td>' + esc(v) + '</td>' : '<th scope="row">' + esc(v) + '</th>'))
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div>'
  );
}
function tallies(rec: EvidenceRecord) {
  const r = rec.result,
    denom = countFormat(r.eligible);
  const rate = (n: number) =>
    r.eligible
      ? ((n / r.eligible) * 100).toFixed(1) + (r.eligible === 1 ? '% of one window' : '% of eligible windows')
      : 'No eligible windows';
  return (
    '<div class="ev-tallies">' +
    [
      ['method', 'Construction', r.methodTouches],
      ['twin', 'Matched baseline', r.twinTouches],
    ]
      .map(
        ([key, name, n]) =>
          '<div class="ev-tally ev-' +
          key +
          '"><span class="ev-key"><i aria-hidden="true"></i>' +
          name +
          '</span><strong>' +
          countFormat(Number(n)) +
          ' <small>/ ' +
          denom +
          '</small></strong><span>' +
          rate(Number(n)) +
          '</span></div>',
      )
      .join('') +
    '</div>'
  );
}
function matrix(rec: EvidenceRecord, selected: number, page: number) {
  const r = rec.result,
    first = page * pageSize,
    visible = r.events.slice(first, first + pageSize),
    last = first + visible.length;
  const pagination =
    r.events.length > pageSize
      ? '<div class="ev-pager"><button type="button" data-ev="prev" aria-label="Previous group of windows" ' +
        (first ? '' : 'disabled') +
        '>' +
        icon('left', 15) +
        '</button><span>' +
        countFormat(first + 1) +
        '–' +
        countFormat(last) +
        ' of ' +
        countFormat(r.events.length) +
        '</span><button type="button" data-ev="next" aria-label="Next group of windows" ' +
        (last >= r.events.length ? 'disabled' : '') +
        '>' +
        icon('right', 15) +
        '</button></div>'
      : '';
  const mark = (obs: Observation | null, cls: string) => {
    const state = !obs
      ? 'excluded'
      : obs.firstTouch !== null
        ? 'hit'
        : obs.gapBars.length
          ? 'gap'
          : 'miss';
    return '<span class="ev-node ' + cls + ' ' + state + '" aria-hidden="true"></span>';
  };
  const cells = visible
    .map((e, i) => {
      const label = e.exclusion
        ? 'Excluded, ' + e.exclusion
        : 'Construction ' + outcome(e.method) + ', Matched baseline ' + outcome(e.twin);
      return (
        '<button type="button" data-window="' +
        esc(e.id) +
        '" aria-label="Window ' +
        esc(e.id) +
        '. ' +
        esc(label) +
        '" aria-pressed="' +
        (selected === e.id) +
        '" tabindex="' +
        (selected === e.id || (!selected && !i) ? 0 : -1) +
        '">' +
        mark(e.method, 'ev-construction') +
        mark(e.twin, 'ev-comparator') +
        '<span class="ev-number">' +
        esc(id(e.id)) +
        '</span></button>'
      );
    })
    .join('');
  return (
    '<section class="ev-paper" aria-label="Paired replay observations"><div class="ev-paper-head"><span class="ev-kicker">Paired observations</span>' +
    badge(rec.dataset.synthetic ? 'Synthetic' : 'Local OHLC') +
    '</div><h2>' +
    (rec.dataset.kind === 'walk-forward' ? 'Walk-forward' : rec.dataset.kind === 'tie' ? 'Tied replay' : 'Matched replay') +
    '</h2>' +
    tallies(rec) +
    '<div class="ev-matrix-title"><h3>Window map</h3>' +
    pagination +
    '</div>' +
    (visible.length
      ? '<div class="ev-map"><div class="ev-map-labels" aria-hidden="true"><span>Construction</span><span>Matched baseline</span><span>Window</span></div><div class="ev-map-scroll"><div class="ev-matrix" role="group" aria-label="Paired windows. Use left and right arrow keys to inspect." style="--ev-n:' +
        visible.length +
        '">' +
        cells +
        '</div></div></div>'
      : '<p>No complete forward windows are available for these settings.</p>') +
    '<p class="ev-legend"><span><i class="ev-legend-dot"></i>Touch</span><span><i class="ev-legend-miss"></i>No touch</span><span><i class="ev-legend-gap"></i>Gap only</span></p></section>'
  );
}
function difference(rec: EvidenceRecord) {
  const r = rec.result,
    m = rec.manifest;
  return (
    '<aside class="ev-reading"><span class="ev-kicker">Paired rate difference</span><p class="ev-value">' +
    pp(r.differencePP) +
    ' <small>pp</small></p><p class="ev-reading-denom">Construction minus the fixed matched baseline across ' +
    quantity(r.eligible, 'eligible window') +
    '.</p><div class="ev-verdict"><b>' +
    esc(r.status) +
    '</b><p>' +
    esc(r.statusReason) +
    '</p>' +
    '</div><dl class="ev-dl">' +
    meta('Fixed pair 95% interval', band(r.interval95)) +
    (rec.dataset.synthetic
      ? ''
      : meta('Verdict comparison', m.comparator.ensembleSeeds.length + '-seed ensemble') +
        meta('Ensemble 95% interval', band(r.ensembleInterval95))) +
    meta('Observation horizon', quantity(m.settings.horizon, 'bar')) +
    meta('Tolerance', '±' + m.settings.tolerancePct + '% per level') +
    meta('Fixed comparator seed', m.comparator.fixedSeed) +
    '</dl></aside>'
  );
}
function windowDetail(rec: EvidenceRecord, e: EventRow | undefined) {
  if (!e) return '';
  const w = rec.windows.find((w) => w.id === e.id)!;
  const d = rec.dataset,
    bars = d.bars.slice(
      w.firstIndex,
      Math.min(w.lastIndex, rec.manifest.folds[w.fold - 1].test[1]) + 1,
    );
  const resultAt = (obs: Observation | null, bar: number) => {
    if (!obs) return 'Unavailable';
    if (obs.touchBars.includes(bar)) return 'Touch';
    return obs.gapBars.includes(bar) ? 'Gap' : 'No touch';
  };
  const rows = bars.map((b, i) => [
    i + 1,
    date(b.timestamp),
    grouped(b.open ?? 'N/A'),
    grouped(b.high ?? 'N/A'),
    grouped(b.low ?? 'N/A'),
    grouped(b.close ?? 'N/A'),
    resultAt(e.method, i + 1),
    resultAt(e.twin, i + 1),
  ]);
  return (
    '<section class="ev-window"><div class="ev-window-title"><div><span class="ev-kicker">Event ledger</span><h2>Window ' +
    esc(id(e.id)) +
    '</h2></div><span class="ev-window-date">' +
    esc(date(e.timestamp)) +
    '</span></div>' +
    '<dl class="ev-window-fields">' +
    meta('Anchor', grouped(e.anchor ?? 'N/A') + ' ' + d.unit) +
    meta('Construction', grouped(e.methodLevel ?? 'N/A') + ' · ' + outcome(e.method)) +
    meta('Matched baseline', grouped(e.twinLevel ?? 'N/A') + ' · ' + outcome(e.twin)) +
    meta('Fold', 'F' + id(e.fold)) +
    '</dl>' +
    (e.exclusion ? '<p>' + esc(e.exclusion) + '</p>' : '') +
    (e.unresolvedOrder
      ? '<p class="ev-note">Both first touched in the same bar. Intrabar order is unresolved.</p>'
      : '') +
    '<details class="ev-details" data-detail="bars"><summary>Inspect OHLC and level coordinates</summary><div class="ev-detail-body">' +
    tabular(
      'OHLC for window ' + e.id,
      ['Bar', 'Timestamp', 'Open', 'High', 'Low', 'Close', 'Construction', 'Twin'],
      rows,
    ) +
    '<dl class="ev-facts ev-coordinates">' +
    meta('Anchor time', date(d.bars[w.anchorIndex]?.timestamp)) +
    meta('Known through', date(d.bars[w.knownIndex]?.timestamp)) +
    meta(
      'Admissible twin ticks',
      e.bandLow === null ? 'N/A' : grouped(e.bandLow) + ' – ' + grouped(e.bandHigh),
    ) +
    meta('Before tick rounding · up to 50 digits', e.methodRaw ?? 'N/A') +
    meta('Closest to construction', compact(e.method?.minDistance ?? null) + ' ' + d.unit) +
    meta('Closest to twin', compact(e.twin?.minDistance ?? null) + ' ' + d.unit) +
    '</dl></div></details></section>'
  );
}
function protocol(rec: EvidenceRecord) {
  const m = rec.manifest,
    r = rec.result,
    s = m.settings,
    d = rec.dataset,
    a = m.uncertainty.adequacy;
  const span = (range: [number, number] | null) =>
    range
      ? date(d.bars[range[0]]?.timestamp) + ' – ' + date(d.bars[range[1]]?.timestamp)
      : 'Synthetic fixture';
  const seeds = r.ensemble.map((j) => [
    j.seed,
    j.touches + ' / ' + r.eligible,
    pp(j.differencePP, true),
  ]);
  const folds = m.folds.map((f, i) => [
    f.id,
    span(f.train),
    span(f.validation),
    span(f.test),
    r.foldResults[i].eligible,
    r.foldResults[i].excluded,
    r.foldResults[i].methodTouches,
    r.foldResults[i].twinTouches,
  ]);
  const resultDetail =
    '<dl class="ev-facts">' +
    meta('Ensemble difference', pp(r.ensembleDifferencePP, true)) +
    meta('Ensemble 95% interval', band(r.ensembleInterval95)) +
    meta('Adjusted p', r.holmAdjustedP === null ? 'N/A' : r.holmAdjustedP.toPrecision(4)) +
    meta('Eligible windows', r.eligible) +
    meta('Discordant fixed pairs', r.discordant) +
    meta('Estimated effective windows', r.effectiveN.toFixed(1)) +
    meta('Estimated time blocks', r.estimatedBlocks.toFixed(1)) +
    meta('Excluded windows', r.excluded) +
    meta('Gap crossings, both arms', r.gaps) +
    meta(
      'Mean first-touch bar, construction',
      r.methodMeanLatency === null
        ? 'N/A'
        : r.methodMeanLatency.toFixed(2) + ' over ' + quantity(r.methodTouches, 'touched window'),
    ) +
    meta(
      'Mean first-touch bar, twin',
      r.twinMeanLatency === null
        ? 'N/A'
        : r.twinMeanLatency.toFixed(2) + ' over ' + quantity(r.twinTouches, 'touched window'),
    ) +
    meta(
      'Mean distance, construction',
      compact(r.methodMeanDistance) + ' ' + d.unit + ' over ' + quantity(r.eligible, 'window'),
    ) +
    meta(
      'Mean distance, twin',
      compact(r.twinMeanDistance) + ' ' + d.unit + ' over ' + quantity(r.eligible, 'window'),
    ) +
    '</dl>';
  const candidates =
    '<p>For each anchor, draw one upper level from the ticks between +45° and +135°. The construction and twin share the anchor, tick grid, forward bars, horizon and percentage tolerance. The fixed seed is ' +
    esc(s.seed) +
    '. Each ensemble seed is evaluated on the same windows.</p>';
  return (
    '<section class="ev-protocol"><h2>Experiment record</h2><details class="ev-details" data-detail="protocol"><summary>Question and scoring rule</summary><div class="ev-detail-body"><p>' +
    esc(m.question) +
    '</p><p>' +
    esc(m.outcome) +
    '</p>' +
    candidates +
    '<dl class="ev-facts">' +
    meta('Experiment', m.version) +
    meta('Resampling', m.uncertainty.version) +
    meta('Tick rule', m.version === pairedVersion
      ? 'Half-even on the working price. Comparator bounds round inward.'
      : 'Half-even after the 50-digit trace.') +
    meta('Method', m.method + ' · ' + m.methodVersion) +
    meta('Anchor rule', s.anchorRule) +
    meta('Quote scale / multiplier', s.q + ' / ' + m.quoteMultiplier) +
    meta('Tick', s.tick + ' ' + d.unit) +
    meta('Calendar', m.calendar) +
    meta('Adjustment', d.adjustment) +
    meta('Data identity', d.id) +
    meta('OHLC SHA-256', d.checksum) +
    '</dl></div></details>' +
    '<details class="ev-details" data-detail="folds"><summary>Forward folds and eligibility</summary><div class="ev-detail-body"><p>' +
    esc(m.eligibility) +
    ' ' +
    esc(m.fit) +
    '</p><p>Boundary purge ' +
    quantity(m.purgeBars, 'bar') +
    '. Embargo ' +
    quantity(m.embargoBars, 'bar') +
    '.</p>' +
    tabular(
      'Chronological folds',
      [
        'Fold',
        'Train, UTC',
        'Validation, UTC',
        'Forward, UTC',
        'Eligible',
        'Excluded',
        'Method hits',
        'Twin hits',
      ],
      folds,
    ) +
    '</div></details>' +
    '<details class="ev-details" data-detail="uncertainty"><summary>Uncertainty and seed ensemble</summary><div class="ev-detail-body">' +
    resultDetail +
    '<p>' +
    esc(m.uncertainty.blockRule) +
    ' Mean block length ' +
    esc(r.expectedBlockLength) +
    ', ' +
    esc(m.uncertainty.replicates) +
    ' paired draws. Bootstrap seed ' +
    esc(m.uncertainty.seed) +
    '.</p>' +
    (m.version === pairedVersion
      ? '<p>Each interval needs variation in paired differences within a fold. With no ensemble variation, a p-value is unavailable.</p>'
      : '<p>Earlier resampling rule. A constant result can produce a zero-width interval and an unreliable p-value.</p>') +
    '<p>For local data, assess at least ' +
    esc(a.minimumWindows) +
    ' eligible windows, ' +
    esc(a.minimumBlocks) +
    ' time blocks, ' +
    esc(a.minimumFolds) +
    ' forward folds and ' +
    esc(a.minimumDiscordant) +
    ' discordant window pairs. The registered family contains one +90° construction. Holm correction applies to that family.</p>' +
    tabular('Comparator ensemble', ['Seed', 'Touched / eligible', 'Paired difference'], seeds) +
    '</div></details>' +
    '<details class="ev-details" data-detail="manifest"><summary>Frozen manifest and checksums</summary><div class="ev-detail-body"><p>Manifest and window SHA-256 <code>' +
    esc(rec.manifestChecksum) +
    '</code></p><pre>' +
    esc(JSON.stringify(m, null, 2)) +
    '</pre></div></details></section>'
  );
}
function localForm(o: EvidenceOptions, settings: ReplaySettings = {}) {
  const available = !!o.dataset;
  return (
    '<form data-ev-form class="ev-form"><div><span class="ev-kicker">Walk-forward replay</span><h2>' +
    esc(o.dataset?.name || o.dataset?.symbol || 'Active dataset') +
    '</h2></div>' +
    (available
      ? '<p>' +
        countFormat(o.dataset!.bars.length) +
        ' bars · ' +
        esc(o.dataset!.timeframe || 'Observed bars') +
        ' · ' +
        esc(o.dataset!.timezone || 'UTC') +
        '</p>'
      : '<p>Import timed OHLC from Overview to run a local experiment.</p>') +
    '<div class="ev-fields"><label>Anchor rule<select name="anchorRule">' +
    [
      ['bar-close', 'Bar close'],
      ['confirmed-high', 'Confirmed high close'],
      ['confirmed-low', 'Confirmed low close'],
    ]
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          (settings.anchorRule === v ? 'selected' : '') +
          '>' +
          t +
          '</option>',
      )
      .join('') +
    '</select></label>' +
    '<label>Forward bars<input name="horizon" type="number" min="1" max="365" step="1" required value="' +
    esc(settings.horizon ?? 4) +
    '"></label><label>Tolerance, %<input name="tolerancePct" type="number" min="0" step="any" required value="' +
    esc(settings.tolerancePct ?? '0.05') +
    '"></label>' +
    '<label>Fixed seed<input name="seed" type="number" min="0" max="4294967295" step="1" required value="' +
    esc(settings.seed ?? 1729) +
    '"></label><label>Quote scale<input name="q" type="number" min="0" step="any" required value="' +
    esc(settings.q ?? '1') +
    '"></label><label>Tick, ' +
    esc(o.dataset?.unit ?? 'points') +
    '<input name="tick" type="number" min="0" step="any" required value="' +
    esc(settings.tick ?? '0.01') +
    '"></label>' +
    '<label>Expected spacing, minutes<input name="expectedStepMinutes" type="number" min="0" step="any" value="' +
    esc(settings.expectedStepMinutes ?? '') +
    '" placeholder="Observed bars"></label></div><button type="submit" class="ev-button ev-primary" ' +
    (!available ? 'disabled' : '') +
    '>Run walk-forward ' +
    icon('arrow', 15) +
    '</button></form>'
  );
}
function ledgerCSV(record: EvidenceRecord): string {
  const s = record.manifest.settings;
  return csv([
    [
      'Decision support only.',
      'Dataset origin',
      record.dataset.synthetic ? 'Synthetic' : 'Local OHLC',
      'Dataset SHA-256',
      record.dataset.checksum,
    ],
    [
      'Experiment SHA-256',
      record.manifestChecksum,
      'Horizon, bars',
      s.horizon,
      'Tolerance, %',
      s.tolerancePct,
      'Seed',
      s.seed,
    ],
    [
      'Window',
      'Fold',
      'Anchor time, UTC',
      'Anchor',
      'Method level',
      'Matched baseline level',
      'Method first touch, bar',
      'Twin first touch, bar',
      'Method gap bars',
      'Twin gap bars',
      'Intrabar order',
      'Exclusion',
    ],
    ...record.result.events.map((e) => [
      e.id,
      e.fold,
      e.timestamp,
      e.anchor,
      e.methodLevel,
      e.twinLevel,
      outcome(e.method),
      outcome(e.twin),
      e.method?.gapBars.join(' ') || '',
      e.twin?.gapBars.join(' ') || '',
      e.unresolvedOrder ? 'Unresolved' : '',
      e.exclusion || '',
    ]),
  ]);
}
type Comparison = { saved: EvidenceRecord; current: EvidenceRecord; changes: number[] };

function comparisonBar(record: EvidenceRecord, comparison: Comparison | undefined, pending: boolean, selected: number) {
  const start = '<section class="ev-comparison" aria-label="Compare scoring rules">';
  if (!comparison) {
    if (record.manifest.version === pairedVersion) return '';
    const pivot = usesLegacyPivotEligibility(record.manifest)
      ? ' The earlier pivot rule also allowed incomplete bars or gaps before confirmation.'
      : '';
    return start + '<div><b>Earlier tick rule</b><p>The saved run rounded prices before selecting ticks.' +
      pivot + ' Compare ticks and uncertainty on the same observations. The saved run stays intact.</p></div>' +
      '<button class="ev-button" data-ev="compare" type="button" aria-disabled="' + pending + '">' +
      (pending ? 'Comparing…' : 'Compare rules') + '</button></section>';
  }
  const { saved, current, changes } = comparison;
  const count = changes.length;
  const summary = count === 0 ? 'No windows changed' : quantity(count, 'window') + ' changed';
  const row = (r: EvidenceRecord, label: string, key: string) =>
    '<button type="button" class="ev-version" data-ev="' + key + '" aria-pressed="' +
    (r === record) + '"><b>' + label + '</b><span>Construction <strong>' +
    r.result.methodTouches + ' / ' + r.result.eligible + '</strong></span><span>Baseline <strong>' +
    r.result.twinTouches + ' / ' + r.result.eligible + '</strong></span></button>';
  const jump = count && (count > 1 || selected !== changes[0])
    ? btn('change', count > 1 ? 'Next change' : 'Show change', 'arrow') : '';
  const uncertainty = current.result.ensembleInterval95 === null && saved.result.ensembleInterval95 !== null
    ? 'Current rules withhold the ensemble interval and p-value without within-fold variation.' : '';
  return start + '<div><b>' + summary + '</b><p>Select a rule to inspect or export its ledger.</p>' +
    (uncertainty ? '<p>' + uncertainty + '</p>' : '') + '</div>' +
    '<div class="ev-versions" role="group" aria-label="Displayed rule">' +
    row(saved, 'Saved 1.0', 'saved-rule') + row(current, 'Current 1.1', 'current-rule') +
    '</div>' + jump + '</section>';
}

export function mountEvidence(root: HTMLElement, options: EvidenceOptions = {}): () => void {
  let running: Worker | undefined,
    cancelled = false,
    generation = 0;
  const saved = options.initialRecord;
  const restored: Mode = options.externalPreview ? 'imported' :
    !saved && (options.marketSettings || options.dataset?.source === 'local' || options.dataset?.source === 'market') ? 'local' : !saved || saved.dataset.kind === 'control-higher'
      ? 'reversed'
      : saved.dataset.kind === 'tie'
        ? 'tie'
        : options.dataset?.id === saved.dataset.id
          ? 'local'
          : 'imported';
  let comparison: Comparison | undefined;
  let attached = options.studyRecord ?? (restored === 'local' ? saved : undefined);
  let mode: Mode = restored,
    record: EvidenceRecord | undefined,
    selected = 1,
    page = 0;
  let pending = false,
    error = '',
    settings: ReplaySettings =
      saved?.dataset.kind === 'walk-forward' ? saved.manifest.settings : options.marketSettings ?? {};
  const openDetails = new Set<string>();
  function render() {
    if (cancelled) return;
    const currentFocus =
      document.activeElement instanceof HTMLElement && root.contains(document.activeElement)
        ? document.activeElement
        : null;
    const focusKey = currentFocus?.getAttribute('data-ev'),
      focusWindow = currentFocus?.getAttribute('data-window');
    root.querySelectorAll<HTMLDetailsElement>('details[data-detail]').forEach((d) => {
      const key = d.dataset.detail!;
      if (d.open) openDetails.add(key);
      else openDetails.delete(key);
    });
    const modeLabel =
      mode === 'tie'
        ? 'Tied synthetic replay'
        : mode === 'local'
          ? 'Active dataset'
          : mode === 'imported'
            ? 'Reproduced experiment'
            : 'Synthetic matched replay';
    root.innerHTML =
      '<div class="ev"><header class="ev-header"><div><span class="ev-kicker">Research / Evidence</span><h1>Evidence Lab</h1></div><label class="ev-mode">Experiment<select data-ev="mode" aria-label="Choose experiment">' +
      [
        ['reversed', 'Synthetic matched replay'],
        ['tie', 'Tied synthetic replay'],
        ['local', 'Active dataset'],
        ...(mode === 'imported' ? [['imported', comparison ? 'Rule comparison' : 'Reproduced experiment']] : []),
      ]
        .map(
          ([k, v]) =>
            '<option value="' +
            k +
            '" ' +
            (mode === k ? 'selected' : '') +
            '>' +
            esc(v) +
            '</option>',
        )
        .join('') +
      '</select></label></header>' +
      (mode === 'local' ? localForm(options, settings) : '') +
      '<div aria-live="polite" role="status" class="ev-state ' +
      (!pending && !error ? 'ev-sr' : '') +
      '">' +
      esc(
        error ||
          (pending
            ? 'Scoring paired windows…'
            : record
              ? modeLabel + ' ready. ' + quantity(record.result.eligible, 'eligible window') + '.'
              : ''),
      ) +
      '</div>' +
      (record
        ? comparisonBar(record, comparison, pending, selected) +
          '<div class="ev-split">' +
          matrix(record, selected, page) +
          difference(record) +
          '</div>' +
          windowDetail(record, record.result.events[selected - 1]) +
          protocol(record)
        : '') +
      '<section class="ev-actions" aria-label="Evidence files">' +
      (record
        ? btn('save', 'Export experiment', 'download') + btn('csv', 'Event CSV', 'table')
        : '') +
      btn('load', 'Reopen experiment', 'upload') +
      '<input hidden type="file" data-ev-file accept=".json,application/json">' +
      (options.onNavigate
        ? '<div class="ev-related">' +
          btn('projection', 'Projection ledger') +
          btn('audit', 'Level touch check') +
          '</div>'
        : '') +
      '</section><small class="ev-disclaimer">Decision support only.</small></div>';
    root
      .querySelectorAll<HTMLDetailsElement>('details[data-detail]')
      .forEach((x) => (x.open = openDetails.has(x.dataset.detail!)));
    if (focusWindow)
      root
        .querySelector<HTMLElement>('[data-window="' + Number(focusWindow) + '"]')
        ?.focus({ preventScroll: true });
    else if (focusKey)
      root
        .querySelector<HTMLElement>('[data-ev="' + focusKey + '"]')
        ?.focus({ preventScroll: true });
  }
  function stop() {
    generation++;
    running?.terminate();
    running = undefined;
    pending = false;
  }
  function run(job: EvidenceJob, baseline?: EvidenceRecord) {
    stop();
    comparison = undefined;
    const ticket = generation;
    error = '';
    pending = true;
    render();
    let worker: Worker;
    try {
      worker = new Worker(new URL('./evidence.worker.ts', import.meta.url), { type: 'module' });
      running = worker;
    } catch (err) {
      pending = false;
      error = err instanceof Error ? err.message : 'The research worker could not start.';
      render();
      return;
    }
    const fail = (message: string) => {
      if (ticket !== generation || cancelled) return;
      running?.terminate();
      running = undefined;
      pending = false;
      error = message;
      render();
    };
    worker.onerror = () =>
      fail('The research worker could not finish. Reopen the experiment to retry.');
    worker.onmessage = (event: MessageEvent<{ record?: EvidenceRecord; error?: string }>) => {
      if (ticket !== generation || cancelled) return;
      if (event.data.error || !event.data.record) {
        fail(event.data.error || 'Could not score this experiment.');
        return;
      }
      running?.terminate();
      running = undefined;
      pending = false;
      if (baseline) {
        const current = event.data.record;
        try {
          comparison = { saved: baseline, current, changes: changedWindows(baseline, current) };
        } catch (cause) {
          fail(cause instanceof Error ? cause.message : 'Could not compare the paired windows.');
          return;
        }
        // A preview never replaces the study's attached experiment.
        record = current;
        selected = comparison.changes[0] ?? selected;
        page = Math.max(0, Math.floor((selected - 1) / pageSize));
        render();
        root.querySelector<HTMLElement>('[data-ev="current-rule"]')?.focus({ preventScroll: true });
        return;
      }
      record = event.data.record;
      selected = record.result.events[0]?.id ?? 0;
      page = 0;
      if (mode === 'local' && record.dataset.kind === 'walk-forward') {
        attached = record;
        options.onRecord?.(record);
      }
      render();
    };
    worker.postMessage(job);
  }
  function select(n: number, focus = false) {
    if (!record || n < 1 || n > record.result.events.length) return;
    selected = n;
    page = Math.floor((n - 1) / pageSize);
    render();
    const button = root.querySelector<HTMLButtonElement>('[data-window="' + n + '"]');
    if (button) {
      if (focus) button.focus({ preventScroll: true });
      const scroller = button.closest<HTMLElement>('.ev-map-scroll');
      if (scroller) {
        const cell = button.getBoundingClientRect(),
          frame = scroller.getBoundingClientRect();
        if (cell.right > frame.right) scroller.scrollLeft += cell.right - frame.right + 3;
        else if (cell.left < frame.left) scroller.scrollLeft -= frame.left - cell.left + 3;
      }
    }
  }
  function onclick(event: MouseEvent) {
    const el =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-ev],[data-window]')
        : null;
    if (!el) return;
    if (el.dataset.window) {
      select(Number(el.dataset.window), true);
      return;
    }
    switch (el.dataset.ev) {
      case 'compare': {
        if (!record || pending || record.manifest.version === pairedVersion) break;
        const { dataset, manifest } = record;
        if (dataset.kind === 'walk-forward') {
          run({
            type: 'walk',
            dataset: { ...dataset, checksum: dataset.originalChecksum ?? undefined },
            settings: manifest.settings,
          }, record);
        } else {
          run({ type: 'fixture', mode: dataset.kind === 'tie' ? 'tie' : 'reversed' }, record);
        }
        break;
      }
      case 'saved-rule':
      case 'current-rule':
        if (comparison) {
          record = el.dataset.ev === 'saved-rule' ? comparison.saved : comparison.current;
          render();
        }
        break;
      case 'change':
        if (comparison?.changes.length) {
          const { changes } = comparison;
          select(changes.find((id) => id > selected) ?? changes[0], true);
          root.querySelector('.ev-window')?.scrollIntoView({ block: 'nearest' });
        }
        break;
      case 'prev':
        select(Math.max(1, (page - 1) * pageSize + 1));
        break;
      case 'next':
        select((page + 1) * pageSize + 1);
        break;
      case 'save':
        if (record)
          download(
            'graticule-evidence-' + record.manifestChecksum.slice(0, 10) + '.json',
            JSON.stringify(record, null, 2),
          );
        break;
      case 'csv':
        if (record)
          download(
            'graticule-events-' + record.manifestChecksum.slice(0, 10) + '.csv',
            ledgerCSV(record),
            'text/csv;charset=utf-8',
          );
        break;
      case 'load':
        root.querySelector<HTMLInputElement>('[data-ev-file]')?.click();
        break;
      case 'projection':
        options.onNavigate?.('bt');
        break;
      case 'audit':
        options.onNavigate?.('backtest');
        break;
    }
  }
  async function onchange(event: Event) {
    const t = event.target;
    if (t instanceof HTMLSelectElement && t.dataset.ev === 'mode') {
      mode = t.value as Mode;
      comparison = undefined;
      stop();
      record = undefined;
      selected = 0;
      page = 0;
      error = '';
      openDetails.clear();
      if (mode === 'reversed' || mode === 'tie') run({ type: 'fixture', mode });
      else if (mode === 'local' && attached) {
        settings = attached.manifest.settings;
        run({ type: 'rerun', record: attached });
      } else if (mode === 'local' && options.dataset) {
        settings = options.marketSettings ?? {};
        run({ type: 'walk', dataset: options.dataset, settings });
      } else render();
    } else if (t instanceof HTMLInputElement && t.hasAttribute('data-ev-file')) {
      const file = t.files?.[0];
      if (!file) return;
      stop();
      const ticket = generation;
      try {
        const input = await readLocalFile(file, 'json');
        if (input.kind !== 'json' || input.payload.schema !== 'cyphr.evidence/1')
          throw Error('Choose a GRATICULE Evidence JSON file.');
        if (ticket !== generation || cancelled) return;
        mode = 'imported';
        record = undefined;
        openDetails.clear();
        run({ type: 'rerun', record: input.payload });
      } catch (cause) {
        if (ticket === generation && !cancelled) {
          error = cause instanceof Error ? cause.message : 'Choose a valid Evidence JSON file.';
          render();
        }
      }
    }
  }
  function onsubmit(event: SubmitEvent) {
    if (!(event.target instanceof HTMLFormElement) || !event.target.matches('[data-ev-form]'))
      return;
    event.preventDefault();
    if (!options.dataset) return;
    const form = new FormData(event.target),
      v = (key: string) => String(form.get(key) || '');
    settings = {
      horizon: Number(v('horizon')),
      tolerancePct: v('tolerancePct'),
      seed: Number(v('seed')),
      anchorRule: v('anchorRule') as ReplaySettings['anchorRule'],
      expectedStepMinutes: v('expectedStepMinutes'),
      tick: v('tick'),
      q: v('q'),
    };
    record = undefined;
    run({ type: 'walk', dataset: options.dataset, settings });
  }
  function onkey(event: KeyboardEvent) {
    if (!(event.target instanceof HTMLButtonElement) || !event.target.dataset.window || !record)
      return;
    const n = Number(event.target.dataset.window);
    const next =
      event.key === 'ArrowRight'
        ? Math.min(n + 1, record.result.events.length)
        : event.key === 'ArrowLeft'
          ? Math.max(n - 1, 1)
          : event.key === 'Home'
            ? 1
            : event.key === 'End'
              ? record.result.events.length
              : null;
    if (next === null) return;
    event.preventDefault();
    select(next, true);
  }
  root.addEventListener('click', onclick);
  root.addEventListener('change', onchange);
  root.addEventListener('submit', onsubmit);
  root.addEventListener('keydown', onkey);
  if (options.initialRecord) run({ type: 'rerun', record: options.initialRecord });
  else if(mode === 'local' && options.dataset) run({type:'walk',dataset:options.dataset,settings});
  else run({ type: 'fixture', mode: 'reversed' });
  return () => {
    cancelled = true;
    stop();
    root.removeEventListener('click', onclick);
    root.removeEventListener('change', onchange);
    root.removeEventListener('submit', onsubmit);
    root.removeEventListener('keydown', onkey);
  };
}
