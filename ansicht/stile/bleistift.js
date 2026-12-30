// Bleistift: Tonwerte als Schraffur auf Papier, Parteien in Buntstift. Aufbau siehe doku/grafikstile.md.
import * as T from 'three';
import { lin, RAUSCH, bild, zufall, tauscheShader, stoffBild } from './gemeinsam/grund.js';
import { macheBewuchs } from './gemeinsam/formen.js';
import { gross, handText, strich, schraffur } from './gemeinsam/schrift.js';
import { KOPF, AUS } from './gemeinsam/filter.js';
import { HAUFEN, kritzel, kreis, schrumpfe, stern } from './gemeinsam/wirkung.js';
import { macheGeruest } from './gemeinsam/geruest.js';
import { imStrich } from './gemeinsam/strasse.js';

tauscheShader({ bias: '1.6', sperre: 'diffuseColor.a', stoff: stoffBild(`float l=smoothstep(.12,.5,gLicht),ton=mix(.6,.985,l);
      if(figur){ float s=h<.24?.25:.86;a=mix(vec3(1.),diffuse/max(diffuse.r,max(diffuse.g,diffuse.b)),s)*mix(.4,1.,smoothstep(.12,.4,h));ton=mix(.72,1.,l); }
      else if(bild)a=vec3(mix(.55,1.,smoothstep(.12,.5,pow(dot(a,vec3(.33)),.45))));else a=vec3(boden?a.g:mix(.9,1.,smoothstep(.1,.5,a.g)));
      licht=vec3(ton);`) });

// ---- Bildfilter ----
// ---- bleistift: Tonwert wird Schraffur, bunte Anteile werden Buntstift ----
const BLEISTIFT = KOPF + RAUSCH + `uniform vec2 ganzPx;
float korn(vec2 p){return .55*ns(p*.9)+.45*ns(p*.43+7.);}
// Strichlage: deckt je nach dicht (0 bis 1) breiter oder schmaler, mit Druck und Korn
float lage(vec2 p,float w,float ab,float dicht,float k){vec2 r=vec2(cos(w),sin(w));float l=dot(p,vec2(-r.y,r.x)),t=dot(p,r);l+=(ns(vec2(t*.018,l*.05))-.5)*ab*1.1;float n=floor(l/ab),a=abs(fract(l/ab)-.5)*2.;
  float druck=.55+.45*ns(vec2(t*.03+n*7.3,n*3.1)),b=dicht*1.05;return (1.-smoothstep(b-.32,b+.22,a))*druck*smoothstep(.1,.55,dicht*.9+k-.25);}
float kanten(vec2 u,float rad){vec4 k0=texture2D(tK,u);float d0=ld(u),l=0.;vec3 n0=vec3(k0.xy*2.-1.,0.);n0.z=sqrt(max(0.,1.-dot(n0.xy,n0.xy)));
  for(int i=0;i<8;i++){float w=float(i)*.785398;vec2 v=u+vec2(cos(w),sin(w))*px*rad;vec4 k=texture2D(tK,v);float d=ld(v),id=step(.012,abs(k.b-k0.b));
    l+=max(id,step(.36+d0*.004,abs(d-d0)))*step(d,d0+.07)*step(k.a,.4);
    if(k0.b>.05){vec3 n=vec3(k.xy*2.-1.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));l+=.42*(1.-id)*step(.36,1.-dot(n,n0));}}
  return smoothstep(.12,.42,l/8.);}
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;vec2 p=(gl_FragCoord.xy-ecke-versatz)/gr,b=gl_FragCoord.xy/gr;float k=korn(b*1.15),k2=korn(p);
  vec3 blatt=mix(vec3(.93,.915,.87),vec3(.52,.55,.63),wert)*(.965+.06*k)*(1.-.03*ns(b*.012));
  vec2 z=(vec2(ns(p*.045),ns(p*.045+31.))-.5)*4.2,z2=(vec2(ns(p*.03+63.),ns(p*.03+94.))-.5)*7.;
  vec4 k0=texture2D(tK,vUv);vec3 f=clamp(texture2D(tF,vUv).rgb,0.,1.);
  float mx=max(f.r,max(f.g,f.b)),mn=min(f.r,min(f.g,f.b)),bunt=smoothstep(.12,.4,(mx-mn)/max(mx,.01)),dreh=(floor(k0.b*4.9)-2.)*.22;
  float grau=1.-mix(mx,min(1.,mx*1.12),bunt),g=0.;
  if(grau>.06)g=lage(p,.82+dreh,6.2,smoothstep(.04,.62,grau),k);if(grau>.36)g=max(g,lage(p+3.,-.72+dreh,6.,smoothstep(.34,.85,grau),k)*.92);if(grau>.6)g=max(g,lage(p,1.62+dreh,4.6,smoothstep(.58,1.,grau),k));
  g=max(g,smoothstep(.72,1.,grau)*(.55+.4*k));
  vec3 c=blatt;float satt=(1.-mn/max(mx,.01))*bunt;vec3 ton=f/max(mx,.01);
  float bs=max(lage(p,.52+dreh,4.4,.35+.6*satt,k),.5*satt*(.45+.7*k));c*=mix(vec3(1.),mix(vec3(1.),ton*.94,.95),bs*smoothstep(.05,.5,satt)*1.05);
  c=mix(c,vec3(.17,.17,.2)*mix(1.,.6,wert),g*.8);
  float frei=1.-smoothstep(.5,.8,k0.a),l=kanten(vUv+z*px*gr,1.15*gr)*(.62+.38*ns(p*.06)),l2=kanten(vUv+z2*px*gr,.8*gr)*.42*ns(p*.02+5.);
  c=mix(c,vec3(.11,.11,.14),max(l,l2)*frei*(.62+.42*k));
  c=mix(c,blatt*mix(vec3(1.),f,.9),smoothstep(.3,.95,k0.a)*(1.-smoothstep(.97,1.,k0.a)*.15)*(.75+.35*k));
  // Der Strich läuft zum Blattrand hin aus
  vec2 B=ganzPx/gr,q=min(b,B-b);float rand=min(q.x,q.y)+(ns(b*.035)-.5)*20.+(ns(vec2((b.x+b.y)*.22,(b.x-b.y)*.012))-.5)*16.;c=mix(blatt,c,smoothstep(13.,21.,rand));
  if(s<9.*gr){float t=s/gr+(ns(b*.03)-.5)*2.;c=t<5.?blatt:mix(c,vec3(.13,.13,.16),(1.-smoothstep(5.6,7.,abs(t-.0)))*(.6+.4*k));}
  // Ringbindung am oberen Blattrand
  float ob=B.y-b.y;if(ob<26.){float r=mod(b.x,34.)-17.;float loch=length(vec2(r,ob-15.));c=mix(c,vec3(.12,.12,.15),1.-smoothstep(4.4,5.4,loch));c=mix(c,vec3(.06)+.62*smoothstep(-2.,1.,-abs(r+.5)+1.2),(1.-smoothstep(1.9,2.7,abs(r)))*step(ob,16.));}
  gl_FragColor=vec4(c*c*(c*.305+.682)+c*.0125,1.);${AUS}}`;

