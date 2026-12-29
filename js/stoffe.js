// Gemeinsame Uniforms, Himmel, Materialien für Straße, Boden, Bäume
import * as THREE from 'three';
import {rng,lerp,clamp,smooth,noise2} from './util.js';

export const U={uTime:{value:0},uSun:{value:new THREE.Vector3(0,.2,-1)},uSunCol:{value:new THREE.Color()},uZen:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uGlow:{value:new THREE.Color()},uAmb:{value:new THREE.Color()},
 uFogC:{value:new THREE.Color()},uFogD:{value:.0014},uWet:{value:.7},uNight:{value:0},uCloud:{value:.5},uHill:{value:.4},uAlp:{value:0},uRefl:{value:null},uReflOn:{value:0},uRes:{value:new THREE.Vector2(1,1)},uNoise:{value:null},uTunnel:{value:0},uCam:{value:new THREE.Vector3()},uHead:{value:new THREE.Vector4()},uHeadD:{value:new THREE.Vector4()},uFlash:{value:0},uGray:{value:0},uReflLod:{value:0},uWk0:{value:null},uWk1:{value:null},uWkM:{value:0},uBl0:{value:new THREE.Vector4()},uBl1:{value:new THREE.Vector4()},uWP:{value:new THREE.Vector4(0,0,.5,0)}};
// Wolkendecke in km, gemeinsam für Himmel und Wolkenschatten; uWP: Wind x/z, Bedeckung, Schattenstärke
export const DECKE=`float decke(sampler2D n,vec2 p,float c){p+=uWP.xy;float a=textureLod(n,p/21.,2.).b*.60+textureLod(n,p/6.7+.4,3.6).g*.40;return smoothstep(.70-c*.42,.93-c*.36,a);}`;

/* In Blender gerenderte Texturen: baum/baum_n (8 Bäume), halme, gras/gras_n, asphalt (Normale xy + Helligkeit) */
export const TX={};
export async function texturenLaden(aniso=8){const leer=(r,g,b,a,srgb)=>{const t=new THREE.DataTexture(new Uint8Array([r,g,b,a]),1,1);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
  const l=[['baum',1,0,[60,80,40,0]],['baum_n',0,0,[128,128,255,255]],['halme',1,0,[80,100,40,0]],['gras',1,1,[106,116,65,255]],['gras_n',0,1,[128,128,128,255]],['asphalt',0,1,[128,128,128,255]]];
  await Promise.all(l.map(async([n,srgb,rep,f])=>{try{const r=await fetch(`texturen/${n}.webp`);if(!r.ok)throw 0;const b=await createImageBitmap(await r.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});
    const t=new THREE.Texture(b);t.flipY=false;if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=rep?aniso:4;t.needsUpdate=true;TX[n]=t}catch(e){TX[n]=leer(...f,srgb)}}))}

export function noiseTexture(){const n=512,d=new Uint8Array(n*n*4),r=rng(5);
  // kachelbares Wertrauschen in vier Maßstäben
  const grid=(m)=>{const g=new Float32Array(m*m);for(let i=0;i<m*m;i++)g[i]=r();return(x,y)=>{const u=x*m,v=y*m,X=Math.floor(u),Y=Math.floor(v),a=u-X,b=v-Y,s=a*a*(3-2*a),t=b*b*(3-2*b),q=(i,j)=>g[((Y+j)%m)*m+(X+i)%m];return lerp(lerp(q(0,0),q(1,0),s),lerp(q(0,1),q(1,1),s),t)}};
  const mk=(b,o)=>{const l=[];for(let i=0;i<o;i++)l.push(grid(b<<i));return(x,y)=>{let s=0,a=.5,t=0;for(const f of l){s+=a*f(x,y);t+=a;a*=.55}return s/t}};
  const A=mk(128,3),B=mk(8,6),C=mk(4,7),D=mk(24,4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,u=x/n,v=y/n;d[i]=A(u,v)*255;d[i+1]=clamp((B(u,v)-.5)*1.7+.5)*255;d[i+2]=clamp((C(u,v)-.5)*1.9+.5)*255;d[i+3]=clamp((D(u,v)-.5)*1.6+.5)*255}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=LEICHT.an?2:8;t.needsUpdate=true;return t}

