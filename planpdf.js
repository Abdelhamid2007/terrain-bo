'use strict';
/* Plan cadastral à l'échelle exacte : PDF vectoriel (A4 à A0, rouleau de traceur ou format libre),
   échelle au choix, quadrillage Lambert, flèche du nord, barre d'échelle, cartouche et contrôle d'impression. */
{
const T=window.TBO,$=s=>document.querySelector(s),esc=T.esc,S=()=>T.S;
const FORMATS={A4:[210,297],A3:[297,420],A2:[420,594],A1:[594,841],A0:[841,1189],Letter:[215.9,279.4],Legal:[215.9,355.6]};
const ECHELLES=[100,200,250,500,1000,1250,2000,2500,5000,10000,20000,25000,50000];
const PAS=[1,2,5,10,20,25,50,100,200,250,500,1000,2000,5000];
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem('terrain-bo:'+k);localStorage.setItem('terrain-bo:'+k,v)}catch(e){}};
const hasAr=s=>/[؀-ۿ]/.test(s||'');
const loadJs=src=>new Promise((ok,ko)=>{if(window.jspdf)return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>ko(new Error('Module PDF introuvable : vérifiez Internet une première fois.'));document.head.appendChild(s)});

/* Dimensions de la feuille (mm) */
function feuille(o){let w,h;
  if(o.format==='rouleau'){w=o.rouleau||914;h=o.longueur||1200}
  else if(o.format==='libre'){w=o.largeur||1000;h=o.hauteur||1000}
  else [w,h]=FORMATS[o.format]||FORMATS.A4;
  if(o.format!=='rouleau'&&o.format!=='libre'){const pay=o.orientation==='paysage';if(pay!==(w>h))[w,h]=[h,w]}
  return [w,h]}
/* Zone de dessin : feuille moins marges et cartouche en bas */
function zone(w,h){const m=Math.max(8,Math.min(15,w*.015)),cart=Math.min(Math.max(46,h*.13),90);return {m,cart,x:m,y:m,w:w-2*m,h:h-2*m-cart}}
function etendue(V){const xs=V.map(v=>v[0]),ys=V.map(v=>v[1]);return {x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)}}
/* Plus grande échelle (dessin le plus grand) qui tient dans la zone, avec 12 % de marge pour les étiquettes */
function echelleAuto(V,Z){const e=etendue(V),dx=Math.max(e.x1-e.x0,1),dy=Math.max(e.y1-e.y0,1);
  return ECHELLES.find(s=>dx*1000/s<=Z.w*.88&&dy*1000/s<=Z.h*.88)||null}
function tient(V,Z,s){const e=etendue(V);return (e.x1-e.x0)*1000/s<=Z.w*.95&&(e.y1-e.y0)*1000/s<=Z.h*.95}
/* Si l'orientation est « auto », garder celle qui donne le plus grand dessin */
function choisir(o,V){const essai=or=>{const [w,h]=feuille({...o,orientation:or}),Z=zone(w,h);return {or,w,h,Z,s:o.echelle==='auto'?echelleAuto(V,Z):+o.echelle}};
  if(o.orientation!=='auto'||o.format==='rouleau'||o.format==='libre')return essai(o.orientation==='auto'?'portrait':o.orientation);
  const a=essai('portrait'),b=essai('paysage');if(o.echelle!=='auto')return tient(V,b.Z,b.s)&&!tient(V,a.Z,a.s)?b:a;
  if(!a.s)return b;if(!b.s)return a;return b.s<a.s?b:a}

/* Texte arabe : rendu en image (les polices de base du PDF ne savent pas écrire l'arabe) */
function texteImage(txt,pt,bold){const px=pt*4,c=document.createElement('canvas'),g=c.getContext('2d'),font=`${bold?'700 ':''}${px}px "Noto Naskh Arabic","Amiri","Arial",sans-serif`;
  g.font=font;const w=Math.ceil(g.measureText(txt).width)+8;c.width=w;c.height=Math.ceil(px*1.5);g.font=font;g.direction='rtl';g.textAlign='right';g.textBaseline='middle';g.fillStyle='#000';g.fillText(txt,w-4,c.height/2);
  return {url:c.toDataURL('image/png'),wmm:w/px*pt*.3528,hmm:c.height/px*pt*.3528}}
