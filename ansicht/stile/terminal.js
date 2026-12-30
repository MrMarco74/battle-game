// Terminal: leuchtende Linien auf Schwarz, Nachglühen und Bildzeilen. Bringt ihr eigenes Zeichnen mit, neue Stile nehmen gemeinsam/geruest.js.
import * as T from 'three';
import { HP, ARTEN, lin, RAUSCH, QUER, bild, zufall, tauscheShader } from './gemeinsam/grund.js';
import { sammel, O } from './gemeinsam/formen.js';
import { wegStoff, imStrich } from './gemeinsam/strasse.js';
import { ruinenStoff, schneidbar } from './gemeinsam/ruine.js';

tauscheShader({ sperre: 'diffuseColor.a', rest: '\n    if (diffuseColor.a < .7) outgoingLight *= .32;', stoff: `  { bool figur = metalness > .5, boden = roughness < .3;
    float s = .55 + .45 * smoothstep(.3, .34, gLicht);
    vec3 f = figur ? diffuse : diffuseColor.rgb; if (!figur && f.r > f.g * 1.1 && f.r > f.b * 1.1) f = vec3(.03, .34, .16) + f.g * .3; // Rot bleibt dem Gegner vorbehalten
    outgoingLight = f * (boden ? 1. : s) * hemisphereLights[0].skyColor + totalEmissiveRadiance * .6;
    gKante = vec4(normal.xy * .5 + .5, boden ? 0. : figur ? vKid * .4 + .6 : vKid * .45, gDirekt); }` });

// ---- Bildfilter ----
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
const FILTER = TIEFE + `void main(){
  ${KANTEN.replace('SPRUNG', '.3+d0*.004').replace('VORNE', 'step(d0,d+.07)').replace('KNICK', '(k0.b>.55?.24:.12)')}
  vec4 f=texture2D(tF,vUv);float l=max(smoothstep(.1,.3,aussen),.62*smoothstep(.12,.4,innen))*(1.-k0.a);
  gl_FragColor=vec4(mix(f.rgb*(k0.b>.55?.13:.035)+f.rgb*l,f.rgb,k0.a),1.);}`;
const WEICH = 'uniform sampler2D tF;uniform vec2 px;varying vec2 vUv;void main(){vec3 s=texture2D(tF,vUv).rgb*.227;for(int i=1;i<5;i++){float g=i==1?.194:i==2?.121:i==3?.054:.016;s+=(texture2D(tF,vUv+px*float(i)).rgb+texture2D(tF,vUv-px*float(i)).rgb)*g;}gl_FragColor=vec4(s,1.);}';
const SCHIRM = SCHNITT + `uniform sampler2D tF,tG;uniform float gr;varying vec2 vUv;void main(){float s=trenn();if(s<0.)discard;
  vec3 f=texture2D(tF,vUv).rgb+texture2D(tG,vUv).rgb*.85;f+=vec3(.0008,.006,.003);
  f*=.86+.14*step(.5,fract(gl_FragCoord.y/(3.*gr)));vec2 q=vUv-.5;f*=1.-.55*dot(q,q)*1.6;
  if(s<3.*gr)f=s<1.5*gr?vec3(.1,.8,.35):vec3(0.);
  gl_FragColor=vec4(f,1.);
  #include <colorspace_fragment>
  }`;

/** Gezeichnete Leinwand als Bild für Lautwörter, Wolken und Blitze */

