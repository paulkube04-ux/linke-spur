// Gemeinsame Uniforms, Himmel, Materialien für Straße, Boden, Bäume
import * as THREE from 'three';
import {canvas,rng,lerp,clamp,smooth,noise2} from './util.js';

export const U={uTime:{value:0},uSun:{value:new THREE.Vector3(0,.2,-1)},uSunCol:{value:new THREE.Color()},uZen:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uGlow:{value:new THREE.Color()},uAmb:{value:new THREE.Color()},
 uFogC:{value:new THREE.Color()},uFogD:{value:.0014},uWet:{value:.7},uNight:{value:0},uCloud:{value:.5},uHill:{value:.4},uAlp:{value:0},uRefl:{value:null},uReflOn:{value:0},uRes:{value:new THREE.Vector2(1,1)},uNoise:{value:null},uTunnel:{value:0},uCam:{value:new THREE.Vector3()},uHead:{value:new THREE.Vector4()},uHeadD:{value:new THREE.Vector4()},uFlash:{value:0},uGray:{value:0},uReflLod:{value:0}};

export function noiseTexture(){const n=512,d=new Uint8Array(n*n*4),r=rng(5);
  // kachelbares Wertrauschen in vier Maßstäben
  const grid=(m)=>{const g=new Float32Array(m*m);for(let i=0;i<m*m;i++)g[i]=r();return(x,y)=>{const u=x*m,v=y*m,X=Math.floor(u),Y=Math.floor(v),a=u-X,b=v-Y,s=a*a*(3-2*a),t=b*b*(3-2*b),q=(i,j)=>g[((Y+j)%m)*m+(X+i)%m];return lerp(lerp(q(0,0),q(1,0),s),lerp(q(0,1),q(1,1),s),t)}};
  const mk=(b,o)=>{const l=[];for(let i=0;i<o;i++)l.push(grid(b<<i));return(x,y)=>{let s=0,a=.5,t=0;for(const f of l){s+=a*f(x,y);t+=a;a*=.55}return s/t}};
  const A=mk(128,3),B=mk(8,6),C=mk(4,7),D=mk(24,4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,u=x/n,v=y/n;d[i]=A(u,v)*255;d[i+1]=clamp((B(u,v)-.5)*1.7+.5)*255;d[i+2]=clamp((C(u,v)-.5)*1.9+.5)*255;d[i+3]=clamp((D(u,v)-.5)*1.6+.5)*255}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}

export const SKY=`uniform vec3 uSun,uSunCol,uZen,uHor,uGlow,uFogC;uniform float uTime,uNight,uCloud,uHill,uAlp,uGray,uFlash;uniform sampler2D uNoise;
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
  c=mix(c,cl,cov*.88);}
 return c+uFlash*vec3(.5,.55,.7);}
float grat(float a,float f){return texture2D(uNoise,vec2(a*f,.37*f)).g*.7+texture2D(uNoise,vec2(a*f*3.7,.11)).a*.3;}
vec3 himmelBerge(vec3 d){vec3 c=himmel(d,1.);float a=atan(d.x,-d.z)/6.2831853;
 if(d.y<.16){
  if(uAlp>.01){float m=smoothstep(.15,.5,abs(a));float g=(.035+.085*pow(grat(a,5.),1.6))*uAlp*m;float e=smoothstep(g+.0012,g-.0012,d.y);float snow=smoothstep(.45,.75,d.y/max(g,.001)+(texture2D(uNoise,vec2(a*38.,d.y*9.)).g-.5)*.7);
   vec3 mc=mix(uHor*.42+uZen*.35,uHor*.72+uSunCol*.10+.02*uZen,snow*.75);c=mix(c,mix(mc,uHor,.42),e);}
  float g1=(.006+.05*uHill*grat(a,3.));c=mix(c,mix(uFogC*.62+uZen*.10,uFogC,.52),smoothstep(g1+.001,g1-.001,d.y));
  float g2=(.002+.032*uHill*grat(a+.31,6.));c=mix(c,mix(uFogC*.42,uFogC,.40),smoothstep(g2+.001,g2-.001,d.y));}
 return mix(c,uFogC,smoothstep(.012,-.004,d.y));}`;

