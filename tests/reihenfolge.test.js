// Der Plan des Computers darf nicht davon abhängen, in welcher Reihenfolge ein Browser beim Sortieren vergleicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R);

/** Stabil wie das Original, vergleicht aber von hinten nach vorn. */
function andersSortiert(tu) {
  const alt = Array.prototype.sort;
  Array.prototype.sort = function (f = (a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)) {
    const aus = [];
    for (let i = this.length - 1; i >= 0; i--) { let n = 0; while (n < aus.length && f(aus[n], this[i]) < 0) n++; aus.splice(n, 0, this[i]); }
    for (let i = 0; i < aus.length; i++) this[i] = aus[i];
    return this;
  };
  try { return tu(); } finally { Array.prototype.sort = alt; }
}

test('An Sperren zählt für jede Einheit ihre eigene Bewegung, egal wer zuerst gefragt wird', () => {
  for (const [karte, dicht] of [['senke', 2], ['senke', 9], ['taeler', 2], ['taeler', 9], ['abhang', 2], ['abhang', 9]]) {
    let z = R.neuePartie(lies(`karten/${karte}.json`), karte, { ausbau: true });
    // Je Antrieb langsame und schnelle Einheiten mischen, sonst gibt es nichts zu verwechseln.
    const misch = Object.keys(D.einheiten).filter(k => !['rad', 'kette', 'fuss', 'luft'].includes(D.einheiten[k].antrieb) && !D.einheiten[k].treibt);
    z.einheiten.forEach((u, i) => { u.typ = misch[i % misch.length]; });
    let n = 0;
    for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++)
      if (++n % dicht && !R.gebaeudeAuf(z, x, y) && !R.aufFeld(z, x, y) && R.gelaendeAuf(z, x, y).kosten.fuss !== null) z.sperren.push({ x, y });
    for (let i = 0; i < 20 && !z.sieger; i++) {
      const zug = B.planeZug(z, 'mittel', i), angriff = B.planeAngriff(z, 'mittel', i);
      assert.deepEqual(andersSortiert(() => B.planeZug(z, 'mittel', i)), zug, `${karte}, Phase ${i}: Zug`);
      assert.deepEqual(andersSortiert(() => B.planeAngriff(z, 'mittel', i)), angriff, `${karte}, Phase ${i}: Angriff`);
      z = R.loeseAuf(z, zug, angriff).zustand;
    }
  }
});

test('Sitzt ein Trupp in einem verborgenen fremden Fahrzeug, kann er nicht aussteigen', () => {
  const z = R.neuePartie(lies('karten/senke.json'), 'senke', {}), u = z.einheiten.find(e => e.typ === 'kundschafter') ?? z.einheiten[0];
  u.in = 9999; u.seit = 0;
  assert.deepEqual(R.aussteigen(z, u.id), []);
});
