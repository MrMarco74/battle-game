// Bot gegen Bot: node werkzeuge/turnier.mjs [Partien] [StufeA] [StufeB] [Karte] [Misstrauen: 1]
// Mit NEBEL=1 und AUSBAU=1 davor gelten die Regeln dafür.
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), B = macheBot(D, R);
/** Beide Pläne. Verbündete entscheiden wie im Spiel selbst und zuerst; was danach nicht mehr geht, entfällt. */
function plane(z, st, s, g, i) {
  const freund = new Set(z.einheiten.filter(u => u.freund).map(u => u.id)), eigen = L => L.filter(b => !freund.has(b.id));
  const mit = freund.size && s === 'A', zuege = mit ? B.freundZug(z, null, i * 7919) : [];
  for (const b of eigen(B.planeZug(z, st[s], i * 7919))) { try { R.plane(z, [...zuege, b]); zuege.push(b); } catch { /* Feld ist jetzt besetzt */ } }
  return { zuege, angriffe: [...(freund.size && g === 'A' ? B.freundAngriff(z, null, i * 104729) : []), ...eigen(B.planeAngriff(z, st[g], i * 104729))] };
}
const [n = 20, a = 'mittel', b = 'mittel', nur, scheu] = process.argv.slice(2);
for (const k of nur ? [nur] : ['abhang', 'taeler', 'senke']) {
  const karte = lies(`${/^[a-z]\d+$/.test(k) ? 'missionen' : 'karten'}/${k}.json`), siege = { A: 0, B: 0 }, gruende = {}, runden = [];
  let laengste = 0;
  for (let i = 1; i <= +n; i++) {
    let z = R.neuePartie(karte, k, { nebel: Boolean(process.env.NEBEL ?? karte.nebel), ausbau: Boolean(process.env.AUSBAU ?? karte.ausbau) });
    if (scheu && karte.misstrauen) z.misstrauen = karte.misstrauen;
    const st = { A: a, B: b };
    while (!z.sieger) {
      const t = performance.now(), s = R.ziehende(z), g = R.angreifende(z);
      const { zuege, angriffe } = plane(z, st, s, g, i);
      laengste = Math.max(laengste, performance.now() - t);
      z = R.loeseAuf(z, zuege, angriffe).zustand;
    }
    siege[z.sieger]++; { const q = z.sieger + ' ' + z.grund; gruende[q] = (gruende[q] ?? 0) + 1; } runden.push(z.runde);
  }
  runden.sort((x, y) => x - y);
  console.log(k, `A ${a} ${siege.A} : ${siege.B} ${b} B`, JSON.stringify(gruende), `Runden ${runden[0]}/${runden[runden.length >> 1]}/${runden.at(-1)}`, `längste Rechnung ${Math.round(laengste)} ms`);
}
