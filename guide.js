'use strict';
/* Aide aux débutants : parcours guidé, tutoriel, glossaire, langue, sauvegarde, à propos, statistiques anonymes */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc,S=()=>T.S;
const LS=k=>{try{return localStorage.getItem('terrain-bo:'+k)}catch(e){return null}};
const LSset=(k,v)=>{try{v===null?localStorage.removeItem('terrain-bo:'+k):localStorage.setItem('terrain-bo:'+k,v)}catch(e){}};
const VERSION='14 (décembre 2026)';
const LANG=LS('lang')==='ar'?'ar':'fr';

/* ---------- Langue (FR / AR) ---------- */
const AR=window.TBO_AR||{exact:{},patterns:[]};
const EX=new Map(Object.entries(AR.exact).map(([k,v])=>[k.replace(/\s+/g,' ').trim(),v]));
const PAT=AR.patterns.map(([r,v])=>[new RegExp('^'+r+'$'),v]);
function tr(s){if(LANG!=='ar'||!s)return s;const m=String(s).match(/^(\s*)([\s\S]*?)(\s*)$/),k=m[2].replace(/\s+/g,' ');
  if(!k||!/[A-Za-zÀ-ÿ]/.test(k))return s;
  if(EX.has(k))return m[1]+EX.get(k)+m[3];
  for(const [re,v] of PAT){if(re.test(k))return m[1]+k.replace(re,v)+m[3]}
  return s}
T.tr=tr;T.lang=LANG;
const SKIP='#note,.dp,script,style,textarea,[data-noi18n],.leaflet-control-attribution';
function trNode(root){if(LANG!=='ar')return;
  if(root.nodeType===3){const p=root.parentElement;if(p&&!p.closest(SKIP)){const t=tr(root.data);if(t!==root.data)root.data=t}return}
  if(root.nodeType!==1||root.closest&&root.closest(SKIP))return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode:n=>n.nodeType===1&&n.matches(SKIP)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  let n=root;do{if(n.nodeType===3){const t=tr(n.data);if(t!==n.data)n.data=t}
    else for(const a of ['placeholder','title','aria-label']){const v=n.getAttribute&&n.getAttribute(a);if(v){const t=tr(v);if(t!==v)n.setAttribute(a,t)}}}while(n=w.nextNode())}
if(LANG==='ar'){document.documentElement.lang='ar';document.documentElement.dir='rtl';document.body.classList.add('ar');
  trNode(document.body);
  new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')trNode(m.target);else m.addedNodes.forEach(trNode)}})
    .observe(document.body,{childList:true,subtree:true,characterData:true})}
const setLang=l=>{LSset('lang',l);if(l==='ar')track('langue_ar');location.reload()};

/* ---------- Statistiques anonymes ---------- */
function track(e){if(LS('nostats')==='1')return;const R=window.TBO_relais?window.TBO_relais():'';if(!R)return;
  try{navigator.sendBeacon(R+'/api/stat',JSON.stringify({e}))}catch(_){}}
T.track=track;
if(!sessionStorage.getItem('tbo-open')){sessionStorage.setItem('tbo-open','1');track('ouverture')}

/* ---------- Mode simple / expert ---------- */
const expert=()=>LS('expert')==='1';
document.body.classList.toggle('simple',!expert());

