// „Leicht“ zielt auf 60 Bilder pro Sekunde, die übrigen Stufen greifen erst unter 41 ein
// Hält das Bild flüssig, ohne es unscharf zu machen: erst unsichtbare Einsparungen, die Auflösung zuletzt und nur im Notfall unter zwei Drittel
import {clamp} from './util.js';
export class Regler{
  // B: Bild, Q: Grafikstufe, app: für Schatten und Größe, start: gemerkte Sparstufe
  constructor(B,Q,app,start){this.B=B;this.Q=Q;this.app=app;this.q0={...Q};this.stufe=0;this.fps=60;this.t=0;this.n=0;this.warte=3;this.gut=0;this.schlecht=0;this.sperre=6;this.max=9;this.min=Q.halme?0:5;this.soll=Q.halme?41:55;this.setze(clamp(start|0,this.min,this.max))}
  setze(s){const Q=this.Q,q=this.q0,B=this.B;this.stufe=s=clamp(s,this.min,this.max);
    B.giAn=s<1&&!!q.gi;                                        // 1 indirektes Licht und Spiegelungen im Bildschirmraum aus
    B.msaa=s<2?q.msaa:0;B.sparsam=s<2?0:s<5?1:2;               // 2 Kanten nur noch per FXAA glätten, Spiegelbilder seltener zeichnen
    this.app.schattenGroesse(s<3?q.shadow:Math.min(q.shadow,1024)); // 3 kleinere Schattenkarte; immer jedes Bild, sonst zittert der Schatten hinter dem fahrenden Auto her
    B.einfach(s>=4);                                           // 4 Schatten mit weniger Proben
    Q.mirEvery=q.mirEvery;
    this.ziel=s<6?1:s<7?.87:s<8?.77:s<9?.67:.57;                       // 6 bis 9 Auflösung, wird nachgeschärft
    this.app.groesse()}
  // Im Menü steht das Auto im Mittelpunkt: dort immer volle Schärfe
  get scale(){return this.app.lauf==='menu'?1:this.ziel}
  tick(roh){if(this.lauf!==this.app.lauf){this.lauf=this.app.lauf;this.warte=2.5;this.t=this.n=0;this.app.groesse()}
    if(this.lauf!=='fahrt'||roh>.25)return;if(this.warte>0){this.warte-=roh;return}
    this.t+=roh;this.n++;if(this.t<2)return;const f=this.fps=this.n/this.t;this.t=this.n=0;
    // Hat kleinere Auflösung nichts gebracht, bremst nicht die Grafikkarte: wieder scharf stellen
    if(this.probe&&this.q0.halme){const p=this.probe;this.probe=null;if(f<p.f*1.05&&p.s>=6){this.max=5;this.setze(5);this.warte=1;return}}
    if(f<this.soll){this.gut=0;if(++this.schlecht>=(f<30?1:2)&&this.stufe<this.max){this.schlecht=0;if(this.hoch){this.sperre=Math.min(120,this.sperre*3);this.hoch=0}const n=this.stufe+(f<20?3:f<29?2:1);this.probe={f,s:n};this.setze(n);this.warte=1;this.app.merke(this.stufe)}}
    else{this.schlecht=0;if(f>58){if(this.hoch&&++this.hoch>6)this.hoch=0;if(++this.gut>=this.sperre&&this.stufe>this.min){this.gut=0;this.hoch=1;this.setze(this.stufe-1);this.warte=1;this.app.merke(this.stufe)}}else this.gut=0}}
}
