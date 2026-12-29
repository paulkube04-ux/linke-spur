// Nitro in Stufen: antippen, nachlegen, perfekt treffen. Dazu Flammen am Auspuff
import * as THREE from 'three';
import {U} from './stoffe.js';
import {clamp,damp} from './util.js';
// Je Stufe: Verbrauch je Sekunde, Schub, Spitze, Stoß beim Zünden, Vorsprung je Sekunde, Farbe
export const NI=[null,
 {n:'Nitro',weg:.17,schub:1,top:1.15,stoss:1.5,vor:10,bild:.8,f:[1,.72,.14],css:'#ffc21a'},
 {n:'Doppel-Nitro',weg:.26,schub:1.5,top:1.21,stoss:3,vor:15,bild:1.15,f:[1,.34,.07],css:'#ff7a1c'},
 {n:'Dreifach-Nitro!',weg:.42,schub:2.1,top:1.28,stoss:4.5,vor:24,bild:1.6,f:[.18,.55,1],css:'#39a5ff'},
 {n:'Perfektes Nitro!',weg:.25,schub:2.1,top:1.28,stoss:4.5,vor:22,bild:1.6,f:[.62,.22,1],css:'#b45cff'}];
export const MIN=.2;
// Zustand am Spieler: p.ni={l,z0,z1}; Rückgabe: Art der Zündung oder null
export function tippen(p){const b=p.ni;if(!b){if(p.nitro<MIN)return 0;p.ni={l:1,voll:p.nitro>.97,z0:p.nitro*.52,z1:p.nitro*.34};return 1}
  if(b.l===1){b.l=p.nitro<=b.z0&&p.nitro>=b.z1?4:2;return b.l}
  if(b.l===2){b.l=3;return 3}return -1}
export class Flamme{
  constructor(scene){this.g=new THREE.Group();this.u={uTime:U.uTime,f:{value:new THREE.Color()},k:{value:0},d:{value:0}};
    const geo=new THREE.CylinderGeometry(1,.62,1,20,16,true);geo.rotateX(Math.PI/2);geo.translate(0,0,.5);
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:this.u,
      vertexShader:`uniform float uTime,k;varying float z;varying vec3 n,w;void main(){z=position.z;float fl=1.+.16*sin(uTime*61.+z*9.)*z+.10*sin(uTime*97.+z*21.);float r=mix(.62,1.05,smoothstep(0.,.18,z))*(1.-smoothstep(.2,1.,z)*.93)*fl;vec3 p=vec3(normalize(position.xy)*r,z*(1.+.12*sin(uTime*47.)));vec4 q=modelViewMatrix*vec4(p,1.);n=normalMatrix*vec3(normalize(position.xy),.25);w=-q.xyz;gl_Position=projectionMatrix*q;}`,
      fragmentShader:`uniform vec3 f;uniform float k,d,uTime;varying float z;varying vec3 n,w;void main(){float e=abs(dot(normalize(n),normalize(w)));float kern=pow(e,2.2)*exp(-z*3.2);float mach=d*pow(.5+.5*cos(z*34.-uTime*3.),5.)*exp(-z*2.)*pow(e,3.);vec3 c=f*(pow(e,1.4)*(1.-smoothstep(.15,1.,z))*3.4)+mix(f,vec3(1.),.75)*(kern*7.+mach*6.);gl_FragColor=vec4(c*k,1.);}`});
    this.r=[-1,1].map(()=>{const m=new THREE.Mesh(geo,mat);this.g.add(m);return m});
    const bm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:this.u,vertexShader:'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 f;uniform float k;varying vec2 v;void main(){float r=length(v*vec2(1.,.62));gl_FragColor=vec4(f*k*.55*pow(max(1.-r,0.),2.),1.);}'});
    const bg=new THREE.PlaneGeometry(2,3.2);bg.rotateX(-Math.PI/2);this.b=new THREE.Mesh(bg,bm);this.g.add(this.b);this.g.traverse(o=>{o.frustumCulled=false;o.layers.set(2);o.renderOrder=22});this.g.visible=false;scene.add(this.g);this.a=0}
  zeig(A,l,dt){const N=NI[l||1];this.a=damp(this.a,l?N.bild:0,l?16:11,dt);const a=this.a;this.g.visible=a>.02&&A.g.visible;if(!this.g.visible)return;if(l){this.u.f.value.setRGB(...N.f);this.u.d.value=l>2?1:0}this.u.k.value=Math.min(1.25,a);
    this.g.position.copy(A.g.position);this.g.quaternion.copy(A.g.quaternion);const z=A.L/2-.10;this.r.forEach((m,i)=>{m.position.set((i?1:-1)*.52,.30,z);m.scale.set(.085+.045*a,.085+.045*a,.5+1.25*a)});this.b.position.set(0,.05,z+1.3);this.b.scale.set(1.5,1,1.1)}
}
