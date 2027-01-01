// Heimcomputer: 32 Farben mit geordnetem Raster, Metallrahmen und Bildzeilen. Aufbau siehe doku/grafikstile.md.
import { tx } from '../../app/sprache.js';
import * as T from 'three';
import { lin, RAUSCH, zufall, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { breite, pixelText, raster, kasten, wappen, winkelPx, platte } from './gemeinsam/schrift.js';
import { KOPF, farbtafel, naechste, GAMMA, vergroessern } from './gemeinsam/filter.js';
import { ball, HAUFEN, kachelbild } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { imStrich } from './gemeinsam/strasse.js';

tauscheShader({ bias: '.3', stoff: stoffBild(`licht=mix(dunkel,hell,smoothstep(0.,.8,gLicht))*(.86+.24*oben);
      if(figur){ a=mix(mix(diffuse*.2,diffuse*1.7+.02,smoothstep(.1,.5,h)),vec3(.8),smoothstep(.62,.95,h)*.7);a=mix(a,satt*.8,bunt);a+=vec3(.3)*pow(max(0.,dot(normal,normalize(vec3(-.35,.75,.55)))),14.);licht=mix(licht,vec3(1.),.25); }
      else if(bild)a=pow(a,vec3(.75))*2.1;`) });

// ---- Bildfilter ----
// 32 Farben mit vier Bit je Kanal, je eine Tafel für Tag und Nacht
const AMIGATAG = '112 333 555 777 999 bbb eed 031 341 453 574 647 9b7 321 532 753 975 b97 dc9 124 247 36a 59c 9ce 411 822 b43 e75 164 2a7 fb3 749'.split(' ');
const nachtfarbe = (h, i) => { const k = [...h].map(c => parseInt(c, 16)); return i > 18 || i === 6 ? h : [.42, .5, .78].map((f, j) => Math.min(15, Math.round(k[j] * f + (j === 2 ? 1 : 0))).toString(16)).join(''); };

// ---- amiga: geordnetes Rastern auf 32 Farben, Kupferverlauf ohne Tafel ----
const AMIGA = KOPF + GAMMA + RAUSCH + naechste(32) + `uniform float duell,blitz,faktor;
float bayer(ivec2 p){int x=p.x&3,y=p.y&3,q=x^y;return (float(((q&1)<<3)|((y&1)<<2)|((q&2))|((y&2)>>1))+.5)/16.;}
vec3 zwoelf(vec3 c){return floor(clamp(c,0.,1.)*15.+.5)/15.;}
float balken(float y,float m,float h){return max(0.,1.-abs(y-m)/h);}
vec3 kupfer(float z,float y){ // z: Bildzeile, y: 0 unten bis 1 oben
  vec3 a=mix(vec3(.93,.62,.36),vec3(.35,.25,.5),wert),b=mix(vec3(.55,.3,.42),vec3(.13,.13,.36),wert),c=mix(vec3(.13,.16,.38),vec3(.01,.02,.12),wert);
  vec3 e=duell>.5?(y<.86?mix(a,b,smoothstep(.68,.86,y)):mix(b,c,smoothstep(.86,1.05,y))):mix(vec3(.05,.05,.13),mix(vec3(.2,.13,.3),vec3(.06,.07,.22),wert),.5+.5*sin(y*9.+.6));
  if(duell<.5){float q=mod(z,46.);vec3 t=mod(floor(z/46.),3.)<.5?vec3(.35,.62,.8):mod(floor(z/46.),3.)<1.5?vec3(.85,.5,.3):vec3(.5,.7,.42);float s=balken(q,16.,7.);e=mix(e,t*s+vec3(.7)*pow(s,5.),step(.01,s)*(1.-.45*wert));}
  return zwoelf(e);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 k0=texture2D(tK,vUv);float d0=ld(vUv),aussen=0.;
  for(int i=0;i<4;i++){vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1),u=vUv+o*px;vec4 k=texture2D(tK,u);if(k.b>.55&&abs(k.b-k0.b)>.012&&ld(u)<d0+.12&&k.a<.4)aussen=1.;}
  if(k0.r+k0.g>1.98&&aussen<.5){gl_FragColor=vec4(kupfer(float(p.y),vUv.y)+blitz*.3,1.);return;}
  vec3 f=srgb(texture2D(tF,vUv).rgb);if(aussen>.5&&k0.a<.6)f=vec3(.07,.07,.13);else f+=(bayer(p-ivec2(floor(versatz/faktor+.5)))-.5)*.17; // Raster haftet an der Karte, nicht am Bildschirm

  f=naechste(f);gl_FragColor=vec4(zwoelf(f+blitz*vec3(.45,.4,.3)),1.);}`;

// ---- Schilder und Tafeln ----
const SEITE = { '#5aa0f2': '#3366aa', '#f0553c': '#bb4433', '#5fd0a8': '#22aa77' };
/** Schild einer Einheit: Seite, Lebenspunkte, Zeichen, Rang */
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const c = g.canvas, F = SEITE[farbe] ?? farbe;
  const b = zeichen ? 46 : 39; g = raster(c, 54, 17, .5, b / 2); g.globalAlpha = 1; const M = matt ? ['#bbbbbb', '#777777', '#222233'] : undefined;
  platte(g, 0, 0, b, 17, false, M); platte(g, 2, 2, 13, 13, true, ['#bbbbbb', F, '#111122']); wappen(g, 5, 5, seite, '#eeeedd'); platte(g, 16, 2, b - 18, 10, true, ['#bbbbbb', '#111122', '#333344']);
  const w = breite(lp); pixelText(g, lp, 18 + ((17 - w) >> 1), 3, lp < 35 ? '#ee7755' : '#ffbb33'); if (zeichen) pixelText(g, zeichen, 37, 3, '#66ddaa');
  kasten(g, 16, 13, b - 18, 2, '#111122'); kasten(g, 16, 13, Math.max(1, Math.round((b - 18) * lp / 100)), 2, lp < 35 ? '#bb4433' : '#22aa77'); if (rg) { platte(g, b, 2, 11, 13); winkelPx(g, b + 3, 5, rg, '#885500'); }
}

