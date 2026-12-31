// Das Bedienpult: Blech, Schrauben, eingelassene Schirme, Lagebild und Bild der gewählten Einheit. Alles aus Farbnummern gemalt.
import { tx } from '../../../app/sprache.js';
import { Flaeche, ladeTafel, NR, SCHWARZ, HELL, LUT, RAND, B, RH } from './bild.js';
import { FARBEN } from './farben.js';
const S = NR.stahl, N = NR.beton, E = NR.erde, G = NR.gras;
/** Ab dieser Größe steht das Pult rechts neben der Karte, darunter gibt es nur Leisten oben und unten. */
export const BREIT = '(min-width:900px) and (min-height:560px)', PULTBREITE = 304;
const wuerfel = keim => () => { keim = (keim * 1664525 + 1013904223) >>> 0; return keim / 4294967296; };

export const rahmen = (F, x, y, w, h, hell, dunkel) => { F.kasten(x, y + h - 1, w, 1, dunkel); F.kasten(x + w - 1, y, 1, h, dunkel); F.kasten(x, y, w, 1, hell); F.kasten(x, y, 1, h, hell); };
/** Abgenutztes Blech: gebürstete Streifen, Flecken, ein wenig Rost */
export function blech(F, x, y, w, h, keim = 5) {
  const r = wuerfel(keim); F.kasten(x, y, w, h, N[1]);
  for (let i = 0; i < w * h / 26; i++) F.kasten(x + (r() * w | 0), y + (r() * h | 0), 1 + (r() * 4 | 0), 1, r() < .5 ? N[0] : N[2]);
  for (let i = 0; i < w * h / 1500; i++) { const a = x + (r() * w | 0), b = y + (r() * h | 0); for (let k = 0; k < 14; k++) F.kasten(a + (r() * 7 | 0), b + (r() * 4 | 0), 2, 1, r() < .7 ? E[1] : E[2]); }
}
const schraube = (F, x, y) => F.stempel(x, y, ['.ddd.', 'dllmd', 'dlkmd', 'dmkmd', '.ddd.'], { d: S[0], l: S[7], m: S[5], k: S[2] });
export function platte(F, x, y, w, h, keim = 5) {
  blech(F, x, y, w, h, keim); rahmen(F, x, y, w, h, SCHWARZ, SCHWARZ); rahmen(F, x + 1, y + 1, w - 2, h - 2, N[4], N[0]); const r = wuerfel(keim + 9);
  for (let i = 0; i < (w + h) / 14; i++) F.kasten(x + 4 + (r() * (w - 12) | 0), r() < .5 ? y + 1 : y + h - 2, 2 + (r() * 4 | 0), 1, S[6]);
  for (const [a, b] of [[5, 5], [w - 6, 5], [5, h - 6], [w - 6, h - 6]]) schraube(F, x + a, y + b);
}
/** Eingelassener Schirm mit Stahlrahmen, innen w x h ab (x, y) */
export function schirm(F, x, y, w, h, grund = SCHWARZ) { rahmen(F, x - 4, y - 4, w + 8, h + 8, N[0], N[3]); rahmen(F, x - 3, y - 3, w + 6, h + 6, S[6], S[2]); rahmen(F, x - 2, y - 2, w + 4, h + 4, S[4], S[3]); rahmen(F, x - 1, y - 1, w + 2, h + 2, SCHWARZ, S[1]); F.kasten(x, y, w, h, grund); }
export function schildchen(F, x, y, t) { const b = new Flaeche(1, 1).text(0, 0, t, 0, { umriss: null }) + 8; x -= b >> 1; rahmen(F, x - 1, y - 1, b + 2, 13, SCHWARZ, SCHWARZ); F.kasten(x, y, b, 11, G[1]); rahmen(F, x, y, b, 11, G[4], G[0]); F.text(x + 5, y + 3, t, SCHWARZ, { umriss: null, links: true }); F.text(x + 4, y + 2, t, HELL, { umriss: null, links: true }); }
/** Farbnummern auf eine Leinwand bringen */
export function bringe(F, c) { if (c.width !== F.w || c.height !== F.h) { c.width = F.w; c.height = F.h; } const g = c.getContext('2d'), b = g.createImageData(F.w, F.h), q = new Uint32Array(b.data.buffer); for (let i = 0; i < q.length; i++) { const f = FARBEN[F.p[i] & 127] ?? FARBEN[SCHWARZ]; q[i] = (255 << 24 | f[2] << 16 | f[1] << 8 | f[0]) >>> 0; } g.putImageData(b, 0, 0); return c; }
let gross = null; export const holeGross = () => (gross ??= ladeTafel('gross').catch(e => { gross = null; throw e; }));

