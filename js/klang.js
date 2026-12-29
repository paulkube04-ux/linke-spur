// Alle Geräusche werden im Browser erzeugt: Motor, Wind, Reifen, Martinshorn, Musik
import {clamp,lerp} from './util.js';
export class Klang{
  constructor(){this.on=false;this.vol=.8;this.mus=true}
  start(){if(this.x){this.x.resume();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const x=this.x=new C();this.on=true;
    this.m=x.createGain();this.m.gain.value=this.vol*1.7;const cp=x.createDynamicsCompressor();cp.threshold.value=-14;cp.ratio.value=5;this.m.connect(cp).connect(x.destination);
    const n=x.sampleRate*2,b=this.nb=x.createBuffer(1,n,x.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
    this.sets={4:this.zyklus(4,.18),8:this.zyklus(8,.42),6:this.zyklus(6,.25),12:this.zyklus(12,.12)};
    this.eF=x.createBiquadFilter();this.eF.type='lowpass';this.eF.Q.value=.8;this.eG=x.createGain();this.eG.gain.value=0;const ws=x.createWaveShaper();const cu=new Float32Array(257);for(let i=0;i<257;i++){const t=i/128-1;cu[i]=Math.tanh(t*2.4)}ws.curve=cu;this.eF.connect(ws).connect(this.eG).connect(this.m);
    const no=(type,f,q)=>{const s=x.createBufferSource();s.buffer=b;s.loop=true;const F=x.createBiquadFilter();F.type=type;F.frequency.value=f;F.Q.value=q;const g=x.createGain();g.gain.value=0;s.connect(F).connect(g).connect(this.m);s.start();return{F,g}};
    this.wind=no('bandpass',500,.5);this.roll=no('lowpass',180,.6);this.reif=no('bandpass',1050,7);this.turbo=no('bandpass',3400,3);this.nass=no('highpass',2600,.4);this.nit=no('bandpass',900,.8);
    const so=x.createOscillator();so.type='sawtooth';const sf=x.createBiquadFilter();sf.type='bandpass';sf.frequency.value=950;sf.Q.value=.9;this.sG=x.createGain();this.sG.gain.value=0;this.sP=x.createStereoPanner?x.createStereoPanner():x.createGain();so.connect(sf).connect(this.sG).connect(this.sP).connect(this.m);so.start();this.sir=so;
    this.mg=x.createGain();this.mg.gain.value=0;this.mg.connect(this.m);this.beat=0;this.nextT=x.currentTime+.1;this.gear=1}
  // eine Arbeitsperiode mit unregelmäßigen Zündimpulsen
  zyklus(zyl,un){const x=this.x,len=Math.round(x.sampleRate/12),b=x.createBuffer(1,len*4,x.sampleRate),d=b.getChannelData(0);let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let c=0;c<4;c++)for(let i=0;i<zyl;i++){const t0=(c+(i+(i%2?un*.35:0))/zyl)*len,a=.75+r()*.25+(i%4===0?un:0);for(let k=0;k<len*.9;k++){const t=k/len*zyl,p=Math.floor(t0+k)%d.length;d[p]+=a*Math.exp(-t*2.6)*(Math.sin(t*6.283*1.0)+.55*Math.sin(t*6.283*2.02+.6)+.28*Math.sin(t*6.283*4.1))+.06*a*Math.exp(-t*4)*(r()*2-1)}}let m=0;for(const v of d)m=Math.max(m,Math.abs(v));for(let i=0;i<d.length;i++)d[i]/=m;return b}
  motor(z){if(!this.x)return;if(this.eS)this.eS.stop();this.eS=this.x.createBufferSource();this.eS.buffer=this.sets[z]||this.sets[4];this.eS.loop=true;this.eS.connect(this.eF);this.eS.start();this.zyl=z}
  set(p,v,t=.05){p.setTargetAtTime(v,this.x.currentTime,t)}
  tick(o){if(!this.x||!this.eS)return; // o: v,vmax,gas,squeal,wet,nitro,siren(0..1),pan,dead,tun,pause
    if(o.pause){this.set(this.m.gain,0,.08);return}this.set(this.m.gain,this.vol*1.7,.08);
    const G=[0,.14,.25,.38,.53,.70,1.02],f=clamp(o.v/o.vmax,0,1.15);if(f>G[this.gear]&&this.gear<6){this.gear++;this.shift=.16}else if(f<G[this.gear-1]*.88&&this.gear>1)this.gear--;
    this.shift=Math.max(0,(this.shift||0)-o.dt);const rpm=lerp(.30,1,clamp((f-G[this.gear-1]*.72)/(G[this.gear]-G[this.gear-1]*.72)));this.rpm=rpm;
    const cut=this.shift>0?.35:1,ld=o.gas?1:.45;this.set(this.eS.playbackRate,(.8+rpm*(this.zyl>=8?6.0:7.2)),.035);this.set(this.eF.frequency,300+rpm*ld*4200+(o.tun?900:0),.05);this.set(this.eG.gain,o.dead?0:(.10+.13*rpm*ld)*cut*(o.tun?1.35:1),.04);
    this.set(this.wind.g.gain,Math.pow(clamp(o.v/95),1.8)*.42);this.set(this.wind.F.frequency,320+o.v*9);this.set(this.roll.g.gain,clamp(o.v/60)*.30);this.set(this.nass.g.gain,o.wet*clamp(o.v/60)*.10);
    this.set(this.reif.g.gain,clamp(o.squeal)*.34*(1-o.wet*.5),.03);this.set(this.turbo.g.gain,o.gas&&!o.dead?rpm*.018:0,.09);this.set(this.turbo.F.frequency,2200+rpm*2600);this.set(this.nit.g.gain,o.nitro?.22+.16*o.nitro:0,.05);
    const t=this.x.currentTime,hi=(t%1.5)<.75;this.sir.frequency.setTargetAtTime((hi?450:600)*(o.dop||1),t,.008);this.set(this.sG.gain,o.siren*.17,.1);if(this.sP.pan)this.set(this.sP.pan,clamp(o.pan||0,-1,1));
    this.set(this.mg.gain,this.mus&&!o.dead?.20:0,.4);this.musik(o)}
  musik(o){const x=this.x,sp=60/132/4;while(this.nextT<x.currentTime+.15){const i=this.beat++,t=Math.max(this.nextT,x.currentTime);this.nextT+=sp;if(this.nextT<x.currentTime)this.nextT=x.currentTime;if(!this.mus)continue;const bar=Math.floor(i/16),q=i%16,lv=o.heat||1;const root=[45,45,41,43][Math.floor(bar/2)%4];
      if(q%4===0)this.kick(t);if(q%4===2)this.hat(t,.10);if(lv>1&&q%2===1)this.hat(t,.035);if(lv>2&&(q===4||q===12))this.clap(t);
      if(q%4!==0)this.ton(t,root-12+(q%8===6?12:0),.13,'sawtooth',.34,420+lv*130);const ar=[0,7,12,15,12,7,3,7];if(bar%8>1||lv>2)if(q%2===0)this.ton(t,root+12+ar[(i/2|0)%8],.16,'square',.075,1100+lv*350)}}
  ton(t,n,l,ty,g,f){const x=this.x,o=x.createOscillator(),G=x.createGain(),F=x.createBiquadFilter();o.type=ty;o.frequency.value=440*2**((n-69)/12);F.type='lowpass';F.frequency.setValueAtTime(f*2,t);F.frequency.exponentialRampToValueAtTime(f*.5,t+l);G.gain.setValueAtTime(g,t);G.gain.exponentialRampToValueAtTime(.001,t+l);o.connect(F).connect(G).connect(this.mg);o.start(t);o.stop(t+l+.02)}
  kick(t){const x=this.x,o=x.createOscillator(),g=x.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.11);g.gain.setValueAtTime(.95,t);g.gain.exponentialRampToValueAtTime(.001,t+.24);o.connect(g).connect(this.mg);o.start(t);o.stop(t+.25)}
  ns(t,l,g,ty,f,to,q=1){const x=this.x,s=x.createBufferSource(),F=x.createBiquadFilter(),G=x.createGain();s.buffer=this.nb;F.type=ty;F.frequency.setValueAtTime(f,t);F.Q.value=q;G.gain.setValueAtTime(g,t);G.gain.exponentialRampToValueAtTime(.0008,t+l);s.connect(F).connect(G).connect(to);s.start(t,Math.random());s.stop(t+l)}
  hat(t,g){this.ns(t,.05,g*2,'highpass',8000,this.mg)}clap(t){this.ns(t,.16,.35,'bandpass',1700,this.mg,.9)}
  fx(k,p=1){if(!this.x)return;const x=this.x,t=x.currentTime,M=this.m;const b=(f0,f1,l,g,ty='sine',d=0)=>{const o=x.createOscillator(),G=x.createGain();o.type=ty;o.frequency.setValueAtTime(f0,t+d);o.frequency.exponentialRampToValueAtTime(f1,t+d+l);G.gain.setValueAtTime(g,t+d);G.gain.exponentialRampToValueAtTime(.001,t+d+l);o.connect(G).connect(M);o.start(t+d);o.stop(t+d+l+.02)};
    if(k==='euro'){b(1320,1320,.07,.10);b(1980+p*60,1980+p*60,.16,.10,'sine',.05)}
    if(k==='item'){[523,659,784,1047].forEach((f,i)=>b(f,f,.14,.12,'triangle',i*.055))}
    if(k==='knapp'){this.ns(t,.28,.5,'bandpass',900,M,1.2);b(880,1320,.12,.06)}
    if(k==='nitro'){this.ns(t,.35+.2*p,.35+.2*p,'bandpass',500+p*250,M,.8);b(130+p*20,38,.35+.15*p,.45+.15*p);if(p>2){this.ns(t,.8,.5,'lowpass',900,M);b(700,1900,.4,.05,'sawtooth')}}
    if(k==='crash'){this.ns(t,.7*p,.95,'lowpass',1800,M);this.ns(t+.03,.5,.6,'highpass',3000,M);b(120,34,.4,.8);[2300,3100,4100].forEach((f,i)=>b(f,f*.8,.25,.05,'square',.02*i))}
    if(k==='kratz'){this.ns(t,.22,.5,'bandpass',2600,M,2);b(170,60,.12,.35)}
    if(k==='blitz'){this.ns(t,.09,.5,'highpass',5000,M);b(3000,5500,.35,.03)}
    if(k==='hupe'){for(const f of[392,494])b(f*p,f*p,.42,.11,'sawtooth')}
    if(k==='wusch')this.ns(t,.35,.55*p,'bandpass',420,M,.7);if(k==='klick')b(700,500,.05,.12,'triangle');if(k==='platt'){this.ns(t,.5,.8,'bandpass',500,M);b(90,50,.4,.6)}
    if(k==='stern')[660,880].forEach((f,i)=>b(f,f,.16,.09,'square',i*.12));if(k==='aus')[392,330,262,196].forEach((f,i)=>b(f,f*.98,.34,.14,'triangle',i*.22))}
}
