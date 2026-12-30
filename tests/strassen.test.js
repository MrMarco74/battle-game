// Straßennetz: Verbindungen und Verlauf entstehen allein aus den Feldern der Karte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nachbarn } from '../regeln/hex.js';
import { abstandsBild, BREITE, mitte, strassenNetz, strassenZuege, ZUFAHRT } from '../ansicht/strassen.js';

const karte = (g, mehr = {}) => ({ breite: g[0].length, hoehe: g.length, gelaende: g, ...mehr });
const nach = (n, k) => n.get(k).nach.map(v => (v.rand ? 'rand' : v.zu)).sort();
const kanten = n => [...n].flatMap(([a, k]) => k.nach.filter(v => v.zu && a < v.zu).map(v => [a, v.zu]));
/** Zusammenhängende Teile, gerechnet über eine Nachbarfunktion */
const teile = (alle, um) => { const da = new Set(); let t = 0; for (const s of alle) { if (da.has(s)) continue; t++; const L = [s]; da.add(s); while (L.length) for (const q of um(L.pop())) if (!da.has(q)) { da.add(q); L.push(q); } } return t; };
const missionen = readdirSync(new URL('../daten/missionen/', import.meta.url)).map(f => { const k = JSON.parse(readFileSync(new URL('../daten/missionen/' + f, import.meta.url))); return [f.slice(0, -5), { ...k, gebaeude: [...k.gebaeude, ...(k.bunker ?? []), ...(k.zentrum ?? [])] }]; });

