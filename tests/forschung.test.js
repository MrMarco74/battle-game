// Forschung in der Kampagne: Zweige, Voraussetzungen, Freischaltungen und die Spezialitäten der Legenden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { bonus } from '../regeln/erfahrung.js';
import { neueKampagne, stelleAuf, forsche, erforschbar, nochGesperrt, spezialitaeten, spezialisiere } from '../regeln/kampagne.js';
import { mangel } from '../app/staende.js';
const lies = p => JSON.parse(readFileSync(new URL(`../daten/${p}.json`, import.meta.url)));
const D = { einheiten: lies('einheiten'), gelaende: lies('gelaende'), technik: lies('technik') }, R = macheRegeln(D);
const kennt = (...L) => ({ ...neueKampagne('A'), technik: L }), namen = (k, akt) => erforschbar(k, D.technik, akt).map(([n]) => n);
const partie = (ausbau = true) => R.neuePartie(lies('karten/taeler'), 'taeler', ausbau ? { ausbau: true, nebel: true } : {});
const auf = (k, karte = null, ausbau) => stelleAuf(k, partie(ausbau), karte, D.technik).zustand;

test('Jedes Projekt ist vollständig und erreichbar', () => {
  for (const [n, t] of Object.entries(D.technik)) {
    if (t.art !== 'menschen') continue;
    assert.ok(['pioniere', 'waffen', 'buendnis'].includes(t.zweig), n);
    if (t.nach) assert.equal(D.technik[t.nach].zweig, t.zweig, n);
    for (const f of t.frei ?? []) assert.ok(f === 'legen' || D.einheiten[f], f);
  }
  let k = kennt(); for (let i = 0; namen(k, 3).length; i++) { assert.ok(i < 50); k = forsche(k, namen(k, 3)[0]); }
  assert.equal(k.technik.length, Object.values(D.technik).filter(t => t.art === 'menschen').length); assert.deepEqual(nochGesperrt(k, D.technik), []);
});
test('Voraussetzung und Akt begrenzen die Auswahl', () => {
  assert.ok(!namen(kennt(), 0).includes('minen')); assert.ok(namen(kennt('pioniere'), 0).includes('minen')); assert.ok(!namen(kennt('pioniere'), 0).includes('pioniere'));
  assert.ok(!namen(kennt(), 0).includes('augen')); assert.ok(namen(kennt(), 1).includes('augen')); assert.ok(!namen(kennt(), 1).includes('rinde')); assert.ok(namen(kennt(), 2).includes('rinde'));
});
test('Nicht Erforschtes lässt sich nicht bauen, außer die Mission erlaubt es', () => {
  const neu = ['haubitze', 'pionier', 'sturm'], kann = z => neu.filter(t => R.baubar('A', z).includes(t));
  assert.deepEqual(kann(auf(kennt())), []); assert.deepEqual(kann(auf(kennt('pioniere'))), ['pionier']);
  assert.deepEqual(kann(auf(kennt(), { frei: ['sturm'] })), ['sturm']); assert.deepEqual(kann(auf(kennt('pioniere', 'sturmschule', 'rohre'))), neu);
  assert.deepEqual(R.baubar('B', auf(kennt())), R.baubar('B', partie())); // den Gegner betrifft es nicht
  assert.ok(!('gesperrt' in auf(kennt(), null, false)));
});
test('Minen legen braucht Minenkunde, Sperren und Räumen nicht', () => {
  const arten = k => { const z = auf(k); z.einheiten = [{ ...z.einheiten[0], id: 900, typ: 'pionier', seite: 'A', x: 5, y: 5 }]; z.gelaende = z.gelaende.map(r => 'E'.repeat(r.length)); z.gebaeude = []; return new Set(R.pionierarbeit(z, 900).map(q => q.art)); };
  assert.deepEqual([...arten(kennt('pioniere'))], ['sperren']); assert.deepEqual([...arten(kennt('pioniere', 'minen'))].sort(), ['legen', 'sperren']);
});
test('Maschinenaugen, Flickwerk, Rindenweste und Bahnrechner wirken', () => {
  const w = (typ, ...kann) => R.T({ typ, kann });
  assert.equal(w('panzer', 'augen').sicht, (w('panzer').sicht ?? 3) + 1); assert.equal(w('kundschafter', 'augen').sicht, w('kundschafter').sicht);
  assert.equal(w('sturm', 'rinde').panzerung, w('sturm').panzerung + 5);
  const z = auf(kennt('flickwerk')); z.einheiten = z.einheiten.filter(u => u.seite === 'B' || u.typ === 'panzer').slice(0, 9); const p = z.einheiten.find(u => u.typ === 'panzer'); p.lp = 50;
  assert.equal(R.einheit(R.loeseAuf(z, [], []).zustand, p.id).lp, 55);
  assert.equal(R.satellitPause(auf(kennt()), 'A'), 3); assert.equal(R.satellitPause(auf(kennt('bahn')), 'A'), 2); assert.equal(R.satellitPause(auf(kennt('bahn')), 'B'), 3);
});
test('Legende: kein höherer Bonus, aber eine zweite Spezialität', () => {
  assert.equal(bonus({ ep: 1500 }), bonus({ ep: 700 }));
  const wahl = (ep, ...kann) => spezialitaeten({ typ: 'panzer', ep, kann }, D.technik).map(([n]) => n);
  assert.deepEqual([wahl(300), wahl(700).length, wahl(700, 'zaeh'), wahl(1500, 'zaeh'), wahl(1500, 'zaeh', 'zielsicher')], [[], 2, [], ['zielsicher'], []]);
  const k = spezialisiere({ ...neueKampagne('A'), kader: [{ typ: 'panzer', ep: 1500, kann: ['zaeh'] }] }, 0, 'zielsicher'); assert.deepEqual(k.kader[0].kann, ['zaeh', 'zielsicher']);
});
test('Spielstand mit Sperre wird geprüft', () => {
  const p = g => { const z = auf(kennt()); if (g) z.gesperrt = g; return mangel({ zustand: z, schritt: 'zug', zuege: [], angriffe: [] }, D, ['taeler']); };
  assert.equal(p(), null); for (const g of [{ C: [] }, { A: 'pionier' }, { A: [1] }]) assert.notEqual(p(g), null);
});
