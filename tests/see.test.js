// Probe „See“: Schiffe, Landungsboote, Träger und Treibstoff.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { mangel } from '../app/staende.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R), INSEL = lies('karten/inselmeer.json');

// 9 x 6: oben Land mit Strand, dann flach, dann tief
const MEER = ['EEEEEEEEE', 'AAAAAAAAA', '~~~~~~~~~', 'MMMMMMMMM', 'MMMMMMMMM', 'MMMMMMMMM'];
function stand(einheiten, { gelaende = MEER, gebaeude = [], phase = 1, material = 0, nebel = false } = {}) {
  const z = R.neuePartie({ breite: gelaende[0].length, hoehe: gelaende.length, material, gebaeude, gelaende, einheiten: einheiten.map(([typ, seite, x, y]) => ({ typ, seite, x, y })) }, 'test', { nebel });
  einheiten.forEach((e, i) => Object.assign(z.einheiten[i], e[4]));
  z.phase = phase;
  return z;
}
const zug = (id, x, y) => ({ art: 'zug', id, x, y }), raus = (id, x, y) => ({ art: 'aussteigen', id, x, y });
const ziele = (z, id) => R.erreichbar(z, id).map(f => z.gelaende[f.y][f.x]).filter((v, i, L) => L.indexOf(v) === i).sort().join('');
/** Zieht für beide Seiten nichts, n Phasen lang. */
const warte = (z, n) => { for (let i = 0; i < n; i++) z = R.loeseAuf(z, [], []).zustand; return z; };
const hole = (z, id) => R.einheit(z, id);

test('Kampfschiffe fahren nur auf dem Wasser, Landungsboote auch an den Strand, Land geht nicht ins Meer', () => {
  assert.equal(ziele(stand([['zerstoerer', 'A', 4, 3], ['berger', 'B', 0, 0]]), 1), 'M~');
  assert.equal(ziele(stand([['landungsboot', 'A', 4, 3], ['berger', 'B', 0, 0]]), 1), 'AM~');
  assert.equal(ziele(stand([['panzer', 'A', 4, 0], ['berger', 'B', 0, 0]]), 1), 'AE');
});

test('Ein Hafen nimmt Schiffe und Landeinheiten auf', () => {
  const z = stand([['zerstoerer', 'A', 4, 2], ['panzer', 'A', 3, 0], ['berger', 'B', 8, 0]], { gebaeude: [{ art: 'hafen', seite: 'A', x: 4, y: 1 }] });
  for (const id of [1, 2]) assert.ok(R.erreichbar(z, id).some(f => f.x === 4 && f.y === 1));
});

test('Schiffe entstehen nur im Hafen, alles andere nur in der Fabrik', () => {
  const z = stand([['panzer', 'A', 0, 0], ['berger', 'B', 8, 0]], { material: 2000, gebaeude: [{ art: 'hafen', seite: 'A', x: 4, y: 1 }, { art: 'fabrik', seite: 'A', x: 2, y: 0 }] });
  assert.deepEqual(R.baubar('A', z, 'hafen').sort(), ['kanonenboot', 'landungsboot', 'traeger', 'uboot', 'zerstoerer']);
  assert.deepEqual(R.baubar('B', z, 'hafen').sort(), ['kreuzer', 'ponton', 'schwarmtraeger', 'schwimmdrohne', 'tauchdrohne']);
  assert.ok(!R.baubar('A', z).some(t => ['landungsboot', 'traeger', 'zerstoerer'].includes(t)));
  const gut = R.loeseAuf(z, [{ art: 'bauen', x: 4, y: 1, typ: 'zerstoerer' }], []).zustand;
  assert.ok(gut.einheiten.some(u => u.typ === 'zerstoerer' && u.x === 4 && u.y === 1));
  assert.throws(() => R.loeseAuf(z, [{ art: 'bauen', x: 2, y: 0, typ: 'zerstoerer' }], []), /nicht baubar/);
  assert.throws(() => R.loeseAuf(z, [{ art: 'bauen', x: 4, y: 1, typ: 'panzer' }], []), /nicht baubar/);
});

