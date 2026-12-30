// Das Gelände aus Würfeln. Ein Sechseck ist genau 14 Würfel breit, eine Feldreihe 12 Würfel tief: So sieht jedes Feld gleich aus und nichts bleibt übrig.
import * as T from 'three';
import { saeulen, wurf } from './wuerfel.js';
import { BREITE } from '../../strassen.js';

export const HOCH = .125, breit = S3 => S3 / 14;
const TIEF = -10, NB = [[1, 0], [0, 1]];
/** Weiches Rauschen auf ganzen Zellen */
const weich = (x, z, k) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (wurf(i, j, k) * (1 - u) + wurf(i + 1, j, k) * u) * (1 - v) + (wurf(i, j + 1, k) * (1 - u) + wurf(i + 1, j + 1, k) * u) * v; };

/** Farben je Geländeart: Grund, Flecken hell und dunkel, Fuge zwischen den Feldern, Erde darunter */
export const farben = gruen => ({
  E: gruen ? ['#7cc142', '#93d152', '#66ad38', '#3c6b26', '#8a5a34'] : ['#c9a650', '#d6b662', '#b39042', '#735022', '#8f6034'],
  W: gruen ? ['#4f9a38', '#5dab40', '#418530', '#295420', '#6f4a2c'] : ['#b3a044', '#c2b052', '#9c8a3a', '#645726', '#80592f'],
  G: ['#8f939e', '#a2a6b0', '#7d818d', '#4d505b', '#757985'], S: ['#f3dc9c', '#fae9b8', '#e6ca84', '#a3884f', '#cba463'], V: ['#8a56a8', '#9c67ba', '#754693', '#341a48', '#5c3a63'],
  H: ['#cf9a5c', '#dcab6e', '#bd884c', '#7a552e', '#8a5a34'], R: ['#aeb0b8', '#bfc1c8', '#9b9da7', '#5e606a', '#6d6a68'], P: ['#565a68', '#616573', '#4c505e', '#3c3f4a', '#565059'], T: ['#a59a8d', '#b5aa9c', '#918678', '#57504a', '#6d6258'],
});
export const WASSER = ['#4fcbe6', '#2a9fd8', '#1a7cc2', '#1560a4'];

