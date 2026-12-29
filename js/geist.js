// Geisterfahrer-Modus: Fahrt auf der Gegenfahrbahn, der Verkehr kommt frontal entgegen
import {LANES,EDGE_R} from './strecke.js';
import {TYPEN} from './fuhrpark.js';
import {clamp,lerp,rand,pick,chance,Spring} from './util.js';

export const MITTE=-17;
// Spuren aus Sicht des Spielers: 0 links (Lkw-Spur des Gegenverkehrs), 1 Mitte, 2 rechts an der Mittelwand, 3 Standstreifen ganz links
export const GSPUR=[MITTE+LANES[0],MITTE+LANES[1],MITTE+LANES[2],MITTE-LANES[3]];
// Tempo mit Vorzeichen in Fahrtrichtung des Spielers
export const vs=o=>o.art==='gegen'&&!o.wreck?-o.v:o.v*(o.rw||1);
const V=30;

// Eine Welle Gegenverkehr: höchstens zwei der drei Spuren sind belegt
function welle(S,s,zwei){const frei=pick([0,1,2]),l=[0,1,2].filter(i=>i!==frei);if(!zwei)l.splice(pick([0,1]),1);
  for(const i of l){const o=S.auto_(s+rand(-7,7),2-i);const lkw=TYPEN[o.typ].lkw;o.v=o.v0=lkw?rand(26,28):rand(29,32);o.d=GSPUR[i];o.gl=i;o.art='gegen';o.lh=0;o.mut=chance(.25);o.t=new Spring(o.d,2.8,1);S.gg.push(o)}
  // Ab und zu ein Pannenauto, damit der Standstreifen beim freien Lenken kein sicherer Schleichweg ist
  if(chance(.3)){const o=S.auto_(s+rand(20,60),pick([1,2]));o.v=o.v0=0;o.d=GSPUR[3];o.gl=3;o.art='gegen';o.panne=true;o.bl=o.br=1;o.t=new Spring(o.d,2.8,1);S.gg.push(o)}}

export function geistStart(S){S.gg=[];S.gT=0;for(let s=S.p.s+320;s<S.p.s+S.q.far-90;s+=rand(210,260))welle(S,s,chance(.3))}

export function geistVerkehr(S,dt){const p=S.p,far=S.q.far-60,L=S.gg;
  // Neue Welle nach Zeit bis zur Begegnung, damit es bei jedem Tempo schaffbar bleibt
  const eng=clamp(S.km/12);S.gT-=dt*clamp((p.v+V)/70,.4,1.4);
  if(S.gT<0&&!S.sperreOffen){const s=p.s+far,tr=p.s+far*p.v/(p.v+V);S.gT=lerp(2.2,1.35,eng)*rand(.85,1.25);
    if(!S.sperren.some(n=>!n.weg&&tr>n.s-190&&tr<n.s+120))welle(S,s,chance(lerp(.35,.7,eng)))}
  for(const o of L){if(o.wreck)continue;
    // Nicht auf den Vordermann auffahren
    let v=o.v0;for(const x of L)if(x!==o&&x.s<o.s&&o.s-x.s<(x.L+o.L)/2+16&&Math.abs(x.d-o.d)<2.2)v=Math.min(v,x.v-1);o.brk=v<o.v-.5;o.v+=clamp(v-o.v,-7*dt,2*dt);
    const ds=o.s-p.s,ttc=ds/Math.max(8,p.v+o.v),drauf=Math.abs(p.d-o.d)<1.9;
    // Lichthupe, Hupe und bei manchen ein früher Spurwechsel
    if(ds>0&&drauf&&ttc<3.2&&!o.panne){o.lt=(o.lt||0)+dt;o.lh=o.lt%.3<.15?2.6:0;
      if(!o.hu&&ttc<1.5){o.hu=1;S.klang.fx('hupe',TYPEN[o.typ].lkw?.55:1)}
      if(o.mut&&ttc>2&&ttc<2.8){o.mut=false;const z=[o.gl-1,o.gl+1].filter(i=>i>=0&&i<3&&i!==p.lane&&!L.some(x=>x!==o&&Math.abs(x.s-o.s)<70&&x.gl===i));
        // Danach muss neben dieser Welle noch eine Spur frei sein
        if(z.length&&new Set([z[0],...L.filter(x=>x!==o&&Math.abs(x.s-o.s)<70).map(x=>x.gl)]).size<3){o.bl=z[0]>o.gl?1:0;o.br=1-o.bl;o.gl=z[0]}}}
    else o.lh=0;
    // Auffahrunfall an einem Wrack
    if(ds>25)for(const x of S.vk)if(x.wreck&&x.d<-8.5&&Math.abs(x.s-o.s)<(x.L+o.L)/2-.4&&Math.abs(x.d-o.d)<(x.W+o.W)/2-.2){S.funkeAn(o,16);umhaengen(S,o,-o.v*.45,rand(-4,4));break}
    if(o.wreck)continue;
    const od=o.d;o.d=o.t.step(GSPUR[o.gl],dt);o.yaw=-Math.atan2((o.d-od)/Math.max(dt,1e-3),Math.max(o.v,6));if(!o.panne&&Math.abs(o.d-GSPUR[o.gl])<.2)o.bl=o.br=0;
    o.s-=o.v*dt;o.spin+=o.v*dt;
    // Vorbei: Nähe-Bonus
    const vor=o.pds??1,jetzt=o.pds=o.s-p.s;if(vor>0&&jetzt<=0&&!S.ende&&!o.wreck){const g=Math.abs(p.d-o.d)-(o.W+1.85)/2,e=o.engT!==undefined&&S.zeit-o.engT<3?o.eng:9;S.stat.gegen=(S.stat.gegen||0)+1;if(g<6)S.klang.fx('wusch',clamp((p.v+o.v)/110)*.6);
      if(g>-.1&&(g<1.05||e<1)){const haar=g<.5||e<.55;S.serie++;S.serieT=3.6;S.stat.knapp++;const b=Math.round((haar?100:50)*Math.min(8,1+(S.serie-1)*.5)/5)*5;S.geld(b);p.nitro=Math.min(1,p.nitro+(haar?.14:.09));S.klang.fx('knapp');S.ui.pop((haar?'Haarscharf! +':'Knapp! +')+b+' €'+(S.serie>1?'  ×'+S.serie:''))}}
    // Streifenwagen erwischt es auch
    for(const x of S.pol)if(!x.wreck&&x.R===o.R&&Math.abs(x.s-o.s)<(x.L+o.L)/2-.2&&Math.abs(x.d-o.d)<(x.W+o.W)/2-.25){x.v*=.3;S.schrott(x,'Streife im Gegenverkehr! +');umhaengen(S,o,rand(2,8),rand(-3,3));break}}
  S.gg=L.filter(o=>!o.wreck&&o.s>p.s-200)}

