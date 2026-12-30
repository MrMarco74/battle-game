// Ziele auf See: verlassenes Schiff bergen, ein Schiff ans Ziel bringen, ein Schiff schützen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { abstand } from '../regeln/hex.js';
import { mangel } from '../app/staende.js';
import { pruefe } from '../werkzeuge/kartenpruefung.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R);
const KARTE = ['EEEEEEEEEEEE', 'AAAAAAAAAAAA', '~~~~~~~~~~~~', '~~~~~~~~~~~~', ...Array(6).fill('MMMMMMMMMMMM')];
function stand(einheiten, { ziel = { art: 'erreichen', seite: 'A', runde: 30, x: 10, y: 8, anzahl: 1, wer: 'traeger', retten: 1 }, gebaeude = [], nebel = false } = {}) {
  const u = einheiten.map(([typ, seite, x, y, mehr]) => ({ typ, seite, x, y, ...mehr }));
  return R.neuePartie({ breite: 12, hoehe: 10, material: 0, gebaeude, gelaende: KARTE, ziel, einheiten: u }, 'test', { nebel });
}
const LEER = { freund: true, verlassen: true }, zug = (id, x, y) => ({ art: 'zug', id, x, y }), von = (z, typ) => z.einheiten.find(u => u.typ === typ);
const runde = (z, a = [], b = []) => R.loeseAuf(z, a, b);