test('Landungsboot: lädt nur am Ufer, eine Bodeneinheit, keine Flieger und keine Schiffe', () => {
  const ein = (z, id) => R.erreichbar(z, id).some(f => f.einsteigen === 1);
  assert.ok(ein(stand([['landungsboot', 'A', 4, 1], ['panzer', 'A', 4, 0], ['berger', 'B', 8, 0]]), 2), 'Panzer am Strand');
  const flach = ['EEEEEEEEE', '~~~~~~~~~', ...MEER.slice(2)];
  const nah = stand([['landungsboot', 'A', 4, 1], ['spinne', 'B', 8, 0], ['kundschafter', 'A', 4, 0]], { gelaende: flach });
  assert.ok(!ein(nah, 3), 'Nicht vom Wasser aus');
  assert.ok(!ein(stand([['landungsboot', 'A', 4, 1], ['hubschrauber', 'A', 4, 0], ['berger', 'B', 8, 0]]), 2), 'Kein Flieger');
  const voll = stand([['landungsboot', 'A', 4, 1], ['panzer', 'A', 4, 0], ['gelaende', 'A', 3, 1, { in: 1, x: 4, y: 1 }], ['berger', 'B', 8, 0]]);
  assert.ok(!ein(voll, 2), 'Nur ein Platz');
});

test('Ein beladenes Fahrzeug darf nicht noch einmal verladen werden', () => {
  const lkw = Object.keys(D.einheiten).find(t => D.einheiten[t].partei === 'menschen' && D.einheiten[t].traegt === 'kundschafter');
  assert.ok(lkw);
  const z = stand([['landungsboot', 'A', 4, 1], [lkw, 'A', 4, 0], ['kundschafter', 'A', 4, 0], ['berger', 'B', 8, 0]]);
  assert.ok(R.erreichbar(z, 2).some(f => f.einsteigen === 1));
  z.einheiten[2].in = 2;
  assert.ok(!R.erreichbar(z, 2).some(f => f.einsteigen === 1));
});

test('Landungsboot: Fracht fährt mit und geht erst eine Runde später und nur am Ufer an Land', () => {
  let z = stand([['landungsboot', 'A', 4, 1], ['panzer', 'A', 4, 0], ['berger', 'B', 8, 0]]);
  let r = R.loeseAuf(z, [zug(2, 4, 1), zug(1, 4, 3)], []);
  assert.ok(r.ereignisse.some(e => e.art === 'eingestiegen' && e.id === 2 && e.in === 1));
  assert.deepEqual([hole(r.zustand, 2).in, hole(r.zustand, 2).x, hole(r.zustand, 2).y], [1, 4, 3]);
  z = R.loeseAuf(r.zustand, [], []).zustand; // Phase B
  assert.deepEqual(R.aussteigen(z, 2), [], 'Auf tiefem Wasser geht niemand von Bord');
  assert.throws(() => R.loeseAuf(z, [raus(2, 4, 1)], []), /Unerlaubter Befehl/);
  z = R.loeseAuf(z, [zug(1, 5, 1), raus(2, 5, 0)], []).zustand;
  assert.deepEqual([hole(z, 2).in, hole(z, 2).x, hole(z, 2).y], [null, 5, 0]);
});

test('Boot im flachen Wasser neben dem Strand: Einsteigen vom Sand, Aussteigen auf den Sand', () => {
  const ein = (z, id) => R.erreichbar(z, id).some(f => f.einsteigen === 1), B0 = ['berger', 'B', 8, 0];
  const z = stand([['landungsboot', 'A', 4, 2], ['kundschafter', 'A', 4, 1], B0]);
  assert.ok(ein(z, 2), 'Vom Strand daneben');
  const f = R.erreichbar(z, 2).find(f => f.einsteigen === 1);
  assert.deepEqual([f.x, f.y], [4, 2]);
  assert.ok(R.erreichbar(z, 2).every(f => f.einsteigen === 1 || z.gelaende[f.y][f.x] !== '~'), 'Sonst geht niemand ins Wasser');
  assert.ok(!ein(stand([['landungsboot', 'A', 4, 3], ['kundschafter', 'A', 4, 1], B0]), 2), 'Nicht weiter draußen');
  assert.ok(!ein(stand([['landungsboot', 'B', 4, 2], ['kundschafter', 'A', 4, 1], B0]), 2), 'Nicht in ein fremdes Boot');
  let r = R.loeseAuf(z, [zug(2, 4, 2)], []);
  assert.deepEqual([hole(r.zustand, 2).in, hole(r.zustand, 2).x, hole(r.zustand, 2).y], [1, 4, 2]);
  const w = warte(r.zustand, 1), felder = R.aussteigen(w, 2);
  assert.ok(felder.length > 0 && felder.every(({ x, y }) => w.gelaende[y][x] === 'A'), 'Aus dem Wasser nur auf den Strand');
  r = R.loeseAuf(w, [raus(2, felder[0].x, felder[0].y)], []);
  assert.deepEqual([hole(r.zustand, 2).in, hole(r.zustand, 2).x, hole(r.zustand, 2).y], [null, felder[0].x, felder[0].y]);
});

