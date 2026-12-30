// Baukasten aus Würfeln. wuerfel() baut Modelle in einem Gitter, saeulen() Böden aus Würfelsäulen. Beide lassen verdeckte Flächen weg und
// fassen gleiche Nachbarflächen zu grossen Rechtecken zusammen. Die Fugen zwischen den Würfeln zeichnet danach der Stoff (FUGEN).
import * as T from 'three';

/** Farbe der Seite, k: 1 wie sie ist, darunter dunkler, bis 2 heller. Steht als negativer Rotwert in den Eckfarben */
export const S = (k = 1) => [-k, 0, 0];
const merk = new Map(), farbwert = f => { if (Array.isArray(f)) return f; if (!merk.has(f)) { const c = new T.Color(f); merk.set(f, [c.r, c.g, c.b]); } return merk.get(f); };
/** Zufall je Zelle, 0 bis 1 */
export const wurf = (a, b, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

/**
 * Shaderteil: fuge(q,n) dunkelt die Kanten der Würfel ab und tönt jeden Würfel etwas anders. q: Ort in Würfeln, n: Richtung der Fläche.
 * Werden die Würfel kleiner als ein paar Bildpunkte, geht das Muster in seinen Mittelwert über. Deshalb flimmert nichts.
 */
export const FUGEN = `float fuge(vec3 q,vec3 n,float stark,float bunt){vec3 g=max(fwidth(q),vec3(1e-4)),a=abs(fract(q)-.5),l=clamp((a-.45)/g+.5,0.,1.)*min(vec3(1.),.1/g+.35);
  l=mix(l,vec3(.1),smoothstep(vec3(.3),vec3(.6),g))*(1.-step(.5,abs(n)));float gm=max(g.x,max(g.y,g.z));vec3 z=floor(q-n*.5);
  return (1.-stark*max(l.x,max(l.y,l.z)))*(1.+bunt*(hs(z.xz+z.y*17.3)-.5)*(1.-smoothstep(.25,.7,gm)));}
`;

const netzAus = (p, n, c, w, ix) => {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(n), 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setAttribute('ecke', new T.Float32BufferAttribute(w, w.length / (p.length / 3))); g.setIndex(ix); return g;
};

/** Modell aus Würfeln der Kantenlänge v. Masse wie bei den Modelldateien: vorn ist +x, oben +y. Alle Masse rasten auf das Gitter ein */
export function wuerfel(v = .25) {
  const teile = new Map(); let teil = null, vx = 0, vy = 0, vz = 0, sp = 1;
  const r = a => Math.round(a / v + 1e-6), K = (i, j, k) => (i + 512) * 1048576 + (j + 512) * 1024 + k + 512;
  const w = {
    v,
    /** Neues bewegliches Teil. mitte: Drehpunkt */
    teil(name, mitte = [0, 0, 0]) { teil = { mitte: mitte.map(r), Z: new Map() }; teile.set(name, teil); return w; },
    /** Einen Würfel setzen, f null: löschen. Zellen zählen ab ihrer unteren Ecke */
    setze(i, j, k, f) { if (typeof f === 'function') f = f(i, j, k); if (f === undefined) return; i += vx; j += vy; k = sp > 0 ? k + vz : -1 - k + vz; if (f === null) teil.Z.delete(K(i, j, k)); else teil.Z.set(K(i, j, k), [i, j, k, f]); },
    /** Alles in f verschoben bauen */
    bei(x, y, z, f) { const a = [vx, vy, vz]; vx += r(x); vy += r(y); vz += r(z) * sp; f(); [vx, vy, vz] = a; return w; },
    /** f zweimal: einmal so, einmal an der Längsachse gespiegelt */
    beide(f) { f(1); sp = -sp; f(-1); sp = -sp; return w; },
    kiste(x0, x1, y0, y1, z0, z1, f) { const [a, c, e] = [x0, y0, z0].map(r), b = Math.max(a + 1, r(x1)), d = Math.max(c + 1, r(y1)), g = Math.max(e + 1, r(z1)); for (let i = a; i < b; i++) for (let j = c; j < d; j++) for (let k = e; k < g; k++) w.setze(i, j, k, f); return w; },
    /** Alle Würfel im Kasten, deren Mitte die Bedingung erfüllt */
    wo(x0, x1, y0, y1, z0, z1, innen, f) { for (let i = r(x0); i < r(x1); i++) for (let j = r(y0); j < r(y1); j++) for (let k = r(z0); k < r(z1); k++) if (innen((i + .5) * v, (j + .5) * v, (k + .5) * v)) w.setze(i, j, k, f); return w; },
    /** Kugel oder Ei. wild: unruhiger Rand */
    kugel(x, y, z, a, b, c, f, wild = 0, saat = 0) { return w.wo(x - a - v, x + a + v, y - b - v, y + b + v, z - c - v, z + c + v, (p, q, s) => Math.hypot((p - x) / a, (q - y) / b, (s - z) / c) < 1 + (wurf(p * 7, q * 5 + saat, s * 3) - .5) * wild, f); },
    /** Scheibe quer zur Fahrt (Rad) */
    rad(x, y, z0, z1, R, f) { return w.wo(x - R - v, x + R + v, y - R - v, y + R + v, z0, z1, (p, q) => Math.hypot(p - x, q - y) < R, f); },
    /** Stehende Rolle, r1 der Halbmesser oben */
    turm(x, z, y0, y1, r0, f, r1 = r0) { const R = Math.max(r0, r1) + v; return w.wo(x - R, x + R, y0, y1, z - R, z + R, (p, q, s) => Math.hypot(p - x, s - z) < r0 + (r1 - r0) * (q - y0) / Math.max(v, y1 - y0), f); },
    /** Stange von a nach b, d Würfel dick */
    stab(a, b, f, d = 1) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / v * 2), o = d % 2 ? 0 : .5; for (let q = 0; q <= n; q++) { const c = [0, 1, 2].map(i => Math.floor((a[i] + (b[i] - a[i]) * q / n) / v + o + 1e-4) - (d >> 1)); for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) for (let k = 0; k < d; k++) w.setze(c[0] + i, c[1] + j, c[2] + k, f); } return w; },
    /** Leuchtende Würfel. Sie bewegen sich mit dem Teil, an dem gerade gebaut wird: Dafür gilt sein Drehpunkt */
    licht(...m) { const alt = teil; if (!teile.has('glut')) teile.set('glut', { mitte: alt.mitte, Z: new Map() }); teil = teile.get('glut'); w.kiste(...m, '#ffffff'); teil = alt; return w; },
    /** Netze als Gruppe; stoff(name) liefert das Material. Leuchtende Würfel (Teil glut) ersetzen die anderen an derselben Stelle */
    fertig(stoff) {
      const g = new T.Group(), glut = teile.get('glut'); if (glut) for (const [n, t] of teile) if (n !== 'glut') for (const k of glut.Z.keys()) t.Z.delete(k);
      for (const [name, t] of teile) { if (!t.Z.size) continue; const m = new T.Mesh(w.netz(t), stoff(name)); m.name = name; m.position.set(...t.mitte.map(a => a * v)); g.add(m); } return g;
    },
    /** Sichtbare Flächen. Merkmal ecke: Umgebungsverdeckung je Ecke, 1 frei */
    netz(t = teil) {
      const p = [], n = [], c = [], e = [], ix = [], da = (q) => t.Z.has(K(...q)), M = t.mitte;
      for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
        const u = (a + 1) % 3, o = (a + 2) % 3, E = new Map(); // je Schicht die offenen Flächen
        for (const z of t.Z.values()) {
          const q = [z[0], z[1], z[2]]; q[a] += s; if (da(q) || a === 1 && s < 0 && z[1] <= 0) continue;
          const ao = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const A = [...q], B = [...q], C = [...q]; A[u] += x; B[o] += y; C[u] += x; C[o] += y; const i = da(A), j = da(B); return i && j ? 0 : 3 - i - j - da(C); });
          if (!E.has(z[a])) E.set(z[a], new Map()); E.get(z[a]).set(z[u] * 4096 + z[o], { u: z[u], o: z[o], f: z[3], k: ao.join('') + farbwert(z[3]).join(), ao });
        }
        for (const [tief, F] of E) for (const q of [...F.values()].sort((x, y) => x.o - y.o || x.u - y.u)) {
          if (q.weg) continue; const gleich = (i, j) => { const x = F.get((q.u + i) * 4096 + q.o + j); return x && !x.weg && x.k === q.k; }, eben = q.ao[0] === q.ao[1] && q.ao[1] === q.ao[2] && q.ao[2] === q.ao[3];
          let b = 1, h = 1; if (eben || q.ao[0] === q.ao[1] && q.ao[2] === q.ao[3]) while (gleich(b, 0)) b++; if (eben || b === 1 && q.ao[0] === q.ao[3] && q.ao[1] === q.ao[2]) aussen: for (;;) { for (let i = 0; i < b; i++) if (!gleich(i, h)) break aussen; h++; }
          for (let i = 0; i < b; i++) for (let j = 0; j < h; j++) F.get((q.u + i) * 4096 + q.o + j).weg = true;
          const nr = p.length / 3, f = farbwert(q.f); [[0, 0], [b, 0], [b, h], [0, h]].forEach(([x, y], i) => { const P = [0, 0, 0]; P[a] = tief + (s > 0 ? 1 : 0); P[u] = q.u + x; P[o] = q.o + y; p.push(...P.map((k, l) => (k - M[l]) * v)); const N = [0, 0, 0]; N[a] = s; n.push(...N); c.push(...f); e.push([.42, .62, .82, 1][q.ao[i]]); });
          const kipp = q.ao[0] + q.ao[2] < q.ao[1] + q.ao[3], D = kipp ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]; ix.push(...(s > 0 ? D : [D[0], D[2], D[1], D[3], D[5], D[4]]).map(i => i + nr));
        }
      }
      const g = netzAus(p, n, c, e, ix); g.userData.wuerfel = v; return g;
    },
  };
  return w;
}

