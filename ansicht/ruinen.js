// Große Ruinen: Welche Wahrzeichen stehen wo in der Stadt, und aus welchen Teilen bestehen sie?
// Reine Rechnung aus der Karte, ohne three.js und ohne Zufall von außen. Gleiche Karte, gleiche Stadt.
// Maße in Feldradien wie überall in der Ansicht: x nach rechts, z nach vorn, y nach oben.
import { nachbarn } from '../regeln/hex.js';
import { mitte } from './strassen.js';

/** Unterhalb dieser Höhe bleibt ein Gebäude auch dann stehen, wenn es für die Sicht ausgeblendet wird. */
export const SCHNITT = .42;

/** Was in welches Viertel passt. „lang“ braucht zwei oder drei Felder, die übrigen kommen auch mit einem aus. */
const VIERTEL = { zentrum: ['hochhaus', 'rathaus', 'parkhaus'], industrie: ['fabrik', 'wasserturm', 'kran'], wohnen: ['wohnblock', 'kirche', 'hochhaus'], dorf: ['kirche', 'wasserturm'] };
const EINZELN = new Set(['kirche', 'wasserturm', 'kran']);
const HOCH = new Set(['hochhaus', 'rathaus', 'kirche', 'wasserturm', 'kran']);
const JE = 6, ABSTAND = 2.9; // ein Wahrzeichen je sechs Ruinenfelder; der Abstand schließt gemeinsame Felder aus

