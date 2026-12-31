// Grossansicht einer einzelnen Einheit, mit dem Finger drehbar.
import * as T from 'three';
import './altechips.js';
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js';
import { belebe } from './beleben.js';
import { winkel } from './abzeichen.js';
import { fassungen } from './modelle.js';

/** farbe: Farbe der Partei, macheStil: Grafikstil, null zeigt das gewohnte Aussehen */
export function macheVitrine(canvas, typ, { modelle, leicht, rang = 0, farbe = '#5aa0f2', feld = 'E', nacht = 0, macheStil = null, spar = false }) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  // Der Stil bekommt eine Karte aus einem Feld und zeichnet mit demselben Filter wie im Zweikampf
  const stil = macheStil?.({ R, W: 1, H: 1, S3: Math.sqrt(3), zelle: () => feld, gruen: true, leicht, spar }) ?? null;
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 60), dreh = new T.Group(); sc.add(dreh);
  const es = new T.Scene(); es.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;void main(){gl_FragColor=vec4(mix(vec3(.16,.12,.08),mix(vec3(.9,.7,.45),vec3(.4,.45,.5),smoothstep(0.,.7,v.y)),smoothstep(-.1,.1,v.y)),1.);}' })));
  const pm = new T.PMREMGenerator(R), umgebung = pm.fromScene(es).texture; pm.dispose(); sc.environment = umgebung; sc.environmentIntensity = .7;
  const sonne = new T.DirectionalLight(0xffe2b8, 3.4); sonne.position.set(3, 5, 3.5); sonne.castShadow = true; sonne.shadow.mapSize.set(1024, 1024); Object.assign(sonne.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 14 }); sonne.shadow.bias = -.0006; sonne.shadow.normalBias = .02;
  const kante = new T.DirectionalLight(0x9cc4ff, 1.3); kante.position.set(-3, 2.5, -4); sc.add(sonne, kante, new T.HemisphereLight(0xc4c0b8, 0x6a5238, .7));
  const boden = new T.Mesh(new T.CylinderGeometry(1.35, 1.42, .1, 6), new T.MeshStandardMaterial({ color: 0x6b5740, roughness: 1 })); boden.position.y = -.05; boden.receiveShadow = true; dreh.add(boden);
  if (stil) {
    const hemi = sc.children.find(o => o.isHemisphereLight), grund = new T.Mesh(new T.PlaneGeometry(90, 60), stil.duellBoden(feld)); kante.visible = false; sonne.shadow.radius = 1; Object.assign(sonne.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
    grund.rotation.x = -Math.PI / 2; grund.position.y = -.1; grund.receiveShadow = true; sc.add(grund); sc.background = new T.Color(); stil.himmel(sc, 1); stil.licht(nacht, { sc, hemi, sun: sonne });
    boden.material = stil.steinStoff(); boden.material.color.set(stil.sockel ?? 0xb8b0a8); stil.vitrine?.({ sc, dreh, boden, grund, sonne, hemi, cam });
  }
  if (rang) { // Wimpel mit den Winkeln, dreht sich mit dem Modell
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#2b2419'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ffc25a'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122); g.translate(64, 64); g.scale(1.9, 1.9); winkel(g, 0, 0, rang);
    const bild = new T.CanvasTexture(c); bild.colorSpace = T.SRGBColorSpace;
    const mast = new T.Mesh(new T.CylinderGeometry(.018, .022, 1.5, 8), new T.MeshStandardMaterial({ color: 0x8a8378, metalness: .7, roughness: .45 })); mast.position.set(-1.02, .75, .52); mast.castShadow = true;
    const tuch = new T.Mesh(new T.PlaneGeometry(.42, .42), new T.MeshStandardMaterial({ map: bild, side: T.DoubleSide, roughness: .9 })); tuch.position.set(-.79, 1.26, .52); dreh.add(mast, tuch);
  }
  let modell = null, anim = null, weg = false, w = -.65, hoch = .32, fern = 1, ruhe = 0;
  const setze = q => {
    if (weg) return; if (modell) dreh.remove(modell);
    if (stil) q.scene.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); stil.faerbe(m.material, farbe); } });
    const o = q.scene, b = new T.Box3().setFromObject(o), g = b.getSize(new T.Vector3()), m = b.getCenter(new T.Vector3()), f = 2.1 / Math.max(g.x, g.z, g.y * 1.15);
    o.scale.multiplyScalar(f); o.position.set(-m.x * f, -b.min.y * f, -m.z * f); o.traverse(x => { if (x.isMesh) { x.castShadow = x.name !== 'glut'; x.receiveShadow = true; } });
    modell = o; dreh.add(o); anim = belebe(typ, k => o.getObjectByName(k)); blick.y = g.y * f * .46;
  };
  const blick = new T.Vector3(0, .5, 0), lade = n => new GLTFLoader().loadAsync(`${modelle}${n}.glb`);
  const ladeStil = klein => stil.lade(typ, ...fassungen(modelle, stil.kennung, typ, klein));
  // Erst die leichte Fassung, damit sofort etwas zu sehen ist, dann die volle
  (async () => { if (stil) { setze(await ladeStil(leicht)); return; } if (leicht) setze(await lade(typ + '_leicht')); setze(await lade(typ)); })().catch(e => { if (!weg) console.warn('Modell fehlt', typ, e); });
  const F = new Map();
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); F.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointermove', e => {
    const o = F.get(e.pointerId); if (!o) return; ruhe = 3; const n = [e.clientX, e.clientY];
    if (F.size === 1) { w += (n[0] - o[0]) * .011; hoch = Math.min(1.35, Math.max(.05, hoch + (n[1] - o[1]) * .008)); }
    else { const a = [...F].find(([i]) => i !== e.pointerId)[1], l = p => Math.hypot(p[0] - a[0], p[1] - a[1]); fern = Math.min(1.3, Math.max(.45, fern * l(o) / Math.max(1, l(n)))); }
    F.set(e.pointerId, n);
  });
  for (const x of ['pointerup', 'pointercancel']) canvas.addEventListener(x, e => F.delete(e.pointerId));
  canvas.addEventListener('wheel', e => { e.preventDefault(); fern = Math.min(1.3, Math.max(.45, fern * (1 + e.deltaY * .001))); }, { passive: false });
  let lt = 0, br = 0, ho = 0;
  R.setAnimationLoop(ms => {
    const t = ms / 1000, d = Math.min(.1, t - lt); lt = t; if (F.size === 0 && (ruhe -= d) < 0) w += d * .35;
    const b = canvas.clientWidth, h = canvas.clientHeight; if (b !== br || h !== ho) { br = b; ho = h; R.setPixelRatio(stil?.punktdichte?.(devicePixelRatio) ?? Math.min(2, devicePixelRatio, stil && spar ? 1 : 2)); R.setSize(b, h, false); cam.aspect = b / h; cam.updateProjectionMatrix(); }
    anim?.(t); dreh.rotation.y = w; const a = 5.4 * fern * Math.max(1, 1.15 / cam.aspect); cam.position.set(0, blick.y + a * Math.sin(hoch), a * Math.cos(hoch)); cam.lookAt(blick);
    if (stil) stil.male(sc, cam, 0, 0, b, h, { x: 0, y: 0, dx: 0, dy: 0, seite: 0 }); else R.render(sc, cam);
  });
  return { weg() { weg = true; R.setAnimationLoop(null); sc.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose(); o.material.dispose?.(); }); umgebung.dispose(); stil?.weg(); R.dispose(); R.forceContextLoss(); } };
}
