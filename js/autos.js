// Prozedurale Fahrzeuge: Karosserie als Loft-Fläche, Details als gezeichnete Texturen (Farbe, Material, Licht)
import * as THREE from 'three';
import {curve,clamp,smooth,lerp,canvas,rng,pick} from './util.js';

/* ---------- Modelle ----------
 z läuft von 0 (Front) bis L (Heck), alles in Metern.
 top: Oberkante der Karosserie (Haube, Gürtellinie, Heck) · roof: Dach mit Scheiben */
export const MODELS={
 klein:{L:3.95,W:1.74,wb:[.78,3.28],r:.31,front:.36,
  top:[[0,.64],[.08,.74],[.45,.88],[1.0,.98],[2.2,.99],[3.6,1.03],[3.88,.99],[3.95,.86]],
  roof:[[.92,.95],[1.65,1.36],[2.1,1.47],[2.9,1.46],[3.45,1.36],[3.84,1.0]],pil:[1.62,2.5,3.32],doors:[1.18,2.36,3.2],style:'rund'},
 kompakt:{L:4.28,W:1.80,wb:[.86,3.50],r:.33,front:.34,
  top:[[0,.62],[.08,.72],[.5,.85],[1.15,.96],[2.4,.98],[3.8,1.04],[4.2,1.0],[4.28,.84]],
  roof:[[1.08,.93],[1.95,1.36],[2.45,1.45],[3.2,1.43],[3.8,1.33],[4.2,1.0]],pil:[1.92,2.75,3.55],doors:[1.32,2.6,3.42],style:'scharf',wing:1},
 limo:{L:4.80,W:1.86,wb:[.88,3.76],r:.34,front:.32,
  top:[[0,.62],[.08,.72],[.55,.85],[1.45,.96],[2.6,.97],[3.9,1.02],[4.55,1.04],[4.72,1.0],[4.8,.82]],
  roof:[[1.35,.93],[2.25,1.36],[2.75,1.43],[3.3,1.41],[3.75,1.30],[4.32,1.02]],pil:[2.2,3.0,3.78],doors:[1.55,2.86,3.7],style:'premium'},
 kombi:{L:4.85,W:1.86,wb:[.88,3.78],r:.34,front:.32,
  top:[[0,.62],[.08,.72],[.55,.85],[1.45,.96],[2.6,.97],[4.2,1.02],[4.75,1.0],[4.85,.84]],
  roof:[[1.35,.93],[2.25,1.37],[2.75,1.46],[3.6,1.47],[4.35,1.42],[4.76,1.02]],pil:[2.2,3.0,3.82],doors:[1.55,2.86,3.7],style:'premium'},
 suv:{L:4.72,W:1.94,wb:[.90,3.74],r:.38,front:.40,lift:.12,
  top:[[0,.80],[.08,.92],[.5,1.06],[1.3,1.14],[2.5,1.15],[4.0,1.2],[4.6,1.17],[4.72,1.0]],
  roof:[[1.2,1.1],[1.95,1.56],[2.45,1.68],[3.4,1.68],[4.15,1.6],[4.62,1.2]],pil:[1.95,2.85,3.7],doors:[1.42,2.72,3.56],style:'suv'},
 sport:{L:4.52,W:1.90,wb:[.90,3.44],r:.35,front:.28,
  top:[[0,.54],[.08,.63],[.5,.76],[1.2,.86],[2.0,.89],[3.1,.95],[3.9,.95],[4.4,.88],[4.52,.72]],
  roof:[[1.32,.84],[2.12,1.2],[2.55,1.29],[3.0,1.26],[3.7,1.08],[4.3,.89]],pil:[2.1,2.95],doors:[1.62,3.02],style:'sport',wing:2},
 super:{L:4.58,W:2.0,wb:[.98,3.62],r:.355,front:.24,
  top:[[0,.42],[.08,.5],[.5,.66],[1.05,.82],[1.7,.86],[2.9,.93],[3.7,.95],[4.4,.92],[4.58,.74]],
  roof:[[1.12,.78],[2.02,1.1],[2.42,1.17],[2.85,1.14],[3.6,1.0],[4.25,.9]],pil:[2.0,2.78],doors:[1.6,2.9],style:'super',wing:3},
 van:{L:5.9,W:2.02,wb:[.98,4.62],r:.36,front:.42,van:1,lift:.1,
  top:[[0,.80],[.08,.95],[.35,1.12],[.8,1.24],[1.6,1.28],[5.7,1.3],[5.86,1.28],[5.9,1.1]],
  roof:[[.7,1.18],[1.45,2.12],[1.8,2.42],[2.4,2.52],[5.4,2.52],[5.84,2.44],[5.89,1.2]],pil:[1.5,2.2],doors:[1.0,2.15,3.4],style:'van'},
};
const S=2048;
const ARCH=1.19;

function ringSide(y01){ // Querschnitt der Flanke: Breitenfaktor über Höhe 0..1
  const p=[[0,.93],[.1,.975],[.3,.985],[.55,1.0],[.74,.992],[.88,.965],[1,.915]];
  for(let i=0;i<p.length-1;i++)if(y01<=p[i+1][0]){const t=smooth(p[i][0],p[i+1][0],y01);return lerp(p[i][1],p[i+1][1],t)}return .915}

