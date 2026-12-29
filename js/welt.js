// Aufbau der sichtbaren Welt in 100-m-Abschnitten entlang der Strecke
import * as THREE from 'three';
import {U,roadMaterial,groundMaterial,treeMaterial,treeDepth,grasMaterial,weltMaterial,noiseTexture,withFog,LEICHT} from './stoffe.js';
import {strasseLeicht,bodenLeicht} from './leicht.js';
import {partMaterial} from './autos.js';
import {clamp,lerp,smooth,noise2,fbm,rng,canvas} from './util.js';
import {DS,LANE,MED,EDGE_R,EDGE_L,HK,geo,hugel} from './strecke.js';

const CH=100;
const rechts=(R,s)=>R.sM&&s<R.sM?lerp(EDGE_R-1.6,EDGE_R,smooth(R.sM-90,R.sM,s)):EDGE_R;
/* ---------- Geometrie-Sammler ---------- */
class Bau{constructor(o){this.o=o;this.p=[];this.n=[];this.c=[];this.q=[]}
  v(P,N,C,r,m){this.p.push(P[0]-this.o.x,P[1]-this.o.y,P[2]-this.o.z);this.n.push(...N);this.c.push(...C);this.q.push(r,m)}
  tri(a,b,c,N,C,r,m){this.v(a,N,C,r,m);this.v(b,N,C,r,m);this.v(c,N,C,r,m)}
  quad(a,b,c,d,N,C,r=.8,m=0){this.tri(a,b,c,N,C,r,m);this.tri(b,d,c,N,C,r,m)}
  // Profil [[d,y],…] entlang der Straße ziehen; außen liegt links der Laufrichtung
  zug(R,sa,sb,prof,C,r=.8,m=0,step=DS,fy=null){if(sb-sa<.5)return;const n=Math.max(1,Math.ceil((sb-sa)/step));let A=null;const o={};
    for(let i=0;i<=n;i++){const s=lerp(sa,sb,i/n);R.at(s,o);const cx=Math.cos(o.h),sx=Math.sin(o.h),yy=fy?fy(s):0;const row=prof.map(([d,y])=>[o.x+cx*d,o.y+y+yy,o.z+sx*d]);
      if(A)for(let j=0;j<prof.length-1;j++){const dx=prof[j+1][0]-prof[j][0],dy=prof[j+1][1]-prof[j][1],l=Math.hypot(dx,dy)||1,nd=-dy/l,ny=dx/l;const N=[cx*nd,ny,sx*nd];this.quad(A[j],A[j+1],row[j],row[j+1],N,Array.isArray(C[0])?C[j]:C,r,m)}
      A=row}}
  // Quader quer/längs zur Straße
  box(R,s,d,y,w,h,l,C,r=.7,m=0,yaw=0){const o=R.pos(s,d,y);this.kiste(o.x,o.y,o.z,o.h+yaw,w,h,l,C,r,m)}
  kiste(x,y,z,h,w,hh,l,C,r=.7,m=0){const c=Math.cos(h),s=Math.sin(h);const P=(a,b,e)=>[x+c*a*w/2+s*e*l/2,y+b*hh,z+s*a*w/2-c*e*l/2];const R=[c,0,s],F=[s,0,-c],neg=v=>v.map(q=>-q);
    this.quad(P(-1,1,-1),P(1,1,-1),P(-1,1,1),P(1,1,1),[0,1,0],C,r,m);this.quad(P(1,0,-1),P(1,0,1),P(1,1,-1),P(1,1,1),R,C,r,m);this.quad(P(-1,0,1),P(-1,0,-1),P(-1,1,1),P(-1,1,-1),neg(R),C,r,m);
    this.quad(P(-1,0,-1),P(1,0,-1),P(-1,1,-1),P(1,1,-1),neg(F),C,r,m);this.quad(P(1,0,1),P(-1,0,1),P(1,1,1),P(-1,1,1),F,C,r,m);this.quad(P(-1,0,1),P(1,0,1),P(-1,0,-1),P(1,0,-1),[0,-1,0],C,r,m)}
  mesh(mat){if(!this.p.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('aRM',new THREE.Float32BufferAttribute(this.q,2));const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=true;return m}}
const STAHL=[.40,.42,.43],BETON=[.42,.41,.385],WEISS=[.75,.75,.73],SCHW=[.02,.02,.02],ROT=[.6,.03,.03];
const seg=(a,b,x,y)=>[Math.max(a,x),Math.min(b,y)];
const minus=(ranges,x,y)=>ranges.flatMap(([a,b])=>y<=a||x>=b?[[a,b]]:[[a,x],[y,b]].filter(([p,q])=>q-p>.5));

/* ---------- Schilder ---------- */
const FONT='"Barlow Semi Condensed","DIN Alternate","Arial Narrow",sans-serif',BLAU='#0a4c9c';
export function schild(w,h,draw,px=110){const[c,x]=canvas(Math.round(w*px),Math.round(h*px));x.scale(px,px);draw(x,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const T=(x,t,X,Y,s,al='left',col='#fff',w=600,max)=>{x.save();x.translate(X,Y);x.scale(s/100,s/100);x.font=`${w} 100px ${FONT}`;x.textAlign=al;x.textBaseline='middle';x.fillStyle=col;if(max){const mw=x.measureText(t).width*s/100;if(mw>max)x.scale(max/mw,1)}x.fillText(t,0,0);x.restore()};
const RR=(x,a,b,w,h,r)=>{x.beginPath();x.roundRect(a,b,w,h,r);};
export const tafel=(x,w,h,col=BLAU)=>{x.fillStyle='#fff';RR(x,0,0,w,h,.16);x.fill();x.fillStyle=col;RR(x,.055,.055,w-.11,h-.11,.12);x.fill()};
export function nummer(x,t,X,Y,h){ // Autobahnnummer im Sechseck
  const n=t.replace('A ','');const w=h*(n.length>2?1.55:n.length>1?1.25:1.05);x.beginPath();const k=h*.24;for(const[i,p]of[[X+k,Y],[X+w-k,Y],[X+w,Y+h/2],[X+w-k,Y+h],[X+k,Y+h],[X,Y+h/2]].entries())x[i?'lineTo':'moveTo'](...p);x.closePath();x.fillStyle=BLAU;x.fill();x.lineWidth=h*.075;x.lineJoin='round';x.strokeStyle='#fff';x.stroke();T(x,n,X+w/2,Y+h*.53,h*.72,'center','#fff',700);return w}
const pfeil=(x,X,Y,s,a)=>{x.save();x.translate(X,Y);x.rotate(a);x.scale(s,s);x.fillStyle='#fff';x.beginPath();x.moveTo(-.09,.5);x.lineTo(-.09,-.12);x.lineTo(-.30,.08);x.lineTo(-.30,-.14);x.lineTo(0,-.5);x.lineTo(.30,-.14);x.lineTo(.30,.08);x.lineTo(.09,-.12);x.lineTo(.09,.5);x.fill();x.restore()};

export class Welt{
  constructor(scene,q){this.scene=scene;this.q=q;U.uNoise.value=noiseTexture();
    this.matR=LEICHT.an?strasseLeicht():roadMaterial();this.matG=LEICHT.an?bodenLeicht():groundMaterial();this.matP=withFog(partMaterial());this.matW=withFog(weltMaterial(partMaterial()));this.matT=treeMaterial();this.matTD=treeDepth();this.matH=grasMaterial();
    this.matL=new THREE.MeshBasicMaterial({vertexColors:true,fog:false});withFog(this.matL);
    this.tree=new THREE.PlaneGeometry(1,1);this.tree.translate(0,.5,0);
    this.chunks=new Map();this.queue=[];this.signMats=new Set();this.rotors=[];this.time=0;
    this.tan=new THREE.MeshStandardMaterial({color:'#9aa0a4',roughness:.6,metalness:.6});withFog(this.tan)}
  reset(){for(const c of this.chunks.values())this.weg(c);this.chunks.clear();this.queue=[];this.rotors=[]}
  weg(c){this.scene.remove(c.g);c.g.traverse(o=>{if(o.geometry&&!o.userData.shared)o.geometry.dispose();if(o.userData.tex){o.userData.tex.dispose();o.material.dispose();this.signMats.delete(o.material)}});this.rotors=this.rotors.filter(r=>r.c!==c)}
  /* Auswahl der nötigen Abschnitte */
  update(reise,R,s,cam,budget=2){const want=new Map();const add=(R,a,b,pr)=>{for(let i=Math.max(0,Math.floor(a/CH));i<=Math.floor(b/CH);i++){if(i*CH>=R.len)break;const k=R.id+':'+i;if(!want.has(k))want.set(k,[R,i,pr+Math.abs(i*CH-s)])}};
    add(R,s-260,s+this.q.far,0);
    for(const K of R.kz)if(K.sK-s<this.q.far+150&&K.sK-s>-700){add(K.X,0,K.X.len-1,300+Math.max(0,K.sK-s));for(const e of K.exits)if(e.road!==R)add(e.road,0,Math.min(e.road.len-1,e.road.sTer+100),200+Math.max(0,K.sK-s))}
    if(R.parent&&s<R.sFree+300){const K=R.parent.kz.find(k=>k.exits.some(e=>e.road===R));if(K)add(K.X,0,K.X.len-1,500)}
    // Wuchs die Straße nach dem Bau weiter, ist der letzte Abschnitt nur halb da: neu bauen
    for(const[k,[RR,i]]of want){const c=this.chunks.get(k);if(c&&c.sb<Math.min(i*CH+CH,RR.len)-.01){this.weg(c);this.chunks.delete(k)}}
    const miss=[...want].filter(([k])=>!this.chunks.has(k)).sort((a,b)=>a[1][2]-b[1][2]);
    for(const[k,[RR,i]]of miss.slice(0,budget)){const c=this.bau(reise,RR,i);c.R=RR;c.i=i;this.chunks.set(k,c);this.scene.add(c.g)}
    for(const[k,c]of this.chunks)if(!want.has(k)){const d=Math.hypot(c.m.x-cam.x,c.m.z-cam.z);if(d>950||(c.R===R&&c.i*CH<s-420)){this.weg(c);this.chunks.delete(k)}}
    for(const c of this.chunks.values())if(c.gr)c.gr.visible=Math.hypot(c.m.x-cam.x,c.m.z-cam.z)<185;
    return miss.length}
  /* Ein Abschnitt */
  bau(J,R,i){const sa=i*CH,sb=Math.min(sa+CH,R.len);const o=R.at(sa,{}),g=new THREE.Group();g.position.set(o.x,o.y,o.z);const m=R.at((sa+sb)/2,{});
    const c={g,m,sb};const P=new Bau(o),L=new Bau(o);const r=rng(R.id*7919+i*131+17);
    const ramp=R.sM>0&&!R.quer,full=[Math.max(sa,ramp?R.sM:0),sb],rp=[sa,Math.min(sb,ramp?R.sM:0)],ter=[Math.max(sa,R.quer?1e9:ramp?R.sTer:0),sb];
    this.fahrbahn(g,o,R,rp,full);
    if(full[1]-full[0]>.5)this.leitplanken(P,L,R,full,r);
    if(rp[1]-rp[0]>.5)this.rampenrand(P,R,rp);
    if((R.sM&&sa<R.sTer)||R.quer)this.damm(g,o,P,R,sa,Math.min(sb,R.quer?1e9:R.sTer+1),ramp);
    const leg=R.quer?null:J.legAt(R,sa+50);
    if(ter[1]-ter[0]>.5){this.land(g,o,J,R,ter,leg,c);this.baeume(g,o,J,R,ter,leg,r,c);this.halme(g,o,J,R,ter,leg,rng(R.id*131+i*17+5),c);this.beiwerk(P,L,J,R,ter,leg,r,g,c)}
    if(!R.quer){this.tunnel(P,L,R,[sa,sb]);this.schilder(g,o,P,J,R,sa,sb)}
    for(const[b,mat]of[[P,this.matW],[L,this.matL]]){const me=b.mesh(mat);if(me){if(b===L)me.castShadow=me.receiveShadow=false;g.add(me)}}
    g.updateMatrixWorld(true);g.traverse(o=>{o.matrixAutoUpdate=!!o.userData.dreh});return c}
  fahrbahn(g,o,R,rp,full){const pos=[],nor=[],rd=[],tu=[],idx=[];const base=Math.floor(full[0]/180)*180;const q={};
    const tun=s=>{let t=0;for(const T of R.tun)t=Math.max(t,smooth(T.a-1,T.a+14,s)*smooth(T.b+1,T.b-14,s));return t};
    const strip=(a,b,cols,lift)=>{if(b-a<.5)return;const n=Math.max(1,Math.ceil((b-a)/DS)),st=pos.length/3,m=cols(a).length;
      for(let i=0;i<=n;i++){const s=lerp(a,b,i/n);R.at(s,q);const cx=Math.cos(q.h),sx=Math.sin(q.h),l=R.quer?-5.625:R.left(s),t=tun(s);let ex=0;for(const e of R.ex)if(s>=e.s0&&s<=e.sG)ex=1;
        for(const d of cols(s)){pos.push(q.x+cx*d-o.x,q.y+lift-o.y,q.z+sx*d-o.z);nor.push(-Math.sin(q.h)*q.g,1,Math.cos(q.h)*q.g);rd.push(d,s-base,l,ex);tu.push(t)}}
      for(let i=0;i<n;i++)for(let j=0;j<m-1;j++){const a=st+i*m+j;idx.push(a,a+1,a+m,a+1,a+m+1,a+m)}};
    strip(rp[0],rp[1],s=>{const l=R.left(s)-.9;const e=rechts(R,s);return[l,lerp(l,e,.5),e]},.012);
    strip(full[0],full[1],()=>[EDGE_L,-20,-14,MED,-5.7,0,5.7,EDGE_R],0);
    if(!pos.length)return;const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));b.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));b.setAttribute('aRd',new THREE.Float32BufferAttribute(rd,4));b.setAttribute('aT',new THREE.Float32BufferAttribute(tu,1));b.setIndex(idx);
    const me=new THREE.Mesh(b,this.matR);me.receiveShadow=true;me.layers.set(1);g.add(me)}
  // Abstand, ab dem Rampe und Hauptbahn getrennte Ränder haben
  trenn(e){if(e.tr)return e.tr;const B=e.road,q={},p={};let t=20;for(;t<240;t+=5){e.par.at(e.sG+t,q);B.pos(t,B.left(t)-1,0,p);const d=(p.x-q.x)*Math.cos(q.h)+(p.z-q.z)*Math.sin(q.h);if(d>EDGE_R+1.4)break}return e.tr=t}
  planke(P,R,s0,s1,d,seite){const k=seite; // seite=+1: Schiene schaut nach links (rechter Rand)
    const f=[[d,.40],[d-.05*k,.44],[d-.06*k,.50],[d-.01*k,.565],[d-.06*k,.63],[d-.05*k,.69],[d,.73]];const back=[[d+.03*k,.73],[d+.03*k,.40]];
    P.zug(R,s0,s1,k>0?f:[...f].reverse(),STAHL,.33,.85);P.zug(R,s0,s1,k>0?back:[...back].reverse(),STAHL,.4,.8);
    for(let s=Math.ceil(s0/4)*4;s<s1;s+=4)P.box(R,s,d+.09*k,-.1,.07,.74,.12,STAHL,.45,.7)}
  leitplanken(P,L,R,[a,b],r){
    // Mitte: Betonschutzwand
    const w=[[MED-.40,0],[MED-.34,.10],[MED-.16,.34],[MED-.10,1.0],[MED+.10,1.0],[MED+.16,.34],[MED+.34,.10],[MED+.40,0]];
    let mid=[[a,b]];if(R.quer||R.sM);P.zug(R,a,b,w,[[.33,.325,.31],[.4,.39,.37],[.42,.41,.385],[.45,.44,.42],[.42,.41,.385],[.4,.39,.37],[.33,.325,.31]],.85,0);
    for(let s=Math.ceil(a/25)*25;s<b;s+=25)P.box(R,s,MED,.99,.05,.09,.07,[.9,.75,.1],.3,.2);
    // Außenplanken mit Lücken an Rampen und Querbahn
    let re=[[a,b]],li=[[a,b]];
    for(const e of R.ex)re=minus(re,e.sG-6,e.sG+this.trenn(e));
    if(R.quer){const K=R.K||{};re=minus(re,R.L-120,R.L+1);li=minus(li,-1,120)}
    for(const T of R.tun){re=minus(re,T.a-1,T.b+1);li=minus(li,T.a-1,T.b+1)}
    for(const[x,y]of re)this.planke(P,R,x,y,EDGE_R+.75,1);for(const[x,y]of li)this.planke(P,R,x,y,EDGE_L-.75,-1);
    // Leitpfosten
    for(let s=Math.ceil(a/50)*50;s<b;s+=50)for(const[d,rs]of[[EDGE_R+1.35,re],[EDGE_L-1.35,li]])if(rs.some(([x,y])=>s>=x&&s<=y)){P.box(R,s,d,-.1,.11,.86,.12,WEISS,.6);P.box(R,s,d,.76,.115,.2,.125,SCHW,.6);P.box(R,s,d,.96,.11,.06,.12,WEISS,.6);
      L.box(R,s-.065,d,.80,.05,.13,.01,[.5,.5,.5]);}}
  rampenrand(P,R,[a,b]){const e=R.expt;const t=e?this.trenn(e):120;
    for(let s=a;s<b;s+=10){const s2=Math.min(b,s+10);this.planke(P,R,s,s2,rechts(R,(s+s2)/2)+.75,1)}const x=Math.max(a,t),y=Math.min(b,R.sM-(e&&e.side==='r'?115:125));
    if(y-x>1){const n=Math.ceil((y-x)/10);for(let i=0;i<n;i++){const s=lerp(x,y,i/n),s2=lerp(x,y,(i+1)/n),d=R.left((s+s2)/2)-1.5;P.zug(R,s,s2,[[d,.73],[d+.05,.69],[d+.06,.63],[d+.01,.565],[d+.06,.5],[d+.05,.44],[d,.4]],STAHL,.33,.85)}}}
  damm(g,o,P,R,a,b,ramp){if(b-a<.5)return;const y0=R.y0,pos=[],nor=[],ag=[],idx=[];const q={};
    const n=Math.ceil((b-a)/DS);for(const side of[1,-1]){const st=pos.length/3;for(let i=0;i<=n;i++){const s=lerp(a,b,i/n);R.at(s,q);const isR=ramp&&s<R.sM,h=Math.max(0,q.y-y0),d=side>0?rechts(R,s):(isR?R.left(s)-.9:EDGE_L),d2=d+side*(2.0+h*2.0),cx=Math.cos(q.h),sx=Math.sin(q.h);
        for(const[dd,yy]of[[d,q.y-.02],[d+side*1.6,q.y-.10],[d2,y0-.22]]){pos.push(q.x+cx*dd-o.x,yy-o.y,q.z+sx*dd-o.z);nor.push(cx*side*.42,.9,sx*side*.42);ag.push(0,0)}}
      for(let i=0;i<n;i++){const s=lerp(a,b,(i+.5)/n);const u=R.u?R.u(s):1e9;if((R.quer||s>=R.sM-40)&&Math.abs(u-MED)<27)continue;if(ramp&&s<R.sM&&(h0(R,s)<.02||side<0&&R.expt&&s<this.trenn(R.expt)+4))continue;for(let j=0;j<2;j++){const k=st+i*3+j;side>0?idx.push(k,k+1,k+3,k+1,k+4,k+3):idx.push(k,k+3,k+1,k+1,k+3,k+4)}}}
    function h0(R,s){return R.at(s,q).y-y0}
    const me=new THREE.Mesh(gb(pos,nor,ag,idx),this.matG);me.receiveShadow=true;g.add(me);
    // Brücke über die Hauptbahn
    if(R.u){const at=u=>R.quer?u-R.u(0):R.sM+(R.expt.side==='r'?u-R.u(R.sM):R.u(R.sM)-u);const s1=at(MED-27),s2=at(MED+27),x=Math.max(a,Math.min(s1,s2)),y=Math.min(b,Math.max(s1,s2));
      if(y-x>.5&&(R.quer||x>=R.sM)){const D=[[EDGE_R+1,-1.25],[EDGE_R+1,.12]],E=[[EDGE_L-1,.12],[EDGE_L-1,-1.25]];P.zug(R,x,y,D.map(p=>[p[0],p[1]]).reverse().map((p,i)=>p),BETON,.85);P.zug(R,x,y,E.reverse(),BETON,.85);P.zug(R,x,y,[[EDGE_R+1,-1.25],[EDGE_L-1,-1.25]],[.25,.25,.24],.9);P.zug(R,x,y,[[EDGE_R,.0],[EDGE_R+1,.12]],BETON,.8);P.zug(R,x,y,[[EDGE_L-1,.12],[EDGE_L,.0]],BETON,.8);
        // Seitenflächen beidseitig sichtbar machen
        P.zug(R,x,y,[[EDGE_R+1.01,.12],[EDGE_R+1.01,-1.25]],BETON,.85);P.zug(R,x,y,[[EDGE_L-1.01,-1.25],[EDGE_L-1.01,.12]],BETON,.85);
        for(const u of[MED,MED-27,MED+27]){const s=at(u);if(s>=a&&s<b){const big=u!==MED;for(const d of big?[MED]:[EDGE_L+4,MED-5,MED+5,EDGE_R-4]){const p=R.pos(s,d);P.kiste(p.x,y0-.3,p.z,p.h,big?EDGE_R-EDGE_L+2:1.5,p.y-1.2-y0+.3,big?1.2:1.1,BETON,.88)}}}}}}
  /* Gelände */
  hoehe(J,R,s,e,q,leg){ // e = Abstand vom Fahrbahnrand, q = Straßenpunkt; liefert Höhe relativ zur Fahrbahn
    const seite=e.side,d=e.e,fl=J.flat(R,s),hill=leg.hill;
    const c=(noise2(s/330+seite*7.3,R.id*3.1+4)*2-1)*fl*lerp(.35,1,hill);let h=-.05-.30*smooth(1,3.2,d)+.12*smooth(3.5,6,d);
    h+=(c>0?c*9:c*5)*smooth(5,34,d);
    const f=fbm(e.x/520+300,e.z/520+300,4)-.42;h+=f*150*hill*fl*smooth(45,430,d)*Math.max(.25,1);h+=(fbm(e.x/60,e.z/60,2)-.5)*2.2*smooth(6,40,d)*lerp(.3,1,fl);
    for(const T of R.tun){const t=smooth(T.a-2,T.a+3,s)*smooth(T.b+2,T.b-3,s);if(t)h=lerp(h,8.6+f*8*smooth(20,200,d),t)}
    return h}
  wald(J,R,s,side){const w=noise2(s/420+side*31.7,R.id*5.3+9)+.10;return smooth(.50,.60,w)}
  land(g,o,J,R,[a,b],leg,c){if(leg.hill===undefined){const[lo,la]=geo(leg.arc,.5);leg.hill=hugel(la);leg.la=la;leg.lo=lo}
    const E=[0,1.3,3.2,6,11,20,36,60,100,165,260,390,540],pos=[],nor=[],ag=[],idx=[],q={},dn=10,n=Math.ceil((b-a)/dn);c.h=(s,side,e)=>{R.at(s,q);const D=side>0?EDGE_R+e:EDGE_L-e;const x=q.x+Math.cos(q.h)*D,z=q.z+Math.sin(q.h)*D;return[x,q.y+this.hoehe(J,R,s,{side,e,x,z},q,leg),z]};
    for(const side of[1,-1]){const st=pos.length/3,m=E.length;for(let i=0;i<=n;i++){const s=lerp(a,b,i/n),w=this.wald(J,R,s,side);for(const e of E){const p=c.h(s,side,e);if(R.sM&&s<R.sTer+60)p[1]-=.12;pos.push(p[0]-o.x,p[1]-o.y,p[2]-o.z);
          const p1=c.h(s,side,e+1.5),p2=c.h(s+1.5,side,e);const u=[p1[0]-p[0],p1[1]-p[1],p1[2]-p[2]],v=[p2[0]-p[0],p2[1]-p[1],p2[2]-p[2]];let N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...N)*(N[1]<0?-1:1);nor.push(N[0]/l,N[1]/l,N[2]/l);
          ag.push(w*smooth(9,18,e)*(e>200?.4:1),(1-w)*smooth(16,34,e))}}
      for(let i=0;i<n;i++)for(let j=0;j<m-1;j++){const k=st+i*m+j;side>0?idx.push(k,k+1,k+m,k+1,k+m+1,k+m):idx.push(k,k+m,k+1,k+1,k+m,k+m+1)}}
    // Deckel über Tunneln
    for(const T of R.tun){const[x,y]=seg(a,b,T.a,T.b);if(y-x<1)continue;const st=pos.length/3,k=Math.ceil((y-x)/10);for(let i=0;i<=k;i++){R.at(lerp(x,y,i/k),q);for(const d of[EDGE_L-2,MED,EDGE_R+2]){pos.push(q.x+Math.cos(q.h)*d-o.x,q.y+8.5-o.y,q.z+Math.sin(q.h)*d-o.z);nor.push(0,1,0);ag.push(0,0)}}for(let i=0;i<k;i++)for(let j=0;j<2;j++){const v=st+i*3+j;idx.push(v,v+1,v+3,v+1,v+4,v+3)}}
    const me=new THREE.Mesh(gb(pos,nor,ag,idx),this.matG);me.receiveShadow=true;g.add(me)}
  frei(R,x,z){ // Abstand zu Rampen und Querbahnen
    for(const p of R.sperr||[]){const dx=p[0]-x,dz=p[1]-z;if(dx*dx+dz*dz<p[2])return false}return true}
  baeume(g,o,J,R,[a,b],leg,r,c){const tr=[],ty=[],nadel=leg.hill>.6?.62:.4;const D=this.q.trees;let ymax=0;
    for(const side of[1,-1]){const m=Math.round((side>0?62:34)*D);for(let i=0;i<m;i++){const s=lerp(a,b,r()),w=this.wald(J,R,s,side);let e;if(r()<w)e=13+Math.pow(r(),1.5)*95;else{if(r()>.16)continue;e=12+Math.pow(r(),1.2)*260}
        if(R.tun.some(T=>s>T.a-6&&s<T.b+6)&&e<30)continue;const p=c.h(s,side,e);if(!this.frei(R,p[0],p[2]))continue;
        const k=r()<nadel?(r()<.8?0:2):(r()<.75?1:3);const h=(k===0?13+r()*11:k===2?13+r()*7:10+r()*9)*(e<18?.75:1);tr.push(p[0]-o.x,p[1]-o.y-.3,p[2]-o.z,h);ty.push(k*2+(r()<.5?1:0),r()<.5?1:0)}
      // Büsche hinter der Planke
      const bb=Math.round(10*D);for(let i=0;i<bb;i++){const s=lerp(a,b,r());if(R.tun.some(T=>s>T.a-6&&s<T.b+6))continue;const e=4.2+r()*4,p=c.h(s,side,e);if(!this.frei(R,p[0],p[2])||noise2(s/60,side*9+3)<.45)continue;tr.push(p[0]-o.x,p[1]-o.y-.9,p[2]-o.z,2.6+r()*2.2);ty.push(2+(r()<.5?1:0),r()<.5?1:0)}}
    if(!ty.length)return;const G=new THREE.InstancedBufferGeometry();G.index=this.tree.index;G.attributes.position=this.tree.attributes.position;G.instanceCount=ty.length/2;G.setAttribute('aTr',new THREE.InstancedBufferAttribute(new Float32Array(tr),4));G.setAttribute('aTy',new THREE.InstancedBufferAttribute(new Float32Array(ty),2));
    G.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,10,0),330);const me=new THREE.Mesh(G,this.matT);me.castShadow=true;me.customDepthMaterial=this.matTD;g.add(me)}
  // Grasbüschel: tausende Instanzen in einem Zeichenaufruf je Abschnitt
  halme(g,o,J,R,[a,b],leg,r,c){const m=Math.round(this.q.halme*(b-a)/CH),tr=[],ty=[];if(!m)return;for(const side of[1,-1])for(let i=0;i<m;i++){const s=lerp(a,b,r()),e=.95+Math.pow(r(),1.6)*(side>0?13:8);if(R.tun.some(T=>s>T.a-3&&s<T.b+3))continue;
      const d=noise2(s/9+side*5,e/3+R.id);if(d<.30+.3*r())continue;const p=c.h(s,side,e);if(!this.frei(R,p[0],p[2]))continue;const hoch=smooth(1.2,4.5,e),t=r(),bl=noise2(s/38,side*4+R.id*1.7);const k=bl>.66&&t<.5?3:t<.42?0:t<.74?1:t<.90?2:0;
      tr.push(p[0]-o.x,p[1]-o.y-.05,p[2]-o.z,lerp(.26,.78,hoch)*(.7+.6*r())*(k===3?.8:1));ty.push(k,r()<.5?1:0)}
    if(!ty.length)return;const G=new THREE.InstancedBufferGeometry();G.index=this.tree.index;G.attributes.position=this.tree.attributes.position;G.instanceCount=ty.length/2;G.setAttribute('aTr',new THREE.InstancedBufferAttribute(new Float32Array(tr),4));G.setAttribute('aTy',new THREE.InstancedBufferAttribute(new Float32Array(ty),2));
    G.boundingSphere=new THREE.Sphere(new THREE.Vector3(),130);const me=new THREE.Mesh(G,this.matH);me.layers.set(2);me.visible=false;c.gr=me;g.add(me)}
  beiwerk(P,L,J,R,[a,b],leg,r,g,c){const zone=s=>J.flat(R,s)<.35||R.tun.some(T=>s>T.a-70&&s<T.b+70);
    // Feldwegbrücke
    for(let s=Math.ceil(a);s<b;s+=1)if(s%900===430&&!zone(s)&&!(R.sM&&s<R.sFree+100)&&noise2(s,R.id*2.2+3)>.28){const y=6.1;P.box(R,s,MED,y,64,1.0,7.5,BETON,.85);for(const z of[-3.6,3.6])P.box(R,s+z,MED,y+1,64,.95,.12,[.10,.20,.16],.5,.3);
        for(const d of[MED,EDGE_R+3.2,EDGE_L-3.2])P.box(R,s,d,-1,.9,y+1.05,5.4,BETON,.88);for(const d of[EDGE_R+15,EDGE_L-15])P.box(R,s,d,-2.5,4,y+2.7,8,[.36,.35,.33],.9)}
    // Lärmschutzwand
    const lw=s=>noise2(s/260+50,R.id*1.7+20)>.70&&!zone(s);{let s=a;while(s<b){const e=Math.min(b,s+20);if(lw(s)&&!R.ex.some(x=>s>x.sG-30&&s<x.sG+300)){const col=Math.floor(s/60)%2?[.16,.25,.16]:[.22,.27,.17];P.zug(R,s,e,[[EDGE_R+2.6,-.5],[EDGE_R+2.6,.7],[EDGE_R+2.6,3.6],[EDGE_R+2.6,4.1],[EDGE_R+2.8,4.1]],[BETON,col,[.55,.6,.62],BETON],.8);P.box(R,s,EDGE_R+2.5,-.4,.22,4.6,.22,[.3,.31,.31],.5,.5)}s=e}}
    // Dorf in der Ferne
    const v=noise2(a/500+80,R.id*2.9);if(v>.62&&!zone(a)){const side=r()<.5?1:-1;for(let i=0;i<11;i++){const s=lerp(a,b,r()),e=130+r()*190,p=c.h(s,side,e);if(!this.frei(R,p[0],p[2]))continue;this.haus(P,L,p,r()*3.14,r)}if(r()<.5){const p=c.h((a+b)/2,side,210);this.kirche(P,L,p,r)}}
    // Windräder im flachen Land
    if(leg.hill<.8&&noise2(a/700+11,R.id*4.4)>.60&&r()<.42){const side=r()<.5?1:-1,p=c.h((a+b)/2,side,190+r()*230);this.windrad(P,g,c,p,r)}
    // Strommasten
    if(noise2(a/900+44,R.id)>.55&&(a/CH|0)%3===0&&!zone(a)){const p=c.h(a+50,-1,95);this.mast(P,p,R.at(a+50).h)}}
  haus(P,L,p,h,r){const w=8+r()*4,l=9+r()*6,hh=3.4+r()*2.6,[x,y,z]=p,c=Math.cos(h),s=Math.sin(h),wa=[[.72,.69,.62],[.75,.73,.70],[.70,.60,.45],[.62,.66,.68]][r()*4|0],da=r()<.75?[.34,.085,.045]:[.09,.09,.10];P.kiste(x,y-2,z,h,w,hh+2,l,wa,.9);
    const Q=(a,b,e)=>[x+c*a*w/2+s*e*l/2,y+b,z+s*a*w/2-c*e*l/2],o=1.10,t=hh+w*.42;const n1=[c*.64,.77,s*.64],n2=[-c*.64,.77,-s*.64];P.quad(Q(0,t,-o),Q(o,hh-.3,-o),Q(0,t,o),Q(o,hh-.3,o),n1,da,.85);P.quad(Q(-o,hh-.3,-o),Q(0,t,-o),Q(-o,hh-.3,o),Q(0,t,o),n2,da,.85);
    for(const e of[1,-1]){const N=[s*e,0,-c*e];const A=Q(-1,hh,e),B=Q(1,hh,e),C=Q(0,t-.2,e);e<0?P.tri(A,B,C,N,wa,.9,0):P.tri(B,A,C,N,wa,.9,0)}
    for(let i=0;i<4;i++)if(r()<.55){const e=i%2?1.02:-1.02,a=(i<2?-.45:.45);const q=Q(a,1.2+(r()*2|0)*.2,e);L.kiste(q[0],q[1],q[2],h,1.1,1.2,.06,[1.6*this.fenster,1.0*this.fenster,.42*this.fenster])}}
  get fenster(){return Math.max(.035,U.uNight.value*1.0)}
  kirche(P,L,p,r){const[x,y,z]=p;P.kiste(x,y-2,z,0,10,10,20,[.75,.73,.68],.9);P.kiste(x,y-2,z+12,0,5.5,24,5.5,[.75,.73,.68],.9);const k=[[2.9,22],[3.3,24],[2.4,27],[1.0,28.5],[1.3,30],[0,35]];for(let i=0;i<k.length-1;i++)for(let j=0;j<8;j++){const a=j/8*6.283,b=(j+1)/8*6.283,q=(t,[R,h])=>[x+Math.cos(t)*R,y+h,z+12+Math.sin(t)*R],N=[Math.cos((a+b)/2)*.8,.6,Math.sin((a+b)/2)*.8];P.quad(q(b,k[i]),q(a,k[i]),q(b,k[i+1]),q(a,k[i+1]),N,[.10,.24,.19],.6,.2)}
    P.kiste(x,y+7.9,z,0,11,3,20,[.32,.08,.045],.9)}
  windrad(P,g,c,p,r){const[x,y,z]=p,H=95;for(let i=0;i<10;i++){const a=i/10*6.283,b=(i+1)/10*6.283,N=[Math.cos((a+b)/2),0,Math.sin((a+b)/2)];P.quad([x+Math.cos(b)*2.4,y-3,z+Math.sin(b)*2.4],[x+Math.cos(a)*2.4,y-3,z+Math.sin(a)*2.4],[x+Math.cos(b)*1.2,y+H,z+Math.sin(b)*1.2],[x+Math.cos(a)*1.2,y+H,z+Math.sin(a)*1.2],N,[.74,.75,.76],.5)}
    if(!this.rotorG){const B=new Bau({x:0,y:0,z:0});for(let k=0;k<3;k++){const a=k*2.0944,ca=Math.cos(a),sa=Math.sin(a),q=(u,v)=>[ca*u-sa*v,sa*u+ca*v,0];for(const f of[1,-1]){const A=[q(-1.1,1),q(1.3,1),q(-.2,48),q(.35,48)];f>0?B.quad(...A,[0,0,1],[.78,.79,.8],.5):B.quad(A[1],A[0],A[3],A[2],[0,0,-1],[.78,.79,.8],.5)}}B.kiste(0,-1.6,1.5,0,3,3.4,7,[.76,.77,.78],.5);this.rotorG=B.mesh(this.matP).geometry}
    const m=new THREE.Mesh(this.rotorG,this.matP);m.userData={shared:true,dreh:true};m.position.set(x-g.position.x,y+H-g.position.y,z-2.2-g.position.z);m.rotation.y=-.6;const w=new THREE.Group();w.add(m);g.add(w);w.userData.dreh=true;this.rotors.push({m,c,v:1.0+r()*.5})}
  mast(P,p,h){const[x,y,z]=p,c=[.30,.32,.33];for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]]){for(let k=0;k<5;k++){const w0=3.2*(1-k*.17),w1=3.2*(1-(k+1)*.17);const X=(w0+w1)/2;P.kiste(x+a*X,y+k*7-1,z+b*X,0,.28,7.2,.28,c,.5,.6)}}for(const[u,l]of[[22,20],[28,26],[34,16]])P.kiste(x,y+u,z,h,l,.5,.5,c,.5,.6)}
  tunnel(P,L,R,[a,b]){for(const T of R.tun){const[x,y]=seg(a,b,T.a,T.b);const dr=EDGE_R+1,dl=MED+.35,H=6.0;
      for(const[d0,d1]of[[dr,dl],[MED-.35,EDGE_L-1]]){if(y-x>.5){const hell=[.58,.58,.54];P.zug(R,x,y,[[d0,0],[d0,.9],[d0,3.2],[d0,4.9],[d0-.9,H],[d1+.9,H],[d1,4.9],[d1,3.2],[d1,.9],[d1,0]],[[.28,.28,.27],hell,[.34,.34,.33],[.16,.16,.155],[.10,.10,.10],[.16,.16,.155],[.34,.34,.33],hell,[.28,.28,.27]],.32);
          P.zug(R,x,y,[[d1,-.05],[d1-.01,H]].map(p=>p),[.1,.1,.1],.9);
          for(let s=Math.ceil(x/12)*12+6;s<y;s+=12)for(const q of[.27,.73]){const D=lerp(d0,d1,q);L.box(R,s,D,H-.16,.38,.07,2.6,[7,4.3,1.9])}
          for(let s=Math.ceil(x/60)*60;s<y;s+=60){L.box(R,s,d0-.05,2.2,.05,.5,.9,[.1,1.5,.5])}}}
      // Portale
      for(const s of[T.a,T.b])if(s>=a&&s<b){const t=1.4;P.box(R,s,(EDGE_R+EDGE_L)/2,H-.05,EDGE_R-EDGE_L+14,3.6,t,BETON,.85);P.box(R,s,EDGE_R+4.4,-1,6.8,H+1.2,t,BETON,.85);P.box(R,s,EDGE_L-4.4,-1,6.8,H+1.2,t,BETON,.85);P.box(R,s,MED,0,.72,H,t,BETON,.85);
        P.zug(R,s-14,s+14,[[EDGE_R+3,-1],[EDGE_R+3.01,2]],BETON,.85)}}}
  /* Beschilderung */
  brett(g,o,R,s,d,y,w,h,draw,px,ruecken=true){const t=schild(w,h,draw,px);const m=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:'#fff',emissiveIntensity:.02,roughness:.55,metalness:0});withFog(m);this.signMats.add(m);const me=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);const p=R.pos(s,d,y);me.position.set(p.x-o.x,p.y-o.y,p.z-o.z);me.rotation.y=-p.h;me.userData.tex=t;me.castShadow=true;g.add(me);return me}
  pfosten(P,R,s,d,w,y,h){for(const k of[-.32,.32])P.box(R,s+.1,d+k*w,-1,.11,y+h/2+1,.11,[.42,.44,.45],.45,.7);P.box(R,s+.06,d,y-h/2,w,h,.05,[.30,.31,.32],.6,.5)}
  steh(g,o,P,R,s,d,y,w,h,draw,px){this.brett(g,o,R,s,d+w/2,y+h/2,w,h,draw,px);this.pfosten(P,R,s,d+w/2,w,y+h/2,h)}
  gantry(P,R,s,d0,d1){const C=[.44,.46,.47];for(const d of[d0,d1]){P.box(R,s,d,-.6,.34,8.9,.34,C,.42,.75)}for(const y of[6.9,8.0])P.box(R,s,(d0+d1)/2,y,d1-d0,.14,.14,C,.42,.75);for(let d=d0+1;d<d1;d+=1.6)P.box(R,s,d,6.9,.07,1.2,.07,C,.42,.75)}
  schilder(g,o,P,J,R,a,b){const at=(s,f)=>{if(s>=a&&s<b&&s>(R.sM?R.sFree+40:-1))f(s)};const D=EDGE_R+1.9;
    for(const leg of R.legs){const z=leg.o,sK=leg.s1,r=leg.arc.e.r,km=leg.arc.e.km;
      const ex=z.ende?[]:(R.ex.filter(e=>e.K.leg===leg));
      if(!z.ende&&leg.kz){const kn=z.n.n;const art=/Dreieck/.test(kn)?'Dreieck':/Kreuz/.test(kn)?'Kreuz':'';const nm=kn.replace(/^(Kreuz|Dreieck) /,'');
        const first=Math.min(...ex.map(e=>e.sG));
        // Ankündigungstafeln
        for(const[ds,tx]of[[900,'2000 m'],[620,'1000 m']])at(first-ds,s=>this.steh(g,o,P,R,s,D,1.5,4.6,3.3,(x,w,h)=>{tafel(x,w,h);T(x,art||'Autobahn',.3,.62,.42);T(x,nm,.3,1.16,.60,'left','#fff',700,w-.6);let X=.32;for(const e of ex)X+=nummer(x,e.o.e.r,X,1.72,.7)+.22;T(x,tx,w-.3,h-.55,.52,'right');},90));
        // Schilderbrücke vor jeder Ausfahrt
        ex.forEach((e,i)=>{const sG=e.sG-(i&&ex.length>1?95:210);if(!(sG>=a&&sG<b))return;this.gantry(P,R,sG+.35,MED+1.0,EDGE_R+2);
          this.brett(g,o,R,sG,-2.0,7.4,7.0,2.7,(x,w,h)=>{tafel(x,w,h);const q=nummer(x,z.main.e.r,.3,.3,.78);const mz=leg.mz||(leg.mz=J.ziele(z.main));T(x,mz[0]?mz[0].n:'',.5+q,.72,.66,'left','#fff',700,w-1.0-q);T(x,mz[1]?mz[1].n:'',.32,1.55,.52,'left','#fff',600,w-2);pfeil(x,w*.30,h-.52,.62,Math.PI);pfeil(x,w*.68,h-.52,.62,Math.PI)},80);
          this.brett(g,o,R,sG,6.6,7.4,6.0,2.7,(x,w,h)=>{tafel(x,w,h);const q=nummer(x,e.o.e.r,.3,.3,.78);T(x,e.z[0]?e.z[0].n:'',.5+q,.72,.66,'left','#fff',700,w-.9-q);T(x,e.z[1]?e.z[1].n:'',.32,1.55,.52,'left','#fff',600,w-1.8);pfeil(x,w-.72,h-.72,.95,Math.PI/4)},80)});
        // Baken 3-2-1
        for(const e of ex)for(let k=3;k>0;k--){const sB=e.sG-k*100;if(e===ex[1]&&k===3)continue;at(sB,s=>this.steh(g,o,P,R,s,D,.35,.62,1.9,(x,w,h)=>{x.fillStyle=BLAU;x.fillRect(0,0,w,h);T(x,String(k*100),w/2,.24,.27,'center');x.strokeStyle='#fff';x.lineWidth=.13;for(let i=0;i<k;i++){x.beginPath();x.moveTo(0,h-.18-i*.42);x.lineTo(w,h-.50-i*.42);x.stroke()}},110))}
        // Pfeil an der Trennungsinsel
        for(const e of ex)at(e.sG+this.trenn(e)+7,s=>this.steh(g,o,P,R,s,EDGE_R+.9,1.0,1.5,1.5,(x,w,h)=>{tafel(x,w,h);pfeil(x,w/2,h/2,1.1,Math.PI/4)},90));}
      // Entfernungstafel und Autobahnnummer nach dem Kreuz
      const e0=Math.max(leg.s0+760,R.sM?R.sFree+120:120);
      at(e0,s=>this.steh(g,o,P,R,s,D,1.4,4.4,.55+leg.z.length*.68+.85,(x,w,h)=>{tafel(x,w,h);nummer(x,r,w/2-.45,.26,.74);leg.z.forEach((q,i)=>{T(x,q.n,.3,1.45+i*.68,.50,'left','#fff',600,w-1.5);T(x,String(q.km),w-.3,1.45+i*.68,.50,'right')})},90));
      // Anschlussstellen mit echten Namen
      const names=leg.arc.dir>0?leg.arc.e.ex:[...leg.arc.e.ex].reverse(),n=names.length;
      names.forEach((nm,i)=>{const s=Math.round(leg.s0+(leg.s1-leg.s0)*(i+1)/(n+1)*.86+260);if(R.tun.some(T=>s>T.a-40&&s<T.b+40)||ex.some(e=>Math.abs(s-e.sG+400)<620))return;
        at(s,s=>this.steh(g,o,P,R,s,D,1.6,4.0,1.9,(x,w,h)=>{tafel(x,w,h);T(x,nm,.28,.68,.60,'left','#fff',700,w-.56);T(x,'Ausfahrt gesperrt',.28,1.36,.34,'left','#fff',500);x.strokeStyle='#e0201b';x.lineWidth=.14;x.beginPath();x.moveTo(w-.85,h-.75);x.lineTo(w-.25,h-.2);x.moveTo(w-.25,h-.75);x.lineTo(w-.85,h-.2);x.stroke()},80))});
      // Tempo
      for(const T0 of R.tun)at(T0.a-150,s=>{this.rund(g,o,P,R,s,D,'100')});for(const T0 of R.tun)at(T0.a-60,s=>this.steh(g,o,P,R,s,D,1.6,2.6,1.4,(x,w,h)=>{tafel(x,w,h);T(x,T0.n,w/2,h*.36,.36,'center','#fff',700,w-.4);T(x,(T0.b-T0.a)*3+' m',w/2,h*.72,.34,'center')},90));
      if(!z.ende)at(sK+480,s=>this.steh(g,o,P,R,s,D,1.9,1.1,1.1,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#f4f4f0';x.beginPath();x.arc(w/2,h/2,w/2,0,7);x.fill();x.strokeStyle='#111';x.lineWidth=.03;for(let i=-2;i<=2;i++){x.beginPath();x.moveTo(.18+i*.05,h-.18+i*.05);x.lineTo(w-.18+i*.05,.18+i*.05);x.stroke()}},100));
      if(z.n.k==='g'&&z.ende)at(sK-420,s=>this.steh(g,o,P,R,s,D,1.4,4.2,2.6,(x,w,h)=>{tafel(x,w,h);T(x,z.n.n.replace(/ \(.*/,''),w/2,h*.36,.46,'center','#fff',700,w-.5);T(x,'Freiheit in 1000 m',w/2,h*.68,.38,'center')},90))}
    for(const B of R.blitz||[]){at(B.s-170,s=>this.rund(g,o,P,R,s,D,'120'));at(B.s+4,s=>{P.box(R,s,D+.5,-.6,.52,2.9,.52,[.16,.17,.18],.35,.4);P.box(R,s+.27,D+.5,1.25,.42,.62,.03,[.012,.012,.014],.06,0);P.box(R,s,D+.5,2.3,.6,.12,.6,[.42,.43,.45],.4,.4)})}}
  rund(g,o,P,R,s,d,t){this.brett(g,o,R,s,d+.6,2.6,1.15,1.15,(x,w,h)=>{x.fillStyle='#d3141c';x.beginPath();x.arc(w/2,h/2,w/2,0,7);x.fill();x.fillStyle='#f7f7f3';x.beginPath();x.arc(w/2,h/2,w*.385,0,7);x.fill();T(x,t,w/2,h*.525,t.length>2?.46:.6,'center','#111',700)},110).material.alphaTest=.5;P.box(R,s+.08,d+.6,-1,.09,4,.09,[.42,.44,.45],.45,.7)}
  tick(dt){for(const r of this.rotors){r.m.rotation.z+=dt*r.v;r.m.updateMatrixWorld()}const e=.015+U.uNight.value*.34;for(const m of this.signMats)m.emissiveIntensity=e}
}
function gb(pos,nor,ag,idx){const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));b.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));b.setAttribute('aG',new THREE.Float32BufferAttribute(ag,2));b.setIndex(idx);return b}
