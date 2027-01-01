// Weltkarte der Kampagne: eine Landmasse, aufgeteilt in Gebiete. Jede Mission besitzt eines.
// Die Grenzen entstehen aus den Orten, neue Missionen brauchen also nur einen Eintrag in ORTE.
import { tx, txIn } from './sprache.js';
import { lage, SPRENGKOPF } from './fortschritt.js';

export const BREITE = 100, HOEHE = 122, NORD = 51.75; // NORD: so weit reicht das Meer über y = 0 hinaus, ein Vielfaches von zwei Hexzeilen
/** x nach Osten, y nach Süden. vorher: wem das Gebiet vor dem Sieg gehört (B Maschinen, P Pflanzen). */
export const ORTE = {
  bunker: { x: 50, y: 111, name: tx('Der Bunker') },
  a1: { x: 41, y: 101 }, n1: { x: 14, y: 88 }, a2: { x: 42, y: 90 }, n2: { x: 58, y: 87 }, n3: { x: 87, y: 98 }, a3: { x: 74, y: 86 }, n4: { x: 65, y: 73 },
  m1: { x: 24, y: 100 }, m2: { x: 66, y: 99 }, m3: { x: 87, y: 77 }, m4: { x: 46, y: 81 }, m5: { x: 18, y: 73 },
  b1: { x: 36, y: 68 }, o2: { x: 28, y: 82 }, b2: { x: 40, y: 55 }, o1: { x: 54, y: 66 }, b3: { x: 18, y: 60 }, o3: { x: 16, y: 53 }, o4: { x: 85, y: 61, vorher: 'P' },
  c1: { x: 71, y: 46, vorher: 'P' }, c2: { x: 32, y: 37 }, c3: { x: 58, y: 47 }, p1: { x: 72, y: 31 }, p2: { x: 88, y: 53, vorher: 'P' }, p3: { x: 59, y: 36 }, p4: { x: 30, y: 25 }, p5: { x: 40.5, y: 35 },
  m6: { x: 70, y: 59, vorher: 'P' }, m7: { x: 87, y: 44, vorher: 'P' }, m8: { x: 43, y: 45 }, m9: { x: 21, y: 38 },
  // Akt 4 und 5: die Küste, das Meer und die große Insel
  s1: { x: 53, y: 17 }, s2: { x: 47, y: -4 }, t1: { x: 71, y: -5 }, s3: { x: 24, y: -5 }, t2: { x: 10, y: -17 }, s4: { x: 60, y: -16.5 }, s5: { x: 86, y: -14 }, t3: { x: 34, y: -18 },
  s6: { x: 53, y: -26 }, d1: { x: 42, y: -34 }, m10: { x: 57, y: -42 },
};
const DAMM = 'm9', KERN = 'm10';

