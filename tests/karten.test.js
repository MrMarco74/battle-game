// Jede ausgelieferte Karte muss spielbar sein, und die Prüfung muss kaputte Karten erkennen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pruefe, zeichne } from '../werkzeuge/kartenpruefung.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json') };

for (const o of ['karten', 'missionen']) for (const n of readdirSync(new URL(`../daten/${o}/`, import.meta.url)).filter(n => n.endsWith('.json')))
  test(`${o}/${n} ist spielbar`, () => { const k = lies(`${o}/${n}`); assert.deepEqual(pruefe(k, D).fehler, []); assert.match(zeichne(k, D), /^<svg/); });

const kaputt = (name, aendern, muster) => test('Prüfung erkennt: ' + name, () => {
  const k = lies('karten/taeler.json'); aendern(k); assert.match(pruefe(k, D).fehler.join('\n'), muster);
});
const setze = (k, x, y, c) => { k.gelaende[y] = k.gelaende[y].slice(0, x) + c + k.gelaende[y].slice(x + 1); };
kaputt('zu kurze Zeile', k => { k.gelaende[3] = k.gelaende[3].slice(1); }, /Zeile 3 hat 11/);
kaputt('fehlende Zeile', k => { k.gelaende.pop(); }, /15 Zeilen/);
kaputt('unbekanntes Gelände', k => setze(k, 2, 5, '?'), /unbekanntes Gelände/);
kaputt('Einheit außerhalb', k => { k.einheiten[0].x = 99; }, /außerhalb/);
kaputt('zwei Einheiten auf einem Feld', k => { k.einheiten[1].x = k.einheiten[0].x; k.einheiten[1].y = k.einheiten[0].y; }, /doppelt/);
kaputt('unbekannte Einheit', k => { k.einheiten[0].typ = 'ufo'; }, /Unbekannte Einheit ufo/);
kaputt('Fahrzeug im Wasser', k => { const u = k.einheiten.find(u => u.typ === 'panzer'); setze(k, u.x, u.y, '~'); }, /dort kommt sie nicht hin/);
kaputt('Seite ohne Einheiten', k => { k.einheiten = k.einheiten.filter(u => u.seite === 'A'); }, /Maschinen haben keine Einheit/);
kaputt('Gebäude hinter Wasser', k => { for (const [x, y] of [[9, 7], [11, 7], [10, 6], [11, 6], [10, 8], [11, 8]]) setze(k, x, y, '~'); }, /mine \(10,7\): Keine Seite/);
kaputt('Ziel hinter Wasser', k => { for (const [x, y] of [[0, 14], [1, 14], [1, 15]]) setze(k, x, y, '~'); k.ziel = { art: 'erreichen', seite: 'A', runde: 9, x: 0, y: 15 }; }, /Ziel \(0,15\)/);
kaputt('hq-Ziel ohne Hauptquartier', k => { k.gebaeude = k.gebaeude.filter(g => !(g.art === 'hq' && g.seite === 'B')); k.ziel = { art: 'hq', seite: 'A', runde: 20 }; }, /kein Hauptquartier/);
