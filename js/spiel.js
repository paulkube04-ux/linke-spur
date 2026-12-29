// Spiellogik: Fahrphysik, Verkehr, Polizei, Extras, Kamera
import * as THREE from 'three';
import {Reise,LANES,LANE,SHIFT,MED,EDGE_R,EDGE_L,geo,node,VORAUS} from './strecke.js';
import {TYPEN,LACK} from './fuhrpark.js';
import {U} from './stoffe.js';
import {clamp,lerp,smooth,damp,rand,pick,chance,Spring,noise2} from './util.js';

const KMH=3.6,OPP=d=>-17-d;
const oF={},oP={},oQ={},V3=new THREE.Vector3();
import {NI,MIN,tippen,Flamme} from './nitro.js';
import {MITTE,GSPUR,vs,geistStart,geistVerkehr,raeumen,frontal,wrackRand} from './geist.js';
export const EXTRAS={nitro:'Lachgas',magnet:'Münzmagnet',schild:'Schutzschild',gasse:'Rettungsgasse',werk:'Pannenhilfe'};
export class Spiel{
  constructor(c){Object.assign(this,c);this.cam=new THREE.PerspectiveCamera(60,1,.25,6000);this.mir=new THREE.PerspectiveCamera(24,420/126,.5,900);this.aktiv=false;this.cm={x:0,y:0,z:0};this.modus=0;this.nrm=new THREE.Vector3(0,1,0);this.pt=new THREE.Vector3();this.cv=new THREE.Vector3();this.lastCam=new THREE.Vector3();this.shake=0;this.cd=0;this.fov=60;this.zeit=0;this.setGeist(false)}
  // Geisterfahrer: M ist die Mitte der befahrenen Fahrbahn, L sind ihre Spuren
  setGeist(an){this.geist=!!an;this.M=an?MITTE:0;this.L=an?GSPUR:LANES;this.gg=[]}
  lanes(s,R=this.R){return this.geist?[0,2]:R.lanes(s)}
  setup(arc,f,werte,auto){this.setGeist(false);this.welt.reset();this.J=new Reise(arc,f);this.R=this.J.R;this.auto=auto;this.W=werte;const J=this.J,add=J.addLeg.bind(J);J.addLeg=(R,a,s0)=>{const l=add(R,a,s0);this.blitzer(R,l);return l};for(const l of this.R.legs)this.blitzer(this.R,l);
    this.p={s:160,d:LANES[2],lane:2,v:0,vd:0,t:new Spring(LANES[2],6,.86),roll:new Spring(0,11,.42),nick:new Spring(0,9,.45),yaw:0,spin:0,hp:werte.hp,hpMax:werte.hp,nitro:.5,inv:0,platt:0,lenk:0,rauch:0,seitLane:9,drift:0};
    this.vk=[];this.gg=[];this.pol=[];this.it=[];this.sperren=[];this.eff={magnet:0,schild:0,gasse:0};this.heat=1;this.sterne=1;this.fest=0;this.km=0;this.zeit=0;this.euro=0;this.serie=0;this.serieT=0;this.stat={knapp:0,wechsel:0,schrott:0,blitz:0,grenzen:0,vmax:0,bahnen:new Set([arc.e.r])};
    this.nItem=420;this.nSperre=1500;this.nNagel=900;this.ruhe=0;this.polT=2.5;this.ende=null;this.ts=1;this.hit=0;this.blitz=0;this.gasseT=0;this.hupT=0;this.sperreOffen=null;this.nitroAn=false;this.vorsprung=0;this.welle=1;this.stoss=0;this.kreuzHint=null;this.squeal=0;
    this.fuelle(true);const o=this.R.pos(this.p.s,this.p.d);this.lastCam.set(o.x,o.y,o.z)}
  blitzer(R,l){R.blitz=R.blitz||[];if(chance(.6)){const s=Math.round(lerp(l.s0+1250,l.s1-1250,Math.random()));if(l.s1-l.s0>3000&&s>200&&!R.tun.some(t=>s>t.a-150&&s<t.b+60))R.blitz.push({s})}}
  start(){this.aktiv=true;this.p.v=22;for(let i=0;i<1;i++)this.polizei(-75);if(this.geist)this.ui.melde('Geisterfahrer!','Alles kommt dir entgegen. Weich aus und bleib über 110.','rot');else this.ui.melde('Polizei! Gib Gas!','Bleib über 110, sonst kriegen sie dich.','rot')}
  get leg(){return this.J.legAt(this.R,this.p.s)}
  ortFrac(){const l=this.leg;return[l,clamp((this.p.s-l.s0)/(l.s1-l.s0))]}

