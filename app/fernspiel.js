// Oberfläche der Fernpartie: zu zweit über einen Ordner, den zum Beispiel Syncthing abgleicht, auch zeitversetzt.
// Jeder legt je Phase einen verschlüsselten Plan ab. Liegen beide vor, rechnet jedes Gerät die Phase selbst aus.
import { tx, txMeldung } from './sprache.js';
import * as F from './fern.js';
import { mangel } from './staende.js';
import { VORSATZ } from './vorsatz.js';

const VORNE = `${VORSATZ}.fern.`, HANDY = `${VORSATZ}.handy`, BEITRITT = `${VORSATZ}.beitritt`, TAKT = 15000;
const GRUENDE = {
  ablage: tx('In den Ordner lässt sich nicht schreiben.'), unbekannt: tx('Diese Partie liegt nicht im Ordner. Stimmt der Code, und hat Syncthing schon abgeglichen?'),
  voll: tx('In dieser Partie spielen schon zwei.'), code: tx('Der Code passt nicht zu dieser Partie.'),
  fassung: tx('Dein Mitspieler hat eine andere Fassung des Spiels. Bringt beide auf denselben Stand.'),
  plan: tx('Der Plan deines Mitspielers ist beschädigt oder nicht erlaubt. Diese Partie lässt sich nicht fortsetzen.') };
const grund = f => GRUENDE[f] ?? tx`Das ging nicht: ${f}`;
export const geht = () => 'showDirectoryPicker' in window && Boolean(globalThis.crypto?.subtle);

// ---- Der gewählte Ordner bleibt im Browser gemerkt, die Freigabe fragt er je nach Einstellung neu ----
const bank = (art, tu) => new Promise((gut, schlecht) => {
  const r = indexedDB.open(VORSATZ, 1); r.onupgradeneeded = () => r.result.createObjectStore('ablage'); r.onerror = () => schlecht(r.error);
  r.onsuccess = () => { const q = tu(r.result.transaction('ablage', art).objectStore('ablage')); q.onsuccess = () => { r.result.close(); gut(q.result); }; q.onerror = () => { r.result.close(); schlecht(q.error); }; };
});
const FREI = { mode: 'readwrite' };
const lies = async (h, name) => { try { const d = await (await h.getFileHandle(name)).getFile(); return d.size > F.HOECHSTENS ? '' : await d.text(); } catch (e) { if (e.name === 'NotFoundError') return ''; throw e; } };
const schreib = async (h, name, text) => { const w = await (await h.getFileHandle(name, { create: true })).createWritable(); await w.write(text); await w.close(); };
const zugang = h => ({ name: h.name, lies: n => lies(h, n), schreib: (n, t) => schreib(h, n, t) });

