// Wasserstand: Abstand zum Ufer für Schaum und Wellenlinien, auf der Karte und bei Flut.
import * as T from 'three';

/**
 * Abstand zum Ufer, aus dem Netz des Geländes gerechnet. merke ist der Haken des Stils, UFER sind die Angaben für eigen() und bodenStoff().
 * Im Shader: texture2D(ufer, p / masse + .5).r, mit p wie in HEX (beim Wasser vec2(vP.x, -vP.y)).
 */
export function macheUfer() {
  const ufer = { value: new T.DataTexture(new Uint8Array([255]), 1, 1, T.RedFormat) }, masse = { value: new T.Vector2(1, 1) }; ufer.value.needsUpdate = true;
  function merke(G) {
    const { width: B, height: L, widthSegments: b, heightSegments: l } = G.parameters, P = G.attributes.position, n = b + 1, m = l + 1, D = new Float32Array(n * m).fill(9), dx = B / b, dz = L / l, S = .13, d2 = Math.hypot(dx, dz);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i, h = P.getY(k) - S; for (const [q, o, da] of [[1, dx, i < b], [n, dz, j < l]]) if (da) { const h2 = P.getY(k + q) - S; if (h * h2 <= 0) { const t = h === h2 ? 0 : h / (h - h2); D[k] = Math.min(D[k], t * o); D[k + q] = Math.min(D[k + q], (1 - t) * o); } } }
    const zieh = (i, j, s) => { const k = j * n + i, v = (a, c, o) => { if (a >= 0 && a < n && c >= 0 && c < m) D[k] = Math.min(D[k], D[c * n + a] + o); }; v(i - s, j, dx); v(i, j - s, dz); v(i - s, j - s, d2); v(i + s, j - s, d2); };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) zieh(i, j, 1); for (let j = m - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) zieh(i, j, -1);
    ufer.value.dispose(); const t = ufer.value = new T.DataTexture(new Uint16Array(n * m).map((_, i) => T.DataUtils.toHalfFloat(D[i])), n, m, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; masse.value.set(B, L);
  }
  return { merke, UFER: { uniforms: { ufer, masse }, kopf: 'uniform sampler2D ufer;uniform vec2 masse;' }, weg: () => ufer.value.dispose() };
}

/** Shadertext für Flutwasser: ab ist der Abstand zum Rand der gefluteten Felder, p der Ort. Der Stoff m muss durch flutrand(m) */
export const FLUTRAND = `float a=texture2D(rand,(p-lage.xy)/lage.zw).r,ab=mix(.155*log(max(a,.5)/max(1.-a,.004)),.8+.4*ns(p*.4),smoothstep(.93,.985,a));`;
/** Die gefluteten Felder werden einmal weich in ein kleines Bild gemalt, daraus kommt der Abstand zum Rand für die Uferlinien */
export function flutrand(m) {
  const c = document.createElement('canvas'), rand = { value: new T.CanvasTexture(c) }, lage = { value: new T.Vector4(0, 0, 1, 1) };
  c.width = c.height = 1; m.uniforms = { ...m.uniforms, rand, lage }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', 'uniform sampler2D rand;uniform vec4 lage;varying vec3 vO;'); let da = null;
  m.onBeforeRender = (_, sc, cam, geo) => {
    if (da === geo) return; da = geo; geo.computeBoundingBox(); const { min, max } = geo.boundingBox, P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, K = 20, q = c.getContext('2d');
    lage.value.set(min.x - 1, min.z - 1, max.x - min.x + 2, max.z - min.z + 2); c.width = Math.ceil(lage.value.z * K); c.height = Math.ceil(lage.value.w * K); q.fillStyle = '#000'; q.fillRect(0, 0, c.width, c.height); q.filter = `blur(${K / 4}px)`; q.fillStyle = '#fff'; q.beginPath();
    for (let i = 0; i < n; i += 3) { const E = [0, 1, 2].map(k => { const v = I ? I.getX(i + k) : i + k; return [(P.getX(v) - lage.value.x) * K, (P.getZ(v) - lage.value.y) * K]; }), dreh = (E[1][0] - E[0][0]) * (E[2][1] - E[0][1]) - (E[2][0] - E[0][0]) * (E[1][1] - E[0][1]); if (dreh < 0) E.reverse(); E.forEach((e, k) => q[k ? 'lineTo' : 'moveTo'](...e)); q.closePath(); }
    q.fill(); rand.value.dispose(); rand.value = new T.CanvasTexture(c); rand.value.flipY = false;
  };
  m.addEventListener('dispose', () => rand.value.dispose()); return m;
}
