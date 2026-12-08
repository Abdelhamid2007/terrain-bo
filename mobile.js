'use strict';
/* Mobile : verrou (mot de passe + empreinte), rappels des dossiers, réglages complémentaires de l'Aide */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc,S=()=>T.S;
const NATIVE=!!T.native,P=n=>NATIVE&&window.Capacitor&&window.Capacitor.Plugins?window.Capacitor.Plugins[n]:null;
const KEY='terrain-bo:verrou',DELAI=2*60*1000;
const cfg=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
const setCfg=c=>{c?localStorage.setItem(KEY,JSON.stringify(c)):localStorage.removeItem(KEY)};
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),unhex=h=>new Uint8Array(h.match(/../g).map(x=>parseInt(x,16)));
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function derive(pw,salt,iter){const k=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,256))}
async function definir(pw,bio){const salt=crypto.getRandomValues(new Uint8Array(16)),iter=310000,old=cfg()||{};
  setCfg({v:1,salt:hex(salt),iter,hash:await derive(pw,salt,iter),bio:bio??old.bio??null})}
async function verifier(pw){const c=cfg();if(!c)return true;return (await derive(pw,unhex(c.salt),c.iter))===c.hash}

/* ---------- Empreinte : capteur natif dans l'APK, WebAuthn (Android / iPhone) dans le navigateur ---------- */
async function bioDispo(){try{if(P('NativeBiometric'))return !!(await P('NativeBiometric').isAvailable()).isAvailable;
  return !!(window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){return false}}
async function bioActiver(){if(P('NativeBiometric')){await P('NativeBiometric').verifyIdentity({reason:'Activer l’empreinte pour Terrain BO',title:'Terrain BO',subtitle:'Empreinte digitale',description:''});return {type:'natif'}}
  const cr=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Terrain BO'},
    user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'terrain-bo',displayName:'Terrain BO'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000,attestation:'none'}});
  return {type:'web',id:b64u(cr.rawId)}}
async function bioVerifier(){const b=(cfg()||{}).bio;if(!b)return false;
  if(b.type==='natif'){const nb=P('NativeBiometric');if(!nb)return false;await nb.verifyIdentity({reason:'Déverrouiller Terrain BO',title:'Terrain BO',subtitle:'Posez votre doigt sur le capteur',description:''});return true}
  const a=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:unb64u(b.id)}],userVerification:'required',timeout:60000}});
  return !!(a&&a.response&&new Uint8Array(a.response.authenticatorData)[32]&4)}

/* ---------- Écran de verrouillage ---------- */
/* Essais manqués gardés sur l'appareil : recharger la page ne remet pas le compteur à zéro. Attente doublée à chaque erreur au-delà de 5 (30 s à 32 min). */
const EK='terrain-bo:verrou-essais';
const essaisLire=()=>{try{return JSON.parse(localStorage.getItem(EK)||'{}')||{}}catch(e){return {}}};
const essaisEcrire=o=>{try{o?localStorage.setItem(EK,JSON.stringify(o)):localStorage.removeItem(EK)}catch(e){}};
let cache=0,ouvert=false;
function deverrouiller(){ouvert=false;const l=$('#lock');if(l)l.remove();document.documentElement.classList.remove('locked');essaisEcrire(null)}
function verrouiller(){if(!cfg()||ouvert)return;ouvert=true;document.documentElement.classList.add('locked');
  const c=cfg(),el=document.createElement('div');el.id='lock';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  el.innerHTML=`<div class="lockbox"><img src="icon.svg" alt="" width="72" height="72"><h2>Terrain BO</h2><p class="mut">Application verrouillée</p>
   <form id="lkF"><input type="password" id="lkP" autocomplete="current-password" placeholder="Mot de passe" aria-label="Mot de passe" inputmode="text">
   <button class="btn pri" id="lkGo">Déverrouiller</button></form>
   ${c.bio?'<button class="btn" id="lkBio">👆 Utiliser l’empreinte</button>':''}
   <p class="lkmsg" id="lkM" role="alert"></p><button class="lnk" id="lkOubli" type="button">Mot de passe oublié ?</button></div>`;
  document.body.appendChild(el);
  const msg=t=>$('#lkM').textContent=t;
  $('#lkF').onsubmit=async e=>{e.preventDefault();const E=essaisLire();if(Date.now()<(E.jusqua||0)){msg('Trop d’essais. Patientez '+Math.ceil((E.jusqua-Date.now())/1000)+' s.');return}
    const pw=$('#lkP').value;if(!pw)return;if(await verifier(pw)){deverrouiller();return}
    E.n=(E.n||0)+1;$('#lkP').value='';if(E.n>=5){const s=30*2**Math.min(E.n-5,6);E.jusqua=Date.now()+s*1000;msg('Mot de passe incorrect. Patientez '+s+' s.')}else msg('Mot de passe incorrect.');essaisEcrire(E)};
  const bio=async()=>{try{if(await bioVerifier())deverrouiller();else msg('Empreinte non reconnue : utilisez le mot de passe.')}catch(e){msg('Empreinte annulée : utilisez le mot de passe.')}};
  if($('#lkBio')){$('#lkBio').onclick=bio;setTimeout(bio,350)}else setTimeout(()=>{const i=$('#lkP');i&&i.focus()},100);
  $('#lkOubli').onclick=()=>{el.querySelector('.lockbox').innerHTML=`<h2>Mot de passe oublié</h2>
    <p>Le mot de passe n’est gardé nulle part : personne ne peut le retrouver. La seule solution est d’<b>effacer toutes les données de l’application sur cet appareil</b> (dossiers, bornes, photos, réglages).</p>
    <p>Si vous avez une sauvegarde, vous pourrez la restaurer ensuite (Aide, puis « Restaurer une sauvegarde »).</p>
    <label for="lkE">Pour confirmer, tapez <b>EFFACER</b></label><input id="lkE" autocomplete="off">
    <div class="row" style="margin-top:10px"><button class="btn" id="lkRet">Retour</button><button class="btn danger" id="lkDel" disabled>Tout effacer</button></div>`;
    $('#lkE').oninput=e=>$('#lkDel').disabled=e.target.value.trim().toUpperCase()!=='EFFACER';
    $('#lkRet').onclick=()=>{el.remove();ouvert=false;verrouiller()};
    $('#lkDel').onclick=async()=>{Object.keys(localStorage).filter(k=>k.startsWith('terrain-bo')).forEach(k=>localStorage.removeItem(k));
      try{indexedDB.deleteDatabase('terrain-bo-photos')}catch(e){}try{await caches.delete('tiles')}catch(e){}location.reload()}}}
