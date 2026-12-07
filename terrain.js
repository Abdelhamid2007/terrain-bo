'use strict';
/* Terrain : sources publiques (OpenStreetMap, Nominatim, Open-Meteo, Esri Wayback), Conservation foncière,
   QR code, prix de référence, dictée vocale. Tout est indicatif et marqué comme tel. */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc,S=()=>T.S;
const AR=()=>{try{return localStorage.getItem('terrain-bo:lang')==='ar'}catch(e){return false}};
const NATIVE=!!T.native,P=n=>NATIVE&&window.Capacitor&&window.Capacitor.Plugins?window.Capacitor.Plugins[n]:null;
const SITE='https://abdelhamid2007.github.io/terrain-bo/';
const enLigne=()=>navigator.onLine!==false;
const auj=()=>new Date().toISOString().slice(0,10);
const fmtD=d=>{try{return new Date(d.length===10?d+'T12:00:00':d).toLocaleDateString(AR()?'ar-MA':'fr-FR',{day:'numeric',month:'long',year:'numeric'})}catch(e){return d}};
const track=e=>T.track&&T.track(e);

/* ---------- Géométrie simple (mètres locaux autour du centre) ---------- */
const centre=f=>{if(!f||!f.geom)return null;const c=T.centroid(f.geom);return {lng:c[0],lat:c[1]}};
const ring=f=>f&&f.geom&&f.geom.type==='Polygon'?f.geom.coordinates[0]:[];
const proj=(c,o)=>[(c[0]-o.lng)*111320*Math.cos(o.lat*Math.PI/180),(c[1]-o.lat)*110540];
const dSeg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy;let t=L?((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L:0;t=Math.max(0,Math.min(1,t));const x=a[0]+t*dx-p[0],y=a[1]+t*dy-p[1];return Math.hypot(x,y)};
const inPoly=(p,R)=>{let c=false;for(let i=0,j=R.length-1;i<R.length;j=i++){const a=R[i],b=R[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const DIRS_FR=['nord','nord-est','est','sud-est','sud','sud-ouest','ouest','nord-ouest'],DIRS_AR=['شمالا','شمال شرق','شرقا','جنوب شرق','جنوبا','جنوب غرب','غربا','شمال غرب'];
const dirIdx=(x,y)=>Math.round(((Math.atan2(x,y)*180/Math.PI+360)%360)/45)%8;

/* ---------- 1. Localisation administrative (Nominatim, OpenStreetMap) ---------- */
const NOMI='https://nominatim.openstreetmap.org';
let nomiDernier=0;
async function nomi(path){const w=1100-(Date.now()-nomiDernier);if(w>0)await new Promise(r=>setTimeout(r,w));nomiDernier=Date.now(); // 1 requête par seconde au plus (règles Nominatim)
  const r=await fetch(NOMI+path+(path.includes('?')?'&':'?')+'accept-language=fr');if(!r.ok)throw new Error('Recherche de lieu indisponible ('+r.status+')');return r.json()}
async function localiser(D,f){const c=centre(f);if(!c)return;
  const j=await nomi(`/reverse?format=jsonv2&zoom=14&addressdetails=1&lat=${c.lat.toFixed(6)}&lon=${c.lng.toFixed(6)}`),a=j.address||{};
  D.admin={region:a.state||'',province:a.state_district||a.county||'',commune:a.city||a.town||a.village||a.municipality||a.city_district||'',quartier:a.suburb||a.hamlet||a.neighbourhood||a.quarter||'',date:auj()}}
async function chercherLieu(q){const j=await nomi(`/search?format=jsonv2&countrycodes=ma&limit=6&q=${encodeURIComponent(q)}`);return j.map(x=>({nom:x.display_name,lat:+x.lat,lng:+x.lon,type:x.type}))}

/* ---------- 2. Altitude et pente (Copernicus DEM 90 m via Open-Meteo) ---------- */
async function relief(D,f){const R=ring(f).slice(0,-1).slice(0,90),c=centre(f);if(!c)return;const pts=[[c.lng,c.lat],...R];
  const r=await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${pts.map(p=>p[1].toFixed(6)).join(',')}&longitude=${pts.map(p=>p[0].toFixed(6)).join(',')}`);
  if(!r.ok)throw new Error('Altitude indisponible ('+r.status+')');const z=(await r.json()).elevation||[];if(!z.length)return;
  const min=Math.min(...z),max=Math.max(...z),moy=z.reduce((a,b)=>a+b,0)/z.length;let dmax=0;
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const a=proj(pts[i],c),b=proj(pts[j],c);dmax=Math.max(dmax,Math.hypot(a[0]-b[0],a[1]-b[1]))}
  D.relief={min:Math.round(min),max:Math.round(max),moy:Math.round(moy),pente:dmax>0?+((max-min)/dmax*100).toFixed(1):0,date:auj()}}

/* ---------- 3. Autour du terrain (Overpass, OpenStreetMap) ---------- */
const OVP=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'];
async function overpass(q){let last;for(const u of OVP){try{const r=await fetch(u,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q)});if(r.ok)return await r.json();last=r.status}catch(e){last=e.message}}
  throw new Error('Les serveurs OpenStreetMap sont saturés ('+last+'). Réessayez dans quelques minutes.')}
const TYPES={highway:{motorway:'Autoroute',trunk:'Route nationale',primary:'Route principale',secondary:'Route régionale',tertiary:'Route provinciale',unclassified:'Route locale',residential:'Rue',service:'Voie de desserte',living_street:'Rue',track:'Piste',path:'Sentier',footway:'Sentier',_:'Voie'},
  waterway:{river:'Oued / rivière',stream:'Chaâba / ruisseau',canal:'Canal / séguia',drain:'Fossé / séguia',ditch:'Fossé / séguia',_:'Cours d’eau'},railway:{rail:'Voie ferrée',_:'Voie ferrée'},
  place:{city:'Ville',town:'Ville',village:'Village / douar',hamlet:'Douar / hameau',isolated_dwelling:'Habitation isolée',locality:'Lieu-dit',suburb:'Quartier',neighbourhood:'Quartier',quarter:'Quartier',_:'Lieu'}};
const TYPES_AR={'Autoroute':'طريق سيار','Route nationale':'طريق وطنية','Route principale':'طريق رئيسية','Route régionale':'طريق جهوية','Route provinciale':'طريق إقليمية','Route locale':'طريق محلية','Rue':'زنقة','Voie de desserte':'ممر','Piste':'مسلك','Sentier':'ممر راجلين','Voie':'طريق',
  'Oued / rivière':'واد','Chaâba / ruisseau':'شعبة','Canal / séguia':'ساقية','Fossé / séguia':'ساقية / خندق','Cours d’eau':'مجرى مائي','Voie ferrée':'سكة حديدية','Ville':'مدينة','Village / douar':'قرية / دوار','Douar / hameau':'دوار','Habitation isolée':'سكن منعزل','Lieu-dit':'مكان','Quartier':'حي','Lieu':'مكان'};
let osmLayer=null;
async function autour(D,f){const c=centre(f);if(!c)return;const R=ring(f).map(p=>proj(p,c)),L=c.lat.toFixed(6),G=c.lng.toFixed(6);
  const q=`[out:json][timeout:25];(way["highway"](around:400,${L},${G});way["waterway"](around:400,${L},${G});way["railway"](around:400,${L},${G}););out tags geom;node["place"](around:4000,${L},${G});out tags;way["building"](around:150,${L},${G});out count;`;
  const j=await overpass(q),items=new Map();let bat=0;const lignes=[];
  for(const e of j.elements||[]){
    if(e.type==='count'){bat=+(e.tags&&(e.tags.ways||e.tags.total))||0;continue}
    const k=['highway','waterway','railway','place'].find(x=>e.tags&&e.tags[x]);if(!k)continue;const tp=TYPES[k][e.tags[k]]||TYPES[k]._;
    const nom=e.tags['name:fr']||e.tags.name||e.tags['name:ar']||'',nomAr=e.tags['name:ar']||'';
    let d=Infinity,dir=0,dedans=false;
    if(e.type==='node'){const p=proj([e.lon,e.lat],c);d=Math.hypot(p[0],p[1]);dir=dirIdx(p[0],p[1])}
    else if(e.geometry){const g=e.geometry.map(x=>proj([x.lon,x.lat],c));lignes.push({k,coords:e.geometry.map(x=>[x.lat,x.lon])});
      for(let i=0;i<g.length;i++){const p=g[i];if(R.length>3&&inPoly(p,R))dedans=true;
        const dd=R.length>3?Math.min(...R.slice(0,-1).map((a,m)=>dSeg(p,a,R[m+1]))):Math.hypot(p[0],p[1]);
        if(dd<d){d=dd;dir=dirIdx(p[0],p[1])}}}
    if(dedans)d=0;const key=tp+'|'+(nom||e.id);const o={t:tp,k,nom,nomAr,d:Math.round(d),dir,dedans};
    if(!items.has(key)||items.get(key).d>o.d)items.set(key,o)}
  const L2=[...items.values()].sort((a,b)=>(a.k==='place')-(b.k==='place')||a.d-b.d);
  D.osm={date:auj(),bat,items:[...L2.filter(x=>x.k!=='place').slice(0,12),...L2.filter(x=>x.k==='place').slice(0,5)]};
  montrerLignes(lignes);return D.osm}
function montrerLignes(lignes){if(!T.map)return;if(osmLayer)T.map.removeLayer(osmLayer);
  osmLayer=L.layerGroup(lignes.map(l=>L.polyline(l.coords,{color:l.k==='waterway'?'#1f6fd1':l.k==='railway'?'#444':'#e08a00',weight:l.k==='highway'?3:4,opacity:.8,dashArray:l.k==='railway'?'6 4':null,interactive:false}))).addTo(T.map)}
const COTES={nord:0,est:2,sud:4,ouest:6};
function coherence(D){const bo=D.bo||{},o=D.osm;if(!o)return [];const out=[];
  for(const [cote,idx] of Object.entries(COTES)){const txt=bo[cote]||'';if(!txt)continue;
    const veutRoute=/طريق|ممر|مسلك|route|chemin|piste|rue|زنقة/i.test(txt),veutEau=/واد|وادي|شعبة|ساقية|oued|chaaba|séguia|seguia|canal/i.test(txt);
    if(!veutRoute&&!veutEau)continue;
    const cand=o.items.filter(x=>(veutRoute?x.k==='highway':x.k==='waterway')&&x.d<=60&&Math.min((x.dir-idx+8)%8,(idx-x.dir+8)%8)<=1).sort((a,b)=>a.d-b.d)[0];
    out.push({cote,ok:!!cand,quoi:veutRoute?'route':'eau',x:cand})}
  return out}
const decrire=(x,ar)=>{const tp=ar?(TYPES_AR[x.t]||x.t):x.t,n=ar?(x.nomAr||x.nom):x.nom;
  const ou=x.dedans?(ar?'يخترق العقار':'traverse le terrain'):x.d<=3?(ar?'ملاصق للعقار '+DIRS_AR[x.dir]:'touche le terrain au '+DIRS_FR[x.dir]):(ar?`على بعد ${x.d} م ${DIRS_AR[x.dir]}`:`à ${x.d} m au ${DIRS_FR[x.dir]}`);
  return `${tp}${n?' « '+n+' »':''} ${ou}`};

/* ---------- 4. Images satellite anciennes (Esri World Imagery Wayback) ---------- */
let wbConf=null,wbLayer=null;
async function wayback(){if(!wbConf){const r=await fetch('https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json');if(!r.ok)throw new Error('Archives satellite indisponibles');
    const j=await r.json(),parAn={};for(const v of Object.values(j)){const m=/(\d{4})-(\d{2})-(\d{2})/.exec(v.itemTitle||'');if(!m)continue;const d=m[0];if(!parAn[m[1]]||parAn[m[1]].d<d)parAn[m[1]]={d,url:v.itemURL}}
    wbConf=Object.values(parAn).sort((a,b)=>a.d<b.d?-1:1)}
  return wbConf}
async function ouvrirWayback(){if(!T.map)return;let list;try{list=await wayback()}catch(e){T.toast(e.message,5000);return}
  let box=$('#wbBox');if(box)box.remove();box=document.createElement('div');box.id='wbBox';box.className='wbbox';
  box.innerHTML=`<b>Images satellite anciennes</b><input type="range" id="wbR" min="0" max="${list.length-1}" value="0" aria-label="Année"><div id="wbD" class="mut"></div>
   <p class="mut" style="margin:4px 0">Version d’archive Esri : la date est celle de la publication, l’image peut être plus ancienne.</p><div class="row"><button class="btn sm" id="wbX">Fermer</button></div>`;
  document.body.appendChild(box);
  const show=i=>{const v=list[i];if(wbLayer)T.map.removeLayer(wbLayer);
    wbLayer=L.tileLayer(v.url.replace('{level}','{z}').replace('{row}','{y}').replace('{col}','{x}'),{maxZoom:20,maxNativeZoom:19,attribution:'Esri World Imagery Wayback '+v.d}).addTo(T.map);
    $('#wbD').textContent=fmtD(v.d)};
  $('#wbR').oninput=e=>show(+e.target.value);show(0);
  $('#wbX').onclick=()=>{if(wbLayer)T.map.removeLayer(wbLayer);wbLayer=null;box.remove()};track('osm')}

/* ---------- 5. Conservation foncière ---------- */
const normAr=s=>String(s||'').replace(/[إأآا]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ًٌٍَُِّْـ]/g,'').replace(/\b(ال|السيد|السيدة|m\.|mme|mr)\b/gi,'').toLowerCase().replace(/[^\p{L}\p{N} ]/gu,' ').split(/\s+/).filter(w=>w.length>1);
function ecartsCF(D){const cf=D.cf,bo=D.bo||{};if(!cf)return [];const out=[];
  const nomsCF=normAr(cf.proprietaires.map(p=>p.nom).join(' ')),nomsBO=normAr(bo.requerant);
  if(nomsBO.length&&nomsCF.length){const com=nomsBO.filter(w=>nomsCF.includes(w)).length;if(com/nomsBO.length<.5)out.push({fr:`Propriétaire différent : BO « ${bo.requerant} », certificat « ${cf.proprietaires.map(p=>p.nom).join(', ')} » (vente, succession ou erreur de lecture ?)`,ar:`المالك مختلف: الجريدة الرسمية «${bo.requerant}»، الشهادة «${cf.proprietaires.map(p=>p.nom).join('، ')}» (بيع، إرث أو خطأ في القراءة؟)`})}
  if(cf.superficie_m2>0&&bo.superficie_m2>0){const d=(cf.superficie_m2-bo.superficie_m2)/bo.superficie_m2*100;if(Math.abs(d)>1)out.push({fr:`Superficie différente : certificat ${T.haACa(cf.superficie_m2)}, BO ${T.haACa(bo.superficie_m2)} (${d>0?'+':''}${d.toFixed(1)} %)`,ar:`المساحة مختلفة: الشهادة ${T.haACa(cf.superficie_m2)}، الجريدة الرسمية ${T.haACa(bo.superficie_m2)} (${d>0?'+':''}${d.toFixed(1)} %)`})}
  if(cf.charges&&cf.charges.length)out.push({fr:`${cf.charges.length} charge(s) inscrite(s) sur le titre : ${cf.charges.map(c=>c.nature).join(', ')}`,ar:`${cf.charges.length} تحمل(ات) مقيدة بالرسم: ${cf.charges.map(c=>c.nature).join('، ')}`});
  const n=s=>String(s||'').replace(/\s/g,'').split('/')[0];
  if(cf.titre&&(bo.titre||D.type==='TF')&&n(cf.titre)!==n(bo.titre||D.numero))out.push({fr:`Numéro de titre différent : certificat ${cf.titre}, dossier ${bo.titre||D.numero}`,ar:`رقم الرسم مختلف: الشهادة ${cf.titre}، الملف ${bo.titre||D.numero}`});
  if(cf.date_certificat){const age=(Date.now()-new Date(cf.date_certificat))/864e5;if(age>90)out.push({fr:`Certificat daté du ${fmtD(cf.date_certificat)} : plus de 3 mois, demandez-en un récent`,ar:`شهادة مؤرخة في ${cf.date_certificat}: أكثر من 3 أشهر، اطلب شهادة حديثة`})}
  return out}

/* ---------- 6. Dictée vocale (français ou darija) ---------- */
async function dicter(lang){
  const sp=P('SpeechRecognition');
  if(sp){try{await sp.requestPermissions()}catch(e){}const a=await sp.available().catch(()=>({available:false}));if(!a.available)throw new Error('Dictée non disponible sur ce téléphone : utilisez le micro du clavier.');
    const r=await sp.start({language:lang,maxResults:1,popup:true,partialResults:false,prompt:'Parlez…'});return (r.matches||[])[0]||''}
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)throw new Error('Dictée non disponible dans ce navigateur : utilisez le micro du clavier.');
  return new Promise((ok,ko)=>{const r=new SR();r.lang=lang;r.interimResults=false;r.maxAlternatives=1;let txt='';
    r.onresult=e=>{txt=[...e.results].map(x=>x[0].transcript).join(' ')};r.onerror=e=>ko(new Error(e.error==='not-allowed'?'Micro refusé : autorisez-le dans les réglages.':'Dictée interrompue ('+e.error+').'));r.onend=()=>ok(txt);r.start()})}

/* ---------- Panneau du dossier ---------- */
const enCours=new Set();
async function auto(D,persist,f,rerender){if(!f||!enLigne())return;const c=centre(f),k=f.id+'@'+c.lat.toFixed(5)+','+c.lng.toFixed(5);if(D.envKey===k)return;
  if(enCours.has(k))return;enCours.add(k);
  try{await Promise.allSettled([localiser(D,f),relief(D,f)]);D.envKey=k;persist();rerender()}finally{enCours.delete(k)}}
window.TBO_terrain={render(D,persist,f){const box=$('#dPlus');if(!box)return;const cf=D.cf,ar=AR();
  const ad=D.admin,rl=D.relief,o=D.osm,coh=coherence(D),ec=ecartsCF(D),pr=D.prix||{},surf=f&&f.geom.type==='Polygon'?T.areaM2(f.geom):(D.bo&&D.bo.superficie_m2)||0;
  box.innerHTML=`<h4 style="margin:14px 0 4px">Infos complémentaires</h4>
  <details class="plus"${ad||rl?'':''}><summary>📍 Localisation et relief</summary>
   ${f?`${ad?`<p>${[ad.commune,ad.province,ad.region].filter(Boolean).map(esc).join(' · ')}${ad.quartier?` <span class="mut">(${esc(ad.quartier)})</span>`:''}</p>`:'<p class="mut">Commune : en attente de réseau.</p>'}
     ${rl?`<p>Altitude ${rl.min===rl.max?rl.moy+' m':rl.min+' à '+rl.max+' m'} · pente estimée ${rl.pente} %</p><p class="mut">Relief issu d’un modèle à 90 m : indicatif, ne remplace pas un levé topographique.</p>`:''}`
     :'<p class="mut">Placez d’abord la parcelle (bornes ou esquisse) pour connaître la commune et l’altitude.</p>'}
   <div class="row"><input id="tLieu" placeholder="Chercher un douar, un lieu-dit…" style="flex:1 1 160px"><button class="btn sm" id="tLieuGo">Chercher</button></div><div id="tLieuR"></div></details>
  <details class="plus"><summary>🗺 Autour du terrain${o?` (${o.items.length})`:''}</summary>
   ${o?`<ul class="osml">${o.items.map(x=>`<li data-noi18n>${esc(decrire(x,ar))}</li>`).join('')}</ul><p class="mut">${o.bat} bâtiment(s) cartographié(s) à moins de 150 m. Données OpenStreetMap du ${esc(fmtD(o.date))}, souvent incomplètes à la campagne.</p>
     ${coh.length?`<ul class="osml">${coh.map(c=>`<li data-noi18n>${c.ok?'✓':'⚠'} ${ar?`الحد ${DIRS_AR[COTES[c.cote]]} (الجريدة الرسمية: ${c.quoi==='route'?'طريق':'مجرى مائي'}): ${c.ok?esc(decrire(c.x,true)):'لا شيء من هذا القبيل على الخريطة في هذه الجهة'}`:`Limite ${c.cote} (BO : ${c.quoi==='route'?'une voie':'un cours d’eau'}) : ${c.ok?esc(decrire(c.x,false)):'rien de tel sur la carte de ce côté'}`}</li>`).join('')}</ul>`:''}`:'<p class="mut">Routes, pistes, oueds, douars et bâtiments proches, d’après OpenStreetMap.</p>'}
   <div class="row">${f?`<button class="btn sm" id="tOsm">${o?'Actualiser':'Voir ce qu’il y a autour'}</button>`:''}<button class="btn sm" id="tWb">🛰 Images satellite anciennes</button></div></details>
  <details class="plus"${cf?' open':''}><summary>🏛 Conservation foncière${cf?' ✓':''}</summary>
   <p class="mut">La Conservation (ANCFCC) n’a pas de service ouvert aux applications : vérifiez sur son site avec votre compte, ou photographiez un certificat de propriété.</p>
   <div class="row"><button class="btn sm" id="tAnc">Vérifier à la Conservation</button><label class="btn sm" style="display:inline-flex;align-items:center;margin:0">📷 Lire un certificat<input type="file" accept="image/*" id="tCf" hidden></label></div>
   <div id="tCfM" class="mut"></div>
   ${cf?`<table class="mini"><tr><th>Titre</th><td dir="auto">${esc(cf.titre||'–')}</td></tr><tr><th>Propriétaire(s)</th><td dir="auto">${cf.proprietaires.map(p=>esc(p.nom)+(p.part?' ('+esc(p.part)+')':'')).join('<br>')||'–'}</td></tr>
     <tr><th>Superficie</th><td dir="auto">${esc(cf.superficie_txt||'–')}</td></tr><tr><th>Charges</th><td dir="auto">${cf.charges.length?cf.charges.map(c=>esc([c.nature,c.beneficiaire,c.montant,c.date].filter(Boolean).join(' · '))).join('<br>'):'Aucune inscrite'}</td></tr>
     <tr><th>Date</th><td>${esc(cf.date_certificat?fmtD(cf.date_certificat):'–')}</td></tr></table>
     ${ec.length?`<ul class="osml warn">${ec.map(x=>`<li data-noi18n>⚠ ${esc(ar?x.ar:x.fr)}</li>`).join('')}</ul>`:'<p>✓ Pas d’écart relevé avec l’avis du BO.</p>'}
     <p class="mut">Lu automatiquement sur la photo le ${esc(fmtD(cf.lu))} : vérifiez sur l’original. <button class="lnk" id="tCfDel">Retirer</button></p>`:''}</details>
  <details class="plus"${pr.min?' open':''}><summary>💰 Prix de référence${pr.min?' ✓':''}</summary>
   <p class="mut">À saisir vous-même à partir de ventes ou d’annonces récentes de la zone. Aucun prix n’est inventé par l’application.</p>
   <div class="row"><input id="tPmin" type="number" inputmode="decimal" min="0" placeholder="Min DH/m²" value="${esc(pr.min||'')}" style="width:110px"><input id="tPmax" type="number" inputmode="decimal" min="0" placeholder="Max DH/m²" value="${esc(pr.max||'')}" style="width:110px"></div>
   <input id="tPsrc" placeholder="Source (ex. 3 annonces, vente voisine de 2025)" value="${esc(pr.source||'')}" style="margin-top:6px">
   ${pr.min&&surf?`<p>Estimation indicative : <b>${Math.round(pr.min*surf).toLocaleString('fr-FR')}${pr.max&&pr.max!=pr.min?' à '+Math.round(pr.max*surf).toLocaleString('fr-FR'):''} DH</b> pour ${Math.round(surf).toLocaleString('fr-FR')} m².</p>`:''}
   <div class="row"><button class="btn sm" id="tPweb">Voir des annonces sur Internet</button></div></details>
  <details class="plus"${D.observations?' open':''}><summary>🎤 Observations de terrain</summary>
   <textarea id="tObs" rows="3" placeholder="Accès, clôture, constructions, voisins, eau, électricité…">${esc(D.observations||'')}</textarea>
   <div class="row"><button class="btn sm" id="tMic">🎤 Dicter</button><select id="tMicL" style="width:auto" aria-label="Langue de la dictée"><option value="fr-FR">Français</option><option value="ar-MA" ${(localStorage.getItem('terrain-bo:dicteeLang')||'')==='ar-MA'?'selected':''} data-noi18n>الدارجة / العربية</option></select></div></details>`;
  const rerender=()=>{if($('#dPlus')===box)this.render(D,persist,f)};
  auto(D,persist,f,rerender);
  /* Lieu */
  $('#tLieuGo').onclick=async()=>{const q=$('#tLieu').value.trim();if(!q)return;const out=$('#tLieuR');out.textContent='Recherche…';
    try{const L2=await chercherLieu(q);out.innerHTML=L2.length?L2.map((x,i)=>`<button class="lnk lieu" data-i="${i}">${esc(x.nom)}</button>`).join(''):'<p class="mut">Aucun lieu trouvé. Essayez une autre orthographe (en français ou en arabe).</p>';
      out.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const x=L2[+b.dataset.i];$('#formModal')&&$('#formModal').classList.remove('open');T.map.setView([x.lat,x.lng],16);
        L.marker([x.lat,x.lng]).addTo(T.map).bindPopup(esc(x.nom)).openPopup();T.toast('Carte placée sur le lieu trouvé. Vous pouvez y poser une esquisse.')})}
    catch(e){out.textContent=e.message}};
  $('#tLieu').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#tLieuGo').click()}};
  /* Autour */
  if($('#tOsm'))$('#tOsm').onclick=async e=>{const b=e.target;b.disabled=true;b.textContent='Recherche autour du terrain…';
    try{await autour(D,f);persist();track('osm');rerender()}catch(err){T.toast(err.message,6000);b.disabled=false;b.textContent='Réessayer'}};
  $('#tWb').onclick=()=>{$('#formModal')&&$('#formModal').classList.remove('open');ouvrirWayback()};
  /* Conservation */
  $('#tAnc').onclick=async()=>{const n=(D.bo&&D.bo.titre)||D.numero;try{await navigator.clipboard.writeText(n)}catch(e){}
    window.open('https://www.ancfcc.gov.ma/','_blank','noopener');T.toast('Numéro '+n+' copié. Connectez-vous aux e-services de l’ANCFCC et collez-le.',7000)};
  $('#tCf').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;const m=$('#tCfM');
    if(!window.TBO_lireCertificat){m.textContent='Agent intelligent indisponible.';return}
    m.textContent='L’agent intelligent lit le certificat… (20 à 60 secondes)';
    try{const d=await window.TBO_lireCertificat(file);d.lu=new Date().toISOString();D.cf=d;persist();rerender();
      T.toast('Certificat lu'+(d.lisibilite==='faible'?' (photo peu lisible : vérifiez tout)':'')+'. Vérifiez chaque information.',6000)}
    catch(err){m.textContent=err.message}};
  if($('#tCfDel'))$('#tCfDel').onclick=()=>{delete D.cf;persist();rerender()};
  /* Prix */
  const savePrix=()=>{const a=parseFloat($('#tPmin').value),b=parseFloat($('#tPmax').value),s=$('#tPsrc').value.trim();
    D.prix=a>0?{min:a,max:b>0?b:a,source:s,date:auj()}:null;if(!D.prix)delete D.prix;persist();rerender()};
  ['#tPmin','#tPmax','#tPsrc'].forEach(s=>$(s).onchange=savePrix);
  $('#tPweb').onclick=()=>{const lieu=(ad&&(ad.commune||ad.province))||(D.bo&&D.bo.situation)||'';window.open('https://www.google.com/search?q='+encodeURIComponent('terrain à vendre '+lieu+' prix m²'),'_blank','noopener')};
  /* Observations + dictée */
  $('#tObs').onchange=e=>{D.observations=e.target.value.trim();persist()};
  $('#tMicL').onchange=e=>localStorage.setItem('terrain-bo:dicteeLang',e.target.value);
  $('#tMic').onclick=async e=>{const b=e.target;b.disabled=true;b.textContent='🎤 Parlez…';
    try{const t=await dicter($('#tMicL').value);if(t){const ta=$('#tObs');ta.value=(ta.value?ta.value.trim()+'\n':'')+t;D.observations=ta.value.trim();persist();track('vocal')}else T.toast('Rien entendu, réessayez.')}
    catch(err){T.toast(err.message,6000)}finally{b.disabled=false;b.textContent='🎤 Dicter'}}}};

/* ---------- PDF : sections, préparation et QR code ---------- */
window.TBO_pdfPrep=async D=>{const f=S().features.find(x=>x.id===D.featureId);if(!f||!enLigne())return;const c=centre(f),k=f.id+'@'+c.lat.toFixed(5)+','+c.lng.toFixed(5);if(D.envKey===k)return;
  await Promise.race([Promise.allSettled([localiser(D,f),relief(D,f)]).then(()=>{D.envKey=k;window.TBO_dos&&TBO_dos.persist()}),new Promise(r=>setTimeout(r,8000))])};
window.TBO_pdfCF=(L,D,bo)=>{const cf=D.cf;if(!cf)return '';const ar=L==='ar',ec=ecartsCF(D),r=(k,v)=>`<tr><th>${k}</th><td dir="auto">${v}</td></tr>`;
  return `<h4>${ar?'الوضعية بالمحافظة العقارية (شهادة الملكية)':'Situation à la Conservation foncière (certificat de propriété)'}</h4><table class="dp-t">
   ${r(ar?'الرسم العقاري':'Titre foncier',esc(cf.titre||'–'))}${r(ar?'الملك المسمى':'Propriété dite',esc(cf.propriete||'–'))}
   ${r(ar?'المالك(ون)':'Propriétaire(s)',cf.proprietaires.map(p=>esc(p.nom)+(p.part?' ('+esc(p.part)+')':'')).join('<br>')||'–')}${r(ar?'المساحة':'Superficie',esc(cf.superficie_txt||'–'))}
   ${r(ar?'التحملات والرهون':'Charges et hypothèques',cf.charges.length?cf.charges.map(c=>esc([c.nature,c.beneficiaire,c.montant,c.date].filter(Boolean).join(' · '))).join('<br>'):(ar?'لا شيء مقيد':'Aucune inscrite'))}
   ${r(ar?'تاريخ الشهادة':'Date du certificat',esc(cf.date_certificat||'–'))}${r(ar?'المحافظة':'Conservation',esc(cf.conservation||'–'))}</table>
   ${ec.length?`<p class="dp-av"><b>${ar?'فروق مع الجريدة الرسمية:':'Écarts avec le Bulletin Officiel :'}</b></p><ul>${ec.map(x=>`<li>${esc(ar?x.ar:x.fr)}</li>`).join('')}</ul>`:`<p class="dp-av">${ar?'لا فرق ملحوظ مع إعلان الجريدة الرسمية.':'Aucun écart relevé avec l’avis du BO.'}</p>`}
   <p class="dp-av">${ar?'قُرئت آليا من صورة الشهادة: يتعين التحقق من الأصل.':'Lu automatiquement sur une photo du certificat : à vérifier sur l’original.'}</p>`};
window.TBO_pdfEnv=(L,D,f)=>{const ar=L==='ar',ad=D.admin,rl=D.relief,o=D.osm,pr=D.prix,coh=coherence(D);if(!ad&&!rl&&!o&&!pr)return '';
  const surf=f&&f.geom.type==='Polygon'?T.areaM2(f.geom):(D.bo&&D.bo.superficie_m2)||0,rows=[],r=(k,v)=>rows.push(`<tr><th>${k}</th><td dir="auto">${v}</td></tr>`);
  if(ad)r(ar?'الموقع الإداري':'Localisation administrative',esc([ad.commune,ad.province,ad.region].filter(Boolean).join(' · ')));
  if(rl){r(ar?'الارتفاع':'Altitude',`<span dir="ltr">${rl.min===rl.max?rl.moy+' m':rl.min+' – '+rl.max+' m'}</span>`);r(ar?'الانحدار التقديري':'Pente estimée',`<span dir="ltr">${rl.pente} %</span>`)}
  if(o){r(ar?'المحيط (OpenStreetMap)':'Autour du terrain (OpenStreetMap)',o.items.slice(0,10).map(x=>esc(decrire(x,ar))).join('<br>')||'–');r(ar?'بنايات على بعد أقل من 150 م':'Bâtiments à moins de 150 m',String(o.bat));
    if(coh.length)r(ar?'مقارنة الحدود':'Contrôle des limites',coh.map(c=>{const cote=ar?DIRS_AR[COTES[c.cote]]:c.cote;return (c.ok?'✓ ':'⚠ ')+(ar?`الحد ${cote}: `:`Limite ${cote} : `)+(c.ok?esc(decrire(c.x,ar)):(ar?'لا يظهر على الخريطة':'non visible sur la carte'))}).join('<br>'))}
  if(pr&&pr.min)r(ar?'الثمن المرجعي (إرشادي)':'Prix de référence (indicatif)',`<span dir="ltr">${pr.min}${pr.max!=pr.min?' – '+pr.max:''} DH/m²</span>${surf?` → <span dir="ltr">${Math.round(pr.min*surf).toLocaleString('fr-FR')}${pr.max!=pr.min?' – '+Math.round(pr.max*surf).toLocaleString('fr-FR'):''} DH</span>`:''}${pr.source?'<br>'+(ar?'المصدر: ':'Source : ')+esc(pr.source):''}`);
  return `<h4>${ar?'محيط العقار (مصادر عمومية، إرشادي)':'Environnement du terrain (sources publiques, indicatif)'}</h4><table class="dp-t">${rows.join('')}</table>
   <p class="dp-av">${ar?'المصادر: © مساهمو OpenStreetMap (ODbL)، نموذج الارتفاع Copernicus DEM 90 م (Open-Meteo). الثمن أدخله المستعمل.':'Sources : © contributeurs OpenStreetMap (ODbL), modèle de terrain Copernicus DEM 90 m (Open-Meteo). Prix saisi par l’utilisateur.'}</p>`};
window.TBO_qr=(D,f,L)=>{if(!window.qrcode)return '';const c=centre(f),u=new URLSearchParams({q:D.numero});if(D.region)u.set('r',D.region);if(c)u.set('ll',c.lat.toFixed(6)+','+c.lng.toFixed(6));
  try{const q=qrcode(0,'M');q.addData(SITE+'?'+u.toString());q.make();
    return `<div class="dp-qr">${q.createSvgTag({cellSize:2,margin:0,scalable:true})}<span>${L==='ar'?'امسح: الإعلان والموقع':'Scanner : avis BO et position'}</span></div>`}catch(e){return ''}};

/* ---------- Lien d'un QR code : ?q=numéro&r=région&ll=lat,lng ---------- */
(()=>{const u=new URLSearchParams(location.search),q=u.get('q'),ll=u.get('ll'),r=u.get('r');if(!q&&!ll)return;
  history.replaceState(null,'',location.pathname);
  setTimeout(()=>{if(ll&&T.map){const [a,b]=ll.split(',').map(Number);if(isFinite(a)&&isFinite(b)){T.map.setView([a,b],17);L.marker([a,b]).addTo(T.map).bindPopup('Position du terrain'+(q?' '+esc(q):'')).openPopup()}}
    if(q&&$('#qId')){$('#qId').value=q;if(r&&$('#qReg'))$('#qReg').value=r;track('qr');const f=$('#qForm');f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{cancelable:true}))}},900)})();
}