/* ---------- En-tête : logo, langue, aide ---------- */
const head=$('header');
head.querySelector('h1').insertAdjacentHTML('afterbegin','<img src="icon.svg" alt="" class="logo" width="28" height="28">');
$('#menuBtn').insertAdjacentHTML('beforebegin',`<button id="langBtn" class="hbtn" aria-label="${LANG==='ar'?'Passer en français':'التبديل إلى العربية'}" data-noi18n>${LANG==='ar'?'FR':'ع'}</button><button id="helpBtn" class="hbtn" aria-label="Aide">?</button>`);
$('#langBtn').onclick=()=>setLang(LANG==='ar'?'fr':'ar');
$('#helpBtn').onclick=()=>openHelp();
$('#demoBtn').classList.add('demo');if(!LS('essaiFait'))$('#demoBtn').classList.add('pulse');
$('#demoBtn').addEventListener('click',()=>{LSset('essaiFait','1');$('#demoBtn').classList.remove('pulse')});
document.body.insertAdjacentHTML('beforeend',`<div class="modal" id="gModal"><div class="sheet" id="gSheet"></div></div><div class="net" id="netBar" role="status" hidden></div><div class="glpop" id="glPop" role="dialog" hidden></div><div class="tuto" id="tuto" hidden></div>`);
const gOpen=html=>{$('#gSheet').innerHTML=html;$('#gModal').classList.add('open');$('#gSheet').scrollTop=0;glossify($('#gSheet'))};
const gClose=()=>$('#gModal').classList.remove('open');
$('#gModal').addEventListener('click',e=>{if(e.target.id==='gModal')gClose()});

/* ---------- Réseau ---------- */
function net(){const b=$('#netBar');if(navigator.onLine){if(!b.hidden){b.textContent='Connexion rétablie.';b.className='net ok';setTimeout(()=>b.hidden=true,2500)}}
  else{b.hidden=false;b.className='net';b.textContent='Pas de connexion Internet : la recherche au BO et l’agent intelligent sont en pause. Vos dossiers restent enregistrés sur cet appareil.'}}
addEventListener('online',net);addEventListener('offline',net);if(!navigator.onLine)net();

/* ---------- Glossaire ---------- */
const GL=[
 ['requisition',/r[ée]quisitions?/i,'Réquisition','Demande d\'immatriculation d\'un terrain à la Conservation foncière. Tant que le titre n\'est pas établi, le terrain est « en réquisition », avec un numéro (ex. 16360/03).'],
 ['tf',/titres? fonciers?|\bTF\b/i,'Titre foncier','Document définitif de propriété, établi par la Conservation foncière après l\'immatriculation. Il porte un numéro unique.'],
 ['bo',/bulletin officiel|\bBO\b/i,'Bulletin Officiel','Journal officiel du Maroc. Il publie les avis des réquisitions : propriétaire, superficie, limites, pour que les voisins puissent faire opposition.'],
 ['avis',/\bavis\b/i,'Avis','Annonce publiée au Bulletin Officiel pour une réquisition. Elle décrit le terrain et son propriétaire.'],
 ['borne',/bornes?/i,'Borne','Repère posé à chaque angle du terrain. Les bornes sont numérotées B1, B2… dans l\'ordre du tour du terrain.'],
 ['en',/\bE\/N\b|\bE et N\b/,'E / N','Coordonnées d\'une borne en mètres : E (Est, ou X) et N (Nord, ou Y). On les lit sur le plan de bornage ou le plan foncier.'],
 ['lambert',/lambert/i,'Lambert','Système de coordonnées officiel du Maroc, en mètres. Lambert Nord pour le nord du pays, Lambert Sud pour le sud.'],
 ['limites',/limites|riverains?/i,'Limites (riverains)','Ce qui borde le terrain au nord, à l\'est, au sud et à l\'ouest : voisins, routes, oueds…'],
 ['consistance',/consistance/i,'Consistance','Ce qu\'il y a sur le terrain : terrain nu, construction, plantations…'],
 ['surface',/\bha\b.*\ba\b.*\bca\b|superficie/i,'ha a ca','Hectares, ares, centiares. 1 ha = 10 000 m², 1 a = 100 m², 1 ca = 1 m².'],
 ['conservation',/conservation fonci[èe]re/i,'Conservation foncière','Service de l\'ANCFCC qui tient le registre des propriétés d\'une région et délivre les certificats.'],
 ['agent',/agent intelligent/i,'Agent intelligent','Intelligence artificielle intégrée à l\'application. Elle lit les plans de bornage en photo, corrige le texte de l\'avis et rédige la fiche terrain. Son travail est à relire.'],
 ['region',/r[ée]gions?/i,'Région','Choisir la région réduit les résultats : un même numéro existe dans plusieurs villes du Maroc.']];
