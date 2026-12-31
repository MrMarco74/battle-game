// Veteranen von Mission zu Mission. Nichts wird verändert, deshalb ist ein Neustart
// der Mission einfach ein weiterer Aufruf von stelleAuf mit derselben Kampagne.
import { rang, ELITE, VETERAN } from './erfahrung.js';
import { nachbarn } from './hex.js';

/** kader: [{ typ, ep, abschuesse, missionen, name, kann }], tafel: Gefallene mit Namen, benannt: vergebene Namen,
 *  technik: erforschte Einträge, forschung: offene Projekte, funde: Karten, deren Fund gesichert ist.
 *  Ältere Stände kennen die letzten drei noch nicht. */
export const FUNDE = 3;
export const neueKampagne = seite => ({ seite, kader: [], tafel: [], benannt: 0, technik: [], forschung: 0, funde: [] });

/** Schließt ein offenes Forschungsprojekt ab. */
export const forsche = (k, name) => ({ ...k, technik: [...(k.technik ?? []), name], forschung: (k.forschung ?? 0) - 1 });
/** Belohnung eines Nebenkampfs: { technik }, { forschung } oder { vorrat } (Material zu Beginn jeder Mission).
 *  Ist die Technik schon erforscht, gibt es dafür ein offenes Projekt. */
export function belohne(k, lohn = {}) {
  const { technik: t, vorrat = 0 } = lohn, da = t && k.technik?.includes(t), forschung = (lohn.forschung ?? 0) + (da ? 1 : 0);
  return { ...k, technik: [...(k.technik ?? []), ...(t && !da ? [t] : [])], forschung: (k.forschung ?? 0) + forschung, ...(vorrat ? { vorrat: (k.vorrat ?? 0) + vorrat } : {}) };
}
/** Was jetzt zur Wahl steht: [[name, eintrag]]. technik ist D.technik, akt der Akt der nächsten Mission (ab 0). */
export const erforschbar = (k, technik, akt) => Object.entries(technik).filter(([n, t]) => t.art === 'menschen' && !k.technik?.includes(n) && (!t.nach || k.technik?.includes(t.nach)) && (t.akt ?? 0) <= akt);
/** Einheiten und Arbeiten, die noch niemand erforscht hat. */
export const nochGesperrt = (k, technik) => Object.entries(technik).flatMap(([n, t]) => (k.technik?.includes(n) ? [] : t.frei ?? []));
/** Spezialitäten, die dieser Einheit noch offenstehen: eine als Elite, eine zweite als Legende. */
export const spezialitaeten = (u, technik) => ((u.kann?.length ?? 0) > rang(u) - ELITE ? [] : Object.entries(technik).filter(([n, t]) => t.art === 'spezialitaet' && t.fuer.includes(u.typ) && !u.kann?.includes(n)));
/** Gibt einer Elite oder Legende im Kader ihre Spezialität. */
export const spezialisiere = (k, i, name) => ({ ...k, kader: k.kader.map((u, j) => (j === i ? { ...u, kann: [...(u.kann ?? []), name] } : u)) });

/** Karte für diese Spielstärke. karte.stufen nennt je Stufe, was dazukommt: einheiten und wellen werden angehängt (die Nummern der
 *  übrigen Einheiten bleiben), material ersetzt den Startbetrag der genannten Seite. Ohne Eintrag bleibt die Karte, wie sie ist. */
export function fuerStufe(karte, stufe) {
  const f = karte.stufen?.[stufe]; if (!f) return karte;
  return {
    ...karte,
    ...(f.einheiten ? { einheiten: [...karte.einheiten, ...f.einheiten] } : {}),
    ...(f.wellen ? { wellen: [...(karte.wellen ?? []), ...f.wellen] } : {}),
    ...(f.material ? { material: { A: karte.material?.A ?? karte.material, B: karte.material?.B ?? karte.material, ...f.material } } : {}),
  };
}

/** Karte, nachdem der letzte Sprengkopf gezündet hat. karte.nachSprengkopf nennt je Ausgang ('festung' oder 'lager'):
 *  strahlung (Zeilen mit '#') und ohne (so viele Einheiten je Art fehlen der ersten Welle der Maschinen). */
export function nachSprengkopf(karte, ausgang) {
  const f = karte.nachSprengkopf?.[ausgang]; if (!f) return karte;
  const neu = { ...karte, ...(f.strahlung ? { strahlung: f.strahlung } : {}) };
  if (f.ohne) {
    const fehlt = { ...f.ohne }, i = karte.wellen.findIndex(w => w.seite === 'B');
    neu.wellen = karte.wellen.map((w, j) => (j !== i ? w : { ...w, einheiten: w.einheiten.filter(u => !(fehlt[u.typ] > 0 && fehlt[u.typ]--)) }));
  }
  return neu;
}

