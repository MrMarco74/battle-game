// Feine Pixel: detailreiche Pixelgrafik mit fester Farbtafel, geordnetem Streumuster und dunklen Konturen. Aufbau siehe doku/grafikstile.md.
// Alles rechnet in ganzen Farbstufen: erst wählen die Stoffe eine Stufe, dann legt der Filter jeden Punkt auf die Tafel (feinpixel/farben.js).
import * as T from 'three';
import { lin, zufall, RAUSCH_GLATT, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { macheBewuchs } from './gemeinsam/formen.js';
import { KOPF, GAMMA, vergroessern } from './gemeinsam/filter.js';
import { splitter } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { imStrich } from './gemeinsam/strasse.js';
import { macheUfer } from './gemeinsam/ufer.js';
import { TAFEL } from './gemeinsam/tafel.js';
import { MUSTER } from './gemeinsam/muster.js';
import { F, farbtabelle } from './feinpixel/farben.js';
import { NR, bild } from './feinpixel/muster.js';

const feld = (n, L) => `vec3 ${n}[${L.length}]=vec3[${L.length}](${L.map(lin).join()});`;
const reihe = (n, L) => feld(n, L) + '/*fp*/';

// ---- Adreno 3xx (Galaxy S5) ----
// Der Treiber stürzt beim Linken des Wassers an den Farbreihen ab, und mit const davor liest er sie falsch. Dort wird deshalb
// jede Reihe mit der Marke /*fp*/ zur Funktion. Andere Geräte bekommen den Shader unverändert. Zum Prüfen am PC: ?ohnefelder
// Der grosse Bodenshader nimmt feld: Ihn lehnt der Treiber ab, dann greift der schlichte Boden (geruest.js)
function reihenAlsFunktionen(q) {
  const auf = /vec3 (\w+)\[\d+\]=vec3\[\d+\]\(((?:vec3\([^()]*\),?)+)\);\/\*fp\*\//;
  let m, nr = 0, neu = '';
  while ((m = auf.exec(q))) {
    const [ganz, n, liste] = m, name = `${n}_fp${nr++}`, farben = liste.match(/vec3\([^()]*\)/g);
    neu += `vec3 ${name}(int i){${farben.slice(0, -1).map((c, i) => `if(i<=${i})return ${c};`).join('')}return ${farben.at(-1)};}\n`;
    // Zugriffe n[…] bis zur nächsten Reihe gleichen Namens
    let rest = q.slice(m.index + ganz.length);
    const weiter = rest.indexOf(`vec3 ${n}[`), dahinter = weiter < 0 ? '' : rest.slice(weiter), zugriff = new RegExp(`\\b${n}\\[`);
    rest = weiter < 0 ? rest : rest.slice(0, weiter);
    for (let z; (z = zugriff.exec(rest));) {
      let i = z.index + z[0].length;
      for (let tiefe = 1; i < rest.length; i++) { if (rest[i] === '[') tiefe++; else if (rest[i] === ']' && !--tiefe) break; }
      rest = `${rest.slice(0, z.index)}${name}(${rest.slice(z.index + z[0].length, i)})${rest.slice(i + 1)}`;
    }
    q = q.slice(0, m.index) + rest + dahinter;
  }
  return neu ? q.replace('void main', () => neu + 'void main') : q;
}
function fuerAltesAdreno(R) {
  const gl = R?.getContext?.();
  if (!gl || gl.reihenAlsFunktionen) return;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), karte = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (!/Adreno \(TM\) 3\d\d/.test(karte) && !/[?&]ohnefelder\b/.test(globalThis.location?.search ?? '')) return;
  const quelle = gl.shaderSource.bind(gl);
  gl.shaderSource = (s, q) => quelle(s, reihenAlsFunktionen(q));
  gl.reihenAlsFunktionen = true;
}

// ---- Lichtrechnung in Stufen ----
tauscheShader({ bias: '.4', stoff: stoffBild(`vec3 wo=transpose(mat3(viewMatrix))*(-vViewPosition)+cameraPosition;float za=exp2(floor(log2(vViewPosition.z*.0030)+.5)),korn=fpKorn(floor(wo/za)),sonne=step(.3,gLicht);
      if(boden)licht=mix(dunkel,vec3(1.),sonne);
      else if(figur){
        ${reihe('BL', F.blau)}${reihe('RO', F.rot)}${reihe('MI', F.minze)}${reihe('TI', F.tinte)}const vec3 SR=${lin(F.rot[3])},SB=${lin(F.blau[3])},SM=${lin(F.minze[3])};
        
        #ifdef USE_MAP
        h=clamp(.36+.36*log2(max(h,.02)/max(.02,pow(dot(textureLod(map,vMapUv,12.).rgb,vec3(.3,.55,.15)),.45))),0.,1.);
        #endif
        float v=-.05+h*.62+sonne*(.14+.16*clamp(gLicht,0.,1.))+(oben>.55?.15:oben<-.15?-.12:-.03);int s=int(clamp(floor(v*6.),0.,5.));
        bool rot=diffuse.r>diffuse.b*1.3&&diffuse.r>diffuse.g,blau=diffuse.b>diffuse.g*1.25,seite=distance(diffuse,rot?SR:blau?SB:SM)<.03;
        if(seite)a=rot?RO[s]:blau?BL[s]:MI[s];else if(bild){a=TI[int(clamp(floor(h*3.5+sonne*1.2+korn*.8),0.,4.))]*vec3(1.1,.95,.85);bunt=0.;}else a*=.45+.75*sonne;if(seite&&bild&&h<.2)a=TI[int(clamp(floor(h*12.+sonne*1.3+oben),0.,4.))];a=mix(a,satt*(.55+.45*sonne),step(.55,bunt)); }
      else{
        if(bild)a=pow(a,vec3(.72))*1.25;float v=sonne*.42+clamp(gLicht,0.,1.)*.12+oben*.2+.16+(korn-.5)*(bild?.06:.3);int s=int(clamp(floor(v*5.),0.,4.));
        a*=s==0?vec3(.2,.27,.4):s==1?vec3(.42,.5,.62):s==2?vec3(.8,.84,.86):s==3?vec3(1.12,1.12,1.):vec3(1.65,1.5,1.05); }`) });
T.ShaderChunk.common += '\nfloat fpKorn(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\n';

