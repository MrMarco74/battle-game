import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCHIFFE, fahrKlang, schussKlang, trefferKlang, endeKlang } from '../ansicht/klang.js';

const E = JSON.parse(readFileSync(new URL('../daten/einheiten.json', import.meta.url))), D = E.einheiten ?? E;
const b = readFileSync(new URL('../toene/toene.bin', import.meta.url)), wo = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)));
const schwimmt = Object.keys(D).filter(t => ['schiff', 'boot'].includes(D[t].antrieb));

test('Schiffe klingen nach Wasser, alles andere nicht', () => {
  assert.ok(schwimmt.length >= 6);
  assert.deepEqual([...SCHIFFE].sort(), schwimmt.sort());
  const nass = ['schiff', 'boot', 'schiffsturbine', 'tauchen'];
  for (const t of Object.keys(D)) assert.equal(nass.includes(fahrKlang(t)), SCHIFFE.has(t), t);
  for (const t of schwimmt) {
    assert.equal(schussKlang(t, 'kanone'), 'schiffsgeschuetz');
    assert.equal(trefferKlang(t), 'schiffstreffer'); assert.equal(endeKlang(t), 'untergang');
  }
  for (const t of Object.keys(D)) { assert.equal(fahrKlang(t) === 'tauchen', Boolean(D[t].taucht), t); if (D[t].taucht) assert.equal(schussKlang(t, 'torpedo'), 'torpedo'); }
  for (const t of ['abfangjaeger', 'bomber', 'abfangdrohne', 'bombendrohne']) assert.equal(fahrKlang(t), 'duese');
  assert.equal(schussKlang('panzer', 'kanone'), 'kanone'); assert.equal(schussKlang('haubitze', 'kanone'), 'haubitze'); assert.equal(schussKlang('traeger', 'mg'), 'mg');
  assert.equal(trefferKlang('panzer'), 'treffer'); assert.equal(endeKlang('panzer'), 'explosion');
});

test('Jedes zugeordnete Geräusch liegt in toene.bin und wird geladen', () => {
  const quelle = readFileSync(new URL('../app/ton.js', import.meta.url), 'utf8'), geladen = quelle.match(/DATEIEN = \[([^\]]+)\]/)[1];
  const namen = new Set(Object.keys(D).flatMap(t => [fahrKlang(t), schussKlang(t, 'kanone'), 'torpedo', trefferKlang(t), endeKlang(t)]));
  for (const n of namen) { assert.ok(geladen.includes(`'${n}'`), n); for (const i of [1, 2]) assert.ok(wo[`${n}_${i}`]?.[1] > 1000, `${n}_${i}`); }
});
