// Computergegner. Reine Funktionen wie der Regelkern: gleiche Stellung, Stufe und Saat ergeben
// immer den gleichen Plan. Der Bot bekommt nur die offene Stellung, nie den verdeckten Plan der Gegenseite.
import { nachbarn, abstand } from './hex.js';

// kopf: wie die Seite ohne Uhr mit dem Sprengkopf umgeht. trupp: so viele Kämpfer decken ihn, wenn er liegt, jagd: so weit verfolgt er einen fremden Wagen,
// vorsicht: Ab so viel erwartetem Verlust (Anteil am Wagenwert) hebt er ihn nicht auf.
// missionsbau: Auch in Missionen antwortet seine Bauwahl auf die gesehene Panzermasse, außer die Karte hat bauwahl 'alt', siehe baue.
export const STUFEN = {
  leicht: { rauschen: 90, gefahr: 0.15, deckung: 0, auslassen: 25, hqSchutz: false, klugBauen: false, rueckzug: false },
  mittel: { rauschen: 12, gefahr: 0.7, deckung: 0.5, auslassen: 0, hqSchutz: true, klugBauen: true, rueckzug: true },
  schwer: { rauschen: 4, gefahr: 0.7, deckung: 0.5, auslassen: 0, hqSchutz: true, klugBauen: true, rueckzug: true, vorausschau: true, missionsbau: true, kopf: { trupp: 10, jagd: 20, vorsicht: 0.7 } },
};
const gegner = s => (s === 'A' ? 'B' : 'A');
const GEBAEUDEWERT = { hq: 2000, schiff: 1400, fabrik: 450, mine: 500, labor: 400, damm: 700, bunker: 60, zentrum: 420, hafen: 420, ruestungswerk: 600, kernschmiede: 600, mutterbaum: 600 };
const SPAREN = { kaempfer: 4, verhaeltnis: 1 }; // Ab so vielen Kämpfern und so viel Armee gegenüber der gesehenen spart er auf eine Sondereinheit
const FERN = 60; // Zuschlag im Wegmaß für alles, was mit diesem Antrieb nicht erreichbar ist

