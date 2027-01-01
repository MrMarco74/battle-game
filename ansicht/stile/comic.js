// Comic: kräftige Tusche, leuchtende Farben in harten Stufen, Rasterpunkte im Schatten. Aufbau siehe doku/grafikstile.md.
import * as T from 'three';
import { lin, RAUSCH_GLATT, STRICHE, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { KOPF, AUS, EBENE } from './gemeinsam/filter.js';
import { macheBewuchs } from './gemeinsam/formen.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { mittelstrich } from './gemeinsam/strasse.js';
import { macheUfer, FLUTRAND, flutrand } from './gemeinsam/ufer.js';
import { HILFEN, VORLAUF, FELS, farben, muster, wasserbild } from './comic/boden.js';
import { lautbild, explosion, rauchwolke } from './comic/bilder.js';

const TINTE = '#160c26', RAUSCH = RAUSCH_GLATT + HILFEN;

// ---- Lichtrechnung: Licht, Halbton und Schatten mit harten Rändern. gDirekt .1 bis .25 meldet dem Bildfilter, wo Rasterpunkte hingehören ----
tauscheShader({ bias: '.9', stoff: stoffBild(`float s1=smoothstep(.12,.16,gLicht),s2=smoothstep(.44,.48,gLicht),nachts=1.-smoothstep(.35,.9,hell.r);
      if(figur){hell=mix(hell,vec3(1.),nachts*.8);dunkel=mix(dunkel*.78,vec3(.6,.58,.86),nachts*.75);
        // Anstrich: Tinte, dunkles Metall, Farbe der Seite, Lichter. Die Stufen kommen aus der Helligkeit des Modells
        float k=(floor(h*7.+.5))/7.;a=k<.1?vec3(.03,.024,.07):k<.33?mix(mix(vec3(.05,.045,.11),diffuse,k<.2?.16:.8),k<.2?vec3(.03,.024,.07):vec3(.1,.09,.17),oben<.5?(k<.2?.88:.55):0.):k<.47?mix(diffuse,vec3(1.),.05):k<.6?mix(diffuse,vec3(1.),.3):mix(diffuse,vec3(1.),.72);
        a=mix(a,satt,bunt*.9);a=oben>.72?min(a*1.3+.02,vec3(1.)):oben<-.1?a*.55:a*mix(.8,1.,smoothstep(.3,.36,oben));}
      else if(boden)a=mix(a,dot(a,vec3(.3,.55,.15))*vec3(.6,.8,1.3),nachts*.55); // Nachts wird der Boden bläulich
      else if(bild){vec3 t=pow(a,vec3(.5))*1.75;float g=dot(t,vec3(.33));t=max(mix(vec3(g),t,2.7),0.);float m=max(t.r,max(t.g,t.b));a=t*(floor(m*5.+.6)/5.)/max(m,.05);}
      licht=mix(dunkel,mix(dunkel,hell,.6),s1);licht=mix(licht,hell,s2);
      vec3 blick=normalize(vViewPosition);float rand=1.-abs(dot(normal,blick));
      if(!boden){
        if(!figur&&!bild&&a.g>a.r*1.08&&a.g>a.b*1.2){ // Laub: helle Seite, dunkle Seite und gezeichnete Blattbögen dazwischen
          vec3 wo=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;vec2 z=vec2(wo.x,wo.y*.6-wo.z*.8)*8.5;z.x+=.5*mod(floor(z.y),2.);vec2 f=fract(z)-.5,i=floor(z);float d=abs(length(vec2(f.x,f.y-.18))-.36)-.06,px=fwidth(z.x);
          float da=fract(sin(dot(i,vec2(12.99,78.2)))*437.5);a=mix(a,a*vec3(1.34,1.22,.9),smoothstep(.7,.74,gLicht));a=mix(a,a*.42,smoothstep(px,-px*.3,d)*step(f.y,.12)*step(da,.42)*smoothstep(.34,.12,px));}
        float g2=figur?smoothstep(.62,.66,rand)*smoothstep(.5,.54,gLicht)*step(-.05,oben):0.;vec3 hv=normalize(blick+directionalLights[0].direction);g2=max(g2,figur?smoothstep(.955,.965,dot(normal,hv)):0.);
        a=mix(a,min(a*1.35+.42,vec3(1.)),g2*.8);}
      gDirekt=max(gDirekt,.25*(1.-s1)+.13*(s1-s2));`) });

// ---- Bildfilter ----
// Konturen mit wechselnder Stärke: aussen kräftig, auf der Schattenseite dicker, innen fein. Druck und Rasterpunkte hängen an der Karte, damit beim Verschieben nichts flimmert.
const filter = spar => KOPF + RAUSCH_GLATT + EBENE + `uniform float stufe;
float punkte(vec2 q,float m,float r){float o=log2(m*8.5),i=floor(o),t=smoothstep(.75,1.,o-i),l=0.;for(int j=0;j<2;j++){float k=exp2(-i-float(j)),b=j==0?1.-t:t;if(b<=0.)continue;vec2 z=mat2(.7071,.7071,-.7071,.7071)*q*k;float a=.75*m*k;l+=b*smoothstep(r+a,r-a,length(fract(z)-.5));}return l;}
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;
  vec2 q;float m;if(ist>.5){q=gl_FragCoord.xy/gr;m=1.;}else{q=ebene(vUv);m=max(length(ebene(vec2(.5)+vec2(px.x,0.))-ebene(vec2(.5))),1e-5)*gr;}
  float druck=korn(q+90.,m,26.),r=gr*(ist>.5?2.3:clamp(.034/m,.85,2.))*(.72+.56*druck);
  vec4 k0=texture2D(tK,vUv);float d0=ld(vUv),aussen=0.,innen=0.;vec3 n0=nrm(k0);
  int na=${spar ? '8' : 'stufe>0.?8:16'},ni=${spar ? '4' : 'stufe>0.?4:8'};for(int i=0;i<na;i++){float w=float(i)*(na==8?.7854:.3927);vec2 v=vUv+(vec2(cos(w),sin(w))+vec2(-.3,.34))*px*r;vec4 k=texture2D(tK,v);float d=ld(v),id=step(.012,abs(k.b-k0.b));
    aussen+=max(id,step(.42+d0*.004,abs(d-d0))*(1.-ist*step(k.b+k0.b,.01)))*step(d,d0+.07)*step(k.a,.4)*(k.b>.55?1.:.8);}
  if(k0.b>.05)for(int i=0;i<ni;i++){float w=float(i)*(ni==4?1.5708:.7854)+.39;vec2 v=vUv+vec2(cos(w),sin(w))*px*r*.5;vec4 k=texture2D(tK,v);innen+=(1.-step(.012,abs(k.b-k0.b)))*smoothstep(.24,.4,1.-dot(nrm(k),n0));}
  aussen/=float(na);innen/=float(ni);
  float a=texture2D(tK,vUv).a,frei=1.-smoothstep(.4,.8,a);vec3 c=clamp(texture2D(tF,vUv).rgb,0.,1.);
  // Rasterpunkte im Schatten, auf Einheiten nur im Zweikampf
  if(a>.05&&a<.4&&k0.x+k0.y>.2&&(ist>.5||k0.b<.55)){vec2 z=q;if(ist<.5){vec4 e=zurueck*vec4(vUv*2.-1.,texture2D(tD,vUv).x*2.-1.,1.);e/=e.w;vec2 g0=ebene(vec2(.5));vec4 n=zurueck*vec4(0.,0.,-1.,1.);n/=n.w;z=e.xz-(e.y-.3)*(g0-n.xz)/(.3-n.y);}
    c=mix(c,c*vec3(.56,.5,.74),punkte(z,m,a>.19?.33:.21)*${spar ? '.8' : '.85'});}
  float l=max(smoothstep(.09,.24,aussen),smoothstep(.2,.5,innen)*(.5+.4*druck)*(ist>.5?1.:clamp(.026/m,.3,1.)))*frei;
  c=mix(c,c*c*.08+vec3(.012,.007,.03),l);
  if(s<9.*gr){c=mix(vec3(1.),vec3(.012,.007,.03),smoothstep(4.6*gr,5.4*gr,s));}
  gl_FragColor=vec4(c,1.);${AUS}}`;

// ---- Schilder und Tafeln ----
const SEITE = { '#5aa0f2': '#2f7dff', '#f0553c': '#ff3b2e', '#5fd0a8': '#22b573' }, SCHRIFT = 'system-ui,sans-serif';
/** Schild einer Einheit: schräger Kasten mit Feld der Seite. Dreieck: eigene, Raute: Gegner */
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const f = SEITE[farbe] ?? farbe; g.globalAlpha = matt ? .66 : 1; g.lineJoin = 'miter';
  const kasten = (x, y, b, h, s) => { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + b + s, y); g.lineTo(x + b - s, y + h); g.lineTo(x - s, y + h); g.closePath(); };
  if (rg) { kasten(200, 8, 50, 62, 5); g.fillStyle = TINTE; g.fill(); g.lineWidth = 5; g.strokeStyle = '#ffd23c'; g.stroke(); winkel(g, 225, 39, rg); }
  kasten(12, 8, 170, 62, 7); g.fillStyle = '#ffffff'; g.fill();
  g.save(); g.clip(); g.fillStyle = f; g.fillRect(0, 0, 66, 80); g.fillStyle = '#ddd6ea'; g.fillRect(66, 57, 130, 15); g.fillStyle = lp < 35 ? '#ff3b2e' : '#1fb84a'; g.fillRect(66, 57, 118 * lp / 100, 15); g.fillStyle = TINTE; g.fillRect(64, 0, 5, 80); g.fillRect(66, 54, 130, 4); g.restore();
  kasten(12, 8, 170, 62, 7); g.lineWidth = 8; g.strokeStyle = TINTE; g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); for (const p of seite !== 'B' ? [[38, 16], [57, 54], [19, 54]] : [[38, 14], [57, 38], [38, 62], [19, 38]]) g.lineTo(...p); g.fill();
  g.fillStyle = lp < 35 ? '#d81e1e' : TINTE; g.font = `italic 900 46px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 104 : 122, 34);
  if (zeichen) { g.fillStyle = '#c25a00'; g.font = `900 34px ${SCHRIFT}`; g.fillText(zeichen, 160, 35); }
}
/** Übrige Beschriftungen: 'frage' (letzte bekannte Position), 'bau' (Buchstabe über Gebäuden), 'text' (Schadenszahlen) */
function zeichnung(c, was, s = '?', farbe = '#ffffff') {
  const g = c.getContext('2d'), m = c.width / 2; g.clearRect(0, 0, c.width, c.height); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (was === 'text') { g.font = `italic ${g.font.replace(/^(italic )?/, '')}`; g.lineWidth = 20; g.strokeStyle = TINTE; g.strokeText(s, c.width / 2 + 3, 51); g.lineWidth = 9; g.strokeStyle = '#ffffff'; g.strokeText(s, c.width / 2, 48); g.fillStyle = /^#(fff|f{6})$/i.test(farbe) ? TINTE : farbe; g.fillText(s, c.width / 2, 48); return; }
  const frage = was === 'frage'; g.beginPath();
  if (frage) for (let i = 0; i < 22; i++) { const w = i / 11 * Math.PI, r = m * (i % 2 ? .68 : .92); g.lineTo(m + Math.cos(w) * r, m + Math.sin(w) * r); } else g.roundRect(m * .16, m * .16, m * 1.68, m * 1.68, m * .16);
  g.closePath(); g.fillStyle = frage ? '#ffe14a' : SEITE[farbe] ?? farbe; g.fill(); g.lineWidth = m * .15; g.strokeStyle = TINTE; g.stroke();
  g.font = `italic 900 ${m * (s.length > 1 ? .8 : 1.1)}px ${SCHRIFT}`; if (!frage) { g.lineWidth = m * .2; g.strokeText(s, m, m * 1.05); } g.fillStyle = frage ? TINTE : '#ffffff'; g.fillText(frage ? '?' : s, m, m * 1.05);
}

/** Kleid der Seite: Bildtafeln mit schwarzem Rahmen auf gerastertem Grund */
const PUNKTE = (f, g) => `radial-gradient(circle,${f} 27%,transparent 30%) 0 0/14px 14px,radial-gradient(circle,${f} 27%,transparent 30%) 7px 7px/14px 14px,${g}`;
export const kleid = {
  variablen: { '--dunkel': '#fffdf5', '--hell': '#160c26', '--matt': '#4d4263', '--text': '#2c2140', '--leise': '#665b7c', '--akzent': '#b5350a', '--auf-akzent': '#160c26', '--A': '#1f63e0', '--B': '#d62b1f', '--leiste': '#fffdf5', '--knopf': '#ffffff', '--feld': '#e6e0f2', '--eingabe': '#ffffff', '--linie': '#160c26', '--schleier': '#160c2688', '--balken': '#ddd6ea', '--vitrine': '#8fdcff', '--radius': '0px', '--radius-gross': '0px' },
  css: `