/** Ein Stand, der vor dem Kennzeichen bauwahl begonnen wurde, bekommt es beim Fortsetzen aus seiner Karte. */
export const trageNach = (z, karte) => (karte?.bauwahl && z.bauwahl === undefined ? { ...z, bauwahl: karte.bauwahl } : z);

/** Wo eine Sondereinheit aus der Reserve antritt: das nächste freie Feld am eigenen HQ, das sie von dort aus erreicht. Gebäude und Sperren
 *  bleiben frei. null ohne eigenes HQ und auf Seekarten: Über das Wasser kommt sie nicht. */
function platzFuer(z, seite, t, gelaende) {
  const hq = z.gebaeude.find(g => g.art === 'hq' && g.seite === seite); if (!hq || z.meer) return null;
  const geht = ([x, y]) => gelaende[z.gelaende[y]?.[x]]?.kosten[t.antrieb] != null && z.strahlung?.[y]?.[x] !== '#', da = L => (x, y) => (L ?? []).some(q => q.x === x && q.y === y);
  const besetzt = [da(z.einheiten.filter(u => u.in === null)), da(z.gebaeude), da(z.sperren), da(z.minen)], schon = new Set([`${hq.x},${hq.y}`]);
  for (const reihe = [[hq.x, hq.y]]; reihe.length;) for (const [x, y] of nachbarn(...reihe.shift())) {
    if (schon.has(`${x},${y}`) || !geht([x, y])) continue;
    if (!besetzt.some(f => f(x, y))) return { x, y };
    schon.add(`${x},${y}`); reihe.push([x, y]);
  }
  return null;
}

/** technik (D.technik) sperrt, was noch nicht erforscht ist. karte.frei nennt, was eine Mission trotzdem erlaubt.
 *  Setzt die Erfahrensten auf vorhandene Einheiten gleicher Art. Wer keinen Platz findet, bleibt in Reserve.
 *  Nur eine Sondereinheit bringt ihren Platz selbst mit (platzFuer). Dafür braucht es daten (D), ohne sie bleibt auch sie in Reserve. */
export function stelleAuf(kampagne, zustand, karte = null, technik = {}, daten = null) {
  const z = JSON.parse(JSON.stringify(zustand)), reserve = [], weg = kampagne.verloren ?? [];
  z.einmalig = true; // Eine Sondereinheit, die fällt, ist für den Rest der Kampagne weg
  z.einheiten = z.einheiten.filter(u => u.seite !== kampagne.seite || u.freund || !weg.includes(u.typ));
  const frei = z.einheiten.filter(u => u.seite === kampagne.seite && !u.freund);
  z.technik[kampagne.seite] = [...(kampagne.technik ?? [])];
  for (const u of frei) u.kann = [...z.technik[kampagne.seite]];
  for (const v of [...kampagne.kader].sort((a, b) => b.ep - a.ep)) {
    const i = frei.findIndex(u => u.typ === v.typ);
    const { ep, abschuesse, missionen, name, kann = [] } = v; // nur diese Felder, der Stand kann aus einer Datei kommen
    const t = daten?.einheiten[v.typ], ort = i < 0 && t?.sonder && !weg.includes(v.typ) && !z.einheiten.some(u => u.seite === kampagne.seite && !u.freund && daten.einheiten[u.typ].sonder) && platzFuer(z, kampagne.seite, t, daten.gelaende);
    if (i < 0 && !ort) { reserve.push({ ...v }); continue; }
    if (ort) z.einheiten.push({ id: z.naechsteId++, ep: 0, typ: v.typ, seite: kampagne.seite, ...ort, kann: [...z.technik[kampagne.seite]], lp: 100, gefahren: false, in: null, seit: 0, abschuesse: 0 });
    const u = ort ? z.einheiten.at(-1) : frei.splice(i, 1)[0];
    Object.assign(u, { ep, abschuesse, missionen, kann: [...u.kann, ...kann] }, name === undefined ? {} : { name });
  }
  z.benannt[kampagne.seite] = kampagne.benannt;
  const zu = z.ausbau ? nochGesperrt(kampagne, technik).filter(n => !karte?.frei?.includes(n)) : [];
  zu.push(...weg); // Verlorene Sondereinheiten kommen nicht wieder
  if (zu.length) z.gesperrt = { ...z.gesperrt, [kampagne.seite]: [...new Set([...(z.gesperrt?.[kampagne.seite] ?? []), ...zu])] }; // Was die Karte sperrt, bleibt gesperrt
  z.material[kampagne.seite] += kampagne.vorrat ?? 0;
  if (karte?.misstrauen && (kampagne.funde ?? []).length < FUNDE) z.misstrauen = karte.misstrauen;
  return { zustand: z, reserve };
}