export function buildBody(m){
  const top=curve(m.top),roof=curve(m.roof),L=m.L,hw=m.W/2,lift=m.lift||0;
  const bot=curve([[0,m.front],[.12,.235+lift],[.6,.19+lift],[L-.6,.2+lift],[L-.1,.27+lift],[L,.4+lift]]);
  const sp=m.style==='super'||m.style==='sport';
  const wid=curve([[0,.72],[.06,.80],[.2,.895],[.5,.965],[1.0,1],[L*.45,sp?.955:.985],[L-1.0,1],[L-.45,.965],[L-.14,.9],[L-.04,.83],[L,.74]]);
  const pos=[],uv=[],nor=[],idxGroups=[];
  const zs=[];{const n=54;for(let i=0;i<=n;i++){let t=i/n;t=t<.12?t*t/.12*.55+t*.45:t>.88?1-((1-t)**2/.12*.55+(1-t)*.45):t;zs.push(t*L)}}
  // --- Unterteil ---
  const nSide=13,nTop=8,half=[];
  const grid=[];
  for(const z of zs){const yb=bot(z),yt=top(z),w=hw*wid(z),row=[];
    const bulge=sp?.02*Math.exp(-(((z-m.wb[1])/.55)**2))+.012*Math.exp(-(((z-m.wb[0])/.5)**2)):.012*Math.exp(-(((z-m.wb[1])/.5)**2))+.012*Math.exp(-(((z-m.wb[0])/.5)**2));
    row.push([0,yb],[w*.6,yb]);
    const crown=.045*(1-Math.abs(z/L-.5)*.4),ye=yt-crown;
    for(let i=0;i<=nSide;i++){const t=i/nSide;row.push([w*(ringSide(t)+bulge*smooth(.1,.5,t)*1.2),lerp(yb,ye,t)])}
    for(let i=1;i<=nTop;i++){const t=i/nTop,a=t*Math.PI/2;const x=w*.915*Math.cos(a)**.9*(i===nTop?0:1);
      let y=ye+crown*(1-(x/(w*.915))**2)**.55;
      if(sp&&z<m.wb[0]+.7){const xx=x/w;y+=.022*Math.exp(-(((xx-.72)/.16)**2))*smooth(.1,.6,z)*smooth(m.wb[0]+.7,m.wb[0]+.1,z)}
      row.push([x,y])}
    grid.push(row)}
  addLoft(grid,zs,'body');
  // --- Dach und Scheiben ---
  const r0=m.roof[0][0],r1=m.roof[m.roof.length-1][0],nz=34,zr=[],g2=[];
  const base=m.van?.93:sp?.86:.885,rw=m.van?.80:sp?.60:m.style==='suv'?.68:.64;
  for(let i=0;i<=nz;i++){const z=lerp(r0,r1,i/nz);zr.push(z);
    const yb=top(z)-.07,yr=Math.max(roof(z),yb+.004),h=yr-yb,k=clamp((yr-top(z))/(Math.max(...m.roof.map(p=>p[1]))-top(z)));
    const wb=hw*wid(z)*base,wr=hw*lerp(base,rw,Math.pow(k,.8))*wid(z)**.5;const row=[[wb,yb]];
    for(let j=1;j<=6;j++){const t=j/6;row.push([lerp(wb,wr,t)+Math.sin(t*Math.PI)*.018*k,yb+h*t*(m.van?.9:.86)])}
    const ys=yb+h*(m.van?.9:.86);
    for(let j=1;j<=8;j++){const a=j/8*Math.PI/2,x=j===8?0:wr*Math.cos(a)**.75;row.push([x,ys+(yr-ys)*Math.sin(a)**(m.van?.55:.7)])}
    g2.push(row)}
  addLoft(g2,zr,'roof');

  function addLoft(grid,zs,kind){const base0=pos.length/3,m1=grid[0].length,N=grid.length;
    // Punkte rechts, dann gespiegelt links; Mitte wird doppelt geführt
    const P=[];for(const s of[1,-1])for(let i=0;i<N;i++)for(let j=0;j<m1;j++)P.push([grid[i][j][0]*s,grid[i][j][1],zs[i]]);
    const id=(s,i,j)=>s*N*m1+i*m1+j;const tris=[];
    for(let s=0;s<2;s++)for(let i=0;i<N-1;i++)for(let j=0;j<m1-1;j++){const a=id(s,i,j),b=id(s,i,j+1),c=id(s,i+1,j),d=id(s,i+1,j+1);
      if(s===0)tris.push([a,c,b,j],[b,c,d,j]);else tris.push([a,b,c,j],[b,d,c,j])}
    if(kind==='body')for(const i of[0,N-1]){ // Front- und Heckkappe
      for(let j=0;j<m1-1;j++){const a=id(0,i,j),b=id(0,i,j+1),c=id(1,i,j),d=id(1,i,j+1);
        if(i===0)tris.push([a,b,c,99],[b,d,c,99]);else tris.push([a,c,b,98],[b,c,d,98])}}
    for(const t of tris)[t[1],t[2]]=[t[2],t[1]]; // außen = Vorderseite
    // Normalen glätten, Mittelnaht verschweißen
    const n=P.map(()=>[0,0,0]);const weld=new Map(),w=P.map((p,i)=>{const k=p.map(v=>Math.round(v*2000)).join();if(!weld.has(k))weld.set(k,i);return weld.get(k)});
    const fn=t=>{const[a,b,c]=t.map(i=>P[i]);const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];return[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]};
    for(const t of tris){const f=fn(t.slice(0,3));for(let k=0;k<3;k++)for(let q=0;q<3;q++)n[w[t[k]]][q]+=f[q]}
    const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
    for(const t of tris){const f=unit(fn(t.slice(0,3)));const j=t[3];const zc=(P[t[0]][2]+P[t[1]][2]+P[t[2]][2])/3;const right=P[t[0]][0]+P[t[1]][0]+P[t[2]][0]>0;
      let reg;
      if(kind==='body'){reg=j===99||(zc<.34&&f[2]<-.33)?'front':j===98||(zc>L-.4&&f[2]>.45)?'rear':j<2?'under':j<nSide+2?(right?'sideR':'sideL'):'top'}
      else reg=m.van&&f[2]>.5?'rear':j<6?(right?'sideR':'sideL'):'top';
      for(let k=0;k<3;k++){const p=P[t[k]];pos.push(p[0],p[1],p[2]-L/2);nor.push(...unit(n[w[t[k]]]));uv.push(...mapUV(reg,p,m))}}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return g}

/* ---------- Texturaufteilung ---------- */
const H=m=>m.van?2.6:1.75;
// Felder in Atlas-Pixeln (Ursprung oben links)
const REG={sideL:[0,0,2048,512],sideR:[0,512,2048,512],top:[0,1024,2048,512],front:[0,1536,1024,512],rear:[1024,1536,1024,512]};
function mapUV(reg,p,m){const[x,y,z]=p,h=H(m);let u,v;
  if(reg==='under')return[.001,.499*0+.001];
  const R=REG[reg];
  if(reg==='sideL'){u=z/m.L;v=1-y/h}else if(reg==='sideR'){u=1-z/m.L;v=1-y/h}
  else if(reg==='top'){u=z/m.L;v=x/(m.W*1.04)+.5}
  else if(reg==='front'){u=-x/(m.W*1.04)+.5;v=1-y/h}else{u=x/(m.W*1.04)+.5;v=1-y/h}
  u=clamp(u,.002,.998);v=clamp(v,.003,.997);
  return[(R[0]+u*R[2])/S,1-(R[1]+v*R[3])/S]}

