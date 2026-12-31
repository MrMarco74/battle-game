// Gegenüberstellung im Stil „Retro 2D“: zwei Schirme im Blech, darin Schütze und Ziel von der Seite in ihrem Gelände, als Trupp
// aus bis zu fünf Figuren. Gleiche Schnittstelle und gleicher Ablauf wie ansicht/gegenueber.js, aber ohne 3D.
// Die Bilder (duell.png) blicken nach rechts, für die rechte Seite werden sie gespiegelt.
import { tx } from '../../../app/sprache.js';
import { schussKlang, trefferKlang, endeKlang } from '../../klang.js';
import { Flaeche, ladeTafel, LUT, NR, SCHWARZ, HELL, GLANZ, LEER } from './bild.js';
import { feuer, rauch, truemmer, blitz, GESCHOSS, WEISS, STAUB, GIFT, HELLRAUCH } from './wirkung.js';
import { platte, schirm, rahmen } from './pult.js';

const EINZELN = new Set(['herz', 'landkreuzer', 'schreiter', 'urbaum']), hell = n => n + 128, S = NR.stahl, G = NR.gras, E = NR.erde, N = NR.beton, W = NR.wasser;
/** Ein Fünftel der Lebenspunkte je Figur, aufgerundet: Wer noch lebt, zeigt mindestens eine. */
export const figuren = (lp, einzeln = false) => (einzeln ? Math.min(1, Math.ceil(lp / 100)) : Math.ceil(Math.max(0, lp) / 20));
const PLATZ = [[.64, .62], [.42, .34], [.38, .92], [.2, .6], [.15, .16]]; // Anteil der Breite von außen, Tiefe von hinten nach vorn; vorn zuerst
const FUSS = new Set(['kundschafter', 'pionier', 'sturm']), PFLANZEN = new Set(['ranke', 'roller', 'pflanze', 'sporen', 'peitsche', 'samen', 'herz', 'urbaum']);
const BAU = { hq: 'bunker', fabrik: 'fabrik', mine: 'mine', labor: 'ruine', bunker: 'stellung', zentrum: 'zentrum', ruestungswerk: 'ruestungswerk', kernschmiede: 'kernschmiede', mutterbaum: 'mutterbaum', festung: 'festung', hafen: 'hafen_0' };
const LAGERFARBE = { A: NR.blau, B: NR.rot, F: NR.freund };

const zu = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const rausch = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (zu(i, j) * (1 - a) + zu(i + 1, j) * a) * (1 - b) + (zu(i, j + 1) * (1 - a) + zu(i + 1, j + 1) * a) * b; };
const RASTER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
/** Farbe aus einer Reihe, Zwischenwerte gerastert */
const misch = (r, v, x, y) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v + RASTER[(y & 3) * 4 + (x & 3)])))];

/** Dieselbe Tafel nach links blickend */
function spiegle(T) {
  const p = new Uint8Array(T.p.length); for (let y = 0; y < T.h; y++) for (let x = 0, i = y * T.w; x < T.w; x++) p[i + T.w - 1 - x] = T.p[i + x];
  return { ...T, p, orte: Object.fromEntries(Object.entries(T.orte).map(([k, [x, y, w, h, ax, ay]]) => [k, [T.w - x - w, y, w, h, w - 1 - ax, ay]])) };
}
let laden = null; export const holeDuell = () => (laden ??= ladeTafel('duell').then(T => [T, spiegle(T)]).catch(e => { laden = null; throw e; }));

