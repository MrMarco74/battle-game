// Bunker, Minen, Panzersperren und Pioniere
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R);
const kopie = o => JSON.parse(JSON.stringify(o));
function stand(einheiten, { gelaende, gebaeude = [], phase = 1, material = 500, nebel = false, ausbau = true, minen = [], sperren = [] } = {}) {
  const g = gelaende ?? Array(4).fill('EEEEEEEEEE');
  const z = R.neuePartie({ breite: 10, hoehe: g.length, material, gebaeude, gelaende: g, sperren, einheiten: einheiten.map(([typ, seite, x, y]) => ({ typ, seite, x, y })) }, 'test', { nebel, ausbau });
  z.phase = phase;
  if (ausbau) z.minen = minen.map(([seite, x, y]) => ({ x, y, seite }));
  return z;
}
const b = (art, id, x, y) => ({ art, id, x, y });
const da = (L, x, y) => L.some(f => f.x === x && f.y === y);
const arten = E => E.map(e => e.art);
const fernA = ['depot', 'A', 0, 3], fernB = ['berger', 'B', 9, 3]; // halten die Partie am Laufen

test('Pioniere gibt es nur, wenn die Partie sie erlaubt', () => {
  const ohne = stand([fernA, fernB], { ausbau: false }), mit = stand([fernA, fernB]);
  assert.ok(!R.baubar('A').includes('pionier') && !R.baubar('A', ohne).includes('pionier'));
  assert.ok(R.baubar('A', mit).includes('pionier') && R.baubar('B', mit).includes('leger'));
  assert.ok(!('minen' in ohne) && !('sperren' in ohne) && !('ausbau' in ohne));
  assert.deepEqual(R.pionierarbeit(stand([['pionier', 'A', 2, 1], fernB], { ausbau: false }), 1), []);
});

test('Legen, Sperren und Räumen kosten je 50 Material und den Zug', () => {
  const z = stand([['pionier', 'A', 2, 1], fernB]), vorher = z.material.A;
  const n = R.loeseAuf(z, [b('legen', 1, 3, 1)], []);
  assert.deepEqual(n.zustand.minen, [{ x: 3, y: 1, seite: 'A' }]);
  assert.equal(n.zustand.material.A, vorher - 50);
  assert.equal(R.plane(z, [b('legen', 1, 3, 1)]).frei, vorher - 50);
  assert.throws(() => R.plane(z, [b('legen', 1, 3, 1), b('zug', 1, 1, 1)]), /schon dran/);
  const s = R.loeseAuf(z, [b('sperren', 1, 3, 1)], []).zustand;
  assert.deepEqual(s.sperren, [{ x: 3, y: 1 }]);
  s.phase = 1;
  const r = R.loeseAuf(s, [b('raeumen', 1, 3, 1)], []);
  assert.deepEqual(r.zustand.sperren, []);
  assert.ok(r.ereignisse.some(e => e.art === 'geraeumt' && e.sperre));
});

test('Pionierarbeit: nur Nachbarfelder, frei, ohne Gebäude, nicht im Wasser, mit genug Material', () => {
  const z = stand([['pionier', 'A', 2, 1], ['depot', 'A', 1, 1], fernB], { gelaende: ['EEEEEEEEEE', 'EEE~EEEEEE', 'EEEEEEEEEE', 'EEEEEEEEEE'], gebaeude: [{ art: 'mine', x: 2, y: 0, seite: null }] });
  const L = R.pionierarbeit(z, 1);
  for (const [x, y] of [[3, 1], [1, 1], [2, 0], [5, 1]]) assert.ok(!da(L, x, y), x + ',' + y);
  assert.ok(da(L, 2, 2));
  assert.throws(() => R.plane(z, [b('legen', 1, 5, 1)]), /Pionierarbeit/);
  z.material.A = 49;
  assert.throws(() => R.plane(z, [b('legen', 1, 2, 2)]), /Material/);
  assert.throws(() => R.plane(stand([['panzer', 'A', 2, 1], fernB]), [b('legen', 1, 3, 1)]), /Pionierarbeit/);
});

