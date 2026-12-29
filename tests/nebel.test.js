import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln, RUNDEN_MAX } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R);
function stand(einheiten, { gelaende, gebaeude = [], phase = 1, runde = 1, material = 0 } = {}) {
  const g = gelaende ?? Array(4).fill('EEEEEEEEEE');
  const z = R.neuePartie({ breite: 10, hoehe: g.length, material, gebaeude, gelaende: g, einheiten: einheiten.map(([typ, seite, x, y]) => ({ typ, seite, x, y })) }, 'test', { nebel: true });
  z.phase = phase; z.runde = runde;
  return z;
}
const zug = (id, x, y) => ({ art: 'zug', id, x, y });
const ids = z => z.einheiten.map(u => u.id);
const arten = E => E.map(e => e.art);
const fern = ['berger', 'B', 9, 3]; // hält die Partie am Laufen

test('Ohne Nebel bleibt der Stand frei von neuen Feldern', () => {
  const k = lies('karten/abhang.json'), z = R.neuePartie(k, 'abhang');
  const nach = R.loeseAuf(z, B.planeZug(z, 'mittel', 1), B.planeAngriff(z, 'mittel', 1)).zustand;
  for (const s of [z, nach]) { assert.ok(!('nebel' in s) && !('spuren' in s) && !('blick' in s)); assert.ok(!s.einheiten.some(u => 'blitz' in u)); }
});

test('Sichtweite: Panzer 3, Kundschafter 4, nachts eins weniger', () => {
  const sieht = (typ, x, runde) => { const z = stand([[typ, 'A', 0, 1], ['roboter', 'B', x, 1]], { runde }); return R.sieht(z, 'A', z.einheiten[1]); };
  assert.deepEqual([sieht('panzer', 3, 1), sieht('panzer', 4, 1), sieht('kundschafter', 4, 1), sieht('kundschafter', 5, 1)], [true, false, true, false]);
  assert.deepEqual([sieht('panzer', 2, 5), sieht('panzer', 3, 5), sieht('kundschafter', 3, 5), sieht('kundschafter', 4, 5)], [true, false, true, false]);
});

test('Im Wald sieht man Bodeneinheiten nur von daneben, Flieger wie sonst', () => {
  const g = ['EEEEEEEEEE', 'EWWEEEEEEE', 'EEEEEEEEEE', 'EEEEEEEEEE'];
  const sieht = (typ, x) => { const z = stand([['kundschafter', 'A', 0, 1], [typ, 'B', x, 1]], { gelaende: g }); return R.sieht(z, 'A', z.einheiten[1]); };
  assert.deepEqual([sieht('roboter', 1), sieht('roboter', 2), sieht('drohne', 2)], [true, false, true]);
});

test('Ruinen versperren den Blick, die Straße entlang ist er frei, Flieger stört das nicht', () => {
  const g = ['EEEEEEEEEE', 'PPPPPPPPPP', 'PRPPPPPPPP', 'PPPPPPPPPP'];
  const sieht = (typ, y, ziel, x, G = g) => { const z = stand([[typ, 'A', 0, y], [ziel, 'B', x, y]], { gelaende: G }); return R.sieht(z, 'A', z.einheiten[1]); };
  assert.deepEqual([sieht('kundschafter', 1, 'roboter', 2), sieht('kundschafter', 2, 'roboter', 2)], [true, false]);
  assert.deepEqual([sieht('hubschrauber', 2, 'roboter', 2), sieht('kundschafter', 2, 'drohne', 2)], [true, true]);
  assert.equal(sieht('kundschafter', 2, 'roboter', 2, g.map(r => r.replace('R', 'T'))), true, 'Trümmer sind flach');
});
test('In einer Ruine sieht man Bodeneinheiten nur von daneben', () => {
  const g = ['EEEEEEEEEE', 'PRPRPPPPPP', 'EEEEEEEEEE', 'EEEEEEEEEE'];
  const sieht = (von, x) => { const z = stand([['kundschafter', 'A', von, 1], ['roboter', 'B', x, 1]], { gelaende: g }); return R.sieht(z, 'A', z.einheiten[1]); };
  assert.deepEqual([sieht(0, 1), sieht(2, 3), sieht(5, 3)], [true, true, false]);
});
test('Sicht ist gegenseitig, auch zwischen Ruinen', () => {
  const g = ['PRPPRPPRPP', 'PPPRPPRPPP', 'RPPPPRPPRP', 'PPRPPPPPPR'], frei = [];
  g.forEach((r, y) => [...r].forEach((c, x) => c === 'P' && frei.push([x, y])));
  for (const [a, b] of frei) for (const [x, y] of frei) if (a !== x || b !== y) { const z = stand([['kundschafter', 'A', a, b], ['kundschafter', 'B', x, y]], { gelaende: g }); assert.equal(R.sieht(z, 'A', z.einheiten[1]), R.sieht(z, 'B', z.einheiten[0]), `${a},${b} ${x},${y}`); }
});
test('Eigene Gebäude sehen zwei Felder weit', () => {
  const z = stand([['panzer', 'A', 9, 0], ['roboter', 'B', 2, 1], ['roboter', 'B', 3, 1]], { gebaeude: [{ art: 'mine', x: 0, y: 1, seite: 'A' }] });
  assert.deepEqual(z.einheiten.slice(1).map(v => R.sieht(z, 'A', v)), [true, false]);
});

