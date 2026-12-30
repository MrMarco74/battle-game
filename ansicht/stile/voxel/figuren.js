// Einheiten, Gebäude und Bewuchs aus Würfeln. Masse und Namen der beweglichen Teile wie in den Modelldateien, damit Grösse und Bewegung passen.
import { sonderplaene, wuerfelHand } from '../gemeinsam/sonderplaene.js';
import { S, wurf } from './wuerfel.js';

const D = '#2f333d', D2 = '#4a505e', M = '#7b8292', H = '#eef0ea', GLAS = '#7fd8f2', GELB = '#ffc83a', ROT = '#e8432e', HAUT = '#f0bd92', HOLZ = '#8a5a34', KISTE = '#c08a4e', GR = '#5fae3c', GR2 = '#3f8630', GR3 = '#86cf4c', ROSA = '#ff7fb0', LILA = '#a25fd0', KNOCHEN = '#f4e6c0';
/** Seitenfarbe mit ruhigem Fleckenmuster */
const tarn = (a = 1, b = .78) => (i, j, k) => (wurf(i >> 1, j >> 1, k >> 1) > .72 ? S(b) : S(a));

// ---- Wiederkehrende Baugruppen ----
/** Kette mit Laufrollen auf beiden Seiten */
const ketten = (b, x0, x1, h, zi, za) => b.beide(() => { b.kiste(x0 + .5, x1 - .5, 0, .25, zi, za, D).kiste(x0, x1, .25, h - .25, zi, za, (i) => (i & 1 ? D : D2)).kiste(x0 + .25, x1 - .25, h - .25, h, zi, za, D); for (let x = x0 + .75; x < x1 - .75; x += 1) b.kiste(x, x + .5, .25, .75, za - .25, za, M); });
const raeder = (b, X, R, zi, za) => b.beide(() => { for (const x of X) { b.rad(x, R, zi, za, R, D); b.rad(x, R, za - .25, za, R * .5, M); } });
/** Bein mit Knie und Fuss */
const bein = (b, a, k, f, farbe, d = 1, fuss = D) => { b.stab(a, k, farbe, d).stab(k, f, farbe, d); b.kiste(f[0] - .25, f[0] + .5, 0, .25, f[2] - .25, f[2] + .25, fuss); };
/** Soldat, zehn Würfel hoch. art: gewehr, rohr, sonde, schild, glas oder kiste */
const mann = (b, x, z, art = 'gewehr') => b.bei(x, 0, z, () => {
  b.kiste(0, .5, 0, .25, 0, .5, D).kiste(0, .25, .25, 1, 0, .5, D2).kiste(-.25, .25, 0, .25, -.5, 0, D).kiste(-.25, 0, .25, 1, -.5, 0, D2);
  b.kiste(-.25, .25, 1, 2, -.5, .5, S()).kiste(-.25, .25, 1, 1.25, -.5, .5, S(.6)).kiste(-.5, -.25, 1.25, 2, -.5, .5, KISTE); b.kiste(-.25, .25, 2, 2.5, -.25, .25, HAUT).kiste(-.25, .25, 2.5, 2.75, -.25, .25, S(1.2)).kiste(-.5, .5, 2.25, 2.5, -.5, .5, S(1.05)).kiste(.25, .5, 2.25, 2.5, -.25, .25, S(1.3)).kiste(-.25, .25, 2.5, 2.75, -.5, .5, S(1.25));
  const arm = (s, y) => b.kiste(-.25, .25, 1.25, 2, s > 0 ? .5 : -.75, s > 0 ? .75 : -.5, S(.8)).kiste(.25, .5, y, y + .25, s > 0 ? .25 : -.5, s > 0 ? .5 : -.25, HAUT);
  if (art === 'schild') { arm(-1, 1.25); arm(1, 1.25); b.kiste(.75, 1, .25, 2.25, -.75, .75, S(1.1)).kiste(.75, 1, 1.5, 1.75, -.5, .5, GLAS).kiste(.75, 1, .25, .5, -.75, .75, H); }
  else if (art === 'sonde') { arm(-1, 1.25); arm(1, 1.25); b.stab([.5, 1.3, .1], [1.6, .3, .1], M); b.kiste(1.25, 2, 0, .25, -.5, .5, GELB).kiste(1.5, 1.75, 0, .25, -.25, .25, D); }
  else if (art === 'glas') { arm(-1, 2); arm(1, 2); b.kiste(.5, .75, 2, 2.25, -.5, .5, D); }
  else if (art === 'kiste') { arm(-1, 1.25); arm(1, 1.25); b.kiste(.5, 1, 1, 1.5, -.5, .5, GELB).kiste(.5, 1, 1.25, 1.5, -.25, .25, H); }
  else if (art === 'rohr') { arm(-1, 1.75); arm(1, 1.5); b.kiste(-.75, 1.5, 1.75, 2.25, .5, 1, D2).kiste(1.5, 1.75, 1.75, 2.25, .5, 1, ROT).kiste(-1, -.75, 1.75, 2.25, .5, 1, D); }
  else { arm(-1, 1.5); arm(1, 1.25); b.kiste(.25, 1.5, 1.5, 1.75, 0, .25, D).kiste(.5, .75, 1.25, 1.5, 0, .25, D2); }
});

