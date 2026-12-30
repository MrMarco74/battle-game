// Zeichnen in ein Feld aus Farbnummern: Bildtafeln, Stempel, Schrift und Farbtafeln (Schatten, Nebel, Raster …).
import { FARBEN, NR, SCHATTEN, LEER, SCHWARZ, HELL } from './farben.js';
import { pixelText, breite as textBreite } from '../gemeinsam/schrift.js';

/** Feldbreite, Reihenabstand, Feldhöhe und Rand (Felder jenseits der Karte, die mitgemalt werden). */
export const B = 48, RH = 28, HH = 38, RAND = 2;
/** Feldmitte im Bild der ganzen Karte. */
export const mitte = (x, y) => [(x + RAND) * B + (y & 1) * 24 + 24, (y + RAND) * RH + 19];
export const kante = (W, H) => [(W + 2 * RAND) * B + 24, (H + 2 * RAND) * RH + 10];
/** Nachbarn in der Reihenfolge O, NO, NW, W, SW, SO: dieselbe wie die sechs Blickrichtungen der Bildtafeln. */
export const NACHBARN = [[[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]], [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]];
export const RICHTUNG = [[48, 0], [24, -28], [-24, -28], [-48, 0], [-24, 28], [24, 28]];

/** Sechseck als Zeilen [dy, von, bis]: dieselbe Grenze wie „nächste Feldmitte“, Felder liegen lückenlos aneinander. */
export const SECHSECK = (() => {
  const L = [], q = 1.4846;
  const eigen = (x, y) => { const d = (x + .5) ** 2 + ((y + .5) * q) ** 2; return RICHTUNG.every(([a, b], i) => { const e = (x + .5 - a) ** 2 + ((y + .5 - b) * q) ** 2; return i < 3 ? d < e - 1e-6 : d <= e + 1e-6; }); };
  for (let y = -22; y < 23; y++) { let a = 99, b = -99; for (let x = -26; x < 27; x++) if (eigen(x, y)) { a = Math.min(a, x); b = Math.max(b, x); } if (b >= a) L.push([y, a, b]); }
  return L;
})();
const drin = new Set(SECHSECK.flatMap(([y, a, b]) => Array.from({ length: b - a + 1 }, (_, i) => y * 100 + a + i)));
/** Punkte des Sechsecks, deren Abstand zur Grenze unter n liegt: [[dx, dy] …]. */
export const ring = (von, bis) => {
  let innen = drin; const lagen = [];
  for (let k = 0; k <= bis; k++) { const naechste = new Set([...innen].filter(p => [1, -1, 100, -100].every(d => innen.has(p + d)))); lagen.push([...innen].filter(p => !naechste.has(p))); innen = naechste; }
  return lagen.slice(von, bis + 1).flat().map(p => { const y = Math.round(p / 100), x = p - y * 100; return [x, y]; });
};

// ---- Farbtafeln: zu jeder Nummer die Nummer der veränderten Farbe ----
const lab = ([r, g, b]) => { const f = c => ((c /= 255) > .04045 ? ((c + .055) / 1.055) ** 2.4 : c / 12.92), [R, G, L] = [f(Math.max(0, r)), f(Math.max(0, g)), f(Math.max(0, b))], l = Math.cbrt(.4122 * R + .5363 * G + .0515 * L), m = Math.cbrt(.2119 * R + .6807 * G + .1074 * L), s = Math.cbrt(.0883 * R + .2817 * G + .63 * L); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const LAB = FARBEN.map(lab);
/** Nächste Farbe der Tafel. */
export const naechste = (farbe, ohne) => { const q = lab(farbe); let best = 0, d = 9; LAB.forEach((p, i) => { if (ohne?.has(i)) return; const e = (p[0] - q[0]) ** 2 + 1.6 * ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2); if (e < d) { d = e; best = i; } }); return best; };
/** Wasserglanz: drei Nummern, deren Farbe reihum wechselt. Sie stehen hinter der festen Tafel. */
export const GLANZ = [88, 89, 90];
const nass = new Set([...NR.wasser, ...NR.violett, ...NR.blau, ...NR.freund]); // Land bekommt keine blauen Schatten
const lut = (f, land = nass) => { const t = Uint8Array.from({ length: 256 }, (_, i) => i); FARBEN.forEach((c, i) => { t[i] = naechste(f(c), nass.has(i) ? null : land); }); for (const g of GLANZ) t[g] = t[NR.wasser[4]]; return t; };
const grau = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
export const LUT = {
  schatten: lut(c => [c[0] * .56, c[1] * .56, c[2] * .66]), raster: lut(c => c.map(v => v * .8)), hell: lut(c => [c[0] * 1.24 + 10, c[1] * 1.24 + 10, c[2] * 1.16 + 6]),
  nebel: lut(c => { const g = grau(c); return [(c[0] + g) * .22 + 3, (c[1] + g) * .24 + 3, (c[2] + g) * .28 + 5]; }), geist: lut(c => { const g = grau(c) * .55 + 58; return [g, g, g * 1.05]; }), matt: lut(c => { const g = grau(c); return [(c[0] * .7 + g * .3) * .72, (c[1] * .7 + g * .3) * .72, (c[2] * .7 + g * .3) * .74]; }),
};
/** Einfärbung zu einer Farbe hin, für Reichweiten. staerke 0 bis 1 */
const toene = new Map();
export const ton = (farbe, staerke) => {
  const k = farbe + staerke; let t = toene.get(k); if (t) return t;
  const f = [1, 3, 5].map(i => parseInt(farbe.slice(i, i + 2), 16)); toene.set(k, t = lut(c => c.map((v, i) => v * (1 - staerke) + f[i] * staerke), null)); return t;
};
/** Parteilack: Die Tafeln tragen überall Blau, diese Tauschtafeln machen daraus die Farbe des Lagers. */
const tausch = nach => { const t = Uint8Array.from({ length: 256 }, (_, i) => i); NR.blau.forEach((n, i) => { t[n] = nach[i]; }); return t; };
export const LACK = { A: tausch(NR.blau), B: tausch(NR.rot), F: tausch(NR.freund), P: tausch([NR.wald[1], NR.pflanze[1], NR.pflanze[2], NR.gelb[1], NR.hell[0]]), N: tausch(NR.beton) };
export const REIHE = { A: NR.blau, B: NR.rot, F: NR.freund, N: NR.beton };

