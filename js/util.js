// Kleine Mathe-Helfer
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const wrapPi=a=>{a%=2*Math.PI;return a>Math.PI?a-2*Math.PI:a<-Math.PI?a+2*Math.PI:a};
export const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
export const pick=a=>a[Math.random()*a.length|0];
export const chance=p=>Math.random()<p;
export const fmt=n=>Math.round(n).toLocaleString('de-DE');

export function rng(seed){let s=seed>>>0||1;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

const P=new Uint8Array(512);{const r=rng(77);const p=[...Array(256).keys()];for(let i=255;i;i--){const j=r()*(i+1)|0;[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<512;i++)P[i]=p[i&255]}
export function noise2(x,y){ // Wertrauschen, 0..1
  const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),a=X&255,b=Y&255;
  const h=(i,j)=>P[P[(a+i)&255]+((b+j)&255)]/255;
  return lerp(lerp(h(0,0),h(1,0),u),lerp(h(0,1),h(1,1),u),v)}
export const fbm=(x,y,o=3)=>{let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*noise2(x,y);n+=a;x=x*2.03+17;y=y*2.03+31;a*=.5}return s/n};

// stückweise glatte Kurve durch Stützpunkte [[x,y],…] (monoton-kubisch)
export function curve(pts){const n=pts.length,m=[],d=[];
  for(let i=0;i<n-1;i++)d.push((pts[i+1][1]-pts[i][1])/(pts[i+1][0]-pts[i][0]));
  m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);
  return x=>{if(x<=pts[0][0])return pts[0][1];if(x>=pts[n-1][0])return pts[n-1][1];let i=0;while(x>pts[i+1][0])i++;
    const h=pts[i+1][0]-pts[i][0],t=(x-pts[i][0])/h,a=t*t,b=a*t;
    return(2*b-3*a+1)*pts[i][1]+(b-2*a+t)*h*m[i]+(3*a-2*b)*pts[i+1][1]+(b-a)*h*m[i+1]}}

// Gedämpfte Feder (2. Ordnung): w = Eigenfrequenz, z = Dämpfung
export class Spring{constructor(x=0,w=10,z=1){this.x=x;this.v=0;this.w=w;this.z=z}
  step(target,dt){const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){this.v+=(this.w*this.w*(target-this.x)-2*this.z*this.w*this.v)*h;this.x+=this.v*h}return this.x}}

export function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d',{willReadFrequently:false})]}
