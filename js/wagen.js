// Lädt die echten Fahrzeugmodelle und baut daraus Karosserie, Glas, Leuchten und Räder
import * as THREE from 'three';
import {withFog,GLANZ} from './stoffe.js';
import {canvas} from './util.js';

const ab=s=>{const b=atob(s),n=b.length,a=new Uint8Array(n);for(let i=0;i<n;i++)a[i]=b.charCodeAt(i);return a.buffer};
const fl=(u8,f)=>{const o=new Float32Array(u8.length);for(let i=0;i<o.length;i++)o[i]=f(u8[i]);return o};
export function geometrie(p,S=3){const g=new THREE.BufferGeometry();const q=new Int16Array(ab(p.pos)),n=new Int8Array(ab(p.nor));
  g.setAttribute('position',new THREE.BufferAttribute(fl(q,v=>v/32767*S),3));g.setAttribute('normal',new THREE.BufferAttribute(n,3,true));
  if(p.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(ab(p.uv)),2));if(p.col)g.setAttribute('color',new THREE.BufferAttribute(fl(new Uint8Array(ab(p.col)),v=>(v/255)**2),3));
  if(p.rm)g.setAttribute('aRM',new THREE.BufferAttribute(new Uint8Array(ab(p.rm)),2,true));if(p.li)g.setAttribute('aLi',new THREE.BufferAttribute(fl(new Uint8Array(ab(p.li)),v=>v/50),1));
  g.setIndex(new THREE.BufferAttribute(p.u===16?new Uint16Array(ab(p.idx)):new Uint32Array(ab(p.idx)),1));return g}

const KOPF=`varying vec3 vLoc,vWN,vWP;`,SPIEGEL=`uniform samplerCube uDyn;uniform float uDynOn;`;
const ort=(s,inst)=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+KOPF).replace('#include <begin_vertex>','#include <begin_vertex>\nvLoc=position;')
  .replace('#include <fog_vertex>',`#include <fog_vertex>\n{mat4 mm=modelMatrix;${inst?'mm=modelMatrix*instanceMatrix;':''}vWN=normalize(mat3(mm)*objectNormal);vWP=(mm*vec4(position,1.)).xyz-cameraPosition;}`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+KOPF+SPIEGEL)};
// echte Umgebung (Verkehr, Leitplanken, Brücken) spiegelt sich live
const glanz=k=>`{if(uDynOn>.5){vec3 I=normalize(vWP),N=normalize(vWN);if(dot(I,N)>0.)N=-N;vec3 R=reflect(I,N);float f=.045+.955*pow(1.-max(dot(-I,N),0.),5.);vec3 d=min(textureCube(uDyn,R).rgb,vec3(7.));outgoingLight+=d*f*(${k});}}\n#include <opaque_fragment>`;

