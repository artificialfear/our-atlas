// Opens without a signal. Always tries the network first, so updates show up straight away; falls back to the saved copy.
const C='our-atlas-1',FILES=['./','config.js','app.js','assets/earth.webp','assets/relief.webp','assets/regions.json','assets/regions.bin','assets/cities.json','assets/sea.bin','assets/figtree.woff2','assets/shrikhand.woff2','assets/shrikhand-ext.woff2','assets/icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('our-atlas-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;const key=u.origin+u.pathname;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(key,k)))}return r}).catch(()=>caches.match(key).then(r=>r||Response.error())))});
