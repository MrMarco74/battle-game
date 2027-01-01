// Bleistift: eine Zeichnung im Skizzenbuch. Graphit für alles, Buntstift nur für Parteien, Felder und Anzeigen. Aufbau siehe doku/grafikstile.md.
import * as T from 'three';
import { lin, RAUSCH_GLATT as RAUSCH, STRICHE, tauscheShader } from './gemeinsam/grund.js';
import { macheBewuchs, sammel, O } from './gemeinsam/formen.js';
import { schrumpfe } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { mittelstrich } from './gemeinsam/strasse.js';
import { macheUfer, FLUTRAND, flutrand } from './gemeinsam/ufer.js';
import { STOFF, filter, rauschbild } from './bleistift/filter.js';
import { boden as BODEN, wellen, DUELL } from './bleistift/boden.js';
import { SEITE, schild, zeichnung, tafel, rauchbild, feuerbild } from './bleistift/bilder.js';
import { KLEID } from './bleistift/kleid.js';
import { sonderplaene, flaechenHand } from './gemeinsam/sonderplaene.js';
import { spielzeug, S as SEITENFARBE } from './indie/spielzeug.js';

export const kleid = KLEID;

tauscheShader({ bias: '1.2', sperre: 'diffuseColor.a', stoff: STOFF });

/** Ausgebeulte Kronen: Die Kugeln von macheBewuchs bekommen Knubbel, damit der Umriss wie gekritzelt läuft */
const knubbel = (bau, k) => () => {
  const g = bau(), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) { if (c.getX(i) < .6) continue; const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = k * (Math.sin(x * 5.1 + y * 2.3) + Math.sin(y * 5.7 + z * 3.1) + Math.sin(z * 5.3 - x * 2.7)); p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d); }
  return g;
};

