import { type Reading, pretty, names, ids } from './seven';
import { intervalLabel, intervals } from './live-feed';
import { emblem, glyph } from './seven-art';
import { createSurface, flatSurface, buildSurface } from './relief-surface';

const btn = (key: string, body: string, label: string, cls = '') =>
  `<button class="${cls}" type="button" data-rf="${key}" aria-label="${label}" title="${label}">${body}</button>`;
const short = ['Node', 'Vibe', 'Time', 'Sq 9', 'Angles', 'Box', 'Name'];
const iso = (n: number) => new Date(n).toISOString().slice(0, 16).replace('T', ' ');
export function reliefMarkup(sample: boolean, details: string) {
  return `<section id="field" aria-label="Price landscape">
  <div class="rf-rail">
    <div class="sv-strip" role="group" aria-label="The Core Seven">${names.map((n, i) => `<button type="button" aria-label="0${i + 1} ${n}" title="${i + 1} · ${n}" data-sv-act="tool-${i}">${emblem(i)}<span>${n}</span><i aria-hidden="true">${short[i]}</i></button>`).join('')}</div>
    <div class="rf-assist">${btn('ask', glyph('ask', 24) + '<span>Ask CYPHR</span>', 'Ask CYPHR (/)')}</div>
  </div>
  <div class="rf-stage">
    <div class="rf-head">
      <div class="rf-price">${details}</div>
      <div class="rf-study">
        <button data-rf="dial" class="rf-study-name" type="button" title="Inspect the instrument"></button>
        <div class="rf-controls">
          ${btn('less', glyph('minus', 16), 'Decrease setting')}
          ${btn('edit', '', 'Edit inputs', 'rf-setting')}
          ${btn('more', glyph('plus', 16), 'Increase setting')}
        </div>
      </div>
      <div class="rf-data">
        <div id="rf-ohlc"></div>
        <div class="rf-spans">${sample ? '<span>4H</span>' : intervals.map((m) => btn('tf-' + m, intervalLabel(m), 'Show ' + intervalLabel(m))).join('')}</div>
      </div>
    </div>
    <div class="rf-scene" id="rf-scene">
      <canvas id="rf-gl" aria-hidden="true"></canvas><canvas id="rf-flat" aria-hidden="true" hidden></canvas>
      <svg id="rf-section" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Closing prices and measured level"></svg>
      <div class="rf-spot" hidden><b></b></div>
      <div class="rf-empty" hidden><span></span><a href="#/demo">Explore the offline example</a></div>
      <button class="rf-level" type="button" data-rf="why"></button>
      <div class="rf-ticks" aria-hidden="true"></div>
    </div>
    <div class="rf-console">
      <div class="rf-transport">
        ${btn('prev', glyph('back', 18), 'Previous candle')}
        ${btn('play', glyph('play', 23), 'Play replay')}
        ${btn('next', glyph('next', 18), 'Next candle')}
        <input id="rf-range" aria-label="Select a closed candle" type="range" min="0" step="1" value="0">
        <time id="rf-time"></time>
        ${btn('latest', glyph('reset', 18), sample ? 'Reset the lesson and inputs' : 'Restore latest close and reset inputs')}
      </div>
      <div class="rf-bottom">
        <div class="rf-switch">
          ${btn('about', `<svg width="22" height="20" viewBox="0 0 26 22" aria-hidden="true"><path d="M1 18 7 11 12 15 19 6 25 11M1 14 7 7 12 11 19 2 25 7M1 21 7 15 12 19 19 10 25 15" stroke="currentColor" fill="none" stroke-width="1.2"/></svg>Relief`, 'How to read the relief')}
          ${btn('chart', glyph('chart', 20) + 'Candles', 'Analyze candles', 'md-chart-link')}
          ${btn('dial', glyph('target', 18) + 'Instrument', 'Inspect the instrument')}
        </div>
        <div class="rf-links">
          ${btn('ask', glyph('ask', 20), 'Ask CYPHR (/)', 'rf-mobile-ask')}
          ${btn('compose', glyph('layers', 17) + '<span>Combine</span>', 'Combine tools')}
          ${btn('edit', glyph('setup', 17) + '<span>Inputs</span>', 'Edit inputs')}
          ${btn('capture', glyph('capture', 17), 'Capture study')}
          ${sample ? '<a href="#/live">Live markets ' + glyph('send', 17) + '</a>' : btn('watch', glyph('watch', 18), 'Watch levels')}
        </div>
      </div>
    </div>
  </div>
 </section>`;
}

