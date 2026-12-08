'use strict';
/* Fiche terrain et correction d'avis par Claude : via le relais (clé du propriétaire) ou avec la clé de l'utilisateur */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc;
const KEY_STORE='terrain-bo:claude-key';
const getKey=()=>{try{return localStorage.getItem(KEY_STORE)||''}catch(e){return ''}};
const setKey=k=>{try{k?localStorage.setItem(KEY_STORE,k):localStorage.removeItem(KEY_STORE)}catch(e){}};

/* Consignes et schémas : prompts.json (le même fichier est lu par le relais Cloudflare) */
let PROMPTS=null;
async function prompts(){if(PROMPTS)return PROMPTS;let r;try{r=await fetch('prompts.json')}catch(e){throw new Error(T.tr('Pas de connexion Internet : réessayez quand le réseau revient.'))}
  if(!r.ok)throw new Error('prompts.json '+r.status);return PROMPTS=await r.json()}
/* Relais : Claude avec la clé du propriétaire, cachée dans le relais */
let ETAT=null;
async function relaisEtat(){const R=window.TBO_relais?window.TBO_relais():'';if(!R)return {claude:false};if(ETAT)return ETAT;
  try{const r=await fetch(R+'/api/claude/etat');ETAT=r.ok?await r.json():{claude:false}}catch(e){ETAT={claude:false,horsLigne:true}}return ETAT}
async function callClaude(task,content,image){
  if(!navigator.onLine)throw new Error(T.tr('Pas de connexion Internet : réessayez quand le réseau revient.'));
  const key=getKey();
  if(!key){const R=window.TBO_relais?window.TBO_relais():'',et=await relaisEtat();if(!et.claude)throw new Error(T.tr('L’agent intelligent n\'est pas disponible : ajoutez votre clé API.'));
    let r;try{r=await fetch(R+'/api/claude',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({task,content,image})})}
    catch(e){throw new Error(T.tr('Le relais ne répond pas : vérifiez Internet et réessayez.'))}
    let j={};try{j=await r.json()}catch(e){}
    if(!r.ok){T.track&&T.track('erreur_ia');throw new Error(j.error||('Erreur du relais '+r.status))}
    if(typeof j.restant==='number')T.toast(T.tr('Demandes à l’agent intelligent restantes aujourd\'hui : ')+j.restant);
    return {data:j.data,model:j.model}}
  /* Clé personnelle : appel direct à l'API d'Anthropic, sans module chargé d'un CDN (aucun code tiers ne voit la clé) */
  const P=await prompts(),t=P[task];let r,st=0;
  try{const h=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2026-10-21','anthropic-beta':'server-side-fallback-2026-07-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({model:P.model,max_tokens:t.max_tokens,fallbacks:'default',output_config:{effort:t.effort,format:{type:'json_schema',schema:t.schema}},system:t.system,
        messages:[{role:'user',content:image?[{type:'image',source:{type:'base64',media_type:image.media_type,data:image.data}},{type:'text',text:content}]:content}]})});
    st=h.status;if(!h.ok)throw Object.assign(new Error('api'),{status:st});r=await h.json()}
  catch(e){st=e?.status||0;T.track&&T.track('erreur_ia');throw new Error(st===401?T.tr('Clé API refusée : vérifiez-la.'):st===429?T.tr('Trop de demandes : réessayez dans une minute.'):st===529||st>=500?T.tr('L’agent intelligent est très sollicité : réessayez dans une minute.'):!st?T.tr('L’agent intelligent ne répond pas : vérifiez Internet.'):'Erreur de l’agent intelligent '+st)}
  if(r.stop_reason==='refusal')throw new Error(T.tr('L’agent intelligent a refusé de traiter ce dossier.'));
  if(r.stop_reason==='max_tokens')throw new Error(T.tr('Réponse trop longue, réessayez.'));
  return {data:JSON.parse(r.content.filter(b=>b.type==='text').map(b=>b.text).join('')),model:r.model}}

