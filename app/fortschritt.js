// Fortschritt der Kampagne: { erledigt: ['m1', …], stufe, stand, bilanz: { m1: { runde, verluste, abschuesse } } }.
// Ohne Oberfläche, damit es sich prüfen lässt. Nichts wird verändert, es kommen immer neue Stände zurück.

/** Frühere Fassungen zählten nur eine Missionsnummer. Diese Reihenfolge gehört zu ihnen und bleibt für immer so. */
export const FRUEHER = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10'];
const ganz = n => Number.isSafeInteger(n) && n >= 0;

/** Rechnet einen alten Stand um, auch den eines laufenden Einsatzes. Neues und Unverständliches bleibt, wie es ist. */
export function hebeAn(k) {
  if (!k || typeof k !== 'object' || Array.isArray(k.erledigt) || !ganz(k.mission) || k.mission > FRUEHER.length) return k;
  const { mission, stand, ...rest } = k, tafel = Array.isArray(stand?.tafel) ? stand.tafel.map(g => (g && ganz(g.mission) ? { ...g, mission: FRUEHER[g.mission] ?? '' } : g)) : stand?.tafel;
  return { ...rest, erledigt: FRUEHER.slice(0, mission), stand: { ...stand, tafel }, bilanz: {}, ...('reserve' in k ? { mission: FRUEHER[mission] } : {}) };
}

export const erledigt = (k, name) => k.erledigt.includes(name);
/** Die nächste Pflichtmission. Kommen später Missionen davor dazu, geht eine laufende Kampagne trotzdem vorn weiter. */
export function naechste(k, M) {
  const letzte = M.reduce((n, m, i) => (!m.neben && erledigt(k, m.datei) ? i : n), -1);
  return M.find((m, i) => i > letzte && !m.neben) ?? null;
}
/** Die Pflichtmission, zu der die Überschrift der Weltkarte gehört: die nächste, nach dem Ende der Kampagne die erste übersprungene (Akt 4 kam erst später dazu). */
export const offenePflicht = (k, M) => naechste(k, M) ?? M.find(m => !m.neben && !erledigt(k, m.datei)) ?? null;
/** Der Nebenkampf um den letzten Sprengkopf. k.sprengkopf sagt, wo er gezündet hat: 'festung' oder 'lager'. Ältere Stände kennen das Feld nicht. */
export const SPRENGKOPF = 'p5';
/** Im eigenen Lager gezündet: Der Kampf ist vorbei, ohne gewonnen zu sein, und kommt nicht wieder. */
export const verloren = (k, name) => name === SPRENGKOPF && k.sprengkopf === 'lager' && !erledigt(k, name);
/** Wo er gezündet hat. Steht der Ausgang fest, ändert ihn kein späterer Kampf mehr. */
export const nachZuendung = (k, ort) => ({ ...k, sprengkopf: k.sprengkopf ?? ort });
/** erledigt, offen, gesperrt oder verloren. Nebenkämpfe öffnen sich nach der Mission in „ab“ und bleiben offen.
    laeuft ist die Mission eines angefangenen Kampfes: Er bleibt offen, auch wenn ein Update neue Missionen davor gesetzt hat. */
export function lage(k, m, M, laeuft = null) {
  if (erledigt(k, m.datei)) return 'erledigt';
  if (verloren(k, m.datei)) return 'verloren';
  if (m.datei === laeuft) return 'offen';
  if (m.neben) return erledigt(k, m.ab) ? 'offen' : 'gesperrt';
  const n = naechste(k, M); return !n || M.indexOf(m) <= M.indexOf(n) ? 'offen' : 'gesperrt';
}
/** Was von einem gewonnenen Kampf in Erinnerung bleibt. */
export const bilanzVon = (z, seite) => ({ runde: z.runde, verluste: z.gefallene.filter(g => g.seite === seite).length, abschuesse: z.gefallene.filter(g => g.seite !== seite).length });
export const nachSieg = (k, name, stand, bilanz) => ({ erledigt: [...new Set([...k.erledigt, name])], stufe: k.stufe, stand, bilanz: { ...k.bilanz, [name]: bilanz }, ...(k.sprengkopf ? { sprengkopf: k.sprengkopf } : {}) });
