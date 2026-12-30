// Aussehen der Straßen im normalen Stil: alter Asphalt als Teil des Bodens. Er liegt im Bodenshader, folgt damit jeder
// Unebenheit und kann nicht flimmern. Den Verlauf liefert strassen.js.
import * as T from 'three';
import { abstandsBild, BREITE, strassenNetz, strassenZuege } from './strassen.js';

/** null ohne Straßen. bx, bz: Größe der Bodenfläche; mx, mz: Kartenmitte in Feldern; fb: Rauschen 0 bis 1 */
export function macheAsphalt(zustand, { bx, bz, mx, mz, fb, leicht }) {
  const netz = strassenNetz(zustand); if (!netz.size) return null;
  const dichte = leicht ? 18 : 32, b = Math.ceil(bx * dichte), h = Math.ceil(bz * dichte), S3 = Math.sqrt(3), x0 = mx * S3 - bx / 2, z0 = mz * 1.5 - bz / 2;
  const { abstand, strich } = abstandsBild(netz, strassenZuege(netz), { x0, z0, b, h, dichte }), D = new Uint8Array(b * h * 4);
  for (let v = 0, i = 0; v < h; v++) for (let u = 0; u < b; u++, i++) {
    if (abstand[i] >= .95) { D[i * 4] = 255; continue; }
    const x = u / dichte, z = v / dichte, r1 = Math.abs(fb(x * 1.7 + 11, z * 1.7 + 5, 3) - .44), r2 = Math.abs(fb(x * 3.1 + 60, z * 3.1 + 80, 3) - .44);
    D[i * 4] = abstand[i] * 255; D[i * 4 + 1] = strich[i] * 255;
    D[i * 4 + 2] = Math.min(1, Math.max(0, (fb(x * 2.6 + 31, z * 2.6 + 17, 4) - .47) * 1.6 + .5)) * 255; // Ausfransen und Flicken
    D[i * 4 + 3] = Math.max(0, 1 - r1 / .02, .75 - r2 / .02) * 255; // Risse
  }
  const t = new T.DataTexture(D, b, h); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = leicht ? 2 : 8; t.needsUpdate = true;
  return {
    netz, uniforms: { t_strasse: { value: t } },
    /** Größe des Bildes und Lage seiner Ecke in Weltmaß: Bildlage = (Ort + zw) / xy */
    mass: new T.Vector4(b / dichte, h / dichte, bx / 2, bz / 2),
    /** Abstand zur Straßenmitte an einer Stelle der Karte, höchstens 1. Der Rand der Fahrbahn liegt bei BREITE. */
    abstand: (x, z) => { const u = Math.floor((x + bx / 2) * dichte), v = Math.floor((z + bz / 2) * dichte); return u < 0 || v < 0 || u >= b || v >= h ? 1 : abstand[v * b + u]; },
    /** Stärke des Mittelstrichs an einer Stelle der Karte, 0 bis 1 */
    strich: (x, z) => { const u = Math.floor((x + bx / 2) * dichte), v = Math.floor((z + bz / 2) * dichte); return u < 0 || v < 0 || u >= b || v >= h ? 0 : strich[v * b + u]; },
    // e ist die Bodenfarbe, f die Felsprobe, vP der Ort
    shader: `{vec4 s=texture2D(t_strasse,vP.xz/vec2(${(b / dichte).toFixed(4)},${(h / dichte).toFixed(4)})+vec2(${(bx / 2 / (b / dichte)).toFixed(5)},${(bz / 2 / (h / dichte)).toFixed(5)}));float r=s.r-${BREITE.toFixed(3)}+(s.b-.5)*.17,m=dot(f,vec3(.33));
e=mix(e,vec3(.30,.25,.185)*(.55+m*1.6),(1.-smoothstep(-.02,.2,r))*.7);
float a=(1.-smoothstep(-.022,.022,r))*(1.-.85*smoothstep(.76,.84,s.b));vec3 p=vec3(.066,.068,.074)*(.6+m*1.6)*(.8+s.b*.45);
p=mix(p,vec3(.018,.016,.014),s.a*.85);p=mix(p,vec3(.40,.37,.29),s.g*(1.-smoothstep(.02,.045,s.r))*smoothstep(.3,.5,s.b)*.75);p*=1.+.5*smoothstep(-.1,-.02,r);e=mix(e,p,a*.94);}`,
  };
}
