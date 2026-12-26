// Bot gegen Bot: node werkzeuge/turnier.mjs [Partien] [StufeA] [StufeB] [Karte]
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), B = macheBot(D, R);
const [n = 20, a = 'mittel', b = 'mittel', nur] = process.argv.slice(2);
for (const k of nur ? [nur] : ['abhang', 'taeler', 'senke']) {
  const karte = lies(`${/^m\d/.test(k) ? 'missionen' : 'karten'}/${k}.json`), siege = { A: 0, B: 0 }, gruende = {}, runden = [];
  let laengste = 0;
  for (let i = 1; i <= +n; i++) {
    let z = R.neuePartie(karte, k);
    const st = { A: a, B: b };
    while (!z.sieger) {
      const t = performance.now(), s = R.ziehende(z), g = R.angreifende(z);
      const zuege = B.planeZug(z, st[s], i * 7919), angriffe = B.planeAngriff(z, st[g], i * 104729);
      laengste = Math.max(laengste, performance.now() - t);
      z = R.loeseAuf(z, zuege, angriffe).zustand;
    }
    siege[z.sieger]++; gruende[z.grund] = (gruende[z.grund] ?? 0) + 1; runden.push(z.runde);
  }
  runden.sort((x, y) => x - y);
  console.log(k, `A ${a} ${siege.A} : ${siege.B} ${b} B`, JSON.stringify(gruende), `Runden ${runden[0]}/${runden[runden.length >> 1]}/${runden.at(-1)}`, `längste Rechnung ${Math.round(laengste)} ms`);
}