test('Artillerie braucht einen Späher', () => {
  const ohne = stand([['raketen', 'A', 0, 1], ['roboter', 'B', 4, 1]], { phase: 2 });
  assert.deepEqual(R.ziele(ohne, 1), []);
  assert.throws(() => R.loeseAuf(ohne, [], [{ id: 1, ziel: 2 }]), /Ziel/);
  const mit = stand([['raketen', 'A', 0, 1], ['roboter', 'B', 4, 1], ['kundschafter', 'A', 1, 1]], { phase: 2 });
  assert.deepEqual(R.ziele(mit, 1).map(q => q.id), [2]);
});

test('Wer aus der Sicht fährt, wird nicht getroffen, auch nicht beim Lauern', () => {
  const g = ['EEEEEEEEEE', 'EEEEEWEEEE', 'EEEEEEEEEE', 'EEEEEEEEEE'];
  const z = stand([['raketen', 'A', 1, 1], ['roboter', 'B', 4, 1], ['kundschafter', 'A', 2, 1]], { gelaende: g, phase: 2 });
  const r = R.loeseAuf(z, [zug(2, 5, 1)], [{ id: 1, ziel: 2 }]);
  assert.ok(!arten(r.ereignisse).includes('angriff'));
});

test('Planung und erreichbare Felder verraten keinen ungesehenen Gegner', () => {
  const g = ['EEEEEEEEEE', 'GGGGGGGGGG'], mit = stand([['gelaende', 'A', 0, 0], ['roboter', 'B', 4, 0]], { gelaende: g }), ohne = stand([['gelaende', 'A', 0, 0]], { gelaende: g });
  assert.ok(R.erreichbar(ohne, 1).some(f => f.x > 4));
  assert.deepEqual(R.erreichbar(mit, 1), R.erreichbar(ohne, 1));
  assert.deepEqual(R.plane(mit, [zug(1, 5, 0)]).ereignisse, R.plane(ohne, [zug(1, 5, 0)]).ereignisse);
  assert.deepEqual(ids(R.sicht(mit, 'A')), [1]);
});

test('Hinterhalt: Halt vor dem ungesehenen Gegner', () => {
  const z = stand([['gelaende', 'A', 0, 0], ['roboter', 'B', 4, 0]], { gelaende: ['EEEEEEEEEE', 'GGGGGGGGGG'] });
  const r = R.loeseAuf(z, [zug(1, 5, 0)], []);
  assert.deepEqual(r.ereignisse.filter(e => ['bewegt', 'hinterhalt'].includes(e.art)), [
    { art: 'bewegt', id: 1, weg: [[0, 0], [1, 0], [2, 0], [3, 0]] }, { art: 'hinterhalt', id: 1, gegner: 2, x: 4, y: 0 }]);
  assert.equal(R.einheit(r.zustand, 1).x, 3);
  assert.ok(arten(r.ereignisse).includes('angriff'), 'der Gegner lauert');
});

