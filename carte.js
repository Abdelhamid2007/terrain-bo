'use strict';
/* Carte hors ligne : les tuiles déjà consultées sont gardées sur l'appareil (cache « tiles »)
   et réutilisées sans réseau. Pas de téléchargement de zones à l'avance (règles d'OpenStreetMap). */
(function(){
if(!window.L||!('caches' in window))return;
const MAX=6000;let n=0;
async function tuile(url){const c=await caches.open('tiles');let r=await c.match(url);
  if(!r){r=await fetch(url,{mode:'cors',credentials:'omit'});if(!r.ok)throw new Error(r.status);c.put(url,r.clone()).catch(()=>{});
    if(++n%200===0)c.keys().then(k=>{for(let i=0;i<k.length-MAX;i++)c.delete(k[i])}).catch(()=>{})}
  return r.blob()}
const Cached=L.TileLayer.extend({createTile(coords,done){const img=document.createElement('img'),url=this.getTileUrl(coords);
  img.alt='';img.setAttribute('role','presentation');
  img.onload=()=>{if(img.src.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(img.src),1000);done(null,img)};
  img.onerror=e=>done(e,img);
  tuile(url).then(b=>{img.src=URL.createObjectURL(b)}).catch(()=>{if(navigator.onLine){img.crossOrigin='';img.src=url}else done(new Error('hors ligne'),img)});
  return img}});
L.tileLayer.cache=(url,opt)=>new Cached(url,opt);
window.TBO_tuiles={async compter(){try{return (await (await caches.open('tiles')).keys()).length}catch(e){return 0}},
  async vider(){try{await caches.delete('tiles')}catch(e){}}};
})();
