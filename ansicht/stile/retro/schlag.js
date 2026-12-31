// Weltraumwaffen im Stil „Retro 2D“: je Waffe ein eigener Einschlag auf der Karte und was danach bleibt.
// Zeiten und Ablauf wie in ansicht/weltraum.js, hier aus Farbnummern statt aus Körpern.
import { NR, mitte } from './bild.js';
import { STAUB } from './wirkung.js';
import { abstand } from '../../../regeln/hex.js';
const hell = n => n + 128, GRUEN = NR.pflanze.map(hell), SAAT = [NR.pflanze[0], NR.pflanze[1], NR.pflanze[2]];

/** Stellung nach dem Einschlag v: nur die Teile, die sich ändern. felder: alle getroffenen Felder. Ohne v.waffe bleibt der Boden, wie er ist (alter Spielstand). */
export function nachEinschlag(stand, v, felder) {
  const da = new Set(felder.map(f => f.x + ',' + f.y)), heil = q => !da.has(q.x + ',' + q.y), weg = new Set((v.bunker ?? []).map(q => q.x + ',' + q.y)), narben = [...(stand.narben ?? [])];
  if (v.waffe) for (const { x, y } of felder) {
    const g = stand.gebaeude.find(q => q.x === x && q.y === y); if ((v.waffe === 'laser' && abstand(v.x, v.y, x, y) > 1) || (g && g.art !== 'bunker') || '~MN'.includes(stand.gelaende[y][x])) continue;
    if (!narben.some(q => q.x === x && q.y === y && q.waffe === v.waffe)) narben.push({ x, y, waffe: v.waffe });
  }
  const neu = new Map((v.felder ?? []).map(([x, y, c]) => [x + ',' + y, c]));
  return { minen: (stand.minen ?? []).filter(heil), sperren: (stand.sperren ?? []).filter(heil), gebaeude: stand.gebaeude.filter(g => !weg.has(g.x + ',' + g.y)), gelaende: neu.size ? stand.gelaende.map((r, y) => [...r].map((c, x) => neu.get(x + ',' + y) ?? c).join('')) : stand.gelaende, narben };
}

/** Ellipse auf dem Boden, dick Punkte breit; licht: Anteil der gesetzten Punkte */
function reif(F, x, y, r, dick, farbe, licht = 1) {
  for (let d = 0; d < dick; d++) { const n = Math.ceil((r + d) * 6.3); for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2, a = Math.round(x + Math.cos(w) * (r + d)), b = Math.round(y + Math.sin(w) * (r + d) * .67); if (licht >= 1 || ((a * 5 + b * 3) & 7) < licht * 8) F.punkt(a, b, farbe); } }
}

