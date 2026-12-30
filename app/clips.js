// Wann welcher kurze Clip läuft. Ohne Oberfläche, damit es sich prüfen lässt. Regeln und Spielstände bleiben unberührt.
const LEGENDE = 4;

/**
 * Clip zu einem Ereignis der Wiedergabe oder null. seite ist, wer zuschaut (A oder B), null heißt: beide an einem Gerät.
 * Gezeigt wird nur, was diese Seite selbst erreicht hat. Den Orbitalschlag sehen ohnehin alle.
 */
export function clipZu(e, vorher, seite, einheiten) {
  const unser = s => seite === null || s === seite;
  if (e.art === 'einschlag') return 'orbitalschlag';
  if (e.art === 'satellit' && e.einsatz === 'aufklaerung' && unser(e.seite)) return 'satellit_all';
  if (e.art === 'eingenommen') return unser(e.seite) && vorher.gebaeude.some(g => g.x === e.x && g.y === e.y && g.art === 'zentrum') ? 'satelliten' : null;
  if (e.art === 'befoerdert' && e.rang === LEGENDE) { // Das Bild zeigt einen Panzer der Menschen
    const u = vorher.einheiten.find(v => v.id === e.id); return u?.seite === 'A' && !u.freund && unser('A') && einheiten[u.typ]?.partei === 'menschen' ? 'legende' : null;
  }
  return null;
}
/** Das eroberte Gebiet gehört ans Ende eines Aktes, aber nur gegen Maschinen und nur, wenn dort kein eigener Film läuft. */
export function clipNachMission(m, M) {
  const letzte = M.filter(q => q.akt === m.akt && !q.neben).at(-1);
  return m === letzte && !m.filmSieg && !m.gegner ? 'gebiet_erobert' : null;
}
export const mussSpielen = (name, { an, gesehen }) => an && !gesehen.includes(name);