export const SKY=`uniform vec3 uSun,uSunCol,uZen,uHor,uGlow,uFogC;uniform float uTime,uNight,uCloud,uHill,uAlp,uGray,uFlash;uniform sampler2D uNoise,uWk0,uWk1;uniform float uWkM;
vec3 himmel(vec3 d,float disc){float h=max(d.y,0.);float s=max(dot(d,uSun),0.);
 vec3 c=mix(uHor,uZen,pow(h,.42));
 float lowS=1.-smoothstep(0.,.45,h);
 c+=uGlow*(pow(s,6.)*.55*lowS+pow(s,40.)*.6);
 if(uNight>.05){vec3 q=d*170.;vec3 f=floor(q);float r=fract(sin(dot(f,vec3(12.9898,78.233,37.719)))*43758.5453);float st=smoothstep(.9975,1.,r)*smoothstep(.55,.0,length(fract(q)-.5));c+=st*uNight*(1.-uCloud*.8)*h*2.2;}
 c+=uSunCol*(pow(s,900.)*.8+smoothstep(.99985,.99992,s)*9.*disc)*(1.-uGray);
 if(d.y>.0){vec2 p=d.xz/(d.y+.10);float n=texture2D(uNoise,p*.050+uTime*.0004).b*.62+texture2D(uNoise,p*.19+uTime*.0009).g*.38;
  float n2=texture2D(uNoise,p*.050+uSun.xz*.012+uTime*.0004).b*.62+texture2D(uNoise,p*.19+uSun.xz*.03+uTime*.0009).g*.38;
  float cov=smoothstep(.72-uCloud*.42,.92-uCloud*.30,n)*smoothstep(0.,.10,d.y);
  float lit=clamp(.55+(n-n2)*4.5,0.,1.);
  vec3 cl=mix(uHor*.42+uZen*.30,uHor*.62+uZen*.18+uSunCol*.19*(1.-uGray*.8)+uGlow*pow(s,3.)*.8,lit);
  c=mix(c,cl,cov*.34); // hohe Schleierwolken, darunter die volumetrischen
  vec2 wv=normalize(d.xz+vec2(1e-5,0.))*sqrt(max(1.-d.y,0.))*.5+.5;vec4 w=mix(texture2D(uWk0,wv+vec2(.0005,.0002)),texture2D(uWk1,wv-vec2(.0005,.0002)),uWkM);
  float ph=.50+.35*s*s+1.5*pow(s,14.)*(.25+w.a);vec3 sl=uSunCol*(1.-uGray*.35);
  vec3 vw=sl*w.r*ph*.34+(uHor*.46+uZen*.42+uGlow*.25*pow(s,2.))*w.g;float hz=smoothstep(.0,.20,d.y);
  vw=mix(c*(1.-w.a),vw,.35+.65*hz);c=c*w.a+vw;}
 return c+uFlash*vec3(.5,.55,.7);}
float grat(float a,float f){return texture2D(uNoise,vec2(a*f,.37*f)).g*.7+texture2D(uNoise,vec2(a*f*3.7,.11)).a*.3;}
vec3 himmelBerge(vec3 d){vec3 c=himmel(d,1.);float a=atan(d.x,-d.z)/6.2831853;
 if(d.y<.16){
  if(uAlp>.01){float m=smoothstep(.15,.5,abs(a));float g=(.035+.085*pow(grat(a,5.),1.6))*uAlp*m;float e=smoothstep(g+.0012,g-.0012,d.y);float snow=smoothstep(.45,.75,d.y/max(g,.001)+(texture2D(uNoise,vec2(a*38.,d.y*9.)).g-.5)*.7);
   vec3 mc=mix(uHor*.42+uZen*.35,uHor*.72+uSunCol*.10+.02*uZen,snow*.75);c=mix(c,mix(mc,uHor,.42),e);}
  float g1=(.006+.05*uHill*grat(a,3.));c=mix(c,mix(uFogC*.62+uZen*.10,uFogC,.52),smoothstep(g1+.001,g1-.001,d.y));
  float g2=(.002+.032*uHill*grat(a+.31,6.));c=mix(c,mix(uFogC*.42,uFogC,.40),smoothstep(g2+.001,g2-.001,d.y));}
 return mix(c,uFogC,smoothstep(.012,-.004,d.y));}`;

export function skyMaterial(sky=SKY){return new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,depthTest:true,vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
  fragmentShader:sky+`varying vec3 vD;void main(){gl_FragColor=vec4(max(himmelBerge(normalize(vD)),0.),1.);}`})}