  /* ---------- Verkehr ---------- */
  auto_(s,lane,R=this.R){const x=Math.random();const typ=lane===2&&x<.46?pick(['lkw0','lkw1','lkw2']):x<.10?'van':lane===0?pick(['m4','p911','s3','golf8','range','v60','gt86','passat']):pick(['corsa','p208','golf8','golf2','s3','passat','v60','gt86','range','corsa','p208','v60']);const T=TYPEN[typ];
    const v0=T.lkw?rand(22,24.5):lane===0?rand(38,50):lane===1?rand(31,38):rand(26,32);return{typ,L:T.L,W:T.W,R,s,lane,d:LANES[lane],t:new Spring(LANES[lane],2.6,1),v:v0,v0,paint:pick(LACK),bl:0,br:0,yaw:0,roll:0,spin:rand(9),art:'verkehr',cd:rand(1,6),gone:false}}
  fuelle(erst){const p=this.p,R=this.R,far=this.q.far-90;const soll=Math.round(lerp(.45,1,clamp(this.km/14+(erst?0:.1)))*this.q.verkehr*(this.geist?.5:1));const mine=this.vk.filter(o=>o.R===R&&o.art==='verkehr');let n=mine.length;
    if(!this.sperreOffen&&!this.leer)for(let k=0;k<(erst?60:3)&&n<soll;k++){const s=erst?p.s+rand(110,far):p.s+rand(far-160,far);if(R.sM&&s<R.sM+90)continue;const lane=pick([0,1,1,2,2,2]);if(this.vk.some(o=>o.R===R&&o.lane===lane&&Math.abs(o.s-s)<(o.L+16)/2+22))continue;
      const nah=new Set(this.vk.filter(o=>o.R===R&&Math.abs(o.s-s)<26&&o.lane<3).map(o=>o.lane));nah.add(lane);if(nah.size>2)continue;this.vk.push(this.auto_(s,lane));n++}
    if(!erst&&!this.leer&&chance(.002)&&!this.sperreOffen){const s=p.s+far;if(!R.ex.some(e=>s>e.s0-120&&s<e.sG+300)&&!(R.sM&&s<R.sM+200)&&!R.tun.some(t=>s>t.a-20&&s<t.b+20)){const o=this.auto_(s,2);o.lane=3;o.d=LANES[3]+.3;o.t.x=o.d;o.v=o.v0=0;o.panne=true;this.vk.push(o)}}
    // Gegenverkehr
    if(!this.geist&&!(R.sM&&p.s<R.sM))for(let k=0;k<(erst?14:1)&&this.gg.length<this.q.verkehr*.45;k++){const s=erst?p.s+rand(60,far):p.s+rand(far-120,far);if(R.sM&&s<R.sM+20)continue;const lane=pick([0,1,1,2,2]);if(this.gg.some(o=>o.lane===lane&&Math.abs(o.s-s)<34))continue;const o=this.auto_(s,lane);o.d=OPP(LANES[lane]);o.art='gegen';this.gg.push(o)}}
  verkehr(dt){const p=this.p,R=this.R;const L=this.vk;
    for(const o of L){if(o.wreck){this.wrack(o,dt);continue}if(o.art==='sperre')continue;
      let v0=o.v0,gap=1e9,lv=0;for(const x of L){if(x===o||x.R!==o.R)continue;const ds=x.s-o.s;if(ds>0&&ds<140&&Math.abs(x.d-o.d)<2.1){const g=ds-(x.L+o.L)/2;if(g<gap){gap=g;lv=x.v}}}
      if(o.R===R){const ds=p.s-o.s;if(ds>0&&ds<90&&Math.abs(p.d-o.d)<1.8){const g=ds-(4.5+o.L)/2;if(g<gap){gap=g;lv=p.v}}}
      let a=1.6*(1-Math.pow(o.v/Math.max(v0,1),4));if(gap<1e8){const ss=3+o.v*1.05+o.v*(o.v-lv)/(2*Math.sqrt(1.6*3.2));a-=1.6*Math.pow(Math.max(ss,0)/Math.max(gap,.6),2)}a=clamp(a,-8,2);if(!o.panne){o.v=Math.max(0,o.v+a*dt)}o.brk=a<-1.4;o.s+=o.v*dt;
      // Spurwechsel mit Blinker
      o.cd-=dt;if(o.wl!==undefined){o.wt-=dt;if(o.wt<0&&!o.wd){o.lane=o.wl;o.wd=1}if(o.wd&&Math.abs(o.d-LANES[o.wl])<.25){o.wl=undefined;o.wd=0;o.cd=rand(3,9);o.bl=o.br=0}}
      else if(o.cd<0&&!o.panne&&!this.eff.gasse&&!this.sperreOffen){o.cd=rand(.6,2);const lkw=TYPEN[o.typ].lkw;const slow=gap<42&&lv<o.v0-2.5;let to=-1;if(slow&&o.lane>(lkw?1:0))to=o.lane-1;else if(!slow&&o.lane<2&&chance(.22))to=o.lane+1;
        if(to>=0&&!(o.R.sM&&o.s<o.R.sM+80)&&!L.some(x=>x!==o&&x.R===o.R&&Math.abs(x.s-o.s)<(x.L+o.L)/2+16&&(x.lane===to||x.wl===to))){const ds=o.s-p.s;const close=o.R===R&&ds>-25&&ds<Math.max(38,(p.v-o.v)*2.6);if(!close||(ds>30&&chance(.25))){o.wl=to;o.wt=1.25;o.wd=0;to<o.lane?o.bl=1:o.br=1}}}
      let td=o.panne?o.d:LANES[o.lane];if(this.eff.gasse>0&&o.R===R&&!o.panne){const f=o.s-p.s;if(f>-30&&f<360)td=o.lane===0?-5.35:o.lane===1?3.35:7.1}
      const od=o.d;o.d=o.t.step(td,dt);const vd=(o.d-od)/Math.max(dt,1e-3);o.yaw=Math.atan2(vd,Math.max(o.v,6));o.roll=clamp(vd*.012,-.05,.05);o.spin+=o.v*dt}
    // Nähe-Bonus
    for(const o of L)if(o.R===R&&!o.wreck){const ds=p.s-o.s,was=o.pds??-1;if(was<0&&ds>=0){const g=Math.abs(p.d-o.d)-(o.W+1.85)/2;const eng=o.engT!==undefined&&this.zeit-o.engT<3?o.eng:9;if((g<1.05&&g>-.1||eng<1.15)&&p.v-o.v>5&&!this.ende){const haar=g<.5||eng<.6;this.serie++;this.serieT=3.2;this.stat.knapp++;const b=Math.round((haar?60:30)*Math.min(8,1+(this.serie-1)*.5)/5)*5;this.geld(b);p.nitro=Math.min(1,p.nitro+(haar?.13:.08));this.klang.fx('knapp');this.ui.pop((haar?'Haarscharf! +':'Knapp! +')+b+' €'+(this.serie>1?'  ×'+this.serie:''));if(chance(.35))setTimeout(()=>this.klang.fx('hupe',TYPEN[o.typ].lkw?.55:1),120)}}o.pds=ds}
    this.vk=L.filter(o=>{const near=o.R===R;const ds=o.s-p.s;if(near)return ds>-230&&ds<this.q.far+300;const q=o.R.pos(o.s,o.d,0,oQ);return Math.hypot(q.x-this.cm.x,q.z-this.cm.z)<620&&o.s<o.R.len-10});
    if(this.geist)return geistVerkehr(this,dt);
    for(const o of this.gg){o.s-=o.v*dt;o.spin+=o.v*dt}this.gg=this.gg.filter(o=>o.R===R&&o.s>p.s-200&&o.s>(R.sM||0)+4)}
  wrack(o,dt){const w=o.wreck;w.t+=dt;o.v=Math.max(0,o.v-(8+w.t*2)*dt);o.s+=o.v*(o.rw||1)*dt;o.d+=w.vd*dt;w.vd*=Math.exp(-1.4*dt);o.yaw+=w.yv*dt;w.yv*=Math.exp(-(o.v<3?6:.9)*dt);if(o.v<1)w.yv=0;const[lo,hi]=wrackRand(o);if(o.d<lo||o.d>hi){o.d=clamp(o.d,lo,hi);if(Math.abs(w.vd)>1.5)this.funkeAn(o,8);w.vd*=-.35;w.yv*=.6}o.t.x=o.d;o.t.v=0;o.bl=o.br=1;
    if(o.v>4&&chance(dt*22)){const q=o.R.pos(o.s,o.d,.4,oQ);this.part.add(q.x,q.y,q.z,0,1,0,1.2,1.1,[.35,.35,.36],.45,{grow:4,drag:1,sp:.3})}}
  funkeAn(o,n){const q=o.R.pos(o.s,o.d,.5,oQ);this.part.funken(q.x,q.y,q.z,Math.sin(q.h)*o.v*.8,1,-Math.cos(q.h)*o.v*.8,n)}

