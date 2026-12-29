// Tusche: Federstriche und Aquarell auf rauem Papier. Aufbau siehe doku/grafikstile.md.
import * as T from 'three';
import { lin, RAUSCH_GLATT as RAUSCH, bild, zufall, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { KOPF, AUS } from './gemeinsam/filter.js';
import { HAUFEN, kreis, schrumpfe } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';

const PAPIER = '#efe6d2', TINTE = '#1f2427';

// ---- Lichtrechnung: Lasuren. Schatten sind eine zweite, bläuliche Farbschicht mit fast scharfem Rand ----
tauscheShader({ bias: '.6', stoff: stoffBild(`float nachts=1.-smoothstep(.35,.9,hell.r);licht=mix(dunkel,hell,smoothstep(.12,.42,gLicht))*(.94+.08*oben);
      if(figur){ // Anstrich in der Farbe der Seite: Tiefen fast Tusche, Lichter fast Papier, kräftige Zeichen bleiben
        vec3 pa=vec3(.93,.88,.78);a=h<.3?mix(diffuse*.12+vec3(.01,.012,.015),diffuse*.75,smoothstep(.12,.3,h)):h<.46?mix(diffuse*.75,mix(diffuse,pa,.16),smoothstep(.3,.46,h)):mix(mix(diffuse,pa,.16),mix(diffuse,pa,.72),smoothstep(.46,.72,h));
        a=mix(a,satt,bunt*.3);a*=.9+.22*max(oben,0.);licht=mix(licht,vec3(.86,.88,.95),nachts*.42);
      }else if(bild){vec3 t=pow(a,vec3(.6));float g=dot(t,vec3(.3,.55,.15));a=mix(vec3(g)*vec3(1.08,1.,.88),t,.92)*1.2+vec3(.03,.028,.02);}`) });

// ---- Bildfilter ----
// Körnung und Zittern hängen an der Karte statt am Bildschirm: Jeder Bildpunkt fragt nach seinem Ort in der Kartenebene. Das Muster hat immer dieselbe
// Grösse in Bildpunkten, beim Zoomen blendet es zwischen zwei Stufen um. So wandert das Papier mit und nichts flimmert.
const filter = spar => KOPF + RAUSCH + `uniform mat4 zurueck;
vec2 ebene(vec2 u){vec4 a=zurueck*vec4(u*2.-1.,-1.,1.),b=zurueck*vec4(u*2.-1.,1.,1.);a/=a.w;b/=b.w;return mix(a,b,(.3-a.y)/(b.y-a.y)).xz;}
float korn(vec2 q,float s,float weit){float o=log2(s*weit),i=floor(o),k=exp2(-i);return mix(ns(q*k+17.3),ns(q*k*.5+17.3),o-i);}
vec3 nrm(vec4 k){vec3 n=vec3(k.xy*2.-1.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));return n;}
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;
  vec2 q;float m;if(ist>.5){q=gl_FragCoord.xy/gr;m=1.;}else{q=ebene(vUv);m=max(length(dFdx(q)),1e-5)*gr;}
  float k1=korn(q,m,2.6),k2=korn(q+31.,m,11.),k3=korn(q+77.,m,60.);
  // Die Feder zittert und drückt ungleich
  vec2 u=vUv+(vec2(korn(q+5.,m,15.),korn(q+50.,m,15.))-.5)*2.6*px*gr;float druck=korn(q+90.,m,24.);
  float r=gr*(ist>.5?1.5:clamp(.024/m,.62,1.3))*(.72+.62*druck);
  vec4 k0=texture2D(tK,u);float d0=ld(u),aussen=0.,innen=0.,saum=0.;vec3 n0=nrm(k0);
  for(int i=0;i<${spar ? 6 : 12};i++){float w=float(i)*${spar ? '1.0472' : '.5236'};vec2 v=u+vec2(cos(w),sin(w))*px*r;vec4 k=texture2D(tK,v);float d=ld(v),id=step(.012,abs(k.b-k0.b));
    aussen+=max(id,step(.34+d0*.004,abs(d-d0))*(1.-ist*step(k.b+k0.b,.01)))*step(d,d0+.07)*step(k.a,.4);
    if(k0.b>.05)innen+=(1.-id)*smoothstep(.22,.5,1.-dot(nrm(k),n0));}
  aussen/=${spar ? '6.' : '12.'};innen/=${spar ? '6.' : '12.'};${spar ? '' : `
  // Pigment sammelt sich innen am Rand jeder Farbfläche
  if(k0.b>.05)for(int i=0;i<6;i++){float w=float(i)*1.0472+.4;vec2 v=u+vec2(cos(w),sin(w))*px*r*3.;saum+=step(.012,abs(texture2D(tK,v).b-k0.b))*step(d0,ld(v)+.07);}saum/=6.;`}
  float frei=1.-smoothstep(.4,.8,texture2D(tK,vUv).a);vec3 c=clamp(texture2D(tF,vUv).rgb,0.,1.);
  c=pow(c,vec3(.4545));float dicht=(k3-.5)*.42+(k2-.5)*.3+(k1-.5)*.34+saum*.55;c=clamp(c-(c-c*c)*dicht*mix(.35,1.,frei),0.,1.);
  c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.1);c=mix(c,vec3(.937,.902,.824)*mix(1.,.5,wert),.07)*(.965+.055*k1);
  float l=max(smoothstep(.1,.3,aussen)*(.8+.2*druck),smoothstep(.12,.5,innen)*(.3+.42*druck)*clamp(.03/m*(ist>.5?40.:1.),.18,1.))*frei;
  c=mix(c,mix(vec3(.105,.125,.14),vec3(.03,.04,.08),wert)+c*.1,l*.93);
  if(s<11.*gr){float t=s/gr+(ns(gl_FragCoord.xy/gr*.035)-.5)*3.4;vec3 p=mix(vec3(.937,.902,.824),vec3(.62,.64,.7),wert)*(.95+.07*k1);c=mix(p,c,smoothstep(4.4,5.2,t));c=mix(c,vec3(.12,.14,.155),(1.-smoothstep(.5,1.3,abs(t-5.6)))*.92);}
  gl_FragColor=vec4(pow(c,vec3(2.2)),1.);${AUS}}`;

// Bausteine der Bodenbilder: saubere Striche, die in der Ferne verblassen statt zu flimmern
const STRICHE = `float fw=max(length(fwidth(p))*.62,1e-4);
#define ZUG(d,b) ((1.-smoothstep((b)-fw*.5,(b)+fw*.9,d))*min(1.,(b)*2.4/fw))
`;
/** Lasur aus zwei Farben: weiche Verläufe und Wasserränder, an denen das Pigment dunkler steht */
const LASUR = `float la=ns(p*.42+3.)*.6+ns(p*1.25+17.)*.28+ns(p*3.7+9.)*.12;e=mix(e,e2,smoothstep(.3,.68,la));
  float lb=ns(p*.3+41.)*.62+ns(p*.95+8.)*.26+ns(p*4.1)*.12,lr=lb-.5;e*=1.-.2*smoothstep(-.07,0.,lr)*(1.-smoothstep(0.,max(.012,fw*.6),lr));e=mix(e,e*1.07,step(0.,lr));
`;
/** Grasbüschel mit der Feder: drei Halme je Büschel. dichte 0 bis 1 */
const BUESCHEL = (mass, dichte) => `{vec2 z=p*${mass},zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.),g=fwidth(z.x)*.5+1e-4;zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.5;float y=-zf.y+.12,o=.1+.1*h,k=min(abs(zf.x-y*.12),min(abs(zf.x+.05+y*.5),abs(zf.x-.05-y*.55)));
  float t=(1.-smoothstep(.012,.012+g*1.5,k))*step(abs(zf.y),o)*step(1.-${dichte},h)*min(1.,.03/g);tu=max(tu,t*.72);}`;
/** Grosse Büschel für Zweikampf und Einzelansicht: fünf spitz zulaufende, gebogene Halme, in die Tiefe gestreckt, damit sie aufrecht wirken */
const HALME = (mass, dichte) => `{vec2 z=p*vec2(${mass},${mass}*.42),zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.),g=max(fwidth(z.x),fwidth(z.y))*.6+1e-4;zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.45;float y=(-zf.y+.2)/(.3+.12*h),k=9.;for(int i=0;i<5;i++){float a=float(i)-2.,r=hs(zi+a*3.1+40.);k=min(k,abs(zf.x-a*.018-(a*.07+(r-.5)*.07)*y*y)+max(0.,y-.62-.38*r)*3.);}
  tu=max(tu,(1.-smoothstep(0.,g,k-.011*(1.-y*.8)))*step(0.,y)*step(y,1.)*step(1.-${dichte},hs(zi+21.))*min(1.,.03/g));}`;
/** Punkte und kleine Ringe */
const TUPFEN = (mass, dichte, ring) => `{vec2 z=p*${mass},zi=floor(z),zf=fract(z)-.5;float h=hs(zi+23.),g=fwidth(z.x)*.6+1e-4;zf-=(vec2(hs(zi+17.),hs(zi+31.))-.5)*.5;float d=length(zf*vec2(1.,1.25));tu=max(tu,(1.-smoothstep(.02,.02+g,${ring ? 'abs(d-.07-.09*h)' : 'd-.02*h'}))*step(1.-${dichte},hs(zi+5.))*min(1.,.05/g)*.6);}`;

// ---- Schilder und Tafeln ----
const SEITE = { '#5aa0f2': '#4a86c0', '#f0553c': '#cf4c38', '#5fd0a8': '#38a583' }, RAND = { '#5aa0f2': '#6fb1ee', '#f0553c': '#f0644c', '#5fd0a8': '#5cd0a4' };
const SCHRIFT = '"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,"DejaVu Serif",serif';
/** Federzug: eine Linie mit ungleicher Stärke, als Fläche gefüllt */
function feder(g, L, dick, farbe, rn) {
  g.fillStyle = farbe; const l = [], r = [];
  L.forEach(([x, y], i) => { const [a, b] = L[Math.max(0, i - 1)], [c, d] = L[Math.min(L.length - 1, i + 1)], w = Math.atan2(d - b, c - a), k = dick * (.32 + .5 * rn()), X = x + (rn() - .5) * dick * .5, Y = y + (rn() - .5) * dick * .5; l.push([X - Math.sin(w) * k, Y + Math.cos(w) * k]); r.unshift([X + Math.sin(w) * k, Y - Math.cos(w) * k]); });
  g.beginPath(); for (const p of [...l, ...r]) g.lineTo(...p); g.closePath(); g.fill();
}
const strecke = (P, n = 7) => P.slice(1).flatMap((b, i) => Array.from({ length: n }, (_, k) => [P[i][0] + (b[0] - P[i][0]) * k / n, P[i][1] + (b[1] - P[i][1]) * k / n])).concat([P.at(-1)]);
/** Schild einer Einheit: getuschte Plakette, Rand und Zeichen in der Farbe der Seite */
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const f = SEITE[farbe] ?? farbe, hell = RAND[farbe] ?? farbe, rn = zufall(lp * 13 + seite.charCodeAt(0));
  g.globalAlpha = matt ? .66 : 1; const K = (x, y, b, h, r = 9) => { g.beginPath(); g.roundRect(x, y, b, h, r); };
  K(6, 5, 182, 68); g.fillStyle = TINTE; g.fill(); K(10, 9, 174, 60, 6); g.fillStyle = f; g.fill(); K(62, 13, 118, 52, 4); g.fillStyle = '#20262b'; g.fill();
  g.fillStyle = '#fbf6e9'; g.beginPath(); for (const p of seite === 'B' ? [[37, 16], [55, 39], [37, 62], [19, 39]] : [[37, 17], [56, 58], [18, 58]]) g.lineTo(...p); g.fill();
  g.fillStyle = lp < 35 ? '#ff9a7c' : '#fbf6e9'; g.font = '800 43px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 101 : 121, 37); if (zeichen) { g.fillStyle = '#ffd27a'; g.font = '800 31px system-ui,sans-serif'; g.fillText(zeichen, 158, 37); }
  g.fillStyle = '#4a5157'; g.fillRect(66, 58, 110, 6); g.fillStyle = lp < 35 ? '#ff7a58' : hell; g.fillRect(66, 58, 1.1 * lp, 6);
  if (rg) { K(196, 5, 64, 68); g.fillStyle = TINTE; g.fill(); K(200, 9, 56, 60, 6); g.fillStyle = '#e9d9ae'; g.fill(); g.save(); g.filter = 'brightness(.42) saturate(1.3)'; winkel(g, 228, 39, rg); g.restore(); feder(g, strecke([[203, 66], [253, 66]]), 2.5, f, rn); }
}
/** Übrige Beschriftungen: 'frage' (letzte bekannte Position), 'bau' (Buchstabe über Gebäuden), 'text' (Schadenszahlen) */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba') {
  const g = c.getContext('2d'), rn = zufall(String(s).length * 97 + 5);
  if (was === 'text') { g.clearRect(0, 0, c.width, c.height); g.lineJoin = 'round'; g.lineWidth = 15; g.strokeStyle = TINTE; g.strokeText(s, 192, 48); g.fillStyle = farbe; g.fillText(s, 192, 48); return; }
  const m = c.width / 2, frage = was === 'frage'; g.clearRect(0, 0, c.width, c.height); g.fillStyle = frage ? '#f6efdd' : '#262c31'; g.beginPath(); g.arc(m, m, m * .8, 0, 7); g.fill();
  feder(g, kreis(m, m, m * .82, 26, 1.03), m * .17, frage ? TINTE : RAND[farbe] ?? farbe, rn);
  g.fillStyle = frage ? TINTE : '#fbf6e9'; g.font = `800 ${m * (s.length > 1 ? .72 : .98)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(frage ? '?' : s, m, m * 1.06);
}

/** Kleid der Seite: variablen für Menüs und Anzeigen, css für alles Weitere */
const FASER = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='a'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .27 0 0 0 0 .16 0 0 0 .5 -.17'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23a)'/%3E%3C/svg%3E")`;
export const kleid = {
  variablen: { '--dunkel': PAPIER, '--hell': '#23282b', '--matt': '#5d5a4e', '--text': '#3a3b37', '--leise': '#6a6656', '--akzent': '#9c4a22', '--auf-akzent': '#fff8e8', '--A': '#2f6cab', '--B': '#bb3b29', '--leiste': '#efe6d2f2', '--knopf': '#e2d5b9', '--feld': '#ddd0b3', '--eingabe': '#f8f2e3', '--linie': '#8d8168', '--schleier': '#d9cdb3b8', '--balken': '#cfc2a6', '--vitrine': PAPIER, '--schrift': SCHRIFT, '--radius': '6px', '--radius-gross': '8px' },
  css: `
html[data-stil=tusche]{font-variant-numeric:lining-nums}
html[data-stil=tusche] body{font-family:${SCHRIFT}}
header,footer,#blatt:not(.durch):not(.titel),#blatt.durch>div,.reihe.unten{background-image:${FASER}}
header{border-bottom:3px double #23282b}header::after{content:'';position:absolute;left:0;right:0;bottom:-7px;height:3px;background:var(--seite)}
footer{border-top:3px double #23282b}@media(min-width:800px){footer{border:2px solid #23282b;border-bottom:0;border-radius:8px 8px 0 0;outline:1px solid #23282b;outline-offset:-6px}}
button{border:1.5px solid #23282b;border-radius:14px 5px 12px 6px/6px 12px 5px 14px;box-shadow:inset 0 -9px 14px -9px #8d744680}
button.haupt{box-shadow:inset 0 -10px 14px -8px #5c220ab0}
#menue,.intro .weg{border:0;box-shadow:none}
#blatt.durch>div{border:2px solid #23282b;outline:1px solid #23282b;outline-offset:-7px;box-shadow:0 6px 22px #3a2f1a55}
#blatt h2,#blatt h3{letter-spacing:.01em}#blatt h2{border-bottom:1.5px solid #23282b;padding-bottom:6px}
#blatt.titel button:not(.haupt){background:#efe6d2ee}#blatt.titel button{border-color:#14181a}
#vitrine{border:2px solid #23282b;border-radius:4px}
#blatt dd,.gegner i{border:1.5px solid #23282b}#blatt dd span{line-height:23px}#blatt dd i{opacity:.42}
#schritte span{border:1px solid #8d8168}#schritte .jetzt{border-color:#23282b}
.intro button{color:#23282b}.intro .weg{color:#fff4e0;background:#14181ab0}
.gegner{border-top:0;text-shadow:none;isolation:isolate;padding:16px 20px;color:#23282b}.quer .gegner+.gegner{border-left:0}
.gegner::before{content:'';position:relative;z-index:-1;grid-area:1/1/4/3;margin:-8px -10px;border:2px solid #23282b;border-left:9px solid var(--seite);background:#f4ecdaf0}
.gegner b{grid-area:1/1}.gegner span{grid-area:1/2}.gegner i{grid-area:2/1/3/3;height:12px;border-radius:2px}.gegner em{grid-area:3/1/4/3;color:#4d4b41}
.gegner.treffer{animation:none}
.welt,.ort text{font-family:system-ui,sans-serif}.welt{border:2px solid #23282b;border-radius:4px}.stand b{color:#23282b}
`,
};

