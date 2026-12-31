// Bedienung und Ablauf einer Hotseat-Partie. Regeln stehen in regeln/, Darstellung in ansicht/.
import { macheRegeln, RUNDEN_MAX } from '../regeln/regeln.js';
import { rang, bonus, RAENGE, SCHWELLEN, JE_RANG, nameVon, VETERAN } from '../regeln/erfahrung.js';
import { macheBot } from '../regeln/bot.js';
import { abstand, nachbarn } from '../regeln/hex.js';
import { SCHLAGFARBE } from '../ansicht/schlagfarbe.js';
import { STILE, ladeStil } from '../ansicht/stile/verzeichnis.js';
import { macheAuswahl, ZURUECK } from './grafikstil.js';
import { spiele as ton, tonAn, schalteTon, testeTon, musik, musikText, beiMusik, schalteMusik } from './ton.js';
import { VERSION } from './version.js';
import { VORSATZ } from './vorsatz.js';
import * as pwa from './pwa.js';
import { PLAETZE, mangel, kampagneGut, packe, entpacke } from './staende.js';
import { belohne, erforschbar, spezialitaeten, FUNDE, neueKampagne, stelleAuf, trageNach, nachMission, fuerStufe, nachSprengkopf, nachVerlust, forsche, spezialisiere } from '../regeln/kampagne.js';
import { macheFernspiel } from './fernspiel.js';
import { hinweisHtml, tageHtml, tagesstand } from './leisten.js';
import { AKTE, STUECKE, MISSIONEN, FILME, FUNDTEXT, folgeVon } from './missionen.js';
import { clipZu, clipNachMission, fassung, mussSpielen, waffenfilm, kenntKern, freigespielt, videoliste } from './clips.js';
import { WAFFEN, richtungZu } from './schlagwahl.js';
import { hebeAn, erledigt, naechste, offenePflicht, lage, bilanzVon, nachSieg, nachZuendung, SPRENGKOPF } from './fortschritt.js';
import { ORTE, weltkarte, besitz } from './welt.js';
const mission = n => MISSIONEN.find(m => m.datei === n), NAMEN = MISSIONEN.map(m => m.datei);

const $ = id => document.getElementById(id);
const hole = async p => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
const PARTEI = { menschen: 'Menschen', maschinen: 'Maschinen', pflanzen: 'Pflanzen' };
const SEITE = { A: { get name() { return PARTEI[p?.zustand?.partei?.A] ?? 'Menschen'; }, zeichen: '▲' }, B: { get name() { return mission(p?.kampagne?.mission)?.gegner ?? PARTEI[p?.zustand?.partei?.B] ?? 'Maschinen'; }, zeichen: '◆' } };
const ABLAGE = `${VORSATZ}.partie`, KAMPAGNE = `${VORSATZ}.kampagne`, EINSATZ = `${VORSATZ}.kampagne.partie`;
const GRUND = { hauptquartier: 'Das Hauptquartier ist gefallen.', vernichtet: 'Der Gegner hat weder Einheiten noch Fabriken.', rundengrenze: `Nach Runde ${RUNDEN_MAX} zählen Gebäude, dann der Wert der Einheiten.`, aufgegeben: 'Die Gegenseite hat aufgegeben.', erreicht: 'Das Ziel ist erreicht.', gehalten: 'Die Stellung ist gehalten.', flut: 'Die Flut hat das Flussbett leer gespült.', herzen: 'Zu viele Wurzelherzen sind verloren.', schiff: 'Das Schiff ist verloren.', zeit: 'Die Zeit ist abgelaufen.', festung: 'Der Sprengkopf hat vor der Festung gezündet.', lager: 'Der Sprengkopf hat in deinem Lager gezündet.' };
const HELL = '#ffe08a', ROT = '#ff6a4a', BLAU = '#4fb4ff', GRUEN = '#8fe06a', GOLD = '#ffc25a';
const KARTEN = [
  { datei: 'abhang', name: 'Der Abhang', text: 'Kurz. Keine Fabriken, gut zum Lernen.' },
  { datei: 'taeler', name: 'Zwei Täler', text: 'Mittel. Je eine Fabrik, zwei freie Bergwerke, Gebirge in der Mitte. Der Rundenbeginn wechselt.' },
  { datei: 'senke', name: 'Verseuchte Senke', text: 'Lang. Je eine Fabrik, dazu zwei freie Fabriken und zwei Bergwerke im verseuchten Land. Der Rundenbeginn wechselt.' },
  { datei: 'inselmeer', name: 'Probekarte: Inselmeer', text: 'Zum Ausprobieren. Zwei Ufer, vier Inseln, dazu Schiffe, U-Boote, Abfangjäger und Bomber. Über tiefem Meer zählt der Treibstoff. Der Rundenbeginn wechselt.' },
  { datei: 'kronwerk', name: 'Probekarte: Kronwerk', text: 'Zum Ausprobieren. Jede Partei hat ein Sondergebäude und kann dort ihre Sondereinheit bauen. Wer ein Kontrollzentrum hält, ruft einmal seine Weltraumwaffe. Auch die Pflanzen sind spielbar.', parteien: true },
];
if (new URLSearchParams(location.search).has('bildrate')) KARTEN.push({ datei: '../messung/bildrate', name: 'Bildratentest', text: '18×24 Felder, 96 Einheiten. Nur zum Messen, B/s steht oben im Bild.' });
const STAERKE = { leicht: 'Leicht', mittel: 'Mittel', schwer: 'Schwer' };
const BAU = { hq: 'Hauptquartier', fabrik: 'Fabrik', mine: 'Bergwerk', labor: 'Labor', damm: 'Damm', bunker: 'Bunker', zentrum: 'Kontrollzentrum', hafen: 'Hafen', ruestungswerk: 'Rüstungswerk', kernschmiede: 'Kernschmiede', mutterbaum: 'Mutterbaum', festung: 'Festung' };

let fern = null;
let D, R, ansicht = null, ansichtKarte = null;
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
  } catch { return { mangel: 'Der Spielstand ist beschädigt.', roh }; }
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
  const q = p; spielt = true; $('fuss').hidden = false; kopf(offen(), 'Computer überlegt', p.bot.seite);
  fuss('<b>Der Computer überlegt</b><br>Er plant verdeckt, genau wie du.', []);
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
const typ = u => R.T(u);
const meine = u => u.seite === amZug() && !u.freund;
const alleZuege = () => [...(p.freunde?.zuege ?? []), ...p.zuege], alleAngriffe = () => [...(p.freunde?.angriffe ?? []), ...p.angriffe];
const voll = u => { const n = rang(u) >= VETERAN && nameVon(u); return typ(u).name + (n ? ` „${n}“` : ''); };
const gedenken = z => { const L = z.gefallene ?? []; return L.length ? `<h3>Gefallen</h3><ul>${L.map(u => `<li>${SEITE[u.seite].zeichen} <b>${voll(u)}</b>, ${RAENGE[rang(u)]}, Runde ${u.runde}, ${abschuesse(u)}</li>`).join('')}</ul>` : ''; };
const abschuesse = u => `${u.abschuesse ?? 0} ${u.abschuesse === 1 ? 'Abschuss' : 'Abschüsse'}`;
const einheitText = u => {
  const t = typ(u), [a, b] = R.weite(p.zustand, u), w = a === b ? a : `${a}–${b}`;
  const kampf = t.boden || t.luft || t.see ? `Boden ${t.boden} · Luft ${t.luft}${t.see ? ` · See ${t.see}` : ''} · Weite ${w}` : 'unbewaffnet';
  if (u.in !== null) return `<b>${voll(u)}</b> · LP ${u.lp} · an Bord`;
  const z = p.schritt === 'zug' && !spielt ? plan().zustand : offen(), M = R.anBord(z, u), m = M.length ? ` (mit ${M.map(v => typ(v).name).join(', ')})` : t.plaetze > 1 && meine(u) ? ' (Deck leer)' : '', rest = meine(u) ? R.treibstoff(z, u) : null;
  return `<b>${voll(u)}</b>${u.verlassen ? ' · verlassen' : u.freund ? ' · verbündet' : ''}${u.ass ? ' · Ass' : ''}${rang(u) ? ` · ${RAENGE[rang(u)]}` : ''}${R.misstraut(p.zustand, u) ? ' · wartet ab' : R.schlaeft(p.zustand, u) ? ' · schläft' : ''}${u.wurzelt ? ' · verwurzelt' : ''}${t.taucht && meine(u) ? (R.getaucht(z, u) ? ' · getaucht' : ' · <b class="warnung">entdeckt</b>') : ''}${R.traegtKopf(z, u) ? ' · <b>trägt den Sprengkopf</b>' : ''}${u.schock ? ` · <b class="warnung">Moralschock −${R.SCHOCK.abzug} %</b>` : ''}${m} · LP ${u.lp} · ${kampf} · Panzerung ${t.panzerung}${rest === null ? '' : ` · <b>Treibstoff ${rest} von ${R.TREIBSTOFF}</b>`}`;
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
  ruestungswerk: ['das Rüstungswerk', () => `Einheiten direkt daneben werden jede Runde um ${R.WERKSTATT} LP repariert.`],
  kernschmiede: ['die Kernschmiede', () => 'Geborgene Wracks bringen doppelt so viel Material.'],
  mutterbaum: ['den Mutterbaum', () => `Pflanzen im Umkreis von ${R.NACHTWACHE} Feldern schlafen nachts nicht.`],
};
const rundenBis = n => (n <= 0 ? 'in dieser Runde' : n === 1 ? 'in einer Runde' : `in ${n} Runden`);
const baustellen = z => z.gebaeude.filter(g => g.bau);
/** Laufende Bauten von Sondereinheiten. Beide Seiten wissen davon, der Gegner soll noch etwas tun können. */
const bauwarnung = (z, s) => baustellen(z).map(g => { const wann = `fertig ${rundenBis(g.bau.fertig - z.runde)} (Runde ${g.bau.fertig})`, name = D.einheiten[g.bau.typ].name;
  return g.seite === s ? `<br>Im Bau: <b>${name}</b>, ${wann}. Halte ${SONDER[g.art][0]}.` : `<br><b class="warnung">⚠ ${SEITE[g.seite].name} bauen einen ${name}, ${wann}.</b> Nimm vorher ${SONDER[g.art][0]} ein, dann ist ihr Material verloren.`; }).join('');