export function mountRelief(
  root: HTMLElement,
  action: (key: string) => void,
  scrub: (i: number) => void,
  signal: AbortSignal,
) {
  const q = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const surface = q('#rf-scene'),
    canvas = q<HTMLCanvasElement>('#rf-gl'),
    fallback = q<HTMLCanvasElement>('#rf-flat'),
    trace = root.querySelector<SVGSVGElement>('#rf-section')!;
  const probe = q('.rf-spot'),
    level = q<HTMLButtonElement>('.rf-level'),
    slider = q<HTMLInputElement>('#rf-range'),
    time = q<HTMLTimeElement>('#rf-time');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let gpu: ReturnType<typeof createSurface>, mesh: ReturnType<typeof buildSurface> | undefined;
  let r: Reading | undefined,
    activeTool = 3,
    amount = '',
    hover = -1,
    stepSize = 0,
    x0 = 0,
    projection = (n: number) => n,
    start = 0;
  let previous = '',
    width = 0,
    height = 0,
    ratio = 1,
    margin = 0,
    visible = true,
    tick = 0,
    frame = 0,
    scroll = 0;
  let pending: { heights: number[]; end: number } | undefined;
  function upload() {
    if (!pending) return;
    const job = pending;
    pending = undefined;
    mesh = buildSurface(
      job.heights,
      width,
      height,
      !gpu || gpu.software || width < 550,
      job.end,
      margin,
    );
    if (gpu) gpu.update(mesh, ratio);
    else flatSurface(fallback, mesh, ratio);
  }
  let currentX = 0,
    currentY = 0,
    goalX = 0,
    goalY = 0,
    lift = 0;
  function fallbackView() {
    gpu = undefined;
    canvas.hidden = true;
    fallback.hidden = false;
    root.dataset.mode = 'plan';
    if (pending) upload();
    else if (mesh) flatSurface(fallback, mesh, ratio);
  }
  try {
    gpu = createSurface(canvas);
  } catch {
    fallbackView();
  }
  if (gpu) root.dataset.mode = 'relief';
  else fallbackView();
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      fallbackView();
    },
    { signal },
  );
  function render(timestamp: number) {
    frame = 0;
    if (!visible || !gpu || signal.aborted) return;
    upload();
    if (!mesh) return;
    const gain = 1 - Math.exp(-Math.min(55, timestamp - tick) / 113);
    tick = timestamp;
    currentX += (goalX - currentX) * gain;
    currentY += (goalY - currentY) * gain;
    lift *= 1 - gain * 0.59;
    gpu.render(currentX, currentY, lift + scroll);
    if (abs(currentX - goalX) + abs(currentY - goalY) + abs(lift) > 0.002) request();
  }
  function request() {
    if (!frame && visible && gpu) frame = requestAnimationFrame(render);
  }
  const { abs, round, min, max } = Math;
  function position(i: number) {
    return x0 + (i - start) * stepSize;
  }
  function inspect(index: number) {
    if (!r) return;
    const bar = r.b[index];
    if (!bar) return;
    q('#rf-ohlc').innerHTML = (['open', 'high', 'low', 'close'] as const)
      .map((f) => `<span>${f[0].toUpperCase()} <b>${pretty(bar[f], r!.dp)}</b></span>`)
      .join('');
    const closes = Date.parse(bar.timestamp) + r.source.minutes * 60000;
    time.dateTime = new Date(closes).toISOString();
    time.textContent = iso(closes).slice(5) + ' UTC';
    const selection = trace.querySelector('circle.rf-selected');
    selection?.setAttribute('visibility', hover < start ? 'hidden' : 'visible');
    if (hover < start) {
      probe.hidden = true;
      return;
    }
    probe.hidden = false;
    const x = position(index);
    probe.style.transform = `translate3d(${x}px,0,0)`;
    selection?.setAttribute('cx', String(x));
    selection?.setAttribute('cy', String(projection(+bar.close)));
    probe.classList.toggle('flip', x > width * 0.64);
    probe.querySelector('b')!.textContent = pretty(bar.close, r.dp);
  }
  function paint(force = false) {
    if (!r || !width || !height) return;
    const mobile = width < 620,
      n = min(r.b.length, mobile ? 60 : 156);
    start = r.b.length - n;
    x0 = width * 0.012;
    const x1 = width - min(mobile ? 88 : 136, width * 0.256);
    stepSize = (x1 - x0) / max(1, n - 1);
    const bars = r.b.slice(start);
    const high = max(...bars.map((b) => +b.high)),
      low = min(...bars.map((b) => +b.low));
    const rng = max(high - low, +r.source.market.tick * 6);
    const lower = low - rng * 0.02,
      span = rng * 1.04;
    const normalize = (p: number) => 0.354 + (0.429 * (p - lower)) / span;
    projection = (p: number) => (1 - normalize(p)) * height;
    const key = [
      width,
      height,
      r.source.market.symbol,
      r.index,
      r.cutoff,
      low,
      high,
      bars.map((b) => b.close).join('/'),
    ].join(':');
    if (force || key !== previous) {
      const entering = !previous;
      previous = key;
      hover = -1;
      probe.hidden = true;
      const heights = bars.map((b) => normalize(+b.close));
      pending = { heights, end: x1 / width };
      if (gpu) {
        if (!reduce.matches && entering && !gpu.software) {
          lift = -1;
          tick = performance.now();
        }
        request();
      } else upload();
      const count = Math.min(n, mobile ? 3 : width < 950 ? 5 : 7);
      q('.rf-ticks').innerHTML = Array.from({ length: count }, (_, i) => {
        const j = round((i * (n - 1)) / max(1, count - 1));
        const stamp = iso(Date.parse(bars[j].timestamp) + r!.source.minutes * 60000);
        return `<span style="left:${position(start + j)}px">${width < 480 && r!.source.minutes <= 60 ? stamp.slice(11) : stamp.slice(5, r!.source.minutes >= 1440 || width < 480 ? 10 : 16)}</span>`;
      }).join('');
    }
    const value = r.levels[activeTool];
    const path = bars
      .map(
        (b, i) =>
          `${i && Date.parse(b.timestamp) - Date.parse(bars[i - 1].timestamp) === r!.source.minutes * 60000 ? 'L' : 'M'}${position(i + start).toFixed(1)} ${projection(+b.close).toFixed(1)}`,
      )
      .join('');
    const lastX = position(r.index),
      lastY = projection(+r.last.close);
    const raw = value === null ? 0 : projection(+value);
    const off = value !== null && (raw < height * 0.123 || raw > height * 0.835);
    const lineY = value === null ? height * 0.166 : min(height * 0.835, max(height * 0.123, raw));
    const endX = width - 10;
    let priceY = lastY;
    if (value !== null && abs(priceY - lineY) < 45) priceY = lineY + (lastY > lineY ? 48 : -40);
    const close = pretty(r.last.close, r.dp);
    const dateIndex = activeTool === 2 ? r.b.findIndex((b) => b.timestamp.slice(0, 10) >= r!.when) : -1;
    const dateX = dateIndex >= start ? position(dateIndex) : null;
    const dateMarker =
      dateX === null ? '' : `<path d="M${dateX} ${lineY}V${height * 0.85}" class="rf-measured"/>`;
    const cross = value !== null && !off ? `<path d="M0 ${lineY}H${width}" class="rf-measured"/>` : '';
    trace.setAttribute('viewBox', `0 0 ${width} ${height}`);
    trace.setAttribute(
      'aria-label',
      `${bars.length} closed bars. Last close ${close}. ${names[activeTool]} ${amount}.${off ? ' Outside the displayed range.' : ''}`,
    );
    trace.innerHTML = `<path class="rf-halo" d="${path}"/><path class="rf-shadow-path" d="${path}"/><path class="rf-series" d="${path}"/>${cross}${dateMarker}<path d="M${lastX} ${lastY} l9 ${priceY - lastY} H${endX}" class="rf-lead"/><circle cx="${lastX}" cy="${lastY}" r="5" fill="#fff" stroke="#07120e" stroke-width="2"/><text x="${endX}" y="${priceY - 8}" text-anchor="end">${close}</text><circle class="rf-selected" r="4.5" stroke="#050907" stroke-width="2" fill="#fff" visibility="hidden"/>`;
    level.style.top = lineY + 'px';
    level.style.right = dateX === null ? '' : max(5, min(width - 128, width - dateX - 65)) + 'px';
    level.textContent =
      value !== null
        ? (off ? (raw < lineY ? '↑ ' : '↓ ') : '') + amount
        : activeTool === 2
          ? (dateX !== null ? '' : dateIndex < 0 ? '→ ' : '← ') + amount + ' UTC'
          : activeTool === 6
            ? 'Letter values  ' + amount
            : 'Level unavailable';
    level.setAttribute('aria-label', 'Explain ' + names[activeTool] + ' ' + level.textContent);
    level.title =
      names[activeTool] + (off ? ' outside the visible range.' : '') + ' Inspect calculation';
    inspect(hover < start ? r.index : hover);
  }
  function resize() {
    const w = surface.clientWidth,
      h = surface.clientHeight;
    if (!w || !h || (width === w && height === h)) return;
    width = w;
    height = h;
    const full = (canvas.hidden ? fallback : canvas).clientWidth;
    margin = full / w - 1;
    ratio = min(
      gpu?.software ? 1.45 : 2,
      max(gpu?.software ? 1 : 1.3, devicePixelRatio),
      (gpu?.software ? 1920 : 2850) / full,
    );
    for (const c of [canvas, fallback]) {
      c.width = round(full * ratio);
      c.height = round(h * ratio);
    }
    paint(true);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(surface);
  const io = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) request();
  });
  io.observe(surface);
  function aim(x: number, y: number) {
    if (reduce.matches || gpu?.software) return;
    goalX = x;
    goalY = y;
    request();
  }
  function indexAt(clientX: number) {
    return Math.min(r!.index, Math.max(start, Math.round((clientX - x0) / stepSize) + start));
  }
  let touchStart = 0,
    sliding = false;
  surface.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return;
      touchStart = e.clientX;
      sliding = false;
    },
    { signal },
  );
  surface.addEventListener(
    'pointermove',
    (e) => {
      if (!r || !stepSize || !e.isPrimary || (e.target as Element).closest('button')) return;
      // Native pan-y owns vertical swipes. A horizontal pass inspects
      // a candle without rewinding the tape when the finger lifts.
      if (e.pointerType === 'touch') {
        if (!sliding && abs(e.clientX - touchStart) < 7) return;
        sliding = true;
      }
      const bounds = surface.getBoundingClientRect(),
        x = e.clientX - bounds.left;
      aim(x / width - 0.5, (e.clientY - bounds.top) / height - 0.5);
      const i = indexAt(x);
      if (i === hover) return;
      hover = i;
      inspect(i);
    },
    { signal },
  );
  surface.addEventListener(
    'pointerleave',
    () => {
      aim(0, 0);
      hover = -1;
      if (r) inspect(r.index);
    },
    { signal },
  );
  surface.addEventListener(
    'click',
    (e) => {
      if (sliding || !r || !stepSize || (e.target as Element).closest('a,button')) return;
      const bounds = surface.getBoundingClientRect(),
        x = e.clientX - bounds.left;
      if (x > position(r.index) + 16) return;
      hover = -1;
      probe.hidden = true;
      scrub(indexAt(x));
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (e) => {
      const key = (e.target as HTMLElement).closest<HTMLElement>('[data-rf]')?.dataset.rf;
      if (key) action(key);
    },
    { signal },
  );
  let drag = 0,
    target = 0;
  slider.addEventListener(
    'input',
    () => {
      target = +slider.value;
      if (!drag)
        drag = requestAnimationFrame(() => {
          drag = 0;
          scrub(target);
        });
    },
    { signal },
  );
  signal.addEventListener(
    'abort',
    () => {
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(drag);
      cancelAnimationFrame(frame);
      gpu?.dispose();
    },
    { once: true },
  );
  return {
    scroll(progress: number) {
      if (reduce.matches || gpu?.software || !visible) return;
      scroll = progress * 1.22;
      request();
    },
    play(running: boolean) {
      const b = q('[data-rf=play]');
      b.setAttribute('aria-label', running ? 'Pause replay' : 'Play replay');
      b.title = running ? 'Pause replay' : 'Play replay';
      b.innerHTML = glyph(running ? 'pause' : 'play', 23);
    },
    update(
      reading: Reading | undefined,
      tool: number,
      description: string,
      display: string,
      minutes: number,
      total: number,
    ) {
      r = reading;
      activeTool = tool;
      amount = display;
      const changed = root.dataset.kind !== ids[tool];
      root.dataset.kind = ids[tool];
      q('.rf-study-name').textContent = names[tool];
      q('.rf-setting').textContent = description;
      q('.rf-empty').hidden = !!r;
      surface.classList.toggle('no-data', !r);
      for (const b of root.querySelectorAll<HTMLButtonElement>('button[data-rf]')) {
        const k = b.dataset.rf!;
        if (k.startsWith('tf-')) b.setAttribute('aria-pressed', String(+k.slice(3) === minutes));
        else if (!['chart', 'about', 'dial', 'watch'].includes(k))
          b.disabled = !r || (tool === 6 && ['less', 'more'].includes(k));
      }
      slider.disabled = !r;
      if (!r) {
        hover = -1;
        probe.hidden = true;
        pending = undefined;
        mesh = undefined;
        q('#rf-ohlc').textContent = '';
        q('#rf-time').textContent = '';
        q('.rf-ticks').replaceChildren();
        previous = '';
        return;
      }
      slider.max = String(total - 1);
      slider.value = String(r.index);
      slider.style.setProperty('--pos', (100 * r.index) / max(1, total - 1) + '%');
      slider.setAttribute('aria-valuetext', iso(r.cutoff) + ' UTC');
      q<HTMLButtonElement>('[data-rf=prev]').disabled = r.index === 0;
      q<HTMLButtonElement>('[data-rf=next]').disabled = r.index === total - 1;
      paint();
      if (changed && !reduce.matches)
        trace
          .querySelector('.rf-measured')
          ?.animate([{ clipPath: 'inset(0 0 0 97%)' }, { clipPath: 'inset(0)' }], {
            duration: 430,
            easing: 'cubic-bezier(.26,.72,.1,1)',
          });
    },
  };
}