const PAINT='rgba(255,255,255,1)';
/* Drei Ebenen: C Farbe (Lack = Maske), M Material (r=Lackmaske g=Rauheit b=Metall), E Licht (r=Front g=Heck b=Blinker/Blau) */
export function paintAtlas(m,opt={}){
  const sz=opt.size||1024;const mk=()=>{const[c,x]=canvas(sz,sz);x.scale(sz/S,sz/S);return[c,x]};
  const[cC,C]=mk(),[cM,M]=mk(),[cE,E]=mk();
  C.fillStyle='#888';C.fillRect(0,0,S,S);M.fillStyle='rgb(255,70,20)';M.fillRect(0,0,S,S);E.fillStyle='#000';E.fillRect(0,0,S,S);
  const h=H(m),top=curve(m.top),roof=curve(m.roof),L=m.L,lift=m.lift||0;
  C.fillStyle='#050505';C.fillRect(0,0,6,6);
  // Zeichnen in Metern: setzt Transformationsrahmen je Feld
  const frame=(reg,fn)=>{const R=REG[reg];for(const x of[C,M,E]){x.save();x.beginPath();x.rect(...R);x.clip();x.translate(R[0],R[1]);
      if(reg==='sideL')x.transform(R[2]/L,0,0,-R[3]/h,0,R[3]);
      else if(reg==='sideR')x.transform(-R[2]/L,0,0,-R[3]/h,R[2],R[3]);
      else if(reg==='top')x.transform(R[2]/L,0,0,R[3]/(m.W*1.04),0,R[3]/2);
      else x.transform((reg==='front'?-1:1)*R[2]/(m.W*1.04),0,0,-R[3]/h,R[2]/2,R[3])}
    fn();for(const x of[C,M,E])x.restore()};
  const path=(x,pts,close=true)=>{x.beginPath();pts.forEach((p,i)=>p.length===6?x.bezierCurveTo(...p):x[i?'lineTo':'moveTo'](p[0],p[1]));if(close)x.closePath()};
  // Fläche füllen: Farbe, Material [Lackmaske,Rauheit,Metall]
  const mat=([p,r,me])=>`rgb(${p*255|0},${r*255|0},${me*255|0})`;
  const fill=(pts,col,ma,em)=>{path(C,pts);C.fillStyle=col;C.fill();path(M,pts);M.fillStyle=mat(ma);M.fill();if(em){path(E,pts);E.fillStyle=em;E.fill()}};
  const line=(pts,w,col='#0a0a0a',ma=[0,.7,0])=>{for(const[x,s]of[[C,col],[M,mat(ma)]]){path(x,pts,false);x.lineWidth=w;x.strokeStyle=s;x.lineCap='round';x.lineJoin='round';x.stroke()}};
  const circ=(cx,cy,r,col,ma,em)=>{for(const[x,s]of[[C,col],[M,mat(ma)],em&&[E,em]].filter(Boolean)){x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle=s;x.fill()}};
  const glass=[0,.04,.0],gCol='#07090b',black=[0,.45,0],chrome=[0,.12,1];
  const rrect=(x0,y0,x1,y1,r)=>{const p=[];for(const[cx,cy,a]of[[x1-r,y1-r,0],[x0+r,y1-r,1],[x0+r,y0+r,2],[x1-r,y0+r,3]])for(let i=0;i<=5;i++){const t=(a+i/5)*Math.PI/2;p.push([cx+Math.cos(t)*r,cy+Math.sin(t)*r])}return p};
  const ellipse=(cx,cy,a,b,n=24)=>Array.from({length:n},(_,i)=>[cx+a*Math.cos(i/n*6.2832),cy+b*Math.sin(i/n*6.2832)]);
  const st=m.style,sp=st==='sport'||st==='super';
  /* --- Flanken --- */
  for(const reg of['sideL','sideR'])frame(reg,()=>{
    // Schweller und Radlaufkanten
    const yb=.19+lift;
    fill([[0,0],[L,0],[L,yb+.07],[0,yb+.07]],'#0c0d0e',black);
    if(st==='suv'||m.van)fill([[.3,0],[L-.3,0],[L-.3,yb+.15],[.3,yb+.15]],'#141516',[0,.75,0]);
    for(const w of m.wb){const R0=m.r*ARCH;
      if(st==='suv')circ(w,m.r,R0+.07,'#141516',[0,.75,0]);else circ(w,m.r,R0+.018,'#111',[0,.5,0]);
      circ(w,m.r,R0,'#030303',[0,1,0])}
    // Fensterband
    const a0=m.roof[0][0],a1=m.roof[m.roof.length-1][0],band=[],lo=z=>top(z)+.012;
    const zs0=a0+(m.van?.34:sp?.42:.46),zs1=m.van?m.pil[1]+.05:a1-(st==='limo'||st==='premium'&&L<4.82?.52:sp?.62:.3);
    const hi=z=>Math.max(lo(z),top(z)-.07+(roof(z)-top(z)+.07)*.80);
    for(let i=0;i<=30;i++){const z=lerp(zs0,zs1,i/30);band.push([z,lo(z)])}
    for(let i=30;i>=0;i--){const z=lerp(zs0+.02,zs1-.06,i/30);band.push([z,hi(z)])}
    fill(band,'#050607',[0,.25,0]);
    // einzelne Scheiben mit Dichtung
    const cuts=[zs0,...m.pil.filter(p=>p>zs0+.25&&p<zs1-.2),zs1];
    for(let k=0;k<cuts.length-1;k++){const p=[],q0=cuts[k]+(k?.03:.03),q1=cuts[k+1]-(k<cuts.length-2?.03:.04);for(let i=0;i<=12;i++){const z=lerp(q0,q1,i/12);p.push([z,lo(z)+.018])}for(let i=12;i>=0;i--){const z=lerp(q0+.01,q1-.03,i/12);p.push([z,Math.max(lo(z)+.018,hi(z)-.02)])}fill(p,gCol,glass)}
    if(st==='premium')line(band.slice(0,31),.014,'#d8dade',chrome);
    // Fugen: Türen, Hauben, Stoßfänger
    const gap=.009;for(const z of m.doors){const b=yb+.13,t=top(z)-.02;line([[z,t],[z+(z===m.doors[0]?-.03:.02),(t+b)/2],[z,b]],gap)}
    line([[m.doors[0],yb+.13],[m.doors[m.doors.length-1],yb+.13]],gap);
    line([[.42,top(.42)-.06],[.46,.5+lift],[.48,.3+lift]],gap);line([[L-.42,top(L-.42)-.1],[L-.44,.5+lift],[L-.46,.3+lift]],gap);
    // Sicken: Licht und Schatten auf Lack
    const crease=(y0,y1,al)=>{C.lineWidth=.014;path(C,[[.5,y0],[L*.5,lerp(y0,y1,.45)],[L-.3,y1]],false);C.strokeStyle=`rgba(0,0,0,${al})`;C.stroke();path(C,[[.5,y0+.016],[L*.5,lerp(y0,y1,.45)+.016],[L-.3,y1+.016]],false);C.strokeStyle=`rgba(255,255,255,${al*1.3})`;C.stroke()};
    crease(top(1)-.17,top(L-.4)-.17,.16);crease(.36+lift,.42+lift,.12);
    // Türgriffe, Tankklappe
    for(let k=0;k<m.doors.length-1;k++){const z=m.doors[k+1]-.16;if(sp){line([[z-.09,top(z)-.13],[z+.07,top(z)-.125]],.012)}else{fill(rrect(z-.11,top(z)-.15,z+.09,top(z)-.118,.014),'#777',[1,.25,.2]);line([[z-.1,top(z)-.157],[z+.08,top(z)-.157]],.008)}}
    // Seitliche Leuchten
    const yh=top(.25);
    fill([[0,yh-.13],[.34,yh-.06],[.42,yh+.005],[.2,yh-.005],[0,yh-.04]],'#15181b',[0,.06,.2]);
    fill([[.12,yh-.075],[.3,yh-.04],[.3,yh-.028],[.12,yh-.06]],'#dfe8ef',[0,.1,.4],'#a00');
    const yr=top(L-.3);
    if(m.van)fill(rrect(L-.12,1.0,L,1.6,.02),'#5d0508',[0,.08,0],'#0a0');
    else fill([[L,yr-.22],[L-.2,yr-.17],[L-.38,yr-.06],[L-.3,yr-.03],[L,yr-.05]],'#5d0508',[0,.08,0],'#080');
    if(sp){fill([[m.wb[1]-.75,.55],[m.wb[1]-.5,.78],[m.wb[1]-.46,.62],[m.wb[1]-.5,.5]],'#060606',black);}
    opt.side&&opt.side({C,M,E,fill,line,rrect,circ,top,L,h,flip:reg==='sideR',mat});
  });
  /* --- Draufsicht --- */
  frame('top',()=>{const hw=m.W/2,a0=m.roof[0][0],rp=m.roof,a1=rp[rp.length-1][0];
    const zt=rp.reduce((p,c)=>c[1]>p[1]?c:p)[0];
    // Haubenfuge
    line([[.32,-hw*.72],[a0+.02,-hw*.8]],.01);line([[.32,hw*.72],[a0+.02,hw*.8]],.01);
    for(const s of[1,-1]){C.lineWidth=.02;path(C,[[.4,s*hw*.36],[a0,s*hw*.52]],false);C.strokeStyle='rgba(0,0,0,.13)';C.stroke();path(C,[[.4,s*hw*.33],[a0,s*hw*.49]],false);C.strokeStyle='rgba(255,255,255,.18)';C.stroke()}
    // Scheibe vorn, hinten
    const w0=a0-.03,w1=lerp(a0,zt,.74);
    fill([[w0,-hw*.98],[w1,-hw*.70],[w1,hw*.70],[w0,hw*.98]],'#040505',[0,.3,0]);
    fill([[w0+.13,-hw*.9],[w1-.04,-hw*.60],[w1-.04,hw*.60],[w0+.13,hw*.9]],gCol,glass);
    line([[w0+.09,-hw*.1],[w0+.2,-hw*.72]],.014);line([[w0+.07,hw*.62],[w0+.18,-hw*.02]],.014);
    if(!m.van){const r0=lerp(zt,a1,sp?.42:.56),r1=a1+.02;
      fill([[r0,-hw*.62],[r1,-hw*.86],[r1,hw*.86],[r0,hw*.62]],'#040505',[0,.3,0]);
      if(st==='super'){for(let i=0;i<5;i++){const z=lerp(r0,r1,(i+.6)/5.6);line([[z,-hw*.45],[z,hw*.45]],.03,'#1c1d1f')}}
      else{fill([[r0+.04,-hw*.55],[r1-.05,-hw*.78],[r1-.05,hw*.78],[r0+.04,hw*.55]],gCol,glass);for(let i=1;i<9;i++){const z=lerp(r0+.04,r1-.05,i/9);line([[z,-hw*.6],[z,hw*.6]],.004,'#2a2018',[0,.3,0])}}
      if(a1<L-.35)line([[a1+.05,-hw*.7],[a1+.05,hw*.7],[L-.1,hw*.72],[L-.1,-hw*.72],[a1+.05,-hw*.7]],.009);
      if(opt.glassRoof)fill([[w1+.1,-hw*.55],[r0-.12,-hw*.55],[r0-.12,hw*.55],[w1+.1,hw*.55]],gCol,glass)}
    opt.top&&opt.top({C,M,E,fill,line,rrect,L,hw,a0,a1,zt,mat});
  });
  /* --- Front --- */
  frame('front',()=>{const hw=m.W/2,yt=top(.12),yb=m.front;
    const lo=yb,gy=yt-.10;
    // unterer Lufteinlass
    fill([[-hw*.62,lo+.0],[hw*.62,lo+.0],[hw*.7,lo+.1],[hw*.55,lo+.17],[-hw*.55,lo+.17],[-hw*.7,lo+.1]],'#070808',black);
    for(let i=0;i<5;i++)line([[-hw*.6,lo+.02+i*.03],[hw*.6,lo+.02+i*.03]],.006,'#1f2123');
    if(!m.van)for(const s of[1,-1])fill([[s*hw*.74,lo+.03],[s*hw*.92,lo+.06],[s*hw*.93,lo+.22],[s*hw*.8,lo+.17]],'#070808',black);
    // Kühlergrill je Stil
    if(st==='premium'||st==='suv'||st==='van'){const w=hw*(st==='premium'?.42:.46),y0=lo+.2,y1=yt-.05;
      const p=[[-w*.8,y0],[w*.8,y0],[w,y0+.06],[w*.94,y1],[-w*.94,y1],[-w,y0+.06]];fill(p,'#060707',black);for(let i=1;i<7;i++)line([[-w*.93,lerp(y0,y1,i/7)],[w*.93,lerp(y0,y1,i/7)]],.009,st==='premium'?'#a9adb2':'#303336',st==='premium'?chrome:black);line([...p,p[0]],.016,'#dfe2e6',chrome)}
    else if(st==='scharf'||st==='rund')fill([[-hw*.62,gy-.05],[hw*.62,gy-.05],[hw*.6,gy-.005],[-hw*.6,gy-.005]],'#060707',black);
    // Emblem (eigenes Zeichen)
    circ(0,yt-.055,.042,'#c9ced3',chrome);circ(0,yt-.055,.032,'#0a3a66',[0,.2,.3]);
    // Scheinwerfer
    for(const s of[1,-1]){const x0=s*hw*(sp?.58:.52),x1=s*hw*.99,y=yt-.02;
      const hh=st==='rund'?.17:st==='super'?.08:.115;
      fill([[x0,y-hh*.75],[lerp(x0,x1,.5),y-hh],[x1,y-hh*.8],[x1,y+.07],[lerp(x0,x1,.5),y+.02],[x0,y-hh*.25]],'#101316',[0,.05,.2]);
      const n=st==='rund'?1:st==='premium'?3:2;
      if(st==='rund'){const cx=lerp(x0,x1,.42);fill(ellipse(cx,y-.07,.085,.075),'#c6ced6',[0,.08,.6],'#500');fill(ellipse(cx,y-.07,.05,.045),'#fff',[0,.1,0],'#f00')}
      else for(let i=0;i<n;i++){const cx=lerp(x0,x1,.24+.24*i);fill(ellipse(cx,y-hh*.52,.038,.028),'#e8f0f6',[0,.08,.3],'#f00')}
      line([[lerp(x0,x1,.08),y-hh*.18],[lerp(x0,x1,.55),y-.0],[x1,y+.035]],.013,'#fff',[0,.2,0]);
      E.lineWidth=.015;path(E,[[lerp(x0,x1,.08),y-hh*.18],[lerp(x0,x1,.55),y-.0],[x1,y+.035]],false);E.strokeStyle='#c00';E.stroke();
      const yi=y-hh-.012;fill([[lerp(x0,x1,.35),yi-.008],[x1,yi+.004],[x1,yi+.02],[lerp(x0,x1,.35),yi+.008]],'#7a4a10',[0,.2,0],s>0?'#0000ff':'#000080')}
    plate(0,lo+.21-(st==='super'?.08:0),false);
    opt.front&&opt.front({C,M,E,fill,line,rrect,hw,yt,yb,mat});
  });
  /* --- Heck --- */
  frame('rear',()=>{const hw=m.W/2,yt=top(L-.22),yb=.3+lift;
    fill([[-hw,0],[hw,0],[hw*.95,yb+.12],[hw*.6,yb+.17],[-hw*.6,yb+.17],[-hw*.95,yb+.12]],'#0b0c0d',[0,.55,0]);
    if(sp||st==='scharf')for(let i=-3;i<=3;i++)if(i)line([[i*.13,yb-.05],[i*.13,yb+.1]],.014,'#1f2022');
    if(m.van){line([[0,.4],[0,2.5]],.012);for(const s of[1,-1]){fill(rrect(s*hw*.14,1.42,s*hw*.7,2.18,.05).map(p=>p),gCol,glass);fill(rrect(Math.min(s*hw*.8,s*hw*.99),.95,Math.max(s*hw*.8,s*hw*.99),1.6,.02),'#6d0709',[0,.08,0],'#0c0')}}
    else{const y=yt-.1,band=st!=='rund'&&st!=='suv';
      // Leuchtenband
      if(band){fill([[-hw*.98,y-.07],[hw*.98,y-.07],[hw*.98,y+.045],[-hw*.98,y+.045]].map(([a,b])=>[a,b]),'#120304',[0,.07,0]);line([[-hw*.9,y+.012],[hw*.9,y+.012]],.018,'#a01015',[0,.1,0]);E.lineWidth=.02;path(E,[[-hw*.92,y+.012],[hw*.92,y+.012]],false);E.strokeStyle='#070';E.stroke()}
      for(const s of[1,-1]){const x0=s*hw*.56,x1=s*hw*.99;
        fill([[x0,y-.065],[x1,y-.085],[x1,y+.06],[x0,y+.04]],'#5a0508',[0,.07,0],'#030');
        for(let i=0;i<(st==='premium'?3:2);i++){const yy=y-.05+i*.036;fill([[x0+s*.03,yy],[x1,yy-.004],[x1,yy+.017],[x0+s*.03,yy+.014]],'#d11a20',[0,.12,0],'#0f0')}
        fill([[x0+s*.05,y+.032],[x1,y+.04],[x1,y+.056],[x0+s*.05,y+.046]],'#8a4a0a',[0,.15,0],s>0?'#0000ff':'#000080')}
      circ(0,y-.005,.042,'#c9ced3',chrome);circ(0,y-.005,.032,'#0a3a66',[0,.2,.3]);
      line([[-hw*.62,yb+.3],[hw*.62,yb+.3]],.007)}
    plate(0,m.van?.78:yt-.31,true);
    opt.rear&&opt.rear({C,M,E,fill,line,rrect,hw,yt,yb,mat});
  });
  function plate(x,y,rear){const w=.52,hh=.11;fill(rrect(x-w/2,y-hh/2,x+w/2,y+hh/2,.012),'#f4f4f2',[0,.35,0]);fill([[x-w/2,y-hh/2],[x-w/2+.045,y-hh/2],[x-w/2+.045,y+hh/2],[x-w/2,y+hh/2]],'#0a3fa8',[0,.35,0]);
    const T=opt.plate||'M LS 911';C.save();C.translate(x+.02,y-.036);C.scale(rear?1:-1,-1);C.fillStyle='#0b0b0b';C.font='700 1px "Barlow Semi Condensed","Arial Narrow",sans-serif';C.scale(.098,.098);C.textAlign='center';if(!rear){C.translate(.1,0)}C.scale(rear?1:1,1);C.fillText(T,0,0);C.restore()}
  const tex=(c,srgb)=>{const t=new THREE.CanvasTexture(c);t.anisotropy=opt.aniso||4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t};
  return{map:tex(cC,true),mra:tex(cM),em:tex(cE)}}

