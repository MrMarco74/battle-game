// Voxel: eine Welt aus kleinen Würfeln, klar beleuchtet, mit spiegelndem Wasser. Aufbau siehe doku/grafikstile.md.
// Formen: voxel/wuerfel.js (Baukasten), voxel/figuren.js (Einheiten, Gebäude, Bewuchs), voxel/gelaende.js (Boden aus Würfelsäulen).
import * as T from 'three';
import { lin, RAUSCH_GLATT, bild, zufall, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { KOPF, AUS } from './gemeinsam/filter.js';
import { schrumpfe } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { FUGEN, wuerfel, saeulen, wurf } from './voxel/wuerfel.js';
import { EINHEITEN, HAEUSER, FORMEN, BAUM, bewuchs } from './voxel/figuren.js';
import { gelaende, farben, breit, HOCH, WASSER } from './voxel/gelaende.js';

const DUNKEL = '#1b202c', KLEIN = .0625; // KLEIN: Würfel von Bäumen, Mauern und Trümmern auf der Karte, halb so gross wie die des Bodens

// ---- Lichtrechnung: klare Flächen, warmes Licht, kühler Schatten. Figuren bleiben auch nachts hell genug ----
tauscheShader({ bias: 0, stoff: stoffBild(`float nachts=1.-smoothstep(.35,.9,hell.r);licht=mix(dunkel,hell,smoothstep(0.,.62,gLicht))*(.94+.1*oben);
      if(figur)licht=mix(licht,vec3(1.,.98,1.),.1+.34*nachts);`) });

// ---- Bildfilter: Schatten in Ecken und Spiegelung im Wasser, danach Sättigung, Rand und Trennstreifen ----
const ERST = KOPF + `uniform mat4 zurueck;
vec3 ort(vec2 u,float t){vec4 a=zurueck*vec4(vec3(u,t)*2.-1.,1.);return a.xyz/a.w;}
void main(){float d0=ld(vUv),r=clamp(mix(.4,.4,ist)*aufl.y/(d0*.536),2.,60.),o=0.;vec4 k=texture2D(tK,vUv);
  for(int i=0;i<16;i++){float w=float(i)*2.39996+.4,q=r*sqrt((float(i)+.5)/16.);vec2 u=vec2(cos(w),sin(w))*px*q;float a=ld(vUv+u),b=ld(vUv-u),v=d0-(a+b)*.5;o+=smoothstep(.01,.22,v)*(1.-smoothstep(.5,1.4,v));}
  vec3 c=texture2D(tF,vUv).rgb*mix(vec3(1.),vec3(.34,.36,.5),min(1.,o/16.*1.3));
  if(k.a>.12&&k.a<.4){vec3 p=ort(vUv,texture2D(tD,vUv).x),v=normalize(p-ort(vUv,0.)),s=vec3(v.x,-v.y,v.z);mat4 hin=inverse(zurueck);vec3 f=mix(vec3(.42,.74,1.),vec3(.1,.15,.38),wert);float l=.12,m=1.;
    for(int i=0;i<18;i++){vec4 q=hin*vec4(p+s*l,1.);vec2 u=q.xy/q.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float t=ld(u),x=q.w-t;if(x>.03&&x<.6&&texture2D(tK,u).a<.1){f=texture2D(tF,u).rgb;m=1.25;break;}l*=1.22;}
    c=mix(c,f,min(.6,(.1+.62*pow(1.-abs(v.y),3.))*m));}
  gl_FragColor=vec4(c,d0);}`;
const DANN = KOPF + `void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;vec3 c=pow(clamp(texture2D(tF,vUv).rgb,0.,1.),vec3(.4545));
  float h=dot(c,vec3(.3,.59,.11));c=clamp(mix(vec3(h),c,1.1),0.,1.);c=mix(c,c*c*(3.-2.*c),.22);vec2 v=vUv-.5;c*=1.-.26*dot(v,v)*(1.-ist);
  if(s<14.*gr){float w=8.*gr,z=s/gr-4.*step(.5,fract((gl_FragCoord.y+gl_FragCoord.x*.2)/w/2.));c=mix(c,c*.55,step(z,9.));c=mix(c,vec3(.1,.12,.17),step(z,6.));if(z<3.)c=mix(vec3(.94,.95,.98),vec3(.62,.67,.8),wert);}
  gl_FragColor=vec4(pow(c,vec3(2.2)),1.);${AUS}}`;

// ---- Schilder: dunkle Tafel mit gestuften Ecken, links das Zeichen der Seite ----
const SEITE = { '#5aa0f2': '#2f86e8', '#f0553c': '#e63e2a', '#5fd0a8': '#1fb088' }, HELL = { '#5aa0f2': '#4aa8ff', '#f0553c': '#ff5138', '#5fd0a8': '#35e6b0' };
const SCHRIFT = 'system-ui,-apple-system,"Segoe UI",sans-serif';
/** Rechteck mit treppenförmigen Ecken */
const tafel = (g, x, y, b, h, s, f) => { g.fillStyle = f; g.fillRect(x + s, y, b - 2 * s, h); g.fillRect(x, y + s, b, h - 2 * s); };
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const f = HELL[farbe] ?? farbe, tief = SEITE[farbe] ?? farbe, knapp = lp < 35; g.globalAlpha = matt ? .66 : 1;
  tafel(g, 3, 4, 186, 72, 6, '#0c0f16'); tafel(g, 6, 7, 180, 66, 6, f); tafel(g, 11, 12, 170, 56, 5, DUNKEL); g.fillStyle = tief; g.fillRect(11, 17, 46, 46); g.fillRect(16, 12, 41, 56);
  g.fillStyle = '#fff'; if (seite === 'B') ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'].forEach((z, j) => [...z].forEach((c, i) => { if (c === '#') g.fillRect(16 + i * 5, 22 + j * 5, 5, 5); })); else for (let j = 0; j < 7; j++) g.fillRect(31 - j * 2.5, 22 + j * 5, 6 + j * 5, 5);
  g.fillStyle = knapp ? '#ff8a70' : '#fff'; g.font = `800 42px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 99 : 118, 36); if (zeichen) { g.fillStyle = '#ffd23e'; g.font = `800 31px ${SCHRIFT}`; g.fillText(zeichen, 157, 36); }
  for (let i = 0; i < 10; i++) { g.fillStyle = lp > i * 10 ? (knapp ? '#ff5138' : f) : '#3b4356'; g.fillRect(63 + i * 11.4, 57, 9.4, 8); }
  if (rg) { tafel(g, 193, 4, 72, 72, 6, '#0c0f16'); tafel(g, 196, 7, 66, 66, 6, '#ffd23e'); tafel(g, 201, 12, 56, 56, 5, DUNKEL); winkel(g, 229, 40, rg); }
}
/** Übrige Beschriftungen: 'frage' (letzte bekannte Position), 'bau' (Buchstabe über Gebäuden), 'text' (Schadenszahlen) */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba') {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  if (was === 'text') { g.lineJoin = 'miter'; g.miterLimit = 3; g.lineWidth = 16; g.strokeStyle = '#0c0f16'; g.strokeText(s, 192, 51); g.strokeText(s, 192, 48); g.fillStyle = { '#ff8a70': '#ff7a5c' }[farbe] ?? '#fff'; g.fillText(s, 192, 48); return; }
  const m = c.width / 2, e = m / 8, frage = was === 'frage'; tafel(g, 0, 0, 2 * m, 2 * m, e, '#0c0f16'); tafel(g, e * .6, e * .6, 2 * m - e * 1.2, 2 * m - e * 1.2, e, frage ? '#aeb6c8' : HELL[farbe] ?? farbe); tafel(g, e * 1.8, e * 1.8, 2 * m - e * 3.6, 2 * m - e * 3.6, e, DUNKEL);
  g.fillStyle = '#fff'; g.font = `800 ${m * (s.length > 1 ? .72 : 1.04)}px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(frage ? '?' : s, m, m * 1.07);
}