  /* ---------- Polizei ---------- */
  polizei(ds=-130){const p=this.p;if(this.R.sM&&p.s<this.R.sM+30)return;const s=p.s+ds;const lane=pick([0,1,2]);const o={typ:this.sterne>=4?pick(['pol1','pol2']):pick(['pol0','pol1']),L:4.7,W:1.86,R:this.R,s,lane,d:this.L[lane],t:new Spring(this.L[lane],3.6,.9),v:p.v+6,paint:LACK[0],bl:0,br:0,yaw:0,roll:0,spin:0,art:'polizei',i:this.pol.length,z:'jagd',at:rand(5,9),ph:rand(9),alt:0};this.pol.push(o);return o}
  polizeiTick(dt){const p=this.p,R=this.R,st=this.sterne;if(this.ruhe>0){this.ruhe-=dt;if(this.ruhe<=0&&!this.ende)this.ui.melde('Neue Streife im Anmarsch','','rot')}
    const soll=this.ruhe>0?0:[0,1,2,3,3,4][st];this.polT-=dt;const live=this.pol.filter(o=>!o.wreck&&o.R===R);if(live.length<soll&&this.polT<0&&!(R.sM&&p.s<R.sM+30)){this.polizei(-rand(120,170));this.polT=rand(3.5,7)}
    let nah=0,nd=1e9,pan=0;
    this.pol.forEach((o,ix)=>{o.alt+=dt;if(o.wreck){this.wrack(o,dt);return}
      const ds=o.s-p.s,same=o.R===R;const rank=live.indexOf(o);
      const vmaxP=Math.min(60+st*8,p.vm*1.05+2);let td=o.d,tv=o.v;
      if(!same){tv=42;td=this.L[o.lane]}
      else{if(this.nitroAn&&o.z==='ramme'&&o.st===undefined){o.z='jagd';o.at=rand(3,6)}const gap=o.z==='ramme'?0:-(11+Math.max(0,rank)*9)-this.vorsprung;tv=p.v+clamp((gap-ds)*.42,-16,st*2.2+7);tv=Math.min(tv,Math.max(vmaxP,28));if(this.ende)tv=o.v*.0+Math.max(0,Math.min(o.v,Math.sqrt(Math.max(0,(-7-ix*5-ds))*14)));
        // freie Spur suchen
        const frei=l=>{let m=1e9;for(const x of this.vk)if(x.R===o.R&&x!==o){const g=x.s-o.s;if(g>-7&&g<75&&Math.abs(x.d-this.L[l])<2.2){const q=g-(x.L+o.L)/2;const ttc=q/Math.max(.1,o.v-vs(x));if(ttc<m)m=ttc}}if(this.geist)for(const x of this.gg){const g=x.s-o.s;if(g>-7&&g<260&&Math.abs(x.d-this.L[l])<2.2)m=Math.min(m,(g-(x.L+o.L)/2)/Math.max(.1,o.v+x.v))}for(const x of this.pol)if(x!==o&&x.R===o.R&&!x.wreck){const g=x.s-o.s;if(Math.abs(g)<6.5&&Math.abs(x.d-this.L[l])<2)m=0}return m};
        const[a,b]=this.lanes(o.s,R);const lim=l=>l>=a&&l<=Math.max(b,2);
        if(o.z==='jagd'){let best=o.lane,bs=-1e9;for(let l=0;l<4;l++)if(lim(l)){const t=Math.min(frei(l),4);const want=rank===0?p.lane:rank===1?(p.lane>0?p.lane-1:p.lane+1):rank===2?p.lane+1:1;const sc=t*3-Math.abs(l-want)*1.2-Math.abs(l-o.lane)*1.3-(l===3?1.5:0);if(sc>bs){bs=sc;best=l}}
          if(best!==o.lane&&(o.lc||0)<=0){o.lane=best;o.lc=.55}o.lc=(o.lc||0)-dt;td=this.L[o.lane];if(frei(o.lane)<1.0)tv=Math.min(tv,o.v-14*dt*8);
          o.at-=dt*(ds>-45?1:.2);if(o.at<0&&ds>-40&&!this.ende&&st>=2&&!this.pol.some(x=>x.z==='ramme')&&!(R.sM&&p.s<R.sM+60)){const side=[p.lane-1,p.lane+1].filter(l=>l>=a&&l<=b&&frei(l)>2);if(side.length){o.z='ramme';o.lane=pick(side);o.zt=0;o.seite=o.lane<p.lane?-1:1}else o.at=1}
          if(ds>4&&!this.ende)tv=Math.min(tv,p.v-5)}
        else if(o.z==='ramme'){o.zt+=dt;td=this.L[o.lane];if(frei(o.lane)<.7&&o.st===undefined){o.z='jagd';o.at=rand(3,6)}
          if(o.st===undefined&&Math.abs(ds)<2.6){if(Math.abs(p.lane-o.lane)!==1){o.lane=clamp(p.lane-o.seite*-1,a,b);if(o.lane===p.lane)o.z='jagd'}else{o.st=.62;o.ld=p.d;this.ui.warnung(o.d<p.d?-1:1);this.klang.fx('hupe',1.3)}}
          if(o.st!==undefined){o.st-=dt;if(o.st<0){td=o.ld+(o.ld>o.d?.4:-.4)*0;o.t.w=8.5;o.d2=true;if(o.st<-.75){o.z='jagd';o.st=undefined;o.t.w=3.6;o.at=rand(5,10)-st*.7;if(!o.traf&&chance(.55)){this.schrott(o,'Ins Leere gerammt! +')}o.traf=false;o.lane=this.spur(o.d)}}}
          if(o.zt>6){o.z='jagd';o.st=undefined;o.t.w=3.6;o.at=rand(3,7)}}
        const ad=Math.abs(ds);if(ad<nd){nd=ad;pan=clamp((o.d-p.d)/6)}if(ds>-26&&ds<9)nah++}
      o.v+=clamp(tv-o.v,-13*dt,(this.nitroAn&&ds>-90?3:9+st)*dt);o.v=Math.max(0,o.v);const os=o.s;o.s+=o.v*dt;const od=o.d;o.d=o.t.step(td,dt);o.yaw=Math.atan2((o.d-od)/dt,Math.max(o.v,8));o.roll=clamp((o.d-od)/dt*.014,-.07,.07);o.spin+=o.v*dt;o.brk=tv<o.v-1;
      // Abzweige: Verfolger folgen nur, wenn sie rechtzeitig reagieren
      for(const e of o.R.ex)if(os<e.sG&&o.s>=e.sG&&R===e.road&&o.folgt){o.R=e.road;o.s-=e.sG;o.d-=SHIFT;o.t.x=o.d;o.lane=2}
      // Zusammenstoß mit Verkehr
      if(o.R===R)for(const x of this.vk)if(x.R===o.R&&!x.wreck&&x.art==='verkehr'&&Math.abs(x.s-o.s)<(x.L+o.L)/2-.3&&Math.abs(x.d-o.d)<(x.W+o.W)/2-.25&&o.v-x.v>4){x.wreck={vd:rand(-2,2),yv:rand(-1.5,1.5),t:0};x.v+=6;this.schrott(o,'Streifenwagen geschrottet! +');break}});
    this.pol=this.pol.filter(o=>{const q=o.R.pos(o.s,o.d,0,oQ);const far=Math.hypot(q.x-this.cm.x,q.z-this.cm.z);return o.R===R?(o.s-p.s>-420&&!(o.wreck&&o.s-p.s<-200)):far<500&&o.s<o.R.len-10});
    // Festnahme
    const slow=smooth(33,14,p.v);if(!this.ende&&p.inv<=0){if(nah&&slow>0)this.fest+=dt*slow*(.38+.14*nah);else this.fest-=dt*.28;this.fest=clamp(this.fest);if(this.fest>=1)this.aus('fest')}
    this.nah=nd;this.pan=pan;
    // Fahndungsstufe steigt mit der Zeit
    if(!this.ende){const o=this.sterne;if(this.ruhe<=0)this.heat+=dt*.020;this.sterne=clamp(Math.floor(this.heat),1,5);if(this.sterne>o){this.klang.fx('stern');this.ui.melde('Fahndungsstufe '+this.sterne,['','','Mehr Streifen, Nagelbänder möglich','Achtung, Straßensperren','Der Hubschrauber ist da','Großfahndung!'][this.sterne],'rot')}}}
  spur(d){let b=0;for(let i=1;i<4;i++)if(Math.abs(this.L[i]-d)<Math.abs(this.L[b]-d))b=i;return b}
  schrott(o,t){o.wreck={vd:rand(-3,3),yv:rand(-3.5,3.5),t:0};o.z='jagd';o.st=undefined;this.stat.schrott++;this.geld(250);this.ui.pop(t+'250 €');this.klang.fx('crash',.7);this.funkeAn(o,18)}
  /* Straßensperren und Nagelbänder */
  // Nächstes Hindernis mit gesperrten und freien Spuren, für Warntafel und Zeichen über der Straße
  hindernis(){if(!this.aktiv||this.ende)return null;const p=this.p,l=[];for(const n of this.sperren)if(!n.weg&&n.R===this.R&&n.s>p.s)l.push({s:n.s,zu:[n.l0,n.l1],frei:[0,1,2].filter(i=>i!==n.l0&&i!==n.l1),nagel:1});
    const o=this.sperreOffen;if(o&&o.s>p.s&&(!o.R||o.R===this.R))l.push({s:o.s,zu:[0,1,2,3].filter(i=>!o.frei.includes(i)),frei:o.frei});return l.sort((a,b)=>a.s-b.s)[0]||null}
  hindernisse(dt){const p=this.p,R=this.R,far=640;const ok=s=>!R.ex.some(e=>s>e.s0-160&&s<e.sG+420)&&!(R.sM&&s<R.sFree+150)&&!R.tun.some(t=>s>t.a-60&&s<t.b+60)&&R.kz.every(k=>Math.abs(k.sK-s)>560)&&!R.legs.some(l=>Math.abs(l.s1-s)<500);
    this.nSperre-=p.v*dt;this.nNagel-=p.v*dt;const s=p.s+far;
    if(this.sterne>=3&&this.nSperre<0&&this.ruhe<=0&&!this.sperreOffen&&ok(s)){this.nSperre=rand(2400,3800)-this.sterne*150;const n=this.sterne>=5||this.geist?1:2,fr=new Set();const g=pick([0,1,2]);fr.add(g);if(n>1)fr.add(g===2?3:g+1);const el=[];for(let l=0;l<4;l++)if(!fr.has(l)){const o={typ:pick(['pol0','pol1']),L:4.4,W:3.2,R,s:s+rand(-1,1),lane:l,d:this.L[l],t:new Spring(this.L[l],3,1),v:0,paint:LACK[0],bl:0,br:0,yaw:1.35*(l%2?1:-1),roll:0,spin:0,art:'sperre',ph:rand(9)};el.push(o);this.vk.push(o)}
      if(this.geist)raeumen(this,s,true);this.vk=this.vk.filter(o=>o.art==='sperre'||o.R!==R||o.s<p.s+230);this.sperreOffen={s,frei:[...fr]};this.it=this.it.filter(i=>i.s<s-60||i.s>s+60);const m=[...fr];for(const l of m.slice(0,1))for(let k=0;k<9;k++)this.it.push({R,s:s-45+k*11,d:this.L[l],k:'euro'});
      this.ui.melde('Straßensperre voraus!','Freie Spur suchen','rot')}
    if(this.sperreOffen){for(const o of this.vk)if(o.R===R&&o.art==='verkehr'&&o.s>p.s+30){const l=this.sperreOffen.frei[0];if(o.lane!==l&&this.sperreOffen.s-o.s<260&&this.sperreOffen.s>o.s){o.lane=l}}if(p.s>this.sperreOffen.s+15||this.sperreOffen.R&&this.sperreOffen.R!==R){this.geld(300);this.ui.pop('Sperre durchbrochen! +300 €');this.sperreOffen=null}}
    if(this.sterne>=2&&this.nNagel<0&&this.ruhe<=0&&!this.sperreOffen&&ok(s)){this.nNagel=rand(1500,2800);const l=pick([0,1]);this.sperren.push({R,s,l0:l,l1:l+1});const o={typ:'pol1',L:4.8,W:1.9,R,s:s+14,lane:3,d:this.L[3]+(this.geist?-.55:.55),t:new Spring(8,3,1),v:0,paint:LACK[0],bl:0,br:0,yaw:0,roll:0,spin:0,art:'sperre',ph:rand(9)};this.vk.push(o);if(this.geist)raeumen(this,s);this.ui.melde('Nagelband voraus!',l?'Linke Spur ist frei':'Rechte Spur ist frei','gelb')}
    for(const n of this.sperren)if(!n.weg&&n.R===R&&p.s>n.s){n.weg=1;if(p.d>this.L[n.l0]-1.9&&p.d<this.L[n.l1]+1.9&&this.eff.schild<=0&&!p.frei){p.platt=Math.max(1.5,6-this.W.reifen*1.0);this.klang.fx('platt');this.shake=.7;this.ui.melde('Reifen platt!','','rot')}else{this.geld(80);this.ui.pop('Nagelband umfahren! +80 €')}}
    this.sperren=this.sperren.filter(n=>n.R===R&&n.s>p.s-60);
    if(!this.geist)for(const b of R.blitz)if(!b.weg&&p.s>=b.s){b.weg=1;if(p.s-b.s<30&&p.v>36){this.blitz=1;this.klang.fx('blitz');this.stat.blitz++;const e=Math.round(p.v*KMH-120)*2;this.geld(e);this.heat+=.12;this.ui.foto&&this.ui.foto(p.v*KMH);this.ui.pop('Geblitzt mit '+Math.round(p.v*KMH)+' km/h! +'+e+' €')}}}