test('Mine: 40 Schaden nach allen Zügen und vor dem Feuer, danach verbraucht', () => {
  const z = stand([['panzer', 'A', 2, 1], ['panzer', 'A', 1, 2], ['roboter', 'B', 6, 1]], { minen: [['B', 4, 1]] });
  const n = R.loeseAuf(z, [b('zug', 1, 4, 1)], [{ id: 3, ziel: null }]);
  const e = n.ereignisse.find(q => q.art === 'mine');
  assert.deepEqual([e.id, e.schaden, e.lp], [1, 40, 60]);
  assert.deepEqual(n.zustand.minen, []);
  const feuer = arten(R.loeseAuf(z, [b('zug', 1, 4, 1)], []).ereignisse);
  assert.ok(feuer.indexOf('mine') < feuer.indexOf('angriff') && feuer.includes('angriff'));
});

test('Mine: trifft auch beim Durchfahren, nicht Flieger, nicht die eigene Seite', () => {
  const flur = ['~~~~~~~~~~', 'EEEEEEEEEE', '~~~~~~~~~~', 'EEEEEEEEEE'];
  const z = stand([['panzer', 'A', 1, 1], ['hubschrauber', 'A', 1, 3], fernB], { gelaende: flur, minen: [['B', 3, 1]] });
  assert.equal(R.einheit(R.loeseAuf(z, [b('zug', 1, 5, 1)], []).zustand, 1).lp, 60);
  assert.equal(R.einheit(R.loeseAuf(z, [b('zug', 2, 3, 1)], []).zustand, 2).lp, 100);
  z.minen[0].seite = 'A';
  assert.equal(R.einheit(R.loeseAuf(z, [b('zug', 1, 5, 1)], []).zustand, 1).lp, 100);
});

test('Mine: zerstört Angeschlagene samt Trupp an Bord', () => {
  const z = stand([['depot', 'A', 2, 1], ['kundschafter', 'A', 1, 1], ['panzer', 'A', 0, 0], fernB], { minen: [['B', 4, 1]] });
  z.einheiten[0].lp = 30; z.einheiten[1].in = 1;
  const n = R.loeseAuf(z, [b('zug', 1, 4, 1)], []);
  assert.deepEqual(n.zustand.einheiten.map(u => u.id), [3, 4]);
  assert.deepEqual(n.ereignisse.find(e => e.art === 'zerstoert').mit, [2]);
  assert.equal(n.zustand.wracks.length, 1);
});

