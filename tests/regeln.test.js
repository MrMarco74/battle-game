import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { macheRegeln, RUNDEN_MAX } from '../regeln/regeln.js';
import { abstand, nachbarn } from '../regeln/hex.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D);
const karten = readdirSync(new URL('../daten/karten', import.meta.url)).map(f => [f, lies('karten/' + f)]);

// Kleine Testkarte: 7 x 6 Ebene, Einheiten als [typ, seite, x, y, lp]
function stand(einheiten, { gelaende, gebaeude = [], phase = 1, material = 0 } = {}) {
  const z = R.neuePartie({
    breite: 7, hoehe: 6, material, gebaeude, gelaende: gelaende ?? Array(6).fill('EEEEEEE'),
    einheiten: einheiten.map(([typ, seite, x, y]) => ({ typ, seite, x, y })),
  }, 'test');
  einheiten.forEach((e, i) => { if (e[4]) z.einheiten[i].lp = e[4]; });
  z.phase = phase;
  return z;
}
const zug = (id, x, y) => ({ art: 'zug', id, x, y });
const arten = r => r.ereignisse.map(e => e.art);
const felder = (z, id) => R.erreichbar(z, id).map(f => f.x + ',' + f.y);

test('Nachbarn haben Abstand 1, Abstand ist symmetrisch', () => {
  for (const [x, y] of [[3, 2], [3, 3]]) for (const [a, b] of nachbarn(x, y)) {
    assert.equal(abstand(x, y, a, b), 1);
    assert.equal(abstand(a, b, x, y), 1);
  }
  assert.equal(abstand(0, 0, 0, 4), 4);
  assert.equal(abstand(0, 0, 3, 0), 3);
});

test('Gelände bestimmt die Reichweite, gesperrte Felder bleiben gesperrt', () => {
  const z = stand([['gelaende', 'A', 0, 0], ['spinne', 'B', 6, 5]], { gelaende: ['EWGEEEE', ...Array(5).fill('EEEEEEE')] });
  const f = R.erreichbar(z, 1);
  assert.equal(f.find(q => q.x === 1 && q.y === 0).kosten, 3);
  assert.ok(!f.some(q => q.x === 2 && q.y === 0));
});

test('Durch eigene Einheiten ziehen ja, darauf enden nein, durch Gegner nie', () => {
  const g = ['EEEEEEE', ...Array(5).fill('GGGGGGG')];
  assert.deepEqual(felder(stand([['panzer', 'A', 0, 0], ['gelaende', 'A', 1, 0], ['berger', 'B', 6, 0]], { gelaende: g }), 1), ['2,0', '3,0', '4,0']);
  assert.deepEqual(felder(stand([['panzer', 'A', 0, 0], ['berger', 'B', 2, 0]], { gelaende: g }), 1), ['1,0']);
});

test('Bindung kostet einen Punkt extra, aber nur neben bewaffneten Bodeneinheiten', () => {
  const g = ['EEEEEEE', ...Array(5).fill('GGGGGGG')];
  const weit = typ => felder(stand([['panzer', 'A', 1, 0], [typ, 'B', 0, 0]], { gelaende: g }), 1).length;
  assert.equal(weit('berger'), 4);
  assert.equal(weit('drohne'), 4);
  assert.equal(weit('spinne'), 3);
});

test('Ein erlaubtes Feld geht immer, auch wenn es zu teuer ist', () => {
  const g = ['EGEEEEE', 'GGEEEEE', ...Array(4).fill('EEEEEEE')];
  const z = stand([['geschuetz', 'B', 0, 0], ['panzer', 'A', 6, 5]], { gelaende: g, phase: 2 });
  assert.deepEqual(felder(z, 1).sort(), ['0,1', '1,0']);
});

test('Schaden wie im Design: Panzer gegen Kampfroboter 35, lauernd 7, in Deckung weniger', () => {
  const z = stand([['panzer', 'A', 2, 2], ['roboter', 'B', 3, 2]]);
  const [p, r] = z.einheiten;
  assert.equal(R.schaden(z, p, r), 35);
  assert.equal(R.schaden(z, p, r, false), 7);
  z.gelaende[2] = 'EEEWEEE';
  assert.equal(R.schaden(z, p, r), 18);
  p.lp = 1;
  assert.equal(R.schaden(z, p, r), 1);
});