// ---- Schilder und Tafeln ----
const SEITE = { '#5aa0f2': '#2a62c8', '#f0553c': '#d23a2c', '#5fd0a8': '#2f9a50' };
/** Schild einer Einheit: Seite, Lebenspunkte, Zeichen, Rang */
function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
  const F = SEITE[farbe] ?? farbe, rn = zufall(lp * 13 + seite.charCodeAt(0));
  g.globalAlpha = matt ? .6 : 1; const K = [[8, 9], [182, 7], [184, 70], [7, 71]]; g.fillStyle = '#fbf9f2'; g.fillRect(8, 8, 175, 62); schraffur(g, 11, 11, 54, 57, rn, F, 4); strich(g, K, rn, 3.5, '#34343c', true);
  const Z = seite === 'B' ? [[38, 15], [58, 39], [38, 64], [18, 39]] : [[38, 17], [58, 60], [18, 60]]; g.fillStyle = F; g.beginPath(); for (const p of Z) g.lineTo(...p); g.fill(); strich(g, Z, rn, 3, '#25252c', true);
  handText(g, lp, zeichen ? 106 : 124, 35, 31, lp < 35 ? '#b8281e' : '#222228', 5.5, rn); if (zeichen) handText(g, zeichen, 163, 36, 24, '#444', 5, rn); strich(g, [[72, 61], [72 + 104 * lp / 100, 61]], rn, 6, F);
  if (rg) { g.fillStyle = '#fbf9f2'; g.beginPath(); g.arc(228, 40, 31, 0, 7); g.fill(); strich(g, Array.from({ length: 13 }, (_, i) => [228 + 31 * Math.cos(i * .524), 40 + 31 * Math.sin(i * .524)]), rn, 3); g.save(); g.filter = 'grayscale(1) brightness(.45)'; winkel(g, 228, 40, rg); g.restore(); }
}

