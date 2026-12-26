// Veteranen von Mission zu Mission. Nichts wird verändert, deshalb ist ein Neustart
// der Mission einfach ein weiterer Aufruf von stelleAuf mit derselben Kampagne.
import { rang, VETERAN } from './erfahrung.js';

/** kader: [{ typ, ep, abschuesse, missionen, name }], tafel: Gefallene mit Namen, benannt: vergebene Namen */
export const neueKampagne = seite => ({ seite, kader: [], tafel: [], benannt: 0 });

/** Setzt die Erfahrensten auf vorhandene Einheiten gleicher Art. Wer keinen Platz findet, bleibt in Reserve. */
export function stelleAuf(kampagne, zustand) {
  const z = JSON.parse(JSON.stringify(zustand)), reserve = [];
  const frei = z.einheiten.filter(u => u.seite === kampagne.seite);
  for (const v of [...kampagne.kader].sort((a, b) => b.ep - a.ep)) {
    const i = frei.findIndex(u => u.typ === v.typ);
    if (i < 0) { reserve.push({ ...v }); continue; }
    const { ep, abschuesse, missionen, name } = v; // nur diese Felder, der Stand kann aus einer Datei kommen
    Object.assign(frei.splice(i, 1)[0], { ep, abschuesse, missionen }, name === undefined ? {} : { name });
  }
  z.benannt[kampagne.seite] = kampagne.benannt;
  return { zustand: z, reserve };
}

/** Nach einer gewonnenen Mission: Überlebende und Reserve kommen mit, Gefallene auf die Tafel. */
export function nachMission(kampagne, zustand, reserve, mission) {
  if (zustand.sieger !== kampagne.seite) throw new Error('Die Mission ist nicht gewonnen');
  const kader = zustand.einheiten.filter(u => u.seite === kampagne.seite && u.ep > 0).map(u => ({
    typ: u.typ, ep: u.ep, abschuesse: u.abschuesse, missionen: (u.missionen ?? 0) + 1,
    ...(rang(u) >= VETERAN ? { name: u.name } : {}),
  }));
  return {
    ...kampagne, kader: [...kader, ...reserve],
    tafel: [...kampagne.tafel, ...zustand.gefallene.filter(g => g.seite === kampagne.seite).map(g => ({ ...g, mission }))],
    benannt: zustand.benannt[kampagne.seite],
  };
}