export function gelaende({ W, H, S3, zelle, strasse, gruen, spar }) {
  const vx = breit(S3), F = farben(gruen), mitte = (c, r) => [(c + (Math.abs(r) % 2 ? .5 : 0) - (W - .5) / 2) * S3, (r - (H - 1) / 2) * 1.5];
  const feld = (x, z) => { let best = null, d = 1e9; const r0 = Math.round(z / 1.5 + (H - 1) / 2); for (let r = r0 - 1; r <= r0 + 1; r++) { const c0 = Math.round(x / S3 + (W - .5) / 2 - (Math.abs(r) % 2 ? .5 : 0)); for (let c = c0 - 1; c <= c0 + 1; c++) { const [a, b] = mitte(c, r), e = (x - a) ** 2 + (z - b) ** 2; if (e < d) { d = e; best = [c, r, a, b]; } } } return best; };
  const DICKE = { S: 3, V: 3 }, hoch = t => (t === '~' ? 1 : DICKE[t] ?? 4);
  /** Berg: Felstürme hinten und an den Seiten, die Mitte bleibt frei. Zuschlag in Würfeln */
  const tuerme = new Map(), berg = (c, r, x, z) => {
    const k = c + ',' + r; if (!tuerme.has(k)) tuerme.set(k, [[-1.57, .66, .5, 7.5], [-2.5, .7, .36, 5], [-.6, .7, .36, 4.5], [2.9, .74, .28, 3], [.35, .74, .26, 2.6]].map(([w, l, R, h], i) => { const a = w + (wurf(c, r, i) - .5) * .5; return [Math.cos(a) * l, Math.sin(a) * l, R * (.85 + wurf(c, r, i + 9) * .3), h * (.7 + wurf(c, r, i + 20) * .6)]; }));
    let h = 0; for (const [a, b, R, o] of tuerme.get(k)) { const d = Math.max(Math.abs(x - a), Math.abs(z - b)) * .6 + Math.hypot(x - a, z - b) * .5; h = Math.max(h, o * (1.25 - d / R)); } return Math.max(0, Math.round(Math.min(h, 8) + (wurf(Math.round(x * 9) + c * 31, Math.round(z * 9) + r * 17) - .5) * .7));
  };
  const auf = (c, r, x, z) => { const t = zelle(c, r); return hoch(t) + (t === 'G' ? berg(c, r, x, z) : 0); };
  /** Höhe des Bodens. Am Feldrand zählt das höhere der beiden Felder, damit Ringe und Linien nicht springen */
  function hoehe(x, z) {
    const [c, r, a, b] = feld(x, z), X = x - a, Z = z - b; let h = zelle(c, r) === '~' ? 1 : hoch(zelle(c, r)); if (zelle(c, r) === 'G' && Math.hypot(X, Z) < .8) h = Math.min(auf(c, r, X, Z), 7);
    for (let i = 0; i < 6; i++) { const w = (i + .5) * Math.PI / 3, p = Math.sin(w), q = Math.cos(w); if (X * p + Z * q > S3 / 2 - .1) { const [c2, r2] = feld(a + p * S3, b + q * S3); h = Math.max(h, hoch(zelle(c2, r2))); } } return h * HOCH;
  }
  const ufer = (x, z, c, r) => { let d = 3; for (let j = r - 1; j <= r + 1; j++) for (let i = c - 1; i <= c + 1; i++) if (zelle(i, j) !== '~') { const [a, b] = mitte(i, j), X = Math.abs(x - a), Z = Math.abs(z - b); d = Math.min(d, Math.max(X - S3 / 2, (X / S3 + Z - 1) * .866)); } return d; };
  function saeule(x, z, i, j) {
    const [c, r, a, b] = feld(x, z), t = zelle(c, r), X = x - a, Z = z - b, w = wurf(i, j);
    let rand = false, nass = false; for (const [p, q] of NB) { const [c2, r2] = feld(x + p * vx, z + q * .125); if (c2 !== c || r2 !== r) { rand = true; if (zelle(c2, r2) === '~') nass = true; } }
    if (t === '~') { const d = ufer(x, z, c, r) + (weich(x * 1.3, z * 1.3, 5) - .5) * .3; return { wasser: true, h: 1, u: '#1a5a8c', f: WASSER[d < .16 ? 0 : d < .5 ? 1 : d < 1.1 ? 2 : 3] + (rand ? '~' : '') }; }
    const L = F[t] ?? F.E, u = L[4], g = Math.max(Math.abs(X) / S3 * 2, Math.abs(X) / S3 + Math.abs(Z)); let h = hoch(t), f = 0; // g: 0 Mitte, 1 Feldrand
    const weg = strasse?.abstand(x, z) ?? 1; // Strasse: Asphalt mit hellen Randsteinen, der Mittelstrich ist einen Würfel breit
    if (weg < BREITE + .03) {
      if (rand) return { h: h - 1, f: '#50535f', u }; if (weg > BREITE - .08) return { h, f: w > .5 ? '#d9dbe0' : '#c9ccd3', u }; let hell = 0; if (weg < .07) for (const p of [-.05, 0, .05]) for (const q of [-.05, 0, .05]) hell = Math.max(hell, strasse.strich(x + p, z + q));
      return { h, f: hell > .5 ? '#f0e6c0' : F.P[w > .88 ? 1 : w < .14 ? 2 : 0], u };
    }
    if (rand && !nass) return { h: h - 1, f: L[3], u };
    if (t === 'G') { const o = berg(c, r, X, Z); h += o; const s = o > 6 ? '#f4f7fb' : o > 4 ? '#b9bdc8' : null; return { h, f: s ?? L[o ? (o + (w > .8 ? 1 : 0)) % 3 : w > .85 ? 2 : 0], u: L[2] }; }
    if ('EWS'.includes(t)) { const n = weich(x * 1.25, z * 1.25, 1); f = t === 'S' ? (Math.sin(z * 5.2 + Math.sin(x * 1.7) * 1.4) > .55 ? 1 : n < .3 ? 2 : 0) : n > .6 ? 1 : n < .36 ? 2 : 0; if (t === 'W' && w > .93) return { h, f: gruen ? '#7a5a34' : '#7d6636', u }; }
    if (t === 'V') { const n = weich(x * 2.2, z * 2.2, 3); if (n > .8) return { h, f: '#b5cf4a', u }; if (n > .75) return { h, f: '#86a044', u }; f = n < .3 ? 2 : n < .45 ? 1 : 0; if (w > .95) h++; }
    if (t === 'H') { if (g > .62 && g < .76) return { h, f: '#c9c4b8', u }; f = g < .62 ? ((i >> 1) + (j >> 1)) % 2 : 2; }
    if (t === 'R') { f = ((i >> 1) + (j >> 1)) % 2 ? 1 : 0; if (w > .9) f = 2; if (w > .97 && g > .6) h++; }
    if (t === 'T') { f = w > .7 ? 1 : w < .3 ? 2 : 0; const n = wurf(i >> 1, j >> 1, 4); if (g > .5 && n > .72) { h += n > .9 ? 2 : 1; return { h, f: n > .93 ? '#b5653f' : L[f], u: L[2] }; } }
    return { h, f: L[f], u };
  }
  /** Netz des Bodens. Beschreibt dazu den Rand der Karte bis hinunter zum Tisch */
  function netz(G) {
    const { width: B, height: LZ } = G.parameters, nx = Math.round(B / vx / 2) * 2, nz = Math.round(LZ * 8 / 2) * 2; // Feldmitten liegen auf Würfelkanten, quer also um einen halben Würfel versetzt
    const x0 = (.5 - nx / 2) * vx, dunkel = new Map(), nacht = (f, k) => { const s = f + k; if (!dunkel.has(s)) dunkel.set(s, '#' + new T.Color(f).multiplyScalar(k).getHexString()); return dunkel.get(s); };
    // Kleinkram aus halben Würfeln: Halme, Blumen, Kiesel. Die Feldmitte bleibt frei
    const dazu = []; if (!spar) for (let r = -1; r <= H; r++) for (let c = -1; c <= W; c++) {
      const t = zelle(c, r), [a, b] = mitte(c, r), L = { E: gruen ? ['#a8e060', '#5da535', '#a8e060', '#ffffff', '#ffd23e', '#ff7a6b'] : ['#f3d684', '#b5843a', '#c79a44'], W: gruen ? ['#6cbb48', '#3a7a2c'] : ['#cfbd62', '#857433'], S: ['#fff0b8', '#c99f54', '#b98f4a'], V: ['#d8f25a', '#b887d4', '#5f3780'], R: ['#c9cad0', '#7f818c'], T: ['#d0c6b8', '#77695c', '#b5653f'] }[t]; if (!L) continue;
      const frei = (x, z) => (strasse?.abstand(x, z) ?? 1) > BREITE + .1, n = { E: 9, W: 6, S: 4, V: 6, R: 3, T: 7 }[t]; for (let i = 0; i < n; i++) {
        const w = wurf(c, r, i + 40) * 6.283, l = .42 + wurf(c, r, i + 60) * .4, x = x0 + (Math.round((a + Math.cos(w) * l - x0) / vx * 2)) * vx / 2, z = b + Math.round(Math.sin(w) * l * 16) / 16, y = hoch(t) * HOCH, f = L[wurf(c, r, i + 80) * L.length | 0], h = (t === 'E' || t === 'W') && wurf(c, r, i + 100) > .55 ? 2 : 1;
        if (!frei(x, z) || Math.abs(x) > B / 2 - .1 || Math.abs(z) > LZ / 2 - .1) continue; dazu.push([x, x + vx / 2, y, y + h / 16, z, z + .0625, f]); if (h > 1 && !gruen) continue; if (h > 1) dazu.push([x + vx / 2, x + vx, y, y + .0625, z, z + .0625, '#5da535']);
      }
    }
    return saeulen({ nx, nz, x0, z0: -nz / 16, d: [vx, HOCH, .125], unten: TIEF, dazu, saeule: (i, j) => { const s = saeule(x0 + (i + .5) * vx, -nz / 16 + (j + .5) / 8, i, j); if (s.f.at(-1) === '~') s.f = nacht(s.f.slice(0, -1), .42); return s; } });
  }
  return { hoehe, netz, feld, hoch: (x, z) => { const [c, r, a, b] = feld(x, z); return auf(c, r, x - a, z - b) * HOCH; }, art: (x, z) => { const [c, r] = feld(x, z); return zelle(c, r); }, mitte };
}
