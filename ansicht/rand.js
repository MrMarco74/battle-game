// Der Kartenrand als Lagetisch: Das Gelände liegt als Modell mit Schnittkante in einem Metallrahmen auf dunklem Tisch.
// Reine Zierde: Felder, Klicks und Regeln wissen nichts davon.
import * as T from 'three';

/** So weit steht das Gelände beim Lagetisch über den Spielrand hinaus. */
export const SAUM = 1;
/** Hintergrund bei Tag und Nacht; Tisch und Ferne laufen hinein aus. */
export const DUNKEL = [0x14120f, 0x05070a];

const netz = (v, ix, mehr = {}) => {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); for (const [n, [a, k]] of Object.entries(mehr)) g.setAttribute(n, new T.Float32BufferAttribute(a, k));
  if (ix) g.setIndex(ix); return g;
};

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
  const platte = new T.MeshStandardMaterial({ color: 0x272523, map: rau, roughness: .75, metalness: .1 }), f = v => v.toFixed(3);
  platte.customProgramCacheKey = () => `tisch${hx},${hz}`;
  platte.onBeforeCompile = s => {
    s.vertexShader = 'varying vec2 vOrt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt=position.xz;');
    s.fragmentShader = 'varying vec2 vOrt;\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'vec2 li=abs(fract(vOrt/3.)-.5),lw=fwidth(vOrt/3.);float ln=max(smoothstep(.5-lw.x*1.5,.5,li.x),smoothstep(.5-lw.y*1.5,.5,li.y));diffuseColor.rgb*=.75+.5*texture2D(map,vOrt*.09).g+ln*.9;')
      .replace('#include <fog_fragment>', `#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(.5,15.,length(max(abs(vOrt)-vec2(${f(hx + BREIT)},${f(hz + BREIT)}),0.))));`);
  };
  const tisch = new T.Mesh(new T.PlaneGeometry(hx * 2 + 40, hz * 2 + 40).rotateX(-Math.PI / 2), platte); tisch.position.y = TISCH; tisch.receiveShadow = true; sc.add(tisch);
  // Nachts bleiben Tisch und Rahmen zurück, sonst leuchten sie im Mondlicht blau
  const tag = [platte, metall].map(m => [m, m.color.clone()]), nacht = [new T.Color(0x100e0b), new T.Color(0x2b2925)];
  return n => tag.forEach(([m, c], i) => m.color.copy(c).lerp(nacht[i], n));
}
