// Speicherplätze sowie Export und Import. Ohne Browseroberfläche, damit es sich prüfen lässt.
import { FORMAT } from '../regeln/regeln.js';
export const PLAETZE = 3;
const ART = 'battle-spielstand', SCHRITTE = ['zug', 'uebergabe', 'angriff', 'ende'];
const ganz = n => Number.isSafeInteger(n), liste = Array.isArray, seite = s => s === 'A' || s === 'B';
// Ältere Spielstände haben diese Felder nicht.
const erfahrung = u => [u.ep, u.abschuesse, u.name, u.missionen].every(n => n == null || (ganz(n) && n >= 0));

/** Prüft eine Partie. Ergebnis: null oder ein verständlicher Grund, warum sie nicht geht. */
export function mangel(p, D, karten) {
  const z = p?.zustand;
  if (!z || typeof z !== 'object') return 'Das ist kein Spielstand von Battle.';
  if (z.format !== FORMAT) return 'Der Spielstand stammt aus einer anderen Fassung von Battle und lässt sich hier nicht öffnen.';
  const gut = karten.includes(z.karte) && SCHRITTE.includes(p.schritt) && liste(p.zuege) && liste(p.angriffe)
    && [z.runde, z.phase, z.breite, z.hoehe, z.material?.A, z.material?.B].every(ganz)
    && liste(z.gelaende) && z.gelaende.length === z.hoehe && z.gelaende.every(r => typeof r === 'string' && r.length === z.breite && [...r].every(g => Object.hasOwn(D.gelaende, g)))
    && liste(z.gebaeude) && z.gebaeude.every(g => ['hq', 'fabrik', 'mine'].includes(g.art) && ganz(g.x) && ganz(g.y) && (g.seite == null || seite(g.seite)))
    && liste(z.einheiten) && z.einheiten.every(u => Object.hasOwn(D.einheiten, u.typ) && seite(u.seite) && [u.id, u.x, u.y, u.lp].every(ganz) && erfahrung(u))
    && (z.gefallene == null || (liste(z.gefallene) && z.gefallene.every(g => g && Object.hasOwn(D.einheiten, g.typ) && seite(g.seite) && ganz(g.runde) && erfahrung(g))))
    && (z.benannt == null || [z.benannt.A, z.benannt.B].every(ganz))
    && liste(z.wracks) && (z.sieger == null || seite(z.sieger))
    && (p.bot == null || (seite(p.bot.seite) && ['leicht', 'mittel', 'schwer'].includes(p.bot.stufe) && ganz(p.bot.saat)));
  return gut ? null : 'Der Spielstand ist beschädigt.';
}
// Der letzte Kampf ist nur zum Ansehen da und würde ungeprüft übernommen, deshalb bleibt er draußen.
export const packe = (p, name) => JSON.stringify({ art: ART, format: p.zustand.format, name, partie: { ...p, letzte: null } });
/** Liest eine Datei. Wirft bei allem, was nicht geht, einen Fehler mit verständlichem Text. */
export function entpacke(text, D, karten) {
  let d; try { d = JSON.parse(text); } catch { throw new Error('Das ist kein Spielstand von Battle.'); }
  if (d?.art !== ART) throw new Error('Das ist kein Spielstand von Battle.');
  const partie = { ...d.partie, letzte: null }, m = mangel(partie, D, karten);
  if (m) throw new Error(m);
  return { name: String(d.name ?? 'Import').slice(0, 30), partie };
}