for (const nebel of [false, true]) {
  test(`Fremde Minen bleiben verdeckt, ${nebel ? 'mit' : 'ohne'} Nebel`, () => {
    const L = [['panzer', 'A', 2, 1], ['pionier', 'A', 0, 0], ['roboter', 'B', 9, 1]], ohne = stand(L, { nebel }), mit = stand(L, { nebel, minen: [['B', 4, 1]] });
    assert.deepEqual(R.sicht(mit, 'A').minen, []);
    assert.equal(R.sicht(mit, 'B').minen.length, 1);
    assert.deepEqual(R.plane(mit, []).zustand, R.plane(ohne, []).zustand);
    assert.deepEqual(R.erreichbar(mit, 1), R.erreichbar(ohne, 1));
    // Der Pionier erkennt sie direkt neben sich, dann fährt niemand mehr hinein
    const nah = stand([['panzer', 'A', 2, 1], ['pionier', 'A', 4, 2], ['roboter', 'B', 9, 1]], { nebel, minen: [['B', 4, 1]] });
    assert.equal(R.sicht(nah, 'A').minen.length, 1);
    assert.ok(!da(R.erreichbar(nah, 1), 4, 1));
    assert.ok(R.pionierarbeit(nah, 2).some(q => q.art === 'raeumen' && q.x === 4 && q.y === 1));
  });

  test(`Ein Pionier, der erst im Zug daneben ankommt, macht den Plan nicht ungültig, ${nebel ? 'mit' : 'ohne'} Nebel`, () => {
    const z = stand([['panzer', 'A', 2, 1], ['pionier', 'A', 3, 3], ['roboter', 'B', 9, 1]], { nebel, minen: [['B', 4, 1]] });
    const plan = [b('zug', 2, 4, 2), b('zug', 1, 4, 1)];
    R.plane(z, plan);
    assert.equal(R.einheit(R.loeseAuf(z, plan, []).zustand, 1).lp, 60);
  });

  test(`Wiedergabe verrät das Legen nicht, ${nebel ? 'mit' : 'ohne'} Nebel`, () => {
    const z = stand([['pionier', 'A', 4, 1], ['roboter', 'B', 6, 1]], { nebel }), n = R.loeseAuf(z, [b('legen', 1, 5, 1)], [{ id: 2, ziel: null }]);
    assert.ok(arten(R.wahrnehmung(z, n.zustand, n.ereignisse, 'A').ereignisse).includes('vermint'));
    const w = R.wahrnehmung(z, n.zustand, n.ereignisse, 'B');
    assert.ok(!arten(w.ereignisse).includes('vermint') && !JSON.stringify(w).includes('"seite":"A","x":5'));
    assert.deepEqual(w.vorher.minen, []);
  });
}

test('Panzersperre: hält Räder und Ketten auf, Beine zahlen 3, zu Fuß und in der Luft frei', () => {
  const flur = ['~~~~~~~~~~', 'EEEEEEEEEE', '~~~~~~~~~~', 'EEEEEEEEEE'], sperren = [{ x: 3, y: 1 }];
  const kommt = (typ, x) => da(R.erreichbar(stand([[typ, 'A', 2, 1], fernB], { gelaende: flur, sperren }), 1), x, 1);
  assert.ok(!kommt('panzer', 3) && !kommt('gelaende', 4));
  assert.ok(kommt('kundschafter', 5) && kommt('hubschrauber', 5));
  assert.ok(kommt('roboter', 3) && !kommt('roboter', 4)); // Bewegung 3
  assert.ok(kommt('jaeger', 6) && !kommt('jaeger', 7)); // Bewegung 6: 3 + 1 + 1 + 1
  assert.ok(kommt('geschuetz', 3)); // Bewegung 2, ein Feld geht immer
});

test('Bunker: nur für Einnehmer, 60 % Deckung, ein Feld weiter und stärker schießen', () => {
  const bau = [{ art: 'bunker', x: 3, y: 1, seite: null }];
  const kommt = typ => da(R.erreichbar(stand([[typ, 'A', 2, 1], fernB], { gebaeude: bau }), 1), 3, 1);
  assert.ok(kommt('kundschafter') && kommt('hubschrauber') && !kommt('panzer') && !kommt('pionier'));
  const im = stand([['kundschafter', 'A', 3, 1], ['roboter', 'B', 5, 1], fernB], { gebaeude: bau }), frei = stand([['kundschafter', 'A', 3, 1], ['roboter', 'B', 5, 1], fernB]);
  assert.ok(R.ziele(im, 1).some(q => q.id === 2) && !R.ziele(frei, 1).length);
  const S = (z, a, c) => R.schaden(z, R.einheit(z, a), R.einheit(z, c));
  assert.equal(S(frei, 2, 1), 60);
  assert.equal(S(im, 2, 1), 24);
  assert.equal(S(im, 1, 2), 10); // 20 × 1,5 − 20 Panzerung, sonst nur 1
  assert.equal(S(frei, 1, 2), 1);
});

