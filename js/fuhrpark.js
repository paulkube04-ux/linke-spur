// Zeichnet alle Fremdfahrzeuge gebündelt (Instanzen) samt Rädern, Schatten und Lichtkegeln
import * as THREE from 'three';
import * as A from './autos.js';
import {withFog,U,GLANZ} from './stoffe.js';
import {canvas,pick} from './util.js';
import {geometrie} from './wagen.js';
export const LACK=['#c9ccd0','#e9e9e7','#0c0d0f','#3a3f45','#6b7278','#101c33','#7a1014','#1d3a63','#8a8d8f','#2b3a2e','#b8b2a4','#24272b'].map(c=>new THREE.Color(c));
export const TYPEN={corsa:{L:4.06,W:1.76},p208:{L:4.05,W:1.75},golf8:{L:4.29,W:1.79},golf2:{L:3.99,W:1.68},s3:{L:4.47,W:1.8},passat:{L:4.7,W:1.75},v60:{L:4.63,W:1.86},gt86:{L:4.24,W:1.78},m4:{L:4.79,W:1.89},p911:{L:4.49,W:1.81},range:{L:4.88,W:2.0},
 van:{L:5.9,W:2.02,eigen:1},lkw0:{L:16.2,W:2.5,lkw:1},lkw1:{L:16.2,W:2.5,lkw:1},lkw2:{L:16.2,W:2.5,lkw:1},pol0:{L:4.7,W:1.76,pol:'passat',balkenZ:.18},pol1:{L:4.63,W:1.86,pol:'v60',balkenZ:-.1},pol2:{L:4.79,W:1.89,pol:'m4',balkenZ:.2}};