// ---- Kleid der Seite: Schiefer in Stufen, klare Kanten, kräftige Farben ----
const FELD = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' shape-rendering='crispEdges'%3E%3Cpath d='M0 0h24v24H0zM24 24h24v24H24z' fill='%23ffffff' opacity='.028'/%3E%3Cpath d='M0 23h48v1H0zM0 47h48v1H0zM23 0h1v48h-1zM47 0h1v48h-1z' opacity='.2'/%3E%3C/svg%3E")`;
const STUFE = s => `polygon(${s}px 0,calc(100% - ${s}px) 0,calc(100% - ${s}px) ${s}px,100% ${s}px,100% calc(100% - ${s}px),calc(100% - ${s}px) calc(100% - ${s}px),calc(100% - ${s}px) 100%,${s}px 100%,${s}px calc(100% - ${s}px),0 calc(100% - ${s}px),0 ${s}px,${s}px ${s}px)`;
export const kleid = {
  variablen: { '--dunkel': '#232a39', '--hell': '#f5f8ff', '--matt': '#b9c3d8', '--text': '#dfe6f4', '--leise': '#a4afc6', '--akzent': '#7ed957', '--auf-akzent': '#0f2410', '--A': '#6bb8ff', '--B': '#ff8a76', '--leiste': '#262e3ff5', '--knopf': '#3a4560', '--feld': '#2f384d', '--eingabe': '#1a202d', '--linie': '#4a5673', '--schleier': '#0f1624b8', '--balken': '#161b27', '--vitrine': '#74c3ea', '--radius': '0px', '--radius-gross': '0px' },
  css: `
header,footer,#blatt:not(.durch):not(.titel),#blatt.durch>div,.reihe.unten{background-image:${FELD}}
header{box-shadow:0 4px 0 #161b27,0 8px 14px #0008}header::after{content:'';position:absolute;left:0;right:0;bottom:-4px;height:4px;background:repeating-linear-gradient(90deg,var(--seite) 0 12px,#161b27 12px 16px)}
footer{border-top:4px solid #161b27;box-shadow:0 -6px 14px #0006}
@media(min-width:800px){footer{border:4px solid #161b27;border-bottom:0}}
button{border:0;box-shadow:inset 0 3px 0 #ffffff24,inset 0 -4px 0 #0000004d;padding-bottom:13px}button:active{box-shadow:inset 0 4px 0 #00000059;transform:translateY(1px)}
button.haupt{box-shadow:inset 0 3px 0 #ffffff6b,inset 0 -4px 0 #2f7a22}
#menue,.intro .weg{border:0;box-shadow:none}
#blatt.durch>div{border:4px solid #161b27;box-shadow:inset 0 4px 0 #ffffff1c,10px 10px 0 #0b101a70}
#blatt h2{border-bottom:4px solid;border-image:repeating-linear-gradient(90deg,#4a5673 0 8px,#0000 8px 12px) 4;padding-bottom:7px}
#blatt.titel button:not(.haupt){background:#323c54f2}
#vitrine{border:4px solid #161b27;border-radius:0}
#blatt dd,.gegner i{border:2px solid #0f131c}#blatt dd span{line-height:21px}
#blatt dd i,.gegner i b{-webkit-mask:repeating-linear-gradient(90deg,#000 0 8px,#0000 8px 10px);mask:repeating-linear-gradient(90deg,#000 0 8px,#0000 8px 10px)}
#schritte span{border:2px solid #4a5673}#schritte .jetzt{border-color:#7ed957}
.intro .weg{color:#f5f8ff;background:#0f1624b0}
.gegner{border-top:0;text-shadow:none;isolation:isolate;padding:18px 22px 18px 34px;color:#f5f8ff}.quer .gegner+.gegner{border-left:0}
.gegner::before{content:'';position:relative;z-index:-1;grid-area:1/1/4/3;margin:-9px -12px -9px -24px;clip-path:${STUFE(6)};background:linear-gradient(90deg,var(--seite) 0 14px,#0c0f16 14px 18px,#232a39f5 18px)}
.gegner b{grid-area:1/1}.gegner span{grid-area:1/2}.gegner i{grid-area:2/1/3/3;height:14px;border-radius:0}.gegner em{grid-area:3/1/4/3;color:#b9c3d8}
.gegner.treffer{animation:none}
.welt{border:4px solid #161b27;border-radius:0}.stand b{color:#f5f8ff}
`,
};

