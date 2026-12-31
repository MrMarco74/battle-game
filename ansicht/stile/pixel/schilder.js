// Schilder, Marken und Anzeigetafeln in Rasterschrift. Ein Zeichenpunkt ist genau ein Punkt des Bildrasters, so bleiben sie scharf.
import { tx } from '../../../app/sprache.js';
import { breite, pixelText, raster, kasten, wappen, winkelPx } from '../gemeinsam/schrift.js';
import { F } from './farben.js';

export const SEITE = { '#5aa0f2': F.blau[2], '#f0553c': F.rot[2], '#5fd0a8': F.minze[1] };
const TINTE = F.tinte[0], GRAU = F.tinte[2], WEISS = '#ffffff';

/** Schild einer Einheit: Seite, Lebenspunkte, Zeichen, Rang */
export function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const c = g.canvas, f = matt ? GRAU : SEITE[farbe] ?? farbe, w = breite(lp), z = zeichen ? 7 : 0, b = 31 + z, knapp = lp < 35;
  g = raster(c, b + (rg ? 8 : 0), 14, 1, 15.5); g.globalAlpha = 1;
  kasten(g, 1, 0, b - 2, 14, TINTE); kasten(g, 0, 1, b, 12, TINTE); kasten(g, 1, 1, 9, 12, f); kasten(g, 10, 1, b - 11, 9, matt ? F.tinte[4] : WEISS); wappen(g, 2, 3, seite, WEISS);
  pixelText(g, lp, 11 + Math.ceil((19 - w) / 2), 2, knapp ? F.rot[2] : TINTE); if (zeichen) pixelText(g, zeichen, 31, 2, F.sand[2]);
  kasten(g, 10, 10, b - 11, 1, TINTE); kasten(g, 10, 11, b - 11, 2, F.tinte[1]); kasten(g, 10, 11, Math.max(1, Math.round((b - 11) * lp / 100)), 2, knapp ? F.rot[3] : F.gras[3]);
  if (rg) { kasten(g, b - 1, 1, 9, 12, TINTE); winkelPx(g, b + 1, 3, rg, F.feuer[1]); }
}

/** Übrige Beschriftungen auf der Karte: 'text' (Schadenszahlen), 'bau' (Buchstabe über Gebäuden), 'frage' (letzte bekannte Position) */
export function zeichnung(c, was, s = '?', farbe = '#c9c4ba', ziel = false) {
  if (was === 'text') { const b = breite(s) + 4, g = raster(c, b, 13, 1); for (const a of [-1, 0, 1]) for (const d of [-1, 0, 1, 2]) pixelText(g, s, 2 + a, 3 + d, TINTE); pixelText(g, s, 2, 3, { '#ff8a70': F.feuer[1] }[farbe] ?? farbe); return; }
  const z = was === 'frage' ? '?' : s, b = Math.max(13, breite(z) + 6), h = 13, g = raster(c, b, h, 1), f = was === 'frage' ? GRAU : ziel ? F.feuer[2] : { '#d8d0c0': F.sand[2], '#8fe0ff': F.wasser[1] }[farbe] ?? SEITE[farbe] ?? farbe;
  kasten(g, 1, 0, b - 2, h, TINTE); kasten(g, 0, 1, b, h - 2, TINTE); kasten(g, 1, 1, b - 2, h - 2, WEISS); kasten(g, 2, 2, b - 4, h - 4, f); pixelText(g, z, (b - breite(z)) >> 1, 3, WEISS, was === 'frage' ? TINTE : null);
}

/** Bricht einen Text an Leerzeichen auf die Breite b um */
const umbruch = (text, b) => text.split(' ').reduce((L, w) => { const z = L.length ? L.at(-1) + ' ' + w : w; if (L.length && breite(z) <= b) L[L.length - 1] = z; else L.push(w); return L; }, []);

/** Anzeige im Zweikampf als Leinwand, punkt: Grösse eines Rasterpunkts in CSS-Bildpunkten. Der Text steht zusätzlich unsichtbar im Dokument */
export function tafel(el, u, punkt) {
  let c = el.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); el.append(c); }
  const f = SEITE[u.farbe] ?? u.farbe, zusatz = u.zusatz ?? '', lp = tx`${u.lp} LP`, platz = Math.floor((el.clientWidth || 360) / punkt) - 8, B = Math.max(110, 24 + breite(u.name) + breite(lp), Math.min(176, platz)), zeilen = umbruch(zusatz, B - 14), H = 25 + 9 * Math.max(1, zeilen.length), n = 20, w = Math.floor((B - 18) / n), knapp = u.lp < 35;
  c.width = B; c.height = H; c.style.cssText = `width:${B * punkt}px;height:${H * punkt}px;image-rendering:pixelated`; const g = c.getContext('2d');
  kasten(g, 1, 0, B - 2, H, TINTE); kasten(g, 0, 1, B, H - 2, TINTE); kasten(g, 1, 1, B - 2, H - 2, WEISS); kasten(g, 2, 2, B - 4, H - 4, TINTE); kasten(g, 3, 3, B - 6, H - 6, F.blau[0]); kasten(g, 3, 3, 4, H - 6, f);
  pixelText(g, u.name, 10, 6, WEISS, TINTE); pixelText(g, lp, B - 5 - breite(lp), 6, knapp ? F.rot[3] : F.feuer[1], TINTE);
  kasten(g, 9, 15, n * w + 1, 6, TINTE); for (let i = 0; i < n; i++) { const an = i * 5 < u.lp; kasten(g, 10 + i * w, 16, w - 1, 4, an ? f : F.tinte[1]); if (an) kasten(g, 10 + i * w, 16, w - 1, 1, WEISS); }
  zeilen.forEach((z, i) => pixelText(g, z, 10, 23 + i * 9, F.tinte[4]));
}