/**
 * Boden aus Säulen. x0, z0: Ecke der ersten Säule, d: [Breite, Höhe, Tiefe] eines Würfels. saeule(i, j) liefert { h Höhe in Würfeln, f Farbe oben,
 * u Farbe der Seiten unter dem obersten Würfel, wasser }. Wasser bleibt aus einzelnen Säulen, damit der Stoff sie bewegen kann: ecke = Mitte der
 * Säule und 1. unten: Unterkante am Rand, sonst bleibt der Rand offen. dazu: kleine Quader [x0, x1, y0, y1, z0, z1, Farbe] in Kartenmassen.
 */
export function saeulen({ nx, nz, x0, z0, d, saeule, unten = null, dazu = [] }) {
  const p = [], n = [], c = [], w = [], ix = [], A = Array.from({ length: nx * nz }, (_, q) => saeule(q % nx, q / nx | 0)), leer = { h: unten ?? 1e9, f: 0, u: 0 }, bei = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? leer : A[j * nx + i]);
  const vier = (P, N, f, m = [0, 0, 0], an = [0, 0, 0, 0]) => { const o = p.length / 3, q = farbwert(f); P.forEach(([x, y, z], i) => { p.push(x0 + x * d[0], y * d[1], z0 + z * d[2]); n.push(...N); c.push(...q); w.push(m[0], m[1], an[i]); }); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // Deckel: gleiche Höhe und Farbe zu Rechtecken
  const weg = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const s = bei(i, j); if (weg[j * nx + i]) continue;
    if (s.wasser) { const m = [x0 + (i + .5) * d[0], z0 + (j + .5) * d[2]], t = s.h - 2, h = s.h; vier([[i, h, j], [i, h, j + 1], [i + 1, h, j + 1], [i + 1, h, j]], [0, 1, 0], s.f, m, [1, 1, 1, 1]); vier([[i, t, j + 1], [i + 1, t, j + 1], [i + 1, h, j + 1], [i, h, j + 1]], [0, 0, 1], s.f, m, [0, 0, 1, 1]); vier([[i + 1, t, j + 1], [i + 1, t, j], [i + 1, h, j], [i + 1, h, j + 1]], [1, 0, 0], s.f, m, [0, 0, 1, 1]); vier([[i, t, j], [i, t, j + 1], [i, h, j + 1], [i, h, j]], [-1, 0, 0], s.f, m, [0, 0, 1, 1]); continue; }
    const g = (a, b) => { const q = bei(a, b); return q !== leer && !q.wasser && !weg[b * nx + a] && q.h === s.h && q.f === s.f; }; let b = 1, l = 1; while (g(i + b, j)) b++; aussen: for (;;) { for (let a = 0; a < b; a++) if (!g(i + a, j + l)) break aussen; l++; }
    for (let q = 0; q < l; q++) weg.fill(1, (j + q) * nx + i, (j + q) * nx + i + b); vier([[i, s.h, j], [i, s.h, j + l], [i + b, s.h, j + l], [i + b, s.h, j]], [0, 1, 0], s.f);
  }
  // Seiten: Läufe mit gleicher Ober- und Unterkante
  const seite = (lang, quer, hol, flaeche) => { for (let q = 0; q < quer; q++) for (let a = 0; a < lang;) { const [s, t] = hol(a, q), k = t.wasser ? -2 : t.h; if (s === leer || s.wasser && t !== leer || k >= s.h) { a++; continue; } let e = a + 1; for (; e < lang; e++) { const [x, y] = hol(e, q); if (Boolean(x.wasser) !== Boolean(s.wasser) || x === leer || x.h !== s.h || x.f !== s.f || x.u !== s.u || (y.wasser ? -2 : y.h) !== k) break; } const m = Math.max(k, s.h - 1); if (!s.wasser) flaeche(a, e, q, m, s.h, s.f); if (m > k) flaeche(a, e, q, k, m, s.u); a = e; } };
  seite(nx, nz, (a, q) => [bei(a, q), bei(a, q + 1)], (a, e, q, y, Y, f) => vier([[a, y, q + 1], [e, y, q + 1], [e, Y, q + 1], [a, Y, q + 1]], [0, 0, 1], f));
  seite(nx, nz, (a, q) => [bei(a, q), bei(a, q - 1)], (a, e, q, y, Y, f) => vier([[e, y, q], [a, y, q], [a, Y, q], [e, Y, q]], [0, 0, -1], f));
  seite(nz, nx, (a, q) => [bei(q, a), bei(q + 1, a)], (a, e, q, y, Y, f) => vier([[q + 1, y, e], [q + 1, y, a], [q + 1, Y, a], [q + 1, Y, e]], [1, 0, 0], f));
  seite(nz, nx, (a, q) => [bei(q, a), bei(q - 1, a)], (a, e, q, y, Y, f) => vier([[q, y, a], [q, y, e], [q, Y, e], [q, Y, a]], [-1, 0, 0], f));
  for (const [a, b, y, Y, e, g, f] of dazu) {
    const roh = (P, N) => { const o = p.length / 3, q = farbwert(f); for (const r of P) { p.push(...r); n.push(...N); c.push(...q); w.push(0, 0, 0); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    roh([[a, Y, e], [a, Y, g], [b, Y, g], [b, Y, e]], [0, 1, 0]); roh([[a, y, g], [b, y, g], [b, Y, g], [a, Y, g]], [0, 0, 1]); roh([[b, y, g], [b, y, e], [b, Y, e], [b, Y, g]], [1, 0, 0]); roh([[a, y, e], [a, y, g], [a, Y, g], [a, Y, e]], [-1, 0, 0]);
  }
  return netzAus(p, n, c, w, ix);
}
