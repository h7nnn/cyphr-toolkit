import { renderCard, previewCard, saveCard, type Card } from './export-card';
import { atlasMethodFigure } from './atlas-method-plots';
import { terrainFigure, boxFigure } from './ledger-figures';
import { getMethod } from './catalog';
import { validateDataset, type Dataset } from './data';
import { rotationFigure, fanFigure } from './figures';
import { csv, download, esc, grouped, angleText, mark, table, icon } from './html';
import { build, disclaimer, reproduction, snapshot, valuePairs, type Snapshot } from './model';
import { newStudy, type Study } from './store';
import { intervalLabel } from './live-feed';
import { Decimal } from './core';
import {anchorTimeline,selectedAnchor} from './live-anchor';
import {autoRule,strictRule,describeChoice,readChoice,type AnchorOptions} from './anchor-choice';
import { studyEvidence } from './study-evidence';
import type { EvidenceRecord } from './evidence';
export function fanBars(st: Study, s: Snapshot, data?: Dataset) {
  const bars = data?.bars ?? [], anchor = st.marketRecord;
  return s.methodId === 'fan' && anchor && s.inputs.price && new Decimal(anchor.anchorPrice).eq(s.inputs.price)
    ? bars.filter(b => b.timestamp >= anchor.anchorStart) : bars;
}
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
          data: fanBars(st, s, data),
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
    evidence: studyEvidence(evidence, data) ?? null,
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
    !['synthetic', 'local', 'manual', 'market'].includes(x.source) ||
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
  if (x.source === 'market' && data?.source !== 'market') throw Error('Market study lacks a venue dataset.');
  if (x.marketRecord) {
    const r = x.marketRecord;
    if (!data || data.source !== 'market' || r.venue !== 'Kraken' || r.symbol !== data.symbol ||
        ![1,5,15,60,240,1440].includes(r.minutes) || typeof r.rule !== 'string' || r.rule.length > 160 ||
        typeof r.anchorPrice !== 'string' || !/^\d+(?:\.\d+)?$/.test(r.anchorPrice) ||
        !data.bars.some(b => b.timestamp === r.anchorStart) ||
        !Number.isFinite(Date.parse(r.anchorKnownThrough)) || Date.parse(r.anchorKnownThrough) < Date.parse(r.anchorStart) ||
        Date.parse(r.anchorKnownThrough) > Date.parse(r.cutoff) ||
        Date.parse(r.cutoff) !== Date.parse(data.bars.at(-1)!.timestamp) + r.minutes * 60000)
      throw Error('Market anchor or cutoff differs from its tape.');
    const opt=r.anchorOptions;
    if (opt!==undefined && (!opt || typeof opt!=='object' || (opt.legacy!==undefined && opt.legacy!==true))) throw Error('Invalid saved anchor rule.');
    const manual=readChoice(opt?.manual,r.minutes,Date.parse(r.cutoff)/1000);
    if(opt?.manual!==undefined && !manual) throw Error('Invalid saved manual anchor.');
    const legacy=opt===undefined || opt.legacy===true;
    const {track,events}=anchorTimeline(data.bars,r.minutes,legacy);
    const {anchor,state}=selectedAnchor(data.bars,r.minutes,events,track[track.length-1],manual);
    const expected=data.bars[anchor.at];
    const known=anchor.kind==='opening'?Date.parse(expected.timestamp):Date.parse(data.bars[anchor.known].timestamp)+r.minutes*60000;
    const rule=manual?describeChoice(manual):anchor.kind==='opening'?'Opening fallback':legacy?strictRule:autoRule;
    const anchorOptions:AnchorOptions={...(legacy?{legacy:true}:{}),...(manual?{manual}:{})};
    if (data.timeframe!==intervalLabel(r.minutes) || r.anchorStart!==expected.timestamp ||
        !new Decimal(r.anchorPrice).eq(anchor.price) || Date.parse(r.anchorKnownThrough)!==known ||
        (manual && state!=='manual') || r.rule!==rule)
      throw Error('The stored market anchor does not reproduce from its closed candles.');
    if (x.marketWaiting && typeof x.marketWaiting === 'object') st.marketWaiting=Object.fromEntries(
      Object.entries(x.marketWaiting).filter(([id,reason])=>getMethod(id)?.id===id && typeof reason==='string' && reason.length<=500));
    st.marketRecord = { venue:'Kraken', symbol:r.symbol, minutes:r.minutes, rule:r.rule,
      anchorStart:r.anchorStart, anchorKnownThrough:r.anchorKnownThrough, cutoff:r.cutoff, anchorPrice:r.anchorPrice, ...(opt?{anchorOptions}:{}) };
  }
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
  const evidence = studyEvidence(payload.evidence, data)
    ? await (await import('./evidence')).runFromRecord(payload.evidence)
    : undefined;
  return { study: st, data, evidence: studyEvidence(evidence, data), snapshot: s };
}
const act = (id: string, label: string, name: string) =>
  `<button type="button" class="btn" data-action="${id}">${icon(name, 16)}${label}</button>`;
