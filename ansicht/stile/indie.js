// Diorama: helle Facetten, weiche Schatten in den Ecken, Unschärfe zum Rand. Aufbau siehe doku/grafikstile.md.
import * as T from 'three';
import { lin, bild, zufall, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { macheBewuchs } from './gemeinsam/formen.js';
import { KOPF, AUS } from './gemeinsam/filter.js';
import { HAUFEN, klumpen, schrumpfe } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { mittelstrich } from './gemeinsam/strasse.js';

tauscheShader({ bias: '4.', stoff: stoffBild(`licht=mix(dunkel,hell,smoothstep(0.,.75,gLicht))*(.93+.1*oben);
      if(figur){ a=mix(diffuse*.5,mix(diffuse,vec3(1.),.36),smoothstep(.16,.7,h));licht=mix(licht,vec3(1.),.2)*1.06; }
      else if(!boden&&!bild)a=mix(vec3(dot(a,vec3(.3,.6,.1))),a,.72)*1.06+.03;else if(bild){ float g=dot(pow(a,vec3(.5)),vec3(.34));a=mix(vec3(.62,.5,.47),vec3(.95,.87,.8),smoothstep(.15,.7,g)); }`) });

// ---- Bildfilter ----
// ---- indie: weiche Schatten in Ecken, dann Unschärfe zum Rand ----
const ECKEN = KOPF + `void main(){float d0=ld(vUv),r=mix(.5,.34,ist)*aufl.y/(d0*.536),o=0.;r=clamp(r,2.,70.);float h=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  for(int i=0;i<18;i++){float w=float(i)*2.39996+h*6.283,q=r*sqrt((float(i)+.5)/18.);vec2 u=vec2(cos(w),sin(w))*px*q;float a=ld(vUv+u),b=ld(vUv-u),v=d0-(a+b)*.5;o+=smoothstep(.015,.22,v)*(1.-smoothstep(.5,1.4,v));}
  vec4 f=texture2D(tF,vUv);gl_FragColor=vec4(f.rgb*mix(vec3(1.),vec3(.5,.42,.58),min(1.,o/18.*mix(1.6,1.2,ist))),d0);}`;
const LINSE = KOPF + `
float kreis(vec2 u,float d){float a=ist>.5?smoothstep(13.,32.,d)*.75:0.;float y=abs(u.y-.5),x=abs(u.x-.5);return ist>.5?a:smoothstep(.3,.56,y)+.45*smoothstep(.36,.56,x);}
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;vec4 m=texture2D(tF,vUv);float k=kreis(vUv,m.a)*8.*gr;vec3 f=m.rgb;float n=1.;
  if(k>.4)for(int i=1;i<28;i++){float w=float(i)*2.39996;vec2 u=vUv+vec2(cos(w),sin(w))*px*k*sqrt(float(i)/28.);vec4 q=texture2D(tF,u);float g=ist>.5?step(m.a-2.,q.a):1.;f+=q.rgb*g;n+=g;}
  f/=n;vec2 q=vUv-.5;f*=1.-.32*dot(q,q);f=mix(f,vec3(1.,.985,.95),1.-smoothstep(1.6*gr,3.*gr,s));gl_FragColor=vec4(f,1.);${AUS}}`;

// ---- Schilder und Tafeln ----
const SEITE = { '#5aa0f2': '#4a8fd8', '#f0553c': '#e2604f', '#5fd0a8': '#2fa57c' };
/** Schild einer Einheit: Seite, Lebenspunkte, Zeichen, Rang */
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const F = SEITE[farbe] ?? farbe;
  { // indie: runde helle Marke mit weichem Schatten
    g.globalAlpha = matt ? .6 : 1; g.save(); g.shadowColor = '#4a3a5a66'; g.shadowBlur = 7; g.shadowOffsetY = 3; g.fillStyle = '#fffaf2'; g.beginPath(); g.roundRect(8, 8, 174, 58, 29); g.fill(); g.restore();
    g.fillStyle = F; g.beginPath(); g.arc(37, 37, 25, 0, 7); g.fill(); g.fillStyle = '#fffaf2'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#fffaf2'; g.beginPath(); for (const p of seite === 'B' ? [[37, 24], [49, 37], [37, 50], [25, 37]] : [[37, 25], [49, 46], [25, 46]]) g.lineTo(...p); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = lp < 35 ? '#d2483c' : '#4a3f55'; g.font = '700 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 102 : 118, 36); if (zeichen) { g.fillStyle = '#c98a3a'; g.fillText(zeichen, 156, 34); }
    g.fillStyle = '#e6dcd6'; g.beginPath(); g.roundRect(72, 56, 92, 5, 3); g.fill(); g.fillStyle = lp < 35 ? '#e2604f' : '#7cbf7a'; g.beginPath(); g.roundRect(72, 56, Math.max(5, .92 * lp), 5, 3); g.fill();
    if (rg) { g.fillStyle = '#6a5a7a'; g.beginPath(); g.arc(222, 37, 29, 0, 7); g.fill(); g.save(); g.translate(222, 37); g.scale(.72, .72); winkel(g, 0, 0, rg); g.restore(); }
  }
}

