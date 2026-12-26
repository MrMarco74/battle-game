import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { neueKampagne, stelleAuf, nachMission } from '../regeln/kampagne.js';
import { MISSIONEN } from '../app/missionen.js';
import { mangel, kampagneGut, packe, entpacke } from '../app/staende.js';
const lies = p => JSON.parse(readFileSync(new URL(`../daten/${p}.json`, import.meta.url)));
const D = { einheiten: lies('einheiten'), gelaende: lies('gelaende') }, R = macheRegeln(D), bot = macheBot(D, R);
const neu = i => R.neuePartie(lies(`missionen/${MISSIONEN[i].datei}`), MISSIONEN[i].datei);
const leer = z => R.loeseAuf(z, [], []).zustand;
const NAMEN = MISSIONEN.map(m => m.datei);

test('Missionskarten: Einheiten stehen auf befahrbaren, freien Feldern', () => {
  MISSIONEN.forEach((m, i) => {
    const z = neu(i), felder = new Set(z.einheiten.map(u => `${u.x},${u.y}`));
    assert.equal(felder.size, z.einheiten.length, m.datei);
    for (const u of z.einheiten) assert.notEqual(D.gelaende[z.gelaende[u.y][u.x]].kosten[D.einheiten[u.typ].antrieb] ?? null, null, `${m.datei} ${u.typ}`);
  });
});
test('Erreichen: Bodeneinheit auf dem Feld gewinnt, fliegende und fremde nicht', () => {
  for (const [typ, seite, sieger] of [['kundschafter', 'A', 'A'], ['hubschrauber', 'A', null], ['roboter', 'B', null]]) {
    const z = neu(0); z.einheiten = z.einheiten.filter(u => u.y > 5); z.einheiten.push({ ...z.einheiten[0], id: 99, typ, seite, x: z.ziel.x, y: z.ziel.y }, { ...z.einheiten[0], id: 98, typ: 'spinne', seite: 'B', x: 0, y: 4 });
    const n = leer(z); assert.equal(n.sieger, sieger, typ); if (sieger) assert.equal(n.grund, 'erreicht');
  }
});
test('Zeitgrenze: Halten gewinnt, Erreichen und Einnehmen verlieren', () => {
  [['B', 'zeit'], ['A', 'gehalten'], ['B', 'zeit']].forEach(([sieger, grund], i) => {
    const z = neu(i); z.runde = z.ziel.runde; z.phase = 1;
    const mitte = leer(z); assert.equal(mitte.sieger, null); const n = leer(mitte);
    assert.deepEqual([n.sieger, n.grund], [sieger, grund], MISSIONEN[i].datei);
  });
});
test('Kampagne läuft durch, Stände sind gültig, Einzelplätze nehmen keine Missionen an', () => {
  let stand = neueKampagne('A');
  MISSIONEN.forEach((m, i) => {
    const { zustand, reserve } = stelleAuf(stand, neu(i));
    const p = { bot: { seite: 'B', stufe: 'mittel', saat: 1 }, kampagne: { mission: i, stufe: 'mittel', stand, reserve }, zustand, schritt: 'zug', zuege: [], angriffe: [], letzte: null };
    assert.equal(mangel(JSON.parse(JSON.stringify(p)), D, NAMEN), null);
    assert.throws(() => entpacke(packe(p, 'x'), D, ['abhang']));
    let z = zustand; for (let k = 0; k < 4 && !z.sieger; k++) z = R.loeseAuf(z, bot.planeZug(z, 'mittel', 1), bot.planeAngriff(z, 'mittel', 1)).zustand;
    stand = nachMission(stand, { ...z, sieger: 'A' }, reserve, i);
    assert.ok(kampagneGut(JSON.parse(JSON.stringify({ mission: i + 1, stufe: 'mittel', stand })), D, 3));
  });
  assert.ok(stand.kader.length > 0);
  assert.ok(!kampagneGut({ mission: 9, stufe: 'mittel', stand }, D, 3));
  assert.ok(!kampagneGut({ mission: 1, stufe: 'mittel', stand: { ...stand, kader: [{ typ: '<b>', ep: 1 }] } }, D, 3));
});