test('Bunker: Artillerie halbiert die Deckung, Flieger darüber haben nichts davon', () => {
  const z = stand([['kundschafter', 'A', 3, 1], ['geschuetz', 'B', 7, 1], ['hubschrauber', 'A', 3, 1], ['abwehr', 'B', 5, 1]], { gebaeude: [{ art: 'bunker', x: 3, y: 1, seite: 'A' }] });
  assert.equal(R.schaden(z, R.einheit(z, 2), R.einheit(z, 1)), 45); // 65 × 70 %
  assert.equal(R.schaden(z, R.einheit(z, 4), R.einheit(z, 3)), 55); // 60 − 5
  assert.deepEqual(R.weite(z, R.einheit(z, 3)), [1, 2]);
});

test('Bunker zählt nicht beim Sieg nach Runden, bringt nichts ein und sieht allein nichts', () => {
  const g = [{ art: 'bunker', x: 3, y: 1, seite: 'B' }, { art: 'bunker', x: 5, y: 1, seite: 'B' }, { art: 'mine', x: 0, y: 0, seite: 'A' }];
  const z = stand([['panzer', 'A', 0, 3], fernB], { gebaeude: g, phase: 2 });
  z.runde = 30;
  assert.equal(R.loeseAuf(z, [], []).zustand.sieger, 'A');
  const n = stand([['panzer', 'A', 0, 3], fernB], { gebaeude: g, nebel: true });
  assert.ok(!R.siehtFeld(n, 'B', 3, 1));
  assert.equal(R.loeseAuf(stand([['panzer', 'A', 0, 3], fernB], { gebaeude: g }), [], []).zustand.material.B, 500);
});

test('Nebel: Kommt jemand nicht vom Fleck, entfällt die Pionierarbeit auf seinem Feld ohne Kosten', () => {
  // Der Hubschrauber läuft in einen Hinterhalt und bleibt auf Feld 5 hängen, der Geländewagen kommt deshalb nicht weg.
  const flur = ['~~~~~~~~~~', 'EEEEEEWEEE', '~~~~~~~~~~', 'EEEEEEEEEE'];
  const z = stand([['pionier', 'A', 2, 1], ['gelaende', 'A', 3, 1], ['panzer', 'A', 4, 1], ['hubschrauber', 'A', 1, 1], ['panzer', 'B', 6, 1], fernB], { gelaende: flur, nebel: true });
  const plan = [b('zug', 4, 7, 1), b('zug', 2, 6, 1), b('sperren', 1, 3, 1)];
  assert.deepEqual(R.plane(z, plan).zustand.sperren, [{ x: 3, y: 1 }]);
  const n = R.loeseAuf(z, plan, [{ id: 5, ziel: null }]);
  assert.deepEqual([R.einheit(n.zustand, 4).x, R.einheit(n.zustand, 2).x], [5, 3]);
  assert.ok(n.ereignisse.some(e => e.art === 'verhindert' && e.id === 1));
  assert.deepEqual(n.zustand.sperren, []);
  assert.equal(n.zustand.material.A, 500);
});

for (const [karte, nebel, stufe, phasen] of [['senke', false, 'mittel', 40], ['taeler', true, 'mittel', 40], ['senke', false, 'schwer', 6]]) {
  test(`Bot ${stufe} auf ${karte}${nebel ? ' im Nebel' : ''}: plant gültig und kennt keine verdeckten Minen`, () => {
    let z = R.neuePartie(lies(`karten/${karte}.json`), karte, { nebel, ausbau: true }), verdeckt = 0;
    z.einheiten.push({ ...kopie(z.einheiten[0]), id: z.naechsteId++, typ: 'pionier' }, { ...kopie(z.einheiten.find(u => u.seite === 'B')), id: z.naechsteId++, typ: 'leger' });
    for (const u of z.einheiten.slice(-2)) { // auf ein freies Feld daneben
      for (let y = 0; y < z.hoehe && u.x >= 0; y++) for (let x = 0; x < z.breite; x++) if (R.aufFeld(z, u.x, u.y) !== u && !R.aufFeld(z, x, y) && R.gelaendeAuf(z, x, y).kosten.fuss && Math.abs(x - u.x) + Math.abs(y - u.y) < 4) { u.x = x; u.y = y; }
    }
    let gelegt = 0;
    for (let n = 0; n < phasen && !z.sieger; n++) {
      const zug = B.planeZug(z, stufe, 5), angriff = B.planeAngriff(z, stufe, 5);
      const fremd = kopie(z), s = R.ziehende(z);
      for (const m of z.minen) if (m.seite !== s && !R.kenntMine(z, s, m)) verdeckt++;
      fremd.minen = z.minen.filter(m => R.kenntMine(z, s, m));
      assert.deepEqual(B.planeZug(fremd, stufe, 5), zug, 'Runde ' + z.runde);
      gelegt += zug.filter(q => ['legen', 'sperren'].includes(q.art)).length;
      z = R.loeseAuf(z, zug, angriff).zustand;
    }
    if (stufe === 'mittel') assert.ok(gelegt > 0 && verdeckt > 0, `gelegt ${gelegt}, verdeckt ${verdeckt}`);
  });
}