function glossify(root){if(!root)return;const used=new Set();
  root.querySelectorAll('h3,label,summary').forEach(el=>{if(el.dataset.gld||el.closest(SKIP))return;el.dataset.gld=1;
    const txt=el.textContent;for(const [k,re] of GL){if(used.has(k)||!re.test(txt))continue;used.add(k);
      const b=document.createElement('button');b.type='button';b.className='gl';b.dataset.gl=k;b.textContent='?';b.setAttribute('aria-label',tr('Explication'));el.appendChild(b);break}})}
document.addEventListener('click',e=>{const b=e.target.closest('.gl');const pop=$('#glPop');
  if(!b){if(!e.target.closest('#glPop'))pop.hidden=true;return}e.preventDefault();e.stopPropagation();
  const g=GL.find(x=>x[0]===b.dataset.gl);pop.innerHTML=`<b>${esc(tr(g[2]))}</b><p>${esc(tr(g[3]))}</p><button class="btn sm" type="button">${esc(tr('Compris'))}</button>`;
  pop.hidden=false;pop.querySelector('button').onclick=()=>pop.hidden=true},true);
new MutationObserver(()=>{clearTimeout(glossify.t);glossify.t=setTimeout(()=>glossify($('#formSheet')),60)}).observe($('#formSheet'),{childList:true});

/* ---------- Parcours guidé dans le dossier ---------- */
const STEPS=['Chercher','Choisir l\'avis','Bornes','PDF'];
window.TBO_afterRender=(D,f,persist)=>{const fs=$('#formSheet'),h2=fs.querySelector('h2');if(!h2)return;
  const st=[true,!!D.boTexte,!!f&&!f.props._esquisse,!!D.pdfFait],cur=st.indexOf(false),n=st.filter(Boolean).length;
  const esq=f&&f.props._esquisse;
  const next=cur===2&&esq?'<b>Esquisse placée.</b> Saisissez les vraies bornes quand vous les aurez ; vous pouvez déjà créer le PDF (marqué « esquisse »). <button class="btn sm pri" type="button" data-nx="pdf">Créer le PDF (français + arabe)</button>'
    :cur===1?'<b>Étape suivante :</b> choisissez l\'avis du Bulletin Officiel ci-dessous (ou collez son texte).'
    :cur===2?'<b>Étape suivante :</b> saisissez les bornes du terrain. <button class="btn sm pri" type="button" data-nx="en">Saisir les bornes E/N</button>'
    :cur===3?'<b>Étape suivante :</b> créez le dossier PDF. <button class="btn sm pri" type="button" data-nx="pdf">Créer le PDF (français + arabe)</button>'
    :'<b>Dossier complet.</b> Vous pouvez refaire le PDF, ou demander la fiche terrain à l’agent intelligent.';
  h2.insertAdjacentHTML('afterend',`<div class="steps">${STEPS.map((s,i)=>`<button type="button" class="st${st[i]?' done':''}${i===cur?' cur':''}" data-step="${i}" aria-current="${i===cur?'step':'false'}"><span>${st[i]?'✓':i+1}</span>${s}</button>`).join('')}</div>
    <div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="4" aria-valuenow="${n}"><i style="width:${n*25}%"></i></div><p class="next">${next}</p>`);
  const h3=[...fs.querySelectorAll('h3')];
  fs.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{const i=+b.dataset.step;
    if(i===0){$('#formModal').classList.remove('open');$('#qId').focus();return}
    const t=i===1?h3[0]:i===2?h3[1]:h3[h3.length-1];if(t)t.scrollIntoView({behavior:'smooth',block:'start'})});
  const nx=fs.querySelector('[data-nx]');if(nx)nx.onclick=()=>{const b=fs.querySelector(nx.dataset.nx==='en'?'[data-get=en]':'[data-pdf=both]');if(b)b.click()};
  glossify(fs)};

