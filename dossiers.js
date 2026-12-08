'use strict';
/* Mes dossiers : liste de tous les dossiers, accessible d'un bouton de l'en-tête.
   Recherche (numéro, propriété, requérant, commune), filtre par statut, rappels échus en premier, dernière modification. */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc,S=()=>T.S;
const STATUTS=['En préparation','Avis publié','Bornage fait','Opposition en cours','Titre établi','Classé'];
const LS=k=>{try{return localStorage.getItem('terrain-bo:'+k)}catch(e){return null}};
const AR=()=>T.lang==='ar';
const auj=()=>new Date().toISOString().slice(0,10);
const liste=()=>Object.values(S().dossiers||{}).filter(d=>d&&d.numero);
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
const texte=d=>{const b=d.bo||{};return norm([d.numero,b.titre,b.requisition,b.propriete,b.requerant,b.situation,d.admin&&d.admin.commune,d.client&&d.client.nom].filter(Boolean).join(' '))};
const quand=t=>{if(!t)return '';const j=Math.floor((Date.now()-t)/864e5);
  if(j<1)return 'Modifié aujourd’hui';if(j<2)return 'Modifié hier';
  try{return 'Modifié le '+new Date(t).toLocaleDateString(AR()?'ar-MA':'fr-FR',{day:'numeric',month:'short',year:'numeric'})}catch(e){return ''}};
const jour=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString(AR()?'ar-MA':'fr-FR',{day:'numeric',month:'short'})}catch(e){return d}};

let filtre='',statut='';
function badge(){const b=$('#dosBtn');if(!b)return;const n=liste().length,e=liste().filter(d=>d.rappel&&d.rappel<=auj()&&d.statut!=='Classé').length;
  b.querySelector('.n').textContent=n?String(n):'';b.classList.toggle('due',e>0);b.setAttribute('aria-label',e?`Mes dossiers (${n}), ${e} rappel(s) à traiter`:`Mes dossiers (${n})`)}

function ligne(d){const b=d.bo||{},due=d.rappel&&d.rappel<=auj()&&d.statut!=='Classé';
  const titre=T.tr(d.type==='TF'?'Titre foncier':'Réquisition')+' '+d.numero;
  const sous=[b.propriete,b.requerant].filter(Boolean).join(' · ');
  return `<li><button class="dosrow" data-num="${esc(d.numero)}">
    <span class="dr1"><b data-noi18n dir="auto">${esc(titre)}</b><span class="badge st">${esc(d.statut||'En préparation')}</span></span>
    ${sous?`<span class="dr2 mut" data-noi18n dir="auto">${esc(sous)}</span>`:''}
    <span class="dr3 mut"><span>${esc(quand(d.maj))}</span>${d.featureId?'<span>· Bornes</span>':''}${d.ia?'<span>· Fiche</span>':''}${(d.photos||[]).length?'<span>· Photos</span>':''}
      ${d.rappel?`<span class="${due?'due':''}" data-noi18n>🔔 ${esc(jour(d.rappel))}${d.rappelNote?' · '+esc(d.rappelNote):''}</span>`:''}</span>
  </button></li>`}

function rendre(){const box=$('#dosL');if(!box)return;const tous=liste(),q=norm(filtre.trim());
  const L=tous.filter(d=>(!statut||(d.statut||'En préparation')===statut)&&(!q||texte(d).includes(q)))
    .sort((a,b)=>{const ea=a.rappel&&a.rappel<=auj()&&a.statut!=='Classé'?1:0,eb=b.rappel&&b.rappel<=auj()&&b.statut!=='Classé'?1:0;return eb-ea||(b.maj||0)-(a.maj||0)});
  const cpt=s=>tous.filter(d=>(d.statut||'En préparation')===s).length;
  $('#dosF').innerHTML=`<button class="chip${statut?'':' on'}" data-st="">Tous</button>`+STATUTS.filter(s=>cpt(s)).map(s=>`<button class="chip${statut===s?' on':''}" data-st="${esc(s)}"><span>${esc(s)}</span> <span data-noi18n>(${cpt(s)})</span></button>`).join('');
  $('#dosF').querySelectorAll('[data-st]').forEach(x=>x.onclick=()=>{statut=x.dataset.st;rendre()});
  box.innerHTML=L.length?`<ul class="doslist2">${L.map(ligne).join('')}</ul>`
    :tous.length?'<p class="mut">Aucun dossier ne correspond à cette recherche.</p>'
    :`<div class="vide"><p><b>Aucun dossier pour l’instant.</b></p><p class="mut">Cherchez un numéro de titre ou de réquisition en haut de la carte : le dossier est créé automatiquement. Pour découvrir l’application, essayez un vrai exemple.</p>
       <div class="row"><button class="btn pri" id="dosEssai">Essai avec un vrai exemple</button></div></div>`;
  box.querySelectorAll('[data-num]').forEach(x=>x.onclick=()=>{fermer();window.openDossier&&window.openDossier(x.dataset.num)});
  if($('#dosEssai'))$('#dosEssai').onclick=()=>{fermer();$('#demoBtn').click()}}

function fermer(){$('#gModal').classList.remove('open')}
function ouvrir(){const n=liste().length,last=+LS('derniereSauvegarde')||0,vieux=n&&Date.now()-last>14*864e5;
  $('#gSheet').innerHTML=`<div class="dos-h"><h2 style="margin:0">Mes dossiers</h2><button class="btn sm" id="dosX" style="margin-inline-start:auto">Fermer</button></div>
    ${n?`<input id="dosQ" type="search" placeholder="Numéro, propriété, requérant, commune…" aria-label="Chercher dans mes dossiers" autocomplete="off" value="${esc(filtre)}">
    <div class="chips" id="dosF" role="group" aria-label="Filtrer par statut"></div>`:'<div id="dosF" hidden></div>'}
    ${vieux?`<p class="lkmsg"><span>${last?'Dernière sauvegarde il y a plus de 14 jours.':'Ces dossiers ne sont sauvegardés nulle part.'}</span> <button class="lnk" id="dosSave">Sauvegarder maintenant</button></p>`:''}
    <div id="dosL"></div>
    <div class="row" style="margin-top:12px"><button class="btn pri" id="dosNew">+ Nouveau dossier</button></div>`;
  $('#gModal').classList.add('open');$('#gSheet').scrollTop=0;
  $('#dosX').onclick=fermer;
  $('#dosNew').onclick=()=>{fermer();const i=$('#qId');if(i){i.value='';i.focus()}T.toast('Tapez le numéro du titre ou de la réquisition, puis « Chercher ».',5000)};
  if($('#dosSave'))$('#dosSave').onclick=()=>{fermer();T.openHelp&&T.openHelp();setTimeout(()=>{const b=$('#hSave');b&&b.scrollIntoView({block:'center'});b&&b.focus()},150)};
  if($('#dosQ'))$('#dosQ').oninput=e=>{filtre=e.target.value;rendre()};
  rendre()}

/* Bouton dans l'en-tête, avant l'aide */
const h=$('#helpBtn')||$('#menuBtn');
h.insertAdjacentHTML('beforebegin','<button id="dosBtn" class="hbtn dosbtn" title="Mes dossiers"><span aria-hidden="true">📁</span><span class="n" data-noi18n></span></button>');
$('#dosBtn').onclick=ouvrir;badge();
document.addEventListener('tbo-maj',()=>{badge();if($('#gModal').classList.contains('open')&&$('#dosL'))rendre()});
window.addEventListener('storage',badge);
window.TBO_dossiers={ouvrir,badge};
}
