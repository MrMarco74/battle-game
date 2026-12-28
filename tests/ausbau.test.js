// Stellungen in Karten, Spielständen und Bauliste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { mangel } from '../app/staende.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D);
const KARTEN = ['abhang', 'taeler', 'senke'], partie = (k, o) => ({ zustand: R.neuePartie(lies(`karten/${k}.json`), k, o), schritt: 'zug', zuege: [], angriffe: [], bot: null });
const bunker = z => z.gebaeude.filter(g => g.art === 'bunker');

test('Bunker stehen nur mit Stellungen auf der Karte, spiegelgleich und auf betretbarem Boden', () => {
  for (const k of ['taeler', 'senke']) {
    assert.equal(bunker(partie(k).zustand).length, 0, k);
    const z = partie(k, { ausbau: true }).zustand, L = bunker(z); assert.equal(L.length, 2, k);
    for (const g of L) {
      assert.equal(g.seite, null); assert.ok(L.some(h => h.x === z.breite - 1 - g.x && h.y === z.hoehe - 1 - g.y), k);
      assert.equal(z.gebaeude.filter(h => h.x === g.x && h.y === g.y).length, 1); assert.ok(!'~G'.includes(z.gelaende[g.y][g.x]));
    }
  }
});
test('Neue Einheiten sind nur mit Stellungen baubar', () => {
  const neu = Object.keys(D.einheiten).filter(n => D.einheiten[n].ausbau), ohne = partie('taeler').zustand, mit = partie('taeler', { ausbau: true }).zustand; assert.equal(neu.length, 6);
  for (const s of ['A', 'B']) { assert.ok(!R.baubar(s, ohne).some(n => neu.includes(n))); assert.equal(R.baubar(s, mit).filter(n => neu.includes(n)).length, 3); }
});
test('Spielstände mit Stellungen lassen sich laden, beschädigte nicht', () => {
  const p = () => { const q = partie('taeler', { ausbau: true }); q.zustand.minen.push({ x: 4, y: 11, seite: 'A' }); q.zustand.sperren.push({ x: 3, y: 10 }); return q; };
  assert.equal(mangel(p(), D, KARTEN), null); assert.equal(mangel(partie('taeler'), D, KARTEN), null);
  for (const kaputt of [z => { z.minen[0].seite = 'C'; }, z => { z.minen[0].x = 'x'; }, z => { z.sperren = null; }, z => { delete z.minen; }, z => { delete z.ausbau; }, z => { z.sperren.push(null); }]) {
    const q = p(); kaputt(q.zustand); assert.notEqual(mangel(q, D, KARTEN), null, String(kaputt));
  }
});
