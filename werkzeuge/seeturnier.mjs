// Bot gegen Bot auf der Probekarte, mit Zahlen zu Überfahrten, Landungen und Treibstoff.
// node werkzeuge/seeturnier.mjs [von] [bis] [StufeA] [StufeB]   NEBEL=1 schaltet den Nebel ein, ZEIG=1 druckt jede Partie, JSONAUS=1 gibt eine Zeile zum Weiterrechnen
import { readFileSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), B = macheBot(D, R);
const [von = 1, bis = 20, a = 'mittel', b = 'mittel'] = process.argv.slice(2), karte = lies('karten/inselmeer.json'), T = { siege: { A: 0, B: 0 }, gruende: {}, runden: [], partien: 0 };
const W = {}, wirkt = (typ, k, n = 1) => { const w = W[D.einheiten[typ].name] ??= { gebaut: 0, schaden: 0, versenkt: 0, verloren: 0, partien: new Set() }; if (k === 'partien') w.partien.add(n); else w[k] += n; }; // Was jede Art bewirkt: Schaden und Abschüsse in Material
const plus = (k, n = 1) => { T[k] = (T[k] ?? 0) + n; };
let laengste = 0;
for (let i = +von; i <= +bis; i++) {
  let z = R.neuePartie(karte, 'inselmeer', { nebel: Boolean(process.env.NEBEL) }); const st = { A: a, B: b };
  while (!z.sieger) {
    const s = R.ziehende(z), g = R.angreifende(z), t = performance.now(), zuege = B.planeZug(z, st[s], i * 7919), angriffe = B.planeAngriff(z, st[g], i * 104729);
    laengste = Math.max(laengste, performance.now() - t);
    const alt = new Map(z.einheiten.map(u => [u.id, u])), { zustand, ereignisse } = R.loeseAuf(z, zuege, angriffe), letzter = {}; // Wirft bei jedem unerlaubten Befehl
    for (const e of ereignisse) {
      const u = alt.get(e.id), schiff = u && R.schwimmt(u);
      if (e.art === 'angriff') { const z_ = alt.get(e.ziel) ?? zustand.einheiten.find(q => q.id === e.ziel); if (u && z_) { wirkt(u.typ, 'schaden', e.schaden * D.einheiten[z_.typ].kosten / 100); (letzter[e.ziel] = u.typ); } }
      if (e.art === 'zerstoert') { wirkt(e.typ, 'verloren'); if (letzter[e.id]) { wirkt(letzter[e.id], 'versenkt'); if (D.einheiten[e.typ].traegt === 'flieger') plus('Träger versenkt von ' + D.einheiten[letzter[e.id]].name); } }
      if (e.art === 'gebaut') { wirkt(e.typ, 'gebaut'); wirkt(e.typ, 'partien', i); }
      if (e.art === 'bewegt' && schiff) plus('Schiffszüge');
      if (e.art === 'eingestiegen' && u) plus(R.fliegt(u) ? 'Landungen auf Träger' : 'Truppen an Bord');
      if (e.art === 'ausgestiegen') plus(R.fliegt(u) ? 'Starts vom Träger' : 'Truppen angelandet');
      if (e.art === 'zerstoert') { plus('Verluste ' + (schiff ? D.einheiten[e.typ].name : R.fliegt({ typ: e.typ }) ? 'Flieger' : 'Land')); plus('mit untergegangen', e.mit.length); }
      if (e.art === 'abgestuerzt') plus('Absturz Treibstoff');
      if (e.art === 'eingenommen') plus('eingenommen ' + z.gebaeude.find(q => q.x === e.x && q.y === e.y).art);
      if (e.art === 'gebaut') plus('gebaut ' + D.einheiten[e.typ].name);
    }
    z = zustand;
  }
  T.partien++; T.siege[z.sieger]++; const q = z.sieger + ' ' + z.grund; T.gruende[q] = (T.gruende[q] ?? 0) + 1; T.runden.push(z.runde);
  if (process.env.ZEIG) console.log(i, q, z.runde);
}
for (const w of Object.values(W)) { w.partien = w.partien.size; w.schaden = Math.round(w.schaden); }
if (process.env.JSONAUS) console.log(JSON.stringify({ ...T, laengste: Math.round(laengste), wirkung: W }));
else console.log(JSON.stringify({ ...T, wirkung: W, laengste: Math.round(laengste) }, null, 1).replace(/\n\s+(\d+,?)(?=\n)/g, ' $1'));
