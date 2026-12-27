import { spiral } from './core';
import { ratios, type Reading, type Setup } from './seven';

export type Setting = { tool: number; setup: Setup; sign: number; letters?: Reading['chars'] };

export function bearing({ tool, setup: o, sign, letters }: Setting) {
  return [
    (o.tier - 3) * 30,
    o.angle,
    90 - o.days,
    o.ring * 180,
    ((Math.atan(2 ** (o.ratio - 3)) * 180) / Math.PI) * sign,
    -90 + (180 * o.fraction) / o.divisions,
    90 - (letters?.py.root ?? 7) * 40,
  ][tool];
}

const tau = Math.PI * 2,
  grid = spiral(9);
const radial = (a: number, r: number) =>
  [Math.cos((a * Math.PI) / 180) * r, -Math.sin((a * Math.PI) / 180) * r] as const;
const paper = '#f4faf8',
  warm = '#b8c3c1',
  accent = '#62ffd4';
type Ctx = CanvasRenderingContext2D;
function pen(c: Ctx) {
  function line(x: number, y: number, x2: number, y2: number, w = 1.7, color = warm) {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = w;
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
  }
  function text(
    str: string | number,
    x: number,
    y: number,
    sz: number,
    color = paper,
    font = '500',
    family = '"IBM Plex Mono",monospace',
  ) {
    c.font = font + ' ' + sz + 'px ' + family;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(String(str), x, y);
  }
  function circle(r: number, w = 1.5, color = warm, x = 0, y = 0) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
  function tick(a: number, r: number, end: number, w = 1.7, color = warm) {
    const p = radial(a, r),
      q = radial(a, end);
    line(p[0], p[1], q[0], q[1], w, color);
  }
  return { line, text, circle, tick };
}

