// Gerüst der Grafikstile: Zeichnen in zwei Schritten, Stoffe, Modelle, Licht.
import * as T from 'three';
import { ARTEN, lin, RAUSCH, QUER, rast } from './grund.js';
import { STEMPEL } from './stempel.js';
import { wegStoff } from './strasse.js';
import { ruinenStoff, schneidbar } from './ruine.js';

/**
 * Gerüst für einen Stil: zeichnet die Szene in zwei Bilder zugleich, Farbe und „Kante“ (Normale xy, Kennzahl b, Sperre a), danach
 * macht der Bildfilter des Stils den Look. Schilder und Texte kommen erst nach dem Filter aufs Bild und bleiben so lesbar.
 *   roughness .2 = Boden und Gras (keine Umrisse), metalness 1 = Einheit, color dann = Farbe der Seite.
 *
 * angaben
 *   seite     Farben der Parteien im Stil: { '#5aa0f2': eigene, '#f0553c': Gegner, '#5fd0a8': Verbündete }
 *   filter    { erst, dann }: Bildfilter als Shadertext, erst darf fehlen
 *   tafeln    [Tag, Nacht], Farbtafeln für den Filter (uniform farben), darf fehlen
 *   lichter   [hell am Tag, Schatten am Tag, hell bei Nacht, Schatten bei Nacht, Hintergrund]
 *   raster    0: volle Auflösung. Sonst zeichnet das Gerüst in ein Bild von etwa raster x raster Punkten und vergrössert hart. Statt der
 *             Zahl geht auch eine Funktion (Leinwand, Bildpunkte je CSS-Punkt), die die Kantenlänge eines Rasterpunkts in Bildpunkten liefert
 *   flach     Facetten statt runder Flächen
 *   weich     Radius weicher Schatten, 0: hart
 *   modelle   'voll', 'mittel' (gröbere Stufe) oder 'bewuchs' (nur Bäume und Felsen gröber)
 *   formen    eigene Formen je Modellname statt der Dateien: je eine Funktion, die ein Netz liefert (siehe formen.js) oder eine
 *             Gruppe mit benannten beweglichen Teilen und eigenen Stoffen (siehe papier/pappe.js)
 *   dateien   Namen mit eigener Modelldatei unter modelle/stile/<kennung>/ (<name>.glb, für Handys <name>_leicht.glb)
 *   einrasten true: Einheiten und Wracks sitzen immer auf ganzen Rasterpunkten und wandern bei Kamerafahrten wie Pixelbilder mit, ohne
 *             an den Kanten zu flimmern. Für Bäume und Ruinen dazu tauscheShader({ einrasten: true })
 *   zusatz    eigene Uniforms für den Bildfilter { name: { value } }, Beispiel bleistift.js
 *   rauschen  Shadertext mit hs() und ns(), für neue Stile RAUSCH_GLATT aus grund.js
 *   stufen    Sparstufen für langsame Handys, umgeschaltet während des Spiels über stil.stufe(n). Je Stufe ein Teiler für die Auflösung
 *             der Szene, die Kantenglättung entfällt ab Stufe 1. Schilder bleiben scharf. Der Bildfilter liest die Stufe aus dem Uniform stufe
 *             Ab Stufe 3 zeichnet auch der Bildfilter gröber (Punktdichte 1, siehe groesse in karte.js)
 *   einfachAb Stufe, ab der der Boden die schlichte Fassung bekommt, 0 nie
 * Liefert Werkzeuge für die Stoffe des Stils und in stil die Haken, die für alle gleich sind.
 */