// ---- Schwere Artillerie und Sturmtrupps ----

test('Neue Einheiten gibt es nur mit Ausbau', () => {
  const ohne = stand([fernA, fernB], { ausbau: false }), mit = stand([fernA, fernB]);
  for (const [s, L] of [['A', ['sturm', 'haubitze']], ['B', ['greifer', 'belagerer']]]) for (const n of L) {
    assert.ok(!R.baubar(s).includes(n) && !R.baubar(s, ohne).includes(n) && R.baubar(s, mit).includes(n), n);
  }
});

test('Schwere Artillerie: trifft 4 bis 7 Felder weit, nicht näher und nicht nach der Fahrt', () => {
  const trifft = (typ, x) => R.ziele(stand([['roboter', 'B', x, 1], [typ, 'A', 0, 1]], { phase: 2 }), 2).length > 0;
  assert.deepEqual([3, 4, 7, 8].map(x => trifft('haubitze', x)), [false, true, true, false]);
  const z = stand([['haubitze', 'A', 0, 1], ['roboter', 'B', 6, 1], fernB]);
  const n = R.loeseAuf(z, [b('zug', 1, 1, 1)], []).zustand;
  assert.equal(n.phase, 2);
  assert.deepEqual(R.ziele(n, 1), []);
});

test('Sturmtrupps: nehmen Gebäude ein, Bunker schützt gegen sie nur halb, fahren im Depot mit', () => {
  const bau = [{ art: 'bunker', x: 3, y: 1, seite: 'B' }];
  const z = stand([['sturm', 'A', 2, 1], ['greifer', 'B', 3, 1], ['kundschafter', 'A', 4, 1], fernB], { gebaeude: bau, phase: 2 });
  const S = (a, c) => R.schaden(z, R.einheit(z, a), R.einheit(z, c));
  assert.equal(S(1, 2), 18); // 40 × 70 % − 10 Panzerung
  assert.equal(S(3, 2), 1);
  const ein = stand([['sturm', 'A', 2, 1], fernB], { gebaeude: bau });
  assert.equal(R.loeseAuf(ein, [b('zug', 1, 3, 1)], []).zustand.gebaeude[0].seite, 'A');
  const f = typ => R.erreichbar(stand([[typ, 'A', 2, 1], ['depot', 'A', 3, 1], fernB]), 1).some(q => q.einsteigen === 2);
  assert.ok(f('sturm') && f('kundschafter') && !f('pionier'));
});

// ---- Was die Mutationsprobe offen ließ ----

test('Mine: verrät im Nebel, wer hineinfährt, auch wenn er überlebt', () => {
  const g = ['EEEEEEEEEE', 'EEEEEWEEEE', 'EEEEEEEEEE', 'EEEEEEEEEE'];
  const z = stand([['roboter', 'B', 6, 1], ['panzer', 'A', 0, 1], fernA], { gelaende: g, phase: 2, nebel: true, minen: [['A', 5, 1]] });
  const n = R.loeseAuf(z, [b('zug', 1, 5, 1)], []);
  assert.ok(R.einheit(n.zustand, 1).blitz);
  const w = R.wahrnehmung(z, n.zustand, n.ereignisse, 'A');
  assert.ok(w.vorher.einheiten.some(u => u.id === 1) && arten(w.ereignisse).includes('mine'));
});