test('Gezielter Angriff trifft voll, wenn das Ziel in Reichweite bleibt', () => {
  const z = stand([['panzer', 'A', 2, 2], ['roboter', 'B', 4, 2]]);
  const r = R.loeseAuf(z, [zug(1, 3, 2)], [{ id: 2, ziel: 1 }]);
  assert.deepEqual(r.ereignisse[1], { art: 'angriff', id: 2, ziel: 1, schaden: 40, lp: 60, gezielt: true });
});

test('Ist das Ziel weg, wird aus dem Angriff ein Lauern auf andere', () => {
  const z = stand([['panzer', 'A', 2, 2], ['gelaende', 'A', 3, 3], ['roboter', 'B', 4, 2]]);
  const r = R.loeseAuf(z, [zug(1, 0, 2)], [{ id: 3, ziel: 1 }]);
  const a = r.ereignisse.filter(e => e.art === 'angriff');
  assert.equal(a.length, 1);
  assert.deepEqual([a[0].ziel, a[0].gezielt, a[0].schaden], [2, false, 25]);
});

test('Feuer einstellen: niemand schießt', () => {
  const z = stand([['panzer', 'A', 2, 2], ['roboter', 'B', 4, 2]]);
  assert.deepEqual(arten(R.loeseAuf(z, [], [{ id: 2, ziel: null }])), []);
});

test('Artillerie: nicht direkt daneben, nicht nach Fahrt, kein Lauern', () => {
  const z = stand([['raketen', 'A', 0, 2], ['berger', 'B', 3, 2], ['berger', 'B', 1, 2]], { phase: 2 });
  assert.deepEqual(R.ziele(z, 1).map(q => q.id), [2]);
  assert.deepEqual(arten(R.loeseAuf(z, [], [])), []);
  z.einheiten[0].gefahren = true;
  assert.deepEqual(R.ziele(z, 1), []);
  assert.throws(() => R.loeseAuf(z, [], [{ id: 1, ziel: 2 }]));
});

test('Fahren merkt sich die Auflösung und vergisst es nach einer Phase ohne Fahrt', () => {
  let z = stand([['raketen', 'A', 0, 0], ['berger', 'B', 6, 5]]);
  z = R.loeseAuf(z, [zug(1, 1, 0)], []).zustand;
  assert.equal(z.einheiten[0].gefahren, true);
  z = R.loeseAuf(z, [], []).zustand;
  z = R.loeseAuf(z, [], []).zustand;
  assert.equal(z.einheiten[0].gefahren, false);
});

test('Flieger: nur mit Luftwert angreifbar, ohne Deckung und ohne Wrack', () => {
  const z = stand([['hubschrauber', 'A', 2, 2, 10], ['roboter', 'B', 3, 2], ['abwehr', 'B', 4, 2]], { gelaende: Array(6).fill('WWWWWWW') });
  assert.deepEqual(R.ziele(z, 2), []);
  assert.deepEqual(R.ziele(z, 3), [{ id: 1, schaden: 55 }]);
  const r = R.loeseAuf(z, [], [{ id: 3, ziel: 1 }]);
  assert.equal(r.zustand.wracks.length, 0);
  assert.equal(r.zustand.sieger, 'B');
});

test('Reparatur kommt nach den Angriffen und rettet nicht', () => {
  const z = stand([['panzer', 'A', 2, 2, 15], ['depot', 'A', 1, 2], ['roboter', 'B', 4, 2]]);
  const r = R.loeseAuf(z, [], [{ id: 3, ziel: 1 }]);
  assert.deepEqual(arten(r), ['angriff', 'zerstoert']);
  assert.deepEqual(r.zustand.wracks, [{ x: 2, y: 2, typ: 'panzer' }]);
  const h = R.loeseAuf(z, [], [{ id: 3, ziel: null }]);
  assert.equal(h.zustand.einheiten[0].lp, 35);
});