// ---- Bildfilter: Kontur aussen, Lichtkante oben, Farbtafel ----
const ERST = KOPF + GAMMA + TAFEL + `uniform vec2 anker;
float bay2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}
void main(){vec2 g=floor(gl_FragCoord.xy)+anker;float b=bay2(g*.5)*.25+bay2(g)+.03125;
  vec4 k0=texture2D(tK,vUv);float d0=ld(vUv),aussen=0.,innen=0.,rand=0.;vec3 f=texture2D(tF,vUv).rgb,fn=f;
  for(int i=0;i<4;i++){vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,-1):vec2(0,1),u=vUv+o*px;vec4 k=texture2D(tK,u);float d=ld(u);bool fremd=abs(k.b-k0.b)>.012;
    if(k.b>.05&&fremd&&d<d0+.1&&k.a<.4&&k.b>aussen){aussen=k.b;fn=texture2D(tF,u).rgb;}
    if(k0.b>.05&&!fremd&&d<d0-.3)innen=1.;if(i==3&&k0.b>.55&&fremd&&d>d0)rand=1.;}
  if(aussen>0.&&k0.a<.6)f=aussen>.55?mix(vec3(.004,.004,.008),fn,.06):fn*vec3(.12,.16,.22)+vec3(.003,.004,.008);
  else if(innen>0.)f*=k0.b>.55?.3:.42;else if(rand>0.)f=f*1.5+.03;
  f=srgb(f);float nacht=step(b,wert*1.05);
  gl_FragColor=vec4(tafel(f,nacht),1.);}`;

// ---- Schilder: scharf in voller Auflösung, dunkel mit Rand in der Farbe der Seite ----
const SEITE = { '#5aa0f2': F.blau[3], '#f0553c': F.rot[3], '#5fd0a8': F.minze[3] }, HELL = { '#5aa0f2': '#5cb0ff', '#f0553c': '#ff6347', '#5fd0a8': '#3fe0a8' };
const SCHRIFT = 'system-ui,-apple-system,"Segoe UI",sans-serif', TINTE = F.tinte[0];
/** Kasten mit einem Pixel Stufe an den Ecken */
const kasten = (g, x, y, b, h, s, f) => { g.fillStyle = f; g.fillRect(x + s, y, b - 2 * s, h); g.fillRect(x, y + s, b, h - 2 * s); };
/** Parteizeichen: Dreieck eigene Seite, Raute Gegner */
const zeichen = (g, seite, x, y, r, f) => { g.fillStyle = f; g.beginPath(); for (const [a, b] of seite === 'B' ? [[0, -1], [1, 0], [0, 1], [-1, 0]] : [[0, -1], [1, .85], [-1, .85]]) g.lineTo(x + a * r, y + b * r); g.fill(); };
function schild(g, seite, farbe, lp, text, matt, rg, winkel) {
  const f = HELL[farbe] ?? farbe, knapp = lp < 35; g.globalAlpha = matt ? .7 : 1;
  kasten(g, 2, 6, 188, 68, 5, TINTE); kasten(g, 7, 11, 178, 58, 5, f); kasten(g, 12, 16, 168, 48, 0, '#15151f'); zeichen(g, seite, 37, 36, 15, f);
  g.fillStyle = knapp ? '#ff9a7c' : '#fff'; g.font = `800 40px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, text ? 98 : 116, 37); if (text) { g.fillStyle = F.feuer[2]; g.font = `800 31px ${SCHRIFT}`; g.fillText(text, 155, 37); }
  g.fillStyle = '#353748'; g.fillRect(12, 57, 168, 7); g.fillStyle = knapp ? '#ff6347' : f; g.fillRect(12, 57, Math.max(4, Math.round(168 * lp / 400) * 4), 7);
  if (rg) { kasten(g, 193, 4, 72, 72, 5, TINTE); kasten(g, 198, 9, 62, 62, 5, F.feuer[2]); kasten(g, 203, 14, 52, 52, 0, '#15151f'); winkel(g, 229, 40, rg); }
}
/** Übrige Beschriftungen: 'frage' (letzte bekannte Position), 'bau' (Buchstabe über Gebäuden), 'text' (Schadenszahlen) */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba') {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  if (was === 'text') { g.lineJoin = 'miter'; g.miterLimit = 3; g.lineWidth = 16; g.strokeStyle = TINTE; g.strokeText(s, c.width / 2, 51); g.strokeText(s, c.width / 2, 48); g.fillStyle = { '#ff8a70': '#ff8c66' }[farbe] ?? farbe; g.fillText(s, c.width / 2, 48); return; }
  const m = c.width / 2, e = m / 9, frage = was === 'frage', f = frage ? F.tinte[6] : HELL[farbe] ?? farbe, stufen = (k, q) => { g.fillStyle = q; for (const [a, b] of [[1, .45], [.92, .68], [.8, .8], [.68, .92], [.45, 1]]) g.fillRect(m - a * k, m - b * k, 2 * a * k, 2 * b * k); };
  stufen(m, TINTE); stufen(m - e, f); stufen(m - e * 2.1, '#20212d');
  g.fillStyle = '#fff'; g.font = `800 ${m * (s.length > 1 ? .74 : 1.06)}px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(frage ? '?' : s, m, m * 1.07);
}

