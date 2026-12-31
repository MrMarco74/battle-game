// Probe „Kronwerk“: Sondereinheiten und Sondergebäude am Boden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln, SONDERBAU } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { fuerImmerGefallen, stelleAuf, nachMission, nachVerlust, neueKampagne } from '../regeln/kampagne.js';
import { mangel, kampagneGut } from '../app/staende.js';
import { befehleOk } from '../app/fern.js';
import { MISSIONEN } from '../app/missionen.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R), KARTE = lies('karten/kronwerk.json');
const EBENE = Array(9).fill('EEEEEEEEE'), WERK = { menschen: 'ruestungswerk', maschinen: 'kernschmiede', pflanzen: 'mutterbaum' }, SONDER = { menschen: 'landkreuzer', maschinen: 'schreiter', pflanzen: 'urbaum' };

/** einheiten: [typ, seite, x, y, felder]. Beide Seiten behalten immer jemanden in der Ecke. */
function stand(einheiten, { gelaende = EBENE, gebaeude = [], runde = 1, phase = 1, material = 0, parteien = {}, nebel = false, mehr = {} } = {}) {
  const alle = [...einheiten, ['kundschafter', 'A', 0, 8], ['spinne', 'B', 8, 0]];
  const z = R.neuePartie({ breite: gelaende[0].length, hoehe: gelaende.length, material, gebaeude, gelaende, ausbau: true, partei: { A: 'menschen', B: 'maschinen', ...parteien }, einheiten: alle.map(([typ, seite, x, y]) => ({ typ, seite, x, y })) }, 'test', { nebel });
  alle.forEach((e, i) => Object.assign(z.einheiten[i], e[4]));
  return Object.assign(z, { runde, phase, ...mehr });
}
const hole = (z, id) => R.einheit(z, id), E = (r, art) => r.ereignisse.filter(e => e.art === art);
const geh = (z, zuege = [], angriffe = []) => R.loeseAuf(z, zuege, angriffe);
const warte = (z, n) => { for (let i = 0; i < n; i++) z = geh(z).zustand; return z; };
const zug = (id, x, y) => ({ art: 'zug', id, x, y }), schuss = (id, ziel) => ({ id, ziel }), bau = (typ, x = 4, y = 4) => ({ art: 'bauen', typ, x, y });
const werk = (partei, seite, mehr = {}) => ({ art: WERK[partei], seite, x: 4, y: 4, ...mehr });
/** Werk der Partei in der Hand von A, lange genug gehalten, Material satt. */
const bereit = (partei = 'menschen', einheiten = [], o = {}) => stand(einheiten, { gebaeude: [werk(partei, 'A')], runde: 4, material: 5000, parteien: { A: partei }, ...o });

// ---- Bau ----
test('Sondergebäude: für jeden eine Fabrik, die Sondereinheit nur für die passende Partei', () => {
  for (const [p, art] of Object.entries(WERK)) for (const wer of Object.keys(WERK)) {
    const z = stand([], { gebaeude: [werk(p, 'A')], runde: 4, material: 5000, parteien: { A: wer } }), q = R.sonderbau(z, z.gebaeude[0]);
    assert.equal(SONDERBAU[art], p);
    assert.equal(q?.typ ?? null, wer === p ? SONDER[p] : null);
    const normal = { menschen: 'panzer', maschinen: 'roboter', pflanzen: 'pflanze' }[wer];
    assert.ok(geh(z, [bau(normal)]).zustand.einheiten.some(u => u.typ === normal), `${wer} baut im ${art}`);
    if (wer !== p) for (const t of Object.values(SONDER)) assert.throws(() => geh(z, [bau(t)]), /Sondereinheit nicht möglich/);
  }
  const z = stand([], { gebaeude: [werk('menschen', 'A'), { art: 'fabrik', seite: 'A', x: 1, y: 1 }], runde: 9, material: 5000 });
  assert.throws(() => geh(z, [bau('landkreuzer', 1, 1)]), /Sondereinheit nicht möglich/, 'Nicht in der Fabrik');
  assert.ok(!Object.values(SONDER).some(t => R.baubar('A', z).includes(t)));
});

test('Sondergebäude bringt Ertrag und hält die Seite am Leben wie eine Fabrik', () => {
  const z = stand([], { gebaeude: [werk('menschen', 'A')], phase: 2 });
  assert.equal(geh(z).zustand.material.A - z.material.A, 100);
  const y = stand([['panzer', 'B', 1, 7]], { phase: 1, gebaeude: [werk('menschen', 'A')] });
  y.einheiten = y.einheiten.filter(u => u.seite === 'B');
  assert.equal(geh(y).zustand.sieger, null, 'Wer noch ein Werk hat, ist nicht geschlagen');
});

test('Erst nach drei Runden am Stück darf gebaut werden, eine Rückeroberung fängt von vorn an', () => {
  let z = stand([['kundschafter', 'A', 4, 3]], { gebaeude: [werk('menschen', null)], material: 5000, runde: 2 });
  z = geh(z, [zug(1, 4, 4)]).zustand; // Runde 2: besetzt
  while (z.gebaeude[0].seite !== 'A') z = geh(z).zustand;
  const seit = z.gebaeude[0].seit;
  assert.ok(seit >= 2);
  while (z.runde < seit + 3 || z.phase !== 1) {
    if (z.phase === 1) { assert.equal(R.sonderbau(z, z.gebaeude[0]).grund, 'halten'); assert.throws(() => geh(z, [bau('landkreuzer')]), /nicht möglich/); }
    z = geh(z).zustand;
  }
  assert.equal(R.sonderbau(z, z.gebaeude[0]).grund, null);
  assert.equal(E(geh(z, [bau('landkreuzer')]), 'baubeginn').length, 1);
});

test('Bau: sofort bezahlt, zwei Runden sichtbar, das Werk ist so lange belegt, dann steht die Einheit da', () => {
  let z = bereit(), r = geh(z, [bau('landkreuzer')]);
  assert.equal(r.zustand.material.A, z.material.A - D.einheiten.landkreuzer.kosten);
  assert.deepEqual(r.zustand.gebaeude[0].bau, { typ: 'landkreuzer', seite: 'A', fertig: 6 });
  z = warte(r.zustand, 1);
  assert.equal(z.runde, 5); assert.ok(!z.einheiten.some(u => u.typ === 'landkreuzer'));
  assert.throws(() => geh(z, [bau('panzer')]), /entsteht schon/);
  assert.throws(() => geh(z, [bau('landkreuzer')]), /entsteht schon/);
  z = warte(z, 2);
  assert.equal(z.runde, 6); assert.ok(!z.einheiten.some(u => u.typ === 'landkreuzer'));
  const vor = z.material.A; r = geh(z);
  assert.ok(r.zustand.einheiten.some(u => u.typ === 'landkreuzer' && u.x === 4 && u.y === 4 && u.seite === 'A' && u.lp === 100));
  assert.equal(r.zustand.gebaeude[0].bau, undefined); assert.equal(r.zustand.material.A, vor, 'Nicht zweimal bezahlt');
  assert.equal(E(r, 'bau_fertig').length, 1);
});

