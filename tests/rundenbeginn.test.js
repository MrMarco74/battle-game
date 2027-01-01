// Wechselnder Rundenbeginn in freien Partien: Reihenfolge, Spielstände und Wirkungen, die über mehrere Phasen gehen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { macheRegeln } from '../regeln/regeln.js';
import { mangel, packe, entpacke } from '../app/staende.js';
import { regelstand } from '../app/fern.js';
globalThis.crypto ??= webcrypto; // Node 18 kennt crypto nicht als Globale, Browser schon
const ort = p => new URL('../daten/' + p, import.meta.url), lies = p => JSON.parse(readFileSync(ort(p)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D);
const FREI = ['taeler', 'senke', 'inselmeer'], KARTEN = [...FREI, 'abhang', 'kronwerk'];
const karte = k => lies(`karten/${k}.json`), geh = (z, zuege = [], angriffe = []) => R.loeseAuf(z, zuege, angriffe), weiter = (z, n) => { while (n--) z = geh(z).zustand; return z; };
const partie = (z, mehr = {}) => ({ bot: null, zustand: z, schritt: 'zug', zuege: [], angriffe: [], letzte: null, ...mehr });
const folge = (z, n = 8) => { let s = ''; for (let i = 0; i < n; i++) { s += R.ziehende(z); z = geh(z).zustand; } return s; };

test('Nur Täler, Senke und Inselmeer wechseln den Beginn von selbst', () => {
  for (const k of FREI) assert.equal(folge(R.neuePartie(karte(k), k)), 'ABBAABBA', k);
  for (const k of ['abhang', 'kronwerk']) { const z = R.neuePartie(karte(k), k); assert.ok(!('beginn' in z), k); assert.equal(folge(z), 'ABABABAB', k); }
  for (const m of readdirSync(ort('missionen/')).filter(f => f.endsWith('.json'))) assert.ok(!('beginn' in lies('missionen/' + m)), m);
  assert.ok(!('beginn' in R.neuePartie(karte('taeler'), 'taeler', { beginn: 'A' })), 'Lässt sich abschalten');
});
test('Jede Seite bewegt und greift je Runde genau einmal an, erste und wieder passen dazu', () => {
  let z = R.neuePartie(karte('taeler'), 'taeler'), davor = null;
  for (let r = 1; r <= 5; r++) {
    assert.equal(R.erste(z), r % 2 ? 'A' : 'B'); const zwei = [];
    for (const phase of [1, 2]) { assert.deepEqual([z.runde, z.phase], [r, phase]); const s = R.ziehende(z); assert.notEqual(s, R.angreifende(z)); assert.equal(R.wieder(z), s === davor); zwei.push(davor = s); z = geh(z).zustand; }
    assert.deepEqual(zwei.sort(), ['A', 'B']);
  }
  let a = R.neuePartie(karte('abhang'), 'abhang'); for (let i = 0; i < 6; i++) { assert.equal(R.wieder(a), false); a = geh(a).zustand; }
});
test('Ertrag kommt für beide Seiten gleich oft', () => {
  const z = R.neuePartie(karte('taeler'), 'taeler'), e = weiter(z, 8);
  assert.equal(e.material.A - z.material.A, e.material.B - z.material.B); assert.ok(e.material.A > z.material.A);
});
test('Bauen: In Runde 2 baut in der ersten Phase B, in der zweiten A', () => {
  for (const [n, s, typ] of [[2, 'B', 'roboter'], [3, 'A', 'infanterie']]) {
    const z = weiter(R.neuePartie(karte('taeler'), 'taeler'), n), t = D.einheiten[typ] ? typ : R.baubar(s, z)[0], f = z.gebaeude.find(g => g.art === 'fabrik' && g.seite === s), er = z.gebaeude.find(g => g.art === 'fabrik' && g.seite && g.seite !== s);
    assert.equal(z.runde, 2); assert.equal(R.ziehende(z), s);
    z.einheiten = z.einheiten.filter(u => !(u.x === f.x && u.y === f.y)); z.material = { A: 2000, B: 2000 };
    const r = geh(z, [{ art: 'bauen', typ: t, x: f.x, y: f.y }]), e = r.ereignisse.find(q => q.art === 'gebaut');
    assert.ok(e, s + ' baut'); assert.equal(R.einheit(r.zustand, e.id).seite, s);
    assert.throws(() => geh(z, [{ art: 'bauen', typ: t, x: er.x, y: er.y }]), 'In der fremden Fabrik geht es nicht');
  }
});

test('Spielstände: alte ohne Beginn spielen mit A zuerst weiter, neue gehen, Unsinn nicht', () => {
  for (const k of FREI) {
    const alt = R.neuePartie(karte(k), k, { beginn: 'A' }), p = partie(alt, { bot: { seite: 'B', stufe: 'mittel', saat: 7 } });
    assert.ok(!('beginn' in alt)); const geladen = entpacke(packe(p, 'alt'), D, KARTEN).partie; assert.deepEqual(geladen, p); assert.equal(folge(geladen.zustand), 'ABABABAB');
    const neu = partie(weiter(R.neuePartie(karte(k), k), 2)); assert.deepEqual(entpacke(packe(neu, 'neu'), D, KARTEN).partie, neu); assert.equal(folge(neu.zustand), 'BAABBAAB');
  }
  for (const b of ['A ', 'x', 1, true, null, {}, ['wechsel']]) { const p = partie(R.neuePartie(karte('taeler'), 'taeler')); p.zustand.beginn = b; assert.match(mangel(p, D, KARTEN) ?? 'angenommen', /beschädigt/, String(b)); }
});
test('Weitergabe am gemeinsamen Gerät gibt es nur zu zweit am Rundenwechsel mit wechselndem Beginn', () => {
  const z = R.neuePartie(karte('taeler'), 'taeler'), w = (n, mehr = {}, q = z) => mangel(partie(weiter(q, n), { schritt: 'weitergabe', ...mehr }), D, KARTEN);
  assert.equal(w(2), null); assert.equal(w(4), null);
  assert.ok(w(0)); assert.ok(w(1)); assert.ok(w(3)); assert.ok(w(2, { bot: { seite: 'B', stufe: 'mittel', saat: 7 } })); assert.ok(w(2, { fern: {} }));
  assert.ok(w(2, {}, R.neuePartie(karte('abhang'), 'abhang')));
});
test('Fernpartie: Der Regelstand unterscheidet Karten mit und ohne wechselnden Beginn', async () => {
  const k = karte('taeler'), { beginn, ...alt } = k; assert.equal(beginn, 'wechsel'); assert.notEqual(await regelstand(D, k), await regelstand(D, alt));
});

// ---- Wirkungen über mehrere Phasen: offenes Feld, Nebel an ----
let id;
const e = (typ, seite, x, y, mehr = {}) => ({ id: id++, typ, seite, x, y, lp: 100, ep: 0, gefahren: false, in: null, seit: 0, abschuesse: 0, kann: [], ...mehr });
/** Feld in der gewünschten Runde und Phase. Das Zentrum gehört der ziehenden Seite. */
function feld(beginn, runde, phase, einheiten, mehr = {}) {
  id = 1;
  const k = { breite: 14, hoehe: 14, material: 300, gelaende: Array(14).fill('E'.repeat(14)), zentrum: [{ x: 2, y: 2 }], einheiten: [], gebaeude: [{ art: 'fabrik', seite: 'A', x: 0, y: 13 }, { art: 'fabrik', seite: 'B', x: 13, y: 0 }] };
  const z = Object.assign(R.neuePartie(k, 'taeler', { nebel: true, ausbau: true, beginn }), { runde, phase }); const s = R.ziehende(z);
  z.gebaeude.find(g => g.art === 'zentrum').seite = s; z.einheiten = einheiten(s, s === 'A' ? 'B' : 'A'); z.naechsteId = 100;
  return Object.assign(z, mehr);
}
const LAGEN = [['A', 3, 1], ['A', 3, 2], ['wechsel', 3, 1], ['wechsel', 3, 2], ['wechsel', 4, 1], ['wechsel', 4, 2]];
/** Zählt über sechs Phasen, wie oft die Bedingung gilt, wenn seite bewegt und wenn sie angreift. */
function zaehle(z, seite, gilt) { const n = { bewegt: 0, greift: 0 }; for (let i = 0; i < 6; i++) { if (gilt(z)) n[R.ziehende(z) === seite ? 'bewegt' : 'greift']++; z = geh(z).zustand; } return n; }

test('Aufklärung und Störung gelten in jeder Lage für genau einen Zug und einen Angriff', () => {
  for (const [b, r, ph] of LAGEN) for (const einsatz of ['aufklaerung', 'stoerung']) {
    let z = feld(b, r, ph, (s, g) => [e('kundschafter', s, 12, 12), e('spinne', g, 7, 7)]); const s = R.ziehende(z), g = s === 'A' ? 'B' : 'A';
    z = geh(z, [{ art: 'satellit', einsatz, x: 7, y: 7 }]).zustand;
    assert.deepEqual(zaehle(z, s, q => (einsatz === 'stoerung' ? R.gestoert(q, g, 7, 7) : R.unterAuge(q, s, 7, 7))), { bewegt: 1, greift: 1 }, `${einsatz} ${b} ${r}/${ph}`);
    assert.equal(mangel(partie(weiter(z, 1)), D, KARTEN), null, 'Auch ein ruhendes Signal lässt sich speichern');
  }
  const p = partie(geh(feld('A', 3, 1, s => [e('kundschafter', s, 12, 12), e('spinne', 'B', 7, 7)]), [{ art: 'satellit', einsatz: 'aufklaerung', x: 7, y: 7 }]).zustand);
  p.zustand.signale[0].ruht = true; assert.match(mangel(p, D, KARTEN) ?? 'angenommen', /beschädigt/, 'Ohne Wechsel ruht nichts');
});
test('Orbitalschlag schlägt in jeder Lage ein, sobald danach beide Seiten einmal bewegt haben', () => {
  for (const [b, r, ph] of LAGEN) {
    let z = feld(b, r, ph, (s, g) => [e('kundschafter', s, 12, 12), e('panzer', g, 7, 7)], { orbital: { A: 1, B: 1 } });
    z = geh(z, [{ art: 'satellit', einsatz: 'orbital', x: 7, y: 7 }]).zustand; const n = new Set(); let r2;
    do { assert.ok(n.size < 2, `${b} ${r}/${ph}: zu spät`); assert.ok(R.imSchlag(z, 7, 7), 'Bis dahin bleibt er angekündigt'); r2 = geh(z); n.add(R.ziehende(z)); z = r2.zustand; } while (!r2.ereignisse.some(q => q.art === 'einschlag') && z.runde < 9);
    assert.equal(n.size, 2, `${b} ${r}/${ph}: zu früh`); assert.equal(R.einheit(z, 2), undefined); assert.equal(z.signale.length, 0);
  }
});
test('Moralschock trifft in jeder Lage genau einen eigenen Angriff, gleich welche Seite ihn hat', () => {
  for (const [b, r, ph] of LAGEN) for (const wen of ['ziehende', 'angreifende']) {
    // Der Landkreuzer der ziehenden Seite fällt im Kampf, der der angreifenden durch einen angekündigten Schlag.
    const opfer = z => (wen === 'ziehende' ? R.ziehende(z) : R.angreifende(z));
    const z = feld(b, r, ph, (s, g) => (wen === 'ziehende' ? [e('landkreuzer', s, 4, 4, { lp: 1 }), e('panzer', g, 4, 5), e('panzer', s, 5, 4)] : [e('landkreuzer', g, 4, 4, { lp: 1 }), e('panzer', s, 12, 12), e('panzer', g, 6, 4)])), s = opfer(z);
    if (wen === 'angreifende') Object.assign(z, { orbital: { A: 0, B: 0 }, signale: [{ art: 'orbital', seite: R.ziehende(z), x: 3, y: 4, rest: 1 }] });
    const q = geh(z, [], wen === 'ziehende' ? [{ id: 2, ziel: 1 }] : []), m = q.ereignisse.find(v => v.art === 'moralschock');
    assert.equal(m?.seite, s, `${wen} ${b} ${r}/${ph}`); assert.ok(R.einheit(q.zustand, 3).schock);
    assert.equal(zaehle(q.zustand, s, v => R.einheit(v, 3)?.schock).greift, 1, `${wen} ${b} ${r}/${ph}`);
  }
});
test('Wer im Nebel schießt, bleibt sichtbar, bis der Gegner einmal angreifen konnte', () => {
  for (const [b, r, ph] of LAGEN) {
    let z = feld(b, r, ph, (s, g) => [e('panzer', g, 7, 7), e('panzer', s, 7, 8)]); const schuetze = R.angreifende(z), er = R.ziehende(z);
    z = geh(z, [], [{ id: 1, ziel: 2 }]).zustand; assert.ok(R.einheit(z, 1).blitz, `${b} ${r}/${ph}`); R.einheit(z, 2).y = 1; // außer Reichweite, sonst lauert der Schütze weiter
    assert.equal(zaehle(z, er, q => R.einheit(q, 1).blitz).greift, 1, `${b} ${r}/${ph} ${schuetze}`);
  }
});