  /* ---------- Münzen und Extras ---------- */
  extras(dt){const p=this.p,R=this.R;if(p.s+520>this.nItem){let s=Math.max(this.nItem,p.s+300);this.nItem=s+rand(130,240);if(!(this.sperreOffen&&Math.abs(this.sperreOffen.s-s)<150)&&!(R.sM&&s<R.sM+40)){const x=Math.random();
        if(x<.28){const w=p.hp<p.hpMax?['nitro','nitro','magnet','schild','gasse','werk','werk']:['nitro','nitro','nitro','magnet','schild','gasse'];this.it.push({R,s,d:this.L[pick([0,1,2])],k:pick(this.geist?w.filter(k=>k!=='gasse'):w)})}
        else{let l=pick([0,1,2]),l2=chance(.5)?clamp(l+pick([-1,1]),0,2):l;const n=9;for(let k=0;k<n;k++)this.it.push({R,s:s+k*11,d:lerp(this.L[l],this.L[l2],smooth(3,6,k)),k:'euro'})}}
      if(!this.geist)for(const e of R.ex)if(!e.mz&&e.sG>p.s&&e.sG-p.s<700){e.mz=1;for(let k=0;k<8;k++)this.it.push({R,s:e.sG-90+k*11,d:LANES[3],k:'euro'})}}
    this.it=this.it.filter(i=>{if(i.R!==R)return false;const ds=i.s-p.s;if(ds<-12)return false;const mag=this.eff.magnet>0&&i.k==='euro'&&ds<34&&ds>-6;if(mag){i.d=damp(i.d,p.d,9,dt);i.s-=dt*18}
      if(Math.abs(ds)<3.2&&Math.abs(i.d-p.d)<1.75){if(i.k==='euro'){this.geld(10);this.mk=(this.mk||0)+1;this.mkT=.5;this.klang.fx('euro',Math.min(this.mk,9))}else this.nimm(i.k);return false}return true});
    this.mkT=(this.mkT||0)-dt;if(this.mkT<0)this.mk=0;for(const k in this.eff)this.eff[k]=Math.max(0,this.eff[k]-dt)}
  nimm(k){const p=this.p;this.klang.fx('item');if(k==='nitro')p.nitro=1;if(k==='magnet')this.eff.magnet=12;if(k==='schild')this.eff.schild=14;if(k==='gasse')this.eff.gasse=9;if(k==='werk')p.hp=Math.min(p.hpMax,p.hp+1);this.ui.pop(EXTRAS[k]+'!')}
  geld(n){this.euro+=n}