test('Baubeginn und Bau sieht der Gegner auch im Nebel, die fertige Einheit nicht', () => {
  let z = bereit('menschen', [], { nebel: true }), r = geh(z, [bau('landkreuzer')]);
  const sieht = R.wahrnehmung(z, r.zustand, r.ereignisse, 'B');
  assert.ok((sieht.ereignisse ?? sieht).some(e => e.art === 'baubeginn' && e.typ === 'landkreuzer' && e.x === 4));
  assert.equal(R.sicht(r.zustand, 'B').gebaeude[0].bau.fertig, 6);
  z = warte(r.zustand, 3); r = geh(z);
  const L = R.wahrnehmung(z, r.zustand, r.ereignisse, 'B'); assert.ok(!(L.ereignisse ?? L).some(e => e.art === 'gebaut'));
});

test('Steht jemand auf dem Werk, wartet die fertige Einheit, und nichts geht verloren', () => {
  let z = geh(bereit('menschen', [['panzer', 'A', 4, 5]]), [bau('landkreuzer')]).zustand;
  z = warte(z, 3); hole(z, 1).y = 4;
  let r = geh(z); assert.equal(E(r, 'bau_blockiert').length, 1); assert.ok(r.zustand.gebaeude[0].bau);
  r = geh(geh(r.zustand).zustand, [zug(1, 4, 5)]);
  assert.ok(r.zustand.einheiten.some(u => u.typ === 'landkreuzer'));
});

test('Fällt das Werk vor der Fertigstellung, ist das Material weg, und für den Gegner ist es nur eine Fabrik', () => {
  let z = geh(bereit('menschen', [['greifer', 'B', 4, 5]]), [bau('landkreuzer')]).zustand, r, n = 0;
  const vor = z.material.A;
  r = geh(z, [zug(1, 4, 4)]);
  while (r.zustand.gebaeude[0].seite !== 'B' && n++ < 4) r = geh(r.zustand);
  assert.equal(E(r, 'bau_verloren').length, 1); assert.equal(r.zustand.gebaeude[0].bau, undefined);
  assert.ok(r.zustand.material.A <= vor + 100, 'Keine Erstattung');
  assert.equal(r.zustand.gebaeude[0].seit, r.ereignisse.length ? z.runde : -1);
  assert.equal(R.sonderbau(r.zustand, r.zustand.gebaeude[0]), null);
  z = warte(r.zustand, 9); assert.ok(!z.einheiten.some(u => u.typ === 'landkreuzer'));
});

test('Je Partei nur eine Sondereinheit gleichzeitig, auch bei zwei Werken und zwei Aufträgen', () => {
  const zwei = { gebaeude: [werk('menschen', 'A'), { ...werk('menschen', 'A'), x: 1, y: 1 }] };
  const z = bereit('menschen', [], zwei);
  assert.throws(() => geh(z, [bau('landkreuzer'), bau('landkreuzer', 1, 1)]), /nicht möglich/);
  const y = geh(geh(z, [bau('landkreuzer')]).zustand).zustand;
  assert.equal(R.sonderbau(y, y.gebaeude[1]).grund, 'anderswo'); assert.throws(() => geh(y, [bau('landkreuzer', 1, 1)]), /nicht möglich/);
  const x = bereit('menschen', [['landkreuzer', 'A', 7, 7]]);
  assert.equal(R.sonderbau(x, x.gebaeude[0]).grund, 'vorhanden'); assert.throws(() => geh(x, [bau('landkreuzer')]), /nicht möglich/);
  const w = bereit('menschen', [['schreiter', 'B', 7, 7]]); assert.equal(R.sonderbau(w, w.gebaeude[0]).grund, null, 'Die des Gegners zählt nicht');
  x.einheiten = x.einheiten.filter(u => u.typ !== 'landkreuzer'); assert.equal(R.sonderbau(x, x.gebaeude[0]).grund, null, 'Nach dem Verlust wieder');
});

test('Ohne genug Material kein Baubeginn', () => assert.throws(() => geh({ ...bereit(), material: { A: D.einheiten.landkreuzer.kosten - 1, B: 0 } }, [bau('landkreuzer')]), /Material/i));

// ---- Moralschock ----
const kreuzerTod = (mehr = [], o = {}) => stand([['landkreuzer', 'A', 4, 4, { lp: 1 }], ['roboter', 'B', 4, 3], ['panzer', 'A', 5, 5], ['panzer', 'A', 4, 7], ...mehr], o);
test('Moralschock: ein Drittel weniger Schaden im Umkreis 2, genau einen eigenen Angriff lang', () => {
  const r = geh(kreuzerTod([['roboter', 'B', 5, 6], ['roboter', 'B', 5, 4]]), [], [schuss(2, 1)]), q = E(r, 'moralschock')[0];
  assert.deepEqual([q.seite, q.x, q.y, q.typ, q.ids], ['A', 4, 4, 'landkreuzer', [3]]);
  let z = r.zustand; const ohne = structuredClone(z); delete hole(ohne, 3).schock;
  assert.equal(hole(z, 4).schock, undefined, 'Drei Felder weiter: nichts');
  const mit = R.schaden(z, hole(z, 3), hole(z, 5)), frei = R.schaden(ohne, hole(ohne, 3), hole(ohne, 5)), p = D.einheiten.roboter.panzerung;
  assert.ok(Math.abs((mit + p) / (frei + p) - .7) < .03, `${mit} statt ${frei}`);
  z = geh(z, [], [schuss(3, 5), schuss(4, null)]).zustand; assert.equal(hole(z, 5).lp, 100 - mit); // Phase 2: A greift geschwächt an
  z = geh(z).zustand; assert.equal(hole(z, 3).schock, undefined, 'Eine Runde später vorbei');
});

test('Moralschock trifft auch den, dessen Einheit im eigenen Angriff nie dran war, gleich lang', () => {
  // B verliert in Phase 2, dann greift B in Phase 1 an: genau einmal geschwächt
  let z = stand([['schreiter', 'B', 4, 4, { lp: 1 }], ['panzer', 'A', 4, 5], ['roboter', 'B', 4, 3]], { phase: 2 });
  z = geh(z, [], [schuss(2, 1)]).zustand; assert.ok(hole(z, 3).schock); z = geh(z).zustand; assert.ok(hole(z, 3).schock); z = geh(z).zustand; assert.equal(hole(z, 3).schock, undefined);
});

test('Moralschock gilt nicht für Gegner, nicht für normale Verluste und verändert keinen Schuss derselben Phase', () => {
  const r = geh(kreuzerTod([['spinne', 'B', 3, 4]]), [], [schuss(2, 1)]);
  assert.ok(r.zustand.einheiten.every(u => u.seite === 'A' || !u.schock));
  const p = geh(stand([['panzer', 'A', 4, 4, { lp: 1 }], ['roboter', 'B', 4, 3], ['panzer', 'A', 5, 5]]), [], [schuss(2, 1)]);
  assert.equal(E(p, 'moralschock').length, 0);
});

test('Moralschock: im Nebel erfährt der Gegner nur, wen er sieht', () => {
  const z = kreuzerTod([], { nebel: true }), r = geh(z, [], [schuss(2, 1)]), w = R.wahrnehmung(z, r.zustand, r.ereignisse, 'B'), q = (w.ereignisse ?? w).find(e => e.art === 'moralschock');
  assert.ok(q); assert.ok(q.ids.every(id => r.zustand.einheiten.some(u => u.id === id && R.sieht(r.zustand, 'B', u))));
  const weit = stand([['schreiter', 'B', 4, 4, { lp: 1 }], ['roboter', 'B', 6, 4], ['raketen', 'A', 1, 4]], { nebel: true, phase: 2, gelaende: EBENE.map((_, y) => (y === 4 ? 'EEEEEEWEE' : 'EEEEEEEEE')) });
  hole(weit, 1).blitz = true; const s = geh(weit, [], [schuss(3, 1)]), v = R.wahrnehmung(weit, s.zustand, s.ereignisse, 'A');
  assert.deepEqual(E(s, 'moralschock')[0].ids, [2]); assert.deepEqual((v.ereignisse ?? v).find(e => e.art === 'moralschock').ids, []);
});

