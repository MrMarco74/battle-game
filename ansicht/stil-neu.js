// Vier weitere Probe-Grafikstile: ?stil=pixel, ?stil=amiga, ?stil=indie, ?stil=bleistift. Ohne eine dieser Angaben greift hier nichts ein.
//
// Grundgerüst wie in stil.js: Die Szene entsteht in zwei Bildern zugleich, Farbe und „Kante“ (Normale, Kennzahl, Sperre), danach
// macht ein Bildfilter (stil-filter.js) den Look. pixel und amiga zeichnen dafür in ein kleines Bild und vergrössern es hart.
// Schilder und Texte kommen erst nach dem Filter aufs Bild und bleiben so lesbar (Schriften in stil-schrift.js).
//   roughness .2 = Boden und Gras (keine Umrisse), metalness 1 = Einheit, color dann = Farbe der Seite.
import * as T from 'three';
import { lin, RAUSCH, QUER, bild, zufall } from './stil.js';
import { FILTER, TAFELN } from './stil-filter.js';
import { macheSchrift } from './stil-schrift.js';

const gefragt = new URLSearchParams(globalThis.location?.search ?? '').get('stil');
export const NEU = ['pixel', 'amiga', 'indie', 'bleistift'].includes(gefragt) ? gefragt : null;
const PX = NEU === 'pixel', AM = NEU === 'amiga', IN = NEU === 'indie', BL = NEU === 'bleistift', GROB = PX || AM, HP = Math.PI / 2, ARTEN = 'EWGSV~HRPT';

