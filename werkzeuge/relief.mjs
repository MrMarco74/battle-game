// Malt das Relief der Weltkarte nach bilder/weltkarte.webp und trägt den Stand in app/welt.js ein. Nötig, wenn sich Küste, Berge, Wälder oder Farben ändern.
// Aufruf: node werkzeuge/relief.mjs   (braucht ffmpeg)
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RELIEF, reliefPunkte } from '../app/welt.js';
const punkte = reliefPunkte(), ziel = fileURLToPath(new URL('../bilder/weltkarte.webp', import.meta.url)), welt = new URL('../app/welt.js', import.meta.url);
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${RELIEF.w}x${RELIEF.h}`, '-i', '-', '-c:v', 'libwebp', '-pix_fmt', 'yuv420p', '-quality', '92', ziel], { input: Buffer.from(punkte.buffer) });
if (r.status !== 0) throw new Error(String(r.stderr || r.error));
writeFileSync(welt, readFileSync(welt, 'utf8').replace(/stand: '[^']*'/, `stand: '${createHash('sha256').update(punkte).digest('hex').slice(0, 12)}'`));
console.log('geschrieben:', ziel);
