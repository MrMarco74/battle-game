// Bedienung und Ablauf einer Hotseat-Partie. Regeln stehen in regeln/, Darstellung in ansicht/.
import { SPRACHE, REGION, tx, txIn, txName, txTief, txMeldung, fehlende, ohneSprache, merke as merkeSprache } from './sprache.js';
import { macheRegeln, RUNDEN_MAX } from '../regeln/regeln.js';
import { rang, bonus, RAENGE as RANGNAMEN, SCHWELLEN, JE_RANG, nameVon as beiname, VETERAN } from '../regeln/erfahrung.js';
import { macheBot } from '../regeln/bot.js';
import { abstand, nachbarn } from '../regeln/hex.js';
import { SCHLAGFARBE } from '../ansicht/schlagfarbe.js';
import { STILE, ladeStil } from '../ansicht/stile/verzeichnis.js';
import { macheAuswahl, ZURUECK } from './grafikstil.js';
import { spiele as ton, tonAn, schalteTon, testeTon, musik, musikText, beiMusik, schalteMusik } from './ton.js';
import { VERSION } from './version.js';
import { VORSATZ, PROBE } from './vorsatz.js';
import * as pwa from './pwa.js';
import * as neufassung from './neufassung.js';
import { PLAETZE, mangel, kampagneGut, packe, entpacke } from './staende.js';
import { fuerImmerGefallen, belohne, erforschbar, spezialitaeten, FUNDE, neueKampagne, stelleAuf, trageNach, nachMission, fuerStufe, nachSprengkopf, nachVerlust, forsche, spezialisiere } from '../regeln/kampagne.js';
import { macheFernspiel } from './fernspiel.js';
import { hinweisHtml, tageHtml, tagesstand } from './leisten.js';
import { STUECKE, folgeVon, AKTE as AKTE_DE, MISSIONEN as MISSIONEN_DE, FILME as FILME_DE, FUNDTEXT as FUNDTEXT_DE } from './missionen.js';
import { clipZu, clipNachMission, fassung, mussSpielen, waffenfilm, kenntKern, freigespielt, videoliste } from './clips.js';
import { WAFFEN, richtungZu } from './schlagwahl.js';
import { aufstellung, waereDabei } from './sonderwahl.js';
import { hebeAn, erledigt, naechste, offenePflicht, lage, bilanzVon, nachSieg, nachZuendung, SPRENGKOPF } from './fortschritt.js';
import { ORTE, weltkarte, besitz } from './welt.js';
// Übersetzte Fassungen zum Anzeigen. Regeln, Computergegner, Spielstände und Fernpartien bekommen immer die deutschen Daten.
const AKTE = AKTE_DE.map(t => tx(t)), RAENGE = RANGNAMEN.map(t => tx(t)), FILME = txTief(FILME_DE, ['name', 'text']), FUNDTEXT = Object.fromEntries(Object.entries(FUNDTEXT_DE).map(([k, t]) => [k, tx(t)]));
const MISSIONEN = txTief(MISSIONEN_DE, ['name', 'auftrag', 'gegner', 'neu', 'vor', 'sieg', 'lager', 'niederlage', 'lohn', 'warnung', 'sonderHinweis', 'text']), nameVon = u => txName(beiname(u));
const mission = n => MISSIONEN.find(m => m.datei === n), NAMEN = MISSIONEN.map(m => m.datei);

const $ = id => document.getElementById(id);
const hole = async p => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
const PARTEI = { menschen: tx('Menschen'), maschinen: tx('Maschinen'), pflanzen: tx('Pflanzen') };
const SEITE = { A: { get name() { return PARTEI[p?.zustand?.partei?.A] ?? tx('Menschen'); }, zeichen: '▲' }, B: { get name() { return mission(p?.kampagne?.mission)?.gegner ?? PARTEI[p?.zustand?.partei?.B] ?? tx('Maschinen'); }, zeichen: '◆' } };
const ABLAGE = `${VORSATZ}.partie`, KAMPAGNE = `${VORSATZ}.kampagne`, EINSATZ = `${VORSATZ}.kampagne.partie`;
const GRUND = { hauptquartier: tx('Das Hauptquartier ist gefallen.'), vernichtet: tx('Der Gegner hat weder Einheiten noch Fabriken.'), rundengrenze: tx`Nach Runde ${RUNDEN_MAX} zählen Gebäude, dann der Wert der Einheiten.`, aufgegeben: tx('Die Gegenseite hat aufgegeben.'), erreicht: tx('Das Ziel ist erreicht.'), gehalten: tx('Die Stellung ist gehalten.'), flut: tx('Die Flut hat das Flussbett leer gespült.'), herzen: tx('Zu viele Wurzelherzen sind verloren.'), schiff: tx('Das Schiff ist verloren.'), zeit: tx('Die Zeit ist abgelaufen.'), festung: tx('Der Sprengkopf hat vor der Festung gezündet.'), lager: tx('Der Sprengkopf hat in deinem Lager gezündet.') };
const HELL = '#ffe08a', ROT = '#ff6a4a', BLAU = '#4fb4ff', GRUEN = '#8fe06a', GOLD = '#ffc25a';
const KARTEN = [
  { datei: 'abhang', name: tx('Der Abhang'), text: tx('Kurz. Keine Fabriken, gut zum Lernen.') },
  { datei: 'taeler', name: tx('Zwei Täler'), text: tx('Mittel. Je eine Fabrik, zwei freie Bergwerke, Gebirge in der Mitte. Der Rundenbeginn wechselt.') },
  { datei: 'senke', name: tx('Verseuchte Senke'), text: tx('Lang. Je eine Fabrik, dazu zwei freie Fabriken und zwei Bergwerke im verseuchten Land. Der Rundenbeginn wechselt.') },
  { datei: 'inselmeer', name: tx('Probekarte: Inselmeer'), text: tx('Zum Ausprobieren. Zwei Ufer, vier Inseln, dazu Schiffe, U-Boote, Abfangjäger und Bomber. Über tiefem Meer zählt der Treibstoff. Der Rundenbeginn wechselt.') },
  { datei: 'kronwerk', name: tx('Probekarte: Kronwerk'), text: tx('Zum Ausprobieren. Jede Partei hat ein Sondergebäude und kann dort ihre Sondereinheit bauen. Wer ein Kontrollzentrum hält, ruft einmal seine Weltraumwaffe. Auch die Pflanzen sind spielbar.'), parteien: true },
];
if (new URLSearchParams(location.search).has('bildrate')) KARTEN.push({ datei: '../messung/bildrate', name: tx('Bildratentest'), text: tx('18×24 Felder, 96 Einheiten. Nur zum Messen, B/s steht oben im Bild.') });
const STAERKE = { leicht: tx('Leicht'), mittel: tx('Mittel'), schwer: tx('Schwer') };
const BAU = { hq: tx('Hauptquartier'), fabrik: tx('Fabrik'), mine: tx('Bergwerk'), labor: tx('Labor'), damm: tx('Damm'), bunker: tx('Bunker'), zentrum: tx('Kontrollzentrum'), hafen: tx('Hafen'), ruestungswerk: tx('Rüstungswerk'), kernschmiede: tx('Kernschmiede'), mutterbaum: tx('Mutterbaum'), festung: tx('Festung') };

let fern = null;
let D, DT, R, ansicht = null, ansichtKarte = null;
// D: Spieldaten für die Regeln, DT: dieselben mit übersetzten Namen, nur zum Anzeigen.
// p: gespeicherte Partie. schritt: zug → uebergabe → angriff → (Auflösung) → zug … ende. Beim wechselnden Rundenbeginn zu zweit steht vor einer neuen Runde weitergabe: Das Gerät liegt noch beim Angreifer, es bewegt aber der andere. In Fernpartien: zug oder angriff → warten → (Auflösung) …
let p = null, wahl = null, ziel = null, fremd = null, spielt = false;

// ---- Speichern ----
let speicherfehler = false;
const sichere = () => { try { if (p.fern) return fern.sichere(p); localStorage.setItem(p.kampagne ? EINSATZ : ABLAGE, JSON.stringify(p)); } catch { speicherfehler = true; } };
const KARTENNAMEN = () => KARTEN.map(k => k.datei);
// Ergebnis: null (leer), { name, zeit, partie } oder { name, mangel, roh } für unlesbare Stände.
function leseStand(ort) {
  let roh; try { roh = localStorage.getItem(ort); } catch { return null; }
  if (!roh) return null;
  try {
    const d = JSON.parse(roh), partie = ort === ABLAGE || ort === EINSATZ ? d : d.partie; if (ort === EINSATZ && partie?.kampagne) partie.kampagne = hebeAn(partie.kampagne);
    const m = mangel(partie, D, ort === EINSATZ ? NAMEN : KARTENNAMEN());
    return m ? { name: d.name, mangel: m, roh } : { name: d.name, zeit: d.zeit, partie };
  } catch { return { mangel: tx('Der Spielstand ist beschädigt.'), roh }; }
}
const lies = () => { return leseStand(ABLAGE)?.partie ?? null; };

// ---- Computergegner: bekommt nur die offene Stellung, nie den verdeckten Plan ----
let denker = null, denkNr = 0;
const botDran = () => p?.bot && amZug() === p.bot.seite;
function denke(art) {
  // Im Nebel und bei Minen verlässt nur das die Hand, was diese Seite kennt. Der Bot filtert zusätzlich selbst.
  const s = art.endsWith('Zug') ? R.ziehende(p.zustand) : R.angreifende(p.zustand), auftrag = { nr: ++denkNr, D, art, zustand: R.sicht(p.zustand, s), stufe: p.bot.stufe, saat: p.bot.saat };
  const selbst = () => macheBot(D, R)[art](auftrag.zustand, auftrag.stufe, auftrag.saat);
  return new Promise((gut, schlecht) => {
    const ersatz = () => { denker?.terminate(); denker = null; try { gut(selbst()); } catch (e) { schlecht(e); } };
    try { denker ??= new Worker(new URL('./denker.js', import.meta.url), { type: 'module' }); } catch { return ersatz(); }
    denker.onerror = ersatz;
    denker.onmessage = ({ data }) => { if (data.nr === auftrag.nr) data.fehler ? ersatz() : gut(data.plan); };
    denker.postMessage(auftrag);
  });
}
async function botZieht() {
  const q = p; spielt = true; $('fuss').hidden = false; kopf(offen(), tx('Computer überlegt'), p.bot.seite);
  fuss(`${tx('<b>Der Computer überlegt</b>')}<br>${tx('Er plant verdeckt, genau wie du.')}`, []);
  try {
    const plan = await denke(p.schritt === 'zug' ? 'planeZug' : 'planeAngriff');
    if (p !== q) return; // inzwischen andere Partie
    if (p.schritt === 'zug') { p.zuege = plan; p.schritt = 'angriff'; sichere(); } else { p.angriffe = plan; spielt = false; return await loese(); }
  } finally { if (p === q) spielt = false; }
  await planer();
}
/** Verbündete planen vor dem Spieler, damit er ihre Züge sieht. Danach ist er dran. */
async function planer() {
  if (!p.freunde && p.zustand.einheiten.some(u => u.freund)) {
    const q = p, zug = p.schritt === 'zug'; spielt = true;
    try {
      const plan = await denke(zug ? 'freundZug' : 'freundAngriff'); if (p !== q) return;
      p.freunde = zug ? { zuege: plan, angriffe: [] } : { zuege: [], angriffe: plan }; sichere();
    } finally { if (p === q) spielt = false; }
  }
  zeichne();
}

// ---- Kleine Helfer für die Oberfläche ----
const knopf = (text, tu, { haupt = false, aus = false, kurz = null } = {}) => { const b = document.createElement('button'); if (kurz) { b.innerHTML = `<span class="lang">${text}</span><span class="kurz">${kurz}</span>`; b.setAttribute('aria-label', text); } else b.textContent = text; b.disabled = aus; if (haupt) b.className = 'haupt'; b.onclick = () => { ton('tipp'); tu(); }; return b; };
function blatt(html, knoepfe, { durch = false, seite = null } = {}) {
  const d = document.createElement('div'); d.innerHTML = html; d.append(...knoepfe);
  $('blatt').className = 'offen' + (durch ? ' durch' : ''); $('blatt').style.setProperty('--seite', seite ? `var(--${seite})` : 'var(--akzent)'); $('blatt').replaceChildren(d); $('blatt').scrollTop = 0; $('schritte').hidden = true;
}
const zu = () => { $('blatt').className = ''; $('schritte').hidden = false; $('blatt').replaceChildren(); };
const typ = u => DT.einheiten[u.typ];
const meine = u => u.seite === amZug() && !u.freund;
const alleZuege = () => [...(p.freunde?.zuege ?? []), ...p.zuege], alleAngriffe = () => [...(p.freunde?.angriffe ?? []), ...p.angriffe];
const voll = u => { const n = rang(u) >= VETERAN && nameVon(u); return typ(u).name + (n ? ` ${tx`„${n}“`}` : ''); };
const gedenken = z => { const L = z.gefallene ?? []; return L.length ? `<h3>${tx('Gefallen')}</h3><ul>${L.map(u => `<li>${tx`${SEITE[u.seite].zeichen} <b>${voll(u)}</b>, ${RAENGE[rang(u)]}, Runde ${u.runde}, ${abschuesse(u)}`}</li>`).join('')}</ul>` : ''; };
const abschuesse = u => `${u.abschuesse ?? 0} ${u.abschuesse === 1 ? tx('Abschuss') : tx('Abschüsse')}`;
const einheitText = u => {
  const t = typ(u), [a, b] = R.weite(p.zustand, u), w = a === b ? a : `${a}–${b}`;
  const kampf = t.boden || t.luft || t.see ? tx`Boden ${t.boden} · Luft ${t.luft}${t.see ? ` ${tx`· See ${t.see}`}` : ''} · Weite ${w}` : tx('unbewaffnet');
  if (u.in !== null) return tx`<b>${voll(u)}</b> · LP ${u.lp} · an Bord`;
  const z = p.schritt === 'zug' && !spielt ? plan().zustand : offen(), M = R.anBord(z, u), m = M.length ? ` ${tx`(mit ${M.map(v => typ(v).name).join(', ')})`}` : t.plaetze > 1 && meine(u) ? tx(' (Deck leer)') : '', rest = meine(u) ? R.treibstoff(z, u) : null;
  return tx`<b>${voll(u)}</b>${u.verlassen ? tx(' · verlassen') : u.freund ? tx(' · verbündet') : ''}${u.ass ? tx(' · Ass') : ''}${rang(u) ? ` · ${RAENGE[rang(u)]}` : ''}${R.misstraut(p.zustand, u) ? tx(' · wartet ab') : R.schlaeft(p.zustand, u) ? tx(' · schläft') : ''}${u.wurzelt ? tx(' · verwurzelt') : ''}${t.taucht && meine(u) ? (R.getaucht(z, u) ? tx(' · getaucht') : tx(' · <b class="warnung">entdeckt</b>')) : ''}${R.traegtKopf(z, u) ? tx(' · <b>trägt den Sprengkopf</b>') : ''}${u.schock ? ` ${tx`· <b class="warnung">Moralschock −${R.SCHOCK.abzug} %</b>`}` : ''}${m} · LP ${u.lp} · ${kampf} · Panzerung ${t.panzerung}${rest === null ? '' : ` ${tx`· <b>Treibstoff ${rest} von ${R.TREIBSTOFF}</b>`}`}`;
};

// ---- Zustand für die Anzeige ----
/** Seite, durch deren Augen die Karte gezeigt wird. null: alles offen, auch nach dem Ende. */
const blick = () => (p.zustand.nebel && p.bot && p.schritt !== 'ende' ? (p.bot.seite === 'A' ? 'B' : 'A') : null);
/** Seite, die gerade zuschaut, solange es etwas zu verbergen gibt. Fremde Minen und getauchte Boote bleiben auch ohne Nebel geheim. */
const augen = () => blick() ?? ((p.zustand.minen || p.zustand.meer) && p.schritt !== 'ende' ? (p.bot ? (p.bot.seite === 'A' ? 'B' : 'A') : p.fern ? p.fern.seite : amZug()) : null);
const offen = () => (augen() ? R.sicht(p.zustand, augen()) : p.zustand);
/** Der letzte Kampf, wie ihn diese Seite kennt. Am gemeinsamen Gerät sehen ihn beide nacheinander, deshalb erst hier gefiltert. */
const letzter = () => { const { vorher, ereignisse } = p.letzte, s = augen(); return s && !vorher.blick ? R.wahrnehmung(vorher, p.zustand, ereignisse, s) : p.letzte; };
/** Was die Karte für den Nebel braucht: nicht eingesehene Felder und die letzten Sichtungen. */
function nebelbild(z, s) {
  if (!z.nebel || !s) return null;
  const felder = []; for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if (!R.siehtFeld(z, s, x, y)) felder.push({ x, y });
  return { felder, spuren: (z.spuren?.[s] ?? []).map(q => ({ ...q, seite: s === 'A' ? 'B' : 'A' })) };
}
const amZug = () => (p.schritt === 'zug' ? R.ziehende(p.zustand) : R.angreifende(p.zustand));
const plan = () => (p.schritt === 'zug' ? R.plane(p.zustand, alleZuege()) : null);
const eigeneFabrik = (z, x, y) => { const g = R.gebaeudeAuf(z, x, y); return g && (R.istWerk(g) || g.art === 'hafen') && g.seite === amZug() ? g : null; };
// Sondergebäude: was sie dem richtigen Besitzer bringen
const SONDER = {
  ruestungswerk: [tx('das Rüstungswerk'), () => tx`Einheiten direkt daneben werden jede Runde um ${R.WERKSTATT} LP repariert.`],
  kernschmiede: [tx('die Kernschmiede'), () => tx('Geborgene Wracks bringen doppelt so viel Material.')],
  mutterbaum: [tx('den Mutterbaum'), () => tx`Pflanzen im Umkreis von ${R.NACHTWACHE} Feldern schlafen nachts nicht.`],
};
const rundenBis = n => (n <= 0 ? tx('in dieser Runde') : n === 1 ? tx('in einer Runde') : tx`in ${n} Runden`);
const baustellen = z => z.gebaeude.filter(g => g.bau);
/** Laufende Bauten von Sondereinheiten. Beide Seiten wissen davon, der Gegner soll noch etwas tun können. */
const bauwarnung = (z, s) => baustellen(z).map(g => { const wann = tx`fertig ${rundenBis(g.bau.fertig - z.runde)} (Runde ${g.bau.fertig})`, name = DT.einheiten[g.bau.typ].name;
  return g.seite === s ? `<br>${tx`Im Bau: <b>${name}</b>, ${wann}. Halte ${SONDER[g.art][0]}.`}` : `<br>${tx`<b class="warnung">⚠ ${SEITE[g.seite].name} bauen einen ${name}, ${wann}.</b> Nimm vorher ${SONDER[g.art][0]} ein, dann ist ihr Material verloren.`}`; }).join('');
/** Diese Sondereinheiten lassen sich auch in der Kampagne bauen (Nebenkampf p3). */
const KAMPAGNENBAU = ['landkreuzer'];
const istProbe = n => Boolean(D.einheiten[n].probe) && !KAMPAGNENBAU.includes(n);
/** Beschreibt ein Sondergebäude für den Besitzer und für alle anderen. */
function sonderText(z, g) {
  const q = R.sonderbau(z, g), fuer = PARTEI[R.SONDERBAU[g.art]], typ = Object.values(DT.einheiten).find(t => t.sonder === g.art).name;
  const wem = g.seite ? (g.seite === amZug() ? tx('Gehört dir.') : tx`Gehört den ${SEITE[g.seite].name}.`) : tx('Gehört niemandem.');
  const was = g.seite && !q ? g.seite === amZug() ? tx`Für dich nur eine Fabrik: Allein ${fuer} können es nutzen.` : tx`Für sie nur eine Fabrik: Allein ${fuer} können es nutzen.` : tx`${SONDER[g.art][1]()} ${fuer} bauen hier den ${typ}, wenn sie das Gebäude ${R.HALTEN} Runden am Stück gehalten haben.`;
  return `${wem} ${was}${g.bau ? bauwarnung({ ...z, gebaeude: [g] }, amZug()) : ''}`;
}
const flieger = (z, L = z.einheiten) => L.filter(u => meine(u) && u.in === null && R.treibstoff(z, u) !== null);
/** Kommt ein Flieger von (x, y) aus im nächsten Zug noch über Land oder auf einen eigenen Träger, wenn der dort bleibt? */
const rettung = (z, u, x, y) => { const weit = typ(u).bewegung; for (let b = 0; b < z.hoehe; b++) for (let a = 0; a < z.breite; a++) if (abstand(x, y, a, b) <= weit && !R.ueberMeer(z, a, b)) return true; return z.einheiten.some(v => v.seite === u.seite && typ(v).traegt === 'flieger' && R.anBord(z, v).length < typ(v).plaetze && abstand(x, y, v.x, v.y) <= weit); };
/** Warnung vor dem Zug: Was macht der Treibstoff, wenn der Flieger diese Runde auf (x, y) beendet? bleibt: Er steht dort schon. */
function treibstoffText(z, u, x, y, bleibt = false) {
  const n = R.treibstoffNach(z, u, x, y); if (n === null || !R.ueberMeer(z, x, y)) return '';
  if (n < 0) return `<br>${tx('<b class="warnung">⚠ Tank leer: Endet die Runde hier, stürzt er ab. Er muss über Land, flaches Wasser oder auf einen Träger.</b>')}`;
  const weg = rettung(z, u, x, y) ? '' : tx(' Von hier erreicht er in einem Zug weder Land noch Träger.');
  const danach = bleibt ? tx('Bleibt er hier, Treibstoff danach') : tx('Treibstoff danach');
  return n === 0 ? `<br>${tx`<b class="warnung">⚠ ${danach} 0: Nächste Runde muss er landen.${weg}</b>`}` : `<br>${tx`${danach}: ${n} von ${R.TREIBSTOFF}.${weg}`}`;
}
// Pionierarbeit statt einer Fahrt: { id, art } für die gewählte Einheit
let werk = null;
const arbeit = id => werk?.id === id;
const WERK = { legen: [tx('Mine legen'), tx('Legt hier eine Mine. Der Gegner sieht sie nicht.')], sperren: [tx('Sperre bauen'), tx('Baut hier eine Panzersperre. Räder und Ketten kommen nicht mehr durch, auch deine nicht.')], raeumen: [tx('Räumen'), tx('Räumt dieses Feld frei.')] };
/** Wohin die gewählte Einheit kann: fahren, einsteigen oder aus dem Fahrzeug aussteigen. */
const zielfelder = (z, u) => (arbeit(u.id) ? R.pionierarbeit(z, u.id).filter(f => f.art === werk.art).map(f => ({ ...f, kosten: 0, einsteigen: null, weg: [[u.x, u.y], [f.x, f.y]] })) : u.in === null ? R.erreichbar(z, u.id) : R.aussteigen(z, u.id).map(f => ({ ...f, kosten: 0, einsteigen: null, weg: [[u.x, u.y], [f.x, f.y]] })));
// Satelliteneinsatz in Arbeit: { p, einsatz, x?, y?, id? }. Gilt nur für die Phase, in der er begonnen wurde.
let sat = null;
const satWahl = () => (sat && sat.p === p && p.schritt === 'zug' ? sat : null);
const satBefehl = () => (p.schritt === 'zug' ? p.zuege.find(b => b.art === 'satellit') : null);
const SAT = {
  orbital: [tx('Weltraumwaffe'), w => tx`Nur einmal. ${WAFFEN[w].wahl} Trifft am Ende deines nächsten Zuges, auch deine Einheiten. Minen und Sperren sind dann weg. Alle sehen vorher, wo es einschlägt.`],
  aufklaerung: [tx('Aufklärung'), () => tx`Deckt ein Gebiet auf, ${R.SATELLIT.radius} Felder um den Punkt, auch Minen und Wald. Gilt ab dem Ende des Kampfes für deine nächste Zielwahl und deinen nächsten Zug.`, '#8fe0ff'],
  stoerung: [tx('Störsignal'), () => tx`Gegner im Gebiet sehen nur noch ein Feld weit, ${R.SATELLIT.radius} Felder um den Punkt. Der Gegner bemerkt die Störung.`, '#d890e0'],
  kapsel: [tx('Reparaturkapsel'), () => tx`Bis zu ${R.SATELLIT.heilt} LP für eine Einheit am Boden, nach dem Kampf. Fällt sie vorher, ist die Kapsel verloren.`, GRUEN],
  material: [tx('Materialkapsel'), () => tx`${R.SATELLIT.material} Material, nach dem Kampf.`],
};
const satWaffe = z => R.weltraumwaffe(z, R.ziehende(z));
const satName = b => (b.einsatz === 'orbital' ? WAFFEN[satWaffe(p.zustand)].name : SAT[b.einsatz][0]);
/** Felder einer Weltraumwaffe: was am meisten Schaden nimmt, leuchtet kräftiger. q ist ein Signal oder ein Befehl der ziehenden Seite. */
const schlaggebiet = (z, q, staerke, rand) => { const v = q.art === 'orbital' ? q : { ...q, waffe: satWaffe(z) }, L = R.schlagfelder(z, v), farbe = SCHLAGFARBE[v.waffe], voll = Math.max(...L.map(f => f.w)); return [{ felder: L.filter(f => f.w === voll), farbe, staerke, rand }, { felder: L.filter(f => f.w < voll), farbe, staerke: staerke * .55, rand: rand * .8 }].filter(g => g.felder.length); };
const umkreis = (z, m) => { const L = []; for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if (abstand(m.x, m.y, x, y) <= R.SATELLIT.radius) L.push({ x, y }); return L; };
/** Gebiete auf der Karte: laufende Einsätze, soweit diese Seite sie kennt, und der eigene Befehl für diese Phase. */
const satGebiete = z => [...(offen().signale ?? []).flatMap(q => (q.art === 'orbital' ? schlaggebiet(z, q, .5, 1) : { felder: umkreis(z, q), farbe: SAT[q.art][2], staerke: q.ruht ? .03 : .1, rand: q.ruht ? .12 : .3 })), ...[satBefehl()].filter(b => b?.x !== undefined).flatMap(b => (b.einsatz === 'orbital' ? schlaggebiet(z, b, .45, .9) : { felder: umkreis(z, b), farbe: SAT[b.einsatz][2], staerke: .18, rand: .5 }))];
/** Einsätze der Satelliten: auswählen, zurücknehmen oder nachsehen, wann sie wieder bereit sind. */
function satellitenblatt() {
  const s = amZug(), z = plan().zustand, ab = R.satellitAb(z, s), da = satBefehl(), L = da ? null : R.einsaetze(z), schluss = knopf(tx('Zurück zur Karte'), () => { zu(); zeichne(); }, { haupt: true });
  const pause = R.satellitPause(p.zustand, R.ziehende(p.zustand));
  const text = da ? tx`Befohlen: <b>${satName(da)}</b>. Danach sind die Satelliten ${pause} Runden lang nicht bereit.` : L ? tx`Ein Einsatz, danach sind die Satelliten ${pause} Runden lang nicht bereit.` : tx`Wieder bereit in <b>Runde ${ab}</b>. Verlierst du das Kontrollzentrum, sind auch die Satelliten weg.`;
  blatt(`<h2>${tx('Satelliten')}</h2><p>${text}</p>${(!L && !da) || z.beginn !== 'wechsel' || z.phase !== 1 ? '' : `<p>${tx('Du beginnst diese Runde. Aufklärung und Störsignal wirken deshalb beim nächsten Kampf, setzen einen Kampf aus und wirken dann noch einmal.')}</p>`}<div id="einsaetze" class="karten"></div>`, [...(da ? [knopf(tx('Doch nicht'), () => { p.zuege = p.zuege.filter(b => b !== da); ton('befehl'); sichere(); zu(); zeichne(); })] : []), schluss], { durch: true, seite: s });
  if (L) for (const n of ['orbital', 'aufklaerung', 'stoerung', 'kapsel', 'material']) {
    if (n === 'orbital' && !L.orbital) continue;
    const geht = n === 'kapsel' ? L.kapsel.length : L[n]; if (n === 'stoerung' && !z.nebel) continue;
    const b = knopf('', () => { wahl = ziel = fremd = werk = null; sat = { p, einsatz: n }; zu(); if (n === 'material') satBestaetige(); else { ton('tipp'); zeichne(); } }, { aus: !geht });
    b.innerHTML = `<b>${satName({ einsatz: n })}</b><br><span>${geht ? SAT[n][1](satWaffe(z)) : tx('Keine deiner Bodeneinheiten ist beschädigt.')}</span>`; $('einsaetze').append(b);
  }
}
function satBestaetige() {
  const { p: _, ...b } = sat; sat = null; ton('befehl'); p.zuege.push({ art: 'satellit', ...b }); sichere(); zeichne();
}
const befehlVon = id => p.angriffe.find(a => a.id === id), befehleVon = id => p.angriffe.filter(a => a.id === id && a.ziel !== null);
const salve = u => typ(u).salve ?? 1;
const schussfelder = u => {
  const [min, max] = R.weite(p.zustand, u), L = [];
  if (max > 0) for (let y = 0; y < p.zustand.hoehe; y++) for (let x = 0; x < p.zustand.breite; x++) { const a = abstand(u.x, u.y, x, y); if (a >= Math.max(1, min) && a <= max) L.push({ x, y }); }
  return L;
};

