// Probe-Grafikstile, wählbar über die Adresse: ?stil=comic oder ?stil=terminal. Ohne Angabe ist STIL null und nichts hier greift ein.
// Die vier weiteren Stile (pixel, amiga, indie, bleistift) stehen in stil-neu.js.
//
// Ablauf in beiden Stilen: Die Szene wird in zwei Bilder zugleich gezeichnet, Farbe und „Kante“ (Normale, Kennzahl des Objekts,
// Sperre für Linien). Ein Bildfilter zieht daraus Konturen. Das kostet keine zusätzlichen Zeichenaufrufe je Objekt und
// gibt überall gleich breite Linien ohne Löcher, auch wo Modelle offene Kanten haben.
// Die Stoffe bleiben MeshStandardMaterial, damit Schatten, Instanzen und Klonen weiter gehen. Nur ihre Lichtrechnung wird ersetzt:
//   roughness .2 = Boden und Gras (keine Umrisse), metalness 1 = Einheit, color dann = Farbe der Seite.
import * as T from 'three';

const gefragt = new URLSearchParams(globalThis.location?.search ?? '').get('stil');
export const STIL = ['comic', 'terminal'].includes(gefragt) ? gefragt : null;
const COMIC = STIL === 'comic', HP = Math.PI / 2, ARTEN = 'EWGSV~HRPT';
export const lin = h => { const c = new T.Color(h); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4)).join()})`; };

export const RAUSCH = `float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
`;

if (STIL) {
  const K = T.ShaderChunk;
  K.common += '\nvarying float vKid;\n';
  K.project_vertex += `
{ vec3 ko = modelMatrix[3].xyz;
#ifdef USE_INSTANCING
  ko += instanceMatrix[3].xyz;
#endif
  vKid = .1 + .9 * fract(sin(dot(ko, vec3(12.99, 7.82, 37.7))) * 437.58); }
`;
  K.fog_pars_fragment = 'layout(location = 1) out highp vec4 gKante;\nfloat gDirekt = 0., gLicht = 0.;\n';
  K.fog_fragment = ''; // Der Dunst gehört zum alten Aussehen
  if (COMIC) K.map_fragment = K.map_fragment.replace('vec4 sampledDiffuseColor = texture2D( map, vMapUv );', '#ifdef STANDARD\nvec4 sampledDiffuseColor = texture2D( map, vMapUv, 1.2 );\n#else\nvec4 sampledDiffuseColor = texture2D( map, vMapUv );\n#endif'); // Modelle flächiger, Schilder scharf
  K.lights_physical_pars_fragment = K.lights_physical_pars_fragment.replace(/#define RE_Direct\s+RE_Direct_Physical/, `
void RE_Direct_Stufen( const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r ) {
  gLicht += saturate( dot( n, l.direction ) ) * ( l.color.g / max( .001, directionalLights[ 0 ].color.g ) );
}
#define RE_Direct RE_Direct_Stufen`);
  // Sonnenfarbe = Farbe im Licht, Himmelsfarbe = Farbe im Schatten, Bodenfarbe.r = wie stark Einheiten aus dem Nachtlicht gehoben werden
  const comic = `
#ifdef STANDARD
  { bool figur = metalness > .5, boden = roughness < .3;
    vec3 a = diffuseColor.rgb;
    #ifdef USE_MAP
    if (figur) { // Anstrich in der Farbe der Seite, Helligkeit aus dem Modell in Stufen, kräftige Zeichen bleiben
      vec3 t = sampledDiffuseColor.rgb; float mx = max(t.r, max(t.g, t.b)), mn = min(t.r, min(t.g, t.b)), bunt = smoothstep(.55, .75, (mx - mn) / max(mx, .02)) * smoothstep(.06, .12, mx);
      float h = pow(dot(t, vec3(.3, .55, .15)), .45); h = (floor(h * 6. + .5)) / 6.;
      vec3 lack = h < .2 ? mix(vec3(.07, .06, .13), diffuse, .16) : h < .36 ? diffuse * .72 : h < .52 ? mix(diffuse, vec3(1.), .1) : h < .7 ? mix(diffuse, vec3(1.), .34) : mix(diffuse, vec3(1.), .72);
      a = mix(lack, pow(t / max(mx, .02), vec3(1.4)) * min(1., .35 + mx * 3.), bunt * .9);
      float oben = inverseTransformDirection(normal, viewMatrix).y; a = oben > .72 ? min(a * 1.45 + .015, vec3(1.)) : oben < -.1 ? a * .6 : a; // Decks heller, Unterseiten dunkler
    }
    else if (!boden) { vec3 t = pow(a, vec3(.55)) * 1.5; float g = dot(t, vec3(.33)); t = mix(vec3(g), t, 1.6); float h = max(t.r, max(t.g, t.b)); a = max(t, 0.) * (floor(h * 5. + .6) / 5.) / max(h, .05); }
    #endif
    vec3 hell = directionalLights[0].color, dunkel = hemisphereLights[0].skyColor;
    if (figur) { hell = mix(hell, vec3(1.), hemisphereLights[0].groundColor.r); dunkel = mix(dunkel, vec3(.62, .6, .85), hemisphereLights[0].groundColor.r); }
    float s1 = smoothstep(.13, .17, gLicht), s2 = smoothstep(.45, .49, gLicht), s3 = boden ? 0. : smoothstep(.9, .93, gLicht);
    vec3 licht = mix(dunkel, mix(dunkel, hell, .62), s1); licht = mix(licht, hell, s2);
    outgoingLight = a * licht; outgoingLight = mix(outgoingLight, hell, s3 * .28) + totalEmissiveRadiance;
    gKante = vec4(normal.xy * .5 + .5, boden ? 0. : vKid, gDirekt); }
#else`;
  const terminal = `
#ifdef STANDARD
  { bool figur = metalness > .5, boden = roughness < .3;
    float s = .55 + .45 * smoothstep(.3, .34, gLicht);
    vec3 f = figur ? diffuse : diffuseColor.rgb; if (!figur && f.r > f.g * 1.1 && f.r > f.b * 1.1) f = vec3(.03, .34, .16) + f.g * .3; // Rot bleibt dem Gegner vorbehalten
    outgoingLight = f * (boden ? 1. : s) * hemisphereLights[0].skyColor + totalEmissiveRadiance * .6;
    gKante = vec4(normal.xy * .5 + .5, boden ? 0. : figur ? vKid * .4 + .6 : vKid * .45, gDirekt); }
#else`;
  K.opaque_fragment = (COMIC ? comic : terminal) + `
  #if defined( USE_MAP ) || defined( VORN )
    gKante = vec4(0., 0., 0., diffuseColor.a);
  #else
    gKante = vec4(0., 0., 0., ${COMIC ? '0.' : 'diffuseColor.a'});
    ${COMIC ? '' : 'if (diffuseColor.a < .7) outgoingLight *= .32;'}
  #endif
#endif
` + K.opaque_fragment;
}

