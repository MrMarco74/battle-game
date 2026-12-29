// Computergegner. Reine Funktionen wie der Regelkern: gleiche Stellung, Stufe und Saat ergeben
// immer den gleichen Plan. Der Bot bekommt nur die offene Stellung, nie den verdeckten Plan der Gegenseite.
import { nachbarn, abstand } from './hex.js';

export const STUFEN = {
  leicht: { rauschen: 90, gefahr: 0.15, deckung: 0, auslassen: 25, hqSchutz: false, klugBauen: false, rueckzug: false },
  mittel: { rauschen: 12, gefahr: 0.7, deckung: 0.5, auslassen: 0, hqSchutz: true, klugBauen: true, rueckzug: true },
  schwer: { rauschen: 4, gefahr: 0.7, deckung: 0.5, auslassen: 0, hqSchutz: true, klugBauen: true, rueckzug: true, vorausschau: true },
};
const gegner = s => (s === 'A' ? 'B' : 'A');
const GEBAEUDEWERT = { hq: 2000, fabrik: 450, mine: 500, labor: 400, damm: 700, bunker: 60, zentrum: 420 };

export function macheBot(D, R) {
  const T = R.T;
  const wert = u => T(u).kosten;

  function wuerfel(z, saat) {
    let h = (saat % 1000003) * 31 + z.runde * 997 + z.phase * 7919 + 17;
    for (const u of z.einheiten) h = (h * 33 + u.id * 101 + u.x * 13 + u.y * 7 + u.lp) % 2147483629;
    h = (h % 2147483646) + 1;
    return n => { h = h * 16807 % 2147483647; return h % n; };
  }

  /** Wegkosten von jedem Feld zum Ziel, ohne Einheiten. */
  function wegfeld(z, typ, x, y) {
    const d = new Array(z.breite * z.hoehe).fill(Infinity), offen = [[x, y]];
    d[y * z.breite + x] = 0;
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
      const n = `${T(u).antrieb},${bunker && Boolean(T(u).einnehmen)},${sperren ? Math.min(3, T(u).bewegung) : 0},${ziel.x},${ziel.y}`;
      if (!m.has(n)) m.set(n, wegfeld(z, u.typ, ziel.x, ziel.y));
      const d = m.get(n)[y * z.breite + x];
      return d === Infinity ? 60 + abstand(x, y, ziel.x, ziel.y) : d;
    };
  }

  const trifft = (z, u, v, x, y) => {
    const a = abstand(u.x, u.y, x, y), [min, max] = R.weite(z, u);
    return a >= min && a <= max && (R.fliegt(v) ? T(u).luft : T(u).boden) > 0;
  };
  const nutzen = (d, v) => Math.min(d, v.lp) * wert(v) / 100 + (d >= v.lp ? wert(v) * 0.4 + (T(v).einnehmen ? 80 : 0) : 0);

  /** Erwarteter Verlust, wenn u in dieser Phase auf (x, y) steht. */
  function gefahr(z, u, x, y, feinde) {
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

  // ---- Bewegen und Bauen ----

  function planeZugEinfach(z, S, saat) {
    const s = R.ziehende(z), w = wuerfel(z, saat), wege = macheWege(z), zuege = [];
    const feinde = z.einheiten.filter(u => u.seite !== s && u.in === null);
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
    const fremdes = z.gebaeude.find(g => g.art === 'hq' && g.seite !== s) ?? (ort?.seite === s ? ort : eigenes);
    const offen = z.gebaeude.filter(g => g.seite !== s && !(S.freund && ['hq', 'damm'].includes(g.art)) && (g.art !== 'damm' || z.ziel?.seite === s)); // Den Maschinen ist der Damm egal
    const vergeben = new Set();
    const lauf = R.planung(z), jetzt = lauf.zustand;
    const befiehl = b => { zuege.push(b); lauf.befiehl(b); };

    const meine = z.einheiten.filter(u => u.seite === s && (!S.freund || u.freund));
    for (const u of meine) {
      if (u.in === null) continue;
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
      const L = frei.filter(u => R.bewaffnet(u) && !R.fliegt(u) && !T(u).artillerie && (!T(u).einnehmen || T(u).sturm));
      if (L.length >= 3) hueter = L.sort((a, b) => wege(a, a.x, a.y, eigenes) - wege(b, b.x, b.y, eigenes) || wert(a) - wert(b) || a.id - b.id)[0];
      if (hueter && hueter.x === eigenes.x && hueter.y === eigenes.y) fertig.add(hueter.id);
    }

    // Wer auf dem eigenen Damm steht, bleibt dort und sprengt, sobald es sich lohnt.
    const damm = !S.freund && z.ziel?.art === 'flut' && z.ziel.seite === s && z.gebaeude.find(g => g.art === 'damm' && g.seite === s);
    const wache = damm && frei.find(u => u.x === damm.x && u.y === damm.y && T(u).einnehmen);
    if (wache) { fertig.add(wache.id); if (R.kannZuenden(z, wache.id) && z.einheiten.filter(u => u.freund && T(u).treibt && !R.inFlut(z, u.x, u.y)).length >= (z.ziel.retten ?? 0)) befiehl({ art: 'zuenden', id: wache.id }); }
    // Wie weit ist es von hier auf trockenen Boden? Nur Verbündete achten darauf.
    const nass = (x, y) => {
      let d = 99;
      if (!R.inFlut(z, x, y)) return 0;
      for (let b = 0; b < z.hoehe; b++) for (let a = 0; a < z.breite; a++) if (!R.inFlut(z, a, b) && z.gelaende[b][a] !== '~') d = Math.min(d, abstand(x, y, a, b));
      return d;
    };

    const rang = u => (T(u).einnehmen ? 0 : T(u).artillerie ? 2 : R.bewaffnet(u) ? 1 : 3);
    const folge = frei.filter(u => !fertig.has(u.id))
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
      if (T(u).pionier) {
        const arbeit = S.klugBauen && pionierplan(z, jetzt, u, s, feinde.length ? feinde : vermutet, eigenes, fremdes, wege);
        if (arbeit && R.plane(z, zuege).frei >= R.STELLUNG) { befiehl({ art: arbeit.art, id: u.id, x: arbeit.x, y: arbeit.y }); continue; }
      }
      const t = T(u), helfer = frei.filter(v => v !== u && T(v).reparatur);
      const kaputt = S.rueckzug && u.lp < 45 && helfer.length > 0 && !R.fliegt(u);

      // Wohin auf lange Sicht?
      let zielort = fremdes;
      if (t.einnehmen && offen.length) {
        const g = offen.filter(o => !vergeben.has(o)).map(o => {
          const besetzt = jetzt.einheiten.some(v => v.seite !== s && v.in === null && v.x === o.x && v.y === o.y);
          return [o, wege(u, u.x, u.y, o) - (o.art === 'hq' ? 0 : o.art === 'bunker' ? -6 : 6) + (besetzt ? 5 : 0)];
        }).sort((a, b) => a[1] - b[1])[0];
        if (g) { zielort = g[0]; if (zielort.art !== 'hq') vergeben.add(zielort); }
      } else if (kaputt) {
        zielort = [...helfer].sort((a, b) => abstand(u.x, u.y, a.x, a.y) - abstand(u.x, u.y, b.x, b.y))[0];
      } else if (t.reparatur && !t.einnehmen) {
        const wund = frei.filter(v => v !== u && !R.fliegt(v)).sort((a, b) => a.lp - b.lp
          || wege(a, a.x, a.y, fremdes) - wege(b, b.x, b.y, fremdes) || a.id - b.id)[0];
        if (wund) zielort = jetzt.einheiten.find(v => v.id === wund.id) ?? wund;
      } else if (t.pionier) {
        // Vor das vorderste eigene Gebäude, dort lohnen sich Minen und Sperren
        const vorn = z.gebaeude.filter(g => g.seite === s && g.art !== 'bunker').sort((a, b) => wege(u, a.x, a.y, fremdes ?? a) - wege(u, b.x, b.y, fremdes ?? b))[0];
        zielort = vorn ?? eigenes ?? u;
      } else if (u === hueter) zielort = eigenes;
      else if (R.bewaffnet(u)) {
        const f = vermutet.map(e => {
          const k = R.fliegt(e) ? t.luft : t.boden;
          if (!k) return null;
          const druck = S.hqSchutz && T(e).einnehmen && eigenes ? Math.max(0, 14 - wege(e, e.x, e.y, eigenes)) : 0;
          return [e, wege(u, u.x, u.y, e) - Math.max(1, k - T(e).panzerung) * wert(e) / 4000 - druck];
        }).filter(Boolean).sort((a, b) => a[1] - b[1] || a[0].id - b[0].id)[0];
        if (f && f[1] < wege(u, u.x, u.y, fremdes)) zielort = f[0];
      }

      const felder = [{ x: u.x, y: u.y, bleibt: true }, ...R.erreichbar(jetzt, u.id).filter(f => f.einsteigen === null)];
      let beste = null;
      for (const f of felder) {
        let p = w(S.rauschen + 1);
        const weg = wege(u, f.x, f.y, zielort), g = R.gebaeudeAuf(jetzt, f.x, f.y);
        // Artillerie hält Abstand, alle anderen rücken bis auf Schussweite heran.
        const halt = t.artillerie ? t.reichweite[0] + 1 : t.pionier ? 2 : zielort.lp && !t.einnehmen ? Math.max(1, t.reichweite[1]) : 0;
        p -= Math.abs(Math.max(weg, halt) - halt) * (t.einnehmen ? 22 : 14);
        if (g && g.seite !== s && t.einnehmen) p += g.art === 'hq' ? 100000 : GEBAEUDEWERT[g.art];
        if (ort?.seite === s && !ort.geleit && !S.freund && !R.fliegt(u)) {
          const d = abstand(f.x, f.y, ort.x, ort.y);
          if (d === 0) p += ort.anzahl ? 3000 : 100000; else if (d === 1 && ort.anzahl) p += 3000;
        }
        if (g && g.seite === s && g.art === 'fabrik') p -= 90;
        if (R.bewaffnet(u) && !kaputt && (!t.artillerie || f.bleibt)) {
          const da = { ...u, x: f.x, y: f.y };
          let schuss = 0;
          for (const e of feinde) if (trifft(jetzt, da, e, e.x, e.y)) schuss = Math.max(schuss, nutzen(R.schaden(jetzt, da, e), e));
          p += schuss * 0.6;
        }
        p -= gefahr(jetzt, u, f.x, f.y, feinde) * S.gefahr * (kaputt || t.reparatur ? 1.6 : 1);
        if (!R.fliegt(u)) {
          p += R.gelaendeAuf(jetzt, f.x, f.y).deckung * S.deckung;
          if (S.gefahr > 0.5 && t.partei === 'menschen' && !g && jetzt.gelaende[f.y][f.x] === 'V') p -= 5 * wert(u) / 100;
        }
        if (S.gefahr > 0.5 && !R.fliegt(u)) p -= R.imSchlag(jetzt, f.x, f.y) / 100 * wert(u) * 2; // Angekündigten Orbitalschlägen ausweichen
        if (u.freund) p -= 60 * nass(f.x, f.y);
        if (t.birgt && jetzt.wracks.some(q => q.x === f.x && q.y === f.y)) p += 60;
        if (!beste || p > beste.p) beste = { ...f, p };
      }
      if (!beste.bleibt) befiehl({ art: 'zug', id: u.id, x: beste.x, y: beste.y });
    }

    if (!S.freund) {
      const einsatz = satellitenplan(z, S, s, zuege, feinde);
      if (einsatz) zuege.push(einsatz);
      baue(z, S, s, w, zuege, vermutet, offen);
    }
    return zuege;
  }

  /** Was dieser Pionier jetzt am besten tut, null heißt: weiterfahren. */
  function pionierplan(z, jetzt, u, s, feinde, eigenes, fremdes, wege) {
    const L = R.pionierarbeit(jetzt, u.id);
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
    if (beste && s === 'B' && ['rad', 'kette'].includes(T(beste.e).antrieb) && abstand(beste.e.x, beste.e.y, beste.x, beste.y) <= T(beste.e).bewegung
      && jetzt.sperren.length < 4) return { ...beste, art: 'sperren' };
    return beste;
  }

  /** Einsatz der Satelliten: der mit dem größten geschätzten Nutzen in Material. Kennt nur, was z zeigt. */
  function satellitenplan(z, S, s, zuege, feinde) {
    const L = R.einsaetze(z);
    if (!L) return null;
    const befehl = b => ({ art: 'satellit', ...b });
    let beste = { p: R.SATELLIT.material, b: befehl({ einsatz: 'material' }) };
    const nimm = (p, b) => { if (p > beste.p) beste = { p, b: befehl(b) }; };
    for (const id of L.kapsel) { const u = R.einheit(z, id); nimm(Math.min(R.SATELLIT.heilt, 100 - u.lp) * wert(u) / 100, { einsatz: 'kapsel', id }); }
    if (L.orbital) { // Der Gegner kann ausweichen, deshalb zählt nur ein Teil. Es gibt ihn nur einmal, also muss es sich lohnen.
      const trifftWas = q => z.einheiten.filter(u => u.in === null && !R.fliegt(u)).reduce((n, u) => n + (R.SCHLAG[abstand(q.x, q.y, u.x, u.y)] ?? 0) / 100 * wert(u) * (u.seite === s ? -1 : .5), 0);
      for (const q of [...feinde, ...(z.spuren?.[s] ?? [])]) { const p = trifftWas(q); if (p >= 600) nimm(p, { einsatz: 'orbital', x: q.x, y: q.y }); }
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

  function baue(z, S, s, w, zuege, feinde, offen) {
    const typen = R.baubar(s, z), preis = n => D.einheiten[n].kosten;
    const alle = () => [...z.einheiten.filter(u => u.seite === s).map(u => u.typ), ...zuege.filter(b => b.art === 'bauen').map(b => b.typ)];
    const zahl = f => alle().filter(n => f(D.einheiten[n])).length;
    for (const g of z.gebaeude.filter(b => b.art === 'fabrik' && b.seite === s)) {
      const p = R.plane(z, zuege), steht = R.aufFeld(p.zustand, g.x, g.y);
      if (steht) continue;
      const geht = typen.filter(n => preis(n) <= p.frei);
      if (!geht.length) continue;
      if (!S.klugBauen) { zuege.push({ art: 'bauen', x: g.x, y: g.y, typ: geht[w(geht.length)] }); continue; }
      const flieger = feinde.filter(e => R.fliegt(e)).length, kaempfer = zahl(t => t.boden >= 30);
      const note = n => {
        const t = D.einheiten[n];
        if (t.pionier) return kaempfer >= 3 && !zahl(q => q.pionier) ? 130 : -50;
        if (t.sturm && zahl(q => q.einnehmen)) return kaempfer >= 1 && zahl(q => q.sturm) < 2 ? 105 : 20;
        if (t.einnehmen) return zahl(q => q.einnehmen) < Math.min(3, 1 + offen.filter(o => o.art !== 'bunker').length) ? 200 - preis(n) / 10 : -50;
        if (t.luft >= 50) return flieger > zahl(q => q.luft >= 50) ? 180 : -20;
        if (t.reparatur) return kaempfer >= 3 && !zahl(q => q.reparatur) ? 120 : -40;
        if (t.artillerie && t.reichweite[0] > 3) return kaempfer >= 4 && !zahl(q => q.artillerie && q.reichweite[0] > 3) ? 112 : 10;
        if (t.artillerie) return kaempfer >= 2 && zahl(q => q.artillerie) * 3 < kaempfer ? 110 : 20;
        if (t.antrieb === 'luft') return feinde.some(e => T(e).luft >= 50) ? 40 : 95;
        return t.panzerung >= 15 ? 100 : 45;
      };
      const wunsch = typen.map(n => [n, note(n) + w(S.rauschen + 1)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
      const n = wunsch[0][0];
      if (geht.includes(n)) zuege.push({ art: 'bauen', x: g.x, y: g.y, typ: n });
      // Sonst sparen, ausser der Gegner drängt schon.
      else if (feinde.length > alle().length + 1) {
        const e = wunsch.find(a => geht.includes(a[0]) && a[1] > 0);
        if (e) zuege.push({ art: 'bauen', x: g.x, y: g.y, typ: e[0] });
      }
    }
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
    const riegel = v => z.nebel && S.klugBauen && z.gebaeude.some(g => g.art === 'hq' && g.seite === v.seite && g.x === v.x && g.y === v.y);
    for (const u of schuetzen) {
      if (S.auslassen && w(100) < S.auslassen) continue;
      let beste = null, lauer = 0;
      for (const { id, schaden } of R.ziele(z, u.id)) {
        const v = R.einheit(z, id), rest = v.lp - (schon.get(id) ?? 0);
        if (S.klugBauen && rest <= 0) continue;
        const c = S.klugBauen ? chance(u, v) : 1;
        const p = nutzen(schaden, { ...v, lp: Math.max(1, rest) }) * c * (riegel(v) ? 2.5 : 1) + w(S.rauschen + 1);
        lauer = Math.max(lauer, schaden * wert(v) / 200 * 0.8);
        if (!beste || p > beste.p) beste = { id, p, schaden };
      }
      if (!beste || (S.klugBauen && !T(u).artillerie && beste.p < lauer)) continue;
      angriffe.push({ id: u.id, ziel: beste.id });
      schon.set(beste.id, (schon.get(beste.id) ?? 0) + beste.schaden);
    }
    return angriffe;
  }

  // ---- Vorausschau für „Schwer“ ----

  function bewerte(z, s) {
    if (z.sieger) return z.sieger === s ? 1e6 : -1e6;
    let p = 0;
    const wege = macheWege(z);
    for (const u of z.einheiten) p += (u.seite === s ? 1 : -1) * wert(u) * (30 + u.lp * 0.7) / 100;
    for (const g of z.gebaeude) if (g.seite && g.art !== 'hq') p += (g.seite === s ? 1 : -1) * GEBAEUDEWERT[g.art];
    p += (z.material[s] - z.material[gegner(s)]) * 0.6;
    for (const seite of ['A', 'B']) {
      const hq = z.gebaeude.find(g => g.art === 'hq' && g.seite !== seite) ?? (z.ziel?.art === 'erreichen' && z.ziel.seite === seite ? z.ziel : null), v = seite === s ? 1 : -1;
      if (!hq) continue;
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
      for (const neu of [rest, ...L.map(q => [...rest, { id: u.id, ziel: q.id }])]) {
        const n = note(neu);
        if (n > p) { p = n; plan = neu; }
      }
    }
    return plan;
  }

  const stufe = n => { const S = STUFEN[n]; if (!S) throw new Error('Unbekannte Spielstärke: ' + n); return S; };
  // Im Nebel plant er mit dem, was seine Seite sieht. Das gilt hier und nicht erst beim Aufrufer, damit niemand es vergisst.
  const zieht = z => (z.nebel || z.minen ? R.sicht(z, R.ziehende(z)) : z), schiesst = z => (z.nebel || z.minen ? R.sicht(z, R.angreifende(z)) : z);
  return {
    // Verbündete des Spielers plant immer die mittlere Stufe, und nur ihre eigenen Einheiten.
    freundZug: (z, n, saat = 1) => planeZugEinfach(zieht(z), { ...M, freund: true }, saat),
    freundAngriff: (z, n, saat = 1) => planeAngriffEinfach(schiesst(z), { ...M, freund: true }, saat),
    planeZug: (z, n, saat = 1) => (stufe(n).vorausschau ? planeZugVoraus : planeZugEinfach)(zieht(z), stufe(n), saat),
    planeAngriff: (z, n, saat = 1) => (stufe(n).vorausschau ? planeAngriffVoraus : planeAngriffEinfach)(schiesst(z), stufe(n), saat),
  };
}
