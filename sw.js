const V='terrain-bo-v13';
const SHELL=['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'prompts.json', 'carte.js?v=13', 'app.js?v=13', 'dossier.js?v=13', 'ai.js?v=13', 'i18n-ar.js?v=13', 'esquisse.js?v=13', 'guide.js?v=13', 'outils.js?v=13', 'mobile.js?v=13', 'terrain.js?v=13', 'sync.js?v=13', 'planpdf.js?v=13', 'lib/qrcode.js', 'lib/sql-wasm.js', 'lib/sql-wasm.wasm', 'lib/leaflet.min.css', 'lib/leaflet.min.js', 'lib/proj4.js', 'lib/html2canvas.min.js', 'lib/jspdf.umd.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='tiles').map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=e.request.url;if(e.request.method!=='GET')return;
  if(/tile\.openstreetmap\.org|arcgisonline\.com/.test(u)){ // tuiles : cache d'abord (zones déjà consultées dispo hors ligne)
    e.respondWith(caches.open('tiles').then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok||n.type==='opaque')c.put(e.request,n.clone());return n}))));return}
  e.respondWith(fetch(e.request).then(n=>{if(n.ok&&(u.startsWith(self.location.origin)||u.includes('cdnjs'))){const cl=n.clone();caches.open(V).then(c=>c.put(e.request,cl))}return n}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