if(cfg())verrouiller();
document.addEventListener('visibilitychange',()=>{if(document.hidden)cache=Date.now();else if(cache&&Date.now()-cache>DELAI)verrouiller()});

/* ---------- Rappels des dossiers ---------- */
const auj=()=>new Date().toISOString().slice(0,10);
const fmt=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString(localStorage.getItem('terrain-bo:lang')==='ar'?'ar-MA':'fr-FR',{day:'numeric',month:'long',year:'numeric'})}catch(e){return d}};
const dossiers=()=>Object.values(S().dossiers||{}).filter(d=>d&&d.numero);
const echus=()=>dossiers().filter(d=>d.rappel&&d.rappel<=auj()&&d.statut!=='Classé');
const libelle=d=>(d.type==='TF'?'Titre ':'Réquisition ')+d.numero+(d.bo&&d.bo.propriete?' – '+d.bo.propriete:'');
const ouvrir=num=>{const m=$('#gModal');m&&m.classList.remove('open');$('#rapBan')&&$('#rapBan').remove();window.openDossier&&window.openDossier(num)};
function banniere(){const e=echus();if(!e.length||$('#rapBan'))return;const b=document.createElement('div');b.id='rapBan';b.className='rapban';b.setAttribute('role','status');
  b.innerHTML=`<b>🔔 ${e.length===1?'Un rappel arrive à échéance':e.length+' rappels arrivent à échéance'}</b>
   <ul>${e.slice(0,4).map(d=>`<li><button class="lnk" data-num="${esc(d.numero)}">${esc(libelle(d))}</button> <span class="mut">${esc(d.rappelNote||'')} (${esc(fmt(d.rappel))})</span></li>`).join('')}</ul>
   <button class="btn sm" id="rapX">Plus tard</button>`;
  document.body.appendChild(b);b.querySelectorAll('[data-num]').forEach(x=>x.onclick=()=>ouvrir(x.dataset.num));$('#rapX').onclick=()=>b.remove()}
setTimeout(()=>{if(!document.documentElement.classList.contains('locked'))banniere();else{const t=setInterval(()=>{if(!document.documentElement.classList.contains('locked')){clearInterval(t);banniere()}},1000)}},2500);

