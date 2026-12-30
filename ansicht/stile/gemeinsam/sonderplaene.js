// Baupläne für Sondereinheiten, Sondergebäude, Schiffe, Hafen und Sprengkopf. Jeder Plan steht nur einmal hier und wird mit dem
// Baukasten des Stils gebaut: Würfel, Pappe oder Spielzeug. Masse, Namen und Drehpunkte der Teile wie in den Modelldateien, vorn ist +x.
// Leuchtendes kommt immer zuletzt: licht(mitte, Kisten).

/** Sondereinheiten der Pflanzen, sie leuchten grün */
export const GRUEN = new Set(['urbaum', 'schwarmtraeger']);

/** Punkt im Vieleck, für die Würfel */
const drin = (P, x, y) => { let in_ = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) in_ = !in_; } return in_; };
const spanne = (P, i) => [Math.min(...P.map(p => p[i])), Math.max(...P.map(p => p[i]))];

/** Hand für wuerfel(): Schrägen werden zu Stufen */
export function wuerfelHand(b) {
  const v = b.v, oben = (y0, y1, f, d, bau) => { bau(y0, y1, f); if (d !== f && y1 - y0 > v * 1.5) bau(y1 - v, y1, d); };
  return {
    teil: (n, m) => b.teil(n, m), beide: f => b.beide(f),
    box: (x0, x1, y0, y1, z0, z1, f, d = f) => oben(y0, y1, f, d, (u, o, g) => b.kiste(x0, x1, u, o, z0, z1, g)),
    kiste: ([a, c, e, g], y, [h, i, k, l], Y, f, d = f) => oben(y, Y, f, d, (u, o, q) => b.wo(Math.min(a, h), Math.max(c, i), u, o, Math.min(e, k), Math.max(g, l), (px, py, pz) => { const t = (py - y) / (Y - y); return px > a + (h - a) * t && px < c + (i - c) * t && pz > e + (k - e) * t && pz < g + (l - g) * t; }, q)),
    prisma: (P, z0, z1, f) => b.wo(...spanne(P, 0), ...spanne(P, 1), z0, Math.max(z1, z0 + v), (x, y) => drin(P, x, y), f),
    platte: (P, y0, y1, f, d = f) => oben(y0, y1, f, d, (u, o, g) => b.wo(...spanne(P, 0), u, Math.max(o, u + v), ...spanne(P, 1), (x, _, z) => drin(P, x, z), g)),
    rohr(p, q, ra, rb, n, f) {
      if (Math.max(ra, rb) < v * .9) return b.stab(p, q, f, 1); const R = Math.max(ra, rb) + v, D = q.map((w, i) => w - p[i]), l2 = D.reduce((s, w) => s + w * w, 0), g = i => [Math.min(p[i], q[i]) - (Math.abs(D[i]) ** 2 > l2 * .98 ? 0 : R), Math.max(p[i], q[i]) + (Math.abs(D[i]) ** 2 > l2 * .98 ? 0 : R)];
      return b.wo(...g(0), ...g(1), ...g(2), (x, y, z) => { const w = [x - p[0], y - p[1], z - p[2]], t = w.reduce((s, a, i) => s + a * D[i], 0) / l2; return t > -.001 && t < 1.001 && Math.hypot(...w.map((a, i) => a - D[i] * t)) < Math.max(v * .6, ra + (rb - ra) * t); }, f);
    },
    kugel: (x, y, z, a, c, e, f, saat = 1) => b.kugel(x, y, z, a, c, e, f, .22, saat),
    licht(m, L) { b.teil('glut', m); for (const q of L) b.licht(...q); },
  };
}
/** Hand für pappe() und spielzeug(). kugel: wie der Baukasten Rundes macht, hell: Farbe der Leuchtflächen am Tag */
export const flaechenHand = (kugel, hell) => b => ({
  teil: (n, m) => b.teil(n, m), beide: f => b.beide(f), box: (...a) => b.box(...a), kiste: (...a) => b.kiste(...a), prisma: (...a) => b.prisma(...a), platte: (...a) => b.platte(...a), rohr: (...a) => b.rohr(...a),
  kugel: (...a) => kugel(b, ...a),
  licht(m, L) { b.teil('glut', m); for (const q of L) b.box(...q, hell); },
});