const m4=new THREE.Matrix4(),w4=new THREE.Matrix4(),v3=new THREE.Vector3(),q4=new THREE.Quaternion(),e3=new THREE.Euler(),s3=new THREE.Vector3(1,1,1),one=new THREE.Vector3(1,1,1);
export function radial(n,f){const[c,x]=canvas(n,n);const d=x.createImageData(n,n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const v=f((i+.5)/n*2-1,(j+.5)/n*2-1),k=(j*n+i)*4;d.data[k]=d.data[k+1]=d.data[k+2]=255;d.data[k+3]=Math.max(0,Math.min(1,v))*255}x.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);return t}
/* Beklebung der Streifenwagen, von der Seite und von oben aufprojiziert */
function beklebung(){const[c,x]=canvas(2048,1024);x.clearRect(0,0,2048,1024);const BL='#0a3f9c',GE='#d8f000';
  // Seite: obere Hälfte, 2048 px = Fahrzeuglänge, 512 px = 1,5 m
  const Y=m=>512-m/1.5*512;x.fillStyle=BL;x.beginPath();x.moveTo(0,Y(.86));x.lineTo(2048,Y(.93));x.lineTo(2048,Y(.56));x.lineTo(0,Y(.52));x.fill();x.fillStyle=GE;x.beginPath();x.moveTo(0,Y(.50));x.lineTo(2048,Y(.54));x.lineTo(2048,Y(.47));x.lineTo(0,Y(.44));x.fill();
  x.fillStyle=GE;for(let i=0;i<4;i++){x.beginPath();x.moveTo(1700+i*95,Y(.56));x.lineTo(1745+i*95,Y(.56));x.lineTo(1790+i*95,Y(.92));x.lineTo(1745+i*95,Y(.92));x.fill()}
  x.fillStyle='#fff';x.font='800 118px "Barlow Semi Condensed","Arial Narrow",Arial';x.textAlign='center';x.textBaseline='middle';x.save();x.translate(1010,Y(.71));x.scale(1.35,1);x.fillText('POLIZEI',0,0);x.restore();
  // oben: untere Hälfte
  x.save();x.translate(0,512);x.fillStyle=BL;x.fillRect(180,0,250,512);x.fillStyle=GE;x.fillRect(150,0,24,512);x.fillStyle='#fff';x.font='800 120px "Barlow Semi Condensed","Arial Narrow",Arial';x.save();x.translate(305,256);x.rotate(Math.PI/2);x.scale(1,1.3);x.fillText('POLIZEI',0,8);x.restore();x.fillStyle=BL;x.fillRect(1790,0,258,512);x.fillStyle='#fff';x.save();x.translate(1920,256);x.rotate(-Math.PI/2);x.fillText('POLIZEI',0,8);x.restore();x.restore();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
/* Ein Material für alle echten Verkehrsautos: Lackmaske, Leuchten und Glas stecken in den Punkten */
export function verkehrMaterial(u,pol){const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});const U2={uDyn:u.uDyn,uDynOn:u.uDynOn,uBek:{value:pol?pol.t:null},uLen:{value:pol?pol.L:1}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U2);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aRM;attribute float aLi;attribute vec3 aPaint;attribute vec4 aState;varying vec2 vRM;varying float vLi;varying vec3 vPa,vLoc,vWN,vWP,vLN;varying vec4 vSt;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nvRM=aRM;vLi=aLi;vPa=aPaint;vSt=aState;vLoc=position;vLN=objectNormal;')
     .replace('#include <fog_vertex>','#include <fog_vertex>\n{mat4 mm=modelMatrix*instanceMatrix;vWN=mat3(mm)*objectNormal;vWP=(mm*vec4(position,1.)).xyz-cameraPosition;}');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRM;varying float vLi;varying vec3 vPa,vLoc,vWN,vWP,vLN;varying vec4 vSt;uniform samplerCube uDyn;uniform float uDynOn,uLen;uniform sampler2D uBek;float ist(float k){return step(abs(vLi-k),.45);}')
     .replace('#include <color_fragment>',`{float nd=length(vWP);if(nd<5.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(2.4,5.,nd))discard;}
      diffuseColor.rgb=mix(vColor,vPa,ist(1.));${pol?`
      if(ist(1.)>.5){vec2 q=vec2(vLoc.z/uLen+.5,clamp(vLoc.y/1.5,0.,1.)*.5+.5);vec3 an=abs(normalize(vLN));if(vLoc.x<0.)q.x=q.x;else q.x=q.x;if(an.y>.62&&vLoc.y>.6){q=vec2(vLoc.z/uLen+.5,.25+vLoc.x/1.9*.5);if(vLoc.z>-.9&&vLoc.z<1.5)q.x=-1.;}else if(an.z>.75){q.x=vLoc.z>0.?.97:.03;if(vLoc.y>.62)q.x=-1.;}
       else if(vLoc.x>0.){float z=vLoc.z/uLen+.5;if(z>.32&&z<.68)q.x=.986-z;}
       if(q.x>0.){vec4 b=texture2D(uBek,q);diffuseColor.rgb=mix(diffuseColor.rgb,b.rgb,b.a);}}`:''}
      diffuseColor.rgb*=smoothstep(.05,.4,vLoc.y)*.5+.5;`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=vRM.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vRM.y;')
     .replace('#include <emissivemap_fragment>',`{float re=ist(2.)*step(0.,vLoc.z);float bl=smoothstep(.62,.72,abs(vLoc.x))*(vLoc.x<0.?vSt.z:vSt.w)*(ist(2.)+ist(3.));totalEmissiveRadiance+=vec3(1.,.025,.015)*re*vSt.y*4.2+vec3(1.,.95,.86)*ist(3.)*vSt.x*5.+vec3(1.,.3,.0)*bl*7.;}`)
     .replace('#include <opaque_fragment>',`{if(uDynOn>.5){vec3 I=normalize(vWP),N=normalize(vWN);if(dot(I,N)>0.)N=-N;float f=.045+.955*pow(1.-max(dot(-I,N),0.),5.);vec3 d=min(textureCube(uDyn,reflect(I,N)).rgb,vec3(6.));outgoingLight+=d*f*.8*max(ist(1.),ist(4.))*smoothstep(.1,.4,vLoc.y);}}\n#include <opaque_fragment>`).replace('#include <dithering_fragment>',GLANZ('ist(1.)*.6+ist(4.)*.8'))};
  m.customProgramCacheKey=()=>'verkehr'+!!pol;return withFog(m)}
