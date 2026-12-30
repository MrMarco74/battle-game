// Kontrollzentrum und Satelliten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { mangel } from '../app/staende.js';
import { macheBot } from '../regeln/bot.js';
import { abstand } from '../regeln/hex.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), bot = macheBot(D, R);
let id;
const e = (typ, seite, x, y, mehr = {}) => ({ id: id++, typ, seite, x, y, lp: 100, ep: 0, gefahren: false, in: null, seit: 0, abschuesse: 0, kann: [], ...mehr });
/** Offenes Feld 14 x 14, Zentrum bei (2,2), beide Seiten haben eine ferne Fabrik. */
function feld(einheiten, { nebel = true, haelt = 'A', ...mehr } = {}) {
  id = 1;
  const karte = { breite: 14, hoehe: 14, material: 300, gelaende: Array(14).fill('E'.repeat(14)), zentrum: [{ x: 2, y: 2 }], einheiten: [],
    gebaeude: [{ art: 'fabrik', seite: 'A', x: 0, y: 13 }, { art: 'fabrik', seite: 'B', x: 13, y: 0 }] };
  const z = R.neuePartie(karte, 'taeler', { nebel, ausbau: true });
  z.gebaeude.find(g => g.art === 'zentrum').seite = haelt;
  z.einheiten = einheiten.map(f => f()); z.naechsteId = 100;
  return Object.assign(z, mehr);
}
const sat = (einsatz, mehr = {}) => ({ art: 'satellit', einsatz, ...mehr });
const zug = (z, zuege = [], angriffe = []) => R.loeseAuf(z, zuege, angriffe).zustand;
const ids = (z, s) => R.sicht(z, s).einheiten.map(u => u.id);

