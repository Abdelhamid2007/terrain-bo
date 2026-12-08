'use strict';
{
/* ================= Références (Bulletin Officiel) =================
   Textes de base pré-remplis. Les numéros et dates de BO sont à compléter
   et à vérifier sur https://www.sgg.gov.ma (statut "à vérifier"). */
const SEED_REFS = [
  {id:'loi-12-90',titre:'Loi n° 12-90 relative à l\'urbanisme',dahir:'Dahir n° 1-92-31 du 17 juin 1992',bo:'',article:'',domaine:'Urbanisme',resume:'Documents d\'urbanisme (SDAU, plan de zonage, plan d\'aménagement), permis de construire, règles de hauteur et d\'affectation.',statut:'à vérifier'},
  {id:'loi-25-90',titre:'Loi n° 25-90 relative aux lotissements, groupes d\'habitations et morcellements',dahir:'Dahir n° 1-92-7 du 17 juin 1992',bo:'',article:'',domaine:'Urbanisme',resume:'Autorisation de lotir, de morceler, réception des travaux.',statut:'à vérifier'},
  {id:'loi-66-12',titre:'Loi n° 66-12 relative au contrôle et à la répression des infractions en matière d\'urbanisme et de construction',dahir:'Dahir n° 1-16-124 du 25 août 2016',bo:'',article:'',domaine:'Urbanisme',resume:'Constat des infractions (construction sans autorisation, non-respect des plans autorisés), procès-verbaux, sanctions.',statut:'à vérifier'},
  {id:'loi-14-07',titre:'Loi n° 14-07 modifiant et complétant le dahir du 12 août 1913 sur l\'immatriculation foncière',dahir:'Dahir n° 1-11-177 du 22 novembre 2011',bo:'',article:'',domaine:'Foncier',resume:'Immatriculation, réquisition, titre foncier, bornage.',statut:'à vérifier'},
  {id:'loi-81-12',titre:'Loi n° 81-12 relative au littoral',dahir:'Dahir n° 1-15-87 du 16 juillet 2015',bo:'',article:'',domaine:'Littoral',resume:'Bande de protection de 100 m inconstructible à partir de la limite terrestre du domaine public maritime (sauf exceptions), accès au rivage, extraction de sable.',statut:'à vérifier'},
  {id:'loi-36-15',titre:'Loi n° 36-15 relative à l\'eau',dahir:'Dahir n° 1-16-113 du 10 août 2016',bo:'',article:'',domaine:'Eau',resume:'Domaine public hydraulique, autorisations de prélèvement, de forage et de rejet.',statut:'à vérifier'},
  {id:'loi-12-03',titre:'Loi n° 12-03 relative aux études d\'impact sur l\'environnement',dahir:'Dahir n° 1-03-60 du 12 mai 2003',bo:'',article:'',domaine:'Environnement',resume:'Projets soumis à étude d\'impact et acceptabilité environnementale.',statut:'à vérifier'},
  {id:'pa-exemple',titre:'Décret d\'homologation du plan d\'aménagement (EXEMPLE à remplacer)',dahir:'Décret n° … du …',bo:'',article:'Règlement d\'aménagement',domaine:'Urbanisme',resume:'Renseignez ici le décret d\'homologation du plan d\'aménagement de votre commune : il fixe le zonage et le règlement (hauteurs, COS, CES, reculs).',statut:'à compléter'}
];

/* ================= Modèles de saisie ================= */
const YN = ['Oui','Non','Inconnu'];
const MODELS = {
  parcelle:{nom:'Parcelle / terrain',geoms:['Polygon'],color:'#8c1c13',fields:[
    {k:'num_tf',l:'N° titre foncier'},{k:'num_requisition',l:'N° réquisition'},
    {k:'statut',l:'Statut foncier',t:'select',o:['Titré','En réquisition','Non immatriculé','Inconnu']},
    {k:'propriete_dite',l:'Propriété dite'},{k:'commune',l:'Commune'},{k:'lieu_dit',l:'Lieu-dit / quartier'},{k:'proprietaire',l:'Propriétaire déclaré'},
    {k:'occupation',l:'Occupation actuelle',t:'select',o:['Nu','Bâti','Agricole','Mixte']},
    {k:'acces',l:'Accès / voie',t:'select',o:['Voie goudronnée','Piste','Sans accès']},
    {k:'riverain_nord',l:'Riverain au nord'},{k:'riverain_est',l:'Riverain à l\'est'},{k:'riverain_sud',l:'Riverain au sud'},{k:'riverain_ouest',l:'Riverain à l\'ouest'},
    {k:'observation',l:'Observations',t:'area'},{k:'photo',l:'Photo',t:'photo'}]},
  construction:{nom:'Construction',geoms:['Point','Polygon'],color:'#334e68',fields:[
    {k:'nature',l:'Nature',t:'select',o:['Habitation','Commerce','Équipement','Industrie','Autre']},
    {k:'niveaux',l:'Nombre de niveaux (R+n → n+1)',t:'number'},{k:'hauteur_m',l:'Hauteur mesurée (m)',t:'number'},
    {k:'autorisation',l:'Autorisation de construire',t:'select',o:YN},{k:'num_autorisation',l:'N° autorisation'},
    {k:'observation',l:'Observations',t:'area'},{k:'photo',l:'Photo',t:'photo'}]},
  borne:{nom:'Borne',geoms:['Point'],color:'#5b3f8c',fields:[
    {k:'num_borne',l:'N° borne'},{k:'num_tf',l:'N° titre / réquisition'},
    {k:'etat',l:'État',t:'select',o:['Bon','Déplacée','Détruite','Introuvable']},
    {k:'observation',l:'Observations',t:'area'},{k:'photo',l:'Photo',t:'photo'}]},
  observation:{nom:'Observation (littoral, eau…)',geoms:['Point','LineString','Polygon'],color:'#1d6f8c',fields:[
    {k:'type',l:'Type',t:'select',o:['Construction en littoral','Extraction de sable','Puits / forage','Prélèvement oued','Rejet','Occupation DPH','Autre']},
    {k:'distance_rivage_m',l:'Distance au rivage (m)',t:'number'},{k:'autorisation',l:'Autorisation',t:'select',o:YN},
    {k:'observation',l:'Observations',t:'area'},{k:'photo',l:'Photo',t:'photo'}]}
};

/* ================= Règles (éditables en JSON) =================
   val peut être une valeur, "champ:xxx" (autre champ) ou "zone:xxx" (règlement de la zone). */
const SEED_RULES = [
  {model:'construction',si:[{champ:'hauteur_m',op:'>',val:'zone:hauteur_max'}],niveau:'bad',msg:'Hauteur supérieure à la hauteur maximale de la zone',ref:'pa-exemple'},
  {model:'construction',si:[{champ:'niveaux',op:'>',val:'zone:niveaux_max'}],niveau:'bad',msg:'Nombre de niveaux supérieur au maximum de la zone',ref:'pa-exemple'},
  {model:'construction',si:[{champ:'autorisation',op:'=',val:'Non'}],niveau:'bad',msg:'Construction sans autorisation : infraction à constater',ref:'loi-66-12'},
  {model:'construction',si:[{champ:'autorisation',op:'=',val:'Oui'},{champ:'num_autorisation',op:'vide'}],niveau:'warn',msg:'N° d\'autorisation à relever',ref:'loi-12-90'},
  {model:'construction',si:[{champ:'_zone',op:'=',val:'EV'}],niveau:'bad',msg:'Construction en zone d\'espace vert / non aedificandi',ref:'pa-exemple'},
  {model:'parcelle',si:[{champ:'statut',op:'=',val:'Titré'},{champ:'num_tf',op:'vide'}],niveau:'warn',msg:'Terrain titré : n° de titre foncier manquant',ref:'loi-14-07'},
  {model:'parcelle',si:[{champ:'statut',op:'=',val:'En réquisition'},{champ:'num_requisition',op:'vide'}],niveau:'warn',msg:'N° de réquisition manquant',ref:'loi-14-07'},
  {model:'parcelle',si:[{champ:'_zone',op:'=',val:'EV'}],niveau:'warn',msg:'Terrain (en partie) en zone d\'espace vert / équipement : constructibilité limitée',ref:'pa-exemple'},
  {model:'borne',si:[{champ:'etat',op:'in',val:['Déplacée','Détruite','Introuvable']}],niveau:'warn',msg:'Borne à signaler au service du cadastre',ref:'loi-14-07'},
  {model:'observation',si:[{champ:'type',op:'=',val:'Construction en littoral'},{champ:'distance_rivage_m',op:'<',val:100}],niveau:'bad',msg:'Construction dans la bande de protection de 100 m du littoral',ref:'loi-81-12'},
  {model:'observation',si:[{champ:'type',op:'=',val:'Extraction de sable'}],niveau:'warn',msg:'Extraction de sable sur le littoral : vérifier l\'autorisation',ref:'loi-81-12'},
  {model:'observation',si:[{champ:'type',op:'in',val:['Puits / forage','Prélèvement oued','Rejet','Occupation DPH']},{champ:'autorisation',op:'!=',val:'Oui'}],niveau:'bad',msg:'Soumis à autorisation (domaine public hydraulique)',ref:'loi-36-15'}
];

/* ================= Zonage d'exemple (fictif) ================= */
const SEED_REGL = {
  E4:{libelle:'Zone d\'immeubles R+4',usage:'Habitat collectif, commerce en RDC',hauteur_max:17.5,niveaux_max:5,cos:'',ces:'',recul:'Alignement sur voie',ref:'pa-exemple'},
  D:{libelle:'Zone de villas',usage:'Habitat individuel',hauteur_max:8.5,niveaux_max:2,cos:'',ces:'',recul:'5 m sur voie, 4 m sur limites',ref:'pa-exemple'},
  HE:{libelle:'Habitat économique R+2',usage:'Habitat individuel groupé',hauteur_max:11.5,niveaux_max:3,cos:'',ces:'',recul:'—',ref:'pa-exemple'},
  EV:{libelle:'Espace vert / non aedificandi',usage:'Aucune construction',hauteur_max:0,niveaux_max:0,cos:'',ces:'',recul:'—',ref:'pa-exemple'}
};
function demoZones(c){ // c=[lat,lng] centre
  const [la,lo]=c, d=0.004, sq=(x0,y0,x1,y1,z)=>({type:'Feature',properties:{zone:z,exemple:true},geometry:{type:'Polygon',coordinates:[[[lo+x0,la+y0],[lo+x1,la+y0],[lo+x1,la+y1],[lo+x0,la+y1],[lo+x0,la+y0]]]}});
  return {type:'FeatureCollection',features:[sq(-d,0,0,d,'E4'),sq(0,0,d,d,'D'),sq(-d,-d,0,0,'HE'),sq(0,-d,d,0,'EV')]};
}

/* ================= État & stockage ================= */
const KEY='terrain-bo:v1';
let S;
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!S) S={features:[],refs:SEED_REFS,rules:SEED_RULES,regl:SEED_REGL,zones:null,tab:'saisies'};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('Mémoire du navigateur pleine : exportez vos données et supprimez des photos.')}};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const refById=id=>S.refs.find(r=>r.id===id);
let hintT;function toast(t,ms=3500){const h=$('#hint');h.textContent=t;h.style.display='block';clearTimeout(hintT);if(ms)hintT=setTimeout(()=>h.style.display='none',ms)}

