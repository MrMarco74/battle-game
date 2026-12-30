// Straßennetz: welches Straßenfeld wohin verbunden ist und wo der Straßenzug verläuft.
// Reine Rechnung ohne three.js und ohne Aussehen, damit jede Darstellung sie übernehmen kann (siehe doku/strassennetz.md).
// Maße: ein Feld ist √3 breit, Reihen liegen 1,5 auseinander, Feld (0,0) liegt im Ursprung.
import { nachbarn } from '../regeln/hex.js';

const S3 = Math.sqrt(3);
/** Halbe Breite der Fahrbahn, Zufahrten sind schmaler */
export const BREITE = .33, ZUFAHRT = .24;
/** Mitte eines Feldes */
export const mitte = (x, y) => [(x + (y & 1 ? .5 : 0)) * S3, y * 1.5];

const hin = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const mal = (a, b) => a[0] * b[0] + a[1] * b[1];

/**
 * Knoten "x,y" → { x, y, art, ort, nach, form }. art: 'strasse' oder 'zufahrt' (Gebäude- oder Zielfeld neben der Straße).
 * nach: Verbindungen als { zu: "x,y" } oder { rand: true }, je mit richtung [x, z].
 * form: 'einzeln', 'ende', 'gerade', 'kurve', 'abzweig' oder 'kreuzung'.
 */
