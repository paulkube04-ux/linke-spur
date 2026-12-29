// Schlanke Shader für die Stufe „Leicht“: gleiches Aussehen mit einem Bruchteil der Rechnung je Bildpunkt.
// Auf einer Radeon 610M ist jeder Bildpunkt teuer, Dreiecke und Prozessor sind es nicht.
import * as THREE from 'three';
import {U,TX} from './stoffe.js';

// Kompakter Farbpuffer (4 statt 8 Byte je Bildpunkt), schont den Speicher der eingebauten Grafik
export function kompakt(t){const x=t.texture;x.format=THREE.RGBFormat;x.type=THREE.UnsignedInt101111Type;return t}

const KOPF=`uniform vec3 uFogC,uSun,uGlow,uSunCol,uHor,uZen;uniform float uFogD,uWet;uniform vec4 uHead,uHeadD,uBl0,uBl1;uniform sampler2D uNoise;varying vec3 vFW;
 vec3 nebel(vec3 c,vec3 V,float e){float x=e*uFogD,f=1.-exp(-x*sqrt(x)),g=max(dot(V,uSun),0.);g*=g;g*=g;return mix(c,uFogC+uGlow*(.35*g*g),f);}
 vec3 blau(vec3 p){vec3 a=uBl0.xyz-p,b=uBl1.xyz-p;float x=dot(a,a),y=dot(b,b);return vec3(.023,.122,1.)*(uBl0.w*max(1.-x/1764.,0.)/(1.+x*.55)*.5+uBl1.w*max(1.-y/1764.,0.)/(1.+y*.55)*.5);}
 vec3 himmelsl(float y){return mix(uFogC*.24+uSunCol*.02,uHor*.55+uZen*.45,y*.5+.5);}`;