function buildInput(D){const f=T.S.features.find(x=>x.id===D.featureId),bo=D.bo||{};
  const lines=[`Dossier : ${D.type==='TF'?'titre foncier':'réquisition'} n° ${D.numero}`,'',`TEXTE DE L'AVIS DU BULLETIN OFFICIEL :`,D.boTexte||'(aucun)','',
    `CHAMPS DÉJÀ LUS AUTOMATIQUEMENT (à vérifier) :`,JSON.stringify(bo,null,1)];
  if(D.cf)lines.push('','CERTIFICAT DE PROPRIÉTÉ LU SUR PHOTO (Conservation foncière, à vérifier) :',JSON.stringify(D.cf,null,1));
  if(D.admin||D.relief||D.osm)lines.push('','ENVIRONNEMENT (sources publiques, indicatif) :',JSON.stringify({localisation:D.admin||null,relief:D.relief||null,autour:D.osm?D.osm.items.slice(0,25):null},null,1));
  if(D.observations)lines.push('','OBSERVATIONS DE TERRAIN (saisies par l’utilisateur) :',D.observations);
  if(D.prix&&D.prix.min)lines.push('','PRIX DE RÉFÉRENCE SAISI PAR L’UTILISATEUR (indicatif) :',JSON.stringify(D.prix));
  if(D.modele&&D.modele!=='standard')lines.push('','USAGE DU DOSSIER : '+D.modele);
  if(f&&f.geom.type==='Polygon'){const pp=T.planParts(f);
    lines.push('',f.props._esquisse?`ESQUISSE INDICATIVE NON BORNÉE (${pp.z==='EPSG:26191'?'Lambert Nord Maroc':'Lambert Sud Maroc'}) : la superficie déclarée a été placée à la main, position, forme et orientation estimées. Ce n'est PAS un levé : ne compare pas les superficies, signale que le bornage reste à faire.`:`LEVÉ DE TERRAIN (${pp.z==='EPSG:26191'?'Lambert Nord Maroc':'Lambert Sud Maroc'}) :`,...pp.V.map((v,i)=>`B${i+1} : E=${v[0].toFixed(2)} N=${v[1].toFixed(2)}`),
      ...pp.sides.map(s=>`Côté B${s.a}-B${s.b} : ${s.d.toFixed(2)} m`),`Superficie levée : ${T.haACa(pp.area)} (${Math.round(pp.area)} m²)`);
    const p=Object.fromEntries(Object.entries(f.props).filter(([k,v])=>v&&k!=='photo'&&k!=='_key'));lines.push('',`FICHE SAISIE PAR L'OPÉRATEUR :`,JSON.stringify(p,null,1));
    if(f.zone)lines.push(`Zone du plan d'aménagement : ${f.zone}`)}
  else lines.push('','LEVÉ DE TERRAIN : bornes non encore levées.');
  return lines.join('\n')}

async function generate(D){const {data,model}=await callClaude('fiche',buildInput(D));T.track&&T.track('ia_fiche');
  return {...data,date:new Date().toISOString(),modele:model}}