/** Übrige Beschriftungen auf der Karte: Text, Hausmarken, Fragezeichen */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba', ziel = false) {
  let g = c.getContext('2d');
  if (was === 'text') return;
  const m = c.width / 2; g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#fffaf2'; g.beginPath(); g.arc(m, m, m * .9, 0, 7); g.fill(); g.fillStyle = was === 'frage' ? '#9a90a8' : (SEITE[farbe] ?? farbe); g.beginPath(); g.arc(m, m, m * .76, 0, 7); g.fill(); g.fillStyle = '#fffaf2'; g.font = `800 ${m * (s.length > 1 ? .75 : 1)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(was === 'frage' ? '?' : s, m, m * 1.05);
}

/** Kleid der Seite: variablen für Menüs und Anzeigen, css für alles Weitere */
export const kleid = { css: '.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;text-shadow:none}.gegner.treffer{animation:none}.gegenueber.quer{justify-content:space-between}.gegner{flex:0 1 min(400px,calc(50% - 40px));height:max-content;margin:18px;padding:14px 20px;background:#fffaf2;color:#4a3f55;border-radius:22px;box-shadow:0 6px 18px #5a466a44}.gegner i{height:12px;border-radius:6px;background:#eadfd8}.gegner u{border-radius:6px}.gegner em{color:#8c7f92}' };

