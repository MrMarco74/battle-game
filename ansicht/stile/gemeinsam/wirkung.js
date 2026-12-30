// Gemalte Wolken, Blitze und Sterne für Explosionen und Rauch.
import * as T from 'three';
import { bild, zufall } from './grund.js';

/** Kreisscheiben im Punktraster, von aussen nach innen heller */
export const ball = (g, m, K, L) => L.forEach(([k, f], i) => { g.fillStyle = f; for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) if (K.some(([a, b, r]) => Math.hypot(x + .5 - a - i * -.6, y + .5 - b + i * .9) < r * k)) g.fillRect(x, y, 1, 1); });
export const HAUFEN = [[16, 11, 6.5], [10, 14.5, 5.5], [22, 14.5, 5.8], [12.5, 20.5, 5.8], [19.5, 20.5, 6], [16, 16.5, 7]];
/** Vieleck mit Facetten, wie eine Kugel aus wenigen Flächen */
export const klumpen = (g, x, y, r, rn) => { const n = 7, w0 = rn() * 6, a = i => [x + Math.cos(w0 + i / n * 6.283) * r, y + Math.sin(w0 + i / n * 6.283) * r], b = i => [x + Math.cos(w0 + (i + .5) / n * 6.283) * r * .5 - r * .12, y + Math.sin(w0 + (i + .5) / n * 6.283) * r * .5 - r * .15], F = P => { const my = P.reduce((s, q) => s + q[1], 0) / 3 - y, mx = P.reduce((s, q) => s + q[0], 0) / 3 - x, l = 224 - (my * .75 + mx * .35) / r * 52 | 0; g.fillStyle = g.strokeStyle = `rgb(${l},${l - 2},${l + 4})`; g.lineWidth = 1; g.beginPath(); for (const q of P) g.lineTo(...q); g.closePath(); g.fill(); g.stroke(); }; for (let i = 0; i < n; i++) { F([a(i), a(i + 1), b(i)]); F([b(i), b(i + 1), a(i + 1)]); F([b(i), b(i + 1), [x - r * .12, y - r * .15]]); } };
export const kritzel = (g, rn, P, dick, mal = 2) => { g.lineWidth = dick; g.lineCap = g.lineJoin = 'round'; for (let k = 0; k < mal; k++) { g.beginPath(); for (const [x, y] of P) g.lineTo(x + (rn() - .5) * 7, y + (rn() - .5) * 7); g.stroke(); } };
export const kreis = (x, y, r, n = 18, zu = 1.1) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * 6.283 * zu) * r, y + Math.sin(i / n * 6.283 * zu) * r]), stern = (n, ra, rb, rn) => Array.from({ length: n * 2 + 1 }, (_, i) => { const w = i % (n * 2) / n * Math.PI, r = i % 2 ? rb : ra * (.75 + (Math.sin(i * 7.3) + 1) * .13); return [128 + Math.cos(w) * r, 128 + Math.sin(w) * r]; });
/** Bild ohne Weichzeichnen, für grobe Pixel */
export const kachelbild = (n, f) => { const t = bild(n, n, f); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; return t; };
/**
 * Explosionen und Rauch springen auf und schrumpfen weg, statt durchsichtig zu verblassen: ergibt den Haken wirkung.
 * tone(farbe, hell) mischt einmal die Farbe, stufen macht die Bewegung ruckelig, dreh gibt jeder Wolke eine eigene Lage.
 */
export const schrumpfe = ({ tone, stufen = 0, dreh = true }) => (o, t, gr, hell) => {
  const q = stufen ? Math.floor(t * stufen) / stufen : t;
  if (!o.userData.f) { o.userData.f = true; tone(o.material.color, hell); if (dreh) o.material.rotation = Math.random() * 6; }
  o.material.opacity = 1; o.scale.setScalar(gr * (hell ? .8 : 1) * (.45 + .6 * Math.sqrt(q)) * (q > .65 ? (1 - q) / .35 : 1) + .001);
};

/** Fliegende Brocken in Weltgrösse. form und stoff eines Brockens, farben zum Auslosen. zeige(x) stellt sie auf den Zeitpunkt 0 bis 1, weg() räumt auf (form bleibt) */
export function splitter(S, ort, n, kraft, { form, stoff, farben, saat = 5 }) {
  const rn = zufall(saat + Math.round(ort.x * 90 + ort.z * 170) ** 2 % 9973 + 1), I = new T.InstancedMesh(form, stoff, n), D = new T.Object3D(), F = farben.map(f => new T.Color(f));
  const L = Array.from({ length: n }, (_, i) => { I.setColorAt(i, F[rn() * F.length | 0]); const v = kraft * (.35 + rn() * .8); return [rn() * 6.283, v, 2 + rn() * 3.2 * kraft, .6 + rn() * 1.7, rn() * 6]; }); I.frustumCulled = false; I.castShadow = true; S.add(I);
  return { zeige(x) { L.forEach(([w, v, h, k, d], i) => { D.position.set(ort.x + Math.cos(w) * v * x * 1.5, Math.max(ort.y + .06, ort.y + h * x - 5.2 * x * x), ort.z + Math.sin(w) * v * x * 1.5); D.rotation.set(d * x, d * x * .7, 0); D.scale.setScalar(k * (x > .65 ? (1 - x) / .35 : 1) + .001); D.updateMatrix(); I.setMatrixAt(i, D.matrix); }); I.instanceMatrix.needsUpdate = true; }, weg() { I.removeFromParent(); stoff.dispose(); I.dispose(); } };
}