/** Übrige Beschriftungen auf der Karte: Text, Hausmarken, Fragezeichen */
function zeichnung(c, was, s = '?', farbe = '#c9c4ba', ziel = false) {
  const rn = zufall(String(s).length * 97 + 5); let g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height); g.globalAlpha = 1;
  if (was === 'text') { handText(g, s, 192, 50, 50, '#fbf9f2', 24, zufall(3)); handText(g, s, 192, 50, 50, '#26262c', 8, zufall(3)); return; }
  const m = c.width / 2, r = m * .82, L = Array.from({ length: 15 }, (_, i) => [m + r * Math.cos(i * .449), m + r * Math.sin(i * .449)]); g.fillStyle = '#fbf9f2'; g.beginPath(); g.arc(m, m, r, 0, 7); g.fill(); strich(g, L, rn, 5, was === 'frage' ? '#55555c' : (SEITE[farbe] ?? farbe)); handText(g, was === 'frage' ? '?' : s, m, m, m * (s.length > 1 ? .62 : .85), '#2a2a30', 6, rn); return;
}

/** Anzeige im Zweikampf als Leinwand */
function tafel(el, u) {
  let c = el.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); el.append(c); } const F = SEITE[u.farbe] ?? u.farbe, zusatz = u.zusatz ?? '';
  c.width = 760; c.height = 150; c.style.cssText = 'width:min(380px,94%);height:auto'; const g = c.getContext('2d'), rn = zufall(u.name.length * 31 + 3);
  g.fillStyle = '#fbf9f2'; g.fillRect(8, 8, 744, 134); strich(g, [[8, 9], [752, 7], [750, 141], [9, 143]], rn, 4, '#34343c', true); const n = (s, x, y, h, d, q = '#26262c') => handText(g, s, x + (gross(s).length * 5.4 - 1.4) * h / 12, y, h, q, d, rn);
  n(u.name, 26, 40, 32, 5); handText(g, u.lp + ' LP', 660, 40, 32, '#26262c', 5, rn); n(zusatz, 26, 122, 17, 3, '#66666e'); schraffur(g, 26, 72, 706 * u.lp / 100, 24, rn, F, 5); schraffur(g, 26, 72, 706 * u.lp / 100, 24, rn, F, 7); strich(g, [[26, 71], [732, 72], [731, 97], [25, 96]], rn, 3, '#34343c', true);
}

/** Kleid der Seite: variablen für Menüs und Anzeigen, css für alles Weitere */
export const kleid = { css: '.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;text-shadow:none}.gegner.treffer{animation:none}.gegner>b,.gegner>span,.gegner>i,.gegner>em{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.gegner{display:block;padding:18px}.quer .gegner+.gegner{display:flex;justify-content:flex-end;align-items:flex-start}.gegner canvas{max-width:100%}' };

