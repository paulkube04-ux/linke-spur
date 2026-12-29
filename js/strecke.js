// Autobahnnetz als Graph und die befahrbare Strecke (Mittellinien, Kreuze, Rampen)
import {NODES,EDGES} from '../data/netz.js';
import {clamp,lerp,smooth,wrapPi,noise2} from './util.js';

export const LANE=3.75,LANES=[-LANE,0,LANE,7.4],MED=-8.5,EDGE_R=9.3,EDGE_L=-26.3,SHIFT=7.4-LANE,HK=7.4;
/* ---------- Graph ---------- */
export const node={},out={};
for(const n of NODES){node[n.id]=n;out[n.id]=[]}
EDGES.forEach((e,i)=>{e.i=i;
  // Länge entlang der echten Linie
  e.cum=[0];for(let k=1;k<e.p.length;k++){const a=e.p[k-1],b=e.p[k];e.cum.push(e.cum[k-1]+Math.hypot((b[0]-a[0])*Math.cos(a[1]*Math.PI/180),b[1]-a[1]))}
  out[e.a].push({e,dir:1,to:e.b});out[e.b].push({e,dir:-1,to:e.a})});
export function geo(arc,f){ // Position auf der echten Karte, f = 0..1 in Fahrtrichtung
  const e=arc.e;if(arc.dir<0)f=1-f;const L=e.cum[e.cum.length-1],t=clamp(f)*L;let i=0;while(i<e.p.length-2&&e.cum[i+1]<t)i++;
  const u=clamp((t-e.cum[i])/((e.cum[i+1]-e.cum[i])||1));return[lerp(e.p[i][0],e.p[i+1][0],u),lerp(e.p[i][1],e.p[i+1][1],u)]}
export function heading(arc,f,w=.06){const a=geo(arc,Math.max(0,f-w)),b=geo(arc,Math.min(1,f+w));return Math.atan2((b[0]-a[0])*Math.cos(a[1]*Math.PI/180),b[1]-a[1])}
const ZIELE='Berlin Hamburg München Köln Frankfurt Stuttgart Leipzig Dresden Nürnberg Hannover Bremen Kassel Würzburg Karlsruhe Dortmund Münster Kiel Rostock Erfurt Magdeburg Regensburg Passau Ulm Heilbronn Saarbrücken Koblenz Flensburg Lübeck Augsburg Osnabrück Freiburg Chemnitz Potsdam Mannheim Ingolstadt Aachen Trier Fulda Gießen Bielefeld Göttingen Braunschweig Duisburg Essen Wuppertal Bamberg Bayreuth Jena Cottbus Memmingen Rosenheim Landshut Oldenburg Emden Cuxhaven Schwerin Heide'.split(' ');
const kurz=n=>n.n.replace(/^(Grenze) (.*)$/,'$2').replace(/^\S*(Kreuz|Dreieck) /,'').replace(/ \(.*\)/,'');
export function ziele(arc,max=3){ // Fernziele hinter einem Abzweig
  const res=[],from=node[arc.dir>0?arc.e.a:arc.e.b].n;let cur=arc,km=0,n=0;const seen=new Set();
  while(cur&&n++<14&&!seen.has(cur.e.i)){seen.add(cur.e.i);const ex=cur.dir>0?cur.e.ex:[...cur.e.ex].reverse();
    ex.forEach((x,i)=>{const z=ZIELE.find(z=>x.startsWith(z)||x.endsWith(z));if(z&&!from.includes(z)&&!res.some(r=>r.n===z))res.push({n:z,km:Math.round(km+cur.e.km*(i+1)/(ex.length+1))})});
    km+=cur.e.km;const t=node[cur.to];const z=ZIELE.find(z=>t.n.includes(z));if(z&&!from.includes(z)&&!res.some(r=>r.n===z))res.push({n:z,km:Math.round(km)});
    const nx=out[cur.to].find(o=>o.e.r===arc.e.r&&o.e!==cur.e);if(!nx){if(!res.length||t.k==='g')if(!res.some(r=>r.n===kurz(t)))res.push({n:kurz(t),km:Math.round(km)});break}cur=nx}
  if(!res.length){const ex=arc.dir>0?arc.e.ex:[...arc.e.ex].reverse();res.push({n:ex[ex.length-1]||kurz(node[arc.to]),km:Math.round(arc.e.km*.8)})}
  return res.slice(0,max)}