/** Jeder Ablauf ruft landet(), sobald die Folgen zu sehen sein sollen (noch unter Staub und Feuer). */
export function macheSchlag({ dauer, wirke, ton, knall, schrott, wolke }) {
  /** Wolframstäbe: fünf glühende Stäbe fallen nacheinander, jeder wirft eine schmale, hohe Staubsäule auf. */
  async function staebe(v, felder, landet) {
    ton('orbital');
    await Promise.all(felder.map(async (f, i) => {
      const [x, y] = mitte(f.x, f.y); await dauer(1 + i * 230);
      await wirke(260, (F, t) => { const b = Math.round(y - 300 * (1 - t * t)); for (let k = 0; k < 96; k++) { const w = k < 40 ? 3 : 1; if (k > 60 && k & 1) continue; F.kasten(x - w, b - 34 - k, w * 2 + 1, 1, hell(k < 40 ? NR.gelb[1] : NR.gelb[0])); } F.kasten(x - 1, b - 40, 3, 40, hell(NR.hell[0])); });
      ton(i % 2 ? 'treffer' : 'explosion'); knall(x, y - 2, 15, 420); schrott(x, y, 14); schrott(x, y, 10);
      wirke(360, (F, t) => { reif(F, x, y, 6 + t * 20, 2, hell(t < .4 ? NR.hell[0] : NR.erde[6]), 1 - t * .7); const h = Math.round(34 * (1 - t)); F.kasten(x - 1, y - h, 3, h, hell(t < .5 ? NR.hell[0] : NR.gelb[1])); });
      for (let k = 0; k < 7; k++) wolke(x + (k % 3 - 1) * 2, y - 2 - k * 8, 17 - k * 1.3, 1300 + k * 110, STAUB, 12);
      await dauer(320);
    })); landet(); await dauer(600);
  }

  /** Orbitallaser: ein breiter roter Strahl steht über dem Ziel, das Feuer läuft in Ringen nach außen. Auch für den Schlag aus alten Spielständen. */
  async function laser(v, felder, landet) {
    const [x, y] = mitte(v.x, v.y), LAGEN = [[24, NR.rot[1], 2], [18, NR.rot[2], 1], [11, NR.rot[3], 1], [6, NR.gelb[1], 1], [3, NR.hell[0], 1]]; ton('orbital');
    const strahl = wirke(1500, (F, t) => {
      const auf = t < .33 ? .12 + (t / .33) ** 2 * .88 : t < .75 ? 1 : 1 - (t - .75) / .25, z = Math.floor(t * 40);
      for (const [r, f, s] of LAGEN) { const w = Math.round(r * auf) + (r > 10 ? z & 1 : 0); for (let Y = F.oy; Y < y; Y++) if (s < 2 || (Y + z) & 1) F.kasten(x - w, Y, w * 2 + 1, 1, hell(f)); for (let b = 0; b < w * .67; b++) { const u = Math.round(Math.sqrt(1 - (b / (w * .67)) ** 2) * w); if (s < 2 || b & 1) F.kasten(x - u, y + b, u * 2 + 1, 1, hell(f)); } }
    });
    await dauer(500);
    wirke(900, (F, t) => { for (const k of [0, .22]) { const u = t - k; if (u > 0) reif(F, x, y, 14 + u * 115, 3, hell(u < .3 ? NR.gelb[1] : NR.rot[3]), 1.1 - u * .9); } });
    for (const r of [0, 1, 2]) {
      if (!r) ton('explosion');
      for (const f of felder) if (abstand(v.x, v.y, f.x, f.y) === r) { const [p, q] = mitte(f.x, f.y); if (r < 2) { knall(p, q, 23, 700); schrott(p, q, 12); } wolke(p, q - 4, 13, 1500, undefined, 20); }
      await dauer(180);
    }
    landet(); await strahl; await dauer(200);
  }

  /** Leuchtende Sporen stieben auseinander und sinken zu Boden */
  const sporen = (x, y, zahl, weit, ms) => wirke(ms, (F, t) => { const u = 1 - (1 - t) ** 3; for (let i = 0; i < zahl; i++) { if (t > .75 && i & 1) continue; const w = i * 2.4, r = weit * Math.sqrt((i + .5) / zahl) * u, h = (14 + i * 7 % 10 * 2.4) * Math.sin(Math.min(1, t * 1.15) * Math.PI), g = t < .8 && i % 3 === 0 ? 3 : 2; F.kasten(Math.round(x + Math.cos(w) * r), Math.round(y + Math.sin(w) * r * .67 - h), g, g, GRUEN[i % 4 ? 3 : 2]); } });
  /** Saatkomet: ein grün glühender Samen stürzt schräg herab, eine grüne Welle trägt die Saat auf die Nachbarfelder. */
  async function komet(v, felder, landet) {
    const [x, y] = mitte(v.x, v.y), von = [-150, -230]; ton('satellit'); let puff = 0;
    await wirke(950, (F, t) => {
      const u = 1 - t ** 1.6, a = x + von[0] * u, b = y - 4 + von[1] * u;
      for (let k = 44; k > 0; k--) { const r = Math.max(1, Math.round(7 - k * .15)), p = Math.round(a - k * 1.6), q = Math.round(b - k * 2.45); if (k > 22 && (k + Math.floor(t * 50)) & 1) continue; F.kasten(p - r, q - (r >> 1), r * 2 + 1, r + 1, GRUEN[k > 30 ? 1 : k > 12 ? 2 : 3]); }
      for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j); if (d < 8.4) F.punkt(Math.round(a) + i, Math.round(b) + j, d < 3 ? hell(NR.hell[0]) : d < 5.5 ? GRUEN[3] : (i + j) & 1 && d > 7 ? GRUEN[1] : GRUEN[2]); }
      if (t > puff) { puff += .07; wolke(a - 8, b - 12, 6, 700, GRUEN.slice(0, 3), -6); }
    });
    ton('explosion'); ton('schuss', 'sporen'); schrott(x, y, 18); sporen(x, y, 90, 62, 1900); wirke(260, (F, t) => { for (let j = -20; j <= 20; j++) { const w = Math.round(Math.sqrt(1 - (j / 20.5) ** 2) * 30 * (1 - t * .4)); F.kasten(x - w, y + j, w * 2 + 1, 1, t < .5 ? hell(NR.hell[0]) : GRUEN[3]); } });
    for (let k = 0; k < 7; k++) wolke(x + (k - 3) * 7, y - 4 - (k * 5 % 3) * 7, 15 - Math.abs(k - 3) * 1.5, 1300 + k * 90, k & 1 ? SAAT : GRUEN.slice(1), 24);
    let da = false; await wirke(700, (F, t) => { reif(F, x, y, 10 + t * 66, 4, GRUEN[t < .6 ? 3 : 2], 1.15 - t * .7); if (t > .45 && !da) { da = true; landet(); for (const f of felder) if (f.x !== v.x || f.y !== v.y) { const [p, q] = mitte(f.x, f.y); sporen(p, q, 26, 22, 1500); wolke(p, q - 3, 8, 1100, SAAT, 10); } } });
    if (!da) landet(); await dauer(500);
  }
  return (v, felder, landet) => ({ staebe, komet }[v.waffe] ?? laser)(v, felder, landet);
}