  /* ---------- Eigenes Auto ---------- */
  // Antippen zündet, nachlegen verstärkt, im roten Feld nachlegen ist perfekt; Bremsen löscht die Flamme
  nitroTick(I,tot,brk,vm){const p=this.p;let n=Math.max(I.nTap||0,I.nitro&&!this.nHalt?1:0);I.nTap=0;this.nHalt=I.nitro;if(tot||brk){p.ni=null;return}
    while(n-->0){const l=tippen(p);if(l===0){this.klang.fx('klick');this.ui.leer?.();continue}if(l<0)continue;const N=NI[l];p.v+=Math.min(N.stoss,Math.max(0,vm*N.top-p.v));this.stoss=1;this.shake=Math.max(this.shake,.25+.18*Math.min(l,3));this.klang.fx('nitro',Math.min(l,3));if(l>2)this.welle=0;if(l===4){this.stat.perfekt=(this.stat.perfekt||0)+1;this.geld(100)}if(l>1)this.ui.nitro(N,l===4?'+100 €':'')}}
  spieler(dt,I){const p=this.p,R=this.R,W=this.W;const pl=p.platt>0;p.platt=Math.max(0,p.platt-dt);p.inv=Math.max(0,p.inv-dt);const wet=U.uWet.value;
    const vm=p.vm=W.vmax/KMH*(pl?.62:1);const tot=!!this.ende;
    const gas=!tot&&(I.gas||I.auto),brk=!tot&&I.brems;this.nitroTick(I,tot,brk,vm);const N=NI[p.ni?.l||0],nit=!!N;this.nitroAn=nit;
    let a;if(tot){a=this.ende.art==='fest'?-14:-9}else if(brk)a=-(11+W.brems*9)*(1-.22*wet);else if(gas||nit){const top=vm*(nit?N.top:1);const q=p.v/top;a=W.acc*(1-Math.pow(q,2.4))*(1.15-.45*q)+(nit?W.nitro*N.schub:0)*(1-Math.pow(q,6));if(q>1)a=-3}else a=p.v>39?-1.6-p.v*.012:p.v<37?3.2:0;
    // Nitro schafft Vorsprung (in Metern), den die Verfolger erst nach und nach wieder zufahren
    this.vorsprung=nit?Math.min(85,this.vorsprung+dt*(N.vor+(W.nitro-8)*.5)):Math.max(0,this.vorsprung-dt*3.5);
    if(nit){p.nitro-=dt*N.weg;if(p.nitro<=0){p.nitro=0;p.ni=null;this.nitroAn=false}}else p.nitro=Math.min(1,p.nitro+dt*.020);
    // Kurventempo
    this.R.at(p.s,oP);const k=oP.k,g=W.grip,vk=Math.sqrt((15+g*15)*(1-.15*wet)/Math.max(Math.abs(k),1e-4)),zu=clamp((p.v-vk)/12);if(zu>0&&!tot)a-=zu*9;
    p.v=Math.max(0,p.v+a*dt);p.a=damp(p.a||0,a,10,dt);
    // Lenken
    const[lo,hi]=this.lanes(p.s);let tp=p.t;const od=p.d;
    const lahm=clamp(p.v/16,.12,1)*(pl?.55:1)*(1-.10*wet);
    if(!tot){if(this.cfg.lenkung==='frei'){p.lenk=damp(p.lenk,I.x,I.x?9:12,dt);const vd=p.lenk*Math.min(6+g*8,2+p.v*.26)*lahm;p.vd=damp(p.vd,vd,6+g*6,dt);p.d+=p.vd*dt;p.lane=this.spur(p.d);tp.x=p.d;tp.v=p.vd}
      else{while(I.links>0){I.links--;this.wechsel(-1,lo,hi)}while(I.rechts>0){I.rechts--;this.wechsel(1,lo,hi)}if(p.lane<lo)p.lane=lo;if(p.lane>hi)p.lane=hi;
        p.t.w=(5.0+g*4.4)*lahm;p.t.z=lerp(.80,.94,g)-(pl?.25:0);p.d=p.t.step(this.L[p.lane],dt);p.vd=p.t.v}
      // Randkontakt
      const L=this.geist?MITTE-EDGE_R+.75:R.left(p.s)-.55+.93,Rr=this.geist?MITTE+5.245:(R.sM&&p.s<R.sM+10?LANES[2]+2.0:EDGE_R-.75);if(p.d<L-.1||p.d>Rr){const s=p.d<L?1:-1;p.d=clamp(p.d,L-.1,Rr);p.t.x=p.d;if(Math.abs(p.vd)>.5||this.cfg.lenkung==='frei'){p.v*=Math.exp(-.55*dt);this.schleif(p.d+(s>0?-.95:.95),dt)}p.vd=Math.max(0,p.vd*s)*s;p.t.v=p.vd}}
    else{p.d=clamp(p.d+(this.ende.vd||0)*dt,this.geist?MITTE-EDGE_R+.8:R.left(p.s)-.2,this.geist?MITTE+5.8:EDGE_R-.8);if(this.ende.vd)this.ende.vd*=Math.exp(-dt)}
    p.s+=p.v*dt;this.km+=p.v*dt/1000;this.euro+=p.v*dt*.05*clamp(p.v/45,.3,2)*(this.geist?1.5:1);this.stat.vmax=Math.max(this.stat.vmax,p.v*KMH);
    // Fahrzeugneigung
    const la=(p.vd-(p.pvd||0))/Math.max(dt,1e-3);p.pvd=p.vd;const quer=clamp(la*.0042+p.v*p.v*k*.0028,-.11,.11);p.roll.step(quer*(1.35-g*.5),dt);p.nick.step(clamp(p.a*.0034,-.05,.035),dt);
    if(tot&&this.ende.art==='schrott'){this.ende.yv*=Math.exp(-dt*(p.v<4?5:.7));p.yaw+=this.ende.yv*dt}else p.yaw=damp(p.yaw,Math.atan2(p.vd,Math.max(p.v,9))*(1.55-g*.4),16,dt);
    p.spin+=p.v*dt;this.squeal=clamp((Math.abs(p.vd)-5.5)/5+zu*1.2+(brk&&p.v>12?.5:0)+(tot&&p.v>3?.8:0));
    // Wechsel auf eine Rampe
    if(!this.geist)for(const e of R.ex)if(!e.vorbei&&p.s>=e.sG){e.vorbei=1;if((p.lane===3&&p.d>LANES[2]+1.2)&&!tot){this.abbiegen(e);break}}
    // Etappenende: Grenze oder Autobahnende
    for(const l of this.R.legs)if(!l.fertig&&p.s>l.s1){l.fertig=1;if(l.o.ende){if(l.o.n.k==='g'){this.stat.grenzen++;this.geld(2500);this.heat=1;this.sterne=1;this.ruhe=22;this.pol=this.pol.filter(o=>o.wreck);this.ui.melde('Über die Grenze entkommen! +2.500 €','Fahndung zurückgesetzt. Du kommst zurück ins Netz.','gruen')}else this.ui.melde('Autobahnende','Die Strecke führt dich zurück.','blau')}else{const m=l.o.main;if(m.e.r!==l.arc.e.r){this.stat.bahnen.add(m.e.r);this.ui.bahn(m.e.r)}}}}
  wechsel(r,lo,hi){const p=this.p,n=clamp(p.lane+r,lo,hi);if(n===p.lane){if(Math.abs(p.d-this.L[p.lane])<.4){p.t.v+=r*2.2}return}for(const o of this.geist?this.gg:this.vk)if(o.R===this.R&&!o.wreck&&Math.abs(o.d-p.d)<2.4){const g=o.s-p.s-(o.L+4.5)/2,dv=p.v-vs(o);if(g>-1&&dv>5&&g/dv<1.15){o.eng=g/dv;o.engT=this.zeit}}p.lane=n;p.t0=this.zeit;p.t.v+=r*(1.6+this.W.grip*2.2);if(n===3)p.zu3=this.zeit;this.klang.fx('wusch',clamp(p.v/70)*.5)}
  schleif(d,dt){if(chance(dt*60)){const q=this.R.pos(this.p.s-rand(2),d,.6,oQ);this.part.funken(q.x,q.y,q.z,Math.sin(q.h)*this.p.v*.8,1,-Math.cos(q.h)*this.p.v*.8,3)}this.shake=Math.max(this.shake,.18);if(!this.krT||this.zeit-this.krT>.2){this.krT=this.zeit;this.klang.fx('kratz')}}
  abbiegen(e){const p=this.p,last=this.zeit-(p.zu3??-9)<1.15;let f=0;for(const o of this.pol)if(o.R===this.R&&!o.wreck){o.folgt=!last&&o.s-p.s>-70&&o.s-p.s<2&&chance(.62);if(o.folgt)f++}
    const n=this.pol.filter(o=>o.R===this.R&&!o.wreck).length;p.s-=e.sG;p.d-=SHIFT;p.t.x-=SHIFT;p.lane=2;this.R=e.road;this.J.ensure(this.R,VORAUS);this.it=[];this.sperren=[];this.sperreOffen=null;this.nItem=this.R.sM+60;this.nSperre=Math.max(this.nSperre,1400);this.nNagel=Math.max(this.nNagel,900);this.gg=[];
    this.stat.wechsel++;this.stat.bahnen.add(e.o.e.r);this.heat=Math.max(1,this.heat-(last?1.3:.7));this.sterne=clamp(Math.floor(this.heat),1,5);this.ui.bahn(e.o.e.r);const b=last?600:250;this.geld(b);
    if(f===0){this.ruhe=last?14:9;this.ui.melde(last?'Last-Second-Ausfahrt! +600 €':'Abgehängt! +250 €',n?'Die Polizei ist vorbeigefahren.':'Freie Fahrt auf der '+e.o.e.r,'gruen')}else this.ui.melde('Autobahn gewechselt! +250 €',f===1?'Eine Streife hängt noch dran.':f+' Streifen hängen noch dran.','blau')}

