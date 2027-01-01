// Papier: ein Diorama aus Tonpapier und Pappe auf einem Holztisch. Aufbau siehe doku/grafikstile.md.
// Formen: papier/pappe.js (Baukasten), papier/figuren.js (Einheiten, Gebäude, Bewuchs), papier/gelaende.js (Blätter, Berge, Ufer).
import * as T from 'three';
import { lin, RAUSCH_GLATT, bild, zufall, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { KOPF, AUS } from './gemeinsam/filter.js';
import { HAUFEN, schrumpfe } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { mittelstrich } from './gemeinsam/strasse.js';
import { pappe } from './papier/pappe.js';
import { GRUEN } from './gemeinsam/sonderplaene.js';
import { SONDER, EINHEITEN, HAEUSER, FORMEN, bewuchs } from './papier/figuren.js';
import { gelaende } from './papier/gelaende.js';

const CREME = '#f6ecd8', KRAFT = '#b98d5c', DUNKEL = '#3b2f28';

// ---- Lichtrechnung: matt, mit weichem Übergang ins kühle Studiodunkel. Figuren bleiben auch nachts hell genug ----
tauscheShader({ bias: 0, stoff: stoffBild(`float nachts=1.-smoothstep(.35,.9,hell.r);licht=mix(dunkel,hell,smoothstep(.02,.62,gLicht))*(.93+.09*oben);
      if(figur)licht=mix(licht,vec3(.93,.92,1.),.1+.3*nachts);`) });

// ---- Bausteine für alle Shader: Schnittkanten, aufgeklebte Lagen, Pappkanten ----
const LAGEN = `
#define ZUG(d,b) ((1.-smoothstep((b)-fw*.5,(b)+fw*.9,d))*min(1.,(b)*2.4/fw))
vec2 zumLicht(){return mix(vec2(-.98,.2),vec2(.76,-.64),wert);}
float fleck(vec2 v,float s,float r){float a=atan(v.y,v.x);return length(v)-r*(1.+.1*sin(a*3.+s*6.28)+.06*sin(a*5.+s*17.)+.03*sin(a*9.+s*40.));}
/* Blatt auf Blatt: d Abstand zum Rand (innen kleiner 0), s derselbe ein Stück zum Licht hin (wirft den Schatten) */
void lege(inout vec3 e,float d,float s,vec3 f,float fw){float in1=1.-smoothstep(-fw,fw,d);e*=1.-.4*(1.-in1)*(1.-smoothstep(-.035,.02,s));e=mix(e,f,in1);e=mix(e,mix(f,vec3(1.,.97,.9),.5),ZUG(abs(d+.012),.011)*.75);}
/* Kante eines Pappstapels: Lagen übereinander */
vec3 kante(vec3 f,float y,float x){float q=y/.052,g=fwidth(q),l=smoothstep(.36,.36+g+.04,abs(fract(q)-.5));return mix(f,vec3(.93,.86,.74),.5)*(1.-.26*l*min(1.,.5/max(g,1e-3)))*(.94+.1*ns(vec2(x*3.,floor(q)*7.)));}
`;
const FW = 'float fw=max(length(fwidth(p))*.62,1e-4);';
const RAUSCHEN = RAUSCH_GLATT + LAGEN.replace(/\/\*.*\*\//g, '');

// ---- Bildfilter: weiche Schatten in Ecken, dann Unschärfe zum Rand und Papierfaser ----
const ECKEN = KOPF + `uniform float stufe;void main(){int n=stufe>0.?6:16;float d0=ld(vUv),r=clamp(mix(.42,.34,ist)*aufl.y/(d0*.536),2.,60.),o=0.;
  for(int i=0;i<n;i++){float w=float(i)*2.39996+.4,q=r*sqrt((float(i)+.5)/float(n));vec2 u=vec2(cos(w),sin(w))*px*q;float a=ld(vUv+u),b=ld(vUv-u),v=d0-(a+b)*.5;o+=smoothstep(.01,.2,v)*(1.-smoothstep(.5,1.4,v));}
  gl_FragColor=vec4(texture2D(tF,vUv).rgb*mix(vec3(1.),vec3(.42,.34,.36),min(1.,o/float(n)*mix(1.35,1.1,ist))),d0);}`;
// Die Faser hängt an der Kartenebene und hat immer dieselbe Grösse in Bildpunkten: Beim Zoomen blendet sie zwischen zwei Stufen um, nichts flimmert.
const filter = (spar, hx, hz) => KOPF + RAUSCH_GLATT + `uniform mat4 zurueck;uniform float stufe;
vec2 ebene(vec2 u){vec4 a=zurueck*vec4(u*2.-1.,-1.,1.),b=zurueck*vec4(u*2.-1.,1.,1.);a/=a.w;b/=b.w;return mix(a,b,(.4-a.y)/(b.y-a.y)).xz;}
float korn(vec2 q,float s,float weit){float o=log2(s*weit),i=floor(o),k=exp2(-i);return mix(ns(q*k+17.3),ns(q*k*.5+17.3),o-i);}
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;vec2 q;float m;if(ist>.5){q=gl_FragCoord.xy/gr;m=1.;}else{q=ebene(vUv);m=max(length(dFdx(q)),1e-5)*gr;}
  vec4 t=texture2D(tF,vUv);vec3 c=t.rgb;${spar ? '' : `
  float y=abs(vUv.y-.5),x=abs(vUv.x-.5),k=(ist>.5?smoothstep(14.,34.,t.a)*.8:smoothstep(.3,7.,max(abs(q.x)-${hx},abs(q.y)-${hz}))*smoothstep(.2,.5,max(y,x)))*7.*gr;
  if(k>.35){float n=1.;int na=stufe>0.?10:26;for(int i=1;i<na;i++){float w=float(i)*2.39996;vec4 z=texture2D(tF,vUv+vec2(cos(w),sin(w))*px*k*sqrt(float(i)/float(na)));float g=ist>.5?step(t.a-2.,z.a):1.;c+=z.rgb*g;n+=g;}c/=n;}`}
  c=pow(clamp(c,0.,1.),vec3(.4545));float frei=1.-smoothstep(.4,.8,texture2D(tK,vUv).a);
  float f1=korn(q,m,2.2)-.5,f2=korn(vec2(q.x*.8+q.y*.6,(q.y*.8-q.x*.6)*.16)+9.,m,2.6)-.5,f3=korn(vec2((q.x*.6-q.y*.8)*.16,q.y*.6+q.x*.8)+40.,m,3.1)-.5,f4=korn(q+70.,m,34.)-.5;
  c*=1.+(f1*.055+f2*.05+f3*.038+f4*.03)*mix(.3,1.,frei);vec2 v=vUv-.5;c*=1.-.2*dot(v,v)*(1.-ist);
  if(s<13.*gr){float z=s/gr+(ns(gl_FragCoord.xy/gr*.03)-.5)*3.;vec3 p=mix(vec3(.965,.93,.85),vec3(.66,.67,.75),wert)*(.96+.1*f2);c*=1.-.45*smoothstep(12.5,5.,z);c=mix(p,c,smoothstep(4.6,5.4,z));}
  gl_FragColor=vec4(pow(c,vec3(2.2)),1.);${AUS}}`;

// ---- Schilder: Anhänger aus Karton, links ein Reiter in der Farbe der Seite ----
const SEITE = { '#5aa0f2': '#3f7fc4', '#f0553c': '#d5452f', '#5fd0a8': '#2c9a78' }, HELL = { '#5aa0f2': '#5b9ee6', '#f0553c': '#ee5f45', '#5fd0a8': '#49c79c' };
const SCHRIFT = 'system-ui,-apple-system,"Segoe UI",sans-serif';
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const f = SEITE[farbe] ?? farbe, R = (x, y, b, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, b, h, r); g.fill(); }; g.globalAlpha = matt ? .66 : 1;
  const karton = (x, b) => { g.save(); g.shadowColor = '#2a1c1090'; g.shadowBlur = 5; g.shadowOffsetX = 2; g.shadowOffsetY = 3; R(x, 5, b, 66, 6, DUNKEL); g.restore(); };
  karton(6, 180); R(9, 8, 174, 60, 4, '#fffaf0'); R(9, 8, 54, 60, 4, f);
  g.fillStyle = '#fffaf0'; g.beginPath(); for (const p of seite === 'B' ? [[36, 15], [54, 38], [36, 61], [18, 38]] : [[36, 16], [55, 58], [17, 58]]) g.lineTo(...p); g.fill();
  g.fillStyle = lp < 35 ? '#b92f1a' : '#2e2520'; g.font = `800 42px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 101 : 122, 34); if (zeichen) { g.fillStyle = '#8a5a12'; g.font = `800 31px ${SCHRIFT}`; g.fillText(zeichen, 158, 34); }
  R(68, 56, 110, 8, 2, '#cdbfa8'); R(68, 56, 1.1 * lp, 8, 2, lp < 35 ? '#d5452f' : f);
  if (rg) { karton(196, 66); R(199, 8, 60, 60, 4, '#fffaf0'); R(203, 12, 52, 52, 3, DUNKEL); winkel(g, 229, 38, rg); }
}
/** Übrige Beschriftungen: 'frage' (letzte bekannte Position), 'bau' (Buchstabe über Gebäuden), 'text' (Schadenszahlen) */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba') {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  if (was === 'text') { g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = DUNKEL; g.strokeText(s, c.width / 2, 48); g.lineWidth = 12; g.strokeStyle = '#fffaf0'; g.strokeText(s, c.width / 2, 48); g.fillStyle = DUNKEL; g.fillText(s, c.width / 2, 48); return; }
  const m = c.width / 2, frage = was === 'frage', f = frage ? '#8d8172' : SEITE[farbe] ?? farbe, scheibe = (r, k) => { g.fillStyle = k; g.beginPath(); g.arc(m, m, m * r, 0, 7); g.fill(); };
  scheibe(.94, DUNKEL); scheibe(.88, f); scheibe(.68, '#fffaf0'); g.fillStyle = '#2e2520'; g.font = `800 ${m * (s.length > 1 ? .66 : .92)}px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(frage ? '?' : s, m, m * 1.05);
}

