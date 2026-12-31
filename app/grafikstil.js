// Auswahl des Grafikstils: Was gilt gerade, was steht im Menü, was wird gespeichert. Kein Zugriff auf die Seite, damit Tests alles prüfen können.
import { VORSATZ } from './vorsatz.js';
export const ORT = `${VORSATZ}.grafikstil`, SPAR = `${VORSATZ}.grafikstil.spar`, ZURUECK = `${VORSATZ}.zurueck`;
export const STANDARD = { kennung: 'standard', name: 'Heute', text: 'Das ursprüngliche Aussehen von Battle.', fertig: true };
/** Voreinstellung für alle, die noch nichts gewählt haben: im Browser am schnellsten bereit und am sparsamsten mit Speicher (Messung 30.12.2026) */
export const VORGABE = 'voxel';

/**
 * stile: Verzeichnis, adresse: location.search, lager: localStorage, handy: Gerät mit Fingerbedienung
 *   ?stil=<kennung>  gilt vor der gespeicherten Wahl, ohne sie zu ändern. standard zeigt das ursprüngliche Aussehen
 *   ?spar, ?spar=0   Sparstufe an oder aus, ebenso ohne zu speichern
 *   ?stilwahl        Prüfschalter: zeigt auch unfertige Stile im Menü
 *   nur2d: Gerät ohne WebGL 2, dann gelten nur Stile mit eigener Karte · schwach: Grafikchip zu langsam für 3D, dann ist ein solcher Stil die Voreinstellung
 */
export function macheAuswahl({ stile, adresse = '', lager = null, handy = false, vorgabe = VORGABE, nur2d = false, schwach = false }) {
  if (nur2d) stile = stile.filter(s => s.ohne3d);
  if (nur2d || schwach) vorgabe = stile.find(s => s.ohne3d && s.fertig)?.kennung ?? vorgabe;
  const grund = nur2d && stile.length ? [] : [STANDARD]; // das ursprüngliche Aussehen braucht 3D
  const q = new URLSearchParams(adresse), alle = q.has('stilwahl');
  const lies = ort => { try { return lager?.getItem(ort) ?? null; } catch { return null; } };
  const waehlbar = () => { const L = stile.filter(s => s.fertig || alle); return L.length ? [...grund, ...L] : []; };
  const ausAdresse = () => { const k = q.get('stil'); return k === STANDARD.kennung && grund.length ? STANDARD : stile.find(s => s.kennung === k) ?? null; };
  /** Gespeicherte Wahl. Unbekannte und nicht mehr angebotene Stile gelten still als Voreinstellung */
  const gespeichert = () => { const L = waehlbar(), hol = k => L.find(s => s.kennung === k); return hol(lies(ORT)) ?? hol(vorgabe) ?? STANDARD; };
  const aktuell = () => ausAdresse() ?? gespeichert();
  return {
    aktuell, gespeichert,
    /** Stile fürs Menü mit Standard an erster Stelle, leer solange keiner fertig ist */
    angebot: waehlbar,
    /** true, wenn die Adresse den Stil bestimmt */
    get fest() { return ausAdresse() !== null; },
    spar() {
      const s = aktuell(); if (s === STANDARD) return false; if (q.has('spar')) return q.get('spar') !== '0';
      const w = lies(SPAR); return w === 'an' || (w !== 'aus' && handy && s.spar === 'leicht');
    },
    /** Speichert die Wahl. false: Der Browser speichert nichts */
    merke(kennung, spar = null) {
      if (!waehlbar().some(s => s.kennung === kennung)) return false;
      try { lager.setItem(ORT, kennung); if (spar !== null) lager.setItem(SPAR, spar ? 'an' : 'aus'); return lager.getItem(ORT) === kennung; } catch { return false; }
    },
    /** Adresse, die den Stil bestimmt, ohne etwas zu speichern */
    mitStil(kennung) { const n = new URLSearchParams(this.ohneStil()); n.set('stil', kennung); return '?' + n; },
    /** Adresse für das Neuladen: ohne ?stil und ?spar, damit die neue Wahl gilt */
    ohneStil() { const n = new URLSearchParams(q); n.delete('stil'); n.delete('spar'); const t = n.toString().replace(/=(?=&|$)/g, ''); return t ? '?' + t : ''; },
  };
}
