'use strict';
/* Outils : fichiers et partage, vrai PDF, exports DXF / KML, photos géolocalisées des bornes */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc,S=()=>T.S;
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const P=n=>NATIVE&&window.Capacitor.Plugins?window.Capacitor.Plugins[n]:null;
T.native=NATIVE;document.body.classList.toggle('native',NATIVE);

/* ---------- Enregistrer ou partager un fichier ---------- */
const b64=blob=>new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>ko(r.error);r.readAsDataURL(blob)});
async function saveFile(name,blob,{share=false,title=''}={}){
  if(NATIVE&&P('Filesystem')&&P('Share')){
    const w=await P('Filesystem').writeFile({path:name,data:await b64(blob),directory:'CACHE'});
    try{await P('Share').share({title:title||name,files:[w.uri],dialogTitle:title||name})}catch(e){if(!/cancel/i.test(String(e&&e.message)))throw e}
    return}
  const file=new File([blob],name,{type:blob.type||'application/octet-stream'});
  if(share&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:title||name});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  T.toast(share?'Partage direct indisponible sur ce navigateur : le fichier '+name+' est téléchargé, envoyez-le depuis vos Téléchargements.':'Fichier '+name+' téléchargé.',6000)}
window.TBO_saveFile=saveFile;

/* ---------- Vrai fichier PDF (et partage WhatsApp / e-mail) ---------- */
const loadJs=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>ko(new Error('Module PDF introuvable : vérifiez Internet une première fois.'));document.head.appendChild(s)});
let libs=null;
const loadPdf=()=>libs||(libs=Promise.all([window.html2canvas||loadJs('lib/html2canvas.min.js'),window.jspdf||loadJs('lib/jspdf.umd.min.js')]).catch(e=>{libs=null;throw e}));
/* Rendu de l'aperçu en image, puis découpe en pages A4 aux limites des lignes, titres et blocs (jamais au milieu du plan) */
const PFMT={A4:[210,297],A3:[297,420],A5:[148,210],Letter:[215.9,279.4],Legal:[215.9,355.6]};
const fmtDoc=()=>{const v=(localStorage.getItem('terrain-bo:pdfFmt')||'A4-portrait').split('-');let [w,h]=PFMT[v[0]]||PFMT.A4;if(v[1]==='paysage')[w,h]=[h,w];return {w,h,nom:v[0],or:v[1]||'portrait'}};
function pageCss(){const f=fmtDoc();let st=document.getElementById('pageSize');if(!st){st=document.createElement('style');st.id='pageSize';document.head.appendChild(st)}
  st.textContent=`@page{size:${f.w}mm ${f.h}mm;margin:10mm}`}