const FOG=`float fogF(vec3 wp){float d=length(wp-cameraPosition);return 1.-exp(-pow(d*uFogD,1.5));}`;
// Sonnenlicht wird unter Wolken gedämpft
const LFB=THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );\n directLight.color*=1.-uWP.w*decke(uWN,vFW.xz*.001+uSun.xz*(1.7/max(uSun.y,.18)),uWP.z);')
 .replace(/RE_Direct\( directLight/g,'if(directLight.visible)RE_Direct( directLight');
export function withFog(mat){ // eigener Nebel, passend zum Himmel
  const old=mat.onBeforeCompile;mat.onBeforeCompile=(s,r)=>{old&&old.call(mat,s,r);s.uniforms.uFogC=U.uFogC;s.uniforms.uFogD=U.uFogD;s.uniforms.uSun=U.uSun;s.uniforms.uGlow=U.uGlow;s.uniforms.uWN=U.uNoise;s.uniforms.uWP=U.uWP;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFW;').replace('#include <project_vertex>',`#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvFW=(modelMatrix*q).xyz;}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vFW;uniform vec3 uFogC,uSun,uGlow;uniform float uFogD;uniform sampler2D uWN;uniform vec4 uWP;${DECKE}${FOG}`)
     .replace('#include <lights_fragment_begin>',LFB)
     .replace('#include <opaque_fragment>',`{float ff=fogF(vFW);vec3 vd=normalize(vFW-cameraPosition);outgoingLight=mix(outgoingLight,uFogC+uGlow*.35*pow(max(dot(vd,uSun),0.),8.),ff);}\n#include <opaque_fragment>`);
    if(LEICHT.an){s.uniforms.uLSo=U.uSunCol;s.uniforms.uLHo=U.uHor;s.uniforms.uLZe=U.uZen;s.uniforms.uKh=U.uHead;s.uniforms.uKd=U.uHeadD;s.uniforms.uKn={value:mat.userData.keinKegel?0:2.2};
      s.fragmentShader=s.fragmentShader.replace('varying vec3 vFW;','varying vec3 vFW;uniform vec3 uLSo,uLHo,uLZe;uniform vec4 uKh,uKd;uniform float uKn;').replace(LFB,()=>LICHT_LEICHT).replace('#include <lights_fragment_maps>','')}};
  const key=mat.customProgramCacheKey?.bind(mat);const own=Object.prototype.hasOwnProperty.call(mat,'customProgramCacheKey');mat.customProgramCacheKey=()=>'nebel'+(own?key():mat.type+mat.id);return mat}

// Stufe „Leicht“: Sonne, Himmelslicht und einfache Himmelsspiegelung direkt gerechnet, ohne Umgebungskarte, Schattenkarte und Lichtschleifen
export const LEICHT={an:false};
const LICHT_LEICHT=`
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
 vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=normal;
 {vec3 lN=inverseTransformDirection(normal,viewMatrix),lV=normalize(vFW-cameraPosition);float met=metalnessFactor,rau=roughnessFactor,gl=(1.-rau)*(1.-rau);
  vec3 alb=diffuseColor.rgb*(1.-met),F0=mix(vec3(.04),diffuseColor.rgb,met);float dl=max(dot(lN,uSun),0.);
  reflectedLight.directDiffuse+=alb*uLSo*dl*.357;
  reflectedLight.indirectDiffuse+=alb*mix(uFogC*.24+uLSo*.02,uLHo*.55+uLZe*.45,lN.y*.5+.5);
  vec3 r=reflect(lV,lN);float ct=max(dot(-lV,lN),0.),f5=pow(1.-ct,5.);float w=mix(.35,.03,gl);
  vec3 hi=mix(uFogC*.22,mix(uLHo,uLZe,pow(max(r.y,0.),.45)),smoothstep(-w,w,r.y));
  float e=mix(6.,700.,gl*gl);float sp=pow(max(dot(r,uSun),0.),e)*(.04+gl*1.6)*step(.001,dl);
  vec3 F=F0+(max(vec3(1.-rau),F0)-F0)*f5;reflectedLight.indirectSpecular+=hi*F*mix(.55,1.,gl);reflectedLight.directSpecular+=uLSo*F*sp;
  #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect+=(hi+uLSo*pow(max(dot(r,uSun),0.),900.)*3.)*(.04+.96*f5);
  #endif
  vec3 kv=vFW-uKh.xyz;float kf=dot(kv.xz,uKd.xy),kl=dot(kv.xz,vec2(-uKd.y,uKd.x));if(uKh.w>.02)reflectedLight.directDiffuse+=alb*uKh.w*uKn*smoothstep(4.,25.,kf)*exp(-kf*.018)*exp(-pow(kl/(3.+kf*.33),2.))*exp(-max(kv.y-1.,0.)*.22)*(.35+.65*max(dot(lN,-lV),0.));
  #if NUM_POINT_LIGHTS>0
  for(int i=0;i<2;i++){vec3 b=(i==0?pointLights[0].position:pointLights[1].position)+vViewPosition;float d2=dot(b,b);vec3 bc=i==0?pointLights[0].color:pointLights[1].color;reflectedLight.directDiffuse+=alb*bc*(.32/(1.+pow(d2,.8)))*max(1.-d2/1764.,0.)*max(dot(normal,b)/sqrt(d2+.01),0.);}
  #endif
 }`;
/* ---------- Fahrbahn ---------- */
export function roadMaterial(){const m=new THREE.MeshStandardMaterial({color:'#fff',roughness:.8,metalness:0});
  m.onBeforeCompile=s=>{for(const k of['uNoise','uWet','uRefl','uReflOn','uRes','uNight','uTunnel','uTime','uHead','uHeadD','uReflLod'])s.uniforms[k]=U[k];s.uniforms.tAs={value:TX.asphalt};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aRd;attribute float aT;varying vec4 vR;varying float vT;varying vec3 vWp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=aRd;vT=aT;vWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vR;varying float vT;varying vec3 vWp;uniform sampler2D uNoise,uRefl,tAs;uniform float uWet,uReflOn,uNight,uTime,uTunnel,uReflLod;uniform vec2 uRes;uniform vec4 uHead,uHeadD;
float gW,gP,gAs;vec3 gN;
float li(float x,float c,float w){float f=fwidth(x);return(1.-smoothstep(w*.5-f*.6,w*.5+f*.6+.0005,abs(x-c)))*min(1.,w/(f+1e-4)*1.1);}
float da(float s,float per,float on){float f=fwidth(s);float x=mod(s,per);float e=min(f,per*.5);return mix(smoothstep(-e*.5,e*.5,x)*(1.-smoothstep(on-e*.5,on+e*.5,x)),on/per,smoothstep(per*.25,per*.9,f));}`)
    .replace('#include <map_fragment>',`
 float d=vR.x,s=vR.y,L=vR.z,ex=vR.w;float own=step(-8.5,d);if(own<.5){d=-17.-d;s=-s;L=-5.625;ex=0.;}
 vec2 p=vec2(d,s);
 vec4 nF=texture2D(uNoise,p*vec2(.9,.9)),nM=texture2D(uNoise,p/vec2(12.,15.)),nL=texture2D(uNoise,p/vec2(36.,60.)+.37),nX=texture2D(uNoise,p/vec2(50.,180.)+vec2(.2,.6));
 float dist=length(vWp-cameraPosition);
 vec3 As=texture2D(tAs,p/1.1).xyz*2.-1.;As=mix(As,texture2D(tAs,p.yx/vec2(1.7,1.3)+.3).xyz*2.-1.,smoothstep(.4,.6,nM.b));float nah=exp(-dist*.035);
 float a=.115+.075*(nF.r-.5)*exp(-dist*.02)+.035*(nM.g-.5)+.040*(nL.b-.5);
 a*=1.+.42*As.z*nah;
 float lane=floor((d+5.625)/3.75);float inL=fract((d+5.625)/3.75);
 a*=1.+.10*sin(lane*5.+floor(s/90.)*2.1*step(1.5,lane));
 float tr=exp(-pow((abs(inL-.5)-.235)/.085,2.));a*=1.-.20*tr*step(L-.2,d)*step(d,5.6);
 a*=1.+.3*smoothstep(.0,.25,abs(d-1.875)*-1.+.03);
 float crack=smoothstep(.012,.0,abs(nM.a-.5))*step(.55,nL.g)*exp(-dist*.03);a*=1.-.45*crack;
 if(d>5.9||d<L-.4)a*=1.12+.25*(nM.g-.5);
 float m=li(d,L,.24)+li(d,5.625,.26)*(1.-step(.5,ex))+step(.5,ex)*li(d,5.625,.46)*da(s,12.,6.);
 m+=(li(d,-1.875,.15)*step(L,-2.6)+li(d,1.875,.15)*step(L,.9))*da(s,18.,6.);
 m=min(m,1.)*(.72+.28*smoothstep(.25,.55,nM.g+nF.r*.3))*step(d,9.25);
 diffuseColor.rgb=mix(vec3(a,a*1.0,a*1.03),vec3(.62,.63,.62),m);
 float pud=smoothstep(.60,.76,nX.b*.62+nM.b*.30+tr*.10+.02*nF.r);
 gP=pud*uWet*(1.-vT);gW=uWet*(1.-vT)*(.55+.45*smoothstep(.3,.6,nL.g));
 diffuseColor.rgb*=mix(1.,.52,gW*(1.-m*.6));
 gN=vec3((nF.r-.5)*.40+(nM.g-.5)*.12,0.,(texture2D(uNoise,p.yx*.9+.5).r-.5)*.40)*exp(-dist*.05)+vec3(As.x,0.,As.y)*.60*nah*(1.-m*.5)*(1.-gW*.5);
 gN=normalize(vec3(gN.x*(1.-gP*.95),1.,gN.z*(1.-gP*.95)));gAs=As.z*nah;`)
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(mix(.84-gAs*.10,.34,gW),.07,gP);`)
    .replace('#include <normal_fragment_maps>',`normal=normalize((viewMatrix*vec4(gN,0.)).xyz);`)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 {float dk=mix(1.,.22,vT);reflectedLight.indirectDiffuse*=dk;reflectedLight.indirectSpecular*=mix(1.,.0,uReflOn)*dk*(.35+.65*gW);
  // Lichtkegel des eigenen Autos auf nassem und trockenem Asphalt
  vec3 v=vWp-uHead.xyz;float f=dot(v.xz,uHeadD.xy),l=dot(v.xz,vec2(-uHeadD.y,uHeadD.x));
  float c=smoothstep(1.,14.,f)*exp(-max(f,0.)*.022)*exp(-pow(l/(1.6+f*.23),2.));c+=.45*smoothstep(6.,30.,f)*exp(-f*.010)*exp(-pow(l/(1.+f*.09),2.));
  reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.96,.88)*c*uHead.w*9.;
  // Tunnelleuchten
  if(vT>.02){float q=exp(-pow((mod(s,12.)-6.)/3.2,2.));reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.80,.52)*vT*(.7+1.6*q);}}`)
    .replace('#include <opaque_fragment>',`
 if(uReflOn>.5){vec3 I=normalize(vWp-cameraPosition);float ct=max(dot(-I,normalize(mix(vec3(0.,1.,0.),gN,.25))),0.);float F=.02+.98*pow(1.-ct,5.);
  vec2 uv=gl_FragCoord.xy/uRes;uv.x=1.-uv.x;float r=mix(1.,.0,gP);r=mix(1.,r,uWet);
  uv+=vec2(gN.x,gN.z)*vec2(.035,.09)*(1.-gP*.8);
  float lod=r*uReflLod;vec3 c=vec3(0.);float sp=r*(.010+.05*(1.-ct)*0.+.030);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  for(int i=-2;i<=2;i++){vec2 q=uv+vec2(0.,(float(i)+j)*sp);c+=textureLod(uRefl,clamp(q,.002,.998),lod).rgb*(1.-.12*abs(float(i)));}c/=4.28;
  float dry=.18*(1.-gW);float k=mix(F*(.30+.62*gW),F*1.0,gP);k=max(k*max(gW,0.)*1.0,F*dry);k*=1.-vT*.55;
  outgoingLight=mix(outgoingLight,min(c,vec3(14.)),clamp(k,0.,1.));}
 #include <opaque_fragment>`)};
  m.userData.keinKegel=true;m.customProgramCacheKey=()=>'strasse';return withFog(m)}