/** Leinwand aus Farbnummern. ox, oy: Lage der linken oberen Ecke im Bild der ganzen Karte. */
export class Flaeche {
  constructor(w, h) { this.w = w; this.h = h; this.p = new Uint8Array(w * h); this.ox = this.oy = 0; }
  punkt(x, y, c) { x -= this.ox; y -= this.oy; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c; }
  kasten(x, y, w, h, c) { x -= this.ox; y -= this.oy; const a = Math.max(0, x), b = Math.min(this.w, x + w); if (b > a) for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) this.p.fill(c, j * this.w + a, j * this.w + b); }
  /** Bild aus der Tafel mit dem Fuß auf (x, y). tiefe/grenze: nur wo der Boden nicht weiter vorn liegt */
  setze(T, name, x, y, { lack = null, schatten = true, koerper = true, tiefe = null, schreib = null, grenze = 0, tw = 0, lut = null, punkte = 0, von = 0, bis = 999 } = {}) {
    const o = T.orte[name]; if (!o) return false; const [sx, sy, w, h, ax, ay] = o, P = this.p, Q = T.p, S = LUT.schatten; x = Math.round(x) - ax; y = Math.round(y) - ay;
    const X = x - this.ox, Y = y - this.oy, a = Math.max(0, -X), b = Math.min(w, this.w - X), H = Math.min(h, bis);
    for (let j = Math.max(von, -Y); j < H && Y + j < this.h; j++) {
      let q = (sy + j) * T.w + sx + a, z = (Y + j) * this.w + X + a, d = tiefe ? (y + j) * tw + x + a : 0;
      for (let i = a; i < b; i++, q++, z++, d++) {
        const c = Q[q]; if (c === LEER || (tiefe && tiefe[d] > grenze)) continue;
        if (c === SCHATTEN) { if (schatten) P[z] = S[P[z]]; continue; }
        if (!koerper || (punkte && (i + j) % punkte)) continue; const f = lack ? lack[c] : c; P[z] = lut ? lut[f] : f; if (schreib) schreib[z] = grenze;
      }
    }
    return true;
  }
  stempel(x, y, zeilen, farben) { const h = zeilen.length; zeilen.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = farben[r[i]]; if (c !== undefined) this.punkt(x - (r.length >> 1) + i, y - (h >> 1) + j, c); } }); }
  linie(x0, y0, x1, y1, f) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) f(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), i); }
  /** Schrift 5 x 7, s-fach vergrößert, mit Umriss, mittig um x. */
  text(x, y, t, farbe, { s = 1, umriss = SCHWARZ, links = false } = {}) {
    const b = textBreite(t) * s, l = links ? x : Math.round(x - b / 2), tu = (dx, dy, c) => pixelText({ fillStyle: 0, fillRect: (a, d) => this.kasten(l + (a + dx) * s, y + (d + dy) * s, s, s, c) }, t, 0, 0, 0);
    if (umriss !== null) for (const [a, d] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) tu(a, d, umriss); tu(0, 0, farbe); return b;
  }
}
// Kleine Ziffern 3 x 5 für die Lebenspunkte
const ZIFFER = { 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717' };
export function zahl(f, x, y, n, farbe, s = 1) { for (const z of String(n)) { [...ZIFFER[z]].forEach((r, j) => { for (let i = 0; i < 3; i++) if (+r >> (2 - i) & 1) f.kasten(x + i * s, y + j * s, s, s, farbe); }); x += 4 * s; } return x; }

/** Bildtafel laden: Grauwerte sind Farbnummern mal drei. */
export async function ladeTafel(name) {
  const [b, orte] = await Promise.all([fetch(new URL(`./${name}.png`, import.meta.url)).then(r => r.blob()).then(q => createImageBitmap(q, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })), fetch(new URL('./tafel.json', import.meta.url)).then(r => r.json())]);
  const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, p = new Uint8Array(c.width * c.height); for (let i = 0; i < p.length; i++) p[i] = Math.round(d[i * 4] / 3); b.close?.();
  return { w: c.width, h: c.height, p, orte: orte[name] };
}
export { NR, SCHWARZ, HELL, LEER };
