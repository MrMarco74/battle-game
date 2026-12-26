// Regelkern: reine Funktionen auf einfachen Daten. Kein Browser, keine Uhr, kein Zufall,
// nur ganze Zahlen. Gleiche Eingabe ergibt immer das gleiche Ergebnis.
import { nachbarn, abstand } from './hex.js';
import { rang, JE_RANG, EP, VETERAN } from './erfahrung.js';

export const RUNDEN_MAX = 30;
export const FORMAT = 1;
const ERTRAG = { hq: 100, fabrik: 100, mine: 150 };
const kopie = o => JSON.parse(JSON.stringify(o));
const gegner = s => (s === 'A' ? 'B' : 'A');

/** D = { einheiten, gelaende } aus den Datendateien. */
export function macheRegeln(D) {
  const T = u => D.einheiten[u.typ];
  const fliegt = u => T(u).antrieb === 'luft';
  const bewaffnet = u => T(u).boden > 0 || T(u).luft > 0;

  const ziehende = z => (z.phase === 1 ? 'A' : 'B');
  const angreifende = z => gegner(ziehende(z));
  const istNacht = z => (z.runde - 1) % 6 >= 4;
  const einheit = (z, id) => z.einheiten.find(u => u.id === id);
  const aufFeld = (z, x, y) => z.einheiten.find(u => u.in === null && u.x === x && u.y === y);
  const gebaeudeAuf = (z, x, y) => z.gebaeude.find(g => g.x === x && g.y === y);
  const imFeld = (z, x, y) => x >= 0 && y >= 0 && x < z.breite && y < z.hoehe;
  const gelaendeAuf = (z, x, y) => D.gelaende[gebaeudeAuf(z, x, y) ? 'H' : z.gelaende[y][x]];

  function neuePartie(karte, name) {
    const z = {
      format: FORMAT, karte: name, breite: karte.breite, hoehe: karte.hoehe,
      gelaende: [...karte.gelaende], gebaeude: kopie(karte.gebaeude),
      einheiten: karte.einheiten.map((u, i) => ({ id: i + 1, ...u, lp: 100, gefahren: false, in: null, seit: 0, ep: 0, abschuesse: 0 })),
      gefallene: [], benannt: { A: 0, B: 0 },
      wracks: [], material: { A: karte.material?.A ?? karte.material, B: karte.material?.B ?? karte.material },
      runde: 1, phase: 1, naechsteId: karte.einheiten.length + 1, sieger: null, grund: null,
    };
    // Missionsziel, optional: { art: 'erreichen' | 'halten' | 'hq', seite, runde, x?, y? }
    if (karte.ziel) z.ziel = { ...karte.ziel };
    zahleErtrag(z);
    return z;
  }

  function zahleErtrag(z) {
    const s = ziehende(z);
    for (const g of z.gebaeude) if (g.seite === s) z.material[s] += ERTRAG[g.art];
  }

  // ---- Bewegung ----

  const gebunden = (z, u, x, y) => !fliegt(u) && nachbarn(x, y).some(([a, b]) => {
    const v = aufFeld(z, a, b);
    return v && v.seite !== u.seite && !fliegt(v) && bewaffnet(v);
  });

  const kannEinsteigen = (z, u, v) => v.seite === u.seite && T(v).traegt === u.typ
    && !z.einheiten.some(w => w.in === v.id);

  /** Erreichbare Felder: [{ x, y, kosten, weg, einsteigen }]. */
  function erreichbar(z, id) {
    const u = einheit(z, id);
    if (!u || u.in !== null) return [];
    const max = T(u).bewegung, start = u.y * z.breite + u.x;
    const beste = new Map([[start, { k: 0, von: null }]]), offen = [start], fertig = new Set();
    const schritt = (x, y) => {
      if (!imFeld(z, x, y)) return null;
      const v = aufFeld(z, x, y);
      return v && v.seite !== u.seite ? null : gelaendeAuf(z, x, y).kosten[T(u).antrieb];
    };
    while (offen.length) {
      let i = 0;
      for (let j = 1; j < offen.length; j++) if (beste.get(offen[j]).k < beste.get(offen[i]).k) i = j;
      const n = offen.splice(i, 1)[0];
      if (fertig.has(n)) continue;
      fertig.add(n);
      const x = n % z.breite, y = (n - x) / z.breite, extra = gebunden(z, u, x, y) ? 1 : 0;
      for (const [a, b] of nachbarn(x, y)) {
        const s = schritt(a, b);
        if (s === null) continue;
        const k = beste.get(n).k + s + extra, m = b * z.breite + a;
        if (k > max || (beste.has(m) && beste.get(m).k <= k)) continue;
        beste.set(m, { k, von: n });
        offen.push(m);
      }
    }
    const ziele = [];
    const nimm = (x, y, kosten, weg) => {
      const v = aufFeld(z, x, y);
      if (v && !kannEinsteigen(z, u, v)) return;
      ziele.push({ x, y, kosten, weg, einsteigen: v ? v.id : null });
    };
    for (const [n, { k }] of [...beste].sort((a, b) => a[0] - b[0])) {
      if (n === start) continue;
      const weg = [];
      for (let m = n; m !== null; m = beste.get(m).von) weg.unshift([m % z.breite, Math.floor(m / z.breite)]);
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
    return nachbarn(f.x, f.y).filter(([x, y]) => imFeld(z, x, y) && !aufFeld(z, x, y)
      && gelaendeAuf(z, x, y).kosten[T(u).antrieb] !== null).map(([x, y]) => ({ x, y }));
  }

  const baubar = seite => Object.keys(D.einheiten)
    .filter(t => D.einheiten[t].partei === (seite === 'A' ? 'menschen' : 'maschinen'));

  /** Führt einen Befehl der ziehenden Seite aus und ändert z. Wirft bei unerlaubten Befehlen. */
  function fuehreAus(z, b, lauf, ereignisse) {
    const s = ziehende(z), falsch = t => { throw new Error('Unerlaubter Befehl: ' + t); };
    if (b.art === 'bauen') {
      const g = gebaeudeAuf(z, b.x, b.y), preis = D.einheiten[b.typ]?.kosten;
      if (!g || g.art !== 'fabrik' || g.seite !== s) falsch('keine eigene Fabrik');
      if (!baubar(s).includes(b.typ)) falsch('hier nicht baubar');
      if (lauf.bau.some(c => c.x === b.x && c.y === b.y)) falsch('Fabrik ist schon belegt');
      if (lauf.verplant + preis > z.material[s] - lauf.geborgen) falsch('zu wenig Material');
      lauf.verplant += preis;
      lauf.bau.push(b);
      return;
    }
    const u = einheit(z, b.id);
    if (!u || u.seite !== s) falsch('keine eigene Einheit');
    if (lauf.bewegt.has(u.id)) falsch('Einheit war schon dran');
    if (b.art === 'aussteigen') {
      if (!aussteigen(z, u.id).some(f => f.x === b.x && f.y === b.y)) falsch('Aussteigen nicht möglich');
      const f = einheit(z, u.in);
      lauf.verdient(f.id, EP.transport);
      ereignisse.push({ art: 'ausgestiegen', id: u.id, aus: f.id, weg: [[f.x, f.y], [b.x, b.y]] });
      Object.assign(u, { in: null, x: b.x, y: b.y });
    } else if (b.art === 'zug') {
      const ziel = erreichbar(z, u.id).find(f => f.x === b.x && f.y === b.y);
      if (!ziel) falsch('Feld nicht erreichbar');
      ereignisse.push({ art: 'bewegt', id: u.id, weg: ziel.weg });
      u.x = b.x; u.y = b.y;
      if (ziel.einsteigen !== null) {
        u.in = ziel.einsteigen; u.seit = z.runde;
        ereignisse.push({ art: 'eingestiegen', id: u.id, in: u.in });
      } else {
        for (const m of z.einheiten) if (m.in === u.id) { m.x = u.x; m.y = u.y; }
        const w = T(u).birgt ? z.wracks.findIndex(q => q.x === u.x && q.y === u.y) : -1;
        if (w >= 0) {
          const wert = Math.floor(D.einheiten[z.wracks[w].typ].kosten / 4);
          z.wracks.splice(w, 1);
          z.material[s] += wert;
          lauf.geborgen += wert; // erst ab der nächsten Phase verfügbar
          ereignisse.push({ art: 'geborgen', id: u.id, x: u.x, y: u.y, wert });
        }
      }
    } else falsch('unbekannte Art');
    lauf.bewegt.add(u.id);
  }

  const neuerLauf = () => {
    const ep = new Map();
    return { bewegt: new Set(), bau: [], verplant: 0, geborgen: 0, ep, verdient: (id, n) => ep.set(id, (ep.get(id) ?? 0) + n) };
  };

  /** Zwischenstand beim Planen: alle Züge ausgeführt, noch kein Angriff. */
  function plane(zustand, zuege) {
    const z = kopie(zustand), lauf = neuerLauf(), ereignisse = [];
    for (const b of zuege) fuehreAus(z, b, lauf, ereignisse);
    return {
      zustand: z, ereignisse, bewegt: [...lauf.bewegt], bau: lauf.bau,
      frei: z.material[ziehende(z)] - lauf.geborgen - lauf.verplant,
    };
  }

  // ---- Kampf ----

  const angriffswert = (u, ziel) => T(u)[fliegt(ziel) ? 'luft' : 'boden'];
  const inReichweite = (u, v) => {
    const a = abstand(u.x, u.y, v.x, v.y), [min, max] = T(u).reichweite;
    return a >= min && a <= max;
  };
  const feuerbereit = u => u.in === null && u.lp > 0 && bewaffnet(u) && !(T(u).artillerie && u.gefahren);
  const lauert = u => feuerbereit(u) && !T(u).artillerie;
  const kannTreffen = (u, v) => v.in === null && v.seite !== u.seite && angriffswert(u, v) > 0 && inReichweite(u, v);

  function schaden(z, u, v, gezielt = true) {
    const deckung = fliegt(v) ? 0 : gelaendeAuf(z, v.x, v.y).deckung;
    const roh = angriffswert(u, v) * (50 + Math.floor(u.lp / 2)) * (gezielt ? 100 : 50) * (100 - deckung)
      * (100 + JE_RANG * rang(u)) * (100 - JE_RANG * rang(v));
    return Math.max(1, Math.floor(roh / 10000000000) - T(v).panzerung);
  }

  /** Ziele, die eine Einheit jetzt unter Feuer nehmen kann. */
  function ziele(z, id) {
    const u = einheit(z, id);
    return u && feuerbereit(u)
      ? z.einheiten.filter(v => kannTreffen(u, v)).map(v => ({ id: v.id, schaden: schaden(z, u, v) })) : [];
  }

  // ---- Auflösung ----

  /**
   * zuege: Befehle der ziehenden Seite in geplanter Reihenfolge.
   * angriffe: [{ id, ziel }] der angreifenden Seite; ziel null heißt „Feuer einstellen“.
   */
  function loeseAuf(zustand, zuege, angriffe) {
    const z = kopie(zustand), E = [], lauf = neuerLauf();
    if (z.sieger) throw new Error('Die Partie ist zu Ende');
    const zs = ziehende(z), as = angreifende(z);

    // Befehle gelten für die Stellung vor der Phase, deshalb hier prüfen.
    const befehl = new Map();
    for (const a of angriffe) {
      const u = einheit(z, a.id);
      if (!u || u.seite !== as || befehl.has(a.id)) throw new Error('Unerlaubter Angriff: Einheit');
      if (a.ziel !== null && !ziele(z, a.id).some(q => q.id === a.ziel)) throw new Error('Unerlaubter Angriff: Ziel');
      befehl.set(a.id, a.ziel);
    }

    // 1. Bewegungen
    for (const b of zuege) fuehreAus(z, b, lauf, E);
    for (const u of z.einheiten) if (u.seite === zs) u.gefahren = lauf.bewegt.has(u.id);

    // 2. Angriffe
    const schiesse = (u, v, gezielt) => {
      const d = schaden(z, u, v, gezielt);
      lauf.verdient(u.id, Math.min(d, v.lp));
      v.lp = Math.max(0, v.lp - d);
      E.push({ art: 'angriff', id: u.id, ziel: v.id, schaden: d, lp: v.lp, gezielt });
      if (v.lp > 0) return;
      lauf.verdient(u.id, EP.abschuss);
      u.abschuesse = (u.abschuesse ?? 0) + 1;
      const mit = z.einheiten.filter(w => w.in === v.id).map(w => w.id);
      for (const w of z.einheiten) if ((w === v || w.in === v.id) && rang(w) >= VETERAN) {
        (z.gefallene ??= []).push({ typ: w.typ, seite: w.seite, ep: w.ep, name: w.name, abschuesse: w.abschuesse ?? 0, runde: z.runde });
      }
      z.einheiten = z.einheiten.filter(w => w !== v && w.in !== v.id);
      const wrack = !fliegt(v);
      if (wrack) {
        z.wracks = z.wracks.filter(w => w.x !== v.x || w.y !== v.y);
        z.wracks.push({ x: v.x, y: v.y, typ: v.typ });
      }
      E.push({ art: 'zerstoert', id: v.id, x: v.x, y: v.y, typ: v.typ, mit, wrack });
    };
    const geschossen = new Set();
    for (const [id, ziel] of befehl) {
      if (ziel === null) continue;
      const u = einheit(z, id), v = einheit(z, ziel);
      if (!v || !kannTreffen(u, v)) continue;
      schiesse(u, v, true);
      geschossen.add(id);
    }
    const laurer = z.einheiten.filter(u => u.seite === as && lauert(u) && !geschossen.has(u.id)
      && befehl.get(u.id) !== null).sort((a, b) => a.id - b.id);
    for (const u of laurer) {
      const v = z.einheiten.filter(w => kannTreffen(u, w)).map(w => [w, schaden(z, u, w, false)])
        .sort((a, b) => b[1] - a[1] || a[0].lp - b[0].lp || a[0].id - b[0].id)[0];
      if (v) schiesse(u, v[0], false);
    }

    const eigene = () => z.einheiten.filter(u => u.seite === zs && u.in === null);

    // 3. Verseuchtes Land schadet den Menschen
    for (const u of eigene()) {
      if (fliegt(u) || T(u).partei !== 'menschen' || gebaeudeAuf(z, u.x, u.y) || z.gelaende[u.y][u.x] !== 'V' || u.lp <= 1) continue;
      const vorher = u.lp;
      u.lp = Math.max(1, u.lp - 5);
      E.push({ art: 'verseucht', id: u.id, schaden: vorher - u.lp, lp: u.lp });
    }

    // 4. Reparatur, nur die höchste zählt
    for (const u of eigene()) {
      if (fliegt(u) || u.lp >= 100) continue;
      let plus = T(u).repariertSich ? T(u).reparatur : 0, helfer = null;
      for (const [a, b] of nachbarn(u.x, u.y)) {
        const v = aufFeld(z, a, b);
        if (v && v.seite === zs) {
          const r = T(v).reparatur ?? 0;
          if (r > plus) { plus = r; helfer = v.id; }
        }
      }
      plus = Math.min(plus, 100 - u.lp);
      if (!plus) continue;
      u.lp += plus;
      if (helfer !== null) lauf.verdient(helfer, plus);
      E.push({ art: 'repariert', id: u.id, plus, lp: u.lp });
    }

    // 5. Einnehmen
    let hq = false;
    for (const u of eigene()) {
      const g = gebaeudeAuf(z, u.x, u.y);
      if (!g || g.seite === zs || !T(u).einnehmen) continue;
      g.seite = zs;
      hq ||= g.art === 'hq';
      lauf.verdient(u.id, EP.einnehmen);
      E.push({ art: 'eingenommen', id: u.id, x: g.x, y: g.y, seite: zs });
    }

    // Erfahrung zählt erst nach dem Kampf, damit angezeigter und echter Schaden gleich bleiben.
    for (const u of z.einheiten) {
      const vorher = rang(u);
      u.ep = (u.ep ?? 0) + (lauf.ep.get(u.id) ?? 0);
      const r = rang(u);
      if (r === vorher) continue;
      if (r >= VETERAN && u.name === undefined) u.name = (z.benannt ??= { A: 0, B: 0 })[u.seite]++;
      E.push({ art: 'befoerdert', id: u.id, rang: r });
    }

    // 6. Neubauten
    for (const b of lauf.bau) {
      if (aufFeld(z, b.x, b.y)) { E.push({ art: 'bau_blockiert', x: b.x, y: b.y }); continue; }
      const u = { id: z.naechsteId++, typ: b.typ, seite: zs, x: b.x, y: b.y, lp: 100, gefahren: false, in: null, seit: 0, ep: 0, abschuesse: 0 };
      z.einheiten.push(u);
      z.material[zs] -= D.einheiten[b.typ].kosten;
      E.push({ art: 'gebaut', id: u.id, x: b.x, y: b.y, typ: b.typ });
    }

    // 7. Sieg
    const erledigt = s => !z.einheiten.some(u => u.seite === s) && !z.gebaeude.some(g => g.art === 'fabrik' && g.seite === s);
    const siegt = (s, grund) => { z.sieger = s; z.grund = grund; E.push({ art: 'sieg', seite: s, grund }); };
    const Z = z.ziel, amEnde = z.phase === 2 && z.runde >= (Z?.runde ?? RUNDEN_MAX);
    const erreicht = Z?.art === 'erreichen' && z.einheiten.some(u => u.seite === Z.seite && u.in === null && !fliegt(u) && u.x === Z.x && u.y === Z.y);
    if (hq) siegt(zs, 'hauptquartier');
    else if (erreicht) siegt(Z.seite, 'erreicht');
    else if (erledigt(zs)) siegt(as, 'vernichtet');
    else if (erledigt(as)) siegt(zs, 'vernichtet');
    else if (amEnde && Z) Z.art === 'halten' ? siegt(Z.seite, 'gehalten') : siegt(gegner(Z.seite), 'zeit');
    else if (amEnde) {
      const bauten = s => z.gebaeude.filter(g => g.seite === s).length;
      const wert = s => z.einheiten.filter(u => u.seite === s).reduce((n, u) => n + T(u).kosten * u.lp, 0);
      const d = bauten('A') - bauten('B') || wert('A') - wert('B');
      siegt(d > 0 ? 'A' : 'B', 'rundengrenze');
    } else {
      if (z.phase === 2) { z.phase = 1; z.runde++; } else z.phase = 2;
      zahleErtrag(z);
    }
    return { zustand: z, ereignisse: E };
  }

  function gibAuf(zustand, seite) {
    return { ...kopie(zustand), sieger: gegner(seite), grund: 'aufgegeben' };
  }

  return {
    neuePartie, ziehende, angreifende, istNacht, einheit, aufFeld, gebaeudeAuf, gelaendeAuf,
    erreichbar, aussteigen, baubar, plane, ziele, schaden, feuerbereit, lauert, fliegt, bewaffnet, loeseAuf, gibAuf,
  };
}