export function macheStil(werte) {
  const { R, W, H, S3, zelle, gruen } = werte;
  const FARBE = { laub: '#8fcf8a', laub2: '#b7dc84', licht: '#cfe89a', nadel: '#6fbfa0', nadel2: '#86cba4', busch: '#a5d68c', duerr: '#f0c98a', fels: '#cfc6d6', holz: '#b98a72', tot: '#c4a596', hut: '#d79ae0', stiel: '#fff2e2' };
  const g = macheGeruest('indie', {
    seite: SEITE, filter: { erst: ECKEN, dann: LINSE },
    lichter: ['#fff2e0', '#b4a2d4', '#98a2e0', '#6464a4', '#e8c4c4'], flach: true, weich: 3.2, modelle: 'mittel',
    formen: macheBewuchs({ F: FARBE, glatt: false, kegelseiten: 6, busch: [[0, .5, 0, .95]], tupfen: false, hutstufe: [7, 3],
    laub: [[0, 3, 0, 1.75, 1], [1.05, 2.3, .5, .95, 1, FARBE.licht]],
    laub2: [[0, 3.5, 0, 1.25, 1.6]] }),
  }, werte), { zeit, wert, std, eigen, roh, mitWeg, aufWeg, macheRuine, macheLaut } = g;

  // ---- Boden und Tisch. Reihenfolge der Arten: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer ----
  // Den Boden färbt facetten() je Dreieck
  const boden = () => (werte.strasse ? mitWeg(eigen({ vertexColors: true, roughness: .2 }, 'bodenband', `#include <color_fragment>
vec2 p=vP.xz;float fw=length(fwidth(p));${aufWeg(`diffuseColor.rgb=mix(diffuseColor.rgb,mix(${lin('#b4b2c4')},${lin('#fff4e0')},${mittelstrich('g')}),smoothstep(.02,-.02,g.x));`)}`, { stelle: '#include <color_fragment>' })) : std({ vertexColors: true, roughness: .2 }));
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + `float h=dreieck(p*1.5);e=mix(${lin('#7fcbd6')},${lin('#a5dfe0')},.5+.5*sin(h*40.+zeit*(.5+h)));e=mix(e,${lin('#6fbccf')},.5*ns(p*.35));` + 'diffuseColor.rgb=e;');
  // ---- Grob gerasterter Boden: dichte, ruettle, merke, hoehe und facetten greifen beim Bau der Karte ein ----
  const feldArt = (x, z) => { let best = 'E', d = 1e9; const r0 = Math.round(z / 1.5 + (H - 1) / 2); for (let r = r0 - 1; r <= r0 + 1; r++) { const o = Math.abs(r) % 2 * .5, c0 = Math.round(x / S3 + (W - .5) / 2 - o); for (let c = c0 - 1; c <= c0 + 1; c++) { const e = (x - (c + o - (W - .5) / 2) * S3) ** 2 + (z - (r - (H - 1) / 2) * 1.5) ** 2; if (e < d) { d = e; best = zelle(c, r); } } } return best; };
  let netz = null;
  const grob = {
    dichte: 2.5,
    ruettle(G) { const p = G.attributes.position, nx = G.parameters.widthSegments + 1, nz = G.parameters.heightSegments + 1, rn = zufall(97), s = .3 / 2.5 * 2; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; p.setX(k, p.getX(k) + (rn() - .5) * s); p.setZ(k, p.getZ(k) + (rn() - .5) * s); } },
    merke(G) { const { width: b, height: h, widthSegments: n, heightSegments: m } = G.parameters; netz = { p: G.attributes.position, ix: G.index, n, m, b, h }; },
    hoehe(x, z) {
      if (!netz) return undefined; const { p, ix, n, m, b, h } = netz, I = Math.floor((x / b + .5) * n), J = Math.floor((z / h + .5) * m);
      for (const [a, c] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const i = I + a, j = J + c; if (i < 0 || j < 0 || i >= n || j >= m) continue; for (let d = 0; d < 2; d++) { const o = (j * n + i) * 6 + d * 3, [q, r, s] = [ix.getX(o), ix.getX(o + 1), ix.getX(o + 2)], x1 = p.getX(q), z1 = p.getZ(q), x2 = p.getX(r) - x1, z2 = p.getZ(r) - z1, x3 = p.getX(s) - x1, z3 = p.getZ(s) - z1, D = x2 * z3 - x3 * z2, u = ((x - x1) * z3 - x3 * (z - z1)) / D, v = (x2 * (z - z1) - (x - x1) * z2) / D; if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0002) return p.getY(q) * (1 - u - v) + p.getY(r) * u + p.getY(s) * v; } }
      return undefined;
    },
    facetten(G) {
      const g = new T.BufferGeometry(), q = G.toNonIndexed(), p = q.attributes.position, C = new Float32Array(p.count * 3), rn = zufall(31), c = new T.Color(), F = Object.fromEntries(Object.entries({ E: gruen ? '#bfdc8c' : '#f3d79c', W: gruen ? '#98c98a' : '#c9d08a', G: '#d3c8d0', S: '#fae6b8', V: '#c9a4dc', '~': '#f3e0b6', H: '#ecc19a', R: '#e6dbd2', P: '#b4b2c4', T: '#d9c3b0' }).map(([k, v]) => [k, new T.Color(v)])), fels = new T.Color('#bfb3c4');
      const a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
      for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2); const x = (a.x + b.x + d.x) / 3, y = (a.y + b.y + d.y) / 3, z = (a.z + b.z + d.z) / 3, n = b.sub(a).cross(d.sub(a)).normalize().y, t = feldArt(x, z); c.copy(y < .27 ? F['~'] : F[t] ?? F.E); if (t !== 'G' && n < .72) c.lerp(fels, .6); if (t === 'G' && y > 1.25) c.lerp(new T.Color('#fff6f0'), .75); c.multiplyScalar(.93 + rn() * .12); for (let k = 0; k < 3; k++) c.toArray(C, (i + k) * 3); }
      g.setAttribute('position', p); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
    },
  };
  /** Ersatz für die Stoffe von Schnittkante, Rahmen, Beschriftung und Tisch, in der Reihenfolge von lagetisch() */
  function tisch([schnitt, rahmen, marken, platte]) {
    const setze = (m, s) => { if (m) m.material = s; }, f = ['#b9a48e', '#e6b796', '#c99a94', '#a58f9c'];
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2, flatShading: false }, 'schnitt', `float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x,t=-vP.y+(ns(vP.xz*1.3)-.5)*.25;diffuseColor.rgb=t<.1?${lin(f[0])}:t<.5?${lin(f[1])}:${lin(f[2])};`));
    setze(rahmen, std({ color: '#fff4e6', flatShading: false }));
    setze(marken, new T.MeshBasicMaterial({ map: marken.material.map, color: f[3], transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2, flatShading: false }, 'tisch', `vec2 u=gl_FragCoord.xy/aufl;diffuseColor.rgb=mix(mix(${lin('#f7cdb4')},${lin('#c9b8e4')},smoothstep(0.,1.,u.y*.8+u.x*.25)),mix(${lin('#7c749c')},${lin('#565078')},u.y),wert);`));
  }

  // ---- Bewuchs ausdünnen und umfärben ----
  const gras = L => L.filter((_, i) => i % 90 === 0).map(q => { const a = [1.7, 1.2]; q[4] *= a[0]; q[5] *= a[1]; q[8] = new T.Color(gruen ? '#a4cf7a' : '#e6bf7c'); return q; });
  const steine = L => L.filter((_, i) => i % 9 === 0).map(q => { q[4] *= 1.6; q[5] *= 1.4; q[8] = new T.Color('#d9d0dc'); return q; });
  const mauer = () => eigen({ flatShading: false }, 'mauer', `{vec3 c=vColor.rgb;c/=max(c.r,max(c.g,c.b));diffuseColor.rgb=pow(c,vec3(.55))*vec3(.9,.8,.76);}`, { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });

  // ---- Nebel und letzte bekannte Orte ----
  const schleier = () => roh(`float n=ns(vO.xz*.9+zeit*.05);gl_FragColor=vec4(mix(${lin('#efe2f0')},${lin('#30305c')},wert)*(.93+.1*n),.66);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => std({ color: '#f4ecf4',  });

  // ---- Wirkungen ----
  const rauch = bild(256, 256, g => { const rn = zufall(12); for (const [x, y, r] of HAUFEN) klumpen(g, x * 8, y * 8, r * 8.4, rn); });
  const blitz = bild(256, 256, g => klumpen(g, 128, 128, 112, zufall(5)));
  const wirkung = schrumpfe({ tone: (c, hell) => c.lerp(new T.Color(hell ? '#ffd9a0' : '#fff2ee'), hell ? .35 : .82) });
  const treffer = bild(256, 256, g => { const rn = zufall(77); for (let i = 0; i < 9; i++) { const w = i * .698, r = 62 + rn() * 14; klumpen(g, 128 + Math.cos(w) * r, 128 + Math.sin(w) * r, 34 + rn() * 12, rn); } g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffb27e'; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; klumpen(g, 128, 128, 58, rn); g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); for (let i = 0; i < 9; i++) { const w = i * .698; g.moveTo(128 + Math.cos(w) * 68 + 40, 128 + Math.sin(w) * 68); g.arc(128 + Math.cos(w) * 68, 128 + Math.sin(w) * 68, 40, 0, 7); } g.moveTo(200, 128); g.arc(128, 128, 72, 0, 7); g.fill(); });
  const laut = macheLaut(treffer);

  // ---- Zweikampf ----
  const steinig = f => 'RPTG'.includes(f), DB = { E: gruen ? '#bfdc8c' : '#f3d79c', W: '#a8d294', H: '#ecc19a', G: '#d3c8d0', S: '#fae6b8', V: '#c9a4dc', R: '#e6dbd2', P: '#b4b2c4', T: '#d9c3b0', '~': '#a5dfe0' };
  const duellBoden = feld => { const F = lin(DB[feld] ?? DB.E ?? '#ffffff'); return eigen({ roughness: .2, side: T.DoubleSide, flatShading: false }, 'duell' + feld, `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + `float h=dreieck(p*.75);e=${F}*(.93+.13*h);e=mix(e,mix(${lin('#f6dccc')},${lin('#5a5a96')},wert),smoothstep(6.,26.,-p.y)*.75);` + 'diffuseColor.rgb=e;'); };
  /** Himmel hinter jeder Hälfte; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(`float y=vO.y+7.;vec2 q=vO.xy;` + `vec3 e=mix(mix(${lin('#fbdcc4')},${lin(dir > 0 ? '#b4d4ee' : '#dcb8dc')},smoothstep(0.,9.,y)),mix(${lin('#6a64a4')},${lin('#30305e')},smoothstep(0.,9.,y)),wert);float s=length(q-vec2(${dir > 0 ? '-4.,-1.5' : '5.,-2.'}));e=mix(e,mix(${lin('#fff6dc')},${lin('#e4e4ff')},wert),1.-smoothstep(1.3,1.34,s));e+=.05*(1.-smoothstep(1.3,4.,s));
  for(int i=0;i<3;i++){float f=float(i),x=q.x*(.22+.1*f)+${o}+f*7.,a=hs(vec2(floor(x),f)),b=hs(vec2(floor(x)+1.,f)),g=(3.4-f*1.2)*mix(a,b,fract(x))+1.-f*.2;if(y<g)e=mix(mix(${lin('#d8bcd4')},${lin('#a9cba4')},f*.5),mix(${lin('#54508c')},${lin('#3c4a78')},f*.5),wert)*(a>b?1.05:.96);}gl_FragColor=vec4(e,1.);`)); m.position.set(0, 7, -29); sc.add(m);
  }

  return {
    ...g.stil, boden, wasser, tisch, gras, steine, mauer, ruine: macheRuine(mauer, { farben: { rost: lin('#e0a58c'), dunkel: lin('#8f7f9c'), kran: lin('#f4d58a'), stahl: lin('#b9c0d6') }, schnitt: lin('#fff4e6') }), schleier, geist, wirkung, laut, rauch, blitz, duellBoden, himmel,
    schild, zeichnung, tafel: null, ...grob, raster: [0xfffaf0, .4],
    weg() { g.stil.weg(); rauch.dispose(); blitz.dispose(); treffer.dispose(); },
  };
}
