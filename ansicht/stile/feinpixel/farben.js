// Farbtafel des Stils "Feine Pixel": Reihen von dunkel nach hell, dazu die Nachschlagetabelle für den Bildfilter.
import * as T from 'three';

/** Farbreihen. Alles auf dem Bild landet auf einer dieser Farben */
export const F = {
  tinte: ['#0d0c14', '#1b1b27', '#2f313d', '#4a4d59', '#6f737d', '#9b9fa6', '#c9cbc8', '#f7f5ea'],
  gras: ['#24402c', '#36592c', '#4f7a30', '#719a39', '#96b747', '#bdd063', '#e0e58d'],
  steppe: ['#5b4229', '#7e5c33', '#a47c40', '#c39c50', '#dbb968', '#ecd38a', '#f8eab8'],
  sand: ['#a8713f', '#c98f54', '#e2b171', '#f1cd92', '#fae5b8'],
  laub: ['#142b2b', '#1c4231', '#286038', '#418139', '#6ba23f', '#a0c350'],
  nadel: ['#12302f', '#1a4a40', '#28694c', '#458a55', '#7bb06a'],
  fels: ['#33272c', '#54413f', '#785f54', '#9d816c', '#c0a688', '#ddc9a8'],
  erde: ['#2a1b1e', '#472c28', '#6d4433', '#966042', '#bd8656'],
  wasser: ['#0b2238', '#0f3850', '#155468', '#20767f', '#48a29c', '#90d2c4', '#e2fbf0'],
  seuche: ['#28163a', '#43235a', '#643480', '#8b4ca0', '#b872bc', '#e4aadb'],
  gift: ['#6f9a2c', '#c6e24e'],
  blau: ['#111c40', '#1d3a72', '#2b62b4', '#4896e6', '#84c6fb', '#dcf2ff'],
  rot: ['#3a0d18', '#701824', '#b22a2a', '#e84c36', '#ff8c66', '#ffd6b4'],
  minze: ['#07302f', '#0c5850', '#148e72', '#2cc894', '#7af0be', '#dcffe8'],
  feuer: ['#ffffff', '#fff3b4', '#ffd84c', '#ffa02c', '#ea5a20', '#a83420'],
};
const HELL = new Set(['blau', 'rot', 'minze', 'feuer']);
const srgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
/** Gleichmässiger Farbraum, damit die nächste Farbe auch fürs Auge die nächste ist */
const auge = c => { const [r, g, b] = c.map(lin), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
/** Nachtfassung einer Farbe: die Welt wird blau und dunkel, Parteien und Feuer leuchten weiter */
const nachts = (c, reihe, i) => { if (reihe === 'feuer') return c; if (HELL.has(reihe)) return c.map((v, k) => v * [.88, .9, .97][k]); if (reihe === 'tinte' && i === 7) return [.86, .91, 1]; const h = c[0] * .3 + c[1] * .55 + c[2] * .15; return c.map((v, k) => (v * .72 + h * .28) * [.4, .5, .74][k] + [.0, .008, .045][k]); };

export const N = 32;
/** Tabelle aus zwei Hälften: vorn (Blau 0 bis 31) Tag, hinten Nacht. Jeder Eintrag ist eine Farbe der Tafel */
export function tabelle() {
  const L = Object.entries(F).flatMap(([n, R]) => R.map((h, i) => { const c = srgb(h); return { a: auge(c), t: c, n: nachts(c, n, i) }; })), D = new Uint8Array(N ** 3 * 8);
  for (let b = 0, k = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++, k++) {
    const q = auge([r, g, b].map(v => v / (N - 1))); let e = 9, w = L[0];
    for (const f of L) { const d = (q[0] - f.a[0]) ** 2 + 1.6 * ((q[1] - f.a[1]) ** 2 + (q[2] - f.a[2]) ** 2); if (d < e) { e = d; w = f; } }
    for (const [o, c] of [[0, w.t], [N ** 3, w.n]]) { for (let i = 0; i < 3; i++) D[(k + o) * 4 + i] = Math.round(c[i] * 255); D[(k + o) * 4 + 3] = 255; }
  }
  const t = new T.Data3DTexture(D, N, N, N * 2); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
}