/** Menschen, Maschinen, Pflanzen: je Einheit eine Funktion, die den Baukasten füllt */
export const EINHEITEN = {
  // ---- Menschen: kantig, blankes Glas, Fahrzeuge auf Rädern und Ketten ----
  kundschafter: b => { b.teil('trupp'); mann(b, 1, 0, 'glas'); mann(b, -.5, 1.25); mann(b, -.75, -1.25); b.kiste(-1.5, -1.25, 1.25, 4, -1.25, -1, D).kiste(-2.5, -1.5, 3.25, 4, -1.25, -1, S(1.2)).kiste(-2.25, -1.75, 3.5, 3.75, -1.25, -1, H); },
  pionier: b => { b.teil('trupp'); mann(b, .75, 0, 'sonde'); mann(b, -.5, 1.25, 'kiste'); mann(b, -.75, -1.5, 'kiste'); b.kiste(-2, -1, 0, .75, -.5, .5, GELB).kiste(-2, -1, .25, .5, -.5, .5, D); },
  sturm: b => { b.teil('trupp'); mann(b, .75, 1, 'schild'); mann(b, .75, -1, 'schild'); mann(b, -.75, -.25, 'rohr'); mann(b, -1.25, 1.75); mann(b, -1.25, -1.75); },
  gelaende: b => {
    b.teil('wanne'); raeder(b, [-1.75, 1.5], .75, .75, 1.5); b.kiste(-2.75, 2.5, .5, 1, -1, 1, D2).kiste(-2.75, 2.5, .75, 1.5, -1, 1, S()).kiste(1, 2.25, 1.5, 1.75, -.75, .75, S(1.15)).beide(() => b.kiste(-2.5, -1, 1.25, 1.5, 1, 1.5, S(.7)).kiste(.75, 2.25, 1.25, 1.5, 1, 1.5, S(.7)));
    b.kiste(-1, .75, 1.5, 2.25, -1, 1, GLAS).kiste(-1, -.75, 1.5, 2.25, -1, 1, S(.85)).beide(() => b.kiste(.5, .75, 1.5, 2.25, .75, 1, S(.85)).kiste(-.25, 0, 1.5, 2.25, .75, 1, S(.85)).kiste(2.5, 2.75, 1, 1.25, .5, 1, H)); b.kiste(-1, .75, 2.25, 2.5, -1, 1, S(1.2)); b.kiste(-2.5, -1.25, 1.5, 2, -.75, .75, KISTE).kiste(-3.25, -2.75, .75, 1.75, -.5, .5, D);
    b.teil('turm', [0, 2.5, 0]); b.kiste(-.5, .25, 2.5, 2.75, -.5, .5, D2).kiste(-.25, .25, 2.75, 3.25, -.25, .25, S(.8)).kiste(.25, 1.75, 3, 3.25, -.25, .25, D).beide(() => b.kiste(0, .25, 2.75, 3.5, .25, .5, S(1.2)));
  },
  panzer: b => {
    b.teil('wanne'); ketten(b, -3, 3, 1.25, 1, 1.75); b.kiste(-2.75, 2.5, .5, 1.75, -1, 1, S()).kiste(2.5, 3, .75, 1.25, -1, 1, S(.85)).beide(() => b.kiste(-3, 2.75, 1.25, 1.5, 1, 1.75, S(.75)).kiste(2.75, 3, 1.25, 1.5, .75, 1.25, H)); b.kiste(-2.75, -1.75, 1.75, 2, -.75, .75, D2).beide(() => b.kiste(-3, -2.75, 1, 1.25, .5, .75, ROT));
    b.teil('turm', [-.25, 1.75, 0]); b.kiste(-1.75, 1, 1.75, 2.5, -1.25, 1.25, S(1.1)).kiste(-1.25, .5, 2.5, 2.75, -1, 1, S(1.3)).kiste(-2.25, -1.75, 2, 2.5, -1, 1, KISTE).kiste(1, 1.25, 2, 2.5, -.75, .75, S(.8)); b.kiste(1.25, 4, 2, 2.5, -.25, .25, D2).kiste(3.75, 4.25, 1.75, 2.75, -.5, .5, D); b.kiste(-1, -.25, 2.75, 3, .25, .75, D2); b.kiste(-1.25, -1, 2.75, 4, -.75, -.5, D);
  },
  raketen: b => {
    b.teil('wanne'); raeder(b, [-2, -.75, 1.75], .625, .75, 1.5); b.kiste(-3, 2.5, .5, 1, -1, 1, D2); b.kiste(1, 2.75, 1, 2.25, -1, 1, S()).kiste(1, 2.5, 2.25, 2.75, -1, 1, S(1.2)).kiste(2.5, 2.75, 1.75, 2.25, -.75, .75, GLAS).kiste(2.25, 2.5, 2.25, 2.5, -.75, .75, GLAS).beide(() => b.kiste(1.5, 2.25, 1.75, 2.25, .75, 1, GLAS).kiste(2.75, 3, 1, 1.25, .5, 1, H)); b.kiste(-3, .75, 1, 1.25, -1, 1, S(.7));
    b.teil('turm', [-1, 1.25, 0]); b.kiste(-1.5, -.5, 1.25, 1.75, -.5, .5, D); // Der Werfer steigt nach vorn in Stufen an
    for (let i = 0; i < 14; i++) { const x = -2.75 + i * .25, y = 1.75 + Math.floor(i / 3) * .25; b.kiste(x, x + .25, y, y + 1.5, -1.25, 1.25, i === 13 ? (p, q, k) => ((q - Math.round(y * 4)) % 3 !== 0 && (k + 5) % 3 !== 2 && k > -5 && k < 5 ? H : S(1.2)) : i ? S(1.05) : D); }
    b.beide(() => { for (const y of [3, 3.75]) b.kiste(.75, 1.25, y, y + .5, .25, .75, ROT); }); b.kiste(.75, 1.25, 3, 3.25, -.25, 0, ROT);
  },
  flak: b => {
    b.teil('wanne'); ketten(b, -2.75, 2.75, 1.25, .75, 1.5); b.kiste(-2.5, 2.25, .5, 1.5, -.75, .75, S()).beide(() => b.kiste(-2.75, 2.5, 1.25, 1.5, .75, 1.5, S(.75)).kiste(2.5, 2.75, 1.25, 1.5, .75, 1, H));
    b.teil('turm', [0, 1.5, 0]); b.kiste(-1.25, 1, 1.5, 2.5, -.75, .75, S(1.1)).kiste(-1, .5, 2.5, 2.75, -.5, .5, S(1.3)).beide(() => { b.kiste(-.5, .75, 1.75, 2.75, .75, 1.25, S(.8)); for (const z of [.75, 1.25]) { b.stab([.5, 2.4, z + .1], [3, 4.4, z + .1], D); b.kiste(2.75, 3.25, 4.25, 4.75, z, z + .25, H); } });
    b.kiste(-1.25, -1, 2.5, 3.25, -.25, .25, D).wo(-1.5, -1.25, 2.75, 4.5, -1.25, 1.25, (x, y, z) => Math.hypot(y - 3.6, z) < 1.1, (i, j, k) => (Math.abs(k + .5) < 1 && j > 12 && j < 16 ? ROT : H));
  },
  haubitze: b => {
    b.teil('wanne'); ketten(b, -3, 2.75, 1.25, 1, 1.75); b.kiste(-3, 2.5, .5, 1.5, -1, 1, S()).beide(() => b.kiste(-3, 2.5, 1.25, 1.5, 1, 1.75, S(.75)).kiste(-3.5, -3, 0, .75, .5, 1.25, D2)); b.kiste(1.5, 2.5, 1.5, 1.75, -.75, .75, S(1.2));
    b.teil('turm', [-1, 1.5, 0]); b.kiste(-2.75, .5, 1.5, 2.75, -1.25, 1.25, tarn(1.05, .85)).kiste(-2.5, 0, 2.75, 3, -1, 1, S(1.3)).kiste(-3, -2.75, 1.75, 2.5, -.75, .75, D2).kiste(-1.75, -1, 3, 3.25, .25, .75, D2); b.stab([.25, 2.25, 0], [5.5, 3.7, 0], D2, 2).stab([.25, 2.25, 0], [2.2, 2.8, 0], S(.7), 3).kiste(5, 5.75, 3.25, 4, -.5, .5, D).kiste(5.25, 5.5, 3.25, 4, -.5, .5, M);
  },
  depot: b => {
    b.teil('wanne'); raeder(b, [-2, -.75, 1.75], .625, .75, 1.5); b.kiste(-3, 2.5, .5, 1, -1, 1, D2); b.kiste(1, 2.75, 1, 2, -1, 1, S()).kiste(1, 2.25, 2, 2.75, -1, 1, S(1.2)).kiste(2, 2.25, 2, 2.5, -.75, .75, GLAS).beide(() => b.kiste(1.25, 1.75, 2, 2.5, .75, 1, GLAS).kiste(2.75, 3, 1.25, 1.5, .5, 1, H));
    b.kiste(-3, .75, 1, 1.5, -1.25, 1.25, S(.85)).kiste(-3, .75, 1.5, 2.75, -1.25, 1.25, (i) => (i % 5 ? H : '#d3d6cf')).kiste(-3, .75, 2.75, 3.25, -1, 1, (i) => (i % 5 ? H : '#d3d6cf')); b.kiste(-1.75, -.5, 3, 3.25, -.25, .25, ROT).kiste(-1.375, -.875, 3, 3.25, -.75, .75, ROT).beide(() => b.kiste(-1.75, -.5, 2, 2.25, 1, 1.25, ROT).kiste(-1.25, -1, 1.75, 2.5, 1, 1.25, ROT));
  },
  hubschrauber: b => {
    b.teil('rumpf'); b.kiste(-1.5, 2, .75, 2, -.75, .75, S()).kiste(2, 2.75, .75, 1.5, -.5, .5, S(.85)).kiste(.75, 2, 1.5, 2.25, -.5, .5, GLAS).kiste(2, 2.5, 1.25, 1.75, -.5, .5, GLAS).kiste(-1.5, .75, 2, 2.5, -.5, .5, S(1.2)).kiste(1.25, 1.5, 1.5, 2.25, -.5, .5, S()); b.kiste(-4.5, -1.5, 1.5, 2, -.25, .25, S(.85)).kiste(-4.75, -4.25, 1.5, 3.25, -.25, 0, S(1.2)).kiste(-4, -3.75, 1.75, 2, -1, 1, S(.7));
    b.beide(() => b.kiste(-.5, .25, 1, 1.25, .75, 1.75, S(.75)).kiste(-.75, .75, .75, 1.25, 1.25, 1.75, D).kiste(.75, 1, .75, 1.25, 1.25, 1.75, ROT).kiste(-1.25, 1.5, .25, .5, .75, 1, D).kiste(-.75, -.5, .5, .75, .5, .75, D).kiste(.75, 1, .5, .75, .5, .75, D)); b.kiste(2, 3.25, .5, .75, -.25, 0, D).kiste(-.25, .25, 2.5, 3, -.25, .25, D2);
    b.teil('rotor', [0, 3, 0]); b.kiste(-.5, .5, 3, 3.25, -.5, .5, D).kiste(-3.5, 3.5, 3, 3.25, -.25, .25, D).kiste(-.25, .25, 3, 3.25, -3.5, 3.5, D).beide(() => b.kiste(-.25, .25, 3, 3.25, 3, 3.5, GELB)).kiste(3, 3.5, 3, 3.25, -.25, .25, GELB).kiste(-3.5, -3, 3, 3.25, -.25, .25, GELB);
    b.teil('heck', [-4.5, 2.5, -.25]); b.kiste(-4.75, -4.25, 1.75, 3.25, -.5, -.25, M).kiste(-5.25, -3.75, 2.25, 2.75, -.5, -.25, M);
  },
  // ---- Maschinen: Beine statt Räder, dunkles Gestell, glühende Augen ----
  spinne: b => {
    b.teil('rumpf'); b.kugel(-.75, 1.3, 0, 1.15, .75, .95, S()).kiste(-1.25, -.25, 1.75, 2, -.5, .5, S(1.35)).kiste(.25, 1.25, 1, 1.75, -.5, .5, S(.8)).kiste(1.25, 1.75, .75, 1, .25, .5, D).kiste(1.25, 1.75, .75, 1, -.5, -.25, D); b.beide(() => { for (const [x, f] of [[.75, 1.9], [.25, .7], [-.5, -.7], [-1, -1.9]]) { b.stab([x, 1.25, .5], [(x + f) / 2, 2.3, 1.25], D2).stab([(x + f) / 2, 2.3, 1.25], [f, 0, 2.1], D); } }); b.licht(1, 1.25, 1.25, 1.5, .25, .5).licht(1, 1.25, 1.25, 1.5, -.5, -.25);
  },
  jaeger: b => {
    b.teil('rumpf'); b.kiste(-1.5, 1.25, 1.5, 2.25, -.5, .5, S()).kiste(.25, 1.25, 1.5, 2.5, -.75, .75, S(1.1)).kiste(-1.5, -.75, 1.5, 2.25, -.75, .75, S(.85)).kiste(-1.25, .25, 2.25, 2.5, -.25, .25, D2); b.stab([-1.5, 2.1, 0], [-2.7, 3, 0], D2); b.beide(() => { b.stab([.9, 1.6, .75], [.6, .9, .85], S(.8), 2).stab([.6, .9, .85], [1, .1, .85], D).kiste(.75, 1.5, 0, .25, .75, 1.25, D); b.stab([-1.1, 1.6, .75], [-1.6, .9, .85], S(.8), 2).stab([-1.6, .9, .85], [-1.2, .1, .85], D).kiste(-1.5, -.75, 0, .25, .75, 1.25, D); });
    b.teil('turm', [0, 2.25, 0]); b.kiste(1, 1.75, 2.25, 3, -.5, .5, S(1.2)).kiste(1.75, 2.5, 2.25, 2.75, -.25, .25, S(.8)).kiste(1.75, 2.75, 2, 2.25, -.25, .25, D).beide(() => b.kiste(1, 1.25, 3, 3.5, .25, .5, S(1.4)).kiste(-.25, 1, 2.75, 3, .75, 1, D)); b.licht(1.5, 1.75, 2.75, 3, .25, .5).licht(1.5, 1.75, 2.75, 3, -.5, -.25);
  },
  roboter: b => {
    b.teil('beine'); b.beide(() => { b.kiste(-.5, 1, 0, .25, .5, 1.25, D).kiste(-.25, .5, .25, 1.25, .5, 1.25, S(.75)).kiste(0, .75, 1.25, 1.75, .5, 1.25, D2).kiste(-.25, .5, 1.75, 2.5, .5, 1, S(.75)); }); b.kiste(-.5, .5, 2.25, 2.75, -.75, .75, D2);
    b.teil('rumpf', [0, 2.75, 0]); b.kiste(-.75, .75, 2.75, 4.25, -1, 1, S()).kiste(.75, 1, 3, 4, -.75, .75, S(1.2)).kiste(-1.25, -.75, 3, 4.25, -.75, .75, D2).kiste(-.25, .5, 4.25, 5, -.5, .5, S(1.35)).beide(() => b.kiste(-.5, .75, 3.5, 4.5, 1, 1.75, S(1.15)).kiste(-.25, .5, 2.75, 3.5, 1.25, 1.75, D2).kiste(0, 2, 2.5, 3, 1.25, 1.75, D).kiste(2, 2.25, 2.5, 3, 1.25, 1.75, M).kiste(-1, -.25, 4.5, 5, .75, 1.5, D2)); b.licht(.25, .5, 4.5, 4.75, -.5, .5).licht(.75, 1, 3.25, 3.5, -.25, .25);
  },
  geschuetz: b => {
    b.teil('wanne'); b.kiste(-1, 1, 1.25, 2, -1, 1, S(.85)); b.beide(() => { for (const s of [1, -1]) { b.stab([s * .8, 1.6, .8], [s * 1.7, 2, 1.5], S(.75), 2).stab([s * 1.7, 2, 1.5], [s * 2.2, .2, 2], D, 2); b.kiste(s * 2.2 - .5, s * 2.2 + .5, 0, .25, 1.5, 2.5, D); } });
    b.teil('turm', [0, 2, 0]); b.kiste(-.75, .75, 2, 2.5, -.75, .75, D2); for (let i = 0; i < 9; i++) { const x = -1.25 + i * .25, y = 2.5 + Math.floor(i / 2) * .25; b.kiste(x, x + .25, y, y + 1.25, -1.5, 1.5, i === 8 ? (p, q, k) => ((q - y * 4) > 0 && (q - y * 4) < 4 && (k + 6) % 3 !== 0 ? ROT : S(1.2)) : S(1.05)); } b.licht(.75, 1, 2, 2.25, -.25, .25);
  },
  abwehr: b => {
    b.teil('beine'); b.kiste(-.5, .5, 1.25, 2, -.5, .5, D2); for (const [x, z] of [[1.75, 0], [-1.1, 1.6], [-1.1, -1.6]]) { b.stab([x * .3, 1.6, z * .3], [x * .8, 1.8, z * .8], S(.8), 2).stab([x * .8, 1.8, z * .8], [x * 1.15, .1, z * 1.15], D, 2); b.kiste(x * 1.15 - .5, x * 1.15 + .5, 0, .25, z * 1.15 - .5, z * 1.15 + .5, D); }
    b.teil('turm', [0, 2, 0]); b.kiste(-1, .75, 2, 3, -.75, .75, S()).kiste(-.75, .25, 3, 3.25, -.5, .5, S(1.3)).beide(() => { b.kiste(-.25, .5, 2.25, 3, .75, 1.25, S(.8)); b.stab([.3, 2.8, 1], [2.3, 4.6, 1], D, 2).kiste(2, 2.75, 4.25, 5, .75, 1.25, M); }); b.kiste(-1, -.75, 3, 3.5, -.25, .25, D).kiste(-1.25, -1, 3.25, 4.25, -1, 1, S(1.35)); b.licht(.5, .75, 2.5, 2.75, -.5, .5);
  },
  drohne: b => {
    b.teil('rumpf'); b.kiste(-1, 1, .5, 1.25, -.5, .5, S()).kiste(-.5, .75, 1.25, 1.5, -.5, .5, S(1.35)).kiste(1, 1.25, .5, 1, -.25, .25, D).kiste(-1.5, -1, .75, 1.25, -.25, .25, S(.8)).kiste(-.25, .5, 0, .5, -.25, .25, D2); for (const [x, z] of [[1.5, -1.5], [1.5, 1.5], [-1.25, -1.5], [-1.25, 1.5]]) { b.stab([x * .4, .9, z * .3], [x, .9, z], D2); b.kiste(x - .25, x + .25, .75, 1.25, z - .25, z + .25, D); }
    [[1.5, -1.5], [1.5, 1.5], [-1.25, -1.5], [-1.25, 1.5]].forEach(([x, z], i) => { b.teil('rotor' + (i + 1), [x, 1.25, z]); b.kiste(x - 1.25, x + 1.25, 1.25, 1.5, z - .25, z + .25, M).kiste(x - .25, x + .25, 1.25, 1.5, z - 1.25, z + 1.25, M); }); b.licht(1, 1.25, .75, 1, -.25, .25);
  },
  berger: b => {
    b.teil('wanne'); ketten(b, -2.5, 2.25, 1, .75, 1.5); b.kiste(-2.25, 2, .5, 1.5, -.75, .75, S()).beide(() => b.kiste(-2.5, 2, 1, 1.25, .75, 1.5, S(.75))); b.kiste(-2.25, -.5, 1.5, 2.25, -.75, .75, D2).kiste(-2, -.75, 2.25, 2.5, -.5, .5, S(1.2)).kiste(.5, 1.5, 1.5, 2.5, .25, 1, S(1.2)).kiste(2.25, 2.75, .25, 1, -1.5, 1.5, GELB); b.licht(1.25, 1.5, 2, 2.25, .5, .75);
    b.teil('turm', [.5, 1.5, -.5]); b.kiste(0, 1, 1.5, 2, -1, 0, D2).stab([.5, 2, -.5], [-.2, 4, -.5], GELB, 2).stab([-.2, 4, -.5], [2.6, 4.4, -.5], GELB, 2).kiste(-.5, .25, 3.75, 4.5, -1, 0, D).kiste(2.5, 2.75, 3, 4.25, -.5, -.25, D).kiste(2.25, 3, 2.75, 3, -.75, 0, M).kiste(2.25, 2.5, 2.25, 2.75, -.75, 0, M).kiste(2.75, 3, 2.25, 2.75, -.75, 0, M);
  },
  leger: b => {
    b.teil('rumpf'); b.kiste(-2, 1.75, .5, 1, -.75, .75, S(.8)).kiste(1, 2, .75, 1.75, -.75, .75, S()).kiste(1.25, 1.75, 1.75, 2, -.5, .5, S(1.35)).kiste(-2.75, -2, .25, .75, -.5, .5, D2); b.beide(() => { b.kiste(-.5, .25, 1, 1.5, 1, 1.25, D2); for (const x of [-1.5, .25, 1.5]) { b.stab([x, .75, .75], [x, 1.1, 1.5], S(.7)).stab([x, 1.1, 1.5], [x + .1, 0, 1.9], D); } }); b.licht(1.75, 2, 1.25, 1.5, .25, .5).licht(1.75, 2, 1.25, 1.5, -.5, -.25);
    b.teil('trommel', [-.25, 1.75, 0]); b.rad(-.25, 1.75, -.75, .75, 1.05, S(1.1)).rad(-.25, 1.75, -.75, .75, .4, D); for (let i = 0; i < 6; i++) { const w = i * Math.PI / 3, x = -.25 + Math.cos(w) * 1.1, y = 1.75 + Math.sin(w) * 1.1; b.kiste(x - .25, x + .25, y - .25, y + .25, -.5, .5, D).kiste(x - .25, x + .25, y - .25, y + .25, -.25, .25, ROT); }
  },
  greifer: b => {
    b.teil('rumpf'); b.kiste(-1.5, 1, .75, 1.75, -1, 1, S()).kiste(-1.25, .5, 1.75, 2.25, -.75, .75, S(1.25)).kiste(1, 1.5, .75, 1.5, -.5, .5, S(.8)); b.beide(() => { for (const [x, f] of [[.5, .9], [-.5, -.6], [-1.25, -2]]) b.stab([x, 1.1, 1], [(x + f) / 2, 1.8, 1.6], D2).stab([(x + f) / 2, 1.8, 1.6], [f, 0, 2.1], D); }); b.licht(.25, .5, 1.75, 2, .25, .5).licht(.25, .5, 1.75, 2, -.5, -.25);
    for (const s of [-1, 1]) { b.teil(s < 0 ? 'arm1' : 'arm2', [0, 1.25, s]); const z = (a, c) => (s > 0 ? [a, c] : [-c, -a]); b.stab([0, 1.4, s * 1.05], [1.6, 1.6, s * 1.6], S(.8), 2); b.kiste(1.5, 2.25, 1, 2, ...z(1, 2), S(1.2)).kiste(2.25, 3.5, 1.25, 1.75, ...z(1.75, 2.25), S(1.05)).kiste(2.25, 3.25, 1.25, 1.75, ...z(.75, 1.25), S(1.05)).kiste(3.25, 3.75, 1.25, 1.75, ...z(1.5, 2), H).kiste(3, 3.5, 1.25, 1.75, ...z(1, 1.5), H); }
  },
  belagerer: b => {
    b.teil('wanne'); b.kiste(-2.25, 1.5, 1.25, 2.25, -1, 1, S(.85)).kiste(-2.5, -2.25, 1.5, 2, -.75, .75, D2); b.beide(() => { for (const x of [1, -.5, -2]) { b.stab([x, 1.75, 1], [x, 2.25, 1.7], S(.75), 2).stab([x, 2.25, 1.7], [x + .1, .2, 2.1], D, 2); b.kiste(x - .5, x + .5, 0, .25, 1.75, 2.5, D); } });
    b.teil('turm', [-.5, 2.25, 0]); b.kiste(-2, .75, 2.25, 3.5, -1.25, 1.25, S()).kiste(-1.75, .25, 3.5, 3.75, -1, 1, S(1.3)).kiste(-2.5, -2, 2.5, 3.25, -.75, .75, D2); b.stab([.5, 3, 0], [5.2, 4.3, 0], D, 3).stab([.5, 3, 0], [2.5, 3.6, 0], S(.7), 4).kiste(4.75, 5.75, 3.75, 4.75, -.5, .5, D2); b.licht(.5, .75, 2.5, 2.75, .75, 1).licht(.5, .75, 2.5, 2.75, -1, -.75).licht(5.5, 5.75, 4, 4.5, -.25, .25);
  },
  // ---- Pflanzen: runde Formen, Ranken und Blüten, dazwischen die Farbe der Seite ----
  ranke: b => {
    b.teil('leib'); const L = [[-2.5, .3, .4], [-1.75, .8, -.6], [-.75, .4, -.3], [0, 1, .5], [.75, 1.9, .2], [1.25, 2.8, 0]]; for (let i = 1; i < L.length; i++) b.stab(L[i - 1], L[i], i & 1 ? GR2 : GR, 3 - (i > 3 ? 1 : 0)); b.kugel(1.6, 3, 0, .85, .65, .75, S()).kiste(2, 2.75, 3.25, 3.5, -.5, .5, S(1.2)).kiste(2, 2.75, 2.25, 2.5, -.5, .5, S(.8)).beide(() => b.kiste(2.5, 2.75, 2.5, 2.75, .25, .5, KNOCHEN).kiste(2.5, 2.75, 3, 3.25, .25, .5, KNOCHEN));
    for (const [x, y, z, s] of [[-1.75, 1, -.6, -1], [-.25, .9, .5, 1], [.4, 1.7, .2, -1], [-2.4, .6, .5, 1]]) b.kiste(x - .25, x + .5, y, y + .25, s > 0 ? z : z - 1, s > 0 ? z + 1 : z, S(1.1)).kiste(x, x + .25, y, y + .25, s > 0 ? z + 1 : z - 1.25, s > 0 ? z + 1.25 : z - 1, GR3); b.licht(1.75, 2, 3.25, 3.5, .5, .75).licht(1.75, 2, 3.25, 3.5, -.75, -.5);
  },
  roller: b => {
    b.teil('ball', [0, 1.5, 0]); b.kugel(0, 1.5, 0, 1.15, 1.15, 1.15, (i, j, k) => ((i + j + k) % 5 === 0 ? S(.75) : (j > 7 ? S(1.15) : S()))); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [.7, .7, 0], [-.7, .7, 0], [.7, -.7, 0], [-.7, -.7, 0], [0, .7, .7], [0, .7, -.7], [0, -.7, .7], [0, -.7, -.7], [.7, 0, .7], [.7, 0, -.7], [-.7, 0, .7], [-.7, 0, -.7]]) b.stab([x * 1.05, 1.5 + y * 1.05, z * 1.05], [x * 1.62, 1.5 + y * 1.62, z * 1.62], KNOCHEN); b.kugel(0, 1.5, 0, .7, .7, .7, S(.7));
    b.teil('glut', [0, 1.5, 0]); b.licht(1, 1.25, 1.5, 1.75, .25, .5).licht(1, 1.25, 1.5, 1.75, -.5, -.25); b.teil('boden'); b.kiste(-1, .25, 0, .25, .5, 1.25, GR2).kiste(-1.25, -.25, 0, .25, -1.25, -.5, GR);
  },
  pflanze: b => {
    b.teil('fuss'); b.stab([0, 0, 0], [.1, 2.2, 0], GR, 2); b.beide(() => b.stab([0, .2, .25], [1.2, .8, 1.2], GR2, 2).stab([1.2, .8, 1.2], [1.9, .2, 1.8], GR3).stab([0, .2, .25], [-1.2, .8, 1.2], GR2, 2).stab([-1.2, .8, 1.2], [-1.9, .2, 1.8], GR3)); b.kiste(-.5, .5, 0, .25, -.5, .5, GR2);
    b.teil('kopf', [0, 2.25, 0]); for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4, c = Math.cos(w), s = Math.sin(w); b.stab([c * .5, 2.4, s * .5], [c * 1.3, 2.8, s * 1.3], S(i & 1 ? .85 : 1.05), 3).stab([c * 1.3, 2.8, s * 1.3], [c * 1.8, 3.3, s * 1.8], S(i & 1 ? 1 : 1.3), 2); } b.kugel(0, 2.6, 0, .8, .5, .8, S(.65)); b.licht(-.5, .5, 3, 3.25, -.5, .5);
  },
  sporen: b => {
    b.teil('leib'); b.kugel(0, .6, 0, 1.6, .9, 1.5, (i, j, k) => (wurf(i, j, k) > .8 ? GR3 : j > 3 ? GR : GR2)); b.beide(() => b.kiste(-.25, .5, 0, .25, 1.5, 2.25, GR2)).kiste(1.5, 2.25, 0, .25, -.25, .5, GR2).kiste(-2.25, -1.5, 0, .25, -.5, .25, GR2);
    b.teil('rohre', [0, 1.5, 0]); for (const [x, z, h, f] of [[.6, 0, 3.75, 1.1], [-.5, .75, 3.25, .95], [-.5, -.75, 3, .95]]) { b.turm(x, z, 1.25, h, .5, S(f * .85)); b.turm(x, z, h - .5, h, .7, S(f * 1.2)); b.turm(x, z, h - .25, h, .4, null); b.licht(x - .25, x + .25, h - .5, h - .25, z - .25, z + .25); }
    b.teil('sack'); b.kugel(-1.4, 1.4, 0, .6, .6, .7, ROSA);
  },
  peitsche: b => {
    b.teil('fuss'); b.kugel(0, .4, 0, 1.2, .8, 1.2, (i, j) => (j > 2 ? GR : GR2)); for (let i = 0; i < 6; i++) { const w = i * 1.05 + .3; b.stab([Math.cos(w), .3, Math.sin(w)], [Math.cos(w) * 2, .1, Math.sin(w) * 2], GR2); }
    b.teil('arme', [0, 1, 0]); for (const [z, x, h, v] of [[0, 1.5, 5.5, 0], [.5, -.4, 4.75, 1], [-.5, .3, 4.25, -1]]) { b.stab([0, 1, z], [-.4 + x * .2, 2.6, z + v * .7], S(.85), 2).stab([-.4 + x * .2, 2.6, z + v * .7], [x * .5, h - .8, z + v * 1.3], S(1.05), 2).stab([x * .5, h - .8, z + v * 1.3], [x + .9, h, z + v * 1.5], S(1.2), 1); b.kiste(x + .75, x + 1.5, h - .25, h + .25, z + v * 1.5 - .25, z + v * 1.5 + .25, KNOCHEN); }
    b.licht(-.25, .25, 1.25, 1.5, -.25, .25);
  },
  samen: b => {
    b.teil('kapsel'); b.kugel(0, 0, 0, .85, 1.35, .85, (i, j) => (j > 2 ? S(1.2) : j > -3 ? S() : S(.75))); b.kiste(-.25, .25, -1.5, -1, -.25, .25, KNOCHEN).kiste(-.25, .25, 1.25, 2, -.25, .25, GR2); b.beide(() => b.stab([0, -.6, .6], [.4, -1.4, 1.1], GR));
    b.teil('rotor', [0, 2, 0]); for (let i = 0; i < 4; i++) { const c = Math.round(Math.cos(i * Math.PI / 2)), s = Math.round(Math.sin(i * Math.PI / 2)); b.stab([0, 2.1, 0], [c * 2.4, 2.1, s * 2.4], GR, 1); b.kiste(Math.min(c, c * 2.5) - (c ? 0 : .5), Math.max(c, c * 2.5) + (c ? 0 : .25), 2, 2.25, Math.min(s, s * 2.5) - (s ? 0 : .5), Math.max(s, s * 2.5) + (s ? 0 : .25), GR3); }
    b.teil('glut'); b.licht(.75, 1, 0, .25, .25, .5).licht(.75, 1, 0, .25, -.5, -.25);
  },
  herz: b => {
    b.teil('fuss'); for (let i = 0; i < 7; i++) { const w = i * .9, c = Math.cos(w), s = Math.sin(w); b.stab([c * .6, 1.4, s * .6], [c * 1.7, .8, s * 1.7], HOLZ, 2).stab([c * 1.7, .8, s * 1.7], [c * 2.8, .1, s * 2.8], '#6f4729', 1); } b.kugel(0, .6, 0, 1.2, .8, 1.2, HOLZ);
    b.teil('herz', [0, 2, 0]); b.wo(-1.5, 1.5, .75, 4, -1.75, 1.75, (x, y, z) => { const q = (y - 2.1) / 1.45, r = Math.abs(z) / 1.35, u = Math.hypot(r, q - .75 * Math.sqrt(r)) ; return Math.hypot(u, x / 1.35) < 1; }, (i, j, k) => (j > 11 ? S(1.25) : (i + k + j) % 6 === 0 ? S(.7) : S())); b.beide(() => b.stab([0, 3.2, .5], [-.2, 4.2, .9], ROSA, 2)); b.licht(.75, 1.25, 1.75, 2.5, -.25, .25);
  },
};