export function optionen(arc){ // Was kann man am Ende dieser Kante tun?
  const n=node[arc.to],h0=heading(arc,1),alle=out[arc.to].filter(o=>o.e!==arc.e);
  if(!alle.length)return{n,ende:true,main:{e:arc.e,dir:-arc.dir,to:arc.dir>0?arc.e.a:arc.e.b}};
  const l=alle.map(o=>({...o,w:wrapPi(heading(o,0)-h0)}));
  let main=l.filter(o=>o.e.r===arc.e.r).sort((a,b)=>Math.abs(a.w)-Math.abs(b.w))[0];
  if(!main||Math.abs(main.w)>2.3)main=[...l].sort((a,b)=>Math.abs(a.w)-Math.abs(b.w))[0];
  const rest=l.filter(o=>o!==main).sort((a,b)=>b.w-a.w);let right,left;
  if(rest.length===1){if(rest[0].w>=Math.min(main.w,.6)&&rest[0].w>-.3)right=rest[0];else left=rest[0]}else if(rest.length){right=rest[0];left=rest[rest.length-1]}
  return{n,main,right,left}}

/* ---------- Mittellinie ---------- */
export const DS=5;
let RID=0;
export class Road{
  constructor(x,y,z,h){this.id=RID++;this.X=[x];this.Y=[y];this.Z=[z];this.H=[h];this.K=[0];this.legs=[];this.kz=[];this.plan=null;this.sM=0;this.sTer=0;this.sFree=0;this.tun=[];this.ex=[]}
  get len(){return(this.X.length-1)*DS}
  push(k,dy){const n=this.X.length-1,h=this.H[n],h2=h+k*DS,hm=(h+h2)/2;this.X.push(this.X[n]+Math.sin(hm)*DS);this.Z.push(this.Z[n]-Math.cos(hm)*DS);this.Y.push(this.Y[n]+dy);this.H.push(h2);this.K.push(k)}
  at(s,o={}){const n=this.X.length-1,f=clamp(s/DS,0,n-.0001),i=Math.floor(f),t=f-i;const j=i+1;
    o.x=lerp(this.X[i],this.X[j],t);o.y=lerp(this.Y[i],this.Y[j],t);o.z=lerp(this.Z[i],this.Z[j],t);o.h=lerp(this.H[i],this.H[j],t);o.k=lerp(this.K[i],this.K[j],t);
    const ii=Math.max(0,i-1),jj=Math.min(n,i+2);o.g=lerp((this.Y[j]-this.Y[ii])/((j-ii)*DS),(this.Y[jj]-this.Y[i])/((jj-i)*DS),t);
    const ext=s-clamp(s,0,n*DS);if(ext){o.x+=Math.sin(o.h)*ext;o.z-=Math.cos(o.h)*ext;o.y+=o.g*ext}return o}
  pos(s,d,y=0,o={}){this.at(s,o);o.x+=Math.cos(o.h)*d;o.z+=Math.sin(o.h)*d;o.y+=y;return o}
  left(s){ // linke Randlinie der eigenen Fahrbahn (Rampe wird breiter)
    if(!this.sM)return-5.625;if(s<this.sM-60)return lerp(1.875,-1.875,smooth(70,140,s));return lerp(-1.875,-5.625,smooth(this.sM-60,this.sM+10,s))}
  lanes(s){ // befahrbare Spuren [min,max]
    let a=0,b=3;if(this.sM){a=s<130?2:s<this.sM+15?1:0;if(s<this.sM+10)b=2}return[a,b]}
}

