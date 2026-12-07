// Test de lecture de 22 avis réels du Bulletin Officiel (1931-1949).
// Lancer depuis le dossier du projet :  npm i playwright  puis  node tests/lecture-avis.mjs
// Chaque avis est lu par parseBO (dossier.js) et comparé aux valeurs attendues de tests/attendu.json :
// le texte attendu doit être contenu dans la valeur lue ; "" veut dire « ce champ doit rester vide ».
import { chromium } from 'playwright';
import http from 'http';import fs from 'fs';import path from 'path';import { fileURLToPath } from 'url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const avis=JSON.parse(fs.readFileSync(path.join(root,'tests/avis-reels.json'),'utf8'));
const attendu=JSON.parse(fs.readFileSync(path.join(root,'tests/attendu.json'),'utf8'));
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);
const port=srv.address().port;
const b=await chromium.launch();const p=await b.newPage();
await p.addInitScript(()=>localStorage.setItem('terrain-bo:tutoVu','1'));
const cdn=process.env.CDN_LOCAL; // dossier local avec leaflet.min.js et proj4.js, si cdnjs est inaccessible
await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url();if(!u.includes('cdnjs'))return r.abort();if(cdn)return r.fulfill({path:path.join(cdn,u.split('/').pop())});r.continue()});
await p.goto(`http://localhost:${port}/index.html`);await p.waitForFunction(()=>window.TBO_parseBO);
const lus=await p.evaluate(a=>a.map(x=>window.TBO_parseBO(x.seg)),avis);
await b.close();srv.close();
const norm=s=>String(s??'').replace(/[أإآ]/g,'ا').replace(/\s+/g,' ').trim();
let ok=0,ko=0;
avis.forEach((a,i)=>{const att=attendu[a.num]||{},o=lus[i],errs=[];
  if(o.requisition!==a.num)errs.push(`requisition = « ${o.requisition} »`);
  for(const [k,v] of Object.entries(att)){const got=o[k];
    if(typeof v==='number'){if(Math.abs((got||0)-v)>0.01)errs.push(`${k} = ${got} au lieu de ${v}`)}
    else if(v===''){if(got)errs.push(`${k} devrait être vide, lu « ${got} »`)}
    else if(!norm(got).includes(norm(v)))errs.push(`${k} = « ${got||''} », attendu « ${v} »`)}
  if(errs.length){ko++;console.log(`✗ ${a.num} (${a.id})\n   `+errs.join('\n    '))}else ok++});
console.log(`\n${ok} avis lus correctement sur ${avis.length}.`);
process.exit(ko?1:0);
