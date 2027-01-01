// 3D-Ansicht der Partie. Bekommt Zustand und Ereignisse, kennt keine Regeln.
import { tx, txIn } from '../app/sprache.js';
import * as T from 'three';
import { schussKlang, trefferKlang, endeKlang } from './klang.js';
import './altechips.js';
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js';
import { belebe } from './beleben.js';
import { rang, RAENGE } from '../regeln/erfahrung.js';
import { winkel } from './abzeichen.js';
import { abstand, nachbarn } from '../regeln/hex.js';
import { macheGegenueber } from './gegenueber.js';
import { macheAsphalt } from './asphalt.js';
import { BREITE } from './strassen.js';
import { macheStadt } from './stadtbau.js';
import { DUNKEL, lagetisch, SAUM } from './rand.js';
import { fassungen } from './modelle.js';
import { stilland } from './stilland.js';
import { macheWeltraum } from './weltraum.js';
import { SCHLAGFARBE } from './schlagfarbe.js';

const S3 = Math.sqrt(3), HP = Math.PI / 2;
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
const hs = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const ns = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - v) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * v;
};
const fb = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * ns(x, y); x = x * 2.03 + 7; y = y * 2.03 + 3; a *= .5; } return s; };
// Höhe je Geländeart
const HOEHE = { E: .45, W: .5, G: .75, '~': -.25, S: .42, V: .35, H: .55, R: .5, P: .42, T: .5, M: -.75, A: .27, N: .27, K: .17 };
export const GROESSE = { panzer: .215, roboter: .235, hubschrauber: .2, haubitze: .2, belagerer: .2, traeger: .19, schwarmtraeger: .19, zerstoerer: .18, kreuzer: .18, landungsboot: .16, ponton: .16, kanonenboot: .17, schwimmdrohne: .17, uboot: .17, tauchdrohne: .17, abfangjaeger: .19, abfangdrohne: .19, bomber: .2, bombendrohne: .2, landkreuzer: .25, schreiter: .24, urbaum: .25 };
const SCHWEBT = { hubschrauber: 1.15, drohne: 1.15, samen: 1.05, abfangjaeger: 1.3, abfangdrohne: 1.3, bomber: 1.2, bombendrohne: 1.2 };
/** So tief liegt ein getauchtes Boot: Der Rumpf verschwindet, Turm und Sehrohr schauen heraus */
const TIEF = .2;
// Waffe je Einheit: bestimmt Geschosse, Farbe und Geräusch
/** Geschütze mit eigenem Knall. */
const WAFFE = { kundschafter: 'mg', gelaende: 'mg', flak: 'mg', panzer: 'kanone', roboter: 'kanone', raketen: 'rakete', hubschrauber: 'rakete', geschuetz: 'rakete', sturm: 'mg', haubitze: 'kanone', belagerer: 'kanone', ranke: 'dorn', roller: 'dorn', pflanze: 'dorn', peitsche: 'dorn', samen: 'dorn', sporen: 'sporen', zerstoerer: 'kanone', kreuzer: 'kanone', traeger: 'mg', schwarmtraeger: 'mg', kanonenboot: 'kanone', schwimmdrohne: 'kanone', uboot: 'torpedo', tauchdrohne: 'torpedo', abfangjaeger: 'mg', abfangdrohne: 'mg', bomber: 'rakete', bombendrohne: 'rakete', landkreuzer: 'kanone', schreiter: 'strahl', urbaum: 'dorn' };
const SCHWER = new Set(['panzer', 'raketen', 'flak', 'depot', 'roboter', 'geschuetz', 'abwehr', 'berger', 'haubitze', 'belagerer', 'pflanze', 'sporen', 'herz', 'traeger', 'schwarmtraeger', 'zerstoerer', 'kreuzer', 'landungsboot', 'ponton', 'kanonenboot', 'schwimmdrohne', 'uboot', 'tauchdrohne', 'landkreuzer', 'schreiter', 'urbaum']);
const SONDER = new Set(['landkreuzer', 'schreiter', 'urbaum']); // ragen über ihr Feld: höheres Schild, doppelter Ring
export const FARBE = { A: '#5aa0f2', B: '#f0553c', F: '#5fd0a8' }; // F: Verbündete der Seite A
const lager = u => (u.freund ? 'F' : u.seite);
/** Buchstabe am Gebäude und an Marken */
const BAUZEICHEN = Object.fromEntries(Object.entries({ hq: 'HQ', fabrik: 'F', mine: 'M', labor: 'L', damm: 'D', bunker: 'B', zentrum: 'K', fund: '?', ziel: '★', hafen: 'S', ruestungswerk: 'R', kernschmiede: 'KS', mutterbaum: 'U', festung: 'FS' }).map(([a, b]) => [a, txIn('Bauzeichen', b)]));

