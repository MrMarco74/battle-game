// Kleine Pixelzeichnungen für den Boden: Grasbüschel, Blumen, Steine, Wellen. Sie sitzen an festen Orten der Karte und genau auf dem Bildraster.
import * as T from 'three';

const B = 12, H = 8, LEER = '............';
// a dunkel, b mittel, c hell, d Glanz. Fehlende Zeilen oben sind leer
const M = {
  gras: [
    ['.....c......', '..b..b...c..', '..b.ab..cb..', '...babb.ba..', '...aabbaba..', '....aaaaa...'],
    ['...c....b...', '...b...cb...', '.b..b..ba.c.', '..b.babb.ab.', '..abaabbab..', '...aaaaaa...'],
    ['........c...', '..c..b..b...', '..b..bc.b...', '...b.abba...', '...aabaa....'],
    ['....c.......', '....b..c....', '..b.ab.b....', '...babba....', '....aaa.....'],
  ],
  halm: [['.....c......', '.....b......', '.....b......'], ['....c.c.....', '....b.b.....', '.....a......'], ['...c........', '....b.......', '....a.......'], ['......c.....', '....c.b.....', '.....ba.....']],
  tupf: [['....a.......', '............', '......a.....'], ['.....aa.....'], ['...a........', '.......a....'], ['....a..a....', '.....a......']],
  blume: [['.....c......', '....cdc.....', '.....c......', '.....a......'], ['....c.......', '...cdc..c...', '....c..cdc..', '....a...c...'], ['.....cc.....', '.....cd.....', '.....a......'], ['...c..c.....', '..cdc.......', '...c...c....']],
  stein: [['....bccc....', '...bbbccc...', '...abbbbb...', '...aabbba...', '....aaaa....'], ['....bcc.....', '...abbcb....', '...aabba....', '....aaa.....'], ['.....cc.....', '....abb.....', '....aa......'], ['..bc........', '..aa..bcc...', '......abb...', '......aaa...']],
  riss: [['..a.........', '...aa.......', '.....a..a...', '......aa....', '.....a......', '....a.......'], ['.......a....', '......a.....', '...aaa......', '..a...a.....', '.......a....'], ['...a........', '...a........', '....a.aa....', '.....a......'], ['.aa.........', '...aaa......', '......aaa...', '.....a......']],
  welle: [['...ccc......', '..b...bb....', '.........bb.'], ['.....cccc...', '..bbb....b..'], ['..cc...cc...', '.b..bbb..b..'], ['....ccc.....', '...b...b....']],
  glanz: [['....ddd.....', '......ddd...'], ['...dddd.....', '.ddd........'], ['.....dd.....'], ['..dddd......', '.....dddd...', '...dd.......']],
  duene: [['...cccccc...', 'ccc......ccc', '.....bbbb...', '..bbb....b..'], ['.ccc........', 'c...ccccc...', '..bb.....cc.', '....bbbb....'], ['....cccc....', '.ccc....cc..', '.....bbb....'], ['..cccc......', 'cc....ccccc.', '...bbb......']],
  schutt: [['...bcc......', '..abbb..bc..', '..aaa...ab..', '.....cb.....', '.....aa..c..'], ['.....bccc...', '....abbbb...', '.bc.aaaaa...', '.aa......b..', '......bc....'], ['..cb....b...', '..aa.bcc....', '....abbb.c..', '.b..aaa.....'], ['.....c......', '...bca..bc..', '...aa..abb..', '.......aa...']],
  pilz: [['....ccc.....', '...cdcdc....', '...bcccb....', '.....d......', '.....d......'], ['...cc.......', '..cdcb..cc..', '...d...cdcb.', '...d.....d..'], ['.....c......', '....cdc.....', '.....d......'], ['....a.a.....', '..a.aba.a...', '...aabaa....', '....aaa.....']],
};
export const NR = Object.fromEntries(Object.keys(M).map((n, i) => [n, i]));

/** Alle Muster in einem Bild: je Art eine Reihe mit vier Fassungen, Wert 0 leer, 1 bis 4 die Farbstufe */
export function musterbild() {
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
