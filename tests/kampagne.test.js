import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { neueKampagne, stelleAuf, nachMission, forsche, spezialisiere } from '../regeln/kampagne.js';
import { MISSIONEN } from '../app/missionen.js';
import { mangel, kampagneGut, packe, entpacke } from '../app/staende.js';
const lies = p => JSON.parse(readFileSync(new URL(`../daten/${p}.json`, import.meta.url)));
const D = { einheiten: lies('einheiten'), gelaende: lies('gelaende'), technik: lies('technik') }, R = macheRegeln(D), bot = macheBot(D, R);
const neu = i => R.neuePartie(lies(`missionen/${MISSIONEN[i].datei}`), MISSIONEN[i].datei);
const leer = z => R.loeseAuf(z, [], []).zustand;
const NAMEN = MISSIONEN.map(m => m.datei);

test('Missionskarten: Einheiten stehen auf befahrbaren, freien Feldern', () => {
  MISSIONEN.forEach((m, i) => {
    const z = neu(i), felder = new Set(z.einheiten.map(u => `${u.x},${u.y}`));
    assert.equal(felder.size, z.einheiten.length, m.datei);
    for (const u of z.einheiten) assert.notEqual(D.gelaende[z.gelaende[u.y][u.x]].kosten[D.einheiten[u.typ].antrieb] ?? null, null, `${m.datei} ${u.typ}`);
  });
});
test('Erreichen: Bodeneinheit auf dem Feld gewinnt, fliegende und fremde nicht', () => {
  for (const [typ, seite, sieger] of [['kundschafter', 'A', 'A'], ['hubschrauber', 'A', null], ['roboter', 'B', null]]) {
    const z = neu(0); z.einheiten = z.einheiten.filter(u => u.y > 5); z.einheiten.push({ ...z.einheiten[0], id: 99, typ, seite, x: z.ziel.x, y: z.ziel.y }, { ...z.einheiten[0], id: 98, typ: 'spinne', seite: 'B', x: 0, y: 4 });
    const n = leer(z); assert.equal(n.sieger, sieger, typ); if (sieger) assert.equal(n.grund, 'erreicht');
  }
});
test('Zeitgrenze: Halten gewinnt, Erreichen und Einnehmen verlieren', () => {
  [['B', 'zeit'], ['A', 'gehalten'], ['B', 'zeit'], ['B', 'zeit'], ['A', 'gehalten'], ['B', 'zeit']].forEach(([sieger, grund], i) => {
    const z = neu(i); z.runde = z.ziel.runde; z.phase = 1;
    const mitte = leer(z); assert.equal(mitte.sieger, null); const n = leer(mitte);
    assert.deepEqual([n.sieger, n.grund], [sieger, grund], MISSIONEN[i].datei);
  });
});
test('Kampagne läuft durch, Stände sind gültig, Einzelplätze nehmen keine Missionen an', () => {
  let stand = neueKampagne('A');
  MISSIONEN.forEach((m, i) => {
    const { zustand, reserve } = stelleAuf(stand, neu(i));
    const p = { bot: { seite: 'B', stufe: 'mittel', saat: 1 }, kampagne: { mission: i, stufe: 'mittel', stand, reserve }, zustand, schritt: 'zug', zuege: [], angriffe: [], letzte: null };
    assert.equal(mangel(JSON.parse(JSON.stringify(p)), D, NAMEN), null);
    assert.throws(() => entpacke(packe(p, 'x'), D, ['abhang']));
    let z = zustand; for (let k = 0; k < 4 && !z.sieger; k++) z = R.loeseAuf(z, bot.planeZug(z, 'mittel', 1), bot.planeAngriff(z, 'mittel', 1)).zustand;
    stand = nachMission(stand, { ...z, sieger: 'A' }, reserve, i);
    assert.ok(kampagneGut(JSON.parse(JSON.stringify({ mission: i + 1, stufe: 'mittel', stand })), D, MISSIONEN.length));
  });
  assert.ok(stand.kader.length > 0);
  assert.ok(!kampagneGut({ mission: 99, stufe: 'mittel', stand }, D, MISSIONEN.length));
  assert.ok(!kampagneGut({ mission: 1, stufe: 'mittel', stand: { ...stand, kader: [{ typ: '<b>', ep: 1 }] } }, D, MISSIONEN.length));
});

