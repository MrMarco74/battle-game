// Fragt die Homepage, ob es eine neuere Fassung gibt. Gelesen wird nur eine Versionsangabe, nie ein Text oder eine Adresse zum Anzeigen.
// Die Anfrage trägt weder Kennung noch Versionsnummer, Cookies oder Referrer. Heruntergeladen wird nichts.
import { VERSION } from './version.js';
import { VORSATZ, PROBE } from './vorsatz.js';

export const HOMEPAGE = 'https://battle-ironbloom.de/';
const QUELLE = `${HOMEPAGE}version.json`, HOECHSTENS = 1000, FRIST = 5000, ABSTAND = 1500;
const MERKER = `${VORSATZ}.neufassung`;

/** JJJJ-MM-TT, wahlweise mit einem Kleinbuchstaben. Solche Angaben lassen sich als Text vergleichen: 2026-12-29 < 2026-12-29d < 2026-12-31 */
export const gueltig = v => typeof v === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])[a-z]?$/.test(v);
/** Bewertet die Antwort: { art: 'neuer', version }, { art: 'aktuell' }, { art: 'keine' } (nichts veröffentlicht) oder null (unbrauchbar) */
export function bewerte(text, eigene = VERSION) {
  if (typeof text !== 'string' || text.length > HOECHSTENS) return null;
  let j; try { j = JSON.parse(text); } catch { return null; }
  if (!j || typeof j !== 'object' || Array.isArray(j) || !Object.hasOwn(j, 'browser')) return null;
  if (j.browser === null) return { art: 'keine' };
  if (!gueltig(j.browser) || !gueltig(eigene)) return null;
  return j.browser > eigene ? { art: 'neuer', version: j.browser } : { art: 'aktuell' };
}
/** Liest höchstens HOECHSTENS Bytes, egal was der Server verspricht */
async function lies(antwort) {
  const leser = antwort.body.getReader(), teile = new Uint8Array(HOECHSTENS); let n = 0;
  for (;;) {
    const { done, value } = await leser.read(); if (done) return new TextDecoder().decode(teile.subarray(0, n));
    if (n + value.length > HOECHSTENS) throw new Error('Antwort zu groß');
    teile.set(value, n); n += value.length;
  }
}
/** Fragt nach. Wirft nie: Fehler, Zeitablauf und unbrauchbare Antworten ergeben null. Die Frist gilt auch für das Lesen. */
export async function frage({ holen = fetch, eigene = VERSION, frist = FRIST } = {}) {
  if (PROBE) return null;
  const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), frist);
  try {
    const a = await holen(QUELLE, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error', priority: 'low', signal: ab.signal });
    return a.ok ? bewerte(await lies(a), eigene) : null;
  } catch { return null; } finally { clearTimeout(uhr); ab.abort(); }
}

export const an = () => { try { return localStorage.getItem(MERKER) !== 'aus'; } catch { return true; } };
export const schalte = ein => { try { if (ein) localStorage.removeItem(MERKER); else localStorage.setItem(MERKER, 'aus'); } catch { /* gilt dann nur nicht */ } };

let ergebnis = null;
export const merke = e => { if (e) ergebnis = e; };
/** Neuere Fassung für den Startbildschirm oder null */
export const neuere = () => (an() && ergebnis?.art === 'neuer' ? ergebnis.version : null);
/** Einmal je Programmstart, mit Abstand zum fertigen Startbildschirm. Kehrt sofort zurück; melde läuft nur, wenn etwas vorliegt. */
export function pruefeSpaeter(melde, { warte = setTimeout, ...rest } = {}) {
  if (PROBE || !an()) return;
  warte(async () => { if (!an()) return; const e = await frage(rest); if (e) { merke(e); melde(); } }, ABSTAND);
}
