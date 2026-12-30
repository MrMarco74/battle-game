// Große Ruinen aus Würfeln: rastert die Bauteile aus ruinen.js auf das Gitter der Karte. Haken ruine, siehe doku/grafikstile.md.
import * as T from 'three';
import { mitte } from '../../strassen.js';
import { stoffArt } from '../../stadtbau.js';
import { wuerfel, wurf } from './wuerfel.js';

const ZIEGEL = ['#bf5538', '#c95f40', '#a94a31'], PUTZ = ['#7f8594', '#a7a9ae', '#cfc8b8', '#e6dbc4'], FEST = [null, null, '#a4552f', '#2c2f3c', '#f2b632', '#75818f'];

/** Würfel stehen nur gerade gut da: Langes dreht auf das nächste Vielfache von 90 Grad, zwischen drei Feldern in die Kerbe, die von vorn nach hinten läuft */
export function ausrichten(p) {
  if (p.platz < 3) return { ...p, richtung: p.platz === 1 ? 0 : Math.round(p.richtung / (Math.PI / 2)) * Math.PI / 2 };
  const allein = p.felder.find(f => p.felder.filter(q => q[1] === f[1]).length === 1); return { ...p, richtung: p.z > mitte(...allein)[1] ? Math.PI / 2 : -Math.PI / 2 };
}

/** Baut die Netze aller Häuser zu einem zusammen. v: Kante eines Würfels. Die Merkmale haus und fuss braucht das Ausblenden */
export function ruinenNetz(haeuser, v) {
  const pos = [], nor = [], col = [], ecke = [], haus = [], fuss = [], ix = [], M = new T.Matrix4(), q = new T.Vector3(), dran = new T.Quaternion(), dreh = new T.Euler(0, 0, 0, 'YXZ'), eins = new T.Vector3(1, 1, 1);
  haeuser.forEach((h, nr) => {
    const w = wuerfel(v), y0 = Math.round(h.y0 / v) * v; w.teil('haus');
    // Dunkles Inneres zuerst, damit Wände und Decken es überschreiben
    for (const t of [...h.teile].sort((a, b) => (stoffArt(b.farbe) === 3) - (stoffArt(a.farbe) === 3))) {
      const art = stoffArt(t.farbe), l = t.farbe[2], putz = PUTZ[l < .31 ? 0 : l < .37 ? 1 : l < .44 ? 2 : 3], f = FEST[art] ?? (art ? (i, j, k) => ZIEGEL[wurf(j, nr) * 3 | 0] : putz);
      const b = Math.max(t.b, v * 1.02) / 2, d = Math.max(t.t, v * 1.02) / 2, ho = Math.max(t.h, v * 1.02), y = t.y - y0; // nichts ist dünner als ein Würfel
      M.compose(q.set(t.x, y, t.z), dran.setFromEuler(dreh.set(t.kipp[0], t.dreh, t.kipp[1])), eins); const vor = M.elements, hin = [0, 1, 2].map(a => { const mitteA = [t.x, y, t.z][a] + vor[4 + a] * ho / 2, r = Math.abs(vor[a]) * b + Math.abs(vor[4 + a]) * ho / 2 + Math.abs(vor[8 + a]) * d; return [Math.floor((mitteA - r) / v), Math.ceil((mitteA + r) / v)]; });
      const Z = M.clone().invert();
      for (let i = hin[0][0]; i < hin[0][1]; i++) for (let j = Math.max(0, hin[1][0]); j < hin[1][1]; j++) for (let k = hin[2][0]; k < hin[2][1]; k++) {
        q.set((i + .5) * v, (j + .5) * v, (k + .5) * v).applyMatrix4(Z); const X = q.x / b, s = q.z / d, o = q.y / ho; if (o < 0 || o >= 1) continue;
        if (t.form === 'rohr' ? X * X + s * s > 1 : t.form === 'spitze' ? Math.max(Math.abs(X), Math.abs(s)) > Math.max(1 - o, v / 2 / b) : X < -1 || X >= 1 || s < -1 || s >= 1 || t.form === 'pult' && o > (1 - X) / 2) continue;
        w.setze(i, j, k, f);
      }
    }
    const g = w.netz(), P = g.attributes.position, ab = pos.length / 3;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i) + y0, P.getZ(i)); haus.push(nr); fuss.push(y0); }
    for (const [n, z] of [['normal', nor], ['color', col], ['ecke', ecke]]) for (const x of g.attributes[n].array) z.push(x); for (const i of g.index.array) ix.push(i + ab); g.dispose();
  });
  const g = new T.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['ecke', ecke, 1], ['haus', haus, 1], ['fuss', fuss, 1]]) g.setAttribute(n, new T.Float32BufferAttribute(a, k)); g.setIndex(ix); return g;
}