/* ---------- Boden ---------- */
export function groundMaterial(){const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
  m.onBeforeCompile=s=>{for(const k of['uNoise','uWet','uNight'])s.uniforms[k]=U[k];s.uniforms.tGr={value:TX.gras};s.uniforms.tGn={value:TX.gras_n};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aG;varying vec2 vG;varying vec2 vQ;varying vec3 vWn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aG;vQ=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vG;varying vec2 vQ;uniform sampler2D uNoise,tGr,tGn;uniform float uWet,uNight;vec2 gB;float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4758.54);}')
    .replace('#include <map_fragment>',`
 vec4 a=texture2D(uNoise,vQ/7.),b=texture2D(uNoise,vQ/61.),c=texture2D(uNoise,vQ/410.),f=texture2D(uNoise,vQ/1.7);
 vec3 gr=mix(vec3(.050,.082,.020),vec3(.115,.135,.040),a.g*.55+b.b*.55);gr=mix(gr,vec3(.17,.155,.07),smoothstep(.55,.8,b.g)*.45);
 float nah=exp(-length(vViewPosition)*.016);mat2 R2=mat2(.62,.78,-.78,.62);float mi=smoothstep(.42,.58,a.b);
 vec3 T1=texture2D(tGr,vQ/2.6).rgb,T2=texture2D(tGr,R2*vQ/3.7).rgb,T=mix(T1,T2,mi),TM=textureLod(tGr,vec2(.5),12.).rgb;vec3 B1=texture2D(tGn,vQ/2.6).xyz*2.-1.,B2=texture2D(tGn,R2*vQ/3.7).xyz*2.-1.;B2.xy=B2.xy*R2;
 gB=mix(B1.xy,B2.xy,mi)*nah;vec3 gz=T/TM;gz=mix(vec3(dot(gz,vec3(.333))),gz,.6);gz*=gz*.35+.65;gr=mix(gr*(.65+.7*f.r),mix(gr,TM*.62,.35)*gz*(.8+.4*f.r),nah);
 mat2 R=mat2(.92,.39,-.39,.92);vec2 q=R*vQ/vec2(170.,115.);q.x+=floor(q.y)*.37;vec2 id=floor(q);vec2 fr=fract(q);float r=h1(id);
 vec3 fd=r<.24?vec3(.36,.30,.055):r<.48?vec3(.27,.215,.105):r<.72?vec3(.075,.125,.030):r<.86?vec3(.12,.085,.055):vec3(.10,.15,.04);
 float ln=sin((r>.5?q.x*170.:q.y*115.)*1.6)*.5+.5;fd*=.82+.22*ln*exp(-length(vViewPosition)*.012)+.25*(a.g-.5);
 float ed=smoothstep(.0,.018,min(min(fr.x,1.-fr.x)*1.5,min(fr.y,1.-fr.y)));fd=mix(gr*.8,fd,ed);
 fd*=mix(vec3(1.),gz,nah*.8);vec3 col=mix(gr,fd,smoothstep(.4,.6,vG.y));col=mix(col,vec3(.030,.040,.016)*(.6+.8*a.g),vG.x);
 diffuseColor.rgb=col*mix(1.,.78,uWet);`)
    .replace('#include <normal_fragment_maps>',`normal=normalize(normal+(viewMatrix*vec4(gB.x,0.,-gB.y,0.)).xyz*.85);`)};
  m.customProgramCacheKey=()=>'boden';return withFog(m)}