async function pdfBlob(){await loadPdf();const orig=$('#note'),wrap=document.createElement('div'),FM=fmtDoc(),WPX=Math.round((FM.w-20)*4);
  wrap.style.cssText='position:absolute;left:0;top:0;width:'+WPX+'px;z-index:-1;pointer-events:none';
  const c=orig.cloneNode(true);c.classList.add('topdf');c.style.setProperty('width',WPX+'px','important');c.style.setProperty('--planmax',Math.round((FM.h-20)*4*.62)+'px');orig.id='note-orig';wrap.appendChild(c);document.body.appendChild(wrap);
  try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;
    const W=c.offsetWidth,H=c.scrollHeight,t0=c.getBoundingClientRect().top,rel=e=>Math.round(e.getBoundingClientRect().top-t0);
    const MX=10,MY=10,PW=FM.w-2*MX,PH=FM.h-2*MY,pageH=Math.floor(W*PH/PW);
    const forced=[...c.querySelectorAll('.dp + .dp, .dp h3.pb')].map(rel).filter(y=>y>0).sort((a,b)=>a-b);
    const cands=[...new Set([...c.querySelectorAll('h1,h2,h3,h4,p,tr,li,figure,table,.dp-plan,.dp-esq,.legal,.credit,.dp>div,.dp-ph,.frise li')].map(rel))].filter(y=>y>0).sort((a,b)=>a-b);
    const heads=[...c.querySelectorAll('h2,h3,h4,.dp-t tr:first-child')].map(rel);
    const ok=v=>!heads.some(h=>v>h&&v<=h+70);
    const pages=[];let y=0;
    while(y<H-4){let end=Math.min(y+pageH,H);const f=forced.find(v=>v>y+5&&v<end);
      if(f)end=f;else if(end<H){const k=cands.filter(v=>v>y+pageH*.35&&v<=end&&ok(v)).pop();if(k)end=k}
      pages.push([y,end]);y=end}
    const cv=await window.html2canvas(c,{scale:2,useCORS:true,backgroundColor:'#ffffff',logging:false,windowWidth:Math.max(820,W+60),width:W,height:H,scrollX:0,scrollY:0});
    const k=cv.width/W,pdf=new window.jspdf.jsPDF({unit:'mm',format:[FM.w,FM.h],orientation:FM.w>FM.h?'landscape':'portrait',compress:true});
    pages.forEach(([a,b],i)=>{const sc=document.createElement('canvas');sc.width=cv.width;sc.height=Math.max(1,Math.round((b-a)*k));
      const g=sc.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,sc.width,sc.height);g.drawImage(cv,0,Math.round(a*k),cv.width,sc.height,0,0,sc.width,sc.height);
      if(i)pdf.addPage();pdf.addImage(sc.toDataURL('image/jpeg',.9),'JPEG',MX,MY,PW,(b-a)*PW/W);
      pdf.setFontSize(7);pdf.setTextColor(120);pdf.text((i+1)+' / '+pages.length,FM.w-MX,FM.h-4,{align:'right'})});
    return pdf.output('blob')}
  finally{wrap.remove();orig.id='note'}}
const pdfName=()=>(document.title||'terrain-bo').replace(/[^\w\-]+/g,'-').replace(/-+/g,'-')+'.pdf';
async function pdfAction(share){const b=share?$('#sharePdf'):$('#savePdf'),txt=b.textContent;b.disabled=true;b.textContent='Création du PDF…';
  try{const blob=await pdfBlob();await saveFile(pdfName(),blob,{share,title:document.title});T.track&&T.track('export')}
  catch(e){T.toast('PDF impossible : '+e.message,6000)}finally{b.disabled=false;b.textContent=txt}}
