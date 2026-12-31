// Sprache der Anzeige. Der deutsche Text steht im Programm und ist zugleich der Schlüssel: tx('Menü') oder tx`Runde ${n}` (Schlüssel „Runde {0}“).
// Übersetzungen liegen je Sprache in app/sprachen/<sprache>/ als flache Listen „deutscher Text: Übersetzung“. Fehlt ein Eintrag, erscheint der deutsche Text.
// Gewechselt wird nur durch neues Laden. Spielstände, Züge, Prüfsummen und Regeln kennen keine Sprache: Übersetzt wird erst bei der Ausgabe.
import { VORSATZ } from './vorsatz.js';
import OBERFLAECHE from './sprachen/en/oberflaeche.js';
import DATEN from './sprachen/en/daten.js';
import MISSIONEN from './sprachen/en/missionen.js';

export const SPRACHEN = { de: 'Deutsch', en: 'English' };
const ORT = `${VORSATZ}.sprache`, WOERTER = { en: Object.assign(Object.create(null), OBERFLAECHE, DATEN, MISSIONEN) };

/** Adresse vor Einstellung vor Browser. Ohne Browser (Tests, Werkzeuge) deutsch. */
export function waehle(adresse, gespeichert, browser) {
  const a = new URLSearchParams(adresse ?? '').get('sprache');
  return Object.hasOwn(SPRACHEN, a) ? a : Object.hasOwn(SPRACHEN, gespeichert) ? gespeichert : browser === undefined || /^de\b/i.test(browser) ? 'de' : 'en';
}
const gemerkt = () => { try { return localStorage.getItem(ORT); } catch { return null; } };
export const SPRACHE = typeof document === 'undefined' ? 'de' : waehle(location.search, gemerkt(), navigator.language || 'de');
/** Kennung für Datum und Zahlen */
export const REGION = { de: 'de-DE', en: 'en-US' }[SPRACHE];
/** true, wenn die Wahl gespeichert ist */
export const merke = s => { try { localStorage.setItem(ORT, s); return localStorage.getItem(ORT) === s; } catch { return false; } };
/** Die Adresse ohne ?sprache=…, sonst bliebe sie stärker als die Wahl */
export function ohneSprache(url) { const u = new URL(url); u.searchParams.delete('sprache'); return u.href; }

const W = WOERTER[SPRACHE] ?? null, fehlt = new Set();
/** Als Vorlage tx`…${wert}…` oder als Aufruf tx('…'). Werte setzt die Übersetzung an {0}, {1} … ein, die Reihenfolge ist frei. */
export function tx(s, ...werte) {
  const k = typeof s === 'string' ? s : s.length === 1 ? s[0] : s.reduce((a, t, i) => a + `{${i - 1}}` + t);
  let t = k; if (W) { t = W[k]; if (t === undefined) { t = k; if (/\p{L}{2}/u.test(k)) fehlt.add(k); } }
  return werte.length ? t.replace(/\{(\d+)\}/g, (_, i) => werte[i]) : t;
}
/** Gleiches deutsches Wort, andere Bedeutung: Schlüssel „bereich|Text“, deutsch erscheint nur „Text“. */
export const txIn = (bereich, s) => W?.[`${bereich}|${s}`] ?? s;
/** Schlüssel ohne Übersetzung, für Tests im Browser */
export const fehlende = () => [...fehlt];

const da = s => W?.[s] ?? s;
/** Meldungen der Regeln: „Unerlaubter Befehl: Weg“. Beide Teile werden einzeln übersetzt. Unbekanntes, etwa vom Browser, bleibt stehen. */
export const txMeldung = s => { s = String(s ?? ''); if (!W || W[s] !== undefined) return da(s); const i = s.indexOf(': '); return i < 0 ? s : `${da(s.slice(0, i))}: ${txMeldung(s.slice(i + 2))}`; };
/** Beinamen: Sind alle vergeben, zählt eine Nummer weiter („Grauer Wolf 2“). */
export const txName = s => { if (!s || !W || W[s] !== undefined) return s && da(s); const i = s.lastIndexOf(' '); return i < 0 ? tx(s) : tx(s.slice(0, i)) + s.slice(i); };

/** Kopie mit übersetzten Texten in den genannten Feldern. Das Vorbild bleibt unverändert: Aus den Spieldaten entsteht die Prüfsumme der Fernpartie. */
export function txTief(o, felder) {
  if (!W) return o;
  const geh = (v, an) => typeof v === 'string' ? (an && v ? tx(v) : v) : Array.isArray(v) ? v.map(x => geh(x, an)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, geh(x, felder.includes(k))])) : v;
  return geh(o, false);
}
if (typeof document !== 'undefined') { document.documentElement.lang = SPRACHE; for (const e of document.querySelectorAll('[aria-label]')) e.setAttribute('aria-label', tx(e.getAttribute('aria-label'))); }
