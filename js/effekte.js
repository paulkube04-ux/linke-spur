// Gischt, Rauch, Funken, Regen
import * as THREE from 'three';
import {U} from './stoffe.js';
import {rand} from './util.js';
export class Partikel{
  constructor(scene,max=420){this.max=max;this.l=[];const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.attributes.position=q.attributes.position;
    this.a=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);this.c=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);this.v=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);for(const x of[this.a,this.c,this.v])x.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aA',this.a);g.setAttribute('aC',this.c);g.setAttribute('aV',this.v);this.g=g;
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uNoise:U.uNoise,uTime:U.uTime,uHor:U.uHor,uZen:U.uZen,uSunCol:U.uSunCol,uSun:U.uSun},
      vertexShader:`attribute vec4 aA,aC,aV;varying vec4 vC;varying vec2 vU;varying float vS;varying float vR,vB;void main(){vC=aC;vB=1.;vU=position.xy;vS=aV.w;vR=aA.x*.13+aA.z*.17;vec4 p=viewMatrix*vec4(aA.xyz,1.);
        if(aV.w>.5){vec3 v=mat3(viewMatrix)*aV.xyz;vec2 d=v.xy;float l=length(d);d=l>.001?d/l:vec2(1.,0.);vec2 n=vec2(-d.y,d.x);p.xy+=d*position.x*(aA.w+l*.022)+n*position.y*aA.w*.55;}
        else{p.xy+=position.xy*aA.w;float hy=aA.y+dot(vec3(viewMatrix[1].xy,0.),vec3(position.xy*aA.w,0.));vB=(hy-aV.y)/(.22+aA.w*.22);}gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying vec4 vC;varying vec2 vU;varying float vS,vR,vB;uniform sampler2D uNoise;uniform vec3 uHor,uZen,uSunCol,uSun;void main(){float r=length(vU)*2.;if(vS>.5){float a=max(0.,1.-r);gl_FragColor=vec4(vC.rgb*a*a,0.);return;}
        float n=texture2D(uNoise,vU*.22+vR).b;float a=(1.-smoothstep(.15,1.,r+(n-.5)*.9))*(1.-smoothstep(.55,1.,r))*smoothstep(0.,1.,vB)*vC.a;vec3 c=vC.rgb;if(vS>.2){ // Rauch wird wie eine Kugel von Himmel und Sonne beleuchtet
          vec3 N=normalize(vec3(vU*2.+(n-.5)*.8,.75)),S=mat3(viewMatrix)*uSun;float d=dot(N,S)*.5+.5;c*=uHor*.55+uZen*(.35+.3*N.y)+uSunCol*.30*d*d;}gl_FragColor=vec4(c*a,a);}`});
    this.m=new THREE.Mesh(g,m);this.m.frustumCulled=false;this.m.layers.set(2);this.m.renderOrder=20;scene.add(this.m)}
  add(x,y,z,vx,vy,vz,size,life,col,al,o={}){if(this.l.length>=this.max)this.l.shift();this.l.push({x,y,z,vx,vy,vz,size,life,t:0,col,al,grow:o.grow||0,g:o.g||0,drag:o.drag||0,sp:o.sp||0,floor:o.floor,b:y-.12})}
  funken(x,y,z,vx,vy,vz,n){for(let i=0;i<n;i++)this.add(x,y,z,vx+rand(-5,5),vy+rand(0,5),vz+rand(-5,5),rand(.04,.09),rand(.25,.7),[9,4.2,1.1],1,{g:14,sp:1,floor:y-.6})}
  step(dt){let k=0;for(const p of this.l){p.t+=dt;if(p.t>=p.life)continue;const d=Math.exp(-p.drag*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.floor!==undefined&&p.y<p.floor){p.y=p.floor;p.vy*=-.4}
      const f=1-p.t/p.life;this.a.setXYZW(k,p.x,p.y,p.z,p.size+p.grow*p.t);const a=p.al*(p.sp>.5?f:Math.min(1,p.t*9)*f);this.c.setXYZW(k,p.col[0]*(p.sp>.5?f:1),p.col[1]*(p.sp>.5?f*f:1),p.col[2]*(p.sp>.5?f*f:1),a);this.v.setXYZW(k,p.vx,p.sp>.5?p.vy:p.b,p.vz,p.sp);this.l[k++]=p}
    this.l.length=k;this.g.instanceCount=k;this.m.visible=k>0;this.a.needsUpdate=this.c.needsUpdate=this.v.needsUpdate=true}
}
export class Regen{constructor(scene,n=1300){const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.attributes.position=q.attributes.position;const a=new Float32Array(n*3);for(let i=0;i<n*3;i++)a[i]=Math.random();g.setAttribute('aB',new THREE.InstancedBufferAttribute(a,3));this.u={uT:{value:0},uV:{value:new THREE.Vector3()},uK:{value:0},uCol:{value:new THREE.Color(.5,.55,.6)},uO:{value:new THREE.Vector3()}};this.off=new THREE.Vector3();
    this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:false,vertexShader:`attribute vec3 aB;uniform vec3 uV,uO;varying float vA;varying vec2 vU;void main(){vec3 bx=vec3(26.,13.,34.);vec3 p=mod(aB*bx-uO,bx)-bx*.5;vec4 v=vec4(mat3(viewMatrix)*p,1.);vec3 d=mat3(viewMatrix)*uV;float l=length(d);vec3 a=d/l;vec3 n=normalize(cross(a,normalize(v.xyz)));vU=position.xy;v.xyz+=a*position.x*min(l*.018,1.1)+n*position.y*.013;vA=smoothstep(17.,6.,length(p))*smoothstep(1.,2.5,-v.z);gl_Position=projectionMatrix*v;}`,
      fragmentShader:`uniform vec3 uCol;uniform float uK;varying float vA;varying vec2 vU;void main(){gl_FragColor=vec4(uCol,max(vA,0.)*uK*.42*max(1.-abs(vU.y)*2.,0.));}`}));this.m.frustumCulled=false;this.m.layers.set(2);this.m.renderOrder=30;scene.add(this.m)}
  // Regen fällt relativ zur bewegten Kamera
  step(dt,k,cv){this.m.visible=k>.02;if(!this.m.visible)return;const v=this.u.uV.value.set(1.5-cv.x,-11-cv.y,1-cv.z);this.off.addScaledVector(v,-dt);this.off.x%=26*1000;this.off.y%=13000;this.off.z%=34000;this.u.uO.value.copy(this.off);this.u.uK.value=k;this.u.uCol.value.copy(U.uHor.value).multiplyScalar(.85).addScalar(.03)}}