test('Kampfbericht: Nur die eigene Sondereinheit ist für die Kampagne verloren, nicht die eines Verbündeten', () => {
  const faellt = (einmalig, freund) => { const z = kreuzerTod(); if (einmalig) z.einmalig = true; if (freund) hole(z, 1).freund = true; const r = geh(z, [], [schuss(2, 1)]); return [r.zustand, E(r, 'moralschock')[0], z, r.ereignisse]; };
  const [z, e, vor, alle] = faellt(true, true); assert.equal(e.freund, true); assert.deepEqual(e.ids, [3]); assert.equal(fuerImmerGefallen(z, e), false); assert.equal(z.verloren, undefined);
  const w = R.wahrnehmung(vor, z, alle, 'A'); assert.equal((w.ereignisse ?? w).find(q => q.art === 'moralschock').freund, true, 'auch im Nebel');
  const [y, d] = faellt(true, false); assert.ok(!('freund' in d)); assert.equal(fuerImmerGefallen(y, d), true); assert.deepEqual(y.verloren, [{ typ: 'landkreuzer', seite: 'A' }]);
  assert.equal(fuerImmerGefallen(...faellt(false, false).slice(0, 2)), false, 'außerhalb der Kampagne nie'); assert.equal(fuerImmerGefallen(y, { ...d, seite: 'B' }), false, 'die des Gegners nicht');
  assert.match(readFileSync(new URL('../app/app.js', import.meta.url), 'utf8'), /fuerImmerGefallen\(p\.zustand, e\) \? tx\('\. Für diese Kampagne ist er verloren'\)/);
});

// ---- Landkreuzer ----
test('Landkreuzer: zwei Schüsse je Runde, nur auf verschiedene Ziele, andere Einheiten nur einer', () => {
  const z = stand([['landkreuzer', 'A', 4, 4], ['roboter', 'B', 4, 3], ['roboter', 'B', 5, 5], ['jaeger', 'B', 4, 6], ['panzer', 'A', 5, 4]], { phase: 2 });
  const r = geh(z, [], [schuss(1, 2), schuss(1, 3)]);
  assert.deepEqual(E(r, 'angriff').filter(e => e.id === 1).map(e => e.ziel), [2, 3]);
  assert.throws(() => geh(z, [], [schuss(1, 2), schuss(1, 2)]), /Unerlaubter/);
  assert.throws(() => geh(z, [], [schuss(1, 2), schuss(1, 3), schuss(1, 4)]), /Unerlaubter/);
  assert.throws(() => geh(z, [], [schuss(1, null), schuss(1, 3)]), /Unerlaubter/); assert.throws(() => geh(z, [], [schuss(1, 3), schuss(1, null)]), /Unerlaubter/);
  assert.throws(() => geh(z, [], [schuss(5, 2), schuss(5, 3)]), /Unerlaubter/);
});

test('Landkreuzer: Die Reihenfolge der Befehle ändert nichts', () => {
  const z = stand([['landkreuzer', 'A', 4, 4], ['roboter', 'B', 4, 3, { lp: 20 }], ['roboter', 'B', 5, 5, { lp: 20 }], ['panzer', 'A', 5, 4], ['panzer', 'A', 3, 4]], { phase: 2 });
  const L = [schuss(1, 2), schuss(1, 3), schuss(4, 2), schuss(5, 2), schuss(4, 3)].slice(0, 4), soll = geh(z, [], L);
  for (const p of [[3, 2, 1, 0], [1, 0, 3, 2], [2, 0, 3, 1]]) assert.deepEqual(geh(z, [], p.map(i => L[i])), soll);
});

test('Landkreuzer: Übrige Schüsse lauern, aber nie auf dasselbe Ziel, „Feuer einstellen“ gilt für beide', () => {
  const z = stand([['landkreuzer', 'A', 4, 4], ['roboter', 'B', 4, 3], ['roboter', 'B', 5, 5]], { phase: 2 });
  const L = E(geh(z, [], [schuss(1, 3)]), 'angriff'); assert.deepEqual(L.map(e => [e.ziel, e.gezielt]), [[3, true], [2, false]]);
  assert.deepEqual(E(geh(z), 'angriff').map(e => e.ziel).sort(), [2, 3]);
  assert.equal(E(geh(z, [], [schuss(1, null)]), 'angriff').length, 0);
  const allein = stand([['landkreuzer', 'A', 4, 4], ['roboter', 'B', 4, 3]], { phase: 2 }); assert.equal(E(geh(allein), 'angriff').length, 1);
});

test('Landkreuzer trifft keine Flieger', () => assert.deepEqual(R.ziele(stand([['landkreuzer', 'A', 4, 4], ['drohne', 'B', 4, 3]], { phase: 2 }), 1), []));

// ---- Schreiter ----
const RIEGEL = ['EEEEEEEEE', 'EEEEEEEEE', 'EEEEEEEEE', 'GGGGGGGGG', 'GGGGGGGGG', 'EEEEEEEEE', 'EEEEEEEEE', 'EEEEEEEEE', 'EEEEEEEEE'];
test('Schreiter: Gebirge und Sperren kosten nichts extra, Wasser und Bunkerland bleiben zu', () => {
  const da = (typ, o) => R.erreichbar(stand([[typ, 'B', 4, 2]], { phase: 2, gelaende: RIEGEL, ...o }), 1).some(f => f.y === 4);
  assert.ok(da('schreiter')); assert.ok(!da('roboter'));
  const sperren = EBENE[0].split('').map((_, x) => ({ x, y: 3 })), quer = typ => R.erreichbar(stand([[typ, 'B', 4, 2]], { phase: 2, mehr: { sperren } }), 1).filter(f => f.y >= 4).length;
  const frei = R.erreichbar(stand([['schreiter', 'B', 4, 2]], { phase: 2 }), 1).filter(f => f.y >= 4).length; assert.equal(quer('schreiter'), frei); assert.equal(quer('geschuetz'), 0);
  assert.ok(!da('schreiter', { gelaende: RIEGEL.map(r => r.replaceAll('G', '~')) }));
});

test('Schreiter löst keine Minen aus, andere schon', () => {
  const lauf = typ => geh(stand([[typ, 'B', 4, 2]], { phase: 2, mehr: { minen: [{ x: 4, y: 3, seite: 'A' }] } }), [zug(1, 4, 3)]).zustand;
  assert.equal(hole(lauf('schreiter'), 1).lp, 100); assert.equal(lauf('schreiter').minen.length, 1); assert.ok(hole(lauf('roboter'), 1).lp < 100);
});

test('Schreiter: direkt neben ihm nur halber Schaden', () => {
  const z = stand([['schreiter', 'B', 4, 4], ['panzer', 'A', 4, 5], ['panzer', 'A', 4, 6]]), p = D.einheiten.panzer.panzerung;
  assert.equal(R.schaden(z, hole(z, 1), hole(z, 2)) + p, (R.schaden(z, hole(z, 1), hole(z, 3)) + p) / 2);
});