test('Verseuchtes Land schadet Menschen, tötet nicht, und wirkt vor der Reparatur', () => {
  const g = Array(6).fill('VVVVVVV');
  const z = stand([['panzer', 'A', 2, 2, 5], ['depot', 'A', 1, 2], ['berger', 'B', 6, 5]], { gelaende: g });
  const n = R.loeseAuf(z, [], []).zustand;
  assert.deepEqual(n.einheiten.map(u => u.lp), [21, 95, 100]);
});

test('Bergungsroboter birgt Wrack, repariert sich, höchste Reparatur zählt', () => {
  const z = stand([['berger', 'B', 2, 2, 50], ['roboter', 'B', 3, 3, 50], ['panzer', 'A', 6, 5]], { phase: 2 });
  z.wracks.push({ x: 3, y: 2, typ: 'panzer' });
  const r = R.loeseAuf(z, [zug(1, 3, 2)], []);
  assert.equal(r.zustand.material.B, 100);
  assert.deepEqual(r.zustand.wracks, []);
  assert.deepEqual(r.zustand.einheiten.slice(0, 2).map(u => u.lp), [60, 60]);
});

test('Einsteigen, mitfahren, frühestens nächste Runde aussteigen und einnehmen', () => {
  const gebaeude = [{ art: 'mine', seite: null, x: 6, y: 2 }];
  let z = stand([['kundschafter', 'A', 0, 2], ['depot', 'A', 1, 2], ['berger', 'B', 6, 5]], { gebaeude });
  assert.throws(() => R.plane(z, [zug(1, 1, 2), { art: 'aussteigen', id: 1, x: 0, y: 2 }]));
  z = R.loeseAuf(z, [zug(1, 1, 2), zug(2, 4, 2)], []).zustand;
  assert.deepEqual([z.einheiten[0].in, z.einheiten[0].x], [2, 4]);
  assert.equal(R.aufFeld(z, 4, 2).id, 2);
  z = R.loeseAuf(z, [], []).zustand;
  z = R.loeseAuf(z, [zug(2, 5, 2), { art: 'aussteigen', id: 1, x: 6, y: 2 }], []).zustand;
  assert.equal(z.gebaeude[0].seite, 'A');
  assert.equal(z.einheiten[0].in, null);
});

test('Mit dem Fahrzeug geht der Trupp verloren', () => {
  const z = stand([['kundschafter', 'A', 0, 2], ['depot', 'A', 1, 2, 10], ['roboter', 'B', 3, 2]]);
  const r = R.loeseAuf(z, [zug(1, 1, 2)], [{ id: 3, ziel: 2 }]);
  assert.deepEqual(r.ereignisse.at(-2).mit, [1]);
  assert.equal(r.zustand.sieger, 'B');
});

test('Einnehmen: nur wer überlebt; Hauptquartier gewinnt', () => {
  const gebaeude = [{ art: 'hq', seite: 'B', x: 3, y: 2 }, { art: 'hq', seite: 'A', x: 0, y: 5 }];
  const z = stand([['kundschafter', 'A', 2, 2], ['panzer', 'A', 0, 0], ['roboter', 'B', 5, 2]], { gebaeude });
  assert.equal(R.loeseAuf(z, [zug(1, 3, 2)], []).zustand.sieger, 'A');
  z.einheiten[0].lp = 10;
  assert.equal(R.loeseAuf(z, [zug(1, 3, 2)], []).zustand.sieger, null);
});

test('Fabrik: baut einmal je Phase, bezahlt erst beim Erscheinen, blockiert kostet nichts', () => {
  const gebaeude = [{ art: 'fabrik', seite: 'A', x: 0, y: 0 }];
  const z = stand([['panzer', 'A', 0, 0], ['berger', 'B', 6, 5]], { gebaeude, material: 400 });
  assert.equal(z.material.A, 500);
  const bau = { art: 'bauen', x: 0, y: 0, typ: 'panzer' };
  assert.throws(() => R.plane(z, [bau, bau]));
  assert.throws(() => R.plane(z, [{ ...bau, typ: 'roboter' }]));
  assert.equal(R.plane(z, [bau]).frei, 100);
  const blockiert = R.loeseAuf(z, [bau], []);
  assert.deepEqual([arten(blockiert), blockiert.zustand.material.A], [['bau_blockiert'], 500]);
  const gebaut = R.loeseAuf(z, [bau, zug(1, 1, 0)], []).zustand;
  assert.deepEqual([gebaut.material.A, R.aufFeld(gebaut, 0, 0).typ], [100, 'panzer']);
});

