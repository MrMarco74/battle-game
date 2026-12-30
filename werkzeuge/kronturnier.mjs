// Bot gegen Bot auf der Probekarte „Kronwerk“, alle drei Paarungen, jede Saat mit getauschten Seiten.
// node werkzeuge/kronturnier.mjs [von] [bis] [Stufe]   Schreibt je Partie eine Zeile JSON.
// NEBEL=0 schaltet den Nebel aus, OHNE=menschen,maschinen,pflanzen|alle nimmt diesen Parteien die Sondereinheit, PAAR=menschen-pflanzen spielt nur diese Paarung,
// WAFFEN=0 nimmt beiden Seiten die Weltraumwaffe, die Kontrollzentren bleiben stehen,
// AUSGLEICH=pflanzen:600:50 probiert anderes Startmaterial und andere Zulage je Runde
import { readFileSync } from 'node:fs';
import { macheRegeln, SONDERBAU } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), B = macheBot(D, R);
const [von = 1, bis = 10, stufe = 'mittel'] = process.argv.slice(2), karte = lies('karten/kronwerk.json'), nebel = process.env.NEBEL !== '0';
for (const w of (process.env.AUSGLEICH ?? '').split(',').filter(Boolean)) { const [p, m, zulage] = w.split(':'); Object.assign(karte.aufstellung[p], { material: +m, zulage: +zulage }); }
const ohne = process.env.OHNE === 'alle' ? Object.values(SONDERBAU) : (process.env.OHNE ?? '').split(',');
const paare = (process.env.PAAR ?? 'menschen-maschinen,menschen-pflanzen,maschinen-pflanzen').split(',').map(p => p.split('-'));
const riese = p => Object.keys(D.einheiten).find(n => D.einheiten[n].sonder && D.einheiten[n].partei === p);
for (let i = +von; i <= +bis; i++) for (const [p, q] of paare) for (const [a, b] of [[p, q], [q, p]]) {
  let z = R.neuePartie(karte, 'kronwerk', { nebel, parteien: { A: a, B: b } });
  const eintrag = s => ({ bau: 0, runde: null, fertig: 0, verloren: 0, geplatzt: 0, schaden: 0, tot: 0, wurzeln: 0, zentrum: null, ruf: null, schlag: null }), L = { A: eintrag('A'), B: eintrag('B') };
  for (const s of ['A', 'B']) if (ohne.includes(z.partei[s])) z.gesperrt = { ...z.gesperrt, [s]: [riese(z.partei[s])] };
  if (process.env.WAFFEN === '0') delete z.orbital;
  while (!z.sieger) {
    const zuege = B.planeZug(z, stufe, i * 7919), angriffe = B.planeAngriff(z, stufe, i * 104729), typ = new Map(z.einheiten.map(u => [u.id, u]));
    const { zustand, ereignisse } = R.loeseAuf(z, zuege, angriffe); // Wirft bei jedem unerlaubten Befehl
    for (const e of ereignisse) {
      if (e.art === 'baubeginn') { L[e.seite].bau++; L[e.seite].runde ??= z.runde; }
      if (e.art === 'bau_fertig') L[e.seite].fertig++;
      if (e.art === 'bau_verloren') L[e.seite].geplatzt++;
      if (e.art === 'moralschock') L[e.seite].verloren++;
      if (e.art === 'eingenommen' && z.gebaeude.some(g => g.x === e.x && g.y === e.y && g.art === 'zentrum')) L[e.seite].zentrum ??= z.runde;
      if (e.art === 'satellit' && e.einsatz === 'orbital') L[e.seite].ruf = z.runde;
      if (e.art === 'einschlag') { // Was der Schlag wert war, in Material: getroffene Gegner und getroffene Eigene
        const S = L[e.seite].schlag = { waffe: e.waffe, runde: z.runde, gegner: 0, eigene: 0, tot: 0 };
        for (const t of e.treffer) { const v = z.einheiten.find(u => u.id === t.id); if (!v) continue; S[v.seite === e.seite ? 'eigene' : 'gegner'] += Math.round(Math.min(v.lp, t.schaden ?? v.lp - t.lp) * D.einheiten[v.typ].kosten / 100); S.tot += t.lp === 0 && v.seite !== e.seite; }
      }
      if (e.art === 'eingewurzelt') L[e.seite].wurzeln++;
      const u = e.art === 'angriff' && typ.get(e.id);
      if (u && D.einheiten[u.typ].sonder) { const v = typ.get(e.ziel); L[u.seite].schaden += Math.round(Math.min(e.schaden, 100) * D.einheiten[v.typ].kosten / 100); L[u.seite].tot += e.lp === 0; }
    }
    z = zustand;
  }
  console.log(JSON.stringify({ i, A: a, B: b, sieger: z.sieger, wer: z.partei[z.sieger], grund: z.grund, runden: z.runde, sonder: L }));
}
