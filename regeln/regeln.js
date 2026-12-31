// Regelkern: reine Funktionen auf einfachen Daten. Kein Browser, keine Uhr, kein Zufall,
// nur ganze Zahlen. Gleiche Eingabe ergibt immer das gleiche Ergebnis.
import { nachbarn, abstand, dazwischen } from './hex.js';
import { rang, bonus, EP, VETERAN } from './erfahrung.js';

export const RUNDEN_MAX = 30;
export const FORMAT = 1;
const ERTRAG = { hq: 100, fabrik: 100, mine: 150, labor: 0, damm: 0, bunker: 0, zentrum: 0, festung: 0, hafen: 50, ruestungswerk: 100, kernschmiede: 100, mutterbaum: 100 };
const TREIBSTOFF = 3; // Runden, die ein Flieger über tiefem Meer durchhält
const START = 3; // So weit kommt ein Flieger beim Start vom Träger
const TIEFE = 2; // Durch diese Zahl teilt sich der Schaden an Tauchern, wenn der Schütze kein U-Boot-Jäger ist (ortet)
const TAG = 6; // Runden je Tag, davon die letzten zwei Nacht
const SICHT_BAU = 2; // So weit sehen eigene Gebäude
const GEDAECHTNIS = 3; // Runden, nach denen eine alte Sichtung verfällt
const GELEIT = 3; // So nah muss eine Kampfeinheit einem Wurzelherz sein, damit es wandert
const MINE = 40; // Schaden einer Mine
const STELLUNG = 50; // Material für Legen, Sperren und Räumen
const SATELLIT = { pause: 3, radius: 3, dauer: 2, heilt: 50, material: 150 }; // pause in Runden, dauer in Phasen nach der Auflösung
const SCHLAG = [100, 100, 50]; // Orbitallaser: Schaden im Ziel, daneben und zwei Felder weiter. Panzerung und Deckung helfen nicht.
// Weltraumwaffen: Jede Partei hat ihre eigene. Ein Signal ohne waffe stammt aus einem älteren Spielstand und wirkt wie der frühere Orbitalschlag für alle.
export const WELTRAUMWAFFE = { menschen: 'staebe', maschinen: 'laser', pflanzen: 'komet' };
const STAEBE = { schaden: 100, arm: 2 }; // Fünf Felder in einer Linie: das Ziel und je zwei in beide Richtungen
const KOMET = [60, 30]; // Saatkomet: Schaden im Ziel und daneben
// Sondergebäude: Für jeden sind sie eine Fabrik. Dauerwirkung und Sondereinheit hat nur die Partei, der sie gehören.
export const SONDERBAU = { ruestungswerk: 'menschen', kernschmiede: 'maschinen', mutterbaum: 'pflanzen' };
const HALTEN = 3; // So viele Runden am Stück muss ein Sondergebäude gehalten sein, bevor der Bau beginnen darf
const BAUZEIT = 2; // Runden vom Baubeginn bis zur fertigen Sondereinheit
const SCHOCK = { radius: 2, abzug: 30, dauer: 2 }; // Moralschock: Abzug in Prozent, Dauer in Phasen nach der Auflösung. Zwei Phasen sind eine Runde, darin greift jede Seite genau einmal an.
const WERKSTATT = 15; // Reparatur neben dem eigenen Rüstungswerk
const NACHTWACHE = 2; // So weit hält der Mutterbaum Pflanzen nachts wach
const WUCHS = 100; // Erfahrung, die eine Pflanze bei jedem Sonnenaufgang gewinnt
// Sprengkopf: Umkreis der Zündung, Runden zum Scharfmachen, Runden bis zur Zündung
const SPRENGKOPF = { radius: 5, arbeit: 2, zuender: 3 };
const STRAHLUNG = 10; // So viel Stärke kostet eine Runde auf einem verstrahlten Feld
const kopie = o => JSON.parse(JSON.stringify(o));
const gegner = s => (s === 'A' ? 'B' : 'A');