const LAND = { E: G[3], W: NR.wald[2], G: N[3], S: E[6], V: NR.violett[1], T: N[1], R: N[2], P: S[5], '~': NR.wasser[2], M: NR.wasser[1], K: E[0], N: S[5], L: E[6], B: E[6] };
const MW = 152, MH = 126, PH = 96, SX = 10, SY = 20, SW = 132, SH = 96;

export function machePult({ eltern, W, H, titel, blicke, stand, lack }) {
  const mq = matchMedia(BREIT), cm = document.createElement('canvas'), cp = document.createElement('canvas'); cm.className = 'lagebild'; cp.className = 'bildnis'; cm.setAttribute('aria-label', tx('Lagebild, antippen verschiebt die Karte')); eltern.append(cm, cp);
  const zelle = Math.max(2, Math.floor(Math.min(SW / (W + .5), SH / H))), zh = Math.max(2, Math.min(zelle, Math.floor(SH / H))), mx = SX + ((SW - zelle * (W + .5)) >> 1), my = SY + ((SH - zh * H) >> 1);
  let grund = null, wahl = null, alt = '', veraltet = true, G0 = null;
  const ort = (x, y) => [mx + x * zelle + ((y & 1) ? zelle >> 1 : 0), my + y * zh];
  function legeGrund() {
    const F = grund = new Flaeche(MW, MH), { z, nebel, einheiten } = stand(); platte(F, 0, 0, MW, MH, 3); schirm(F, SX, SY, SW, SH, S[0]); schildchen(F, MW / 2, 4, tx('LAGEBILD'));
    const dunkel = new Set((nebel?.felder ?? []).map(f => f.x + ',' + f.y)), flut = z.geflutet && z.flut;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = LAND[flut && z.flut[y][x] === '#' ? '~' : z.gelaende[y][x]] ?? G[3], [a, b] = ort(x, y); F.kasten(a, b, zelle, zh, dunkel.has(x + ',' + y) ? LUT.nebel[c] : c); }
    for (const g of z.gebaeude) { const [a, b] = ort(g.x, g.y); F.kasten(a, b, zelle, zh, SCHWARZ); F.kasten(a + (zelle > 3), b + (zh > 3), Math.max(1, zelle - 2), Math.max(1, zh - 2), g.seite === 'A' ? NR.blau[4] : g.seite === 'B' ? NR.rot[4] : HELL); }
    for (const e of einheiten) { const [a, b] = ort(e.u.x, e.u.y), p = a + (zelle >> 1) - 1, q = b + (zh >> 1) - 1; F.kasten(p - 1, q - 1, 4, 4, SCHWARZ); F.kasten(p, q, 2, 2, e.u.freund ? NR.freund[3] : e.u.seite === 'A' ? NR.blau[3] : NR.rot[3]); }
  }
  /** Zwei Ansichten der gewählten Einheit nebeneinander, im Schirm doppelt so fein wie das Blech ringsum */
  async function legeBild() {
    const F = new Flaeche(MW, PH), e = wahl; platte(F, 0, 0, MW, PH, 8); schirm(F, SX, 10, SW, 72, S[0]);
    if (e) { G0 ??= await holeGross().catch(() => null); if (e !== wahl || !G0) return; } else F.text(MW / 2, 36, tx('KEINE AUSWAHL'), G[4], { umriss: null });
    const D = new Flaeche(MW * 2, PH * 2), f = new Flaeche(SW * 2, 144), r = wuerfel(4); for (let i = 0; i < D.p.length; i++) D.p[i] = F.p[(Math.floor(i / D.w) >> 1) * MW + (i % D.w >> 1)];
    for (let y = 0; y < 144; y++) for (let x = 0; x < f.w; x++) f.p[y * f.w + x] = y < 92 ? (x % 24 === 12 || y % 24 === 12 ? G[0] : y & 1 ? S[0] : S[1]) : r() < .25 ? G[1] : (x + y * 3) % 40 < 2 ? S[0] : G[0];
    if (e) {
      [0, 1].forEach(i => { const n = `${e.typ}_${i}`, o = G0.orte[n]; if (o) f.setze(G0, n, 69 + i * 126 - (o[2] >> 1) + o[4], Math.round(o[3] > 116 ? 72 - o[3] / 2 : 130 - o[3]) + o[5], { lack: lack(e.u) }); });
      for (let y = 0; y < 144; y++) D.p.set(f.p.subarray(y * f.w, (y + 1) * f.w), (y + 20) * D.w + SX * 2);
    }
    const T = new Flaeche(MW, 16); schildchen(T, MW / 2, 2, e ? titel(e.u).toUpperCase().slice(0, 20) : tx('EINHEIT')); for (let y = 0; y < 32; y++) for (let x = 0; x < D.w; x++) { const v = T.p[(y >> 1) * MW + (x >> 1)]; if (v) D.p[(y + PH * 2 - 32) * D.w + x] = v; }
    bringe(D, cp);
  }
  const beiTipp = e => { if (e.type === 'pointermove' && !e.buttons) return; const b = cm.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * MW, y = (e.clientY - b.top) / b.height * MH, r = Math.max(0, Math.min(H - 1, Math.floor((y - my) / zh))), c = Math.max(0, Math.min(W - 1, Math.floor((x - mx - (r & 1 ? zelle / 2 : 0)) / zelle))); blicke((c + RAND) * B + (r & 1) * 24 + 24, (r + RAND) * RH + 19); };
  cm.addEventListener('pointerdown', beiTipp); cm.addEventListener('pointermove', beiTipp); const beiWechsel = () => { veraltet = true; if (mq.matches) legeBild(); }; mq.addEventListener('change', beiWechsel); if (mq.matches) legeBild();
  return {
    breit: () => mq.matches, neu() { veraltet = true; }, waehle(e) { if (e === wahl) return; wahl = e; if (mq.matches) legeBild(); },
    /** Lagebild mit Rahmen um den sichtbaren Ausschnitt */
    zeichne({ vx, vy, w, h }) {
      if (!mq.matches) return; const f = zelle / B, k = zh / RH, x = Math.round(mx + (vx - w / 2) * f - RAND * zelle), y = Math.round(my + (vy - h / 2) * k - RAND * zh), a = Math.max(SX, x), b = Math.max(SY, y), c = Math.min(SX + SW, x + Math.round(w * f)), d = Math.min(SY + SH, y + Math.round(h * k)), art = [a, b, c, d].join(); if (!veraltet && art === alt) return;
      if (veraltet) legeGrund(); veraltet = false; alt = art; const F = new Flaeche(MW, MH); F.p.set(grund.p); rahmen(F, a, b, c - a, d - b, NR.gelb[1], NR.gelb[1]); bringe(F, cm);
    },
    weg() { mq.removeEventListener('change', beiWechsel); cm.remove(); cp.remove(); },
  };
}

/** Kacheln fürs Stilblatt. Ohne Seite (Tests) bleiben sie leer */
export function kacheln() {
  if (typeof document === 'undefined') return { blech: 'none', dunkel: 'none' }; const url = F => `url(${bringe(F, document.createElement('canvas')).toDataURL()})`;
  const a = new Flaeche(96, 96); blech(a, 0, 0, 96, 96, 7); const b = new Flaeche(64, 64), r = wuerfel(3); b.p.fill(S[1]); for (let y = 0; y < 64; y += 2) b.kasten(0, y, 64, 1, S[0]); for (let i = 0; i < 60; i++) b.kasten(r() * 64 | 0, r() * 64 | 0, 2, 1, S[0]);
  return { blech: url(a), dunkel: url(b) };
}
