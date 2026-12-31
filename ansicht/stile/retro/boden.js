// Malt den Boden einer Karte Punkt für Punkt in Farbnummern: Landarten mit ausgefransten Grenzen, Ufer, Straßen, Felder,
// Krater, dazu die Liste der Bäume, Felsen und Ruinen. Reine Rechnung ohne Browser; gleiche Karte, gleiches Bild.
import { NR, B, RH, RAND, mitte, kante, NACHBARN, RICHTUNG, SECHSECK, GLANZ, LUT, ton } from './bild.js';

const N = 256, M = N - 1; // Kantenlänge der kachelbaren Rauschtafeln
const wuerfel = s => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1831565813 | 0; let t = s ^ (s >>> 13); t = Math.imul(t, 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
/** Kachelbares, geglättetes Rauschen mit Mittel 0 und Streuung 1. weite: Körnung in Punkten (senkrecht gestaucht wie die Ansicht) */
function rausch(keim, weite, oktaven = 2) {
  const o = new Float32Array(N * N), r = wuerfel(keim);
  for (let k = 0, g = 1; k < oktaven; k++, g /= 2) {
    const nx = Math.max(2, Math.round(N / weite * 2 ** k)), ny = Math.max(2, Math.round(N / weite / .7 * 2 ** k)), a = Float32Array.from({ length: nx * ny }, r), s = t => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) { const v = y * ny / N, j = v | 0, fy = s(v - j), A = (j % ny) * nx, C = ((j + 1) % ny) * nx; for (let x = 0; x < N; x++) { const u = x * nx / N, i = u | 0, fx = s(u - i), i2 = (i + 1) % nx; o[y * N + x] += g * ((a[A + i] * (1 - fx) + a[A + i2] * fx) * (1 - fy) + (a[C + i] * (1 - fx) + a[C + i2] * fx) * fy); } }
  }
  let m = 0, q = 0; for (const v of o) m += v; m /= o.length; for (const v of o) q += (v - m) ** 2; q = Math.sqrt(q / o.length); for (let i = 0; i < o.length; i++) o[i] = (o[i] - m) / q; return o;
}
let R = null; const tafeln = () => (R ??= { n1: rausch(11, 32), n2: rausch(23, 8), n3: rausch(37, 3.4, 1), fein: Float32Array.from({ length: N * N }, wuerfel(5)), k: Array.from({ length: 7 }, (_, i) => rausch(101 + i * 17, 14, 3)) });

// Für jeden Punkt der wiederkehrenden Kachel (48 x 56) die Felder ringsum mit ihrem Gewicht
let nah = null;
const gewichte = () => {
  if (nah) return nah; nah = [];
  for (let y = 0; y < 2 * RH; y++) for (let x = 0; x < B; x++) {
    const L = []; for (let b = -2; b < 4; b++) for (let a = -2; a < 3; a++) { const dx = a * B + (b & 1) * 24 + 24 - x - .5, dy = (b * RH + 19 - y - .5) * 1.4846, g = Math.exp(-(dx * dx + dy * dy) / 330); if (g > .004) L.push([a, b, g]); }
    const s = L.reduce((t, q) => t + q[2], 0); nah.push(L.map(([a, b, g]) => [a, b, g / s]));
  }
  return nah;
};
const KLASSE = { E: 0, W: 1, G: 2, S: 3, A: 3, V: 4, '~': 5, M: 5, N: 5, T: 6, R: 6, K: 0, H: 0, B: 0, F: 0 };
/** Abstand in Punkten bis zum nächsten Punkt mit maske = 1 (grob, zwei Durchgänge) */
function weite(maske, w, h) {
  const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = maske[i] ? 0 : 99;
  for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) { let v = d[i]; if (!v) continue; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - w] + 1.35); if (x) v = Math.min(v, d[i - w - 1] + 1.68); if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1.68); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1, i = y * w + x; x >= 0; x--, i--) { let v = d[i]; if (!v) continue; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1.35); if (x) v = Math.min(v, d[i + w - 1] + 1.68); if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1.68); } d[i] = v; }
  return d;
}