export function strassenNetz({ breite: W, hoehe: H, gelaende, gebaeude = [], ziel = null }) {
  const K = new Map(), name = (x, y) => x + ',' + y, drin = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const neu = (x, y, art) => { const k = { x, y, art, ort: mitte(x, y), nach: [] }; K.set(name(x, y), k); return k; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (gelaende[y][x] === 'P') neu(x, y, 'strasse');
  if (!K.size) return K;
  const L = new Map([...K.keys()].map(n => [n, new Set()]));
  for (const [n, k] of K) for (const [a, b] of nachbarn(k.x, k.y)) if (K.has(name(a, b))) L.get(n).add(name(a, b));

  // Wo Straßenfelder dicht liegen, berühren sich alle. Kleine Ringe ohne Feld darin (bis fünf Kanten) sind keine Häuserblocks:
  // Dort fällt jeweils die Kante weg, die am wenigsten zu einem durchgehenden Zug gehört. Der Zusammenhang bleibt dabei erhalten.
  const weiter = (a, b) => { // Wie gut geht es von a kommend hinter b weiter?
    const A = K.get(a), B = K.get(b), r = hin(A.ort, B.ort); let g = 0;
    for (const c of L.get(b)) if (c !== a) { const C = K.get(c), m = mal(r, hin(B.ort, C.ort)); g = Math.max(g, m > .9 ? 2 : m > .4 && C.x === B.x && B.x === A.x ? 2 : m > .4 ? 1 : 0); }
    return g;
  };
  const guete = (a, b) => weiter(a, b) + weiter(b, a) + (K.get(a).x === K.get(b).x ? .5 : 0);
  const umweg = (a, b) => { // Gibt es ohne die Kante a–b einen Weg mit höchstens vier Kanten?
    let rand = [a]; const da = new Set(rand);
    for (let i = 0; i < 4; i++) { const n = []; for (const p of rand) for (const q of L.get(p)) { if (p === a && q === b) continue; if (q === b) return true; if (!da.has(q)) { da.add(q); n.push(q); } } rand = n; }
    return false;
  };
  for (;;) {
    let weg = null, wert = Infinity;
    for (const [a, s] of L) for (const b of s) if (a < b && umweg(a, b)) { const g = guete(a, b); if (g < wert) { wert = g; weg = [a, b]; } }
    if (!weg) break;
    L.get(weg[0]).delete(weg[1]); L.get(weg[1]).delete(weg[0]);
  }
  const verbinde = (a, b) => { const A = K.get(a), B = K.get(b); A.nach.push({ zu: b, richtung: hin(A.ort, B.ort) }); };
  for (const [a, s] of L) for (const b of s) verbinde(a, b);

  // Zufahrten: Gebäude und das Ziel neben der Straße. Bevorzugt wird ein loses Ende, dann die gerade Fortsetzung, dann die Seite zur Kamera.
  const orte = [...gebaeude]; if (ziel?.art === 'erreichen' && drin(ziel.x, ziel.y) && gelaende[ziel.y][ziel.x] === 'E') orte.push(ziel);
  for (const { x, y } of orte) {
    const n = name(x, y); if (K.has(n)) continue;
    const da = mitte(x, y), wahl = [];
    for (const [a, b] of nachbarn(x, y)) {
      const k = K.get(name(a, b)); if (k?.art !== 'strasse') continue;
      const r = hin(k.ort, da), offen = k.nach.length < 2, gerade = Math.max(0, ...k.nach.map(v => -mal(v.richtung, r)));
      wahl.push({ n: name(a, b), offen, wert: (offen ? 3 : 0) + gerade - r[1] * .4 });
    }
    if (!wahl.length) continue;
    wahl.sort((a, b) => b.wert - a.wert); neu(x, y, 'zufahrt'); const dran = [];
    for (const w of wahl) { // weitere Zufahrten nur für lose Enden, die nicht schon beieinander liegen
      const k = K.get(w.n); if (dran.length && (!w.offen || dran.some(q => nachbarn(k.x, k.y).some(([a, b]) => name(a, b) === q)))) continue;
      verbinde(n, w.n); verbinde(w.n, n); dran.push(w.n);
    }
  }
  // Wer am Kartenrand endet, läuft hinaus
  for (const k of K.values()) {
    if (k.art !== 'strasse' || k.nach.length !== 1) continue;
    const raus = [[k.x === 0, [-1, 0]], [k.x === W - 1, [1, 0]], [k.y === 0, [0, -1]], [k.y === H - 1, [0, 1]]].filter(q => q[0]).map(q => q[1]);
    const r = raus.sort((a, b) => mal(a, k.nach[0].richtung) - mal(b, k.nach[0].richtung))[0];
    if (r && mal(r, k.nach[0].richtung) < -.3) k.nach.push({ rand: true, richtung: r });
  }
  for (const k of K.values()) { const n = k.nach; k.form = !n.length ? 'einzeln' : n.length === 1 ? 'ende' : n.length === 2 ? (mal(n[0].richtung, n[1].richtung) < -.8 ? 'gerade' : 'kurve') : n.length === 3 ? 'abzweig' : 'kreuzung'; }
  return K;
}

/**
 * Durchgehende Züge als Linien: [{ punkte: [[x, z]…], felder: ["x,y"…], ring, breite }].
 * An Abzweigen und Kreuzungen läuft der geradeste Zug durch, die übrigen setzen an ihm an.
 */
export function strassenZuege(netz) {
  const paar = new Map(), id = (n, i) => n + '|' + i; // Verbindung → gegenüberliegende Verbindung im selben Knoten
  for (const [n, k] of netz) {
    const frei = new Set(k.nach.keys());
    while (frei.size > 1) {
      let best = null, wert = k.nach.length === 2 ? 2 : -.2;
      for (const a of frei) for (const b of frei) if (a < b) { const m = mal(k.nach[a].richtung, k.nach[b].richtung); if (m < wert - 1e-6) { wert = m; best = [a, b]; } }
      if (!best) break; paar.set(id(n, best[0]), best[1]); paar.set(id(n, best[1]), best[0]); best.forEach(q => frei.delete(q));
    }
  }
  const da = new Set(), Z = [];
  const laufe = (n, i) => { // vom Knoten n über seine Verbindung i bis zum Ende des Zuges
    const z = { felder: [n], raus: [null, null], ring: false };
    for (;;) {
      da.add(id(n, i)); const v = netz.get(n).nach[i]; if (v.rand) { z.raus[1] = v.richtung; break; }
      const j = netz.get(v.zu).nach.findIndex(q => q.zu === n); da.add(id(v.zu, j)); n = v.zu; i = paar.get(id(n, j));
      if (n === z.felder[0] && i !== undefined && da.has(id(n, i))) { z.ring = true; break; }
      z.felder.push(n); if (i === undefined) break;
    }
    return z;
  };
  for (const ringe of [false, true]) for (const [n, k] of netz) k.nach.forEach((v, i) => {
    if (da.has(id(n, i)) || v.rand) return; const p = paar.get(id(n, i));
    if (!ringe && p !== undefined && !k.nach[p].rand) return; // erst alles, was irgendwo anfängt
    const z = laufe(n, i); if (p !== undefined && k.nach[p].rand) { da.add(id(n, p)); z.raus[0] = k.nach[p].richtung; } Z.push(z);
  });
  for (const [n, k] of netz) if (!k.nach.length) Z.push({ felder: [n], raus: [null, null], ring: false });

  const kurve = z => {
    let p = z.felder.map(n => netz.get(n).ort); const N = p.length;
    if (N === 1 && !z.raus[0] && !z.raus[1]) return [[p[0][0] - .45, p[0][1]], [p[0][0] + .45, p[0][1]]];
    // Zickzack der Reihen dämpfen, damit senkrechte Straßen nur leicht schwingen
    const o = i => (z.ring ? p[(i + N) % N] : p[i]);
    p = p.map((q, i) => { const a = o(i - 1), b = o(i + 1); return a && b ? q.map((v, k) => v + ((a[k] + b[k]) / 2 - v) * .28) : q; });
    const kappe = (i, j) => { const n = netz.get(z.felder[i]); if (n.art === 'zufahrt') p[i] = p[i].map((v, k) => p[j][k] + (v - p[j][k]) * (p[j][1] < p[i][1] - .1 ? .66 : .86)); };
    if (!z.ring && N > 1) { if (!z.raus[0]) kappe(0, 1); if (!z.raus[1]) kappe(N - 1, N - 2); }
    if (z.start) p[0] = z.start; if (z.schluss) p[N - 1] = z.schluss;
    const fern = (q, r) => q.map((v, k) => v + r[k] * 3.4);
    if (z.raus[0]) p.unshift(fern(p[0], z.raus[0])); if (z.raus[1]) p.push(fern(p.at(-1), z.raus[1]));
    const P = [], n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!z.ring) P.push(p[0]);
    for (let i = z.ring ? 0 : 1; i < (z.ring ? n : n - 1); i++) {
      const c = p[i], a = m(p[(i + n - 1) % n], c), b = m(c, p[(i + 1) % n]);
      for (let t = 0; t <= 6; t++) { const u = t / 6, v = 1 - u; P.push([v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]]); }
    }
    P.push(z.ring ? P[0] : p[n - 1]);
    return P;
  };
  for (const z of Z) { z.breite = z.felder.length === 2 && z.felder.some(n => netz.get(n).art === 'zufahrt') ? ZUFAHRT : BREITE; z.punkte = kurve(z); }
  // Abzweige genau auf den durchgehenden Zug setzen, der sein Feld nicht immer in der Mitte kreuzt
  const durch = (q, n) => q.felder.includes(n) && (q.ring || ((q.felder[0] !== n || q.raus[0]) && (q.felder.at(-1) !== n || q.raus[1])));
  const an = (z, n) => { let r = null, w = 1; const [x, y] = netz.get(n).ort; for (const q of Z) if (q !== z && durch(q, n)) for (const p of q.punkte) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < w) { w = d; r = p; } } return r; };
  const treff = Z.map(z => (z.ring || z.felder.length < 2 ? [] : [z.raus[0] ? null : an(z, z.felder[0]), z.raus[1] ? null : an(z, z.felder.at(-1))]));
  Z.forEach((z, i) => { [z.start, z.schluss] = treff[i]; if (z.start || z.schluss) z.punkte = kurve(z); });
  return Z.map(({ punkte, felder, ring, breite }) => ({ punkte, felder, ring, breite }));
}

