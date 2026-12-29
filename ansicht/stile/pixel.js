// Pixel Art: feste Farbtafel, grobe Punkte, Umriss von genau einem Punkt. Aufbau siehe doku/grafikstile.md.
import * as T from 'three';
import { lin, zufall, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { M } from './gemeinsam/stempel.js';
import { macheBewuchs } from './gemeinsam/formen.js';
import { breite, pixelText, raster, kasten, wappen, winkelPx } from './gemeinsam/schrift.js';
import { KOPF, farbtafel, naechste, GAMMA, vergroessern } from './gemeinsam/filter.js';
import { ball, HAUFEN, kachelbild, schrumpfe } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';

tauscheShader({ bias: '.3', stoff: stoffBild(`if(figur){ float v=h*1.05+(gLicht>.3?.2:-.04)+(oben>.6?.16:oben<-.1?-.2:0.);v=floor(clamp(v,0.,.99)*5.);
        a=v<1.?vec3(.012,.01,.022)+diffuse*.08:v<2.?diffuse*.3:v<3.?diffuse*.85:v<4.?mix(diffuse,vec3(1.),.2):mix(diffuse,vec3(1.),.62);a=mix(a,satt,bunt);licht=mix(vec3(1.),hell,.25); }
      else { if(bild)a=pow(a,vec3(.6))*1.15;licht=gLicht>.62&&!boden?hell*1.12:gLicht>.22?hell:gLicht>.1&&!boden?mix(dunkel,hell,.4):dunkel; vec3 c=a*licht;float g=max(c.r,c.g);a.b*=min(1.,g*max(1.25,a.b/max(.01,max(a.r,a.g)))/max(.001,c.b)); }`) });

// ---- Bildfilter ----
const PIXELFARBEN = '1c3a3c 1f5c46 2f8a45 5dbb3f a2dd4b dcf27a 3a2430 6e3f36 a8643c d99a4e f5cf72 fff0b0 16204a 1f3f9a 2b6fe0 45aaf5 93e0ff dff8ff 4a1030 94183c dc2f3c ff6a4a ffae7a 14121f 33324a 5c6079 8d93a8 c2c8d2 ffffff 3c2068 7038a8 b060d8 ee9cec 0f5a5c 16947a 3fd0a0 a4f5c8 ffd52e ff9a1f'.split(' ');
// ---- pixel: Umriss von genau einem Punkt aussen um jede Figur, dann auf die Farbtafel ----
const PIXEL = KOPF + GAMMA + naechste(PIXELFARBEN.length) + `void main(){
  vec4 k0=texture2D(tK,vUv);float d0=ld(vUv),aussen=0.,innen=0.;
  for(int i=0;i<4;i++){vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1),u=vUv+o*px;vec4 k=texture2D(tK,u);float d=ld(u);
    if(k.b>.05&&abs(k.b-k0.b)>.012&&d<d0+.12&&k.a<.4)aussen=1.;
    if(k.b>.05&&abs(k.b-k0.b)<.012&&d<d0-.34)innen=1.;}
  vec3 f=srgb(texture2D(tF,vUv).rgb);
  if(aussen>0.&&k0.a<.6)f=vec3(.08,.07,.12);else if(innen>0.)f*=.52;
  gl_FragColor=vec4(naechste(f),1.);}`;
const FARBEN = farbtafel(PIXELFARBEN);

// ---- Schilder und Tafeln ----
const SEITE = { '#5aa0f2': '#2b6fe0', '#f0553c': '#dc2f3c', '#5fd0a8': '#3fd0a0' };
const TINTE = '#14121f';
/** Schild einer Einheit: Seite, Lebenspunkte, Zeichen, Rang */
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const c = g.canvas, F = SEITE[farbe] ?? farbe;
  const b = zeichen ? 37 : 30; g = raster(c, 48, 13, 1, b / 2); g.globalAlpha = 1;
  kasten(g, 1, 0, b - 2, 13, TINTE); kasten(g, 0, 1, b, 11, TINTE); kasten(g, 1, 1, 9, 11, matt ? '#5c6079' : F); kasten(g, 10, 1, b - 11, 8, matt ? '#8d93a8' : '#ffffff'); wappen(g, 2, 3, seite, '#ffffff');
  const w = breite(lp); pixelText(g, lp, 11 + Math.floor((17 - w) / 2) + (w < 17 ? 1 : 0), 1, lp < 35 ? '#dc2f3c' : TINTE); if (zeichen) pixelText(g, zeichen === '+' ? '+' : zeichen, 30, 1, '#a8643c');
  kasten(g, 10, 9, b - 11, 1, TINTE); kasten(g, 10, 10, b - 11, 2, '#5c6079'); kasten(g, 10, 10, Math.max(1, Math.round((b - 11) * lp / 100)), 2, lp < 35 ? '#ff6a4a' : '#5dbb3f');
  if (rg) { kasten(g, b, 1, 9, 11, TINTE); winkelPx(g, b + 1, 2, rg, '#ffd52e'); }
}

