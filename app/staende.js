// Speicherplätze sowie Export und Import. Ohne Browseroberfläche, damit es sich prüfen lässt.
import { tx } from './sprache.js';
import { FORMAT, SONDERBAU, WELTRAUMWAFFE } from '../regeln/regeln.js';
export const PLAETZE = 3;
const STUFEN = ['leicht', 'mittel', 'schwer'];
const ART = 'battle-spielstand', SCHRITTE = ['zug', 'uebergabe', 'angriff', 'weitergabe', 'ende'];
const ganz = n => Number.isSafeInteger(n), liste = Array.isArray, seite = s => s === 'A' || s === 'B';
// Ältere Spielstände haben diese Felder nicht.
const technik = (L, D) => L == null || (liste(L) && L.every(k => Object.hasOwn(D.technik ?? {}, k)));
const erfahrung = (u, D) => [u.ep, u.abschuesse, u.name, u.missionen].every(n => n == null || (ganz(n) && n >= 0)) && technik(u.kann, D);

// Bau einer Sondereinheit: nur in einem Sondergebäude und nur für dessen Besitzer
const sonderbauGut = (g, D) => (g.seit == null || ganz(g.seit)) && (g.bau == null || (g.art in SONDERBAU && g.bau.seite === g.seite && seite(g.seite) && Boolean(D.einheiten[g.bau.typ]?.sonder) && ganz(g.bau.fertig)));
const im = z => q => ganz(q?.x) && ganz(q?.y) && q.x >= 0 && q.y >= 0 && q.x < z.breite && q.y < z.hoehe; // auf der Karte
const veteran = (u, D) => u && Object.hasOwn(D.einheiten, u.typ) && ganz(u.ep) && erfahrung(u, D);
const standGut = (s, D) => s?.seite === 'A' && (s.verloren == null || (liste(s.verloren) && s.verloren.every(n => Object.hasOwn(D.einheiten, n)))) && ganz(s.benannt) && technik(s.technik, D) && [s.forschung, s.vorrat].every(n => n == null || (ganz(n) && n >= 0)) && (s.funde == null || (liste(s.funde) && s.funde.every(n => typeof n === 'string' && /^[a-z]\d+$/.test(n)))) && liste(s.kader) && s.kader.every(u => veteran(u, D))
  && liste(s.tafel) && s.tafel.every(g => veteran(g, D) && seite(g.seite) && ganz(g.runde) && typeof g.mission === 'string');
/** Fortschritt der Kampagne, siehe fortschritt.js. namen sind alle bekannten Missionen. */
const bilanzGut = (b, namen) => b && typeof b === 'object' && !liste(b) && Object.entries(b).every(([n, q]) => namen.includes(n) && q && [q.runde, q.verluste, q.abschuesse].every(w => ganz(w) && w >= 0));
export const kampagneGut = (k, D, namen) => Boolean(k && liste(k.erledigt) && k.erledigt.every(n => namen.includes(n)) && new Set(k.erledigt).size === k.erledigt.length && bilanzGut(k.bilanz, namen) && STUFEN.includes(k.stufe) && standGut(k.stand, D) && [undefined, 'festung', 'lager'].includes(k.sprengkopf));

// Ein angekündigter Schlag ohne waffe stammt aus einem älteren Spielstand und darf so bleiben.
const schlagGut = q => (q.art !== 'orbital' ? q.waffe === undefined && q.richtung === undefined
  : (q.waffe === undefined || Object.values(WELTRAUMWAFFE).includes(q.waffe)) && (q.waffe === 'staebe' ? [0, 1, 2].includes(q.richtung) : q.richtung === undefined));
const maske = (L, z) => liste(L) && L.length === z.hoehe && L.every(r => typeof r === 'string' && r.length === z.breite);
// Sprengkopf: liegt auf der Karte oder wird von einem vorhandenen Fahrzeug getragen
const kopfGut = (k, z) => im(z)(k) && ganz(k.stand) && k.stand >= 0 && (k.traeger == null || z.einheiten.some(u => u.id === k.traeger)) && (k.seite == null || seite(k.seite)) && (k.rest == null || (ganz(k.rest) && k.rest >= 0)) && [undefined, true].includes(k.gezuendet)
  && (k.gesehen == null || (typeof k.gesehen === 'object' && [k.gesehen.A, k.gesehen.B].every(q => q == null || im(z)(q))));