export function macheBot(D, R) {
  const T = R.T;
  const wert = u => T(u).kosten;
  const werk = g => R.istWerk(g) || g.art === 'hafen';
  /** Was die Einnahme bringt: Wer dabei den Bau einer Sondereinheit zerstört, gewinnt ihr ganzes Material. Bau und Besitz sind öffentlich. */
  const beute = g => GEBAEUDEWERT[g.art] + (g.bau ? D.einheiten[g.bau.typ].kosten : 0);
  const zug_ = (z, s, g) => (g.art in R.SONDERBAU ? (g.bau ? 8 : R.SONDERBAU[g.art] === R.partei(z, s) ? 4 : 2) : 0); // So viele Felder Umweg ist es zusätzlich wert

  function wuerfel(z, saat) {
    let h = (saat % 1000003) * 31 + z.runde * 997 + z.phase * 7919 + 17;
    for (const u of z.einheiten) h = (h * 33 + u.id * 101 + u.x * 13 + u.y * 7 + u.lp) % 2147483629;
    h = (h % 2147483646) + 1;
    return n => { h = h * 16807 % 2147483647; return h % n; };
  }

  /**
   * Bei gleich guten Feldern und Gebäuden gewinnt das erste in der Reihe. Gezählt wird deshalb vom Gegner her: Sonst rückt bei
   * Gleichstand vor, wer unten steht, und zurück, wer oben steht. Missionen behalten die alte Zählung von oben, auf sie sind sie abgestimmt.
   */
  function sichtweise(z, s) {
    const hq = eigen => z.gebaeude.find(g => g.art === 'hq' && (g.seite === s) === eigen), a = hq(true), b = hq(false);
    if (z.ziel || !a || !b) return L => L;
    const v = b.y > a.y || (b.y === a.y && b.x > a.x) ? -1 : 1;
    return (L, k = 1) => [...L].sort((p, q) => v * k * (p.y - q.y || p.x - q.x));
  }

  /** Wegkosten von jedem Feld zum Ziel, ohne Einheiten. */
  function wegfeld(z, typ, x, y, quellen = null) {
    const d = new Array(z.breite * z.hoehe).fill(Infinity), offen = quellen ?? [[x, y]];
    for (const [a, b] of offen) d[b * z.breite + a] = 0;
    for (let i = 0; i < offen.length; i++) {
      const [a, b] = offen[i], k = R.schrittkosten(z, typ, a, b) ?? (a === x && b === y ? 1 : null);
      if (k === null) continue;
      const neu = d[b * z.breite + a] + k;
      for (const [c, e] of nachbarn(a, b)) {
        if (c < 0 || e < 0 || c >= z.breite || e >= z.hoehe) continue;
        if (R.schrittkosten(z, typ, c, e) === null || d[e * z.breite + c] <= neu) continue;
        d[e * z.breite + c] = neu;
        offen.push([c, e]);
      }
    }
    return d;
  }
  function macheWege(z) {
    const m = new Map(), bunker = z.gebaeude.some(g => g.art === 'bunker'), sperren = z.sperren?.length;
    return (u, x, y, ziel) => {
      // Mehr als der Antrieb zählt nur im Bunker (nicht jeder kommt hinein) und an Sperren (Kosten je nach Bewegung).
      const n = `${T(u).antrieb}${T(u).steigt ? '!' : ''},${bunker && Boolean(T(u).einnehmen)},${sperren ? Math.min(3, T(u).bewegung) : 0},${ziel.x},${ziel.y}`;
      if (!m.has(n)) m.set(n, wegfeld(z, u.typ, ziel.x, ziel.y));
      const d = m.get(n)[y * z.breite + x];
      return d === Infinity ? FERN + abstand(x, y, ziel.x, ziel.y) : d;
    };
  }

  /** Kampfwert gegen dieses Ziel: Flieger, Schiff oder Bodeneinheit */
  const kraft = (u, v) => (R.fliegt(v) ? T(u).luft : R.schwimmt(v) ? T(u).see ?? T(u).boden : T(u).boden);
  const trifft = (z, u, v, x, y) => {
    const a = abstand(u.x, u.y, x, y), [min, max] = R.weite(z, u);
    return a >= min && a <= max && !v.verlassen && kraft(u, v) > 0;
  };
  const jagt = t => t.antrieb === 'luft' && t.luft > t.boden; // Jäger
  const bombt = t => t.antrieb === 'luft' && t.see > t.boden / 2 && !t.luft; // Bomber
  const nutzen = (d, v) => Math.min(d, v.lp) * wert(v) / 100 + (d >= v.lp ? wert(v) * 0.4 + (T(v).einnehmen ? 80 : 0) : 0);

  /** Leichte Kampfschiffe fahren auch Ziele am Ufer an, statt nur anderen Schiffen nach. */
  const kueste = u => R.schwimmt(u) && T(u).boden >= 30 && !T(u).ortet;

  /** Versenkt man ein beladenes Schiff, zählt die Ladung mit. Was genau an Bord ist, sieht niemand. */
  const ladung = (z, d, v) => (z.meer && d >= v.lp ? 250 * R.anBord(z, v).length : 0);

  /** Erwarteter Verlust, wenn u in dieser Phase auf (x, y) steht. */
  function gefahr(z, u, x, y, feinde) {
    if (T(u).taucht && !u.blitz && !R.geortet(z, gegner(u.seite), x, y)) return 0; // Auf ein U-Boot, das niemand bemerkt, schießt keiner
    let summe = 0;
    const da = { ...u, x, y };
    for (const e of feinde) {
      if (!R.feuerbereit(e, z) || !trifft(z, e, u, x, y)) continue;
      const gezielt = trifft(z, e, u, u.x, u.y);
      if (!gezielt && !R.lauert(e, z)) continue;
      summe += R.schaden(z, e, da, gezielt) * (gezielt ? 0.7 : 0.8);
    }
    return Math.min(summe, u.lp) * wert(u) / 100 + (summe >= u.lp ? wert(u) * 0.4 : 0);
  }

  // ---- Sprengkopf. Nur auf Karten, die einen haben. Er plant mit dem, was seine Seite von ihm weiß. ----

  /**
   * Aufträge am Sprengkopf. Führt aus, was sofort geht, und gibt zurück, wer wohin soll:
   * { ziel: Map id → { x, y, halt }, abzug(u, f): was es kostet, dort zu stehen, fremd, brauche }
   */
  function kopfplan({ z, S, s, jetzt, befiehl, wege, frei, fertig, feinde, vermutet, w }) {
    const K = z.ziel?.seite !== s ? S.kopf : null; // Wer keine Uhr gegen sich hat, muss nichts übereilen
    const q = z.sprengkopf, g = gegner(s), ziel = new Map(), radius = R.SPRENGKOPF.radius, brauche = [];
    const festung = R.sprengziel(z, s), kann = u => !fertig.has(u.id) && !(S.auslassen && w(100) < S.auslassen);
    const mach = (u, art) => { befiehl({ art, id: u.id }); fertig.add(u.id); };
    const nahe = (L, o) => L.slice().sort((a, b) => wege(a, a.x, a.y, o) - wege(b, b.x, b.y, o) || a.id - b.id);
    const boden = frei.filter(u => !R.fliegt(u) && !fertig.has(u.id)), kampf = boden.filter(u => R.bewaffnet(u) && !T(u).artillerie);
    const wagen = boden.filter(u => T(u).schleppt), techniker = boden.filter(u => T(u).schaerft), entschaerfer = boden.filter(u => T(u).pionier || T(u).einnehmen);
    const da = q.x !== null && !q.weg, hier = da ? { x: q.x, y: q.y } : null, wache = { x: q.x, y: q.y, halt: 1 };

    if (q.rest !== null) {
      const meins = q.seite === s, offen = [], felder = new Map(); // Wie viele Schritte sind es von jedem Feld bis hinaus?
      for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if (abstand(x, y, q.x, q.y) > radius) offen.push([x, y]);
      const raus = (u, x, y) => {
        const n = `${T(u).antrieb},${Boolean(T(u).einnehmen)},${Boolean(T(u).steigt)}`;
        if (!felder.has(n)) felder.set(n, wegfeld(z, u.typ, -1, -1, offen.filter(([a, b]) => R.schrittkosten(z, u.typ, a, b) !== null)));
        const d = felder.get(n)[y * z.breite + x]; return d === Infinity ? FERN : d;
      };
      if (!meins) { // Entschärfen, was das Zeug hält
        const L = nahe(entschaerfer, hier), eins = L.find(u => R.kannEntschaerfen(jetzt, u.id) && kann(u));
        if (eins) mach(eins, 'entschaerfen');
        for (const u of L) ziel.set(u.id, wache);
        for (const u of kampf) if (wege(u, u.x, u.y, hier) <= T(u).bewegung * q.rest + 3) ziel.set(u.id, { ...wache, halt: 2 });
        const schafft = eins || L.some(u => Math.ceil((wege(u, u.x, u.y, hier) - 1) / T(u).bewegung) < q.rest);
        if (schafft) return { ziel, brauche, abzug: () => 0 };
      } else for (const u of kampf) if (abstand(u.x, u.y, q.x, q.y) > 3 && abstand(u.x, u.y, q.x, q.y) <= radius + 2) ziel.set(u.id, wache); // Wer in der Nähe ist, deckt den Zünder
      // Nach diesem Zug bleiben noch rest - 1: Wer von dort nicht mehr hinauskommt, soll jetzt gehen.
      return { ziel, brauche, abzug: (u, f) => { const d = raus(u, f.x, f.y), zuege = q.rest - 1; return d && Math.ceil((d + (meins && zuege ? 1 : 0)) / T(u).bewegung) > zuege ? 300 + 3 * wert(u) + 90 * d : 0; } };
    }

    const traeger = q.traeger !== null ? jetzt.einheiten.find(u => u.id === q.traeger) : null;
    if (traeger?.seite === s) {
      if (!festung) return { ziel, brauche, abzug: () => 0 };
      const am = R.zuendplatz(z, s, traeger.x, traeger.y), helfer = nahe(techniker.filter(u => u.id !== traeger.id), traeger);
      if (am && !fertig.has(traeger.id)) { if (kann(traeger)) mach(traeger, 'absetzen'); } else ziel.set(traeger.id, { ...festung, halt: radius, traegt: true });
      if (helfer[0]) ziel.set(helfer[0].id, { x: traeger.x, y: traeger.y, halt: 1 });
      if (!techniker.length) brauche.push('schaerft');
      const vorn = nahe(kampf, traeger).slice(0, 3); // Geleit: Drei bleiben beim Wagen, der Rest macht vorn den Weg frei
      for (const u of vorn) if (wege(u, u.x, u.y, traeger) > 3) ziel.set(u.id, { x: traeger.x, y: traeger.y, halt: 2 });
      const front = kampf.map(u => wege(u, u.x, u.y, festung)).sort((a, b) => a - b)[Math.min(2, Math.max(0, kampf.length - 4))] ?? 0; // Wenige Kämpfer sind alle Geleit: Dann zählt der vorderste, sonst wartet einer auf den anderen
      // Der Wagen fährt nicht vor den eigenen Panzern her
      return { ziel, brauche, fremd: festung, abzug: (u, f) => (u.id === traeger.id && kampf.length ? 60 * Math.max(0, front + 1 - wege(u, f.x, f.y, festung)) : 0) };
    }
    if (traeger) { // Der Gegner fährt ihn weg: hinterher
      for (const u of kampf) if (wege(u, u.x, u.y, traeger) <= (K?.jagd ?? 12)) ziel.set(u.id, { x: traeger.x, y: traeger.y, halt: Math.max(1, T(u).reichweite[1]), lp: traeger.lp });
      return { ziel, brauche, fremd: null, abzug: () => 0 };
    }
    if (!hier) return { ziel, brauche, fremd: festung, abzug: () => 0 };
    const steht = R.zuendplatz(z, s, q.x, q.y), stoert = q.stand > 0 && q.seite === g && nahe(entschaerfer, hier).find(u => R.kannEntschaerfen(jetzt, u.id) && kann(u));
    if (stoert) mach(stoert, 'entschaerfen');
    if (steht) {
      const L = nahe(techniker, hier), eins = L.find(u => R.kannSchaerfen(jetzt, u.id) && kann(u));
      if (eins) mach(eins, 'schaerfen');
      for (const u of L.slice(0, 2)) ziel.set(u.id, wache);
      if (!L.length) brauche.push('schaerft');
      for (const u of nahe(kampf, hier).slice(0, 5)) if (abstand(u.x, u.y, q.x, q.y) > 3) ziel.set(u.id, { ...wache, halt: 2 });
    } else if (festung) {
      const L = nahe(wagen, hier), eins = !stoert && L.find(u => R.kannAufnehmen(jetzt, u.id) && !(K && gefahr(jetzt, u, u.x, u.y, feinde) >= wert(u) * K.vorsicht) && kann(u));
      if (eins) mach(eins, 'aufnehmen');
      else if (L[0]) ziel.set(L[0].id, wache);
      if (!L.length) brauche.push('schleppt');
      const t = nahe(techniker.filter(u => u !== L[0]), hier)[0]; if (t) ziel.set(t.id, { ...wache, halt: 2 });
      if (!techniker.length) brauche.push('schaerft');
      // Liegt er in Feindesnähe, muss erst jemand hin, der schießen kann
      for (const u of nahe(kampf, hier).slice(0, K?.trupp ?? 4)) if (wege(u, u.x, u.y, hier) > 4) ziel.set(u.id, { ...wache, halt: 3 });
    }
    return { ziel, brauche, fremd: s === 'A' ? festung : null, abzug: () => 0 };
  }

  // ---- Bewegen und Bauen ----

  function planeZugEinfach(z, S, saat) {
    const s = R.ziehende(z), w = wuerfel(z, saat), wege = macheWege(z), zuege = [], reihe = sichtweise(z, s);
    const feinde = z.einheiten.filter(u => u.seite !== s && u.in === null && !u.verlassen);
    // Im Nebel zieht es ihn auch dorthin, wo zuletzt jemand stand. Beschießen kann er dort nichts.
    const vermutet = [...feinde, ...(z.spuren?.[s] ?? []).map(q => ({ ...q, seite: gegner(s), lp: 100, in: null, kann: [] }))];
    // Ohne Hauptquartier zählt das Missionsziel: für die eine Seite zum Hinkommen, für die andere zum Schützen.
    let ort = z.ziel?.art === 'erreichen' ? z.ziel : null;
    const geleit = ort?.wer === 'herz' && ort.seite === s ? ort : null;
    if (geleit) { // Wer Herzen begleitet, geht ein Stück vor dem vordersten her
      const h = z.einheiten.filter(u => u.freund && T(u).treibt).sort((a, b) => wege(a, a.x, a.y, geleit) - wege(b, b.x, b.y, geleit) || a.id - b.id)[0];
      ort = null; let vorn = geleit;
      if (h) for (let y = 0, d = Infinity; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if (abstand(x, y, h.x, h.y) === 2 && wege(h, x, y, geleit) < d) { d = wege(h, x, y, geleit); vorn = { x, y }; }
      ort = { ...vorn, seite: s, geleit: true };
    }
    const eigenes = z.gebaeude.find(g => g.art === 'hq' && g.seite === s) ?? (ort && ort.seite !== s ? ort : null);
    let fremdes = z.gebaeude.find(g => g.art === 'hq' && g.seite !== s) ?? (ort?.seite === s ? ort : eigenes);
    const offen = reihe(z.gebaeude.filter(g => g.seite !== s && !(S.freund && ['hq', 'damm'].includes(g.art)) && (g.art !== 'damm' || z.ziel?.seite === s) && g.art !== 'festung')); // Den Maschinen ist der Damm egal
    // Verlassenes Schiff: Ein Einnehmer muss auf ein Feld daneben
    if (!S.freund) for (const v of z.einheiten.filter(u => u.verlassen && u.seite === s)) {
      const q = nachbarn(v.x, v.y).filter(([x, y]) => D.gelaende[z.gelaende[y]?.[x]]?.kosten.fuss != null).map(([x, y]) => ({ art: 'schiff', x, y }))[0];
      if (q) offen.push(q);
    }
    const kurs = R.schiffsziel(z) && ort?.seite === s ? ort : null; // Hierhin muss das Schiff, um das es geht
    const strand = ort?.seite === s && !ort.geleit && !kurs && !S.freund ? ort : null; // Hierhin müssen Bodeneinheiten, auch Einnehmer
    const vergeben = new Set();
    const lauf = R.planung(z), jetzt = lauf.zustand;
    const befiehl = b => { zuege.push(b); lauf.befiehl(b); };

    const meine = z.einheiten.filter(u => u.seite === s && (!S.freund || u.freund));
    for (const u of meine) {
      if (u.in === null || (z.meer && R.schwimmt(R.einheit(z, u.in)))) continue; // Schiffe plant seefahrt
      const f = R.aussteigen(jetzt, u.id);
      if (f.length) befiehl({ art: 'aussteigen', id: u.id, x: f[0].x, y: f[0].y });
    }
    const frei = meine.filter(u => u.in === null);

    // Steht ein gegnerischer Einnehmer bald vor dem Hauptquartier, stellt sich jemand hinein.
    const fertig = new Set();
    if (S.hqSchutz && eigenes) {
      const eilig = vermutet.some(e => T(e).einnehmen && wege(e, e.x, e.y, eigenes) <= T(e).bewegung * 3);
      if (eilig) {
        const da = R.aufFeld(z, eigenes.x, eigenes.y);
        if (da && da.seite === s) fertig.add(da.id);
        else {
          const wer = frei.map(u => [u, R.erreichbar(jetzt, u.id).some(f => f.x === eigenes.x && f.y === eigenes.y && f.einsteigen === null)])
            .filter(a => a[1]).sort((a, b) => T(b[0]).panzerung * b[0].lp - T(a[0]).panzerung * a[0].lp || a[0].id - b[0].id)[0];
          if (wer) { befiehl({ art: 'zug', id: wer[0].id, x: eigenes.x, y: eigenes.y }); fertig.add(wer[0].id); }
        }
      }
    }

    // Im Nebel sieht er zu spät, wer kommt. Deshalb steht immer jemand Bewaffnetes im Hauptquartier, sobald er drei hat.
    let hueter = null;
    if (z.nebel && S.hqSchutz && eigenes && !fertig.size) {
      const L = frei.filter(u => R.bewaffnet(u) && !R.fliegt(u) && !R.schwimmt(u) && !T(u).artillerie && (!T(u).einnehmen || T(u).sturm));
      if (L.length >= 3) hueter = L.sort((a, b) => wege(a, a.x, a.y, eigenes) - wege(b, b.x, b.y, eigenes) || wert(a) - wert(b) || a.id - b.id)[0];
      if (hueter && hueter.x === eigenes.x && hueter.y === eigenes.y) fertig.add(hueter.id);
    }

    // Wer auf dem eigenen Damm steht, bleibt dort und sprengt, sobald es sich lohnt.
    const damm = !S.freund && z.ziel?.art === 'flut' && z.ziel.seite === s && z.gebaeude.find(g => g.art === 'damm' && g.seite === s);
    const wache = damm && frei.find(u => u.x === damm.x && u.y === damm.y && T(u).einnehmen);
    if (wache) { fertig.add(wache.id); if (R.kannZuenden(z, wache.id) && z.einheiten.filter(u => u.freund && T(u).treibt && !R.inFlut(z, u.x, u.y)).length >= (z.ziel.retten ?? 0)) befiehl({ art: 'zuenden', id: wache.id }); }
    // Solange eine Sondereinheit entsteht, stellt sich jemand ins Werk, sobald ein Einnehmer kommt. Zur Fertigstellung muss das Feld wieder frei sein.
    const baustelle = !S.freund && S.hqSchutz && z.gebaeude.find(g => g.bau?.seite === s && z.runde < g.bau.fertig);
    if (baustelle && vermutet.some(e => T(e).einnehmen && wege(e, e.x, e.y, baustelle) <= T(e).bewegung * 2)) {
      const da = R.aufFeld(z, baustelle.x, baustelle.y);
      const wer = da?.seite === s ? da : frei.filter(u => !fertig.has(u.id) && !R.fliegt(u) && R.erreichbar(jetzt, u.id).some(f => f.x === baustelle.x && f.y === baustelle.y && f.einsteigen === null))
        .sort((a, b) => T(b).panzerung * b.lp - T(a).panzerung * a.lp || a.id - b.id)[0];
      if (wer) { if (wer !== da) befiehl({ art: 'zug', id: wer.id, x: baustelle.x, y: baustelle.y }); fertig.add(wer.id); }
    }
    // Der Sprengkopf geht vor. Eine Festung ohne ihn anzulaufen, bringt nichts.
    const kopf = z.sprengkopf && !z.sprengkopf.gezuendet && !S.freund ? kopfplan({ z, S, s, jetzt, befiehl, wege, frei, fertig, feinde, vermutet, w }) : null;
    // Wer an eine Uhr gebunden ist, darf gegen Ende nicht mehr zaudern: Weg, Absetzen, Arbeit und Zünder brauchen ihre Runden.
    const eile = kopf && z.ziel?.seite === s && z.sprengkopf.rest === null ? Math.min(1, Math.max(0.35, (z.ziel.runde - z.runde - 8) / 16)) : 1;
    if (kopf && !z.gebaeude.some(g => g.art === 'hq' && g.seite !== s)) fremdes = kopf.fremd ?? eigenes ?? R.sprengziel(z, s);
    // Wie weit ist es von hier auf trockenen Boden? Nur Verbündete achten darauf.
    const nass = (x, y) => {
      let d = 99;
      if (!R.inFlut(z, x, y)) return 0;
      for (let b = 0; b < z.hoehe; b++) for (let a = 0; a < z.breite; a++) if (!R.inFlut(z, a, b) && z.gelaende[b][a] !== '~') d = Math.min(d, abstand(x, y, a, b));
      return d;
    };

    const rang = u => (T(u).einnehmen ? 0 : T(u).artillerie ? 2 : R.bewaffnet(u) ? 1 : 3);
    const see = z.meer && !S.freund ? seefahrt({ reihe, z, S, s, jetzt, befiehl, wege, frei, fertig, hueter, feinde, vermutet, offen, vergeben, eigenes, fremdes, kurs, strand }) : null;
    const deck = see ? meine.filter(u => u.in !== null && R.fliegt(u)) : [];
    const folge = [...frei, ...deck].filter(u => !fertig.has(u.id))
      .sort((a, b) => rang(a) - rang(b) || wege(a, a.x, a.y, fremdes) - wege(b, b.x, b.y, fremdes) || a.id - b.id);

    for (const u of folge) {
      if (S.auslassen && w(100) < S.auslassen) continue;
      if (S.freund && T(u).treibt) { // Wurzelherzen bleiben, wo sie sind, ausser die Flut droht
        if (geleit) {
          if (!R.geleitet(z, u)) continue;
          const f = R.erreichbar(jetzt, u.id).filter(q => q.einsteigen === null).sort((a, b) => wege(u, a.x, a.y, geleit) - wege(u, b.x, b.y, geleit) || a.y - b.y || a.x - b.x)[0];
          if (f && wege(u, f.x, f.y, geleit) < wege(u, u.x, u.y, geleit)) befiehl({ art: 'zug', id: u.id, x: f.x, y: f.y });
          continue;
        }
        const f = R.erreichbar(jetzt, u.id).filter(q => q.einsteigen === null).sort((a, b) => nass(a.x, a.y) - nass(b.x, b.y))[0];
        if (f && nass(f.x, f.y) < nass(u.x, u.y)) befiehl({ art: 'zug', id: u.id, x: f.x, y: f.y });
        continue;
      }
      const amt = kopf?.ziel.get(u.id);
      if (T(u).pionier) {
        const imTor = z.gebaeude.some(g => werk(g) && g.x === u.x && g.y === u.y); // Erst die Ausfahrt räumen, sonst baut das Werk nichts mehr
        const arbeit = S.klugBauen && !imTor && !(kopf && z.sprengkopf.rest !== null) && pionierplan(z, jetzt, u, s, feinde.length ? feinde : vermutet, eigenes, fremdes, wege, reihe);
        if (arbeit && !(amt && arbeit.art !== 'raeumen') && R.plane(z, zuege).frei >= R.STELLUNG) { befiehl({ art: arbeit.art, id: u.id, x: arbeit.x, y: arbeit.y }); continue; }
      }
      if (S.klugBauen && !S.freund && R.kannWurzeln(jetzt, u.id) && lohntWurzeln(jetzt, u, s, vermutet)) { befiehl({ art: 'einwurzeln', id: u.id }); continue; }
      const t = T(u), helfer = frei.filter(v => v !== u && T(v).reparatur);
      for (const g of z.gebaeude) if (g.seite === s && !g.bau && !R.fliegt(u) && R.wirkt(z, g, 'ruestungswerk')) helfer.push(g); // Neben dem Rüstungswerk wird jeder repariert
      const kaputt = S.rueckzug && u.lp < (t.sonder ? 35 : 45) && helfer.length > 0 && !R.fliegt(u);

      // Wohin auf lange Sicht?
      let zielort = fremdes ?? eigenes ?? u;
      if (amt) zielort = amt;
      else if (t.einnehmen && offen.length) {
        const g = see?.ziel.get(u.id) ? [see.ziel.get(u.id)] : offen.filter(o => !vergeben.has(o)).map(o => {
          const besetzt = jetzt.einheiten.some(v => v.seite !== s && v.in === null && v.x === o.x && v.y === o.y);
          return [o, wege(u, u.x, u.y, o) - (o.art === 'hq' ? 0 : o.art === 'bunker' ? -6 : o.art === 'schiff' ? 20 : 6) - zug_(z, s, o) + (besetzt ? 5 : 0)];
        }).sort((a, b) => a[1] - b[1])[0];
        if (g) { zielort = g[0]; if (zielort.art && !['hq', 'schiff'].includes(zielort.art)) vergeben.add(zielort); }
      } else if (see?.ziel.get(u.id)) zielort = see.ziel.get(u.id);
      else if (kaputt) {
        zielort = [...helfer].sort((a, b) => abstand(u.x, u.y, a.x, a.y) - abstand(u.x, u.y, b.x, b.y))[0];
      } else if (t.reparatur && !t.einnehmen) {
        const wund = frei.filter(v => v !== u && !R.fliegt(v)).sort((a, b) => a.lp - b.lp
          || wege(a, a.x, a.y, fremdes) - wege(b, b.x, b.y, fremdes) || a.id - b.id)[0];
        if (wund) zielort = jetzt.einheiten.find(v => v.id === wund.id) ?? wund;
      } else if (t.pionier) {
        // Vor das vorderste eigene Gebäude, dort lohnen sich Minen und Sperren
        const vorn = reihe(z.gebaeude.filter(g => g.seite === s && g.art !== 'bunker')).sort((a, b) => wege(u, a.x, a.y, fremdes ?? a) - wege(u, b.x, b.y, fremdes ?? b))[0];
        zielort = vorn ?? eigenes ?? u;
      } else if (u === hueter) zielort = eigenes;
      else if (R.bewaffnet(u)) {
        const f = vermutet.map(e => {
          const k = kraft(u, e);
          if (!k) return null;
          const meide = t.taucht && T(e).ortet ? 8 : 0; // U-Boote suchen Träger und Boote, nicht ihre Jäger
          const druck = S.hqSchutz && T(e).einnehmen && eigenes ? Math.max(0, 14 - wege(e, e.x, e.y, eigenes)) : 0;
          const weit = kueste(u) && !R.schwimmt(e) ? abstand(u.x, u.y, e.x, e.y) : wege(u, u.x, u.y, e);
          return [e, weit - Math.max(1, k - T(e).panzerung) * wert(e) / 4000 - druck + meide];
        }).filter(Boolean).sort((a, b) => a[1] - b[1] || a[0].id - b[0].id)[0];
        if (f && f[1] < wege(u, u.x, u.y, fremdes)) zielort = f[0];
      }

      if (kopf && !amt && R.gebaeudeAuf(z, zielort.x, zielort.y)?.art === 'festung') zielort = { ...zielort, halt: t.artillerie ? t.reichweite[0] + 1 : 4 }; // In Schussweite sammeln, hinein kommt niemand
      const felder = [{ x: u.x, y: u.y, bleibt: true }, ...reihe((u.in !== null ? R.aussteigen(jetzt, u.id) : R.erreichbar(jetzt, u.id)).filter(f => f.einsteigen == null || (see && R.fliegt(u))))];
      let beste = null;
      for (const f of felder) {
        let p = w(S.rauschen + 1);
        const weg = wege(u, f.x, f.y, zielort), g = R.gebaeudeAuf(jetzt, f.x, f.y);
        // Artillerie hält Abstand, alle anderen rücken bis auf Schussweite heran.
        const halt = zielort.halt !== undefined ? zielort.halt : t.artillerie ? t.reichweite[0] + 1 : t.pionier ? 2 : zielort.lp && !t.einnehmen ? Math.max(1, t.reichweite[1]) : 0;
        p -= Math.abs(Math.max(weg, halt) - halt) * (t.einnehmen ? 22 : 14);
        if (g && g.seite !== s && t.einnehmen) p += g.art === 'hq' ? 100000 : beute(g);
        if (zielort.art === 'schiff' && weg === 0) p += GEBAEUDEWERT.schiff;
        if (ort?.seite === s && !ort.geleit && !kurs && !S.freund && !R.fliegt(u) && !R.schwimmt(u)) {
          const d = abstand(f.x, f.y, ort.x, ort.y);
          if (d === 0) p += ort.anzahl ? 3000 : 100000; else if (d === 1 && ort.anzahl) p += 3000;
        }
        if (g && g.seite === s && werk(g) && !(g.bau && z.runde < g.bau.fertig)) p -= g.bau ? 400 : 90; // Wer die fertige Sondereinheit aufhält, muss weg
        if (see) {
          const bord = f.einsteigen != null || (f.bleibt && u.in !== null);
          if (t.taucht && !u.blitz && R.geortet(jetzt, gegner(s), f.x, f.y)) p -= 90; // Unbemerkt bleiben, solange es geht
          if (R.fliegt(u)) p += see.flieger(u, f, bord);
          else if (!g && !R.schwimmt(u) && R.amUfer(jetzt, f.x, f.y)) p -= 60; // Den Strand für Boote frei halten
          if (bord) { if (!beste || p > beste.p) beste = { ...f, p }; continue; }
        }
        if (R.bewaffnet(u) && !kaputt && (!t.artillerie || f.bleibt)) {
          const da = { ...u, x: f.x, y: f.y };
          let schuss = 0, zweiter = 0;
          for (const e of feinde) if (trifft(jetzt, da, e, e.x, e.y)) { const d = R.schaden(jetzt, da, e); const n = nutzen(d, e) + ladung(jetzt, d, e); if (n > schuss) { zweiter = schuss; schuss = n; } else zweiter = Math.max(zweiter, n); }
          p += (schuss + (t.salve > 1 ? zweiter : 0)) * 0.6;
        }
        if (kopf) p -= kopf.abzug(u, f);
        if (z.strahlung && S.gefahr > 0.5 && t.partei !== 'maschinen' && !R.fliegt(u) && R.strahlt(z, f.x, f.y)) p -= 10 * wert(u) / 100;
        p -= gefahr(jetzt, u, f.x, f.y, feinde) * S.gefahr * eile * (amt?.traegt ? 1.3 : kaputt || t.reparatur ? 1.6 : t.sonder ? 0.6 : 1);
        if (!R.fliegt(u)) {
          p += R.gelaendeAuf(jetzt, f.x, f.y).deckung * S.deckung;
          if (S.gefahr > 0.5 && t.partei === 'menschen' && !g && jetzt.gelaende[f.y][f.x] === 'V') p -= 5 * wert(u) / 100;
        }
        if (S.gefahr > 0.5 && !R.fliegt(u)) p -= R.imSchlag(jetzt, f.x, f.y) / 100 * wert(u) * 2; // Angekündigten Orbitalschlägen ausweichen
        if (u.freund) p -= 60 * nass(f.x, f.y);
        if (t.birgt && jetzt.wracks.some(q => q.x === f.x && q.y === f.y)) p += 60;
        if (!beste || p > beste.p) beste = { ...f, p };
      }
      if (!beste.bleibt) befiehl({ art: u.in !== null ? 'aussteigen' : 'zug', id: u.id, x: beste.x, y: beste.y });
    }

    if (!S.freund) {
      const einsatz = satellitenplan(z, S, s, zuege, feinde, reihe);
      if (einsatz) zuege.push(einsatz);
      if (kopf) for (const k of kopf.brauche) besorge(z, s, zuege, k);
      baue(z, S, s, w, zuege, vermutet, offen, reihe);
    }
    return zuege;
  }

  /** Soll der Urbaum hier Wurzeln schlagen? Nur, wo gekämpft wird und Pflanzen daneben stehen, oder wenn er nicht mehr weit kommt. */
  function lohntWurzeln(z, u, s, feinde) {
    const nah = feinde.filter(e => !R.fliegt(e) && abstand(e.x, e.y, u.x, u.y) <= 3).length;
    const daneben = z.einheiten.filter(v => v.seite === s && v !== u && v.id !== u.id && v.in === null && T(v).heilt && abstand(v.x, v.y, u.x, u.y) <= 1).length;
    return nah > 0 && daneben * 25 + R.waldfelder(z, u.x, u.y).length * 8 + (100 - u.lp) / 2 >= 75;
  }

  // ---- Seekarten: Landungsboote, Träger und Geleitschutz ----

  /**
   * Führt Boote und Träger und bestimmt, wer übersetzt. Ergebnis: ziel nennt Einheiten mit vorgegebenem Ort
   * (Treffpunkt am Strand, Geleitschutz, Heimwache), flieger bewertet ein Feld nach Treibstoff und Landedeck.
   */
  function seefahrt({ reihe, z, S, s, jetzt, befiehl, wege, frei, fertig, hueter, feinde, vermutet, offen, vergeben, eigenes, fremdes, kurs, strand }) {
    const ziel = new Map(), felder = [];
    for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) felder.push({ x, y });
    const ufer = reihe(felder.filter(q => R.amUfer(z, q.x, q.y))), sicher = felder.filter(q => !R.ueberMeer(z, q.x, q.y));
    const land = u => !R.fliegt(u) && !R.schwimmt(u);
    const meineJaeger = z.einheiten.filter(u => u.seite === s && jagt(T(u)));
    const imNu = u => jetzt.einheiten.find(v => v.id === u.id);
    const frei_ = (q, ...ausser) => { const v = R.aufFeld(jetzt, q.x, q.y); return !v || ausser.includes(v.id); };

    /** Wohin will diese Einheit? [{ x, y, wert, art? }] */
    const wuensche = u => (T(u).einnehmen
      ? offen.filter(o => !vergeben.has(o)).map(o => ({ o, x: o.x, y: o.y, wert: (GEBAEUDEWERT[o.art] > 1000 ? 200 : 100 + GEBAEUDEWERT[o.art] / 8) - (vermutet.some(e => land(e) && abstand(e.x, e.y, o.x, o.y) <= 1) ? 110 : 0) })).concat(strand ? [{ x: strand.x, y: strand.y, wert: 160 }] : [])
      : [{ x: fremdes.x, y: fremdes.y, wert: 100 }, ...vermutet.filter(e => land(e) && T(u).boden > T(e).panzerung).map(e => ({ x: e.x, y: e.y, wert: 40 + wert(e) / 8 }))]);

    /** Bester Landeplatz für p, der auf Boot f fährt. */
    const landeplatz = (f, p) => {
      let beste = null; const W = wuensche(p);
      for (const q of ufer) {
        if (!frei_(q, f.id)) continue;
        const hin = wege(f, f.x, f.y, q); if (hin >= FERN) continue;
        const risiko = gefahr(jetzt, f, q.x, q.y, feinde) * S.gefahr / 2;
        for (const w of W) {
          const rest = wege(p, q.x, q.y, w); if (rest >= FERN) continue;
          const n = w.wert - (hin / T(f).bewegung + rest / T(p).bewegung) * 40 - risiko;
          if (!beste || n > beste.n) beste = { n, x: q.x, y: q.y, w };
        }
      }
      return beste;
    };
    const fahre = (f, ort, last = 1) => {
      let beste = null;
      for (const q of [{ x: f.x, y: f.y, bleibt: true }, ...reihe(R.erreichbar(jetzt, f.id))]) {
        const p = -wege(f, q.x, q.y, ort) * 30 - gefahr(jetzt, f, q.x, q.y, feinde) * S.gefahr * last - (R.gebaeudeAuf(z, q.x, q.y)?.art === 'hafen' ? 15 : 0);
        if (!beste || p > beste.p) beste = { ...q, p };
      }
      if (!beste.bleibt) befiehl({ art: 'zug', id: f.id, x: beste.x, y: beste.y });
      return beste;
    };
    const setzeUeber = (f, p) => {
      const ort = landeplatz(f, p); if (!ort) return;
      if (ort.w.o && ort.w.o.art !== 'hq') vergeben.add(ort.w.o);
      const da = fahre(f, ort, 1.5);
      if (R.einheit(z, p.id).in === null || abstand(da.x, da.y, ort.x, ort.y) > 1) return; // Eben erst eingestiegen oder noch unterwegs. Vom flachen Wasser geht es auch auf den Strand daneben
      const raus = reihe(R.aussteigen(jetzt, p.id)).map(q => ({ ...q, n: wege(p, q.x, q.y, ort.w) * 20 + gefahr(jetzt, p, q.x, q.y, feinde) * S.gefahr - (T(p).einnehmen && offen.some(o => o.x === q.x && o.y === q.y) ? 500 : 0) }))
        .sort((a, b) => a.n - b.n || (z.ziel ? a.y - b.y || a.x - b.x : 0))[0];
      if (raus) befiehl({ art: 'aussteigen', id: p.id, x: raus.x, y: raus.y });
    };

    // Beladene Boote zuerst
    const boote = frei.filter(u => T(u).traegt === 'boden');
    for (const f of boote) { fertig.add(f.id); const p = R.anBord(jetzt, f)[0]; if (p?.seite === s) setzeUeber(f, p); } // Ein übergelaufener Passagier nimmt keine Befehle mehr an

    // Jemand mit Waffe bleibt zu Hause
    const landfeinde = vermutet.filter(land), wache = eigenes && !hueter
      ? frei.filter(u => land(u) && R.bewaffnet(u) && !T(u).einnehmen && !T(u).artillerie).sort((a, b) => wege(a, a.x, a.y, eigenes) - wege(b, b.x, b.y, eigenes) || a.id - b.id)[0] : hueter;
    if (wache && !landfeinde.some(e => wege(wache, wache.x, wache.y, e) < FERN)) ziel.set(wache.id, { x: eigenes.x, y: eigenes.y });

    // Leere Boote holen ab, wer an Land nichts mehr zu tun hat
    const warten = frei.filter(u => land(u) && u !== wache && !fertig.has(u.id) && (T(u).einnehmen || T(u).boden > 0) && !R.anBord(z, u).length
      && !(T(u).einnehmen ? [...offen, ...(strand ? [strand] : [])] : [fremdes, ...landfeinde]).some(o => wege(u, u.x, u.y, o) < FERN));
    for (const f of boote.filter(b => !R.anBord(z, b).length)) {
      let beste = null;
      for (const u of warten) for (const q of ufer) {
        if (ziel.has(u.id) || fertig.has(u.id) || !frei_(q, f.id, u.id)) continue;
        const a = wege(f, f.x, f.y, q), b = wege(u, u.x, u.y, q); if (a >= FERN || b >= FERN) continue;
        const n = (T(u).einnehmen ? 60 : wert(u) / 20) - Math.max(Math.ceil(a / T(f).bewegung), Math.ceil(b / T(u).bewegung)) * 25 - a - b;
        if (!beste || n > beste.n) beste = { n, u, x: q.x, y: q.y };
      }
      if (!beste) { if (gefahr(jetzt, f, f.x, f.y, feinde) > 0) fahre(f, f); continue; }
      const u = beste.u, rein = () => { const g = imNu(f); return R.erreichbar(jetzt, u.id).some(q => q.x === g.x && q.y === g.y && q.einsteigen === f.id); };
      const steigEin = () => { const g = imNu(f); befiehl({ art: 'zug', id: u.id, x: g.x, y: g.y }); fertig.add(u.id); };
      if (f.x === beste.x && f.y === beste.y && rein()) { steigEin(); setzeUeber(f, u); continue; } // Gleich ablegen
      fahre(f, beste);
      if (rein()) steigEin(); else ziel.set(u.id, { x: beste.x, y: beste.y });
    }

    // Der Träger bleibt hinter der Front, aber nah genug für seine Flieger
    const traeger = frei.filter(u => T(u).traegt === 'flieger'), waffen = vermutet.filter(e => R.bewaffnet(e) && !(land(e) && T(e).reichweite[1] < 2));
    for (const t of traeger) {
      fertig.add(t.id);
      const vorn = eigenes && z.ziel?.wer === t.typ && z.ziel.seite === s && !kurs ? eigenes // Geht es um dieses Schiff, bleibt es zu Hause
        : [...feinde, ...(feinde.length ? [] : [fremdes])].sort((a, b) => abstand(t.x, t.y, a.x, a.y) - abstand(t.x, t.y, b.x, b.y) || (a.id ?? 0) - (b.id ?? 0))[0];
      let beste = null;
      for (const q of [{ x: t.x, y: t.y, bleibt: true }, ...reihe(R.erreichbar(jetzt, t.id))]) {
        const nah = Math.min(9, ...waffen.map(e => abstand(e.x, e.y, q.x, q.y)));
        const p = -gefahr(jetzt, t, q.x, q.y, feinde) * S.gefahr * 1.5 - Math.max(0, 6 - nah) * 45 - Math.max(0, abstand(q.x, q.y, vorn.x, vorn.y) - (vorn === eigenes ? 2 : 7)) * (vorn === eigenes ? 90 : 8) - (q.bleibt ? 0 : 3) - (R.gebaeudeAuf(z, q.x, q.y) ? 40 : 0) - (kurs?.wer === t.typ ? wege(t, q.x, q.y, kurs) * 90 : 0);
        if (!beste || p > beste.p) beste = { ...q, p };
      }
      if (!beste.bleibt) befiehl({ art: 'zug', id: t.id, x: beste.x, y: beste.y });
      // Ein Zerstörer deckt ihn, sonst das nächste Kriegsschiff
      const g = frei.filter(u => R.schwimmt(u) && T(u).see && !T(u).taucht && !ziel.has(u.id) && !fertig.has(u.id)).sort((a, b) => Boolean(T(b).ortet) - Boolean(T(a).ortet) || abstand(a.x, a.y, t.x, t.y) - abstand(b.x, b.y, t.x, t.y) || a.id - b.id)[0];
      const droht = vermutet.filter(e => !land(e) && R.bewaffnet(e) && abstand(e.x, e.y, beste.x, beste.y) <= 9).sort((a, b) => abstand(a.x, a.y, beste.x, beste.y) - abstand(b.x, b.y, beste.x, beste.y) || a.id - b.id)[0];
      if (g) ziel.set(g.id, droht ? { x: droht.x, y: droht.y, lp: droht.lp } : { x: beste.x, y: beste.y, lp: 100 });
    }

    // Angeschlagene Flieger wollen an Deck
    for (const u of frei.filter(v => R.fliegt(v) && v.lp < 55 && !fertig.has(v.id))) {
      const t = traeger.map(imNu).filter(v => v && R.anBord(jetzt, v).length < T(v).plaetze).sort((a, b) => abstand(a.x, a.y, u.x, u.y) - abstand(b.x, b.y, u.x, u.y) || a.id - b.id)[0];
      if (t) ziel.set(u.id, { x: t.x, y: t.y });
    }

    // Jäger ohne Gegner in der Luft bleiben als Deckung beim Träger oder über dem Ufer
    const deckt = traeger.map(imNu)[0] ?? eigenes;
    if (deckt && !vermutet.some(e => R.fliegt(e))) for (const u of meineJaeger) if (!ziel.has(u.id)) ziel.set(u.id, { x: deckt.x, y: deckt.y, halt: 2 });

    /** Zuschlag für ein Feld: nie so weit hinaus, dass der Rückweg nicht mehr reicht. */
    const flieger = (u, f, bord) => {
      if (bord) return (u.lp < 60 ? (100 - u.lp) / 100 * wert(u) * .7 : u.in !== null && u.lp < 85 ? 150 : -50) - (R.treibstoff(z, u) === 0 ? 0 : 10);
      const n = R.treibstoffNach(z, u, f.x, f.y);
      if (n < 0) return -20000;
      if (n === R.TREIBSTOFF) return 0;
      const decks = traeger.map(imNu).filter(t => t && R.anBord(jetzt, t).length < T(t).plaetze);
      const zurueck = Math.min(...sicher.map(q => abstand(f.x, f.y, q.x, q.y)), ...decks.map(t => abstand(f.x, f.y, t.x, t.y)));
      return zurueck > T(u).bewegung * (n + 1) ? -8000 : (n - R.TREIBSTOFF) * 8;
    };
    return { ziel, flieger };
  }

  /** Was dieser Pionier jetzt am besten tut, null heißt: weiterfahren. */
  function pionierplan(z, jetzt, u, s, feinde, eigenes, fremdes, wege, reihe) {
    const L = reihe(R.pionierarbeit(jetzt, u.id));
    if (!L.length) return null;
    const nah = q => (eigenes ? wege(u, q.x, q.y, eigenes) : 0), fern = q => (fremdes ? wege(u, q.x, q.y, fremdes) : 0);
    // Fremde Minen immer räumen, Sperren nur auf dem Weg nach vorn. Die vor der eigenen Haustür sollen stehen bleiben.
    const weg = L.find(q => q.art === 'raeumen' && (jetzt.minen.some(m => m.seite !== s && m.x === q.x && m.y === q.y)
      || (R.sperreAuf(jetzt, q.x, q.y) && fern(q) < nah(q))));
    if (weg) return weg;
    if (!eigenes || jetzt.minen.filter(m => m.seite === s).length >= 6) return null;
    // Minen dorthin, wo der nächste Gegner auf dem Weg zum Hauptquartier vorbeikommt
    const boden = feinde.filter(e => !R.fliegt(e) && (R.bewaffnet(e) || T(e).einnehmen));
    let beste = null;
    for (const q of L) {
      if (q.art !== 'legen') continue;
      for (const e of boden) {
        const ganz = wege(e, e.x, e.y, eigenes), rest = wege(e, q.x, q.y, eigenes), hin = abstand(e.x, e.y, q.x, q.y);
        if (hin > 8 || rest >= ganz) continue;
        const umweg = hin + rest - ganz, p = wert(e) / 40 - umweg * 6 - hin;
        if (umweg <= 2 && (!beste || p > beste.p)) beste = { ...q, p, e };
      }
    }
    // Läufer nutzen Sperren gegen Fahrzeuge: Die stehen davor, die eigenen Beine kommen durch.
    if (beste && R.partei(z, s) === 'maschinen' && ['rad', 'kette'].includes(T(beste.e).antrieb) && abstand(beste.e.x, beste.e.y, beste.x, beste.y) <= T(beste.e).bewegung
      && jetzt.sperren.length < 4) return { ...beste, art: 'sperren' };
    return beste;
  }

  // weit: So weit neben einem Gegner darf das Ziel liegen. ab: Ab diesem erwarteten Wert feuert er. Die Linie und der schwache Komet treffen weniger als der Laser.
  const SCHLAGWAHL = { staebe: { weit: 2, ab: 350 }, laser: { weit: 1, ab: 600 }, komet: { weit: 1, ab: 200 } };
  /** Einsatz der Satelliten: der mit dem größten geschätzten Nutzen in Material. Kennt nur, was z zeigt. */
  function satellitenplan(z, S, s, zuege, feinde, reihe) {
    const L = R.einsaetze(z);
    if (!L) return null;
    const befehl = b => ({ art: 'satellit', ...b });
    let beste = { p: R.SATELLIT.material, b: befehl({ einsatz: 'material' }) };
    const nimm = (p, b) => { if (p > beste.p) beste = { p, b: befehl(b) }; };
    for (const id of L.kapsel) { const u = R.einheit(z, id); nimm(Math.min(R.SATELLIT.heilt, 100 - u.lp) * wert(u) / 100, { einsatz: 'kapsel', id }); }
    if (L.orbital) { // Der Gegner kann ausweichen, deshalb zählt nur ein Teil. Es gibt den Schlag nur einmal, also muss er sich lohnen.
      const waffe = R.weltraumwaffe(z, s), { weit, ab } = SCHLAGWAHL[waffe], last = new Map(), plus = (x, y, n) => last.set(x + ',' + y, (last.get(x + ',' + y) ?? 0) + n);
      for (const u of z.einheiten) if (u.in === null && !R.fliegt(u)) plus(u.x, u.y, wert(u) * (u.seite === s ? -1 : .5));
      if (waffe === 'staebe') for (const g of z.gebaeude) if (g.art === 'bunker') plus(g.x, g.y, g.seite === s ? -GEBAEUDEWERT.bunker : g.seite ? GEBAEUDEWERT.bunker : 0);
      const orte = new Map(); // Felder, von denen aus der Schlag einen bekannten Gegner trifft
      for (const q of [...feinde, ...(z.spuren?.[s] ?? [])]) for (let y = Math.max(0, q.y - weit); y <= Math.min(z.hoehe - 1, q.y + weit); y++) for (let x = Math.max(0, q.x - weit); x <= Math.min(z.breite - 1, q.x + weit); x++) if (abstand(q.x, q.y, x, y) <= weit) orte.set(x + ',' + y, { x, y });
      for (const { x, y } of reihe([...orte.values()])) for (const richtung of waffe === 'staebe' ? [0, 1, 2] : [undefined]) {
        const p = R.schlagfelder(z, { x, y, waffe, richtung }).reduce((n, f) => n + (last.get(f.x + ',' + f.y) ?? 0) * f.w / 100, 0);
        if (p >= ab) nimm(p, { einsatz: 'orbital', x, y, ...(richtung === undefined ? {} : { richtung }) });
      }
    }
    if (z.nebel && S.klugBauen) {
      const nah = (M, q) => M.filter(v => abstand(v.x, v.y, q.x, q.y) <= R.SATELLIT.radius), spuren = z.spuren?.[s] ?? [];
      const gezogen = new Set(zuege.map(b => b.id)), rohre = z.einheiten.filter(u => u.seite === s && u.in === null && T(u).artillerie && !gezogen.has(u.id));
      const treffbar = q => rohre.some(u => trifft(z, u, { ...q, kann: [] }, q.x, q.y));
      for (const q of spuren) nimm(nah(spuren, q).reduce((n, v) => n + (treffbar(v) ? 110 : 30), 0), { einsatz: 'aufklaerung', x: q.x, y: q.y });
      if (L.stoerung) for (const q of feinde) nimm(nah(feinde, q).reduce((n, v) => n + (T(v).artillerie ? 90 : 35), 0), { einsatz: 'stoerung', x: q.x, y: q.y });
    }
    return beste.b;
  }

  /** Ohne Wagen oder Techniker bleibt der Sprengkopf liegen: Das kauft er vor allem anderen. */
  function besorge(z, s, zuege, was) {
    const typ = R.baubar(s, z).filter(n => D.einheiten[n][was]).sort((a, b) => D.einheiten[a].kosten - D.einheiten[b].kosten)[0], p = R.plane(z, zuege);
    const g = typ && p.frei >= D.einheiten[typ].kosten && z.gebaeude.find(b => b.art === 'fabrik' && b.seite === s && !R.aufFeld(p.zustand, b.x, b.y) && !zuege.some(q => q.art === 'bauen' && q.x === b.x && q.y === b.y));
    if (g) zuege.push({ art: 'bauen', x: g.x, y: g.y, typ });
  }

  function baue(z, S, s, w, zuege, feinde, offen, reihe) {
    const preis = n => D.einheiten[n].kosten;
    const alle = () => [...z.einheiten.filter(u => u.seite === s).map(u => u.typ), ...zuege.filter(b => b.art === 'bauen').map(b => b.typ)];
    const zahl = f => alle().filter(n => f(D.einheiten[n])).length;
    const werke = reihe(z.gebaeude.filter(b => (R.istWerk(b) || (z.meer && b.art === 'hafen')) && b.seite === s));
    if (z.meer && (zahl(t => t.antrieb === 'boot') < 2 || z.runde % 3 === 0)) werke.sort((a, b) => (b.art === 'hafen') - (a.art === 'hafen')); // Ohne Boote kommt niemand hinüber
    const ruecklage = sonderplan(z, S, s, zuege, feinde, zahl(t => t.boden >= 30), reihe);
    for (const g of werke) {
      if (g.bau || zuege.some(b => b.art === 'bauen' && b.x === g.x && b.y === g.y)) continue;
      const typen = R.baubar(s, z, g.art);
      const p = R.plane(z, zuege), steht = R.aufFeld(p.zustand, g.x, g.y);
      if (steht) continue;
      const geht = typen.filter(n => preis(n) <= p.frei - ruecklage);
      if (!geht.length) continue;
      if (!S.klugBauen) { zuege.push({ art: 'bauen', x: g.x, y: g.y, typ: geht[w(geht.length)] }); continue; }
      const flieger = feinde.filter(e => R.fliegt(e)).length, kaempfer = zahl(t => t.boden >= 30);
      const amLand = z.meer ? zahl(t => !['luft', 'schiff', 'boot'].includes(t.antrieb) && !t.einnehmen) : 0; // Mehr als die Boote tragen, steht nur herum
      const reich = z.meer && p.frei >= 700; // Volle Kasse: lieber noch ein Schiff als Geld liegen lassen
      // Gegen eine Panzermasse, soweit er sie gesehen hat: erst mit Panzern gleichziehen, dazu je drei ein Flieger. Alles andere wartet. In Missionen nur auf Schwer (missionsbau), auf den anderen Stufen verlöre der Spieler zu oft. Karten mit bauwahl 'alt' sind auch dort ausgenommen. Nicht auf Seekarten: Dort braucht das Werk zuerst Boote und Schiffe.
      const kampf = feinde.filter(e => T(e).boden >= 30 && !T(e).einnehmen), schwer = kampf.filter(e => T(e).panzerung >= 15 && !T(e).luft).length;
      const panzer = zahl(t => t.panzerung >= 15 && t.boden > 0 && !t.see), luft = zahl(t => t.antrieb === 'luft');
      const panzermasse = (!z.ziel || (S.missionsbau && z.bauwahl !== 'alt')) && !z.meer && schwer > 0 && schwer * 2 >= kampf.length && panzer + luft < schwer * 1.5 + 2;
      // Keine Sondereinheit trifft Flieger, und ein eingewurzelter Urbaum kann der Artillerie nicht ausweichen. Der Bau ist öffentlich, der Rest gesehen.
      const riese = feinde.some(e => T(e).sonder) || z.gebaeude.some(b => b.bau && b.bau.seite !== s), baum = feinde.some(e => e.wurzelt);
      const kueste_ = e => nachbarn(e.x, e.y).some(([a, b]) => nachbarn(a, b).concat([[a, b]]).some(([c, d]) => 'M~'.includes(z.gelaende[d]?.[c] ?? '?')));
      const note = n => {
        const t = D.einheiten[n];
        if (riese && t.antrieb === 'luft' && luft < 2 && feinde.filter(e => T(e).luft >= 50).length <= luft) return 125;
        if (baum && t.artillerie && zahl(q => q.artillerie) < 2) return 122;
        if (panzermasse) {
          if (t.antrieb === 'luft') return (luft + 1) * 3 <= panzer && feinde.filter(e => T(e).luft >= 50).length <= luft + 1 ? 130 : 0;
          if (t.sturm || t.pionier || t.artillerie || (t.reparatur && !t.einnehmen)) return -20;
          if (t.einnehmen && zahl(q => q.einnehmen && !q.sturm)) return -50;
        }
        if (z.meer && jagt(t)) { const n = zahl(jagt), ziele = feinde.filter(e => R.fliegt(e) && !jagt(T(e))).length; return ziele > n * 2 ? 116 : n || luft >= 6 ? -30 : 40; } // Gegen das, was fliegt
        if (z.meer && bombt(t)) { // Gegen Schiffe und feste Stellungen, wenn nicht zu viel Flugabwehr da ist
          const n = zahl(bombt), ziele = feinde.filter(e => !R.fliegt(e) && (R.schwimmt(e) || T(e).panzerung >= 15)).length, abwehr = feinde.filter(e => T(e).luft >= 50).length;
          return n < 2 && luft < 6 && ziele >= 2 + n * 2 && abwehr <= 2 + n ? 112 : -30;
        }
        if (z.meer && t.antrieb === 'luft') return zahl(q => q.antrieb === 'luft') > 3 ? -30 : feinde.some(e => T(e).luft >= 50) && zahl(q => q.antrieb === 'luft') > 2 ? 50 : 108;
        if (z.meer && t.artillerie) return -30;
        if (z.meer && !t.einnehmen && !t.see && !['schiff', 'boot'].includes(t.antrieb) && amLand >= 7) return -30;
        if (t.antrieb === 'boot') return zahl(q => q.antrieb === 'boot') < 2 ? 150 : zahl(q => q.antrieb === 'boot') < (reich ? 5 : 4) && amLand >= 3 ? 105 : -40;
        if (t.traegt === 'flieger') return zahl(q => q.antrieb === 'luft') >= 2 && !zahl(q => q.traegt === 'flieger') ? 70 : -60;
        if (t.taucht) { // Lohnt sich gegen Träger und Boote, gegen viele Zerstörer nicht
          const n = zahl(q => q.taucht), beute_ = feinde.filter(e => T(e).traegt).length, jaeger = feinde.filter(e => T(e).ortet).length;
          return n < 2 && n < beute_ && jaeger <= 2 ? 104 : n < (reich ? 2 : 1) ? 62 : -20;
        }
        if (t.see && !t.ortet) { // Kanonenboote für die Küste und gegen Landungsboote
          const n = zahl(q => q.see && q.boden >= 30 && !q.ortet), ziele = feinde.filter(e => T(e).antrieb === 'boot' || (!R.fliegt(e) && !R.schwimmt(e) && kueste_(e))).length;
          return n < 3 && n < ziele ? 103 : n < (reich ? 3 : 1) ? 64 : -20;
        }
        if (t.ortet && z.meer) { // Zerstörer: einer je Träger, dazu gegen entdeckte U-Boote
          const n = zahl(q => q.ortet);
          return n < Math.min(2, zahl(q => q.traegt === 'flieger') + feinde.filter(e => T(e).taucht).length) ? 114 : n <= feinde.filter(e => T(e).see).length / 2 ? 98 : n < (reich ? 3 : 1) ? 60 : -20;
        }
        if (t.see) return zahl(q => q.see) <= feinde.filter(e => T(e).see).length ? 100 : zahl(q => q.see) < (reich ? 6 : 3) ? 60 : -20;
        if (t.pionier) return kaempfer >= 3 && !zahl(q => q.pionier) ? 130 : -50;
        if (t.sturm && zahl(q => q.einnehmen)) return kaempfer >= 1 && zahl(q => q.sturm) < 2 ? 105 : 20;
        if (t.einnehmen) return zahl(q => q.einnehmen) < Math.min(3, 1 + offen.filter(o => o.art !== 'bunker').length) ? 200 - preis(n) / 10 : -50;
        if (t.luft >= 50 && !t.see) return flieger > zahl(q => q.luft >= 50) ? 180 : -20;
        if (t.reparatur) return kaempfer >= 3 && !zahl(q => q.reparatur) ? 120 : -40;
        if (t.artillerie && t.reichweite[0] > 3) return kaempfer >= 4 && !zahl(q => q.artillerie && q.reichweite[0] > 3) ? 112 : 10;
        if (t.artillerie) return kaempfer >= 2 && zahl(q => q.artillerie) * 3 < kaempfer ? 110 : 20;
        if (t.antrieb === 'luft') return feinde.some(e => T(e).luft >= 50) ? 40 : 95;
        return t.panzerung >= 15 ? 100 : 45;
      };
      const wunsch = typen.map(n => [n, note(n) + w(S.rauschen + 1)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
      const n = wunsch[0][0];
      if (z.meer && wunsch[0][1] <= 0) continue; // Nichts Nützliches: das Material für ein Schiff aufheben
      if (geht.includes(n)) zuege.push({ art: 'bauen', x: g.x, y: g.y, typ: n });
      // Sonst sparen, ausser der Gegner drängt schon.
      else if (feinde.length > alle().length + 1) {
        const e = wunsch.find(a => geht.includes(a[0]) && a[1] > 0);
        if (e) zuege.push({ art: 'bauen', x: g.x, y: g.y, typ: e[0] });
      }
    }
  }

  /** Gibt den Bau der Sondereinheit in Auftrag oder legt Material dafür zurück. Ergebnis: so viel sollen die anderen Werke übrig lassen. */
  function sonderplan(z, S, s, zuege, feinde, kaempfer, reihe) {
    if (!S.klugBauen) return 0;
    for (const g of reihe(z.gebaeude, -1)) { // Das hinterste Werk zuerst, dort ist der Bau am sichersten
      const q = g.seite === s && R.sonderbau(z, g);
      if (!q || !(q.grund === null || (q.grund === 'halten' && q.ab - z.runde <= 2))) continue;
      const stark = L => L.reduce((n, u) => n + (T(u).einnehmen ? 0 : wert(u) * u.lp / 100), 0);
      // Erst eine Armee, dann der Riese: Wer unter Druck spart, verliert. Steht der Gegner am Werk, wäre das Material weg.
      if (kaempfer < SPAREN.kaempfer || stark(z.einheiten.filter(u => u.seite === s)) < stark(feinde) * SPAREN.verhaeltnis) continue;
      if (feinde.some(e => T(e).einnehmen && abstand(e.x, e.y, g.x, g.y) <= 4 && !R.aufFeld(z, g.x, g.y))) continue;
      if (q.grund === null && R.plane(z, zuege).frei >= q.preis) { zuege.push({ art: 'bauen', x: g.x, y: g.y, typ: q.typ }); return 0; }
      return q.preis;
    }
    return 0;
  }

  // ---- Angreifen ----

  function planeAngriffEinfach(z, S, saat) {
    const s = R.angreifende(z), w = wuerfel(z, saat + 5), schon = new Map(), angriffe = [];
    const schuetzen = z.einheiten.filter(u => u.seite === s && (!S.freund || u.freund) && R.ziele(z, u.id).length)
      .sort((a, b) => R.ziele(z, a.id).length - R.ziele(z, b.id).length || a.id - b.id);
    const bleibt = new Map();
    // Wie wahrscheinlich steht das Ziel nach seiner Bewegung noch in Reichweite?
    const chance = (u, v) => {
      if (!bleibt.has(v.id)) bleibt.set(v.id, R.erreichbar(z, v.id));
      const L = bleibt.get(v.id), n = L.filter(f => trifft(z, u, v, f.x, f.y)).length;
      return 0.4 + 0.6 * (L.length ? n / L.length : 1);
    };
    // Im Nebel sitzt fast immer jemand im Hauptquartier. Solange er dort steht, kann es niemand einnehmen: Er muss zuerst weg.
    const riegel = v => (z.nebel || z.meer) && S.klugBauen && z.gebaeude.some(g => g.art === 'hq' && g.seite === v.seite && g.x === v.x && g.y === v.y);
    // Wer den Sprengkopf fährt oder gleich an ihm arbeitet, ist das wichtigste Ziel
    const q = z.sprengkopf, amKopf = v => Boolean(q && !q.verborgen && (q.traeger === v.id || (q.traeger === null && abstand(v.x, v.y, q.x, q.y) <= 1 + (q.rest !== null ? T(v).bewegung : 0) && (T(v).schaerft || T(v).pionier || (q.rest !== null && T(v).einnehmen)))));
    for (const u of schuetzen) {
      if (S.auslassen && w(100) < S.auslassen) continue;
      const gewaehlt = [];
      for (let n = T(u).salve ?? 1; n > 0; n--) {
        let beste = null, lauer = 0;
        for (const { id, schaden } of R.ziele(z, u.id)) {
          if (gewaehlt.includes(id)) continue;
          const v = R.einheit(z, id), rest = v.lp - (schon.get(id) ?? 0);
          if (S.klugBauen && rest <= 0) continue;
          const c = S.klugBauen ? chance(u, v) : 1;
          const p = (nutzen(schaden, { ...v, lp: Math.max(1, rest) }) + ladung(z, schaden, { ...v, lp: Math.max(1, rest) })) * c * (riegel(v) ? 2.5 : amKopf(v) ? 3 : 1) + w(S.rauschen + 1);
          lauer = Math.max(lauer, schaden * wert(v) / 200 * 0.8);
          if (!beste || p > beste.p) beste = { id, p, schaden };
        }
        if (!beste || (S.klugBauen && !T(u).artillerie && beste.p < lauer)) break;
        gewaehlt.push(beste.id);
        angriffe.push({ id: u.id, ziel: beste.id });
        schon.set(beste.id, (schon.get(beste.id) ?? 0) + beste.schaden);
      }
    }
    return angriffe;
  }

  // ---- Vorausschau für „Schwer“ ----

  /** Wie weit ist jede Seite mit dem Sprengkopf? */
  function kopfwert(z, s, wege) {
    const q = z.sprengkopf;
    if (q.verborgen || q.gezuendet) return 0;
    if (q.rest !== null) return (q.seite === s ? 1 : -1) * (2600 + 500 * (R.SPRENGKOPF.zuender - q.rest));
    const u = q.traeger !== null ? R.einheit(z, q.traeger) : null, wer = u?.seite ?? (q.stand ? q.seite : null);
    if (!wer) { // Er liegt: Es zählt, wie nah er schon am Ziel ist und wer ihn zuerst hat
      let p = 0;
      for (const seite of ['A', 'B']) { const L = z.einheiten.filter(v => v.seite === seite && v.in === null && (R.zuendplatz(z, seite, q.x, q.y) ? T(v).schaerft : T(v).schleppt)).map(v => wege(v, v.x, v.y, q)); if (L.length) p += (seite === s ? 1 : -1) * (Math.max(0, 300 - 15 * Math.min(...L)) + (R.zuendplatz(z, seite, q.x, q.y) ? 700 : 0)); }
      return p;
    }
    const g = R.sprengziel(z, wer);
    return (wer === s ? 1 : -1) * ((q.stand ? 1600 : 500) + (u && g ? Math.max(0, 40 - wege(u, u.x, u.y, g)) * 15 : 0));
  }

  function bewerte(z, s) {
    if (z.sieger && !z.sprengkopf) return z.sieger === s ? 1e6 : -1e6;
    let p = z.sieger ? (z.sieger === s ? 1e6 : -1e6) : 0; // Mit Sprengkopf zählt auch beim Sieg, wer noch lebt
    const wege = macheWege(z);
    for (const u of z.einheiten) p += (u.seite === s ? 1 : -1) * wert(u) * (30 + u.lp * 0.7) / 100;
    if (z.sprengkopf && !z.sieger) p += kopfwert(z, s, wege);
    for (const g of z.gebaeude) if (g.seite && !['hq', 'festung'].includes(g.art)) p += (g.seite === s ? 1 : -1) * (GEBAEUDEWERT[g.art] + (g.bau ? D.einheiten[g.bau.typ].kosten * .8 : 0));
    p += (z.material[s] - z.material[gegner(s)]) * 0.6;
    for (const seite of ['A', 'B']) {
      const hq = z.gebaeude.find(g => g.art === 'hq' && g.seite !== seite) ?? (z.ziel?.art === 'erreichen' && z.ziel.seite === seite ? z.ziel : null), v = seite === s ? 1 : -1;
      if (!hq) continue;
      if (hq.wer && R.schiffsziel(z)) { // Es zählt nur, wie weit das Schiff noch hat
        for (const u of z.einheiten) if (u.seite === seite && u.typ === hq.wer) p += v * (u.verlassen ? 0 : 400 + Math.max(0, 40 - wege(u, u.x, u.y, hq)) * 25);
        continue;
      }
      const wache = R.aufFeld(z, hq.x, hq.y);
      let nah = 0;
      for (const u of z.einheiten) {
        if (u.seite !== seite || u.in !== null) continue;
        const d = wege(u, u.x, u.y, hq);
        if (T(u).einnehmen) nah = Math.max(nah, d <= T(u).bewegung && !wache ? 700 : Math.max(0, 150 - d * 6));
        else p += v * Math.max(0, 40 - d) * wert(u) / 1000;
      }
      p += v * nah;
    }
    return p;
  }
  const gesamt = L => L.reduce((a, b) => a + b, 0) / L.length * 0.6 + Math.min(...L) * 0.4;
  const M = STUFEN.mittel;

  function planeZugVoraus(z, S, saat) {
    const s = R.ziehende(z), gesehen = new Set();
    const arten = [{}, { gefahr: 1.3 }, { gefahr: 0.35 }, { rauschen: 40 }, { rauschen: 40, gefahr: 1 }, { rauschen: 70, gefahr: 0.5 }];
    const antworten = [planeAngriffEinfach(z, M, saat + 11), []];
    let beste = null;
    arten.forEach((a, i) => {
      const zuege = planeZugEinfach(z, { ...S, ...a }, saat + i * 71), n = JSON.stringify(zuege);
      if (gesehen.has(n)) return;
      gesehen.add(n);
      const L = antworten.map(angriffe => {
        const nach = R.loeseAuf(z, zuege, angriffe).zustand;
        if (nach.sieger) return bewerte(nach, s);
        // Eine Phase weiter: Der Gegner zieht vermutlich so, wir schiessen.
        return bewerte(R.loeseAuf(nach, planeZugEinfach(nach, M, saat + 3), planeAngriffEinfach(nach, M, saat + 4)).zustand, s);
      });
      const p = gesamt(L);
      if (!beste || p > beste.p) beste = { zuege, p };
    });
    return beste.zuege;
  }

  function planeAngriffVoraus(z, S, saat) {
    const s = R.angreifende(z);
    if (!z.einheiten.some(u => u.seite === s && R.ziele(z, u.id).length)) return [];
    // Mehrere denkbare Züge des Gegners, darunter: Er bleibt stehen.
    const zuege = [[], planeZugEinfach(z, M, saat + 21), planeZugEinfach(z, { ...M, gefahr: 1.3 }, saat + 22), planeZugEinfach(z, { ...M, rauschen: 60 }, saat + 23)];
    const note = angriffe => gesamt(zuege.map(q => bewerte(R.loeseAuf(z, q, angriffe).zustand, s)));
    let plan = planeAngriffEinfach(z, S, saat), p = note(plan);
    // Schütze für Schütze nachbessern: anderes Ziel oder lieber lauern.
    for (const u of z.einheiten.filter(v => v.seite === s)) {
      const L = R.ziele(z, u.id).sort((a, b) => b.schaden - a.schaden || a.id - b.id).slice(0, 4);
      if (!L.length) continue;
      const rest = plan.filter(a => a.id !== u.id);
      const doppelt = T(u).salve > 1 ? L.flatMap((a, i) => L.slice(i + 1).map(b => [a, b])) : [];
      for (const neu of [rest, ...[...L.map(q => [q]), ...doppelt].map(L2 => [...rest, ...L2.map(q => ({ id: u.id, ziel: q.id }))])]) {
        const n = note(neu);
        if (n > p) { p = n; plan = neu; }
      }
    }
    return plan;
  }

  const stufe = n => { const S = STUFEN[n]; if (!S) throw new Error('Unbekannte Spielstärke: ' + n); return S; };
  // Im Nebel, bei Minen und auf See (U-Boote) plant er mit dem, was seine Seite sieht. Das gilt hier und nicht erst beim Aufrufer, damit niemand es vergisst.
  const zieht = z => (R.heimlich(z) ? R.sicht(z, R.ziehende(z)) : z), schiesst = z => (R.heimlich(z) ? R.sicht(z, R.angreifende(z)) : z);
  return {
    // Verbündete des Spielers plant immer die mittlere Stufe, und nur ihre eigenen Einheiten.
    freundZug: (z, n, saat = 1) => planeZugEinfach(zieht(z), { ...M, freund: true }, saat),
    freundAngriff: (z, n, saat = 1) => planeAngriffEinfach(schiesst(z), { ...M, freund: true }, saat),
    planeZug: (z, n, saat = 1) => (stufe(n).vorausschau ? planeZugVoraus : planeZugEinfach)(zieht(z), stufe(n), saat),
    planeAngriff: (z, n, saat = 1) => (stufe(n).vorausschau ? planeAngriffVoraus : planeAngriffEinfach)(schiesst(z), stufe(n), saat),
  };
}
