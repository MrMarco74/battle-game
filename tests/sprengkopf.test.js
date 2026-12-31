// „Der letzte Sprengkopf“: tragen, scharf machen, entschärfen, zünden, und was danach bleibt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), BREIT = 20, HOCH = 9, EBENE = Array(HOCH).fill('E'.repeat(BREIT));

/** Festung ganz rechts, unser Hauptquartier ganz links. einheiten: [typ, seite, x, y, felder]; beide Seiten behalten jemanden in der Ecke. */
function stand(einheiten, { kopf = { x: 10, y: 4 }, gelaende = EBENE, nebel = false, gebaeude = [], phase = 1, q = {}, mehr = {}, karte = {} } = {}) {
  const alle = [...einheiten, ['kundschafter', 'A', 9, 8], ['spinne', 'B', 10, 0]];
  const z = R.neuePartie({ breite: BREIT, hoehe: HOCH, material: 0, gelaende, ausbau: true, sprengkopf: kopf, ziel: { art: 'sprengkopf', seite: 'A', runde: 20 },
    gebaeude: [{ art: 'hq', seite: 'A', x: 0, y: 4 }, { art: 'festung', seite: 'B', x: 19, y: 4 }, ...gebaeude], einheiten: alle.map(([typ, seite, x, y]) => ({ typ, seite, x, y })), ...karte }, 'probe', { nebel });
  alle.forEach((e, i) => Object.assign(z.einheiten[i], e[4]));
  Object.assign(z.sprengkopf ?? {}, q);
  return Object.assign(z, { phase, ...mehr });
}
const geh = (z, zuege = [], angriffe = []) => R.loeseAuf(z, zuege, angriffe), E = (r, art) => r.ereignisse.filter(e => e.art === art);
const tu = (art, id = 1) => ({ art, id }), zug = (id, x, y) => ({ art: 'zug', id, x, y }), hole = (z, id) => R.einheit(z, id);
const SCHARF = { stand: 2, seite: 'A', rest: 3 }, AN = { x: 15, y: 4 };

// ---- Tragen ----
test('Aufnehmen: nur ein leeres Transportfahrzeug daneben, danach fährt es mit halber Kraft', () => {
  const z = stand([['depot', 'A', 9, 4]]), r = geh(z, [tu('aufnehmen')]);
  assert.equal(r.zustand.sprengkopf.traeger, 1); assert.equal(E(r, 'aufgenommen').length, 1);
  assert.deepEqual([r.zustand.sprengkopf.x, r.zustand.sprengkopf.y], [9, 4]);
  const weit = q => Math.max(...R.erreichbar(q, 1).map(f => f.kosten));
  assert.equal(weit(z), 5); r.zustand.phase = 1; assert.equal(weit(r.zustand), 3);
  for (const typ of ['panzer', 'pionier', 'kundschafter']) assert.throws(() => geh(stand([[typ, 'A', 9, 4]]), [tu('aufnehmen')]), /Sprengkopf/, typ);
  assert.throws(() => geh(stand([['depot', 'A', 7, 4]]), [tu('aufnehmen')]), /Sprengkopf/, 'zu weit weg');
  assert.throws(() => geh(stand([['depot', 'A', 9, 4], ['kundschafter', 'A', 9, 4, { in: 1 }]]), [tu('aufnehmen')]), /Sprengkopf/, 'mit Trupp an Bord');
  assert.throws(() => geh(stand([['depot', 'A', 9, 4]], { q: SCHARF, kopf: AN }), [tu('aufnehmen')]), /Sprengkopf/);
  assert.throws(() => geh(stand([['depot', 'A', 15, 3]], { q: SCHARF, kopf: AN }), [tu('aufnehmen')]), /Sprengkopf/, 'mit laufendem Zünder');
});