test('Mine: Wer durch sie fällt, erscheint in der Wiedergabe', () => {
  const g = ['EEEEEEEEEE', 'EEEEEWEEEE', 'EEEEEEEEEE', 'EEEEEEEEEE'];
  const z = stand([['roboter', 'B', 6, 1], ['panzer', 'A', 0, 1], fernA, fernB], { gelaende: g, phase: 2, nebel: true, minen: [['A', 5, 1]] });
  z.einheiten[0].lp = 30;
  const n = R.loeseAuf(z, [b('zug', 1, 5, 1)], []), w = R.wahrnehmung(z, n.zustand, n.ereignisse, 'A');
  assert.ok(!R.einheit(n.zustand, 1) && w.vorher.einheiten.some(u => u.id === 1));
});

test('Nebel: Eine ungesehen gebaute Sperre nennt den Pionier nicht', () => {
  const z = stand([['leger', 'B', 8, 1], ['panzer', 'A', 0, 1], fernA], { phase: 2, nebel: true });
  const n = R.loeseAuf(z, [b('sperren', 1, 7, 1)], []);
  const e = R.wahrnehmung(z, n.zustand, n.ereignisse, 'A').ereignisse.find(q => q.art === 'gesperrt');
  assert.ok(e && !('id' in e) && e.x === 7);
  assert.equal(R.wahrnehmung(z, n.zustand, n.ereignisse, 'B').ereignisse.find(q => q.art === 'gesperrt').id, 1);
});

test('Ohne Nebel erkennt auch die gefilterte Stellung den Sieg durch Vernichtung', () => {
  const z = stand([['panzer', 'A', 2, 1], ['spinne', 'B', 3, 1]], { phase: 2 });
  z.einheiten[1].lp = 5;
  assert.equal(R.loeseAuf(R.sicht(z, 'A'), [], [{ id: 1, ziel: 2 }]).zustand.sieger, 'A');
});

test('Computer: Sein Plan hängt ohne Nebel nicht von verdeckten fremden Minen ab', () => {
  const karte = lies('karten/taeler.json');
  for (const stufe of ['mittel', 'schwer']) for (const saat of [1, 2, 3]) {
    let z = R.neuePartie(karte, 'taeler', { ausbau: true });
    for (let i = 0; i < 5; i++) z = R.loeseAuf(z, B.planeZug(z, 'mittel', saat), B.planeAngriff(z, 'mittel', saat)).zustand;
    const s = R.ziehende(z), g = R.angreifende(z), mit = kopie(z), belegt = (x, y) => R.aufFeld(z, x, y) || R.gebaeudeAuf(z, x, y);
    // Überall Minen der Gegenseite, wo keiner davon weiß
    const legeAus = seite => { mit.minen = []; for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if (!belegt(x, y)) { const m = { x, y, seite: seite === 'A' ? 'B' : 'A' }; if (!R.kenntMine(z, seite, m)) mit.minen.push(m); } };
    z.minen = [];
    legeAus(s); assert.deepEqual(B.planeZug(mit, stufe, saat), B.planeZug(z, stufe, saat), stufe + ' Zug');
    legeAus(g); assert.deepEqual(B.planeAngriff(mit, stufe, saat), B.planeAngriff(z, stufe, saat), stufe + ' Angriff');
  }
});

test('Ohne Nebel zeigt auch die Wiedergabe keine fremden Minen', () => {
  const z = stand([['panzer', 'A', 0, 1], fernB], { minen: [['B', 5, 1], ['A', 6, 1]] }), n = R.loeseAuf(z, [], []);
  assert.deepEqual(R.wahrnehmung(z, n.zustand, n.ereignisse, 'A').vorher.minen, [{ x: 6, y: 1, seite: 'A' }]);
});

