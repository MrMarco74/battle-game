// Karte prüfen und als Bild ansehen: node werkzeuge/karte.mjs [--bild ORDNER] [Name oder Datei …]
// Ohne Namen kommen alle Karten und Missionen dran. Bot gegen Bot danach mit turnier.mjs.
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join } from 'node:path';
import { pruefe, zeichne } from './kartenpruefung.js';
const wurzel = new URL('../daten/', import.meta.url), lies = p => JSON.parse(readFileSync(p));
const D = { einheiten: lies(new URL('einheiten.json', wurzel)), gelaende: lies(new URL('gelaende.json', wurzel)) };
const L = process.argv.slice(2), i = L.indexOf('--bild'), ordner = i >= 0 ? L.splice(i, 2)[1] : null;
const alle = ['karten', 'missionen'].flatMap(o => readdirSync(new URL(o + '/', wurzel)).filter(n => n.endsWith('.json')).map(n => new URL(`${o}/${n}`, wurzel).pathname));
let schlecht = false; if (ordner) mkdirSync(ordner, { recursive: true });
for (const f of L.length ? L.map(n => (existsSync(n) ? n : alle.find(a => basename(a, '.json') === n) ?? n)) : alle) {
  const karte = lies(f), { fehler, hinweise, zeiten } = pruefe(karte, D), n = basename(f, '.json'); schlecht ||= fehler.length > 0;
  console.log(`${fehler.length ? '✗' : '✓'} ${n} „${karte.name}“ ${karte.breite}×${karte.hoehe}`); for (const t of fehler) console.log('  FEHLER ', t); for (const t of hinweise) console.log('  Hinweis', t);
  if (L.length) for (const z of zeiten) console.log(`  ${z.art.padEnd(8)} (${z.x},${z.y}) ${z.seite ?? '-'}  Züge Menschen ${z.A ?? '–'}, Maschinen ${z.B ?? '–'}`);
  if (ordner) { const svg = join(ordner, n + '.svg'); writeFileSync(svg, zeichne(karte, D)); try { execFileSync('convert', [svg, join(ordner, n + '.png')]); } catch { console.log('  Kein PNG, nur', svg); } }
}
process.exitCode = schlecht ? 1 : 0;