// ---- Lautwörter: jeder Buchstabe ist ein eigener Linienzug, keine Schriftart ----
const BUCHSTABEN = {
  W: [[[0, 0], [.24, 1], [.5, .3], [.76, 1], [1, -.05]]], U: [[[0, 0], [.03, .72], [.28, 1], [.72, 1], [.97, .72], [1, 0]]], M: [[[0, 1], [.1, 0], [.5, .62], [.9, 0], [1, 1]]],
  K: [[[0, 0], [0, 1]], [[.9, 0], [.08, .55], [.95, 1.05]]], R: [[[0, 1.02], [0, .02], [.7, .02], [.92, .28], [.66, .54], [.06, .54]], [[.45, .54], [.95, 1.04]]], A: [[[0, 1.04], [.5, 0], [1, 1.04]], [[.24, .68], [.76, .68]]],
  T: [[[-.02, .02], [1.02, .02]], [[.5, .02], [.5, 1.04]]], Z: [[[0, .02], [.95, .02], [.04, 1], [1, 1]]], C: [[[1, .14], [.68, 0], [.2, .08], [0, .5], [.2, .92], [.68, 1], [1, .86]]], P: [[[0, 1.04], [0, .02], [.72, .02], [.94, .3], [.7, .58], [.05, .58]]], F: [[[.98, .02], [0, .02], [0, 1.04]], [[.05, .5], [.75, .5]]],
};
const LAUTE = { kanone: 'WUMM', mg: 'RATATA', rakete: 'KRAWUMM', strahl: 'ZAPP', dorn: 'ZACK', sporen: 'PUFF', haubitze: 'KRAWUMM', schiffsgeschuetz: 'KRAWUMM', torpedo: 'KRAWUMM' };
const LAUTFARBE = { kanone: ['#fff04a', '#ff8a1c', '#e8342a'], strahl: ['#ffffff', '#ffd0f0', '#d82a78'], dorn: ['#f4ff70', '#9be02c', '#2c8a3a'], sporen: ['#ffd8ff', '#e078f0', '#7a30b0'] };
function lautbild(waffe) {
  const wort = LAUTE[waffe] ?? 'WUMM', [f1, f2, f3] = LAUTFARBE[waffe] ?? LAUTFARBE.kanone, B = 1024, H = 640, rn = zufall(wort.length * 977 + 5), tinte = '#140b22';
  return bild(B, H, g => {
    g.translate(B / 2, H / 2); g.lineJoin = 'miter'; g.miterLimit = 3;
    const stern = (n, ra, rb, k) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const w = i / n * Math.PI + .1, r = i % 2 ? rb : ra * (.8 + rn() * .3); g.lineTo(Math.cos(w) * r * 1.5 * k, Math.sin(w) * r * k); } g.closePath(); };
    // Buchstaben auf einem Bogen, zur Mitte hin grösser, jeder etwas verdreht
    const n = wort.length, breit = 860 / Math.max(n, 4), L = [...wort].map((z, i) => { const e = (i + .5) / n * 2 - 1, k = 1.12 - .3 * e * e; return { z, x: e * breit * n / 2 * .86, y: e * e * 46 - 8, w: e * .16 + (rn() - .5) * .14, b: breit * .6 * k, h: Math.min(280, breit * 1.25 + 60) * k }; });
    const zug = (dicke, farbe, dx = 0, dy = 0) => { for (const q of L) { g.save(); g.translate(q.x + dx, q.y + dy); g.rotate(q.w); g.transform(1, 0, -.12, 1, 0, 0); g.beginPath(); for (const l of BUCHSTABEN[q.z]) l.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo']((a - .5) * q.b, (b - .5) * q.h)); g.lineWidth = dicke * breit / 200; g.strokeStyle = farbe; g.stroke(); g.restore(); } };
    { zug(84, '#020a05'); zug(66, '#ffe070'); zug(54, '#020a05'); zug(34, '#ffe070'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(2,10,5,.45)'; for (let y = -320; y < 320; y += 14) g.fillRect(-512, y, 1024, 5); }
  });
}

// ---- Einfache eigene Formen für Bewuchs, Mass wie die Modelle ----
function formen(leicht) {
  const fein = 0, kugel = () => new T.IcosahedronGeometry(1, fein), rohr = (a, b, h, n = 4) => new T.CylinderGeometry(a, b, h, n, 1).translate(0, h / 2, 0), kegel = (r, h, n = 5) => new T.ConeGeometry(r, h, n).translate(0, h / 2, 0);
  const krone = (L, f, stamm) => () => { const s = sammel(); if (stamm) s.dazu(rohr(.16, .3, stamm), '#1a7a40'); for (const [x, y, z, r, q = .92] of L) s.dazu(kugel(), f, O(x, y, z, r, r * q, r, 0, x), false); return s.fertig(); };
  const nadel = (L, f) => () => { const s = sammel(); s.dazu(rohr(.14, .24, 1.3), '#1a7a40'); for (const [y, r, h] of L) s.dazu(kegel(r, h), f, O(0, y, 0, 1, 1, 1, .03, y, .02), false); return s.fertig(); };
  const brocken = (L, f) => () => { const s = sammel(), rn = zufall(L.length * 31 + 7); for (const [x, y, z, a, b, c] of L) { const g = new T.IcosahedronGeometry(1, 0), p = g.attributes.position, merk = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!merk.has(k)) merk.set(k, .78 + rn() * .36); p.setXYZ(i, p.getX(i) * merk.get(k), p.getY(i) * merk.get(k), p.getZ(i) * merk.get(k)); } s.dazu(g, f, O(x, y, z, a, b, c, 0, x * 3, .1)); } return s.fertig(); };
  const F = { laub: '#30d870', laub2: '#30d870', nadel: '#28c878', nadel2: '#28c878', busch: '#1c9a4c', duerr: '#4a7a2a', fels: '#2a7a66', holz: '#2a7a48', tot: '#3a7a5a' };
  const ast = (s, x, y, z, h, rx, rz, d = .1) => s.dazu(rohr(d * .35, d, h, 3), F.tot, O(x, y, z, 1, 1, 1, rx, 0, rz));
  return {
    laubbaum: krone([[0, 3, 0, 1.75, 1]], F.laub, 1.9),
    laubbaum2: krone([[0, 3.6, 0, 1.25, 1.6]], F.laub2, 2.2),
    kiefer: nadel([[.9, 1.45, 2.1], [2.1, 1.15, 1.9], [3.3, .8, 1.9]], F.nadel), kiefer2: nadel([[.8, 1.25, 1.8], [1.9, .95, 2.1]], F.nadel2),
    busch: krone([[0, .5, 0, .85]], F.busch), trockenbusch: () => { const s = sammel(); for (let i = 0; i < 5; i++) s.dazu(kegel(.2, 1.5, 3), F.duerr, O(0, 0, 0, 1, .8 + (i % 3) * .25, 1, Math.sin(i * 2.4) * .8 * (i ? 1 : 0), 0, Math.cos(i * 2.4) * .8 * (i ? 1 : 0))); return s.fertig(); },
    fels: brocken([[0, .5, 0, 1.6, 1.4, 1.5], [1.3, .1, .8, .7, .6, .7]], F.fels), felsnadel: brocken([[0, 1.1, 0, 1, 2.6, 1], [1, .5, .5, .7, 1.4, .7], [-.8, .3, .6, .7, .9, .7]], F.fels), felsplatte: brocken([[0, .1, 0, 1.9, .5, 1.6], [.2, .5, -.1, 1.3, .4, 1.1]], F.fels),
    stamm: () => { const s = sammel(); s.dazu(new T.CylinderGeometry(.42, .5, 4.4, 5), F.holz, O(0, .45, 0, 1, 1, 1, 0, 0, HP)); return s.fertig(); },
    totbaum: () => { const s = sammel(); s.dazu(rohr(.1, .3, 3.6, 4), F.tot); ast(s, 0, 1.7, 0, 1.7, 0, -.9, .14); ast(s, 0, 2.2, 0, 1.4, .3, .9, .13); ast(s, 0, 2.7, 0, 1.2, -.8, .2); ast(s, .7, 2.3, 0, .8, .4, .2, .08); return s.fertig(); },
    pilze: () => { const s = sammel(); for (const [x, z, h, r] of [[0, 0, 1.4, .85], [.9, .4, .8, .55], [-.75, .5, 1, .6]]) { s.dazu(rohr(.14, .2, h), '#8a50b0', O(x, 0, z)); s.dazu(new T.SphereGeometry(1, 6, 3, 0, 6.3, 0, 1.6), '#b060e0', O(x, h - .05, z, r, r * .75, r)); } return s.fertig(); },
  };
}

