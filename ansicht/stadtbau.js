// Große Ruinen als Netz: baut den Plan aus ruinen.js und blendet aus, was gerade die Sicht auf ein Feld versperrt.
import * as T from 'three';
import { bauteile, ruinenPlan, ersetzt, stadtteile, verdeckt, SCHNITT } from './ruinen.js';

const FORM = {
  quader: () => new T.BoxGeometry(1, 1, 1).translate(0, .5, 0),
  rohr: n => new T.CylinderGeometry(.5, .5, 1, n).translate(0, .5, 0),
  spitze: () => new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0),
  pult: () => { const g = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), v = g.attributes.position; for (let i = 0; i < v.count; i++) if (v.getX(i) > 0) v.setY(i, 0); return g; },
};

/** Woraus ein Bauteil ist, für die Grafikstile: 0 Putz oder Beton, 1 Ziegel, 2 Rost, 3 dunkles Inneres, 4 gelber Stahl des Krans, 5 grauer Stahl und Dachblech */
export const stoffArt = ([h, s, l]) => (l < .13 ? 3 : s > .5 ? 4 : h > .04 && h < .07 && s >= .3 ? 2 : s >= .3 ? 1 : h > .5 && (l < .23 || s === .06) ? 5 : 0);

/**
 * Liefert null ohne Ruinen, sonst { netz, plan, frei, viertel, sicht(punkte, kamera), schritt(dt) }.
 * bau: Haken ruine eines Grafikstils, null ohne Stil. kleide(netz, haeuser, fort) setzt die Stoffe, darf sein: ausrichten(p) dreht einen
 * Bauplatz, netz(haeuser) baut eine eigene Form.
 */
export function macheStadt(zustand, { mx, mz, boden, textur, leicht, bau = null }) {
  const plan = ruinenPlan(zustand).map(bau?.ausrichten ?? (p => p)); if (!plan.length) return null;
  const S3 = Math.sqrt(3), vx = mx * S3, vz = mz * 1.5, form = {}, pos = [], nor = [], uv = [], col = [], haus = [], fuss = [], art = [], seite = [];
  for (const n of Object.keys(FORM)) { const g = FORM[n](leicht ? 8 : 14); form[n] = g.index ? g.toNonIndexed() : g; form[n].computeVertexNormals(); }
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(), w = new T.Vector3(), k = new T.Vector3(), f = new T.Color();
  const haeuser = plan.map((p, i) => {
    const x0 = p.x - vx, z0 = p.z - vz, y0 = Math.min(...[[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]].map(q => boden(x0 + q[0], z0 + q[1]))) - .02;
    const teile = bauteile(p).filter(t => !(leicht && t.klein)).map(t => ({ ...t, x: t.x - vx, z: t.z - vz, y: t.y + y0 }));
    if (!bau?.netz) for (const t of teile) {
      M.compose(v.set(t.x, t.y, t.z), Q.setFromEuler(E.set(t.kipp[0], t.dreh, t.kipp[1])), k.set(t.b, t.h, t.t)); f.setHSL(...t.farbe);
      const P = form[t.form].attributes.position, N = form[t.form].attributes.normal, B = form[t.form].attributes.uv, a = stoffArt(t.farbe);
      for (let j = 0; j < P.count; j++) {
        v.fromBufferAttribute(P, j); w.fromBufferAttribute(N, j); const ax = Math.abs(w.x), ay = Math.abs(w.y), az = Math.abs(w.z);
        // Textur in Weltmaß: Ziegelfugen und Flecken sind auf jedem Bauteil gleich groß
        uv.push(ay > .8 || az >= ax ? v.x * t.b : v.z * t.t, ay > .8 ? v.z * t.t : v.y * t.h + t.y - y0);
        w.divide(k).normalize().applyQuaternion(Q); v.applyMatrix4(M); pos.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z); col.push(f.r, f.g, f.b); haus.push(i); fuss.push(y0); if (bau) { art.push(a); seite.push(B.getX(j), B.getY(j)); }
      }
    }
    return { teile, y0, x: x0, z: z0, weg: 0, soll: 0 };
  });
  for (const g of Object.values(form)) g.dispose();
  const g = bau?.netz?.(haeuser) ?? new T.BufferGeometry(); if (pos.length) for (const [n, a, b] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3], ['haus', haus, 1], ['fuss', fuss, 1], ...(bau ? [['art', art, 1], ['seite', seite, 2]] : [])]) g.setAttribute(n, new T.Float32BufferAttribute(a, b));
  const fort = { value: new Float32Array(plan.length) }, m = bau ? null : new T.MeshStandardMaterial({ vertexColors: true, map: textur, roughness: .96, side: T.FrontSide });
  if (m) m.onBeforeCompile = s => {
    s.uniforms.fort = fort;
    s.vertexShader = `attribute float haus,fuss;uniform float fort[${plan.length}];varying float vWeg,vHoch;varying vec2 vU;varying vec3 vO;\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeg=fort[int(haus+.5)];vHoch=position.y-fuss;vU=uv;vO=normal;');
    s.fragmentShader = 'varying float vWeg,vHoch;varying vec2 vU;varying vec3 vO;\n' + s.fragmentShader
      // Ausblenden als festes Punktmuster: braucht keine Sortierung und keinen zweiten Durchgang
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(vWeg>.01&&vHoch>${SCHNITT.toFixed(2)}){vec2 q=mod(floor(gl_FragCoord.xy/2.),4.);float r=mod(q.x*5.+q.y*7.+floor(q.y/2.)*3.,16.)/16.;if(r<vWeg*.9)discard;}`)
      .replace('#include <map_fragment>', `float mt=dot(texture2D(map,vU*1.1+vO.xz*.37).rgb,vec3(.33)),gr=dot(texture2D(map,vec2(vU.x*2.3,vU.y*.35)+vO.zx).rgb,vec3(.33));
        diffuseColor.rgb*=(.5+mt*2.4)*mix(.6,1.,smoothstep(0.,.4,vHoch))*mix(1.,.62,smoothstep(.16,.32,gr)*step(abs(vO.y),.5));
        if(vColor.r>vColor.g*1.58&&vColor.r<vColor.g*4.&&abs(vO.y)<.5){vec2 zi=vU/vec2(.13,.062);zi.x+=.5*mod(floor(zi.y),2.);vec2 fu=abs(fract(zi)-.5);diffuseColor.rgb*=mix(1.12,.55,max(smoothstep(.36,.46,fu.y),smoothstep(.42,.48,fu.x)));}`);
  };
  const netz = new T.Mesh(g, m); netz.castShadow = netz.receiveShadow = true; g.computeBoundingSphere(); bau?.kleide(netz, haeuser, fort);
  return {
    netz, plan, frei: ersetzt(plan), viertel: stadtteile(zustand).viertel, weg: i => haeuser[i].soll,
    /** punkte: [[x, z], …] Feldmitten, die man sehen muss; kamera: [x, y, z]. Verdeckende Gebäude werden durchscheinend. */
    sicht(punkte, kamera) { for (const h of haeuser) h.soll = punkte.some(q => Math.hypot(q[0] - h.x, q[1] - h.z) < 4.5 && verdeckt(h.teile, q, kamera, boden(...q))) ? 1 : 0; },
    /** Übergang in etwa einem Viertel einer Sekunde. Liefert true, solange sich etwas ändert */
    schritt(dt) { let neu = false; haeuser.forEach((h, i) => { if (h.weg !== h.soll) neu = true, fort.value[i] = h.weg = h.soll > h.weg ? Math.min(1, h.weg + dt * 4) : Math.max(0, h.weg - dt * 4); }); return neu; },
  };
}