// ---- Rauschen, überall gleich ----
const wuerfel = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const weich = t => t * t * (3 - 2 * t);
function rauschen(x, y) {
  const a = Math.floor(x), b = Math.floor(y), u = weich(x - a), v = weich(y - b), m = (p, q, t) => p + (q - p) * t;
  return m(m(wuerfel(a, b), wuerfel(a + 1, b), u), m(wuerfel(a, b + 1), wuerfel(a + 1, b + 1), u), v);
}
const wolke = (x, y, n) => { let s = 0, w = .5; for (let i = 0; i < n; i++) { s += w * rauschen(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; w /= 2; } return s; };
/** Inseln im Norden: Mitte und Halbachsen. Die erste ist die große, die letzten gehören zu keiner Mission. */
const INSELN = [[50, -35.5, 37, 13.5], [47, -4, 6.5, 5], [71, -5, 5, 4.6], [24, -5, 7.5, 5.5], [10, -17, 5.4, 5.4], [60, -16.5, 6.6, 4.6], [86, -14, 6, 5.6], [34, -18, 5.4, 4.6], [74, -16, 2.6, 2], [47, -14, 2, 2.4], [91, -2, 2.6, 2.2], [8, -4, 2.2, 2.6], [22, -17, 2, 1.8], [58, -7, 1.8, 1.6], [93, -26, 2.4, 2.8]];
const insel = (x, y) => INSELN.reduce((m, [a, b, u, v]) => Math.max(m, (1 - Math.hypot((x - a) / u, (y - b) / v)) * Math.min(1, u / 14 + .2) + (wolke(x * .2 + 31, y * .2 + 90, 3) - .44) * .45), -1);
/** Über 0 ist Land. */
export const land = (x, y) => Math.max(insel(x, y), festland(x, y) - Math.max(0, 9 + (wolke(x * .16 + 7, 3, 3) - .44) * 9 - y) * .07); // die Nordküste fällt zum Meer hin ab
const festland = (x, y) => { const a = (x - 50) / 50, b = (y - 61) / 61; return 1 - (a ** 4 + b ** 4) ** .5 - .16 + (wolke(x * .07 + 3, y * .07, 4) - .47) * .85; };
const berg = (x, y) => { const g = 1 - Math.abs(2 * wolke(x * .045 + 40, y * .045 + 8, 5) / .97 - 1); return g ** 3 * (.55 + .45 * (1 - y / HOEHE)); };
const gruen = (x, y) => Math.max(0, 1 - Math.hypot((x - 73) / 25, (y - 54) / 22)) * 1.7 + Math.max(0, wolke(x * .09, y * .09 + 70, 3) - .5) * 1.6;

// ---- Gebiete auf einem feinen Hexfeld ----
const R = 1.15, W = R * Math.sqrt(3), SPALTEN = Math.ceil(BREITE / W), ZEILEN = Math.ceil((HOEHE + NORD) / (R * 1.5));
const mitte = (q, r) => [(q + (r & 1 ? 1 : .5)) * W, r * R * 1.5 + R - NORD];
const ECKEN = [0, 1, 2, 3, 4, 5].map(i => [Math.cos(Math.PI / 3 * i - Math.PI / 6) * R, Math.sin(Math.PI / 3 * i - Math.PI / 6) * R]);
// Nachbar jenseits der Kante von Ecke i zu Ecke i+1: Ost, Südost, Südwest, West, Nordwest, Nordost
const drueben = (q, r, i) => { const u = r & 1; return [[q + 1, r], [q + u, r + 1], [q + u - 1, r + 1], [q - 1, r], [q + u - 1, r - 1], [q + u, r - 1]][i]; };
/** Teilt das Land auf: { name: [[Spalte, Zeile], …] }. */
export function gebiete(namen) {
  const wunsch = Array.from({ length: ZEILEN }, () => Array(SPALTEN).fill(null)), wem = wunsch.map(z => [...z]), felder = Object.fromEntries(namen.map(n => [n, []]));
  for (let r = 0; r < ZEILEN; r++) for (let q = 0; q < SPALTEN; q++) {
    const [x, y] = mitte(q, r); if (land(x, y) <= 0) continue;
    const kand = namen.filter(n => (ORTE[n].y < 2.5) === (y < 2.5)), zug = y < 2.5 ? 5 : 17, X = x + (wolke(x * .11, y * .11, 3) - .44) * zug, Y = y + (wolke(x * .11 + 50, y * .11, 3) - .44) * zug;
    if (!kand.length) continue;
    const n = kand.reduce((a, b) => ((ORTE[b].x - X) ** 2 + (ORTE[b].y - Y) ** 2 < (ORTE[a].x - X) ** 2 + (ORTE[a].y - Y) ** 2 ? b : a));
    wunsch[r][q] = n;
  }
  // Vom Ort aus füllen, damit kein Gebiet zerreißt. Abgetrennte Stücke fallen an die Nachbarn, Inseln bleiben frei.
  const fuelle = (offen, nimmt) => { while (offen.length) { const [q, r, n] = offen.shift(); if (wem[r]?.[q] !== null || !wunsch[r][q] || !nimmt(q, r, n)) continue; wem[r][q] = n; felder[n].push([q, r]); for (let i = 0; i < 6; i++) offen.push([...drueben(q, r, i), n]); } };
  const start = n => { let b = null, w = Infinity; for (let r = 0; r < ZEILEN; r++) for (let q = 0; q < SPALTEN; q++) { const [x, y] = mitte(q, r), d = Math.hypot(x - ORTE[n].x, y - ORTE[n].y); if (wunsch[r][q] === n && d < w) { w = d; b = [q, r, n]; } } return b; };
  fuelle(namen.map(start).filter(Boolean), (q, r, n) => wunsch[r][q] === n);
  const rand = []; for (let r = 0; r < ZEILEN; r++) for (let q = 0; q < SPALTEN; q++) if (wem[r][q]) for (let i = 0; i < 6; i++) rand.push([...drueben(q, r, i), wem[r][q]]);
  fuelle(rand, () => true);
  return { wem, felder };
}

/** Besitzer aller Gebiete: A erobert, B Maschinen, P Pflanzen. */
export const besitz = (k, M) => Object.fromEntries([['bunker', 'A'], ...M.filter(m => ORTE[m.datei]).map(m => [m.datei, k.erledigt.includes(m.datei) ? 'A' : ORTE[m.datei].vorher ?? 'B'])]);

// ---- Bild ----
const mische = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
const F = 7;
export const RELIEF = { w: BREITE * F, h: Math.round((HOEHE + NORD) * F), stand: 'ff70ee80503f' };
/** Rechnet Meer, Küste, Berge und Wälder als RGBA-Punkte. Auf alten Handys dauert das Sekunden, darum liegt das Ergebnis als bilder/weltkarte.webp bei (werkzeuge/relief.mjs). */
export function reliefPunkte() {
  const { w, h } = RELIEF, aus = new Uint8ClampedArray(w * h * 4), H = new Float32Array(w * h), L = new Float32Array(w * h);
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) { const x = k / F, y = j / F - NORD, l = L[i] = land(x, y); H[i] = l > 0 ? Math.min(1, l * 5) * (.12 + berg(x, y)) : 0; }
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) {
    const x = k / F, y = j / F - NORD, l = L[i]; let f;
    if (l <= 0) f = mische([62, 104, 116], [17, 34, 44], -l * 4.5);
    else {
      const e = H[i], dx = H[k < w - 1 ? i + 1 : i] - H[k ? i - 1 : i], dy = H[j < h - 1 ? i + w : i] - H[j ? i - w : i];
      f = mische([186, 152, 98], [122, 98, 70], e * 2.2); f = mische(f, [70, 96, 48], gruen(x, y) * (1 - e * 1.4)); f = mische(f, [150, 146, 140], (e - .42) * 4); f = mische(f, [236, 236, 232], (e - .72) * 6);
      f = mische(f, [74, 66, 62], Math.min(.5, (34 - y) / 70)); const s = Math.max(.42, Math.min(1.5, 1 - (dx + dy) * 11)); f = f.map(v => v * s); if (l < .02) f = mische([214, 192, 146], f, l * 50);
    }
    aus.set([f[0], f[1], f[2], 255], i * 4);
  }
  return aus;
}
let relief = null; // Bild oder, wenn es fehlt, die selbst gerechnete Leinwand
const ladeRelief = () => (relief ??= new Promise((gut, schlecht) => { const b = new Image(); b.onload = () => gut(b); b.onerror = schlecht; b.src = new URL('../bilder/weltkarte.webp', import.meta.url).href; })
  .catch(() => { const c = document.createElement('canvas'); c.width = RELIEF.w; c.height = RELIEF.h; c.getContext('2d').putImageData(new ImageData(reliefPunkte(), RELIEF.w, RELIEF.h), 0, 0); return c; }));