export function macheAnsicht(canvas, zustand, { leicht, modelle, getaucht = () => false, schlagfelder = () => [], ziehende = z => (z.phase === 1 ? 'A' : 'B'), ton = () => {}, titel = u => u.typ, gelaende = {}, raender = () => ({ oben: 0, unten: 0 }), macheStil = null, spar = false, stufe = 0, aufStufe = () => {} }) {
  const W = zustand.breite, H = zustand.hoehe;
  const schuesseln = []; let besitz = zustand.gebaeude;
  // Auf grossen Karten ebenso nah heranfahren wie auf der kleinsten
  const MASS = (10 * S3 + 1.4) / (W * S3 + 1.4), NAH = .4 * MASS;
  const mx = (W - .5) / 2, mz = (H - 1) / 2;
  const pos = (c, r) => [(c + (r & 1 ? .5 : 0) - mx) * S3, (r - mz) * 1.5];
  const bauten = new Map(zustand.gebaeude.map(g => [g.x + ',' + g.y, g]));
  const cell = (c, r) => { c = cl(c, 0, W - 1); r = cl(r, 0, H - 1); const g = bauten.get(c + ',' + r); return g ? (g.art === 'hafen' ? 'N' : 'H') : zustand.gelaende[r][c]; };
  const LX = W * S3 + 11, LZ = H * 1.5 + 12, LICHT = Math.max(LX, LZ) * .58;
  const RX = W * S3 / 2 + .5, RZ = H * .75 + .3;
  // Die Bodenfläche endet kurz hinter dem Spielrand, dort beginnt der Rahmen
  const BX = 2 * (RX + SAUM), BZ = 2 * (RZ + SAUM);
  const ladeCache = {};
  // Straßen sind ein Band im Boden, daneben liegt gewöhnliches Land, zwischen Häusern Stadtboden
  const asphalt = macheAsphalt(zustand, { bx: BX, bz: BZ, mx, mz, fb, leicht });
  const strasse = (x, z, luft = .1) => asphalt !== null && asphalt.abstand(x, z) < BREITE + luft;
  const stadt = new Set(); if (asphalt) for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (cell(c, r) === 'P' && nachbarn(c, r).filter(n => 'RT'.includes(cell(...n))).length > 1) stadt.add(c + ',' + r);
  let sd = 7; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647;

  // Krater nur dort, wo sie keine Einheit in ein Loch stellen: flach und klein
  const krater = [];
  for (let i = 0; i < W * H / 14; i++) { const c = rn() * W | 0, r = rn() * H | 0; if ('ES'.includes(cell(c, r))) { const [x, z] = pos(c, r); krater.push([x + rn() - .5, z + rn() - .5, .35 + rn() * .3]); } }

  // Hier hat der Sprengkopf gezündet: ein breiter Krater mit aufgeworfenem Rand
  const nullpunkt = zustand.sprengkopf?.gezuendet ? pos(zustand.sprengkopf.x, zustand.sprengkopf.y) : null, MULDE = 2.7;
  const mulde = (h, x, z) => {
    const d = Math.max(0, Math.hypot(x - nullpunkt[0], z - nullpunkt[1]) / MULDE + (fb(x * 1.1, z * 1.1 + 7) - .47) * .3);
    return d >= 1.6 ? h : d < 1 ? .18 + .97 * d ** 2.6 : h + (1.15 - h) * ((1.6 - d) / .6) ** 2;
  };

  // Was die Weltraumwaffen hinterlassen haben: kleine Krater der Stäbe, verbrannter Boden des Lasers. Verseuchtes Land und Trümmer stehen schon im Gelände.
  const narben = zustand.narben ?? [], verbrannt = new Set(narben.filter(f => f.waffe === 'laser' && zustand.gelaende[f.y][f.x] !== 'W').map(f => f.x + ',' + f.y)), brandorte = [...verbrannt].map(k => pos(...k.split(',').map(Number)));
  for (const f of narben) if (f.waffe === 'staebe') { const [x, z] = pos(f.x, f.y); krater.push([x, z, .62]); }

  function at(x, z, klick = false) {
    const X = x + (fb(x * 1.3 + 9, z * 1.3) - .47) * 1.1, Z = z + (fb(x * 1.3, z * 1.3 + 40) - .47) * 1.1, r0 = Math.round(Z / 1.5 + mz);
    let w = 0, h = 0; const q = {};
    for (let r = r0 - 2; r <= r0 + 2; r++) {
      const c0 = Math.round(X / S3 + mx - (r & 1 ? .5 : 0));
      for (let k = c0 - 2; k <= c0 + 2; k++) {
        const [a, b] = pos(k, r), e = Math.exp(-((X - a) ** 2 + (Z - b) ** 2) * 3.2), t = cell(k, r);
        w += e; h += e * HOEHE[t]; q[t] = (q[t] || 0) + e; if (t === 'P' && stadt.has(k + ',' + r)) q.stadt = (q.stadt || 0) + e;
      }
    }
    h /= w; const m = (q.G || 0) / w, n = fb(x * 2.2, z * 2.2); h += (n - .47) * .22 * (1 - .85 * ((q.P || 0) + (q.R || 0)) / w);
    const rg = 1 - Math.abs(fb(x * .95 + 3, z * .95 + 8, 5) * 2 - 1); h += m * m * rg ** 2 * 1.7;
    let cr = 0;
    for (const [a, b, s] of krater) { const d = Math.hypot(x - a, z - b) / s; if (d < 1.7) { h += s * (d < 1 ? -.35 * (1 - d * d) + .1 * d * d : .1 * (1.7 - d) / .7); cr = Math.max(cr, 1 - d / 1.7); } }
    if (nullpunkt) h = mulde(h, x, z);
    // Berge am Rahmen flacher schneiden, sonst verdecken sie ihn; Klicks rechnen wie ohne Rahmen
    if (!klick) { const d = cl((Math.max(Math.abs(x) - RX, Math.abs(z) - RZ) + .2) / SAUM, 0, 1); if (d && h > .8) h += (.8 + (h - .8) * .25 - h) * d; }
    return { h, m, cr, q, n, W: w };
  }

  const R = new T.WebGLRenderer({ canvas, antialias: true });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.ACESFilmicToneMapping;
  // Straßen zeichnet der Stil als Band in den Boden (strasse), darunter kennt er nur das Land daneben: in der Stadt Ruinen, sonst Ebene
  const land = (c, r) => { const t = cell(c, r); return t !== 'P' || !asphalt ? stilland(t) : stadt.has(cl(c, 0, W - 1) + ',' + cl(r, 0, H - 1)) ? 'R' : 'E'; };
  const stil = macheStil?.({ R, W, H, S3, zelle: land, strasse: asphalt, gruen: Boolean(zustand.gruen), leicht, spar, zonen: zustand.meer || nullpunkt || brandorte.length ? { breite: BX, tiefe: BZ, wert: (x, z) => [meerTiefe(at(x, z)), brand(x, z)] } : null }) ?? null; // null: gewohntes Aussehen
  // Einhängepunkte für Stoffe und Formen, die im gewohnten Aussehen aus dem Code kommen. Liefert der Stil nichts, bleibt alles, wie es ist.
  const stoff = (was, normal, wert) => stil?.stoff?.(was, normal, wert) ?? normal;
  const duenner = L => (spar ? L.filter((_, i) => i % 2 === 0) : L); // Sparstufe: halber Bewuchs
  const flaeche = (was, farbe, deckkraft) => stoff(was, flach(farbe, deckkraft), farbe);
  const HY = (x, z) => stil?.hoehe?.(x, z) ?? at(x, z).h; // grob gerasterter Boden liefert seine eigene Höhe
  const sc = new T.Scene(); sc.background = new T.Color(); sc.fog = new T.Fog(0, 34, 70);
  const cam = new T.PerspectiveCamera(30, .56, .3, 140);
  {
    const es = new T.Scene();
    es.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 v;void main(){gl_FragColor=vec4(mix(vec3(.16,.12,.08),mix(vec3(.75,.62,.45),vec3(.4,.45,.5),smoothstep(0.,.7,v.y)),smoothstep(-.1,.1,v.y)),1.);}',
    })));
    sc.environment = new T.PMREMGenerator(R).fromScene(es).texture;
  }
  const umgebung = sc.environment; // der Stil schaltet sie ab, freigegeben wird sie trotzdem
  const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight();
  sun.castShadow = true; sun.shadow.mapSize.setScalar(leicht ? 1024 : 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04;
  Object.assign(sun.shadow.camera, { left: -LICHT, right: LICHT, top: LICHT, bottom: -LICHT, far: 70 }); sc.add(hemi, sun);
  let schattenNeu = 3; const schatten = () => { schattenNeu = Math.max(schattenNeu, 2); };

  // ---- Gelände ----
  const tex = (n, f0, rep) => {
    // Randstreifen überblenden, damit das Bild ohne Spiegelung kachelt
    const b = n / 8, u = (x, y) => (x < b ? f0(x + n, y) * (1 - x / b) + f0(x, y) * x / b : f0(x, y)), f = (x, y) => (y < b ? u(x, y + n) * (1 - y / b) + u(x, y) * y / b : u(x, y));
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = f(i % n, i / n | 0); d.data.set([v, v, v, 255], i * 4); }
    g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return t;
  };
  const dirt = tex(leicht ? 256 : 512, (x, y) => 90 + fb(x / 14, y / 14, 5) * 150 + (hs(x, y) - .5) * 50, 9);
  const dichte = stil?.dichte ?? (leicht ? 6.5 : 10);
  const meerTiefe = a => cl(((a.q.M || 0) / a.W - .5) * 2.6 + .5, 0, 1);
  // Nach der Zündung ist der Boden ringsum verbrannt, in Strahlen nach außen ausgefranst
  const brand = (x, z) => {
    if (brandorte.length) { const d = Math.min(...brandorte.map(([a, b]) => Math.hypot(x - a, z - b))), w = cl(2.1 - d * 1.35 + (fb(x * 1.7 + 11, z * 1.7) - .47) * 1.6, 0, .92); if (w || !nullpunkt) return w; }
    if (!nullpunkt) return 0;
    const a = x - nullpunkt[0], b = z - nullpunkt[1], d = Math.hypot(a, b), t = fb(a / (d + .1) * 5 + 30, b / (d + .1) * 5 + 30) - .47;
    return cl(1.65 - d / 7 + t * 1.6 + (fb(x * .8 + 3, z * .8) - .47) * .6, 0, 1);
  };
  const G = new T.PlaneGeometry(BX, BZ, BX * dichte | 0, BZ * dichte | 0); G.rotateX(-HP);
  const P = G.attributes.position, C = new Float32Array(P.count * 3), SW = new Float32Array(P.count * 4), AB = new Float32Array(P.count * 2); stil?.ruettle?.(G);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), a = at(x, z); P.setY(i, a.h);
    const dry = cl((fb(x * .7 + 20, z * .7) - .44) * 5, 0, 1), asche = brand(x, z), burn = Math.max(cl(a.cr * 1.5, 0, .85), asche, cl((a.q.K || 0) / a.W * 1.3, 0, .9)), wet = cl((.24 - a.h) * 4, 0, 1);
    // Ausserhalb der Karte wird es dunkel
    const rand = 1 - .72 * cl(Math.max(Math.abs(x) - RX, Math.abs(z) - RZ) / 1.2, 0, 1);
    const k = (.62 + fb(x * 2 + 5, z * 2, 4) * .85) * (1 - burn * .8) * (1 - wet * .5) * rand;
    const q = v => (a.q[v] || 0) / a.W, sh = v => cl((v - .5 + (a.n - .47) * .9) * 3 + .5, 0, 1);
    SW.set([cl((q('E') + q('P') - q('stadt') + q('W') * 1.2) * (1 - dry * .85) * (1 - burn), 0, 1), sh(a.m), sh(q('S') + q('A') + q('N')), nullpunkt ? 0 : sh(q('V'))], i * 4);
    // Stadt: Schutt heller
    const sb = sh(q('R') + q('T') + q('stadt')), st = 1 + sb * .12;
    // Grossflächig mal rötlicher, mal fahler, mal dunkler
    const rot = 1 + (fb(x * .13 + 70, z * .13) - .47) * .35, hell = 1 + (fb(x * .19, z * .19 + 90) - .47) * .9;
    C.set([k * st * hell * rot, k * .98 * st * (1 + asche * .12) * hell, k * .94 * st * (1 + sb * .14 + asche * .4) * hell / rot], i * 3);
    // Zweite Abtastung in Flecken, Stadtboden
    AB.set([cl((fb(x * .55 + 33, z * .55 + 12) - .47) * 5 + .5, 0, 1), sh((q('R') + q('T') + q('stadt')) * .75)], i * 2);
  }
  G.setAttribute('color', new T.BufferAttribute(C, 3)); G.setAttribute('sw', new T.BufferAttribute(SW, 4)); G.setAttribute('ab', new T.BufferAttribute(AB, 2)); G.computeVertexNormals(); stil?.merke?.(G);
  const ground = new T.Mesh(G, new T.MeshStandardMaterial({ vertexColors: true, map: dirt, bumpMap: dirt, bumpScale: 1.6, roughness: 1 }));
  // Die Bodenbilder passen an den Rändern nicht ganz zusammen: einen Streifen überblenden, erst quer, dann hoch
  const nahtlos = (q, quer = true) => {
    const b = 96, w = q.width - (quer ? b : 0), h = q.height - (quer ? 0 : b), leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
    const [c, g] = leinwand(w, h), [s, k] = leinwand(quer ? b : w, quer ? h : b), v = k.createLinearGradient(0, 0, quer ? b : 0, quer ? 0 : b); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000');
    k.drawImage(q, quer ? -w : 0, quer ? 0 : -h); k.globalCompositeOperation = 'destination-out'; k.fillStyle = v; k.fillRect(0, 0, w, h); g.drawImage(q, 0, 0); g.drawImage(s, 0, 0); return quer ? nahtlos(c, false) : c;
  };
  const TL = new T.TextureLoader(), U5 = {};
  for (const f of ['erde', 'gras', 'fels', 'sand', 'seuche']) {
    const t = TL.load(`${modelle}boden/${f}.jpg`, t => { t.image = nahtlos(t.image); t.needsUpdate = true; }); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = leicht ? 4 : 8; U5['t_' + f] = { value: t };
  }
  const gruen = Boolean(zustand.gruen); // üppiges Land statt Steppe, Sand und Fels bleiben kahl
  ground.material.customProgramCacheKey = () => 'boden' + gruen + (asphalt ? 'strasse' : '');
  ground.material.onBeforeCompile = s => {
    Object.assign(s.uniforms, U5, asphalt?.uniforms);
    s.vertexShader = 'attribute vec4 sw;attribute vec2 ab;varying vec4 vS;varying vec2 vA;varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=sw;vA=ab;vP=position;');
    s.fragmentShader = (asphalt ? 'uniform sampler2D t_strasse;' : '') + 'uniform sampler2D t_erde,t_gras,t_fels,t_sand,t_seuche;varying vec4 vS;varying vec2 vA;varying vec3 vP;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec2 q=vP.xz*.23,q2=mat2(.8,.6,-.6,.8)*q*.63+.37;vec3 nn=abs(normalize(cross(dFdx(vP),dFdy(vP))));nn=pow(nn,vec3(3.));nn/=nn.x+nn.y+nn.z;vec3 e=mix(texture2D(t_erde,q).rgb,texture2D(t_erde,q2).rgb,vA.x);vec3 g=texture2D(t_gras,q*1.25).rgb;e=mix(e,g*1.35,smoothstep(.25,.75,vS.x+dot(g,vec3(.6))-.18));e=mix(e,${leicht ? 'texture2D(t_sand,q2*1.2).rgb' : 'mix(texture2D(t_sand,q2*1.2).rgb,texture2D(t_sand,q*.55).rgb,vA.x)'}*.8,vS.z);e=mix(e,texture2D(t_seuche,q*1.1).rgb*1.9,vS.w);${gruen ? 'e=mix(e,vec3(.32,.52,.18)*(.1+dot(e,vec3(.75))),.8*(1.-vS.z));' : ''}e=mix(e,vec3(dot(e,vec3(.37)))*vec3(1.12,1.,.86),vA.y*.75);vec2 pl=abs(fract(q2*4.6)-.5);e*=1.-.3*vA.y*vA.x*smoothstep(.465,.495,max(pl.x,pl.y));vec3 f=texture2D(t_fels,vP.zy*.3).rgb*nn.x+texture2D(t_fels,vP.xz*.3).rgb*nn.y+texture2D(t_fels,vP.xy*.3).rgb*nn.z;e=mix(e,f*1.25,vS.y);${asphalt?.shader ?? ''}diffuseColor.rgb*=e*1.55;`);
  };
  if (stil) { ground.material = stil.boden(); ground.geometry = stil.facetten?.(G) ?? G; }
  ground.receiveShadow = ground.castShadow = true; sc.add(ground);
  const wb = tex(256, (x, y) => fb(x / 20, y / 11, 4) * 255, 7);
  wb.repeat.set(7 * BX / LX, 7 * BZ / LZ);
  // Auf Karten mit Meer zeigt die Farbe, wo es tief ist: Dort zählt für Flieger der Treibstoff
  const meerG = new T.PlaneGeometry(BX, BZ, zustand.meer ? BX * 3 | 0 : 1, zustand.meer ? BZ * 3 | 0 : 1);
  if (zustand.meer) {
    const q = meerG.attributes.position, F = new Float32Array(q.count * 3), seicht = new T.Color(0x35756f), tief = new T.Color(0x0f3450), f = new T.Color();
    for (let i = 0; i < q.count; i++) { const a = at(q.getX(i), -q.getY(i)); f.copy(seicht).lerp(tief, meerTiefe(a)).toArray(F, i * 3); }
    meerG.setAttribute('color', new T.BufferAttribute(F, 3));
  }
  const water = new T.Mesh(meerG, new T.MeshStandardMaterial({ color: zustand.meer ? 0xffffff : 0x24382f, vertexColors: Boolean(zustand.meer), roughness: .2, metalness: .35, transparent: true, opacity: .86, bumpMap: wb, bumpScale: 1.6 }));
  water.rotation.x = -HP; water.position.y = .13; sc.add(water); if (stil) { water.material = stil.wasser(); water.receiveShadow = true; }
  const vorTisch = sc.children.length;
  const tischLicht = lagetisch({ sc, W, H, S3, fb, leicht, boden: G, hx: BX / 2, hz: BZ / 2, rau: dirt }); stil?.tisch(sc.children.slice(vorTisch));

  // ---- Raster und Markierungen folgen dem Gelände ----
  const ringG = (c, r, s, wd, voll = false) => {
    const [x, z] = pos(c, r), v = [], ix = [], N = 24, stufen = voll ? [s, s * .66, s * .33, .01] : [s, s - wd], n = stufen.length;
    for (let i = 0; i <= N; i++) {
      const e = i / N * 6, k = Math.floor(e) % 6, f = e - Math.floor(e), A = q => [Math.sin(q * Math.PI / 3), Math.cos(q * Math.PI / 3)], [a, b] = A(k), [p, q] = A(k + 1), X = a + (p - a) * f, Z = b + (q - b) * f;
      for (const u of stufen) v.push(x + X * u, Math.max(HY(x + X * u, z + Z * u), .14) + .06, z + Z * u);
      if (i < N) for (let j = 0; j < n - 1; j++) { const o = i * n + j; ix.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); }
    }
    return [v, ix];
  };
  const buendel = L => {
    const v = [], ix = []; for (const [a, b] of L) { const o = v.length / 3; for (const n of a) v.push(n); for (const n of b) ix.push(n + o); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g;
  };
  const flach = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false, toneMapped: false, fog: false });
  { const L = []; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) L.push(ringG(c, r, 1, .035)); sc.add(new T.Mesh(buendel(L), flach(...(stil?.raster ?? [0x120d08, .38])))); }
  const marken = new T.Group(); sc.add(marken);
  // Große Ruinen werden durchscheinend, wenn sie eine Einheit, ein Gebäude oder ein markiertes Feld verdecken
  const ruinen = macheStadt(zustand, { mx, mz, boden: HY, textur: U5.t_fels.value, leicht: leicht || Boolean(stil && spar), bau: stil?.ruine }); let gewaehlt = [], stellungen = [], sichtNeu = true, sichtVon = ''; if (ruinen) sc.add(ruinen.netz);
  const wichtig = () => { const L = new Map(); for (const f of [...gewaehlt, ...besitz, ...stellungen]) L.set(f.x + ',' + f.y, pos(f.x, f.y)); return [...L.values(), ...[...einheiten.values()].map(e => [e.g.position.x, e.g.position.z])]; };
  const leere = g => { for (const m of [...g.children]) { m.geometry?.dispose(); if (m.isSprite) m.material.map?.dispose(); m.material.dispose(); g.remove(m); } };
  /** gruppen: [{ felder:[{x,y}], farbe, voll }], linien: [{ von:[x,y], nach:[x,y], farbe }] */
  function markiere(gruppen = [], linien = []) {
    leere(marken); gewaehlt = gruppen.flatMap(g => g.felder); sichtNeu = true;
    for (const { felder, farbe, staerke = .3, rand = .95 } of gruppen) {
      if (!felder.length) continue;
      const a = new T.Mesh(buendel(felder.map(f => ringG(f.x, f.y, .92, 0, true))), flaeche('feld', farbe, staerke));
      const b = new T.Mesh(buendel(felder.map(f => ringG(f.x, f.y, .94, .07))), flaeche('feldrand', farbe, rand));
      a.renderOrder = 1; b.renderOrder = 2; marken.add(a, b);
    }
    for (const { punkte, farbe, hoch = .35 } of linien) {
      const p = []; for (let i = 0; i < punkte.length - 1; i++) { const [a, b] = pos(...punkte[i]), [c, d] = pos(...punkte[i + 1]); for (let t = 0; t < 1; t += .125) { const x = a + (c - a) * t, z = b + (d - b) * t; p.push(new T.Vector3(x, Math.max(HY(x, z), .14) + hoch, z)); } }
      const [x, z] = pos(...punkte.at(-1)); p.push(new T.Vector3(x, Math.max(HY(x, z), .14) + hoch, z));
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), p.length * 2, .08, 5), new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .95, depthTest: false, toneMapped: false, fog: false })); stil?.betont(m.material);
      const k = new T.Mesh(new T.ConeGeometry(.17, .4, 8), m.material.clone()), n = p.length; k.position.copy(p[n - 1]); k.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p[n - 1].clone().sub(p[n - 3] ?? p[0]).normalize());
      stil?.betont(k.material); m.renderOrder = k.renderOrder = 5; marken.add(m, k);
    }
  }

  // ---- Bewuchs und Umgebung ----
  const D = new T.Object3D(), glutM = [];
  // Fernfassung: Aus der Höhe gesehen reichen auf dem Handy Modelle mit einem Fünftel der Dreiecke
  let fern = false; const wechsel = []; // [Netz, nahe Form, ferne Form]
  const tausche = w => { w[0].geometry = fern ? w[2] : w[1]; };
  const fernLader = n => { return leicht && !stil?.eigene(n) ? (ladeCache[n + '_fern'] ??= new GLTFLoader().loadAsync(`${modelle}${n}_fern.glb`).catch(() => null)) : Promise.resolve(null); };
  // Bewuchs liegt in Kacheln, damit nur gezeichnet wird, was im Bild ist. Eintrag: x, y, z, Drehung, Breite, Höhe, Kippung x, Kippung z, Farbe, Tiefe
  const KACHEL = 13;
  const inst = (g, m, L, sh = true) => {
    L = L.filter(q => Math.abs(q[0]) < BX / 2 - .15 && Math.abs(q[2]) < BZ / 2 - .15); // nichts wächst auf dem Rahmen
    const K = new Map(); for (const q of L) { const k = Math.floor(q[0] / KACHEL) + ',' + Math.floor(q[2] / KACHEL); if (!K.has(k)) K.set(k, []); K.get(k).push(q); }
    return [...K.values()].map(l => kachel(g, m, l, sh));
  };
  const kachel = (g, m, L, sh) => {
    if (stil?.raste) [g, L] = stil.raste(g, L);
    const I = new T.InstancedMesh(g, m, L.length);
    L.forEach((q, i) => { D.position.set(q[0], q[1], q[2]); D.rotation.set(q[6] || 0, q[3], q[7] || 0); D.scale.set(q[4], q[5], q[9] ?? q[4]); D.updateMatrix(); I.setMatrixAt(i, D.matrix); if (q[8]) I.setColorAt(i, q[8]); });
    I.castShadow = sh; I.receiveShadow = true; I.computeBoundingSphere(); sc.add(I); schatten(); return I;
  };
  const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .95, ...o });
  {
    const bl = new T.BufferGeometry(), bv = [];
    for (let i = 0; i < 5; i++) { const a = i * 1.3, x = Math.cos(a) * .03, z = Math.sin(a) * .03, l = .7 + hs(i, 3) * .5; bv.push(x - .012, 0, z, x + .012, 0, z + .008, x * 3.2, l, z * 3.2); }
    bl.setAttribute('position', new T.Float32BufferAttribute(bv, 3)); bl.computeVertexNormals();
    const gr = [], st = [], wuchs = {};
    const pflanze = (n, X, Z, k, hoch = 1, l = 0, hu = 1) => (wuchs[n] ??= []).push([X, HY(X, Z), Z, rn() * 6.3, k, k * hoch, (rn() - .5) * l, (rn() - .5) * l, new T.Color(...(gruen && /laub|busch/.test(n) ? [hu * .85, hu * 1.25, hu * .75] : [hu, hu, hu * .95]))]);
    // Gebiete: langsames Rauschen, auf 0 bis 1 gestreckt
    const gebiet = (x, z, o = 0) => cl((fb(x * .15 + 30 + o, z * .15 + 60, 2) - .2) / .35, 0, 1);
    for (let i = 0; i < (leicht ? 6000 : 22000); i++) {
      const x = (rn() - .5) * (LX - 6), z = (rn() - .5) * (LZ - 7), a = at(x, z); if (a.h < .24 || a.cr > .35 || a.m > .5) continue;
      if ((a.q.S || 0) / a.W > .4 && rn() > .06) continue; if (strasse(x, z, .04) && rn() > .03) continue; if (((a.q.stadt || 0) + (a.q.R || 0) + (a.q.T || 0)) / a.W > .45 && rn() > .05) continue; if (fb(x * 1.1 + 50, z * 1.1) < (gruen ? .2 : .4) && rn() > .2) continue;
      const o = gebiet(x, z, 40), col = new T.Color().setHSL(.09 + o * .06 + rn() * .05, .22 + rn() * .2, .15 + (1 - o) * .06 + rn() * .15); if (gruen) col.setHSL(.2 + o * .07 + rn() * .07, .45 + rn() * .25, .13 + rn() * .16); if ((a.q.V || 0) / a.W > .5) col.setHSL(.84 + rn() * .08, .3, .2 + rn() * .12);
      gr.push([x, a.h - .02, z, rn() * 6.3, (.8 + rn() * .9) * (gruen ? 1.25 : 1), (.06 + rn() * .12) * (.75 + o * .6), 0, 0, col]);
    }
    for (let i = 0; i < (leicht ? 400 : 1200); i++) { const x = (rn() - .5) * (LX - 6), z = (rn() - .5) * (LZ - 7), a = at(x, z), k = (.02 + rn() ** 4 * .11) * (a.m > .4 ? 1.8 : 1); if (k > .035 && strasse(x, z)) continue; st.push([x, a.h, z, rn() * 6, k, k * .8, rn(), rn(), new T.Color().setHSL(.09, .12, .5 + rn() * .35)]); }
    // Mitte jedes Feldes bleibt frei, damit Einheiten sichtbar sind
    const amRand = (x, z) => { const a = rn() * 6.283, d = .56 + rn() * .3; return [x + Math.cos(a) * d, z + Math.sin(a) * d]; };
    // Welche Bäume wo stehen: grünes Land Laub und etwas Kiefer, Steppe Kiefer in zwei Arten und dürre Haine
    const baumart = (X, Z) => { const s = gebiet(X, Z) + (rn() - .5) * .2; return gruen ? (s < .38 ? 'laubbaum' : s < .72 ? 'laubbaum2' : rn() < .7 ? 'kiefer' : 'kiefer2') : s < .4 ? 'kiefer' : s < .68 ? 'kiefer2' : rn() < .35 ? 'totbaum' : 'laubbaum2'; };
    const strauch = gruen ? 'busch' : 'trockenbusch';
    for (let r = -2; r < H + 2; r++) for (let c = -2; c < W + 2; c++) {
      const t = cell(c, r), [x, z] = pos(c, r), innen = c >= 0 && r >= 0 && c < W && r < H; if (!innen && rn() > .5) continue;
      const rand = (n, k, hoch, l, hu) => { const [X, Z] = amRand(x, z); if (HY(X, Z) >= .25 && !strasse(X, Z, .16)) pflanze(n, X, Z, k, hoch, l, hu); };
      if (t === 'W') {
        // Hohe Bäume hinten in der Mitte (dort verdecken sie nur die Lücke zwischen den Feldern dahinter), mittlere seitlich, kleine vorn.
        // Laubbäume haben breite Kronen und mehr Dreiecke, davon stehen weniger auf einem Feld.
        for (let platz = leicht ? 4 : 6; platz > 0;) {
          const w = rn(), [mitte, streu, gr] = w < .45 ? [-HP, .65, 1.2] : w < .8 ? [rn() < .5 ? 0 : Math.PI, .5, .9] : [HP, .9, .55], a = mitte + (rn() * 2 - 1) * streu, d = .74 + rn() * .2, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, art = baumart(X, Z);
          platz -= art[0] === 'l' ? 1.7 : 1; if (HY(X, Z) >= .25) pflanze(art, X, Z, .2 * (.62 + rn() * .45) * gr * (art === 'laubbaum' ? .85 : 1), .85 + rn() * .35, .12, .8 + rn() * .35);
        }
        rand(strauch, .13 + rn() * .1, .8 + rn() * .4, .1, .8 + rn() * .35); if (rn() < .22) rand('stamm', .16 + rn() * .05, 1, 0, .8 + rn() * .3);
      }
      if (t === 'G') {
        const nadel = gebiet(x, z, 80) > .5; for (let i = 0; i < 2; i++) rand(rn() < .25 ? 'felsplatte' : (rn() < .8) === nadel ? 'felsnadel' : 'fels', .08 + rn() ** 1.5 * .15, .85 + rn() * .4, 0, .8 + rn() * .35);
        if (rn() < .3) rand(gruen ? 'kiefer' : strauch, .09 + rn() * .05, 1, .15);
      }
      if (t === 'V' && nullpunkt) { if (rn() < .4) rand(rn() < .5 ? 'totbaum' : 'stamm', .07 + rn() * .05, .7, .35, .3); if (rn() < .5) rand('fels', .05 + rn() * .06, .8, .3, .4); } // Verbrannt: Stümpfe und Brocken, kein Bewuchs
      else if (t === 'V') { for (let i = 0; i < 3; i++) rand('pilze', .07 + rn() ** 2 * .15, .8 + rn() * .5); if (rn() < .2) rand(rn() < .6 ? 'totbaum' : 'stamm', .1 + rn() * .04, 1, .2, .6); }
      if (innen && verbrannt.has(c + ',' + r)) { for (let i = 0; i < 2; i++) rand(i ? 'stamm' : 'totbaum', .07 + rn() * .05, .7, .35, .3); continue; } // Verbrannt: nur Stümpfe
      // Freies Land: Büsche in Gruppen, dazwischen einzelne Steine
      if (t === 'E' || t === 'S' || (t === 'P' && !stadt.has(c + ',' + r))) {
        const dicht = gebiet(x, z, 120); if (rn() < (t === 'S' ? .12 : .1 + dicht * .35)) for (let i = 0; i <= (rn() < dicht * .6 ? 1 : 0); i++) rand(t === 'S' ? 'trockenbusch' : strauch, .08 + rn() * .1, .8 + rn() * .4, .1, .8 + rn() * .35);
        if (rn() < (t === 'S' ? .16 : .1)) rand(rn() < .6 ? 'felsplatte' : 'fels', .05 + rn() ** 2 * .07, .8, .3, .85 + rn() * .3); if (!innen && rn() < .12) rand(gruen ? 'laubbaum' : 'totbaum', .13, 1, .1);
      }
    }
    // Häuser ohne Dach: hinten und an den Seiten Reste, vorn offen, damit man sieht, wer darin steht.
    // Was höher als ein Stockwerk ist, steht hinten in der Mitte: Dort verdeckt es nur die Lücke zwischen den beiden Feldern dahinter.
    const mauern = [], bruch = [], fenster = [], platten = [], bauart = new Map();
    const hsl = (h, s, l) => () => new T.Color().setHSL(h + (rn() - .5) * .015, s * (.85 + rn() * .3), l * (.88 + rn() * .24));
    const ZIEGEL = [[.025, .4, .23], [.03, .4, .29], [.018, .38, .19]], PUTZ = [[.1, .26, .42], [.09, .08, .47], [.06, .18, .4], [.2, .08, .35], [.57, .1, .34]], BETON = [[.1, .05, .36], [.58, .04, .31], [.08, .1, .28]], HOLZ = [.075, .35, .17];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const t = cell(c, r); if (!'RTP'.includes(t)) continue; const [x, z] = pos(c, r), y = HY(x, z) - .06, sp = rn() < .5 ? -1 : 1, dw = (rn() - .5) * .16;
      /** Bauteil im Haus: a quer, b tief, d Drehung, h Höhe, u Unterkante, Breite, Tiefe, Kippung. Gespiegelte Häuser drehen es um 180 Grad. */
      const teil = (L, a, b, d, h, f, { u = 0, br = 1, ti = 1, kz = 0, kx = 0 } = {}) => { const s = Math.sin(dw), k = Math.cos(dw); L.push([x + a * sp * k + b * s, y + u, z - a * sp * s + b * k, (sp < 0 ? Math.PI - d : d) + dw, br, h, kx, kz, f(), ti]); };
      const wand = (a, b, d, h, f, u = 0, offen = .65) => teil(h > .4 && rn() < offen ? fenster : rn() < .55 ? bruch : mauern, a, b, d, h, f, { u });
      const wahl = L => hsl(...L[rn() * L.length | 0]), schutt = (n, f, k = 1) => { for (let i = 0; i < n; i++) { const [X, Z] = amRand(x, z), g = (.08 + rn() ** 2 * .2) * k; if (strasse(X, Z, g * .5)) continue; platten.push([X, HY(X, Z), Z, rn() * 6, g, g * (.5 + rn()), (rn() - .5) * .9, (rn() - .5) * .9, f()]); } };
      const stufe = () => .8 + rn() * .4;
      if (t === 'R' && ruinen?.frei.has(c + ',' + r)) schutt(4, wahl(rn() < .5 ? BETON : ZIEGEL)); // hier steht eines der großen Gebäude
      else if (t === 'R') {
        // Nie derselbe Haustyp wie links und in der Reihe dahinter
        const v = [[c - 1, r], [c - 1 + (r & 1), r - 1], [c + (r & 1), r - 1]].map(q => bauart.get(q + '')), frei = ({ industrie: [2, 3, 3, 5, 6], zentrum: [0, 1, 1, 2, 4, 5] }[ruinen?.viertel.get(c + ',' + r)] ?? [0, 0, 1, 2, 3, 4, 4, 5, 6]).filter(q => !v.includes(q)), art = frei[rn() * frei.length | 0]; bauart.set([c, r] + '', art);
        if (art === 0) { // Wohnhaus: Putz, eine lange und eine kurze Seite
          const f = wahl(PUTZ), h = .6 + rn() * .22; for (let i = 0; i < 4; i++) wand(-.51 + i * .34, -.56, 0, h * stufe(), f); for (let i = 0; i < 3; i++) wand(.68, -.39 + i * .34, HP, h * (1 - i * .27) * stufe(), f); wand(-.68, -.39, HP, h * .7 * stufe(), f); if (rn() < .5) teil(mauern, -.3, .55, 0, .14, f); schutt(3, f);
        } else if (art === 1) { // Eckhaus: hinten steht die Ecke noch zwei Stockwerke hoch
          const f = wahl(rn() < .5 ? PUTZ : ZIEGEL), g = wahl(BETON); for (const a of [-.17, .17]) teil(fenster, a, -.56, 0, .7, f); teil(fenster, .17, -.56, 0, .62, f, { u: .7 }); teil(bruch, -.17, -.56, Math.PI, .5, f, { u: .7 }); for (const u of [0, .7]) teil(u ? bruch : mauern, .31, -.72, HP, u ? .55 : .7, f, { u });
          teil(mauern, .02, -.72, 0, .05, g, { u: .68, br: 1.7, ti: 3.6 }); teil(bruch, -.51, -.56, Math.PI, .5 * stufe(), f); teil(bruch, .51, -.56, 0, .55 * stufe(), f); wand(.68, -.39, HP, .5 * stufe(), f); wand(.68, -.05, HP, .25, f); schutt(5, f);
        } else if (art === 2) { // Betonskelett: Stützen, Riegel, halbe Decke
          const f = wahl(BETON), st = (a, b, h) => teil(mauern, a, b, 0, h, f, { br: .28, ti: 1.25 }), rg = (a, b, d, l, kz = 0) => teil(mauern, a, b, d, .09, f, { u: .66, br: l / .36, ti: 1.1, kz });
          st(-.64, -.56, .72); st(0, -.56, 1.12); st(.64, -.56, .86); st(-.64, .02, .7); st(.64, .02, .3 + rn() * .2); rg(-.32, -.56, 0, .64); rg(.32, -.56, 0, .64); rg(-.64, -.27, HP, .56); if (rn() < .6) rg(0, -.74, HP, .34);
          teil(mauern, -.22, -.72, 0, .055, f, { u: .74, br: 2, ti: 4 }); teil(platten, .4, -.42, 0, .5, f, { br: .4, ti: .4, kx: .5, u: .1 }); teil(mauern, -.3, -.57, 0, .22, f, { br: 1.6 }); schutt(4, f);
        } else if (art === 3) { // Halle: Rippen und Giebelrahmen, niedrige Brüstung
          const f = wahl(rn() < .5 ? BETON : [[.075, .36, .17]]), g = wahl(rn() < .5 ? ZIEGEL : PUTZ), dn = { br: .2, ti: .9 };
          for (const s of [-1, 1]) { for (const [i, b] of [-.56, -.18, .2].entries()) { if (i === 2 && s < 0) continue; teil(mauern, s * .7, b, 0, .56, f, dn); teil(mauern, s * .7, b, 0, i ? .2 + rn() * .12 : .8, f, { ...dn, u: .54, kz: s * (i ? .75 : 1.06) }); } teil(mauern, s * .7, -.37, HP, .2 + rn() * .12, g); }
          teil(mauern, -.35, -.57, 0, .3, g, { br: 1.8 }); teil(bruch, .3, -.57, 0, .32, g, { br: 1.6 }); teil(mauern, 0, -.56, 0, .06, f, { u: .53, br: 3.7, ti: .5 }); schutt(3, g);
        } else if (art === 4) { // Giebelhaus aus Ziegeln
          const f = wahl(ZIEGEL); for (const s of [-1, 1]) { const d = s > 0 ? 0 : Math.PI, h = s > 0 || rn() < .5; teil(fenster, s * .17, -.56, 0, .52, f); teil(mauern, s * .51, -.56, 0, .52, f); if (h || rn() < .6) teil(bruch, s * .17, -.56, d, .5, f, { u: .52 }); if (h) teil(bruch, s * .51, -.56, d, .25, f, { u: .52 }); wand(s * .68, -.39, HP, .52 * stufe(), f, 0, .8); teil(bruch, s * .68, -.05, s > 0 ? -HP : HP, .4 * stufe(), f); } schutt(3, f);
        } else if (art === 5) { // Fast ganz eingestürzt: Stümpfe, gekippte Decken, ein Mauerzahn
          const f = wahl(rn() < .5 ? ZIEGEL : PUTZ), g = wahl(BETON); for (let i = 0; i < 4; i++) teil(bruch, -.51 + i * .34, -.56, rn() < .5 ? 0 : Math.PI, .1 + rn() * .22, f); teil(bruch, .6, -.56, 0, .62, f); for (let i = 0; i < 3; i++) teil(bruch, i ? .68 : -.68, -.39 + (i === 2 ? .4 : 0), HP, .1 + rn() * .2, f);
          for (const [a, kx] of [[-.35, .55], [.12, .4]]) teil(platten, a, -.52, rn() * .5, .45, g, { u: .1, br: .42, ti: .5, kx }); schutt(7, f, 1.15);
        } else { // Nur der Kamin steht noch
          const f = wahl(ZIEGEL), g = wahl(PUTZ); teil(mauern, .2, -.62, 0, 1.12, f, { br: .42, ti: 1.7 }); teil(mauern, .2, -.62, 0, .07, f, { u: 1.08, br: .56, ti: 2.3 }); teil(mauern, .2, -.56, 0, .34, f, { br: .95, ti: 2.6 }); teil(bruch, -.17, -.56, Math.PI, .42 * stufe(), g); teil(bruch, -.51, -.56, 0, .3 * stufe(), g); teil(bruch, .53, -.56, 0, .36 * stufe(), g);
          for (const s of [-1, 1]) teil(bruch, s * .68, -.39, HP, .25 + rn() * .2, g); teil(mauern, .68, -.05, HP, .13, g); schutt(4, rn() < .5 ? f : g);
        }
      } else if (t === 'T') {
        // Trümmer: nichts steht höher als ein Knie
        const art = rn() * 4 | 0, f = wahl(rn() < .5 ? ZIEGEL : PUTZ), g = wahl(BETON), holz = hsl(...HOLZ);
        if (art === 0) schutt(9, g, 1.15); else if (art === 1) { schutt(5, f); for (let i = 0; i < 4; i++) { const w = i * 1.57 + rn() * .5; teil(mauern, Math.cos(w) * .68, Math.sin(w) * .68, HP - w + (rn() - .5) * .7, .06, holz, { u: .08 + rn() * .05, br: 1.3 + rn(), ti: .8, kz: (rn() - .5) * .2 }); } } else if (art === 2) { for (let i = 0; i < 4; i++) if (rn() < .8) teil(bruch, -.51 + i * .34, -.58, rn() < .5 ? 0 : Math.PI, .1 + rn() * .16, f); teil(bruch, .68, -.35, HP, .2, f); teil(mauern, .68, 0, HP, .1, f); schutt(5, f); } else { schutt(4, g); schutt(9, wahl(ZIEGEL), .6); }
      } else {
        // Straße: am Rand der Fahrbahn Reste vom Bordstein und selten eine schiefe Laterne, in der Stadt etwas Schutt
        const f = wahl(BETON), haus = stadt.has(c + ',' + r); if (haus) schutt(2 + rn() * 3, wahl(rn() < .5 ? BETON : ZIEGEL), .7);
        const kante = (a, d) => { const X = x + a, Z = z + d, e = .05, A = asphalt.abstand; return Math.abs(A(X, Z) - BREITE - .07) < .03 ? [X, Z, Math.atan2(A(X + e, Z) - A(X - e, Z), A(X, Z + e) - A(X, Z - e))] : null; };
        if (rn() < (haus ? .7 : .25)) for (let i = 0; i < 40; i++) { const q = kante((rn() - .5) * 1.5, (rn() - .5) * 1.5); if (q) mauern.push([q[0], HY(q[0], q[1]) - .06, q[1], q[2], .5 + rn() * .5, .1, 0, 0, f(), .9]); }
        if (rn() < .22) for (let i = 0; i < 60; i++) {
          const q = kante((rn() - .5) * 1.4, -.35 - rn() * .5); if (!q) continue; const m = hsl(.55, .08, .13), kz = (rn() - .5) * .3, h = .95, y = HY(q[0], q[1]) - .06;
          mauern.push([q[0], y, q[1], 0, .09, h, 0, kz, m(), .4]); if (rn() < .7) mauern.push([q[0] - Math.sin(kz) * h - Math.sin(q[2]) * .1, y + Math.cos(kz) * h - .03, q[1] - Math.cos(q[2]) * .1, q[2] + HP, .7, .03, 0, 0, m(), .5]); break; // der Arm zeigt zur Fahrbahn
        }
      }
    }
    const quader = (b, h, t, X = 0, Y = 0) => new T.BoxGeometry(b, h, t).translate(X, Y + h / 2, 0).toNonIndexed();
    const eins = L => { const g = new T.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, new T.Float32BufferAttribute(L.flatMap(q => [...q.attributes[n].array]), L[0].attributes[n].itemSize)); return g; };
    // Rötliche Mauern bekommen Ziegelfugen, alle werden zum Boden hin dunkler
    let putz = std(0xffffff, { map: U5.t_fels.value }); putz.customProgramCacheKey = () => 'mauer';
    putz.onBeforeCompile = s => {
      s.vertexShader = 'varying vec2 vM,vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));vN=vM*1.3+instanceMatrix[3].xz*.7+vec2(0.,position.z*length(instanceMatrix[2].xyz));');
      s.fragmentShader = 'varying vec2 vM,vN;\n' + s.fragmentShader.replace('#include <map_fragment>', 'float mt=dot(texture2D(map,vN).rgb,vec3(.33));diffuseColor.rgb*=(.45+mt*2.6)*mix(.55,1.,smoothstep(0.,.35,vM.y))*mix(1.,.45,smoothstep(.12,.3,mt)*smoothstep(.2,.7,vM.y));if(vColor.r>vColor.g*1.58){vec2 zi=vM/vec2(.13,.062);zi.x+=.5*mod(floor(zi.y),2.);vec2 fu=abs(fract(zi)-.5);diffuseColor.rgb*=mix(1.15,.45,max(smoothstep(.36,.46,fu.y),smoothstep(.42,.48,fu.x)));}');
    };
    if (stil) putz = stil.mauer();
    if (mauern.length) inst(eins([quader(.36, 1, .08)]), putz, mauern);
    if (bruch.length) { const g = quader(.36, 1, .08), v = g.attributes.position; for (let i = 0; i < v.count; i++) if (v.getX(i) > 0 && v.getY(i) > .5) v.setY(i, .5); g.computeVertexNormals(); inst(eins([g]), putz, bruch); }
    if (fenster.length) inst(eins([quader(.36, .34, .08), quader(.1, .4, .08, -.13, .34), quader(.1, .4, .08, .13, .34), quader(.36, .26, .08, 0, .74)]), putz, fenster);
    if (platten.length) inst(eins([quader(1.3, .16, .9)]), putz, platten, !leicht);
    inst(bl, stil?.grasStoff() ?? std(0xffffff, { side: T.DoubleSide }), stil ? duenner(stil.gras(gr)) : gr, false);
    inst(new T.IcosahedronGeometry(1, 1), stil?.steinStoff() ?? std(0xffffff, { flatShading: true, map: U5.t_fels.value }), stil ? duenner(stil.steine(st)) : st, !leicht);
    const um = (n, L) => L.length && lader(n, true).then(q => { q.scene.updateMatrixWorld(true); q.scene.traverse(m => { if (!m.isMesh || m.name === 'schuessel') return; if (m.name === 'glut') glutM.push(m.material); const g = m.geometry.clone().applyMatrix4(m.matrixWorld), I = inst(g, m.material, L, m.name !== 'glut');
      fernLader(n).then(f => { const o = f?.scene.getObjectByName(m.name); if (!o?.isMesh) return; f.scene.updateMatrixWorld(true); const fg = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of I) { const w = [k, g, fg]; wechsel.push(w); tausche(w); } }); }); licht(); });
    for (const [n, L] of Object.entries(wuchs)) um(n, L);
    const hq = zustand.gebaeude.filter(g => g.art === 'hq').map(g => { const [x, z] = pos(g.x, g.y), v = g.seite === 'A' ? 1 : -1; return [x, HY(x, z + v * .55) - .05, z + v * .55, v * HP, .15, .15]; });
    um('bunker', hq);
    um('ruine', zustand.gebaeude.filter(g => g.art === 'labor').map(g => { const [x, z] = pos(g.x, g.y); return [x, HY(x, z - .5) - .03, z - .5, 0, .17, .17]; }));
    // Fabrik und Mine stehen hinten auf ihrem Feld, das Tor zur Kamera, damit die Einheit davor sichtbar bleibt
    for (const [art, modell, dx, s] of [['fabrik', 'fabrik', -.08, .19], ['mine', 'mine', -.08, .19], ['zentrum', 'zentrum', 0, .19], ['bunker', 'stellung', 0, .21], ['ruestungswerk', 'ruestungswerk', -.05, .215], ['kernschmiede', 'kernschmiede', 0, .215], ['mutterbaum', 'mutterbaum', 0, .215], ['festung', 'festung', 0, .27]]) um(modell, zustand.gebaeude.filter(g => g.art === art).map(g => { const [x, z] = pos(g.x, g.y); const v = art === 'festung' ? 0 : .5; return [x + dx, HY(x, z - v) - .03, z - v, -HP, s, s]; }));
    // Die Schüssel des Kontrollzentrums dreht sich, sobald es jemand hält
    for (const g of zustand.gebaeude) if (g.art === 'zentrum') lader('zentrum', true).then(q => {
      const o = q.scene.getObjectByName('schuessel')?.clone(); if (!o) return; const h = new T.Group(), [x, z] = pos(g.x, g.y);
      h.position.set(x, HY(x, z - .5) - .03, z - .5); h.rotation.y = -HP; h.scale.setScalar(.19); o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); h.add(o); sc.add(h); schuesseln.push({ o, x: g.x, y: g.y }); schatten();
    });
  }
  function lader(n, immerLeicht = false) {
    const f = n + (leicht || immerLeicht ? '_leicht' : '');
    return ladeCache[f] ??= stil ? stil.lade(n, ...fassungen(modelle, stil.kennung, n, leicht || immerLeicht)) : new GLTFLoader().loadAsync(`${modelle}${f}.glb`);
  }

  // ---- Schilder ----
  const schildTex = new Map();
  /** Parteizeichen (Dreieck/Raute), Lebenspunkte, optional Zusatzzeichen. */
  function schildBild(seite, lp, zeichen, matt, rg = 0) {
    const key = [seite, lp, zeichen, matt, rg].join(); if (schildTex.has(key)) return schildTex.get(key);
    const c = document.createElement('canvas'); c.width = 268; c.height = 80; const g = c.getContext('2d');
    if (stil) { stil.schild(g, seite, FARBE[seite], lp, zeichen, matt, rg, winkel); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; schildTex.set(key, t); return t; }
    if (rg) { g.globalAlpha = matt ? .55 : 1; g.fillStyle = '#14110d'; g.beginPath(); g.roundRect(194, 5, 70, 70, 14); g.fill(); g.lineWidth = 4; g.strokeStyle = '#ffc94d'; g.stroke(); winkel(g, 229, 40, rg); }
    g.globalAlpha = matt ? .55 : 1; g.fillStyle = '#14110dd8'; g.beginPath(); g.roundRect(4, 8, 184, 64, 14); g.fill(); g.lineWidth = 5; g.strokeStyle = FARBE[seite]; g.stroke();
    g.fillStyle = FARBE[seite]; g.beginPath(); if (seite !== 'B') { g.moveTo(34, 20); g.lineTo(54, 58); g.lineTo(14, 58); } else { g.moveTo(34, 16); g.lineTo(54, 40); g.lineTo(34, 64); g.lineTo(14, 40); } g.fill();
    g.fillStyle = lp < 35 ? '#ff8a70' : '#fff4e0'; g.font = '700 46px system-ui,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(lp, zeichen ? 98 : 118, 42);
    if (zeichen) { g.fillStyle = '#ffc25a'; g.font = '700 40px system-ui,sans-serif'; g.fillText(zeichen, 160, 42); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; schildTex.set(key, t); return t;
  }

  // ---- Einheiten ----
  const einheiten = new Map(), wracks = new Map();
  const bodenY = (x, z) => Math.max(HY(x, z), .1) + .02;
  function neu(u) {
    const g = new T.Group(), h = new T.Group(), e = { g, h, typ: u.typ, seite: u.seite, anim: null, flug: SCHWEBT[u.typ] ?? 0 };
    h.position.y = e.flug; h.scale.setScalar(1.12); h.rotation.y = u.seite === 'A' ? HP : -HP; g.add(h);
    const ring = new T.Mesh(new T.RingGeometry(.68, .77, 40), flaeche('einheitenring', FARBE[lager(u)], .9)); ring.rotation.x = -HP; ring.position.y = .14; ring.renderOrder = 1; g.add(ring); e.ring = ring; // nach dem Wasser, sonst verschwindet er in der Ferne darunter
    if (SONDER.has(u.typ)) { const r2 = new T.Mesh(new T.RingGeometry(.82, .87, 40), flaeche('einheitenring', FARBE[lager(u)], .9)); r2.rotation.x = -HP; r2.position.y = .14; g.add(r2); }
    if (e.flug) { const l = new T.Mesh(new T.CylinderGeometry(.015, .015, e.flug, 4), flaeche('stiel', FARBE[lager(u)], .7)); l.position.y = e.flug / 2; g.add(l); }
    e.schild = new T.Sprite(new T.SpriteMaterial({ depthTest: false, transparent: true, toneMapped: false, fog: false })); e.schild.scale.set(1.605, .48, 1); e.schild.center.set(96 / 268, .5); e.schild.position.y = (u.typ === 'urbaum' ? 2.4 : SONDER.has(u.typ) ? 2.05 : 1.55) + e.flug * .8; e.schild.renderOrder = 10; g.add(e.schild);
    lader(u.typ).then(q => {
      const o = q.scene.clone(); o.scale.setScalar(GROESSE[u.typ] ?? .21);
      o.traverse(m => { if (!m.isMesh) return; m.castShadow = m.name !== 'glut'; m.receiveShadow = true; m.material = m.material.clone(); stil?.faerbe(m.material, FARBE[lager(u)]); if (m.name === 'glut') glutM.push(m.material); });
      h.add(o); e.anim = belebe(u.typ, k => o.getObjectByName(k), u.id); licht(); schatten();
      fernLader(u.typ).then(f => { if (!f) return; e.wechsel = []; o.traverse(m => { const q = m.isMesh && f.scene.getObjectByName(m.name); if (q?.isMesh) { const w = [m, m.geometry, q.geometry]; e.wechsel.push(w); tausche(w); } }); });
    });
    sc.add(g); einheiten.set(u.id, e); return e;
  }
  const setze = (e, x, z) => { e.g.position.set(x, bodenY(x, z), z); };
  /** Unter Wasser oder oben. Ein getauchtes Boot liegt tiefer, sein Ring ist blass */
  const tauche = (e, tief) => { if (!!e.tief === tief) return false; e.tief = tief; e.h.position.y = e.flug - (tief ? TIEF : 0); e.ring.material.opacity = tief ? .4 : .9; schatten(); return true; };
  const weg = id => { const e = einheiten.get(id); if (!e) return; if (sprengkopf.parent === e.h) { sc.add(sprengkopf); sprengkopf.visible = false; } sc.remove(e.g); einheiten.delete(id); schatten();
    // Eigen sind Ring, Stiel, Schild und die geklonten Materialien. Formen und Schildbilder gehören allen.
    e.g.traverse(m => { if (!m.material) return; if (m.parent === e.g && m.isMesh) m.geometry.dispose(); const i = glutM.indexOf(m.material); if (i >= 0) glutM.splice(i, 1); m.material.dispose(); });
  };
  function wrack(w) {
    const k = w.x + ',' + w.y; wrackWeg(k); const g = new T.Group(), [x, z] = pos(w.x, w.y); g.position.set(x + .3, bodenY(x + .3, z - .35) - .04, z - .35); g.rotation.set(.35, w.x + w.y, .5); sc.add(g); wracks.set(k, g);
    lader(w.typ).then(q => { const o = q.scene.clone(); o.scale.setScalar((GROESSE[w.typ] ?? .21) * .8); o.traverse(m => { if (!m.isMesh) return; if (m.name === 'glut') { m.visible = false; return; } m.castShadow = true; m.material = m.material.clone(); m.material.color.set(0x4a3a30); m.material = stoff('wrack', m.material, w.typ); }); g.add(o); schatten(); });
  }
  const wrackWeg = k => { if (wracks.has(k)) { sc.remove(wracks.get(k)); wracks.delete(k); schatten(); } };

  // ---- Nebel: dunkle Felder und graue Schattenfiguren an den letzten bekannten Orten ----
  const dunst = new T.Group(), spuren = new Map(); sc.add(dunst); let dunstStand = '';
  const frage = (() => { const c = document.createElement('canvas'); c.width = c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#14110dd8'; g.strokeStyle = '#c9c4ba'; g.lineWidth = 5; g.beginPath(); g.arc(40, 40, 34, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#f0ebe0'; g.font = '700 50px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 40, 43); stil?.zeichnung?.(c, 'frage'); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  function geist(q) { // Umriss einer Einheit, die nicht mehr zu sehen ist
    const g = new T.Group(), h = new T.Group(), [x, z] = pos(q.x, q.y), flug = SCHWEBT[q.typ] ?? 0; g.position.set(x, bodenY(x, z), z); h.position.y = flug; h.scale.setScalar(1.12); h.rotation.y = q.seite === 'A' ? HP : -HP; g.add(h);
    const ring = new T.Mesh(new T.RingGeometry(.6, .68, 40), flaeche('spurring', '#c9c4ba', .55)); ring.rotation.x = -HP; ring.position.y = .14; ring.renderOrder = 3; g.add(ring);
    const s = new T.Sprite(new T.SpriteMaterial({ map: frage, depthTest: false, transparent: true, opacity: .9, toneMapped: false, fog: false })); s.scale.set(.52, .52, 1); s.position.y = 1.55 + flug * .8; s.renderOrder = 9; g.add(s);
    lader(q.typ).then(f => { const o = f.scene.clone(); o.scale.setScalar(GROESSE[q.typ] ?? .21); const m = stil?.geist() ?? new T.MeshStandardMaterial({ color: 0xa8a49c, roughness: 1, transparent: true, opacity: .42, depthWrite: false }); o.traverse(k => { if (k.isMesh) { k.material = m; k.castShadow = false; k.renderOrder = 3; } }); h.add(o); });
    sc.add(g); return g;
  }
  /** bild: { felder: [{x,y}], spuren: [{id,typ,seite,x,y,her}] } oder null für freie Sicht */
  function nebel(bild) {
    const key = bild ? bild.felder.map(f => f.x + ',' + f.y).join(' ') : '';
    if (key !== dunstStand) { dunstStand = key; leere(dunst); if (key) { const m = new T.Mesh(buendel(bild.felder.map(f => ringG(f.x, f.y, 1, 0, true))), stil?.schleier() ?? flach(0x10141c, .5)); m.renderOrder = 1; dunst.add(m); } }
    const da = new Map((bild?.spuren ?? []).map(q => [`${q.id},${q.typ},${q.x},${q.y}`, q]));
    for (const [k, e] of [...spuren]) if (!da.has(k)) { sc.remove(e); spuren.delete(k); }
    for (const [k, q] of da) if (!spuren.has(k)) spuren.set(k, geist(q));
  }

  /** Stellung ohne Animation zeigen. zeichen: { id: '…' }, matt: Set von ids */
  function zeige(z, { zeichen = {}, matt = new Set() } = {}) {
    const da = new Set(), voll = new Set(z.einheiten.filter(u => u.in !== null).map(u => u.in));
    for (const u of z.einheiten) {
      if (u.in !== null) continue; da.add(u.id);
      const e = einheiten.get(u.id) ?? neu(u), [x, zz] = pos(u.x, u.y);
      if (e.g.position.x !== x || e.g.position.z !== zz) { setze(e, x, zz); schatten(); }
      const tief = getaucht(z, u), auf = e.tief === false; if (tauche(e, tief) && auf) ton('tauchen', 1); // nach einem Schuss geht es wieder hinab
      e.schild.material.map = schildBild(lager(u), u.lp, zeichen[u.id] ?? (voll.has(u.id) ? '+' : tief ? '≈' : undefined), matt.has(u.id), rang(u)); e.schild.material.needsUpdate = true;
    }
    for (const id of [...einheiten.keys()]) if (!da.has(id)) weg(id);
    const wd = new Set(z.wracks.map(w => w.x + ',' + w.y)); for (const k of [...wracks.keys()]) if (!wd.has(k)) wrackWeg(k); for (const w of z.wracks) if (!wracks.has(w.x + ',' + w.y)) wrack(w);
    zeigeBauten(z); zeigeStellungen(z); zeigeJungwald(z); zeigeSprengkopf(z); sichtNeu = true;
  }
  // Staumauer: Pfeiler und Wand zwischen See und Dammkrone, über die Breite des Flussbetts
  let mauer = null; { const d = zustand.gebaeude.find(g => g.art === 'damm'); if (d) {
    mauer = new T.Group(); const L = []; let a = d.x, b = d.x; const E0 = x => zustand.gelaende[d.y][x] === 'E'; while (a > 0 && E0(a - 1)) a--; while (b < W - 1 && E0(b + 1)) b++; a = Math.max(a, 3); b = Math.min(b, 8);
    const mat = stoff('damm', new T.MeshStandardMaterial({ color: 0x9a948a, roughness: .95 })), [x0, z0] = pos(a, d.y), [x1] = pos(b, d.y), l = x1 - x0 + S3, h = 2.2, oben = 1.15;
    const wand = new T.Mesh(new T.BoxGeometry(l, h, .32), mat); wand.position.set((x0 + x1) / 2, oben - h / 2, z0 - .98); L.push(wand);
    for (let i = 0; i <= b - a + 1; i++) { const q = new T.Mesh(new T.BoxGeometry(.34, h, .6), mat); q.position.set(x0 - S3 / 2 + i * S3, oben + .2 - h / 2, z0 - .98); L.push(q); }
    for (const m of L) { m.castShadow = m.receiveShadow = true; mauer.add(m); } sc.add(mauer);
  } }
  // Minen und Panzersperren: einfache Formen aus Code
  const dunkel = stoff('mine', new T.MeshStandardMaterial({ color: 0x17140f, roughness: 1 })), stahl = stoff('stahl', new T.MeshStandardMaterial({ color: 0x6b5a4a, roughness: .7, metalness: .35 }));
  /** Eigene Form des Stils mitten aufs Feld: 'mine' oder 'sperre'. false: der Stil hat keine */
  const eigeneForm = (g, was, s) => { const f = stil?.form?.(was, s); if (!f) return false; const [x, y] = pos(s.x, s.y); f.position.set(x, bodenY(x, y), y); f.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); g.add(f); return true; };
  const block = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
  // Hafen: Kai, Lagerhaus und Kran hinten auf dem Feld, vorn bleibt Platz für Schiff oder Trupp
  { const beton = new T.MeshStandardMaterial({ color: 0x8d8778, roughness: .95 }), rost = new T.MeshStandardMaterial({ color: 0x8a4a2c, roughness: .8, metalness: .2 }), tuer = new T.MeshStandardMaterial({ color: 0x4a5a5c, roughness: .8 });
    for (const g of zustand.gebaeude) if (g.art === 'hafen') {
      const h = new T.Group(), [x, z] = pos(g.x, g.y); h.position.set(x, .2, z); const eigenes = stil?.form?.('hafen', g); if (eigenes) { eigenes.castShadow = eigenes.receiveShadow = true; h.add(eigenes); sc.add(h); continue; } const teil = (b, ho, t, mat, X, Y, Z, dz = 0) => { const m = block(new T.BoxGeometry(b, ho, t), mat, X, Y + ho / 2, Z); m.rotation.z = dz; h.add(m); };
      teil(1.36, .16, .5, beton, 0, 0, -.55); for (const i of [-.6, -.2, .2, .6]) teil(.07, .14, .07, dunkel, i, .16, -.34);
      teil(.6, .36, .34, rost, -.32, .16, -.62); teil(.64, .05, .38, stahl, -.32, .52, -.62); teil(.2, .26, .02, tuer, -.32, .16, -.44);
      teil(.09, .95, .09, stahl, .34, .16, -.6); teil(.95, .07, .07, stahl, .2, 1.08, -.6); teil(.16, .14, .16, rost, .62, .98, -.6); teil(.015, .5, .015, dunkel, -.18, .6, -.6); teil(.2, .13, .13, tuer, -.18, .5, -.6);
      sc.add(h);
    } schatten(); }
  const FORM = { igel: new T.BoxGeometry(.07, .62, .07), teller: new T.CylinderGeometry(.13, .15, .07, 12), knopf: new T.CylinderGeometry(.05, .05, .05, 8) };
  const hindernisse = new T.Group(); sc.add(hindernisse); let hindernisStand = '';
  /** Der Sprengkopf: auf seinem Träger, auf dem Feld oder blass dort, wo er zuletzt gesehen wurde. Darüber der Stand des Zünders. */
  const sprengkopf = new T.Group(), kopfModell = new T.Group(); let kopfStand = '', kopfBild = null; sprengkopf.add(kopfModell); sprengkopf.visible = false; sc.add(sprengkopf);
  if (zustand.sprengkopf) lader('sprengkopf').then(q => { const o = q.scene.clone(); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.material = m.material.clone(); if (m.name === 'glut') glutM.push(m.material); } }); kopfModell.add(o); kopfModell.scale.setScalar(.2); kopfStand = ''; licht(); if (letzterKopf) zeigeSprengkopf(letzterKopf); schatten(); });
  let letzterKopf = null;
  function zeigeSprengkopf(z) {
    const k = z.sprengkopf; if (!k) return; letzterKopf = z;
    const t = !k.verborgen && k.traeger !== null ? einheiten.get(k.traeger) : null, weit = k.x === null || k.x === undefined;
    sprengkopf.visible = !k.gezuendet && !(k.verborgen && (weit || k.weg)); const wo = t ? t.h : sc; if (sprengkopf.parent !== wo) wo.add(sprengkopf);
    if (t) { sprengkopf.position.set(0, .5, 0); sprengkopf.rotation.y = 0; sprengkopf.scale.setScalar(.72); } else if (!weit) { const [x, y] = pos(k.x, k.y); sprengkopf.position.set(x, HY(x, y - .32) - .01, y - .32); sprengkopf.rotation.y = .35; sprengkopf.scale.setScalar(1); }
    const text = k.gezuendet || k.verborgen && k.weg ? '' : k.rest !== null ? tx`Zünder ${k.rest}` : k.verborgen ? tx('Zuletzt hier') : k.stand > 0 ? tx('Halb scharf') : t ? '' : tx('Sprengkopf');
    const key = [text, k.x, k.y, t ? k.traeger : ''].join(); if (key !== kopfStand) {
      kopfStand = key; if (kopfBild) { sc.remove(kopfBild); kopfBild.material.map.dispose(); kopfBild.material.dispose(); kopfBild = null; }
      if (text && !weit) { const [x, y] = pos(k.x, k.y); kopfBild = tafel(text, k.rest !== null ? '#ff6a4a' : '#ffc25a', k.rest !== null ? '#fff4e0' : '#ffc25a'); kopfBild.position.set(x, k.rest !== null ? 2.6 : 1.55, y - .45); if (k.rest === null) kopfBild.scale.multiplyScalar(.72); sc.add(kopfBild); }
      schatten();
    }
  }
  /** Minen (nur die bekannten, der Aufrufer filtert) und Panzersperren. */
  function zeigeStellungen(z) {
    const k = JSON.stringify([z.minen, z.sperren]); if (k === hindernisStand) return; hindernisStand = k; stellungen = [...(z.minen ?? []), ...(z.sperren ?? [])]; sichtNeu = true;
    for (const g of [...hindernisse.children]) { g.userData.eigen?.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); hindernisse.remove(g); }
    for (const s of z.sperren ?? []) {
      const g = new T.Group(); if (!eigeneForm(g, 'sperre', s)) for (const i of [-1, 0, 1]) { const x = pos(s.x, s.y)[0] + i * .46, y = pos(s.x, s.y)[1] + (i ? .1 : -.16), h = HY(x, y) + .2; for (const [a, c] of [[.95, 0], [-.95, 0], [0, .95]]) { const m = block(FORM.igel, stahl, x, h, y); m.rotation.set(a, i * .6, c); g.add(m); } } hindernisse.add(g);
    }
    for (const s of z.minen ?? []) {
      const g = new T.Group(), [x0, z0] = pos(s.x, s.y); if (!eigeneForm(g, 'mine', s)) for (const [dx, dz] of [[-.36, .2], [.36, .24], [0, -.34]]) { const x = x0 + dx, y = z0 + dz, h = Math.max(HY(x, y), .1) + .05; g.add(block(FORM.teller, dunkel, x, h, y), block(FORM.knopf, stahl, x, h + .05, y)); }
      const r = new T.Mesh(buendel([ringG(s.x, s.y, .82, .06)]), flaeche('minenring', FARBE[s.seite], .8)); g.add(r); g.userData.eigen = [r]; hindernisse.add(g);
    }
    schatten();
  }
  // Wald, der erst im Spiel gewachsen ist: ein paar Laubbäume am Feldrand, hinten hoch, vorn niedrig
  const jungwald = new Map();
  function zeigeJungwald(z) {
    const da = new Set(); for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (z.gelaende[r][c] === 'W' && zustand.gelaende[r][c] !== 'W') da.add(c + ',' + r);
    for (const [k, g] of [...jungwald]) if (!da.has(k)) { sc.remove(g); jungwald.delete(k); schatten(); }
    for (const k of da) if (!jungwald.has(k)) {
      const [c, r] = k.split(',').map(Number), [x, zz] = pos(c, r), g = new T.Group(); sc.add(g); jungwald.set(k, g);
      [[-1.9, 1], [-1.1, .9], [-2.7, .85], [.05, .65], [3.1, .65], [1.6, .4]].forEach(([a, gr], i) => lader(i % 2 ? 'laubbaum2' : 'laubbaum', true).then(q => {
        const o = q.scene.clone(), X = x + Math.cos(a) * .78, Z = zz + Math.sin(a) * .78; o.position.set(X, HY(X, Z) - .03, Z); o.rotation.y = (c * 7 + r * 13 + i * 5) % 6; o.scale.setScalar(.17 * gr); o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); g.add(o); schatten();
      }));
    }
  }
  const fahnen = new T.Group(); sc.add(fahnen); let fahnenStand = '';
  /** Tafel über einem Sondergebäude, in dem gebaut wird: Farbe des Bauherrn, verbleibende Runden. */
  function tafel(text, rand, farbe) {
    const c = document.createElement('canvas'); c.width = 260; c.height = 84; const q = c.getContext('2d'); q.fillStyle = '#14110de8'; q.beginPath(); q.roundRect(4, 4, 252, 76, 14); q.fill(); q.lineWidth = 6; q.strokeStyle = rand; q.stroke();
    q.fillStyle = farbe; q.font = '700 38px system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, 130, 44);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true, toneMapped: false, fog: false })); s.scale.set(2.5, .81, 1); s.material.map.colorSpace = T.SRGBColorSpace; s.renderOrder = 12; return s;
  }
  function bauschild(g, rest) {
    const c = document.createElement('canvas'); c.width = 260; c.height = 84; const q = c.getContext('2d'); q.fillStyle = '#14110de8'; q.beginPath(); q.roundRect(4, 4, 252, 76, 14); q.fill(); q.lineWidth = 6; q.strokeStyle = FARBE[g.bau.seite]; q.stroke();
    q.fillStyle = '#ffc25a'; q.font = '700 38px system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(rest ? tx`Bau: ${rest} R` : tx('Bau fertig'), 130, 44);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true, toneMapped: false, fog: false })), [x, y] = pos(g.x, g.y); s.position.set(x, 2.5, y - .4); s.scale.set(1.75, .565, 1); s.userData.bau = true; s.material.map.colorSpace = T.SRGBColorSpace; s.renderOrder = 9; return s;
  }
  function zeigeBauten(z) {
    besitz = z.gebaeude;
    const L = z.ziel?.art === 'erreichen' ? [...z.gebaeude, { art: 'ziel', x: z.ziel.x, y: z.ziel.y }, ...(z.ziel.anzahl ? nachbarn(z.ziel.x, z.ziel.y).map(([x, y]) => ({ art: 'rand', x, y })) : [])] : [...z.gebaeude]; if (z.fund && !z.fund.gesichert) L.push({ art: 'fund', x: z.fund.x, y: z.fund.y }); const k = JSON.stringify([L, z.geflutet, L.some(g => g.bau) && z.runde]); if (k === fahnenStand) return; fahnenStand = k; leere(fahnen);
    if (z.flut) { // Flutzone: vorher nur ein blauer Rand, danach Wasser
      const F = z.flut.flatMap((r, y) => [...r].flatMap((c, x) => (c === '#' ? [[x, y]] : [])));
      const m = new T.Mesh(buendel(F.map(([x, y]) => (z.geflutet ? ringG(x, y, 1, 0, true) : ringG(x, y, .9, .1)))), flaeche(z.geflutet ? 'flut' : 'flutzone', z.geflutet ? '#2f5f70' : '#3fa9ff', z.geflutet ? .85 : .75)); m.renderOrder = 1; fahnen.add(m);
    }
    if (mauer) mauer.visible = !z.geflutet;
    if (z.strahlung) { // Verstrahltes Land: gelbe Ränder, ganz zart gefüllt
      const F = z.strahlung.flatMap((r, y) => [...r].flatMap((c, x) => (c === '#' ? [[x, y]] : [])));
      fahnen.add(new T.Mesh(buendel(F.map(([x, y]) => ringG(x, y, .92, .09))), flaeche('strahlrand', '#e8d92c', .8)), new T.Mesh(buendel(F.map(([x, y]) => ringG(x, y, .8, 0, true))), flaeche('strahlung', '#b8c020', .1)));
    }
    for (const g of L) { const c = g.art === 'ziel' || g.art === 'rand' ? '#ffc25a' : g.art === 'fund' ? '#8fe0ff' : g.seite ? FARBE[g.seite] : '#d8d0c0'; const m = new T.Mesh(buendel([ringG(g.x, g.y, .99, .1)]), flaeche(g.art === 'ziel' || g.art === 'rand' || g.art === 'fund' ? g.art : 'baurand', c, g.art === 'rand' ? .4 : .9)); fahnen.add(m); if (g.art === 'rand') continue; const t = document.createElement('canvas'); t.width = t.height = 96; const q = t.getContext('2d'); const zf = g.art === 'ziel', zeichen = BAUZEICHEN[g.art]; q.fillStyle = zf ? c : '#14110dd8'; q.beginPath(); q.arc(48, 48, 42, 0, 7); q.fill(); q.lineWidth = 6; q.strokeStyle = zf ? '#14110d' : c; q.stroke(); q.fillStyle = zf ? '#14110d' : c; q.font = `700 ${zf ? 60 : 34}px system-ui`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(zeichen, 48, 50); stil?.zeichnung?.(t, 'bau', zeichen, c, zf); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(t), depthTest: false, transparent: true, toneMapped: false, fog: false })); const [x, y] = pos(g.x, g.y); s.position.set(x + .62, 1.0, y - .62 * (g.seite === 'A' ? -1 : 1)); s.scale.setScalar(zf ? 1.1 : .6); if (zf) s.position.set(x, 1.4, y); s.renderOrder = 9; fahnen.add(s); if (g.bau) fahnen.add(bauschild(g, Math.max(0, g.bau.fertig - z.runde))); }
  }

  // ---- Licht ----
  let n = 0, nt = 0;
  const mxc = (a, b) => new T.Color(a).lerp(new T.Color(b), n), li = (a, b) => a + (b - a) * n;
  function licht() {
    sc.background.copy(mxc(...DUNKEL)); sc.fog.color.copy(sc.background); sun.color.copy(mxc(0xffd9a4, 0x9db8f0)); sun.intensity = li(4.6, 2.6); sun.position.set(li(-15, 11), li(17, 19), li(3, -9));
    hemi.color.copy(mxc(0xc4c0b8, 0x6a86b8)); hemi.groundColor.copy(mxc(0x6a5238, 0x1c1814)); hemi.intensity = li(1.7, 1.8); sc.environmentIntensity = li(.55, .16); R.toneMappingExposure = li(1.05, 1.3);
    tischLicht(n); for (const m of glutM) m.emissiveIntensity = .9 + n * 2.2; stil?.licht(n, { sc, hemi, sun }); schatten();
  }
  const nacht = (an, sofort) => { nt = an ? 1 : 0; if (sofort) { n = nt; licht(); } };

  // ---- Kamera und Finger ----
  const ziel = new T.Vector3(0, .4, 0), ps = new Map(); let dreh = 0, zoom = 1, pd = null, tipp = null, basis = 30, aufTipp = null, fahrt = null, zoomZiel = null;
  // Je weiter herausgezoomt, desto näher bleibt der Blick an der Kartenmitte, sonst schaut man ins Leere
  const grenze = () => { const f = cl(1.08 - zoom * .85, .12, 1), v = p => { p.x = cl(p.x, -RX * f, RX * f); p.z = cl(p.z, -RZ * f, RZ * f); }; v(ziel); return v; };
  const strahl = new T.Raycaster(), ebene = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function feldBei(px, py) {
    const b = canvas.getBoundingClientRect(); strahl.setFromCamera(new T.Vector2((px - b.left) / b.width * 2 - 1, 1 - (py - b.top) / b.height * 2), cam);
    // Von oben am Strahl entlang bis zum Boden: Im Gebirge zählt der erste Hang, den der Finger trifft
    const p = new T.Vector3(); let h = 4; for (; h > .13; h -= .06) { ebene.constant = -h; if (!strahl.ray.intersectPlane(ebene, p)) return null; if (at(p.x, p.z, true).h >= h) break; }
    if (h <= .13) { ebene.constant = -.13; if (!strahl.ray.intersectPlane(ebene, p)) return null; }
    let best = null, d = 1.05; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const [x, z] = pos(c, r), e = Math.hypot(x - p.x, z - p.z); if (e < d) { d = e; best = [c, r]; } } return best;
  }
  canvas.addEventListener('pointerdown', e => { ps.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); pd = null; tipp = ps.size === 1 ? [e.clientX, e.clientY, performance.now()] : null; });
  canvas.addEventListener('pointermove', e => {
    const o = ps.get(e.pointerId); if (!o) return; if (tipp && Math.hypot(e.clientX - tipp[0], e.clientY - tipp[1]) > 9) tipp = null;
    if (!tipp) fahrt = zoomZiel = null;
    const dx = e.clientX - o[0], dy = e.clientY - o[1]; ps.set(e.pointerId, [e.clientX, e.clientY]);
    if (ps.size === 1 && !tipp) { const s = basis * zoom * 2 * Math.tan(cam.fov * Math.PI / 360) / canvas.clientHeight, c = Math.cos(dreh), q = Math.sin(dreh), v = dy * s * 1.35; ziel.x -= dx * s * c + v * q; ziel.z -= -dx * s * q + v * c; grenze(); }
    if (ps.size === 2) { const [a, b] = [...ps.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]); if (pd) { zoom = cl(zoom * pd[0] / d, .3 * MASS, 1.15); dreh += Math.atan2(Math.sin(w - pd[1]), Math.cos(w - pd[1])); } pd = [d, w]; }
  });
  const hoch = e => { ps.delete(e.pointerId); pd = null; if (e.type === 'pointerup' && tipp && performance.now() - tipp[2] < 600) { const f = feldBei(e.clientX, e.clientY); aufTipp?.(f); } tipp = null; };
  canvas.addEventListener('pointerup', hoch); canvas.addEventListener('pointercancel', hoch);
  // Nach einem Fingertipp reicht der Browser einen Klick nach. Öffnet der Tipp ein Blatt, träfe dieser Klick dort sofort einen Knopf.
  canvas.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = cl(zoom * (1 + e.deltaY * .001), .3 * MASS, 1.15); }, { passive: false });
  /** Zurück zur ganzen Karte, die Drehung bleibt. */
  const uebersicht = () => { fahrt = new T.Vector3(0, .4, 0); zoomZiel = 1; };
  const blicke = (x, y) => { const [a, b] = pos(x, y); fahrt = new T.Vector3(a, .4, b); };
  const groesse = () => {
    const b = canvas.parentElement.getBoundingClientRect(); R.setPixelRatio(stil?.punktdichte?.(devicePixelRatio) ?? Math.min(stil && (spar || stufe > 2) ? 1 : leicht ? 1.5 : 2, devicePixelRatio)); R.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.setViewOffset(b.width, b.height, 0, 32, b.width, b.height);
    const t = Math.tan(cam.fov * Math.PI / 360); basis = Math.max((W * S3 + 1.4) / (2 * t * cam.aspect), (H * 1.5) * 1.12 / (2 * t));
  };
  const beo = new ResizeObserver(groesse); beo.observe(canvas.parentElement); groesse();

  // ---- Ablauf der Ereignisse ----
  const sm = document.createElement('canvas'); sm.width = sm.height = 64; { const g = sm.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, '#ffff'); q.addColorStop(.5, '#fff6'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } const sT = new T.CanvasTexture(sm);
  let tempo = 1, abbruch = false; const laufend = new Set();
  const dauer = (ms, f) => new Promise(r => { if (abbruch) { f(1); return r(); } laufend.add({ t: 0, ms, f, r }); });
  const text = async (x, y, s, farbe, gr = 1) => {
    const c = document.createElement('canvas'); c.height = 96; const g = c.getContext('2d'), schrift = '800 68px system-ui'; g.font = schrift; c.width = Math.max(384, Math.ceil(g.measureText(s).width) + 48); g.font = schrift; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#14110d'; g.strokeText(s, c.width / 2, 48); g.fillStyle = farbe; g.fillText(s, c.width / 2, 48); stil?.zeichnung?.(c, 'text', s, farbe);
    const o = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false, toneMapped: false, fog: false })); const hoch = c.px ? .64 * gr : Math.min(.64 * gr, 5.4 * c.height / c.width); o.scale.set(hoch * c.width / c.height, hoch, 1); o.renderOrder = 20; /* So breit wie die Schrift, aber nie breiter als ein Handy zeigt */ const [a, b] = pos(x, y); sc.add(o);
    await dauer(900, t => { o.position.set(a, 1.9 + t * .8, b); o.material.opacity = 1 - t ** 3; }); sc.remove(o); o.material.map.dispose(); o.material.dispose();
  };
  const wolke = async (p, farbe, gr, ms, hell = false, S = sc) => {
    const o = new T.Sprite(new T.SpriteMaterial({ map: stil ? (hell ? stil.blitz : stil.rauch) : sT, color: farbe, transparent: true, depthWrite: false, depthTest: !hell, toneMapped: !hell, blending: hell && !stil ? T.AdditiveBlending : T.NormalBlending })); o.position.copy(p); o.renderOrder = stil ? 8 - gr * .1 : 6; S.add(o);
    await dauer(ms, t => { o.scale.setScalar(gr * (.35 + t * .8)); o.position.y = p.y + t * .35; o.material.opacity = 1 - t * t; stil?.wirkung(o, t, gr, hell); }); S.remove(o); o.material.dispose();
  };
  const blitz = (p, gr, ms, S = sc) => { wolke(p, 0xfff0c0, gr, ms, true, S); wolke(p, 0xff9030, gr * 1.5, ms * 1.6, true, S); };
  const truemmer = async (p, S = sc) => {
    const g = new T.InstancedMesh(new T.TetrahedronGeometry(.09), stoff('truemmer', new T.MeshStandardMaterial({ color: 0x2e2620 })), 18), L = Array.from({ length: 18 }, () => [Math.random() * 6.3, .8 + Math.random() * 1.6, 2 + Math.random() * 2.5]); g.frustumCulled = false; S.add(g);
    await dauer(900, t => { L.forEach(([a, w, h], i) => { D.position.set(p.x + Math.cos(a) * w * t, p.y + h * t - 3.6 * t * t, p.z + Math.sin(a) * w * t); D.rotation.set(t * 9 + i, t * 7, 0); D.scale.setScalar(1); D.updateMatrix(); g.setMatrixAt(i, D.matrix); }); g.instanceMatrix.needsUpdate = true; }); S.remove(g); g.geometry.dispose(); g.material.dispose();
  };
  /** Ein Schusswechsel in Nahansicht: heranfahren, zielen, schiessen, Einschlag. */
  async function kampf(e, b, waffe, getroffen, laut = waffe, aufschlag = 'treffer') {
    const p = e.g.position.clone(), q = b.g.position.clone(), L = p.distanceTo(q); p.y += .7 + e.flug; q.y += .5 + b.flug;
    fahrt = p.clone().lerp(q, .55); fahrt.y = .4; zoomZiel = cl((L * .062 + .16) * MASS, NAH, .8); richte(e, q.x - p.x, q.z - p.z); schatten();
    const kreis = [e, b].map((x, i) => { const m = new T.Mesh(new T.RingGeometry(.84, .98, 40), flaeche('kampfring', i ? '#ff6a4a' : '#ffe08a', 1)); m.rotation.x = -HP; m.position.copy(x.g.position); m.position.y += .16; m.renderOrder = 4; sc.add(m); return m; });
    await dauer(750, t => kreis.forEach(m => m.scale.setScalar(1.7 - .7 * Math.min(1, t * 1.6))));
    ton('schuss', laut);
    const bogenschuss = waffe === 'rakete' || waffe === 'sporen', torpedo = waffe === 'torpedo', n = waffe === 'mg' ? 5 : torpedo ? 2 : waffe === 'dorn' || bogenschuss ? 3 : 1, farbe = waffe === 'strahl' ? 0xff5038 : waffe === 'dorn' ? 0xc8f060 : waffe === 'sporen' ? 0xe080e8 : 0xffd070, richtung = q.clone().sub(p).normalize(), start = p.clone().addScaledVector(richtung, .55), bogen = bogenschuss ? L * .22 + .3 : 0, flug = bogenschuss ? 420 + L * 55 : torpedo ? 520 + L * 130 : 130 + L * 32; if (torpedo) start.y = .3;
    dauer(260, t => { e.h.position.x = -richtung.x * .16 * Math.sin(t * Math.PI); e.h.position.z = -richtung.z * .16 * Math.sin(t * Math.PI); });
    const schuss = async i => {
      await dauer(1 + i * (bogenschuss ? 130 : torpedo ? 220 : 80), () => {}); if (waffe !== 'dorn' && waffe !== 'sporen' && !torpedo) blitz(start, waffe === 'mg' ? .8 : 1.6, 150);
      const m = new T.Mesh(new T.CylinderGeometry(.045, .045, waffe === 'strahl' ? 1.1 : .45, 6), stoff('geschoss', new T.MeshBasicMaterial({ color: farbe, toneMapped: false, fog: false }), waffe)), ort = t => { const x = start.clone().lerp(q, t); if (torpedo) x.y = start.y - .1; else x.y += Math.sin(t * Math.PI) * bogen; return x; }; sc.add(m); let rauch = 0;
      await dauer(flug, t => { const a = ort(t); m.position.copy(a); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), ort(Math.min(1, t + .03)).sub(ort(Math.max(0, t - .03))).normalize()); if (torpedo && t > rauch) { rauch += .07; wolke(a.clone().setY(.26), 0xe6f2f2, .42, 900); } if (bogenschuss && t > rauch) { rauch += .14; wolke(a, waffe === 'sporen' ? 0xb070c0 : 0xb8b0a4, .55, 600); } });
      sc.remove(m); m.geometry.dispose(); m.material.dispose(); blitz(q, waffe === 'mg' ? .9 : 2, 200);
    };
    await Promise.all(Array.from({ length: n }, (_, i) => schuss(i)));
    ton(aufschlag); getroffen(); if (torpedo) for (let i = 0; i < 4; i++) wolke(q.clone().setY(.3 + i * .42), 0xe6f2f2, 1.5 - i * .22, 800 + i * 130); wolke(q, 0x4a4038, 1.8, 1100); stil?.laut(sc, q.clone().add(new T.Vector3(.9, 1.7, 0)), laut, dauer, .95 * (L * .06 + .75));
    await dauer(420, t => { b.h.position.x = Math.sin(t * 40) * .1 * (1 - t); b.h.position.z = Math.cos(t * 33) * .07 * (1 - t); });
    e.h.position.x = e.h.position.z = b.h.position.x = b.h.position.z = 0;
    await dauer(850, () => {}); kreis.forEach(m => { sc.remove(m); m.geometry.dispose(); m.material.dispose(); });
  }
  const weltraum = macheWeltraum({ sc, stil, pos, bodenY, dauer, ton, blitz, truemmer, wolke });
  const richte = (e, dx, dz) => { e.h.rotation.y = Math.atan2(-dz, dx); };

  // ---- Gegenüberstellung, auf Wunsch statt der Nahansicht auf der Karte ----
  let gross = false;
  const duell = macheGegenueber({ R, eltern: canvas.parentElement, umgebung, texturen: U5, lader, dauer, wolke, blitz, truemmer, ton, groesse: GROESSE, schwebt: SCHWEBT, gruen, leicht, stil });
  const kaempfer = u => {
    const feld = cell(u.x, u.y), bau = bauten.get(u.x + ',' + u.y)?.art, g = gelaende[bau === 'bunker' ? 'B' : feld], r = u.rang ?? rang(u);
    return { id: u.id, typ: u.typ, seite: u.seite, lp: u.lp, feld, bau, tief: !!einheiten.get(u.id)?.tief, name: titel(u), farbe: FARBE[lager(u)], zusatz: [r ? tx(RAENGE[r]) : '', g ? g.name + (g.deckung ? tx`, Deckung ${g.deckung}` : '') : ''].filter(Boolean).join(' · ') };
  };

  /** Spielt Ereignisse ab dem Zustand „vorher“ ab. melde(text) beschreibt den Schritt. davor hält an, solange etwas anderes läuft, entfällt aber nach „Überspringen“. */
  async function spiele(vorher, ereignisse, melde, davor) {
    abbruch = false; tempo = 1; markiere(); zeige(vorher);
    let minen = vorher.minen ?? [], sperren = vorher.sperren ?? []; const hierNicht = v => q => q.x !== v.x || q.y !== v.y;
    let bauten = vorher.gebaeude.map(g => ({ ...g })), besetzt = new Map(vorher.einheiten.filter(u => u.in !== null).map(u => [u.id, u.in]));
    const plus = id => { const u = U.get(id), e = einheiten.get(id); if (!e) return; e.schild.material.map = schildBild(lager(u), u.lp, [...besetzt.values()].includes(id) ? '+' : undefined, false, rang(u)); e.schild.material.needsUpdate = true; };
    const U = new Map(vorher.einheiten.map(u => [u.id, { ...u }]));
    const lpNeu = (id, lp) => { const u = U.get(id), e = einheiten.get(id); u.lp = lp; if (e) { e.schild.material.map = schildBild(lager(u), lp, [...besetzt.values()].includes(id) ? '+' : undefined, false, u.rang ?? rang(u)); e.schild.material.needsUpdate = true; } };
    let kopf = vorher.sprengkopf ? { ...vorher.sprengkopf } : null; const kopfNeu = q => { Object.assign(kopf, q); zeigeSprengkopf({ sprengkopf: kopf }); };
    try { for (const [i, v] of ereignisse.entries()) {
      const u = U.get(v.id), e = einheiten.get(v.id);
      if (!u && ['repariert', 'befoerdert', 'gewachsen', 'verseucht', 'verstrahlt', 'eingestiegen'].includes(v.art)) continue; // im Nebel erst danach aufgetaucht
      if (!abbruch) await davor?.(v);
      if (v.art === 'bewegt' || v.art === 'ausgestiegen') {
        const a = e ?? neu(u); if (!e) { setze(a, ...pos(...v.weg[0])); besetzt.delete(v.id); plus(v.aus); plus(v.id); } melde?.(v); blicke(...v.weg.at(-1)); zoomZiel = .72 * MASS; await dauer(250, () => {}); ton('fahren', v.weg.length * .24 / tempo, u.seite, SCHWER.has(u.typ), u.typ);
        for (let i = 1; i < v.weg.length; i++) { const [x, z] = pos(...v.weg[i - 1]), [p, q] = pos(...v.weg[i]); richte(a, p - x, q - z); await dauer(230, t => { setze(a, x + (p - x) * t, z + (q - z) * t); schatten(); }); }
        [u.x, u.y] = v.weg.at(-1);
      } else if (v.art === 'verschwunden') { melde?.(v); if (!e) continue; blicke(u.x, u.y); const L = []; e.g.traverse(m => { if (m.material) { m.material.transparent = true; L.push([m.material, m.material.opacity]); } }); await dauer(450, t => L.forEach(([m, o]) => { m.opacity = o * (1 - t); })); weg(v.id); }
      else if (v.art === 'hinterhalt') { melde?.(v); blicke(v.x, v.y); ton('treffer'); await text(u.x, u.y, tx('Hinterhalt!'), '#ff8a70', 1.4); }
      else if (v.art === 'eingestiegen') { melde?.(v); weg(v.id); besetzt.set(v.id, v.in); plus(v.in); ton('befehl'); await text(u.x, u.y, tx('Eingestiegen'), '#a8e07a'); }
      else if (v.art === 'angriff') {
        const z = U.get(v.ziel), b = einheiten.get(v.ziel); melde?.(v); if (!e || !b) continue;
        const waffe = WAFFE[u.typ] ?? (u.seite === 'B' ? 'strahl' : 'kanone');
        if (gross && !abbruch) {
          const f = ereignisse[i + 1], bleibt = f?.art === 'angriff' && [f.id, f.ziel].sort().join() === [v.id, v.ziel].sort().join(); blicke(z.x, z.y); richte(e, b.g.position.x - e.g.position.x, b.g.position.z - e.g.position.z);
          await duell.zeige(kaempfer(u), kaempfer(z), waffe, v.lp, { nacht: n, bleibt, getroffen: () => lpNeu(v.ziel, v.lp) }); continue;
        }
        await kampf(e, b, waffe, () => { lpNeu(v.ziel, v.lp); text(z.x, z.y, '−' + v.schaden, '#ffb070', 1.5); }, schussKlang(u.typ, waffe), trefferKlang(z.typ)); if (tauche(e, false)) plus(u.id); // nach dem Schuss ist es entdeckt
      } else if (v.art === 'zerstoert') {
        melde?.(v); const [x, z] = pos(v.x, v.y), p = new T.Vector3(x, .9, z); blicke(v.x, v.y); zoomZiel = NAH; ton(endeKlang(u?.typ ?? v.typ)); blitz(p, 4.2, 260); truemmer(p); weg(v.id); if (v.wrack) wrack(v);
        for (let i = 0; i < 7; i++) { const q = p.clone().add(new T.Vector3(Math.random() - .5, Math.random() * .7, Math.random() - .5)); wolke(q, i < 4 ? 0xff8a30 : 0x3a342e, 1.6 + Math.random() * 1.4, 500 + i * 190, i < 4); await dauer(70, () => {}); }
        text(v.x, v.y, tx('Zerstört'), '#ff8a70', 1.5); await dauer(1000, () => {});
      } else if (v.art === 'abgestuerzt') {
        melde?.(v); blicke(v.x, v.y); zoomZiel = NAH; const [x, z] = pos(v.x, v.y);
        if (e) { ton('fahren', 1, u.seite, false, u.typ); await dauer(900, t => { e.h.position.y = e.flug * (1 - t * t); e.h.rotation.z = t * .7; schatten(); }); } weg(v.id); ton('treffer');
        for (let i = 0; i < 5; i++) { wolke(new T.Vector3(x + (Math.random() - .5) * .7, .35, z + (Math.random() - .5) * .7), 0xdfe8ea, 1.7, 1000); await dauer(80, () => {}); }
        await text(v.x, v.y, tx('Kein Treibstoff'), '#ff8a70', 1.3);
      } else if (v.art === 'verstrahlt') { lpNeu(v.id, v.lp); melde?.(v); await text(u.x, u.y, '−' + v.schaden, '#f0e050'); }
      else if (v.art === 'verseucht') { lpNeu(v.id, v.lp); melde?.(v); await text(u.x, u.y, '−' + v.schaden, '#d890e0'); }
      else if (v.art === 'repariert') { ton('repariert'); blicke(u.x, u.y); lpNeu(v.id, v.lp); melde?.(v); await text(u.x, u.y, '+' + v.plus, '#a8e07a'); }
      else if (v.art === 'befoerdert') { u.rang = v.rang; melde?.(v); if (!e) continue; ton('repariert'); blicke(u.x, u.y); lpNeu(v.id, u.lp); await text(u.x, u.y, tx(RAENGE[v.rang]) + '!', '#ffc25a'); }
      else if (v.art === 'gewachsen') { u.rang = v.rang; melde?.(v); if (!e) continue; blicke(u.x, u.y); lpNeu(v.id, u.lp); await text(u.x, u.y, tx('Gewachsen'), '#b8e070'); }
      else if (v.art === 'getrieben') { const w = { id: v.id, typ: v.typ, seite: v.seite ?? 'B', freund: v.freund, x: v.x, y: v.y, lp: 100, in: null }; U.set(v.id, w); melde?.(v); const a = neu(w); setze(a, ...pos(v.x, v.y)); lpNeu(v.id, 100); blicke(v.x, v.y); schatten(); await text(v.x, v.y, tx('Neuer Trieb'), '#b8e070'); }
      else if (v.art === 'bemannt') { // Aus dem verlassenen Schiff wird ein eigenes
        if (e) weg(v.id); const w = { ...u, id: v.id, typ: v.typ, seite: v.seite, freund: undefined, verlassen: undefined, x: v.x, y: v.y, lp: v.lp, in: null }; U.set(v.id, w); melde?.(v); ton('befehl'); blicke(v.x, v.y);
        const a = neu(w); setze(a, ...pos(v.x, v.y)); lpNeu(v.id, v.lp); schatten(); await text(v.x, v.y, tx('An Bord!'), '#a8e07a', 1.4);
      }
      else if (v.art === 'uebergelaufen') {
        if (e) weg(v.id); const w = { ...u, id: v.id, typ: v.typ, seite: v.seite, freund: true, x: v.x, y: v.y, lp: v.lp, ep: v.ep, in: null }; U.set(v.id, w); melde?.(v); ton('befehl'); blicke(v.x, v.y);
        const a = neu(w); setze(a, ...pos(v.x, v.y)); lpNeu(v.id, v.lp); schatten(); await text(v.x, v.y, tx('Läuft über!'), '#a8e07a', 1.4);
      }
      else if (v.art === 'verstaerkung') {
        for (const n of v.einheiten) { const w = { ...n, seite: v.seite, lp: 100, in: null }; U.set(n.id, w); const a = neu(w); setze(a, ...pos(n.x, n.y)); lpNeu(n.id, 100); }
        const m = v.einheiten[v.einheiten.length >> 1]; melde?.(v); ton('befehl'); blicke(m.x, m.y); schatten(); await text(m.x, m.y, tx('Verstärkung!'), v.seite === 'B' ? '#ff8a70' : '#a8e07a', 1.6); await dauer(900, () => {});
      }
      else if (v.art === 'entkommen') { melde?.(v); blicke(v.x, v.y); zoomZiel = NAH; const [x, z] = pos(v.x, v.y); for (let i = 0; i < 5; i++) { wolke(new T.Vector3(x + Math.random() - .5, .6, z + Math.random() - .5), 0x8a8074, 2.2, 1100); await dauer(90, () => {}); } weg(v.id); await text(v.x, v.y, tx('Entkommen'), '#ffc25a', 1.4); }
      else if (v.art === 'satellit') {
        const k = bauten.find(g => g.art === 'zentrum' && g.seite === v.seite), [fx, fy] = v.x !== undefined ? [v.x, v.y] : k ? [k.x, k.y] : [W >> 1, H >> 1], farbe = v.einsatz === 'orbital' ? SCHLAGFARBE[v.waffe] ?? '#ff7050' : v.einsatz === 'stoerung' ? '#d890e0' : v.einsatz === 'aufklaerung' ? '#8fe0ff' : '#a8e07a';
        melde?.(v); ton('satellit'); blicke(fx, fy); const [x, z] = pos(fx, fy); stil?.satellit?.(sc, new T.Vector3(x, bodenY(x, z), z), { einsatz: v.einsatz, farbe, dauer });
        if (v.x !== undefined && v.id === undefined) for (const r of v.einsatz === 'orbital' ? [2, 1, 0] : [1, 2, 3]) { const F = v.einsatz === 'orbital' ? schlagfelder(v).filter(f => abstand(fx, fy, f.x, f.y) >= r) : []; if (v.einsatz !== 'orbital') for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) if (abstand(fx, fy, a, b) === r) F.push({ x: a, y: b }); markiere([{ felder: F, farbe, staerke: .4, rand: .6 }]); await dauer(260, () => {}); }
        else if (v.plus !== 0) wolke(new T.Vector3(x, .5, z), 0xb8b0a4, 2, 900);
        if (v.id !== undefined && u) lpNeu(v.id, v.lp);
        await text(fx, fy, v.einsatz === 'orbital' ? (v.waffe === 'komet' ? tx('Ein Komet kommt') : tx('Ziel erfasst')) : v.einsatz === 'aufklaerung' ? tx('Aufklärung') : v.einsatz === 'stoerung' ? tx('Gestört') : v.einsatz === 'material' ? `+${v.wert} M` : v.plus ? `+${v.plus}` : tx('Kapsel verloren'), farbe, 1.4); markiere();
      }
      else if (v.art === 'geborgen') { wrackWeg(v.x + ',' + v.y); melde?.(v); await text(v.x, v.y, '+' + v.wert + ' M', '#ffe08a'); }
      else if (v.art === 'gebaut') { const w = { id: v.id, typ: v.typ, seite: ziehende(vorher), x: v.x, y: v.y, lp: 100, in: null }; U.set(v.id, w); melde?.(v); const a = neu(w); setze(a, ...pos(v.x, v.y)); lpNeu(v.id, 100); blicke(v.x, v.y); zoomZiel = .6 * MASS; ton('befehl'); schatten(); await text(v.x, v.y, tx('Fertiggestellt'), '#a8e07a'); }
      else if (v.art === 'baubeginn') { melde?.(v); blicke(v.x, v.y); zoomZiel = .6 * MASS; ton('bauen'); bauten.find(g => g.x === v.x && g.y === v.y).bau = { typ: v.typ, seite: v.seite, fertig: v.fertig }; zeigeBauten({ ...vorher, gebaeude: bauten }); await text(v.x, v.y, tx('Baubeginn!'), '#ffc25a', 1.5); }
      else if (v.art === 'bau_fertig' || v.art === 'bau_verloren') { melde?.(v); blicke(v.x, v.y); zoomZiel = .6 * MASS; ton(v.art === 'bau_fertig' ? 'satellit' : 'treffer'); delete bauten.find(g => g.x === v.x && g.y === v.y).bau; zeigeBauten({ ...vorher, gebaeude: bauten }); if (v.art === 'bau_verloren') await text(v.x, v.y, tx('Bau verloren'), '#ff8a70', 1.5); }
      else if (v.art === 'eingewurzelt') { melde?.(v); blicke(v.x, v.y); zoomZiel = .6 * MASS; ton('fahren', .8, v.seite, true, 'urbaum'); markiere([{ felder: v.felder.map(([x, y]) => ({ x, y })), farbe: '#a8e07a', staerke: .5, rand: .8 }]); await text(v.x, v.y, tx('Eingewurzelt'), '#a8e07a', 1.5); await dauer(500, () => {}); markiere(); }
      else if (v.art === 'moralschock') { melde?.(v); blicke(v.x, v.y); ton('treffer'); for (const id of v.ids) { const w = U.get(id); if (w) text(w.x, w.y, `−${v.abzug ?? 30} %`, '#d890e0'); } await text(v.x, v.y, tx('Moralschock'), '#d890e0', 1.6); await dauer(600, () => {}); }
      else if (v.art === 'bau_blockiert') { melde?.(v); blicke(v.x, v.y); await text(v.x, v.y, tx('Kein Platz'), '#ff8a70'); }
      else if (v.art === 'eingenommen') { melde?.(v); blicke(v.x, v.y); bauten.find(g => g.x === v.x && g.y === v.y).seite = v.seite; zeigeBauten({ ...vorher, gebaeude: bauten }); await text(v.x, v.y, tx('Erobert'), '#ffe08a'); }
      else if (v.art === 'vermint' || v.art === 'gesperrt' || v.art === 'geraeumt') {
        if (v.art === 'vermint') minen = [...minen, { x: v.x, y: v.y, seite: v.seite }]; else if (v.art === 'gesperrt') sperren = [...sperren, { x: v.x, y: v.y }]; else { minen = minen.filter(hierNicht(v)); sperren = sperren.filter(hierNicht(v)); }
        melde?.(v); blicke(v.x, v.y); if (e) { const [x, z] = pos(v.x, v.y); richte(e, x - e.g.position.x, z - e.g.position.z); } ton('bauen'); zeigeStellungen({ minen, sperren });
        await text(v.x, v.y, { vermint: tx('Mine gelegt'), gesperrt: tx('Sperre'), geraeumt: tx('Geräumt') }[v.art], '#ffe08a');
      } else if (v.art === 'mine') {
        melde?.(v); const [x, z] = pos(v.x, v.y), p = new T.Vector3(x, .5, z); blicke(v.x, v.y); zoomZiel = .5 * MASS; await dauer(350, () => {}); ton('mine'); blitz(p, 3, 240); truemmer(p); wolke(p, 0x3a342e, 2, 1200);
        minen = minen.filter(hierNicht(v)); zeigeStellungen({ minen, sperren }); if (u) lpNeu(v.id, v.lp); await text(v.x, v.y, '−' + v.schaden, '#ff8a70', 1.5);
      }
      else if (v.art === 'fund') { melde?.(v); blicke(v.x, v.y); ton('repariert'); zeigeBauten({ ...vorher, gebaeude: bauten, fund: null }); await text(v.x, v.y, tx('Fund!'), '#8fe0ff', 1.5); }
      else if (v.art === 'einschlag') {
        melde?.(v); blicke(v.x, v.y); zoomZiel = NAH; const felder = schlagfelder(v); await dauer(700, () => {});
        if (v.waffe === 'staebe') await weltraum.staebe(felder); else if (v.waffe === 'komet') await weltraum.komet(v, felder); else await weltraum.laser(v, felder, abstand);
        const heil = q => !felder.some(f => f.x === q.x && f.y === q.y); minen = minen.filter(heil); sperren = sperren.filter(heil); zeigeStellungen({ minen, sperren });
        if (v.bunker) { bauten = bauten.filter(g => !v.bunker.some(f => f.x === g.x && f.y === g.y)); zeigeBauten({ ...vorher, gebaeude: bauten }); }
        for (const q of v.treffer) if (U.has(q.id)) lpNeu(q.id, q.lp); await text(v.x, v.y, v.treffer.length ? tx`${v.treffer.length} getroffen` : tx('Niemand getroffen'), '#ff8a70', 1.5);
      }
      else if (['aufgenommen', 'abgesetzt', 'geschaerft', 'entschaerft', 'zuender'].includes(v.art)) {
        melde?.(v); blicke(v.x, v.y); ton(v.art === 'zuender' ? 'tipp' : 'bauen');
        const hier = { x: v.x, y: v.y, verborgen: false, weg: false };
        if (v.art === 'aufgenommen') kopfNeu({ ...hier, traeger: v.id ?? null, stand: 0, seite: null }); else if (v.art === 'abgesetzt') kopfNeu({ ...hier, traeger: null }); else if (v.art === 'entschaerft') kopfNeu({ ...hier, stand: 0, seite: null, rest: null }); else kopfNeu({ ...hier, traeger: null, seite: v.seite, rest: v.rest, ...(v.art === 'geschaerft' ? { stand: v.stand } : {}) });
        const satz = v.art === 'geschaerft' ? (v.rest ? tx('Scharf!') : tx`${v.stand}/2 scharf`) : v.art === 'zuender' ? tx`Noch ${v.rest}` : v.art === 'abgesetzt' && v.liegt ? tx('Liegen geblieben') : { aufgenommen: tx('Aufgenommen'), abgesetzt: tx('Abgesetzt'), entschaerft: tx('Entschärft') }[v.art];
        await text(v.x, v.y, satz, v.rest ? '#ff8a70' : '#ffe08a', 1.4);
      }
      else if (v.art === 'zuendung') {
        blicke(v.x, v.y); zoomZiel = 1.1; const [x, z] = pos(v.x, v.y), o = new T.Vector3(x, .6, z); await dauer(1300, () => {}); melde?.(v); // Einen Moment Stille
        const kugel = new T.Mesh(new T.SphereGeometry(1, 40, 24), new T.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: .95, depthWrite: false, toneMapped: false, fog: false })); kugel.position.copy(o); sc.add(kugel);
        ton('orbital'); blitz(o, 9, 900); let weit = 0;
        await dauer(1300, t => { const r = .4 + 8.6 * Math.sqrt(t); kugel.scale.set(r, r * .8, r); kugel.material.opacity = .95 - t * .35; const n = Math.floor(r / 1.6); if (n > weit) { weit = n; for (const id of v.ids) { const w = U.get(id); if (w && einheiten.has(id) && abstand(v.x, v.y, w.x, w.y) < n) weg(id); } } });
        for (const id of v.ids) weg(id); kopfNeu({ gezuendet: true, rest: 0, traeger: null }); ton('explosion');
        for (let i = 0; i < 9; i++) wolke(new T.Vector3(x + Math.cos(i * .7) * 3.4, .6, z + Math.sin(i * .7) * 2.8), 0x4a4038, 4.2, 2600);
        await dauer(700, t => { kugel.material.opacity = .6 * (1 - t); }); sc.remove(kugel); kugel.geometry.dispose(); kugel.material.dispose();
      }
      else if (v.art === 'flut') {
        melde?.(v); blicke(v.x, v.y); zoomZiel = NAH; const [x, z] = pos(v.x, v.y); await dauer(900, () => {});
        ton('explosion'); for (let i = 0; i < 6; i++) { const q = new T.Vector3(x + (i - 2.5) * .9, .6, z + .9); blitz(q, 3, 220); truemmer(q); wolke(q, 0xb8b0a4, 2.6, 1500); await dauer(120, () => {}); }
        if (mauer) mauer.visible = false; zoomZiel = 1.1;
        const ziel = Math.max(...vorher.flut.flatMap((r, y) => (r.includes('#') ? [y] : [])));
        for (let y = v.y + 1; y <= ziel; y++) { // Die Welle läuft Reihe für Reihe das Flussbett hinunter
          const r = [...vorher.flut[y]].flatMap((c, i) => (c === '#' ? [i] : [])); if (!r.length) continue; blicke(r[r.length >> 1], y); ton('treffer');
          const m = new T.Mesh(buendel(r.map(i => ringG(i, y, 1, 0, true))), flaeche('flut', '#2f5f70', .85)); m.renderOrder = 1; fahnen.add(m);
          for (const i of r) { const [a, b] = pos(i, y); wolke(new T.Vector3(a, .5, b), 0xdfe8ea, 1.9, 900); }
          for (const id of v.ids) { const w = U.get(id); if (w?.y === y) weg(id); }
          await dauer(260, () => {});
        }
        zeigeBauten({ ...vorher, gebaeude: bauten, geflutet: true }); await text(v.x, v.y, v.maschinen + ' versenkt', '#8fe0ff', 1.6); await dauer(900, () => {});
      }
    } } finally { duell.schluss(); }
  }

  // ---- Bild für Bild ----
  let lt = 0, fc = 0, ft = 0, bps = 0, steht = false;
  // Langsame Handys sind am Chipnamen nicht zu erkennen. Bleibt die ruhige Karte drei Sekunden unter 20 Bildern (später 24), schaltet der Stil
  // eine Sparstufe weiter, nie zurück. 30 Bilder im Stromsparmodus mancher Handys gelten nicht als langsam
  const stufen = leicht ? stil?.stufen ?? 0 : 0; let traege = 0, geladen = false; stufe = Math.min(stufe, stufen); if (stufe) stil.stufe(stufe);
  const pruefeTempo = dt => {
    if (stufe >= stufen) return; if (!geladen || steht || duell.an || document.hidden || dt > 1.5) { traege = 0; return; }
    traege = bps < (stufe ? 24 : 20) ? traege + 1 : 0; if (traege >= 3) { traege = 0; stil.stufe(++stufe); if (stufe > 2) groesse(); aufStufe(stufe); }
  };
  R.setAnimationLoop(ms => {
    const t = ms / 1000, d = Math.min(.1, t - lt); lt = t; fc++; if (t - ft > 1) { bps = Math.round(fc / (t - ft)); pruefeTempo(t - ft); fc = 0; ft = t; }
    for (const l of [...laufend]) { l.t = abbruch ? 1 : Math.min(1, l.t + d * 1000 * tempo / l.ms); l.f(l.t); if (l.t >= 1) { laufend.delete(l); l.r(); } }
    for (const s of schuesseln) if (besitz.some(g => g.x === s.x && g.y === s.y && g.seite)) s.o.rotation.y += d * .35;
    if (n !== nt) { n = nt > n ? Math.min(1, n + d / 1.5) : Math.max(0, n - d / 1.5); licht(); }
    { const g = cl(zoom * 1.5, .75, 1.45); for (const e of einheiten.values()) { e.anim?.(t); e.schild.scale.set(1.605 * g, .48 * g, 1); } for (const s of fahnen.children) if (s.isSprite) s.userData.bau ? s.scale.set(1.75 * g, .565 * g, 1) : s.scale.setScalar(.55 * g); }
    wb.offset.set(t * .006, t * .01); for (const m of marken.children) if (m.renderOrder === 2) m.material.opacity = .8 + Math.sin(t * 3) * .15;
    if (zoomZiel !== null) { zoom += (zoomZiel - zoom) * Math.min(1, d * 5); if (Math.abs(zoom - zoomZiel) < .005) zoomZiel = null; }
    if (fahrt) { const v = grenze(), p = fahrt.clone(); v(p); ziel.lerp(p, Math.min(1, d * 5)); if (zoomZiel === null && ziel.distanceTo(p) < .05) fahrt = null; } else if (zoomZiel !== null || ps.size > 1) grenze();
    if (schattenNeu > 0) { schattenNeu--; R.shadowMap.needsUpdate = true; }
    if (steht) return;
    if (duell.an) { duell.zeichne(t, canvas.clientWidth, canvas.clientHeight, raender()); schattenNeu = 2; return; }
    const D1 = basis * zoom, w = .92; sc.fog.near = D1 * 1.1 + 4; sc.fog.far = D1 * 1.35 + 34; cam.far = D1 * 1.6 + 40; cam.near = D1 * .1; cam.updateProjectionMatrix(); cam.position.set(ziel.x + Math.sin(dreh) * D1 * Math.cos(w), ziel.y + D1 * Math.sin(w), ziel.z + Math.cos(dreh) * D1 * Math.cos(w)); cam.lookAt(ziel);
    // Breite eines Feldes in Bildpunkten entscheidet, mit etwas Spiel gegen Hin- und Herspringen
    const feld = S3 * canvas.clientHeight / (2 * Math.tan(cam.fov * Math.PI / 360) * D1);
    if (leicht && fern !== feld < (fern ? 58 : 52)) { fern = !fern; wechsel.forEach(tausche); for (const e of einheiten.values()) e.wechsel?.forEach(tausche); }
    if (ruinen) { const von = [cam.position.x, cam.position.y, cam.position.z].map(q => q.toFixed(1)).join(); if (sichtNeu || (von !== sichtVon && fc % 5 === 0) || (laufend.size && fc % 5 === 0)) { sichtNeu = false; sichtVon = von; ruinen.sicht(wichtig(), cam.position.toArray()); } if (ruinen.schritt(d) && stil) schatten(); }
    if (stil) stil.male(sc, cam, 0, 0, canvas.clientWidth, canvas.clientHeight); else R.render(sc, cam);
  });
  licht();

  return {
    zeige, nebel, markiere, spiele, nacht, uebersicht, blicke,
    set aufTipp(f) { aufTipp = f; },
    get bps() { return bps; },
    get stufe() { return stufe; },
    set stufe(n) { if (stil?.stufe) { stil.stufe(stufe = n); groesse(); } },
    /** Kämpfe als Gegenüberstellung zeigen */
    set gross(ja) { gross = ja; },
    /** Hält das Zeichnen an, solange etwas anderes den Bildschirm füllt */
    halte(ja) { steht = ja; },
    schneller() { tempo = 2.5; }, ueberspringe() { abbruch = true; },
    /** Fertig, wenn alle bisher angeforderten Modelle geladen sind */
    bereit: () => Promise.all(Object.values(ladeCache)).finally(() => { geladen = true; }),
    /** Bildschirmpunkt der Feldmitte, für automatische Prüfungen */
    punkt(x, y) { const [a, b] = pos(x, y), v = new T.Vector3(a, bodenY(a, b), b).project(cam), r = canvas.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    weg() {
      duell.weg(); beo.disconnect(); R.setAnimationLoop(null);
      sc.traverse(o => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { for (const t of Object.values(m)) if (t?.isTexture) t.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); });
      for (const u of Object.values(U5)) u.value.dispose(); (sc.environment ?? umgebung).dispose(); stil?.weg(); asphalt?.uniforms.t_strasse.value.dispose(); R.dispose();
    },
  };
}
