// Installation und Aktualisierung als App. Nur unter HTTPS: Im Windows-Paket (http://localhost)
// käme sonst nach einem neuen Paket noch die alte Fassung. Zum Prüfen dort: ?pwa anhängen.
import { tx } from './sprache.js';

export const moeglich = 'serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('pwa'));
export const istApp = () => navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
/** iPhone-App vom Startbildschirm: iOS meldet die Seite manchmal um die Höhe der Statusleiste zu kurz,
 *  unten bliebe ein leerer Streifen. Die Differenz steht in --luecke, stil.css verlängert damit alles Feste. */
export const iosLuecke = (hoch, quer, breite, hoehe) => { const d = (breite > hoehe ? Math.min(hoch, quer) : Math.max(hoch, quer)) - hoehe; return d > 0 && d <= 80 ? d : 0; };
if (typeof navigator !== 'undefined' && navigator.standalone === true) {
  const miss = () => document.documentElement.style.setProperty('--luecke', iosLuecke(screen.height, screen.width, innerWidth, innerHeight) + 'px');
  miss(); addEventListener('resize', miss); addEventListener('pageshow', miss);
}
export const kannInstallieren = () => moeglich && !istApp() && /iPhone|iPad/.test(navigator.userAgent);
let gefunden = null, anmeldung = null, bereit = false, melder = () => {}, warNeu = false;
export const beiStand = f => { melder = f; };
/** Kurzer Text für den Startbildschirm. */
export const standText = () => (!moeglich ? '' : anmeldung?.waiting ? tx('Neue Fassung liegt bereit') : !bereit && anmeldung ? tx('Wird für das Spielen ohne Netz geladen …') : '');

export async function registriere() {
  if (!moeglich) return;
  try {
    anmeldung = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    bereit = !!anmeldung.active; melder();
    const folge = w => w?.addEventListener('statechange', () => { if (w.state === 'activated') bereit = true; melder(); });
    folge(anmeldung.installing); anmeldung.addEventListener('updatefound', () => { gefunden = anmeldung.installing; folge(gefunden); });
    navigator.storage?.persist?.().catch(() => {});
  } catch (e) { console.warn('App-Betrieb', e); }
}
const fertig = w => new Promise((gut, schlecht) => {
  const schau = () => { if (w.state === 'installed' || w.state === 'activated') gut(); else if (w.state === 'redundant') schlecht(new Error(tx('Die neue Fassung ließ sich nicht vollständig laden. Bitte später noch einmal versuchen.'))); };
  w.addEventListener('statechange', schau); schau();
});
/** true, wenn der Service Worker schon eine andere Fassung lädt oder bereithält */
export const holtSelbst = () => !!(anmeldung?.waiting || (anmeldung?.active && anmeldung.installing));
/** Lässt den Service Worker nachsehen, höchstens 5 Sekunden. Wirft nie. */
export const sieheNach = async () => { if (anmeldung) await Promise.race([anmeldung.update().catch(() => {}), new Promise(w => setTimeout(w, 5000))]); };
/** Sucht eine neue Fassung und lädt sie herunter. Ergebnis: true, wenn sie bereitliegt. */
export async function suche() {
  if (!anmeldung) return false;
  gefunden = anmeldung.installing;
  try { await anmeldung.update(); } catch { throw new Error(tx('Keine Verbindung zum Server. Bist du im Heimnetz oder per VPN verbunden?')); }
  // Scheitert das Laden sofort, ist „installing“ schon wieder leer. Deshalb zählt die gemeldete Fassung.
  await new Promise(w => setTimeout(w, 300));
  if (gefunden) await fertig(gefunden);
  return !!anmeldung.waiting;
}
/** Schaltet auf die bereitliegende Fassung um und lädt neu. */
export function uebernimm() {
  if (!anmeldung?.waiting) return location.reload();
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!warNeu) { warNeu = true; location.reload(); } });
  anmeldung.waiting.postMessage('uebernehmen');
}