export function skyMaterial(){return new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,depthTest:true,vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
  fragmentShader:SKY+`varying vec3 vD;void main(){gl_FragColor=vec4(max(himmelBerge(normalize(vD)),0.),1.);}`})}

const FOG=`float fogF(vec3 wp){float d=length(wp-cameraPosition);return 1.-exp(-pow(d*uFogD,1.5));}`;
export function withFog(mat){ // eigener Nebel, passend zum Himmel
  const old=mat.onBeforeCompile;mat.onBeforeCompile=(s,r)=>{old&&old.call(mat,s,r);s.uniforms.uFogC=U.uFogC;s.uniforms.uFogD=U.uFogD;s.uniforms.uSun=U.uSun;s.uniforms.uGlow=U.uGlow;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFW;').replace('#include <project_vertex>',`#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvFW=(modelMatrix*q).xyz;}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vFW;uniform vec3 uFogC,uSun,uGlow;uniform float uFogD;${FOG}`)
     .replace('#include <opaque_fragment>',`{float ff=fogF(vFW);vec3 vd=normalize(vFW-cameraPosition);outgoingLight=mix(outgoingLight,uFogC+uGlow*.35*pow(max(dot(vd,uSun),0.),8.),ff);}\n#include <opaque_fragment>`)};
  const key=mat.customProgramCacheKey?.bind(mat);const own=Object.prototype.hasOwnProperty.call(mat,'customProgramCacheKey');mat.customProgramCacheKey=()=>'nebel'+(own?key():mat.type+mat.id);return mat}

/* ---------- Fahrbahn ---------- */
export function roadMaterial(){const m=new THREE.MeshStandardMaterial({color:'#fff',roughness:.8,metalness:0});
  m.onBeforeCompile=s=>{for(const k of['uNoise','uWet','uRefl','uReflOn','uRes','uNight','uTunnel','uTime','uHead','uHeadD','uReflLod'])s.uniforms[k]=U[k];
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aRd;attribute float aT;varying vec4 vR;varying float vT;varying vec3 vWp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=aRd;vT=aT;vWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vR;varying float vT;varying vec3 vWp;uniform sampler2D uNoise,uRefl;uniform float uWet,uReflOn,uNight,uTime,uTunnel,uReflLod;uniform vec2 uRes;uniform vec4 uHead,uHeadD;
float gW,gP;vec3 gN;
float li(float x,float c,float w){float f=fwidth(x);return(1.-smoothstep(w*.5-f*.6,w*.5+f*.6+.0005,abs(x-c)))*min(1.,w/(f+1e-4)*1.1);}
float da(float s,float per,float on){float f=fwidth(s);float x=mod(s,per);float e=min(f,per*.5);return mix(smoothstep(-e*.5,e*.5,x)*(1.-smoothstep(on-e*.5,on+e*.5,x)),on/per,smoothstep(per*.25,per*.9,f));}`)
    .replace('#include <map_fragment>',`
 float d=vR.x,s=vR.y,L=vR.z,ex=vR.w;float own=step(-8.5,d);if(own<.5){d=-17.-d;s=-s;L=-5.625;ex=0.;}
 vec2 p=vec2(d,s);
 vec4 nF=texture2D(uNoise,p*vec2(.9,.9)),nM=texture2D(uNoise,p/vec2(12.,15.)),nL=texture2D(uNoise,p/vec2(36.,60.)+.37),nX=texture2D(uNoise,p/vec2(50.,180.)+vec2(.2,.6));
 float dist=length(vWp-cameraPosition);
 float a=.115+.075*(nF.r-.5)*exp(-dist*.02)+.035*(nM.g-.5)+.040*(nL.b-.5);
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
 gN=normalize(vec3((nF.r-.5)*.55+(nM.g-.5)*.12,1.,(texture2D(uNoise,p.yx*.9+.5).r-.5)*.55)*vec3(1.-gP*.95,1.,1.-gP*.95)*vec3(exp(-dist*.05),1.,exp(-dist*.05)));`)
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(mix(.86,.34,gW),.07,gP);`)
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
  m.customProgramCacheKey=()=>'strasse';return withFog(m)}