/** Himmel, ferne Hügel, Boden und Kulisse passend zum Feld. Ergebnis: { F, hor, nass } */
function kulisse(T, w, h, { feld, bau, gruen, seite, keim }) {
  const F = new Flaeche(w, h), nass = '~MN'.includes(feld), hor = Math.round(h * (nass ? .4 : .44)), r = i => zu(keim + i * 1.7, i + keim * .3);
  const himmel = [W[3], W[4], W[5], W[6], E[7]];
  for (let y = 0; y < hor; y++) for (let x = 0; x < w; x++) { const wolke = rausch(x / 34 + keim, y / 7 + keim) + .5 * rausch(x / 11, y / 3 + keim); F.p[y * w + x] = wolke > 1.08 && y < hor * .8 ? misch([W[5], W[6], HELL], (wolke - 1.02) * 7, x, y) : misch(himmel, .3 + y / hor * 3.6, x, y); }
  const kette = (hoch, weit, farben, k) => { for (let x = 0; x < w; x++) { const t = Math.round(hor - hoch * (.35 + rausch(x / weit + k, k) * .8 + rausch(x / weit * 3 + k, k + 4) * .3)); for (let y = Math.max(0, t); y < hor; y++) F.p[y * w + x] = y === t ? farben[2] : misch(farben, rausch(x / 5 + k, (y - t) / 5) * 1.6, x, y); } };
  if (!nass || keim % 3 < 1) kette(hor * .34, 40, [W[3], W[4], W[4]], keim);
  if (feld === 'G') { kette(hor * .62, 26, [N[1], N[2], N[4]], keim + 9); kette(hor * .34, 17, [N[0], N[2], N[3]], keim + 5); } else if (!nass && !'SA'.includes(feld)) kette(hor * .16, 22, feld === 'V' ? [NR.violett[0], NR.violett[1], NR.violett[1]] : gruen || feld === 'W' ? [NR.wald[1], NR.wald[2], NR.wald[3]] : [E[2], G[2], G[3]], keim + 5); else if ('SA'.includes(feld)) kette(hor * .16, 46, [E[4], E[5], E[6]], keim + 5);
  const GRAS = gruen ? G : [G[0], G[1], E[2], G[3], G[4], E[5], E[6]], [reihe, grund, hub] = { E: [GRAS, 3.2, 2.2], W: [[NR.wald[1], NR.wald[2], G[1], G[2], G[3]], 1.8, 2.4], H: [E, 3, 2], G: [N, 2.3, 2.6], S: [E, 5, 2.2], A: [E, 5.2, 2], V: [[NR.violett[0], NR.violett[1], E[1], NR.violett[2], NR.pflanze[1]], 1, 3], R: [[N[0], N[1], E[2], N[2], N[3]], 1.2, 2.8], T: [[N[0], N[1], E[2], N[2], N[3]], 1, 3], P: [GRAS, 3, 2], K: [E, 1.6, 2.6] }[feld] ?? [W, 2.2, 1.6];
  for (let y = hor; y < h; y++) { // je weiter vorn, desto gröber die Flecken
    const d = (y - hor) / (h - hor), k = 1 / (d + .12);
    for (let x = 0; x < w; x++) {
      const u = (x - w / 2) * k * .055 + keim * 7, v = k * 2.4 + keim;
      if (nass) { const q = rausch(u * .55, v * 5) + .5 * rausch(u * 1.7, v * 11); F.p[y * w + x] = q > 1.06 ? GLANZ[(x >> 3) + y & 1 ? 0 : 1] : q < .42 ? W[1] : misch(W, 3.4 - d * 1.7 + q * .5, x, y); continue; }
      const q = rausch(u, v) * .6 + rausch(u * 3.1, v * 3) * .3 + zu(x, y) * .16; F.p[y * w + x] = misch(reihe, grund - .55 + (q - .5) * hub + (1 - d) * .5, x, y);
    }
  }
  if (feld === 'P') for (let y = hor + ((h - hor) * .3 | 0), b = hor + ((h - hor) * .74 | 0), a = y; y < b; y++) for (let x = 0; x < w; x++) { const m = (a + b) >> 1, rand = y - a < 2 || b - y < 3; F.p[y * w + x] = rand ? N[y - a < 2 ? 3 : 1] : (y === m || y === m + 1) && ((x + keim * 9) % 34) < 17 ? N[4] : misch(S, 2.7 + rausch(x / 9, y / 3) * .8, x, y); }
  const stelle = (n, x, y, lut = null) => { const o = T.orte[n]; if (!o) return; schatten(F, x, y, o[2] * .46, o[2] * .1); F.setze(T, n, x, y, { lut }); };
  const reihen = (namen, zahl, von, bis) => { const L = Array.from({ length: zahl }, (_, i) => [namen[r(i + von) * namen.length | 0], (i + .15 + r(i + 20 + von) * .7) / zahl * w, hor + von + (bis - von) * r(i + 40)]); L.sort((a, b) => a[2] - b[2]).forEach(([n, x, y]) => stelle(n, Math.round(x), Math.round(y), y < hor + 5 ? LUT.matt : null)); }, tiefe = h - hor;
  if (feld === 'W') { reihen(gruen ? ['laubbaum', 'laubbaum2', 'kiefer'] : ['kiefer', 'kiefer2', 'laubbaum2', 'kiefer'], Math.ceil(w / 26), 1, 5); reihen(gruen ? ['laubbaum', 'laubbaum2'] : ['kiefer', 'kiefer2', 'laubbaum'], Math.ceil(w / 48), 7, tiefe * .16); reihen(['busch'], 4, tiefe * .14, tiefe * .24); }
  else if ('EHP'.includes(feld)) { reihen(gruen ? ['laubbaum', 'laubbaum2', 'busch'] : ['kiefer', 'totbaum', 'busch', 'laubbaum2'], 3, 2, tiefe * .1); reihen([gruen ? 'busch' : 'trockenbusch'], 4, 4, tiefe * .2); }
  else if (feld === 'G') { reihen(['felsnadel', 'fels'], 4, 1, 8); reihen(['fels', 'felsplatte'], 2, 10, tiefe * .2); }
  else if (feld === 'R') { reihen(['ruinen_0', 'ruinen_1', 'ruinen_3', 'ruinen_4'], Math.ceil(w / 66), 2, 9); reihen(['trockenbusch', 'busch'], 3, 8, tiefe * .2); }
  else if ('TK'.includes(feld)) { reihen(['ruinen_4', 'ruinen_3', 'felsplatte'], 2, 2, 7); reihen(['felsplatte', 'totbaum'], 2, 6, tiefe * .15); }
  else if ('SA'.includes(feld)) reihen(['felsplatte', 'trockenbusch', 'trockenbusch', 'totbaum'], 4, 3, tiefe * .18);
  else if (feld === 'V') { reihen(['totbaum', 'pilze'], 4, 2, 8); reihen(['pilze'], 3, 8, tiefe * .2); }
  if (BAU[bau]) stelle(BAU[bau], Math.round(w * (seite ? .66 : .34)), Math.round(hor + tiefe * .13));
  return { F, hor, nass };
}
function schatten(F, x, y, a, b) { a = Math.max(3, a); b = Math.max(2, b); for (let j = -Math.ceil(b); j <= b; j++) { const r = a * Math.sqrt(Math.max(0, 1 - (j / b) ** 2)) | 0, Y = y + j; if (Y < 0 || Y >= F.h) continue; for (let i = -r; i <= r; i++) { const X = Math.round(x) + i; if (X >= 0 && X < F.w && (Math.abs(i) < r - 3 || i + j & 1)) { const q = Y * F.w + X; F.p[q] = LUT.schatten[F.p[q]]; } } } }