/** Übrige Beschriftungen auf der Karte: Text, Hausmarken, Fragezeichen */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba', ziel = false) {
  let g = c.getContext('2d');
  const k = 1;
  if (was === 'text') { const b = breite(s) + 4; g = raster(c, b, 12, 1); for (const [a, d] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) pixelText(g, s, 2 + a, 3 + d, TINTE); pixelText(g, s, 2, 3, farbe); return; }
  const z = was === 'frage' ? '?' : s, b = Math.max(13, breite(z) + 6), h = 13; g = raster(c, b, h, k);
  kasten(g, 1, 0, b - 2, h, TINTE); kasten(g, 0, 1, b, h - 2, TINTE); kasten(g, 1, 1, b - 2, h - 2, was === 'frage' ? '#5c6079' : (SEITE[farbe] ?? farbe)); pixelText(g, z, (b - breite(z)) >> 1, 3, '#ffffff', TINTE);
}

/** Anzeige im Zweikampf als Leinwand. punkt: Grösse eines Rasterpunkts in CSS-Bildpunkten */
function tafel(el, u, punkt) {
  let c = el.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); el.append(c); } const F = SEITE[u.farbe] ?? u.farbe, zusatz = u.zusatz ?? '';
  const k = 1, B = 170, H = 33; c.width = B; c.height = H; c.style.cssText = `width:${B * k * punkt}px;height:${H * k * punkt}px;image-rendering:pixelated`; const g = c.getContext('2d');
  kasten(g, 1, 0, B - 2, H, TINTE); kasten(g, 0, 1, B, H - 2, TINTE); kasten(g, 1, 1, B - 2, H - 2, '#33324a'); kasten(g, 1, 1, B - 2, 1, '#5c6079'); kasten(g, 2, 2, 4, H - 4, F); pixelText(g, u.name, 10, 5, '#ffffff', TINTE); pixelText(g, u.lp + ' LP', B - 5 - breite(u.lp + ' LP'), 5, u.lp < 35 ? '#ff6a4a' : '#ffd52e', TINTE);
  kasten(g, 9, 14, B - 14, 6, TINTE); for (let i = 0; i < 20; i++) kasten(g, 10 + i * (B - 16) / 20, 15, Math.floor((B - 16) / 20) - 1, 4, i * 5 < u.lp ? F : '#5c6079'); for (let i = 0; i * 5 < u.lp; i++) kasten(g, 10 + i * (B - 16) / 20, 15, Math.floor((B - 16) / 20) - 1, 1, '#ffffff'); pixelText(g, zusatz.slice(0, 26), 10, 23, '#c2c8d2');
}

/** Kleid der Seite: variablen für Menüs und Anzeigen, css für alles Weitere */
export const kleid = { css: '.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;text-shadow:none}.gegner.treffer{animation:none}.gegner>b,.gegner>span,.gegner>i,.gegner>em{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.gegner{display:block;padding:18px}.quer .gegner+.gegner{display:flex;justify-content:flex-end;align-items:flex-start}.gegner canvas{max-width:100%}' };