export function macheStil(werte) {
  const { W, H, gruen, leicht, spar } = werte, einzeln = W * H === 1;
  const g = macheGeruest('tusche', {
    seite: leicht ? { '#5aa0f2': '#62a0da', '#f0553c': '#e05c46', '#5fd0a8': '#4cba95' } : SEITE, filter: { dann: filter(spar) }, lichter: ['#fffaf0', '#8b8fa8', '#a8b5d8', '#566088', '#d9ccb0'], weich: leicht ? 0 : 1.6, modelle: 'bewuchs', rauschen: RAUSCH,
  }, werte), { wert, std, eigen, roh, bodenStoff, HEX, wahl, macheLaut, stil } = g;
  const setze = (m, s) => { if (m) m.material = s; }, zf = v => v.toFixed(3);

  // ---- Abstand zum Ufer: aus dem Netz des Geländes gerechnet, für Wellenlinien und nassen Saum ----
  const ufer = { value: new T.DataTexture(new Uint8Array([255]), 1, 1, T.RedFormat) }, masse = { value: new T.Vector2(1, 1) }; ufer.value.needsUpdate = true;
  function merke(G) {
    const { width: B, height: L, widthSegments: b, heightSegments: l } = G.parameters, P = G.attributes.position, n = b + 1, m = l + 1, D = new Float32Array(n * m).fill(9), dx = B / b, dz = L / l, S = .13, d2 = Math.hypot(dx, dz);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i, h = P.getY(k) - S; for (const [q, o, da] of [[1, dx, i < b], [n, dz, j < l]]) if (da) { const h2 = P.getY(k + q) - S; if (h * h2 <= 0) { const t = h === h2 ? 0 : h / (h - h2); D[k] = Math.min(D[k], t * o); D[k + q] = Math.min(D[k + q], (1 - t) * o); } } }
    const zieh = (i, j, s) => { const k = j * n + i, v = (a, c, o) => { if (a >= 0 && a < n && c >= 0 && c < m) D[k] = Math.min(D[k], D[c * n + a] + o); }; v(i - s, j, dx); v(i, j - s, dz); v(i - s, j - s, d2); v(i + s, j - s, d2); };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) zieh(i, j, 1); for (let j = m - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) zieh(i, j, -1);
    ufer.value.dispose(); const t = ufer.value = new T.DataTexture(new Uint16Array(n * m).map((_, i) => T.DataUtils.toHalfFloat(D[i])), n, m, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; masse.value.set(B, L);
  }
  const UFER = { uniforms: { ufer, masse }, kopf: 'uniform sampler2D ufer;uniform vec2 masse;' };

  // ---- Boden. Reihenfolge: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer ----
  const ART = [gruen ? '#b3bd84' : '#dcc798', gruen ? '#97aa70' : '#b3aa66', '#bcae98', '#e8c88e', '#ab93b4', '#c9b27e', '#f3dda6', '#cdc3b2', '#aaa49a', '#bfac94'];
  const ART2 = [gruen ? '#9dac6c' : '#cfb67f', gruen ? '#7f9660' : '#98985a', '#9d8f7b', '#dcb074', '#8b7298', '#b49a68', '#e9c98c', '#b1a694', '#938e88', '#a5917a'];
  const boden = () => bodenStoff(HEX('.34') + STRICHE + `vec3 e=${wahl(ART)},e2=${wahl(ART2)};float tu=0.,rau=ns(p*6.);${LASUR}
  if(t1==0){${BUESCHEL('1.55', gruen ? '.5' : '.34')}${TUPFEN('2.3', '.12', false)}}
  if(t1==1){${BUESCHEL('1.9', '.6')}}
  if(t1==3){float y=p.y*1.35+sin(p.x*1.7+floor(p.y*.7)*2.)*.2+ns(p*.8)*.9,d=abs(fract(y)-.5);tu=max(tu,ZUG(d*.74,.012)*smoothstep(.45,.6,ns(p*vec2(.8,1.6)+5.))*.55);e*=1.-.12*smoothstep(.0,.5,fract(y));${TUPFEN('2.7', '.2', false)}}
  if(t1==4){${TUPFEN('2.2', '.55', true)}e=mix(e,vec3(.5,.62,.3),.35*smoothstep(.55,.75,ns(p*1.7+60.)));}
  if(t1==6){${TUPFEN('3.1', '.3', false)}tu=max(tu,ZUG(abs(gitter-.17-.02*rau),.009)*.6);e=mix(e,e*.86,smoothstep(.1,.0,abs(gitter-.02)));e*=1.+.7*wert;}
  if(t1==8){vec2 f=abs(fract(p*vec2(1.7,1.7)+vec2(floor(p.y*1.7)*.5,0.))-.5);tu=max(tu,ZUG((.5-max(f.x,f.y))/1.7,.008)*.55*smoothstep(.3,.5,ns(p*2.+4.)));vec2 v=w-m1;float s=ZUG(max(abs(v.y)-.035,abs(abs(v.x)-.43)-.2),.0+.012);e=mix(e,vec3(.86,.8,.66),s*.8);}
  if(t1==7){vec2 f=abs(fract(p*1.5+vec2(floor(p.y*1.5)*.5,0.))-.5);tu=max(tu,ZUG((.5-max(f.x,f.y))/1.5,.009)*.6*step(.42,ns(p*1.2)));}
  if(t1==9||t1==7){${TUPFEN('1.9', '.4', true)}}
  if(t1==2||steil>.3&&t1!=5&&t2!=5){vec3 f=mix(${lin('#c9baa2')},${lin('#8f8474')},smoothstep(.3,.7,ns(vec2(p.x+p.y,vP.y*2.)*1.3)));float y=vP.y*2.6+ns(p*1.6)*1.7,d=abs(fract(y)-.5);float z=ZUG(d*.3,.012)*smoothstep(.4,.55,ns(p*2.3+4.));float kl=t1==2?1.:smoothstep(.3,.36,steil);e=mix(e,f,kl);tu=max(tu*(1.-kl),z*kl*.7);}
  // Pigmentrand an der Grenze zweier Geländearten
  if(t1!=t2&&t1!=5&&t2!=5){e*=1.-.3*exp(-grenze*26.)-.1*exp(-grenze*5.);tu=max(tu,ZUG(grenze,.007+.008*rau)*.42*step(.3,ns(p*2.2+8.)));}
  tu=max(tu,ZUG(gitter,.006+.012*rau)*(.34+.4*ns(p*1.8+70.)));
  // Ufer: nasser Saum und Federstrich
  float nass=texture2D(ufer,p/masse+.5).r;if(vP.y<.5&&(t1==5||t2==5)&&nass<2.){float o=step(.13,vP.y);e=mix(e,mix(${lin('#cdb57e')},${lin('#a58d5e')},smoothstep(.0,.3,.34-vP.y)),smoothstep(.5,.32,vP.y)*.85);tu=max(tu,o*ZUG(abs(nass-.05-.05*ns(p*3.)),.012+.014*rau)*.8);
    float a=fract((p.x+p.y*.6)*5.+ns(p*3.)*2.);tu=max(tu,o*ZUG(abs(a-.5)*.2,.01)*step(nass,.12+.22*ns(p*7.))*.6);}
  e*=mix(1.,.8,step(0.,aus)*.5);diffuseColor.rgb=mix(e,vec3(.016,.021,.024),tu);`.replace(/\/\/.*$/gm, ''), UFER);
  const WASSER = d => `${STRICHE}vec3 e;float rau=ns(p*3.),be=(ns(p*1.1+zeit*.14)-.5)*.16+(ns(p*2.7-zeit*.1)-.5)*.07,d=${d},t=d+be;
  e=mix(${lin('#93c6ba')},${lin('#5aa3b2')},smoothstep(.02,.42,t));e=mix(e,${lin('#3f7898')},smoothstep(.35,1.15,t+(ns(p*.6)-.5)*.6));
  float lr=ns(p*.5+zeit*.02)*.65+ns(p*1.7+5.)*.35-.5;e*=1.-.2*smoothstep(-.09,0.,lr)*(1.-smoothstep(0.,.02,lr));
  float w=0.,l=0.;w=max(w,ZUG(abs(t-.1),.013+.013*rau)*.95);l=max(l,ZUG(abs(t-.17),.01)*step(.35,ns(p*1.6+3.))*.8);w=max(w,ZUG(abs(t-.31),.011)*smoothstep(.38,.5,ns(p*1.2+zeit*.05+9.))*.85);l=max(l,ZUG(abs(t-.37),.009)*smoothstep(.45,.55,ns(p*1.2+zeit*.05+9.))*.6);w=max(w,ZUG(abs(t-.58),.009)*smoothstep(.5,.6,ns(p*1.1-zeit*.04+20.))*.7);
  if(d>.7){float y=p.y*1.5+sin(p.x*2.6+floor(p.y*1.5)*1.9+zeit*.4)*.13,k=abs(fract(y)-.5)*.66,o=smoothstep(.56,.66,ns(vec2(p.x*.9+zeit*.1,floor(y)*3.7)));w=max(w,ZUG(k,.013)*o*.6);l=max(l,ZUG(abs(k-.045),.007)*o*step(.5,fract(y))*.5);}
  e=mix(e,${lin('#173a52')},l*.8);e=mix(e,vec3(.92,.95,.9),w);diffuseColor.rgb=e;`;
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);${WASSER('texture2D(ufer,p/masse+.5).r')}`, UFER);

  // ---- Blatt: Papierrand mit doppelter Tuschelinie, darunter der Zeichentisch ----
  const formen = [];
  function tisch([schnitt, rahmen, marken, platte]) {
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2, flatShading: false }, 'schnitt', `vec2 p=vec2(abs(vP.x)>abs(vP.z)?vP.z:vP.x,vP.y);${STRICHE}float t=-vP.y+(ns(p*vec2(1.3,.4))-.5)*.34;vec3 e=mix(${lin('#c79a63')},${lin('#a4784c')},smoothstep(-.4,.1,t));e=t>.42?${lin('#8b6d50')}:e;e*=.86+.28*ns(p*vec2(2.,5.));float d=min(abs(t+.12),min(abs(t-.42),abs(t-.8)));diffuseColor.rgb=mix(e,vec3(.03),ZUG(d,.016)*.8*step(.25,ns(p*2.+3.)));`));
    if (rahmen) {
      rahmen.geometry.computeBoundingBox(); const { x, z } = rahmen.geometry.boundingBox.max, b = 1.35, o = -.2, form = new T.Shape([[-x, -z], [x, -z], [x, z], [-x, z]].map(q => new T.Vector2(...q))); form.holes.push(new T.Path([[b - x, b - z], [b - x, z - b], [x - b, z - b], [x - b, b - z]].map(q => new T.Vector2(...q))));
      rahmen.geometry.dispose(); rahmen.geometry = new T.ShapeGeometry(form).rotateX(-Math.PI / 2).translate(0, o, 0); formen.push(rahmen.geometry);
      // i: Abstand zum Kartenrand, a: Abstand zum Blattrand
      rahmen.material = eigen({ roughness: .2, flatShading: false }, `blatt${zf(x)},${zf(z)}`, `vec2 p=vP.xz;${STRICHE}vec2 q=abs(p)-vec2(${zf(x - b)},${zf(z - b)});float i=max(q.x,q.y),a=${zf(b)}-i,wo=(ns(p*1.4)-.5)*.03;vec3 e=${lin(PAPIER)}*(.93+.12*ns(p*.5));
        e=mix(e,e*vec3(.84,.76,.62),smoothstep(.62,1.,ns(p*.33+7.)*.8+ns(p*1.9)*.2)*.7);e*=1.-.35*exp(-i*9.)-.1*exp(-a*7.);
        float l=max(ZUG(abs(i-.2+wo),.021)*.95,ZUG(abs(i-.31+wo),.009)*.8);l=max(l,ZUG(abs(a-.16+wo),.009)*.75);diffuseColor.rgb=mix(e,vec3(.016,.021,.024),l);`);
    }
    for (const m of [rahmen, platte]) if (m) m.receiveShadow = false; // Papier bleibt flach, auch neben hohen Bergen
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: '#2a2f31', transparent: true, opacity: .88, depthWrite: false }));
    setze(platte, eigen({ roughness: .2, flatShading: false }, 'tisch', `vec2 p=vP.xz;${STRICHE}vec3 e=${lin('#d8caac')},e2=${lin('#c8b793')};${LASUR}vec2 f=abs(fract(p/3.)-.5)*3.;diffuseColor.rgb=mix(e,vec3(.12,.1,.07),ZUG(1.5-max(f.x,f.y),.012)*.42);`));
  }

  // ---- Bewuchs: Listen aus karte.js, jede Zeile ein Halm oder Stein, [4] bis [6] Grösse, [8] Farbe ----
  const gras = L => L.filter((_, i) => i % 16 === 0).map((q, i) => { q[4] *= 1.5; q[5] *= 1.5; q[8] = new T.Color(i % 3 ? (gruen ? '#6f8440' : '#a08a4e') : '#3c4a2c'); return q; });
  const steine = L => L.filter((_, i) => i % 5 === 0).map((q, i) => { q[4] *= 1.2; q[8] = new T.Color(i % 2 ? '#c4b69e' : '#a3978a'); return q; });
  const mauer = () => eigen({ flatShading: false }, 'mauer', `{vec3 c=vColor.rgb;float mx=max(c.r,max(c.g,c.b));bool zi=c.r>c.g*1.58;vec3 e=zi?mix(${lin('#c48a62')},${lin('#a4694a')},ns(vM*3.)):mix(${lin('#d8ccb6')},${lin('#b3a692')},ns(vM*2.4+vP.xz));
    if(zi){vec2 z=vM/vec2(.17,.085);z.x+=.5*mod(floor(z.y),2.);vec2 f=abs(fract(z)-.5),g=fwidth(z);float l=max(smoothstep(.44-g.y,.46,f.y),smoothstep(.46-g.x,.48,f.x));e=mix(e,e*.42,l*min(1.,.4/max(g.x,g.y))*step(.35,ns(vM*7.)));}
    diffuseColor.rgb=e*(.82+.3*smoothstep(.02,.5,mx));}`, { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });

  // ---- Nebel, letzte bekannte Position, eigene Stoffe ----
  const schleier = () => roh(`vec2 p=vO.xz;${STRICHE}float y=(p.x+p.y*1.15)*2.4+ns(p*1.1)*.7,l=ZUG(abs(fract(y)-.5)*.29,.012+.01*ns(p*2.));float n=ns(p*.7)*.6+ns(p*2.1)*.4;vec3 e=mix(mix(${lin('#75798a')},${lin('#5d6274')},n),mix(${lin('#1e2338')},${lin('#141829')},n),wert);gl_FragColor=vec4(mix(e,mix(${lin('#2b303c')},${lin('#070a16')},wert),l*.75),.66+.08*n);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => eigen({ color: '#efe6d2', transparent: true, opacity: .78 }, 'geist', 'diffuseColor.rgb*=1.+.8*wert;');
  const flaeche = (n, code) => { const m = roh(code, { transparent: true, depthWrite: false, side: T.DoubleSide }); if (n.map) m.map = null; return m; };
  /** Flutwasser: Die gefluteten Felder werden einmal weich in ein kleines Bild gemalt, daraus kommt der Abstand zum Rand für die Uferlinien */
  function flutwasser(normal) {
    const c = document.createElement('canvas'), rand = { value: new T.CanvasTexture(c) }, lage = { value: new T.Vector4(0, 0, 1, 1) }, m = flaeche(normal, `vec2 p=vO.xz;float a=texture2D(rand,(p-lage.xy)/lage.zw).r,ab=mix(.155*log(max(a,.5)/max(1.-a,.004)),.8+.4*ns(p*.4),smoothstep(.93,.985,a));${WASSER('ab').replace('diffuseColor.rgb=e;', '')}e*=mix(1.,.42,wert);gl_FragColor=vec4(e,.88);gKante=vec4(0.);`);
    c.width = c.height = 1; m.uniforms = { ...m.uniforms, rand, lage }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', 'uniform sampler2D rand;uniform vec4 lage;varying vec3 vO;'); let da = null;
    m.onBeforeRender = (_, sc, cam, geo) => {
      if (da === geo) return; da = geo; geo.computeBoundingBox(); const { min, max } = geo.boundingBox, P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, K = 20, q = c.getContext('2d');
      lage.value.set(min.x - 1, min.z - 1, max.x - min.x + 2, max.z - min.z + 2); c.width = Math.ceil(lage.value.z * K); c.height = Math.ceil(lage.value.w * K); q.fillStyle = '#000'; q.fillRect(0, 0, c.width, c.height); q.filter = `blur(${K / 4}px)`; q.fillStyle = '#fff'; q.beginPath();
      for (let i = 0; i < n; i += 3) { const E = [0, 1, 2].map(k => { const v = I ? I.getX(i + k) : i + k; return [(P.getX(v) - lage.value.x) * K, (P.getZ(v) - lage.value.y) * K]; }), dreh = (E[1][0] - E[0][0]) * (E[2][1] - E[0][1]) - (E[2][0] - E[0][0]) * (E[1][1] - E[0][1]); if (dreh < 0) E.reverse(); E.forEach((e, k) => q[k ? 'lineTo' : 'moveTo'](...e)); q.closePath(); }
      q.fill(); rand.value.dispose(); rand.value = new T.CanvasTexture(c); rand.value.flipY = false;
    };
    m.addEventListener('dispose', () => rand.value.dispose()); return m;
  }
  /** Stoffe, die sonst aus dem Code kommen. Nichts zurückgeben heisst: der gewohnte bleibt */
  const stoff = (was, normal, w) => {
    if (was === 'damm') return std({ color: '#c2b7a2' }); if (was === 'mine') return std({ color: '#3b4146' }); if (was === 'stahl') return std({ color: '#8a7762' }); if (was === 'truemmer') return std({ color: '#4d4438' });
    if (was === 'wrack') { normal.color.set('#7a7064'); return normal; }
    if (was === 'flut') return flutwasser(normal);
    if (RAND[w] && 'color' in normal && was !== 'feld') normal.color.set(RAND[w]);
  };

  // ---- Wirkungen: nasse Farbkleckse mit dunklem Pigmentrand ----
  const klecks = (q, P, farbe, rand) => { for (const [k, f, a] of [[1, rand, .95], [.9, farbe, 1]]) { q.globalAlpha = a; q.fillStyle = f; for (const [x, y, r] of P) { q.beginPath(); q.arc(x, y, r * k, 0, 7); q.fill(); } } q.globalAlpha = 1; };
  const ballen = HAUFEN.map(([x, y, r]) => [x * 8, y * 8, r * 8]);
  const rauch = bild(256, 256, q => { const rn = zufall(12); klecks(q, ballen, '#efe7d6', '#4a4c50'); q.globalCompositeOperation = 'source-atop'; for (const [x, y, r] of ballen) { const v = q.createRadialGradient(x - r * .25, y - r * .35, r * .3, x, y, r); v.addColorStop(0, '#fffaf0d0'); v.addColorStop(.75, '#9a98a030'); v.addColorStop(1, '#6d6a7260'); q.fillStyle = v; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); const w = 3.3 + rn() * 1.2; feder(q, Array.from({ length: 7 }, (_, i) => [x + Math.cos(w + i * .24) * r * .93, y + Math.sin(w + i * .24) * r * .93]), 3, '#3a3d42', rn); } });
  const spritzer = (q, rn, farbe, n) => { q.fillStyle = farbe; for (let i = 0; i < n; i++) { const w = rn() * 6.283, d = 84 + rn() * 38, r = 1.5 + rn() * rn() * 6; q.beginPath(); q.ellipse(128 + Math.cos(w) * d, 128 + Math.sin(w) * d, r * 1.8, r, w, 0, 7); q.fill(); } };
  /** Feuer: ein unregelmässiger nasser Fleck mit Pigmentrand, darüber Federzüge nach aussen */
  const feuer = (n, ra, F, saat) => bild(256, 256, q => {
    const rn = zufall(saat), R = Array.from({ length: n * 2 }, (_, i) => ra * (i % 2 ? .56 + rn() * .14 : .76 + rn() * .24)), rand = k => { q.beginPath(); for (let i = 0; i <= R.length; i++) { const p = j => { const w = j / R.length * 6.283, r = R[j % R.length] * k; return [128 + Math.cos(w) * r, 128 + Math.sin(w) * r]; }, [a, b] = p(i), [c, d] = p(i + 1); q.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2); } };
    rand(1); q.fillStyle = F[2]; q.fill(); rand(.95); const v = q.createRadialGradient(128, 128, 6, 128, 128, ra * .9); v.addColorStop(0, '#fffbe9'); v.addColorStop(.34, F[0]); v.addColorStop(.7, F[1]); v.addColorStop(1, F[1]); q.fillStyle = v; q.fill();
    for (let i = 0; i < n * 2; i++) { const w = (i + rn() * .7) / n * 3.14159, a = ra * (.5 + rn() * .2), b = ra * (.82 + rn() * .24); feder(q, strecke([[128 + Math.cos(w) * a, 128 + Math.sin(w) * a], [128 + Math.cos(w + .05) * b, 128 + Math.sin(w + .05) * b]], 5), 3.6, TINTE, rn); }
    spritzer(q, rn, TINTE, 12); spritzer(q, rn, F[1], 9);
  });
  const blitz = feuer(9, 114, ['#ffe08a', '#f0a04c', '#d0682f'], 41), treffer = feuer(12, 122, ['#ffd27a', '#e8763a', '#b43a22'], 7);
  const wirkung = schrumpfe({ tone: (c, hell) => c.lerp(new T.Color('#ffffff'), hell ? .75 : .72) }), laut = macheLaut(treffer);

  /** Satellit: Ein Federkreis zieht sich um das Ziel, darin eine nasse Lasur in der Farbe des Einsatzes */
  async function satellit(sc, ort, { farbe, dauer }) {
    const t = { value: 0 }, f = { value: new T.Color(farbe) }, m = new T.Mesh(new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), roh(`vec2 p=vO.xz;float r=length(p)+(ns(p*1.7)-.5)*.22,R=.3+3.1*sqrt(ta),w=atan(p.y,p.x)/6.2832+.5,b=.035+.05*ns(vec2(w*24.,2.));
      float l=smoothstep(b+.03,b,abs(r-R))+.8*smoothstep(b*.5+.03,b*.5,abs(r-R*.62))*step(w,ta*1.6);float k=max(step(abs(p.x),.03),step(abs(p.y),.03))*step(R*.72,r)*step(r,R*.94);l=clamp(l+k,0.,1.);float i=smoothstep(R,R-.12,r)*(.34+.3*smoothstep(R-.7,R,r))*(1.-ta);
      gl_FragColor=vec4(mix(fa,vec3(.02,.03,.035),l*.86),max(i,l*(1.-ta*ta)));gKante=vec4(0.);`.replace(/\n/g, ''), { transparent: true, depthWrite: false, depthTest: false }));
    Object.assign(m.material, { uniforms: { ...m.material.uniforms, ta: t, fa: f }, fragmentShader: m.material.fragmentShader.replace('varying vec3 vO;', 'uniform float ta;uniform vec3 fa;varying vec3 vO;') });
    m.position.copy(ort); m.position.y += .25; m.renderOrder = 4; sc.add(m); await dauer(1100, x => { t.value = x; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose();
  }
  /** Orbitalschlag: ein deckender Strahl aus Licht und Tusche. Er sperrt die Umrisse dahinter, sonst schienen sie durch */
  function orbital(sc, ort) {
    const t = { value: 1 }, m = new T.Mesh(new T.CylinderGeometry(.62, .62, 40, 20, 1, true), roh(`float s=abs(vK),f=ns(vec2(vO.y*1.6+zeit*9.,vK*5.)),l=ns(vec2(vO.y*.5+zeit*5.,vK*9.));vec3 e=mix(vec3(1.,.98,.9),${lin('#ffd27a')},smoothstep(.25,.6,s+(f-.5)*.3));e=mix(e,${lin('#e0692f')},smoothstep(.62,.86,s+(f-.5)*.25));e=mix(e,vec3(.016,.021,.024),max(smoothstep(.9,.96,s),step(.74,l)*step(.45,s)*.8));if(ns(vec2(vO.y*2.+zeit*4.,vK*4.+9.))>ta*1.2)discard;gKante=vec4(.5,.5,0.,1.);gl_FragColor=vec4(e,1.);`, { side: T.FrontSide }));
    Object.assign(m.material, { uniforms: { ...m.material.uniforms, ta: t }, vertexShader: 'varying vec3 vO;varying float vK;void main(){vO=position;vK=(normalMatrix*normal).x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: m.material.fragmentShader.replace('varying vec3 vO;', 'uniform float ta;varying float vK;varying vec3 vO;') });
    m.position.copy(ort); m.position.y += 20; sc.add(m);
    return { auf(x) { m.scale.set(.12 + x * .9, 1, .12 + x * .9); }, ab(x) { t.value = 1 - x; m.scale.x = m.scale.z = 1.02 - x * .5; }, weg() { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } };
  }

  // ---- Zweikampf und Einzelansicht ----
  const duellBoden = feld => { const i = Math.max(0, 'EWGSV~HRPT'.indexOf(feld)), hart = 'RPTGH'.includes(feld);
    return eigen({ roughness: .2, side: T.DoubleSide, flatShading: false }, `duell${feld}${einzeln}${gruen}`, `vec2 p=vec2(vP.x,-vP.y);${STRICHE}vec3 e=${lin(feld === '~' ? '#5aa3b2' : ART[i])},e2=${lin(feld === '~' ? '#33749a' : ART2[i])};float tu=0.;${LASUR}${hart ? TUPFEN('1.6', '.5', true) : feld === 'S' ? TUPFEN('2.4', '.4', false) : feld === '~' ? '' : HALME(einzeln ? '2.6' : '1.7', '.6')}${hart ? '' : TUPFEN('2.6', '.12', false)}
      tu*=smoothstep(-20.,-6.,p.y);${einzeln ? `float r=length(p*vec2(1.,1.15)+(vec2(ns(p*.9),ns(p*.9+30.))-.5)*1.5),ra=smoothstep(2.62,2.56,r);if(r>2.62)discard;e*=1.-.26*smoothstep(2.1,2.6,r);` : ''}diffuseColor.rgb=mix(e,vec3(.016,.021,.024),tu*.8);`); };
  /** Himmel als nasser Verlauf mit ausgesparten Wolken und zwei Hügelketten; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', nacht = `mix(${lin('#6d7690')},${lin('#2b3250')},smoothstep(0.,9.,y))`, m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(einzeln
      ? `float y=vO.y+7.;gKante=vec4(.5,.5,0.,0.);float n=ns(vO.xy*.35)*.6+ns(vO.xy*1.1)*.4,k=smoothstep(5.2,4.7,length((vO.xy-vec2(0.,-13.))*vec2(.62,1.))+n*2.4);vec3 e=mix(${lin(PAPIER)},mix(${lin('#b9ccd0')},${lin('#8fb0bd')},n),k*(.55+.45*smoothstep(.35,.7,n)));gl_FragColor=vec4(e*mix(vec3(1.),vec3(.3,.34,.52),wert),1.);`
      : `float y=vO.y+7.;vec2 q=vO.xy;vec3 e=mix(${lin(dir > 0 ? '#dfe3d4' : '#f0dcbc')},${lin(dir > 0 ? '#7fa9bd' : '#c79a86')},smoothstep(0.,11.,y+(ns(q*.25)-.5)*4.));e=mix(e,${nacht},wert);
        float n=ns(vec2(q.x*.15+${o},y*.42))*.62+ns(vec2(q.x*.5+${o},y*1.1))*.26+ns(q*1.9)*.12,w=smoothstep(.55,.6,n)*step(1.2,y);e=mix(e,mix(${lin('#f4ecda')},${lin('#8b93ab')},wert),w*.85);e*=1.-.16*smoothstep(.05,0.,abs(n-.55))*step(1.2,y);
        for(int i=0;i<2;i++){float a=float(i),h=2.3-1.2*a+(1.9-a*.8)*ns(vec2(q.x*(.16+.1*a)+${o}+a*9.,1.))+.3*ns(vec2(q.x*1.3,a));vec3 b=mix(mix(${lin('#a9b6b2')},${lin('#8b9a80')},a),mix(${lin('#4a5270')},${lin('#343b56')},a),wert);b*=.9+.22*ns(q*vec2(.7,1.2));e=mix(e,b*(1.-.22*smoothstep(h-.35,h,y)),smoothstep(h+.02,h-.02,y));e=mix(e,vec3(.03,.035,.045),smoothstep(.06,.02,abs(y-h))*(.45+.3*ns(q*2.)));}gl_FragColor=vec4(e,1.);`));
    m.position.set(0, 7, -29); sc.add(m);
  }

  return {
    ...stil, boden, wasser, tisch, merke, gras, steine, mauer, schleier, geist, stoff, wirkung, laut, rauch, blitz, satellit, orbital, duellBoden, himmel, schild, zeichnung, tafel: null,
    raster: [0x1f2427, .2], sockel: '#d8c8a4',
    weg() { stil.weg(); ufer.value.dispose(); for (const f of formen) f.dispose(); for (const t of [rauch, blitz, treffer]) t.dispose(); },
  };
}