/** werkzeug: { eltern, pal() liefert die Farbtafel, dauer(ms, f), ton, lack(u), flug, gruen, raender(), dpr() } */
export function macheDuell({ eltern, pal, dauer, ton, lack, flug, gruen, raender }) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { alpha: false }); canvas.className = 'duell'; canvas.hidden = true; canvas.setAttribute('aria-hidden', 'true'); Object.assign(canvas.style, { position: 'absolute', imageRendering: 'pixelated', pointerEvents: 'none' }); eltern.append(canvas);
  let TT = null, an = false, paar = '', H = [], F = null, blechbild = null, bild = null, bits = null, art = '', z = 1; const muendungen = new Map();
  /** Spitze des Rohrs: der äußerste Punkt im oberen Teil des Bildes, gemessen vom Fußpunkt (Blick nach rechts) */
  const muendung = typ => { let m = muendungen.get(typ); if (m) return m; const T = TT[0], [sx, sy, w, h, ax, ay] = T.orte[typ] ?? [0, 0, 40, 40, 20, 38]; m = [w - ax, Math.round(h * .5) - ay]; suche: for (let x = w - 1; x > w * .55; x--) for (let y = 0; y < h * .7; y++) if (T.p[(sy + y) * T.w + sx + x] < LEER) { m = [x - ax, y - ay]; break suche; } muendungen.set(typ, m); return m; };

  function masse() {
    const b = eltern.getBoundingClientRect(), r = raender(), dpr = devicePixelRatio || 1, breit = b.width, hoch = Math.max(120, b.height - r.oben - r.unten), a = [breit, hoch, r.oben, dpr].join(); if (a === art) return; art = a;
    const quer = breit > hoch * 1.15; z = Math.max(1, Math.floor(Math.min((quer ? breit / 2 : breit) * dpr / 226, (quer ? hoch : hoch / 2) * dpr / 176))); const w = Math.ceil(breit * dpr / z), h = Math.ceil(hoch * dpr / z);
    canvas.width = w; canvas.height = h; Object.assign(canvas.style, { left: 0, top: `${r.oben}px`, width: `${w * z / dpr}px`, height: `${h * z / dpr}px` }); F = new Flaeche(w, h); blechbild = null; bild = g.createImageData(w, h); bits = new Uint32Array(bild.data.buffer);
    const hw = quer ? w >> 1 : w, hh = quer ? h : h >> 1; H.forEach((q, i) => { q.px = quer ? i * hw : 0; q.py = quer ? 0 : i * hh; q.pw = hw; q.ph = hh; q.F = new Flaeche(hw - 20, hh - 56); q.grund = null; });
  }
  function legeBlech() {
    blechbild = new Flaeche(F.w, F.h); H.forEach((q, i) => {
      const B = blechbild, { px, py, pw, ph, u } = q, R = LAGERFARBE[u.lager] ?? N, y = py + ph - 40, x = px + 10, w = pw - 20; platte(B, px, py, pw, ph, 5 + i); schirm(B, x, py + 10, q.F.w, q.F.h);
      rahmen(B, x - 1, y - 1, w + 2, 32, N[0], N[4]); B.kasten(x, y, w, 30, S[0]); for (let k = 0; k < 30; k += 2) B.kasten(x, y + k, w, 1, S[1]); B.kasten(x, y, 3, 30, hell(R[2])); B.kasten(x, y, 1, 30, hell(R[3]));
      const passt = (t, platz) => { while (t.length > 2 && new Flaeche(1, 1).text(-99, -99, t, 0, { umriss: null }) > platz) t = t.slice(0, -1); return t; };
      B.text(x + 8, y + 3, passt(u.name.toUpperCase(), w - 52), hell(HELL), { links: true, umriss: null }); const t = tx`${Math.max(0, u.lp)} LP`; B.text(x + w - 4 - t.length * 6, y + 3, t, u.lp < 35 ? hell(NR.rot[4]) : hell(NR.gelb[1]), { links: true, umriss: null });
      const n = Math.floor((w - 12) / 5), v = Math.max(u.lp > 0 ? 1 : 0, Math.round(n * u.lp / 100)); for (let k = 0; k < n; k++) { B.kasten(x + 8 + k * 5, y + 13, 4, 5, k < v ? hell(R[2]) : S[2]); if (k < v) B.kasten(x + 8 + k * 5, y + 13, 4, 1, hell(R[3])); }
      B.text(x + 8, y + 21, passt(u.zusatz ?? '', w - 14), hell(G[6]), { links: true, umriss: null });
      if (q.schuetze) { B.kasten(px + pw - 9, py + ph - 26, 5, 5, SCHWARZ); B.kasten(px + pw - 8, py + ph - 25, 3, 3, hell(NR.rot[3])); }
    });
  }
  const ort = (q, [a, b]) => { const w = q.F.w, h = q.F.h, t = h - q.k.hor, x = a * w; return [Math.round(q.dir > 0 ? x : w - x), Math.round(q.k.hor + t * (.2 + b * .68))]; };
  function trupp(q, u) {
    q.u = u; q.k = q.k ?? null; const einzeln = EINZELN.has(u.typ), n = figuren(u.lp, einzeln); q.reste = []; q.wirkungen = new Set(); q.schub = 0; q.zitter = 0;
    q.L = Array.from({ length: n }, (_, i) => ({ platz: einzeln ? [.5, .6] : PLATZ[i], x: 0, y: 0, dx: 0, sink: 0, i }));
  }
  function lege(q, i) { const u = q.u, a = [u.feld, u.bau, q.F.w, q.F.h].join(); if (q.grund !== a) { q.grund = a; q.k = kulisse(TT[0], q.F.w, q.F.h, { feld: u.feld, bau: u.bau, gruen, seite: i, keim: 3 + u.feld.charCodeAt(0) % 11 + i * 5 }); } for (const f of [...q.L, ...q.reste]) [f.x, f.y] = ort(q, f.platz); }

  function maleFigur(q, f, uhr) {
    const { F, dir, u, k } = q, T = TT[dir > 0 ? 0 : 1], o = T.orte[u.typ]; if (!o) return; const hoch = flug[u.typ] ? Math.round(k.hor * .3 + 22) : 0, wipp = hoch ? Math.round(Math.sin(uhr / 300 + f.i * 2) * 2) : k.nass ? Math.round(Math.sin(uhr / 420 + f.i * 1.7)) : 0;
    const x = Math.round(f.x + dir * (f.dx + q.schub) + (q.zitter ? Math.sin(uhr / 14 + f.i * 2) * 3 * q.zitter : 0)), y = f.y + wipp, m = { lack: lack(u.wer) };
    if (!k.nass || hoch) schatten(F, x, f.y, o[2] * .45, o[2] * .09);
    if (f.brand) { verkohlt(F, T, o, x, y, f.i); for (let i = 0; i < 2; i++) feuer(F, x + (zu(f.i, i) - .5) * o[2] * .5, y - o[3] * .3 - i * 2, 6 + Math.sin(uhr / 70 + i * 2 + f.i) * 1.6, .16 + .12 * zu(uhr / 90 | 0, i), f.i + i + (uhr / 110 | 0)); const t = (uhr / 1500 + f.i * .37) % 1; for (const q of [t, (t + .5) % 1]) rauch(F, x + q * 14, y - o[3] * .4 - q * 46, 5 + q * 9, q, undefined, f.i + (q === t ? 0 : 7)); return; }
    if (u.tief) { const s = Math.round(o[3] * .5); F.setze(T, u.typ, x, y + s - 4, { ...m, bis: s }); gischt(F, x, y - 4, o[2] * .3, uhr); return; }
    if (k.nass && !hoch) { const s = Math.round(o[3] * f.sink) + 3; F.setze(T, u.typ, x, y + s, { ...m, bis: o[5] - s + 2 }); gischt(F, x, y + 1, o[2] * .5, uhr); return; }
    F.setze(T, u.typ, x, y - hoch, m); const weg = q.schub + f.dx; if (!hoch && Math.abs(weg) > .6 && ROLLT[u.typ]) rolle(F, T, o, x, y, weg * dir, ROLLT[u.typ]);
    if (hoch && ROTOR[u.typ]) { const [n, b, dy] = ROTOR[u.typ], s = Math.sin(uhr / 26 + f.i); for (let i = -b; i <= b; i++) if ((i + (uhr >> 5)) % n) F.punkt(x + Math.round(i * (.55 + .45 * Math.abs(s))), y - hoch - o[5] + dy, S[5]); }
  }
  /** Laufende Ketten und Räder. Kette: helle Glieder auf den dunklen Punkten des Fahrwerks, unten stehen sie zum Boden still, oben laufen sie vor. Räder: umlaufendes Speichenkreuz. */
  function rolle(F, T, [sx, sy, w, h, ax, ay], x, y, weg, lauf) {
    if (Array.isArray(lauf)) { for (const [a, b, r] of lauf) for (let s = 0; s < 3; s++) { const v = weg / r + s * Math.PI / 3, X = x - ax + (T === TT[0] ? a : w - 1 - a), Y = y - ay + b; for (let k = 2 - r; k <= r - 2; k++) F.punkt(Math.round(X + Math.cos(v) * k), Math.round(Y + Math.sin(v) * k), S[Math.abs(k) < 2 ? 5 : 1]); } return; }
    for (let j = h * lauf | 0; j < h; j++) for (let i = 0; i < w; i++) { const c = T.p[(sy + j) * T.w + sx + i], k = i + (j / h > (lauf + 1) / 2 ? weg : -weg); if (DUNKEL.has(c) && ((Math.round(k) % 6) + 6) % 6 < 2) F.punkt(x - ax + i, y - ay + j, S[c === SCHWARZ ? 3 : 5]); }
  }
  /** Ausgebranntes Wrack: dasselbe Bild auf halbe Höhe zusammengesackt, zackig und rußig */
  function verkohlt(F, T, [sx, sy, w, h, ax, ay], x, y, k) { for (let i = 0; i < w; i++) { const weg = h * (.12 + .3 * rausch(i / 5 + k * 9, k)); for (let j = Math.ceil(weg); j < h; j++) { const c = T.p[(sy + j) * T.w + sx + i], Y = Math.round(y - (ay - j) * .55); if (c < LEER - 2) F.punkt(x - ax + i, Y, zu(i >> 1, j + k) > .93 ? E[2] : BRAND[c]); } } }
  const gischt = (F, x, y, r, uhr) => { for (let i = -r | 0; i <= r; i++) if (zu(i, (uhr / 180 | 0) + r) > .35) F.punkt(x + i, y + (zu(i, uhr / 260 | 0) * 3 | 0), W[zu(i, 3) > .5 ? 6 : 5]); };

  function male(uhr) {
    if (!an) return; masse(); if (!blechbild) legeBlech(); F.p.set(blechbild.p);
    H.forEach((q, i) => { lege(q, i); const f = q.F; f.p.set(q.k.F.p); for (const e of [...q.reste, ...q.L].sort((a, b) => a.y - b.y)) maleFigur(q, e, uhr); for (const w of q.wirkungen) w(f); if (q.grell > 0) for (let j = 0; j < f.p.length; j++) if ((j + (j / f.w | 0)) & 1) f.p[j] = HELL; for (let y = 0; y < f.h; y++) F.p.set(f.p.subarray(y * f.w, (y + 1) * f.w), (q.py + 10 + y) * F.w + q.px + 10); });
    const P = pal(); for (let i = 0; i < F.p.length; i++) bits[i] = P[F.p[i]]; g.putImageData(bild, 0, 0);
  }

  // ---- Wirkungen in einer Hälfte ----
  const wirke = async (q, ms, tu) => { let t = 0; const w = f => tu(f, t); q.wirkungen.add(w); await dauer(ms, v => { t = v; }); q.wirkungen.delete(w); };
  let keim = 1; const knall = (q, x, y, r, ms = 420) => { const k = keim++; return wirke(q, ms, (f, t) => feuer(f, x, y, r, t, k)); }, schrott = (q, x, y, m, weit = 44) => { const k = keim++; return wirke(q, 900, (f, t) => truemmer(f, x, y, t, k, m, weit)); };
  const wolke = (q, x, y, r, ms, farben, steig = 24) => { const k = keim++; return wirke(q, ms, (f, t) => (farben || t > .12) && rauch(f, x + t * 8, y - t * steig, r * (.5 + t * .7), t, farben, k)); };
  const schlaf = ms => dauer(ms, () => {}), koerper = (q, f) => { const o = TT[0].orte[q.u.typ] ?? [0, 0, 40, 40], h = flug[q.u.typ] ? q.k.hor * .3 + 22 : 0; return [f.x, f.y - h - (q.u.tief ? 6 : o[3] * .45), o[2], o[3]]; };
  async function stirb(q, f) {
    q.L.splice(q.L.indexOf(f), 1); const [x, y, w, h] = koerper(q, f), klein = FUSS.has(q.u.typ) || PFLANZEN.has(q.u.typ), luft = !!flug[q.u.typ]; knall(q, x, y, klein ? 18 : w * .42, 700); schrott(q, x, y, klein ? 12 : 26); for (let i = 0; i < 4; i++) { knall(q, x + (Math.random() - .5) * w * .6, y + (Math.random() - .5) * h * .5, 12, 380 + i * 90); wolke(q, x + (Math.random() - .5) * w * .6, y - 4, 12 + Math.random() * 7, 1100 + i * 260, PFLANZEN.has(q.u.typ) ? GIFT : undefined, 46); }
    if (q.k.nass && !luft) { q.reste.push(f); await dauer(900, t => { f.sink = t * .9; }); q.reste.splice(q.reste.indexOf(f), 1); } else if (!klein && !luft) { f.brand = true; q.reste.push(f); }
  }

  /** Zeigt einen Beschuss. a und b beschreiben Schütze und Ziel (id, typ, seite, lager, lp, feld, bau, name, zusatz, tief, wer), lpNeu die Lebenspunkte des Ziels danach. Bleibt offen, wenn dieselben beiden gleich weitermachen. */
  async function zeige(a, b, waffe, lpNeu, { bleibt, getroffen }) {
    TT = await holeDuell(); if (!H.length) H = [1, -1].map(dir => ({ dir, L: [], reste: [], wirkungen: new Set(), schub: 0, zitter: 0 }));
    const paarung = a.seite === 'B' ? [b, a] : [a, b], p = paarung.map(u => u.id).join(), neu = !an || paar !== p; paar = p; if (neu) { art = ''; H.forEach((q, i) => trupp(q, paarung[i])); } else H.forEach((q, i) => { q.u = paarung[i]; });
    const s = a.seite === 'B' ? H[1] : H[0], v = s === H[0] ? H[1] : H[0]; s.schuetze = true; v.schuetze = false; blechbild = null; masse(); H.forEach(lege); an = true; canvas.hidden = false;
    if (neu) await dauer(600, t => { for (const q of H) q.schub = -((1 - t) ** 3) * q.F.w; }); await schlaf(neu ? 450 : 250);

    const bogen = waffe === 'rakete' || waffe === 'sporen', pflanze = waffe === 'dorn' || waffe === 'sporen', torpedo = waffe === 'torpedo', je = waffe === 'mg' ? 4 : 1, zeit = bogen ? 420 : torpedo ? 640 : 200, malt = GESCHOSS[waffe] ?? GESCHOSS.kanone;
    const fliege = (q, x0, y0, x1, y1) => { let puff = 0; const l = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / l, dy = (y1 - y0) / l;
      if (waffe === 'strahl') return wirke(q, zeit * 1.5, (f, t) => { f.linie(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), (m, n) => f.kasten(m - 1, n - 1, 3, 4, hell(NR.rot[t < .5 ? 3 : 1]))); f.linie(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), (m, n) => f.kasten(m, n, 1, 2, hell(t < .6 ? HELL : NR.rot[4]))); });
      return wirke(q, zeit, (f, t) => { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; if (t > puff && (bogen || torpedo)) { puff += torpedo ? .08 : .14; wolke(q, x, y, torpedo ? 4 : 6, 650, torpedo ? WEISS : waffe === 'sporen' ? GIFT : HELLRAUCH, 6); } for (const n of waffe === 'mg' || torpedo ? [0] : [0, 1]) malt(f, x, y + n, dx, dy); }); };
    const feuere = async (f, i) => {
      await schlaf(1 + i * 110); const [mx, my] = muendung(a.typ), x = f.x + s.dir * mx, y = torpedo ? f.y - 3 : f.y + my - (flug[a.typ] ? s.k.hor * .3 + 22 : 0);
      for (let j = 0; j < je; j++) {
        if (!pflanze && !torpedo) { wirke(s, waffe === 'mg' ? 60 : 150, q => blitz(q, x, y, s.dir, 0, waffe === 'mg' ? 5 : 11)); if (waffe !== 'mg' && waffe !== 'strahl') { wolke(s, x, y, 9, 800, HELLRAUCH, 12); wolke(s, f.x - s.dir * (TT[0].orte[a.typ]?.[2] ?? 60) * .5, f.y - 3, 7, 700, s.k.nass ? WEISS : STAUB, 5); } }
        const weit = s.F.w + 30; fliege(s, x, y, s.dir > 0 ? weit : s.F.w - weit, bogen ? y - weit * .55 : y); dauer(waffe === 'mg' ? 80 : 260, t => { f.dx = -(waffe === 'mg' ? 1 : 5) * Math.sin(t * Math.PI); }); await schlaf(75);
      }
    };
    ton('schuss', schussKlang(a.typ, waffe)); const salve = Promise.all([...s.L].map(feuere)); await schlaf(bogen ? 420 : torpedo ? 560 : 240);
    const ziele = [...v.L], schuesse = Math.max(3, s.L.length * (waffe === 'mg' ? 2 : 1));
    if (ziele.length) await Promise.all(Array.from({ length: schuesse }, async (_, i) => {
      await schlaf(1 + i * 90); const f = ziele[i % ziele.length], [x, y, w, h] = koerper(v, f), X = x + (Math.random() - .5) * w * .5, Y = torpedo ? f.y - 3 : y + (Math.random() - .5) * h * .4, von = v.dir > 0 ? v.F.w + 20 : -20;
      await fliege(v, von, torpedo ? Y : bogen ? Y - Math.abs(von - X) * .6 : Y - 4, X, Y); if (torpedo) for (let k = 0; k < 4; k++) wolke(v, X + (k - 1.5) * 4, Y - k * 9, 13 - k * 2, 800 + k * 120, WEISS, 24); knall(v, X, Y, waffe === 'mg' ? 6 : 16, waffe === 'mg' ? 190 : 420); if (waffe !== 'mg') schrott(v, X, Y, 9, 30); wolke(v, X, Y - 4, waffe === 'mg' ? 6 : 11, 850);
    }));
    ton(trefferKlang(b.typ)); v.u.lp = lpNeu; blechbild = null; getroffen(); const tot = v.L.slice(figuren(lpNeu, EINZELN.has(b.typ))); if (tot.length) ton(endeKlang(b.typ)); for (const f of tot.reverse()) { stirb(v, f); await schlaf(130); }
    await dauer(380, t => { v.zitter = 1 - t; }); v.zitter = 0; await salve; await schlaf(bleibt ? 350 : tot.length ? 1100 : 850); if (!bleibt) schluss();
  }
  function schluss() { an = false; paar = ''; canvas.hidden = true; for (const q of H) { q.L = []; q.reste = []; q.wirkungen.clear(); } }
  return { zeige, schluss, male, lade: () => holeDuell().catch(() => {}), neu() { art = ''; }, get an() { return an; }, weg() { schluss(); canvas.remove(); } };
}
const BRAND = LUT.schatten.map((_, i) => { const c = LUT.schatten[LUT.geist[i & 127]]; return c === undefined ? SCHWARZ : c; });
// Fahrwerk: Zahl = Kette, ab welcher Höhe des Bildes; Liste = Räder als [x, y, Halbmesser] im Bild
const ROLLT = { panzer: .55, berger: .55, raketen: .69, flak: .67, haubitze: .61, landkreuzer: .7, gelaende: [[15, 37, 8], [57, 41, 8]], depot: [[10, 33, 7], [25, 34, 7], [56, 38, 7]] }, DUNKEL = new Set([...S.slice(0, 3), SCHWARZ]);
const ROTOR = { hubschrauber: [5, 40, 4], samen: [4, 34, 6] };