/**
 * hand: siehe oben. S: Farbe der Seite wie im Baukasten. F: Farben des Stils { D dunkel, D2 Eisen, M Metall, H hell, GLAS, GELB, ROT,
 * GR und GR2 Laub, HOLZ, BLUETE, BETON, DACH }. Liefert { EINHEITEN, HAEUSER, FORMEN }, je Name eine Funktion für den Baukasten
 */
export function sonderplaene(hand, S, F) {
  const { D, D2, M, H, GLAS, GELB, ROT, GR, GR2, HOLZ, BLUETE, BETON, DACH } = F, mit = L => Object.fromEntries(Object.entries(L).map(([n, f]) => [n, b => f(hand(b))]));
  const kreis = (n, r, dreh = 0) => Array.from({ length: n }, (_, i) => { const w = (i + dreh) / n * Math.PI * 2; return [Math.cos(w) * r, Math.sin(w) * r]; });
  /** Rumpf eines Schiffs: P ist das Deck von oben, darunter läuft er schmaler zu. Ein heller Strich an der Bordwand trennt ihn vom Wasser */
  const rumpf = (b, P, y0, y1, deck) => { b.platte(P.map(([x, z]) => [x * .93, z * .8]), y0, (y0 + y1) / 2, D); b.platte(P, (y0 + y1) / 2, y1, S(.85), deck); };
  /** Stamm mit Wurzeln und Armen, für Urbaum und Mutterbaum */
  const stamm = (b, r, h, weit, n) => {
    b.rohr([0, -.2, 0], [0, h * .45, 0], r * 1.15, r * .85, 8, HOLZ); b.rohr([0, h * .4, 0], [.1, h, 0], r * .85, r * .75, 8, HOLZ);
    kreis(n, 1, .3).forEach(([c, s], i) => { const w = weit * (i % 2 ? 1 : .86); b.rohr([c * r * .7, h * .32, s * r * .7], [c * w * .6, .75, s * w * .6], .42, .34, 6, HOLZ); b.rohr([c * w * .58, .8, s * w * .58], [c * w, -.1, s * w], .34, .16, 6, i % 2 ? GR2 : HOLZ); });
  };
  return {
    EINHEITEN: mit({
      landkreuzer(b) {
        b.teil('wanne'); b.beide(() => {
          b.prisma([[-3.7, 0], [3.6, 0], [4.4, .8], [4, 1.5], [-3.9, 1.5], [-4.2, .8]], 1.5, 2.5, D, D2); for (let i = 0; i < 6; i++) b.rohr([-3.1 + i * 1.25, .7, 2.4], [-3.1 + i * 1.25, .7, 2.66], .42, .42, 8, M);
          b.box(-4, 3.8, 1.5, 1.75, 1.25, 2.6, S(.8), S(1.15)); b.box(-3.4, -1.2, 1.75, 2.2, 1.75, 2.45, S(1), S(1.3)); b.box(-.6, 1.4, 1.75, 2, 1.85, 2.4, HOLZ);
        });
        b.box(-4, 4, .5, 1.5, -1.5, 1.5, S(.7)); b.kiste([-4, 4.1, -1.7, 1.7], 1.5, [-3.8, 3.2, -1.5, 1.5], 2, S(1), S(1.2)); b.kiste([-3.8, -.4, -1.5, 1.5], 2, [-3.6, -.8, -1.3, 1.3], 2.85, S(.95), S(1.25));
        b.box(-1.2, -.3, 2, 4.2, -1.5, -.6, S(1.1), S(1.4)); b.box(-.35, -.2, 3.3, 3.9, -1.4, -.7, GLAS); b.rohr([-.8, 4.2, -1.1], [-.8, 5.7, -1.1], .09, .06, 4, D); b.box(-1.1, -.5, 4.9, 5.1, -1.4, -.8, M); for (const z of [-.7, .7]) b.rohr([-3.9, 2, z], [-3.9, 3.5, z], .28, .24, 7, D2);
        b.teil('turm', [1.75, 1.88, 0]); b.kiste([.4, 3.1, -1.15, 1.15], 2, [.7, 2.6, -.9, .9], 3, S(1.1), S(1.4)); b.beide(() => { b.rohr([2.7, 2.5, .42], [5.6, 2.6, .42], .2, .16, 7, S(.75)); b.rohr([5.5, 2.6, .42], [6.1, 2.62, .42], .27, .27, 7, D); }); b.rohr([1.2, 3, .4], [1.2, 3.3, .4], .35, .3, 7, D2);
        b.teil('turm2', [-2.45, 2.85, 0]); b.kiste([-3.4, -1.5, -.95, .95], 2.85, [-3.2, -1.8, -.75, .75], 3.7, S(1.1), S(1.4)); b.beide(() => { b.rohr([-1.7, 3.3, .3], [.9, 3.4, .3], .14, .12, 6, S(.75)); b.rohr([.8, 3.4, .3], [1.3, 3.4, .3], .2, .2, 6, D); });
        b.licht([0, 0, 0], [[4, 4.25, 1.2, 1.45, .8, 1.2], [4, 4.25, 1.2, 1.45, -1.2, -.8]]);
      },
      schreiter(b) {
        b.teil('beine'); b.rohr([0, 3.7, 0], [0, 4.3, 0], 1.25, 1.35, 8, D); b.beide(() => { for (const s of [1, -1]) { b.rohr([s * .9, 4, .7], [s * 2.4, 4.8, 1.7], .32, .3, 6, D2); b.kugel(s * 2.4, 4.8, 1.7, .48, .48, .48, S(1.2)); b.rohr([s * 2.4, 4.8, 1.7], [s * 3.1, 1.9, 2.15], .3, .26, 6, S(.85)); b.rohr([s * 3.1, 1.9, 2.15], [s * 3.4, .2, 2.35], .2, .16, 6, D2); b.kiste([s * 3.4 - .5, s * 3.4 + .5, 1.95, 2.75], 0, [s * 3.4 - .3, s * 3.4 + .3, 2.1, 2.6], .35, D); } });
        b.teil('rumpf', [0, 3.95, 0]); b.kiste([-2.3, 2, -1.2, 1.2], 4.2, [-2.7, 2.5, -1.4, 1.4], 4.9, S(.8)); b.kiste([-2.7, 2.5, -1.4, 1.4], 4.9, [-2, 1.4, -.9, .9], 6, S(1.05), S(1.35)); b.box(-3, -2.5, 4.5, 5.4, -.9, .9, D2); b.rohr([-.4, 5.9, 0], [-.4, 6.3, 0], .7, .6, 8, D);
        b.kiste([-1.7, 1.1, -.55, .55], 6.2, [-1.5, .9, -.45, .45], 7.1, S(1.1), S(1.4)); b.rohr([1, 6.6, 0], [5, 6.6, 0], .3, .22, 8, D2); for (const x of [2, 3.2, 4.4]) b.rohr([x, 6.6, 0], [x + .3, 6.6, 0], .4, .4, 8, S(1)); b.rohr([4.9, 6.6, 0], [5.5, 6.6, 0], .36, .3, 8, ROT);
        b.beide(() => b.rohr([-1.6, 6, .7], [-2, 7.4, .85], .07, .05, 4, D)); b.licht([0, 3.95, 0], [[2.3, 2.6, 4.75, 5.05, .3, 1], [2.3, 2.6, 4.75, 5.05, -1, -.3]]);
      },
      urbaum(b) {
        b.teil('stamm'); stamm(b, 1, 5, 3.4, 7); b.beide(s => { b.rohr([.3, 3.1, .7], [1.7, 3.3, 1.9], .32, .26, 6, HOLZ); b.rohr([1.7, 3.3, 1.9], [3, s > 0 ? 4 : 2.6, 2.1], .26, .12, 6, S(.9)); b.kugel(3, s > 0 ? 4 : 2.6, 2.1, .4, .4, .4, S(1.3), 2); });
        b.teil('krone', [.1, 4.7, 0]); b.kugel(0, 5.7, 0, 2.2, 1.3, 2.2, GR, 3); for (const [i, [c, s]] of kreis(6, 1.95).entries()) { b.kugel(c, 5.1 + i % 2 * .35, s, 1.15, .85, 1.15, i % 2 ? GR2 : GR, i + 5); b.kugel(c * 1.2, 5.85 + i % 2 * .35, s * 1.2, .52, .5, .52, S(1.15), i + 9); } b.kugel(0, 6.9, 0, 1.2, .8, 1.2, S(1), 4); b.kugel(.5, 7.4, .3, .5, .35, .5, S(1.5), 8);
        b.licht([0, 0, 0], [[.95, 1.2, 2.6, 3, .2, .6], [.95, 1.2, 2.6, 3, -.6, -.2], [.95, 1.2, 1.9, 2.1, -.4, .4]]);
      },
      traeger(b) {
        b.teil('rumpf'); rumpf(b, [[-4.4, -1.1], [2.8, -1.1], [4.6, -.3], [4.6, .3], [2.8, 1.1], [-4.4, 1.1]], -.6, .9, S(.9)); b.platte([[-4.4, -1.7], [1.2, -1.7], [2.6, -1.2], [4.5, -.9], [4.5, .9], [2.6, 1.4], [-4.4, 1.4]], .9, 1.2, S(.7), S(1.05));
        for (let x = -3.9; x < 4; x += 1.1) b.box(x, x + .6, 1.2, 1.28, -.13, .13, H); b.box(-4.3, 1.1, 1.2, 1.28, -1.62, -1.45, GELB); b.box(-.9, 1, 1.2, 2.2, .7, 1.4, S(1.2), S(1.5)); b.box(-.5, .6, 2.2, 2.7, .75, 1.35, GLAS, H); b.rohr([0, 2.7, 1.05], [0, 3.7, 1.05], .1, .06, 4, D); b.box(-.3, .3, 3.1, 3.3, .7, 1.4, M);
        for (const [x, z] of [[-3.3, .75], [-2.2, .8], [2.4, -.6]]) b.platte([[x + .55, z], [x + .1, z + .12], [x - .1, z + .5], [x - .3, z + .5], [x - .15, z + .1], [x - .45, z], [x - .15, z - .1], [x - .3, z - .5], [x - .1, z - .5], [x + .1, z - .12]], 1.2, 1.5, H);
      },
      zerstoerer(b) {
        b.teil('rumpf'); rumpf(b, [[-3.8, -.7], [1.6, -.9], [4.1, -.1], [4.1, .1], [1.6, .9], [-3.8, .7]], -.5, .75, S(1.15)); b.kiste([-1.4, 1.2, -.65, .65], .75, [-1.2, .9, -.5, .5], 1.6, S(.95), S(1.3)); b.kiste([-.2, 1, -.5, .5], 1.6, [0, .8, -.4, .4], 2.3, S(1.2), S(1.5)); b.box(.75, 1, 1.85, 2.15, -.4, .4, GLAS);
        b.rohr([.2, 2.3, 0], [.2, 3.7, 0], .1, .06, 4, D); b.box(0, .4, 3, 3.15, -.45, .45, M); b.rohr([-.9, 1.5, 0], [-1.05, 2.5, 0], .32, .28, 7, D2); b.box(-2.7, -1.8, .75, 1.3, -.45, .45, M, H); b.rohr([-3.2, .75, 0], [-3.2, .85, 0], .55, .55, 8, GELB);
        b.teil('turm', [2.15, .88, 0]); b.kiste([1.65, 2.7, -.45, .45], .8, [1.8, 2.5, -.35, .35], 1.45, S(1.1), S(1.45)); b.rohr([2.5, 1.2, 0], [3.9, 1.35, 0], .12, .1, 6, D);
      },
      landungsboot(b) {
        b.teil('rumpf'); b.platte([[-3, -1.1], [2.9, -1.1], [2.9, 1.1], [-3, 1.1]], -.4, .25, D, D2); b.beide(() => { b.box(-3, 2.9, .25, 1.05, 1.05, 1.3, S(.9), S(1.3)); b.box(-3, 2.9, -.2, .25, 1.1, 1.3, S(.75)); }); b.box(-3, -2.75, .25, 1.05, -1.3, 1.3, S(.85));
        b.prisma([[2.7, .1], [2.95, .1], [3.3, 1.35], [3.05, 1.35]], -1.05, 1.05, GELB); b.box(-2.7, -1.5, .25, 1.7, -.95, .95, S(1.05), S(1.4)); b.box(-1.55, -1.4, 1.1, 1.45, -.7, .7, GLAS); b.rohr([-2.2, 1.7, .5], [-2.2, 2.9, .5], .09, .06, 4, D); b.rohr([-2.2, 1.7, -.5], [-1.3, 1.95, -.5], .14, .1, 5, D);
        b.box(-.9, .1, .25, .85, -.75, .1, HOLZ); b.box(.5, 1.9, .25, .8, -.5, .5, S(.8), S(1.2)); b.box(.8, 1.4, .8, 1.15, -.3, .3, S(1.1));
      },
      schwarmtraeger(b) {
        b.teil('rumpf'); rumpf(b, [[-4.2, -.8], [-2.4, -1.6], [2, -1.6], [4.3, -.35], [4.3, .35], [2, 1.6], [-2.4, 1.6], [-4.2, .8]], -.6, 1, S(1.05)); for (const x of [-.6, .8, 2.2]) b.beide(() => { b.rohr([x, 1, .78], [x, 1.18, .78], .55, .55, 8, D); b.kugel(x, 1.3, .78, .3, .22, .3, H, 2); });
        b.kiste([-3.6, -1.3, -1.1, 1.1], 1, [-3, -1.7, -.6, .6], 2.2, S(.85), S(1.3)); b.kiste([-3, -1.8, -.5, .5], 2.2, [-2.6, -2.2, -.2, .2], 3, D2, ROT); b.rohr([-2.4, 3, 0], [-2.4, 3.7, 0], .1, .06, 4, D); b.licht([0, 0, 0], [[4.05, 4.35, .55, .8, -.35, .35], [-1.6, -1.35, 1.3, 1.6, -.5, .5]]);
      },
      kreuzer(b) {
        b.teil('rumpf'); rumpf(b, [[-3.6, -.6], [.2, -1], [4.1, -.1], [4.1, .1], [.2, 1], [-3.6, .6]], -.5, .8, S(1.1)); b.prisma([[-3.1, .8], [.9, .8], [-.4, 2.1], [-1.4, 2.3], [-2.6, 1.3]], -.55, .55, S(.9), S(1.25)); b.beide(() => b.prisma([[-3.6, .7], [-2.2, .7], [-3.4, 1.8]], .35, .6, D2)); b.rohr([-1.2, 2.2, 0], [-1.2, 3.4, 0], .12, .05, 4, D); b.box(-1.5, -.9, 2.7, 2.85, -.4, .4, ROT);
        b.teil('turm', [1.75, .93, 0]); b.kiste([1.2, 2.3, -.5, .5], .85, [1.3, 2, -.35, .35], 1.45, S(1.1), S(1.45)); b.beide(() => b.rohr([2, 1.2, .2], [3.4, 1.3, .2], .1, .08, 5, D)); b.licht([0, 0, 0], [[-.35, -.1, 1.55, 1.8, -.4, .4]]);
      },
      ponton(b) {
        b.teil('rumpf'); b.beide(() => { b.rohr([-2.9, .1, 1.05], [2.6, .1, 1.05], .5, .5, 7, S(.95)); b.rohr([2.5, .1, 1.05], [3.3, .3, 1.05], .5, .2, 7, S(.8)); for (const x of [-2, 0, 2]) b.rohr([x, .1, 1.05], [x + .25, .1, 1.05], .56, .56, 7, D); }); b.box(-2.7, 2.6, .5, .85, -1.3, 1.3, D2, S(1.15));
        b.kiste([-2.6, -1.4, -.7, .7], .85, [-2.5, -1.7, -.5, .5], 1.8, S(1), S(1.4)); b.rohr([-2, 1.8, 0], [-2, 2.5, 0], .1, .06, 4, D); b.box(-.7, .5, .85, 1.5, -.9, .1, HOLZ); b.box(.9, 2.1, .85, 1.25, -.5, .7, M, H); b.box(2.4, 2.65, .85, 1.1, -1.2, 1.2, GELB); b.licht([0, 0, 0], [[-1.6, -1.35, 1.2, 1.45, -.4, .4]]);
      },
    }),
    HAEUSER: mit({
      ruestungswerk(b) {
        b.teil('bau'); b.box(-3.1, 4, -.2, .15, -2.7, 2.7, BETON); b.box(-2.9, 1.4, .15, 3.1, -2.4, 2.4, DACH, H); b.beide(() => { b.kiste([-2.9, 1.4, .1, 2.4], 3.1, [-2.9, 1.4, .9, 1.6], 3.8, M); b.box(-1.9, -1, 1.2, 2.2, 2.38, 2.5, GLAS); b.box(-.4, .5, 1.2, 2.2, 2.38, 2.5, GLAS); });
        b.box(1.35, 1.55, .15, 2.5, -1.5, 1.5, D); b.box(1.4, 1.62, 2.5, 2.8, -1.7, 1.7, GELB); b.beide(() => { b.box(3.3, 3.7, .15, 5.6, 2.1, 2.5, GELB); b.box(-2, -1.6, 3, 5.6, 2, 2.4, GELB); b.box(-2.2, 4, 5.4, 5.8, 2.05, 2.45, GELB); }); b.box(1.8, 2.4, 5.6, 6.1, -2.4, 2.4, ROT); b.rohr([2.1, 5.6, 0], [2.1, 3.3, 0], .08, .08, 4, D); b.box(1.8, 2.4, 2.9, 3.3, -.3, .3, D2);
        b.box(1.9, 3.7, .3, 1, -.9, .9, D2); b.kiste([2.1, 3.4, -.6, .6], 1, [2.3, 3.1, -.45, .45], 1.6, M, H); b.rohr([-2.3, 3, -1.6], [-2.3, 6.5, -1.6], .45, .36, 7, BETON); b.rohr([-2.3, 5.4, -1.6], [-2.3, 5.9, -1.6], .5, .48, 7, ROT); b.licht([0, 0, 0], [[1.5, 1.7, 1.9, 2.3, -1.2, 1.2]]);
      },
      kernschmiede(b) {
        b.teil('bau'); b.platte(kreis(8, 3.1, .5), -.2, .4, D2, M); b.rohr([0, .4, 0], [0, 3.4, 0], 1.75, 1.35, 8, M); b.rohr([0, 1, 0], [0, 1.35, 0], 1.9, 1.85, 8, ROT); b.rohr([0, 3.4, 0], [0, 3.8, 0], 1.6, 1.6, 8, D); b.rohr([0, 4.7, 0], [0, 5.1, 0], 1.3, 1, 8, D); b.rohr([0, 5.1, 0], [0, 6.5, 0], .4, .1, 6, ROT);
        for (const [x, z] of kreis(4, 2.5, .5)) { b.rohr([x, .3, z], [x * .85, 3.4, z * .85], .32, .28, 6, D2); b.rohr([x * .85, 3.4, z * .85], [x * .4, 4.9, z * .4], .28, .2, 6, D2); b.kugel(x * .85, 3.4, z * .85, .4, .4, .4, ROT, 2); } b.box(1.5, 2.6, .3, 1.3, -.6, .6, D);
        b.licht([0, 0, 0], [[-.8, .8, 3.8, 4.7, -.8, .8], [2.55, 2.7, .5, 1.1, -.4, .4]]);
      },
      mutterbaum(b) {
        b.teil('bau'); stamm(b, 1.35, 4.6, 3.7, 8); b.kugel(0, 5.6, 0, 2.6, 1.5, 2.6, GR, 3); kreis(7, 2.2).forEach(([c, s], i) => { b.kugel(c, 4.8 + i % 2 * .4, s, 1.2, .9, 1.2, i % 2 ? GR2 : GR, i + 5); b.kugel(c * 1.2, 5.6 + i % 2 * .5, s * 1.2, .5, .5, .5, BLUETE, i + 9); }); b.kugel(0, 6.8, 0, 1.3, .7, 1.3, BLUETE, 6);
        for (const [x, z] of [[2, 1.2], [1.8, -1.5], [-.5, 2.3]]) { b.kugel(x, .7, z, .7, .85, .7, BLUETE, 4); b.kugel(x, 1.4, z, .35, .3, .35, GELB, 4); } b.licht([0, 0, 0], [[1.05, 1.4, 1.7, 2.6, -.4, .4]]);
      },
      festung(b) {
        b.teil('bau'); b.platte(kreis(8, 4.4, .5), -.2, .6, D2, M); b.rohr([0, .6, 0], [0, 2.4, 0], 3.5, 3.2, 8, D2, { deckel: M }); b.rohr([0, 2.4, 0], [0, 4.4, 0], 2.3, 1.9, 8, M, { deckel: D2 }); b.rohr([0, 4.4, 0], [0, 4.9, 0], 2.2, 2.2, 8, ROT); b.rohr([0, 4.9, 0], [0, 6.1, 0], 1.6, .9, 8, D2); b.rohr([0, 6.1, 0], [0, 7.7, 0], .35, .08, 5, ROT);
        for (const [x, z] of kreis(8, 3.7, .5)) { b.rohr([x, 0, z], [x, 3, z], .62, .5, 6, D); b.rohr([x, 3, z], [x, 3.5, z], .7, .1, 6, ROT); } b.box(3.1, 3.9, .4, 1.9, -.7, .7, D); b.box(3.85, 4, 1.9, 2.2, -.9, .9, GELB); b.beide(() => b.rohr([1.6, 3.4, .7], [3.4, 3.7, 1], .24, .18, 6, D));
        b.licht([0, 0, 0], [[2.05, 2.3, 3, 3.4, -.5, .5], [3.85, 4, .7, 1.6, -.4, .4]]);
      },
      sprengkopf(b) {
        b.teil('kopf'); b.box(-1.8, 1.9, 0, .25, -.8, .8, HOLZ); for (const x of [-1.2, 1]) b.kiste([x - .2, x + .2, -.8, .8], .25, [x - .2, x + .2, -.5, .5], .8, D2); b.rohr([-1.4, 1.2, 0], [1.2, 1.2, 0], .75, .75, 10, GELB); b.rohr([-.35, 1.2, 0], [.15, 1.2, 0], .8, .8, 10, D); b.rohr([1.2, 1.2, 0], [2.4, 1.2, 0], .75, .15, 10, ROT);
        b.rohr([-2, 1.2, 0], [-1.4, 1.2, 0], .4, .75, 10, D2); b.box(-2.2, -1.4, .3, 2.1, -.1, .1, D); b.box(-2.2, -1.4, 1.1, 1.3, -.9, .9, D); b.box(-.6, .4, 0, 1, 1.1, 1.6, D2); b.licht([0, 0, 0], [[-.35, .15, .55, .85, 1.55, 1.75]]);
      },
    }),
    /** Der Hafen steht in der Mitte seines Felds, hier in Metern der Karte: hinten der Kai mit Schuppen, daneben der Kran */
    FORMEN: mit({
      hafen(b) {
        b.teil('hafen'); b.box(-.68, .68, 0, .16, -.8, -.3, BETON, H); for (const x of [-.6, -.2, .2, .6]) b.box(x - .04, x + .04, .16, .29, -.38, -.3, D); b.box(-.64, -.02, .16, .5, -.78, -.45, ROT); b.kiste([-.68, .02, -.82, -.41], .5, [-.62, -.04, -.68, -.55], .66, DACH); b.box(-.43, -.23, .16, .4, -.46, -.42, D);
        b.box(.27, .4, .16, 1.1, -.67, -.54, GELB); b.box(-.26, .72, 1.06, 1.18, -.66, -.55, GELB); b.box(.52, .72, .94, 1.08, -.69, -.52, D2); b.box(-.2, -.17, .6, 1.08, -.62, -.59, D); b.box(-.29, -.08, .52, .68, -.68, -.52, HOLZ);
      },
    }),
  };
}