/* ---------- Reise ---------- */
const KRUEMM=1/620;
// So weit muss die Strecke vorausberechnet sein, damit Kreuze feststehen, bevor Bäume und Leitplanken gebaut werden
export const VORAUS=3400;
export const hugel=la=>la>53?.18:la>52?.28:la>51.3?.75:la>49.8?1:la>48.4?.85:.7;
export class Reise{
  constructor(arc,f0=0,onKreuz){this.onKreuz=onKreuz;const[lo,la]=geo(arc,f0);this.start={lo,la};
    const R=new Road(0,0,0,heading(arc,f0));this.R=R;R.sFree=0;this.addLeg(R,arc,-f0*this.legLen(arc),f0);this.ensure(R,VORAUS)}
  legLen(arc){return clamp(2300+arc.e.km*46,3000,6800)}
  addLeg(R,arc,s0){const L=this.legLen(arc),o=optionen(arc);const leg={arc,s0,s1:s0+L,o,z:ziele(arc),tun:[]};
    if(leg.s1<900){leg.s0+=900-leg.s1;leg.s1=900}
    for(const t of TUNNEL)if(t.r===arc.e.r&&(arc.e.a===t.a&&arc.e.b===t.b)){const m=lerp(s0,leg.s1,arc.dir>0?t.f:1-t.f);const T={a:Math.round((m-t.L/2)/10)*10,b:Math.round((m+t.L/2)/10)*10,n:t.n};leg.tun.push(T);R.tun.push(T)}
    R.legs.push(leg);return leg}
  legAt(R,s){let r=R.legs[0];for(const l of R.legs)if(s>=l.s0)r=l;return r}
  flat(R,s){ // 0 in Kreuznähe und Tunneln (eben), sonst 1
    let f=1;for(const l of R.legs){if(!l.o.ende)f=Math.min(f,1-smooth(1000,640,Math.abs(s-l.s1+30)))}
    if(R.sFree)f=Math.min(f,smooth(R.sFree,R.sFree+350,s));return f}
  ensure(R,s){let guard=0;
    while(R.len<s&&guard++<3000){const c=R.len,last=R.legs[R.legs.length-1];
      if(c>last.s1+610-(last.o.ende?600:0))this.addLeg(R,last.o.main,last.s1);
      const leg=this.legAt(R,c),n=R.X.length-1;
      const f=(c-leg.s0)/(leg.s1-leg.s0),zone=R.legs.some(l=>!l.o.ende&&c>l.s1-640&&c<l.s1+600)||(R.sFree&&c<R.sFree);
      const[,la]=geo(leg.arc,f);const hill=hugel(la);
      const want=clamp(wrapPi(heading(leg.arc,clamp(f+.03))+.10*(noise2(c/700,leg.arc.e.i)-.5)*4*Math.min(1,.4+hill)-R.H[n])/260,-KRUEMM,KRUEMM);
      let k=zone?0:want;const pk=R.K[n];k=clamp(k,pk-KRUEMM/28,pk+KRUEMM/28);if(zone)k=Math.abs(pk)<KRUEMM/20?0:pk-Math.sign(pk)*KRUEMM/14;
      const fl=this.flat(R,c);let g=0;if(!(R.sFree&&c<R.sFree))g=.034*hill*fl*(noise2(c/520,leg.arc.e.i*3.7+9)*2-1)*1.5;
      R.push(k,g*DS)}
    // Kreuze bauen, sobald die Hauptlinie weit genug reicht
    for(const l of R.legs)if(!l.kz&&!l.o.ende&&R.len>=l.s1+605){l.kz=this.kreuz(R,l);R.kz.push(l.kz);this.onKreuz&&this.onKreuz(R,l.kz)}}
  kreuz(R,leg){const sK=leg.s1,c=R.at(sK),K={sK,leg,exits:[],X:null};
    const yX=u=>HK*(1-smooth(250,620,Math.abs(u-MED)));K.yX=yX;
    const mk=(side,r,theta,lt)=>{const o=side==='r'?leg.o.right:leg.o.left;if(!o)return;
      // Rampe erst lokal simulieren, um die Länge des geraden Anlaufs zu bestimmen
      const hold=theta*r-lt,N=Math.ceil((hold+2*lt)/DS),ks=[];for(let i=0;i<N;i++){const q=(i+.5)*DS;ks.push(clamp(Math.min(q/lt,(hold+2*lt-q)/lt))/r)}
      const sum=ks.reduce((a,b)=>a+b,0)*DS;for(let i=0;i<N;i++)ks[i]*=theta/sum;
      let h=0,x=0,y=0;for(const k of ks){const m=h+k*DS/2;x+=Math.sin(m)*DS;y+=Math.cos(m)*DS;h+=k*DS}
      const goal=side==='r'?sK+MED:sK-MED;const lead=Math.round((side==='r'?45:35)/DS)*DS;const sG=goal-y-lead;
      const p=R.pos(sG,SHIFT);const B=new Road(p.x,p.y,p.z,p.h);const turn=lead+N*DS;const uM=SHIFT+x,yE=yX(side==='r'?uM:uM);
      const y0=p.y,c0=c.y;const climb=s=>lerp(y0,c0+yE,smooth(lead+45,lead+N*DS*(side==='r'?.72:.8),s));
      for(let i=0;i<lead/DS;i++)B.push(0,climb((i+1)*DS)-climb(i*DS));ks.forEach((k,i)=>B.push(k,climb(lead+(i+1)*DS)-climb(lead+i*DS)));
      B.H[B.H.length-1]=p.h+theta;B.sM=turn;const sg=side==='r'?1:-1;const u=s=>uM+sg*(s-turn);B.u=u;
      B.sTer=turn+(side==='r'?530-uM:uM+530);B.sFree=turn+(side==='r'?660-uM:uM+680);
      while(B.len<Math.ceil(B.sFree/100)*100){const s=B.len;B.push(0,yX(u(s+DS))-yX(u(s)))}
      B.parent=R;this.addLeg(B,o,turn);B.legs[0].s1=turn+Math.max(this.legLen(o),2600);
      const E={side,sG,road:B,o,K,z:ziele(o),s0:sG-450};E.par=R;B.expt=E;B.y0=c0;K.exits.push(E);R.ex.push(E);return E};
    const a=mk('r',215,Math.PI/2,60),b=mk('l',118,Math.PI*1.5,45);
    if(a&&b)b.s0=a.sG+70;
    // querende Autobahn als eigene gerade Fläche
    const uL=b?(b.road.u(b.road.sM)):-640,uR=a?(a.road.u(a.road.sM)):640;const h=c.h+Math.PI/2;const q={x:c.x+Math.sin(h)*uL+Math.sin(c.h)*MED,z:c.z-Math.cos(h)*uL-Math.cos(c.h)*MED};
    const X=new Road(q.x,c.y+yX(uL),q.z,h);const L=Math.max(DS*2,uR-uL);for(let i=0;i<L/DS;i++)X.push(0,yX(uL+(i+1)*DS)-yX(uL+i*DS));X.quer=true;X.y0=c.y;X.u=s=>uL+s;X.L=L;K.X=X;
    const sp=R.sperr||(R.sperr=[]);const mark=(Q,b,w)=>{const p={};for(let s=0;s<b;s+=22){Q.pos(s,Q===X||s>Q.sM?MED:0,0,p);sp.push([p.x,p.z,w*w])}};for(const e of K.exits)mark(e.road,Math.min(e.road.len,e.road.sTer+60),e.road.sM?34:26);mark(X,X.len,38);
    for(const e of K.exits)e.road.sperr=sp.slice(-400);
    return K}
  ziele(a){return ziele(a)}
  exitAhead(R,s){return R.ex.filter(e=>e.sG>s).sort((a,b)=>a.sG-b.sG)[0]}
}
// Echte Tunnel an ungefähr richtiger Stelle (Kante, Lage 0..1, Spiellänge in m)
export const TUNNEL=[
 {r:'A 7',a:'HHNW',b:'Horst',f:.5,L:620,n:'Elbtunnel'},{r:'A 7',a:'HHNW',b:'Horst',f:.27,L:260,n:'Hamburger Deckel'},
 {r:'A 71',a:'Erf',b:'Suhl',f:.62,L:900,n:'Rennsteigtunnel'},{r:'A 81',a:'Weins',b:'Leon',f:.72,L:420,n:'Engelbergtunnel'},
 {r:'A 4',a:'DDN',b:'gPL4',f:.68,L:520,n:'Tunnel Königshainer Berge'},{r:'A 8',a:'Stu',b:'Ulm',f:.5,L:360,n:'Lämmerbuckeltunnel'},
 {r:'A 7',a:'Memm',b:'gAT7',f:.72,L:420,n:'Grenztunnel Füssen'},{r:'A 99',a:'MSW',b:'MW',f:.42,L:300,n:'Tunnel Aubing'},{r:'A 99',a:'MW',b:'MN',f:.40,L:300,n:'Allacher Tunnel'},
 {r:'A 38',a:'Dram',b:'Harz',f:.3,L:480,n:'Heidkopftunnel'},{r:'A 17',a:'DDW',b:'gCZ17',f:.35,L:420,n:'Tunnel Dölzschen'},{r:'A 44',a:'Wuen',b:'KasS',f:.62,L:320,n:'Tunnel Hopfenberg'},
 {r:'A 3',a:'Hild',b:'Lev',f:.6,L:200,n:'Einhausung Leverkusen'},{r:'A 73',a:'Suhl',b:'Bamb',f:.3,L:360,n:'Tunnel Eichelberg'},{r:'A 96',a:'Memm',b:'MSW',f:.86,L:280,n:'Tunnel Etterschlag'},{r:'A 111',a:'Oran',b:'Berl',f:.55,L:360,n:'Tunnel Flughafen Tegel'},
];
