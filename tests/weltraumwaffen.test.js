// Weltraumwaffen: Wolframstäbe (Menschen), Orbitallaser (Maschinen), Saatkomet (Pflanzen).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { mangel } from '../app/staende.js';
import { abstand, nachbarn } from '../regeln/hex.js';
import { richtungZu, WAFFEN } from '../app/schlagwahl.js';
import { nachEinschlag } from '../ansicht/stile/retro/schlag.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), bot = macheBot(D, R);
let id;
const e = (typ, seite, x, y, mehr = {}) => ({ id: id++, typ, seite, x, y, lp: 100, ep: 0, gefahren: false, in: null, seit: 0, abschuesse: 0, kann: [], ...mehr });
/** Offenes Feld 14 x 14. A spielt die genannte Partei und hält das Kontrollzentrum bei (2,2), Fabriken stehen fern. */
function feld(partei, einheiten, { boden = [], gebaeude = [], ...mehr } = {}) {
  id = 1;
  const gelaende = Array.from({ length: 14 }, () => [...'E'.repeat(14)]); for (const [x, y, c] of boden) gelaende[y][x] = c;
  const karte = { breite: 14, hoehe: 14, material: 300, gelaende: gelaende.map(r => r.join('')), zentrum: [{ x: 2, y: 2, seite: 'A' }], orbital: { A: 1, B: 1 }, einheiten: [],
    gebaeude: [{ art: 'fabrik', seite: 'A', x: 0, y: 13 }, { art: 'fabrik', seite: 'B', x: 13, y: 0 }, ...gebaeude] };
  const z = R.neuePartie(karte, 'taeler', { nebel: false, ausbau: true });
  z.partei = { A: partei, B: 'maschinen' }; z.einheiten = [() => e('kundschafter', 'A', 0, 12), () => e('roboter', 'B', 13, 1), ...einheiten].map(f => f()); z.naechsteId = 100;
  return Object.assign(z, mehr);
}
const schlag = (x, y, mehr = {}) => ({ art: 'satellit', einsatz: 'orbital', x, y, ...mehr });
/** Befiehlt den Schlag und spielt bis zum Einschlag. */
function feuer(z, befehl) {
  z = R.loeseAuf(z, [befehl], []).zustand; const signal = z.signale.find(q => q.art === 'orbital');
  for (let i = 0; i < 6; i++) { const vor = z, r = R.loeseAuf(z, [], []); z = r.zustand; const c = r.ereignisse.find(q => q.art === 'einschlag'); if (c) return { z, vor, e: c, E: r.ereignisse, signal, runden: i }; }
  assert.fail('kein Einschlag');
}
const satz = L => L.map(f => `${f.x},${f.y}`).sort().join(' ');
const reihe = (typ, L) => L.map(([x, y]) => () => e(typ, 'B', x, y));