// ---- Sprengkopf ----
let umkreisAn = false;
const imKreis = (z, m) => { const L = []; for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if (abstand(m.x, m.y, x, y) <= R.SPRENGKOPF.radius) L.push({ x, y }); return L; };
const zuege = n => (n === 1 ? tx('nur noch dieser Zug') : tx`noch ${n} Züge`);
const laeuftZuender = z => (z.sprengkopf && z.sprengkopf.rest !== null && !z.sprengkopf.gezuendet ? z.sprengkopf : null);
/** Der Zünder der Maschinen läuft im eigenen Lager oder ist schon abgelaufen: Dann gibt es kein Zurück mehr. */
const unumkehrbar = e => e?.kampagne?.mission === SPRENGKOPF && (e.zustand.grund === 'lager' || (!e.zustand.sieger && laeuftZuender(e.zustand)?.seite === 'B'));
/** Eigene Einheiten, die bei der Zündung im Umkreis stünden. */
const gefaehrdet = z => (laeuftZuender(z) ? z.einheiten.filter(u => meine(u) && R.imZuender(z, u.x, u.y)) : []);
/** Wo der Sprengkopf ist und was man mit ihm tun kann. */
function kopfText(z) {
  const q = z.sprengkopf, s = amZug(), n = R.SPRENGKOPF, t = !q.verborgen && q.traeger !== null ? R.einheit(z, q.traeger) : null;
  if (q.rest !== null) return q.seite === s ? tx`Der Zünder läuft: <b>${zuege(q.rest)}</b>. Alles im Umkreis von ${n.radius} Feldern geht mit, auch deine Einheiten. Halte Trupps der Maschinen fern, sie können ihn entschärfen.` : tx`<b class="warnung">Die Maschinen haben ihn scharf gemacht: ${zuege(q.rest)}.</b> Stell einen Trupp, der Gebäude einnehmen kann, oder einen Pioniertrupp direkt daneben und tippe auf „Entschärfen“.`;
  if (q.verborgen) return q.x === null || q.x === undefined ? tx('Niemand von uns weiß, wo er ist.') : tx`Hier haben wir ihn zuletzt gesehen.${q.weg ? tx(' Jetzt ist er nicht mehr da.') : tx(' Ob er noch da liegt, sieht gerade niemand.')}`;
  if (t) return t.seite === s ? tx`${voll(t)} trägt ihn und fährt nur halb so weit. ${R.zuendplatz(z, s, q.x, q.y) ? tx('Nah genug an der Festung: absetzen, dann kann ein Pioniertrupp ihn scharf machen.') : tx`Er muss auf höchstens ${n.radius} Felder an die Festung heran.`}` : tx`<b class="warnung">Die Maschinen haben ihn: ${typ(t).name}.</b> Wird der Träger zerstört, bleibt er liegen. Hochgehen kann er davon nicht.`;
  if (q.stand > 0) return q.seite === s ? tx`Halb scharf. Ein Pioniertrupp daneben braucht noch ${n.arbeit - q.stand === 1 ? tx('eine Runde') : tx`${n.arbeit - q.stand} Runden`}.` : tx('<b class="warnung">Die Maschinen machen ihn gerade scharf.</b> Ein Trupp direkt daneben kann das rückgängig machen.');
  return R.zuendplatz(z, s, q.x, q.y) ? tx`Nah genug an der Festung. Ein Pioniertrupp direkt daneben macht ihn in ${n.arbeit} Runden scharf.` : tx('Ein leeres Depotfahrzeug direkt daneben kann ihn aufnehmen. Beschuss zündet ihn nicht.');
}
/** Zusatz für eine gewählte Einheit, wenn sie mit dem Sprengkopf etwas anfangen kann. hin ist das gewählte Zielfeld. */
function kopfHinweis(z, u, hin) {
  const q = z.sprengkopf, s = u.seite, bei = (a, b) => abstand(a.x, a.y, b.x, b.y) <= 1; if (!q || q.gezuendet || u.in !== null) return '';
  const L = [], ort = hin ?? u;
  if (R.traegtKopf(z, u)) L.push(R.zuendplatz(z, s, ort.x, ort.y) ? tx('<b>Von hier reicht die Zündung bis zur Festung.</b>') : tx`Bis zur Festung sind es von hier ${abstand(ort.x, ort.y, R.sprengziel(z, s).x, R.sprengziel(z, s).y)} Felder, höchstens ${R.SPRENGKOPF.radius} dürfen es sein.`);
  else if (!q.verborgen && q.traeger === null && (typ(u).schleppt || typ(u).schaerft || (q.seite !== s && q.stand > 0 && typ(u).einnehmen))) {
    if (!bei(ort, q)) { if (hin === null && q.rest === null && typ(u).schleppt) L.push(tx('Kann den Sprengkopf aufnehmen, wenn es leer direkt daneben steht.')); else if (hin === null && q.stand > 0 && q.seite !== s) L.push(tx('Kann den Zünder entschärfen, wenn sie direkt daneben steht.')); }
    else if (typ(u).schleppt && q.rest === null && R.anBord(z, u).length) L.push(tx('Zum Aufnehmen muss es leer sein.'));
    else if (typ(u).schaerft && !typ(u).schleppt && q.rest === null && !R.zuendplatz(z, s, q.x, q.y)) L.push(tx('Hier hat Scharfmachen keinen Sinn: Die Festung ist zu weit weg.'));
  }
  if (R.imZuender(z, ort.x, ort.y)) L.push(tx`<b class="warnung">⚠ Im Umkreis der Zündung, ${zuege(q.rest)}.</b>`);
  return L.length ? `<br>${L.join(' ')}` : '';
}
/** Knöpfe am Sprengkopf. Jeder ist der ganze Befehl dieser Einheit für diese Phase. */
const kopfKnoepfe = (z, u) => [['aufnehmen', tx('Aufnehmen'), R.kannAufnehmen], ['absetzen', tx('Absetzen'), R.kannAbsetzen], ['schaerfen', tx`Scharf machen (${z.sprengkopf.seite === u.seite ? z.sprengkopf.stand : 0}/${R.SPRENGKOPF.arbeit})`, R.kannSchaerfen], ['entschaerfen', tx('Entschärfen'), R.kannEntschaerfen]].filter(([, , geht]) => geht(z, u.id)).map(([art, text]) => knopf(text, () => {
  p.zuege.push({ art, id: u.id }); wahl = ziel = fremd = werk = null; ton('befehl'); sichere(); zeichne();
}, { aus: p.zuege.some(b => b.art === art && ['schaerfen', 'entschaerfen'].includes(art)) }));
/** Die Erfahrensten beim Namen, den Rest als Zahl. Eine lange Liste liest niemand. */
const wenige = L => { const N = [...L].sort((a, b) => rang(b) - rang(a)), n = N.length > 5 ? 4 : 5; return N.slice(0, n).map(voll).join(', ') + (N.length > n ? ` ${tx`und ${N.length - n} weitere`}` : ''); };
const kopfwarnung = z => { const L = gefaehrdet(z), q = laeuftZuender(z); return L.length ? `<br><b class="warnung">⚠ ${L.length === 1 ? tx('Im Umkreis der Zündung steht') : tx('Im Umkreis der Zündung stehen')} ${wenige(L)}. ${zuege(q.rest).replace(/^./, c => c.toUpperCase())}.</b>` : ''; };

function kopf(z, text, seite) {
  const zuender = laeuftZuender(z) ? `${tx`Zünder ${z.sprengkopf.rest} ·`} ` : '', beginnt = z.beginn === 'wechsel' ? SEITE[R.erste(z)] : null;
  const ziele = [z.ziel?.anzahl && `${z.ziel.art === 'flut' ? tx('Flut') : '★'} ${R.amZiel(z)}/${z.ziel.anzahl}`, z.ziel?.retten && `${R.schiffsziel(z) ? '⚓' : '♥'} ${R.gerettet(z)}/${z.ziel.retten}`, p.zustand.wellen?.some(w => w.linie) && tx`Türme ${R.linie(p.zustand)}`].filter(Boolean), runde = `${z.runde}${z.ziel ? `/${z.ziel.runde}` : ''}`;
  const dazu = ziele.map(t => ` · ${t}`).join(''), material = z.gebaeude.some(g => g.art === 'fabrik') && seite ? (p.schritt === 'zug' && !spielt ? plan().frei : z.material[seite]) : null;
  $('kopf').hidden = false; $('kopf').classList.remove('auf'); $('kopf').style.setProperty('--seite', seite ? `var(--${seite})` : 'var(--akzent)');
  $('runde').innerHTML = `<span class="lang">${tx`${zuender}Runde ${runde}${beginnt ? ` ${tx`· ${beginnt.zeichen} beginnt`}` : ''}${dazu}`}</span><span class="kurz">${seite ? `<i>${SEITE[seite].zeichen}</i> ` : ''}${zuender}${zuender || dazu ? txIn('Kurz', 'R') : tx('Runde')} ${runde}${dazu}</span>`;
  $('tage').innerHTML = tageHtml(z.runde); $('material').textContent = material === null ? '' : `${material} M`; $('lage').textContent = text;
  const zeilen = [text, tx`${zuender}Runde ${z.runde}${z.ziel ? tx` von ${z.ziel.runde}` : ''} · ${tagesstand(z.runde)}`, beginnt && tx`Diese Runde beginnt: ${beginnt.zeichen} ${beginnt.name}`, ziele.length && tx`Ziel: ${ziele.join(' · ')}`, material !== null && tx`Material: ${material}`].filter(Boolean);
  $('genau').replaceChildren(...[...zeilen, ''].map((t, i) => { const d = document.createElement('div'); d.textContent = t; if (i === zeilen.length) d.id = 'tempo'; return d; }));
}
/** Leiste mit den Schritten des Spielers, der das Gerät gerade hält. Wer die Runde beginnt, bewegt zuerst. */
function schritte(z, jetzt) {
  if (p.bot || p.fern) {
    const selbst = s => (p.fern ? s === p.fern.seite : s !== p.bot.seite), ich = selbst(R.ziehende(z)), Z = [['zug', tx('Bewegen')], ['k1', tx('Kampf')]], G = [['angriff', tx('Angreifen')], ['k2', tx('Kampf')]], B = z.beginn !== 'wechsel' || selbst(R.erste(z)) ? [...Z, ...G] : [...G, ...Z], j = B.findIndex(a => a[0] === (jetzt === 'kampf' ? (ich ? 'k1' : 'k2') : jetzt)); $('schritte').hidden = false;
    $('schritte').innerHTML = B.map(([, t], i) => `<span class="${i === j ? 'jetzt' : i < j ? 'fertig' : ''}">${i + 1} ${t}</span>`).join(''); return;
  }
  const W = z.beginn === 'wechsel', G = [['angriff', tx('Angreifen')], ['kampf', tx('Kampf')]], L = z.phase === 1 && jetzt === 'zug' && (W || z.runde === 1) ? [['zug', tx('Bewegen')]] : W && z.phase === 2 && jetzt !== 'zug' ? G : [...G, ['zug', tx('Bewegen')]];
  const i = L.findIndex(a => a[0] === jetzt); $('schritte').hidden = false;
  $('schritte').innerHTML = [...L, ['weiter', tx('Weitergeben')]].map(([, t], j) => `<span class="${j === i ? 'jetzt' : j < i ? 'fertig' : ''}">${j + 1} ${t}</span>`).join('');
}
/** Text der Fußleiste, die Knöpfe daneben bleiben stehen */
function hinweis(html) {
  const auf = $('info').querySelector('.kurz') && $('fuss').classList.contains('auf'); for (const e of $('info').querySelectorAll(':scope>.kurz,:scope>.text')) e.remove();
  $('info').insertAdjacentHTML('beforeend', hinweisHtml(html)); const k = $('info').querySelector('.kurz');
  $('fuss').classList.toggle('mehr', auf || [k, ...k.children].some(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)); // misst nur, wo .kurz zu sehen ist
}
const fuss = (html, knoepfe, u = null, klein = []) => {
  if (u) klein = [...klein, knopf(tx('Details'), () => details(u.typ, { u }))];
  $('fuss').hidden = false; $('fuss').className = `${u ? 'gewaehlt' : ''}${knoepfe.length === 1 ? ' eins' : ''}`; $('info').replaceChildren(...klein.reverse()); for (const b of klein) b.className = 'klein';
  $('knoepfe').replaceChildren(...knoepfe); hinweis(html);
};

