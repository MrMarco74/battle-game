// Diorama: kleine Spielzeugwelt mit runden Kanten, Pastellfarben, weichen Schatten in den Ecken und Unschärfe rund um die Karte. Aufbau siehe doku/grafikstile.md.
// Formen: indie/spielzeug.js (Baukasten), indie/figuren.js (Einheiten, Gebäude, Bewuchs), indie/gelaende.js (Boden aus Facetten).
import * as T from 'three';
import { lin, RAUSCH_GLATT, bild, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { KOPF, EBENE, AUS } from './gemeinsam/filter.js';
import { HAUFEN, schrumpfe, splitter } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { mittelstrich } from './gemeinsam/strasse.js';
import { macheUfer, FLUTRAND, flutrand } from './gemeinsam/ufer.js';
import { spielzeug } from './indie/spielzeug.js';
import { GRUEN } from './gemeinsam/sonderplaene.js';
import { SONDER, EINHEITEN, HAEUSER, FORMEN, bewuchs } from './indie/figuren.js';
import { gelaende, bodenfarben } from './indie/gelaende.js';

const CREME = '#fff6e8', TINTE = '#4a3f58';

// ---- Lichtrechnung: warmes Licht, fliederfarbene Schatten. Figuren bekommen einen hellen Saum und bleiben nachts hell genug ----
tauscheShader({ stoff: stoffBild(`float nachts=1.-smoothstep(.45,.9,hell.r);licht=mix(dunkel,hell,smoothstep(0.,.72,gLicht))*(.94+.09*oben);
      if(figur){licht=mix(licht,vec3(1.,.98,1.),.2+.28*nachts)*1.03;a=mix(a,vec3(1.,.97,.93),.2*pow(1.-clamp(normal.z,0.,1.),2.5));}`) });

// ---- Bildfilter ----
/** Weiche Schatten in Ecken. Das Muster ist an jedem Bildpunkt gleich, sonst gäbe es Korn, das bei Kamerafahrten flimmert */
const ecken = n => KOPF + `void main(){float d0=ld(vUv),r=clamp(mix(.4,.36,ist)*aufl.y/(d0*.536),2.,64.),o=0.;
  for(int i=0;i<${n};i++){float w=float(i)*2.39996+.4,t=sqrt((float(i)+.5)/${n}.),q=r*t;vec2 u=vec2(cos(w),sin(w))*px*q;float a=ld(vUv+u),b=ld(vUv-u),v=d0-(a+b)*.5;o+=smoothstep(.01,.3,v)*(1.-smoothstep(.3,.75,v))*(1.25-.75*t);}
  vec4 f=texture2D(tF,vUv);gl_FragColor=vec4(f.rgb*mix(vec3(1.),vec3(.52,.43,.6),min(1.,o/${n}.*mix(1.5,1.2,ist))),d0);}`;
/** Unschärfe: auf der Karte nur ein Hauch am oberen und unteren Bildrand und nie auf Einheiten, kräftig erst neben der Karte */
const linse = (spar, leicht, hx, hz) => KOPF + RAUSCH_GLATT + EBENE + `
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;vec4 m=texture2D(tF,vUv);vec3 f=m.rgb;${spar ? '' : `
  float k,y=abs(vUv.y-.5),x=abs(vUv.x-.5);if(ist>.5)k=smoothstep(13.,32.,m.a)*6.;else{vec2 q=abs(ebene(vUv))-vec2(${hx},${hz});float a=smoothstep(0.,5.5,max(q.x,q.y));k=a*${leicht ? '3.' : '7.'}*smoothstep(.1,.45,max(x,y))${leicht ? '' : '+(1.-a)*smoothstep(.36,.52,y)*1.7'};}
  k*=gr*(1.-step(.595,texture2D(tK,vUv).b)*(1.-ist));
  if(k>.4){float n=1.;for(int i=1;i<${leicht ? 13 : 24};i++){float w=float(i)*2.39996;vec2 u=vUv+vec2(cos(w),sin(w))*px*k*sqrt(float(i)/${leicht ? 13 : 24}.);vec4 z=texture2D(tF,u);float g=ist>.5?step(m.a-2.,z.a):step(texture2D(tK,u).b,.595);f+=z.rgb*g;n+=g;}f/=n;}`}
  vec2 q=vUv-.5;f*=1.-.24*dot(q,q);f=mix(f,mix(${lin(CREME)},${lin('#b9b2d8')},wert),1.-smoothstep(3.2*gr,4.2*gr,s));gl_FragColor=vec4(f,1.);${AUS}}`;

// ---- Schilder und Tafeln ----
const SEITE = { '#5aa0f2': '#4287dc', '#f0553c': '#e4573f', '#5fd0a8': '#27a87c' }, HELL = { '#5aa0f2': '#7db8f5', '#f0553c': '#ff8a72', '#5fd0a8': '#6fdcb0' }, SCHRIFT = 'ui-rounded,system-ui,-apple-system,"Segoe UI",sans-serif';
/** Schild einer Einheit: Seite, Lebenspunkte, Zeichen, Rang */
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const F = SEITE[farbe] ?? farbe, R = (x, y, b, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, b, h, r); g.fill(); }, marke = (x, b, c) => { g.save(); g.shadowColor = '#3a2c4a90'; g.shadowBlur = 7; g.shadowOffsetY = 3; R(x, 5, b, 66, 33, c); g.restore(); };
  g.globalAlpha = matt ? .64 : 1; marke(5, 184, F); R(9, 9, 176, 58, 29, '#fffaf2'); g.fillStyle = F; g.beginPath(); g.arc(38, 38, 29, 0, 7); g.fill();
  g.fillStyle = g.strokeStyle = '#fffaf2'; g.lineJoin = 'round'; g.lineWidth = 6; g.beginPath(); for (const p of seite === 'B' ? [[38, 23], [53, 38], [38, 53], [23, 38]] : [[38, 25], [52, 49], [24, 49]]) g.lineTo(...p); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = lp < 35 ? '#c8402f' : '#3f3450'; g.font = `800 41px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 106 : 124, 34); if (zeichen) { g.fillStyle = '#a8641c'; g.font = `800 31px ${SCHRIFT}`; g.fillText(zeichen, 159, 34); }
  R(73, 55, 96, 8, 4, '#ddd0cc'); R(73, 55, Math.max(8, .96 * lp), 8, 4, lp < 35 ? '#e4573f' : '#62b563');
  if (rg) { marke(195, 60, TINTE); g.save(); g.translate(225, 38); g.scale(.86, .86); winkel(g, 0, 0, rg); g.restore(); }
}
/** Übrige Beschriftungen: 'frage' (letzte bekannte Position), 'bau' (Buchstabe über Gebäuden), 'text' (Schadenszahlen) */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba') {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  if (was === 'text') { g.lineJoin = 'round'; g.lineWidth = 17; g.strokeStyle = TINTE; g.strokeText(s, c.width / 2, 48); g.fillStyle = '#fffaf2'; g.fillText(s, c.width / 2, 48); return; }
  const m = c.width / 2, frage = was === 'frage', scheibe = (r, k) => { g.fillStyle = k; g.beginPath(); g.arc(m, m, m * r, 0, 7); g.fill(); };
  scheibe(.95, TINTE); scheibe(.87, '#fffaf2'); scheibe(.74, frage ? '#8c80a0' : SEITE[farbe] ?? farbe); g.fillStyle = frage || SEITE[farbe] ? '#fffaf2' : TINTE; g.font = `800 ${m * (s.length > 1 ? .74 : 1)}px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(frage ? '?' : s, m, m * 1.05);
}