/* ---------- Beton, Stahl, Schilderrückseiten in der Landschaft ---------- */
export function weltMaterial(m){const old=m.onBeforeCompile;m.onBeforeCompile=s=>{old.call(m,s);s.uniforms.uNoise=U.uNoise;s.uniforms.tAs={value:TX.asphalt};s.uniforms.uWet=U.uWet;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWq,vWm;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWq=(modelMatrix*vec4(position,1.)).xyz;vWm=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWq,vWm;uniform sampler2D uNoise,tAs;uniform float uWet;vec3 gT;')
    .replace('#include <color_fragment>',`#include <color_fragment>
 {vec3 n=abs(normalize(vWm));bool oben=n.y>.7;vec3 tu=normalize(vec3(-vWm.z,0.,vWm.x)+vec3(1e-4,0.,0.));vec2 u=oben?vWq.xz:vec2(dot(vWq,tu),vWq.y);float be=smoothstep(.70,.82,vRM.x)*(1.-vRM.y);float na=exp(-length(vViewPosition)*.03);
 vec3 t=texture2D(tAs,u/.9).xyz*2.-1.;vec4 g=texture2D(uNoise,u/vec2(5.,3.)),st=texture2D(uNoise,vec2(u.x*.55,u.y*.035));
 float fl=.80+.40*g.g;if(!oben)fl*=mix(1.,.84,smoothstep(.45,.85,st.g)*smoothstep(.35,.6,g.b+.2)); // Schlieren vom Regenwasser
 diffuseColor.rgb*=mix(1.,fl*(1.+.22*t.z*na),be)*mix(1.,.80,uWet*be);
 diffuseColor.rgb*=mix(1.,.86+.28*g.g,vRM.y);
 gT=(oben?vec3(t.x,0.,t.y):tu*t.x+vec3(0.,t.y,0.))*be*na*.45;}`)
    .replace('#include <normal_fragment_maps>',`normal=normalize(normal+(viewMatrix*vec4(gT,0.)).xyz);`)
    .replace('#include <dithering_fragment>',GLANZ('vRM.y*.5*smoothstep(.6,.3,vRM.x)'))};
  m.customProgramCacheKey=()=>'teile-welt';return m}
