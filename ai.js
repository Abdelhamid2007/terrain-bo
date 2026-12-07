'use strict';
/* Fiche terrain rédigée par Claude (clé API de l'utilisateur, gardée dans ce navigateur) */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc;
const KEY_STORE='terrain-bo:claude-key';
const SDK_URL='https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.12.0/+esm';
const MODEL='claude-opus-5-5';
const getKey=()=>{try{return localStorage.getItem(KEY_STORE)||''}catch(e){return ''}};
const setKey=k=>{try{k?localStorage.setItem(KEY_STORE,k):localStorage.removeItem(KEY_STORE)}catch(e){}};

/* Schéma de sortie : la même fiche en français et en arabe */
const STR={type:'string'},ARR={type:'array',items:{type:'string'}};
const FICHE={type:'object',additionalProperties:false,required:['resume','identification','limites','analyse','vigilance','recommandations','pieces'],properties:{
  resume:STR,
  identification:{type:'object',additionalProperties:false,required:['propriete','requerant','situation','consistance','superficie_declaree','origine','charges'],properties:{propriete:STR,requerant:STR,situation:STR,consistance:STR,superficie_declaree:STR,origine:STR,charges:STR}},
  limites:{type:'object',additionalProperties:false,required:['nord','est','sud','ouest'],properties:{nord:STR,est:STR,sud:STR,ouest:STR}},
  analyse:STR,vigilance:ARR,recommandations:ARR,pieces:ARR}};
const SCHEMA={type:'object',additionalProperties:false,required:['fr','ar','fiabilite'],properties:{fr:FICHE,ar:FICHE,fiabilite:{type:'string',enum:['bonne','moyenne','faible']}}};

const SYSTEM=`Tu es un ingénieur géomètre-topographe marocain expérimenté. Tu rédiges la fiche terrain d'un dossier foncier (réquisition d'immatriculation ou titre foncier) à partir :
- du texte d'un avis publié au Bulletin Officiel du Maroc (souvent ancien, en arabe, avec des erreurs d'OCR) ;
- des bornes levées sur le terrain (coordonnées Lambert Maroc E/N), de la superficie et des longueurs calculées ;
- des informations saisies par l'opérateur.

Règles :
- N'invente aucun fait. Si une information n'est pas dans les données, écris « Non renseigné » (en arabe « غير مدلى به »).
- Corrige seulement les erreurs d'OCR évidentes et signale-les dans l'analyse.
- Compare la superficie déclarée au BO et la superficie levée, et commente l'écart (tolérance usuelle de quelques %).
- Vérifie la cohérence des limites (riverains) du BO avec le terrain quand elles sont données.
- Les points de vigilance et recommandations sont concrets et utiles à un opérateur sur le terrain (bornes à vérifier, pièces à demander à la Conservation foncière, etc.).
- Superficies au format marocain « X ha Y a Z ca ».
- Produis la même fiche en français (fr) et en arabe administratif marocain (ar), avec les mêmes faits. Garde les chiffres en chiffres latins.
- fiabilite : bonne si l'avis est complet et cohérent avec le levé, moyenne s'il manque des éléments, faible si l'avis est très partiel ou incohérent.`;

function buildInput(D){const f=T.S.features.find(x=>x.id===D.featureId),bo=D.bo||{};
  const lines=[`Dossier : ${D.type==='TF'?'titre foncier':'réquisition'} n° ${D.numero}`,'',`TEXTE DE L'AVIS DU BULLETIN OFFICIEL :`,D.boTexte||'(aucun)','',
    `CHAMPS DÉJÀ LUS AUTOMATIQUEMENT (à vérifier) :`,JSON.stringify(bo,null,1)];
  if(f&&f.geom.type==='Polygon'){const pp=T.planParts(f);
    lines.push('',`LEVÉ DE TERRAIN (${pp.z==='EPSG:26191'?'Lambert Nord Maroc':'Lambert Sud Maroc'}) :`,...pp.V.map((v,i)=>`B${i+1} : E=${v[0].toFixed(2)} N=${v[1].toFixed(2)}`),
      ...pp.sides.map(s=>`Côté B${s.a}-B${s.b} : ${s.d.toFixed(2)} m`),`Superficie levée : ${T.haACa(pp.area)} (${Math.round(pp.area)} m²)`);
    const p=Object.fromEntries(Object.entries(f.props).filter(([k,v])=>v&&k!=='photo'&&k!=='_key'));lines.push('',`FICHE SAISIE PAR L'OPÉRATEUR :`,JSON.stringify(p,null,1));
    if(f.zone)lines.push(`Zone du plan d'aménagement : ${f.zone}`)}
  else lines.push('','LEVÉ DE TERRAIN : bornes non encore levées.');
  return lines.join('\n')}

