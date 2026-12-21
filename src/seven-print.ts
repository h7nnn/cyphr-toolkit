import { plot } from './seven-art';
import { bearing, face, type Setting } from './meridian-face';
import { kinds, names, pretty, ratios, type Reading, type Setup } from './seven';
import { intervalLabel } from './live-feed';
import { brandImage, download } from './html';

const paper = '#050708';
const ink = '#f2f6f5';
const secondary = '#acb7b4';
const rule = '#46504e';
const signal = '#62ffd4';
const mono = '"IBM Plex Mono",monospace';
const display = '"Tomorrow",sans-serif';

async function plotImage(markup: string) {
  const styles = `
    svg{fill:none;stroke:${secondary};--ink:${ink};--shine:${ink}}
    text{stroke:none;fill:${secondary};font:13px monospace;dominant-baseline:middle;text-anchor:middle}
    .axis{text-anchor:start}.end{text-anchor:end}[data-sv-bar]{stroke:none}
    .rise,.quote rect{fill:${ink};stroke:${ink}}.fall{fill:#929b99;stroke:#929b99}
    .quote text,.target text{fill:${paper}}.volume{opacity:.31}
    .grid{stroke:#25302d;stroke-width:.7}.current,.before,.break,.ghost{stroke-dasharray:3 5;stroke:#88928f}
    .break,.ghost{stroke:${ink}}.ray{stroke:#83918e;stroke-width:.76}
    .wash{fill:${signal};fill-opacity:.05;stroke:none}
    .main-ray,.level{stroke:${signal};stroke-width:1.35}.level{stroke-dasharray:7 4}
    .solid,.target rect{fill:${signal};stroke:none}.pivot{fill:${paper};stroke:${signal};stroke-width:2}
    text.raytag{fill:${signal};paint-order:stroke;stroke:${paper};stroke-width:4}
  `;
  const svg = markup
    .replace('<svg ', '<svg width="2300" height="950" ')
    .replace(/<svg [^>]*>/, (s) => s + '<style>' + styles + '</style>');
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  return img;
}

// Use the same graduation coordinates as the live instrument. The flat
// projection stays legible on a printed sheet and works without WebGL.
function engraving(g: CanvasRenderingContext2D, setting: Setting) {
  const plate = document.createElement('canvas');
  plate.width = plate.height = 1300;
  face(plate.getContext('2d')!, setting);
  g.save();
  g.translate(3200, 1054);
  g.scale(0.55, 0.55);
  const circle = (r: number, width: number, stroke: string, fill?: string) => {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    g.lineWidth = width;
    g.strokeStyle = stroke;
    g.stroke();
  };
  circle(972, 2, rule);
  circle(940, 2, secondary, '#d4dcda');
  circle(822, 3, ink, paper);
  circle(681, 2, secondary);
  circle(665, 2, rule, '#0a0e0e');
  g.drawImage(plate, -1000, -1000, 2000, 2000);
  g.rotate((-bearing(setting) * Math.PI) / 180);
  g.fillStyle = signal;
  g.fillRect(0, -6, 739, 12);
  circle(38, 4, ink, paper);
  circle(17, 4, signal, signal);
  g.translate(771, 0);
  circle(34, 12, signal, paper);
  g.restore();
}