// ---- Urbaum ----
const WALDRAND = ['EEEEEEEEE', 'EEEEEEEEE', 'EEEEEEEEE', 'EEEGSEEEE', 'EEEVEHEEE'.replace('H', 'R'), 'EEE~TEEEE', 'EEEEEEEEE', 'EEEEEEEEE', 'EEEEEEEEE'];
const PFL = { parteien: { A: 'pflanzen' } }, wurzeln = id => ({ art: 'einwurzeln', id });
test('Urbaum: Einwurzeln macht Nachbarfelder zu Wald, außer Fels, Wasser, Ruinen und Gebäuden', () => {
  const z = stand([['urbaum', 'A', 4, 4]], { ...PFL, gelaende: WALDRAND, gebaeude: [{ art: 'mine', seite: null, x: 4, y: 3 }] }), r = geh(z, [wurzeln(1)]), n = r.zustand.gelaende;
  assert.equal(n[4][3], 'W'); assert.equal(n[5][4], 'W'); assert.equal(n[4][4], 'E', 'Sein eigenes Feld bleibt'); assert.equal(n[3][3], 'G'); assert.equal(n[5][3], '~'); assert.equal(n[4][5], 'R'); assert.equal(n[3][4], 'S', 'Unter dem Gebäude');
  assert.equal(E(r, 'eingewurzelt')[0].felder.length, [...n.join('')].filter(c => c === 'W').length);
});

test('Urbaum: Der Wald wächst erst nach dem Kampf, und gar nicht, wenn er fällt', () => {
  const g = EBENE, z = stand([['urbaum', 'A', 4, 4], ['pflanze', 'A', 4, 5], ['geschuetz', 'B', 4, 1]], { ...PFL, gelaende: g }), d = R.schaden(z, hole(z, 3), hole(z, 2));
  const r = geh(z, [wurzeln(1)], [schuss(3, 2)]); assert.equal(E(r, 'angriff')[0].schaden, d); assert.equal(r.zustand.gelaende[5][4], 'W');
  const y = stand([['urbaum', 'A', 4, 4, { lp: 1 }], ['roboter', 'B', 4, 3]], PFL), s = geh(y, [wurzeln(1)], [schuss(2, 1)]);
  assert.equal(E(s, 'eingewurzelt').length, 0); assert.deepEqual(s.zustand.gelaende, y.gelaende);
});

test('Urbaum: nach dem Einwurzeln für immer unbeweglich, ein zweites Mal geht nicht, andere können es nie', () => {
  const z = stand([['urbaum', 'A', 4, 4], ['pflanze', 'A', 1, 1]], PFL);
  assert.throws(() => geh(z, [wurzeln(2)]), /Einwurzeln/); assert.throws(() => geh(z, [wurzeln(1), zug(1, 4, 5)]));
  assert.throws(() => geh(z, [zug(1, 4, 5), wurzeln(1)]), /schon dran/, 'Einwurzeln ersetzt den Zug');
  const mit = geh(z, [wurzeln(1)]).zustand; assert.ok(hole(mit, 1).wurzelt);
  const y = warte(mit, 1); assert.deepEqual(R.erreichbar(y, 1), []); assert.throws(() => geh(y, [wurzeln(1)]), /Einwurzeln/); assert.throws(() => geh(y, [zug(1, 4, 5)]));
  assert.throws(() => geh({ ...z, runde: 5 }, [wurzeln(1)]), /Einwurzeln/, 'Nachts schläft er');
  const w = stand([['urbaum', 'A', 4, 4]], { ...PFL, gebaeude: [werk('pflanzen', 'A')] }); assert.ok(!R.kannWurzeln(w, 1), 'Nicht auf einem Gebäude');
});

test('Urbaum: Pflanzen direkt daneben heilen doppelt, aber erst eingewurzelt und nur eigene', () => {
  const lp = (mehr, x = 4, y = 5, seite = 'A') => hole(geh(stand([['urbaum', 'A', 4, 4, mehr], ['pflanze', seite, x, y, { lp: 40 }]], { parteien: { A: 'pflanzen', B: 'pflanzen' }, phase: seite === 'A' ? 1 : 2 }), [], seite === 'A' ? [] : [schuss(1, null)]).zustand, 2).lp;
  assert.equal(lp({ wurzelt: true }), 60); assert.equal(lp({}), 50); assert.equal(lp({ wurzelt: true }, 4, 6), 50); assert.equal(lp({ wurzelt: true }, 4, 5, 'B'), 50);
});

test('Urbaum: Im Nebel sieht der Gegner den neuen Wald, aber nicht, wer da steht', () => {
  const z = stand([['urbaum', 'A', 4, 7]], { ...PFL, nebel: true }), r = geh(z, [wurzeln(1)]), w = R.wahrnehmung(z, r.zustand, r.ereignisse, 'B'), q = (w.ereignisse ?? w).find(e => e.art === 'eingewurzelt');
  assert.ok(q.felder.length); assert.ok(!('id' in q));
});

// ---- Dauerwirkung der Gebäude ----
test('Rüstungswerk: Einheiten daneben werden jede Runde repariert, sonst niemand', () => {
  const lp = (o = {}, x = 4, y = 5, typ = 'panzer') => hole(geh(stand([[typ, 'A', x, y, { lp: 40 }]], { gebaeude: [werk('menschen', 'A')], ...o })).zustand, 1).lp;
  assert.equal(lp(), 55); assert.equal(lp({}, 4, 4), 55); assert.equal(lp({}, 4, 6), 40);
  assert.equal(lp({ gebaeude: [werk('maschinen', 'A')] }), 40); assert.equal(lp({ parteien: { A: 'maschinen' } }), 40, 'Erobert ist es nur eine Fabrik'); assert.equal(lp({ gebaeude: [werk('menschen', 'B')] }), 40);
});

test('Kernschmiede: Wracks bringen doppelt so viel Material', () => {
  const plus = (g, partei = 'maschinen') => { const z = stand([['berger', 'A', 4, 7]], { gebaeude: g ? [{ ...g, x: 1, y: 1 }] : [], parteien: { A: partei }, mehr: { wracks: [{ typ: 'panzer', x: 4, y: 8, seite: 'B', runde: 1 }] } }); return geh(z, [zug(1, 4, 8)]).zustand.material.A - z.material.A; };
  const ohne = plus(null); assert.equal(ohne, 100); assert.equal(plus(werk('maschinen', 'A')), 200); assert.equal(plus(werk('maschinen', 'B')), 100); assert.equal(plus(werk('maschinen', 'A'), 'menschen'), 100);
});

test('Mutterbaum: Eigene Pflanzen im Umkreis 2 schlafen nachts nicht und heilen weiter', () => {
  const z = (o = {}, y = 6, seite = 'A') => stand([['pflanze', seite, 4, y, { lp: 40 }]], { gebaeude: [werk('pflanzen', 'A')], runde: 5, phase: seite === 'A' ? 1 : 2, parteien: { A: 'pflanzen', B: 'pflanzen' }, ...o });
  assert.ok(R.erreichbar(z(), 1).length); assert.equal(hole(geh(z()).zustand, 1).lp, 50);
  for (const q of [z({}, 7), z({}, 6, 'B'), z({ gebaeude: [werk('pflanzen', 'B')] }), z({ parteien: { A: 'maschinen' } })]) { assert.deepEqual(R.erreichbar(q, 1), []); assert.equal(hole(geh(q).zustand, 1).lp, 40); }
});

