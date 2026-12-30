// Kleine Punktmuster auf dem Boden, genau auf dem Bildraster, und ein Dreiecksgitter.

/** Punktmuster als Zahl für den Shader, oberste Zeile zuerst, 8 x 4 */
export const muster = L => '0x' + L.reduceRight((s, z, i) => { [...z].forEach((c, k) => { if (c === '#') s |= 1n << BigInt((3 - i) * 8 + k); }); return s; }, 0n).toString(16) + 'u';
export const M = { gras: muster(['........', '.#...#..', '..#.#.#.', '..###...']), halm: muster(['........', '...#....', '.#.#.#..', '..###...']), blume: muster(['...#....', '..#.#...', '...#....', '........']), welle: muster(['........', '..###...', '.#...##.', '........']), stein: muster(['........', '..##....', '.####...', '........']), punkt: muster(['........', '........', '..##....', '........']), glanz: muster(['........', '.####...', '...####.', '........']) };
export const STEMPEL = `uniform mat4 pv;uniform vec2 aufl;uniform float pkt;
bool stempel(vec2 p,float y,float s,uint m,float dichte,float saat){vec2 z=floor(p/s);if(hs(z+saat)>dichte)return false;vec2 c=(z+.32+.36*vec2(hs(z+saat+7.),hs(z+saat+11.)))*s;vec4 q=pv*vec4(c.x,y,c.y,1.);
  ivec2 d=ivec2(floor(gl_FragCoord.xy))-ivec2(floor((q.xy/q.w*.5+.5)*aufl))+ivec2(4,2);return d.x>=0&&d.x<8&&d.y>=0&&d.y<4&&((m>>uint(d.y*8+d.x))&1u)==1u;}
float schach(){return mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.);}
/** Dreiecksgitter: Kennzahl des Dreiecks, in dem p liegt */
float dreieck(vec2 p){vec2 q=vec2(p.x-p.y*.577,p.y*1.1547),i=floor(q),f=fract(q);return hs(i*2.+(f.x+f.y>1.?13.:5.));}
`;
