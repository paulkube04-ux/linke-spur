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
  constructor(scene){this.g=new THREE.Group();this.u={uTime:U.uTime,uNoise:U.uNoise,uNight:U.uNight,f:{value:new THREE.Color()},k:{value:0},d:{value:0}};
    const geo=new THREE.CylinderGeometry(1,.62,1,20,16,true);geo.rotateX(Math.PI/2);geo.translate(0,0,.5);
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:this.u,
      vertexShader:`uniform float uTime,k;uniform sampler2D uNoise;varying float z;varying vec2 q;varying vec3 n,w;void main(){z=position.z;q=uv;vec2 e=normalize(position.xy);float t=uTime,a=textureLod(uNoise,vec2(uv.x,z*.22-t*2.3),1.).a-.5,b=textureLod(uNoise,vec2(t*1.9,position.x>0.?.3:.7),0.).a;
        float r=mix(.66,1.06,smoothstep(0.,.16,z))*(1.-smoothstep(.22,1.,z)*.80)*(1.+a*1.5*smoothstep(.05,.6,z));vec3 p=vec3(e*r,z*(.86+.34*b));p.xy+=vec2(textureLod(uNoise,vec2(z*.10-t*1.3,.11),1.).a-.5,textureLod(uNoise,vec2(z*.10-t*1.3,.61),1.).a-.5)*1.5*z*z;vec4 m=modelViewMatrix*vec4(p,1.);n=normalMatrix*vec3(e,.25);w=-m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader:`uniform vec3 f;uniform float k,d,uTime;uniform sampler2D uNoise;varying float z;varying vec2 q;varying vec3 n,w;void main(){float e=abs(dot(normalize(n),normalize(w)));
        // Flammenzungen: schnelles Rauschen frisst die Flamme nach hinten auf
        vec4 a=texture2D(uNoise,vec2(q.x+z*.08,z*.20-uTime*2.6));float u=a.a*.6+a.g*.4,zu=smoothstep(z*1.05-.28,z*1.05+.12,u+(1.-z)*.30);
        float kern=pow(e,2.6)*exp(-z*4.2),mach=d*pow(.5+.5*cos(z*34.-uTime*3.),5.)*exp(-z*2.2)*pow(e,3.);
        vec3 rand_=mix(f,f*f*vec3(1.,.7,.8),smoothstep(.15,.9,z)),c=rand_*pow(e,1.5)*zu*(1.-smoothstep(.55,1.,z))*3.6*(.55+.9*u);
        c+=vec3(.16,.34,1.)*exp(-z*13.)*(1.-e*.5)*1.6;c+=mix(f,vec3(1.),.75)*(kern*7.+mach*6.);gl_FragColor=vec4(c*k,1.);}`});
    this.r=[-1,1].map(()=>{const m=new THREE.Mesh(geo,mat);this.g.add(m);return m});
    const bm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:this.u,vertexShader:'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 f;uniform float k,uTime,uNight;varying vec2 v;void main(){float r=length(v*vec2(1.,.62));gl_FragColor=vec4(f*k*(1.-.62*uNight)*(.50+.10*sin(uTime*53.)+.07*sin(uTime*91.+1.))*pow(max(1.-r,0.),2.),1.);}'});
    const bg=new THREE.PlaneGeometry(2,3.2);bg.rotateX(-Math.PI/2);this.b=new THREE.Mesh(bg,bm);this.g.add(this.b);this.g.traverse(o=>{o.frustumCulled=false;o.layers.set(2);o.renderOrder=22});this.g.visible=false;scene.add(this.g);this.a=0}
  zeig(A,l,dt){const N=NI[l||1];this.a=damp(this.a,l?N.bild:0,l?16:11,dt);const a=this.a;this.g.visible=a>.02&&A.g.visible;if(!this.g.visible)return;if(l){this.u.f.value.setRGB(...N.f);this.u.d.value=l>2?1:0}this.u.k.value=Math.min(1.25,a);
    this.g.position.copy(A.g.position);this.g.quaternion.copy(A.g.quaternion);const z=A.L/2-.10;this.r.forEach((m,i)=>{m.position.set((i?1:-1)*.52,.30,z);m.scale.set(.085+.045*a,.085+.045*a,.5+1.25*a)});this.b.position.set(0,.05,z+1.3);this.b.scale.set(1.5,1,1.1)}
}
