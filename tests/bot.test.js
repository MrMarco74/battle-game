import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln, RUNDEN_MAX } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), B = macheBot(D, R);
const karten = Object.fromEntries(['abhang', 'taeler', 'senke'].map(k => [k, lies(`karten/${k}.json`)]));

function partie(k, a, b, saat, phasen = Infinity) {
  let z = R.neuePartie(karten[k], k); const st = { A: a, B: b };
  // loeseAuf wirft bei jedem unerlaubten Befehl
  for (let n = 0; !z.sieger && n < phasen; n++) {
    const vorher = JSON.stringify(z);
    const zuege = B.planeZug(z, st[R.ziehende(z)], saat), angriffe = B.planeAngriff(z, st[R.angreifende(z)], saat);
    assert.equal(JSON.stringify(z), vorher, 'Der Bot verändert die Stellung nicht');
    z = R.loeseAuf(z, zuege, angriffe).zustand;
    assert.ok(z.runde <= RUNDEN_MAX);
  }
  return z;
}
for (const k of Object.keys(karten)) test(`Bot: gültige Partien auf ${k}`, () => {
  for (let i = 1; i <= 3; i++) { assert.ok(partie(k, 'leicht', 'mittel', i).sieger); assert.ok(partie(k, 'mittel', 'leicht', i).sieger); }
});
test('Bot: Schwer plant auf jeder Karte gültig', () => { for (const k of Object.keys(karten)) partie(k, 'schwer', 'schwer', 5, 6); });
test('Bot: gleiche Saat, gleiche Partie', () => assert.deepEqual(partie('abhang', 'schwer', 'mittel', 9, 8), partie('abhang', 'schwer', 'mittel', 9, 8)));
test('Bot: Mittel schlägt Leicht deutlich', () => {
  let n = 0;
  for (let i = 1; i <= 8; i++) { if (partie('taeler', 'mittel', 'leicht', i * 31).sieger === 'A') n++; if (partie('taeler', 'leicht', 'mittel', i * 31).sieger === 'B') n++; }
  assert.ok(n >= 13, `${n} von 16`);
});
