// Volumetrische Wolken: Strahlen laufen durch ein 3D-Rauschen, das Ergebnis liegt in einer Himmelskarte, die nach und nach erneuert wird
import * as THREE from 'three';
import {U,DECKE} from './stoffe.js';
import {rng,clamp} from './util.js';

function rauschen3(n){const r=rng(91),d=new Uint8Array(n*n*n*2);
  const wert=m=>{const g=new Float32Array(m*m*m);for(let i=0;i<g.length;i++)g[i]=r();return(x,y,z)=>{const X=x*m,Y=y*m,Z=z*m,a=Math.floor(X),b=Math.floor(Y),c=Math.floor(Z);let u=X-a,v=Y-b,w=Z-c;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);const q=(i,j,k)=>g[((c+k)%m*m+(b+j)%m)*m+(a+i)%m];
      const l=(p,q,t)=>p+(q-p)*t;return l(l(l(q(0,0,0),q(1,0,0),u),l(q(0,1,0),q(1,1,0),u),v),l(l(q(0,0,1),q(1,0,1),u),l(q(0,1,1),q(1,1,1),u),v),w)}};
  const zelle=m=>{const g=new Float32Array(m*m*m*3);for(let i=0;i<g.length;i++)g[i]=r();return(x,y,z)=>{const X=x*m,Y=y*m,Z=z*m,a=Math.floor(X),b=Math.floor(Y),c=Math.floor(Z);let e=9;for(let k=-1;k<2;k++)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const o=(((c+k+m)%m*m+(b+j+m)%m)*m+(a+i+m)%m)*3,p=a+i+g[o]-X,q=b+j+g[o+1]-Y,s=c+k+g[o+2]-Z,t=p*p+q*q+s*s;if(t<e)e=t}return 1-Math.min(1,Math.sqrt(e))}};
  const w1=wert(4),w2=wert(8),z1=zelle(5),z2=zelle(10),z3=zelle(18);let o=0;
  for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i/n,y=j/n,z=k/n,A=z1(x,y,z),B=z2(x,y,z),C=z3(x,y,z);d[o++]=clamp((A*.62+B*.38)*.75+(w1(x,y,z)*.6+w2(x,y,z)*.4)*.45-.12)*255;d[o++]=clamp(B*.45+C*.55)*255}
  const t=new THREE.Data3DTexture(d,n,n,n);t.format=THREE.RGFormat;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t}

export class Wolken{
  constructor(R,q){this.R=R;this.n=q.wolken;this.teile=q.wolkTeile;this.i=0;const mk=()=>{const t=new THREE.WebGLRenderTarget(this.n,this.n,{type:THREE.HalfFloatType,depthBuffer:false});t.scissorTest=true;return t};this.t=[mk(),mk(),mk()];
    this.m=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{n3:{value:rauschen3(q.wolken>600?64:48)},uNoise:U.uNoise,uSun:U.uSun,uWP:U.uWP,j:{value:0},alt:{value:null},k:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`precision highp sampler3D;varying vec2 v;uniform sampler3D n3;uniform sampler2D uNoise;uniform vec3 uSun;uniform vec4 uWP;uniform float j,k;uniform sampler2D alt;${DECKE}
      const float H0=1.25,H1=3.1,RE=420.;
      float dichte(vec3 p,bool fein){float h=(p.y-H0)/(H1-H0);if(h<0.||h>1.)return 0.;float c=decke(uNoise,p.xz,uWP.z);if(c<.01)return 0.;
        float pr=smoothstep(0.,.10,h)*(1.-smoothstep(.10+.45*c,.30+.70*c,h));float b=c*pr;if(b<.01)return 0.;vec3 q=vec3(p.x,p.y*1.25,p.z);float n=texture(n3,q/3.1).r;float d=b-(1.-n)*.80;if(d<=0.)return 0.;
        if(fein){float f=texture(n3,q/.86+.3).g;d-=(1.-f)*.30*(1.-smoothstep(.0,.55,d));}return clamp(d*3.2,0.,1.);}
      float t0(float y,float h){float b=RE*y;return sqrt(b*b+2.*RE*h+h*h)-b;}
      void main(){float r=length(v);if(r>1.02){gl_FragColor=vec4(0.,0.,0.,1.);return;}float y=max(1.-r*r,.004);float kr=sqrt(max(1.-y*y,0.));vec3 d=vec3(v/max(r,1e-4)*kr,y);d=d.xzy;d=vec3(d.x,y,d.z);
        float a=t0(y,H0),b=t0(y,H1);float L=min(b-a,6.5);const int N=36;float ds=L/float(N);float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy+j*347.,vec2(.06711056,.00583715)))+j);
        float T=1.;vec2 S=vec2(0.);vec3 su=normalize(vec3(uSun.x,max(uSun.y,.12),uSun.z));
        for(int i=0;i<N;i++){float t=a+(float(i)+jt)*ds;vec3 p=d*t;p.y=p.y+t*t*(1.-y*y)/(2.*RE);float e=dichte(p,true);if(e>.005){
            float od=0.,l=.10;vec3 q=p;for(int s=0;s<4;s++){q+=su*l*(.6+.8*jt);od+=dichte(q,false)*l;l*=1.75;}od*=17.;
            float li=max(exp(-od),.42*exp(-od*.22))*(1.-.55*exp(-e*5.));float h=(p.y-H0)/(H1-H0);float am=mix(.42,1.,smoothstep(0.,.7,h))*(1.-.35*e);
            float s=1.-exp(-e*ds*15.);S+=T*s*vec2(li,am);T*=1.-s;if(T<.015){T=0.;break;}}}
        float f=exp(-a*.016);vec4 neu=vec4(S*f,0.,mix(1.,T,f));gl_FragColor=mix(texture2D(alt,v*.5+.5),neu,k);}`});
    this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.m);this.q.frustumCulled=false;this.c=new THREE.OrthographicCamera(-1,1,1,-1,0,1);U.uWk0.value=this.t[0].texture;U.uWk1.value=this.t[1].texture}
  zeile(t,a,b){t.scissor.set(0,a,this.n,b-a);this.m.uniforms.alt.value=this.t[1].texture;this.R.setRenderTarget(t);this.R.render(this.q,this.c)}
  dreh(){const[a,b,c]=this.t;this.t=[b,c,a];U.uWk0.value=b.texture;U.uWk1.value=c.texture;U.uWkM.value=0;this.i=0;this.l=((this.l||0)+1)%64;this.m.uniforms.j.value=this.l*.618034%1}
  // Jeder Durchlauf wird mit dem vorigen gemischt, das glättet das Rauschen
  alles(){for(let i=0;i<7;i++){this.m.uniforms.k.value=1/(i+1);this.zeile(this.t[2],0,this.n);this.dreh()}this.zeile(this.t[2],0,this.n);this.dreh();this.m.uniforms.k.value=.2}
  schritt(){const n=this.n,N=this.teile;this.zeile(this.t[2],Math.floor(this.i*n/N),Math.floor((this.i+1)*n/N));this.i++;U.uWkM.value=this.i/N;if(this.i>=N)this.dreh()}
}
