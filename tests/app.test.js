import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { mangel, packe, entpacke } from '../app/staende.js';
import { inhalt } from '../werkzeuge/liste.mjs';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), K = ['abhang', 'taeler', 'senke'];
const neu = k => ({ bot: { seite: 'B', stufe: 'schwer', saat: 7 }, zustand: R.neuePartie(lies(`karten/${k}.json`), k), schritt: 'zug', zuege: [], angriffe: [], letzte: null });

test('Spielstand übersteht Export und Import auf jeder Karte', () => {
  for (const k of K) { const p = neu(k); assert.deepEqual(entpacke(packe(p, 'Eins'), D, K), { name: 'Eins', partie: p }); }
});
test('Fremde, alte und beschädigte Dateien werden verständlich abgelehnt', () => {
  const d = f => { const o = JSON.parse(packe(neu('abhang'), 'x')); f(o); return JSON.stringify(o); };
  assert.throws(() => entpacke('kein json', D, K), /kein Spielstand/);
  assert.throws(() => entpacke('{}', D, K), /kein Spielstand/);
  assert.throws(() => entpacke('null', D, K), /kein Spielstand/);
  assert.throws(() => entpacke(d(o => { delete o.partie; }), D, K), /beschädigt|Fassung|Spielstand/);
  assert.throws(() => entpacke(d(o => { o.partie.zustand.format = -1; }), D, K), /anderen Fassung/);
  for (const f of [o => { o.partie.zustand.runde = '<b>'; }, o => { o.partie.zustand.einheiten[0].typ = 'constructor'; }, o => { o.partie.zustand.karte = 'x'; }, o => { o.partie.zustand.gelaende.pop(); }, o => { o.partie.bot.stufe = 'x'; }])
    assert.throws(() => entpacke(d(f), D, K), /beschädigt/);
});
test('Auch beendete Partien bleiben lesbar', () => {
  const p = neu('abhang'); p.zustand = R.gibAuf(p.zustand, 'A'); p.schritt = 'ende'; assert.equal(mangel(p, D, K), null);
});
test('Dateiliste für den Betrieb ohne Netz passt zum Stand (sonst: node werkzeuge/liste.mjs)', () => {
  assert.equal(readFileSync(new URL('../sw-liste.js', import.meta.url), 'utf8'), inhalt());
});

test('Spielstände mit unmöglichen Werten werden abgelehnt', () => {
  const kaputt = [p => { p.zustand.einheiten[0].x = 999; }, p => { p.zustand.einheiten[1].id = p.zustand.einheiten[0].id; }, p => { p.zustand.phase = 7; }, p => { p.schritt = 'ende'; },
    p => { p.zuege = [null]; }, p => { p.zustand.wracks = [null]; }, p => { p.zustand.wracks = [{ x: -1, y: 0, typ: 'panzer' }]; }, p => { p.zustand.gebaeude[0].y = 99; }, p => { p.zustand.gebaeude.push(null); }, p => { p.zustand.einheiten.push(null); }];
  for (const f of kaputt) { const p = neu('abhang'); assert.equal(mangel(p, D, K), null); f(p); assert.match(mangel(p, D, K) ?? 'angenommen', /beschädigt/, String(f)); }
});
