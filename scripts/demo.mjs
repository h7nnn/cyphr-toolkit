import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const exec = promisify(execFile);
const scratch = await mkdtemp(join(tmpdir(), 'graticule-demo-'));
const destination = resolve('proof/graticule-walkthrough.mp4');
const recording = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox'],
});
const clips = [];
try {
  await mkdir('proof', { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  const p = await ctx.newPage();
  const shot = async (caption, seconds = 3) => {
    await p.evaluate(() => document.fonts.ready);
    await p.mouse.move(12, 12);
    const file = 'frame-' + clips.length + '.png';
    await p.screenshot({ path: join(scratch, file) });
    clips.push({ file, caption, seconds });
  };
  const action = (key) =>
    p
      .locator('[data-action="' + key + '"]:visible')
      .last()
      .click();
  const nav = (key) => p.locator('.nav-main [data-screen="' + key + '"]').click();
  const reading = (v) =>
    p.waitForFunction((w) => document.querySelector('#reading')?.textContent === w, v);
  await p.goto('http://127.0.0.1:' + recording.httpServer.address().port);
  await p.locator('#atlas-drawing > svg').waitFor();
  await shot('Gann Intelligence reads the observed daily tape at a chosen bar.', 3.2);
  await p.locator('[data-cursor-step="-1"]').click();
  await shot(
    'An earlier cutoff changes the close, range, confirmed swings and participation.',
    2.8,
  );
  await nav('methods');
  await p.locator('#dir-search').fill('three point');
  await shot('The index finds methods by name, formula and historical alias.', 2.8);
  await nav('workspace');
  await reading('23,603.38');
  await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await ctx.setOffline(true);
  await shot(
    'A synthetic anchor of 23,450 points gives 23,603.38 at +90°. The desk is offline.',
    3.4,
  );
  await action('next');
  await reading('23,641.81');
  await shot(
    'One detent advances to +112.5°. The drawing, selected row, and level move together.',
    3.3,
  );
  await action('inspect');
  await shot(
    'Inspect calculation shows the root displacement, raw level, half-even display, and nearest tick.',
    3.4,
  );
  await p.keyboard.press('Escape');
  await action('view-plan');
  await shot(
    'Plan view keeps the same price and angle. East is zero and positive rotation is counterclockwise.',
    2.8,
  );
  await action('view-table');
  await shot('Table view exposes every integer cell as a coordinate.', 2.4);
  await p.locator('[data-method="fan"]:visible').first().click();
  await reading('23,510.00');
  await shot('On the angle fan, 2.50 points per bar gives 23,510.00 at bar 24.', 3);
  await p.locator('#field-u').fill('5.00');
  await p.locator('#field-u').press('Enter');
  await reading('23,570.00');
  await shot('Change the scale to 5.00. The pinned 1×1 ordinate becomes 23,570.00.', 3);
  await nav('evidence');
  await p.waitForFunction(() => document.querySelector('.ev-value')?.textContent === '−4.2 pp');
  await shot(
    'The method touches 8 of 24 windows. The matched random twin touches 9. The study reports insufficient data.',
    4,
  );
  await nav('workspace');
  await p.locator('[data-method="rotation"]:visible').first().click();
  await action('view-oblique');
  await nav('plate');
  await p.locator('.plate-reading strong').waitFor();
  await shot(
    'Plate carries the construction into print, PNG, CSV, and a checked JSON record that another researcher can reopen.',
    3.8,
  );
  const time = (t) => new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace('.', ',');
  let elapsed = 0;
  const subtitles = clips
    .map((c, i) => {
      const start = elapsed;
      elapsed += c.seconds;
      return i + 1 + '\n' + time(start) + ' --> ' + time(elapsed) + '\n' + c.caption + '\n';
    })
    .join('\n');
  await writeFile(join(scratch, 'captions.srt'), subtitles);
  await writeFile(
    join(scratch, 'frames.txt'),
    clips.map((c) => "file '" + c.file + "'\nduration " + c.seconds).join('\n') +
      "\nfile '" +
      clips.at(-1).file +
      "'\n",
  );
  await exec(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      'frames.txt',
      '-i',
      'captions.srt',
      '-map',
      '0:v',
      '-map',
      '1:s',
      '-vf',
      "fps=24,pad=iw:ih+106:0:0:color=0x141a17,subtitles=captions.srt:force_style='FontName=DejaVu Sans,FontSize=8,Alignment=2,MarginV=6,Outline=0,Shadow=0'",
      '-c:v',
      'libx264',
      '-threads',
      '2',
      '-preset',
      'fast',
      '-crf',
      '19',
      '-pix_fmt',
      'yuv420p',
      '-c:s',
      'mov_text',
      '-metadata:s:s:0',
      'language=eng',
      '-disposition:s:0',
      '0',
      '-t',
      elapsed.toFixed(1),
      '-movflags',
      '+faststart',
      destination,
    ],
    { cwd: scratch },
  );
  console.log('Recorded ' + elapsed.toFixed(1) + ' seconds from the offline production UI.');
} finally {
  await browser.close();
  await new Promise((done) => recording.httpServer.close(done));
  await rm(scratch, { recursive: true, force: true });
}