export function macheStil(werte) {
  const { R, W, H, gruen, leicht } = werte;
  const FARBE = { laub: '#2f8a45', laub2: '#38963f', licht: '#a2dd4b', nadel: '#1f5c46', nadel2: '#2f8a45', busch: '#2f8a45', duerr: '#d99a4e', fels: '#8d93a8', holz: '#6e3f36', tot: '#a8643c', hut: '#b060d8', stiel: '#fff0b0' };
  const g = macheGeruest('pixel', {
    seite: SEITE, filter: { erst: PIXEL, dann: vergroessern(false) }, tafeln: [FARBEN, FARBEN],
    lichter: ['#fffaf0', '#8088e8', '#7c8cd8', '#3c3c90', '#14121f'], raster: 400,
    formen: macheBewuchs({ F: FARBE, kugelstufe: leicht ? 1 : 2, felsstufe: 1,
    laub: [[0, 3, 0, 1.55], [1.2, 2.5, .35, 1.05], [-1.2, 2.55, .3, 1.1], [.15, 2.35, 1.05, 1.05], [-.45, 3.75, .25, .85, .9, FARBE.licht]],
    laub2: [[0, 4, 0, 1.15, 1.2], [.6, 3, .3, 1.05], [-.65, 2.9, .2, 1.05], [-.3, 4.5, .3, .65, .9, FARBE.licht]] }),
  }, werte), { zeit, wert, std, eigen, roh, bodenStoff, HEX, wahl, macheLaut } = g;

  // ---- Boden und Tisch. Reihenfolge der Arten: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer ----
  const BODEN = () => { const a = gruen ? ['#5dbb3f', '#2f8a45', '#8d93a8', '#f5cf72', '#7038a8', '#f5cf72', '#d99a4e', '#8d93a8', '#5c6079', '#a8643c'] : ['#f5cf72', '#5dbb3f', '#8d93a8', '#fff0b0', '#7038a8', '#fff0b0', '#d99a4e', '#8d93a8', '#5c6079', '#a8643c'], b = gruen ? ['#a2dd4b', '#5dbb3f', '#c2c8d2', '#fff0b0', '#b060d8', '#fff0b0', '#f5cf72', '#c2c8d2', '#5c6079', '#d99a4e'] : ['#fff0b0', '#a2dd4b', '#c2c8d2', '#ffffff', '#b060d8', '#ffffff', '#f5cf72', '#c2c8d2', '#5c6079', '#d99a4e'];
      return HEX('.4') + `float s=exp2(ceil(log2(13.*pkt))),y=vP.y;vec3 e=${wahl(a)},e2=${wahl(b)};float fl=ns(p*.8+20.)+.05*schach();e=mix(e,e2,step(t1==2||t1==7?.6:.68,fl));
  if(t1==2){e=mix(${lin('#c2c8d2')},${lin('#8d93a8')},step(.2,steil));e=mix(e,${lin('#5c6079')},step(.42,steil+.05*schach()));}
  if(t1==0||t1==1){if(stempel(p,y,s,${M.gras},.6,3.))e=${gruen ? lin('#2f8a45') : lin('#a8643c')};if(stempel(p,y,s,${M.halm},.35,29.))e=${gruen ? lin('#dcf27a') : lin('#a2dd4b')};if(t1==0&&stempel(p,y,s,${M.blume},.09,51.))e=hs(floor(p/s))>.5?${lin('#ffffff')}:${lin('#ee9cec')};}
  if(t1==3&&stempel(p,y,s,${M.welle},.45,5.))e=${lin('#d99a4e')};if(t1==4){if(stempel(p,y,s,${M.stein},.45,5.))e=${lin('#3c2068')};if(stempel(p,y,s,${M.blume},.3,35.))e=${lin('#ee9cec')};}
  if(t1==7||t1==9||t1==6){if(stempel(p,y,s,${M.stein},.4,5.))e=${lin('#6e3f36')};if(stempel(p,y,s,${M.punkt},.4,15.))e=${lin('#c2c8d2')};}
  if(t1==8){vec2 f=fract(p*2.3);if(f.x<pkt*2.6||f.y<pkt*2.9)e=${lin('#33324a')};if(abs(p.y-m1.y)<pkt*1.2&&abs(abs(p.x-m1.x)-.43)<.2)e=${lin('#f5cf72')};}
  if(vP.y<.3&&(t1==5||t2==5))e=vP.y<.19?${lin('#ffffff')}:${lin('#fff0b0')};else if(t1!=t2&&grenze<pkt*1.1)e*=.42;
  if(aus>0.&&schach()>.5)e*=.5;if(gitter<pkt*.62&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y*1.),4.)<2.)e*=.55;diffuseColor.rgb=e;`; };
  const boden = () => bodenStoff(BODEN());
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + `float s=exp2(ceil(log2(13.*pkt))),T=floor(zeit*2.);e=mix(${lin('#2b6fe0')},${lin('#1f3f9a')},step(.62,ns(p*.5)+.05*schach()));if(stempel(p,.13,s,${M.glanz},.3,3.+mod(T,4.)))e=${lin('#45aaf5')};if(stempel(p,.13,s,${M.welle},.14,40.+mod(floor(zeit*1.4),5.)))e=${lin('#dff8ff')};` + 'diffuseColor.rgb=e;');
  /** Ersatz für die Stoffe von Schnittkante, Rahmen, Beschriftung und Tisch, in der Reihenfolge von lagetisch() */
  function tisch([schnitt, rahmen, marken, platte]) {
    const setze = (m, s) => { if (m) m.material = s; }, f = ['#5dbb3f', '#a8643c', '#6e3f36', '#fff0b0'];
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2, flatShading: false }, 'schnitt', `float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x,t=-vP.y+(ns(vP.xz*1.3)-.5)*.25;diffuseColor.rgb=t<.1?${lin(f[0])}:t<.5?${lin(f[1])}:${lin(f[2])};` + ('if(hs(floor(vec2(u,vP.y)*7.))>.86)diffuseColor.rgb*=.55;')));
    setze(rahmen, eigen({ roughness: 1 }, 'rahmen', `diffuseColor.rgb=mix(${lin('#a8643c')},${lin('#5c6079')},wert);`));
    setze(marken, new T.MeshBasicMaterial({ map: marken.material.map, color: f[3], transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2, flatShading: false }, 'tisch', `vec2 q=mat2(.7071,.7071,-.7071,.7071)*vP.xz*.55,g=mod(floor(q),2.);diffuseColor.rgb=mix(${lin('#33324a')},${lin('#14121f')},abs(g.x-g.y));`));
  }

  // ---- Bewuchs ausdünnen und umfärben ----
  const gras = L => [];
  const steine = L => L.filter((_, i) => i % 9 === 0).map(q => { q[4] *= 1.6; q[5] *= 1.4; q[8] = new T.Color('#b4aca4'); return q; });
  const mauer = () => eigen({ flatShading: false }, 'mauer', `{vec3 c=vColor.rgb;bool zi=c.r>c.g*1.58;c=zi?${lin('#a8643c')}:c.b>c.r?${lin('#8d93a8')}:${lin('#c2c8d2')};if(zi){vec2 z=vM/vec2(.2,.11);z.x+=.5*mod(floor(z.y),2.);if(fract(z.y)<.25||fract(z.x)<.14)c*=.5;}else if(ns(vM*8.+vP.xz)>.7)c*=.7;diffuseColor.rgb=c;}`, { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });

  // ---- Nebel und letzte bekannte Orte ----
  const schleier = () => roh(`if(schach()<.5)discard;gl_FragColor=vec4(${lin('#14121f')},1.);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => std({ color: '#c2c8d2',  });

  // ---- Wirkungen ----
  const rauch = kachelbild(32, g => ball(g, 32, HAUFEN, [[1.18, '#14121f'], [1, '#8d93a8'], [.72, '#c2c8d2'], [.4, '#ffffff']]));
  const blitz = kachelbild(32, g => { const rn = zufall(41); for (const [k, f] of [[1.12, '#14121f'], [1, '#ffffff']]) { g.fillStyle = f; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const a = x - 15.5, b = y - 15.5, w = Math.atan2(b, a), r = 9.5 + 5 * Math.cos(w * 8) + 1.4 * Math.sin(w * 3); if (Math.hypot(a, b) < r * k) g.fillRect(x, y, 1, 1); } } if (rn() > 2) g.fill(); });
  const wirkung = schrumpfe({ tone: (c, hell) => { if (!hell) c.lerp(new T.Color('#ffffff'), .55); }, stufen: 6, dreh: false });
  const treffer = kachelbild(48, g => { for (const [r, f] of [[1, '#14121f'], [.92, '#dc2f3c'], [.76, '#ff9a1f'], [.58, '#ffd52e'], [.36, '#ffffff']]) { g.fillStyle = f; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const a = x - 23.5, b = y - 23.5, w = Math.atan2(b, a); if (Math.hypot(a, b) < (17 + 6 * Math.cos(w * 10)) * r) g.fillRect(x, y, 1, 1); } } });
  const laut = macheLaut(treffer, { stufen: 7 });

  // ---- Zweikampf ----
  const steinig = f => 'RPTG'.includes(f), DB = { E: gruen ? '#5dbb3f' : '#f5cf72', W: '#2f8a45', H: '#d99a4e', G: '#8d93a8', S: '#f5cf72', V: '#7038a8', R: '#8d93a8', P: '#5c6079', T: '#a8643c', '~': '#2b6fe0' };
  const duellBoden = feld => { const F = lin(DB[feld] ?? DB.E ?? '#ffffff'); return eigen({ roughness: .2, side: T.DoubleSide, flatShading: false }, 'duell' + feld, `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + `float s=clamp(exp2(ceil(log2(13.*fwidth(p.x)))),.25,4.);e=${F};e=mix(e,${steinig(feld) ? 'e*1.5' : feld === 'E' && gruen ? lin('#a2dd4b') : 'e*1.35'},step(.62,ns(p*vec2(.4,.8))+.05*schach()));if(stempel(p,0.,s,${steinig(feld) ? M.stein : M.gras},.6,3.))e=${steinig(feld) ? lin('#33324a') : 'e*.45'};if(stempel(p,0.,s,${steinig(feld) ? M.punkt : M.halm},.4,29.))e=${steinig(feld) ? lin('#c2c8d2') : lin('#dcf27a')};${steinig(feld) ? '' : `if(stempel(p,0.,s,${M.blume},.08,51.))e=vec3(1.);`}` + 'diffuseColor.rgb=e;'); };
  /** Himmel hinter jeder Hälfte; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(`float y=vO.y+7.;vec2 q=vO.xy;` + `float P=.13;q=floor(q/P)*P;y=q.y+7.;float b=clamp(y/1.7+.35*(mod(q.x/P+q.y/P,2.)-.5),0.,5.);vec3 e=b<1.?${lin('#dff8ff')}:b<2.?${lin('#93e0ff')}:b<3.8?${lin('#45aaf5')}:${lin('#2b6fe0')};if(wert>.5)e=b<1.?${lin('#7038a8')}:b<2.?${lin('#3c2068')}:b<3.8?${lin('#1f3f9a')}:${lin('#16204a')};
  float n=ns(vec2(q.x*.2+${o},q.y*.6))+.4*ns(q*1.1);if(n>.86&&y>2.2&&y<9.)e=wert>.5?${lin('#33324a')}:n<.93?${lin('#c2c8d2')}:vec3(1.);if(wert>.5&&hs(floor(q/.4))>.985&&y>3.)e=vec3(1.);
  float g=1.6+2.2*ns(vec2(q.x*.22+${o},1.))+.5*ns(vec2(q.x*1.1,4.)),g2=.6+1.3*ns(vec2(q.x*.35+${o},9.))+.35*floor(3.*hs(vec2(floor(q.x*2.),2.)));if(y<g)e=wert>.5?${lin('#16204a')}:y>g-.5?${lin('#8d93a8')}:${lin('#5c6079')};if(y<g2)e=wert>.5?${lin('#14121f')}:${lin('#1f5c46')};gl_FragColor=vec4(e,1.);`)); m.position.set(0, 7, -29); sc.add(m);
  }

  return {
    ...g.stil, boden, wasser, tisch, gras, steine, mauer, schleier, geist, wirkung, laut, rauch, blitz, duellBoden, himmel,
    schild, zeichnung, tafel: (el, u) => tafel(el, u, g.faktor() / R.getPixelRatio()),
    weg() { g.stil.weg(); rauch.dispose(); blitz.dispose(); treffer.dispose(); },
  };
}