// ---- Gebäude ----
const PUTZ = '#e6dcc4', ZIEGEL = '#c25a3c', BETON = '#aeb3bf', BETON2 = '#8d93a1', DACH = '#4f7fa8';
const platte = (b, x0, x1, z0, z1, f = BETON2) => b.kiste(x0, x1, -.25, .25, z0, z1, (i, j, k) => ((i >> 1) + (k >> 1) & 1 ? f : BETON));
const ziegel = (i, j, k) => (wurf(i + k, j) > .75 ? '#d06f4c' : wurf(i + k, j) < .15 ? '#a54930' : ZIEGEL);
export const HAEUSER = {
  bunker: b => { // Hauptquartier
    b.teil('bunker'); platte(b, -3, 4, -3, 3); b.kiste(-2.5, 2.5, .25, 2, -2.5, 2.5, PUTZ).kiste(-2.5, 2.5, 2, 2.25, -2.5, 2.5, H).kiste(-2.25, 2.25, 2.25, 2.5, -2.25, 2.25, BETON2).kiste(-1.5, 1.25, 2.25, 3.5, -1.5, 1.5, PUTZ).kiste(-1.5, 1.25, 3.5, 3.75, -1.5, 1.5, DACH); b.kiste(2.25, 2.5, 1, 1.5, -2, 2, D).kiste(1, 1.25, 2.75, 3.25, -1, 1, GLAS); b.kiste(2.5, 3.5, .25, 1.25, -.75, .75, BETON).kiste(3.25, 3.5, .25, 1, -.5, .5, D);
    b.beide(() => { b.kiste(3, 3.75, .25, .75, 1.5, 2.75, KISTE).kiste(3, 3.5, .75, 1, 1.75, 2.5, '#d6a366').kiste(-2, -1.25, 1, 1.5, 2.25, 2.5, GLAS).kiste(.5, 1.25, 1, 1.5, 2.25, 2.5, GLAS); }); b.kiste(-1, -.75, 3.75, 5.25, .75, 1, D).kiste(-1, -.75, 5.25, 5.5, .75, 1, ROT).wo(-.75, .75, 3.75, 4.25, -1.25, .25, (x, y, z) => Math.hypot(x, z + .5) < .75, H).kiste(-.25, .25, 4, 4.5, -.75, -.25, D);
  },
  stellung: b => { // Bunker auf der Karte
    b.teil('stellung'); b.kiste(-2.5, 1.75, -.25, .75, -3, 3, BETON2).kiste(-2.25, 1.5, .75, 1.5, -2.75, 2.75, BETON).kiste(-2, 1.25, 1.5, 2, -2.25, 2.25, '#c6cad3').kiste(1.25, 1.5, .75, 1.25, -1.75, 1.75, D); b.beide(() => { b.kiste(1.5, 2.25, -.25, .5, 1.5, 3, KISTE).kiste(1.5, 2, .5, 1, 1.75, 2.75, '#d6a366'); }); b.kiste(-1, -.25, 2, 2.25, -1, -.25, D2).kiste(-1, -.75, 2, 3.25, .75, 1, D).kiste(-1.5, -.25, 2, 2.25, .25, 1.5, GR2);
  },
  ruine: b => { // Labor, im Zweikampf auch die Ruinen im Hintergrund
    b.teil('haus'); platte(b, -2.25, 2.5, -2, 2); b.kiste(-2, 2.25, .25, 3.75, -1.75, -1.5, (i, j) => (j > 12 + Math.floor(wurf(i, 1) * 3) - (i > 3 ? (i - 3) * 1.5 : 0) ? undefined : PUTZ)).kiste(-2, -1.75, .25, 3, -1.75, 1.75, (i, j, k) => (j > 11 - Math.max(0, k) * .7 + wurf(k, 3) ? undefined : PUTZ)).kiste(2, 2.25, .25, 1.75, -1.75, .25, (i, j, k) => (j > 4 - k * .5 ? undefined : PUTZ)); for (const [x, y] of [[-1.25, 1], [0, 1], [1.25, 1], [-.5, 2.5]]) b.kiste(x - .25, x + .25, y, y + .75, -1.75, -1.5, null); b.kiste(-2, -1.75, 1, 1.75, -.75, 0, null).kiste(-2, -1.75, 1, 1.75, .5, 1, null);
    b.kiste(-1.75, .25, 2, 2.25, -1.5, -.25, HOLZ).kiste(-1.5, -.25, .25, 1, -1, -.25, M).kiste(-1.25, -.5, 1, 1.25, -.75, -.5, GLAS); b.turm(.75, -.75, .25, 1.75, .6, '#66d3a8').turm(.75, -.75, 1.5, 1.75, .6, D2).turm(.75, -.75, .25, .5, .6, D2); for (const [x, z] of [[1.25, .75], [-.5, 1.25], [1.75, 1.25], [.25, .75]]) b.kiste(x, x + .5, .25, .5 + (x > 1 ? .25 : 0), z, z + .5, PUTZ);
  },
  fabrik: b => {
    b.teil('fabrik'); platte(b, -2.75, 2.75, -2.5, 2.5); b.kiste(-2.5, 1.75, .25, 2, -2.25, 2.25, ziegel); for (const z of [-2.25, -.75, .75]) for (let i = 0; i < 6; i++) b.kiste(-2.5, 1.75, 2, 3.25 - i * .25, z + i * .25, z + i * .25 + .25, i ? '#9fb4c8' : BETON2); b.kiste(1.5, 1.75, .25, 1.5, -.75, .75, (i, j) => (j & 1 ? GELB : D)); b.beide(() => b.kiste(1.5, 1.75, .75, 1.5, 1.25, 2, GLAS)); b.kiste(-2.25, -1.25, 2, 4.75, -2, -1, ziegel).kiste(-2.25, -1.25, 4, 4.25, -2, -1, H).kiste(-2, -1.5, 4.5, 4.75, -1.75, -1.25, D); b.kiste(2, 2.5, .25, .75, 1.25, 2, KISTE).kiste(2, 2.5, .25, .75, -2, -1.5, KISTE).kiste(2, 2.5, .75, 1.25, 1.5, 2, KISTE); b.licht(1.5, 1.75, 1.5, 1.75, -.75, .75);
  },
  mine: b => {
    b.teil('mine'); platte(b, -2.5, 2.5, -2.5, 2.5, HOLZ); b.kugel(-1.2, .8, 0, 1.4, 1.5, 2, (i, j, k) => (wurf(i, j, k) > .85 ? '#ffd23e' : wurf(i, j, k) > .4 ? BETON2 : '#767c8a'), .25); b.kiste(-.25, 1.25, .25, 1.75, -1, 1, HOLZ).kiste(-.5, 1.5, 1.75, 2, -1.25, 1.25, '#a56e40').kiste(1, 1.25, .25, 1.25, -.5, .5, D); b.beide(() => { b.stab([1.75, .25, 1.4], [.3, 4.4, .4], '#a56e40').stab([-1.25, .25, 1.4], [0, 4.4, .4], '#a56e40').stab([1.2, 1.75, 1.1], [-.8, 1.75, 1.1], HOLZ).stab([.8, 3, .8], [-.4, 3, .8], HOLZ); }); b.rad(.125, 4.5, -.25, .25, .8, D).rad(.125, 4.5, -.25, .25, .45, GELB); b.kiste(1.25, 2.5, .25, .5, -.5, .5, D).kiste(1.5, 2.25, .5, 1, -.5, .5, ZIEGEL).kiste(1.75, 2.25, 1, 1.25, -.25, .25, '#ffd23e'); b.licht(1, 1.25, 1.25, 1.5, -.5, .5);
  },
  zentrum: b => {
    b.teil('zentrum'); platte(b, -2.5, 2.75, -2.75, 2.5); b.kiste(-2, 1.5, .25, 1.75, -2.5, 2, H).kiste(-2, 1.5, 1.75, 2, -2.5, 2, DACH).kiste(1.25, 1.5, .25, 1.25, -.5, .5, D).kiste(1.5, 2, 1.25, 1.5, -.75, .75, ROT); for (const z of [-2.25, -1.25, 1]) b.kiste(1.25, 1.5, .75, 1.25, z, z + .75, GLAS); b.kiste(-1.5, 0, 2, 4, -2.5, -1, PUTZ).kiste(-1.75, .25, 4, 4.75, -2.75, -.75, GLAS).kiste(-1.75, .25, 4.75, 5, -2.75, -.75, H).kiste(-1, -.75, 5, 6, -2, -1.75, D).kiste(-1, -.75, 5.75, 6, -2, -1.75, ROT); b.kiste(-.75, 0, 2, 2.5, .25, 1, D2);
    b.teil('schuessel', [-.5, 2.5, .5]); b.kiste(-.75, -.25, 2.5, 3, .25, .75, D); for (let y = 0; y < 9; y++) for (let z = -4; z < 5; z++) { const q = Math.hypot(y - 4, z); if (q < 4.6) b.kiste(-.5 + (q > 3 ? .5 : q > 1.6 ? .25 : 0), -.25 + (q > 3 ? .5 : q > 1.6 ? .25 : 0), 2.75 + y * .25, 3 + y * .25, .25 + z * .25, .5 + z * .25, q > 3 ? H : '#d5dae2'); } b.kiste(-.25, .75, 3.75, 4, .25, .5, D).kiste(.5, 1, 3.5, 4.25, 0, .75, ROT); b.licht(0, .25, 4.25, 4.5, -2.5, -1);
  },
};