// ---- Partie, Spielstände, Fernpartie, Kampagne ----
test('Die Karte lässt sich mit jeder Paarung spielen, beide Seiten bekommen ihr Sondergebäude', () => {
  for (const A of Object.keys(WERK)) for (const G of Object.keys(WERK)) if (A !== G) {
    const z = R.neuePartie(KARTE, 'kronwerk', { parteien: { A, B: G } });
    assert.deepEqual(z.partei, { A, B: G }); assert.ok(z.einheiten.every(u => D.einheiten[u.typ].partei === z.partei[u.seite]));
    assert.deepEqual(z.gebaeude.filter(g => g.art in SONDERBAU).map(g => g.art), [WERK[A], WERK[G]]); assert.ok(z.gebaeude.every(g => !('fuer' in g)));
    assert.ok(R.baubar('A', z).every(t => D.einheiten[t].partei === A) && R.baubar('B', z).every(t => D.einheiten[t].partei === G));
  }
  assert.deepEqual(R.neuePartie(KARTE, 'kronwerk').partei, KARTE.parteien); assert.throws(() => R.neuePartie(KARTE, 'x', { parteien: { A: 'niemand' } }));
});

test('Spielstände mit Sondereinheiten sind gültig, kaputte fallen auf, alte ohne die Felder gehen weiter', () => {
  const p = z => ({ bot: { seite: 'B', stufe: 'mittel', saat: 7 }, zustand: z, schritt: 'zug', zuege: [], angriffe: [], letzte: null }), gut = z => mangel(p(z), D, ['test', 'taeler', 'kronwerk']);
  const z = geh(bereit('menschen', [['panzer', 'A', 1, 1, { schock: 2 }]]), [bau('landkreuzer')]).zustand; assert.equal(gut(z), null);
  for (const f of [q => { q.gebaeude[0].bau.typ = 'panzer'; }, q => { q.gebaeude[0].bau.fertig = 'x'; }, q => { q.gebaeude[0].bau.seite = 'B'; }, q => { q.gebaeude[0].art = 'fabrik'; }, q => { q.partei.A = 'zwerge'; }, q => { q.einheiten[0].schock = -1; }, q => { q.einheiten[0].wurzelt = 'ja'; }, q => { q.gebaeude[0].seit = null; q.gebaeude[0].seit = 'x'; }]) { const q = structuredClone(z); f(q); assert.ok(gut(q), String(f)); }
  const zu = R.neuePartie(KARTE, 'kronwerk'); assert.equal(gut(zu), null); for (const f of [q => { q.zulage.A = -5; }, q => { delete q.zulage.B; }]) { const q = structuredClone(zu); f(q); assert.ok(gut(q), String(f)); }
  const alt = R.neuePartie(lies('karten/taeler.json'), 'taeler'); assert.ok(!('partei' in alt)); assert.equal(gut(alt), null); geh(alt);
});

test('Fernpartie: Einwurzeln und Doppelschuss kommen durch die Formprüfung', () => {
  const z = bereit(); assert.ok(befehleOk([wurzeln(1), bau('urbaum')], true, z, D.einheiten)); assert.ok(!befehleOk([{ ...wurzeln(1), x: 1 }], true, z, D.einheiten)); assert.ok(befehleOk([schuss(1, 2), schuss(1, 3)], false, z, D.einheiten));
  for (const art of ['legen', 'sperren', 'raeumen']) assert.ok(befehleOk([{ art, id: 1, x: 2, y: 2 }], true, z, D.einheiten), art);
});

test('Kampagne: Eine verlorene Sondereinheit bleibt verloren, samt Erfahrung in der Reserve', () => {
  const auf = (k, z) => stelleAuf(k, z).zustand, grund = z => R.sonderbau(z, z.gebaeude[0]).grund, k0 = neueKampagne('A');
  assert.equal(auf(k0, bereit()).einmalig, true); assert.notEqual(grund(auf(k0, bereit())), 'gesperrt');
  const tot = geh(auf(k0, kreuzerTod()), [], [schuss(2, 1)]).zustand; assert.ok(R.gesperrt(tot, 'A', 'landkreuzer'), 'auch in der laufenden Mission'); assert.deepEqual(tot.verloren, [{ typ: 'landkreuzer', seite: 'A' }]);
  tot.sieger = 'A'; const reserve = [{ typ: 'landkreuzer', ep: 700, abschuesse: 9, missionen: 2, name: 'Eiche' }, { typ: 'panzer', ep: 300, abschuesse: 3, missionen: 1, name: 'Birke' }];
  const k = nachMission(k0, tot, reserve, 'm1'); assert.deepEqual(k.verloren, ['landkreuzer']); assert.ok(!k.kader.some(u => u.typ === 'landkreuzer')); assert.ok(k.kader.some(u => u.name === 'Birke'));
  assert.equal(grund(auf(k, bereit())), 'gesperrt'); assert.ok(!auf(k, kreuzerTod()).einheiten.some(u => u.typ === 'landkreuzer'), 'auch keine, die auf der Karte steht');
  const zwei = { ...auf(k, bereit()), sieger: 'A' }; assert.deepEqual(nachMission(k, zwei, [], 'm2').verloren, ['landkreuzer'], 'über mehrere Missionen');
  assert.deepEqual(nachMission(k, { ...zwei, verloren: [{ typ: 'urbaum', seite: 'B' }, { typ: 'schreiter', seite: 'A' }] }, [], 'm2').verloren, ['landkreuzer', 'schreiter'], 'alte und neue Verluste, nur eigene');
});

test('Kampagne: Neustart der Mission und neue Kampagne holen die Sondereinheit zurück', () => {
  const k0 = neueKampagne('A'), vorher = JSON.stringify(k0), erst = stelleAuf(k0, kreuzerTod()).zustand; geh(erst, [], [schuss(2, 1)]);
  assert.equal(JSON.stringify(k0), vorher); assert.deepEqual(stelleAuf(k0, kreuzerTod()).zustand, erst); assert.ok(erst.einheiten.some(u => u.typ === 'landkreuzer'));
  assert.ok(!('verloren' in neueKampagne('A')));
  const gut = stand => kampagneGut({ erledigt: ['m1'], bilanz: {}, stufe: 'mittel', stand }, D, ['m1']); // Ältere Stände kennen das Feld nicht
  assert.ok(gut(k0)); assert.ok(gut({ ...k0, verloren: ['landkreuzer'] })); assert.ok(!gut({ ...k0, verloren: ['gibtsnicht'] }));
  const alt = kreuzerTod(); assert.ok(!('einmalig' in alt)); assert.ok(geh(alt, [], [schuss(2, 1)]).zustand);
});

test('Kampagne: Außerhalb zählt kein Verlust, und Verbündete zählen nie', () => {
  const frei = geh(kreuzerTod(), [], [schuss(2, 1)]).zustand; assert.ok(!R.gesperrt(frei, 'A', 'landkreuzer')); assert.ok(!('verloren' in frei));
  frei.sieger = 'A'; assert.ok(!('verloren' in nachMission(neueKampagne('A'), frei, [], 'm1')));
  const z = stelleAuf(neueKampagne('A'), kreuzerTod()).zustand; z.einheiten.find(u => u.typ === 'landkreuzer').freund = true;
  const n = geh(z, [], [schuss(2, 1)]).zustand; assert.ok(!n.einheiten.some(u => u.typ === 'landkreuzer')); assert.ok(!('verloren' in n)); assert.ok(!R.gesperrt(n, 'A', 'landkreuzer'));
});