// Negativer Alphakanal markiert glänzende Flächen für die Spiegelungen im Bildschirmraum
export const GLANZ=k=>`#include <dithering_fragment>\n if(gl_FragColor.a>.99)gl_FragColor.a=-clamp(${k},0.,1.);`;

/* ---------- Bäume: in Blender gerenderte Tafeln mit Normalen, drehen sich zur Kamera ---------- */
const WIND=`vec3 wind(vec3 p,float k){float t=uTime*1.3+p.x*.05+p.z*.04;return vec3(sin(t)+.5*sin(t*2.7+p.z),0.,cos(t*.8)+.4*sin(t*2.1+p.x))*k;}`;
const TV=`attribute vec4 aTr;attribute vec2 aTy;uniform float uTime;varying vec2 vUv;varying vec3 vFW;varying float vY,vM;${WIND}
 vec3 baum(vec3 rt){vM=aTy.y>.5?-1.:1.;vUv=vec2((position.x*vM+.5+aTy.x)*.125,position.y);float w=aTr.w*.5;return aTr.xyz+rt*position.x*w+vec3(0.,position.y*aTr.w,0.)+wind(aTr.xyz,position.y*position.y*.07);}`;
const KEGEL=`float kegel(vec3 p){vec3 v=p-uHead.xyz;float f=dot(v.xz,uHeadD.xy),l=dot(v.xz,vec2(-uHeadD.y,uHeadD.x));return uHead.w*2.2*smoothstep(4.,25.,f)*exp(-f*.018)*exp(-pow(l/(3.+f*.33),2.))*exp(-max(v.y-1.,0.)*.22);}`;
export function treeMaterial(){return new THREE.ShaderMaterial({uniforms:{...U,map:{value:TX.baum},nmap:{value:TX.baum_n}},alphaToCoverage:true,side:THREE.DoubleSide,
  vertexShader:TV+`varying vec3 vR,vF;void main(){vec3 rt=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 p=(modelMatrix*vec4(baum(rt),1.)).xyz;vFW=p;vY=position.y;
   vR=rt;vF=vec3(-rt.z,0.,rt.x);if(dot(vF,cameraPosition-p)<0.)vF=-vF;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform sampler2D map,nmap;uniform vec3 uSun,uSunCol,uAmb,uHor,uZen,uFogC,uGlow;uniform float uFogD,uWet;uniform vec4 uHead,uHeadD;varying vec2 vUv;varying vec3 vFW,vR,vF;varying float vY,vM;${FOG}${KEGEL}
   void main(){vec4 t=texture2D(map,vUv);vec2 dx=fwidth(vUv)*vec2(4096.,1024.);float lod=max(0.,log2(max(dx.x,dx.y)));float a=t.a*(1.+lod*.16);a=clamp((a-.42)/max(fwidth(a),.02)+.5,0.,1.);if(a<.08)discard;
   vec3 m=texture2D(nmap,vUv).xyz;vec2 q=m.xy*2.-1.;float ao=m.z;ao=mix(.25,1.,ao*ao);
   vec3 N=normalize(vR*q.x*vM+vec3(0.,q.y,0.)+vF*sqrt(max(1.-dot(q,q),.04)));vec3 V=normalize(vFW-cameraPosition);
   float df=max(dot(N,uSun)*.75+.25,0.),bl=max(dot(-N,uSun),0.)*.35+pow(max(dot(V,uSun),0.),4.)*.75; // Durchlicht der Blätter
   float schatt=mix(.55,1.,smoothstep(.0,.55,vY));
   vec3 himmelL=mix(uHor*.55,uZen*.55+uHor*.75,N.y*.5+.5);vec3 alb=t.rgb*mix(1.,.85,uWet);
   vec3 c=alb*(uSunCol*(df*.92*ao+vec3(.55,.75,.18)*bl*ao)*schatt*.75+himmelL*ao*1.05*mix(.6,1.,vY));
   c+=alb*kegel(vFW)*(.35+.65*max(dot(N,-V),0.));
   float ff=fogF(vFW);c=mix(c,uFogC+uGlow*.35*pow(max(dot(V,uSun),0.),8.),ff);gl_FragColor=vec4(c,a);}`})}
