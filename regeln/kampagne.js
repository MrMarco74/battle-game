// Veteranen von Mission zu Mission. Nichts wird verändert, deshalb ist ein Neustart
// der Mission einfach ein weiterer Aufruf von stelleAuf mit derselben Kampagne.
import { rang, VETERAN } from './erfahrung.js';

/** kader: [{ typ, ep, abschuesse, missionen, name, kann }], tafel: Gefallene mit Namen, benannt: vergebene Namen,
 *  technik: erforschte Einträge, forschung: offene Projekte, funde: Karten, deren Fund gesichert ist.
 *  Ältere Stände kennen die letzten drei noch nicht. */
export const FUNDE = 3;
export const neueKampagne = seite => ({ seite, kader: [], tafel: [], benannt: 0, technik: [], forschung: 0, funde: [] });

/** Schließt ein offenes Forschungsprojekt ab. */
export const forsche = (k, name) => ({ ...k, technik: [...(k.technik ?? []), name], forschung: (k.forschung ?? 0) - 1 });
/** Gibt einer Elite im Kader ihre Spezialität. */
export const spezialisiere = (k, i, name) => ({ ...k, kader: k.kader.map((u, j) => (j === i ? { ...u, kann: [name] } : u)) });

/** Setzt die Erfahrensten auf vorhandene Einheiten gleicher Art. Wer keinen Platz findet, bleibt in Reserve. */
export function stelleAuf(kampagne, zustand, karte = null) {
  const z = JSON.parse(JSON.stringify(zustand)), reserve = [];
  const frei = z.einheiten.filter(u => u.seite === kampagne.seite && !u.freund);
  z.technik[kampagne.seite] = [...(kampagne.technik ?? [])];
  for (const u of frei) u.kann = [...z.technik[kampagne.seite]];
  for (const v of [...kampagne.kader].sort((a, b) => b.ep - a.ep)) {
    const i = frei.findIndex(u => u.typ === v.typ);
    if (i < 0) { reserve.push({ ...v }); continue; }
    const { ep, abschuesse, missionen, name, kann = [] } = v; // nur diese Felder, der Stand kann aus einer Datei kommen
    const u = frei.splice(i, 1)[0];
    Object.assign(u, { ep, abschuesse, missionen, kann: [...u.kann, ...kann] }, name === undefined ? {} : { name });
  }
  z.benannt[kampagne.seite] = kampagne.benannt;
  if (karte?.misstrauen && (kampagne.funde ?? []).length < FUNDE) z.misstrauen = karte.misstrauen;
  return { zustand: z, reserve };
}

/** Nach einer gewonnenen Mission: Überlebende und Reserve kommen mit, Gefallene auf die Tafel. */
export function nachMission(kampagne, zustand, reserve, mission) {
  if (zustand.sieger !== kampagne.seite) throw new Error('Die Mission ist nicht gewonnen');
  const technik = kampagne.technik ?? [], eigen = u => (u.kann ?? []).filter(k => !technik.includes(k));
  const labore = zustand.gebaeude.filter(g => g.art === 'labor' && g.seite === kampagne.seite).length;
  const kader = zustand.einheiten.filter(u => u.seite === kampagne.seite && !u.freund && u.ep > 0).map(u => ({
    typ: u.typ, ep: u.ep, abschuesse: u.abschuesse, missionen: (u.missionen ?? 0) + 1,
    ...(rang(u) >= VETERAN ? { name: u.name } : {}), ...(eigen(u).length ? { kann: eigen(u) } : {}),
  }));
  return {
    ...kampagne, kader: [...kader, ...reserve],
    tafel: [...kampagne.tafel, ...zustand.gefallene.filter(g => g.seite === kampagne.seite).map(g => ({ ...g, mission }))],
    benannt: zustand.benannt[kampagne.seite], technik, forschung: (kampagne.forschung ?? 0) + labore,
    funde: [...new Set([...(kampagne.funde ?? []), ...(zustand.fund?.gesichert ? [zustand.karte] : [])])],
  };
}
