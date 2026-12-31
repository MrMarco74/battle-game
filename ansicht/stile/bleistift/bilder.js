// Schilder, Beschriftungen, Rauch und Feuer des Bleistifts: alles mit wenigen Strichen auf die Leinwand gezeichnet.
import { tx } from '../../../app/sprache.js';
import { bild, zufall } from '../gemeinsam/grund.js';
import { gross, handText, strich, schraffur } from '../gemeinsam/schrift.js';
import { HAUFEN, kreis } from '../gemeinsam/wirkung.js';

export const SEITE = { '#5aa0f2': '#2a62c8', '#f0553c': '#d23a2c', '#5fd0a8': '#2f9a50' };
const WEISS = '#fbf9f2', GRAPHIT = '#26262c';

/** Schild einer Einheit: Seite, Lebenspunkte, Zeichen, Rang */
export function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const F = SEITE[farbe] ?? farbe, rn = zufall(lp * 13 + seite.charCodeAt(0));
  g.globalAlpha = matt ? .66 : 1; g.fillStyle = WEISS; g.fillRect(5, 5, 181, 69); g.fillStyle = F; g.fillRect(9, 9, 54, 61); g.globalAlpha *= .35; schraffur(g, 9, 9, 54, 61, rn, '#ffffff', 9); g.globalAlpha = matt ? .66 : 1; strich(g, [[7, 8], [184, 6], [186, 72], [6, 73]], rn, 4.5, GRAPHIT, true);
  const Z = seite === 'B' ? [[36, 14], [56, 39], [36, 65], [16, 39]] : [[36, 16], [57, 61], [15, 61]]; g.fillStyle = WEISS; g.beginPath(); for (const p of Z) g.lineTo(...p); g.fill(); strich(g, Z, rn, 2.5, GRAPHIT, true);
  handText(g, lp, zeichen ? 104 : 124, 33, 34, lp < 35 ? '#b8281e' : '#1c1c22', 7, rn); if (zeichen) handText(g, zeichen, 163, 34, 25, '#33333a', 5.5, rn);
  g.fillStyle = '#d9d6cc'; g.fillRect(70, 59, 110, 8); g.fillStyle = lp < 35 ? '#d23a2c' : F; g.fillRect(70, 59, 1.1 * lp, 8);
  if (rg) { g.fillStyle = WEISS; g.beginPath(); g.arc(227, 40, 32, 0, 7); g.fill(); strich(g, kreis(227, 40, 31, 16, 1.06), rn, 4, GRAPHIT); g.save(); g.filter = 'grayscale(1) brightness(.35) contrast(1.6)'; g.translate(227, 40); g.scale(1.12, 1.12); winkel(g, 0, 0, rg); g.restore(); }
}

/** Übrige Beschriftungen auf der Karte: Schadenszahlen, Buchstaben der Gebäude, Fragezeichen */
export function zeichnung(c, was, s = '?', farbe = '#c9c4ba') {
  const rn = zufall(String(s).length * 97 + 5), g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height); g.globalAlpha = 1;
  if (was === 'text') { const h = Math.min(50, 6 * (c.width - 34) / (gross(s).length * 5.4)); for (const [f, d] of [[WEISS, h * .52], [GRAPHIT, h * .18]]) handText(g, s, c.width / 2, 50, h, f, d, zufall(3)); return; }
  const m = c.width / 2, r = m * .82; g.fillStyle = WEISS; g.beginPath(); g.arc(m, m, r, 0, 7); g.fill();
  strich(g, kreis(m, m, r, 15, 1.08), rn, m * .15, was === 'frage' ? '#4a4a52' : SEITE[farbe] ?? '#4a4a52'); handText(g, was === 'frage' ? '?' : s, m, m, m * (s.length > 1 ? .66 : .9), GRAPHIT, m * .17, rn);
}

/** Anzeige im Zweikampf als Leinwand */
export function tafel(el, u) {
  let c = el.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); el.append(c); } const F = SEITE[u.farbe] ?? u.farbe, zusatz = u.zusatz ?? '';
  c.width = 760; c.height = 150; c.style.cssText = 'width:min(380px,94%);height:auto'; const g = c.getContext('2d'), rn = zufall(u.name.length * 31 + 3);
  g.fillStyle = WEISS; g.fillRect(8, 8, 744, 134); g.fillStyle = F; g.fillRect(10, 10, 12, 130); strich(g, [[8, 9], [752, 7], [750, 141], [9, 143]], rn, 4, GRAPHIT, true); const n = (s, x, y, h, d, q = GRAPHIT) => handText(g, s, x + (gross(s).length * 5.4 - 1.4) * h / 12, y, h, q, d, rn);
  n(u.name, 36, 40, 32, 5.5); handText(g, tx`${u.lp} LP`, 660, 40, 32, GRAPHIT, 5.5, rn); n(zusatz, 36, 121, 19, 3.2, '#4c4c54');
  const L = 696 * u.lp / 100; g.globalAlpha = .55; g.fillStyle = F; g.fillRect(36, 72, L, 24); g.globalAlpha = 1; schraffur(g, 36, 72, L, 24, rn, F, 6); strich(g, [[36, 71], [732, 72], [731, 97], [35, 96]], rn, 3, GRAPHIT, true);
}