// ---- Planen ----
function zeichne() {
  if (spielt) return;
  const s = amZug(), zugPhase = p.schritt === 'zug', q = plan(), z = zugPhase ? q.zustand : offen(), zeichen = {}, matt = new Set(), gruppenBau = [];
  for (const u of z.einheiten) {
    if (!meine(u)) continue;
    if (zugPhase) { if (q.bewegt.includes(u.id)) { zeichen[u.id] = '✓'; matt.add(u.id); } if (u.in === null && (R.treibstoffNach(z, u) < 0 || R.imZuender(z, u.x, u.y))) zeichen[u.id] = '!'; }
    else { const b = befehlVon(u.id); if (b) zeichen[u.id] = b.ziel === null ? '✕' : '➤'; else if (R.lauert(u, z)) zeichen[u.id] = '◉'; else matt.add(u.id); }
  }
  ansicht.nebel(nebelbild(p.zustand, blick())); ansicht.zeige(z, { zeichen, matt }); ansicht.nacht(R.istNacht(z));
  kopf(z, `${SEITE[s].zeichen} ${SEITE[s].name}`, s); schritte(p.zustand, p.schritt);

  // Zusatzknöpfe einer Einheit beim Bewegen: Trupp aussteigen lassen, Fabrik unter ihr öffnen
  const extra = u => {
    const k = [];
    for (const m of u.in === null ? R.anBord(z, u) : []) if (!q.bewegt.includes(m.id) && R.aussteigen(z, m.id).length) k.push(knopf(typ(u).traegt === 'flieger' ? tx`Start: ${typ(m).name} (${m.lp} LP)` : R.schwimmt(u) ? tx('An Land setzen') : tx('Aussteigen'), () => { wahl = m.id; ziel = null; zeichne(); }));
    const g = u.in === null && R.gebaeudeAuf(z, u.x, u.y);
    if (g && g.art === 'damm' && g.seite === s && typ(u).einnehmen && !q.bewegt.includes(u.id)) k.push(knopf(tx`Damm sprengen (${R.amZiel(z)}/${z.ziel.anzahl})`, () => sprengblatt(z, u), { aus: !R.kannZuenden(z, u.id) }));
    if (z.sprengkopf && !q.bewegt.includes(u.id)) k.push(...kopfKnoepfe(z, u));
    if (typ(u).wurzelt && !u.wurzelt && !q.bewegt.includes(u.id)) k.push(knopf(tx('Einwurzeln'), () => wurzelblatt(z, u), { aus: !R.kannWurzeln(z, u.id) }));
    if (typ(u).pionier && z.ausbau && !q.bewegt.includes(u.id)) {
      const L = R.pionierarbeit(z, u.id);
      for (const art of ['legen', 'sperren', 'raeumen']) if (L.some(f => f.art === art)) k.push(knopf(arbeit(u.id) && werk.art === art ? tx('Doch fahren') : `${WERK[art][0]} (${R.STELLUNG} M)`, () => { werk = arbeit(u.id) && werk.art === art ? null : { id: u.id, art }; ziel = null; zeichne(); }, { aus: q.frei < R.STELLUNG }));
    }
    if (eigeneFabrik(z, u.x, u.y)) k.push(knopf(BAU[R.gebaeudeAuf(z, u.x, u.y).art], () => fabrikblatt(u.x, u.y)));
    return k;
  };
  if (zugPhase) for (const b of q.bau) gruppenBau.push(b);
  const u = wahl && R.einheit(z, wahl), f = fremd && R.einheit(z, fremd), gruppen = [{ felder: gruppenBau, farbe: GOLD, staerke: .75 }], linien = [];
  const zurueck = knopf(tx('Zurück'), nimmZurueck, { aus: !wahl && !fremd && !(zugPhase ? p.zuege.length : p.angriffe.length) });
  const ende = knopf(zugPhase ? tx('Zug beenden') : tx('Angriff beenden'), beende, { haupt: !u, kurz: tx('Beenden') });
  for (const a of zugPhase ? [] : p.freunde?.angriffe ?? []) if (a.ziel !== null) { const v = R.einheit(z, a.id), w = R.einheit(z, a.ziel); linien.push({ punkte: [[v.x, v.y], [w.x, w.y]], farbe: '#5fd0a8', hoch: .9 }); }
  if (!zugPhase) for (const a of p.angriffe) if (a.ziel !== null) { const v = R.einheit(z, a.id), w = R.einheit(z, a.ziel); linien.push({ punkte: [[v.x, v.y], [w.x, w.y]], farbe: a.id === wahl ? ROT : '#c98a50', hoch: .9 }); }

  const Q = z.sprengkopf, e0 = u && zugPhase && ziel, mitte = !Q || Q.gezuendet ? null : u && R.traegtKopf(z, u) && e0 ? ziel : Q.x === null || Q.x === undefined ? null : Q;
  if (mitte && (Q.rest !== null || umkreisAn || (u && R.traegtKopf(z, u)))) gruppen.push({ felder: imKreis(z, mitte), farbe: Q.rest !== null ? ROT : GOLD, staerke: Q.rest !== null ? .26 : .14, rand: Q.rest !== null ? .85 : .5 });
  const w = satWahl(); gruppen.push(...satGebiete(z), ...baustellen(z).map(g => ({ felder: [g], farbe: g.seite === s ? GOLD : ROT, staerke: .55, rand: .9 })));
  if (w) {
    const name = satName(w), [, was, farbe] = SAT[w.einsatz], schlag = w.einsatz === 'orbital', linie = schlag && satWaffe(z) === 'staebe', kapsel = w.einsatz === 'kapsel', L = kapsel ? R.einsaetze(z).kapsel.map(id => R.einheit(z, id)) : [], fertig = kapsel ? w.id !== undefined : w.x !== undefined && (!linie || w.richtung !== undefined);
    if (kapsel) gruppen.push({ felder: L.filter(v => v.id !== w.id), farbe, staerke: .4 }, { felder: L.filter(v => v.id === w.id), farbe: HELL, staerke: .6 });
    else if (linie && w.x !== undefined && !fertig) gruppen.push({ felder: nachbarn(w.x, w.y).map(([x, y]) => ({ x, y })).filter(q => q.x >= 0 && q.y >= 0 && q.x < z.breite && q.y < z.hoehe), farbe: SCHLAGFARBE.staebe, staerke: .35, rand: .8 }, { felder: [w], farbe: HELL, staerke: .6 });
    else if (fertig && schlag) gruppen.push(...schlaggebiet(z, w, .55, 1), { felder: [w], farbe: HELL, staerke: .45 });
    else if (fertig) gruppen.push({ felder: umkreis(z, w), farbe, staerke: .3, rand: .5 }, { felder: [w], farbe: HELL, staerke: .5 });
    const v = fertig && kapsel && R.einheit(z, w.id);
    fuss(`<b>${name}</b><br>${v ? tx`${voll(v)}: ${v.lp} LP, nach der Kapsel ${Math.min(100, v.lp + R.SATELLIT.heilt)}, falls sie im Kampf nichts abbekommt.` : fertig ? (linie ? tx('Alles auf der Linie wird getroffen. Tippe woandershin, um sie zu drehen.') : was(satWaffe(z))) : kapsel ? tx('Tippe eine grün leuchtende Einheit an.') : w.x !== undefined ? tx('Jetzt die Richtung: Tippe ein Feld neben dem Ziel an.') : tx`Tippe auf die Mitte ${linie ? tx('der Linie') : tx('des Gebiets')}.`}`, [zurueck, ...(linie && w.x !== undefined ? [knopf(tx('Drehen'), () => { w.richtung = ((w.richtung ?? -1) + 1) % 3; ton('tipp'); zeichne(); })] : []), knopf(tx('Bestätigen'), satBestaetige, { haupt: true, aus: !fertig })]);
    zurueck.disabled = false;
  } else if (f?.freund) {
    gruppen.push({ felder: [f], farbe: GRUEN }, { felder: schussfelder(f), farbe: GRUEN, staerke: .15 });
    fuss(`${einheitText(f)}<br>${f.verlassen ? tx('Niemand ist an Bord. Stell einen Kundschafter- oder Sturmtrupp auf das Land direkt daneben, dann gehört das Schiff dir.') : tx('Entscheidet selbst. Ihr Befehl für diese Phase steht schon fest.')}`, [zurueck, ende], f);
  } else if (f) {
    gruppen.push({ felder: [f], farbe: ROT });
    if (zugPhase) gruppen.push({ felder: schussfelder(f), farbe: ROT, staerke: .22 }); else gruppen.push({ felder: R.erreichbar(z, f.id), farbe: '#e8e0d0', staerke: .2 });
    fuss(`${einheitText(f)}<br>${zugPhase ? tx('Rot: So weit schießt diese Einheit.') : tx('Hell: Dorthin kann sie in dieser Phase fahren.')}`, [zurueck, ende], f);
  } else if (u && zugPhase) {
    gruppen.push({ felder: [u], farbe: HELL });
    if (q.bewegt.includes(u.id)) fuss(`${einheitText(u)}<br>${tx`Hat ihren Befehl schon.${kopfHinweis(z, u, null)}`}`, [zurueck, ende], u, extra(u));
    else {
      const L = zielfelder(z, u); const tod = e => !arbeit(u.id) && e.einsteigen === null && R.treibstoffNach(z, u, e.x, e.y) < 0 && R.ueberMeer(z, e.x, e.y); gruppen.push({ felder: L.filter(e => e.einsteigen === null && !tod(e)), farbe: arbeit(u.id) ? GOLD : BLAU, staerke: arbeit(u.id) ? .4 : .24 }, { felder: L.filter(tod), farbe: ROT, staerke: .3 }, { felder: L.filter(e => e.einsteigen !== null), farbe: GRUEN, staerke: .5 });
      const e = ziel && L.find(a => a.x === ziel.x && a.y === ziel.y);
      if (e) { gruppen.push({ felder: [e], farbe: HELL, staerke: .5 }); linien.push({ punkte: e.weg, farbe: HELL }); }
      const boden = e && R.gelaendeAuf(z, e.x, e.y), land = boden && { ...boden, name: tx(boden.name) };
      const bau = e && R.gebaeudeAuf(z, e.x, e.y), nimmt = bau && bau.seite !== s && typ(u).einnehmen && e.einsteigen === null;
      const hinweis = arbeit(u.id) ? (e ? tx`${WERK[werk.art][1]} Kostet ${R.STELLUNG} Material, die Einheit bleibt dafür stehen.` : tx`<b>${WERK[werk.art][0]}:</b> goldenes Nachbarfeld antippen.`) : e?.einsteigen ? einsteigText(z, R.einheit(z, e.einsteigen)) : nimmt ? tx`Nimmt ${BAU[bau.art]} ein, wenn die Einheit den Angriff übersteht.` : bau?.art === 'bunker' ? tx`Bunker: Deckung ${land.deckung} %, stärkeres Feuer, ein Feld mehr Reichweite.` : u.in !== null ? (R.fliegt(u) ? (e ? tx`Startet hierhin: ${land.name}` : tx('Startet vom Deck: Leuchtendes Feld antippen.')) : e ? tx`Steigt hier aus: ${land.name}, Deckung ${land.deckung} %` : tx('Blaues Feld zum Aussteigen antippen.')) : e ? tx`Ziel: ${land.name}, Deckung ${land.deckung} %, Weg ${e.kosten} von ${typ(u).bewegung}` : typ(u).artillerie ? tx('Feld antippen. Wer fährt, schießt im nächsten Angriff nicht.') : L.some(a => a.einsteigen !== null) ? tx('Blaues Feld antippen, oder das grüne zum Einsteigen.') : tx('Leuchtendes Feld antippen.');
      const tank = e ? (e.einsteigen ? '' : treibstoffText(z, u, e.x, e.y)) : u.in === null ? treibstoffText(z, u, u.x, u.y, true) : '';
      const fracht = !e && typ(u).traegt === 'boden' && R.anBord(z, u).length && !R.liegtAn(z, u.x, u.y) ? `<br>${tx('An Land setzen geht nur an Strand oder Hafen, auch vom flachen Wasser daneben.')}` : '';
      fuss(`${einheitText(u)}<br>${hinweis}${tank}${fracht}${e || arbeit(u.id) ? '' : bordHinweis(z, u, L)}${kopfHinweis(z, u, e && e.einsteigen === null ? e : null)}`, [zurueck, knopf(tx('Bestätigen'), bestaetige, { haupt: true, aus: !e })], u, extra(u));
    }
  } else if (u) {
    gruppen.push({ felder: [u], farbe: HELL });
    const b = befehlVon(u.id), B = befehleVon(u.id), L = R.ziele(z, u.id), hin = ziel ?? b?.ziel ?? null, e = L.find(a => a.id === hin), mehr = salve(u) > 1;
    gruppen.push({ felder: schussfelder(u), farbe: ROT, staerke: .12 }, { felder: L.map(a => R.einheit(z, a.id)), farbe: ROT, staerke: .5 });
    if (e) { const v = R.einheit(z, e.id); linien.push({ punkte: [[u.x, u.y], [v.x, v.y]], farbe: ROT, hoch: .9 }); }
    if (!R.feuerbereit(u, z)) fuss(`${einheitText(u)}<br>${R.bewaffnet(u) ? tx('Ist gefahren und kann jetzt nicht schießen.') : tx('Hat keine Waffen.')}`, [zurueck, ende], u);
    else {
      const neu = ziel !== null, still = b?.ziel === null;
      const doppel = mehr && B.length && !neu ? tx`Befehl: ${B.map(a => tx`${typ(R.einheit(z, a.ziel)).name} −${L.find(c => c.id === a.ziel)?.schaden ?? 0} LP`).join(tx(' und '))}. ${B.length < salve(u) ? (L.length > B.length ? tx('Tippe ein zweites Ziel an.') : tx('Der zweite Turm lauert.')) : ''}` : mehr && e && B.some(a => a.ziel === e.id) ? tx('Noch einmal antippen nimmt dieses Ziel zurück.') : '';
      const hinweis = doppel ? doppel : e ? tx`${neu ? tx('Ziel') : tx('Befehl')}: ${typ(R.einheit(z, e.id)).name}, −${e.schaden} LP, wenn das Ziel stehen bleibt` : still ? tx('Hält das Feuer.') : R.lauert(u, z) ? tx`Lauert: schießt mit halber Kraft auf Gegner, die in Reichweite kommen.${R.getaucht(z, u) ? tx(' Ein Schuss verrät dein Boot, „Feuer einstellen“ hält es verborgen.') : ''}${L.length ? (mehr ? tx(' Oder zwei Ziele antippen.') : tx(' Oder Ziel antippen.')) : ''}` : L.length ? tx('Ziel antippen.') : tx('Kein Ziel in Reichweite.');
      const k = [zurueck];
      if (neu) k.push(knopf(tx('Bestätigen'), bestaetige, { haupt: true }));
      else { if (R.lauert(u, z)) k.push(knopf(still ? tx('Lauern') : tx('Feuer einstellen'), () => { setzeAngriff(u.id, still ? undefined : null); }, still ? {} : { kurz: tx('Nicht feuern') })); k.push(ende); }
      fuss(`${einheitText(u)}<br>${hinweis}`, k, u);
    }
  } else {
    const L = ohneBefehl(z, q); gruppen.push({ felder: L, farbe: HELL, staerke: .35 });
    const k = [zurueck, ...(L.length ? [knopf(tx('Nächste Einheit'), () => { wahl = L[0].id; ansicht.blicke(L[0].x, L[0].y); zeichne(); }, { haupt: true, kurz: tx('Nächste') })] : []), knopf(p.fern ? tx('Fertig, Plan abschicken') : zugPhase && !p.bot ? tx('Fertig, weitergeben') : tx('Fertig, Kampf zeigen'), beende, { haupt: !L.length, kurz: tx('Fertig') })];
    // Fabriken, die noch bauen können: hineinspringen statt suchen
    const frei = zugPhase ? z.gebaeude.filter(g => eigeneFabrik(z, g.x, g.y) && !q.bau.some(b => b.x === g.x && b.y === g.y) && !g.bau && q.frei >= Math.min(...R.baubar(s, z, g.art).map(t => D.einheiten[t].kosten))) : [];
    const reif = g => { const b = R.sonderbau(z, g); return Number(Boolean(b && !b.grund && D.einheiten[b.typ].kosten <= q.frei)); }; frei.sort((a, b) => reif(b) - reif(a)); // bereites Sondergebäude zuerst
    const bauen = frei.length, durst = zugPhase ? flieger(z).filter(v => R.treibstoffNach(z, v) < 0) : [];
    const text = zugPhase
      ? L.length ? `${tx('<b>Bewege deine Einheiten</b>')}<br>${tx`${L.length === 1 ? tx('Eine leuchtet noch') : tx`${L.length} leuchten noch`}. Antippen, dann ein blaues Feld wählen.`}` : `${tx('<b>Alle Einheiten sind verplant</b>')}<br>${tx`Tippe auf „Fertig“${p.bot ? tx(', dann läuft der Kampf ab') : tx(' und gib das Gerät weiter')}.`}`
      : L.length ? `${tx('<b>Wähle Ziele für deine Einheiten</b>')}<br>${tx`${L.length === 1 ? tx('Eine leuchtet und hat') : tx`${L.length} leuchten und haben`} Gegner in Reichweite. Die ${SEITE[R.ziehende(z)].name} könnten aber wegfahren.`}` : p.angriffe.length ? `${tx('<b>Alle Ziele sind gewählt</b>')}<br>${tx('Tippe auf „Fertig“, dann läuft der Kampf ab.')}` : `${tx('<b>Noch kein Gegner in Reichweite</b>')}<br>${tx('Du musst nichts tun: Deine Einheiten (◉) schießen von selbst, wenn einer nahe kommt.')}`;
    fuss(text + (durst.length ? `<br>${tx`<b class="warnung">⚠ ${durst.map(v => typ(v).name).join(', ')}: Tank leer, muss diese Runde weg vom tiefen Meer.</b>`}` : '') + (zugPhase && q.bau.length ? `<br>${tx`Im Bau: ${q.bau.map(b => DT.einheiten[b.typ].name).join(', ')}`}` : '') + (satBefehl() ? `<br>${tx`Satelliten: ${satName(satBefehl())}`}` : '') + bauwarnung(z, s) + (Q && !Q.gezuendet ? `${Q.rest !== null && !gefaehrdet(z).length ? `<br>${kopfText(z)}` : ''}${kopfwarnung(z)}` : ''), k, null, [...(Q && !Q.gezuendet ? [knopf(tx('Sprengkopf'), () => sprengkopfblatt(z))] : []), ...(bauen ? [knopf(tx('Bauen'), () => { ansicht.blicke(frei[0].x, frei[0].y); fabrikblatt(frei[0].x, frei[0].y); })] : []), ...(zugPhase && R.satellitAb(z, s) !== null ? [knopf(R.einsaetze(z) || satBefehl() ? tx('Satelliten') : tx`Satelliten ab Runde ${R.satellitAb(z, s)}`, satellitenblatt, { kurz: tx('Satelliten') })] : [])]);
  }
  ansicht.markiere(gruppen, linien);
}

/** Alles über den Sprengkopf auf einen Blick, dazu der Umkreis zum Einblenden. */
function sprengkopfblatt(z) {
  const q = z.sprengkopf, da = q.x !== null && q.x !== undefined, L = gefaehrdet(z);
  blatt(`<h2>${tx('Sprengkopf')}</h2><p>${kopfText(z)}</p>${L.length ? `<p>${tx`<b class="warnung">⚠ Im Umkreis: ${wenige(L)}</b>`}</p>` : ''}<h3>${tx('Wer was kann')}</h3><ul><li>${tx`<b>Aufnehmen und absetzen:</b> ${werKann('schleppt')}, leer und direkt daneben.`}</li><li>${tx`<b>Scharf machen:</b> ${werKann('schaerft')}, direkt daneben, ${R.SPRENGKOPF.arbeit} Runden lang.`}</li><li>${tx('<b>Entschärfen:</b> jeder gegnerische Trupp, der Gebäude einnimmt oder Minen räumt, direkt daneben. Er muss den Beschuss überstehen.')}</li></ul>`, [
    ...(da ? [knopf(tx('Auf der Karte zeigen'), () => { zu(); wahl = ziel = fremd = null; ansicht.blicke(q.x, q.y); zeichne(); }, { haupt: true }), ...(q.rest === null ? [knopf(umkreisAn ? tx('Umkreis ausblenden') : tx('Umkreis der Zündung zeigen'), () => { umkreisAn = !umkreisAn; zu(); ansicht.blicke(q.x, q.y); zeichne(); })] : [])] : []), knopf(tx('Weiterspielen'), zu, { haupt: !da })], { durch: true, seite: amZug() });
}
const werKann = k => Object.values(DT.einheiten).filter(t => t[k] && t.partei === 'menschen').map(t => t.name).join(', ');
const ohneBefehl = (z, q) => z.einheiten.filter(u => meine(u) && u.in === null && (p.schritt === 'zug' ? !q.bewegt.includes(u.id) : !befehlVon(u.id) && R.ziele(z, u.id).length));

function tippe(feld) {
  if (spielt) { ansicht.schneller(); return; }
  if (!p || !['zug', 'angriff'].includes(p.schritt) || $('blatt').className) return;
  const w = satWahl(); if (w && !feld) return;
  if (!feld) { wahl = ziel = fremd = null; return zeichne(); }
  const [x, y] = feld, s = amZug(), zugPhase = p.schritt === 'zug', z = zugPhase ? plan().zustand : offen(), u = R.aufFeld(z, x, y);
  if (w) {
    if (w.einsatz !== 'kapsel') { const linie = w.einsatz === 'orbital' && satWaffe(z) === 'staebe';
      if (w.x === x && w.y === y) { if (!linie || w.richtung !== undefined) return satBestaetige(); return; }
      if (linie && w.x !== undefined) w.richtung = richtungZu(w, { x, y }); else Object.assign(w, { x, y }); } else if (u && R.einsaetze(z).kapsel.includes(u.id)) { if (w.id === u.id) return satBestaetige(); w.id = u.id; } else return;
    ton('tipp'); return zeichne();
  }
  if (zugPhase && wahl && (!u || (arbeit(wahl) && u.id !== wahl) || (u.seite === s && u.id !== wahl))) {
    if (ziel && ziel.x === x && ziel.y === y) return bestaetige();
    if (!plan().bewegt.includes(wahl) && zielfelder(z, R.einheit(z, wahl)).some(e => e.x === x && e.y === y)) { ziel = { x, y }; return zeichne(); }
  }
  if (!zugPhase && wahl && u && u.seite !== s && R.ziele(z, wahl).some(e => e.id === u.id)) { if (ziel === u.id) return bestaetige(); ziel = u.id; return zeichne(); }
  if (zugPhase && !u && eigeneFabrik(z, x, y)) { wahl = ziel = fremd = null; zeichne(); ton('tipp'); return fabrikblatt(x, y); }
  const zentrum = !u && R.gebaeudeAuf(z, x, y);
  if (zentrum?.art === 'zentrum') {
    wahl = ziel = fremd = null; ton('tipp'); zeichne(); if (zugPhase && zentrum.seite === s) return satellitenblatt();
    hinweis(`${tx('<b>Kontrollzentrum</b>')}<br>${zentrum.seite === s ? tx('Gehört dir. Die Satelliten steuerst du beim Bewegen.') : tx`${zentrum.seite ? tx`Gehört den ${SEITE[zentrum.seite].name}` : tx('Gehört niemandem')}. Wer es einnimmt, steuert die alten Satelliten: aufklären, stören oder Kapseln abwerfen.`}`); return;
  }
  const Q = z.sprengkopf; if (!u && Q && !Q.gezuendet && Q.x === x && Q.y === y) { wahl = ziel = fremd = null; umkreisAn = Q.rest === null && !umkreisAn; ton('tipp'); zeichne(); hinweis(`${tx('<b>Sprengkopf</b>')}<br>${kopfText(z)}${Q.rest === null ? tx(' Noch einmal antippen blendet den Umkreis der Zündung ein und aus.') : ''}${kopfwarnung(z)}`); return; }
  if (zentrum?.art === 'festung') { wahl = ziel = fremd = null; ton('tipp'); zeichne(); hinweis(`${tx('<b>Festung der Maschinen</b>')}<br>${tx`Ihre Mauern halten allem stand, was wir haben, und niemand kann sie betreten. Der Sprengkopf muss höchstens ${R.SPRENGKOPF.radius} Felder davor liegen, wenn er zündet.`}`); return; }
  if (zentrum?.art in SONDER) { wahl = ziel = fremd = null; ton('tipp'); zeichne(); hinweis(`<b>${BAU[zentrum.art]}</b><br>${sonderText(z, zentrum)}`); return; }
  const spur = !u && blick() && p.zustand.spuren[blick()].find(q => q.x === x && q.y === y);
  if (spur) { wahl = ziel = fremd = null; ton('tipp'); zeichne(); const her = p.zustand.runde - spur.runde; hinweis(`<b>${DT.einheiten[spur.typ].name}</b><br>${tx`Hier zuletzt gesehen${her ? tx`, vor ${her === 1 ? tx('einer Runde') : tx`${her} Runden`}` : tx(', in dieser Runde')}. Wo die Einheit jetzt steht, weißt du nicht.`}`); return; }
  ziel = werk = null; wahl = u && meine(u) && u.id !== wahl ? u.id : null; fremd = u && !meine(u) && u.id !== fremd ? u.id : null;
  ton('tipp'); zeichne();
}
/** z: Ziel, null für „Feuer einstellen“, undefined löscht. Wer mehrfach schießt, sammelt Ziele: Ein zweites kommt dazu, ein schon gewähltes fällt weg, ein drittes ersetzt das älteste. */
function setzeAngriff(id, z) {
  const n = salve(R.einheit(offen(), id)), da = befehleVon(id), doppelt = da.some(a => a.ziel === z); let L = [];
  if (z === null) L = [{ id, ziel: null }]; else if (z !== undefined) L = doppelt ? da.filter(a => a.ziel !== z) : [...da.slice(n > 1 ? -(n - 1) : da.length), { id, ziel: z }];
  ton('befehl'); p.angriffe = [...p.angriffe.filter(a => a.id !== id), ...L]; ziel = null;
  const offenesZiel = z != null && L.length < n && R.ziele(offen(), id).some(q => !L.some(a => a.ziel === q.id)); if (!offenesZiel) wahl = null; // Beim ersten von zwei Zielen bleibt die Einheit gewählt
  sichere(); zeichne();
}
/** Einwurzeln ist endgültig, deshalb die Nachfrage. */
function wurzelblatt(z, u) {
  const n = R.waldfelder(z, u.x, u.y).length;
  blatt(`<h2>${tx('Hier einwurzeln?')}</h2><p>${tx`${n === 1 ? tx('Ein Nachbarfeld wird') : tx`${n} Nachbarfelder werden`} nach dem Kampf zu Wald. Pflanzen direkt daneben heilen dann doppelt.`}</p><p>${tx`<b class="warnung">Der ${typ(u).name} bewegt sich danach nie wieder.</b> In dieser Phase bleibt er schon stehen.`}</p>`,
    [knopf(tx('Einwurzeln'), () => { p.zuege.push({ art: 'einwurzeln', id: u.id }); wahl = ziel = fremd = null; ton('befehl'); sichere(); zu(); zeichne(); }), knopf(tx('Noch nicht'), () => { zu(); zeichne(); }, { haupt: true })], { durch: true, seite: u.seite });
}
function bestaetige() {
  if (ziel === null || !wahl) return;
  if (p.schritt === 'angriff') return setzeAngriff(wahl, ziel);
  ton('befehl'); p.zuege.push({ art: arbeit(wahl) ? werk.art : R.einheit(plan().zustand, wahl).in === null ? 'zug' : 'aussteigen', id: wahl, x: ziel.x, y: ziel.y }); wahl = ziel = werk = null; sichere(); zeichne();
}
/** Letzte Warnung vor der Flut: Wer steht noch im Flussbett? */
function sprengblatt(z, u) {
  const nass = z.einheiten.filter(w => w.in === null && w.seite === u.seite && !R.fliegt(w) && R.inFlut(z, w.x, w.y)), bleiben = R.gerettet(z) - nass.filter(w => w.freund && typ(w).treibt).length;
  blatt(`<h2>${tx('Damm sprengen?')}</h2><p>${tx`Die Flut trifft <b>${R.amZiel(z)} Maschinen</b>. Der Trupp muss dafür den nächsten Angriff überstehen.`}</p>${nass.length ? `<p>${tx`<b>Achtung, eigene Seite im Flussbett:</b> ${nass.map(w => typ(w).name).join(', ')}. Wer dort steht, ist verloren.`}</p>` : ''}${bleiben < (z.ziel.retten ?? 0) ? `<p>${tx('<b>Damit gehen zu viele Wurzelherzen verloren, und die Mission ist gescheitert.</b>')}</p>` : ''}`,
    [knopf(tx('Sprengen'), () => { p.zuege.push({ art: 'zuenden', id: u.id }); wahl = ziel = fremd = null; ton('befehl'); sichere(); zu(); zeichne(); }), knopf(tx('Noch warten'), () => { zu(); zeichne(); }, { haupt: true })], { durch: true, seite: u.seite });
}
/** Wie man einlädt, und warum es gerade nicht geht. L: Felder, die u erreicht. */
function bordHinweis(z, u, L) {
  if (u.in !== null) return '';
  if (typ(u).traegt && !R.anBord(z, u).length) return `<br>${tx`Leer. Zum Einladen ${typ(u).traegt === 'flieger' ? tx('einen Flieger') : typ(u).traegt === 'boden' ? tx('eine Bodeneinheit am Strand') : tx('einen Trupp')} wählen und hierher ziehen.`}`;
  if (R.fliegt(u) || R.schwimmt(u) || L.some(e => e.einsteigen !== null)) return '';
  const v = z.einheiten.filter(w => w.seite === u.seite && w.in === null && typ(w).traegt === 'boden' && R.abstand(w.x, w.y, u.x, u.y) <= 2).sort((a, b) => R.abstand(a.x, a.y, u.x, u.y) - R.abstand(b.x, b.y, u.x, u.y))[0];
  if (!v) return '';
  const name = typ(v).name;
  return '<br>' + (R.anBord(z, v).length ? tx`${name}: schon beladen.` : R.anBord(z, u).length ? tx`${name}: nimmt keine beladenen Fahrzeuge mit.`
    : !R.liegtAn(z, v.x, v.y) ? tx`${name}: Fahr es zum Einladen auf den Strand oder ins flache Wasser direkt daneben.` : tx`${name}: Eingestiegen wird vom Strand aus, von einem Sandfeld direkt daneben.`);
}
const einsteigText = (z, v) => (typ(v).traegt === 'flieger' ? tx`Landet auf dem ${typ(v).name} (Platz ${R.anBord(z, v).length + 1} von ${typ(v).plaetze}): wird betankt und repariert, startet ab nächster Runde.` : R.schwimmt(v) ? tx`Geht an Bord: ${typ(v).name}. An Land geht es ab nächster Runde, an Strand oder Hafen, auch vom flachen Wasser daneben.` : tx`Steigt ins ${typ(v).name} ein, aussteigen geht ab nächster Runde.`);
/** Bauliste einer eigenen Fabrik. Bezahlt wird erst, wenn die Einheit erscheint. */
function fabrikblatt(x, y) {
  const s = amZug(), q = plan(), da = q.bau.find(b => b.x === x && b.y === y), frei = q.frei + (da ? D.einheiten[da.typ].kosten : 0);
  const setze = t => { p.zuege = p.zuege.filter(b => !(b.art === 'bauen' && b.x === x && b.y === y)); if (t) p.zuege.push({ art: 'bauen', x, y, typ: t }); wahl = ziel = fremd = null; ton('befehl'); sichere(); zu(); zeichne(); };
  const g = R.gebaeudeAuf(q.zustand, x, y), sonder = R.sonderbau(q.zustand, g);
  const art = g.art, steht = R.aufFeld(q.zustand, x, y), zurueck = () => { zu(); fabrikblatt(x, y); };
  if (g.bau) return blatt(`<h2>${BAU[art]}</h2><p>${sonderText(q.zustand, g)}</p><p>${tx('Solange der Bau läuft, entsteht hier nichts anderes. Zur Fertigstellung muss das Feld frei sein.')}</p>${q.zustand.einmalig ? `<p>${tx('Endet die Mission vorher, ist der Bau verloren. Nur eine fertige Einheit kommt mit.')}</p>` : ''}`, [knopf(tx('Details'), () => details(g.bau.typ, { zurueck })), knopf(tx('Zurück zur Karte'), () => { zu(); zeichne(); }, { haupt: true })], { durch: true, seite: s });
  blatt(`<h2>${BAU[art]}</h2><p>${tx`Du hast <b>${frei} Material</b>. Die Einheit steht nach dem nächsten Kampf ${art === 'hafen' ? tx('im Hafen') : tx('auf dem Fabrikfeld')}.`}</p>${art in SONDER ? `<p>${sonderText(q.zustand, g)}</p>` : ''}${sonder && q.zustand.einmalig && s === 'A' && sonder.grund !== 'gesperrt' ? `<p>${tx`<b class="warnung">⚠ Nur einmal.</b> ${EINMALIG}.`}</p>` : ''}${steht ? `<p>${tx`<b>Achtung:</b> Hier steht noch ${typ(steht).name}. Bleibt das Feld besetzt, wird nichts gebaut und nichts bezahlt.`}</p>` : ''}<div class="bauliste" id="bauliste"></div>`,
    [...(da ? [knopf(tx`${DT.einheiten[da.typ].name} doch nicht bauen`, () => setze(null))] : []), knopf(tx('Zurück zur Karte'), () => { zu(); zeichne(); }, { haupt: true })], { durch: true, seite: s });
  const warum = { vorhanden: tx('Es gibt immer nur eine zur gleichen Zeit'), anderswo: tx('Wird schon anderswo gebaut'), gesperrt: tx('Verloren, kommt nicht wieder'), halten: tx`Ab Runde ${sonder?.ab}` };
  for (const n of [...(sonder ? [sonder.typ] : []), ...R.baubar(s, q.zustand, art)]) {
    const t = DT.einheiten[n], sperre = n === sonder?.typ && sonder.grund, b = knopf('', () => setze(n), { aus: t.kosten > frei || Boolean(sperre) }); b.innerHTML = `<span>${n === da?.typ ? '✓ ' : ''}${t.name}${t.sonder ? ` <small>(${sperre ? warum[sperre] : tx`Sondereinheit, ${R.BAUZEIT} Runden Bau, sofort bezahlt`})</small>` : ''}</span><i>${t.kosten} M</i>`; if (t.sonder) b.classList.add('sonder');
    const i = knopf('?', () => details(n, { zurueck })); i.className = 'frage'; i.ariaLabel = tx`${t.name}: Details`; $('bauliste').append(b, i);
  }
}
function nimmZurueck() {
  const w = satWahl(); if (w) { if (w.richtung !== undefined) delete w.richtung; else if (w.x === undefined && w.id === undefined) sat = null; else delete w.x, delete w.y, delete w.id; }
  else if (ziel !== null) ziel = null; else if (wahl && arbeit(wahl)) werk = null; else if (wahl || fremd) wahl = fremd = null; else { (p.schritt === 'zug' ? p.zuege : p.angriffe).pop(); sichere(); }
  zeichne();
}
function beende() {
  const z = p.schritt === 'zug' ? plan() : null, n = ohneBefehl(z ? z.zustand : offen(), z).length;
  const los = () => { zu(); wahl = ziel = fremd = null; if (p.fern) sicher(() => fern.schicke(p)); else if (p.schritt === 'zug') { p.schritt = 'uebergabe'; sichere(); if (p.bot) sicher(botZieht); else uebergabe(); } else loese(); };
  const durst = z ? flieger(z.zustand).filter(u => R.treibstoffNach(z.zustand, u) < 0) : [];
  const kopfzone = z && laeuftZuender(z.zustand)?.rest === 1 && !p.zuege.some(b => b.art === 'entschaerfen') ? gefaehrdet(z.zustand) : [];
  if (!n && !durst.length && !kopfzone.length) return los();
  const text = p.schritt === 'zug' ? (n === 1 ? tx('Eine Einheit bleibt stehen.') : tx`${n} Einheiten bleiben stehen.`) : n === 1 ? tx('Eine Einheit hätte ein Ziel, hat aber keinen Befehl.') : tx`${n} Einheiten hätten ein Ziel, haben aber keinen Befehl.`;
  blatt(`<h2>${tx('Wirklich beenden?')}</h2>${n ? `<p>${text}</p>` : ''}${durst.length ? `<p>${tx`<b class="warnung">⚠ Ohne Treibstoff über tiefem Meer: ${durst.map(voll).join(', ')}. ${durst.length === 1 ? tx('Er stürzt') : tx('Sie stürzen')} am Ende dieser Runde ab.</b>`}</p>` : ''}${kopfzone.length ? `<p>${tx`<b class="warnung">⚠ Der Sprengkopf zündet nach diesem Zug. ${kopfzone.length === 1 ? tx('Im Umkreis steht noch') : tx('Im Umkreis stehen noch')}: ${wenige(kopfzone)}. Wer dort bleibt, ist verloren.</b>`}</p>` : ''}`, [knopf(tx('Beenden'), los, { haupt: !durst.length && !kopfzone.length }), knopf(tx('Weiter planen'), zu, { haupt: durst.length + kopfzone.length > 0 })], { durch: true, seite: amZug() });
}