const U = (id, typ, seite, x, y, mehr = {}) => ({ id, typ, seite, x, y, lp: 100, gefahren: false, in: null, seit: 0, ep: 0, abschuesse: 0, ...mehr });
/** Leeres Feld aus Ebene mit den angegebenen Einheiten. */
const feld = (einheiten, mehr = {}) => {
  const z = neu(5); z.gelaende = z.gelaende.map(r => (typeof r === 'string' ? 'E'.repeat(r.length) : r.map(() => 'E')));
  return { ...z, gebaeude: [], einheiten, naechsteId: 100, ziel: { art: 'erreichen', seite: 'A', x: 0, y: 0, runde: 99 }, ...mehr };
};
const lpVon = (z, id) => R.einheit(z, id)?.lp;

test('Technik wirkt nur auf passende Arten und nie doppelt', () => {
  const t = D.einheiten.panzer;
  assert.equal(R.T(U(1, 'panzer', 'A', 5, 5, { kann: ['hartkern', 'hartkern'] })).boden, t.boden + 10);
  assert.equal(R.T(U(1, 'panzer', 'A', 5, 5, { kann: ['fernleitung'] })).reichweite[1], t.reichweite[1]);
  assert.equal(R.T(U(1, 'raketen', 'A', 5, 5, { kann: ['fernleitung', 'weitblick'] })).reichweite[1], D.einheiten.raketen.reichweite[1] + 2);
  assert.equal(D.einheiten.raketen.reichweite[1], lies('einheiten').raketen.reichweite[1]);
});
test('Jede Menschenart hat genau zwei Spezialitäten', () => {
  for (const [typ, t] of Object.entries(D.einheiten)) if (t.partei === 'menschen') assert.equal(Object.values(D.technik).filter(k => k.art === 'spezialitaet' && k.fuer.includes(typ)).length, 2, typ);
});
test('Labore bringen Forschung, Technik und Spezialität bleiben über Missionen', () => {
  const { zustand } = stelleAuf(neueKampagne('A'), neu(4)); zustand.sieger = 'A';
  zustand.einheiten.find(u => u.typ === 'panzer' && u.seite === 'A').ep = 700;
  let k = nachMission(neueKampagne('A'), zustand, [], 4);
  assert.equal(k.forschung, zustand.gebaeude.filter(g => g.art === 'labor' && g.seite === 'A').length); assert.ok(k.forschung > 0);
  const vorher = k.forschung; k = forsche(k, 'hartkern'); assert.equal(k.forschung, vorher - 1);
  k = spezialisiere(k, k.kader.findIndex(u => u.typ === 'panzer'), 'zaeh');
  const naechste = stelleAuf(k, neu(3)).zustand, P = naechste.einheiten.filter(u => u.typ === 'panzer' && u.seite === 'A' && !u.freund);
  assert.deepEqual(P.find(u => u.ep === 700).kann, ['hartkern', 'zaeh']); assert.ok(P.every(u => u.kann.includes('hartkern')));
  assert.ok(naechste.einheiten.filter(u => u.freund).every(u => !u.kann.includes('hartkern')));
  naechste.sieger = 'A'; assert.deepEqual(nachMission(k, naechste, [], 3).kader.find(u => u.ep === 700).kann, ['zaeh']);
});
test('Ein Stand aus Akt 1 ohne Technikfelder läuft weiter', () => {
  const { technik, forschung, ...alt } = neueKampagne('A');
  assert.ok(kampagneGut({ mission: 3, stufe: 'mittel', stand: alt }, D, MISSIONEN.length));
  const z = stelleAuf(alt, neu(3)).zustand; z.sieger = 'A'; assert.ok(nachMission(alt, z, [], 3).forschung >= 0);
});
test('Verbündete: der Bot plant nur sie, sie kommen nicht in den Kader und halten die Partei nicht am Leben', () => {
  const z = neu(3), frei = new Set(z.einheiten.filter(u => u.freund).map(u => u.id)); assert.ok(frei.size > 0);
  for (const b of [...bot.freundZug(z, 'mittel', 1), ...bot.freundAngriff(z, 'mittel', 1)]) assert.ok(frei.has(b.id));
  z.einheiten.forEach(u => { u.ep = 200; }); z.sieger = 'A';
  assert.equal(nachMission(neueKampagne('A'), z, [], 3).kader.length, z.einheiten.filter(u => u.seite === 'A' && !u.freund).length);
  const n = leer(feld([U(1, 'roboter', 'A', 5, 5, { freund: true }), U(2, 'roboter', 'B', 12, 5)], { ziel: null })); assert.equal(n.sieger, 'B');
});
test('Ass: entkommt mit flieht, fällt ohne', () => {
  for (const flieht of [true, false]) {
    const z = feld([U(1, 'panzer', 'A', 5, 5), U(2, 'jaeger', 'B', 6, 5, { lp: 1, ass: true, flieht, ep: 700, name: 0 }), U(3, 'roboter', 'B', 15, 5)], { phase: 1 });
    let n = z, E = []; for (let i = 0; i < 2 && R.einheit(n, 2); i++) { const s = R.angreifende(n); const r = R.loeseAuf(n, [], s === 'A' ? [{ id: 1, ziel: 2 }] : []); n = r.zustand; E.push(...r.ereignisse); }
    assert.equal(R.einheit(n, 2), undefined); assert.equal(E.some(e => e.art === 'entkommen'), flieht); assert.equal(n.gefallene.length, flieht ? 0 : 1);
  }
});
test('Pflanzen: nachts reglos, bei Tag heilend, auf Sand karg', () => {
  const z = feld([U(1, 'panzer', 'A', 1, 1), U(2, 'ranke', 'B', 8, 5, { lp: 50 })], { runde: 5, phase: 1 });
  const schlaf = R.einheit(z, 2); assert.ok(R.schlaeft(z, schlaf)); assert.ok(!R.feuerbereit(schlaf, z)); assert.ok(!R.lauert(schlaf, z));
  const eineRunde = q => leer(leer(q));
  assert.equal(lpVon(eineRunde(z), 2), 50);
  assert.equal(lpVon(eineRunde({ ...z, runde: 2 }), 2), 60);
  const sand = feld([U(1, 'panzer', 'A', 1, 1), U(2, 'ranke', 'B', 8, 5, { lp: 50 })], { runde: 2, phase: 1 }); sand.gelaende = sand.gelaende.map(r => (typeof r === 'string' ? 'S'.repeat(r.length) : r.map(() => 'S')));
  assert.ok(R.karg(sand, R.einheit(sand, 2))); assert.equal(lpVon(eineRunde(sand), 2), 50);
});
test('Sonnenaufgang: Pflanzen wachsen, das Wurzelherz treibt', () => {
  const z = feld([U(1, 'panzer', 'A', 1, 1), U(2, 'herz', 'B', 8, 5)], { runde: 6, phase: 2 });
  const { zustand: n, ereignisse: E } = R.loeseAuf(z, [], []);
  assert.equal(n.runde, 7); assert.equal(R.einheit(n, 2).ep, 100);
  const trieb = E.find(e => e.art === 'getrieben'); assert.equal(R.einheit(n, trieb.id).typ, 'ranke'); assert.equal(n.einheiten.length, 3);
});
test('Erreichen mit Anzahl: Nachbarfelder zählen, zu wenige reichen nicht', () => {
  const ziel = { art: 'erreichen', seite: 'A', x: 8, y: 5, runde: 99, anzahl: 2 }, gegner = U(9, 'ranke', 'B', 1, 1);
  const mit = L => feld([...L, gegner], { ziel });
  const eins = mit([U(1, 'panzer', 'A', 8, 5), U(2, 'panzer', 'A', 12, 5)]); assert.equal(R.amZiel(eins), 1); assert.equal(leer(eins).sieger, null);
  assert.equal(R.amZiel(mit([U(1, 'panzer', 'A', 8, 5), U(2, 'hubschrauber', 'A', 7, 5), U(3, 'roboter', 'A', 9, 5, { freund: true })])), 1);
  const zwei = leer(mit([U(1, 'panzer', 'A', 8, 5), U(2, 'panzer', 'A', 9, 5)])); assert.deepEqual([zwei.sieger, zwei.grund], ['A', 'erreicht']);
});