test('Nach einem Hinterhalt stapelt sich niemand, und der Trupp steigt nicht ins Leere', () => {
  const g = ['EEEEEEEEEE', 'GGGGGGGGGG'];
  const z = stand([['gelaende', 'A', 2, 0], ['panzer', 'A', 1, 0], ['berger', 'B', 6, 0]], { gelaende: g });
  const r = R.loeseAuf(z, [zug(1, 7, 0), zug(2, 5, 0)], []).zustand;
  assert.deepEqual(r.einheiten.map(u => u.x), [5, 4, 6]);
  const t = stand([['depot', 'A', 1, 0], ['kundschafter', 'A', 0, 0], ['berger', 'B', 5, 0]], { gelaende: g });
  const weit = Math.max(...R.erreichbar(t, 1).map(f => f.x)); assert.ok(weit >= 5);
  const s = R.loeseAuf(t, [zug(1, weit, 0)], []).zustand;
  assert.equal(R.einheit(s, 1).x, 4);
});

test('Feuer verrät den Schützen bis zu seiner nächsten Bewegung oder eine Phase lang', () => {
  const g = ['EEEEEEEEEE', 'EEEEEEEEEE', 'EEEEEEEEEE', 'EEEEEEEEEE'];
  const z = stand([['panzer', 'A', 0, 1], ['geschuetz', 'B', 5, 1], ['spinne', 'B', 4, 1]], { gelaende: g });
  assert.ok(!R.sieht(z, 'A', z.einheiten[1]));
  const nach = R.loeseAuf(z, [], [{ id: 2, ziel: 1 }]).zustand;
  assert.ok(R.sieht(nach, 'A', R.einheit(nach, 2)));
  assert.ok(R.sicht(nach, 'A').einheiten.some(u => u.id === 2));
  const weg = R.erreichbar(R.sicht(nach, 'B'), 2).find(f => f.x >= 5);
  const spaeter = R.loeseAuf(nach, [zug(2, weg.x, weg.y)], []).zustand;
  assert.ok(!R.sieht(spaeter, 'A', R.einheit(spaeter, 2)));
});

test('Letzte Sichtungen merkt sich jede Seite für sich und vergisst sie wieder', () => {
  let z = stand([['panzer', 'A', 0, 1], ['spinne', 'B', 3, 1], fern], { phase: 2 });
  const weg = R.erreichbar(z, 2).find(f => f.x >= 6);
  z = R.loeseAuf(z, [zug(2, weg.x, weg.y)], [{ id: 1, ziel: null }]).zustand;
  assert.deepEqual(z.spuren.A, [], 'das alte Feld liegt offen und ist leer');
  z = stand([['kundschafter', 'A', 0, 1], ['roboter', 'B', 4, 1], fern]);
  z = R.loeseAuf(z, [], []).zustand; // B bleibt, A verliert ihn nachts
  z.runde = 4;
  z = R.loeseAuf(z, [], []).zustand;
  assert.deepEqual([z.runde, z.spuren.A], [5, [{ id: 2, typ: 'roboter', x: 4, y: 1, runde: 4 }]]);
  assert.deepEqual(R.sicht(z, 'B').spuren.A, [], 'der Gegner erfährt nicht, was wir wissen');
  for (let i = 0; i < 4; i++) { z.runde = 6; z.phase = 1; z = R.loeseAuf(z, [], []).zustand; }
  z.runde = 9; z.phase = 2; z.nebel = true; z.einheiten[0].x = 9; z.einheiten[0].y = 0;
  assert.equal(R.loeseAuf(z, [], []).zustand.spuren.A.length, 0);
});

test('Wahrnehmung: keine Kennung und kein Feld eines Gegners, der verborgen blieb', () => {
  const z = stand([['panzer', 'A', 0, 1], ['berger', 'B', 7, 1], ['roboter', 'B', 6, 2]], { phase: 2 });
  const zuege = [zug(2, 8, 1), zug(3, 7, 2)];
  const r = R.loeseAuf(z, zuege, []), w = R.wahrnehmung(z, r.zustand, r.ereignisse, 'A');
  assert.deepEqual([ids(w.vorher), w.ereignisse], [[1], []]);
});

