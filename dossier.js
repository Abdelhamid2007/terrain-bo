'use strict';
/* Dossier foncier complet : n° TF / réquisition → avis du BO → parcelle QField → PDF FR / AR */
{
const T=window.TBO, $=s=>document.querySelector(s), esc=T.esc;
const S=()=>T.S;
if(!S().dossiers){S().dossiers={};T.save()}

/* ---------- Normalisation des identifiants ---------- */
const AR_DIG='٠١٢٣٤٥٦٧٨٩';
const latin=s=>String(s??'').replace(/[٠-٩]/g,d=>AR_DIG.indexOf(d));
const normId=s=>latin(s).toLowerCase().replace(/[^\d\/a-z]/g,'');
const sameId=(a,b)=>{a=normId(a);b=normId(b);if(!a||!b)return false;if(a===b)return true;
  const [a1,a2]=a.split('/'),[b1,b2]=b.split('/');return a1===b1&&(!a2||!b2||a2===b2)};

/* ---------- Superficie « 1 ha 20 a 15 ca » → m² ---------- */
function parseSurf(txt){if(!txt)return null;const t=latin(txt).replace(/,/g,'.');
  const g=(re)=>{const m=t.match(re);return m?parseFloat(m[1]):0};
  const ha=g(/(\d+(?:\.\d+)?)\s*(?:ha\b|hectares?|هكتار(?:ات|ا)?)/i)||(/هكتار\s+واحد/.test(t)?1:0),a=g(/(\d+(?:\.\d+)?)\s*(?:a\b|ares?\b|آرات|آرا|آر|ارات|ارا|ار(?![\u0600-\u06FF]))/i)||(/(?:^|\s)آر\s+واحد/.test(t)?1:0),ca=g(/(\d+(?:\.\d+)?)\s*(?:ca\b|centiares?|سنتيار(?:ات)?|سنتيارا)/i),m2=g(/(\d+(?:\.\d+)?)\s*(?:m²|m2|mètres? carrés?|متر(?:ا)?\s+مربع)/i),cm=g(/(\d+)\s*سنتيمتر(?:ا|ات)?(?:\s+مربع)?/);
  const v=ha*10000+a*100+ca+m2+(m2&&cm?cm/100:0);return v>0?v:null}

/* ---------- Correction des erreurs de scan (OCR) fréquentes dans les anciens BO ---------- */
const OCR_FIX=[['غروبا','غربا'],['طاريء','طارئ'],['طاري','طارئ'],['مورخ','مؤرخ'],['مورخة','مؤرخة'],['ادنى','أدنى'],['الاملاك','الأملاك'],['الشريكة','الشركة'],['شريكة','شركة'],
  ['خافية الاسم','خفية الاسم'],['راس مالها','رأس مالها'],['مركزها الاشتراكي','مركزها الاجتماعي'],['ميترا','مترا'],['فاطنون','قاطنون'],['المودية','المؤدية'],['بانه','بأنه'],['بانها','بأنها'],
  ['وانه','وأنه'],['وانها','وأنها'],['ارادت','أرادت'],['ارادوا','أرادوا'],['اولاد','أولاد'],['احمد','أحمد'],['ابراهيم','إبراهيم'],['اسفي','آسفي'],['الى','إلى'],['المذكوره','المذكورة'],
  ['هكتارات و','هكتارات و'],['ملاكة','مالكة'],['ملاكين','مالكين'],
  ['السيو','السيد'],['صاحته','مساحته'],['واسعدود','والمحدود'],['شالا','شمالا'],['بمينا','يمينا'],['وبمينا','ويمينا'],['المنزوج','المتزوج'],['الشياخ','الشياع'],['الشباع','الشياع'],['التباع','الشياع'],['ويصفه','وبصفته'],['بصفه','بصفته']];
const AR='\u0600-\u06FF';
function fixOCR(txt){let n=0;let t=String(txt||'');
  for(const [a,b] of OCR_FIX){if(a===b)continue;const re=new RegExp('(?<!['+AR+'])'+a.replace(/\s+/g,'\\s+')+'(?!['+AR+'])','g');t=t.replace(re,()=>{n++;return b})}
  t=t.replace(/(?<![\u0600-\u06FF])تمر\s+(\d)/g,(m,d)=>{n++;return 'رقم '+d});
  return {t,n}}

/* ---------- Lecture d'un avis du BO (français ou arabe) ---------- */
function parseBO(raw){const t=fixOCR(latin(raw)).t.replace(/\s+/g,' ').trim(),o={};
  const m=(re,i=1)=>{const r=t.match(re);return r?r[i].trim().replace(/[\s,;:.]+$/,''):''};
  o.requisition=m(/r[ée]quisition\s*(?:d['’]immatriculation\s*)?(?:n[°ºo]\.?|num[ée]ro)\s*(\d+(?:\s*\/\s*\d+)?)/i)||m(/مطلب(?:\s+التحفيظ)?\s*(?:رقم|عدد)\s*(\d+(?:\s*\/\s*\d+)?)/);
  o.titre=m(/titre\s+foncier\s*(?:n[°ºo]\.?|num[ée]ro)?\s*(\d+(?:\s*\/\s*\d+)?)/i)||m(/الرسم\s+العقاري\s*(?:رقم|عدد)?\s*(\d+(?:\s*\/\s*\d+)?)/);
  o.propriete=m(/(?:propri[ée]t[ée]\s+dite|d[ée]nomm[ée]e?|le\s+nom\s+de|appel[ée]e?)\s*:?\s*[«"“]\s*([^»"”]+)[»"”]/i)||m(/(?:المسمى|المسماة|الملك المسمى|تسميه|تسميته|يسميه|تسميتها)\s*:?\s*[«"“]\s*([^»"”]+)[»"”]/)||m(/(?:ي|ت)سم(?:ي|ا|و)?(?:ه|ها|اه|وه)\s+(ب[^،,؛;.]{1,60}?)(?=\s+(?:المشتمل|المتشمل|الكائن|الواقع|عبارة)|\s*[،,؛;.]|$)/)||m(/(?:تسميه|تسميته|يسميه|يسموه|تسميتها|المسمى|المسماة)\s+([^،,؛;.]{3,60}?)(?=\s*(?:،|,|؛|;|\.|الكائن|الواقع|عبارة|المشتمل|المحتوي|$))/);
  o.propriete=o.propriete.replace(/^ب(?=\S{2,})/,'');
  o.requerant=m(/(?:requ[ée]rante?s?|demandeurs?)\s*:?\s*((?:M\.|Mme|Mlle|MM\.|Monsieur|Madame|la soci[ée]t[ée]|l['’][ÉE]tat)[^,;]+)/i)||m(/(?:déposée|deposee)[^,]*,\s*((?:M\.|Mme|Mlle|MM\.|Monsieur|Madame|la soci[ée]t[ée])[^,;]+)/i)||m(/طالب(?:ة|و)?\s+(?:التحفيظ|التسجيل)\s*:\s*([^،,؛;]+)/)||m(/طالب(?:ة|و)?\s+التسجيل\s+(?!ب)(.+?)(?=\s+(?:الساكن|القاطن|الذي|مركزها|نائب|النائب|الجاعل|القائم)|\s+-|\s*[،,؛;]|$)/)
    ||m(/(?:فان|فإن)\s+(?:\(?\d\)?\s*|أولا\s+|اولا\s+)?((?:السيد|السيدة|السادة|السي|القائد|الحاج|الشركة|شركة|الدولة|ورثة)[^،,؛;()]{2,140}?)(?=\s+(?:المتزوج|المتزوجة|العازب|المولود|المولو|القائم|الساكن|الساكنة|النائب|الجاعل|الجاعلة|الذي|اللذان|الذين|طلب|طلبت|بصفت|راس|رأس|بالمرأة)|\s*[،,؛;(]|$)/);
  if(o.requerant&&/(?:فان|فإن)[^.]{0,400}?(?:ثانيا|\(2\)|مع\s+2\s|مع\s+\(2\))/.test(t)&&!/ومن معه/.test(o.requerant))o.requerant+=' ومن معه';
  o.superficie_txt=m(/superficie\s*(?:totale\s*)?(?:de\s*|:\s*)?((?:\d+(?:[.,]\d+)?\s*(?:ha|hectares?|a|ares?|ca|centiares?|m²|m2)\b\s*)+)/i)||m(/(?:مساحت(?:ه|ها)|المساحة)\s*:?\s*((?:\d+(?:[.,]\d+)?\s*(?:هكتارات|هكتارا|هكتار|آرات|آرا|آر|ارا|ار|سنتيارات|سنتيارا|سنتيار|مترا\s+مربعا|متر\s+مربع|سنتيمترا)\s*(?:و\s*)?)+)/)||m(/(?:مساحت(?:ه|ها)|المساحة)\s*:?\s*((?:هكتار|آر)\s+واحد)/);
  o.superficie_txt=o.superficie_txt.replace(/\s+و$/,'');
  o.superficie_m2=parseSurf(o.superficie_txt);
  o.situation=m(/situ[ée]e?\s+(?:à|au|aux|dans|en)\s+([^;.]+?)(?:,\s*(?:d['’]une|consistant|limit)|[;.])/i)||m(/(?:الكائن(?:ة)?|الواقع(?:ة)?)\s+(?:ب|في)?\s*([^،,؛;.]+?)(?=\s*(?:الذي مساحته|التي مساحتها|مساحته|مساحتها|والمحدود|المحدود|طالب|طالبة|-\s|وقع التحديد|المحافظ|[،,؛;.]|$))/);
  o.consistance=m(/consistant\s+en\s+([^,;.]+)/i)||m(/(?:عبارة عن|يتكون من|المشتمل على|المحتوي على)\s*([^،,؛;.]+?)(?=\s*(?:الكائن|الواقع|[،,؛;.]|$))/);
  const li=t.search(/المحدود|محدود|يحده|تحده|حدوده|limit[ée]e?s?\s*:|limit[ée]e?\s+(?:au|à)/i),tl=li>=0?t.slice(li):/[\u0600-\u06FF]{3}/.test(t)?'':t;
  const ml=re=>{const r=tl.match(re);return r?r[1].trim().replace(/[\s,;:.]+$/,''):''};
  const lim=(fr,ar)=>ml(new RegExp('(?:au|à l[\'’])\\s*'+fr+'\\s*[,:]?\\s*(?:par\\s+)?([^;]+?)(?=\\s*(?:;|(?<!\\b(?:M|Mme|Mlle|MM|r[ée]q|n°|St|Ste))\\.(?:\\s|$)|au\\s+(?:nord|sud)\\b|à l[\'’](?:est|ouest)\\b|$))','i'))||ml(new RegExp('(?<![\u0600-\u06FF])(?:و)?'+ar+'(?![\u0600-\u06FF])\\s*:?\\s*([^؛;.]+?)(?=\\s*(?:؛|;|\\.|(?<![\u0600-\u06FF])و?(?:شمالا|جوفا|جنوبا|قبلة|يمينا|شرقا|غربا|غروبا)(?![\u0600-\u06FF])|و?\\s*صرح|كلهم|المحافظ|تاريخ النشر|القطعة|-\\s|#|$))'));
  o.nord=lim('nord','(?:شمالا|جوفا)');o.est=lim('est','شرقا');o.sud=lim('sud','(?:جنوبا|قبلة|يمينا)');o.ouest=lim('ouest','(?:غربا|غروبا)');
  ['nord','est','sud','ouest'].forEach(k=>{o[k]=o[k].replace(/\s+و$/,'').replace(/^ب(?=ال)/,'').trim()});
  if(/^و?(?:قبيلة|قبلة)$/.test(o.nord))o.nord=o.sud;
  o.depot=m(/d[ée]pos[ée]e?\s+le\s+(\d{1,2}(?:er)?[\s\/.-]+(?:\d{1,2}|[a-zéûô]+)[\s\/.-]+\d{2,4})/i)||m(/(?:المودع في|للمحافظة في|للمحافظة بتاريخ)\s*(\d{1,2}\s*[\/\-. ]?\s*(?:\d{1,2}|[^\s\d]+)\s*[\/\-. ]?\s*(?:سنة\s+)?\d{2,4})/);
  o.bornage=m(/(?:وقع|تم|انتهى)\s+التحديد\s+(?:في\s+|ب)?(?:تاريخ\s+)?(\d{1,2}\s+[^\s\d]+\s+(?:سنة\s+)?\d{4})/)||m(/bornage\s+(?:a\s+eu\s+lieu|effectu[ée])\s+le\s+(\d{1,2}(?:er)?\s+\S+\s+\d{4})/i);
  o.origine=m(/(?:en\s+vertu\s+d['’]?(?:un|une|e)?|propri[ée]taire\s+en\s+vertu\s+d['’]?(?:un|une)?)\s*([^.;]+)/i)||m(/بمقتضى\s+(?!مطلب)([^.؛;]+?)(?=\s+(?:له الملك|تاريخ النشر|المصدر|المحافظ)|\s*#|[.؛;]|$)/);
  o.charges=m(/((?:il n['’]existe|aucune)\s[^.;]*(?:charge|droit)[^.;]*)/i)||m(/((?:لا يوجد|لا توجد|لا علم له|لا علم لها|أي تحمل)[^.؛;]*?)(?=\s+و(?:انه|أنه|انها)|[.؛;]|$)/);
  o.bo_numero=m(/\bBO[_\s-]*(\d{3,5})(?:[_\s-]*(?:Ar|Fr))?\b/i)||m(/bulletin\s+officiel\s*n[°ºo]\.?\s*(\d{3,5})/i)||m(/الجريدة\s+الرسمية\s*(?:عدد|رقم)\s*(\d{3,5})/);
  o.bo_date=m(/\b((?:18|19|20)\d{2}-\d{2}-\d{2})\b/);
  o.bo_page=m(/(?:صفحة|page)\s*:?\s*(\d{1,4})/i);
  o.bo_langue=/\bBO[_\s-]*\d{3,5}[_\s-]*Ar\b/i.test(t)?'Arabe':/\bBO[_\s-]*\d{3,5}[_\s-]*Fr\b/i.test(t)?'Français':'';
  o.type=/cl[ôo]ture\s+de\s+bornage|انتهاء التحديد|اختتام التحديد|وقع التحديد/i.test(t)?'Avis de clôture de bornage':/extrait|r[ée]quisition|مطلب/i.test(t)?'Extrait de réquisition':'Avis';
  return o}
const BO_FIELDS=[['type','Type d\'avis'],['requisition','N° réquisition'],['titre','N° titre foncier'],['propriete','Propriété dite'],['requerant','Requérant'],['situation','Situation'],['consistance','Consistance'],['superficie_txt','Superficie déclarée'],['nord','Limite nord'],['est','Limite est'],['sud','Limite sud'],['ouest','Limite ouest'],['depot','Date de dépôt'],['bornage','Date du bornage'],['origine','Origine de propriété'],['charges','Charges et droits réels'],['bo_numero','N° du BO'],['bo_date','Date du BO'],['bo_page','Page du BO'],['conservation','Conservation foncière']];

/* ---------- Import automatique depuis bo.ai.mmsp.gov.ma ---------- */
const BO_HOST='https://bo.ai.mmsp.gov.ma';
const BO_RELAIS='https://terrain-bo.bahajjiabdelhamid.workers.dev';
const viaRelais=()=>location.hostname.endsWith('github.io')||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const boApi=()=>(S().boProxy||(viaRelais()?BO_RELAIS:BO_HOST)).replace(/\/+$/,'');
const track=e=>T.track&&T.track(e);
window.TBO_relais=()=>(S().boProxy||(viaRelais()?BO_RELAIS:'')).replace(/\/+$/,'');
async function boPost(body){if(!navigator.onLine)throw new Error('Pas de connexion Internet. Vos dossiers restent enregistrés ; réessayez quand le réseau revient.');
  const ac=new AbortController(),to=setTimeout(()=>ac.abort(),25000);let r;
  try{r=await fetch(boApi()+'/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ac.signal})}
  catch(e){track('erreur_bo');throw new Error(e.name==='AbortError'?'Le Bulletin Officiel met trop de temps à répondre. Réessayez dans un moment.':'Le Bulletin Officiel est injoignable (site ou relais en panne, ou Internet coupé). Réessayez plus tard, ou collez le texte de l\'avis à la main.')}
  finally{clearTimeout(to)}
  if(!r.ok){track('erreur_bo');throw new Error(r.status>=500?'Le site du Bulletin Officiel est en panne pour le moment ('+r.status+'). Réessayez plus tard.':r.status===429?'Trop de recherches d\'un coup : attendez une minute.':'Le Bulletin Officiel a refusé la recherche ('+r.status+').')}
  try{return await r.json()}catch(e){track('erreur_bo');throw new Error('Réponse illisible du Bulletin Officiel. Réessayez.')}}
const reEsc=x=>x.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&');
function extractAvis(text,num){const n=latin(num).split('/')[0].trim();if(!n)return null;
  const head=/(?:مطلب(?:\s+التحفيظ)?\s*(?:عدد|رقم)|الرسم\s+العقاري\s*(?:عدد|رقم)|r[ée]quisition\s*(?:n[°ºo]\.?)?|titre\s+foncier\s*(?:n[°ºo]\.?)?)\s*\d+/gi;
  const marks=[...text.matchAll(head)].map(m=>({i:m.index,s:m[0]}));
  const own=new RegExp('(?:^|\\D)'+reEsc(n)+'(?:\\D|$)');
  const k=marks.findIndex(m=>own.test(m.s));
  if(k>=0){const end=marks[k+1]?marks[k+1].i:text.length;return {seg:text.slice(marks[k].i,end).trim(),exact:true}}
  const i=text.search(own);if(i<0)return null;return {seg:text.slice(Math.max(0,i-600),i+1800).trim(),exact:false}}
const REGIONS=[
 ['tanger','Tanger-Tétouan-Al Hoceïma',['طنجة','تطوان','الحسيمة','العرائش','القصر الكبير','شفشاون','وزان','tanger','tétouan','tetouan','larache','hoceima','chefchaouen']],
 ['oriental','Oriental',['وجدة','الناظور','بركان','تاوريرت','جرادة','فجيج','الدريوش','oujda','nador','berkane','taourirt','figuig']],
 ['fes','Fès-Meknès',['فاس','مكناس','تازة','صفرو','افران','الحاجب','بولمان','تاونات','مولاي يعقوب','fès','fes','meknès','meknes','taza','sefrou','ifrane']],
 ['rabat','Rabat-Salé-Kénitra',['الرباط','سلا','القنيطرة','تمارة','الخميسات','سيدي قاسم','سيدي سليمان','بور ليوطي','زعير','rabat','salé','sale','kénitra','kenitra','témara','temara','khémisset','khemisset','port-lyautey']],
 ['benimellal','Béni Mellal-Khénifra',['بني ملال','خنيفرة','خريبكة','الفقيه بن صالح','ازيلال','قصبة تادلة','تادلة','beni mellal','béni mellal','khénifra','khenifra','khouribga','azilal','tadla']],
 ['casablanca','Casablanca-Settat',['الدار البيضاء','المحمدية','فضالة','سطات','الجديدة','برشيد','بنسليمان','الشاوية','مديونة','زناتة','سيدي بنور','مازكان','casablanca','mohammedia','fédala','fedala','settat','el jadida','mazagan','berrechid','benslimane','chaouia']],
 ['marrakech','Marrakech-Safi',['مراكش','اسفي','الصويرة','قلعة السراغنة','الرحامنة','شيشاوة','الحوز','اليوسفية','موكادور','marrakech','safi','essaouira','mogador','kelaa','chichaoua']],
 ['draa','Drâa-Tafilalet',['الرشيدية','ورزازات','زاكورة','تنغير','ميدلت','قصر السوق','تافيلالت','errachidia','ouarzazate','zagora','tinghir','midelt','ksar es souk','tafilalet']],
 ['souss','Souss-Massa',['اكادير','تارودانت','تزنيت','انزكان','اشتوكة','طاطا','agadir','taroudant','tiznit','inezgane','tata']],
 ['guelmim','Guelmim-Oued Noun',['كلميم','طانطان','سيدي افني','اسا','guelmim','tan-tan','tan tan','sidi ifni']],
 ['laayoune','Laâyoune-Sakia El Hamra',['العيون','السمارة','بوجدور','طرفاية','laâyoune','laayoune','smara','boujdour','tarfaya']],
 ['dakhla','Dakhla-Oued Ed-Dahab',['الداخلة','اوسرد','وادي الذهب','dakhla','aousserd']]];
const normAr=x=>String(x||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
const regionOf=txt=>{const t=normAr(txt);return REGIONS.filter(([,,ks])=>ks.some(k=>t.includes(normAr(k)))).map(r=>r[0])};
window.TBO_REGIONS=REGIONS;
async function boFetch(num){const n=latin(num).split('/')[0].trim();
  const j=await boPost({usecase:'bulletinOfficiel',keywords:[n],filters:{},mandatories:[],limit:30,offset:0});
  return (j.results||[]).map(x=>{const e=extractAvis(String(x.text||''),num);if(!e)return null;const md=x.metadata||{};
    const cons=(e.seg.match(/المحافظ(?:ة)?\s+على\s+الاملاك\s+العقارية\s+ب([^\s:،,]+(?:\s+[^\s:،,]+)?)/)||String(x.text).match(/المحافظ(?:ة)?\s+على\s+الاملاك\s+العقارية\s+ب([^\s:،,]+(?:\s+[^\s:،,]+)?)/)||[])[1]||'';
    const tx=String(x.text||''),si=tx.indexOf(e.seg),ctx=si>=0?tx.slice(si,si+e.seg.length+300):e.seg;
    const regs=cons?regionOf(cons):[];const regions=regs.length?regs:regionOf(ctx);
    return {id:String(x.id),date:String(md.date||''),source:String(md.source||''),page:md.page_number,seg:e.seg,exact:e.exact,cons,regions,suffixOk:!/\//.test(num)||e.seg.includes(latin(num).replace(/\s/g,''))}}).filter(Boolean)
    .sort((a,b)=>(b.exact-a.exact)||(b.suffixOk-a.suffixOk))}
async function boPdf(id,page){const r=await fetch(boApi()+'/api/usecases/bulletinOfficiel/documents/'+encodeURIComponent(id)+'/pdf');const j=await r.json();
  if(!j.available||!j.url)throw new Error('PDF indisponible');return (j.url.startsWith('http')?'':BO_HOST)+j.url+(page!=null?'#page='+(Number(page)+1):'')}
function useAvis(c){track('avis_importe');D.ocr=null;setTimeout(()=>{if(LAST&&LAST.num===D.numero){histFrom(LAST.list);if($('#dHist'))renderHist()}},0);D.boTexte=c.seg+`\nتاريخ النشر ${c.date}\nالمصدر (ملف PDF) ${c.source}\nصفحة ${c.page??''}`;D.boId=c.id;D.boPage=c.page;
  D.bo=Object.fromEntries(Object.entries(parseBO(D.boTexte)).filter(([k,v])=>v!==''&&v!==null));if(!D.bo.requisition&&D.type==='R')D.bo.requisition=D.numero;if(c.cons)D.bo.conservation=c.cons;persist()}

/* ---------- Import QField : GeoPackage (.gpkg) ---------- */
const P4={4326:'+proj=longlat +datum=WGS84 +no_defs',3857:'+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +no_defs',
  32629:'+proj=utm +zone=29 +datum=WGS84 +units=m +no_defs',32630:'+proj=utm +zone=30 +datum=WGS84 +units=m +no_defs',
  4261:'+proj=longlat +a=6378249.2 +b=6356515 +towgs84=31,146,47,0,0,0,0 +no_defs'};
Object.entries(P4).forEach(([k,v])=>proj4.defs('EPSG:'+k,v));
let SQL=null;
async function loadSQL(){if(SQL)return SQL;if(typeof initSqlJs==='undefined')throw new Error('Module SQLite absent');
  SQL=await initSqlJs({locateFile:f=>'lib/'+f});return SQL}
function readWKB(dv,o){const le=dv.getUint8(o)===1;o+=1;let type=dv.getUint32(o,le);o+=4;
  let dim=2;if(type&0x80000000)dim++;if(type&0x40000000)dim++;type&=0xFFFF;
  if(type>3000){dim=4;type-=3000}else if(type>2000){dim=3;type-=2000}else if(type>1000){dim=3;type-=1000}
  if(dv._srid&&false){}
  const pt=()=>{const x=dv.getFloat64(o,le),y=dv.getFloat64(o+8,le);o+=8*dim;return [x,y]};
  const u32=()=>{const v=dv.getUint32(o,le);o+=4;return v};
  const line=()=>{const n=u32(),a=[];for(let i=0;i<n;i++)a.push(pt());return a};
  const poly=()=>{const n=u32(),a=[];for(let i=0;i<n;i++)a.push(line());return a};
  let g;
  if(type===1)g={type:'Point',coordinates:pt()};
  else if(type===2)g={type:'LineString',coordinates:line()};
  else if(type===3)g={type:'Polygon',coordinates:poly()};
  else if(type>=4&&type<=7){const n=u32(),parts=[];for(let i=0;i<n;i++){const r=readWKB(dv,o);o=r.o;parts.push(r.g)}
    g=type===4?{type:'MultiPoint',coordinates:parts.map(p=>p.coordinates)}:type===5?{type:'MultiLineString',coordinates:parts.map(p=>p.coordinates)}:type===6?{type:'MultiPolygon',coordinates:parts.map(p=>p.coordinates)}:{type:'GeometryCollection',geometries:parts}}
  else throw new Error('Géométrie non gérée : '+type);
  return {g,o}}
function gpkgGeom(blob){if(!blob||blob.length<8)return null;const dv=new DataView(blob.buffer,blob.byteOffset,blob.byteLength);
  if(blob[0]===0x47&&blob[1]===0x50){const flags=blob[3],env=(flags>>1)&7,envLen=[0,32,48,48,64][env]||0;if(flags&0x10)return null;return readWKB(dv,8+envLen).g}
  return readWKB(dv,0).g}
const mapCoords=(g,fn)=>{const r=c=>typeof c[0]==='number'?fn(c):c.map(r);return g.type==='GeometryCollection'?{...g,geometries:g.geometries.map(x=>mapCoords(x,fn))}:{...g,coordinates:r(g.coordinates)}};
function simplifyGeom(g){ // MultiPolygon à une seule partie → Polygon ; arrondi
  if(g.type==='MultiPolygon'&&g.coordinates.length===1)g={type:'Polygon',coordinates:g.coordinates[0]};
  if(g.type==='MultiPoint'&&g.coordinates.length===1)g={type:'Point',coordinates:g.coordinates[0]};
  if(g.type==='MultiLineString'&&g.coordinates.length===1)g={type:'LineString',coordinates:g.coordinates[0]};
  return mapCoords(g,c=>[+c[0].toFixed(7),+c[1].toFixed(7)])}
const GUESS=[['num_tf',/^(n_?|num_?|no_?)?(tf|titre(_?foncier)?)$|titre_?f|^ntf$/i],['num_requisition',/r[ée]q/i],['propriete_dite',/dite|nom_?prop|propriete$|denomination/i],
  ['proprietaire',/proprio|propri[ée]taire|requ[ée]rant|owner/i],['commune',/commune|cr\b|cu\b/i],['lieu_dit',/lieu|douar|quartier|situation/i],['observation',/obs|remarq|comment/i]];
async function importGpkg(file){const SQLm=await loadSQL();const buf=new Uint8Array(await file.arrayBuffer());const db=new SQLm.Database(buf);
  const q=(sql,p)=>{const st=db.prepare(sql);if(p)st.bind(p);const out=[];while(st.step())out.push(st.getAsObject());st.free();return out};
  let layers=[];try{layers=q("SELECT c.table_name t,g.column_name gc,g.srs_id srs,s.organization o,s.organization_coordsys_id oid,s.definition def FROM gpkg_contents c JOIN gpkg_geometry_columns g ON g.table_name=c.table_name LEFT JOIN gpkg_spatial_ref_sys s ON s.srs_id=g.srs_id WHERE c.data_type='features'")}catch(e){db.close();throw new Error('Ce fichier n\'est pas un GeoPackage (.gpkg)')}
  let added=0,skipped=0;const layerNames=[];
  for(const L of layers){const epsg=(L.o||'').toUpperCase()==='EPSG'?L.oid:L.srs;let src='EPSG:'+epsg;
    if(!proj4.defs(src)){try{proj4.defs(src,L.def)}catch(e){}}
    if(!proj4.defs(src)){skipped++;continue}
    layerNames.push(L.t);
    const rows=q(`SELECT * FROM "${String(L.t).replace(/"/g,'""')}"`);
    for(const r of rows){const blob=r[L.gc];let g;try{g=gpkgGeom(blob)}catch(e){g=null}if(!g){skipped++;continue}
      if(epsg!==4326)g=mapCoords(g,c=>proj4(src,'EPSG:4326',[c[0],c[1]]));g=simplifyGeom(g);
      const attrs={};Object.entries(r).forEach(([k,v])=>{if(k!==L.gc&&!(v instanceof Uint8Array))attrs[k]=v});
      const props={_attrs:attrs,_couche:L.t,_source:'QField'};
      for(const [k,re] of GUESS){const col=Object.keys(attrs).find(c=>re.test(c)&&attrs[c]!==null&&attrs[c]!=='');if(col)props[k]=String(attrs[col])}
      const isPoly=g.type==='Polygon'||g.type==='MultiPolygon';
      const model=isPoly?'parcelle':g.type==='Point'?'borne':'observation';
      const key=L.t+'#'+(r.fid??r.ogc_fid??r.id??JSON.stringify(attrs).slice(0,60));
      const old=S().features.findIndex(f=>f.props._key===key);props._key=key;
      const feat={id:old>=0?S().features[old].id:T.uid(),model,geom:g,props,date:new Date().toISOString()};
      if(old>=0)S().features[old]=feat;else S().features.push(feat);added++}}
  db.close();T.save();T.drawFeatures();T.renderPane();
  return {added,skipped,layers:layerNames}}

/* ---------- Recherche d'une parcelle par n° (champs connus + tous les attributs QField) ---------- */
function findById(num){return S().features.filter(f=>f.geom.type==='Polygon'&&(sameId(f.props.num_tf,num)||sameId(f.props.num_requisition,num)||Object.values(f.props._attrs||{}).some(v=>v!==null&&/\d+\s*\/\s*\d+|^\d{3,}$/.test(String(v))&&sameId(v,num))))}

/* ---------- Fenêtre « Dossier complet » ---------- */
let D=null;
function openDossier(num,region,avis){num=latin(num||'').trim();const key=normId(num);
  D=S().dossiers[key]||{numero:num,type:/\//.test(num)?'R':'TF',bo:{},boTexte:'',featureId:null};D.numero=D.numero||num;if(region!==undefined&&region!==null){if(region!==D.region){D.region=region;D._autoTried=false}}D._showAll=false;
  if(!D.featureId||!S().features.some(f=>f.id===D.featureId)){const m=findById(num);D.featureId=m[0]?.id||null}
  if(avis){D.type=avis.type||D.type;D._autoTried=true;useAvis(avis)}
  render()}
window.openDossier=openDossier;
window.TBO_dos={get D(){return D},persist:()=>persist(),render:()=>render()};
window.TBO_parseSurf=parseSurf;window.TBO_parseBO=parseBO;window.TBO_extractAvis=extractAvis;
function persist(){D.maj=Date.now();S().dossiers[normId(D.numero)]=D;T.save();try{document.dispatchEvent(new CustomEvent('tbo-maj',{detail:normId(D.numero)}))}catch(e){}}
async function autoImport(){const box=$('#dCands');if(!box)return;box.innerHTML='<p class="mut">Recherche dans le Bulletin Officiel…</p>';
  let list;try{list=await boFetch(D.numero)}catch(e){box.innerHTML=`<div class="card err">${esc(e.message)}<div class="row" style="margin-top:6px"><button class="btn sm" id="dRetry">Réessayer</button></div><div class="mut">Vous pouvez aussi coller le texte de l'avis à la main ci-dessous.</div></div>`;box.querySelector('#dRetry').onclick=autoImport;return}
  LAST={num:D.numero,list:list.slice()};
  if(!list.length){track('avis_absent');box.innerHTML='<div class="card">Aucun avis trouvé pour ce numéro dans le Bulletin Officiel. Vérifiez le numéro, ou cherchez par nom du propriétaire. Vous pouvez aussi coller le texte de l\'avis à la main ci-dessous.</div>';return}
  const reg=D.region||'',all=list.length,regName=(REGIONS.find(r=>r[0]===reg)||[])[1]||'';
  if(reg&&!D._showAll){const f=list.filter(c=>c.regions.includes(reg));if(f.length)list=f;else{box.innerHTML=`<div class="card">Aucun avis de la région ${esc(regName)} pour ce numéro (${all} dans tout le Maroc). <button class="btn sm" id="dAll">Voir tous les avis</button></div>`;box.querySelector('#dAll').onclick=()=>{D._showAll=true;autoImport()};return}}
  if(list.length===1&&list[0].exact){useAvis(list[0]);render();T.toast('Avis importé depuis le BO '+list[0].source);return}
  box.innerHTML=`<p class="mut">${list.length} avis trouvé(s)${reg&&!D._showAll?` dans la région ${esc(regName)} (${all} dans tout le Maroc)`:''}. Choisissez le bon (ville, date).${reg&&!D._showAll&&list.length<all?' <button class="btn sm" id="dAll">Voir tous</button>':''}</p>`+list.map((c,i)=>`<div class="card"><div class="row"><b dir="ltr">${esc(c.source)}</b><span class="mut">${esc(c.date)} · page ${esc(c.page)}</span>${c.cons?`<span class="tag neu" dir="rtl">${esc(c.cons)}</span>`:''}${c.exact?'':'<span class="tag warn">mention</span>'}</div>
    <div dir="rtl" style="font-size:14px;margin:6px 0">${esc(c.seg.slice(0,260))}…</div><button class="btn sm pri" data-use="${i}">Utiliser cet avis</button></div>`).join('');
  if(box.querySelector('#dAll'))box.querySelector('#dAll').onclick=()=>{D._showAll=true;autoImport()};
  box.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{useAvis(list[+b.dataset.use]);render();T.toast('Avis importé : vérifiez les informations lues')})}
const MODELES=[['standard','Dossier standard'],['achat','Achat / vente'],['permis','Permis de construire'],['expertise','Expertise / évaluation']];
const MOD_TX={fr:{achat:['Achat / vente',['Note de renseignements à jour (charges et hypothèques)','Quitus fiscal (taxe sur les terrains non bâtis / services communaux)','Projet d\'acte (notaire ou adoul)']],permis:['Permis de construire',['Plan topographique signé par un ingénieur géomètre-topographe','Plan d\'architecte','Note de renseignements urbanistiques à jour']],expertise:['Expertise / évaluation',['Prix de référence de la zone (transactions récentes)','Photos récentes du terrain et des constructions','Rapport d\'expert agréé']]},
 ar:{achat:['شراء / بيع',['شهادة ملكية محينة (التحملات والرهون)','شهادة الإبراء الضريبي','مشروع العقد (موثق أو عدول)']],permis:['رخصة البناء',['تصميم طبوغرافي موقع من طرف مهندس مساح طبوغرافي','تصميم المهندس المعماري','مذكرة معلومات تعميرية محينة']],expertise:['خبرة / تقييم',['الأثمان المرجعية بالمنطقة (معاملات حديثة)','صور حديثة للعقار والبنايات','تقرير خبير معتمد']]}};
const STATUTS=['En préparation','Avis publié','Bornage fait','Opposition en cours','Titre établi','Classé'];
const fmtD=s=>{const d=new Date(s);return isNaN(d)?s:d.toLocaleDateString('fr-FR')};
let LAST=null;
const typeAvis=s=>/وقع التحديد|انتهاء التحديد|اختتام التحديد|cl[ôo]ture\s+de\s+bornage/i.test(s)?'Clôture de bornage':/اصلاح|إصلاح|استدراك|تصحيح|rectificati/i.test(s)?'Rectificatif':/بمقتضى مطلب|extrait|ملخص|خلاصة/i.test(s)?'Extrait de réquisition':'Avis';
function histFrom(list){const cons=D.bo&&D.bo.conservation,reg=D.region;
  let h=list.filter(c=>c.exact&&(cons?c.cons&&normAr(c.cons)===normAr(cons):reg?c.regions.includes(reg):true));
  if(!h.length&&D.boId)h=list.filter(c=>c.id===D.boId);
  h=h.map(c=>({id:c.id,date:c.date,source:c.source,page:c.page,type:typeAvis(c.seg),cons:c.cons})).sort((a,b)=>a.date<b.date?-1:1);
  const seen=new Set();h=h.filter(x=>{const k=x.id+x.type;if(seen.has(k))return false;seen.add(k);return true});
  D.historique=h;const b=[...h].reverse().find(x=>x.type==='Clôture de bornage');
  if(b){const d=new Date(b.date);if(!isNaN(d)){d.setMonth(d.getMonth()+2);D.opposition=d.toISOString().slice(0,10)}}else D.opposition='';persist()}
function renderHist(){const box=$('#dHist');if(!box)return;const h=D.historique;
  box.innerHTML=`<details${h&&h.length>1?' open':''}><summary class="mut" style="cursor:pointer;padding:6px 0">Historique de la réquisition au BO${h?` (${h.length} avis)`:''}</summary>
   ${h&&h.length?`<ol class="frise">${h.map(x=>`<li${x.id===D.boId?' class="cur"':''}><b>${esc(x.date)}</b> · ${esc(x.type)} <span class="mut">${esc(x.source)}${x.page!=null?' p. '+(Number(x.page)+1):''}${x.cons?' · '+esc(x.cons):''}</span></li>`).join('')}</ol>
     ${D.opposition?`<p class="mut">Fin du délai d'opposition (indicatif) : <b>${esc(fmtD(D.opposition))}</b>, deux mois après l'avis de clôture de bornage (art. 24 du dahir du 12 août 1913). À vérifier auprès de la Conservation foncière.</p>`:''}`
     :'<p class="mut">Pas encore cherché.</p>'}
   <button class="btn sm" id="dHistGo">${h?'Actualiser':'Chercher tous les avis de ce numéro'}</button></details>`;
  $('#dHistGo').onclick=async()=>{const b=$('#dHistGo');b.disabled=true;b.textContent='Recherche…';
    try{const list=LAST&&LAST.num===D.numero?LAST.list:await boFetch(D.numero);LAST={num:D.numero,list};histFrom(list);render()}catch(e){b.disabled=false;b.textContent='Réessayer';T.toast(e.message,6000)}}}
function render(){const fs=$('#formSheet'),f=S().features.find(x=>x.id===D.featureId),matches=findById(D.numero);
  const area=f?T.areaM2(f.geom):null,bo=D.bo||{},boA=bo.superficie_m2;
  fs.innerHTML=`<h2>Dossier ${D.type==='TF'?'TF':'réquisition'} ${esc(D.numero)}</h2>
  <div class="row"><label style="margin:0">Type</label><select id="dType" style="width:auto"><option value="R" ${D.type==='R'?'selected':''}>Réquisition</option><option value="TF" ${D.type==='TF'?'selected':''}>Titre foncier</option></select></div>
  <h3>1. Bulletin Officiel</h3>
  <label for="dReg">Région</label><select id="dReg"><option value="">Toutes les régions</option>${REGIONS.map(r=>`<option value="${r[0]}" ${D.region===r[0]?'selected':''}>${esc(r[1])}</option>`).join('')}</select>
  <div class="row" style="margin-top:8px"><button class="btn pri" id="dAuto">${D.boTexte?'Chercher un autre avis':'Importer l\'avis depuis le BO'}</button>${D.boId?'<button class="btn" id="dPdf">PDF du BO</button>':''}</div>
  <div id="dCands"></div>
  <div id="dHist"></div>
  <details${D.boTexte?'':' '}><summary class="mut" style="cursor:pointer;padding:6px 0">Texte de l'avis${D.boTexte?' (importé)':' : coller à la main'}</summary>
  <textarea id="dTxt" style="min-height:110px" aria-label="Texte de l'avis">${esc(D.boTexte)}</textarea>
  <div class="row" style="margin-top:6px"><button class="btn" id="dParse">Lire l'avis</button><button class="btn sm" id="dBo">Ouvrir le site du BO</button></div></details>
  ${bo.propriete||bo.requerant||bo.superficie_txt?`<div class="card"><b>${esc(bo.propriete||'—')}</b><div class="mut">${esc([bo.requerant,bo.situation,bo.superficie_txt].filter(Boolean).join(' · '))}${bo.bo_numero?' · BO '+esc(bo.bo_numero):''}</div></div>`:''}
  ${D.boTexte?`<p class="mut">${fixOCR(D.boTexte).n} erreur(s) de scan corrigée(s) automatiquement.${D.ocr?` L’agent intelligent a corrigé ${D.ocr.corrections.length} passage(s).`:''}</p>`:''}
  ${D.ocr?`<details><summary class="mut" style="cursor:pointer;padding:6px 0">Voir le texte corrigé par l’agent intelligent et les corrections</summary><div class="card" dir="rtl" style="white-space:pre-wrap;font-size:14px">${esc(D.ocr.texte_corrige)}</div>
    <table>${D.ocr.corrections.map(c=>`<tr><td dir="auto" style="color:var(--bad)">${esc(c.avant)}</td><td>→</td><td dir="auto" style="color:var(--ok)">${esc(c.apres)}</td></tr>`).join('')}</table></details>`:''}
  <div id="dOcrIA"></div>
  <details><summary class="mut" style="cursor:pointer;padding:6px 0">Voir et corriger les informations lues</summary>
  <div id="dFields">${BO_FIELDS.map(([k,l])=>`<label for="bo_${k}">${esc(l)}</label><input id="bo_${k}" data-bo="${k}" value="${esc(bo[k]||'')}">`).join('')}</div></details>
  <h3>2. Terrain (QField)</h3>
  ${f&&f.props._esquisse?`<div class="card esq-card"><b>Esquisse indicative placée (non bornée)</b><div class="mut">Surface déclarée placée à la main : position, forme et orientation estimées. Elle sera marquée « sans valeur » dans le PDF. Remplacez-la par les vraies bornes dès que possible.</div>
     <div class="row" style="margin-top:6px"><button class="btn sm" id="dEsq">Modifier l'esquisse</button><button class="btn sm" id="dGo">Voir sur la carte</button><button class="btn sm" id="dPlanE">Plan à l’échelle (PDF)</button></div>
     <div style="display:grid;gap:8px;margin-top:8px"><button class="btn pri" data-get="en">Taper les vraies bornes E/N</button><button class="btn" data-get="gps">Marcher sur les bornes (GPS)</button></div></div>`
   :f?`<div class="card"><b>Parcelle trouvée</b>${f.props._source?' · fichier QField, couche '+esc(f.props._couche):' · saisie dans l\'app'}<div class="mut">Surface levée : ${esc(T.haACa(area))}${boA?' · BO : '+esc(T.haACa(boA))+' · écart '+((area-boA)/boA*100).toFixed(1)+' %':''}</div>
     <div class="row" style="margin-top:6px"><button class="btn sm" id="dGo">Voir sur la carte</button><button class="btn sm" id="dPlan">Plan cadastral</button><button class="btn sm pri" id="dPlanE">Plan à l’échelle (PDF, A4 à A0)</button>${matches.length>1?`<select id="dPick" style="width:auto">${matches.map(m=>`<option value="${m.id}" ${m.id===f.id?'selected':''}>${esc(m.props._couche||m.props.propriete_dite||m.id)}</option>`).join('')}</select>`:''}</div></div>`
   :`<div class="card"><b>Relevez la parcelle</b><div class="mut">Ce n'est pas obligatoire : vous pouvez déjà sortir le PDF en bas, le plan sera marqué « à relever ».<br>Pour ajouter le plan, choisissez une méthode :</div>
     <div style="display:grid;gap:8px;margin-top:8px">
      <button class="btn pri" data-get="gps">Marcher sur les bornes (GPS)</button>
      <button class="btn" data-get="en">Taper les coordonnées E/N des bornes</button>
      <button class="btn" data-get="draw">Dessiner sur la carte</button>
      <button class="btn" id="dEsq">Je n'ai pas les bornes : esquisse indicative</button></div>
     <p class="mut" style="margin:6px 0 0">L'esquisse place la superficie déclarée au BO là où vous pensez que se trouve le terrain. Ce n'est pas un bornage.</p></div>`}
  <details><summary class="mut" style="cursor:pointer;padding:6px 0">Option : j'ai un fichier QField (.gpkg)</summary>
  <label class="btn" style="display:inline-flex;align-items:center;margin:6px 0">Importer QField (.gpkg)<input type="file" accept=".gpkg,.sqlite,.db" id="dGpkg" hidden></label></details>
  <div id="dPhotos"></div>
  <div id="dPlus"></div>
  <div id="dIA"></div>
  <h3>4. Dossier PDF</h3>
  <div class="row"><label for="dModele" style="margin:0">Usage</label><select id="dModele" style="width:auto">${MODELES.map(([k,l])=>`<option value="${k}" ${(D.modele||'standard')===k?'selected':''}>${l}</option>`).join('')}</select></div>
  <div class="row"><button class="btn pri" data-pdf="fr">Français</button><button class="btn pri" data-pdf="ar">العربية</button><button class="btn" data-pdf="both">Les deux</button><button class="btn" id="dClose" style="margin-left:auto">Fermer</button></div>
  <p class="mut">Le dossier s'ouvre en aperçu, avec les boutons « Enregistrer le PDF » et « Partager » (WhatsApp, e-mail…).</p>
  ${f?`<div class="row" style="margin-top:6px"><button class="btn sm" data-exp="dxf">Export DXF (AutoCAD)</button><button class="btn sm" data-exp="kml">Export KML (Google Earth)</button></div>`:''}
  <h3>5. Suivi du dossier</h3>
  <div class="row"><label for="dStat" style="margin:0">Statut</label><select id="dStat" style="width:auto">${STATUTS.map(s=>`<option ${D.statut===s?'selected':''}>${s}</option>`).join('')}</select></div>
  <div class="row" style="margin-top:6px"><label for="dRap" style="margin:0">Rappel le</label><input type="date" id="dRap" value="${esc(D.rappel||'')}" style="width:auto"><input id="dRapN" placeholder="Note du rappel (ex. relancer la Conservation)" value="${esc(D.rappelNote||'')}" style="flex:1 1 180px"></div>
  ${D.opposition?`<p class="mut">Fin du délai d'opposition (indicatif) : <b>${esc(fmtD(D.opposition))}</b>. ${D.rappel?'':'<button class="btn sm" id="dRapOpp">Me le rappeler</button>'}</p>`:''}
  <div class="row" style="margin-top:10px"><button class="btn" id="dClose2" style="margin-inline-start:auto">Fermer</button></div>`;
  $('#formModal').classList.add('open');
  $('#dType').onchange=e=>{D.type=e.target.value;persist();render()};
  $('#dBo').onclick=()=>T.boSearch(D.numero.split('/')[0].trim());
  $('#dAuto').onclick=()=>{D._showAll=false;autoImport()};
  $('#dReg').onchange=e=>{D.region=e.target.value;D._showAll=false;persist();autoImport()};
  if($('#dPdf'))$('#dPdf').onclick=async()=>{const w=window.open('about:blank','_blank');try{const u=await boPdf(D.boId,D.boPage);if(w)w.location=u;else location.href=u}catch(e){if(w)w.close();T.toast(navigator.onLine?'Le PDF du Bulletin Officiel est indisponible pour le moment. Réessayez plus tard.':'Pas de connexion Internet : le PDF du BO ne peut pas s\'ouvrir.',6000)}};
  $('#dTxt').onchange=e=>{D.boTexte=e.target.value;persist()};
  $('#dParse').onclick=()=>{D.boTexte=$('#dTxt').value;D.ocr=null;const o=parseBO(D.boTexte);const n=Object.values(o).filter(v=>v&&typeof v==='string').length;D.bo=Object.fromEntries(Object.entries(o).filter(([k,v])=>v!==''&&v!==null));
    if(D.bo.titre&&!D.numero)D.numero=D.bo.titre;persist();render();T.toast(n>2?n+' informations lues dans l\'avis : vérifiez-les':'Peu d\'informations reconnues : complétez les champs à la main')};
  $('#dFields').querySelectorAll('[data-bo]').forEach(i=>i.onchange=()=>{D.bo[i.dataset.bo]=i.value;if(i.dataset.bo==='superficie_txt')D.bo.superficie_m2=parseSurf(i.value);persist()});
  if($('#dEsq'))$('#dEsq').onclick=()=>{persist();window.TBO_esquisse&&window.TBO_esquisse()};
  if($('#dGo'))$('#dGo').onclick=()=>{T.map.fitBounds(L.geoJSON(f.geom).getBounds(),{maxZoom:19});$('#formModal').classList.remove('open')};
  if($('#dPlanE'))$('#dPlanE').onclick=()=>window.TBO_planEchelle&&TBO_planEchelle.ouvrir(D,f);
  if($('#dPlan'))$('#dPlan').onclick=()=>{$('#formModal').classList.remove('open');T.showPlan(f.id)};
  if($('#dPick'))$('#dPick').onchange=e=>{D.featureId=e.target.value;persist();render()};
  $('#dGpkg').onchange=async e=>{const file=e.target.files[0];if(!file)return;T.toast('Lecture du fichier QField…',0);
    try{const r=await importGpkg(file);T.toast(r.added+' objet(s) importé(s) depuis '+r.layers.length+' couche(s)'+(r.skipped?' · '+r.skipped+' ignoré(s)':''));const m=findById(D.numero);D.featureId=m[0]?.id||D.featureId;persist();render()}
    catch(err){T.toast('Import impossible : '+err.message,6000)}};
  fs.querySelectorAll('[data-pdf]').forEach(b=>b.onclick=()=>{D.pdfFait=new Date().toISOString();track('pdf');persist();$('#formModal').classList.remove('open');buildPdf(b.dataset.pdf)});
  $('#dClose').onclick=()=>{persist();$('#formModal').classList.remove('open')};
  $('#dClose2').onclick=()=>{persist();$('#formModal').classList.remove('open')};
  $('#dStat').onchange=e=>{D.statut=e.target.value;persist()};
  $('#dRap').onchange=e=>{D.rappel=e.target.value;persist()};$('#dRapN').onchange=e=>{D.rappelNote=e.target.value;persist()};
  if($('#dRapOpp'))$('#dRapOpp').onclick=()=>{const d=new Date(D.opposition);d.setDate(d.getDate()-7);D.rappel=d.toISOString().slice(0,10);D.rappelNote='Fin du délai d\'opposition le '+fmtD(D.opposition);persist();render()};
  fs.querySelectorAll('[data-exp]').forEach(b=>b.onclick=()=>window.TBO_export&&window.TBO_export(b.dataset.exp,f,D));
  renderHist();
  if(window.TBO_photos)window.TBO_photos.render(D,persist,f);
  if(window.TBO_terrain)window.TBO_terrain.render(D,persist,f);
  if($('#dModele'))$('#dModele').onchange=e=>{D.modele=e.target.value;persist()};
  if(window.renderIA)window.renderIA(D,persist);
  if(window.renderOCR&&D.boTexte)window.renderOCR(D,()=>{persist();render()});
  if(window.TBO_afterRender)window.TBO_afterRender(D,f,persist);
  if(!D.boTexte&&!D._autoTried){D._autoTried=true;autoImport()}
  fs.querySelectorAll('[data-get]').forEach(b=>b.onclick=()=>{persist();PENDING=D.numero;$('#formModal').classList.remove('open');if(innerWidth<1000)document.body.classList.remove('side'),$('#side').classList.remove('open');
    const how=b.dataset.get;
    if(how==='en'){T.openEN();return}
    T.startMode('Polygon');
    T.toast(how==='gps'?'Placez-vous sur la borne 1 et appuyez sur « + Position GPS ». Répétez à chaque borne, puis « Terminer ».':'Touchez la carte à chaque borne, puis « Terminer ».',0)});
}

/* ---------- Création d'une parcelle depuis un dossier ---------- */
let PENDING=null;
window.TBO_prefill=geom=>{if(!PENDING||geom.type!=='Polygon')return null;const d=S().dossiers[normId(PENDING)]||{},bo=d.bo||{};
  const props={};if(d.type==='TF')props.num_tf=d.numero;else props.num_requisition=d.numero;
  if(bo.titre)props.num_tf=bo.titre;if(bo.requisition)props.num_requisition=bo.requisition;props.statut=d.type==='TF'||bo.titre?'Titré':'En réquisition';
  if(bo.propriete)props.propriete_dite=bo.propriete;if(bo.requerant)props.proprietaire=bo.requerant;if(bo.situation)props.lieu_dit=bo.situation;return {model:'parcelle',props}};
window.TBO_saved=f=>{if(f&&f.model==='parcelle')track('bornes');if(!PENDING)return;const key=normId(PENDING);PENDING=null;if(f.model!=='parcelle')return;
  const d=S().dossiers[key];if(d){const old=S().features.find(x=>x.id===d.featureId&&x.props._esquisse&&x.id!==f.id);if(old){S().features.splice(S().features.indexOf(old),1);T.drawFeatures()}d.featureId=f.id;T.save()}openDossier(d?.numero||'');T.toast('Parcelle liée au dossier')};

/* ---------- Textes FR / AR ---------- */
const TX={
 fr:{dir:'ltr',titre:'Dossier foncier',tf:'Titre foncier',req:'Réquisition d\'immatriculation',etabli:'Établi le',ind:'DOCUMENT INDICATIF',
  s1:'Identification de la propriété',s2:'Avis publié au Bulletin Officiel',s3:'Données du levé de terrain (QField)',s4:'Comparaison BO / terrain',s5:'Plan cadastral',s6:'Situation urbanistique',s7:'Points de vigilance',s8:'Pièces du dossier',s9:'Photos',
  propriete:'Propriété dite',requerant:'Requérant / propriétaire',situation:'Situation',commune:'Commune',consistance:'Consistance',supBO:'Superficie déclarée (BO)',supLeve:'Superficie levée',ecart:'Écart',
  nord:'Nord',est:'Est',sud:'Sud',ouest:'Ouest',limites:'Limites (riverains)',depot:'Date de dépôt',bornage:'Date du bornage',s5esq:'Esquisse de localisation (non bornée)',coordEsq:'Sommets estimés (non bornés)',supEsq:'Superficie placée (déclarée au BO)',wm:'ESQUISSE · SANS VALEUR',
  esqAvert:'ESQUISSE INDICATIVE NON BORNÉE, SANS VALEUR. Ce plan place la superficie déclarée au Bulletin Officiel à un emplacement, avec une forme et une orientation estimés à la main d\'après les limites décrites dans l\'avis. Ce n\'est ni un levé ni un bornage : la position réelle du terrain peut différer de plusieurs dizaines de mètres ou plus. Seul un bornage par un ingénieur géomètre-topographe fait foi.',origine:'Origine de propriété',charges:'Charges et droits réels',bo:'Bulletin Officiel n°',boDate:'Date du BO',page:'Page',type:'Type d\'avis',
  couche:'Couche',attr:'Attribut',val:'Valeur',borne:'Borne',cote:'Côté',long:'Longueur',echelle:'Échelle',systeme:'Système',coord:'Coordonnées des bornes',cotes:'Longueurs des côtés',zone:'Zone',part:'Part',regl:'Règles',
  nonRens:'Non renseigné',aucun:'Aucun point relevé.',boNon:'Aucun avis du BO n\'a été renseigné pour ce dossier.',qfNon:'Aucune parcelle QField liée à ce numéro.',
  ok:'Concordant',warn:'À vérifier',bad:'Écart important',
  pieces:['Certificat de propriété (Conservation foncière)','Plan foncier / plan cadastral','Copie de l\'avis publié au Bulletin Officiel','Procès-verbal de bornage','Note de renseignements urbanistiques','CIN du propriétaire / requérant','Photos du terrain'],
  dispo:'Disponible',manq:'À fournir',
  avert:'Document établi à titre indicatif à partir des relevés de terrain et des avis publiés au Bulletin Officiel. Il ne remplace pas les documents officiels délivrés par l\'ANCFCC (Conservation foncière, Cadastre) ni la note de renseignements de l\'agence urbaine.',
  lamN:'Lambert Nord Maroc',lamS:'Lambert Sud Maroc'},
 ar:{dir:'rtl',titre:'الملف العقاري',tf:'الرسم العقاري',req:'مطلب التحفيظ',etabli:'حرر بتاريخ',ind:'وثيقة إرشادية',
  s1:'تعريف العقار',s2:'الإعلان المنشور بالجريدة الرسمية',s3:'معطيات الرفع الميداني (QField)',s4:'مقارنة الجريدة الرسمية / الميدان',s5:'التصميم العقاري',s6:'الوضعية التعميرية',s7:'نقاط الانتباه',s8:'وثائق الملف',s9:'صور',
  propriete:'الملك المسمى',requerant:'طالب التحفيظ / المالك',situation:'الموقع',commune:'الجماعة',consistance:'محتوى العقار',supBO:'المساحة المصرح بها (الجريدة الرسمية)',supLeve:'المساحة المقاسة',ecart:'الفرق',
  nord:'شمالا',est:'شرقا',sud:'جنوبا',ouest:'غربا',limites:'الحدود (المجاورون)',depot:'تاريخ الإيداع',bornage:'تاريخ التحديد',s5esq:'تصميم تقريبي للموقع (غير محدد بالأنصاب)',coordEsq:'رؤوس تقديرية (غير محددة)',supEsq:'المساحة الموضوعة (المصرح بها)',wm:'تصميم تقريبي · بدون قيمة',
  esqAvert:'تصميم تقريبي غير محدد بالأنصاب، بدون قيمة. يضع هذا التصميم المساحة المصرح بها في الجريدة الرسمية في موقع وبشكل واتجاه مقدرة يدويا انطلاقا من الحدود الواردة في الإعلان. وهو ليس رفعا ولا تحديدا: قد يختلف الموقع الحقيقي للعقار بعشرات الأمتار أو أكثر. ولا يعتد إلا بالتحديد الذي ينجزه مهندس مساح طبوغرافي.',origine:'أصل التملك',charges:'التحملات والحقوق العينية',bo:'الجريدة الرسمية عدد',boDate:'تاريخ الجريدة الرسمية',page:'الصفحة',type:'نوع الإعلان',
  couche:'الطبقة',attr:'الخاصية',val:'القيمة',borne:'النصب',cote:'الضلع',long:'الطول',echelle:'السلم',systeme:'نظام الإحداثيات',coord:'إحداثيات الأنصاب',cotes:'أطوال الأضلاع',zone:'المنطقة',part:'النسبة',regl:'الضوابط',
  nonRens:'غير مدلى به',aucun:'لا توجد ملاحظات.',boNon:'لم يتم إدخال أي إعلان من الجريدة الرسمية لهذا الملف.',qfNon:'لا توجد قطعة مرتبطة بهذا الرقم في معطيات QField.',
  ok:'مطابق',warn:'يتعين التحقق',bad:'فرق كبير',
  pieces:['شهادة الملكية (المحافظة العقارية)','التصميم العقاري','نسخة من الإعلان المنشور بالجريدة الرسمية','محضر التحديد','مذكرة المعلومات التعميرية','البطاقة الوطنية للتعريف للمالك / طالب التحفيظ','صور العقار'],
  dispo:'متوفر',manq:'يتعين الإدلاء به',
  avert:'وثيقة أعدت على سبيل الإرشاد انطلاقا من الرفع الميداني ومن الإعلانات المنشورة بالجريدة الرسمية، ولا تعوض الوثائق الرسمية الصادرة عن الوكالة الوطنية للمحافظة العقارية والمسح العقاري والخرائطية ولا مذكرة المعلومات الصادرة عن الوكالة الحضرية.',
  lamN:'لامبرت شمال المغرب',lamS:'لامبرت جنوب المغرب'}};
const TYPE_AR={'Extrait de réquisition':'خلاصة مطلب التحفيظ','Avis de clôture de bornage':'إعلان عن انتهاء التحديد','Avis':'إعلان'};
const ISSUE_AR={'Hauteur supérieure à la hauteur maximale de la zone':'علو يفوق العلو الأقصى المسموح به في المنطقة','Nombre de niveaux supérieur au maximum de la zone':'عدد الطوابق يفوق الحد الأقصى للمنطقة','Construction sans autorisation : infraction à constater':'بناء بدون رخصة: مخالفة يتعين معاينتها','Terrain titré : n° de titre foncier manquant':'عقار محفظ: رقم الرسم العقاري غير مدلى به','N° de réquisition manquant':'رقم مطلب التحفيظ غير مدلى به','Terrain (en partie) en zone d\'espace vert / équipement : constructibilité limitée':'العقار (جزئيا) في منطقة خضراء / تجهيز: قابلية البناء محدودة','Borne à signaler au service du cadastre':'نصب يجب التبليغ عنه لمصلحة المسح العقاري','Construction dans la bande de protection de 100 m du littoral':'بناء داخل شريط الحماية 100 متر من الساحل'};

/* ---------- Construction du dossier ---------- */
function section(L,f,bo,area){const t=TX[L],ar=L==='ar',p=f?f.props:{},today=new Date().toLocaleDateString('fr-FR');
  const v=x=>x?esc(x):`<span class="nr">${t.nonRens}</span>`,boA=bo.superficie_m2;
  const lamb=z=>z==='EPSG:26191'?t.lamN:t.lamS;
  let ec='',ecCls='';if(area&&boA){const d=(area-boA)/boA*100;ec=(d>0?'+':'')+d.toFixed(2)+' %';ecCls=Math.abs(d)<=2?'ok':Math.abs(d)<=5?'warn':'bad'}
  const rows=a=>a.map(([k,val])=>`<tr><th>${k}</th><td>${val}</td></tr>`).join('');
  const esq=!!(f&&p._esquisse),B=esq?'S':'B';
  let plan='';if(f&&f.geom.type==='Polygon'){const pp=T.planParts(f);plan=`${esq?`<div class="dp-esq">${t.esqAvert}</div>`:''}<div class="dp-plan${esq?' esq':''}" data-wm="${esq?t.wm:''}">${pp.svg}<div><table class="dp-t"><tr><th>${t.echelle}</th><td dir="ltr">1/${pp.ech}</td></tr><tr><th>${t.systeme}</th><td>${lamb(pp.z)}</td></tr><tr><th>${esq?t.supEsq:t.supLeve}</th><td dir="ltr"><b>${T.haACa(pp.area)}</b></td></tr></table>
    <h4>${esq?t.coordEsq:t.coord}</h4><table class="dp-t"><tr><th>${t.borne}</th><th class="num">E (m)</th><th class="num">N (m)</th></tr>${pp.V.map((q,i)=>`<tr><td>${B}${i+1}</td><td class="num">${q[0].toFixed(2)}</td><td class="num">${q[1].toFixed(2)}</td></tr>`).join('')}</table>
    <h4>${t.cotes}</h4><table class="dp-t">${pp.sides.map(s=>`<tr><td dir="ltr">${B}${s.a} – ${B}${s.b}</td><td class="num">${s.d.toFixed(2)} m</td></tr>`).join('')}</table></div></div>`}
  const zones=f?Object.entries(f.shares||{}).sort((a,b)=>b[1]-a[1]):[];
  const issues=f?f.issues:[];
  const have={0:!!p.num_tf||!!D.cf,1:!!f&&!p._esquisse,2:!!D.boTexte,3:/bornage/i.test(bo.type||''),4:false,5:false,6:!!p.photo||!!(D.photos&&D.photos.length)};
  const attrs=f&&f.props._attrs?Object.entries(f.props._attrs).filter(([k,v])=>v!==null&&v!==''):[];
  return `<section class="dp" dir="${t.dir}" lang="${L}">
   <div class="dp-head"><div><div class="dp-k">${T.LEGAL.credit[L]}</div><h1>${t.titre}${MOD_TX[L][D.modele]?' – '+MOD_TX[L][D.modele][0]:''}</h1><div class="dp-num">${D.type==='TF'?t.tf:t.req} <b dir="ltr">${esc(D.numero)}</b></div></div><div class="dp-side"><span class="badge">${T.LEGAL.badge[L]}</span><div>${t.etabli} <span dir="ltr">${today}</span></div>${window.TBO_qr?TBO_qr(D,f,L):''}</div></div>
   <h3>1. ${t.s1}</h3><table class="dp-t">${rows([[t.propriete,v(bo.propriete||p.propriete_dite)],[t.requerant,v(bo.requerant||p.proprietaire)],[t.situation,v(bo.situation||[p.lieu_dit,p.commune].filter(Boolean).join(', '))],[t.consistance,v(bo.consistance||p.occupation)],[t.tf,`<span dir="ltr">${v(bo.titre||p.num_tf)}</span>`],[t.req,`<span dir="ltr">${v(bo.requisition||p.num_requisition)}</span>`]])}</table>
   <h3>2. ${t.s2}</h3>${D.boTexte||Object.keys(bo).length?`<table class="dp-t">${rows([[t.type,v(ar?TYPE_AR[bo.type]||bo.type:bo.type)],[t.bo,`<span dir="ltr">${v(bo.bo_numero)}</span>`],[t.boDate,`<span dir="ltr">${v(bo.bo_date)}</span>`],[t.page,`<span dir="ltr">${v(bo.bo_page)}</span>`],[t.depot,v(bo.depot)],...(bo.bornage?[[t.bornage,v(bo.bornage)]]:[]),[t.supBO,`<span dir="ltr">${v(bo.superficie_txt)}</span>`],[t.limites,['nord','est','sud','ouest'].map(k=>`<div><b>${t[k]} :</b> ${v(bo[k])}</div>`).join('')],[t.origine,v(bo.origine)],[t.charges,v(bo.charges)]])}</table>${D.historique&&D.historique.length>1?`<h4>${ar?'تاريخ الإعلانات بالجريدة الرسمية':'Historique au Bulletin Officiel'}</h4><table class="dp-t">${D.historique.map(x=>`<tr><td dir="ltr">${esc(x.date)}</td><td>${esc(ar?({'Extrait de réquisition':'خلاصة مطلب التحفيظ','Clôture de bornage':'إعلان عن انتهاء التحديد','Rectificatif':'إصلاح','Avis':'إعلان'}[x.type]||x.type):x.type)}</td><td dir="ltr">${esc(x.source)}${x.page!=null?' p. '+(Number(x.page)+1):''}</td></tr>`).join('')}</table>${D.opposition?`<p class="dp-av" style="margin-top:4px">${ar?'نهاية أجل التعرض (إرشادي): ':'Fin du délai d\'opposition (indicatif) : '}<b dir="ltr">${esc(fmtD(D.opposition))}</b>${ar?' — شهران بعد نشر الإعلان عن انتهاء التحديد (الفصل 24 من ظهير 12 غشت 1913)، يتعين التحقق.':' — deux mois après l\'avis de clôture de bornage (art. 24 du dahir du 12 août 1913), à vérifier.'}</p>`:''}`:''}
     ${D.boTexte?`<div class="dp-quote" dir="auto">${esc(D.ocr?D.ocr.texte_corrige:D.boTexte)}</div>${D.ocr?`<p class="dp-av">${ar?'نص الإعلان بعد تصحيح أخطاء المسح الضوئي (النص الأصلي متاح في ملف PDF للجريدة الرسمية).':'Texte de l\'avis après correction des erreurs de scan (texte original disponible dans le PDF du BO).'}</p>`:''}`:''}`:`<p>${t.boNon}</p>`}
   ${window.TBO_pdfCF?TBO_pdfCF(L,D,bo):''}
   <h3>3. ${t.s3}</h3>${f?`<table class="dp-t">${attrs.length?`<tr><th>${t.attr}</th><th>${t.val}</th></tr>`+attrs.map(([k,val])=>`<tr><td dir="ltr">${esc(k)}</td><td dir="auto">${esc(val)}</td></tr>`).join(''):rows(Object.entries(p).filter(([k,val])=>val&&k[0]!=='_'&&k!=='photo').map(([k,val])=>[esc(k),esc(val)]))}</table>`:`<p>${t.qfNon}</p>`}
   <h3>4. ${t.s4}</h3><table class="dp-t">${rows([[t.supBO,`<span dir="ltr">${boA?T.haACa(boA)+' ('+Math.round(boA).toLocaleString('fr-FR')+' m²)':t.nonRens}</span>`],[t.supLeve,`<span dir="ltr">${area?T.haACa(area)+' ('+Math.round(area).toLocaleString('fr-FR')+' m²)':t.nonRens}</span>`],[t.ecart,ec?`<span dir="ltr" class="dp-${ecCls}">${ec}</span> · ${t[ecCls]}`:t.nonRens]])}
     ${['nord','est','sud','ouest'].map(k=>`<tr><th>${t.limites} – ${t[k]}</th><td>BO : ${v(bo[k])}<br>${ar?'الميدان':'Terrain'} : ${v(p['riverain_'+k])}</td></tr>`).join('')}</table>
   <h3 class="${plan?'pb':''}">5. ${esq?t.s5esq:t.s5}</h3>${plan||`<p class="dp-quote">${L==='ar'?'التصميم العقاري: في انتظار الرفع الميداني للأنصاب.':'Plan cadastral : à relever sur le terrain (bornes non encore levées).'}</p>`}
   <h3>6. ${t.s6}</h3>${zones.length?`<table class="dp-t"><tr><th>${t.zone}</th><th class="num">${t.part}</th><th>${t.regl}</th></tr>${zones.map(([z,pc])=>{const r=S().regl[z]||{};return `<tr><td dir="auto"><b>${esc(z)}</b> ${esc(r.libelle||'')}</td><td class="num">${pc} %</td><td dir="auto">${[r.usage,r.hauteur_max!==undefined&&r.hauteur_max!==''?(ar?'العلو الأقصى ':'H max ')+r.hauteur_max+' m':'',r.niveaux_max?(ar?'الطوابق ':'Niveaux ')+r.niveaux_max:'',r.recul].filter(Boolean).map(esc).join(' · ')}</td></tr>`}).join('')}</table>`:`<p>${t.nonRens}</p>`}
   ${window.TBO_pdfEnv?TBO_pdfEnv(L,D,f):''}
   <h3>7. ${t.s7}</h3>${issues.length||ecCls==='bad'?'<ul>'+(ecCls==='bad'?`<li>${t.ecart} ${t.supBO} / ${t.supLeve} : <span dir="ltr">${ec}</span></li>`:'')+issues.map(i=>`<li>${esc(ar?ISSUE_AR[i.msg]||i.msg:i.msg)} <i dir="auto">(${esc(T.refLabel(i.ref))})</i></li>`).join('')+'</ul>':`<p>${t.aucun}</p>`}${D.observations?`<h4>${ar?'ملاحظات ميدانية':'Observations de terrain'}</h4><div class="dp-quote" dir="auto">${esc(D.observations)}</div>`:''}
   <h3>8. ${t.s8}</h3><table class="dp-t">${[...t.pieces,...(MOD_TX[L][D.modele]?MOD_TX[L][D.modele][1]:[])].map((x,i)=>`<tr><td>${x}</td><td>${have[i]?'☑ '+t.dispo:'☐ '+t.manq}</td></tr>`).join('')}</table>
   ${PH[L]?`<h3 class="pb">9. ${t.s9}</h3>${PH[L]}`:p.photo?`<h3>9. ${t.s9}</h3><img src="${esc(p.photo)}" alt="" style="max-width:100%;max-height:320px">`:''}
   ${window.iaSection?window.iaSection(L,D):''}
   <p class="dp-av">${t.avert}</p>${T.legalHtml(L)}</section>`}
let PH={};
async function buildPdf(lang){if(window.TBO_pdfPrep){try{await window.TBO_pdfPrep(D)}catch(e){}}
  const f0=S().features.find(x=>x.id===D.featureId),f=f0?T.evaluate(f0):null,area=f&&f.geom.type==='Polygon'&&!f.props._esquisse?T.areaM2(f.geom):null,bo=D.bo||{};
  const parts=lang==='both'?['fr','ar']:[lang];PH={};
  if(window.TBO_photos)for(const L of parts){try{PH[L]=await window.TBO_photos.html(D,L)}catch(e){}}
  $('#note').innerHTML=parts.map(L=>section(L,f,bo,area)).join('');
  $('#noteModal').classList.add('open');document.title=(D.type==='TF'?'TF ':'Req ')+D.numero.replace(/\//g,'-')+' - dossier'}
document.getElementById('closeNote').addEventListener('click',()=>{document.title='Terrain BO'});

/* ---------- Branchements dans l'interface ---------- */
/* Essai réel : avis publié au BO pour la réquisition 16360 (texte de la page de détail de bo.ai.mmsp.gov.ma, OCR d'origine conservée, début de l'avis non inclus) */
const DEMO_TXT=`الذي مته 4 بن علي وشرقا بورثة محمد بن ارهابا بالطريق المودية من الكيلو 15 دقيقة من وقت الطهي. الى فضالة وغروبا بالطريق القديم من الدار البيضاء الى الرباط و صرح طالب التسجيل بانه لا علم له بوجود ادنى تحمل او حق عقاري حالي او طاريء على الملك مفيد وانه يملكه بمقتضى رسم عدلي مورخ في 21 جمادى الثانية 1353 (5 ديسمبر 1928) له الملك محتسب على الاملاك العقارية بالدار البيضاء نيابة عن: Nathalie
تاريخ النشر 1935-04-05
المصدر (ملف PDF) BO_1171_Ar
صفحة 10`;
$('#demoBtn').onclick=()=>{track('essai');const num='16360';$('#qId').value=num;$('#qRes').style.display='none';
  const key=normId(num),d=S().dossiers[key]||{numero:num,type:'R',featureId:null};
  d.boTexte=DEMO_TXT;d.bo=Object.fromEntries(Object.entries(parseBO(DEMO_TXT)).filter(([k,v])=>v!==''&&v!==null));
  d.bo.requisition=num;d.bo.situation=d.bo.situation||'الدار البيضاء';d.bo.type='Extrait de réquisition';
  // Bornes d'EXEMPLE (Lambert Nord, secteur Aïn Sebaâ – route de Rabat) : non relevées sur le terrain
  const EN=[[306120.40,336410.25],[306262.10,336398.70],[306281.55,336262.40],[306190.30,336214.85],[306108.75,336289.10]];
  const ring=EN.map(([e,n])=>proj4('EPSG:26191','EPSG:4326',[e,n]).map(v=>+v.toFixed(7)));ring.push(ring[0]);
  const props={num_requisition:num,statut:'En réquisition',propriete_dite:'(début de l\'avis non copié)',proprietaire:'Nathalie (représentée)',commune:'Casablanca',lieu_dit:'Route de Fédala (ancienne route Casablanca – Rabat)',
    occupation:'Nu',acces:'Piste',riverain_nord:'Ben Ali',riverain_est:'Héritiers Mohamed Ben Erhaba',riverain_sud:'Route vers Fédala',riverain_ouest:'Ancienne route Casablanca – Rabat',
    observation:'ESSAI : bornes et données de terrain d\'exemple, non relevées. Seul le texte de l\'avis vient du BO.'};
  let f=S().features.find(x=>x.props._demo);
  if(!f){f={id:T.uid(),model:'parcelle',geom:{type:'Polygon',coordinates:[ring]},props:{...props,_demo:true},date:new Date().toISOString()};S().features.push(f)}
  d.featureId=f.id;S().dossiers[key]=d;T.evaluate(f);T.save();T.drawFeatures();T.renderPane();
  T.map.fitBounds(L.geoJSON(f.geom).getBounds(),{maxZoom:18});
  D=d;buildPdf('both');
  T.toast('Essai réel : avis du BO 1171 (réquisition 16360) + bornes d\'exemple. « Imprimer / PDF » pour enregistrer.',8000)};

$('#qReg').innerHTML='<option value="">Toutes les régions</option>'+REGIONS.map(r=>`<option value="${r[0]}">${esc(r[1])}</option>`).join('');
try{$('#qReg').value=S().lastRegion||''}catch(e){}
$('#qReg').onchange=e=>{S().lastRegion=e.target.value;T.save()};
/* ---------- Recherche par nom ou mot-clé dans le BO ---------- */
const isText=q=>/[A-Za-z\u0600-\u06FF]{2,}/.test(q)&&!/^\s*(?:tf|r[ée]q\w*\.?|titre|n[°º])?\s*\d+(?:\s*\/\s*\d+)?\s*$/i.test(q);
async function boSearchText(q){
  const words=q.trim().split(/\s+/).filter(w=>w.length>1);
  const j=await boPost({usecase:'bulletinOfficiel',keywords:[q.trim()],filters:{},mandatories:[],limit:30,offset:0});
  const head=/(?:مطلب(?:\s+التحفيظ)?\s*(?:عدد|رقم)|الرسم\s+العقاري\s*(?:عدد|رقم)|r[ée]quisition\s*(?:n[°ºo]\.?)?|titre\s+foncier\s*(?:n[°ºo]\.?)?)\s*(\d+(?:\s*\/\s*\d+)?)/gi;
  const nw=words.map(normAr),out=[],seen=new Set();
  for(const x of (j.results||[])){const tx=String(x.text||''),nt=normAr(tx),md=x.metadata||{};
    const marks=[...tx.matchAll(head)].map(m=>({i:m.index,s:m[0],num:m[1].replace(/\s/g,''),tf:/الرسم|titre/i.test(m[0])}));
    marks.forEach((m,k)=>{const end=marks[k+1]?marks[k+1].i:tx.length,seg=tx.slice(m.i,end),ns=normAr(seg);
      if(!nw.every(w=>ns.includes(w)))return;const key=m.num+'|'+x.id;if(seen.has(key))return;seen.add(key);
      const hit=ns.indexOf(nw[0]),cons=(seg.match(/المحافظ(?:ة)?\s+على\s+الاملاك\s+العقارية\s+ب([^\s:،,]+(?:\s+[^\s:،,]+)?)/)||[])[1]||'';
      const regs=cons?regionOf(cons):[];const b=parseBO(seg);
      out.push({num:m.num,type:m.tf?'TF':'R',id:String(x.id),date:String(md.date||''),source:String(md.source||''),page:md.page_number,seg:seg.trim(),exact:true,cons,
        regions:regs.length?regs:regionOf(seg),propriete:b.propriete||'',requerant:b.requerant||'',extrait:seg.slice(Math.max(0,hit-80),hit+160).replace(/\s+/g,' ')})})}
  return out}
const hl=(s,q)=>{let h=esc(s);q.trim().split(/\s+/).filter(w=>w.length>1).forEach(w=>{h=h.replace(new RegExp(reEsc(esc(w)),'gi'),m=>`<mark>${m}</mark>`)});return h};
async function showTextResults(q,reg,box,all=false){box.innerHTML=`<div><b>Recherche « ${esc(q)} » dans le Bulletin Officiel…</b></div>`;
  let list;try{list=await boSearchText(q)}catch(e){box.innerHTML=`<div class="err">${esc(e.message)}</div>`;return}
  const n=list.length,regName=(REGIONS.find(r=>r[0]===reg)||[])[1]||'';
  if(reg&&!all)list=list.filter(c=>c.regions.includes(reg));
  if(!n){box.innerHTML=`<div>Aucun avis du BO ne contient « ${esc(q)} ». Essayez l'orthographe exacte du BO (souvent en arabe), ou un seul mot.</div>`;return}
  if(!list.length){box.innerHTML=`<div>Aucun avis de la région ${esc(regName)} ne contient « ${esc(q)} » (${n} dans tout le Maroc). <button class="btn sm" data-all>Voir tout</button></div>`;box.querySelector('[data-all]').onclick=()=>showTextResults(q,reg,box,true);return}
  box.style.display='block';box.innerHTML=`<div class="mut" style="width:100%">${list.length} avis du BO contiennent « ${esc(q)} »${reg&&!all?' dans la région '+esc(regName):''}. Choisissez le bon :</div>`+list.map((c,i)=>`<div class="card" style="width:100%;margin:4px 0">
    <div class="row" style="justify-content:space-between"><b dir="ltr">${c.type==='TF'?'TF':'Réq.'} ${esc(c.num)}</b><span class="mut">${esc(c.date)} · ${esc(c.source)}${c.cons?' · '+esc(c.cons):''}</span></div>
    ${c.propriete||c.requerant?`<div dir="auto">${esc([c.propriete,c.requerant].filter(Boolean).join(' · '))}</div>`:''}
    <div dir="auto" class="mut" style="font-size:13px;margin:4px 0">…${hl(c.extrait,q)}…</div>
    <button class="btn sm pri" data-open="${i}">Ouvrir le dossier ${esc(c.num)}</button></div>`).join('');
  box.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{const c=list[+b.dataset.open];$('#qRes').style.display='none';
    $('#qId').value=c.num;openDossier(c.num,reg,c);T.toast('Avis importé : vérifiez les informations lues')})}
const form=$('#qForm');
form.addEventListener('submit',()=>{setTimeout(()=>{const out=$('#qRes'),q=$('#qId').value.trim();if(!q)return;
  track(isText(q)?'recherche_nom':'recherche_num');
  if(isText(q)){const box=document.createElement('div');box.className='qr';box.style.display='block';out.prepend(box);showTextResults(q,$('#qReg').value,box);return}
  const box=document.createElement('div');box.className='qr';box.innerHTML=`<div><b>Dossier complet</b><div class="mut">BO + QField + PDF français / arabe</div></div><button class="btn sm pri">Ouvrir le dossier</button>`;
  box.querySelector('button').onclick=()=>{out.style.display='none';openDossier(q,$('#qReg').value)};out.prepend(box)},0)});
}
