import { instrument, plot } from './seven-art';
import { names, pretty, type Reading, type Setup } from './seven';
import { intervalLabel } from './live-feed';
import { download } from './html';
import { brandImage } from './brand';

async function image(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
async function vector(markup: string, width: number, height: number, css: string) {
  const svg = markup
    .replace('<svg ', '<svg width="' + width + '" height="' + height + '" ')
    .replace(/<svg [^>]*>/, (s) => s + '<style>' + css + '</style>');
  return image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
}
export async function capture(r: Reading, o: Setup, t: number, reading: string, extras: number[]) {
  if (r.source.market.venue === 'Deriv') throw Error('Use the gold setup export for broker data.');
  const cv = document.createElement('canvas');
  cv.width = 3840;
  cv.height = 2160;
  const g = cv.getContext('2d')!;
  const ink = '#f1f1f2',
    accent = '#c5ff51',
    gray = '#acadb2';
  const css = `svg{fill:none;stroke:#394745;--ink:${ink}}text{stroke:none;fill:${gray};font:12px monospace;dominant-baseline:middle;text-anchor:middle}.axis{text-anchor:start}[data-sv-bar]{stroke:none}.sv-plot .rise{fill:#eceef4;stroke:#eceef4}.sv-plot .fall{fill:#727681;stroke:#727681}.end{text-anchor:end}.rise,.quote rect{fill:${ink};stroke:${ink}}.fall{fill:#758787;stroke:#758787}.quote text,.target text{fill:#06110d}.level,.before,.current,.ghost{stroke-dasharray:4 5}.volume,.faint{opacity:.45}.tint,.wash{fill:${accent};fill-opacity:.08}.mid,.ray,.current{stroke:#819390}.main-ray,.lit,.level{stroke:${accent}}.solid,.target rect{fill:${accent}}text.lit,.raytag{fill:${accent};stroke:none}.number{font-size:7px}.sv-dial text{font-size:8px}.sv-dial .lit:not(text){stroke:#c5ff51;stroke-width:1.45}.sv-plot text.raytag{paint-order:stroke;stroke:#060607;stroke-width:3px}.sv-plot .grid{stroke:#28292c}.sv-dial .thread{stroke:#c5ff51;opacity:.2}`;
  const [chart, dial, bat] = await Promise.all([
    vector(
      plot(r, o, {
        width: 1150,
        height: 475,
        tool: t,
        size: 96,
        focus: false,
        fit: false,
        compare: false,
        extra: extras,
      }),
      2300,
      950,
      css,
    ),
    vector(
      instrument(r, o, t).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '),
      890,
      890,
      css,
    ),
    image(brandImage),
  ]);
  const draw = (
    s: string,
    x: number,
    y: number,
    n: number,
    col = ink,
    f = "'IBM Plex Mono'",
    width = 3500,
  ) => {
    g.font = `500 ${n}px ${f},sans-serif`;
    g.fillStyle = col;
    g.fillText(s, x, y, width);
  };
  const rule = (y: number) => {
    g.fillStyle = '#44504f';
    g.fillRect(140, y, 3560, 2);
  };
  const m = r.source.market;
  g.fillStyle = '#060607';
  g.fillRect(0, 0, 3840, 2160);
  g.drawImage(bat, 126, 85, 205, 116);
  draw('CYPHR TOOLKIT    /    CORE SEVEN', 375, 164, 54);
  draw(
    r.source.demo ? 'SAMPLE  /  SYNTHETIC DATA' : m.venue + '  /  ' + intervalLabel(r.source.minutes),
    2530,
    167,
    46,
    accent,
  );
  rule(256);
  draw(m.symbol + '   ' + intervalLabel(r.source.minutes), 140, 475, 174, ink, "'Bricolage Grotesque'");
  draw(names[t], 2630, 447, 98, accent, "'Bricolage Grotesque'");
  draw(
    'CLOSE   ' +
      pretty(r.last.close, r.dp) +
      '      ' +
      new Date(r.cutoff).toISOString().replace('T', ' ').slice(0, 16) +
      ' UTC',
    145,
    580,
    43,
    gray,
  );
  g.drawImage(chart, 128, 635);
  g.drawImage(dial, 2660, 470);
  draw(
    t === 2
      ? r.when
      : t === 6
        ? r.chars.py.root + ' / ' + r.chars.ch.root
        : r.levels[t]
          ? pretty(r.levels[t]!, r.dp)
          : 'Unavailable',
    2650,
    1515,
    109,
    ink,
    "'IBM Plex Mono'",
    1050,
  );
  rule(1640);
  draw(reading, 142, 1787, 72, ink, "'Bricolage Grotesque'");
  draw(
    `ANCHOR  ${r.price}    /    UNIT  ${r.unit}    /    SCALE  ${r.scale || '—'}    /    ${r.bars} BARS    /    ${r.date}`,
    145,
    1908,
    42,
    accent,
  );
  rule(1970);
  draw('CYPHR  3.0    /    DECISION SUPPORT ONLY', 145, 2075, 39, gray);
  draw('PLATE   0' + (t + 1) + '   /   07', 3080, 2075, 39, gray);
  const blob = await new Promise<Blob | null>((resolve) => cv.toBlob(resolve));
  if (!blob) throw Error('Your device could not encode a 4K image.');
  download('CYPHR-' + m.pair + '-' + names[t].replaceAll(' ', '-') + '.png', blob, 'image/png');
}