/* ---------- Tutoriel ---------- */
const ICON={
 bv:'<img src="icon.svg" alt="" width="84" height="84">',
 q:'<svg viewBox="0 0 64 64" width="84" height="84" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><circle cx="27" cy="27" r="16"/><path d="M39 39 54 54"/><path d="M20 27h14"/></svg>',
 a:'<svg viewBox="0 0 64 64" width="84" height="84" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"><path d="M14 6h26l12 12v40H14z"/><path d="M40 6v12h12M22 30h22M22 39h22M22 48h14"/></svg>',
 b:'<svg viewBox="0 0 64 64" width="84" height="84" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"><path d="M12 18 40 10 54 36 38 54 10 44z"/><g fill="currentColor"><circle cx="12" cy="18" r="5"/><circle cx="40" cy="10" r="5"/><circle cx="54" cy="36" r="5"/><circle cx="38" cy="54" r="5"/><circle cx="10" cy="44" r="5"/></g></svg>',
 p:'<svg viewBox="0 0 64 64" width="84" height="84" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"><path d="M14 6h26l12 12v40H14z"/><path d="M40 6v12h12"/><text x="33" y="46" font-size="15" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif">PDF</text></svg>'};
const TUTO=[
 ['bv','Bienvenue dans Terrain BO','Préparez le dossier d\'un terrain en 4 étapes, à partir du Bulletin Officiel. Aucune connaissance technique n\'est nécessaire.'],
 ['q','1. Chercher','Tapez le numéro du titre foncier ou de la réquisition (par exemple 16360), ou le nom du propriétaire. Choisissez la région pour réduire les résultats.'],
 ['a','2. Choisir l\'avis','L\'application trouve l\'avis publié au Bulletin Officiel et lit le propriétaire, la superficie et les limites. Vérifiez ces informations.'],
 ['b','3. Bornes','Tapez les coordonnées E et N de chaque borne (B1, B2…), ou marchez sur le terrain avec le GPS du téléphone.'],
 ['p','4. PDF','Obtenez le dossier en français et en arabe, avec le plan du terrain. L’agent intelligent peut aussi rédiger la fiche terrain.']];
let ti=0;
function tuto(i=0){ti=i;const [ic,t,x]=TUTO[i],last=i===TUTO.length-1,el=$('#tuto');el.hidden=false;
  el.innerHTML=`<div class="tuto-c" role="dialog" aria-modal="true" aria-labelledby="tutoT"><div class="tuto-i">${ICON[ic]}</div><h2 id="tutoT" class="tuto-t">${esc(t)}</h2><p>${esc(x)}</p>
   <div class="dots">${TUTO.map((_,k)=>`<i class="${k===i?'on':''}"></i>`).join('')}</div>
   <div class="row" style="justify-content:center">${last?`<button class="btn pri" id="tuEx">Essayer avec un vrai exemple</button><button class="btn" id="tuGo">Commencer</button>`
     :`${i?'<button class="btn" id="tuPrev">Retour</button>':'<button class="btn" id="tuSkip">Passer</button>'}<button class="btn pri" id="tuNext">Suivant</button>`}</div></div>`;
  const end=()=>{el.hidden=true;LSset('tutoVu','1')};
  if($('#tuNext'))$('#tuNext').onclick=()=>tuto(i+1);if($('#tuPrev'))$('#tuPrev').onclick=()=>tuto(i-1);if($('#tuSkip'))$('#tuSkip').onclick=end;
  if($('#tuGo'))$('#tuGo').onclick=()=>{end();$('#qId').focus()};
  if($('#tuEx'))$('#tuEx').onclick=()=>{end();$('#demoBtn').click()};
  (el.querySelector('.btn.pri')||el.querySelector('.btn')).focus()}
if(!LS('tutoVu')){track('tuto');setTimeout(()=>tuto(0),400)}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#tuto').hidden){$('#tuto').hidden=true;LSset('tutoVu','1')}else if($('#gModal').classList.contains('open'))gClose()}});