test('Neben tiefem Meer steigt niemand ein, und aus dem Wasser geht es nur auf Sand, nicht auf die Wiese', () => {
  const steil = ['EEEEEEEEE', 'AAAAAAAAA', 'MMMMMMMMM', 'MMMMMMMMM'], ecke = ['EEEEEEEEE', 'EEEEEEEEE', 'EEE~~~EEE', 'EEAMMMAEE', 'MMMMMMMMM'];
  const z = stand([['landungsboot', 'A', 4, 2], ['kundschafter', 'A', 4, 1], ['berger', 'B', 8, 0]], { gelaende: steil });
  assert.ok(!R.erreichbar(z, 2).some(f => f.einsteigen === 1));
  let n = 0;
  for (const x of [3, 5]) {
    const w = stand([['landungsboot', 'A', x, 2], ['kundschafter', 'A', x, 2, { in: 1 }], ['berger', 'B', 8, 0]], { gelaende: ecke });
    w.runde = 3;
    const f = R.aussteigen(w, 2); n += f.length;
    assert.ok(f.every(({ x, y }) => w.gelaende[y][x] === 'A'), JSON.stringify(f));
  }
  assert.ok(n > 0);
});

test('Kommt das Boot im Nebel nicht an, bleibt der Trupp am Strand und steht nicht im Wasser', () => {
  const E = structuredClone(D.einheiten);
  E.landungsboot.sicht = E.kundschafter.sicht = 1; // Kurzsichtig, damit der Kreuzer im Weg unentdeckt bleibt
  const Q = macheRegeln({ ...D, einheiten: E });
  const z = Q.neuePartie({ breite: 9, hoehe: 6, material: 0, gebaeude: [], gelaende: ['EEEEEEEEE', 'AAAAAAAAA', 'EEEE~EEEE', 'EEEEMEEEE', 'EEEEMEEEE', 'MMMMMMMMM'],
    einheiten: [['landungsboot', 'A', 4, 5], ['kundschafter', 'A', 4, 1], ['kreuzer', 'B', 4, 3], ['berger', 'B', 8, 0]].map(([typ, seite, x, y]) => ({ typ, seite, x, y })) }, 'test', { nebel: true });
  const n = Q.loeseAuf(z, [zug(1, 4, 2), zug(2, 4, 2)], []).zustand, boot = Q.einheit(n, 1), u = Q.einheit(n, 2);
  assert.notDeepEqual([boot?.x, boot?.y], [4, 2], 'Das Boot kam nicht an');
  assert.deepEqual([u.in, u.x, u.y], [null, 4, 1]);
});

test('Träger: drei Flieger, der vierte nicht, und keine Bodeneinheiten', () => {
  const H = [1, 2, 3, 4].map(i => ['hubschrauber', 'A', 2 + i, 2]), z = stand([['traeger', 'A', 4, 3], ...H, ['berger', 'B', 8, 0]]);
  const p = R.planung(z);
  for (const id of [2, 3, 4]) p.befiehl(zug(id, 4, 3));
  assert.equal(R.anBord(p.zustand, hole(p.zustand, 1)).length, 3);
  assert.ok(!R.erreichbar(p.zustand, 5).some(f => f.einsteigen === 1));
  const l = stand([['traeger', 'A', 4, 2], ['kundschafter', 'A', 4, 1], ['berger', 'B', 8, 0]]);
  assert.ok(!R.erreichbar(l, 2).some(f => f.einsteigen === 1));
  const h = stand([['traeger', 'A', 4, 1], ['kundschafter', 'A', 4, 0], ['berger', 'B', 8, 0]], { gebaeude: [{ art: 'hafen', seite: 'A', x: 4, y: 1 }] });
  assert.ok(!R.erreichbar(h, 2).some(f => f.einsteigen === 1), 'Auch im Hafen nicht');
});

test('Träger: Start bis drei Felder weit, auch auf See', () => {
  const z = stand([['traeger', 'A', 4, 4], ['hubschrauber', 'A', 4, 4, { in: 1, seit: 0 }], ['berger', 'B', 8, 0]]);
  const f = R.aussteigen(z, 2);
  assert.ok(f.some(q => q.x === 4 && q.y === 1));
  assert.ok(!f.some(q => q.y === 0 || (q.x === 4 && q.y === 4)));
});