function ecrire(pdf,txt,x,y,pt,{bold=false,align='left',maxw=0}={}){txt=String(txt||'');if(!txt)return 0;
  if(hasAr(txt)){const im=texteImage(txt,pt,bold);let w=im.wmm,h=im.hmm;if(maxw&&w>maxw){h=h*maxw/w;w=maxw}const x0=align==='right'?x-w:align==='center'?x-w/2:x;pdf.addImage(im.url,'PNG',x0,y-h*.62,w,h);return w}
  pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(pt);let t=txt;if(maxw)while(t.length>3&&pdf.getTextWidth(t)>maxw)t=t.slice(0,-2);if(t!==txt)t=t.slice(0,-1)+'…';
  pdf.text(t,x,y,{align});return pdf.getTextWidth(t)}

async function creerPlan(D,f,o){await loadJs('lib/jspdf.umd.min.js');const pp=T.planParts(f),V=pp.V,n=V.length,esq=!!f.props._esquisse,B=esq?'S':'B',bo=D.bo||{},ad=D.admin||{};
  const c=choisir(o,V);if(!c.s)throw new Error('Le terrain ne tient pas sur ce format, même au 1/50 000. Choisissez un format plus grand.');
  if(!tient(V,c.Z,c.s))throw new Error(`À 1/${c.s} le terrain dépasse la feuille. Choisissez une échelle plus petite (ex. 1/${ECHELLES.find(s=>s>c.s&&tient(V,c.Z,s))||'?'}) ou un format plus grand.`);
  const {w,h,Z,s}=c,k=1000/s,e=etendue(V),cx=(e.x0+e.x1)/2,cy=(e.y0+e.y1)/2,X=x=>Z.x+Z.w/2+(x-cx)*k,Y=y=>Z.y+Z.h/2-(y-cy)*k;
  const pdf=new window.jspdf.jsPDF({unit:'mm',format:[w,h],orientation:w>h?'landscape':'portrait',compress:true});
  const big=Math.min(w,h)/210,fs=x=>Math.max(x,x*Math.sqrt(big)); // tailles de texte qui grandissent un peu avec la feuille
  /* Cadre */
  pdf.setDrawColor(0);pdf.setLineWidth(.5);pdf.rect(Z.m,Z.m,w-2*Z.m,h-2*Z.m);pdf.setLineWidth(.3);pdf.line(Z.m,Z.y+Z.h,w-Z.m,Z.y+Z.h);
  /* Quadrillage Lambert */
  const pas=PAS.find(p=>p*k>=Math.max(25,Math.min(Z.w,Z.h)/6))||5000,xa=cx-Z.w/2/k,xb=cx+Z.w/2/k,ya=cy-Z.h/2/k,yb=cy+Z.h/2/k;
  pdf.setDrawColor(190);pdf.setLineWidth(.1);pdf.setTextColor(110);
  for(let gx=Math.ceil(xa/pas)*pas;gx<=xb;gx+=pas){const px=X(gx);pdf.line(px,Z.y,px,Z.y+Z.h);ecrire(pdf,String(gx),px+.8,Z.y+fs(2.6),fs(6))}
  for(let gy=Math.ceil(ya/pas)*pas;gy<=yb;gy+=pas){const py=Y(gy);pdf.line(Z.x,py,Z.x+Z.w,py);if(py<Z.y+Z.h-fs(12)){pdf.setFontSize(fs(6));pdf.text(String(gy),Z.x+.8,py-.8)}}
  /* Parcelle */
  pdf.setTextColor(0);pdf.setDrawColor(esq?200:0,esq?90:0,0);pdf.setLineWidth(esq?.35:.5);if(esq)pdf.setLineDashPattern([3,1.5],0);
  pdf.setFillColor(esq?253:247,esq?236:238,esq?220:236);
  pdf.lines(V.slice(1).concat([V[0]]).map((v,i)=>[(v[0]-V[i][0])*k,-(v[1]-V[i][1])*k]),X(V[0][0]),Y(V[0][1]),[1,1],'FD',true);pdf.setLineDashPattern([],0);
  /* Côtes le long des côtés */
  pdf.setFontSize(fs(7));pdf.setTextColor(40);
  pp.sides.forEach((sd,i)=>{const a=V[i],b=V[(i+1)%n],mx=(X(a[0])+X(b[0]))/2,my=(Y(a[1])+Y(b[1]))/2;let ang=Math.atan2(-(Y(b[1])-Y(a[1])),X(b[0])-X(a[0]))*180/Math.PI;if(ang>90)ang-=180;if(ang<-90)ang+=180;
    const nx=-(Y(b[1])-Y(a[1])),ny=X(b[0])-X(a[0]),L=Math.hypot(nx,ny)||1,cxp=X(cx),cyp=Y(cy),sg=((mx-cxp)*nx+(my-cyp)*ny)>0?1:-1;
    pdf.text(sd.d.toFixed(2)+' m',mx+sg*nx/L*2.2,my+sg*ny/L*2.2,{angle:ang,align:'center'})});
  /* Bornes */
  pdf.setTextColor(0);V.forEach((v,i)=>{const px=X(v[0]),py=Y(v[1]);pdf.setFillColor(esq?220:190,esq?120:20,esq?40:30);pdf.setDrawColor(0);pdf.setLineWidth(.2);pdf.circle(px,py,Math.max(.9,.8*Math.sqrt(big)),'FD');
    const dx=px-X(cx),dy=py-Y(cy),L=Math.hypot(dx,dy)||1;pdf.setFont('helvetica','bold');pdf.setFontSize(fs(8));pdf.text(B+(i+1),px+dx/L*3.2,py+dy/L*3.2+1,{align:'center'})});
  /* Mention au centre */
  pdf.setFont('helvetica','bold');pdf.setFontSize(fs(9));pdf.text((D.type==='TF'?'TF ':'Req. ')+D.numero,X(cx),Y(cy)-1,{align:'center'});
  pdf.setFont('helvetica','normal');pdf.setFontSize(fs(7.5));pdf.text(T.haACa(pp.area),X(cx),Y(cy)+fs(3.2),{align:'center'});
  if(esq){pdf.setTextColor(200,60,60);pdf.setFont('helvetica','bold');pdf.setFontSize(fs(22));pdf.text('ESQUISSE - SANS VALEUR',w/2,Z.y+Z.h/2,{angle:22,align:'center'});pdf.setTextColor(0)}
  /* Flèche du nord (nord du quadrillage Lambert) */
  const nx0=Z.x+Z.w-fs(10),ny0=Z.y+fs(14),ah=fs(9);pdf.setFillColor(0);pdf.setDrawColor(0);pdf.setLineWidth(.3);
  pdf.triangle(nx0,ny0-ah,nx0-ah*.3,ny0,nx0,ny0-ah*.3,'F');pdf.triangle(nx0,ny0-ah,nx0+ah*.3,ny0,nx0,ny0-ah*.3,'S');
  pdf.setFont('helvetica','bold');pdf.setFontSize(fs(10));pdf.text('N',nx0,ny0-ah-1.5,{align:'center'});pdf.setFont('helvetica','normal');pdf.setFontSize(fs(5.5));pdf.text('Nord Lambert',nx0,ny0+fs(3),{align:'center'});
  /* Barre d'échelle */
  const cible=Math.min(Z.w*.25,120)/k,lg=[1,2,5,10,20,25,50,100,200,250,500,1000,2000,5000].filter(v=>v<=cible).pop()||1,bl=lg*k,bx=Z.x+fs(6),by=Z.y+Z.h-fs(7);
  for(let i=0;i<4;i++){pdf.setFillColor(i%2?255:0);pdf.rect(bx+i*bl/4,by,bl/4,1.6,'FD')}
  pdf.setFontSize(fs(7));pdf.text('0',bx,by-1,{align:'center'});pdf.text(lg+' m',bx+bl,by-1,{align:'center'});pdf.setFont('helvetica','bold');pdf.text('Échelle 1/'+s,bx+bl+fs(6),by+1.4);
  /* Cartouche */
  const cy0=Z.y+Z.h,cyh=Z.cart,cw=w-2*Z.m,col1=cw*.42,col2=cw*.33,pad=3,lh=Math.min(fs(4.6),cyh/10);
  pdf.setLineWidth(.3);pdf.line(Z.m+col1,cy0,Z.m+col1,cy0+cyh);pdf.line(Z.m+col1+col2,cy0,Z.m+col1+col2,cy0+cyh);
  let ty=cy0+pad+lh;const L1=(lab,val,bold)=>{pdf.setFont('helvetica','bold');pdf.setFontSize(fs(7));pdf.text(lab,Z.m+pad,ty);const lw=pdf.getTextWidth(lab)+1.5;ecrire(pdf,val,Z.m+pad+lw,ty,fs(7.5),{bold,maxw:col1-2*pad-lw});ty+=lh};
  pdf.setFont('helvetica','bold');pdf.setFontSize(fs(11));pdf.text(esq?'ESQUISSE DE LOCALISATION (NON BORNÉE)':'PLAN PARCELLAIRE',Z.m+pad,ty);ty+=lh*1.15;
  L1(D.type==='TF'?'Titre foncier :':'Réquisition :',D.numero,true);
  if(bo.propriete)L1('Propriété dite :',bo.propriete);if(bo.requerant)L1(D.type==='TF'?'Propriétaire :':'Requérant :',bo.requerant);
  const lieu=[ad.commune,ad.province].filter(Boolean).join(', ')||bo.situation||'';if(lieu)L1('Situation :',lieu);
  L1('Superficie '+(esq?'placée :':'levée :'),T.haACa(pp.area)+(bo.superficie_m2?'  (BO : '+T.haACa(bo.superficie_m2)+')':''));
  L1('Échelle :','1/'+s+'   ·   '+T.lambName(pp.z)+' ('+pp.z+')');
  L1('Établi le :',new Date().toLocaleDateString('fr-FR'));
  /* Coordonnées des bornes (en colonnes) */
  const tx=Z.m+col1+pad,tw=col2-2*pad,rh=Math.min(fs(3.6),(cyh-2*pad-lh)/Math.min(n+1,12));let rows=Math.max(1,Math.floor((cyh-2*pad-lh)/rh)-1),cols=Math.ceil(n/rows),colw=tw/Math.max(cols,1);
  pdf.setFont('helvetica','bold');pdf.setFontSize(fs(7));pdf.text(esq?'Sommets estimés (non bornés)':'Coordonnées des bornes (m)',tx,cy0+pad+lh*.8);
  const annexe=colw<fs(34);
  if(!annexe){pdf.setFontSize(Math.min(fs(6.5),colw/6));V.forEach((v,i)=>{const cc=Math.floor(i/rows),rr=i%rows,x=tx+cc*colw,y=cy0+pad+lh*.8+rh*(rr+1.2);pdf.setFont('helvetica','bold');pdf.text(B+(i+1),x,y);pdf.setFont('helvetica','normal');pdf.text(v[0].toFixed(2)+'  '+v[1].toFixed(2),x+colw*.18,y)})}
  else{pdf.setFont('helvetica','normal');pdf.setFontSize(fs(6.5));pdf.text(n+' bornes : voir le tableau en page 2.',tx,cy0+pad+lh*1.9)}
  /* Mentions et contrôle d'impression */
  const mx=Z.m+col1+col2+pad,mw=cw-col1-col2-2*pad;let my=cy0+pad+lh*.8;
  ecrire(pdf,'Document indicatif - sans valeur officielle',mx,my,fs(7),{bold:true,maxw:mw});my+=lh;
  pdf.setFont('helvetica','normal');pdf.setFontSize(fs(5.8));
  for(const l of pdf.splitTextToSize((esq?'Position, forme et orientation estimées à partir de la superficie déclarée au BO : ce n\'est pas un bornage. ':'')+'Plan établi à partir des coordonnées saisies et des avis du Bulletin Officiel. Il ne remplace pas le plan foncier ni le plan topographique d\'un ingénieur géomètre-topographe, ni les documents de l\'ANCFCC.',mw)){pdf.text(l,mx,my);my+=fs(2.5)}
  my+=1;pdf.setFont('helvetica','italic');pdf.text(pdf.splitTextToSize(T.LEGAL.credit.fr,mw),mx,my);my+=fs(5.2);
  const ctl=mw>=105?100:mw>=55?50:20;pdf.setLineWidth(.4);pdf.line(mx,my,mx+ctl,my);pdf.line(mx,my-1.2,mx,my+1.2);pdf.line(mx+ctl,my-1.2,mx+ctl,my+1.2);
  pdf.setFont('helvetica','normal');pdf.setFontSize(fs(5.8));pdf.text(pdf.splitTextToSize(`Contrôle : ce trait doit mesurer ${ctl/10} cm une fois imprimé (taille réelle, 100 %).`,mw),mx,my+fs(3));
  /* Annexe : tableau des coordonnées */
  if(annexe){pdf.addPage([210,297],'portrait');pdf.setFont('helvetica','bold');pdf.setFontSize(12);pdf.text('Coordonnées des '+(esq?'sommets estimés':'bornes')+' - '+(D.type==='TF'?'TF ':'Req. ')+D.numero+' - '+T.lambName(pp.z),15,18);
    pdf.setFontSize(9);let y=28;pdf.text(B,15,y);pdf.text('E (m)',60,y,{align:'right'});pdf.text('N (m)',100,y,{align:'right'});pdf.text('Côté',125,y);pdf.text('Longueur',185,y,{align:'right'});pdf.setFont('helvetica','normal');
    V.forEach((v,i)=>{y+=5.5;if(y>285){pdf.addPage([210,297],'portrait');y=18}pdf.text(B+(i+1),15,y);pdf.text(v[0].toFixed(2),60,y,{align:'right'});pdf.text(v[1].toFixed(2),100,y,{align:'right'});const sd=pp.sides[i];pdf.text(B+sd.a+' - '+B+sd.b,125,y);pdf.text(sd.d.toFixed(2)+' m',185,y,{align:'right'})})}
  return {blob:pdf.output('blob'),w,h,s,orientation:c.or}}