// ---- Bildfilter ----
export const QUER = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const TIEFE = 'uniform float nah,fern;uniform sampler2D tF,tK,tD;uniform vec2 px;varying vec2 vUv;float ld(vec2 u){return nah*fern/(fern-texture2D(tD,u).x*(fern-nah));}\n';
const KANTEN = `
  vec4 k0=texture2D(tK,vUv);float d0=ld(vUv);vec3 n0=vec3(k0.xy*2.-1.,0.);n0.z=sqrt(max(0.,1.-dot(n0.xy,n0.xy)));float aussen=0.,innen=0.;
  for(int i=0;i<16;i++){float w=float(i)*.785398+(i<8?0.:.3927),r=i<8?1.:.55;vec2 u=vUv+vec2(cos(w),sin(w))*px*r;vec4 k=texture2D(tK,u);float d=ld(u);
    float id=step(.012,abs(k.b-k0.b)),sprung=step(SPRUNG,abs(d0-d));
    aussen+=max(id,sprung)*VORNE*step(k.a,.003);
    if(i>7&&k0.b>.05){vec3 n=vec3(k.xy*2.-1.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));innen+=(1.-id)*step(KNICK,1.-dot(n,n0));}}
  aussen/=16.;innen/=8.;`;
// Trennlinie der Gegenüberstellung: leicht schräg, jede Hälfte zeichnet nur ihre Seite
const SCHNITT = 'uniform vec4 schnitt;uniform float seite;float trenn(){return seite==0.?1e4:(dot(gl_FragCoord.xy-schnitt.xy,schnitt.zw))*seite;}\n';
const FILTER = {
  comic: TIEFE + SCHNITT + `uniform float gr;void main(){float s=trenn();if(s<0.)discard;
  ${KANTEN.replace('SPRUNG', '.42+d0*.004').replace('VORNE', 'step(d,d0+.07)').replace('KNICK', '.3')}
  vec3 f=texture2D(tF,vUv).rgb;float l=max(smoothstep(.1,.3,aussen),.8*min(1.,gr)*smoothstep(.2,.5,innen))*(1.-k0.a);
  f=mix(f,f*f*.1+vec3(.012,.007,.03),l);
  if(s<7.*gr)f=s<4.2*gr?vec3(1.):vec3(.012,.007,.03);
  gl_FragColor=vec4(f,1.);
  #include <colorspace_fragment>
  }`,
  terminal: TIEFE + `void main(){
  ${KANTEN.replace('SPRUNG', '.3+d0*.004').replace('VORNE', 'step(d0,d+.07)').replace('KNICK', '(k0.b>.55?.24:.12)')}
  vec4 f=texture2D(tF,vUv);float l=max(smoothstep(.1,.3,aussen),.62*smoothstep(.12,.4,innen))*(1.-k0.a);
  gl_FragColor=vec4(mix(f.rgb*(k0.b>.55?.13:.035)+f.rgb*l,f.rgb,k0.a),1.);}`,
};
const WEICH = 'uniform sampler2D tF;uniform vec2 px;varying vec2 vUv;void main(){vec3 s=texture2D(tF,vUv).rgb*.227;for(int i=1;i<5;i++){float g=i==1?.194:i==2?.121:i==3?.054:.016;s+=(texture2D(tF,vUv+px*float(i)).rgb+texture2D(tF,vUv-px*float(i)).rgb)*g;}gl_FragColor=vec4(s,1.);}';
const SCHIRM = SCHNITT + `uniform sampler2D tF,tG;uniform float gr;varying vec2 vUv;void main(){float s=trenn();if(s<0.)discard;
  vec3 f=texture2D(tF,vUv).rgb+texture2D(tG,vUv).rgb*.85;f+=vec3(.0008,.006,.003);
  f*=.86+.14*step(.5,fract(gl_FragCoord.y/(3.*gr)));vec2 q=vUv-.5;f*=1.-.55*dot(q,q)*1.6;
  if(s<3.*gr)f=s<1.5*gr?vec3(.1,.8,.35):vec3(0.);
  gl_FragColor=vec4(f,1.);
  #include <colorspace_fragment>
  }`;