test('Verbindungen gelten in geraden und ungeraden Reihen in beide Richtungen', () => {
  // (2,1) liegt halb rechts, darunter passt (2,2) links und (3,2) rechts
  const n = strassenNetz(karte(['EEEEE', 'EEPEE', 'EEPEE', 'EEPEE', 'EEEEE']));
  assert.deepEqual(nach(n, '2,2'), ['2,1', '2,3']); assert.deepEqual(nach(n, '2,1'), ['2,2']);
  const m = strassenNetz(karte(['EEEEE', 'EEPEE', 'EEEPE', 'EEEPE', 'EEEEE'])); assert.deepEqual(nach(m, '3,2'), ['2,1', '3,3']);
  const w = strassenNetz(karte(['EEEEE', 'EEPEE', 'EPEEE', 'EEEEE'])); assert.equal(w.get('1,2').form, 'einzeln', '(1,2) grenzt nicht an (2,1)');
  for (const [, k] of missionen) { const n = strassenNetz(k); for (const [a, b] of kanten(n)) { assert.ok(n.get(b).nach.some(v => v.zu === a)); const q = n.get(a); assert.ok(nachbarn(q.x, q.y).some(p => p + '' === b)); } }
});
test('Gerade, Kurve, Abzweig, Kreuzung und Ende werden erkannt', () => {
  const f = strassenNetz(karte(['EEPEEEE', 'EEPEEEE', 'PPPPPPE', 'EEPEEEE', 'EEPEEEE']));
  assert.equal(f.get('2,2').form, 'kreuzung'); assert.equal(f.get('4,2').form, 'gerade'); assert.equal(f.get('5,2').form, 'ende'); assert.equal(f.get('1,2').form, 'gerade');
  const t = strassenNetz(karte(['EEEEEEE', 'EPPPPPE', 'EEEPEEE', 'EEEPEEE', 'EEEEEEE'])); assert.equal([...t.values()].filter(k => k.form === 'abzweig').length, 1);
  assert.equal(strassenNetz(karte(['EEEEE', 'EPPEE', 'EEEPE', 'EEPEE', 'EEEEE'])).get('3,2').form, 'kurve');
});
test('Dichte Flächen werden ausgedünnt, hängen aber weiter zusammen', () => {
  const g = ['EEEEEEEE', 'EPPPPPPE', 'EPPPPPPE', 'EPPPPPPE', 'EPPPPPPE', 'EEEEEEEE'], n = strassenNetz(karte(g)), K = kanten(n);
  assert.equal(teile(n.keys(), a => n.get(a).nach.filter(v => v.zu).map(v => v.zu)), 1);
  assert.ok(K.length <= n.size * 1.35, `${K.length} Kanten auf ${n.size} Felder`);
  for (const [n, k] of missionen.map(([n, k]) => [n, strassenNetz(k)])) { const da = new Set(kanten(k).map(q => q.join('|'))), hat = (a, b) => da.has(a + '|' + b) || da.has(b + '|' + a);
    for (const [a, q] of k) for (const b of q.nach) for (const c of q.nach) if (b.zu && c.zu && b.zu < c.zu) assert.ok(!hat(b.zu, c.zu), `${n}: Dreieck ${a} ${b.zu} ${c.zu}`); }
});
test('Das Netz trennt nichts, was auf der Karte zusammenhängt, und kein Feld bleibt allein', () => {
  let mit = 0;
  for (const [name, k] of missionen) {
    const n = strassenNetz(k), P = [...n].filter(([, q]) => q.art === 'strasse').map(([a]) => a), S = new Set(P); if (!P.length) continue; mit++;
    const aufKarte = teile(P, a => nachbarn(...a.split(',').map(Number)).map(String).filter(q => S.has(q))), imNetz = teile(P, a => n.get(a).nach.filter(v => S.has(v.zu)).map(v => v.zu));
    assert.equal(imNetz, aufKarte, name); for (const [a, q] of n) assert.ok(q.nach.length, `${name}: ${a} ohne Anschluss`);
    let z = 0; for (const r of k.gelaende) for (const c of r) z += c === 'P'; assert.equal(P.length, z, `${name}: jedes Straßenfeld kommt vor`);
  }
  assert.equal(mit, 10); // sieben ältere Missionen, p5, s1 und t1
});
test('Gebäude und Ziel daneben bekommen eine Zufahrt, andere Felder nicht', () => {
  const g = ['EEEEEEE', 'EPPPPEE', 'EEEEEEE', 'EEEEEEE'], n = strassenNetz(karte(g, { gebaeude: [{ x: 5, y: 1, art: 'hq' }, { x: 3, y: 2, art: 'mine' }, { x: 6, y: 3, art: 'labor' }] }));
  assert.deepEqual(nach(n, '5,1'), ['4,1'], 'das lose Ende führt zum Gebäude'); assert.equal(n.get('3,2').nach.length, 1); assert.ok(!n.has('6,3'), 'nicht benachbart');
  assert.equal(strassenZuege(n).find(z => z.felder.includes('3,2')).breite, ZUFAHRT);
  const ziel = (c, art) => strassenNetz(karte(['EEEEEEE', `EPPP${c}EE`, 'EEEEEEE'], { ziel: { art, x: 4, y: 1 } })).has('4,1');
  assert.ok(ziel('E', 'erreichen')); assert.ok(!ziel('G', 'erreichen'), 'kein Weg ins Gebirge vortäuschen'); assert.ok(!ziel('E', 'halten'));
});
test('Straßen laufen am Kartenrand hinaus, sonst enden sie', () => {
  const n = strassenNetz(karte(['EEPEE', 'EEPEE', 'PPPEE', 'EEEEE'])); assert.ok(nach(n, '2,0').includes('rand')); assert.ok(nach(n, '0,2').includes('rand'));
  assert.deepEqual(n.get('0,2').nach.find(v => v.rand).richtung, [-1, 0]);
  const am = strassenNetz(karte(['PPPEE', 'EEEEE'])); assert.ok(!nach(am, '2,0').includes('rand'), 'neben dem Rand entlang ist kein Ausgang nötig'); assert.ok(nach(am, '0,0').includes('rand'));
  for (const z of strassenZuege(n)) for (const e of [0, -1]) { const f = z.felder.at(e); if (nach(n, f).includes('rand')) { const [x, y] = z.punkte.at(e), [a, b] = mitte(n.get(f).x, n.get(f).y); assert.ok(Math.hypot(x - a, y - b) > 3); } }
});
test('Jede Verbindung liegt auf genau einem Zug, der in seinen Feldern bleibt', () => {
  for (const [name, k] of missionen) {
    const n = strassenNetz(k), Z = strassenZuege(n), da = new Map();
    for (const z of Z) { const F = z.ring ? [...z.felder, z.felder[0]] : z.felder; for (let i = 1; i < F.length; i++) { const s = [F[i - 1], F[i]].sort().join('|'); da.set(s, (da.get(s) ?? 0) + 1); } }
    for (const [a, b] of kanten(n)) assert.equal(da.get([a, b].sort().join('|')), 1, `${name}: ${a} ${b}`); assert.equal(da.size, kanten(n).length);
    for (const z of Z) for (const [x, y] of z.punkte) {
      let nah = null, w = 99; for (let r = -3; r < k.hoehe + 3; r++) for (let c = -3; c < k.breite + 3; c++) { const [a, b] = mitte(c, r), d = Math.hypot(a - x, b - y); if (d < w - 1e-6) { w = d; nah = [c, r]; } }
      const [c, r] = nah; if (c >= 0 && r >= 0 && c < k.breite && r < k.hoehe) assert.ok(n.has(c + ',' + r), `${name}: Straße über ${nah} (${k.gelaende[r][c]})`);
    }
  }
});
test('Geschlossene Ringe und Einzelfelder ergeben auch einen Zug', () => {
  const n = strassenNetz(karte(['EEEEE', 'EPPEE', 'EPEPE', 'EPPEE', 'EEEEE'])), Z = strassenZuege(n); assert.equal(Z.length, 1); assert.ok(Z[0].ring); assert.equal(Z[0].felder.length, 6); assert.deepEqual(Z[0].punkte[0], Z[0].punkte.at(-1));
  assert.equal(strassenZuege(strassenNetz(karte(['EEE', 'EPE', 'EEE'])))[0].punkte.length, 2); assert.equal(strassenNetz(karte(['EEE'])).size, 0);
});
test('Abstandsbild: null in der Mitte der Straße, daneben Gelände', () => {
  const n = strassenNetz(karte(['EEEEE', 'PPPPP', 'EEEEE'])), dichte = 20, b = 180, h = 80, { abstand } = abstandsBild(n, strassenZuege(n), { x0: -.5, z0: -.5, b, h, dichte });
  const an = (x, z) => abstand[Math.floor((z + .5) * dichte) * b + Math.floor((x + .5) * dichte)]; const [x, z] = mitte(2, 1);
  assert.ok(an(x, z) < .06); assert.ok(an(x, z + .28) < BREITE); assert.ok(an(x, z + .45) > BREITE); assert.equal(an(x, z + 1.4), 1);
});