test('Kampagne: Zündet der Sprengkopf im Lager, ist auch die Sondereinheit auf der Karte weg', () => {
  const k0 = neueKampagne('A'), z = { ...stelleAuf(k0, kreuzerTod()).zustand, grund: 'lager', gefallene: [] }, reserve = [{ typ: 'landkreuzer', ep: 700, abschuesse: 9, missionen: 2, name: 'Eiche' }];
  const k = nachVerlust(k0, z, reserve, 'x', D.einheiten); assert.deepEqual(k.verloren, ['landkreuzer']); assert.deepEqual(k.kader, []);
  const ohne = nachVerlust(k0, { ...z, einheiten: z.einheiten.filter(u => u.typ !== 'landkreuzer') }, reserve, 'x', D.einheiten); assert.ok(!('verloren' in ohne)); assert.equal(ohne.kader.length, 1);
});

test('Zulage: gleicht ungleich starke Parteien mit Material je Runde aus, nur wo die Karte es vorsieht', () => {
  const plus = mehr => { const z = stand([], { mehr }); return geh(geh(z).zustand).zustand.material; }, ohne = plus({}), mit = plus({ zulage: { A: 0, B: 40 } });
  assert.equal(mit.A, ohne.A); assert.equal(mit.B, ohne.B + 40);
  const z = R.neuePartie(KARTE, 'kronwerk', { parteien: { A: 'pflanzen', B: 'maschinen' } });
  assert.deepEqual(z.zulage, { A: KARTE.aufstellung.pflanzen.zulage, B: KARTE.aufstellung.maschinen.zulage });
  assert.ok(!('zulage' in R.neuePartie(lies('karten/taeler.json'), 'taeler')));
});

// ---- Computer ----
const HQ = [{ art: 'hq', seite: 'A', x: 0, y: 7 }, { art: 'hq', seite: 'B', x: 8, y: 1 }]; // Ohne Hauptquartiere plant er nicht
const mitHq = z => { z.gebaeude.push(...structuredClone(HQ)); return z; }, fertig = (...a) => mitHq(bereit(...a)), karte = (...a) => mitHq(stand(...a));
const armee = (seite, typ, ...orte) => orte.map(([x, y]) => [typ, seite, x, y]);
test('Computer: baut die Sondereinheit, sobald eine Armee steht, und spart vorher darauf', () => {
  for (const [p, typ] of [['menschen', 'panzer'], ['maschinen', 'roboter'], ['pflanzen', 'pflanze']]) for (const stufe of ['mittel', 'schwer']) {
    const truppe = armee('A', typ, [1, 1], [2, 1], [1, 2], [2, 2], [1, 3]);
    assert.ok(B.planeZug(fertig(p, truppe), stufe, 7).some(b => b.art === 'bauen' && b.typ === SONDER[p]), `${p} ${stufe}`);
    if (stufe === 'mittel') assert.ok(!B.planeZug(fertig(p, truppe.slice(0, 1)), stufe, 7).some(b => b.typ === SONDER[p]), 'Ohne Armee baut er erst Kämpfer');
  }
  const z = fertig('menschen', armee('A', 'panzer', [1, 1], [2, 1], [1, 2], [2, 2], [1, 3]), { material: D.einheiten.landkreuzer.kosten - 400, gebaeude: [werk('menschen', 'A'), { art: 'fabrik', seite: 'A', x: 7, y: 7 }] });
  assert.ok(!B.planeZug(z, 'mittel', 7).some(b => b.art === 'bauen'), 'Er legt das Material zurück');
});

test('Computer: schützt die Baustelle vor Einnehmern und räumt sie zur Fertigstellung', () => {
  const z = fertig('menschen', [['panzer', 'A', 4, 5], ['berger', 'B', 4, 1]], { material: 0 });
  z.gebaeude[0].bau = { typ: 'landkreuzer', seite: 'A', fertig: 6 };
  assert.ok(B.planeZug(z, 'mittel', 7).some(b => b.art === 'zug' && b.x === 4 && b.y === 4), 'Jemand stellt sich ins Werk');
  const y = fertig('menschen', [['panzer', 'A', 4, 4]], { material: 0, runde: 6 }); y.gebaeude[0].bau = { typ: 'landkreuzer', seite: 'A', fertig: 6 };
  assert.ok(B.planeZug(y, 'mittel', 7).some(b => b.art === 'zug' && b.id === 1 && (b.x !== 4 || b.y !== 4)), 'Zur Fertigstellung geht er heraus');
});

test('Computer: Der Landkreuzer nimmt zwei verschiedene Ziele, der Urbaum schlägt im Kampf Wurzeln', () => {
  for (const stufe of ['mittel', 'schwer']) {
    const z = karte([['landkreuzer', 'A', 4, 4], ['panzer', 'B', 4, 2], ['panzer', 'B', 6, 4]], { phase: 2, parteien: { B: 'maschinen' } }), a = B.planeAngriff(z, stufe, 7).filter(b => b.id === 1);
    assert.deepEqual(a.map(b => b.ziel).sort(), [2, 3], stufe);
  }
  const wald = nah => karte([['urbaum', 'A', 4, 4, { lp: 90 }], ['pflanze', 'A', 4, 5], ['pflanze', 'A', 3, 4], ['roboter', 'B', 4, nah ? 2 : 0]], { parteien: { A: 'pflanzen' } });
  assert.ok(B.planeZug(wald(true), 'mittel', 7).some(b => b.art === 'einwurzeln' && b.id === 1));
});

test('Computer: bekämpft fremde Sondereinheiten mit dem, was sie nicht treffen können, und Baustellen mit Einnehmern', () => {
  const lage = bauend => { const z = fertig('menschen', [...armee('A', 'panzer', [1, 1], [2, 1]), ...armee('A', 'kundschafter', [1, 3], [2, 3]), ['haubitze', 'A', 1, 2], ['pionier', 'A', 3, 3]], { gebaeude: [{ art: 'fabrik', seite: 'A', x: 1, y: 6 }, { art: 'kernschmiede', seite: 'B', x: 7, y: 2 }], material: 700 }); if (bauend) z.gebaeude[1].bau = { typ: 'schreiter', seite: 'B', fertig: 6 }; return z; };
  const kauf = z => B.planeZug(z, 'mittel', 7).filter(b => b.art === 'bauen').map(b => D.einheiten[b.typ].antrieb);
  assert.ok(!kauf(lage(false)).includes('luft')); assert.ok(kauf(lage(true)).includes('luft'), 'Der Bau ist öffentlich, also kommt ein Flieger');
  for (const wo of [2, 6]) { // Zwei gleiche Werke zur Wahl, er nimmt das mit der Baustelle
    const q = lage(false); q.gebaeude.splice(0, 2, ...[2, 6].map(x => ({ art: 'kernschmiede', seite: 'B', x, y: 4, ...(x === wo ? { bau: { typ: 'schreiter', seite: 'B', fertig: 6 } } : {}) })));
    q.einheiten.push({ ...structuredClone(q.einheiten[0]), id: 99, typ: 'kundschafter', x: 4, y: 4 });
    assert.ok(B.planeZug(q, 'mittel', 7).some(b => b.id === 99 && b.x === wo && b.y === 4), 'Baustelle bei ' + wo);
  }
});

