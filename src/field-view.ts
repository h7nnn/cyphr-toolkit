import { Decimal } from './core';
import {
  closeField,
  columns,
  defaultView,
  fitCamera,
  model,
  project,
  timeAt,
  type Field,
} from './close-field';
import { fieldRenderer } from './field-renderer';
import { download, table } from './html';
import { names, compactPrice, type Reading } from './seven';

const stamp = (s: string) => s.slice(5, 16).replace('T', ' ');
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

export function mountField(host: HTMLElement, inspect: (index: number) => void) {
  host.innerHTML = `<div class="field-stage" tabindex="0" role="slider" aria-label="Inspect section by candle" aria-valuemin="1" aria-describedby="field-hint">
    <svg class="field-overlay" aria-hidden="true"><path class="field-trace-shadow"/><path class="field-trace"/>
    <g class="field-marker"><path/><circle r="8"/><circle r="3.4"/></g></svg>
    <div class="field-quote"></div>
    </div>
    <div class="field-bottom"><span id="field-hint">Close density<span> · Drag to rotate · ← → inspect</span></span>
    <button type="button" class="field-rewind" data-sv-act="rewind" hidden>Replay here ↵</button>
    <span class="field-read"></span></div>`;
  const get = <T extends Element = HTMLElement>(s: string) => host.querySelector<T>(s)!;
  const stage = get('.field-stage'),
    label = get('.field-quote'),
    readout = get('.field-read');
  const rewind = get<HTMLButtonElement>('.field-rewind'),
    hint = get('#field-hint');
  const marker = get<SVGGElement>('.field-marker');
  const renderer = fieldRenderer(stage);
  let f: Field, reading: Reading, section: Decimal, subject: string, active: number;
  let camera = { ...defaultView },
    idx = 0,
    lead = 0,
    z = 0,
    width = 0,
    height = 0;
  let inspected = -1,
    pinned: number | undefined,
    followsLevel = false;
  let dirty = false,
    frame = 0,
    trace: number[] = [],
    points: number[] = [];
  let drag: { x: number; y: number; id: number; start: typeof camera; moved: boolean } | undefined;

  function position(t: number, h: number) {
    const [x, y] = project(t, z, h, camera);
    return [width * x, height * y];
  }
  function selectedIndex() {
    return pinned === undefined ? undefined : f.start + pinned;
  }
  function point(i: number, hover: boolean, pin = false) {
    idx = clamp(i, 0, points.length - 1);
    if (pin) pinned = idx;
    const canRewind = pinned !== undefined && f.start + pinned < reading.index;
    hint.hidden = canRewind;
    rewind.hidden = !canRewind;
    const [x, y] = position(idx / (points.length - 1), f.relief(points[idx]));
    const bar = f.bars[idx];
    const formatted = compactPrice(reading, section.toString(), 14);
    const date = stamp(bar.timestamp);
    stage.setAttribute('aria-valuenow', String(idx + 1));
    stage.setAttribute(
      'aria-valuetext',
      date + ' UTC, close ' + bar.close + ', density ' + points[idx].toFixed(3),
    );
    marker.setAttribute('transform', `translate(${x} ${y})`);
    const offset = y > 40 ? -Math.min(54, y - 16) : 42;
    const pad = Math.min(width / 2, Math.max(50, formatted.length * 3.7 + 12));
    const tx = clamp(x, pad, width - pad);
    marker.querySelector('path')!.setAttribute('d', `M0 0V${offset}H${tx - x}`);
    label.style.left = tx + 'px';
    label.style.top = y + offset + 'px';
    label.textContent = formatted;
    readout.textContent = hover
      ? date + ' UTC · ' + points[idx].toFixed(2)
      : subject + ' · ' + f.bars.length + ' bars';
    const current = hover ? f.start + idx : reading.index;
    if (current !== inspected) {
      inspect(current);
      inspected = current;
    }
  }
  function paint() {
    if (!f || !stage.clientWidth) return;
    const nextWidth = stage.clientWidth,
      nextHeight = stage.clientHeight;
    if (dirty || width !== nextWidth || height !== nextHeight) {
      width = nextWidth;
      height = nextHeight;
      camera = fitCamera(f.mesh, camera);
      renderer.draw(f, camera, width, height);
      dirty = false;
    }
    const path = trace
      .map((v, i) =>
        position(i / columns, v)
          .map((n) => n.toFixed(2))
          .join(' '),
      )
      .join('L');
    for (const line of stage.querySelectorAll('.field-overlay > path'))
      line.setAttribute('d', 'M' + path);
    point(idx, pinned !== undefined || idx !== lead);
  }
  function rotate(skew: number, pitch: number) {
    camera = { skew: clamp(skew, -0.3, 0.3), pitch: clamp(pitch, 0.16, 0.42) };
    dirty = true;
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
  }
  function probe(x: number) {
    const pos = timeAt((x - stage.getBoundingClientRect().left) / width, z, camera.skew);
    const next = clamp(Math.round(pos * (points.length - 1)), 0, points.length - 1);
    if (idx !== next || inspected !== f.start + next) point(next, true);
  }
  stage.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    stage.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, start: camera, moved: false };
  };
  stage.onpointermove = (e) => {
    if (!drag) {
      if (e.pointerType === 'mouse' && pinned === undefined) probe(e.clientX);
      return;
    }
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    rotate(drag.start.skew + dx / width, drag.start.pitch + (dy / height) * 0.5);
  };
  stage.onpointerup = (e) => {
    if (drag && !drag.moved) {
      const old = pinned;
      probe(e.clientX);
      if (old === idx) {
        pinned = undefined;
        point(lead, false);
      } else point(idx, true, true);
    }
    drag = undefined;
  };
  stage.onlostpointercapture = () => {
    drag = undefined;
  };
  stage.onpointerleave = () => {
    if (!drag && pinned === undefined) point(lead, false);
  };
  stage.onblur = () => {
    if (pinned === undefined) point(lead, false);
  };
  stage.onkeydown = (e) => {
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
    if (e.key === 'Escape' && pinned !== undefined) {
      e.stopPropagation();
      pinned = undefined;
      point(lead, false);
    } else if (e.key === 'Enter' && !rewind.hidden) rewind.click();
    else if (dx && !e.shiftKey) point(idx + dx, true, true);
    else if (dx || dy) rotate(camera.skew + dx * 0.04, camera.pitch + dy * 0.04);
    else if (e.key === 'Home') point(0, true, true);
    else if (e.key === 'End') point(f.bars.length - 1, true, true);
    else return;
    e.preventDefault();
  };
  function update(r: Reading, tool: number, size: number) {
    const n = Math.min(r.b.length, size);
    if (f && reading === r && active === tool && f.bars.length === n) {
      paint();
      return;
    }
    inspected = -1;
    pinned = undefined;
    if (!f || f.bars.length !== n || f.bars.some((bar, i) => r.b[r.b.length - n + i] !== bar)) {
      f = closeField(r, size);
      dirty = true;
      stage.setAttribute('aria-valuemax', String(n));
    }
    reading = r;
    active = tool;
    const level = r.levels[tool];
    const useLevel = level !== null && f.contains(new Decimal(level));
    followsLevel = useLevel;
    subject = useLevel ? names[tool] : level === null ? 'Close' : 'Close · level off scale';
    section = new Decimal(useLevel ? level : r.last.close);
    z = f.depth(section);
    trace = Array.from({ length: columns + 1 }, (_, i) =>
      f.relief(f.score(((n - 1) * i) / columns, section)),
    );
    points = f.bars.map((_, i) => f.score(i, section));
    idx = lead = points.indexOf(Math.max(...points));
    paint();
  }
  function details() {
    const i = idx,
      bar = f.bars[i],
      selected = pinned !== undefined;
    return `<p class="sv-lead">Tall ridges mark clusters of closes near the same price and time.</p>
      <p>Time runs left to right. Higher prices sit farther back. The bright line follows one fixed price through the relief, even behind a ridge. Its marker starts at the strongest point among the sampled bars.</p>
      ${table(
        ['Section', 'Value'],
        [
          [
            'Source',
            reading.source.demo
              ? 'Synthetic BTC lesson'
              : reading.source.market.venue + ' ' + reading.source.market.symbol,
          ],
          [subject, section.toString()],
          [selected ? 'Selected bar opened' : 'Peak bar opened', bar.timestamp],
          ['Candle range', bar.low + ' – ' + bar.high],
          ['Close', bar.close],
          ['Density at this bar', points[i].toFixed(6)],
          ['Window', f.bars.length + ' observed bars'],
          ['Time width', f.sigma + ' bars'],
          ['Price width', f.band.toString()],
          ['Cutoff', new Date(reading.cutoff).toISOString()],
        ],
        'Section calculation',
      )}
      <p>${!followsLevel ? 'The selected tool has no level inside this price range, so the trace follows the cutoff close. ' : ''}For time t and price p, each close cᵢ contributes exp(−½[(i−t)² / time width² + (cᵢ−p)² / price width²]). The sum is a weighted count. Time width is 3.2% of the window with a 1.2 bar minimum. Price width is one tenth of the high–low span with a one tick minimum.</p>
      <p>Height uses (sum / mesh peak)¹·³. Zoom changes the sample. The view counts observed bars and compresses gaps. Both sides of each point contribute up to the cutoff. Earlier ridges can change during replay. This retrospective display measures neither probability nor predictive power.</p>
      <p>Click, tap or use the arrow keys to pin a sample. Tap it again or press Escape to clear. Replay here rebuilds the chart through the pinned bar and removes every later observation. Manual inputs stay fixed. Shift + left or right rotates. Up or down tilts. Choose Candles for exact OHLC and fan measurements.</p>
      <div class="sv-buttons">${rewind.hidden ? '' : '<button data-sv-act="rewind">Replay here</button>'}${reading.source.market.venue === 'Deriv' ? '' : '<button class="sv-strong" data-sv-act="section">Save section JSON</button>'}<button data-sv-act="candlesview">View candles</button></div>`;
  }
  function save() {
    if (reading.source.market.venue === 'Deriv') return;
    download(
      'CYPHR-section.json',
      JSON.stringify(
        {
          model,
          source: reading.source.demo ? 'Synthetic lesson' : reading.source.market.venue,
          symbol: reading.source.market.symbol,
          minutes: reading.source.minutes,
          cutoff: new Date(reading.cutoff).toISOString(),
          tick: reading.source.market.tick,
          quoteUnit: reading.unit,
          ...(reading.source.market.venue === 'Local CSV'
            ? { adjustment: reading.source.market.adjustment, unit: reading.source.market.unit }
            : {}),
          ...(pinned === undefined ? {} : { pinnedOpen: f.bars[pinned].timestamp }),
          method: names[active],
          level: reading.levels[active],
          section: section.toString(),
          subject,
          timeWidth: f.sigma,
          priceWidth: f.band.toString(),
          observations: f.bars.map(({ timestamp, close, low, high }, i) => ({
            timestamp,
            close,
            low,
            high,
            score: points[i],
          })),
        },
        null,
        2,
      ),
    );
  }
  return {
    update,
    details,
    save,
    selectedIndex,
    reset() {
      rotate(defaultView.skew, defaultView.pitch);
    },
    dispose() {
      cancelAnimationFrame(frame);
      renderer.dispose();
      host.replaceChildren();
    },
  };
}
