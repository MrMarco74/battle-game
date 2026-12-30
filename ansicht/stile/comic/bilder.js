// Gezeichnete Bilder des Comics: Lautwörter, Explosion, Rauch.
import { bild, zufall } from '../gemeinsam/grund.js';
import { HAUFEN } from '../gemeinsam/wirkung.js';

const TINTE = '#160c26';

// ---- Lautwörter: jeder Buchstabe ist ein eigener Linienzug, keine Schriftart ----
const BUCHSTABEN = {
  W: [[[0, 0], [.24, 1], [.5, .3], [.76, 1], [1, -.05]]], U: [[[0, 0], [.03, .72], [.28, 1], [.72, 1], [.97, .72], [1, 0]]], M: [[[0, 1], [.1, 0], [.5, .62], [.9, 0], [1, 1]]],
  K: [[[0, 0], [0, 1]], [[.9, 0], [.08, .55], [.95, 1.05]]], R: [[[0, 1.02], [0, .02], [.7, .02], [.92, .28], [.66, .54], [.06, .54]], [[.45, .54], [.95, 1.04]]], A: [[[0, 1.04], [.5, 0], [1, 1.04]], [[.24, .68], [.76, .68]]],
  T: [[[-.02, .02], [1.02, .02]], [[.5, .02], [.5, 1.04]]], Z: [[[0, .02], [.95, .02], [.04, 1], [1, 1]]], C: [[[1, .14], [.68, 0], [.2, .08], [0, .5], [.2, .92], [.68, 1], [1, .86]]], P: [[[0, 1.04], [0, .02], [.72, .02], [.94, .3], [.7, .58], [.05, .58]]], F: [[[.98, .02], [0, .02], [0, 1.04]], [[.05, .5], [.75, .5]]],
};
const LAUTE = { kanone: 'WUMM', mg: 'RATATA', rakete: 'KRAWUMM', strahl: 'ZAPP', dorn: 'ZACK', sporen: 'PUFF', haubitze: 'KRAWUMM', schiffsgeschuetz: 'KRAWUMM', torpedo: 'KRAWUMM' };
const LAUTFARBE = { kanone: ['#fff04a', '#ff8a1c', '#e8342a'], strahl: ['#ffffff', '#ffd0f0', '#d82a78'], dorn: ['#f4ff70', '#9be02c', '#2c8a3a'], sporen: ['#ffd8ff', '#e078f0', '#7a30b0'] };
/** Freigestelltes Lautwort auf einem Bogen, ohne Grund: Es soll wenig verdecken */
export function lautbild(waffe) {
  const wort = LAUTE[waffe] ?? 'WUMM', [f1, f2, f3] = LAUTFARBE[waffe] ?? LAUTFARBE.kanone, rn = zufall(wort.length * 977 + 5);
  return bild(768, 320, g => {
    g.translate(384, 170); g.lineJoin = 'miter'; g.miterLimit = 3;
    const n = wort.length, breit = 660 / Math.max(n, 4), L = [...wort].map((z, i) => { const e = (i + .5) / n * 2 - 1, k = 1.1 - .25 * e * e; return { z, x: e * breit * n / 2 * .92, y: e * e * 34 - 8 - e * 14, w: e * .13 + (rn() - .5) * .12, b: breit * .62 * k, h: Math.min(190, breit * 1.05 + 50) * k }; });
    const zug = (dicke, farbe, dx = 0, dy = 0) => { for (const q of L) { g.save(); g.translate(q.x + dx, q.y + dy); g.rotate(q.w); g.transform(1, 0, -.14, 1, 0, 0); g.beginPath(); for (const l of BUCHSTABEN[q.z]) l.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo']((a - .5) * q.b, (b - .5) * q.h)); g.lineWidth = dicke * Math.max(.72, breit / 165); g.strokeStyle = farbe; g.stroke(); g.restore(); } };
    zug(74, TINTE, 9, 11); zug(74, TINTE); zug(58, '#ffffff'); zug(43, TINTE);
    const v = g.createLinearGradient(0, -90, 0, 90); v.addColorStop(0, f1); v.addColorStop(.48, f1); v.addColorStop(.52, f2); v.addColorStop(1, f3); zug(29, v);
  });
}

// ---- Explosion: Tempolinien, darüber Zacken in Lagen, jede mit eigenem Rand ----
const zacken = (rn, n, ra, rb) => Array.from({ length: n * 2 }, (_, i) => { const w = (i + (rn() - .5) * .5) / n * Math.PI, r = i % 2 ? rb * (.9 + rn() * .2) : ra * (.72 + rn() * .28); return [256 + Math.cos(w) * r, 256 + Math.sin(w) * r]; });
const flaeche = (g, P, f, rand = 0) => { g.beginPath(); for (const p of P) g.lineTo(...p); g.closePath(); if (rand) { g.lineWidth = rand; g.strokeStyle = TINTE; g.lineJoin = 'miter'; g.miterLimit = 6; g.stroke(); } g.fillStyle = f; g.fill(); };
/** F: Farben von aussen nach innen. punkte: Farbe der Rasterpunkte in der äusseren Lage */
export const explosion = (saat, n, F, punkte) => bild(512, 512, g => {
  const rn = zufall(saat), aussen = zacken(rn, n, 196, 118);
  for (let i = 0; i < n * 3; i++) { const w = rn() * 6.283, a = 175 + rn() * 25, b = Math.min(252, a + 26 + rn() * 50), d = .012 + rn() * .014; g.beginPath(); g.moveTo(256 + Math.cos(w - d) * a, 256 + Math.sin(w - d) * a); g.lineTo(256 + Math.cos(w) * b, 256 + Math.sin(w) * b); g.lineTo(256 + Math.cos(w + d) * a, 256 + Math.sin(w + d) * a); g.fillStyle = TINTE; g.fill(); }
  flaeche(g, aussen, F[0], 22); g.save(); g.clip(); g.fillStyle = punkte;
  for (let y = 40; y < 480; y += 15) for (let x = 40; x < 480; x += 15) { const X = x + (y / 15 & 1) * 7.5, d = Math.hypot(X - 256, y - 256); g.beginPath(); g.arc(X, y, Math.max(0, Math.min(6.5, (d - 95) / 13)), 0, 7); g.fill(); } g.restore();
  flaeche(g, zacken(rn, n, 142, 86), F[1], 7); flaeche(g, zacken(rn, n - 2, 100, 58), F[2]); flaeche(g, zacken(rn, n - 3, 62, 36), '#ffffff');
});

/** Rauch: Ballen mit kräftigem Umriss, Schattensichel, Rasterpunkten und Innenbögen */
export const rauchwolke = () => bild(256, 256, g => {
  const K = HAUFEN.map(([x, y, r]) => [x * 8, y * 8, r * 8.2]), alle = (d, f) => { g.fillStyle = f; for (const [x, y, r] of K) { g.beginPath(); g.arc(x, y, r + d, 0, 7); g.fill(); } };
  alle(9, TINTE); alle(0, '#a9a2c0'); g.save(); g.globalCompositeOperation = 'source-atop'; g.beginPath(); for (const [x, y, r] of K) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.clip();
  g.fillStyle = '#d2cce2'; for (let y = 0; y < 256; y += 11) for (let x = 0; x < 256; x += 11) { g.beginPath(); g.arc(x + (y / 11 & 1) * 5.5, y, 3.4, 0, 7); g.fill(); }
  g.translate(-11, -16); alle(-5, '#ffffff'); g.restore();
  g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = TINTE; for (const [i, w] of [[1, .2], [2, 1.9], [5, .9], [3, 5.6]]) { const [x, y, r] = K[i]; g.beginPath(); g.arc(x, y, r * .82, w, w + 1.15); g.stroke(); }
});