test('Wahrnehmung: Wer auftaucht, läuft erst ab dem ersten eingesehenen Feld ins Bild', () => {
  const g = ['EEEEEEEEEE', 'GGGGGGGGGG'], z = stand([['panzer', 'A', 0, 0], ['roboter', 'B', 5, 0]], { gelaende: g, phase: 2 });
  const r = R.loeseAuf(z, [zug(2, 2, 0)], [{ id: 1, ziel: null }]), w = R.wahrnehmung(z, r.zustand, r.ereignisse, 'A');
  assert.deepEqual(w.ereignisse[0], { art: 'bewegt', id: 2, weg: [[3, 0], [2, 0]] });
  assert.deepEqual(w.vorher.einheiten.map(u => [u.id, u.x]), [[1, 0], [2, 3]]);
});

test('Der Bot plant im Nebel nur mit dem, was er sieht', () => {
  const k = lies('karten/taeler.json'), z = R.neuePartie(k, 'taeler', { nebel: true });
  for (const stufe of ['leicht', 'mittel', 'schwer']) for (const [seite, tu] of [['A', 'planeZug'], ['B', 'planeAngriff']]) {
    assert.deepEqual(B[tu](z, stufe, 3), B[tu](R.sicht(z, seite), stufe, 3));
  }
});

for (const k of ['abhang', 'taeler', 'senke']) test(`Bot im Nebel: gültige Partien auf ${k}, Wahrnehmung ohne Lücken`, () => {
  const karte = lies(`karten/${k}.json`);
  for (const [a, b, saat] of [['mittel', 'mittel', 1], ['leicht', 'mittel', 2], ['mittel', 'leicht', 3]]) {
    let z = R.neuePartie(karte, k, { nebel: true });
    while (!z.sieger) {
      const st = { A: a, B: b }, r = R.loeseAuf(z, B.planeZug(z, st[R.ziehende(z)], saat), B.planeAngriff(z, st[R.angreifende(z)], saat));
      for (const s of ['A', 'B']) {
        const w = R.wahrnehmung(z, r.zustand, r.ereignisse, s), da = new Set(ids(w.vorher)), bekannt = new Set(ids(R.sicht(z, s)));
        for (const e of w.ereignisse) { if (['gebaut', 'getrieben'].includes(e.art)) da.add(e.id); if (['bewegt', 'angriff', 'repariert'].includes(e.art)) assert.ok(da.has(e.id), `${e.art} ${e.id}`); }
        for (const id of da) if (!bekannt.has(id)) assert.ok(w.ereignisse.some(e => e.id === id || e.ziel === id || e.gegner === id), `${id} taucht grundlos auf`);
      }
      const felder = r.zustand.einheiten.filter(u => u.in === null).map(u => u.x + ',' + u.y);
      assert.equal(new Set(felder).size, felder.length, 'nie zwei auf einem Feld');
      z = r.zustand; assert.ok(z.runde <= RUNDEN_MAX);
    }
  }
});
test('Bot: Schwer plant im Nebel gültig', () => { let z = R.neuePartie(lies('karten/senke.json'), 'senke', { nebel: true }); for (let n = 0; n < 6 && !z.sieger; n++) z = R.loeseAuf(z, B.planeZug(z, 'schwer', 5), B.planeAngriff(z, 'schwer', 5)).zustand; });

test('Zwischenstände der Planung enthalten keinen ungesehenen Gegner', () => {
  const z = stand([['panzer', 'A', 0, 1], ['roboter', 'B', 9, 1]]), eigene = [z.einheiten[0].id];
  assert.deepEqual(ids(R.plane(z, []).zustand), eigene);
  assert.deepEqual(ids(R.planung(z).zustand), eigene);
});