/** Gezeichnete Leinwand als Bild für Lautwörter, Wolken und Blitze */
export const bild = (b, h, f) => { const c = document.createElement('canvas'); c.width = b; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
export const zufall = s => () => (s = s * 16807 % 2147483647) / 2147483647;

// ---- Lautwörter: jeder Buchstabe ist ein eigener Linienzug, keine Schriftart ----
const BUCHSTABEN = {
  W: [[[0, 0], [.24, 1], [.5, .3], [.76, 1], [1, -.05]]], U: [[[0, 0], [.03, .72], [.28, 1], [.72, 1], [.97, .72], [1, 0]]], M: [[[0, 1], [.1, 0], [.5, .62], [.9, 0], [1, 1]]],
  K: [[[0, 0], [0, 1]], [[.9, 0], [.08, .55], [.95, 1.05]]], R: [[[0, 1.02], [0, .02], [.7, .02], [.92, .28], [.66, .54], [.06, .54]], [[.45, .54], [.95, 1.04]]], A: [[[0, 1.04], [.5, 0], [1, 1.04]], [[.24, .68], [.76, .68]]],
  T: [[[-.02, .02], [1.02, .02]], [[.5, .02], [.5, 1.04]]], Z: [[[0, .02], [.95, .02], [.04, 1], [1, 1]]], C: [[[1, .14], [.68, 0], [.2, .08], [0, .5], [.2, .92], [.68, 1], [1, .86]]], P: [[[0, 1.04], [0, .02], [.72, .02], [.94, .3], [.7, .58], [.05, .58]]], F: [[[.98, .02], [0, .02], [0, 1.04]], [[.05, .5], [.75, .5]]],
};
const LAUTE = { kanone: 'WUMM', mg: 'RATATA', rakete: 'KRAWUMM', strahl: 'ZAPP', dorn: 'ZACK', sporen: 'PUFF', haubitze: 'KRAWUMM' };
const LAUTFARBE = { kanone: ['#fff04a', '#ff8a1c', '#e8342a'], strahl: ['#ffffff', '#ffd0f0', '#d82a78'], dorn: ['#f4ff70', '#9be02c', '#2c8a3a'], sporen: ['#ffd8ff', '#e078f0', '#7a30b0'] };
function lautbild(waffe) {
  const wort = LAUTE[waffe] ?? 'WUMM', [f1, f2, f3] = LAUTFARBE[waffe] ?? LAUTFARBE.kanone, B = 1024, H = 640, rn = zufall(wort.length * 977 + 5), tinte = '#140b22';
  return bild(B, H, g => {
    g.translate(B / 2, H / 2); g.lineJoin = 'miter'; g.miterLimit = 3;
    const stern = (n, ra, rb, k) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const w = i / n * Math.PI + .1, r = i % 2 ? rb : ra * (.8 + rn() * .3); g.lineTo(Math.cos(w) * r * 1.5 * k, Math.sin(w) * r * k); } g.closePath(); };
    if (COMIC) {
      stern(15, 300, 205, 1); g.fillStyle = f3; g.fill(); g.lineWidth = 16; g.strokeStyle = tinte; g.stroke();
      stern(13, 236, 168, 1); g.save(); g.fillStyle = '#fff8d8'; g.fill(); g.clip(); g.fillStyle = f1; for (let y = -260; y < 260; y += 22) for (let x = -400; x < 400; x += 22) { const r = 11 * Math.min(1, Math.hypot(x / 1.5, y) / 210); g.beginPath(); g.arc(x + (y / 22 & 1) * 11, y, r, 0, 7); g.fill(); } g.restore();
    }
    // Buchstaben auf einem Bogen, zur Mitte hin grösser, jeder etwas verdreht
    const n = wort.length, breit = 860 / Math.max(n, 4), L = [...wort].map((z, i) => { const e = (i + .5) / n * 2 - 1, k = 1.12 - .3 * e * e; return { z, x: e * breit * n / 2 * .86, y: e * e * 46 - 8, w: e * .16 + (rn() - .5) * .14, b: breit * .6 * k, h: Math.min(280, breit * 1.25 + 60) * k }; });
    const zug = (dicke, farbe, dx = 0, dy = 0) => { for (const q of L) { g.save(); g.translate(q.x + dx, q.y + dy); g.rotate(q.w); g.transform(1, 0, -.12, 1, 0, 0); g.beginPath(); for (const l of BUCHSTABEN[q.z]) l.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo']((a - .5) * q.b, (b - .5) * q.h)); g.lineWidth = dicke * breit / 200; g.strokeStyle = farbe; g.stroke(); g.restore(); } };
    if (COMIC) {
      zug(92, tinte, 12, 14); zug(92, tinte); zug(70, '#ffffff'); zug(52, tinte);
      const v = g.createLinearGradient(0, -130, 0, 130); v.addColorStop(0, f1); v.addColorStop(.48, f1); v.addColorStop(.52, f2); v.addColorStop(1, f3); zug(38, v);
    } else { zug(84, '#020a05'); zug(66, '#ffe070'); zug(54, '#020a05'); zug(34, '#ffe070'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(2,10,5,.45)'; for (let y = -320; y < 320; y += 14) g.fillRect(-512, y, 1024, 5); }
  });
}

// ---- Einfache eigene Formen für Bewuchs, Mass wie die Modelle ----
function formen(leicht) {
  const sammel = () => {
    const P = [], N = [], C = [], c = new T.Color();
    /** glatt: Normalen einer Kugel um die eigene Mitte, damit die Lichtstufen ruhige Bögen geben */
    const dazu = (g, farbe, m = new T.Matrix4(), glatt = false) => {
      g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); if (!glatt) g.computeVertexNormals(); c.set(farbe); const p = g.attributes.position, n = g.attributes.normal, mitte = new T.Vector3().setFromMatrixPosition(m), v = new T.Vector3();
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); if (glatt) { v.set(p.getX(i), p.getY(i), p.getZ(i)).sub(mitte).normalize(); N.push(v.x, v.y, v.z); } else N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); }
    };
    return { dazu, fertig: () => { const g = new T.BufferGeometry(); for (const [k, L] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new T.Float32BufferAttribute(L, 3)); return g; } };
  };
  const M = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  const fein = COMIC ? (leicht ? 1 : 2) : 0, kugel = () => new T.IcosahedronGeometry(1, fein), rohr = (a, b, h, n = COMIC ? 7 : 4) => new T.CylinderGeometry(a, b, h, n, 1).translate(0, h / 2, 0), kegel = (r, h, n = COMIC ? 9 : 5) => new T.ConeGeometry(r, h, n).translate(0, h / 2, 0);
  const krone = (L, f, stamm) => () => { const s = sammel(); if (stamm) s.dazu(rohr(.16, .3, stamm), COMIC ? '#8a4f2a' : '#1a7a40'); for (const [x, y, z, r, q = .92] of L) s.dazu(kugel(), f, M(x, y, z, r, r * q, r, 0, x), COMIC); return s.fertig(); };
  const nadel = (L, f) => () => { const s = sammel(); s.dazu(rohr(.14, .24, 1.3), COMIC ? '#7a4426' : '#1a7a40'); for (const [y, r, h] of L) s.dazu(kegel(r, h), f, M(0, y, 0, 1, 1, 1, .03, y, .02), false); return s.fertig(); };
  const brocken = (L, f) => () => { const s = sammel(), rn = zufall(L.length * 31 + 7); for (const [x, y, z, a, b, c] of L) { const g = new T.IcosahedronGeometry(1, COMIC ? 1 : 0), p = g.attributes.position, merk = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!merk.has(k)) merk.set(k, .78 + rn() * .36); p.setXYZ(i, p.getX(i) * merk.get(k), p.getY(i) * merk.get(k), p.getZ(i) * merk.get(k)); } s.dazu(g, f, M(x, y, z, a, b, c, 0, x * 3, .1)); } return s.fertig(); };
  const F = COMIC ? { laub: '#57b83c', laub2: '#86cc3a', nadel: '#1f8f5c', nadel2: '#2ca05a', busch: '#6cc244', duerr: '#e0a04a', fels: '#9a94b8', holz: '#8a5a3c', tot: '#8d7a86' } : { laub: '#30d870', laub2: '#30d870', nadel: '#28c878', nadel2: '#28c878', busch: '#1c9a4c', duerr: '#4a7a2a', fels: '#2a7a66', holz: '#2a7a48', tot: '#3a7a5a' };
  const ast = (s, x, y, z, h, rx, rz, d = .1) => s.dazu(rohr(d * .35, d, h, COMIC ? 5 : 3), F.tot, M(x, y, z, 1, 1, 1, rx, 0, rz));
  return {
    laubbaum: krone(COMIC ? [[0, 3.1, 0, 1.55], [1.25, 2.55, .35, 1.1], [-1.2, 2.6, .3, 1.15], [.15, 2.45, 1.05, 1.1], [.2, 4, -.2, 1.05]] : [[0, 3, 0, 1.75, 1]], F.laub, 1.9),
    laubbaum2: krone(COMIC ? [[0, 4.2, 0, 1.15, 1.25], [.6, 3.1, .3, 1.05], [-.65, 3, .2, 1.05], [0, 2.7, .7, .9]] : [[0, 3.6, 0, 1.25, 1.6]], F.laub2, 2.2),
    kiefer: nadel([[.9, 1.45, 2.1], [2.1, 1.15, 1.9], [3.3, .8, 1.9]], F.nadel), kiefer2: nadel([[.8, 1.25, 1.8], [1.9, .95, 2.1]], F.nadel2),
    busch: krone([[0, .5, 0, .85], ...(COMIC ? [[.8, .4, .2, .6], [-.75, .42, .15, .65]] : [])], F.busch), trockenbusch: () => { const s = sammel(); for (let i = 0; i < (COMIC ? 9 : 5); i++) s.dazu(kegel(.2, 1.5, COMIC ? 4 : 3), F.duerr, M(0, 0, 0, 1, .8 + (i % 3) * .25, 1, Math.sin(i * 2.4) * .8 * (i ? 1 : 0), 0, Math.cos(i * 2.4) * .8 * (i ? 1 : 0))); return s.fertig(); },
    fels: brocken([[0, .5, 0, 1.6, 1.4, 1.5], [1.3, .1, .8, .7, .6, .7]], F.fels), felsnadel: brocken([[0, 1.1, 0, 1, 2.6, 1], [1, .5, .5, .7, 1.4, .7], [-.8, .3, .6, .7, .9, .7]], F.fels), felsplatte: brocken([[0, .1, 0, 1.9, .5, 1.6], [.2, .5, -.1, 1.3, .4, 1.1]], F.fels),
    stamm: () => { const s = sammel(); s.dazu(new T.CylinderGeometry(.42, .5, 4.4, COMIC ? 9 : 5), F.holz, M(0, .45, 0, 1, 1, 1, 0, 0, HP)); if (COMIC) for (const x of [-2.21, 2.21]) s.dazu(new T.CylinderGeometry(.38, .38, .03, 9), '#f0c080', M(x, .45, 0, 1, 1, 1, 0, 0, HP)); return s.fertig(); },
    totbaum: () => { const s = sammel(); s.dazu(rohr(.1, .3, 3.6, COMIC ? 7 : 4), F.tot); ast(s, 0, 1.7, 0, 1.7, 0, -.9, .14); ast(s, 0, 2.2, 0, 1.4, .3, .9, .13); ast(s, 0, 2.7, 0, 1.2, -.8, .2); ast(s, .7, 2.3, 0, .8, .4, .2, .08); return s.fertig(); },
    pilze: () => { const s = sammel(); for (const [x, z, h, r] of [[0, 0, 1.4, .85], [.9, .4, .8, .55], [-.75, .5, 1, .6]]) { s.dazu(rohr(.14, .2, h), COMIC ? '#ffe8f4' : '#8a50b0', M(x, 0, z)); s.dazu(new T.SphereGeometry(1, COMIC ? 12 : 6, COMIC ? 6 : 3, 0, 6.3, 0, 1.6), COMIC ? '#d43a9c' : '#b060e0', M(x, h - .05, z, r, r * .75, r)); if (COMIC) for (const [a, b] of [[0, .55], [2.1, .6], [4.2, .55]]) s.dazu(new T.SphereGeometry(.2, 6, 4), '#ffffff', M(x + Math.cos(a) * r * b, h + r * .56, z + Math.sin(a) * r * b, r, r * .6, r)); } return s.fertig(); },
  };
}

