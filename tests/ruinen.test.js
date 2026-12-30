// Große Ruinen: Bauplan, Bauteile und Sicht. Die Ansicht selbst prüft der Browser, hier steht die Rechnung dahinter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ruinenPlan, bauteile, ecken, ersetzt, stadtteile, verdeckt, SCHNITT } from '../ansicht/ruinen.js';
import { mitte } from '../ansicht/strassen.js';

const ORDNER = new URL('../daten/missionen/', import.meta.url);
const karten = readdirSync(ORDNER).filter(n => n.endsWith('.json')).map(n => [n.slice(0, -5), JSON.parse(readFileSync(new URL(n, ORDNER)))]).filter(([, k]) => k.gelaende);
const karte = n => karten.find(k => k[0] === n)[1];
/** Abstand über den Rand eines Sechsecks hinaus, innen negativ oder null */
const ueber = ([x, z], f) => { const [a, b] = mitte(...f), X = Math.abs(x - a), Z = Math.abs(z - b); return Math.max(X - Math.sqrt(3) / 2, X * .5 + Z * Math.sqrt(3) / 2 - Math.sqrt(3) / 2); };
const alle = karten.flatMap(([n, k]) => ruinenPlan(k).map(p => [n, k, p]));
// Dazu kleine Orte in allen Formen, damit jedes Gebäude auf jedem Bauplatz vorkommt, den es haben darf
const gezeigt = new Set(alle.map(([, , p]) => p.art + p.platz + p.richtung.toFixed(1)));
for (let s = 0; s < 1500; s++) {
  const w = (a, b) => { const h = Math.sin(a * 12.9 + b * 78.2 + s * 3.7) * 43758.5; return h - Math.floor(h); };
  const k = { breite: 9, hoehe: 9, gelaende: Array.from({ length: 9 }, (_, y) => Array.from({ length: 9 }, (_, x) => (w(x, y) < .2 + (s % 5) * .15 ? 'R' : 'P')).join('')), gebaeude: [{ art: 'fabrik', x: s % 9, y: 0 }] };
  for (const p of ruinenPlan(k)) { const n = p.art + p.platz + p.richtung.toFixed(1); if (!gezeigt.has(n) || s % 100 === 0) { gezeigt.add(n); alle.push(['Ort ' + s, k, p]); } }
}

test('gleiche Karte, gleicher Plan, auch ohne die Karte zu verändern', () => {
  for (const [n, k] of karten) { const vor = JSON.stringify(k), a = ruinenPlan(k); assert.deepEqual(ruinenPlan(JSON.parse(vor)), a, n); assert.equal(JSON.stringify(k), vor); assert.deepEqual(a.map(bauteile), a.map(bauteile)); }
});

test('Einheiten, Besitz und Spielstand ändern den Plan nicht', () => {
  const k = karte('o1'), z = structuredClone(k); z.einheiten = []; z.gebaeude.forEach(g => { g.seite = 'B'; }); assert.deepEqual(ruinenPlan(z), ruinenPlan(k));
});

test('Große Gebäude stehen nur auf ein bis drei benachbarten Ruinenfeldern, jedes Feld höchstens einmal', () => {
  for (const a of ['kran1', 'kran3', 'kirche1', 'wasserturm1', 'wasserturm3', 'hochhaus2', 'hochhaus3', 'rathaus3', 'fabrik3', 'wohnblock3', 'parkhaus3']) assert.ok([...gezeigt].some(q => q.startsWith(a)), a);
  for (const [n, k] of karten) {
    const F = ruinenPlan(k).flatMap(p => p.felder); assert.equal(new Set(F.map(String)).size, F.length, n);
    for (const [x, y] of F) { assert.equal(k.gelaende[y][x], 'R', n); assert.ok(!k.gebaeude.some(g => g.x === x && g.y === y), n); }
  }
  for (const [n, , p] of alle) { assert.ok(p.felder.length >= 1 && p.felder.length <= 3); for (const a of p.felder) for (const b of p.felder) if (a !== b) { const [s, t] = [mitte(...a), mitte(...b)]; assert.ok(Math.hypot(s[0] - t[0], s[1] - t[1]) < 1.8, n); } }
});