if (typeof Image !== 'undefined') ladeRelief(); // gleich beim Start, dann ist es beim Öffnen der Karte da
let aufteilung = null; // die Gebiete ändern sich in einer Sitzung nicht

const NS = 'http://www.w3.org/2000/svg';
const neu = (art, mehr, eltern) => { const e = document.createElementNS(NS, art); for (const [n, v] of Object.entries(mehr)) e.setAttribute(n, v); eltern?.append(e); return e; };
const NARBE = { festung: tx('Krater'), lager: tx('verstrahlt') };
/** Wo der Sprengkopf gezündet hat, bleibt die Gegend gezeichnet: an der Festung ein Krater, im eigenen Lager verbranntes, verstrahltes Land. */
function zeichneNarbe(s, wo, felder, gebiet) {
  gebiet.classList.add(wo === 'festung' ? 'krater' : 'verstrahlt');
  const g = neu('g', { class: `narbe ${wo}` }, s), o = ORTE[SPRENGKOPF];
  for (const [a, b] of felder) { const w = wuerfel(a + 3, b + 11), [x, y] = mitte(a, b); if (w < (wo === 'festung' ? .3 : .55)) neu('circle', { cx: (x + w).toFixed(1), cy: y.toFixed(1), r: (.25 + w * .7).toFixed(2), class: 'fleck' }, g); }
  if (wo === 'festung') {
    for (let i = 0; i < 14; i++) { const w = i / 14 * Math.PI * 2, r = 6.3 + wuerfel(i, 5) * 3; neu('path', { d: `M${(o.x + Math.cos(w) * 4.6).toFixed(1)} ${(o.y + Math.sin(w) * 3.7).toFixed(1)}L${(o.x + Math.cos(w) * r).toFixed(1)} ${(o.y + Math.sin(w) * r * .8).toFixed(1)}`, class: 'strahl' }, g); }
    neu('ellipse', { cx: o.x, cy: o.y, rx: 5.1, ry: 4.1, class: 'wall' }, g); neu('ellipse', { cx: o.x, cy: o.y + .3, rx: 4.1, ry: 3.2, class: 'grund' }, g);
  } else for (const r of [4.4, 6.2]) neu('ellipse', { cx: o.x, cy: o.y, rx: r, ry: r * .85, class: 'ring' }, g);
  return g;
}
/** Platz für den Namen eines Orts: darunter, sonst darüber oder seitlich versetzt, damit er keine Marke der Nachbarn verdeckt. */
export function namensplatz(n, text, namen) {
  const o = ORTE[n], halb = text.length * 1.1, andere = namen.filter(m => m !== n).map(m => ORTE[m]);
  const frei = (dx, dy) => o.x + dx - halb > 0 && o.x + dx + halb < BREITE && andere.every(a => Math.abs(a.x - o.x - dx) > halb + 3.2 || Math.abs(a.y - o.y - dy + 1.3) > 4.8);
  for (const weg of [0, 3, 6, 9, 12, 15]) for (const y of [6.9, -4.3]) for (const x of [weg, -weg]) if (weg < halb && frei(x, y)) return { x, y };
  return { x: 0, y: 6.9 };
}
/** Baut die Karte. frisch ist ein gerade erobertes Gebiet, das sichtbar die Farbe wechselt. */
export function weltkarte(k, M, { frisch = null, gewaehlt = null, laeuft = null, tippe }) {
  const da = M.filter(m => ORTE[m.datei]), namen = ['bunker', ...da.map(m => m.datei)], { wem, felder } = (aufteilung ??= gebiete(namen)), jetzt = besitz(k, M), vor = { ...jetzt };
  if (frisch && ORTE[frisch]) vor[frisch] = ORTE[frisch].vorher ?? 'B';
  const d = document.createElement('div'); d.className = 'welt'; const c = document.createElement('canvas'); c.width = RELIEF.w; c.height = RELIEF.h; ladeRelief().then(q => c.getContext('2d').drawImage(q, 0, 0));
  const s = neu('svg', { viewBox: `0 ${-NORD} ${BREITE} ${HOEHE + NORD}`, role: 'group', 'aria-label': tx('Weltkarte') }); d.append(c, s);
  const zustand = n => (n === 'bunker' ? 'erledigt' : lage(k, M.find(m => m.datei === n), M, laeuft)), P = {};
  for (const n of namen) {
    const zug = felder[n].map(([a, b]) => { const [x, y] = mitte(a, b); return 'M' + ECKEN.map(([u, v]) => `${(x + u * 1.02).toFixed(2)} ${(y + v * 1.02).toFixed(2)}`).join('L') + 'Z'; }).join('');
    P[n] = neu('path', { d: zug, class: `gebiet ${vor[n]} ${zustand(n)}${n === gewaehlt ? ' gewaehlt' : ''}`, 'data-ort': n }, s); P[n].onclick = () => tippe(n);
  }
  // Grenzen: dünn zwischen gleichen Besitzern, kräftig an der Front
  const narbe = k.sprengkopf && P[SPRENGKOPF] ? zeichneNarbe(s, k.sprengkopf, felder[SPRENGKOPF], P[SPRENGKOPF]) : null; // bleibt, auch wenn die Gegend den Besitzer wechselt
  const grenzen = neu('g', { class: 'grenzen' }, s);
  const ziehe = B => {
    let duenn = '', front = '';
    for (let r = 0; r < ZEILEN; r++) for (let a = 0; a < SPALTEN; a++) for (let i = 0; i < 3; i++) {
      const n = wem[r][a], [u, v] = drueben(a, r, i), o = wem[v]?.[u]; if (!n || !o || n === o) continue;
      const [x, y] = mitte(a, r), e = ECKEN[i], f = ECKEN[(i + 1) % 6], t = `M${(x + e[0]).toFixed(2)} ${(y + e[1]).toFixed(2)}L${(x + f[0]).toFixed(2)} ${(y + f[1]).toFixed(2)}`;
      if ((B[n] === 'A') !== (B[o] === 'A')) front += t; else duenn += t;
    }
    grenzen.replaceChildren(); neu('path', { d: duenn, class: 'duenn' }, grenzen); neu('path', { d: front, class: 'front' }, grenzen);
  };
  ziehe(vor);
  neu('path', { d: 'M31 14Q24 24 21 33', class: 'fluss' }, s); // staut sich am Damm
  if (k.erledigt.includes(DAMM)) neu('path', { d: 'M21 34C27 35 29 41 28 47C27 54 31 58 27 62C22 65 16 60 16 54C16 48 13 41 16 37Z', class: 'see' }, s);
  else neu('path', { d: 'M21 38Q28 47 23 56T27 66', class: 'bett' }, s);
  // Lichter der Maschinen. Nach dem Finale bleibt es im Norden dunkel.
  const licht = {}; for (const n of namen) if (!(narbe && n === SPRENGKOPF) && (vor[n] === 'B' && !k.erledigt.includes(KERN) || n === frisch && vor[n] === 'B')) {
    licht[n] = neu('g', { class: 'lichter' }, s); for (const [a, b] of felder[n]) if (wuerfel(a + 7, b + 3) < .07) { const [x, y] = mitte(a, b); neu('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: .42 }, licht[n]); }
  }
  for (const n of namen) {
    const o = ORTE[n], z = zustand(n), m = M.find(m => m.datei === n), t = neu('g', { class: `ort ${z}${m?.neben ? ' neben' : ''}`, transform: `translate(${o.x} ${o.y})`, role: 'button', tabindex: 0, 'aria-label': n === 'bunker' ? o.name : z === 'gesperrt' ? tx('Unbekanntes Gebiet') : `${m.name}, ${txIn('Lage', z)}${n === SPRENGKOPF && k.sprengkopf ? `, ${NARBE[k.sprengkopf]}` : ''}` }, s);
    if (z === 'offen') neu('circle', { r: 4, class: 'puls' }, t);
    neu('circle', { r: 6, class: 'griff' }, t); neu(m?.neben ? 'rect' : 'circle', m?.neben ? { x: -2.4, y: -2.4, width: 4.8, height: 4.8, transform: 'rotate(45)', class: 'knopf' } : { r: n === 'bunker' ? 3.2 : 2.9, class: 'knopf' }, t);
    neu('text', { y: 1.35, class: 'zeichen' }, t).textContent = n === 'bunker' ? '▲' : z === 'erledigt' ? '✓' : z === 'offen' ? '★' : z === 'verloren' ? '✕' : '?';
    if (z !== 'gesperrt') neu('text', { ...namensplatz(n, o.name ?? m.name, namen), class: 'name' }, t).textContent = o.name ?? m.name;
    t.dataset.ort = n;
    t.onclick = () => tippe(n); t.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tippe(n); } };
  }
  if (frisch && P[frisch]) setTimeout(() => { P[frisch].classList.remove(vor[frisch]); P[frisch].classList.add('A', 'frisch'); licht[frisch]?.classList.add('aus'); ziehe(jetzt); }, 700);
  // Nur der gewählte Ort trägt seinen Namen, sonst überdecken sich die Schriften.
  d.waehle = n => {
    for (const [o, e] of Object.entries(P)) e.classList.toggle('gewaehlt', o === n);
    for (const e of s.querySelectorAll('.ort')) e.classList.toggle('gewaehlt', e.dataset.ort === n);
  };
  return d;
}