test('Fernpartie: Satellitenbefehle kommen durch die Formprüfung, kaputte nicht', () => {
  const z = bereit(), sat = b => befehleOk([{ art: 'satellit', ...b }], true, z, D.einheiten);
  for (const b of [{ einsatz: 'material' }, { einsatz: 'kapsel', id: 1 }, { einsatz: 'aufklaerung', x: 1, y: 1 }, { einsatz: 'stoerung', x: 1, y: 1 }, { einsatz: 'orbital', x: 1, y: 1 }, { einsatz: 'orbital', x: 1, y: 1, richtung: 5 }]) assert.ok(sat(b), JSON.stringify(b));
  for (const b of [{}, { einsatz: 'toString' }, { einsatz: ['material'], x: 1 }, { einsatz: 'material', x: 1, y: 1 }, { einsatz: 'kapsel' }, { einsatz: 'stoerung', x: 1, y: 1, richtung: 1 }, { einsatz: 'orbital', x: z.breite, y: 1 }, { einsatz: 'orbital', x: 1 }, { einsatz: 'orbital', x: 1, y: 1, richtung: 6 }, { einsatz: 'orbital', x: 1, y: 1, richtung: '1' }]) assert.ok(!sat(b), JSON.stringify(b));
});

test('Fernpartie auf Kronwerk: Was der Computergegner plant, kommt durch die Formprüfung', () => {
  let z = R.neuePartie(lies('karten/kronwerk.json'), 'kronwerk'), satelliten = 0;
  for (let i = 0; i < 48 && !z.sieger; i++) { const zug = B.planeZug(z, 'mittel', i), an = B.planeAngriff(z, 'mittel', i); assert.ok(befehleOk(zug, true, z, D.einheiten), JSON.stringify(zug)); satelliten += zug.filter(b => b.art === 'satellit').length; assert.ok(befehleOk(an, false, z, D.einheiten)); z = R.loeseAuf(z, zug, an).zustand; }
  assert.ok(satelliten > 0, 'die Probe braucht Satellitenbefehle');
});

// ---- Rüstungswerk in der Kampagne: Nebenkampf p3 ----

const p3 = () => lies('missionen/p3.json'), WERKORT = { x: 14, y: 7 }, mission = (k, n, karte = lies(`missionen/${n}.json`)) => stelleAuf(k, R.neuePartie(karte, n), karte, D.technik, D);
const kreuzer = (ep = 0, mehr = {}) => ({ typ: 'landkreuzer', ep, abschuesse: 0, missionen: 1, ...mehr }), mit = (...kader) => ({ ...neueKampagne('A'), kader }), riesen = z => z.einheiten.filter(u => u.typ === 'landkreuzer');

test('Nebenkampf p3: Erobert, gehalten, bezahlt, gebaut, und mit dem Sieg im Kader', () => {
  const { zustand, reserve } = mission(neueKampagne('A'), 'p3'), im = z => R.gebaeudeAuf(z, WERKORT.x, WERKORT.y);
  assert.equal(im(zustand).art, 'ruestungswerk'); assert.equal(im(zustand).seite, 'B'); assert.equal(R.sonderbau(zustand, im(zustand)), null, 'für die Maschinen nur eine Fabrik'); assert.ok(R.baubar('B', zustand, im(zustand).art).length);
  let z = zustand; const id = z.einheiten.find(u => u.typ === 'kundschafter' && u.seite === 'A').id; z.einheiten = z.einheiten.filter(u => u.id === id || (u.seite === 'B' && u.typ === 'leger')); // allein mit einem Gegner, der nicht schießt
  Object.assign(hole(z, id), { x: 13, y: 7 }); Object.assign(z.einheiten.find(u => u.seite === 'B'), { x: 0, y: 0 }); z.material.A = 950;
  z = geh(z, [zug(id, 14, 7)]).zustand; for (let i = 0; i < 6 && im(z).seite !== 'A'; i++) z = geh(z).zustand; assert.equal(im(z).seite, 'A');
  assert.equal(R.sonderbau(z, im(z)).grund, 'halten'); const auftrag = [bau('landkreuzer', 14, 7)]; while (R.sonderbau(z, im(z)).grund === 'halten' || R.ziehende(z) !== 'A') z = geh(z).zustand;
  assert.ok(z.runde - im(z).seit >= 3); z.material.A = 949; assert.throws(() => R.plane(z, auftrag)); z.material.A = 950; assert.equal(R.plane(z, auftrag).frei, 0);
  z = geh(z, [...auftrag, zug(id, 13, 6)]).zustand; assert.ok(z.material.A < 950); assert.equal(riesen(z).length, 0);
  assert.ok(!nachMission(neueKampagne('A'), { ...z, sieger: 'A' }, reserve, 'p3', D.einheiten).kader.some(u => u.typ === 'landkreuzer'), 'halbfertig kommt nicht mit');
  while (!riesen(z).length && z.runde < 30) z = geh(z).zustand; assert.equal(riesen(z).length, 1); assert.equal(R.sonderbau(z, im(z)).grund, 'vorhanden');
  z.sieger = 'A'; const k = nachMission(neueKampagne('A'), z, reserve, 'p3', D.einheiten); assert.deepEqual(k.kader.filter(u => u.ep === 0), [{ typ: 'landkreuzer', ep: 0, abschuesse: 0, missionen: 1 }], 'auch ohne Erfahrung, andere Neulinge nicht');
  assert.ok(kampagneGut({ erledigt: ['p3'], bilanz: {}, stufe: 'mittel', stand: k }, D, ['p3']));
});

test('Spätere Missionen: Der Landkreuzer steht neben dem HQ, mit Rang und Namen, alles andere bleibt gleich', () => {
  for (const n of ['m8', 'p5', 'c2', 'p4', 'm9', 'd1', 'm10']) {
    const karte = lies(`missionen/${n}.json`), ohne = mission(mit(), n).zustand, { zustand: z, reserve } = mission(mit(kreuzer(700, { abschuesse: 9, missionen: 4, name: 3, kann: ['zaeh'] })), n), [u] = riesen(z), hq = karte.gebaeude.find(g => g.art === 'hq' && g.seite === 'A');
    assert.equal(reserve.length, 0, n); assert.deepEqual([u.ep, u.abschuesse, u.missionen, u.name, u.lp, u.seite], [700, 9, 4, 3, 100, 'A'], n); assert.ok(u.kann.includes('zaeh'));
    assert.ok(Math.max(Math.abs(u.x - hq.x), Math.abs(u.y - hq.y)) <= 3, `${n}: ${u.x},${u.y}`); assert.ok(D.gelaende[z.gelaende[u.y][u.x]].kosten.kette != null, n); assert.ok(!R.gebaeudeAuf(z, u.x, u.y), n);
    assert.equal(z.einheiten.filter(v => v.x === u.x && v.y === u.y && v.in === null).length, 1, n); assert.equal(new Set(z.einheiten.map(v => v.id)).size, z.einheiten.length, n); assert.ok(z.naechsteId > u.id); assert.ok(R.erreichbar(z, u.id).length > 1, `${n}: kommt weg`);
    assert.deepEqual({ ...z, naechsteId: 0, einheiten: z.einheiten.filter(v => v !== u) }, { ...ohne, naechsteId: 0 }, `${n}: sonst unverändert`);
    assert.equal(mangel(JSON.parse(JSON.stringify({ zustand: z, schritt: 'zug', zuege: [], angriffe: [], bot: { seite: 'B', stufe: 'mittel', saat: 1 }, kampagne: { erledigt: ['p3'], bilanz: {}, stufe: 'mittel', stand: mit(kreuzer(0)), mission: n, reserve } })), D, [n, 'p3']), null, n);
    assert.deepEqual(mission(mit(kreuzer(700, { abschuesse: 9, missionen: 4, name: 3, kann: ['zaeh'] })), n).zustand, z, `${n}: Neustart ergibt denselben Anfang`);
  }
});