/* Correction de l'avis (OCR) et extraction des champs par Claude */
const CH=['requisition','titre','propriete','requerant','situation','consistance','superficie_txt','nord','est','sud','ouest','depot','origine','charges','conservation'];
async function correctOCR(D){const {data}=await callClaude('ocr',`Numéro demandé : ${D.numero} (${D.type==='TF'?'titre foncier':'réquisition'})\n\nTexte OCR de l'avis :\n${D.boTexte}`);T.track&&T.track('ia_ocr');return data}
const dispo=async()=>!!getKey()||(await relaisEtat()).claude;
window.renderOCR=async(D,done)=>{const box=$('#dOcrIA');if(!box)return;window.__ocrDone=done;
  if(!(await dispo())){box.innerHTML='<p class="mut">Pour une correction plus complète par l’agent intelligent, enregistrez votre clé API à l\'étape 3.</p>';return}
  box.innerHTML=`<div class="row"><button class="btn" id="ocrGo">${D.ocr?'Recorriger':'Corriger le texte avec l’agent intelligent'}</button></div>`;
  $('#ocrGo').onclick=async()=>{const b=$('#ocrGo');b.disabled=true;b.textContent='L’agent intelligent corrige le texte…';
    try{const o=await correctOCR(D);D.ocr={texte_corrige:o.texte_corrige,corrections:o.corrections||[],date:new Date().toISOString()};
      const bo=D.bo||{};for(const k of CH){const v=(o.champs?.[k]||'').trim();if(v)bo[k]=v}
      if(bo.superficie_txt&&window.TBO_parseSurf)bo.superficie_m2=window.TBO_parseSurf(bo.superficie_txt);D.bo=bo;
      T.toast('Texte corrigé et champs remplis par l’agent intelligent : vérifiez-les');done()}
    catch(e){T.toast(e.message,6000);b.disabled=false;b.textContent='Corriger le texte avec l’agent intelligent'}}};

/* Bloc dans la fenêtre du dossier */
window.renderIA=async(D,save)=>{const box=$('#dIA');if(!box)return;const key=getKey(),et=await relaisEtat(),ok=!!key||et.claude;
  const keyForm=`<div class="row"><input id="iaKey" type="password" autocomplete="off" placeholder="sk-ant-…" style="flex:1" aria-label="Clé API Anthropic"><button class="btn" id="iaKeySave">Enregistrer</button></div>`;
  box.innerHTML=`<h3>3. Fiche terrain par l’agent intelligent</h3>
   ${ok?`<div class="row"><button class="btn pri" id="iaGo">${D.ia?'Régénérer':'Générer'} la fiche avec l’agent intelligent</button>${key?'<button class="btn sm" id="iaKeyDel">Retirer ma clé</button>':''}</div>
       ${!key?`<details><summary class="mut" style="cursor:pointer;padding:6px 0">Utiliser ma propre clé API (avancé)</summary>${keyForm}</details>`:''}`
     :`<p class="mut">Collez votre clé API Anthropic une seule fois. Elle reste dans ce navigateur et n'est envoyée qu'à Anthropic.</p>${keyForm}`}
   <div id="iaOut" class="mut" style="margin-top:6px">${D.ia?`Fiche prête (${esc(new Date(D.ia.date).toLocaleString('fr-FR'))}, fiabilité ${esc(D.ia.fiabilite)}). Elle sera ajoutée au PDF.<div class="card" style="color:var(--ink)">${esc(D.ia.fr?.resume||'')}</div>`:''}</div>`;
  if($('#iaKeySave'))$('#iaKeySave').onclick=()=>{const k=$('#iaKey').value.trim();if(!/^sk-ant-/.test(k)){T.toast('Ce n\'est pas une clé API Anthropic (elle commence par sk-ant-)');return}setKey(k);window.renderIA(D,save);if(window.renderOCR&&D.boTexte&&window.__ocrDone)window.renderOCR(D,window.__ocrDone)};
  if($('#iaKeyDel'))$('#iaKeyDel').onclick=()=>{setKey('');window.renderIA(D,save)};
  if($('#iaGo'))$('#iaGo').onclick=async()=>{const b=$('#iaGo'),out=$('#iaOut');if(!D.boTexte&&!D.featureId){T.toast('Ajoutez d\'abord l\'avis du BO ou les bornes');return}
    b.disabled=true;b.textContent='L’agent intelligent rédige la fiche…';out.textContent='Cela prend en général 20 à 60 secondes.';
    try{D.ia=await generate(D);save();T.toast('Fiche terrain rédigée par l’agent intelligent')}catch(e){out.innerHTML=`<div class="err">${esc(e.message)}</div>`;T.toast(e.message,6000);b.disabled=false;b.textContent='Réessayer';return}
    window.renderIA(D,save)}};