/* ---------- Fenêtre de choix ---------- */
function ouvrir(D,f){const pp=T.planParts(f),e=etendue(pp.V),dx=e.x1-e.x0,dy=e.y1-e.y0;
  const o={format:LS('planFmt')||'A3',orientation:LS('planOr')||'auto',echelle:LS('planEch')||'auto',rouleau:+(LS('planRouleau')||914),longueur:+(LS('planLong')||1200),largeur:+(LS('planL')||1000),hauteur:+(LS('planH')||1000)};
  let box=$('#ppBox');if(box)box.remove();box=document.createElement('div');box.id='ppBox';box.className='modal open';
  box.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="ppT"><h2 id="ppT">Plan à l’échelle (PDF)</h2>
   <p class="mut">Terrain de ${dx.toFixed(0)} × ${dy.toFixed(0)} m. Le plan est dessiné à l’échelle exacte : imprimez-le en « taille réelle » (100 %), sans « ajuster à la page ».</p>
   <label for="ppF">Format de la feuille</label><select id="ppF">${[['A4','A4 (21 × 29,7 cm)'],['A3','A3 (29,7 × 42 cm)'],['A2','A2 (42 × 59,4 cm)'],['A1','A1 (59,4 × 84,1 cm)'],['A0','A0 (84,1 × 118,9 cm)'],['Letter','Letter (US)'],['Legal','Legal (US)'],['rouleau','Rouleau de traceur'],['libre','Format libre']].map(([v,l])=>`<option value="${v}" ${o.format===v?'selected':''}>${l}</option>`).join('')}</select>
   <div id="ppRoul" class="row" style="margin-top:6px"><label style="margin:0">Largeur du rouleau</label><select id="ppRW" style="width:auto">${[[610,'610 mm (24")'],[914,'914 mm (36")'],[1067,'1067 mm (42")'],[1118,'1118 mm (44")'],[1524,'1524 mm (60")']].map(([v,l])=>`<option value="${v}" ${o.rouleau===v?'selected':''}>${l}</option>`).join('')}</select><label style="margin:0">Longueur (mm)</label><input id="ppRL" type="number" min="300" max="5000" value="${o.longueur}" style="width:100px"></div>
   <div id="ppLib" class="row" style="margin-top:6px"><label style="margin:0">Largeur (mm)</label><input id="ppLW" type="number" min="100" max="5000" value="${o.largeur}" style="width:100px"><label style="margin:0">Hauteur (mm)</label><input id="ppLH" type="number" min="100" max="5000" value="${o.hauteur}" style="width:100px"></div>
   <div class="row" style="margin-top:8px"><div style="flex:1 1 140px"><label for="ppO">Orientation</label><select id="ppO"><option value="auto">Automatique</option><option value="portrait" ${o.orientation==='portrait'?'selected':''}>Portrait</option><option value="paysage" ${o.orientation==='paysage'?'selected':''}>Paysage</option></select></div>
   <div style="flex:1 1 140px"><label for="ppE">Échelle</label><select id="ppE"><option value="auto">La plus grande possible</option>${ECHELLES.map(v=>`<option value="${v}" ${String(o.echelle)===String(v)?'selected':''}>1/${v}</option>`).join('')}</select></div></div>
   <p id="ppInfo" class="lkmsg" style="color:var(--ink);font-weight:400;margin-top:10px"></p>
   <div class="row" style="margin-top:10px"><button class="btn pri" id="ppGo">Enregistrer le plan</button><button class="btn" id="ppSh">Partager</button><button class="btn" id="ppX" style="margin-inline-start:auto">Fermer</button></div></div>`;
  document.body.appendChild(box);
  const lire=()=>{o.format=$('#ppF').value;o.orientation=$('#ppO').value;o.echelle=$('#ppE').value;o.rouleau=+$('#ppRW').value;o.longueur=Math.min(5000,Math.max(300,+$('#ppRL').value||1200));o.largeur=Math.min(5000,Math.max(100,+$('#ppLW').value||1000));o.hauteur=Math.min(5000,Math.max(100,+$('#ppLH').value||1000));
    LS('planFmt',o.format);LS('planOr',o.orientation);LS('planEch',o.echelle);LS('planRouleau',String(o.rouleau));LS('planLong',String(o.longueur));LS('planL',String(o.largeur));LS('planH',String(o.hauteur));
    $('#ppRoul').hidden=o.format!=='rouleau';$('#ppLib').hidden=o.format!=='libre';$('#ppO').disabled=o.format==='rouleau'||o.format==='libre';
    const c=choisir(o,pp.V),info=$('#ppInfo');
    if(!c.s){info.textContent='Le terrain ne tient pas sur ce format : choisissez une feuille plus grande.';info.style.color='var(--bad)';return null}
    const ok=tient(pp.V,c.Z,c.s);info.style.color=ok?'var(--ink)':'var(--bad)';
    info.textContent=ok?`Feuille ${Math.round(c.w)} × ${Math.round(c.h)} mm, échelle 1/${c.s} : le terrain mesure ${(dx*1000/c.s/10).toFixed(1)} × ${(dy*1000/c.s/10).toFixed(1)} cm sur le papier.`
      :`À 1/${c.s} le terrain (${(dx*1000/c.s/10).toFixed(0)} × ${(dy*1000/c.s/10).toFixed(0)} cm) dépasse la feuille : prenez une échelle plus petite ou un format plus grand.`;return ok?c:null};
  ['#ppF','#ppO','#ppE','#ppRW','#ppRL','#ppLW','#ppLH'].forEach(s=>$(s).onchange=lire);lire();
  const go=async share=>{if(!lire())return;const b=share?$('#ppSh'):$('#ppGo'),t=b.textContent;b.disabled=true;b.textContent='Création…';
    try{const r=await creerPlan(D,f,o),fmt=o.format==='rouleau'?'rouleau'+o.rouleau:o.format==='libre'?Math.round(r.w)+'x'+Math.round(r.h):o.format;
      await window.TBO_saveFile(`Plan-${(D.type==='TF'?'TF-':'Req-')+D.numero.replace(/\//g,'-')}-${fmt}-1-${r.s}.pdf`,r.blob,{share,title:'Plan '+D.numero});T.track&&T.track('pdf')}
    catch(e){T.toast(e.message,7000)}finally{b.disabled=false;b.textContent=t}};
  $('#ppGo').onclick=()=>go(false);$('#ppSh').onclick=()=>go(true);$('#ppX').onclick=()=>box.remove();
  box.addEventListener('click',e=>{if(e.target===box)box.remove()})}
window.TBO_planEchelle={ouvrir,creerPlan,choisir,feuille};
}