if (NEU) {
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
  K.fog_fragment = '';
  K.map_fragment = K.map_fragment.replace('vec4 sampledDiffuseColor = texture2D( map, vMapUv );', `#ifdef STANDARD\nvec4 sampledDiffuseColor = texture2D( map, vMapUv, ${IN ? '4.' : BL ? '1.6' : '.3'} );\n#else\nvec4 sampledDiffuseColor = texture2D( map, vMapUv );\n#endif`);
  K.lights_physical_pars_fragment = K.lights_physical_pars_fragment.replace(/#define RE_Direct\s+RE_Direct_Physical/, `
void RE_Direct_Stufen( const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r ) {
  gLicht += saturate( dot( n, l.direction ) ) * ( l.color.g / max( .001, directionalLights[ 0 ].color.g ) );
}
#define RE_Direct RE_Direct_Stufen`);
  // hell = Farbe im Licht, dunkel = Farbe im Schatten, oben = wie sehr die Fläche nach oben zeigt, h = Helligkeit im Modellbild
  const LACK = {
    pixel: `if(figur){ float v=h*1.05+(gLicht>.3?.2:-.04)+(oben>.6?.16:oben<-.1?-.2:0.);v=floor(clamp(v,0.,.99)*5.);
        a=v<1.?vec3(.012,.01,.022)+diffuse*.08:v<2.?diffuse*.3:v<3.?diffuse*.85:v<4.?mix(diffuse,vec3(1.),.2):mix(diffuse,vec3(1.),.62);a=mix(a,satt,bunt);licht=mix(vec3(1.),hell,.25); }
      else { if(bild)a=pow(a,vec3(.6))*1.15;licht=gLicht>.62&&!boden?hell*1.12:gLicht>.22?hell:gLicht>.1&&!boden?mix(dunkel,hell,.4):dunkel; vec3 c=a*licht;float g=max(c.r,c.g);a.b*=min(1.,g*max(1.25,a.b/max(.01,max(a.r,a.g)))/max(.001,c.b)); }`,
    amiga: `licht=mix(dunkel,hell,smoothstep(0.,.8,gLicht))*(.86+.24*oben);
      if(figur){ a=mix(mix(diffuse*.2,diffuse*1.7+.02,smoothstep(.1,.5,h)),vec3(.8),smoothstep(.62,.95,h)*.7);a=mix(a,satt*.8,bunt);a+=vec3(.3)*pow(max(0.,dot(normal,normalize(vec3(-.35,.75,.55)))),14.);licht=mix(licht,vec3(1.),.25); }
      else if(bild)a=pow(a,vec3(.75))*2.1;`,
    indie: `licht=mix(dunkel,hell,smoothstep(0.,.75,gLicht))*(.93+.1*oben);
      if(figur){ a=mix(diffuse*.5,mix(diffuse,vec3(1.),.36),smoothstep(.16,.7,h));licht=mix(licht,vec3(1.),.2)*1.06; }
      else if(!boden&&!bild)a=mix(vec3(dot(a,vec3(.3,.6,.1))),a,.72)*1.06+.03;else if(bild){ float g=dot(pow(a,vec3(.5)),vec3(.34));a=mix(vec3(.62,.5,.47),vec3(.95,.87,.8),smoothstep(.15,.7,g)); }`,
    bleistift: `float l=smoothstep(.12,.5,gLicht),ton=mix(.6,.985,l);
      if(figur){ float s=h<.24?.25:.86;a=mix(vec3(1.),diffuse/max(diffuse.r,max(diffuse.g,diffuse.b)),s)*mix(.4,1.,smoothstep(.12,.4,h));ton=mix(.72,1.,l); }
      else if(bild)a=vec3(mix(.55,1.,smoothstep(.12,.5,pow(dot(a,vec3(.33)),.45))));else a=vec3(boden?a.g:mix(.9,1.,smoothstep(.1,.5,a.g)));
      licht=vec3(ton);`,
  }[NEU];
  K.opaque_fragment = `
#ifdef STANDARD
  { bool figur = metalness > .5, boden = roughness < .3, bild = false; vec3 a = diffuseColor.rgb, licht = vec3(1.), satt = vec3(0.); float h = .5, bunt = 0.;
    #ifdef USE_MAP
    { bild = true; vec3 t = sampledDiffuseColor.rgb; float mx = max(t.r, max(t.g, t.b)), mn = min(t.r, min(t.g, t.b)); bunt = smoothstep(.55, .75, (mx - mn) / max(mx, .02)) * smoothstep(.06, .12, mx) * .85; h = pow(dot(t, vec3(.3, .55, .15)), .45); satt = pow(t / max(mx, .02), vec3(1.4)) * min(1., .35 + mx * 3.); }
    #endif
    vec3 hell = directionalLights[0].color, dunkel = hemisphereLights[0].skyColor; float oben = inverseTransformDirection(normal, viewMatrix).y;
    ${LACK}
    outgoingLight = (gDirekt > .5 ? a : a * licht) + totalEmissiveRadiance;
    gKante = vec4(normal.xy * .5 + .5, boden ? 0. : figur ? vKid * .38 + .6 : vKid * .42 + .06, gDirekt); }
#else
  #if defined( USE_MAP ) || defined( VORN )
    gKante = vec4(0., 0., 0., diffuseColor.a);
  #else
    gKante = vec4(0., 0., 0., ${BL ? 'diffuseColor.a' : '0.'});
  #endif
#endif
` + K.opaque_fragment;
}

/** Punktmuster als Zahl für den Shader, oberste Zeile zuerst, 8 x 4 */
const muster = L => '0x' + L.reduceRight((s, z, i) => { [...z].forEach((c, k) => { if (c === '#') s |= 1n << BigInt((3 - i) * 8 + k); }); return s; }, 0n).toString(16) + 'u';
const M = { gras: muster(['........', '.#...#..', '..#.#.#.', '..###...']), halm: muster(['........', '...#....', '.#.#.#..', '..###...']), blume: muster(['...#....', '..#.#...', '...#....', '........']), welle: muster(['........', '..###...', '.#...##.', '........']), stein: muster(['........', '..##....', '.####...', '........']), punkt: muster(['........', '........', '..##....', '........']), glanz: muster(['........', '.####...', '...####.', '........']) };
const STEMPEL = `uniform mat4 pv;uniform vec2 aufl;uniform float pkt;
bool stempel(vec2 p,float y,float s,uint m,float dichte,float saat){vec2 z=floor(p/s);if(hs(z+saat)>dichte)return false;vec2 c=(z+.32+.36*vec2(hs(z+saat+7.),hs(z+saat+11.)))*s;vec4 q=pv*vec4(c.x,y,c.y,1.);
  ivec2 d=ivec2(floor(gl_FragCoord.xy))-ivec2(floor((q.xy/q.w*.5+.5)*aufl))+ivec2(4,2);return d.x>=0&&d.x<8&&d.y>=0&&d.y<4&&((m>>uint(d.y*8+d.x))&1u)==1u;}
float schach(){return mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.);}
/** Dreiecksgitter: Kennzahl des Dreiecks, in dem p liegt */
float dreieck(vec2 p){vec2 q=vec2(p.x-p.y*.577,p.y*1.1547),i=floor(q),f=fract(q);return hs(i*2.+(f.x+f.y>1.?13.:5.));}
`;

/** Einfache eigene Formen für Bewuchs, Mass wie die Modelle */
function formen(leicht) {
  const sammel = () => {
    const P = [], N = [], C = [], c = new T.Color();
    const dazu = (g, farbe, m = new T.Matrix4(), glatt = false) => {
      g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); g.computeVertexNormals(); c.set(farbe); const p = g.attributes.position, n = g.attributes.normal, mitte = new T.Vector3().setFromMatrixPosition(m), v = new T.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); P.push(v.x, v.y, v.z); if (glatt) v.sub(mitte).normalize(); else v.fromBufferAttribute(n, i); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); }
    };
    return { dazu, fertig: () => { const g = new T.BufferGeometry(); for (const [k, L] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new T.Float32BufferAttribute(L, 3)); return g; } };
  };
  const O = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  const F = PX ? { laub: '#2f8a45', laub2: '#38963f', licht: '#a2dd4b', nadel: '#1f5c46', nadel2: '#2f8a45', busch: '#2f8a45', duerr: '#d99a4e', fels: '#8d93a8', holz: '#6e3f36', tot: '#a8643c', hut: '#b060d8', stiel: '#fff0b0' }
    : IN ? { laub: '#8fcf8a', laub2: '#b7dc84', licht: '#cfe89a', nadel: '#6fbfa0', nadel2: '#86cba4', busch: '#a5d68c', duerr: '#f0c98a', fels: '#cfc6d6', holz: '#b98a72', tot: '#c4a596', hut: '#d79ae0', stiel: '#fff2e2' }
      : { laub: '#f4f4f4', laub2: '#ffffff', licht: '#ffffff', nadel: '#dcdcdc', nadel2: '#e8e8e8', busch: '#ffffff', duerr: '#e0e0e0', fels: '#f4f4f4', holz: '#c4c4c4', tot: '#cfcfcf', hut: '#d2d2d2', stiel: '#ffffff' };
  const n = BL ? 8 : 6, glatt = !IN, kugel = () => new T.IcosahedronGeometry(1, IN ? 1 : leicht ? 1 : 2), rohr = (a, b, h) => new T.CylinderGeometry(a, b, h, n, 1).translate(0, h / 2, 0), kegel = (r, h) => new T.ConeGeometry(r, h, IN ? 6 : 8).translate(0, h / 2, 0);
  const krone = (L, f, stamm) => () => { const s = sammel(); if (stamm) s.dazu(rohr(.17, .3, stamm), F.holz); for (const [x, y, z, r, q = .92, g = f] of L) s.dazu(kugel(), g, O(x, y, z, r, r * q, r, 0, x * 2 + y), glatt); return s.fertig(); };
  const nadel = (L, f) => () => { const s = sammel(); s.dazu(rohr(.15, .24, 1.3), F.holz); for (const [y, r, h] of L) s.dazu(kegel(r, h), f, O(0, y, 0, 1, 1, 1, .03, y, .02)); return s.fertig(); };
  const brocken = L => () => { const s = sammel(), rn = zufall(L.length * 31 + 7); for (const [x, y, z, a, b, c] of L) { const g = new T.IcosahedronGeometry(1, PX ? 1 : 0), p = g.attributes.position, merk = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!merk.has(k)) merk.set(k, .78 + rn() * .36); p.setXYZ(i, p.getX(i) * merk.get(k), p.getY(i) * merk.get(k), p.getZ(i) * merk.get(k)); } s.dazu(g, F.fels, O(x, y, z, a, b, c, 0, x * 3, .1)); } return s.fertig(); };
  const ast = (s, x, y, z, h, rx, rz, d = .1) => s.dazu(rohr(d * .4, d, h), F.tot, O(x, y, z, 1, 1, 1, rx, 0, rz));
  return {
    laubbaum: krone(IN ? [[0, 3, 0, 1.75, 1], [1.05, 2.3, .5, .95, 1, F.licht]] : [[0, 3, 0, 1.55], [1.2, 2.5, .35, 1.05], [-1.2, 2.55, .3, 1.1], [.15, 2.35, 1.05, 1.05], ...(PX ? [[-.45, 3.75, .25, .85, .9, F.licht]] : [[.2, 3.9, -.2, 1]])], F.laub, 1.9),
    laubbaum2: krone(IN ? [[0, 3.5, 0, 1.25, 1.6]] : [[0, 4, 0, 1.15, 1.2], [.6, 3, .3, 1.05], [-.65, 2.9, .2, 1.05], ...(PX ? [[-.3, 4.5, .3, .65, .9, F.licht]] : [[0, 2.6, .7, .9]])], F.laub2, 2.2),
    kiefer: nadel([[.9, 1.45, 2.1], [2.1, 1.15, 1.9], [3.3, .8, 1.9]], F.nadel), kiefer2: nadel([[.8, 1.3, 2.3], [2.2, .95, 2.2]], F.nadel2),
    busch: krone(IN ? [[0, .5, 0, .95]] : [[0, .5, 0, .85], [.8, .4, .2, .6], [-.75, .42, .15, .65]], F.busch), trockenbusch: () => { const s = sammel(); for (let i = 0; i < 7; i++) s.dazu(new T.ConeGeometry(.2, 1.5, 4).translate(0, .75, 0), F.duerr, O(0, 0, 0, 1, .8 + (i % 3) * .25, 1, Math.sin(i * 2.4) * .8 * (i ? 1 : 0), 0, Math.cos(i * 2.4) * .8 * (i ? 1 : 0))); return s.fertig(); },
    fels: brocken([[0, .5, 0, 1.6, 1.4, 1.5], [1.3, .1, .8, .7, .6, .7]]), felsnadel: brocken([[0, 1.1, 0, 1, 2.6, 1], [1, .5, .5, .7, 1.4, .7], [-.8, .3, .6, .7, .9, .7]]), felsplatte: brocken([[0, .1, 0, 1.9, .5, 1.6], [.2, .5, -.1, 1.3, .4, 1.1]]),
    stamm: () => { const s = sammel(); s.dazu(new T.CylinderGeometry(.42, .5, 4.4, n), F.holz, O(0, .45, 0, 1, 1, 1, 0, 0, HP)); for (const x of [-2.21, 2.21]) s.dazu(new T.CylinderGeometry(.38, .38, .03, n), F.stiel, O(x, .45, 0, 1, 1, 1, 0, 0, HP)); return s.fertig(); },
    totbaum: () => { const s = sammel(); s.dazu(rohr(.1, .3, 3.6), F.tot); ast(s, 0, 1.7, 0, 1.7, 0, -.9, .14); ast(s, 0, 2.2, 0, 1.4, .3, .9, .13); ast(s, 0, 2.7, 0, 1.2, -.8, .2); return s.fertig(); },
    pilze: () => { const s = sammel(); for (const [x, z, h, r] of [[0, 0, 1.4, .85], [.9, .4, .8, .55], [-.75, .5, 1, .6]]) { s.dazu(rohr(.14, .2, h), F.stiel, O(x, 0, z)); s.dazu(new T.SphereGeometry(1, IN ? 7 : 10, IN ? 3 : 5, 0, 6.3, 0, 1.6), F.hut, O(x, h - .05, z, r, r * .75, r)); if (!IN) for (const [a, b] of [[0, .55], [2.1, .6], [4.2, .55]]) s.dazu(new T.SphereGeometry(.2, 6, 4), F.stiel, O(x + Math.cos(a) * r * b, h + r * .56, z + Math.sin(a) * r * b, r, r * .6, r)); } return s.fertig(); },
  };
}