// Both renderers use the same graduated plate. The coordinates here are in
// thousandths of the outside radius, in the plane of the metal.
export function face(c: Ctx, state: Setting) {
  const { tool, setup: o, sign, letters } = state;
  const { line, text, circle, tick } = pen(c);
  const a = bearing(state);
  c.setTransform(
    c.canvas.width / 2000,
    0,
    0,
    c.canvas.height / 2000,
    c.canvas.width / 2,
    c.canvas.height / 2,
  );
  c.clearRect(-1000, -1000, 2000, 2000);
  for (let i = 0; i < 360; i++) {
    if (i % 2 && i % 5) continue;
    tick(
      i,
      i % 45 === 0 ? 696 : i % 15 === 0 ? 726 : i % 5 === 0 ? 752 : 776,
      804,
      i % 45 === 0 ? 6 : i % 5 === 0 ? 4 : 2.3,
      paper,
    );
  }
  for (let i = 0; i < 360; i += 45) {
    const [x, y] = radial(i, 883);
    text(i + '°', x + 2, y + 2, 53, '#fff7e46b', 'italic 700', 'Arial,sans-serif');
    text(i + '°', x, y, 53, '#15120f', 'italic 700', 'Arial,sans-serif');
  }
  if (tool === 3) {
    const size = 100;
    for (let k = 0; k <= 9; k++) {
      const p = k * size - 450;
      line(-450, p, 450, p, k % 9 ? 2.2 : 3.5, k % 9 ? warm : paper);
      line(p, -450, p, 450, k % 9 ? 2.2 : 3.5, k % 9 ? warm : paper);
    }
    for (const [j, row] of grid.entries())
      for (const [k, n] of row.entries()) {
        const x = (k - 4) * size,
          y = (j - 4) * size;
        text(n, x, y + 3, 54, paper, 'italic 500', 'Arial,sans-serif');
      }
  } else if (tool === 1) {
    for (let i = 1; i <= 8; i++) circle(i * 72, 1.7, '#bcb4a2a0');
    for (let k = 0; k < 16; k++) tick(22.5 * k, 40, 583, 1.8, '#c6bfaba0');
    c.beginPath();
    for (let t = 0; t <= 1440; t++) {
      const v = radial(t, 24 + t * 0.385);
      if (t === 0) c.moveTo(...v);
      else c.lineTo(...v);
    }
    c.strokeStyle = paper;
    c.lineWidth = 6;
    c.stroke();
    for (let k = 0; k < 8; k++) text(k * 45 + '°', ...radial(k * 45, 626), 33);
  } else if (tool === 0) {
    const labels = ['L3', 'L2', 'L1', 'OPEN', 'U1', 'U2', 'U3'];
    for (let i = 0; i < 7; i++) {
      const y = (3 - i) * 156,
        half = Math.sqrt(570 ** 2 - y * y),
        hot = i === o.tier;
      line(-half, y, half, y, hot ? 7 : 3, hot ? accent : paper);
      text(labels[i], -half + 62, y - 44, 40, hot ? accent : paper);
      line(half - 14, y - 18, half - 14, y + 18, 6);
    }
    tick(90, 0, 552);
    tick(270, 0, 552);
    circle(604, 2);
  } else if (tool === 2) {
    for (const rad of [160, 292, 428, 560]) circle(rad, 2);
    for (let i = 0; i < 12; i++) {
      const v = 90 - 30 * i;
      tick(v, 92, 565, 2);
      text(i ? i * 30 : 360, ...radial(v, 613), 35);
    }
    for (const [i, n] of [7, 14, 21, 28, 45, 60, 90, 120, 144, 180, 216, 270, 315, 360].entries()) {
      const v = 90 - n,
        r = [160, 292, 428, 560][i % 4],
        p = radial(v, r);
      circle(13, 8, accent, ...p);
      if (i < 4 || n % 30 !== 0) text(n, ...radial(v, r - 44), 31);
    }
  } else if (tool === 4 || tool === 5) {
    const n = tool === 4 ? 8 : o.divisions;
    for (let i = 0; i <= n; i++) {
      const p = (i * 900) / n - 450,
        strong = i === 0 || i === n;
      const selected = tool === 5 && i === n - o.fraction;
      line(-450, p, 450, p, selected ? 6 : strong ? 4 : 1.9, selected ? accent : strong ? paper : warm);
      line(p, -450, p, 450, strong ? 4 : 1.9, strong ? paper : warm);
    }
    if (tool === 4) {
      ratios.forEach((ratio, i) => {
        const f = 2 ** (i - 3),
          x = 900 * Math.min(1, 1 / f),
          y = 900 * Math.min(1, f);
        line(
          -450,
          sign * 450,
          x - 450,
          sign * (450 - y),
          i === o.ratio ? 8 : 4,
          i === o.ratio ? accent : paper,
        );
        text(
          ratio,
          x - 450 + (x === 900 ? 63 : 0),
          sign * (450 - y - (y === 900 ? 50 : 0)),
          31,
          i === o.ratio ? accent : paper,
        );
      });
    } else {
      line(-450, -450, 450, 450, 4);
      line(-450, 450, 450, -450, 4);
      circle(450, 2);
      text(o.fraction + ' / ' + o.divisions, 0, 540, 48);
    }
  } else {
    circle(506);
    circle(388);
    circle(255);
    for (let i = 1; i <= 9; i++) {
      const p = radial(90 - i * 40, 572);
      const master = letters?.py.root;
      text(master && master > 9 && master % 9 === i ? master : i, ...p, 62);
      tick(90 - i * 40, 50, 510, 1.55, '#988873');
    }
    if (letters)
      for (const [j, arr] of [letters.py.values, letters.ch.values].entries()) {
        let prev: readonly [number, number] | undefined;
        for (const val of arr) {
          const p = radial(90 - 40 * val, j ? 388 : 506);
          const color = j ? paper : accent;
          circle(13, 6, color, ...p);
          if (prev) line(...prev, ...p, 6, color);
          prev = p;
        }
      }
  }
}

// Software fallback for browsers without hardware contexts, also used
// while the renderer streams in. It remains a fully interactive plan view.
export function planar(canvas: HTMLCanvasElement, state: Setting) {
  const c = canvas.getContext('2d');
  if (!c) return;
  canvas.width = canvas.height = 1050;
  const data = document.createElement('canvas');
  data.width = data.height = 1250;
  face(data.getContext('2d')!, state);
  c.translate(525, 525);
  c.scale(0.5, 0.5);
  const { circle, tick } = pen(c);
  for (const [radius, color] of [
    [1000, '#25221f'],
    [989, '#e0d7ca'],
    [957, '#5b5147'],
    [945, '#d4c8b8'],
    [820, '#1b1918'],
    [681, '#080808'],
    [666, '#201f1e'],
  ] as const) {
    c.beginPath();
    c.arc(0, 0, radius, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  circle(669, 3);
  circle(811, 4);
  c.drawImage(data, -1000, -1000, 2000, 2000);
  tick(bearing(state), 40, 778, 10, accent);
  circle(24, 10, accent, ...radial(bearing(state), 776));
  circle(25, 20, '#e4d8c6');
}