// ---- Kleid der Seite ----
export const kleid = {
  variablen: { '--dunkel': CREME, '--hell': '#40354f', '--matt': '#6c6080', '--text': '#4a3f58', '--leise': '#75698a', '--akzent': '#c4522f', '--auf-akzent': '#fffaf4', '--A': '#2b69b8', '--B': '#c04028', '--leiste': '#fff6e8f5', '--knopf': '#fffdf8', '--feld': '#f6e7dc', '--eingabe': '#fffdf9', '--linie': '#e2cbc4', '--schleier': '#6f5f94a0', '--balken': '#eadcd8', '--vitrine': '#f7dccb', '--schrift': SCHRIFT, '--radius': '16px', '--radius-gross': '24px' },
  css: `
header{border:0;box-shadow:0 4px 18px #6a4f7a30}header::after{content:'';position:absolute;left:18px;right:18px;bottom:-2px;height:4px;border-radius:2px;background:var(--seite)}
footer{border:0;border-radius:24px 24px 0 0;box-shadow:0 -4px 20px #6a4f7a30}
button{border:0;box-shadow:0 3px 0 #e6d2c8,0 5px 10px #6a4f7a26}button:active{transform:translateY(2px);box-shadow:0 1px 0 #e6d2c8}
button.haupt{background:linear-gradient(#d8623c,#bd4c2a);box-shadow:0 3px 0 #96391e,0 6px 12px #96391e40}
#menue,.intro .weg{border:0;box-shadow:none}
#blatt.durch>div{border:0;box-shadow:0 0 0 6px #ffffff80,0 18px 44px #4a35606b}
#blatt h2{border-bottom:3px dotted #ecc4b0;padding-bottom:8px}
#blatt.titel button:not(.haupt){background:#fffdf8f2}
#vitrine{border-radius:24px;box-shadow:0 0 0 5px #fffdf8,0 10px 22px #6a4f7a40}
#blatt dd,.gegner i{border-radius:8px;overflow:hidden}
.intro button{color:#40354f}.intro .weg{color:#fff6ec;background:#4a3f58a8;border-radius:16px}
.gegner{border-top:0;text-shadow:none;isolation:isolate;padding:18px 24px;color:#40354f}.quer .gegner+.gegner{border-left:0}
.gegner::before{content:'';position:relative;z-index:-1;grid-area:1/1/4/3;margin:-9px -14px;border-radius:22px;background:linear-gradient(90deg,var(--seite) 9px,#fffaf2f5 9px);box-shadow:0 8px 22px #4a356045}
.gegner b{grid-area:1/1}.gegner span{grid-area:1/2}.gegner i{grid-area:2/1/3/3;height:13px;background:#e8dad6}.gegner u{border-radius:7px}.gegner em{grid-area:3/1/4/3;color:#62567a}
.gegner.treffer{animation:none}
.welt{border:4px solid #fffdf8;border-radius:20px}.stand b{color:#40354f}
`,
};