test('Träger repariert die Flieger an Bord in der eigenen Phase, höchstens bis 100', () => {
  const z = stand([['traeger', 'A', 4, 4], ['hubschrauber', 'A', 4, 4, { in: 1, lp: 40 }], ['hubschrauber', 'A', 4, 4, { in: 1, lp: 90 }], ['hubschrauber', 'A', 2, 1, { lp: 40 }], ['berger', 'B', 8, 0]]);
  const r = R.loeseAuf(z, [], []);
  assert.deepEqual([2, 3, 4].map(id => hole(r.zustand, id).lp), [40 + D.einheiten.traeger.deck, 100, 40]);
  assert.ok(r.ereignisse.some(e => e.art === 'repariert' && e.id === 2 && e.auf === 1));
  assert.equal(hole(R.loeseAuf(r.zustand, [], []).zustand, 2).lp, 40 + D.einheiten.traeger.deck, 'Nicht in der Phase des Gegners');
});

test('Sinkt das Schiff, gehen alle an Bord mit unter; ein Schiff hinterlässt kein Wrack', () => {
  const z = stand([['traeger', 'A', 4, 4, { lp: 1 }], ['hubschrauber', 'A', 4, 4, { in: 1 }], ['hubschrauber', 'A', 4, 4, { in: 1 }], ['kreuzer', 'B', 5, 4], ['panzer', 'A', 0, 0]]);
  const r = R.loeseAuf(z, [], [{ id: 4, ziel: 1 }]), e = r.ereignisse.find(q => q.art === 'zerstoert');
  assert.deepEqual(e.mit.map(m => m.id ?? m).sort(), [2, 3]);
  assert.ok(![1, 2, 3].some(id => hole(r.zustand, id)));
  assert.equal(r.zustand.wracks.length, 0);
});

test('Treibstoff: drei Runden über tiefem Meer, in der vierten stürzt der Flieger ab', () => {
  let z = stand([['hubschrauber', 'A', 4, 4], ['panzer', 'A', 0, 0], ['berger', 'B', 8, 0]]);
  assert.equal(R.treibstoff(z, hole(z, 1)), 3);
  for (const rest of [2, 1, 0]) {
    assert.equal(R.treibstoffNach(z, hole(z, 1)), rest, 'Vorschau');
    z = warte(z, 2);
    assert.equal(R.treibstoff(z, hole(z, 1)), rest);
  }
  assert.equal(R.treibstoffNach(z, hole(z, 1)), -1, 'Die Vorschau warnt vor dem Verlust');
  assert.equal(R.treibstoffNach(z, hole(z, 1), 4, 2), 3, 'Über flachem Wasser wäre er sicher');
  const r = R.loeseAuf(z, [], []);
  assert.deepEqual(r.ereignisse.filter(e => e.art === 'abgestuerzt'), [{ art: 'abgestuerzt', id: 1, x: 4, y: 4, typ: 'hubschrauber' }]);
  assert.equal(hole(r.zustand, 1), undefined);
});

test('Treibstoff: Land, flaches Wasser und Deck füllen auf; die Phase des Gegners zählt nicht', () => {
  for (const [ziel, voll] of [[[4, 2], true], [[4, 1], true], [[5, 4], false]]) {
    const z = stand([['hubschrauber', 'A', 4, 4, { sprit: 1 }], ['panzer', 'A', 0, 0], ['berger', 'B', 8, 0]]);
    assert.equal(R.treibstoff(R.loeseAuf(z, [zug(1, ...ziel)], []).zustand, hole(R.loeseAuf(z, [zug(1, ...ziel)], []).zustand, 1)), voll ? 3 : 0);
  }
  const deck = stand([['traeger', 'A', 4, 4], ['hubschrauber', 'A', 5, 4, { sprit: 0 }], ['berger', 'B', 8, 0]]);
  const r = R.loeseAuf(deck, [zug(2, 4, 4)], []);
  assert.equal(R.treibstoff(r.zustand, hole(r.zustand, 2)), 3);
  const b = stand([['hubschrauber', 'A', 4, 4, { sprit: 0 }], ['panzer', 'A', 0, 0], ['berger', 'B', 8, 0]], { phase: 2 });
  assert.equal(R.treibstoff(b, hole(R.loeseAuf(b, [], []).zustand, 1)), 0);
});

