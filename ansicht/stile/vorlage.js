// Vorlage für neue Grafikstile: ein schlichtes Gipsmodell, das jeden Einhängepunkt einmal benutzt. Aufbau siehe doku/grafikstile.md.
import * as T from 'three';
import { lin, bild, zufall, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { macheBewuchs } from './gemeinsam/formen.js';
import { KOPF, AUS } from './gemeinsam/filter.js';
import { HAUFEN, klumpen, schrumpfe } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { mittelstrich } from './gemeinsam/strasse.js';

// ---- Lichtrechnung: a ist die Eigenfarbe, licht der Farbfaktor. Gilt für alle Stoffe aus std() und eigen() ----
tauscheShader({ bias: '1.', stoff: stoffBild(`licht=mix(dunkel,hell,smoothstep(.05,.6,gLicht))*(.92+.1*oben);
      if(figur)a=mix(diffuse*.45,mix(diffuse,vec3(1.),.25),smoothstep(.15,.7,h));else if(bild)a=mix(vec3(.5,.47,.43),vec3(.92,.88,.82),smoothstep(.12,.7,h));`) });

// ---- Bildfilter: feine Linie, wo Tiefe oder Kennzahl springen, sonst das Bild, wie es ist ----
const LINIE = KOPF + `void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;vec4 k0=texture2D(tK,vUv);float d0=ld(vUv),l=0.;
  for(int i=0;i<4;i++){float w=float(i)*1.5708;vec2 v=vUv+vec2(cos(w),sin(w))*px*gr;vec4 k=texture2D(tK,v);float d=ld(v);l+=max(step(.012,abs(k.b-k0.b)),step(.4+d0*.004,abs(d-d0)))*step(d0,d+.07)*step(k.a,.4);}
  vec3 f=clamp(texture2D(tF,vUv).rgb,0.,1.);f*=1.-.5*min(1.,l)*(1.-smoothstep(.5,.8,k0.a));
  f=mix(f,vec3(.95),1.-smoothstep(1.*gr,2.5*gr,s));gl_FragColor=vec4(f,1.);${AUS}}`;

// ---- Schilder und Tafeln ----
const SEITE = { '#5aa0f2': '#3f78c4', '#f0553c': '#c9503c', '#5fd0a8': '#3a9a78' }, HELL = '#f7f3ea', TINTE = '#3a352e';
/** Schild einer Einheit, 256 x 80: Seite, Lebenspunkte, Zeichen, Rang */
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  g.globalAlpha = matt ? .6 : 1; g.fillStyle = HELL; g.fillRect(8, 8, 174, 60); g.fillStyle = SEITE[farbe] ?? farbe; g.fillRect(8, 8, 56, 60);
  g.fillStyle = HELL; g.beginPath(); for (const p of seite === 'B' ? [[36, 20], [54, 38], [36, 56], [18, 38]] : [[36, 20], [54, 54], [18, 54]]) g.lineTo(...p); g.fill();
  g.fillStyle = lp < 35 ? '#b8281e' : TINTE; g.font = '700 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 102 : 122, 36); if (zeichen) g.fillText(zeichen, 160, 36);
  g.fillRect(70, 60, 1.06 * lp, 5); if (rg) { g.fillStyle = TINTE; g.fillRect(194, 10, 56, 56); winkel(g, 222, 38, rg); }
}
/** Übrige Beschriftungen: 'frage' (letzte bekannte Position), 'bau' (Buchstabe über Gebäuden), 'text' (Schadenszahlen) */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba') {
  if (was === 'text') return; // gewohnte Schrift
  const g = c.getContext('2d'), m = c.width / 2; g.clearRect(0, 0, c.width, c.height); g.fillStyle = HELL; g.fillRect(m * .15, m * .15, m * 1.7, m * 1.7); g.fillStyle = was === 'frage' ? '#8a857c' : SEITE[farbe] ?? farbe; g.fillRect(m * .28, m * .28, m * 1.44, m * 1.44);
  g.fillStyle = HELL; g.font = `800 ${m * (s.length > 1 ? .75 : 1)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(was === 'frage' ? '?' : s, m, m * 1.05);
}

/** Kleid der Seite: variablen für Menüs und Anzeigen (alle Namen oben in app/stil.css), css für alles Weitere */
export const kleid = {
  variablen: { '--dunkel': '#efe9dd', '--hell': '#2f2a23', '--matt': '#6a6256', '--text': '#443d33', '--akzent': '#b4642c', '--auf-akzent': '#fffaf0', '--A': '#3f78c4', '--B': '#c9503c', '--leiste': '#efe9dde8', '--knopf': '#dcd3c2', '--feld': '#dfd7c8', '--linie': '#b9ae9a', '--schleier': '#efe9ddc8', '--radius': '4px' },
  css: '.gegner{text-shadow:0 0 4px var(--dunkel),0 0 2px var(--dunkel)}',
};

export function macheStil(werte) {
  const { gruen, leicht } = werte;
  const g = macheGeruest('vorlage', {
    seite: SEITE, filter: { dann: LINIE }, lichter: ['#fff6e8', '#8f8c9c', '#8c98d0', '#4a4c78', '#d8d2c6'], weich: 2, modelle: 'bewuchs',
    formen: macheBewuchs({ F: { laub: '#a9bf8e', laub2: '#b8c99a', licht: '#cad8ae', nadel: '#8fae94', nadel2: '#9cb89e', busch: '#b0c496', duerr: '#d8bd8c', fels: '#c9c3b8', holz: '#a88f74', tot: '#b3a28e', hut: '#c49ab8', stiel: '#f0e8da' }, kugelstufe: leicht ? 1 : 2,
      laub: [[0, 3, 0, 1.6], [1.1, 2.4, .4, 1]], laub2: [[0, 3.6, 0, 1.2, 1.3]] }),
    // dateien: ['panzer'] lädt modelle/stile/vorlage/panzer.glb statt modelle/panzer.glb
  }, werte), { std, eigen, roh, bodenStoff, aufWeg, macheRuine, HEX, wahl, macheLaut } = g;

  // ---- Boden, Wasser, Tisch. Reihenfolge: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer ----
  const ART = [gruen ? '#c3cf9f' : '#dfcfa2', gruen ? '#a8bb8c' : '#c6c795', '#c4beb4', '#ecdcb4', '#b9a5c4', '#cdbf9c', '#cfb594', '#cbc3b8', '#a8a49e', '#bfb0a0'];
  const boden = () => bodenStoff(HEX('.3') + `vec3 e=${wahl(ART)};${aufWeg(`float fw=length(fwidth(p));e=mix(e,mix(${lin('#a8a49e')},${lin('#f0e8da')},${mittelstrich('g')}),smoothstep(fw,-fw,g.x));`)}e*=1.-.18*step(gitter,.02);e*=1.-.25*smoothstep(.1,.5,steil);diffuseColor.rgb=e;`);
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vP.xy;diffuseColor.rgb=mix(${lin('#8fb6c2')},${lin('#a9c9d0')},smoothstep(.45,.55,ns(p*1.4+zeit*.12)));`);
  function tisch([schnitt, rahmen, marken, platte]) {
    const setze = (m, s) => { if (m) m.material = s; };
    setze(schnitt, std({ color: '#b7a88f', side: T.DoubleSide, roughness: .2 })); setze(rahmen, std({ color: '#efe8da' })); setze(platte, std({ color: '#d8d0c2', roughness: .2 }));
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: '#6a6256', transparent: true, depthWrite: false }));
  }

  // ---- Bewuchs: Listen aus karte.js, jede Zeile ein Halm oder Stein, [4] bis [6] Grösse, [8] Farbe ----
  const gras = L => L.filter((_, i) => i % 30 === 0).map(q => { q[4] *= 1.5; q[5] *= 1.3; q[8] = new T.Color('#a9b888'); return q; });
  const steine = L => L.filter((_, i) => i % 6 === 0).map(q => { q[8] = new T.Color('#cfc8bc'); return q; });
  // Mauern: vM ist der Ort auf der Wand in Weltmaß, unten 0. Rötliche Eckfarben (vColor.r > vColor.g * 1.58) sind Ziegel. Große Ruinen nehmen denselben Stoff
  const mauer = () => eigen({}, 'mauer', `diffuseColor.rgb=vColor.r>vColor.g*1.58?${lin('#d9b8a4')}:${lin('#dcd4c6')};`, { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });
  const ruine = macheRuine(mauer, { farben: { rost: lin('#c9a088'), dunkel: lin('#8a8078'), kran: lin('#e0c078'), stahl: lin('#b0b6bc') }, schnitt: lin('#f4eee2') });

  // ---- Nebel, letzte bekannte Position, eigene Stoffe und Formen ----
  const schleier = () => roh(`gl_FragColor=vec4(mix(${lin('#8f8c94')},${lin('#25273c')},wert),.6);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => std({ color: '#e4ded4', transparent: true, opacity: .6 });
  /** Stoffe, die sonst aus dem Code kommen. Nichts zurückgeben heisst: der gewohnte bleibt */
  const stoff = (was, normal, w) => {
    if (was === 'damm') return std({ color: '#cbc4b8' }); if (was === 'mine') return std({ color: '#4c463e' }); if (was === 'stahl' || was === 'truemmer') return std({ color: '#8d857a' });
    if (was === 'wrack') { normal.color.set('#8a8278'); return normal; }
    if (was === 'flut') { normal.color.set('#7ea9b6'); return normal; }
  };
  const klotz = new T.BoxGeometry(.5, .5, .5);
  /** Eigene Formen, Ursprung in der Mitte des Felds am Boden. Hier nur für Sperren, Minen bleiben die gewohnten Teller */
  const form = was => { if (was !== 'sperre') return null; const o = new T.Group(); for (const x of [-.55, 0, .55]) { const m = new T.Mesh(klotz, std({ color: '#d2cabd' })); m.position.set(x, .25, x ? .1 : -.1); m.rotation.y = x; o.add(m); } return o; };

  // ---- Wirkungen ----
  const wolke = f => bild(256, 256, q => { const rn = zufall(12); for (const [x, y, r] of HAUFEN) klumpen(q, x * 8, y * 8, r * 8.4, rn); q.fillStyle = f; q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .4; q.fillRect(0, 0, 256, 256); });
  const rauch = wolke('#cfc7ba'), blitz = wolke('#f0b060'), treffer = wolke('#e08850'), wirkung = schrumpfe({ tone: (c, hell) => c.lerp(new T.Color('#ffffff'), hell ? .4 : .8) }), laut = macheLaut(treffer);
  const scheibe = (radius, farbe) => { const m = new T.Mesh(new T.RingGeometry(radius * .9, radius, 6), new T.MeshBasicMaterial({ color: farbe, transparent: true, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; return m; };
  const weg = m => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); };
  /** Einsatz der Satelliten: läuft neben der gewohnten Anzeige. dauer(ms, t => …) folgt der Uhr der Karte */
  async function satellit(sc, ort, { farbe, dauer }) { const m = scheibe(3.2, farbe); m.position.copy(ort); m.position.y += .3; sc.add(m); await dauer(900, t => { m.scale.setScalar(.2 + t); m.material.opacity = 1 - t; }); weg(m); }
  /** Orbitalschlag statt des Lichtstrahls: auf(t) baut auf, ab(t) lässt vergehen, weg() räumt ab */
  function orbital(sc, ort) {
    const m = new T.Mesh(new T.CylinderGeometry(.5, .5, 40, 6, 1, true), new T.MeshBasicMaterial({ color: '#fff0d0', transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); m.position.copy(ort); m.position.y += 20; sc.add(m);
    return { auf(t) { m.scale.set(.1 + t, 1, .1 + t); }, ab(t) { m.material.opacity = .9 * (1 - t); }, weg: () => weg(m) };
  }

  // ---- Zweikampf und Einzelansicht ----
  const duellBoden = feld => std({ color: ART['EWGSV~HRPT'.indexOf(feld)] ?? ART[0], roughness: .2, side: T.DoubleSide });
  function himmel(sc) { const m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(`gl_FragColor=vec4(mix(mix(${lin('#e6dfd2')},${lin('#c4ccd4')},smoothstep(0.,20.,vO.y+7.)),${lin('#34385a')},wert),1.);`)); m.position.set(0, 7, -29); sc.add(m); }
  /** Letzter Schliff der Einzelansicht, darf fehlen */
  const vitrine = ({ boden: b }) => b.scale.set(1.05, 1, 1.05);

  return {
    ...g.stil, boden, wasser, tisch, gras, steine, mauer, ruine, schleier, geist, stoff, form, wirkung, laut, rauch, blitz, satellit, orbital, duellBoden, himmel, vitrine, schild, zeichnung, tafel: null,
    raster: [0x3a352e, .12], sockel: '#cfc6b6',
    weg() { g.stil.weg(); klotz.dispose(); for (const t of [rauch, blitz, treffer]) t.dispose(); },
  };
}