export async function capture(
  r: Reading,
  o: Setup,
  t: number,
  reading: string,
  extras: number[],
  contours = false,
) {
  if (r.source.market.venue === 'Deriv') throw Error('Use the gold setup export for broker data.');
  const setting = { tool: t, setup: { ...o }, sign: r.sign, letters: r.chars };
  const spiral = new Image();
  spiral.src = brandImage;
  const [chart] = await Promise.all([
    plotImage(
      plot(r, setting.setup, {
        width: 1150,
        height: 475,
        tool: t,
        size: 96,
        focus: false,
        fit: false,
        compare: false,
        extra: extras,
        contours,
      }),
    ),
    spiral.decode(),
    document.fonts.load('300 155px ' + display),
    document.fonts.load('500 42px "IBM Plex Mono"'),
    document.fonts.load('500 58px ' + display),
  ]);
  const cv = document.createElement('canvas');
  cv.width = 3840;
  cv.height = 2160;
  const g = cv.getContext('2d')!;
  const m = r.source.market;
  const span = intervalLabel(r.source.minutes);
  const date = new Date(r.cutoff).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const text = (
    str: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    font = mono,
    limit = 2300,
    align: CanvasTextAlign = 'left',
    weight = font === display ? 300 : 500,
  ) => {
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(str, x, y, limit);
  };
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  rect(0, 0, 3840, 2160, paper);
  const source = r.source.demo
    ? 'Synthetic example'
    : m.venue + (r.source.historical || r.index < r.source.bars.length - 1 ? ' replay' : '');
  g.drawImage(spiral, 132, 98, 72, 72);
  text('CYPHR', 235, 166, 82, ink, display, 418, 'left', 500);
  text(source, 2406, 161, 45, ink, mono, 950, 'right');
  text(date, 3710, 161, 45, secondary, mono, 1230, 'right');
  rect(132, 231, 3578, 2, rule);

  text(m.symbol, 126, 426, 124, ink, display, 840);
  text('Close', 1215, 409, 45, secondary, mono, 260);
  text(pretty(r.last.close, r.dp), 2406, 436, 177, ink, display, 964, 'right');
  text(names[t], 3710, 411, 101, ink, display, 1050, 'right');
  text(kinds[t], 3710, 479, 42, secondary, mono, 1000, 'right');
  const count = Math.min(r.b.length, 96);
  const windows = Math.min(48, r.b.length);
  const series = !contours
    ? 'Candles'
    : windows < 2
      ? 'Close'
      : 'Contours   MA ' + (windows === 2 ? '2' : '2–' + windows);
  text(span + '    ' + series, 135, 565, 44, secondary, mono, 1260);
  text(
    count + (count === 1 ? ' closed bar' : ' closed bars'),
    2406,
    565,
    44,
    secondary,
    mono,
    900,
    'right',
  );
  g.drawImage(chart, 106, 634);
  engraving(g, setting);
  rect(132, 1650, 3578, 2, rule);

  const resultLabel =
    t === 2
      ? 'Cycle date in UTC'
      : t === 6
        ? 'Pythagorean   /   Chaldean'
        : 'Calculated level   /   ' + m.symbol.split('/')[1];
  const result =
    t === 2
      ? r.when
      : t === 6
        ? r.chars.py.root + '  /  ' + r.chars.ch.root
        : r.levels[t] === null
          ? 'Unavailable'
          : pretty(r.levels[t]!, r.dp);
  text(resultLabel, 3710, 1764, 44, secondary, mono, 1090, 'right');
  text(result, 3710, 1926, 151, signal, display, 1080, 'right');

  // Keep complete sentences together on two-line explanations.
  g.font = '300 59px ' + display;
  const width = g.measureText(reading).width;
  const lines = [reading];
  if (width > 2296) {
    let split = 0,
      penalty = Infinity;
    for (let index = 1; index < reading.length; index++) {
      if (reading[index] !== ' ') continue;
      const left = g.measureText(reading.slice(0, index)).width;
      const right = g.measureText(reading.slice(index + 1)).width;
      const cost = Math.max(left, right) - (reading[index - 1] === '.' ? 300 : 0);
      if (cost < penalty) {
        split = index;
        penalty = cost;
      }
    }
    if (split) lines.splice(0, 1, reading.slice(0, split), reading.slice(split + 1));
  }
  lines.forEach((line, i) => text(line, 132, 1767 + i * 76, 59, ink, display, 2296));
  text(
    t === 6
      ? 'Symbolic study only'
      : `Anchor  ${r.price}     Unit  ${r.unit}     Scale  ${r.scale || '—'}`,
    132,
    1938,
    42,
    secondary,
    mono,
    2296,
  );
  const option = setting.setup;
  const detail = [
    `${r.ladder[option.tier]?.label ?? '—'}   /   ${r.frame} open  ${r.open || '—'}   /   ×${option.offset}`,
    `${option.angle}°   ×   ${option.multiplier}`,
    `+ ${option.days} days`,
    `${option.ring > 0 ? '+' : ''}${option.ring}   /   ${option.ring * 180}°`,
    `${ratios[option.ratio]}   /   ${r.sign < 0 ? 'descending' : 'ascending'}`,
    `${option.fraction} / ${option.divisions}   ·   ${r.low} – ${r.high}`,
    r.chars.letters.join(''),
  ][t];
  rect(132, 2002, 3578, 2, rule);
  text('Decision support only', 132, 2096, 40, secondary);
  if (t !== 6)
    text(
      r.date + '    ' + r.bars + (r.bars === 1 ? ' bar' : ' bars'),
      2406,
      2096,
      40,
      secondary,
      mono,
      1290,
      'right',
    );
  text(detail, 3710, 2096, 44, ink, mono, t === 6 ? 2600 : 1150, 'right');

  const blob = await new Promise<Blob | null>((resolve) => cv.toBlob(resolve));
  if (!blob) throw Error('Your device could not encode a 4K image.');
  download('CYPHR-' + m.pair + '-' + names[t].replaceAll(' ', '-') + '.png', blob, 'image/png');
}