/**
 * Abstandsbild: je Bildpunkt der Abstand zur Straßenmitte (0 bis 1, Zufahrten um den Breitenunterschied weiter weg)
 * und die Stärke des Mittelstrichs (0 bis 1). x0, z0: Ecke in den Maßen oben; b, h: Größe in Punkten; dichte: Punkte je Einheit.
 */
export function abstandsBild(netz, zuege, { x0, z0, b, h, dichte }) {
  const abstand = new Float32Array(b * h).fill(1), strich = new Float32Array(b * h), nah = new Float32Array(b * h).fill(1), lack = new Float32Array(b * h), WEICH = .16;
  const knoten = [...netz.values()].filter(k => k.nach.length > 2 || k.art === 'zufahrt').map(k => k.ort);
  const wurf = (a, c) => { const s = Math.sin(a * 91.7 + c * 47.3) * 43758.5453; return s - Math.floor(s); };
  zuege.forEach((z, nr) => {
    const eigen = []; let weg = 0; // Bildpunkte dieses Zuges, ihr Abstand steht in nah, ihr Strich in lack
    for (let i = 0; i + 1 < z.punkte.length; i++) {
      const [ax, az] = z.punkte[i], [bx, bz] = z.punkte[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; if (l2 < 1e-9) continue; const l = Math.sqrt(l2);
      const von = (a, c, o) => Math.max(0, Math.floor((Math.min(a, c) - 1 - o) * dichte)), bis = (a, c, o, m) => Math.min(m - 1, Math.ceil((Math.max(a, c) + 1 - o) * dichte));
      for (let v = von(az, bz, z0); v <= bis(az, bz, z0, h); v++) for (let u = von(ax, bx, x0); u <= bis(ax, bx, x0, b); u++) {
        const x = x0 + (u + .5) / dichte, y = z0 + (v + .5) / dichte, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - az) * dz) / l2)), p = x - ax - dx * t, q = y - az - dz * t, k = v * b + u, d = Math.sqrt(p * p + q * q); if (d >= nah[k]) continue;
        if (nah[k] === 1) eigen.push(k); nah[k] = d; if (d >= .2) continue;
        const s = (weg + t * l) / .62, n = Math.floor(s), da = z.breite === BREITE && wurf(n, nr) < .55 && !knoten.some(q => Math.hypot(q[0] - x, q[1] - y) < .75);
        lack[k] = da ? Math.min(1, Math.max(0, (.27 - Math.abs(s - n - .5)) * 12)) : 0;
      }
      weg += l;
    }
    for (const k of eigen) { // weiche Vereinigung rundet die Ecken an Abzweigen aus
      const a = abstand[k], c = nah[k] + BREITE - z.breite, q = Math.max(0, WEICH - Math.abs(a - c)) / WEICH;
      if (c < a) strich[k] = lack[k];
      abstand[k] = Math.min(1, Math.min(a, c) - (a < 1 ? q * q * WEICH / 4 : 0)); nah[k] = 1; lack[k] = 0;
    }
  });
  return { abstand, strich };
}