export function macheStil(werte) {
  const { leicht } = werte;
  const FARBE = { laub: '#f4f4f4', laub2: '#ffffff', licht: '#ffffff', nadel: '#dcdcdc', nadel2: '#e8e8e8', busch: '#ffffff', duerr: '#e0e0e0', fels: '#f4f4f4', holz: '#c4c4c4', tot: '#cfcfcf', hut: '#d2d2d2', stiel: '#ffffff' };
  const g = macheGeruest('bleistift', {
    seite: SEITE, filter: { dann: BLEISTIFT },
    lichter: ['#ffffff', '#999999', '#ffffff', '#999999', '#ffffff'],
    formen: macheBewuchs({ F: FARBE, seiten: 8, kugelstufe: leicht ? 1 : 2,
    laub: [[0, 3, 0, 1.55], [1.2, 2.5, .35, 1.05], [-1.2, 2.55, .3, 1.1], [.15, 2.35, 1.05, 1.05], [.2, 3.9, -.2, 1]],
    laub2: [[0, 4, 0, 1.15, 1.2], [.6, 3, .3, 1.05], [-.65, 2.9, .2, 1.05], [0, 2.6, .7, .9]] }),
  }, werte), { zeit, wert, std, eigen, roh, bodenStoff, aufWeg, macheRuine, HEX, macheLaut } = g;

  // ---- Boden und Tisch. Reihenfolge der Arten: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer ----
  const BODEN = () => HEX('.35') + `vec3 e=vec3(${['1.', '.93', '.95', '1.', '.8', '1.', '.95', '.96', '.86', '.93'].slice(0, -1).reduceRight((a, f, i) => `t1==${i}?${f}:${a}`, '.93')});
  vec2 z=p*3.1,zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.),st=0.;zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.4;
  if(t1==0||t1==1){float k=min(abs(zf.x+zf.y*.5),min(abs(zf.x-.03),abs(zf.x-zf.y*.6+.06)));st=step(abs(zf.y),.2)*step(k,.022)*step(t1==0?.72:.6,h);}
  if(t1==3)st=step(length(zf),.045+.03*h)*step(.35,h);if(t1==4)st=step(abs(length(zf)-.13-.1*h),.028)*step(.45,h);
  if(t1==7||t1==9)st=step(abs(max(abs(zf.x+zf.y*.4),abs(zf.y-zf.x*.3))-.12-.08*h),.022)*step(.6,h);if(t1==2)st=step(abs(fract(vP.y*3.4+ns(p*2.)*.9)-.5),.05)*step(.45,ns(p*2.6+4.));
  float rauh=ns(p*5.);st=max(st*.85,step(gitter,.014+.01*rauh)*.36*step(.22,ns(p*2.2+8.)));if(t1!=t2)st=max(st,step(grenze,.03+.02*rauh)*.55);
  ${aufWeg(`float u=g.x+(rauh-.5)*.03;if(u<.03){e=vec3(.88);st=max(step(abs(u),.02)*.85,step(gitter,.012)*.3);if(${imStrich('g')})st=.6;}`)}
  if(vP.y<.34&&(t1==5||t2==5)){float u=abs(fract((vP.y-.14)*11.)-.5);st=max(st,step(.38,u)*.75);e=vec3(1.);}
  if(st>.05){gDirekt=1.;e=vec3(1.-st*.8);}diffuseColor.rgb=e;`;
  const boden = () => bodenStoff(BODEN());
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + `float l=abs(fract(p.y*2.2+sin(p.x*2.2+floor(p.y*2.2)*1.9+zeit*.25)*.1)-.5);e=vec3(.95);if(l<.045&&ns(p*vec2(1.1,2.2)+vec2(zeit*.06,3.))>.45){gDirekt=1.;e=vec3(.42);}` + 'diffuseColor.rgb=e;');
  /** Ersatz für die Stoffe von Schnittkante, Rahmen, Beschriftung und Tisch, in der Reihenfolge von lagetisch() */
  function tisch([schnitt, rahmen, marken, platte]) {
    const setze = (m, s) => { if (m) m.material = s; }, f = ['#9a9a9a', '#e8e8e8', '#c4c4c4', '#4a4a50'];
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2, flatShading: false }, 'schnitt', `float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x,t=-vP.y+(ns(vP.xz*1.3)-.5)*.25;diffuseColor.rgb=t<.1?${lin(f[0])}:t<.5?${lin(f[1])}:${lin(f[2])};`));
    setze(rahmen, std({ color: '#fbfbfb', flatShading: false }));
    setze(marken, new T.MeshBasicMaterial({ map: marken.material.map, color: f[3], transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2, flatShading: false }, 'tisch', 'diffuseColor.rgb=vec3(1.);'));
  }

  // ---- Bewuchs ausdünnen und umfärben ----
  const gras = L => L.filter((_, i) => i % 26 === 0).map(q => { const a = [1.5, 1.5]; q[4] *= a[0]; q[5] *= a[1]; q[8] = new T.Color('#8a8a8a'); return q; });
  const steine = L => L.filter((_, i) => i % 9 === 0).map(q => { q[4] *= 1.6; q[5] *= 1.4; q[8] = new T.Color('#f0f0f0'); return q; });
  const mauer = () => eigen({ flatShading: false }, 'mauer', `{float t=.98;if(vColor.r>vColor.g*1.58){vec2 z=vM/vec2(.17,.085);z.x+=.5*mod(floor(z.y),2.);vec2 f=abs(fract(z)-.5);if(max(step(.44,f.y),step(.46,f.x))*step(.5,ns(vM*7.))>.5)t=.6;else t=.9;}diffuseColor.rgb=vec3(t);}`, { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });

  // ---- Nebel und letzte bekannte Orte ----
  const schleier = () => roh('gl_FragColor=vec4(vec3(.3),.62);gKante=vec4(0.);', { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => std({ color: '#ffffff',  });

  // ---- Wirkungen ----
  const rauch = bild(256, 256, g => { const rn = zufall(12); g.fillStyle = '#f8f5ec'; for (const [x, y, r] of HAUFEN) { g.beginPath(); g.arc(x * 8, y * 8, r * 8, 0, 7); g.fill(); } g.strokeStyle = '#4a4a52'; for (const [x, y, r] of HAUFEN) kritzel(g, rn, kreis(x * 8, y * 8, r * 7.4, 16, .8 + rn() * .5), 2.6); for (let i = 0; i < 16; i++) kritzel(g, rn, [[96 + i * 6, 190 - (i % 3) * 5], [118 + i * 6, 150 + (i % 4) * 5]], 2.2, 1); });
  const blitz = bild(256, 256, g => { const rn = zufall(41), S = stern(11, 122, 60, rn); g.fillStyle = '#fbf8ef'; g.beginPath(); for (const q of S) g.lineTo(...q); g.fill(); g.strokeStyle = '#2a2a30'; kritzel(g, rn, S, 4, 3); });
  const wirkung = schrumpfe({ tone: (c, hell) => c.lerp(new T.Color('#ffffff'), hell ? .8 : .97) });
  const treffer = bild(256, 256, g => { const rn = zufall(7); const S = stern(13, 124, 62, rn); g.fillStyle = '#fbf8ef'; g.beginPath(); for (const q of S) g.lineTo(...q); g.fill(); g.strokeStyle = '#d23a2c'; for (let i = 0; i < 22; i++) kritzel(g, rn, [[78 + i * 4.6, 168 - (i % 3) * 6], [90 + i * 4.6, 90 + (i % 4) * 7]], 3, 1); g.strokeStyle = '#26262c'; kritzel(g, rn, S, 4.5, 3); for (let i = 0; i < 26; i++) { const w = i / 26 * 6.283; kritzel(g, rn, [[128 + Math.cos(w) * 104, 128 + Math.sin(w) * 104], [128 + Math.cos(w) * 126, 128 + Math.sin(w) * 126]], 2.6, 1); } });
  const laut = macheLaut(treffer);

  // ---- Zweikampf ----
  const steinig = f => 'RPTG'.includes(f), DB = {};
  const duellBoden = feld => { const F = lin(DB[feld] ?? DB.E ?? '#ffffff'); return eigen({ roughness: .2, side: T.DoubleSide, flatShading: false }, 'duell' + feld, `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + `e=vec3(${feld === 'V' ? '.85' : '1.'});vec2 z=p*vec2(1.5,2.1),zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.);zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.4;float st=${steinig(feld) ? 'step(abs(max(abs(zf.x+zf.y*.4),abs(zf.y-zf.x*.3))-.1-.08*h),.018)*step(.7,h)' : 'step(abs(zf.y),.22)*step(min(abs(zf.x+zf.y*.5),min(abs(zf.x-.03),abs(zf.x-zf.y*.6+.06))),.016)*step(.55,h)'};if(st>.5&&p.y>-16.){gDirekt=1.;e=vec3(.3);}` + 'diffuseColor.rgb=e;'); };
  /** Himmel hinter jeder Hälfte; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(`float y=vO.y+7.;vec2 q=vO.xy;` + `float t=1.,st=0.,g=1.2+2.6*ns(vec2(q.x*.22+${o},1.))+.6*ns(vec2(q.x*.9,4.));if(abs(y-g)<.05+.03*ns(q*3.))st=.75;else if(y<g)t=.86-.1*step(.5,ns(vec2(q.x*.5+y*.5,3.)));else{float n=ns(vec2(q.x*.18+${o},y*.5))+.35*ns(q*.8),w=smoothstep(.012,.0,abs(n-.82)-.004);st=w*.6*step(2.5,y);if(n<.82)t=.93-.1*smoothstep(3.,9.,y)-.25*wert;}gKante=vec4(.5,.5,0.,st>.1?1.:0.);gl_FragColor=vec4(vec3(st>.1?1.-st*.8:t),1.);`)); m.position.set(0, 7, -29); sc.add(m);
  }

  return {
    ...g.stil, boden, wasser, tisch, gras, steine, mauer, ruine: macheRuine(mauer, { farben: { rost: 'vec3(.72)', dunkel: 'vec3(.3)', kran: 'vec3(.9)', stahl: 'vec3(.78)' }, schnitt: 'vec3(1.)' }), schleier, geist, wirkung, laut, rauch, blitz, duellBoden, himmel,
    schild, zeichnung, tafel, grasStoff: () => new T.MeshBasicMaterial({ side: T.DoubleSide }),
    weg() { g.stil.weg(); rauch.dispose(); blitz.dispose(); treffer.dispose(); },
  };
}