/** Beschreibt ein Sondergebäude für den Besitzer und für alle anderen. */
function sonderText(z, g) {
  const q = R.sonderbau(z, g), fuer = PARTEI[R.SONDERBAU[g.art]], typ = Object.values(D.einheiten).find(t => t.sonder === g.art).name;
  const wem = g.seite ? (g.seite === amZug() ? 'Gehört dir.' : `Gehört den ${SEITE[g.seite].name}.`) : 'Gehört niemandem.';
  const was = g.seite && !q ? `Für ${g.seite === amZug() ? 'dich' : 'sie'} nur eine Fabrik: Allein ${fuer} können es nutzen.` : `${SONDER[g.art][1]()} ${fuer} bauen hier den ${typ}, wenn sie das Gebäude ${R.HALTEN} Runden am Stück gehalten haben.`;
  return `${wem} ${was}${g.bau ? bauwarnung({ ...z, gebaeude: [g] }, amZug()) : ''}`;
}
const flieger = (z, L = z.einheiten) => L.filter(u => meine(u) && u.in === null && R.treibstoff(z, u) !== null);
/** Kommt ein Flieger von (x, y) aus im nächsten Zug noch über Land oder auf einen eigenen Träger, wenn der dort bleibt? */
const rettung = (z, u, x, y) => { const weit = typ(u).bewegung; for (let b = 0; b < z.hoehe; b++) for (let a = 0; a < z.breite; a++) if (abstand(x, y, a, b) <= weit && !R.ueberMeer(z, a, b)) return true; return z.einheiten.some(v => v.seite === u.seite && typ(v).traegt === 'flieger' && R.anBord(z, v).length < typ(v).plaetze && abstand(x, y, v.x, v.y) <= weit); };
/** Warnung vor dem Zug: Was macht der Treibstoff, wenn der Flieger diese Runde auf (x, y) beendet? */
function treibstoffText(z, u, x, y) {
  const n = R.treibstoffNach(z, u, x, y); if (n === null || !R.ueberMeer(z, x, y)) return '';
  if (n < 0) return '<br><b class="warnung">⚠ Tank leer: Endet die Runde hier, stürzt er ab. Er muss über Land, flaches Wasser oder auf einen Träger.</b>';
  const weg = rettung(z, u, x, y) ? '' : ' Von hier erreicht er in einem Zug weder Land noch Träger.';
  return n === 0 ? `<br><b class="warnung">⚠ Treibstoff danach 0: Nächste Runde muss er landen.${weg}</b>` : `<br>Treibstoff danach: ${n} von ${R.TREIBSTOFF}.${weg}`;
}
// Pionierarbeit statt einer Fahrt: { id, art } für die gewählte Einheit
let werk = null;
const arbeit = id => werk?.id === id;
const WERK = { legen: ['Mine legen', 'Legt hier eine Mine. Der Gegner sieht sie nicht.'], sperren: ['Sperre bauen', 'Baut hier eine Panzersperre. Räder und Ketten kommen nicht mehr durch, auch deine nicht.'], raeumen: ['Räumen', 'Räumt dieses Feld frei.'] };
/** Wohin die gewählte Einheit kann: fahren, einsteigen oder aus dem Fahrzeug aussteigen. */
const zielfelder = (z, u) => (arbeit(u.id) ? R.pionierarbeit(z, u.id).filter(f => f.art === werk.art).map(f => ({ ...f, kosten: 0, einsteigen: null, weg: [[u.x, u.y], [f.x, f.y]] })) : u.in === null ? R.erreichbar(z, u.id) : R.aussteigen(z, u.id).map(f => ({ ...f, kosten: 0, einsteigen: null, weg: [[u.x, u.y], [f.x, f.y]] })));
// Satelliteneinsatz in Arbeit: { p, einsatz, x?, y?, id? }. Gilt nur für die Phase, in der er begonnen wurde.
let sat = null;
const satWahl = () => (sat && sat.p === p && p.schritt === 'zug' ? sat : null);
const satBefehl = () => (p.schritt === 'zug' ? p.zuege.find(b => b.art === 'satellit') : null);
const SAT = {
  orbital: ['Weltraumwaffe', w => `Nur einmal. ${WAFFEN[w].wahl} Trifft am Ende deines nächsten Zuges, auch deine Einheiten. Minen und Sperren sind dann weg. Alle sehen vorher, wo es einschlägt.`],
  aufklaerung: ['Aufklärung', () => `Deckt ein Gebiet auf, ${R.SATELLIT.radius} Felder um den Punkt, auch Minen und Wald. Gilt ab dem Ende des Kampfes für deine nächste Zielwahl und deinen nächsten Zug.`, '#8fe0ff'],
  stoerung: ['Störsignal', () => `Gegner im Gebiet sehen nur noch ein Feld weit, ${R.SATELLIT.radius} Felder um den Punkt. Der Gegner bemerkt die Störung.`, '#d890e0'],
  kapsel: ['Reparaturkapsel', () => `Bis zu ${R.SATELLIT.heilt} LP für eine Einheit am Boden, nach dem Kampf. Fällt sie vorher, ist die Kapsel verloren.`, GRUEN],
  material: ['Materialkapsel', () => `${R.SATELLIT.material} Material, nach dem Kampf.`],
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
  const s = amZug(), z = plan().zustand, ab = R.satellitAb(z, s), da = satBefehl(), L = da ? null : R.einsaetze(z), schluss = knopf('Zurück zur Karte', () => { zu(); zeichne(); }, { haupt: true });
  const pause = R.satellitPause(p.zustand, R.ziehende(p.zustand));
  const text = da ? `Befohlen: <b>${satName(da)}</b>. Danach sind die Satelliten ${pause} Runden lang nicht bereit.` : L ? `Ein Einsatz, danach sind die Satelliten ${pause} Runden lang nicht bereit.` : `Wieder bereit in <b>Runde ${ab}</b>. Verlierst du das Kontrollzentrum, sind auch die Satelliten weg.`;
  blatt(`<h2>Satelliten</h2><p>${text}</p>${(!L && !da) || z.beginn !== 'wechsel' || z.phase !== 1 ? '' : '<p>Du beginnst diese Runde. Aufklärung und Störsignal wirken deshalb beim nächsten Kampf, setzen einen Kampf aus und wirken dann noch einmal.</p>'}<div id="einsaetze" class="karten"></div>`, [...(da ? [knopf('Doch nicht', () => { p.zuege = p.zuege.filter(b => b !== da); ton('befehl'); sichere(); zu(); zeichne(); })] : []), schluss], { durch: true, seite: s });
  if (L) for (const n of ['orbital', 'aufklaerung', 'stoerung', 'kapsel', 'material']) {
    if (n === 'orbital' && !L.orbital) continue;
    const geht = n === 'kapsel' ? L.kapsel.length : L[n]; if (n === 'stoerung' && !z.nebel) continue;
    const b = knopf('', () => { wahl = ziel = fremd = werk = null; sat = { p, einsatz: n }; zu(); if (n === 'material') satBestaetige(); else { ton('tipp'); zeichne(); } }, { aus: !geht });
    b.innerHTML = `<b>${satName({ einsatz: n })}</b><br><span>${geht ? SAT[n][1](satWaffe(z)) : 'Keine deiner Bodeneinheiten ist beschädigt.'}</span>`; $('einsaetze').append(b);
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
const zuege = n => (n === 1 ? 'nur noch dieser Zug' : `noch ${n} Züge`);
const laeuftZuender = z => (z.sprengkopf && z.sprengkopf.rest !== null && !z.sprengkopf.gezuendet ? z.sprengkopf : null);
/** Der Zünder der Maschinen läuft im eigenen Lager oder ist schon abgelaufen: Dann gibt es kein Zurück mehr. */
const unumkehrbar = e => e?.kampagne?.mission === SPRENGKOPF && (e.zustand.grund === 'lager' || (!e.zustand.sieger && laeuftZuender(e.zustand)?.seite === 'B'));
/** Eigene Einheiten, die bei der Zündung im Umkreis stünden. */
const gefaehrdet = z => (laeuftZuender(z) ? z.einheiten.filter(u => meine(u) && R.imZuender(z, u.x, u.y)) : []);
/** Wo der Sprengkopf ist und was man mit ihm tun kann. */
function kopfText(z) {
  const q = z.sprengkopf, s = amZug(), n = R.SPRENGKOPF, t = !q.verborgen && q.traeger !== null ? R.einheit(z, q.traeger) : null;
  if (q.rest !== null) return q.seite === s ? `Der Zünder läuft: <b>${zuege(q.rest)}</b>. Alles im Umkreis von ${n.radius} Feldern geht mit, auch deine Einheiten. Halte Trupps der Maschinen fern, sie können ihn entschärfen.` : `<b class="warnung">Die Maschinen haben ihn scharf gemacht: ${zuege(q.rest)}.</b> Stell einen Trupp, der Gebäude einnehmen kann, oder einen Pioniertrupp direkt daneben und tippe auf „Entschärfen“.`;
  if (q.verborgen) return q.x === null || q.x === undefined ? 'Niemand von uns weiß, wo er ist.' : `Hier haben wir ihn zuletzt gesehen.${q.weg ? ' Jetzt ist er nicht mehr da.' : ' Ob er noch da liegt, sieht gerade niemand.'}`;
  if (t) return t.seite === s ? `${voll(t)} trägt ihn und fährt nur halb so weit. ${R.zuendplatz(z, s, q.x, q.y) ? 'Nah genug an der Festung: absetzen, dann kann ein Pioniertrupp ihn scharf machen.' : `Er muss auf höchstens ${n.radius} Felder an die Festung heran.`}` : `<b class="warnung">Die Maschinen haben ihn: ${typ(t).name}.</b> Wird der Träger zerstört, bleibt er liegen. Hochgehen kann er davon nicht.`;
  if (q.stand > 0) return q.seite === s ? `Halb scharf. Ein Pioniertrupp daneben braucht noch ${n.arbeit - q.stand === 1 ? 'eine Runde' : `${n.arbeit - q.stand} Runden`}.` : '<b class="warnung">Die Maschinen machen ihn gerade scharf.</b> Ein Trupp direkt daneben kann das rückgängig machen.';
  return R.zuendplatz(z, s, q.x, q.y) ? `Nah genug an der Festung. Ein Pioniertrupp direkt daneben macht ihn in ${n.arbeit} Runden scharf.` : 'Ein leeres Depotfahrzeug direkt daneben kann ihn aufnehmen. Beschuss zündet ihn nicht.';
}
/** Zusatz für eine gewählte Einheit, wenn sie mit dem Sprengkopf etwas anfangen kann. hin ist das gewählte Zielfeld. */
function kopfHinweis(z, u, hin) {
  const q = z.sprengkopf, s = u.seite, bei = (a, b) => abstand(a.x, a.y, b.x, b.y) <= 1; if (!q || q.gezuendet || u.in !== null) return '';
  const L = [], ort = hin ?? u;
  if (R.traegtKopf(z, u)) L.push(R.zuendplatz(z, s, ort.x, ort.y) ? '<b>Von hier reicht die Zündung bis zur Festung.</b>' : `Bis zur Festung sind es von hier ${abstand(ort.x, ort.y, R.sprengziel(z, s).x, R.sprengziel(z, s).y)} Felder, höchstens ${R.SPRENGKOPF.radius} dürfen es sein.`);
  else if (!q.verborgen && q.traeger === null && (typ(u).schleppt || typ(u).schaerft || (q.seite !== s && q.stand > 0 && typ(u).einnehmen))) {
    if (!bei(ort, q)) { if (hin === null && q.rest === null && typ(u).schleppt) L.push('Kann den Sprengkopf aufnehmen, wenn es leer direkt daneben steht.'); else if (hin === null && q.stand > 0 && q.seite !== s) L.push('Kann den Zünder entschärfen, wenn sie direkt daneben steht.'); }
    else if (typ(u).schleppt && q.rest === null && R.anBord(z, u).length) L.push('Zum Aufnehmen muss es leer sein.');
    else if (typ(u).schaerft && !typ(u).schleppt && q.rest === null && !R.zuendplatz(z, s, q.x, q.y)) L.push('Hier hat Scharfmachen keinen Sinn: Die Festung ist zu weit weg.');
  }
  if (R.imZuender(z, ort.x, ort.y)) L.push(`<b class="warnung">⚠ Im Umkreis der Zündung, ${zuege(q.rest)}.</b>`);
  return L.length ? `<br>${L.join(' ')}` : '';
}
/** Knöpfe am Sprengkopf. Jeder ist der ganze Befehl dieser Einheit für diese Phase. */
const kopfKnoepfe = (z, u) => [['aufnehmen', 'Aufnehmen', R.kannAufnehmen], ['absetzen', 'Absetzen', R.kannAbsetzen], ['schaerfen', `Scharf machen (${z.sprengkopf.seite === u.seite ? z.sprengkopf.stand : 0}/${R.SPRENGKOPF.arbeit})`, R.kannSchaerfen], ['entschaerfen', 'Entschärfen', R.kannEntschaerfen]].filter(([, , geht]) => geht(z, u.id)).map(([art, text]) => knopf(text, () => {
  p.zuege.push({ art, id: u.id }); wahl = ziel = fremd = werk = null; ton('befehl'); sichere(); zeichne();
}, { aus: p.zuege.some(b => b.art === art && ['schaerfen', 'entschaerfen'].includes(art)) }));
/** Die Erfahrensten beim Namen, den Rest als Zahl. Eine lange Liste liest niemand. */
const wenige = L => { const N = [...L].sort((a, b) => rang(b) - rang(a)), n = N.length > 5 ? 4 : 5; return N.slice(0, n).map(voll).join(', ') + (N.length > n ? ` und ${N.length - n} weitere` : ''); };
const kopfwarnung = z => { const L = gefaehrdet(z), q = laeuftZuender(z); return L.length ? `<br><b class="warnung">⚠ ${L.length === 1 ? 'Im Umkreis der Zündung steht' : 'Im Umkreis der Zündung stehen'} ${wenige(L)}. ${zuege(q.rest).replace(/^./, c => c.toUpperCase())}.</b>` : ''; };

function kopf(z, text, seite) {
  const zuender = laeuftZuender(z) ? `Zünder ${z.sprengkopf.rest} · ` : '', beginnt = z.beginn === 'wechsel' ? SEITE[R.erste(z)] : null;
  const ziele = [z.ziel?.anzahl && `${z.ziel.art === 'flut' ? 'Flut' : '★'} ${R.amZiel(z)}/${z.ziel.anzahl}`, z.ziel?.retten && `${R.schiffsziel(z) ? '⚓' : '♥'} ${R.gerettet(z)}/${z.ziel.retten}`, p.zustand.wellen?.some(w => w.linie) && `Türme ${R.linie(p.zustand)}`].filter(Boolean), runde = `${z.runde}${z.ziel ? `/${z.ziel.runde}` : ''}`;
  const dazu = ziele.map(t => ` · ${t}`).join(''), material = z.gebaeude.some(g => g.art === 'fabrik') && seite ? (p.schritt === 'zug' && !spielt ? plan().frei : z.material[seite]) : null;
  $('kopf').hidden = false; $('kopf').classList.remove('auf'); $('kopf').style.setProperty('--seite', seite ? `var(--${seite})` : 'var(--akzent)');
  $('runde').innerHTML = `<span class="lang">${zuender}Runde ${runde}${beginnt ? ` · ${beginnt.zeichen} beginnt` : ''}${dazu}</span><span class="kurz">${seite ? `<i>${SEITE[seite].zeichen}</i> ` : ''}${zuender}${zuender || dazu ? 'R' : 'Runde'} ${runde}${dazu}</span>`;
  $('tage').innerHTML = tageHtml(z.runde); $('material').textContent = material === null ? '' : `${material} M`; $('lage').textContent = text;
  const zeilen = [text, `${zuender}Runde ${z.runde}${z.ziel ? ` von ${z.ziel.runde}` : ''} · ${tagesstand(z.runde)}`, beginnt && `Diese Runde beginnt: ${beginnt.zeichen} ${beginnt.name}`, ziele.length && `Ziel: ${ziele.join(' · ')}`, material !== null && `Material: ${material}`].filter(Boolean);
  $('genau').replaceChildren(...[...zeilen, ''].map((t, i) => { const d = document.createElement('div'); d.textContent = t; if (i === zeilen.length) d.id = 'tempo'; return d; }));
}
/** Leiste mit den Schritten des Spielers, der das Gerät gerade hält. Wer die Runde beginnt, bewegt zuerst. */
function schritte(z, jetzt) {
  if (p.bot || p.fern) {
    const selbst = s => (p.fern ? s === p.fern.seite : s !== p.bot.seite), ich = selbst(R.ziehende(z)), Z = [['zug', 'Bewegen'], ['k1', 'Kampf']], G = [['angriff', 'Angreifen'], ['k2', 'Kampf']], B = z.beginn !== 'wechsel' || selbst(R.erste(z)) ? [...Z, ...G] : [...G, ...Z], j = B.findIndex(a => a[0] === (jetzt === 'kampf' ? (ich ? 'k1' : 'k2') : jetzt)); $('schritte').hidden = false;
    $('schritte').innerHTML = B.map(([, t], i) => `<span class="${i === j ? 'jetzt' : i < j ? 'fertig' : ''}">${i + 1} ${t}</span>`).join(''); return;
  }
  const W = z.beginn === 'wechsel', G = [['angriff', 'Angreifen'], ['kampf', 'Kampf']], L = z.phase === 1 && jetzt === 'zug' && (W || z.runde === 1) ? [['zug', 'Bewegen']] : W && z.phase === 2 && jetzt !== 'zug' ? G : [...G, ['zug', 'Bewegen']];
  const i = L.findIndex(a => a[0] === jetzt); $('schritte').hidden = false;
  $('schritte').innerHTML = [...L, ['weiter', 'Weitergeben']].map(([, t], j) => `<span class="${j === i ? 'jetzt' : j < i ? 'fertig' : ''}">${j + 1} ${t}</span>`).join('');
}
/** Text der Fußleiste, die Knöpfe daneben bleiben stehen */
function hinweis(html) {
  const auf = $('info').querySelector('.kurz') && $('fuss').classList.contains('auf'); for (const e of $('info').querySelectorAll(':scope>.kurz,:scope>.text')) e.remove();
  $('info').insertAdjacentHTML('beforeend', hinweisHtml(html)); const k = $('info').querySelector('.kurz');
  $('fuss').classList.toggle('mehr', auf || [k, ...k.children].some(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)); // misst nur, wo .kurz zu sehen ist
}
const fuss = (html, knoepfe, u = null, klein = []) => {
  if (u) klein = [...klein, knopf('Details', () => details(u.typ, { u }))];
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
    for (const m of u.in === null ? R.anBord(z, u) : []) if (!q.bewegt.includes(m.id) && R.aussteigen(z, m.id).length) k.push(knopf(typ(u).traegt === 'flieger' ? `Start: ${typ(m).name} (${m.lp} LP)` : R.schwimmt(u) ? 'An Land setzen' : 'Aussteigen', () => { wahl = m.id; ziel = null; zeichne(); }));
    const g = u.in === null && R.gebaeudeAuf(z, u.x, u.y);
    if (g && g.art === 'damm' && g.seite === s && typ(u).einnehmen && !q.bewegt.includes(u.id)) k.push(knopf(`Damm sprengen (${R.amZiel(z)}/${z.ziel.anzahl})`, () => sprengblatt(z, u), { aus: !R.kannZuenden(z, u.id) }));
    if (z.sprengkopf && !q.bewegt.includes(u.id)) k.push(...kopfKnoepfe(z, u));
    if (typ(u).wurzelt && !u.wurzelt && !q.bewegt.includes(u.id)) k.push(knopf('Einwurzeln', () => wurzelblatt(z, u), { aus: !R.kannWurzeln(z, u.id) }));
    if (typ(u).pionier && z.ausbau && !q.bewegt.includes(u.id)) {
      const L = R.pionierarbeit(z, u.id);
      for (const art of ['legen', 'sperren', 'raeumen']) if (L.some(f => f.art === art)) k.push(knopf(arbeit(u.id) && werk.art === art ? 'Doch fahren' : `${WERK[art][0]} (${R.STELLUNG} M)`, () => { werk = arbeit(u.id) && werk.art === art ? null : { id: u.id, art }; ziel = null; zeichne(); }, { aus: q.frei < R.STELLUNG }));
    }
    if (eigeneFabrik(z, u.x, u.y)) k.push(knopf(BAU[R.gebaeudeAuf(z, u.x, u.y).art], () => fabrikblatt(u.x, u.y)));
    return k;
  };
  if (zugPhase) for (const b of q.bau) gruppenBau.push(b);
  const u = wahl && R.einheit(z, wahl), f = fremd && R.einheit(z, fremd), gruppen = [{ felder: gruppenBau, farbe: GOLD, staerke: .75 }], linien = [];
  const zurueck = knopf('Zurück', nimmZurueck, { aus: !wahl && !fremd && !(zugPhase ? p.zuege.length : p.angriffe.length) });
  const ende = knopf(zugPhase ? 'Zug beenden' : 'Angriff beenden', beende, { haupt: !u, kurz: 'Beenden' });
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
    fuss(`<b>${name}</b><br>${v ? `${voll(v)}: ${v.lp} LP, nach der Kapsel ${Math.min(100, v.lp + R.SATELLIT.heilt)}, falls sie im Kampf nichts abbekommt.` : fertig ? (linie ? 'Alles auf der Linie wird getroffen. Tippe woandershin, um sie zu drehen.' : was(satWaffe(z))) : kapsel ? 'Tippe eine grün leuchtende Einheit an.' : w.x !== undefined ? 'Jetzt die Richtung: Tippe ein Feld neben dem Ziel an.' : `Tippe auf die Mitte ${linie ? 'der Linie' : 'des Gebiets'}.`}`, [zurueck, ...(linie && w.x !== undefined ? [knopf('Drehen', () => { w.richtung = ((w.richtung ?? -1) + 1) % 3; ton('tipp'); zeichne(); })] : []), knopf('Bestätigen', satBestaetige, { haupt: true, aus: !fertig })]);
    zurueck.disabled = false;
  } else if (f?.freund) {
    gruppen.push({ felder: [f], farbe: GRUEN }, { felder: schussfelder(f), farbe: GRUEN, staerke: .15 });
    fuss(`${einheitText(f)}<br>${f.verlassen ? 'Niemand ist an Bord. Stell einen Kundschafter- oder Sturmtrupp auf das Land direkt daneben, dann gehört das Schiff dir.' : 'Entscheidet selbst. Ihr Befehl für diese Phase steht schon fest.'}`, [zurueck, ende], f);
  } else if (f) {
    gruppen.push({ felder: [f], farbe: ROT });
    if (zugPhase) gruppen.push({ felder: schussfelder(f), farbe: ROT, staerke: .22 }); else gruppen.push({ felder: R.erreichbar(z, f.id), farbe: '#e8e0d0', staerke: .2 });
    fuss(`${einheitText(f)}<br>${zugPhase ? 'Rot: So weit schießt diese Einheit.' : 'Hell: Dorthin kann sie in dieser Phase fahren.'}`, [zurueck, ende], f);
  } else if (u && zugPhase) {
    gruppen.push({ felder: [u], farbe: HELL });
    if (q.bewegt.includes(u.id)) fuss(`${einheitText(u)}<br>Hat ihren Befehl schon.${kopfHinweis(z, u, null)}`, [zurueck, ende], u, extra(u));
    else {
      const L = zielfelder(z, u); const tod = e => !arbeit(u.id) && e.einsteigen === null && R.treibstoffNach(z, u, e.x, e.y) < 0 && R.ueberMeer(z, e.x, e.y); gruppen.push({ felder: L.filter(e => e.einsteigen === null && !tod(e)), farbe: arbeit(u.id) ? GOLD : BLAU, staerke: arbeit(u.id) ? .4 : .24 }, { felder: L.filter(tod), farbe: ROT, staerke: .3 }, { felder: L.filter(e => e.einsteigen !== null), farbe: GRUEN, staerke: .5 });
      const e = ziel && L.find(a => a.x === ziel.x && a.y === ziel.y);
      if (e) { gruppen.push({ felder: [e], farbe: HELL, staerke: .5 }); linien.push({ punkte: e.weg, farbe: HELL }); }
      const land = e && R.gelaendeAuf(z, e.x, e.y);
      const bau = e && R.gebaeudeAuf(z, e.x, e.y), nimmt = bau && bau.seite !== s && typ(u).einnehmen && e.einsteigen === null;
      const hinweis = arbeit(u.id) ? (e ? `${WERK[werk.art][1]} Kostet ${R.STELLUNG} Material, die Einheit bleibt dafür stehen.` : `<b>${WERK[werk.art][0]}:</b> goldenes Nachbarfeld antippen.`) : e?.einsteigen ? einsteigText(z, R.einheit(z, e.einsteigen)) : nimmt ? `Nimmt ${BAU[bau.art]} ein, wenn die Einheit den Angriff übersteht.` : bau?.art === 'bunker' ? `Bunker: Deckung ${land.deckung} %, stärkeres Feuer, ein Feld mehr Reichweite.` : u.in !== null ? (R.fliegt(u) ? (e ? `Startet hierhin: ${land.name}` : 'Startet vom Deck: Leuchtendes Feld antippen.') : e ? `Steigt hier aus: ${land.name}, Deckung ${land.deckung} %` : 'Blaues Feld zum Aussteigen antippen.') : e ? `Ziel: ${land.name}, Deckung ${land.deckung} %, Weg ${e.kosten} von ${typ(u).bewegung}` : typ(u).artillerie ? 'Feld antippen. Wer fährt, schießt im nächsten Angriff nicht.' : L.some(a => a.einsteigen !== null) ? 'Blaues Feld antippen, oder das grüne zum Einsteigen.' : 'Leuchtendes Feld antippen.';
      const tank = e ? (e.einsteigen ? '' : treibstoffText(z, u, e.x, e.y)) : u.in === null ? treibstoffText(z, u, u.x, u.y).replace('Treibstoff danach', 'Bleibt er hier, Treibstoff danach') : '';
      const fracht = !e && typ(u).traegt === 'boden' && R.anBord(z, u).length && !R.liegtAn(z, u.x, u.y) ? '<br>An Land setzen geht nur an Strand oder Hafen, auch vom flachen Wasser daneben.' : '';
      fuss(`${einheitText(u)}<br>${hinweis}${tank}${fracht}${e || arbeit(u.id) ? '' : bordHinweis(z, u, L)}${kopfHinweis(z, u, e && e.einsteigen === null ? e : null)}`, [zurueck, knopf('Bestätigen', bestaetige, { haupt: true, aus: !e })], u, extra(u));
    }
  } else if (u) {
    gruppen.push({ felder: [u], farbe: HELL });
    const b = befehlVon(u.id), B = befehleVon(u.id), L = R.ziele(z, u.id), hin = ziel ?? b?.ziel ?? null, e = L.find(a => a.id === hin), mehr = salve(u) > 1;
    gruppen.push({ felder: schussfelder(u), farbe: ROT, staerke: .12 }, { felder: L.map(a => R.einheit(z, a.id)), farbe: ROT, staerke: .5 });
    if (e) { const v = R.einheit(z, e.id); linien.push({ punkte: [[u.x, u.y], [v.x, v.y]], farbe: ROT, hoch: .9 }); }
    if (!R.feuerbereit(u, z)) fuss(`${einheitText(u)}<br>${R.bewaffnet(u) ? 'Ist gefahren und kann jetzt nicht schießen.' : 'Hat keine Waffen.'}`, [zurueck, ende], u);
    else {
      const neu = ziel !== null, still = b?.ziel === null;
      const doppel = mehr && B.length && !neu ? `Befehl: ${B.map(a => `${typ(R.einheit(z, a.ziel)).name} −${L.find(c => c.id === a.ziel)?.schaden ?? 0} LP`).join(' und ')}. ${B.length < salve(u) ? (L.length > B.length ? 'Tippe ein zweites Ziel an.' : 'Der zweite Turm lauert.') : ''}` : mehr && e && B.some(a => a.ziel === e.id) ? 'Noch einmal antippen nimmt dieses Ziel zurück.' : '';
      const hinweis = doppel ? doppel : e ? `${neu ? 'Ziel' : 'Befehl'}: ${typ(R.einheit(z, e.id)).name}, −${e.schaden} LP, wenn das Ziel stehen bleibt` : still ? 'Hält das Feuer.' : R.lauert(u, z) ? `Lauert: schießt mit halber Kraft auf Gegner, die in Reichweite kommen.${R.getaucht(z, u) ? ' Ein Schuss verrät dein Boot, „Feuer einstellen“ hält es verborgen.' : ''}${L.length ? (mehr ? ' Oder zwei Ziele antippen.' : ' Oder Ziel antippen.') : ''}` : L.length ? 'Ziel antippen.' : 'Kein Ziel in Reichweite.';
      const k = [zurueck];
      if (neu) k.push(knopf('Bestätigen', bestaetige, { haupt: true }));
      else { if (R.lauert(u, z)) k.push(knopf(still ? 'Lauern' : 'Feuer einstellen', () => { setzeAngriff(u.id, still ? undefined : null); }, still ? {} : { kurz: 'Nicht feuern' })); k.push(ende); }
      fuss(`${einheitText(u)}<br>${hinweis}`, k, u);
    }
  } else {
    const L = ohneBefehl(z, q); gruppen.push({ felder: L, farbe: HELL, staerke: .35 });
    const k = [zurueck, ...(L.length ? [knopf('Nächste Einheit', () => { wahl = L[0].id; ansicht.blicke(L[0].x, L[0].y); zeichne(); }, { haupt: true, kurz: 'Nächste' })] : []), knopf(p.fern ? 'Fertig, Plan abschicken' : zugPhase && !p.bot ? 'Fertig, weitergeben' : 'Fertig, Kampf zeigen', beende, { haupt: !L.length, kurz: 'Fertig' })];
    // Fabriken, die noch bauen können: hineinspringen statt suchen
    const frei = zugPhase ? z.gebaeude.filter(g => eigeneFabrik(z, g.x, g.y) && !q.bau.some(b => b.x === g.x && b.y === g.y) && !g.bau && q.frei >= Math.min(...R.baubar(s, z, g.art).map(t => D.einheiten[t].kosten))) : [];
    const reif = g => { const b = R.sonderbau(z, g); return Number(Boolean(b && !b.grund && D.einheiten[b.typ].kosten <= q.frei)); }; frei.sort((a, b) => reif(b) - reif(a)); // bereites Sondergebäude zuerst
    const bauen = frei.length, durst = zugPhase ? flieger(z).filter(v => R.treibstoffNach(z, v) < 0) : [];
    const text = zugPhase
      ? L.length ? `<b>Bewege deine Einheiten</b><br>${L.length === 1 ? 'Eine leuchtet noch' : `${L.length} leuchten noch`}. Antippen, dann ein blaues Feld wählen.` : `<b>Alle Einheiten sind verplant</b><br>Tippe auf „Fertig“${p.bot ? ', dann läuft der Kampf ab' : ' und gib das Gerät weiter'}.`
      : L.length ? `<b>Wähle Ziele für deine Einheiten</b><br>${L.length === 1 ? 'Eine leuchtet und hat' : `${L.length} leuchten und haben`} Gegner in Reichweite. Die ${SEITE[R.ziehende(z)].name} könnten aber wegfahren.` : p.angriffe.length ? '<b>Alle Ziele sind gewählt</b><br>Tippe auf „Fertig“, dann läuft der Kampf ab.' : '<b>Noch kein Gegner in Reichweite</b><br>Du musst nichts tun: Deine Einheiten (◉) schießen von selbst, wenn einer nahe kommt.';
    fuss(text + (durst.length ? `<br><b class="warnung">⚠ ${durst.map(v => typ(v).name).join(', ')}: Tank leer, muss diese Runde weg vom tiefen Meer.</b>` : '') + (zugPhase && q.bau.length ? `<br>Im Bau: ${q.bau.map(b => D.einheiten[b.typ].name).join(', ')}` : '') + (satBefehl() ? `<br>Satelliten: ${satName(satBefehl())}` : '') + bauwarnung(z, s) + (Q && !Q.gezuendet ? `${Q.rest !== null && !gefaehrdet(z).length ? `<br>${kopfText(z)}` : ''}${kopfwarnung(z)}` : ''), k, null, [...(Q && !Q.gezuendet ? [knopf('Sprengkopf', () => sprengkopfblatt(z))] : []), ...(bauen ? [knopf('Bauen', () => { ansicht.blicke(frei[0].x, frei[0].y); fabrikblatt(frei[0].x, frei[0].y); })] : []), ...(zugPhase && R.satellitAb(z, s) !== null ? [knopf(R.einsaetze(z) || satBefehl() ? 'Satelliten' : `Satelliten ab Runde ${R.satellitAb(z, s)}`, satellitenblatt, { kurz: 'Satelliten' })] : [])]);
  }
  ansicht.markiere(gruppen, linien);
}

