// Einschläge der Weltraumwaffen auf der Karte: jede Waffe hat ihren eigenen Ablauf, damit man sie auch ohne Film unterscheidet.
import * as T from 'three';

/** Farbe der betroffenen Felder je Waffe. Ohne Waffe: angekündigter Schlag aus einem älteren Spielstand. */
export const SCHLAGFARBE = { staebe: '#f2f7ff', laser: '#ff3b30', komet: '#a6ff3c', undefined: '#ff7050' };

/** felder sind immer [{ x, y, w }] mit w als Schaden. */
export function macheWeltraum({ sc, stil, pos, bodenY, dauer, ton, blitz, truemmer, wolke }) {
  const ort = (x, y, hoch = 0) => { const [a, b] = pos(x, y); return new T.Vector3(a, bodenY(a, b) + hoch, b); };
  const stoff = (color, opacity = 1) => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false }); stil?.betont?.(m); return m; };
  const weg = (...L) => { for (const m of L) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } };

  /** Wolframstäbe: fünf glühende Stäbe fallen nacheinander, die Kette läuft über die Karte. */
  async function staebe(felder) {
    ton('orbital');
    const stab = async ({ x, y }, i) => {
      await dauer(1 + i * 230, () => {});
      const o = ort(x, y), m = new T.Mesh(new T.CylinderGeometry(.09, .02, 2.6, 8), stoff(0xfff0d0)), spur = new T.Mesh(new T.CylinderGeometry(.2, .05, 9, 8, 1, true), stoff(0xffa040, .45)); sc.add(m, spur);
      await dauer(260, t => { const h = 16 * (1 - t * t); m.position.set(o.x, o.y + 1.3 + h, o.z); spur.position.set(o.x, o.y + 5.5 + h, o.z); });
      ton(i % 2 ? 'treffer' : 'explosion'); const p = o.clone().setY(o.y + .45); blitz(p, 3.2, 260); truemmer(p); truemmer(p);
      for (let k = 0; k < 4; k++) wolke(p.clone().setY(p.y + k * .7), 0x6a5a48, 1.9 - k * .25, 1300 + k * 150); // schmale, hohe Staubsäule
      await dauer(320, t => { m.position.y = o.y + 1.1 - t * .9; m.material.opacity = 1 - t; spur.material.opacity = .45 * (1 - t); }); weg(m, spur);
    };
    await Promise.all(felder.map(stab)); await dauer(300, () => {});
  }

  /** Orbitallaser: ein breiter Strahl steht über dem Ziel, das Feuer läuft in Ringen nach außen. */
  async function laser(q, felder, abstand) {
    const o = ort(q.x, q.y), eigen = stil?.orbital?.(sc, o.clone()), strahl = new T.Group();
    const lagen = eigen ? [] : [[.18, 0xffffff, .9], [.42, 0xffc070, .35], [.8, 0xff7038, .18]].map(([radius, color, opacity]) => { const m = new T.Mesh(new T.CylinderGeometry(radius, radius, 40, 24, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false })); m.userData.voll = opacity; strahl.add(m); return m; });
    strahl.position.set(o.x, 20, o.z); sc.add(strahl);
    ton('orbital'); await dauer(500, t => { strahl.scale.set(.2 + t * 1.6, 1, .2 + t * 1.6); eigen?.auf(t); });
    for (const r of [0, 1, 2]) {
      if (!r) ton('explosion');
      for (const f of felder) if (abstand(q.x, q.y, f.x, f.y) === r) { const p = ort(f.x, f.y); p.y = .5; if (r < 2) { blitz(p, 4, 300); truemmer(p); } wolke(p, 0x3a342e, 2.8, 1600); }
      await dauer(180, () => {});
    }
    await dauer(350, t => { for (const m of lagen) m.material.opacity = m.userData.voll * (1 - t); eigen?.ab(t); });
    sc.remove(strahl); eigen?.weg(); for (const m of lagen) weg(m);
  }

  /** Leuchtende Sporen stieben auseinander und sinken. Eigene Körper, weil jeder Stil die Farbe seiner Wolken selbst bestimmt. */
  async function sporen(p, zahl, weit, ms) {
    const m = new T.InstancedMesh(new T.IcosahedronGeometry(.1, 0), stoff(0x9bea2c, .95), zahl), D = new T.Object3D(); m.frustumCulled = false; m.renderOrder = 7; sc.add(m);
    const L = Array.from({ length: zahl }, (_, i) => ({ w: i * 2.4, r: weit * Math.sqrt((i + .5) / zahl), h: 1.2 + i * 7 % 10 * .16, g: .7 + i * 3 % 7 * .14 }));
    await dauer(ms, t => { const u = 1 - (1 - t) ** 3; L.forEach((f, i) => { D.position.set(p.x + Math.cos(f.w) * f.r * u, p.y + f.h * Math.sin(Math.min(1, t * 1.15) * Math.PI) + .1, p.z + Math.sin(f.w) * f.r * u); D.scale.setScalar(f.g * (1 - t * t * .6)); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.instanceMatrix.needsUpdate = true; m.material.opacity = .95 * (1 - t ** 4); });
    weg(m);
  }

  /** Saatkomet: ein grün glühender Samen stürzt schräg herab, eine grüne Welle trägt die Saat auf die Nachbarfelder. */
  async function komet(q, felder) {
    const o = ort(q.x, q.y, .4), kern = new T.Mesh(new T.IcosahedronGeometry(.42, 1), stoff(0x3f5a24)), schein = new T.Mesh(new T.IcosahedronGeometry(.62, 1), stoff(0xc6ea4a, .4)); kern.scale.set(.8, 1.5, .8); sc.add(kern, schein); ton('satellit');
    const von = new T.Vector3(-7, 13, -5), richtung = von.clone().normalize(); kern.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), richtung); let rauch = 0;
    await dauer(950, t => { const p = o.clone().addScaledVector(von, 1 - t ** 1.6); kern.position.copy(p); schein.position.copy(p); schein.scale.setScalar(1 + Math.sin(t * 30) * .12); if (t > rauch) { rauch += .06; sporen(p.clone().addScaledVector(richtung, .6), 7, .35, 700); } });
    weg(kern, schein); ton('explosion'); ton('schuss', 'sporen'); wolke(o, 0xe8ffa0, 4.2, 420, true); truemmer(o); sporen(o, 90, 2.6, 1900);
    const welle = new T.Mesh(new T.RingGeometry(.82, 1, 48).rotateX(-Math.PI / 2), stoff(0xc6ea4a, .9)); welle.position.copy(o); welle.renderOrder = 4; sc.add(welle);
    const rest = felder.filter(f => f.x !== q.x || f.y !== q.y); let da = false;
    await dauer(700, t => { welle.scale.setScalar(.3 + t * 2.7); welle.material.opacity = .9 * (1 - t * t); if (t > .45 && !da) { da = true; for (const f of rest) sporen(ort(f.x, f.y, .1), 26, .85, 1700); } });
    weg(welle); await dauer(500, () => {});
  }

  return { staebe, laser, komet };
}
