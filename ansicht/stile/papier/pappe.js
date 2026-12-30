// Baukasten für Pappmodelle: gefaltete Flächen mit harten Kanten. Jede Ecke kennt ihren Abstand zu den echten Kanten der Fläche
// (Merkmal ecke), daraus zeichnet der Stoff die helle Schnittkante. Masse wie bei den Modelldateien: vorn ist +x, oben +y.
import * as T from 'three';
import { HP, zufall } from '../gemeinsam/grund.js';

/** Farbe der Seite, k: 1 wie sie ist, darunter dunkler, bis 2 heller. Steht als negativer Rotwert in den Eckfarben */
export const S = (k = 1) => [-k, 0, 0];
const farbwert = f => { if (Array.isArray(f)) return f; const c = new T.Color(f); return [c.r, c.g, c.b]; };
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), N = new T.Vector3(), Q = new T.Vector3();

export function pappe() {
  const teile = new Map(); let teil = null, M = new T.Matrix4();
  const w = {
    /** Neues bewegliches Teil. mitte: Drehpunkt */
    teil(name, mitte = [0, 0, 0]) { teil = { mitte, p: [], n: [], c: [], e: [] }; teile.set(name, teil); return w; },
    /** Alles in f verschoben und gedreht bauen */
    mit(x, y, z, ry, f, k = 1, rz = 0, rx = 0) { const alt = M; M = alt.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(k, k, k))); f(); M = alt; return w; },
    /** f zweimal: einmal so, einmal an der Längsachse gespiegelt */
    beide(f) { f(1); const alt = M; M = alt.clone().multiply(new T.Matrix4().makeScale(1, 1, -1)); f(-1); M = alt; return w; },
    /** Ebene Fläche, Ecken gegen den Uhrzeigersinn. netz: Dreiecke für eingebuchtete Umrisse */
    flaeche(P, f, netz = null) {
      const V = P.map(p => new T.Vector3(...p).applyMatrix4(M).sub(Q.set(...teil.mitte))), n = V.length, c = farbwert(f), echt = (a, b) => Math.abs(a - b) === 1 || Math.abs(a - b) === n - 1, um = M.determinant() < 0;
      for (let [i, j, k] of netz ?? Array.from({ length: n - 2 }, (_, q) => [0, q + 1, q + 2])) {
        if (um) [j, k] = [k, j]; A.copy(V[i]); B.copy(V[j]); C.copy(V[k]); N.copy(B).sub(A).cross(Q.copy(C).sub(A)); const fl = N.length(); if (fl < 1e-7) continue; N.divideScalar(fl);
        const h = [[j, k, fl / B.distanceTo(C)], [k, i, fl / C.distanceTo(A)], [i, j, fl / A.distanceTo(B)]].map(([a, b, l]) => (echt(a, b) ? l : null));
        [A, B, C].forEach((v, q) => { teil.p.push(v.x, v.y, v.z); teil.n.push(N.x, N.y, N.z); teil.c.push(...c); teil.e.push(...h.map((l, r) => (l === null ? 9 : r === q ? l : 0))); });
      }
      return w;
    },
    /** Kiste, die sich nach oben verjüngt. u und o: [x0, x1, z0, z1] unten und oben */
    kiste([a, b, c, d], y, [e, f, g, h], Y, farbe, deckel = farbe) {
      const U = [[a, y, d], [b, y, d], [b, y, c], [a, y, c]], O = [[e, Y, h], [f, Y, h], [f, Y, g], [e, Y, g]];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; w.flaeche([U[i], U[j], O[j], O[i]], farbe); } w.flaeche(O, deckel); return w.flaeche([...U].reverse(), farbe);
    },
    box: (x0, x1, y0, y1, z0, z1, farbe, deckel) => w.kiste([x0, x1, z0, z1], y0, [x0, x1, z0, z1], y1, farbe, deckel),
    /** Umriss von der Seite, quer dazu gezogen: Wannen, Ketten, Platten. seite: Farbe der beiden Wangen */
    prisma(P, z0, z1, farbe, seite = farbe) {
      const R = P.map(p => new T.Vector2(...p)); if (T.ShapeUtils.area(R) < 0) { R.reverse(); P = [...P].reverse(); } const netz = T.ShapeUtils.triangulateShape(R, []), n = P.length;
      for (let i = 0; i < n; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % n]; w.flaeche([[a, b, z1], [a, b, z0], [c, d, z0], [c, d, z1]], farbe); }
      w.flaeche(P.map(([x, y]) => [x, y, z1]), seite, netz); return w.flaeche(P.map(([x, y]) => [x, y, z0]), seite, netz.map(([a, b, c]) => [a, c, b]));
    },
    /** Umriss von oben, nach oben gezogen */
    platte(P, y0, y1, farbe, deckel = farbe) { const alt = M; M = alt.clone().multiply(new T.Matrix4().makeRotationX(-HP)); w.prisma(P.map(([x, z]) => [x, -z]), y0, y1, farbe, deckel); M = alt; return w; },
    /** Kantiges Rohr von a nach b mit n Seiten. rb 0: Spitze */
    rohr(a, b, ra, rb, n, farbe, { deckel = farbe, dreh = .5 } = {}) {
      const p = new T.Vector3(...a), q = new T.Vector3(...b), z = q.clone().sub(p).normalize(), x = (Math.abs(z.y) > .9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).cross(z).normalize(), y = z.clone().cross(x);
      const kranz = (m, r) => Array.from({ length: n }, (_, i) => { const v = (i + dreh) / n * Math.PI * 2; return m.clone().addScaledVector(x, Math.cos(v) * r).addScaledVector(y, Math.sin(v) * r).toArray(); }), U = kranz(p, ra), O = rb > 0 ? kranz(q, rb) : null;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; w.flaeche(O ? [U[i], U[j], O[j], O[i]] : [U[i], U[j], b], farbe); } if (O) w.flaeche(O, deckel); return w.flaeche([...U].reverse(), deckel);
    },
    rad: (x, y, z0, z1, r, n, farbe, deckel) => w.rohr([x, y, z0], [x, y, z1], r, r, n, farbe, { deckel }),
    /** Dünnes Blatt, von beiden Seiten zu sehen */
    blatt(P, farbe, rueck = farbe) { w.flaeche(P, farbe); return w.flaeche([...P].reverse(), rueck); },
    /** Geknülltes Papier: grobe Kugel mit verschobenen Ecken */
    knolle(x, y, z, rx, ry, rz, farbe, { saat = 5, wild = .2, stufe = 0 } = {}) {
      const g = new T.IcosahedronGeometry(1, stufe).attributes.position, rn = zufall(saat), merk = new Map(), v = i => { const k = [g.getX(i), g.getY(i), g.getZ(i)], s = k.map(q => q.toFixed(2)).join(); if (!merk.has(s)) merk.set(s, 1 - wild / 2 + rn() * wild); const m = merk.get(s); return [x + k[0] * m * rx, y + k[1] * m * ry, z + k[2] * m * rz]; };
      for (let i = 0; i < g.count; i += 3) w.flaeche([v(i), v(i + 1), v(i + 2)], farbe); return w;
    },
    /** Gefalteter Fächerkegel: Zacken wechseln zwischen aussen und innen */
    faecher(x, y, z, r, h, n, farbe, { tief = .72, dreh = 0, spitz = [0, 0] } = {}) {
      const K = Array.from({ length: n * 2 }, (_, i) => { const v = (i / 2 + dreh) / n * Math.PI * 2, q = i % 2 ? r * tief : r; return [x + Math.cos(v) * q, y + (i % 2 ? h * .1 : 0), z + Math.sin(v) * q]; }), o = [x + spitz[0], y + h, z + spitz[1]];
      for (let i = 0; i < n * 2; i++) { const a = K[i], b = K[(i + 1) % (n * 2)]; w.flaeche([b, a, o], farbe); w.flaeche([a, b, [x, y + h * .22, z]], farbe); } return w;
    },
    /** Netze als Gruppe; stoff(name) liefert das Material */
    fertig(stoff) {
      const g = new T.Group();
      for (const [name, t] of teile) { if (!t.p.length) continue; const m = new T.Mesh(w.netz(t), stoff(name)); m.name = name; m.position.set(...t.mitte); g.add(m); } return g;
    },
    netz(t = teil) { const g = new T.BufferGeometry(); for (const [k, L] of [['position', t.p], ['normal', t.n], ['color', t.c], ['ecke', t.e]]) g.setAttribute(k, new T.Float32BufferAttribute(L, 3)); return g; },
  };
  return w;
}
