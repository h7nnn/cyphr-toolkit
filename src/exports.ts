import { brandImage } from './brand';
import { atlasMethodFigure } from './atlas-method-plots';
import { terrainFigure, boxFigure } from './ledger-figures';
import { getMethod } from './catalog';
import { validateDataset, type Dataset } from './data';
import { rotationFigure, fanFigure } from './figures';
import { csv, download, esc, grouped, angleText, mark, table, icon } from './html';
import { build, disclaimer, reproduction, snapshot, valuePairs, type Snapshot } from './model';
import { newStudy, type Study } from './store';
import type { EvidenceRecord } from './evidence';
export function figure(st: Study, s: Snapshot, data?: Dataset, id = 'current') {
  const f = s.inputs;
  const historicalDrawing = atlasMethodFigure(s);
  if (historicalDrawing) return historicalDrawing;
  if (s.methodId === 'heat') return terrainFigure(s, st.terrainBand, id === 'current');
  if (s.methodId === 'fanbox') return boxFigure(s);
  return s.methodId === 'rotation'
    ? rotationFigure({
        angle: f.angle,
        projection: st.projection,
        id,
        level: s.reading,
        unitName: s.units,
      })
    : s.methodId === 'fan'
      ? fanFigure({
          price: f.price,
          u: f.u,
          bars: f.bars,
          data: data?.bars ?? [],
          unitName: s.units,
          showOHLC: st.showOHLC !== false,
          sign: st.fanSign,
          zoom: st.zoom,
          pan: st.pan,
          id,
        })
      : '';
}
function sorted(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(sorted);
  if (x && typeof x === 'object')
    return Object.fromEntries(
      Object.keys(x)
        .sort()
        .map((k) => [k, sorted((x as Record<string, unknown>)[k])]),
    );
  return x;
}
async function digest(x: unknown) {
  const b = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(sorted(x))),
  );
  return Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join('');
}
export async function portable(st: Study, s: Snapshot, data?: Dataset, evidence?: EvidenceRecord) {
  const payload = {
    schema: 'cyphr.study/1',
    study: structuredClone(st),
    dataset: data ?? null,
    record: reproduction(st, s, data),
    output: { columns: s.columns, rows: s.rows, rawRows: s.rawRows, steps: s.steps },
    evidence: evidence ?? null,
    notice: disclaimer,
  };
  return { ...payload, integrity: await digest(payload) };
}
export async function reopen(input: unknown) {
  if (!input || typeof input !== 'object') throw Error('Choose a GRATICULE study JSON file.');
  const { integrity, ...payload } = input as Awaited<ReturnType<typeof portable>>;
  if (payload.schema !== 'cyphr.study/1' || !integrity || (await digest(payload)) !== integrity)
    throw Error('Study schema or checksum differs. The file could not be verified.');
  const x = payload.study;
  if (
    !x ||
    !getMethod(x.method) ||
    typeof x.name !== 'string' ||
    !['synthetic', 'local', 'manual'].includes(x.source) ||
    typeof x.fields !== 'object'
  )
    throw Error('Unknown or incomplete study.');
  const st = newStudy(x.name, x.source);
  for (const k of Object.keys(st.fields))
    if (typeof x.fields[k] === 'string') st.fields[k] = x.fields[k];
  for (const [id, params] of Object.entries(x.forms ?? {})) {
    const spec = getMethod(id);
    if (!spec || !params || typeof params !== 'object') continue;
    st.forms[id] = Object.fromEntries(
      spec.fields
        .filter((f) => typeof params[f.key] === 'string')
        .map((f) => [f.key, params[f.key]]),
    );
  }
  Object.assign(st, {
    method: x.method,
    created: Number.isFinite(x.created) ? x.created : Date.now(),
    projection: x.projection === 'plan' ? 'plan' : 'oblique',
    figureTable: !!x.figureTable,
    showOHLC: x.showOHLC !== false,
    terrainBand: typeof x.terrainBand === 'string' ? x.terrainBand : undefined,
    fanSign: x.fanSign === -1 ? -1 : 1,
    pan: Number.isFinite(x.pan) ? x.pan : 0,
    zoom: Number.isFinite(x.zoom) && x.zoom > 0 ? x.zoom : 1,
  });
  const data = payload.dataset ? await validateDataset(payload.dataset) : undefined;
  st.datasetId = data?.id ?? null;
  const s = snapshot(st, data);
  if (
    s.version !== payload.record.methodVersion ||
    s.raw !== payload.record.raw ||
    s.reading !== payload.record.display ||
    JSON.stringify(s.rawRows) !==
      JSON.stringify(
        payload.output.rawRows.map((row) => row.map((v) => (v === '\u2014' ? 'N/A' : v))),
      )
  )
    throw Error(
      'The current convention produced a different output. Preserve the original record for inspection.',
    );
  const evidence = payload.evidence
    ? await (await import('./evidence')).runFromRecord(payload.evidence)
    : undefined;
  return { study: st, data, evidence, snapshot: s };
}
const act = (id: string, label: string, name: string) =>
  `<button type="button" class="btn" data-action="${id}">${icon(name, 16)}${label}</button>`;