async function generate(D){const key=getKey();if(!key)throw new Error('Clé API manquante');
  let Anthropic;try{({default:Anthropic}=await import(SDK_URL))}catch(e){throw new Error('Impossible de charger le module Claude (connexion internet ?)')}
  const client=new Anthropic({apiKey:key,dangerouslyAllowBrowser:true});
  let r;
  try{r=await client.beta.messages.create({model:MODEL,max_tokens:16000,betas:['server-side-fallback-2026-07-01'],fallbacks:'default',
    output_config:{effort:'medium',format:{type:'json_schema',schema:SCHEMA}},system:SYSTEM,messages:[{role:'user',content:buildInput(D)}]})}
  catch(e){const st=e?.status;throw new Error(st===401?'Clé API refusée : vérifiez-la':st===429?'Trop de demandes : réessayez dans une minute':st===529||st===503?'Claude est surchargé : réessayez':'Erreur Claude'+(st?' '+st:'')+' : '+(e?.message||e))}
  if(r.stop_reason==='refusal')throw new Error('Claude a refusé de rédiger cette fiche');
  if(r.stop_reason==='max_tokens')throw new Error('Réponse trop longue, réessayez');
  const txt=r.content.filter(b=>b.type==='text').map(b=>b.text).join('');
  return {...JSON.parse(txt),date:new Date().toISOString(),modele:r.model}}

/* Correction de l'avis (OCR) et extraction des champs par Claude */
const CH=['requisition','titre','propriete','requerant','situation','consistance','superficie_txt','nord','est','sud','ouest','depot','origine','charges','conservation'];
const OCR_SCHEMA={type:'object',additionalProperties:false,required:['texte_corrige','corrections','champs'],properties:{
  texte_corrige:STR,
  corrections:{type:'array',items:{type:'object',additionalProperties:false,required:['avant','apres'],properties:{avant:STR,apres:STR}}},
  champs:{type:'object',additionalProperties:false,required:CH,properties:Object.fromEntries(CH.map(k=>[k,STR]))}}};
const OCR_SYSTEM=`Tu corriges des avis fonciers du Bulletin Officiel du Maroc numérisés par OCR (arabe ou français, souvent des années 1910 à 1990).
- Corrige uniquement les erreurs de numérisation : lettres confondues, hamzas manquantes, mots coupés ou collés, chiffres mal lus. Ne change ni le sens, ni les noms propres, ni les nombres, sauf erreur évidente.
- N'ajoute aucune information absente du texte. Si un passage est illisible, laisse-le tel quel.
- Garde le vocabulaire juridique d'époque (مطلب تسجيل, المحافظ على الأملاك العقارية…) : ce n'est pas une erreur.
- corrections : la liste des changements faits, du plus important au moins important (au plus 40).
- champs : extrais les informations de l'avis qui porte le numéro demandé (requisition, titre, propriété dite, requérant, situation, consistance, superficie telle qu'écrite, limites nord/est/sud/ouest, date de dépôt, origine de propriété, charges, ville de la conservation foncière). Dans les anciens avis, « يمينا » ou « قبلة » désignent le sud. Chaîne vide si l'information est absente.`;
async function correctOCR(D){const key=getKey();if(!key)throw new Error('Clé API manquante');
  let Anthropic;try{({default:Anthropic}=await import(SDK_URL))}catch(e){throw new Error('Impossible de charger le module Claude (connexion internet ?)')}
  const client=new Anthropic({apiKey:key,dangerouslyAllowBrowser:true});let r;
  try{r=await client.beta.messages.create({model:MODEL,max_tokens:16000,betas:['server-side-fallback-2026-07-01'],fallbacks:'default',
    output_config:{effort:'medium',format:{type:'json_schema',schema:OCR_SCHEMA}},system:OCR_SYSTEM,
    messages:[{role:'user',content:`Numéro demandé : ${D.numero} (${D.type==='TF'?'titre foncier':'réquisition'})\n\nTexte OCR de l'avis :\n${D.boTexte}`}]})}
  catch(e){const st=e?.status;throw new Error(st===401?'Clé API refusée : vérifiez-la':st===429?'Trop de demandes : réessayez dans une minute':'Erreur Claude'+(st?' '+st:'')+' : '+(e?.message||e))}
  if(r.stop_reason==='refusal')throw new Error('Claude a refusé de traiter ce texte');
  if(r.stop_reason==='max_tokens')throw new Error('Texte trop long, réessayez');
  return JSON.parse(r.content.filter(b=>b.type==='text').map(b=>b.text).join(''))}