/* ---------- Compléments de l'Aide ---------- */
window.TBO_helpPlus=async()=>{const dos=$('#hDos'),plus=$('#hPlus');
  if(dos){const L=dossiers().sort((a,b)=>(a.rappel||'9999').localeCompare(b.rappel||'9999'));
    dos.innerHTML=L.length?`<ul class="doslist">${L.map(d=>`<li><button class="lnk" data-num="${esc(d.numero)}">${esc(libelle(d))}</button>
      <span class="badge">${esc(d.statut||'En préparation')}</span>${d.rappel?` <span class="mut${d.rappel<=auj()?' due':''}">🔔 ${esc(fmt(d.rappel))}${d.rappelNote?' · '+esc(d.rappelNote):''}</span>`:''}</li>`).join('')}</ul>`:'';
    dos.querySelectorAll('[data-num]').forEach(x=>x.onclick=()=>ouvrir(x.dataset.num))}
  if(!plus)return;const c=cfg(),bd=await bioDispo(),gm=localStorage.getItem('terrain-bo:gpsMoy')||'30',nt=window.TBO_tuiles?await TBO_tuiles.compter():0;
  plus.innerHTML=`<h3>Verrouillage</h3>
   <p class="mut">${c?'L’application est protégée par un mot de passe'+(c.bio?' et par l’empreinte digitale':'')+'. Elle se verrouille à l’ouverture et après 2 minutes en arrière-plan.':'Protégez vos dossiers : un mot de passe sera demandé à chaque ouverture de l’application.'}</p>
   <div id="hLkF"></div>
   <div class="row">${c?`<button class="btn" id="hLkCh">Changer le mot de passe</button><button class="btn" id="hLkOff">Retirer le verrou</button>`:'<button class="btn pri" id="hLkOn">Protéger par un mot de passe</button>'}</div>
   ${c&&bd?`<label class="chk"><input type="checkbox" id="hLkBio" ${c.bio?'checked':''}> Déverrouiller aussi avec l’empreinte digitale</label>`:''}
   ${c&&!bd?'<p class="mut">Empreinte digitale non disponible sur cet appareil ou ce navigateur.</p>':''}
   <h3>Mesure GPS</h3><label for="hGps">Durée de la mesure moyennée d’une borne</label>
   <select id="hGps" style="width:auto">${[['10','10 secondes'],['30','30 secondes (conseillé)'],['60','1 minute (plus précis)'],['0','Pas de moyenne (instantané)']].map(([v,t])=>`<option value="${v}" ${v===gm?'selected':''}>${t}</option>`).join('')}</select>
   <h3>Carte hors ligne</h3><p class="mut">Les morceaux de carte déjà affichés sont gardés sur l’appareil et restent visibles sans réseau (${nt} morceaux gardés). Pour préparer une sortie, parcourez la zone avant de partir, avec du réseau, aux zooms utiles. Le téléchargement de zones entières à l’avance n’est pas permis par OpenStreetMap.</p>
   <div class="row"><button class="btn sm" id="hTiles">Vider la carte gardée</button></div>`;
  const form=(titre,ancien,ok)=>{$('#hLkF').innerHTML=`<form id="hLkFo" class="lkform"><b>${titre}</b>${ancien?'<input type="password" id="hLk0" placeholder="Mot de passe actuel" autocomplete="current-password">':''}
     <input type="password" id="hLk1" placeholder="Nouveau mot de passe (6 caractères ou plus)" autocomplete="new-password"><input type="password" id="hLk2" placeholder="Retapez-le" autocomplete="new-password">
     <p class="mut">Retenez-le bien : s’il est oublié, il faudra effacer les données de l’appareil. Faites une sauvegarde avant.</p>
     <div class="row"><button class="btn pri">Valider</button><button class="btn" type="button" id="hLkX">Annuler</button></div><p class="lkmsg" id="hLkM"></p></form>`;
    $('#hLkX').onclick=()=>$('#hLkF').innerHTML='';
    $('#hLkFo').onsubmit=async e=>{e.preventDefault();const m=t=>$('#hLkM').textContent=t;
      if(ancien&&!(await verifier($('#hLk0').value)))return m('Mot de passe actuel incorrect.');
      const a=$('#hLk1').value,b=$('#hLk2').value;if(a.length<6)return m('6 caractères au moins.');if(a!==b)return m('Les deux mots de passe sont différents.');
      await ok(a);TBO_helpPlus()}};
  if($('#hLkOn'))$('#hLkOn').onclick=()=>form('Choisir un mot de passe',false,async pw=>{await definir(pw,null);T.toast('Verrou activé.')});
  if($('#hLkCh'))$('#hLkCh').onclick=()=>form('Changer le mot de passe',true,async pw=>{await definir(pw);T.toast('Mot de passe changé.')});
  if($('#hLkOff'))$('#hLkOff').onclick=()=>{$('#hLkF').innerHTML=`<form id="hLkFo" class="lkform"><b>Retirer le verrou</b><input type="password" id="hLk0" placeholder="Mot de passe actuel" autocomplete="current-password">
     <div class="row"><button class="btn pri">Retirer</button><button class="btn" type="button" id="hLkX">Annuler</button></div><p class="lkmsg" id="hLkM"></p></form>`;
    $('#hLkX').onclick=()=>$('#hLkF').innerHTML='';
    $('#hLkFo').onsubmit=async e=>{e.preventDefault();if(!(await verifier($('#hLk0').value))){$('#hLkM').textContent='Mot de passe incorrect.';return}setCfg(null);T.toast('Verrou retiré.');TBO_helpPlus()}};
  if($('#hLkBio'))$('#hLkBio').onchange=async e=>{const c2=cfg();if(!c2)return;
    if(e.target.checked){try{c2.bio=await bioActiver();setCfg(c2);T.toast('Empreinte activée.')}catch(err){e.target.checked=false;T.toast('Empreinte non activée : '+(err.message||'annulé'),5000)}}
    else{c2.bio=null;setCfg(c2);T.toast('Empreinte désactivée.')}};
  $('#hGps').onchange=e=>{localStorage.setItem('terrain-bo:gpsMoy',e.target.value);T.toast('Mesure GPS : '+e.target.selectedOptions[0].textContent)};
  $('#hTiles').onclick=async()=>{await TBO_tuiles.vider();T.toast('Carte gardée vidée.');TBO_helpPlus()}};
window.TBO_verrou={verrouiller,definir,verifier,cfg};
}