test('Er fährt mit, und niemand steigt dazu', () => {
  const z = stand([['depot', 'A', 10, 4], ['kundschafter', 'A', 9, 4]], { q: { traeger: 1 } });
  assert.ok(!R.erreichbar(z, 2).some(f => f.x === 10 && f.y === 4));
  const y = geh(z, [zug(1, 13, 4)]).zustand;
  assert.deepEqual([y.sprengkopf.x, y.sprengkopf.y, y.sprengkopf.traeger], [13, 4, 1]);
});

test('Absetzen lässt ihn liegen, ein anderes Fahrzeug kann ihn holen', () => {
  const z = geh(stand([['depot', 'A', 10, 4]], { q: { traeger: 1 } }), [tu('absetzen')]).zustand;
  assert.equal(z.sprengkopf.traeger, null);
  assert.throws(() => geh(Object.assign(z, { phase: 1 }), [tu('absetzen')]), /Sprengkopf/);
  z.einheiten.push({ ...z.einheiten[0], id: 77, typ: 'berger', seite: 'B', x: 11, y: 4 });
  assert.equal(geh(Object.assign(z, { phase: 2 }), [tu('aufnehmen', 77)]).zustand.sprengkopf.traeger, 77, 'auch die Maschinen');
});

test('Wird der Träger zerstört, bleibt der Sprengkopf liegen und geht nicht hoch', () => {
  const r = geh(stand([['depot', 'A', 10, 4, { lp: 5 }], ['panzer', 'B', 14, 4], ['roboter', 'B', 12, 4]], { q: { traeger: 1 } }), [zug(1, 11, 4)]);
  assert.ok(!hole(r.zustand, 1)); assert.equal(E(r, 'zuendung').length, 0);
  assert.deepEqual([r.zustand.sprengkopf.traeger, r.zustand.sprengkopf.x, r.zustand.sprengkopf.y], [null, 11, 4]);
  assert.ok(E(r, 'abgesetzt')[0].liegt);
  const y = stand([['roboter', 'B', 14, 4], ['pionier', 'A', 15, 3, { lp: 1 }]], { kopf: AN, q: SCHARF, phase: 1 });
  assert.equal(E(geh(y, [], [{ id: 1, ziel: 2 }]), 'zuendung').length, 0, 'auch scharf nicht durch Beschuss');
});

test('Auf einer Mine: Er liegt auf dem Minenfeld, nicht am Ende des Wegs', () => {
  const z = stand([['depot', 'A', 10, 4, { lp: 30 }]], { q: { traeger: 1 }, karte: { minen: [{ x: 11, y: 4, seite: 'B' }] } }), k = geh(z, [zug(1, 12, 4)]);
  if (E(k, 'mine').length) assert.deepEqual([k.zustand.sprengkopf.x, k.zustand.sprengkopf.y], [11, 4]); else assert.fail('Mine nicht ausgelöst');
});

// ---- Scharf machen ----
test('Scharf machen dauert zwei Runden und geht nur, wenn die Festung im Umkreis liegt', () => {
  let r = geh(stand([['pionier', 'A', 15, 3]], { kopf: AN }), [tu('schaerfen')]);
  assert.equal(r.zustand.sprengkopf.stand, 1); assert.equal(r.zustand.sprengkopf.rest, null);
  r = geh(geh(r.zustand).zustand, [tu('schaerfen')]);
  assert.equal(r.zustand.sprengkopf.rest, 3); assert.equal(E(r, 'geschaerft')[0].rest, 3);
  assert.throws(() => geh(stand([['pionier', 'A', 13, 3]], { kopf: { x: 13, y: 4 } }), [tu('schaerfen')]), /Sprengkopf/, 'sechs Felder sind zu weit');
  assert.ok(R.kannSchaerfen(stand([['pionier', 'A', 14, 3]], { kopf: { x: 14, y: 4 } }), 1), 'fünf reichen');
  assert.throws(() => geh(stand([['kundschafter', 'A', 15, 3]], { kopf: AN }), [tu('schaerfen')]), /Sprengkopf/);
  assert.throws(() => geh(stand([['pionier', 'A', 15, 3], ['depot', 'A', 15, 4]], { kopf: AN, q: { traeger: 2 } }), [tu('schaerfen')]), /Sprengkopf/, 'nicht auf dem Wagen');
  assert.throws(() => geh(stand([['pionier', 'A', 15, 3], ['pionier', 'A', 15, 5]], { kopf: AN }), [tu('schaerfen', 1), tu('schaerfen', 2)]), /schon jemand/, 'zwei Trupps sind nicht schneller');
});

