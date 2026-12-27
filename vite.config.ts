import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
function inputs(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? inputs(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}
const hash = createHash('sha256');
for (const name of [
  'index.html',
  'CYPHR-Master-Prompt-v8.md',
  'CYPHR-Atlas-Master-Prompt-v2.md',
  'package-lock.json',
  'vite.config.ts',
  'scripts/offline.mjs',
  'scripts/release-files.mjs',
  'scripts/standalone.mjs',
  ...inputs('src'),
  ...inputs('public'),
].sort())
  hash.update(name).update(readFileSync(name));
export default defineConfig({
  base: './',
  appType: 'mpa',
  envPrefix: [],
  define: { __BUILD_ID__: JSON.stringify(hash.digest('hex').slice(0, 16)) },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
        },
      },
    },
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
