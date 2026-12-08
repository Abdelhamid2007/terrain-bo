'use strict';
/* Synchronisation et partage : un « code d'espace » relie plusieurs téléphones.
   Chaque dossier est chiffré sur l'appareil (AES-GCM, clé tirée du code) avant d'être envoyé au relais Cloudflare.
   Le relais ne peut pas lire les dossiers. Hors ligne, les envois attendent le retour du réseau. */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc,S=()=>T.S;
const KEY='terrain-bo:sync';
const cfg=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
const setCfg=c=>c?localStorage.setItem(KEY,JSON.stringify(c)):localStorage.removeItem(KEY);
const relais=()=>window.TBO_relais?window.TBO_relais():'';
const enc=new TextEncoder(),dec=new TextDecoder();
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const b64=u=>{let s='';const a=new Uint8Array(u);for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/* Tirage sans biais (rejet des octets ≥ 248 = 8×31) : 20 caractères parmi 31, soit environ 99 bits */
const nouveauCode=()=>{let o='';while(o.length<20){for(const x of crypto.getRandomValues(new Uint8Array(32)))if(x<248&&o.length<20)o+=ABC[x%31]}return o.match(/.{5}/g).join('-')};
const propre=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').match(/.{1,5}/g)?.join('-')||'';
let CLE=null,CLEDE='';
async function cle(code){if(CLE&&CLEDE===code)return CLE;const k=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveKey']);
  CLE=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('terrain-bo-sync-v1'),iterations:200000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);CLEDE=code;return CLE}
const espace=async code=>hex(await crypto.subtle.digest('SHA-256',enc.encode('terrain-bo-espace:'+code)));
const docId=async k=>hex(await crypto.subtle.digest('SHA-256',enc.encode('doc:'+k))).slice(0,40);
async function chiffrer(code,obj){const iv=crypto.getRandomValues(new Uint8Array(12));const c=await crypto.subtle.encrypt({name:'AES-GCM',iv},await cle(code),enc.encode(JSON.stringify(obj)));return {iv:b64(iv),data:b64(c)}}
async function dechiffrer(code,o){const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(o.iv)},await cle(code),unb64(o.data));return JSON.parse(dec.decode(p))}

let enCours=false,minuteur=null,codeVisible=false;
async function synchroniser({silencieux=true}={}){const c=cfg();if(!c||enCours)return;
  if(!navigator.onLine){if(!silencieux)T.toast('Pas de réseau : la synchronisation se fera au retour de la connexion.',5000);return}
  const R=relais();if(!R){if(!silencieux)T.toast('Relais non configuré : synchronisation impossible.',5000);return}
  enCours=true;let recu=0,envoye=0;
  try{const sp=await espace(c.code),base=R+'/api/sync/'+sp;c.vu=c.vu||{};
    const r=await fetch(base);const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Relais '+r.status));
    const distants=j.docs||{},locaux={};
    for(const [k,D] of Object.entries(S().dossiers||{}))locaux[await docId(k)]={k,D};
    /* Réception : dossiers plus récents ailleurs */
    for(const [id,t] of Object.entries(distants)){const l=locaux[id];if(c.vu[id]===t)continue;if(l&&(l.D.maj||0)>=t){c.vu[id]=t;continue}
      const g=await fetch(base+'/'+id);if(!g.ok)continue;let o;try{o=await dechiffrer(c.code,await g.json())}catch(e){continue}
      if(!o||!o.k||!o.dossier)continue;S().dossiers[o.k]=o.dossier;
      if(o.feature&&o.feature.id){const i=S().features.findIndex(f=>f.id===o.feature.id);if(i>=0)S().features[i]=o.feature;else S().features.push(o.feature)}
      if(o.photos&&window.TBO_photos)for(const [pid,url] of Object.entries(o.photos))await TBO_photos.put(pid,url).catch(()=>{});
      c.vu[id]=t;recu++;locaux[id]={k:o.k,D:o.dossier}}
    if(recu){T.save();T.drawFeatures&&T.drawFeatures()}
    /* Envoi : dossiers modifiés sur ce téléphone */
    let photos={};
    for(const [id,{k,D}] of Object.entries(locaux)){const t=D.maj||1;if(distants[id]===t||c.vu[id]===t)continue;if(distants[id]&&distants[id]>t)continue;
      if(D.photos&&D.photos.length&&!Object.keys(photos).length&&window.TBO_photos)photos=await TBO_photos.all().catch(()=>({}));
      const ph={};for(const p of D.photos||[])if(photos[p.id])ph[p.id]=photos[p.id];
      const f=S().features.find(x=>x.id===D.featureId)||null;const corps={t,...await chiffrer(c.code,{k,dossier:D,feature:f,photos:ph})};
      const p=await fetch(base+'/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(corps)});
      if(!p.ok){const e=await p.json().catch(()=>({}));throw new Error(e.error||('Envoi refusé ('+p.status+')'))}
      c.vu[id]=t;envoye++}
    c.derniere=Date.now();c.erreur='';setCfg(c);T.track&&T.track('sync');
    if(recu&&window.TBO_dos&&$('#formModal.open'))TBO_dos.render();
    if(!silencieux||recu)T.toast(`Synchronisé : ${recu} dossier(s) reçu(s), ${envoye} envoyé(s).`,4000)}
  catch(e){const c2=cfg();if(c2){c2.erreur=e.message;setCfg(c2)}if(!silencieux)T.toast('Synchronisation impossible : '+e.message,6000)}
  finally{enCours=false;if($('#hSync'))ui()}}
const plusTard=()=>{clearTimeout(minuteur);minuteur=setTimeout(()=>synchroniser(),20000)};
document.addEventListener('tbo-maj',()=>{if(cfg())plusTard()});
const enAttente=()=>{const c=cfg();if(!c)return 0;return Object.values(S().dossiers||{}).filter(D=>D.maj&&!Object.values(c.vu||{}).includes(D.maj)).length};

/* Retour du réseau : synchronise, et termine ce qui attendait (avis du BO, commune, altitude) */
window.addEventListener('online',()=>{setTimeout(()=>{synchroniser();
  if(window.TBO_dos&&$('#formModal.open')){const D=TBO_dos.D;if(D&&!D.boTexte&&$('#dAuto'))$('#dAuto').click();else TBO_dos.render()}},1500)});
setTimeout(()=>{if(cfg()&&!document.documentElement.classList.contains('locked'))synchroniser()},4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&cfg()&&Date.now()-((cfg()||{}).derniere||0)>5*60000)synchroniser()});