const misch = (...z) => { let h = 2166136261; for (const q of z) { h = Math.imul(h ^ (q + 1013), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const wuerfel = keim => { let s = 1 + Math.floor(keim * 2147483000); return () => (s = s * 16807 % 2147483647) / 2147483647; };
const weit = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Stadtteile: zusammenhängende Ruinen (Lücken bis zu einem Feld zählen nicht), darin Zentrum, Industrie und Wohngebiet. */
export function stadtteile({ breite: W, hoehe: H, gelaende, gebaeude = [] }) {
  const besetzt = new Set(gebaeude.map(g => g.x + ',' + g.y)), art = (c, r) => (c < 0 || r < 0 || c >= W || r >= H ? '' : besetzt.has(c + ',' + r) ? 'H' : gelaende[r][c]);
  const R = []; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (art(c, r) === 'R') R.push([c, r]);
  const offen = new Set(R.map(String)), teile = [];
  for (const f of R) {
    if (!offen.delete(f + '')) continue; const teil = [f];
    for (const q of teil) for (const n of nachbarn(...q)) for (const m of [n, ...nachbarn(...n)]) if (offen.delete(m + '')) teil.push(m);
    teile.push(teil.sort((a, b) => a[1] - b[1] || a[0] - b[0]));
  }
  const viertel = new Map();
  for (const teil of teile) {
    if (teil.length < 8) { for (const f of teil) viertel.set(f + '', 'dorf'); continue; }
    const P = teil.map(f => mitte(...f)), dichte = P.map(p => P.filter(q => weit(p, q) < 4).length), m = [0, 1].map(i => P.reduce((s, p) => s + p[i], 0) / P.length);
    let k = 0; P.forEach((p, i) => { if (dichte[i] - weit(p, m) > dichte[k] - weit(P[k], m)) k = i; }); const kern = P[k], fern = Math.max(...P.map(p => weit(p, kern)));
    // Industrie liegt rund um Fabriken und Minen, ohne solche am Rand, der am weitesten vom Zentrum entfernt ist
    const werke = gebaeude.filter(g => g.art === 'fabrik' || g.art === 'mine').map(g => mitte(g.x, g.y)), nah = P.map(p => Math.min(...werke.map(q => weit(p, q)))), rand = P.find(p => weit(p, kern) === fern), amWerk = nah.some(d => d < 3.3);
    teil.forEach((f, i) => { const z = weit(P[i], kern); viertel.set(f + '', z < Math.max(1.8, fern * .36) ? 'zentrum' : (amWerk ? nah[i] < 3.3 : weit(P[i], rand) < z) ? 'industrie' : 'wohnen'); });
  }
  return { teile, viertel, art };
}

/** Alle Bauplätze: Ecke zwischen drei Ruinenfeldern, Kante zwischen zweien oder die Rückseite eines einzelnen Feldes. */
function plaetze(teil, art) {
  const L = [], drin = new Set(teil.map(String));
  for (const f of teil) {
    const [x, z] = mitte(...f); L.push({ felder: [f], x, z: z - .54, richtung: 0 });
    const N = nachbarn(...f).filter(n => drin.has(n + '') && art(...n) === 'R'), nach = n => n[1] > f[1] || (n[1] === f[1] && n[0] > f[0]);
    for (const n of N) {
      if (!nach(n)) continue; const q = mitte(...n); L.push({ felder: [f, n], x: (x + q[0]) / 2, z: (z + q[1]) / 2, richtung: Math.atan2(q[0] - x, -(q[1] - z)) });
      for (const m of N) if (nach(m) && (m[1] > n[1] || (m[1] === n[1] && m[0] > n[0])) && nachbarn(...n).some(k => k + '' === m + '')) {
        const s = mitte(...m), X = (x + q[0] + s[0]) / 3, Z = (z + q[1] + s[1]) / 3;
        L.push({ felder: [f, n, m], x: X, z: Z, kerben: [[x, z], q, s].map(p => Math.atan2(Z - p[1], X - p[0])) });
      }
    }
  }
  return L;
}

/** Bauplan der Stadt: [{ art, viertel, felder, x, z, richtung, platz: 1|2|3, keim }]. „richtung“ zeigt entlang des Gebäudes, x + cos, z + sin. */
export function ruinenPlan(zustand) {
  const { teile, viertel, art } = stadtteile(zustand), plan = [], zahl = {};
  const K = misch(zustand.breite, zustand.hoehe, ...zustand.gelaende.join('').split('').map(q => q.charCodeAt(0)));
  for (const teil of teile) {
    const soll = teil.length < 3 ? 0 : Math.max(1, Math.round(teil.length / JE)), alle = plaetze(teil, art), ab = plan.length;
    const reihe = teil.length < 8 ? ['dorf'] : ['zentrum', 'industrie', 'wohnen'];
    for (let i = 0, leer = 0; plan.length - ab < soll && leer < reihe.length; i++) {
      const v = reihe[i % reihe.length]; let best = null;
      for (const p of alle) {
        if (!p.felder.some(f => viertel.get(f + '') === v) || plan.some(q => Math.hypot(q.x - p.x, q.z - p.z) < ABSTAND)) continue;
        for (const [j, a] of VIERTEL[v].entries()) {
          const n = p.felder.length; if (n === 1 && !EINZELN.has(a)) continue;
          // Hohes steht am liebsten hinter einem Feld in der Lücke zwischen den beiden dahinter, dort verdeckt es am wenigsten
          const luecke = n === 1 || (n === 3 && p.felder[0][1] === p.felder[1][1]);
          const wert = (n === 3 ? 2.6 : n === 2 ? (EINZELN.has(a) ? .8 : -.6) : EINZELN.has(a) ? 1.6 : 0) + (HOCH.has(a) ? (luecke ? 1.2 : 0) : n === 3 ? 1 : 0) - (zahl[a] ?? 0) * 3 - j * .5 + misch(K * 1e6 | 0, ...p.felder.flat(), j) * 1.1;
          if (!best || wert > best.wert) best = { wert, p, a };
        }
      }
      if (!best) { leer++; continue; } leer = 0; const { p, a } = best, keim = misch(K * 1e6 | 0, ...p.felder.flat(), 77);
      // Langes liegt quer zum Blick, dann erkennt man Sheddach und Fassade
      const kerben = p.kerben && (HOCH.has(a) ? p.kerben : p.kerben.filter(w => Math.abs(Math.cos(w)) > .5));
      zahl[a] = (zahl[a] ?? 0) + 1;
      plan.push({ art: a, viertel: v, felder: p.felder, x: p.x, z: p.z, richtung: kerben ? kerben[Math.floor(keim * kerben.length)] : p.richtung, platz: p.felder.length, keim });
    }
  }
  return plan;
}

/** Felder, in deren hinterer Hälfte ein großes Gebäude steht: Dort entfällt das kleine Haus. */
export const ersetzt = plan => new Set(plan.flatMap(p => p.felder.filter(f => p.z - mitte(...f)[1] < .3).map(String)));

const DUNKEL = [.08, .12, .045]; // das Innere hinter leeren Fenstern
const FARBEN = { beton: [[.1, .05, .36], [.58, .04, .33], [.08, .09, .3]], ziegel: [[.025, .4, .25], [.03, .42, .29], [.018, .38, .21]], putz: [[.1, .26, .42], [.09, .08, .46], [.57, .1, .36]], rost: [[.045, .42, .2], [.06, .3, .22]], stahl: [[.58, .06, .24]] };

/**
 * Bauteile eines Gebäudes: [{ form, x, y, z, b, h, t, dreh, kipp, farbe, klein }].
 * form: 'quader' | 'rohr' (stehender Zylinder) | 'pult' (Quader, dessen Oberkante nach +x auf null fällt) | 'spitze' (vierseitig).
 * x, z Mitte und y Unterkante auf der Karte, b × h × t Maße, dreh um die Hochachse, danach kipp [um die eigene Querachse, um die eigene Längsachse].
 * farbe [Farbton, Sättigung, Helligkeit]; „klein“ darf auf schwachen Geräten entfallen.
 */
export function bauteile(p) {
  const rn = wuerfel(p.keim), L = [], C = Math.cos(p.richtung), S = Math.sin(p.richtung), wahl = n => { const f = FARBEN[n], q = f[rn() * f.length | 0]; return [q[0], q[1], q[2] * (.92 + rn() * .16)]; };
  /** a entlang des Gebäudes, q quer dazu */
  const teil = (form, a, q, y, b, h, t, farbe, { dreh = 0, kz = 0, kx = 0, klein = false } = {}) => L.push({ form, x: p.x + a * C - q * S, z: p.z + a * S + q * C, y: y || -.12, b, h: y ? h : h + .12, t, dreh: dreh - p.richtung, kipp: [kx, kz], farbe: [farbe[0], farbe[1], farbe[2] * (.9 + rn() * .2)], klein });
  const q = (...x) => teil('quader', ...x), HP = Math.PI / 2;
  // Langgestreckte Bauten laufen vom Treffpunkt der drei Felder in eine Kerbe hinein, zwischen zwei Feldern liegen sie auf der Kante
  const [a0, a1, T] = p.platz === 3 ? [-.5, .95, .43] : [-.49, .49, .34], l = a1 - a0, am = (a0 + a1) / 2;
  const schutt = (n, f, w = T) => { for (let i = 0; i < n; i++) q(a0 + .1 + rn() * (l - .2), (rn() < .5 ? -1 : 1) * (w - .02 - rn() * .1), .001, .08 + rn() * .1, .04 + rn() * .06, .07 + rn() * .08, f, { dreh: rn() * 3, kz: (rn() - .5) * .6, klein: i > 2 }); };

  if (p.art === 'hochhaus') {
    // Gerippe aus Decken und Stützen, oben schräg abgebrochen, Fahrstuhlschacht als Rückgrat
    const f = wahl('beton'), g = wahl('putz'), n = 6 + (rn() * 3 | 0), h = .36, B = p.platz === 3 ? .47 : .42, D = p.platz === 3 ? .42 : .32, seite = rn() < .5 ? -1 : 1, s = [-B + .035, 0, B - .035], ganz = n - 2 - (rn() * 2 | 0);
    for (let i = 0; i < n; i++) {
      const y = i * h, rest = i < ganz ? 1 : 1 - (i - ganz + 1) / (n - ganz + 1) * .85, b = 2 * B * rest, mitteA = seite * (B - b / 2), da = a => a * seite > B * (1 - 2 * rest) - .02;
      for (const a of s) for (const t of [-D + .035, D - .035]) if (da(a)) q(a, t, y, .065, h, .065, f);
      if (i < n - 1 || rest > .3) q(mitteA, 0, y + h - .045, b, .05, 2 * D, f);
      if (i < ganz - 1) q(mitteA, 0, y + .001, 2 * B - .16, h - .06, 2 * D - .16, DUNKEL);
      // Reste der Fassade: Brüstungen, einzelne Fensterpfeiler, ganze Tafeln
      for (const t of [-D, D]) for (let k = 0; k < 4; k++) { const a = -B + (k + .5) * B / 2; if (!da(a)) continue; const w = rn(); if (w < .5) q(a, t, y + .001, B / 2, .12, .03, g); if (w < .22) q(a + B / 4 - .02, t, y + .12, .04, h - .16, .03, g, { klein: true }); else if (w > .9) q(a, t, y + .001, B / 2, h - .05, .03, g); }
      for (const a of [-B, B]) for (const t of [-D / 2, D / 2]) if (da(a) && rn() < .5) q(a, t, y + .001, .03, rn() < .3 ? h - .05 : .12, D, g);
      if (i >= ganz && i < n) { q(seite * (B - b) - seite * .05, (rn() - .5) * D, y + h - .16, .2, .035, D * .7, f, { kz: seite * .9 }); for (let k = 0; k < 3; k++) q(seite * (B - b), -D * .7 + k * D * .7, y + h - .03, .012, .13, .012, FARBEN.rost[0], { kz: (rn() - .5) * .9, klein: true });}
    }
    q(seite * (B - .12), 0, 0, .19, n * h + .14, .22, f); schutt(5, f, D + .06);
  } else if (p.art === 'rathaus') {
    // Uhrturm mit Resten der Flügelbauten
    const f = wahl('ziegel'), g = wahl('beton'), b = .52, h = 1.75 + rn() * .2;
    for (const [a, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q(a * (b / 2 - .05), t * (b / 2 - .05), 0, .1, h, .1, f);
    for (const [y, e] of [[0, .5], [.78, .34], [1.36, h - 1.36]]) { for (const s of [-1, 1]) { q(0, s * (b / 2 - .04), y, b - .1, e, .06, f); q(s * (b / 2 - .04), 0, y, .06, e, b - .1, f); } }
    for (const y of [.5, 1.12, h]) q(0, 0, y, b + .07, .05, b + .07, g);
    for (const s of [-1, 1]) { teil('rohr', 0, s * (b / 2 + .0), 1.24, .32, .03, .32, [.11, .2, .62], { kx: s * HP }); q(.025, s * (b / 2 + .035), 1.24, .02, .12, .01, [.1, .1, .08], { klein: true }); q(-.03, s * (b / 2 + .035), 1.23, .1, .02, .01, [.1, .1, .08], { klein: true }); }
    for (const [a, t] of [[-1, -1], [1, -1], [1, 1]]) q(a * .21, t * .21, h + .05, .07, .26, .07, f); q(.03, -.21, h + .3, .5, .04, .1, g); q(-.13, .12, h + .05, .11, .1, .1, f, { dreh: .3 });
    const w = p.platz === 3 ? .82 : .44; for (const s of [-1, 1]) for (let a = .32; a < w; a += .2) { q(a + .02, s * .28, 0, .07, .56 * (1.1 - a * .7), .06, f); q(a + .1, s * .28, 0, .14, .2, .06, f); if (a < .5) q(a + .1, s * .28, .42, .14, .08, .06, f); } schutt(4, f, .34);
  } else if (p.art === 'parkhaus') {
    // Offene Decks auf Stützen, eine Ecke eingesackt
    const f = wahl('beton'), h = .36, n = 3; for (let i = 0; i <= n; i++) {
      const b = i === n ? l * .55 : i === n - 1 ? l * .8 : l, m = a0 + b / 2; if (i) q(m, 0, i * h - .05, b, .055, 2 * T, f); if (i === n) { for (const s of [-1, 1]) q(m, s * (T - .015), i * h, b, .07, .03, f); break; }
      for (let a = a0 + .05; a < a1; a += (l - .1) / 3 - .001) if (i === 0 || a < m + b / 2 - (i === n - 1 ? .1 : -.1)) for (const s of [-1, 1]) q(a, s * (T - .05), i * h, .07, h, .07, f);
      if (i) for (const s of [-1, 1]) q(m, s * (T - .015), i * h, b, .09, .03, f, { klein: false });
    }
    q(a0 + l * .42, 0, .1, l * .55, .04, T * .8, f, { kz: .42 }); q(a0 + l * .82, 0, h * 2 - .2, l * .3, .045, T * 1.5, f, { kz: -.7 }); q(a0 + .1, 0, 0, .16, n * h + .34, .2, f); schutt(6, f);
  } else if (p.art === 'wohnblock') {
    // Plattenbau: Brüstungsbänder und Pfeiler, ein Ende treppenförmig weggebrochen, die Rückwand des letzten Aufgangs steht noch
    const f = wahl('putz'), g = wahl('beton'), n = 5, h = .33, D = Math.min(T, .3), m = p.platz === 3 ? 6 : 4, s = l / m;
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
      const a = a0 + (k + .5) * s; if (k > m - 1 - i * .8 + (rn() < .3 ? .8 : 0)) continue;
      for (const t of [-D, D]) { q(a, t, i * h, s, .13, .035, rn() < .3 ? g : f); q(a - s / 2 + .025, t, i * h + .13, .05, h - .13, .035, f); if (rn() < .16) q(a, t, i * h + .13, s, h - .13, .03, f); if (t > 0 && rn() < .3) q(a, t + .05, i * h + .001, s * .7, .08, .08, g, { klein: true }); }
      if (k < m - 1 - i) q(a, 0, i * h + .001, s, h - .04, 2 * D - .14, DUNKEL); q(a, 0, i * h + h - .035, s, .04, 2 * D, g); if (k % 2 === 0) q(a - s / 2 + .02, 0, i * h, .035, h, 2 * D, f);
    }
    q(a1 - s * 1.2, -D, 0, .16, n * h * .8, .035, f); q(a1 - s * .8, .02, .1, s, .04, D * 1.4, g, { kz: -.5 }); schutt(7, g, D + .1);
  } else if (p.art === 'fabrik') {
    // Halle mit Sheddach: zwei Zähne stehen, der letzte ist nur noch Gerippe. Schornstein und Rohrbrücke
    const f = wahl('ziegel'), g = wahl('rost'), d = wahl('beton'), n = 3, s = l / n, h = .56, D = T - .05;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + .5) * s, zu = i < 2;
      for (const t of [-D, D]) { q(a, t, 0, s, zu ? .18 : .12 + rn() * .1, .05, f); for (const e of [-1, 1]) q(a + e * (s / 2 - .035), t, 0, .07, zu || e < 0 ? h : .26, .06, f); if (zu) { q(a, t, h - .07, s, .07, .05, f); q(a, t, .18, .02, h - .24, .02, g, { klein: true }); teil('pult', a, t, h, s, .34, .05, f); } }
      if (zu) q(a + .02, 0, h + .15, Math.hypot(s, .34), .03, 2 * D, i ? g : d, { kz: -Math.atan2(.34, s) });
      for (const e of [-.5, .5]) q(a - s / 2 + .02, e * D, h, .035, .34, .035, g); q(a - s / 2 + .02, 0, h + .25, .04, .035, 2 * D, g); q(a - s / 2 + .02, 0, h - .03, .04, .035, 2 * D, g);
      if (!zu) for (const e of [-.6, 0, .6]) q(a, e * D, h + .15, Math.hypot(s, .34), .025, .03, g, { kz: -Math.atan2(.34, s) + (e ? 0 : -.2) });
    }
    q(a0, 0, 0, .05, h, D, f); for (const t of [-1, 1]) q(a1 - .02, t * D * .6, 0, .05, .3, D * .5, f);
    const k = 2.2 + rn() * .4, ka = a0 + s * 1.98; for (let i = 0; i < 4; i++) teil('rohr', ka, 0, i * k / 4, .25 - i * .025, k / 4 + .01, .25 - i * .025, f); teil('rohr', ka, 0, k * .72, .215, .04, .215, d); teil('pult', ka, 0, k, .12, .12, .1, f);
    for (const y of [.25, .34]) teil('rohr', a0 + l * .05, T - .015, y, .05, l * .62, .05, g, { kz: -HP }); for (const a of [.16, .4, .62]) q(a0 + l * a, T - .015, 0, .025, .36, .04, g, { klein: true }); schutt(5, f);
  } else if (p.art === 'wasserturm') {
    // Kessel auf vier Beinen, leicht aus dem Lot, das Dach halb weg
    const f = wahl('rost'), g = wahl('stahl'), y = 1.15, e = .2; for (const a of [-1, 1]) for (const t of [-1, 1]) q(a * e, t * e, 0, .045, y + .03, .045, g);
    for (const u of [.34, .7]) for (const s of [-1, 1]) { q(0, s * e, u, 2 * e, .03, .025, g); q(s * e, 0, u, .025, .03, 2 * e, g); }
    for (const s of [-1, 1]) { q(0, s * e, .5, .5, .018, .018, g, { kz: s * .72, klein: true }); q(s * e, 0, .85, .018, .018, .46, g, { kx: s * .7, klein: true }); }
    teil('rohr', 0, 0, y, .6, .04, .6, g); teil('rohr', 0, 0, y + .04, .55, .42, .55, f, { kz: .03 }); teil('rohr', 0, 0, y + .2, .565, .03, .565, g, { kz: .03 }); teil('pult', .02, 0, y + .46, .46, .16, .38, f); teil('rohr', 0, 0, 0, .07, y, .07, f); q(.12, -.2, 0, .02, y, .012, g, { klein: true });
  } else if (p.art === 'kran') {
    // Baukran mit abgeknicktem Ausleger, bleibt mit allem über den eigenen Feldern
    const f = [.115, .55, .3], g = wahl('beton'), h = 2.1, e = .06, w = [.28, .42, .78][p.platz - 1], k = p.platz === 1 ? .22 : .3; q(0, 0, 0, .34, .1, .34, g);
    for (const a of [-e, e]) for (const t of [-e, e]) q(a, t, 0, .022, h, .022, f); for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { q(0, s * e, .1 + i * .18, .2, .014, .014, f, { kz: (i % 2 ? 1 : -1) * .95, klein: i % 2 === 1 }); q(s * e, 0, .1 + i * .18, .014, .014, .2, f, { kx: (i % 2 ? 1 : -1) * .95, klein: i % 2 === 0 }); }
    q(.03, .06, h - .02, .13, .15, .1, [.1, .1, .45]); q(0, 0, h + .02, .035, .34, .035, f); for (const t of [-.04, .04]) { q(-k / 2, t, h + .05, k, .025, .02, f); q(w * .28, t, h + .05, w * .56, .025, .02, f); } q(w * .28, 0, h + .14, w * .56, .02, .02, f); for (let i = 0; i < 4; i++) q(w * (.07 + i * .14), 0, h + .095, .13, .012, .012, f, { kz: i % 2 ? .75 : -.75, klein: true });
    q(-k + .06, 0, h - .1, .12, .16, .14, g); q(w * .62, 0, h - .16, .02 + w * .5, .03, .09, f, { kz: -1.15 }); q(w * .7, 0, .55, .01, h - .9, .01, [.1, .1, .1]); q(w * .7, 0, .46, .08, .09, .07, g);
  } else {
    // Kirche: Turm mit angebrochenem Helm, vom Schiff stehen Mauern und Fensterbögen
    const f = wahl(rn() < .5 ? 'ziegel' : 'putz'), g = wahl('beton'), b = p.platz === 1 ? .38 : .44, h = 1.35, w = p.platz === 3 ? .88 : p.platz === 2 ? .46 : 0, a = p.platz === 2 ? -.24 : 0;
    for (const [i, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q(a + i * (b / 2 - .045), t * (b / 2 - .045), 0, .09, h, .09, f);
    for (const s of [-1, 1]) { for (const [y, e] of [[0, .62], [h - .1, .1]]) { q(a, s * (b / 2 - .035), y, b - .08, e, .05, f); q(a + s * (b / 2 - .035), 0, y, .05, e, b - .08, f); } } q(a, 0, h, b + .05, .045, b + .05, g); q(a, 0, .62, b + .03, .035, b + .03, g);
    teil('spitze', a, 0, h + .045, b, .7, b, [.57, .1, .2]); q(a, 0, h + .7, .018, .2, .018, FARBEN.stahl[0]); q(a, 0, h + .82, .1, .018, .018, FARBEN.stahl[0]); q(a + .12, .05, h + .05, .1, .2, .05, g, { kz: .5, klein: true });
    for (let k = a + b / 2 + .06, i = 0; k < w; k += .17, i++) for (const s of [-1, 1]) { const e = .62 - i * .07 + rn() * .06; q(k, s * .27, 0, .06, e, .05, f); if (k + .1 < w) { q(k + .085, s * .27, 0, .12, .16, .045, f); if (i < 2) q(k + .085, s * .27, e - .08, .12, .08, .045, f); } }
    if (w) schutt(4, f, .34);
  }
  return L;
}

/** Die acht Ecken eines Bauteils als [x, z, y], Drehung und Kippung eingerechnet. */
export function ecken(t) {
  const [kx, kz] = t.kipp, c = Math.cos(t.dreh), s = Math.sin(t.dreh), E = [];
  for (const x of [-t.b / 2, t.b / 2]) for (const y of [0, t.h]) for (const z of [-t.t / 2, t.t / 2]) {
    const X = x * Math.cos(kz) - y * Math.sin(kz), Y = x * Math.sin(kz) + y * Math.cos(kz), Z = Y * Math.sin(kx) + z * Math.cos(kx), H = Y * Math.cos(kx) - z * Math.sin(kx);
    E.push([t.x + X * c + Z * s, t.z - X * s + Z * c, t.y + H]);
  }
  return E;
}

/** Steht das Gebäude aus diesen Teilen zwischen der Kamera [x, y, z] und einer Einheit auf dem Punkt [x, z]? */
export function verdeckt(teile, [x, z], kamera, boden = 0) {
  // Fünf Punkte einer Einheit: Füße, Körper, links, rechts, oben. Verdeckt heißt: mindestens zwei davon liegen hinter Mauern.
  const dx = kamera[0] - x, dz = kamera[2] - z, d = Math.hypot(dx, dz) || 1, r = [-dz / d * .32, dx / d * .32]; let n = 0;
  for (const [u, v, y] of [[0, 0, .08], [0, 0, .4], [r[0], r[1], .22], [-r[0], -r[1], .22], [0, 0, .7]]) {
    const P = [x + u, boden + y, z + v], V = [kamera[0] - P[0], kamera[1] - P[1], kamera[2] - P[2]];
    if (teile.some(t => trifft(t, P, V)) && ++n > 1) return true;
  }
  return false;
}
function trifft(t, P, V) {
  // Kippung vernachlässigt: Für die Sicht reicht der gedrehte Kasten
  const c = Math.cos(t.dreh), s = Math.sin(t.dreh), px = P[0] - t.x, pz = P[2] - t.z; let a = 0, b = 1;
  for (const [p, v, u, o] of [[px * c - pz * s, V[0] * c - V[2] * s, -t.b / 2, t.b / 2], [P[1], V[1], t.y, t.y + t.h], [px * s + pz * c, V[0] * s + V[2] * c, -t.t / 2, t.t / 2]]) {
    if (Math.abs(v) < 1e-9) { if (p < u || p > o) return false; continue; }
    const q = (u - p) / v, w = (o - p) / v; a = Math.max(a, Math.min(q, w)); b = Math.min(b, Math.max(q, w)); if (a > b) return false;
  }
  return true;
}