// ---- Kleid der Seite ----
const FASER = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='260' height='260'%3E%3Cfilter id='a'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.09 .34' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .4 0 0 0 0 .28 0 0 0 0 .15 0 0 0 .42 -.16'/%3E%3C/filter%3E%3Crect width='260' height='260' filter='url(%23a)'/%3E%3C/svg%3E")`;
export const kleid = {
  variablen: { '--dunkel': CREME, '--hell': '#2e2520', '--matt': '#665645', '--text': '#443830', '--leise': '#6f5f4e', '--akzent': '#a8481f', '--auf-akzent': '#fffaf0', '--A': '#2c69aa', '--B': '#bb3722', '--leiste': '#f3e7cff5', '--knopf': '#fbf5e8', '--feld': '#e9dabc', '--eingabe': '#fffaf0', '--linie': '#c6ae88', '--schleier': '#8a6a48a8', '--balken': '#d3c0a0', '--vitrine': '#e9dabc', '--radius': '5px', '--radius-gross': '7px' },
  css: `
header,footer,#blatt:not(.durch):not(.titel),#blatt.durch>div,.reihe.unten{background-image:${FASER}}
header{box-shadow:0 3px 0 #d0b48a,0 6px 0 #b98d5c,0 9px 12px #3b2a1a66}header::after{content:'';position:absolute;left:0;right:0;bottom:-3px;height:3px;background:var(--seite)}
footer{border-top:0;box-shadow:0 -3px 0 #d0b48a,0 -6px 0 #b98d5c,0 -9px 12px #3b2a1a55}
@media(min-width:800px){footer{border:0;border-radius:7px 7px 0 0}}
button{border:0;box-shadow:0 1px 0 #fff inset,0 2px 0 #c9ad82,0 4px 6px #3b2a1a55}button:active{transform:translateY(2px);box-shadow:0 1px 3px #3b2a1a66}
button.haupt{box-shadow:0 1px 0 #ffffff50 inset,0 2px 0 #6d2b0f,0 4px 6px #3b2a1a66}
#menue,.intro .weg{border:0;box-shadow:none}
#blatt.durch>div{border:0;box-shadow:4px 4px 0 #dcc49b,8px 8px 0 #b98d5c,12px 14px 22px #2a1c1080}
#blatt h2{border-bottom:2px dashed #c6ae88;padding-bottom:7px}
#blatt.titel button:not(.haupt){background:#fbf5e8f5}
#vitrine{border:6px solid #fffaf0;border-radius:3px;box-shadow:2px 3px 0 #c9ad82,5px 7px 12px #3b2a1a55}
#blatt dd,.gegner i{border:1px solid #b79c74}#blatt dd span{line-height:23px}#blatt dd i{opacity:.45}
#schritte span{border:1px solid #c6ae88}#schritte .jetzt{border-color:#a8481f}
.intro button{color:#2e2520}.intro .weg{color:#fff4e0;background:#2a1c10b0}
.gegner{border-top:0;text-shadow:none;isolation:isolate;padding:16px 20px 16px 32px;color:#2e2520}.quer .gegner+.gegner{border-left:0}
.gegner::before{content:'';position:relative;z-index:-1;grid-area:1/1/4/3;margin:-8px -10px -8px -22px;border-left:10px solid var(--seite);border-radius:4px;background:#fbf3e2f8;box-shadow:3px 3px 0 #dcc49b,6px 6px 0 #b98d5c,9px 11px 16px #2a1c1066}
.gegner b{grid-area:1/1}.gegner span{grid-area:1/2}.gegner i{grid-area:2/1/3/3;height:12px;border-radius:3px}.gegner em{grid-area:3/1/4/3;color:#5b4c3e}
.gegner.treffer{animation:none}
.welt{border:3px solid #fffaf0;border-radius:3px}.stand b{color:#2e2520}
`,
};