window.renderOCR=(D,done)=>{const box=$('#dOcrIA');if(!box)return;window.__ocrDone=done;
  if(!getKey()){box.innerHTML='<p class="mut">Pour une correction plus complète par Claude, enregistrez votre clé API à l\'étape 3.</p>';return}
  box.innerHTML=`<div class="row"><button class="btn" id="ocrGo">${D.ocr?'Recorriger':'Corriger le texte avec Claude'}</button></div>`;
  $('#ocrGo').onclick=async()=>{const b=$('#ocrGo');b.disabled=true;b.textContent='Claude corrige le texte…';
    try{const o=await correctOCR(D);D.ocr={texte_corrige:o.texte_corrige,corrections:o.corrections||[],date:new Date().toISOString()};
      const bo=D.bo||{};for(const k of CH){const v=(o.champs?.[k]||'').trim();if(v)bo[k]=v}
      if(bo.superficie_txt&&window.TBO_parseSurf)bo.superficie_m2=window.TBO_parseSurf(bo.superficie_txt);D.bo=bo;
      T.toast('Texte corrigé et champs remplis par Claude : vérifiez-les');done()}
    catch(e){T.toast(e.message,6000);b.disabled=false;b.textContent='Corriger le texte avec Claude'}}};

/* Bloc dans la fenêtre du dossier */
window.renderIA=(D,save)=>{const box=$('#dIA');if(!box)return;const key=getKey();
  box.innerHTML=`<h3>3. Fiche terrain par Claude (IA)</h3>
   ${key?`<div class="row"><button class="btn pri" id="iaGo">${D.ia?'Régénérer':'Générer'} la fiche avec Claude</button><button class="btn sm" id="iaKeyDel">Changer de clé</button></div>`
     :`<p class="mut">Collez votre clé API Claude une seule fois. Elle reste dans ce navigateur et n'est envoyée qu'à Anthropic.</p>
       <div class="row"><input id="iaKey" type="password" autocomplete="off" placeholder="sk-ant-…" style="flex:1"><button class="btn" id="iaKeySave">Enregistrer</button></div>`}
   <div id="iaOut" class="mut" style="margin-top:6px">${D.ia?`Fiche prête (${esc(new Date(D.ia.date).toLocaleString('fr-FR'))}, fiabilité ${esc(D.ia.fiabilite)}). Elle sera ajoutée au PDF.<div class="card" style="color:var(--ink)">${esc(D.ia.fr?.resume||'')}</div>`:''}</div>`;
  if($('#iaKeySave'))$('#iaKeySave').onclick=()=>{const k=$('#iaKey').value.trim();if(!/^sk-ant-/.test(k)){T.toast('Ce n\'est pas une clé API Claude (elle commence par sk-ant-)');return}setKey(k);window.renderIA(D,save);if(window.renderOCR&&D.boTexte&&window.__ocrDone)window.renderOCR(D,window.__ocrDone)};
  if($('#iaKeyDel'))$('#iaKeyDel').onclick=()=>{setKey('');window.renderIA(D,save)};
  if($('#iaGo'))$('#iaGo').onclick=async()=>{const b=$('#iaGo'),out=$('#iaOut');if(!D.boTexte&&!D.featureId){T.toast('Ajoutez d\'abord l\'avis du BO ou les bornes');return}
    b.disabled=true;b.textContent='Claude rédige la fiche…';out.textContent='Cela prend en général 20 à 60 secondes.';
    try{D.ia=await generate(D);save();T.toast('Fiche terrain rédigée par Claude')}catch(e){out.textContent=e.message;T.toast(e.message,6000)}
    window.renderIA(D,save)}};

/* Section du PDF */
const LBL={fr:{t:'Fiche terrain (rédigée par IA – Claude)',res:'Synthèse',id:'Identification',lim:'Limites',an:'Analyse',vig:'Points de vigilance',rec:'Recommandations',pi:'Pièces à réunir',fia:'Fiabilité',
    k:{propriete:'Propriété dite',requerant:'Requérant',situation:'Situation',consistance:'Consistance',superficie_declaree:'Superficie déclarée',origine:'Origine de propriété',charges:'Charges'},l:{nord:'Nord',est:'Est',sud:'Sud',ouest:'Ouest'},
    f:{bonne:'bonne',moyenne:'moyenne',faible:'faible'},note:'Texte rédigé par une IA à partir des données du dossier : à relire et valider par un professionnel.'},
  ar:{t:'البطاقة الميدانية (محررة بالذكاء الاصطناعي – Claude)',res:'ملخص',id:'التعريف',lim:'الحدود',an:'تحليل',vig:'نقاط الانتباه',rec:'توصيات',pi:'الوثائق الواجب جمعها',fia:'درجة الموثوقية',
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