test('Wer beim Scharfmachen fällt, hat nichts geschafft', () => {
  const r = geh(stand([['pionier', 'A', 15, 3, { lp: 1 }], ['roboter', 'B', 16, 3]], { kopf: AN }), [tu('schaerfen')], [{ id: 2, ziel: 1 }]);
  assert.equal(r.zustand.sprengkopf.stand, 0);
});

test('Wegfahren verwirft die Arbeit am Zünder', () => {
  const z = stand([['depot', 'A', 15, 3]], { kopf: AN, q: { stand: 1, seite: 'A' } });
  assert.equal(geh(z, [tu('aufnehmen')]).zustand.sprengkopf.stand, 0);
});

// ---- Zünder ----
test('Der Gegner hat drei Züge zum Entschärfen, dann geht er hoch', () => {
  let z = stand([['pionier', 'A', 2, 2]], { kopf: AN, q: { stand: 1, seite: 'A' } });
  Object.assign(hole(z, 1), { x: 15, y: 3 });
  let r = geh(z, [tu('schaerfen')]), zuegeB = 0;
  while (!r.zustand.sieger) { if (r.zustand.phase === 2) zuegeB++; r = geh(r.zustand); }
  assert.equal(zuegeB, 3); assert.equal(r.zustand.sieger, 'A'); assert.equal(r.zustand.grund, 'festung');
});

test('Entschärfen: Pioniere und Einnehmer des Gegners, und nur, wenn sie es überleben', () => {
  for (const typ of ['leger', 'berger', 'greifer']) {
    const r = geh(stand([[typ, 'B', 16, 4]], { kopf: AN, q: SCHARF, phase: 2 }), [tu('entschaerfen')]);
    assert.deepEqual([r.zustand.sprengkopf.rest, r.zustand.sprengkopf.stand], [null, 0], typ); assert.equal(E(r, 'entschaerft').length, 1);
  }
  for (const typ of ['spinne', 'roboter']) assert.throws(() => geh(stand([[typ, 'B', 16, 4]], { kopf: AN, q: SCHARF, phase: 2 }), [tu('entschaerfen')]), /Sprengkopf/, typ);
  assert.throws(() => geh(stand([['pionier', 'A', 16, 4]], { kopf: AN, q: SCHARF }), [tu('entschaerfen')]), /Sprengkopf/, 'den eigenen nicht');
  const r = geh(stand([['leger', 'B', 16, 4, { lp: 1 }], ['panzer', 'A', 17, 4]], { kopf: AN, q: SCHARF, phase: 2 }), [tu('entschaerfen')], [{ id: 2, ziel: 1 }]);
  assert.equal(r.zustand.sprengkopf.rest, 3);
});