test('Die Sicht verrät keine angekündigte Verstärkung und keinen Sieg über ungesehene Gegner', () => {
  const z = stand([['panzer', 'A', 0, 1], ['roboter', 'B', 9, 1]]);
  z.wellen = [{ seite: 'B', runde: 5, einheiten: [{ typ: 'roboter', x: 9, y: 0 }] }];
  const s = R.sicht(z, 'A');
  assert.ok(!('wellen' in s));
  assert.equal(R.loeseAuf(s, [], []).zustand.sieger ?? null, null);
});

test('Ist der Platz zum Aussteigen verdeckt besetzt, bleibt der Trupp an Bord und es gibt eine Meldung', () => {
  const z = stand([['depot', 'A', 1, 1], ['kundschafter', 'A', 1, 1], ['roboter', 'B', 2, 1]], { gelaende: ['EEEEEEEEEE', 'EEWEEEEEEE', 'EEEEEEEEEE', 'EEEEEEEEEE'] });
  const [f, k, r] = z.einheiten; k.in = f.id; k.seit = 0;
  // Direkt daneben sieht man auch in den Wald, deshalb steht der Gegner erst beim Ausführen dort: das Fahrzeug fährt an ihn heran.
  f.x = k.x = 0; r.x = 2;
  const ziel = R.erreichbar(R.sicht(z, 'A'), f.id).find(e => e.x === 1 && e.y === 1);
  assert.ok(ziel); assert.ok(!ids(R.sicht(z, 'A')).includes(r.id));
  const { zustand, ereignisse } = R.loeseAuf(z, [zug(f.id, 1, 1), { art: 'aussteigen', id: k.id, x: 2, y: 1 }], []);
  assert.ok(ereignisse.some(e => e.art === 'verhindert' && e.id === k.id));
  assert.equal(R.einheit(zustand, k.id).in, f.id);
});

test('Der Verrat durch Feuer endet nach einer Phase ohne Schuss', () => {
  const z = stand([['panzer', 'A', 0, 1], fern]); z.einheiten[0].blitz = true;
  assert.ok(!('blitz' in R.loeseAuf(z, [], []).zustand.einheiten[0]));
});

test('Der Bot wählt beim Angriff kein Ziel, das er nicht sieht', () => {
  for (const stufe of ['leicht', 'mittel', 'schwer']) {
    const z = stand([['geschuetz', 'B', 0, 1], ['panzer', 'A', 4, 1], ['panzer', 'A', 9, 3]]), g = z.einheiten[0], v = z.einheiten[1];
    assert.ok(!R.sieht(z, 'B', v));
    const L = B.planeAngriff(z, stufe, 1);
    assert.ok(!L.some(a => a.id === g.id && a.ziel === v.id), stufe);
    const ohne = { ...z, einheiten: z.einheiten.filter(u => u !== v) };
    assert.deepEqual(L, B.planeAngriff(ohne, stufe, 1), stufe);
  }
});
test('Ein eingenommenes Gebäude in Ruinen versperrt nichts, und eine freie Seite genügt für den Blick', () => {
  const g = ['EEEEEEEEEE', 'PPPPPPPPPP', 'PRPPPPPPPP', 'PPPPPPPPPP'], sieht = (gebaeude, von, nach, G = g) => { const z = stand([['kundschafter', 'A', ...von], ['roboter', 'B', ...nach]], { gelaende: G, gebaeude }); return R.sieht(z, 'A', z.einheiten[1]); };
  assert.equal(sieht([], [0, 2], [2, 2]), false); assert.equal(sieht([{ art: 'mine', x: 1, y: 2, seite: null }], [0, 2], [2, 2]), true);
  // Senkrecht zwei Reihen weiter läuft die Linie genau zwischen zwei Feldern hindurch.
  assert.equal(sieht([], [4, 1], [4, 3], ['EEEEEEEEEE', 'PPPPPPPPPP', 'PPPPRPPPPP', 'PPPPPPPPPP']), true, 'eine Ruine');
  assert.equal(sieht([], [4, 1], [4, 3], ['EEEEEEEEEE', 'PPPPPPPPPP', 'PPPPRRPPPP', 'PPPPPPPPPP']), false, 'beide Ruinen');
});
