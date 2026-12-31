// Akt 4 „Das Meer“: Aufbau, Reihenfolge der neuen Einheiten, Weltkarte und Kampagnenstände aus der Zeit mit vier Akten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { neueKampagne, stelleAuf } from '../regeln/kampagne.js';
import { AKTE, FILME, MISSIONEN, STUECKE } from '../app/missionen.js';
import { hebeAn, lage, naechste, nachSieg, offenePflicht } from '../app/fortschritt.js';
import { kampagneGut, packe, entpacke, mangel } from '../app/staende.js';
import { ORTE, besitz, namensplatz } from '../app/welt.js';

const ort = p => new URL('../' + p, import.meta.url), lies = p => JSON.parse(readFileSync(ort(`daten/${p}.json`)));
const D = { einheiten: lies('einheiten'), gelaende: lies('gelaende'), technik: lies('technik') }, R = macheRegeln(D);
const NAMEN = MISSIONEN.map(m => m.datei), MEER = MISSIONEN.filter(m => m.akt === 3), karte = n => lies(`missionen/${n}`);
// So sah die Kampagne mit vier Akten aus. Diese Liste gehört zu den alten Ständen und bleibt, wie sie ist.
const ALT = ['a1', 'm1', 'a2', 'm2', 'a3', 'm3', 'm4', 'b1', 'b2', 'b3', 'm5', 'm6', 'm7', 'c1', 'c3', 'm8', 'c2', 'm9', 'd1', 'm10'], PFLICHT = MISSIONEN.filter(m => !m.neben).map(m => m.datei);
const stand = erledigt => ({ erledigt, stufe: 'mittel', stand: { ...neueKampagne('A'), forschung: 2 }, bilanz: Object.fromEntries(erledigt.map(n => [n, { runde: 9, verluste: 1, abschuesse: 4 }])) });
const wo = (k, n) => lage(k, MISSIONEN.find(m => m.datei === n), MISSIONEN);