test('Zündung: Im Umkreis bleibt nichts, auch nichts Eigenes, ein Feld weiter alles', () => {
  const z = stand([['panzer', 'A', 10, 4, { ep: 400, name: 0 }], ['panzer', 'A', 9, 4], ['hubschrauber', 'A', 15, 2], ['roboter', 'B', 18, 4], ['depot', 'A', 14, 6], ['kundschafter', 'A', 14, 6, { in: 5 }]],
    { kopf: AN, q: { ...SCHARF, rest: 1 }, gebaeude: [{ art: 'mine', seite: 'B', x: 16, y: 6 }, { art: 'mine', seite: 'B', x: 8, y: 6 }], karte: { sperren: [{ x: 13, y: 4 }], minen: [{ x: 13, y: 3, seite: 'B' }, { x: 5, y: 5, seite: 'B' }] } });
  const r = geh(z), y = r.zustand;
  assert.deepEqual(y.einheiten.map(u => u.id), [2, 7, 8]); assert.deepEqual(y.gebaeude.map(g => g.art), ['hq', 'mine']);
  assert.equal(y.sperren.length, 0); assert.equal(y.minen.length, 1);
  assert.equal(y.gefallene.length, 1, 'Veteranen kommen auf die Gedenktafel');
  const e = E(r, 'zuendung')[0]; assert.deepEqual([e.menschen, e.maschinen], [4, 1]);
  assert.equal(y.gelaende[4][15], 'K'); assert.equal(y.gelaende[4][10], 'V'); assert.equal(y.gelaende[4][9], 'E'); assert.equal(y.gelaende[4][19], 'T');
});

test('Die Maschinen zünden ihn an unserem Hauptquartier: verloren', () => {
  let z = stand([['berger', 'B', 4, 4]], { kopf: { x: 10, y: 4 }, phase: 2, q: { traeger: 1, x: 4, y: 4 } });
  z = geh(geh(z, [tu('absetzen')]).zustand).zustand;
  z = geh(geh(z, [tu('schaerfen')]).zustand).zustand; assert.equal(z.sprengkopf.stand, 1);
  let r = geh(z, [tu('schaerfen')]); assert.equal(r.zustand.sprengkopf.rest, 3);
  while (!r.zustand.sieger) r = geh(r.zustand);
  assert.equal(r.zustand.sieger, 'B'); assert.equal(r.zustand.grund, 'lager'); assert.ok(!r.zustand.gebaeude.some(g => g.art === 'hq'));
});

test('Läuft unser Zünder, endet die Mission nicht vorher an der Uhr', () => {
  let r = geh(stand([], { kopf: AN, q: SCHARF, phase: 2, mehr: { runde: 20 } })); assert.equal(r.zustand.sieger, null);
  r = geh(stand([], { kopf: AN, phase: 2, mehr: { runde: 20 } })); assert.equal(r.zustand.grund, 'zeit');
});

test('Die Festung lässt sich nicht einnehmen, nicht betreten, und solange sie steht, sind die Maschinen nicht besiegt', () => {
  const z = stand([['kundschafter', 'A', 18, 4]]);
  assert.ok(!R.erreichbar(z, 1).some(f => f.x === 19 && f.y === 4));
  Object.assign(hole(z, 1), { x: 19 }); z.einheiten = z.einheiten.filter(u => u.seite === 'A');
  const r = geh(z); assert.equal(r.zustand.gebaeude[1].seite, 'B'); assert.equal(r.zustand.sieger, null);
});

// ---- Nebel ----
test('Nebel: Die Maschinen kennen ihn erst, wenn sie ihn sehen, und einen laufenden Zünder hört jeder', () => {
  const z = stand([['depot', 'A', 3, 4]], { nebel: true, q: { traeger: 1, x: 3, y: 4 } });
  z.einheiten = z.einheiten.filter(u => u.typ !== 'spinne' || u.id === 1);
  const b = R.sicht(z, 'B').sprengkopf; assert.ok(b.verborgen); assert.equal(b.x, null); assert.equal(b.traeger, null); assert.deepEqual(Object.keys(b.gesehen), ['B']);
  assert.equal(R.sicht(z, 'A').sprengkopf.traeger, 1);
  Object.assign(z.sprengkopf, { traeger: null, ...SCHARF }); assert.equal(R.sicht(z, 'B').sprengkopf.rest, 3);
});