/** Ist mit diesem Moralschock eine eigene Sondereinheit für die ganze Kampagne weg? Die eines Verbündeten zählt nicht. */
export const fuerImmerGefallen = (zustand, e, seite = 'A') => Boolean(zustand.einmalig) && e.seite === seite && !e.freund;

/** Verlorene Sondereinheiten dieser Seite, alte und neue. In den Stand kommen sie erst mit dem Ende der Mission, ein Neustart holt sie also zurück. */
const verluste = (kampagne, L) => [...new Set([...(kampagne.verloren ?? []), ...L.filter(v => v.seite === kampagne.seite && !v.freund).map(v => v.typ)])];
/** Wer verloren ist, verliert auch die Erfahrung, die in Reserve lag. */
const ohneVerlorene = (kader, weg) => kader.filter(u => !weg.includes(u.typ));

/** Nach einer gewonnenen Mission: Überlebende und Reserve kommen mit, Gefallene auf die Tafel.
 *  Ohne Erfahrung bleibt eine Einheit zurück, nur eine Sondereinheit kommt immer mit. einheiten (D.einheiten) sagt, was eine ist. */
export function nachMission(kampagne, zustand, reserve, mission, einheiten = {}) {
  if (zustand.sieger !== kampagne.seite) throw new Error('Die Mission ist nicht gewonnen');
  const technik = kampagne.technik ?? [], eigen = u => (u.kann ?? []).filter(k => !technik.includes(k));
  const labore = zustand.gebaeude.filter(g => g.art === 'labor' && g.seite === kampagne.seite).length;
  const kader = zustand.einheiten.filter(u => u.seite === kampagne.seite && !u.freund && (u.ep > 0 || einheiten[u.typ]?.sonder)).map(u => ({
    typ: u.typ, ep: u.ep, abschuesse: u.abschuesse, missionen: (u.missionen ?? 0) + 1,
    ...(rang(u) >= VETERAN ? { name: u.name } : {}), ...(eigen(u).length ? { kann: eigen(u) } : {}),
  }));
  const weg = verluste(kampagne, zustand.verloren ?? []);
  return {
    ...kampagne, kader: ohneVerlorene([...kader, ...reserve], weg),
    tafel: [...kampagne.tafel, ...zustand.gefallene.filter(g => g.seite === kampagne.seite).map(g => ({ ...g, mission }))],
    benannt: zustand.benannt[kampagne.seite], technik, forschung: (kampagne.forschung ?? 0) + labore,
    ...(weg.length ? { verloren: weg } : {}),
    funde: [...new Set([...(kampagne.funde ?? []), ...(zustand.fund?.gesichert ? [zustand.karte] : [])])],
  };
}

/** Der Sprengkopf hat im eigenen Lager gezündet: Alles auf der Karte ist verloren, nur die Reserve bleibt.
 *  Veteranen, die der Umkreis nicht mehr erfasst hat, stehen ebenfalls auf der Tafel. einheiten (D.einheiten) sagt, was eine Sondereinheit ist. */
export function nachVerlust(kampagne, zustand, reserve, mission, einheiten = {}) {
  if (zustand.grund !== 'lager') throw new Error('Im Lager hat nichts gezündet');
  const rest = zustand.einheiten.filter(u => u.seite === kampagne.seite && !u.freund && rang(u) >= VETERAN).map(u => ({ typ: u.typ, seite: u.seite, ep: u.ep, name: u.name, abschuesse: u.abschuesse ?? 0, runde: zustand.runde }));
  const weg = verluste(kampagne, [...(zustand.verloren ?? []), ...zustand.einheiten.filter(u => einheiten[u.typ]?.sonder)]);
  return {
    ...kampagne, kader: ohneVerlorene(reserve, weg), ...(weg.length ? { verloren: weg } : {}),
    tafel: [...kampagne.tafel, ...[...zustand.gefallene.filter(g => g.seite === kampagne.seite), ...rest].map(g => ({ ...g, mission }))],
    benannt: zustand.benannt[kampagne.seite],
  };
}