/* ---------- Lackmaterial ----------
 Instanz-Attribute: aPaint (Farbe), aState (Front, Heck, Blinker links, Blinker rechts) */
export function carMaterial(tex,m,{player=false,dyn=null}={}){
  const mat=player?new THREE.MeshPhysicalMaterial({clearcoat:1,clearcoatRoughness:.03,metalness:.55,roughness:.36}):new THREE.MeshStandardMaterial({metalness:.4,roughness:.3});
  mat.map=tex.map;const u=mat.userData.u={uMra:{value:tex.mra},uEm:{value:tex.em},uWh:{value:new THREE.Vector4(m.wb[0]-m.L/2,m.wb[1]-m.L/2,m.r,m.r*ARCH)},uPaint:{value:new THREE.Color('#b01218')},uState:{value:new THREE.Vector4(1,1,0,0)},uFin:{value:new THREE.Vector2(.6,.3)},uDyn:{value:dyn},uDynOn:{value:0},uBlue:{value:0}};
  const inst=!player;
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\n${inst?'attribute vec3 aPaint;attribute vec4 aState;':''}varying vec3 vPaint;varying vec4 vState;varying vec3 vLoc;varying vec3 vWN;varying vec3 vWP;uniform vec3 uPaint;uniform vec4 uState;`)
     .replace('#include <begin_vertex>',`#include <begin_vertex>\nvLoc=position;vPaint=${inst?'aPaint':'uPaint'};vState=${inst?'aState':'uState'};`)
     .replace('#include <fog_vertex>',`#include <fog_vertex>\n{mat4 mm=modelMatrix;${inst?'mm=modelMatrix*instanceMatrix;':''}vWN=normalize(mat3(mm)*objectNormal);vWP=(mm*vec4(position,1.)).xyz-cameraPosition;}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vPaint;varying vec4 vState;varying vec3 vLoc;varying vec3 vWN;varying vec3 vWP;uniform sampler2D uMra,uEm;uniform vec4 uWh;uniform vec2 uFin;uniform samplerCube uDyn;uniform float uDynOn,uBlue;vec3 gM;`)
     .replace('#include <map_fragment>',`
      if(abs(vLoc.x)>.35){vec2 q=vec2(vLoc.z,vLoc.y);if(distance(q,vec2(uWh.x,uWh.z))<uWh.w||distance(q,vec2(uWh.y,uWh.z))<uWh.w)discard;}
      vec4 tc=texture2D(map,vMapUv);gM=texture2D(uMra,vMapUv).rgb;
      vec3 lack=vPaint*(tc.rgb/.246);diffuseColor.rgb=mix(tc.rgb,lack,gM.r);`)
     .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(gM.g,${player?'uFin.y':'.26'},gM.r);`)
     .replace('#include <metalnessmap_fragment>',`float metalnessFactor=mix(gM.b,${player?'uFin.x':'.35'},gM.r);`)
     .replace('#include <emissivemap_fragment>',`{vec3 e=texture2D(uEm,vMapUv).rgb;
       totalEmissiveRadiance+=vec3(1.,.95,.86)*pow(e.r,1.5)*vState.x*9.;
       totalEmissiveRadiance+=vec3(1.,.025,.015)*pow(e.g,1.4)*vState.y*5.;
       float right=smoothstep(.75,.95,e.b),left=smoothstep(.3,.45,e.b)*(1.-right);
       totalEmissiveRadiance+=vec3(1.,.32,.0)*(left*vState.z+right*vState.w)*7.;}`)
     .replace('#include <opaque_fragment>',`{ // gespiegelte Umgebung in Lack und Glas
       if(uDynOn>.5){vec3 I=normalize(vWP),N=normalize(vWN);vec3 R=reflect(I,N);float f=.045+.955*pow(1.-max(dot(-I,N),0.),5.);
        float gl=max(gM.r,1.-smoothstep(.03,.35,gM.g));vec3 d=textureCube(uDyn,R).rgb;outgoingLight+=min(d,vec3(6.))*f*gl*${player?'1.0':'.8'};}
      }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>player?'lackP':'lackT';
  return mat}

