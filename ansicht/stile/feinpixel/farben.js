// Farbtafel des Stils "Feine Pixel": Reihen von dunkel nach hell, dazu die Nachschlagetabelle für den Bildfilter.
import { tabelle } from '../gemeinsam/tafel.js';

/** Farbreihen. Alles auf dem Bild landet auf einer dieser Farben */
export const F = {
  tinte: ['#0d0c14', '#1b1b27', '#2f313d', '#4a4d59', '#6f737d', '#9b9fa6', '#c9cbc8', '#f7f5ea'],
  gras: ['#24402c', '#36592c', '#4f7a30', '#719a39', '#96b747', '#bdd063', '#e0e58d'],
  steppe: ['#5b4229', '#7e5c33', '#a47c40', '#c39c50', '#dbb968', '#ecd38a', '#f8eab8'],
  sand: ['#a8713f', '#c98f54', '#e2b171', '#f1cd92', '#fae5b8'],
  laub: ['#142b2b', '#1c4231', '#286038', '#418139', '#6ba23f', '#a0c350'],
  nadel: ['#12302f', '#1a4a40', '#28694c', '#458a55', '#7bb06a'],
  fels: ['#33272c', '#54413f', '#785f54', '#9d816c', '#c0a688', '#ddc9a8'],
  erde: ['#2a1b1e', '#472c28', '#6d4433', '#966042', '#bd8656'],
  wasser: ['#0b2238', '#0f3850', '#155468', '#20767f', '#48a29c', '#90d2c4', '#e2fbf0'],
  seuche: ['#28163a', '#43235a', '#643480', '#8b4ca0', '#b872bc', '#e4aadb'],
  gift: ['#6f9a2c', '#c6e24e'],
  blau: ['#111c40', '#1d3a72', '#2b62b4', '#4896e6', '#84c6fb', '#dcf2ff'],
  rot: ['#3a0d18', '#701824', '#b22a2a', '#e84c36', '#ff8c66', '#ffd6b4'],
  minze: ['#07302f', '#0c5850', '#148e72', '#2cc894', '#7af0be', '#dcffe8'],
  feuer: ['#ffffff', '#fff3b4', '#ffd84c', '#ffa02c', '#ea5a20', '#a83420'],
};
const HELL = new Set(['blau', 'rot', 'minze', 'feuer']);
/** Nachtfassung einer Farbe: die Welt wird blau und dunkel, Parteien und Feuer leuchten weiter */
const nachts = (c, reihe, i) => { if (reihe === 'feuer') return c; if (HELL.has(reihe)) return c.map((v, k) => v * [.88, .9, .97][k]); if (reihe === 'tinte' && i === 7) return [.86, .91, 1]; const h = c[0] * .3 + c[1] * .55 + c[2] * .15; return c.map((v, k) => (v * .72 + h * .28) * [.4, .5, .74][k] + [.0, .008, .045][k]); };

/** Farbtafel für Tag und Nacht, siehe gemeinsam/tafel.js */
export const farbtabelle = () => tabelle(F, nachts);
