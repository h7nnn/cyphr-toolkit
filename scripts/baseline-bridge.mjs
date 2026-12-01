// Build the portable old-origin exporter from the same allowlisted capture code.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const contents = [
  "import {captureLegacy} from './src/legacy-backup.ts'",
  'const backup=captureLegacy(window.localStorage)',
  "const file=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'})",
  'const url=URL.createObjectURL(file)',
  "const download=document.createElement('a')",
  "download.href=url; download.download='cyphr-atelier-local-backup.json'",
  'document.body.append(download); download.click(); download.remove()',
  'setTimeout(()=>URL.revokeObjectURL(url),10000)',
].join('\n');
await build({
  absWorkingDir: root,
  stdin: { contents, resolveDir: root },
  bundle: true,
  format: 'iife',
  target: 'es2020',
  outfile: 'public/atelier-bridge.js',
  legalComments: 'none',
});
