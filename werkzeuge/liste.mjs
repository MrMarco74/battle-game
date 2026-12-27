// Schreibt die Dateiliste für den Betrieb ohne Netz. Aufruf: node werkzeuge/liste.mjs [Version]
// Vor jedem Verteilen nötig, ein Test prüft, dass die Liste zum Stand passt.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const wurzel = new URL('../', import.meta.url);
const ORDNER = ['app', 'ansicht', 'bilder', 'daten', 'lib', 'modelle', 'musik', 'regeln', 'symbole', 'toene'];
const alle = ordner => readdirSync(new URL(ordner + '/', wurzel), { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? alle(`${ordner}/${e.name}`) : [`${ordner}/${e.name}`]));
// Volle Modelle bleiben draußen: Ohne Netz springt die leichte Fassung ein.
const gross = f => f.endsWith('.glb') && !/_(leicht|fern)\.glb$/.test(f);

export function inhalt() {
  const version = readFileSync(new URL('app/version.js', wurzel), 'utf8').match(/'([^']+)'/)[1];
  const dateien = ['index.html', 'manifest.json', ...ORDNER.flatMap(alle)].filter(f => !gross(f)).sort()
    .map(f => [f, createHash('sha256').update(readFileSync(new URL(f, wurzel))).digest('hex')]);
  const stand = createHash('sha256').update(JSON.stringify(dateien)).digest('hex').slice(0, 10);
  return `// Erzeugt von werkzeuge/liste.mjs, nicht von Hand ändern.\nself.BATTLE = ${JSON.stringify({ version, stand, dateien }, null, 1)};\n`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2]) writeFileSync(new URL('app/version.js', wurzel), `export const VERSION = '${process.argv[2]}';\n`);
  writeFileSync(new URL('sw-liste.js', wurzel), inhalt());
  console.log('geschrieben:', fileURLToPath(new URL('sw-liste.js', wurzel)));
}