/* ---------- Boden ---------- */
export function groundMaterial(){const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
  m.onBeforeCompile=s=>{for(const k of['uNoise','uWet','uNight'])s.uniforms[k]=U[k];
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aG;varying vec2 vG;varying vec2 vQ;varying vec3 vWn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aG;vQ=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vG;varying vec2 vQ;uniform sampler2D uNoise;uniform float uWet,uNight;float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4758.54);}')
    .replace('#include <map_fragment>',`
 vec4 a=texture2D(uNoise,vQ/7.),b=texture2D(uNoise,vQ/61.),c=texture2D(uNoise,vQ/410.),f=texture2D(uNoise,vQ/1.7);
 vec3 gr=mix(vec3(.050,.082,.020),vec3(.115,.135,.040),a.g*.55+b.b*.55);gr=mix(gr,vec3(.17,.155,.07),smoothstep(.55,.8,b.g)*.45);gr*=.65+.7*f.r;
 mat2 R=mat2(.92,.39,-.39,.92);vec2 q=R*vQ/vec2(170.,115.);q.x+=floor(q.y)*.37;vec2 id=floor(q);vec2 fr=fract(q);float r=h1(id);
 vec3 fd=r<.24?vec3(.36,.30,.055):r<.48?vec3(.27,.215,.105):r<.72?vec3(.075,.125,.030):r<.86?vec3(.12,.085,.055):vec3(.10,.15,.04);
 float ln=sin((r>.5?q.x*170.:q.y*115.)*1.6)*.5+.5;fd*=.82+.22*ln*exp(-length(vViewPosition)*.012)+.25*(a.g-.5);
 float ed=smoothstep(.0,.018,min(min(fr.x,1.-fr.x)*1.5,min(fr.y,1.-fr.y)));fd=mix(gr*.8,fd,ed);
 vec3 col=mix(gr,fd,smoothstep(.4,.6,vG.y));col=mix(col,vec3(.030,.040,.016)*(.6+.8*a.g),vG.x);
 diffuseColor.rgb=col*mix(1.,.78,uWet);`)};
  m.customProgramCacheKey=()=>'boden';return withFog(m)}