/* ================= Projection Lambert Maroc ================= */
const HAS_PROJ=typeof proj4!=='undefined';
if(HAS_PROJ){
  proj4.defs('EPSG:26191','+proj=lcc +lat_1=33.3 +lat_0=33.3 +lon_0=-5.4 +k_0=0.999625769 +x_0=500000 +y_0=300000 +a=6378249.2 +b=6356515 +towgs84=31,146,47,0,0,0,0 +units=m +no_defs');
  proj4.defs('EPSG:26192','+proj=lcc +lat_1=29.7 +lat_0=29.7 +lon_0=-5.4 +k_0=0.9996155960 +x_0=500000 +y_0=300000 +a=6378249.2 +b=6356515 +towgs84=31,146,47,0,0,0,0 +units=m +no_defs');
}
const lambZone=lat=>lat>=31.5?'EPSG:26191':'EPSG:26192';
const lambName=z=>z==='EPSG:26191'?'Lambert Nord Maroc':'Lambert Sud Maroc';
function toLambert(lng,lat,z=lambZone(lat)){if(!HAS_PROJ)return null;const [x,y]=proj4('EPSG:4326',z,[lng,lat]);return {x,y,z}}

/* ================= Géométrie ================= */
const rings=g=>g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
function inRing(p,r){let ins=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,yi]=r[i],[xj,yj]=r[j];if(((yi>p[1])!==(yj>p[1]))&&(p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi))ins=!ins}return ins}
const inGeom=(p,g)=>rings(g).some(poly=>inRing(p,poly[0])&&!poly.slice(1).some(h=>inRing(p,h)));
function allPts(g){return g.type==='Point'?[g.coordinates]:g.type==='LineString'?g.coordinates:g.type==='Polygon'?g.coordinates[0]:g.type==='MultiPolygon'?g.coordinates.flatMap(p=>p[0]):[]}
function centroid(g){const p=allPts(g);const n=g.type==='Polygon'?p.length-1:p.length;let x=0,y=0;for(let i=0;i<n;i++){x+=p[i][0];y+=p[i][1]}return [x/n,y/n]}
function areaM2(g){ // surface plane en Lambert (ou approx.)
  return rings(g).reduce((s,poly)=>s+poly.reduce((a,r,i)=>{const v=ringArea(r);return i?a-v:a+v},0),0);
}
function ringArea(r){const lat0=r[0][1];const pr=r.map(([lng,lat])=>{const l=toLambert(lng,lat,lambZone(lat0));return l?[l.x,l.y]:[lng*111320*Math.cos(lat0*Math.PI/180),lat*110540]});let a=0;for(let i=0,j=pr.length-1;i<pr.length;j=i++)a+=(pr[j][0]+pr[i][0])*(pr[j][1]-pr[i][1]);return Math.abs(a/2)}
function lengthM(g){const p=g.coordinates;let s=0;for(let i=1;i<p.length;i++)s+=L.latLng(p[i-1][1],p[i-1][0]).distanceTo(L.latLng(p[i][1],p[i][0]));return s}
function zoneAt(p){if(!S.zones)return null;const f=S.zones.features.find(f=>inGeom(p,f.geometry));return f?String(f.properties.zone??f.properties.ZONE??f.properties.code??''):null}
function zoneShares(g){ // répartition des zones dans un polygone par échantillonnage
  if(g.type==='Point'){const z=zoneAt(g.coordinates);return z?{[z]:100}:{}}
  if(g.type==='LineString'){const c={};g.coordinates.forEach(p=>{const z=zoneAt(p)||'hors zonage';c[z]=(c[z]||0)+1});const n=g.coordinates.length;Object.keys(c).forEach(k=>c[k]=Math.round(c[k]*100/n));return c}
  const p=allPts(g),xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),N=30,c={};let n=0;
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){const q=[x0+(i+.5)*(x1-x0)/N,y0+(j+.5)*(y1-y0)/N];if(!inGeom(q,g))continue;n++;const z=zoneAt(q)||'hors zonage';c[z]=(c[z]||0)+1}
  if(!n){const z=zoneAt(centroid(g));return z?{[z]:100}:{}}
  Object.keys(c).forEach(k=>c[k]=Math.round(c[k]*1000/n)/10);return c;
}

/* ================= Moteur de règles ================= */
function evaluate(f){
  const shares=zoneShares(f.geom),zones=Object.keys(shares).filter(z=>z!=='hors zonage');
  const main=zones.sort((a,b)=>shares[b]-shares[a])[0]||null,regl=main?S.regl[main]:null;
  const get=(k)=>k==='_zone'?zones:f.props[k];
  const resolve=v=>typeof v==='string'&&v.startsWith('zone:')?(regl?regl[v.slice(5)]:undefined):typeof v==='string'&&v.startsWith('champ:')?f.props[v.slice(6)]:v;
  const empty=v=>v===undefined||v===null||v==='';
  const test=c=>{let a=get(c.champ);const b=resolve(c.val);
    if(c.op==='vide')return Array.isArray(a)?!a.length:empty(a);
    if(c.op==='nonvide')return Array.isArray(a)?!!a.length:!empty(a);
    if(Array.isArray(a)){ // _zone : vrai si une des zones correspond
      return a.some(x=>test2(x,c.op,b));}
    if(empty(a)||b===undefined||b==='')return false;
    return test2(a,c.op,b)};
  const test2=(a,op,b)=>{const na=parseFloat(a),nb=parseFloat(b),num=!isNaN(na)&&!isNaN(nb);
    switch(op){case'=':return String(a)===String(b);case'!=':return String(a)!==String(b);case'in':return [].concat(b).map(String).includes(String(a));
      case'>':return num&&na>nb;case'>=':return num&&na>=nb;case'<':return num&&na<nb;case'<=':return num&&na<=nb}return false};
  const issues=S.rules.filter(r=>r.model===f.model||r.model==='*').filter(r=>{try{return r.si.every(test)}catch(e){return false}}).map(r=>({niveau:r.niveau,msg:r.msg,ref:r.ref}));
  f.zone=main;f.shares=shares;f.issues=issues;
  f.etat=issues.some(i=>i.niveau==='bad')?'bad':issues.length?'warn':'ok';
  return f;
}
const etatTag=e=>e==='bad'?'<span class="tag bad">Non conforme</span>':e==='warn'?'<span class="tag warn">À vérifier</span>':'<span class="tag ok">Conforme</span>';
const refLabel=id=>{const r=refById(id);return r?r.titre:id};

