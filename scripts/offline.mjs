import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { browserPolicy, protectHTML, releaseInventory } from './release-files.mjs';
const names = await releaseInventory('dist');
const indexPath = join('dist', 'index.html');
const index = await readFile(indexPath, 'utf8');
if (!index.includes('http-equiv="Content-Security-Policy"'))
  await writeFile(indexPath, protectHTML(index, browserPolicy()));
const files = names.filter((name) => name !== 'sw.js' && name !== '_headers').map((name) => join('dist', name));
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(await readFile(f));
const version = hash.digest('hex').slice(0, 16);
const urls = files.map((f) => './' + f.slice(5));
await writeFile(
  'dist/sw.js',
  `const SCOPE=self.registration.scope;
const PREFIX='cyphr-graticule:'+SCOPE+':';
const CACHE=PREFIX+${JSON.stringify(version)};
const URLS=${JSON.stringify(urls)}.map(p=>new URL(p,SCOPE).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(URLS))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const r=event.request;
 if(r.method!=='GET'||!r.url.startsWith(SCOPE))return;
 const path=new URL(r.url).pathname;
 if(r.mode==='navigate' && [new URL(SCOPE).pathname,new URL('index.html',SCOPE).pathname].includes(path)){event.respondWith(caches.open(CACHE).then(c=>c.match(new URL('index.html',SCOPE).href)).then(v=>v||fetch(r)));return;}
 if(URLS.includes(r.url))event.respondWith(caches.open(CACHE).then(c=>c.match(r)).then(v=>v||fetch(r)));
});`,
);
console.log('Offline manifest:', urls.length, 'local assets, version', version);