test('Verlassenes Schiff: liegt still, sieht nichts, ist kein Ziel und nimmt niemanden auf', () => {
  const z = stand([['traeger', 'A', 5, 5, LEER], ['kreuzer', 'B', 7, 5], ['hubschrauber', 'A', 5, 4], ['panzer', 'A', 0, 0]], { nebel: true }), t = von(z, 'traeger'), k = von(z, 'kreuzer');
  assert.equal(t.verlassen, true); assert.deepEqual(R.erreichbar(z, t.id), []); assert.ok(!R.ziele(z, k.id).some(q => q.id === t.id)); const an = q => R.erreichbar(q, von(q, 'hubschrauber').id).some(f => f.einsteigen); assert.ok(!an(z));
  const voll = structuredClone(z); delete von(voll, 'traeger').verlassen; assert.ok(R.ziele(voll, k.id).some(q => q.id === t.id)); assert.ok(an(voll)); // Gegenprobe
  const allein = stand([['traeger', 'A', 5, 5, LEER], ['kreuzer', 'B', 6, 5], ['panzer', 'A', 0, 0]], { nebel: true });
  assert.ok(!R.sicht(allein, 'A').einheiten.some(u => u.typ === 'kreuzer'), 'das leere Schiff meldet nichts');
  delete von(allein, 'traeger').verlassen; assert.ok(R.sicht(allein, 'A').einheiten.some(u => u.typ === 'kreuzer')); // Gegenprobe
});
test('Bergen: Nur ein eigener Einnehmer direkt daneben bringt das Schiff in Gang', () => {
  for (const [typ, seite, x, y, ja] of [['kundschafter', 'A', 5, 1, true], ['panzer', 'A', 5, 1, false], ['kundschafter', 'A', 5, 0, false], ['roboter', 'B', 5, 1, false]]) {
    const z = stand([['traeger', 'A', 5, 2, LEER], [typ, seite, x, y], ['kundschafter', 'A', 0, 0], ['roboter', 'B', 11, 0]]), n = runde(z);
    const t = von(n.zustand, 'traeger'), da = n.ereignisse.filter(e => e.art === 'bemannt');
    assert.equal(!t.verlassen && !t.freund, ja, `${typ} ${seite} ${x},${y}`); assert.equal(da.length, ja ? 1 : 0);
    if (ja) { assert.ok(R.erreichbar(n.zustand, t.id).length); assert.ok(von(n.zustand, 'kundschafter').ep > 0); }
  }
});
test('Am Ziel zählt nur das genannte Schiff, und nur mit Besatzung', () => {
  const ort = { x: 10, y: 8 }, bei = (typ, mehr) => R.amZiel(stand([[typ, 'A', ort.x, ort.y, mehr], ['roboter', 'B', 0, 0]]));
  assert.deepEqual([bei('traeger'), bei('traeger', LEER), bei('zerstoerer')], [1, 0, 0]);
  const land = { art: 'erreichen', seite: 'A', runde: 30, x: 5, y: 1, anzahl: 1 };
  assert.deepEqual(['kundschafter', 'landungsboot'].map(t => R.amZiel(stand([[t, 'A', 5, 1], ['roboter', 'B', 0, 0]], { ziel: land }))), [1, 0], 'ein leeres Boot ist keine Bodeneinheit');
});
test('Sinkt das Schiff, um das es geht, ist die Mission mit eigenem Grund verloren', () => {
  const HQ = [{ art: 'hq', x: 0, y: 0, seite: 'A' }], ziel = { art: 'halten', seite: 'A', runde: 9, wer: 'traeger', retten: 1 };
  const z = stand([['traeger', 'A', 5, 5], ['kundschafter', 'A', 0, 0], ['roboter', 'B', 11, 0]], { ziel, gebaeude: HQ });
  assert.equal(runde(z).zustand.sieger, null); const ohne = structuredClone(z); ohne.einheiten = ohne.einheiten.filter(u => u.typ !== 'traeger');
  const n = runde(ohne).zustand; assert.equal(n.sieger?.seite ?? n.sieger, 'B'); assert.equal(n.grund, 'schiff');
});
test('Der Träger im Hafenbecken zählt als leeres Schiff nicht als verloren, bevor ihn jemand birgt', () => {
  const z = R.neuePartie(lies('missionen/s3.json'), 's3'); assert.ok(z.einheiten.find(u => u.typ === 'traeger').verlassen);
  assert.equal(runde(z).zustand.sieger, null);
});
test('Der Computer birgt den Träger und fährt ihn ans Ziel', () => {
  let z = stand([['traeger', 'A', 5, 2, LEER], ['kundschafter', 'A', 1, 0], ['roboter', 'B', 11, 0]], { ziel: { art: 'erreichen', seite: 'A', runde: 30, x: 10, y: 8, anzahl: 1, wer: 'traeger' } });
  let geborgen = 0;
  while (!z.sieger && z.runde < 20) { const n = runde(z, B.planeZug(z, 'mittel', 1), []); geborgen += n.ereignisse.filter(e => e.art === 'bemannt').length; z = n.zustand; }
  assert.equal(geborgen, 1); assert.equal(z.sieger, 'A'); assert.equal(z.grund, 'erreicht');
});
test('Muss ein Träger überleben, bleibt er beim Hauptquartier, sonst fährt er mit', () => {
  const HQ = [{ art: 'hq', x: 0, y: 0, seite: 'A' }, { art: 'hq', x: 11, y: 0, seite: 'B' }], E = [['traeger', 'A', 1, 2], ['zerstoerer', 'A', 3, 3], ['roboter', 'B', 11, 1]];
  const weit = ziel => { let z = stand(E, { ziel, gebaeude: HQ }); for (let i = 0; i < 12 && !z.sieger; i++) z = runde(z, z.phase === 1 ? B.planeZug(z, 'mittel', 1) : [], []).zustand; const t = von(z, 'traeger'); return abstand(t.x, t.y, 0, 0); };
  const treu = weit({ art: 'halten', seite: 'A', runde: 30, wer: 'traeger', retten: 1 }), frei = weit({ art: 'hq', seite: 'A', runde: 30 });
  assert.ok(treu <= 3, `${treu} Felder`); assert.ok(frei > treu, `${frei} statt ${treu}`);
});
test('Spielstände mit verlassenem Schiff und Schiffsziel sind gültig, Unsinn nicht', () => {
  for (const n of ['s3', 's5']) {
    const p = aendern => { const z = R.neuePartie(lies(`missionen/${n}.json`), n); aendern(z); return mangel({ zustand: z, schritt: 'zug', zuege: [], angriffe: [], bot: null }, D, [n]); };
    assert.equal(p(() => {}), null, n); for (const f of [z => { z.ziel.wer = 'panzer'; }, z => { z.ziel.wer = 'quatsch'; }, z => { z.einheiten[0].verlassen = 'ja'; }]) assert.ok(p(f), n + f);
  }
});
test('Kartenprüfung: Ein verlassenes Schiff ohne Land daneben fällt auf', () => {
  const k = lies('missionen/s3.json'); assert.deepEqual(pruefe(k, D).fehler, []);
  Object.assign(k.einheiten.find(u => u.verlassen), { x: 11, y: 17 }); assert.match(pruefe(k, D).fehler.join('\n'), /Verlassenes Schiff/);
});
