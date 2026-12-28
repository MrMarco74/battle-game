import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { rang, nameVon } from '../regeln/erfahrung.js';
import { neueKampagne, stelleAuf, nachMission } from '../regeln/kampagne.js';
import { mangel } from '../app/staende.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D);
const stand = (L, gebaeude = []) => R.neuePartie({
  breite: 7, hoehe: 6, material: 0, gebaeude, gelaende: Array(6).fill('EEEEEEE'), einheiten: L.map(([typ, seite, x, y]) => ({ typ, seite, x, y })),
}, 'abhang');
const nr = (z, id) => R.einheit(z, id);

test('Ränge beginnen genau an der Schwelle, fehlende Erfahrung ist Rekrut', () => {
  assert.deepEqual([undefined, 0, 99, 100, 299, 300, 699, 700, 1499, 1500, 9999].map(ep => rang({ ep })), [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('Jeder Rang verstärkt Angriff und Verteidigung', () => {
  const z = stand([['panzer', 'A', 2, 2], ['roboter', 'B', 3, 2]]), a = nr(z, 1), b = nr(z, 2), roh = R.schaden(z, a, b);
  a.ep = 700; const stark = R.schaden(z, a, b); a.ep = 0; b.ep = 700; const zaeh = R.schaden(z, a, b);
  assert.ok(stark > roh && zaeh < roh);
});

test('Schaden bringt Erfahrung, der Aufstieg gilt erst nach dem Kampf und gibt einen Namen', () => {
  const z = stand([['panzer', 'A', 2, 2], ['roboter', 'B', 3, 2]]); nr(z, 2).ep = 299;
  const d = R.schaden(z, nr(z, 2), nr(z, 1)), { zustand, ereignisse } = R.loeseAuf(z, [], [{ id: 2, ziel: 1 }]);
  assert.equal(ereignisse.find(e => e.art === 'angriff').schaden, d);
  assert.equal(nr(zustand, 2).ep, 299 + d);
  assert.deepEqual(ereignisse.find(e => e.art === 'befoerdert'), { art: 'befoerdert', id: 2, rang: 2 });
  assert.ok(nameVon(nr(zustand, 2)));
});

test('Abschuss zählt extra, ein gefallener Veteran steht auf der Tafel, ein Rekrut nicht', () => {
  for (const [ep, n] of [[300, 1], [0, 0]]) {
    const z = stand([['panzer', 'A', 2, 2], ['roboter', 'B', 3, 2], ['panzer', 'A', 0, 5]]); Object.assign(nr(z, 1), { ep, lp: 1, name: 4 });
    const { zustand } = R.loeseAuf(z, [], [{ id: 2, ziel: 1 }]);
    assert.equal(nr(zustand, 2).ep, 31); assert.equal(nr(zustand, 2).abschuesse, 1);
    assert.equal(zustand.gefallene.length, n);
  }
});

test('Reparieren, Einnehmen und Transportieren bringen Erfahrung', () => {
  const z = stand([['depot', 'A', 2, 2], ['panzer', 'A', 3, 2], ['kundschafter', 'A', 0, 0], ['roboter', 'B', 6, 5]], [{ art: 'mine', seite: null, x: 0, y: 0 }]);
  nr(z, 2).lp = 50;
  const e = R.loeseAuf(z, [], []).zustand;
  assert.equal(nr(e, 1).ep, nr(e, 2).lp - 50); assert.ok(nr(e, 1).ep > 0); assert.equal(nr(e, 3).ep, 60);
  const t = stand([['depot', 'A', 2, 2], ['kundschafter', 'A', 2, 2], ['roboter', 'B', 6, 5]]); Object.assign(nr(t, 2), { in: 1, seit: 0 });
  const [f] = R.aussteigen(t, 2);
  assert.equal(nr(R.loeseAuf(t, [{ art: 'aussteigen', id: 2, x: f.x, y: f.y }], []).zustand, 1).ep, 15);
});

test('Spielstand ohne Erfahrung lädt weiter, eingeschleuster Text im Namen nicht', () => {
  const z = stand([['panzer', 'A', 2, 2], ['roboter', 'B', 3, 2]]), p = { zustand: z, schritt: 'zug', zuege: [], angriffe: [] };
  assert.equal(mangel(p, D, ['abhang']), null);
  const alt = structuredClone(p); delete alt.zustand.gefallene; delete alt.zustand.benannt; for (const u of alt.zustand.einheiten) { delete u.ep; delete u.abschuesse; }
  assert.equal(mangel(alt, D, ['abhang']), null);
  assert.ok(R.loeseAuf(alt.zustand, [], [{ id: 2, ziel: 1 }]).zustand.einheiten[1].ep > 0);
  for (const f of ['name', 'ep', 'abschuesse']) { const q = structuredClone(p); q.zustand.einheiten[0][f] = '<img onerror=x>'; assert.ok(mangel(q, D, ['abhang'])); }
  const q = structuredClone(p); q.zustand.gefallene = [{ typ: 'panzer', seite: 'A', runde: '<b>', ep: 1 }]; assert.ok(mangel(q, D, ['abhang']));
});

test('Kampagne: Veteranen ersetzen gleiche Einheiten, der Rest wartet, Gefallene bleiben weg', () => {
  const k = { ...neueKampagne('A'), benannt: 2, kader: [{ typ: 'panzer', ep: 150, abschuesse: 1, missionen: 1 }, { typ: 'panzer', ep: 400, abschuesse: 5, missionen: 2, name: 0 }, { typ: 'flak', ep: 310, abschuesse: 2, missionen: 1, name: 1 }] };
  const karte = stand([['panzer', 'A', 2, 2], ['kundschafter', 'A', 0, 0], ['roboter', 'B', 3, 2]]), { zustand, reserve } = stelleAuf(k, karte);
  assert.equal(zustand.einheiten.length, 3);
  assert.deepEqual([nr(zustand, 1).ep, nr(zustand, 1).x, nr(zustand, 1).lp, nr(zustand, 3).ep], [400, 2, 100, 0]);
  assert.deepEqual(reserve.map(v => v.ep), [310, 150]);
  assert.deepEqual(stelleAuf(k, karte).zustand, zustand); // Neustart ergibt denselben Anfang
  nr(zustand, 1).lp = 1;
  const nach = R.loeseAuf(zustand, [], [{ id: 3, ziel: 1 }]).zustand;
  assert.throws(() => nachMission(k, nach, reserve, 1));
  nach.sieger = 'A';
  const k2 = nachMission(k, nach, reserve, 1);
  assert.deepEqual(k2.kader.map(v => v.ep), [310, 150]);
  assert.deepEqual(k2.tafel.map(g => [g.name, g.mission]), [[0, 1]]); assert.equal(k2.benannt, 2);
});