test('Der Landkreuzer tritt nicht auf Gebäuden, Sperren, Minen oder Verstrahltem an und nur dort, wohin er vom HQ aus fahren kann', () => {
  const k = mit(kreuzer()), ort = (gelaende, mehr = {}) => { const [u] = riesen(stelleAuf(k, stand([], { gelaende, gebaeude: [{ art: 'hq', seite: 'A', x: 0, y: 4 }], mehr }), null, {}, D).zustand); return u ? [u.x, u.y] : null; };
  const nur = L => EBENE.map((r, y) => [...r].map((_, x) => (L.some(([a, b]) => a === x && b === y) ? 'E' : 'G')).join(''));
  const offen = nur([[0, 4], [1, 4], [2, 4], [6, 4]]); assert.deepEqual(ort(offen), [1, 4]);
  for (const mehr of [{ sperren: [{ x: 1, y: 4 }] }, { minen: [{ x: 1, y: 4, seite: 'A' }] }]) assert.deepEqual(ort(offen, mehr), [2, 4]);
  const maske = EBENE.map((_, y) => (y === 4 ? '.#.......' : '.........')); assert.equal(ort(offen, { strahlung: maske }), null, 'durch Strahlung führt kein Weg');
  assert.equal(ort(nur([[0, 4], [6, 4]])), null, 'hinter dem Gebirge nicht');
  const z = stand([['panzer', 'A', 1, 4]], { gelaende: offen, gebaeude: [{ art: 'hq', seite: 'A', x: 0, y: 4 }, { art: 'fabrik', seite: 'A', x: 2, y: 4 }] }), q = stelleAuf(k, z, null, {}, D); assert.equal(riesen(q.zustand).length, 0); assert.equal(q.reserve.length, 1, 'ohne Platz in Reserve');
});

test('Auf Seekarten und ohne HQ wartet der Landkreuzer in Reserve und kommt danach wieder', () => {
  for (const n of ['s1', 's4', 's6', 'm6']) {
    const { zustand: z, reserve } = mission(mit(kreuzer(100)), n); assert.equal(riesen(z).length, 0, n); assert.deepEqual(reserve, [kreuzer(100)], n);
    z.sieger = 'A'; const k = nachMission(mit(kreuzer(100)), z, reserve, n, D.einheiten); assert.equal(riesen(mission(k, 'd1').zustand).length, 1, n);
  }
  assert.equal(mission(mit(kreuzer(), kreuzer(50)), 'm8').reserve.length, 1, 'nie zwei auf einmal');
});

test('Selbst aufgestellt wird nur eine Sondereinheit, und sie kennt die Forschung der Kampagne', () => {
  const panzer = Array.from({ length: 12 }, (_, i) => ({ typ: 'panzer', ep: 100 + i, abschuesse: 1, missionen: 1 })), vorher = mission(mit(), 'm8').zustand;
  const { zustand: z, reserve } = mission({ ...mit(kreuzer(), ...panzer), technik: ['probe'] }, 'm8'), zahl = q => q.einheiten.filter(u => u.typ === 'panzer' && u.seite === 'A').length;
  assert.equal(zahl(z), zahl(vorher)); assert.ok(reserve.length >= 12 - zahl(vorher) && reserve.length > 0 && reserve.every(u => u.typ === 'panzer'), 'überzählige Panzer warten');
  assert.deepEqual(riesen(z)[0].kann, ['probe']);
});

test('Fällt er in einer späteren Mission, ist er weg. Neustart holt ihn zurück, Rüstungswerk und Verlust passen zusammen', () => {
  const k = mit(kreuzer(300, { name: 3 })), z = mission(k, 'm8').zustand, [u] = riesen(z);
  const tot = { ...z, einheiten: z.einheiten.filter(v => v !== u), verloren: [{ typ: 'landkreuzer', seite: 'A' }], sieger: 'A' }, weg = nachMission(k, tot, [], 'm8', D.einheiten);
  assert.deepEqual(weg.verloren, ['landkreuzer']); assert.equal(riesen(mission(weg, 'c2').zustand).length, 0); assert.equal(riesen(mission(k, 'm8').zustand).length, 1);
  const alt = { ...weg, kader: [kreuzer()] }; assert.equal(riesen(mission(alt, 'c2').zustand).length, 0, 'auch nicht aus einem verbogenen Stand');
  const w = mission(weg, 'p3').zustand; w.gebaeude.find(g => g.art === 'ruestungswerk').seite = 'A'; assert.equal(R.sonderbau(w, w.gebaeude.find(g => g.art === 'ruestungswerk')).grund, 'gesperrt');
});

test('Wer den Nebenkampf auslässt, bekommt jede Mission wie zuvor', () => {
  for (const n of ['m8', 'c2', 'm9', 'd1', 'm10', 's1']) { const karte = lies(`missionen/${n}.json`), k = mit({ typ: 'panzer', ep: 300, abschuesse: 3, missionen: 1, name: 4 }); assert.deepEqual(mission(k, n), stelleAuf(k, R.neuePartie(karte, n), karte, D.technik), n); }
  for (const f of ['m1', 'm8', 'c2', 'm9', 'd1', 'm10', 's1', 's6', 'p4']) assert.ok(!lies(`missionen/${f}.json`).gebaeude.some(g => g.art in SONDERBAU), `${f} hat kein Sondergebäude`);
});

test('Altstand: Eine laufende Partie in p3 behält ihre Fabrik, lädt und läuft weiter', () => {
  const alt = p3(); alt.gebaeude = alt.gebaeude.map(g => (g.art === 'ruestungswerk' ? { ...g, art: 'fabrik' } : g)); // die Karte der Fassung davor
  let z = stelleAuf(mit(), R.neuePartie(alt, 'p3'), alt, D.technik).zustand; for (let i = 0; i < 6; i++) z = R.loeseAuf(z, B.planeZug(z, 'mittel', 1), B.planeAngriff(z, 'mittel', 1)).zustand;
  const p = { zustand: z, schritt: 'zug', zuege: [], angriffe: [], bot: { seite: 'B', stufe: 'mittel', saat: 1 }, kampagne: { erledigt: ['c3'], bilanz: {}, stufe: 'mittel', stand: mit(), mission: 'p3', reserve: [] } };
  assert.equal(mangel(JSON.parse(JSON.stringify(p)), D, ['p3', 'c3']), null); assert.ok(z.gebaeude.every(g => !(g.art in SONDERBAU)));
  z = R.loeseAuf(z, B.planeZug(z, 'mittel', 1), B.planeAngriff(z, 'mittel', 1)).zustand; z.sieger = 'A'; assert.ok(nachMission(mit(), z, [], 'p3', D.einheiten));
});

test('Der Missionstext von p3 nennt die Zahlen, die in den Regeln stehen', () => {
  const text = MISSIONEN.find(m => m.datei === 'p3').neu.find(t => t.includes('Rüstungswerk')), w = p3().gebaeude.find(g => g.art === 'ruestungswerk'), hq = p3().gebaeude.find(g => g.art === 'hq' && g.seite === 'B');
  assert.ok(text.includes(`${R.HALTEN} Runden am Stück`)); assert.ok(text.includes(`${D.einheiten.landkreuzer.kosten} Material`)); assert.ok(text.includes(`dauert ${R.BAUZEIT} Runden`)); assert.ok(w.y > hq.y, 'südlich des HQ');
  assert.deepEqual([w.x, w.y], [WERKORT.x, WERKORT.y]);
});
