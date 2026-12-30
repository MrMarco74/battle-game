// Kleine Pixelzeichnungen als Bodenmuster: Sie sitzen an festen Orten der Karte und genau auf dem Bildraster.
import * as T from 'three';

const B = 12, H = 8, LEER = '............';
/** Nummer je Art. M: { name: [Fassung, …] } mit je vier Fassungen aus bis zu acht Zeilen zu zwölf Zeichen: a dunkel, b mittel, c hell, d Glanz, . leer. Fehlende Zeilen oben sind leer */
export const nummern = M => Object.fromEntries(Object.keys(M).map((n, i) => [n, i]));

/** Alle Muster in einem Bild: je Art eine Reihe mit vier Fassungen, Wert 0 leer, 1 bis 4 die Farbstufe */
export function musterbild(M) {
  const L = Object.values(M), D = new Uint8Array(B * 4 * H * L.length);
  L.forEach((V, j) => V.forEach((Z, i) => { const z = [...Array(Math.floor((H - Z.length) / 2)).fill(LEER), ...Z]; z.forEach((r, y) => [...r].forEach((c, x) => { D[(j * H + H - 1 - y) * B * 4 + i * B + x] = c === '.' ? 0 : c.charCodeAt(0) - 96; })); }));
  const t = new T.DataTexture(D, B * 4, H * L.length, T.RedIntegerFormat, T.UnsignedByteType); t.internalFormat = 'R8UI'; t.unpackAlignment = 1; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
}

/**
 * Shader dazu. muster(): Farbstufe des Musters an dieser Stelle (0: nichts). p Ort auf der Karte, y Höhe, s Abstand der Orte, art aus NR,
 * dichte 0 bis 1, saat eigene Verteilung. bay(): geordnetes Streumuster 4 x 4, wandert mit der Kamera mit
 */
export const MUSTER = `uniform highp usampler2D muster;uniform vec2 anker;
float bay2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}
float bay(){vec2 q=floor(gl_FragCoord.xy)+anker;return bay2(q*.5)*.25+bay2(q)+.03125;}
int must(vec2 p,float y,float s,int art,float dichte,float saat){vec2 o=fract(saat*vec2(.37,.61)),z=floor(p/s+o);float w=hs(z+saat);if(w>dichte)return 0;vec2 c=(z-o+vec2(.36,.36)+.28*vec2(hs(z+saat+7.),hs(z+saat+11.)))*s;vec4 q=pv*vec4(c.x,y,c.y,1.);
  ivec2 d=ivec2(floor(gl_FragCoord.xy))-ivec2(floor((q.xy/q.w*.5+.5)*aufl))+ivec2(${B / 2},${H / 2});if(d.x<0||d.x>=${B}||d.y<0||d.y>=${H})return 0;return int(texelFetch(muster,ivec2(d.x+${B}*int(floor(w/dichte*3.99)),d.y+${H}*art),0).r);}
`;
