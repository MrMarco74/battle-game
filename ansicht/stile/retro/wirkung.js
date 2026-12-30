// Pixelwirkungen: Feuer, Rauch, Trümmer, Mündungsblitz und Geschosse. Alles gerechnet, keine Bilder.
// Farbnummern ab 128 sind dieselben Farben ohne Nachtdämpfung: Feuer leuchtet auch im Dunkeln.
import { NR } from './bild.js';
const L = n => n + 128, HE = L(NR.hell[0]), GE = NR.gelb.map(L), RO = NR.rot.map(L), S = NR.stahl, E = NR.erde;
const zu = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Feuerball mit zackigem Rand. t 0 bis 1: grellweiß, dann rot, am Ende nur noch Ruß */
export function feuer(F, x, y, r, t, keim = 1) {
  const p = zu(keim, 1) * 6, q = zu(keim, 2) * 6, R = r * (t < .25 ? .45 + t * 2.4 : 1.05 - (t - .25) * .25), kalt = t * 1.05, n = Math.ceil(R * 1.35); x = Math.round(x); y = Math.round(y);
  for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
    const w = Math.atan2(b, a), d = Math.hypot(a, b * 1.1) / (R * (1 + .12 * Math.sin(3 * w + p + t * 3) + .1 * Math.sin(5 * w + q * 2 - t * 2) + .1 * Math.sin(9 * w + q) + .07 * Math.sin(17 * w + p * 3))) + Math.sin(a * 1.1 + p) * Math.sin(b * .9 + q) * .16; if (d > 1.1) continue;
    const h = d + kalt; if (t > .55 && ((a + b) & 1) && d > 1.25 - t) continue; F.punkt(x + a, y + b, h < .38 ? HE : h < .62 ? GE[1] : h < .84 ? GE[0] : h < 1 ? RO[3] : h < 1.2 ? RO[1] : h < 1.45 ? E[0] : S[1]);
  }
}
/** Rauchballen aus vier Kugeln, zum Ende hin gerastert. farben: dunkel, mittel, hell; k: gleiche Zahl, gleiche Form */
export function rauch(F, x, y, r, t, farben = [S[1], S[2], S[3]], k = 0) {
  const n = Math.ceil(r * 1.2), K = [0, 1, 2, 3].map(i => { const w = i * 1.7 + zu(k, i) * 1.4, e = i ? r * (.36 + t * .16) : 0, q = r * (i ? .42 + zu(k, i + 9) * .22 : .68); return [Math.cos(w) * e, Math.sin(w) * e * .8, q]; }); x = Math.round(x); y = Math.round(y);
  for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
    if ((t > .35 && (a + b + y & 1)) || (t > .7 && (a - b + x & 3))) continue; let d = 9, m = null; for (const c of K) { const e = ((a - c[0]) ** 2 + (b - c[1]) ** 2) / (c[2] * c[2]); if (e < d) { d = e; m = c; } } if (d >= 1) continue;
    const l = ((b - m[1]) + (a - m[0]) * .6) / m[2] + (b / r) * .35; F.punkt(x + a, y + b, l > .5 ? farben[0] : l < -.42 ? farben[2] : farben[1]);
  }
}
export const WEISS = [NR.wasser[4], NR.wasser[5], NR.wasser[6]], STAUB = [E[3], E[4], E[5]], GIFT = [NR.violett[0], NR.violett[1], NR.violett[2]], HELLRAUCH = [S[4], S[5], S[6]];
/** Fliegende Trümmer auf Wurfbahnen */
export function truemmer(F, x, y, t, keim, n = 16, weite = 26) {
  for (let i = 0; i < n; i++) { const w = zu(i, keim) * 6.3, v = .35 + zu(i, keim + 1) * .65, h = 16 + zu(i, keim + 2) * 22, a = Math.round(x + Math.cos(w) * weite * v * t), b = Math.round(y + Math.sin(w) * weite * .6 * v * t - h * 4 * t * (1 - t)), g = i % 3 ? 1 : 2; if (t > .8 && i & 1) continue; F.kasten(a, b, g, g, i % 4 ? S[i % 3] : t < .5 ? GE[0] : RO[1]); }
}
/** Mündungsblitz in Schussrichtung */
export function blitz(F, x, y, dx, dy, r) { feuer(F, x, y, r, .05, r * 7); for (let i = 1; i < r * 1.8; i++) F.kasten(Math.round(x + dx * i), Math.round(y + dy * i), i < r ? 2 : 1, i < r ? 2 : 1, i < r ? HE : GE[1]); }
/** Geschosse: Kopf an der Stelle (x, y), Flugrichtung (dx, dy) */
export const GESCHOSS = {
  mg: (F, x, y, dx, dy) => { for (let i = 0; i < 5; i++) F.punkt(Math.round(x - dx * i), Math.round(y - dy * i), i < 2 ? HE : GE[1]); },
  kanone: (F, x, y, dx, dy) => { for (let i = 0; i < 7; i++) F.kasten(Math.round(x - dx * i), Math.round(y - dy * i), i < 3 ? 2 : 1, i < 3 ? 2 : 1, i < 2 ? HE : i < 4 ? GE[1] : GE[0]); },
  rakete: (F, x, y, dx, dy) => { for (let i = 0; i < 9; i++) F.kasten(Math.round(x - dx * i), Math.round(y - dy * i), 2, 2, i < 1 ? RO[2] : i < 5 ? L(S[7]) : i < 6 ? L(S[2]) : i < 7 ? GE[1] : GE[0]); },
  strahl: (F, x, y, dx, dy) => { for (let i = 0; i < 16; i++) { F.kasten(Math.round(x - dx * i) - 1, Math.round(y - dy * i), 3, 1, RO[2]); F.punkt(Math.round(x - dx * i), Math.round(y - dy * i), RO[4]); } },
  dorn: (F, x, y, dx, dy) => { for (let i = 0; i < 7; i++) F.kasten(Math.round(x - dx * i), Math.round(y - dy * i), i < 5 ? 2 : 1, 1, L(NR.pflanze[i < 2 ? 3 : 2])); },
  sporen: (F, x, y) => { rauch(F, x, y, 4, 0, GIFT.map(L)); },
  torpedo: (F, x, y, dx, dy) => { for (let i = 0; i < 6; i++) F.kasten(Math.round(x - dx * i), Math.round(y - dy * i), 2, 1, i < 2 ? S[2] : NR.wasser[5]); },
};