/** Übrige Beschriftungen auf der Karte: Text, Hausmarken, Fragezeichen */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba', ziel = false) {
  let g = c.getContext('2d');
  const k = .5;
  if (was === 'text') { const b = breite(s) + 4; g = raster(c, b, 12, .75); for (const [a, d] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) pixelText(g, s, 2 + a, 3 + d, '#111122'); pixelText(g, s, 2, 3, farbe); return; }
  const z = was === 'frage' ? '?' : s, b = Math.max(13, breite(z) + 6), h = 15; g = raster(c, b, h, k);
  platte(g, 0, 0, b, h, false, ziel ? ['#eeeedd', '#ffbb33', '#885522'] : undefined); pixelText(g, z, (b - breite(z)) >> 1, 4, '#111122'); kasten(g, 2, h - 3, b - 4, 1, (SEITE[farbe] ?? farbe));
}

/** Anzeige im Zweikampf als Leinwand. punkt: Grösse eines Rasterpunkts in CSS-Bildpunkten */
function tafel(el, u, punkt) {
  let c = el.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); el.append(c); } const F = SEITE[u.farbe] ?? u.farbe, zusatz = u.zusatz ?? '';
  const k = .5, B = 330, H = 40; c.width = B; c.height = H; c.style.cssText = `width:${B * k * punkt}px;height:${H * k * punkt}px;image-rendering:pixelated`; const g = c.getContext('2d');
  platte(g, 0, 0, B, H); platte(g, 1, 1, B - 2, H - 2, false, ['#bbbbbb', '#999999', '#555555']); for (const [x, y] of [[4, 4], [B - 6, 4], [4, H - 6], [B - 6, H - 6]]) { kasten(g, x, y, 2, 2, '#333344'); kasten(g, x, y, 1, 1, '#eeeedd'); }
  platte(g, 10, 5, 178, 13, true, ['#eeeedd', '#111122', '#333344']); pixelText(g, u.name, 14, 9, '#ffbb33'); platte(g, 192, 5, 60, 13, true, ['#eeeedd', '#111122', '#333344']); pixelText(g, tx`${u.lp} LP`, 198, 9, u.lp < 35 ? '#ee7755' : '#66ddaa'); platte(g, 256, 5, 64, 13, true, ['#eeeedd', F, '#111122']); wappen(g, 285, 8, u.seite, '#eeeedd');
  platte(g, 10, 21, B - 20, 7, true, ['#eeeedd', '#111122', '#333344']); const w = Math.round((B - 24) * u.lp / 100); for (const [i, q] of [[0, '#ffffff66'], [1, '#ffffff33'], [2, '#0000'], [3, '#0006']]) { kasten(g, 12, 22 + i, w, 1, F); kasten(g, 12, 22 + i, w, 1, q); } pixelText(g, zusatz.slice(0, 50), 12, 30, '#222233');
}