export function macheStil(werte) {
  const { W, H, S3, gruen, leicht, spar } = werte, einzeln = W * H === 1, FELD = bodenfarben(gruen), zf = v => v.toFixed(3);
  /** Auf grünen Karten färbt die Karte Laub kräftig nach; hier wird vorab gegengerechnet, damit es zart bleibt */
  const zart = f => { const c = new T.Color(f); return '#' + c.setRGB(Math.min(1, c.r / .85), c.g / 1.25, Math.min(1, c.b / .75)).getHexString(); };
  const FARBEN = { laub: gruen ? zart('#a3dcae') : '#b9cf80', laub2: gruen ? zart('#bdeea6') : '#d6d68c', licht: gruen ? zart('#e3f5bd') : '#e6e0a0', nadel: '#82cbac', nadel2: '#99d8b4', nadel3: '#b4e4bc', busch: gruen ? zart('#b4e4ae') : '#cfd28a', holz: '#bd9079', kern: '#fff0d8', duerr: '#f2cb8a', duerr2: '#e3b07c', fels: '#d3cad9', fels2: '#beb2c9', tot: '#c7a99c', hut: '#dba0e2', hut2: '#f2a99a' };
  const glut = {}, MENSCHEN = 10; let lack = null, putz = null; const formen = {};
  /** Bauplan zu Netzen. figur: färbbar, licht: Farbe der leuchtenden Teile */
  const baue = (f, figur, licht) => () => { const b = spielzeug(); f(b); return b.fertig(n => n === 'glut' ? glut[licht] ??= std({ color: 0, emissive: licht, emissiveIntensity: 1 }) : figur ? lack ??= lackStoff('figur', { metalness: 1 }) : putz ??= lackStoff('haus')); };
  Object.entries(EINHEITEN).forEach(([n, f], i) => { formen[n] = baue(f, true, i < MENSCHEN + 10 ? '#ffb552' : '#e6ee7a'); });
  for (const [n, f] of Object.entries(SONDER.EINHEITEN)) formen[n] = baue(f, true, GRUEN.has(n) ? '#e6ee7a' : '#ffb552');
  for (const [n, f] of [...Object.entries({ ...HAEUSER, ...SONDER.HAEUSER }), ...Object.entries(bewuchs(FARBEN))]) formen[n] = baue(f, false, '#ffd884');
  const g = macheGeruest('indie', {
    seite: leicht ? { '#5aa0f2': '#4a90e6', '#f0553c': '#ee5f46', '#5fd0a8': '#2fb588' } : SEITE, filter: { ...(spar ? {} : { erst: ecken(leicht ? 12 : 20) }), dann: linse(spar, leicht, zf(W * S3 / 2 + 1.9), zf(H * .75 + 1.7)) },
    lichter: ['#fff3e0', '#b3a3cf', '#a3aee8', '#62649e', '#e8c4c4'], weich: leicht ? 0 : 3.2, formen, rauschen: RAUSCH_GLATT,
  }, werte), { wert, std, eigen, roh, mitWeg, aufWeg, macheRuine, stil } = g;
  const setze = (m, s) => { if (m) m.material = s; }, FW = 'float fw=max(length(fwidth(p))*.62,1e-4);';

  /** Lack des Spielzeugs: Farben aus dem Bauplan. Beim Kopieren gehen Shaderzusätze verloren, deshalb macht jede Kopie einen neuen Stoff */
  function lackStoff(art, o = {}) {
    const m = eigen({ vertexColors: true, shadowSide: T.BackSide, ...o }, 'lack' + art, `{vec3 c=vColor.rgb;float k=-c.r;diffuseColor.rgb=${art === 'geist' ? 'diffuseColor.rgb*(.92+.08*min(1.,abs(c.r)))' : art === 'wrack' ? `c.r<0.?${lin('#6d6278')}*(.55+.45*k):mix(vec3(dot(c,vec3(.33))),c,.3)*.42+.03` : `c.r<0.?(k<1.?mix(diffuseColor.rgb*${lin('#8d7fb0')},diffuseColor.rgb,k):mix(diffuseColor.rgb,${lin(CREME)},(k-1.)*.72)):c`};}`, { stelle: '#include <color_fragment>' });
    m.clone = () => { const n = lackStoff(art, o); n.color.copy(m.color); return n; }; return m;
  }

  // ---- Boden: Die Farbe kommt je Facette aus gelaende.js, dazu einzelne grosse Zeichen: Bauplatz, Blüten, Pilzflecken ----
  const land = einzeln ? null : gelaende(werte), ufer = land && macheUfer();
  function boden() {
    const m = mitWeg(eigen({ vertexColors: true, roughness: .2 }, 'boden' + gruen, `#include <color_fragment>
      {vec2 p=vP.xz,v=p-vM.xy;${FW}int t=int(vM.z+.5);vec3 e=diffuseColor.rgb;float s=hs(vM.xy*3.1+7.),r=length(v);
      if(t==6){float w=fract(atan(v.y,v.x)*1.9099)-.5;e=mix(e,${lin('#fff4e2')},(1.-smoothstep(.05,.05+fw*1.4,abs(r-.62)))*(1.-smoothstep(.28,.28+fw*2.,abs(w)))*.85);}
      ${spar ? '' : `if(t==0||t==1||t==4)for(int i=0;i<3;i++){float a=float(i)*2.3+s*6.;vec2 o=vec2(cos(a),sin(a))*(.28+.42*hs(vec2(a,s)));float d=length(v-o),b=t==4?.1+.07*hs(vec2(s,a)):.045;if(t==4||hs(vec2(a,s*9.))>.45)e=mix(e,t==4?(i==1?${lin('#dfe48c')}:${lin('#e2c2ee')}):(i==1?${lin('#ffffff')}:i==2?${lin('#ffd97c')}:${lin('#ffb3a4')}),(1.-smoothstep(b-fw,b+fw,d))*min(1.,b*1.6/fw)*.9);}`}
      ${aufWeg(`e=mix(e,${lin('#fff0da')},.75*(1.-smoothstep(-fw,.07+fw,g.x)));e=mix(e,mix(${lin('#aeabc2')},${lin('#b3a899')},wert)*(.97+.06*smoothstep(.45,.55,g.z)),1.-smoothstep(-fw,fw,g.x));e=mix(e,${lin(CREME)},${mittelstrich('g', '.036')});`)}
      diffuseColor.rgb=e*mix(vec3(1.),vec3(.86,.88,1.13),wert);}`, { vertex: 'vM=feld;', kopf: 'flat varying vec3 vM;', stelle: '#include <color_fragment>' }));
    const vor = m.onBeforeCompile; m.onBeforeCompile = s => { vor(s); s.vertexShader = 'attribute vec3 feld;\n' + s.vertexShader; }; return m;
  }
  /** Wasser: vom hellen Saum ins Türkis, am Ufer ein atmender Schaumrand, davor eine Welle, die an Land läuft. ab: Abstand zum Ufer */
  const WASSER = `float wo=(ns(p*1.3+zeit*.05)-.5)*.12,d=ab+wo,h=dreieck(p*1.35),t=zeit*.32+ns(p*.45)*1.6;
    vec3 e=mix(${lin('#bdeade')},${lin('#8ed6da')},smoothstep(.1,.55,d));e=mix(e,${lin('#6ec2d6')},smoothstep(.5,1.25,d));e*=.97+.05*h+.02*sin(h*40.+zeit*(.4+h));
    {float b=.115+.035*sin(zeit*.8+ns(p*.6)*9.),w=.2+.42*(1.-fract(t)),k=sin(fract(t)*3.1416);e=mix(e,vec3(1.,.995,.96),(1.-smoothstep(b,b+.05+fw,d))*.92);e=mix(e,vec3(1.),(1.-smoothstep(.018,.045+fw,abs(d-w)))*k*.6);}
    {vec2 q=p*vec2(.75,1.5)+vec2(zeit*.03,0.),n=floor(q),v=fract(q)-.5;float a=hs(n+3.),g=abs(v.y-.05*cos(v.x*9.))*.66;e=mix(e,vec3(1.),step(.7,a)*step(.6,d)*(1.-smoothstep(.012,.028+fw,g))*(1.-smoothstep(.16,.24,abs(v.x)))*(.35+.25*sin(zeit*.9+a*30.)));}`.replace(/\n\s*/g, '');
  const wasser = () => (einzeln ? std({ color: '#8ed6da', roughness: .2 }) : eigen({ roughness: .2 }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);${FW}float ab=texture2D(ufer,p/masse+.5).r;${WASSER}diffuseColor.rgb=e;`, ufer.UFER));

  // ---- Ein Tablett mit runden Ecken auf einem Tisch im Abendlicht ----
  const eigene = [];
  function tisch([schnitt, rahmen, marken, platte]) {
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2 }, 'schnitt', `float t=-vP.y+(ns(vP.xz*1.3)-.5)*.25;diffuseColor.rgb=mix(${lin('#dbb79c')},${lin('#f0cba6')},smoothstep(.1,.16,t));`));
    if (rahmen) {
      rahmen.geometry.computeBoundingBox(); const { x, z } = rahmen.geometry.boundingBox.max, b = 1.35, f = .12, o = -.2, ecke = (q, x, z, r) => { q.moveTo(r - x, -z); q.lineTo(x - r, -z); q.quadraticCurveTo(x, -z, x, r - z); q.lineTo(x, z - r); q.quadraticCurveTo(x, z, x - r, z); q.lineTo(r - x, z); q.quadraticCurveTo(-x, z, -x, z - r); q.lineTo(-x, r - z); q.quadraticCurveTo(-x, -z, r - x, -z); return q; };
      const form = ecke(new T.Shape(), x - f, z - f, 1.1); form.holes.push(ecke(new T.Path(), x - b + f, z - b + f, .02)); rahmen.geometry.dispose();
      rahmen.geometry = new T.ExtrudeGeometry(form, { depth: .95 - f, bevelThickness: f, bevelSize: f, bevelSegments: 4, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, o - .95, 0); eigene.push(rahmen.geometry); rahmen.material = std({ color: '#fff1df' });
    }
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: '#8d7488', transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2 }, 'tisch', `vec2 u=gl_FragCoord.xy/aufl;diffuseColor.rgb=mix(mix(${lin('#f8d0b8')},${lin('#cdbde8')},smoothstep(0.,1.,u.y*.8+u.x*.25)),mix(${lin('#7c749c')},${lin('#565078')},u.y),wert);`));
  }

  // ---- Bewuchs, Steine, Mauern ----
  const HALM = (gruen ? ['#a8d580', '#c9e694', '#8cc67c'] : ['#e9c480', '#f4dca0', '#cfc27c']).map(f => new T.Color(f)), auf = q => Math.max(q[1], land?.hoehe(q[0], q[2]) ?? q[1]);
  /** Büschel aus drei dicken Halmen */
  const gras = L => L.flatMap((q, i) => (i % 420 ? [] : [0, 1, 2].map(k => { const n = [...q]; n[1] = auf(q) - .02; n[3] += k * 2.1; n[4] = q[4] * (2.6 + k * .3); n[5] = q[5] * .95; n[8] = HALM[(i / 420 + (k > 1)) % 3]; return n; })));
  const steine = L => L.filter((_, i) => i % 9 === 0).map((q, i) => { q[1] = auf(q); q[4] *= 1.6; q[5] *= 1.4; q[8] = new T.Color(i % 2 ? '#e4dce6' : '#cdc1d3'); return q; });
  const mauer = () => eigen({}, 'mauer', `{vec3 c=vColor.rgb;float mx=max(c.r,max(c.g,c.b));vec3 e=c.r>c.g*1.58?${lin('#e8a48f')}:mix(${lin('#c9bccd')},${lin('#fbe9d6')},smoothstep(.06,.4,mx));e*=.88+.2*smoothstep(.03,.4,mx);
    vec2 r=min(vU,1.-vU)*pkt/max(fwidth(vU),vec2(1e-4));float a=min(r.x,r.y);e=mix(e,mix(e,${lin(CREME)},.55),(1.-smoothstep(.0,.03+pkt,a))*min(1.,.03/pkt));diffuseColor.rgb=e;}`, { vertex: 'vU=vM=uv;', kopf: 'varying vec2 vU,vM;', stelle: '#include <color_fragment>' });
  const ruine = macheRuine(mauer, { farben: { rost: lin('#e8a48f'), dunkel: lin('#8f82a4'), kran: lin('#f9d484'), stahl: lin('#bcc6e2') }, vertex: 'vU=seite;', schnitt: lin(CREME) });
  const teile = {};
  /** Mine und Panzersperre als kleine Modelle */
  const form = was => { const f = FORMEN[was] ?? SONDER.FORMEN[was]; if (!f) return null; if (!teile[was]) { const b = spielzeug(); f(b); teile[was] = b.netz(); } return new T.Mesh(teile[was], putz ??= lackStoff('haus')); };

  // ---- Nebel, letzte bekannte Position, eigene Stoffe ----
  const schleier = () => roh(`float n=ns(vO.xz*.8+zeit*.05)*.6+ns(vO.xz*1.7-zeit*.04)*.4;gl_FragColor=vec4(mix(mix(${lin('#c9bcdc')},${lin('#efe4f2')},smoothstep(.35,.65,n)),mix(${lin('#2c2c56')},${lin('#41427a')},smoothstep(.35,.65,n)),wert),.68);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => lackStoff('geist', { color: '#fbf4fb', transparent: true, opacity: .82 });
  /** Stoffe, die sonst aus dem Code kommen. Nichts zurückgeben heisst: der gewohnte bleibt */
  const stoff = (was, normal, w) => {
    if (was === 'damm') return std({ color: '#e3d6dc', roughness: .2 });
    if (was === 'truemmer') return tausche(std({ color: '#d8c3b4' }), brocken);
    if (was === 'geschoss') return tausche(normal, w === 'strahl' ? strahl : bohne);
    if (was === 'wrack') return lackStoff('wrack', { metalness: 1 });
    if (was === 'flut') return flutrand(roh(`vec2 p=vO.xz;${FW}${FLUTRAND}${WASSER}e*=mix(vec3(1.),vec3(.42,.44,.6),wert);gl_FragColor=vec4(e,.9);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide }));
    if (HELL[w] && 'color' in normal && was !== 'feld') normal.color.set(HELL[w]);
  };

  // ---- Wirkungen: runde Watte in warmen Pastelltönen ----
  const merke = G => { eigene.push(G); return G; }, bohne = merke(new T.CapsuleGeometry(.1, .22, 4, 10)), strahl = merke(new T.CapsuleGeometry(.075, 1.2, 4, 10)), brocken = merke(new T.IcosahedronGeometry(.085, 1)), ballen = merke(new T.IcosahedronGeometry(1, leicht ? 2 : 3));
  /** Tauscht beim ersten Zeichnen die Form eines Stücks, das der Aufrufer gebaut hat */
  const tausche = (m, neu) => { m.onBeforeRender = (_, sc, cam, geo, o) => { if (o && o.geometry !== neu) { o.geometry.dispose(); o.geometry = neu; } }; return m; };
  /** Wolke aus weich schattierten Bällen. L: [x, y, r], F: [Licht, Mitte, Schatten] */
  const watte = (L, F) => bild(256, 256, q => { for (const [x, y, r] of L) { const f = q.createRadialGradient(x - r * .35, y - r * .4, r * .1, x - r * .1, y - r * .12, r * 1.15); F.forEach((k, i) => f.addColorStop(i / (F.length - 1), k)); q.fillStyle = f; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); } });
  const rauch = watte(HAUFEN.map(([x, y, r]) => [x * 8, y * 8, r * 8]), ['#ffffff', '#f4eef4', '#c9bed2']), blitz = watte([[128, 74, 50], [76, 108, 48], [180, 108, 48], [92, 168, 48], [164, 168, 48], [128, 128, 66]], ['#fffbe6', '#ffe3a0', '#ffb27a']);
  const weiss = new T.Color('#ffffff'), wirkung = schrumpfe({ tone: (c, hell) => c.lerp(weiss, hell ? .9 : .76) });
  /** Aufquellende Wolke aus echten Kugeln: erst Licht, dann Pfirsich, am Ende Flieder. weit: Halbmesser */
  function wolke(S, ort, weit, n, saat) {
    const F = ['#fffbe0', '#ffe39a', '#ffc592', '#f7b4a0', '#cdbedb'].map(f => new T.Color(f)), m = std({ color: 0xffffff }), I = new T.InstancedMesh(ballen, m, n), D = new T.Object3D(), c = new T.Color(); I.frustumCulled = false; I.renderOrder = 3; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.5;diffuseColor.rgb*=.55;'); }; m.customProgramCacheKey = () => 'indiewolke'; S.add(I);
    const L = Array.from({ length: n }, (_, i) => { const w = i * 2.39996 + saat, h = i / n; return [Math.cos(w), Math.sin(w), h, .34 + .2 * Math.sin(i * 5.1 + saat) ** 2, (i * .37) % 1]; });
    return { zeige(x) { L.forEach(([a, b, h, r, v], i) => { const t = Math.max(0, Math.min(1, x * 1.35 - v * .2)), auf = 1 - (1 - t) ** 3, q = weit * auf * (i ? .72 : 0) * (1 - h * .45); D.position.set(ort.x + a * q, ort.y + weit * (h * .75 * auf + t * .35), ort.z + b * q); D.scale.setScalar(weit * (i ? r : .62) * (.35 + .75 * auf) * (t > .55 ? Math.max(0, (1 - t) / .45) ** .7 : 1) + .001); D.updateMatrix(); I.setMatrixAt(i, D.matrix); const k = Math.min(3.99, t * 3.4 + v * .7), j = Math.floor(k); I.setColorAt(i, c.copy(F[j]).lerp(F[j + 1], k - j)); }); I.instanceMatrix.needsUpdate = I.instanceColor.needsUpdate = true; }, weg() { I.removeFromParent(); I.dispose(); m.dispose(); } };
  }
  const fliege = (S, ort, n, kraft, saat) => splitter(S, ort, n, kraft, { form: brocken, stoff: std({ emissive: '#ffd9b0', emissiveIntensity: .12 }), farben: ['#fff0c0', '#ffc98a', '#f79a80', '#d9b8e4', '#fff8ec'], saat });
  /** Grosser Treffer: Wattewolke, dazu hüpfen runde Splitter weg */
  const laut = async (S, ort, waffe, dauer, gr = 1) => { const o = new T.Vector3(ort.x - .65, ort.y - 1.65, ort.z - .1), b = wolke(S, o, .85 * gr, leicht ? 9 : 13, ort.x * 3), s = fliege(S, o, leicht ? 12 : 22, gr * .8, 9); await dauer(800, x => { b.zeige(x); s.zeige(x); }); b.weg(); s.weg(); };
  const zusatz = (m, u, kopf) => { m.uniforms = { ...m.uniforms, ...u }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', kopf + 'varying vec3 vO;'); return m; };
  /** Satellit: Ein weicher Ring wächst um das Ziel, darin eine helle Scheibe mit rundem Fadenkreuz */
  async function satellit(sc, ort, { farbe, dauer }) {
    const t = { value: 0 }, f = { value: new T.Color(farbe) }, m = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), zusatz(roh(`vec2 p=vO.xz;${FW}float r=length(p),R=.3+3.1*sqrt(ta),b=1.-smoothstep(.1-fw,.1+fw,abs(r-R)),b2=1.-smoothstep(.05-fw,.05+fw,abs(r-R*.6)),k=0.;for(int i=0;i<4;i++){float a=float(i)*1.5708+ta*.8;vec2 z=vec2(cos(a),sin(a));k=max(k,1.-smoothstep(.055-fw,.055+fw,length(p-z*clamp(dot(p,z),R*.68,R*.88))));}
      float i=1.-smoothstep(-fw,fw,r-R),l=max(b,max(b2,k)),sch=(1.-smoothstep(.0,.34,r-R))*(1.-i)*.42;gl_FragColor=vec4(mix(mix(fa,vec3(1.,.98,.94),l*.86),vec3(.2,.13,.3),sch*(1.-l)*2.),max(max(i*(.34+.12*(1.-r/R)),l),sch)*(1.-ta*ta*ta));gKante=vec4(0.);`.replace(/\n/g, ''), { transparent: true, depthWrite: false, depthTest: false }), { ta: t, fa: f }, 'uniform float ta;uniform vec3 fa;'));
    m.position.copy(ort); m.position.y += .25; m.renderOrder = 4; sc.add(m); await dauer(1100, x => { t.value = x; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose();
  }
  /** Orbitalschlag: ein weicher Lichtstrahl mit wandernden Perlen, unten ein Kranz aus Watte. Der Strahl sperrt die Filter */
  function orbital(sc, ort) {
    const t = { value: 0 }, m = new T.Mesh(new T.CylinderGeometry(1, 1, 40, 32, 24, true), zusatz(roh(`float s=abs(vK),l=vO.y*.55+zeit*5.;vec3 e=mix(${lin('#ffb08c')},${lin('#ffe2a4')},1.-smoothstep(.5,.92,s));e=mix(e,${lin('#fffbea')},1.-smoothstep(.2,.62,s));e+=.05*sin(l*2.2);gKante=vec4(.5,.5,0.,1.);gl_FragColor=vec4(e,(1.-smoothstep(.72,1.,s))*ta);`, { transparent: true, depthWrite: false }), { ta: t }, 'uniform float ta;varying float vK;'));
    m.material.vertexShader = 'uniform float zeit;varying vec3 vO;varying float vK;void main(){vO=position;vK=length((normalMatrix*normal).xy)*sign((normalMatrix*normal).x);vec3 q=position;q.xz*=1.+.07*sin(q.y*1.1+zeit*9.)+.5*smoothstep(-18.6,-20.,q.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}'; m.position.copy(ort); m.position.y += 20; m.renderOrder = 6; sc.add(m);
    const kranz = wolke(sc, ort, 1.5, leicht ? 12 : 20, 4); let s = null; kranz.zeige(0);
    return { auf(x) { t.value = Math.min(1, x * 2.5); m.scale.x = m.scale.z = .1 + .55 * x; kranz.zeige(x * .34); }, ab(x) { s ??= fliege(sc, ort, leicht ? 24 : 60, 1.9, 77); s.zeige(Math.min(1, .1 + x * .9)); t.value = 1 - x; m.scale.x = m.scale.z = .65 * (1 - x * .75); kranz.zeige(.34 + x * .66); }, weg() { kranz.weg(); s?.weg(); m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } };
  }

  // ---- Zweikampf und Einzelansicht ----
  const DUELL = { ...FELD, '~': '#8ed6da' };
  const duellBoden = feld => { const F = lin(DUELL[feld] ?? DUELL.E), nass = feld === '~';
    if (einzeln) return eigen({ roughness: .2 }, 'sockel' + feld + gruen, `vec2 p=vec2(vP.x,-vP.y);${FW}float r=length(p);if(r>2.6)discard;vec3 e=${F}*(.95+.09*dreieck(p*1.6));e=mix(e,${lin(CREME)},smoothstep(2.32-fw,2.32+fw,r));diffuseColor.rgb=e;`);
    return eigen({ roughness: .2, side: T.DoubleSide }, 'duell' + feld + gruen, `vec2 p=vec2(vP.x,-vP.y);${FW}vec3 e=${F}*(.94+.1*dreieck(p*.75));
      {vec2 q=p*vec2(.34,.5)+3.,n=floor(q),v=fract(q)-.5;float a=hs(n+3.),b=.16+.14*hs(n+9.),d=length((v-(vec2(hs(n+7.),hs(n+11.))-.5)*.35)*vec2(1.,1.2));e=mix(e,${nass ? `${lin('#dff6f0')}` : `mix(${F},${lin(CREME)},.45)`},step(.55,a)*(1.-smoothstep(b-.03,b+.03,d))*${nass ? '.35' : '.6'});}
      ${feld === 'P' ? `e=mix(e,${lin(CREME)},(1.-smoothstep(.16,.16+fw,abs(p.y-1.)))*step(.45,fract(p.x*.3)));` : feld === 'H' ? `{float r=length(p*vec2(.6,1.));e=mix(e,${lin(CREME)},(1.-smoothstep(.1,.1+fw,abs(r-4.2)))*step(.4,fract(atan(p.y,p.x*.6)*2.546)));}` : 'EWV'.includes(feld) ? `{vec2 q=p*1.1,n=floor(q),v=fract(q)-.5;float a=hs(n+21.),d=length(v-(vec2(hs(n+5.),hs(n+17.))-.5)*.6);e=mix(e,a>.9?${lin('#ffffff')}:a>.84?${lin('#ffd97c')}:${lin('#ffb3a4')},step(.78,a)*(1.-smoothstep(.08-fw,.08+fw,d))*(1.-smoothstep(8.,18.,-p.y)));}` : ''}
      e=mix(e,mix(${lin('#f9e0d0')},${lin('#5f5e9c')},wert),smoothstep(7.,26.,-p.y)*.75);diffuseColor.rgb=e;`); };
  /** Himmel: grosse weiche Sonne, runde Wolken, sanfte Hügel mit Bäumchen; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const auf = dir > 0, m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(einzeln
      ? `float r=length((vO.xy-vec2(0.,-9.))*vec2(.85,1.));gKante=vec4(.5,.5,0.,0.);vec3 e=mix(${lin('#f7dccb')},${lin('#565078')},wert);e=mix(e,mix(${lin('#fdeede')},${lin('#6f699c')},wert),1.-smoothstep(9.,9.2,r));e=mix(e,mix(${lin('#cfe4ee')},${lin('#8580b8')},wert),1.-smoothstep(6.3,6.5,r));gl_FragColor=vec4(e,1.);`
      : `float y=vO.y+7.;vec2 q=vO.xy;gKante=vec4(.5,.5,0.,0.);vec3 e=mix(mix(${lin('#ffe3cd')},${lin(auf ? '#b2d8f2' : '#dfbfe4')},smoothstep(0.,10.,y)),mix(${lin('#7a72b4')},${lin('#38376c')},smoothstep(0.,10.,y)),wert);
        {float s=length(vec2(q.x,y)-vec2(${auf ? '-5.,7.2' : '5.,6.4'}));e+=.07*(1.-smoothstep(1.6,5.5,s));e=mix(e,mix(${lin('#fff8e2')},${lin('#eceaff')},wert),1.-smoothstep(1.55,1.65,s));}
        for(int i=0;i<5;i++){float a=float(i),h=hs(vec2(a,${auf ? '3.' : '31.'}));vec2 c=vec2((a-2.)*7.5+(h-.5)*4.+sin(zeit*.05+a)*.8,6.2+4.4*hs(vec2(a,${auf ? '7.' : '35.'}))),v=vec2(q.x,y)-c;float d=min(min(length(v)-1.15,length(v-vec2(1.3,-.25))-.85),min(length(v+vec2(1.35,.3))-.8,length(v-vec2(2.2,-.5))-.55));d=max(d,-v.y-.72);e=mix(e,mix(mix(${lin('#f3dfe6')},vec3(1.),smoothstep(-.7,.5,v.y)),${lin('#8d88c4')},wert),(1.-smoothstep(-.04,.08,d))*.92);}
        for(int i=0;i<3;i++){float f=float(i),x=q.x*(.17+.05*f)+${auf ? '3.' : '31.'}+f*7.,g=3.7-f*1.25+.95*sin(x)+.4*sin(x*2.1+f*2.),b=q.x*(.75+.2*f)+f*3.,n=floor(b),z=hs(vec2(n,f+2.)),r=.3+.3*hs(vec2(n,f+8.));vec2 v=vec2((fract(b)-.5)/(.75+.2*f),y-g-r*.6);float t=step(.62,z)*(1.-smoothstep(r-.05,r+.05,length(v*vec2(1.,.8))));
          vec3 k=mix(mix(${lin('#dcc3dc')},${lin(gruen ? '#a8d5a4' : '#e8cf9c')},f*.5),mix(${lin('#605b9c')},${lin('#454f86')},f*.5),wert);e=mix(e,k*.93,t);e=mix(e,k*(1.+.05*smoothstep(-1.2,0.,y-g)),1.-smoothstep(-.05,.05,y-g));}gl_FragColor=vec4(e,1.);`));
    m.position.set(0, 7, -29); sc.add(m);
  }
  /** Einzelansicht: Der runde Boden ist selbst das Podest, der gewohnte Sockel fällt weg */
  const vitrine = ({ boden, grund }) => { boden.visible = false; grund.position.y = 0; };

  return {
    ...stil, boden, wasser, tisch, gras, steine, mauer, ruine, schleier, geist, stoff, form, wirkung, laut, rauch, blitz, satellit, orbital, duellBoden, vitrine, himmel, schild, zeichnung, tafel: null,
    ...(land && { ...land, merke(G) { land.merke(G); ufer.merke(G); } }), raster: [0xfffaf0, .42],
    weg() { stil.weg(); ufer?.weg(); for (const f of [...eigene, ...Object.values(teile)]) f.dispose(); rauch.dispose(); blitz.dispose(); lack?.dispose(); putz?.dispose(); for (const m of Object.values(glut)) m.dispose(); },
  };
}