/** Prüft eine Partie. Ergebnis: null oder ein verständlicher Grund, warum sie nicht geht. */
export function mangel(p, D, karten) {
  const z = p?.zustand;
  if (!z || typeof z !== 'object') return tx('Das ist kein Spielstand von Battle.');
  if (z.format !== FORMAT) return tx('Der Spielstand stammt aus einer anderen Fassung von Battle und lässt sich hier nicht öffnen.');
  const gut = karten.includes(z.karte) && SCHRITTE.includes(p.schritt) && [p.zuege, p.angriffe].every(L => liste(L) && L.every(b => b && typeof b === 'object')) && (p.schritt !== 'ende' || z.sieger != null)
    && [undefined, 'B', 'wechsel'].includes(z.beginn) && (p.schritt !== 'weitergabe' || (p.bot == null && p.fern == null && z.beginn === 'wechsel' && z.phase === 1 && z.runde > 1))
    && [z.runde, z.phase, z.breite, z.hoehe, z.material?.A, z.material?.B].every(ganz) && [1, 2].includes(z.phase)
    && liste(z.gelaende) && z.gelaende.length === z.hoehe && z.gelaende.every(r => typeof r === 'string' && r.length === z.breite && [...r].every(g => Object.hasOwn(D.gelaende, g)))
    && liste(z.gebaeude) && z.gebaeude.every(g => ['hq', 'fabrik', 'mine', 'labor', 'damm', 'bunker', 'zentrum', 'hafen', 'festung', ...Object.keys(SONDERBAU)].includes(g?.art) && im(z)(g) && (g.seite == null || seite(g.seite)) && sonderbauGut(g, D))
    && liste(z.einheiten) && new Set(z.einheiten.map(u => u?.id)).size === z.einheiten.length && z.einheiten.every(im(z)) && z.einheiten.every(u => Object.hasOwn(D.einheiten, u.typ) && seite(u.seite) && (u.wechselt == null || ganz(u.wechselt)) && (u.verlassen == null || (u.verlassen === true && u.freund === true)) && (u.sprit == null || (ganz(u.sprit) && u.sprit >= 0)) && [u.id, u.x, u.y, u.lp].every(ganz) && erfahrung(u, D))
    && (z.gefallene == null || (liste(z.gefallene) && z.gefallene.every(g => g && Object.hasOwn(D.einheiten, g.typ) && seite(g.seite) && ganz(g.runde) && erfahrung(g, D))))
    && (z.technik == null || [z.technik.A, z.technik.B].every(L => liste(L) && technik(L, D)))
    && (p.freunde == null || (liste(p.freunde.zuege) && liste(p.freunde.angriffe)))
    && (z.benannt == null || [z.benannt.A, z.benannt.B].every(ganz))
    && (z.ziel == null || (['erreichen', 'halten', 'hq', 'flut', 'sprengkopf'].includes(z.ziel.art) && (z.ziel.art !== 'sprengkopf' || z.sprengkopf != null) && seite(z.ziel.seite) && ganz(z.ziel.runde) && (z.ziel.retten == null || ganz(z.ziel.retten)) && (z.ziel.art !== 'flut' || (ganz(z.ziel.anzahl) && z.flut != null && z.gebaeude.some(g => g.art === 'damm'))) && (z.ziel.art !== 'erreichen' || (ganz(z.ziel.x) && ganz(z.ziel.y) && (z.ziel.anzahl == null || ganz(z.ziel.anzahl))))
      && (z.ziel.wer == null || z.ziel.wer === 'herz' || D.einheiten[z.ziel.wer]?.antrieb === 'schiff')))
    && (p.kampagne == null || (kampagneGut(p.kampagne, D, karten) && karten.includes(p.kampagne.mission) && liste(p.kampagne.reserve) && p.kampagne.reserve.every(u => veteran(u, D)) && p.bot?.seite === 'B'))
    && (z.nebel == null || (z.nebel === true && [z.spuren?.A, z.spuren?.B].every(L => liste(L) && L.every(q => q && Object.hasOwn(D.einheiten, q.typ) && [q.id, q.x, q.y, q.runde].every(ganz)))))
    && (z.ausbau == null ? z.minen == null && z.sperren == null : z.ausbau === true && [z.minen, z.sperren].every(L => liste(L) && L.every(im(z))) && z.minen.every(m => seite(m.seite)))
    && (z.gesperrt == null || (typeof z.gesperrt === 'object' && Object.entries(z.gesperrt).every(([s, L]) => seite(s) && liste(L) && L.every(n => typeof n === 'string'))))
    && (z.orbital == null || (z.satellit != null && ganz(z.orbital.A) && ganz(z.orbital.B)))
    && (z.satellit == null ? z.signale == null && !z.gebaeude.some(g => g.art === 'zentrum') : z.ausbau === true && ganz(z.satellit.A) && ganz(z.satellit.B) && liste(z.signale) && z.signale.every(q => q && ['aufklaerung', 'stoerung', 'orbital'].includes(q.art) && seite(q.seite) && im(z)(q) && ganz(q.rest) && (q.ruht === undefined || (q.ruht === true && z.beginn === 'wechsel')) && schlagGut(q)))
    && (z.narben == null || (liste(z.narben) && z.narben.every(f => im(z)(f) && Object.values(WELTRAUMWAFFE).includes(f.waffe))))
    && (z.flut == null || maske(z.flut, z))
    && (z.wellen == null || (liste(z.wellen) && z.wellen.every(w => w && seite(w.seite) && ganz(w.runde) && liste(w.einheiten) && w.einheiten.every(u => u && Object.hasOwn(D.einheiten, u.typ) && ganz(u.x) && ganz(u.y)))))
    && (z.partei == null || [z.partei.A, z.partei.B].every(n => Object.values(SONDERBAU).includes(n)))
    && (z.zulage == null || [z.zulage.A, z.zulage.B].every(n => ganz(n) && n >= 0))
    && z.einheiten.every(u => (u.schock == null || (ganz(u.schock) && u.schock > 0)) && [undefined, true].includes(u.wurzelt))
    && [undefined, true].includes(z.einmalig) && (z.verloren == null || (liste(z.verloren) && z.verloren.every(v => v && Object.hasOwn(D.einheiten, v.typ) && seite(v.seite))))
    && [undefined, true].includes(z.meer) && [undefined, 'alt'].includes(z.bauwahl)
    && (z.sprengkopf == null || kopfGut(z.sprengkopf, z)) && (z.strahlung == null || maske(z.strahlung, z))
    && (z.fund == null || (ganz(z.fund.x) && ganz(z.fund.y) && typeof z.fund.gesichert === 'boolean')) && (z.misstrauen == null || ganz(z.misstrauen))
    && liste(z.wracks) && z.wracks.every(w => im(z)(w) && Object.hasOwn(D.einheiten, w.typ)) && (z.sieger == null || seite(z.sieger))
    && (p.bot == null || (seite(p.bot.seite) && STUFEN.includes(p.bot.stufe) && ganz(p.bot.saat)));
  return gut ? null : tx('Der Spielstand ist beschädigt.');
}
// Der letzte Kampf ist nur zum Ansehen da und würde ungeprüft übernommen, deshalb bleibt er draußen.
export const packe = (p, name) => JSON.stringify({ art: ART, format: p.zustand.format, name, partie: { ...p, letzte: null } });
/** Liest eine Datei. Wirft bei allem, was nicht geht, einen Fehler mit verständlichem Text. */
export function entpacke(text, D, karten) {
  let d; try { d = JSON.parse(text); } catch { throw new Error(tx('Das ist kein Spielstand von Battle.')); }
  if (d?.art !== ART) throw new Error(tx('Das ist kein Spielstand von Battle.'));
  const { kampagne, fern, ...rest } = d.partie ?? {}, partie = { ...rest, letzte: null }, m = mangel(partie, D, karten);
  if (m) throw new Error(m);
  return { name: String(d.name ?? 'Import').slice(0, 30), partie };
}