/* ---------- Räder ---------- */
export function wheelGeometry(r=.34,w=.23,spokes=5,hi=false,style=0){
  const parts=[];const seg=hi?44:18;
  const lathe=(pts,col,rough,met)=>{const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg);g.rotateZ(-Math.PI/2);tint(g,col,rough,met);parts.push(g)};
  const h=w/2,ri=r*.735;
  lathe([[ri,-h*.86],[r*.9,-h],[r*.97,-h*.86],[r,-h*.55],[r,h*.55],[r*.97,h*.86],[r*.9,h],[ri,h*.86]],[.018,.018,.02],.88,0);
  lathe([[ri,h*.86],[ri*1.02,h*.9],[ri*.965,h*.82],[ri*.93,h*.3],[ri*.9,-h*.8]],[.62,.63,.66],.25,1);
  lathe([[0,h*-.15],[ri*.74,h*-.15],[ri*.74,h*-.3],[0,-h*.3]],[.28,.27,.27],.35,1); // Bremsscheibe
  lathe([[0,h*.74],[ri*.13,h*.72],[ri*.17,h*.5],[ri*.2,h*.1]],[.3,.31,.33],.3,1);
  lathe([[0,-h*.82],[ri,-h*.82]],[.01,.01,.01],1,0);
  const n=spokes;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;
    const mk=(da,wd)=>{const s=new THREE.Shape();const w0=ri*.14*wd,w1=ri*.10*wd;s.moveTo(ri*.1,-w0);s.lineTo(ri*.95,-w1);s.lineTo(ri*.95,w1);s.lineTo(ri*.1,w0);
      const g=new THREE.ExtrudeGeometry(s,{depth:h*.3,bevelEnabled:hi,bevelSize:.006,bevelThickness:.006,bevelSegments:1,steps:1});
      const p=g.attributes.position;for(let k=0;k<p.count;k++){const q=p.getX(k)/ri;p.setZ(k,p.getZ(k)+h*(.44-.12*Math.sin(q*3.1)))}g.computeVertexNormals();
      g.rotateZ(a+da);g.rotateY(Math.PI/2);tint(g,[.6,.61,.64],.24,1);parts.push(g.index?g.toNonIndexed():g)};
    if(style===1){mk(-.13,.62);mk(.13,.62)}else mk(0,1)}
  // Bremssattel wird im Shader nicht mitgedreht, darum weggelassen
  const G=merge(parts.map(g=>g.index?g.toNonIndexed():g));return G}