export function lackMaterial(u){const m=new THREE.MeshPhysicalMaterial({clearcoat:1,clearcoatRoughness:.025,metalness:.6,roughness:.34,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);ort(s);s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform vec3 uPaint;uniform vec2 uFin;`)
    .replace('#include <map_fragment>',`diffuseColor.rgb=uPaint;
      #ifdef USE_MAP
      {vec3 t=texture2D(map,vMapUv).rgb;float l=dot(t,vec3(.4,.4,.2));diffuseColor.rgb=uPaint*clamp(l*3.2,.12,1.08);}
      #endif
      diffuseColor.rgb*=smoothstep(.10,.42,vLoc.y)*.55+.45;`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=uFin.y;').replace('#include <metalnessmap_fragment>','float metalnessFactor=uFin.x;')
    .replace('#include <opaque_fragment>',glanz('smoothstep(.12,.4,vLoc.y)')).replace('#include <dithering_fragment>',GLANZ('.8'))};
  m.customProgramCacheKey=()=>'held-lack'+!!m.map;return withFog(m)}
export function teileMaterial(u,rad){const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);ort(s);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aRM;attribute float aLi;varying vec3 vRL;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRL=vec3(aRM,aLi);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRL;uniform vec4 uState;').replace('#include <roughnessmap_fragment>','float roughnessFactor=vRL.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vRL.y;')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(1.,.02,.012)*vRL.z*uState.y*6.;')
     .replace('#include <opaque_fragment>',rad?'#include <opaque_fragment>':glanz('(1.-smoothstep(.05,.4,vRL.x))*.8'))};
  m.customProgramCacheKey=()=>'held-teile'+!!rad;return withFog(m)}
function texMaterial(u,t,p){const m=new THREE.MeshStandardMaterial({map:t,roughness:p.trm[0],metalness:p.trm[1],side:THREE.DoubleSide,transparent:!!p.al&&p.art!=='tex',alphaTest:p.al&&p.art==='tex'?.35:0});if(p.tint)m.color.setRGB(p.tint[0],p.tint[1],p.tint[2]);
  if(p.art==='licht'){m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);ort(s);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 uState;')
     .replace('#include <emissivemap_fragment>','{vec3 c=diffuseColor.rgb;float r=smoothstep(.08,.4,c.r-max(c.g,c.b)*1.2)*step(0.,vLoc.z);totalEmissiveRadiance+=vec3(1.,.02,.012)*r*uState.y*9.;float w=smoothstep(.35,.9,min(c.r,min(c.g,c.b)))*step(vLoc.z,0.);totalEmissiveRadiance+=vec3(1.,.96,.88)*w*uState.x*2.5;}').replace('#include <opaque_fragment>',glanz('.8'))};m.customProgramCacheKey=()=>'held-licht'}
  return withFog(m)}
export function glasMaterial(u,a){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.03,metalness:0,transparent:true,opacity:a,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:1.15});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);ort(s);s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`{vec3 I=normalize(vWP),N=normalize(vWN);float f=.05+.95*pow(1.-abs(dot(I,N)),5.);diffuseColor.a=clamp(opacity+f+min(1.,dot(totalSpecular,vec3(.33))*.8),0.,1.);}\n`+glanz('1.'))};
  m.customProgramCacheKey=()=>'held-glas';return withFog(m)}

/* Kennzeichen */
export function kennzeichen(txt,w=.52){const[c,x]=canvas(520,112);x.fillStyle='#0b0b0c';x.beginPath();x.roundRect(0,0,520,112,12);x.fill();x.fillStyle='#f4f4ef';x.beginPath();x.roundRect(5,5,510,102,9);x.fill();x.fillStyle='#0b3a9e';x.beginPath();x.roundRect(5,5,44,102,[9,0,0,9]);x.fill();
  x.fillStyle='#ffd21a';for(let i=0;i<12;i++){const a=i/12*6.283;x.beginPath();x.arc(27+Math.cos(a)*12,32+Math.sin(a)*12,2.2,0,7);x.fill()}x.fillStyle='#fff';x.font='700 30px "Barlow Semi Condensed",Arial';x.textAlign='center';x.fillText('D',27,92);
  x.fillStyle='#111';x.font='700 88px "Barlow Semi Condensed","Arial Narrow",Arial';const[a,...b]=txt.split(' ');x.textAlign='left';const W=x.measureText(a).width;const rest=b.join(' ');const s=(520-49-24-W-46)/Math.max(1,x.measureText(rest).width);x.save();x.translate(62,88);x.scale(Math.min(1,s+.02),1);x.fillText(a,0,0);x.restore();
  x.fillStyle='#c9cdd2';x.beginPath();x.arc(62+W+20,38,13,0,7);x.fill();x.fillStyle='#e07b1a';x.beginPath();x.arc(62+W+20,74,13,0,7);x.fill();x.fillStyle='#111';x.save();x.translate(62+W+42,88);x.scale(Math.min(1,s),1);x.fillText(rest,0,0);x.restore();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}

const lager={};
export const holen=k=>lager[k]??=fetch(new URL('../autos/'+k+'.json',import.meta.url)).then(r=>{if(!r.ok)throw new Error(k);return r.json()}).catch(e=>{delete lager[k];throw e});
const bild=u=>new Promise((ja,nein)=>{const i=new Image();i.onload=()=>{const t=new THREE.Texture(i);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;ja(t)};i.onerror=nein;i.src=u});
// info: {plate:{h:[y,z,neigung],v:[y,z,neigung]}, text}
export async function held(k,info={},dyn=null){const d=await holen(k);const tex=await Promise.all(d.tex.map(bild));
  const u={uPaint:{value:new THREE.Color('#b01218')},uFin:{value:new THREE.Vector2(.6,.34)},uState:{value:new THREE.Vector4(1,1,0,0)},uDyn:{value:dyn},uDynOn:{value:dyn?1:0}};
  const g=new THREE.Group(),kasten=new THREE.Group();g.add(kasten);const mT=teileMaterial(u),mR=teileMaterial(u,true);
  const raeder=d.rad.map((r,i)=>{const w=new THREE.Group(),spin=new THREE.Group();w.add(spin);w.position.set(...r.m);w.userData={vorn:r.m[2]<0,r:r.r,li:false};g.add(w);return w});
  for(const p of d.teile){const geo=geometrie(p);let m;if(p.art==='lack'){m=lackMaterial(u);if(p.t!==undefined)m.map=tex[p.t]}else if(p.art==='teile')m=p.r>=0?mR:mT;else if(p.art==='glas'||p.art==='klar')m=glasMaterial(u,p.a);else m=texMaterial(u,tex[p.t],p);
    const x=new THREE.Mesh(geo,m);const durch=p.art==='glas'||p.art==='klar';x.castShadow=!durch||p.art==='glas';x.receiveShadow=!durch;if(p.art==='glas')x.renderOrder=3;if(p.art==='klar')x.renderOrder=2;(p.r>=0?raeder[p.r].children[0]:kasten).add(x)}
  if(info.plate)for(const s of['h','v'])if(info.plate[s]){const[y,z,n=0,w=.52]=info.plate[s];const t=kennzeichen(info.text||'B LS 130');const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*.2154),withFog(new THREE.MeshStandardMaterial({map:t,roughness:.45})));m.position.set(0,y,z);m.rotation.set(s==='h'?-n:n,s==='h'?0:Math.PI,0,'YXZ');kasten.add(m)}
  return{k,g,kasten,raeder,u,L:d.L,rad:d.rad,frei(){g.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.()});tex.forEach(t=>t.dispose())}}}
