// Feste Farbtafel als Nachschlagetabelle: Der Bildfilter legt jeden Punkt mit einem einzigen Zugriff auf die nächste Farbe der Tafel.
import * as T from 'three';

const srgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
/** Gleichmässiger Farbraum, damit die nächste Farbe auch fürs Auge die nächste ist */
const auge = c => { const [r, g, b] = c.map(lin), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
export const N = 32;
/**
 * F: Reihen von Farben { name: ['#rrggbb', …] }, nachts(farbe, reihe, stelle) liefert die Nachtfassung (Farbe als drei Werte 0 bis 1).
 * Ergibt eine Tabelle aus zwei Hälften: vorn (Blau 0 bis 31) Tag, hinten Nacht. Jeder Eintrag ist eine Farbe der Tafel
 */
export function tabelle(F, nachts) {
  const L = Object.entries(F).flatMap(([n, R]) => R.map((h, i) => { const c = srgb(h); return { a: auge(c), t: c, n: nachts(c, n, i) }; })), D = new Uint8Array(N ** 3 * 8);
  for (let b = 0, k = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++, k++) {
    const q = auge([r, g, b].map(v => v / (N - 1))); let e = 9, w = L[0];
    for (const f of L) { const d = (q[0] - f.a[0]) ** 2 + 1.6 * ((q[1] - f.a[1]) ** 2 + (q[2] - f.a[2]) ** 2); if (d < e) { e = d; w = f; } }
    for (const [o, c] of [[0, w.t], [N ** 3, w.n]]) { for (let i = 0; i < 3; i++) D[(k + o) * 4 + i] = Math.round(c[i] * 255); D[(k + o) * 4 + 3] = 255; }
  }
  const t = new T.Data3DTexture(D, N, N, N * 2); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
}

/** Shader dazu: tafel(Farbe wie auf dem Bildschirm, 0 Tag oder 1 Nacht). Die Tabelle steht im Gerüst unter tafeln: [t, t] */
export const TAFEL = `uniform highp sampler3D farben;vec3 tafel(vec3 f,float nacht){return texture(farben,(floor(f*${N - 1}.+.5)+vec3(.5,.5,.5+nacht*${N}.))/vec3(${N}.,${N}.,${N * 2}.)).rgb;}
`;
