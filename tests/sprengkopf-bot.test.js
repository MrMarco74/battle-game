// Der Computergegner und der Sprengkopf: Er kann alles, was der Spieler kann, und weiß nicht mehr als seine Seite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { abstand } from '../regeln/hex.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R), BREIT = 20, HOCH = 9, STUFEN = ['leicht', 'mittel', 'schwer'];

/** Festung ganz rechts, unser Hauptquartier ganz links. einheiten: [typ, seite, x, y] */
function stand(einheiten, { phase = 1, q = {}, nebel = false, kopf = { x: 10, y: 4 } } = {}) {
  const z = R.neuePartie({ breite: BREIT, hoehe: HOCH, material: 0, gelaende: Array(HOCH).fill('E'.repeat(BREIT)), ausbau: true, sprengkopf: kopf, ziel: { art: 'sprengkopf', seite: 'A', runde: 30 },
    gebaeude: [{ art: 'hq', seite: 'A', x: 0, y: 4 }, { art: 'festung', seite: 'B', x: 19, y: 4 }], einheiten: einheiten.map(([typ, seite, x, y]) => ({ typ, seite, x, y })) }, 'probe', { nebel });
  Object.assign(z.sprengkopf, q); return Object.assign(z, { phase });
}
const plan = (z, stufe = 'mittel') => B.planeZug(z, stufe, 7), hat = (L, art, id) => L.some(b => b.art === art && b.id === id);
const LAEUFT = seite => ({ stand: 2, seite, rest: 3 });

test('Er nimmt den Sprengkopf auf, auf beiden Seiten', () => {
  for (const stufe of ['mittel', 'schwer']) {
    assert.ok(hat(plan(stand([['depot', 'A', 9, 4], ['panzer', 'A', 8, 4], ['spinne', 'B', 19, 0]]), stufe), 'aufnehmen', 1), `A ${stufe}`);
    assert.ok(hat(plan(stand([['berger', 'B', 11, 4], ['jaeger', 'B', 12, 4], ['sturm', 'A', 0, 0]], { phase: 2 }), stufe), 'aufnehmen', 1), `B ${stufe}`);
  }
});
test('Er bringt ihn hin, macht ihn scharf und zündet, auf beiden Seiten', () => {
  for (const [seite, grund, L] of [['A', 'festung', [['depot', 'A', 9, 4], ['pionier', 'A', 9, 5], ['panzer', 'A', 8, 4], ['spinne', 'B', 19, 0]]], ['B', 'lager', [['berger', 'B', 11, 4], ['berger', 'B', 11, 5], ['jaeger', 'B', 12, 4], ['jaeger', 'B', 12, 3], ['jaeger', 'B', 12, 5], ['jaeger', 'B', 13, 4], ['panzer', 'A', 0, 4]]]]) for (const stufe of STUFEN) { // Nur eine Seite handelt
    let z = stand(L); const arten = new Set();
    for (let n = 0; n < 56 && !z.sieger; n++) {
      const r = R.loeseAuf(z, R.ziehende(z) === seite ? plan(z, stufe) : [], []); r.ereignisse.forEach(e => arten.add(e.art)); z = r.zustand;
    }
    assert.deepEqual([z.sieger, z.grund], [seite, grund], stufe); for (const a of ['aufgenommen', 'abgesetzt', 'geschaerft', 'zuendung']) assert.ok(arten.has(a), `${stufe}: ${a}`);
  }
});
test('Er entschärft einen laufenden Zünder, wenn er danebensteht, und läuft hin, wenn er es noch schafft', () => {
  const vor = { q: LAEUFT('A'), kopf: { x: 15, y: 4 }, phase: 2 };
  assert.ok(hat(plan(stand([['greifer', 'B', 16, 4], ['panzer', 'A', 1, 1]], vor)), 'entschaerfen', 1));
  const weg = plan(stand([['greifer', 'B', 18, 4], ['panzer', 'A', 1, 1]], vor)).find(b => b.id === 1 && b.art === 'zug'); assert.ok(weg && abstand(weg.x, weg.y, 15, 4) < 3);
  assert.ok(hat(plan(stand([['pionier', 'A', 4, 4], ['jaeger', 'B', 19, 1]], { q: LAEUFT('B'), kopf: { x: 3, y: 4 } })), 'entschaerfen', 1));
});
test('Er fährt Einheiten rechtzeitig aus dem Umkreis und nicht wieder hinein', () => {
  for (const stufe of ['mittel', 'schwer']) {
    const z = stand([['depot', 'A', 13, 4], ['panzer', 'A', 12, 4], ['jaeger', 'B', 19, 0]], { q: { ...LAEUFT('A'), rest: 1 }, kopf: { x: 15, y: 4 } }), n = R.loeseAuf(z, plan(z, stufe), []).zustand;
    assert.ok(n.sprengkopf.gezuendet); for (const id of [1, 2]) assert.ok(n.einheiten.some(u => u.id === id), `${stufe}: ${id} ist draußen`);
  }
});
test('Nebel: Wo der Sprengkopf wirklich liegt und wer ihn trägt, ändert seinen Plan nicht, solange er es nicht sieht', () => {
  let geprueft = 0;
  for (const saat of [1, 2, 3]) {
    let z = R.neuePartie(lies('missionen/p5.json'), 'p5');
    for (let n = 0; n < 24 && !z.sieger; n++) {
      const s = R.ziehende(z), g = R.angreifende(z), zug = f => B.planeZug(f, 'mittel', saat), schuss = f => B.planeAngriff(f, 'mittel', saat), zuege = zug(z), angriffe = schuss(z);
      for (const [seite, rechne, soll] of [[s, zug, zuege], [g, schuss, angriffe]]) {
        if (!R.sicht(z, seite).sprengkopf.verborgen) continue;
        const f = structuredClone(z), q = f.sprengkopf; Object.assign(q, { traeger: null, stand: 1, seite: 'A' }); q.gesehen[seite === 'A' ? 'B' : 'A'] = { x: 1, y: 1 };
        for (let i = 0; i < f.hoehe * f.breite; i++) { const x = i % f.breite, y = Math.floor(i / f.breite); if ((x !== z.sprengkopf.x || y !== z.sprengkopf.y) && !R.siehtFeld(z, seite, x, y, false)) { Object.assign(q, { x, y }); break; } }
        assert.ok(R.sicht(f, seite).sprengkopf.verborgen); assert.deepEqual(rechne(f), soll, `Saat ${saat}, Runde ${z.runde}, ${seite}`); geprueft++;
      }
      z = R.loeseAuf(z, zuege, angriffe).zustand;
    }
  }
  assert.ok(geprueft >= 5, String(geprueft));
});