export function tint(g,col,rough,met){const n=g.attributes.position.count,c=new Float32Array(n*3),q=new Float32Array(n*2);for(let i=0;i<n;i++){c.set(col,i*3);q[i*2]=rough;q[i*2+1]=met}g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('aRM',new THREE.BufferAttribute(q,2));return g}
export function merge(gs){const names=['position','normal','color','aRM'],o=new THREE.BufferGeometry();for(const n of names){let len=0;for(const g of gs)len+=g.attributes[n].array.length;const a=new Float32Array(len);let k=0;for(const g of gs){a.set(g.attributes[n].array,k);k+=g.attributes[n].array.length}o.setAttribute(n,new THREE.BufferAttribute(a,gs[0].attributes[n].itemSize))}return o}
// Material für zusammengefügte Teile mit Farbe, Rauheit und Metall je Punkt
export function partMaterial(extra={}){const m=new THREE.MeshStandardMaterial({vertexColors:true,...extra});
  m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aRM;varying vec2 vRM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRM=aRM;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRM;').replace('#include <roughnessmap_fragment>','float roughnessFactor=vRM.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vRM.y;')};
  m.customProgramCacheKey=()=>'teile';return m}
const box=(w,h,d,x,y,z,col,r=.5,me=0)=>{const g=new THREE.BoxGeometry(w,h,d).toNonIndexed();g.translate(x,y,z);return tint(g,col,r,me)};
export {box};

/* Anbauteile: Spiegel, Radhäuser, Auspuff, Flügel, Blaulichtbalken */
export function partsGeometry(m,{wing=0,police=false,hi=false}={}){
  const p=[],hw=m.W/2,L=m.L,top=curve(m.top),lift=m.lift||0,D=[.012,.012,.013];
  for(const w of m.wb){const g=new THREE.CylinderGeometry(m.r*1.2,m.r*1.2,m.W*.9,18,1,false).toNonIndexed();g.rotateZ(Math.PI/2);g.translate(0,m.r+.0,w-L/2);
    const pp=g.attributes.position,nn=g.attributes.normal;for(let i=0;i<pp.count;i++){nn.setXYZ(i,0,-1,0);if(Math.abs(pp.getX(i))>hw*.6)pp.setX(i,Math.sign(pp.getX(i))*hw*.6)}p.push(tint(g,[.004,.004,.004],1,0));
    for(const s of[1,-1]){const n=20,R=m.r*1.205,x0=hw*.58,x1=hw*.965,v=[],nn=[];for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,q=(t,x)=>[s*x,m.r+Math.sin(t)*R,w-L/2+Math.cos(t)*R];for(const p3 of[q(a,x0),q(a,x1),q(b,x1),q(a,x0),q(b,x1),q(b,x0)])v.push(...p3)}
      for(let i=0,l=v.length;i<l;i+=9)v.push(...v.slice(i,i+3),...v.slice(i+6,i+9),...v.slice(i+3,i+6));
      const h=new THREE.BufferGeometry();h.setAttribute('position',new THREE.Float32BufferAttribute(v,3));h.setAttribute('normal',new THREE.Float32BufferAttribute(v.map((_,i)=>i%3===1?-1:0),3));p.push(tint(h,[.008,.008,.009],1,0))}}
  p.push(box(m.W*.8,.12,L*.86,0,.24+lift,0,D,1));
  const zm=m.roof[0][0]+(m.van?.3:.42),ym=top(zm)+.075;
  for(const s of[1,-1]){const g=new THREE.SphereGeometry(1,hi?18:10,hi?12:7).toNonIndexed();g.scale(.105,m.van?.16:.068,.075);g.translate(s*(hw*.99+.05),ym+(m.van?.12:0),zm-L/2);p.push(tint(g,m.style==='premium'||m.style==='super'?[.03,.03,.035]:[.05,.05,.055],.25,.1));
    p.push(box(.16,.025,.05,s*(hw*.9),ym-.045,zm-L/2,D,.5))}
  // Auspuff
  const ex=m.style==='super'?[-.12,.12]:m.style==='sport'||m.style==='scharf'?[-.62,-.5,.5,.62]:m.van?[-.5]:[-.55,.55];
  for(const x of ex){const g=new THREE.CylinderGeometry(.045,.045,.12,hi?20:10,1,true).toNonIndexed();g.rotateX(Math.PI/2);g.translate(x,.3+lift,L/2-.03);p.push(tint(g,[.55,.55,.57],.2,1));const c=new THREE.CircleGeometry(.04,12).toNonIndexed();c.translate(x,.3+lift,L/2+.012);p.push(tint(c,[.004,.004,.004],1,0))}
  if(wing){const heck=wing===1&&m.roof[m.roof.length-1][0]>L-.2,rz=m.roof[m.roof.length-2];const z=heck?rz[0]+.04-L/2:L/2-.2,hY=heck?rz[1]+.015:top(L-.25)+(wing>1?.2:.045);
    const wd=wing>1?m.W*.9:m.W*.72;const g=new THREE.BoxGeometry(wd,.028,wing>1?.3:.2,1,1,4).toNonIndexed();const q=g.attributes.position;for(let i=0;i<q.count;i++){const t=q.getZ(i)/.3+.5;q.setY(i,q.getY(i)+t*t*.05)}g.computeVertexNormals();g.translate(0,hY,z);p.push(tint(g,[.02,.02,.022],.28,.1));
    if(wing>1)for(const s of[1,-1]){p.push(box(.022,.2,.14,s*wd*.32,hY-.1,z,D,.4));p.push(box(.018,.13,.32,s*wd*.5,hY+.02,z,D,.3))}}
  if(police){const zr=m.roof.reduce((a,c)=>c[1]>a[1]?c:a),y=zr[1]+.07;p.push(box(1.12,.04,.26,0,y-.045,zr[0]+.1-L/2,[.02,.02,.02],.4));p.push(box(.3,.085,.24,0,y+.015,zr[0]+.1-L/2,[.6,.6,.62],.3))}
  return merge(p)}
