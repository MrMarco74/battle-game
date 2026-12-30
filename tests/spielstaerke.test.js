// Aufstellung je Spielstärke (karte.stufen): Nur wer sie nennt, bekommt sie, alles andere bleibt gleich.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot, STUFEN } from '../regeln/bot.js';
import { abstand } from '../regeln/hex.js';
import { pruefe } from '../werkzeuge/kartenpruefung.js';
import { fuerStufe, nachSprengkopf } from '../regeln/kampagne.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R), P5 = () => lies('missionen/p5.json');
const ALLE = readdirSync(new URL('../daten/missionen/', import.meta.url)).map(f => f.slice(0, -5));
const auf = (karte, n = 'p5') => R.neuePartie(karte, n);

test('Leicht und mittel spielen jede Mission in der Aufstellung der Karte', () => {
  for (const n of ALLE) for (const stufe of ['leicht', 'mittel']) { const k = lies(`missionen/${n}.json`); assert.equal(fuerStufe(k, stufe), k, `${n} ${stufe}`); }
  const { stufen, ...ohne } = P5(); assert.ok(stufen); assert.deepEqual(auf(fuerStufe(P5(), 'mittel')), auf(ohne)); // Der Eintrag selbst landet nicht in der Partie
});
test('Schwer: Auf p5 kommen Maschinen dazu, sonst ändert sich nichts', () => {
  assert.deepEqual(ALLE.filter(n => { const k = lies(`missionen/${n}.json`); return fuerStufe(k, 'schwer') !== k; }), ['p5']);
  const alt = auf(P5()), neu = auf(fuerStufe(P5(), 'schwer')), dazu = neu.einheiten.slice(alt.einheiten.length);
  assert.deepEqual(neu.einheiten.slice(0, alt.einheiten.length), alt.einheiten); // gleiche Nummern, gleiche Plätze
  assert.deepEqual(dazu.map(u => [u.typ, u.seite]), [['roboter', 'B'], ['berger', 'B']]);
  assert.deepEqual({ ...neu, einheiten: 0, naechsteId: 0 }, { ...alt, einheiten: 0, naechsteId: 0 }); assert.equal(neu.naechsteId, neu.einheiten.length + 1);
  assert.deepEqual(pruefe(fuerStufe(P5(), 'schwer'), D).fehler, []); assert.ok(!dazu.some(u => neu.gebaeude.some(g => g.x === u.x && g.y === u.y))); // jeder steht allein, auf befahrbarem Boden
});
test('Material und Wellen je Stufe: Sie ergänzen die Karte und verändern sie nicht', () => {
  const k = { ...P5(), material: 300, stufen: { schwer: { material: { B: 500 }, wellen: [{ runde: 9, seite: 'B', einheiten: [{ typ: 'spinne', x: 0, y: 3 }] }] } } }, vor = JSON.stringify(k), n = fuerStufe(k, 'schwer');
  assert.deepEqual(n.material, { A: 300, B: 500 }); assert.deepEqual(n.wellen.map(w => w.runde), [6, 9]); assert.equal(n.einheiten, k.einheiten); assert.equal(JSON.stringify(k), vor);
  const { wellen, ...ohne } = k; assert.equal(fuerStufe(ohne, 'schwer').wellen.length, 1);
});
test('Die App stellt mit der Stufe der Kampagne auf', () => {
  const app = readFileSync(new URL('../app/app.js', import.meta.url), 'utf8'); assert.match(app, /nachSprengkopf\(fuerStufe\(await hole\([^)]*\), k\.stufe\), k\.sprengkopf\)/);
  assert.equal(nachSprengkopf(fuerStufe(P5(), 'schwer'), 'lager').einheiten.length, P5().einheiten.length + 2);
});

// ---- Umgang mit dem Sprengkopf auf „Schwer“ ----
function stand(einheiten, q = {}, seite = 'A') {
  const z = R.neuePartie({ breite: 20, hoehe: 9, material: 0, gelaende: Array(9).fill('E'.repeat(20)), ausbau: true, sprengkopf: { x: 10, y: 4 }, ziel: { art: 'sprengkopf', seite, runde: 30 },
    gebaeude: [{ art: 'hq', seite: 'A', x: 0, y: 4 }, { art: 'festung', seite: 'B', x: 19, y: 4 }], einheiten: einheiten.map(([typ, s, x, y]) => ({ typ, seite: s, x, y })) }, 'probe', { nebel: false });
  Object.assign(z.sprengkopf, q); return Object.assign(z, { phase: 2 });
}
const nimmt = (z, stufe) => B.planeZug(z, stufe, 7).some(b => b.art === 'aufnehmen');

test('Nur auf Schwer hebt er ihn nicht vor feindlichen Rohren auf', () => {
  const feuer = [['berger', 'B', 11, 4], ['jaeger', 'B', 13, 4], ['panzer', 'A', 9, 3], ['panzer', 'A', 9, 4], ['panzer', 'A', 9, 5]];
  assert.ok(nimmt(stand(feuer), 'mittel')); assert.ok(!nimmt(stand(feuer), 'schwer'));
  assert.ok(nimmt(stand([['berger', 'B', 11, 4], ['jaeger', 'B', 13, 4], ['panzer', 'A', 2, 4]]), 'schwer'), 'Ohne Gefahr greift er zu');
  assert.ok(nimmt(stand(feuer, {}, 'B'), 'schwer'), 'Wer die Uhr gegen sich hat, wagt es trotzdem');
  for (const n of ['leicht', 'mittel']) assert.equal(STUFEN[n].kopf, undefined);
});
test('Auf Schwer jagen auch entfernte Kämpfer den fremden Wagen', () => {
  const z = stand([['depot', 'A', 3, 4], ['kundschafter', 'A', 18, 8], ['jaeger', 'B', 18, 4], ['jaeger', 'B', 18, 3]], { traeger: 1, x: 3 });
  for (const saat of [1, 2, 3]) for (const id of [3, 4]) { const b = B.planeZug(z, 'schwer', saat).find(q => q.id === id && q.art === 'zug'); assert.ok(b && abstand(b.x, b.y, 3, 4) < 12, `Saat ${saat}, ${id}`); }
});
test('Auf Schwer deckt der ganze Trupp den liegenden Sprengkopf, nicht nur die nächsten vier', () => {
  const L = Array.from({ length: 9 }, (_, i) => ['roboter', 'B', 16 + (i % 2), i]), z = stand([['berger', 'B', 18, 2], ...L, ['depot', 'A', 19, 8], ['depot', 'A', 19, 0], ['depot', 'A', 18, 4]]);
  const hin = stufe => [1, 2, 3, 4, 5].reduce((n, saat) => n + B.planeZug(z, stufe, saat).filter(b => b.art === 'zug' && b.id > 1 && b.id < 11 && abstand(b.x, b.y, 10, 4) < abstand(L[b.id - 2][2], L[b.id - 2][3], 10, 4)).length, 0);
  assert.ok(hin('schwer') > hin('mittel'), `${hin('schwer')} gegen ${hin('mittel')}`);
});