test('Treibstoff gilt nur auf Karten mit tiefem Meer', () => {
  const z = stand([['hubschrauber', 'A', 4, 4], ['panzer', 'A', 0, 0], ['berger', 'B', 8, 0]], { gelaende: MEER.map(r => r.replaceAll('M', '~')) });
  assert.equal(z.meer, undefined);
  assert.equal(R.treibstoff(z, hole(z, 1)), null);
  assert.equal(R.treibstoffNach(z, hole(z, 1)), null);
  const n = warte(z, 12);
  assert.ok(hole(n, 1)); assert.ok(!('sprit' in hole(n, 1)));
});

test('Nur Flieger verbrauchen Treibstoff', () => {
  const z = stand([['zerstoerer', 'A', 4, 4], ['berger', 'B', 8, 0]]);
  assert.equal(R.treibstoff(z, hole(z, 1)), null);
  assert.ok(hole(warte(z, 12), 1));
});

test('Wird der Träger im Nebel aufgehalten, stürzt der Flieger in dieser Runde nicht ab', () => {
  // Der Träger will drei Felder nach rechts, der Flieger dort landen. Ein Störsatellit verbirgt den Kreuzer, der im Weg steht.
  const g = Array(3).fill('MMMMMMMMMMMMMMMM');
  const z = stand([['traeger', 'A', 0, 1], ['hubschrauber', 'A', 0, 0, { sprit: 0 }], ['kreuzer', 'B', 3, 1], ['berger', 'B', 15, 2]], { gelaende: g, nebel: true });
  z.satellit = { A: 1, B: 1 }; z.signale = [{ art: 'stoerung', seite: 'B', x: 1, y: 1, rest: 2 }];
  assert.ok(!R.sieht(z, 'A', hole(z, 3)), 'Der Kreuzer ist verborgen');
  const r = R.loeseAuf(z, [zug(1, 3, 1), zug(2, 3, 1)], []);
  assert.notEqual(hole(r.zustand, 1).x, 3, 'Der Träger kam nicht durch');
  assert.equal(hole(r.zustand, 2)?.in, null, 'Der Flieger blieb in der Luft und lebt');
  assert.equal(hole(r.zustand, 2).sprit, 0);
  const ohne = R.loeseAuf(z, [zug(1, 3, 1)], []); // Wer gar nicht landen wollte, stürzt ab
  assert.equal(hole(ohne.zustand, 2), undefined);
});

test('Im Nebel verrät die Sicht nicht, wie viel Treibstoff ein Gegner noch hat', () => {
  const z = stand([['hubschrauber', 'A', 4, 4, { sprit: 1 }], ['drohne', 'B', 5, 4, { sprit: 0 }], ['panzer', 'A', 0, 0]], { nebel: true });
  const s = R.sicht(z, 'A');
  assert.equal(s.einheiten.find(u => u.id === 1).sprit, 1);
  assert.ok(s.einheiten.find(u => u.id === 2) && !('sprit' in s.einheiten.find(u => u.id === 2)));
});

test('Im Nebel erfährt der Gegner nur von Abstürzen, die er sieht', () => {
  const g = Array(6).fill('MMMMMMMMMMMMMMMM');
  for (const [x, sieht] of [[1, false], [13, true]]) {
    const z = stand([['hubschrauber', 'A', x, 3, { sprit: 0 }], ['zerstoerer', 'A', 0, 0], ['kreuzer', 'B', 15, 3]], { gelaende: g, nebel: true });
    const r = R.loeseAuf(z, [], []);
    assert.ok(r.ereignisse.some(e => e.art === 'abgestuerzt'));
    const da = s => R.wahrnehmung(z, r.zustand, r.ereignisse, s).ereignisse.some(e => e.art === 'abgestuerzt');
    assert.equal(da('A'), true); assert.equal(da('B'), sieht);
  }
});

test('Gegen Schiffe zählt der eigene Wert „see“, sonst der Bodenwert', () => {
  const z = stand([['zerstoerer', 'A', 4, 3], ['kreuzer', 'B', 5, 3], ['panzer', 'B', 4, 1], ['drohne', 'B', 3, 3], ['panzer', 'A', 5, 1]]);
  const s = (a, b) => R.schaden(z, hole(z, a), hole(z, b)), alt = D.einheiten.zerstoerer.see, werte = [s(1, 2), s(1, 3), s(1, 4)];
  assert.ok(werte.every(v => v > 0), 'Trifft See, Land am Ufer und Luft');
  D.einheiten.zerstoerer.see = 5;
  try { assert.ok(s(1, 2) < werte[0]); assert.equal(s(1, 3), werte[1]); assert.equal(s(1, 4), werte[2]); } finally { D.einheiten.zerstoerer.see = alt; }
  assert.ok(s(5, 2) > 0, 'Vom Strand aus lassen sich Schiffe beschießen');
});

