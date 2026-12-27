import { readdir, lstat } from 'node:fs/promises';
import { join } from 'node:path';

const publicFiles = new Set([
  '404.html', '_headers', 'THIRD-PARTY-NOTICES.txt', 'atelier-bridge.js', 'wireframe.webp', 'manifest.webmanifest', 'icon-32.png', 'icon-192.png', 'icon-512.png',
  'fonts/faces.css', 'fonts/bricolage-grotesque.woff2', 'fonts/inter.woff2',
  'fonts/graticule-symbols.woff2', 'fonts/ibm-plex-mono.woff2', 'fonts/ibm-plex-mono-500.woff2',
  'fonts/instrument-serif-italic.woff2',
  ...['bricolagegrotesque-OFL', 'inter-OFL', 'dejavu-copyright', 'ibmplexmono-OFL',
    'instrumentserif-OFL'].map((name) => 'fonts/licenses/' + name + '.txt'),
]);
const bundleJS = /^assets\/(?:index|meridian|three|live(?:-view|\.worker|-feed|-analysis|-anchor)|study\.worker|evidence(?:-view|\.worker)?|intelligence(?:-engine|-view|\.worker)|method-directory|sourcebook|companions)-[\w-]{8}\.js$/;
const bundleCSS = /^assets\/(?:index|live-view|intelligence-view|evidence-view|sourcebook)-[\w-]{8}\.css$/;

export function permittedFile(name, source = false) {
  return publicFiles.has(name) || (!source && (
    name === 'index.html' || name === 'sw.js' || bundleJS.test(name) || bundleCSS.test(name)
  ));
}

export async function releaseInventory(root, source = false) {
  if (!(await lstat(root)).isDirectory()) throw Error('Invalid release directory.');
  const result = [];
  async function visit(directory = '') {
    for (const entry of await readdir(join(root, directory), { withFileTypes: true })) {
      const name = directory ? directory + '/' + entry.name : entry.name;
      if (entry.isDirectory() && (['fonts', 'fonts/licenses'].includes(name) || (!source && name === 'assets')))
        await visit(name);
      else if (entry.isFile() && permittedFile(name, source)) result.push(name);
      else throw Error('Unexpected release entry: ' + name);
    }
  }
  await visit();
  return result.sort();
}

export function browserPolicy(inlineHash) {
  return [
    "default-src 'none'",
    "script-src " + (inlineHash ? "'sha256-" + inlineHash + "'" : "'self'"),
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src " + (inlineHash ? "" : "'self' ") + "https://api.kraken.com wss://ws.kraken.com wss://api.derivws.com",
    inlineHash ? "worker-src blob:" : "worker-src 'self'",
    "manifest-src 'self'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
  ].join('; ');
}

export function protectHTML(html, policy) {
  const charset = '<meta charset="UTF-8" />';
  if (!html.includes(charset)) throw Error('Missing HTML security policy insertion point.');
  return html.replace(charset, charset + '\n    <meta http-equiv="Content-Security-Policy" content="' + policy + '" />');
}

if (process.argv[2] === '--check-public') await releaseInventory('public', true);