/** Loser Strichzug: dick in der Mitte, dünn an den Enden, daneben ein zweiter blasser */
function zug(g, P, dick, farbe, rn, mal = 2) {
  g.strokeStyle = farbe; g.lineCap = g.lineJoin = 'round';
  for (let k = 0; k < mal; k++) { const o = [(rn() - .5) * dick * 1.6 * k, (rn() - .5) * dick * 1.6 * k]; g.globalAlpha = k ? .5 : .95; for (let i = 1; i < P.length; i++) { const t = i / (P.length - 1); g.lineWidth = dick * (.45 + .75 * Math.sin(Math.PI * Math.min(.95, t * .9 + .08))); g.beginPath(); g.moveTo(P[i - 1][0] + o[0], P[i - 1][1] + o[1]); g.lineTo(P[i][0] + o[0], P[i][1] + o[1]); g.stroke(); } } g.globalAlpha = 1;
}
const wirbel = (x, y, r, w0, um = 1.7) => Array.from({ length: 34 }, (_, i) => { const t = i / 33, w = w0 + t * um * 6.283, q = r * (1 - t * .82); return [x + Math.cos(w) * q, y + Math.sin(w) * q]; });

/** Rauch: weisse Ballen, die sich einrollen, unten mit Schraffur */
export const rauchbild = () => bild(256, 256, g => {
  const rn = zufall(12), B = HAUFEN.map(([x, y, r]) => [x * 8, y * 8, r * 8]);
  g.fillStyle = '#ffffff'; for (const [x, y, r] of B) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-atop'; const v = g.createLinearGradient(70, 40, 175, 230); v.addColorStop(.3, '#8a8a9000'); v.addColorStop(1, '#6c6c7470'); g.fillStyle = v; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) { const x = 70 + i * 6.4, y = 214 - (i % 3) * 7; zug(g, [[x - 14, y + 20], [x + 12, y - 26 - (i % 4) * 9]], 2.2, '#3a3a42', rn, 1); }
  B.forEach(([x, y, r], i) => zug(g, wirbel(x, y, r * .95, 2.6 + i * 1.9, i % 2 ? 1.25 : -1.35), 3, '#34343c', rn)); g.globalCompositeOperation = 'source-over';
});
/** Feuer als Ausradiertes: heller Kern, Bündel aus Strichen nach aussen. farbe: Buntstift, darf fehlen */
export const feuerbild = (saat, n, farbe) => bild(256, 256, g => {
  const rn = zufall(saat), Z = Array.from({ length: n * 2 }, (_, i) => { const w = i / n * 3.1416, r = i % 2 ? 72 : 92 + rn() * 26; return [128 + Math.cos(w) * r, 128 + Math.sin(w) * r]; }); g.fillStyle = '#ffffff'; g.beginPath(); for (const p of Z) g.lineTo(...p); g.fill();
  const strahl = (w, a, b, d, f) => zug(g, [0, .33, .66, 1].map(t => [128 + Math.cos(w + t * .05) * (a + (b - a) * t), 128 + Math.sin(w + t * .05) * (a + (b - a) * t)]), d, f, rn, 1);
  for (let i = 0; i < n; i++) { const w = i / n * 6.283 + rn() * .1, lang = i % 3 === 0; for (let k = 0; k < 3; k++) strahl(w + (k - 1) * .075, 50 + rn() * 16, (lang ? 104 : 80) + rn() * 18, lang ? 3 : 2.2, k === 1 && farbe ? farbe : '#3a3a42'); }
  if (farbe) for (let i = 0; i < n * 2; i++) strahl(rn() * 6.283, 26 + rn() * 12, 52 + rn() * 26, 5, i % 3 ? farbe : '#e88a2a');
  zug(g, Array.from({ length: 23 }, (_, i) => { const w = i / 22 * 6.6, r = i % 2 ? 34 : 52 + rn() * 12; return [128 + Math.cos(w) * r, 128 + Math.sin(w) * r]; }), 2.8, '#3a3a42', rn);
});