export function macheStil(werte) {
  const { W, H, gruen, leicht, spar } = werte, einzeln = W * H === 1, zf = v => v.toFixed(3);
  const FARBE = { laub: '#f2f2f2', laub2: '#fbfbfb', licht: '#ffffff', nadel: '#dedede', nadel2: '#e8e8e8', busch: '#fbfbfb', duerr: '#c0c0c0', fels: '#f0f0f0', holz: '#b0b0b0', tot: '#b4b4b4', hut: '#c4c4c4', stiel: '#ffffff' };
  const formen = macheBewuchs({ F: FARBE, seiten: 7, kugelstufe: leicht || spar ? 1 : 2,
    laub: [[0, 3, 0, 1.55], [1.2, 2.5, .35, 1.05], [-1.2, 2.55, .3, 1.1], [.15, 2.35, 1.05, 1.05], [.2, 3.9, -.2, 1]],
    laub2: [[0, 4, 0, 1.15, 1.2], [.6, 3, .3, 1.05], [-.65, 2.9, .2, 1.05], [0, 2.6, .7, .9]] });
  for (const n of ['laubbaum', 'laubbaum2', 'busch']) formen[n] = knubbel(formen[n], n === 'busch' ? .03 : .06);
  const papier = rauschbild(), drall = { value: new T.Vector2(1, 0) };
  const g = macheGeruest('bleistift', { seite: SEITE, filter: { dann: filter(spar) }, tafeln: [papier, papier], zusatz: { drall }, lichter: ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff'], weich: leicht ? 0 : 1.8, stufen: [1.25, 1.6, 1.1], einfachAb: 3, formen, rauschen: RAUSCH }, werte);
  const { std, eigen, roh, bodenStoff, aufWeg, macheRuine, HEX, macheLaut, stil } = g, setze = (m, s) => { if (m) m.material = s; }, eigene = [];
  const wahl = L => L.slice(0, -1).reduceRight((a, f, i) => `t1==${i}?${f.toFixed(3)}:${a}`, L.at(-1).toFixed(3));

  // ---- Boden und Wasser ----
  const { merke, UFER, weg: uferWeg } = macheUfer();
  const boden = () => bodenStoff(HEX('.35') + STRICHE + BODEN({ aufWeg, mittelstrich, wahl, gruen }), { ...UFER, schlicht: ['#fbfbfb', '#eeeeee', '#e6e6e6', '#ffffff', '#dadada', '#d2d2d2', '#f4f4f4', '#f0f0f0', '#fafafa', '#eaeaea'] });
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);${STRICHE}${wellen('texture2D(ufer,p/masse+.5).r')}diffuseColor.rgb=vec3(e);gDirekt=tu+2.;`, UFER);

  // ---- Skizzenbuch: ein dickes Blatt mit Bindung an der hinteren Kante, darunter der Tisch mit Stift und Radiergummi ----
  const TISCH = -1.15, OBEN = -.2;
  function tisch([schnitt, rahmen, marken, platte]) {
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2, flatShading: false }, 'schnitt', `vec2 p=vec2(abs(vP.x)>abs(vP.z)?vP.z:vP.x,vP.y);${STRICHE}float t=-vP.y+(ns(p*vec2(1.3,.4))-.5)*.3,x=fract(p.x*5.+ns(p*1.7)*1.5),tu=ZUG(abs(x-.5)*.2,.012)*step(t,.3+.8*ns(vec2(floor(p.x*5.),3.)))*.8;tu=max(tu,ZUG(abs(t+.1),.016)*.9);diffuseColor.rgb=vec3(.9);gDirekt=tu;`));
    if (rahmen) {
      const sc = rahmen.parent; rahmen.geometry.computeBoundingBox(); const { x, z } = rahmen.geometry.boundingBox.max, b = 1.35, hinten = z + 1.5, R = [[-x - .25, -z - .25], [x + .25, -z - .25], [x + .25, hinten], [-x - .25, hinten]], F = new T.Shape(R.map(q => new T.Vector2(...q)));
      F.holes.push(new T.Path([[b - x, b - z], [b - x, z - b], [x - b, z - b], [x - b, b - z]].map(q => new T.Vector2(...q))));
      rahmen.geometry.dispose(); rahmen.geometry = new T.ExtrudeGeometry(F, { depth: OBEN - TISCH, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, TISCH, 0); eigene.push(rahmen.geometry); // Extrude legt die Form in xy, nach der Drehung liegt hinten bei -z
      const T0 = zf(OBEN - .02), loch = Math.max(8, Math.round(x * 2 / .62)), abst = x * 2 / loch;
      rahmen.material = eigen({ roughness: .2, flatShading: false }, `blatt${zf(x)},${zf(z)}`, `vec2 p=vP.xz;${STRICHE}float tu=0.,e=1.;vec2 q=abs(p)-vec2(${zf(x - b)},${zf(z - b)});float i=max(q.x,q.y),wo=(ns(p*1.4)-.5)*.05;
        if(vP.y>${T0}){tu=max(ZUG(abs(i-.17+wo),.02)*.95,ZUG(abs(i-.27-wo),.01)*.6*step(.35,ns(p*.9)));float r=ns(vec2(p.x*.7+p.y*.5,p.y*2.-p.x*.4));tu=max(tu,ZUG(abs(fract((p.x+p.y)*3.)-.5)*.24,.008)*smoothstep(.62,.75,ns(p*.45+9.))*.3);e-=.05*smoothstep(.55,.8,r);
          vec2 l=vec2((fract(p.x/${zf(abst)}+.5)-.5)*${zf(abst)},p.y+${zf(z + 1.05)});float o=length(l)-.13;e=mix(e,.12,step(o,0.));tu=max(tu,ZUG(abs(o),.018));}
        else{float y=vP.y*9.+ns(vec2(p.x+p.y,1.)*.7)*.8;tu=ZUG(abs(fract(y)-.5)*.11,.01)*step(.3,ns(vec2((p.x+p.y)*.8,floor(y)*3.)))*.75;e=.93;}
        diffuseColor.rgb=vec3(e);gDirekt=tu;`);
      // Drahtbindung: Bögen aus den Löchern um die Kante
      const D = sammel(), bogen = new T.TorusGeometry(.42, .055, 5, 12, Math.PI * 1.45).rotateZ(-Math.PI * .28).rotateY(Math.PI / 2); for (let i = 0; i <= loch; i++) { const u = (i - loch / 2) * abst; if (Math.abs(u) < x + .1) D.dazu(bogen.clone(), '#9a9aa0', O(u, OBEN - .02, -z - 1.46), false); }
      const draht = new T.Mesh(D.fertig(), std({ vertexColors: true, flatShading: false })); draht.castShadow = !leicht;
      // Stift und Radiergummi auf dem Tisch
      const S = sammel(), L = 9, q = new T.Matrix4().makeRotationY(1.32).setPosition(x + 4.6, TISCH + .42, z * .15), st = (h, f, m) => S.dazu(h, f, q.clone().multiply(m));
      st(new T.CylinderGeometry(.42, .42, L, 6, 1), '#c9c9c9', O(0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2)); st(new T.ConeGeometry(.42, 1.5, 6, 1), '#f6f6f6', O(L / 2 + .75, 0, 0, 1, 1, 1, 0, 0, -Math.PI / 2)); st(new T.ConeGeometry(.13, .46, 6, 1), '#303036', O(L / 2 + 1.29, 0, 0, 1, 1, 1, 0, 0, -Math.PI / 2)); st(new T.CylinderGeometry(.43, .43, .7, 10, 1), '#8a8a90', O(-L / 2 - .3, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2));
      S.dazu(new T.BoxGeometry(2.6, .8, 1.35), '#fbfbfb', O(-x - 3.6, TISCH + .4, z * .45, 1, 1, 1, 0, .5)); S.dazu(new T.BoxGeometry(1.5, .84, 1.4), '#a6a6ac', O(-x - 3.12, TISCH + .4, z * .45 - .26, 1, 1, 1, 0, .5));
      const zeug = new T.Mesh(S.fertig(), std({ vertexColors: true, flatShading: true })); zeug.castShadow = zeug.receiveShadow = true; sc?.add(draht, zeug); eigene.push(draht.geometry, zeug.geometry, bogen);
      // Tisch: Maserung in langen Strichen, um das Buch herum ein verwischter Schatten, nach aussen läuft die Zeichnung aus
      setze(platte, eigen({ roughness: .2, flatShading: false }, `tisch${zf(x)},${zf(z)}`, `vec2 p=vP.xz;${STRICHE}vec2 q=abs(p-vec2(.4,.3))-vec2(${zf(x + .25)},${zf(z + .8)});float d=length(max(q,0.)),nah=smoothstep(13.,2.,d+(ns(p*.35)-.5)*7.),y=p.y*.9+ns(vec2(p.x*.09,p.y*.35))*5.,n=floor(y),br=abs(fract(p.y/5.2+.3)-.5)*5.2;
        float tu=ZUG(abs(fract(y)-.5)*1.1,.018+.02*ns(p*vec2(.5,2.)))*smoothstep(.4,.55,ns(vec2(p.x*.22+n*5.,n)))*.55;tu=max(tu,ZUG(2.6-br,.03)*.85);diffuseColor.rgb=vec3(1.-.12*nah-.34*exp(-d*1.1));gDirekt=tu*nah;`));
    }
    for (const m of [rahmen, platte]) if (m) m.receiveShadow = m === platte;
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: '#2c2c33', transparent: true, opacity: .92, depthWrite: false }));
  }

  // ---- Bewuchs: Listen aus karte.js, jede Zeile ein Halm oder Stein, [4] bis [6] Grösse, [8] Farbe ----
  const gras = L => L.filter((_, i) => i % 30 === 0).map((q, i) => { q[4] *= 1.7; q[5] *= 1.6; q[8] = new T.Color(i % 3 ? '#77777c' : '#4a4a50'); return q; });
  const steine = L => L.filter((_, i) => i % 8 === 0).map(q => { q[4] *= 1.6; q[5] *= 1.4; q[8] = new T.Color('#f0f0f0'); return q; });
  const mauer = () => eigen({ flatShading: false }, 'mauer', `{float t=.97-.1*smoothstep(.5,.75,ns(vM*1.7+vP.xz));if(vColor.r>vColor.g*1.58){vec2 z=vM/vec2(.2,.1);z.x+=.5*mod(floor(z.y),2.);vec2 f=abs(fract(z)-.5),g=fwidth(z);float l=max(smoothstep(.42-g.y,.45,f.y),smoothstep(.45-g.x,.48,f.x))*min(1.,.4/max(g.x,g.y));t=.84-.5*l*step(.38,ns(vM*6.));}diffuseColor.rgb=vec3(t);}`, { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });
  const ruine = macheRuine(mauer, { farben: { rost: 'vec3(.66)', dunkel: 'vec3(.16)', kran: 'vec3(.9)', stahl: 'vec3(.74)' }, schnitt: 'vec3(1.)' });

  // ---- Nebel, letzte bekannte Position, Flächen ----
  const flaeche = (code, o = {}) => roh(code, { transparent: true, depthWrite: false, side: T.DoubleSide, ...o });
  const schleier = () => flaeche(`vec2 p=vO.xz;float n=ns(p*.6)*.6+ns(p*1.9)*.4;gl_FragColor=vec4(vec3(mix(.52,.34,wert)-.14*n),.74);gKante=vec4(0.);`);
  const geist = () => std({ color: '#ffffff' });
  const flut = () => flutrand(flaeche(`vec2 p=vO.xz;${STRICHE}${FLUTRAND}${wellen('ab')}gKante=vec4(.5,.5,.0165,tu);gl_FragColor=vec4(vec3(e),1.);`, { transparent: false }));
  const BUNT = { '#ffe08a': '#e8a21c', '#ffc25a': '#e8921c', '#8fe0ff': '#2a8fd0', '#3fa9ff': '#2a78d8', '#ff6a4a': '#d23a2c', '#c9c4ba': '#5a5a62', '#d8d0c0': '#5a5a62', ...SEITE };
  /** Stoffe, die sonst aus dem Code kommen. Nichts zurückgeben heisst: der gewohnte bleibt */
  const stoff = (was, normal, w) => {
    if (was === 'damm') return std({ color: '#e6e6e6' }); if (was === 'mine') return std({ color: '#6a6a70' }); if (was === 'stahl') return std({ color: '#a8a8ae' }); if (was === 'truemmer') return std({ color: '#7a7a80' });
    if (was === 'wrack') { normal.color.set('#9a9a9a'); return normal; }
    if (was === 'flut') return flut();
    if (was === 'geschoss') { normal.color.set(w === 'strahl' ? '#d23a2c' : '#26262c'); return normal; }
    if (was === 'feld') normal.opacity = Math.min(.5, normal.opacity * 1.5);
    if (BUNT[w] && 'color' in normal) normal.color.set(BUNT[w]);
  };

  /** Der Hafen steht sonst als dunkler Klotz da. Einheiten, Bauten und Sprengkopf kommen aus den Modelldateien, nur er hat keine */
  const GRAU = { D: '#8a8a90', D2: '#a8a8ae', M: '#d0d0d0', H: '#ffffff', GLAS: '#c4c4c4', GELB: '#ececec', ROT: '#dcdcdc', GR: '#dcdcdc', GR2: '#c4c4c4', HOLZ: '#b0b0b0', BLUETE: '#ffffff', BETON: '#f0f0f0', DACH: '#b4b4b4' };
  let hafenNetz = null;
  const form = was => { if (was !== 'hafen') return null; if (!hafenNetz) { const b = spielzeug(); sonderplaene(flaechenHand((k, ...a) => k.kugel(...a), GRAU.GELB), SEITENFARBE, GRAU).FORMEN.hafen(b); eigene.push(hafenNetz = b.netz()); } return new T.Mesh(hafenNetz, std({ vertexColors: true, flatShading: false })); };

  // ---- Wirkungen ----
  const rauch = rauchbild(), blitz = feuerbild(41, 13, null), treffer = feuerbild(7, 16, '#d23a2c'), laut = macheLaut(treffer);
  const wirkung = schrumpfe({ tone: c => c.set('#ffffff') });
  /** Eigene Uniform ta (Verlauf 0 bis 1) für die beiden Himmelswaffen */
  const mitVerlauf = (m, t, mehr = {}) => { m.uniforms = { ...m.uniforms, ta: t, ...mehr }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', `uniform float ta;${mehr.fa ? 'uniform vec3 fa;' : ''}varying vec3 vO;`); return m; };
  /** Satellit: Ein Kreis zieht sich zweimal um das Ziel, dazu Fadenkreuz und Buntstift in der Farbe des Einsatzes */
  async function satellit(sc, ort, { farbe, dauer }) {
    const t = { value: 0 }, m = new T.Mesh(new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), mitVerlauf(flaeche(`vec2 p=vO.xz;float n=ns(p*1.7)-.5,r=length(p),R=.3+3.1*sqrt(ta),w=atan(p.y,p.x)/6.2832+.5,b=.03+.045*ns(vec2(w*24.,2.));
      float l=smoothstep(b+.03,b,abs(r+n*.16-R))+.75*smoothstep(b*.6+.03,b*.6,abs(r-n*.3-R*.97))*step(w,ta*1.7);l+=.8*smoothstep(b+.02,b,abs(r+n*.2-R*.55))*step(1.-w,ta*1.5);l+=step(min(abs(p.x+n*.06),abs(p.y+n*.06)),.028)*step(R*.72,r)*step(r,R*1.12);l=clamp(l,0.,1.);
      float s=step(.74,fract((p.x-p.y)*2.6+n*.4))*step(r,R);gl_FragColor=vec4(mix(fa,vec3(.03,.03,.04),l*.88),max(s,l)*(1.-smoothstep(.75,1.,ta)));gKante=vec4(0.,0.,0.,gl_FragColor.a);`.replace(/\n/g, ''), { depthTest: false }), t, { fa: { value: new T.Color(farbe === '#ff7050' ? '#d23a2c' : farbe === '#8fe0ff' ? '#2a78d8' : farbe === '#d890e0' ? '#8a4ab0' : '#2f9a50') } }));
    m.position.copy(ort); m.position.y += .25; m.renderOrder = 4; sc.add(m); await dauer(1100, x => { t.value = x; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose();
  }
  /** Orbitalschlag: ein ausradierter Lichtstreifen zwischen Strichbündeln */
  function orbital(sc, ort) {
    const t = { value: 1 }, m = new T.Mesh(new T.CylinderGeometry(.75, .75, 40, 20, 1, true), mitVerlauf(roh(`float s=abs(vK),x=vK*7.,z=ns(vec2(vO.y*.35+zeit*7.,floor(x+.5)*3.7)),l=smoothstep(.2,.08,abs(fract(x+.5)-.5+(ns(vec2(vO.y*1.3+zeit*4.,x))-.5)*.25))*smoothstep(.34,.6,s)*step(.36,z);
      l=max(l,smoothstep(.9,.96,s)*step(.3,ns(vec2(vO.y*.9+zeit*6.,2.))));vec3 e=mix(vec3(1.),mix(${lin('#e88a2a')},${lin('#d23a2c')},s),smoothstep(.45,.8,s)*step(.5,ns(vec2(vO.y*.6+zeit*5.,floor(x*1.6)*2.)))*.85);e=mix(e,vec3(.02,.02,.03),l);if(ns(vec2(vO.y*2.+zeit*4.,vK*4.+9.))>ta*1.2)discard;gKante=vec4(0.,0.,0.,1.);gl_FragColor=vec4(e,1.);`, { side: T.FrontSide }), t));
    m.material.vertexShader = 'varying vec3 vO;varying float vK;void main(){vO=position;vK=(normalMatrix*normal).x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; m.material.fragmentShader = m.material.fragmentShader.replace('varying vec3 vO;', 'varying float vK;varying vec3 vO;');
    m.position.copy(ort); m.position.y += 20; sc.add(m);
    return { auf(x) { m.scale.set(.12 + x * .9, 1, .12 + x * .9); }, ab(x) { t.value = 1 - x; m.scale.x = m.scale.z = 1.02 - x * .5; }, weg() { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } };
  }

  // ---- Zweikampf und Einzelansicht ----
  const duellBoden = feld => { const hart = 'RPTGH'.includes(feld), ton = { V: .82, W: .9, P: .86, R: .92, '~': .94 }[feld] ?? 1;
    return eigen({ roughness: .2, side: T.DoubleSide, flatShading: false }, `duell${feld}${einzeln}${gruen}`, `vec2 p=vec2(vP.x,-vP.y);${STRICHE}${hart || feld === '~' ? '' : 'p.y*=.42;p.x-=p.y*.12;'}float tu=0.,e=${ton.toFixed(2)};${feld === '~' ? `p*=.8;${wellen('9.').replace('float be', 'float te=e;float be').replace(',tu=0.,e=mix', ';e=te*mix')}` : hart ? DUELL.steine('1.1', '.4') + DUELL.punkte('2.3', '.2', 0) : feld === 'S' ? DUELL.punkte('2.2', '.5', 0) : feld === 'V' ? DUELL.punkte('1.3', '.6', 1) : DUELL.halme(einzeln ? '2.2' : '1.75', '.4')}
      tu*=smoothstep(22.,7.,vP.y);e-=.1*smoothstep(.55,.75,ns(p*vec2(.16,.5)+3.));diffuseColor.rgb=vec3(e);gDirekt=tu${feld === '~' ? '+2.' : ''};`); };
  /** Himmel hinter jeder Hälfte: zwei Hügelketten, Wolken als Kringel, leicht schraffiert; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(`float y=vO.y+7.;vec2 q=vO.xy;float t=1.,st=0.;${einzeln ? 't=1.-.1*smoothstep(.4,.7,ns(q*.25));' : `
      float n=ns(vec2(q.x*.15+${o},y*.42))*.66+ns(vec2(q.x*.55+${o},y*1.2))*.34;if(y>2.8){st=(1.-smoothstep(.8,2.2,abs(n-.6)/fwidth(n)))*.6*smoothstep(.3,.5,ns(q*.6));t=n>.6?1.:.93-.12*smoothstep(4.,12.,y);t-=.16*smoothstep(.6,.72,n)*smoothstep(.62,.5,ns(vec2(q.x*.15+${o},(y+1.1)*.42)));}
      for(int i=0;i<2;i++){float a=float(i),h=2.4-1.2*a+(2.-a*.8)*ns(vec2(q.x*(.16+.1*a)+${o}+a*9.,1.))+.35*ns(vec2(q.x*1.2,a));if(y<h){t=mix(.86,.72,a)+.16*smoothstep(0.,1.6,h-y);st=0.;}st=max(st,(1.-smoothstep(.03,.075,abs(y-h)))*(.55+.4*ns(q*2.)));}`}gKante=vec4(.5,.5,0.,st);gl_FragColor=vec4(vec3(t),1.);`));
    m.position.set(0, 7, -29); sc.add(m);
  }
  let podest = null;
  /** Wimpel der Einzelansicht: Winkel in Buntstift auf hellem Tuch, sonst gingen sie im Graphit unter */
  function wimpel(m) {
    const c = m.material.map.image, g = c.getContext('2d'), D = g.getImageData(0, 0, c.width, c.height), d = D.data; for (let i = 0; i < d.length; i += 4) { const t = Math.min(1, Math.max(0, (d[i] - 43) / 212)); d[i] = 251 - 29 * t; d[i + 1] = 249 - 119 * t; d[i + 2] = 242 - 230 * t; }
    g.putImageData(D, 0, 0); m.material.map.needsUpdate = true; const alt = m.material; m.material = new T.MeshBasicMaterial({ map: alt.map, side: T.DoubleSide }); alt.dispose();
  }

  return {
    ...stil, boden, wasser, tisch, merke, gras, steine, mauer, ruine, schleier, geist, stoff, wirkung, laut, rauch, blitz, satellit, orbital, duellBoden, himmel, schild, zeichnung, tafel, form, grasStoff: () => new T.MeshBasicMaterial({ side: T.DoubleSide }),
    raster: [0x26262c, .28], sockel: '#fbfbfb', vitrine({ dreh }) { podest = dreh; },
    male(...a) {
      if (podest) { drall.value.set(Math.cos(podest.rotation.y), Math.sin(podest.rotation.y)); const t = podest.children.find(m => m.geometry?.type === 'PlaneGeometry' && m.material.isMeshStandardMaterial && m.material.map); if (t) wimpel(t); }
      stil.male(...a);
    },
    weg() { stil.weg(); uferWeg(); for (const f of eigene) f.dispose(); for (const t of [papier, rauch, blitz, treffer]) t.dispose(); },
  };
}