/** Kleid der Seite: variablen für Menüs und Anzeigen, css für alles Weitere */
export const kleid = { css: '.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;font-family:Terminal,monospace;font-size:22px;color:#b8ffd0;text-shadow:0 0 8px #2f8;padding:14px 18px}.gegner i{border-radius:0;background:#021a0c;border:1px solid var(--seite)}.gegner em{font-size:18px}.gegner:first-child{padding-right:44px}.gegner.treffer{animation:none}' };

/** Alles, was die Ansichten vom Stil brauchen. zelle(c, r) nennt die Geländeart. */
export function macheStil({ R, W, H, S3, zelle, strasse = null, gruen, leicht, spar = false }) {
  R.toneMapping = T.NoToneMapping;
  const zeit = { value: 0 }, wert = { value: 0 }; // Uhr und Nacht (0 bis 1) für alle eigenen Stoffe

  // ---- Zeichnen in zwei Schritten ----
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null), vorn = new T.Scene(), kam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; vorn.add(quad);
  const stoffFilter = (f, u) => new T.ShaderMaterial({ vertexShader: QUER, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
  const kante = stoffFilter(FILTER, { tF: null, tK: null, tD: null, px: new T.Vector2(), nah: 1, fern: 2, schnitt: new T.Vector4(), seite: 0, gr: 1 });
  const weich = stoffFilter(WEICH, { tF: null, px: new T.Vector2() }), schirm = stoffFilter(SCHIRM, { tF: null, tG: null, schnitt: new T.Vector4(), seite: 0, gr: 1 });
  let ziel = null, neben = [];
  const flaechen = (b, h) => {
    if (ziel?.width === b && ziel.height === h) return; ziel?.dispose(); for (const z of neben) z.dispose();
    ziel = new T.WebGLRenderTarget(b, h, { count: 2, type: T.HalfFloatType, samples: spar ? 0 : 4, depthTexture: new T.DepthTexture(b, h, T.UnsignedIntType) }); ziel.textures[1].type = T.UnsignedByteType; ziel.textures[1].minFilter = ziel.textures[1].magFilter = T.NearestFilter;
    const n = (k, l) => new T.WebGLRenderTarget(k, l, { type: T.HalfFloatType, depthBuffer: false }); neben = [n(b, h), n(b >> 2, h >> 2), n(b >> 2, h >> 2)];
  };
  const ab = (m, z) => { quad.material = m; R.setRenderTarget(z); R.render(vorn, kam); };
  /** Wie R.render, x bis h in Bildpunkten der Seite. teil: { x, y, dx, dy, seite } für die schräge Trennung */
  function male(sc, cam, x, y, b, h, teil = null) {
    const p = R.getPixelRatio(), pb = Math.max(4, Math.round(b * p)), ph = Math.max(4, Math.round(h * p)), gr = Math.max(p, .75) * Math.max(.6, Math.min(1.5, Math.min(b, h) / 800)); flaechen(pb, ph); zeit.value = performance.now() / 1000;
    const schere = R.getScissorTest(); R.setScissorTest(false); R.setRenderTarget(ziel); R.render(sc, cam);
    const u = kante.uniforms; [u.tF.value, u.tK.value] = ziel.textures; u.tD.value = ziel.depthTexture; u.nah.value = cam.near; u.fern.value = cam.far; u.px.value.set(1 / pb, 1 / ph).multiplyScalar(1.1 * gr);
    const s = schirm.uniforms; s.gr.value = gr; s.seite.value = teil?.seite ?? 0; if (teil) s.schnitt.value.set(teil.x * p, teil.y * p, teil.dx, teil.dy);
    {
      const [voll, a, c] = neben; ab(kante, voll); weich.uniforms.tF.value = voll.texture; weich.uniforms.px.value.set(1.3 / a.width, 0); ab(weich, a); weich.uniforms.tF.value = a.texture; weich.uniforms.px.value.set(0, 1.3 / a.height); ab(weich, c); s.tF.value = voll.texture; s.tG.value = c.texture;
    }
    R.setRenderTarget(null); R.setViewport(x, y, b, h); R.setScissor(x, y, b, h); R.setScissorTest(schere || Boolean(teil)); const auto = R.autoClear; R.autoClear = false; quad.material = schirm; R.render(vorn, kam); R.autoClear = auto; R.setScissorTest(schere);
  }

  // ---- Stoffe ----
  const std = (o = {}) => new T.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });
  const eigen = (o, schluessel, vertex, fragment, uniforms = {}, kopf = '') => {
    const m = std(o); m.customProgramCacheKey = () => 'terminal' + schluessel;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms, { zeit, wert }); s.vertexShader = `varying vec3 vP;${kopf}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;' + vertex); s.fragmentShader = `uniform float zeit,wert;varying vec3 vP;${kopf}\n` + RAUSCH + s.fragmentShader.replace('#include <map_fragment>', fragment); };
    return m;
  };
  const arten = new T.DataTexture(new Uint8Array(W * H).map((_, i) => ARTEN.indexOf(zelle(i % W, i / W | 0)) * 25), W, H, T.RedFormat); arten.needsUpdate = true;
  const wahl = (L, nr = 't1') => L.slice(0, -1).reduceRight((a, f, i) => `${nr}==${i}?${lin(f)}:${a}`, lin(L.at(-1)));
  // Reihenfolge wie ARTEN: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer
  const BODENFARBE = ['#0d5a2c', '#0f7a38', '#1a8a70', '#5a6a1c', '#7a38a0', '#0a5a6a', '#2a7a3a', '#1c6a44', '#0f5a3a', '#3a6a3a'];
  const HEX = `
  vec2 p=vP.xz,w=p+(vec2(ns(p*1.4),ns(p*1.4+40.))-.5)*.0+(vec2(ns(p*5.),ns(p*5.+9.))-.5)*0.;float r0=floor(w.y/1.5+${((H - 1) / 2).toFixed(2)}+.5),b1=99.,b2=99.;int t1=0;vec2 m1=vec2(0.),q1=vec2(0.);
  for(float r=r0-1.;r<=r0+1.;r++){float o=mod(r,2.)*.5,c0=floor(w.x/${S3}+${((W - .5) / 2).toFixed(3)}-o+.5);for(float c=c0-1.;c<=c0+1.;c++){vec2 m=vec2((c+o-${((W - .5) / 2).toFixed(3)})*${S3},(r-${((H - 1) / 2).toFixed(2)})*1.5);float d=distance(m,w);int t=int(texture2D(arten,(vec2(clamp(c,0.,${W - 1}.),clamp(r,0.,${H - 1}.))+.5)/vec2(${W}.,${H}.)).r*10.2+.5);
    if(d<b1){b1=d;t1=t;m1=m;q1=vec2(c,r);}}}
  float grenze=9.;int t2=t1;for(float r=r0-1.;r<=r0+1.;r++){float o=mod(r,2.)*.5,c0=floor(w.x/${S3}+${((W - .5) / 2).toFixed(3)}-o+.5);for(float c=c0-1.;c<=c0+1.;c++){vec2 m=vec2((c+o-${((W - .5) / 2).toFixed(3)})*${S3},(r-${((H - 1) / 2).toFixed(2)})*1.5);int t=int(texture2D(arten,(vec2(clamp(c,0.,${W - 1}.),clamp(r,0.,${H - 1}.))+.5)/vec2(${W}.,${H}.)).r*10.2+.5);if(t!=t1){float d=dot((m+m1)*.5-w,normalize(m-m1));if(d<grenze){grenze=d;t2=t;}}}}