export function macheStil(werte) {
  const { W, H, S3, gruen, leicht, spar } = werte, einzeln = W * H === 1;
  const LAUB = gruen ? ['#8bac58', '#a5bf70', '#70924e'] : ['#a9a052', '#c0b263', '#8f8b4b'];
  const FARBEN = { laub: LAUB[0], laub2: LAUB[1], laub3: LAUB[2], nadel: gruen ? '#4c8160' : '#66804f', nadel2: gruen ? '#5d9470' : '#7a9259', nadel3: gruen ? '#74a983' : '#90a668', busch: gruen ? '#8db354' : '#b3a658', holz: '#94693f', kern: '#efdcb6', duerr: '#d9a455', duerr2: '#bf8840', fels: '#bdb3a6', fels2: '#a2988c', tot: '#8d7660', hut: '#a765a8', hut2: '#d08fc4' };
  const stoffe = []; let papp = null, papphaus = null; const glut = {};
  /** Bauplan zu Netzen. art 1: Einheit (färbbar), 0: Haus oder Bewuchs */
  const falte = (f, figur, licht) => () => { const b = pappe(); f(b); return b.fertig(n => n === 'glut' ? glut[licht] ??= std({ color: 0, emissive: licht, emissiveIntensity: 1 }) : figur ? papp ??= pappStoff('figur', { metalness: 1 }) : papphaus ??= pappStoff('haus')); };
  const MENSCH = 10, formen = {};
  Object.entries(EINHEITEN).forEach(([n, f], i) => { formen[n] = falte(f, true, i < MENSCH + 10 ? '#ffab3d' : '#d8e65a'); });
  for (const [n, f] of Object.entries(SONDER.EINHEITEN)) formen[n] = falte(f, true, GRUEN.has(n) ? '#d8e65a' : '#ffab3d');
  for (const [n, f] of [...Object.entries({ ...HAEUSER, ...SONDER.HAEUSER }), ...Object.entries(bewuchs(FARBEN))]) formen[n] = falte(f, false, '#ffc65c');
  const g = macheGeruest('papier', {
    seite: leicht ? { '#5aa0f2': '#4b8fd8', '#f0553c': '#e2523a', '#5fd0a8': '#36ab87' } : SEITE, filter: { ...(spar ? {} : { erst: ECKEN }), dann: filter(spar, (W * S3 / 2 + 1.8).toFixed(2), (H * .75 + 1.6).toFixed(2)) },
    lichter: ['#fff3e0', '#9a8f9c', '#a3b4e6', '#4d5a8c', '#cdb18a'], weich: leicht ? 0 : 3, stufen: [1.25, 1.6, 1.1], formen, rauschen: RAUSCHEN,
  }, werte), { wert, std, eigen, roh, bodenStoff, aufWeg, macheRuine, HEX, wahl, macheLaut, stil } = g;
  const setze = (m, s) => { if (m) m.material = s; }, zf = v => v.toFixed(3);

  // ---- Pappe: Farbe je Fläche aus dem Bauplan, dazu die helle Schnittkante ----
  /** Beim Kopieren gehen Shaderzusätze verloren, deshalb macht jede Kopie einen neuen Stoff */
  function pappStoff(art, o = {}) {
    const m = eigen({ side: T.DoubleSide, shadowSide: T.BackSide, vertexColors: true, ...o }, 'papp' + art, `{vec3 c=vColor.rgb;float k=-c.r;${art === 'geist' ? 'vec3 f=diffuseColor.rgb*(.92+.08*min(1.,abs(c.r)));' : art === 'wrack' ? 'vec3 f=c.r<0.?vec3(.13,.115,.105)*(.6+.5*k):mix(vec3(dot(c,vec3(.33))),c,.35)*.3+.02;' : 'vec3 f=c.r<0.?(k<1.?diffuseColor.rgb*mix(vec3(.55),vec3(1.),k):mix(diffuseColor.rgb,vec3(1.,.96,.88),(k-1.)*.62)):c;'}
      float a=min(vE.x,min(vE.y,vE.z)),w=max(fwidth(a),1e-4)*.8,l=(1.-smoothstep(.028-w*.5,.028+w,a))*min(1.,.075/w);f=mix(f,mix(f,vec3(1.,.96,.88),.5),l*.8);diffuseColor.rgb=f;}`, { vertex: 'vE=ecke;', kopf: 'varying vec3 vE;', stelle: '#include <color_fragment>' });
    const vor = m.onBeforeCompile; m.onBeforeCompile = s => { vor(s); s.vertexShader = 'attribute vec3 ecke;\n' + s.vertexShader; };
    m.clone = () => { const n = pappStoff(art, o); n.color.copy(m.color); return n; }; return m;
  }

  // ---- Boden: jedes Feld ein Blatt. Reihenfolge: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer ----
  const ART = [gruen ? '#a9c76d' : '#e3c682', gruen ? '#86ae5c' : '#bdb866', '#c3b9ab', '#f0d59a', '#b094c2', '#e9d5a8', '#deb780', '#d5cab8', '#aeaaa4', '#c8b498'];
  const ART2 = [gruen ? '#b9d480' : '#ecd49a', gruen ? '#74994d' : '#a9a655', '#d3cabd', '#f7e3b4', '#9a7bb0', '#e9d5a8', '#e9c999', '#c4b8a4', '#bcb8b2', '#b7a184'];
  const land = einzeln ? null : gelaende(werte), ufer = { value: null }, masse = { value: new T.Vector2(1, 1) };
  const merke = G => { ufer.value?.dispose(); const u = land.ufer(G); ufer.value = u.bild; masse.value.set(...u.masse); };
  const UFER = { uniforms: { ufer, masse }, kopf: 'uniform sampler2D ufer;uniform vec2 masse;' };
  const boden = () => bodenStoff(HEX('.0') + `${FW}vec3 e=${wahl(ART)},e2=${wahl(ART2)},f=e;vec2 z=zumLicht()*.075,v=p-m1;float s=hs(m1*3.1+7.),s2=hs(m1*5.3+2.);e*=.95+.1*s;
  if(steil>.9){e=kante(vP.y<.281?${lin(KRAFT)}:e,vP.y,p.x+p.y);e*=vP.y<.281?.92:1.;}
  else if(vP.y<.3)e=${lin('#8a6746')}*.62;
  else if(t1==2){if(steil>.12){e=mix(${lin('#a4988b')},${lin('#ddd3c5')},smoothstep(.55,1.1,vP.y+.2*s));e=mix(e,${lin('#fbf5ea')},smoothstep(-fw,fw,vP.y-1.02-.06*sin(atan(v.y,v.x)*22.)));}else e=mix(${lin('#b3a797')},${lin('#e6dccb')},smoothstep(.5,.8,vP.y));}
  else{
    if(t1==0&&s>.42){float r=.36+.3*s2;vec2 o=(vec2(hs(m1+4.),hs(m1+9.))-.5)*.5;lege(e,fleck(v-o,s,r),fleck(v-o+z,s,r),e2,fw);}
    if(t1==1){lege(e,fleck(v,s,.74),fleck(v+z,s,.74),e2,fw);if(s2>.35)lege(e,fleck(v,s2,.46),fleck(v+z,s2,.46),e2*.9,fw);}
    if(t1==3){for(int i=0;i<3;i++){float a=float(i)*.52-.62+s*.2,k=.1*sin(p.x*2.3+a*4.+s*6.)+.04*sin(p.x*5.1+s*9.);vec2 q=v+z;float k2=.1*sin((p.x+z.x)*2.3+a*4.+s*6.)+.04*sin((p.x+z.x)*5.1+s*9.);lege(e,-(v.y-a-k),-(q.y-a-k2),mix(e2,f,float(i)*.42),fw);}}
    if(t1==4){lege(e,fleck(v,s,.7),fleck(v+z,s,.7),e2,fw);for(int i=0;i<4;i++){float a=float(i)*1.7+s*6.;vec2 o=vec2(cos(a),sin(a))*(.3+.2*hs(vec2(a,s)));float r=.07+.09*hs(vec2(s,a));lege(e,length(v-o)-r,length(v-o+z*.7)-r,i%2==0?${lin('#cdd06a')}:${lin('#d6a5d2')},fw);}}
    if(t1==6){float g=.866-gitter;lege(e,g-.68,g-.68+z.x*.6,e2,fw);float w=atan(v.y,v.x);e=mix(e,${lin('#a9713a')},ZUG(abs(g-.58),.012)*step(.5,fract(w*4.46))*.8);e*=1.+.35*wert;}
    if(t1==7||t1==9){for(int i=0;i<3;i++){float a=float(i)*2.1+s*6.;vec2 o=vec2(cos(a),sin(a))*.42,q=v-o;float c=cos(a*1.7),n=sin(a*1.7);mat2 M=mat2(c,n,-n,c);vec2 b=vec2(.3,.19)*(.7+.5*hs(vec2(a,s2)));vec2 k=abs(M*q)-b,k2=abs(M*(q+z*.7))-b;lege(e,max(k.x,k.y),max(k2.x,k2.y),i==1?e2*.94:e2,fw);}}
    ${aufWeg(`vec3 a=mix(${lin('#85848c')},${lin('#918f96')},step(.52,ns(p*1.1+5.)));lege(e,g.x-.055,weg(p+z*1.2).x-.055,${lin('#d8c39b')},fw);lege(e,g.x,weg(p+z*.4).x,a,fw);e=mix(e,${lin(CREME)},${mittelstrich('g', '.034')});`)}
  }
  diffuseColor.rgb=e;`);
  /** Der See ist gestuft: von aussen nach innen liegen die Blätter immer tiefer. d: Abstand zum Ufer, s: derselbe ein Stück zum Licht hin */
  const SEE = ['#a5d9d0', '#74c1c6', '#4ba0bb', '#3280a6', '#266690'], WASSER = (d, s) => `${FW}float wo=(ns(p*1.15)-.5)*.17+(ns(p*2.9+7.)-.5)*.05,d=${d}+wo,s=${s}+wo;vec3 e=${lin('#f3e3bb')};
  ${SEE.map((f, i) => { const t = [.11, .25, .43, .66, .98][i]; return `{float i1=smoothstep(-fw,fw,d-${zf(t)});e=mix(e,mix(e,vec3(1.,.98,.92),.6),ZUG(abs(d-${zf(t - .012)}),.011)*.8);e=mix(e,${lin(f)}*(1.-.36*(1.-smoothstep(${zf(t - .03)},${zf(t + .035)},s))),i1);}`; }).join('')}
  if(d>.34){float y=p.y*1.45+sin(p.x*2.1+floor(p.y*1.45)*1.9)*.1,zei=floor(y),x=p.x*.55+zei*.37+zeit*.018*(mod(zei,2.)*2.-1.),n=floor(x),q=(fract(x)-.5)/.55,h=.05*cos(q*5.2),k=abs(fract(y)-.5-h)*.69-.016*(1.-smoothstep(.1,.3,abs(q)))*step(abs(q),.3)*step(.6,hs(vec2(n,zei)));if(step(.6,hs(vec2(n,zei)))*step(abs(q),.3)>.5){e*=1.-.16*(1.-smoothstep(0.,.03+fw,abs(k-.02)));e=mix(e,vec3(.93,.96,.92),(1.-smoothstep(-fw,fw,k))*.85);}}`;
  const wasser = () => eigen({ roughness: .2 }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);${WASSER('texture2D(ufer,p/masse+.5).r', 'texture2D(ufer,(p+zumLicht()*.09)/masse+.5).r')}diffuseColor.rgb=e;`, UFER);

  // ---- Rahmen aus Graupappe auf einem Holztisch ----
  const eigene = [];
  function tisch([schnitt, rahmen, marken, platte]) {
    if (schnitt) schnitt.castShadow = !leicht;
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2 }, 'schnitt', `vec2 p=vec2(abs(vP.x)>abs(vP.z)?vP.z:vP.x,vP.y);diffuseColor.rgb=kante(vP.y>.281?${lin('#e8d3a8')}:vP.y>.1?${lin(KRAFT)}:${lin('#9c7449')},vP.y,p.x);`));
    if (rahmen) {
      rahmen.geometry.computeBoundingBox(); const { x, z } = rahmen.geometry.boundingBox.max, b = 1.35, o = -.2, form = new T.Shape([[-x, -z], [x, -z], [x, z], [-x, z]].map(q => new T.Vector2(...q))); form.holes.push(new T.Path([[b - x, b - z], [b - x, z - b], [x - b, z - b], [x - b, b - z]].map(q => new T.Vector2(...q))));
      rahmen.geometry.dispose(); rahmen.geometry = new T.ExtrudeGeometry(form, { depth: .95, bevelEnabled: false, steps: 1 }).rotateX(-Math.PI / 2).translate(0, o - .95, 0); eigene.push(rahmen.geometry);
      // i: Abstand zum Kartenrand
      rahmen.material = eigen({ roughness: .2 }, `rahmen${zf(x)},${zf(z)}`, `vec2 p=vP.xz;${FW}vec2 q=abs(p)-vec2(${zf(x - b)},${zf(z - b)});float i=max(q.x,q.y);vec3 e=${lin('#d9bd8f')};if(vP.y<${zf(o - .002)})e=kante(e,vP.y,p.x+p.y);else{vec2 l=zumLicht()*.06,q2=abs(p+l)-vec2(${zf(x - b)},${zf(z - b)});lege(e,abs(i-.92)-.33,abs(max(q2.x,q2.y)-.92)-.33,${lin('#f1e2c2')},fw);e=mix(e,${lin('#a37b4a')},ZUG(abs(i-.16),.01)*.6);}diffuseColor.rgb=e;`);
    }
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: '#4d3a28', transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2 }, 'tisch', `vec2 p=vP.xz;${FW}float br=2.3,r=floor(p.y/br),h=hs(vec2(r,3.)),x=p.x+h*37.,y=fract(p.y/br),n=ns(vec2(x*.16,p.y*1.1+r*9.))*3.+ns(vec2(x*.05,p.y*.5+r*5.))*5.,m=fract(n*2.2+p.y*1.2);float ma=smoothstep(0.,.75,m)*(1.-smoothstep(.75,1.,m)),fe=ns(vec2(x*.8,p.y*24.))*(1.-smoothstep(.02,.05,fw));
      vec3 e=mix(${lin('#a8713f')},${lin('#c48e57')},h);e=mix(e,e*.74,ma*.55);e*=.93+.14*fe;float f=min(y,1.-y)*br;e*=1.-.6*ZUG(f,.018);float sx=abs(fract(x/17.)-.5)*17.;e*=1.-.55*ZUG(8.5-sx,.016);diffuseColor.rgb=e;`));
  }

  // ---- Bewuchs, Steine, Mauern ----
  const HALM = (gruen ? ['#6f9a45', '#8fb757', '#c3d684'] : ['#b98f45', '#d9b566', '#8f9148']).map(f => new T.Color(f));
  /** Kleine Büschel aus drei Papierhalmen, nur auf trockenen Feldern */
  const gras = L => L.flatMap((q, i) => { if (i % 128) return []; const y = land.hoehe(q[0], q[2]); return y < 0 ? [] : [0, 1, 2].map(k => { const n = [...q]; n[1] = y - .02; n[3] += k * 2.1; n[4] = q[4] * (1.7 + k * .35); n[5] = q[5] * 2.1; n[8] = HALM[(i / 128 + (k > 1)) % 3]; return n; }); });
  const steine = L => L.filter((_, i) => i % 9 === 0).map((q, i) => { q[1] = Math.max(q[1], land.hoehe(q[0], q[2])); q[4] *= 1.5; q[5] *= 1.2; q[8] = new T.Color(i % 2 ? '#d8cebf' : '#b5aa9c'); return q; });
  const mauer = () => eigen({}, 'mauer', `{vec3 c=vColor.rgb;float mx=max(c.r,max(c.g,c.b));bool zi=c.r>c.g*1.58;vec3 e=zi?${lin('#cc8260')}:mix(${lin('#b9b0a2')},${lin('#efe2c9')},smoothstep(.08,.42,mx));e*=.84+.3*smoothstep(.03,.4,mx);
    if(zi){vec2 z=vM/vec2(.2,.1);z.x+=.5*mod(floor(z.y),2.);vec2 f=abs(fract(z)-.5),g=fwidth(z);e=mix(e,e*.74,max(smoothstep(.42-g.y,.44,f.y),smoothstep(.44-g.x,.46,f.x))*min(1.,.25/max(g.x,g.y)));}
    vec2 r=min(vU,1.-vU)*pkt/max(fwidth(vU),vec2(1e-4));float a=min(r.x,r.y);e=mix(e,mix(e,vec3(1.,.96,.88),.6),(1.-smoothstep(.008,.008+pkt,a))*min(1.,.016/pkt)*.8);diffuseColor.rgb=e;}`, { vertex: 'vU=uv;vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM,vU;', stelle: '#include <color_fragment>' });
  const ruine = macheRuine(mauer, { farben: { rost: lin('#b8744c'), dunkel: lin('#584e5c'), kran: lin('#e6b23e'), stahl: lin('#93a3b0') }, vertex: 'vU=seite;', schnitt: lin('#f3e6cc') });
  const teile = {};
  /** Mine und Panzersperre als kleine Pappmodelle */
  const form = was => { const f = FORMEN[was] ?? SONDER.FORMEN[was]; if (!f) return null; if (!teile[was]) { const b = pappe(); f(b); teile[was] = b.netz(); } return new T.Mesh(teile[was], papphaus ??= pappStoff('haus')); };

  // ---- Nebel, letzte bekannte Position, eigene Stoffe ----
  const schleier = () => roh(`vec2 p=vO.xz;${FW}vec3 e=mix(${lin('#8f8a98')},${lin('#262b44')},wert);vec2 z=zumLicht()*.08;for(int i=0;i<2;i++){float a=float(i)*9.,t=.5+.1*float(i);float d=t-ns(p*.75+a+zeit*.03),s=t-ns((p+z)*.75+a+zeit*.03),g=max(length(vec2(dFdx(d),dFdy(d)))/(fw*1.15),.3);lege(e,d/g,s/g,mix(mix(${lin('#a19ca8')},${lin('#b3aeb7')},float(i)),mix(${lin('#30365a')},${lin('#3b4168')},float(i)),wert),fw);}gl_FragColor=vec4(e,.74);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => pappStoff('geist', { color: '#f4eee2', transparent: true, opacity: .8 });
  /** Flutwasser: Die gefluteten Felder werden einmal weich in ein kleines Bild gemalt, daraus kommt der Abstand zum Rand für die Papierstufen */
  function flutwasser(normal) {
    const c = document.createElement('canvas'), rand = { value: new T.CanvasTexture(c) }, lage = { value: new T.Vector4(0, 0, 1, 1) }, ab = q => `mix(.155*log(max(texture2D(rand,(${q}-lage.xy)/lage.zw).r,.5)/max(1.-texture2D(rand,(${q}-lage.xy)/lage.zw).r,.004)),1.3,smoothstep(.93,.985,texture2D(rand,(${q}-lage.xy)/lage.zw).r))`;
    const m = roh(`vec2 p=vO.xz;${WASSER(ab('p'), ab('(p+zumLicht()*.09)'))}e*=mix(1.,.42,wert);gl_FragColor=vec4(e,.93);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide }); if (normal.map) m.map = null;
    c.width = c.height = 1; m.uniforms = { ...m.uniforms, rand, lage }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', 'uniform sampler2D rand;uniform vec4 lage;varying vec3 vO;'); let da = null;
    m.onBeforeRender = (_, sc, cam, geo) => {
      if (da === geo) return; da = geo; geo.computeBoundingBox(); const { min, max } = geo.boundingBox, P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, K = 20, q = c.getContext('2d');
      lage.value.set(min.x - 1, min.z - 1, max.x - min.x + 2, max.z - min.z + 2); c.width = Math.ceil(lage.value.z * K); c.height = Math.ceil(lage.value.w * K); q.fillStyle = '#000'; q.fillRect(0, 0, c.width, c.height); q.filter = `blur(${K / 4}px)`; q.fillStyle = '#fff'; q.beginPath();
      for (let i = 0; i < n; i += 3) { const E = [0, 1, 2].map(k => { const v = I ? I.getX(i + k) : i + k; return [(P.getX(v) - lage.value.x) * K, (P.getZ(v) - lage.value.y) * K]; }), dreh = (E[1][0] - E[0][0]) * (E[2][1] - E[0][1]) - (E[2][0] - E[0][0]) * (E[1][1] - E[0][1]); if (dreh < 0) E.reverse(); E.forEach((e, k) => q[k ? 'lineTo' : 'moveTo'](...e)); q.closePath(); }
      q.fill(); rand.value.dispose(); rand.value = new T.CanvasTexture(c); rand.value.flipY = false;
    };
    m.addEventListener('dispose', () => rand.value.dispose()); return m;
  }
  /** Stoffe, die sonst aus dem Code kommen. Nichts zurückgeben heisst: der gewohnte bleibt */
  const stoff = (was, normal, w) => {
    if (was === 'damm') return eigen({ roughness: .2 }, 'damm', `diffuseColor.rgb=kante(${lin('#cfc3ae')},vP.y,vP.x);`);
    if (was === 'truemmer') return std({ color: '#c9b08a' });
    if (was === 'wrack') return pappStoff('wrack', { metalness: 1 });
    if (was === 'flut') return flutwasser(normal);
    if (HELL[w] && 'color' in normal && was !== 'feld') normal.color.set(HELL[w]);
  };

  // ---- Wirkungen: ausgeschnittene Papierwolken und Sterne in Lagen ----
  const schere = (q, P, farbe) => { q.save(); q.shadowColor = '#2a1c1070'; q.shadowBlur = 6; q.shadowOffsetX = 3; q.shadowOffsetY = 4; q.fillStyle = farbe; q.beginPath(); P(q); q.fill(); q.restore(); };
  const ballen = (k, L = HAUFEN) => q => { for (const [x, y, r] of L) { q.moveTo(x * 8 + r * 8 * k, y * 8); q.arc(x * 8, y * 8, r * 8 * k, 0, 7); } };
  const rauch = bild(256, 256, q => { schere(q, ballen(.96), '#a79d94'); schere(q, ballen(.86), '#cfc6ba'); schere(q, ballen(.72, HAUFEN.slice(0, 5)), '#efe7da'); schere(q, ballen(.5, HAUFEN.slice(0, 3)), '#fffaf0'); });
  const zacken = (n, r, tief, saat) => q => { const rn = zufall(saat); for (let i = 0; i < n * 2; i++) { const w = i / n * Math.PI + (rn() - .5) * .12, l = r * (i % 2 ? tief : .8 + rn() * .2); q.lineTo(128 + Math.cos(w) * l, 128 + Math.sin(w) * l); } q.closePath(); };
  const feuer = (n, r, F, saat) => bild(256, 256, q => F.forEach((f, i) => schere(q, zacken(n - i, r * [1, .77, .54, .3][i], .62, saat + i * 7), f)));
  const blitz = feuer(11, 118, ['#e8622c', '#f59a3a', '#ffd25e', '#fffaf0'], 41), treffer = feuer(14, 122, ['#b5341f', '#ea6a2e', '#ffc54d', '#fffaf0'], 7);
  const wirkung = schrumpfe({ tone: (c, hell) => c.lerp(new T.Color('#ffffff'), hell ? .85 : .72) }), laut = macheLaut(treffer);
  const zusatz = (m, u, kopf) => { m.uniforms = { ...m.uniforms, ...u }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', kopf + 'varying vec3 vO;'); return m; };
  /** Satellit: Ein gezackter Papierring wächst um das Ziel, darin eine Scheibe in der Farbe des Einsatzes */
  async function satellit(sc, ort, { farbe, dauer }) {
    const t = { value: 0 }, f = { value: new T.Color(farbe) }, m = new T.Mesh(new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), zusatz(roh(`vec2 p=vO.xz;${FW}float r=length(p),R=.3+3.1*sqrt(ta),w=atan(p.y,p.x)+ta*.7,za=R+.09*(abs(fract(w*3.8197)-.5)*4.-1.),i=1.-smoothstep(-fw,fw,r-za),b=smoothstep(-fw,fw,r-R+.24),b2=smoothstep(-fw,fw,r-R*.62+.05)*(1.-smoothstep(-fw,fw,r-R*.62-.05)),k=max(1.-smoothstep(.03,.03+fw,abs(p.x)),1.-smoothstep(.03,.03+fw,abs(p.y)))*step(R*.62,r)*i,l=max(max(b*i,b2),k);
      float sch=(1.-i)*(1.-smoothstep(-.02,.1,length(p+zumLicht()*.1)-za));vec3 e=mix(fa,vec3(1.,.97,.9),l*.88);gl_FragColor=vec4(mix(e,vec3(.1,.07,.05),sch),max(max(i*.42,l),sch*.4)*(1.-ta*ta*ta));gKante=vec4(0.);`.replace(/\n/g, ''), { transparent: true, depthWrite: false, depthTest: false }), { ta: t, fa: f }, 'uniform float ta;uniform vec3 fa;'));
    m.position.copy(ort); m.position.y += .25; m.renderOrder = 4; sc.add(m); await dauer(1100, x => { t.value = x; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose();
  }
  /** Orbitalschlag: ein Bündel aus Papierstreifen fällt vom Himmel. Es sperrt die Filter, sonst schienen Kanten durch */
  function orbital(sc, ort) {
    const t = { value: 1 }, m = new T.Mesh(new T.CylinderGeometry(.62, .62, 40, 20, 1, true), zusatz(roh(`float x=vK*3.2,s=abs(vK),l=vO.y*.7+zeit*7.,r=.5+.5*sin(l*1.3);vec3 e=${lin('#e8622c')};float a=.84+.05*sin(l*2.),b=.6+.06*sin(l*1.7+2.),c=.3+.05*sin(l*2.3+4.),g=fwidth(vK);e=mix(e,e*.7,smoothstep(b+.1,b,s));e=mix(e,${lin('#ffb347')},1.-smoothstep(b-g,b+g,s));e=mix(e,e*.75,smoothstep(c+.1,c,s));e=mix(e,vec3(1.,.97,.88),1.-smoothstep(c-g,c+g,s));if(s>a+.12||hs(vec2(floor(vO.y*1.5+zeit*4.),floor(vK*5.)))>ta*1.05)discard;gKante=vec4(.5,.5,0.,1.);gl_FragColor=vec4(e,1.);`, { side: T.FrontSide }), { ta: t }, 'uniform float ta;varying float vK;'));
    m.material.vertexShader = 'varying vec3 vO;varying float vK;void main(){vO=position;vK=(normalMatrix*normal).x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; m.position.copy(ort); m.position.y += 20; sc.add(m);
    return { auf(x) { m.scale.set(.12 + x * .9, 1, .12 + x * .9); }, ab(x) { t.value = 1 - x; m.scale.x = m.scale.z = 1.02 - x * .5; }, weg() { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } };
  }

  // ---- Zweikampf und Einzelansicht: Papierbahnen, die sich nach hinten stufen ----
  const duellBoden = feld => { const i = Math.max(0, 'EWGSV~HRPT'.indexOf(feld)), nass = feld === '~', f1 = lin(nass ? '#74c1c6' : ART[i]), f2 = lin(nass ? '#4ba0bb' : ART2[i]);
    return eigen({ roughness: .2, side: T.DoubleSide }, `duell${feld}${einzeln}${gruen}`, einzeln
      ? `vec2 p=vec2(vP.x,-vP.y);${FW}vec2 z=zumLicht()*.09;if(fleck(p,.2,2.75)>0.)discard;vec3 e=${lin(KRAFT)};lege(e,fleck(p,.2,2.66),fleck(p+z,.2,2.66),${f1},fw);lege(e,fleck(p,.55,2.2),fleck(p+z,.55,2.2),${f2},fw);lege(e,fleck(p,.8,1.6),fleck(p+z,.8,1.6),mix(${f1},${f2},.4),fw);diffuseColor.rgb=e;`
      : `vec2 p=vec2(vP.x,-vP.y);${FW}vec2 z=zumLicht()*.16;vec3 e=mix(${f1},${lin('#e4dccd')},.45)*.92;
        for(int i=0;i<6;i++){float a=float(i),y=-17.+a*a*.55+a*2.6,k=.5*sin(p.x*(.42+a*.06)+a*2.1)+.16*sin(p.x*1.3+a*4.),q=p.x+z.x,k2=.5*sin(q*(.42+a*.06)+a*2.1)+.16*sin(q*1.3+a*4.);vec3 f=mix(mix(${f1},${lin('#e4dccd')},.4*(1.-a/5.)),${f2},mod(a,2.)*.75)*(.92+.016*a);lege(e,(y+k-p.y)*.35,(y+k2-p.y-abs(z.x)*1.1)*.35,f,fw*.35);}
        {vec2 q=p*.42,n=floor(q),v=fract(q)-.5;float h=hs(n+3.);if(h>.62&&p.y>-7.){vec2 o=(vec2(hs(n+7.),hs(n+11.))-.5)*.4;float r=.1+.12*hs(n+5.);lege(e,fleck((v-o)*vec2(1.,1.5),h,r),fleck((v-o+z*.3)*vec2(1.,1.5),h,r),mix(${f2},${nass ? lin('#d8efe6') : f1},.5)*(h>.8?1.06:.93),fw*.42);}}diffuseColor.rgb=e;`); };
  /** Himmel aus Tonpapier: Sonnenscheibe, Wolken und drei Hügelketten in Lagen; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(einzeln
      ? `vec2 p=vO.xy;gKante=vec4(.5,.5,0.,0.);vec3 e=mix(${lin('#e9dabc')},${lin('#5a6184')},wert);float fw=length(fwidth(p))*.62,d=length((p-vec2(0.,-9.))*vec2(.8,1.));lege(e,d-9.2,length((p-vec2(0.,-9.)+zumLicht()*.3)*vec2(.8,1.))-9.2,mix(${lin('#f3e8cf')},${lin('#6a7196')},wert),fw);lege(e,d-6.4,length((p-vec2(0.,-9.)+zumLicht()*.3)*vec2(.8,1.))-6.4,mix(${lin('#bfd8d8')},${lin('#7c84ac')},wert),fw);gl_FragColor=vec4(e,1.);`
      : `float y=vO.y+7.,fw=length(fwidth(vO.xy))*.62;vec2 q=vO.xy,z=zumLicht()*vec2(.35,-.35);z.y=.3;gKante=vec4(.5,.5,0.,0.);vec3 e=mix(${lin(dir > 0 ? '#b9d9de' : '#f2cfa6')},${lin('#3d4673')},wert);
        {vec2 c=vec2(${dir > 0 ? '-5.,7.2' : '5.,6.6'});for(int i=0;i<3;i++){float r=4.6-float(i)*1.3;lege(e,length(vec2(q.x,y)-c)-r,length(vec2(q.x,y)-c+z)-r,mix(mix(${lin(dir > 0 ? '#cfe5e2' : '#f7dcb6')},${lin('#fff6da')},float(i)*.5),mix(${lin('#4a548a')},${lin('#e6e8f6')},float(i)*.5),wert),fw);}}
        for(int i=0;i<5;i++){float a=float(i),h=hs(vec2(a,${o}));vec2 c=vec2((a-2.)*7.5+(h-.5)*4.,6.4+4.*hs(vec2(a,${o}+4.))),v=vec2(q.x,y)-c,u=v+z;float d=min(min(length(v)-1.25,length(v-vec2(1.35,-.3))-.95),min(length(v+vec2(1.4,.35))-.9,length(v-vec2(2.3,-.55))-.6)),s=min(min(length(u)-1.25,length(u-vec2(1.35,-.3))-.95),min(length(u+vec2(1.4,.35))-.9,length(u-vec2(2.3,-.55))-.6));d=max(d,-v.y-.75);s=max(s,-u.y-.75);lege(e,d,s,mix(${lin('#fdf7ea')},${lin('#8b93bb')},wert)*(.95+.05*h),fw);}
        for(int i=0;i<3;i++){float a=float(i),x=q.x*(.2+.07*a)+${o}+a*9.,x2=x+z.x*(.2+.07*a),h=3.6-1.25*a+1.1*sin(x)+.5*sin(x*2.3+a),h2=3.6-1.25*a+1.1*sin(x2)+.5*sin(x2*2.3+a);vec3 b=mix(mix(${lin(dir > 0 ? '#9fc0ba' : '#d9ac84')},${lin(gruen ? '#8fae6a' : '#c0a767')},a*.5),mix(${lin('#4c5688')},${lin('#39436c')},a*.5),wert);lege(e,(y-h)*.8,(y-h2-.3)*.8,b,fw);}gl_FragColor=vec4(e,1.);`));
    m.position.set(0, 7, -29); sc.add(m);
  }

  return {
    ...stil, boden, wasser, tisch, gras, steine, mauer, ruine, schleier, geist, stoff, form, wirkung, laut, rauch, blitz, satellit, orbital, duellBoden, himmel, schild, zeichnung, tafel: null,
    ...(land && { merke, hoehe: land.hoehe, facetten: land.netz }), raster: [0x3b2f28, .16], sockel: '#c79c68',
    weg() { stil.weg(); ufer.value?.dispose(); for (const f of [...eigene, ...Object.values(teile)]) f.dispose(); for (const t of [rauch, blitz, treffer]) t.dispose(); papp?.dispose(); papphaus?.dispose(); for (const m of Object.values(glut)) m.dispose(); },
  };
}