/** D = { einheiten, gelaende, technik? } aus den Datendateien. */
export function macheRegeln(D) {
  // Werte einer Einheit samt Technik und Spezialität. u.kann nennt Einträge aus D.technik;
  // was nicht zu ihrer Art passt, zählt nicht.
  const gemerkt = new Map(), schnell = new WeakMap(); // schnell: je Liste kann, spart das Zusammensetzen des Schlüssels
  function T(u) {
    const t = D.einheiten[u.typ];
    if (!u.kann?.length) return t;
    const s = schnell.get(u.kann);
    if (s?.typ === u.typ) return s.w;
    const n = u.typ + '|' + u.kann.join();
    if (!gemerkt.has(n)) {
      const w = { ...t };
      for (const k of new Set(u.kann)) {
        const e = D.technik?.[k];
        if (!e?.fuer.includes(u.typ)) continue;
        for (const [f, plus] of Object.entries(e.plus)) {
          if (f === 'weite') w.reichweite = [w.reichweite[0], w.reichweite[1] + plus];
          else if (f === 'sicht') w.sicht = (w.sicht ?? 3) + plus;
          else if (f === 'flick') w.flick = (w.flick ?? 0) + plus;
          else if (f === 'panzerung' || w[f] > 0) w[f] += plus;
        }
      }
      gemerkt.set(n, w);
    }
    const w = gemerkt.get(n);
    schnell.set(u.kann, { typ: u.typ, w });
    return w;
  }
  const fliegt = u => T(u).antrieb === 'luft';
  const schwimmt = u => ['schiff', 'boot'].includes(T(u).antrieb);
  const bewaffnet = u => T(u).boden > 0 || T(u).luft > 0 || T(u).see > 0;

  /** Partei einer Seite. Nur Karten mit Sondergebäuden legen sie fest, sonst A Menschen und B Maschinen. */
  const partei = (z, s) => z?.partei?.[s] ?? (s === 'A' ? 'menschen' : 'maschinen');
  const istWerk = g => g.art === 'fabrik' || g.art in SONDERBAU;
  /** Gehört dieses Sondergebäude der Partei, für die es gedacht ist? Nur dann wirkt es. */
  const wirkt = (z, g, art = g.art) => g.art === art && g.seite !== null && SONDERBAU[art] === partei(z, g.seite);

  // Wer in dieser Runde zuerst zieht. Ohne z.beginn immer A. 'wechsel' heißt: A in ungeraden, B in geraden Runden.
  const erste = z => (z.beginn === 'wechsel' ? (z.runde % 2 ? 'A' : 'B') : z.beginn ?? 'A');
  const ziehende = z => (z.phase === 1 ? erste(z) : gegner(erste(z)));
  const angreifende = z => gegner(ziehende(z));
  /** Zieht dieselbe Seite wie in der Phase davor? Nur beim wechselnden Rundenbeginn, immer in der ersten Hälfte ab Runde 2. */
  const wieder = z => z.beginn === 'wechsel' && z.phase === 1 && z.runde > 1;
  const istNacht = z => (z.runde - 1) % TAG >= 4;
  // Verbündete Pflanzen warten anfangs ab, wenn Funde fehlen (z.misstrauen = Zahl der Runden).
  const misstraut = (z, u) => Boolean(u.freund) && T(u).partei === 'pflanzen' && z.runde <= (z.misstrauen ?? 0);
  // Pflanzen: nachts reglos, auf Fels und Sand schwach und ohne Selbstheilung
  const behuetet = (z, u) => z.gebaeude.some(g => wirkt(z, g, 'mutterbaum') && g.seite === u.seite && abstand(g.x, g.y, u.x, u.y) <= NACHTWACHE);
  const nachtruhe = (z, u) => istNacht(z) && !behuetet(z, u);
  const schlaeft = (z, u) => T(u).partei === 'pflanzen' && (nachtruhe(z, u) || misstraut(z, u));
  const inFlut = (z, x, y) => z.flut?.[y]?.[x] === '#';
  const karg = (z, u) => T(u).partei === 'pflanzen' && !gebaeudeAuf(z, u.x, u.y) && ['G', 'S'].includes(z.gelaende[u.y][u.x]);
  const einheit = (z, id) => z.einheiten.find(u => u.id === id);
  const aufFeld = (z, x, y) => z.einheiten.find(u => u.in === null && u.x === x && u.y === y);
  const gebaeudeAuf = (z, x, y) => z.gebaeude.find(g => g.x === x && g.y === y);
  const imFeld = (z, x, y) => x >= 0 && y >= 0 && x < z.breite && y < z.hoehe;
  const gelaendeAuf = (z, x, y) => { const g = gebaeudeAuf(z, x, y); return D.gelaende[g ? (g.art === 'bunker' ? 'B' : g.art === 'hafen' ? 'N' : 'H') : z.gelaende[y][x]]; };

  // ---- Meer. Nur Karten mit tiefem Meer (z.meer) haben Schiffe zu bauen und kennen Treibstoff. ----

  const ueberMeer = (z, x, y) => z.gelaende[y][x] === 'M' && !gebaeudeAuf(z, x, y);
  /** Hier kann ein Landungsboot laden und landen. */
  const amUfer = (z, x, y) => gebaeudeAuf(z, x, y)?.art === 'hafen' || (z.gelaende[y][x] === 'A' && !gebaeudeAuf(z, x, y));
  /** Liegt ein Boot hier so, dass jemand ein- oder aussteigen kann? Am Strand, im Hafen oder im flachen Wasser gleich daneben. */
  const liegtAn = (z, x, y) => amUfer(z, x, y) || (z.gelaende[y][x] === '~' && !gebaeudeAuf(z, x, y) && nachbarn(x, y).some(([a, b]) => imFeld(z, a, b) && amUfer(z, a, b)));
  /** Runden, die ein Flieger noch über tiefem Meer beenden kann. null: spielt hier keine Rolle. */
  const treibstoff = (z, u) => (z.meer && fliegt(u) ? u.sprit ?? TREIBSTOFF : null);
  /** Stand nach dieser Runde, wenn der Flieger auf (x, y) bleibt. -1 heißt: Er geht verloren. */
  const treibstoffNach = (z, u, x = u.x, y = u.y) => (treibstoff(z, u) === null ? null : u.in === null && ueberMeer(z, x, y) ? treibstoff(z, u) - 1 : TREIBSTOFF);

  /** Tauchfahrt: Ein U-Boot (taucht) ist für den Gegner unsichtbar. Er bemerkt es nur direkt neben eigenen Einheiten und Häfen und
   *  in der Nähe eines eigenen Zerstörers (ortet nennt die Weite). Wer geschossen hat, ist verraten (blitz), siehe sieht(). */
  const geortet = (z, seite, x, y) => z.einheiten.some(u => u.seite === seite && u.in === null && abstand(u.x, u.y, x, y) <= (T(u).ortet ?? 1))
    || z.gebaeude.some(g => g.art === 'hafen' && g.seite === seite && abstand(g.x, g.y, x, y) <= 1);
  /** Fährt diese Einheit gerade unbemerkt? Nur für die Anzeige beim Besitzer. */
  const getaucht = (z, u) => Boolean(T(u).taucht) && !u.blitz && !geortet(z, gegner(u.seite), u.x, u.y);

  // ---- Stellungen: Bunker stehen auf der Karte, Minen und Sperren gibt es nur mit z.ausbau. ----

  const sperreAuf = (z, x, y) => Boolean(z.sperren?.some(q => q.x === x && q.y === y));
  const mineAuf = (z, x, y, seite) => z.minen?.find(m => m.x === x && m.y === y && m.seite === seite);
  /** Kosten, um dieses Feld zu betreten, null heißt gesperrt. In einen Bunker passt nur, wer Gebäude einnehmen kann. */
  function schrittkosten(z, typ, x, y) {
    const t = D.einheiten[typ], k = t.steigt && z.gelaende[y][x] === 'G' ? 1 : gelaendeAuf(z, x, y).kosten[t.antrieb]; // Der Schreiter steigt über Gebirge und Sperren
    if (k === null || t.antrieb === 'luft') return k;
    if (gebaeudeAuf(z, x, y)?.art === 'festung') return null; // Durch diese Mauern kommt niemand
    if (gebaeudeAuf(z, x, y)?.art === 'bunker' && !t.einnehmen) return null;
    if (!sperreAuf(z, x, y) || t.antrieb === 'fuss' || t.steigt) return k;
    return ['rad', 'kette'].includes(t.antrieb) ? null : Math.max(k, Math.min(3, t.bewegung)); // Wer langsamer ist, braucht den ganzen Zug
  }
  const imBunker = (z, u) => u.in === null && Boolean(T(u).einnehmen) && gebaeudeAuf(z, u.x, u.y)?.art === 'bunker';
  /** Reichweite am jetzigen Standort: Aus dem Bunker schießt man ein Feld weiter. */
  const weite = (z, u) => { const [a, b] = T(u).reichweite; return b > 0 && imBunker(z, u) ? [a, b + 1] : [a, b]; };
  /** Eigene Minen kennt man, fremde nur, wenn ein eigener Pionier direkt daneben steht. */
  const kenntMine = (z, seite, m) => m.seite === seite || z.blick === seite
    || z.einheiten.some(u => u.seite === seite && u.in === null && T(u).pionier && abstand(u.x, u.y, m.x, m.y) <= 1)
    || unterAuge(z, seite, m.x, m.y);

  // ---- Satelliten: Wer das Kontrollzentrum hält, hat alle paar Runden einen Einsatz. ----

  const signal = (z, art, seite, x, y) => Boolean(z.signale?.some(q => !q.ruht && q.art === art && q.seite === seite && abstand(q.x, q.y, x, y) <= SATELLIT.radius));
  const unterAuge = (z, seite, x, y) => signal(z, 'aufklaerung', seite, x, y);
  const gestoert = (z, seite, x, y) => signal(z, 'stoerung', gegner(seite), x, y);
  const haeltZentrum = (z, s) => z.gebaeude.some(g => g.art === 'zentrum' && g.seite === s);
  /** Runde, ab der die Satelliten dieser Seite wieder bereit sind, null ohne Kontrollzentrum. */
  const satellitPause = (z, s) => SATELLIT.pause - (z.technik?.[s]?.includes('bahn') ? 1 : 0);
  const satellitAb = (z, s) => (z.satellit && haeltZentrum(z, s) ? z.satellit[s] : null);
  const ABLEGER = Object.values(D.einheiten).find(t => t.treibt)?.treibt;
  const weltraumwaffe = (z, s) => WELTRAUMWAFFE[partei(z, s)];
  /** Waffe und, bei den Stäben, die Achse: Gegenüberliegende Richtungen sind dieselbe Linie. */
  const schlagvon = (z, s, b) => { const waffe = weltraumwaffe(z, s); return { waffe, ...(waffe === 'staebe' ? { richtung: (b.richtung ?? 0) % 3 } : {}) }; };
  /** Schaden eines Schlags { x, y, waffe, richtung } auf diesem Feld, sonst 0. richtung zählt die Achsen des Sechsecks: 0 waagerecht, 1 und 2 schräg. */
  function schlagAuf(q, x, y) {
    const d = abstand(q.x, q.y, x, y);
    if (q.waffe === 'komet') return KOMET[d] ?? 0;
    if (q.waffe !== 'staebe') return SCHLAG[d] ?? 0;
    if (d > STAEBE.arm) return 0;
    if (d === 0) return STAEBE.schaden;
    for (const r of [q.richtung ?? 0, (q.richtung ?? 0) + 3]) for (let i = 0, a = q.x, b = q.y; i < STAEBE.arm; i++) { [a, b] = nachbarn(a, b)[r % 6]; if (a === x && b === y) return STAEBE.schaden; }
    return 0;
  }
  /** Alle Felder, die dieser Schlag trifft: { x, y, w } mit w als Schaden. */
  function schlagfelder(z, q) {
    const L = [];
    for (let y = Math.max(0, q.y - 2); y <= Math.min(z.hoehe - 1, q.y + 2); y++) for (let x = Math.max(0, q.x - 2); x <= Math.min(z.breite - 1, q.x + 2); x++) { const w = schlagAuf(q, x, y); if (w) L.push({ x, y, w }); }
    return L;
  }
  /** Angekündigter Schlag aus dem Weltraum auf diesem Feld: der Schaden, sonst 0. */
  const imSchlag = (z, x, y) => Math.max(0, ...(z.signale ?? []).filter(q => q.art === 'orbital').map(q => schlagAuf(q, x, y)));
  /** Was die ziehende Seite jetzt befehlen kann. kapsel nennt die Einheiten, die sie reparieren könnte. */
  function einsaetze(z) {
    const s = ziehende(z), ab = satellitAb(z, s);
    if (ab === null || ab > z.runde) return null;
    return { ...(z.orbital?.[s] ? { orbital: true } : {}), aufklaerung: true, stoerung: Boolean(z.nebel), material: true, kapsel: z.einheiten.filter(u => u.seite === s && u.in === null && !fliegt(u) && u.lp < 100).map(u => u.id) };
  }

  // ---- Sprengkopf: nur auf Karten, die einen haben (z.sprengkopf). Beschuss lässt ihn nie hochgehen. ----
  // { x, y, traeger, stand, seite, rest, gesehen }: stand zählt die Runden Arbeit am Zünder, rest die Runden bis zur Zündung (null: nicht scharf),
  // seite nennt, wer ihn scharf macht. gesehen merkt sich je Seite, wo sie ihn zuletzt wusste.

  const strahlt = (z, x, y) => z.strahlung?.[y]?.[x] === '#';
  /** Was diese Seite mit dem Sprengkopf treffen will: die Festung des Gegners, ohne eine sein Hauptquartier. */
  const sprengziel = (z, seite) => { const L = z.gebaeude.filter(g => g.seite === gegner(seite)); return L.find(g => g.art === 'festung') ?? L.find(g => g.art === 'hq') ?? null; };
  /** Reicht die Zündung von diesem Feld bis zum Ziel dieser Seite? */
  const zuendplatz = (z, seite, x, y) => { const g = sprengziel(z, seite); return Boolean(g) && abstand(x, y, g.x, g.y) <= SPRENGKOPF.radius; };
  const traegtKopf = (z, u) => Boolean(z.sprengkopf) && z.sprengkopf.traeger === u.id;
  /** Liegt der Sprengkopf offen neben oder unter dieser Einheit? */
  const amKopf = (z, u) => { const q = z.sprengkopf; return Boolean(q && u && u.in === null && !q.verborgen && !q.gezuendet && q.traeger === null && abstand(u.x, u.y, q.x, q.y) <= 1); };
  const kannAufnehmen = (z, id) => { const u = einheit(z, id); return amKopf(z, u) && Boolean(T(u).schleppt) && z.sprengkopf.rest === null && !anBord(z, u).length; };
  const kannAbsetzen = (z, id) => { const u = einheit(z, id); return Boolean(u && traegtKopf(z, u)); };
  const kannSchaerfen = (z, id) => { const u = einheit(z, id); return amKopf(z, u) && Boolean(T(u).schaerft) && z.sprengkopf.rest === null && zuendplatz(z, u.seite, z.sprengkopf.x, z.sprengkopf.y); };
  const kannEntschaerfen = (z, id) => { const u = einheit(z, id); return amKopf(z, u) && Boolean(T(u).pionier || T(u).einnehmen) && z.sprengkopf.stand > 0 && z.sprengkopf.seite !== u.seite; };
  /** Liegt das Feld im Umkreis der Zündung? Nur wenn der Zünder läuft. */
  const imZuender = (z, x, y) => { const q = z.sprengkopf; return Boolean(q && q.rest !== null && !q.gezuendet && abstand(q.x, q.y, x, y) <= SPRENGKOPF.radius); };
  /** Sieht diese Seite den Sprengkopf? Wer ihn trägt, wird gesehen wie jede Einheit. Einen laufenden Zünder hört jeder. */
  const siehtKopf = (z, seite) => { const q = z.sprengkopf, u = q.traeger !== null && einheit(z, q.traeger); return !z.nebel || q.rest !== null || Boolean(q.gezuendet) || (u ? sieht(z, seite, u) : q.x !== null && siehtFeld(z, seite, q.x, q.y, false)); };

  // ---- Sicht und Nebel. Ohne z.nebel sieht jede Seite alles. ----

  const weitblick = (z, u) => gestoert(z, u.seite, u.x, u.y) ? 1 : Math.max(1, (T(u).sicht ?? 3) - (istNacht(z) ? 1 : 0));
  /** Stehen Ruinen dazwischen? Man sieht die Straße entlang, aber nicht durch Häuser. Flieger sehen darüber hinweg und sind darüber zu sehen. */
  const ruine = (z, x, y) => z.gelaende[y]?.[x] === 'R' && !gebaeudeAuf(z, x, y);
  const verdeckt = (z, x1, y1, x2, y2) => abstand(x1, y1, x2, y2) > 1 && dazwischen(x1, y1, x2, y2).every(L => L.some(([x, y]) => ruine(z, x, y)));
  /** Sieht diese Seite das Feld? In Wald und Ruinen bleibt verborgen, was nicht direkt daneben steht (wald = false für Flieger). */
  function siehtFeld(z, seite, x, y, wald = true) {
    if (!z.nebel) return true;
    if (unterAuge(z, seite, x, y)) return true;
    const dicht = wald && 'WR'.includes(z.gelaende[y][x]) && !gebaeudeAuf(z, x, y), stadt = wald && z.gelaende.some(r => r.includes('R'));
    const frei = q => !stadt || !verdeckt(z, q.x, q.y, x, y);
    return z.einheiten.some(u => u.seite === seite && u.in === null && !u.verlassen && abstand(u.x, u.y, x, y) <= (dicht ? 1 : weitblick(z, u)) && (fliegt(u) || frei(u)))
      || z.gebaeude.some(g => g.seite === seite && g.art !== 'bunker' && abstand(g.x, g.y, x, y) <= (dicht || gestoert(z, seite, g.x, g.y) ? 1 : SICHT_BAU) && frei(g));
  }
  /** Sieht diese Seite die Einheit? Wer zuletzt geschossen hat (blitz), hat sich verraten. */
  const sieht = (z, seite, v) => v.seite === seite || Boolean(v.blitz) || siehtBei(z, seite, v, v.x, v.y);
  /** Wäre diese Einheit auf (x, y) zu sehen? Taucher verrät kein freier Blick, nur die Ortung. */
  const siehtBei = (z, seite, v, x, y) => (T(v).taucht ? geortet(z, seite, x, y) : !z.nebel || siehtFeld(z, seite, x, y, !fliegt(v)));
  /** Gibt es auf dieser Karte etwas, das eine Seite vor der anderen verbirgt: Nebel, Minen oder U-Boote? */
  const heimlich = z => Boolean(z.nebel || z.minen || z.meer);
  /** Die Stellung, wie diese Seite sie kennt: ohne ungesehene Gegner. blick merkt, für wen sie gilt. */
  function sicht(zustand, seite) {
    const z = kopie(zustand);
    for (const v of z.einheiten) delete v.wechselt; // Niemand weiß es vorher, auch nicht die eigene Seite
    if (z.nebel && !z.blick) for (const v of z.einheiten) if (v.seite !== seite) delete v.sprit; // Wie viel Treibstoff der Gegner noch hat, sieht man ihm nicht an
    if (z.blick || !heimlich(z)) return z;
    if (z.minen) z.minen = z.minen.filter(m => kenntMine(zustand, seite, m));
    if (z.satellit) { // Störungen spürt man, die Aufklärung des Gegners nicht
      z.signale = z.signale.filter(q => q.seite === seite || q.art !== 'aufklaerung'); // Den Orbitalschlag sieht jeder kommen
      z.satellit[gegner(seite)] = 0; if (z.orbital) z.orbital[gegner(seite)] = 0;
    }
    if (!z.nebel) {
      z.blick = seite;
      if (z.meer) { z.einheiten = z.einheiten.filter(v => sieht(zustand, seite, v)); z.naechsteId = 1 + Math.max(0, ...z.einheiten.map(u => u.id)); }
      return z;
    }
    if (z.sprengkopf) {
      const da = z.sprengkopf.gesehen[seite];
      if (!siehtKopf(zustand, seite)) z.sprengkopf = { x: da?.x ?? null, y: da?.y ?? null, traeger: null, stand: 0, seite: null, rest: null, verborgen: true, ...(da?.weg ? { weg: true } : {}) };
      z.sprengkopf.gesehen = { [seite]: da };
    }
    z.einheiten = z.einheiten.filter(v => sieht(zustand, seite, v));
    z.spuren = { ...z.spuren, [gegner(seite)]: [] };
    z.blick = seite;
    delete z.wellen;
    // Was der Gegner besitzt und erforscht hat, bleibt verborgen. Beim Material gilt die Annahme, dass er so viel hat wie man selbst.
    z.material[gegner(seite)] = z.material[seite];
    if (z.gesperrt) delete z.gesperrt[gegner(seite)];
    if (seite === 'B') delete z.misstrauen;
    z.naechsteId = 1 + Math.max(0, ...z.einheiten.map(u => u.id), ...z.spuren[seite].map(q => q.id)); // Sonst verriete die Zahl, wie viel gebaut wurde
    return z;
  }
  /** Jede Seite merkt sich, wo sie einen Gegner zuletzt gesehen hat, bis sie das Feld wieder einsieht oder es zu lange her ist. */
  function merkeSpuren(vorher, z) {
    const neu = {};
    for (const s of ['A', 'B']) {
      const alt = new Map((vorher.spuren?.[s] ?? []).map(q => [q.id, q]));
      for (const v of vorher.einheiten) if (v.seite !== s && v.in === null && sieht(vorher, s, v)) alt.set(v.id, { id: v.id, typ: v.typ, x: v.x, y: v.y, runde: vorher.runde });
      neu[s] = [...alt.values()].filter(q => {
        const v = einheit(z, q.id);
        return v && v.seite !== s && v.in === null && !sieht(z, s, v) && z.runde - q.runde < GEDAECHTNIS && !siehtFeld(z, s, q.x, q.y, D.einheiten[q.typ].antrieb !== 'luft');
      }).sort((a, b) => a.id - b.id);
    }
    z.spuren = neu;
  }
  /** Jede Seite merkt sich, wo der Sprengkopf zuletzt war, und ob er dort nicht mehr liegt. */
  function merkeKopf(z) {
    const q = z.sprengkopf;
    for (const s of ['A', 'B']) {
      if (siehtKopf(z, s)) q.gesehen[s] = { x: q.x, y: q.y };
      else if (q.gesehen[s] && siehtFeld(z, s, q.gesehen[s].x, q.gesehen[s].y, false)) q.gesehen[s].weg = true;
    }
  }

  /** Karten mit Aufstellungen je Partei (karte.aufstellung) lassen sich mit jeder Paarung spielen: Die Plätze bleiben, Truppen und Sondergebäude wechseln. */
  function besetze(karte, parteien) {
    const wer = { ...karte.parteien, ...parteien }, zahl = { A: 0, B: 0 }, eigen = { A: null, B: null };
    for (const s of ['A', 'B']) { eigen[s] = karte.aufstellung[wer[s]]; if (!eigen[s]) throw new Error('Unbekannte Partei: ' + wer[s]); }
    return {
      ...karte, partei: wer, material: { A: eigen.A.material, B: eigen.B.material },
      ...(eigen.A.zulage || eigen.B.zulage ? { zulage: { A: eigen.A.zulage ?? 0, B: eigen.B.zulage ?? 0 } } : {}),
      gebaeude: karte.gebaeude.map(({ fuer, ...g }) => (fuer ? { ...g, art: Object.keys(SONDERBAU).find(a => SONDERBAU[a] === wer[fuer]) } : g)),
      einheiten: karte.einheiten.map(u => ({ ...u, typ: eigen[u.seite].truppen[zahl[u.seite]++] })).filter(u => u.typ),
    };
  }

  function neuePartie(karte, name, { nebel = Boolean(karte.nebel), ausbau = Boolean(karte.ausbau), parteien = null, beginn = karte.beginn ?? null, vorgabe = 0 } = {}) {
    if (karte.aufstellung) karte = besetze(karte, parteien);
    const technik = { A: karte.technik?.A ?? [], B: karte.technik?.B ?? [] };
    const z = {
      format: FORMAT, karte: name, breite: karte.breite, hoehe: karte.hoehe,
      gelaende: [...karte.gelaende], gebaeude: kopie(karte.gebaeude),
      einheiten: karte.einheiten.map((u, i) => ({ id: i + 1, ep: 0, ...u, kann: [...technik[u.seite], ...(u.kann ?? [])], lp: 100, gefahren: false, in: null, seit: 0, abschuesse: 0 })),
      gefallene: [], technik, ...(karte.gruen ? { gruen: true } : {}), // gruen ändert nur das Bild
      // Asse bringen ihren Namen mit, neue Veteranen bekommen die Namen danach.
      benannt: { A: 0, B: Math.max(0, ...karte.einheiten.map(u => (u.seite === 'B' ? (u.name ?? -1) + 1 : 0))) },
      wracks: [], material: { A: karte.material?.A ?? karte.material, B: karte.material?.B ?? karte.material },
      runde: 1, phase: 1, naechsteId: karte.einheiten.length + 1, sieger: null, grund: null,
    };
    // Missionsziel, optional: { art: 'erreichen' | 'halten' | 'hq' | 'flut', seite, runde, x?, y?, anzahl?, retten? }
    // wer: 'herz' zählt beim Erreichen die verbündeten Wurzelherzen statt der eigenen Einheiten, 'traeger' nur die eigenen Träger.
    // Eine Einheit mit verlassen (und freund) liegt still, sieht nichts und ist kein Ziel, bis ein eigener Einnehmer daneben steht.
    // flut: mindestens anzahl Gegner mit der Flut treffen. retten: So viele verbündete Wurzelherzen müssen leben.
    if (karte.ziel) z.ziel = { ...karte.ziel };
    if (karte.bauwahl) z.bauwahl = karte.bauwahl; // 'alt': Der Computergegner stellt seine Käufe hier auch auf Schwer nicht auf gesehene Panzermassen ein
    if (karte.partei) z.partei = { ...karte.partei };
    if (beginn && beginn !== 'A') z.beginn = beginn; // 'B' oder 'wechsel', siehe erste(). Vorgabe steht in der Karte, { beginn: 'A' } schaltet sie ab
    if (vorgabe) z.material[gegner(erste(z))] += vorgabe; // Schalter: Startmaterial zusätzlich für die Seite, die in Runde 1 als zweite zieht
    if (karte.zulage) z.zulage = { ...karte.zulage }; // Zusätzliches Material je Runde, gleicht ungleich starke Parteien aus
    for (const g of z.gebaeude) if (g.art in SONDERBAU && g.seite) g.seit = 1; // Runde, seit der es am Stück gehalten wird
    if (karte.flut) z.flut = [...karte.flut]; // Zeilen wie im Gelände, '#' wird überflutet
    if (z.gelaende.some(r => r.includes('M'))) z.meer = true;
    if (karte.strahlung) z.strahlung = [...karte.strahlung]; // Zeilen wie im Gelände, '#' ist verstrahlt
    if (karte.sprengkopf) { const { x, y } = karte.sprengkopf; z.sprengkopf = { x, y, traeger: null, stand: 0, seite: null, rest: null, gesehen: { A: { x, y }, B: null } }; } // Die Maschinen wissen nicht, was im Bunker liegt
    if (karte.fund) z.fund = { ...karte.fund, gesichert: false };
    // Verstärkung: { seite, runde, linie?, einheiten: [{ typ, x, y }] }. Kommt in dieser Runde, mit linie schon früher,
    // sobald keine Einheit mit dem Merkmal linie mehr steht.
    if (karte.wellen) z.wellen = kopie(karte.wellen);
    if (ausbau) { z.ausbau = true; z.minen = kopie(karte.minen ?? []); z.sperren = kopie(karte.sperren ?? []); for (const b of karte.bunker ?? []) z.gebaeude.push({ art: 'bunker', seite: null, ...b }); }
    if (ausbau && karte.zentrum) { z.satellit = { A: 0, B: 0 }; z.signale = []; for (const b of karte.zentrum) z.gebaeude.push({ art: 'zentrum', seite: null, ...b }); if (karte.orbital) z.orbital = { A: 0, B: 0, ...karte.orbital }; }
    if (karte.einmalig) z.einmalig = true; // Kampagne: Eine verlorene Sondereinheit kommt nie wieder
    if (ausbau && karte.gesperrt) z.gesperrt = kopie(karte.gesperrt); // Neuerungen, die erst später in der Kampagne vorkommen
    if (nebel) { z.nebel = true; z.spuren = { A: [], B: [] }; }
    zahleErtrag(z);
    return z;
  }

  function zahleErtrag(z) {
    const s = ziehende(z);
    for (const g of z.gebaeude) if (g.seite === s) z.material[s] += ERTRAG[g.art];
    if (z.zulage) z.material[s] += z.zulage[s];
  }

  // ---- Bewegung ----

  const gebunden = (z, u, x, y, wer) => !fliegt(u) && nachbarn(x, y).some(([a, b]) => {
    const v = wer(a, b);
    return v && v.seite !== u.seite && !fliegt(v) && bewaffnet(v) && !schlaeft(z, v) && schwimmt(v) === schwimmt(u); // Schiffe und Land binden einander nicht
  });

  /** Wer an Bord von f ist, in der Reihenfolge der Nummern. */
  const anBord = (z, f) => z.einheiten.filter(w => w.in === f.id);
  /** Nimmt diese Art u mit? Schiffe tragen alles einer Gattung, aber nichts, was selbst schon beladen ist.
   *  Ein Boot lädt nur am Ufer: Dort kommt eine Landeinheit auf sein Feld, oder sie watet vom Strand hinüber (watet). */
  const passt = (z, u, v) => {
    const was = T(v).traegt;
    if (was === 'flieger') return fliegt(u);
    if (was === 'boden') return !fliegt(u) && !schwimmt(u) && !anBord(z, u).length;
    return (was ?? '-') === (T(u).alsTrupp ?? u.typ);
  };
  const kannEinsteigen = (z, u, v) => v.seite === u.seite && !v.verlassen && !traegtKopf(z, u) && !traegtKopf(z, v) && passt(z, u, v) && anBord(z, v).length < (T(v).plaetze ?? 1);

  /** Von (x, y) an Strand oder Hafen in ein eigenes Boot, das nebenan im flachen Wasser liegt. */
  const watet = (z, u, x, y, v) => Boolean(v) && T(v).traegt === 'boden' && amUfer(z, x, y) && z.gelaende[v.y][v.x] === '~' && kannEinsteigen(z, u, v);

  /** Erreichbare Felder: [{ x, y, kosten, weg, einsteigen }]. */
  function erreichbar(z, id) {
    const u = einheit(z, id);
    if (!u || u.in !== null || u.wurzelt || u.verlassen || schlaeft(z, u)) return [];
    const max = traegtKopf(z, u) ? Math.ceil(T(u).bewegung / 2) : T(u).bewegung, start = u.y * z.breite + u.x;
    const beste = new Map([[start, { k: 0, von: null }]]), offen = [start], fertig = new Set(), boote = new Map();
    // Einmal eintragen statt für jedes Feld alle Einheiten durchzusehen
    const besetzt = new Map();
    // Bekannte fremde Minen umgeht jede Bodeneinheit von selbst.
    const gemieden = new Set(fliegt(u) || T(u).steigt || !z.minen ? [] : z.minen.filter(m => m.seite !== u.seite && kenntMine(z, u.seite, m)).map(m => m.y * z.breite + m.x));
    const kennt = v => z.blick || sieht(z, u.seite, v); // Ungesehene Gegner dürfen sich hier nicht verraten
    for (const v of z.einheiten) { const n = v.y * z.breite + v.x; if (v.in === null && !besetzt.has(n) && kennt(v)) besetzt.set(n, v); }
    const wer = (x, y) => (imFeld(z, x, y) ? besetzt.get(y * z.breite + x) : undefined);
    const schritt = (x, y) => {
      if (!imFeld(z, x, y)) return null;
      const v = wer(x, y);
      return (v && v.seite !== u.seite) || gemieden.has(y * z.breite + x) ? null : schrittkosten(z, u.typ, x, y);
    };
    while (offen.length) {
      let i = 0;
      for (let j = 1; j < offen.length; j++) if (beste.get(offen[j]).k < beste.get(offen[i]).k) i = j;
      const n = offen.splice(i, 1)[0];
      if (fertig.has(n)) continue;
      fertig.add(n);
      const x = n % z.breite, y = (n - x) / z.breite, extra = gebunden(z, u, x, y, wer) ? 1 : 0;
      for (const [a, b] of nachbarn(x, y)) {
        const m = b * z.breite + a, v = wer(a, b), s = schritt(a, b);
        if (s === null) { // Ins Wasser geht es nur in ein Boot, und dort ist der Weg zu Ende
          const k = beste.get(n).k + 1 + extra;
          if (k <= max && watet(z, u, x, y, v) && !(boote.get(m)?.k <= k)) boote.set(m, { k, von: n });
          continue;
        }
        const k = beste.get(n).k + s + extra;
        if (k > max || (beste.has(m) && beste.get(m).k <= k)) continue;
        beste.set(m, { k, von: n });
        offen.push(m);
      }
    }
    const ziele = [];
    const nimm = (x, y, kosten, weg) => {
      const v = wer(x, y);
      if (v && !kannEinsteigen(z, u, v)) return;
      ziele.push({ x, y, kosten, weg, einsteigen: v ? v.id : null });
    };
    for (const [n, { k, von }] of [...beste, ...boote].sort((a, b) => a[0] - b[0])) {
      if (n === start) continue;
      const weg = [[n % z.breite, Math.floor(n / z.breite)]];
      for (let m = von; m !== null; m = beste.get(m).von) weg.unshift([m % z.breite, Math.floor(m / z.breite)]);
      nimm(n % z.breite, Math.floor(n / z.breite), k, weg);
    }
    // Ein erlaubtes Feld geht immer, auch wenn es zu teuer wäre.
    if (!ziele.length) for (const [a, b] of nachbarn(u.x, u.y)) if (schritt(a, b) !== null) nimm(a, b, max, [[u.x, u.y], [a, b]]);
    return ziele;
  }

  /** Felder, auf denen ein mitfahrender Trupp aussteigen kann. */
  function aussteigen(z, id) {
    const u = einheit(z, id);
    if (!u || u.in === null || u.seit >= z.runde) return [];
    const f = einheit(z, u.in);
    if (!f) return []; // Im Nebel nicht zu sehen: Das Fahrzeug gehört inzwischen dem Gegner
    const watend = T(f).traegt === 'boden' && !amUfer(z, f.x, f.y);
    if (watend && !liegtAn(z, f.x, f.y)) return []; // Anlanden geht nur am Ufer
    const felder = [];
    if (T(f).traegt === 'flieger') { // Vom Deck starten Flieger mit etwas Schwung
      for (let y = f.y - START; y <= f.y + START; y++) for (let x = f.x - START; x <= f.x + START; x++) if (abstand(x, y, f.x, f.y) > 0 && abstand(x, y, f.x, f.y) <= START) felder.push([x, y]);
    } else felder.push(...nachbarn(f.x, f.y));
    return felder.filter(([x, y]) => imFeld(z, x, y) && !aufFeld(z, x, y) && (!watend || amUfer(z, x, y)) // Aus dem Wasser nur auf den Strand
      && schrittkosten(z, u.typ, x, y) !== null && !z.minen?.some(m => m.x === x && m.y === y && m.seite !== u.seite && kenntMine(z, u.seite, m))).map(([x, y]) => ({ x, y }));
  }

  const treiben = (z, seite) => z.einheiten.filter(u => u.seite === seite && u.in === null && !fliegt(u) && inFlut(z, u.x, u.y));
  /** Ziele auf See: ziel.wer nennt statt 'herz' eine Schiffsart. Dann zählt nur dieses Schiff, und nur mit Besatzung. */
  const schiffsziel = z => (z.ziel?.wer && z.ziel.wer !== 'herz' ? z.ziel.wer : null);
  const imSchiffsziel = (z, u) => u.seite === z.ziel.seite && u.typ === schiffsziel(z) && !u.verlassen;
  /** Was überleben muss: lebende Wurzelherzen der Verbündeten oder die Schiffe aus ziel.wer. */
  const gerettet = z => z.einheiten.filter(u => (schiffsziel(z) ? imSchiffsziel(z, u) : u.freund && T(u).treibt)).length;
  /** Eigene Bodeneinheiten am Missionsziel, mit anzahl auch auf den Nachbarfeldern. Beim Ziel „flut“: Gegner in der Flutzone. */
  const amZiel = z => (z.ziel?.art === 'flut' ? treiben(z, gegner(z.ziel.seite)).length : z.ziel?.art !== 'erreichen' ? 0 : z.einheiten.filter(u => u.seite === z.ziel.seite && (z.ziel.wer === 'herz' ? u.freund && T(u).treibt : schiffsziel(z) ? imSchiffsziel(z, u) : !u.freund && !schwimmt(u)) && u.in === null && !fliegt(u)
    && abstand(u.x, u.y, z.ziel.x, z.ziel.y) <= (z.ziel.anzahl ? 1 : 0)).length);

  /** Geleit (ziel.wer = 'herz'): Ein Wurzelherz wandert nur, solange eine eigene Kampfeinheit in der Nähe ist. */
  const geleitet = (z, u) => z.einheiten.some(v => v.seite === u.seite && !v.freund && v.in === null && bewaffnet(v) && abstand(v.x, v.y, u.x, u.y) <= GELEIT);

  /** In der Kampagne muss manches erst erforscht werden: z.gesperrt nennt Einheiten und Arbeiten. */
  const gesperrt = (z, seite, was) => Boolean(z?.gesperrt?.[seite]?.includes(was));
  /** Pioniere gibt es nur, wenn die Partie sie erlaubt, Schiffe nur im Hafen (art), Jäger und Bomber (meer) nur auf Seekarten. */
  const baubar = (seite, z = null, art = 'fabrik') => Object.keys(D.einheiten)
    .filter(t => schwimmt({ typ: t }) === (art === 'hafen') && (!D.einheiten[t].ausbau || z?.ausbau) && (!D.einheiten[t].meer || z?.meer) && !D.einheiten[t].sonder && !gesperrt(z, seite, t) && D.einheiten[t].partei === partei(z, seite));

  /** Was an diesem Sondergebäude möglich ist: { typ, preis, ab, fertig, grund }. null, wenn es für seinen Besitzer nur eine Fabrik ist.
   *  ab: Runde, ab der gebaut werden darf. fertig: Runde, in der ein laufender Bau fertig wird. grund: warum es jetzt nicht geht. */
  function sonderbau(z, g) {
    if (!g || !(g.art in SONDERBAU) || !wirkt(z, g)) return null;
    const typ = Object.keys(D.einheiten).find(n => D.einheiten[n].sonder === g.art);
    if (!typ) return null;
    const ab = (g.seit ?? 1) + HALTEN;
    const grund = g.bau ? 'bau' : gesperrt(z, g.seite, typ) ? 'gesperrt' : z.einheiten.some(u => u.seite === g.seite && D.einheiten[u.typ].sonder) ? 'vorhanden'
      : z.gebaeude.some(q => q.bau?.seite === g.seite) ? 'anderswo' : z.runde < ab ? 'halten' : null;
    return { typ, preis: D.einheiten[typ].kosten, ab, fertig: g.bau?.fertig ?? null, grund };
  }
  /** Kann der Urbaum hier Wurzeln schlagen? Danach bewegt er sich nie wieder. */
  const kannWurzeln = (z, id) => { const u = einheit(z, id); return Boolean(u && u.in === null && T(u).wurzelt && !u.wurzelt && !schlaeft(z, u) && !gebaeudeAuf(z, u.x, u.y)); };
  /** Nachbarfelder, die der Urbaum zu Wald macht: Ebene, Wüste, Verseuchtes, Trümmer und Straße, nie Gebäude, Fels, Ruinen oder Wasser. */
  const waldfelder = (z, x, y) => nachbarn(x, y).filter(([a, b]) => imFeld(z, a, b) && !gebaeudeAuf(z, a, b) && 'ESVTP'.includes(z.gelaende[b][a]));

  /** Kann diese Einheit den Damm sprengen? Sie muss auf dem eingenommenen Damm stehen, und die Flut muss sich lohnen. */
  const kannZuenden = (z, id) => {
    const u = einheit(z, id), g = u && u.in === null && gebaeudeAuf(z, u.x, u.y);
    return Boolean(g && g.art === 'damm' && g.seite === u.seite && u.seite === ziehende(z) && !u.freund && T(u).einnehmen
      && z.ziel?.art === 'flut' && z.ziel.seite === u.seite && amZiel(z) >= z.ziel.anzahl);
  };

  /** Was ein Pionier von hier aus tun kann: [{ art: 'legen' | 'sperren' | 'raeumen', x, y }], ohne Blick aufs Material. */
  function pionierarbeit(z, id) {
    const u = einheit(z, id), L = [];
    if (!z.ausbau || !u || u.in !== null || !T(u).pionier) return L;
    for (const [x, y] of nachbarn(u.x, u.y)) {
      if (!imFeld(z, x, y)) continue;
      if (sperreAuf(z, x, y) || z.minen.some(m => m.x === x && m.y === y)) L.push({ art: 'raeumen', x, y });
      else if (!gebaeudeAuf(z, x, y) && !aufFeld(z, x, y) && D.gelaende[z.gelaende[y][x]].kosten.fuss !== null) L.push(...(gesperrt(z, u.seite, 'legen') ? [] : [{ art: 'legen', x, y }]), { art: 'sperren', x, y });
    }
    return L;
  }

  /** So weit kommt u im Nebel auf seinem geplanten Weg: Vor einem ungesehenen Gegner ist Schluss, und das letzte Feld muss frei sein. */
  function folge(z, u, weg) {
    let n = weg.length - 1, feind = null;
    for (let i = 1; i < weg.length && !feind; i++) {
      const v = aufFeld(z, ...weg[i]);
      if (v && v.seite !== u.seite) { feind = v; n = i - 1; }
    }
    const letzter = weg.length - 1;
    for (; n > 0; n--) { const v = aufFeld(z, ...weg[n]); if (!v || (n === letzter && kannEinsteigen(z, u, v))) if (v || schrittkosten(z, u.typ, ...weg[n]) !== null) break; } // Ist das Boot nicht da, bleibt der Trupp am Strand
    const v = n > 0 ? aufFeld(z, ...weg[n]) : null;
    return { x: weg[n][0], y: weg[n][1], weg: weg.slice(0, n + 1), einsteigen: v ? v.id : null, feind };
  }

  /**
   * Führt einen Befehl der ziehenden Seite aus und ändert z. Wirft bei unerlaubten Befehlen.
   * geplant: Weg aus der Planung. Damit wird im Nebel ausgeführt, was dort schon geprüft ist.
   */
  function fuehreAus(z, b, lauf, ereignisse, geplant = null) {
    const s = ziehende(z), falsch = t => { throw new Error('Unerlaubter Befehl: ' + t); };
    if (b.art === 'bauen') {
      const g = gebaeudeAuf(z, b.x, b.y), preis = D.einheiten[b.typ]?.kosten;
      if (!g || !(istWerk(g) || g.art === 'hafen') || g.seite !== s) falsch('keine eigene Fabrik');
      if (g.bau) falsch('hier entsteht schon eine Sondereinheit');
      if (D.einheiten[b.typ]?.sonder) { const q = sonderbau(z, g); if (q?.typ !== b.typ || q.grund || lauf.bau.some(c => D.einheiten[c.typ].sonder)) falsch('Sondereinheit nicht möglich'); }
      else if (!baubar(s, z, g.art).includes(b.typ)) falsch('hier nicht baubar');
      if (lauf.bau.some(c => c.x === b.x && c.y === b.y)) falsch('Fabrik ist schon belegt');
      if (lauf.verplant + preis > z.material[s] - lauf.geborgen) falsch('zu wenig Material');
      lauf.verplant += preis;
      lauf.bau.push(b);
      return;
    }
    if (b.art === 'satellit') {
      const L = einsaetze(z);
      if (!L || lauf.satellit) falsch('Satelliten nicht bereit');
      if (!(b.einsatz === 'kapsel' ? L.kapsel.includes(b.id) || (geplant && einheit(z, b.id)) // Im Nebel kann das Aussteigen vorher gescheitert sein
         : ['aufklaerung', 'stoerung', 'material', 'orbital'].includes(b.einsatz) && L[b.einsatz])) falsch('Einsatz nicht möglich');
      if (['aufklaerung', 'stoerung', 'orbital'].includes(b.einsatz) && !(Number.isInteger(b.x) && Number.isInteger(b.y) && imFeld(z, b.x, b.y))) falsch('Einsatz außerhalb der Karte');
      if (b.einsatz === 'orbital' && b.richtung !== undefined && !(Number.isInteger(b.richtung) && b.richtung >= 0 && b.richtung < 6)) falsch('Richtung gibt es nicht');
      lauf.satellit = b;
      return;
    }
    const u = einheit(z, b.id);
    if (!u || u.seite !== s) falsch('keine eigene Einheit');
    if (lauf.bewegt.has(u.id)) falsch('Einheit war schon dran');
    if (b.art === 'zuenden') {
      if (!kannZuenden(z, u.id)) falsch('Sprengung nicht möglich');
      lauf.zuender = u.id;
    } else if (b.art === 'einwurzeln') {
      if (!kannWurzeln(z, u.id)) falsch('Einwurzeln nicht möglich');
      u.wurzelt = true; // Der Wald wächst erst nach dem Kampf, wenn er dann noch steht
    } else if (b.art === 'aussteigen') {
      if (!aussteigen(z, u.id).some(f => f.x === b.x && f.y === b.y)) {
        if (!geplant) falsch('Aussteigen nicht möglich');
        ereignisse.push({ art: 'verhindert', id: u.id }); // Das Fahrzeug steht woanders, oder dort steht ein ungesehener Gegner
        lauf.bewegt.add(u.id);
        return;
      }
      const f = einheit(z, u.in);
      lauf.verdient(f.id, EP.transport);
      ereignisse.push({ art: 'ausgestiegen', id: u.id, aus: f.id, weg: [[f.x, f.y], [b.x, b.y]] });
      Object.assign(u, { in: null, x: b.x, y: b.y });
    } else if (['legen', 'sperren', 'raeumen'].includes(b.art)) {
      if (lauf.verplant + STELLUNG > z.material[s] - lauf.geborgen) falsch('zu wenig Material');
      if (!pionierarbeit(z, u.id).some(q => q.art === b.art && q.x === b.x && q.y === b.y)) {
        if (!geplant) falsch('Pionierarbeit nicht möglich');
        ereignisse.push({ art: 'verhindert', id: u.id }); // Im Nebel kam jemand nicht so weit wie geplant
        lauf.bewegt.add(u.id);
        return;
      }
      lauf.verplant += STELLUNG;
      lauf.stellungen += STELLUNG;
      const hier = q => q.x === b.x && q.y === b.y;
      if (b.art === 'legen') z.minen.push({ x: b.x, y: b.y, seite: s });
      else if (b.art === 'sperren') z.sperren.push({ x: b.x, y: b.y });
      const sperre = b.art === 'sperren' || (b.art === 'raeumen' && z.sperren.some(hier));
      if (b.art === 'raeumen') { z.minen = z.minen.filter(q => !hier(q)); z.sperren = z.sperren.filter(q => !hier(q)); }
      ereignisse.push({ art: b.art === 'legen' ? 'vermint' : b.art === 'sperren' ? 'gesperrt' : 'geraeumt', id: u.id, x: b.x, y: b.y, seite: s, sperre });
    } else if (KOPFARBEIT[b.art]) {
      if ((b.art === 'schaerfen' && lauf.schaerfer !== undefined) || (b.art === 'entschaerfen' && lauf.entschaerfer !== undefined)) falsch('daran arbeitet schon jemand');
      if (!KOPFARBEIT[b.art](z, u.id)) {
        if (!geplant) falsch('am Sprengkopf nicht möglich');
        ereignisse.push({ art: 'verhindert', id: u.id }); // Im Nebel kam jemand nicht so weit wie geplant
        lauf.bewegt.add(u.id);
        return;
      }
      const q = z.sprengkopf;
      if (b.art === 'aufnehmen') { Object.assign(q, { traeger: u.id, x: u.x, y: u.y, stand: 0, seite: null }); ereignisse.push({ art: 'aufgenommen', id: u.id, x: q.x, y: q.y }); }
      else if (b.art === 'absetzen') { q.traeger = null; ereignisse.push({ art: 'abgesetzt', id: u.id, x: q.x, y: q.y }); }
      else lauf[b.art === 'schaerfen' ? 'schaerfer' : 'entschaerfer'] = u.id; // Zählt erst nach dem Kampf, wenn er dann noch steht
    } else if (b.art === 'zug') {
      const ziel = geplant ? folge(z, u, geplant) : erreichbar(z, u.id).find(f => f.x === b.x && f.y === b.y);
      if (!ziel) falsch('Feld nicht erreichbar');
      if (ziel.weg.length > 1) { ereignisse.push({ art: 'bewegt', id: u.id, weg: ziel.weg }); if (!T(u).taucht) delete u.blitz; } // Ein U-Boot, das geschossen hat, schüttelt den Gegner nicht mit der nächsten Fahrt ab
      if (ziel.feind) ereignisse.push({ art: 'hinterhalt', id: u.id, gegner: ziel.feind.id, x: ziel.feind.x, y: ziel.feind.y });
      if (ziel.weg.length === 1) { lauf.bewegt.add(u.id); return; }
      u.x = ziel.x; u.y = ziel.y;
      if (ziel.einsteigen !== null) {
        u.in = ziel.einsteigen; u.seit = z.runde;
        ereignisse.push({ art: 'eingestiegen', id: u.id, in: u.in });
      } else {
        if (geplant?.landet) lauf.verfehlt.add(u.id); // Der Träger wurde im Nebel aufgehalten: Diese Runde zählt nicht gegen den Flieger
        for (const m of z.einheiten) if (m.in === u.id) { m.x = u.x; m.y = u.y; }
        if (traegtKopf(z, u)) { z.sprengkopf.x = u.x; z.sprengkopf.y = u.y; }
        const w = T(u).birgt ? z.wracks.findIndex(q => q.x === u.x && q.y === u.y) : -1;
        if (w >= 0) {
          const wert = Math.floor(D.einheiten[z.wracks[w].typ].kosten / (z.gebaeude.some(g => g.seite === s && wirkt(z, g, 'kernschmiede')) ? 2 : 4)); // Die Kernschmiede holt doppelt so viel heraus
          z.wracks.splice(w, 1);
          z.material[s] += wert;
          lauf.geborgen += wert; // erst ab der nächsten Phase verfügbar
          ereignisse.push({ art: 'geborgen', id: u.id, x: u.x, y: u.y, wert });
        }
      }
    } else falsch('unbekannte Art');
    lauf.bewegt.add(u.id);
  }

  const KOPFARBEIT = { aufnehmen: kannAufnehmen, absetzen: kannAbsetzen, schaerfen: kannSchaerfen, entschaerfen: kannEntschaerfen };

  const neuerLauf = () => {
    const ep = new Map();
    return { bewegt: new Set(), verfehlt: new Set(), bau: [], verplant: 0, geborgen: 0, stellungen: 0, ep, verdient: (id, n) => ep.set(id, (ep.get(id) ?? 0) + n) };
  };

  /** Zwischenstand beim Planen: alle Züge ausgeführt, noch kein Angriff. */
  function plane(zustand, zuege) {
    const z = sicht(zustand, ziehende(zustand)), lauf = neuerLauf(), ereignisse = [];
    for (const b of zuege) fuehreAus(z, b, lauf, ereignisse);
    return {
      zustand: z, ereignisse, bewegt: [...lauf.bewegt], bau: lauf.bau,
      frei: z.material[ziehende(z)] - lauf.geborgen - lauf.verplant,
    };
  }

  /** Wie plane, aber Befehl für Befehl: Der Zwischenstand wird fortgeschrieben statt jedes Mal neu durchgespielt. */
  function planung(zustand) {
    const z = sicht(zustand, ziehende(zustand)), lauf = neuerLauf();
    return { zustand: z, befiehl: b => fuehreAus(z, b, lauf, []) };
  }

  // ---- Kampf ----

  const angriffswert = (u, ziel) => (fliegt(ziel) ? T(u).luft : schwimmt(ziel) ? T(u).see ?? T(u).boden : T(u).boden);
  const inReichweite = (z, u, v) => {
    const a = abstand(u.x, u.y, v.x, v.y), [min, max] = weite(z, u);
    return a >= min && a <= max;
  };
  const feuerbereit = (u, z) => u.in === null && u.lp > 0 && bewaffnet(u) && !(T(u).artillerie && u.gefahren) && !schlaeft(z, u);
  const lauert = (u, z) => feuerbereit(u, z) && !T(u).artillerie;
  const kannTreffen = (z, u, v) => v.in === null && !v.verlassen && v.seite !== u.seite && angriffswert(u, v) > 0 && inReichweite(z, u, v) && sieht(z, u.seite, v);

  function schaden(z, u, v, gezielt = true) {
    let deckung = fliegt(v) ? 0 : gelaendeAuf(z, v.x, v.y).deckung;
    if ((T(u).artillerie || T(u).sturm) && !fliegt(v) && gebaeudeAuf(z, v.x, v.y)?.art === 'bunker') deckung /= 2; // Artillerie schlägt durch die Decke, Sturmtrupps kommen herein
    let roh = angriffswert(u, v) * (50 + Math.floor(u.lp / 2)) * (gezielt ? 100 : 50) * (100 - deckung)
      * (100 + bonus(u)) * (100 - bonus(v)) * (karg(z, u) ? 6 : 10);
    if (imBunker(z, u)) roh = roh / 2 * 3;
    if (T(u).nahschwach && abstand(u.x, u.y, v.x, v.y) <= 1) roh /= 2;
    if (T(v).taucht && !T(u).ortet) roh /= TIEFE;
    if (u.schock) roh = roh / 100 * (100 - SCHOCK.abzug);
    return Math.max(1, Math.floor(roh / 100000000000) - T(v).panzerung);
  }

  /** Ziele, die eine Einheit jetzt unter Feuer nehmen kann. */
  function ziele(z, id) {
    const u = einheit(z, id);
    return u && feuerbereit(u, z)
      ? z.einheiten.filter(v => kannTreffen(z, u, v)).map(v => ({ id: v.id, schaden: schaden(z, u, v) })) : [];
  }

  // ---- Auflösung ----

  /**
   * zuege: Befehle der ziehenden Seite in geplanter Reihenfolge.
   * angriffe: [{ id, ziel }] der angreifenden Seite; ziel null heißt „Feuer einstellen“.
   * Wer mehrfach schießt (salve), darf so viele Befehle bekommen, jeden auf ein anderes Ziel. Ihre Reihenfolge ist egal.
   */
  function loeseAuf(zustand, zuege, angriffe) {
    const z = kopie(zustand), E = [], lauf = neuerLauf();
    if (z.sieger) throw new Error('Die Partie ist zu Ende');
    const zs = ziehende(z), as = angreifende(z);

    // Befehle gelten für die Stellung vor der Phase, deshalb hier prüfen.
    const befehl = new Map(); // Einheit → Ziele, leere Liste heißt „Feuer einstellen“
    for (const a of angriffe) {
      const u = einheit(z, a.id), L = befehl.get(a.id);
      if (!u || u.seite !== as || (L && (a.ziel === null || !L.length || L.length >= (T(u).salve ?? 1) || L.includes(a.ziel)))) throw new Error('Unerlaubter Angriff: Einheit');
      if (a.ziel !== null && !ziele(z, a.id).some(q => q.id === a.ziel)) throw new Error('Unerlaubter Angriff: Ziel');
      if (L) { L.push(a.ziel); L.sort((p, q) => p - q); } else befehl.set(a.id, a.ziel === null ? [] : [a.ziel]);
    }

    // 1. Bewegungen
    if (heimlich(z)) {
      // Erst prüfen, ob der Plan nach dem Wissen der ziehenden Seite erlaubt ist, dann mit den wirklichen Gegnern ausführen
      const plan = sicht(z, zs), probe = neuerLauf(), wege = zuege.map(b => { const e = []; fuehreAus(plan, b, probe, e); const weg = e.find(q => q.art === 'bewegt')?.weg ?? []; if (e.some(q => q.art === 'eingestiegen')) weg.landet = true; return weg; });
      zuege.forEach((b, i) => fuehreAus(z, b, lauf, E, wege[i]));
    } else for (const b of zuege) fuehreAus(z, b, lauf, E);
    for (const u of z.einheiten) if (u.seite === zs) u.gefahren = lauf.bewegt.has(u.id);

    const erschuettert = []; // Orte, an denen eine Sondereinheit verloren ging
    const moral = v => { if (T(v).sonder) { erschuettert.push({ seite: v.seite, x: v.x, y: v.y, typ: v.typ, freund: v.freund }); if (z.einmalig && !v.freund) { ((z.gesperrt ??= {})[v.seite] ??= []).push(v.typ); (z.verloren ??= []).push({ typ: v.typ, seite: v.seite }); } } };
    /** Nimmt v aus der Partie, samt Mitfahrer, Wrack und Eintrag auf der Gedenktafel. */
    const faellt = v => {
      if (traegtKopf(z, v)) { Object.assign(z.sprengkopf, { traeger: null, x: v.x, y: v.y }); E.push({ art: 'abgesetzt', id: v.id, x: v.x, y: v.y, liegt: true }); } // Er bleibt liegen, hoch geht er davon nicht
      if (v.flieht) { // Asse geben auf, bevor sie fallen, und kommen in einer späteren Mission wieder
        z.einheiten = z.einheiten.filter(w => w !== v);
        E.push({ art: 'entkommen', id: v.id, x: v.x, y: v.y });
        return;
      }
      const mit = z.einheiten.filter(w => w.in === v.id).map(w => w.id);
      for (const w of z.einheiten) if ((w === v || w.in === v.id) && rang(w) >= VETERAN && !w.freund) {
        (z.gefallene ??= []).push({ typ: w.typ, seite: w.seite, ep: w.ep, name: w.name, abschuesse: w.abschuesse ?? 0, runde: z.runde });
      }
      moral(v);
      z.einheiten = z.einheiten.filter(w => w !== v && w.in !== v.id);
      const wrack = !fliegt(v) && !schwimmt(v) && T(v).partei !== 'pflanzen';
      if (wrack) {
        z.wracks = z.wracks.filter(w => w.x !== v.x || w.y !== v.y);
        z.wracks.push({ x: v.x, y: v.y, typ: v.typ });
      }
      E.push({ art: 'zerstoert', id: v.id, x: v.x, y: v.y, typ: v.typ, mit, wrack });
    };
    const feuer = new Set(); // Wer sich durch Schüsse oder eine Mine verraten hat

    // Minen: Wer im Zug über ein fremdes Minenfeld kam, löst es aus. Jede Mine trifft einmal.
    if (z.minen) for (const { id, weg } of E.filter(e => e.art === 'bewegt' || e.art === 'ausgestiegen')) {
      for (const [x, y] of weg.slice(1)) {
        const u = einheit(z, id), m = u && !fliegt(u) && !T(u).steigt && mineAuf(z, x, y, as);
        if (!m) continue;
        z.minen = z.minen.filter(q => q !== m);
        const vorher = u.lp;
        u.lp = Math.max(0, u.lp - MINE);
        feuer.add(id);
        E.push({ art: 'mine', id, x, y, schaden: vorher - u.lp, lp: u.lp });
        if (!u.lp) { u.x = x; u.y = y; faellt(u); } // Er bleibt auf dem Minenfeld liegen, nicht am Ende seines Wegs
      }
    }

    // 2. Angriffe
    const schiesse = (u, v, gezielt) => {
      const d = schaden(z, u, v, gezielt);
      feuer.add(u.id);
      lauf.verdient(u.id, Math.min(d, v.lp));
      v.lp = Math.max(0, v.lp - d);
      E.push({ art: 'angriff', id: u.id, ziel: v.id, schaden: d, lp: v.lp, gezielt });
      if (v.lp > 0) return;
      lauf.verdient(u.id, EP.abschuss);
      u.abschuesse = (u.abschuesse ?? 0) + 1;
      faellt(v);
    };
    const beschossen = new Map(); // Schütze → Ziele, die er in dieser Phase schon hatte
    const merke = (id, ziel) => beschossen.set(id, [...(beschossen.get(id) ?? []), ziel]);
    // Mit Mehrfachschüssen zählt eine feste Reihenfolge, damit es egal ist, in welcher die Befehle kamen
    const reihe = [...befehl]; if (z.partei) reihe.sort((a, b) => a[0] - b[0]);
    for (const [id, L] of reihe) for (const ziel of L) {
      const u = einheit(z, id), v = einheit(z, ziel);
      if (!v || !kannTreffen(z, u, v)) continue;
      schiesse(u, v, true);
      merke(id, ziel);
    }
    const uebrig = u => (T(u).salve ?? 1) - (beschossen.get(u.id)?.length ?? 0); // Schüsse ohne Treffer auf Befehl bleiben zum Lauern
    const laurer = z.einheiten.filter(u => u.seite === as && lauert(u, z) && uebrig(u) > 0
      && befehl.get(u.id)?.length !== 0).sort((a, b) => a.id - b.id);
    for (const u of laurer) while (uebrig(u) > 0) {
      const v = z.einheiten.filter(w => kannTreffen(z, u, w) && !beschossen.get(u.id)?.includes(w.id)).map(w => [w, schaden(z, u, w, false)])
        .sort((a, b) => b[1] - a[1] || a[0].lp - b[0].lp || a[0].id - b[0].id)[0];
      if (!v) break;
      schiesse(u, v[0], false);
      merke(u.id, v[0].id);
    }

    const eigene = () => z.einheiten.filter(u => u.seite === zs && u.in === null);

    // 3. Verseuchtes Land schadet den Menschen
    for (const u of eigene()) {
      if (fliegt(u) || T(u).partei !== 'menschen' || gebaeudeAuf(z, u.x, u.y) || z.gelaende[u.y][u.x] !== 'V' || u.lp <= 1) continue;
      const vorher = u.lp;
      u.lp = Math.max(1, u.lp - 5);
      E.push({ art: 'verseucht', id: u.id, schaden: vorher - u.lp, lp: u.lp });
    }
    // Verstrahltes Land schadet allem, was lebt
    if (z.strahlung) for (const u of eigene()) {
      if (fliegt(u) || T(u).partei === 'maschinen' || !strahlt(z, u.x, u.y) || u.lp <= 1) continue;
      const vorher = u.lp;
      u.lp = Math.max(1, u.lp - STRAHLUNG);
      E.push({ art: 'verstrahlt', id: u.id, schaden: vorher - u.lp, lp: u.lp });
    }

    // 4. Reparatur, nur die höchste zählt
    for (const u of eigene()) {
      if (fliegt(u) || u.lp >= 100) continue;
      const urbaum = T(u).heilt && nachbarn(u.x, u.y).some(([a, b]) => { const v = aufFeld(z, a, b); return v?.seite === zs && v.wurzelt && T(v).wurzelt; }); // Daneben heilen Pflanzen doppelt
      let plus = T(u).repariertSich ? T(u).reparatur : T(u).heilt && !karg(z, u) && !nachtruhe(z, u) ? T(u).heilt * (urbaum ? 2 : 1) : T(u).flick ?? 0, helfer = null;
      if (z.gebaeude.some(g => g.seite === zs && wirkt(z, g, 'ruestungswerk') && abstand(g.x, g.y, u.x, u.y) <= 1)) plus = Math.max(plus, WERKSTATT);
      for (const [a, b] of nachbarn(u.x, u.y)) {
        const v = aufFeld(z, a, b);
        if (v && v.seite === zs) {
          const r = schlaeft(z, v) ? 0 : T(v).reparatur ?? 0;
          if (r > plus) { plus = r; helfer = v.id; }
        }
      }
      plus = Math.min(plus, 100 - u.lp);
      if (!plus) continue;
      u.lp += plus;
      if (helfer !== null) lauf.verdient(helfer, plus);
      E.push({ art: 'repariert', id: u.id, plus, lp: u.lp });
    }

    // Auf dem Träger: Flieger werden repariert, wenn das Schiff den Kampf überstanden hat
    for (const u of z.einheiten.filter(v => v.seite === zs && v.in !== null && v.lp < 100)) {
      const f = einheit(z, u.in), plus = Math.min(T(f).deck ?? 0, 100 - u.lp);
      if (!plus) continue;
      u.lp += plus;
      lauf.verdient(f.id, plus);
      E.push({ art: 'repariert', id: u.id, plus, lp: u.lp, auf: f.id });
    }

    // Treibstoff: zählt nach dem eigenen Zug und dem Kampf. Wer zu lange über tiefem Meer war, stürzt ab.
    if (z.meer) for (const u of z.einheiten.filter(v => v.seite === zs && fliegt(v))) {
      const rest = lauf.verfehlt.has(u.id) ? Math.max(0, treibstoffNach(z, u)) : treibstoffNach(z, u);
      if (rest < 0) {
        if (rang(u) >= VETERAN && !u.freund) (z.gefallene ??= []).push({ typ: u.typ, seite: u.seite, ep: u.ep, name: u.name, abschuesse: u.abschuesse ?? 0, runde: z.runde });
        z.einheiten = z.einheiten.filter(w => w !== u);
        E.push({ art: 'abgestuerzt', id: u.id, x: u.x, y: u.y, typ: u.typ });
      } else if (rest < TREIBSTOFF) u.sprit = rest; else delete u.sprit;
    }

    // Satelliten: Die Kapsel landet nach dem Kampf, Aufklärung und Störung beginnen am Ende der Phase
    if (lauf.satellit) {
      const { einsatz, id, x, y } = lauf.satellit, e = { art: 'satellit', einsatz, seite: zs };
      z.satellit[zs] = z.runde + satellitPause(z, zs);
      if (einsatz === 'orbital') z.orbital[zs]--;
      if (einsatz === 'kapsel') {
        const w = einheit(z, id), u = w?.in === null ? w : null, plus = u ? Math.min(SATELLIT.heilt, 100 - u.lp) : 0; // Ist sie gefallen oder nicht ausgestiegen, ist die Kapsel verloren
        if (u) { u.lp += plus; E.push({ ...e, id, x: u.x, y: u.y, plus, lp: u.lp }); } else E.push({ ...e, plus: 0 });
      } else if (einsatz === 'material') { z.material[zs] += SATELLIT.material; E.push({ ...e, wert: SATELLIT.material }); }
      else E.push({ ...e, x, y, ...(einsatz === 'orbital' ? schlagvon(z, zs, lauf.satellit) : {}) });
    }

    // Schlag aus dem Weltraum: trifft nach dem nächsten eigenen Kampf alles am Boden, auch Eigene. Gebäude bleiben stehen, nur Bunker unter den Stäben nicht.
    for (const q of (z.signale ?? []).filter(v => v.art === 'orbital' && v.rest === 1 && !v.ruht)) {
      const treffer = [], tot = [];
      for (const v of z.einheiten.filter(w => w.in === null && !fliegt(w))) {
        const w = schlagAuf(q, v.x, v.y); if (!w) continue;
        v.lp = Math.max(0, v.lp - w); treffer.push({ id: v.id, lp: v.lp }); if (!v.lp) tot.push(v);
      }
      const heil = m => !schlagAuf(q, m.x, m.y);
      if (z.minen) { z.minen = z.minen.filter(heil); z.sperren = z.sperren.filter(heil); }
      const folgen = nachSchlag(z, q);
      E.push({ art: 'einschlag', seite: q.seite, x: q.x, y: q.y, ...(q.waffe ? { waffe: q.waffe } : {}), ...(q.waffe === 'staebe' ? { richtung: q.richtung ?? 0 } : {}), treffer, ...folgen });
      for (const v of tot) faellt(v);
      if (q.waffe === 'komet') keime(z, E, q);
    }

    // Einwurzeln: Der Wald wächst erst jetzt, im Kampf galt noch das alte Gelände
    for (const b of zuege) {
      const u = b.art === 'einwurzeln' && einheit(z, b.id);
      if (!u) continue;
      const felder = waldfelder(z, u.x, u.y);
      z.gelaende = z.gelaende.map((r, y) => [...r].map((c, x) => (felder.some(f => f[0] === x && f[1] === y) ? 'W' : c)).join(''));
      E.push({ art: 'eingewurzelt', id: u.id, x: u.x, y: u.y, seite: zs, felder });
    }

    // 5. Einnehmen
    let hq = false;
    for (const u of eigene()) {
      const g = gebaeudeAuf(z, u.x, u.y);
      if (!g || g.seite === zs || !T(u).einnehmen || g.art === 'festung' || (u.freund && g.art === 'hq')) continue; // Das HQ gehört dem Spieler
      g.seite = zs;
      hq ||= g.art === 'hq';
      if (g.bau) { E.push({ art: 'bau_verloren', x: g.x, y: g.y, typ: g.bau.typ, seite: g.bau.seite }); delete g.bau; } // Das Material ist weg
      if (g.art in SONDERBAU) g.seit = z.runde;
      if (g.art === 'zentrum') z.satellit[zs] = Math.max(z.satellit[zs], z.runde + 1); // Bis die Satelliten antworten, dauert es eine Runde
      lauf.verdient(u.id, EP.einnehmen);
      E.push({ art: 'eingenommen', id: u.id, x: g.x, y: g.y, seite: zs });
    }

    // Verlassene Schiffe: Wer Gebäude einnehmen kann, geht vom Feld daneben an Bord und bringt das Schiff wieder in Gang
    for (const v of z.einheiten.filter(w => w.verlassen && w.seite === zs)) {
      const u = eigene().find(w => w !== v && !w.freund && T(w).einnehmen && abstand(w.x, w.y, v.x, v.y) === 1);
      if (!u) continue;
      delete v.verlassen; delete v.freund;
      lauf.verdient(u.id, EP.einnehmen);
      E.push({ art: 'bemannt', id: v.id, von: u.id, x: v.x, y: v.y, typ: v.typ, seite: zs, lp: v.lp });
    }

    // Funde sichern: eine eigene Bodeneinheit steht nach dem Kampf auf dem Feld
    const F = z.fund, finder = F && !F.gesichert && zs === 'A' && eigene().find(u => !u.freund && !fliegt(u) && u.x === F.x && u.y === F.y);
    if (finder) { F.gesichert = true; E.push({ art: 'fund', id: finder.id, x: F.x, y: F.y }); }

    // Flut: nur wenn der Zünder den Angriff überlebt hat. Sie trifft alles am Boden, auch Eigene.
    const flut = lauf.zuender !== undefined && Boolean(einheit(z, lauf.zuender));
    if (flut) {
      const weg = [...treiben(z, 'A'), ...treiben(z, 'B')], ids = new Set(weg.map(u => u.id)), g = z.gebaeude.find(q => q.art === 'damm');
      for (const w of z.einheiten) if ((ids.has(w.id) || ids.has(w.in)) && rang(w) >= VETERAN && !w.freund) {
        (z.gefallene ??= []).push({ typ: w.typ, seite: w.seite, ep: w.ep, name: w.name, abschuesse: w.abschuesse ?? 0, runde: z.runde });
      }
      weg.forEach(moral);
      z.einheiten = z.einheiten.filter(w => !ids.has(w.id) && !ids.has(w.in));
      z.wracks = z.wracks.filter(w => !inFlut(z, w.x, w.y));
      z.geflutet = true;
      E.push({ art: 'flut', id: lauf.zuender, x: g.x, y: g.y, ids: [...ids], maschinen: weg.filter(u => u.seite !== zs).length });
    }

    // Sprengkopf: Arbeit am Zünder zählt nur, wenn der Trupp den Beschuss überlebt hat. Der Zünder läuft in den Zügen dessen, der ihn gestellt hat.
    const Q = z.sprengkopf;
    let gezuendet = false;
    if (Q && !Q.gezuendet) {
      const lebt = id => id !== undefined && einheit(z, id);
      if (lebt(lauf.entschaerfer)) {
        Object.assign(Q, { stand: 0, seite: null, rest: null });
        E.push({ art: 'entschaerft', id: lauf.entschaerfer, x: Q.x, y: Q.y, seite: zs });
      } else if (Q.rest !== null && Q.seite === zs) {
        Q.rest--;
        if (Q.rest > 0) E.push({ art: 'zuender', x: Q.x, y: Q.y, seite: zs, rest: Q.rest });
        else { gezuendet = true; zuende(z, E, moral); }
      } else if (lebt(lauf.schaerfer)) {
        Q.stand = (Q.seite === zs ? Q.stand : 0) + 1; Q.seite = zs;
        if (Q.stand >= SPRENGKOPF.arbeit) Q.rest = SPRENGKOPF.zuender;
        E.push({ art: 'geschaerft', id: lauf.schaerfer, x: Q.x, y: Q.y, seite: zs, stand: Q.stand, rest: Q.rest });
      }
    }

    // Erfahrung zählt erst nach dem Kampf, damit angezeigter und echter Schaden gleich bleiben.
    for (const u of z.einheiten) {
      const vorher = rang(u);
      u.ep = (u.ep ?? 0) + (lauf.ep.get(u.id) ?? 0);
      const r = rang(u);
      if (r === vorher) continue;
      if (r >= VETERAN && u.name === undefined && !u.freund) u.name = (z.benannt ??= { A: 0, B: 0 })[u.seite]++;
      E.push({ art: 'befoerdert', id: u.id, rang: r });
    }

    // 6. Neubauten
    z.material[zs] -= lauf.stellungen;
    const stelle = (typ, x, y) => {
      const u = { id: z.naechsteId++, typ, seite: zs, x, y, lp: 100, gefahren: false, in: null, seit: 0, ep: 0, abschuesse: 0, kann: [...(z.technik?.[zs] ?? [])] };
      z.einheiten.push(u);
      E.push({ art: 'gebaut', id: u.id, x, y, typ });
    };
    for (const g of z.gebaeude) if (g.bau?.seite === zs && z.runde >= g.bau.fertig) { // Bezahlt ist sie schon
      if (aufFeld(z, g.x, g.y)) { E.push({ art: 'bau_blockiert', x: g.x, y: g.y }); continue; } // Sie wartet, bis das Feld frei ist
      E.push({ art: 'bau_fertig', x: g.x, y: g.y, typ: g.bau.typ, seite: zs });
      stelle(g.bau.typ, g.x, g.y);
      delete g.bau;
    }
    for (const b of lauf.bau) {
      if (D.einheiten[b.typ].sonder) { // Bezahlt wird sofort, gebaut über zwei Runden, und der Gegner sieht es
        const g = gebaeudeAuf(z, b.x, b.y);
        g.bau = { typ: b.typ, seite: zs, fertig: z.runde + BAUZEIT };
        z.material[zs] -= D.einheiten[b.typ].kosten;
        E.push({ art: 'baubeginn', x: b.x, y: b.y, typ: b.typ, seite: zs, fertig: g.bau.fertig });
        continue;
      }
      if (aufFeld(z, b.x, b.y)) { E.push({ art: 'bau_blockiert', x: b.x, y: b.y }); continue; }
      stelle(b.typ, b.x, b.y);
      z.material[zs] -= D.einheiten[b.typ].kosten;
    }

    // Moralschock: beginnt erst nach der Phase, damit kein Schuss davon abhängt, wer zuerst feuert
    for (const u of z.einheiten) if (u.schock && !--u.schock) delete u.schock;
    for (const { seite, x, y, typ, freund } of erschuettert) {
      const L = z.einheiten.filter(u => u.seite === seite && u.in === null && abstand(u.x, u.y, x, y) <= SCHOCK.radius);
      // Der Schock trifft genau einen eigenen Angriff. Beim wechselnden Beginn haben die beiden Phasen nach einer ersten Hälfte dieselben Rollen.
      for (const u of L) u.schock = z.beginn === 'wechsel' && z.phase === 1 ? (seite === zs ? 1 : 3) : SCHOCK.dauer;
      E.push({ art: 'moralschock', seite, x, y, typ, ids: L.map(u => u.id), ...(freund ? { freund: true } : {}) });
    }

    // 7. Sieg
    const erledigt = s => (!(z.nebel || z.meer) || (z.blick ?? s) === s) && !z.einheiten.some(u => u.seite === s && !u.freund) && !z.gebaeude.some(g => (istWerk(g) || g.art === 'festung') && g.seite === s) && !z.wellen?.some(w => w.seite === s);
    const siegt = (s, grund) => { z.sieger = s; z.grund = grund; E.push({ art: 'sieg', seite: s, grund }); };
    const Z = z.ziel, amEnde = z.phase === 2 && z.runde >= (Z?.runde ?? RUNDEN_MAX) && !(Q?.rest && Q.seite === Z?.seite); // Ein laufender Zünder darf noch ablaufen
    const erreicht = Z?.art === 'erreichen' && amZiel(z) >= (Z.anzahl ?? 1);
    if (gezuendet) siegt(zs, zs === 'A' ? 'festung' : 'lager');
    else if (hq) siegt(zs, 'hauptquartier');
    else if (Z?.retten && gerettet(z) < Z.retten) siegt(gegner(Z.seite), schiffsziel(z) ? 'schiff' : 'herzen');
    else if (flut) siegt(Z.seite, 'flut');
    else if (erreicht) siegt(Z.seite, 'erreicht');
    else if (erledigt(zs)) siegt(as, 'vernichtet');
    else if (erledigt(as)) siegt(zs, 'vernichtet');
    else if (amEnde && Z) Z.art === 'halten' ? siegt(Z.seite, 'gehalten') : siegt(gegner(Z.seite), 'zeit');
    else if (amEnde) {
      const bauten = s => z.gebaeude.filter(g => g.seite === s && !['bunker', 'zentrum'].includes(g.art)).length;
      const wert = s => z.einheiten.filter(u => u.seite === s).reduce((n, u) => n + T(u).kosten * u.lp, 0);
      const d = bauten('A') - bauten('B') || wert('A') - wert('B');
      siegt(d > 0 ? 'A' : 'B', 'rundengrenze');
    } else {
      if (z.phase === 2) { z.phase = 1; z.runde++; if ((z.runde - 1) % TAG === 0) wachse(z, E); if (z.wellen) verstaerke(z, E); laufeUeber(z, E); } else z.phase = 2;
      zahleErtrag(z);
    }
    if (z.signale) {
      // Ein Einsatz gilt für einen Zug jeder Seite. Zieht dieselbe Seite zweimal nacheinander, ruht er beim zweiten Mal und gilt danach weiter.
      z.signale = z.signale.map(({ ruht, ...q }) => (ruht ? q : { ...q, rest: q.rest - 1 })).filter(q => q.rest > 0).map(q => (wieder(z) && q.rest < SATELLIT.dauer ? { ...q, ruht: true } : q));
      const b = lauf.satellit;
      if (b && ['aufklaerung', 'stoerung', 'orbital'].includes(b.einsatz)) z.signale.push({ art: b.einsatz, seite: zs, x: b.x, y: b.y, rest: SATELLIT.dauer, ...(b.einsatz === 'orbital' ? schlagvon(z, zs, b) : {}) });
    }
    if (z.nebel || z.meer) {
      for (const u of z.einheiten) if (feuer.has(u.id)) { if (z.nebel || T(u).taucht) u.blitz = true; } else if (!wieder(zustand) || u.seite !== as) delete u.blitz; // Wer schoss, bleibt sichtbar, bis der Gegner einmal angreifen konnte
      if (z.nebel) merkeSpuren(zustand, z);
      if (Q) merkeKopf(z);
    }
    return { zustand: z, ereignisse: E };
  }

  /** Die Zündung: Im Umkreis bleibt nichts, auch nichts Eigenes. Einheiten, Gebäude und Stellungen sind weg, das Land ist verwüstet. */
  function zuende(z, E, moral) {
    const q = z.sprengkopf, nah = o => abstand(o.x, o.y, q.x, q.y) <= SPRENGKOPF.radius, ids = new Set(z.einheiten.filter(nah).map(u => u.id));
    const weg = z.einheiten.filter(u => ids.has(u.id));
    for (const w of weg) if (rang(w) >= VETERAN && !w.freund) (z.gefallene ??= []).push({ typ: w.typ, seite: w.seite, ep: w.ep, name: w.name, abschuesse: w.abschuesse ?? 0, runde: z.runde });
    weg.forEach(moral);
    const haus = z.gebaeude.filter(nah);
    z.gelaende = verwuestet(z.gelaende, q.x, q.y, haus);
    z.einheiten = z.einheiten.filter(w => !ids.has(w.id));
    for (const f of ['gebaeude', 'wracks', 'minen', 'sperren']) if (z[f]) z[f] = z[f].filter(o => !nah(o));
    Object.assign(q, { gezuendet: true, rest: 0 });
    E.push({ art: 'zuendung', x: q.x, y: q.y, seite: q.seite, ids: [...ids], menschen: weg.filter(u => u.seite === 'A').length, maschinen: weg.filter(u => u.seite === 'B').length, gebaeude: haus.length });
  }
  /** Gelände nach der Zündung: in der Mitte der Krater, ringsum Trümmer und verseuchtes Land. Fels und Wasser bleiben. */
  const verwuestet = (gelaende, x0, y0, haus = []) => gelaende.map((r, y) => [...r].map((c, x) => {
    const d = abstand(x, y, x0, y0);
    if (d > SPRENGKOPF.radius || '~MN'.includes(c)) return c;
    if (d <= 1) return 'K';
    return c === 'G' ? c : 'WRH'.includes(c) || haus.some(g => g.x === x && g.y === y) ? 'T' : 'V';
  }).join(''));

  /**
   * Was ein Schlag am Gelände ändert: { felder: [[x, y, Gelände]], bunker? }. Der frühere Orbitalschlag alter Spielstände ändert nichts.
   * z.narben merkt sich für die Darstellung, welche Waffe welches Land getroffen hat. Auf die Regeln wirken nur die geänderten Felder.
   */
  function nachSchlag(z, q) {
    if (!q.waffe) return {};
    const felder = [], weg = [];
    for (const { x, y } of schlagfelder(z, q)) {
      const g = gebaeudeAuf(z, x, y), c = z.gelaende[y][x];
      if (abstand(q.x, q.y, x, y) > 1 && q.waffe === 'laser') continue; // Im zweiten Ring gibt es Schaden, aber kein Feuer
      if ((!g || g.art === 'bunker') && !'~MN'.includes(c) && !(z.narben ??= []).some(f => f.x === x && f.y === y && f.waffe === q.waffe)) z.narben.push({ x, y, waffe: q.waffe });
      if (q.waffe === 'staebe') { if (g?.art === 'bunker') weg.push(g); if (g ? g.art === 'bunker' : c === 'P') felder.push([x, y, 'T']); }
      else if (q.waffe === 'laser') { if (!g && c === 'W') felder.push([x, y, 'E']); }
      else if (!g && !'~MNAGKV'.includes(c)) felder.push([x, y, 'V']); // Wasser, Strand, Fels und Krater bleiben, was sie sind
    }
    if (weg.length) z.gebaeude = z.gebaeude.filter(g => !weg.includes(g));
    if (felder.length) z.gelaende = z.gelaende.map((r, y) => [...r].map((c, x) => felder.find(f => f[0] === x && f[1] === y)?.[2] ?? c).join(''));
    return { felder, ...(weg.length ? { bunker: weg.map(g => ({ x: g.x, y: g.y })) } : {}) };
  }
  /** Der Ableger des Kometen: im Ziel, steht dort noch jemand oder ein Gebäude, auf dem ersten freien Feld daneben. */
  function keime(z, E, q) {
    const platz = [[q.x, q.y], ...nachbarn(q.x, q.y)].find(([x, y]) => freierBoden(z, x, y));
    if (platz) treibe(z, E, ABLEGER, q.seite, platz);
  }
  const freierBoden = (z, x, y) => imFeld(z, x, y) && !aufFeld(z, x, y) && !gebaeudeAuf(z, x, y) && ['E', 'W', 'V'].includes(z.gelaende[y][x]);
  function treibe(z, E, typ, seite, [x, y], freund = false) {
    const neu = { id: z.naechsteId++, typ, seite, x, y, lp: 100, gefahren: false, in: null, seit: 0, ep: 0, abschuesse: 0, kann: [], ...(freund ? { freund: true } : {}) };
    z.einheiten.push(neu);
    E.push({ art: 'getrieben', id: neu.id, x, y, typ, seite, ...(freund ? { freund: true } : {}) });
  }

  /** So viele Einheiten der Außenlinie stehen noch. */
  const linie = z => z.einheiten.filter(u => u.linie).length;
  /** Fällige Verstärkung betritt die Karte, je Einheit auf dem nächsten freien Feld zum vorgesehenen. */
  function verstaerke(z, E) {
    const faellig = w => z.runde >= w.runde || (w.linie && !linie(z));
    for (const w of z.wellen.filter(faellig)) {
      const neue = [];
      for (const { typ, x, y } of w.einheiten) {
        let platz = null;
        for (let b = 0; b < z.hoehe; b++) for (let a = 0; a < z.breite; a++) {
          const d = abstand(a, b, x, y);
          if ((!platz || d < platz.d) && !aufFeld(z, a, b) && !gebaeudeAuf(z, a, b) && D.gelaende[z.gelaende[b][a]].kosten[D.einheiten[typ].antrieb] != null) platz = { d, x: a, y: b };
        }
        if (!platz) continue;
        const u = { id: z.naechsteId++, typ, seite: w.seite, x: platz.x, y: platz.y, lp: 100, gefahren: false, in: null, seit: 0, ep: 0, abschuesse: 0, kann: [...z.technik[w.seite]] };
        z.einheiten.push(u); neue.push({ id: u.id, typ, x: u.x, y: u.y });
      }
      if (neue.length) E.push({ art: 'verstaerkung', seite: w.seite, einheiten: neue });
    }
    z.wellen = z.wellen.filter(w => !faellig(w));
  }

  /** Überläufer: Wer das Merkmal wechselt trägt, steht ab dieser Runde als Verbündeter auf der anderen Seite. */
  function laufeUeber(z, E) {
    for (const u of z.einheiten.filter(v => v.wechselt && z.runde >= v.wechselt)) {
      delete u.wechselt; u.seite = gegner(u.seite); u.freund = true; u.gefahren = false;
      E.push({ art: 'uebergelaufen', id: u.id, typ: u.typ, seite: u.seite, x: u.x, y: u.y, lp: u.lp, ep: u.ep });
    }
  }

  /** Sonnenaufgang: Jede Pflanze wird stärker, jedes Wurzelherz treibt einen Ableger. */
  function wachse(z, E) {
    for (const u of z.einheiten.filter(v => T(v).partei === 'pflanzen')) {
      const vorher = rang(u);
      u.ep += WUCHS;
      if (rang(u) !== vorher) E.push({ art: 'gewachsen', id: u.id, rang: rang(u) });
      const typ = T(u).treibt, platz = typ && nachbarn(u.x, u.y).find(([x, y]) => freierBoden(z, x, y));
      if (platz) treibe(z, E, typ, u.seite, platz, Boolean(u.freund));
    }
  }

  /**
   * Was eine Seite von einer Phase mitbekommt: { vorher, ereignisse } für die Wiedergabe.
   * Wer geschossen hat, ist von Anfang an zu sehen, gegnerische Wege nur auf eingesehenen Feldern.
   */
  function wahrnehmung(vorher, nachher, ereignisse, seite) {
    if (vorher.minen) { // Fremde Minen verrät auch die Wiedergabe nicht
      ereignisse = ereignisse.filter(e => e.art !== 'vermint' || kenntMine(nachher, seite, e));
      ereignisse = ereignisse.filter(e => e.art !== 'geraeumt' || e.sperre || e.seite === seite || vorher.minen.some(m => m.x === e.x && m.y === e.y && kenntMine(vorher, seite, m)));
    }
    if (vorher.satellit) { // Vom Gegner bemerkt man nur Störungen und Kapseln an sichtbaren Einheiten
      ereignisse = ereignisse.filter(e => e.art !== 'satellit' || e.seite === seite || ['stoerung', 'orbital'].includes(e.einsatz)
        || (e.einsatz === 'kapsel' && nachher.einheiten.some(u => u.id === e.id && sieht(nachher, seite, u))));
    }
    if (!vorher.nebel && !vorher.meer) return { vorher: sicht(vorher, seite), ereignisse };
    const v = sicht(vorher, seite), da = new Set(v.einheiten.map(u => u.id)), typ = new Map();
    for (const u of [...nachher.einheiten, ...vorher.einheiten]) typ.set(u.id, u); // Überläufer zählen in dieser Phase noch zur alten Seite
    const fremd = id => typ.get(id)?.seite !== seite, am = new Map(vorher.einheiten.map(u => [u.id, u]));
    const zeigt = new Set(nachher.einheiten.filter(u => sieht(nachher, seite, u)).map(u => u.id)), L = [];
    if (!vorher.nebel) for (const u of [...vorher.einheiten, ...nachher.einheiten]) if (!T(u).taucht) zeigt.add(u.id); // Ohne Nebel bleiben nur Taucher verborgen
    for (const e of ereignisse) if (e.art === 'angriff') { zeigt.add(e.id); zeigt.add(e.ziel); } else if (e.art === 'mine') zeigt.add(e.id); else if (e.art === 'einschlag') for (const q of e.treffer) zeigt.add(q.id);
    for (const e of ereignisse) if (e.art === 'abgestuerzt' && siehtFeld(vorher, seite, e.x, e.y, false)) zeigt.add(e.id);
    const E = [];
    for (const e of ereignisse) {
      if ((e.art === 'bewegt' || e.art === 'ausgestiegen') && fremd(e.id)) {
        const offen = e.weg.map(([x, y]) => siehtBei(vorher, seite, typ.get(e.id), x, y)), a = offen.indexOf(true), b = offen.lastIndexOf(true);
        const n = e.weg.length - 1, bis = zeigt.has(e.id) ? n : b, erstes = a < 0 ? n : a;
        const von = erstes === bis ? Math.max(0, bis - 1) : erstes; // Sonst stünde er ohne Bewegung plötzlich da
        if (bis < 0 || (a < 0 && !zeigt.has(e.id))) { if (da.has(e.id)) E.push({ art: 'verschwunden', id: e.id }); continue; }
        if (von < bis) E.push(e.art === 'bewegt' ? { ...e, weg: e.weg.slice(von, bis + 1) } : e);
        if (!da.has(e.id)) L.push({ ...am.get(e.id), in: null, x: e.weg[von][0], y: e.weg[von][1] });
        if (!zeigt.has(e.id)) E.push({ art: 'verschwunden', id: e.id });
      } else if (['eingestiegen', 'geborgen', 'verseucht', 'verstrahlt', 'repariert', 'befoerdert', 'gebaut', 'gewachsen', 'getrieben', 'bau_blockiert', 'verhindert', 'abgestuerzt', 'bemannt'].includes(e.art)) {
        const s = e.art === 'bau_blockiert' ? vorher.gebaeude.find(g => g.x === e.x && g.y === e.y)?.seite : null;
        if (e.art === 'bau_blockiert' ? s === seite : !fremd(e.id) || zeigt.has(e.id)) E.push(e.art === 'bemannt' && fremd(e.von) && !zeigt.has(e.von) ? { ...e, von: null } : e); // Wer an Bord ging, sieht nur, wer hinsieht
      } else if (['vermint', 'gesperrt', 'geraeumt'].includes(e.art) && fremd(e.id) && !zeigt.has(e.id)) {
        const { id, ...rest } = e; E.push(rest); // Die Sperre ist zu sehen, der Pionier nicht
      } else if (e.art === 'eingewurzelt' && fremd(e.id) && !zeigt.has(e.id)) {
        const { id, ...rest } = e; E.push(rest); // Den neuen Wald sieht jeder
      } else if (['aufgenommen', 'abgesetzt', 'geschaerft', 'entschaerft'].includes(e.art) && fremd(e.id) && !zeigt.has(e.id)) {
        const { id, ...rest } = e; // Den laufenden Zünder bemerkt jeder, alles andere nur, wer hinsieht
        if (e.rest || (e.art === 'entschaerft' && vorher.sprengkopf.rest !== null) || siehtFeld(vorher, seite, e.x, e.y, false)) E.push(rest);
      } else if (e.art === 'moralschock') {
        E.push({ ...e, ids: e.ids.filter(id => !fremd(id) || zeigt.has(id)) });
      } else if (e.art === 'verstaerkung' && e.seite !== seite) {
        const einheiten = e.einheiten.filter(u => zeigt.has(u.id)); if (einheiten.length) E.push({ ...e, einheiten });
      } else E.push(e);
    }
    const dazu = new Set([...v.einheiten, ...L].map(u => u.id));
    for (const id of zeigt) if (!dazu.has(id) && am.has(id) && !E.some(e => e.art === 'bewegt' && e.id === id) && ereignisse.some(e => (e.art === 'angriff' && (e.id === id || e.ziel === id)) || (e.art === 'mine' && e.id === id) || (e.art === 'einschlag' && e.treffer.some(q => q.id === id)))) L.push(am.get(id));
    return { vorher: { ...v, einheiten: [...v.einheiten, ...kopie(L)].sort((a, b) => a.id - b.id) }, ereignisse: E };
  }

  function gibAuf(zustand, seite) {
    return { ...kopie(zustand), sieger: gegner(seite), grund: 'aufgegeben' };
  }

  return {
    T, neuePartie, amZiel, gerettet, schiffsziel, linie, inFlut, kannZuenden, misstraut, schlaeft, karg, erste, ziehende, angreifende, wieder, istNacht, einheit, aufFeld, gebaeudeAuf, gelaendeAuf,
    geleitet, erreichbar, aussteigen, baubar, plane, planung, ziele, schaden, feuerbereit, lauert, fliegt, bewaffnet, loeseAuf, gibAuf, sicht, sieht, siehtFeld, weitblick, wahrnehmung,
    schrittkosten, sperreAuf, imBunker, weite, kenntMine, pionierarbeit, STELLUNG, MINE,
    einsaetze, satellitAb, satellitPause, imSchlag, schlagfelder, weltraumwaffe, unterAuge, gestoert, SATELLIT,
    partei, istWerk, wirkt, gesperrt, sonderbau, kannWurzeln, waldfelder, behuetet, SONDERBAU, HALTEN, BAUZEIT, SCHOCK, WERKSTATT, NACHTWACHE,
    SPRENGKOPF, STRAHLUNG, strahlt, sprengziel, zuendplatz, traegtKopf, kannAufnehmen, kannAbsetzen, kannSchaerfen, kannEntschaerfen, imZuender, verwuestet,
    schwimmt, anBord, amUfer, liegtAn, passt, abstand, ueberMeer, geortet, getaucht, heimlich, treibstoff, treibstoffNach, TREIBSTOFF, START,
  };
}
