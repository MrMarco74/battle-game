// Bodenzeichnungen des Stils "Pixel Art": grobe, klare Zeichen. a dunkel, b mittel, c hell, d Glanz (siehe gemeinsam/muster.js)
import { nummern, musterbild } from '../gemeinsam/muster.js';

const M = {
  gras: [['..c...c.....', '..b.c.b.....', '...bbb......'], ['.....c......', '...c.b.c....', '....bbb.....'], ['...c...c....', '...b.c.b....', '....bbb.....'], ['....c.c.....', '....b.b.....', '.....b......']],
  strich: [['....b..b....'], ['.....bb.....'], ['....b.......', '.......b....'], ['.....b......']],
  blume: [['.....c......', '....cdc.....', '.....c......', '.....a......'], ['...c........', '..cdc..c....', '...c..cdc...', '.......c....'], ['.....c......', '....cdc.....', '.....c......'], ['.......c....', '...c..cdc...', '..cdc..c....', '...c........']],
  stein: [['....ccc.....', '...bbbcc....', '...abbbb....', '....aaaa....'], ['.....cc.....', '....bbbc....', '....aaaa....'], ['...cc.......', '..bbbc.cc...', '..aaaabbbc..', '......aaaa..'], ['.....cc.....', '.....aa.....']],
  welle: [['..ccc...ccc.', '.b...bbb...b'], ['...ccc......', '..b...bb....'], ['.....cccc...', '..bbb....b..'], ['..cc....cc..', '.b..bbbb..b.']],
  glanz: [['...dddd.....'], ['....ddd.....', '......ddd...'], ['.....ddd....', '..ddd.......'], ['.....dd.....']],
  duene: [['..bbbb......', 'bb....bbbb..'], ['....bbbbb...', '.bbb.....bb.'], ['...bbbb.....', 'bbb....bbb..', '...cccc.....'], ['.bbb...bbbb.', '....bbb....b']],
  blatt: [['...cc.......', '..cbbc..cc..', '..abba.cbbc.', '...aa..abba.', '........aa..'], ['.....ccc....', '...ccbbbc...', '...abbbba...', '....aaaa....'], ['....cc......', '...cbbc.....', '...abbacc...', '....aaabbc..', '.......aa...'], ['.....cc.....', '....cbbc....', '....abba....', '.....aa.....']],
  blase: [['....bbb.....', '...bcdbb....', '...bcbbb....', '....bbb.....'], ['...bb.......', '..bcdb..bb..', '..bbbb.bcdb.', '...bb...bb..'], ['.....bb.....', '....bcdb....', '.....bb.....'], ['.......b....', '...bb.......', '..bcdb......', '...bb.......']],
  riss: [['..a.........', '...aa..a....', '.....aa.....', '......a.....'], ['.......a....', '...a..a.....', '....aa......', '...a........'], ['...a........', '....aaa.....', '.......a....'], ['....a.......', '.....a......', '....a.aa....']],
  ziegel: [['..cccc......', '..bbbb.ccc..', '.......bbb..', '...ccc......', '...bbb......'], ['.....cccc...', '.....bbbb...', '..cc........', '..bb..cccc..', '......bbbb..'], ['...ccc......', '...bbb.cc...', '.......bb...'], ['....cccc....', '....bbbb....']],
};
export const NR = nummern(M);
export const bild = () => musterbild(M);

/** reih(): wie must(), aber die Zeichen liegen regelmässig im Mauerverband wie auf gekachelten Bodenbildern. Jedes Feld nimmt eine der vier Fassungen */
export const REIH = `int reih(vec2 p,float y,float s,int art,float saat){float r=floor(p.y/s),o=.5*mod(r,2.),c=floor(p.x/s+o);vec2 m=vec2(c+.5-o,r+.5)*s;vec4 q=pv*vec4(m.x,y,m.y,1.);
  ivec2 d=ivec2(floor(gl_FragCoord.xy))-ivec2(floor((q.xy/q.w*.5+.5)*aufl))+ivec2(6,4);if(d.x<0||d.x>=12||d.y<0||d.y>=8)return 0;return int(texelFetch(muster,ivec2(d.x+12*int(hs(vec2(c,r)+saat)*3.99),d.y+8*art),0).r);}
`;
