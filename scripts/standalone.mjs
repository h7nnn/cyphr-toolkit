import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { browserPolicy, protectHTML } from './release-files.mjs';
import { resolveConfig } from 'vite';

const output = resolve('release/CYPHR-GRATICULE.html');
const config = await resolveConfig({}, 'build');
const basic = {
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: 'es2022',
  legalComments: 'inline',
  loader: { '.woff2': 'dataurl' },
  define: { ...config.define, 'import.meta.env.PROD': 'false' },
};
const workerSources = {};
for (const name of ['study', 'evidence', 'intelligence', 'live']) {
  const worker = await build({ ...basic, entryPoints: ['src/' + name + '.worker.ts'] });
  workerSources[name] = worker.outputFiles[0].text;
}
const runtime = `const cyphrWorkerSources=${JSON.stringify(workerSources)};const cyphrWorkerURLs=new Map();function cyphrStandaloneWorker(key){if(!cyphrWorkerURLs.has(key))cyphrWorkerURLs.set(key,URL.createObjectURL(new Blob([cyphrWorkerSources[key]],{type:'text/javascript'})));return cyphrWorkerURLs.get(key);}`;
const bundle = await build({
  ...basic,
  entryPoints: ['src/main.ts'],
  outfile: 'graticule.js',
  banner: { js: runtime },
  plugins: [
    {
      name: 'offline-inline-files',
      setup(builder) {
        builder.onLoad({ filter: /[/\\\\]brand\.ts$/ }, async () => {
          const raster = await readFile('public/wireframe.webp');
          const url = 'data:image/webp;base64,' + raster.toString('base64');
          return { contents: 'export const brandImage = ' + JSON.stringify(url), loader: 'js' };
        });
        builder.onLoad(
          { filter: /(?:jobs|evidence-view|intelligence-view|live-view)\.ts$/ },
          async ({ path }) => {
            const original = await readFile(path, 'utf8');
            const contents = original.replace(
              /new URL\('\.\/(study|evidence|intelligence|live)\.worker\.ts', import\.meta\.url\)/g,
              (_, key) => 'cyphrStandaloneWorker(' + JSON.stringify(key) + ')',
            );
            if (original === contents) throw Error('Missing worker entry in ' + path);
            return { contents, loader: 'ts' };
          },
        );
        builder.onResolve({ filter: /\?raw$/ }, (args) => ({
          path: resolve(args.resolveDir, args.path.slice(0, -4)),
          namespace: 'raw-source',
        }));
        builder.onLoad({ filter: /.*/, namespace: 'raw-source' }, async (args) => ({
          contents: await readFile(args.path, 'utf8'),
          loader: 'text',
        }));
      },
    },
  ],
});
const fonts = 'public/fonts';
let fontCss = await readFile(join(fonts, 'faces.css'), 'utf8');
for (const m of [...fontCss.matchAll(/url\(['"]?\.\/([^)'"]+\.woff2)['"]?\)/g)]) {
  const font = await readFile(join(fonts, m[1]));
  fontCss = fontCss.replace(m[0], 'url(data:font/woff2;base64,' + font.toString('base64') + ')');
}
const licenseFiles = (await readdir(join(fonts, 'licenses')))
  .sort()
  .map((f) => join(fonts, 'licenses', f));
licenseFiles.push('public/THIRD-PARTY-NOTICES.txt');
const notices = (
  await Promise.all(licenseFiles.map(async (f) => f + '\n' + (await readFile(f, 'utf8'))))
).join('\n\n');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const icon = (await readFile('public/icon-32.png')).toString('base64');
const js = safe(bundle.outputFiles.find((x) => x.path.endsWith('.js')).text);
const jsHash = createHash('sha256').update(js).digest('base64');
let html = await readFile('index.html', 'utf8');
html = html
  .replace('href="./icon-32.png"', 'href="data:image/png;base64,' + icon + '"')
  .replace(/\s*<link rel="apple-touch-icon"[^>]+>/, '')
  .replace(/\s*<link rel="manifest"[^>]+>/, '')
  .replace(
    '<link rel="stylesheet" href="/fonts/faces.css" />',
    () =>
      '<style>' +
      fontCss +
      '\n' +
      bundle.outputFiles.find((x) => x.path.endsWith('.css')).text +
      '</style>',
  )
  .replace(
    '<script type="module" src="/src/main.ts"></script>',
    () =>
      '<script type="text/plain" id="third-party-notices">' +
      safe(notices) +
      '</script><script>' +
      js +
      '</script>',
  );
await mkdir('release', { recursive: true });
html = protectHTML(html, browserPolicy(jsHash));
await writeFile(output, html);
await writeFile(resolve('release/CYPHR-Preview.html'), html);
console.log('Standalone application', Buffer.byteLength(html), 'bytes');