/* ---------- Bäume (gemalte Tafeln, die sich zur Kamera drehen) ---------- */
export function treeAtlas(){const W=2048,Hh=1024,[c,x]=canvas(W,Hh),r=rng(11);
  const leaf=(X,Y,s,a,h,sa,l)=>{x.fillStyle=`hsl(${h},${sa}%,${l}%)`;x.beginPath();x.ellipse(X,Y,s,s*.55,a,0,7);x.fill()};
  const zelle=(ox,f)=>{x.save();x.beginPath();x.rect(ox+3,2,506,1022);x.clip();f();x.restore()};
  const laub=(ox,wd,y0,y1,hue,sat,lig,trunk)=>zelle(ox,()=>{ // Laubbaum: Krone aus vielen Blattballen
    const cx=ox+256,by=1018,my=(y0+y1)/2,hg=(y1-y0)/2;x.strokeStyle=trunk;x.lineCap='round';
    const br=(x0,y,a,l,w,n)=>{const X=x0+Math.cos(a)*l,Y=y+Math.sin(a)*l;x.lineWidth=w;x.beginPath();x.moveTo(x0,y);x.lineTo(X,Y);x.stroke();if(n)for(let i=0;i<3;i++)br(X,Y,a+(r()-.5)*1.3,l*.62,w*.58,n-1)};br(cx,by,-1.57,(by-y1)+110,24,3);
    const cl=[];for(let i=0;i<150;i++){const a=r()*6.283,q=Math.pow(r(),.42),bl=1-.22*Math.max(0,Math.sin(a));cl.push([cx+Math.cos(a)*q*(wd-34)*bl,my+Math.sin(a)*q*(hg-30),26+r()*34,r()])}
    cl.sort((a,b)=>(Math.hypot((b[0]-cx)/wd,(b[1]-my)/hg)-Math.hypot((a[0]-cx)/wd,(a[1]-my)/hg))+(r()-.5)*.7);
    for(const[X,Y,s,k]of cl){const gl=clamp((y1-Y)/(2*hg)),b0=.30+.62*gl+.30*(k-.5);for(let i=0;i<135;i++){const a=r()*6.283,q=Math.sqrt(r())*s*(.8+.5*r()),lx=X+Math.cos(a)*q*1.15,ly=Y+Math.sin(a)*q*.75,up=clamp((Y-ly)/s*.55+.5);leaf(lx,ly,2.2+r()*3.2,r()*3,hue+(r()-.5)*18,sat*(.8+.3*r()),lig*b0*(.38+.95*up)*(.8+.4*r()))}}});
  const nadel=(ox,top,wd,hue,lig,kiefer)=>zelle(ox,()=>{const cx=ox+256,by=1018,H0=by-top;x.strokeStyle=kiefer?'#5a3a26':'#2a1d14';x.lineWidth=kiefer?17:13;x.beginPath();x.moveTo(cx,by);x.lineTo(cx,top+H0*.12);x.stroke();
    const n=kiefer?20:46;for(let k=0;k<n;k++){const t=k/(n-1),y=by-H0*(kiefer?.50+.48*t:.05+.94*t),w0=wd*(kiefer?Math.sin(Math.PI*(.18+.78*t))*.95:Math.pow(1-t,.88));
      const nb=kiefer?11:15;for(let i=0;i<nb;i++){const a=(i/(nb-1)*2-1)*(.7+.3*r()),w=w0*(.58+.5*r()),X=cx+a*w,dr=Math.abs(a)*w*(kiefer?-.10:.34)+(r()-.5)*26,len=Math.abs(a)*w,m=26+len*1.15;
        x.strokeStyle='rgba(40,28,20,.8)';x.lineWidth=2;x.beginPath();x.moveTo(cx,y);x.quadraticCurveTo((cx+X)/2,y+dr*.2,X,y+dr);x.stroke();
        for(let j=0;j<m;j++){const u=Math.pow(r(),.75),lx=lerp(cx,X,u),ly=y+dr*u*u,li=lig*(.34+.72*u*r()+.18*r())*(.62+.42*t);x.strokeStyle=`hsl(${hue+(r()-.5)*16},${24+r()*12}%,${li}%)`;x.lineWidth=1.3+r()*1.4;const L=(kiefer?15:23)*(1-.45*t);x.beginPath();x.moveTo(lx,ly);x.lineTo(lx+(r()-.5)*L+a*L*.8,ly+(kiefer?-.5+r():.25+r()*.75)*L);x.stroke()}}}
    if(!kiefer){x.strokeStyle='#22301c';x.lineWidth=3;x.beginPath();x.moveTo(cx,top+30);x.lineTo(cx,top);x.stroke()}});
  nadel(0,12,212,118,27,false);laub(512,238,90,840,92,34,36,'#3a2f26');nadel(1024,40,215,104,31,true);laub(1536,185,40,860,80,36,42,'#b9b4a8');
  // Farbe in transparente Pixel ausdehnen (kein dunkler Saum)
  const im=x.getImageData(0,0,W,Hh),d=im.data;for(let i=0;i<d.length;i+=4)if(d[i+3]<8){const col=(i/4%W)/512|0;const b=[[24,38,20],[52,66,28],[34,46,26],[70,82,36]][col];d[i]=b[0];d[i+1]=b[1];d[i+2]=b[2];d[i+3]=1}
  x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.premultiplyAlpha=false;return t}