/* Lecture d'un plan de bornage en photo */
function imgB64(file,max=1600){return new Promise((ok,ko)=>{const u=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok({media_type:'image/jpeg',data:c.toDataURL('image/jpeg',.85).split(',')[1]})};
  im.onerror=()=>{URL.revokeObjectURL(u);ko(new Error(T.tr('Photo illisible : essayez une autre image (JPEG ou PNG).')))};im.src=u})}
window.TBO_lirePlan=async file=>{const image=await imgB64(file);
  const {data}=await callClaude('bornes','Lis les bornes et leurs coordonnées sur ce document.',image);T.track&&T.track('ia_ocr');return data};
window.TBO_lireCertificat=async file=>{const image=await imgB64(file,2000);
  const {data}=await callClaude('certificat','Lis ce certificat de propriété de la Conservation foncière.',image);T.track&&T.track('ia_cert');return data};
window.TBO_agentDispo=()=>dispo();

/* Section du PDF */
const LBL={fr:{t:'Fiche terrain (rédigée par l’agent intelligent)',res:'Synthèse',id:'Identification',lim:'Limites',an:'Analyse',vig:'Points de vigilance',rec:'Recommandations',pi:'Pièces à réunir',fia:'Fiabilité',
    k:{propriete:'Propriété dite',requerant:'Requérant',situation:'Situation',consistance:'Consistance',superficie_declaree:'Superficie déclarée',origine:'Origine de propriété',charges:'Charges'},l:{nord:'Nord',est:'Est',sud:'Sud',ouest:'Ouest'},
    f:{bonne:'bonne',moyenne:'moyenne',faible:'faible'},note:'Texte rédigé par une IA à partir des données du dossier : à relire et valider par un professionnel.'},
  ar:{t:'البطاقة الميدانية (محررة بواسطة الوكيل الذكي)',res:'ملخص',id:'التعريف',lim:'الحدود',an:'تحليل',vig:'نقاط الانتباه',rec:'توصيات',pi:'الوثائق الواجب جمعها',fia:'درجة الموثوقية',
    k:{propriete:'الملك المسمى',requerant:'طالب التحفيظ',situation:'الموقع',consistance:'محتوى العقار',superficie_declaree:'المساحة المصرح بها',origine:'أصل التملك',charges:'التحملات'},l:{nord:'شمالا',est:'شرقا',sud:'جنوبا',ouest:'غربا'},
    f:{bonne:'جيدة',moyenne:'متوسطة',faible:'ضعيفة'},note:'نص محرر بالذكاء الاصطناعي انطلاقا من معطيات الملف: يتعين مراجعته والمصادقة عليه من طرف مهني.'}};
window.iaSection=(L,D)=>{const F=D.ia&&D.ia[L];if(!F)return '';const t=LBL[L];
  const li=a=>(a&&a.length)?'<ul>'+a.map(x=>`<li>${esc(x)}</li>`).join('')+'</ul>':'<p>—</p>';
  return `<h3 class="pb">${t.t}</h3><p><b>${t.fia} :</b> ${esc(t.f[D.ia.fiabilite]||D.ia.fiabilite)}</p>
   <h4>${t.res}</h4><p>${esc(F.resume)}</p>
   <h4>${t.id}</h4><table class="dp-t">${Object.entries(t.k).map(([k,l])=>`<tr><th>${l}</th><td dir="auto">${esc(F.identification?.[k])}</td></tr>`).join('')}</table>
   <h4>${t.lim}</h4><table class="dp-t">${Object.entries(t.l).map(([k,l])=>`<tr><th>${l}</th><td dir="auto">${esc(F.limites?.[k])}</td></tr>`).join('')}</table>
   <h4>${t.an}</h4><p>${esc(F.analyse)}</p><h4>${t.vig}</h4>${li(F.vigilance)}<h4>${t.rec}</h4>${li(F.recommandations)}<h4>${t.pi}</h4>${li(F.pieces)}
   <p class="dp-av">${t.note}</p>`};
}