// Verunglückte Autos wandern zu den normalen Wracks, v ist das Tempo in Fahrtrichtung des Spielers
export function umhaengen(S,o,v,vd){o.wreck={vd,yv:Math.sign(vd||1)*rand(1.5,4.5),t:0};o.yaw+=Math.PI;o.rw=v<0?-1:1;o.v=Math.abs(v);o.lh=0;S.gg=S.gg.filter(x=>x!==o);S.vk.push(o)}

// Vor einer Sperre oder einem Nagelband Platz schaffen, damit die freie Spur auch frei bleibt
export function raeumen(S,s,sperre){const p=S.p;S.gg=S.gg.filter(o=>{const tr=p.s+(o.s-p.s)*p.v/(p.v+o.v);return o.s<p.s+230||!(sperre?o.s>s-30||tr>s-190:tr>s-190&&tr<s+120)})}

// Zusammenstoß mit einem entgegenkommenden Auto; q ist die Stelle auf der Straße
export function frontal(S,o,ds,dd,seitlich,q){const p=S.p,s=Math.sign(dd||rand(-1,1)),lkw=TYPEN[o.typ].lkw;const f=(n,w)=>S.part.aufprall(q.x,q.y,q.z,Math.sin(q.h)*p.v*.6,2,-Math.cos(q.h)*p.v*.6,n,w);
  if(seitlich){f(26,.35);S.shake=.7;S.klang.fx('crash',.6);p.t.v=-s*7;p.v*=.9;const[lo,hi]=S.lanes(p.s),l=S.spur(p.d);p.lane=clamp(Math.abs(S.L[l]-o.d)<2.2?l-s:l,lo,hi);if(!lkw)umhaengen(S,o,-o.v*.8,s*3);S.schaden(1);return}
  f(45,1);S.shake=1.7;S.klang.fx('crash',1.3);const v=p.v;p.v*=lkw?.12:.35;if(lkw){o.v*=.6;o.v0=o.v}else umhaengen(S,o,Math.max(2,(v-o.v)*.35),s*rand(3,6));S.schaden(2,o)}

export const wrackRand=o=>o.d<-8.5?[MITTE-EDGE_R+.6,MITTE+6.6-o.W/2-.6]:[-6.6+o.W/2+.6,EDGE_R-.6];