/** s: Zugriff auf das Spiel, siehe app.js */
export function macheFernspiel(s) {
  const { blatt, knopf, setze, auswahl, SEITE, KARTEN } = s, $ = id => document.getElementById(id);
  let ordner = null;
  // Wer nach dem Warten nicht mehr sein eigenes Blatt vorn sieht, hört auf
  const zeige = (...a) => { blatt(...a); return $('blatt').firstElementChild; }, vorn = n => n === $('blatt').firstElementChild;
  const tue = f => f().catch(e => { console.error(e); meldung(tx('Das ging nicht'), txMeldung(e.message), s.start); });
  const zurueck = (tu, haupt = false) => knopf(tx('Zurück'), tu, { haupt });
  const meldung = (titel, text, danach, mehr = []) => { zeige('<h2></h2><p></p>', [...mehr, zurueck(danach, !mehr.length)]); setze({ h2: titel, p: text }); };
  const warteblatt = titel => { const n = zeige('<h2></h2>', []); setze({ h2: titel }); return n; };
  const gegner = x => (x === 'A' ? 'B' : 'A'), karte = q => KARTEN.find(k => k.datei === q.zustand.karte)?.name ?? q.zustand.karte;

  // ---- Gespeicherte Partien ----
  const ort = q => VORNE + q.fern.kennung;
  const sichere = q => localStorage.setItem(ort(q), JSON.stringify(q));
  const formGut = f => f && [f.code, f.token, f.kennung].every(t => typeof t === 'string') && [0, 1].includes(f.platz) && ['A', 'B'].includes(f.seite) && Number.isInteger(f.phase);
  function partien() {
    const L = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!k.startsWith(VORNE)) continue;
      try { const q = JSON.parse(localStorage.getItem(k)); if (formGut(q.fern) && !mangel(q.schritt === 'warten' ? { ...q, schritt: 'zug' } : q, s.D, KARTEN.map(e => e.datei))) L.push(q); } catch { /* unlesbar: überspringen */ }
    }
    return L.sort((a, b) => a.fern.kennung.localeCompare(b.fern.kennung));
  }
  const status = q => (q.schritt === 'ende' ? tx('Beendet') : q.schritt === 'warten' ? tx('Wartet auf deinen Mitspieler') : tx('Du bist dran'));
  const thema = () => { const t = localStorage.getItem(HANDY); return F.themaOk(t) ? t : ''; };

  async function neues(q) {
    if (q.schritt === 'ende') return null;
    await F.meldeHandy(ordner, q.fern, thema());
    const a = await F.frage(ordner, q.fern, 'stand', { phase: q.fern.phase });
    if (q.schritt === 'warten') return a.daten ? tx('Dein Mitspieler hat gespielt') : null;
    return Number.isInteger(a.stups) ? tx`Dein Mitspieler stupst dich an: „${tx(F.SPRUECHE[a.stups])}“` : null;
  }

  // ---- Übersicht und Ordner ----
  async function oeffne() {
    if (!geht()) return meldung(tx('Fernpartie'), tx('Dieser Browser darf nicht auf Ordner zugreifen. Fernpartien gehen in Chrome und Edge, oder mit der Battle-Fassung für Windows, Linux und Steam Deck.'), s.start);
    try {
      const h = ordner?.h ?? await bank('readonly', o => o.get('ordner'));
      if (!h) return ohneOrdner();
      if (await h.queryPermission(FREI) !== 'granted' && await h.requestPermission(FREI) !== 'granted') return ohneOrdner(tx('Battle darf auf den Ordner nicht zugreifen.'));
      ordner = { ...zugang(h), h };
    } catch { return ohneOrdner(tx('Der Ordner lässt sich nicht öffnen.')); }
    return uebersicht();
  }
  function ohneOrdner(text = '') {
    zeige(`<h2>${tx('Fernpartie')}</h2><p></p><p>${tx('Spielt zu zweit auf zwei Geräten, gleichzeitig oder zeitversetzt. Die Züge laufen verschlüsselt über einen Ordner, den zum Beispiel <b>Syncthing</b> auf beiden Geräten abgleicht. Wähle diesen Ordner aus.')}</p>`, [knopf(tx('Ordner wählen'), waehle, { haupt: true }), zurueck(s.start)]);
    setze({ p: text }); if (!text) $('blatt').querySelector('p').remove();
  }
  async function waehle() {
    try { const h = await window.showDirectoryPicker({ id: 'battle', mode: 'readwrite' }); await bank('readwrite', o => o.put(h, 'ordner')); ordner = { ...zugang(h), h }; }
    catch (e) { if (e.name === 'AbortError') return ordner ? uebersicht() : ohneOrdner(); return meldung(tx('Das ging nicht'), txMeldung(e.message), s.start); }
    uebersicht();
  }
  async function uebersicht() {
    const L = partien(), n = zeige(`<h2>${tx('Fernpartie')}</h2><p>${tx('Jeder plant, wann er mag. Sobald beide Pläne da sind, läuft die Phase ab.')}</p><div class="karten" id="partien"></div>`, [
      knopf(tx('Neue Partie anlegen'), neueKarte, { haupt: !L.length }), knopf(tx('Einer Partie beitreten'), () => beitritt()),
      knopf(tx`Ordner: ${ordner.name}`, waehle), knopf(tx`Anstupser aufs Handy: ${thema() ? tx('an') : tx('aus')}`, () => handy()), zurueck(s.start)]);
    auswahl('partien', L.map(q => [tx`${SEITE[q.fern.seite].zeichen} ${karte(q)}, Runde ${q.zustand.runde}`, status(q), () => s.spiele(q)]));
    for (const [i, q] of L.entries()) {
      let t = null; try { t = await neues(q); } catch { /* der nächste Besuch versucht es wieder */ }
      if (!vorn(n)) return;
      if (t) $('partien').children[i].lastChild.textContent = t;
    }
  }

  // ---- Anstupser aufs Handy ----
  function handy(text = '') {
    const t = thema(), stelle = async neu => {
      if (neu) localStorage.setItem(HANDY, neu); else localStorage.removeItem(HANDY);
      for (const q of partien()) if (q.schritt !== 'ende') try { await F.meldeHandy(ordner, q.fern, neu); } catch { /* holt der nächste Besuch nach */ }
      handy();
    };
    if (!t) return zeige(`<h2>${tx('Anstupser aufs Handy')}</h2><p>${tx('Stupst dich dein Mitspieler an, meldet sich dein Handy. Dafür brauchst du die kostenlose App <b>ntfy</b>. Über den Dienst ntfy.sh läuft nur der Spruch, sonst nichts.')}</p>`, [knopf(tx('Einschalten'), () => stelle(F.neuesThema()), { haupt: true }), zurueck(uebersicht)]);
    zeige(`<h2>${tx('Anstupser aufs Handy')}</h2><ol><li>${tx('Installiere auf dem Handy die App <b>ntfy</b>.')}</li><li>${tx('Tippe dort auf <b>+</b> und trag dieses Thema ein:')}<br><code class="code"></code></li><li>${tx('Schick dir von hier eine Testnachricht.')}</li></ol><p></p>`, [
      knopf(tx('Testnachricht schicken'), async () => { const n = warteblatt(tx('Wird geschickt …')), gut = await F.klingle(t, tx('Test: Hier kommen deine Anstupser an.')); if (vorn(n)) handy(gut ? tx('Verschickt. Dein Handy sollte sich gleich melden.') : tx('ntfy.sh ist gerade nicht erreichbar.')); }, { haupt: true }),
      knopf(tx('Ausschalten'), () => stelle('')), zurueck(uebersicht)]);
    setze({ code: t, 'p:last-of-type': text });
  }

  // ---- Anlegen und beitreten ----
  function neueKarte() { zeige(`<h2>${tx('Welche Karte?')}</h2><div class="karten" id="wahlen"></div>`, [zurueck(uebersicht, true)]); auswahl('wahlen', KARTEN.map(k => [k.name, k.text, () => neueSeite(k.datei)])); }
  function neueSeite(k) {
    zeige(`<h2>${tx('Welche Seite führst du?')}</h2><div class="karten" id="wahlen"></div>`, [zurueck(neueKarte, true)]);
    auswahl('wahlen', [[tx('▲ Menschen'), tx('Bewegen in der ersten Runde zuerst.'), () => tue(() => legeAn(k, 'A'))], [tx('◆ Maschinen'), tx('Greifen in der ersten Runde zuerst an.'), () => tue(() => legeAn(k, 'B'))]]);
  }
  const partie = async (code, token, platz, seite, k, plan, zustand = s.R.neuePartie(plan, k)) => ({ bot: null, zustand, schritt: s.R.ziehende(zustand) === seite ? 'zug' : 'angriff', zuege: [], angriffe: [], freunde: null, letzte: null,
    fern: { code, kennung: (await F.kennung(code)).slice(0, 16), token, platz, seite, phase: 1, umschlag: null, gesendet: false, aufgabe: false, da: platz === 1 } });
  async function legeAn(k, seite) {
    const n = warteblatt(tx('Partie wird angelegt …')), plan = await s.hole(`daten/karten/${k}.json`), q = await partie(F.neuerCode(), F.neuesToken(), 0, seite, k, plan);
    const a = await F.frage(ordner, q.fern, 'anlegen', { kopf: await F.packe(q.fern.code, 'kopf', { karte: k, seite, regeln: await F.regelstand(s.D, plan) }) });
    if (!vorn(n)) return;
    if (a.fehler) return meldung(tx('Nicht angelegt'), grund(a.fehler), uebersicht);
    sichere(q); zeigeCode(q, () => s.spiele(q));
  }
  function zeigeCode(q, danach) {
    const k = knopf(tx('Code kopieren'), async () => { try { await navigator.clipboard.writeText(F.schoen(q.fern.code)); k.textContent = tx('Kopiert'); } catch { k.textContent = tx('Bitte von Hand kopieren'); } });
    zeige(`<h2>${tx('Dein Partiecode')}</h2><p>${tx('Gib diesen Code nur deinem Mitspieler, am besten über einen verschlüsselten Messenger. Nur damit kommt man in die Partie, und nur damit lassen sich die Züge lesen.')}</p><code class="code"></code>`, [knopf(tx('Weiter'), danach, { haupt: true }), k]);
    setze({ code: F.schoen(q.fern.code) });
  }
  function beitritt(text = '') {
    const los = () => { const code = F.putzeCode($('code').value); if (code.length === F.LAENGE) return tue(() => trittBei(code)); beitritt(tx('Der Code hat 16 Zeichen.')); };
    zeige(`<h2>${tx('Partiecode')}</h2><p>${tx('Den 16-stelligen Code bekommst du von deinem Mitspieler.')}</p><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="${tx('Partiecode')}"><p></p>`, [knopf(tx('Beitreten'), los, { haupt: true }), zurueck(uebersicht)]);
    setze({ 'p:last-of-type': text }); $('code').onkeydown = e => { if (e.key === 'Enter') los(); }; $('code').focus();
  }
  async function trittBei(code) {
    const n = warteblatt(tx('Partie wird gesucht …')), nein = f => { if (vorn(n)) meldung(tx('Das klappt nicht'), grund(f), uebersicht, [knopf(tx('Code neu eingeben'), () => beitritt(), { haupt: true })]); };
    const id = (await F.kennung(code)).slice(0, 16);
    if (partien().some(q => q.fern.kennung === id)) return meldung(tx('Schon dabei'), tx('Diese Partie ist in diesem Browser schon eingetragen.'), uebersicht);
    const a = await F.frage(ordner, { code, platz: 1 }, 'schau'); if (a.fehler) return nein(a.fehler);
    const k = await F.oeffne(code, 'kopf', a.kopf);
    if (!k || !KARTEN.some(e => e.datei === k.karte) || !['A', 'B'].includes(k.seite)) return nein('code');
    const plan = await s.hole(`daten/karten/${k.karte}.json`); if (k.regeln !== await F.regelstand(s.D, plan)) return nein('fassung');
    // Das Token vor dem Beitritt sichern: Bricht es danach ab, klappt der zweite Versuch.
    let m = null; try { m = JSON.parse(localStorage.getItem(BEITRITT)); } catch { /* neu */ }
    const token = m?.code === code ? m.token : F.neuesToken(); localStorage.setItem(BEITRITT, JSON.stringify({ code, token }));
    const q = await partie(code, token, 1, gegner(k.seite), k.karte, plan), b = await F.frage(ordner, q.fern, 'beitreten'); if (b.fehler) return nein(b.fehler);
    sichere(q); localStorage.removeItem(BEITRITT); if (vorn(n)) s.spiele(q);
  }

  // ---- Spielen ----
  /** Der eigene Plan steht. Verpackt und gesichert wird vor dem Ablegen, dann ist jede Wiederholung derselbe Umschlag. */
  async function schicke(q) {
    const f = q.fern;
    f.umschlag = await F.packe(f.code, `${f.phase}|${f.seite}`, f.aufgabe ? { aufgabe: true } : { stand: await F.pruefsumme(q.zustand), befehle: q.schritt === 'zug' ? q.zuege : q.angriffe });
    f.gesendet = false; q.schritt = 'warten'; sichere(q); return warte(q);
  }
  const gibAuf = q => { q.fern.aufgabe = true; q.zuege = []; q.angriffe = []; return schicke(q); };
  function naechstePhase(q) { q.fern = { ...q.fern, phase: q.fern.phase + 1, gesendet: false, umschlag: null }; if (q.schritt !== 'ende') q.schritt = s.R.ziehende(q.zustand) === q.fern.seite ? 'zug' : 'angriff'; }
  function beende(q, wer) { q.zustand = s.R.gibAuf(q.zustand, wer); q.schritt = 'ende'; q.zuege = []; q.angriffe = []; sichere(q); return { ende: true }; }

  /** Legt den eigenen Umschlag ab, falls nötig, und holt den fremden: { plan } | { ende } | { fehler } | Stand */
  async function holePlan(q) {
    const f = q.fern; await F.meldeHandy(ordner, f, thema());
    if (!f.gesendet) { const g = await F.frage(ordner, f, 'senden', { phase: f.phase, daten: f.umschlag }); if (g.fehler) return g; f.gesendet = true; if (f.aufgabe) return beende(q, f.seite); sichere(q); }
    const a = await F.frage(ordner, f, 'stand', { phase: f.phase }); if (a.fehler) return a;
    f.da = a.da; if (!a.daten) return a;
    const er = gegner(f.seite), b = await F.oeffne(f.code, `${f.phase}|${er}`, a.daten);
    if (!b || typeof b !== 'object') return { fehler: 'plan' };
    if (b.aufgabe === true) return beende(q, er);
    if (b.stand !== await F.pruefsumme(q.zustand)) return { fehler: 'fassung' };
    const zieht = s.R.ziehende(q.zustand) === er; if (!F.befehleOk(b.befehle, zieht, q.zustand, s.D.einheiten)) return { fehler: 'plan' };
    const zuege = zieht ? b.befehle : q.zuege, angriffe = zieht ? q.angriffe : b.befehle;
    try { s.R.loeseAuf(q.zustand, zuege, angriffe); } catch { return { fehler: 'plan' }; }
    q.zuege = zuege; q.angriffe = angriffe; return { plan: true };
  }
  /** Wartet auf den Mitspieler und sieht regelmäßig nach. Sind beide zugleich da, geht es so ohne Umweg weiter. */
  async function warte(q) {
    s.ruhe(); let alt = null, n = null;
    const male = (text, stupsen) => {
      const bild = `${text}|${stupsen == null ? '' : stupsen === 0}`; if (bild === alt) return; alt = bild;
      const er = gegner(q.fern.seite), std = stupsen > 5400 ? tx`${Math.ceil(stupsen / 3600)} Std.` : tx`${Math.ceil(stupsen / 60)} Min.`;
      n = zeige(`<h2>${tx`Warten auf ${SEITE[er].zeichen} ${SEITE[er].name}`}</h2><p></p>`, [knopf(tx('Jetzt nachsehen'), () => warte(q), { haupt: true }),
        q.fern.da ? knopf(stupsen ? tx`Angestupst, wieder in ${std}` : tx('Anstupsen'), () => sprueche(q), { aus: stupsen !== 0 }) : knopf(tx('Partiecode zeigen'), () => zeigeCode(q, () => warte(q))),
        ...(q.letzte ? [knopf(tx('Letzten Kampf ansehen'), async () => { s.zu(); await s.wiederhole(); warte(q); })] : []),
        knopf(tx('Partie entfernen'), () => entferne(q, () => warte(q))), knopf(tx('Startbildschirm'), s.start)], { durch: true, seite: q.fern.seite });
      setze({ p: text });
    };
    male(tx('Es wird nachgesehen …'), null);
    for (;;) {
      let a; try { a = await holePlan(q); } catch { a = { fehler: 'ablage' }; }
      if (!vorn(n) || s.p !== q) return;
      if (a.ende) return s.siegerblatt();
      if (a.plan) { s.zu(); s.ton('dran'); return s.loese(); }
      male(a.fehler ? grund(a.fehler) : !a.da ? tx('Dein Mitspieler ist noch nicht beigetreten. Schick den Partiecode.') : tx('Dein Plan liegt bereit. Sobald dein Mitspieler fertig ist, laufen beide ab. Du kannst das Spiel schließen und später weiterspielen.'), a.stupsen ?? null);
      if (['plan', 'fassung'].includes(a.fehler)) return;
      await new Promise(r => setTimeout(r, TAKT)); if (!vorn(n)) return;
    }
  }
  function sprueche(q) {
    zeige(`<h2>${tx('Anstupsen')}</h2><p>${tx('Dein Mitspieler sieht das, sobald Battle dort geöffnet wird. Mit eingeschalteten Handy-Anstupsern meldet sich auch das Handy.')}</p>`, [...F.SPRUECHE.map(t => tx(t)).map((t, i) => knopf(tx`„${t}“`, async () => {
      const n = warteblatt(tx('Wird geschickt …')); let a, laut = false;
      try { a = await F.frage(ordner, q.fern, 'stupsen', { spruch: i }); if (a.ok) laut = await F.klingle(await F.handyVon(ordner, q.fern, 1 - q.fern.platz), t); } catch { a = { fehler: 'ablage' }; }
      if (!vorn(n)) return;
      if (a.fehler && a.fehler !== 'nicht noetig') return meldung(tx('Nicht geschickt'), a.fehler === 'zu oft' ? tx('Du hast erst vor Kurzem gestupst.') : grund(a.fehler), () => warte(q));
      if (laut) return meldung(tx('Angestupst'), tx('Das Handy deines Mitspielers meldet sich gleich.'), () => warte(q));
      warte(q);
    })), zurueck(() => warte(q), true)], { durch: true });
  }
  const entferne = (q, danach) => zeige(`<h2>${tx('Partie entfernen?')}</h2><p>${tx('Sie verschwindet nur aus diesem Browser und lässt sich danach nicht fortsetzen.')}</p>`, [knopf(tx('Entfernen'), () => { localStorage.removeItem(ort(q)); s.start(); }), knopf(tx('Abbrechen'), danach, { haupt: true })], { durch: true });
  const wieviele = () => partien().filter(q => ['zug', 'angriff'].includes(q.schritt)).length;
  const finde = kennung => partien().find(q => q.fern.kennung === kennung) ?? null;
  return { oeffne, finde, warte, schicke, gibAuf, naechstePhase, sichere, entferne, wieviele };
}