// ---- Kleid der Seite: dunkles Metall, Rahmen aus zwei Pixelreihen, Schrift scharf ----
const KORN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' shape-rendering='crispEdges'%3E%3Cpath d='M2 2h2v2H2zM10 10h2v2h-2z' fill='%23fff' opacity='.035'/%3E%3Cpath d='M10 2h2v2h-2zM2 10h2v2H2z' opacity='.16'/%3E%3C/svg%3E")`;
const ECKE = s => `polygon(${s}px 0,calc(100% - ${s}px) 0,calc(100% - ${s}px) ${s}px,100% ${s}px,100% calc(100% - ${s}px),calc(100% - ${s}px) calc(100% - ${s}px),calc(100% - ${s}px) 100%,${s}px 100%,${s}px calc(100% - ${s}px),0 calc(100% - ${s}px),0 ${s}px,${s}px ${s}px)`;
export const kleid = {
  variablen: { '--dunkel': '#1b1b27', '--hell': '#f7f5ea', '--matt': '#c9c3b4', '--text': '#e8e4d6', '--leise': '#aba695', '--akzent': '#ffd84c', '--auf-akzent': '#2a1b1e', '--A': '#84c6fb', '--B': '#ff8c66', '--leiste': '#1f1f2cf7', '--knopf': '#3a3a4c', '--feld': '#2b2b3a', '--eingabe': '#12121a', '--linie': '#55556a', '--schleier': '#0d0c14c0', '--balken': '#0d0c14', '--vitrine': '#48a29c', '--radius': '0px', '--radius-gross': '0px' },
  css: `
header,footer,#blatt:not(.durch):not(.titel),#blatt.durch>div,.reihe.unten{background-image:${KORN}}
header{border-bottom:4px solid #0d0c14;box-shadow:inset 0 -2px 0 #55556a,0 4px 0 #0006}footer{border-top:4px solid #0d0c14;box-shadow:inset 0 2px 0 #55556a,0 -4px 0 #0005}
@media(min-width:800px){footer{border:4px solid #0d0c14;border-bottom:0;box-shadow:inset 0 0 0 2px #55556a}}
button{border:0;clip-path:${ECKE(2)};box-shadow:inset 0 0 0 2px #0d0c14,inset 0 4px 0 #6b6b84,inset 0 -5px 0 #24242f;padding-bottom:13px}
button:active{box-shadow:inset 0 0 0 2px #0d0c14,inset 0 5px 0 #24242f;transform:translateY(1px)}
button.haupt{box-shadow:inset 0 0 0 2px #0d0c14,inset 0 4px 0 #fff3b4,inset 0 -5px 0 #d07d1c}
button:focus-visible{outline:0;box-shadow:inset 0 0 0 4px #f7f5ea}
#menue,.intro .weg{clip-path:none;box-shadow:none}
#blatt.durch>div{border:4px solid #0d0c14;box-shadow:inset 0 0 0 2px #55556a,8px 8px 0 #0008}
#blatt h2{border-bottom:2px solid #55556a;box-shadow:0 2px 0 #0d0c14;padding-bottom:7px}
#blatt.titel button:not(.haupt){background:#2b2b3af2}
#vitrine{border:4px solid #0d0c14;border-radius:0;image-rendering:pixelated}
#blatt dd,.gegner i{border:2px solid #0d0c14}#blatt dd span{line-height:21px}
#blatt dd i,.gegner i b{box-shadow:inset 0 2px 0 #ffffff59,inset 0 -2px 0 #00000040}
#schritte span{border-radius:0;border:2px solid #55556a}#schritte .jetzt{border-color:#ffd84c}
.intro .weg{color:#f7f5ea;background:#0d0c14b0}
.gegner{border-top:0;text-shadow:none;isolation:isolate;padding:18px 22px 18px 32px;color:#f7f5ea}.quer .gegner+.gegner{border-left:0}
.gegner::before{content:'';position:relative;z-index:-1;grid-area:1/1/4/3;margin:-10px -12px -10px -22px;clip-path:${ECKE(4)};background:linear-gradient(#0d0c14,#0d0c14) 0 0/100% 4px no-repeat,linear-gradient(#0d0c14,#0d0c14) 0 100%/100% 4px no-repeat,linear-gradient(90deg,#0d0c14 0 4px,var(--seite) 4px 12px,#0d0c14 12px 14px,#0000 14px calc(100% - 4px),#0d0c14 0),#1f1f2cf2}
.gegner b{grid-area:1/1}.gegner span{grid-area:1/2}.gegner i{grid-area:2/1/3/3;height:14px;border-radius:0}.gegner em{grid-area:3/1/4/3;color:#c9c3b4}
.gegner.treffer{animation:none}
.welt{border:4px solid #0d0c14;border-radius:0}.stand b{color:#f7f5ea}
`,
};

