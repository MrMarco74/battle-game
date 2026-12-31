import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { platz, ueberdeckt } from '../ansicht/stile/retro/schilder.js';

// Maße wie in ansicht/stile/retro/ansicht.js: Feldmitte 0/0, Zeilenabstand 28, halber Spaltenabstand 24, s = Schriftgröße in Kartenpunkten
const tafel = (s, breite) => [-(breite * s >> 1) - 1, -26, breite * s + 2, 9 * s + 2];
const schild = (x, y, s, voll) => { const w = (voll ? 20 : 12 + 8 * s) + 3 * s + 1; return [x - (w >> 1) - 1, y + 12, w + 2, (voll ? 5 : 7 * s) + 2]; };
test('Gebäudetafel bleibt ohne Nachbarn am Wunschort', () => { assert.deepEqual(platz(tafel(2, 14), []), [-15, -26]); assert.deepEqual(platz(tafel(2, 14), [[200, 200, 20, 9]]), [-15, -26]); });
test('Gebäudetafel und Lebensbalken überdecken sich nicht: Einheiten auf dem Gebäude und auf den Feldern darüber', () => {
  let ausgewichen = 0;
  for (const s of [1, 2]) for (const breite of [8, 14]) for (let art = 0; art < 27; art++) {
    const belegt = [[0, 0], [-24, -28], [24, -28]].flatMap(([x, y], i) => { const a = Math.floor(art / 3 ** i) % 3; return a ? [schild(x, y, s, a === 1)] : []; }), t = tafel(s, breite), [x, y] = platz(t, belegt);
    for (const k of belegt) assert.equal(ueberdeckt([x, y, t[2], t[3]], k), 0, `s ${s}, breite ${breite}, art ${art}`);
    if (x !== t[0] || y !== t[1]) ausgewichen++; assert.ok(Math.abs(x - t[0]) <= 18 && Math.abs(y - t[1]) <= 28, 'bleibt am Gebäude');
  }
  assert.ok(ausgewichen > 0);
});
test('Ist alles belegt, gewinnt die kleinste Überdeckung', () => { const t = [0, 0, 10, 10], [x, y] = platz(t, [[-50, -50, 110, 58], [-50, 8, 110, 60]]); assert.ok(ueberdeckt([x, y, 10, 10], [-50, -50, 110, 58]) + ueberdeckt([x, y, 10, 10], [-50, 8, 110, 60]) <= 100); });
test('Der volle Spielname steht im Titel, in der App-Beschreibung und am Schriftzug', () => {
  const lies = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), m = JSON.parse(lies('manifest.json'));
  assert.match(lies('index.html'), /<title>Battle: Iron Bloom<\/title>/); assert.deepEqual([m.name, m.short_name], ['Battle: Iron Bloom', 'Battle']); assert.match(lies('app/app.js'), /alt="BATTLE: IRON BLOOM" width="990" height="867"/);
});