test('Aussteigen führt nicht auf eine bekannte fremde Mine', () => {
  const z = stand([['depot', 'A', 2, 1], ['kundschafter', 'A', 2, 1], ['pionier', 'A', 4, 2], fernB], { minen: [['B', 3, 1]] });
  z.einheiten[1].in = 1;
  assert.ok(!da(R.aussteigen(z, 2, 2, 1), 3, 1));
  z.einheiten = z.einheiten.filter(u => u.id !== 3); // Ohne Pionier weiß es niemand
  assert.ok(da(R.aussteigen(z, 2, 2, 1), 3, 1));
});

test('Computer: plant immer nur mit der Sicht seiner Seite', () => {
  const L = [], spion = { ...R, sicht: (z, s) => { L.push(s); return R.sicht(z, s); } }, C = macheBot(D, spion);
  const z = stand([['panzer', 'A', 2, 1], ['roboter', 'B', 4, 1], fernA, fernB], { gebaeude: [{ art: 'hq', x: 0, y: 0, seite: 'A' }, { art: 'hq', x: 9, y: 0, seite: 'B' }] });
  for (const [n, s] of [['planeZug', 'A'], ['planeAngriff', 'B'], ['freundZug', 'A'], ['freundAngriff', 'B']]) { L.length = 0; C[n](z, 'mittel', 1); assert.equal(L[0], s, n); }
});
test('Schwere Geschütze und Sturmtrupps schlagen auch durch, wenn im Bunker etwas steht, das nicht hineinpasst', () => {
  const karte = lies('missionen/a2.json'), z = R.neuePartie(karte, 'a2'), v = z.einheiten.find(u => u.typ === 'roboter' && z.gebaeude.some(g => g.art === 'bunker' && g.x === u.x && g.y === u.y)); assert.ok(v);
  const schuetze = typ => ({ ...z.einheiten.find(u => u.seite === 'A'), id: 900, typ, x: v.x, y: v.y + 3 });
  const drin = R.schaden(z, schuetze('raketen'), v), halb = { ...z, gebaeude: z.gebaeude.filter(g => g.x !== v.x || g.y !== v.y) }, frei = R.schaden(halb, schuetze('raketen'), v);
  assert.ok(drin >= 15 && drin < frei, `${drin} von ${frei}`);
});
test('Mine: Wer mitten auf dem Weg fällt, bleibt auf dem Minenfeld liegen', () => {
  const z = stand([['panzer', 'A', 0, 0], fernA, fernB], { minen: [['B', 2, 0]] });
  const u = z.einheiten[0]; u.lp = 30;
  const r = R.loeseAuf(z, [b('zug', u.id, 3, 0)], []), weg = r.ereignisse.find(e => e.art === 'bewegt').weg, tot = r.ereignisse.find(e => e.art === 'zerstoert');
  assert.ok(weg.some(([x, y]) => x === 2 && y === 0), JSON.stringify(weg));
  assert.deepEqual([tot.x, tot.y], [2, 0]); assert.deepEqual(r.zustand.wracks.map(w => [w.x, w.y]), [[2, 0]]);
});

test('Nebel: Das Räumen einer unbekannten fremden Mine wird nicht gemeldet, das der eigenen schon', () => {
  const z = stand([['depot', 'A', 0, 3], ['berger', 'B', 9, 3]], { nebel: true, minen: [['B', 8, 0]] }), nach = kopie(z); nach.minen = [];
  const E = [{ art: 'geraeumt', id: 2, x: 8, y: 0, seite: 'B', sperre: false }];
  const sieht = s => R.wahrnehmung(z, nach, E, s).ereignisse?.length ?? R.wahrnehmung(z, nach, E, s).length;
  assert.equal(sieht('A'), 0); assert.equal(sieht('B'), 1);
});