function balken(H,z){const gs=[];for(const s of[-1,1]){const g=new THREE.CapsuleGeometry(.062,.34,6,14).toNonIndexed();g.rotateZ(Math.PI/2);g.scale(1,1,1.7);g.translate(s*.31,H+.055,z);A.tint(g,s<0?[1,0,0]:[0,1,0],.1,0);gs.push(g)}gs.push(A.box(1.16,.035,.2,0,H+.005,z,[0,0,0],.4),A.box(.16,.1,.18,0,H+.05,z,[0,0,0],.4));return A.merge(gs)}
export class Fuhrpark{
  // daten: Inhalt von autos/verkehr.json
  constructor(scene,matP,max,dyn,hi,daten){this.max=max;this.t={};this.matP=matP;this.cam=new THREE.Vector3();const firm=Math.random()*8|0;const u={uDyn:{value:dyn||null},uDynOn:{value:0}};this.u=u;const alle=verkehrMaterial(u),bek=beklebung(),geos={};this.mats=[];
    for(const k in TYPEN){const T=TYPEN[k];const n=T.pol?9:T.lkw?8:T.eigen?8:9;const mk=(g,m,z=n)=>{const x=new THREE.InstancedMesh(g,m,z);x.frustumCulled=false;x.castShadow=true;x.receiveShadow=true;x.count=0;x.visible=false;x.matrixAutoUpdate=false;scene.add(x);return x};
      const inst=(x,z=n)=>{x.geometry.setAttribute('aPaint',new THREE.InstancedBufferAttribute(new Float32Array(z*3),3));x.geometry.setAttribute('aState',new THREE.InstancedBufferAttribute(new Float32Array(z*4),4));x.nn=0;return x};
      if(T.lkw||T.eigen){let g,m,model,parts=null;if(T.lkw){model={...A.TRUCK,wb:[99,99]};g=A.truckGeometry();m=A.carMaterial(A.truckAtlas(firm+(+k[3])*3),{...A.TRUCK,wb:[1e3,1e3]})}
        else{model=A.MODELS.van;g=A.buildBody(model);m=A.carMaterial(A.paintAtlas(model,{size:hi?1024:512,plate:pick(['HH KA 42','K LN 1220','F RA 60','L E 1015'])}),model);parts=A.partsGeometry(model,{wing:0})}
        if(dyn)m.userData.u.uDyn.value=dyn;this.mats.push(m.userData.u);withFog(m);this.t[k]={b:inst(mk(g,m)),p:parts&&mk(parts,matP),n:0,cap:n,model,T,H:T.lkw?3.9:2.5};continue}
      const d=daten[T.pol||k];const G=geos[T.pol||k]??={g:geometrie(d.g),w:geometrie(d.w),f:geometrie(d.f)};const m=T.pol?verkehrMaterial(u,{t:bek,L:d.L}):alle;const K=g=>{const c=new THREE.BufferGeometry();c.index=g.index;for(const a in g.attributes)c.attributes[a]=g.attributes[a];return c};
      const o={g:inst(mk(K(G.g),m)),w:inst(mk(K(G.w),alle,n*4),n*4),f:inst(mk(K(G.f),m)),n:0,cap:n,T,d,H:d.H};if(T.pol){o.l=mk(balken(d.H,T.balkenZ),withFog(blauMat()));o.l.geometry.setAttribute('aBl',new THREE.InstancedBufferAttribute(new Float32Array(n*2),2));o.l.castShadow=false}this.t[k]=o}
    const wc=max*4+90;this.w=new THREE.InstancedMesh(A.wheelGeometry(.34,.23,7,false),matP,wc);this.w.frustumCulled=false;this.w.count=0;this.w.castShadow=true;scene.add(this.w);this.wc=wc;
    const pl=new THREE.PlaneGeometry(1,1);pl.rotateX(-Math.PI/2);
    const blob=radial(64,(x,y)=>{const a=Math.max(0,1-Math.pow(Math.abs(x),3.2))*Math.max(0,1-Math.pow(Math.abs(y),5));return Math.pow(a,1.1)*.9});
    const N=max+24;this.sh=new THREE.InstancedMesh(pl,new THREE.MeshBasicMaterial({map:blob,color:0,transparent:true,depthWrite:false,opacity:.82,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),N);
    const keg=radial(64,(x,y)=>{const f=(1-y)/2;return Math.exp(-Math.pow(x/(.16+.7*f),2)*2.2)*Math.pow(Math.sin(Math.min(1,f*1.0)*Math.PI),.8)*Math.exp(-f*1.6)*(1-Math.pow(Math.abs(x),6))});
    this.li=new THREE.InstancedMesh(pl,new THREE.MeshBasicMaterial({map:keg,color:'#fff',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),N);
    const rot=radial(64,(x,y)=>Math.exp(-(x*x*2.5+y*y*3)*1.8)*(1-Math.max(Math.abs(x),Math.abs(y))**4));this.rl=new THREE.InstancedMesh(pl,new THREE.MeshBasicMaterial({map:rot,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),N);
    for(const x of[this.sh,this.li,this.rl]){x.frustumCulled=false;x.count=0;x.layers.set(2);x.renderOrder=5;scene.add(x);x.N=N}
    // Lichthöfe an Scheinwerfern, Rückleuchten, Blinkern und Blaulicht
    const pn=(max+24)*7,pg=new THREE.BufferGeometry();for(const[k,n]of[['position',3],['aDir',3],['color',3],['aGr',1]])pg.setAttribute(k,new THREE.BufferAttribute(new Float32Array(pn*n),n));
    this.pk=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:{uH:U.uRes,uNight:U.uNight,uGray:U.uGray},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`attribute vec3 aDir,color;attribute float aGr;varying vec3 c;uniform vec2 uH;uniform float uNight,uGray;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 zu=normalize(cameraPosition-position);float f=smoothstep(-.05,.75,dot(aDir,zu));f=f*f*.9+.1*f;float d=-v.z;float hell=.10+.9*max(uNight,uGray*.5);c=color*f*hell;v.xyz+=normalize(-v.xyz)*.35;gl_Position=projectionMatrix*v;gl_PointSize=min(aGr*(1.+d*.012)*projectionMatrix[1][1]*uH.y*.5/max(d,1.),uH.y*.22);}`,
      fragmentShader:`varying vec3 c;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float a=exp(-r*22.)*1.+exp(-r*4.5)*.10*(1.-r);gl_FragColor=vec4(c*max(a,0.),1.);}`}));this.pk.N=pn;this.pk.frustumCulled=false;this.pk.renderOrder=6;scene.add(this.pk)}
  dynamisch(an){this.u.uDynOn.value=an;for(const u of this.mats)u.uDynOn.value=an}
  begin(){for(const k in this.t){const t=this.t[k];t.n=0;if(t.g)t.g.nn=t.f.nn=t.w.nn=0}this.wn=this.sn=this.ln=this.rn=this.pn=0}
  matrix(x,y,z,h,pitch,roll){e3.set(pitch,-h,roll,'YXZ');q4.setFromEuler(e3);return m4.compose(v3.set(x,y,z),q4,one)}
  punkt(M,X,Y,Z,r,g,b,gr){if(this.pn>=this.pk.N)return;const i=this.pn++,a=this.pk.geometry.attributes;v3.set(X,Y,Z).applyMatrix4(M);a.position.setXYZ(i,v3.x,v3.y,v3.z);const e=M.elements,s=Z<0?-1:1;a.aDir.setXYZ(i,e[8]*s,e[9]*s,e[10]*s);a.color.setXYZ(i,r,g,b);a.aGr.setX(i,gr)}
  // Leuchten des eigenen Autos
  eigen(g,L,W,st,nit){g.updateMatrixWorld();const M=g.matrixWorld,y=.72;for(const s of[-1,1]){this.punkt(M,s*(W/2-.22),y,L/2+.03,2.4*st[1],.07*st[1],.04*st[1],.8);if(st[0]>.4)this.punkt(M,s*(W/2-.22),.64,-L/2-.02,5*st[0],4.7*st[0],4.1*st[0],1.1)}this.schatten2=0;const n=U.uNight.value;if(n>.03&&this.rn<this.rl.N){e3.setFromQuaternion(g.quaternion,'YXZ');const h=-e3.y,pi=e3.x,b=-L/2-1.1;w4.compose(v3.set(g.position.x+Math.sin(h)*b,g.position.y+.06+Math.sin(pi)*b,g.position.z-Math.cos(h)*b),q4.setFromEuler(e3.set(pi,-h,0,'YXZ')),s3.set(3.4,1,3.2));this.rl.setMatrixAt(this.rn++,w4)}}
  draw(k,x,y,z,h,pitch,roll,paint,st,spin,blau=null,boden=true){const t=this.t[k];if(t.n>=t.cap)return;const i=t.n++,M=this.matrix(x,y,z,h,pitch,roll);const setz=(m,i)=>{m.setMatrixAt(i,M);const a=m.geometry.attributes;a.aPaint.setXYZ(i,paint.r,paint.g,paint.b);a.aState.setXYZW(i,st[0],st[1],st[2],st[3])};
    if(t.b){setz(t.b,i);t.p&&t.p.setMatrixAt(i,M);const md=t.model,rad=(X,Z,r)=>{if(this.wn>=this.wc)return;e3.set(spin/r*(X<0?1:-1),X<0?Math.PI:0,0,'YXZ');q4.setFromEuler(e3);w4.compose(v3.set(X,r,Z),q4,s3.setScalar(r/.34));w4.premultiply(M);this.w.setMatrixAt(this.wn++,w4)};
      if(t.T.lkw)for(const[X,Z]of A.truckWheels)rad(X,Z,.5);else for(const zz of md.wb)for(const s of[1,-1])rad(s*(md.W/2-.12),zz-md.L/2,md.r)}
    else{const dx=x-this.cam.x,dz=z-this.cam.z,nah=dx*dx+dz*dz<62*62;const m=nah?t.g:t.f;setz(m,m.nn++);if(nah)for(const r of t.d.rad){const li=r.m[0]<0;e3.set(spin/r.r*(li?1:-1),li?Math.PI:0,0,'YXZ');q4.setFromEuler(e3);w4.compose(v3.set(r.m[0],r.m[1],r.m[2]),q4,one);w4.premultiply(M);const j=t.w.nn++;t.w.setMatrixAt(j,w4)}}
    if(t.l){t.l.setMatrixAt(i,M);t.l.geometry.attributes.aBl.setXY(i,blau?blau[0]:0,blau?blau[1]:0);if(blau)for(const s of[0,1])if(blau[s])for(const f of[-1,1])this.punkt(M,s?.31:-.31,t.H+.06,(t.T.balkenZ||0)+f*.01,.5,1.6,9,2.6)}
    const L=t.T.L/2,W=t.T.W/2-.2,yy=t.T.lkw?.85:.68;if(st[0]>.3)for(const s of[-1,1])this.punkt(M,s*W,t.T.lkw?.8:.66,-L-.02,5*st[0],4.7*st[0],4.1*st[0],1.15);const br=st[1];if(br>.2)for(const s of[-1,1])this.punkt(M,s*W,yy+.08,L+.02,2.6*br,.09*br,.05*br,.72);
    for(const[s,b]of[[-1,st[2]],[1,st[3]]])if(b)for(const f of[-1,1])this.punkt(M,s*(W+.06),yy,f*(L+.01),3.4,1.15,.02,.7);
    if(boden)this.schatten(x,y,z,h,pitch,t.T.W,t.T.L);if(U.uNight.value>.03&&boden)this.licht(x,y,z,h,pitch,t.T.L)}
  schatten(x,y,z,h,pitch,W,L){if(this.sn>=this.sh.N)return;e3.set(pitch,-h,0,'YXZ');q4.setFromEuler(e3);w4.compose(v3.set(x,y+.03,z),q4,s3.set(W*1.5,1,L*1.18));this.sh.setMatrixAt(this.sn++,w4)}
  licht(x,y,z,h,pitch,L){e3.set(pitch,-h,0,'YXZ');q4.setFromEuler(e3);const f=L/2+12;if(this.ln<this.li.N){w4.compose(v3.set(x+Math.sin(h)*f,y+.05+Math.sin(pitch)*f,z-Math.cos(h)*f),q4,s3.set(9,1,25));this.li.setMatrixAt(this.ln++,w4)}const b=-L/2-1.1;if(this.rn<this.rl.N){w4.compose(v3.set(x+Math.sin(h)*b,y+.05+Math.sin(pitch)*b,z-Math.cos(h)*b),q4,s3.set(4.4,1,4.6));this.rl.setMatrixAt(this.rn++,w4)}}
  end(){const fertig=(x,n)=>{x.count=n;x.visible=n>0;if(n){x.instanceMatrix.needsUpdate=true;const a=x.geometry.attributes;if(a.aPaint)a.aPaint.needsUpdate=a.aState.needsUpdate=true;if(a.aBl)a.aBl.needsUpdate=true}};
    for(const k in this.t){const t=this.t[k];if(t.b){fertig(t.b,t.n);t.p&&fertig(t.p,t.n)}else{fertig(t.g,t.g.nn);fertig(t.f,t.f.nn);fertig(t.w,t.w.nn);t.l&&fertig(t.l,t.n)}}
    const a=this.pk.geometry.attributes;for(const k in a)a[k].needsUpdate=true;this.pk.geometry.setDrawRange(0,this.pn);this.pk.visible=this.pn>0;
    for(const[x,n]of[[this.w,this.wn],[this.sh,this.sn],[this.li,this.ln],[this.rl,this.rn]]){x.count=n;x.visible=n>0;x.instanceMatrix.needsUpdate=true}
    const n=U.uNight.value;this.li.material.color.setRGB(.27*n,.255*n,.215*n);this.rl.material.color.setRGB(.030*n,.0012*n,.0008*n);this.sh.material.opacity=.82-.3*n}
}
export function blauMat(){const m=new THREE.MeshStandardMaterial({vertexColors:true,color:'#0a1a50',roughness:.15});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aBl;varying float vB;').replace('#include <begin_vertex>','#include <begin_vertex>\nvB=color.r*aBl.x+color.g*aBl.y;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vB;').replace('#include <color_fragment>','').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(.06,.22,1.)*vB*26.+vec3(.4,.6,1.)*vB*vB*8.;')};m.customProgramCacheKey=()=>'blaulicht';return m}
