// Pixel Art: grobe Punkte, wenige kräftige Farben, gekachelter Boden, Umriss von genau einem Punkt. Aufbau siehe doku/grafikstile.md.
// Gegen Flimmern: Das Raster hängt an der Kamera, Figuren und Bäume sitzen auf ganzen Punkten (einrasten), Bodenzeichen auch (must, reih).
import * as T from 'three';
import { lin, zufall, RAUSCH_GLATT, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { macheBewuchs } from './gemeinsam/formen.js';
import { KOPF, GAMMA, vergroessern } from './gemeinsam/filter.js';
import { splitter } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { imStrich } from './gemeinsam/strasse.js';
import { macheUfer, flutrand, FLUTRAND } from './gemeinsam/ufer.js';
import { TAFEL } from './gemeinsam/tafel.js';
import { MUSTER } from './gemeinsam/muster.js';
import { F, farbtabelle } from './pixel/farben.js';
import { NR, REIH, bild } from './pixel/muster.js';
import { SEITE, schild, zeichnung, tafel } from './pixel/schilder.js';
import { KLEID } from './pixel/kleid.js';

export const kleid = KLEID;

const reihe = (n, L) => `const vec3 ${n}[${L.length}]=vec3[${L.length}](${L.map(lin).join()});`;
const TI = reihe('Ti', F.tinte), SA = reihe('Sa', F.sand), GR = reihe('Gr', F.gras), LI = reihe('Li', F.lila), WA = reihe('Wa', F.wasser);

// ---- Lichtrechnung: Figuren nehmen ihre Farbe direkt aus der Reihe der Seite, alles andere bekommt vier Stufen ----
tauscheShader({ bias: '(rast.x > 0. ? 1. : 2.4)', einrasten: true, stoff: stoffBild(`float sonne=step(.3,gLicht);
      if(boden)licht=mix(gDirekt>.3?vec3(.6,.64,.8):dunkel,vec3(1.),sonne);
      else if(figur){
        ${reihe('BL', F.blau)}${reihe('RO', F.rot)}${reihe('MI', F.minze)}${TI}const vec3 SR=${lin(F.rot[2])},SB=${lin(F.blau[2])},SM=${lin(F.minze[1])};
        #ifdef USE_MAP
        h=clamp(.4+.3*log2(max(h,.02)/max(.02,pow(dot(textureLod(map,vMapUv,12.).rgb,vec3(.3,.55,.15)),.45))),0.,1.);
        #endif
        float v=.02+h*.42+sonne*(.2+.12*clamp(gLicht,0.,1.))+(oben>.55?.2:oben<-.15?-.12:0.);int s=int(clamp(floor(v*5.),0.,4.));
        bool rot=diffuse.r>diffuse.b*1.3&&diffuse.r>diffuse.g,blau=diffuse.b>diffuse.g*1.25,seite=distance(diffuse,rot?SR:blau?SB:SM)<.03;
        if(seite)a=rot?RO[s]:blau?BL[s]:MI[s];else if(bild){a=Ti[int(clamp(floor(h*3.+sonne*1.6),0.,4.))];bunt=0.;}else a*=.45+.75*sonne;
        if(seite&&bild&&h<.16)a=Ti[sonne>.5?2:1];a=mix(a,satt*(.55+.45*sonne),step(.6,bunt)); }
      #ifdef USE_MAP
      else if(roughness>.85&&roughness<.95){a=textureLod(map,vMapUv,1.).r>.3?${lin(F.feuer[1])}:${lin(F.tinte[0])};licht=vec3(1.);} // Wimpel mit dem Rang
      #endif
      else{
        if(bild)a=pow(a,vec3(.62))*1.2;float v=sonne*.45+clamp(gLicht,0.,1.)*.2+oben*.16+.1;
        a*=v<.2?vec3(.24,.3,.46):v<.45?vec3(.5,.56,.7):v<.78?vec3(1.):vec3(1.75,1.7,1.35); }`) });

// ---- Bildfilter: Umriss von einem Punkt, dann auf die Farbtafel ----
const ERST = KOPF + GAMMA + TAFEL + `void main(){vec4 k0=texture2D(tK,vUv);float d0=ld(vUv),aussen=0.,innen=0.;vec3 f=texture2D(tF,vUv).rgb,rand=vec3(0.);
  for(int i=0;i<4;i++){vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,-1):vec2(0,1),u=vUv+o*px;vec4 k=texture2D(tK,u);float d=ld(u);bool fremd=abs(k.b-k0.b)>.012;
    if(k.b>.05&&fremd&&d<d0+.12&&k.a<.4){if(k.b>aussen)rand=texture2D(tF,u).rgb;aussen=max(aussen,k.b);}if(k0.b>.05&&!fremd&&d<d0-(k0.b>.55?.34:.6))innen=1.;}
  if(aussen>0.&&k0.a<.6)f=aussen>.55?${lin(F.tinte[0])}:rand.g>max(rand.r,rand.b)*1.15?${lin(F.gras[0])}:${lin(F.tinte[1])};else if(innen>0.)f*=k0.b>.55?.25:.4;
  gl_FragColor=vec4(tafel(srgb(f),step(.5,wert)),1.);}`;

export function macheStil(werte) {
  const { W, H, S3, gruen, leicht, spar } = werte, einzeln = W * H === 1, zf = v => v.toFixed(4), setze = (m, s) => { if (m) m.material = s; };
  const eigene = [], merkeDir = o => { eigene.push(o); return o; }, farben = merkeDir(farbtabelle()), muster = { value: merkeDir(bild()) };
  const FARBE = { laub: F.gras[2], laub2: '#38963f', licht: F.gras[4], nadel: F.gras[1], nadel2: '#267049', busch: F.gras[2], duerr: F.sand[3], fels: F.tinte[3], holz: F.sand[1], tot: F.sand[2], hut: F.lila[2], stiel: F.sand[5] };
  const g = macheGeruest('pixel', {
    seite: SEITE, filter: { erst: ERST, dann: vergroessern(false) }, tafeln: [farben, farben], lichter: ['#ffffff', '#8c94cc', '#ffffff', '#8c94cc', F.tinte[0]], rauschen: RAUSCH_GLATT, einrasten: true,
    // Rund 400 Punkte im Mittel der Bildseiten: am Schreibtisch drei CSS-Punkte je Rasterpunkt, auf dem Handy knapp anderthalb. Die Einzelansicht ist klein und nimmt zwei
    raster: (c, p) => Math.max(1, Math.round(einzeln ? p * 2 : Math.sqrt(c.width * c.height) / 400)),
    formen: macheBewuchs({ F: FARBE, kugelstufe: leicht || spar ? 1 : 2, felsstufe: 1,
      laub: [[0, 3, 0, 1.55], [1.2, 2.5, .35, 1.05], [-1.2, 2.55, .3, 1.1], [.15, 2.35, 1.05, 1.05], [-.45, 3.75, .25, .85]],
      laub2: [[0, 4, 0, 1.15, 1.2], [.6, 3, .3, 1.05], [-.65, 2.9, .2, 1.05], [-.3, 4.5, .3, .65]] }),
  }, werte), { std, eigen, roh, bodenStoff, aufWeg, macheRuine, HEX, stil } = g;
  /** Stoff mit Bodenzeichen. Die Funktionen stehen vor main, hinter dem Rauschen */
  const mit = (m, u = {}, kopf = '') => { const vor = m.onBeforeCompile; m.onBeforeCompile = s => { vor(s); Object.assign(s.uniforms, { muster }, u); s.fragmentShader = s.fragmentShader.replace('void main() {', kopf + MUSTER + REIH + 'void main() {'); }; return m; };
  const rohMit = (f, o, u = {}, kopf = '') => { const m = roh(f, o); m.uniforms = { ...m.uniforms, muster, anker: g.anker, ...u }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', kopf + 'varying vec3 vO;').replace('void main(){', MUSTER + REIH + 'void main(){'); return m; };

  // ---- Boden: je Art drei Töne [dunkel, Grund, hell] in grossen ruhigen Flecken, darauf Zeichen im festen Verband ----
  // Reihenfolge der Arten: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer
  const [t, w] = [F.tinte, F.gras], s = F.sand, WIESE = gruen ? [w[2], w[3], w[4]] : [s[3], '#e6b85e', s[4]], WALD = gruen ? [w[1], w[2], '#46a243'] : ['#4c8a3c', '#7aa644', '#a6bf52'];
  const TON = [WIESE, WALD, [t[2], t[3], t[4]], [s[4], '#fae093', s[5]], [F.lila[0], F.lila[1], '#8a48c0'], [s[4], s[5], s[5]], [s[2], '#c98146', s[3]], [t[2], '#a5abbc', t[4]], [t[1], '#4b4d66', t[2]], [s[1], '#8c5239', s[2]]].flat();
  const KANTE = 'const float PLATTE=2.;vec2 qx=dFdx(p),qy=dFdy(p);';
  /** Abstand zu einer Linie in Rasterpunkten; n ist die Richtung quer dazu */
  const PUNKTE = (d, n) => `(${d}/max(1e-5,max(abs(dot(${n},qx)),abs(dot(${n},qy)))))`;
  /** Bild einer Geländeart t1 am Ort p: setzt e. Gebraucht werden s, y, m1, nf und steil */
  const ARTCODE = `${reihe('A', TON)}${TI}${SA}${GR}${LI}float n=ns(p*.55+20.)*.7+ns(p*1.7+7.)*.3;int k=0,st=n<.3?0:n<.63?1:2;vec3 e=A[t1*3+st];
    if(t1==0){k=reih(p,y,s,${NR.strich},3.);if(k>0)e=A[st==0?1:0];k=must(p,y,s,${NR.gras},${gruen ? '.42' : '.3'},29.);if(k>0)e=${gruen ? 'k==2?Gr[2]:Gr[5]' : 'k==2?Gr[2]:Gr[4]'};
      k=must(p,y,s,${NR.blume},${gruen ? '.1' : '.03'},51.);if(k>0)e=k==1?Gr[2]:k==4?${lin(F.feuer[1])}:hs(floor(p/s)+3.)>.45?Ti[5]:${lin(gruen ? F.lila[3] : F.rot[3])};}
    else if(t1==1){k=reih(p,y,s,${NR.blatt},5.);if(k>0)e=k==1?A[3]:k==2?A[4]:A[5];}
    else if(t1==2){float l=dot(nf*sign(nf.y),normalize(vec3(-.45,.75,.35))),q=l*2.1+1.55+(ns(vec2(p.x*1.1+p.y*.6,vP.y*1.6))-.5)*1.7;gDirekt=.35;e=Ti[int(clamp(floor(q),2.,4.))];if(steil<.16){k=must(p,y,s,${NR.riss},.5,5.);if(k>0)e=Ti[2];}}
    else if(t1==3){k=reih(p,y,s,${NR.duene},5.);if(k>0)e=k==3?Sa[5]:Sa[3];k=must(p,y,s,${NR.stein},.07,25.);if(k>0)e=Sa[k==1?1:k==2?2:3];}
    else if(t1==4){k=reih(p,y,s,${NR.blase},3.);if(k>0)e=k==2?Li[2]:k==3?Li[3]:Ti[5];float ad=abs(ns(p*1.1+3.)-.5);if(ad<.05)e=ad<.028?Gr[5]:Gr[4];}
    else if(t1==6){k=reih(p,y,s,${NR.strich},3.);if(k>0)e=Sa[1];k=must(p,y,s,${NR.stein},.2,13.);if(k>0)e=Ti[k+1];vec2 r=p-m1;float w=max(abs(r.x)*.866+abs(r.y)*.5,abs(r.x));w=max(w,abs(r.y)*.8);if(w>.58&&w<.66)e=fract((p.x+p.y)*2.6)<.5?${lin(F.feuer[1])}:Ti[1];}
    else if(t1==7){vec2 z=floor(p*PLATTE),f=abs(fract(p*PLATTE)-.5);e=mod(z.x+z.y,2.)<.5?A[21]:A[23];if(hs(z)>.8)e=A[22];if(${PUNKTE('(.5-f.x)/PLATTE', 'vec2(1.,0.)')}<.5||${PUNKTE('(.5-f.y)/PLATTE', 'vec2(0.,1.)')}<.5)e=Ti[1];k=must(p,y,s,${NR.riss},.3,5.);if(k>0)e=Ti[1];}
    else if(t1==8){e=A[25];k=reih(p,y,s,${NR.strich},9.);if(k>0)e=Ti[1];vec2 r=p-m1;if(abs(r.y)<.045&&abs(abs(r.x)-.43)<.21)e=${lin(F.feuer[1])};if(abs(abs(r.y)-.52)<.035)e=Ti[4];}
    else if(t1==9){k=reih(p,y,s,${NR.ziegel},5.);if(k>0)e=k==2?Sa[1]:Sa[3];k=must(p,y,s,${NR.stein},.4,15.);if(k>0)e=Ti[k+1];}`;
  const WEITE = '13.';
  const BODEN = () => HEX('.4').replace('vec2 p=vP.xz', 'vec2 gn=vec2(1.,0.),p=vP.xz').replace('gitter=min(gitter,abs(d));', 'if(abs(d)<gitter){gitter=abs(d);gn=(m-m1)/l;}') + `${KANTE}
    float s=exp2(ceil(log2(${WEITE}*pkt))),y=vP.y;${ARTCODE}
    if((t1==5||t2==5)&&vP.y<.34)e=vP.y<.2?Sa[3]:vP.y<.27?Sa[4]:Sa[5];
    else if(t1!=t2&&t2!=5&&grenze<max(.05,pkt))e=A[t1*3]*.6;
    ${aufWeg(`if(g.x<=0.){e=A[g.z>.6?24:25];k=reih(p,y,s,${NR.strich},9.);if(k>0)e=Ti[1];if(${imStrich('g', 'max(.04,pkt*.75)')})e=${lin(F.feuer[1])};if(g.x>-max(.045,pkt*1.05))e=Ti[4];}else if(g.x<max(.05,pkt*1.05))e=A[t1*3]*.55;`)}
    if(${PUNKTE('gitter', 'gn')}<.5)e*=vec3(.5,.55,.62);
    if(aus>0.)e*=vec3(.36,.4,.55);
    diffuseColor.rgb=e;`;
  const boden = () => mit(bodenStoff(BODEN(), { schlicht: TON.filter((_, i) => i % 3 === 1) }));

  // ---- Wasser: Farbstufen nach dem Abstand zum Ufer, Schaum in zwei Bildern, Wellen im festen Verband ----
  const MX = zf((W - .5) / 2), MZ = zf((H - 1) / 2);
  /** Nächster Feldrand: gitter Abstand, gn Richtung */
  const NETZ = `float gitter=9.;vec2 gn=vec2(1.,0.),m1=vec2(0.);{float r0=floor(p.y/1.5+${MZ}+.5),b1=99.;for(int j=0;j<2;j++)for(float r=r0-1.;r<=r0+1.;r++){float o=mod(r,2.)*.5,c0=floor(p.x/${S3}+${MX}-o+.5);for(float c=c0-1.;c<=c0+1.;c++){vec2 m=vec2((c+o-${MX})*${S3},(r-${MZ})*1.5);if(j==0){float d=distance(m,p);if(d<b1){b1=d;m1=m;}}else{float l=distance(m,m1);if(l>.1){float d=abs(dot((m+m1)*.5-p,(m-m1)/l));if(d<gitter){gitter=d;gn=(m-m1)/l;}}}}}}`;
  const { merke, UFER, weg: uferWeg } = macheUfer();
  const WASSER = tief => `${KANTE}${WA}float s=exp2(ceil(log2(${WEITE}*pkt))),takt=floor(zeit*1.6),z2=mod(takt,2.),d=${tief}+(ns(p*2.2)-.5)*.14;
    vec3 e=d<.09+.05*z2?Wa[4]:d<.3?Wa[3]:d<.62?Wa[2]:Wa[1];if(d>=.62&&ns(p*.5+3.)>.5)e=Wa[0];
    if(d>.3){int k=reih(p,yW,s,${NR.welle},3.+floor(takt*.5));if(k>0)e=k==3?Wa[2]:e;if(k==3&&d<.62)e=Wa[3];k=must(p,yW,s,${NR.glanz},.12,40.+mod(takt,5.));if(k>0)e=Wa[4];}
    ${NETZ}if(${PUNKTE('gitter', 'gn')}<.5&&d>.14)e*=vec3(.62,.66,.74);diffuseColor.rgb=e;`;
  const wasser = () => mit(eigen({ roughness: .2 }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);float yW=.13;${WASSER('texture2D(ufer,p/masse+.5).r')}`), UFER.uniforms, UFER.kopf);

  // ---- Tisch: Schnittkante mit Grasnarbe und Erde, Holzrahmen, Schachbrett ----
  const NORMALE = 'vec3 nf=normalize(cross(dFdx(vP),dFdy(vP)));';
  function tisch([schnitt, rahmen, marken, platte]) {
    setze(schnitt, mit(eigen({ side: T.DoubleSide, roughness: .2 }, 'schnitt', `{${SA}float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x,t=-vP.y+floor(ns(vec2(u*2.3,1.))*4.)*.07-.1;vec2 z=floor(vec2(u*4.+.5*mod(floor(vP.y*7.),2.),vP.y*7.));vec3 e=t<.12?${lin(WIESE[1])}:t<.2?${lin(WIESE[0])}:t<.62?Sa[2]:Sa[1];if(t>.2&&hs(z)>.82)e=t<.62?Sa[3]:Sa[2];diffuseColor.rgb=e;}`)));
    setze(rahmen, mit(eigen({ roughness: .2 }, 'rahmen', `{${SA}${NORMALE}vec2 q=vP.xz;bool laengs=abs(q.x)/${zf(W * S3 / 2)}>abs(q.y)/${zf(H * .75)};float u=laengs?q.y:q.x,l=abs(nf.y)>.9?ns(vec2(u*.7,(laengs?q.x:q.y)*5.)):.5;vec3 e=l>.62?Sa[3]:l<.32?Sa[1]:Sa[2];if(abs(nf.y)<.9)e=nf.y>.3?Sa[3]:Sa[1];diffuseColor.rgb=e;}`)));
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: F.sand[5], transparent: true, opacity: 1, alphaTest: .22, depthWrite: false }));
    setze(platte, eigen({ roughness: .2 }, 'tisch', `{vec2 q=mat2(.7071,.7071,-.7071,.7071)*vP.xz*.55,g=mod(floor(q),2.),f=abs(fract(q)-.5);vec3 e=abs(g.x-g.y)>.5?${lin('#23223a')}:${lin(F.tinte[1])};if(max(f.x,f.y)<.2&&max(f.x,f.y)>.14)e=abs(g.x-g.y)>.5?${lin(F.tinte[1])}:${lin('#23223a')};diffuseColor.rgb=e;}`));
  }

  // ---- Bewuchs und Mauern ----
  const nichts = () => []; // Halme und Kiesel stecken als Zeichen im Boden
  const mauer = () => mit(eigen({}, 'mauer', `{${TI}${SA}vec3 c=vColor.rgb;bool zi=c.r>c.g*1.58;if(zi){vec2 z=vM/vec2(.24,.13);z.x+=.5*mod(floor(z.y),2.);vec2 f=fract(z);c=hs(floor(z)+3.)>.7?Sa[3]:Sa[2];if(fwidth(z.y)<.55&&(f.y<fwidth(z.y)||f.x<fwidth(z.x)))c=Sa[1];}else c=ns(vM*2.5+vP.xz)>.62?Ti[2]:Ti[3];diffuseColor.rgb=c;}`,
    { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' }));

  const ruine = macheRuine(mauer, { farben: { putz: `(ns(vM*2.5+vP.xz)>.62?${lin(F.tinte[3])}:${lin(F.tinte[4])})`, rost: lin(F.sand[1]), dunkel: lin(F.tinte[1]), kran: lin(F.feuer[1]), stahl: lin(F.tinte[2]) }, schnitt: lin(F.tinte[5]) });

  /** Das Bild der Ruine zerfiele in Krümel: sie bekommt eine Ziegelfarbe. Kein eigener Shader, denn der Zweikampf kopiert den Stoff */
  let schutt = null; const lade = async (n, ...r) => { const q = await stil.lade(n, ...r); if (n === 'ruine') { schutt ??= merkeDir(std({ color: F.sand[2] })); q.scene.traverse(m => { if (m.isMesh) m.material = schutt; }); } return q; };

  // ---- Nebel, letzte bekannte Position ----
  const schleier = () => rohMit(`vec2 p=vO.xz;float n=ns(p*.4+vec2(floor(zeit*2.)*.02,3.))*.7+ns(p*1.1+9.)*.3;gl_FragColor=vec4(n>.52?${lin('#2a3560')}:${lin(F.blau[0])},.76);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => std({ color: F.tinte[4] });

  // ---- Eigene Stoffe ----
  const stoff = (was, normal, wert) => {
    if (was === 'damm') return mit(eigen({ roughness: .2 }, 'damm', `{${TI}${NORMALE}float u=abs(nf.x)>.7?vP.z:vP.x;vec2 q=vec2(u*1.3,vP.y*2.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);vec3 e=hs(floor(q))>.7?Ti[4]:Ti[3];if(abs(nf.y)<.6&&(f.x<fwidth(q.x)||f.y<fwidth(q.y)))e=Ti[2];if(abs(nf.y)>.8)e=Ti[5];diffuseColor.rgb=e;}`));
    if (was === 'truemmer') return std({ color: F.sand[1] });
    if (was === 'mine') return std({ color: F.tinte[2] });
    if (was === 'stahl') return std({ color: F.sand[2] });
    if (was === 'flut') return flutrand(rohMit(`vec4 diffuseColor=vec4(1.);vec2 p=vO.xz;float yW=vO.y;${FLUTRAND}${WASSER('ab')}gl_FragColor=diffuseColor;gKante=vec4(0.);`, { side: T.DoubleSide }));
    if (SEITE[wert] && 'color' in normal) normal.color.set({ '#5aa0f2': F.blau[3], '#f0553c': F.rot[3], '#5fd0a8': F.minze[2] }[wert]);
  };

  // ---- Wirkungen als Bildfolge: Stern, Feuerball, Rauchballen. Je Rasterpunkt gerechnet, damit auch grosse auf dem Raster sitzen ----
  const leer = merkeDir(new T.DataTexture(new Uint8Array(4), 1, 1)); leer.needsUpdate = true;
  /** Haufen aus wenigen Ballen mit dunklem Rand; R von hell nach dunkel. stern: erst zwei Bilder lang ein gezackter Blitz */
  const wolke = (R, saat, bilder, stern) => {
    const rn = zufall(saat), n = 8, K = Array.from({ length: n }, (_, i) => { const v = i / (n - 1) * 6.283 + rn() * .5; return `vec4(${[i ? Math.cos(v) * .36 : 0, i ? Math.sin(v) * .3 : .02, i ? .17 + rn() * .1 : .33, rn()].map(zf)})`; });
    return `const vec4 K[${n}]=vec4[${n}](${K});${reihe('C', R)}vec2 x=vO.xy*1.8;float bi=floor(ta*${bilder}.),t=bi/${bilder}.;gKante=vec4(.5,.5,0.,1.);
      ${stern ? `if(bi<2.){float w=atan(x.y,x.x),r=length(x),g=(bi<1.?.42:.7)*(.62+.38*cos(w*8.+bi));if(r>g)discard;gl_FragColor=vec4(r>g*.92?${lin(F.tinte[0])}:r>g*.72?C[2]:r>g*.45?C[1]:C[0],1.);return;}` : ''}
      float v=-1.,l=0.,q=sqrt(t),rd=length(vec2(dFdx(x.x),dFdy(x.x)))*1.3;for(int i=0;i<${n};i++){vec2 d=x-K[i].xy*(.5+.75*q)-vec2(0.,t*.1);float r=K[i].z*(.65+.6*q)*clamp(2.1+K[i].w*.7-t*2.6,0.,1.);if(r<.03)continue;float w=1.-length(d)/r;if(w*r>v){v=w*r;l=(d.y*.8-d.x*.55)/r;}}
      if(v<=0.)discard;float f=${stern ? 't*4.6-l*1.4-v*2.2' : '1.3-l*1.8'};gl_FragColor=vec4(v<rd?${lin(F.tinte[0])}:C[int(clamp(floor(f),0.,${R.length - 1}.))]*fa,1.);`;
  };
  const GLUT = wolke([F.feuer[0], F.feuer[1], F.feuer[2], F.feuer[3], F.rot[1], F.tinte[1]], 77, 8, true), DUNST = wolke([F.tinte[5], F.tinte[4], F.tinte[3]], 5, 7, false);
  /** Stoff einer Wolke. Sprites mit eigenem Shader müssen sich selbst zur Kamera drehen */
  const wolkenStoff = (hell, o) => { const m = rohMit(hell ? GLUT : DUNST, { transparent: true, depthWrite: false, ...o }, { ta: { value: 0 }, fa: { value: new T.Color('#fff') } }, 'uniform float ta;uniform vec3 fa;'); m.vertexShader = 'varying vec3 vO;void main(){vO=position;gl_Position=projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy*1.8*length(modelMatrix[0].xyz),0.,0.));}'; return m; };
  const weiss = new T.Color(1, 1, 1), wirkung = (o, t, gr, hell) => {
    if (!o.userData.f) { o.userData.f = true; const alt = o.material, m = o.material = wolkenStoff(hell, { depthTest: alt.depthTest }); if (!hell) m.uniforms.fa.value.copy(alt.color).lerp(weiss, .6); alt.dispose(); }
    o.material.uniforms.ta.value = Math.min(.999, t); o.scale.setScalar(gr * 1.15);
  };
  const brocken = merkeDir(new T.BoxGeometry(.11, .11, .11)), funken = (S, ort, n, kraft, saat) => splitter(S, ort, n, kraft, { form: brocken, stoff: new T.MeshBasicMaterial({ toneMapped: false }), farben: [...F.feuer, F.tinte[1]], saat });
  /** Grosser Treffer: Stern, Feuerball, dazu fliegen Funken */
  async function laut(S, ort, waffe, dauer, gr = 1) {
    const s = funken(S, new T.Vector3(ort.x, ort.y - 1.2, ort.z), leicht || spar ? 10 : 18, gr * .9), o = new T.Sprite(wolkenStoff(true, { depthTest: false })); o.position.copy(ort); o.position.y -= .7; o.renderOrder = 7; o.scale.setScalar(2.7 * gr); S.add(o); s.zeige(0);
    await dauer(760, t => { o.material.uniforms.ta.value = Math.min(.999, t); s.zeige(Math.floor(t * 12) / 12); }); S.remove(o); o.material.dispose(); s.weg();
  }
  /** Satellit: Ring wächst in Stufen um das Ziel, dazu ein Fadenkreuz */
  async function satellit(sc, ort, { farbe, dauer }) {
    const t = { value: 0 }, f = { value: new T.Color(SEITE[farbe] ?? farbe) }, m = new T.Mesh(new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), rohMit(`vec2 p=vO.xz;float r=length(p),R=.4+3.1*sqrt(ta),w=atan(p.y,p.x),l=min(abs(p.x),abs(p.y)),b=max(.06,pkt*1.1);vec3 e;
      if(abs(r-R)<b)e=vec3(1.);else if(abs(r-R)<b*2.2)e=fa;else if(abs(r-R*.6)<b&&fract(w*1.2732+floor(zeit*4.)*.25)<.5)e=vec3(1.);else if(l<b*.7&&r>R*.35&&r<R)e=fa;else if(l<b*1.6&&r>R*.35&&r<R)e=${lin(F.tinte[0])};else discard;
      gl_FragColor=vec4(e,1.);gKante=vec4(0.);`, { transparent: true, depthWrite: false, depthTest: false }, { ta: t, fa: f }, 'uniform float ta;uniform vec3 fa;'));
    m.position.copy(ort); m.position.y += .25; m.renderOrder = 4; sc.add(m); await dauer(1100, x => { t.value = Math.floor(x * 10) / 10; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose();
  }
  /** Orbitalschlag: Strahl aus festen Farbbahnen, der zwischen zwei Bildern wechselt, darunter eine gezackte Glutscheibe */
  function orbital(sc, ort) {
    const t = { value: 0 }, G = new T.Group(); let s = null; G.position.copy(ort); sc.add(G);
    const strahl = new T.Mesh(new T.PlaneGeometry(3, 40).translate(0, 20, 0), rohMit(`float z=floor(zeit*10.),x=abs(vO.x)+.1*step(.5,fract(vO.y*.7+z*.5)),q=x/max(1.25*ta,.01);if(q>1.)discard;vec3 e=q<.34?vec3(1.):q<.56?${lin(F.feuer[1])}:q<.76?${lin(F.feuer[2])}:q<.9?${lin(F.feuer[3])}:${lin(F.tinte[0])};if(q<.5&&hs(vec2(floor(vO.x*5.),floor(vO.y*1.5+z*3.)))>.85)e=q<.34?${lin(F.feuer[1])}:vec3(1.);gl_FragColor=vec4(e,1.);gKante=vec4(.5,.5,0.,1.);`, { side: T.DoubleSide, transparent: true, depthWrite: false }, { ta: t }, 'uniform float ta;')); strahl.renderOrder = 6;
    const scheibe = new T.Mesh(new T.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), rohMit(`float w=atan(vO.z,vO.x),q=length(vO.xz)/(2.9*ta*(.82+.18*cos(w*12.+floor(zeit*8.)*1.6))+.01);if(q>1.)discard;vec3 e=q<.4?vec3(1.):q<.62?${lin(F.feuer[1])}:q<.8?${lin(F.feuer[2])}:q<.93?${lin(F.feuer[3])}:${lin(F.tinte[0])};gl_FragColor=vec4(e,1.);gKante=vec4(.5,.5,0.,1.);`, { transparent: true, depthWrite: false }, { ta: t }, 'uniform float ta;')); scheibe.position.y = .22; scheibe.renderOrder = 5; G.add(strahl, scheibe);
    return { auf(x) { t.value = Math.ceil(Math.min(1, x * 1.6) * 5) / 5; }, ab(x) { s ??= funken(sc, ort, leicht || spar ? 30 : 60, 2.2, 77); s.zeige(Math.min(1, .1 + x * .9)); t.value = Math.max(.02, 1 - Math.floor(x * 6) / 6); }, weg() { G.removeFromParent(); for (const m of G.children) { m.geometry.dispose(); m.material.dispose(); } s?.weg(); } };
  }

  // ---- Zweikampf und Einzelansicht ----
  const FELD = Object.fromEntries([...'EWGSV~HRPT'].map((f, i) => [f, i])), FEIN = `float fein=max(length(qx),length(qy)*.35),s=exp2(ceil(log2(${WEITE}*fein)));`;
  const duellBoden = feld => mit(feld === '~'
    ? eigen({ roughness: .2 }, 'duellsee', `{vec2 p=vec2(vP.x,-vP.y);${KANTE}${WA}${FEIN}float takt=floor(zeit*1.6);vec3 e=ns(p*vec2(.3,.8))>.5?Wa[0]:Wa[1];int k=reih(p,0.,s,${NR.welle},3.+floor(takt*.5));if(k>0)e=k==3?Wa[2]:Wa[1];k=must(p,0.,s,${NR.glanz},.16,40.+mod(takt,5.));if(k>0)e=Wa[4];diffuseColor.rgb=e;}`)
    : eigen({ roughness: .2 }, 'duell' + feld + gruen, `{vec2 p=vec2(vP.x,-vP.y);${KANTE.replace('=2.', '=.9')}${FEIN}float y=0.,steil=.1;vec3 nf=vec3(0.,1.,0.);vec2 m1=vec2(9.);const int t1=${FELD[feld] ?? 0};${ARTCODE}diffuseColor.rgb=e;}`));
  /** Himmel in Farbbändern mit gestreuten Übergängen, Haufenwolken, Bergkette und Waldrand */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', m = new T.Mesh(new T.PlaneGeometry(150, 70), rohMit(einzeln
      ? `vec2 q=vO.xy+vec2(0.,6.);float w=atan(q.x,q.y+3.),b=schach()-.5,r=length(q)/9.;vec3 e=fract(w*2.5465)<.5?${lin(F.blau[3])}:${lin(F.wasser[3])};if(wert>.5)e=fract(w*2.5465)<.5?${lin(F.blau[1])}:${lin(F.blau[0])};gKante=vec4(0.);gl_FragColor=vec4(e,1.);`
      : `vec2 q=vO.xy+vec2(0.,7.);float b=clamp(q.y/1.7+.35*(schach()-.5),0.,5.);gKante=vec4(0.);vec3 e=b<1.?${lin('#dff8ff')}:b<2.?${lin(F.wasser[3])}:b<3.8?${lin(F.blau[3])}:${lin(F.blau[2])};if(wert>.5)e=b<1.?${lin(F.lila[1])}:b<2.?${lin(F.lila[0])}:b<3.8?${lin(F.blau[1])}:${lin(F.blau[0])};
        for(int i=0;i<6;i++){float a=float(i),z=hs(vec2(a,${o}));vec2 c=vec2((a-2.5)*6.+(z-.5)*3.+floor(zeit*4.)*.03,3.6+4.*hs(vec2(a,${o}+4.))),v=(q-c)/(.75+.5*z);v.y*=1.35;float w=-9.,l=0.;for(int k=0;k<4;k++){float t=float(k);vec2 o=v-vec2((t-1.5)*.95,.3-.22*abs(t-1.5));float rr=1.-.16*abs(t-1.5),d=rr-length(o);if(d>w){w=d;l=o.y/rr;}}if(w>0.&&v.y>-.3)e=wert>.5?${lin(F.tinte[1])}:l>-.15?vec3(1.):${lin(F.tinte[4])};}
        if(wert>.5&&hs(floor(q/.3))>.985&&q.y>3.)e=vec3(1.);
        float g=1.6+2.2*ns(vec2(q.x*.22+${o},1.))+.5*ns(vec2(q.x*1.1,4.)),z=floor(q.x*1.6),f=abs(fract(q.x*1.6)-.5),g2=.7+.8*hs(vec2(z,2.+${o}))+.5*ns(vec2(q.x*.35+${o},9.))-f*f*2.2;if(q.y<g)e=g-q.y<.3+.9*ns(vec2(q.x*1.5,q.y*.5))?${lin(F.tinte[3])}:${lin(F.tinte[2])};if(q.y<g2)e=g2-q.y<.22&&f<.36?${lin(F.gras[2])}:${lin(F.gras[1])};gl_FragColor=vec4(e,1.);`)); m.position.set(0, 7, -29); sc.add(m);
  }
  const vitrine = ({ boden }) => { boden.material = mit(eigen({ roughness: .2 }, 'sockel', `{${TI}${NORMALE}vec2 z=floor(vP.xz*2.5);vec3 e=abs(nf.y)>.7?mod(z.x+z.y,2.)<.5?Ti[3]:Ti[4]:Ti[2];if(abs(nf.y)>.7&&max(abs(vP.x)*.866+abs(vP.z)*.5,abs(vP.z))>1.1)e=Ti[5];diffuseColor.rgb=e;}`)); };

  return {
    ...stil, lade, boden, wasser, tisch, merke, gras: nichts, steine: nichts, mauer, ruine, schleier, geist, schild, zeichnung, tafel: (el, u) => tafel(el, u, g.faktor() / werte.R.getPixelRatio()), raster: [0, 0], stoff, rauch: leer, blitz: leer, wirkung, laut, satellit, orbital, duellBoden, himmel, vitrine,
    // Gerechnet wird ohnehin im groben Raster, nur Schilder und das Vergrössern brauchen die volle Auflösung
    punktdichte: d => Math.min(d, spar ? 2 : 3),
    weg() { stil.weg(); uferWeg(); for (const f of eigene) f.dispose(); },
  };
}