`;
  const weg = strasse && wegStoff(strasse); // null auf Karten ohne Strassen
  const BODEN = HEX + `
  vec3 e=${wahl(BODENFARBE)};float hh=vP.y*(t1==2?3.2:4.),fw=max(fwidth(hh),.0001);float ln=(1.-smoothstep(.6,1.5,abs(fract(hh-.5)-.5)/fw))*(t1==2?1.:.3*step(.5,vP.y));
  vec2 g=abs(fract(p*4.)-.5),fg=max(fwidth(p*4.),vec2(.0001));float pkt=(1.-smoothstep(.06,.12,length(fract(p*4.+.5)-.5)))*.8;
  if(t1==3)ln=max(ln*.5,pkt);if(t1==1)ln=max(ln*.6,.5*(1.-smoothstep(.6,1.6,min(g.x/fg.x,9.)))*step(.5,fract(p.y*4.)));
  if(t1==4)ln=max(ln*.3,.8*(1.-smoothstep(.6,1.6,min(abs(fract((p.x+p.y)*2.6)-.5)/fwidth((p.x+p.y)*2.6),abs(fract((p.x-p.y)*2.6)-.5)/fwidth((p.x-p.y)*2.6)))));
  if(t1==9)ln=max(ln*.5,.8*(1.-smoothstep(.0,.05,abs(max(abs(fract(p.x*2.6)-.5),abs(fract(p.y*2.6+p.x)-.5))-.2)))*step(.5,hs(floor(vec2(p.x*2.6,p.y*2.6+p.x)))));
  float gz=1.-smoothstep(.6,1.6,grenze/fwidth(grenze));if(t1!=t2)ln=max(ln,gz*.8);
  ${weg ? `{vec4 g=weg(p);float d=1.-smoothstep(.6,1.8,abs(g.x)/max(fwidth(g.x),1e-4));if(g.x<0.)ln=${imStrich('g')}?.7:0.;ln=max(ln,d*.9);}` : ''}
  diffuseColor.rgb=e*(ln*1.7+.05);gDirekt=1.;`;
  const boden = () => eigen({ roughness: .2 }, `boden${W},${H},${gruen}${weg ? 'weg' : ''}`, '', BODEN, { arten: { value: arten }, ...weg?.uniforms }, `uniform sampler2D arten;${weg ? weg.kopf + weg.code : ''}`);
  const wasser = () => eigen({ roughness: .2 }, 'wasser', '', `
  vec2 p=vec2(vP.x,-vP.y);float s=abs(fract(p.y*2.6+sin(p.x*3.+zeit*.7)*.12)-.5);diffuseColor.rgb=${lin('#1ab4c8')}*(.04+.8*(1.-smoothstep(.0,1.6,s/fwidth(p.y*2.6)))*step(.45,ns(p*1.3+vec2(zeit*.15,0.))));gDirekt=1.;`);

  /** Ersatz für die Stoffe von Schnittkante, Rahmen, Beschriftung und Tisch, in der Reihenfolge von lagetisch() */
  function tisch([schnitt, rahmen, marken, platte]) {
    const setze = (m, s) => { if (m) m.material = s; };
    {
      setze(schnitt, eigen({ side: T.DoubleSide, roughness: .2 }, 'schnitt', '', `float u=abs(vP.x)>abs(vP.z)?vP.z:vP.x;float s=abs(fract(vP.y*5.)-.5);diffuseColor.rgb=${lin('#0f7a3a')}*(.05+.7*(1.-smoothstep(.0,1.5,s/fwidth(vP.y*5.))));gDirekt=1.;`));
      setze(rahmen, std({ color: '#25c464' })); setze(marken, new T.MeshBasicMaterial({ map: marken.material.map, color: 0x3cf088, transparent: true, opacity: .95, depthWrite: false }));
      setze(platte, eigen({ roughness: .2 }, 'tisch', '', `vec2 g=abs(fract(vP.xz/3.)-.5),f=fwidth(vP.xz/3.);float l=max(smoothstep(.5-f.x*1.2,.5,g.x),smoothstep(.5-f.y*1.2,.5,g.y));diffuseColor.rgb=${lin('#0a4a24')}*(l*.55+.02)*(1.-smoothstep(18.,42.,length(vP.xz)));gDirekt=1.;`));
    }
  }

  // ---- Modelle ----
  const eigene = formen(leicht), fertig = new Map();
  const SEITE = { '#5aa0f2': '#4fc3ff', '#f0553c': '#ff4a30', '#5fd0a8': '#b8ff48' };
  const HAUS = /^(bunker|fabrik|mine|ruine|stellung|zentrum)$/;
  const einfarbig = std({ vertexColors: true });
  /** Eigene Form oder geladenes Modell mit Stoff dieses Stils */
  async function lade(n, laden) {
    if (eigene[n]) { if (!fertig.has(n)) fertig.set(n, eigene[n]()); const s = new T.Group(), m = new T.Mesh(fertig.get(n), einfarbig); m.name = n; s.add(m); return { scene: s }; }
    const q = await laden(); q.scene.traverse(m => {
      if (!m.isMesh) return; const a = m.material;
      m.material = m.name === 'glut' ? std({ color: 0x000000, emissive: a.emissive, emissiveIntensity: 1 }) : std({ metalness: HAUS.test(n) ? 0 : 1, color: '#46d880' });
    }); return q;
  }
  const faerbe = (m, farbe) => { if (m.metalness > .5) m.color.set(SEITE[farbe] ?? farbe); };

  // ---- Bewuchs ausdünnen und umfärben ----
  const C = new T.Color(), hsl = {};
  const gras = L => [];
  const steine = L => L.filter((_, i) => i % 12 === 0).map(q => { q[8] = new T.Color('#1a6a4a'); return q; });
  const grasStoff = () => std({ side: T.DoubleSide, roughness: .2 });
  const mauer = () => eigen({}, 'mauer', 'vM=vec2(position.x*length(instanceMatrix[0].xyz)+position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));', '', {}, 'varying vec2 vM;');
  const mauerStoff = () => {
    const m = mauer(), alt = m.onBeforeCompile;
    m.onBeforeCompile = s => { alt(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vColor.r>vColor.g*1.58?vec3(.16,.62,.2):vec3(.08,.6,.34);'); };
    return m;
  };

  const RUINE = { farben: { rost: 'vec3(.3,.42,.1)', dunkel: 'vec3(.01,.05,.03)', kran: 'vec3(.6,.6,.1)', stahl: 'vec3(.08,.4,.42)' }, schnitt: 'vec3(.05,.3,.16)' };
  const ruine = { kleide(netz, haeuser, fort) { schneidbar(netz, ruinenStoff(mauerStoff(), RUINE, haeuser), RUINE, haeuser, fort); } };

  // ---- Licht ----
  function licht(n, { sc, hemi, sun }) {
    wert.value = n; const m = (a, b) => new T.Color(a).lerp(new T.Color(b), n); sc.environment = null; sun.intensity = hemi.intensity = 1;
    { sun.color.set(0xffffff); hemi.color.copy(m('#ffffff', '#b8c8ff')); hemi.groundColor.setRGB(0, 0, 0); sc.background.set(0x000301); }
  }

  // ---- Nebel und letzte bekannte Orte ----
  const schleier = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { wert }, vertexShader: 'varying vec3 vO;void main(){vO=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `layout(location = 1) out highp vec4 gKante;uniform float wert;varying vec3 vO;void main(){vec2 p=vO.xz;gKante=vec4(0.);` + (`float s=step(.5,fract((p.x+p.y)*3.));gl_FragColor=vec4(0.,.012*s,.006*s,.72);}`),
  });
  const geist = () => std({ color: '#dcece2' });

  // ---- Schilder ----
  function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
    const f = SEITE[farbe] ?? farbe, tinte = '#020a05', mitte = '60px Terminal,monospace'; g.globalAlpha = matt ? .62 : 1; g.lineJoin = 'miter';
    const kasten = (x, y, b, h, s) => { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + b + s, y); g.lineTo(x + b - s, y + h); g.lineTo(x - s, y + h); g.closePath(); };
    if (rg) { kasten(200, 8, 56, 62, 0); g.fillStyle = tinte; g.fill(); g.lineWidth = 5; g.strokeStyle = f; g.stroke(); winkel(g, 228, 40, rg); }
    kasten(12, 8, 170, 62, 0); g.fillStyle = tinte; g.fill();
    g.lineWidth = 5; g.strokeStyle = f; g.stroke();
    g.fillStyle = f; g.beginPath(); if (seite !== 'B') { g.moveTo(38, 18); g.lineTo(56, 54); g.lineTo(20, 54); } else { g.moveTo(38, 15); g.lineTo(56, 38); g.lineTo(38, 61); g.lineTo(20, 38); } g.fill();
    g.fillStyle = lp < 35 ? '#ffd040' : '#d8ffe4'; g.font = mitte; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 104 : 122, 42);
    if (zeichen) { g.fillStyle = '#ffe070'; g.font = '900 34px system-ui,sans-serif'; g.fillText(zeichen, 160, 38); }
  }

  // ---- Wirkungen ----
  const zacken = (g, n, ra, rb, rn) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const w = i / n * Math.PI, r = i % 2 ? rb : ra * (.8 + rn() * .2); g.lineTo(128 + Math.cos(w) * r, 128 + Math.sin(w) * r); } g.closePath(); };
  const wolkenbild = bild(256, 256, g => { const K = [[128, 92, 50], [82, 118, 44], [174, 116, 46], [100, 162, 46], [156, 164, 48], [128, 130, 56]], alle = (d, f) => { g.fillStyle = f; for (const [x, y, r] of K) { g.beginPath(); g.arc(x, y, r + d, 0, 7); g.fill(); } }; { g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([12, 9]); for (const r of [50, 82, 110]) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } } });
  const blitzbild = bild(256, 256, g => { const rn = zufall(41); { g.strokeStyle = '#fff'; g.lineWidth = 7; zacken(g, 9, 118, 50, rn); g.stroke(); zacken(g, 9, 62, 24, rn); g.stroke(); } });
  /** Explosionen und Rauch: im Comic deckend, sie springen auf und schrumpfen weg, statt durchsichtig zu verblassen */
  const wirkung = (o, t, gr, hell) => { return; if (!o.userData.f) { o.userData.f = true; if (!hell) o.material.color.lerp(new T.Color('#ffffff'), .5); o.material.rotation = Math.random() * 6; } o.material.opacity = 1; o.scale.setScalar(gr * (hell ? .8 : 1) * (.45 + .6 * Math.sqrt(t)) * (t > .65 ? (1 - t) / .35 : 1) + .001); };
  const laute = new Map();
  /** Lautwort: springt auf, wackelt kurz und verschwindet */
  async function laut(S, ort, waffe, dauer, gr = 1) {
    if (!laute.has(waffe)) laute.set(waffe, lautbild(waffe)); const o = new T.Sprite(new T.SpriteMaterial({ map: laute.get(waffe), transparent: true, depthTest: false, depthWrite: false })); o.position.copy(ort); o.renderOrder = 30; S.add(o);
    await dauer(1150, t => { const a = Math.min(1, t * 7), k = gr * (a < 1 ? .3 + a * .95 : 1.25 - Math.min(.25, (t - .143) * 2)); o.scale.set(3.2 * k, 2 * k, 1); o.material.rotation = .1 + Math.sin(t * 46) * .03 * (1 - t); o.material.opacity = t > .8 ? (1 - t) * 5 : 1; }); S.remove(o); o.material.dispose();
  }

  // ---- Gegenüberstellung ----
  const DB = { E: gruen ? '#a6dc52' : '#f2c763', W: gruen ? '#6cba4c' : '#a8b850', H: '#e0a468', G: '#b9b2d2', S: '#ffdf8c', V: '#a874d8', R: '#d8d2e4', P: '#9a9cbc', T: '#d0b8a8', '~': '#7cc8e8' };
  const duellBoden = feld => eigen({ roughness: .2, side: T.DoubleSide }, 'duell' + feld, '', `
  vec2 p=vec2(vP.x,-vP.y)*.8,g=abs(fract(p)-.5),f=fwidth(p);float l=max(smoothstep(.5-f.x*1.3,.5,g.x),smoothstep(.5-f.y*1.3,.5,g.y));diffuseColor.rgb=${lin('#13a04e')}*(l*.8+.015)*(1.-smoothstep(10.,32.,length(vP.xy)));gDirekt=1.;`);
  /** Himmel hinter jeder Hälfte: Farbflächen, Wolken und Strahlen, die auf den Trupp zulaufen */
  function himmel(sc, dir) {
    const m = new T.Mesh(new T.PlaneGeometry(150, 70), new T.ShaderMaterial({
      uniforms: { wert, zeit }, vertexShader: 'varying vec2 vO;void main(){vO=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `layout(location = 1) out highp vec4 gKante;uniform float wert,zeit;varying vec2 vO;${RAUSCH}void main(){gKante=vec4(.5,.5,0.,1.);` + (`
  float y=vO.y+7.;float b=1.2+3.*ns(vec2(vO.x*.17+${dir > 0 ? '5.' : '55.'},1.))+1.1*ns(vec2(vO.x*.6,4.));float l=1.-smoothstep(.0,1.6,abs(y-b)/fwidth(y-b));vec2 q=vO*.5;float s=step(.985,hs(floor(q)))*(1.-smoothstep(.04,.1,length(fract(q)-.5)))*step(b,y);
  gl_FragColor=vec4(${lin('#1cc460')}*(l*.8+s),1.);}`),
    })); m.position.set(0, 7, -29); sc.add(m);
  }

  return {
    kennung: 'terminal', male, boden, wasser, tisch, lade, faerbe, eigene: n => Boolean(eigene[n]), gras, steine, grasStoff, steinStoff: () => std({ flatShading: true }), mauer: mauerStoff, ruine, licht, schleier, geist, schild, laut, wirkung, duellBoden, himmel,
    raster: [0x2fe878, .42], rauch: wolkenbild, blitz: blitzbild, betont: m => { m.defines = { VORN: 1 }; return m; },
    weg() { ziel?.dispose(); for (const z of neben) z.dispose(); kante.dispose(); weich.dispose(); schirm.dispose(); arten.dispose(); wolkenbild.dispose(); blitzbild.dispose(); for (const t of laute.values()) t.dispose(); quad.geometry.dispose(); },
  };
}