$('#printNote').insertAdjacentHTML('beforebegin','<select id="pdfFmt" aria-label="Format de la page" style="width:auto">'+[['A4-portrait','A4 portrait'],['A4-paysage','A4 paysage'],['A3-portrait','A3 portrait'],['A3-paysage','A3 paysage'],['A5-portrait','A5 portrait'],['Letter-portrait','Letter (US)'],['Legal-portrait','Legal (US)']].map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select><button class="btn pri" id="savePdf">Enregistrer le PDF</button><button class="btn" id="sharePdf">Partager</button>');
$('#pdfFmt').value=localStorage.getItem('terrain-bo:pdfFmt')||'A4-portrait';pageCss();
$('#pdfFmt').onchange=e=>{localStorage.setItem('terrain-bo:pdfFmt',e.target.value);pageCss();T.toast('Format du dossier : '+e.target.selectedOptions[0].textContent+'. Pour le plan à l’échelle en grand format (jusqu’à A0), utilisez « Plan à l’échelle » dans le dossier.',6000)};
$('#printNote').classList.remove('pri');$('#printNote').textContent='Imprimer';
$('#savePdf').onclick=()=>pdfAction(false);$('#sharePdf').onclick=()=>pdfAction(true);
window.TBO_pdfBlob=pdfBlob;

/* ---------- Exports DXF (AutoCAD) et KML (Google Earth) ---------- */
window.TBO_export=async(kind,f,D)=>{if(!f){T.toast('Aucune parcelle dans ce dossier');return}
  const pp=T.planParts(f),V=pp.V,esq=!!f.props._esquisse,B=esq?'S':'B',num=(D.numero||'terrain').replace(/\//g,'-'),pre=(D.type==='TF'?'TF-':'Req-')+num;
  if(kind==='dxf'){const L=[];const g=(c,v)=>L.push(String(c),String(v));
    g(999,`Terrain BO - ${pre} - ${T.lambName(pp.z)} (${pp.z}) - ${esq?'ESQUISSE NON BORNEE, SANS VALEUR':'document indicatif'}`);
    g(0,'SECTION');g(2,'ENTITIES');
    g(0,'POLYLINE');g(8,esq?'ESQUISSE':'PARCELLE');g(66,1);g(10,0);g(20,0);g(30,0);g(70,1);
    V.forEach(v=>{g(0,'VERTEX');g(8,esq?'ESQUISSE':'PARCELLE');g(10,v[0].toFixed(3));g(20,v[1].toFixed(3));g(30,0)});g(0,'SEQEND');
    V.forEach((v,i)=>{g(0,'POINT');g(8,'BORNES');g(10,v[0].toFixed(3));g(20,v[1].toFixed(3));g(30,0);
      g(0,'TEXT');g(8,'NUMEROS');g(10,(v[0]+1).toFixed(3));g(20,(v[1]+1).toFixed(3));g(30,0);g(40,2);g(1,B+(i+1))});
    g(0,'ENDSEC');g(0,'EOF');
    await saveFile(pre+'.dxf',new Blob([L.join('\r\n')],{type:'application/dxf'}),{share:NATIVE})}
  else{const ring=f.geom.coordinates[0].map(c=>c[0]+','+c[1]+',0').join(' '),bo=D.bo||{};
    const pm=V.map((v,i)=>{const c=f.geom.coordinates[0][i];return `<Placemark><name>${B}${i+1}</name><description>E ${v[0].toFixed(2)} N ${v[1].toFixed(2)}</description><Point><coordinates>${c[0]},${c[1]},0</coordinates></Point></Placemark>`}).join('');
    const kml=`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(pre)}</name>
<Style id="p"><LineStyle><color>${esq?'ff227ee6':'ff131c8c'}</color><width>3</width></LineStyle><PolyStyle><color>33227ee6</color></PolyStyle></Style>
<Placemark><name>${esc((esq?'Esquisse non bornée – ':'')+(bo.propriete||pre))}</name><description>${esc([bo.requerant,bo.superficie_txt,'Document indicatif – Terrain BO'].filter(Boolean).join(' · '))}</description><styleUrl>#p</styleUrl><Polygon><outerBoundaryIs><LinearRing><coordinates>${ring}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
${pm}</Document></kml>`;
    await saveFile(pre+'.kml',new Blob([kml],{type:'application/vnd.google-earth.kml+xml'}),{share:NATIVE})}
  T.track&&T.track('export')};

/* ---------- Photos géolocalisées (IndexedDB, hors de la mémoire principale) ---------- */
const idb=()=>new Promise((ok,ko)=>{const r=indexedDB.open('terrain-bo-photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const tx=async(mode,fn)=>{const db=await idb();return new Promise((ok,ko)=>{const t=db.transaction('p',mode),st=t.objectStore('p'),r=fn(st);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>ko(t.error)})};
const pGet=k=>tx('readonly',s=>s.get(k)),pPut=(k,v)=>tx('readwrite',s=>s.put(v,k)),pDel=k=>tx('readwrite',s=>s.delete(k));
const pAll=()=>tx('readonly',s=>s.getAllKeys()).then(async keys=>{const o={};for(const k of keys||[])o[k]=await pGet(k);return o});
function shrink(file,max=1280){return new Promise((ok,ko)=>{const u=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.78))};im.onerror=()=>{URL.revokeObjectURL(u);ko(new Error('Photo illisible'))};im.src=u})}
const position=()=>new Promise(ok=>{if(!navigator.geolocation)return ok(null);navigator.geolocation.getCurrentPosition(p=>ok(p.coords),()=>ok(null),{enableHighAccuracy:true,timeout:10000,maximumAge:5000})});
const lieu=ph=>{if(ph.lat==null)return 'position non disponible';const l=T.toLambert(ph.lng,ph.lat);return (l?`E ${l.x.toFixed(1)} · N ${l.y.toFixed(1)}`:`${ph.lat.toFixed(6)}, ${ph.lng.toFixed(6)}`)+(ph.acc?` · ± ${Math.round(ph.acc)} m`:'')};
const quand=s=>new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
window.TBO_photos={
  async render(D,persist,f){const box=$('#dPhotos');if(!box)return;D.photos=D.photos||[];
    const n=f&&f.geom.type==='Polygon'?f.geom.coordinates[0].length-1:4,B=f&&f.props._esquisse?'S':'B';
    box.innerHTML=`<h4 style="margin:12px 0 4px">Photos du terrain (${D.photos.length})</h4>
     <div class="row"><select id="phB" style="width:auto" aria-label="Sujet de la photo"><option>Vue générale</option>${Array.from({length:n},(_,i)=>`<option>${B}${i+1}</option>`).join('')}<option>Construction</option><option>Accès / voisinage</option></select>
     <label class="btn" style="display:inline-flex;align-items:center;margin:0">📷 Prendre une photo<input type="file" accept="image/*" capture="environment" id="phIn" hidden></label></div>
     <p class="mut" style="margin:4px 0">Chaque photo garde la date et la position GPS du téléphone. Elles sont ajoutées au PDF.</p><div class="phs" id="phList"></div>`;
    const list=$('#phList');
    for(const ph of D.photos){const url=await pGet(ph.id).catch(()=>null);if(!url)continue;const d=document.createElement('div');d.className='ph';
      d.innerHTML=`<img src="${url}" alt="${esc(ph.borne)}"><div><b>${esc(ph.borne)}</b><div class="mut">${esc(quand(ph.date))}<br>${esc(lieu(ph))}</div><button class="btn sm" data-phdel="${ph.id}">Supprimer</button></div>`;list.appendChild(d)}
    list.querySelectorAll('[data-phdel]').forEach(b=>b.onclick=async()=>{if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmer';return}
      await pDel(b.dataset.phdel);D.photos=D.photos.filter(p=>p.id!==b.dataset.phdel);persist();this.render(D,persist,f)});
    $('#phIn').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;T.toast('Photo : lecture de la position GPS…',0);
      try{const [url,c]=await Promise.all([shrink(file),position()]);const id='ph'+Date.now().toString(36);
        await pPut(id,url);D.photos.push({id,borne:$('#phB').value,date:new Date().toISOString(),lat:c?c.latitude:null,lng:c?c.longitude:null,acc:c?c.accuracy:null});persist();
        T.toast(c?'Photo enregistrée avec sa position (± '+Math.round(c.accuracy)+' m)':'Photo enregistrée, sans position GPS');this.render(D,persist,f)}
      catch(err){T.toast(err.message,5000)}}},
  async html(D,L){if(!D.photos||!D.photos.length)return '';const ar=L==='ar';let h='<div class="dp-ph">';
    for(const ph of D.photos){const url=await pGet(ph.id).catch(()=>null);if(!url)continue;
      h+=`<figure class="ph"><img src="${url}" alt=""><figcaption><b>${esc(ar&&ph.borne==='Vue générale'?'منظر عام':ph.borne)}</b> · <span dir="ltr">${esc(quand(ph.date))}</span><br><span dir="ltr">${esc(lieu(ph))}</span></figcaption></figure>`}
    return h+'</div>'},
  all:pAll,put:pPut};
}