/** Kleid der Seite: variablen für Menüs und Anzeigen, css für alles Weitere */
export const kleid = { css: '.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;text-shadow:none}.gegner.treffer{animation:none}.gegner>b,.gegner>span,.gegner>i,.gegner>em{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.gegner{display:block;padding:18px}.quer .gegner+.gegner{display:flex;justify-content:flex-end;align-items:flex-start}.gegner canvas{max-width:100%}' };

export function macheStil(werte) {
  const { R, W, H, gruen } = werte;
  const g = macheGeruest('amiga', {
    seite: SEITE, filter: { erst: AMIGA, dann: vergroessern(true) }, tafeln: [farbtafel(AMIGATAG), farbtafel(AMIGATAG.map(nachtfarbe))],
    lichter: ['#fff0d4', '#54546e', '#6c84bc', '#262c50', '#000000'], raster: 300, modelle: 'bewuchs',
  }, werte), { zeit, wert, std, eigen, roh, bodenStoff, aufWeg, macheRuine, HEX, wahl, macheLaut } = g;

  // ---- Boden und Tisch. Reihenfolge der Arten: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer ----
  const ARTEN = gruen ? ['#5a8040', '#3a5a34', '#8a8680', '#b09868', '#6a4478', '#a09070', '#8c6c48', '#86827c', '#5c5c60', '#7c6650'] : ['#a08452', '#66703c', '#8a8680', '#c0a878', '#6a4478', '#a09070', '#8c6c48', '#86827c', '#5c5c60', '#7c6650'];
  const BODEN = () => HEX('.5') + `vec3 e=${wahl(ARTEN)};
  float k=ns(p*7.)*.5+ns(p*19.)*.5,g=ns(p*.7+9.);e*=(.66+.62*k)*(.78+.5*g);e*=mix(vec3(1.),vec3(1.15,.95,.75),smoothstep(.5,.8,ns(p*1.3+60.))*(t1<2?1.:0.));if(t1==2)e*=.75+.6*ns(vec2(p.x*3.,vP.y*8.));
  if(vP.y<.3&&(t1==5||t2==5))e=mix(${lin('#4a4436')},e,smoothstep(.15,.3,vP.y));if(t1!=t2&&t1!=5&&t2!=5)e*=mix(.6,1.,smoothstep(0.,.12,grenze));${aufWeg(`if(g.x<.0){e=${lin('#5c5c60')}*(.6+.7*k);if(${imStrich('g', 'max(.03,pkt*.8)')})e=${lin('#c8b468')};}else if(g.x<.08)e*=.62;`)}if(gitter<pkt*.6)e*=.5;if(aus>0.)e*=.5;diffuseColor.rgb=e;`;
  const boden = () => bodenStoff(BODEN(), { schlicht: ARTEN });
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + `float a=ns(p*vec2(1.2,3.4)+vec2(zeit*.3,0.)),b=ns(p*vec2(2.6,7.)-vec2(zeit*.4,zeit*.1));e=mix(${lin('#122a50')},${lin('#4a80a8')},smoothstep(.25,1.3,a+b*.6));e=mix(e,${lin('#c0dcdc')},step(.86,a*.5+b*.62));` + 'diffuseColor.rgb=e;');
  /** Ersatz für die Stoffe von Schnittkante, Rahmen, Beschriftung und Tisch, in der Reihenfolge von lagetisch() */
  function tisch([schnitt, rahmen, marken, platte]) {
    const setze = (m, s) => { if (m) m.material = s; }, f = ['#4a4034', '#7a5a40', '#3c3432', '#ddcc99'];
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2, flatShading: false }, 'schnitt', `float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x,t=-vP.y+(ns(vP.xz*1.3)-.5)*.25;diffuseColor.rgb=t<.1?${lin(f[0])}:t<.5?${lin(f[1])}:${lin(f[2])};` + ('diffuseColor.rgb*=.6+.7*ns(vec2(u,vP.y)*9.);')));
    setze(rahmen, std({ color: '#8a8a8e', flatShading: false }));
    setze(marken, new T.MeshBasicMaterial({ map: marken.material.map, color: f[3], transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2, flatShading: false }, 'tisch', 'diffuseColor.rgb=vec3(0.);')); if (platte) { const m = platte.material, alt = m.onBeforeCompile; m.onBeforeCompile = s => { alt(s); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', 'gKante=vec4(1.,1.,0.,0.);'); }; }
  }

  // ---- Bewuchs ausdünnen und umfärben ----
  const gras = L => L.filter((_, i) => i % 5 === 0).map(q => { const a = [1.6, 1.3]; q[4] *= a[0]; q[5] *= a[1]; q[8].multiplyScalar(1.6); return q; });
  const steine = L => L.filter((_, i) => i % 9 === 0).map(q => { q[4] *= 1.6; q[5] *= 1.4; q[8] = new T.Color('#77716a'); return q; });
  const mauer = () => eigen({ flatShading: false }, 'mauer', `{vec3 c=vColor.rgb*2.1;if(vColor.r>vColor.g*1.58){vec2 z=vM/vec2(.2,.11);z.x+=.5*mod(floor(z.y),2.);if(fract(z.y)<.3)c*=.55;}diffuseColor.rgb=c*(.6+.7*ns(vM*11.+vP.xz));}`, { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });

  // ---- Nebel und letzte bekannte Orte ----
  const schleier = () => roh(`gl_FragColor=vec4(${lin('#11152c')},.62);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => std({ color: '#999999',  });

  // ---- Wirkungen ----
  const rauch = kachelbild(32, g => ball(g, 32, HAUFEN, [[1, '#777777'], [.8, '#aaaaaa'], [.5, '#dddddd']]));
  const blitz = kachelbild(32, g => { const rn = zufall(41); for (const [k, f] of [[1, '#ffffff']]) { g.fillStyle = f; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const a = x - 15.5, b = y - 15.5, w = Math.atan2(b, a), r = 9.5 + 5 * Math.cos(w * 8) + 1.4 * Math.sin(w * 3); if (Math.hypot(a, b) < r * k) g.fillRect(x, y, 1, 1); } } if (rn() > 2) g.fill(); });
  const wirkung = (o, t) => { o.material.opacity = 1 - t * t; };
  const treffer = kachelbild(48, g => { for (const [r, f] of [[22, '#bb4433'], [18, '#ee7755'], [13, '#ffbb33'], [8, '#eeeedd']]) { g.fillStyle = f; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const a = x - 23.5, b = y - 23.5, w = Math.atan2(b, a); if (Math.hypot(a, b) < r * (.8 + .2 * Math.sin(w * 9 + r)) + ((x + y) & 1)) g.fillRect(x, y, 1, 1); } } });
  const laut = macheLaut(treffer, { blass: true });

  // ---- Zweikampf ----
  const steinig = f => 'RPTG'.includes(f), DB = { E: gruen ? '#5a8040' : '#a08452', W: '#48663a', H: '#8c6c48', G: '#8a8680', S: '#c0a878', V: '#6a4478', R: '#86827c', P: '#5c5c60', T: '#7c6650', '~': '#36648a' };
  const duellBoden = feld => { const F = lin(DB[feld] ?? DB.E ?? '#ffffff'); return eigen({ roughness: .2, side: T.DoubleSide, flatShading: false }, 'duell' + feld, `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + `e=${F}*(.5+.5*ns(p*6.)+.3*ns(p*17.))*(.7+.5*ns(p*vec2(.3,.6)));e*=mix(1.,.55,smoothstep(6.,24.,-p.y));` + 'diffuseColor.rgb=e;'); };
  /** Himmel hinter jeder Hälfte; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(`float y=vO.y+7.;vec2 q=vO.xy;` + `float g=1.+3.2*ns(vec2(q.x*.2+${o},1.))+.9*ns(vec2(q.x*.8,4.))+.25*ns(vec2(q.x*3.,7.));if(y>g){gKante=vec4(1.,1.,0.,0.);gl_FragColor=vec4(0.,0.,0.,1.);}else{float k=ns(vec2(q.x*1.3+y*.9,y*.7))*.8+.2*ns(q*5.);gl_FragColor=vec4(mix(${lin('#2c2a48')},${lin('#7a5a68')},k*smoothstep(g-3.,g,y))*(1.-.6*wert),1.);}`)); m.position.set(0, 7, -29); sc.add(m);
  }

  return {
    ...g.stil, boden, wasser, tisch, gras, steine, mauer, ruine: macheRuine(mauer, { farben: { rost: lin('#8a5030'), dunkel: lin('#282428'), kran: lin('#c89c30'), stahl: lin('#68707c') }, schnitt: lin('#a8a094') }), schleier, geist, wirkung, laut, rauch, blitz, duellBoden, himmel,
    schild, zeichnung, tafel: (el, u) => tafel(el, u, g.faktor() / R.getPixelRatio()),
    weg() { g.stil.weg(); rauch.dispose(); blitz.dispose(); treffer.dispose(); },
  };
}
