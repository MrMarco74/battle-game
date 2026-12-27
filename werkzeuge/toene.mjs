// Packt alle Geräusche in eine Datei: toene/toene.bin. Aufruf: node werkzeuge/toene.mjs <Ordner mit MP3>
// Aufbau: 4 Byte Länge des Verzeichnisses (little endian), Verzeichnis als JSON {name: [Anfang, Länge]}, dann die Aufnahmen.
// Die einzelnen Aufnahmen gehören nicht ins Repo: ElevenLabs erlaubt die Weitergabe nur als Teil des Spiels.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const quelle = process.argv[2]; if (!quelle) { console.error('Aufruf: node werkzeuge/toene.mjs <Ordner mit MP3>'); process.exit(1); }
const ziel = new URL('../toene/', import.meta.url), verzeichnis = {}, stuecke = []; let ort = 0;
for (const f of readdirSync(quelle).filter(f => f.endsWith('.mp3')).sort()) {
  const b = readFileSync(join(quelle, f)); verzeichnis[f.slice(0, -4)] = [ort, b.length]; stuecke.push(b); ort += b.length;
}
if (!stuecke.length) { console.error('Keine MP3 in', quelle); process.exit(1); }
const kopf = Buffer.from(JSON.stringify(verzeichnis)), laenge = Buffer.alloc(4); laenge.writeUInt32LE(kopf.length);
mkdirSync(ziel, { recursive: true }); writeFileSync(new URL('toene.bin', ziel), Buffer.concat([laenge, kopf, ...stuecke]));
console.log(`toene/toene.bin: ${stuecke.length} Geräusche, ${Math.round((4 + kopf.length + ort) / 1024)} KB`);