header{border-bottom:4px solid #160c26;box-shadow:0 5px 0 var(--seite),0 8px 0 #160c26}
footer{border-top:4px solid #160c26}@media(min-width:800px){footer{border:4px solid #160c26;border-bottom:0;border-radius:0;box-shadow:7px 0 0 #160c26}}
button{border:3px solid #160c26;box-shadow:3px 3px 0 #160c26;font-weight:800}button:active:not(:disabled){transform:translate(3px,3px);box-shadow:none}
button.haupt{background:#ffd62e;font-style:italic;font-weight:900}button.klein{border:2px solid #160c26;box-shadow:2px 2px 0 #160c26}
#menue,.intro .weg{border:0;box-shadow:none}
#schritte{gap:6px}#schritte span{border:2px solid #160c26;border-radius:0;transform:skewX(-8deg);font-weight:700;color:#4d4263}#schritte .jetzt{background:#ffd62e;color:#160c26;font-weight:900}
#lage,#info b,#blatt h1,#blatt h2,#blatt h3{font-style:italic;font-weight:900}
#blatt:not(.durch):not(.titel){background:${PUNKTE('#ffc21c', '#ffd62e')};background-attachment:local}
#blatt.durch{background:${PUNKTE('#160c2640', '#5a4d8e99')}}
#blatt:not(.titel)>div,#blatt.durch>div{background:#fffdf5;border:4px solid #160c26;outline:3px solid #fffdf5;box-shadow:10px 10px 0 3px #160c26;padding:20px}
#blatt:not(.titel) h2{justify-self:start;padding:5px 14px 6px 12px;background:var(--seite);color:#fff;border:3px solid #160c26;box-shadow:4px 4px 0 #160c26;transform:skewX(-5deg)}
.reihe.unten{border-top:3px solid #160c26;padding-bottom:12px;bottom:calc(-24px - env(safe-area-inset-bottom));margin:0}
#blatt.titel button{border-color:#160c26}#blatt.titel button:not(.haupt){background:#fffdf5}
#vitrine{border:4px solid #160c26;border-radius:0}
#blatt dd,.gegner i{border:2px solid #160c26;border-radius:0}#blatt dd{background:#fff}#blatt dd span{line-height:22px;font-weight:800}#blatt dd i{opacity:.4}
.karten button b,.nebelwahl b{font-style:italic;font-weight:900}
.intro button{color:#160c26}.intro .weg{color:#fff;background:#160c26b0}
.gegner{border-top:0;text-shadow:none;isolation:isolate;padding:18px 24px;color:#160c26;font-style:italic}.quer .gegner+.gegner{border-left:0}
.gegner::before{content:'';position:relative;z-index:-1;grid-area:1/1/4/3;margin:-8px -10px -8px -18px;border:4px solid #160c26;background:linear-gradient(90deg,var(--seite) 0 9px,#160c26 9px 12px,#fff 12px);box-shadow:6px 6px 0 #160c26;transform:skewX(-4deg)}
.gegner b{grid-area:1/1;font-weight:900;font-size:19px;text-transform:uppercase}.gegner span{grid-area:1/2;font-weight:900}.gegner i{grid-area:2/1/3/3;height:13px}.gegner em{grid-area:3/1/4/3;color:#4d4263;font-weight:600}
.gegner.treffer{animation:none}
.welt{border:4px solid #160c26;border-radius:0}.stand b{color:#160c26}#ort{border-left:6px solid #160c26}
`,
};

/** Flächenfarben des Bewuchses */
const FARBEN = { laub: '#58bd3a', laub2: '#8fd23c', nadel: '#1c9460', nadel2: '#2fa85c', busch: '#6fc83f', duerr: '#e3a24a', fels: '#a29bc4', holz: '#8a4f2a', tot: '#8d7a86', hut: '#e23fa2', stiel: '#ffe8f4' };

export function macheStil(werte) {
  const { W, H, gruen, leicht, spar } = werte, einzeln = W * H === 1;
  const g = macheGeruest('comic', {
    seite: SEITE, filter: { dann: filter(spar) }, lichter: ['#fffaf0', '#a392e0', '#8fa4ff', '#4c4798', '#2f9490'], weich: leicht ? 0 : 1.4, stufen: [1.25, 1.6, 1.1], einfachAb: 3, rauschen: RAUSCH,
    formen: macheBewuchs({
      F: FARBEN, seiten: 7, kugelstufe: leicht || spar ? 1 : 2, felsstufe: 1, kegelseiten: 9,
      laub: [[0, 3.1, 0, 1.55], [1.25, 2.55, .35, 1.1], [-1.2, 2.6, .3, 1.15, .92, '#4bab36'], [.15, 2.45, 1.05, 1.1], [.2, 4, -.2, 1.05, .92, '#6fcf40']],
      laub2: [[0, 4.2, 0, 1.15, 1.25], [.6, 3.1, .3, 1.05], [-.65, 3, .2, 1.05, .92, '#79bf34'], [0, 2.7, .7, .9]],
    }),
  }, werte), { wert, std, eigen, roh, bodenStoff, aufWeg, macheRuine, HEX, stil } = g;
  const setze = (m, s) => { if (m) m.material = s; }, zf = v => v.toFixed(3), weg = [], { merke, UFER, weg: uferWeg } = macheUfer(), FARBE = farben(gruen);
  const TINTELIN = 'vec3(.014,.007,.032)', male = (k = '.8') => `diffuseColor.rgb=mix(e,mix(${TINTELIN},e*e*.3,.35),clamp(tu,0.,1.)*${k});`;

  // ---- Boden und Wasser ----
  const boden = () => bodenStoff(HEX('.5') + STRICHE + VORLAUF + `vec3 e=vec3(1.);float rau=ns(p*5.);
  ${[...'EWGSV~HRPT'].map((f, i) => (f === 'P' ? '' : `${i ? 'else ' : ''}if(t1==${i}){${muster(f, gruen)}}`)).join('')}
  if(steil>.28&&t1!=5&&t2!=5)${FELS}
  if(t1!=t2&&t1!=5&&t2!=5){e*=1.-.22*smoothstep(fw,-fw,grenze-.075);tu=max(tu,ZUG(grenze,.009+.022*rau)*.95);}
  ${aufWeg(`float u=g.x+(rau-.5)*.03,k=smoothstep(fw,-fw,u),b=${mittelstrich('g', '.045')},ta=tu;vec3 a=e*mix(vec3(1.),vec3(.8,.74,.86),smoothstep(fw,-fw,u-.07));tu=0.;${muster('P', gruen)}
  tu=max(tu,smoothstep(.35,.7,g.w)*.8);e=mix(a,mix(e,vec3(1.,.93,.6),b),k);tu=mix(ta,tu*(1.-b),k);tu=max(tu,ZUG(abs(u),.014+.016*rau));`)}
  float nass=texture2D(ufer,p/masse+.5).r;if(vP.y<.5&&(t1==5||t2==5)&&nass<2.){float o=step(.13,vP.y),k=smoothstep(.46,.44,vP.y+rau*.08);e=mix(e,mix(${lin('#ffe6a4')},${lin('#e0b56a')},smoothstep(.27,.25,vP.y)),k);tu*=1.-k;tu=max(tu,o*ZUG(abs(nass-.04),.018+.02*rau));tu=max(tu,ZUG(abs(vP.y+rau*.08-.45)*1.6,.012)*step(.4,ns(p*2.+3.)));
    float a=fract((p.x+p.y*.6)*4.6+ns(p*3.)*2.);tu=max(tu,o*ZUG(abs(a-.5)*.2,.012)*step(nass,.12+.22*ns(p*7.))*.8);}
  e*=mix(1.,.74,step(0.,aus));tu=max(tu,ZUG(abs(aus),.03)*.8);${male()}`.replace(/\/\/.*$/gm, ''), { ...UFER, schlicht: [...'EWGSV~HRPT'].map(f => FARBE[f][0]) });
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);${STRICHE}${VORLAUF}${wasserbild('texture2D(ufer,p/masse+.5).r')}diffuseColor.rgb=e;`, UFER);

  // ---- Rand: Heftseite mit schwarzem Bildrahmen, darunter ein gerasterter Tisch ----
  function tisch([schnitt, rahmen, marken, platte]) {
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2, flatShading: false }, 'schnitt', `vec2 p=vec2(abs(vP.x)>abs(vP.z)?vP.z:vP.x,vP.y);${STRICHE}${VORLAUF}float t=-vP.y+(ns(p*vec2(1.3,.4))-.5)*.34;vec3 e=mix(${lin('#7a4a34')},${lin('#c8764a')},smoothstep(-fw,fw,t-.12));e=mix(e,${lin('#8a5a78')},smoothstep(-fw,fw,t-.55));tu=max(ZUG(abs(t-.12),.016),ZUG(abs(t-.55),.014));${male('.9')}`));
    if (rahmen) {
      rahmen.geometry.computeBoundingBox(); const { x, z } = rahmen.geometry.boundingBox.max, b = 1.35, form = new T.Shape([[-x, -z], [x, -z], [x, z], [-x, z]].map(q => new T.Vector2(...q))); form.holes.push(new T.Path([[b - x, b - z], [b - x, z - b], [x - b, z - b], [x - b, b - z]].map(q => new T.Vector2(...q))));
      rahmen.geometry.dispose(); rahmen.geometry = new T.ShapeGeometry(form).rotateX(-Math.PI / 2).translate(0, -.2, 0); weg.push(rahmen.geometry);
      // i: Abstand zum Kartenrand, a: Abstand zum Blattrand
      rahmen.material = eigen({ roughness: .2, flatShading: false }, `blatt${zf(x)},${zf(z)}`, `vec2 p=vP.xz;${STRICHE}float tu=0.;vec2 q=abs(p)-vec2(${zf(x - b)},${zf(z - b)});float i=max(q.x,q.y),a=${zf(b)}-i;vec3 e=mix(${lin('#fffaf0')},${lin('#7d86d8')},wert);tu=max(1.-smoothstep(-fw,fw,i-.17),ZUG(a,.055));${male('1.')}`);
    }
    for (const m of [rahmen, platte]) if (m) m.receiveShadow = false;
    setze(marken, marken && new T.MeshBasicMaterial({ map: marken.material.map, color: TINTE, transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2, flatShading: false }, 'tisch', `vec2 p=vP.xz;float l=length(p)/38.;vec2 r=mat2(.7071,.7071,-.7071,.7071)*p*1.25;float d=length(fract(r)-.5),k=.08+l*.5,x=fwidth(r.x);vec3 a=mix(${lin('#3aa6a0')},${lin('#2b2a78')},wert),b=mix(${lin('#2f9490')},${lin('#1b1850')},wert);diffuseColor.rgb=mix(a,b,smoothstep(k+x,k-x,d));`));
  }

  // ---- Bewuchs, Mauern ----
  const steine = L => L.filter((_, i) => i % 9 === 0).map(q => { q[4] *= 1.6; q[5] *= 1.4; q[8] = new T.Color('#b8b1d0'); return q; });
  const mauer = () => eigen({ flatShading: false }, 'mauer', `{vec3 c=vColor.rgb;float mx=max(c.r,max(c.g,c.b));bool zi=c.r>c.g*1.58;vec2 g=fwidth(vM);vec3 e=zi?mix(${lin('#f2b27a')},${lin('#d58a58')},step(.05,mx-.09)):mix(${lin('#efe8f8')},${lin('#c9c0dc')},step(ns(vM*.9+vP.xz),.42));
    if(zi){vec2 z=vM/vec2(.19,.1);z.x+=.5*mod(floor(z.y),2.);vec2 i=floor(z),f=abs(fract(z)-.5),w=g/vec2(.19,.1);e*=hs(i+3.)<.3?.84:1.;float l=max(smoothstep(.42-w.y,.44,f.y),smoothstep(.46-w.x,.48,f.x));e=mix(e,e*.38,l*min(1.,.4/max(w.x,w.y)));}
    else{float y=vM.x*2.4+vM.y*1.1+ns(vM*3.)*1.6,d=abs(fract(y)-.5)/2.6,w=max(g.x,g.y);e=mix(e,e*.3,(1.-smoothstep(.01,.012+w*1.4,d))*min(1.,.03/w)*step(.62,ns(vM*1.6+9.)));}
    diffuseColor.rgb=e;}`, { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });

  const ruine = macheRuine(mauer, { farben: { rost: lin('#d8733a'), dunkel: lin('#453768'), kran: lin('#ffc928'), stahl: lin('#8fa3d4') }, schnitt: lin('#fff1cf') });

  // ---- Nebel, letzte bekannte Position, eigene Stoffe ----
  const schleier = () => roh(`vec2 p=vO.xz;${STRICHE}float n=ns(p*.55+zeit*.02)*.65+ns(p*1.5-zeit*.03)*.35,x=max(fwidth(n),1e-5),k=smoothstep(-x,x,n-.53),l=1.-smoothstep(.02,.02+fw*1.4,abs(n-.53)/x*fw*1.3);vec3 e=mix(mix(${lin('#4c4794')},${lin('#6a63bc')},k),mix(${lin('#0d0b30')},${lin('#1a1754')},k),wert);
    vec2 z=mat2(.7071,.7071,-.7071,.7071)*p*4.2;float r=.36*smoothstep(.35,.52,n)*(1.-k),a=fwidth(z.x);e=mix(e,mix(${lin('#6a63bc')},${lin('#1a1754')},wert),smoothstep(r+a,r-a,length(fract(z)-.5))*step(.03,r)*smoothstep(.45,.2,a));e=mix(e,mix(${lin('#241d5c')},${lin('#050418')},wert),l*.9);gl_FragColor=vec4(e,.74);gKante=vec4(0.);`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => eigen({ color: '#f4f0ff', transparent: true, opacity: .8 }, 'geist', 'diffuseColor.rgb*=1.+.9*wert;');
  const flaeche = code => roh(code, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const flutwasser = () => flutrand(flaeche(`vec2 p=vO.xz;${STRICHE}${VORLAUF}${FLUTRAND}${wasserbild('ab')}e*=mix(vec3(1.),vec3(.4,.42,.7),wert);gl_FragColor=vec4(e,.92);gKante=vec4(0.);`));
  /** Geschoss mit Tempostrichen: Der Zylinder zieht sich nach hinten zu einem Schweif auseinander */
  const GLUT = { strahl: ['#ffffff', '#ff5ab0'], dorn: ['#f4ff9a', '#4fae2c'], sporen: ['#ffe0ff', '#b04ad0'], rakete: ['#fff6c0', '#ff6a1c'] };
  function geschoss(normal, waffe) {
    const [f1, f2] = GLUT[waffe] ?? ['#fff9c8', '#ff9a1c'], m = roh(`float t=vK.x,w=vK.y,h=hs(vec2(floor(w*9.),7.)),h2=hs(vec2(floor(w*9.),17.));if(t>0.&&(t>.35+.65*h||h2<.3&&t>.15))discard;vec3 e=t<=0.?vec3(1.):mix(${lin(f1)},${lin(f2)},step(.3+.3*h2,t));gKante=vec4(.5,.5,t<.3?.5:0.,0.);gl_FragColor=vec4(e,1.);`, { side: T.DoubleSide });
    m.vertexShader = 'varying vec3 vO;varying vec2 vK;void main(){vec3 p=position;float t=p.y<0.?1.:0.;vK=vec2(t,atan(p.x,p.z)/6.2832+.5);p.y*=t>0.?6.5:1.;p.xz*=t>0.?1.9:.9;vO=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}'; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', 'varying vec3 vO;varying vec2 vK;'); return m;
  }
  /** Stoffe, die sonst aus dem Code kommen. Nichts zurückgeben heisst: der gewohnte bleibt */
  const stoff = (was, normal, w) => {
    if (was === 'damm') return std({ color: '#c9c2da' }); if (was === 'mine') return std({ color: '#3a3358' }); if (was === 'stahl') return std({ color: '#b58a5c' }); if (was === 'truemmer') return std({ color: '#5c5174' });
    if (was === 'wrack') { normal.color.set('#7c7494'); return normal; }
    if (was === 'flut') return flutwasser(); if (was === 'geschoss') return geschoss(normal, w);
    if ('color' in normal && w?.[0] === '#') { normal.color.set(SEITE[w] ?? w); if (was.startsWith('feld')) { const h = normal.color.getHSL({}); normal.color.setHSL(h.h, 1, Math.min(h.l, .56)); if (was === 'feld') normal.opacity = Math.min(.6, normal.opacity * 1.9); } }
  };

  // ---- Wirkungen ----
  const blitz = explosion(41, 13, ['#ff3b1e', '#ff9d1c', '#ffe83c'], '#b3121e'), treffer = explosion(7, 16, ['#ffb11c', '#ffe83c', '#fff7b0'], '#ff5a1c'), rauch = rauchwolke(), laute = new Map(), kampf = new WeakSet(); weg.push(blitz, treffer, rauch);
  /** Explosionen und Rauch springen ruckartig auf und schrumpfen weg, statt durchsichtig zu verblassen */
  const wirkung = (o, t, gr, hell) => {
    if (!o.userData.f) { o.userData.f = true; const h = {}; o.material.color.getHSL(h); o.material.color.lerp(new T.Color('#ffffff'), hell ? 1 : h.s > .25 ? .35 : .5); o.material.rotation = Math.random() * 6; }
    const a = Math.min(1, t * 6); o.material.opacity = 1; o.scale.setScalar(gr * (hell ? 1.05 : 1) * (hell ? .5 + a * .72 - t * .12 : .45 + .6 * Math.sqrt(t)) * (t > .65 ? (1 - t) / .35 : 1) + .001);
  };
  /** Treffer: gezackter Stern, der die Umrisse nicht sperrt. Im Zweikampf springt oben am Bildrand dazu kurz ein Lautwort auf */
  async function laut(S, ort, waffe, dauer, gr = 1) {
    const neu = (map, rang) => { const o = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false })); o.renderOrder = rang; S.add(o); return o; }, o = neu(treffer, 7), w0 = Math.random() * .5; o.position.copy(ort); o.position.y -= .9;
    let wort = null; if (kampf.has(S)) { if (!laute.has(waffe)) laute.set(waffe, lautbild(waffe)); wort = neu(laute.get(waffe), 8); wort.position.copy(ort); wort.position.y += .75; }
    await dauer(wort ? 900 : 620, t => {
      const q = wort ? t * 1.45 : t, a = Math.min(1, q * 6); o.visible = q < 1; o.material.rotation = w0 + Math.floor(q * 8) * .05; o.scale.setScalar(Math.max(.001, 2.7 * gr * (.4 + a * .68) * (q > .7 ? Math.max(0, (1 - q) / .3) : 1)));
      if (wort) { const b = Math.min(1, t * 8), k = gr * (b < 1 ? .3 + b * .9 : 1.2 - Math.min(.2, (t - .125) * 2)); wort.scale.set(2.05 * k, .855 * k, 1); wort.material.rotation = .09 + Math.sin(t * 40) * .025 * (1 - t); wort.material.opacity = t > .82 ? (1 - t) / .18 : 1; }
    });
    for (const s of [o, wort]) if (s) { S.remove(s); s.material.dispose(); }
  }
  const zusatz = (m, u, kopf, vertex) => { m.uniforms = { ...m.uniforms, ...u }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vO;', kopf + 'varying vec3 vO;'); if (vertex) m.vertexShader = vertex; return m; };

  /** Satellit: Zielkreise mit Strichen und Rasterpunkten in der Farbe des Einsatzes */
  async function satellit(sc, ort, { farbe, dauer }) {
    const ta = { value: 0 }, fa = { value: new T.Color(farbe).lerp(new T.Color(farbe).offsetHSL(0, .3, 0), .6) }, m = new T.Mesh(new T.PlaneGeometry(8.4, 8.4).rotateX(-Math.PI / 2), zusatz(flaeche(`vec2 p=vO.xz;float r=length(p),R=.4+3.2*sqrt(min(1.,ta*1.5)),x=fwidth(r),w=atan(p.y,p.x)/6.2832+.5,aus=1.-smoothstep(.72,1.,ta);
      float i=smoothstep(R+x,R-x,r),d=abs(r-R),d2=abs(r-R*.6),ring=max(smoothstep(.1+x,.1-x,d),smoothstep(.06+x,.06-x,d2)),tint=max(smoothstep(.17+x,.17-x,d),smoothstep(.11+x,.11-x,d2));
      float st=min(abs(p.x),abs(p.y)),kreuz=step(R*.78,r)*step(r,R*1.13);ring=max(ring,kreuz*smoothstep(.05+x,.05-x,st));tint=max(tint,kreuz*smoothstep(.11+x,.11-x,st));
      vec2 z=mat2(.7071,.7071,-.7071,.7071)*p*3.4;float a=fwidth(z.x),k=.42*r/R,pu=smoothstep(k+a,k-a,length(fract(z)-.5))*i,sek=step(fract(w-ta*1.6),.16)*i;
      vec3 e=mix(fa,vec3(1.),max(ring,sek*.55));e=mix(e,${TINTELIN},tint*(1.-ring));gl_FragColor=vec4(e,max(max(tint,ring),max(pu*.62,sek*.6))*aus);gKante=vec4(0.);`.replace(/\n/g, '')), { ta, fa }, 'uniform float ta;uniform vec3 fa;'));
    m.material.depthTest = false; m.position.copy(ort); m.position.y += .25; m.renderOrder = 4; sc.add(m); await dauer(1100, x => { ta.value = x; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose();
  }
  /** Orbitalschlag: gezackter Strahl mit weissem Kern und Tuscherand, am Boden ein Strahlenkranz */
  function orbital(sc, ort) {
    const ta = { value: 1 }, G = new T.Group(), DREH = 'varying vec3 vO;varying float vK;void main(){vO=position;vK=(normalMatrix*normal).x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
    const m = new T.Mesh(new T.CylinderGeometry(.82, .82, 40, 24, 1, true), zusatz(roh(`float y=vO.y*.75+zeit*5.,z=abs(fract(y)-.5)*2.,z2=abs(fract(y*1.7+.3)-.5)*2.,s=abs(vK)+(1.-ta)*.5;float a=.84-.2*z;if(s>a+.13)discard;vec3 e=s<.3-.1*z2?vec3(1.):s<.52-.14*z?${lin('#fff04a')}:s<a?${lin('#ff8a1c')}:${TINTELIN};gKante=vec4(.5,.5,0.,1.);gl_FragColor=vec4(e,1.);`), { ta }, 'uniform float ta;varying float vK;', DREH));
    const k = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), zusatz(flaeche(`vec2 p=vO.xz;float r=length(p),w=atan(p.y,p.x)/6.2832+.5,n=26.,i=floor(w*n),h=hs(vec2(i,3.)),f=abs(fract(w*n)-.5)*2.,R=(2.2+2.*h)*(1.35-.6*ta),d=f-(1.-r/R)*1.15;float x=fwidth(r)*2.;if(d>.12||r>4.4)discard;vec3 e=d>-.12?${TINTELIN}:mix(${lin('#fff04a')},${lin('#ff7a1c')},step(1.7,r));gl_FragColor=vec4(e,min(1.,ta*3.));gKante=vec4(0.);`), { ta }, 'uniform float ta;'));
    k.position.y = -19.72; k.renderOrder = 3; G.add(m, k); G.position.copy(ort); G.position.y += 20; sc.add(G);
    return { auf(x) { m.scale.x = m.scale.z = .15 + x * .85; k.scale.setScalar(.2 + x * .8); }, ab(x) { ta.value = 1 - x; }, weg() { G.removeFromParent(); for (const o of [m, k]) { o.geometry.dispose(); o.material.dispose(); } } };
  }

  // ---- Zweikampf und Einzelansicht ----
  const duellBoden = feld => { const hart = 'RPTGH~'.includes(feld), wild = feld === 'W' || feld === 'V';
    return eigen({ roughness: .2, side: T.DoubleSide, flatShading: false }, `duell${feld}${einzeln}${gruen}`, `vec2 p=vec2(vP.x,-vP.y);${STRICHE}${VORLAUF}${feld === '~' ? wasserbild('2.', '0.') : `vec3 e=vec3(1.);${muster(feld, gruen, false)}`}${hart ? '' : `{float k=${einzeln ? '2.4' : '1.5'};vec2 z=p*vec2(k,k*.45);float g=halm(z,${wild ? '.62' : '.4'},13.,2.),x=fwidth(z.x);tu=max(tu,smoothstep(-x*.5,x*.9,g));}`}
      tu*=smoothstep(-26.,-5.,p.y);${einzeln ? `float r=length(p*vec2(1.,1.15)),ra=2.75+(ns(p*1.1)-.5)*.5;if(r>ra+.08)discard;tu=max(tu,smoothstep(-.02,.02,r-ra+.03));` : ''}${male('.85')}`); };
  /** Himmel: Farbstufen mit Rasterpunkten, Ballenwolken mit Umriss, Strahlen und zwei Hügelketten. y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    if (!einzeln) kampf.add(sc);
    const o = dir > 0 ? '3.' : '31.', oben = `mix(${lin(dir > 0 ? '#2c98f4' : '#ff7440')},${lin('#17144e')},wert)`, unten = `mix(${lin(dir > 0 ? '#b4ecff' : '#ffe594')},${lin('#5352b4')},wert)`;
    const WOLKEN = `vec3 wolke(vec3 e,vec2 q,float saat,vec3 f,vec3 s){float d=9.,d2=9.,i0=floor(q.x/7.);for(float j=-1.;j<=1.;j++){float i=i0+j,h=hs(vec2(i,saat)),x=(i+.5+(h-.5)*.4)*7.,y=3.1+3.6*hs(vec2(i,saat+5.));if(h<.3)continue;for(float k=-2.;k<=2.;k++){float r=(1.-abs(k)*.27)*(.95+.45*hs(vec2(i*5.+k,saat+9.)));vec2 c=vec2(x+k*1.05,y+r*.42);d=min(d,length((q-c)*vec2(1.,1.15))-r);d2=min(d2,length((q-c-vec2(-.18,.3))*vec2(1.,1.15))-r*.94);}d=max(d,y-.15-q.y);d2=max(d2,y+.18-q.y);}float x=fwidth(q.x);e=mix(e,vec3(.014,.007,.032),smoothstep(.09+x,.09-x,d));e=mix(e,s,smoothstep(x,-x,d));return mix(e,f,smoothstep(x,-x,max(d2,d)));}`;
    const m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(einzeln
      ? `vec2 q=vO.xy+vec2(0.,9.);float r=length(q),w=atan(q.y,q.x)/6.2832*28.+.25,s=smoothstep(-.04,.04,abs(fract(w)-.5)-.25)*step(2.,r);vec3 e=mix(mix(${lin('#8fdcff')},${lin('#5cc4fb')},s),mix(${lin('#4644a4')},${lin('#38368e')},s),wert);gKante=vec4(.5,.5,0.,smoothstep(5.,11.,r)*.1+.02);gl_FragColor=vec4(e,1.);`
      : `float y=vO.y+7.;vec2 q=vO.xy;float n=clamp(y/1.7,0.,4.99),b=floor(n),f=fract(n);vec3 e=mix(${unten},${oben},b/4.);gKante=vec4(.5,.5,0.,b<4.&&f>.5?(f>.76?.24:.15):0.);
        float w=atan(q.y+3.,q.x)*22.,h=hs(vec2(floor(w),3.)),k=abs(fract(w)-.5);float st=step(.6,h)*step(9.+7.*hs(vec2(floor(w),8.)),length(vec2(q.x,(q.y+3.)*1.35)))*smoothstep(.42,.36,k);e=mix(e,vec3(1.),st*mix(.6,.14,wert));if(st>.5)gKante.a=0.;
        vec3 v=e;e=wolke(e,q+vec2(${o},0.),${o},mix(vec3(1.),${lin('#a3a6ee')},wert),mix(${lin(dir > 0 ? '#bfe0f8' : '#ffc9a0')},${lin('#6a68c4')},wert));if(distance(v,e)>.02)gKante.a=0.;
        for(int i=0;i<2;i++){float a=float(i),h=1.7-.9*a+(1.7-a*.8)*ns(vec2(q.x*(.17+.1*a)+${o}+a*9.,1.))+.35*ns(vec2(q.x*1.3,a)),x=fwidth(q.y)+abs(dFdx(h));vec3 b=mix(mix(${lin('#8f9fd8')},${lin(gruen ? '#57a85a' : '#c08a5a')},a),mix(${lin('#3a3a90')},${lin('#29286c')},a),wert);b=mix(b,b*.72,step(.55,ns(q*vec2(.9,.6)+vec2(y*.7,a*7.))));if(y<h)gKante.a=0.;e=mix(e,b,smoothstep(x,-x,y-h));e=mix(e,${TINTELIN},smoothstep(.07+x,.07-x,abs(y-h)));}gl_FragColor=vec4(e,1.);`));
    if (!einzeln) m.material.fragmentShader = m.material.fragmentShader.replace('void main(){', WOLKEN + 'void main(){'); m.position.set(0, 7, -29); sc.add(m);
  }

  return {
    ...stil, boden, wasser, tisch, merke, gras: () => [], steine, mauer, ruine, schleier, geist, stoff, wirkung, laut, rauch, blitz, satellit, orbital, duellBoden, himmel, schild, zeichnung, tafel: null,
    raster: [0x1a1030, .3], sockel: '#ffd62e',
    weg() { stil.weg(); uferWeg(); for (const f of [...weg, ...laute.values()]) f.dispose(); },
  };
}