export function lightbarGeometry(m){const zr=m.roof.reduce((a,c)=>c[1]>a[1]?c:a),y=zr[1]+.085,gs=[];for(const s of[-1,1]){const g=new THREE.CapsuleGeometry(.055,.32,4,10).toNonIndexed();g.rotateZ(Math.PI/2);g.scale(1,.9,1.9);g.translate(s*.38,y,zr[0]+.1-m.L/2);gs.push(tint(g,[s<0?1:0,s>0?1:0,0],.1,0))}return merge(gs)}

/* ---------- Polizei-Beklebung ---------- */
export const policeLivery={
  side({C,fill,line,M,L,top,flip,mat}){const y0=.46,y1=.72;
    const blau='#0b4fb3',gelb='#d7f205';
    fill([[.45,y0],[L-.35,y0+.02],[L-.3,y1+.03],[.55,y1-.02]],blau,[0,.4,0]);
    fill([[.45,y0-.075],[L-.38,y0-.055],[L-.36,y0+.005],[.45,y0-.015]],gelb,[0,.45,0]);
    fill([[.55,y1+.0],[L-.3,y1+.05],[L-.3,y1+.085],[.58,y1+.035]],gelb,[0,.45,0]);
    // Radläufe wieder freilegen
    C.save();C.translate(L*.505,.525);C.scale(flip?-1:1,-1);C.fillStyle='#fff';C.font='800 .26px "Barlow Semi Condensed","Arial Narrow",sans-serif';C.scale(1,1);C.textAlign='center';txt(C,'POLIZEI',.21);C.restore()},
  top({C,fill,hw,L,a0}){fill([[.45,-hw*.42],[a0-.1,-hw*.5],[a0-.1,hw*.5],[.45,hw*.42]],'#0b4fb3',[0,.4,0]);C.save();C.translate(1.0,0);C.rotate(-Math.PI/2);C.fillStyle='#fff';txt(C,'POLIZEI',.27);C.restore()},
  front({fill,hw,yb}){fill([[-hw*.9,yb+.2],[-hw*.55,yb+.22],[-hw*.55,yb+.27],[-hw*.9,yb+.26]],'#d7f205',[0,.4,0]);fill([[hw*.9,yb+.2],[hw*.55,yb+.22],[hw*.55,yb+.27],[hw*.9,yb+.26]],'#d7f205',[0,.4,0])},
  rear({C,fill,hw,yb,yt}){for(let i=-6;i<6;i++){const w=hw*.95/6,x=i*w;fill([[x,yb+.18],[x+w*.55,yb+.18],[x+w*(i<0?1:.1),yb+.29],[x+w*(i<0?.45:-.45),yb+.29]],i%2?'#d7f205':'#e02020',[0,.4,0])}}
};
function txt(C,t,s){C.save();C.scale(s/100,s/100);C.font='800 100px "Barlow Semi Condensed","Arial Narrow",sans-serif';C.textAlign='center';C.fillText(t,0,0);C.restore()}