const TV=`attribute vec4 aTr;attribute vec2 aTy;varying vec2 vUv;varying vec3 vN;varying vec3 vFW;varying float vSh;varying float vY;
 vec3 baum(vec3 rt){vUv=vec2((position.x+.5+aTy.x)*.25,position.y);if(aTy.y>.5)vUv.x=(.5-position.x+aTy.x)*.25;float w=aTr.w*.5;return aTr.xyz+rt*position.x*w+vec3(0.,position.y*aTr.w,0.);}`;
export function treeMaterial(tex){return new THREE.ShaderMaterial({uniforms:{...U,map:{value:tex}},alphaToCoverage:true,side:THREE.DoubleSide,
  vertexShader:TV+`void main(){vec3 rt=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 p=(modelMatrix*vec4(baum(rt),1.)).xyz;vFW=p;vY=position.y;
   vec3 fw=normalize(vec3(cameraPosition.x-p.x,0.,cameraPosition.z-p.z));vN=normalize(rt*position.x*1.7+fw*.75+vec3(0.,(position.y-.45)*1.2,0.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform sampler2D map;uniform vec3 uSun,uSunCol,uAmb,uFogC,uGlow;uniform float uFogD,uTunnel;uniform vec4 uHead,uHeadD;varying vec2 vUv;varying vec3 vN;varying vec3 vFW;varying float vY;${FOG}
   void main(){vec4 t=texture2D(map,vUv);vec2 dx=fwidth(vUv)*vec2(2048.,1024.);float lod=max(0.,log2(max(dx.x,dx.y)));float a=t.a*(1.+lod*.13);a=clamp((a-.45)/max(fwidth(a),.02)+.5,0.,1.);if(a<.08)discard;
   vec3 N=normalize(vN);vec3 V=normalize(vFW-cameraPosition);float df=clamp(dot(N,uSun)*.6+.4,0.,1.);float back=pow(max(dot(V,uSun),0.),5.)*.9;
   vec3 c=t.rgb*(uSunCol*(df*.62+back*.26)*(.40+.60*vY)+uAmb*(.45+.55*vY)*1.15);
   vec3 v=vFW-uHead.xyz;float f=dot(v.xz,uHeadD.xy),l=dot(v.xz,vec2(-uHeadD.y,uHeadD.x));c+=t.rgb*uHead.w*2.2*smoothstep(4.,25.,f)*exp(-f*.018)*exp(-pow(l/(3.+f*.33),2.))*exp(-max(v.y-1.,0.)*.22);
   float ff=fogF(vFW);c=mix(c,uFogC+uGlow*.35*pow(max(dot(V,uSun),0.),8.),ff);gl_FragColor=vec4(c,a);}`})}
export function treeDepth(tex){return new THREE.ShaderMaterial({uniforms:{map:{value:tex},uSun:U.uSun},side:THREE.DoubleSide,
  vertexShader:TV+`uniform vec3 uSun;void main(){vec3 rt=normalize(vec3(-uSun.z,0.,uSun.x));vec3 p=(modelMatrix*vec4(baum(rt),1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`#include <packing>\nuniform sampler2D map;varying vec2 vUv;void main(){if(texture2D(map,vUv).a<.45)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`})}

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
  U.uCloud.value=lerp(cloud,.98,g);U.uGray.value=g;
  const night=1-smooth(-8,-1,el);U.uNight.value=night;
  const moon=el<-3.2,e=(moon?34:Math.max(el,1.2))*Math.PI/180,a=(moon?az+2.4:az);U.uSun.value.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  U.uFogC.value.copy(U.uHor.value).multiplyScalar(.86).lerp(tmp.copy(U.uZen.value),.22);
  U.uAmb.value.copy(U.uZen.value).multiplyScalar(1.0).lerp(tmp.copy(U.uHor.value),.45).multiplyScalar(1.15);
  U.uFogD.value=lerp(.00115,.0024,g);
  return{exp:lerp(A[5],B[5],t)*(1+.22*g),night,moon}}
