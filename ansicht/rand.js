// Der Kartenrand, zwei Fassungen zur Auswahl. Reine Zierde: Felder, Klicks und Regeln wissen nichts davon.
//   a  Lagetisch: das Gelände als Modell mit Schnittkante in einem Metallrahmen auf dunklem Tisch
//   b  Weites Land: das Gelände läuft grau weiter und verschwindet im Dunst, eine feine Linie zeigt den Spielrand
import * as T from 'three';

const cl = (v, a, b) => Math.min(b, Math.max(a, v));
const sanft = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** So weit steht das Gelände beim Lagetisch über den Spielrand hinaus. */
export const SAUM = 1;
/** So weit reicht das Land über die übliche Bodenfläche hinaus. */
export const WEITE = 24;
/** Hintergrund und Dunst bei Tag und Nacht. */
export const HIMMEL = { a: [0x14120f, 0x05070a], b: [0x85775f, 0x0c1119], gruen: [0x7b8269, 0x0b1216], stadt: [0x7d7467, 0x0c1119] };

/**
 * Blendet ein Material ausserhalb des Rechtecks (rx, rz) in die Hintergrundfarbe aus.
 * von/bis: Abstand vom Rechteck, in dem es verschwindet; grau und dunkel wirken schon ab dem Rand.
 */
export function verliere(m, { rx, rz, von, bis, grau = 0, dunkel = 0 }) {
  if (m.onBeforeCompile.dunst) return m;
  const vorher = m.onBeforeCompile, name = m.customProgramCacheKey() + `dunst${rx},${rz},${von}`, f = v => v.toFixed(3);
  m.onBeforeCompile = (s, r) => {
    vorher.call(m, s, r);
    s.vertexShader = 'varying vec2 vRand;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 rw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nrw=instanceMatrix*rw;\n#endif\nvRand=(modelMatrix*rw).xz;');
    s.fragmentShader = 'varying vec2 vRand;\n' + s.fragmentShader
      .replace('#include <opaque_fragment>', `float rd=length(max(abs(vRand)-vec2(${f(rx)},${f(rz)}),0.)),rg=smoothstep(0.,2.6,rd);outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.3,.59,.11))),rg*${f(grau)})*(1.-rg*${f(dunkel)});\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(${f(von)},${f(bis)},rd));`);
  };
  m.onBeforeCompile.dunst = true; m.customProgramCacheKey = () => name; return m;
}

const netz = (v, ix, mehr = {}) => {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); for (const [n, [a, k]] of Object.entries(mehr)) g.setAttribute(n, new T.Float32BufferAttribute(a, k));
  if (ix) g.setIndex(ix); return g;
};
// Eigene Zufallsfolge, damit Bäume und Steine der Karte mit jedem Rand gleich stehen
const wuerfel = (s = 4711) => () => (s = s * 16807 % 2147483647) / 2147483647;