/** Wie macheStil in stil.js, für die vier weiteren Stile. Liefert null, wenn keiner davon gewählt ist. */
export function macheStilNeu({ R, W, H, S3, zelle, gruen, leicht }) {
  if (!NEU) return null;
  R.toneMapping = T.NoToneMapping; if (IN) R.shadowMap.type = T.PCFShadowMap; if (GROB) R.domElement.style.imageRendering = 'pixelated';
  const zeit = { value: 0 }, wert = { value: 0 }, pv = { value: new T.Matrix4() }, aufl = { value: new T.Vector2() }, pkt = { value: .02 }, blende = { value: 0 }, alleU = { zeit, wert, pv, aufl, pkt };
  const SEITE = { pixel: { '#5aa0f2': '#2b6fe0', '#f0553c': '#dc2f3c', '#5fd0a8': '#3fd0a0' }, amiga: { '#5aa0f2': '#3366aa', '#f0553c': '#bb4433', '#5fd0a8': '#22aa77' }, indie: { '#5aa0f2': '#4a8fd8', '#f0553c': '#e2604f', '#5fd0a8': '#2fa57c' }, bleistift: { '#5aa0f2': '#2a62c8', '#f0553c': '#d23a2c', '#5fd0a8': '#2f9a50' } }[NEU];
  const schrift = macheSchrift(NEU, SEITE, zufall);

  // ---- Zeichnen ----
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null), vorn = new T.Scene(), kam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; vorn.add(quad);
  const V2 = () => ({ value: new T.Vector2() }), V = v => ({ value: v }), tafeln = TAFELN[NEU];
  const U = { tF: V(null), tK: V(null), tD: V(null), nah: V(1), fern: V(2), gr: V(1), seite: V(0), wert, zeit, ist: V(0), duell: V(0), blitz: blende, px: V2(), aufl: V2(), ecke: V2(), versatz: V2(), schnitt: V(new T.Vector4()), farben: V(tafeln?.[0]), faktor: V(1), ganz: V2(), ganzPx: V2() }, U2 = { ...U, tF: V(null) };
  const filter = (f, u) => f && new T.ShaderMaterial({ vertexShader: QUER, fragmentShader: f.replace(/\/\/.*$/gm, '').replace(/\/\*[^]*?\*\//g, ''), uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }), erst = filter(FILTER[NEU].erst, U), dann = filter(FILTER[NEU].dann, erst ? U2 : U);
  let ziel = null, neben = null;
  const flaechen = (b, h) => {
    if (ziel?.width === b && ziel.height === h) return; ziel?.dispose(); neben?.dispose();
    ziel = new T.WebGLRenderTarget(b, h, { count: 2, type: T.HalfFloatType, samples: GROB ? 0 : 4, depthTexture: new T.DepthTexture(b, h, T.UnsignedIntType) }); ziel.textures[1].type = T.UnsignedByteType; ziel.textures[1].minFilter = ziel.textures[1].magFilter = T.NearestFilter;
    neben = erst && new T.WebGLRenderTarget(b, h, { type: GROB ? T.UnsignedByteType : T.HalfFloatType, depthBuffer: false, ...(GROB ? { minFilter: T.NearestFilter, magFilter: T.NearestFilter } : {}) });
  };
  const A = new T.Vector3(), B = new T.Vector3(), C4 = new T.Vector4(), canvas = R.domElement;
  const faktor = () => (GROB ? Math.max(1, Math.round(Math.sqrt(canvas.width * canvas.height) / (PX ? 400 : 300))) : 1);
  /** Schilder in eigener Auflösung: ganze Bildpunkte je Rasterpunkt, linke untere Ecke auf dem Raster */
  function schilder(sc, cam, pb, ph, f) {
    let da = false; const D = cam.projectionMatrix.elements[5] * ph / 2, mitte = Math.max(1, (cam.position.y - .4) / .7956) / D;
    sc.traverseVisible(s => {
      if (s.isLight) s.layers.enable(1); if (!s.isSprite || s.renderOrder < 9) return; s.layers.set(1); da = true; const map = s.material.map, k = map?.image?.px; if (!k) return;
      if (!map.userData.px) { map.userData.px = true; map.minFilter = map.magFilter = T.NearestFilter; map.generateMipmaps = false; map.colorSpace = T.SRGBColorSpace; map.needsUpdate = true; }
      s.userData.gr ??= s.renderOrder === 20 ? s.scale.y / .64 : 1; const { width: w, height: h } = map.image; A.setFromMatrixPosition(s.matrixWorld); const tief = -B.copy(A).applyMatrix4(cam.matrixWorldInverse).z, wpp = tief / D; if (tief < .1) return;
      let q = Math.max(1, Math.round(k.k * f * s.userData.gr)); if (s.renderOrder < 20) while (q > 1 && w * q > 1.25 * S3 / mitte) q--;
      A.project(cam); const X = (A.x + 1) / 2 * pb, Y = (A.y + 1) / 2 * ph, r = v => Math.round(v / f) * f; s.scale.set(w * q * wpp, h * q * wpp, 1); s.center.set((X - r(X - k.mx * q)) / (w * q), (Y - r(Y - h * q / 2)) / (h * q));
    });
    return da;
  }
  /** Wie R.render, x bis h in Bildpunkten der Seite. teil: { x, y, dx, dy, seite } für die schräge Trennung im Zweikampf */
  function male(sc, cam, x, y, b, h, teil = null) {
    const p = R.getPixelRatio(), f = faktor(), pb = Math.max(4, Math.round(b * p)), ph = Math.max(4, Math.round(h * p)), zb = Math.ceil(pb / f), zh = Math.ceil(ph / f); flaechen(zb, zh); zeit.value = performance.now() / 1000;
    const E = cam.projectionMatrix.elements[5]; cam.updateMatrixWorld();
    if (!teil) { // Karte: Kamera auf das Punktraster rücken, sonst flimmern Pixelkanten beim Verschieben
      pkt.value = Math.max(1, (cam.position.y - .4) / .7956) / (E * zh / 2);
      if (GROB) { const e = cam.matrixWorld.elements; for (const i of [0, 4]) { A.set(e[i], e[i + 1], e[i + 2]); const a = cam.position.dot(A); cam.position.addScaledVector(A, Math.round(a / pkt.value) * pkt.value - a); } cam.updateMatrixWorld(); }
    }
    pv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); aufl.value.set(zb, zh); const mitSchild = !teil && schilder(sc, cam, pb, ph, f);
    const schere = R.getScissorTest(); R.setScissorTest(false); R.setRenderTarget(ziel); R.render(sc, cam);
    [U.tF.value, U.tK.value] = ziel.textures; U.tD.value = ziel.depthTexture; U.nah.value = cam.near; U.fern.value = cam.far; U.gr.value = Math.max(p, .75) * Math.max(.6, Math.min(1.5, Math.min(canvas.clientWidth, canvas.clientHeight) / 800)); U.px.value.set(1 / zb, 1 / zh); U.aufl.value.set(zb, zh); U.ecke.value.set(x * p, y * p); U.faktor.value = f; U.ganz.value.set(canvas.width, canvas.height); U.ganzPx.value.copy(U.ganz.value);
    U.ist.value = U.duell.value = teil ? 1 : 0; U.seite.value = teil?.seite ?? 0; if (teil) U.schnitt.value.set(teil.x * p, teil.y * p, teil.dx, teil.dy); if (tafeln) U.farben.value = tafeln[wert.value > .5 ? 1 : 0];
    if (teil) U.versatz.value.set(0, 0); else { C4.set(0, .2, 0, 1).applyMatrix4(pv.value); U.versatz.value.set((C4.x / C4.w + 1) / 2 * pb, (C4.y / C4.w + 1) / 2 * ph); }
    if (erst) { quad.material = erst; R.setRenderTarget(neben); R.render(vorn, kam); U2.tF.value = neben.texture; }
    R.setRenderTarget(null); R.setViewport(x, y, b, h); R.setScissor(x, y, b, h); R.setScissorTest(schere || Boolean(teil)); const auto = R.autoClear; R.autoClear = false; quad.material = dann; R.render(vorn, kam);
    if (mitSchild) { const hg = sc.background, sa = R.shadowMap.autoUpdate; sc.background = null; R.shadowMap.autoUpdate = false; cam.layers.set(1); R.render(sc, cam); cam.layers.set(0); sc.background = hg; R.shadowMap.autoUpdate = sa; } // eine Hintergrundfarbe würde das Bild löschen
    R.autoClear = auto; R.setScissorTest(schere);
  }

  // ---- Stoffe ----
  const std = (o = {}) => new T.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: IN, ...o });
  const eigen = (o, schluessel, fragment, { vertex = '', uniforms = {}, kopf = '', stelle = '#include <map_fragment>' } = {}) => {
    const m = std(o); m.customProgramCacheKey = () => NEU + schluessel;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms, alleU); s.vertexShader = `varying vec3 vP;${kopf}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;' + vertex); s.fragmentShader = `uniform float zeit,wert;varying vec3 vP;${kopf}\n` + RAUSCH + STEMPEL.replace(/\/\*\*.*\n/, '') + s.fragmentShader.replace(stelle, fragment); };
    return m;
  };
  const arten = new T.DataTexture(new Uint8Array(W * H).map((_, i) => ARTEN.indexOf(zelle(i % W, i / W | 0)) * 25), W, H, T.RedFormat); arten.needsUpdate = true;
  const wahl = L => L.slice(0, -1).reduceRight((a, f, i) => `t1==${i}?${lin(f)}:${a}`, lin(L.at(-1)));
  const MX = ((W - .5) / 2).toFixed(3), MZ = ((H - 1) / 2).toFixed(2), art = '(int(texture2D(arten,(vec2(clamp(c,0.,' + (W - 1) + '.),clamp(r,0.,' + (H - 1) + `.))+.5)/vec2(${W}.,${H}.)).r*10.2+.5))`, runde = i => `for(float r=r0-1.;r<=r0+1.;r++){float o=mod(r,2.)*.5,c0=floor(w.x/${S3}+${MX}-o+.5);for(float c=c0-1.;c<=c0+1.;c++){vec2 m=vec2((c+o-${MX})*${S3},(r-${MZ})*1.5);int t=${art};${i}}}`;
  // Feld unter dem Punkt (t1, m1), Abstand zur nächsten anderen Geländeart (grenze, t2) und zum Feldrand (gitter)
  const HEX = wackel => `vec2 p=vP.xz,w=p+(vec2(ns(p*1.6),ns(p*1.6+40.))-.5)*${wackel};float r0=floor(w.y/1.5+${MZ}+.5),b1=99.,grenze=9.,gitter=9.;int t1=0;vec2 m1=vec2(0.);
  ${runde('float d=distance(m,w);if(d<b1){b1=d;t1=t;m1=m;}')} int t2=t1;${runde('float l=distance(m,m1);if(l>.1){float d=dot((m+m1)*.5-w,(m-m1)/l);if(t!=t1&&d<grenze){grenze=d;t2=t;}vec2 e=(m+m1)*.5-p;d=dot(e,(m-m1)/l);gitter=min(gitter,abs(d));}')}
  float aus=max(abs(p.x)-${(W * S3 / 2 + .5).toFixed(2)},abs(p.y)-${(H * .75 + .3).toFixed(2)});vec3 nf=normalize(cross(dFdx(vP),dFdy(vP)));float steil=1.-abs(nf.y);`;
  // Reihenfolge wie ARTEN: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer
  const BODEN = {
    pixel: () => { const a = gruen ? ['#5dbb3f', '#2f8a45', '#8d93a8', '#f5cf72', '#7038a8', '#f5cf72', '#d99a4e', '#8d93a8', '#5c6079', '#a8643c'] : ['#f5cf72', '#5dbb3f', '#8d93a8', '#fff0b0', '#7038a8', '#fff0b0', '#d99a4e', '#8d93a8', '#5c6079', '#a8643c'], b = gruen ? ['#a2dd4b', '#5dbb3f', '#c2c8d2', '#fff0b0', '#b060d8', '#fff0b0', '#f5cf72', '#c2c8d2', '#5c6079', '#d99a4e'] : ['#fff0b0', '#a2dd4b', '#c2c8d2', '#ffffff', '#b060d8', '#ffffff', '#f5cf72', '#c2c8d2', '#5c6079', '#d99a4e'];
      return HEX('.4') + `float s=exp2(ceil(log2(13.*pkt))),y=vP.y;vec3 e=${wahl(a)},e2=${wahl(b)};float fl=ns(p*.8+20.)+.05*schach();e=mix(e,e2,step(t1==2||t1==7?.6:.68,fl));
  if(t1==2){e=mix(${lin('#c2c8d2')},${lin('#8d93a8')},step(.2,steil));e=mix(e,${lin('#5c6079')},step(.42,steil+.05*schach()));}
  if(t1==0||t1==1){if(stempel(p,y,s,${M.gras},.6,3.))e=${gruen ? lin('#2f8a45') : lin('#a8643c')};if(stempel(p,y,s,${M.halm},.35,29.))e=${gruen ? lin('#dcf27a') : lin('#a2dd4b')};if(t1==0&&stempel(p,y,s,${M.blume},.09,51.))e=hs(floor(p/s))>.5?${lin('#ffffff')}:${lin('#ee9cec')};}
  if(t1==3&&stempel(p,y,s,${M.welle},.45,5.))e=${lin('#d99a4e')};if(t1==4){if(stempel(p,y,s,${M.stein},.45,5.))e=${lin('#3c2068')};if(stempel(p,y,s,${M.blume},.3,35.))e=${lin('#ee9cec')};}
  if(t1==7||t1==9||t1==6){if(stempel(p,y,s,${M.stein},.4,5.))e=${lin('#6e3f36')};if(stempel(p,y,s,${M.punkt},.4,15.))e=${lin('#c2c8d2')};}
  if(t1==8){vec2 f=fract(p*2.3);if(f.x<pkt*2.6||f.y<pkt*2.9)e=${lin('#33324a')};if(abs(p.y-m1.y)<pkt*1.2&&abs(abs(p.x-m1.x)-.43)<.2)e=${lin('#f5cf72')};}
  if(vP.y<.3&&(t1==5||t2==5))e=vP.y<.19?${lin('#ffffff')}:${lin('#fff0b0')};else if(t1!=t2&&grenze<pkt*1.1)e*=.42;
  if(aus>0.&&schach()>.5)e*=.5;if(gitter<pkt*.62&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y*1.),4.)<2.)e*=.55;diffuseColor.rgb=e;`; },
    amiga: () => HEX('.5') + `vec3 e=${wahl(gruen ? ['#5a8040', '#3a5a34', '#8a8680', '#b09868', '#6a4478', '#a09070', '#8c6c48', '#86827c', '#5c5c60', '#7c6650'] : ['#a08452', '#66703c', '#8a8680', '#c0a878', '#6a4478', '#a09070', '#8c6c48', '#86827c', '#5c5c60', '#7c6650'])};
  float k=ns(p*7.)*.5+ns(p*19.)*.5,g=ns(p*.7+9.);e*=(.66+.62*k)*(.78+.5*g);e*=mix(vec3(1.),vec3(1.15,.95,.75),smoothstep(.5,.8,ns(p*1.3+60.))*(t1<2?1.:0.));if(t1==2)e*=.75+.6*ns(vec2(p.x*3.,vP.y*8.));
  if(t1==8){vec2 f=fract(p*1.7);if(f.x<pkt*1.4||f.y<pkt*1.4)e*=.5;if(abs(p.y-m1.y)<pkt*1.1&&abs(abs(p.x-m1.x)-.43)<.2)e=${lin('#c8b468')};}
  if(vP.y<.3&&(t1==5||t2==5))e=mix(${lin('#4a4436')},e,smoothstep(.15,.3,vP.y));if(t1!=t2&&t1!=5&&t2!=5)e*=mix(.6,1.,smoothstep(0.,.12,grenze));if(gitter<pkt*.6)e*=.5;if(aus>0.)e*=.5;diffuseColor.rgb=e;`,
    bleistift: () => HEX('.35') + `vec3 e=vec3(${['1.', '.93', '.95', '1.', '.8', '1.', '.95', '.96', '.86', '.93'].slice(0, -1).reduceRight((a, f, i) => `t1==${i}?${f}:${a}`, '.93')});
  vec2 z=p*3.1,zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.),st=0.;zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.4;
  if(t1==0||t1==1){float k=min(abs(zf.x+zf.y*.5),min(abs(zf.x-.03),abs(zf.x-zf.y*.6+.06)));st=step(abs(zf.y),.2)*step(k,.022)*step(t1==0?.72:.6,h);}
  if(t1==3)st=step(length(zf),.045+.03*h)*step(.35,h);if(t1==4)st=step(abs(length(zf)-.13-.1*h),.028)*step(.45,h);
  if(t1==7||t1==9)st=step(abs(max(abs(zf.x+zf.y*.4),abs(zf.y-zf.x*.3))-.12-.08*h),.022)*step(.6,h);if(t1==2)st=step(abs(fract(vP.y*3.4+ns(p*2.)*.9)-.5),.05)*step(.45,ns(p*2.6+4.));
  if(t1==8){vec2 f=abs(fract(p*1.15)-.5);st=max(step(.485,max(f.x,f.y))*step(.35,ns(p*3.)),step(abs(p.y-m1.y),.03)*step(abs(abs(p.x-m1.x)-.43),.2));}
  float rauh=ns(p*5.);st=max(st*.85,step(gitter,.014+.01*rauh)*.36*step(.22,ns(p*2.2+8.)));if(t1!=t2)st=max(st,step(grenze,.03+.02*rauh)*.55);
  if(vP.y<.34&&(t1==5||t2==5)){float u=abs(fract((vP.y-.14)*11.)-.5);st=max(st,step(.38,u)*.75);e=vec3(1.);}
  if(st>.05){gDirekt=1.;e=vec3(1.-st*.8);}diffuseColor.rgb=e;`,
  }[NEU];
  const boden = () => (IN ? std({ vertexColors: true, roughness: .2 }) : eigen({ roughness: .2 }, `boden${W},${H},${gruen}`, BODEN(), { uniforms: { arten: { value: arten } }, kopf: 'uniform sampler2D arten;' }));
  const wasser = () => eigen({ roughness: .2, flatShading: false }, 'wasser', `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + {
    pixel: `float s=exp2(ceil(log2(13.*pkt))),T=floor(zeit*2.);e=mix(${lin('#2b6fe0')},${lin('#1f3f9a')},step(.62,ns(p*.5)+.05*schach()));if(stempel(p,.13,s,${M.glanz},.3,3.+mod(T,4.)))e=${lin('#45aaf5')};if(stempel(p,.13,s,${M.welle},.14,40.+mod(floor(zeit*1.4),5.)))e=${lin('#dff8ff')};`,
    amiga: `float a=ns(p*vec2(1.2,3.4)+vec2(zeit*.3,0.)),b=ns(p*vec2(2.6,7.)-vec2(zeit*.4,zeit*.1));e=mix(${lin('#122a50')},${lin('#4a80a8')},smoothstep(.25,1.3,a+b*.6));e=mix(e,${lin('#c0dcdc')},step(.86,a*.5+b*.62));`,
    indie: `float h=dreieck(p*1.5);e=mix(${lin('#7fcbd6')},${lin('#a5dfe0')},.5+.5*sin(h*40.+zeit*(.5+h)));e=mix(e,${lin('#6fbccf')},.5*ns(p*.35));`,
    bleistift: `float l=abs(fract(p.y*2.2+sin(p.x*2.2+floor(p.y*2.2)*1.9+zeit*.25)*.1)-.5);e=vec3(.95);if(l<.045&&ns(p*vec2(1.1,2.2)+vec2(zeit*.06,3.))>.45){gDirekt=1.;e=vec3(.42);}`,
  }[NEU] + 'diffuseColor.rgb=e;');

  // ---- Grob gerasterter Boden für indie ----
  const feldArt = (x, z) => { let best = 'E', d = 1e9; const r0 = Math.round(z / 1.5 + (H - 1) / 2); for (let r = r0 - 1; r <= r0 + 1; r++) { const o = Math.abs(r) % 2 * .5, c0 = Math.round(x / S3 + (W - .5) / 2 - o); for (let c = c0 - 1; c <= c0 + 1; c++) { const e = (x - (c + o - (W - .5) / 2) * S3) ** 2 + (z - (r - (H - 1) / 2) * 1.5) ** 2; if (e < d) { d = e; best = zelle(c, r); } } } return best; };
  let netz = null;
  const grob = !IN ? {} : {
    dichte: 2.5,
    ruettle(G) { const p = G.attributes.position, nx = G.parameters.widthSegments + 1, nz = G.parameters.heightSegments + 1, rn = zufall(97), s = .3 / 2.5 * 2; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; p.setX(k, p.getX(k) + (rn() - .5) * s); p.setZ(k, p.getZ(k) + (rn() - .5) * s); } },
    merke(G) { const { width: b, height: h, widthSegments: n, heightSegments: m } = G.parameters; netz = { p: G.attributes.position, ix: G.index, n, m, b, h }; },
    hoehe(x, z) {
      if (!netz) return undefined; const { p, ix, n, m, b, h } = netz, I = Math.floor((x / b + .5) * n), J = Math.floor((z / h + .5) * m);
      for (const [a, c] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const i = I + a, j = J + c; if (i < 0 || j < 0 || i >= n || j >= m) continue; for (let d = 0; d < 2; d++) { const o = (j * n + i) * 6 + d * 3, [q, r, s] = [ix.getX(o), ix.getX(o + 1), ix.getX(o + 2)], x1 = p.getX(q), z1 = p.getZ(q), x2 = p.getX(r) - x1, z2 = p.getZ(r) - z1, x3 = p.getX(s) - x1, z3 = p.getZ(s) - z1, D = x2 * z3 - x3 * z2, u = ((x - x1) * z3 - x3 * (z - z1)) / D, v = (x2 * (z - z1) - (x - x1) * z2) / D; if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0002) return p.getY(q) * (1 - u - v) + p.getY(r) * u + p.getY(s) * v; } }
      return undefined;
    },
    facetten(G) {
      const g = new T.BufferGeometry(), q = G.toNonIndexed(), p = q.attributes.position, C = new Float32Array(p.count * 3), rn = zufall(31), c = new T.Color(), F = Object.fromEntries(Object.entries({ E: gruen ? '#bfdc8c' : '#f3d79c', W: gruen ? '#98c98a' : '#c9d08a', G: '#d3c8d0', S: '#fae6b8', V: '#c9a4dc', '~': '#f3e0b6', H: '#ecc19a', R: '#e6dbd2', P: '#b4b2c4', T: '#d9c3b0' }).map(([k, v]) => [k, new T.Color(v)])), fels = new T.Color('#bfb3c4');
      const a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
      for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2); const x = (a.x + b.x + d.x) / 3, y = (a.y + b.y + d.y) / 3, z = (a.z + b.z + d.z) / 3, n = b.sub(a).cross(d.sub(a)).normalize().y, t = feldArt(x, z); c.copy(y < .27 ? F['~'] : F[t] ?? F.E); if (t !== 'G' && n < .72) c.lerp(fels, .6); if (t === 'G' && y > 1.25) c.lerp(new T.Color('#fff6f0'), .75); c.multiplyScalar(.93 + rn() * .12); for (let k = 0; k < 3; k++) c.toArray(C, (i + k) * 3); }
      g.setAttribute('position', p); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
    },
  };

  /** Ersatz für die Stoffe von Schnittkante, Rahmen, Beschriftung und Tisch, in der Reihenfolge von lagetisch() */
  function tisch([schnitt, rahmen, marken, platte]) {
    const setze = (m, s) => { if (m) m.material = s; }, f = { pixel: ['#5dbb3f', '#a8643c', '#6e3f36', '#fff0b0'], amiga: ['#4a4034', '#7a5a40', '#3c3432', '#ddcc99'], indie: ['#b9a48e', '#e6b796', '#c99a94', '#a58f9c'], bleistift: ['#9a9a9a', '#e8e8e8', '#c4c4c4', '#4a4a50'] }[NEU];
    setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2, flatShading: false }, 'schnitt', `float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x,t=-vP.y+(ns(vP.xz*1.3)-.5)*.25;diffuseColor.rgb=t<.1?${lin(f[0])}:t<.5?${lin(f[1])}:${lin(f[2])};` + (PX ? 'if(hs(floor(vec2(u,vP.y)*7.))>.86)diffuseColor.rgb*=.55;' : AM ? 'diffuseColor.rgb*=.6+.7*ns(vec2(u,vP.y)*9.);' : '')));
    setze(rahmen, PX ? eigen({ roughness: 1 }, 'rahmen', `diffuseColor.rgb=mix(${lin('#a8643c')},${lin('#5c6079')},wert);`) : std({ color: { amiga: '#8a8a8e', indie: '#fff4e6', bleistift: '#fbfbfb' }[NEU], flatShading: false }));
    setze(marken, new T.MeshBasicMaterial({ map: marken.material.map, color: f[3], transparent: true, opacity: .95, depthWrite: false }));
    setze(platte, eigen({ roughness: .2, flatShading: false }, 'tisch', {
      pixel: `vec2 q=mat2(.7071,.7071,-.7071,.7071)*vP.xz*.55,g=mod(floor(q),2.);diffuseColor.rgb=mix(${lin('#33324a')},${lin('#14121f')},abs(g.x-g.y));`,
      amiga: 'diffuseColor.rgb=vec3(0.);',
      indie: `vec2 u=gl_FragCoord.xy/aufl;diffuseColor.rgb=mix(mix(${lin('#f7cdb4')},${lin('#c9b8e4')},smoothstep(0.,1.,u.y*.8+u.x*.25)),mix(${lin('#7c749c')},${lin('#565078')},u.y),wert);`,
      bleistift: 'diffuseColor.rgb=vec3(1.);',
    }[NEU])); if (AM && platte) { const m = platte.material, alt = m.onBeforeCompile; m.onBeforeCompile = s => { alt(s); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', 'gKante=vec4(1.,1.,0.,0.);'); }; }
  }

  // ---- Modelle ----
  const eigene = AM ? {} : formen(leicht), fertig = new Map(), einfarbig = std({ vertexColors: true }), HAUS = /^(bunker|fabrik|mine|ruine|stellung|zentrum)$/, WUCHS = /baum|kiefer|busch|fels|stamm|pilze/;
  async function lade(n, laden, stufe) {
    if (eigene[n]) { if (!fertig.has(n)) fertig.set(n, eigene[n]()); const s = new T.Group(), m = new T.Mesh(fertig.get(n), einfarbig); m.name = n; s.add(m); return { scene: s }; }
    const q = await (IN || (AM && WUCHS.test(n)) ? stufe('_leicht').catch(laden) : laden()); // die mittlere Stufe zeigt gröbere Flächen, hält aber auch im Zweikampf
    q.scene.traverse(m => { if (!m.isMesh) return; const a = m.material; m.material = m.name === 'glut' ? std({ color: 0x000000, emissive: a.emissive, emissiveIntensity: 1 }) : std({ map: a.map, metalness: HAUS.test(n) || WUCHS.test(n) ? 0 : 1 }); }); return q;
  }
  const faerbe = (m, farbe) => { if (m.metalness > .5) m.color.set(SEITE[farbe] ?? farbe); };

  // ---- Bewuchs ausdünnen und umfärben ----
  const gras = L => (PX ? [] : L.filter((_, i) => i % { amiga: 5, indie: 90, bleistift: 26 }[NEU] === 0).map(q => { const a = { amiga: [1.6, 1.3], indie: [1.7, 1.2], bleistift: [1.5, 1.5] }[NEU]; q[4] *= a[0]; q[5] *= a[1]; if (AM) q[8].multiplyScalar(1.6); else q[8] = new T.Color(IN ? (gruen ? '#a4cf7a' : '#e6bf7c') : '#8a8a8a'); return q; }));
  const steine = L => L.filter((_, i) => i % 9 === 0).map(q => { q[4] *= 1.6; q[5] *= 1.4; q[8] = new T.Color({ pixel: '#b4aca4', amiga: '#77716a', indie: '#d9d0dc', bleistift: '#f0f0f0' }[NEU]); return q; });
  const mauer = () => eigen({ flatShading: false }, 'mauer', { // Rötliche Mauern sind Ziegel
    pixel: `{vec3 c=vColor.rgb;bool zi=c.r>c.g*1.58;c=zi?${lin('#a8643c')}:c.b>c.r?${lin('#8d93a8')}:${lin('#c2c8d2')};if(zi){vec2 z=vM/vec2(.2,.11);z.x+=.5*mod(floor(z.y),2.);if(fract(z.y)<.25||fract(z.x)<.14)c*=.5;}else if(ns(vM*8.+vP.xz)>.7)c*=.7;diffuseColor.rgb=c;}`,
    amiga: `{vec3 c=vColor.rgb*2.1;if(vColor.r>vColor.g*1.58){vec2 z=vM/vec2(.2,.11);z.x+=.5*mod(floor(z.y),2.);if(fract(z.y)<.3)c*=.55;}diffuseColor.rgb=c*(.6+.7*ns(vM*11.+vP.xz));}`,
    indie: `{vec3 c=vColor.rgb;c/=max(c.r,max(c.g,c.b));diffuseColor.rgb=pow(c,vec3(.55))*vec3(.9,.8,.76);}`,
    bleistift: `{float t=.98;if(vColor.r>vColor.g*1.58){vec2 z=vM/vec2(.17,.085);z.x+=.5*mod(floor(z.y),2.);vec2 f=abs(fract(z)-.5);if(max(step(.44,f.y),step(.46,f.x))*step(.5,ns(vM*7.))>.5)t=.6;else t=.9;}diffuseColor.rgb=vec3(t);}`,
  }[NEU], { vertex: 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', kopf: 'varying vec2 vM;', stelle: '#include <color_fragment>' });

  // ---- Licht: Farbe im Licht und Farbe im Schatten, je Tag und Nacht ----
  const LICHT = { pixel: ['#fffaf0', '#8088e8', '#7c8cd8', '#3c3c90', '#14121f'], amiga: ['#fff0d4', '#54546e', '#6c84bc', '#262c50', '#000000'], indie: ['#fff2e0', '#b4a2d4', '#98a2e0', '#6464a4', '#e8c4c4'], bleistift: ['#ffffff', '#999999', '#ffffff', '#999999', '#ffffff'] }[NEU].map(f => new T.Color(f));
  function licht(n, { sc, hemi, sun }) { wert.value = n; sc.environment = null; sun.intensity = hemi.intensity = 1; sun.color.copy(LICHT[0]).lerp(LICHT[2], n); hemi.color.copy(LICHT[1]).lerp(LICHT[3], n); hemi.groundColor.setRGB(0, 0, 0); sc.background.copy(LICHT[4]); if (IN) sun.shadow.radius = 3.2; }

  // ---- Nebel und letzte bekannte Orte ----
  const roh = (fragment, o = {}) => new T.ShaderMaterial({ uniforms: alleU, vertexShader: 'varying vec3 vO;void main(){vO=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `layout(location = 1) out highp vec4 gKante;uniform float zeit,wert;varying vec3 vO;${RAUSCH}${STEMPEL.replace(/\/\*\*.*\n/, '')}void main(){gKante=vec4(.5,.5,0.,0.);${fragment}}`, ...o });
  const schleier = () => roh({
    pixel: `if(schach()<.5)discard;gl_FragColor=vec4(${lin('#14121f')},1.);`, amiga: `gl_FragColor=vec4(${lin('#11152c')},.62);`,
    indie: `float n=ns(vO.xz*.9+zeit*.05);gl_FragColor=vec4(mix(${lin('#efe2f0')},${lin('#30305c')},wert)*(.93+.1*n),.66);`, bleistift: 'gl_FragColor=vec4(vec3(.3),.62);gKante=vec4(0.);',
  }[NEU], { transparent: true, depthWrite: false, side: T.DoubleSide });
  const geist = () => std({ color: { pixel: '#c2c8d2', amiga: '#999999', indie: '#f4ecf4', bleistift: '#ffffff' }[NEU], ...(BL ? {} : {}) });

  // ---- Wirkungen ----
  const kachelbild = (n, f) => { const t = bild(n, n, f); if (GROB) { t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; } return t; };
  /** Kreisscheiben im Punktraster, von aussen nach innen heller */
  const ball = (g, m, K, L) => L.forEach(([k, f], i) => { g.fillStyle = f; for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) if (K.some(([a, b, r]) => Math.hypot(x + .5 - a - i * -.6, y + .5 - b + i * .9) < r * k)) g.fillRect(x, y, 1, 1); });
  const HAUFEN = [[16, 11, 6.5], [10, 14.5, 5.5], [22, 14.5, 5.8], [12.5, 20.5, 5.8], [19.5, 20.5, 6], [16, 16.5, 7]];
  /** Vieleck mit Facetten, wie eine Kugel aus wenigen Flächen */
  const klumpen = (g, x, y, r, rn) => { const n = 7, w0 = rn() * 6, a = i => [x + Math.cos(w0 + i / n * 6.283) * r, y + Math.sin(w0 + i / n * 6.283) * r], b = i => [x + Math.cos(w0 + (i + .5) / n * 6.283) * r * .5 - r * .12, y + Math.sin(w0 + (i + .5) / n * 6.283) * r * .5 - r * .15], F = P => { const my = P.reduce((s, q) => s + q[1], 0) / 3 - y, mx = P.reduce((s, q) => s + q[0], 0) / 3 - x, l = 224 - (my * .75 + mx * .35) / r * 52 | 0; g.fillStyle = g.strokeStyle = `rgb(${l},${l - 2},${l + 4})`; g.lineWidth = 1; g.beginPath(); for (const q of P) g.lineTo(...q); g.closePath(); g.fill(); g.stroke(); }; for (let i = 0; i < n; i++) { F([a(i), a(i + 1), b(i)]); F([b(i), b(i + 1), a(i + 1)]); F([b(i), b(i + 1), [x - r * .12, y - r * .15]]); } };
  const kritzel = (g, rn, P, dick, mal = 2) => { g.lineWidth = dick; g.lineCap = g.lineJoin = 'round'; for (let k = 0; k < mal; k++) { g.beginPath(); for (const [x, y] of P) g.lineTo(x + (rn() - .5) * 7, y + (rn() - .5) * 7); g.stroke(); } };
  const kreis = (x, y, r, n = 18, zu = 1.1) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * 6.283 * zu) * r, y + Math.sin(i / n * 6.283 * zu) * r]), stern = (n, ra, rb, rn) => Array.from({ length: n * 2 + 1 }, (_, i) => { const w = i % (n * 2) / n * Math.PI, r = i % 2 ? rb : ra * (.75 + (Math.sin(i * 7.3) + 1) * .13); return [128 + Math.cos(w) * r, 128 + Math.sin(w) * r]; });
  const rauch = GROB ? kachelbild(32, g => ball(g, 32, HAUFEN, PX ? [[1.18, '#14121f'], [1, '#8d93a8'], [.72, '#c2c8d2'], [.4, '#ffffff']] : [[1, '#777777'], [.8, '#aaaaaa'], [.5, '#dddddd']]))
    : IN ? bild(256, 256, g => { const rn = zufall(12); for (const [x, y, r] of HAUFEN) klumpen(g, x * 8, y * 8, r * 8.4, rn); })
      : bild(256, 256, g => { const rn = zufall(12); g.fillStyle = '#f8f5ec'; for (const [x, y, r] of HAUFEN) { g.beginPath(); g.arc(x * 8, y * 8, r * 8, 0, 7); g.fill(); } g.strokeStyle = '#4a4a52'; for (const [x, y, r] of HAUFEN) kritzel(g, rn, kreis(x * 8, y * 8, r * 7.4, 16, .8 + rn() * .5), 2.6); for (let i = 0; i < 16; i++) kritzel(g, rn, [[96 + i * 6, 190 - (i % 3) * 5], [118 + i * 6, 150 + (i % 4) * 5]], 2.2, 1); });
  const blitz = GROB ? kachelbild(32, g => { const rn = zufall(41); for (const [k, f] of PX ? [[1.12, '#14121f'], [1, '#ffffff']] : [[1, '#ffffff']]) { g.fillStyle = f; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const a = x - 15.5, b = y - 15.5, w = Math.atan2(b, a), r = 9.5 + 5 * Math.cos(w * 8) + 1.4 * Math.sin(w * 3); if (Math.hypot(a, b) < r * k) g.fillRect(x, y, 1, 1); } } if (rn() > 2) g.fill(); })
    : IN ? bild(256, 256, g => klumpen(g, 128, 128, 112, zufall(5)))
      : bild(256, 256, g => { const rn = zufall(41), S = stern(11, 122, 60, rn); g.fillStyle = '#fbf8ef'; g.beginPath(); for (const q of S) g.lineTo(...q); g.fill(); g.strokeStyle = '#2a2a30'; kritzel(g, rn, S, 4, 3); });
  /** Explosionen und Rauch springen auf und schrumpfen weg, statt durchsichtig zu verblassen */
  function wirkung(o, t, gr, hell) {
    if (AM) { o.material.opacity = 1 - t * t; return; } const q = PX ? Math.floor(t * 6) / 6 : t;
    if (!o.userData.f) { o.userData.f = true; if (BL) o.material.color.lerp(new T.Color('#ffffff'), hell ? .8 : .97); else if (IN) o.material.color.lerp(new T.Color(hell ? '#ffd9a0' : '#fff2ee'), hell ? .35 : .82); else if (!hell) o.material.color.lerp(new T.Color('#ffffff'), .55); if (!PX) o.material.rotation = Math.random() * 6; }
    o.material.opacity = 1; o.scale.setScalar(gr * (hell ? .8 : 1) * (.45 + .6 * Math.sqrt(q)) * (q > .65 ? (1 - q) / .35 : 1) + .001);
  }
  /** Grosser Treffer: jeder Stil hat sein eigenes Zeichen, dazu bei amiga ein Aufblitzen der ganzen Farbtafel */
  const treffer = AM ? kachelbild(48, g => { for (const [r, f] of [[22, '#bb4433'], [18, '#ee7755'], [13, '#ffbb33'], [8, '#eeeedd']]) { g.fillStyle = f; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const a = x - 23.5, b = y - 23.5, w = Math.atan2(b, a); if (Math.hypot(a, b) < r * (.8 + .2 * Math.sin(w * 9 + r)) + ((x + y) & 1)) g.fillRect(x, y, 1, 1); } } })
    : PX ? kachelbild(48, g => { for (const [r, f] of [[1, '#14121f'], [.92, '#dc2f3c'], [.76, '#ff9a1f'], [.58, '#ffd52e'], [.36, '#ffffff']]) { g.fillStyle = f; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const a = x - 23.5, b = y - 23.5, w = Math.atan2(b, a); if (Math.hypot(a, b) < (17 + 6 * Math.cos(w * 10)) * r) g.fillRect(x, y, 1, 1); } } })
      : IN ? bild(256, 256, g => { const rn = zufall(77); for (let i = 0; i < 9; i++) { const w = i * .698, r = 62 + rn() * 14; klumpen(g, 128 + Math.cos(w) * r, 128 + Math.sin(w) * r, 34 + rn() * 12, rn); } g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffb27e'; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; klumpen(g, 128, 128, 58, rn); g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); for (let i = 0; i < 9; i++) { const w = i * .698; g.moveTo(128 + Math.cos(w) * 68 + 40, 128 + Math.sin(w) * 68); g.arc(128 + Math.cos(w) * 68, 128 + Math.sin(w) * 68, 40, 0, 7); } g.moveTo(200, 128); g.arc(128, 128, 72, 0, 7); g.fill(); })
        : bild(256, 256, g => { const rn = zufall(7); const S = stern(13, 124, 62, rn); g.fillStyle = '#fbf8ef'; g.beginPath(); for (const q of S) g.lineTo(...q); g.fill(); g.strokeStyle = '#d23a2c'; for (let i = 0; i < 22; i++) kritzel(g, rn, [[78 + i * 4.6, 168 - (i % 3) * 6], [90 + i * 4.6, 90 + (i % 4) * 7]], 3, 1); g.strokeStyle = '#26262c'; kritzel(g, rn, S, 4.5, 3); for (let i = 0; i < 26; i++) { const w = i / 26 * 6.283; kritzel(g, rn, [[128 + Math.cos(w) * 104, 128 + Math.sin(w) * 104], [128 + Math.cos(w) * 126, 128 + Math.sin(w) * 126]], 2.6, 1); } });
  async function laut(S, ort, waffe, dauer, gr = 1) {
    const o = new T.Sprite(new T.SpriteMaterial({ map: treffer, transparent: true, depthTest: false, depthWrite: false })); o.position.copy(ort); o.position.y -= .9; o.renderOrder = 7; S.add(o);
    await dauer(620, t => { const q = PX ? Math.floor(t * 7) / 7 : t; blende.value = Math.max(0, 1 - t * 3.2); o.scale.setScalar(2.5 * gr * (q < .2 ? .5 + q * 2.6 : 1.02) * (q > .72 ? Math.max(.01, (1 - q) / .28) : 1)); o.material.opacity = AM && t > .6 ? (1 - t) / .4 : 1; }); blende.value = 0; S.remove(o); o.material.dispose();
  }

  // ---- Zweikampf ----
  const steinig = f => 'RPTG'.includes(f), DB = { pixel: { E: gruen ? '#5dbb3f' : '#f5cf72', W: '#2f8a45', H: '#d99a4e', G: '#8d93a8', S: '#f5cf72', V: '#7038a8', R: '#8d93a8', P: '#5c6079', T: '#a8643c', '~': '#2b6fe0' }, amiga: { E: gruen ? '#5a8040' : '#a08452', W: '#48663a', H: '#8c6c48', G: '#8a8680', S: '#c0a878', V: '#6a4478', R: '#86827c', P: '#5c5c60', T: '#7c6650', '~': '#36648a' }, indie: { E: gruen ? '#bfdc8c' : '#f3d79c', W: '#a8d294', H: '#ecc19a', G: '#d3c8d0', S: '#fae6b8', V: '#c9a4dc', R: '#e6dbd2', P: '#b4b2c4', T: '#d9c3b0', '~': '#a5dfe0' }, bleistift: {} }[NEU];
  const duellBoden = feld => { const F = lin(DB[feld] ?? DB.E ?? '#ffffff'); return eigen({ roughness: .2, side: T.DoubleSide, flatShading: false }, 'duell' + feld, `vec2 p=vec2(vP.x,-vP.y);vec3 e;` + {
    pixel: `float s=clamp(exp2(ceil(log2(13.*fwidth(p.x)))),.25,4.);e=${F};e=mix(e,${steinig(feld) ? 'e*1.5' : feld === 'E' && gruen ? lin('#a2dd4b') : 'e*1.35'},step(.62,ns(p*vec2(.4,.8))+.05*schach()));if(stempel(p,0.,s,${steinig(feld) ? M.stein : M.gras},.6,3.))e=${steinig(feld) ? lin('#33324a') : 'e*.45'};if(stempel(p,0.,s,${steinig(feld) ? M.punkt : M.halm},.4,29.))e=${steinig(feld) ? lin('#c2c8d2') : lin('#dcf27a')};${steinig(feld) ? '' : `if(stempel(p,0.,s,${M.blume},.08,51.))e=vec3(1.);`}`,
    amiga: `e=${F}*(.5+.5*ns(p*6.)+.3*ns(p*17.))*(.7+.5*ns(p*vec2(.3,.6)));e*=mix(1.,.55,smoothstep(6.,24.,-p.y));`,
    indie: `float h=dreieck(p*.75);e=${F}*(.93+.13*h);e=mix(e,mix(${lin('#f6dccc')},${lin('#5a5a96')},wert),smoothstep(6.,26.,-p.y)*.75);`,
    bleistift: `e=vec3(${feld === 'V' ? '.85' : '1.'});vec2 z=p*vec2(1.5,2.1),zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.);zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.4;float st=${steinig(feld) ? 'step(abs(max(abs(zf.x+zf.y*.4),abs(zf.y-zf.x*.3))-.1-.08*h),.018)*step(.7,h)' : 'step(abs(zf.y),.22)*step(min(abs(zf.x+zf.y*.5),min(abs(zf.x-.03),abs(zf.x-zf.y*.6+.06))),.016)*step(.55,h)'};if(st>.5&&p.y>-16.){gDirekt=1.;e=vec3(.3);}`,
  }[NEU] + 'diffuseColor.rgb=e;'); };
  /** Himmel hinter jeder Hälfte; y zählt vom Horizont aufwärts */
  function himmel(sc, dir) {
    const o = dir > 0 ? '3.' : '31.', m = new T.Mesh(new T.PlaneGeometry(150, 70), roh(`float y=vO.y+7.;vec2 q=vO.xy;` + {
      pixel: `float P=.13;q=floor(q/P)*P;y=q.y+7.;float b=clamp(y/1.7+.35*(mod(q.x/P+q.y/P,2.)-.5),0.,5.);vec3 e=b<1.?${lin('#dff8ff')}:b<2.?${lin('#93e0ff')}:b<3.8?${lin('#45aaf5')}:${lin('#2b6fe0')};if(wert>.5)e=b<1.?${lin('#7038a8')}:b<2.?${lin('#3c2068')}:b<3.8?${lin('#1f3f9a')}:${lin('#16204a')};
  float n=ns(vec2(q.x*.2+${o},q.y*.6))+.4*ns(q*1.1);if(n>.86&&y>2.2&&y<9.)e=wert>.5?${lin('#33324a')}:n<.93?${lin('#c2c8d2')}:vec3(1.);if(wert>.5&&hs(floor(q/.4))>.985&&y>3.)e=vec3(1.);
  float g=1.6+2.2*ns(vec2(q.x*.22+${o},1.))+.5*ns(vec2(q.x*1.1,4.)),g2=.6+1.3*ns(vec2(q.x*.35+${o},9.))+.35*floor(3.*hs(vec2(floor(q.x*2.),2.)));if(y<g)e=wert>.5?${lin('#16204a')}:y>g-.5?${lin('#8d93a8')}:${lin('#5c6079')};if(y<g2)e=wert>.5?${lin('#14121f')}:${lin('#1f5c46')};gl_FragColor=vec4(e,1.);`,
      amiga: `float g=1.+3.2*ns(vec2(q.x*.2+${o},1.))+.9*ns(vec2(q.x*.8,4.))+.25*ns(vec2(q.x*3.,7.));if(y>g){gKante=vec4(1.,1.,0.,0.);gl_FragColor=vec4(0.,0.,0.,1.);}else{float k=ns(vec2(q.x*1.3+y*.9,y*.7))*.8+.2*ns(q*5.);gl_FragColor=vec4(mix(${lin('#2c2a48')},${lin('#7a5a68')},k*smoothstep(g-3.,g,y))*(1.-.6*wert),1.);}`,
      indie: `vec3 e=mix(mix(${lin('#fbdcc4')},${lin(dir > 0 ? '#b4d4ee' : '#dcb8dc')},smoothstep(0.,9.,y)),mix(${lin('#6a64a4')},${lin('#30305e')},smoothstep(0.,9.,y)),wert);float s=length(q-vec2(${dir > 0 ? '-4.,-1.5' : '5.,-2.'}));e=mix(e,mix(${lin('#fff6dc')},${lin('#e4e4ff')},wert),1.-smoothstep(1.3,1.34,s));e+=.05*(1.-smoothstep(1.3,4.,s));
  for(int i=0;i<3;i++){float f=float(i),x=q.x*(.22+.1*f)+${o}+f*7.,a=hs(vec2(floor(x),f)),b=hs(vec2(floor(x)+1.,f)),g=(3.4-f*1.2)*mix(a,b,fract(x))+1.-f*.2;if(y<g)e=mix(mix(${lin('#d8bcd4')},${lin('#a9cba4')},f*.5),mix(${lin('#54508c')},${lin('#3c4a78')},f*.5),wert)*(a>b?1.05:.96);}gl_FragColor=vec4(e,1.);`,
      bleistift: `float t=1.,st=0.,g=1.2+2.6*ns(vec2(q.x*.22+${o},1.))+.6*ns(vec2(q.x*.9,4.));if(abs(y-g)<.05+.03*ns(q*3.))st=.75;else if(y<g)t=.86-.1*step(.5,ns(vec2(q.x*.5+y*.5,3.)));else{float n=ns(vec2(q.x*.18+${o},y*.5))+.35*ns(q*.8),w=smoothstep(.012,.0,abs(n-.82)-.004);st=w*.6*step(2.5,y);if(n<.82)t=.93-.1*smoothstep(3.,9.,y)-.25*wert;}gKante=vec4(.5,.5,0.,st>.1?1.:0.);gl_FragColor=vec4(vec3(st>.1?1.-st*.8:t),1.);`,
    }[NEU])); m.position.set(0, 7, -29); sc.add(m);
  }

  if (typeof document !== 'undefined' && !document.getElementById('stilblatt')) {
    document.documentElement.dataset.stil = NEU; const b = document.createElement('style'); b.id = 'stilblatt';
    b.textContent = '.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;text-shadow:none}.gegner.treffer{animation:none}' + (IN
      ? '.gegenueber.quer{justify-content:space-between}.gegner{flex:0 1 min(400px,calc(50% - 40px));height:max-content;margin:18px;padding:14px 20px;background:#fffaf2;color:#4a3f55;border-radius:22px;box-shadow:0 6px 18px #5a466a44}.gegner i{height:12px;border-radius:6px;background:#eadfd8}.gegner u{border-radius:6px}.gegner em{color:#8c7f92}'
      : '.gegner>b,.gegner>span,.gegner>i,.gegner>em{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.gegner{display:block;padding:18px}.quer .gegner+.gegner{display:flex;justify-content:flex-end;align-items:flex-start}.gegner canvas{max-width:100%}');
    document.head.append(b);
  }
  return {
    male, boden, wasser, tisch, lade, faerbe, eigene: n => Boolean(eigene[n]), gras, steine, grasStoff: () => (BL ? new T.MeshBasicMaterial({ side: T.DoubleSide }) : std({ side: T.DoubleSide, roughness: .2, flatShading: false })), steinStoff: () => std({ flatShading: true }), mauer, licht, schleier, geist, laut, wirkung, duellBoden, himmel,
    schild: schrift.schild, zeichnung: schrift.zeichnung, tafel: schrift.tafel && ((el, u) => schrift.tafel(el, u, faktor() / R.getPixelRatio())), ...grob,
    raster: IN ? [0xfffaf0, .4] : [0x000000, 0], rauch, blitz, betont: m => { m.defines = { VORN: 1 }; return m; },
    weg() { ziel?.dispose(); neben?.dispose(); erst?.dispose(); dann.dispose(); arten.dispose(); rauch.dispose(); blitz.dispose(); treffer.dispose(); quad.geometry.dispose(); },
  };
}