test('Kein Bauteil ragt über die eigenen Felder hinaus, auch kein Ausleger', () => {
  for (const [n, , p] of alle) for (const t of bauteile(p)) for (const e of ecken(t)) { const d = Math.min(...p.felder.map(f => ueber(e, f))); assert.ok(d < .03, `${n} ${p.art} ${p.felder} ${t.form} ragt ${d.toFixed(2)} hinaus`); }
});

test('Die Feldmitte bleibt frei, damit der Trupp darin sichtbar ist', () => {
  for (const [n, , p] of alle) for (const t of bauteile(p)) if (t.y < .8 && t.h > .15) for (const e of ecken(t)) for (const f of p.felder) { const [x, z] = mitte(...f), d = Math.hypot(e[0] - x, e[1] - z); assert.ok(d > .36, `${n} ${p.art} ${p.platz} ${t.form} ${d.toFixed(2)} vor der Mitte`); }
});

test('Akzente statt Türme überall: Anzahl und Mischung', () => {
  for (const [n, k] of karten) {
    const R = k.gelaende.join('').split('R').length - 1, P = ruinenPlan(k); assert.ok(P.length <= Math.ceil(R / 6), `${n}: ${P.length} auf ${R}`); if (!R) assert.equal(P.length, 0);
  }
  const o = ruinenPlan(karte('o1')); assert.ok(o.length >= 6); assert.ok(new Set(o.map(p => p.art)).size >= 5); assert.ok(o.some(p => p.art === 'hochhaus') && o.some(p => p.art === 'fabrik'));
  for (const v of ['zentrum', 'industrie', 'wohnen']) assert.ok(o.some(p => p.viertel === v), v);
  assert.ok(ruinenPlan(karte('p3')).length >= 2); assert.ok(ruinenPlan(karte('a1')).length >= 2);
});

test('Stadtteile erfassen jedes Ruinenfeld genau einmal, kleine Orte sind ein Dorf', () => {
  for (const [n, k] of karten) { const { teile, viertel } = stadtteile(k), R = k.gelaende.flatMap((z, y) => [...z].flatMap((c, x) => (c === 'R' && !k.gebaeude.some(g => g.x === x && g.y === y) ? [x + ',' + y] : []))); assert.deepEqual(teile.flat().map(String).sort(), R.sort(), n); assert.equal(viertel.size, R.length); }
  assert.ok([...stadtteile(karte('a2')).viertel.values()].every(v => v === 'dorf'));
});

test('Sicht: Ein Turm verdeckt die Einheit dahinter und keine davor, aus jeder Richtung', () => {
  for (const [n, , p] of alle) {
    const T = bauteile(p), hoch = Math.max(...T.map(t => t.y + t.h)); assert.ok(hoch > SCHNITT);
    for (let i = 0; i < 24; i++) {
      const w = i * Math.PI / 12, K = q => [q[0] + Math.sin(w) * 18, 24, q[1] + Math.cos(w) * 18], hinten = [p.x - Math.sin(w) * .75, p.z - Math.cos(w) * .75], vorn = [p.x + Math.sin(w) * 1.3, p.z + Math.cos(w) * 1.3];
      if (p.art === 'hochhaus') assert.ok(verdeckt(T, hinten, K(hinten)), `${n} ${p.art} Winkel ${i}`);
      assert.ok(!verdeckt(T, vorn, K(vorn)), `${n} ${p.art} Winkel ${i} vorn`);
    }
  }
});

test('Wo ein großes Gebäude hinten im Feld steht, entfällt das kleine Haus', () => {
  for (const [n, , p] of alle) { const E = ersetzt([p]); for (const f of p.felder) assert.equal(E.has(f + ''), p.z - mitte(...f)[1] < .3, n); assert.ok(E.size > 0); }
});

test('Antippen trifft das Gelände, nie ein Gebäude: feldBei kennt nur die Bodenhöhe', () => {
  const q = readFileSync(new URL('../ansicht/karte.js', import.meta.url), 'utf8'), f = q.slice(q.indexOf('function feldBei'), q.indexOf("canvas.addEventListener('pointerdown'"));
  assert.ok(f.length > 200 && !/intersectObject|ruinen/.test(f));
});
