// Was nach der Zündung bleibt: Kampagne, Karten, Spielstände
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { neueKampagne, nachSprengkopf, nachVerlust, stelleAuf } from '../regeln/kampagne.js';
import { MISSIONEN, FILME, folgeVon } from '../app/missionen.js';
import { SPRENGKOPF, lage, verloren, erledigt, naechste, nachSieg, nachZuendung, hebeAn } from '../app/fortschritt.js';
import { kampagneGut, mangel } from '../app/staende.js';
import { ORTE, besitz } from '../app/welt.js';

const lies = n => JSON.parse(readFileSync(new URL(`../daten/${n}.json`, import.meta.url), 'utf8'));
const D = { einheiten: lies('einheiten'), gelaende: lies('gelaende'), technik: lies('technik') }, R = macheRegeln(D);
const mission = n => MISSIONEN.find(m => m.datei === n), stand = (bis, mehr = {}) => ({ erledigt: MISSIONEN.slice(0, MISSIONEN.findIndex(m => m.datei === bis)).filter(m => !m.neben).map(m => m.datei), stufe: 'mittel', stand: neueKampagne('A'), bilanz: {}, ...mehr });

test('Der letzte Sprengkopf ist ein Nebenkampf in Akt 3 und hält die Geschichte nie auf', () => {
  const m = mission(SPRENGKOPF); assert.deepEqual([m.akt, m.neben, m.ab], [2, true, 'm8']); assert.ok(ORTE[SPRENGKOPF]);
  assert.equal(lage(stand('m8'), m, MISSIONEN), 'gesperrt'); const k = stand('c2'); assert.equal(lage(k, m, MISSIONEN), 'offen');
  for (const wie of [{}, { sprengkopf: 'lager' }, { sprengkopf: 'festung' }]) assert.equal(naechste({ ...k, ...wie }, MISSIONEN).datei, 'c2');
});
test('Nach der Zündung im Lager ist die Mission verloren, nicht erledigt und nicht mehr offen', () => {
  const m = mission(SPRENGKOPF), k = nachZuendung(stand('c2'), 'lager'); assert.equal(lage(k, m, MISSIONEN), 'verloren'); assert.ok(verloren(k, SPRENGKOPF)); assert.ok(!erledigt(k, SPRENGKOPF));
  assert.equal(besitz(k, MISSIONEN)[SPRENGKOPF], 'B'); assert.equal(lage(k, mission('p4'), MISSIONEN), lage(stand('c2'), mission('p4'), MISSIONEN));
  assert.equal(nachZuendung(k, 'festung').sprengkopf, 'lager', 'der erste Ausgang bleibt');
  assert.match(m.warnung, /nicht wiederholen/); assert.ok(m.lager.length && m.niederlage);
});
test('Der Ausgang bleibt über spätere Siege im Stand', () => {
  for (const ort of ['festung', 'lager']) assert.equal(nachSieg(nachZuendung(stand('c2'), ort), 'c2', neueKampagne('A'), null).sprengkopf, ort);
  assert.ok(!('sprengkopf' in nachSieg(stand('c2'), 'c2', neueKampagne('A'), null)));
});
test('Spielstände: alte ohne das Feld gelten weiter, falsche Werte nicht', () => {
  const k = stand('c2'); assert.ok(kampagneGut(hebeAn(k, MISSIONEN) ?? k, D, MISSIONEN.map(m => m.datei))); for (const [w, gut] of [['festung', true], ['lager', true], ['mond', false], [3, false]]) assert.equal(Boolean(kampagneGut({ ...k, sprengkopf: w }, D, MISSIONEN.map(m => m.datei))), gut, String(w));
});
test('Bei Verlust bleibt nur die Reserve, die Gefallenen stehen auf der Tafel', () => {
  const z = R.neuePartie(lies(`missionen/${SPRENGKOPF}`), SPRENGKOPF), alt = neueKampagne('A'), reserve = [{ typ: 'panzer', ep: 900, name: 0 }];
  assert.throws(() => nachVerlust(alt, { ...z, grund: 'zeit' }, reserve, SPRENGKOPF));
  Object.assign(z, { sieger: 'B', grund: 'lager', gefallene: [{ typ: 'panzer', seite: 'A', ep: 900, name: 3, abschuesse: 1, runde: 4 }, { typ: 'jaeger', seite: 'B', ep: 900, name: 1, abschuesse: 1, runde: 4 }] }); z.einheiten.find(u => u.seite === 'A' && u.typ === 'panzer').ep = 900;
  const n = nachVerlust(alt, z, reserve, SPRENGKOPF); assert.deepEqual(n.kader, reserve); assert.equal(n.tafel.length, 2); assert.ok(n.tafel.every(g => g.seite === 'A' && g.mission === SPRENGKOPF)); assert.deepEqual(alt.tafel, []);
});
test('Danach: d1 ist verstrahlt, im Lager-Fall stärker, und m10 fehlen nach dem Erfolg vier Maschinen', () => {
  const zahl = k => (k.strahlung ?? []).join('').split('#').length - 1, d1 = lies('missionen/d1'), f = nachSprengkopf(d1, 'festung'), l = nachSprengkopf(d1, 'lager');
  assert.equal(nachSprengkopf(d1, undefined), d1); assert.equal(zahl(d1), 0); assert.ok(zahl(f) > 0 && zahl(l) > zahl(f));
  for (const k of [f, l]) { assert.equal(k.strahlung.length, k.hoehe); assert.ok(k.strahlung.every(r => r.length === k.breite)); assert.ok(k.einheiten.every(u => u.seite === 'B' || k.strahlung[u.y][u.x] !== '#'), 'von uns steht am Anfang niemand darin'); assert.ok(k.strahlung.every(r => !/^#|#$/.test(r)), 'außen herum geht es ohne'); assert.equal(R.neuePartie(k, 'd1').strahlung.length, k.hoehe); }
  const m10 = lies('missionen/m10'), welle = k => k.wellen.find(w => w.seite === 'B').einheiten.length; assert.equal(welle(m10) - welle(nachSprengkopf(m10, 'festung')), 4); assert.equal(welle(m10), welle(nachSprengkopf(m10, 'lager')));
  for (const n of ['d1', 'm10']) { const k = nachSprengkopf(lies(`missionen/${n}`), 'festung'); assert.ok(stelleAuf(neueKampagne('A'), R.neuePartie(k, n), k, D.technik).zustand); }
});
test('Nur diese Karte kennt den Sprengkopf, alle anderen bekommen weder Feld noch Strahlung', () => {
  for (const f of readdirSync(new URL('../daten/missionen/', import.meta.url)).filter(f => f !== `${SPRENGKOPF}.json`)) { const z = R.neuePartie(lies(`missionen/${f.slice(0, -5)}`), f.slice(0, -5)); assert.ok(!('sprengkopf' in z) && !('strahlung' in z), f); }
});
test('Folgetexte und Filme gibt es für beide Ausgänge', () => {
  for (const n of ['c2', 'm9', 'd1', 'm10']) { for (const w of ['festung', 'lager']) assert.ok(folgeVon(mission(n), { sprengkopf: w })?.vor, n + w); assert.equal(folgeVon(mission(n), {}), null); }
  for (const f of [mission(SPRENGKOPF).filmSieg, mission(SPRENGKOPF).filmLager]) { assert.ok(FILME[f].text.length); for (const e of ['', '_hoch']) assert.ok(existsSync(new URL(`../intro/${f}${e}.mp4`, import.meta.url)), f + e); }
});
test('Beschädigte Partien mit Sprengkopf fallen auf, unversehrte nicht', () => {
  const z = R.neuePartie(lies(`missionen/${SPRENGKOPF}`), SPRENGKOPF), partie = { zustand: z, schritt: 'zug', zuege: [], angriffe: [], letzte: null, bot: { seite: 'B', stufe: 'mittel', saat: 1 } }; const k = [SPRENGKOPF];
  const wie = f => { const p = structuredClone(partie); f(p.zustand); return mangel(p, D, k, MISSIONEN.map(m => m.datei)); };
  const gut = wie(() => {}); for (const f of [q => { q.sprengkopf.x = 99; }, q => { q.sprengkopf.rest = 'bald'; }, q => { q.sprengkopf.traeger = 9999; }]) assert.notEqual(wie(f) ?? null, gut ?? null);
});
