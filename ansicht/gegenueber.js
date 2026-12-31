// Gegenüberstellung: Schütze und Ziel gross auf geteiltem Bildschirm, als Trupp aus bis zu fünf Figuren.
// Benutzt den Renderer der Karte mit, damit auf dem Handy kein zweiter 3D-Kontext nötig ist.
import { tx } from '../app/sprache.js';
import * as T from 'three';
import { stilland } from './stilland.js';
import { schussKlang, trefferKlang, endeKlang } from './klang.js';
import { belebe } from './beleben.js';

const HP = Math.PI / 2;
/** Ein Fünftel der Lebenspunkte je Figur, aufgerundet: Wer noch lebt, zeigt mindestens eine. */
export const figuren = (lp, einzeln = false) => (einzeln ? Math.min(1, Math.ceil(lp / 100)) : Math.ceil(Math.max(0, lp) / 20));
const PLATZ = [[1, .1], [-.15, 1.75], [-.3, -1.65], [-1.75, .55], [-2.1, -1.3]]; // vorn zuerst, Blick nach +x
const BODEN = { E: 'gras', W: 'gras', H: 'erde', G: 'fels', S: 'sand', V: 'seuche', R: 'fels', P: 'fels', T: 'fels', '~': 'erde', M: 'erde', A: 'sand', N: 'sand', K: 'erde' };
const GEBAEUDE = { hq: ['bunker', .42], labor: ['ruine', .45], fabrik: ['fabrik', .5], mine: ['mine', .5], bunker: ['stellung', .5], zentrum: ['zentrum', .5], ruestungswerk: ['ruestungswerk', .5], kernschmiede: ['kernschmiede', .5], mutterbaum: ['mutterbaum', .5], festung: ['festung', .5] };
/** Wasser im Stil „Heute“: Wellen mit hellen Kämmen, nahtlos. Die Erdtextur der Karte war dafür zu dunkel, das Meer sah schwarz aus */
function wellenbild(n = 256) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), B = g.createImageData(n, n), w = Math.PI * 2 / n, cl = v => Math.max(0, Math.min(1, v));
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const u = x * w, v = y * w, h = Math.sin(v * 5 + 1.1 * Math.sin(u * 2) + .6 * Math.sin(u * 5 + 1)) * .5 + Math.sin(v * 9 - u * 2 + 1.3 * Math.sin(u * 3 + 2)) * .3 + Math.sin(v * 14 + u * 5 + Math.sin(u * 7)) * .2, k = cl((h - .6) * 3), t = .66 + .11 * h;
    B.data[i] = 255 * cl(t + k * .2); B.data[i + 1] = 255 * cl(t + k * .18); B.data[i + 2] = 255 * cl(t + .03 + k * .15); B.data[i + 3] = 255;
  }
  g.putImageData(B, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
const EINZELN = new Set(['herz', 'landkreuzer', 'schreiter', 'urbaum']); // stehen allein statt als Trupp

export function macheGegenueber({ R, eltern, umgebung, texturen, lader, dauer, wolke, blitz, truemmer, ton, groesse, schwebt, gruen, leicht, stil = null }) {
  const stoff = (was, normal, wert) => stil?.stoff?.(was, normal, wert) ?? normal;
  const haelfte = i => {
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .5, 90), dir = i ? -1 : 1;
    sc.background = new T.Color(); sc.fog = new T.Fog(0, 14, 46); sc.environment = umgebung;
    const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(leicht ? 512 : 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 }); sc.add(hemi, sun);
    const boden = new T.Mesh(new T.PlaneGeometry(90, 60), new T.MeshStandardMaterial({ roughness: 1 })); boden.rotation.x = -HP; boden.receiveShadow = true; sc.add(boden); stil?.himmel(sc, dir);
    const schild = document.createElement('div'); schild.className = 'gegner'; schild.innerHTML = '<b></b><span></span><i><u></u></i><em></em>';
    return { sc, cam, dir, hemi, sun, boden, schild, kulisse: null, art: '', L: [], u: null, glut: [], stoff: new Map() };
  };
  // Eigene Materialien je Hälfte: Mit geteilten fehlten über OpenGL (NVIDIA, Linux) öfter einzelne Bäume für ein Bild. Über Vulkan nie.
  const eigen = (h, m) => { if (!h.stoff.has(m)) h.stoff.set(m, m.clone()); return h.stoff.get(m); };
  let S = null, an = false, paar = '', nachtwert = 0;
  const wechsel = document.createElement('div'); wechsel.className = 'gegenueber'; wechsel.hidden = true; eltern.append(wechsel);

  function licht(h) {
    const n = nachtwert, m = (a, b) => new T.Color(a).lerp(new T.Color(b), n), l = (a, b) => a + (b - a) * n;
    h.sc.background.copy(m(0xc9ab80, 0x141b28)); h.sc.fog.color.copy(h.sc.background); h.sun.color.copy(m(0xffd9a4, 0x9db8f0)); h.sun.intensity = l(4.4, 2.4); h.sun.position.set(l(-9, 8), l(13, 14), 9);
    h.hemi.color.copy(m(0xc4c0b8, 0x6a86b8)); h.hemi.groundColor.copy(m(0x6a5238, 0x1c1814)); h.hemi.intensity = l(1.6, 1.7); h.sc.environmentIntensity = l(.55, .16);
    for (const g of h.glut) g.emissiveIntensity = .9 + n * 2.2;
    stil?.licht(n, h);
  }
  /** Boden und Hintergrund passend zum Feld, auf dem die Einheit steht. */
  function kulisse(h, feld, bau) {
    const art = feld + (bau ?? ''); if (h.art === art) return; h.art = art; if (h.kulisse) h.sc.remove(h.kulisse);
    const k = h.kulisse = new T.Group(); h.sc.add(k);
    const nass = !stil && (feld === 'M' || feld === '~'), t = nass ? wellenbild() : texturen['t_' + BODEN[feld]].value.clone(); if (nass) t.repeat.set(11, 13); else t.repeat.set(24, 16); t.needsUpdate = true; h.boden.material.map?.dispose(); h.boden.material.map = t; h.boden.material.needsUpdate = true;
    h.boden.material.color.set(feld === 'M' ? 0x3a7694 : feld === '~' ? 0x64948c : gruen && BODEN[feld] === 'gras' ? 0x86c070 : feld === 'V' ? 0xffffff : 0xe0d6c4); if (stil) h.boden.material = stil.duellBoden(stilland(feld), h.boden);
    let sd = 11 + art.charCodeAt(0) * 7 + h.dir; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    // Der Stamm liegt quer: Mit dem Ende zur Kamera sieht er aus wie ein stacheliges Tier.
    const stelle = (n, x, z, s) => lader(n, true).then(q => { const o = q.scene.clone(); o.position.set(x, -.05, z); o.rotation.y = n === 'stamm' ? (rn() - .5) * .7 : rn() * 6.3; o.scale.setScalar(s); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.material = eigen(h, m.material); } }); k.add(o); return o; }).catch(() => {});
    const reihe = (namen, zahl, von, bis, s) => { for (let i = 0; i < zahl; i++) stelle(namen[rn() * namen.length | 0], (rn() - .5) * 26, von + (bis - von) * rn(), s * (.75 + rn() * .5)); };
    if (feld !== 'M') reihe(['fels', 'felsnadel', 'felsplatte'], feld === 'G' ? 9 : 4, feld === 'G' ? -6 : -15, -22, feld === 'G' ? .55 : .8);
    if (!'S~RPTMAN'.includes(feld)) {
      // Je Seite überwiegt eine Baumart, dazu etwas Unterholz
      const art = (gruen ? [['laubbaum', 'laubbaum2'], ['laubbaum', 'laubbaum2', 'kiefer']] : [['kiefer', 'kiefer2'], ['kiefer2', 'laubbaum2', 'totbaum']])[rn() * 2 | 0]; reihe(art, feld === 'W' ? 17 : 5, feld === 'W' ? -4 : -8, -17, .5);
      reihe([gruen ? 'busch' : 'trockenbusch'], 4, -3.5, -9, .45); if (feld === 'W') reihe(['stamm'], 1, -4.5, -7, .5);
    }
    if (feld === 'S') reihe(['trockenbusch', 'felsplatte'], 4, -4, -12, .4);
    if ('RPT'.includes(feld)) reihe(['ruine'], feld === 'R' ? 7 : 4, feld === 'R' ? -4.5 : -7, -15, .42);
    if (feld === 'V') reihe(['pilze'], 9, -3.5, -11, .4);
    if (GEBAEUDE[bau]) stelle(GEBAEUDE[bau][0], -h.dir * 2.5, -7, GEBAEUDE[bau][1]).then(o => { if (o) o.rotation.y = -HP; });
  }
  function leere(h) { for (const f of h.L) h.sc.remove(f.g); for (const g of h.glut) g.dispose(); h.L = []; h.glut = []; }
  async function trupp(h, wer) {
    leere(h); h.u = wer; const q = await lader(wer.typ), einzeln = EINZELN.has(wer.typ), n = figuren(wer.lp, einzeln), hoch = (schwebt[wer.typ] ?? 0) - (wer.tief ? .2 : 0); // getaucht schauen nur Turm und Sehrohr heraus
    for (let i = 0; i < n; i++) {
      const g = new T.Group(), o = q.scene.clone(), [x, z] = PLATZ[i]; o.scale.setScalar((groesse[wer.typ] ?? .21) * (einzeln ? 1.6 : 1.05));
      o.traverse(m => { if (!m.isMesh) return; m.castShadow = m.name !== 'glut'; m.receiveShadow = true; if (m.name === 'glut') { m.material = m.material.clone(); h.glut.push(m.material); } else { m.material = eigen(h, m.material); stil?.faerbe(m.material, wer.farbe); } });
      g.add(o); g.rotation.y = h.dir > 0 ? 0 : Math.PI; g.position.set((einzeln ? 0 : x) * h.dir, hoch, einzeln ? 0 : z); h.sc.add(g);
      h.L.push({ g, x: g.position.x, y: hoch, z: g.position.z, anim: belebe(wer.typ, k => o.getObjectByName(k), i * 1.7) });
    }
    licht(h);
  }
  function beschrifte(h) {
    const [n, r, b, f] = h.schild.children, u = h.u; h.schild.style.setProperty('--seite', u.farbe);
    n.textContent = u.name; r.textContent = tx`${u.lp} LP`; b.firstChild.style.width = `${u.lp}%`; f.textContent = u.zusatz; stil?.tafel?.(h.schild, u);
  }
  const schlaf = ms => dauer(ms, () => {});
  const stirb = (h, f) => {
    const p = new T.Vector3(f.x, .6 + f.y, f.z); h.sc.remove(f.g); h.L.splice(h.L.indexOf(f), 1); blitz(p, 3, 240, h.sc); truemmer(p, h.sc);
    for (let i = 0; i < 4; i++) wolke(p.clone().add(new T.Vector3(Math.random() - .5, Math.random() * .6, Math.random() - .5)), i < 2 ? 0xff8a30 : 0x3a342e, 1.8 + Math.random(), 500 + i * 220, i < 2, h.sc);
  };

  /**
   * Zeigt einen Beschuss. a und b beschreiben Schütze und Ziel (id, typ, seite, lp, feld, bau, name, zusatz, farbe),
   * lpNeu die Lebenspunkte des Ziels danach. Bleibt offen, wenn dieselben beiden gleich weitermachen.
   */
  async function zeige(a, b, waffe, lpNeu, { nacht, bleibt, getroffen }) {
    S ??= [haelfte(0), haelfte(1)]; nachtwert = nacht;
    const [links, rechts] = a.seite === 'B' ? [b, a] : [a, b], p = links.id + ',' + rechts.id, neu = !an || paar !== p;
    if (neu) {
      await Promise.all([[S[0], links], [S[1], rechts]].map(([h, u]) => { kulisse(h, u.feld, u.bau); return trupp(h, u); }));
      wechsel.replaceChildren(S[0].schild, S[1].schild); paar = p; an = true; wechsel.hidden = false;
    } else { S[0].u = links; S[1].u = rechts; }
    S.forEach(beschrifte);
    const s = a.seite === 'B' ? S[1] : S[0], z = s === S[0] ? S[1] : S[0];
    s.schild.classList.add('schuetze'); z.schild.classList.remove('schuetze');
    if (neu) await dauer(600, t => { const w = (1 - t) ** 3 * 5; for (const h of S) for (const f of h.L) f.g.position.x = f.x - h.dir * w; });
    await schlaf(neu ? 450 : 250);

    const bogen = waffe === 'rakete' || waffe === 'sporen', pflanze = waffe === 'dorn' || waffe === 'sporen', torpedo = waffe === 'torpedo', je = waffe === 'mg' ? 4 : 1;
    const farbe = { strahl: 0xff5038, dorn: 0xc8f060, sporen: 0xe080e8 }[waffe] ?? 0xffd070, flug = bogen ? 420 : torpedo ? 640 : 200;
    const geschoss = async (h, von, nach) => {
      const m = new T.Mesh(new T.CylinderGeometry(.05, .05, waffe === 'strahl' ? 1.6 : bogen ? .6 : .5, 6), stoff('geschoss', new T.MeshBasicMaterial({ color: farbe, toneMapped: false, fog: false }), waffe)); h.sc.add(m); let rauch = 0;
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), nach.clone().sub(von).normalize());
      await dauer(flug, t => { m.position.lerpVectors(von, nach, t); if (torpedo && t > rauch) { rauch += .08; wolke(m.position.clone(), 0xe6f2f2, .5, 750, false, h.sc); } if (bogen && t > rauch) { rauch += .16; wolke(m.position.clone(), waffe === 'sporen' ? 0xb070c0 : 0xb8b0a4, .7, 650, false, h.sc); } });
      h.sc.remove(m); m.geometry.dispose(); m.material.dispose();
    };
    const feuer = async (f, i) => {
      await schlaf(1 + i * 110);
      for (let j = 0; j < je; j++) {
        const von = new T.Vector3(f.x + s.dir * .85, .75 + f.y, f.z); if (torpedo) von.y = .14; if (!pflanze && !torpedo) blitz(von, waffe === 'mg' ? .7 : 1.5, 140, s.sc);
        geschoss(s, von, new T.Vector3(f.x + s.dir * 11, torpedo ? .14 : bogen ? 8 : .75 + f.y * .6, f.z));
        dauer(200, t => { f.g.position.x = f.x - s.dir * .14 * Math.sin(t * Math.PI); }); await schlaf(75);
      }
    };
    ton('schuss', schussKlang(a.typ, waffe)); const salve = Promise.all([...s.L].map(feuer)); await schlaf(bogen ? 420 : torpedo ? 560 : 240);
    const ziele = [...z.L], schuesse = Math.max(3, s.L.length * (waffe === 'mg' ? 2 : 1));
    if (ziele.length) await Promise.all(Array.from({ length: schuesse }, async (_, i) => {
      await schlaf(1 + i * 90); const f = ziele[i % ziele.length], q = new T.Vector3(f.x + z.dir * .3, .55 + f.y, f.z + (Math.random() - .5) * .5);
      await geschoss(z, new T.Vector3(f.x + z.dir * 11, torpedo ? .14 : bogen ? 8 : .8 + f.y * .6, f.z), torpedo ? q.clone().setY(.14) : q); if (torpedo) for (let k = 0; k < 3; k++) wolke(q.clone().setY(.4 + k * .7), 0xe6f2f2, 1.6 - k * .3, 750 + k * 130, false, z.sc); blitz(q, waffe === 'mg' ? .9 : 1.9, 190, z.sc); wolke(q, 0x4a4038, 1.3, 800, false, z.sc);
    }));
    stil?.laut(z.sc, new T.Vector3(z.dir * -.6, 2.6, 1), schussKlang(a.typ, waffe), dauer, 1.1);
    ton(trefferKlang(b.typ)); z.u.lp = lpNeu; beschrifte(z); getroffen();
    z.schild.classList.remove('treffer'); void z.schild.offsetWidth; z.schild.classList.add('treffer');
    const tot = [...z.L].slice(figuren(lpNeu, EINZELN.has(b.typ))); if (tot.length) ton(endeKlang(b.typ));
    for (const f of tot.reverse()) { stirb(z, f); await schlaf(130); }
    await dauer(380, t => { for (const f of z.L) f.g.position.z = f.z + Math.sin(t * 40) * .07 * (1 - t); });
    await salve; await schlaf(bleibt ? 350 : 850);
    if (!bleibt) schluss();
  }
  function schluss() { if (!S) return; an = false; paar = ''; wechsel.hidden = true; S.forEach(h => { h.schild.classList.remove('treffer', 'schuetze'); leere(h); }); }

  /** Zeichnet beide Hälften: nebeneinander, im Hochformat übereinander. raender: Platz für Kopf- und Fussleiste. */
  function zeichne(t, breite, hoehe, { oben, unten }) {
    const h = Math.max(80, hoehe - oben - unten), quer = breite > h * 1.15, w = quer ? breite / 2 : breite, k = quer ? h : h / 2; wechsel.style.inset = `${oben}px 0 ${unten}px`; wechsel.classList.toggle('quer', quer);
    R.setScissorTest(true);
    S.forEach((s, i) => {
      for (const f of s.L) f.anim?.(t);
      const c = s.cam, a = w / k, d = Math.max(7.6, 11.2 / a); c.aspect = a; c.updateProjectionMatrix(); c.position.set(s.dir * d * .42, 1.1 + d * .19, d * .9); c.lookAt(-s.dir * .4, 1.05 + (s.u?.typ in schwebt ? .5 : 0), 0);
      const x = quer ? i * w : 0, y = quer ? unten : unten + (i ? k : 0); 
      if (stil) { // schräge Trennung: jede Hälfte reicht etwas über die Mitte
        const ue = Math.min(w, k) * .07, nx = quer ? 1 : .07, ny = quer ? .07 : 1, l = Math.hypot(nx, ny); R.shadowMap.needsUpdate = true; s.cam.aspect = quer ? (w + ue) / k : w / (k + ue); s.cam.updateProjectionMatrix();
        stil.male(s.sc, c, quer && i ? x - ue : x, !quer && i ? y - ue : y, quer ? w + ue : w, quer ? k : k + ue, { x: quer ? w : w / 2, y: quer ? unten + k / 2 : unten + k, dx: nx / l, dy: ny / l, seite: i ? 1 : -1 }); return;
      }
      R.setViewport(x, y, w, k); R.setScissor(x, y, w, k); R.shadowMap.needsUpdate = true; R.render(s.sc, c);
    });
    R.setScissorTest(false); R.setViewport(0, 0, breite, hoehe);
  }
  return { zeige, schluss, zeichne, get an() { return an; }, weg() { schluss(); wechsel.remove(); } };
}