test('Nebel: Rechnet eine Seite mit ihrer eigenen Sicht weiter, erfindet sie keinen Ort für den Sprengkopf', () => {
  const z = stand([['depot', 'A', 18, 8], ['spinne', 'B', 1, 1]], { nebel: true, q: { traeger: 1, x: 18, y: 8 } }), b = R.sicht(z, 'B');
  assert.equal(b.sprengkopf.x, null); assert.ok(!geh(b).zustand.sprengkopf.gesehen.B); // sonst gälte Feld 0/0 als Ort
});

test('Nebel: Wer ihn gesehen hat, merkt sich den Ort', () => {
  let z = stand([['depot', 'A', 6, 4], ['spinne', 'B', 8, 4], ['roboter', 'B', 18, 4]], { nebel: true, q: { traeger: 1, x: 6, y: 4 } });
  z = geh(z).zustand; assert.deepEqual(z.sprengkopf.gesehen.B, { x: 6, y: 4 });
  z = geh(z, [zug(2, 12, 4)].filter(b => R.erreichbar(R.sicht(z, 'B'), 2).some(f => f.x === 12 && f.y === 4))).zustand;
  z.einheiten = z.einheiten.filter(u => u.id !== 2); z = geh(z, [zug(1, 4, 4)]).zustand;
  const b = R.sicht(z, 'B').sprengkopf; assert.ok(b.verborgen); assert.equal(b.x, 6);
});

test('Nebel: Die Wiedergabe verrät das Aufnehmen nicht, den laufenden Zünder schon', () => {
  const v = stand([['depot', 'A', 3, 4]], { nebel: true, kopf: { x: 4, y: 4 } }), r = geh(v, [tu('aufnehmen')]);
  assert.ok(!R.wahrnehmung(v, r.zustand, r.ereignisse, 'B').ereignisse.some(e => e.art === 'aufgenommen'));
  assert.ok(R.wahrnehmung(v, r.zustand, r.ereignisse, 'A').ereignisse.some(e => e.art === 'aufgenommen'));
  const w = stand([['pionier', 'A', 14, 3]], { nebel: true, kopf: { x: 14, y: 4 }, q: { stand: 1, seite: 'A' } }), s = geh(w, [tu('schaerfen')]);
  const e = R.wahrnehmung(w, s.zustand, s.ereignisse, 'B').ereignisse.find(q => q.art === 'geschaerft'); assert.equal(e.rest, 3);
});

// ---- Danach ----
test('Verstrahlte Felder kosten Menschen und Pflanzen Stärke, Maschinen und Flieger nicht', () => {
  const strahlung = Array(HOCH).fill('#'.repeat(BREIT)), mehr = { karte: { strahlung, sprengkopf: null } };
  const z = stand([['panzer', 'A', 3, 3], ['ranke', 'A', 4, 4, { freund: true }], ['hubschrauber', 'A', 5, 5], ['jaeger', 'A', 6, 6, { freund: true }], ['panzer', 'A', 7, 7, { lp: 4 }]], mehr), r = geh(z);
  assert.equal(r.zustand.sprengkopf, undefined);
  assert.equal(hole(r.zustand, 1).lp, 90); assert.equal(hole(r.zustand, 3).lp, 100); assert.equal(hole(r.zustand, 4).lp, 100); assert.equal(hole(r.zustand, 5).lp, 1, 'daran stirbt niemand');
  assert.ok(E(r, 'verstrahlt').some(e => e.id === 2));
});

test('Karten ohne Sprengkopf haben kein Feld dafür und kennen seine Befehle nicht', () => {
  const z = stand([['depot', 'A', 9, 4]], { karte: { sprengkopf: null } });
  assert.ok(!('sprengkopf' in z)); assert.ok(!('strahlung' in z));
  for (const a of ['aufnehmen', 'absetzen', 'schaerfen', 'entschaerfen']) assert.throws(() => geh(z, [tu(a)]), /Sprengkopf/);
});
