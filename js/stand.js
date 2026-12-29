// Spielstand als Code: alles Wichtige in einer Zeile, die man kopieren und woanders einfügen kann
import {AUTOS,FARBEN,TEILE,AUFTRAEGE} from './katalog.js';
import {EDGES} from '../data/netz.js';

const KOPF='LINKESPUR';
const b64=t=>btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));
const summe=t=>{let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)};
const zahl=(v,hi=1e12)=>Number.isFinite(v)?Math.min(hi,Math.max(0,v)):0;
const kennt=k=>AUTOS.some(a=>a.k===k);

// Nur bekannte Felder mit gültigen Werten übernehmen. Autos, die es in dieser Fassung nicht gibt, bleiben im Stand erhalten.
export function pruefe(s){
  const besitz={};
  for(const[k,v]of Object.entries(s.besitz||{})){if(!/^[a-z][a-z0-9]{1,11}$/.test(k)||!v||typeof v!=='object')continue;const up={};for(const t of TEILE){const n=Math.floor(zahl(v.up?.[t.k],5));if(n)up[t.k]=n}besitz[k]={farbe:Math.floor(zahl(v.farbe,FARBEN.length-1)),up}}
  if(!besitz.golf2)besitz.golf2={farbe:0,up:{}};
  let auto=s.auto;if(!kennt(auto)||!Object.hasOwn(besitz,auto))auto=AUTOS.filter(a=>besitz[a.k]).pop().k;
  const bahnen=new Set(EDGES.map(e=>e.r)),liste=(l,ok)=>[...new Set(Array.isArray(l)?l:[])].filter(ok);
  const i=EDGES[s.start?.i]?s.start.i:-1;
  return{geld:Math.round(zahl(s.geld)),auto,besitz,best:{euro:Math.round(zahl(s.best?.euro)),km:zahl(s.best?.km,1e6)},...(s.bestG?{bestG:{euro:Math.round(zahl(s.bestG.euro)),km:zahl(s.bestG.km,1e6)}}:{}),bahnen:liste(s.bahnen,r=>bahnen.has(r)),fertig:liste(s.fertig,id=>AUFTRAEGE.some(a=>a.id===id)),gefahren:s.gefahren?1:0,...(i<0?{}:{start:{i,dir:s.start.dir<0?-1:1}})}}

export function alsCode(sp){const{geld,auto,besitz,best,bestG,bahnen,fertig,gefahren,start}=sp;const b=b64(JSON.stringify({v:1,geld,auto,besitz,best,bestG,bahnen,fertig,gefahren,start}));return KOPF+'.'+b+'.'+summe(b)}

export function ausCode(text){
  const t=String(text).replace(/\s+/g,'');if(!t)return{fehler:'Füge zuerst deinen Code in das Feld ein.'};
  const m=t.match(/LINKESPUR\.([\w-]+)\.([a-z0-9]+)/);
  if(!m)return{fehler:t.includes(KOPF+'.')?'Der Code ist unvollständig. Kopiere ihn noch einmal ganz.':'Das ist kein Code aus Linke Spur. Er beginnt mit „LINKESPUR.“'};
  if(summe(m[1])!==m[2])return{fehler:'Der Code ist beschädigt oder unvollständig. Kopiere ihn noch einmal ganz.'};
  try{const s=JSON.parse(unb64(m[1]));if(!s||typeof s!=='object'||!s.besitz)throw 0;return{stand:pruefe(s)}}catch(e){return{fehler:'Der Code lässt sich nicht lesen.'}}}

export const kurz=s=>{const n=Object.keys(s.besitz).length;return`${Math.round(s.geld).toLocaleString('de-DE')} €, ${n===1?'ein Auto':n+' Autos'}, ${s.bahnen.length===1?'eine Autobahn':s.bahnen.length+' Autobahnen'} befahren`};