export function macheStil(werte) {
  const { W, H, S3, gruen, leicht, spar } = werte, einzeln = W * H === 1, VX = breit(S3);
  const LAUB = gruen ? ['#4fae35', '#6cc944', '#37892b'] : ['#b09a34', '#c9b548', '#8d7a28'];
  const FARBEN = { laub: LAUB[0], laub2: LAUB[1], laub3: LAUB[2], nadel: gruen ? '#2c8246' : '#5c7d3c', nadel2: gruen ? '#3b9a55' : '#6f9248', nadel3: gruen ? '#216a38' : '#4a6830', busch: gruen ? '#5dbb3c' : '#b8a43e', holz: '#7f5231', kern: '#e8cfa0', duerr: '#c98f3e', duerr2: '#a06c2c', fels: '#8f939e', fels2: '#a9adb8', tot: '#7a6250', hut: '#a23fb8', hut2: '#d85fa8', punkt: '#f3e6ff' };
  const eigene = [], glut = {}, wst = {}; const merke = g => { eigene.push(g); return g; };
  const wuerfelstoff = art => wst[art] ??= wuerfelStoff(art, art === 'figur' ? { metalness: 1 } : {});
  /** Bauplan zu Netzen. art: figur (färbbar), haus oder baum */
  const falte = (f, art, licht, v) => () => { const b = wuerfel(v); f(b); return b.fertig(n => n === 'glut' ? glut[licht] ??= std({ color: 0, emissive: licht, emissiveIntensity: 1 }) : wuerfelstoff(art)); };
  const formen = {};
  Object.entries(EINHEITEN).forEach(([n, f], i) => { formen[n] = falte(f, 'figur', i < 20 ? '#ffb02e' : '#e6ff5a'); });
  for (const [n, f] of Object.entries(HAEUSER)) formen[n] = falte(f, 'haus', '#ffd05e');
  for (const [n, f] of Object.entries(bewuchs(FARBEN))) formen[n] = falte(f, 'baum', '#ffffff', BAUM);
  const g = macheGeruest('voxel', {
    seite: SEITE, filter: { ...(spar ? {} : { erst: ERST }), dann: DANN },
    lichter: ['#fff6e0', '#7c8cc4', '#a3b2dc', '#434d7a', '#2b3242'], weich: leicht ? 0 : 3, formen, rauschen: RAUSCH_GLATT + FUGEN,
  }, werte), { wert, std, eigen, roh, macheLaut, stil } = g;
  const zf = v => v.toFixed(4), setze = (m, s) => { if (m) m.material = s; };

  // ---- Stoffe aus Würfeln ----
  const zusatz = (m, kopf) => { const vor = m.onBeforeCompile; m.onBeforeCompile = s => { vor(s); s.vertexShader = kopf + s.vertexShader; }; return m; };
  /** Modelle aus wuerfel(). Beim Kopieren gehen Shaderzusätze verloren, deshalb macht jede Kopie einen neuen Stoff */
  function wuerfelStoff(art, o = {}) {
    const v = art === 'baum' ? BAUM : art === 'form' ? KLEIN : .25, f = { geist: 'vec3 f=diffuseColor.rgb*(.86+.14*min(1.,dot(abs(c),vec3(.6))));', wrack: 'vec3 f=(c.r<0.?vec3(.16)*(.5+.5*k):mix(vec3(dot(c,vec3(.33))),c,.3)*.34)+.012;' }[art] ?? 'vec3 f=c.r<0.?(k<1.?diffuseColor.rgb*mix(vec3(.3,.3,.42),vec3(1.),k):mix(diffuseColor.rgb,vec3(1.),(k-1.)*.5)):c*mix(vec3(1.),TON,.5);';
    const m = zusatz(eigen({ vertexColors: true, ...o }, 'wuerfel' + art, `{vec3 c=vE.yzw;float k=-c.r;${f.replace('TON', art === 'figur' ? 'vec3(1.)' : 'min(diffuseColor.rgb*vColor.rgb/max(abs(c),vec3(1e-3)),vec3(1.25))')}diffuseColor.rgb=f*vE.x*fuge(vP/${zf(v)},vN,${art === 'baum' ? '.2' : '.3'},${art === 'baum' ? '.12' : '.09'});}`, { vertex: 'vE=vec4(ecke,color);vN=normal;', kopf: 'varying vec4 vE;varying vec3 vN;', stelle: '#include <color_fragment>' }), 'attribute float ecke;\n');
    m.clone = () => { const n = wuerfelStoff(art, o); n.color.copy(m.color); return n; }; return m;
  }
  // Wasser wogt je Säule: ruhige Höhe je Würfel, dazu eine langsame Dünung. Die Welle ist überall dieselbe Funktion, deshalb bleiben Nachbarn dicht
  const WELLE = 'attribute vec3 ecke;uniform float zeit;\nfloat welle(vec2 p){return .034*sin(p.x*1.7+zeit*.8)+.026*sin(p.y*2.3-zeit*.63+p.x*.6)+.05*(fract(sin(dot(floor(p*8.),vec2(12.99,78.23)))*43758.55)-.5);}\n';
  /** Boden und Wasser aus saeulen(). d: Kanten eines Würfels, x0: Versatz quer in Würfeln */
  const saeulenStoff = (name, [dx, dy, dz], x0 = 0, stark = 1) => zusatz(eigen({ vertexColors: true, roughness: .2 }, 'boden' + name, `{vec3 c=vColor.rgb,q=vec3(vP.x/${zf(dx)}+${zf(x0)},vP.y/${zf(dy)},vP.z/${zf(dz)});float nass=step(.0001,abs(vW.x)),f=fuge(q,vN,.24,.13);
    if(nass>.5){float w=vW.y;f=1.+.16*(hs(floor(vec2(q.x,q.z-vN.z*.5))+3.)-.5)*(1.-smoothstep(.25,.7,max(fwidth(q.x),fwidth(q.z))));vec3 a=abs(fract(q)-.5),b=max(fwidth(q),vec3(1e-4));float r=max(vN.y,0.)*max(smoothstep(.5-.09-b.x,.5,a.x),smoothstep(.5-.09-b.z,.5,a.z));c=mix(c,vec3(.75,.95,1.),r*.2*(1.-smoothstep(.2,.6,max(b.x,b.z))));float nah=1.-smoothstep(.12,.4,max(b.x,b.z));c*=vN.y>.5?1.+w*(.8+1.4*nah):mix(.92,.62,nah);c=mix(c,vec3(.85,.97,1.),smoothstep(.055,.085,w)*.35*max(vN.y,0.));gDirekt=.25*step(.5,vN.y);}
    else{f*=vN.y>.5?1.:.8;}diffuseColor.rgb=c*f;}`, { vertex: `vN=normal;vW=vec2(0.);if(abs(ecke.y)>.00001){float w=welle(ecke.xy*${zf(.125 / dz)})*${zf(stark)};vW=vec2(1.,w);transformed.y+=w*ecke.z;}`, kopf: 'varying vec3 vN;varying vec2 vW;', stelle: '#include <color_fragment>' }), WELLE);

  // ---- Boden: jedes Feld aus Würfelsäulen, das Wasser gehört dazu ----
  const land = einzeln ? null : gelaende({ ...werte, spar: spar || leicht }), boden = () => saeulenStoff('land', [VX, HOCH, .125], .5), unsichtbar = () => { const m = std(); m.visible = false; return m; };
  const wasser = unsichtbar;

  // ---- Rahmen aus Schieferblöcken auf einem Tisch aus grossen Platten ----
  function tisch([schnitt, rahmen, marken, platte]) {
    setze(schnitt, unsichtbar()); if (schnitt) schnitt.castShadow = false;
    if (rahmen) {
      rahmen.geometry.computeBoundingBox(); const { x, z } = rahmen.geometry.boundingBox.max, b = 1.35, o = -.2, kasten = (x0, x1, y0, y1, z0, z1) => new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), L = [];
      // Zwei Stufen, damit auch der Rahmen gebaut aussieht
      for (const [a, e, y] of [[0, b, o - .25], [.25, b - .25, o]]) L.push(kasten(a - x, x - a, -1.15, y, a - z, e - z), kasten(a - x, x - a, -1.15, y, z - e, z - a), kasten(a - x, e - x, -1.15, y, e - z, z - e), kasten(x - e, x - a, -1.15, y, e - z, z - e));
      rahmen.geometry.dispose(); rahmen.geometry = merke(vereine(L));
      rahmen.material = eigen({ roughness: .2 }, 'rahmen', `{vec3 q=vP/.25;vec2 g=floor((q-vN*.5).xz/4.);diffuseColor.rgb=mix(${lin('#3a4256')},${lin('#454e65')},hs(g+floor(q.y-.01)))*(vP.y>${zf(o - .01)}?1.12:.9)*fuge(q,vN,.3,.12);}`, { vertex: 'vN=normal;', kopf: 'varying vec3 vN;' });
    }
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: '#dfe7f8', transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2 }, 'tisch', `{vec3 q=vec3(vP.x,0.,vP.z);diffuseColor.rgb=mix(${lin('#453730')},${lin('#4e3f37')},hs(floor(q.xz/2.)+4.))*fuge(q/2.,vec3(0.,1.,0.),.35,.1)*fuge(q/.5,vec3(0.,1.,0.),.16,.14);}`));
  }
  /** Mehrere Quader als ein Netz mit Ort, Richtung und Bildlage */
  const vereine = L => { const n = new T.BufferGeometry(), Q = L.map(q => q.toNonIndexed()); for (const a of ['position', 'normal', 'uv']) n.setAttribute(a, new T.Float32BufferAttribute(Q.flatMap(q => [...q.attributes[a].array]), Q[0].attributes[a].itemSize)); for (const q of [...L, ...Q]) q.dispose(); return n; };

  // ---- Bewuchs und Mauern stehen gerade auf dem Würfelraster ----
  const stufig = new Map(), VIERTEL = Math.PI / 2, rund = (a, v) => Math.round(a / v) * v, weiss = new T.Color(1, 1, 1);
  /** Abgeschrägte Mauer als Treppe. Alle anderen Formen bleiben */
  const treppe = G => {
    if (!stufig.has(G)) { let schraeg = false; if (!G.userData.wuerfel) { const p = G.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - .5) < 1e-4 && p.getX(i) > .1) schraeg = true; } stufig.set(G, schraeg ? merke(vereine([1, .875, 1, .75, .625, .5].map((h, i) => new T.BoxGeometry(.06, h, .08).translate(i * .06 - .15, h / 2, 0)))) : G); }
    return stufig.get(G);
  };
  function raste(G, L) {
    const v = G.userData.wuerfel; if (v && v !== BAUM) return [G, L]; // Gebäude stehen schon richtig
    const Q = []; G.computeBoundingBox(); const M = G.boundingBox.getSize(new T.Vector3());
    for (const q of L) {
      const n = [...q]; n[3] = Math.round(q[3] / VIERTEL) * VIERTEL; n[6] = n[7] = 0; if (q[8]) n[8] = q[8].clone();
      if (v) { const k = KLEIN / v * (q[4] < .1 ? .75 : q[4] < .2 ? 1 : 1.25); n[4] = n[5] = k; n[9] = k; n[0] = rund(q[0], KLEIN); n[2] = rund(q[2], KLEIN); n[1] = rund(land.hoch(n[0], n[2]), KLEIN); }
      else {
        if (Math.abs(q[7] || 0) > .7) continue; // Dachsparren hätten auf dem Raster keinen Halt
        const quer = Math.abs(Math.round(q[3] / VIERTEL)) % 2 === 1, masz = (k, l, min) => Math.max(min, Math.round(k * l / KLEIN)) * KLEIN, b = masz(q[4], M.x, 1), h = masz(q[5], M.y, 1), t = masz(q[9] ?? q[4], M.z, M.y > .9 && q[4] > .3 ? 2 : 1);
        n[4] = b / M.x; n[5] = h / M.y; n[9] = t / M.z; const [dx, dz] = quer ? [t, b] : [b, t]; n[0] = rund(q[0] - dx / 2, KLEIN) + dx / 2; n[2] = rund(q[2] - dz / 2, KLEIN) + dz / 2; n[1] = rund(q[1], KLEIN);
      }
      Q.push(n);
    }
    return [treppe(G), Q];
  }
  const nichts = () => []; // Halme und Kiesel sind Würfel und stecken schon im Boden
  const mauer = () => eigen({}, 'mauer', `{vec3 c=vColor.rgb;float mx=max(c.r,max(c.g,c.b)),zi=step(c.g*1.58,c.r);vec3 q=vM/${zf(KLEIN)},z=floor(q-vN*.5);float h=hs(z.xz+z.y*7.3);vec3 e=mix(mix(${lin('#7f8594')},${lin('#efe3ca')},smoothstep(.07,.4,mx)),h>.7?${lin('#d9714d')}:h<.2?${lin('#99432c')}:${lin('#bf5538')},zi);diffuseColor.rgb=e*(.8+.2*smoothstep(0.,.35,vU))*fuge(q,vN,.26,.14);}`,
    { vertex: 'vM=(instanceMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(instanceMatrix)*normal);vU=position.y*length(instanceMatrix[1].xyz);', kopf: 'varying vec3 vM,vN;varying float vU;', stelle: '#include <color_fragment>' });
  const teile = {};
  /** Mine und Panzersperre als kleine Modelle */
  const form = was => { if (!FORMEN[was]) return null; if (!teile[was]) { const b = wuerfel(KLEIN); FORMEN[was](b); teile[was] = merke(b.netz()); } return new T.Mesh(teile[was], wuerfelstoff('form')); };

  // ---- Nebel, letzte bekannte Position, eigene Stoffe ----
  const schleier = () => roh(`vec2 q=vO.xz/vec2(${zf(VX)},.125)+vec2(.5,0.),z=floor(q),b=floor(q/2.);float n=ns(b*.16+vec2(zeit*.06,3.)),h=hs(z);vec3 e=mix(mix(${lin('#6d768e')},${lin('#8790a8')},floor(n*4.)/3.),mix(${lin('#1b2340')},${lin('#2a345a')},floor(n*4.)/3.),wert)*fuge(vec3(q.x,0.,q.y),vec3(0.,1.,0.),.2,.1);gl_FragColor=vec4(e,.7+.08*h);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => wuerfelStoff('geist', { color: '#dfe8f7', transparent: true, opacity: .62 });
  /** Flutwasser: über den gefluteten Feldern steht ein Würfel hoch Wasser, aus denselben Säulen wie der See */
  function flutwasser() {
    const m = saeulenStoff('land', [VX, HOCH, .125], .5); m.onBeforeRender = (_, sc, cam, geo, o) => {
      if (!o || o.userData.flut) return; o.userData.flut = true; const I = geo.index, P = geo.attributes.position, n = I ? I.count : P.count, Z = new Set(); let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
      for (let i = 0; i < n; i += 3) {
        const E = [0, 1, 2].map(k => { const v = I ? I.getX(i + k) : i + k; return [P.getX(v) / VX + .5, P.getZ(v) * 8]; }), X = E.map(e => e[0]), Y = E.map(e => e[1]), k = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
        for (let y = Math.floor(Math.min(...Y)); y < Math.max(...Y); y++) for (let x = Math.floor(Math.min(...X)); x < Math.max(...X); x++) { const p = [x + .5, y + .5], s = [k(E[0], E[1], p), k(E[1], E[2], p), k(E[2], E[0], p)]; if (s.every(q => q >= -1e-6) || s.every(q => q <= 1e-6)) { Z.add(x + ',' + y); a0 = Math.min(a0, x); b0 = Math.min(b0, y); a1 = Math.max(a1, x); b1 = Math.max(b1, y); } }
      }
      if (!Z.size) return; const da = (x, y) => Z.has(x + ',' + y), leer = { h: -1, f: '#000000', u: '#000000' };
      o.geometry = saeulen({ nx: a1 - a0 + 1, nz: b1 - b0 + 1, x0: (a0 - .5) * VX, z0: b0 / 8, d: [VX, HOCH, .125], saeule: (i, j) => { const x = a0 + i, y = b0 + j; if (!da(x, y)) return leer; const am = land.feld((x + .5 - .5) * VX + VX / 2, (y + .5) / 8), rand = [[1, 0], [0, 1]].some(([p, q]) => { const [c, r] = land.feld((x + p) * VX + VX / 2, (y + q + .5) / 8); return da(x + p, y + q) && (c !== am[0] || r !== am[1]); }), tief = [1, 3, 6].filter(r => da(x + r, y) && da(x - r, y) && da(x, y + r) && da(x, y - r)).length; return { h: 5, wasser: true, f: rand ? '#0b4272' : WASSER[tief], u: WASSER[3] }; } });
    }; return m;
  }
  const kasten = merke(new T.BoxGeometry(.11, .11, .11)), bolzen = merke(new T.BoxGeometry(.13, .5, .13)), strahl = merke(new T.BoxGeometry(.13, 1.4, .13));
  const tausche = (m, neu) => { m.onBeforeRender = (_, sc, cam, geo, o) => { if (o && o.geometry !== neu) { o.geometry.dispose(); o.geometry = neu; } }; return m; };
  /** Stoffe, die sonst aus dem Code kommen. Nichts zurückgeben heisst: der gewohnte bleibt */
  const stoff = (was, normal, w) => {
    if (was === 'damm') return eigen({ roughness: .2 }, 'damm', `{vec3 q=vP/.125;diffuseColor.rgb=mix(${lin('#aeb3bf')},${lin('#c6cad3')},step(.5,fract(q.y/8.)))*fuge(q,vN,.24,.1);}`, { vertex: 'vN=normal;', kopf: 'varying vec3 vN;' });
    if (was === 'truemmer') return tausche(std({ color: '#8d7a66' }), kasten);
    if (was === 'geschoss') return tausche(normal, w === 'strahl' ? strahl : bolzen);
    if (was === 'wrack') return wuerfelStoff('wrack', { metalness: 1 });
    if (was === 'flut') return flutwasser();
    if (HELL[w] && 'color' in normal && was !== 'feld') normal.color.set(HELL[w]);
  };

  // ---- Wirkungen: Haufen aus Würfeln, schräg von oben gemalt ----
  /** Ein Würfel: Deckel, linke und rechte Seite. s: halbe Breite */
  const klotz = (q, x, y, s, [a, b, c]) => { const h = s * .58, f = (P, k) => { q.fillStyle = k; q.strokeStyle = k; q.lineWidth = .8; q.beginPath(); for (const p of P) q.lineTo(x + p[0] * s, y + p[1]); q.closePath(); q.fill(); q.stroke(); }; f([[-1, -h], [0, -2 * h], [1, -h], [0, 0]], a); f([[-1, -h], [0, 0], [0, s * 1.16], [-1, s * 1.16 - h]], b); f([[1, -h], [0, 0], [0, s * 1.16], [1, s * 1.16 - h]], c); };
  /** Haufen in einem Gitter, von hinten nach vorn gemalt. wahl liefert je Würfel die Farben oder nichts */
  const haufen = (n, s, wahl) => bild(256, 256, q => { const L = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) { const f = wahl(i, j, k, Math.hypot(i, j, k)); if (f) L.push([i, j, k, f]); } L.sort((a, b) => a[0] + a[2] + a[1] - b[0] - b[2] - b[1]); for (const [i, j, k, f] of L) klotz(q, 128 + (i - k) * s, 128 + (i + k) * s * .58 - j * s * 1.16, s, f); });
  const GRAU = [['#ffffff', '#c3c8d2', '#9aa1b0'], ['#e6e9ef', '#b0b6c2', '#878e9e']], GLUT = [['#fffbe0', '#fff0a0', '#ffd95a'], ['#ffe88a', '#ffc83a', '#ffa62a'], ['#ffc04a', '#ff9428', '#ee6e1a'], ['#ff8438', '#e8561e', '#b93c14'], ['#6a5a5c', '#4c4046', '#362e36']];
  const rauch = haufen(4, 15, (i, j, k, r) => r < 3.3 + wurf(i * 3 + 1, j * 5 + 2, k * 7 + 3) * 1.3 && GRAU[(i + j + k) & 1]);
  const feuer = (n, s, saat) => haufen(n, s, (i, j, k, r) => { const w = wurf(i + saat, j * 3, k * 5); return r < n * .62 + w * n * .42 && (r < n * .62 || w > .55) && GLUT[Math.min(4, Math.max(0, Math.floor(2.1 - (i + j + k) / n * .9 + (wurf(i + saat >> 1, j >> 1, k >> 1) - .5) * 2.5)))]; });
  const blitz = feuer(5, 13, 3), treffer = feuer(6, 11, 11);
  const wirkung = schrumpfe({ tone: (c, hell) => c.lerp(weiss, hell ? .9 : .7), dreh: false }), stern = macheLaut(treffer);
  /** Fliegende Würfel. zeige(x) stellt sie auf den Zeitpunkt 0 bis 1 */
  function splitter(S, ort, n, kraft, saat = 5) {
    const rn = zufall(saat + Math.round(ort.x * 90 + ort.z * 170) ** 2 % 9973 + 1), I = new T.InstancedMesh(kasten, std({ emissive: '#ffffff', emissiveIntensity: .12 }), n), D = new T.Object3D(), F = ['#fff2b0', '#ffc83a', '#ff8a2a', '#e8562a', '#4a4550', '#6d6772'].map(f => new T.Color(f));
    const L = Array.from({ length: n }, (_, i) => { I.setColorAt(i, F[rn() * F.length | 0]); const v = kraft * (.35 + rn() * .8); return [rn() * 6.283, v, 2 + rn() * 3.2 * kraft, .6 + rn() * 1.7, rn() * 6]; }); I.frustumCulled = false; I.castShadow = true; S.add(I);
    return { zeige(x) { L.forEach(([w, v, h, k, d], i) => { D.position.set(ort.x + Math.cos(w) * v * x * 1.5, Math.max(ort.y + .06, ort.y + h * x - 5.2 * x * x), ort.z + Math.sin(w) * v * x * 1.5); D.rotation.set(d * x, d * x * .7, 0); D.scale.setScalar(k * (x > .65 ? (1 - x) / .35 : 1) + .001); D.updateMatrix(); I.setMatrixAt(i, D.matrix); }); I.instanceMatrix.needsUpdate = true; }, weg() { I.removeFromParent(); I.material.dispose(); I.dispose(); } };
  }
  /** Grosser Treffer: Feuerball aus Würfeln, dazu fliegen echte Würfel */
  const laut = async (S, ort, waffe, dauer, gr = 1) => { const s = splitter(S, new T.Vector3(ort.x, ort.y - 1.2, ort.z), leicht ? 18 : 34, gr * .9); s.zeige(0); await Promise.all([stern(S, ort, waffe, dauer, gr), dauer(760, x => s.zeige(x))]); s.weg(); };
  const mitWerten = (m, u, kopf) => { m.uniforms = { ...m.uniforms, ...u }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', kopf + 'varying vec3 vO;'); return m; };
  /** Satellit: ein Ring aus Bodenwürfeln wächst um das Ziel, darin ein Fadenkreuz */
  async function satellit(sc, ort, { farbe, dauer }) {
    const t = { value: 0 }, f = { value: new T.Color(farbe) }, m = new T.Mesh(new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), mitWerten(roh(`vec2 q=vO.xz*8.,z=floor(q),p=(z+.5)/8.;float r=length(p),R=.3+3.1*sqrt(ta),b=step(abs(r-R),.13),b2=step(abs(r-R*.6),.07),k=step(min(abs(p.x),abs(p.y)),.07)*step(R*.6,r)*step(r,R)*step(.5,mod(z.x+z.y,4.)*.5),i=step(r,R),s=step(abs(r-R-.2),.1);vec3 e=mix(fa,vec3(1.),max(b,k)*.75)*fuge(vec3(q.x,0.,q.y),vec3(0.,1.,0.),.35,.1);
      gl_FragColor=vec4(mix(e,vec3(.05,.06,.1),s*(1.-b)),max(max(b,max(b2,k)),max(i*(.2+.14*hs(z+floor(zeit*7.))),s*.45))*(1.-ta*ta*ta));gKante=vec4(0.);`.replace(/\n/g, ''), { transparent: true, depthWrite: false, depthTest: false }), { ta: t, fa: f }, 'uniform float ta;uniform vec3 fa;'));
    m.position.copy(ort); m.position.y += .25; m.renderOrder = 4; sc.add(m); await dauer(1100, x => { t.value = x; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose();
  }
  /** Orbitalschlag: drei Säulen aus Würfeln ineinander, die äusseren löchrig. Beim Abklingen fliegen Brocken vom Einschlag weg */
  function orbital(sc, ort) {
    const t = { value: 0 }, G = new T.Group(); let brocken = null; G.position.copy(ort); G.position.y += 20; sc.add(G);
    [[.32, 1, '#ffffff', '#fff3b0', 14], [.58, .6, '#ffe27a', '#ffb52e', 11], [.92, .28, '#ff9a34', '#e8562a', 7]].forEach(([r, dicht, a, b, v], i) => {
      const m = new T.Mesh(new T.BoxGeometry(2 * r, 40, 2 * r), mitWerten(roh(`vec3 q=vec3(vO.x,vO.y+zeit*${v}.,vO.z)*4.,n=normalize(cross(dFdx(vO),dFdy(vO)));vec3 z=floor(q-n*.02);float h=hs(z.xz*1.7+z.y*3.1),w=hs(vec2(floor(z.y/3.),${i}.));if(h>${dicht.toFixed(2)}*(.7+.6*w)*ta)discard;vec3 e=mix(${lin(a)},${lin(b)},h*${i ? '1.6' : '.5'})*(abs(n.x)>.5?.86:1.);e*=1.-.25*step(.42,max(abs(fract(q.y)-.5),0.));gKante=vec4(.5,.5,0.,1.);gl_FragColor=vec4(e*1.25,1.);`, { side: i ? T.DoubleSide : T.FrontSide }), { ta: t }, 'uniform float ta;')); G.add(m);
    });
    return { auf(x) { t.value = Math.min(1.4, x * 2); const s = .35 + .75 * Math.min(1, x * 1.6); G.scale.set(s, 1, s); }, ab(x) { brocken ??= splitter(sc, ort, leicht ? 40 : 110, 2.3, 77); brocken.zeige(Math.min(1, .12 + x * .88)); t.value = 1.4 - 1.3 * x; const s = 1.1 - x * .75; G.scale.set(s, 1, s); }, weg() { G.removeFromParent(); for (const m of G.children) { m.geometry.dispose(); m.material.dispose(); } brocken?.weg(); } };
  }

  // ---- Zweikampf und Einzelansicht ----
  const FERN = .5, flaechen = {}, BODEN = farben(gruen);
  /** Bühne im Zweikampf: Würfelboden, hinten steigen Hügel auf */
  function buehne(feld) {
    const dazu = [], FARBE = { E: gruen ? ['#b4e868', '#5da535', '#ffffff', '#ffd23e', '#ff7a6b'] : ['#f3d684', '#a8803a'], W: gruen ? ['#6cbb48', '#3a7a2c'] : ['#cfbd62', '#857433'], S: ['#fff6d8', '#c99f54'], V: ['#d8f25a', '#b887d4'], T: ['#d0c6b8', '#b5653f'] }, nass = feld === '~', L = BODEN[feld] ?? BODEN.E, nx = spar ? 104 : 132, nz = 100, x0 = -nx * FERN / 2, z0 = -34, weich = (x, z) => .5 + .25 * Math.sin(x * .19 + 1.3 * Math.sin(z * .13)) + .25 * Math.sin(z * .31 + x * .07 + 2);
    return saeulen({ nx, nz, x0, z0, d: [FERN, FERN, FERN], unten: -2, dazu, saeule: (i, j) => {
      const x = x0 + (i + .5) * FERN, z = z0 + (j + .5) * FERN, w = wurf(i, j), n = weich(x * 2, z * 2.4), kraut = !nass && FARBE[feld], berg = Math.max(0, -z - 13), h = Math.max(0, Math.round((berg * .24) * (.35 + weich(x * 1.5 + 9, z * .6)) + (berg > 0 ? w * .8 : 0)));
      if (nass && !h) { const nah = Math.abs(x) < 24 && z > -16; return nah ? { h: 0, wasser: true, f: WASSER[n > .62 ? 1 : n > .3 ? 2 : 3], u: WASSER[3] } : { h: 0, f: WASSER[2], u: WASSER[3] }; }
      const M = nass ? BODEN.E : feld === 'G' && h ? ['#8f939e', '#a2a6b0', '#7d818d', '', '#757985'] : L, f = h > 6 && feld === 'G' ? '#f4f7fb' : M[n > .62 ? 1 : n < .34 ? 2 : 0];
      const rand = !h && (feld === 'P' ? Math.abs(z - 1) < .5 && (i & 7) < 4 && '#f0e6c0' : feld === 'H' || feld === 'R' ? (i % 8 === 0 || j % 8 === 0) && L[3] : feld === 'V' ? w > .93 && '#c8e34a' : null); if (!h && kraut && w > .955 && z > -12) { const t = x - .25 + FERN / 2 * (i & 1), g = wurf(j, i, 2); dazu.push([t, t + .125, 0, .125, z, z + .125, kraut[g * 2 | 0]]); if (kraut[2] && g > .4) dazu.push([t, t + .125, .125, .25, z, z + .125, kraut[2 + g * 9 % 3 | 0]]); } return { h, f: rand || f, u: M[4] };
    } });
  }
  const duellBoden = (feld, mesh) => {
    if (einzeln) return eigen({ roughness: .2 }, 'sockel' + feld + gruen, `{vec2 p=vec2(vP.x,-vP.y);vec2 q=p*4.,z=floor(q);float r=max(abs(z.x+.5),abs(z.y+.5));if(r>9.)discard;float w=hs(z+2.);vec3 e=r>8.?${lin('#3a4256')}:w>.72?${lin((BODEN[feld] ?? BODEN.E)[1])}:w<.25?${lin((BODEN[feld] ?? BODEN.E)[2])}:${lin((BODEN[feld] ?? BODEN.E)[0])};diffuseColor.rgb=e*fuge(vec3(q.x,0.,q.y),vec3(0.,1.,0.),.24,.1);}`);
    const m = saeulenStoff('duell', [FERN, FERN, FERN], 0, 1.7); if (mesh.geometry.type === 'PlaneGeometry') mesh.geometry.dispose(); mesh.geometry = flaechen[feld] ??= merke(buehne(feld)); mesh.rotation.set(0, 0, 0); return m;
  };
  /** Sockel der Einzelansicht: ein Sechseck aus Würfeln in zwei Stufen */
  function vitrine({ boden }) {
    const v = .125, n = 24, innen = (i, j, r) => { const x = Math.abs(i + .5 - n / 2) * v, z = Math.abs(j + .5 - n / 2) * v; return Math.max(z, x * .866 + z * .5) < r; };
    boden.geometry.dispose(); boden.geometry = merke(saeulen({ nx: n, nz: n, x0: -n * v / 2, z0: -n * v / 2, d: [v, v, v], unten: 0, saeule: (i, j) => (innen(i, j, 1.2) ? { h: 2, f: innen(i, j, 1.08) ? (i >> 1) + (j >> 1) & 1 ? '#59637f' : '#626d8b' : '#8b97b8', u: '#3a4256' } : innen(i, j, 1.33) ? { h: 1, f: '#465069', u: '#3a4256' } : { h: 0, f: '#000000', u: '#000000' }) }).translate(0, -.2, 0));
    boden.material = saeulenStoff('sockel', [v, v, v]);
  }
  /** Himmel in Stufen mit eckiger Sonne und Wolken aus Klötzen; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const auf = dir > 0, m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(einzeln
      ? `float r=max(abs(vO.x),abs(vO.y+6.));gKante=vec4(.5,.5,0.,0.);vec3 e=mix(${lin('#74c3ea')},${lin('#34427a')},wert);e=mix(e,mix(${lin('#93d6f4')},${lin('#43549a')},wert),step(r,15.)*.6);e=mix(e,mix(${lin('#b8e8fb')},${lin('#5a6cb8')},wert),step(r,10.)*.6);gl_FragColor=vec4(e,1.);`
      : `vec2 z=floor(vO.xy/.5)*.5+.25;float y=z.y+7.,b=floor(clamp((y-1.)/14.,0.,1.)*7.)/7.;gKante=vec4(.5,.5,0.,0.);vec3 e=mix(mix(${lin(auf ? '#bfe9f7' : '#ffd9a0')},${lin(auf ? '#4aa9e6' : '#f0925e')},b),mix(${lin('#3a4a8c')},${lin('#1a2350')},b),wert);
        {vec2 s=abs(z-vec2(${auf ? '-6.,2.2' : '6.,1.7'}));float r=max(max(s.x,s.y),(s.x+s.y)*.72);e=mix(e,mix(${lin('#fff3c4')},${lin('#cfd8ff')},wert),step(r,3.2)*.35);e=mix(e,mix(vec3(1.,.98,.86),${lin('#eef2ff')},wert),step(r,2.1));}
        if(wert>.5&&hs(z*3.1)>.985&&y>5.)e=vec3(.8,.88,1.);
        for(int i=0;i<6;i++){float a=float(i),h=hs(vec2(a,${auf ? '3.' : '31.'}));vec2 c=floor(vec2((a-2.5)*7.+(h-.5)*4.+mod(zeit*.12+20.,40.)-20.,3.+5.*hs(vec2(a,${auf ? '7.' : '35.'})))/.5)*.5,v=z-c;float w=max(step(abs(v.x),2.6)*step(abs(v.y),.5),max(step(abs(v.x+.5),1.6)*step(abs(v.y-.9),.6),step(abs(v.x-.6),.9)*step(abs(v.y-1.7),.5)));e=mix(e,mix(vec3(1.),${lin('#6f7fc0')},wert)*(v.y<-.2?.86:1.),w*.95);}gl_FragColor=vec4(e,1.);`));
    m.position.set(0, 7, -36); sc.add(m);
  }

  return {
    ...stil, boden, wasser, tisch, gras: nichts, steine: nichts, mauer, schleier, geist, stoff, form, wirkung, laut, rauch, blitz, satellit, orbital, duellBoden, vitrine, himmel, schild, zeichnung, tafel: null,
    ...(land && { hoehe: land.hoehe, facetten: G => merke(land.netz(G)), raste }), raster: [0x1b202c, 0], sockel: '#4a5470',
    weg() { stil.weg(); for (const f of eigene) f.dispose(); for (const t of [rauch, blitz, treffer]) t.dispose(); for (const m of [...Object.values(wst), ...Object.values(glut)]) m.dispose(); },
  };
}