export function macheStil(werte) {
  fuerAltesAdreno(werte.R);
  const { W, H, S3, gruen, leicht, spar } = werte, einzeln = W * H === 1, zf = v => v.toFixed(4), setze = (m, s) => { if (m) m.material = s; };
  const eigene = [], merkeDir = o => { eigene.push(o); return o; }, tafel = merkeDir(farbtabelle()), muster = { value: merkeDir(bild()) };
  const WIESE = gruen ? F.gras : F.steppe, KRAUT = gruen ? F.laub : ['#33402a', '#4f5a30', '#76783a', '#9c9444', '#c3b056', '#dfcb74'];
  const FARBE = { laub: KRAUT[2], laub2: gruen ? '#2f6a36' : '#8a8440', nadel: gruen ? F.nadel[2] : '#4c6b3c', nadel2: gruen ? '#33764e' : '#5a7a42', busch: KRAUT[3], duerr: '#b88a48', fels: F.fels[3], holz: F.erde[2], tot: '#8a6a50', hut: F.seuche[4], stiel: '#ecd9c0' };
  const g = macheGeruest('feinpixel', {
    seite: SEITE, filter: { erst: ERST, dann: vergroessern(false) }, tafeln: [tafel, tafel], lichter: ['#ffffff', '#9298c4', '#ffffff', '#9298c4', F.tinte[1]], rauschen: RAUSCH_GLATT,
    // Ein Punkt ist auf grossen Bildschirmen etwa zwei CSS-Punkte breit, auf Handys anderthalb. Sparsam wird aufgerundet:
    // Bei einem Bildpunkt je Punkt ergäbe das Runden sonst ein feineres und teureres Raster als in der vollen Stufe
    raster: (c, p) => Math.max(1, Math[spar ? 'ceil' : 'round'](p * Math.min(3, Math.sqrt(Math.min(c.width, c.height) / p / 225)))),
    formen: macheBewuchs({ F: FARBE, kugelstufe: leicht || spar ? 1 : 2, felsstufe: 1, kegelseiten: 9,
      laub: [[0, 3, 0, 1.4], [1.15, 2.5, .35, 1], [-1.15, 2.55, .3, 1.05], [.15, 2.3, 1.05, 1], [-.4, 3.8, .1, .95], [.7, 3.6, -.3, .85]],
      laub2: [[0, 4, 0, 1.05, 1.1], [.65, 3, .3, 1], [-.7, 2.9, .2, 1], [-.3, 4.8, .1, .75], [.1, 2.6, .8, .8]],
      busch: [[0, .5, 0, .8], [.75, .4, .25, .6], [-.7, .42, .2, .65], [.1, .9, -.1, .5]],
      tanne: [[.7, 1.5, 1.7], [1.7, 1.25, 1.6], [2.7, .95, 1.5], [3.6, .65, 1.6]], tanne2: [[.6, 1.35, 1.8], [1.8, 1.05, 1.7], [2.9, .7, 1.8]] }),
  }, werte), { std, eigen, roh, bodenStoff, aufWeg, macheRuine, HEX, macheLaut, stil } = g;
  /** Stoff mit Bodenmustern. Die Funktionen kommen hinter das Rauschen, deshalb stehen sie vor main */
  const mit = (m, u = {}, kopf = '') => { const vor = m.onBeforeCompile; m.onBeforeCompile = s => { vor(s); Object.assign(s.uniforms, { muster }, u); s.fragmentShader = s.fragmentShader.replace('void main() {', kopf + MUSTER + 'void main() {'); }; return m; };

  // ---- Boden. Reihenfolge der Arten: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer ----
  const STUFEN = [WIESE.slice(1, 5), gruen ? ['#1f3d2c', '#2c5230', '#406a32', '#5a8437'] : F.steppe.slice(0, 4), F.fels.slice(1, 5), F.sand.slice(1, 5), F.seuche.slice(1, 5), F.sand.slice(0, 4), ['#8a5f38', '#a8713f', '#c98f54', '#e2b171'], ['#6b6058', '#857a6e', '#9f9486', '#b8ad9c'], ['#3b3d49', '#4a4d59', '#5c5f6b', '#6f737d'], ['#54413f', '#6f5648', '#8a6f5c', '#a58a72']];
  const alle = STUFEN.flat(), KANTE = 'vec2 qx=dFdx(p),qy=dFdy(p);';
  /** Abstand zu einer Linie in Rasterpunkten; n ist die Richtung quer dazu */
  const PUNKTE = (d, n) => `(${d}/max(1e-5,max(abs(dot(${n},qx)),abs(dot(${n},qy)))))`;
  /** Bild einer Geländeart t1 am Ort p: setzt e. Gebraucht werden b, s, y, m1, nf und steil */
  const ARTCODE = `${feld('A', alle)}float n=ns(p*.6+20.)*.42+ns(p*1.9+7.)*.33+ns(p*6.+3.)*.25,v=(n-.5)*1.75+.56;vec3 e;int k=0;
    ${feld('G', WIESE)}${feld('E', F.erde)}${feld('Fe', F.fels)}${feld('Sa', F.sand)}${feld('Se', F.seuche)}${feld('Ti', F.tinte)}
    int st=int(clamp(floor(v*3.6+(b-.5)*.5),0.,3.));e=A[t1*4+st];
    if(t1==0||t1==1){
      k=must(p,y,s,${NR.tupf},.9,3.);if(k>0)e=A[t1*4+max(0,st-1)];k=must(p,y,s,${NR.halm},.75,17.);if(k>0)e=A[t1*4+min(3,st+(k==3?1:0))]*(k==1?.6:1.);
      k=must(p,y,s,${NR.gras},t1==1?.6:.85*smoothstep(.2,.55,n+.12),29.);if(k>0)e=t1==1?A[4+k]*(k==1?.7:1.):k==1?G[1]:k==2?G[3]:G[5];
      k=must(p,y,s,${NR.stein},.06,43.);if(k>0)e=Fe[k+1];
      if(t1==0){k=must(p,y,s,${NR.blume},${gruen ? '.09' : '.03'},51.);if(k>0)e=k==1?G[1]:k==4?${lin(F.feuer[3])}:hs(floor(p/s)+3.)>.45?${lin(F.tinte[7])}:${gruen ? lin(F.seuche[5]) : lin(F.feuer[2])};}}
    else if(t1==2){
      float l=dot(nf*sign(nf.y),normalize(vec3(-.45,.75,.35))),sp=ns(vec2(p.x*2.3+p.y*1.1,vP.y*7.));float q=l*3.6+.55+(sp-.5)*2.2+(ns(p*5.)-.5)*1.1+(b-.5)*.5;e=Fe[int(clamp(floor(q),1.,5.))];
      if(abs(sp-.5)<.035&&steil>.12)e=Fe[0];if(steil<.1&&n>.52){e=A[(k=1)*4+st];}k=must(p,y,s,${NR.riss},steil<.35?.35:0.,5.);if(k>0)e=Fe[1];}
    else if(t1==3){k=must(p,y,s,${NR.duene},.55,5.);if(k>0)e=k==3?Sa[4]:Sa[1];k=must(p,y,s,${NR.tupf},.4,15.);if(k>0)e=Sa[0];k=must(p,y,s,${NR.stein},.1,25.);if(k>0)e=k==1?Fe[2]:k==2?Fe[3]:Fe[5];k=must(p,y,s,${NR.halm},.12,35.);if(k>0)e=k==1?E[2]:E[4];}
    else if(t1==4){k=must(p,y,s,${NR.tupf},.8,3.);if(k>0)e=Se[0];k=must(p,y,s,${NR.halm},.5,17.);if(k>0)e=k==1?Se[1]:Se[5];k=must(p,y,s,${NR.pilz},.3,29.);if(k>0)e=k==1?Se[1]:k==2?Se[3]:k==3?Se[4]:Se[5];float ad=abs(ns(p*1.7+3.)-.5);if(ad<.022)e=${lin(F.gift[1])};else if(ad<.05)e=${lin(F.gift[0])};}
    else if(t1==6){k=must(p,y,s,${NR.tupf},.7,3.);if(k>0)e=A[24];k=must(p,y,s,${NR.stein},.25,13.);if(k>0)e=k==1?Fe[1]:k==2?Fe[3]:Fe[4];
      vec2 r=p-m1;float w=abs(r.x)*.866+abs(r.y)*.5;w=max(w,abs(r.x));if(w>.6&&w<.66&&fract(atan(r.y,r.x)*3.5)<.7)e=A[24];}
    else if(t1==7){vec2 f=abs(fract(p*vec2(1.7,1.7))-.5),z=floor(p*1.7);e=A[28+int(clamp(floor(v*2.+hs(z)*2.+(b-.5)*.5),0.,3.))];if(${PUNKTE('(.5-f.x)/1.7', 'vec2(1.,0.)')}<.5||${PUNKTE('(.5-f.y)/1.7', 'vec2(0.,1.)')}<.5)e=Ti[3];
      k=must(p,y,s,${NR.riss},.45,5.);if(k>0)e=Ti[3];k=must(p,y,s,${NR.schutt},.3,15.);if(k>0)e=k==1?Ti[2]:k==2?Fe[3]:Fe[5];k=must(p,y,s,${NR.halm},.18,37.);if(k>0)e=k==1?G[1]:G[3];}
    else if(t1==8){k=must(p,y,s,${NR.tupf},.6,3.);if(k>0)e=Ti[2];k=must(p,y,s,${NR.riss},.25,9.);if(k>0)e=Ti[2];vec2 r=p-m1;if(abs(r.y)<.035&&abs(abs(r.x)-.43)<.2)e=${lin(F.sand[3])};if(abs(abs(r.y)-.5)<.03)e=Ti[5];}
    else if(t1==9){k=must(p,y,s,${NR.schutt},.8,5.);if(k>0)e=k==1?Fe[0]:k==2?Fe[3]:hs(floor(p/s)+9.)>.5?${lin('#c4684a')}:Fe[5];k=must(p,y,s,${NR.schutt},.5,15.);if(k>0)e=k==1?Ti[1]:k==2?Ti[4]:Ti[6];k=must(p,y,s,${NR.riss},.4,25.);if(k>0)e=Fe[0];}`;
  const BODEN = () => HEX('.5').replace('vec2 p=vP.xz', 'vec2 gn=vec2(1.,0.),p=vP.xz').replace('gitter=min(gitter,abs(d));', 'if(abs(d)<gitter){gitter=abs(d);gn=(m-m1)/l;}') + `${KANTE}
    float b=bay(),s=exp2(ceil(log2(15.*pkt))),y=vP.y;${ARTCODE}
    if((t1==5||t2==5)&&vP.y<.36)e=vP.y<.2?Sa[1]:vP.y<.27+.03*b?Sa[2]:Sa[3];
    else if(t1!=t2&&grenze<pkt*(1.+2.*b)&&t2!=5)e*=.62;
    ${aufWeg(`if(g.x<.09&&g.x>0.){if(b>g.x*11.)e=E[g.x<.04?2:3];}else if(g.x<=0.){e=A[32+int(clamp(floor(1.9+(g.z-.5)*3.4+(b-.5)*.8),0.,3.))];k=must(p,y,s,${NR.tupf},.5,3.);if(k>0)e=A[32];if(g.w>.55)e=Ti[1];if(${imStrich('g', 'max(.032,pkt*.7)')}&&hs(floor(p/pkt))>.12)e=${lin(F.sand[3])};if(g.x>-pkt*1.4)e=hs(floor(p*5.))>.25?Ti[5]:Ti[3];}`)}
    float gi=${PUNKTE('gitter', 'gn')};if(gi<.5)e*=vec3(.3,.34,.42);
    if(aus>0.)e*=mix(vec3(.5,.52,.6),vec3(1.),step(aus,.35*b));
    diffuseColor.rgb=e;`;
  const boden = () => mit(bodenStoff(BODEN(), { schlicht: [WIESE[3], KRAUT[2], F.fels[2], F.sand[2], F.seuche[2], F.sand[1], F.erde[3], F.fels[3], F.tinte[3], F.erde[2]] }));

  // ---- Wasser: Tiefenstufen nach dem Abstand zum Ufer, Schaumkante in zwei Takten, wenige Wellen ----
  const MX = zf((W - .5) / 2), MZ = zf((H - 1) / 2);
  /** Nächster Feldrand: gitter Abstand, gn Richtung */
  const NETZ = `float gitter=9.;vec2 gn=vec2(1.,0.),m1=vec2(0.);{float r0=floor(p.y/1.5+${MZ}+.5),b1=99.;for(int j=0;j<2;j++)for(float r=r0-1.;r<=r0+1.;r++){float o=mod(r,2.)*.5,c0=floor(p.x/${S3}+${MX}-o+.5);for(float c=c0-1.;c<=c0+1.;c++){vec2 m=vec2((c+o-${MX})*${S3},(r-${MZ})*1.5);if(j==0){float d=distance(m,p);if(d<b1){b1=d;m1=m;}}else{float l=distance(m,m1);if(l>.1){float d=abs(dot((m+m1)*.5-p,(m-m1)/l));if(d<gitter){gitter=d;gn=(m-m1)/l;}}}}}}`;
  const { merke, UFER, weg: uferWeg } = macheUfer();
  const WASSER = tief => `${KANTE}${reihe('Wa', F.wasser)}float b=bay(),s=exp2(ceil(log2(15.*pkt))),takt=floor(zeit*1.5),d=${tief}+(ns(p*2.6)-.5)*.16;
    float q=d<.1?4.2:d<.3?3.2:d<.62?2.3:1.35+(ns(p*.8+3.)-.5)*1.2;vec3 e=Wa[int(clamp(floor(q+(b-.5)*.75),1.,5.))];
    float saum=.055+.035*mod(takt,2.)*step(.5,fract(p.x*.7+p.y*.4));if(d<saum+.05*ns(p*7.))e=Wa[6];else if(abs(d-.27-.05*sin(takt*1.57))<pkt*.6&&ns(p*3.+9.)>.42)e=Wa[5];
    int k=must(p,yW,s,${NR.welle},d>.3?.22:0.,3.+mod(floor(zeit*.7),4.));if(k>0)e=k==3?Wa[4]:Wa[3];k=must(p,yW,s,${NR.glanz},d>.3?.07:0.,40.+mod(takt,5.));if(k>0)e=Wa[6];
    ${NETZ}if(${PUNKTE('gitter', 'gn')}<.5&&d>.1)e*=.55;diffuseColor.rgb=e;`;
  const wasser = () => mit(eigen({ roughness: .2 }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);float yW=.13;${WASSER('texture2D(ufer,p/masse+.5).r')}`), UFER.uniforms, UFER.kopf);
  /** Abstand jedes Punkts der Wasserfläche zur Uferlinie als Bild */

  // ---- Tisch: Schnittkante in Erdschichten, dunkler Metallrahmen, Holzdielen ----
  function tisch([schnitt, rahmen, marken, platte]) {
    setze(schnitt, mit(eigen({ side: T.DoubleSide, roughness: .2 }, 'schnitt', `{${reihe('E', F.erde)}${reihe('Fe', F.fels)}float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x,b=bay(),t=-vP.y+(ns(vec2(u*1.7,1.))-.5)*.3;vec2 z=floor(vec2(u,vP.y)*11.);float h=hs(z);vec3 e=t<.08?${lin(WIESE[2])}:t<.3+.05*b?E[h>.8?2:1]:t<.62+.08*b?E[h>.82?4:h<.15?2:3]:Fe[h>.75?3:h<.2?1:2];diffuseColor.rgb=e;}`)));
    setze(rahmen, mit(eigen({ roughness: .2 }, 'rahmen', `{${reihe('Ti', F.tinte)}float b=bay();vec3 nf=normalize(cross(dFdx(vP),dFdy(vP)));vec2 q=vP.xz;float n=ns(q*1.3),k=abs(nf.y)>.9?2.4+(n-.5)*1.4:1.;k+=(b-.5)*.6;if(vP.y>-.17&&abs(nf.y)>.9)k+=.8;if(vP.y>-.15&&abs(nf.y)>.5)k+=1.;vec3 e=Ti[int(clamp(floor(k),0.,5.))];diffuseColor.rgb=e;}`)));
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: F.sand[4], transparent: true, opacity: 1, alphaTest: .22, depthWrite: false }));
    setze(platte, mit(eigen({ roughness: .2 }, 'tisch', `{${reihe('E', F.erde)}vec2 p=vP.xz;${KANTE}float br=1.6,z=floor(p.y/br),b=bay(),x=p.x+hs(vec2(z,3.))*7.,l=floor(x/6.);float ma=ns(vec2(x*.35+l*9.,p.y*5.+z*3.)),k=.55+(hs(vec2(z,l))-.5)*.5+(ma-.5)*1.5+(b-.5)*.45;vec3 e=E[int(clamp(floor(k+.35),0.,2.))];float f=min(${PUNKTE('min(fract(p.y/br),1.-fract(p.y/br))*br', 'vec2(0.,1.)')},${PUNKTE('min(fract(x/6.),1.-fract(x/6.))*6.', 'vec2(1.,0.)')});if(f<.5)e=${lin(F.tinte[0])};diffuseColor.rgb=e;}`)));
  }

  // ---- Bewuchs und Mauern ----
  const nichts = () => []; // Halme und Kiesel stecken als Muster im Boden
  const mauer = () => mit(eigen({}, 'mauer', `{${reihe('E', ['#54302c', '#855040', '#a06a50', '#b98a6c'])}${reihe('P', ['#6b6058', '#8d8478', '#b3a999', '#d6cdbb'])}vec3 c=vColor.rgb;bool zi=c.r>c.g*1.58;float b=bay(),h=ns(vM*5.+vP.xz*3.);if(zi){vec2 z=vM/vec2(.19,.1);z.x+=.5*mod(floor(z.y),2.);float w=hs(floor(z)+3.);c=E[w>.75?3:w<.25?1:2];vec2 f=fract(z);if(fwidth(z.y)<.42&&(f.y<fwidth(z.y)||f.x<fwidth(z.x)))c=E[0];}else c=P[int(clamp(floor(1.6+(h-.5)*3.+(b-.5)*.7),0.,3.))];diffuseColor.rgb=c*(vM.y<.09?.6:1.);}`,
    { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' }));

  const ruine = macheRuine(mauer, { farben: { rost: lin('#a0522f'), dunkel: lin(F.tinte[1]), kran: lin(F.feuer[2]), stahl: lin(F.fels[2]) }, schnitt: lin(F.tinte[5]) });

  // ---- Nebel, letzte bekannte Position ----
  const rohMit = (f, o, u = {}, kopf = '') => { const m = roh(f, o); m.uniforms = { ...m.uniforms, muster, anker: { value: null }, ...u }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', kopf + 'varying vec3 vO;').replace('void main(){', MUSTER + 'void main(){'); m.uniforms.anker = g.anker; return m; };
  const schleier = () => rohMit(`vec2 p=vO.xz;float b=bay(),n=ns(p*.45+vec2(floor(zeit*3.)*.02,3.))*.65+ns(p*1.3+vec2(9.,floor(zeit*3.)*.03))*.35;vec3 e=n>.66&&b<.3?${lin('#4a4d59')}:n>.44&&b<.3||n>.6?${lin('#2f313d')}:${lin('#1b1b27')};gl_FragColor=vec4(e,.68);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => std({ color: F.tinte[6] });

  // ---- Eigene Stoffe ----
  const stein7 = (schluessel, R, o) => eigen(o ?? { roughness: .2 }, schluessel, `{${reihe('R', R)}vec3 nf=normalize(cross(dFdx(vP),dFdy(vP)));float q=1.9+nf.y*1.2+(ns(vP.xz*5.+vP.y*7.)-.5)*1.6;diffuseColor.rgb=R[int(clamp(floor(q),0.,${R.length - 1}.))];}`);
  const stoff = (was, normal, w) => {
    if (was === 'damm') return mit(eigen({ roughness: .2 }, 'damm', `{${reihe('Ti', F.tinte)}vec3 nf=normalize(cross(dFdx(vP),dFdy(vP)));float b=bay(),u=abs(nf.x)>.7?vP.z:vP.x,h=hs(floor(vec2(u*1.2,vP.y*1.6)));float q=3.6+(ns(vec2(u*2.,vP.y*1.2))-.5)*1.8+(h-.5)+(b-.5)*.5;vec2 f=fract(vec2(u*1.2,vP.y*1.6));if(abs(nf.y)<.6&&(f.x<fwidth(u)*1.2||f.y<fwidth(vP.y)*1.6))q=2.;if(abs(nf.y)>.8)q+=1.;diffuseColor.rgb=Ti[int(clamp(floor(q),1.,6.))];}`));
    if (was === 'truemmer') return std({ color: F.erde[2] });
    if (was === 'mine') return std({ color: F.tinte[3] });
    if (was === 'stahl') return stein7('stahl', [F.tinte[2], F.tinte[3], F.tinte[4], F.tinte[5]], {});
    if (was === 'flut') return rohMit(`vec4 diffuseColor=vec4(1.);vec2 p=vO.xz;float yW=vO.y;${WASSER('(.32+ns(p*.45+5.)*.7)')}gl_FragColor=diffuseColor;gKante=vec4(0.);`, { side: T.DoubleSide });
    if (was === 'feld') { normal.opacity *= .72; return; }
    if (HELL[w] && 'color' in normal && was !== 'feld') normal.color.set(SEITE[w]);
  };

  // ---- Wirkungen: Haufen aus Kugeln, je Rasterpunkt gerechnet, damit auch grosse Explosionen auf dem Raster bleiben ----
  const leer = merkeDir(new T.DataTexture(new Uint8Array(4), 1, 1)); leer.needsUpdate = true;
  const wolke = (R, saat, feuer) => {
    const rn = zufall(saat), K = Array.from({ length: 15 }, (_, i) => { const w = rn() * 6.283, d = i ? .16 + rn() * .3 : 0; return `vec4(${[Math.cos(w) * d, Math.sin(w) * d * .85, i ? .12 + rn() * .13 : .27, rn()].map(zf)})`; });
    return `const vec4 K[15]=vec4[15](${K});${reihe('C', R)}vec2 x=vO.xy*1.8;float t=floor(ta*10.)*.1,b=bay()-.5,v=-1.,l=0.,q=sqrt(t),kr=(ns(x*17.+3.)-.5)*.5+(ns(x*40.)-.5)*.2;for(int i=0;i<15;i++){vec2 d=x-K[i].xy*(.35+.75*q)-vec2(0.,t*.07);float r=K[i].z*min(1.,.45+t*1.6)*clamp(1.75+K[i].w*.5-t*1.9,0.,1.);if(r<.01)continue;float w=1.-length(d)/r+kr;if(w>v){v=w;l=(d.y*.85-d.x*.5)/r;}}
      if(v<=0.)discard;float f=${feuer ? 't*5.6+(1.-v)*2.4-l*1.5-.9+b*.8' : '1.6-l*1.9+(v<.16?.8:0.)+b*.7'};gKante=vec4(.5,.5,0.,1.);gl_FragColor=vec4(C[int(clamp(floor(f),0.,${R.length - 1}.))]*fa,1.);`;
  };
  const GLUT = wolke([...F.feuer, F.fels[1], F.fels[0], F.tinte[1]], 77, true), DUNST = wolke([F.tinte[7], F.tinte[6], F.tinte[5], F.tinte[4]], 5, false);
  /** Stoff einer Wolke. Sprites mit eigenem Shader müssen sich selbst zur Kamera drehen */
  const wolkenStoff = (hell, o) => { const m = rohMit(hell ? GLUT : DUNST, { transparent: true, depthWrite: false, ...o }, { ta: { value: 0 }, fa: { value: new T.Color('#fff') } }, 'uniform float ta;uniform vec3 fa;'); m.vertexShader = 'varying vec3 vO;void main(){vO=position;gl_Position=projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy*1.8*length(modelMatrix[0].xyz),0.,0.));}'; return m; };
  const wirkung = (o, t, gr, hell) => {
    if (!o.userData.f) { o.userData.f = true; const alt = o.material, m = o.material = wolkenStoff(hell, { depthTest: alt.depthTest }); if (!hell) m.uniforms.fa.value.copy(alt.color).lerp(weiss, .62); alt.dispose(); }
    o.material.uniforms.ta.value = t; o.scale.setScalar(gr * 1.15);
  }, weiss = new T.Color(1, 1, 1);
  const brocken = merkeDir(new T.BoxGeometry(.08, .08, .08)), funken = (S, ort, n, kraft, saat) => splitter(S, ort, n, kraft, { form: brocken, stoff: new T.MeshBasicMaterial({ toneMapped: false }), farben: [...F.feuer.slice(1, 5), F.fels[1], F.fels[0]], saat });
  /** Grosser Treffer: Feuerball als Bildfolge, dazu fliegen Funken */
  async function laut(S, ort, waffe, dauer, gr = 1) {
    const s = funken(S, new T.Vector3(ort.x, ort.y - 1.2, ort.z), leicht ? 14 : 26, gr * .9), o = new T.Sprite(wolkenStoff(true, { depthTest: false })); o.position.copy(ort); o.position.y -= .7; o.renderOrder = 7; o.scale.setScalar(2.9 * gr); S.add(o); s.zeige(0);
    await dauer(760, t => { o.material.uniforms.ta.value = t; s.zeige(t); }); S.remove(o); o.material.dispose(); s.weg();
  }
  /** Satellit: gestreuter Ring wächst um das Ziel, dazu Fadenkreuz und eine Abtastlinie */
  async function satellit(sc, ort, { farbe, dauer }) {
    const t = { value: 0 }, f = { value: new T.Color(farbe) }, m = new T.Mesh(new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), rohMit(`vec2 p=vO.xz;float b=bay(),r=length(p),R=.3+3.2*sqrt(ta),w=atan(p.y,p.x),l=min(abs(p.x),abs(p.y)),an=0.;vec3 e=fa;
      if(abs(r-R)<pkt*2.){an=1.;e=mix(fa,vec3(1.),.75);}else if(abs(r-R)<pkt*4.)an=1.;else if(abs(r-R*.62)<pkt&&fract(w*2.546+zeit)<.6)an=1.;else if(l<pkt&&r>R*.62&&r<R){an=1.;e=mix(fa,vec3(1.),.75);}else if(r<R&&abs(p.y-R*sin(ta*9.))<pkt){an=1.;}else if(r<R&&b<.34*(1.-ta)+.1*r/R)an=1.;
      if(an<.5||b>1.7-ta*1.6)discard;gl_FragColor=vec4(e,1.);gKante=vec4(0.);`, { transparent: true, depthWrite: false, depthTest: false }, { ta: t, fa: f }, 'uniform float ta;uniform vec3 fa;'));
    m.position.copy(ort); m.position.y += .25; m.renderOrder = 4; sc.add(m); await dauer(1100, x => { t.value = x; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose();
  }
  /** Orbitalschlag: Strahl in festen Farbstufen mit gestreutem Rand, darunter eine Glutscheibe, beim Abklingen Funken */
  function orbital(sc, ort) {
    const t = { value: 0 }, G = new T.Group(); let s = null; G.position.copy(ort); sc.add(G);
    const strahl = new T.Mesh(new T.PlaneGeometry(2.6, 40).translate(0, 20, 0), rohMit(`float b=bay(),x=abs(vO.x)+(ns(vec2(vO.x*5.,vO.y*1.6+zeit*22.))-.5)*.22,B=ta*1.05,q=x/max(B,.01);if(q>1.||(q>.72&&b>.55)||(q>.86&&b>.25))discard;vec3 e=q<.3?${lin(F.feuer[0])}:q<.42+.1*b?${lin(F.feuer[1])}:q<.55+.1*b?${lin(F.feuer[2])}:q<.74?${lin(F.feuer[3])}:${lin(F.feuer[4])};if(hs(vec2(floor(vO.x*9.),floor(vO.y*2.+zeit*26.)))>.93)e=vec3(1.);gl_FragColor=vec4(e,1.);gKante=vec4(.5,.5,0.,1.);`, { side: T.DoubleSide, transparent: true, depthWrite: false }, { ta: t }, 'uniform float ta;')); strahl.renderOrder = 6;
    const scheibe = new T.Mesh(new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), rohMit(`float b=bay(),r=length(vO.xz)+(ns(vO.xz*3.+zeit*3.)-.5)*.5,q=r/(2.7*ta+.01);if(q>1.||(q>.5&&b>1.7-q*1.6))discard;vec3 e=q<.35?${lin(F.feuer[1])}:q<.5+.1*b?${lin(F.feuer[2])}:q<.7?${lin(F.feuer[3])}:${lin(F.feuer[4])};gl_FragColor=vec4(e,1.);gKante=vec4(.5,.5,0.,1.);`, { transparent: true, depthWrite: false }, { ta: t }, 'uniform float ta;')); scheibe.position.y = .22; scheibe.renderOrder = 5; G.add(strahl, scheibe);
    return { auf(x) { t.value = Math.min(1, x * 1.6); }, ab(x) { s ??= funken(sc, ort, leicht ? 40 : 90, 2.2, 77); s.zeige(Math.min(1, .1 + x * .9)); t.value = 1 - x * .97; }, weg() { G.removeFromParent(); for (const m of G.children) { m.geometry.dispose(); m.material.dispose(); } s?.weg(); } };
  }

  // ---- Zweikampf und Einzelansicht ----
  const FELD = Object.fromEntries([...'EWGSV~HRPT'].map((f, i) => [f, i]));
  // Dieser Boden ist klein genug zum Übersetzen, also auch hier Funktionen statt Felder (siehe oben), sonst stürzt das S5 ab
  const ARTCODE_KLEIN = ARTCODE.replace(/=vec3\[\d+\]\((?:vec3\([^()]*\),?)+\);/g, '$&/*fp*/');
  const duellBoden = feld => mit(feld === '~'
    ? eigen({ roughness: .2 }, 'duellsee', `{vec2 p=vec2(vP.x,-vP.y);${KANTE}${reihe('Wa', F.wasser)}float fein=max(length(qx),length(qy)*.35),b=bay(),s=exp2(ceil(log2(16.*fein))),takt=floor(zeit*1.5),n=ns(p*vec2(.35,.9)+vec2(0.,takt*.03));vec3 e=Wa[int(clamp(floor(1.35+n*2.1-smoothstep(4.,26.,-p.y)*.9+(b-.5)*.5),1.,4.))];
      int k=must(p,0.,s,${NR.welle},.45,3.+mod(floor(zeit*.7),4.));if(k>0)e=k==3?Wa[4]:Wa[3];k=must(p,0.,s,${NR.glanz},.12,40.+mod(takt,5.));if(k>0)e=Wa[6];diffuseColor.rgb=e;}`)
    : eigen({ roughness: .2 }, 'duell' + feld + gruen, `{vec2 p=vec2(vP.x,-vP.y);${KANTE}float fein=max(length(qx),length(qy)*.35),b=bay(),s=exp2(ceil(log2(16.*fein))),y=0.,steil=.2,ad=0.;vec3 nf=vec3(0.,1.,0.);vec2 m1=vec2(9.);const int t1=${FELD[feld] ?? 0};${ARTCODE_KLEIN}diffuseColor.rgb=e;}`));
  /** Himmel in gestreuten Stufen, Wolken mit flachem Boden, ferne Berge und eine Baumreihe am Horizont */
  function himmel(sc, dir) {
    const auf = dir > 0, sa = auf ? 3 : 41, T_ = auf ? ['#48a29c', '#90d2c4', '#e2fbf0'] : ['#e2b171', '#f1cd92', '#fae5b8'], B1 = auf ? ['#3d8f94', '#2f7580'] : ['#c08a66', '#a06c58'], B2 = gruen ? ['#1c4231', '#142b2b', '#286038'] : ['#7e5c33', '#5b4229', '#a47c40'];
    const m = new T.Mesh(new T.PlaneGeometry(150, 70), rohMit(einzeln
      ? `float b=bay(),r=length(vO.xy+vec2(0.,5.))/26.+(b-.5)*.09;vec3 e=r<.33?${lin('#90d2c4')}:r<.62?${lin('#48a29c')}:r<.95?${lin('#20767f')}:${lin('#155468')};gKante=vec4(0.);gl_FragColor=vec4(e,1.);`
      : `vec2 q=vO.xy+vec2(0.,7.);float b=bay(),h=(q.y-1.)/15.+(b-.5)*.1;gKante=vec4(0.);vec3 e=h<.2?${lin(T_[2])}:h<.55?${lin(T_[1])}:${lin(T_[0])};
        vec2 so=q-vec2(${auf ? '-7.,8.' : '7.,7.'});float r=length(so);if(r<1.5)e=${lin('#fff3b4')};else if(r<2.4&&b<.5)e=${lin('#fff3b4')};
        if(wert>.5&&hs(floor(q*7.))>.994&&q.y>4.)e=vec3(1.);
        for(int i=0;i<7;i++){float a=float(i),z=hs(vec2(a,${sa}.));vec2 c=vec2((a-3.)*6.5+(z-.5)*4.+zeit*.1,4.5+5.5*hs(vec2(a,${sa + 4}.))),v=(q-c)/(.7+.6*z);v.y*=1.5;float w=-9.,l=0.;for(int k=0;k<5;k++){float t=float(k);vec2 o=v-vec2((t-2.)*.85,.25*sin(t*2.+a)+.35-.12*(t-2.)*(t-2.));float rr=.95-.12*abs(t-2.),d=rr-length(o);if(d>w){w=d;l=o.y/rr;}}if(w>0.&&v.y>-.28)e=l+(b-.5)*.4>.05?${lin('#f7f5ea')}:l+(b-.5)*.4>-.35?${lin('#c9cbc8')}:${lin('#9b9fa6')};}
        float g1=1.2+3.4*ns(vec2(q.x*.16+${sa}.,1.))+1.1*ns(vec2(q.x*.7+${sa}.,5.))+.25*ns(vec2(q.x*3.,2.));if(q.y<g1)e=g1-q.y<.35+.9*ns(vec2(q.x*1.7,q.y*.6))?${lin(B1[0])}:${lin(B1[1])};
        float x=q.x*1.5,z=floor(x),f=fract(x)-.5,ho=.7+1.1*hs(vec2(z,${sa}.))+.5*ns(vec2(q.x*.3,8.)),g2=ho-(hs(vec2(z,9.))>.45?abs(f)*2.6*step(.0,1.)+.12*fract(q.y*3.):f*f*3.4);g2=max(g2,.75+.3*ns(vec2(q.x*2.,4.)));if(q.y<g2+.4)e=q.y>g2+.16&&f<.12?${lin(B2[2])}:f<.05||b<.3?${lin(B2[0])}:${lin(B2[1])};gl_FragColor=vec4(e,1.);`));
    m.position.set(0, 7, -36); sc.add(m);
  }
  const vitrine = ({ boden }) => { boden.material = mit(eigen({ roughness: .2 }, 'sockel', `{${reihe('Ti', F.tinte)}float b=bay();vec3 nf=normalize(cross(dFdx(vP),dFdy(vP)));vec2 z=floor(vP.xz*3.),f=fract(vP.xz*3.);float o=step(.7,abs(nf.y)),q=o>.5?3.1+(hs(z)-.5)*1.3+(ns(vP.xz*8.)-.5):2.2+(ns(vP.xz*4.+vP.y*9.)-.5);if(o>.5&&(f.x<fwidth(vP.x)*3.||f.y<fwidth(vP.z)*3.))q=2.;diffuseColor.rgb=Ti[int(clamp(floor(q+(b-.5)*.4),1.,5.))];}`)); };

  return {
    ...stil, boden, wasser, tisch, merke, gras: nichts, steine: nichts, mauer, ruine, schleier, geist, schild, zeichnung, tafel: null, raster: [0, 0], stoff, rauch: leer, blitz: leer, wirkung, laut, satellit, orbital, duellBoden, himmel, vitrine,
    punktdichte: d => d / Math.ceil(d / (spar ? 1.34 : 2) - .01),
    weg() { stil.weg(); uferWeg(); for (const f of eigene) f.dispose(); },
  };
}