/** Bewuchs, je Modellname eine Funktion. F: Farben. Hier ist ein Würfel .35 gross, auf der Karte wird er so gross wie bei den Einheiten */
export const BAUM = .35;
export const bewuchs = F => {
  const v = BAUM, laub = (a, b, c) => (i, j, k) => { const w = wurf(i, j, k); return w > .72 ? b : w < .25 ? c : a; }, kr = laub(F.laub, F.laub2, F.laub3), nd = laub(F.nadel, F.nadel2, F.nadel3), fe = (i, j, k) => (wurf(i, j, k) > .6 ? F.fels2 : F.fels), q = n => n * v;
  return {
    laubbaum: b => { b.teil('baum').kiste(-q(1), q(1), -q(1), q(6), -q(1), q(1), F.holz); b.kugel(0, q(8.5), 0, q(4.6), q(3.6), q(4.6), kr, .3).kugel(q(3), q(6), q(2), q(2.6), q(2), q(2.6), kr, .3, 4).kugel(-q(2), q(6.5), -q(3), q(2.6), q(2), q(2.4), kr, .3, 8); },
    laubbaum2: b => { b.teil('baum').kiste(-q(1), q(1), -q(1), q(5), -q(1), q(1), F.holz); b.kugel(0, q(6.5), 0, q(3.8), q(2.8), q(3.8), kr, .25, 2).kugel(q(.5), q(10), 0, q(2.9), q(2.6), q(2.9), kr, .25, 5); },
    kiefer: b => { b.teil('baum').kiste(-q(1), q(1), -q(1), q(3), -q(1), q(1), F.holz); for (const [y, r] of [[2, 4.3], [3, 3.6], [4, 2.7], [5, 3.5], [6, 2.8], [7, 2], [8, 2.7], [9, 2], [10, 1.5], [11, 1.5], [12, .8], [13, .8]]) b.wo(-q(5), q(5), q(y), q(y + 1), -q(5), q(5), (x, _, z) => Math.abs(x) + Math.abs(z) < q(r * 1.3) && Math.max(Math.abs(x), Math.abs(z)) < q(r), nd); },
    kiefer2: b => { b.teil('baum').kiste(-q(1), q(1), -q(1), q(3), -q(1), q(1), F.holz); for (const [y, r] of [[2, 3.5], [3, 3.5], [4, 2.6], [5, 2.6], [6, 2.6], [7, 1.6], [8, 1.6], [9, 1.6], [10, .8], [11, .8]]) b.wo(-q(4), q(4), q(y), q(y + 1), -q(4), q(4), (x, _, z) => Math.abs(x) + Math.abs(z) < q(r * 1.4) && Math.max(Math.abs(x), Math.abs(z)) < q(r), nd); },
    busch: b => { b.teil('busch').kugel(0, q(1), 0, q(2.6), q(2.4), q(2.4), laub(F.busch, F.laub2, F.laub), .3).kugel(q(2), q(.5), q(1), q(1.6), q(1.6), q(1.6), laub(F.busch, F.laub2, F.laub), .3); },
    trockenbusch: b => { b.teil('busch'); for (let i = 0; i < 6; i++) { const w = i * 1.05; b.stab([0, 0, 0], [Math.cos(w) * q(2.6), q(2 + i % 3), Math.sin(w) * q(2.6)], i & 1 ? F.duerr : F.duerr2); } b.kiste(-q(1), q(1), 0, q(1), -q(1), q(1), F.duerr2); },
    fels: b => { b.teil('fels').kugel(0, q(1), 0, q(3.8), q(3.2), q(3.4), fe, .3).kugel(q(3.4), 0, q(2), q(2), q(2), q(2), fe, .3); },
    felsnadel: b => { b.teil('fels').kiste(-q(2), q(2), -q(1), q(6), -q(2), q(2), fe).kiste(-q(1), q(1), q(6), q(9), -q(1), q(1), fe).kiste(q(2), q(4), -q(1), q(4), 0, q(2), fe).kiste(-q(4), -q(2), -q(1), q(3), -q(1), q(1), fe).kiste(-q(1), q(1), q(6), q(7), q(1), q(2), fe).kiste(-q(1), q(1), -q(1), q(2), q(2), q(4), fe); },
    felsplatte: b => { b.teil('fels').kiste(-q(4), q(4), -q(1), q(1), -q(3), q(3), fe).kiste(-q(3), q(2), q(1), q(2), -q(3), q(1), fe).kiste(q(4), q(5), -q(1), q(1), -q(1), q(2), fe); },
    stamm: b => { b.teil('stamm').kiste(-q(6), q(6), 0, q(3), -q(1), q(2), F.holz).kiste(-q(6), q(6), 0, q(1), -q(1), q(0), null).kiste(q(5), q(6), q(1), q(2), 0, q(1), F.kern).kiste(-q(6), -q(5), q(1), q(2), 0, q(1), F.kern).kiste(-q(3), q(1), q(2), q(3), -q(1), q(1), F.laub).kiste(q(2), q(3), q(3), q(5), 0, q(1), F.holz); },
    totbaum: b => { b.teil('baum').kiste(-q(1), q(1), -q(1), q(5), -q(1), q(1), F.tot).kiste(0, q(1), q(5), q(9), 0, q(1), F.tot).kiste(q(1), q(4), q(5), q(6), 0, q(1), F.tot).kiste(q(3), q(4), q(6), q(8), 0, q(1), F.tot).kiste(-q(3), 0, q(6), q(7), 0, q(1), F.tot).kiste(-q(3), -q(2), q(7), q(9), 0, q(1), F.tot).kiste(0, q(1), q(4), q(5), -q(4), -q(1), F.tot).kiste(0, q(1), q(5), q(7), -q(4), -q(3), F.tot); },
    pilze: b => { b.teil('stiele'); for (const [x, z, h, r, f] of [[0, 0, 4, 2.7, F.hut], [3, 2, 2, 1.6, F.hut2], [-3, 1, 3, 1.6, F.hut]]) { b.kiste(q(x - 1), q(x + (r > 2 ? 1 : 0)), 0, q(h), q(z - 1), q(z + (r > 2 ? 1 : 0)), F.kern); b.wo(q(x - 4), q(x + 4), q(h), q(h + 1), q(z - 4), q(z + 4), (p, _, s) => Math.hypot(p - q(x), s - q(z)) < q(r), (i, j, k) => (wurf(i, j, k) > .8 ? F.punkt : f)); b.wo(q(x - 4), q(x + 4), q(h + 1), q(h + 2), q(z - 4), q(z + 4), (p, _, s) => Math.hypot(p - q(x), s - q(z)) < q(r - .9), (i, j, k) => (wurf(i, j, k) > .8 ? F.punkt : f)); } },
  };
};
/** Mine und Panzersperre in Kartenmassen, mitten auf dem Feld. Würfel .0625 */
export const FORMEN = {
  mine: b => { b.teil('mine'); for (const [x, z] of [[-.36, .2], [.36, .24], [0, -.34]]) b.turm(x, z, 0, .0625, .19, D).turm(x, z, .0625, .125, .13, D2).kiste(x - .0625, x + .0625, .125, .1875, z - .0625, z + .0625, ROT); },
  sperre: b => { b.teil('sperre'); for (const i of [-1, 0, 1]) { const x = i * .46, z = i ? .1 : -.16; for (const [p, q] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.stab([x + p * .2, 0, z + q * .2], [x, .25, z], M, 2).stab([x, .25, z], [x + p * .16, .44, z + q * .16], '#b9bfca', 1); } },
};

/** Sondereinheiten, Schiffe, Sondergebäude, Hafen und Sprengkopf nach den gemeinsamen Plänen */
export const SONDER = sonderplaene(wuerfelHand, S, { D, D2, M, H, GLAS, GELB, ROT, GR, GR2, HOLZ, BLUETE: ROSA, BETON, DACH });