export function plate(st: Study, s: Snapshot, data?: Dataset, evidence?: EvidenceRecord) {
  const drawing = figure(st, s, data, 'plate'),
    r = reproduction(st, s, data);
  return `<div class="page-kicker">Research desk <span>/</span> Plate</div><div class="page-head"><div><h1>Study exports</h1><p>${esc(st.name)} · image, table and replayable study.</p></div><div class="actions">${act('card-preview','Preview card','grid')}${act('png', 'Save PNG', 'download')}${act('csv', 'Table CSV', 'download')}${act('json', 'Study JSON', 'download')}${act('print', 'Print / PDF', 'print')}</div></div><button class="plate-cover" type="button" data-action="card-preview" aria-label="Customize export card">Preparing image…</button><article class="plate-sheet"><header class="plate-title"><div>${mark(27)} <b>CYPHR LABS</b> <span>/ GRATICULE</span></div><span class="mono">METHOD STUDY</span></header><div class="plate-name"><div><small>${esc(st.source)} study · ${esc(st.name)}</small><h2>${esc(s.name)}</h2></div><div class="plate-reading"><small>${s.methodId === 'fan' ? 'Gann 1×1 level' : s.methodId === 'rotation' ? 'Calculated level' : 'Result'}</small><strong>${esc(grouped(s.reading))}</strong><small>${esc(['rotation', 'fan'].includes(s.methodId) ? s.units : 'construction rows')}</small></div></div>${drawing ? `<div class="plate-figure">${drawing}</div>` : ''}<div class="plate-spec"><div><small>Anchor</small>${esc(grouped(r.anchorPrice))}</div><div><small>${s.methodId === 'rotation' ? 'Rotation' : 'Price scale'}</small>${esc(s.methodId === 'rotation' ? angleText(s.inputs.angle) : (s.inputs.u ?? 'N/A'))}</div><div><small>Convention</small>${esc(s.version)}</div><div><small>Origin</small>${esc(s.origin)}</div></div><h3>Construction rows</h3>${table(s.columns, s.rows, 'Construction rows')}<h3>Calculation</h3><ol class="steps">${s.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol><h3>Reproduction record</h3>${table(['Field', 'Value'], [...valuePairs(st, s, data), ...Object.entries(s.inputs).map(([k, v]) => ['Input · ' + k, v])], 'Reproduction record')}${evidence ? `<h3>Associated replay</h3><p>${esc(evidence.dataset.synthetic ? 'Synthetic' : 'Local data')} · ${esc(evidence.result.methodTouches)}/${esc(evidence.result.eligible)} method · ${esc(evidence.result.twinTouches)}/${esc(evidence.result.eligible)} twin · ${esc(evidence.result.status)}.</p>${table(['Manifest checksum', 'Protocol', 'Fixed seed'], [[evidence.manifestChecksum, evidence.manifest.version, String(evidence.manifest.comparator.fixedSeed)]], 'Associated replay')}` : ''}<footer>${disclaimer} <span>GRATICULE · ${build}</span></footer></article>`;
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
export function studyCard(st:Study,s:Snapshot,data?:Dataset):Card {
  const measured=s.methodId==='fan'||s.methodId==='rotation';
  const record=reproduction(st,s,data);
  if(record.datasetId!==data?.id)data=undefined;
  const first=s.rows[0]??[];
  const col=first.findIndex((v,i)=>i>0&&/^[+−-]?[\d,]+(?:\.\d+)?(?:%|°)?$/.test(v));
  const source=s.metadata?.dataOrigin&&!data?String(s.metadata.dataOrigin):st.source==='synthetic'?'Synthetic study':st.source==='manual'?'Manual study':st.source==='market'?'Kraken spot':'Imported OHLC';
  const cutoff=data?(st.marketRecord?.cutoff??data.bars.at(-1)?.timestamp):undefined;
  const facts:[string,string][]=[];
  if(s.inputs.price)facts.push([st.marketRecord?.anchorOptions?.manual && measured?'Manual anchor price':'Anchor price',grouped(s.inputs.price)]);
  if(s.methodId==='rotation')facts.push(['Rotation',angleText(s.inputs.angle)]);
  else if(s.methodId==='fan')facts.push(['Elapsed bars',s.inputs.bars]);
  else if(s.inputs.low&&s.inputs.high)facts.push(['Observed range',grouped(s.inputs.low)+' to '+grouped(s.inputs.high)]);
  if(data)facts.push(['History',data.bars.length+' bars']);
  if(facts.length<3 && s.inputs.tick)facts.push(['Price tick',s.inputs.tick]);
  if(facts.length<3)facts.push(['Method family',getMethod(st.method)?.group??'Research']);
  if(facts.length<3)facts.push(['Convention',s.version]);
  const plot=figure(st,s,data,'share-plot');
  return {filename:'graticule-'+s.methodId,title:s.name,series:'Method study',
    method:s.methodId,highlight:s.methodId==='rotation'?2:s.methodId==='fan'?1:undefined,
    subtitle:[record.symbol,data?.timeframe,cutoff?cutoff.replace('T',' ').slice(0,16)+' UTC':undefined].filter(Boolean).join('  /  '),
    reading:measured?grouped(s.reading):col>=0?first[col]:String(s.rows.length),
    readingLabel:s.methodId==='fan'?'Gann 1×1 level':s.methodId==='rotation'?'Calculated level':col>=0?s.columns[col]:'Calculated rows',
    unit:measured?s.units:col>=0?first[0]:'At this cutoff',chartTitle:s.methodId==='rotation'?'Price levels by angle':s.methodId==='fan'?'Price levels by elapsed bar':plot?'Study figure':'Recorded results',
    plot:plot||undefined,columns:[...s.columns],rows:s.rows.map(row=>[...row]),facts,source:source+(data?' · '+data.symbol:''),
    detail:['Method origin',s.origin],fingerprint:data?'SHA-256  '+data.checksum.slice(0,14):'Manual inputs · v'+s.version};
}
export async function savePNG(st:Study,s:Snapshot,data?:Dataset){await saveCard(studyCard(st,s,data));}
export function previewStudyCard(st:Study,s:Snapshot,data?:Dataset){previewCard(studyCard(st,s,data),'landscape');}

export function mountCover(main:HTMLElement,st:Study,s:Snapshot,data?:Dataset) {
  const button=main.querySelector<HTMLElement>('.plate-cover')!;
  let active=true, url='';
  const card=studyCard(st,s,data);
  void renderCard(card,'landscape').then(blob=>{
    if(!active) return;
    const image=new Image();
    image.alt=card.title+' · '+card.readingLabel+' '+card.reading+' '+card.unit;
    url=URL.createObjectURL(blob);
    image.src=url;
    button.replaceChildren(image);
  }).catch(()=>{button.textContent='Image unavailable. Open export options to retry.';});
  return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
}