/* ---------- Sauvegarde ---------- */
const nDossiers=()=>Object.keys(S().dossiers||{}).length,nTerrains=()=>(S().features||[]).length;
async function sauver(){const d=new Date().toISOString().slice(0,10);let photos={};try{if(window.TBO_photos)photos=await TBO_photos.all()}catch(e){}
  const data=JSON.stringify({app:'terrain-bo',version:2,date:new Date().toISOString(),etat:S(),photos});const name=`terrain-bo-sauvegarde-${d}.json`,blob=new Blob([data],{type:'application/json'});
  if(window.TBO_saveFile){try{await TBO_saveFile(name,blob,{share:!!T.native,title:'Sauvegarde Terrain BO'})}catch(e){T.toast('Sauvegarde impossible : '+e.message,6000);return}}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove()}
  LSset('derniereSauvegarde',String(Date.now()));track('export');T.toast('Sauvegarde prête : gardez ce fichier (Drive, WhatsApp à vous-même, clé USB…).',6000)}
function restaurer(file){if(!file)return;const r=new FileReader();r.onload=()=>{let o;try{o=JSON.parse(r.result)}catch(e){T.toast('Ce fichier n\'est pas une sauvegarde Terrain BO.',6000);return}
  const src=o&&o.etat?o.etat:o;if(!src||!Array.isArray(src.features)){T.toast('Ce fichier n\'est pas une sauvegarde Terrain BO.',6000);return}
  const st=S();let nf=0,nd=0;const ids=new Map(st.features.map((f,i)=>[f.id,i]));
  for(const f of src.features){if(!f||!f.id||!f.geom||!/^[\w.:-]{1,100}$/.test(String(f.id)))continue;if(ids.has(f.id))st.features[ids.get(f.id)]=f;else st.features.push(f);nf++}
  st.dossiers=st.dossiers||{};for(const [k,d] of Object.entries(src.dossiers||{})){st.dossiers[k]=d;nd++}
  if(o.photos&&window.TBO_photos)for(const [k,v] of Object.entries(o.photos))TBO_photos.put(k,v).catch(()=>{});
  T.save();T.toast(`Sauvegarde restaurée : ${nd} dossier(s) et ${nf} terrain(s).`,5000);setTimeout(()=>location.reload(),1200)};r.readAsText(file)}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
setTimeout(()=>{const last=+LS('derniereSauvegarde')||0,today=new Date().toDateString();
  if(nDossiers()>=1&&Date.now()-last>14*864e5&&LS('rappelSauvegarde')!==today&&$('#tuto').hidden){LSset('rappelSauvegarde',today);
    T.toast('Pensez à sauvegarder vos dossiers : bouton « ? » puis « Sauvegarder mes dossiers ».',7000)}},5000);

