// Eigene einfache Formen für den Bewuchs, statt der Modelle.
import * as T from 'three';
import { HP, zufall } from './grund.js';

/** Sammelt Teile zu einer einzigen Form mit Eckenfarben; glatt: Normalen wie bei einer Kugel um die Mitte des Teils */
export const sammel = () => {
  const P = [], N = [], C = [], c = new T.Color();
  const dazu = (g, farbe, m = new T.Matrix4(), glatt = false) => {
    g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); g.computeVertexNormals(); c.set(farbe); const p = g.attributes.position, n = g.attributes.normal, mitte = new T.Vector3().setFromMatrixPosition(m), v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); P.push(v.x, v.y, v.z); if (glatt) v.sub(mitte).normalize(); else v.fromBufferAttribute(n, i); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); }
  };
  return { dazu, fertig: () => { const g = new T.BufferGeometry(); for (const [k, L] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new T.Float32BufferAttribute(L, 3)); return g; } };
};
export const O = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));

/**
 * Bäume, Büsche, Felsen und so weiter in den Massen der Modelle. F: Farben je Teil. laub, laub2, busch, tanne, tanne2: Listen der Kugeln
 * [x, y, z, Radius, Streckung, Farbe] und der Kegel [y, Radius, Höhe]. Liefert je Modellname eine Funktion, die die Form baut.
 */
export function macheBewuchs({ F, seiten = 6, glatt = true, kugelstufe = 1, felsstufe = 0, kegelseiten = 8, laub, laub2, busch = [[0, .5, 0, .85], [.8, .4, .2, .6], [-.75, .42, .15, .65]], tanne = [[.9, 1.45, 2.1], [2.1, 1.15, 1.9], [3.3, .8, 1.9]], tanne2 = [[.8, 1.3, 2.3], [2.2, .95, 2.2]], tupfen = true, hutstufe = [10, 5] }) {
  const kugel = () => new T.IcosahedronGeometry(1, kugelstufe), rohr = (a, b, h) => new T.CylinderGeometry(a, b, h, seiten, 1).translate(0, h / 2, 0), kegel = (r, h) => new T.ConeGeometry(r, h, kegelseiten).translate(0, h / 2, 0);
  const krone = (L, f, stamm) => () => { const s = sammel(); if (stamm) s.dazu(rohr(.17, .3, stamm), F.holz); for (const [x, y, z, r, q = .92, g = f] of L) s.dazu(kugel(), g, O(x, y, z, r, r * q, r, 0, x * 2 + y), glatt); return s.fertig(); };
  const nadel = (L, f) => () => { const s = sammel(); s.dazu(rohr(.15, .24, 1.3), F.holz); for (const [y, r, h] of L) s.dazu(kegel(r, h), f, O(0, y, 0, 1, 1, 1, .03, y, .02)); return s.fertig(); };
  const brocken = L => () => { const s = sammel(), rn = zufall(L.length * 31 + 7); for (const [x, y, z, a, b, c] of L) { const g = new T.IcosahedronGeometry(1, felsstufe), p = g.attributes.position, merk = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!merk.has(k)) merk.set(k, .78 + rn() * .36); p.setXYZ(i, p.getX(i) * merk.get(k), p.getY(i) * merk.get(k), p.getZ(i) * merk.get(k)); } s.dazu(g, F.fels, O(x, y, z, a, b, c, 0, x * 3, .1)); } return s.fertig(); };
  const ast = (s, x, y, z, h, rx, rz, d = .1) => s.dazu(rohr(d * .4, d, h), F.tot, O(x, y, z, 1, 1, 1, rx, 0, rz));
  return {
    laubbaum: krone(laub, F.laub, 1.9), laubbaum2: krone(laub2, F.laub2, 2.2), kiefer: nadel(tanne, F.nadel), kiefer2: nadel(tanne2, F.nadel2),
    busch: krone(busch, F.busch), trockenbusch: () => { const s = sammel(); for (let i = 0; i < 7; i++) s.dazu(new T.ConeGeometry(.2, 1.5, 4).translate(0, .75, 0), F.duerr, O(0, 0, 0, 1, .8 + (i % 3) * .25, 1, Math.sin(i * 2.4) * .8 * (i ? 1 : 0), 0, Math.cos(i * 2.4) * .8 * (i ? 1 : 0))); return s.fertig(); },
    fels: brocken([[0, .5, 0, 1.6, 1.4, 1.5], [1.3, .1, .8, .7, .6, .7]]), felsnadel: brocken([[0, 1.1, 0, 1, 2.6, 1], [1, .5, .5, .7, 1.4, .7], [-.8, .3, .6, .7, .9, .7]]), felsplatte: brocken([[0, .1, 0, 1.9, .5, 1.6], [.2, .5, -.1, 1.3, .4, 1.1]]),
    stamm: () => { const s = sammel(); s.dazu(new T.CylinderGeometry(.42, .5, 4.4, seiten), F.holz, O(0, .45, 0, 1, 1, 1, 0, 0, HP)); for (const x of [-2.21, 2.21]) s.dazu(new T.CylinderGeometry(.38, .38, .03, seiten), F.stiel, O(x, .45, 0, 1, 1, 1, 0, 0, HP)); return s.fertig(); },
    totbaum: () => { const s = sammel(); s.dazu(rohr(.1, .3, 3.6), F.tot); ast(s, 0, 1.7, 0, 1.7, 0, -.9, .14); ast(s, 0, 2.2, 0, 1.4, .3, .9, .13); ast(s, 0, 2.7, 0, 1.2, -.8, .2); return s.fertig(); },
    pilze: () => { const s = sammel(); for (const [x, z, h, r] of [[0, 0, 1.4, .85], [.9, .4, .8, .55], [-.75, .5, 1, .6]]) { s.dazu(rohr(.14, .2, h), F.stiel, O(x, 0, z)); s.dazu(new T.SphereGeometry(1, ...hutstufe, 0, 6.3, 0, 1.6), F.hut, O(x, h - .05, z, r, r * .75, r)); if (tupfen) for (const [a, b] of [[0, .55], [2.1, .6], [4.2, .55]]) s.dazu(new T.SphereGeometry(.2, 6, 4), F.stiel, O(x + Math.cos(a) * r * b, h + r * .56, z + Math.sin(a) * r * b, r, r * .6, r)); } return s.fertig(); },
  };
}
