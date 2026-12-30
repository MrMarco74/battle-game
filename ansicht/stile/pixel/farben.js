// Farbtafel des Stils "Pixel Art": wenige kräftige Farben, in Reihen von dunkel nach hell.
import { tabelle } from '../gemeinsam/tafel.js';

export const F = {
  tinte: ['#14121f', '#33324a', '#5c6079', '#8d93a8', '#c2c8d2', '#ffffff'],
  gras: ['#1c3a3c', '#1f5c46', '#2f8a45', '#5dbb3f', '#a2dd4b', '#dcf27a'],
  sand: ['#3a2430', '#6e3f36', '#a8643c', '#d99a4e', '#f5cf72', '#fff0b0'],
  wasser: ['#174a86', '#1f78b4', '#36a9d8', '#8fe4ee', '#ffffff'],
  lila: ['#3c2068', '#7038a8', '#b060d8', '#ee9cec'],
  blau: ['#16204a', '#1f3f9a', '#2b6fe0', '#45aaf5', '#a8e6ff'],
  rot: ['#4a1030', '#94183c', '#dc2f3c', '#ff6a4a', '#ffc08a'],
  minze: ['#0f4a4c', '#14806c', '#2cc894', '#7af0be', '#dcffe8'],
  feuer: ['#ffffff', '#ffd52e', '#ff9a1f', '#e8501c'],
};
const LEUCHTET = new Set(['blau', 'rot', 'minze', 'feuer']);
/** Nachts wird die Welt blau, Parteien und Feuer behalten ihre Farbe */
const nachts = (c, reihe, i) => {
  if (LEUCHTET.has(reihe)) return c; if (reihe === 'tinte' && i === 5) return [.88, .93, 1];
  const h = c[0] * .3 + c[1] * .55 + c[2] * .15; return c.map((v, k) => (v * .7 + h * .3) * [.38, .5, .78][k] + [.03, .03, .1][k]);
};
export const farbtabelle = () => tabelle(F, nachts);
