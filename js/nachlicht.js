// Bildschirmraum-Licht: Umgebungsverdeckung, indirektes Licht (GI) und Spiegelungen auf Lack, Glas und Leitplanken (SSR)
import * as THREE from 'three';
const HF=THREE.HalfFloatType,VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const KOPF=`varying vec2 v;uniform sampler2D t,d;uniform mat4 P,Pi;uniform vec2 px;
 float tief(vec2 u){return textureLod(d,u,0.).x;}
 vec3 ort(vec2 u,float z){vec4 q=Pi*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}
 vec2 mitte(vec2 u){return(floor(u/px)+.5)*px;} // genau die Texelmitte, sonst streift die Fahrbahn
 vec3 ort(vec2 u){u=mitte(u);return ort(u,tief(u));}
 vec3 normale(vec2 u,vec3 p){vec3 r=ort(u+vec2(px.x,0.)),l=ort(u-vec2(px.x,0.)),o=ort(u+vec2(0.,px.y)),w=ort(u-vec2(0.,px.y));vec3 x=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,y=abs(o.z-p.z)<abs(w.z-p.z)?o-p:p-w;return normalize(cross(x,y));}
 float ign(vec2 c){return fract(52.9829189*fract(dot(c,vec2(.06711056,.00583715))));}
`;
const fsq=(fs,u,defines)=>new THREE.ShaderMaterial({uniforms:u,...(defines&&{defines}),vertexShader:VS,fragmentShader:fs,depthTest:false,depthWrite:false});
export class Nachlicht{
  constructor(q){this.q=q;const g={t:{value:null},d:{value:null},P:{value:new THREE.Matrix4()},Pi:{value:new THREE.Matrix4()},px:{value:new THREE.Vector2()}};this.g=g;
    this.gi=fsq(KOPF+`void main(){vec2 v0=mitte(v);float z=tief(v0);if(z>=1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}vec3 p=ort(v0,z);float weit=1.-smoothstep(45.,95.,-p.z);if(weit<=0.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
      vec3 n=normale(v0,p);p+=n*(.012-p.z*.0012);float a0=ign(gl_FragCoord.xy)*6.2832,j=ign(gl_FragCoord.yx+7.);float R=1.9;vec2 ra=min(vec2(P[0][0],P[1][1])*R/-p.z*.5,vec2(.16,.24));float oc=0.;vec3 gi=vec3(0.);
      for(int i=0;i<N;i++){float f=(float(i)+j)/float(N),a=a0+float(i)*2.39996;vec2 u=v+vec2(cos(a),sin(a))*ra*f;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;u=mitte(u);float zz=tief(u);if(zz>=1.)continue;vec3 w=ort(u,zz)-p;float l2=dot(w,w),l=sqrt(l2);float c=max(dot(n,w/max(l,1e-3))-.10,0.);float ab=max(1.-l2/(R*R*1.7),0.);oc+=c*ab;
        gi+=min(textureLod(t,u,0.).rgb,vec3(2.2))*c*max(1.-l2/(R*R*4.),0.);}
      gl_FragColor=vec4(gi*weit*2.6/float(N),mix(1.,clamp(1.-oc*2.3/float(N),0.,1.),weit));}`,g,{N:q.gi});
    this.wz=fsq(KOPF+`uniform sampler2D s;uniform vec2 ri;void main(){float z=tief(v);vec4 m=texture2D(s,v);if(z>=1.){gl_FragColor=m;return;}float a=ort(v,z).z;vec4 c=m;float w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 u=v+ri*float(i);float b=ort(u).z;float k=exp(-abs(b-a)*(9./max(1.,-a*.18)))*exp(-float(i*i)*.12);c+=texture2D(s,u)*k;w+=k;}gl_FragColor=c/w;}`,{...g,s:{value:null},ri:{value:new THREE.Vector2()}});
    this.mix=fsq(KOPF+`uniform sampler2D s;void main(){vec4 c=texture2D(t,v);float z=tief(v);if(z<1.){vec4 g=texture2D(s,v);float l=dot(c.rgb,vec3(.3,.59,.11));
       // helle, direkt besonnte Flächen kaum abdunkeln, dafür indirektes Licht in der Oberflächenfarbe addieren
       float ao=mix(g.a,1.,smoothstep(.25,1.6,l)*.55);vec3 alb=c.rgb/(max(c.r,max(c.g,c.b))+.12);c.rgb=c.rgb*ao+min(g.rgb*alb*.34,c.rgb*.5+.01);
       float k=-c.a;if(k>.02){vec3 p=ort(v,z),n=normale(v,p),I=normalize(p),r=reflect(I,n);float F=.06+.94*pow(1.-max(dot(-I,n),0.),4.);
        if(r.z<.55){float j=ign(gl_FragCoord.xy),st=.10+-p.z*.012;vec3 q=p+n*(.02-p.z*.0015);vec3 alt=q;bool hit=false;vec2 u=v;
         for(int i=0;i<M;i++){alt=q;q+=r*st*(i==0?.4+.6*j:1.);st*=1.22;vec4 h=P*vec4(q,1.);u=h.xy/h.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||q.z>-.2)break;float b=ort(u).z;float e=b-q.z;if(e>0.&&e<st*1.6+.15){hit=true;break;}}
         if(hit){vec3 lo=alt,hi=q;for(int i=0;i<4;i++){vec3 m=(lo+hi)*.5;vec4 h=P*vec4(m,1.);vec2 w=h.xy/h.w*.5+.5;if(ort(w).z>m.z){hi=m;u=w;}else lo=m;}
          vec2 e=smoothstep(vec2(0.),vec2(.08),u)*smoothstep(vec2(0.),vec2(.08),1.-u);float w=e.x*e.y*F*k*(1.-smoothstep(.25,.55,r.z));vec3 s2=min(textureLod(t,u,0.).rgb,vec3(6.));c.rgb=mix(c.rgb,c.rgb*.45+s2,clamp(w,0.,.85));}}}}
      gl_FragColor=vec4(c.rgb,1.);}`,{...g,s:{value:null}},{M:q.ssr})}
  size(W,H){this.aus?.forEach(t=>t.dispose());const mk=(a,b)=>new THREE.WebGLRenderTarget(a,b,{type:HF,depthBuffer:false});const a=W>>1,b=H>>1;this.aus=[mk(a,b),mk(a,b),mk(W,H)];this.g.px.value.set(1/W,1/H);this.a=a;this.b=b}
  zeichne(B,rt,cam){const g=this.g,[x,y,z]=this.aus;g.t.value=rt.texture;g.d.value=rt.depthTexture;g.P.value.copy(cam.projectionMatrix);g.Pi.value.copy(cam.projectionMatrixInverse);
    B.pass(this.gi,x);const w=this.wz.uniforms;w.s.value=x.texture;w.ri.value.set(1/this.a,0);B.pass(this.wz,y);w.s.value=y.texture;w.ri.value.set(0,1/this.b);B.pass(this.wz,x);this.mix.uniforms.s.value=x.texture;B.pass(this.mix,z);return z}
}
