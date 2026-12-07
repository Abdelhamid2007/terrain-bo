const V='terrain-bo-v10';
const SHELL=['./','index.html','app.js?v=10','manifest.webmanifest','icon.svg','dossier.js?v=10','ai.js?v=10','i18n-ar.js?v=10','guide.js?v=10','esquisse.js?v=10','prompts.json','lib/sql-wasm.js','lib/sql-wasm.wasm',
'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
'https://cdnjs.cloudflare.com/ajax/libs/proj4js/2.9.0/proj4.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='tiles').map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=e.request.url;if(e.request.method!=='GET')return;
  if(/tile\.openstreetmap\.org|arcgisonline\.com/.test(u)){ // tuiles : cache d'abord (zones déjà consultées dispo hors ligne)
    e.respondWith(caches.open('tiles').then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok||n.type==='opaque')c.put(e.request,n.clone());return n}))));return}
  e.respondWith(fetch(e.request).then(n=>{if(n.ok&&(u.startsWith(self.location.origin)||u.includes('cdnjs'))){const cl=n.clone();caches.open(V).then(c=>c.put(e.request,cl))}return n}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
