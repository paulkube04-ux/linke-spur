// Bildaufbau: Straßenspiegelung, Autospiegelung, Rückspiegel, Leuchten, Endbild
import * as THREE from 'three';
import {U,SKY,skyMaterial} from './stoffe.js';
import {Wolken} from './wolken.js';
import {Nachlicht} from './nachlicht.js';
import {clamp} from './util.js';
import {kompakt,HIMMEL_LEICHT,FIN_LEICHT} from './leicht.js';

const HF=THREE.HalfFloatType,VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fsq=(fs,u)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:fs,depthTest:false,depthWrite:false});
export const STUFEN={ // Grafikstufen
 leicht:{dpr:1,msaa:0,refl:.1,reflEvery:1,cube:0,mirror:1,mirEvery:1,shadow:256,far:560,trees:.34,halme:0,wolken:384,wolkTeile:128,gi:0,ssr:0,bloom:3,verkehr:16},
 niedrig:{dpr:1,msaa:0,refl:.35,reflEvery:2,cube:0,mirror:.65,mirEvery:2,shadow:1024,far:750,trees:.55,halme:110,wolken:512,wolkTeile:64,gi:0,ssr:0,bloom:4,verkehr:22},
 mittel:{dpr:1.25,msaa:2,refl:.5,reflEvery:1,cube:96,mirror:1,mirEvery:2,shadow:2048,far:950,trees:.85,halme:300,wolken:768,wolkTeile:56,gi:9,ssr:16,bloom:5,verkehr:28},
 hoch:{dpr:1.6,msaa:4,refl:.6,reflEvery:1,cube:160,mirror:1,mirEvery:2,shadow:3072,far:1150,trees:1.15,halme:560,wolken:1152,wolkTeile:48,gi:16,ssr:26,bloom:6,verkehr:32},
};
export class Bild{
  constructor(R,scene,q){this.sparsam=0;this.msaa=q.msaa;this.leicht=!q.halme;this.R=R;this.scene=scene;this.q=q;this.cam2=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.quad.frustumCulled=false;
    this.sky=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),skyMaterial(this.leicht?HIMMEL_LEICHT:SKY));this.sky.frustumCulled=false;this.sky.renderOrder=999;scene.add(this.sky);
    this.envS=new THREE.Scene();this.envS.add(new THREE.Mesh(new THREE.SphereGeometry(10,48,32),new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:SKY+'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=himmel(n,.12);vec3 g=uFogC*.20+uSunCol*.03;c=mix(c,g,smoothstep(.02,-.06,n.y));gl_FragColor=vec4(min(c,vec3(9.)),1.);}'})));
    this.pm=new THREE.PMREMGenerator(R);this.wolken=new Wolken(R,q);if(q.gi)this.nl=new Nachlicht(q);this.giAn=!!q.gi;
    this.vc=new THREE.PerspectiveCamera();this.vc.layers.set(0);
    if(q.cube){this.cube=new THREE.WebGLCubeRenderTarget(q.cube,{type:HF,generateMipmaps:false});this.cc=new THREE.CubeCamera(.3,700,this.cube);this.cc.coordinateSystem=R.coordinateSystem;this.cc.updateCoordinateSystem();this.cc.children.forEach(c=>c.layers.enable(1));this.face=0}
    this.rm=new THREE.WebGLRenderTarget(420*q.mirror|0,126*q.mirror|0,{type:HF,samples:q.msaa?2:0});
    this.mTex={value:this.rm.texture};this.frame=0;
    // Leuchten: Schwelle nach Belichtung, damit nachts Lampen strahlen und tags nur echte Glanzlichter
    this.pre=fsq(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float ex;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*px;vec3 c=min(texture2D(t,v+o).rgb,vec3(40.));float b=max(c.r,max(c.g,c.b)),q=clamp(b*ex-.8,0.,1.6);q=max(q*q*.3125,b*ex-1.6);c*=q/max(b*ex,1e-4);float k=1./(1.+b*.5);s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`,{t:{value:null},px:{value:new THREE.Vector2()},ex:{value:1}});
    // 13 Proben: kleine, ferne Lichter flimmern beim Verkleinern nicht
    this.dn=fsq(`varying vec2 v;uniform sampler2D t;uniform vec2 px;vec3 T(float x,float y){return texture2D(t,v+vec2(x,y)*px).rgb;}void main(){vec3 s=T(0.,0.)*.125+(T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.))*.125+(T(-2.,0.)+T(2.,0.)+T(0.,-2.)+T(0.,2.))*.0625+(T(-2.,-2.)+T(2.,-2.)+T(-2.,2.)+T(2.,2.))*.03125;gl_FragColor=vec4(s,1.);}`,{t:{value:null},px:{value:new THREE.Vector2()}});
    // Zelt aus vier Proben; k unter 1: heller Kern, weicher Hof statt gleichmäßigem Schleier
    this.up=fsq(`varying vec2 v;uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(texture2D(b,v).rgb+s*.25*k,1.);}`,{t:{value:null},b:{value:null},px:{value:new THREE.Vector2()},k:{value:.8}});
    this.fin=fsq(`varying vec2 v;uniform sampler2D t,b,mir;uniform float exp_,speed,time,rain,nitro,hit,gray,bloom,mirOn,asp,welle,stoss,sch;uniform vec2 px;uniform vec4 mirR;uniform vec3 nf;
      vec3 aces(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      // Kanten glätten (FXAA) und nachschärfen
      vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
      float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
      vec3 scharf(vec2 u){vec3 m=tm(texture2D(t,u).rgb),a=tm(texture2D(t,u+px*vec2(-1.,-1.)).rgb),b2=tm(texture2D(t,u+px*vec2(1.,-1.)).rgb),c=tm(texture2D(t,u+px*vec2(-1.,1.)).rgb),d=tm(texture2D(t,u+px).rgb);
       float lm=lu(m),la=lu(a),lb=lu(b2),lc=lu(c),ld=lu(d),mi=min(lm,min(min(la,lb),min(lc,ld))),ma=max(lm,max(max(la,lb),max(lc,ld)));vec3 o=m;
       if(ma-mi>max(.028,ma*.10)){vec2 q=vec2(-((la+lb)-(lc+ld)),(la+lc)-(lb+ld));float re=max((la+lb+lc+ld)*.03,.004);q=clamp(q/(min(abs(q.x),abs(q.y))+re),-6.,6.)*px;
        vec3 A=.5*(tm(texture2D(t,u+q*(1./3.-.5)).rgb)+tm(texture2D(t,u+q*(2./3.-.5)).rgb)),B=A*.5+.25*(tm(texture2D(t,u-q*.5).rgb)+tm(texture2D(t,u+q*.5).rgb));float lB=lu(B);o=lB<mi||lB>ma?A:B;}
       vec3 lo=min(m,min(min(a,b2),min(c,d))),hi=max(m,max(max(a,b2),max(c,d)));o=clamp(o+(o-(a+b2+c+d)*.25)*sch,lo,hi);return it(o);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 uv=v;
       if(rain>.01){ // Tropfen auf der Linse
        for(int i=0;i<2;i++){float sc=i==0?9.:17.;vec2 q=uv*vec2(asp,1.)*sc;q.y+=time*(i==0?.35:.18);vec2 id=floor(q),f=fract(q)-.5;float r=h(id+float(i)*7.);float life=fract(time*.35+r*9.);vec2 o=(vec2(h(id+3.),h(id+5.))-.5)*.6;float d=length((f-o)*vec2(1.,.8));float rad=.17*step(.80-rain*.12,r)*(1.-life);float m=smoothstep(rad,rad*.4,d)*step(.01,rad);uv+=(f-o)*m*.055;}}
       if(welle<1.){vec2 w=(uv-vec2(.5,.40))*vec2(asp,1.);float R=length(w),q=welle*1.5;float ri=exp(-pow((R-q)*11.,2.))*(1.-welle);uv-=w/max(R,.01)*ri*.045;}
       vec2 c=uv-vec2(.5,.52);float r2=dot(c*vec2(1.,.9),c*vec2(1.,.9));float bl=(speed*.055+nitro*.085+stoss*.09)*smoothstep(.03,.32,r2);
       vec3 s=vec3(0.);float j=h(gl_FragCoord.xy+time)-.5;
       if(bl>.0015){for(int i=0;i<8;i++){float k=1.-bl*(float(i)+j)/8.;s+=texture2D(t,vec2(.5,.52)+c*k).rgb;}s/=8.;}else s=scharf(uv);
       float ca=(.0003+nitro*.0022+hit*.010)*r2*4.;if(ca>.0006){s.r=mix(s.r,texture2D(t,uv+c*ca).r,.7);s.b=mix(s.b,texture2D(t,uv-c*ca).b,.7);}
       s+=texture2D(b,uv).rgb*bloom*(1.+rain*.7);
       if(mirOn>.5){vec2 q=(v-mirR.xy)/mirR.zw;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec2 a=abs(q-.5)*vec2(mirR.z/mirR.w*asp,1.)*2.;float R0=.34;vec2 e=vec2(mirR.z/mirR.w*asp,1.);float d=length(max(a-e+R0,0.))-R0;float ed=smoothstep(.0,-.05,d);s=mix(s,vec3(.012),smoothstep(.01,-.01,d));s=mix(s,texture2D(mir,vec2(1.-q.x,q.y)).rgb*.95,smoothstep(-.07,-.10,d));}}
       if(nitro>.02){float an=atan(c.y,c.x),st=h(vec2(floor(an*46.),floor(time*22.)));float li=smoothstep(.86,1.,st)*smoothstep(.10,.42,r2)*(.5+.5*h(vec2(floor(an*46.),3.)));s+=mix(nf,vec3(1.),.55)*li*nitro*.20/exp_+nf*smoothstep(.12,.55,r2)*nitro*.13/exp_;}s*=1.+stoss*nitro*.35;
       s*=exp_*(1.-smoothstep(.16,.62,r2)*.42);
       s=aces(s);s=pow(s,vec3(1./2.2));s=mix(s,s*s*(3.-2.*s),.16);
       float l=dot(s,vec3(.3,.59,.11));s=mix(vec3(l),s,1.10-gray*1.0);s+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)*.018;s=mix(s,vec3(.75,.05,.03),hit*.22*smoothstep(.05,.45,r2));
       gl_FragColor=vec4(s,1.);}`,{t:{value:null},b:{value:null},mir:this.mTex,exp_:{value:1},speed:{value:0},time:U.uTime,rain:{value:0},nitro:{value:0},welle:{value:1},stoss:{value:0},sch:{value:.1},px:{value:new THREE.Vector2(.001,.001)},nf:{value:new THREE.Color(1,.7,.2)},hit:{value:0},gray:{value:0},bloom:{value:.16},mirOn:{value:0},mirR:{value:new THREE.Vector4(.37,.82,.26,.14)},asp:{value:1}});
    if(this.leicht)this.fin.fragmentShader=FIN_LEICHT;
    this.pre.uniforms.ex=this.fin.uniforms.exp_;this.scale=1}
  size(w,h){// Die Leinwand bleibt immer voll aufgelöst, nur die 3D-Szene wird bei Bedarf kleiner gezeichnet und nachgeschärft
    const dpr=Math.min(window.devicePixelRatio||1,this.q.dpr),W0=Math.max(2,Math.round(w*dpr)),H0=Math.max(2,Math.round(h*dpr)),W=Math.max(2,Math.round(W0*this.scale)),H=Math.max(2,Math.round(H0*this.scale));if(this.W===W&&this.H===H&&this.W0===W0&&this.H0===H0&&this.rt.samples===this.msaa)return;this.W=W;this.H=H;
    if(this.W0!==W0||this.H0!==H0){this.W0=W0;this.H0=H0;this.R.setPixelRatio(1);this.R.setSize(W0,H0,false)}this.fin.uniforms.px.value.set(1/W,1/H);this.fin.uniforms.sch.value=.10+(1-this.scale)*1.1;[this.rt?.depthTexture,this.rt,this.rr,...(this.bl||[]),...(this.bu||[])].forEach(t=>t&&t.dispose());
    this.rt=new THREE.WebGLRenderTarget(W,H,{type:HF,samples:this.msaa});if(this.nl){this.rt.depthTexture=new THREE.DepthTexture(W,H,THREE.UnsignedIntType);this.nl.size(W,H)}const rw=Math.max(2,Math.round(W*this.q.refl)),rh=Math.max(2,Math.round(H*this.q.refl));
    this.rr=new THREE.WebGLRenderTarget(rw,rh,{type:HF,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});this.bl=[];this.bu=[];let a=W>>(this.leicht?2:1),b=H>>(this.leicht?2:1);for(let i=0;i<this.q.bloom;i++){a=Math.max(2,a);b=Math.max(2,b);this.bl.push(new THREE.WebGLRenderTarget(a,b,{type:HF,depthBuffer:false}));if(i<this.q.bloom-1)this.bu.push(new THREE.WebGLRenderTarget(a,b,{type:HF,depthBuffer:false}));a>>=1;b>>=1}
    if(this.leicht)[this.rt,...this.bl,...this.bu].forEach(kompakt);U.uRes.value.set(W,H);U.uRefl.value=this.rr.texture;U.uReflLod.value=Math.max(0,Math.log2(rw/420)+1.1);this.fin.uniforms.asp.value=w/h}
  // Schatten mit vier statt neun Proben; wirkt erst nach neuem Übersetzen der Materialien
  einfach(an){const t=an?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;if(this.R.shadowMap.type===t)return;this.R.shadowMap.type=t;this.scene.traverse(o=>{for(const m of[o.material].flat())if(m)m.needsUpdate=true})}
  pass(mat,to){this.quad.material=mat;this.R.setRenderTarget(to);this.R.render(this.quad,this.cam2)}
  env(neu){if(neu)this.wolken.alles();if(this.leicht)return;const n=this.pm.fromScene(this.envS,0,.1,30,{size:128});if(this.er)this.er.dispose();this.er=n;this.scene.environment=n.texture}
  // o: {cam, pt, n (Straßenebene), car (Gruppe), mirror (Kamera), ...}
  render(o){const R=this.R,cam=o.cam;this.frame++;cam.updateMatrixWorld();R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=false;const nass=U.uWet.value>.35,sp=this.sparsam;
    U.uReflOn.value=0;if(!this.leicht||this.frame%6===0)this.wolken.schritt();
    if(this.cube&&o.car&&(o.allFaces||this.frame%(sp?3:2)===0)){const c=this.cc;c.position.copy(o.car.position);c.position.y+=.9;c.updateMatrixWorld();const vis=o.car.visible;o.car.visible=false;this.wuerfelAn?.(false);const k=o.allFaces?6:1;for(let i=0;i<k;i++){R.setRenderTarget(this.cube,this.face);R.render(this.scene,c.children[this.face]);this.face=(this.face+1)%6}o.car.visible=vis;this.wuerfelAn?.(true)}
    if(!o.mirror)this.mDa=false;
    if(o.mirror&&(!this.mDa||this.frame%this.q.mirEvery===0)){this.mDa=true;R.setRenderTarget(this.rm);const v=o.car.visible;o.car.visible=false;o.mirror.layers.enable(1);R.render(this.scene,o.mirror);o.car.visible=v}
    if((this.frame%(nass?Math.max(this.q.reflEvery,sp>1?2:1):sp?4:2)===0||!this.did)&&o.n&&!this.leicht){this.did=true; // gespiegelte Kamera unter der Fahrbahn
      const v=this.vc,p=cam.position,d=o.n.dot(t1.copy(p).sub(o.pt));v.position.copy(p).addScaledVector(o.n,-2*d);
      const f=cam.getWorldDirection(t2),u=t3.setFromMatrixColumn(cam.matrixWorld,1);f.addScaledVector(o.n,-2*f.dot(o.n));u.addScaledVector(o.n,-2*u.dot(o.n));v.up.copy(u);v.lookAt(t1.copy(v.position).add(f));v.projectionMatrix.copy(cam.projectionMatrix);v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);v.updateMatrixWorld();
      // Schräge Schnittebene: Was unter der Fahrbahn liegt (Brückenträger, Dämme), darf sich nicht spiegeln
      const pe=t4.set(o.n.x,o.n.y,o.n.z,-o.n.dot(o.pt)-.04);const M=t5.copy(v.matrixWorld).transpose();pe.applyMatrix4(M);const e=v.projectionMatrix.elements;const qx=(Math.sign(pe.x)+e[8])/e[0],qy=(Math.sign(pe.y)+e[9])/e[5],qw=(1+e[10])/e[14];const k=2/(pe.x*qx+pe.y*qy-pe.z+pe.w*qw);e[2]=pe.x*k;e[6]=pe.y*k;e[10]=pe.z*k+1;e[14]=pe.w*k;v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
      R.setRenderTarget(this.rr);R.render(this.scene,v)}
    U.uReflOn.value=this.leicht?0:1;cam.layers.enable(1);cam.layers.enable(2);
    // Schattenkarte erst hier zeichnen: Für Rückspiegel und Spiegelwürfel ist das eigene Auto unsichtbar, sein Schatten fehlte sonst in jedem dieser Bilder
    R.shadowMap.needsUpdate=true;R.setRenderTarget(this.rt);R.render(this.scene,cam);U.uReflOn.value=0;
    // Leuchten
    const bild=this.nl&&this.giAn?this.nl.zeichne(this,this.rt,cam):this.rt;let s=bild;this.bl.forEach((t,i)=>{const m=i?this.dn:this.pre;m.uniforms.t.value=s.texture;m.uniforms.px.value.set(1/s.width,1/s.height);this.pass(m,t);s=t});
    for(let i=this.bl.length-2;i>=0;i--){const m=this.up;m.uniforms.t.value=s.texture;m.uniforms.b.value=this.bl[i].texture;m.uniforms.px.value.set(.5/s.width,.5/s.height).multiplyScalar(1.4);this.pass(m,this.bu[i]);s=this.bu[i]}
    const f=this.fin.uniforms;f.t.value=bild.texture;f.b.value=s.texture;f.mirOn.value=o.mirror?1:0;this.pass(this.fin,null)}
}
const t1=new THREE.Vector3(),t2=new THREE.Vector3(),t3=new THREE.Vector3(),t4=new THREE.Vector4(),t5=new THREE.Matrix4();