test('Jede Einheit ist nur einmal dran, fremde Einheiten gar nicht', () => {
  const z = stand([['panzer', 'A', 0, 0], ['berger', 'B', 6, 5]]);
  assert.throws(() => R.plane(z, [zug(1, 1, 0), zug(1, 2, 0)]));
  assert.throws(() => R.plane(z, [zug(2, 5, 5)]));
});

test('Phasen, Runden und Rundengrenze', () => {
  let z = stand([['panzer', 'A', 0, 0], ['berger', 'B', 6, 5]]);
  for (let i = 0; i < RUNDEN_MAX * 2; i++) {
    assert.deepEqual([z.runde, z.phase, z.sieger], [Math.floor(i / 2) + 1, i % 2 + 1, null]);
    z = R.loeseAuf(z, [], []).zustand;
  }
  assert.deepEqual([z.sieger, z.grund], ['A', 'rundengrenze']);
  assert.throws(() => R.loeseAuf(z, [], []));
});

test('Die Eingabe bleibt unverändert', () => {
  const z = stand([['panzer', 'A', 2, 2], ['roboter', 'B', 4, 2]]), vorher = JSON.stringify(z);
  R.loeseAuf(z, [zug(1, 3, 2)], [{ id: 2, ziel: 1 }]);
  assert.equal(JSON.stringify(z), vorher);
});

for (const [datei, k] of karten) {
  test(datei + ': Maße, Punktsymmetrie, Hauptquartier zu Fuß oder im Boot erreichbar', () => {
    const { breite: b, hoehe: h } = k, um = (x, y) => [b - 1 - x, h - 1 - y].join();
    assert.equal(h % 2, 0);
    assert.equal(k.gelaende.length, h);
    k.gelaende.forEach((r, y) => {
      assert.equal(r.length, b);
      [...r].forEach((g, x) => { assert.ok(D.gelaende[g]); assert.equal(g, k.gelaende[h - 1 - y][b - 1 - x]); });
    });
    const orte = (l, s) => l.filter(e => e.seite === s).map(e => [e.x, e.y]);
    for (const l of [k.einheiten, k.gebaeude])
      assert.deepEqual(orte(l, 'A').map(([x, y]) => um(x, y)).sort(), orte(l, 'B').map(q => q.join()).sort());
    const frei = k.gebaeude.filter(g => g.seite === null).map(g => (g.fuer ? 'sonder' : g.art) + g.x + ',' + g.y);
    assert.deepEqual(frei.slice().sort(), k.gebaeude.filter(g => g.seite === null).map(g => (g.fuer ? 'sonder' : g.art) + um(g.x, g.y)).sort());
    const z = R.neuePartie(k, datei), hq = k.gebaeude.find(g => g.art === 'hq' && g.seite === 'B');
    const start = k.einheiten.find(u => u.typ === 'kundschafter'), gesehen = new Set([start.x + ',' + start.y]), offen = [[start.x, start.y]];
    while (offen.length) for (const [x, y] of nachbarn(...offen.pop())) {
      if (x < 0 || y < 0 || x >= b || y >= h || gesehen.has(x + ',' + y) || R.gelaendeAuf(z, x, y).kosten[z.meer && R.gelaendeAuf(z, x, y).kosten.fuss === null ? 'boot' : 'fuss'] === null) continue;
      gesehen.add(x + ',' + y); offen.push([x, y]);
    }
    assert.ok(gesehen.has(hq.x + ',' + hq.y));
  });
}