test('Akt 4 stellt sechs Pflichtmissionen und drei Nebenkämpfe, fünf Akte haben je ein Musikstück', () => {
  assert.deepEqual(MEER.filter(m => !m.neben).map(m => m.titel ?? m.name), ['Die Küste', 'Die Überfahrt', 'Der Träger', 'Die Inselkette', 'Unter Wasser', 'Die Landung']);
  assert.deepEqual(MEER.filter(m => m.neben).map(m => m.ab), ['s2', 's3', 's5']);
  for (const s of STUECKE) assert.ok(existsSync(ort(`musik/${s}.mp3`)), s);
  assert.equal(AKTE.length, 5); assert.equal(STUECKE.length, 5); assert.equal(new Set(STUECKE).size, 5, 'jeder Akt hat sein eigenes Stück'); assert.ok(MISSIONEN.every(m => m.akt >= 0 && m.akt < 5));
  assert.deepEqual(PFLICHT.filter(n => ALT.includes(n)), ALT, 'die alte Reihenfolge ist geblieben');
});
test('Akt 4 nennt im Auftrag die Rundenzahl der Karte und verweist auf keinen fehlenden Film', () => {
  for (const m of MEER) assert.equal(Number(m.auftrag.match(/(?:Du hast|Runde) (\d+)/)[1]), karte(m.datei).ziel.runde, m.datei);
  const filme = m => [m.film, m.filmSieg, m.filmNeben].filter(Boolean); assert.ok(MISSIONEN.flatMap(filme).length);
  for (const m of MISSIONEN) for (const f of filme(m)) assert.ok(FILME[f], `${m.datei} ${f}`);
  const soll = { s2: ['ueberfahrt'], s3: ['traeger'], s5: ['tauchdrohnen'], s6: ['landung'] };
  for (const m of MEER) assert.deepEqual(filme(m), soll[m.datei] ?? [], m.datei);
});
test('Schiffe und Seeflieger kommen nacheinander, gestellt oder baubar', () => {
  const nr = n => PFLICHT.indexOf(n), zuerst = typ => PFLICHT.find(n => { const k = karte(n), z = R.neuePartie(k, n); return z.meer && (z.einheiten.some(u => u.typ === typ) || ['hafen', 'fabrik'].some(a => R.baubar(D.einheiten[typ].partei === 'menschen' ? 'A' : 'B', z, a).includes(typ))); });
  const soll = { kanonenboot: 's1', landungsboot: 's2', zerstoerer: 's2', traeger: 's3', abfangjaeger: 's4', bomber: 's4', uboot: 's5', tauchdrohne: 's5' };
  for (const [typ, n] of Object.entries(soll)) assert.equal(zuerst(typ), n, typ);
  assert.ok(nr('s1') > nr('m9') && nr('s6') < nr('d1'));
  for (const m of MISSIONEN) assert.ok(!karte(m.datei).einheiten.some(u => D.einheiten[u.typ].partei === 'pflanzen') || m.akt !== 3, 'keine Pflanzen auf See');
});
test('Die Sperren der Karte gelten auch, wenn die Kampagne eigene hinzufügt', () => {
  for (const m of MEER) { const k = karte(m.datei), z = stelleAuf(neueKampagne('A'), R.neuePartie(k, m.datei), k, D.technik).zustand; for (const t of k.gesperrt.A) assert.ok(z.gesperrt.A.includes(t), `${m.datei} ${t}`); }
});
test('Alter Stand vor Akt 4: Es geht an der Küste weiter', () => {
  const k = stand(ALT.slice(0, 18)); assert.ok(kampagneGut(k, D, NAMEN));
  assert.equal(naechste(k, MISSIONEN).datei, 's1'); assert.deepEqual(['s1', 's2', 'd1', 't1'].map(n => wo(k, n)), ['offen', 'gesperrt', 'gesperrt', 'gesperrt']);
  assert.equal(naechste(hebeAn({ mission: 9, stufe: 'mittel', stand: neueKampagne('A') }), MISSIONEN).datei, 's1', 'auch die ganz alte Zählung');
});
test('Alter Stand mitten im letzten Akt: Das Finale bleibt offen, das Meer steht frei', () => {
  let k = stand(ALT.slice(0, 19)); assert.ok(kampagneGut(k, D, NAMEN)); assert.equal(naechste(k, MISSIONEN).datei, 'm10');
  for (const n of ['s1', 's2', 's3', 's4', 's5', 's6']) assert.equal(wo(k, n), 'offen', n);
  assert.equal(wo(k, 't1'), 'gesperrt'); const mit = nachSieg(k, 's2', k.stand, { runde: 9, verluste: 0, abschuesse: 0 }); assert.equal(wo(mit, 't1'), 'offen'); assert.equal(naechste(mit, MISSIONEN).datei, 'm10', 'eine nachgeholte Mission wirft nicht zurück');
  k = nachSieg(k, 'm10', k.stand, { runde: 9, verluste: 0, abschuesse: 0 }); assert.equal(naechste(k, MISSIONEN), null); assert.equal(k.erledigt.length, 20);
});
test('Alter Stand nach dem Finale: bleibt gewonnen, alles Neue ist offen', () => {
  const k = stand([...ALT]), b = besitz(k, MISSIONEN); assert.ok(kampagneGut(k, D, NAMEN)); assert.equal(naechste(k, MISSIONEN), null); assert.equal(offenePflicht(k, MISSIONEN).datei, 's1', 'die Überschrift zeigt den nachgelieferten Akt');
  assert.equal(offenePflicht(stand(MISSIONEN.filter(m => !m.neben).map(m => m.datei)), MISSIONEN), null); assert.equal(offenePflicht(stand([]), MISSIONEN).datei, MISSIONEN[0].datei);
  for (const m of MISSIONEN.filter(m => !m.neben)) assert.notEqual(wo(k, m.datei), 'gesperrt', m.datei);
  assert.equal(b.m10, 'A'); assert.equal(b.s1, 'B'); assert.equal(naechste(hebeAn({ mission: 10, stufe: 'mittel', stand: neueKampagne('A') }), MISSIONEN), null);
});
test('Ein laufender Einsatz in d1 oder m10 lässt sich weiter öffnen', () => {
  for (const [n, bis] of [['d1', 18], ['m10', 19]]) {
    const k = stand(ALT.slice(0, bis)), z = stelleAuf(k.stand, R.neuePartie(karte(n), n), karte(n), D.technik).zustand;
    const p = { zustand: z, schritt: 'zug', zuege: [], angriffe: [], bot: { seite: 'B', stufe: 'mittel', saat: 1 }, kampagne: { ...k, mission: n, reserve: [] } };
    assert.equal(mangel(p, D, NAMEN), null, n); assert.ok(MISSIONEN.find(m => m.datei === n).akt === 4);
    assert.ok(nachSieg(k, n, k.stand, { runde: 5, verluste: 0, abschuesse: 0 }).erledigt.includes(n));
  }
});
test('Weltkarte: Das Meer trennt Akt 4 und 5 vom Festland, nur die Küste liegt noch im Süden', () => {
  for (const m of MISSIONEN) assert.equal(ORTE[m.datei].y < 0, (m.akt === 3 && m.datei !== 's1') || m.akt === 4, m.datei);
});
test('Weltkarte: Im Norden verdeckt kein Name die Marke eines Nachbarn', () => {
  for (const m of MISSIONEN.filter(m => m.akt >= 3)) {
    const o = ORTE[m.datei], p = namensplatz(m.datei, m.name, NAMEN), halb = m.name.length * 1.05;
    for (const n of NAMEN) if (n !== m.datei) assert.ok(Math.abs(ORTE[n].x - o.x - p.x) > halb + 2.9 || Math.abs(ORTE[n].y - o.y - p.y + 1.3) > 4.4, `${m.name} über ${n}`);
  }
});
test('Ein angefangener Kampf bleibt offen, auch wenn das Meer nun davor liegt', () => {
  const vor = NAMEN.slice(0, NAMEN.indexOf('d1')).filter(n => !MEER.some(m => m.datei === n)), k = { erledigt: vor, bilanz: {} }, d1 = MISSIONEN.find(m => m.datei === 'd1');
  assert.equal(lage(k, d1, MISSIONEN), 'gesperrt'); assert.equal(lage(k, d1, MISSIONEN, 'd1'), 'offen');
  assert.equal(lage(k, MISSIONEN.find(m => m.datei === 'd2') ?? MISSIONEN.at(-1), MISSIONEN, 'd1'), 'gesperrt');
  assert.equal(lage({ ...k, erledigt: [...vor, 'd1'] }, d1, MISSIONEN, 'd1'), 'erledigt');
});