/** Alles über den Sprengkopf auf einen Blick, dazu der Umkreis zum Einblenden. */
function sprengkopfblatt(z) {
  const q = z.sprengkopf, da = q.x !== null && q.x !== undefined, L = gefaehrdet(z);
  blatt(`<h2>Sprengkopf</h2><p>${kopfText(z)}</p>${L.length ? `<p><b class="warnung">⚠ Im Umkreis: ${wenige(L)}</b></p>` : ''}<h3>Wer was kann</h3><ul><li><b>Aufnehmen und absetzen:</b> ${werKann('schleppt')}, leer und direkt daneben.</li><li><b>Scharf machen:</b> ${werKann('schaerft')}, direkt daneben, ${R.SPRENGKOPF.arbeit} Runden lang.</li><li><b>Entschärfen:</b> jeder gegnerische Trupp, der Gebäude einnimmt oder Minen räumt, direkt daneben. Er muss den Beschuss überstehen.</li></ul>`, [
    ...(da ? [knopf('Auf der Karte zeigen', () => { zu(); wahl = ziel = fremd = null; ansicht.blicke(q.x, q.y); zeichne(); }, { haupt: true }), ...(q.rest === null ? [knopf(umkreisAn ? 'Umkreis ausblenden' : 'Umkreis der Zündung zeigen', () => { umkreisAn = !umkreisAn; zu(); ansicht.blicke(q.x, q.y); zeichne(); })] : [])] : []), knopf('Weiterspielen', zu, { haupt: !da })], { durch: true, seite: amZug() });
}
const werKann = k => Object.values(D.einheiten).filter(t => t[k] && t.partei === 'menschen').map(t => t.name).join(', ');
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
    hinweis(`<b>Kontrollzentrum</b><br>${zentrum.seite === s ? 'Gehört dir. Die Satelliten steuerst du beim Bewegen.' : `${zentrum.seite ? `Gehört den ${SEITE[zentrum.seite].name}` : 'Gehört niemandem'}. Wer es einnimmt, steuert die alten Satelliten: aufklären, stören oder Kapseln abwerfen.`}`); return;
  }
  const Q = z.sprengkopf; if (!u && Q && !Q.gezuendet && Q.x === x && Q.y === y) { wahl = ziel = fremd = null; umkreisAn = Q.rest === null && !umkreisAn; ton('tipp'); zeichne(); hinweis(`<b>Sprengkopf</b><br>${kopfText(z)}${Q.rest === null ? ' Noch einmal antippen blendet den Umkreis der Zündung ein und aus.' : ''}${kopfwarnung(z)}`); return; }
  if (zentrum?.art === 'festung') { wahl = ziel = fremd = null; ton('tipp'); zeichne(); hinweis(`<b>Festung der Maschinen</b><br>Ihre Mauern halten allem stand, was wir haben, und niemand kann sie betreten. Der Sprengkopf muss höchstens ${R.SPRENGKOPF.radius} Felder davor liegen, wenn er zündet.`); return; }
  if (zentrum?.art in SONDER) { wahl = ziel = fremd = null; ton('tipp'); zeichne(); hinweis(`<b>${BAU[zentrum.art]}</b><br>${sonderText(z, zentrum)}`); return; }
  const spur = !u && blick() && p.zustand.spuren[blick()].find(q => q.x === x && q.y === y);
  if (spur) { wahl = ziel = fremd = null; ton('tipp'); zeichne(); const her = p.zustand.runde - spur.runde; hinweis(`<b>${D.einheiten[spur.typ].name}</b><br>Hier zuletzt gesehen${her ? `, vor ${her === 1 ? 'einer Runde' : her + ' Runden'}` : ', in dieser Runde'}. Wo die Einheit jetzt steht, weißt du nicht.`); return; }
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
  blatt(`<h2>Hier einwurzeln?</h2><p>${n === 1 ? 'Ein Nachbarfeld wird' : `${n} Nachbarfelder werden`} nach dem Kampf zu Wald. Pflanzen direkt daneben heilen dann doppelt.</p><p><b class="warnung">Der ${typ(u).name} bewegt sich danach nie wieder.</b> In dieser Phase bleibt er schon stehen.</p>`,
    [knopf('Einwurzeln', () => { p.zuege.push({ art: 'einwurzeln', id: u.id }); wahl = ziel = fremd = null; ton('befehl'); sichere(); zu(); zeichne(); }), knopf('Noch nicht', () => { zu(); zeichne(); }, { haupt: true })], { durch: true, seite: u.seite });
}
function bestaetige() {
  if (ziel === null || !wahl) return;
  if (p.schritt === 'angriff') return setzeAngriff(wahl, ziel);
  ton('befehl'); p.zuege.push({ art: arbeit(wahl) ? werk.art : R.einheit(plan().zustand, wahl).in === null ? 'zug' : 'aussteigen', id: wahl, x: ziel.x, y: ziel.y }); wahl = ziel = werk = null; sichere(); zeichne();
}
/** Letzte Warnung vor der Flut: Wer steht noch im Flussbett? */
function sprengblatt(z, u) {
  const nass = z.einheiten.filter(w => w.in === null && w.seite === u.seite && !R.fliegt(w) && R.inFlut(z, w.x, w.y)), bleiben = R.gerettet(z) - nass.filter(w => w.freund && typ(w).treibt).length;
  blatt(`<h2>Damm sprengen?</h2><p>Die Flut trifft <b>${R.amZiel(z)} Maschinen</b>. Der Trupp muss dafür den nächsten Angriff überstehen.</p>${nass.length ? `<p><b>Achtung, eigene Seite im Flussbett:</b> ${nass.map(w => typ(w).name).join(', ')}. Wer dort steht, ist verloren.</p>` : ''}${bleiben < (z.ziel.retten ?? 0) ? '<p><b>Damit gehen zu viele Wurzelherzen verloren, und die Mission ist gescheitert.</b></p>' : ''}`,
    [knopf('Sprengen', () => { p.zuege.push({ art: 'zuenden', id: u.id }); wahl = ziel = fremd = null; ton('befehl'); sichere(); zu(); zeichne(); }), knopf('Noch warten', () => { zu(); zeichne(); }, { haupt: true })], { durch: true, seite: u.seite });
}
/** Wie man einlädt, und warum es gerade nicht geht. L: Felder, die u erreicht. */
function bordHinweis(z, u, L) {
  if (u.in !== null) return '';
  if (typ(u).traegt && !R.anBord(z, u).length) return `<br>Leer. Zum Einladen ${typ(u).traegt === 'flieger' ? 'einen Flieger' : typ(u).traegt === 'boden' ? 'eine Bodeneinheit am Strand' : 'einen Trupp'} wählen und hierher ziehen.`;
  if (R.fliegt(u) || R.schwimmt(u) || L.some(e => e.einsteigen !== null)) return '';
  const v = z.einheiten.filter(w => w.seite === u.seite && w.in === null && typ(w).traegt === 'boden' && R.abstand(w.x, w.y, u.x, u.y) <= 2).sort((a, b) => R.abstand(a.x, a.y, u.x, u.y) - R.abstand(b.x, b.y, u.x, u.y))[0];
  if (!v) return '';
  const name = typ(v).name;
  return '<br>' + (R.anBord(z, v).length ? `${name}: schon beladen.` : R.anBord(z, u).length ? `${name}: nimmt keine beladenen Fahrzeuge mit.`
    : !R.liegtAn(z, v.x, v.y) ? `${name}: Fahr es zum Einladen auf den Strand oder ins flache Wasser direkt daneben.` : `${name}: Eingestiegen wird vom Strand aus, von einem Sandfeld direkt daneben.`);
}
const einsteigText = (z, v) => (typ(v).traegt === 'flieger' ? `Landet auf dem ${typ(v).name} (Platz ${R.anBord(z, v).length + 1} von ${typ(v).plaetze}): wird betankt und repariert, startet ab nächster Runde.` : R.schwimmt(v) ? `Geht an Bord: ${typ(v).name}. An Land geht es ab nächster Runde, an Strand oder Hafen, auch vom flachen Wasser daneben.` : `Steigt ins ${typ(v).name} ein, aussteigen geht ab nächster Runde.`);
/** Bauliste einer eigenen Fabrik. Bezahlt wird erst, wenn die Einheit erscheint. */
function fabrikblatt(x, y) {
  const s = amZug(), q = plan(), da = q.bau.find(b => b.x === x && b.y === y), frei = q.frei + (da ? D.einheiten[da.typ].kosten : 0);
  const setze = t => { p.zuege = p.zuege.filter(b => !(b.art === 'bauen' && b.x === x && b.y === y)); if (t) p.zuege.push({ art: 'bauen', x, y, typ: t }); wahl = ziel = fremd = null; ton('befehl'); sichere(); zu(); zeichne(); };
  const g = R.gebaeudeAuf(q.zustand, x, y), sonder = R.sonderbau(q.zustand, g);
  const art = g.art, steht = R.aufFeld(q.zustand, x, y), zurueck = () => { zu(); fabrikblatt(x, y); };
  if (g.bau) return blatt(`<h2>${BAU[art]}</h2><p>${sonderText(q.zustand, g)}</p><p>Solange der Bau läuft, entsteht hier nichts anderes. Zur Fertigstellung muss das Feld frei sein.</p>`, [knopf('Details', () => details(g.bau.typ, { zurueck })), knopf('Zurück zur Karte', () => { zu(); zeichne(); }, { haupt: true })], { durch: true, seite: s });
  blatt(`<h2>${BAU[art]}</h2><p>Du hast <b>${frei} Material</b>. Die Einheit steht nach dem nächsten Kampf ${art === 'hafen' ? 'im Hafen' : 'auf dem Fabrikfeld'}.</p>${art in SONDER ? `<p>${sonderText(q.zustand, g)}</p>` : ''}${sonder && q.zustand.einmalig && s === 'A' && sonder.grund !== 'gesperrt' ? `<p><b class="warnung">⚠ Nur einmal.</b> ${EINMALIG}.</p>` : ''}${steht ? `<p><b>Achtung:</b> Hier steht noch ${typ(steht).name}. Bleibt das Feld besetzt, wird nichts gebaut und nichts bezahlt.</p>` : ''}<div class="bauliste" id="bauliste"></div>`,
    [...(da ? [knopf(`${D.einheiten[da.typ].name} doch nicht bauen`, () => setze(null))] : []), knopf('Zurück zur Karte', () => { zu(); zeichne(); }, { haupt: true })], { durch: true, seite: s });
  const warum = { vorhanden: 'Es gibt immer nur eine zur gleichen Zeit', anderswo: 'Wird schon anderswo gebaut', gesperrt: 'Verloren, kommt nicht wieder', halten: `Ab Runde ${sonder?.ab}` };
  for (const n of [...(sonder ? [sonder.typ] : []), ...R.baubar(s, q.zustand, art)]) {
    const t = D.einheiten[n], sperre = n === sonder?.typ && sonder.grund, b = knopf('', () => setze(n), { aus: t.kosten > frei || Boolean(sperre) }); b.innerHTML = `<span>${n === da?.typ ? '✓ ' : ''}${t.name}${t.sonder ? ` <small>(${sperre ? warum[sperre] : `Sondereinheit, ${R.BAUZEIT} Runden Bau, sofort bezahlt`})</small>` : ''}</span><i>${t.kosten} M</i>`; if (t.sonder) b.classList.add('sonder');
    const i = knopf('?', () => details(n, { zurueck })); i.className = 'frage'; i.ariaLabel = `${t.name}: Details`; $('bauliste').append(b, i);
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
  const text = p.schritt === 'zug' ? `${n === 1 ? 'Eine Einheit bleibt' : n + ' Einheiten bleiben'} stehen.` : `${n === 1 ? 'Eine Einheit hätte' : n + ' Einheiten hätten'} ein Ziel, ${n === 1 ? 'hat' : 'haben'} aber keinen Befehl.`;
  blatt(`<h2>Wirklich beenden?</h2>${n ? `<p>${text}</p>` : ''}${durst.length ? `<p><b class="warnung">⚠ Ohne Treibstoff über tiefem Meer: ${durst.map(voll).join(', ')}. ${durst.length === 1 ? 'Er stürzt' : 'Sie stürzen'} am Ende dieser Runde ab.</b></p>` : ''}${kopfzone.length ? `<p><b class="warnung">⚠ Der Sprengkopf zündet nach diesem Zug. ${kopfzone.length === 1 ? 'Im Umkreis steht noch' : 'Im Umkreis stehen noch'}: ${wenige(kopfzone)}. Wer dort bleibt, ist verloren.</b></p>` : ''}`, [knopf('Beenden', los, { haupt: !durst.length && !kopfzone.length }), knopf('Weiter planen', zu, { haupt: durst.length + kopfzone.length > 0 })], { durch: true, seite: amZug() });
}

// ---- Übergabe und Auflösung ----
function uebergabe() {
  const z = offen(), s = R.angreifende(z);
  ansicht.markiere(); ansicht.zeige(z); ansicht.nacht(R.istNacht(z)); $('kopf').hidden = $('fuss').hidden = true;
  const kampf = !R.wieder(z) && p.letzte?.ereignisse.some(e => e.art === 'angriff');
  const los = () => { zu(); ton('dran'); p.schritt = 'angriff'; sichere(); ansicht.uebersicht(); zeichne(); };
  const k = [knopf('Ich bin dran', los, { haupt: !kampf })];
  if (p.letzte && !R.wieder(z)) k[kampf ? 'unshift' : 'push'](knopf('Erst ansehen, was zuletzt geschah', async () => { zu(); await wiederhole(); uebergabe(); }, { haupt: kampf }));
  blatt(`<h2>${SEITE[s].zeichen} ${SEITE[s].name} sind dran</h2><p>Gib das Gerät weiter. ${SEITE[R.ziehende(z)].name} haben ihre Züge verdeckt geplant.</p><p>Das machst du jetzt:</p><ol><li><b>Angreifen:</b> Wähle Ziele, falls Gegner in Reichweite sind.</li><li><b>Kampf:</b> Beide Pläne laufen ab.</li>${z.beginn === 'wechsel' && z.phase === 2 ? '' : '<li><b>Bewegen:</b> Plane deine eigenen Züge.</li>'}<li><b>Weitergeben.</b></li></ol>`, k, { seite: s });
}
/** Zu zweit am selben Gerät, wechselnder Rundenbeginn: Eben hat die eine Seite angegriffen, die neue Runde beginnt aber die andere. */
function weitergabe() {
  const s = R.ziehende(p.zustand), kampf = p.letzte?.ereignisse.some(e => e.art === 'angriff');
  ansicht.markiere(); $('kopf').hidden = $('fuss').hidden = true;
  const los = async sehen => { zu(); ton('dran'); p.schritt = 'zug'; sichere(); if (sehen) await wiederhole(); else ansicht.nacht(R.istNacht(p.zustand)); ansicht.uebersicht(); await planer(); };
  const k = [knopf('Ich bin dran', () => los(false), { haupt: !kampf })];
  if (p.letzte) k[kampf ? 'unshift' : 'push'](knopf('Erst ansehen, was zuletzt geschah', () => sicher(() => los(true)), { haupt: kampf }));
  blatt(`<h2>${SEITE[s].zeichen} ${SEITE[s].name} beginnen Runde ${p.zustand.runde}</h2><p>Gib das Gerät weiter. Der Rundenbeginn wechselt, deshalb bewegen die ${SEITE[s].name} jetzt noch einmal.</p><p>Das machst du jetzt:</p><ol><li><b>Bewegen:</b> Plane deine eigenen Züge.</li><li><b>Weitergeben.</b></li></ol>`, k, { seite: s });
}
async function loese() {
  const ich = blick(), vorher = p.zustand, { zustand, ereignisse } = R.loeseAuf(vorher, ...(p.freunde && R.ziehende(vorher) !== 'A' ? [p.zuege, alleAngriffe()] : [alleZuege(), p.angriffe]));
  // Vor der Animation speichern: Wer die Seite schliesst, kann nichts ungeschehen machen.
  p = { ...p, zustand, zuege: [], angriffe: [], freunde: null, letzte: ich ? R.wahrnehmung(vorher, zustand, ereignisse, ich) : { vorher, ereignisse }, schritt: zustand.sieger ? 'ende' : !p.bot && !p.fern && R.wieder(zustand) ? 'weitergabe' : 'zug' }; if (p.fern) fern.naechstePhase(p); sichere();
  await wiederhole(true); if (p.schritt === 'ende') { ton('sieg'); siegerblatt(); } else bericht();
}
const satSatz = (e, n) => (e.einsatz === 'orbital' ? WAFFEN[e.waffe].gemeldet : e.einsatz === 'aufklaerung' ? 'Satelliten klären ein Gebiet auf' : e.einsatz === 'stoerung' ? 'Störsignal: Im Gebiet sieht man nur noch ein Feld weit' : e.einsatz === 'material' ? `Materialkapsel: +${e.wert} Material` : e.id !== undefined ? `Reparaturkapsel für ${n(e.id)}: +${e.plus} LP` : 'Die Reparaturkapsel ist verloren, die Einheit gibt es nicht mehr');
/** Wer mit dem Fahrzeug oder Schiff untergegangen ist. */
const ladung = (e, vorher) => { if (!e.mit?.length) return ''; const L = e.mit.map(id => R.einheit(vorher, id)), schiff = R.schwimmt(R.einheit(vorher, e.id) ?? { typ: e.typ }); return schiff ? `, mit ihm ${L.every(Boolean) ? L.map(voll).join(', ') : 'alles an Bord'}` : ', samt Trupp an Bord'; };
/** In der Kampagne ist eine verlorene Sondereinheit für immer weg. Das steht im Baumenü und im Einheitenblatt, bevor es passiert. */
const EINMALIG = 'In dieser Kampagne gibt es sie nur einmal: Geht sie verloren, ist sie für immer weg, samt Erfahrung. Nur ein Neustart der Mission holt sie zurück';
const fuerImmerWeg = L => (L.length ? `<p class="ansage"><b>Für immer verloren:</b> ${L.map(n => D.einheiten[n].name).join(', ')}. Diese Sondereinheit gibt es in dieser Kampagne nicht mehr.</p>` : '');
const SONDERSATZ = {
  aufgenommen: (e, n) => `${n(e.id)} nimmt den Sprengkopf auf`,
  abgesetzt: (e, n) => (e.liegt ? 'Der Träger ist zerstört, der Sprengkopf bleibt liegen' : `${n(e.id)} setzt den Sprengkopf ab`),
  geschaerft: (e, n) => (e.rest ? `${SEITE[e.seite].zeichen} Der Sprengkopf ist scharf: Der Zünder läuft ${e.rest} Runden` : `${n(e.id)} macht den Sprengkopf scharf (${e.stand}/${R.SPRENGKOPF.arbeit})`),
  entschaerft: (e, n) => `${n(e.id)} entschärft den Zünder`,
  zuender: e => `${SEITE[e.seite].zeichen} Der Zünder läuft: noch ${e.rest === 1 ? 'eine Runde' : `${e.rest} Runden`}`,
  zuendung: e => `Der Sprengkopf zündet. Im Umkreis: ${e.menschen} von uns, ${e.maschinen} Maschinen`,
  verstrahlt: (e, n) => `${n(e.id)} im verstrahlten Land: −${e.schaden} LP`,
  baubeginn: e => `${SEITE[e.seite].zeichen} ${SEITE[e.seite].name} bauen einen ${D.einheiten[e.typ].name}, fertig in Runde ${e.fertig}`,
  bau_fertig: e => `${SEITE[e.seite].zeichen} ${D.einheiten[e.typ].name} ist fertig`,
  bau_verloren: e => `${SEITE[e.seite].zeichen} ${BAU[D.einheiten[e.typ].sonder]} verloren: Der halbfertige ${D.einheiten[e.typ].name} und sein Material sind weg`,
  eingewurzelt: e => `${SEITE[e.seite].zeichen} Der Urbaum schlägt Wurzeln: ${e.felder.length} ${e.felder.length === 1 ? 'Feld wird' : 'Felder werden'} Wald`,
  moralschock: e => `${SEITE[e.seite].zeichen} ${D.einheiten[e.typ].name} gefallen, Moralschock: ${e.ids.length ? `${e.ids.length} ${e.ids.length === 1 ? 'Einheit greift' : 'Einheiten greifen'} eine Runde lang schwächer an` : 'niemand stand nah genug'}${p.zustand.einmalig && e.seite === 'A' ? '. Für diese Kampagne ist er verloren' : ''}`,
};
function bericht() {
  const { vorher, ereignisse } = letzter(), s = p.schritt === 'weitergabe' ? amZug() : R.ziehende(p.zustand), geld = p.zustand.gebaeude.some(g => g.art === 'fabrik') ? ` Du hast ${p.zustand.material[s]} Material.` : '', n = id => { const u = R.einheit(vorher, id); return u ? `${SEITE[u.seite].zeichen} ${voll(u)}` : 'Ein ungesehener Gegner'; }, L = [];
  for (const e of ereignisse) {
    if (e.art === 'angriff') L.push(`${n(e.id)} → ${n(e.ziel)}: −${e.schaden} LP${e.gezielt ? '' : ' (gelauert)'}`);
    else if (e.art === 'zerstoert') L.push(`<b>${n(e.id)} zerstört${ladung(e, vorher)}</b>`);
    else if (e.art === 'abgestuerzt') L.push(`<b>${n(e.id)} stürzt ab: kein Treibstoff mehr</b>`);
    else if (e.art === 'eingenommen') L.push(`<b>${n(e.id)} nimmt ${BAU[R.gebaeudeAuf(vorher, e.x, e.y).art]} ein</b>`);
    else if (e.art === 'befoerdert') L.push(`<b>${n(e.id)} steigt auf: ${RAENGE[e.rang]}</b>`);
    else if (e.art === 'hinterhalt') L.push(`<b>${n(e.id)} stößt ${vorher.nebel ? 'im Nebel auf einen Gegner' : 'auf ein getauchtes Boot'} und hält an</b>`);
    else if (e.art === 'verhindert') L.push(`${n(e.id)} kommt nicht zu ihrem Befehl: Das Feld ist besetzt oder zu weit weg`);
    else if (e.art === 'mine') L.push(`<b>${n(e.id)} gerät auf eine Mine: −${e.schaden} LP</b>`);
    else if (e.art === 'vermint') L.push(`${n(e.id)} legt eine Mine`);
    else if (e.art === 'gesperrt') L.push(`${n(e.id)} baut eine Panzersperre`);
    else if (e.art === 'geraeumt') L.push(`${n(e.id)} räumt eine ${e.sperre ? 'Panzersperre' : 'Mine'}`);
    else if (e.art === 'satellit') L.push(`${e.einsatz === 'stoerung' && e.seite !== augen() ? '<b>' : ''}${SEITE[e.seite].zeichen} ${satSatz(e, n)}${e.einsatz === 'stoerung' && e.seite !== augen() ? '</b>' : ''}`);
    else if (e.art === 'entkommen') L.push(`<b>${n(e.id)} ist schwer getroffen und entkommt</b>`);
    else if (e.art === 'gewachsen') L.push(`${n(e.id)} wächst: ${RAENGE[e.rang]}`);
    else if (e.art === 'getrieben') L.push(`${SEITE[e.seite ?? 'B'].zeichen} Neuer Trieb: ${D.einheiten[e.typ].name}`);
    else if (e.art === 'verstaerkung') L.push(`<b>${SEITE[e.seite].zeichen} Verstärkung trifft ein: ${e.einheiten.length} Einheiten</b>`);
    else if (e.art === 'bemannt') L.push(`<b>${D.einheiten[e.typ].name} bemannt</b>: Das Schiff gehört jetzt dir`);
    else if (e.art === 'uebergelaufen') L.push(`<b>${n(e.id)} läuft zu ${e.seite === augen() ? 'uns' : 'den Menschen'} über</b>`);
    else if (e.art === 'fund') L.push(`<b>${n(e.id)} sichert einen Fund</b>`);
    else if (e.art === 'einschlag') L.push(`<b>${WAFFEN[e.waffe].name}: ${e.treffer.length ? `${e.treffer.length} ${e.treffer.length === 1 ? 'Einheit' : 'Einheiten'} getroffen` : 'niemand getroffen'}${e.bunker ? `, ${e.bunker.length === 1 ? 'ein Bunker' : `${e.bunker.length} Bunker`} zerstört` : ''}</b>`);
    else if (e.art === 'flut') L.push(`<b>Der Damm bricht: ${e.maschinen} Maschinen fortgespült</b>`);
    else if (e.art === 'geborgen') L.push(`${n(e.id)} birgt ${e.wert} Material`);
    else if (e.art === 'gebaut') L.push(`${SEITE[R.ziehende(vorher)].zeichen} ${D.einheiten[e.typ].name} gebaut`);
    else if (e.art in SONDERSATZ) L.push(`<b>${SONDERSATZ[e.art](e, n)}</b>`);
    else if (e.art === 'bau_blockiert' && R.gebaeudeAuf(vorher, e.x, e.y)?.bau) L.push(`<b>${BAU[R.gebaeudeAuf(vorher, e.x, e.y).art]} besetzt: Der ${D.einheiten[R.gebaeudeAuf(vorher, e.x, e.y).bau.typ].name} ist fertig und wartet auf das freie Feld</b>`);
    else if (e.art === 'bau_blockiert') L.push((R.gebaeudeAuf(vorher, e.x, e.y)?.art === 'hafen' ? 'Hafen' : 'Fabrikfeld') + ' besetzt: nichts gebaut, nichts bezahlt');
    else if (e.art === 'repariert') L.push(`${n(e.id)} ${e.auf === undefined ? 'repariert' : 'an Deck repariert'}: +${e.plus} LP`);
    else if (e.art === 'verseucht') L.push(`${n(e.id)} im verseuchten Land: −${e.schaden} LP`);
  }
  const los = () => { zu(); ansicht.uebersicht(); if (p.schritt === 'weitergabe') weitergabe(); else sicher(botDran() ? botZieht : planer); };
  blatt(`<h2>Kampfbericht</h2>${ereignisse.some(e => e.art === 'angriff') ? '' : '<p>Kein Schuss ist gefallen: Nach den Bewegungen stand niemand in Reichweite.</p>'}${L.length ? `<ul>${L.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}<p>${botDran() ? '<b>Der Computer plant jetzt seinen Zug.</b> Danach wählst du deine Ziele.' : p.fern && p.schritt === 'angriff' ? '<b>Du bist dran.</b> Dein Mitspieler plant verdeckt den nächsten Zug, du wählst jetzt deine Ziele.' : p.schritt === 'weitergabe' ? `<b>Gib danach das Gerät weiter.</b> Runde ${p.zustand.runde} beginnen die ${SEITE[R.ziehende(p.zustand)].name}.` : `<b>${p.bot ? 'Du bist' : 'Du bleibst'} dran.</b> ${R.wieder(p.zustand) ? `Runde ${p.zustand.runde} beginnst du, also bewegst du deine ${SEITE[s].name} gleich noch einmal.` : `Bewege jetzt deine ${SEITE[s].name}.`}${geld}`}</p>`, [knopf(botDran() || p.schritt !== 'zug' ? 'Weiter' : 'Jetzt bewegen', los, { haupt: true }), knopf('Noch einmal ansehen', async () => { zu(); await wiederhole(true); bericht(); })], { durch: true, seite: s });
}
const NAME = (id, L) => { const u = L.find(v => v.id === id); return u ? voll(u) : 'Ein ungesehener Gegner'; };
/** Heller Schirm bei der Zündung. Liefert eine Funktion, die ihn wieder wegnimmt. */
function schirm() { const d = document.createElement('div'); d.className = 'blitz'; document.body.append(d); setTimeout(() => d.classList.add('an'), 700); return () => { d.classList.add('an'); setTimeout(() => { d.classList.add('aus'); d.classList.remove('an'); setTimeout(() => d.remove(), 2400); }, 350); }; }
async function wiederhole(live = false) {
  const { vorher, ereignisse } = letzter(), bekannt = [...vorher.einheiten];
  for (const e of ereignisse) if (['gebaut', 'getrieben'].includes(e.art) || (e.art === 'uebergelaufen' && !bekannt.some(u => u.id === e.id))) bekannt.push({ id: e.id, typ: e.typ }); else if (e.art === 'verstaerkung') bekannt.push(...e.einheiten);
  const zeuge = p.bot ? (p.bot.seite === 'A' ? 'B' : 'A') : null, kern = imKern(), film = live && !p.fern ? e => clipZu(e, vorher, zeuge, D.einheiten, kern) : () => null; // Beim erneuten Ansehen und in Fernpartien läuft kein Clip
  for (const e of ereignisse) { const c = film(e) ?? (e.art === 'satellit' && e.einsatz === 'orbital' && !p.fern ? waffenfilm(e.waffe, kern) : null); if (c && faellig(c)) bereite(jetzt(c)); }
  spielt = true; ansicht.nebel(nebelbild(vorher, vorher.blick)); ansicht.nacht(R.istNacht(vorher)); kopf(vorher, 'Beide Pläne laufen ab', null); if (live) schritte(vorher, 'kampf'); else $('schritte').hidden = true;
  const weg = knopf('Überspringen', () => ansicht.ueberspringe(), { aus: true }); setTimeout(() => { weg.disabled = false; }, 1500);
  const k = [weg], n = id => NAME(id, bekannt);
  fuss('<b>Zuschauen</b><br>Karte antippen beschleunigt.', k);
  const satz = e => ({
    bewegt: () => `${n(e.id)} bewegt sich`, hinterhalt: () => `${n(e.id)} stößt ${vorher.nebel ? 'im Nebel auf einen Gegner' : 'auf ein getauchtes Boot'}`, verhindert: () => `${n(e.id)} kommt nicht zu ihrem Befehl`, mine: () => `${n(e.id)} gerät auf eine Mine: −${e.schaden} LP`, vermint: () => `${n(e.id)} legt eine Mine`, gesperrt: () => `${n(e.id)} baut eine Panzersperre`, geraeumt: () => `${n(e.id)} räumt eine ${e.sperre ? 'Panzersperre' : 'Mine'}`, verschwunden: () => `${n(e.id)} ${D.einheiten[bekannt.find(u => u.id === e.id)?.typ]?.taucht ? 'taucht ab' : 'verschwindet im Nebel'}`, angriff: () => `${n(e.id)} ${e.gezielt ? 'trifft' : 'schießt aus der Lauer auf'} ${n(e.ziel)}: −${e.schaden} LP`,
    ...Object.fromEntries(Object.entries(SONDERSATZ).map(([a, f]) => [a, () => f(e, n)])),
    satellit: () => satSatz(e, n), zerstoert: () => `${D.einheiten[e.typ].name} zerstört${ladung(e, vorher)}`, abgestuerzt: () => `${n(e.id)} stürzt ab: kein Treibstoff mehr`, repariert: () => `${n(e.id)} ${e.auf === undefined ? 'repariert' : 'an Deck repariert'}: +${e.plus} LP`, verseucht: () => `${n(e.id)} leidet im verseuchten Land: −${e.schaden} LP`,
    befoerdert: () => `${n(e.id)} steigt auf: ${RAENGE[e.rang]}`, eingenommen: () => 'Gebäude eingenommen', fund: () => `${n(e.id)} sichert einen Fund`, flut: () => 'Der Damm bricht!', einschlag: () => WAFFEN[e.waffe].ruf, entkommen: () => `${n(e.id)} entkommt`, gewachsen: () => `${n(e.id)} wächst mit der Sonne`, verstaerkung: () => `${SEITE[e.seite].name}: Verstärkung trifft ein`, uebergelaufen: () => `${n(e.id)} läuft über`, bemannt: () => (e.von ? `${n(e.von)} geht an Bord` : 'Ein Schiff ist bemannt'), getrieben: () => `Ein neuer Trieb: ${D.einheiten[e.typ].name}`, geborgen: () => `${n(e.id)} birgt ${e.wert} Material`, gebaut: () => `${D.einheiten[e.typ].name} gebaut`, eingestiegen: () => `${n(e.id)} steigt ein`, bau_blockiert: () => R.gebaeudeAuf(vorher, e.x, e.y)?.bau ? 'Die Sondereinheit wartet, bis das Feld frei ist' : `${R.gebaeudeAuf(vorher, e.x, e.y)?.art === 'hafen' ? 'Der Hafen' : 'Die Fabrik'} ist besetzt, es wird nichts gebaut`, ausgestiegen: () => `${n(e.id)} steigt aus`,
  })[e.art]?.();
  let blitz = null; await stelle(vorher); // nach einer Zündung steht sonst schon der Krater da
  if (!ereignisse.length) { hinweis('<b>Zuschauen</b><br>In dieser Phase ist nichts passiert.'); await new Promise(r => setTimeout(r, 1200)); }
  try { await ansicht.spiele(vorher, ereignisse, e => { if (e.art === 'zuendung') blitz = schirm(); hinweis(`<b>${e.art === 'angriff' ? 'Kampf' : 'Zuschauen'}</b><br>${satz(e) ?? ''}`); }, async e => { const c = film(e); if (c) await clip(c, c === 'legende' ? `${n(e.id)}: Legende` : null); }); } catch (e) { console.error('Wiedergabe', e); } // Der Ausgang ist schon gespeichert, es geht weiter.
  await stelle(p.zustand); if (blitz) { ansicht.nebel(null); ansicht.zeige(offen()); blitz(); }
  if (vorher.nebel || vorher.minen || vorher.meer) { ansicht.nebel(nebelbild(p.zustand, blick())); ansicht.zeige(offen()); }
  spielt = false;
}
function siegerblatt() {
  const z = p.zustand; ansicht.nebel(null); ansicht.zeige(z); $('kopf').hidden = $('fuss').hidden = true;
  if (p.kampagne) return missionsende();
  if (p.fern) return blatt(`<h2>${SEITE[z.sieger].zeichen} ${z.sieger === p.fern.seite ? 'Du gewinnst' : 'Dein Mitspieler gewinnt'}</h2><p>${GRUND[z.grund]} Runde ${z.runde}.</p>${gedenken(z)}`,
    [...(p.letzte && z.grund !== 'aufgegeben' ? [knopf('Letzten Kampf ansehen', async () => { zu(); await wiederhole(); siegerblatt(); })] : []), knopf('Partie entfernen', () => fern.entferne(p, siegerblatt)), knopf('Startbildschirm', start, { haupt: true })], { durch: true, seite: z.sieger });
  blatt(`<h2>${SEITE[z.sieger].zeichen} ${p.bot ? (z.sieger === p.bot.seite ? 'Der Computer gewinnt' : 'Du gewinnst') : `${SEITE[z.sieger].name} gewinnen`}</h2><p>${GRUND[z.grund]} Runde ${z.runde}.${p.bot ? ` Spielstärke: ${STAERKE[p.bot.stufe]}.` : ''}</p>${gedenken(z)}`,
    [...(p.letzte && z.grund !== 'aufgegeben' ? [knopf('Letzten Kampf ansehen', async () => { zu(); await wiederhole(); siegerblatt(); })] : []), knopf('Neue Partie', () => neu(), { haupt: true })], { durch: true, seite: z.sieger });
}
const weiter = async () => { if (p.schritt === 'ende') siegerblatt(); else if (botDran()) { zu(); ansicht.uebersicht(); await botZieht(); } else if (p.schritt === 'uebergabe') uebergabe(); else if (p.schritt === 'weitergabe') weitergabe(); else if (p.schritt === 'warten') sicher(() => fern.warte(p)); else { zu(); ansicht.uebersicht(); await planer(); } };

// ---- Einheitenblatt: grosses, drehbares Modell und alle Werte ----
const ANTRIEB = { fuss: 'zu Fuß', rad: 'Räder', kette: 'Ketten', beine: 'Beine', wurzel: 'Wurzeln', luft: 'fliegt', schiff: 'Schiff', boot: 'Boot, auch an Strand' };
function details(name, { u = null, zurueck = null } = {}) {
  const t = u ? R.T(u) : D.einheiten[name], s = u?.seite ?? (t.partei === 'menschen' ? 'A' : 'B'), alle = Object.keys(D.einheiten), [a, b] = t.reichweite;
  const balken = (was, wert, max, text = wert) => `<dt>${was}</dt><dd><i style="width:${Math.min(100, Math.round(100 * wert / max))}%"></i><span>${text}</span></dd>`;
  const kann = [t.sonder && `Sondereinheit: Bau nur ${{ ruestungswerk: 'im Rüstungswerk', kernschmiede: 'in der Kernschmiede', mutterbaum: 'im Mutterbaum' }[t.sonder]}, ${R.BAUZEIT} Runden lang und für den Gegner sichtbar. Immer nur eine zur gleichen Zeit`, t.sonder && p?.zustand?.einmalig && s === 'A' && EINMALIG, t.salve > 1 && 'Schießt zweimal je Runde, auf zwei verschiedene Ziele', t.steigt && 'Steigt über Gebirge und Sperren, Minen schaden ihm nicht', t.nahschwach && 'Schwäche: Direkt daneben trifft er nur halb so hart', t.wurzelt && 'Kann einwurzeln: Nachbarfelder werden Wald, Pflanzen daneben heilen doppelt', t.wurzelt && 'Schwäche: Danach bewegt er sich nie wieder. Nachts schläft er, außer nahe dem Mutterbaum', t.sonder && !t.luft && 'Schwäche: Trifft keine Flieger', t.sonder && `Schwäche: Fällt er, greifen eigene Einheiten im Umkreis von ${R.SCHOCK.radius} Feldern eine Runde lang um ${R.SCHOCK.abzug} % schwächer an`, t.artillerie && 'Schießt nicht, wenn sie zuletzt gefahren ist, und lauert nicht', t.einnehmen && 'Nimmt Gebäude und Hauptquartier ein', t.schleppt && 'Kann den Sprengkopf tragen, leer und mit halber Fahrt', t.schaerft && 'Kann den Sprengkopf scharf machen', t.pionier && `Legt Minen, baut Panzersperren und räumt beides, je ${R.STELLUNG} Material`, t.sturm && 'Bunker schützen vor ihm nur halb', t.artillerie && 'Bunker schützen vor ihr nur halb', t.reparatur && `Repariert Nachbarn um ${t.reparatur} LP${t.repariertSich ? ', auch sich selbst' : ''}`, t.birgt && 'Birgt Material aus Wracks', t.heilt && `Heilt sich bei Tag um ${t.heilt} LP, außer auf Wüste und Gebirge. Schläft nachts und wächst bei Sonnenaufgang`, t.treibt && `Treibt bei Sonnenaufgang: ${D.einheiten[t.treibt].name}`, t.taucht && 'Fährt getaucht: Der Gegner sieht es nur direkt daneben, neben seinem Hafen oder nahe einem Schiff, das Boote aufspürt. Hat es geschossen, bleibt es für den nächsten Kampf entdeckt, auch wenn es wegfährt', t.taucht && 'Andere Einheiten treffen es nur halb so hart, Schiffe mit Aufspürgerät voll', t.taucht && 'Schwäche: Trifft nur Schiffe', t.ortet && `Spürt getauchte Boote bis ${t.ortet} Felder weit auf und trifft sie voll`, t.meer && 'Kann auf einem Träger landen', t.traegt === 'flieger' ? `Trägt bis zu ${t.plaetze} Flieger, betankt sie und repariert je Runde ${t.deck} LP` : t.traegt === 'boden' ? 'Trägt eine Bodeneinheit, auch Fahrzeuge. Lädt und landet nur an Strand und Hafen' : t.traegt && `Nimmt einen ${D.einheiten[t.traegt].name} mit`, t.antrieb === 'luft' && 'Fliegt über jedes Gelände, hat dort aber keine Deckung', t.antrieb === 'luft' && `Hält über tiefem Meer ${R.TREIBSTOFF} Runden durch, danach muss er über Land oder auf einen Träger`].filter(Boolean);
  const wege = Object.values(D.gelaende).map(g => `<li><b>${g.kosten[t.antrieb] ?? '–'}</b> ${g.name}</li>`).join('');
  const schliesse = () => { vitrine.weg(); ansicht?.halte(false); };
  const zeig = d => () => { schliesse(); details(alle[(alle.indexOf(name) + d + alle.length) % alle.length], { zurueck }); };
  const r = u ? rang(u) : 0, ep = u?.ep ?? 0;
  blatt(`<canvas id="vitrine" aria-label="${t.name}, mit dem Finger drehbar"></canvas><h2>${SEITE[s].zeichen} ${u ? voll(u) : t.name}</h2>${t.probe ? `<p><b>Probe:</b> Gibt es nur ${t.sonder ? 'auf der Probekarte „Kronwerk“' : 'in Akt 4 und auf der Probekarte „Inselmeer“'}. Die Werte sind noch nicht endgültig.</p>` : ''}<p>${t.text}</p>${u ? `<p><b>${RAENGE[r]}</b>${r ? ` (+${bonus(u)} % Angriff und Verteidigung)` : ''} · ${abschuesse(u)}${u.missionen ? ` · ${u.missionen} Missionen überlebt` : ''}</p>` : ''}${technikVon(u).map(k => `<p>★ <b>${k.name}</b>: ${k.text}</p>`).join('')}<dl>
${u ? balken('Erfahrung', r === 4 ? 1 : ep - SCHWELLEN[r], r === 4 ? 1 : SCHWELLEN[r + 1] - SCHWELLEN[r], r === 4 ? `${ep}, höchster Rang` : `${ep} von ${SCHWELLEN[r + 1]} bis ${RAENGE[r + 1]}`) : ''}${u ? balken('Zustand', u.lp, 100, `${u.lp} von 100 LP`) : ''}${balken('Gegen Boden', t.boden, 75, t.boden || 'keine')}${balken('Gegen Luft', t.luft, 65, t.luft || 'keine')}${t.see ? balken('Gegen Schiffe', t.see, 75) : ''}${u && meine(u) && R.treibstoff(p.zustand, u) !== null ? balken('Treibstoff', R.treibstoff(p.zustand, u), R.TREIBSTOFF, `${R.treibstoff(p.zustand, u)} von ${R.TREIBSTOFF} Runden`) : ''}${balken('Panzerung', t.panzerung, 65)}${balken('Bewegung', t.bewegung, 8, `${t.bewegung}, ${ANTRIEB[t.antrieb]}`)}${balken('Reichweite', b, 7, b ? (a === b ? `${a} Feld` : `${a} bis ${b} Felder`) : 'keine')}</dl>
${kann.length ? `<ul>${kann.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}<h3>Bewegungskosten je Feld</h3><ul class="wege">${wege}</ul>`, [], { seite: s });
  const reihe = document.createElement('div'); reihe.className = 'reihe unten';
  if (zurueck) reihe.append(knopf('◀', zeig(-1)), knopf('Zurück', () => { schliesse(); zurueck(); }, { haupt: true }), knopf('▶', zeig(1)));
  else reihe.append(knopf('Zurück zur Karte', () => { schliesse(); zu(); }, { haupt: true }));
  $('blatt').firstChild.append(reihe); ansicht?.halte(true);
  const vitrine = (macheStil?.vitrine ?? macheVitrine)($('vitrine'), name, { modelle: 'modelle/', leicht: istLeicht() || spar, rang: r, macheStil, spar, farbe: u?.freund ? '#5fd0a8' : s === 'A' ? '#5aa0f2' : '#f0553c', nacht: u && p && R.istNacht(p.zustand) ? 1 : 0 });
}
const technikVon = u => (u?.kann ?? []).map(k => D.technik[k]).filter(k => k?.fuer.includes(u.typ));
function lexikon(zurueck) {
  const teil = (n, titel) => `<h3>${titel}</h3><div class="liste" id="liste_${n}"></div>`;
  blatt(`<h2>Einheiten</h2>${teil('menschen', '▲ Menschen')}${teil('maschinen', '◆ Maschinen')}${teil('pflanzen', '◆ Pflanzen')}`, [knopf('Zurück', zurueck, { haupt: true })]);
  for (const [n, t] of Object.entries(D.einheiten)) $('liste_' + t.partei).append(knopf(t.name + (t.probe ? ' (Probe)' : ''), () => details(n, { zurueck: () => lexikon(zurueck) })));
}
const istLeicht = () => { const q = new URLSearchParams(location.search); return q.has('leicht') || (!q.has('voll') && matchMedia('(pointer:coarse)').matches); };

// ---- Start, Menü, Hilfe ----
const hilfetext = () => `<h2>So geht Battle</h2><ul>
<li><b>Kampagne.</b> Jede Mission hat einen eigenen Auftrag, du findest ihn jederzeit im Menü. Überlebende kommen mit in die nächste Mission.</li>
<li><b>Zwei Phasen je Runde.</b> Erst bewegt die eine Seite und die andere greift an, dann umgekehrt.</li>
<li><b>Wer beginnt.</b> Auf den Karten Zwei Täler, Verseuchte Senke und Inselmeer wechselt der Beginn: Runde 1 beginnen die Menschen ▲, Runde 2 die Maschinen ◆ und so weiter. Wer eine Runde als Zweiter bewegt, bewegt in der nächsten gleich noch einmal. Oben neben der Runde steht, wer sie beginnt. Überall sonst beginnt immer ▲.</li>
<li><b>Verdeckt.</b> Wer angreift, sieht nur die alte Stellung. Zuerst laufen alle Bewegungen, danach fallen die Schüsse. Wer weggefahren ist, wird nicht getroffen.</li>
<li><b>Computergegner.</b> Er hält sich an dieselben Regeln, bekommt kein zusätzliches Material und kennt deine verdeckten Pläne nicht.</li>
<li><b>Nebel des Krieges.</b> Gegen den Computer wählbar. Gelände und Gebäude siehst du immer, Gegner nur in Sichtweite: Kundschafter, Spinnendrohne und Bergungsroboter 4 Felder, Flieger 5, Artillerie 2, die meisten anderen 3, nachts jeweils 1 weniger. Im Wald siehst du sie nur von direkt daneben. Wer schießt, verrät sich. Graue Figuren mit „?“ zeigen, wo ein Gegner zuletzt stand. Wer auf einen ungesehenen Gegner stößt, hält davor an. Der Computer sieht genauso wenig wie du.</li>
<li><b>Lauern (◉).</b> Einheiten ohne Angriffsbefehl schießen mit halber Kraft auf Gegner, die dann in Reichweite stehen. Artillerie lauert nicht.</li>
<li><b>Gegenüberstellung.</b> Im Menü (☰) einschaltbar: Schütze und Ziel stehen sich dann groß gegenüber. Je 20 Lebenspunkte steht eine Figur.</li>
<li><b>Artillerie</b> trifft 3 bis 5 Felder weit, schwere Artillerie 4 bis 7, aber nicht, wenn sie zuletzt gefahren ist.</li>
<li><b>Stellungen.</b> Im freien Spiel wählbar, dazu gehören die nächsten vier Punkte.</li>
<li><b>Bunker (B).</b> Nur Einheiten, die Gebäude einnehmen, passen hinein. Sie haben dort 60 % Deckung, schießen stärker und ein Feld weiter. Artillerie und Sturmtrupps halbieren die Deckung.</li>
<li><b>Minen und Sperren.</b> Pioniertrupp und Minenleger legen Minen und bauen Panzersperren auf Nachbarfeldern, je ${R.STELLUNG} Material statt einer Fahrt. Fremde Minen siehst du nicht, außer ein eigener Pionier steht direkt daneben. Eine Mine kostet ${R.MINE} LP. An Sperren kommen Räder und Ketten nicht vorbei, Beine nur langsam.</li>
<li><b>Kontrollzentrum (K).</b> Wer es hält, steuert die alten Satelliten: alle ${R.SATELLIT.pause} Runden ein Einsatz beim Bewegen. Aufklärung deckt ein Gebiet auf, das Störsignal nimmt Gegnern im Nebel die Sicht, Kapseln bringen ${R.SATELLIT.material} Material oder bis zu ${R.SATELLIT.heilt} LP. Nach dem Einnehmen dauert es eine Runde, bis sie antworten.</li>
<li><b>Weltraumwaffen.</b> Nur in einer Mission und auf der Probekarte „Kronwerk“, einmal je Partei. Du rufst sie im Kontrollzentrum. Sie schlagen eine Runde nach dem Befehl ein und treffen alles am Boden, auch Eigene und auch in Bunkern. Beide Seiten sehen vorher, wo. Menschen: Wolframstäbe, fünf Felder in einer Linie, Straßen und Bunker darauf werden zu Trümmern. Maschinen: Orbitallaser, im Ziel und daneben tödlich, zwei Felder weiter 50 LP, Wald brennt ab. Pflanzen: Saatkomet, 60 LP im Ziel und 30 daneben, das Land ist danach verseucht, und im Ziel wächst ein Ableger.</li>
<li><b>Sturmtrupp und Sturmgreifer</b> sind für den Nahkampf gebaut und nehmen Gebäude ein.</li>
<li><b>Gelände</b> gibt Deckung und kostet Bewegung. Neben bewaffneten Gegnern kommt man langsamer voran. Verseuchtes Land schadet den Menschen.</li>
<li><b>Bauen.</b> Tippe deine Fabrik (F) an und wähle eine Einheit. Sie erscheint nach dem Kampf, wenn das Feld dann frei ist.</li>
<li><b>Material (M).</b> HQ und Fabrik bringen je Runde 100, ein Bergwerk (M) 150. Bergungsroboter holen zusätzlich Material aus Wracks.</li>
<li><b>Transport.</b> Ein Trupp steigt ein, indem er auf das Depotfahrzeug zieht (grünes Feld). Das Fahrzeug kann danach noch fahren. Ab der nächsten Runde: Fahrzeug antippen, „Aussteigen“. Wird es zerstört, ist auch der Trupp verloren.</li>
<li><b>Reparatur.</b> Depotfahrzeug und Bergungsroboter reparieren Nachbarn, nachdem geschossen wurde.</li>
<li><b>Erfahrung.</b> Schaden, Abschüsse, Reparieren, Einnehmen und Transportieren bringen Erfahrung. Die Winkel neben der Lebensanzeige zeigen den Rang: Erfahren, Veteran, Elite, Legende. Jeder Rang bis Elite gibt ${JE_RANG} % Angriff und Verteidigung. Veteranen bekommen einen Namen.</li>
<li><b>Forschung.</b> In der Kampagne bringt jedes Labor (L), das du am Ende hältst, ein Projekt. Projekte verbessern Einheiten oder schalten neue frei: Pioniere, Sturmtrupp, Haubitze und Minen gibt es dort erst nach der Forschung. Eliten bekommen ab Akt 2 eine Spezialität, die du auswählst, Legenden eine zweite.</li>
<li><b>Pflanzen</b> sind bei Tag stark und heilen sich, nachts schlafen sie. Auf Wüste und Gebirge sind sie schwach.</li>
<li><b>Sieg.</b> Bring einen Kundschaftertrupp, eine Spinnendrohne oder einen anderen Einnehmer ins feindliche Hauptquartier (HQ), oder zerstöre alles. Nach Runde ${RUNDEN_MAX} wird gezählt.</li>
<li><b>Auf dem Meer.</b> Schiffe und tiefes Meer gibt es in Akt 4 und auf der Probekarte „Inselmeer“. Die nächsten fünf Punkte gelten nur dort.</li>
<li><b>Schiffe.</b> Du baust sie im Hafen. Das Landungsboot nimmt eine Bodeneinheit mit, auch einen Panzer: Fahr das Boot auf den Strand oder ins flache Wasser direkt daneben, zieh die Einheit vom Strand darauf und setz sie ab der nächsten Runde an einem anderen Strand ab. Zerstörer und Jagdkreuzer treffen Schiffe, Flieger und Ziele nah am Ufer. Kanonenboot und Schwimmdrohne sind billiger und beschießen vor allem die Küste.</li>
<li><b>U-Boote (≈).</b> U-Boot und Tauchdrohne fahren getaucht. Der Gegner sieht sie nur direkt neben sich, neben seinem Hafen oder ${D.einheiten.zerstoerer.ortet} Felder um einen Zerstörer oder Jagdkreuzer. Hat ein Boot geschossen, auch beim Lauern, bleibt es für den nächsten Kampf entdeckt, auch wenn es wegfährt. Das Zeichen ≈ heißt: Dein Boot ist getaucht. Voll treffen nur Zerstörer und Jagdkreuzer, alle anderen halb. Stell deshalb immer einen davon neben deinen Träger.</li>
<li><b>Abfangjäger und Bomber.</b> Abfangjäger und Abfangdrohne holen andere Flieger vom Himmel. Bomber und Bombendrohne treffen Schiffe und Bodentruppen hart, können sich gegen Flieger aber nicht wehren. Alle vier starten in der Fabrik oder vom Träger.</li>
<li><b>Träger.</b> Bis zu drei Flieger landen darauf (grünes Feld), werden betankt und jede Runde um ${D.einheiten.traeger.deck} LP repariert. Ab der nächsten Runde: Träger antippen, „Start“. Geht ein Schiff unter, ist alles an Bord verloren.</li>
<li><b>Treibstoff.</b> Flieger halten über tiefem Meer (dunkelblau) ${R.TREIBSTOFF} Runden durch. Endet eine Runde dort mit leerem Tank, stürzt der Flieger ab. Über Land, Strand, flachem Wasser und auf dem Träger ist er sofort wieder voll. Rote Felder und „⚠“ warnen dich vor dem Zug.</li>
<li><b>Probe: Kronwerk.</b> Nur auf dieser Karte gibt es Sondergebäude und Sondereinheiten. Dort wählst du auch die Partei, die Pflanzen eingeschlossen. Zwei Kontrollzentren stehen auf der Karte, von dort rufst du die Weltraumwaffe deiner Partei. Pflanzen und Maschinen bekommen zum Ausgleich jede Runde etwas zusätzliches Material.</li>
<li><b>Sondergebäude (R, KS, U).</b> Rüstungswerk der Menschen: repariert Einheiten daneben jede Runde um ${R.WERKSTATT} LP. Kernschmiede der Maschinen: Wracks bringen doppelt Material. Mutterbaum der Pflanzen: Im Umkreis von ${R.NACHTWACHE} Feldern schlafen Pflanzen nachts nicht. Für jede andere Partei ist es nur eine Fabrik.</li>
<li><b>Sondereinheiten.</b> Halte dein Sondergebäude ${R.HALTEN} Runden am Stück, dann kannst du dort Landkreuzer, Schreiter oder Urbaum bauen. Bezahlt wird sofort, der Bau dauert ${R.BAUZEIT} Runden, und der Gegner sieht ihn. Fällt das Gebäude vorher, ist das Material weg. Es gibt immer nur eine je Partei. Geht sie verloren, greifen eigene Einheiten in ${R.SCHOCK.radius} Feldern Umkreis eine Runde lang um ${R.SCHOCK.abzug} % schwächer an. Keine von ihnen trifft Flieger. In der Kampagne ist eine verlorene Sondereinheit für immer weg, samt Erfahrung. Beginnst du die Mission neu, hast du sie wieder.</li>
<li><b>Doppelschuss und Einwurzeln.</b> Dem Landkreuzer gibst du nacheinander zwei Ziele. Den Urbaum tippst du an und wählst „Einwurzeln“.</li>
<li><b>Karte.</b> Ein Finger schiebt, zwei zoomen und drehen.</li><li><b>Sprengkopf.</b> Gibt es nur auf einer Karte. Ein leeres Depotfahrzeug daneben trägt ihn, mit halber Fahrt. Ein Pioniertrupp macht ihn in ${R.SPRENGKOPF.arbeit} Runden scharf, dann läuft der Zünder ${R.SPRENGKOPF.zuender} Runden für alle sichtbar. Trupps des Gegners können ihn entschärfen. Bei der Zündung ist im Umkreis von ${R.SPRENGKOPF.radius} Feldern alles weg.</li>
<li><b>Strahlung.</b> Auf gelb umrandeten Feldern verlieren Menschen und Pflanzen am Ende jeder Runde ${R.STRAHLUNG} Stärke. Maschinen schadet sie nicht.</li>
</ul>`;
const hilfe = zurueck => {
  const wer = Object.values(D.einheiten).filter(t => t.einnehmen).map(t => t.name);
  blatt(hilfetext().replace('einen Kundschaftertrupp, eine Spinnendrohne oder einen anderen Einnehmer', 'eine Einheit, die einnehmen kann (' + wer.join(', ') + '),'), [knopf('Verstanden', zurueck, { haupt: true })]);
};
// Gegenüberstellung im Kampf: eigene Wahl je Gerät, zunächst aus
const GROSS = `${VORSATZ}.gegenueber`;
const grossAn = () => { try { return localStorage.getItem(GROSS) === 'an'; } catch { return false; } };
const schalteGross = () => { try { localStorage.setItem(GROSS, grossAn() ? 'aus' : 'an'); } catch { /* ohne Speicher bleibt sie aus */ } if (ansicht) ansicht.gross = grossAn(); };
// Grafikstil: eigene Wahl je Gerät. Er steht ab dem Laden fest, ein Wechsel lädt die Seite neu und kehrt in die laufende Partie zurück.
const speicher = art => { try { return window[art]; } catch { return null; } };
const stile = macheAuswahl({ stile: STILE, adresse: location.search, lager: speicher('localStorage'), handy: matchMedia('(pointer:coarse)').matches });
let macheStil = null, spar = false, macheAnsicht = null, macheVitrine = null;
// Die 3D-Ansicht samt three.js lädt nur, wenn der Stil keine eigene Karte mitbringt. Sonst sofort, neben dem Stil her.
const hole3d = async () => { const [k, v] = await Promise.all([import('../ansicht/karte.js'), import('../ansicht/vitrine.js')]); macheAnsicht = k.macheAnsicht; macheVitrine = v.macheVitrine; };
const laedt3d = stile.aktuell().ohne3d ? null : hole3d(); laedt3d?.catch(() => { /* zieheAn meldet es */ });
async function zieheAn() {
  try { macheStil = await ladeStil(stile.aktuell().kennung); spar = macheStil !== null && stile.spar(); } catch (e) { console.warn('Grafikstil lädt nicht, weiter mit Standard', e); }
  if (laedt3d) await laedt3d; else if (!macheStil?.ansicht) await hole3d();
}
function wechsle(kennung, sparsam, zurueck, imSpiel) {
  if (imSpiel) { sichere(); if (speicherfehler) return meldung('Nicht gewechselt', 'Dieser Browser speichert nichts, deine Partie ginge beim Wechsel verloren.', zurueck); }
  if (!stile.merke(kennung, sparsam)) return meldung('Nicht gewechselt', 'Dieser Browser kann die Wahl nicht speichern.', zurueck);
  if (imSpiel) try { speicher('sessionStorage').setItem(ZURUECK, p.fern?.kennung ?? (p.kampagne ? EINSATZ : ABLAGE)); } catch { /* dann über „Fortsetzen“ */ }
  history.replaceState(null, '', location.pathname + stile.ohneStil() + location.hash); location.reload();
}
/** Nach einem Wechsel mitten in der Partie geht es genau dort weiter */
function kehreZurueck() {
  let ort = null; try { const l = speicher('sessionStorage'); ort = l.getItem(ZURUECK); l.removeItem(ZURUECK); } catch { /* ohne Speicher */ }
  const q = ort && (ort === ABLAGE || ort === EINSATZ ? leseStand(ort)?.partie : fern.finde(ort)); if (q) spieleStand(q);
}
function stilwahl(zurueck, imSpiel = false) {
  const jetzt = stile.aktuell();
  blatt(`<h2>Grafikstil</h2><p>Ändert nur das Aussehen, Regeln und Spielstände bleiben gleich. Battle lädt dafür kurz neu${imSpiel ? ', deine Partie geht danach weiter' : ''}.</p>${stile.fest ? '<p>Gerade bestimmt die Adresse den Stil.</p>' : ''}<div class="karten" id="stile"></div>`, [
    ...(macheStil && !stile.fest ? [knopf(`Sparsam zeichnen: ${spar ? 'an' : 'aus'}`, () => wechsle(jetzt.kennung, !spar, zurueck, imSpiel))] : []), knopf('Zurück', zurueck, { haupt: true })]);
  auswahl('stile', stile.angebot().map(s => [`${s === jetzt ? '● ' : ''}${s.name}`, s.text, () => (s === jetzt && !stile.fest ? zurueck() : wechsle(s.kennung, null, zurueck, imSpiel))]));
  stile.angebot().forEach((s, i) => $('stile').children[i].setAttribute('aria-pressed', s === jetzt));
}
/** Knopf für Menü und Startbildschirm, fehlt solange kein Stil fertig ist */
const stilknopf = (zurueck, imSpiel) => (stile.angebot().length ? [knopf(`Grafikstil: ${stile.aktuell().name}`, () => stilwahl(zurueck, imSpiel))] : []);
const musikknopf = () => { const m = knopf(musikText(), schalteMusik); beiMusik(() => { m.textContent = musikText(); }); return m; };
function menue() {
  if (spielt || $('blatt').className) return;
  const s = amZug();
  blatt('<h2>Menü</h2>', [
    knopf('Weiterspielen', zu, { haupt: true }),
    ...(p.kampagne ? [knopf('Auftrag', () => blatt(auftrag(p.kampagne.mission), [knopf('Zurück', menueNeu, { haupt: true })], { durch: true, seite: s }))] : []),
    knopf('Letzten Kampf ansehen', async () => { zu(); wahl = ziel = fremd = null; await wiederhole(); weiter(); }, { aus: !p.letzte }),
    knopf(`Gegenüberstellung im Kampf: ${grossAn() ? 'an' : 'aus'}`, () => { schalteGross(); menueNeu(); }),
    knopf(`Ton: ${tonAn() ? 'an' : 'aus'}`, () => { schalteTon(!tonAn()); menueNeu(); }),
    ...(p.kampagne ? [musikknopf()] : []),
    ...(p.fern ? [] : [knopf(kurzText(), () => { schalteKurz(); menueNeu(); })]),
    knopf('Ton testen', async () => { const text = await testeTon(); zu(); blatt(`<h2>Tontest</h2><p>${text}</p>`, [knopf('Zurück', menueNeu, { haupt: true })], { durch: true, seite: s }); }),
    ...stilknopf(menueNeu, true),
    knopf('Spielstände', () => staende(menueNeu, !p.kampagne && !p.fern)),
    knopf('Einheiten', () => lexikon(menueNeu)),
    knopf('Hilfe', () => hilfe(menueNeu)),
    knopf(unumkehrbar(p) ? 'Aufgeben geht nicht mehr: Der Zünder im Lager läuft' : 'Aufgeben', () => blatt(`<h2>Wirklich aufgeben?</h2><p>${p.kampagne ? 'Die Mission ist dann verloren. Du kannst sie von vorn beginnen, mit den Veteranen vom Missionsbeginn.' : `${SEITE[s === 'A' ? 'B' : 'A'].name} gewinnen dann sofort.`}</p>`, [knopf('Aufgeben', () => { if (p.fern) { wahl = ziel = fremd = null; return sicher(() => fern.gibAuf(p)); } p.zustand = R.gibAuf(p.zustand, s); p.schritt = 'ende'; p.zuege = []; p.angriffe = []; wahl = ziel = fremd = null; sichere(); ansicht.markiere(); siegerblatt(); }), knopf('Weiterspielen', zu, { haupt: true })], { durch: true, seite: s }), { aus: unumkehrbar(p) }),
    knopf('Startbildschirm', start),
  ], { durch: true, seite: s });
}
const menueNeu = () => { zu(); menue(); };

// ---- Spielstände ----
const platzOrt = i => `${VORSATZ}.platz.${i}`;
const beschreibe = q => `${KARTEN.find(k => k.datei === q.zustand.karte).name}, ${q.schritt === 'ende' ? 'beendet' : `Runde ${q.zustand.runde}`}, ${q.bot ? `gegen Computer (${STAERKE[q.bot.stufe]})` : 'zu zweit'}`;
const wann = ms => (Number.isFinite(ms) ? new Date(ms).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '');
// Namen kommen von Menschen oder aus Dateien, deshalb immer als Text einsetzen, nie als HTML.
const setze = texte => { for (const [wo, text] of Object.entries(texte)) $('blatt').querySelector(wo).textContent = text; };
const meldung = (titel, text, zurueck) => { blatt('<h2></h2><p></p>', [knopf('Zurück', zurueck, { haupt: true })]); setze({ h2: titel, p: text }); };
/** Rechnet die nächste Phase zur Probe. Befehle, die nicht zur Stellung passen, entfallen. Falsch, wenn auch die Stellung selbst nicht geht. */
function brauchbar(q) {
  if (q.zustand.sieger) return true;
  const geht = (zuege, angriffe) => { try { R.loeseAuf(structuredClone(q.zustand), zuege, angriffe); return true; } catch { return false; } };
  const f = q.freunde, A = R.ziehende(q.zustand) === 'A'; // wie in loese()
  if (geht([...(A && f ? f.zuege : []), ...q.zuege], [...(!A && f ? f.angriffe : []), ...q.angriffe])) return true;
  if (!geht([], [])) return false;
  q.zuege = []; q.angriffe = []; q.freunde = null; return true;
}
const spieleStand = q => { if (!brauchbar(q)) return meldung('Das ging nicht', 'Der Spielstand ist beschädigt.', q.kampagne ? () => kampagne() : start); p = q; wahl = ziel = fremd = null; sichere(); sicher(buehne); };
async function gibDatei(text, name) {
  const datei = new File([text], `Battle ${name.replace(/[^\p{L}\p{N} _-]+/gu, ' ').replace(/ +/g, ' ').trim() || 'Spielstand'}.json`, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [datei] })) {
    try { return await navigator.share({ files: [datei] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = datei.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function staende(zurueck, imSpiel = false) {
  const hier = () => staende(zurueck, imSpiel);
  blatt('<h2>Spielstände</h2><p>Deine laufende Partie wird immer automatisch gesichert. Hier kannst du zusätzlich drei Partien aufheben.</p><div class="karten" id="plaetze"></div>', [knopf('Aus Datei laden', () => importiere(hier)), knopf('Zurück', zurueck, { haupt: true })]);
  for (let i = 1; i <= PLAETZE; i++) {
    const s = leseStand(platzOrt(i)), b = knopf('', () => platz(i, hier, imSpiel));
    b.innerHTML = '<b></b><br><span></span>'; b.firstChild.textContent = s ? s.name || `Platz ${i}` : `Platz ${i}`;
    b.lastChild.textContent = !s ? 'leer' : s.mangel ?? `${beschreibe(s.partie)} · ${wann(s.zeit)}`; b.disabled = !s && !imSpiel; $('plaetze').append(b);
  }
}
function platz(i, zurueck, imSpiel) {
  const s = leseStand(platzOrt(i)), hier = () => platz(i, zurueck, imSpiel), laufend = lies();
  const frage = (titel, text, ja, tu) => { blatt('<h2></h2><p></p>', [knopf(ja, tu), knopf('Abbrechen', hier, { haupt: true })]); setze({ h2: titel, p: text }); };
  const lade = () => (laufend && laufend.schritt !== 'ende' ? frage('Partie laden?', `Die laufende Partie wird dabei ersetzt (${beschreibe(laufend)}).`, 'Laden', () => spieleStand(s.partie)) : spieleStand(s.partie));
  const lege = () => {
    blatt('<h2>Partie aufheben</h2><p>Unter welchem Namen?</p><input id="name" maxlength="30" autocomplete="off">', [knopf('Speichern', () => {
      const name = $('name').value.trim() || `Platz ${i}`;
      try { localStorage.setItem(platzOrt(i), JSON.stringify({ name, zeit: Date.now(), partie: p })); zurueck(); } catch { meldung('Nicht gespeichert', 'Der Browser hat keinen Platz mehr oder speichert nichts.', hier); }
    }, { haupt: true }), knopf('Abbrechen', s ? hier : zurueck)]);
    $('name').value = s?.name ?? `${KARTEN.find(k => k.datei === p.zustand.karte).name}, Runde ${p.zustand.runde}`;
  };
  if (!s) return lege();
  blatt('<h2></h2><p></p>', [
    ...(s.mangel ? [] : [knopf('Laden', lade, { haupt: true })]),
    ...(imSpiel ? [knopf('Mit laufender Partie überschreiben', () => frage('Überschreiben?', `„${s.name}“ geht dabei verloren.`, 'Überschreiben', lege))] : []),
    knopf('Als Datei sichern', () => gibDatei(s.mangel ? s.roh : packe(s.partie, s.name), s.name || `Platz ${i}`)),
    knopf('Löschen', () => frage('Wirklich löschen?', `„${s.name}“ lässt sich danach nicht zurückholen.`, 'Löschen', () => { localStorage.removeItem(platzOrt(i)); zurueck(); })),
    knopf('Zurück', zurueck),
  ]);
  setze({ h2: s.name || `Platz ${i}`, p: s.mangel ?? `${beschreibe(s.partie)}, gesichert ${wann(s.zeit)}` });
}
function importiere(zurueck) {
  const e = document.createElement('input'); e.type = 'file'; e.accept = '.json,application/json';
  e.onchange = async () => {
    try {
      const { name, partie } = entpacke(await e.files[0].text(), D, KARTENNAMEN());
      const frei = Array.from({ length: PLAETZE }, (_, i) => i + 1).find(i => !leseStand(platzOrt(i)));
      if (!frei) return meldung('Kein Platz frei', 'Lösche zuerst einen der drei Spielstände.', zurueck);
      localStorage.setItem(platzOrt(frei), JSON.stringify({ name, zeit: Date.now(), partie })); zurueck();
    } catch (f) { meldung('Das ging nicht', f.message, zurueck); }
  };
  e.click();
}

// ---- Fassung und Aktualisierung ----
async function aktualisiere() {
  blatt('<h2>Suche nach einer neuen Fassung …</h2><p>Das kann einen Moment dauern.</p>', []);
  try {
    if (await pwa.suche()) return blatt('<h2>Neue Fassung geladen</h2><p>Battle startet jetzt neu. Deine Spielstände bleiben erhalten.</p>', [knopf('Neu starten', pwa.uebernimm, { haupt: true }), knopf('Später', start)]);
    blatt(`<h2>Alles aktuell</h2><p>Du hast die neueste Fassung (${VERSION}).</p>`, [knopf('Zurück', start, { haupt: true }), knopf('App neu laden', () => location.reload())]);
  } catch (e) { meldung('Das ging nicht', e.message, start); }
}

/** Jeder Akt hat sein eigenes Stück, Einzel- und Fernpartien bleiben ohne Musik. */
const stueck = () => (p?.kampagne ? STUECKE[mission(p.kampagne.mission).akt] : false);
async function buehne() {
  musik(stueck());
  if (p.kampagne && p.bot?.stufe === 'schwer') { const q = p; try { const karte = await hole(`daten/missionen/${q.kampagne.mission}.json`); q.zustand = trageNach(q.zustand, karte); } catch { /* ohne Karte bleibt der Stand, wie er ist */ } if (p !== q) return; }
  if (kartenart(p.zustand) !== ansichtKarte) { blatt('<h2>Karte wird aufgebaut …</h2>', []); await new Promise(r => setTimeout(r, 30)); }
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
  ansicht = (macheStil?.ansicht ?? macheAnsicht)(c, z, { leicht, macheStil, spar, modelle: 'modelle/', ziehende: v => R.ziehende(v), getaucht: (v, u) => R.getaucht(v, u), schlagfelder: q => R.schlagfelder(z, q), ton, titel: voll, gelaende: D.gelaende, raender: () => ({ oben: $('kopf').hidden ? 0 : $('kopf').offsetHeight, unten: $('fuss').hidden ? 0 : $('fuss').offsetHeight }) }); ansicht.gross = grossAn(); ansichtKarte = art; ansicht.aufTipp = tippe;
  ansicht.nebel(z.blick ? null : nebelbild(z, blick())); ansicht.zeige(z === p.zustand ? offen() : z); ansicht.nacht(R.istNacht(z), true); await ansicht.bereit();
}
const auswahl = (id, L) => { for (const [titel, text, tu] of L) { const b = knopf('', tu); b.innerHTML = `<b>${titel}</b><br>${text}`; $(id).append(b); } };
function gegnerwahl() {
  blatt('<h2>Gegen wen?</h2><div class="karten" id="wahlen"></div>', [knopf('Zurück', start, { haupt: true })]);
  auswahl('wahlen', [
    ['Computer: Leicht', 'Übersieht manches und achtet kaum auf Deckung. Gut zum Lernen.', () => seitenwahl('leicht')],
    ['Computer: Mittel', 'Nutzt das Gelände, schützt sein Hauptquartier und baut überlegt.', () => seitenwahl('mittel')],
    ['Computer: Schwer', 'Denkt voraus und rechnet mit deinen nächsten Zügen.', () => seitenwahl('schwer')],
    ['Zu zweit', 'An einem Gerät, das ihr weitergebt.', () => kartenwahl(null)],
  ]);
}
function seitenwahl(stufe) {
  blatt('<h2>Welche Seite führst du?</h2><p>Der Computer sieht nur, was du an seiner Stelle auch sähest. Deine verdeckten Pläne kennt er nicht.</p><div class="karten" id="wahlen"></div>', [knopf('Zurück', gegnerwahl, { haupt: true })]);
  auswahl('wahlen', [['▲ Menschen', 'Beginnen die erste Runde. Nehmen mit dem Kundschaftertrupp ein.', () => kartenwahl({ seite: 'B', stufe })], ['◆ Maschinen', 'Greifen in der ersten Runde zuerst an. Nehmen mit dem Bergungsroboter ein.', () => kartenwahl({ seite: 'A', stufe })]]);
}
let mitNebel = true, mitAusbau = true;
function kartenwahl(bot) {
  blatt(`<h2>Welche Karte?</h2>${bot ? '' : '<p>Macht unter euch aus, wer die Menschen ▲ und wer die Maschinen ◆ führt. Die Menschen beginnen die erste Runde.</p>'}<div class="karten" id="wahlen"></div>`, [knopf('Zurück', () => (bot ? seitenwahl(bot.stufe) : gegnerwahl()), { haupt: true })]);
  auswahl('wahlen', KARTEN.map(k => [k.name, k.text, () => (k.parteien ? parteiwahl(k, bot) : beginne(k.datei, bot, Boolean(bot) && mitNebel, mitAusbau))]));
  const wahlen = $('wahlen'), a = knopf('', () => { mitAusbau = !mitAusbau; zeig(); }), zeig = () => { a.innerHTML = `<b>${mitAusbau ? '☑' : '☐'} Stellungen</b><span>${mitAusbau ? 'Mit Kontrollzentrum, Bunkern, Minen, Panzersperren, Pionieren, Sturmtrupps und schwerer Artillerie. Gilt nur auf Karten mit Fabrik.' : 'Nur die bisherigen Einheiten.'}</span>`; a.setAttribute('aria-pressed', mitAusbau); }; zeig(); wahlen.before(a); a.className = 'nebelwahl';
  if (bot) { const b = knopf('', () => { mitNebel = !mitNebel; sag(); }), sag = () => { b.innerHTML = `<b>${mitNebel ? '☑' : '☐'} Nebel des Krieges</b><span>${mitNebel ? 'Gegner siehst du nur in Sichtweite. Der Computer auch.' : 'Beide Seiten sehen die ganze Karte.'}</span>`; b.setAttribute('aria-pressed', mitNebel); }; sag(); $('wahlen').before(b); b.className = 'nebelwahl'; }
}
const PARTEITEXT = {
  menschen: 'Landkreuzer: schießt zweimal je Runde. Rüstungswerk: repariert, was daneben steht. Weltraumwaffe: Wolframstäbe.',
  maschinen: 'Schreiter: steigt über Gebirge, Sperren und Minen. Kernschmiede: mehr Material aus Wracks. Weltraumwaffe: Orbitallaser.',
  pflanzen: 'Urbaum: lässt Wald wachsen und heilt. Mutterbaum: hält Pflanzen nachts wach. Weltraumwaffe: Saatkomet.',
};
/** Nur auf Karten mit freier Parteiwahl: erst die eigene, dann die gegnerische. ich ist die Seite des Spielers, zu zweit fängt A an. */
function parteiwahl(k, bot, erste = null) {
  const ich = bot?.seite === 'A' ? 'B' : 'A', er = ich === 'A' ? 'B' : 'A';
  blatt(`<h2>${erste ? 'Gegen welche Partei?' : bot ? 'Welche Partei führst du?' : 'Welche Partei fängt an?'}</h2>${erste ? `<p>${bot ? 'Du führst' : 'Es fangen an:'} die ${PARTEI[erste]}.</p>` : ''}<div class="karten" id="wahlen"></div>`, [knopf('Zurück', () => (erste ? parteiwahl(k, bot) : kartenwahl(bot)), { haupt: true })]);
  auswahl('wahlen', Object.keys(PARTEI).filter(n => n !== erste).map(n => [PARTEI[n], PARTEITEXT[n], () => (erste ? beginne(k.datei, bot, Boolean(bot) && mitNebel, true, { [ich]: erste, [er]: n }) : parteiwahl(k, bot, n))]));
}
async function neu() { gegnerwahl(); }
async function beginne(datei, bot = null, nebel = false, ausbau = false, parteien = null) { const karte = await hole(`daten/karten/${datei}.json`); speichereListe(IN_PARTIE, []); p = { bot: bot && { ...bot, saat: Date.now() % 1000003 }, zustand: R.neuePartie(karte, datei, { nebel, ausbau: ausbau && Boolean(karte.bunker ?? karte.ausbau), parteien }), schritt: 'zug', zuege: [], angriffe: [], letzte: null }; wahl = ziel = fremd = null; sichere(); await sicher(buehne); if (ansicht) einstieg(); }
function einstieg() {
  const ich = p.bot?.seite === 'A' ? 'B' : 'A', fabrik = p.zustand.gebaeude.some(g => g.art === 'fabrik'), wer = p.zustand.partei ? typ(p.zustand.einheiten.find(u => u.seite === ich && typ(u).einnehmen)).name : ich === 'A' ? 'Kundschaftertrupp' : 'Bergungsroboter';
  const schritt = ich === 'B' ? 'Der Computer hat seinen ersten Zug schon verdeckt geplant. Wähle Ziele, falls ein Gegner in Reichweite ist, und tippe auf „Fertig“. Danach bewegst du.'
    : `Tippe eine leuchtende Einheit an, dann ein blaues Feld, dann „Bestätigen“. ${p.bot ? 'Mit „Fertig“ läuft der Kampf ab.' : `Danach gibst du das Gerät an die ${SEITE.B.name} weiter.`}`;
  blatt(`<h2>${p.bot ? `${SEITE[ich].zeichen} Du führst die ${SEITE[ich].name}` : `▲ ${SEITE.A.name} beginnen`}</h2><p>Ziel: Bring deinen <b>${wer}</b> ins feindliche HQ ${ich === 'A' ? 'oben' : 'unten'} auf der Karte, oder zerstöre alles. Schütze dabei dein eigenes HQ ${ich === 'A' ? 'unten' : 'oben'}.</p>${fabrik ? `<p><b>Neu auf dieser Karte:</b> Tippe deine Fabrik (F) an, um Einheiten zu bauen. Freie Gebäude (grau) nimmt dein ${wer} ein. Eine Mine (M) bringt am meisten Material.</p>` : ''}${p.zustand.partei ? `<p><b>Probe:</b> Nimm zuerst ${SONDER[Object.keys(SONDER).find(a => R.SONDERBAU[a] === p.zustand.partei[ich])][0]} ein und halte das Gebäude ${R.HALTEN} Runden. Dann kannst du dort deine Sondereinheit bauen. Der Gegner sieht den Bau und du seinen.</p>` : ''}${p.zustand.meer ? '<p><b>Probe:</b> Zum feindlichen Ufer kommen Bodeneinheiten nur mit dem Landungsboot. Schiffe baust du im Hafen. Flieger halten über tiefem Meer (dunkelblau) drei Runden durch, dann müssen sie über Land oder auf den Träger. Ein U-Boot mit ≈ am Schild ist getaucht: Der Gegner sieht es nicht.</p>' : ''}${p.zustand.beginn === 'wechsel' ? `<p><b>Wer beginnt:</b> In Runde 1 die ${SEITE.A.name} ▲, in Runde 2 die ${SEITE.B.name} ◆, dann immer abwechselnd. Oben steht, wer die Runde beginnt.</p>` : ''}<p><b>Dein erster Schritt:</b> ${schritt}</p>`, [knopf('Los geht’s', () => { musik(false); zu(); zeichne(); }, { haupt: true })], { durch: true, seite: ich });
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
const neues = m => (m.neu ? `<h3>Neu</h3><ul>${m.neu.map(t => `<li>${t}</li>`).join('')}</ul>` : '');
const auftrag = n => { const m = mission(n); return `<h2>${m.name}</h2><p><b>Auftrag:</b> ${m.auftrag}</p>${m.warnung ? `<p class="ansage">${m.warnung}</p>` : ''}${neues(folgeVon(m, p?.kampagne)?.neu ? { neu: [folgeVon(m, p.kampagne).neu, ...(m.neu ?? [])] } : m)}`; };
const mannschaft = (titel, L) => (L.length ? `<h3>${titel}</h3><ul>${L.map(u => `<li><b>${voll({ ...u, seite: 'A' })}</b>, ${RAENGE[rang(u)]}, ${abschuesse(u)}${technikVon(u).map(k => `, ${k.name}`).join('')}</li>`).join('')}</ul>` : '');
const tafel = L => { const N = L.filter(g => rang(g) >= VETERAN); return N.length ? `<h3>Gedenktafel</h3><ul>${N.map(g => `<li>✝ <b>${voll(g)}</b>, ${mission(g.mission)?.name ?? ''}, Runde ${g.runde}</li>`).join('')}</ul>` : ''; };
/** Startseite der Kampagne: die Weltkarte. frisch ist das eben eroberte Gebiet. */
function kampagne(frisch = null) {
  const k = lieskampagne();
  let roh = null; try { roh = k ? null : localStorage.getItem(KAMPAGNE); } catch { /* ohne Speicher gibt es auch nichts zu retten */ }
  if (roh) return blatt('<h2>Fortschritt nicht lesbar</h2><p>Der gespeicherte Stand der Kampagne ist beschädigt oder stammt aus einer neueren Fassung. Eine aktuelle App kann ihn vielleicht öffnen. Beginnst du neu, bleibt er als Sicherung im Browser liegen.</p>', [
    knopf('Als Datei sichern', () => gibDatei(roh, 'Kampagne')), knopf('Neu beginnen', () => { try { localStorage.setItem(KAMPAGNE + '.defekt', roh); localStorage.removeItem(KAMPAGNE); } catch { return meldung('Nicht gespeichert', 'Der Browser hat keinen Platz mehr. Sichere den Stand zuerst als Datei.', () => kampagne()); } kampagne(); }), knopf('Zurück', start, { haupt: true })]);
  if (!k) {
    if (!navigator.connection?.saveData) bereite('intro'); // langer Film: lädt schon, während der Spieler die Stärke wählt
    blatt(`<h2>Kampagne</h2><p>Fünf Akte, von der ersten Erkundung bis zur letzten Schlacht. Wer überlebt, sammelt Erfahrung und kommt in die nächste mit. Wer fällt, ist verloren.</p><p>Wie stark soll der Gegner sein?</p><div class="karten" id="wahlen"></div>`, [knopf('Videos', () => filmliste()), knopf('Zurück', start, { haupt: true })]);
    return auswahl('wahlen', [['Leicht', 'Für die Geschichte.', 'leicht'], ['Mittel', 'Verzeiht wenige Fehler.', 'mittel'], ['Schwer', 'Denkt voraus.', 'schwer']].map(([t, x, stufe]) => [t, x, () => {
      const n = { erledigt: [], stufe, stand: neueKampagne('A'), bilanz: {} }; try { localStorage.removeItem(EINSATZ); } catch { /* dann gibt es auch keinen */ } merke(n); speichereListe(FREI, freigespielt(liste(FREI), gesehen())); speichereGesehen([]); film('intro', () => kampagne());
    }]));
  }
  const e = leseStand(EINSATZ)?.partie, laeuft = e?.kampagne && !erledigt(k, e.kampagne.mission) && (e.schritt !== 'ende' || e.zustand.sieger === 'A' || (unumkehrbar(e) && !k.sprengkopf)) ? e : null, n = naechste(k, MISSIONEN);
  const zahl = neben => { const L = MISSIONEN.filter(m => Boolean(m.neben) === neben); return [L.filter(m => erledigt(k, m.datei)).length, L.length]; }, [g, G] = zahl(false), [o, O] = zahl(true), B = Object.values(besitz(k, MISSIONEN)), wieviele = q => B.filter(b => b === q).length;
  const zurueck = knopf('Zurück zur Karte', () => kampagne(), { haupt: true }), seite = html => () => blatt(html, [zurueck]), leute = k.stand.kader.filter(u => rang(u) > 0);
  blatt(`<h2>${AKTE[offenePflicht(k, MISSIONEN)?.akt] ?? 'Der Befehl ist zu Ende'}</h2><p class="stand"><span><i style="background:#2f7fe6"></i>Erobert <b>${wieviele('A') - 1} von ${B.length - 1}</b></span>${wieviele('B') ? `<span><i style="background:#c22d17"></i>Maschinen <b>${wieviele('B')}</b></span>` : ''}${wieviele('P') ? `<span><i style="background:#3fae3a"></i>Pflanzen <b>${wieviele('P')}</b></span>` : ''}</p><p class="stand"><span>Geschichte <b>${g}/${G}</b></span>${O ? `<span>Nebenkämpfe <b>${o}/${O}</b></span>` : ''}<span>Funde <b>${k.stand.funde?.length ?? 0}/${FUNDE}</b></span><span>Gegner <b>${STAERKE[k.stufe]}</b></span></p><div id="ort"></div>`, [
    ...(n ? [] : [knopf('Abspann ansehen', () => abspann(k.stand), { haupt: true })]),
    ...(leute.length || k.stand.technik?.length || k.stand.funde?.length ? [knopf('Truppe und Forschung', seite(`<h2>Truppe und Forschung</h2>${mannschaft('Deine Veteranen', leute)}${k.stand.technik?.length ? `<h3>Erforscht</h3><ul>${k.stand.technik.map(n => `<li><b>${D.technik[n].name}</b>: ${D.technik[n].text}</li>`).join('')}</ul>` : ''}${fundliste(k.stand)}`))] : []),
    ...(tafel(k.stand.tafel) ? [knopf('Gedenktafel', seite(tafel(k.stand.tafel)))] : []),
    knopf('Videos', () => filmliste()),
    knopf('Kampagne löschen', () => blatt('<h2>Ganze Kampagne löschen?</h2><p>Alle eroberten Gebiete, Veteranen und die Gedenktafel gehen verloren. Du fängst wieder bei der ersten Mission an.</p>', [knopf('Alles löschen', () => { if (erledigt(k, 'm10')) speichereListe(FREI, freigespielt(liste(FREI), ['sieg'])); localStorage.removeItem(KAMPAGNE); localStorage.removeItem(EINSATZ); kampagne(); }), knopf('Abbrechen', () => kampagne(), { haupt: true })])),
    knopf('Zurück', start),
  ]);
  const zeige = name => {
    const m = mission(name), wie = m ? lage(k, m, MISSIONEN, laeuft?.kampagne.mission) : null, q = k.bilanz[name], hier = laeuft?.kampagne.mission === name, tot = tafel(k.stand.tafel.filter(g => g.mission === name)).replace('Gedenktafel', 'Hier gefallen');
    const ziel = laeuft ? mission(laeuft.kampagne.mission) : n, weiter = () => { if (ziel) $('ort').append(knopf(`Weiter: ${ziel.name}`, () => zeige(ziel.datei), { haupt: true })); }; // wo nichts zu tun ist, geht es hier zum laufenden Kampf oder zur nächsten Mission
    welt.waehle(name);
    if (!m) { $('ort').innerHTML = `<h3>${ORTE[name].name}</h3><p>Hier sind wir aufgewacht. Von hier geht es nach Norden.</p>`; return weiter(); }
    if (wie === 'verloren') { $('ort').innerHTML = `<h3>${m.name}</h3><p>Der Sprengkopf hat in unserem Lager gezündet. Dorthin geht niemand mehr zurück.</p>${tot}`; $('ort').append(knopf('Was dort geschah', () => blatt(`<h2>${m.name}</h2>${absaetze(m.lager)}`, [zurueck]))); return weiter(); }
    if (wie === 'gesperrt') { $('ort').innerHTML = '<h3>Unbekanntes Gebiet</h3><p>So weit sind wir noch nicht.</p>'; return weiter(); }
    $('ort').innerHTML = `<h3>${m.name}</h3>${wie === 'erledigt' ? `<p>Erobert${q ? ` in ${q.runde} Runden. Verluste: ${q.verluste}, Abschüsse: ${q.abschuesse}.` : '.'}</p>${k.stand.funde?.includes(name) ? `<p><b>Gesichert:</b> ${FUNDTEXT[name]}</p>` : ''}${tot}` : `<p><b>Auftrag:</b> ${m.auftrag}</p>${m.neben ? `<p><b>Belohnung:</b> ${m.lohn}</p>` : ''}${m.warnung ? `<p class="ansage">${m.warnung}</p>` : ''}`}`;
    if (wie === 'erledigt') weiter();
    if (wie === 'erledigt') return $('ort').append(knopf('Was dort geschah', () => blatt(`<h2>${m.name}</h2>${absaetze(m.sieg)}`, [zurueck])));
    if (hier) $('ort').append(knopf(laeuft.schritt === 'ende' ? 'Ergebnis ansehen' : `Fortsetzen (Runde ${laeuft.zustand.runde})`, () => spieleStand(laeuft), { haupt: true }));
    if (unumkehrbar(laeuft)) { if (!hier) weiter(); return; } // Der Zünder läuft im eigenen Lager: erst dieser Kampf, dann alles andere
    const los = () => besprechung(k, name);
    $('ort').append(knopf(hier ? 'Mission von vorn' : 'Mission beginnen', laeuft && !hier ? () => blatt(`<h2>Laufenden Kampf abbrechen?</h2><p>„${mission(laeuft.kampagne.mission).name}“ ist noch nicht entschieden. Beginnst du hier, musst du dort von vorn anfangen.</p>`, [knopf('Hier beginnen', los), zurueck]) : los, { haupt: !hier }));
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
  const { videos, gesamt } = alleFilme ? { videos: Object.keys(FILME).map(n => ({ film: n, titel: FILME[n].name + (FILME[`${n}_lang`] ? ' (kurz)' : '') })), gesamt: Object.keys(FILME).length } : videoliste({ filme: FILME, frei: freigespielt(liste(FREI), gesehen(), liste(IN_PARTIE), liste(JE)), je: liste(JE) });
  const K = videos.map(v => knopf(v.titel, () => film(v.film, () => { if (zurueck === start) musik(true); filmliste(zurueck); }))), reihen = [];
  for (let i = 0; i < K.length; i += 2) reihen.push(K[i + 1] ? paar(K[i], K[i + 1]) : K[i]);
  blatt(`<h2>Videos</h2><p>${videos.length} von ${gesamt} freigespielt.${videos.length < gesamt ? ' Weitere kommen in der Kampagne und in Einzelpartien dazu.' : ''}</p>`, [...reihen, knopf(kurzText(), () => { schalteKurz(); filmliste(zurueck); }), knopf('Zurück', zurueck, { haupt: true })]);
}
// ---- Kurze Clips zu besonderen Momenten: je Kampagne oder Einzelpartie höchstens einmal von selbst ----
const FREI = `${VORSATZ}.filme.frei`; // bleibt auch, wenn eine neue Kampagne GESEHEN leert
const IN_PARTIE = `${VORSATZ}.filme.partie`, JE = `${VORSATZ}.filme.kurz`, KURZ = `${VORSATZ}.kurzfilme`; // JE merkt sich alle je gezeigten Clips, nur diese stehen in der Filmliste
/** War der Spieler schon einmal im Kern der Maschinen? Gilt auch nach dem Löschen der Kampagne weiter. */
const imKern = () => kenntKern(freigespielt(liste(FREI), gesehen(), liste(IN_PARTIE), liste(JE)), lieskampagne()?.erledigt);
const kurzAn = () => { try { return (localStorage.getItem(KURZ) ?? (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'aus' : 'an')) === 'an'; } catch { return true; } };
const schalteKurz = () => { try { localStorage.setItem(KURZ, kurzAn() ? 'aus' : 'an'); } catch { /* ohne Speicher bleibt es, wie es ist */ } };
const kurzText = () => `Kurze Filme: ${kurzAn() ? 'an' : 'aus'}`;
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
const ZWEIGE = { pioniere: 'Pioniere', waffen: 'Waffen', buendnis: 'Bündnis' };
const danach = n => { const L = Object.values(D.technik).filter(t => t.nach === n).map(t => t.name); return L.length ? `<br><i>Danach möglich: ${L.join(', ')}</i>` : ''; };
/** Vor der Mission: offene Forschung und Spezialitäten vergeben. Liefert true, solange noch etwas zu wählen ist. */
function vorbereitung(k, name) {
  const waehle = (html, L, tu, vorher = null) => { blatt(`${html}<div class="karten" id="wahlen"></div>`, [knopf('Zurück', () => kampagne())]); auswahl('wahlen', L.map(([n, t]) => [t.name, t.text, async () => { await vorher?.(n); besprechung({ ...k, stand: tu(n) }, name); }])); return true; }; // Gespeichert wird erst mit „Los geht’s“, sonst überschriebe ein laufender Einsatz die Wahl
  const akt = mission(name).akt, offen = erforschbar(k.stand, D.technik, akt), zahl = k.stand.forschung ?? 0;
  if (zahl > 0 && offen.length) return waehle(`<h2>Forschung</h2><p>Aus den Laboren: ${zahl === 1 ? 'Ein Projekt' : `${zahl} Projekte`}. Was du wählst, gilt für den Rest der Kampagne, auch für neu gebaute Einheiten.</p>`,
    Object.keys(ZWEIGE).flatMap(z => offen.filter(([, t]) => t.zweig === z)).map(([n, t]) => [n, { name: `${ZWEIGE[t.zweig]}: ${t.name}`, text: t.text + danach(n) }]), n => forsche(k.stand, n), n => clip(`forschung_${D.technik[n].zweig}`, `Erforscht: ${D.technik[n].name}`, true));
  const i = akt >= 1 ? k.stand.kader.findIndex(u => spezialitaeten(u, D.technik).length) : -1;
  if (i < 0) return false;
  const u = k.stand.kader[i];
  return waehle(`<h2>${u.kann?.length ? 'Eine Legende wählt ihre zweite Spezialität' : 'Eine Elite wählt ihre Spezialität'}</h2><p><b>${voll({ ...u, seite: 'A' })}</b>, ${abschuesse(u)}. Die Wahl gilt für immer.</p>`, spezialitaeten(u, D.technik), n => spezialisiere(k.stand, i, n));
}
/** Spielt einen Film, der in dieser Kampagne noch nicht lief, beim allerersten Mal in der Kinofassung. Liefert true, wenn er läuft. */
const einmal = (name, danach) => { if (!name || gesehen().includes(name)) return false; const f = jetzt(name); speichereGesehen([...gesehen(), name]); if (f !== name) speichereListe(JE, [...liste(JE), f]); film(f, danach); return true; };
const fundliste = stand => (stand.funde?.length ? `<h3>Funde: ${stand.funde.length} von ${FUNDE}</h3><ul>${stand.funde.filter(n => FUNDTEXT[n]).map(n => `<li>${FUNDTEXT[n]}</li>`).join('')}</ul>` : '');
function besprechung(k, name) {
  if (vorbereitung(k, name)) return;
  const m = mission(name), scheu = m.scheu && (k.stand.funde?.length ?? 0) < FUNDE;
  if (einmal(scheu ? m.scheu.film : m.film, () => besprechung(k, name))) return;
  const folge = folgeVon(m, k), vor = [...(folge ? [folge.vor] : []), ...m.vor, ...(scheu ? [m.scheu.text] : [])];
  erzaehle(`<h2>${m.name}</h2>${absaetze(vor)}<p><b>Auftrag:</b> ${m.auftrag}</p>${m.warnung ? `<p class="ansage">${m.warnung}</p>` : ''}${neues({ neu: folge?.neu || m.neu ? [...(folge?.neu ? [folge.neu] : []), ...(m.neu ?? [])] : null })}`, [knopf('Los geht’s', () => sicher(async () => {
    const karte = nachSprengkopf(fuerStufe(await hole(`daten/missionen/${m.datei}.json`), k.stufe), k.sprengkopf), { zustand, reserve } = stelleAuf(k.stand, R.neuePartie(karte, m.datei), karte, D.technik);
    p = { bot: { seite: 'B', stufe: k.stufe, saat: Date.now() % 1000003 }, kampagne: { ...k, mission: name, reserve }, zustand, schritt: 'zug', zuege: [], angriffe: [], letzte: null };
    merke(k); wahl = ziel = fremd = null; sichere(); await buehne();
  }), { haupt: true }), knopf('Zurück', () => kampagne())]);
}
/** Nach jeder Mission. Rechnet immer vom Stand bei Missionsbeginn aus, darf also mehrmals laufen. */
function missionsende() {
  const z = p.zustand, k = p.kampagne, m = mission(k.mission), sieg = z.sieger === 'A';
  const kampf = p.letzte && z.grund !== 'aufgegeben' ? [knopf('Letzten Kampf ansehen', async () => { zu(); await wiederhole(); siegerblatt(); })] : [];
  const { mission: _, reserve: __, ...alt } = k;
  const neuVerloren = n => (n.stand.verloren ?? []).filter(t => !k.stand.verloren?.includes(t));
  if (z.grund === 'lager') { // Kein zweiter Versuch: Was auf der Karte war, ist weg, die Kampagne geht weiter
    const nach = nachZuendung({ ...alt, stand: nachVerlust(k.stand, z, k.reserve, k.mission, D.einheiten) }, 'lager'); merke(nach);
    if (einmal(m.filmLager, () => { musik(stueck()); missionsende(); })) return;
    return erzaehle(`<h2>${m.name}: verloren</h2><p>${GRUND.lager} Runde ${z.runde}.</p>${absaetze(m.lager)}<p class="ansage">Alle Einheiten auf dieser Karte sind verloren. Die Mission lässt sich nicht wiederholen. ${nach.stand.kader.length ? 'Wer in Reserve war, zieht mit dir weiter.' : 'Der Marsch geht weiter.'}</p>${fuerImmerWeg(neuVerloren(nach))}${mannschaft('In Reserve geblieben', nach.stand.kader.filter(u => rang(u) > 0))}${gedenken({ gefallene: z.gefallene.filter(g => g.seite === 'A') })}`, [knopf('Zur Weltkarte', () => kampagne(k.mission), { haupt: true }), ...kampf, knopf('Startbildschirm', start)], { durch: true, seite: 'B' });
  }
  if (!sieg) return erzaehle(`<h2>Mission verloren</h2><p>${z.grund === 'aufgegeben' ? 'Du hast die Mission aufgegeben.' : GRUND[z.grund]}</p>${absaetze([m.niederlage])}`, [knopf('Mission von vorn', () => besprechung(alt, k.mission), { haupt: true }), ...kampf, knopf('Zur Weltkarte', () => kampagne())], { durch: true, seite: 'B' });
  const gewonnen = nachSieg(k, k.mission, belohne(nachMission(k.stand, z, k.reserve, k.mission), m.preis), bilanzVon(z, 'A')), neu = z.grund === 'festung' ? nachZuendung(gewonnen, 'festung') : gewonnen, n = naechste(neu, MISSIONEN);
  merke(neu);
  if (einmal(m.filmSieg, () => { musik(stueck()); missionsende(); })) return;
  const amEnde = clipNachMission(m); if (amEnde && faellig(amEnde)) { const q = p; return clip(amEnde).then(() => { if (p === q) zeigeSieg(); }); }
  zeigeSieg();
  function zeigeSieg() {
  erzaehle(`<h2>${m.warnung ? '' : '▲ '}${m.name}: ${m.warnung ? 'vorbei' : 'geschafft'}</h2><p>${GRUND[z.grund]} Runde ${z.runde}.</p>${absaetze(m.sieg)}${m.neben ? `<p><b>Belohnung:</b> ${m.lohn}</p>` : ''}${z.fund?.gesichert ? `<p><b>Gesichert:</b> ${FUNDTEXT[m.datei]}</p>` : ''}${fuerImmerWeg(neuVerloren(neu))}${mannschaft('Kommen mit', neu.stand.kader.filter(u => rang(u) > 0))}${gedenken({ gefallene: z.gefallene.filter(g => g.seite === 'A') })}`,
    [n || m.neben ? knopf('Zur Weltkarte', () => kampagne(k.mission), { haupt: true }) : knopf('Ende der Kampagne', () => abspann(neu.stand), { haupt: true }), ...kampf, knopf('Startbildschirm', start)], { durch: true, seite: 'A' });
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
  if (!vorab) { musik(false); blatt('<h2>Einen Moment …</h2>', [knopf('Überspringen', () => schluss())]); }
  const kurz = Boolean(vorab); let fertig = false, url = null, nr = 0, zeile = '';
  const hoch = matchMedia('(orientation:portrait)');
  const d = document.createElement('div'), v = document.createElement('video'), t = document.createElement('p');
  const zeilen = text ? (FILME[name].text.length ? FILME[name].text : [[.4, 1]]).map(([s, z]) => [s, z && text]) : FILME[name].text; // text ersetzt den Untertitel, die Zeiten bleiben
  const schluss = () => { if (fertig) return; fertig = true; hoch.onchange = null; lauscheAus(); clearTimeout(wache); v.pause(); d.remove(); if (url) URL.revokeObjectURL(url); danach(); };
  d.className = 'intro'; v.playsInline = true; v.muted = !tonAn(); v.onended = v.onerror = schluss;
  const ohneCursor = Boolean(FILME[name]?.ohneCursor); t.className = 'terminal'; t.hidden = ohneCursor;
  v.ontimeupdate = () => { const neu = [...zeilen].reverse().find(([s]) => v.currentTime >= s)?.[1] ?? ''; if (neu !== zeile) { zeile = t.textContent = neu; t.hidden = !neu && ohneCursor; if (!t.hidden) blendeEin([t]); } };
  const los = knopf('▶ Abspielen', () => { los.hidden = true; v.play().catch(schluss); }); los.hidden = true;
  const weg = knopf('Überspringen', schluss); weg.className = 'weg'; d.append(v, t, los, weg);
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
  const name = u => voll({ ...u, seite: 'A' }), wo = g => `${mission(g.mission)?.name ?? ''}, Runde ${g.runde}`;
  const teil = (titel, L) => (L.length ? `<h3>${titel}</h3>${L.map(([a, b]) => `<p>${a}${b ? `<small>${b}</small>` : ''}</p>`).join('')}` : '');
  const veteranen = stand.kader.filter(u => rang(u) >= VETERAN).sort((a, b) => b.ep - a.ep), andere = stand.kader.length - veteranen.length;
  const d = document.createElement('div'), rolle = document.createElement('div');
  d.className = 'intro abspann'; rolle.className = 'rolle';
  rolle.innerHTML = `<h1>BATTLE</h1><p class="von"><small>Ein Spiel von</small>MrMarco74</p>${AKTE.map((a, i) => teil(a, MISSIONEN.filter(m => m.akt === i).map(m => [m.name]))).join('')}`
    + teil('Heimgekehrt', [...veteranen.map(u => [name(u), `${RAENGE[rang(u)]}, ${abschuesse(u)}`]), ...(andere > 0 ? [[`${veteranen.length ? 'und ' : ''}${andere === 1 ? 'eine weitere Einheit' : `${andere} weitere Einheiten`}`]] : [])])
    + teil('Geblieben', stand.tafel.map(g => [name(g), wo(g)]))
    + teil('Werkzeuge', [['three.js', '3D-Darstellung'], ['VT323', 'Schrift'], ['Claude Code', 'Programm, mit KI geschrieben'], ['Krea 2 und LTX-2.5', 'Bilder und Filme, mit KI erzeugt'], ['Lyria von Google', 'Musik, mit KI erzeugt'], ['ElevenLabs', 'Geräusche, mit KI erzeugt']])
    + '<p class="gruss">Danke fürs Spielen.</p>';
  let fertig = false, y = 0, vor = 0, haelt = false, unten = 0;
  const schluss = () => { if (fertig) return; fertig = true; d.remove(); musik(false); if (!einmal('mond', () => kampagne('m10'))) kampagne('m10'); };
  const weg = knopf('Überspringen', schluss); weg.className = 'weg';
  d.append(rolle, weg); document.body.append(d); musik(true);
  rolle.onpointerdown = () => { haelt = true; };
  rolle.onpointerup = rolle.onpointercancel = () => { haelt = false; };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { rolle.scrollTop = rolle.clientHeight * .8; weg.textContent = 'Weiter'; return; }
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
  const frisch = () => (alt && alt.schritt !== 'ende' ? blatt('<h2>Neue Partie?</h2><p>Die laufende Partie wird dabei überschrieben.</p>', [knopf('Neu beginnen', neu), knopf('Abbrechen', start, { haupt: true })]) : neu());
  const m = musikknopf(); musik(true);
  blatt(`<h1><img src="bilder/schriftzug.webp" alt="BATTLE" width="990" height="713"></h1>${speicherfehler ? '<p>Achtung: Dieser Browser speichert nichts, die Partie geht beim Schließen verloren.</p>' : ''}`, [
    ...(alt ? [knopf(`Fortsetzen (Runde ${alt.zustand.runde})`, () => spieleStand(alt), { haupt: true })] : []),
    knopf(lieskampagne() ? 'Kampagne fortsetzen' : 'Kampagne', () => kampagne(), { haupt: !alt }),
    knopf('Einzelpartie', frisch),
    knopf(`Fernpartie${fern.wieviele() ? ` (${fern.wieviele()}× du dran)` : ''}`, () => sicher(fern.oeffne)),
    paar(knopf('Spielstände', () => staende(start)), knopf('Einheiten', () => lexikon(start))),
    paar(knopf('Hilfe', () => hilfe(start)), m),
    ...stilknopf(start, false),
    paar(knopf('Videos', () => filmliste(start)), knopf('App aktualisieren', aktualisiere)),
  ]);
  const fuss = document.createElement('small'), oben = $('blatt').querySelector('h1'); fuss.id = 'fassung'; $('blatt').firstElementChild.append(fuss);
  const stand = () => { const e = $('fassung'); if (e) e.textContent = [VERSION, pwa.standText()].filter(Boolean).join(' · '); };
  pwa.beiStand(stand); stand();
  const kaputt = leseStand(ABLAGE);
  if (kaputt?.mangel) { const d = document.createElement('p'); d.textContent = kaputt.mangel; oben.after(d, knopf('Alten Stand als Datei sichern', () => gibDatei(kaputt.roh, 'alter Stand'))); }
  if (pwa.kannInstallieren()) { const d = document.createElement('p'); d.textContent = 'Als App: in Safari auf „Teilen“, dann „Zum Home-Bildschirm“.'; oben.after(d); }
  $('blatt').classList.add('titel');
}
const fehler = e => { console.error(e); blatt('<h2>Das hat nicht geklappt</h2><p></p>', [knopf('Neu laden', () => location.reload(), { haupt: true })]); $('blatt').querySelector('p').textContent = e.message; };
const sicher = async f => { try { await f(); } catch (e) { fehler(e); } };

document.addEventListener('gesturestart', e => e.preventDefault());
$('menue').onclick = menue;
// Auf dem Handy sind die Leisten knapp, Antippen klappt sie auf (app/stil.css). Am Rechner ändert die Klasse nichts.
for (const [ort, ziel] of [['kopf', 'kopf'], ['info', 'fuss']]) $(ort).addEventListener('click', e => { if (!e.target.closest('button')) $(ziel).classList.toggle('auf'); });
setInterval(() => { if (ansicht) { $('bps').textContent = `${ansicht.bps} B/s`; if ($('tempo')) $('tempo').textContent = `${ansicht.bps} Bilder je Sekunde`; } }, 1000);
sicher(async () => {
  const [einheiten, gelaende, technik] = await Promise.all(['einheiten', 'gelaende', 'technik'].map(n => hole(`daten/${n}.json`)));
  D = { einheiten, gelaende, technik }; R = macheRegeln(D);
  fern = macheFernspiel({ D, R, SEITE, KARTEN, blatt, knopf, setze, auswahl, hole, zu, ton, start, siegerblatt, loese: () => sicher(loese), wiederhole, get p() { return p; },
    spiele: spieleStand, ruhe: () => { ansicht.markiere(); ansicht.nebel(null); ansicht.zeige(p.zustand); ansicht.nacht(R.istNacht(p.zustand)); $('kopf').hidden = $('fuss').hidden = true; } });
  await zieheAn(); start(); kehreZurueck(); pwa.registriere();
});
// Für automatische Prüfungen
window.battle = { get p() { return p; }, get R() { return R; }, get spielt() { return spielt; }, get ansicht() { return ansicht; } };
