// Gischt, Rauch, Funken, Splitter, Regen
import * as THREE from 'three';
import {U} from './stoffe.js';
import {rand} from './util.js';
// Arten (sp): 0 Gischt, .3 Rauch, 1 Funke, 2 Lichtblitz, 3 Splitter
export class Partikel{
  constructor(scene,max=420){this.max=max;this.n=0;this.ring=0;this.l=Array.from({length:max},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,life:0,t:0,col:null,al:0,grow:0,g:0,drag:0,sp:0,floor:undefined,b:0,r:0,w:0}));
    // Achteck statt Quadrat: Die leeren Ecken kosten sonst ein Sechstel der Füllrate
    const g=new THREE.InstancedBufferGeometry(),q=new THREE.CircleGeometry(.5412,8);g.index=q.index;g.attributes.position=q.attributes.position;
    const at=()=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);a.setUsage(THREE.DynamicDrawUsage);return a};this.a=at();this.c=at();this.v=at();this.d=at();
    g.setAttribute('aA',this.a);g.setAttribute('aC',this.c);g.setAttribute('aV',this.v);g.setAttribute('aD',this.d);g.instanceCount=0;this.g=g;this.cam={value:new THREE.Vector3()};
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
      uniforms:{uNoise:U.uNoise,uHor:U.uHor,uZen:U.uZen,uSunCol:U.uSunCol,uSun:U.uSun,uFogC:U.uFogC,uFogD:U.uFogD,uHead:U.uHead,uHeadD:U.uHeadD,uRes:U.uRes,uCv:this.cam},
      // aA Ort+Größe, aC Farbe+Deckung, aV Tempo (Rauch: y = Bodenhöhe)+Art, aD Alter 0..1, Zufall, Drehwinkel
      vertexShader:`attribute vec4 aA,aC,aV,aD;uniform vec3 uHor,uZen,uSunCol,uSun,uFogC,uCv;uniform vec4 uHead,uHeadD;uniform vec2 uRes;uniform float uFogD;
       varying vec4 vC;varying vec2 vU,vN;varying vec3 vA,vL,vG;varying float vB;flat varying float vS,vE,vK;
       void main(){vC=aC;vS=aV.w;vU=position.xy*2.;vB=1.;vN=vU;vA=vL=vG=vec3(0.);vE=aD.x;vK=0.;vec4 p=viewMatrix*vec4(aA.xyz,1.);float z=max(-p.z,.01),px=2.*z/(projectionMatrix[1][1]*uRes.y);
        if(vS>2.5){ // Splitter taumeln und blitzen in der Sonne auf
          float c=cos(aD.z),s=sin(aD.z),k=sin(aD.z*1.7+aD.y*6.);vec2 q=vec2(position.x,position.y*(.25+.55*abs(k)));p.xy+=vec2(c*q.x-s*q.y,s*q.x+c*q.y)*max(aA.w,px*1.5);
          vC.rgb*=uHor*.5+uZen*.4+uSunCol*(.15+.9*pow(abs(k),6.));}
        else if(vS>1.5){float k=1.-min(aA.w*.75/z,.6);p.xyz=p.xyz*k;p.xy+=position.xy*aA.w*k;} // Blitz etwas zur Kamera holen, sonst schneidet ihn die Fahrbahn ab
        else if(vS>.5){ // Funken: Leuchtspur aus dem Tempo relativ zur Kamera, nie dünner als gut ein Bildpunkt
          vec3 v=mat3(viewMatrix)*(aV.xyz-uCv)*.0105;vec2 d=v.xy-p.xy/z*-v.z;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);vec2 n=vec2(-d.y,d.x);float w=aA.w*.5,W=max(w,px*1.7);vC.rgb*=max(w/W,.4);
          p.xy+=d*position.x*(W+min(l*2.,2.2))+n*position.y*W;}
        else{ // Gischt und Rauch: Licht je Teilchen, die Form macht der Bildpunkt
          float nah=smoothstep(.5,2.6,z);vC.a*=nah;if(vC.a<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
          p.xy+=position.xy*aA.w;float hy=aA.y+dot(vec3(viewMatrix[1].xy,0.),vec3(position.xy*aA.w,0.));vB=(hy-aV.y)/(.22+aA.w*.22);
          float c=cos(aD.z),s=sin(aD.z);mat2 D=mat2(c,s,-s,c);vN=D*vU*.115+vec2(aD.y*7.3,aD.y*3.1+aD.x*.05);
          vec3 S=mat3(viewMatrix)*uSun,V=p.xyz/length(p.xyz);vL=S;vG.xy=D*S.xy*.030;
          float vor=pow(max(dot(V,S),0.),5.);vA=uHor*.50+uZen*.42;
          vK=(.34+(vS<.2?1.5:.7)*vor);
          // Eigene Scheinwerfer und Rückleuchten scheinen in die Wolke
          vec3 h=aA.xyz-uHead.xyz;float e=length(h)+.01,co=dot(h.xz/e,uHeadD.xy);vA+=vec3(1.,.93,.80)*uHead.w*smoothstep(.86,.985,co)*2.4/(1.+e*e*.012)+vec3(1.,.09,.05)*uHead.w*smoothstep(.2,-.7,co)*.42/(1.+e*e*.09);
          float f=1.-exp(-z*uFogD);vA=mix(vA,uFogC/max(vC.rgb,vec3(.2)),f);vK*=1.-f;}
        gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying vec4 vC;varying vec2 vU,vN;varying vec3 vA,vL,vG;varying float vB;flat varying float vS,vE,vK;uniform sampler2D uNoise;uniform vec3 uSunCol;
       void main(){if(vS>2.5){if(abs(vU.x)*1.5+vU.y*.8>.62)discard;gl_FragColor=vec4(vC.rgb,1.)*vC.a;return;}
        float r=dot(vU,vU);if(r>=1.)discard;
        if(vS>.5){float a=1.-sqrt(r);a*=a;gl_FragColor=vec4(vC.rgb*(vS>1.5?a*a:a),0.);return;}
        // Dichte: Kugel, vom Rauschen angefressen, mit dem Alter immer stärker
        vec4 n=texture2D(uNoise,vN);float q=n.b*.55+n.a*.45,k=1.-r,d=k*1.25-(1.-q)*(.75+.65*vE);if(vS<.2)d+=(n.r-.5)*.22*k;
        float a=smoothstep(0.,.62,d)*smoothstep(0.,1.,vB)*vC.a;if(a<.004)discard;
        // Zweite Probe Richtung Sonne: Was davor dichter ist, wirft Schatten in die Wolke
        vec4 m=texture2D(uNoise,vN+vG.xy);float s=clamp(.62+(q-m.b*.55-m.a*.45)*3.2,.12,1.25),l=dot(vec3(vU,sqrt(k)),vL)*.5+.5;
        gl_FragColor=vec4(vC.rgb*(vA*(.72+.28*vU.y+.22*(q-.5))+uSunCol*vK*l*s)*a,a);}`});
    this.m=new THREE.Mesh(g,m);this.m.frustumCulled=false;this.m.layers.set(2);this.m.renderOrder=20;this.m.visible=false;scene.add(this.m)}
  add(x,y,z,vx,vy,vz,size,life,col,al,o={}){const p=this.l[this.n<this.max?this.n++:this.ring=(this.ring+1)%this.max];
    p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.size=size;p.life=life;p.t=0;p.col=col;p.al=al;p.grow=o.grow||0;p.g=o.g||0;p.drag=o.drag||0;p.sp=o.sp||0;p.floor=o.floor;p.b=y-.12;p.r=Math.random();p.w=(p.r-.5)*(p.sp>2.5?46:1.6)}
  // Glühende Späne: wenige große, viele kleine; sie prallen vom Asphalt ab und bleiben dann zurück
  funken(x,y,z,vx,vy,vz,n){for(let i=0;i<n;i++){const e=Math.random(),k=1.6+6*e*e,a=rand(6.283),b=rand(-.25,1);this.add(x,y,z,vx*rand(.82,1.04)+Math.cos(a)*k,vy+b*k*.8,vz*rand(.82,1.04)+Math.sin(a)*k,rand(.022,.06),rand(.22,.5)+(e>.8?.45:0),FUNKE[i%3],1,GLUT(y-.6))}}
  // Zusammenstoß: Lichtblitz, Funken, Splitter und Staub; k 0..1 ist die Wucht
  aufprall(x,y,z,vx,vy,vz,n,k=.5){this.funken(x,y,z,vx,vy,vz,n);this.add(x,y,z,vx,0,vz,1.6+1.6*k,.10,[5,3.1,1.5],1,{sp:2});
    for(let i=0,m=4+k*12|0;i<m;i++)this.add(x,y,z,vx*rand(.75,1.02)+rand(-3.5,3.5),rand(1,5),vz*rand(.75,1.02)+rand(-3.5,3.5),rand(.04,.12),rand(.7,1.4),SPLITTER[i%4],1,{g:9.8,sp:3,floor:y-.56});
    for(let i=0,m=1+k*3|0;i<m;i++)this.add(x,y-.2,z,vx*.8+rand(-2,2),rand(.4,1.6),vz*.8+rand(-2,2),.6,rand(.7,1.1),[.52,.50,.47],.30,{grow:2.8,drag:1.8,sp:.3})}
  // cv: Tempo der Kamera, für die Leuchtspuren
  step(dt,cv){if(cv)this.cam.value.copy(cv);const L=this.l,A=this.a.array,C=this.c.array,V=this.v.array,D=this.d.array;let k=0;for(let i=0;i<this.n;i++){const p=L[i];p.t+=dt;if(p.t>=p.life)continue;const d=p.drag?Math.exp(-p.drag*dt):1,s=p.sp;p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      if(p.floor!==undefined&&p.y<p.floor){p.y=p.floor;p.vy*=-.38;const e=s>2.5?.62:.80;p.vx*=e;p.vz*=e;p.w*=.6}
      const u=p.t/p.life,f=1-u,j=k*4;let g=p.size;if(s<.5){g+=p.grow*p.life*(1-Math.exp(-2.2*u))*.98;const w=p.r*40+p.t*5;p.x+=Math.sin(w)*.35*dt;p.z+=Math.cos(w*1.3)*.35*dt}
      const c=p.col;if(s>.5&&s<1.5){const h=f*f;C[j]=c[0]*f;C[j+1]=c[1]*h;C[j+2]=c[2]*h*f;C[j+3]=1}else{const h=s>1.5&&s<2.5?f*f:1;C[j]=c[0]*h;C[j+1]=c[1]*h;C[j+2]=c[2]*h;C[j+3]=s>2.5?Math.min(1,f*5):p.al*Math.min(1,p.t*11)*f*(.45+.55*f)}
      A[j]=p.x;A[j+1]=p.y;A[j+2]=p.z;A[j+3]=g;V[j]=p.vx;V[j+1]=s<.5?p.b:p.vy;V[j+2]=p.vz;V[j+3]=s;D[j]=u;D[j+1]=p.r;D[j+2]=p.r*6.283+p.w*p.t;
      if(k!==i){L[i]=L[k];L[k]=p}k++}
    this.n=k;this.g.instanceCount=k;this.m.visible=k>0;if(k)for(const x of[this.a,this.c,this.v,this.d]){x.clearUpdateRanges();x.addUpdateRange(0,k*4);x.needsUpdate=true}}
}
const FUNKE=[[15,9.5,4.2],[12,6,1.8],[9,3.6,.8]],SPLITTER=[[.05,.05,.055],[.42,.46,.47],[.10,.10,.11],[.26,.05,.04]],GLUT=f=>({g:9.8,drag:.7,sp:1,floor:f});
export class Regen{constructor(scene,n=1300){const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.attributes.position=q.attributes.position;const a=new Float32Array(n*3);for(let i=0;i<n*3;i++)a[i]=Math.random();g.setAttribute('aB',new THREE.InstancedBufferAttribute(a,3));this.u={uT:{value:0},uV:{value:new THREE.Vector3()},uK:{value:0},uCol:{value:new THREE.Color(.5,.55,.6)},uO:{value:new THREE.Vector3()}};this.off=new THREE.Vector3();
    this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:false,vertexShader:`attribute vec3 aB;uniform vec3 uV,uO;varying float vA;varying vec2 vU;void main(){vec3 bx=vec3(26.,13.,34.);vec3 p=mod(aB*bx-uO,bx)-bx*.5;vec4 v=vec4(mat3(viewMatrix)*p,1.);vec3 d=mat3(viewMatrix)*uV;float l=length(d);vec3 a=d/l;vec3 n=normalize(cross(a,normalize(v.xyz)));vU=position.xy;v.xyz+=a*position.x*min(l*.018,1.1)+n*position.y*.013;vA=smoothstep(17.,6.,length(p))*smoothstep(1.,2.5,-v.z);gl_Position=projectionMatrix*v;}`,
      fragmentShader:`uniform vec3 uCol;uniform float uK;varying float vA;varying vec2 vU;void main(){gl_FragColor=vec4(uCol,max(vA,0.)*uK*.42*max(1.-abs(vU.y)*2.,0.));}`}));this.m.frustumCulled=false;this.m.layers.set(2);this.m.renderOrder=30;scene.add(this.m)}
  // Regen fällt relativ zur bewegten Kamera
  step(dt,k,cv){this.m.visible=k>.02;if(!this.m.visible)return;const v=this.u.uV.value.set(1.5-cv.x,-11-cv.y,1-cv.z);this.off.addScaledVector(v,-dt);this.off.x%=26*1000;this.off.y%=13000;this.off.z%=34000;this.u.uO.value.copy(this.off);this.u.uK.value=k;this.u.uCol.value.copy(U.uHor.value).multiplyScalar(.85).addScalar(.03)}}