export function plate(st: Study, s: Snapshot, data?: Dataset, evidence?: EvidenceRecord) {
  const drawing = figure(st, s, data, 'plate'),
    r = reproduction(st, s, data);
  return `<div class="page-kicker">Research desk <span>/</span> Plate</div><div class="page-head"><div><h1>Study plate</h1><p>A portable construction record for ${esc(st.name)}.</p></div><div class="actions">${act('png', 'PNG', 'download')}${act('csv', 'CSV', 'download')}${act('json', 'JSON', 'download')}${act('print', 'Print / PDF', 'print')}</div></div><article class="plate-sheet"><header class="plate-title"><div>${mark(27)} <b>CYPHR LABS</b> <span>/ GRATICULE</span></div><span class="mono">RESEARCH PLATE</span></header><div class="plate-name"><div><small>${esc(st.source)} study · ${esc(st.name)}</small><h2>${esc(s.name)}</h2></div><div class="plate-reading"><small>${s.methodId === 'fan' ? '1×1 ordinate' : s.methodId === 'rotation' ? 'Constructed level' : 'Result'}</small><strong>${esc(grouped(s.reading))}</strong><small>${esc(['rotation', 'fan'].includes(s.methodId) ? s.units : 'construction rows')}</small></div></div>${drawing ? `<div class="plate-figure">${drawing}</div>` : ''}<div class="plate-spec"><div><small>Anchor</small>${esc(grouped(r.anchorPrice))}</div><div><small>${s.methodId === 'rotation' ? 'Rotation' : 'Price scale'}</small>${esc(s.methodId === 'rotation' ? angleText(s.inputs.angle) : (s.inputs.u ?? 'N/A'))}</div><div><small>Convention</small>${esc(s.version)}</div><div><small>Origin</small>${esc(s.origin)}</div></div><h3>Construction rows</h3>${table(s.columns, s.rows, 'Construction rows')}<h3>Calculation</h3><ol class="steps">${s.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol><h3>Reproduction record</h3>${table(['Field', 'Value'], [...valuePairs(st, s, data), ...Object.entries(s.inputs).map(([k, v]) => ['Input · ' + k, v])], 'Reproduction record')}${evidence ? `<h3>Associated replay</h3><p>${esc(evidence.dataset.synthetic ? 'Synthetic' : 'Local data')} · ${esc(evidence.result.methodTouches)}/${esc(evidence.result.eligible)} method · ${esc(evidence.result.twinTouches)}/${esc(evidence.result.eligible)} twin · ${esc(evidence.result.status)}.</p>${table(['Manifest checksum', 'Protocol', 'Fixed seed'], [[evidence.manifestChecksum, evidence.manifest.version, String(evidence.manifest.comparator.fixedSeed)]], 'Associated replay')}` : ''}<footer>${disclaimer} <span>GRATICULE · ${build}</span></footer></article>`;
}
export function saveCSV(st: Study, s: Snapshot, data?: Dataset) {
  download(
    'graticule-' + s.methodId + '.csv',
    csv([
      ['GRATICULE study', st.name],
      ['Data origin', st.source],
      ['Notice', disclaimer],
      ...valuePairs(st, s, data),
      ...Object.entries(s.inputs).map(([k, v]) => ['Input · ' + k, v]),
      [],
      s.columns,
      ...s.rows,
    ]),
    'text/csv;charset=utf-8',
  );
}
export async function savePNG(st: Study, s: Snapshot, data?: Dataset) {
  await document.fonts.ready;
  const c = document.createElement('canvas');
  c.width = 3840;
  c.height = 2160;
  const g = c.getContext('2d');
  if (!g) throw Error('Canvas is unavailable.');
  g.scale(2, 2);
  const ink = '#18201d',
    sub = '#515b51',
    accent = '#173c9c';
  g.fillStyle = '#f5f2ea';
  g.fillRect(0, 0, 1920, 1080);
  const line = (x: number, y: number, x2: number, y2: number) => {
    g.strokeStyle = '#9a9e8e';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.stroke();
  };
  const t = (v: unknown, x: number, y: number, font: string, color = ink, max = 1700) => {
    g.fillStyle = color;
    g.font = font;
    g.fillText(String(v ?? 'N/A'), x, y, max);
  };
  const emblem = new Image();
  emblem.src = brandImage;
  await emblem.decode();
  g.drawImage(emblem, 60, 19, 98, 56);
  t('CYPHR  /  GRATICULE', 180, 62, '400 30px "Archivo Black"');
  t('CONSTRUCTION PLATE', 1508, 58, '18px "IBM Plex Mono"');
  line(60, 84, 1860, 84);
  t(st.source.toUpperCase() + '  /  ' + st.name, 60, 130, '19px "IBM Plex Mono"', sub);
  t(s.name, 60, 207, 'italic 69px "Instrument Serif"');
  const drawing = figure(st, s, data, 'export');
  if (drawing) {
    const blob = new Blob([drawing], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      g.drawImage(im, 55, 234, 1135, 580);
    } finally {
      URL.revokeObjectURL(url);
    }
  } else {
    s.rows.slice(0, 12).forEach((row, i) => {
      t(row.join('   ·   '), 64, 280 + i * 38, '17px "IBM Plex Mono"', ink, 1080);
    });
    t(
      'Rows displayed: ' + Math.min(12, s.rows.length) + ' / ' + s.rows.length,
      64,
      780,
      '16px "IBM Plex Mono"',
      sub,
    );
  }
  line(1220, 245, 1220, 825);
  t(
    s.methodId === 'fan'
      ? '1×1 ORDINATE'
      : s.methodId === 'rotation'
        ? 'CONSTRUCTED LEVEL'
        : 'RESULT',
    1270,
    285,
    '18px "IBM Plex Mono"',
    sub,
  );
  t(grouped(s.reading), 1270, 365, '600 62px "Instrument Sans"', ink, 560);
  t(
    ['fan', 'rotation'].includes(s.methodId) ? s.units : 'construction rows',
    1270,
    400,
    '22px "Instrument Sans"',
    accent,
  );
  const info = [
    ['Anchor', s.inputs.price],
    ['Angle / bar', s.methodId === 'rotation' ? angleText(s.inputs.angle) : s.inputs.bars],
    ['Scale q / u', (s.inputs.q ?? 'N/A') + ' / ' + (s.inputs.u ?? 'N/A')],
    ['Multiplier / tick', (s.inputs.m ?? 'N/A') + ' / ' + (s.inputs.tick ?? 'N/A')],
    ['Tick-snapped output', s.tickSnapped],
    ['Calendar', reproduction(st, s, data).calendarId],
    ['Convention', s.version],
    ['Origin', s.origin],
    ['Rounding', 'Half-even · ' + st.fields.places + ' places'],
  ];
  info.forEach(([a, b], i) => {
    t(a, 1270, 454 + i * 39, '18px "Instrument Sans"', sub, 240);
    t(b, 1515, 454 + i * 39, '17px "IBM Plex Mono"', ink, 335);
  });
  line(60, 850, 1860, 850);
  t(
    'RAW OUTPUT   ' + (s.raw ?? 'See construction rows'),
    60,
    892,
    '17px "IBM Plex Mono"',
    ink,
    1760,
  );
  t(
    'DATA   ' + (data?.checksum ?? 'Manual input') + '    ' + (data?.adjustment ?? ''),
    60,
    932,
    '17px "IBM Plex Mono"',
    sub,
  );
  t(
    'ENGINE   ' + reproduction(st, s, data).engineVersion + '     BUILD   ' + build,
    60,
    970,
    '17px "IBM Plex Mono"',
    sub,
  );
  line(60, 999, 1860, 999);
  t(disclaimer, 60, 1040, '19px "Instrument Sans"');
  t('CYPHR LABS', 1680, 1040, '400 20px "Archivo Black"');
  const blob = await new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(Error('Image export failed.'))), 'image/png'),
  );
  download('graticule-' + s.methodId + '-3840.png', blob);
}