/* ---------- Lkw und Bus ---------- */
const firmen=[['Brezn-Express','#f2b632','#5a2d0c'],['Kartoffel Krause','#2f6b2a','#fff'],['Spedition Nordlicht','#0d3b66','#bfe7ff'],['Wurst Wilhelm','#b3202a','#fff'],['Fliesen Fuchs','#e8e8e4','#c04a16'],['Gurken Gustav','#5e9732','#fff'],['Möbel Morgenrot','#f1ede4','#a3203c'],['Kaffee Kontor','#2c1a12','#e8b777']];
export function truckAtlas(i){const f=firmen[i%firmen.length];const sz=1024;const[c,x]=canvas(sz,sz),[c2,y]=canvas(sz,sz),[c3,e]=canvas(sz,sz);
  // 0..512: Planenseite 13.6 x 2.7 m · darunter Heck, Front, Fahrerhaus
  x.fillStyle=f[1];x.fillRect(0,0,1024,1024);y.fillStyle='rgb(0,150,0)';y.fillRect(0,0,1024,1024);e.fillStyle='#000';e.fillRect(0,0,1024,1024);
  const g=x.createLinearGradient(0,0,0,300);g.addColorStop(0,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(0,0,0,.22)');x.fillStyle=g;x.fillRect(0,0,1024,300);
  for(let k=0;k<26;k++){x.fillStyle=`rgba(0,0,0,${.05+.05*(k%2)})`;x.fillRect(k*40,0,3,300)}
  x.fillStyle=f[2];x.font='italic 800 118px "Barlow Semi Condensed","Arial Narrow",sans-serif';x.textAlign='center';x.textBaseline='middle';let w=x.measureText(f[0]).width;x.save();x.translate(512,140);x.scale(Math.min(1.25,860/w),1.15);x.fillText(f[0],0,0);x.restore();x.fillRect(120,222,784,8);
  x.fillStyle='#777';x.fillRect(0,288,1024,12);
  // Heck 2.5 x 2.7 (0,300,300,324)
  x.save();x.translate(0,300);x.fillStyle='#e4e4e2';x.fillRect(0,0,300,324);x.fillStyle='#9a9a98';x.fillRect(148,0,4,324);for(const q of[60,110,190,240]){x.fillStyle='#8b8d90';x.fillRect(q,0,5,324)}x.fillStyle=f[1];x.fillRect(8,30,134,120);x.fillRect(158,30,134,120);x.fillStyle=f[2];x.font='800 40px "Barlow Semi Condensed",sans-serif';x.save();x.translate(150,92);x.scale(Math.min(1,270/x.measureText(f[0]).width),1);x.fillText(f[0],0,0);x.restore();
  for(let k=0;k<10;k++){x.fillStyle=k%2?'#fff':'#d11';x.fillRect(k*30,304,30,20)}x.restore();
  // Rückleuchten (300,300,300,60)
  x.fillStyle='#111';x.fillRect(300,300,300,60);x.fillStyle='#a01014';x.fillRect(306,308,60,44);x.fillRect(534,308,60,44);e.fillStyle='#0c0';e.fillRect(306,308,60,44);e.fillRect(534,308,60,44);x.fillStyle='#e8b200';x.fillRect(400,310,100,40);x.fillStyle='#fff';x.fillRect(404,314,92,32);
  // Front Fahrerhaus 2.5x2.9 (300,360,340,394)
  x.save();x.translate(300,360);x.fillStyle=f[1];x.fillRect(0,0,340,394);x.fillStyle='#07090b';x.fillRect(18,70,304,130);y.fillStyle='rgb(0,12,0)';y.fillRect(318,430,304,130);x.fillStyle='#0d0e0f';x.fillRect(40,220,260,100);for(let k=0;k<6;k++){x.fillStyle='#34373a';x.fillRect(44,226+k*16,252,5)}x.fillStyle='#18191b';x.fillRect(0,326,340,68);x.fillStyle='#e9f1f7';x.fillRect(14,336,60,26);x.fillRect(266,336,60,26);x.fillStyle='#fff';x.fillRect(120,350,100,22);x.fillStyle=f[2];x.font='800 34px "Barlow Semi Condensed",sans-serif';x.save();x.translate(170,38);x.scale(Math.min(1,290/x.measureText(f[0]).width),1);x.fillText(f[0],0,0);x.restore();x.restore();
  e.fillStyle='#f00';e.fillRect(314,696,60,26);e.fillRect(566,696,60,26);
  // Seite Fahrerhaus 2.2x2.9 (640,360,300,394)
  x.save();x.translate(640,360);x.fillStyle=f[1];x.fillRect(0,0,300,394);x.fillStyle='#07090b';x.beginPath();x.moveTo(20,200);x.lineTo(40,84);x.lineTo(170,84);x.lineTo(170,200);x.fill();y.fillStyle='rgb(0,12,0)';y.fillRect(664,446,146,112);x.strokeStyle='#0a0a0a';x.lineWidth=3;x.strokeRect(14,70,164,270);x.fillStyle='#18191b';x.fillRect(0,340,300,54);x.restore();
  // Dunkel (960,360) Lackfläche (960,420)
  x.fillStyle='#0c0d0e';x.fillRect(940,360,84,60);x.fillStyle=f[1];x.fillRect(940,420,84,60);x.fillStyle='#d9d9d6';x.fillRect(940,480,84,60);
  const T=(c,s)=>{const t=new THREE.CanvasTexture(c);if(s)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};return{map:T(c,1),mra:T(c2),em:T(c3)}}
export const TRUCK={L:16.2,W:2.5,wb:[1.3,13.0],r:.5,truck:1};
export function truckGeometry(){const pos=[],nor=[],uv=[];
  const quad=(a,b,c,d,r,n)=>{const[u0,v0,w,h]=r;const U=[[u0,v0+h],[u0+w,v0+h],[u0+w,v0],[u0,v0]].map(([p,q])=>[p/1024,1-q/1024]);for(const[p,q]of[[a,0],[b,1],[c,2],[a,0],[c,2],[d,3]]){pos.push(...p);nor.push(...n);uv.push(...U[q])}};
  const bx=(x,y0,y1,z0,z1,f)=>{quad([-x,y0,z0],[-x,y0,z1],[-x,y1,z1],[-x,y1,z0],f.l,[-1,0,0]);quad([x,y0,z1],[x,y0,z0],[x,y1,z0],[x,y1,z1],f.r,[1,0,0]);quad([-x,y0,z1],[x,y0,z1],[x,y1,z1],[-x,y1,z1],f.b,[0,0,1]);quad([x,y0,z0],[-x,y0,z0],[-x,y1,z0],[x,y1,z0],f.f,[0,0,-1]);quad([-x,y1,z1],[x,y1,z1],[x,y1,z0],[-x,y1,z0],f.t,[0,1,0])};
  const dk=[950,370,40,40],pa=[950,430,40,40],lt=[950,490,40,40],z=-8.1;
  bx(1.25,1.22,3.95,z+2.6,8.1,{l:[0,0,1024,300],r:[0,0,1024,300],b:[0,300,300,324],f:lt,t:lt});
  bx(1.2,.95,1.24,z+2.5,8.05,{l:dk,r:dk,b:[300,300,300,60],f:dk,t:dk});
  bx(1.22,.55,3.35,z,z+2.15,{l:[640,360,300,394],r:[940,360,-300,394],b:dk,f:[300,360,340,394],t:pa});
  // Dachspoiler
  quad([1.1,3.35,z+.35],[-1.1,3.35,z+.35],[-1.1,3.9,z+1.9],[1.1,3.9,z+1.9],pa,[0,.8,-.6]);quad([-1.1,3.35,z+.35],[-1.1,3.35,z+1.9],[-1.1,3.9,z+1.9],[-1.1,3.35,z+.35],pa,[-1,0,0]);quad([1.1,3.35,z+1.9],[1.1,3.35,z+.35],[1.1,3.9,z+1.9],[1.1,3.9,z+1.9],pa,[1,0,0]);
  bx(1.18,.35,.95,z+3.6,z+9.6,{l:dk,r:dk,b:dk,f:dk,t:dk});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g}
export const truckWheels=[[-1.05,-6.75],[1.05,-6.75],[-1.05,-4.6],[1.05,-4.6],[-1.05,3.6],[1.05,3.6],[-1.05,4.95],[1.05,4.95],[-1.05,6.3],[1.05,6.3]];

/* ---------- Kaufbare Autos ---------- */
export const CARS=[
 {id:'spatz',n:'Spatz 1.2',model:'klein',preis:0,vmax:205,acc:6.0,grip:.50,brems:.5,txt:'Klein, wendig, vom Opa geerbt.',col:'#c8102e',rim:5},
 {id:'fuchs',n:'Fuchs RS',model:'kompakt',preis:6000,vmax:240,acc:7.6,grip:.62,brems:.6,txt:'Heißer Kompakter mit Heckspoiler.',col:'#1f6fd6',rim:5},
 {id:'kurier',n:'Kurier Avant',model:'kombi',preis:16000,vmax:262,acc:8.6,grip:.60,brems:.66,txt:'Familienkombi mit viel zu viel Dampf.',col:'#4b5257',rim:10},
 {id:'baron',n:'Baron V8',model:'limo',preis:34000,vmax:285,acc:9.8,grip:.68,brems:.72,txt:'Linke Spur gehört dir. Glaubt er.',col:'#0b0c0e',rim:10},
 {id:'falke',n:'Falke GT',model:'sport',preis:75000,vmax:315,acc:12.0,grip:.82,brems:.85,txt:'Heckmotor, Flügel, klebt auf der Straße.',col:'#f2b705',rim:10},
 {id:'komet',n:'Komet Zwölf',model:'super',preis:160000,vmax:350,acc:14.5,grip:.92,brems:.95,txt:'Zwölf Zylinder und kein Kofferraum.',col:'#e8590c',rim:5},
];