/** Alles, was die Kartenansicht vom Stil braucht. Liefert null ohne Stil. zelle(c, r) nennt die Geländeart. */
export function macheStil({ R, W, H, S3, zelle, gruen, leicht }) {
  if (!STIL) return null;
  R.toneMapping = T.NoToneMapping;
  const zeit = { value: 0 }, wert = { value: 0 }; // Uhr und Nacht (0 bis 1) für alle eigenen Stoffe

  // ---- Zeichnen in zwei Schritten ----
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null), vorn = new T.Scene(), kam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; vorn.add(quad);
  const stoffFilter = (f, u) => new T.ShaderMaterial({ vertexShader: QUER, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
  const kante = stoffFilter(FILTER[STIL], { tF: null, tK: null, tD: null, px: new T.Vector2(), nah: 1, fern: 2, schnitt: new T.Vector4(), seite: 0, gr: 1 });
  const weich = COMIC ? null : stoffFilter(WEICH, { tF: null, px: new T.Vector2() }), schirm = COMIC ? null : stoffFilter(SCHIRM, { tF: null, tG: null, schnitt: new T.Vector4(), seite: 0, gr: 1 });
  let ziel = null, neben = [];
  const flaechen = (b, h) => {
    if (ziel?.width === b && ziel.height === h) return; ziel?.dispose(); for (const z of neben) z.dispose();
    ziel = new T.WebGLRenderTarget(b, h, { count: 2, type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(b, h, T.UnsignedIntType) }); ziel.textures[1].type = T.UnsignedByteType; ziel.textures[1].minFilter = ziel.textures[1].magFilter = T.NearestFilter;
    const n = (k, l) => new T.WebGLRenderTarget(k, l, { type: T.HalfFloatType, depthBuffer: false }); neben = COMIC ? [] : [n(b, h), n(b >> 2, h >> 2), n(b >> 2, h >> 2)];
  };
  const ab = (m, z) => { quad.material = m; R.setRenderTarget(z); R.render(vorn, kam); };
  /** Wie R.render, x bis h in Bildpunkten der Seite. teil: { x, y, dx, dy, seite } für die schräge Trennung */
  function male(sc, cam, x, y, b, h, teil = null) {
    const p = R.getPixelRatio(), pb = Math.max(4, Math.round(b * p)), ph = Math.max(4, Math.round(h * p)), gr = Math.max(p, .75) * Math.max(.6, Math.min(1.5, Math.min(b, h) / 800)); flaechen(pb, ph); zeit.value = performance.now() / 1000;
    const schere = R.getScissorTest(); R.setScissorTest(false); R.setRenderTarget(ziel); R.render(sc, cam);
    const u = kante.uniforms; [u.tF.value, u.tK.value] = ziel.textures; u.tD.value = ziel.depthTexture; u.nah.value = cam.near; u.fern.value = cam.far; u.px.value.set(1 / pb, 1 / ph).multiplyScalar((COMIC ? 1.75 : 1.1) * gr);
    const s = COMIC ? u : schirm.uniforms; s.gr.value = gr; s.seite.value = teil?.seite ?? 0; if (teil) s.schnitt.value.set(teil.x * p, teil.y * p, teil.dx, teil.dy);
    if (!COMIC) {
      const [voll, a, c] = neben; ab(kante, voll); weich.uniforms.tF.value = voll.texture; weich.uniforms.px.value.set(1.3 / a.width, 0); ab(weich, a); weich.uniforms.tF.value = a.texture; weich.uniforms.px.value.set(0, 1.3 / a.height); ab(weich, c); s.tF.value = voll.texture; s.tG.value = c.texture;
    }
    R.setRenderTarget(null); R.setViewport(x, y, b, h); R.setScissor(x, y, b, h); R.setScissorTest(schere || Boolean(teil)); const auto = R.autoClear; R.autoClear = false; quad.material = COMIC ? kante : schirm; R.render(vorn, kam); R.autoClear = auto; R.setScissorTest(schere);
  }

  // ---- Stoffe ----
  const std = (o = {}) => new T.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });
  const eigen = (o, schluessel, vertex, fragment, uniforms = {}, kopf = '') => {
    const m = std(o); m.customProgramCacheKey = () => STIL + schluessel;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms, { zeit, wert }); s.vertexShader = `varying vec3 vP;${kopf}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;' + vertex); s.fragmentShader = `uniform float zeit,wert;varying vec3 vP;${kopf}\n` + RAUSCH + s.fragmentShader.replace('#include <map_fragment>', fragment); };
    return m;
  };
  const arten = new T.DataTexture(new Uint8Array(W * H).map((_, i) => ARTEN.indexOf(zelle(i % W, i / W | 0)) * 25), W, H, T.RedFormat); arten.needsUpdate = true;
  const wahl = (L, nr = 't1') => L.slice(0, -1).reduceRight((a, f, i) => `${nr}==${i}?${lin(f)}:${a}`, lin(L.at(-1)));
  // Reihenfolge wie ARTEN: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer
  const BODENFARBE = COMIC ? (gruen ? ['#a6dc52', '#5cae48', '#b9b2d2', '#ffdf8c', '#a874d8', '#ffe9a8', '#e8b878', '#e4dfee', '#8f93b4', '#d0b8a8'] : ['#f2c763', '#8fae4a', '#b9b0cc', '#ffe6a0', '#a874d8', '#ffe9a8', '#e0a468', '#e6e0ea', '#8f93b4', '#d2b49c'])
    : ['#0d5a2c', '#0f7a38', '#1a8a70', '#5a6a1c', '#7a38a0', '#0a5a6a', '#2a7a3a', '#1c6a44', '#0f5a3a', '#3a6a3a'];
  const HEX = `
  vec2 p=vP.xz,w=p+(vec2(ns(p*1.4),ns(p*1.4+40.))-.5)*${COMIC ? '.62' : '.0'}+(vec2(ns(p*5.),ns(p*5.+9.))-.5)*${COMIC ? '.12' : '0.'};float r0=floor(w.y/1.5+${((H - 1) / 2).toFixed(2)}+.5),b1=99.,b2=99.;int t1=0;vec2 m1=vec2(0.),q1=vec2(0.);
  for(float r=r0-1.;r<=r0+1.;r++){float o=mod(r,2.)*.5,c0=floor(w.x/${S3}+${((W - .5) / 2).toFixed(3)}-o+.5);for(float c=c0-1.;c<=c0+1.;c++){vec2 m=vec2((c+o-${((W - .5) / 2).toFixed(3)})*${S3},(r-${((H - 1) / 2).toFixed(2)})*1.5);float d=distance(m,w);int t=int(texture2D(arten,(vec2(clamp(c,0.,${W - 1}.),clamp(r,0.,${H - 1}.))+.5)/vec2(${W}.,${H}.)).r*10.2+.5);
    if(d<b1){b1=d;t1=t;m1=m;q1=vec2(c,r);}}}
  float grenze=9.;int t2=t1;for(float r=r0-1.;r<=r0+1.;r++){float o=mod(r,2.)*.5,c0=floor(w.x/${S3}+${((W - .5) / 2).toFixed(3)}-o+.5);for(float c=c0-1.;c<=c0+1.;c++){vec2 m=vec2((c+o-${((W - .5) / 2).toFixed(3)})*${S3},(r-${((H - 1) / 2).toFixed(2)})*1.5);int t=int(texture2D(arten,(vec2(clamp(c,0.,${W - 1}.),clamp(r,0.,${H - 1}.))+.5)/vec2(${W}.,${H}.)).r*10.2+.5);if(t!=t1){float d=dot((m+m1)*.5-w,normalize(m-m1));if(d<grenze){grenze=d;t2=t;}}}}
