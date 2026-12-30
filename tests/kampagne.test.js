import { abstand } from '../regeln/hex.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { belohne, FUNDE, neueKampagne, stelleAuf, nachMission, forsche, spezialisiere } from '../regeln/kampagne.js';
import { FUNDTEXT, MISSIONEN } from '../app/missionen.js';
import { mangel, kampagneGut, packe, entpacke } from '../app/staende.js';
import { FRUEHER, hebeAn, naechste, lage, nachSieg, bilanzVon } from '../app/fortschritt.js';
import { ORTE, gebiete, besitz, land } from '../app/welt.js';
const lies = p => JSON.parse(readFileSync(new URL(`../daten/${p}.json`, import.meta.url)));
const D = { einheiten: lies('einheiten'), gelaende: lies('gelaende'), technik: lies('technik') }, R = macheRegeln(D), bot = macheBot(D, R);
const partie = n => R.neuePartie(lies(`missionen/${n}`), n), neu = i => partie(FRUEHER[i]);
const leer = z => R.loeseAuf(z, [], []).zustand;
const NAMEN = MISSIONEN.map(m => m.datei);

test('Missionskarten: Einheiten stehen auf befahrbaren, freien Feldern', () => {
  MISSIONEN.forEach(m => {
    const z = partie(m.datei), felder = new Set(z.einheiten.map(u => `${u.x},${u.y}`));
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
  [['B', 'zeit'], ['A', 'gehalten'], ['B', 'zeit'], ['B', 'zeit'], ['A', 'gehalten'], ['B', 'zeit'], ['A', 'gehalten'], ['B', 'zeit'], ['B', 'zeit'], ['B', 'zeit']].forEach(([sieger, grund], i) => {
    const z = neu(i); z.runde = z.ziel.runde; z.phase = 1;
    const mitte = leer(z); assert.equal(mitte.sieger, null); const n = leer(mitte);
    assert.deepEqual([n.sieger, n.grund], [sieger, grund], FRUEHER[i]);
  });
});
test('Kampagne läuft durch, Stände sind gültig, Einzelplätze nehmen keine Missionen an', () => {
  let stand = neueKampagne('A'), k = { erledigt: [], stufe: 'mittel', stand, bilanz: {} };
  MISSIONEN.forEach(m => {
    const { zustand, reserve } = stelleAuf(stand, partie(m.datei), lies(`missionen/${m.datei}`), D.technik);
    const p = { bot: { seite: 'B', stufe: 'mittel', saat: 1 }, kampagne: { ...k, mission: m.datei, reserve }, zustand, schritt: 'zug', zuege: [], angriffe: [], letzte: null };
    assert.equal(mangel(JSON.parse(JSON.stringify(p)), D, NAMEN), null);
    assert.throws(() => entpacke(packe(p, 'x'), D, ['abhang']));
    if (!m.neben) assert.equal(naechste(k, MISSIONEN), m); assert.equal(lage(k, m, MISSIONEN), 'offen'); let z = zustand; for (let j = 0; j < 4 && !z.sieger; j++) z = R.loeseAuf(z, bot.planeZug(z, 'mittel', 1), bot.planeAngriff(z, 'mittel', 1)).zustand;
    stand = belohne(nachMission(stand, { ...z, sieger: 'A' }, reserve, m.datei), m.preis); k = nachSieg(p.kampagne, m.datei, stand, bilanzVon(z, 'A'));
    assert.ok(kampagneGut(JSON.parse(JSON.stringify(k)), D, NAMEN));
  });
  assert.ok(stand.kader.length > 0);
  assert.equal(naechste(k, MISSIONEN), null); assert.deepEqual(Object.keys(k).sort(), ['bilanz', 'erledigt', 'stand', 'stufe']);
  assert.ok(!kampagneGut({ ...k, erledigt: ['m99'] }, D, NAMEN)); assert.ok(!kampagneGut({ ...k, erledigt: ['m1', 'm1'] }, D, NAMEN)); assert.ok(!kampagneGut({ ...k, bilanz: { m1: { runde: '<b>', verluste: 0, abschuesse: 0 } } }, D, NAMEN));
  assert.ok(!kampagneGut({ ...k, stand: { ...stand, kader: [{ typ: '<b>', ep: 1 }] } }, D, NAMEN));
});

const U = (id, typ, seite, x, y, mehr = {}) => ({ id, typ, seite, x, y, lp: 100, gefahren: false, in: null, seit: 0, ep: 0, abschuesse: 0, ...mehr });
/** Leeres Feld aus Ebene mit den angegebenen Einheiten. */
const feld = (einheiten, mehr = {}) => {
  const z = neu(5); z.gelaende = z.gelaende.map(r => (typeof r === 'string' ? 'E'.repeat(r.length) : r.map(() => 'E')));
  return { ...z, nebel: false, gebaeude: [], einheiten, naechsteId: 100, ziel: { art: 'erreichen', seite: 'A', x: 0, y: 0, runde: 99 }, ...mehr };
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
  for (const [typ, t] of Object.entries(D.einheiten)) if (t.partei === 'menschen' && !t.probe) assert.equal(Object.values(D.technik).filter(k => k.art === 'spezialitaet' && k.fuer.includes(typ)).length, 2, typ);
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
  assert.ok(kampagneGut(hebeAn({ mission: 3, stufe: 'mittel', stand: alt }), D, NAMEN));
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

test('Funde: eigene Bodeneinheit sichert, Verbündete und Flieger nicht; zählt erst mit dem Sieg', () => {
  for (const [typ, mehr, soll] of [['kundschafter', {}, true], ['hubschrauber', {}, false], ['roboter', { freund: true }, false], ['spinne', { seite: 'B' }, false]]) {
    const z = feld([U(1, 'panzer', 'A', 9, 9), U(2, 'panzer', 'B', 0, 14), U(3, typ, 'A', 3, 3, mehr)], { karte: 'm4', fund: { x: 3, y: 3, gesichert: false } });
    const r = R.loeseAuf(z, [], []); assert.equal(r.zustand.fund.gesichert, soll, typ); assert.equal(r.ereignisse.some(e => e.art === 'fund'), soll, typ);
    if (soll) { const k = nachMission(neueKampagne('A'), { ...r.zustand, sieger: 'A' }, [], 3); assert.deepEqual(k.funde, ['m4']); assert.deepEqual(nachMission(k, { ...r.zustand, sieger: 'A' }, [], 3).funde, ['m4']); }
  }
});
test('Misstrauen: Ohne alle Funde warten die Pflanzen ab, danach und mit allen Funden nicht', () => {
  const karte = lies('missionen/m7'), auf = funde => stelleAuf({ ...neueKampagne('A'), funde }, neu(6), karte).zustand;
  const z = auf(['m4', 'm5']), ranke = z.einheiten.find(u => u.freund && u.typ === 'pflanze'), mensch = z.einheiten.find(u => !u.freund && u.seite === 'A');
  assert.ok(R.misstraut(z, ranke) && R.schlaeft(z, ranke)); assert.ok(!R.misstraut(z, mensch));
  z.runde = karte.misstrauen + 1; assert.ok(!R.misstraut(z, ranke));
  assert.ok(!R.misstraut(auf(['m4', 'm5', 'm6']), ranke));
});
/** Damm bei 3,2 mit Trupp 1, darunter Flutzone (Zeile 4) mit den angegebenen Einheiten. */
const dammlage = (mehr = [], ziel = {}) => feld([U(1, 'kundschafter', 'A', 3, 2), U(2, 'panzer', 'B', 0, 14), ...mehr], {
  gebaeude: [{ art: 'damm', seite: 'A', x: 3, y: 2 }], flut: Array.from({ length: 16 }, (_, y) => (y === 4 ? '#' : '.').repeat(12)),
  ziel: { art: 'flut', seite: 'A', runde: 99, anzahl: 2, ...ziel },
});
const B2 = [U(10, 'panzer', 'B', 9, 4), U(11, 'panzer', 'B', 10, 4)], ZUENDEN = [{ art: 'zuenden', id: 1 }];
test('Damm: Flut trifft alles am Boden in der Zone, Flieger und Trockene bleiben, Sieg', () => {
  const r = R.loeseAuf(dammlage([...B2, U(12, 'hubschrauber', 'A', 7, 4), U(13, 'panzer', 'A', 5, 4), U(14, 'panzer', 'A', 5, 8)]), ZUENDEN, []);
  assert.deepEqual(r.zustand.einheiten.map(u => u.id).sort((a, b) => a - b), [1, 2, 12, 14]);
  assert.deepEqual([r.zustand.sieger, r.zustand.grund], ['A', 'flut']); assert.equal(r.ereignisse.find(e => e.art === 'flut').maschinen, 2);
});
test('Damm: ohne genug Gegner, ohne Einnahme, ohne Trupp keine Sprengung', () => {
  assert.ok(R.kannZuenden(dammlage(B2), 1)); assert.ok(!R.kannZuenden(dammlage(B2.slice(1)), 1)); assert.ok(!R.kannZuenden(dammlage(B2), 10));
  const fremd = dammlage(B2); fremd.gebaeude[0].seite = null; assert.ok(!R.kannZuenden(fremd, 1));
  const panzer = dammlage(B2); panzer.einheiten[0].typ = 'panzer'; assert.ok(!R.kannZuenden(panzer, 1));
  assert.throws(() => R.loeseAuf(dammlage(B2.slice(1)), ZUENDEN, []));
});
test('Damm: Fällt der Zünder im Angriff, bleibt die Flut aus', () => {
  const z = dammlage([...B2, U(20, 'panzer', 'B', 3, 3)]); z.einheiten[0].lp = 1;
  const r = R.loeseAuf(z, ZUENDEN, [{ id: 20, ziel: 1 }]);
  assert.equal(R.einheit(r.zustand, 1), undefined); assert.ok(!r.zustand.geflutet); assert.equal(R.einheit(r.zustand, 10)?.id, 10);
});
test('Damm im Nebel: Nur gesehene Maschinen zählen für die Sprengung', () => {
  const weit = { ...dammlage(B2), nebel: true }, nah = { ...dammlage([...B2, U(20, 'kundschafter', 'A', 9, 5)]), nebel: true };
  assert.throws(() => R.loeseAuf(weit, ZUENDEN, []), /Sprengung nicht möglich/);
  assert.equal(R.loeseAuf(nah, ZUENDEN, []).zustand.sieger, 'A');
});
test('Retten: Zu wenige lebende Wurzelherzen verlieren, auch durch die eigene Flut', () => {
  const herz = (id, x, y) => U(id, 'herz', 'A', x, y, { freund: true });
  assert.equal(R.loeseAuf(dammlage([...B2, herz(30, 6, 9)], { retten: 1 }), ZUENDEN, []).zustand.grund, 'flut');
  const n = R.loeseAuf(dammlage([...B2, herz(30, 6, 4)], { retten: 1 }), ZUENDEN, []).zustand; assert.deepEqual([n.sieger, n.grund], ['B', 'herzen']);
});
test('Funde liegen auf freien Feldern, die ein Trupp zu Fuß erreicht, und haben einen Text', () => {
  const mit = NAMEN.filter(n => lies(`missionen/${n}`).fund); assert.equal(mit.length, FUNDE);
  for (const n of mit) {
    const k = lies(`missionen/${n}`), start = k.einheiten.find(u => u.typ === 'kundschafter' && u.seite === 'A'), gut = (x, y) => D.gelaende[k.gelaende[y]?.[x]]?.kosten.fuss;
    const offen = [[start.x, start.y]], da = new Set([offen[0] + '']); for (const [x, y] of offen) for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if (abstand(x, y, a, b) === 1 && gut(a, b) && !da.has([a, b] + '')) { da.add([a, b] + ''); offen.push([a, b]); }
    assert.ok(da.has([k.fund.x, k.fund.y] + ''), n); assert.ok(FUNDTEXT[n], n);
  }
});
test('Gegenschlag: kommt in seiner Runde oder sobald die Außenlinie fällt, genau einmal und auf freie Felder', () => {
  const i = FRUEHER.indexOf('m10'), menge = neu(i).wellen[0].einheiten.length, runde = z => leer(leer(z));
  const ruhig = () => { const z = neu(i); z.einheiten = z.einheiten.filter(u => u.linie || u.typ === 'kundschafter'); return z; };
  let z = runde(ruhig()); assert.equal(z.wellen.length, 1); assert.equal(R.linie(z), 6);
  z.runde = z.wellen[0].runde - 1; const vorher = z.einheiten.length; z = runde(z);
  assert.equal(z.einheiten.length, vorher + menge); assert.equal(z.wellen.length, 0); assert.equal(runde(z).einheiten.length, vorher + menge);
  z = ruhig(); z.einheiten = z.einheiten.filter(u => !u.linie); z.gebaeude = z.gebaeude.filter(g => g.art !== 'fabrik'); // Ausstehende Verstärkung zählt noch als Gegner
  z.einheiten[0].x = z.wellen[0].einheiten[0].x; z.einheiten[0].y = z.wellen[0].einheiten[0].y; z = runde(z);
  assert.equal(z.sieger, null); assert.equal(z.einheiten.filter(u => u.seite === 'B').length, menge);
  assert.equal(new Set(z.einheiten.map(u => `${u.x},${u.y}`)).size, z.einheiten.length);
  for (const u of z.einheiten.filter(v => v.seite === 'B')) { assert.notEqual(D.gelaende[z.gelaende[u.y][u.x]].kosten[D.einheiten[u.typ].antrieb] ?? null, null); assert.deepEqual(u.kann, z.technik.B); }
});

test('Alte Stände mit Missionsnummer werden umgerechnet, samt Gedenktafel und laufendem Einsatz', () => {
  const g = { typ: 'panzer', seite: 'A', ep: 200, name: 0, abschuesse: 1, runde: 4, mission: 2 }, stand = { ...neueKampagne('A'), tafel: [g] };
  const k = hebeAn({ mission: 3, stufe: 'schwer', stand }); assert.deepEqual(k.erledigt, ['m1', 'm2', 'm3']); assert.equal(k.stand.tafel[0].mission, 'm3'); assert.ok(!('mission' in k)); assert.ok(kampagneGut(k, D, NAMEN));
  assert.equal(stand.tafel[0].mission, 2); assert.equal(hebeAn(k), k); assert.equal(naechste(k, MISSIONEN).datei, 'm4');
  const e = hebeAn({ mission: 3, stufe: 'schwer', stand, reserve: [] }); assert.equal(e.mission, 'm4'); assert.deepEqual(e.reserve, []);
  assert.equal(hebeAn({ mission: 10, stufe: 'mittel', stand }).erledigt.length, 10); assert.ok(FRUEHER.every(n => NAMEN.includes(n)));
  for (const q of [null, 3, { mission: 99, stand }, { mission: 'x' }]) assert.ok(!kampagneGut(hebeAn(q), D, NAMEN));
});
test('Weltkarte: Nebenkämpfe öffnen sich, neue Missionen werfen eine laufende Kampagne nicht zurück', () => {
  const M = ['p1', 'p2', 'neu', 'p3', 'p4'].map(datei => ({ datei })); M.splice(2, 0, { datei: 'n1', neben: true, ab: 'p2' });
  const wie = erledigt => M.map(m => lage({ erledigt }, m, M)[0]).join('');
  assert.equal(wie([]), 'oggggg'); assert.equal(wie(['p1']), 'eogggg'); assert.equal(wie(['p1', 'p2']), 'eeoogg'); assert.equal(wie(['p1', 'p2', 'n1']), 'eeeogg');
  assert.equal(naechste({ erledigt: ['p1', 'p2', 'p3'] }, M).datei, 'p4'); assert.equal(wie(['p1', 'p2', 'p3']), 'eeooeo'); assert.equal(naechste({ erledigt: ['p4'] }, M), null);
});
test('Weltkarte: Jede Mission hat ein eigenes, zusammenhängendes Gebiet an Land', () => {
  const namen = ['bunker', ...NAMEN], { felder } = gebiete(namen);
  for (const n of namen) {
    assert.ok(ORTE[n], n); assert.ok(land(ORTE[n].x, ORTE[n].y) > 0, n + ' liegt im Meer'); assert.ok(felder[n].length > (/^(s[2-5]|t\d)$/.test(n) ? 20 : 45), `${n}: nur ${felder[n].length} Felder`);
    const da = new Set(felder[n].map(String)), offen = [felder[n][0]], weg = new Set([String(offen[0])]);
    while (offen.length) { const [q, r] = offen.pop(), u = r & 1; for (const a of [[q + 1, r], [q - 1, r], [q + u, r + 1], [q + u - 1, r + 1], [q + u, r - 1], [q + u - 1, r - 1]]) if (da.has(String(a)) && !weg.has(String(a))) { weg.add(String(a)); offen.push(a); } }
    assert.ok(weg.size === da.size, `${n}: zerrissen, ${weg.size} von ${da.size}`);
  }
  const b = besitz({ erledigt: ['m1', 'm6'] }, MISSIONEN); assert.deepEqual([b.bunker, b.m1, b.m2, b.m6, b.m7], ['A', 'A', 'B', 'A', 'P']);
});
test('Nebenkämpfe: Belohnung ist genannt, wird vergeben und zählt nur einmal je Technik', () => {
  for (const m of MISSIONEN.filter(m => m.neben)) {
    assert.ok(m.lohn && m.preis && MISSIONEN.some(p => !p.neben && p.akt === m.akt && p.datei === m.ab), m.datei);
    if (m.preis.technik) assert.equal(D.technik[m.preis.technik].art, 'menschen', m.datei);
    assert.notDeepEqual(belohne(neueKampagne('A'), m.preis), neueKampagne('A'), m.datei);
  }
  const k = neueKampagne('A'), a = belohne(k, { technik: 'pioniere' }), b = belohne(a, { technik: 'pioniere' });
  assert.deepEqual([a.technik, a.forschung, b.technik, b.forschung], [['pioniere'], 0, ['pioniere'], 1]);
  const v = belohne(belohne(k, { vorrat: 100 }), { vorrat: 50 }); assert.equal(v.vorrat, 150); assert.deepEqual(belohne(k), k);
  assert.equal(stelleAuf(v, neu(2)).zustand.material.A, neu(2).material.A + 150); assert.equal(stelleAuf(v, neu(2)).zustand.material.B, neu(2).material.B);
  assert.ok(!kampagneGut({ erledigt: [], stufe: 'mittel', stand: { ...k, vorrat: -1 }, bilanz: {} }, D, NAMEN));
});
test('Akt 1 stellt sechs Pflichtmissionen und vier Nebenkämpfe, ohne Minen und schwere Maschinen', () => {
  const L = MISSIONEN.filter(m => m.akt === 0); assert.deepEqual([L.filter(m => !m.neben).length, L.filter(m => m.neben).length], [6, 4]);
  for (const m of L) { const z = partie(m.datei); if (z.ausbau) { assert.ok(!R.baubar('B', z).some(t => D.einheiten[t].ausbau), m.datei); assert.deepEqual(stelleAuf(neueKampagne('A'), z, lies(`missionen/${m.datei}`), D.technik).zustand.gesperrt.B, z.gesperrt.B); } }
});
test('Akt 2 stellt sechs Pflichtmissionen und vier Nebenkämpfe und führt Minen, Satelliten und Belagerungsläufer nacheinander ein', () => {
  const L = MISSIONEN.filter(m => m.akt === 1), karte = n => lies(`missionen/${n}`), nr = n => MISSIONEN.findIndex(m => m.datei === n);
  assert.deepEqual([L.filter(m => !m.neben).map(m => m.datei), L.filter(m => m.neben).length], [['m4', 'b1', 'b2', 'b3', 'm5', 'm6'], 4]);
  const zuerst = f => MISSIONEN.find(m => !m.neben && f(karte(m.datei))).datei;
  assert.equal(zuerst(k => k.minen?.some(m => m.seite === 'B')), 'b1'); assert.equal(zuerst(k => k.zentrum), 'b2'); assert.equal(zuerst(k => k.einheiten.some(u => u.typ === 'belagerer')), 'b3');
  for (const m of L.filter(m => nr(m.datei) > nr('m4'))) {
    const k = karte(m.datei), runden = m.auftrag.match(/(?:Du hast|Runde) (\d+)/)?.[1];
    if (runden && k.ziel?.runde) assert.equal(Number(runden), k.ziel.runde, m.datei);
    assert.ok(k.nebel, m.datei);
  }
});
test('Vorab gelegte Minen: verborgen, bis ein Pioniertrupp daneben steht, und nie auf Hindernissen', () => {
  for (const m of MISSIONEN) {
    const k = lies(`missionen/${m.datei}`), z = partie(m.datei); if (!k.minen) continue;
    assert.deepEqual(z.minen, k.minen);
    for (const { x, y } of [...k.minen, ...(k.sperren ?? [])]) { assert.notEqual(D.gelaende[k.gelaende[y][x]].kosten.fuss, null); assert.ok(!k.gebaeude.concat(k.bunker ?? [], k.zentrum ?? []).some(g => g.x === x && g.y === y) && !k.einheiten.some(u => u.x === x && u.y === y), `${m.datei} ${x},${y}`); }
    assert.equal(R.sicht(z, 'A').minen.length, 0, m.datei); assert.equal(R.sicht(z, 'B').minen.length, k.minen.length, m.datei);
  }
});
test('Akt 3 stellt sechs Pflichtmissionen und fünf Nebenkämpfe, das Störsignal erst ab dem Stausee', () => {
  const L = MISSIONEN.filter(m => m.akt === 2), karte = n => lies(`missionen/${n}`);
  assert.deepEqual([L.filter(m => !m.neben).map(m => m.datei), L.filter(m => m.neben).length], [['m7', 'c1', 'c3', 'm8', 'c2', 'm9'], 5]);
  assert.equal(L.find(m => karte(m.datei).zentrum?.some(g => g.seite === 'B')).datei, 'c2');
  for (const m of L) {
    const k = karte(m.datei), runden = m.auftrag.match(/(?:Du hast|Runde) (\d+)/)?.[1]; if (runden && k.ziel?.runde) assert.equal(Number(runden), k.ziel.runde, m.datei);
    if (/^[cp]/.test(m.datei)) assert.ok(k.nebel && k.ausbau, m.datei);
  }
  for (const [n, r] of [['c3', 5]]) assert.ok(karte(n).einheiten.filter(u => u.wechselt).every(u => u.wechselt === r && u.seite === 'B'), n);
});
test('Geleit: Das Herz wandert nur mit Begleitung, und nur Herzen zählen am Ziel', () => {
  const z = partie('c1'), herz = z.einheiten.find(u => u.typ === 'herz'), wache = z.einheiten.find(u => u.typ === 'panzer');
  assert.ok(R.geleitet(z, herz));
  const allein = structuredClone(z); allein.einheiten = allein.einheiten.filter(u => u.freund || u.seite === 'B'); assert.ok(!R.geleitet(allein, allein.einheiten.find(u => u.id === herz.id)));
  Object.assign(wache, { x: z.ziel.x, y: z.ziel.y }); assert.equal(R.amZiel(z), 0);
  z.einheiten = z.einheiten.filter(u => u.typ !== 'ranke' && u.typ !== 'roller'); Object.assign(wache, { x: 5, y: 3 }); Object.assign(herz, { x: z.ziel.x, y: z.ziel.y }); assert.equal(R.amZiel(z), 1);
  let e = z; for (let i = 0; i < 2 && !e.sieger; i++) e = leer(e); assert.equal(e.sieger?.seite ?? e.sieger, 'A');
});
test('Überläufer: wechseln in ihrer Runde als Verbündete, vorher verrät sie nichts', () => {
  let z = partie('c3'); const ids = z.einheiten.filter(u => u.wechselt).map(u => u.id); assert.equal(ids.length, 4);
  assert.ok(!JSON.stringify(R.sicht(z, 'A')).includes('wechselt')); assert.ok(!JSON.stringify(R.sicht(z, 'B')).includes('wechselt'), 'auch der Computer weiß es nicht');
  const E = []; while (z.runde < 5) { const e = R.loeseAuf(z, [], []); for (const s of ['A', 'B']) R.wahrnehmung(z, e.zustand, e.ereignisse, s); E.push(...e.ereignisse); z = e.zustand; if (z.runde < 5) assert.ok(z.einheiten.filter(u => ids.includes(u.id)).every(u => u.seite === 'B')); }
  const neu = z.einheiten.filter(u => ids.includes(u.id)); assert.equal(neu.length, E.filter(e => e.art === 'uebergelaufen').length); assert.ok(neu.length && neu.every(u => u.seite === 'A' && u.freund && !u.wechselt));
  assert.ok(!R.sicht(z, 'A').spuren.A.some(q => ids.includes(q.id)));
});
test('Akt 5: zwei Pflichtmissionen, die Kampagne hat 26 davon und 16 Nebenkämpfe, den Orbitalschlag gibt es genau einmal', () => {
  assert.deepEqual(MISSIONEN.filter(m => m.akt === 4).map(m => m.datei), ['d1', 'm10']);
  assert.deepEqual([MISSIONEN.filter(m => !m.neben).length, MISSIONEN.filter(m => m.neben).length], [26, 16]);
  assert.deepEqual(MISSIONEN.filter(m => lies(`missionen/${m.datei}`).orbital).map(m => m.datei), ['d1']); assert.deepEqual(lies('missionen/d1').orbital, { A: 1 });
  for (const m of MISSIONEN.filter(m => m.akt === 4)) assert.equal(Number(m.auftrag.match(/Du hast (\d+)/)[1]), lies(`missionen/${m.datei}`).ziel.runde, m.datei);
});
test('Geleit: Es zählt eine bewaffnete eigene Einheit bis drei Felder weit, ohne sie bleibt das Herz stehen', () => {
  const z = partie('c1'), herz = z.einheiten.find(u => u.typ === 'herz'), panzer = z.einheiten.find(u => u.typ === 'panzer');
  const bei = (typ, d) => R.geleitet({ ...z, einheiten: [herz, { ...panzer, typ, x: herz.x + d, y: herz.y }] }, herz);
  assert.deepEqual([bei('panzer', 3), bei('panzer', 4), bei('depot', 1)], [true, false, false]);
  const wandert = q => bot.freundZug(q, 'mittel', 1).some(b => b.art === 'zug' && q.einheiten.find(u => u.id === b.id).typ === 'herz');
  assert.ok(wandert(z)); assert.ok(!wandert({ ...z, einheiten: z.einheiten.filter(u => u.freund || u.seite === 'B') }));
});
test('Überläufer: Auch wer sie sieht, erfährt nichts, mit und ohne Nebel', () => {
  const z = partie('c3'), v = z.einheiten.find(u => u.wechselt), a = z.einheiten.find(u => u.seite === 'A' && !u.freund); Object.assign(a, { x: v.x, y: v.y + 1 });
  for (const q of [z, { ...z, nebel: undefined, minen: undefined }]) { const w = R.sicht(q, 'A').einheiten.find(u => u.id === v.id); assert.ok(w); assert.ok(!('wechselt' in w)); }
});
test('Weltkarte: Ein Nebenkampf bleibt zu, solange seine Mission fehlt', () => {
  const M = [{ datei: 'neu' }, { datei: 'n1', neben: true, ab: 'neu' }, { datei: 'p1' }, { datei: 'p2' }];
  assert.equal(lage({ erledigt: ['p1'] }, M[1], M), 'gesperrt'); assert.equal(lage({ erledigt: ['p1', 'neu'] }, M[1], M), 'offen');
});
