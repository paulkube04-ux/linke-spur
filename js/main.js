// Start, Hauptschleife, Tageszeit und Wetter, Eingabe, Spielstand
import * as THREE from 'three';
import {Bild,STUFEN} from './bild.js';
import {U,setSky,texturenLaden} from './stoffe.js';
import {LEICHT} from './stoffe.js';
import {Welt} from './welt.js';
import {Fuhrpark} from './fuhrpark.js';
import {Partikel,Regen} from './effekte.js';
import {Klang} from './klang.js';
import {Dinge} from './dinge.js';
import {Spiel} from './spiel.js';
import {UI} from './ui.js';
import {held,holen} from './wagen.js';
import {AUTOS,FARBEN,AUFTRAEGE,werte} from './katalog.js';
import {EDGES} from '../data/netz.js';
import {pruefe} from './stand.js';
import {NI} from './nitro.js';
import {geo} from './strecke.js';
import {geistStart} from './geist.js';
import {Regler} from './regler.js';
import {clamp,lerp,damp,smooth} from './util.js';

const KEY='linkespur1',q=new URLSearchParams(location.search);
const stand0=()=>({geld:0,auto:'golf2',besitz:{golf2:{farbe:0,up:{}}},best:{euro:0,km:0},bahnen:[],fertig:[],start:{i:EDGES.findIndex(e=>e.r==='A 9'&&e.a==='Bayr')>=0?EDGES.findIndex(e=>e.r==='A 9'&&e.a==='Bayr'):0,dir:1},cfg:{}});
let sp=stand0();try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.besitz)sp={...sp,cfg:s.cfg||{},...pruefe(s)}}catch(e){}
const mobil=matchMedia('(pointer:coarse)').matches&&!matchMedia('(pointer:fine)').matches;
const canvas=document.getElementById('bild');
const R=new THREE.WebGLRenderer({canvas,antialias:false,depth:false,powerPreference:'high-performance'});R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.NoToneMapping;R.info.autoReset=false;
let gpu='';function vorschlag(){let n='';try{const g=R.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');n=x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):''}catch(e){}gpu=(n.match(/ANGLE \([^,]*, ([^,]*?)( Direct3D| OpenGL| \(0x|,|\))/)?.[1]||n).slice(0,60);if(mobil)return'niedrig';if(/swiftshader|llvmpipe/i.test(n))return'niedrig';if(/Apple M|RTX|Radeon (RX|Pro)|GTX 1[06]|GTX 9|Arc/i.test(n))return'hoch';return'mittel'}
const cfg=sp.cfg={grafik:vorschlag(),lenkung:'spur',autogas:mobil,zeit:'lauf',wetter:'lauf',musik:true,ton:.8,...sp.cfg};
// Schwache Grafikkarten bekommen einmalig die leichte Stufe, danach gilt die eigene Wahl
const schwach=/Intel|UHD|Iris|Vega|610M|Radeon\(TM\) Graphics/i.test(gpu||(vorschlag(),gpu));if(schwach&&!(cfg.leichtDa>1)){cfg.grafik='leicht';cfg.leichtDa=2;if(cfg.spar)delete cfg.spar.leicht}
if(STUFEN[q.get('g')])cfg.grafik=q.get('g');
const stufe=cfg.grafik,einfach=stufe==='leicht'||stufe==='niedrig',Q={...STUFEN[stufe]};LEICHT.an=stufe==='leicht';document.documentElement.classList.toggle('leicht',LEICHT.an||schwach);if(LEICHT.an)R.shadowMap.enabled=false;if(q.has('dpr'))Q.dpr=+q.get('dpr');

const lb=document.getElementById('ladebalken'),lt=document.getElementById('ladetext');const lade=(v,t)=>{lb.style.width=v*100+'%';if(t)lt.textContent=t;return new Promise(r=>setTimeout(r,16))};
const zeiten={tag:13.2,abend:18.35,nacht:22.6};

class App{
  constructor(){this.sp=sp;this.cfg=cfg;this.gespielt=new Set();this.I={gas:false,brems:false,nitro:false,auto:false,x:0,links:0,rechts:0,tB:false,tN:false};this.gpu=gpu;this.uhr=q.has('uhr')?+q.get('uhr'):17.6;this.regen=q.has('regen')?+q.get('regen'):0;this.regenZiel=this.regen;this.wetterT=55;this.nass=this.regen>0?1:.25;this.wolken=.45;this.wagen={};this.bild={};this.fps=60;this.langsam=0;this.weiterN=0}
  async start(){await lade(.05,'Verkehr rollt an');const[daten]=await Promise.all([holen('verkehr'),texturenLaden(LEICHT.an?2:einfach?4:12)]);await lade(.3,'Autobahn wird gebaut');
    const sc=this.sc=new THREE.Scene();this.B=new Bild(R,sc,Q);this.welt=new Welt(sc,Q);const matP=this.welt.matP;const dyn=this.B.cube?this.B.cube.texture:null;
    const sun=this.sun=new THREE.DirectionalLight();sun.castShadow=true;sun.shadow.mapSize.set(Q.shadow,Q.shadow);const e=this.schattenE=Q.shadow>2100?78:Q.shadow>1100?62:46;Object.assign(sun.shadow.camera,{left:-e,right:e,top:e,bottom:-e,near:10,far:460});sun.shadow.bias=-.0004;sun.shadow.normalBias=.035;sc.add(sun,sun.target);if(LEICHT.an)sun.castShadow=false;
    this.scheinw=new THREE.SpotLight('#fff3e0',0,120,.42,.7,1.3);sc.add(this.scheinw,this.scheinw.target);if(LEICHT.an)this.scheinw.visible=false;const bl=[0,1].map(()=>{const l=new THREE.PointLight('#2a62ff',0,42,1.6);l.userData={o:null,t:0};sc.add(l);return l});
    this.fuhr=new Fuhrpark(sc,matP,Q.verkehr*1.5+8|0,dyn,stufe==='hoch',daten);{const leer=new THREE.WebGLCubeRenderTarget(4,{type:THREE.HalfFloatType}).texture;this.B.wuerfelAn=an=>{const t=an?dyn:leer;this.fuhr.u.uDyn.value=t;this.fuhr.u.uDynOn.value=an?1:0;for(const u of this.fuhr.mats){u.uDyn.value=t;u.uDynOn.value=an?1:0}}}
    await lade(.5,'Dein Auto wird gewaschen');
    this.ui=new UI(this);this.ui.handy(mobil);this.klang=new Klang();this.klang.vol=cfg.ton;this.klang.mus=cfg.musik;
    this.S=new Spiel({scene:sc,welt:this.welt,fuhr:this.fuhr,part:new Partikel(sc),regen:new Regen(sc,einfach?600:1300),klang:this.klang,dinge:new Dinge(sc,matP),ui:this.ui,cfg,q:Q,bl,dichte:einfach?.5:1});
    await this.setzeAuto(sp.auto);await lade(.7,'Kreuze werden gelegt');this.groesse();addEventListener('resize',()=>this.groesse());this.neuStart();this.himmel(0,true);this.S.zeichne(0);this.weltFertig();this.regler=new Regler(this.B,Q,this,q.has('spar')?+q.get('spar'):cfg.spar?.[stufe]??(stufe==='hoch'?0:LEICHT.an?7:schwach?5:1));await lade(.88,'Tank voll');
    R.setRenderTarget(this.B.rt);R.compile(this.sc,this.S.cam);R.setRenderTarget(null);this.eingabe();this.ui.startbild();this.bildZeigen(.016,true);await lade(1);document.getElementById('laden').classList.add('weg');this.bereit=true;this.vor=performance.now();if(!q.has('hand'))requestAnimationFrame(t=>this.schleife(t));AUTOS.filter(a=>sp.besitz[a.k]).forEach(a=>holen(a.k).catch(()=>{}))}
  weltFertig(){let n=0;const S=this.S;do n=this.welt.update(S.J,S.R,S.p.s,S.cm,60);while(n)}
  /* ---------- Autos ---------- */
  async wagenHolen(k){if(this.wagen[k])return this.wagen[k];const a=AUTOS.find(x=>x.k===k);const h=await held(k,{plate:a.plate,text:'B LS '+(100+AUTOS.indexOf(a)*111)},this.B.cube?this.B.cube.texture:null);return this.wagen[k]=h}
  async setzeAuto(k){this.soll=k;const h=await this.wagenHolen(k);if(this.soll!==k)return;if(this.held&&this.held!==h)this.sc.remove(this.held.g);this.held=h;this.sc.add(h.g);this.lack(k);if(this.S)this.S.auto=h}
  lack(k){const h=this.wagen[k];if(!h)return;const a=AUTOS.find(x=>x.k===k),m=sp.besitz[k],f=m?FARBEN[m.farbe]:{c:a.farbe,f:a.fin};h.u.uPaint.value.set(f.c);h.u.uFin.value.set(...f.f)}
  /* ---------- Ablauf ---------- */
  neuStart(){const g=sp.start,e=EDGES[g.i],arc={e,dir:g.dir,to:g.dir>0?e.b:e.a};const S=this.S;S.setup(arc,.05,werte(sp.auto,sp.besitz[sp.auto].up),this.held);S.aktiv=false;S.p.d=S.p.t.x=1.9;S.p.lane=1;S.leer=true;S.vk=[];this.fotoBild=null;this.fotoKmh=0;this.weiterN=0;this.schonGut=0;this.lauf='menu'}
  // Rekorde getrennt nach Modus
  get rek(){return this.S.geist?'bestG':'best'}
  szene(a,k){const hoch=innerWidth<innerHeight;const schmal=innerWidth<900;if(this.lauf!=='menu')this.neuStart();this.S.orbit=a==='start'?{a:hoch?.62:.66,r:hoch?13.5:7.2,h:1.15,x:hoch?0:1.7,y:hoch?.7:.8,fov:hoch?46:36,dreh:.06}:{a:2.5,r:hoch?14:schmal?8.2:7.0,h:1.5,x:0,y:hoch?-1.6:.2,fov:hoch?50:38,dreh:0,rund:.16};this.orbitT=0;this.setzeAuto(k||sp.auto)}
  async losfahren(geist){if(geist!==undefined)this.geist=geist;this.ui.zeig(null);this.klang.start();await this.setzeAuto(sp.auto);this.neuStart();const S=this.S;S.orbit=null;S.leer=false;S.setGeist(this.geist);S.p.d=S.p.t.x=S.L[1];S.cd=S.p.d;S.p.lane=1;S.fuelle(true);if(S.geist)geistStart(S);S.start();this.lauf='fahrt';this.gespielt=new Set([S.leg.arc.e.r]);const a=AUTOS.find(x=>x.k===sp.auto);this.klang.motor(a.zyl);this.I.links=this.I.rechts=0;this.I.auto=cfg.autogas;if(!sp.gefahren&&!S.geist){sp.gefahren=1;setTimeout(()=>this.ui.melde(mobil?'Wischen = Spur wechseln':'A und D = Spur wechseln',mobil?'Gas kommt von allein. Zum Abbiegen ganz nach rechts.':'W Gas, S Bremse, Leertaste Nitro, nachtippen für mehr. Zum Abbiegen ganz nach rechts.','blau'),3000)}}
  pause(an){if(this.lauf!=='fahrt'&&this.lauf!=='pause')return;this.lauf=an?'pause':'fahrt';if(an)this.ui.pausiert();else this.ui.zuFenster();this.loslassen()}
  abbruch(){this.lauf='fahrt';this.abrechnen();this.neuStart();this.ui.startbild()}
  kamera(){this.S.modus=(this.S.modus+1)%3}
  auftraege(){return AUFTRAEGE.filter(a=>!sp.fertig.includes(a.id)).slice(0,3)}
  abrechnen(){const S=this.S,rekord=S.euro>(sp[this.rek]?.euro||0)&&S.euro>200;const fertig=this.auftraege().filter(a=>a.ok(S));sp.geld+=Math.round(S.euro-(this.schonGut||0));this.schonGut=S.euro;for(const f of fertig){sp.geld+=f.lohn;sp.fertig.push(f.id)}if(rekord)sp[this.rek]={euro:Math.round(S.euro),km:S.km};sp.bahnen=[...new Set([...sp.bahnen,...S.stat.bahnen])];this.speichern();return{rekord,fertig}}
  schluss(S){const e=this.abrechnen();this.lauf='ende';this.ui.ende(S,{...e,foto:this.fotoBild,weiter:this.weiterN<2?1000*Math.pow(3,this.weiterN):0})}
  weiter(p){sp.geld-=p;this.weiterN++;this.speichern();const S=this.S;S.ende=null;S.ts=1;S.fest=0;Object.assign(S.p,{hp:Math.max(2,S.p.hpMax-1),inv:3.5,v:30,yaw:0,nitro:1,ni:null,platt:0,vd:0});S.p.lane=clamp(S.spur(S.p.d),...S.lanes(S.p.s));if(S.geist)S.gg=S.gg.filter(o=>o.s>S.p.s+300);S.p.t.x=S.p.d;S.p.t.v=0;S.pol=[];S.ruhe=4;S.vk=S.vk.filter(o=>o.s<S.p.s-20||o.s>S.p.s+90);this.lauf='fahrt';this.ui.hud.classList.remove('weg');this.loslassen()}
  speichern(){try{localStorage.setItem(KEY,JSON.stringify(sp))}catch(e){}}
  laden(s){Object.assign(sp,s);this.speichern();this.neuStart();this.ui.startbild()}
  // Beute auch dann sichern, wenn der Tab mitten in der Flucht zugeht
  sichern(){const S=this.S;if((this.lauf!=='fahrt'&&this.lauf!=='pause')||!S.aktiv)return this.speichern();sp.geld+=Math.round(S.euro-(this.schonGut||0));this.schonGut=S.euro;sp.bahnen=[...new Set([...sp.bahnen,...S.stat.bahnen])];const r=this.rek,alt=sp[r];if(S.euro>(alt?.euro||0)&&S.euro>200)sp[r]={euro:Math.round(S.euro),km:S.km};this.speichern();sp[r]=alt}
  tagNacht(){cfg.zeit=this.uhr>19.5||this.uhr<5.5?'tag':'nacht';this.speichern();this.anwenden('zeit');this.ui.melde(cfg.zeit==='tag'?'Tag':'Nacht','','blau')}
  grafikNeu(){return cfg.grafik!==stufe}
  anwenden(k){if(k==='musik')this.klang.mus=cfg.musik;if(k==='ton')this.klang.vol=cfg.ton;if(k==='autogas')this.I.auto=cfg.autogas;if(k==='zeit'&&cfg.zeit!=='lauf'){this.uhr=zeiten[cfg.zeit];this.himmel(0,true)}if(k==='wetter'){this.wetterT=0}}
  klick(){this.klang.fx('klick')}jubel(){this.klang.fx('item')}
  loslassen(){const I=this.I;I.gas=I.brems=I.nitro=I.tB=false;I.nTap=0;I.x=0;I.links=I.rechts=0;this.tasten?.clear();this.klang.gear=1}
  /* ---------- Eingabe ---------- */
  eingabe(){const I=this.I,T=this.tasten=new Set();const lenk=()=>{I.x=(T.has('KeyD')||T.has('ArrowRight')?1:0)-(T.has('KeyA')||T.has('ArrowLeft')?1:0)};
    addEventListener('keydown',e=>{if(/^(INPUT|TEXTAREA)$/.test(e.target.tagName))return;const c=e.code;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(c))e.preventDefault();if(c==='KeyP'||c==='Escape'){if(!e.repeat){if(this.lauf==='pause')this.pause(false);else this.pause(true)}return}
      if(this.lauf!=='fahrt'){if((c==='Enter'||c==='Space')&&!e.repeat&&document.activeElement===document.body){if(this.lauf==='ende'){this.ui.zuFenster();this.losfahren()}else if(this.lauf==='menu'&&!this.ui.f&&this.ui.seite)this.losfahren(false)}return}
      if((c==='Space'||c==='ShiftLeft'||c==='ShiftRight')&&!e.repeat)I.nTap=(I.nTap||0)+1;if(c==='KeyC'&&!e.repeat)this.kamera();if(c==='KeyN'&&!e.repeat)this.tagNacht();if(c==='KeyH'&&!e.repeat)this.klang.fx('hupe');if(!e.repeat){if(c==='KeyA'||c==='ArrowLeft'){I.links++;this.haltT=.30}if(c==='KeyD'||c==='ArrowRight'){I.rechts++;this.haltT=.30}}T.add(c);lenk()});
    addEventListener('keyup',e=>{T.delete(e.code);lenk()});addEventListener('blur',()=>{T.clear();lenk();if(this.lauf==='fahrt'&&!this.S.ende)this.pause(true)});addEventListener('pagehide',()=>this.sichern());document.addEventListener('visibilitychange',()=>{if(document.hidden)this.sichern();if(document.hidden&&this.lauf==='fahrt'&&!this.S.ende)this.pause(true)});
    // Wischen
    const F=new Map();canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;if(!mobil)this.ui.handy(true);this.I.auto=true;F.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId)}catch(_){}});
    canvas.addEventListener('pointermove',e=>{const f=F.get(e.pointerId);if(!f||this.lauf!=='fahrt')return;const dx=e.clientX-f.x,dy=e.clientY-f.y,w=Math.max(26,Math.min(innerWidth,innerHeight)*.075);if(Math.abs(dx)>w&&Math.abs(dx)>Math.abs(dy)){dx>0?I.rechts++:I.links++;f.x=e.clientX;f.y=e.clientY}else if(dy<-w*1.5&&Math.abs(dy)>Math.abs(dx)){I.nTap=(I.nTap||0)+1;f.y=e.clientY;f.x=e.clientX}else if(dy>w*1.3&&dy>Math.abs(dx))f.br=true});
    const weg=e=>F.delete(e.pointerId);canvas.addEventListener('pointerup',weg);canvas.addEventListener('pointercancel',weg);this.finger=F;
    document.addEventListener('touchmove',e=>{if(e.target===canvas)e.preventDefault()},{passive:false})}
  lesen(dt){const I=this.I,T=this.tasten;I.gas=T.has('KeyW')||T.has('ArrowUp');I.brems=T.has('KeyS')||T.has('ArrowDown')||I.tB||[...this.finger.values()].some(f=>f.br);I.nitro=T.has('Space')||T.has('ShiftLeft')||T.has('ShiftRight');
    if(cfg.lenkung==='spur'&&I.x){this.haltT-=dt;if(this.haltT<0){this.haltT=.26;I.x<0?I.links++:I.rechts++}}}
  /* ---------- Himmel und Wetter ---------- */
  himmel(dt,sofort){if(cfg.zeit==='lauf'){if(this.lauf!=='pause')this.uhr=(this.uhr+dt/48)%24;/* Nachts läuft die Zeit etwas schneller */if(this.uhr>22||this.uhr<4.5)this.uhr=(this.uhr+dt/60)%24}else this.uhr=zeiten[cfg.zeit]??this.uhr;
    this.wetterT-=dt;if(this.wetterT<0){this.wetterT=60+Math.random()*80;this.regenZiel=cfg.wetter==='regen'?.85:cfg.wetter==='klar'?0:this.regenZiel>.05?0:Math.random()<.6?.45+Math.random()*.55:0;this.wolkenZiel=Math.random()*.7+.15}if(q.has('regen'))this.regenZiel=+q.get('regen');
    this.regen=sofort?this.regenZiel:damp(this.regen,this.regenZiel,.16,dt);this.wolken=damp(this.wolken,Math.max(this.wolkenZiel??.45,this.regen*.9),.1,dt);this.nass=sofort?Math.max(this.nass,this.regen):this.regen>.1?damp(this.nass,1,.14,dt):damp(this.nass,.22,.016,dt);
    const h=this.uhr,[lg,lf]=this.S.ortFrac(),l=geo(lg.arc,lf);const dek=.18,br=l[1]*Math.PI/180,st=(h-13)/12*Math.PI;const el=Math.asin(Math.sin(br)*Math.sin(dek)+Math.cos(br)*Math.cos(dek)*Math.cos(st))*180/Math.PI,az=Math.PI+Math.atan2(Math.sin(st),Math.cos(st)*Math.sin(br)-Math.tan(dek)*Math.cos(br));
    const s=this.sky=setSky(el,az,this.regen,this.wolken);U.uWet.value=this.nass;const la=l[1];U.uAlp.value=damp(U.uAlp.value,smooth(48.6,47.7,la),sofort?99:.2,dt||1);U.uHill.value=damp(U.uHill.value,la>53?.12:la>52?.25:la>50.8?.6:.7,sofort?99:.2,dt||1);
    const sig=Math.round(el*2.5)+'|'+Math.round(this.regen*8)+'|'+Math.round(this.wolken*5);this.envT=(this.envT||0)-dt;if(sofort||sig!==this.sig&&this.envT<0){this.sig=sig;this.envT=2.5;this.B.env(sofort)}return s}
  licht(){const S=this.S,p=S.p,q=S.R.pos(p.s,p.d,0,{}),sun=this.sun,tu=S.tunnel||0;if(LEICHT.an)S.bl.forEach((l,i)=>U[i?"uBl1":"uBl0"].value.set(l.position.x,l.position.y,l.position.z,l.intensity));sun.color.copy(U.uSunCol.value);sun.intensity=1.12;const v=S.aktiv?26:4;const g=this.schattenE*2/sun.shadow.mapSize.x*6;const tx=Math.round((q.x+Math.sin(q.h)*v)/g)*g,tz=Math.round((q.z-Math.cos(q.h)*v)/g)*g;sun.target.position.set(tx,q.y,tz);sun.position.copy(sun.target.position).addScaledVector(U.uSun.value,220);sun.updateMatrixWorld();sun.target.updateMatrixWorld();
    const n=Math.max(U.uNight.value,tu*.5),L=this.scheinw,h=q.h+p.yaw;L.intensity=n*260;L.position.set(q.x+Math.sin(h)*1.6,q.y+.75,q.z-Math.cos(h)*1.6);L.target.position.set(q.x+Math.sin(h)*40,q.y+.2,q.z-Math.cos(h)*40);L.updateMatrixWorld();L.target.updateMatrixWorld()}
  schattenGroesse(n){const s=this.sun.shadow;if(s.mapSize.x===n)return;s.mapSize.set(n,n);s.map?.dispose();s.map=null}
  merke(s){(cfg.spar??={})[stufe]=s;this.speichern()}
  groesse(){const w=innerWidth,h=innerHeight;this.B.scale=this.regler?.scale??1;this.B.size(w,h);const c=this.S.cam;c.aspect=w/h;c.updateProjectionMatrix();const f=this.B.fin.uniforms.mirR.value;const hoch=h>w;const mw=hoch?.42:Math.min(.26,.26*(1.7/(w/h))**.5),mh=mw*(w/h)*.3;f.set(.5-mw/2,1-mh-(hoch?.16:.028),mw,mh)}
  bildZeigen(dt,erst){const S=this.S,s=this.sky,f=this.B.fin.uniforms,p=S.p,akt=S.aktiv;const tu=S.tunnel||0;const v=akt?clamp(p.v/85):0;f.exp_.value=lerp(s.exp,Math.min(s.exp,1.25)*1.35,tu);f.speed.value=damp(f.speed.value,v*v*(S.modus===2?.7:1),6,dt);f.nitro.value=damp(f.nitro.value,S.nitroAn&&akt?NI[p.ni.l].bild:0,S.nitroAn?9:5,dt);if(S.nitroAn)f.nf.value.setRGB(...NI[p.ni.l].f);f.welle.value=akt?clamp(S.welle??1):1;f.stoss.value=akt?S.stoss||0:0;f.rain.value=this.regen*(1-tu);f.hit.value=S.hit*S.hit;f.gray.value=S.ende&&akt?smooth(.6,3,S.ende.t)*.7:0;
    R.info.reset();const spiegel=akt&&!S.orbit&&this.lauf!=='ende';this.B.render({cam:S.cam,pt:S.pt,n:S.nrm,car:this.held.g,mirror:spiegel?S.mir:null,allFaces:!!erst});
    if(this.fotoWunsch){const k=this.fotoWunsch;this.fotoWunsch=0;if(k>=this.fotoKmh){this.fotoKmh=k;this.blitzfoto(k)}}}
  blitzfoto(k){try{const c=document.createElement('canvas'),W=640,H=360;c.width=W;c.height=H;const x=c.getContext('2d'),a=canvas.width/canvas.height,w=a>W/H?canvas.height*W/H:canvas.width,h=w*H/W;x.filter='grayscale(1) contrast(1.35) brightness(1.25)';x.drawImage(canvas,(canvas.width-w)/2,(canvas.height-h)*.72,w,h,0,0,W,H);x.filter='none';x.fillStyle='rgba(0,0,0,.72)';x.fillRect(0,H-46,W,46);x.fillStyle='#fff';x.font='700 26px "Barlow Semi Condensed",Arial';x.fillText(`${k} km/h  erlaubt 120  ${this.S.leg.arc.e.r}  ${String(this.uhr|0).padStart(2,'0')}:${String((this.uhr%1)*60|0).padStart(2,'0')} Uhr`,16,H-15);this.fotoBild=c.toDataURL('image/jpeg',.85)}catch(e){}}
  schritt(dt){const S=this.S;this.schonGut=S.aktiv?this.schonGut:0;if(this.lauf!=='pause'){this.lesen(dt);U.uTime.value+=dt;U.uWP.value.x-=dt*.011;U.uWP.value.y-=dt*.006;
      if(S.orbit&&!S.aktiv){this.orbitT+=dt;const o=S.orbit;o.a0??=o.a;o.a=o.a0+(o.rund?this.orbitT*o.rund:Math.sin(this.orbitT*o.dreh)*.3)}
      this.himmel(dt);const n=Math.max(1,Math.ceil(dt/.022));for(let i=0;i<n;i++)S.update(dt/n,this.I);this.licht();this.welt.update(S.J,S.R,S.p.s,S.cm,S.aktiv?2.5:6);this.welt.tick(dt);S.regen.step(dt,this.regen*(1-(S.tunnel||0)),S.cv)}
    const p=S.p,a=S.aktiv;this.klang.tick({dt,v:a?p.v:0,vmax:p.vm||60,gas:a&&(this.I.gas||this.I.auto||S.nitroAn)&&!S.ende,squeal:a?S.squeal:0,wet:this.nass*(this.regen>.1?1:.4),nitro:S.nitroAn&&a?NI[p.ni.l].bild:0,siren:a?clamp(1-S.nah/110)*(S.pol.some(o=>!o.wreck)?1:0):0,pan:S.pan,dead:!!S.ende||!a,tun:(S.tunnel||0)>.5,pause:this.lauf==='pause'||this.lauf==='ende',lv:S.sterne,dop:1});
    if(this.lauf==='fahrt')this.ui.tick(S,dt)}
  schleife(t){requestAnimationFrame(t=>this.schleife(t));const roh=(t-this.vor)/1000;this.vor=t;const dt=clamp(roh,.001,.06);this.schritt(dt);this.bildZeigen(dt);
    this.regler.tick(roh)}
}
const app=new App();window.spiel=app;
app.start().catch(e=>{console.error(e);lt.textContent='Das Spiel konnte nicht starten. Lade die Seite neu oder nimm einen aktuellen Browser.'});