`;
  const BODEN = COMIC ? HEX + `
  vec3 e=${wahl(BODENFARBE)};float fl=ns(p*.75+20.)+.35*ns(p*2.6);float steil=1.-normalize(cross(dFdy(vP),dFdx(vP))).y*sign(normalize(cross(dFdy(vP),dFdx(vP))).y);
  e*=t1==8||t1==5?1.:mix(.9,1.,smoothstep(.62,.65,fl));e=mix(e,e*vec3(1.1,1.08,.95),step(1.,fl));
  // Gezeichnete Kleinigkeiten je Geländeart
  vec2 z=p*1.9,zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.);zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.5;
  if((t1==0||t1==1)&&h>.52){float k=min(abs(zf.x+zf.y*.45-.05),min(abs(zf.x),abs(zf.x-zf.y*.5+.06)));float s=step(abs(zf.y),.1+.04*h)*step(k,.017);e=mix(e,e*.6,s);}
  if(t1==3){float s=abs(fract(p.y*1.25+sin(p.x*2.1+floor(p.y*1.25)*2.)*.16)-.5);e=mix(e,e*vec3(.86,.78,.66),step(s,.035)*step(.42,ns(p*vec2(.9,1.25)+5.)));}
  if(t1==4){float s=length(zf);e=mix(e,h>.5?e*.55:vec3(.86,.62,.98),step(s,.1+.14*h));}
  if(t1==8){vec2 f=abs(fract(p*vec2(1.1,1.1))-.5);e=mix(e,e*.86,step(.475,max(f.x,f.y)));vec2 v=w-m1;float s=step(abs(v.y),.035)*step(abs(abs(v.x)-.43),.2);e=mix(e,vec3(.95,.93,.8),s*.75);}
  if(t1==7){vec2 f=abs(fract(p*1.6+vec2(floor(p.y*1.6)*.5,0.))-.5);e=mix(e,e*.86,step(.47,max(f.x,f.y))*step(.4,ns(p*1.2)));}
  if(t1==9){float s=max(abs(zf.x+zf.y*.4),abs(zf.y-zf.x*.3));e=mix(e,h>.6?e*.62:e*1.2,step(s,.08+.1*h));}
  if(t1==2||steil>.32){vec3 g=mix(${lin('#b9b2d2')},${lin('#8e86b4')},step(.5,fract(vP.y*1.7+ns(p*1.5)*1.3)));e=mix(e,g,t1==2?1.:smoothstep(.32,.34,steil));}
  // Ufer und Wassersaum
  if(vP.y<.3&&(t1==5||t2==5))e=mix(${lin('#ffe9a8')},vec3(1.),step(vP.y,.19));
  else if(t1!=t2&&t1!=5&&t2!=5)e=mix(e,e*vec3(.42,.36,.5),1.-smoothstep(.022,.034,grenze));
  float aus=max(abs(p.x)-${(W * S3 / 2 + .5).toFixed(2)},abs(p.y)-${(H * .75 + .3).toFixed(2)});e=mix(e,e*.72,step(0.,aus)*step(.5,fract((p.x+p.y)*2.2)));
  diffuseColor.rgb=e;` : HEX + `
  vec3 e=${wahl(BODENFARBE)};float hh=vP.y*(t1==2?3.2:4.),fw=max(fwidth(hh),.0001);float ln=(1.-smoothstep(.6,1.5,abs(fract(hh-.5)-.5)/fw))*(t1==2?1.:.3*step(.5,vP.y));
  vec2 g=abs(fract(p*4.)-.5),fg=max(fwidth(p*4.),vec2(.0001));float pkt=(1.-smoothstep(.06,.12,length(fract(p*4.+.5)-.5)))*.8;
  if(t1==3)ln=max(ln*.5,pkt);if(t1==1)ln=max(ln*.6,.5*(1.-smoothstep(.6,1.6,min(g.x/fg.x,9.)))*step(.5,fract(p.y*4.)));
  if(t1==4)ln=max(ln*.3,.8*(1.-smoothstep(.6,1.6,min(abs(fract((p.x+p.y)*2.6)-.5)/fwidth((p.x+p.y)*2.6),abs(fract((p.x-p.y)*2.6)-.5)/fwidth((p.x-p.y)*2.6)))));
  if(t1==9)ln=max(ln*.5,.8*(1.-smoothstep(.0,.05,abs(max(abs(fract(p.x*2.6)-.5),abs(fract(p.y*2.6+p.x)-.5))-.2)))*step(.5,hs(floor(vec2(p.x*2.6,p.y*2.6+p.x)))));
  if(t1==8)ln=max(ln*.2,.55*step(abs(vP.z-m1.y),.03)*step(abs(abs(vP.x-m1.x)-.43),.2));
  float gz=1.-smoothstep(.6,1.6,grenze/fwidth(grenze));if(t1!=t2)ln=max(ln,gz*.8);
  diffuseColor.rgb=e*(ln*1.7+.05);gDirekt=1.;`;
  const boden = () => eigen({ roughness: .2 }, `boden${W},${H},${gruen}`, '', BODEN, { arten: { value: arten } }, `uniform sampler2D arten;`);
  const wasser = () => eigen({ roughness: .2 }, 'wasser', '', COMIC ? `
  vec2 p=vec2(vP.x,-vP.y);float a=ns(p*.6+zeit*.05);vec3 e=mix(${lin('#35b4ee')},${lin('#1e8fdc')},step(.52,a));
  float s=abs(fract(p.y*1.15+sin(p.x*2.4+zeit*.5+floor(p.y*1.15)*1.7)*.13)-.5);e=mix(e,vec3(.86,.97,1.),step(s,.035)*step(.56,ns(p*vec2(1.1,1.15)+vec2(zeit*.12,3.))));diffuseColor.rgb=e;` : `
  vec2 p=vec2(vP.x,-vP.y);float s=abs(fract(p.y*2.6+sin(p.x*3.+zeit*.7)*.12)-.5);diffuseColor.rgb=${lin('#1ab4c8')}*(.04+.8*(1.-smoothstep(.0,1.6,s/fwidth(p.y*2.6)))*step(.45,ns(p*1.3+vec2(zeit*.15,0.))));gDirekt=1.;`);

  /** Ersatz für die Stoffe von Schnittkante, Rahmen, Beschriftung und Tisch, in der Reihenfolge von lagetisch() */
  function tisch([schnitt, rahmen, marken, platte]) {
    const setze = (m, s) => { if (m) m.material = s; };
    if (COMIC) {
      setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2 }, 'schnitt', '', `float t=-vP.y+(ns(vP.xz*1.3)-.5)*.3;diffuseColor.rgb=t<.12?${lin('#7a4a34')}:t<.55?${lin('#c8764a')}:${lin('#8a5a78')};float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x;diffuseColor.rgb*=step(.93,fract(t*2.4+.2))*step(.4,ns(vec2(u*1.5,t*3.)))>.5?.55:1.;`));
      setze(rahmen, eigen({ roughness: 1 }, 'rahmen', '', `diffuseColor.rgb=mix(${lin('#fff6dc')},${lin('#5a63b8')},wert);`));
      setze(marken, new T.MeshBasicMaterial({ map: marken.material.map, color: 0x1a1030, transparent: true, opacity: .92, depthWrite: false }));
      setze(platte, eigen({ roughness: .2 }, 'tisch', '', `
  vec2 p=vP.xz;float l=length(p)/38.;vec2 r=mat2(.7071,.7071,-.7071,.7071)*p*1.25;float d=length(fract(r)-.5);vec3 a=mix(${lin('#3aa6a0')},${lin('#2b2a78')},wert),b=mix(${lin('#2f9490')},${lin('#1b1850')},wert);
  diffuseColor.rgb=mix(a,b,step(d,.08+l*.52));`));
    } else {
      setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2 }, 'schnitt', '', `float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x;float s=abs(fract(vP.y*5.)-.5);diffuseColor.rgb=${lin('#0f7a3a')}*(.05+.7*(1.-smoothstep(.0,1.5,s/fwidth(vP.y*5.))));gDirekt=1.;`));
      setze(rahmen, std({ color: '#25c464' })); setze(marken, new T.MeshBasicMaterial({ map: marken.material.map, color: 0x3cf088, transparent: true, opacity: .95, depthWrite: false }));
      setze(platte, eigen({ roughness: .2 }, 'tisch', '', `vec2 g=abs(fract(vP.xz/3.)-.5),f=fwidth(vP.xz/3.);float l=max(smoothstep(.5-f.x*1.2,.5,g.x),smoothstep(.5-f.y*1.2,.5,g.y));diffuseColor.rgb=${lin('#0a4a24')}*(l*.55+.02)*(1.-smoothstep(18.,42.,length(vP.xz)));gDirekt=1.;`));
    }
  }

  // ---- Modelle ----
  const eigene = formen(leicht), fertig = new Map();
  const SEITE = COMIC ? { '#5aa0f2': '#2f7dff', '#f0553c': '#ff3b2e', '#5fd0a8': '#22b573' } : { '#5aa0f2': '#4fc3ff', '#f0553c': '#ff4a30', '#5fd0a8': '#b8ff48' };
  const HAUS = /^(bunker|fabrik|mine|ruine|stellung|zentrum)$/;
  const einfarbig = std({ vertexColors: true });
  /** Eigene Form oder geladenes Modell mit Stoff dieses Stils */
  async function lade(n, laden) {
    if (eigene[n]) { if (!fertig.has(n)) fertig.set(n, eigene[n]()); const s = new T.Group(), m = new T.Mesh(fertig.get(n), einfarbig); m.name = n; s.add(m); return { scene: s }; }
    const q = await laden(); q.scene.traverse(m => {
      if (!m.isMesh) return; const a = m.material;
      m.material = m.name === 'glut' ? std({ color: 0x000000, emissive: a.emissive, emissiveIntensity: 1 }) : COMIC ? std({ map: a.map, metalness: HAUS.test(n) ? 0 : 1 }) : std({ metalness: HAUS.test(n) ? 0 : 1, color: '#46d880' });
    }); return q;
  }
  const faerbe = (m, farbe) => { if (m.metalness > .5) m.color.set(SEITE[farbe] ?? farbe); };

  // ---- Bewuchs ausdünnen und umfärben ----
  const C = new T.Color(), hsl = {};
  const gras = L => (COMIC ? L.filter((_, i) => i % 22 === 0).map(q => { q[8].getHSL(hsl); q[4] *= 2.3; q[5] *= 1.7; q[8] = new T.Color().setHSL(gruen ? .25 + hsl.l * .2 : .1 + hsl.l * .08, .62, .36 + hsl.l * .5); return q; }) : []);
  const steine = L => L.filter((_, i) => i % (COMIC ? 11 : 12) === 0).map(q => { if (COMIC) { q[4] *= 1.7; q[5] *= 1.4; q[8] = new T.Color('#b4aecb'); } else q[8] = new T.Color('#1a6a4a'); return q; });
  const grasStoff = () => std({ side: T.DoubleSide, roughness: .2 });
  const mauer = () => eigen({}, 'mauer', 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', '', {}, 'varying vec2 vM;');
  const mauerStoff = () => {
    const m = mauer(), alt = m.onBeforeCompile;
    m.onBeforeCompile = s => { alt(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', COMIC ? `
  { vec3 c=vColor.rgb;float mx=max(c.r,max(c.g,c.b));bool zi=c.r>c.g*1.58;c=pow(c/mx,vec3(zi?1.:1.5));c=zi?mix(vec3(.86,.5,.27),vec3(.7,.34,.17),step(.05,mx-.09)):c*vec3(.98,.95,1.);
    if(zi){vec2 z=vM/vec2(.17,.085);z.x+=.5*mod(floor(z.y),2.);vec2 f=abs(fract(z)-.5);c*=max(step(.42,f.y),step(.45,f.x))>.5?.66:1.;}else{float r=ns(vM*9.+vP.xz);c*=r>.72?.82:1.;}
    diffuseColor.rgb=c; }` : 'diffuseColor.rgb=vColor.r>vColor.g*1.58?vec3(.16,.62,.2):vec3(.08,.6,.34);'); };
    return m;
  };

  // ---- Licht ----
  function licht(n, { sc, hemi, sun }) {
    wert.value = n; const m = (a, b) => new T.Color(a).lerp(new T.Color(b), n); sc.environment = null; sun.intensity = hemi.intensity = 1;
    if (COMIC) { sun.color.copy(m('#fffaf0', '#8fa4ff')); hemi.color.copy(m('#a08fdc', '#4c4798')); hemi.groundColor.setRGB(n * .62, 0, 0); sc.background.copy(m('#2f9490', '#1b1850')); }
    else { sun.color.set(0xffffff); hemi.color.copy(m('#ffffff', '#b8c8ff')); hemi.groundColor.setRGB(0, 0, 0); sc.background.set(0x000301); }
  }

  // ---- Nebel und letzte bekannte Orte ----
  const schleier = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { wert }, vertexShader: 'varying vec3 vO;void main(){vO=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `layout(location = 1) out highp vec4 gKante;uniform float wert;varying vec3 vO;void main(){vec2 p=vO.xz;gKante=vec4(0.);` + (COMIC
      ? `vec2 r=mat2(.7071,.7071,-.7071,.7071)*p*3.;float d=length(fract(r)-.5);gl_FragColor=vec4(mix(${lin('#4a4690')},${lin('#0c0a2e')},wert),d<.33?.8:.46);}`
      : `float s=step(.5,fract((p.x+p.y)*3.));gl_FragColor=vec4(0.,.012*s,.006*s,.72);}`),
  });
  const geist = () => (COMIC ? std({ color: '#f4f0ff', roughness: 1 }) : std({ color: '#dcece2' }));

  // ---- Schilder ----
  function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
    const f = SEITE[farbe] ?? farbe, tinte = COMIC ? '#160c26' : '#020a05', mitte = COMIC ? 'italic 900 46px system-ui,sans-serif' : '60px Terminal,monospace'; g.globalAlpha = matt ? .62 : 1; g.lineJoin = 'miter';
    const kasten = (x, y, b, h, s) => { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + b + s, y); g.lineTo(x + b - s, y + h); g.lineTo(x - s, y + h); g.closePath(); };
    if (rg) { kasten(200, 8, 56, 62, COMIC ? 5 : 0); g.fillStyle = tinte; g.fill(); g.lineWidth = 5; g.strokeStyle = COMIC ? '#ffd23c' : f; g.stroke(); winkel(g, 228, 40, rg); }
    kasten(12, 8, 170, 62, COMIC ? 7 : 0); g.fillStyle = COMIC ? '#ffffff' : tinte; g.fill();
    if (COMIC) { g.save(); g.clip(); g.fillStyle = f; g.fillRect(0, 0, 66, 80); g.fillStyle = '#ddd6ea'; g.fillRect(66, 60, 130, 12); g.fillStyle = lp < 35 ? '#ff3b2e' : '#26c04e'; g.fillRect(66, 58, 118 * lp / 100, 14); g.restore(); kasten(12, 8, 170, 62, 7); }
    g.lineWidth = COMIC ? 8 : 5; g.strokeStyle = COMIC ? tinte : f; g.stroke();
    g.fillStyle = COMIC ? '#ffffff' : f; g.beginPath(); if (seite !== 'B') { g.moveTo(38, 18); g.lineTo(56, 54); g.lineTo(20, 54); } else { g.moveTo(38, 15); g.lineTo(56, 38); g.lineTo(38, 61); g.lineTo(20, 38); } g.fill();
    g.fillStyle = COMIC ? (lp < 35 ? '#d81e1e' : tinte) : lp < 35 ? '#ffd040' : '#d8ffe4'; g.font = mitte; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 104 : 122, COMIC ? 36 : 42);
    if (zeichen) { g.fillStyle = COMIC ? '#c25a00' : '#ffe070'; g.font = '900 34px system-ui,sans-serif'; g.fillText(zeichen, 160, 38); }
  }

  // ---- Wirkungen ----
  const zacken = (g, n, ra, rb, rn) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const w = i / n * Math.PI, r = i % 2 ? rb : ra * (.8 + rn() * .2); g.lineTo(128 + Math.cos(w) * r, 128 + Math.sin(w) * r); } g.closePath(); };
  const wolkenbild = bild(256, 256, g => { const K = [[128, 92, 50], [82, 118, 44], [174, 116, 46], [100, 162, 46], [156, 164, 48], [128, 130, 56]], alle = (d, f) => { g.fillStyle = f; for (const [x, y, r] of K) { g.beginPath(); g.arc(x, y, r + d, 0, 7); g.fill(); } }; if (COMIC) { alle(9, '#160c26'); alle(0, '#c9c4d8'); g.save(); g.beginPath(); for (const [x, y, r] of K) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.clip(); g.translate(-9, -13); alle(-4, '#ffffff'); g.restore(); } else { g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([12, 9]); for (const r of [50, 82, 110]) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } } });
  const blitzbild = bild(256, 256, g => { const rn = zufall(41); if (COMIC) { zacken(g, 12, 122, 66, rn); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#160c26'; g.stroke(); } else { g.strokeStyle = '#fff'; g.lineWidth = 7; zacken(g, 9, 118, 50, rn); g.stroke(); zacken(g, 9, 62, 24, rn); g.stroke(); } });
  /** Explosionen und Rauch: im Comic deckend, sie springen auf und schrumpfen weg, statt durchsichtig zu verblassen */
  const wirkung = (o, t, gr, hell) => { if (!COMIC) return; if (!o.userData.f) { o.userData.f = true; if (!hell) o.material.color.lerp(new T.Color('#ffffff'), .5); o.material.rotation = Math.random() * 6; } o.material.opacity = 1; o.scale.setScalar(gr * (hell ? .8 : 1) * (.45 + .6 * Math.sqrt(t)) * (t > .65 ? (1 - t) / .35 : 1) + .001); };
  const laute = new Map();
  /** Lautwort: springt auf, wackelt kurz und verschwindet */
  async function laut(S, ort, waffe, dauer, gr = 1) {
    if (!laute.has(waffe)) laute.set(waffe, lautbild(waffe)); const o = new T.Sprite(new T.SpriteMaterial({ map: laute.get(waffe), transparent: true, depthTest: false, depthWrite: false })); o.position.copy(ort); o.renderOrder = 30; S.add(o);
    await dauer(1150, t => { const a = Math.min(1, t * 7), k = gr * (a < 1 ? .3 + a * .95 : 1.25 - Math.min(.25, (t - .143) * 2)); o.scale.set(3.2 * k, 2 * k, 1); o.material.rotation = .1 + Math.sin(t * 46) * .03 * (1 - t); o.material.opacity = t > .8 ? (1 - t) * 5 : 1; }); S.remove(o); o.material.dispose();
  }

  // ---- Gegenüberstellung ----
  const DB = { E: gruen ? '#a6dc52' : '#f2c763', W: gruen ? '#6cba4c' : '#a8b850', H: '#e0a468', G: '#b9b2d2', S: '#ffdf8c', V: '#a874d8', R: '#d8d2e4', P: '#9a9cbc', T: '#d0b8a8', '~': '#7cc8e8' };
  const duellBoden = feld => eigen({ roughness: .2, side: T.DoubleSide }, 'duell' + feld, '', COMIC ? `
  vec2 p=vec2(vP.x,-vP.y);vec3 e=${lin(DB[feld] ?? DB.E)};float a=ns(p*vec2(.35,.7));e*=mix(.88,1.,smoothstep(.5,.52,a));
  vec2 z=p*vec2(1.1,1.5),zi=floor(z),zf=fract(z)-.5;float h=hs(zi);zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.5;${'RPT'.includes(feld) ? 'float s=step(max(abs(zf.x),abs(zf.y)*1.5),.06+.08*h);' : 'float k=min(abs(zf.x+zf.y*.45-.05),min(abs(zf.x),abs(zf.x-zf.y*.5+.06)));float s=step(abs(zf.y),.16)*step(k,.02);'}e=mix(e,e*.6,s*step(.45,h));diffuseColor.rgb=e;` : `
  vec2 p=vec2(vP.x,-vP.y)*.8,g=abs(fract(p)-.5),f=fwidth(p);float l=max(smoothstep(.5-f.x*1.3,.5,g.x),smoothstep(.5-f.y*1.3,.5,g.y));diffuseColor.rgb=${lin('#13a04e')}*(l*.8+.015)*(1.-smoothstep(10.,32.,length(vP.xy)));gDirekt=1.;`);
  /** Himmel hinter jeder Hälfte: Farbflächen, Wolken und Strahlen, die auf den Trupp zulaufen */
  function himmel(sc, dir) {
    const m = new T.Mesh(new T.PlaneGeometry(150, 70), new T.ShaderMaterial({
      uniforms: { wert, zeit }, vertexShader: 'varying vec2 vO;void main(){vO=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `layout(location = 1) out highp vec4 gKante;uniform float wert,zeit;varying vec2 vO;${RAUSCH}void main(){gKante=vec4(.5,.5,0.,${COMIC ? '0.' : '1.'});` + (COMIC ? `
  float y=vO.y+7.;vec3 o=mix(${lin(dir > 0 ? '#2f9cf4' : '#ff7a4a')},${lin('#17144e')},wert),u=mix(${lin(dir > 0 ? '#a8e4ff' : '#ffe08a')},${lin('#4a4aa8')},wert),e=mix(u,o,clamp(floor(y/1.5+.5)/5.,0.,1.));
  float w=atan(vO.y+2.,vO.x),st=step(.62,hs(vec2(floor(w*46.),3.)))*step(9.+7.*hs(vec2(floor(w*46.),8.)),length(vec2(vO.x,(vO.y+2.)*1.35)));e=mix(e,vec3(1.),st*mix(.55,.16,wert));
  float n=ns(vec2(vO.x*.16+${dir > 0 ? '3.' : '31.'},y*.42))+.35*ns(vO*.7);float wo=step(.8,n)*step(1.3,y)*step(y,9.);e=mix(e,mix(vec3(1.),vec3(.45,.47,.8),wert),wo);
  gl_FragColor=vec4(e,1.);}` : `
  float y=vO.y+7.;float b=1.2+3.*ns(vec2(vO.x*.17+${dir > 0 ? '5.' : '55.'},1.))+1.1*ns(vec2(vO.x*.6,4.));float l=1.-smoothstep(.0,1.6,abs(y-b)/fwidth(y-b));vec2 q=vO*.5;float s=step(.985,hs(floor(q)))*(1.-smoothstep(.04,.1,length(fract(q)-.5)))*step(b,y);
  gl_FragColor=vec4(${lin('#1cc460')}*(l*.8+s),1.);}`),
    })); m.position.set(0, 7, -29); sc.add(m);
  }

  if (typeof document !== 'undefined' && !document.getElementById('stilblatt')) {
    document.documentElement.dataset.stil = STIL; const b = document.createElement('style'); b.id = 'stilblatt'; b.textContent = COMIC
      ? '.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;text-shadow:none;color:#160c26;font-style:italic;margin:10px;padding:8px 14px;height:max-content;flex:0 1 calc(50% - 20px);background:#fff;border:4px solid #160c26;box-shadow:6px 6px 0 #160c26,inset 10px 0 0 var(--seite);padding-left:24px;transform:skewX(-4deg)}.gegenueber.quer{justify-content:space-between}.gegner i{height:12px;border-radius:0;background:#ddd6ea;border:2px solid #160c26}.gegner b{font-weight:900;font-size:20px;text-transform:uppercase}.gegner.treffer{animation:none}'
      : '.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;font-family:Terminal,monospace;font-size:22px;color:#b8ffd0;text-shadow:0 0 8px #2f8;padding:14px 18px}.gegner i{border-radius:0;background:#021a0c;border:1px solid var(--seite)}.gegner em{font-size:18px}.gegner:first-child{padding-right:44px}.gegner.treffer{animation:none}';
    document.head.append(b);
  }
  return {
    male, boden, wasser, tisch, lade, faerbe, eigene: n => Boolean(eigene[n]), gras, steine, grasStoff, steinStoff: () => std({ flatShading: true }), mauer: mauerStoff, licht, schleier, geist, schild, laut, wirkung, duellBoden, himmel,
    raster: COMIC ? [0x1a1030, .34] : [0x2fe878, .42], rauch: wolkenbild, blitz: blitzbild, betont: m => { m.defines = { VORN: 1 }; return m; },
    weg() { ziel?.dispose(); for (const z of neben) z.dispose(); kante.dispose(); weich?.dispose(); schirm?.dispose(); arten.dispose(); wolkenbild.dispose(); blitzbild.dispose(); for (const t of laute.values()) t.dispose(); quad.geometry.dispose(); },
  };
}