/* ---------- Fahrbahn ---------- */
export function strasseLeicht(){return new THREE.ShaderMaterial({uniforms:{...U,tAs:{value:TX.asphalt}},
  vertexShader:`attribute vec4 aRd;attribute float aT;varying vec4 vR;varying float vT;varying vec3 vFW;void main(){vR=aRd;vT=aT;vFW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:KOPF+`uniform sampler2D tAs;varying vec4 vR;varying float vT;
  float li(float x,float c,float w,float f){return clamp((w*.5-abs(x-c))/f+.5,0.,1.)*min(1.,w/f);}
  float da(float s,float per,float on,float f){float x=mod(s,per);return mix(clamp(x/f+.5,0.,1.)*clamp((on-x)/f+.5,0.,1.),on/per,smoothstep(per*.25,per*.9,f));}
  void main(){float d=vR.x,s=vR.y,L=vR.z,ex=vR.w;vec2 fw=max(fwidth(vR.xy),vec2(.001));if(d<-8.5){d=-17.-d;s=-s;L=-5.625;ex=0.;}
   vec3 V=vFW-cameraPosition;float e=length(V);V/=e;float nah=exp(-e*.035);
   vec4 nM=texture2D(uNoise,vec2(d,s)/vec2(12.,15.)),nX=texture2D(uNoise,vec2(d,s)/vec2(50.,180.)+vec2(.2,.6));vec3 As=texture2D(tAs,vec2(d,s)/1.1).xyz*2.-1.;
   float a=(.115+.045*(nM.g-.5)+.045*(nX.g-.5))*(1.+.46*As.z*nah);
   float ls=(d+5.625)/3.75,tr=abs(abs(fract(ls)-.5)-.235)/.085;tr=max(1.-tr*tr*.4,0.);tr*=tr;a*=1.-.20*tr*step(L-.2,d)*step(d,5.6);a*=1.+.05*sin(floor(ls)*5.);
   a*=1.-.45*nah*step(.55,nX.a)*smoothstep(.012,0.,abs(nM.a-.5));if(d>5.9||d<L-.4)a*=1.12;
   float m=li(d,L,.24,fw.x)+(ex<.5?li(d,5.625,.26,fw.x):li(d,5.625,.46,fw.x)*da(s,12.,6.,fw.y));
   if(L<.9){float st=li(d,1.875,.15,fw.x);if(L<-2.6)st+=li(d,-1.875,.15,fw.x);m+=st*da(s,18.,6.,fw.y);}
   m=min(m,1.)*(.74+.26*smoothstep(.25,.55,nM.g+.15))*step(d,9.25);
   vec3 c=mix(vec3(a,a,a*1.03),vec3(.62,.63,.62),m);float nass=uWet*(1.-vT),gW=nass*(.55+.45*smoothstep(.3,.6,nX.r+nX.g*.3)),gP=nass*smoothstep(.60,.76,nX.b*.62+nM.b*.30+tr*.10+.01)*smoothstep(.3,.7,uWet);c*=1.-.48*gW*smoothstep(.15,.6,uWet)*(1.-m*.6);
   vec2 g=As.xy*(.6*nah*(1.-m*.5)*(1.-gW*.5)*(1.-gP*.95));vec3 N=normalize(vec3(g.x,1.,g.y));
   float dl=max(dot(N,uSun),0.),dk=1.-.78*vT;vec3 li_=uSunCol*(dl*.357*(1.-vT*.9))+himmelsl(1.)*dk+blau(vFW);
   // Eigene Scheinwerfer
   if(uHead.w>.02){vec3 v=vFW-uHead.xyz;float f=dot(v.xz,uHeadD.xy);if(f>0.){float l=dot(v.xz,vec2(-uHeadD.y,uHeadD.x)),q=l/(1.6+f*.23),r=l/(1.+f*.09);li_+=vec3(1.,.96,.88)*(uHead.w*9.*(smoothstep(1.,14.,f)*exp(-f*.022-q*q)+.45*smoothstep(6.,30.,f)*exp(-f*.010-r*r)));}}
   if(vT>.02){float q=(mod(s,12.)-6.)/3.2;li_+=vec3(1.,.80,.52)*vT*(.7+1.6*exp(-q*q));}
   c*=li_;
   // Himmel und Sonne auf der Fahrbahn, nass deutlich stärker
   float ct=max(-dot(V,N),0.),k=1.-ct,k2=k*k,F=.04+.96*k2*k2*k,gl=mix(.03+.41*gW,.86,gP);vec3 r=reflect(V,N);
   c+=mix(uHor,uZen,sqrt(max(r.y,0.)))*(F*mix(.10,1.,gl)*(.35+.65*gW)*dk*mix(.55,1.,gl)*step(.001,gW+nah));
   if(dl>0.&&gW>.02)c+=uSunCol*(F*pow(max(dot(r,uSun),0.),mix(12.,500.,gP))*(.04+gl*1.6)*(1.-vT));
   gl_FragColor=vec4(nebel(c,V,e),1.);}`})}

/* ---------- Wiesen und Felder ---------- */
export function bodenLeicht(){return new THREE.ShaderMaterial({uniforms:{...U,tGr:{value:TX.gras}},
  vertexShader:`attribute vec2 aG;varying vec2 vG;varying vec3 vFW,vN;void main(){vG=aG;vN=mat3(modelMatrix)*normal;vFW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:KOPF+`uniform sampler2D tGr;varying vec2 vG;varying vec3 vN;
  void main(){vec2 P=vFW.xz;vec3 V=vFW-cameraPosition;float e=length(V);V/=e;float nah=exp(-e*.016);
   vec4 a=texture2D(uNoise,P/7.),b=texture2D(uNoise,P/61.);vec3 T=texture2D(tGr,P/2.6).rgb,TM=vec3(.144,.174,.053);
   vec3 gr=mix(vec3(.050,.082,.020),vec3(.115,.135,.040),a.g*.55+b.b*.55);gr=mix(gr,vec3(.17,.155,.07),smoothstep(.55,.8,b.g)*.45);
   float gz=dot(T,vec3(.35,.6,.05))/dot(TM,vec3(.35,.6,.05));gz=mix(1.,gz*(gz*.35+.65),nah);gr=mix(gr,TM*.62,.35*nah)*gz;vec3 c=gr;
   if(vG.y>.4){vec2 q=vec2(.92*P.x-.39*P.y,.39*P.x+.92*P.y)/vec2(170.,115.);q.x+=floor(q.y)*.37;vec2 id=floor(q),fr=q-id;float r=fract(sin(dot(id,vec2(41.3,289.1)))*4758.54);
    vec3 fd=r<.24?vec3(.36,.30,.055):r<.48?vec3(.27,.215,.105):r<.72?vec3(.075,.125,.030):r<.86?vec3(.12,.085,.055):vec3(.10,.15,.04);
    fd*=.82+.25*(a.g-.5)+.22*nah*(sin((r>.5?q.x*170.:q.y*115.)*1.6)*.5+.5);fr=min(fr,1.-fr);fd=mix(gr*.8,fd*gz,smoothstep(0.,.018,min(fr.x*1.5,fr.y)));c=mix(gr,fd,smoothstep(.4,.6,vG.y));}
   c=mix(c,vec3(.030,.040,.016)*(.6+.8*a.g),vG.x)*(1.-.22*uWet);vec3 N=normalize(vN+vec3(a.r-.5,0.,a.a-.5)*(.5*nah));
   vec3 l=uSunCol*(max(dot(N,uSun),0.)*.357)+himmelsl(N.y)+blau(vFW);
   if(uHead.w>.02){vec3 v=vFW-uHead.xyz;float f=dot(v.xz,uHeadD.xy),x=dot(v.xz,vec2(-uHeadD.y,uHeadD.x))/(3.+max(f,0.)*.33);l+=uHead.w*2.2*smoothstep(4.,25.,f)*exp(-max(f,0.)*.018-x*x-max(v.y-1.,0.)*.22)*(.35+.65*max(-dot(N,V),0.));}
   gl_FragColor=vec4(nebel(c*l,V,e),1.);}`})}

/* ---------- Himmel ohne die hohen Schleierwolken ---------- */
export const HIMMEL_LEICHT=`uniform vec3 uSun,uSunCol,uZen,uHor,uGlow,uFogC;uniform float uNight,uCloud,uHill,uAlp,uGray,uFlash;uniform sampler2D uNoise,uWk0,uWk1;uniform float uWkM;
 float grat(float a,float f){return textureLod(uNoise,vec2(a*f,.37*f),0.).g*.7+textureLod(uNoise,vec2(a*f*3.7,.11),0.).a*.3;}
 vec3 himmelBerge(vec3 d){float h=max(d.y,0.),s=max(dot(d,uSun),0.),s2=s*s,s4=s2*s2,s8=s4*s4,s16=s8*s8;
  vec3 c=mix(uHor,uZen,pow(h,.42))+uGlow*(s4*s2*.55*(1.-smoothstep(0.,.45,h))+s16*s16*s8*.6);
  if(uNight>.05){vec3 q=d*170.;float r=fract(sin(dot(floor(q),vec3(12.9898,78.233,37.719)))*43758.5453);if(r>.9975){vec3 e=fract(q)-.5;c+=(r-.9975)*400.*max(1.-dot(e,e)*3.3,0.)*uNight*(1.-uCloud*.8)*h*2.2;}}
  if(s>.985)c+=uSunCol*(pow(s,900.)*.8+smoothstep(.99985,.99992,s)*9.)*(1.-uGray);
  if(d.y>0.){vec2 wv=normalize(d.xz+vec2(1e-5,0.))*sqrt(1.-h)*.5+.5;vec4 w=mix(textureLod(uWk0,wv+vec2(.0005,.0002),0.),textureLod(uWk1,wv-vec2(.0005,.0002),0.),uWkM);
   vec3 vw=uSunCol*((1.-uGray*.35)*w.r*.34*(.50+.35*s2+1.5*s8*s4*s2*(.25+w.a)))+(uHor*.46+uZen*.42+uGlow*(.25*s2))*w.g;c=c*w.a+mix(c*(1.-w.a),vw,.35+.65*smoothstep(0.,.20,d.y));}
  c+=uFlash*vec3(.5,.55,.7);
  if(d.y<.16){float a=atan(d.x,-d.z)*.15915494;
   if(uAlp>.01){float g=(.035+.085*pow(grat(a,5.),1.6))*uAlp*smoothstep(.15,.5,abs(a)),e=smoothstep(g+.0012,g-.0012,d.y),snow=smoothstep(.45,.75,d.y/max(g,.001)+(textureLod(uNoise,vec2(a*38.,d.y*9.),0.).g-.5)*.7);
    c=mix(c,mix(mix(uHor*.42+uZen*.35,uHor*.72+uSunCol*.10+.02*uZen,snow*.75),uHor,.42),e);}
   if(d.y<.06){float g1=.006+.05*uHill*grat(a,3.),g2=.002+.032*uHill*grat(a+.31,6.);c=mix(c,mix(uFogC*.62+uZen*.10,uFogC,.52),smoothstep(g1+.001,g1-.001,d.y));c=mix(c,mix(uFogC*.42,uFogC,.40),smoothstep(g2+.001,g2-.001,d.y));}
   c=mix(c,uFogC,smoothstep(.012,-.004,d.y));}
  return c;}`;

/* ---------- Endbild ---------- */
// textureLod statt texture2D: sonst rechnet Direct3D beide Seiten jeder Verzweigung
// Körnung steht still: wandert sie von Bild zu Bild, flimmern dunkle Flächen
// Kantenglättung nur dort, wo Kanten sind; Farbkurve ohne Potenzen; Rauschen ohne Sinus
export const FIN_LEICHT=`varying vec2 v;uniform sampler2D t,b,mir;uniform float exp_,speed,time,rain,nitro,hit,gray,bloom,mirOn,asp,welle,stoss,sch;uniform vec2 px;uniform vec4 mirR;uniform vec3 nf;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 // Helligkeit nur aus Grün und Schwelle im Verhältnis: spart die Farbkurve je Probe
 vec3 scharf(vec2 u){vec3 m=textureLod(t,u,0.).rgb,a=textureLod(t,u-px,0.).rgb,b2=textureLod(t,u+vec2(px.x,-px.y),0.).rgb,c=textureLod(t,u+vec2(-px.x,px.y),0.).rgb,d=textureLod(t,u+px,0.).rgb;
  float mi=min(m.g,min(min(a.g,b2.g),min(c.g,d.g))),ma=max(m.g,max(max(a.g,b2.g),max(c.g,d.g)));vec3 o=m;
  if(ma-mi>ma*.16+.02/exp_){float x=a.g+b2.g-c.g-d.g,y=a.g+c.g-b2.g-d.g;vec2 q=clamp(vec2(-x,y)/(min(abs(x),abs(y))+ma*.1),-6.,6.)*px;
   vec3 h=vec3(6./exp_),A=min(textureLod(t,u-q*.1667,0.).rgb,h)*.5+min(textureLod(t,u+q*.1667,0.).rgb,h)*.5,B=A*.5+.25*(min(textureLod(t,u-q*.5,0.).rgb,h)+min(textureLod(t,u+q*.5,0.).rgb,h));o=B.g<mi||B.g>ma?A:B;}
  if(sch>.15){vec3 k=(o-(a+b2+c+d)*.25)*sch;o+=clamp(k,-.22*o,.22*o);}return o;}
 void main(){vec2 uv=v;
  if(rain>.01){vec2 q=uv*vec2(asp,1.)*12.;q.y+=time*.3;vec2 id=floor(q),f=q-id-.5;float r=h(id);if(r>.80-rain*.12){float le=fract(time*.35+r*9.);vec2 o=(vec2(h(id+3.),h(id+5.))-.5)*.6;float d=length((f-o)*vec2(1.,.8)),rad=.17*(1.-le)+.001;uv+=(f-o)*smoothstep(rad,rad*.4,d)*.055;}}
  if(welle<1.){vec2 w=(uv-vec2(.5,.40))*vec2(asp,1.);float R=length(w),q=(R-welle*1.5)*11.;uv-=w/max(R,.01)*exp(-q*q)*(1.-welle)*.045;}
  vec2 c=uv-vec2(.5,.52);float r2=dot(c*vec2(1.,.9),c*vec2(1.,.9)),bl=(speed*.055+nitro*.085+stoss*.09)*smoothstep(.05,.33,r2),ko=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 s;if(bl>.004){s=vec3(0.);for(int i=0;i<4;i++)s+=textureLod(t,vec2(.5,.52)+c*(1.-bl*(float(i)+ko-.5)*.25),0.).rgb;s*=.25;}else s=scharf(uv);
  float ca=(nitro*.0022+hit*.010)*r2*4.;if(ca>.0006){s.r=mix(s.r,textureLod(t,uv+c*ca,0.).r,.7);s.b=mix(s.b,textureLod(t,uv-c*ca,0.).b,.7);}
  s+=textureLod(b,uv,0.).rgb*(bloom*(1.+rain*.7));
  if(mirOn>.5){vec2 q=(v-mirR.xy)/mirR.zw;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec2 e=vec2(mirR.z/mirR.w*asp,1.),a=abs(q-.5)*e*2.;float d=length(max(a-e+.34,0.))-.34;s=mix(s,vec3(.012),smoothstep(.01,-.01,d));s=mix(s,textureLod(mir,vec2(1.-q.x,q.y),0.).rgb*.95,smoothstep(-.07,-.10,d));}}
  if(nitro>.02){float an=floor(atan(c.y,c.x)*46.),st=h(vec2(an,floor(time*22.)));s+=mix(nf,vec3(1.),.55)*(smoothstep(.86,1.,st)*smoothstep(.10,.42,r2)*(.5+.5*h(vec2(an,3.)))*nitro*.20/exp_)+nf*(smoothstep(.12,.55,r2)*nitro*.13/exp_);s*=1.+stoss*nitro*.35;}
  s*=.62*exp_*(1.-smoothstep(.16,.62,r2)*.42);s=clamp((s*(2.51*s+.03))/(s*(2.43*s+.59)+.14),0.,1.);
  s=pow(s,vec3(1./2.2));s=mix(s,s*s*(3.-2.*s),.16);
  s=mix(vec3(dot(s,vec3(.3,.59,.11))),s,1.10-gray)+(ko-.5)*.016;if(hit>.01)s=mix(s,vec3(.75,.05,.03),hit*.22*smoothstep(.05,.45,r2));
  gl_FragColor=vec4(s,1.);}`;
