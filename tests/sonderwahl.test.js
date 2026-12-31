// Schalter in der Missionsbesprechung: Sondereinheit mitnehmen oder zu Hause lassen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { stelleAuf, nachMission, nachVerlust, neueKampagne } from '../regeln/kampagne.js';
import { aufstellung, waereDabei } from '../app/sonderwahl.js';
import { mangel } from '../app/staende.js';
import { MISSIONEN } from '../app/missionen.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D);
const LK = { typ: 'landkreuzer', ep: 700, abschuesse: 9, missionen: 4, name: 3, kann: ['zaeh'] }, PANZER = { typ: 'panzer', ep: 300, abschuesse: 3, missionen: 1, name: 4 };
const stand = (...kader) => ({ ...neueKampagne('A'), kader }), stelle = n => k => { const karte = lies(`missionen/${n}.json`); return stelleAuf(k, R.neuePartie(karte, n), karte, D.technik, D); };
const riesen = L => L.filter(u => u.typ === 'landkreuzer'), auf = (k, n, daheim) => aufstellung(k, stelle(n), D.einheiten, daheim);

test('Zu Hause: Die Mission beginnt wie ohne Sondereinheit, sie wartet unverändert in Reserve', () => {
  for (const n of ['m8', 'm9', 'd1', 'm10']) {
    const k = stand(LK, PANZER), vorher = structuredClone(k), { zustand, reserve } = auf(k, n, true), ohne = stelle(n)(stand(PANZER));
    assert.deepEqual(zustand, ohne.zustand, n); assert.deepEqual(reserve, [...ohne.reserve, LK], n); assert.deepEqual(k, vorher, 'Der Stand der Kampagne bleibt, wie er war');
    const p = { zustand, schritt: 'zug', zuege: [], angriffe: [], bot: { seite: 'B', stufe: 'mittel', saat: 1 }, kampagne: { erledigt: ['p3'], bilanz: {}, stufe: 'mittel', stand: k, mission: n, reserve } };
    assert.equal(mangel(JSON.parse(JSON.stringify(p)), D, [n, 'p3']), null, `${n}: speicherbar`);
  }
});
test('Vorgabe: Sie kommt mit, genau wie ohne den Schalter', () => { for (const n of ['m8', 'm9']) { assert.deepEqual(auf(stand(LK, PANZER), n), stelle(n)(stand(LK, PANZER))); assert.equal(riesen(auf(stand(LK), n).zustand.einheiten).length, 1); } });

test('Zu Hause kann sie nicht verloren gehen, und in der nächsten Mission ist sie wieder da', () => {
  const k = stand(LK), { zustand, reserve } = auf(k, 'm9', true); zustand.sieger = 'A'; const nach = nachMission(k, zustand, reserve, 'm9', D.einheiten);
  assert.deepEqual(nach.kader, [LK]); assert.equal(nach.verloren, undefined); assert.equal(riesen(auf(nach, 'd1').zustand.einheiten)[0].ep, 700);
  const lager = { ...zustand, sieger: 'B', grund: 'lager' }; assert.deepEqual(nachVerlust(k, lager, reserve, 'm9', D.einheiten).kader, [LK], 'auch nicht, wenn im Lager der Sprengkopf zündet');
  const mit = auf(k, 'm9'), weg = nachVerlust(k, { ...mit.zustand, sieger: 'B', grund: 'lager' }, mit.reserve, 'm9', D.einheiten); assert.deepEqual(weg.verloren, ['landkreuzer'], 'Gegenprobe: Wer dabei war, ist weg');
});

test('Zu wählen gibt es nur etwas, wenn eine Sondereinheit im Kader ist und dort antreten kann', () => {
  const da = (n, ...L) => waereDabei(stand(...L), stelle(n), D.einheiten);
  for (const n of ['m8', 'p5', 'c2', 'p4', 'm9', 'd1', 'm10']) { assert.deepEqual(da(n, PANZER, LK), LK, n); assert.equal(da(n, PANZER), null, n); }
  for (const n of ['s1', 's4', 's6', 'm6']) assert.equal(da(n, LK), null, `${n}: kein Platz für sie`);
  assert.equal(waereDabei({ ...stand(LK), verloren: ['landkreuzer'] }, stelle('m8'), D.einheiten), null, 'Verlorene nicht');
  const jung = { typ: 'landkreuzer', ep: 0, abschuesse: 0, missionen: 1 }; for (const L of [[jung, LK], [LK, jung]]) assert.deepEqual(da('m8', ...L), LK, 'Von zweien tritt die erfahrenere an');
  for (const m of MISSIONEN) assert.ok(!lies(`missionen/${m.datei}.json`).einheiten.some(u => u.seite === 'A' && !u.freund && D.einheiten[u.typ].sonder), `${m.datei} bringt selbst keine mit, sonst wäre der Schalter wirkungslos`);
});

test('Der Hinweis steht nur in m9, nennt die Zahl des Auftrags und sagt nichts, was der Auftrag nicht sagt', () => {
  const L = MISSIONEN.filter(m => m.sonderHinweis); assert.deepEqual(L.map(m => m.datei), ['m9']); assert.equal(lies('missionen/m9.json').ziel.anzahl, 6);
  for (const wort of ['sechs', 'Maschinen', 'Flutzone']) { assert.ok(L[0].sonderHinweis.includes(wort)); assert.ok(L[0].auftrag.includes(wort)); }
});

test('Jede Besprechung fragt neu: Die Wahl liegt nicht im Spielstand', () => {
  const app = readFileSync(new URL('../app/app.js', import.meta.url), 'utf8'), b = app.slice(app.indexOf('function besprechung('), app.indexOf('function missionsende('));
  assert.match(b, /let daheim = false/); assert.match(b, /aufstellung\(k\.stand, stelle\(await holeKarte\(\)\), D\.einheiten, daheim\)/); assert.match(b, /kampagne: \{ \.\.\.k, mission: name, reserve \}/); assert.match(b, /waereDabei\(/);
});
