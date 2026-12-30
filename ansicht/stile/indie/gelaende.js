// Gelände des Dioramas: grob gerastert, jede Facette in einem eigenen Pastellton, die Kanten halb rund.
import * as T from 'three';
import { ARTEN, zufall } from '../gemeinsam/grund.js';

/** Bodenfarben je Geländeart. gruen: Karte mit Wiesen statt Steppe */
export const bodenfarben = gruen => ({ E: gruen ? '#cfe3a4' : '#f7e2b6', W: gruen ? '#aed6a2' : '#d8daa2', G: '#d6cbd6', S: '#fdeccb', V: '#cbaade', '~': '#f7e6c0', H: '#f0cda8', R: '#e8ddd6', P: '#b9b7c9', T: '#dcc8b7' });

/** Haken dichte, ruettle, merke, hoehe und facetten. Jede Ecke trägt im Attribut feld die Mitte ihres Feldes und die Nummer seiner Art, gleich für die ganze Facette */
export function gelaende({ W, H, S3, zelle, gruen }) {
  const feldAn = (x, z) => { let best = ['E', x, z], d = 1e9; const r0 = Math.round(z / 1.5 + (H - 1) / 2); for (let r = r0 - 1; r <= r0 + 1; r++) { const o = Math.abs(r) % 2 * .5, c0 = Math.round(x / S3 + (W - .5) / 2 - o); for (let c = c0 - 1; c <= c0 + 1; c++) { const mx = (c + o - (W - .5) / 2) * S3, mz = (r - (H - 1) / 2) * 1.5, e = (x - mx) ** 2 + (z - mz) ** 2; if (e < d) { d = e; best = [zelle(c, r), mx, mz]; } } } return best; };
  let netz = null;
  return {
    dichte: 2.5,
    ruettle(G) { const p = G.attributes.position, nx = G.parameters.widthSegments + 1, nz = G.parameters.heightSegments + 1, rn = zufall(97), s = .24; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; p.setX(k, p.getX(k) + (rn() - .5) * s); p.setZ(k, p.getZ(k) + (rn() - .5) * s); } },
    merke(G) { const { width: b, height: h, widthSegments: n, heightSegments: m } = G.parameters; netz = { p: G.attributes.position, ix: G.index, n, m, b, h }; },
    hoehe(x, z) {
      if (!netz) return undefined; const { p, ix, n, m, b, h } = netz, I = Math.floor((x / b + .5) * n), J = Math.floor((z / h + .5) * m);
      for (const [a, c] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const i = I + a, j = J + c; if (i < 0 || j < 0 || i >= n || j >= m) continue; for (let d = 0; d < 2; d++) { const o = (j * n + i) * 6 + d * 3, [q, r, s] = [ix.getX(o), ix.getX(o + 1), ix.getX(o + 2)], x1 = p.getX(q), z1 = p.getZ(q), x2 = p.getX(r) - x1, z2 = p.getZ(r) - z1, x3 = p.getX(s) - x1, z3 = p.getZ(s) - z1, D = x2 * z3 - x3 * z2, u = ((x - x1) * z3 - x3 * (z - z1)) / D, v = (x2 * (z - z1) - (x - x1) * z2) / D; if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0002) return p.getY(q) * (1 - u - v) + p.getY(r) * u + p.getY(s) * v; } }
      return undefined;
    },
    facetten(G) {
      const g = new T.BufferGeometry(), rund = G.clone(); rund.computeVertexNormals(); const q = rund.toNonIndexed(), p = q.attributes.position, N = q.attributes.normal, C = new Float32Array(p.count * 3), M = new Float32Array(p.count * 3), rn = zufall(31), c = new T.Color(), F = Object.fromEntries(Object.entries(bodenfarben(gruen)).map(([k, v]) => [k, new T.Color(v)])), fels = new T.Color('#c2b6c8'), nass = new T.Color('#ecd2ac'), schnee = new T.Color('#fff8f2');
      const a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), e = new T.Vector3();
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2); const x = (a.x + b.x + d.x) / 3, y = (a.y + b.y + d.y) / 3, z = (a.z + b.z + d.z) / 3, n = b.sub(a).cross(d.sub(a)).normalize(), [t, mx, mz] = feldAn(x, z);
        c.copy(y < .3 ? F['~'] : F[t] ?? F.E); if (y < .16) c.lerp(nass, Math.min(1, (.16 - y) * 4)); if (t !== 'G' && y > .42 && n.y < .72) c.lerp(fels, .45); if (t === 'G' && y > 1.25) c.lerp(schnee, .8); c.multiplyScalar(.95 + rn() * .09);
        for (let k = i; k < i + 3; k++) { c.toArray(C, k * 3); M.set([mx, mz, y < .3 ? 5 : ARTEN.indexOf(t)], k * 3); e.fromBufferAttribute(N, k).lerp(n, .55).normalize(); N.setXYZ(k, e.x, e.y, e.z); }
      }
      g.setAttribute('position', p); g.setAttribute('normal', N); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('feld', new T.BufferAttribute(M, 3)); rund.dispose(); return g;
    },
  };
}
