// Das Gelände als Papierlagen: je Feld ein Blatt auf einem Träger aus Pappe, Berge aus Schichten und gefalteten Spitzen, dazu der Abstand zum Ufer.
import * as T from 'three';
import { zufall } from '../gemeinsam/grund.js';

const DICKE = { E: .45, W: .47, G: .5, S: .42, V: .37, H: .52, R: .46, P: .4, T: .44 }, FUGE = .032, TRAEGER = .28, TIEF = -.35;
const wurf = (c, r, k = 0) => { const v = Math.sin(c * 127.1 + r * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
const NB = Array.from({ length: 6 }, (_, i) => { const a = (i + .5) * Math.PI / 3; return [Math.sin(a), Math.cos(a)]; });

export function gelaende({ W, H, S3, zelle }) {
  const mitte = (c, r) => [(c + (Math.abs(r) % 2 ? .5 : 0) - (W - .5) / 2) * S3, (r - (H - 1) / 2) * 1.5], hoch = (c, r) => zelle(c, r) === '~' ? -.1 : (DICKE[zelle(c, r)] ?? .45) + (wurf(c, r) - .5) * .05;
  const feld = (x, z) => { let best = null, d = 1e9; const r0 = Math.round(z / 1.5 + (H - 1) / 2); for (let r = r0 - 1; r <= r0 + 1; r++) { const c0 = Math.round(x / S3 + (W - .5) / 2 - (Math.abs(r) % 2 ? .5 : 0)); for (let c = c0 - 1; c <= c0 + 1; c++) { const [a, b] = mitte(c, r), e = (x - a) ** 2 + (z - b) ** 2; if (e < d) { d = e; best = [c, r, a, b]; } } } return best; };
  /** Berg: zwei unregelmässige Blätter übereinander, Halbmesser in Richtung w */
  const STUFEN = [[.76, .13], [.56, .25]], halb = (c, r, k, w) => STUFEN[k][0] * (1 + .07 * Math.sin(w * 3 + wurf(c, r, k + 3) * 6) + .06 * Math.sin(w * 5 + wurf(c, r, k + 7) * 6));
  const auf = (c, r, x, z) => { let h = hoch(c, r); if (zelle(c, r) === 'G') { const w = Math.atan2(z, x), l = Math.hypot(x, z); STUFEN.forEach(([, d], k) => { if (l < halb(c, r, k, w)) h = hoch(c, r) + d; }); } return h; };
  /** Höhe des Bodens. Am Feldrand zählt das höhere der beiden Blätter, damit Ringe und Linien nicht springen */
  function hoehe(x, z) {
    const [c, r, a, b] = feld(x, z), X = x - a, Z = z - b; let h = auf(c, r, X, Z);
    for (const [p, q] of NB) if (X * p + Z * q > S3 / 2 - .07) { const [c2, r2] = feld(a + p * S3, b + q * S3); h = Math.max(h, hoch(c2, r2)); } return h;
  }
  /** Abstand zum nächsten Land je Gitterpunkt, für die Papierstufen im See. Setzt nebenbei die Höhen des Netzes: Daraus entsteht die Schnittkante am Kartenrand */
  function ufer(G) {
    const { width: B, height: L, widthSegments: b, heightSegments: l } = G.parameters, P = G.attributes.position, n = b + 1, m = l + 1, D = new Uint16Array(n * m);
    const nahe = new Map(), land = (c, r) => { const k = c + ',' + r; if (!nahe.has(k)) { const N = []; for (let j = r - 2; j <= r + 2; j++) for (let i = c - 2; i <= c + 2; i++) if (zelle(i, j) !== '~') N.push(mitte(i, j)); nahe.set(k, N); } return nahe.get(k); };
    for (let k = 0; k < n * m; k++) {
      const x = P.getX(k), z = P.getZ(k), [c, r] = feld(x, z); P.setY(k, hoehe(x, z)); let d = 0;
      if (zelle(c, r) === '~') { d = 3; for (const [a, e] of land(c, r)) d = Math.min(d, sechseck(Math.abs(x - a), Math.abs(z - e))); }
      D[k] = T.DataUtils.toHalfFloat(d);
    }
    const t = new T.DataTexture(D, n, m, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return { bild: t, masse: [B, L] };
  }
  /** Abstand eines Punkts zum Sechseck um den Nullpunkt (Ecke oben, Umkreis 1) */
  function sechseck(x, z) { const E = [[0, 1], [.8660254, .5], [.8660254, -.5]]; let d = 9; for (let i = 0; i < 2; i++) { const [a, b] = E[i], [c, e] = E[i + 1], t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (e - b)))); d = Math.min(d, Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t)); } return d; }
  /** Netz aus Blättern, Trägern und Bergen, am Kartenrand gerade abgeschnitten */
  function netz(G) {
    const { width: B, height: L } = G.parameters, X = B / 2, Z = L / 2, p = [], nrm = [];
    const dreieck = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-8) return; for (const q of [a, b, c]) { p.push(...q); nrm.push(n[0] / l, n[1] / l, n[2] / l); } };
    const schneide = P => { for (const [i, s, g] of [[0, 1, X], [0, -1, X], [1, 1, Z], [1, -1, Z]]) { const N = []; P.forEach((a, k) => { const b = P[(k + 1) % P.length], da = g - a[i] * s, db = g - b[i] * s; if (da >= 0) N.push(a); if (da * db < 0) { const t = da / (da - db); N.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); P = N; if (P.length < 3) return []; } return P; };
    /** Blatt mit Schnittkante: Umriss gegen den Uhrzeigersinn von oben, innen auf Höhe h, Kante bis u */
    const blatt = (P, h, u) => { P = schneide(P); if (P.length < 3) return; for (let i = 1; i < P.length - 1; i++) dreieck([P[0][0], h, P[0][1]], [P[i][0], h, P[i][1]], [P[i + 1][0], h, P[i + 1][1]]); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (Math.abs(a[0]) > X - .001 && Math.abs(b[0]) > X - .001 || Math.abs(a[1]) > Z - .001 && Math.abs(b[1]) > Z - .001) return; dreieck([a[0], u, a[1]], [b[0], u, b[1]], [b[0], h, b[1]]); dreieck([a[0], u, a[1]], [b[0], h, b[1]], [a[0], h, a[1]]); }); };
    const sechs = (x, z, R) => Array.from({ length: 6 }, (_, i) => [x + Math.sin(i * Math.PI / 3) * R, z + Math.cos(i * Math.PI / 3) * R]);
    for (let r = -3; r < H + 3; r++) for (let c = -3; c < W + 3; c++) {
      const t = zelle(c, r); if (t === '~') continue; const [x, z] = mitte(c, r); if (Math.abs(x) > X + 1 || Math.abs(z) > Z + 1) continue; const h = hoch(c, r);
      blatt(sechs(x, z, 1.001), TRAEGER, TIEF); blatt(sechs(x, z, 1 - FUGE / .866), h, TRAEGER);
      if (t !== 'G') continue; const N = 13;
      STUFEN.forEach(([, d], k) => blatt(Array.from({ length: N }, (_, i) => { const w = -i / N * Math.PI * 2, R = halb(c, r, k, w); return [x + Math.cos(w) * R, z + Math.sin(w) * R]; }), h + d, h + (k ? STUFEN[0][1] : 0)));
      // Gefaltete Spitzen hinten und an den Seiten, die Mitte bleibt frei
      const rn = zufall(1 + Math.floor(wurf(c, r, 9) * 99999)); rn(); for (const [w0, l, R, ho] of [[-1.9, .62, .3, .82], [-1.2, .64, .27, .62], [-2.75, .66, .22, .42], [-.35, .68, .2, .34], [2.35, .7, .15, .2]]) {
        const w = w0 + (rn() - .5) * .35, q = .8 + rn() * .45, a = x + Math.cos(w) * l, b = z + Math.sin(w) * l; if (Math.abs(a) > X - R || Math.abs(b) > Z - R) continue; const n = 4 + (rn() * 2 | 0), dr = rn() * 6, y0 = h - .02, sp = [a + (rn() - .5) * .08, h + ho * q, b + (rn() - .5) * .08];
        const K = Array.from({ length: n * 2 }, (_, i) => { const v = -(i / 2 + dr) / n * Math.PI * 2, s = R * (i % 2 ? .62 : 1) * (.9 + rn() * .2); return [a + Math.cos(v) * s, y0, b + Math.sin(v) * s]; }); K.forEach((k, i) => dreieck(k, K[(i + 1) % K.length], sp));
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3)); return g;
  }
  return { hoehe, ufer, netz };
}
