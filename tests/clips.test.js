import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { clipZu, clipNachMission, mussSpielen } from '../app/clips.js';
import { FILME, MISSIONEN } from '../app/missionen.js';
const E = JSON.parse(readFileSync(new URL('../daten/einheiten.json', import.meta.url)));
const vorher = {
  gebaeude: [{ art: 'zentrum', x: 3, y: 4 }, { art: 'fabrik', x: 1, y: 1 }],
  einheiten: [{ id: 1, typ: 'panzer', seite: 'A' }, { id: 2, typ: 'panzer', seite: 'A', freund: true }, { id: 3, typ: Object.keys(E).find(n => E[n].partei === 'maschinen'), seite: 'B' }],
};
const zu = (e, seite) => clipZu(e, vorher, seite, E);

test('Clips folgen nur eigenen Erfolgen', () => {
  const nimm = { art: 'eingenommen', id: 1, x: 3, y: 4, seite: 'A' };
  assert.equal(zu(nimm, 'A'), 'satelliten'); assert.equal(zu(nimm, null), 'satelliten'); assert.equal(zu(nimm, 'B'), null);
  assert.equal(zu({ ...nimm, x: 1, y: 1 }, 'A'), null);
  const auge = { art: 'satellit', einsatz: 'aufklaerung', seite: 'A', x: 1, y: 1 };
  assert.equal(zu(auge, 'A'), 'satellit_all'); assert.equal(zu(auge, 'B'), null); assert.equal(zu({ ...auge, einsatz: 'orbital' }, 'A'), null);
  for (const s of ['A', 'B', null]) assert.equal(zu({ art: 'einschlag', seite: 'B', x: 1, y: 1, treffer: [] }, s), 'orbitalschlag');
});
test('Legende: nur eigene Menschen und nur der höchste Rang', () => {
  const auf = (id, rang) => ({ art: 'befoerdert', id, rang });
  assert.equal(zu(auf(1, 4), 'A'), 'legende'); assert.equal(zu(auf(1, 3), 'A'), null); assert.equal(zu(auf(1, 4), 'B'), null);
  assert.equal(zu(auf(2, 4), 'A'), null); assert.equal(zu(auf(3, 4), 'B'), null); assert.equal(zu(auf(9, 4), 'A'), null);
});
test('Erobertes Gebiet: genau einmal, nach der Einnahme eines HQ der Maschinen, wo kein eigener Film läuft', () => {
  const L = MISSIONEN.filter(m => clipNachMission(m)); assert.deepEqual(L.map(m => m.datei), ['m4']);
  for (const m of L) { assert.equal(clipNachMission(m), 'gebiet_erobert'); assert.ok(!m.neben && !m.gegner && /feindliche HQ/.test(m.auftrag)); }
  for (const m of MISSIONEN.filter(q => q.clipSieg)) { assert.ok(FILME[m.clipSieg]?.kurz); assert.ok(!m.filmSieg); }
  assert.equal(clipNachMission({ clipSieg: 'gebiet_erobert', filmSieg: 'wecker' }), null);
});
test('Schalter und Gedächtnis', () => {
  assert.equal(mussSpielen('legende', { an: true, gesehen: [] }), true);
  assert.equal(mussSpielen('legende', { an: false, gesehen: [] }), false);
  assert.equal(mussSpielen('legende', { an: true, gesehen: ['legende'] }), false);
});
test('Zu jedem Film gibt es beide Fassungen, Clips bleiben klein (der Orbitalschlag ist eine Filmsequenz von rund 24 s)', () => {
  for (const [n, f] of Object.entries(FILME)) for (const e of ['', '_hoch']) {
    const u = new URL(`../intro/${n}${e}.mp4`, import.meta.url); assert.ok(existsSync(u), `${n}${e}.mp4 fehlt`);
    if (f.kurz) assert.ok(statSync(u).size < (n === 'orbitalschlag' ? 4e6 : 1.6e6), `${n}${e}.mp4 ist zu groß`);
  }
});
