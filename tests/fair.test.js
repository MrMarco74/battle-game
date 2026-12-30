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

/** Verändert, was seite nicht sehen kann. art: weg | wund | material | arm | stellung */
function faelsche(z, seite, art) {
  const f = kopie(z), g = gegner(seite), verborgen = new Set(z.einheiten.filter(u => !R.sieht(z, seite, u)).map(u => u.id));
  if (art === 'weg') f.einheiten = f.einheiten.filter(u => !verborgen.has(u.id) && !verborgen.has(u.in));
  if (art === 'wund') for (const u of f.einheiten) if (verborgen.has(u.id)) { u.lp = 1; u.ep = 700; u.gefahren = !u.gefahren; }
  if (art === 'wund' && z.meer) for (const u of f.einheiten) if (u.seite === g && R.fliegt(u)) u.sprit = u.sprit === 0 ? 2 : 0; // Der Treibstoff des Gegners ist auch dann geheim, wenn man den Flieger sieht
  if (art === 'material') { f.material[g] += 5000; f.spuren[g] = []; f.wellen = [{ seite: g, runde: z.runde + 1, einheiten: [{ typ: 'roboter', x: 0, y: 0 }] }]; }
  if (art === 'arm') { f.material[g] = 0; f.naechsteId += 7; f.gesperrt = { ...f.gesperrt, [g]: ['roboter', 'panzer', 'jaeger', 'haubitze'] }; if (seite === 'B') f.misstrauen = 9; for (const u of f.einheiten) if (u.id % 5 === 0) u.wechselt = z.runde + 1; }
  if (art === 'stellung' && f.satellit) { // fremde Minen, fremde Aufklärung und wann der Gegner seine Satelliten wieder hat
    f.minen = f.minen.filter(m => m.seite === seite || R.sicht(z, seite).minen.some(q => q.x === m.x && q.y === m.y));
    f.signale = f.signale.filter(q => q.seite === seite || q.art === 'stoerung'); f.signale.push({ art: 'aufklaerung', seite: g, x: 5, y: 5, rest: 2 }); f.satellit[g] = 99;
  }
  return { stand: f, verborgen: verborgen.size };
}

for (const [karte, stufe, phasen, ausbau = false] of [['senke', 'leicht', 24], ['taeler', 'mittel', 24], ['senke', 'mittel', 24], ['senke', 'schwer', 8], ['taeler', 'mittel', 24, true], ['senke', 'mittel', 24, true], ['taeler', 'schwer', 8, true], ['kronwerk', 'mittel', 30], ['kronwerk', 'schwer', 10], ['inselmeer', 'mittel', 24], ['inselmeer', 'schwer', 6]]) {
  test(`Bot ${stufe} auf ${karte}${ausbau ? ' mit Stellungen' : ''}: Verborgenes ändert seinen Plan nicht`, () => {
    let z = R.neuePartie(lies(`karten/${karte}.json`), karte, { nebel: true, ausbau }), geprueft = 0; const einsaetze = new Set();
    if (ausbau) z.gebaeude.find(g => g.art === 'zentrum').seite = 'A';
    for (let n = 0; n < phasen && !z.sieger; n++) {
      if (ausbau && n === 11) z.gebaeude.find(g => g.art === 'zentrum').seite = 'B';
      const zug = B.planeZug(z, stufe, 7), angriff = B.planeAngriff(z, stufe, 7);
      for (const b of zug) if (b.art === 'satellit') einsaetze.add(b.einsatz);
      for (const art of ['weg', 'wund', 'material', 'arm', 'stellung']) {
        const a = faelsche(z, R.ziehende(z), art), b = faelsche(z, R.angreifende(z), art);
        assert.deepEqual(B.planeZug(a.stand, stufe, 7), zug, `Zug, ${art}, Runde ${z.runde}`);
        assert.deepEqual(B.planeAngriff(b.stand, stufe, 7), angriff, `Angriff, ${art}, Runde ${z.runde}`);
        geprueft += a.verborgen + b.verborgen;
      }
      z = R.loeseAuf(z, zug, angriff).zustand;
    }
    if (ausbau) assert.ok(einsaetze.size, 'Die Satelliten kamen zum Einsatz');
    assert.ok(geprueft > (phasen > 8 ? 50 : 20), 'Es gab genug Verborgenes zu prüfen: ' + geprueft);
  });
}

// Die Bauwahl richtet sich nach gesehenen Panzern. Was im Nebel steht, darf sie auch dann nicht verraten, wenn es eine ganze Panzermasse ist.
test('Bauwahl: verborgene Panzer und Flieger ändern seinen Einkauf nicht, gesehene schon', () => {
  let z = R.neuePartie(lies('karten/taeler.json'), 'taeler', { nebel: true, ausbau: true }), geprueft = 0, anders = 0;
  for (let n = 0; n < 24 && !z.sieger; n++) {
    const s = R.ziehende(z), g = gegner(s), kauf = q => B.planeZug(q, 'mittel', 7).filter(b => b.art === 'bauen'), zug = B.planeZug(z, 'mittel', 7);
    const frei = []; for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if (z.gelaende[y][x] === 'E' && !R.aufFeld(z, x, y) && !R.gebaeudeAuf(z, x, y)) frei.push([x, y]);
    const dunkel = frei.filter(([x, y]) => !R.siehtFeld(z, s, x, y, false)), hell = frei.filter(([x, y]) => R.siehtFeld(z, s, x, y));
    const dazu = (felder, typ) => { const f = kopie(z); felder.slice(0, 6).forEach(([x, y], i) => f.einheiten.push({ ...kopie(z.einheiten.find(u => u.seite === g)), id: 900 + i, typ, x, y, in: null, blitz: false })); return f; };
    for (const typ of g === 'A' ? ['panzer', 'hubschrauber'] : ['roboter', 'drohne']) if (dunkel.length >= 6) {
      assert.deepEqual(kauf(dazu(dunkel, typ)), zug.filter(b => b.art === 'bauen'), `${typ}, Runde ${z.runde}`); geprueft++;
    }
    if (hell.length >= 6 && JSON.stringify(kauf(dazu(hell, g === 'A' ? 'panzer' : 'roboter'))) !== JSON.stringify(zug.filter(b => b.art === 'bauen'))) anders++;
    z = R.loeseAuf(z, zug, B.planeAngriff(z, 'mittel', 7)).zustand;
  }
  assert.ok(geprueft >= 20, 'geprüft: ' + geprueft); assert.ok(anders >= 3, 'Gesehene Panzer wirken: ' + anders);
});