export function treeDepth(){return new THREE.ShaderMaterial({uniforms:{map:{value:TX.baum},uSun:U.uSun,uTime:U.uTime},side:THREE.DoubleSide,
  vertexShader:TV+`uniform vec3 uSun;void main(){vec3 rt=normalize(vec3(-uSun.z,0.,uSun.x));vec3 p=(modelMatrix*vec4(baum(rt),1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`#include <packing>\nuniform sampler2D map;varying vec2 vUv;void main(){if(texture2D(map,vUv).a<.45)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`})}

/* ---------- Grasbüschel am Straßenrand (Instancing) ---------- */
export function grasMaterial(){return new THREE.ShaderMaterial({uniforms:{...U,map:{value:TX.halme}},alphaToCoverage:true,side:THREE.DoubleSide,
  vertexShader:`attribute vec4 aTr;attribute vec2 aTy;uniform float uTime;varying vec2 vUv;varying vec3 vFW;varying float vY,vT;${WIND}
   void main(){vec3 rt=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 b=(modelMatrix*vec4(aTr.xyz,1.)).xyz;float e=length(b-cameraPosition);float h=aTr.w*(1.-smoothstep(75.,125.,e));
   float k=aTy.y>.5?-1.:1.;vUv=vec2((position.x*k*.97+.5+aTy.x)*.25,position.y*.98+.01);vY=position.y;vT=fract(aTr.x*7.3+aTr.z*3.1);vec3 p=b+rt*position.x*h*1.15+vec3(0.,position.y*h,0.)+wind(b*3.,position.y*position.y*.07*h);
   vFW=p;gl_Position=h<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform sampler2D map;uniform vec3 uSun,uSunCol,uHor,uZen,uFogC,uGlow;uniform float uFogD,uWet;uniform vec4 uHead,uHeadD;varying vec2 vUv;varying vec3 vFW;varying float vY,vT;${FOG}${KEGEL}
   void main(){vec4 t=texture2D(map,vUv);float lod=max(0.,log2(fwidth(vUv.y)*512.));float a=t.a*(1.+lod*.22);a=clamp((a-.40)/max(fwidth(a),.02)+.5,0.,1.);if(a<.1)discard;vec3 V=normalize(vFW-cameraPosition);
   float ao=mix(.38,1.,smoothstep(0.,.7,vY));vec3 alb=t.rgb*(.75+.5*vT)*mix(1.,.8,uWet);
   vec3 c=alb*(uSunCol*(.06+.17*max(uSun.y,0.)+.30*pow(max(dot(V,uSun),0.),4.))*ao+(uHor*.30+uZen*.30)*ao)+alb*kegel(vFW);
   float ff=fogF(vFW);c=mix(c,uFogC+uGlow*.35*pow(max(dot(V,uSun),0.),8.),ff);gl_FragColor=vec4(c,a);}`})}

/* ---------- Tageszeit ---------- */
const V=(...a)=>a;
const TAG=[ // Sonnenhöhe°, Zenit, Horizont, Sonne, Glut, Belichtung
 [-14,V(.008,.014,.036),V(.036,.046,.075),V(.16,.21,.33),V(0,0,0),2.5],
 [-7,V(.011,.024,.066),V(.085,.085,.14),V(.12,.16,.26),V(.06,.025,.025),2.1],
 [-2.5,V(.035,.07,.18),V(.42,.27,.25),V(.05,.05,.08),V(.65,.24,.10),1.4],
 [2.5,V(.085,.17,.36),V(.86,.46,.24),V(3.4,1.45,.50),V(1.25,.48,.13),1.12],
 [9,V(.12,.27,.58),V(.86,.66,.45),V(4.6,2.75,1.35),V(.85,.45,.18),1.14],
 [28,V(.11,.28,.68),V(.55,.68,.84),V(4.8,4.3,3.6),V(.25,.22,.16),1.08],
 [60,V(.10,.27,.70),V(.52,.68,.88),V(5.0,4.7,4.2),V(.15,.14,.12),1.02]];
const tmp=new THREE.Color();
export function setSky(el,az,rain,cloud){let i=0;while(i<TAG.length-2&&el>TAG[i+1][0])i++;const A=TAG[i],B=TAG[i+1],t=clamp((el-A[0])/(B[0]-A[0]));
  const mix=(k,out)=>out.setRGB(lerp(A[k][0],B[k][0],t),lerp(A[k][1],B[k][1],t),lerp(A[k][2],B[k][2],t));
  mix(1,U.uZen.value);mix(2,U.uHor.value);mix(3,U.uSunCol.value);mix(4,U.uGlow.value);
  const g=rain;const gray=c=>{const l=c.r*.25+c.g*.6+c.b*.15;c.lerp(tmp.setRGB(l*.86,l*.95,l*1.05),.72*g)};
  gray(U.uZen.value);gray(U.uHor.value);U.uHor.value.multiplyScalar(1-.35*g);U.uZen.value.lerp(U.uHor.value,.6*g);U.uSunCol.value.multiplyScalar(1-.86*g);U.uGlow.value.multiplyScalar(1-.75*g);
  U.uCloud.value=lerp(cloud,.98,g);U.uWP.value.z=lerp(.12+cloud*.95,1.25,g);U.uWP.value.w=.62*(1-g)*smooth(-1,6,el);U.uGray.value=g;
  const night=1-smooth(-8,-1,el);U.uNight.value=night;
  const moon=el<-3.2,e=(moon?34:Math.max(el,1.2))*Math.PI/180,a=(moon?az+2.4:az);U.uSun.value.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  U.uFogC.value.copy(U.uHor.value).multiplyScalar(.86).lerp(tmp.copy(U.uZen.value),.22);
  U.uAmb.value.copy(U.uZen.value).multiplyScalar(1.0).lerp(tmp.copy(U.uHor.value),.45).multiplyScalar(1.15);
  U.uFogD.value=lerp(.00115,.0024,g);
  return{exp:lerp(A[5],B[5],t)*(1+.22*g),night,moon}}