  /* ---------- Zusammenstöße ---------- */
  kollision(){const p=this.p;if(this.ende)return;for(const o of[...this.vk,...this.pol,...(this.geist?this.gg:[])]){if(o.R!==this.R)continue;const c=Math.abs(Math.cos(o.yaw)),sn=Math.abs(Math.sin(o.yaw)),oL=o.art==='sperre'&&o.W>3?3.0:o.L*c+o.W*sn,oW=o.art==='sperre'&&o.W>3?3.5:o.W*c+Math.min(o.L,5)*sn;const ds=o.s-p.s,dd=o.d-p.d,sx=(4.45+oL)/2-.25,sy=(1.86+oW)/2-.20;const ov=Math.abs(ds)<sx&&Math.abs(dd)<sy;const wasS=o.ws??Math.abs(ds)<sx;o.ws=Math.abs(ds)<sx;if(!ov||o.weg>this.zeit)continue;
      o.weg=this.zeit+1.6;const dv=p.v-vs(o);const q=this.R.pos(p.s+clamp(ds,-2,2),(p.d+o.d)/2,.6,oQ);if(o.art==='gegen'&&!o.wreck){frontal(this,o,ds,dd,wasS&&ds<1.8,q);continue}
      if(o.art==='polizei'&&p.ni?.l>1){ // Mit starkem Nitro wird die Streife weggerammt
        const s=Math.sign(dd||rand(-1,1));o.wreck={vd:s*rand(4,7),yv:s*rand(2,5),t:0};o.v=p.v*.8;o.d+=s*.3;p.v*=.97;p.nitro=Math.min(1,p.nitro+.25);this.stat.gerammt=(this.stat.gerammt||0)+1;this.geld(200);this.ui.pop('Streife weggerammt! +200 €');this.part.funken(q.x,q.y,q.z,Math.sin(q.h)*p.v*.8,3,-Math.cos(q.h)*p.v*.8,40);this.shake=.8;this.klang.fx('crash',.9);continue}
      if(wasS&&o.art!=='sperre'&&!(Math.abs(dv)>30&&ds>1.8)){ // seitlich
        const s=dd>0?1:-1;const pol=o.art==='polizei';if(pol&&o.d2){o.traf=true}this.part.funken(q.x,q.y,q.z,Math.sin(q.h)*p.v*.85,1,-Math.cos(q.h)*p.v*.85,22);this.shake=.55;this.klang.fx('crash',.45);p.t.v=-s*7;const[lo,hi]=this.lanes(p.s);const sl=this.spur(p.d);p.lane=clamp(Math.abs(this.L[sl]-o.d)<2.2?sl-s:sl,lo,hi);p.v*=pol?.90:.93;o.d+=s*.35;o.t.x=o.d;o.t.v=s*4;
        if(pol){if(this.sterne>=3)this.schaden(1);else this.serie=0}else{this.schaden(1);if(chance(.4))o.wreck={vd:s*3,yv:s*rand(1,2.4),t:0}}}
      else if(dv>0&&ds>0){ // aufgefahren
        this.part.funken(q.x,q.y,q.z,Math.sin(q.h)*p.v*.7,2,-Math.cos(q.h)*p.v*.7,clamp(dv,6,45)|0);for(let i=0;i<6;i++)this.part.add(q.x,q.y,q.z,rand(-3,3)+Math.sin(q.h)*o.v,rand(1,3),rand(-3,3)-Math.cos(q.h)*o.v,1,1.2,[.3,.3,.31],.5,{grow:4,drag:1.5,sp:.3});
        if(dv<5){p.v=o.v-1;this.shake=.3;this.klang.fx('kratz');o.weg=this.zeit+.5;continue}this.shake=clamp(dv/22,.5,1.6);this.klang.fx('crash',clamp(dv/25,.6,1.3));const lkw=TYPEN[o.typ].lkw;const vp=p.v;
        if(o.art==='sperre'){p.v*=.45;o.art='verkehr';o.v=vp*.35;o.wreck={vd:Math.sign(dd||1)*5,yv:rand(-4,4),t:0}}else{p.v=lkw?Math.max(4,o.v-5):lerp(p.v,o.v,.72);o.v+=dv*(lkw?.05:.45);if(!lkw)o.wreck={vd:Math.sign(dd||rand(-1,1))*rand(2,5),yv:Math.sign(dd||1)*rand(1.5,4.5),t:0}}
        this.schaden(dv>30||lkw&&dv>20?2:1,o)}
      else if(o.art==='polizei'&&dv<0){p.v+=1.5;o.v=p.v-3;this.shake=.35;this.klang.fx('crash',.4);o.weg=this.zeit+.9}}}
  schaden(n,o){const p=this.p;this.serie=0;if(this.eff.schild>0){this.eff.schild=0;p.inv=1.2;this.ui.pop('Schild hat gehalten!');return}if(p.inv>0)return;p.inv=1.3;this.hit=1;p.hp-=n;this.heat+=.1;this.ui.schaden();if(p.hp<=0){p.hp=0;this.aus('schrott')}}
  aus(art){if(this.ende)return;const p=this.p;this.ende={art,t:0,yv:art==='schrott'?(chance(.5)?1:-1)*rand(3.5,6):0,vd:art==='schrott'?rand(-3,3):0};this.klang.fx(art==='schrott'?'crash':'aus',1.3);if(art==='schrott')this.ts=.28;this.ui.fest(0)}