/* ---------- Réglages dans l'Aide ---------- */
function ui(){const box=$('#hSync');if(!box)return;const c=cfg(),n=enAttente();
  box.innerHTML=`<h3>Synchronisation et partage</h3>
   ${c?`<p class="mut">Vos dossiers sont copiés, chiffrés, dans votre espace. ${c.derniere?'Dernière synchronisation : '+new Date(c.derniere).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})+'.':''} ${n?n+' dossier(s) en attente d’envoi.':''}</p>
     ${c.erreur?`<p class="lkmsg">${esc(c.erreur)}</p>`:''}
     <div class="row"><button class="btn pri" id="sGo">Synchroniser maintenant</button><button class="btn" id="sVoir">Afficher le code</button><button class="btn" id="sQuit">Quitter l’espace</button></div><div id="sCode"></div>`
    :`<p class="mut">Retrouvez vos dossiers sur un autre téléphone, ou travaillez à plusieurs : chacun entre le même code. Le code sert aussi de clé de chiffrement : sans lui, personne ne peut lire vos dossiers, pas même le relais.</p>
     <div class="row"><button class="btn pri" id="sNew">Créer mon espace</button></div>
     <div class="row" style="margin-top:6px"><input id="sJoin" placeholder="Code reçu (XXXXX-XXXXX-XXXXX-XXXXX)" autocomplete="off" style="flex:1 1 220px"><button class="btn" id="sJoinGo">Rejoindre</button></div>`}`;
  if(c&&codeVisible)voir(c.code);
  if($('#sNew'))$('#sNew').onclick=()=>{const code=nouveauCode();setCfg({code,vu:{}});codeVisible=true;ui();synchroniser({silencieux:false})};
  if($('#sJoinGo'))$('#sJoinGo').onclick=()=>{const code=propre($('#sJoin').value);if(code.replace(/-/g,'').length!==20){T.toast('Code incomplet : il compte 20 lettres et chiffres.',5000);return}setCfg({code,vu:{}});ui();synchroniser({silencieux:false})};
  if($('#sGo'))$('#sGo').onclick=()=>synchroniser({silencieux:false});
  if($('#sVoir'))$('#sVoir').onclick=()=>{codeVisible=!codeVisible;ui()};
  if($('#sQuit'))$('#sQuit').onclick=e=>{if(!e.target.dataset.ok){e.target.dataset.ok=1;e.target.textContent='Confirmer : quitter';return}setCfg(null);codeVisible=false;T.toast('Espace quitté. Vos dossiers restent sur ce téléphone.');ui()}}
function voir(code){const b=$('#sCode');if(!b)return;b.innerHTML=`<div class="lkform"><b dir="ltr" style="font-size:18px;letter-spacing:1px" data-noi18n>${esc(code)}</b>
  <p class="mut">Gardez ce code secret. Donnez-le seulement aux personnes qui doivent voir et modifier vos dossiers. Notez-le : s’il est perdu, la copie en ligne ne peut pas être relue.</p>
  <div class="row"><button class="btn sm" id="sCopy">Copier le code</button>${navigator.share?'<button class="btn sm" id="sShare">Envoyer</button>':''}</div></div>`;
  $('#sCopy').onclick=async()=>{try{await navigator.clipboard.writeText(code);T.toast('Code copié.')}catch(e){T.toast('Copie impossible : recopiez-le à la main.')}};
  if($('#sShare'))$('#sShare').onclick=()=>navigator.share({text:'Code Terrain BO : '+code}).catch(()=>{})}
window.TBO_syncUI=ui;window.TBO_sync={synchroniser,cfg};
}