test('Jede Partei hat ihre eigene Waffe', () => {
  for (const [p, w] of [['menschen', 'staebe'], ['maschinen', 'laser'], ['pflanzen', 'komet']]) {
    const { signal, e: c } = feuer(feld(p, []), schlag(6, 6)); assert.equal(signal.waffe, w); assert.equal(c.waffe, w); assert.equal(R.weltraumwaffe(feld(p, []), 'A'), w);
  }
});
test('Wolframstäbe: fünf Felder in einer geraden Linie, drei Achsen, am Kartenrand abgeschnitten', () => {
  const z = feld('menschen', []), linie = (x, y, richtung) => R.schlagfelder(z, { x, y, waffe: 'staebe', richtung });
  assert.equal(satz(linie(6, 6, 0)), '4,6 5,6 6,6 7,6 8,6'); assert.equal(satz(linie(6, 6, 0)), satz(linie(6, 6, 3)));
  assert.equal(satz(linie(6, 6, 1)), '5,7 5,8 6,5 6,6 7,4'); assert.equal(satz(linie(6, 6, 2)), '5,4 5,5 6,6 6,7 7,8');
  for (const [x, y] of [[6, 6], [6, 7]]) for (const r of [0, 1, 2]) { const L = linie(x, y, r); assert.equal(L.length, 5); assert.deepEqual(L.map(f => abstand(f.x, f.y, x, y)).sort(), [0, 1, 1, 2, 2]); assert.equal(Math.max(...L.flatMap(a => L.map(b => abstand(a.x, a.y, b.x, b.y)))), 4); assert.ok(L.every(f => f.w === 100)); }
  assert.equal(satz(linie(0, 0, 0)), '0,0 1,0 2,0');
});
test('Wolframstäbe: volle Wucht auf der Linie, daneben nichts, auch auf Eigene, nie auf Flieger', () => {
  const z = feld('menschen', [...reihe('panzer', [[4, 6], [6, 6], [7, 5]]), () => e('drohne', 'B', 5, 6), () => e('panzer', 'A', 8, 6)]);
  const { z: n, runden } = feuer(z, schlag(6, 6, { richtung: 0 }));
  assert.equal(runden, 1); // Ankündigung, Zug des Gegners, dann der eigene
  assert.deepEqual(n.einheiten.filter(u => ['panzer', 'drohne'].includes(u.typ)).map(u => [u.typ, u.x, u.y, u.lp]), [['panzer', 7, 5, 100], ['drohne', 5, 6, 100]]);
});
test('Wolframstäbe: Straßen und Bunker auf der Linie werden Trümmer, alles andere bleibt', () => {
  const z = feld('menschen', [() => e('greifer', 'B', 7, 6)], { boden: [[5, 6, 'P'], [6, 5, 'P'], [8, 6, 'W']], gebaeude: [{ art: 'bunker', seite: 'B', x: 7, y: 6 }, { art: 'bunker', seite: 'B', x: 7, y: 7 }, { art: 'mine', seite: 'B', x: 4, y: 6 }] });
  const minen = [[6, 6], [6, 7]].map(([x, y]) => ({ x, y, seite: 'B' })), { z: n, e: c } = feuer(Object.assign(z, { minen, sperren: [{ x: 5, y: 6 }, { x: 5, y: 5 }] }), schlag(6, 6));
  assert.equal(n.gelaende[6], 'EEEEETETWEEEEE'); assert.equal(n.gelaende[5][6], 'P');
  assert.deepEqual(n.gebaeude.filter(g => g.art === 'bunker').map(g => [g.x, g.y]), [[7, 7]]); assert.deepEqual(n.gebaeude.find(g => g.art === 'mine').seite, 'B');
  assert.deepEqual(c.bunker, [{ x: 7, y: 6 }]); assert.deepEqual(n.minen.map(m => [m.x, m.y]), [[6, 7]]); assert.deepEqual(n.sperren.map(m => [m.x, m.y]), [[5, 5]]);
  assert.ok(!n.einheiten.some(u => u.typ === 'greifer'), 'Der Bunker schützt nicht');
});
test('Wolframstäbe: unerlaubte Richtung wird abgelehnt, die Gegenrichtung ist dieselbe Linie, ohne Angabe waagerecht', () => {
  for (const richtung of [-1, 6, 1.5, '1', null]) assert.throws(() => R.loeseAuf(feld('menschen', []), [schlag(6, 6, { richtung })], []), JSON.stringify(richtung));
  assert.equal(feuer(feld('menschen', []), schlag(6, 6, { richtung: 5 })).signal.richtung, 2); assert.equal(feuer(feld('menschen', []), schlag(6, 6)).signal.richtung, 0);
  assert.equal(feuer(feld('maschinen', []), schlag(6, 6, { richtung: 2 })).signal.richtung, undefined);
});
test('Orbitallaser: 100, 100, 50 und verbranntes Land bis einen Ring, Wald wird dort Ebene', () => {
  const boden = [[6, 6, 'W'], [7, 6, 'W'], [8, 6, 'W'], [5, 6, 'P'], [6, 5, '~'], [5, 5, 'G']], z = feld('maschinen', reihe('panzer', [[6, 6], [7, 6], [8, 6], [9, 6]]), { boden, gebaeude: [{ art: 'bunker', seite: 'B', x: 6, y: 7 }] });
  const { z: n } = feuer(z, schlag(6, 6));
  assert.deepEqual(n.einheiten.filter(u => u.typ === 'panzer').map(u => [u.x, u.lp]), [[8, 50], [9, 100]]);
  assert.equal(n.gelaende[6], 'EEEEEPEEWEEEEE'); assert.equal(n.gelaende[5].slice(5, 7), 'G~'); assert.ok(n.gebaeude.some(g => g.art === 'bunker'));
  assert.equal(satz(n.narben), '5,5 5,6 5,7 6,6 6,7 7,6'); assert.ok(n.narben.every(f => f.waffe === 'laser')); // Wasser brennt nicht
});
test('Saatkomet: 60 im Ziel, 30 daneben, getroffene Felder verseucht, Wasser, Strand und Fels bleiben', () => {
  const boden = [[6, 6, 'W'], [7, 6, 'P'], [5, 6, '~'], [6, 5, 'A'], [5, 5, 'G'], [5, 7, 'M']], z = feld('pflanzen', reihe('panzer', [[6, 6], [7, 6], [8, 6]]), { boden });
  const { z: n, E } = feuer(z, schlag(6, 6));
  assert.deepEqual(n.einheiten.filter(u => u.typ === 'panzer').map(u => u.lp), [40, 70, 100]);
  assert.equal(n.gelaende[6], 'EEEEE~VVEEEEEE'); assert.equal(n.gelaende[5].slice(5, 7), 'GA'); assert.equal(n.gelaende[7].slice(5, 7), 'MV');
  const t = E.find(q => q.art === 'getrieben'); assert.deepEqual([t.x, t.y, t.typ, t.seite], [6, 7, 'ranke', 'A'], 'Ziel besetzt: der Ableger wächst daneben');
});
test('Saatkomet: Der Ableger wächst im Ziel, sobald es frei ist, und fehlt, wo nichts wachsen kann', () => {
  const frei = feuer(feld('pflanzen', reihe('panzer', [[6, 6]]).map(f => () => ({ ...f(), lp: 50 }))), schlag(6, 6));
  assert.deepEqual(frei.z.einheiten.filter(u => u.typ === 'ranke').map(u => [u.x, u.y, u.seite, u.lp]), [[6, 6, 'A', 100]]);
  assert.ok(frei.E.findIndex(q => q.art === 'zerstoert') < frei.E.findIndex(q => q.art === 'getrieben'));
  const see = feld('pflanzen', [], { boden: [4, 5, 6, 7, 8].flatMap(x => [4, 5, 6, 7, 8].map(y => [x, y, '~'])) }), nass = feuer(see, schlag(6, 6));
  assert.ok(!nass.E.some(q => q.art === 'getrieben')); assert.deepEqual(nass.z.gelaende, see.gelaende);
});
test('Stäbe und Laser treffen Schiffe voll, der Komet mit seinem Schaden', () => {
  const see = [4, 5, 6, 7, 8].flatMap(x => [4, 5, 6, 7, 8].map(y => [x, y, 'M'])), schiff = Object.keys(D.einheiten).find(n => D.einheiten[n].antrieb === 'schiff' && !D.einheiten[n].taucht && D.einheiten[n].partei === 'maschinen') ?? Object.keys(D.einheiten).find(n => D.einheiten[n].antrieb === 'schiff');
  const lp = p => feuer(feld(p, [() => e(schiff, 'B', 6, 6)], { boden: see }), schlag(6, 6)).z.einheiten.find(u => u.typ === schiff)?.lp;
  assert.equal(lp('menschen'), undefined); assert.equal(lp('maschinen'), undefined); assert.equal(lp('pflanzen'), 40);
});
test('Beide Seiten sehen Waffe und Richtung der Ankündigung, imSchlag meldet genau diese Felder', () => {
  const z = Object.assign(feld('menschen', [() => e('panzer', 'B', 6, 6)]), { nebel: true, spuren: { A: [], B: [] } }), a = R.loeseAuf(z, [schlag(6, 6, { richtung: 1 })], []), n = a.zustand;
  for (const s of ['A', 'B']) { const q = R.sicht(n, s).signale.find(v => v.art === 'orbital'); assert.equal(q.waffe, 'staebe'); assert.equal(q.richtung, 1); const c = R.wahrnehmung(z, n, a.ereignisse, s).ereignisse.find(v => v.einsatz === 'orbital'); assert.equal(c.waffe, 'staebe'); assert.equal(c.richtung, 1); }
  assert.equal(R.imSchlag(n, 7, 4), 100); assert.equal(R.imSchlag(n, 7, 6), 0);
});
test('Spielstände prüfen Waffe, Richtung und Narben', () => {
  const p = (q, mehr = {}) => { const z = feld('menschen', []); z.signale.push({ art: 'orbital', seite: 'A', x: 6, y: 6, rest: 2, ...q }); return mangel({ zustand: { ...z, ...mehr }, schritt: 'zug', zuege: [], angriffe: [], bot: null }, D, ['taeler']); };
  for (const q of [{}, { waffe: 'staebe', richtung: 2 }, { waffe: 'laser' }, { waffe: 'komet' }]) assert.equal(p(q), null, JSON.stringify(q));
  for (const q of [{ waffe: 'blitz' }, { waffe: 'staebe' }, { waffe: 'staebe', richtung: 3 }, { waffe: 'laser', richtung: 0 }, { art: 'stoerung', waffe: 'laser' }]) assert.ok(p(q), JSON.stringify(q));
  assert.equal(p({}, { narben: [{ x: 1, y: 1, waffe: 'laser' }] }), null); for (const narben of [[{ x: 99, y: 1, waffe: 'laser' }], [{ x: 1, y: 1 }], 3]) assert.ok(p({}, { narben }));
});
const mitHq = z => { z.gebaeude.push({ art: 'hq', seite: 'A', x: 0, y: 11 }, { art: 'hq', seite: 'B', x: 13, y: 2 }); return z; };
const plan = z => bot.planeZug(z, 'mittel', 1).find(b => b.einsatz === 'orbital');
test('Computer: legt die Stäbe längs auf eine Kolonne, in jeder Richtung, und spart sie sonst auf', () => {
  for (const richtung of [0, 1, 2]) {
    const L = R.schlagfelder(feld('menschen', []), { x: 7, y: 7, waffe: 'staebe', richtung }).map(f => [f.x, f.y]);
    const z = mitHq(feld('menschen', reihe('geschuetz', L))), b = plan(z); assert.ok(b, 'Kolonne lohnt'); assert.deepEqual([b.x, b.y, b.richtung], [7, 7, richtung]);
  }
  assert.equal(plan(mitHq(feld('menschen', reihe('geschuetz', [[7, 7]])))), undefined, 'einer lohnt nicht');
  assert.equal(plan(mitHq(feld('menschen', reihe('geschuetz', [[7, 3], [3, 7], [11, 7], [7, 11], [9, 9]])))), undefined, 'verstreut lohnt nicht');
});
test('Computer: der Nebel verbirgt ihm die Kolonne auch bei der Zielwahl', () => {
  const L = [4, 5, 6, 7, 8].map(x => [x, 6]), z = mitHq(feld('menschen', reihe('geschuetz', L))); assert.ok(plan(z));
  const nebel = Object.assign(structuredClone(z), { nebel: true, spuren: { A: [], B: [] } }); assert.ok(!R.sicht(nebel, 'A').einheiten.some(u => u.typ === 'geschuetz')); assert.equal(plan(nebel), undefined);
});
test('Computer: verlässt die Linie der Stäbe, Felder daneben gelten als sicher', () => {
  const z = mitHq(feld('menschen', reihe('geschuetz', [[6, 6], [7, 6]]))), n = R.loeseAuf(z, [], []).zustand; n.signale.push({ art: 'orbital', seite: 'A', x: 6, y: 6, waffe: 'staebe', richtung: 0, rest: 1 });
  const m = R.loeseAuf(n, bot.planeZug(R.sicht(n, 'B'), 'mittel', 1), []); assert.ok(m.ereignisse.some(q => q.art === 'einschlag' || q.art === 'bewegt'));
  for (const u of m.zustand.einheiten.filter(v => v.seite === 'B')) assert.equal(R.imSchlag(n, u.x, u.y), 0); assert.equal(m.zustand.einheiten.filter(u => u.typ === 'geschuetz').length, 2);
});
test('Computer: feuert auch Laser und Komet und trifft damit nicht die eigenen Leute', () => {
  const klumpen = reihe('geschuetz', [[7, 6], [6, 6], [8, 6], [7, 7], [7, 5]]), eigene = [[6, 5], [6, 7], [8, 5], [8, 7], [5, 6]].map(([x, y]) => () => e('haubitze', 'A', x, y, { gefahren: true }));
  for (const p of ['maschinen', 'pflanzen']) { assert.ok(plan(mitHq(feld(p, klumpen))), p); assert.equal(plan(mitHq(feld(p, [...klumpen, ...eigene]))), undefined, p); }
});