export function macheGeruest(kennung, { seite: SEITE, filter: bildfilter, tafeln = null, lichter, raster = 0, flach = false, weich = 0, modelle = 'voll', formen = {}, dateien = [], einrasten = false, zusatz = {}, rauschen = RAUSCH, stufen = null, einfachAb = 0 }, { R, W, H, S3, zelle, strasse = null, spar = false, zonen = null }) {
  R.toneMapping = T.NoToneMapping; if (weich) R.shadowMap.type = T.PCFShadowMap; if (raster) R.domElement.style.imageRendering = 'pixelated';
  const zeit = { value: 0 }, wert = { value: 0 }, pv = { value: new T.Matrix4() }, aufl = { value: new T.Vector2() }, pkt = { value: .02 }, anker = { value: new T.Vector2() }, blende = { value: 0 }, alleU = { zeit, wert, pv, aufl, pkt, anker };

  // ---- Zeichnen ----
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null), vorn = new T.Scene(), kam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; vorn.add(quad);
  const V2 = () => ({ value: new T.Vector2() }), V = v => ({ value: v });
  const U = { tF: V(null), tK: V(null), tD: V(null), nah: V(1), fern: V(2), gr: V(1), seite: V(0), wert, zeit, ist: V(0), duell: V(0), blitz: blende, anker, px: V2(), aufl: V2(), ecke: V2(), versatz: V2(), schnitt: V(new T.Vector4()), farben: V(tafeln?.[0]), faktor: V(1), stufe: V(0), ganz: V2(), ganzPx: V2(), zurueck: V(new T.Matrix4()), ...zusatz }, U2 = { ...U, tF: V(null), px: V2() };
  const stoff = (f, u) => f && new T.ShaderMaterial({ vertexShader: QUER, fragmentShader: f.replace(/\/\/.*$/gm, '').replace(/\/\*[^]*?\*\//g, ''), uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }), erst = stoff(bildfilter.erst, U), dann = stoff(bildfilter.dann, erst ? U2 : U);
  let ziel = null, neben = null, stufe = 0;
  const flaechen = (b, h) => {
    if (ziel?.width === b && ziel.height === h) return; ziel?.dispose(); neben?.dispose();
    ziel = new T.WebGLRenderTarget(b, h, { count: 2, type: T.HalfFloatType, samples: raster || spar || stufe ? 0 : 4, depthTexture: new T.DepthTexture(b, h, T.UnsignedIntType) }); ziel.textures[1].type = T.UnsignedByteType; ziel.textures[1].minFilter = ziel.textures[1].magFilter = T.NearestFilter;
    neben = erst && new T.WebGLRenderTarget(b, h, raster ? { type: T.UnsignedByteType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter } : { type: T.HalfFloatType, depthBuffer: false });
  };
  const A = new T.Vector3(), B = new T.Vector3(), C4 = new T.Vector4(), canvas = R.domElement;
  /** Kantenlänge eines Rasterpunkts in Bildpunkten */
  const faktor = () => typeof raster === 'function' ? raster(canvas, R.getPixelRatio()) : raster ? Math.max(1, Math.round(Math.sqrt(canvas.width * canvas.height) / raster)) : stufe ? Math.max(1, stufen[stufe - 1]) : 1;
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
  /** Rückt jede Gruppe mit eigenem Ort (Einheit, Wrack) für dieses Bild auf den nächsten Rasterpunkt. Liefert die alten Orte */
  function rueckeAufRaster(sc, cam, zb, zh) {
    const alt = [], D = cam.projectionMatrix.elements[5] * zh / 2, e = cam.matrixWorld.elements;
    for (const g of sc.children) {
      if (!g.isGroup || !g.position.x && !g.position.z) continue; const tief = -A.copy(g.position).applyMatrix4(cam.matrixWorldInverse).z; if (tief < .1) continue;
      B.copy(g.position).project(cam); alt.push([g, g.position.clone()]);
      [[0, (B.x + 1) / 2 * zb], [4, (B.y + 1) / 2 * zh]].forEach(([i, s]) => g.position.addScaledVector(A.set(e[i], e[i + 1], e[i + 2]), (Math.floor(s) + .5 - s) * tief / D)); g.updateMatrixWorld(true); // auch die Schilder wandern mit
    }
    return alt;
  }
  /** Wie R.render, x bis h in Bildpunkten der Seite. teil: { x, y, dx, dy, seite } für die schräge Trennung im Zweikampf */
  function male(sc, cam, x, y, b, h, teil = null) {
    const p = R.getPixelRatio(), f = faktor(), pb = Math.max(4, Math.round(b * p)), ph = Math.max(4, Math.round(h * p)), zb = Math.ceil(pb / f), zh = Math.ceil(ph / f); flaechen(zb, zh); zeit.value = performance.now() / 1000;
    const E = cam.projectionMatrix.elements[5]; cam.updateMatrixWorld();
    anker.value.set(0, 0);
    if (!teil) { // Karte: Kamera auf das Punktraster rücken, sonst flimmern Pixelkanten beim Verschieben. anker zählt die Schritte, damit Streumuster mitwandern
      pkt.value = Math.max(1, (cam.position.y - .4) / .7956) / (E * zh / 2);
      if (raster) { const e = cam.matrixWorld.elements; for (const i of [0, 4]) { A.set(e[i], e[i + 1], e[i + 2]); const a = cam.position.dot(A); cam.position.addScaledVector(A, Math.round(a / pkt.value) * pkt.value - a); anker.value.setComponent(i / 4, ((Math.round(a / pkt.value) % 64) + 64) % 64); } cam.updateMatrixWorld(); }
    }
    pv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.zurueck.value.copy(pv.value).invert(); aufl.value.set(zb, zh); rast.x = einrasten && !teil ? zb : 0; rast.y = zh; const alt = einrasten && !teil ? rueckeAufRaster(sc, cam, zb, zh) : null, mitSchild = !teil && schilder(sc, cam, pb, ph, f);
    const schere = R.getScissorTest(); R.setScissorTest(false); R.setRenderTarget(ziel); R.render(sc, cam);
    [U.tF.value, U.tK.value] = ziel.textures; U.tD.value = ziel.depthTexture; U.nah.value = cam.near; U.fern.value = cam.far; U.gr.value = Math.max(p, .75) * Math.max(.6, Math.min(1.5, Math.min(canvas.clientWidth, canvas.clientHeight) / 800)); U.px.value.set(1 / zb, 1 / zh); const px2 = erst ? U2.px : U.px; px2.value.copy(U.px.value).multiplyScalar(stufe ? .85 : 1); /* kleinere Szene: Linien etwas enger ziehen, aber nicht enger als ein Szenenpunkt, sonst reissen sie auf */ U.aufl.value.set(zb, zh); U.ecke.value.set(x * p, y * p); U.faktor.value = f; U.ganz.value.set(canvas.width, canvas.height); U.ganzPx.value.copy(U.ganz.value);
    U.ist.value = U.duell.value = teil ? 1 : 0; U.seite.value = teil?.seite ?? 0; if (teil) U.schnitt.value.set(teil.x * p, teil.y * p, teil.dx, teil.dy); if (tafeln) U.farben.value = tafeln[wert.value > .5 ? 1 : 0];
    if (teil) U.versatz.value.set(0, 0); else { C4.set(0, .2, 0, 1).applyMatrix4(pv.value); U.versatz.value.set((C4.x / C4.w + 1) / 2 * pb, (C4.y / C4.w + 1) / 2 * ph); }
    if (erst) { quad.material = erst; R.setRenderTarget(neben); R.render(vorn, kam); U2.tF.value = neben.texture; }
    R.setRenderTarget(null); R.setViewport(x, y, b, h); R.setScissor(x, y, b, h); R.setScissorTest(schere || Boolean(teil)); const auto = R.autoClear; R.autoClear = false; quad.material = dann; R.render(vorn, kam);
    if (mitSchild) { const hg = sc.background, sa = R.shadowMap.autoUpdate; sc.background = null; R.shadowMap.autoUpdate = false; cam.layers.set(1); R.render(sc, cam); cam.layers.set(0); sc.background = hg; R.shadowMap.autoUpdate = sa; } // eine Hintergrundfarbe würde das Bild löschen
    R.autoClear = auto; R.setScissorTest(schere); if (alt) for (const [g, p] of alt) g.position.copy(p);
  }

  // ---- Stoffe ----
  const std = (o = {}) => new T.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: flach, ...o });
  // Tiefsee und verbrannte Erde legt das Gerüst über Wasser und Boden jedes Stils. Die Karte sagt mit zonen.wert(x, z), wie viel davon wo ist.
  // Zeichnet ein Stil Land und Wasser mit einem Stoff, sagt nass (Shaderausdruck) in eigen(), was davon Wasser ist
  let zonenBild = null;
  const zonenU = { get value() {
    if (!zonenBild) {
      const b = Math.min(512, Math.ceil(zonen.breite * 4)), h = Math.min(512, Math.ceil(zonen.tiefe * 4)), d = new Uint8Array(b * h * 4);
      for (let i = 0; i < b * h; i++) { const [tief, brand] = zonen.wert(((i % b + .5) / b - .5) * zonen.breite, (((i / b | 0) + .5) / h - .5) * zonen.tiefe); d[i * 4] = tief * 255; d[i * 4 + 1] = brand * 255; }
      zonenBild = new T.DataTexture(d, b, h); zonenBild.minFilter = zonenBild.magFilter = T.LinearFilter; zonenBild.needsUpdate = true;
    }
    return zonenBild;
  } };
  const ZONEN = ort => `{vec2 zo=texture2D(zonen,${ort}/vec2(${zonen.breite.toFixed(3)},${zonen.tiefe.toFixed(3)})+.5).rg;float zh=dot(diffuseColor.rgb,vec3(.3,.6,.1));`;
  const TIEF = 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.3,.42,.62),smoothstep(.3,.7,zo.r));', BRAND = 'diffuseColor.rgb=mix(diffuseColor.rgb,zh*vec3(.2,.17,.16)+.004,zo.g*.94);';
  const zone = (s, nass) => (!zonen || /duell/.test(s) ? '' : s === 'wasser' ? ZONEN('vec2(vP.x,-vP.y)') + TIEF + '}' : s.startsWith('boden') ? ZONEN('vP.xz') + (nass ? `if(${nass}){${TIEF}}else{${BRAND}}` : BRAND) + '}' : '');
  const eigen = (o, schluessel, fragment, { vertex = '', uniforms = {}, kopf = '', stelle = '#include <map_fragment>', nass = '' } = {}) => {
    const m = std(o), z = zone(schluessel, nass); if (z) { fragment += z; kopf = 'uniform sampler2D zonen;' + kopf; uniforms = { ...uniforms, zonen: zonenU }; } m.customProgramCacheKey = () => kennung + schluessel + (z && 'zonen');
    m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms, alleU); s.vertexShader = `varying vec3 vP;${kopf}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;' + vertex); s.fragmentShader = `uniform float zeit,wert;varying vec3 vP;${kopf}\n` + rauschen + STEMPEL.replace(/\/\*\*.*\n/, '') + s.fragmentShader.replace(stelle, fragment); };
    return m;
  };
  const arten = new T.DataTexture(new Uint8Array(W * H).map((_, i) => ARTEN.indexOf(zelle(i % W, i / W | 0)) * 25), W, H, T.RedFormat); arten.needsUpdate = true;
  const wahl = L => L.slice(0, -1).reduceRight((a, f, i) => `t1==${i}?${lin(f)}:${a}`, lin(L.at(-1)));
  const MX = ((W - .5) / 2).toFixed(3), MZ = ((H - 1) / 2).toFixed(2), art = '(int(texture2D(arten,(vec2(clamp(c,0.,' + (W - 1) + '.),clamp(r,0.,' + (H - 1) + `.))+.5)/vec2(${W}.,${H}.)).r*10.2+.5))`, runde = i => `for(float r=r0-1.;r<=r0+1.;r++){float o=mod(r,2.)*.5,c0=floor(w.x/${S3}+${MX}-o+.5);for(float c=c0-1.;c<=c0+1.;c++){vec2 m=vec2((c+o-${MX})*${S3},(r-${MZ})*1.5);int t=${art};${i}}}`;
  // Feld unter dem Punkt (t1, m1), Abstand zur nächsten anderen Geländeart (grenze, t2) und zum Feldrand (gitter)
  const HEX = wackel => `vec2 p=vP.xz,w=p+(vec2(ns(p*1.6),ns(p*1.6+40.))-.5)*${wackel};float r0=floor(w.y/1.5+${MZ}+.5),b1=99.,grenze=9.,gitter=9.;int t1=0;vec2 m1=vec2(0.);
  ${runde('float d=distance(m,w);if(d<b1){b1=d;t1=t;m1=m;}')} int t2=t1;${runde('float l=distance(m,m1);if(l>.1){float d=dot((m+m1)*.5-w,(m-m1)/l);if(t!=t1&&d<grenze){grenze=d;t2=t;}vec2 e=(m+m1)*.5-p;d=dot(e,(m-m1)/l);gitter=min(gitter,abs(d));}')}
  float aus=max(abs(p.x)-${(W * S3 / 2 + .5).toFixed(2)},abs(p.y)-${(H * .75 + .3).toFixed(2)});vec3 nf=normalize(cross(dFdx(vP),dFdy(vP)));float steil=1.-abs(nf.y);`;
  /** Boden der Karte: code beginnt mit HEX(wackel) und setzt am Ende diffuseColor.rgb */
  const weg = strasse && wegStoff(strasse);
  /** Gibt einem Stoff aus eigen() die Funktion weg(p), auf Karten ohne Straßen unverändert. In bodenStoff steckt sie schon */
  // Der Adreno 330 liest die Schattenkarte von three.js (eine Liste mit einem Eintrag) vom Platz der Straßentextur: Das Straßennetz lag
  // gedreht als Schatten auf dem Feld. Der Boden mit Straßen bekommt sie deshalb noch einmal als einfache Textur.
  const KARTE = '#define SCHATTENKARTE schattenkarte\nuniform sampler2D schattenkarte;\n', karte = u => ({ get value() { return u.directionalShadowMap.value?.[0] ?? null; } });
  const mitWeg = m => { if (weg) { const vor = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'weg'; m.onBeforeCompile = s => { vor(s); Object.assign(s.uniforms, weg.uniforms, { schattenkarte: karte(s.uniforms) }); s.fragmentShader = KARTE + weg.kopf + weg.code + s.fragmentShader; }; } return m; };
  // Rückfall: Lehnt der Treiber den Bodenshader als zu gross ab (gemessen: Adreno 330, ohne Meldung), bliebe der Boden weg und man sähe
  // das Wasser darunter. Dann bekommt er die schlichte Fassung: eine Farbe je Geländeart (schlicht, sonst SCHLICHT), Ufer und Feldlinien.
  const schlichte = new Set(); let nurSchlicht = /[?&]schlicht\b/.test(globalThis.location?.search ?? '');
  const istSchlicht = () => nurSchlicht || Boolean(einfachAb && stufe >= einfachAb);
  const SCHLICHT = ['#dfcfa2', '#b6c088', '#c4beb4', '#ecdcb4', '#b9a5c4', '#cdbf9c', '#cfb594', '#cbc3b8', '#a8a49e', '#bfb0a0'];
  const schlichterBoden = farben => HEX('.3') + `vec3 e=${wahl(farben)};e*=.93+.12*smoothstep(.42,.58,ns(p*.55+20.)*.7+ns(p*1.7+7.)*.3);float sb=length(fwidth(p));
  if(vP.y<.34&&(t1==5||t2==5))e=${lin(farben[5])}*(vP.y<.2?.8:1.);else if(t1!=t2&&t2!=5)e*=1.-.3*smoothstep(.05+sb,.05,grenze);
  ${aufWeg(`e=mix(e,${lin(farben[8])}*.75,smoothstep(sb,-sb,g.x));`)}e*=1.-.22*smoothstep(.015+sb,.015,gitter);e*=1.-.3*smoothstep(.15,.5,steil);e*=mix(1.,.7,step(0.,aus));diffuseColor.rgb=e;`;
  R.debug.onShaderError = (gl, programm, vs, fs) => {
    if (!nurSchlicht && gl.getShaderSource(fs)?.includes('sampler2D arten;')) { nurSchlicht = true; for (const m of schlichte) m.needsUpdate = true; console.warn('Bodenshader abgelehnt, schlichter Boden'); return; }
    console.error('Shader abgelehnt:', gl.getProgramInfoLog(programm), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs));
  };
  const bodenStoff = (code, { uniforms = {}, kopf = '', schlicht = SCHLICHT } = {}) => {
    const m = mitWeg(eigen({ roughness: .2 }, `boden${W},${H}`, code, { uniforms: { arten: { value: arten }, ...uniforms }, kopf: 'uniform sampler2D arten;' + kopf })), vor = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.customProgramCacheKey = () => key() + (istSchlicht() ? 'schlicht' : '');
    m.onBeforeCompile = s => { vor(s); if (istSchlicht()) s.fragmentShader = s.fragmentShader.replace(code, () => schlichterBoden(schlicht)); };
    schlichte.add(m); return m;
  };
  /** Shadertext nur auf Karten mit Straßen. g ist dort das Ergebnis von weg(p), siehe strasse.js */
  const aufWeg = code => (weg ? `{vec4 g=weg(p);${code}}` : '');
  /** Haken ruine aus dem Mauerstoff des Stils. angaben: siehe ruinenStoff und schneidbar in ruine.js */
  const macheRuine = (mauer, angaben) => ({ kleide(netz, haeuser, fort) { schneidbar(netz, ruinenStoff(mauer(), { einrasten, ...angaben }, haeuser), angaben, haeuser, fort); } });
  /** Freier Stoff ohne Licht, vO ist der Ort auf dem Objekt. gKante.a = 1 sperrt den Bildfilter */
  const roh = (fragment, o = {}) => new T.ShaderMaterial({ uniforms: alleU, vertexShader: 'varying vec3 vO;void main(){vO=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `layout(location = 1) out highp vec4 gKante;uniform float zeit,wert;varying vec3 vO;${rauschen}${STEMPEL.replace(/\/\*\*.*\n/, '')}void main(){gKante=vec4(.5,.5,0.,0.);${fragment}}`, ...o });

  // ---- Modelle ----
  const fertig = new Map(), einfarbig = std({ vertexColors: true }), HAUS = /^(bunker|fabrik|festung|kernschmiede|mine|mutterbaum|ruestungswerk|ruine|sprengkopf|stellung|zentrum)$/, WUCHS = /(?<!ur)baum|kiefer|busch|fels|stamm|pilze/; // der Urbaum ist eine Einheit
  async function lade(n, laden, stufe, eigen) {
    if (formen[n]) { if (!fertig.has(n)) fertig.set(n, formen[n]()); if (fertig.get(n).isObject3D) return { scene: fertig.get(n).clone() }; const s = new T.Group(), m = new T.Mesh(fertig.get(n), einfarbig); m.name = n; s.add(m); return { scene: s }; }
    const q = await (dateien.includes(n) ? eigen().catch(laden) : modelle === 'mittel' || modelle === 'bewuchs' && WUCHS.test(n) ? stufe('_leicht').catch(laden) : laden()); // die mittlere Stufe zeigt gröbere Flächen, hält aber auch im Zweikampf
    q.scene.traverse(m => { if (!m.isMesh) return; const a = m.material; m.material = m.name === 'glut' ? std({ color: 0x000000, emissive: a.emissive, emissiveIntensity: 1 }) : std({ map: a.map, metalness: HAUS.test(n) || WUCHS.test(n) ? 0 : 1 }); }); return q;
  }
  const faerbe = (m, farbe) => { if (m.metalness > .5) m.color.set(SEITE[farbe] ?? farbe); };

  // ---- Licht: Farbe im Licht und Farbe im Schatten, je Tag und Nacht ----
  const LICHT = lichter.map(f => new T.Color(f));
  function licht(n, { sc, hemi, sun }) { wert.value = n; sc.environment = null; sun.intensity = hemi.intensity = 1; sun.color.copy(LICHT[0]).lerp(LICHT[2], n); hemi.color.copy(LICHT[1]).lerp(LICHT[3], n); hemi.groundColor.setRGB(0, 0, 0); sc.background.copy(LICHT[4]); if (weich) sun.shadow.radius = weich; }

  /** Haken laut: grosser Treffer mit dem Zeichen des Stils. stufen macht ihn ruckelig, blass lässt ihn am Ende verblassen */
  const macheLaut = (treffer, { stufen = 0, blass = false } = {}) => async function laut(S, ort, waffe, dauer, gr = 1) {
    const o = new T.Sprite(new T.SpriteMaterial({ map: treffer, transparent: true, depthTest: false, depthWrite: false })); o.position.copy(ort); o.position.y -= .9; o.renderOrder = 7; S.add(o);
    await dauer(620, t => { const q = stufen ? Math.floor(t * stufen) / stufen : t; blende.value = Math.max(0, 1 - t * 3.2); o.scale.setScalar(2.5 * gr * (q < .2 ? .5 + q * 2.6 : 1.02) * (q > .72 ? Math.max(.01, (1 - q) / .28) : 1)); o.material.opacity = blass && t > .6 ? (1 - t) / .4 : 1; }); blende.value = 0; S.remove(o); o.material.dispose();
  };

  const stil = {
    ...(stufen && !spar && { stufen: stufen.length, stufe(n) { const vor = istSchlicht(); stufe = U.stufe.value = n; if (istSchlicht() !== vor) for (const m of schlichte) m.needsUpdate = true; ziel?.dispose(); neben?.dispose(); ziel = null; } }),
    kennung, seite: SEITE, male, lade, faerbe, eigene: n => Boolean(formen[n]) || dateien.includes(n), licht,
    grasStoff: () => std({ side: T.DoubleSide, roughness: .2, flatShading: false }), steinStoff: () => std({ flatShading: true }),
    raster: [0x000000, 0], betont: m => { m.defines = { VORN: 1 }; return m; },
    weg() { ziel?.dispose(); neben?.dispose(); erst?.dispose(); dann.dispose(); arten.dispose(); zonenBild?.dispose(); einfarbig.dispose(); for (const g of fertig.values()) g.isObject3D ? g.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }) : g.dispose(); quad.geometry.dispose(); },
  };
  return { zeit, wert, pkt, anker, blende, faktor, std, eigen, roh, bodenStoff, mitWeg, aufWeg, macheRuine, HEX, wahl, macheLaut, stil };
}