/** Liefert eine Funktion, die Tisch und Rahmen auf die Nacht (0 bis 1) einstellt. boden: Netz des Geländes, hx/hz: seine halbe Grösse, rau: Körnung */
export function lagetisch({ sc, W, H, S3, boden, hx, hz, rau, fb, leicht }) {
  const TISCH = -1.15, OBEN = -.2, BREIT = 1.35;

  // ---- Schnittkante: Wasser, Mutterboden, Erde, Fels ----
  const P = boden.attributes.position, nx = boden.parameters.widthSegments + 1, nz = boden.parameters.heightSegments + 1, um = [];
  for (let i = 0; i < nx - 1; i++) um.push([i + (nz - 1) * nx, 0, 1]); for (let j = nz - 1; j > 0; j--) um.push([j * nx + nx - 1, 1, 0]);
  for (let i = nx - 1; i > 0; i--) um.push([i, 0, -1]); for (let j = 0; j < nz - 1; j++) um.push([j * nx, -1, 0]);
  const v = [], no = [], co = [], uv = [], ix = [], N = um.length, WASSER = [.05, .1, .085], HUMUS = [.13, .09, .06], ERDE = [.62, .43, .27], LEHM = [.85, .62, .4], FELS = [.42, .39, .36];
  for (let i = 0; i <= N; i++) {
    const [k, a, b] = um[i % N], x = P.getX(k), y = P.getY(k), z = P.getZ(k), l = i / N * 2 * (hx + hz) * 2, w = o => (fb(x * .9 + o, z * .9 + o, 3) - .45), t = [y - .1 - w(3) * .08, y - .3 - w(11) * .35, y - .5 - w(29) * .5].map(q => Math.max(q, TISCH));
    const L = [[Math.max(y, .13), WASSER], [y, WASSER], [y, HUMUS], [t[0], HUMUS], [t[0], ERDE], [t[1], ERDE], [t[1], LEHM], [t[2], LEHM], [t[2], FELS], [TISCH, FELS]];
    for (const [h, c] of L) { v.push(x, h, z); no.push(a, 0, b); co.push(...c); uv.push(l * .35, h * .7); }
    if (i < N) for (let j = 0; j < 9; j += 2) { const o = i * 10 + j; ix.push(o, o + 1, o + 10, o + 1, o + 11, o + 10); }
  }
  const schnitt = new T.Mesh(netz(v, ix, { normal: [no, 3], color: [co, 3], uv: [uv, 2] }), new T.MeshStandardMaterial({ vertexColors: true, map: rau, bumpMap: rau, bumpScale: 1.5, roughness: 1, side: T.DoubleSide }));
  schnitt.material.color.setScalar(1.15); schnitt.receiveShadow = true; sc.add(schnitt);

  // ---- Rahmen: ein Profil einmal herum, dazu Eckbleche, Laschen und Schrauben ----
  const teile = [];
  {
    const Q = [[.03, TISCH, .3], [.03, OBEN - .05, .5], [.09, OBEN, 1.9], [.13, OBEN, 1], [.5, OBEN, 1], [.53, OBEN - .035, .35], [.57, OBEN - .035, .35], [.6, OBEN, 1], [BREIT - .12, OBEN, 1], [BREIT - .06, OBEN - .02, 1.9], [BREIT, OBEN - .1, 1], [BREIT, TISCH, .3]];
    const v = [], c = [], uv = [], E = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let s = 0; s < 4; s++) for (let j = 0; j < Q.length - 1; j++) {
      const [a, b] = [E[s], E[(s + 1) % 4]], e = (q, [k, l]) => [(hx + q[0]) * k, q[1], (hz + q[0]) * l, q[2], q[0] - q[1]], F = [e(Q[j], a), e(Q[j + 1], a), e(Q[j], b), e(Q[j + 1], b)];
      for (const i of [0, 1, 2, 2, 1, 3]) { const p = F[i]; v.push(p[0], p[1], p[2]); c.push(p[3], p[3], p[3]); uv.push((s % 2 ? p[2] : p[0]) * .2, p[4] * .45); }
    }
    const g = netz(v, null, { color: [c, 3], uv: [uv, 2] }); g.computeVertexNormals(); teile.push(g);
  }
  const dazu = (g, x, y, z, k) => { g = g.toNonIndexed().translate(x, y, z); const n = g.attributes.position.count, u = g.attributes.uv; for (let i = 0; i < n; i++) u.setXY(i, g.attributes.position.getX(i) * .3, g.attributes.position.getZ(i) * .3); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(k), 3)); teile.push(g); };
  const schraube = (x, z, r = .075, y = OBEN) => { dazu(new T.CylinderGeometry(r * 1.45, r * 1.45, .02, 10), x, y + .01, z, .3); dazu(new T.CylinderGeometry(r * .85, r, .06, 6), x, y + .04, z, 2); };
  const m = BREIT / 2;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    // Winkelblech über der Ecke
    const L = 2.5, br = BREIT - .12, cx = a * (hx + m), cz = b * (hz + m);
    dazu(new T.BoxGeometry(L, .06, br), cx - a * (L - br) / 2, OBEN + .03, cz, .62); dazu(new T.BoxGeometry(br, .06, L - br), cx, OBEN + .03, cz - b * L / 2, .62);
    for (const [p, q] of [[0, 0], [1.45, .35], [1.45, -.35], [.35, 1.45], [-.35, 1.45]]) schraube(cx - a * p, cz - b * q, .1, OBEN + .06);
  }
  for (const [lang, quer, wo] of [[hx, hz, 0], [hz, hx, 1]]) { const n = Math.max(2, Math.round((lang * 2 - 3) / 3.4)); for (let i = 1; i < n; i++) for (const s of [-1, 1]) { const l = -lang + i / n * lang * 2, q = s * (quer + .3); wo ? schraube(q, l) : schraube(l, q); } }
  const alles = netz(teile.flatMap(g => [...g.attributes.position.array]), null, Object.fromEntries([['normal', 3], ['color', 3], ['uv', 2]].map(([n, k]) => [n, [teile.flatMap(g => [...g.attributes[n].array]), k]])));
  const metall = new T.MeshStandardMaterial({ color: 0x444b50, vertexColors: true, map: rau, roughness: .52, metalness: .55, bumpMap: rau, bumpScale: .5 });
  // Kratzer und Roststellen
  metall.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float ab=texture2D(map,vMapUv).g,ro=texture2D(map,vMapUv*.16+.4).g,kr=texture2D(map,vMapUv*vec2(.13,3.1)).g;diffuseColor.rgb*=.45+ab*.9;diffuseColor.rgb*=1.+.9*smoothstep(.68,.8,kr);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.075,.035)*(.5+ab),.6*smoothstep(.6,.8,ro));'); };
  metall.customProgramCacheKey = () => 'rahmen';
  const rahmen = new T.Mesh(alles, metall); rahmen.castShadow = !leicht; rahmen.receiveShadow = true; sc.add(rahmen);

  // ---- Koordinaten aussen auf dem Rahmen: Spalten A, B, C, Zeilen 1, 2, 3 ----
  {
    const namen = [...Array(W)].map((_, i) => (i > 25 ? 'A' : '') + String.fromCharCode(65 + i % 26)).concat([...Array(H)].map((_, i) => String(i + 1))), K = Math.ceil(Math.sqrt(namen.length + 1)), Z = 64;
    const c = document.createElement('canvas'); c.width = c.height = K * Z; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = `600 ${Z * .62}px "Arial Narrow",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    namen.forEach((t, i) => g.fillText(t, (i % K + .5) * Z, ((i / K | 0) + .54) * Z)); const s = namen.length; g.fillRect(s % K * Z, (s / K | 0) * Z, Z, Z);
    const v = [], no = [], uv = [], y = OBEN + .012, tafel = (n, x, z, b, h) => { const r = n === s ? .3 : 0, a = (n % K + r) / K, e = (n % K + 1 - r) / K, o = 1 - ((n / K | 0) + r) / K, u = 1 - ((n / K | 0) + 1 - r) / K; for (const [p, q, k, l] of [[-1, 1, a, u], [1, 1, e, u], [1, -1, e, o], [-1, 1, a, u], [1, -1, e, o], [-1, -1, a, o]]) { v.push(x + p * b / 2, y, z + q * h / 2); no.push(0, 1, 0); uv.push(k, l); } };
    for (const s1 of [-1, 1]) {
      for (let i = 0; i < W; i++) { const x = (i + .25 - (W - .5) / 2) * S3; if (Math.abs(x) > hx - 1.2) continue; tafel(i, x, s1 * (hz + .92), .62, .62); if (i) tafel(s, x - S3 / 2, s1 * (hz + .92), .03, .34); }
      for (let i = 0; i < H; i++) { const z = (i - (H - 1) / 2) * 1.5; if (Math.abs(z) > hz - 1.2) continue; tafel(W + i, s1 * (hx + .92), z, .62, .62); if (i) tafel(s, s1 * (hx + .92), z - .75, .34, .03); }
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const marken = new T.Mesh(netz(v, null, { normal: [no, 3], uv: [uv, 2] }), new T.MeshStandardMaterial({ map: t, color: 0xc9b994, transparent: true, opacity: .6, roughness: .9, depthWrite: false })); marken.receiveShadow = true; sc.add(marken);
  }

  // ---- Tisch: dunkle Platte mit feinem Liniennetz, läuft ins Dunkle aus ----
  const platte = verliere(new T.MeshStandardMaterial({ color: 0x272523, map: rau, roughness: .75, metalness: .1 }), { rx: hx + BREIT, rz: hz + BREIT, von: .5, bis: 15 });
  const innen = platte.onBeforeCompile; platte.onBeforeCompile = (s, r) => { innen(s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec2 li=abs(fract(vRand/3.)-.5),lw=fwidth(vRand/3.);float ln=max(smoothstep(.5-lw.x*1.5,.5,li.x),smoothstep(.5-lw.y*1.5,.5,li.y));diffuseColor.rgb*=.75+.5*texture2D(map,vRand*.09).g+ln*.9;'); };
  platte.onBeforeCompile.dunst = true;
  const tisch = new T.Mesh(new T.PlaneGeometry(hx * 2 + 40, hz * 2 + 40).rotateX(-Math.PI / 2), platte); tisch.position.y = TISCH; tisch.receiveShadow = true; sc.add(tisch);
  // Nachts bleiben Tisch und Rahmen zurück, sonst leuchten sie im Mondlicht blau
  const tag = [platte, metall].map(m => [m, m.color.clone()]), nacht = [new T.Color(0x100e0b), new T.Color(0x2b2925)];
  return n => tag.forEach(([m, c], i) => m.color.copy(c).lerp(nacht[i], n));
}

/** werte(x, z, h): Farbe und Bodenanteile wie auf der Karte; aussen: Dunst-Angaben */
export function weitesLand({ sc, W, H, S3, material, werte, hx, hz, aussen, HY, U, fb, pos, leicht }) {
  // ---- Ringe um die Bodenfläche, nach aussen immer gröber ----
  const schritt = leicht ? .8 : .45, A = [.06, -.05], RINGE = leicht ? 10 : 16, punkte = [];
  for (const [a, b, n] of [[[-1, 1], [1, 1], hx], [[1, 1], [1, -1], hz], [[1, -1], [-1, -1], hx], [[-1, -1], [-1, 1], hz]]) { const k = Math.ceil(n * 2 / schritt); for (let i = 0; i < k; i++) punkte.push([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k]); }
  const v = [], co = [], sw = [], ab = [], ix = [], N = punkte.length;
  const hoehe = (x, z, d) => {
    // Flüsse und Berge der Randfelder laufen weiter, aber nicht schnurgerade
    const s = Math.max(0, d) * 1.1, w = werte(x + (fb(x * .16 + 5, z * .16) - .47) * s, z + (fb(x * .16, z * .16 + 50) - .47) * s), nass = sanft(.2, .45, w.h);
    return [w.h + sanft(1, 9, d) * nass * Math.max(0, fb(x * .17 + 80, z * .17 + 20) - .36) * 6, w];
  };
  for (let r = 0; r <= RINGE; r++) {
    const d = r ? (r / RINGE) ** 1.7 * WEITE : -.12;
    punkte.forEach(([a, b], i) => {
      const x = a * (hx + d), z = b * (hz + d), [h, w] = hoehe(x, z, d);
      v.push(x, h - (r ? 0 : .04), z); co.push(...w.farbe); sw.push(...w.sw); ab.push(...w.ab);
      if (r < RINGE) { const o = r * N + i, p = r * N + (i + 1) % N; ix.push(o, o + N, p, p, o + N, p + N); }
    });
  }
  const g = netz(v, ix, { color: [co, 3], sw: [sw, 4], ab: [ab, 2] }); g.computeVertexNormals(); g.setAttribute('uv', new T.Float32BufferAttribute(v.flatMap((_, i) => (i % 3 ? [] : [v[i] / hx / 2 + .5, .5 - v[i + 2] / hz / 2])), 2));
  const land = new T.Mesh(g, material); land.receiveShadow = true; sc.add(land);

  // ---- Felsbrocken ----
  const rn = wuerfel(), D = new T.Object3D(), n = leicht ? 40 : 110, F = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), verliere(new T.MeshStandardMaterial({ map: U.t_fels.value, roughness: 1, flatShading: true }), aussen), n);
  { const p = F.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = .35 + fb(x * 1.3 + 9, z * 1.3 + y * 1.7 + 4, 3) * 1.3; p.setXYZ(i, x * k, y * k, z * k); } }
  let k = 0;
  for (let i = 0; i < 900 && k < n; i++) {
    const x = (rn() * 2 - 1) * (hx + 13), z = (rn() * 2 - 1) * (hz + 13), d = Math.max(Math.abs(x) - hx, Math.abs(z) - hz); if (d < -2.2 || fb(x * .3 + 7, z * .3, 2) < .36) continue; const [h] = d > 0 ? hoehe(x, z, d) : [HY(x, z)]; if (h < .3) continue;
    const s = .14 + rn() ** 3 * (d > 0 ? 1.15 : .4); D.position.set(x, h - s * .15, z); D.rotation.set(rn() * .5, rn() * 6.3, rn() * .5); D.scale.set(s * (.8 + rn() * .6), s * (.55 + rn() * .4), s); D.updateMatrix(); F.setMatrixAt(k, D.matrix); F.setColorAt(k++, new T.Color().setHSL(.09, .1, .5 + rn() * .3));
  }
  F.count = k; F.computeBoundingSphere(); sc.add(F);

  // ---- Spielrand: eine Linie genau um die äusseren Felder ----
  const kante = new Map(), key = (x, z) => Math.round(x * 100 + .3) + ',' + Math.round(z * 100 + .3);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const [x, z] = pos(c, r);
    for (let i = 0; i < 6; i++) { const w = (i + .5) * Math.PI / 3, e = q => [x + Math.sin(q * Math.PI / 3), z + Math.cos(q * Math.PI / 3)], [mx, mz] = [x + Math.sin(w) * S3, z + Math.cos(w) * S3];
      let innen = false; for (let b = r - 1; b <= r + 1 && !innen; b++) for (let a = c - 1; a <= c + 1; a++) if (a >= 0 && b >= 0 && a < W && b < H) { const [p, q] = pos(a, b); if (Math.hypot(p - mx, q - mz) < .1) innen = true; }
      if (!innen) kante.set(key(...e(i)), [e(i), e(i + 1)]); }
  }
  const zug = []; let [nr] = kante.keys(); while (kante.has(nr)) { const [a, b] = kante.get(nr); kante.delete(nr); zug.push(a); nr = key(...b); }
  const lv = [], li = [], M = zug.length, ST = 6, senk = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }; // zeigt nach aussen
  const ecke = zug.map((p, i) => { const a = senk(zug[(i + M - 1) % M], p), b = senk(p, zug[(i + 1) % M]), q = 1 + a[0] * b[0] + a[1] * b[1]; return [(a[0] + b[0]) / q, (a[1] + b[1]) / q]; });
  for (let i = 0; i < M; i++) for (let j = 0; j < ST; j++) {
    const t = j / ST, o = (i + 1) % M, l = q => zug[i][q] + (zug[o][q] - zug[i][q]) * t, m = q => ecke[i][q] + (ecke[o][q] - ecke[i][q]) * t, k = lv.length / 3, X = l(0), Z = l(1), y = Math.max(HY(X, Z), HY(X + m(0) * .1, Z + m(1) * .1), .14) + .07;
    lv.push(X + m(0) * .03, y, Z + m(1) * .03, X + m(0) * .1, y, Z + m(1) * .1); const e = (k + 2) % (M * ST * 2); li.push(k, k + 1, e, k + 1, e + 1, e);
  }
  const linie = new T.Mesh(netz(lv, li), new T.MeshBasicMaterial({ color: 0xefe3c4, transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false, toneMapped: false, fog: false })); linie.renderOrder = 1; sc.add(linie);
}