// ---- Übergabe und Auflösung ----
function uebergabe() {
  const z = offen(), s = R.angreifende(z);
  ansicht.markiere(); ansicht.zeige(z); ansicht.nacht(R.istNacht(z)); $('kopf').hidden = $('fuss').hidden = true;
  const kampf = !R.wieder(z) && p.letzte?.ereignisse.some(e => e.art === 'angriff');
  const los = () => { zu(); ton('dran'); p.schritt = 'angriff'; sichere(); ansicht.uebersicht(); zeichne(); };
  const k = [knopf(tx('Ich bin dran'), los, { haupt: !kampf })];
  if (p.letzte && !R.wieder(z)) k[kampf ? 'unshift' : 'push'](knopf(tx('Erst ansehen, was zuletzt geschah'), async () => { zu(); await wiederhole(); uebergabe(); }, { haupt: kampf }));
  blatt(`<h2>${tx`${SEITE[s].zeichen} ${SEITE[s].name} sind dran`}</h2><p>${tx`Gib das Gerät weiter. ${SEITE[R.ziehende(z)].name} haben ihre Züge verdeckt geplant.`}</p><p>${tx('Das machst du jetzt:')}</p><ol><li>${tx('<b>Angreifen:</b> Wähle Ziele, falls Gegner in Reichweite sind.')}</li><li>${tx('<b>Kampf:</b> Beide Pläne laufen ab.')}</li>${z.beginn === 'wechsel' && z.phase === 2 ? '' : `<li>${tx('<b>Bewegen:</b> Plane deine eigenen Züge.')}</li>`}<li>${tx('<b>Weitergeben.</b>')}</li></ol>`, k, { seite: s });
}
/** Zu zweit am selben Gerät, wechselnder Rundenbeginn: Eben hat die eine Seite angegriffen, die neue Runde beginnt aber die andere. */
function weitergabe() {
  const s = R.ziehende(p.zustand), kampf = p.letzte?.ereignisse.some(e => e.art === 'angriff');
  ansicht.markiere(); $('kopf').hidden = $('fuss').hidden = true;
  const los = async sehen => { zu(); ton('dran'); p.schritt = 'zug'; sichere(); if (sehen) await wiederhole(); else ansicht.nacht(R.istNacht(p.zustand)); ansicht.uebersicht(); await planer(); };
  const k = [knopf(tx('Ich bin dran'), () => los(false), { haupt: !kampf })];
  if (p.letzte) k[kampf ? 'unshift' : 'push'](knopf(tx('Erst ansehen, was zuletzt geschah'), () => sicher(() => los(true)), { haupt: kampf }));
  blatt(`<h2>${tx`${SEITE[s].zeichen} ${SEITE[s].name} beginnen Runde ${p.zustand.runde}`}</h2><p>${tx`Gib das Gerät weiter. Der Rundenbeginn wechselt, deshalb bewegen die ${SEITE[s].name} jetzt noch einmal.`}</p><p>${tx('Das machst du jetzt:')}</p><ol><li>${tx('<b>Bewegen:</b> Plane deine eigenen Züge.')}</li><li>${tx('<b>Weitergeben.</b>')}</li></ol>`, k, { seite: s });
}
async function loese() {
  const ich = blick(), vorher = p.zustand, { zustand, ereignisse } = R.loeseAuf(vorher, ...(p.freunde && R.ziehende(vorher) !== 'A' ? [p.zuege, alleAngriffe()] : [alleZuege(), p.angriffe]));
  // Vor der Animation speichern: Wer die Seite schliesst, kann nichts ungeschehen machen.
  p = { ...p, zustand, zuege: [], angriffe: [], freunde: null, letzte: ich ? R.wahrnehmung(vorher, zustand, ereignisse, ich) : { vorher, ereignisse }, schritt: zustand.sieger ? 'ende' : !p.bot && !p.fern && R.wieder(zustand) ? 'weitergabe' : 'zug' }; if (p.fern) fern.naechstePhase(p); sichere();
  await wiederhole(true); if (p.schritt === 'ende') { ton('sieg'); siegerblatt(); } else bericht();
}
const satSatz = (e, n) => (e.einsatz === 'orbital' ? WAFFEN[e.waffe].gemeldet : e.einsatz === 'aufklaerung' ? tx('Satelliten klären ein Gebiet auf') : e.einsatz === 'stoerung' ? tx('Störsignal: Im Gebiet sieht man nur noch ein Feld weit') : e.einsatz === 'material' ? tx`Materialkapsel: +${e.wert} Material` : e.id !== undefined ? tx`Reparaturkapsel für ${n(e.id)}: +${e.plus} LP` : tx('Die Reparaturkapsel ist verloren, die Einheit gibt es nicht mehr'));
/** Wer mit dem Fahrzeug oder Schiff untergegangen ist. */
const ladung = (e, vorher) => { if (!e.mit?.length) return ''; const L = e.mit.map(id => R.einheit(vorher, id)), schiff = R.schwimmt(R.einheit(vorher, e.id) ?? { typ: e.typ }); return schiff ? tx`, mit ihm ${L.every(Boolean) ? L.map(voll).join(', ') : tx('alles an Bord')}` : tx(', samt Trupp an Bord'); };
/** In der Kampagne ist eine verlorene Sondereinheit für immer weg. Das steht im Baumenü und im Einheitenblatt, bevor es passiert. */
const EINMALIG = tx('In dieser Kampagne gibt es sie nur einmal: Geht sie verloren, ist sie für immer weg, samt Erfahrung. Nur ein Neustart der Mission holt sie zurück');
const fuerImmerWeg = L => (L.length ? `<p class="ansage">${tx`<b>Für immer verloren:</b> ${L.map(n => DT.einheiten[n].name).join(', ')}. Diese Sondereinheit gibt es in dieser Kampagne nicht mehr.`}</p>` : '');
const SONDERSATZ = {
  aufgenommen: (e, n) => tx`${n(e.id)} nimmt den Sprengkopf auf`,
  abgesetzt: (e, n) => (e.liegt ? tx('Der Träger ist zerstört, der Sprengkopf bleibt liegen') : tx`${n(e.id)} setzt den Sprengkopf ab`),
  geschaerft: (e, n) => (e.rest ? tx`${SEITE[e.seite].zeichen} Der Sprengkopf ist scharf: Der Zünder läuft ${e.rest} Runden` : tx`${n(e.id)} macht den Sprengkopf scharf (${e.stand}/${R.SPRENGKOPF.arbeit})`),
  entschaerft: (e, n) => tx`${n(e.id)} entschärft den Zünder`,
  zuender: e => tx`${SEITE[e.seite].zeichen} Der Zünder läuft: noch ${e.rest === 1 ? tx('eine Runde') : tx`${e.rest} Runden`}`,
  zuendung: e => tx`Der Sprengkopf zündet. Im Umkreis: ${e.menschen} von uns, ${e.maschinen} Maschinen`,
  verstrahlt: (e, n) => tx`${n(e.id)} im verstrahlten Land: −${e.schaden} LP`,
  baubeginn: e => tx`${SEITE[e.seite].zeichen} ${SEITE[e.seite].name} bauen einen ${DT.einheiten[e.typ].name}, fertig in Runde ${e.fertig}`,
  bau_fertig: e => tx`${SEITE[e.seite].zeichen} ${DT.einheiten[e.typ].name} ist fertig`,
  bau_verloren: e => tx`${SEITE[e.seite].zeichen} ${BAU[D.einheiten[e.typ].sonder]} verloren: Der halbfertige ${DT.einheiten[e.typ].name} und sein Material sind weg`,
  eingewurzelt: e => tx`${SEITE[e.seite].zeichen} Der Urbaum schlägt Wurzeln: ${e.felder.length} ${e.felder.length === 1 ? tx('Feld wird') : tx('Felder werden')} Wald`,
  moralschock: e => tx`${SEITE[e.seite].zeichen} ${DT.einheiten[e.typ].name} gefallen, Moralschock: ${e.ids.length ? tx`${e.ids.length} ${e.ids.length === 1 ? tx('Einheit greift') : tx('Einheiten greifen')} eine Runde lang schwächer an` : tx('niemand stand nah genug')}${fuerImmerGefallen(p.zustand, e) ? tx('. Für diese Kampagne ist er verloren') : ''}`,
};
function bericht() {
  const { vorher, ereignisse } = letzter(), s = p.schritt === 'weitergabe' ? amZug() : R.ziehende(p.zustand), geld = p.zustand.gebaeude.some(g => g.art === 'fabrik') ? ` ${tx`Du hast ${p.zustand.material[s]} Material.`}` : '', n = id => { const u = R.einheit(vorher, id); return u ? `${SEITE[u.seite].zeichen} ${voll(u)}` : tx('Ein ungesehener Gegner'); }, L = [];
  for (const e of ereignisse) {
    if (e.art === 'angriff') L.push(tx`${n(e.id)} → ${n(e.ziel)}: −${e.schaden} LP${e.gezielt ? '' : tx(' (gelauert)')}`);
    else if (e.art === 'zerstoert') L.push(tx`<b>${n(e.id)} zerstört${ladung(e, vorher)}</b>`);
    else if (e.art === 'abgestuerzt') L.push(tx`<b>${n(e.id)} stürzt ab: kein Treibstoff mehr</b>`);
    else if (e.art === 'eingenommen') L.push(tx`<b>${n(e.id)} nimmt ${BAU[R.gebaeudeAuf(vorher, e.x, e.y).art]} ein</b>`);
    else if (e.art === 'befoerdert') L.push(tx`<b>${n(e.id)} steigt auf: ${RAENGE[e.rang]}</b>`);
    else if (e.art === 'hinterhalt') L.push(tx`<b>${n(e.id)} stößt ${vorher.nebel ? tx('im Nebel auf einen Gegner') : tx('auf ein getauchtes Boot')} und hält an</b>`);
    else if (e.art === 'verhindert') L.push(tx`${n(e.id)} kommt nicht zu ihrem Befehl: Das Feld ist besetzt oder zu weit weg`);
    else if (e.art === 'mine') L.push(tx`<b>${n(e.id)} gerät auf eine Mine: −${e.schaden} LP</b>`);
    else if (e.art === 'vermint') L.push(tx`${n(e.id)} legt eine Mine`);
    else if (e.art === 'gesperrt') L.push(tx`${n(e.id)} baut eine Panzersperre`);
    else if (e.art === 'geraeumt') L.push(tx`${n(e.id)} räumt eine ${e.sperre ? tx('Panzersperre') : tx('Mine')}`);
    else if (e.art === 'satellit') L.push(`${e.einsatz === 'stoerung' && e.seite !== augen() ? '<b>' : ''}${SEITE[e.seite].zeichen} ${satSatz(e, n)}${e.einsatz === 'stoerung' && e.seite !== augen() ? '</b>' : ''}`);
    else if (e.art === 'entkommen') L.push(tx`<b>${n(e.id)} ist schwer getroffen und entkommt</b>`);
    else if (e.art === 'gewachsen') L.push(tx`${n(e.id)} wächst: ${RAENGE[e.rang]}`);
    else if (e.art === 'getrieben') L.push(tx`${SEITE[e.seite ?? 'B'].zeichen} Neuer Trieb: ${DT.einheiten[e.typ].name}`);
    else if (e.art === 'verstaerkung') L.push(tx`<b>${SEITE[e.seite].zeichen} Verstärkung trifft ein: ${e.einheiten.length} Einheiten</b>`);
    else if (e.art === 'bemannt') L.push(tx`<b>${DT.einheiten[e.typ].name} bemannt</b>: Das Schiff gehört jetzt dir`);
    else if (e.art === 'uebergelaufen') L.push(tx`<b>${n(e.id)} läuft zu ${e.seite === augen() ? tx('uns') : tx('den Menschen')} über</b>`);
    else if (e.art === 'fund') L.push(tx`<b>${n(e.id)} sichert einen Fund</b>`);
    else if (e.art === 'einschlag') L.push(`<b>${WAFFEN[e.waffe].name}: ${e.treffer.length === 1 ? tx('1 Einheit getroffen') : e.treffer.length ? tx`${e.treffer.length} Einheiten getroffen` : tx('niemand getroffen')}${e.bunker ? tx`, ${e.bunker.length === 1 ? tx('ein Bunker') : tx`${e.bunker.length} Bunker`} zerstört` : ''}</b>`);
    else if (e.art === 'flut') L.push(tx`<b>Der Damm bricht: ${e.maschinen} Maschinen fortgespült</b>`);
    else if (e.art === 'geborgen') L.push(tx`${n(e.id)} birgt ${e.wert} Material`);
    else if (e.art === 'gebaut') L.push(`${SEITE[R.ziehende(vorher)].zeichen} ${tx`${DT.einheiten[e.typ].name} gebaut`}`);
    else if (e.art in SONDERSATZ) L.push(`<b>${SONDERSATZ[e.art](e, n)}</b>`);
    else if (e.art === 'bau_blockiert' && R.gebaeudeAuf(vorher, e.x, e.y)?.bau) L.push(tx`<b>${BAU[R.gebaeudeAuf(vorher, e.x, e.y).art]} besetzt: Der ${DT.einheiten[R.gebaeudeAuf(vorher, e.x, e.y).bau.typ].name} ist fertig und wartet auf das freie Feld</b>`);
    else if (e.art === 'bau_blockiert') L.push((R.gebaeudeAuf(vorher, e.x, e.y)?.art === 'hafen' ? tx('Hafen') : tx('Fabrikfeld')) + tx(' besetzt: nichts gebaut, nichts bezahlt'));
    else if (e.art === 'repariert') L.push(tx`${n(e.id)} ${e.auf === undefined ? tx('repariert') : tx('an Deck repariert')}: +${e.plus} LP`);
    else if (e.art === 'verseucht') L.push(tx`${n(e.id)} im verseuchten Land: −${e.schaden} LP`);
  }
  const los = () => { zu(); ansicht.uebersicht(); if (p.schritt === 'weitergabe') weitergabe(); else sicher(botDran() ? botZieht : planer); };
  blatt(`<h2>${tx('Kampfbericht')}</h2>${ereignisse.some(e => e.art === 'angriff') ? '' : `<p>${tx('Kein Schuss ist gefallen: Nach den Bewegungen stand niemand in Reichweite.')}</p>`}${L.length ? `<ul>${L.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}<p>${botDran() ? tx('<b>Der Computer plant jetzt seinen Zug.</b> Danach wählst du deine Ziele.') : p.fern && p.schritt === 'angriff' ? tx('<b>Du bist dran.</b> Dein Mitspieler plant verdeckt den nächsten Zug, du wählst jetzt deine Ziele.') : p.schritt === 'weitergabe' ? tx`<b>Gib danach das Gerät weiter.</b> Runde ${p.zustand.runde} beginnen die ${SEITE[R.ziehende(p.zustand)].name}.` : `${p.bot ? tx('<b>Du bist dran.</b>') : tx('<b>Du bleibst dran.</b>')} ${R.wieder(p.zustand) ? tx`Runde ${p.zustand.runde} beginnst du, also bewegst du deine ${SEITE[s].name} gleich noch einmal.` : tx`Bewege jetzt deine ${SEITE[s].name}.`}${geld}`}</p>`, [knopf(botDran() || p.schritt !== 'zug' ? tx('Weiter') : tx('Jetzt bewegen'), los, { haupt: true }), knopf(tx('Noch einmal ansehen'), async () => { zu(); await wiederhole(true); bericht(); })], { durch: true, seite: s });
}
const NAME = (id, L) => { const u = L.find(v => v.id === id); return u ? voll(u) : tx('Ein ungesehener Gegner'); };
/** Heller Schirm bei der Zündung. Liefert eine Funktion, die ihn wieder wegnimmt. */
function schirm() { const d = document.createElement('div'); d.className = 'blitz'; document.body.append(d); setTimeout(() => d.classList.add('an'), 700); return () => { d.classList.add('an'); setTimeout(() => { d.classList.add('aus'); d.classList.remove('an'); setTimeout(() => d.remove(), 2400); }, 350); }; }
async function wiederhole(live = false) {
  const { vorher, ereignisse } = letzter(), bekannt = [...vorher.einheiten];
  for (const e of ereignisse) if (['gebaut', 'getrieben'].includes(e.art) || (e.art === 'uebergelaufen' && !bekannt.some(u => u.id === e.id))) bekannt.push({ id: e.id, typ: e.typ }); else if (e.art === 'verstaerkung') bekannt.push(...e.einheiten);
  const zeuge = p.bot ? (p.bot.seite === 'A' ? 'B' : 'A') : null, kern = imKern(), film = live && !p.fern ? e => clipZu(e, vorher, zeuge, D.einheiten, kern) : () => null; // Beim erneuten Ansehen und in Fernpartien läuft kein Clip
  for (const e of ereignisse) { const c = film(e) ?? (e.art === 'satellit' && e.einsatz === 'orbital' && !p.fern ? waffenfilm(e.waffe, kern) : null); if (c && faellig(c)) bereite(jetzt(c)); }
  spielt = true; ansicht.nebel(nebelbild(vorher, vorher.blick)); ansicht.nacht(R.istNacht(vorher)); kopf(vorher, tx('Beide Pläne laufen ab'), null); if (live) schritte(vorher, 'kampf'); else $('schritte').hidden = true;
  const weg = knopf(tx('Überspringen'), () => ansicht.ueberspringe(), { aus: true }); setTimeout(() => { weg.disabled = false; }, 1500);
  const k = [weg], n = id => NAME(id, bekannt);
  fuss(`${tx('<b>Zuschauen</b>')}<br>${tx('Karte antippen beschleunigt.')}`, k);
  const satz = e => ({
    bewegt: () => tx`${n(e.id)} bewegt sich`, hinterhalt: () => tx`${n(e.id)} stößt ${vorher.nebel ? tx('im Nebel auf einen Gegner') : tx('auf ein getauchtes Boot')}`, verhindert: () => tx`${n(e.id)} kommt nicht zu ihrem Befehl`, mine: () => tx`${n(e.id)} gerät auf eine Mine: −${e.schaden} LP`, vermint: () => tx`${n(e.id)} legt eine Mine`, gesperrt: () => tx`${n(e.id)} baut eine Panzersperre`, geraeumt: () => tx`${n(e.id)} räumt eine ${e.sperre ? tx('Panzersperre') : tx('Mine')}`, verschwunden: () => `${n(e.id)} ${D.einheiten[bekannt.find(u => u.id === e.id)?.typ]?.taucht ? tx('taucht ab') : tx('verschwindet im Nebel')}`, angriff: () => tx`${n(e.id)} ${e.gezielt ? tx('trifft') : tx('schießt aus der Lauer auf')} ${n(e.ziel)}: −${e.schaden} LP`,
    ...Object.fromEntries(Object.entries(SONDERSATZ).map(([a, f]) => [a, () => f(e, n)])),
    satellit: () => satSatz(e, n), zerstoert: () => tx`${DT.einheiten[e.typ].name} zerstört${ladung(e, vorher)}`, abgestuerzt: () => tx`${n(e.id)} stürzt ab: kein Treibstoff mehr`, repariert: () => tx`${n(e.id)} ${e.auf === undefined ? tx('repariert') : tx('an Deck repariert')}: +${e.plus} LP`, verseucht: () => tx`${n(e.id)} leidet im verseuchten Land: −${e.schaden} LP`,
    befoerdert: () => tx`${n(e.id)} steigt auf: ${RAENGE[e.rang]}`, eingenommen: () => tx('Gebäude eingenommen'), fund: () => tx`${n(e.id)} sichert einen Fund`, flut: () => tx('Der Damm bricht!'), einschlag: () => WAFFEN[e.waffe].ruf, entkommen: () => tx`${n(e.id)} entkommt`, gewachsen: () => tx`${n(e.id)} wächst mit der Sonne`, verstaerkung: () => tx`${SEITE[e.seite].name}: Verstärkung trifft ein`, uebergelaufen: () => tx`${n(e.id)} läuft über`, bemannt: () => (e.von ? tx`${n(e.von)} geht an Bord` : tx('Ein Schiff ist bemannt')), getrieben: () => tx`Ein neuer Trieb: ${DT.einheiten[e.typ].name}`, geborgen: () => tx`${n(e.id)} birgt ${e.wert} Material`, gebaut: () => tx`${DT.einheiten[e.typ].name} gebaut`, eingestiegen: () => tx`${n(e.id)} steigt ein`, bau_blockiert: () => R.gebaeudeAuf(vorher, e.x, e.y)?.bau ? tx('Die Sondereinheit wartet, bis das Feld frei ist') : tx`${R.gebaeudeAuf(vorher, e.x, e.y)?.art === 'hafen' ? tx('Der Hafen') : tx('Die Fabrik')} ist besetzt, es wird nichts gebaut`, ausgestiegen: () => tx`${n(e.id)} steigt aus`,
  })[e.art]?.();
  let blitz = null; await stelle(vorher); // nach einer Zündung steht sonst schon der Krater da
  if (!ereignisse.length) { hinweis(`${tx('<b>Zuschauen</b>')}<br>${tx('In dieser Phase ist nichts passiert.')}`); await new Promise(r => setTimeout(r, 1200)); }
  try { await ansicht.spiele(vorher, ereignisse, e => { if (e.art === 'zuendung') blitz = schirm(); hinweis(`<b>${e.art === 'angriff' ? tx('Kampf') : tx('Zuschauen')}</b><br>${satz(e) ?? ''}`); }, async e => { const c = film(e); if (c) await clip(c, c === 'legende' ? tx`${n(e.id)}: Legende` : null); }); } catch (e) { console.error('Wiedergabe', e); } // Der Ausgang ist schon gespeichert, es geht weiter.
  await stelle(p.zustand); if (blitz) { ansicht.nebel(null); ansicht.zeige(offen()); blitz(); }
  if (vorher.nebel || vorher.minen || vorher.meer) { ansicht.nebel(nebelbild(p.zustand, blick())); ansicht.zeige(offen()); }
  spielt = false;
}
function siegerblatt() {
  const z = p.zustand; ansicht.nebel(null); ansicht.zeige(z); $('kopf').hidden = $('fuss').hidden = true;
  if (p.kampagne) return missionsende();
  if (p.fern) return blatt(`<h2>${SEITE[z.sieger].zeichen} ${z.sieger === p.fern.seite ? tx('Du gewinnst') : tx('Dein Mitspieler gewinnt')}</h2><p>${tx`${GRUND[z.grund]} Runde ${z.runde}.`}</p>${gedenken(z)}`,
    [...(p.letzte && z.grund !== 'aufgegeben' ? [knopf(tx('Letzten Kampf ansehen'), async () => { zu(); await wiederhole(); siegerblatt(); })] : []), knopf(tx('Partie entfernen'), () => fern.entferne(p, siegerblatt)), knopf(tx('Startbildschirm'), start, { haupt: true })], { durch: true, seite: z.sieger });
  blatt(`<h2>${SEITE[z.sieger].zeichen} ${p.bot ? (z.sieger === p.bot.seite ? tx('Der Computer gewinnt') : tx('Du gewinnst')) : tx`${SEITE[z.sieger].name} gewinnen`}</h2><p>${tx`${GRUND[z.grund]} Runde ${z.runde}.${p.bot ? ` ${tx`Spielstärke: ${STAERKE[p.bot.stufe]}.`}` : ''}`}</p>${gedenken(z)}`,
    [...(p.letzte && z.grund !== 'aufgegeben' ? [knopf(tx('Letzten Kampf ansehen'), async () => { zu(); await wiederhole(); siegerblatt(); })] : []), knopf(tx('Neue Partie'), () => neu(), { haupt: true })], { durch: true, seite: z.sieger });
}
const weiter = async () => { if (p.schritt === 'ende') siegerblatt(); else if (botDran()) { zu(); ansicht.uebersicht(); await botZieht(); } else if (p.schritt === 'uebergabe') uebergabe(); else if (p.schritt === 'weitergabe') weitergabe(); else if (p.schritt === 'warten') sicher(() => fern.warte(p)); else { zu(); ansicht.uebersicht(); await planer(); } };

// ---- Einheitenblatt: grosses, drehbares Modell und alle Werte ----
const ANTRIEB = { fuss: tx('zu Fuß'), rad: tx('Räder'), kette: tx('Ketten'), beine: tx('Beine'), wurzel: tx('Wurzeln'), luft: tx('fliegt'), schiff: tx('Schiff'), boot: tx('Boot, auch an Strand') };
function details(name, { u = null, zurueck = null } = {}) {
  const t = DT.einheiten[u?.typ ?? name], s = u?.seite ?? (t.partei === 'menschen' ? 'A' : 'B'), alle = Object.keys(D.einheiten), [a, b] = t.reichweite;
  const balken = (was, wert, max, text = wert) => `<dt>${was}</dt><dd><i style="width:${Math.min(100, Math.round(100 * wert / max))}%"></i><span>${text}</span></dd>`;
  const kann = [t.sonder && tx`Sondereinheit: Bau nur ${{ ruestungswerk: tx('im Rüstungswerk'), kernschmiede: tx('in der Kernschmiede'), mutterbaum: tx('im Mutterbaum') }[t.sonder]}, ${R.BAUZEIT} Runden lang und für den Gegner sichtbar. Immer nur eine zur gleichen Zeit`, t.sonder && p?.zustand?.einmalig && s === 'A' && EINMALIG, t.salve > 1 && tx('Schießt zweimal je Runde, auf zwei verschiedene Ziele'), t.steigt && tx('Steigt über Gebirge und Sperren, Minen schaden ihm nicht'), t.nahschwach && tx('Schwäche: Direkt daneben trifft er nur halb so hart'), t.wurzelt && tx('Kann einwurzeln: Nachbarfelder werden Wald, Pflanzen daneben heilen doppelt'), t.wurzelt && tx('Schwäche: Danach bewegt er sich nie wieder. Nachts schläft er, außer nahe dem Mutterbaum'), t.sonder && !t.luft && tx('Schwäche: Trifft keine Flieger'), t.sonder && tx`Schwäche: Fällt er, greifen eigene Einheiten im Umkreis von ${R.SCHOCK.radius} Feldern eine Runde lang um ${R.SCHOCK.abzug} % schwächer an`, t.artillerie && tx('Schießt nicht, wenn sie zuletzt gefahren ist, und lauert nicht'), t.einnehmen && tx('Nimmt Gebäude und Hauptquartier ein'), t.schleppt && tx('Kann den Sprengkopf tragen, leer und mit halber Fahrt'), t.schaerft && tx('Kann den Sprengkopf scharf machen'), t.pionier && tx`Legt Minen, baut Panzersperren und räumt beides, je ${R.STELLUNG} Material`, t.sturm && tx('Bunker schützen vor ihm nur halb'), t.artillerie && tx('Bunker schützen vor ihr nur halb'), t.reparatur && tx`Repariert Nachbarn um ${t.reparatur} LP${t.repariertSich ? tx(', auch sich selbst') : ''}`, t.birgt && tx('Birgt Material aus Wracks'), t.heilt && tx`Heilt sich bei Tag um ${t.heilt} LP, außer auf Wüste und Gebirge. Schläft nachts und wächst bei Sonnenaufgang`, t.treibt && tx`Treibt bei Sonnenaufgang: ${DT.einheiten[t.treibt].name}`, t.taucht && tx('Fährt getaucht: Der Gegner sieht es nur direkt daneben, neben seinem Hafen oder nahe einem Schiff, das Boote aufspürt. Hat es geschossen, bleibt es für den nächsten Kampf entdeckt, auch wenn es wegfährt'), t.taucht && tx('Andere Einheiten treffen es nur halb so hart, Schiffe mit Aufspürgerät voll'), t.taucht && tx('Schwäche: Trifft nur Schiffe'), t.ortet && tx`Spürt getauchte Boote bis ${t.ortet} Felder weit auf und trifft sie voll`, t.meer && tx('Kann auf einem Träger landen'), t.traegt === 'flieger' ? tx`Trägt bis zu ${t.plaetze} Flieger, betankt sie und repariert je Runde ${t.deck} LP` : t.traegt === 'boden' ? tx('Trägt eine Bodeneinheit, auch Fahrzeuge. Lädt und landet nur an Strand und Hafen') : t.traegt && tx`Nimmt einen ${DT.einheiten[t.traegt].name} mit`, t.antrieb === 'luft' && tx('Fliegt über jedes Gelände, hat dort aber keine Deckung'), t.antrieb === 'luft' && tx`Hält über tiefem Meer ${R.TREIBSTOFF} Runden durch, danach muss er über Land oder auf einen Träger`].filter(Boolean);
  const wege = Object.values(DT.gelaende).map(g => `<li><b>${g.kosten[t.antrieb] ?? '–'}</b> ${g.name}</li>`).join('');
  const schliesse = () => { vitrine.weg(); ansicht?.halte(false); };
  const zeig = d => () => { schliesse(); details(alle[(alle.indexOf(name) + d + alle.length) % alle.length], { zurueck }); };
  const r = u ? rang(u) : 0, ep = u?.ep ?? 0;
  blatt(`<canvas id="vitrine" aria-label="${tx`${t.name}, mit dem Finger drehbar`}"></canvas><h2>${SEITE[s].zeichen} ${u ? voll(u) : t.name}</h2>${KAMPAGNENBAU.includes(u?.typ ?? name) ? `<p>${tx('Gibt es auf der Probekarte „Kronwerk“ und in einem Nebenkampf der Kampagne.')}</p>` : ''}${istProbe(u?.typ ?? name) ? `<p>${tx`<b>Probe:</b> Gibt es nur ${t.sonder ? tx('auf der Probekarte „Kronwerk“') : tx('in Akt 4 und auf der Probekarte „Inselmeer“')}. Die Werte sind noch nicht endgültig.`}</p>` : ''}<p>${t.text}</p>${u ? `<p><b>${RAENGE[r]}</b>${r ? ` ${tx`(+${bonus(u)} % Angriff und Verteidigung)`}` : ''} · ${abschuesse(u)}${u.missionen ? ` ${tx`· ${u.missionen} Missionen überlebt`}` : ''}</p>` : ''}${technikVon(u).map(k => `<p>★ <b>${k.name}</b>: ${k.text}</p>`).join('')}<dl>
${u ? balken(tx('Erfahrung'), r === 4 ? 1 : ep - SCHWELLEN[r], r === 4 ? 1 : SCHWELLEN[r + 1] - SCHWELLEN[r], r === 4 ? tx`${ep}, höchster Rang` : tx`${ep} von ${SCHWELLEN[r + 1]} bis ${RAENGE[r + 1]}`) : ''}${u ? balken(tx('Zustand'), u.lp, 100, tx`${u.lp} von 100 LP`) : ''}${balken(tx('Gegen Boden'), t.boden, 75, t.boden || tx('keine'))}${balken(tx('Gegen Luft'), t.luft, 65, t.luft || tx('keine'))}${t.see ? balken(tx('Gegen Schiffe'), t.see, 75) : ''}${u && meine(u) && R.treibstoff(p.zustand, u) !== null ? balken(tx('Treibstoff'), R.treibstoff(p.zustand, u), R.TREIBSTOFF, tx`${R.treibstoff(p.zustand, u)} von ${R.TREIBSTOFF} Runden`) : ''}${balken(tx('Panzerung'), t.panzerung, 65)}${balken(tx('Bewegung'), t.bewegung, 8, `${t.bewegung}, ${ANTRIEB[t.antrieb]}`)}${balken(tx('Reichweite'), b, 7, b ? (a === b ? tx`${a} Feld` : tx`${a} bis ${b} Felder`) : tx('keine'))}</dl>
${kann.length ? `<ul>${kann.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}<h3>${tx('Bewegungskosten je Feld')}</h3><ul class="wege">${wege}</ul>`, [], { seite: s });
  const reihe = document.createElement('div'); reihe.className = 'reihe unten';
  if (zurueck) reihe.append(knopf('◀', zeig(-1)), knopf(tx('Zurück'), () => { schliesse(); zurueck(); }, { haupt: true }), knopf('▶', zeig(1)));
  else reihe.append(knopf(tx('Zurück zur Karte'), () => { schliesse(); zu(); }, { haupt: true }));
  $('blatt').firstChild.append(reihe); ansicht?.halte(true);
  const vitrine = (macheStil?.vitrine ?? macheVitrine)($('vitrine'), name, { modelle: 'modelle/', leicht: istLeicht() || spar, rang: r, macheStil, spar, farbe: u?.freund ? '#5fd0a8' : s === 'A' ? '#5aa0f2' : '#f0553c', nacht: u && p && R.istNacht(p.zustand) ? 1 : 0 });
}
const technikVon = u => (u?.kann ?? []).map(k => DT.technik[k]).filter(k => k?.fuer.includes(u.typ));
function lexikon(zurueck) {
  const teil = (n, titel) => `<h3>${titel}</h3><div class="liste" id="liste_${n}"></div>`;
  blatt(`<h2>${tx('Einheiten')}</h2>${teil('menschen', tx('▲ Menschen'))}${teil('maschinen', tx('◆ Maschinen'))}${teil('pflanzen', tx('◆ Pflanzen'))}`, [knopf(tx('Zurück'), zurueck, { haupt: true })]);
  for (const [n, t] of Object.entries(DT.einheiten)) $('liste_' + t.partei).append(knopf(t.name + (istProbe(n) ? tx(' (Probe)') : ''), () => details(n, { zurueck: () => lexikon(zurueck) })));
}
/** Sparstufe, die dieses Handy in diesem Grafikstil braucht (ansicht/karte.js misst sie) */
const tempostufe = (n = null) => { const ort = `${VORSATZ}.tempostufe.${stile.aktuell().kennung}`; try { const l = speicher('localStorage'); if (n !== null) l.setItem(ort, n); return Math.max(0, Math.min(9, Number(l.getItem(ort)) | 0)); } catch { return n ?? 0; } };
const istLeicht = () => { const q = new URLSearchParams(location.search); return q.has('leicht') || (!q.has('voll') && matchMedia('(pointer:coarse)').matches); };

// ---- Start, Menü, Hilfe ----
const hilfetext = wer => `<h2>${tx('So geht Battle')}</h2><ul>
<li>${tx('<b>Kampagne.</b> Jede Mission hat einen eigenen Auftrag, du findest ihn jederzeit im Menü. Überlebende kommen mit in die nächste Mission.')}</li>
<li>${tx('<b>Zwei Phasen je Runde.</b> Erst bewegt die eine Seite und die andere greift an, dann umgekehrt.')}</li>
<li>${tx('<b>Wer beginnt.</b> Auf den Karten Zwei Täler, Verseuchte Senke und Inselmeer wechselt der Beginn: Runde 1 beginnen die Menschen ▲, Runde 2 die Maschinen ◆ und so weiter. Wer eine Runde als Zweiter bewegt, bewegt in der nächsten gleich noch einmal. Oben neben der Runde steht, wer sie beginnt. Überall sonst beginnt immer ▲.')}</li>
<li>${tx('<b>Verdeckt.</b> Wer angreift, sieht nur die alte Stellung. Zuerst laufen alle Bewegungen, danach fallen die Schüsse. Wer weggefahren ist, wird nicht getroffen.')}</li>
<li>${tx('<b>Computergegner.</b> Er hält sich an dieselben Regeln, bekommt kein zusätzliches Material und kennt deine verdeckten Pläne nicht.')}</li>
<li>${tx('<b>Nebel des Krieges.</b> Gegen den Computer wählbar. Gelände und Gebäude siehst du immer, Gegner nur in Sichtweite: Kundschafter, Spinnendrohne und Bergungsroboter 4 Felder, Flieger 5, Artillerie 2, die meisten anderen 3, nachts jeweils 1 weniger. Im Wald siehst du sie nur von direkt daneben. Wer schießt, verrät sich. Graue Figuren mit „?“ zeigen, wo ein Gegner zuletzt stand. Wer auf einen ungesehenen Gegner stößt, hält davor an. Der Computer sieht genauso wenig wie du.')}</li>
<li>${tx('<b>Lauern (◉).</b> Einheiten ohne Angriffsbefehl schießen mit halber Kraft auf Gegner, die dann in Reichweite stehen. Artillerie lauert nicht.')}</li>
<li>${tx('<b>Gegenüberstellung.</b> Im Menü (☰) einschaltbar: Schütze und Ziel stehen sich dann groß gegenüber. Je 20 Lebenspunkte steht eine Figur.')}</li>
<li>${tx('<b>Artillerie</b> trifft 3 bis 5 Felder weit, schwere Artillerie 4 bis 7, aber nicht, wenn sie zuletzt gefahren ist.')}</li>
<li>${tx('<b>Stellungen.</b> Im freien Spiel wählbar, dazu gehören die nächsten vier Punkte.')}</li>
<li>${tx('<b>Bunker (B).</b> Nur Einheiten, die Gebäude einnehmen, passen hinein. Sie haben dort 60 % Deckung, schießen stärker und ein Feld weiter. Artillerie und Sturmtrupps halbieren die Deckung.')}</li>
<li>${tx`<b>Minen und Sperren.</b> Pioniertrupp und Minenleger legen Minen und bauen Panzersperren auf Nachbarfeldern, je ${R.STELLUNG} Material statt einer Fahrt. Fremde Minen siehst du nicht, außer ein eigener Pionier steht direkt daneben. Eine Mine kostet ${R.MINE} LP. An Sperren kommen Räder und Ketten nicht vorbei, Beine nur langsam.`}</li>
<li>${tx`<b>Kontrollzentrum (K).</b> Wer es hält, steuert die alten Satelliten: alle ${R.SATELLIT.pause} Runden ein Einsatz beim Bewegen. Aufklärung deckt ein Gebiet auf, das Störsignal nimmt Gegnern im Nebel die Sicht, Kapseln bringen ${R.SATELLIT.material} Material oder bis zu ${R.SATELLIT.heilt} LP. Nach dem Einnehmen dauert es eine Runde, bis sie antworten.`}</li>
<li>${tx('<b>Weltraumwaffen.</b> Nur in einer Mission und auf der Probekarte „Kronwerk“, einmal je Partei. Du rufst sie im Kontrollzentrum. Sie schlagen eine Runde nach dem Befehl ein und treffen alles am Boden, auch Eigene und auch in Bunkern. Beide Seiten sehen vorher, wo. Menschen: Wolframstäbe, fünf Felder in einer Linie, Straßen und Bunker darauf werden zu Trümmern. Maschinen: Orbitallaser, im Ziel und daneben tödlich, zwei Felder weiter 50 LP, Wald brennt ab. Pflanzen: Saatkomet, 60 LP im Ziel und 30 daneben, das Land ist danach verseucht, und im Ziel wächst ein Ableger.')}</li>
<li>${tx('<b>Sturmtrupp und Sturmgreifer</b> sind für den Nahkampf gebaut und nehmen Gebäude ein.')}</li>
<li>${tx('<b>Gelände</b> gibt Deckung und kostet Bewegung. Neben bewaffneten Gegnern kommt man langsamer voran. Verseuchtes Land schadet den Menschen.')}</li>
<li>${tx('<b>Bauen.</b> Tippe deine Fabrik (F) an und wähle eine Einheit. Sie erscheint nach dem Kampf, wenn das Feld dann frei ist.')}</li>
<li>${tx('<b>Material (M).</b> HQ und Fabrik bringen je Runde 100, ein Bergwerk (M) 150. Bergungsroboter holen zusätzlich Material aus Wracks.')}</li>
<li>${tx('<b>Transport.</b> Ein Trupp steigt ein, indem er auf das Depotfahrzeug zieht (grünes Feld). Das Fahrzeug kann danach noch fahren. Ab der nächsten Runde: Fahrzeug antippen, „Aussteigen“. Wird es zerstört, ist auch der Trupp verloren.')}</li>
<li>${tx('<b>Reparatur.</b> Depotfahrzeug und Bergungsroboter reparieren Nachbarn, nachdem geschossen wurde.')}</li>
<li>${tx`<b>Erfahrung.</b> Schaden, Abschüsse, Reparieren, Einnehmen und Transportieren bringen Erfahrung. Die Winkel neben der Lebensanzeige zeigen den Rang: Erfahren, Veteran, Elite, Legende. Jeder Rang bis Elite gibt ${JE_RANG} % Angriff und Verteidigung. Veteranen bekommen einen Namen.`}</li>
<li>${tx('<b>Forschung.</b> In der Kampagne bringt jedes Labor (L), das du am Ende hältst, ein Projekt. Projekte verbessern Einheiten oder schalten neue frei: Pioniere, Sturmtrupp, Haubitze und Minen gibt es dort erst nach der Forschung. Eliten bekommen ab Akt 2 eine Spezialität, die du auswählst, Legenden eine zweite.')}</li>
<li>${tx('<b>Pflanzen</b> sind bei Tag stark und heilen sich, nachts schlafen sie. Auf Wüste und Gebirge sind sie schwach.')}</li>
<li>${tx`<b>Sieg.</b> Bring ${wer} ins feindliche Hauptquartier (HQ), oder zerstöre alles. Nach Runde ${RUNDEN_MAX} wird gezählt.`}</li>
<li>${tx('<b>Auf dem Meer.</b> Schiffe und tiefes Meer gibt es in Akt 4 und auf der Probekarte „Inselmeer“. Die nächsten fünf Punkte gelten nur dort.')}</li>
<li>${tx('<b>Schiffe.</b> Du baust sie im Hafen. Das Landungsboot nimmt eine Bodeneinheit mit, auch einen Panzer: Fahr das Boot auf den Strand oder ins flache Wasser direkt daneben, zieh die Einheit vom Strand darauf und setz sie ab der nächsten Runde an einem anderen Strand ab. Zerstörer und Jagdkreuzer treffen Schiffe, Flieger und Ziele nah am Ufer. Kanonenboot und Schwimmdrohne sind billiger und beschießen vor allem die Küste.')}</li>
<li>${tx`<b>U-Boote (≈).</b> U-Boot und Tauchdrohne fahren getaucht. Der Gegner sieht sie nur direkt neben sich, neben seinem Hafen oder ${D.einheiten.zerstoerer.ortet} Felder um einen Zerstörer oder Jagdkreuzer. Hat ein Boot geschossen, auch beim Lauern, bleibt es für den nächsten Kampf entdeckt, auch wenn es wegfährt. Das Zeichen ≈ heißt: Dein Boot ist getaucht. Voll treffen nur Zerstörer und Jagdkreuzer, alle anderen halb. Stell deshalb immer einen davon neben deinen Träger.`}</li>
<li>${tx('<b>Abfangjäger und Bomber.</b> Abfangjäger und Abfangdrohne holen andere Flieger vom Himmel. Bomber und Bombendrohne treffen Schiffe und Bodentruppen hart, können sich gegen Flieger aber nicht wehren. Alle vier starten in der Fabrik oder vom Träger.')}</li>
<li>${tx`<b>Träger.</b> Bis zu drei Flieger landen darauf (grünes Feld), werden betankt und jede Runde um ${D.einheiten.traeger.deck} LP repariert. Ab der nächsten Runde: Träger antippen, „Start“. Geht ein Schiff unter, ist alles an Bord verloren.`}</li>
<li>${tx`<b>Treibstoff.</b> Flieger halten über tiefem Meer (dunkelblau) ${R.TREIBSTOFF} Runden durch. Endet eine Runde dort mit leerem Tank, stürzt der Flieger ab. Über Land, Strand, flachem Wasser und auf dem Träger ist er sofort wieder voll. Rote Felder und „⚠“ warnen dich vor dem Zug.`}</li>
<li>${tx('<b>Probe: Kronwerk.</b> Hier hat jede Partei ihr Sondergebäude und ihre Sondereinheit. In der Kampagne gibt es nur ein Rüstungswerk, in einem Nebenkampf. Auf Kronwerk wählst du auch die Partei, die Pflanzen eingeschlossen. Zwei Kontrollzentren stehen auf der Karte, von dort rufst du die Weltraumwaffe deiner Partei. Pflanzen und Maschinen bekommen zum Ausgleich jede Runde etwas zusätzliches Material.')}</li>
<li>${tx`<b>Sondergebäude (R, KS, U).</b> Rüstungswerk der Menschen: repariert Einheiten daneben jede Runde um ${R.WERKSTATT} LP. Kernschmiede der Maschinen: Wracks bringen doppelt Material. Mutterbaum der Pflanzen: Im Umkreis von ${R.NACHTWACHE} Feldern schlafen Pflanzen nachts nicht. Für jede andere Partei ist es nur eine Fabrik.`}</li>
<li>${tx`<b>Sondereinheiten.</b> Halte dein Sondergebäude ${R.HALTEN} Runden am Stück, dann kannst du dort Landkreuzer, Schreiter oder Urbaum bauen. Bezahlt wird sofort, der Bau dauert ${R.BAUZEIT} Runden, und der Gegner sieht ihn. Fällt das Gebäude vorher, ist das Material weg. Es gibt immer nur eine je Partei. Geht sie verloren, greifen eigene Einheiten in ${R.SCHOCK.radius} Feldern Umkreis eine Runde lang um ${R.SCHOCK.abzug} % schwächer an. Keine von ihnen trifft Flieger. In der Kampagne zieht deine Sondereinheit nach dem Sieg mit in die nächsten Missionen und steht dort neben deinem Hauptquartier. Übers Meer kann sie nicht. Geht sie verloren, ist sie für immer weg, samt Erfahrung. Beginnst du die Mission neu, hast du sie wieder.`}</li>
<li>${tx('<b>Doppelschuss und Einwurzeln.</b> Dem Landkreuzer gibst du nacheinander zwei Ziele. Den Urbaum tippst du an und wählst „Einwurzeln“.')}</li>
<li>${tx('<b>Karte.</b> Ein Finger schiebt, zwei zoomen und drehen.')}</li><li>${tx`<b>Sprengkopf.</b> Gibt es nur auf einer Karte. Ein leeres Depotfahrzeug daneben trägt ihn, mit halber Fahrt. Ein Pioniertrupp macht ihn in ${R.SPRENGKOPF.arbeit} Runden scharf, dann läuft der Zünder ${R.SPRENGKOPF.zuender} Runden für alle sichtbar. Trupps des Gegners können ihn entschärfen. Bei der Zündung ist im Umkreis von ${R.SPRENGKOPF.radius} Feldern alles weg.`}</li>
<li>${tx`<b>Strahlung.</b> Auf gelb umrandeten Feldern verlieren Menschen und Pflanzen am Ende jeder Runde ${R.STRAHLUNG} Stärke. Maschinen schadet sie nicht.`}</li>
</ul>`;
const hilfe = zurueck => {
  const wer = Object.values(DT.einheiten).filter(t => t.einnehmen).map(t => t.name);
  blatt(hilfetext(tx`eine Einheit, die einnehmen kann (${wer.join(', ')}),`), [knopf(tx('Verstanden'), zurueck, { haupt: true })]);
};
// Gegenüberstellung im Kampf: eigene Wahl je Gerät, zunächst aus
const GROSS = `${VORSATZ}.gegenueber`;
const grossAn = () => { try { return localStorage.getItem(GROSS) === 'an'; } catch { return false; } };
const schalteGross = () => { try { localStorage.setItem(GROSS, grossAn() ? 'aus' : 'an'); } catch { /* ohne Speicher bleibt sie aus */ } if (ansicht) ansicht.gross = grossAn(); };
// Grafikstil: eigene Wahl je Gerät. Er steht ab dem Laden fest, ein Wechsel lädt die Seite neu und kehrt in die laufende Partie zurück.
const speicher = art => { try { return window[art]; } catch { return null; } };
const stile = macheAuswahl({ stile: STILE, adresse: location.search, lager: speicher('localStorage'), handy: matchMedia('(pointer:coarse)').matches, nur2d: Boolean(self.battleOhne3d), schwach: Boolean(self.battleSchwach) });
let macheStil = null, spar = false, macheAnsicht = null, macheVitrine = null;
// Die 3D-Ansicht samt three.js lädt nur, wenn der Stil keine eigene Karte mitbringt. Sonst sofort, neben dem Stil her.
const hole3d = async () => { const [k, v] = await Promise.all([import('../ansicht/karte.js'), import('../ansicht/vitrine.js')]); macheAnsicht = k.macheAnsicht; macheVitrine = v.macheVitrine; };
const laedt3d = stile.aktuell().ohne3d ? null : hole3d(); laedt3d?.catch(() => { /* zieheAn meldet es */ });
async function zieheAn() {
  try { macheStil = await ladeStil(stile.aktuell().kennung); spar = macheStil !== null && stile.spar(); } catch (e) { console.warn('Grafikstil lädt nicht, weiter mit Standard', e); }
  if (laedt3d) await laedt3d; else if (!macheStil?.ansicht) await hole3d();
}
const merkeOrt = () => { try { speicher('sessionStorage').setItem(ZURUECK, p.fern?.kennung ?? (p.kampagne ? EINSATZ : ABLAGE)); } catch { /* dann über „Fortsetzen“ */ } };
function wechsle(kennung, sparsam, zurueck, imSpiel) {
  if (imSpiel) { sichere(); if (speicherfehler) return meldung(tx('Nicht gewechselt'), tx('Dieser Browser speichert nichts, deine Partie ginge beim Wechsel verloren.'), zurueck); }
  if (!stile.merke(kennung, sparsam)) return meldung(tx('Nicht gewechselt'), tx('Dieser Browser kann die Wahl nicht speichern.'), zurueck);
  if (imSpiel) merkeOrt();
  history.replaceState(null, '', location.pathname + stile.ohneStil() + location.hash); location.reload();
}
/** Wechselt die Sprache. Geladen wird neu, damit alle Texte stimmen. Stände und Partien enthalten keine übersetzten Texte. */
function wechsleSprache(zurueck, imSpiel) {
  if (imSpiel) { sichere(); if (speicherfehler) return meldung(tx('Nicht gewechselt'), tx('Dieser Browser speichert nichts, deine Partie ginge beim Wechsel verloren.'), zurueck); }
  if (!merkeSprache(SPRACHE === 'de' ? 'en' : 'de')) return meldung(tx('Nicht gewechselt'), tx('Dieser Browser kann die Wahl nicht speichern.'), zurueck);
  if (imSpiel) merkeOrt();
  history.replaceState(null, '', ohneSprache(location.href)); location.reload();
}
/** Nach einem Wechsel mitten in der Partie geht es genau dort weiter */
function kehreZurueck() {
  let ort = null; try { const l = speicher('sessionStorage'); ort = l.getItem(ZURUECK); l.removeItem(ZURUECK); } catch { /* ohne Speicher */ }
  const q = ort && (ort === ABLAGE || ort === EINSATZ ? leseStand(ort)?.partie : fern.finde(ort)); if (q) spieleStand(q);
}
function stilwahl(zurueck, imSpiel = false) {
  const jetzt = stile.aktuell();
  blatt(`<h2>${tx('Grafikstil')}</h2><p>${tx`Ändert nur das Aussehen, Regeln und Spielstände bleiben gleich. Battle lädt dafür kurz neu${imSpiel ? tx(', deine Partie geht danach weiter') : ''}.`}</p>${self.battleOhne3d ? `<p>${tx('Für die 3D-Stile fehlt diesem Gerät oder Browser WebGL 2.')}</p>` : self.battleSchwach ? `<p>${tx('Dieses Gerät zeichnet 3D nur langsam. Am flüssigsten läuft Retro 2D.')}</p>` : ''}${stile.fest ? `<p>${tx('Gerade bestimmt die Adresse den Stil.')}</p>` : ''}<div class="karten" id="stile"></div>`, [
    ...(macheStil && !stile.fest ? [knopf(tx`Sparsam zeichnen: ${anAus(spar)}`, () => wechsle(jetzt.kennung, !spar, zurueck, imSpiel))] : []), knopf(tx('Zurück'), zurueck, { haupt: true })]);
  auswahl('stile', stile.angebot().map(s => [`${s === jetzt ? '● ' : ''}${tx(s.name)}`, tx(s.text), () => (s === jetzt && !stile.fest ? zurueck() : wechsle(s.kennung, null, zurueck, imSpiel))]));
  stile.angebot().forEach((s, i) => $('stile').children[i].setAttribute('aria-pressed', s === jetzt));
}
/** Knopf für Menü und Startbildschirm, fehlt solange kein Stil fertig ist */
const stilknopf = (zurueck, imSpiel) => (stile.angebot().length ? [knopf(tx`Grafikstil: ${tx(stile.aktuell().name)}`, () => stilwahl(zurueck, imSpiel))] : []);
const sprachknopf = (zurueck, imSpiel) => knopf(tx('Sprache: Deutsch'), () => wechsleSprache(zurueck, imSpiel));
const anAus = an => (an ? tx('an') : tx('aus'));
const musikknopf = () => { const m = knopf(musikText(), schalteMusik); beiMusik(() => { m.textContent = musikText(); }); return m; };
function menue() {
  if (spielt || $('blatt').className) return;
  const s = amZug();
  blatt(`<h2>${tx('Menü')}</h2>`, [
    knopf(tx('Weiterspielen'), zu, { haupt: true }),
    ...(p.kampagne ? [knopf(tx('Auftrag'), () => blatt(auftrag(p.kampagne.mission), [knopf(tx('Zurück'), menueNeu, { haupt: true })], { durch: true, seite: s }))] : []),
    knopf(tx('Letzten Kampf ansehen'), async () => { zu(); wahl = ziel = fremd = null; await wiederhole(); weiter(); }, { aus: !p.letzte }),
    knopf(tx`Gegenüberstellung im Kampf: ${anAus(grossAn())}`, () => { schalteGross(); menueNeu(); }),
    knopf(tx`Ton: ${anAus(tonAn())}`, () => { schalteTon(!tonAn()); menueNeu(); }),
    ...(p.kampagne ? [musikknopf()] : []),
    ...(p.fern ? [] : [knopf(kurzText(), () => { schalteKurz(); menueNeu(); })]),
    knopf(tx('Ton testen'), async () => { const text = await testeTon(); zu(); blatt(`<h2>${tx('Tontest')}</h2><p>${text}</p>`, [knopf(tx('Zurück'), menueNeu, { haupt: true })], { durch: true, seite: s }); }),
    ...stilknopf(menueNeu, true),
    sprachknopf(menueNeu, true),
    knopf(tx('Spielstände'), () => staende(menueNeu, !p.kampagne && !p.fern)),
    knopf(tx('Einheiten'), () => lexikon(menueNeu)),
    knopf(tx('Hilfe'), () => hilfe(menueNeu)),
    knopf(unumkehrbar(p) ? tx('Aufgeben geht nicht mehr: Der Zünder im Lager läuft') : tx('Aufgeben'), () => blatt(`<h2>${tx('Wirklich aufgeben?')}</h2><p>${p.kampagne ? tx('Die Mission ist dann verloren. Du kannst sie von vorn beginnen, mit den Veteranen vom Missionsbeginn.') : tx`${SEITE[s === 'A' ? 'B' : 'A'].name} gewinnen dann sofort.`}</p>`, [knopf(tx('Aufgeben'), () => { if (p.fern) { wahl = ziel = fremd = null; return sicher(() => fern.gibAuf(p)); } p.zustand = R.gibAuf(p.zustand, s); p.schritt = 'ende'; p.zuege = []; p.angriffe = []; wahl = ziel = fremd = null; sichere(); ansicht.markiere(); siegerblatt(); }), knopf(tx('Weiterspielen'), zu, { haupt: true })], { durch: true, seite: s }), { aus: unumkehrbar(p) }),
    knopf(tx('Startbildschirm'), start),
  ], { durch: true, seite: s });
}
const menueNeu = () => { zu(); menue(); };

// ---- Spielstände ----
const platzOrt = i => `${VORSATZ}.platz.${i}`;
const beschreibe = q => `${KARTEN.find(k => k.datei === q.zustand.karte).name}, ${q.schritt === 'ende' ? tx('beendet') : tx`Runde ${q.zustand.runde}`}, ${q.bot ? tx`gegen Computer (${STAERKE[q.bot.stufe]})` : tx('zu zweit')}`;
const wann = ms => (Number.isFinite(ms) ? new Date(ms).toLocaleString(REGION, { dateStyle: 'short', timeStyle: 'short' }) : '');
// Namen kommen von Menschen oder aus Dateien, deshalb immer als Text einsetzen, nie als HTML.
const setze = texte => { for (const [wo, text] of Object.entries(texte)) $('blatt').querySelector(wo).textContent = text; };
const meldung = (titel, text, zurueck) => { blatt('<h2></h2><p></p>', [knopf(tx('Zurück'), zurueck, { haupt: true })]); setze({ h2: titel, p: text }); };
/** Rechnet die nächste Phase zur Probe. Befehle, die nicht zur Stellung passen, entfallen. Falsch, wenn auch die Stellung selbst nicht geht. */
function brauchbar(q) {
  if (q.zustand.sieger) return true;
  const geht = (zuege, angriffe) => { try { R.loeseAuf(structuredClone(q.zustand), zuege, angriffe); return true; } catch { return false; } };
  const f = q.freunde, A = R.ziehende(q.zustand) === 'A'; // wie in loese()
  if (geht([...(A && f ? f.zuege : []), ...q.zuege], [...(!A && f ? f.angriffe : []), ...q.angriffe])) return true;
  if (!geht([], [])) return false;
  q.zuege = []; q.angriffe = []; q.freunde = null; return true;
}
const spieleStand = q => { if (!brauchbar(q)) return meldung(tx('Das ging nicht'), tx('Der Spielstand ist beschädigt.'), q.kampagne ? () => kampagne() : start); p = q; wahl = ziel = fremd = null; sichere(); sicher(buehne); };
async function gibDatei(text, name) {
  const datei = new File([text], tx`Battle ${name.replace(/[^\p{L}\p{N} _-]+/gu, ' ').replace(/ +/g, ' ').trim() || tx('Spielstand')}.json`, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [datei] })) {
    try { return await navigator.share({ files: [datei] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = datei.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function staende(zurueck, imSpiel = false) {
  const hier = () => staende(zurueck, imSpiel);
  blatt(`<h2>${tx('Spielstände')}</h2><p>${tx('Deine laufende Partie wird immer automatisch gesichert. Hier kannst du zusätzlich drei Partien aufheben.')}</p><div class="karten" id="plaetze"></div>`, [knopf(tx('Aus Datei laden'), () => importiere(hier)), knopf(tx('Zurück'), zurueck, { haupt: true })]);
  for (let i = 1; i <= PLAETZE; i++) {
    const s = leseStand(platzOrt(i)), b = knopf('', () => platz(i, hier, imSpiel));
    b.innerHTML = '<b></b><br><span></span>'; b.firstChild.textContent = s ? s.name || tx`Platz ${i}` : tx`Platz ${i}`;
    b.lastChild.textContent = !s ? tx('leer') : s.mangel ?? `${beschreibe(s.partie)} · ${wann(s.zeit)}`; b.disabled = !s && !imSpiel; $('plaetze').append(b);
  }
}
function platz(i, zurueck, imSpiel) {
  const s = leseStand(platzOrt(i)), hier = () => platz(i, zurueck, imSpiel), laufend = lies();
  const frage = (titel, text, ja, tu) => { blatt('<h2></h2><p></p>', [knopf(ja, tu), knopf(tx('Abbrechen'), hier, { haupt: true })]); setze({ h2: titel, p: text }); };
  const lade = () => (laufend && laufend.schritt !== 'ende' ? frage(tx('Partie laden?'), tx`Die laufende Partie wird dabei ersetzt (${beschreibe(laufend)}).`, tx('Laden'), () => spieleStand(s.partie)) : spieleStand(s.partie));
  const lege = () => {
    blatt(`<h2>${tx('Partie aufheben')}</h2><p>${tx('Unter welchem Namen?')}</p><input id="name" maxlength="30" autocomplete="off">`, [knopf(tx('Speichern'), () => {
      const name = $('name').value.trim() || tx`Platz ${i}`;
      try { localStorage.setItem(platzOrt(i), JSON.stringify({ name, zeit: Date.now(), partie: p })); zurueck(); } catch { meldung(tx('Nicht gespeichert'), tx('Der Browser hat keinen Platz mehr oder speichert nichts.'), hier); }
    }, { haupt: true }), knopf(tx('Abbrechen'), s ? hier : zurueck)]);
    $('name').value = s?.name ?? tx`${KARTEN.find(k => k.datei === p.zustand.karte).name}, Runde ${p.zustand.runde}`;
  };
  if (!s) return lege();
  blatt('<h2></h2><p></p>', [
    ...(s.mangel ? [] : [knopf(tx('Laden'), lade, { haupt: true })]),
    ...(imSpiel ? [knopf(tx('Mit laufender Partie überschreiben'), () => frage(tx('Überschreiben?'), tx`„${s.name}“ geht dabei verloren.`, tx('Überschreiben'), lege))] : []),
    knopf(tx('Als Datei sichern'), () => gibDatei(s.mangel ? s.roh : packe(s.partie, s.name), s.name || tx`Platz ${i}`)),
    knopf(tx('Löschen'), () => frage(tx('Wirklich löschen?'), tx`„${s.name}“ lässt sich danach nicht zurückholen.`, tx('Löschen'), () => { localStorage.removeItem(platzOrt(i)); zurueck(); })),
    knopf(tx('Zurück'), zurueck),
  ]);
  setze({ h2: s.name || tx`Platz ${i}`, p: s.mangel ?? tx`${beschreibe(s.partie)}, gesichert ${wann(s.zeit)}` });
}
function importiere(zurueck) {
  const e = document.createElement('input'); e.type = 'file'; e.accept = '.json,application/json';
  e.onchange = async () => {
    try {
      const { name, partie } = entpacke(await e.files[0].text(), D, KARTENNAMEN());
      const frei = Array.from({ length: PLAETZE }, (_, i) => i + 1).find(i => !leseStand(platzOrt(i)));
      if (!frei) return meldung(tx('Kein Platz frei'), tx('Lösche zuerst einen der drei Spielstände.'), zurueck);
      localStorage.setItem(platzOrt(frei), JSON.stringify({ name, zeit: Date.now(), partie })); zurueck();
    } catch (f) { meldung(tx('Das ging nicht'), txMeldung(f.message), zurueck); }
  };
  e.click();
}

// ---- Fassung und Aktualisierung ----
const zurHomepage = () => { window.open(neufassung.HOMEPAGE, '_blank', 'noopener,noreferrer'); };
function einstellungen() {
  blatt(`<h2>${tx('Einstellungen')}</h2>${PROBE ? '' : `<p>${tx('Beim Start fragt Battle einmal bei battle-ironbloom.de nach der neuesten Fassung. Dabei schickt das Spiel weder eine Kennung noch deine Fassung mit.')}</p>`}`, [
    ...(PROBE ? [] : [
      knopf(tx`Nach neuer Fassung sehen: ${anAus(neufassung.an())}`, () => { neufassung.schalte(!neufassung.an()); einstellungen(); }),
      knopf(tx('Jetzt prüfen'), pruefeJetzt),
    ]),
    ...(pwa.moeglich ? [knopf(tx('App aktualisieren'), aktualisiere)] : []),
    knopf(tx('Zurück'), start, { haupt: true }),
  ]);
}
async function pruefeJetzt() {
  blatt(`<h2>${tx('Suche nach einer neuen Fassung …')}</h2><p>${tx('Das kann einen Moment dauern.')}</p>`, [knopf(tx('Zurück'), einstellungen)]);
  const hier = $('blatt').firstElementChild, e = await neufassung.frage(); neufassung.merke(e);
  if (!hier.isConnected) return; // inzwischen weitergegangen
  if (e?.art !== 'neuer') return meldung(...(e?.art === 'aktuell' ? [tx('Alles aktuell'), tx`Du hast die neueste Fassung (${VERSION}).`] : e ? [tx('Noch nichts veröffentlicht'), tx`Auf der Homepage steht noch keine Fassung. Du hast ${VERSION}.`]
    : [tx('Homepage nicht erreichbar'), tx('Es kam keine brauchbare Antwort. Bitte später noch einmal versuchen.')]), einstellungen);
  blatt(`<h2>${tx('Neue Fassung')}</h2><p>${amStueck(tx`Auf der Homepage gibt es die Fassung ${e.version}. Du hast ${VERSION}.`)}</p>`, [
    ...(pwa.moeglich ? [knopf(tx('App aktualisieren'), aktualisiere, { haupt: true })] : []), knopf(tx('Zur Homepage'), zurHomepage, { haupt: !pwa.moeglich }), knopf(tx('Zurück'), einstellungen)]);
}
/** Hinweis im Startbildschirm. Er liegt in der Zeile des Schriftzugs, deshalb verschiebt er keinen Knopf (app/stil.css). Hat die App selbst schon eine neue Fassung geholt, genügt deren Meldung. */
const amStueck = html => html.replace(/\d{4}-\d\d-\d\d[a-z]?/g, '<span class="ganz">$&</span>');  // Fassungen nicht am Bindestrich umbrechen
function zeigeNeufassung() {
  const ort = $('neufassung'), v = neufassung.neuere(); if (!ort) return;
  if (!v || pwa.holtSelbst()) return ort.replaceChildren();
  if (ort.firstChild) return;
  const t = document.createElement('span'); t.innerHTML = amStueck(tx`Neue Fassung ${v}. Du hast ${VERSION}.`);
  ort.append(t, knopf(tx('Zur Homepage'), zurHomepage));
}
async function aktualisiere() {
  blatt(`<h2>${tx('Suche nach einer neuen Fassung …')}</h2><p>${tx('Das kann einen Moment dauern.')}</p>`, []);
  try {
    if (await pwa.suche()) return blatt(`<h2>${tx('Neue Fassung geladen')}</h2><p>${tx('Battle startet jetzt neu. Deine Spielstände bleiben erhalten.')}</p>`, [knopf(tx('Neu starten'), pwa.uebernimm, { haupt: true }), knopf(tx('Später'), start)]);
    blatt(`<h2>${tx('Alles aktuell')}</h2><p>${tx`Du hast die neueste Fassung (${VERSION}).`}</p>`, [knopf(tx('Zurück'), einstellungen, { haupt: true }), knopf(tx('App neu laden'), () => location.reload())]);
  } catch (e) { meldung(tx('Das ging nicht'), e.message, einstellungen); }
}

/** Jeder Akt hat sein eigenes Stück, Einzel- und Fernpartien bleiben ohne Musik. */
const stueck = () => (p?.kampagne ? STUECKE[mission(p.kampagne.mission).akt] : false);
async function buehne() {
  musik(stueck());
  if (p.kampagne && p.bot?.stufe === 'schwer') { const q = p; try { const karte = await hole(`daten/missionen/${q.kampagne.mission}.json`); q.zustand = trageNach(q.zustand, karte); } catch { /* ohne Karte bleibt der Stand, wie er ist */ } if (p !== q) return; }
  if (kartenart(p.zustand) !== ansichtKarte) { blatt(`<h2>${tx('Karte wird aufgebaut …')}</h2>`, []); await new Promise(r => setTimeout(r, 30)); }
  await stelle(p.zustand); ansicht.nebel(nebelbild(p.zustand, blick())); ansicht.zeige(offen());
  await weiter();
}
/** Dieselbe Karte hat mit und ohne Stellungen andere Bauwerke, nach einer Zündung oder einer Weltraumwaffe auch ein anderes Gelände. */
const kartenart = z => z.karte + (z.ausbau ? '+' : '') + (z.partei ? z.partei.A + z.partei.B : '') + (z.sprengkopf?.gezuendet ? '!' : '') + (z.strahlung ? z.strahlung.join('') : '') + (z.narben ? `*${z.narben.length}` : '');
/** Baut die Ansicht für diesen Zustand, falls gerade eine andere steht. */
async function stelle(z) {
  const art = kartenart(z); if (ansicht && ansichtKarte === art) return;
  ansicht?.weg(); const c = document.createElement('canvas'); $('feld').replaceChildren(c);
  const leicht = istLeicht() || spar;
  ansicht = (macheStil?.ansicht ?? macheAnsicht)(c, z, { leicht, macheStil, spar, stufe: tempostufe(), aufStufe: n => tempostufe(n), modelle: 'modelle/', ziehende: v => R.ziehende(v), getaucht: (v, u) => R.getaucht(v, u), schlagfelder: q => R.schlagfelder(z, q), ton, titel: voll, gelaende: DT.gelaende, raender: () => ({ oben: $('kopf').hidden ? 0 : $('kopf').offsetHeight, unten: $('fuss').hidden ? 0 : $('fuss').offsetHeight }) }); ansicht.gross = grossAn(); ansichtKarte = art; ansicht.aufTipp = tippe;
  ansicht.nebel(z.blick ? null : nebelbild(z, blick())); ansicht.zeige(z === p.zustand ? offen() : z); ansicht.nacht(R.istNacht(z), true); await ansicht.bereit();
}
const auswahl = (id, L) => { for (const [titel, text, tu] of L) { const b = knopf('', tu); b.innerHTML = `<b>${titel}</b><br>${text}`; $(id).append(b); } };
function gegnerwahl() {
  blatt(`<h2>${tx('Gegen wen?')}</h2><div class="karten" id="wahlen"></div>`, [knopf(tx('Zurück'), start, { haupt: true })]);
  auswahl('wahlen', [
    [tx('Computer: Leicht'), tx('Übersieht manches und achtet kaum auf Deckung. Gut zum Lernen.'), () => seitenwahl('leicht')],
    [tx('Computer: Mittel'), tx('Nutzt das Gelände, schützt sein Hauptquartier und baut überlegt.'), () => seitenwahl('mittel')],
    [tx('Computer: Schwer'), tx('Denkt voraus und rechnet mit deinen nächsten Zügen.'), () => seitenwahl('schwer')],
    [tx('Zu zweit'), tx('An einem Gerät, das ihr weitergebt.'), () => kartenwahl(null)],
  ]);
}
function seitenwahl(stufe) {
  blatt(`<h2>${tx('Welche Seite führst du?')}</h2><p>${tx('Der Computer sieht nur, was du an seiner Stelle auch sähest. Deine verdeckten Pläne kennt er nicht.')}</p><div class="karten" id="wahlen"></div>`, [knopf(tx('Zurück'), gegnerwahl, { haupt: true })]);
  auswahl('wahlen', [[tx('▲ Menschen'), tx('Beginnen die erste Runde. Nehmen mit dem Kundschaftertrupp ein.'), () => kartenwahl({ seite: 'B', stufe })], [tx('◆ Maschinen'), tx('Greifen in der ersten Runde zuerst an. Nehmen mit dem Bergungsroboter ein.'), () => kartenwahl({ seite: 'A', stufe })]]);
}
let mitNebel = true, mitAusbau = true;
function kartenwahl(bot) {
  blatt(`<h2>${tx('Welche Karte?')}</h2>${bot ? '' : `<p>${tx('Macht unter euch aus, wer die Menschen ▲ und wer die Maschinen ◆ führt. Die Menschen beginnen die erste Runde.')}</p>`}<div class="karten" id="wahlen"></div>`, [knopf(tx('Zurück'), () => (bot ? seitenwahl(bot.stufe) : gegnerwahl()), { haupt: true })]);
  auswahl('wahlen', KARTEN.map(k => [k.name, k.text, () => (k.parteien ? parteiwahl(k, bot) : beginne(k.datei, bot, Boolean(bot) && mitNebel, mitAusbau))]));
  const wahlen = $('wahlen'), a = knopf('', () => { mitAusbau = !mitAusbau; zeig(); }), zeig = () => { a.innerHTML = `${tx`<b>${mitAusbau ? '☑' : '☐'} Stellungen</b>`}<span>${mitAusbau ? tx('Mit Kontrollzentrum, Bunkern, Minen, Panzersperren, Pionieren, Sturmtrupps und schwerer Artillerie. Gilt nur auf Karten mit Fabrik.') : tx('Nur die bisherigen Einheiten.')}</span>`; a.setAttribute('aria-pressed', mitAusbau); }; zeig(); wahlen.before(a); a.className = 'nebelwahl';
  if (bot) { const b = knopf('', () => { mitNebel = !mitNebel; sag(); }), sag = () => { b.innerHTML = `${tx`<b>${mitNebel ? '☑' : '☐'} Nebel des Krieges</b>`}<span>${mitNebel ? tx('Gegner siehst du nur in Sichtweite. Der Computer auch.') : tx('Beide Seiten sehen die ganze Karte.')}</span>`; b.setAttribute('aria-pressed', mitNebel); }; sag(); $('wahlen').before(b); b.className = 'nebelwahl'; }
}
const PARTEITEXT = {
  menschen: tx('Landkreuzer: schießt zweimal je Runde. Rüstungswerk: repariert, was daneben steht. Weltraumwaffe: Wolframstäbe.'),
  maschinen: tx('Schreiter: steigt über Gebirge, Sperren und Minen. Kernschmiede: mehr Material aus Wracks. Weltraumwaffe: Orbitallaser.'),
  pflanzen: tx('Urbaum: lässt Wald wachsen und heilt. Mutterbaum: hält Pflanzen nachts wach. Weltraumwaffe: Saatkomet.'),
};
/** Nur auf Karten mit freier Parteiwahl: erst die eigene, dann die gegnerische. ich ist die Seite des Spielers, zu zweit fängt A an. */
function parteiwahl(k, bot, erste = null) {
  const ich = bot?.seite === 'A' ? 'B' : 'A', er = ich === 'A' ? 'B' : 'A';
  blatt(`<h2>${erste ? tx('Gegen welche Partei?') : bot ? tx('Welche Partei führst du?') : tx('Welche Partei fängt an?')}</h2>${erste ? `<p>${tx`${bot ? tx('Du führst') : tx('Es fangen an:')} die ${PARTEI[erste]}.`}</p>` : ''}<div class="karten" id="wahlen"></div>`, [knopf(tx('Zurück'), () => (erste ? parteiwahl(k, bot) : kartenwahl(bot)), { haupt: true })]);
  auswahl('wahlen', Object.keys(PARTEI).filter(n => n !== erste).map(n => [PARTEI[n], PARTEITEXT[n], () => (erste ? beginne(k.datei, bot, Boolean(bot) && mitNebel, true, { [ich]: erste, [er]: n }) : parteiwahl(k, bot, n))]));
}
async function neu() { gegnerwahl(); }
async function beginne(datei, bot = null, nebel = false, ausbau = false, parteien = null) { const karte = await hole(`daten/karten/${datei}.json`); speichereListe(IN_PARTIE, []); p = { bot: bot && { ...bot, saat: Date.now() % 1000003 }, zustand: R.neuePartie(karte, datei, { nebel, ausbau: ausbau && Boolean(karte.bunker ?? karte.ausbau), parteien }), schritt: 'zug', zuege: [], angriffe: [], letzte: null }; wahl = ziel = fremd = null; sichere(); await sicher(buehne); if (ansicht) einstieg(); }
function einstieg() {
  const ich = p.bot?.seite === 'A' ? 'B' : 'A', fabrik = p.zustand.gebaeude.some(g => g.art === 'fabrik'), wer = p.zustand.partei ? typ(p.zustand.einheiten.find(u => u.seite === ich && typ(u).einnehmen)).name : ich === 'A' ? tx('Kundschaftertrupp') : tx('Bergungsroboter');
  const schritt = ich === 'B' ? tx('Der Computer hat seinen ersten Zug schon verdeckt geplant. Wähle Ziele, falls ein Gegner in Reichweite ist, und tippe auf „Fertig“. Danach bewegst du.')
    : tx`Tippe eine leuchtende Einheit an, dann ein blaues Feld, dann „Bestätigen“. ${p.bot ? tx('Mit „Fertig“ läuft der Kampf ab.') : tx`Danach gibst du das Gerät an die ${SEITE.B.name} weiter.`}`;
  blatt(`<h2>${p.bot ? tx`${SEITE[ich].zeichen} Du führst die ${SEITE[ich].name}` : tx`▲ ${SEITE.A.name} beginnen`}</h2><p>${tx`Ziel: Bring deinen <b>${wer}</b> ins feindliche HQ ${ich === 'A' ? tx('oben') : tx('unten')} auf der Karte, oder zerstöre alles. Schütze dabei dein eigenes HQ ${ich === 'A' ? tx('unten') : tx('oben')}.`}</p>${fabrik ? `<p>${tx`<b>Neu auf dieser Karte:</b> Tippe deine Fabrik (F) an, um Einheiten zu bauen. Freie Gebäude (grau) nimmt dein ${wer} ein. Eine Mine (M) bringt am meisten Material.`}</p>` : ''}${p.zustand.partei ? `<p>${tx`<b>Probe:</b> Nimm zuerst ${SONDER[Object.keys(SONDER).find(a => R.SONDERBAU[a] === p.zustand.partei[ich])][0]} ein und halte das Gebäude ${R.HALTEN} Runden. Dann kannst du dort deine Sondereinheit bauen. Der Gegner sieht den Bau und du seinen.`}</p>` : ''}${p.zustand.meer ? `<p>${tx('<b>Probe:</b> Zum feindlichen Ufer kommen Bodeneinheiten nur mit dem Landungsboot. Schiffe baust du im Hafen. Flieger halten über tiefem Meer (dunkelblau) drei Runden durch, dann müssen sie über Land oder auf den Träger. Ein U-Boot mit ≈ am Schild ist getaucht: Der Gegner sieht es nicht.')}</p>` : ''}${p.zustand.beginn === 'wechsel' ? `<p>${tx`<b>Wer beginnt:</b> In Runde 1 die ${SEITE.A.name} ▲, in Runde 2 die ${SEITE.B.name} ◆, dann immer abwechselnd. Oben steht, wer die Runde beginnt.`}</p>` : ''}<p>${tx`<b>Dein erster Schritt:</b> ${schritt}`}</p>`, [knopf(tx('Los geht’s'), () => { musik(false); zu(); zeichne(); }, { haupt: true })], { durch: true, seite: ich });
}
// ---- Kampagne: Fortschritt und laufender Einsatz liegen getrennt von der Einzelpartie ----
const lieskampagne = () => { try { const roh = localStorage.getItem(KAMPAGNE), k = hebeAn(JSON.parse(roh)); if (!kampagneGut(k, D, NAMEN)) return null;
  if (JSON.parse(roh).erledigt === undefined) { localStorage.setItem(KAMPAGNE + '.alt', roh); localStorage.setItem(KAMPAGNE, JSON.stringify(k)); } // Fassung mit Missionsnummer: umrechnen, Original aufheben
  return k; } catch { return null; } };
const merke = k => { try { localStorage.setItem(KAMPAGNE, JSON.stringify(k)); } catch { speicherfehler = true; } };
const absaetze = L => `<div class="terminal">${L.map(t => `<p>${t}</p>`).join('')}</div>`;
/** Blendet reinen Text Zeichen für Zeichen ein. Der Rest steht durchsichtig schon da, damit nichts springt. Liefert eine Funktion, die alles sofort zeigt. */
function blendeEin(absaetze) {
  const L = absaetze.map(e => { const text = e.textContent, da = document.createElement('span'), marke = document.createElement('i'), rest = document.createElement('span'); rest.className = 'rest'; rest.textContent = text; e.replaceChildren(da, marke, rest); return { text, da, marke, rest }; });
  const JE_S = 42; let nr = 0, n = 0, vor = null, klang = 0, aus = false;
  const zeige = (l, k) => { l.da.textContent = l.text.slice(0, k); l.rest.textContent = l.text.slice(k); };
  const cursor = () => L.forEach((l, i) => { l.marke.hidden = i !== Math.min(nr, L.length - 1); });
  const alles = () => { aus = true; nr = L.length; L.forEach(l => zeige(l, l.text.length)); cursor(); };
  const bild = jetzt => {
    if (aus || !absaetze[0]?.isConnected) return;
    n += Math.min(jetzt - (vor ?? jetzt), 100) / 1000 * JE_S; vor = jetzt;
    const l = L[nr], k = Math.min(Math.floor(n), l.text.length);
    if (k > l.da.textContent.length) { if (l.text[k - 1] !== ' ' && jetzt - klang > 55) { klang = jetzt; ton('zeichen'); } zeige(l, k); }
    if (n >= l.text.length + 14) { nr++; n = 0; if (nr === L.length) return alles(); cursor(); } // kurze Pause nach jedem Absatz
    requestAnimationFrame(bild);
  };
  cursor(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) alles(); else requestAnimationFrame(bild);
  return alles;
}
/** Wie blatt(), aber die Geschichte darin tippt sich selbst. Antippen zeigt sofort alles. */
function erzaehle(...a) { blatt(...a); const t = $('blatt').querySelector('.terminal'); if (t) t.onclick = blendeEin([...t.querySelectorAll('p')]); }
const neues = m => (m.neu ? `<h3>${tx('Neu')}</h3><ul>${m.neu.map(t => `<li>${t}</li>`).join('')}</ul>` : '');
const auftrag = n => { const m = mission(n); return `<h2>${m.name}</h2><p>${tx`<b>Auftrag:</b> ${m.auftrag}`}</p>${m.warnung ? `<p class="ansage">${m.warnung}</p>` : ''}${neues(folgeVon(m, p?.kampagne)?.neu ? { neu: [folgeVon(m, p.kampagne).neu, ...(m.neu ?? [])] } : m)}`; };
const nennenswert = u => rang(u) > 0 || Boolean(D.einheiten[u.typ].sonder);
/** Wer eine Sondereinheit im Kader hat, wählt vor der Mission, ob sie mitkommt. Kann sie dort nicht antreten, steht nur das da. */
function sonderwahl(feld, kader, u, hinweis, setze) {
  const name = v => voll({ ...v, seite: 'A' });
  if (!u) { feld.innerHTML = kader.map(v => `<p>${tx`<b>Deine Sondereinheit:</b> ${name(v)}. In diese Mission kann sie nicht mitkommen, sie bleibt in Reserve.`}</p>`).join(''); return; }
  let daheim = false; const b = knopf('', () => { daheim = !daheim; setze(daheim); zeig(); }), zeig = () => {
    b.innerHTML = `<b>${daheim ? '☐' : '☑'} ${tx`Sondereinheit mitnehmen: ${name(u)}`}</b><span>${daheim ? tx('Sie bleibt zu Hause und behält Rang und Erfahrung. In dieser Mission kann sie nicht verloren gehen.') : tx('Sie steht zu Beginn neben deinem Hauptquartier. Fällt sie, ist sie für immer weg.')}</span>`;
    b.setAttribute('aria-pressed', !daheim);
  }; zeig(); b.className = 'nebelwahl'; feld.append(b);
  if (hinweis) { const h = document.createElement('p'); h.className = 'ansage'; h.innerHTML = hinweis; feld.append(h); }
}
const mannschaft = (titel, L) => (L.length ? `<h3>${titel}</h3><ul>${L.map(u => `<li><b>${voll({ ...u, seite: 'A' })}</b>, ${RAENGE[rang(u)]}, ${abschuesse(u)}${technikVon(u).map(k => `, ${k.name}`).join('')}</li>`).join('')}</ul>` : '');
const tafel = (L, titel = tx('Gedenktafel')) => { const N = L.filter(g => rang(g) >= VETERAN); return N.length ? `<h3>${titel}</h3><ul>${N.map(g => `<li>${tx`✝ <b>${voll(g)}</b>, ${mission(g.mission)?.name ?? ''}, Runde ${g.runde}`}</li>`).join('')}</ul>` : ''; };
/** Startseite der Kampagne: die Weltkarte. frisch ist das eben eroberte Gebiet. */
function kampagne(frisch = null) {
  const k = lieskampagne();
  let roh = null; try { roh = k ? null : localStorage.getItem(KAMPAGNE); } catch { /* ohne Speicher gibt es auch nichts zu retten */ }
  if (roh) return blatt(`<h2>${tx('Fortschritt nicht lesbar')}</h2><p>${tx('Der gespeicherte Stand der Kampagne ist beschädigt oder stammt aus einer neueren Fassung. Eine aktuelle App kann ihn vielleicht öffnen. Beginnst du neu, bleibt er als Sicherung im Browser liegen.')}</p>`, [
    knopf(tx('Als Datei sichern'), () => gibDatei(roh, tx('Kampagne'))), knopf(tx('Neu beginnen'), () => { try { localStorage.setItem(KAMPAGNE + '.defekt', roh); localStorage.removeItem(KAMPAGNE); } catch { return meldung(tx('Nicht gespeichert'), tx('Der Browser hat keinen Platz mehr. Sichere den Stand zuerst als Datei.'), () => kampagne()); } kampagne(); }), knopf(tx('Zurück'), start, { haupt: true })]);
  if (!k) {
    if (!navigator.connection?.saveData) bereite('intro'); // langer Film: lädt schon, während der Spieler die Stärke wählt
    blatt(`<h2>${tx('Kampagne')}</h2><p>${tx('Fünf Akte, von der ersten Erkundung bis zur letzten Schlacht. Wer überlebt, sammelt Erfahrung und kommt in die nächste mit. Wer fällt, ist verloren.')}</p><p>${tx('Wie stark soll der Gegner sein?')}</p><div class="karten" id="wahlen"></div>`, [knopf(tx('Videos'), () => filmliste()), knopf(tx('Zurück'), start, { haupt: true })]);
    return auswahl('wahlen', [[tx('Leicht'), tx('Für die Geschichte.'), 'leicht'], [tx('Mittel'), tx('Verzeiht wenige Fehler.'), 'mittel'], [tx('Schwer'), tx('Denkt voraus.'), 'schwer']].map(([t, x, stufe]) => [t, x, () => {
      const n = { erledigt: [], stufe, stand: neueKampagne('A'), bilanz: {} }; try { localStorage.removeItem(EINSATZ); } catch { /* dann gibt es auch keinen */ } merke(n); speichereListe(FREI, freigespielt(liste(FREI), gesehen())); speichereGesehen([]); film('intro', () => kampagne());
    }]));
  }
  const e = leseStand(EINSATZ)?.partie, laeuft = e?.kampagne && !erledigt(k, e.kampagne.mission) && (e.schritt !== 'ende' || e.zustand.sieger === 'A' || (unumkehrbar(e) && !k.sprengkopf)) ? e : null, n = naechste(k, MISSIONEN);
  const zahl = neben => { const L = MISSIONEN.filter(m => Boolean(m.neben) === neben); return [L.filter(m => erledigt(k, m.datei)).length, L.length]; }, [g, G] = zahl(false), [o, O] = zahl(true), B = Object.values(besitz(k, MISSIONEN)), wieviele = q => B.filter(b => b === q).length;
  const zurueck = knopf(tx('Zurück zur Karte'), () => kampagne(), { haupt: true }), seite = html => () => blatt(html, [zurueck]), leute = k.stand.kader.filter(nennenswert);
  blatt(`<h2>${AKTE[offenePflicht(k, MISSIONEN)?.akt] ?? tx('Der Befehl ist zu Ende')}</h2><p class="stand"><span>${tx`<i style="background:#2f7fe6"></i>Erobert <b>${wieviele('A') - 1} von ${B.length - 1}</b>`}</span>${wieviele('B') ? `<span>${tx`<i style="background:#c22d17"></i>Maschinen <b>${wieviele('B')}</b>`}</span>` : ''}${wieviele('P') ? `<span>${tx`<i style="background:#3fae3a"></i>Pflanzen <b>${wieviele('P')}</b>`}</span>` : ''}</p><p class="stand"><span>${tx`Geschichte <b>${g}/${G}</b>`}</span>${O ? `<span>${tx`Nebenkämpfe <b>${o}/${O}</b>`}</span>` : ''}<span>${tx`Funde <b>${k.stand.funde?.length ?? 0}/${FUNDE}</b>`}</span><span>${tx`Gegner <b>${STAERKE[k.stufe]}</b>`}</span></p><div id="ort"></div>`, [
    ...(n ? [] : [knopf(tx('Abspann ansehen'), () => abspann(k.stand), { haupt: true })]),
    ...(leute.length || k.stand.technik?.length || k.stand.funde?.length ? [knopf(tx('Truppe und Forschung'), seite(`<h2>${tx('Truppe und Forschung')}</h2>${mannschaft(tx('Deine Veteranen'), leute)}${k.stand.technik?.length ? `<h3>${tx('Erforscht')}</h3><ul>${k.stand.technik.map(n => `<li><b>${DT.technik[n].name}</b>: ${DT.technik[n].text}</li>`).join('')}</ul>` : ''}${fundliste(k.stand)}`))] : []),
    ...(tafel(k.stand.tafel) ? [knopf(tx('Gedenktafel'), seite(tafel(k.stand.tafel)))] : []),
    knopf(tx('Videos'), () => filmliste()),
    knopf(tx('Kampagne löschen'), () => blatt(`<h2>${tx('Ganze Kampagne löschen?')}</h2><p>${tx('Alle eroberten Gebiete, Veteranen und die Gedenktafel gehen verloren. Du fängst wieder bei der ersten Mission an.')}</p>`, [knopf(tx('Alles löschen'), () => { if (erledigt(k, 'm10')) speichereListe(FREI, freigespielt(liste(FREI), ['sieg'])); localStorage.removeItem(KAMPAGNE); localStorage.removeItem(EINSATZ); kampagne(); }), knopf(tx('Abbrechen'), () => kampagne(), { haupt: true })])),
    knopf(tx('Zurück'), start),
  ]);
  const zeige = name => {
    const m = mission(name), wie = m ? lage(k, m, MISSIONEN, laeuft?.kampagne.mission) : null, q = k.bilanz[name], hier = laeuft?.kampagne.mission === name, tot = tafel(k.stand.tafel.filter(g => g.mission === name), tx('Hier gefallen'));
    const ziel = laeuft ? mission(laeuft.kampagne.mission) : n, weiter = () => { if (ziel) $('ort').append(knopf(tx`Weiter: ${ziel.name}`, () => zeige(ziel.datei), { haupt: true })); }; // wo nichts zu tun ist, geht es hier zum laufenden Kampf oder zur nächsten Mission
    welt.waehle(name);
    if (!m) { $('ort').innerHTML = `<h3>${ORTE[name].name}</h3><p>${tx('Hier sind wir aufgewacht. Von hier geht es nach Norden.')}</p>`; return weiter(); }
    if (wie === 'verloren') { $('ort').innerHTML = `<h3>${m.name}</h3><p>${tx('Der Sprengkopf hat in unserem Lager gezündet. Dorthin geht niemand mehr zurück.')}</p>${tot}`; $('ort').append(knopf(tx('Was dort geschah'), () => blatt(`<h2>${m.name}</h2>${absaetze(m.lager)}`, [zurueck]))); return weiter(); }
    if (wie === 'gesperrt') { $('ort').innerHTML = `<h3>${tx('Unbekanntes Gebiet')}</h3><p>${tx('So weit sind wir noch nicht.')}</p>`; return weiter(); }
    $('ort').innerHTML = `<h3>${m.name}</h3>${wie === 'erledigt' ? `<p>${tx`Erobert${q ? ` ${tx`in ${q.runde} Runden. Verluste: ${q.verluste}, Abschüsse: ${q.abschuesse}.`}` : '.'}`}</p>${k.stand.funde?.includes(name) ? `<p>${tx`<b>Gesichert:</b> ${FUNDTEXT[name]}`}</p>` : ''}${tot}` : `<p>${tx`<b>Auftrag:</b> ${m.auftrag}`}</p>${m.neben ? `<p>${tx`<b>Belohnung:</b> ${m.lohn}`}</p>` : ''}${m.warnung ? `<p class="ansage">${m.warnung}</p>` : ''}`}`;
    if (wie === 'erledigt') weiter();
    if (wie === 'erledigt') return $('ort').append(knopf(tx('Was dort geschah'), () => blatt(`<h2>${m.name}</h2>${absaetze(m.sieg)}`, [zurueck])));
    if (hier) $('ort').append(knopf(laeuft.schritt === 'ende' ? tx('Ergebnis ansehen') : tx`Fortsetzen (Runde ${laeuft.zustand.runde})`, () => spieleStand(laeuft), { haupt: true }));
    if (unumkehrbar(laeuft)) { if (!hier) weiter(); return; } // Der Zünder läuft im eigenen Lager: erst dieser Kampf, dann alles andere
    const los = () => besprechung(k, name);
    $('ort').append(knopf(hier ? tx('Mission von vorn') : tx('Mission beginnen'), laeuft && !hier ? () => blatt(`<h2>${tx('Laufenden Kampf abbrechen?')}</h2><p>${tx`„${mission(laeuft.kampagne.mission).name}“ ist noch nicht entschieden. Beginnst du hier, musst du dort von vorn anfangen.`}</p>`, [knopf(tx('Hier beginnen'), los), zurueck]) : los, { haupt: !hier }));
  };
  const welt = weltkarte(k, MISSIONEN, { frisch, laeuft: laeuft?.kampagne.mission, tippe: zeige }); $('blatt').firstChild.prepend(welt);
  zeige(frisch ?? laeuft?.kampagne.mission ?? n?.datei ?? 'bunker');
}
/** Filme zu Missionen laufen je Kampagne einmal von selbst, danach nur auf Wunsch. */
const GESEHEN = `${VORSATZ}.filme`;
const liste = ort => { try { return JSON.parse(localStorage.getItem(ort) ?? '[]').filter(n => FILME[n]); } catch { return []; } };
const speichereListe = (ort, L) => { try { localStorage.setItem(ort, JSON.stringify(L)); } catch { /* dann läuft der Film eben noch einmal */ } };
const gesehen = () => liste(GESEHEN), speichereGesehen = L => speichereListe(GESEHEN, L);
const alleFilme = new URLSearchParams(location.search).has('filme'); // zum Prüfen: zeigt auch Filme, die noch nicht dran waren
/** Menüpunkt „Videos“ im Startbildschirm und in der Kampagne: alles, was je zu sehen war. */
function filmliste(zurueck = () => kampagne()) {
  const { videos, gesamt } = alleFilme ? { videos: Object.keys(FILME).map(n => ({ film: n, titel: FILME[n].name + (FILME[`${n}_lang`] ? tx(' (kurz)') : '') })), gesamt: Object.keys(FILME).length } : videoliste({ filme: FILME, frei: freigespielt(liste(FREI), gesehen(), liste(IN_PARTIE), liste(JE)), je: liste(JE) });
  const K = videos.map(v => knopf(v.titel, () => film(v.film, () => { if (zurueck === start) musik(true); filmliste(zurueck); }))), reihen = [];
  for (let i = 0; i < K.length; i += 2) reihen.push(K[i + 1] ? paar(K[i], K[i + 1]) : K[i]);
  blatt(`<h2>${tx('Videos')}</h2><p>${tx`${videos.length} von ${gesamt} freigespielt.${videos.length < gesamt ? tx(' Weitere kommen in der Kampagne und in Einzelpartien dazu.') : ''}`}</p>`, [...reihen, knopf(kurzText(), () => { schalteKurz(); filmliste(zurueck); }), knopf(tx('Zurück'), zurueck, { haupt: true })]);
}
// ---- Kurze Clips zu besonderen Momenten: je Kampagne oder Einzelpartie höchstens einmal von selbst ----
const FREI = `${VORSATZ}.filme.frei`; // bleibt auch, wenn eine neue Kampagne GESEHEN leert
const IN_PARTIE = `${VORSATZ}.filme.partie`, JE = `${VORSATZ}.filme.kurz`, KURZ = `${VORSATZ}.kurzfilme`; // JE merkt sich alle je gezeigten Clips, nur diese stehen in der Filmliste
/** War der Spieler schon einmal im Kern der Maschinen? Gilt auch nach dem Löschen der Kampagne weiter. */
const imKern = () => kenntKern(freigespielt(liste(FREI), gesehen(), liste(IN_PARTIE), liste(JE)), lieskampagne()?.erledigt);
const kurzAn = () => { try { return (localStorage.getItem(KURZ) ?? (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'aus' : 'an')) === 'an'; } catch { return true; } };
const schalteKurz = () => { try { localStorage.setItem(KURZ, kurzAn() ? 'aus' : 'an'); } catch { /* ohne Speicher bleibt es, wie es ist */ } };
const kurzText = () => tx`Kurze Filme: ${anAus(kurzAn())}`;
const clipOrt = kampagne => (kampagne ? GESEHEN : IN_PARTIE);
const faellig = (name, kampagne = Boolean(p?.kampagne)) => mussSpielen(name, { an: kurzAn(), gesehen: liste(clipOrt(kampagne)) });
const jetzt = name => fassung(name, { filme: FILME, je: liste(JE) }); // lang oder kurz
const vorrat = {};
/** Lädt einen Clip im Voraus. Liefert null, wenn er fehlt oder kein Netz da ist, wirft nie. */
function bereite(name) {
  const pfad = filmPfad(name);
  return vorrat[pfad] ??= fetch(pfad).then(async a => { if (!a.ok) throw new Error(a.status); return new Blob([await a.arrayBuffer()], { type: 'video/mp4' }); }).catch(e => { console.warn('Clip', name, e); delete vorrat[pfad]; return null; });
}
/** Spielt einen fälligen Clip. Kommt er nicht rechtzeitig aus dem Netz, geht das Spiel ohne ihn weiter und er bleibt für das nächste Mal offen. */
async function clip(name, text = null, kampagne = Boolean(p?.kampagne)) {
  if (!name || !faellig(name, kampagne)) return;
  const f = jetzt(name);
  const decke = document.createElement('div'); decke.className = 'decke'; document.body.append(decke); // solange gewartet wird, geht kein Tipp daneben
  const daten = await Promise.race([bereite(f), new Promise(r => setTimeout(r, f === name ? 1500 : 3000, null))]); decke.remove();
  if (!daten) return;
  const ort = clipOrt(kampagne); speichereListe(ort, [...liste(ort), name]); speichereListe(JE, [...new Set([...liste(JE), f])]);
  await new Promise(fertig => film(f, fertig, { daten, text })); delete vorrat[filmPfad(f)];
}
const ZWEIGE = { pioniere: tx('Pioniere'), waffen: tx('Waffen'), buendnis: tx('Bündnis') };
const danach = n => { const L = Object.values(DT.technik).filter(t => t.nach === n).map(t => t.name); return L.length ? `<br>${tx`<i>Danach möglich: ${L.join(', ')}</i>`}` : ''; };
/** Vor der Mission: offene Forschung und Spezialitäten vergeben. Liefert true, solange noch etwas zu wählen ist. */
function vorbereitung(k, name) {
  const waehle = (html, L, tu, vorher = null) => { blatt(`${html}<div class="karten" id="wahlen"></div>`, [knopf(tx('Zurück'), () => kampagne())]); auswahl('wahlen', L.map(([n, t]) => [t.name, t.text, async () => { await vorher?.(n); besprechung({ ...k, stand: tu(n) }, name); }])); return true; }; // Gespeichert wird erst mit „Los geht’s“, sonst überschriebe ein laufender Einsatz die Wahl
  const akt = mission(name).akt, offen = erforschbar(k.stand, DT.technik, akt), zahl = k.stand.forschung ?? 0;
  if (zahl > 0 && offen.length) return waehle(`<h2>${tx('Forschung')}</h2><p>${tx`Aus den Laboren: ${zahl === 1 ? tx('Ein Projekt') : tx`${zahl} Projekte`}. Was du wählst, gilt für den Rest der Kampagne, auch für neu gebaute Einheiten.`}</p>`,
    Object.keys(ZWEIGE).flatMap(z => offen.filter(([, t]) => t.zweig === z)).map(([n, t]) => [n, { name: `${ZWEIGE[t.zweig]}: ${t.name}`, text: t.text + danach(n) }]), n => forsche(k.stand, n), n => clip(`forschung_${D.technik[n].zweig}`, tx`Erforscht: ${DT.technik[n].name}`, true));
  const i = akt >= 1 ? k.stand.kader.findIndex(u => spezialitaeten(u, DT.technik).length) : -1;
  if (i < 0) return false;
  const u = k.stand.kader[i];
  return waehle(`<h2>${u.kann?.length ? tx('Eine Legende wählt ihre zweite Spezialität') : tx('Eine Elite wählt ihre Spezialität')}</h2><p>${tx`<b>${voll({ ...u, seite: 'A' })}</b>, ${abschuesse(u)}. Die Wahl gilt für immer.`}</p>`, spezialitaeten(u, DT.technik), n => spezialisiere(k.stand, i, n));
}
/** Spielt einen Film, der in dieser Kampagne noch nicht lief, beim allerersten Mal in der Kinofassung. Liefert true, wenn er läuft. */
const einmal = (name, danach) => { if (!name || gesehen().includes(name)) return false; const f = jetzt(name); speichereGesehen([...gesehen(), name]); if (f !== name) speichereListe(JE, [...liste(JE), f]); film(f, danach); return true; };
const fundliste = stand => (stand.funde?.length ? `<h3>${tx`Funde: ${stand.funde.length} von ${FUNDE}`}</h3><ul>${stand.funde.filter(n => FUNDTEXT[n]).map(n => `<li>${FUNDTEXT[n]}</li>`).join('')}</ul>` : '');
function besprechung(k, name) {
  if (vorbereitung(k, name)) return;
  const m = mission(name), scheu = m.scheu && (k.stand.funde?.length ?? 0) < FUNDE;
  if (einmal(scheu ? m.scheu.film : m.film, () => besprechung(k, name))) return;
  const folge = folgeVon(m, k), vor = [...(folge ? [folge.vor] : []), ...m.vor, ...(scheu ? [m.scheu.text] : [])];
  const holeKarte = async () => nachSprengkopf(fuerStufe(await hole(`daten/missionen/${m.datei}.json`), k.stufe), k.sprengkopf), stelle = karte => stand => stelleAuf(stand, R.neuePartie(karte, m.datei), karte, D.technik, D);
  let daheim = false; // Gilt nur für diesen Start: Jede Besprechung fragt neu
  erzaehle(`<h2>${m.name}</h2>${absaetze(vor)}<p>${tx`<b>Auftrag:</b> ${m.auftrag}`}</p>${m.warnung ? `<p class="ansage">${m.warnung}</p>` : ''}<div id="sonderwahl"></div>${neues({ neu: folge?.neu || m.neu ? [...(folge?.neu ? [folge.neu] : []), ...(m.neu ?? [])] : null })}`, [knopf(tx('Los geht’s'), () => sicher(async () => {
    const { zustand, reserve } = aufstellung(k.stand, stelle(await holeKarte()), D.einheiten, daheim);
    p = { bot: { seite: 'B', stufe: k.stufe, saat: Date.now() % 1000003 }, kampagne: { ...k, mission: name, reserve }, zustand, schritt: 'zug', zuege: [], angriffe: [], letzte: null };
    merke(k); wahl = ziel = fremd = null; sichere(); await buehne();
  }), { haupt: true }), knopf(tx('Zurück'), () => kampagne())]);
  const feld = $('sonderwahl'), eigene = k.stand.kader.filter(u => D.einheiten[u.typ].sonder);
  if (eigene.length) holeKarte().then(karte => sonderwahl(feld, eigene, waereDabei(k.stand, stelle(karte), D.einheiten), m.sonderHinweis, v => { daheim = v; })).catch(() => {}); // Fehlt die Karte, meldet das „Los geht’s“
}
/** Nach jeder Mission. Rechnet immer vom Stand bei Missionsbeginn aus, darf also mehrmals laufen. */
function missionsende() {
  const z = p.zustand, k = p.kampagne, m = mission(k.mission), sieg = z.sieger === 'A';
  const kampf = p.letzte && z.grund !== 'aufgegeben' ? [knopf(tx('Letzten Kampf ansehen'), async () => { zu(); await wiederhole(); siegerblatt(); })] : [];
  const { mission: _, reserve: __, ...alt } = k;
  const neuVerloren = n => (n.stand.verloren ?? []).filter(t => !k.stand.verloren?.includes(t));
  if (z.grund === 'lager') { // Kein zweiter Versuch: Was auf der Karte war, ist weg, die Kampagne geht weiter
    const nach = nachZuendung({ ...alt, stand: nachVerlust(k.stand, z, k.reserve, k.mission, D.einheiten) }, 'lager'); merke(nach);
    if (einmal(m.filmLager, () => { musik(stueck()); missionsende(); })) return;
    return erzaehle(`<h2>${tx`${m.name}: verloren`}</h2><p>${tx`${GRUND.lager} Runde ${z.runde}.`}</p>${absaetze(m.lager)}<p class="ansage">${tx`Alle Einheiten auf dieser Karte sind verloren. Die Mission lässt sich nicht wiederholen. ${nach.stand.kader.length ? tx('Wer in Reserve war, zieht mit dir weiter.') : tx('Der Marsch geht weiter.')}`}</p>${fuerImmerWeg(neuVerloren(nach))}${mannschaft(tx('In Reserve geblieben'), nach.stand.kader.filter(nennenswert))}${gedenken({ gefallene: z.gefallene.filter(g => g.seite === 'A') })}`, [knopf(tx('Zur Weltkarte'), () => kampagne(k.mission), { haupt: true }), ...kampf, knopf(tx('Startbildschirm'), start)], { durch: true, seite: 'B' });
  }
  if (!sieg) return erzaehle(`<h2>${tx('Mission verloren')}</h2><p>${z.grund === 'aufgegeben' ? tx('Du hast die Mission aufgegeben.') : GRUND[z.grund]}</p>${absaetze([m.niederlage])}`, [knopf(tx('Mission von vorn'), () => besprechung(alt, k.mission), { haupt: true }), ...kampf, knopf(tx('Zur Weltkarte'), () => kampagne())], { durch: true, seite: 'B' });
  const gewonnen = nachSieg(k, k.mission, belohne(nachMission(k.stand, z, k.reserve, k.mission, D.einheiten), m.preis), bilanzVon(z, 'A')), neu = z.grund === 'festung' ? nachZuendung(gewonnen, 'festung') : gewonnen, n = naechste(neu, MISSIONEN);
  merke(neu);
  if (einmal(m.filmSieg, () => { musik(stueck()); missionsende(); })) return;
  const amEnde = clipNachMission(m); if (amEnde && faellig(amEnde)) { const q = p; return clip(amEnde).then(() => { if (p === q) zeigeSieg(); }); }
  zeigeSieg();
  function zeigeSieg() {
  erzaehle(`<h2>${m.warnung ? '' : '▲ '}${m.name}: ${m.warnung ? tx('vorbei') : tx('geschafft')}</h2><p>${tx`${GRUND[z.grund]} Runde ${z.runde}.`}</p>${absaetze(m.sieg)}${m.neben ? `<p>${tx`<b>Belohnung:</b> ${m.lohn}`}</p>` : ''}${z.fund?.gesichert ? `<p>${tx`<b>Gesichert:</b> ${FUNDTEXT[m.datei]}`}</p>` : ''}${fuerImmerWeg(neuVerloren(neu))}${mannschaft(tx('Kommen mit'), neu.stand.kader.filter(nennenswert))}${gedenken({ gefallene: z.gefallene.filter(g => g.seite === 'A') })}`,
    [n || m.neben ? knopf(tx('Zur Weltkarte'), () => kampagne(k.mission), { haupt: true }) : knopf(tx('Ende der Kampagne'), () => abspann(neu.stand), { haupt: true }), ...kampf, knopf(tx('Startbildschirm'), start)], { durch: true, seite: 'A' });
  }
}
/** Meldet Eingabe, Leertaste, Escape und Gamepad-Knöpfe. Was beim Start schon gedrückt ist, zählt nicht. Liefert eine Funktion zum Abmelden. */
function beiDruck(tu) {
  let aus = false, vor = null;
  const taste = e => { if (e.repeat || !['Enter', ' ', 'Escape'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); tu(); };
  const gedrueckt = () => { try { return [...(navigator.getGamepads?.() ?? [])].some(g => g?.buttons.some(b => b.pressed)); } catch { return false; } };
  const lauf = () => { if (aus) return; const da = gedrueckt(); if (da && vor === false) tu(); vor = da; if (!aus) requestAnimationFrame(lauf); };
  addEventListener('keydown', taste, true); requestAnimationFrame(lauf);
  return () => { aus = true; removeEventListener('keydown', taste, true); };
}
const filmPfad = name => `intro/${name}${matchMedia('(orientation:portrait)').matches ? '_hoch' : ''}.mp4`;
/** Spielt einen Film passend zur Bildschirmlage. Ohne Netz oder bei Fehlern geht es direkt weiter. Mit daten läuft ein kurzer Clip mitten im Spiel: Blatt und Musik bleiben, ein Klick genügt zum Überspringen. */
async function film(name, danach, { daten: vorab = null, text = null } = {}) {
  if (!vorab) { musik(false); blatt(`<h2>${tx('Einen Moment …')}</h2>`, [knopf(tx('Überspringen'), () => schluss())]); }
  const kurz = Boolean(vorab); let fertig = false, url = null, nr = 0, zeile = '';
  const hoch = matchMedia('(orientation:portrait)');
  const d = document.createElement('div'), v = document.createElement('video'), t = document.createElement('p');
  const zeilen = text ? (FILME[name].text.length ? FILME[name].text : [[.4, 1]]).map(([s, z]) => [s, z && text]) : FILME[name].text; // text ersetzt den Untertitel, die Zeiten bleiben
  const schluss = () => { if (fertig) return; fertig = true; hoch.onchange = null; lauscheAus(); clearTimeout(wache); v.pause(); d.remove(); if (url) URL.revokeObjectURL(url); danach(); };
  d.className = 'intro'; v.playsInline = true; v.muted = !tonAn(); v.onended = v.onerror = schluss;
  const ohneCursor = Boolean(FILME[name]?.ohneCursor); t.className = 'terminal'; t.hidden = ohneCursor;
  v.ontimeupdate = () => { const neu = [...zeilen].reverse().find(([s]) => v.currentTime >= s)?.[1] ?? ''; if (neu !== zeile) { zeile = t.textContent = neu; t.hidden = !neu && ohneCursor; if (!t.hidden) blendeEin([t]); } };
  const los = knopf(tx('▶ Abspielen'), () => { los.hidden = true; v.play().catch(schluss); }); los.hidden = true;
  const weg = knopf(tx('Überspringen'), schluss); weg.className = 'weg'; d.append(v, t, los, weg);
  const druck = () => { if (los.hidden) schluss(); else los.click(); }, lauscheAus = beiDruck(druck); // Taste oder Gamepad
  let wache = 0; if (vorab) { d.onclick = schluss; wache = setTimeout(schluss, 15000); v.onloadedmetadata = () => { clearTimeout(wache); wache = setTimeout(schluss, (v.duration || 5) * 1000 + 10000); }; } // hängt das Abspielen, geht das Spiel trotzdem weiter
  const lade = async () => {
    const meine = ++nr; let daten = vorab; vorab = null;
    const pfad = filmPfad(name);
    if (!daten && vorrat[pfad]) { daten = await vorrat[pfad]; delete vorrat[pfad]; } // schon vorab geladen
    if (!daten) { const a = await fetch(pfad); if (!a.ok) throw new Error(a.status); daten = new Blob([await a.arrayBuffer()], { type: 'video/mp4' }); } // Safari braucht den Typ, auch wenn der Server ihn nicht nennt
    if (fertig || meine !== nr) return;
    const stelle = v.currentTime || 0, alt = url;
    v.src = url = URL.createObjectURL(daten); if (stelle) v.currentTime = stelle; if (alt) URL.revokeObjectURL(alt);
    if (!d.isConnected) document.body.append(d);
    await v.play().catch(async () => {
      if (fertig || meine !== nr) return;
      if (!kurz) { los.hidden = false; return; }
      v.muted = true; await v.play().catch(schluss); // mitten im Spiel lieber stumm als eine Rückfrage
    }); // iOS verlangt manchmal ein eigenes Tippen
  };
  hoch.onchange = () => { lade().catch(() => { /* die laufende Fassung spielt weiter */ }); }; // Gerät gedreht: gleiche Stelle, andere Fassung
  try { await lade(); } catch (e) { console.warn('Film', name, e); schluss(); }
}
/** Abspann nach der letzten Mission. Läuft von selbst, der Finger hält ihn an und schiebt ihn. Danach folgt einmal „Rückfallebene“. */
function abspann(stand) {
  const name = u => voll({ ...u, seite: 'A' }), wo = g => tx`${mission(g.mission)?.name ?? ''}, Runde ${g.runde}`;
  const teil = (titel, L) => (L.length ? `<h3>${titel}</h3>${L.map(([a, b]) => `<p>${a}${b ? `<small>${b}</small>` : ''}</p>`).join('')}` : '');
  const veteranen = stand.kader.filter(u => rang(u) >= VETERAN).sort((a, b) => b.ep - a.ep), andere = stand.kader.length - veteranen.length;
  const d = document.createElement('div'), rolle = document.createElement('div');
  d.className = 'intro abspann'; rolle.className = 'rolle';
  rolle.innerHTML = `<h1>BATTLE<small>IRON BLOOM</small></h1><p class="von"><small>${tx('Ein Spiel von')}</small>MrMarco74</p>${AKTE.map((a, i) => teil(a, MISSIONEN.filter(m => m.akt === i).map(m => [m.name]))).join('')}`
    + teil(tx('Heimgekehrt'), [...veteranen.map(u => [name(u), `${RAENGE[rang(u)]}, ${abschuesse(u)}`]), ...(andere > 0 ? [[`${veteranen.length ? tx('und ') : ''}${andere === 1 ? tx('eine weitere Einheit') : tx`${andere} weitere Einheiten`}`]] : [])])
    + teil(tx('Geblieben'), stand.tafel.map(g => [name(g), wo(g)]))
    + teil(tx('Werkzeuge'), [['three.js', tx('3D-Darstellung')], ['VT323', tx('Schrift')], [tx('Mehrere KI-Modelle'), tx('Programm, mit KI geschrieben')], [tx('Krea 2 und LTX-2.5'), tx('Bilder und Filme, mit KI erzeugt')], [tx('Lyria von Google'), tx('Musik, mit KI erzeugt')], ['ElevenLabs', tx('Geräusche, mit KI erzeugt')]])
    + `<p class="gruss">${tx('Danke fürs Spielen.')}</p>`;
  let fertig = false, y = 0, vor = 0, haelt = false, unten = 0;
  const schluss = () => { if (fertig) return; fertig = true; d.remove(); musik(false); if (!einmal('mond', () => kampagne('m10'))) kampagne('m10'); };
  const weg = knopf(tx('Überspringen'), schluss); weg.className = 'weg';
  d.append(rolle, weg); document.body.append(d); musik(true);
  rolle.onpointerdown = () => { haelt = true; };
  rolle.onpointerup = rolle.onpointercancel = () => { haelt = false; };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { rolle.scrollTop = rolle.clientHeight * .8; weg.textContent = tx('Weiter'); return; }
  const lauf = t => {
    if (fertig) return;
    const dt = Math.min(100, t - (vor || t)); vor = t;
    if (haelt || Math.abs(rolle.scrollTop - y) > 2) y = rolle.scrollTop; else { y += dt * .045; rolle.scrollTop = y; } // von Hand geschoben: dort weiter
    unten = rolle.scrollTop + rolle.clientHeight >= rolle.scrollHeight - 2 && !haelt ? unten + dt : 0;
    if (unten > 3500) return schluss();
    requestAnimationFrame(lauf);
  };
  requestAnimationFrame(lauf);
}
const paar = (...k) => { const d = document.createElement('div'); d.className = 'paar'; d.append(...k); return d; };
function start() {
  $('kopf').hidden = $('fuss').hidden = true; const alt = lies();
  const frisch = () => (alt && alt.schritt !== 'ende' ? blatt(`<h2>${tx('Neue Partie?')}</h2><p>${tx('Die laufende Partie wird dabei überschrieben.')}</p>`, [knopf(tx('Neu beginnen'), neu), knopf(tx('Abbrechen'), start, { haupt: true })]) : neu());
  const m = musikknopf(); musik(true);
  blatt(`<h1><img src="bilder/schriftzug.webp" alt="BATTLE: IRON BLOOM" width="990" height="867"></h1>${speicherfehler ? `<p>${tx('Achtung: Dieser Browser speichert nichts, die Partie geht beim Schließen verloren.')}</p>` : ''}`, [
    ...(alt ? [knopf(tx`Fortsetzen (Runde ${alt.zustand.runde})`, () => spieleStand(alt), { haupt: true })] : []),
    knopf(lieskampagne() ? tx('Kampagne fortsetzen') : tx('Kampagne'), () => kampagne(), { haupt: !alt }),
    paar(knopf(tx('Einzelpartie'), frisch), knopf(tx`Fernpartie${fern.wieviele() ? ` ${tx`(${fern.wieviele()}× du dran)`}` : ''}`, () => sicher(fern.oeffne))),
    paar(knopf(tx('Spielstände'), () => staende(start)), knopf(tx('Einheiten'), () => lexikon(start))),
    paar(knopf(tx('Hilfe'), () => hilfe(start)), m),
    ...stilknopf(start, false), sprachknopf(start, false),
    paar(knopf(tx('Videos'), () => filmliste(start)), knopf(tx('Einstellungen'), einstellungen)),
  ]);
  const fuss = document.createElement('small'), oben = $('blatt').querySelector('h1'); fuss.id = 'fassung'; $('blatt').firstElementChild.append(fuss);
  const neu_ = document.createElement('div'); neu_.id = 'neufassung'; neu_.setAttribute('role', 'status'); oben.after(neu_);
  const stand = () => { const e = $('fassung'); if (e) e.textContent = [VERSION, pwa.standText()].filter(Boolean).join(' · '); zeigeNeufassung(); };
  pwa.beiStand(stand); stand();
  const kaputt = leseStand(ABLAGE);
  if (kaputt?.mangel) { const d = document.createElement('p'); d.textContent = kaputt.mangel; oben.after(d, knopf(tx('Alten Stand als Datei sichern'), () => gibDatei(kaputt.roh, tx('alter Stand')))); }
  if (pwa.kannInstallieren()) { const d = document.createElement('p'); d.textContent = tx('Als App: in Safari auf „Teilen“, dann „Zum Home-Bildschirm“.'); oben.after(d); }
  $('blatt').classList.add('titel');
}
const fehler = e => {
  console.error(e);
  if (/WebGL/.test(e.message) && !stile.aktuell().ohne3d) { history.replaceState(null, '', location.pathname + stile.mitStil('retro') + location.hash); return location.reload(); } // Der Grafikchip kann doch kein 3D
  blatt(`<h2>${tx('Das hat nicht geklappt')}</h2><p></p>`, [knopf(tx('Neu laden'), () => location.reload(), { haupt: true })]); $('blatt').querySelector('p').textContent = txMeldung(e.message);
};
const sicher = async f => { try { await f(); } catch (e) { fehler(e); } };

document.addEventListener('gesturestart', e => e.preventDefault());
$('menue').onclick = menue;
// Auf dem Handy sind die Leisten knapp, Antippen klappt sie auf (app/stil.css). Am Rechner ändert die Klasse nichts.
for (const [ort, ziel] of [['kopf', 'kopf'], ['info', 'fuss']]) $(ort).addEventListener('click', e => { if (!e.target.closest('button')) $(ziel).classList.toggle('auf'); });
setInterval(() => { if (ansicht) { $('bps').textContent = tx`${ansicht.bps} B/s`; if ($('tempo')) $('tempo').textContent = tx`${ansicht.bps} Bilder je Sekunde`; } }, 1000);
sicher(async () => {
  if (self.battleGeraet) return; // geraet.js hat schon erklärt, warum es hier nicht geht
  const [einheiten, gelaende, technik] = await Promise.all(['einheiten', 'gelaende', 'technik'].map(n => hole(`daten/${n}.json`)));
  D = { einheiten, gelaende, technik }; DT = txTief(D, ['name', 'text']); R = macheRegeln(D);
  fern = macheFernspiel({ D, R, SEITE, KARTEN, blatt, knopf, setze, auswahl, hole, zu, ton, start, siegerblatt, loese: () => sicher(loese), wiederhole, get p() { return p; },
    spiele: spieleStand, ruhe: () => { ansicht.markiere(); ansicht.nebel(null); ansicht.zeige(p.zustand); ansicht.nacht(R.istNacht(p.zustand)); $('kopf').hidden = $('fuss').hidden = true; } });
  await zieheAn(); start(); kehreZurueck(); pwa.registriere();
  neufassung.pruefeSpaeter(async () => { await pwa.sieheNach(); zeigeNeufassung(); }); // läuft nebenher, nichts wartet darauf
});
// Für automatische Prüfungen
window.battle = { get p() { return p; }, get R() { return R; }, get spielt() { return spielt; }, get ansicht() { return ansicht; }, sprache: SPRACHE, fehlende };
