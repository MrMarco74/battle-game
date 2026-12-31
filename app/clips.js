// Wann welcher kurze Clip läuft. Ohne Oberfläche, damit es sich prüfen lässt. Regeln und Spielstände bleiben unberührt.
const LEGENDE = 4;
/** Film der Seite, die feuert. Ohne Waffe: angekündigter Schlag aus einem älteren Spielstand. */
export const WAFFENFILM = { staebe: 'orbital_staebe', laser: 'orbital_laser', komet: 'orbital_saat', undefined: 'orbitalschlag' };
/** Der Laserfilm zeigt das Innere des Kerns, der den Befehl gibt. Dorthin führt die Kampagne erst mit dem Sieg in der letzten Mission,
 *  dann läuft auch der Film „sieg“. frei sind die freigespielten Videos (sie überdauern eine neue Kampagne), erledigt die gewonnenen Missionen.
 *  Wer den Laserfilm schon gesehen hat, behält ihn. */
export const kenntKern = (frei, erledigt = []) => frei.includes('sieg') || frei.includes('orbital_laser') || erledigt.includes('m10');
/** Film zu einer Weltraumwaffe. Vorher zeigt der Laser den neutralen Film. */
export const waffenfilm = (waffe, kern = false) => (waffe === 'laser' && !kern ? WAFFENFILM.undefined : WAFFENFILM[waffe]);

/**
 * Clip zu einem Ereignis der Wiedergabe oder null. seite ist, wer zuschaut (A oder B), null heißt: beide an einem Gerät.
 * Gezeigt wird nur, was diese Seite selbst erreicht hat. Eine Weltraumwaffe sehen ohnehin alle. kern: siehe kenntKern.
 */
export function clipZu(e, vorher, seite, einheiten, kern = false) {
  const unser = s => seite === null || s === seite;
  if (e.art === 'einschlag') return waffenfilm(e.waffe, kern);
  if (e.art === 'satellit' && e.einsatz === 'aufklaerung' && unser(e.seite)) return 'satellit_all';
  if (e.art === 'eingenommen') return unser(e.seite) && vorher.gebaeude.some(g => g.x === e.x && g.y === e.y && g.art === 'zentrum') ? 'satelliten' : null;
  if (e.art === 'befoerdert' && e.rang === LEGENDE) { // Das Bild zeigt einen Panzer der Menschen
    const u = vorher.einheiten.find(v => v.id === e.id); return u?.seite === 'A' && !u.freund && unser('A') && einheiten[u.typ]?.partei === 'menschen' ? 'legende' : null;
  }
  return null;
}
/** Kurzer Clip nach dem Sieg, steht als clipSieg an der Mission. Ein eigener Film (filmSieg) geht vor. */
export const clipNachMission = m => (m.filmSieg ? null : m.clipSieg ?? null);
/** Beim allerersten Mal läuft die lange Fassung <name>_lang, sofern es eine gibt, danach der kurze Clip. je sind alle je gezeigten Clips. */
export const fassung = (name, { filme, je }) => (filme[`${name}_lang`] && !je.includes(`${name}_lang`) ? `${name}_lang` : name);
export const mussSpielen = (name, { an, gesehen }) => an && !gesehen.includes(name);
/** Freigespielte Videos aus allen Merklisten, ohne die Endung _lang. Das Intro ist immer dabei. */
export const freigespielt = (...listen) => [...new Set(['intro', ...listen.flat().map(n => n.replace(/_lang$/, ''))])];
/** Einträge für das Menü „Videos“: erst die Filme, dann die Clips. Die lange Fassung läuft, sobald sie einmal zu sehen war. gesamt zählt auch die noch verschlossenen. */
export function videoliste({ filme, frei, je }) {
  const alle = Object.keys(filme).filter(n => !n.endsWith('_lang')), namen = {}, L = [];
  for (const kurz of [false, true]) for (const n of alle) {
    if (Boolean(filme[n].kurz) !== kurz || !frei.includes(n)) continue;
    const zahl = namen[filme[n].name] = (namen[filme[n].name] ?? 0) + 1; // Je nach Entscheidung gibt es einen Film in zwei Fassungen
    L.push({ name: n, film: je.includes(`${n}_lang`) ? `${n}_lang` : n, titel: filme[n].name + (zahl > 1 ? ` (${zahl})` : '') });
  }
  return { videos: L, gesamt: alle.length };
}