test('Schiffe und Landeinheiten binden einander nicht', () => {
  const g = ['EEEEEEEEE', '~~~~~~~~~', '~~~~~~~~~'], weit = typ => R.erreichbar(stand([['panzer', 'A', 0, 0], [typ, 'B', 1, 1], ['berger', 'B', 8, 0]], { gelaende: g }), 1).length;
  assert.equal(weit('kreuzer'), weit('ponton'));
});

test('Spielstand mit Meer, Hafen und Treibstoff bleibt gültig, Unsinn nicht', () => {
  const neu = () => ({ bot: { seite: 'B', stufe: 'mittel', saat: 7 }, zustand: R.neuePartie(INSEL, 'inselmeer'), schritt: 'zug', zuege: [], angriffe: [], letzte: null });
  const p = neu(); p.zustand.einheiten.find(u => u.typ === 'hubschrauber').sprit = 1;
  assert.equal(mangel(p, D, ['inselmeer']), null);
  p.zustand.einheiten[0].sprit = 'x'; assert.ok(mangel(p, D, ['inselmeer']));
  const q = neu(); q.zustand.meer = 7; assert.ok(mangel(q, D, ['inselmeer']));
});

test('Probekarte: punktsymmetrisch, beide Seiten gleich ausgestattet', () => {
  const H = INSEL.hoehe - 1, W = INSEL.breite - 1;
  INSEL.gelaende.forEach((r, y) => assert.equal(r, [...INSEL.gelaende[H - y]].reverse().join('')));
  for (const g of INSEL.gebaeude) assert.ok(INSEL.gebaeude.some(o => o.art === g.art && o.x === W - g.x && o.y === H - g.y && o.seite === ({ A: 'B', B: 'A' }[g.seite] ?? null)));
  for (const u of INSEL.einheiten) assert.ok(INSEL.einheiten.some(o => o.seite !== u.seite && o.x === W - u.x && o.y === H - u.y));
});

for (const nebel of [false, true]) test(`Computer auf der Probekarte${nebel ? ' im Nebel' : ''}: setzt über, landet Flieger, verliert keinen durch Treibstoff`, () => {
  const n = { ueber: 0, land: 0, start: 0, fahrt: 0, sturz: 0 };
  for (const saat of [1, 2]) {
    let z = R.neuePartie(INSEL, 'inselmeer', { nebel });
    for (let i = 0; i < 40 && !z.sieger; i++) {
      const alt = new Map(z.einheiten.map(u => [u.id, u]));
      const r = R.loeseAuf(z, B.planeZug(z, 'mittel', saat * 7919), B.planeAngriff(z, 'mittel', saat * 104729));
      for (const e of r.ereignisse) {
        const u = alt.get(e.id), luft = u && R.fliegt(u);
        if (e.art === 'ausgestiegen') n[luft ? 'start' : 'ueber']++;
        if (e.art === 'eingestiegen' && luft) n.land++;
        if (e.art === 'bewegt' && u && R.schwimmt(u)) n.fahrt++;
        if (e.art === 'abgestuerzt') n.sturz++;
      }
      z = r.zustand;
    }
  }
  assert.ok(n.ueber >= 20 && n.land >= 1 && n.start >= 1 && n.fahrt >= 100, JSON.stringify(n));
  assert.equal(n.sturz, 0);
});

test('Bot: Ein übergelaufener Passagier im Landungsboot bekommt keinen Befehl', () => {
  const lage = seite => { const z = stand([['landungsboot', 'A', 4, 1], ['kundschafter', seite, 4, 1, { in: 1, x: 4, y: 1 }], ['berger', 'B', 8, 0]], { gebaeude: [{ art: 'mine', seite: null, x: 3, y: 0 }, { art: 'hq', seite: 'B', x: 8, y: 0 }] }); z.runde = 3; return z; };
  for (const stufe of ['leicht', 'mittel', 'schwer']) {
    assert.ok(B.planeZug(lage('A'), stufe, 1).some(b => b.art === 'aussteigen' && b.id === 2), `${stufe}: der eigene Trupp steigt aus`);
    const z = lage('B'), L = B.planeZug(z, stufe, 1); assert.ok(!L.some(b => b.id === 2), stufe); R.loeseAuf(z, L, []);
  }
});
