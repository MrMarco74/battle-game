// Baukasten für Spielzeugmodelle: Körper aus wenigen Flächen, deren Kanten weich gerundet wirken. Jede Fläche wird ein Stück nach innen
// gerückt, dazwischen liegt eine schmale Fase, auf der die Normalen ineinander übergehen. Masse wie bei den Modelldateien: vorn +x, oben +y.
import * as T from 'three';
import { HP, zufall } from '../gemeinsam/grund.js';

/** Farbe der Seite, k: 1 wie sie ist, darunter dunkler, bis 2 heller. Steht als negativer Rotwert in den Eckfarben */
export const S = (k = 1) => [-k, 0, 0];
const farbwert = f => { if (Array.isArray(f)) return f; const c = new T.Color(f); return [c.r, c.g, c.b]; }, V3 = p => new T.Vector3(...p);

export function spielzeug() {
  const teile = new Map(); let teil = null, M = new T.Matrix4();
  /** Dreiecke aus Ecken mit eigenen Normalen: L = [[Ort, Normale], …], alle in einer Farbe, gegen den Uhrzeigersinn von aussen */
  const setze = (L, f) => {
    const N3 = new T.Matrix3().setFromMatrix4(M), um = M.determinant() < 0, c = farbwert(f), Q = L.map(([p, n]) => [p.clone().applyMatrix4(M), n.clone().applyMatrix3(N3).normalize()]);
    for (let i = 0; i < Q.length; i += 3) for (const k of um ? [0, 2, 1] : [0, 1, 2]) { const [p, n] = Q[i + k]; teil.p.push(p.x - teil.mitte[0], p.y - teil.mitte[1], p.z - teil.mitte[2]); teil.n.push(n.x, n.y, n.z); teil.c.push(...c); }
  };
  const facher = (E, f) => { const L = []; for (let i = 1; i < E.length - 1; i++) L.push(E[0], E[i], E[i + 1]); setze(L, f); };
  const w = {
    /** Neues bewegliches Teil. mitte: Drehpunkt */
    teil(name, mitte = [0, 0, 0]) { teil = { mitte, p: [], n: [], c: [] }; teile.set(name, teil); return w; },
    /** Alles in f verschoben und gedreht bauen */
    mit(x, y, z, ry, f, k = 1, rz = 0, rx = 0) { const alt = M; M = alt.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(k, k, k))); f(); M = alt; return w; },
    /** f zweimal: einmal so, einmal an der Längsachse gespiegelt */
    beide(f) { f(1); const alt = M; M = alt.clone().multiply(new T.Matrix4().makeScale(1, 1, -1)); f(-1); M = alt; return w; },
    /** Geschlossener Körper. E: Ecken, F: Flächen [Eckennummern gegen den Uhrzeigersinn, Farbe, Dreiecke für eingebuchtete], r: Breite der Fase */
    koerper(E, F, r = .08) {
      const P = E.map(V3), kante = new Map(), innen = F.map(([I], f) => {
        const n = new T.Vector3(), m = I.length; I.forEach((i, k) => { const a = P[i], b = P[I[(k + 1) % m]]; kante.set(i + ',' + I[(k + 1) % m], f); n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }); n.normalize();
        return { n, m: new Map(I.map((i, k) => { const p = P[i], a = p.clone().sub(P[I[(k + m - 1) % m]]), b = P[I[(k + 1) % m]].clone().sub(p), l = Math.min(a.length(), b.length()); a.normalize(); b.normalize(); const s = a.clone().cross(b).dot(n), o = Math.abs(s) < .06 ? n.clone().cross(b).multiplyScalar(r) : b.sub(a).multiplyScalar(r / s); return [i, [o.clampLength(0, l * .42).add(p), n]]; })) };
      });
      F.forEach(([I, farbe, netz], f) => {
        const q = I.map(i => innen[f].m.get(i)); if (netz) setze(netz.flat().map(k => q[k]), farbe); else facher(q, farbe);
        I.forEach((a, k) => { const b = I[(k + 1) % I.length], g = kante.get(b + ',' + a); if (g > f) facher([innen[g].m.get(a), innen[g].m.get(b), innen[f].m.get(b), innen[f].m.get(a)], farbe); });
      });
      P.forEach((_, v) => { const s = F.findIndex(([I]) => I.includes(v)), R = []; let f = s; do { R.push(innen[f].m.get(v)); const I = F[f][0]; f = kante.get(I[(I.indexOf(v) + 1) % I.length] + ',' + v); } while (f !== s && f !== undefined && R.length < 9); if (R.length > 2) facher(R.reverse(), F[s][1]); });
      return w;
    },
    /** Kiste, die sich nach oben verjüngt. u und o: [x0, x1, z0, z1] unten und oben */
    kiste([a, b, c, d], y, [e, f, g, h], Y, farbe, deckel = farbe, r) { return w.koerper([[a, y, d], [b, y, d], [b, y, c], [a, y, c], [e, Y, h], [f, Y, h], [f, Y, g], [e, Y, g]], [[[4, 5, 6, 7], deckel], [[0, 1, 5, 4], farbe], [[1, 2, 6, 5], farbe], [[2, 3, 7, 6], farbe], [[3, 0, 4, 7], farbe], [[3, 2, 1, 0], farbe]], r); },
    box: (x0, x1, y0, y1, z0, z1, farbe, deckel, r) => w.kiste([x0, x1, z0, z1], y0, [x0, x1, z0, z1], y1, farbe, deckel, r),
    /** Umriss von der Seite, quer dazu gezogen. seite: Farbe der beiden Wangen, eng: so viel schmaler ist das obere Ende (ab Höhe eng[0] um eng[1]) */
    prisma(P, z0, z1, farbe, seite = farbe, { r, eng = null } = {}) {
      const R = P.map(p => new T.Vector2(...p)); if (T.ShapeUtils.area(R) < 0) { R.reverse(); P = [...P].reverse(); } const netz = T.ShapeUtils.triangulateShape(R, []), n = P.length, z = (y, s) => (eng && y > eng[0] ? eng[1] * s : 0);
      return w.koerper([...P.map(([x, y]) => [x, y, z1 - z(y, 1)]), ...P.map(([x, y]) => [x, y, z0 + z(y, 1)])], [[P.map((_, i) => i), seite, netz], [P.map((_, i) => n * 2 - 1 - i), seite, netz.map(D => [...D].reverse().map(i => n - 1 - i))], ...P.map((_, i) => { const j = (i + 1) % n; return [[i, i + n, j + n, j], farbe]; })], r);
    },
    /** Umriss von oben, nach oben gezogen */
    platte(P, y0, y1, farbe, deckel = farbe, r) { const alt = M; M = alt.clone().multiply(new T.Matrix4().makeRotationX(-HP)); w.prisma(P.map(([x, z]) => [x, -z]), y0, y1, farbe, deckel, { r }); M = alt; return w; },
    /** Drehkörper von a nach b mit n Seiten und gerundeten Enden. rb 0: stumpfe Spitze. fase: Anteil des Halbmessers */
    rohr(a, b, ra, rb, n, farbe, { deckel = farbe, dreh = .5, fase = .3 } = {}) {
      const p = V3(a), q = V3(b), z = q.clone().sub(p), l = z.length(); z.normalize(); const x = (Math.abs(z.y) > .9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).cross(z).normalize(), y = z.clone().cross(x), spitz = rb < .001, R = spitz ? ra * .2 : rb, neig = (ra - R) / l;
      const kranz = (t, r, quer) => Array.from({ length: n }, (_, i) => { const v = (i + dreh) / n * Math.PI * 2, d = x.clone().multiplyScalar(Math.cos(v)).addScaledVector(y, Math.sin(v)); return [p.clone().addScaledVector(z, t).addScaledVector(d, r), quer ? z.clone().multiplyScalar(quer) : d.addScaledVector(z, neig).normalize()]; });
      const fa = Math.min(ra * fase, l * .3), fb = Math.min(R * (spitz ? 1 : fase), l * .3), K = [kranz(0, ra - fa, -1), kranz(fa, ra), kranz(l - fb, R + neig * fb), kranz(l, R - fb * (spitz ? .55 : 1), 1)];
      for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; facher([K[k][i], K[k][j], K[k + 1][j], K[k + 1][i]], farbe); }
      facher(K[3], deckel); facher([...K[0]].reverse(), deckel); return w;
    },
    rad: (x, y, z0, z1, r, n, farbe, deckel) => w.rohr([x, y, z0], [x, y, z1], r, r, n, farbe, { deckel, fase: .22 }),
    /** Weiches Blatt: ein dünnes Kissen über dem Umriss, von beiden Seiten zu sehen */
    blatt(P, farbe, rueck = farbe, dick = .08) {
      const L = P.map(V3), m = L.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(L.length), n = new T.Vector3(); L.forEach((a, i) => { const b = L[(i + 1) % L.length]; n.add(a.clone().sub(m).cross(b.clone().sub(m))); }); n.normalize();
      for (const s of [1, -1]) { const E = L.map(p => [p, p.clone().sub(m).normalize().multiplyScalar(.45).addScaledVector(n, s)]), o = [m.clone().addScaledVector(n, s * dick), n.clone().multiplyScalar(s)]; L.forEach((_, i) => { const j = (i + 1) % L.length; facher(s > 0 ? [E[i], E[j], o] : [E[j], E[i], o], s > 0 ? farbe : rueck); }); } return w;
    },
    /** Kugel aus Facetten. wild: Unregelmässigkeit, glatt: 0 harte Facetten bis 1 ganz rund */
    kugel(x, y, z, rx, ry, rz, farbe, { saat = 5, wild = 0, stufe = 1, glatt = .8 } = {}) {
      const g = new T.IcosahedronGeometry(1, stufe).attributes.position, rn = zufall(saat), merk = new Map(), v = i => { const k = [g.getX(i), g.getY(i), g.getZ(i)], s = k.map(q => q.toFixed(2)).join(); if (!merk.has(s)) merk.set(s, 1 - wild / 2 + rn() * wild); const m = merk.get(s); return new T.Vector3(k[0] * m * rx, k[1] * m * ry, k[2] * m * rz); }, m = new T.Vector3(x, y, z);
      for (let i = 0; i < g.count; i += 3) { const D = [v(i), v(i + 1), v(i + 2)], n = D[1].clone().sub(D[0]).cross(D[2].clone().sub(D[0])).normalize(); setze(D.map(p => [p.clone().add(m), new T.Vector3(p.x / rx / rx, p.y / ry / ry, p.z / rz / rz).normalize().multiplyScalar(glatt).addScaledVector(n, 1 - glatt)]), farbe); } return w;
    },
    /** Netze als Gruppe; stoff(name) liefert das Material */
    fertig(stoff) { const g = new T.Group(); for (const [name, t] of teile) { if (!t.p.length) continue; const m = new T.Mesh(w.netz(t), stoff(name)); m.name = name; m.position.set(...t.mitte); g.add(m); } return g; },
    netz(t = teil) { const g = new T.BufferGeometry(); for (const [k, L] of [['position', t.p], ['normal', t.n], ['color', t.c]]) g.setAttribute(k, new T.Float32BufferAttribute(L, 3)); return g; },
  };
  return w;
}