/* ---------- Aide ---------- */
function openHelp(){const last=+LS('derniereSauvegarde')||0;
  gOpen(`<h2>Aide</h2>
  <div class="row"><button class="btn pri" id="hTuto">Revoir le tutoriel</button><button class="btn" id="hEssai">Essai avec un vrai exemple</button></div>
  <h3>Mes dossiers</h3>
  <p class="mut">${nDossiers()} dossier(s) et ${nTerrains()} terrain(s) sont enregistrés sur cet appareil seulement. ${last?'Dernière sauvegarde : '+new Date(last).toLocaleDateString('fr-FR')+'.':'Aucune sauvegarde pour l\'instant.'}</p>
  <div class="row"><button class="btn pri" id="hSave">Sauvegarder mes dossiers</button><label class="btn" style="display:inline-flex;align-items:center;margin:0">Restaurer une sauvegarde<input type="file" accept=".json,application/json" id="hRest" hidden></label></div>
  <p class="mut">La restauration ajoute les dossiers du fichier à ceux de l'appareil, sans rien effacer. Les photos sont comprises dans la sauvegarde.</p><div id="hDos"></div><div id="hSync"></div>
  <h3>Langue</h3><div class="row"><button class="btn${LANG==='fr'?' pri':''}" id="hFr" data-noi18n>Français</button><button class="btn${LANG==='ar'?' pri':''}" id="hAr" data-noi18n>العربية</button></div>
  <h3>Mots du métier</h3><dl class="gloss">${GL.map(g=>`<dt>${esc(g[2])}</dt><dd>${esc(g[3])}</dd>`).join('')}</dl>
  <h3>Réglages</h3>
  <label class="chk"><input type="checkbox" id="hExp" ${expert()?'checked':''}> Mode expert : afficher tous les outils (points, lignes, zonage, règles)</label>
  <label class="chk"><input type="checkbox" id="hStat" ${LS('nostats')==='1'?'':'checked'}> Aider à améliorer l'application (statistiques anonymes, sans nom ni numéro)</label><div id="hPlus"></div>
  <div class="row" style="margin-top:14px"><button class="btn" id="hAbout">À propos et mentions légales</button><button class="btn" id="hClose" style="margin-inline-start:auto">Fermer</button></div>`);
  $('#hTuto').onclick=()=>{gClose();tuto(0)};$('#hEssai').onclick=()=>{gClose();$('#demoBtn').click()};
  $('#hSave').onclick=sauver;$('#hRest').onchange=e=>restaurer(e.target.files[0]);
  $('#hFr').onclick=()=>LANG!=='fr'&&setLang('fr');$('#hAr').onclick=()=>LANG!=='ar'&&setLang('ar');
  $('#hExp').onchange=e=>{LSset('expert',e.target.checked?'1':null);document.body.classList.toggle('simple',!e.target.checked)};
  $('#hStat').onchange=e=>LSset('nostats',e.target.checked?null:'1');
  $('#hAbout').onclick=openAbout;$('#hClose').onclick=gClose;window.TBO_helpPlus&&TBO_helpPlus();window.TBO_syncUI&&TBO_syncUI()}
T.openHelp=openHelp;

/* ---------- À propos ---------- */
function openAbout(){gOpen(`<div class="about-h"><img src="icon.svg" alt="" width="64" height="64"><div><h2 style="margin:0">Terrain BO</h2><div class="mut">Version ${VERSION}</div></div></div>
  <p><b>${esc(T.LEGAL.credit[LANG])}</b></p>
  <p>Terrain BO aide à préparer le dossier d'un terrain au Maroc : il retrouve l'avis publié au Bulletin Officiel, lit ses informations, place les bornes et produit un dossier PDF en français et en arabe, avec un plan.</p>
  <h3>Sources</h3><ul><li>Bulletin Officiel du Royaume du Maroc, via son moteur de recherche public bo.ai.mmsp.gov.ma.</li><li>Fonds de carte : OpenStreetMap et ses contributeurs, et Esri pour l'image satellite (et ses archives Wayback).</li><li>Environnement du terrain : OpenStreetMap (Overpass, Nominatim) et modèle de terrain Copernicus DEM via Open-Meteo.</li><li>Fiche terrain, lecture des plans et correction de texte : agent intelligent fourni par Anthropic, sur demande de l'utilisateur.</li></ul>
  <h3>Confidentialité</h3><ul><li>Vos dossiers, bornes et photos restent sur votre appareil. Si vous activez la synchronisation, ils sont copiés chiffrés sur le relais : seul le code de votre espace permet de les lire.</li><li>Pour la commune, l'altitude et les alentours, seule la position du terrain est envoyée à OpenStreetMap et à Open-Meteo, sans nom ni numéro.</li>
   <li>Quand vous faites appel à l’agent intelligent, le texte de l'avis et les bornes de ce dossier sont envoyés à Anthropic pour la rédiger.</li>
   <li>Les statistiques anonymes comptent seulement le nombre d'actions par jour (recherches, PDF…), sans nom, numéro ni adresse. Vous pouvez les couper dans l'Aide.</li></ul>
  <h3>Mentions légales</h3>${T.legalHtml('fr')}${T.legalHtml('ar')}
  <div class="row" style="margin-top:14px"><button class="btn" id="abBack">Retour à l'aide</button><button class="btn" id="abClose" style="margin-inline-start:auto">Fermer</button></div>`);
  $('#abBack').onclick=openHelp;$('#abClose').onclick=gClose}
T.openAbout=openAbout;
}
