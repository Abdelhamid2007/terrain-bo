'use strict';
/* Esquisse indicative : surface déclarée au BO placée à la main sur la carte, sans bornes.
   Ce n'est pas un levé : la position, la forme et l'orientation sont des hypothèses. */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc,S=()=>T.S,map=T.map;
let st=null,layer=null,clickH=null;

function geomFrom(){const {c,A,r,ang,z}=st;if(!c)return null;
  const w=Math.sqrt(A*r),h=A/w,a=ang*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
  const pts=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>{const X=c.x+x*co-y*si,Y=c.y+x*si+y*co;const [lng,lat]=proj4(z,'EPSG:4326',[X,Y]);return [+lng.toFixed(7),+lat.toFixed(7)]});
  return {type:'Polygon',coordinates:[[...pts,pts[0]]]}}
function draw(){if(layer){map.removeLayer(layer);layer=null}if(!(st.A>0))return;const g=geomFrom();if(!g)return;
  layer=L.geoJSON(g,{style:{color:'#e67e22',weight:3,dashArray:'8 6',fillOpacity:.15}}).addTo(map);
  const w=Math.sqrt(st.A*st.r);$('#esqInfo').textContent=`${T.haACa(st.A)} · environ ${Math.round(w)} m × ${Math.round(st.A/w)} m`}
function setCenter(ll){const l=T.toLambert(ll.lng,ll.lat);if(!l){T.toast('Projection indisponible');return}st.c={x:l.x,y:l.y};st.z=l.z;draw();
  $('#esqMsg').textContent='Ajustez la forme et l\'orientation pour suivre les limites visibles (route, oued, piste). Touchez la carte pour déplacer.'}
function close(){if(layer){map.removeLayer(layer);layer=null}if(clickH){map.off('click',clickH);clickH=null}const p=$('#esqBox');if(p)p.remove();st=null}

function start(){const dos=window.TBO_dos;if(!dos)return;const D=dos.D,bo=D.bo||{};
  const A=bo.superficie_m2||0;
  close();st={A,r:1,ang:0,c:null,z:null,num:D.numero};
  const f0=S().features.find(x=>x.id===D.featureId&&x.props._esquisse);
  if(f0&&f0.props._esq){Object.assign(st,f0.props._esq);if(A)st.A=A}
  $('#formModal').classList.remove('open');if(innerWidth<1000){document.body.classList.remove('side');$('#side').classList.remove('open')}
  if(/Plan/.test($('#layerBtn').textContent))$('#layerBtn').click();
  document.body.insertAdjacentHTML('beforeend',`<div class="esqbox" id="esqBox" role="dialog" aria-label="Esquisse indicative">
    <b>Esquisse indicative (non bornée)</b><div class="mut" id="esqMsg">Touchez la carte à l'emplacement approximatif du terrain (douar, distance d'un repère cité dans l'avis).</div>
    ${A?'':'<label for="esqS">Superficie en m² (absente de l\'avis)</label><input id="esqS" inputmode="decimal" placeholder="ex. 10000">'}
    <div class="mut" id="esqInfo"></div>
    <div class="esq-sl"><label for="esqR">Forme : carrée → allongée</label><label for="esqA">Orientation</label>
    <input type="range" id="esqR" min="1" max="5" step="0.1" value="${st.r}"><input type="range" id="esqA" min="0" max="179" step="1" value="${st.ang}"></div>
    <div class="row" style="margin-top:8px"><button class="btn pri" id="esqOk">Valider l'esquisse</button><button class="btn" id="esqNo">Annuler</button></div></div>`);
  if($('#esqS'))$('#esqS').oninput=e=>{st.A=parseFloat(e.target.value.replace(',','.'))||0;draw()};
  $('#esqR').oninput=e=>{st.r=+e.target.value;draw()};$('#esqA').oninput=e=>{st.ang=+e.target.value;draw()};
  $('#esqNo').onclick=()=>{close();window.openDossier(D.numero)};
  $('#esqOk').onclick=()=>{if(!(st.A>0)){T.toast('Indiquez la superficie');return}if(!st.c){T.toast('Touchez d\'abord la carte pour placer le terrain');return}save(D,dos)};
  clickH=e=>setCenter(e.latlng);map.on('click',clickH);
  if(st.c){const [lng,lat]=proj4(st.z,'EPSG:4326',[st.c.x,st.c.y]);map.setView([lat,lng],Math.max(map.getZoom(),16));draw();$('#esqMsg').textContent='Ajustez la forme et l\'orientation, ou touchez la carte pour déplacer.'}
  T.track&&T.track('bornes')}

function save(D,dos){const geom=geomFrom(),bo=D.bo||{},num=D.numero;
  const props={_esquisse:1,_esq:{A:st.A,r:st.r,ang:st.ang,c:st.c,z:st.z},propriete_dite:bo.propriete||'',proprietaire:bo.requerant||'',statut:D.type==='TF'?'Titré':'En réquisition'};
  if(D.type==='TF')props.num_tf=num;else props.num_requisition=num;
  let f=S().features.find(x=>x.id===D.featureId&&x.props._esquisse);
  if(f){f.geom=geom;Object.assign(f.props,props)}else{f={id:T.uid(),model:'parcelle',geom,props,date:new Date().toISOString()};S().features.push(f)}
  T.evaluate(f);T.save();D.featureId=f.id;dos.persist();close();T.drawFeatures();
  window.openDossier(num);T.toast('Esquisse enregistrée : elle sera marquée « non bornée, sans valeur » dans le PDF.',5000)}

window.TBO_esquisse=start;
}