  /* ---------- Ein Bild weiter ---------- */
  update(dt0,I){this.ts=damp(this.ts,1,this.ende?.55:3,dt0);const dt=dt0*this.ts;this.zeit+=dt;const p=this.p;
    if(this.aktiv){this.spieler(dt,I);this.J.ensure(this.R,p.s+VORAUS);this.fuelle(false);this.verkehr(dt);this.polizeiTick(dt);if(!this.ende){this.hindernisse(dt);this.extras(dt)}this.kollision();
      this.serieT-=dt;if(this.serieT<0)this.serie=0;if(this.ende){this.ende.t+=dt0;if(this.ende.t>3.4&&!this.ende.da){this.ende.da=1;this.ui.schluss(this)}}}
    else{p.a=0;p.vm=this.W.vmax/KMH;if(this.gg)this.verkehr(dt),this.fuelle(false)}
    this.hit=Math.max(0,this.hit-dt0*1.6);this.blitz=Math.max(0,this.blitz-dt0*3.2);this.shake=Math.max(0,this.shake-dt0*1.9);
    this.zeichne(dt)}
  zeichne(dt){const p=this.p,R=this.R,F=this.fuhr,q=R.pos(p.s,p.d,0,oP),A=this.auto,t=this.zeit;
    // eigenes Auto
    const vib=p.v>5?(noise2(p.s*.35,1)-.5)*.012*clamp(p.v/60):0;A.g.position.set(q.x,q.y+vib,q.z);A.g.rotation.set(Math.atan(q.g),-(q.h+p.yaw),0,'YXZ');A.kasten.rotation.set(p.nick.x,0,p.roll.x);A.kasten.position.y=-Math.abs(p.roll.x)*.25+vib*.6;
    A.raeder.forEach((w,i)=>{w.rotation.y=(w.userData.li?Math.PI:0)-(w.userData.vorn?clamp(p.vd*.035,-.4,.4):0);w.children[0].rotation.x=(w.userData.li?1:-1)*p.spin/w.userData.r});
    const n=U.uNight.value,licht=Math.max(n,U.uGray.value*.6,this.tunnel||0);A.u.uState.value.set(.35+.65*licht,(p.a<-3?1.8:.12+.62*licht),0,0);A.g.visible=this.modus!==2||!this.aktiv||!!this.ende;
    this.pt.set(q.x,q.y,q.z);this.nrm.set(-Math.sin(q.h)*q.g,1,Math.cos(q.h)*q.g).normalize();
    U.uHead.value.set(q.x,q.y+.6,q.z,Math.max(n,(this.tunnel||0)*.25)*(p.hp>0?1:.3));U.uHeadD.value.set(Math.sin(q.h+p.yaw),-Math.cos(q.h+p.yaw),0,0);
    // Fremdfahrzeuge
    F.begin();F.cam.copy(this.cam.position);F.schatten(q.x,q.y,q.z,q.h+p.yaw,Math.atan(q.g),1.9,4.6);if(A.g.visible)F.eigen(A.g,A.L,1.82,[licht,p.a<-3?1.6:.12+.45*licht]);const bk=t%.8<.42?1:0;const L=(o,h2)=>{const e=o.R.pos(o.s,o.d,0,oF);const w=o.wreck;F.draw(o.typ,e.x,e.y+(w&&w.t<.5?Math.sin(w.t*6.28)*.25:0),e.z,e.h+o.yaw+h2,Math.atan(e.g)*(h2?-1:1),o.roll||0,o.paint,[.15+.85*licht+(o.lh||0),(o.brk||o.wreck?1.4:.06+.34*licht),o.bl*bk,o.br*bk],o.spin,TYPEN[o.typ].pol?this.blau(o,t):null);return e};
    let k=0;this.bl[0].intensity=this.bl[1].intensity=0;for(const o of this.vk){const e=L(o,0);if(TYPEN[o.typ].pol)this.blauLicht(k++,o,e,t);else this.gischt(o,e,dt)}for(const o of this.gg)L(o,Math.PI);for(const o of this.pol){const e=L(o,0);if(!o.wreck)this.blauLicht(k++,o,e,t);this.gischt(o,e,dt)}F.end();
    if(this.aktiv){this.gischt({R,s:p.s,d:p.d,v:p.v,L:4.5,W:1.85,typ:'ich'},q,dt);if(this.nitroAn&&p.ni?.l>2&&p.v>10)for(const s of[-.74,.74])for(let k=0;k<2;k++){const e=R.pos(p.s-1.35-k*p.v*dt*.5,p.d+s,.10,oQ);this.part.add(e.x,e.y,e.z,Math.sin(e.h)*p.v*.12,rand(.3,1.4),-Math.cos(e.h)*p.v*.12,rand(.10,.2),rand(.2,.5),[7,2.2,.35],1,{sp:1})}
      if(p.hp<=1||this.ende?.art==='schrott')if(chance(dt*26)){const e=R.pos(p.s+1.5,p.d,.9,oQ);this.part.add(e.x,e.y,e.z,Math.sin(e.h)*p.v*.6,1.5,-Math.cos(e.h)*p.v*.6,.6,1.1,[.10,.10,.11],.5,{grow:3,drag:.8,sp:.3})}
      if(this.squeal>.35&&U.uWet.value<.6&&chance(dt*40)){const e=R.pos(p.s-1.4,p.d+rand(-.8,.8),.2,oQ);this.part.add(e.x,e.y,e.z,Math.sin(e.h)*p.v*.3,.6,-Math.cos(e.h)*p.v*.3,.7,.9,[.6,.6,.62],.26,{grow:3.4,drag:1,sp:.3})}
      if(p.platt>0&&chance(dt*50)){const e=R.pos(p.s-1.4,p.d+rand(-.9,.9),.08,oQ);this.part.funken(e.x,e.y,e.z,Math.sin(e.h)*p.v*.6,1,-Math.cos(e.h)*p.v*.6,2)}}
    (this.flamme??=new Flamme(this.scene)).zeig(A,this.aktiv&&this.modus!==2?p.ni?.l||0:0,dt);if(this.welle<1)this.welle+=dt*1.7;this.stoss=Math.max(0,(this.stoss||0)-dt*2.6);
    this.dinge.zeichne(this,t);this.part.step(dt);this.kamera(dt);
    // Tunnelbelichtung
    let tu=0;for(const T of R.tun)tu=Math.max(tu,smooth(T.a-6,T.a+26,p.s)*smooth(T.b+10,T.b-22,p.s));this.tunnel=damp(this.tunnel||0,tu,5,dt)}
  blau(o,t){const f=(t*1.0+o.ph)%1;const a=(f<.10||f>.16&&f<.26)?1:0,b=(f>.5&&f<.60||f>.66&&f<.76)?1:0;return[a,b]}
  blauLicht(k,o,e,t){const b=this.blau(o,t);const l=this.bl.find(x=>x.userData.o===o)||this.bl.find(x=>!x.userData.o||x.userData.t<t-.3);if(!l)return;const ds=Math.abs(o.s-this.p.s);if(ds>160||o.R!==this.R&&ds>90)return;l.userData.o=o;l.userData.t=t;l.position.set(e.x,e.y+1.75,e.z);l.intensity=(b[0]||b[1])?(26+90*U.uNight.value+60*(this.tunnel||0)+30*U.uGray.value):0}
  gischt(o,e,dt){const wet=U.uWet.value;if(wet<.35||o.v<18||(this.tunnel>.5))return;const near=Math.abs(o.s-this.p.s)<170&&o.s-this.p.s>-20;if(!near)return;const lkw=TYPEN[o.typ]?.lkw;if(!chance(dt*(lkw?30:15)*(wet-.2)*(o.typ==='ich'?1.6:1)*this.dichte))return;const h=U.uHor.value,z=U.uZen.value,s=rand(-.9,.9),c=Math.sin(e.h),d=-Math.cos(e.h);const q=o.R.pos(o.s-o.L/2-.3,o.d+s,.25,oQ);const vv=o.v*.72;this.part.add(q.x,q.y,q.z,c*vv+rand(-.6,.6),rand(.6,1.6),d*vv+rand(-.6,.6),lkw?1.5:.7,lkw?1.0:.7,[h.r*.55+z.r*.3,h.g*.55+z.g*.3,h.b*.55+z.b*.3],(lkw?.26:.15)*wet,{grow:lkw?6:3.6,drag:1.6})}
  kamera(dt){const p=this.p,R=this.R,c=this.cam,asp=c.aspect,m=this.modus;const hoch=asp<1;
    if(!this.aktiv||this.orbit){const o=this.orbit||{a:.7,r:6.4,h:1.35,x:0};this.oa=(this.oa??o.a);const q=R.pos(p.s,p.d,0,oQ),a=q.h+o.a;c.position.set(q.x+Math.sin(a)*o.r,q.y+o.h,q.z-Math.cos(a)*o.r);const rx=Math.cos(a),rz=Math.sin(a);c.up.set(0,1,0);c.lookAt(q.x+rx*o.x,q.y+(o.y??.62),q.z+rz*o.x);c.fov=o.fov||38;c.updateProjectionMatrix();this.cm.x=c.position.x;this.cm.z=c.position.z;this.lastCam.copy(c.position);this.cv.set(0,0,0);this.cd=p.d;return}
    const en=this.ende?smooth(0,2.5,this.ende.t):0;const f=clamp(p.v/90);const B=[[6.0,1.95,.98],[8.6,3.0,.9],[-.15,1.18,1]][m];
    const M=this.M;this.cd=m===2?p.d:damp(this.cd,M+(p.d-M)*B[2],7.5,dt);this.zug=damp(this.zug||0,clamp(p.a*.045,-.55,.75)+(this.nitroAn?.55+.35*NI[p.ni.l].bild:0),4,dt);
    const back=B[0]+(m===2?0:f*.9+this.zug+en*3),q=R.pos(p.s-back,this.cd,0,oQ);const sh=this.shake*this.shake*.22+f*f*.010,T=this.zeit*31;const nx=(noise2(T,3)-.5)*sh*2,ny=(noise2(T,9)-.5)*sh*2;
    c.position.set(q.x+Math.cos(q.h)*nx,q.y+B[1]-f*.18*(m!==2)+ny+en*1.2,q.z+Math.sin(q.h)*nx);const l=R.pos(p.s+(m===2?30:17+f*12),M+(this.cd-M)*.80+(p.d-M)*.12,(m===2?1.0:1.02)+ny*.5,oQ);
    c.up.set(-Math.cos(l.h)*0+Math.cos(q.h)*(p.vd*.0026),1,Math.sin(q.h)*(p.vd*.0026)).normalize();c.lookAt(l.x,l.y,l.z);
    const base=hoch?78:58;this.fov=damp(this.fov+(this.stoss||0)*(this.stoss>.95?2.2:0),base+f*(hoch?12:21)+(this.nitroAn?5+8*NI[p.ni.l].bild:0)+(m===2?6:0),3.5,dt);c.fov=this.fov;c.updateProjectionMatrix();
    V3.copy(c.position).sub(this.lastCam);if(dt>0&&V3.length()<20)this.cv.copy(V3).divideScalar(Math.max(dt,1e-3));this.lastCam.copy(c.position);this.cm.x=c.position.x;this.cm.z=c.position.z;
    // Rückspiegel schaut nach hinten
    const a=R.pos(p.s-1.2,p.d,1.35,oQ);this.mir.position.set(a.x,a.y,a.z);const b=R.pos(p.s-40,M+(p.d-M)*.9,1.5,oQ);this.mir.up.set(0,1,0);this.mir.lookAt(b.x,b.y,b.z);this.mir.updateMatrixWorld()}
}
