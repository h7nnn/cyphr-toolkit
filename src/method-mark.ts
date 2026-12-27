// Shared 40-unit engraving grid for the strip, palette and method directory.
const repeat = (count: number, draw: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('');
const path = (d: string) => `<path d="${d}"/>`;
const circle = (r: number) => `<circle r="${r}"/>`;
const pin = (x = 0, y = 0, r = 1.8) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const polar = (degrees: number, r: number) => {
  const t = (degrees * Math.PI) / 180;
  return [+(r * Math.cos(t)).toFixed(2), +(r * Math.sin(t)).toFixed(2)] as const;
};
const polygon = (n: number, step = 1, r = 16, turn = -90) =>
  path(
    'M' +
      Array.from({ length: n }, (_, k) => polar(turn + (k * 360 * step) / n, r)).join('L') +
      'Z',
  );
const spokes = (n: number, start: number, end: number) =>
  repeat(n, (k) => path(`M${polar((360 * k) / n, start)}L${polar((360 * k) / n, end)}`));
const grid = (n: number) =>
  repeat(n - 1, (i) => {
    const a = -15 + (30 * (i + 1)) / n;
    return path(`M-15 ${a}H15M${a} -15V15`);
  });
const frame = path('M-15 -15H15V15H-15Z');
const spiral = path('M0 0H4V-4H-4V4H8V-8H-8V8H12V-12H-12V12H16V-16H-16V16H16');
const orbit = (count: number, ratio: number) =>
  repeat(count, (i) => `<ellipse rx="17" ry="${ratio}" transform="rotate(${(180 * i) / count})"/>`);
const rays = repeat(9, (i) =>
  path(
    'M-14 14L' +
      polar(-90 + i * 11.25, 29)
        .map((v, j) => v + (j ? 14 : -14))
        .join(' '),
  ),
);
const steps = path('M-16 11H-8V5H0V-3H8V-12H16');
const wave = path('M-17 11L-8 -5L-1 5L10 -13L17 -4');
const clock = circle(15) + spokes(12, 12, 15) + path('M0 -8V0L7 4') + pin();
const box = path('M0 -17L15 -8.5V8.5L0 17L-15 8.5V-8.5ZM-15 -8.5L0 0L15 -8.5M0 0V17');
const marks: Record<string, string> = {
  golden:
    repeat(
      5,
      (i) => `<ellipse cy="${i * 5 - 10}" rx="${i === 0 || i === 4 ? 11 : 15}" ry="5.5"/>`,
    ) +
    path('M0 -17V17') +
    pin(0, 0, 2.8),
  vibration: orbit(7, 6.4) + pin(),
  reversal:
    circle(10) +
    path(
      'M-16 0A16 16 0 0 1 13 -9L8 -10M13 -9L14 -15M16 0A16 16 0 0 1 -13 9L-8 10M-13 9L-14 15M0 -7V0L6 4',
    ) +
    pin(),
  sq9: spiral + pin(),
  angles:
    rays +
    repeat(4, (i) => path(`M-14 ${7 - 7 * i}A${7 + 7 * i} ${7 + 7 * i} 0 0 1 ${-7 + 7 * i} 14`)) +
    pin(-14, 14, 2.5),
  fanbox: box + path('M0 -17V0L-15 8.5M0 0L15 8.5M0 -17L-15 8.5L15 8.5ZM0 17L-15 -8.5H15Z'),
  numerology:
    polygon(9, 2, 15) + polygon(9, 4, 15) + repeat(9, (i) => pin(...polar(i * 40 - 90, 15), 2)),
  rotation:
    circle(16) +
    polygon(4, 1, 13, 45) +
    path('M-9 9L9 -9M0 0H16M11 0A11 11 0 0 0 8 -8') +
    pin(9, -9),
  fan: rays + path('M-14 14L15 -15') + pin(-14, 14),
  hex: polygon(6) + polygon(6, 1, 9) + spokes(6, 0, 16),
  sq12: polygon(12) + polygon(4) + polygon(4, 1, 16, -60) + polygon(4, 1, 16, -30),
  sq5: polygon(5) + polygon(5, 2),
  oct: polygon(8) + polygon(8, 3),
  sqr: steps + path('M-16 16Q-16 -12 16 -16'),
  range: path('M-16 12H16M-16 -12H16M0 12V-12M-5 -7L0 -12L5 -7M-5 7L0 12L5 7'),
  half: frame + path('M-15 0H15M-15 15L15 -15') + pin(),
  wheel: circle(16) + circle(12) + spokes(12, 5, 16) + circle(5),
  'scale-lens': circle(14) + grid(3) + path('M10 10L17 17'),
  compare: wave + path('M-16 -8L-9 7L0 -9L15 8'),
  extremes: wave + path('M-16 -13H16M-16 11H16') + pin(10, -13),
  'square-grid': frame + grid(4) + path('M-15 -15L15 15M-15 15L15 -15'),
  doctrine: circle(16) + polygon(3) + polygon(4, 1, 16, 45),
  count: clock,
  perm: frame + grid(3) + circle(15),
  mass: wave + path('M-14 -13V14M-7 -13V14M0 -13V14M7 -13V14M14 -13V14'),
  qt: circle(16) + spokes(4, 0, 16) + pin(11, -11),
  cyc: circle(16) + circle(11) + circle(6) + path('M0 0L13 -10'),
  dz: circle(15) + path('M0 0L-12 -9M0 0V-15M0 0H15M0 0V15') + pin(),
  sync: orbit(2, 9) + pin(),
  em: circle(16) + polygon(3) + polygon(4),
  fibtime:
    [0, 2, 5, 10, 18, 31].map((x) => path('M' + (x - 15) + ' -14V14')).join('') + path('M-16 0H16'),
  'year-fractions': circle(16) + spokes(12, 5, 16) + pin(),
  pts: frame + path('M-15 15L15 -15M-15 0H0V15') + pin(),
  bt: wave + path('M-15 0A15 15 0 1 0 0 -15H-6M-1 -10L-6 -15L-1 -19'),
  pst: grid(2) + path('M-16 15L15 -16') + circle(14),
  tpe: frame + path('M-15 15L15 -15M-15 5H5V15M-15 -5H-5V15'),
  sq144: frame + grid(6),
  backtest: steps + circle(15),
  conf: orbit(3, 8) + pin(),
  grid: frame + polygon(4, 1, 15) + grid(2),
  heat: repeat(16, (i) =>
    pin(((i % 4) - 1.5) * 8, (Math.floor(i / 4) - 1.5) * 8, i % 5 === 0 ? 3 : 1.5),
  ),
  alert: wave + path('M-16 -8H16M-16 6H16') + pin(10, -13),
  swing: wave + pin(-8, -5) + pin(-1, 5) + pin(10, -13),
  'ohlc-swing': wave + path('M-8 -14V10M-1 -5V15M10 -18V4'),
  overbalance: wave + path('M-16 -6H16M-1 -6V5'),
  lm: steps + path('M-14 15L15 -16'),
  'period-range-chart': frame + path('M-15 -6H15M-15 7H15M-5 -15V15M8 -15V15'),
  'three-point-chart': steps + pin(-8, 5) + pin(0, -3) + pin(8, -12),
  'prior-extreme-retests':
    path('M-16 -9H16M-16 12L-10 -9L0 7L10 -9L16 10') + pin(-10, -9) + pin(10, -9),
  'volume-range': path('M-14 -4V14M-7 3V14M0 -1V14M7 -13V14M14 -7V14M-16 14H16'),
  'relative-strength': wave + path('M-17 1L-9 8L2 -5L16 8'),
  'campaign-comparison': steps + path('M-16 -10H-9V-2H-1V4H9V12H16'),
  'close-balance': path('M0 -16V16M-9 -10H9V9H-9ZM-17 -3H17') + pin(9, -3),
  'seasonal-extremes': circle(16) + spokes(12, 10, 16) + polygon(6, 1, 10) + pin(-8, 5),
};
export function methodMark(id: string) {
  if (!Object.hasOwn(marks, id)) return '';
  return `<svg class="sv-symbol" aria-hidden="true" viewBox="-20 -20 40 40" stroke-linecap="round" stroke-linejoin="round">${marks[id]}</svg>`;
}