/* ================= Carte ================= */
const map=L.map('map',{zoomControl:true}).setView([33.97,-6.85],15);
const TL=L.tileLayer.cache||L.tileLayer;
const bases={plan:TL('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:20,maxNativeZoom:19,attribution:'© OpenStreetMap'}),
  sat:TL('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:19,attribution:'Esri World Imagery'})};
let base='plan';bases.plan.addTo(map);
$('#layerBtn').onclick=()=>{map.removeLayer(bases[base]);base=base==='plan'?'sat':'plan';bases[base].addTo(map);$('#layerBtn').textContent='Fond : '+(base==='plan'?'Plan':'Satellite')};
const zoneLayer=L.geoJSON(null,{style:f=>({color:'#8c1c13',weight:1,dashArray:'4 4',fillOpacity:.08,fillColor:f.properties.zone==='EV'?'#2f7d32':'#8c1c13'}),
  onEachFeature:(f,l)=>{const z=f.properties.zone,r=S.regl[z];l.bindTooltip(esc(z)+(r?' – '+esc(r.libelle):'')+(f.properties.exemple?' (exemple)':''),{sticky:true})}}).addTo(map);
const featLayer=L.layerGroup().addTo(map);
const COLORS={ok:'#1f7a45',warn:'#b7791f',bad:'#c0262d'};
function drawZones(){zoneLayer.clearLayers();if(S.zones)zoneLayer.addData(S.zones)}
function drawFeatures(){featLayer.clearLayers();S.features.forEach(f=>{const c=COLORS[f.etat]||'#555';let l;
  if(f.geom.type==='Point')l=L.circleMarker([f.geom.coordinates[1],f.geom.coordinates[0]],{radius:8,color:'#fff',weight:2,fillColor:c,fillOpacity:1});
  else l=L.geoJSON(f.geom,{style:f.props&&f.props._esquisse?{color:'#e67e22',weight:3,dashArray:'8 6',fillOpacity:.12}:{color:c,weight:3,fillOpacity:.2}});
  l.on('click',e=>{L.DomEvent.stop(e);if(mode)addPt([+e.latlng.lng.toFixed(7),+e.latlng.lat.toFixed(7)]);else openForm(f)});l.bindTooltip(esc(MODELS[f.model]?.nom||f.model));l.addTo(featLayer)})}

/* ================= GPS ================= */
let gps=null,gpsMarker=null,gpsCircle=null,follow=false,gpsAvg=null;
if('geolocation' in navigator){
  try{navigator.geolocation.watchPosition(p=>{gps=p.coords;if(gpsAvg&&p.timestamp!==gpsAvg.lastT){gpsAvg.lastT=p.timestamp;gpsAvg.s.push({lat:gps.latitude,lng:gps.longitude,acc:Math.max(gps.accuracy||50,1)})}const ll=[gps.latitude,gps.longitude];
    const l=toLambert(gps.longitude,gps.latitude);
    $('#gpsTxt').textContent=`± ${Math.round(gps.accuracy)} m`+(l?` · E ${l.x.toFixed(1)} N ${l.y.toFixed(1)}`:'');
    if(!gpsMarker){gpsMarker=L.circleMarker(ll,{radius:7,color:'#fff',weight:2,fillColor:'#1a73e8',fillOpacity:1}).addTo(map);gpsCircle=L.circle(ll,{radius:gps.accuracy,weight:1,color:'#1a73e8',fillOpacity:.08}).addTo(map);if(!S.features.length)map.setView(ll,17)}
    else{gpsMarker.setLatLng(ll);gpsCircle.setLatLng(ll).setRadius(gps.accuracy)}
    if(follow)map.panTo(ll)},e=>{$('#gpsTxt').textContent='GPS indisponible ('+(e.code===1?'refusé':'erreur')+')'},{enableHighAccuracy:true,maximumAge:2000,timeout:20000})}catch(e){$('#gpsTxt').textContent='GPS indisponible'}
}else $('#gpsTxt').textContent='GPS non supporté';
$('#center').onclick=()=>{if(gps){follow=true;map.setView([gps.latitude,gps.longitude],Math.max(map.getZoom(),17));toast('Suivi GPS activé (déplacez la carte pour l\'arrêter)')}else toast('Position GPS non disponible')};
map.on('dragstart',()=>follow=false);

/* ================= Saisie ================= */
let mode=null,pts=[],tmp=null;
const modeBtns=[...document.querySelectorAll('[data-mode]')];
modeBtns.forEach(b=>b.onclick=()=>{if(mode===b.dataset.mode){stopMode();return}startMode(b.dataset.mode)});
function startMode(m){mode=m;pts=[];modeBtns.forEach(b=>b.classList.toggle('on',b.dataset.mode===m));
  toast(m==='Point'?'Touchez la carte ou « + Position GPS »':m==='Polygon'?'Touchez la borne 1 sur la carte (ou « + Position GPS » si vous êtes dessus)':'Touchez la carte ou ajoutez des positions GPS, puis « Terminer »',0)}
function stopMode(){mode=null;pts=[];if(tmp){map.removeLayer(tmp);tmp=null}modeBtns.forEach(b=>b.classList.remove('on'));$('#hint').style.display='none'}
function drawTmp(){if(tmp)map.removeLayer(tmp);const ll=pts.map(p=>[p[1],p[0]]);tmp=L.layerGroup([mode==='Polygon'&&pts.length>2?L.polygon(ll,{color:'#8c1c13',dashArray:'5 5'}):L.polyline(ll,{color:'#8c1c13',dashArray:'5 5'}),...ll.map(x=>L.circleMarker(x,{radius:5,color:'#8c1c13',fillColor:'#fff',fillOpacity:1}))]).addTo(map);
  const t=mode==='Polygon'&&pts.length>2?' · '+fmtArea(areaM2({type:'Polygon',coordinates:[[...pts,pts[0]]]})):mode==='LineString'&&pts.length>1?' · '+lengthM({type:'LineString',coordinates:pts}).toFixed(1)+' m':'';
  toast(mode==='Polygon'?(pts.length+' borne(s) placée(s)'+t+(pts.length<3?' · touchez la borne '+(pts.length+1):' · borne suivante, ou « Terminer » si c\'est la dernière')):(pts.length+' sommet(s)'+t),0)}
function addPt(p){if(!mode)return;if(mode==='Point'){newFeature({type:'Point',coordinates:p});stopMode();return}pts.push(p);drawTmp()}
map.on('click',e=>addPt([+e.latlng.lng.toFixed(7),+e.latlng.lat.toFixed(7)]));
/* Moyenne GPS : on reste sur la borne N secondes, la position retenue est la moyenne pondérée des mesures */
const gpsDuree=()=>{const v=parseInt(localStorage.getItem('terrain-bo:gpsMoy'));return isNaN(v)?30:v};
function finGps(){const a=gpsAvg;gpsAvg=null;clearInterval(a.t);$('#gpsAdd').textContent='+ Position GPS';$('#gpsAdd').classList.remove('on');
  let s=a.s;if(!s.length&&gps)s=[{lat:gps.latitude,lng:gps.longitude,acc:Math.max(gps.accuracy||50,1)}];if(!s.length){toast('Position GPS non disponible');return}
  let W=0,la=0,ln=0;s.forEach(q=>{const w=1/(q.acc*q.acc);W+=w;la+=q.lat*w;ln+=q.lng*w});la/=W;ln/=W;
  const mlat=111320,mlng=111320*Math.cos(la*Math.PI/180),sd=s.length>1?Math.sqrt(s.reduce((t,q)=>t+((q.lat-la)*mlat)**2+((q.lng-ln)*mlng)**2,0)/(s.length-1)):0;
  const prec=Math.max(Math.sqrt(1/W),sd/Math.sqrt(s.length));
  addPt([+ln.toFixed(7),+la.toFixed(7)]);toast(`Borne ajoutée : ${s.length} mesure(s), précision estimée ± ${prec<10?prec.toFixed(1):Math.round(prec)} m`+(prec>5?' (GPS de téléphone : vérifiez avec le plan)':''),6000)}
$('#gpsAdd').onclick=()=>{if(!mode){toast('Choisissez d\'abord Point, Ligne ou Polygone');return}
  if(gpsAvg){finGps();return}
  if(!gps){toast('Position GPS non disponible');return}
  const D=gpsDuree();if(!D){addPt([+gps.longitude.toFixed(7),+gps.latitude.toFixed(7)]);return}
  gpsAvg={s:[],lastT:0,fin:Date.now()+D*1000};$('#gpsAdd').classList.add('on');
  const tick=()=>{if(!gpsAvg)return;const r=Math.ceil((gpsAvg.fin-Date.now())/1000);if(r<=0){finGps();return}
    $('#gpsAdd').textContent=`Mesure… ${r} s (toucher pour finir)`;toast(`Restez immobile sur la borne : ${r} s · ${gpsAvg.s.length} mesure(s)`+(gps?` · ± ${Math.round(gps.accuracy)} m`:''),1500)};
  gpsAvg.t=setInterval(tick,1000);tick()};
$('#undo').onclick=()=>{if(pts.length){pts.pop();drawTmp()}};
$('#finish').onclick=()=>{if(mode==='LineString'&&pts.length>=2){newFeature({type:'LineString',coordinates:pts});stopMode()}
  else if(mode==='Polygon'&&pts.length>=3){newFeature({type:'Polygon',coordinates:[[...pts,pts[0]]]});stopMode()}
  else toast(mode?'Pas assez de sommets':'Aucune saisie en cours')};
/* ================= Saisie par coordonnées E/N ================= */
$('#enBtn').onclick=()=>{if(!HAS_PROJ){toast('Projection indisponible');return}
  const z0=S.enZone||lambZone(map.getCenter().lat);let rows=(S.enDraft&&S.enDraft.length?S.enDraft:[{e:'',n:''},{e:'',n:''},{e:'',n:''},{e:'',n:''}]).map(r=>({...r}));
  const num=v=>{const t=String(v||'').trim().replace(/\s/g,'').replace(',','.');return t===''?NaN:Number(t)};
  const toLL=(z,e,n)=>{if(!(e>0&&n>0))return null;const [lng,lat]=proj4(z,'EPSG:4326',[e,n]);return (lat<20||lat>36.5||lng<-17.5||lng>-0.8)?null:[+lng.toFixed(7),+lat.toFixed(7)]};
  const draw=()=>{const z=$('#enZ')?$('#enZ').value:z0;
    $('#enRows').innerHTML=rows.map((r,i)=>{const e=num(r.e),n=num(r.n),empty=r.e===''&&r.n==='',ok=empty||!!toLL(z,e,n);
      return `<div class="enr${ok?'':' bad'}"><b>B${i+1}</b><label class="sr" for="enE${i}">E de B${i+1}</label><input id="enE${i}" data-i="${i}" data-k="e" inputmode="decimal" placeholder="E (X) en m" value="${esc(r.e)}">
        <label class="sr" for="enN${i}">N de B${i+1}</label><input id="enN${i}" data-i="${i}" data-k="n" inputmode="decimal" placeholder="N (Y) en m" value="${esc(r.n)}">
        <button class="btn sm" data-del="${i}" aria-label="Supprimer B${i+1}" ${rows.length<=1?'disabled':''}>✕</button></div>`}).join('');
    $('#enRows').querySelectorAll('input').forEach(inp=>{inp.oninput=()=>{const r=rows[+inp.dataset.i];r[inp.dataset.k]=inp.value;S.enDraft=rows;const zz=$('#enZ').value,empty=r.e===''&&r.n==='';inp.parentNode.classList.toggle('bad',!empty&&!toLL(zz,num(r.e),num(r.n)));status()};
      inp.onpaste=ev=>{const t=(ev.clipboardData||window.clipboardData).getData('text');if(!/\n/.test(t.trim()))return;ev.preventDefault();pasteList(t,+inp.dataset.i)}});
    $('#enRows').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{rows.splice(+b.dataset.del,1);S.enDraft=rows;draw()});
    status()};
  const pts=()=>{const z=$('#enZ').value,out=[],bad=[];rows.forEach((r,i)=>{if(r.e===''&&r.n==='')return;const ll=toLL(z,num(r.e),num(r.n));if(ll)out.push(ll);else bad.push('B'+(i+1))});return {out,bad,z}};
  const status=()=>{const {out,bad}=pts();let t=out.length+' borne(s) valide(s)';
    if(out.length>=3){const a=areaM2({type:'Polygon',coordinates:[[...out,out[0]]]});t+=' · surface '+fmtArea(a)}
    if(bad.length)t+=' · à corriger : '+bad.join(', ')+' (chiffres manquants ou hors du Maroc)';$('#enMsg').textContent=t};
  const pasteList=(t,start=0)=>{const L=t.split(/\n/).map(l=>l.trim()).filter(Boolean).map(l=>l.replace(/,(?=\d{1,3}(\D|$))/g,'.').split(/[\s;,]+/).filter(x=>x!==''&&!isNaN(Number(x)))).filter(a=>a.length>=2).map(a=>{const [e,n]=a.length>=3?a.slice(-2):a;return {e,n}});
    if(!L.length){toast('Aucune coordonnée reconnue');return}rows.splice(start,L.length,...L);rows=rows.filter((r,i)=>i<start+L.length||r.e!==''||r.n!=='');S.enDraft=rows;draw();toast(L.length+' borne(s) collée(s)')};
  $('#formSheet').innerHTML=`<h2>Coordonnées des bornes</h2>
   <p class="mut">Une case E et une case N par borne, dans l'ordre du tour de la parcelle.${mode&&mode!=='Point'?' Les bornes seront ajoutées à la saisie en cours.':''}</p>
   <label for="enZ">Système</label><select id="enZ">${['EPSG:26191','EPSG:26192'].map(z=>`<option value="${z}" ${z===z0?'selected':''}>${lambName(z)}</option>`).join('')}</select>
   <div id="enRows" style="margin-top:10px"></div>
   <div class="row" style="margin-top:6px"><button class="btn" id="enAdd">+ Ajouter une borne</button></div>
   <label class="btn" style="display:flex;align-items:center;justify-content:center;margin:8px 0 0">📷 Lire un plan de bornage en photo<input type="file" accept="image/*" id="enPhoto" hidden></label>
   <div class="mut" id="enPhMsg" style="margin-top:4px"></div>
   <details><summary class="mut" style="cursor:pointer;padding:6px 0">Coller une liste (Excel, plan de bornage)</summary>
    <textarea id="enT" style="min-height:110px;font:15px ui-monospace,monospace" placeholder="365337.66 375751.99&#10;365654.82 375747.57"></textarea>
    <button class="btn sm" id="enPaste">Remplir les cases</button></details>
   ${mode&&mode!=='Point'?'':`<label for="enG">Type</label><select id="enG"><option value="auto">Automatique (1 = point, 2 = ligne, 3+ = parcelle)</option><option value="LineString">Ligne</option><option value="Polygon">Parcelle (polygone)</option></select>`}
   <div class="mut" id="enMsg" style="margin-top:6px"></div>
   <div class="row" style="margin-top:12px"><button class="btn pri" id="enOk">Valider</button><button class="btn" id="enClr">Vider</button><button class="btn" id="enNo">Annuler</button></div>`;
  $('#formModal').classList.add('open');draw();
  $('#enZ').onchange=draw;
  $('#enAdd').onclick=()=>{rows.push({e:'',n:''});draw();$('#enE'+(rows.length-1)).focus()};
  $('#enPhoto').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;const m=$('#enPhMsg');
    if(!window.TBO_lirePlan){toast('Agent intelligent indisponible');return}
    m.textContent='L’agent intelligent lit le plan… (20 à 60 secondes)';
    try{const d=await window.TBO_lirePlan(file);const L=(d.bornes||[]).filter(b=>b.e>0&&b.n>0);
      if(!L.length){m.textContent='Aucune borne lisible sur cette photo. '+(d.remarques||'');return}
      rows=L.map(b=>({e:String(b.e),n:String(b.n)}));S.enDraft=rows;
      if(d.systeme==='lambert_nord')$('#enZ').value='EPSG:26191';else if(d.systeme==='lambert_sud')$('#enZ').value='EPSG:26192';
      draw();m.innerHTML='<b>'+L.length+' borne(s) lue(s)</b>, lisibilité '+esc(d.lisibilite)+'. Vérifiez chaque chiffre avec le plan avant de valider.'+(d.remarques?' '+esc(d.remarques):'')}
    catch(err){m.textContent=err.message}};
  $('#enPaste').onclick=()=>pasteList($('#enT').value,rows.findIndex(r=>r.e===''&&r.n==='')>=0?rows.findIndex(r=>r.e===''&&r.n===''):rows.length);
  $('#enClr').onclick=()=>{rows=[{e:'',n:''},{e:'',n:''},{e:'',n:''},{e:'',n:''}];S.enDraft=rows;draw()};
  $('#enNo').onclick=()=>{save();closeForm()};
  $('#enOk').onclick=()=>{const {out,bad,z}=pts();if(bad.length){toast('Corrigez d\'abord : '+bad.join(', '));return}if(!out.length){toast('Aucune borne saisie');return}
    S.enZone=z;S.enDraft=null;save();closeForm();
    if(mode&&mode!=='Point'){out.forEach(p=>pts_add(p));return}
    const g=$('#enG')?.value||'auto',t=g==='auto'?(out.length===1?'Point':out.length===2?'LineString':'Polygon'):g;
    if(mode)stopMode();
    if(t==='Polygon'&&out.length<3||t==='LineString'&&out.length<2){toast('Pas assez de bornes pour ce type');return}
    const geom=t==='Point'?{type:'Point',coordinates:out[0]}:t==='LineString'?{type:'LineString',coordinates:out}:{type:'Polygon',coordinates:[[...out,out[0]]]};
    map.fitBounds(L.latLngBounds(out.map(p=>[p[1],p[0]])),{maxZoom:19});newFeature(geom)};
};
const pts_add=p=>{pts.push(p);drawTmp();map.fitBounds(L.latLngBounds(pts.map(q=>[q[1],q[0]])),{maxZoom:19})};
const fmtArea=a=>a>=10000?(a/10000).toFixed(4)+' ha ('+Math.round(a).toLocaleString('fr-FR')+' m²)':a.toFixed(1)+' m²';
function newFeature(geom){const ok=Object.entries(MODELS).filter(([k,m])=>m.geoms.includes(geom.type));
  const pre=window.TBO_prefill?window.TBO_prefill(geom):null;
  openForm({id:null,model:pre?.model||ok[0][0],geom,props:pre?.props||{},date:new Date().toISOString()},ok.map(x=>x[0]))}

/* ================= Formulaire ================= */
let cur=null;
function openForm(f,choices){cur=JSON.parse(JSON.stringify(f));const fs=$('#formSheet');
  const models=choices||Object.keys(MODELS).filter(k=>MODELS[k].geoms.includes(f.geom.type));
  const m=MODELS[cur.model];evaluate(cur);
  const c=centroid(cur.geom),l=toLambert(c[0],c[1]);
  const mes=cur.geom.type==='Polygon'?'Surface : '+fmtArea(areaM2(cur.geom)):cur.geom.type==='LineString'?'Longueur : '+lengthM(cur.geom).toFixed(1)+' m':'';
  fs.innerHTML=`<h2>${f.id?'Modifier':'Nouvelle saisie'}</h2>
   <div class="mut">${l?esc(lambName(l.z))+' : E '+l.x.toFixed(2)+' · N '+l.y.toFixed(2):'Lat '+c[1].toFixed(6)+' · Lng '+c[0].toFixed(6)}${mes?' · '+esc(mes):''}</div>
   <label for="fModel">Type d'objet</label><select id="fModel">${models.map(k=>`<option value="${k}" ${k===cur.model?'selected':''}>${esc(MODELS[k].nom)}</option>`).join('')}</select>
   ${m.fields.map(fd=>field(fd,cur.props[fd.k])).join('')}
   <label for="fRefs">Références BO liées (en plus des règles)</label>
   <select id="fRefs" multiple size="4">${S.refs.map(r=>`<option value="${esc(r.id)}" ${(cur.props._refs||[]).includes(r.id)?'selected':''}>${esc(r.titre)}</option>`).join('')}</select>
   <div class="issues" id="fIssues"></div>
   <div class="row" style="margin-top:12px"><button class="btn pri" id="fSave">Enregistrer</button>
   ${cur.model==='parcelle'&&f.id?'<button class="btn" id="fPlan">Plan cadastral</button><button class="btn" id="fNote">Note du terrain</button>':''}
   <button class="btn" id="fCancel">Annuler</button>${f.id?'<button class="btn" id="fDel" style="margin-left:auto;color:var(--bad)">Supprimer</button>':''}</div>`;
  showIssues();$('#formModal').classList.add('open');
  $('#fModel').onchange=e=>{collect();cur.model=e.target.value;openForm(cur,models)};
  fs.querySelectorAll('[data-k]').forEach(i=>i.addEventListener('change',()=>{collect();evaluate(cur);showIssues()}));
  fs.querySelectorAll('input[type=file]').forEach(i=>i.onchange=()=>readPhoto(i));
  $('#fSave').onclick=()=>{collect();evaluate(cur);if(cur.id){S.features[S.features.findIndex(x=>x.id===cur.id)]=cur}else{cur.id=uid();S.features.push(cur)}
    const et=cur.etat,saved=cur;save();drawFeatures();closeForm();renderPane();if(window.TBO_saved)setTimeout(()=>window.TBO_saved(saved),50);toast('Enregistré : '+(et==='ok'?'conforme':et==='warn'?'à vérifier':'non conforme'))};
  $('#fCancel').onclick=closeForm;
  if($('#fDel'))$('#fDel').onclick=()=>{const b=$('#fDel');if(b.dataset.c){S.features=S.features.filter(x=>x.id!==cur.id);save();drawFeatures();closeForm();renderPane()}else{b.dataset.c=1;b.textContent='Confirmer la suppression'}};
  if($('#fNote'))$('#fNote').onclick=()=>{collect();closeForm();showNote(cur.id)};
  if($('#fPlan'))$('#fPlan').onclick=()=>{collect();const id=cur.id;closeForm();showPlan(id)};
}
function field(fd,v){const id='f_'+fd.k;
  if(fd.t==='select')return `<label for="${id}">${esc(fd.l)}</label><select id="${id}" data-k="${fd.k}"><option value=""></option>${fd.o.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  if(fd.t==='area')return `<label for="${id}">${esc(fd.l)}</label><textarea id="${id}" data-k="${fd.k}">${esc(v)}</textarea>`;
  if(fd.t==='photo')return `<label for="${id}">${esc(fd.l)}</label><input type="file" accept="image/*" capture="environment" id="${id}" data-photo="${fd.k}">${v?`<img src="${esc(v)}" alt="Photo" style="max-width:100%;margin-top:6px;border-radius:8px" id="${id}_img">`:`<img id="${id}_img" alt="" style="max-width:100%;margin-top:6px;border-radius:8px;display:none">`}`;
  return `<label for="${id}">${esc(fd.l)}</label><input id="${id}" data-k="${fd.k}" ${fd.t==='number'?'type="number" step="any" inputmode="decimal"':''} value="${esc(v)}">`}
function collect(){document.querySelectorAll('#formSheet [data-k]').forEach(i=>cur.props[i.dataset.k]=i.value);
  const r=$('#fRefs');if(r)cur.props._refs=[...r.selectedOptions].map(o=>o.value)}
function readPhoto(inp){const file=inp.files[0];if(!file)return;const img=new Image(),url=URL.createObjectURL(file);
  img.onload=()=>{const k=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const d=c.toDataURL('image/jpeg',.7);cur.props[inp.dataset.photo]=d;const el=$('#'+inp.id+'_img');el.src=d;el.style.display='block';URL.revokeObjectURL(url)};img.src=url}
function showIssues(){const z=cur.zone?`<div class="ok">Zone du plan d'aménagement : <b>${esc(cur.zone)}</b>${S.regl[cur.zone]?' – '+esc(S.regl[cur.zone].libelle):''}</div>`:'<div class="warn">Aucune zone trouvée à cet endroit (importez le zonage dans l\'onglet Zonage)</div>';
  $('#fIssues').innerHTML=z+(cur.issues.length?cur.issues.map(i=>`<div class="${i.niveau}">${esc(i.msg)}<br><span class="mut">Réf. : ${esc(refLabel(i.ref))}</span></div>`).join(''):'<div class="ok">Aucune non-conformité détectée par les règles</div>')}
function closeForm(){$('#formModal').classList.remove('open');cur=null}
$('#formModal').onclick=e=>{if(e.target.id==='formModal')closeForm()};

/* ================= Note de renseignements ================= */
function showNote(id){const f=evaluate(S.features.find(x=>x.id===id));const p=f.props,c=centroid(f.geom),l=toLambert(c[0],c[1]),a=areaM2(f.geom);
  const inside=S.features.filter(o=>o.id!==f.id&&inGeom(o.geom.type==='Point'?o.geom.coordinates:centroid(o.geom),f.geom)).map(evaluate);
  const zones=Object.entries(f.shares).sort((x,y)=>y[1]-x[1]);
  const refs=new Set([...(p._refs||[]),...f.issues.map(i=>i.ref),...inside.flatMap(o=>o.issues.map(i=>i.ref)),...zones.map(([z])=>S.regl[z]?.ref).filter(Boolean)]);
  const allIssues=[...f.issues.map(i=>({...i,obj:'Terrain'})),...inside.flatMap(o=>o.issues.map(i=>({...i,obj:MODELS[o.model]?.nom||o.model})))];
  const vert=f.geom.coordinates[0].slice(0,-1).map((q,i)=>{const lq=toLambert(q[0],q[1],l?.z);return `<tr><td>S${i+1}</td><td class="num">${lq?lq.x.toFixed(2):q[0].toFixed(6)}</td><td class="num">${lq?lq.y.toFixed(2):q[1].toFixed(6)}</td></tr>`}).join('');
  const today=new Date().toLocaleDateString('fr-FR');
  $('#note').innerHTML=`<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:start"><div><h1>Note de renseignements du terrain</h1><div>Établie le ${today} à partir des relevés de terrain</div></div><span class="badge">${LEGAL.badge.fr}</span></div>
  <h3>1. Identification</h3><table>
   <tr><th>Titre foncier</th><td>${esc(p.num_tf)||'—'}</td><th>Réquisition</th><td>${esc(p.num_requisition)||'—'}</td></tr>
   <tr><th>Statut foncier</th><td>${esc(p.statut)||'—'}</td><th>Commune</th><td>${esc(p.commune)||'—'}</td></tr>
   <tr><th>Lieu-dit</th><td>${esc(p.lieu_dit)||'—'}</td><th>Propriétaire déclaré</th><td>${esc(p.proprietaire)||'—'}</td></tr>
   <tr><th>Occupation</th><td>${esc(p.occupation)||'—'}</td><th>Accès</th><td>${esc(p.acces)||'—'}</td></tr></table>
  <h3>2. Localisation et superficie</h3><table>
   <tr><th>Système</th><td>${l?esc(lambName(l.z))+' ('+l.z+')':'WGS84'}</td></tr>
   <tr><th>Centre</th><td>${l?'E = '+l.x.toFixed(2)+' m · N = '+l.y.toFixed(2)+' m':''} (lat ${c[1].toFixed(6)}, lng ${c[0].toFixed(6)})</td></tr>
   <tr><th>Superficie calculée</th><td><b>${fmtArea(a)}</b></td></tr></table>
  <table style="margin-top:8px"><tr><th>Sommet</th><th class="num">E (m)</th><th class="num">N (m)</th></tr>${vert}</table>
  <h3>3. Situation au regard du document d'urbanisme</h3>
  ${zones.length?`<table><tr><th>Zone</th><th>Affectation</th><th class="num">Part</th><th class="num">Hauteur max</th><th class="num">Niveaux max</th><th>COS / CES</th><th>Reculs</th></tr>
   ${zones.map(([z,pc])=>{const r=S.regl[z]||{};return `<tr><td><b>${esc(z)}</b> ${esc(r.libelle||'')}</td><td>${esc(r.usage||'—')}</td><td class="num">${pc} %</td><td class="num">${r.hauteur_max!==undefined&&r.hauteur_max!==''?esc(r.hauteur_max)+' m':'—'}</td><td class="num">${esc(r.niveaux_max??'—')}</td><td>${esc(r.cos||'—')} / ${esc(r.ces||'—')}</td><td>${esc(r.recul||'—')}</td></tr>`}).join('')}</table>
   ${S.zones?.features.some(z=>z.properties.exemple)?'<p><b>Attention :</b> le zonage utilisé est un exemple fictif. Importez le plan d\'aménagement homologué de la commune.</p>':''}`:'<p>Aucun zonage chargé pour ce secteur.</p>'}
  <h3>4. Constats de terrain</h3>
  ${inside.length?`<table><tr><th>Objet</th><th>Détails</th><th>État</th></tr>${inside.map(o=>`<tr><td>${esc(MODELS[o.model]?.nom)}</td><td>${Object.entries(o.props).filter(([k,v])=>v&&k[0]!=='_'&&k!=='photo').map(([k,v])=>esc(k)+' : '+esc(v)).join(' · ')}</td><td>${o.etat==='ok'?'Conforme':o.etat==='warn'?'À vérifier':'Non conforme'}</td></tr>`).join('')}</table>`:'<p>Aucun objet relevé à l\'intérieur du terrain.</p>'}
  ${p.observation?'<p><b>Observations :</b> '+esc(p.observation)+'</p>':''}
  <h3>5. Points de vigilance</h3>
  ${allIssues.length?'<ul>'+allIssues.map(i=>`<li><b>${esc(i.obj)}</b> : ${esc(i.msg)} <i>(${esc(refLabel(i.ref))})</i></li>`).join('')+'</ul>':'<p>Aucun point relevé par les règles.</p>'}
  <h3>6. Références réglementaires (Bulletin Officiel)</h3>
  <ul>${[...refs].map(refById).filter(Boolean).map(r=>`<li><b>${esc(r.titre)}</b>, ${esc(r.dahir)}${r.bo?', BO n° '+esc(r.bo):''}${r.article?', '+esc(r.article):''}${r.statut&&r.statut!=='vérifié'?' <i>(référence '+esc(r.statut)+')</i>':''}</li>`).join('')||'<li>—</li>'}</ul>
  <p style="font-size:12px;color:#555;margin-top:20px">Document établi à titre indicatif à partir de relevés de terrain et des données saisies dans l'application. Il ne remplace pas la note de renseignements officielle délivrée par l'agence urbaine ou la commune, ni le certificat de propriété de la Conservation foncière. Textes consultables sur ${esc(S.boUrl||BO_URL)} et www.sgg.gov.ma.</p>
  ${p.photo?`<img src="${esc(p.photo)}" alt="Photo du terrain" style="max-width:320px;margin-top:8px">`:''}`;
  $('#noteModal').classList.add('open')}
$('#closeNote').onclick=()=>$('#noteModal').classList.remove('open');
$('#printNote').onclick=()=>{try{window.print()}catch(e){toast('Impression indisponible ici')}};
$('#copyNote').onclick=()=>copy($('#note').innerText,'Texte de la note copié');
async function copy(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch(e){toast('Copie refusée par le navigateur')}}

/* ================= Recherche Bulletin Officiel ================= */
const BO_URL='https://bo.ai.mmsp.gov.ma/';
async function boSearch(q){const url=S.boUrl||BO_URL;
  if(q){try{await navigator.clipboard.writeText(q);toast('Recherche copiée : collez-la dans le moteur du BO')}catch(e){toast('Recherche : '+q,6000)}}
  const w=window.open(url,'_blank','noopener');if(!w)toast('Ouvrez '+url+' puis collez : '+q,8000)}

/* ================= Plan cadastral ================= */
function haACa(m2){const t=Math.round(m2),ha=Math.floor(t/10000),a=Math.floor(t%10000/100),ca=t%100;return (ha?ha+' ha ':'')+(ha||a?String(a).padStart(ha?2:1,'0')+' a ':'')+String(ca).padStart(2,'0')+' ca'}
function planParts(f){
  const p=f.props,ring=f.geom.coordinates[0].slice(0,-1),c=centroid(f.geom),z=lambZone(c[1]);
  const P=ring.map(q=>{const l=toLambert(q[0],q[1],z);return l?[l.x,l.y]:[q[0]*1e5,q[1]*1e5]});
  // sens horaire pour numéroter les bornes comme d'usage, en partant du sommet le plus au nord-ouest
  let s=0;for(let i=0;i<P.length;i++){const j=(i+1)%P.length;s+=(P[j][0]-P[i][0])*(P[j][1]+P[i][1])}
  let order=P.map((_,i)=>i);if(s<0)order.reverse();
  const start=order.reduce((b,i)=>P[i][1]-P[i][0]>P[b][1]-P[b][0]?i:b,order[0]);order=[...order.slice(order.indexOf(start)),...order.slice(0,order.indexOf(start))];
  const V=order.map(i=>P[i]),n=V.length,area=areaM2(f.geom);
  const xs=V.map(v=>v[0]),ys=V.map(v=>v[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  // dessin : zone 600 x 560 px, échelle normalisée (1 mm papier ~ 3.78 px)
  const DW=600,DH=560,mm=3.7795,ext=Math.max((x1-x0)/(DW-120),(y1-y0)/(DH-120));
  const scales=[100,200,250,500,1000,2000,2500,5000,10000,20000,25000,50000];const ech=scales.find(e=>e/1000/mm>=ext)||50000;const k=1/(ech/1000/mm);
  const cx=(x0+x1)/2,cy=(y0+y1)/2,X=x=>DW/2+(x-cx)*k,Y=y=>DH/2-(y-cy)*k;
  // voisins : autres parcelles proches
  const near=S.features.filter(o=>o.id!==f.id&&o.model==='parcelle'&&o.geom.type==='Polygon').map(o=>o.geom.coordinates[0].map(q=>{const l=toLambert(q[0],q[1],z);return [X(l.x),Y(l.y)]})).filter(pp=>pp.some(([a,b])=>a>-50&&a<DW+50&&b>-50&&b<DH+50));
  // quadrillage Lambert
  const span=Math.max(DW,DH)/k,steps=[10,20,25,50,100,200,250,500,1000,2000,5000];const g=steps.find(s=>span/s<=6)||5000;
  let grid='';for(let gx=Math.ceil((cx-DW/2/k)/g)*g;X(gx)<DW;gx+=g)grid+=`<line x1="${X(gx)}" y1="0" x2="${X(gx)}" y2="${DH}" class="gr"/><text x="${X(gx)+3}" y="12" class="gt">${gx}</text>`;
  for(let gy=Math.ceil((cy-DH/2/k)/g)*g;Y(gy)>0;gy+=g)grid+=`<line x1="0" y1="${Y(gy)}" x2="${DW}" y2="${Y(gy)}" class="gr"/><text x="3" y="${Y(gy)-3}" class="gt">${gy}</text>`;
  const sides=V.map((v,i)=>{const w=V[(i+1)%n];return {a:i+1,b:(i+1)%n+1,d:Math.hypot(w[0]-v[0],w[1]-v[1]),mx:(X(v[0])+X(w[0]))/2,my:(Y(v[1])+Y(w[1]))/2,ang:Math.atan2(Y(w[1])-Y(v[1]),X(w[0])-X(v[0]))*180/Math.PI}});
  const gx=X(cx),gy=Y(cy);
  const lbl=s=>{let a=s.ang;if(a>90)a-=180;if(a<-90)a+=180;const nx=s.my-gy,ny=-(s.mx-gx);/* décale vers l'extérieur */const dx=s.mx-gx,dy=s.my-gy,L=Math.hypot(dx,dy)||1;return `<text transform="translate(${s.mx+dx/L*12},${s.my+dy/L*12}) rotate(${a})" class="sd">${s.d.toFixed(2)}</text>`};
  const riv=[['nord',gx,14],['sud',gx,DH-8],['est',DW-8,gy],['ouest',8,gy]].filter(([r])=>p['riverain_'+r]).map(([r,x,y])=>`<text x="${x}" y="${y}" class="rv" text-anchor="${r==='est'?'end':r==='ouest'?'start':'middle'}">${esc(p['riverain_'+r])}</text>`).join('');
  const barM=[1,2,5,10,20,25,50,100,200,250,500,1000,2000].find(b=>b*k>=80)||1000;
  const svg=`<svg viewBox="0 0 ${DW} ${DH}" width="100%" style="max-width:${DW}px;border:1.5px solid #111;background:#fff" xmlns="http://www.w3.org/2000/svg" font-family="Public Sans,Arial,sans-serif">
   <style>.gr{stroke:#c9c9c9;stroke-width:.6}.gt{font-size:9px;fill:#888}.sd{font-size:10.5px;fill:#111;text-anchor:middle;dominant-baseline:middle;paint-order:stroke;stroke:#fff;stroke-width:3px}.rv{font-size:11px;fill:#444;font-style:italic;paint-order:stroke;stroke:#fff;stroke-width:3px}.bn{font-size:11px;font-weight:700;fill:#8c1c13;paint-order:stroke;stroke:#fff;stroke-width:3px}</style>
   ${grid}
   ${near.map(pp=>`<polygon points="${pp.map(q=>q.join(',')).join(' ')}" fill="none" stroke="#999" stroke-width="1" stroke-dasharray="4 3"/>`).join('')}
   <polygon points="${V.map(v=>X(v[0])+','+Y(v[1])).join(' ')}" fill="rgba(140,28,19,.07)" stroke="#111" stroke-width="2.2"/>
   ${sides.map(lbl).join('')}
   ${V.map((v,i)=>{const dx=X(v[0])-gx,dy=Y(v[1])-gy,L=Math.hypot(dx,dy)||1;return `<circle cx="${X(v[0])}" cy="${Y(v[1])}" r="4" fill="#fff" stroke="#8c1c13" stroke-width="2"/><text x="${X(v[0])+dx/L*14}" y="${Y(v[1])+dy/L*14}" class="bn" text-anchor="middle" dominant-baseline="middle">${f.props&&f.props._esquisse?'S':'B'}${i+1}</text>`}).join('')}
   <text x="${gx}" y="${gy}" text-anchor="middle" font-size="13" font-weight="700" fill="#111" style="paint-order:stroke;stroke:#fff;stroke-width:3px">${esc(p.num_tf?'TF '+p.num_tf:p.num_requisition?'Réq. '+p.num_requisition:'')}</text>
   <text x="${gx}" y="${gy+16}" text-anchor="middle" font-size="11" fill="#333" style="paint-order:stroke;stroke:#fff;stroke-width:3px">${esc(haACa(area))}</text>
   ${riv}
   <g transform="translate(${DW-40},50)"><polygon points="0,-28 9,6 0,0 -9,6" fill="#111"/><polygon points="0,-28 -9,6 0,0" fill="#fff" stroke="#111"/><text y="22" text-anchor="middle" font-size="13" font-weight="700">N</text></g>
   <g transform="translate(20,${DH-22})"><rect width="${barM*k/2}" height="6" fill="#111"/><rect x="${barM*k/2}" width="${barM*k/2}" height="6" fill="#fff" stroke="#111"/><text y="-4" font-size="10">0</text><text x="${barM*k}" y="-4" font-size="10" text-anchor="middle">${barM} m</text></g>
  </svg>`;
  return {svg,V,sides,area,ech,z,p}}

/* ---------- Auteur et mentions légales ---------- */
const AUTEUR='Mohamed BAHAJJI';
const LEGAL={
 credit:{fr:`Réalisé grâce aux efforts personnels de M. ${AUTEUR}`,ar:`أُنجز بمجهود شخصي للسيد ${AUTEUR}`},
 badge:{fr:'Document indicatif · sans valeur officielle',ar:'وثيقة إرشادية · بدون صفة رسمية'},
 titre:{fr:'Avertissement et limitation de responsabilité',ar:'تنبيه وحدود المسؤولية'},
 texte:{fr:[
  `Ce document est un travail personnel réalisé à titre privé par M. ${AUTEUR}. Il n'émane d'aucune administration publique et n'est affilié ni à l'ANCFCC (Conservation foncière, Cadastre), ni au Secrétariat Général du Gouvernement, ni à une agence urbaine ou une commune.`,
  `Il a une valeur purement indicative et informative. Il ne constitue ni un acte officiel, ni un certificat de propriété, ni un plan foncier, ni une note de renseignements urbanistiques, ni un conseil juridique, et ne peut être produit comme preuve devant une administration ou une juridiction.`,
  `Les informations proviennent des avis publiés au Bulletin Officiel (lecture automatique pouvant comporter des erreurs), des relevés saisis par l'utilisateur et, le cas échéant, d'une analyse générée par intelligence artificielle. Aucune garantie n'est donnée quant à leur exactitude, leur exhaustivité ou leur mise à jour.`,
  `L'auteur décline toute responsabilité pour toute décision, transaction ou tout usage fondé sur ce document. Toute vérification doit être faite auprès de la Conservation foncière compétente et d'un ingénieur géomètre-topographe agréé.`,
  `Les données personnelles reproduites sont celles déjà publiées au Bulletin Officiel. Leur réutilisation reste soumise à la loi n° 09-08 relative à la protection des personnes physiques à l'égard du traitement des données à caractère personnel.`],
 ar:[
  `هذه الوثيقة عمل شخصي أنجزه السيد ${AUTEUR} بصفة خاصة. وهي لا تصدر عن أي إدارة عمومية، ولا علاقة لها بالوكالة الوطنية للمحافظة العقارية والمسح العقاري والخرائطية، ولا بالأمانة العامة للحكومة، ولا بأي وكالة حضرية أو جماعة.`,
  `قيمتها إرشادية وإخبارية فقط. فهي ليست وثيقة رسمية ولا شهادة ملكية ولا تصميما عقاريا ولا مذكرة معلومات تعميرية ولا استشارة قانونية، ولا يجوز الإدلاء بها كحجة أمام أي إدارة أو محكمة.`,
  `المعلومات مستقاة من الإعلانات المنشورة بالجريدة الرسمية (قراءة آلية قد تتضمن أخطاء)، ومن القياسات التي أدخلها المستعمل، وعند الاقتضاء من تحليل منجز بواسطة الذكاء الاصطناعي. ولا يقدم أي ضمان بخصوص دقتها أو شموليتها أو تحيينها.`,
  `يخلي المؤلف مسؤوليته عن أي قرار أو معاملة أو استعمال مبني على هذه الوثيقة. ويتعين التحقق من كل معلومة لدى المحافظة العقارية المختصة ومهندس مساح طبوغرافي معتمد.`,
  `المعطيات الشخصية الواردة هنا هي تلك المنشورة سلفا بالجريدة الرسمية، ويبقى إعادة استعمالها خاضعا للقانون رقم 09.08 المتعلق بحماية الأشخاص الذاتيين تجاه معالجة المعطيات ذات الطابع الشخصي.`]}};
const legalHtml=(L='fr')=>`<div class="legal" dir="${L==='ar'?'rtl':'ltr'}" lang="${L}"><b>${LEGAL.titre[L]}</b>${LEGAL.texte[L].map(x=>`<p>${x}</p>`).join('')}<p class="legal-c">© ${new Date().getFullYear()} ${AUTEUR} · ${LEGAL.credit[L]}</p></div>`;
function showPlan(id){const f=evaluate(S.features.find(x=>x.id===id));if(!f||f.geom.type!=='Polygon'){toast('Le plan cadastral se fait sur une parcelle (polygone)');return}
  const {svg,V,sides,area,ech,z,p}=planParts(f);
  const today=new Date().toLocaleDateString('fr-FR');
  $('#note').innerHTML=`<div class="plan">
   <div class="pd">${svg}</div>
   <div class="pc"><div class="ct"><div class="credit">${LEGAL.credit.fr}</div><h1>${p._esquisse?'Esquisse de localisation':'Plan cadastral'}</h1>${p._esquisse?'<div style="color:#c0262d;font-weight:700;font-size:12px;margin:4px 0">NON BORNÉE · SANS VALEUR · position, forme et orientation estimées</div>':''}<span class="badge">${LEGAL.badge.fr}</span></div>
    <table><tr><th>Titre foncier</th><td>${esc(p.num_tf)||'—'}</td></tr><tr><th>Réquisition</th><td>${esc(p.num_requisition)||'—'}</td></tr>
    <tr><th>Propriété dite</th><td>${esc(p.propriete_dite)||'—'}</td></tr><tr><th>Lieu-dit</th><td>${esc(p.lieu_dit)||'—'}</td></tr><tr><th>Commune</th><td>${esc(p.commune)||'—'}</td></tr>
    <tr><th>Superficie</th><td><b>${haACa(area)}</b><br><span style="font-size:11px">${Math.round(area).toLocaleString('fr-FR')} m²</span></td></tr>
    <tr><th>Échelle</th><td>1/${ech.toLocaleString('fr-FR')}</td></tr><tr><th>Système</th><td>${esc(lambName(z))}</td></tr><tr><th>Date</th><td>${today}</td></tr></table>
    <h3>${p._esquisse?'Sommets estimés (non bornés)':'Coordonnées des bornes'}</h3><table><tr><th>Borne</th><th class="num">E (m)</th><th class="num">N (m)</th></tr>${V.map((v,i)=>`<tr><td>${p._esquisse?'S':'B'}${i+1}</td><td class="num">${v[0].toFixed(2)}</td><td class="num">${v[1].toFixed(2)}</td></tr>`).join('')}</table>
    <h3>Longueurs des côtés</h3><table>${sides.map(s=>`<tr><td>${p._esquisse?'S':'B'}${s.a} – ${p._esquisse?'S':'B'}${s.b}</td><td class="num">${s.d.toFixed(2)} m</td></tr>`).join('')}</table>
    ${['nord','est','sud','ouest'].some(r=>p['riverain_'+r])?`<h3>Riverains</h3><table>${['nord','est','sud','ouest'].filter(r=>p['riverain_'+r]).map(r=>`<tr><th>${r[0].toUpperCase()+r.slice(1)}</th><td>${esc(p['riverain_'+r])}</td></tr>`).join('')}</table>`:''}
   </div></div>
   <p style="font-size:11px;color:#555;margin-top:10px">Plan établi à titre indicatif à partir des sommets saisis. Il ne remplace pas le plan foncier délivré par l'ANCFCC. Coordonnées ${esc(lambName(z))}, précision dépendant du mode de levé.</p>${legalHtml('fr')}`;
  $('#noteModal').classList.add('open')}

/* ================= Recherche par identifiant ================= */
function findParcel(q){q=q.trim().toLowerCase().replace(/\s+/g,'');if(!q)return [];
  return S.features.filter(f=>f.model==='parcelle'&&['num_tf','num_requisition','propriete_dite'].some(k=>String(f.props[k]||'').toLowerCase().replace(/\s+/g,'').includes(q)))}
function runSearch(){const q=$('#qId').value,res=findParcel(q),out=$('#qRes');
  if(!q.trim()){out.style.display='none';return}
  out.innerHTML=(res.length?res.map(f=>`<div class="qr"><div><b>${esc(f.props.num_tf?'TF '+f.props.num_tf:'Réq. '+(f.props.num_requisition||'—'))}</b> ${esc(f.props.propriete_dite||'')}<div class="mut">${esc([f.props.lieu_dit,f.props.commune].filter(Boolean).join(', '))} · ${haACa(areaM2(f.geom))}</div></div>
     <div class="row"><button class="btn sm" data-qgo="${esc(f.id)}">Localiser</button><button class="btn sm pri" data-qplan="${esc(f.id)}">Plan cadastral</button></div></div>`).join(''):`<div class="qr"><div>Aucun terrain « ${esc(q)} » dans l'app.</div></div>`)
   +`<div class="qr"><div class="mut">Chercher l'avis dans le Bulletin Officiel</div><button class="btn sm" id="qBo">Ouvrir bo.ai.mmsp.gov.ma</button></div>`;
  out.style.display='block';out.style.top=($('#qForm').getBoundingClientRect().bottom+6)+'px';
  out.querySelectorAll('[data-qgo]').forEach(b=>b.onclick=()=>{const f=S.features.find(x=>x.id===b.dataset.qgo);map.fitBounds(L.geoJSON(f.geom).getBounds(),{maxZoom:19});out.style.display='none'});
  out.querySelectorAll('[data-qplan]').forEach(b=>b.onclick=()=>{out.style.display='none';showPlan(b.dataset.qplan)});
  $('#qBo').onclick=()=>boSearch(q.trim().split('/')[0])}

/* ================= Panneau ================= */
const setSide=o=>{$('#side').classList.toggle('open',o);document.body.classList.toggle('side',o);setTimeout(()=>map.invalidateSize(),250)};
$('#menuBtn').onclick=()=>{setSide(!$('#side').classList.contains('open'));renderPane()};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;save();renderPane()});
function renderPane(){document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));const P=$('#pane');
  if(S.tab==='saisies'){S.features.forEach(evaluate);const n={ok:0,warn:0,bad:0};S.features.forEach(f=>n[f.etat]++);
    P.innerHTML=`<h2>Saisies (${S.features.length})</h2><div class="row">${etatTag('ok')} ${n.ok} ${etatTag('warn')} ${n.warn} ${etatTag('bad')} ${n.bad}</div>
    ${S.features.length?'':'<p class="mut">Aucun terrain dessiné. Cherchez un numéro en haut de la carte, ou touchez « Polygone » (ou « Bornes E/N ») en bas de l\'écran pour tracer la parcelle.</p>'}
    ${S.features.slice().reverse().map(f=>`<div class="card"><div class="row"><span class="t">${esc(MODELS[f.model]?.nom||f.model)}</span>${etatTag(f.etat)}<span class="mut">${f.zone?'Zone '+esc(f.zone):''}</span></div>
     <div class="mut">${esc(f.props.num_tf||f.props.num_borne||f.props.nature||f.props.type||'')} · ${new Date(f.date).toLocaleString('fr-FR')}</div>
     ${f.issues.map(i=>`<div class="mut">• ${esc(i.msg)}</div>`).join('')}
     <div class="row" style="margin-top:6px"><button class="btn sm" data-go="${esc(f.id)}">Voir</button><button class="btn sm" data-ed="${esc(f.id)}">Modifier</button>${f.model==='parcelle'?`<button class="btn sm pri" data-plan="${esc(f.id)}">Plan cadastral</button><button class="btn sm" data-note="${esc(f.id)}">Note du terrain</button>`:''}</div></div>`).join('')}`;
    P.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{const f=S.features.find(x=>x.id===b.dataset.go);const g=L.geoJSON(f.geom);map.fitBounds(g.getBounds(),{maxZoom:19});if(innerWidth<1000)setSide(false)});
    P.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>openForm(S.features.find(x=>x.id===b.dataset.ed)));
    P.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>showNote(b.dataset.note));
    P.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>showPlan(b.dataset.plan));
  }
  else if(S.tab==='zonage'){const codes=Object.keys(S.regl);
    P.innerHTML=`<h2>Zonage et règlement</h2><p class="mut">Importez le plan de zonage du plan d'aménagement (GeoJSON, en WGS84, avec un attribut <code>zone</code>). Le règlement de chaque zone sert aux contrôles et à la note.</p>
    <div class="row"><label class="btn" style="display:inline-flex;align-items:center;margin:0">Importer zonage GeoJSON<input type="file" accept=".geojson,.json" id="zImp" hidden></label>
    <button class="btn" id="zDemo">Zonage d'exemple ici</button><button class="btn" id="zClr">Retirer</button></div>
    <p class="mut">${S.zones?S.zones.features.length+' zone(s) chargée(s)'+(S.zones.features.some(f=>f.properties.exemple)?' : exemple fictif':''):'Aucun zonage chargé'}</p>
    <h3>Règlement par zone</h3>
    ${codes.map(z=>{const r=S.regl[z];return `<div class="card"><div class="row"><span class="t">${esc(z)}</span><span class="mut">${esc(r.libelle)}</span><button class="btn sm" data-zdel="${esc(z)}" style="margin-left:auto">Retirer</button></div>
      ${[['libelle','Libellé'],['usage','Affectation'],['hauteur_max','Hauteur max (m)'],['niveaux_max','Niveaux max'],['cos','COS'],['ces','CES'],['recul','Reculs']].map(([k,lb])=>`<label>${lb}</label><input data-z="${esc(z)}" data-zk="${k}" value="${esc(r[k])}">`).join('')}
      <label>Référence BO</label><select data-z="${esc(z)}" data-zk="ref">${S.refs.map(x=>`<option value="${esc(x.id)}" ${x.id===r.ref?'selected':''}>${esc(x.titre)}</option>`).join('')}</select></div>`}).join('')}
    <div class="row"><input id="zNew" placeholder="Code de zone (ex. E3, D2, I…)" style="flex:1"><button class="btn" id="zAdd">Ajouter</button></div>`;
    $('#zImp').onchange=e=>readFile(e.target.files[0],t=>{const g=JSON.parse(t);if(!g.features)throw 0;S.zones=g;g.features.forEach(f=>{const z=String(f.properties.zone??f.properties.ZONE??f.properties.code??'');if(z&&!S.regl[z])S.regl[z]={libelle:z,usage:'',hauteur_max:'',niveaux_max:'',cos:'',ces:'',recul:'',ref:'pa-exemple'}});save();drawZones();map.fitBounds(zoneLayer.getBounds());renderPane();toast('Zonage importé')});
    $('#zDemo').onclick=()=>{const c=map.getCenter();S.zones=demoZones([c.lat,c.lng]);Object.keys(SEED_REGL).forEach(k=>{if(!S.regl[k])S.regl[k]=SEED_REGL[k]});save();drawZones();renderPane();toast('Zonage fictif placé au centre de la carte')};
    $('#zClr').onclick=()=>{S.zones=null;save();drawZones();renderPane()};
    P.querySelectorAll('[data-zk]').forEach(i=>i.onchange=()=>{S.regl[i.dataset.z][i.dataset.zk]=i.value;save()});
    P.querySelectorAll('[data-zdel]').forEach(b=>b.onclick=()=>{delete S.regl[b.dataset.zdel];save();renderPane()});
    $('#zAdd').onclick=()=>{const z=$('#zNew').value.trim();if(z&&!S.regl[z]){S.regl[z]={libelle:z,usage:'',hauteur_max:'',niveaux_max:'',cos:'',ces:'',recul:'',ref:'pa-exemple'};save();renderPane()}};
  }
  else if(S.tab==='bo'){P.innerHTML=`<h2>Bulletin Officiel</h2>
    <div class="card"><div class="t">Rechercher dans le Bulletin Officiel</div><p class="mut" style="margin:4px 0">La question est copiée puis le moteur de recherche du BO s'ouvre : collez-la (appui long) et reportez le n° et la date du BO dans la fiche du texte.</p>
    <input id="boQ" placeholder="ex. décret homologation plan d'aménagement Témara"><div class="row" style="margin-top:8px"><button class="btn pri" id="boGo">Rechercher sur le BO</button></div>
    <label for="boUrl">Adresse du moteur de recherche</label><input id="boUrl" value="${esc(S.boUrl||BO_URL)}">
    <label for="boProxy">Adresse du relais pour l'import automatique</label><input id="boProxy" placeholder="https://terrain-bo.votre-nom.workers.dev" value="${esc(S.boProxy||'')}"></div>
    <h3>Textes de référence</h3><p class="mut">Utilisés par les règles et les notes de terrain.</p>
    <input id="bq" placeholder="Filtrer les textes enregistrés…" value="">
    <div id="blist"></div><h3>Ajouter un texte</h3><button class="btn" id="bAdd">Nouveau texte</button>`;
    const list=()=>{const q=$('#bq').value.toLowerCase();$('#blist').innerHTML=S.refs.filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q)).map(r=>`<details class="card"><summary><span class="t">${esc(r.titre)}</span> <span class="tag ${r.statut==='vérifié'?'ok':'neu'}">${esc(r.statut||'')}</span><div class="mut">${esc(r.domaine)} · ${esc(r.dahir)}${r.bo?' · BO n° '+esc(r.bo):''}</div></summary>
      ${[['titre','Intitulé'],['dahir','Dahir / décret'],['bo','N° et date du BO'],['article','Articles'],['domaine','Domaine'],['resume','Résumé'],['url','Lien vers le PDF du BO']].map(([k,lb])=>`<label>${lb}</label>${k==='resume'?`<textarea data-r="${esc(r.id)}" data-rk="${k}">${esc(r[k])}</textarea>`:`<input data-r="${esc(r.id)}" data-rk="${k}" value="${esc(r[k])}">`}`).join('')}
      <label>Statut</label><select data-r="${esc(r.id)}" data-rk="statut">${['à vérifier','à compléter','vérifié'].map(s=>`<option ${s===r.statut?'selected':''}>${s}</option>`).join('')}</select>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-bos="${esc(r.id)}">Rechercher sur le BO</button>${r.url?`<a class="btn sm" style="display:inline-flex;align-items:center;text-decoration:none" href="${esc(r.url)}" target="_blank" rel="noopener">Ouvrir le texte</a>`:''}</div></details>`).join('');
      P.querySelectorAll('[data-bos]').forEach(b=>b.onclick=()=>{const r=refById(b.dataset.bos);boSearch(r.titre+(r.article?' '+r.article:''))});
      P.querySelectorAll('[data-rk]').forEach(i=>i.onchange=()=>{refById(i.dataset.r)[i.dataset.rk]=i.value;save()})};
    list();$('#bq').oninput=list;
    $('#boGo').onclick=()=>boSearch($('#boQ').value.trim());
    $('#boUrl').onchange=e=>{S.boUrl=e.target.value.trim()||BO_URL;save()};
    $('#boProxy').onchange=e=>{const v=e.target.value.trim();if(v&&!/^https:\/\//.test(v)){toast('L\'adresse doit commencer par https://');return}S.boProxy=v;save();toast(v?'Relais enregistré':'Relais retiré')};
    $('#bAdd').onclick=()=>{S.refs.push({id:'ref-'+uid(),titre:'Nouveau texte',dahir:'',bo:'',article:'',domaine:'',resume:'',statut:'à compléter'});save();list()};
  }
  else if(S.tab==='regles'){P.innerHTML=`<h2>Règles de contrôle</h2><p class="mut">Chaque règle est liée à un texte du BO. <code>val</code> peut être une valeur, <code>"zone:hauteur_max"</code> (règlement de la zone) ou <code>"champ:xxx"</code>. Opérateurs : = != &gt; &gt;= &lt; &lt;= in vide nonvide. <code>_zone</code> = zone(s) touchée(s).</p>
    <div id="rlist">${S.rules.map(r=>`<div class="card"><span class="tag ${r.niveau}">${r.niveau==='bad'?'Non conforme':'À vérifier'}</span> <b>${esc(MODELS[r.model]?.nom||r.model)}</b> : ${esc(r.msg)}<div class="mut">${esc(refLabel(r.ref))}</div></div>`).join('')}</div>
    <h3>Modifier (JSON)</h3><textarea id="rj" style="min-height:240px;font:13px ui-monospace,monospace">${esc(JSON.stringify(S.rules,null,1))}</textarea>
    <div class="row"><button class="btn pri" id="rSave">Enregistrer les règles</button><button class="btn" id="rReset">Règles par défaut</button></div>`;
    $('#rSave').onclick=()=>{try{const r=JSON.parse($('#rj').value);if(!Array.isArray(r))throw 0;S.rules=r;S.features.forEach(evaluate);save();drawFeatures();renderPane();toast('Règles enregistrées')}catch(e){toast('JSON invalide')}};
    $('#rReset').onclick=()=>{S.rules=SEED_RULES;S.features.forEach(evaluate);save();drawFeatures();renderPane()};
  }
  else{P.innerHTML=`<h2>Données</h2><p class="mut">Les données restent sur cet appareil, même hors connexion. Exportez-les régulièrement.</p>
    <h3>Exporter</h3><div class="row"><button class="btn pri" id="dGeo">GeoJSON</button><button class="btn" id="dCsv">CSV (Lambert)</button><button class="btn" id="dCopy">Copier GeoJSON</button></div>
    <p class="mut">Le GeoJSON s'ouvre directement dans QGIS ou QField. Le CSV donne X/Y en Lambert Maroc.</p>
    <h3>Importer</h3><label class="btn" style="display:inline-flex;align-items:center">Importer un GeoJSON de saisies<input type="file" accept=".geojson,.json" id="dImp" hidden></label>
    <h3>Sauvegarde complète</h3><div class="row"><button class="btn" id="dBak">Exporter le projet</button><label class="btn" style="display:inline-flex;align-items:center;margin:0">Restaurer<input type="file" accept=".json" id="dRes" hidden></label></div>
    <h3>Vider</h3><button class="btn" id="dClr" style="color:var(--bad)">Supprimer toutes les saisies</button>`;
    $('#dGeo').onclick=()=>download('saisies.geojson',JSON.stringify(toGeoJSON(),null,1),'application/geo+json');
    $('#dCopy').onclick=()=>copy(JSON.stringify(toGeoJSON()),'GeoJSON copié');
    $('#dCsv').onclick=()=>download('saisies.csv',toCSV(),'text/csv');
    $('#dBak').onclick=()=>download('projet-terrain-bo.json',JSON.stringify(S),'application/json');
    $('#dRes').onchange=e=>readFile(e.target.files[0],t=>{const o=JSON.parse(t);if(!o.features||!o.refs)throw 0;S=o;save();drawZones();drawFeatures();renderPane();toast('Projet restauré')});
    $('#dImp').onchange=e=>readFile(e.target.files[0],t=>{const g=JSON.parse(t);let n=0;(g.features||[]).forEach(x=>{if(!x.geometry)return;const pr=x.properties||{};const m=MODELS[pr.modele]?pr.modele:Object.keys(MODELS).find(k=>MODELS[k].geoms.includes(x.geometry.type))||'observation';const props={};Object.entries(pr).forEach(([k,v])=>{if(!['modele','etat','zone','controles','refs_bo'].includes(k))props[k]=v});S.features.push(evaluate({id:uid(),model:m,geom:x.geometry,props,date:pr.date||new Date().toISOString()}));n++});save();drawFeatures();renderPane();toast(n+' objet(s) importé(s)')});
    $('#dClr').onclick=e=>{const b=e.target;if(b.dataset.c){S.features=[];save();drawFeatures();renderPane()}else{b.dataset.c=1;b.textContent='Confirmer : tout supprimer'}};
  }
}
function toGeoJSON(){return {type:'FeatureCollection',features:S.features.map(f=>{evaluate(f);const {photo,_refs,...p}=f.props;return {type:'Feature',geometry:f.geom,properties:{modele:f.model,...p,date:f.date,zone:f.zone,etat:f.etat,controles:f.issues.map(i=>i.msg).join(' | '),refs_bo:[...new Set([...(_refs||[]),...f.issues.map(i=>i.ref)])].map(refLabel).join(' | ')}}})}}
function toCSV(){const keys=[...new Set(S.features.flatMap(f=>Object.keys(f.props).filter(k=>k[0]!=='_'&&k!=='photo')))];const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const rows=S.features.map(f=>{evaluate(f);const c=centroid(f.geom),l=toLambert(c[0],c[1]);return [f.model,f.geom.type,l?l.z:'',l?l.x.toFixed(2):'',l?l.y.toFixed(2):'',c[1].toFixed(7),c[0].toFixed(7),f.geom.type==='Polygon'?areaM2(f.geom).toFixed(1):'',f.zone,f.etat,f.issues.map(i=>i.msg).join(' | '),...keys.map(k=>f.props[k])].map(q).join(';')});
  return '﻿'+['modele','geometrie','projection','E','N','lat','lng','surface_m2','zone','etat','controles',...keys].map(q).join(';')+'\n'+rows.join('\n')}
