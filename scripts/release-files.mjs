import { readdir, lstat } from 'node:fs/promises';
import { join } from 'node:path';

const publicFiles = new Set([
  '_headers', 'atelier-bridge.js', 'wireframe.webp', 'manifest.webmanifest', 'icon-32.png', 'icon-192.png', 'icon-512.png',
  'fonts/faces.css', 'fonts/archivo-black.woff2', 'fonts/barlow-condensed-700.woff2',
  'fonts/graticule-symbols.woff2', 'fonts/ibm-plex-mono.woff2', 'fonts/ibm-plex-mono-500.woff2',
  'fonts/instrument-sans.woff2', 'fonts/instrument-serif-italic.woff2',
  ...['archivoblack-OFL', 'barlowcondensed-OFL', 'dejavu-copyright', 'ibmplexmono-OFL',
    'instrumentsans-OFL', 'instrumentserif-OFL'].map((name) => 'fonts/licenses/' + name + '.txt'),
]);
const bundleJS = /^assets\/(?:index|study\.worker|evidence(?:-view|\.worker)?|intelligence(?:-view|\.worker)|method-directory|sourcebook)-[\w-]{8}\.js$/;
const bundleCSS = /^assets\/(?:index|intelligence-view|evidence-view|sourcebook)-[\w-]{8}\.css$/;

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
    inlineHash ? "connect-src 'none'" : "connect-src 'self'",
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