test('Ohne Stellungen gibt es kein Zentrum und keine Satelliten', () => {
  for (const k of ['taeler', 'senke']) {
    const karte = lies(`karten/${k}.json`), ohne = R.neuePartie(karte, k), mit = R.neuePartie(karte, k, { ausbau: true });
    assert.equal(ohne.satellit, undefined); assert.equal(ohne.signale, undefined); assert.ok(!ohne.gebaeude.some(g => g.art === 'zentrum'));
    assert.equal(mit.gebaeude.filter(g => g.art === 'zentrum' && g.seite === null).length, 1); assert.equal(R.einsaetze(mit), null);
    const g = karte.zentrum[0]; assert.equal(mit.gebaeude.filter(q => q.x === g.x && q.y === g.y).length, 1);
  }
});
test('Einsatz nur mit eigenem Zentrum, einmal je Zug und danach drei Runden Pause', () => {
  const E = [() => e('panzer', 'A', 5, 12), () => e('roboter', 'B', 9, 1)];
  for (const haelt of [null, 'B']) assert.throws(() => zug(feld(E, { haelt }), [sat('material')]));
  let z = feld(E);
  assert.throws(() => zug(z, [sat('material'), sat('material')]));
  assert.throws(() => zug(z, [sat('laser')])); assert.throws(() => zug(z, [sat('toString')])); assert.throws(() => zug(z, [sat('aufklaerung', { x: 14, y: 2 })])); assert.throws(() => zug(z, [sat('aufklaerung')]));
  const ohne = zug(z).material.A; z = zug(z, [sat('material')]); assert.equal(z.material.A, ohne + 150);
  const bereit = []; for (let i = 0; i < 6; i++) { if (z.phase === 1) bereit.push([z.runde, Boolean(R.einsaetze(z))]); z = zug(z); }
  assert.deepEqual(bereit, [[2, false], [3, false], [4, true]]);
});
test('Nach der Einnahme antworten die Satelliten eine Runde später, dem Vorbesitzer gar nicht mehr', () => {
  let z = feld([() => e('kundschafter', 'A', 2, 3), () => e('roboter', 'B', 9, 1)], { haelt: 'B' });
  z = zug(z, [{ art: 'zug', id: 1, x: 2, y: 2 }]); assert.equal(z.gebaeude.find(g => g.art === 'zentrum').seite, 'A'); assert.equal(z.satellit.A, 2);
  assert.equal(R.einsaetze(z), null, 'B ist am Zug und hat es verloren'); z = zug(z); assert.ok(R.einsaetze(z));
});
test('Verlieren und Zurückholen verkürzt die Pause nicht', () => {
  let z = feld([() => e('kundschafter', 'A', 2, 3), () => e('roboter', 'B', 9, 1)], { haelt: 'B' }); z.satellit.A = 4;
  assert.equal(zug(z, [{ art: 'zug', id: 1, x: 2, y: 2 }]).satellit.A, 4);
});
test('Aufklärung zeigt Gegner und Minen, auch im Wald, nur der eigenen Seite und bis zum Ende des nächsten eigenen Zuges', () => {
  let z = feld([() => e('haubitze', 'A', 8, 11), () => e('roboter', 'B', 8, 5), () => e('spinne', 'B', 8, 1)]);
  z.gelaende[5] = 'EEEEEEEEWEEEEE'; z.minen = [{ x: 9, y: 5, seite: 'B' }, { x: 13, y: 9, seite: 'B' }];
  assert.deepEqual(ids(z, 'A'), [1]); assert.equal(R.sicht(z, 'A').minen.length, 0);
  z = zug(z, [sat('aufklaerung', { x: 8, y: 6 })]);
  assert.deepEqual(ids(z, 'A'), [1, 2]); assert.deepEqual(R.sicht(z, 'A').minen, [{ x: 9, y: 5, seite: 'B' }]);
  assert.deepEqual(R.ziele(R.sicht(z, 'A'), 1).map(q => q.id), [2], 'Die Haubitze darf auf das Aufgedeckte schießen');
  assert.equal(R.sicht(z, 'B').signale.length, 0, 'Der Gegner erfährt nichts davon'); assert.equal(R.sicht(z, 'B').satellit.A, 0);
  const n = R.loeseAuf(z, [], [{ id: 1, ziel: 2 }]); assert.ok(n.ereignisse.some(q => q.art === 'angriff' && q.id === 1)); z = n.zustand;
  assert.ok(ids(z, 'A').includes(2)); z = zug(z); z.einheiten.forEach(u => delete u.blitz); assert.ok(!ids(z, 'A').includes(2)); assert.equal(z.signale.length, 0);
});
test('Störung nimmt dem Gegner die Sicht im Gebiet, nicht außerhalb und nicht der eigenen Seite', () => {
  let z = feld([() => e('kundschafter', 'A', 8, 8), () => e('spinne', 'B', 8, 5), () => e('spinne', 'B', 0, 4), () => e('kundschafter', 'A', 0, 7)]);
  assert.deepEqual(ids(z, 'B'), [1, 2, 3, 4]); z = zug(z, [sat('stoerung', { x: 8, y: 6 })]);
  assert.deepEqual(ids(z, 'B'), [2, 3, 4]); assert.deepEqual(ids(z, 'A'), [1, 2, 3, 4]); assert.equal(R.sicht(z, 'B').signale.length, 1, 'Eine Störung spürt man');
  z = zug(zug(z)); assert.deepEqual(ids(z, 'B'), [1, 2, 3, 4]);
  assert.throws(() => zug(feld([() => e('panzer', 'A', 5, 12), () => e('roboter', 'B', 9, 1)], { nebel: false }), [sat('stoerung', { x: 5, y: 5 })]), 'Ohne Nebel gibt es nichts zu stören');
});
test('Kapsel repariert höchstens bis 100, nie Flieger, und ist mit der Einheit verloren', () => {
  const E = [() => e('panzer', 'A', 5, 12, { lp: 30 }), () => e('panzer', 'A', 9, 12, { lp: 80 }), () => e('hubschrauber', 'A', 1, 12, { lp: 10 }), () => e('roboter', 'B', 9, 1)];
  const z = feld(E); assert.deepEqual(R.einsaetze(z).kapsel, [1, 2]);
  assert.equal(R.einheit(zug(z, [sat('kapsel', { id: 1 })]), 1).lp, 80); assert.equal(R.einheit(zug(z, [sat('kapsel', { id: 2 }), { art: 'zug', id: 2, x: 9, y: 11 }]), 2).lp, 100);
  for (const falsch of [3, 4, 99]) assert.throws(() => zug(z, [sat('kapsel', { id: falsch })]));
  const t = feld([() => e('kundschafter', 'A', 5, 12, { lp: 1 }), () => e('roboter', 'B', 5, 11)]), n = R.loeseAuf(t, [sat('kapsel', { id: 1 })], [{ id: 2, ziel: 1 }]);
  assert.equal(R.einheit(n.zustand, 1), undefined); assert.equal(n.zustand.satellit.A, 4);
});
test('Die Wiedergabe verrät dem Gegner weder Aufklärung noch Material, nur Störung und sichtbare Kapseln', () => {
  const E = [() => e('panzer', 'A', 5, 12, { lp: 30 }), () => e('panzer', 'A', 9, 3, { lp: 30 }), () => e('roboter', 'B', 9, 1)];
  const sieht = (b, s) => { const z = feld(E), n = R.loeseAuf(z, [b], []); return R.wahrnehmung(z, n.zustand, n.ereignisse, s).ereignisse.filter(q => q.art === 'satellit').length; };
  for (const [b, B] of [[sat('aufklaerung', { x: 9, y: 2 }), 0], [sat('material'), 0], [sat('stoerung', { x: 9, y: 2 }), 1], [sat('kapsel', { id: 1 }), 0], [sat('kapsel', { id: 2 }), 1]]) { assert.equal(sieht(b, 'A'), 1); assert.equal(sieht(b, 'B'), B, b.einsatz); }
});
test('Spielstände mit Satelliten werden geprüft', () => {
  const p = f => { const z = R.neuePartie(lies('karten/taeler.json'), 'taeler', { ausbau: true, nebel: true }); z.signale.push({ art: 'stoerung', seite: 'A', x: 3, y: 3, rest: 2 }); f?.(z); return mangel({ zustand: z, schritt: 'zug', zuege: [], angriffe: [], bot: null }, D, ['taeler']); };
  assert.equal(p(), null);
  for (const f of [z => { delete z.satellit; }, z => { z.satellit.A = 'x'; }, z => { z.signale[0].art = 'laser'; }, z => { z.signale[0].rest = null; }, z => { z.signale = null; }]) assert.notEqual(p(f), null, String(f));
});
test('Gebiet reicht genau drei Felder weit', () => {
  const z = zug(feld([() => e('kundschafter', 'A', 0, 11), () => e('roboter', 'B', 11, 6), () => e('roboter', 'B', 12, 6)]), [sat('aufklaerung', { x: 8, y: 6 })]);
  assert.deepEqual(ids(z, 'A'), [1, 2]);
});
test('Störung blendet auch Gebäude', () => {
  const z = feld([() => e('kundschafter', 'A', 13, 2), () => e('spinne', 'B', 0, 4)]);
  assert.deepEqual(ids(z, 'B'), [1, 2]); assert.deepEqual(ids(zug(z, [sat('stoerung', { x: 12, y: 2 })]), 'B'), [2]);
});
test('Wer in ein Fahrzeug steigt, bekommt die Kapsel nicht mehr', () => {
  const z = feld([() => e('kundschafter', 'A', 5, 12, { lp: 40 }), () => e('depot', 'A', 6, 12), () => e('roboter', 'B', 9, 1)]);
  const n = R.loeseAuf(z, [sat('kapsel', { id: 1 }), { art: 'zug', id: 1, x: 6, y: 12 }], []);
  assert.equal(R.einheit(n.zustand, 1).in, 2); assert.equal(n.ereignisse.find(q => q.art === 'satellit').plus, 0);
});
test('Orbitalschlag aus einem älteren Spielstand (ohne waffe): einmal, für beide angekündigt, trifft nach dem nächsten eigenen Kampf auch Eigene und Bunker', () => {
  const karte = JSON.parse(readFileSync(new URL('../daten/missionen/d1.json', import.meta.url)));
  karte.ziel = undefined; karte.wellen = undefined; karte.zentrum = karte.zentrum.map(g => ({ ...g, seite: 'A' }));
  const setz = (typ, seite, x, y) => ({ typ, seite, x, y });
  karte.einheiten = [setz('panzer', 'A', 6, 10), setz('kundschafter', 'A', 5, 18), setz('greifer', 'B', 5, 6), setz('roboter', 'B', 6, 7), setz('geschuetz', 'B', 6, 4), setz('drohne', 'B', 7, 6), setz('jaeger', 'B', 6, 0)];
  let z = R.neuePartie(karte, 'd1'); z.satellit.A = 1; const ziel = { x: 6, y: 6 };
  const befehl = { art: 'satellit', einsatz: 'orbital', ...ziel };
  assert.ok(R.einsaetze(z).orbital); assert.throws(() => R.loeseAuf(z, [{ art: 'satellit', einsatz: 'orbital', x: 99, y: 0 }], []));
  const a = R.loeseAuf(z, [befehl], []); z = a.zustand; { const q = z.signale.find(v => v.art === 'orbital'); delete q.waffe; delete q.richtung; } // So stand es bis Dezember 2026 im Spielstand
  assert.equal(z.orbital.A, 0); assert.ok(!a.ereignisse.some(e => e.art === 'einschlag')); assert.equal(R.imSchlag(z, 6, 6), 100); assert.equal(R.imSchlag(z, 6, 4), 50); assert.equal(R.imSchlag(z, 6, 3), 0);
  assert.ok(R.sicht(z, 'B').signale.some(q => q.art === 'orbital')); assert.ok(R.wahrnehmung(R.neuePartie(karte, 'd1'), z, a.ereignisse, 'B').ereignisse.some(e => e.einsatz === 'orbital'));
  const b = R.loeseAuf(z, [], []); z = b.zustand; assert.ok(!b.ereignisse.some(e => e.art === 'einschlag')); assert.equal(R.einsaetze(z)?.orbital, undefined);
  const eigener = z.einheiten.find(u => u.typ === 'panzer'); Object.assign(eigener, { x: 6, y: 8 }); z.sperren = z.sperren.filter(q => q.x !== 6 || q.y !== 8); assert.ok(z.minen.length && z.sperren.length);
  const vor = z, c = R.loeseAuf(z, [], []); z = c.zustand; const e = c.ereignisse.find(q => q.art === 'einschlag'); assert.ok(e); assert.deepEqual(Object.keys(e), ['art', 'seite', 'x', 'y', 'treffer']); assert.deepEqual(z.gelaende, vor.gelaende); assert.equal(z.narben, undefined);
  const typen = z.einheiten.map(u => u.typ); for (const t of ['greifer', 'roboter']) assert.ok(!typen.includes(t), t); for (const t of ['geschuetz', 'drohne', 'jaeger', 'panzer']) assert.ok(typen.includes(t), t);
  assert.ok(z.einheiten.find(u => u.typ === 'drohne').lp === 100 && z.einheiten.find(u => u.typ === 'geschuetz').lp <= 50); assert.ok(z.einheiten.find(u => u.typ === 'panzer').lp <= 50);
  assert.ok(z.gebaeude.some(g => g.art === 'bunker' && g.x === 5)); for (const q of [...z.minen, ...z.sperren]) assert.ok(abstand(q.x, q.y, 6, 6) > 2);
  for (const s of ['A', 'B']) assert.ok(R.wahrnehmung(vor, c.zustand, c.ereignisse, s).ereignisse.some(q => q.art === 'einschlag')); assert.equal(R.imSchlag(z, 6, 6), 0);
});
test('Orbitalschlag: Der Computer räumt das angekündigte Gebiet', () => {
  const karte = JSON.parse(readFileSync(new URL('../daten/missionen/d1.json', import.meta.url))); karte.wellen = undefined;
  karte.einheiten = [{ typ: 'panzer', seite: 'A', x: 6, y: 16 }, { typ: 'kundschafter', seite: 'A', x: 5, y: 18 }, { typ: 'jaeger', seite: 'B', x: 6, y: 4 }, { typ: 'roboter', seite: 'B', x: 7, y: 3 }];
  let z = R.neuePartie(karte, 'd1'); z = R.loeseAuf(z, [], []).zustand; z.signale.push({ art: 'orbital', seite: 'A', x: 6, y: 3, rest: 1 });
  z = R.loeseAuf(z, bot.planeZug(R.sicht(z, 'B'), 'mittel', 1), []).zustand; for (const u of z.einheiten.filter(v => v.seite === 'B')) assert.equal(u.typ === 'jaeger' ? R.imSchlag(z, u.x, u.y) : 0, 0, u.typ);
});
test('Orbitalschlag: Wer in einem Transporter sitzt, bleibt verschont, und der Gegner erfährt den Vorrat nicht', () => {
  const z = feld([() => e('depot', 'A', 10, 10), () => e('kundschafter', 'A', 6, 6, { in: 1 }), () => e('panzer', 'B', 12, 2)], { orbital: { A: 1, B: 1 } });
  assert.equal(R.sicht(z, 'A').orbital.A, 1); assert.equal(R.sicht(z, 'A').orbital.B, 0); assert.equal(R.sicht(z, 'B').orbital.A, 0);
  z.signale.push({ art: 'orbital', seite: 'A', x: 6, y: 6, rest: 1 });
  assert.equal(zug(z).einheiten.find(u => u.id === 2)?.lp, 100);
});
test('Orbitalschlag: Ein Spielstand mit unbrauchbarem Vorrat wird abgelehnt', () => {
  const z0 = R.neuePartie(lies('missionen/d1.json'), 'd1');
  assert.ok(Number.isInteger(z0.orbital.A) && Number.isInteger(z0.orbital.B));
  const urteil = z => mangel({ zustand: z, schritt: 'zug', zuege: [], angriffe: [], bot: null }, D, ['d1']);
  assert.equal(urteil(z0), null);
  assert.ok(urteil({ ...z0, orbital: { A: 'viele', B: 0 } })); assert.ok(urteil({ ...z0, orbital: { A: 1 } }));
});
test('Orbitalschlag: Der Computer hebt ihn auf, bis er sich lohnt, und schont die Eigenen', () => {
  const plan = mehr => { const z = feld([() => e('roboter', 'A', 0, 12), ...mehr], { nebel: false, orbital: { A: 1, B: 0 }, partei: { A: 'maschinen', B: 'menschen' } }); z.gebaeude.push({ art: 'hq', seite: 'A', x: 0, y: 11 }, { art: 'hq', seite: 'B', x: 13, y: 2 }); return bot.planeZug(z, 'mittel', 1).find(b => b.einsatz === 'orbital'); };
  const gegner = [[7, 6], [6, 6], [8, 6], [7, 7], [7, 5]].map(([x, y]) => () => e('geschuetz', 'B', x, y));
  assert.equal(plan(gegner.slice(0, 1)), undefined, 'einer lohnt nicht'); assert.ok(plan(gegner), 'fünf lohnen');
  const eigene = [[6, 5], [6, 7], [8, 5], [8, 7], [5, 6]].map(([x, y]) => () => e('haubitze', 'A', x, y, { gefahren: true }));
  assert.equal(plan([...gegner, ...eigene]), undefined, 'nicht auf die eigenen Leute');
});
test('Orbitalschlag: Erst die Ankündigung bringt den Computer dazu, das Feld zu meiden', () => {
  const karte = lies('missionen/d1.json'), setz = (typ, seite, x, y) => ({ typ, seite, x, y }); karte.wellen = undefined;
  karte.einheiten = [setz('panzer', 'A', 6, 16), setz('geschuetz', 'B', 7, 4), setz('abwehr', 'B', 7, 5)];
  const ohne = R.loeseAuf(R.neuePartie(karte, 'd1'), [], []).zustand, mit = structuredClone(ohne); mit.signale.push({ art: 'orbital', seite: 'A', x: 6, y: 4, rest: 1 });
  const gefahr = z => { const n = zug(z, bot.planeZug(R.sicht(z, 'B'), 'mittel', 1)); return n.einheiten.filter(u => u.seite === 'B').reduce((m, u) => m + R.imSchlag(mit, u.x, u.y), 0); };
  assert.ok(gefahr(ohne) > 0); assert.equal(gefahr(mit), 0);
});
test('Kapsel: Scheitert das Aussteigen im Nebel an einem verborgenen Gegner, geht die Runde trotzdem weiter', () => {
  const z = feld([() => e('depot', 'A', 3, 4), () => e('kundschafter', 'A', 3, 4, { lp: 40, in: 1 }), () => e('spinne', 'B', 11, 4), () => e('spinne', 'B', 11, 1)]);
  const [T1, K, G] = z.einheiten, q = { art: 'zug', id: T1.id, x: 7, y: 4 }, plan = R.planung(z); plan.befiehl(q);
  let geprueft = 0;
  for (const a of R.aussteigen(plan.zustand, K.id)) {
    const v = structuredClone(z); Object.assign(R.einheit(v, G.id), a); if (R.sieht(v, 'A', R.einheit(v, G.id))) continue;
    const r = R.loeseAuf(v, [q, { art: 'aussteigen', id: K.id, ...a }, sat('kapsel', { id: K.id })], []);
    if (R.einheit(r.zustand, K.id)?.in === null) continue;
    geprueft++; assert.equal(R.einheit(r.zustand, K.id)?.lp ?? 40, 40);
    assert.ok(r.ereignisse.some(x => x.art === 'satellit' && x.einsatz === 'kapsel' && !x.plus));
  }
  assert.ok(geprueft);
});