function download(name,text,type){if(window.TBO_saveFile){window.TBO_saveFile(name,new Blob([text],{type}),{share:!!(window.TBO&&TBO.native)}).catch(e=>toast('Fichier impossible : '+e.message));return}try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();toast('Fichier '+name+' téléchargé (si bloqué ici, utilisez « Copier »)')}catch(e){toast('Téléchargement bloqué : utilisez « Copier »')}}
function readFile(file,fn){if(!file)return;const r=new FileReader();r.onload=()=>{try{fn(r.result)}catch(e){toast('Fichier non reconnu')}};r.readAsText(file)}

/* ================= API interne pour dossier.js ================= */
window.TBO={AUTEUR,LEGAL,legalHtml,get S(){return S},save,esc,uid,toast,areaM2,haACa,toLambert,lambZone,lambName,centroid,evaluate,MODELS,refById,refLabel,boSearch,map,drawFeatures,renderPane:()=>renderPane(),planParts,showPlan,zoneShares,startMode,openEN:()=>$('#enBtn').click(),inGeom,fmtArea};

/* ================= Démarrage ================= */
$('#qForm').addEventListener('submit',e=>{e.preventDefault();runSearch()});$('#qId').addEventListener('input',()=>{if(!$('#qId').value.trim())$('#qRes').style.display='none'});
drawZones();S.features.forEach(evaluate);drawFeatures();
if(S.features.length){try{map.fitBounds(L.featureGroup(featLayer.getLayers()).getBounds(),{maxZoom:18})}catch(e){}}
else if(!S.zones){S.zones=demoZones([33.97,-6.85]);save();drawZones()}
if(innerWidth>=1000)setSide(true);
renderPane();
if('serviceWorker' in navigator&&location.protocol==='https:'&&!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())&&!location.hostname.endsWith('claude.ai')){navigator.serviceWorker.register('sw.js').catch(()=>{})}
}
