// Der Computer darf im Nebel nichts wissen, was seine Seite nicht sieht.
// Probe: Alles Verborgene heimlich ändern. Der Plan muss gleich bleiben.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R);
const kopie = o => JSON.parse(JSON.stringify(o)), gegner = s => (s === 'A' ? 'B' : 'A');

/** Verändert, was seite nicht sehen kann. art: weg | wund | material */
function faelsche(z, seite, art) {
  const f = kopie(z), g = gegner(seite), verborgen = new Set(z.einheiten.filter(u => !R.sieht(z, seite, u)).map(u => u.id));
  if (art === 'weg') f.einheiten = f.einheiten.filter(u => !verborgen.has(u.id) && !verborgen.has(u.in));
  if (art === 'wund') for (const u of f.einheiten) if (verborgen.has(u.id)) { u.lp = 1; u.ep = 700; u.gefahren = !u.gefahren; }
  if (art === 'material') { f.material[g] += 5000; f.spuren[g] = []; f.wellen = [{ seite: g, runde: z.runde + 1, einheiten: [{ typ: 'roboter', x: 0, y: 0 }] }]; }
  return { stand: f, verborgen: verborgen.size };
}

for (const [karte, stufe, phasen] of [['senke', 'leicht', 24], ['taeler', 'mittel', 24], ['senke', 'mittel', 24], ['senke', 'schwer', 8]]) {
  test(`Bot ${stufe} auf ${karte}: Verborgenes ändert seinen Plan nicht`, () => {
    let z = R.neuePartie(lies(`karten/${karte}.json`), karte, { nebel: true }), geprueft = 0;
    for (let n = 0; n < phasen && !z.sieger; n++) {
      const zug = B.planeZug(z, stufe, 7), angriff = B.planeAngriff(z, stufe, 7);
      for (const art of ['weg', 'wund', 'material']) {
        const a = faelsche(z, R.ziehende(z), art), b = faelsche(z, R.angreifende(z), art);
        assert.deepEqual(B.planeZug(a.stand, stufe, 7), zug, `Zug, ${art}, Runde ${z.runde}`);
        assert.deepEqual(B.planeAngriff(b.stand, stufe, 7), angriff, `Angriff, ${art}, Runde ${z.runde}`);
        geprueft += a.verborgen + b.verborgen;
      }
      z = R.loeseAuf(z, zug, angriff).zustand;
    }
    assert.ok(geprueft > 50, 'Es gab genug Verborgenes zu prüfen: ' + geprueft);
  });
}