test('Bedienung: Ein Tipp in jede der sechs Richtungen legt genau die Linie, die durch das getippte Feld geht', () => {
  const z = feld('menschen', []);
  for (const ziel of [{ x: 6, y: 6 }, { x: 6, y: 7 }]) nachbarn(ziel.x, ziel.y).forEach(([x, y], i) => {
    const r = richtungZu(ziel, { x, y }); assert.equal(r, i % 3);
    assert.ok(R.schlagfelder(z, { waffe: 'staebe', ...ziel, richtung: r }).some(f => f.x === x && f.y === y), `${x},${y}`);
  });
  assert.equal(richtungZu({ x: 6, y: 6 }, { x: 12, y: 7 }), 0, 'weit weg zählt die Himmelsrichtung');
  for (const w of ['staebe', 'laser', 'komet', 'undefined']) assert.ok(WAFFEN[w].name && WAFFEN[w].gemeldet && WAFFEN[w].ruf, w);
});

test('Kronwerk: Jede Seite hat eine Weltraumwaffe und ein eigenes Kontrollzentrum in Reichweite, punktgleich verteilt', () => {
  const k = lies('karten/kronwerk.json'); assert.deepEqual(k.orbital, { A: 1, B: 1 }); assert.equal(k.zentrum.length, 2);
  const [a, b] = k.zentrum, hq = s => k.gebaeude.find(g => g.art === 'hq' && g.seite === s), weg = (p, q) => abstand(p.x, p.y, q.x, q.y);
  assert.equal(weg(a, hq('A')), weg(b, hq('B'))); assert.equal(weg(a, hq('B')), weg(b, hq('A')));
});
test('Retro 2D zeigt nach dem Einschlag denselben Boden, den die Regeln berechnen', () => {
  const boden = [[5, 6, 'P'], [6, 6, 'W'], [7, 6, 'P'], [8, 6, 'W'], [6, 5, '~'], [5, 5, 'G'], [5, 7, 'M'], [6, 7, 'A']], gebaeude = [{ art: 'bunker', seite: 'B', x: 7, y: 6 }, { art: 'mine', seite: 'B', x: 4, y: 6 }];
  const orte = L => satz(L ?? []), narben = L => (L ?? []).map(f => `${f.x},${f.y},${f.waffe}`).sort();
  for (const partei of ['menschen', 'maschinen', 'pflanzen']) for (const richtung of partei === 'menschen' ? [0, 1, 2] : [undefined]) {
    const z = Object.assign(feld(partei, [], { boden, gebaeude }), { minen: [[6, 6], [5, 8], [10, 10]].map(([x, y]) => ({ x, y, seite: 'B' })), sperren: [{ x: 5, y: 6 }, { x: 8, y: 6 }, { x: 11, y: 11 }], narben: [{ x: 1, y: 1, waffe: 'laser' }] });
    const { z: n, vor, e: c } = feuer(z, schlag(6, 6, richtung === undefined ? {} : { richtung })), r = nachEinschlag(vor, c, R.schlagfelder(vor, c)), wo = `${partei} ${richtung}`;
    assert.deepEqual(r.gelaende, n.gelaende, wo); assert.deepEqual(narben(r.narben), narben(n.narben), wo);
    for (const k of ['minen', 'sperren', 'gebaeude']) assert.equal(orte(r[k]), orte(n[k]), `${wo} ${k}`);
  }
});
test('Retro 2D: ein Schlag aus einem alten Spielstand räumt Minen und Sperren, lässt den Boden aber heil', () => {
  const z = Object.assign(feld('menschen', [], { boden: [[6, 6, 'W']] }), { minen: [{ x: 6, y: 6, seite: 'B' }, { x: 10, y: 10, seite: 'B' }], sperren: [{ x: 6, y: 8 }] }), v = { art: 'einschlag', x: 6, y: 6 }, r = nachEinschlag(z, v, R.schlagfelder(z, v));
  assert.equal(satz(r.minen), '10,10'); assert.deepEqual(r.sperren, []); assert.deepEqual(r.narben, []); assert.equal(r.gelaende, z.gelaende); assert.equal(r.gebaeude.length, z.gebaeude.length);
});