// Ganze Partien mit festem Zufall: endet immer, bleibt gültig, gleiche Partie = gleiches Ergebnis
function spiele(karte, saat) {
  let s = saat; const w = n => (s = s * 16807 % 2147483647) % n;
  let z = R.neuePartie(karte, 'x'), n = 0;
  while (!z.sieger) {
    const seite = R.ziehende(z), hq = z.gebaeude.find(g => g.art === 'hq' && g.seite !== seite), zuege = [];
    for (const u of z.einheiten.filter(v => v.seite === seite)) {
      const f = R.erreichbar(R.plane(z, zuege).zustand, u.id).filter(q => q.einsteigen === null);
      if (!f.length || w(4) === 0) continue;
      f.sort((a, b) => abstand(a.x, a.y, hq.x, hq.y) - abstand(b.x, b.y, hq.x, hq.y));
      const q = f[w(Math.min(4, f.length))];
      zuege.push(zug(u.id, q.x, q.y));
    }
    for (const g of z.gebaeude.filter(v => v.art === 'fabrik' && v.seite === seite)) {
      const t = R.baubar(seite).filter(n => D.einheiten[n].kosten <= R.plane(z, zuege).frei);
      if (t.length) zuege.push({ art: 'bauen', x: g.x, y: g.y, typ: t[w(t.length)] });
    }
    const angriffe = [];
    for (const u of z.einheiten.filter(v => v.seite !== seite)) {
      const q = R.ziele(z, u.id).sort((a, b) => b.schaden - a.schaden);
      if (q.length && w(3)) angriffe.push({ id: u.id, ziel: q[0].id });
    }
    z = R.loeseAuf(z, zuege, angriffe).zustand;
    const orte = z.einheiten.filter(u => u.in === null).map(u => u.x + ',' + u.y);
    assert.equal(new Set(orte).size, orte.length);
    assert.ok(z.einheiten.every(u => Number.isInteger(u.lp) && u.lp > 0 && u.lp <= 100));
    assert.ok(++n <= RUNDEN_MAX * 2);
  }
  return z;
}
for (const [datei, k] of karten) test(datei + ': Partien mit Bauen enden gültig', () => { for (let i = 1; i <= 30; i++) spiele(k, i * 104729); });
test('Vollständige Partien enden gültig und sind wiederholbar', () => {
  const siege = { A: 0, B: 0 }, runden = [];
  for (let i = 1; i <= 200; i++) { const z = spiele(karten[0][1], i * 7919); siege[z.sieger]++; runden.push(z.runde); }
  assert.deepEqual(spiele(karten[0][1], 4711), spiele(karten[0][1], 4711));
  console.log('Siege', siege, 'Runden im Mittel', runden.reduce((a, b) => a + b) / runden.length);
});

test('Schalter beginn: Die Karte gibt ihn vor, A schaltet ihn ab, mit wechsel fängt in geraden Runden B an', () => {
  const folge = opt => {
    let z = R.neuePartie(lies('karten/taeler.json'), 'taeler', opt); const L = [];
    for (let i = 0; i < 6; i++) { L.push(R.ziehende(z)); z = R.loeseAuf(z, [], []).zustand; }
    return L.join('');
  };
  assert.equal(folge({}), 'ABBAAB'); assert.equal(folge({ beginn: 'A' }), 'ABABAB'); assert.equal(folge({ beginn: 'B' }), 'BABABA'); assert.equal(folge({ beginn: 'wechsel' }), 'ABBAAB');
  assert.ok(!('beginn' in R.neuePartie(lies('karten/abhang.json'), 'abhang')), 'Ohne Vorgabe bleibt der Zustand wie bisher');
});
test('Schalter vorgabe: Startmaterial bekommt nur, wer als zweiter zieht', () => {
  const m = opt => { const z = R.neuePartie(lies('karten/taeler.json'), 'taeler', opt); return [z.material.A, z.material.B]; }, [a, b] = m({}), [c, d] = m({ beginn: 'B' });
  assert.deepEqual(m({ vorgabe: 200 }), [a, b + 200]); assert.deepEqual(m({ vorgabe: 200, beginn: 'B' }), [c + 200, d]);
});
