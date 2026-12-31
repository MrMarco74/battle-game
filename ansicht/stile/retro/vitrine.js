// Einzelansicht im Lexikon: die Einheit groß auf einem Bildschirm, daneben klein in allen sechs Blickrichtungen.
import { tx } from '../../../app/sprache.js';
import { Flaeche, ladeTafel, LACK, NR, SCHWARZ, HELL } from './bild.js';
import { holeGross, bringe, platte, schirm, schildchen } from './pult.js';
import { FLUG } from './ansicht.js';
const PFLANZEN = new Set(['ranke', 'roller', 'pflanze', 'sporen', 'peitsche', 'samen', 'herz', 'urbaum']), SEITE = { '#5aa0f2': 'A', '#5fd0a8': 'F' }, S = NR.stahl, G = NR.gras;

export function macheVitrine(canvas, typ, { rang = 0, farbe = '#5aa0f2' }) {
  const lack = LACK[PFLANZEN.has(typ) && farbe !== '#5fd0a8' ? 'P' : SEITE[farbe] ?? 'B']; let T = null, K = null, tot = false, r = 0, t0 = 0, zug = null, hand = false, alt = '';
  canvas.style.imageRendering = 'pixelated'; canvas.style.touchAction = 'none';
  function male(ms) {
    if (tot) return; requestAnimationFrame(male); if (!T || !K) return; if (!t0) t0 = ms; if (!hand && ms - t0 > 900) { r = (r + 5) % 6; t0 = ms; }
    const b = canvas.getBoundingClientRect(); if (!b.width || !b.height) return; // Blatt ist zu oder noch nicht ausgelegt
    const z = Math.max(1, Math.round(Math.min(b.width / 200, b.height / 128) * (devicePixelRatio || 1))), w = Math.max(120, Math.round(b.width * (devicePixelRatio || 1) / z)), h = Math.max(60, Math.round(b.height * (devicePixelRatio || 1) / z)), art = [w, h, r].join(); if (art === alt) return; alt = art;
    const F = new Flaeche(w, h), kb = 58, ix = w - kb - 10; platte(F, 0, 0, w, h, 11); const sw = ix - 24, sh = h - 34; schirm(F, 10, 12, sw, sh, S[0]); schirm(F, ix, 12, kb, 46, S[0]);
    for (const [x, y, u, v, o] of [[10, 12, sw, sh, .62], [ix, 12, kb, 46, .5]]) for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { const q = Math.abs(Math.sin((i + 3) * 12.9898 + j * 78.233) * 43758.5) % 1; F.punkt(x + i, y + j, j < v * o ? (j & 1 ? S[0] : j % 12 === 0 || i % 24 === 0 ? S[2] : S[1]) : q < .12 ? G[2] : q < .4 ? G[0] : G[1]); }
    const g = new Flaeche(sw, sh); for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) g.p[j * sw + i] = F.p[(12 + j) * w + 10 + i]; const n = `${typ}_${[1, 0][Math.floor(r / 3) % 2]}`, o = K.orte[n] ?? K.orte[typ + '_0'];
    if (o) g.setze(K, K.orte[n] ? n : typ + '_0', (sw >> 1) - (o[2] >> 1) + o[4], Math.min(sh - 6, (sh + o[3]) >> 1) - o[3] + o[5], { lack });
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) F.p[(12 + j) * w + 10 + i] = g.p[j * sw + i];
    const m = `${typ}_${r}`, f = FLUG[typ] ? 8 : 0; if (f) F.setze(T, m + 's', ix + kb / 2, 48); F.setze(T, T.orte[m] ? m : typ + '_0', ix + kb / 2, 48 - f, { lack });
    if (h > 100) { const cx = ix + kb / 2, cy = 84; for (let i = 0; i < 6; i++) { const [a, c] = [[20, 0], [11, -12], [-11, -12], [-20, 0], [-11, 12], [11, 12]][i]; F.kasten(cx + a - 3, cy + c - 3, 7, 7, SCHWARZ); F.kasten(cx + a - 2, cy + c - 2, 5, 5, i === r ? NR.gelb[1] : NR.erde[1]); if (i === r) F.punkt(cx + a - 1, cy + c - 1, HELL); } F.kasten(cx - 2, cy - 2, 5, 5, S[2]); if (rang && h > 118) F.text(cx, 106, '★'.repeat(rang), NR.gelb[1]); }
    schildchen(F, 10 + (sw >> 1), h - 16, tx('ANSICHT')); bringe(F, canvas);
  }
  const los = () => { zug = null; };
  canvas.addEventListener('pointerdown', e => { zug = e.clientX; hand = true; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', e => { if (zug === null) return; const d = e.clientX - zug; if (Math.abs(d) > 26) { r = (r + (d > 0 ? 1 : 5)) % 6; zug = e.clientX; } }); canvas.addEventListener('pointerup', los); canvas.addEventListener('pointercancel', los);
  Promise.all([holeGross(), ladeTafel('tafel')]).then(([a, b]) => { K = a; T = b; }).catch(e => console.warn('Bildtafel lädt nicht', e)); requestAnimationFrame(male);
  return { weg() { tot = true; } };
}