/** karte: { W, H, gelaende: [Zeile …], gruen, gebaeude: [{x, y, art}], fest: Map „x,y“ → Bildname } → { w, h, p, dinge: [{ name, x, y, tief, feld, mitte }], wasser } */
export function maleBoden({ W, H, gelaende, gruen = false, gebaeude = [], sperren = [], nullpunkt = null, flut = null, narben = [] }) {
  const { n1, n2, n3, fein, k: rk } = tafeln(), G = gewichte(), [w, h] = kante(W, H), o = new Uint8Array(w * h), kl = new Uint8Array(w * h), bau = new Set(gebaeude.map(g => g.x + ',' + g.y));
  const art = (x, y) => gelaende[y < 0 ? 0 : y >= H ? H - 1 : y][x < 0 ? 0 : x >= W ? W - 1 : x];
  const um = (x, y) => NACHBARN[y & 1].map(([a, b]) => [x + a, y + b]);
  // Straßen und Bauplätze nehmen den Boden der Umgebung an
  const BX = W + 2 * RAND + 6, feldKlasse = new Uint8Array(BX * (H + 2 * RAND + 8)), tiefsee = new Float32Array(feldKlasse.length), kf = (x, y) => (y + RAND + 3) * BX + x + RAND + 3;
  for (let y = -RAND - 3; y < H + RAND + 4; y++) for (let x = -RAND - 3; x < W + RAND + 3; x++) {
    const t = art(x, y); let c = KLASSE[t];
    if (t === 'P' || (bau.has(x + ',' + y) && !'~MN'.includes(t))) { const z = [0, 0, 0, 0, 0, 0, 0]; for (const [a, b] of um(x, y)) { const q = art(a, b), e = KLASSE[q]; if (e !== undefined && e !== 5) z[e === 1 || e === 2 ? 0 : e] += q === 'E' ? 1.1 : 1; } if (z[6] >= 1 && t === 'P') z[6] += 1; c = z.indexOf(Math.max(...z)); if (!Math.max(...z)) c = t === 'P' ? 6 : 0; }
    feldKlasse[kf(x, y)] = c ?? 0; tiefsee[kf(x, y)] = t === 'M' ? Math.min(1, um(x, y).filter(q => art(...q) === 'M').length / 3) : 0; // einzelne tiefe Felder geben keine Flecken
  }
  const da = [0, 0, 0, 0, 0, 0, 0]; for (const c of feldKlasse) da[c] = 1;
  const see = new Float32Array(w * h), g = new Float32Array(7);
  for (let y = 0; y < h; y++) {
    const yy = y - RAND * RH, py = ((yy % (2 * RH)) + 2 * RH) % (2 * RH), r0 = Math.floor(yy / (2 * RH)) * 2;
    for (let x = 0, i = y * w; x < w; x++, i++) {
      const xx = x - RAND * B, px = ((xx % B) + B) % B, c0 = Math.floor(xx / B), L = G[py * B + px], q = (y & M) * N + (x & M); g.fill(0); let m = 0;
      for (const [a, b, v] of L) { const f = kf(c0 + a, r0 + b); g[feldKlasse[f]] += v; if (tiefsee[f]) m += v; }
      let best = 0, bv = -9; for (let c = 0; c < 7; c++) if (da[c] && g[c] > .02) { const v = g[c] + rk[c][q] * (c === 5 ? .055 : .1); if (v > bv) { bv = v; best = c; } } kl[i] = best; see[i] = m;
    }
  }
  const was = new Uint8Array(w * h), nichtWas = new Uint8Array(w * h), nichtGras = new Uint8Array(w * h); let hatWasser = false; for (let i = 0; i < kl.length; i++) { was[i] = kl[i] === 5 ? 1 : 0; nichtWas[i] = 1 - was[i]; if (was[i]) hatWasser = true; nichtGras[i] = kl[i] === 0 || kl[i] === 1 ? 1 : 0; }
  const tief = hatWasser ? weite(nichtWas, w, h) : null, land = hatWasser ? weite(was, w, h) : null, amGras = weite(nichtGras, w, h);
  const R_ = NR, st = (r, v) => r[v < 0 ? 0 : v > r.length - 1 ? r.length - 1 : Math.round(v)];
  // Grasland: sattes Tal oder trockene Steppe
  const GRAS = gruen ? R_.gras : [R_.gras[0], R_.gras[1], R_.erde[2], R_.gras[3], R_.gras[4], R_.erde[5], R_.erde[6]], grasMitte = gruen ? 3.1 : 3.7;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const q = (y & M) * N + (x & M), q2 = ((y + 97) & M) * N + ((x + 53) & M), a = n1[q], b = n2[q], c = n3[q], f = fein[q2]; let v;
    switch (kl[i]) {
      case 0: { v = st(GRAS, grasMitte + a * .42 + b * .38 + (f > .94 ? 1 : 0) - (f < .06 ? 1 : 0)); const kahl = a * .8 + b * .45 + c * .25 + (gruen ? 0 : .35); if (kahl > 1.5) v = st(R_.erde, 3.3 + b * .4 + c * .35); else if (kahl > 1.25 && f > .5) v = R_.erde[3]; break; }
      case 1: v = c > 1.35 ? R_.erde[1] : st(R_.wald, 1.4 + b * .5 + (f > .9 ? 1.2 : 0) - (f < .1 ? 1 : 0)); break;
      case 2: { const p = ((y - 1) & M) * N + ((x - 1) & M), k = (n2[q] + a - n2[p] - n1[p]) * 2.2; v = b + c * .4 < -1.75 ? R_.erde[2] : st(R_.beton, 2.2 + k + a * .3 + c * .35); break; }
      case 3: { const s = Math.sin((y + a * 3 + b * .8) * .8); v = st(R_.erde, 5.5 + (s > .9 && c > 0 ? .7 : 0) - (s < -.93 && c > .2 ? .7 : 0) + a * .38 + (f > .965 ? 1 : 0) - (f < .03 ? 1.4 : 0)); break; }
      case 4: v = b + c * .5 > 1.55 ? R_.pflanze[1] : st([...R_.violett, R_.erde[1], R_.erde[2]], 1.6 + b * .9 + c * .5); if (f > .985) v = R_.pflanze[2]; break;
      case 6: v = Math.abs(b + c * .3 - .35) < .055 ? R_.beton[0] : a * .7 + b * .7 + c * .3 > 1 ? st(R_.erde, 2.7 + c * .5) : st(R_.beton, 1.75 + a * .5 + b * .38 + (f > .955 ? 1.8 : 0) - (f < .06 ? 1.2 : 0)); break;
      default: { // Wasser: außen hell, zur Mitte hin tief, im offenen Meer noch eine Stufe dunkler
        const t = tief[i] + b * 1.6 - 1.2; v = st(R_.wasser, 4.1 - Math.min(t / 8, 2.1) - see[i] * .7 + (see[i] > .5 ? 0 : a * .2));
        const s = Math.sin(y * 1.15 + a * 2.4), l = (fein[q] + fein[(y & M) * N + ((x + 1) & M)] + fein[(y & M) * N + ((x + 2) & M)] + fein[(y & M) * N + ((x + 3) & M)] + fein[(y & M) * N + ((x + 4) & M)]) / 5;
        if (t > 5 && s > .8 && l > .62 + see[i] * .07) v = GLANZ[(x >> 3) + (y >> 1) & 1 ? 0 : 1 + ((x >> 4) & 1)]; else if (t > 5 && s < -.84 && l < .4 - see[i] * .04) v = st(R_.wasser, 1.4 - see[i] * .6);
      }
    }
    if (kl[i] !== 5) {
      if (hatWasser) { const l = land[i] + b * .9; if (kl[i] !== 6 && kl[i] !== 2 || l < 3) { if (l < 2.2) v = R_.erde[3]; else if (l < 8 || (kl[i] === 3 && l < 12)) v = st(R_.erde, 5.9 + c * .4 + b * .3 - (l < 4 ? .8 : 0)); else if (l < 11 && f > .45 && kl[i] === 0) v = GRAS[4]; } }
      // Grasbüschel greifen auf Fels, Sand und Schutt über
      const s = amGras[i]; if (s > 0 && s < 7 && kl[i] > 1) { if (f * 7 > s + 1.2 && c > -.4) v = st(GRAS, 2.3 + b * .6); else if (s < 1.5 && y && kl[i - w] < 2) v = GRAS[1]; }
    }
    o[i] = v;
  }
  if (hatWasser) for (let x = 0; x < w; x++) for (let y = 1, lauf = 9; y < h; y++) { // Böschung am Nordufer, davor Schaum
    const i = y * w + x; if (!was[i]) { lauf = 0; continue; } lauf++; const q = (y & M) * N + (x & M), t = tief[i] + n2[q] * .9;
    if (lauf < 6) o[i] = [R_.erde[2], R_.erde[1], R_.erde[0], R_.wasser[0], R_.wasser[1]][lauf - 1]; else if (lauf === 6 && n3[q] > -.6) o[i] = R_.wasser[5];
    else if (t > 1 && t < 2.7 && n3[q] > -.7) o[i] = R_.wasser[n3[q] > .9 ? 6 : 5];
  }
  // Büschel, Blumen, Steinchen
  const rnd = wuerfel(W * 7919 + H * 104729);
  for (let n = 0; n < w * h / 210; n++) {
    const x = 5 + (rnd() * (w - 10) | 0), y = 5 + (rnd() * (h - 10) | 0), i = y * w + x, z = rnd(), v = rnd(); if (kl[i] || kl[i + 3] || kl[i - 3]) { if (kl[i] === 3 && z < .3) { o[i] = R_.erde[3]; o[i + 1] = R_.erde[7]; } continue; }
    if (z < .06 && gruen) { o[i] = v < .5 ? R_.gelb[1] : v < .8 ? R_.hell[0] : R_.rot[3]; o[i + w] = GRAS[1]; o[i - 1] = o[i + 1] = GRAS[2]; continue; }
    const c = GRAS[v < .45 ? 0 : v < .75 ? 1 : 5]; for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [0, -1], [2, -2]].slice(0, 3 + (z * 3 | 0))) o[i + b * w + a] = c;
  }
  strassen(); krater(); narbe(); if (nullpunkt) verbrenne();
  // Feldgrenzen: feine Punktlinie
  for (let y = -RAND; y < H + RAND; y++) for (let x = -RAND; x < W + RAND; x++) { const [a, b] = mitte(x, y); for (const [dy, von, bis] of SECHSECK) { const Y = b + dy; if (Y < 0 || Y >= h) continue; for (const X of dy < -9 ? [a + von, a + von + 1, a + bis] : [a + von]) if (X >= 0 && X < w && (X + Y) % 3 < 2) { const i = Y * w + X; o[i] = LUT.raster[o[i]]; } } }
  return { w, h, p: o, klasse: kl, dinge: dinge(), wasser: hatWasser };

  function strassen() {
    const d = new Float32Array(w * h).fill(99), strich = new Uint8Array(w * h), muster = new Map(); let gibt = false;
    const P = (x, y) => art(x, y) === 'P' && x >= -RAND && y >= -RAND && x < W + RAND && y < H + RAND;
    for (let y = -RAND; y < H + RAND; y++) for (let x = -RAND; x < W + RAND; x++) {
      if (!P(x, y)) continue; gibt = true; const [a, b] = mitte(x, y), an = um(x, y).flatMap(([p, q], i) => (P(p, q) && !((x < 0 || x >= W || y < 0 || y >= H) && (p < 0 || p >= W || q < 0 || q >= H)) ? [i] : [])), pk = [];
      const gerade = an.length === 2 && ![1, 5].includes(Math.abs(an[0] - an[1])); if (gerade) { const p = RICHTUNG[an[0]], q = RICHTUNG[an[1]]; for (let i = 0; i < 24; i++) { const t = i / 23; pk.push([((1 - t) ** 2 * p[0] + t * t * q[0]) / 2, ((1 - t) ** 2 * p[1] + t * t * q[1]) / 2, (t > .2 && t < .42) || (t > .58 && t < .8)]); } }
      else for (const i of an.length ? an : [0, 3]) for (let k = 0; k < 14; k++) pk.push([RICHTUNG[i][0] / 26 * k, RICHTUNG[i][1] / 26 * k, false]);
      for (const i of an) if (an.includes((i + 1) % 6)) { const [p, q] = [0, 1].map(k => (RICHTUNG[i][k] + RICHTUNG[(i + 1) % 6][k]) / 3); pk.push([p, q, false], [p * .7, q * .7, false]); } // drei Straßenfelder im Dreieck: Platz statt Loch
      const art_ = an.join(); let u = muster.get(art_); // Abstände je Straßenform nur einmal rechnen
      if (!u) { muster.set(art_, u = { d: new Float32Array(76 * 60), s: new Uint8Array(76 * 60) }); for (let Y = 0, i = 0; Y < 60; Y++) for (let X = 0; X < 76; X++, i++) { let m = 99; for (const [p, q, s] of pk) { const e = Math.hypot(X - 38 - p, (Y - 30 - q) * 1.4846); if (e < m) m = e; if (s && e < 1.1) u.s[i] = 1; } u.d[i] = m; } }
      for (let Y = Math.max(0, b - 30); Y < Math.min(h, b + 30); Y++) for (let X = Math.max(0, a - 38); X < Math.min(w, a + 38); X++) { const i = Y * w + X, k = (Y - b + 30) * 76 + X - a + 38; if (u.d[k] < d[i]) d[i] = u.d[k]; if (u.s[k]) strich[i] = 1; }
    }
    if (!gibt) return;
    for (let i = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (d[i] > 14) continue; const q = (y & M) * N + (x & M), b = n2[q], c = n3[q], f = fein[q], s = d[i] + b * .4;
      if (s < 11.6) o[i] = st(R_.beton, 3.1 + c * .5); if (s < 9.6) o[i] = R_.stahl[1];
      if (s < 8.8) { o[i] = st(R_.stahl, 3.3 + b * .3 + c * .25 + (f > .95 ? 1 : 0)); if (strich[i] && f > .15) o[i] = R_.beton[4]; else if (Math.abs(b - .5 + c * .15) < .06) o[i] = R_.stahl[1]; }
      if (s < 9.5 && b + c * .3 > 2) o[i] = R_.beton[1];
    }
  }
  function krater() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (art(x, y) !== 'K') continue; const [a, b] = mitte(x, y); if (nullpunkt && hitze(a, b).m < 1.7) continue;
      for (let Y = b - 19; Y < b + 19; Y++) for (let X = a - 27; X < a + 27; X++) { if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = (Y & M) * N + (X & M), i = Y * w + X, dx = (X - a) / 22, dy = (Y - b) / 14, r = Math.hypot(dx, dy) + n2[q] * .05; if (r > 1.22) continue;
        const licht = (-dx - dy) / Math.max(r, .2); // innen liegt die lichtzugewandte Wand im Schatten
        o[i] = r > 1 ? (fein[q] > (r - 1) * 4.4 ? st(R_.erde, 3 + licht * 1.1 + n3[q] * .4) : o[i]) : r > .82 ? st(R_.erde, 4 + licht * 1.6) : r > .45 ? st(R_.erde, 1.4 - licht * 1.3 + n3[q] * .4) : st(R_.stahl, .9 + n2[q] * .6); }
    }
  }
  /** Spuren der Weltraumwaffen: verbrannter Boden des Lasers (nicht, wo wieder Wald steht), kleine Krater der Stäbe. Wasser bleibt. */
  function narbe() {
    const brand = narben.filter(f => f.waffe === 'laser' && art(f.x, f.y) !== 'W').map(f => mitte(f.x, f.y)), asche = [R_.schwarz[0], R_.stahl[0], R_.erde[0], R_.stahl[1], R_.erde[1]], stufen = [.34, .56, .72].map(s => ton('#1a1614', s)), rund = (a, b, rx, ry, tu) => { for (let Y = Math.max(0, b - ry); Y < Math.min(h, b + ry); Y++) for (let X = Math.max(0, a - rx); X < Math.min(w, a + rx); X++) { const i = Y * w + X; if (kl[i] !== 5) tu(X, Y, i, (Y & M) * N + (X & M)); } };
    if (brand.length) {
      const fern = new Map(); for (const [a, b] of brand) rund(a, b, 44, 30, (X, Y, i) => { const d = Math.hypot(X - a, (Y - b) * 1.4846); if (d < (fern.get(i) ?? 99)) fern.set(i, d); });
      for (const [i, d] of fern) { const X = i % w, Y = i / w | 0, q = (Y & M) * N + (X & M), v = (2 - d / 25 + n2[q] * .2 + n1[q] * .08) * 2.4 + fein[q] * .9 - .45; if (v > .5) o[i] = (stufen[v < 1.4 ? 0 : v < 2.3 ? 1 : 2])[o[i]]; if (v > 2.5) o[i] = st(asche, 1.9 + n2[q] * .8 + n3[q] * .5 + (fein[q] > .93 ? 1.5 : 0)); }
    }
    for (const f of narben) if (f.waffe === 'staebe') { const [a, b] = mitte(f.x, f.y); rund(a, b, 20, 14, (X, Y, i, q) => {
      const dx = (X - a) / 13, dy = (Y - b) / 8.5, r = Math.hypot(dx, dy) + n2[q] * .05, licht = (-dx - dy) / Math.max(r, .2); if (r > 1.45) return;
      o[i] = r > 1 ? (fein[q] > (r - 1) * 2.4 ? st(R_.erde, 2.4 + licht + n3[q] * .4) : o[i]) : r > .74 ? st(R_.erde, 4.2 + licht * 1.7) : r > .35 ? st(R_.erde, 1.3 - licht * 1.3 + n3[q] * .3) : st(R_.stahl, .6 + n2[q] * .5); }); }
  }
  /** Lage zum Nullpunkt: m = Abstand in Halbmessern des großen Kraters, glut = wie stark der Boden verbrannt ist (0 bis 1), in Strahlen ausgefranst */
  function hitze(X, Y) {
    const [a, b] = mitte(nullpunkt.x, nullpunkt.y), dx = X - a, dy = (Y - b) * 1.4846, d = Math.hypot(dx, dy) || 1, q = (Y & M) * N + (X & M), strahl = n2[((dy / d * 40 + 90 | 0) & M) * N + ((dx / d * 40 + 90 | 0) & M)];
    return { dx, dy, d, q, m: d / 76 + n2[q] * .05 + n1[q] * .04, glut: Math.min(1, Math.max(0, 1.6 - d / 195 + strahl * .2 + n1[q] * .07)) };
  }
  /** Hier hat der Sprengkopf gezündet: ein breiter Krater mit aufgeworfenem Rand, ringsum verbranntes Land. Wasser bleibt. */
  function verbrenne() {
    const stufen = [.3, .52, .7].map(s => ton('#1a1614', s)), asche = [R_.schwarz[0], R_.stahl[0], R_.erde[0], R_.stahl[1], R_.erde[1]];
    for (let Y = 0, i = 0; Y < h; Y++) for (let X = 0; X < w; X++, i++) {
      if (kl[i] === 5) continue; const { dx, dy, d, q, m, glut } = hitze(X, Y), c = n3[q], f = fein[q], licht = (-dx - dy) / d;
      if (m < .3) o[i] = st(asche, .6 + n2[q] * .5 + c * .4);
      else if (m < .95) { const t = (m - .3) / .65; o[i] = st(R_.erde, .5 + t * 2.1 - licht * (.5 + t * .9) + (Math.sin(m * 26 + n2[q]) > .75 ? .7 : 0) + c * .35); }
      else if (m < 1.1) o[i] = st(R_.erde, 3.7 + licht * 1.5 + c * .3);
      else if (m < 1.6 && f > (m - 1.1) * 1.7) o[i] = st(R_.erde, 2.1 - (m - 1.1) * 2 + licht * .9 + c * .5);
      else if (glut > 0) { const v = glut * 3 + f * .9 - .45; o[i] = v < .5 ? o[i] : (stufen[v < 1.4 ? 0 : v < 2.3 ? 1 : 2])[o[i]]; }
    }
  }
  /** Was auf dem Boden steht. mitte: verdeckt eine Einheit im Feld und entfällt, sobald dort eine steht. vor: ebenso für die Einheit im Feld dahinter. */
  function dinge() {
    const zufallBei = (x, y) => fein[(y * 7 & M) * N + (x * 5 & M)];
    const L = [], r = wuerfel(W * 31 + H * 17 + 5), wahl = l => l[r() * l.length | 0], j = n => Math.round((r() * 2 - 1) * n), nadel = ['kiefer_0', 'kiefer_1', 'kiefer2_0', 'kiefer2_1'], laub = ['laubbaum_0', 'laubbaum_1', 'laubbaum_2', 'laubbaum_0', 'laubbaum2_0', 'laubbaum2_1'];
    const klasseBei = (x, y) => kl[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))], sperre = new Set(sperren.map(s => s.x + ',' + s.y));
    for (let y = -RAND; y < H + RAND; y++) for (let x = -RAND; x < W + RAND; x++) {
      const [a, b] = mitte(x, y), t = art(x, y), feld = x + ',' + y, stell = (name, dx, dy, weitere = {}) => L.push({ name, x: a + dx, y: b + dy, feld, ...weitere }), zufall = r(); if (bau.has(feld)) continue;
      if (t === 'W') { // je Gegend mehr Nadel- oder Laubwald, in grünen Tälern überwiegt Laub
        const p = (n1[((b >> 1) & M) * N + ((a >> 1) & M)] > (gruen ? .5 : -.4)) ? .88 : .16;
        for (const [dx, dy, m] of [[-15, -9], [0, -12], [14, -8], [-20, 1], [-7, -3, 1], [7, -2, 1], [20, 2], [-13, 9, 1], [1, 7, 1], [12, 10, 1], [-3, 15, 1]]) { const X = dx + j(3), Y = dy + j(2) + 3; if (klasseBei(a + X, b + Y) === 1 || klasseBei(a + X, b + Y) === 0) stell(wahl(r() < p ? nadel : laub), X, Y, { mitte: !!m, vor: dy < -7 && dx ? um(x, y)[dx < 0 ? 2 : 1].join() : null }); }
        if (r() < .5) stell(wahl(['busch_0', 'busch_1', 'stamm_0']), j(20), 17);
      } else if (t === 'G') {
        // Ketten: ein Gipfel je Feld, dazwischen Grate. Wo eine Einheit steht, bleibt nur Geröll am Rand
        stell(`berg_${zufall * 5 | 0}`, j(2), 11, { mitte: true }); stell('felsnadel_0', -17, -5, { nurBesetzt: true }); stell('fels_3', 17, -4, { nurBesetzt: true });
        for (const [k, i] of [[0, 0], [5, 1], [4, 2]]) { const [p, q] = um(x, y)[k]; if (art(p, q) === 'G' && !bau.has(p + ',' + q)) stell(`grat_${i}`, RICHTUNG[k][0] / 2, RICHTUNG[k][1] / 2 + 6, { mitte: true, auch: p + ',' + q }); }
      } else if (t === 'V') { stell('pilze', -13, 1, { mitte: true, matt: true }); stell(wahl(['totbaum_0', 'totbaum_1']), 14, -2, { hinten: true }); if (zufall > .5) stell('pilze', 12, 15, { mitte: true, matt: true, vor: um(x, y)[5].join() }); }
      else if (t === 'R') { stell(`ruinen_${zufall * 8 | 0}`, j(1), 6, { hinten: true }); if (r() < .4) stell('trockenbusch', wahl([-19, 19]), 14); }
      else if (t === 'T') stell(`schutt_${zufall * 4 | 0}`, j(2), 3, { hinten: true });
      else if ((t === 'E' || t === 'H') && zufall < (gruen ? .5 : .34)) { stell(wahl(gruen ? ['busch_0', 'busch_1', 'busch_0', 'stamm_1', 'laubbaum_1'] : ['trockenbusch', 'busch_1', 'stamm_0', 'totbaum_1', 'trockenbusch']), wahl([-17, 17]), wahl([-8, -11, 10]), { klein: true }); if (zufall < .16) stell(wahl(['busch_1', 'trockenbusch', 'busch_0']), wahl([-14, 13]), wahl([-9, 12]), { klein: true }); }
      else if (t === 'S' && zufall < .2) stell(wahl(['trockenbusch', 'stamm_1', 'totbaum_0']), wahl([-17, 17]), wahl([-6, 10]), { klein: true });
      else if (t === '~' && zufall < .05 && flut?.[y]?.[x] !== '#' && um(x, y).every(([p, q]) => '~M'.includes(art(p, q)))) stell(`riff_${zufall * 40 & 1}`, wahl([-14, 13]), wahl([-8, 9]));
    }
    if (nullpunkt) for (let i = L.length - 1; i >= 0; i--) { // Verbrannt: Fels bleibt, von Bäumen und Pilzen nur Stümpfe, im Krater nichts
      const q = L[i], { m, glut } = hitze(q.x, q.y), fels = /^(berg|grat|fels)/.test(q.name); if (m < (fels ? 1 : 1.45)) L.splice(i, 1); else if (!fels && glut > .35 && !/^(ruinen|schutt|riff)/.test(q.name)) { const v = zufallBei(q.x, q.y); if (v < .45) L.splice(i, 1); else q.name = v < .75 ? 'totbaum_' + (v < .6 ? 0 : 1) : 'stamm_' + (v < .88 ? 0 : 1); }
    }
    // Auf verbranntem Boden bleiben Stümpfe, über den Kratern der Stäbe steht kein Baum mehr
    const brand = new Set(), loch = new Set(); for (const f of narben) (f.waffe === 'laser' ? brand : f.waffe === 'staebe' ? loch : new Set()).add(f.x + ',' + f.y);
    if (brand.size || loch.size) for (let i = L.length - 1; i >= 0; i--) { const q = L[i], pflanze = !/^(berg|grat|fels|ruinen|schutt|riff)/.test(q.name); if (!pflanze) continue; if (loch.has(q.feld) && q.mitte) L.splice(i, 1); else if (brand.has(q.feld) && art(...q.feld.split(',').map(Number)) !== 'W') { const v = zufallBei(q.x, q.y); if (v < .3) L.splice(i, 1); else q.name = v < .65 ? 'totbaum_' + (v < .5 ? 0 : 1) : 'stamm_' + (v < .82 ? 0 : 1); } }
    return L.filter(q => !(sperre.has(q.feld) && q.klein)).sort((a, b) => a.y - b.y);
  }
}
