// Zweidimensionale Karte des Stils „Retro 2D“. Erfüllt dieselbe Schnittstelle wie ansicht/karte.js, kommt aber ohne 3D aus:
// ein Feld aus Farbnummern, eine Farbtafel, ganzzahlige Vergrößerung. Kennt wie jene nur Zustand und Ereignisse, keine Regeln.
import { tx, txIn } from '../../../app/sprache.js';
import { schussKlang, trefferKlang, endeKlang } from '../../klang.js';
import { rang, RAENGE } from '../../../regeln/erfahrung.js';
import { abstand, nachbarn } from '../../../regeln/hex.js';
import { RAMPEN, FARBEN } from './farben.js';
import { Flaeche, ladeTafel, zahl, mitte, kante, SECHSECK, ring, RICHTUNG, NACHBARN, B, RH, RAND, NR, LUT, LACK, REIHE, GLANZ, SCHWARZ, HELL, naechste, ton as tonung } from './bild.js';
import { maleBoden } from './boden.js';
import { platz } from './schilder.js';
import { feuer, rauch, truemmer, blitz, GESCHOSS, WEISS, STAUB, GIFT, HELLRAUCH } from './wirkung.js';
import { macheSchlag, nachEinschlag } from './schlag.js';
import { SCHLAGFARBE } from '../../schlagfarbe.js';
import { machePult, blech } from './pult.js';
import { macheDuell } from './duell.js';

export const WAFFE = { kundschafter: 'mg', gelaende: 'mg', flak: 'mg', panzer: 'kanone', roboter: 'kanone', raketen: 'rakete', hubschrauber: 'rakete', geschuetz: 'rakete', sturm: 'mg', haubitze: 'kanone', belagerer: 'kanone', ranke: 'dorn', roller: 'dorn', pflanze: 'dorn', peitsche: 'dorn', samen: 'dorn', sporen: 'sporen', zerstoerer: 'kanone', kreuzer: 'kanone', traeger: 'mg', schwarmtraeger: 'mg', kanonenboot: 'kanone', schwimmdrohne: 'kanone', uboot: 'torpedo', tauchdrohne: 'torpedo', abfangjaeger: 'mg', abfangdrohne: 'mg', bomber: 'rakete', bombendrohne: 'rakete', landkreuzer: 'kanone', schreiter: 'strahl', urbaum: 'dorn' };
const MASSIG = new Set(['landkreuzer', 'schreiter', 'urbaum', 'herz', 'traeger', 'schwarmtraeger', 'kreuzer', 'zerstoerer']);
const LEICHT = new Set(['kundschafter', 'pionier', 'sturm', 'gelaende', 'spinne', 'jaeger', 'drohne', 'leger', 'greifer', 'hubschrauber', 'samen', 'ranke', 'roller', 'peitsche', 'abfangjaeger', 'abfangdrohne', 'bomber', 'bombendrohne']);
export const FLUG = { hubschrauber: 15, drohne: 14, samen: 12, abfangjaeger: 17, abfangdrohne: 17, bomber: 16, bombendrohne: 16 };
const PFLANZEN = new Set(['ranke', 'roller', 'pflanze', 'sporen', 'peitsche', 'samen', 'herz', 'urbaum']), SONDER = new Set(['landkreuzer', 'schreiter', 'urbaum']);
const BAUZEICHEN = Object.fromEntries(Object.entries({ hq: 'HQ', fabrik: 'F', mine: 'M', labor: 'L', damm: 'D', bunker: 'B', zentrum: 'K', fund: '?', ziel: '★', hafen: 'S', ruestungswerk: 'R', kernschmiede: 'KS', mutterbaum: 'U', festung: 'FS' }).map(([a, b]) => [a, txIn('Bauzeichen', b)]));
/** Bild und Fußpunkt der Bauwerke, gemessen von der Feldmitte */
const BAUBILD = { hq: ['bunker', 0, 6], fabrik: ['fabrik', 0, 9], mine: ['mine', 0, 9], labor: ['ruine', 0, 8], bunker: ['stellung', 0, 9], zentrum: ['zentrum', 0, 9], ruestungswerk: ['ruestungswerk', 0, 9], kernschmiede: ['kernschmiede', 0, 9], mutterbaum: ['mutterbaum', 0, 9], festung: ['festung', 0, 12], hafen: ['hafen_0', 0, 2] };
const lager = u => (u.freund ? 'F' : u.seite), cl = (v, a, b) => Math.min(b, Math.max(a, v)), hell = n => n + 128;
const FARBE = { A: '#5aa0f2', B: '#f0553c', F: '#5fd0a8' };
const RAND1 = ring(0, 0), RAND2 = ring(1, 1), RAND3 = ring(2, 2), GANZ = SECHSECK.flatMap(([y, a, b]) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, y]));
// Zu welchem Nachbarn ein Randpunkt gehört: So lassen sich Kanten zwischen gleich markierten Feldern weglassen
const SEITE = L => L.map(([x, y]) => { let k = 0, d = -1e9; RICHTUNG.forEach(([a, b], i) => { const e = (x * a + y * b * 2.204) / Math.hypot(a, b * 1.4846); if (e > d) { d = e; k = i; } }); return k; });
const KANTE1 = SEITE(RAND1), KANTE2 = SEITE(RAND2);
const fuerRaster = f => Math.max(0, Math.min(255, f));
const GRUND = tonung('#1c2016', .34); // dunkler Stand unter Einheiten an Land: hebt sie von Sand und Schutt ab
const GRUND_P = tonung('#12140e', .56); // Pflanzen brauchen im Wald und auf verseuchtem Boden mehr Abstand
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const KETTE = new Set(['panzer', 'raketen', 'flak', 'haubitze', 'depot', 'gelaende', 'berger', 'landkreuzer']), ROTOR = new Set(['hubschrauber', 'drohne', 'samen']), PENDEL = [1, 0, 2, 0], KETTENTEIL = new Set([...NR.stahl.slice(0, 4), SCHWARZ]);
let tafel = null, gangTafel = null; const holeTafel = () => (tafel ??= ladeTafel('tafel').catch(e => { tafel = null; throw e; }));

/** Anfangsstufe auf dem Handy: die kleinste ganze, bei der ein Feld mindestens 30 CSS-Punkte breit ist. Darunter trifft der Finger daneben. */
export const handystufe = dpr => Math.max(1, Math.ceil(30 * dpr / B));
export function macheAnsicht(canvas, zustand, { getaucht = () => false, schlagfelder = () => [], ziehende = z => (z.phase === 1 ? 'A' : 'B'), ton = () => {}, titel = u => u.typ, gelaende = {}, raender = () => ({ oben: 0, unten: 0 }) }) {
  const W = zustand.breite, H = zustand.hoehe, [KW, KH] = kante(W, H), eltern = canvas.parentElement, gruen = !!(zustand.gruen ?? (zustand.partei && Object.values(zustand.partei).includes('P')));
  const einheiten = new Map(); let T = null, stand = zustand, nebelBild = null, gruppen = [], linien = [], boden = null, bodenArt = '';
  const drin = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  // Drei Lagen: Boden (selten neu), Karte mit Bäumen, Bauten und Nebel (je Stellung), Marken darüber (je Auswahl)
  const karte = new Flaeche(KW, KH), marken = new Flaeche(KW, KH), tiefe = new Int16Array(KW * KH);
  let karteAlt = true, markenAlt = true, bildAlt = true;

  // ---- Einheiten ----
  const richtungNach = (dx, dy) => { let k = 0, d = -9; RICHTUNG.forEach(([a, b], i) => { const e = (dx * a + dy * b) / Math.hypot(a, b); if (e > d) { d = e; k = i; } }); return k; };
  const neu = u => { const [x, y] = mitte(u.x, u.y), e = { u, id: u.id, typ: u.typ, x, y, r: u.seite === 'A' ? 1 : 4, flug: FLUG[u.typ] ?? 0, tief: undefined, vx: 0, vy: 0, lp: u.lp, rang: 0, zeichen: undefined, matt: false, blass: 0 }; einheiten.set(u.id, e); karteAlt = true; return e; };
  const richte = (e, dx, dy) => { if (dx || dy) e.r = richtungNach(dx, dy); };
  const bildName = (typ, r) => (T.orte[`${typ}_${r}`] ? `${typ}_${r}` : `${typ}_0`);
  const lack = u => (PFLANZEN.has(u.typ) ? (u.freund ? LACK.F : LACK.P) : LACK[lager(u)] ?? LACK.N);

  // Schrittbilder laden erst, wenn die Karte steht; bis dahin gleiten die Einheiten
  let Gang = null; const holeGang = () => (gangTafel ??= ladeTafel('gang').catch(() => null)).then(t => { Gang = t; });
  /** Tafel und Name des passenden Bildes: Schritt nach zurückgelegtem Weg, Rotoren immer */
  const bildVon = e => { const k = ROTOR.has(e.typ) ? 1 + (Math.floor(uhr / 130) & 1) : e.weit ? PENDEL[Math.floor(e.weit * 5) & 3] : 0, n = `${e.typ}_${e.r}_${k}`; return k && Gang?.orte[n] ? [Gang, n] : [T, bildName(e.typ, e.r)]; };
  /** Laufende Kette: jeder dritte Punkt im dunklen Fahrwerk wird hell und wandert mit dem Weg */
  function kette(F, e, x, y, grenze) {
    const o = T.orte[bildName(e.typ, e.r)]; if (!o) return; const [sx, sy, w, h, ax, ay] = o, s = Math.floor(e.weit * 24), flach = e.r === 0 || e.r === 3;
    for (let j = h * .5 | 0; j < h; j++) for (let i = 0; i < w; i++) { const c = T.p[(sy + j) * T.w + sx + i]; if (!KETTENTEIL.has(c)) continue; const X = x - ax + i, Y = y - ay + j; if ((((flach || i & 1 ? i : j) + (e.r > 1 && e.r < 5 ? s : -s)) % 4 + 4) % 4 || tiefe[Y * KW + X] > grenze) continue; if (T.p[(sy + Math.min(h - 1, j + 1)) * T.w + sx + i] === c || c !== SCHWARZ) F.punkt(X, Y, NR.stahl[c === SCHWARZ ? 2 : 5]); }
  }

  // ---- Boden, Dinge, Bauten ----
  function legeBoden() {
    const flut = stand.geflutet && stand.flut, g = stand.gelaende.map((r, y) => { let s = [...r]; if (flut) s = s.map((c, x) => (stand.flut[y][x] === '#' ? '~' : c)); return s; });
    for (const b of stand.gebaeude) if (b.art === 'hafen') g[b.y][b.x] = 'N';
    const zeilen = g.map(z => z.join('')), q = stand.sprengkopf?.gezuendet ? stand.sprengkopf : null, art = zeilen.join() + (q ? `!${q.x},${q.y}` : '') + (stand.narben ?? []).map(f => `*${f.waffe},${f.x},${f.y}`).join(''); if (art === bodenArt) return; bodenArt = art;
    boden = maleBoden({ W, H, gelaende: zeilen, gruen, gebaeude: stand.gebaeude, sperren: stand.sperren ?? [], nullpunkt: q, flut: flut || null, narben: stand.narben ?? [] }); karteAlt = true;
  }
  const besetzt = () => { const s = new Set(); for (const e of einheiten.values()) if (!e.blass) { const f = feldVon(e.x, e.y); if (f) s.add(f[0] + ',' + f[1]); } for (const q of nebelBild?.spuren ?? []) s.add(q.x + ',' + q.y); return s; };
  const flagge = (F, x, y, reihe) => { F.kasten(x, y - 17, 1, 18, NR.stahl[7]); F.kasten(x + 1, y - 17, 9, 6, SCHWARZ); F.kasten(x + 1, y - 17, 8, 5, reihe[2]); F.kasten(x + 1, y - 17, 8, 1, reihe[3]); F.kasten(x + 1, y - 13, 8, 1, reihe[1]); };
  function randUm(F, x, y, farbe, schritt = 0, lagen = [RAND1]) { const [a, b] = mitte(x, y); for (const L of lagen) for (const [dx, dy] of L) if (!schritt || ((dx + dy) % schritt + schritt) % schritt < schritt / 2) F.punkt(a + dx, b + dy, farbe); }
  function faerbe(F, x, y, t) { const [a, b] = mitte(x, y); for (const [dy, von, bis] of SECHSECK) { let i = (b + dy) * F.w + a + von; for (let k = von; k <= bis; k++, i++) F.p[i] = t[F.p[i]]; } }
  function legeKarte() {
    karteAlt = false; markenAlt = true; legeBoden(); const F = karte, voll = besetzt(), z = stand; F.p.set(boden.p); tiefe.fill(-999);
    if (z.strahlung) z.strahlung.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') { faerbe(F, x, y, tonung('#b8c020', .16)); randUm(F, x, y, NR.gelb[1], 6); } }));
    if (z.flut && !z.geflutet) z.flut.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') randUm(F, x, y, NR.wasser[5], 4); }));
    const L = []; // alles Stehende, von hinten nach vorn
    for (const d of boden.dinge) if (!voll.has(d.vor) && (voll.has(d.feld) || voll.has(d.auch) ? !d.mitte : !d.nurBesetzt)) L.push([d.name, d.x, d.y + (d.hinten && voll.has(d.feld) ? -7 : 0), d.matt ? LUT.matt : null]);
    for (const g of z.gebaeude) {
      const [x, y] = mitte(g.x, g.y); if (g.art === 'damm') { if (!z.geflutet) for (const i of damm(g)) { const [a, b] = mitte(i, g.y); L.push(['damm_0', a, b - 9]); } continue; }
      const b = BAUBILD[g.art]; randUm(F, g.x, g.y, g.seite ? REIHE[g.seite][3] : NR.beton[4], 0, [RAND1]); randUm(F, g.x, g.y, g.seite ? REIHE[g.seite][1] : NR.beton[1], 0, [RAND2]);
      if (b) L.push([b[0], x + b[1], y + b[2] - (voll.has(g.x + ',' + g.y) ? 5 : 0)]); if (g.bau) L.push(['bau_0', x + 13, y + 12]); L.push([null, x - 19, y + 6, g.seite ? REIHE[g.seite] : NR.beton]);
    }
    for (const w of z.wracks) { const [x, y] = mitte(w.x, w.y); L.push([FLOTTE.has(w.typ) || '~M'.includes(z.gelaende[w.y][w.x]) ? 'schiffswrack_0' : 'wrack_0', x + (voll.has(w.x + ',' + w.y) ? 12 : 0), y + 5]); }
    for (const s of z.sperren ?? []) { const [x, y] = mitte(s.x, s.y); L.push(['sperre_0', x, y + 6]); }
    L.sort((a, b) => a[2] - b[2]);
    for (const [n, x, y] of L) if (n) F.setze(T, n, x, y, { koerper: false });
    for (const [n, x, y, r] of L) if (n) F.setze(T, n, x, y, { schatten: false, schreib: tiefe, grenze: y, lut: r ?? null }); else flagge(F, x, y, r);
    for (const s of z.minen ?? []) { const [x, y] = mitte(s.x, s.y); for (const [a, b] of [[-14, 5], [13, 6], [0, -11]]) F.stempel(x + a, y + b, ['.kkkk.', 'khmmdk', 'kmrrdk', 'kddddk', '.kkkk.'], { k: SCHWARZ, h: NR.stahl[6], m: NR.stahl[4], d: NR.stahl[2], r: NR.rot[3] }); }
    if (z.ziel?.art === 'erreichen') { for (const [a, b] of [[z.ziel.x, z.ziel.y], ...(z.ziel.anzahl ? nachbarn(z.ziel.x, z.ziel.y) : [])]) if (drin(a, b)) randUm(F, a, b, NR.gelb[1], a === z.ziel.x && b === z.ziel.y ? 0 : 6, a === z.ziel.x && b === z.ziel.y ? [RAND1, RAND2] : [RAND1]); }
    if (z.fund && !z.fund.gesichert) randUm(F, z.fund.x, z.fund.y, NR.wasser[6], 4, [RAND1, RAND2]);
    const k = z.sprengkopf; if (k && !k.gezuendet && (k.traeger === null || k.verborgen) && !(k.verborgen && k.weg) && k.x != null) { const [x, y] = mitte(k.x, k.y); F.setze(T, 'sprengkopf', x, y - 1, k.verborgen ? { lut: LUT.geist, punkte: 2 } : { schreib: tiefe, grenze: y - 1 }); }
    legeNebel(); const N = LUT.nebel, M = LUT.matt, D = N.map(c => N[c]); for (let i = 0; i < schleier.length; i++) { const k = schleier[i]; if (k) F.p[i] = (k === 1 ? M : k === 2 ? N : D)[F.p[i]]; }
    // Rahmen um das Spielfeld
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!x || !y || x === W - 1 || y === H - 1) { const [a, b] = mitte(x, y); for (let i = 0; i < RAND1.length; i++) { const [p, q] = NACHBARN[y & 1][KANTE1[i]]; if (!drin(x + p, y + q)) F.punkt(a + RAND1[i][0], b + RAND1[i][1], SCHWARZ); } }
  }
  /** Nebel als Stufe je Punkt: 0 frei, 1 halb, 2 Nebel, 3 jenseits des Spielfelds. Der Rand läuft gerastert aus, gerechnet wird nur bei neuer Sicht. */
  let schleier = null, nebelArt = null;
  function legeNebel() {
    const dunkel = new Set((nebelBild?.felder ?? []).map(f => f.x + ',' + f.y)), art = [...dunkel].join(';'); if (art === nebelArt) return; nebelArt = art; schleier = new Uint8Array(KW * KH).fill(3); const K = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [a, b] = mitte(x, y), d = dunkel.has(x + ',' + y); for (const [dy, von, bis] of SECHSECK) schleier.fill(d ? 2 : 0, (b + dy) * KW + a + von, (b + dy) * KW + a + bis + 1); if (d) NACHBARN[y & 1].forEach(([p, q], s) => { if (drin(x + p, y + q) && !dunkel.has((x + p) + ',' + (y + q))) K.push([x, y, x + p, y + q, s]); }); }
    if (!K.length) return; const nah = new Set(K.flatMap(([x, y, p, q]) => [x + ',' + y, p + ',' + q])), weich = new Map();
    for (const k of nah) { // Abstand zur Grenze über die sechs Nachbarn: je weiter weg, desto seltener wechselt ein Punkt
      const [x, y] = k.split(',').map(Number), [a, b] = mitte(x, y), d = dunkel.has(k), seiten = NACHBARN[y & 1].flatMap(([p, q], s) => (drin(x + p, y + q) && dunkel.has((x + p) + ',' + (y + q)) !== d ? [RICHTUNG[s]] : []));
      for (const [dy, von, bis] of SECHSECK) for (let dx = von; dx <= bis; dx++) { let m = 99; for (const [u, v] of seiten) { const l = Math.hypot(u, v * 1.4846); m = Math.min(m, l / 2 - (dx * u + dy * v * 2.204) / l); } if (m < 15) { const r = BAYER[(b + dy & 3) * 4 + (a + dx & 3)]; weich.set((b + dy) * KW + a + dx, d ? (r > m / 11 ? 1 : 2) : r > m / 15 + .12 ? 1 : 0); } }
    }
    for (const [i, v] of weich) schleier[i] = v;
  }
  const FLOTTE = new Set(['traeger', 'zerstoerer', 'landungsboot', 'schwarmtraeger', 'kreuzer', 'ponton', 'kanonenboot', 'uboot', 'schwimmdrohne', 'tauchdrohne']);
  const damm = d => { let a = d.x, b = d.x; const E0 = x => zustand.gelaende[d.y][x] === 'E'; while (a > 0 && E0(a - 1)) a--; while (b < W - 1 && E0(b + 1)) b++; a = Math.max(a, 3); b = Math.min(b, 8); return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i); };

  // ---- Marken: Reichweiten, Ziele, Auswahl ----
  const farbnummer = new Map(), nummer = f => { if (!farbnummer.has(f)) farbnummer.set(f, hell(naechste([1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16))))); return farbnummer.get(f); };
  function legeMarken() {
    markenAlt = false; marken.p.set(karte.p);
    for (const { felder, farbe, staerke = .3, rand = .95 } of gruppen) {
      const da = new Set(felder.map(f => f.x + ',' + f.y)), n = nummer(farbe), einzeln = felder.length === 1, t = tonung(farbe, Math.min(.42, staerke * .7)); if (farbe[1] === 'f') NR.wasser.forEach((c, i) => { t[c] = NR.wasser[Math.min(6, i + 1)]; }); // warme Töne machten Wasser grau
      if (!einzeln) for (const f of felder) if (drin(f.x, f.y)) faerbe(marken, f.x, f.y, t); // einzelne Felder tragen nur den Rahmen
      for (const f of felder) if (drin(f.x, f.y)) { const [a, b] = mitte(f.x, f.y); for (const [L, K] of [[RAND1, KANTE1], [RAND2, KANTE2]]) L.forEach(([dx, dy], i) => { const [p, q] = NACHBARN[f.y & 1][K[i]], aussen = !da.has((f.x + p) + ',' + (f.y + q)); if (einzeln || aussen ? rand > .5 || (dx + dy) & 1 : L === RAND1 && ((dx + dy) % 4 + 4) % 4 < 2) marken.punkt(a + dx, b + dy, n); }); if (einzeln && staerke >= .3) for (const [dx, dy] of RAND3) marken.punkt(a + dx, b + dy, SCHWARZ); }
    }
  }
  function malePfeile(F) {
    for (const { punkte, farbe, hoch } of linien) {
      const n = nummer(farbe), P = punkte.map(p => mitte(...p)); let s = -Math.floor(uhr / 90) % 8;
      for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b), von = i ? 0 : hoch ? 12 : 8, bis = i === P.length - 2 ? l - (hoch ? 12 : 6) : l; for (let t = von; t < bis; t += 1) if (((s++ % 8) + 8) % 8 < 5) { const x = Math.round(a + (c - a) * t / l), y = Math.round(b + (d - b) * t / l) - (hoch ? 3 : 0); F.kasten(x - 1, y - 1, 4, 4, SCHWARZ); } s = -Math.floor(uhr / 90) % 8; for (let t = von; t < bis; t += 1) if (((s++ % 8) + 8) % 8 < 5) { const x = Math.round(a + (c - a) * t / l), y = Math.round(b + (d - b) * t / l) - (hoch ? 3 : 0); F.kasten(x, y, 2, 2, n); } }
      const [a, b] = P.at(-2), [c, d] = P.at(-1), l = Math.hypot(c - a, d - b), ux = (c - a) / l, uy = (d - b) / l, sx = c - ux * (hoch ? 8 : 2), sy = d - uy * (hoch ? 8 : 2) - (hoch ? 3 : 0);
      for (const [r, f] of [[8, SCHWARZ], [6, n]]) for (let i = 0; i < r + (f === n ? 0 : 1); i++) for (let k = -i * .62; k <= i * .62; k += .5) F.punkt(Math.round(sx + ux * (r / 2 - i) - uy * k), Math.round(sy + uy * (r / 2 - i) + ux * k), f);
    }
    for (const g of gruppen) if (g.staerke >= .5 && g.farbe !== '#ffc25a' && g.felder.length < 12) for (const f of g.felder) kreuz(F, f.x, f.y, nummer(g.farbe));
  }
  const kreuz = (F, x, y, n) => { const [a, b] = mitte(x, y), r = 17 + (Math.floor(uhr / 300) & 1); for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const [f, d] of [[SCHWARZ, 1], [n, 0]]) { F.kasten(a + p * r - (p > 0 ? 6 : 0) + d, b + q * (r - 4) + d, 7, 1, f); F.kasten(a + p * r + d, b + q * (r - 4) - (q > 0 ? 5 : 0) + d, 1, 6, f); } };

  // ---- Blick: Ausschnitt und ganzzahlige Vergrößerung ----
  let dpr = 1, z = 2, vx = KW / 2, vy = KH / 2, ziel = null, breit = 0, hoch = 0, frei = { l: 0, o: 0, r: 0, u: 0 }, folgt = true;
  const F = new Flaeche(1, 1); let bild = null, bits = null; const g = canvas.getContext('2d', { alpha: false });
  const handy = () => dpr >= 1.5 && Math.min(breit, hoch) <= 600, gut = () => (handy() ? handystufe(dpr) + 1 : Math.max(1, dpr >= 2 ? Math.round(dpr * 1.34) : breit >= 1500 ? 3 : 2)), passt = () => Math.max(1, Math.floor(Math.min((breit - frei.l - frei.r) * dpr / ((W + .7) * B), (hoch - frei.o - frei.u) * dpr / (H * RH + 24)))), kleinst = () => Math.max(1, Math.min(passt(), gut() - 1)), groesst = () => gut() * 2 + 1;
  const raenderNeu = () => { const r = raender(); frei = { l: 0, r: 0, o: Math.max(0, r.oben - rahmenOben()), u: pult.breit() ? 0 : r.unten }; };
  const rahmenOben = () => (pult.breit() ? eltern.getBoundingClientRect().top : 0);
  /** Hält den Ausschnitt auf der Karte; ist sie kleiner als das Fenster, steht sie in der Mitte. */
  function halteDrin(p = null) {
    const k = dpr / z, bw = (breit - frei.l - frei.r) * k, bh = (hoch - frei.o - frei.u) * k, dx = (frei.l - frei.r) / 2 * k, dy = (frei.o - frei.u) / 2 * k, x0 = RAND * B - 8, x1 = KW - RAND * B - 16, y0 = RAND * RH - 6, y1 = KH - RAND * RH + 8;
    const eng = ([x, y]) => [x1 - x0 <= bw ? (x0 + x1) / 2 - dx : cl(x, x0 + bw / 2 - dx, x1 - bw / 2 - dx), y1 - y0 <= bh ? (y0 + y1) / 2 - dy : cl(y, y0 + bh / 2 - dy, y1 - bh / 2 - dy)];
    if (p) return eng(p); [vx, vy] = eng([vx, vy]); if (ziel) ziel = eng(ziel);
  }
  const punktVon = (px, py) => { const b = eltern.getBoundingClientRect(); return [vx + ((px - b.left) - breit / 2) * dpr / z, vy + ((py - b.top) - hoch / 2) * dpr / z]; };
  const feldVon = (x, y) => { let best = null, d = 1e9; const r0 = Math.round((y - 19) / RH) - RAND; for (let r = r0 - 1; r <= r0 + 1; r++) { const c0 = Math.round((x - 24 - (r & 1) * 24) / B) - RAND; for (let c = c0 - 1; c <= c0 + 1; c++) { const [a, b] = mitte(c, r), e = (x - a) ** 2 + ((y - b) * 1.4846) ** 2; if (e < d) { d = e; best = [c, r]; } } } return best && drin(...best) ? best : null; };
  function stufe(n, um = null) { n = cl(Math.round(n), kleinst(), groesst()); if (n === z) return; const p = um && punktVon(...um); z = n; if (p) { const q = punktVon(...um); vx += p[0] - q[0]; vy += p[1] - q[1]; } masse(); halteDrin(); }
  function masse() {
    const w = Math.ceil(breit * dpr / z) + 2, h = Math.ceil(hoch * dpr / z) + 2; if (w === F.w && h === F.h && canvas.width === w) { bildAlt = true; return; }
    F.w = w; F.h = h; F.p = new Uint8Array(w * h); canvas.width = w; canvas.height = h; bild = g.createImageData(w, h); bits = new Uint32Array(bild.data.buffer); Object.assign(canvas.style, { width: `${w * z / dpr}px`, height: `${h * z / dpr}px`, imageRendering: 'pixelated', position: 'absolute', left: 0, top: 0 }); bildAlt = true;
  }
  const groesse = () => { const b = eltern.getBoundingClientRect(); breit = b.width || 1; hoch = b.height || 1; dpr = devicePixelRatio || 1; raenderNeu(); z = cl(z, 1, groesst()); masse(); halteDrin(); };
  const uebersicht = () => {
    raenderNeu(); z = cl(Math.max(passt(), handy() ? handystufe(dpr) : dpr >= 2 ? Math.round(dpr) : 2), 1, groesst()); masse(); folgt = true;
    mitteEigene(); bildAlt = true;
  };
  /** Passt nicht alles ins Bild, zählt die Gegend der eigenen Einheiten */
  const mitteEigene = () => {
    const E = [...einheiten.values()].filter(e => e.u.seite === ziehende(stand)), m = i => E.reduce((s, e) => s + (i ? e.y : e.x), 0) / E.length; ziel = null; [vx, vy] = halteDrin(E.length ? [m(0), m(1)] : [KW / 2, KH / 2]); bildAlt = true;
  };
  const blicke = (x, y) => { folgt = false; raenderNeu(); ziel = halteDrin(mitte(x, y)); };
  const nah = () => { if (z < gut()) { z = gut(); masse(); halteDrin(); } };

  // ---- Finger und Maus ----
  const ps = new Map(); let tipp = null, zwei = null, aufTipp = null;
  canvas.addEventListener('pointerdown', e => { ps.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); zwei = null; tipp = ps.size === 1 ? [e.clientX, e.clientY, performance.now()] : null; });
  canvas.addEventListener('pointermove', e => {
    const o = ps.get(e.pointerId); if (!o) return; if (tipp && Math.hypot(e.clientX - tipp[0], e.clientY - tipp[1]) > 9) tipp = null; if (!tipp) { ziel = null; folgt = false; }
    const dx = e.clientX - o[0], dy = e.clientY - o[1]; ps.set(e.pointerId, [e.clientX, e.clientY]);
    if (ps.size === 1 && !tipp) { raenderNeu(); vx -= dx * dpr / z; vy -= dy * dpr / z; halteDrin(); bildAlt = true; }
    if (ps.size === 2) { const [a, b] = [...ps.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zwei ??= { d, z, m }; vx -= (m[0] - zwei.m[0]) * dpr / z; vy -= (m[1] - zwei.m[1]) * dpr / z; zwei.m = m; raenderNeu(); stufe(zwei.z * d / zwei.d, m); halteDrin(); bildAlt = true; }
  });
  const los = e => { ps.delete(e.pointerId); zwei = null; if (e.type === 'pointerup' && tipp && performance.now() - tipp[2] < 600) aufTipp?.(feldVon(...punktVon(e.clientX, e.clientY))); tipp = null; };
  canvas.addEventListener('pointerup', los); canvas.addEventListener('pointercancel', los);
  canvas.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // sonst träfe der nachgereichte Klick einen Knopf im frisch geöffneten Blatt
  let rad = 0; canvas.addEventListener('wheel', e => { e.preventDefault(); rad += e.deltaY; if (Math.abs(rad) > 60) { raenderNeu(); ziel = null; folgt = false; stufe(z - Math.sign(rad), [e.clientX, e.clientY]); rad = 0; } }, { passive: false });

  // ---- Farbtafel ----
  const pal = new Uint32Array(256).fill(0xff000000); let n = 0, nt = 0, glanz = 0;
  function palette() {
    const rgb = ([r, a, b]) => (255 << 24 | b << 16 | a << 8 | r) >>> 0, k = 1 - n, m = c => [c[0] * (k + n * .46), c[1] * (k + n * .56), Math.min(255, c[2] * (k + n * .84) + n * 6)].map(v => fuerRaster(v) | 0);
    FARBEN.forEach((c, i) => { pal[i] = rgb(m(c)); pal[i + 128] = rgb(c); }); const w = RAMPEN.wasser; GLANZ.forEach((q, i) => { pal[q] = rgb(m([w[5], w[3], w[2], w[4]][(i + glanz) % 4])); });
  }

  // ---- Einheiten und Schilder ----
  let uhr = 0; const wirkungen = new Set();
  function maleEinheit(F, e) {
    const auf = e.flug ? e.flug + (Math.sin(uhr / 420 + e.x) > 0 ? 1 : 0) : 0, x = Math.round(e.x + e.vx), y = Math.round(e.y + e.vy) + 7, [A, name] = bildVon(e), farbe = lack(e.u), m = { tiefe, tw: KW, grenze: y + 7 };
    const l = LACK_RING[lager(e.u)] ?? NR.beton; if (!e.blass) for (let i = 0; i < 40; i++) { const w = i / 40 * 6.2832, a = Math.round(Math.cos(w) * 19), b = Math.round(Math.sin(w) * 11); if (i % 4 < 3) F.punkt(x + a, y - 4 + b, (e.matt ? l[1] : l[3])); }
    const stand = PFLANZEN.has(e.typ) ? GRUND_P : GRUND; if (!e.blass && !e.flug && boden?.klasse[Math.round(e.y) * KW + Math.round(e.x)] !== 5) for (let b = -10; b <= 10; b++) { const r = Math.floor(18 * Math.sqrt(1 - (b / 10.5) ** 2)), Y = y - 4 + b - F.oy; if (Y >= 0 && Y < F.h) for (let a = -r; a <= r; a++) { const X = x + a - F.ox; if (X >= 0 && X < F.w && (Math.abs(a) < r - 3 || a + b & 1)) { const i = Y * F.w + X; F.p[i] = stand[F.p[i]]; } } }
    if (e.blass > .3) m.punkte = 2; if (e.blass > .7) m.punkte = 0, m.koerper = false; if (e.flug && !e.blass) F.setze(T, bildName(e.typ, e.r) + 's', x, y);
    if (e.tief) { m.lut = tonung('#1c3a50', .45); m.schatten = false; const h = A.orte[name][5]; F.setze(A, name, x, y + 3, { ...m, lack: farbe, bis: h + 1 }); F.linie(x - 13, y + 1, x + 13, y + 1, (a, b, i) => { if ((i + Math.floor(uhr / 250)) % 5 < 3) F.punkt(a, b + (i % 7 < 3 ? 1 : 0), NR.wasser[5]); }); }
    else { const wipp = e.weit && !e.flug && A === T ? Math.floor(e.weit * 6) & 1 : 0; F.setze(A, name, x, y - auf - wipp, { ...m, lack: farbe, lut: e.matt ? LUT.matt : null }); if (e.weit && KETTE.has(e.typ)) kette(F, e, x, y - wipp, m.grenze); }
    if (e.traegtKopf) F.setze(T, 'sprengkopf', x, y - auf - 9, { schatten: false });
  }
  const brand = new Map(); // Feld und Zeit, bis zu der ein frisches Wrack noch brennt
  /** Wracks auf sichtbaren Feldern qualmen, frische brennen */
  function maleQualm(F) {
    for (const w of stand.wracks ?? []) {
      const [x, y] = mitte(w.x, w.y); if (x < F.ox - 30 || y < F.oy - 10 || x > F.ox + F.w + 30 || y > F.oy + F.h + 40 || schleier?.[y * KW + x]) continue; const k = w.x * 7 + w.y * 3, frisch = (brand.get(w.x + ',' + w.y) ?? 0) > uhr;
      if (frisch) for (let i = 0; i < 2; i++) feuer(F, x - 4 + i * 8, y - 3 - i * 2, 5 + Math.sin(uhr / 70 + i * 2), .2, k + i + Math.floor(uhr / 110)); if (nass(w.x, w.y)) continue;
      for (let i = 0; i < (frisch ? 4 : 2); i++) { const t = (uhr / (frisch ? 1700 : 2600) + i / (frisch ? 4 : 2) + k * .13) % 1; rauch(F, x + t * 9, y - 6 - t * 24, (frisch ? 4 : 2.5) + t * 4, .3 + t * .6, undefined, k + i); }
    }
  }
  const LACK_RING = { A: NR.blau, B: NR.rot, F: NR.freund };
  const WINKEL = (F, x, y, r, s) => { const c = hell(NR.gelb[1]); if (r > 3) return F.text(x + 2 * s, y - 2 * s, '★', c, { s }); for (let i = 0; i < r; i++) for (const [a, b] of [[0, 2], [1, 1], [2, 0], [3, 1], [4, 2]]) { F.kasten(x + a * s, y + (b + i * 2) * s, s, 2 * s, SCHWARZ); F.kasten(x + a * s, y + (b + i * 2) * s, s, s, c); } };
  /** Schild unter der Einheit: Lebenspunkte als Zahl und Balken, daneben Rang und Befehl */
  function schildMass(e) {
    const s = cl(Math.round(11 * dpr / (5 * z)), 1, 2), y = Math.round(e.y) + 13, lp = Math.max(0, Math.round(e.lp)), voll = lp > 99, zi = voll ? 0 : String(lp).length * 4 * s, bw = voll ? 20 : 12, w = zi + bw + 3 * s + 1, l = Math.round(e.x) - (w >> 1), h = voll ? 5 : 7 * s; // Die Zahl steht nur bei angeschlagenen Einheiten: Ein voller Balken braucht keine
    const li = e.rang ? 7 * s : 0, re = e.zeichen ? 7 * s + 1 : 0; return { s, y, lp, voll, zi, bw, w, l, h, kasten: [l - 1 - li, y - 1 - (e.rang > 2 ? 2 : 0), w + 2 + li + re, Math.max(h, li, re) + 2 + (e.rang > 2 ? 2 : 0)] };
  }
  function maleSchild(F, e) {
    if (e.blass) return; const { s, y, lp, voll, zi, bw, w, l, h } = schildMass(e), R = LACK_RING[lager(e.u)] ?? NR.beton;
    F.kasten(l - 1, y - 1, w + 2, h + 2, SCHWARZ); F.kasten(l, y, w, h, e.matt ? NR.stahl[1] : hell(NR.stahl[1])); if (!voll) zahl(F, l + s, y + s, lp, hell(lp < 35 ? NR.rot[4] : e.matt ? NR.stahl[6] : NR.hell[0]), s);
    const q = l + zi + s + 1, v = Math.max(lp ? 1 : 0, Math.round(bw * lp / 100)), o = voll ? y + 1 : y + 2 * s - 1, d = voll ? 3 : 3 * s + 1; F.kasten(q, o, bw, d, NR.stahl[0]); F.kasten(q, o, v, d, hell(R[2])); F.kasten(q, o, v, s, hell(R[3]));
    if (e.rang) WINKEL(F, l - 7 * s, y + (e.rang > 2 ? -2 : 0), e.rang, s);
    if (e.zeichen) { const c = { '✓': NR.gras[6], '!': NR.gelb[1], '➤': NR.rot[3], '✕': NR.stahl[6], '◉': NR.gelb[1], '≈': NR.wasser[5], '+': NR.hell[0] }[e.zeichen] ?? NR.hell[0], a = l + w + 1; F.kasten(a, y - 1, 7 * s, 7 * s + 2, SCHWARZ); F.text(a + 3 * s, y, e.zeichen, hell(c), { s, umriss: null }); }
  }
  /** Kleine Tafel mit Text, etwa der Buchstabe am Gebäude */
  function tafelchen(F, x, y, t, grund, schrift = hell(NR.hell[0]), belegt = null) { const s = cl(Math.round(10 * dpr / (7 * z)), 1, 2), f = new Flaeche(1, 1), b = f.text(-999, -999, t, 0, { s, umriss: null }) + 4 * s; x = Math.round(x - b / 2); if (belegt) { const k = [x - 1, y - 1, b + 2, 9 * s + 2]; [k[0], k[1]] = platz(k, belegt); belegt.push(k); x = k[0] + 1; y = k[1] + 1; } F.kasten(x - 1, y - 1, b + 2, 9 * s + 2, SCHWARZ); F.kasten(x, y, b, 9 * s, grund); F.kasten(x, y, b, 1, grund + 1); F.text(x + 2 * s, y + s, t, schrift, { s, umriss: null, links: true }); }
  function maleSchilder(F) {
    const belegt = [...einheiten.values()].filter(e => !e.blass && !e.weit).map(e => schildMass(e).kasten), tafel = (x, y, t, grund, schrift) => tafelchen(F, x, y, t, grund, schrift, belegt); // Fahrende zählen nicht, sonst zappeln die Tafeln am Weg
    for (const g of stand.gebaeude) { if (g.art === 'damm' && stand.geflutet) continue; const [x, y] = mitte(g.x, g.y); tafel(x, y - 25, BAUZEICHEN[g.art] ?? '?', g.seite ? hell(REIHE[g.seite][1]) : hell(NR.stahl[2])); if (g.bau) tafel(x, y - 33, g.bau.fertig > stand.runde ? tx`Bau ${g.bau.fertig - stand.runde} R` : tx('Bau fertig'), hell(NR.erde[1]), hell(NR.gelb[1])); }
    const q = stand.ziel; if (q?.art === 'erreichen') { const [x, y] = mitte(q.x, q.y); tafel(x, y - 22, '★', hell(NR.erde[1]), hell(NR.gelb[1])); }
    if (stand.fund && !stand.fund.gesichert) { const [x, y] = mitte(stand.fund.x, stand.fund.y); tafel(x, y - 22, '?', hell(NR.wasser[2])); }
    const k = stand.sprengkopf; if (k && !k.gezuendet && !(k.verborgen && k.weg) && k.x != null) { const t = !k.verborgen && k.traeger !== null ? einheiten.get(k.traeger) : null, s = k.rest !== null && k.rest !== undefined ? tx`Zünder ${k.rest}` : k.verborgen ? tx('Zuletzt hier') : k.stand > 0 ? tx('Halb scharf') : t ? '' : tx('Sprengkopf'), [x, y] = t ? [t.x, t.y] : mitte(k.x, k.y); if (s) tafel(x, y - 32, s, hell(NR.erde[1]), hell(NR.gelb[1])); }
  }
  function maleGeister(F) { for (const q of nebelBild?.spuren ?? []) { const [x, y] = mitte(q.x, q.y); F.setze(T, bildName(q.typ, q.seite === 'A' ? 1 : 4), x, y + 7 - (FLUG[q.typ] ?? 0), { lut: LUT.geist, schatten: false }); for (const [dx, dy] of RAND2) if ((dx + dy) & 1) F.punkt(x + dx, y + dy, hell(NR.stahl[5])); tafelchen(F, x + 15, y - 14, '?', hell(NR.stahl[2])); } }

  /** Neben einer kleinen Karte liegt das Blech des Pults, mit einer Kante um die Karte */
  let blechTafel = null; function tisch(P, i, Y) {
    if (!blechTafel) { blechTafel = new Flaeche(96, 96); blech(blechTafel, 0, 0, 96, 96, 7); blechTafel.p = blechTafel.p.map(c => LUT.matt[c]); } const v = Y < 0 ? -Y : Y >= KH ? Y - KH + 1 : 0, R = [SCHWARZ, SCHWARZ, NR.stahl[2], NR.stahl[5], NR.stahl[3], NR.beton[0]];
    for (let x = 0; x < F.w; x++) { const X = x + F.ox, u = X < 0 ? -X : X >= KW ? X - KW + 1 : 0, d = Math.max(u, v); if (d) P[i + x] = R[d - 1] ?? blechTafel.p[((Y % 96 + 96) % 96) * 96 + (X % 96 + 96) % 96]; }
  }
  function male() {
    if (karteAlt) legeKarte(); if (markenAlt) legeMarken();
    const x0 = vx - breit * dpr / z / 2, y0 = vy - hoch * dpr / z / 2; F.ox = Math.floor(x0); F.oy = Math.floor(y0); canvas.style.transform = `translate(${-Math.round((x0 - F.ox) * z) / dpr}px,${-Math.round((y0 - F.oy) * z) / dpr}px)`;
    const P = F.p, Q = marken.p; for (let y = 0; y < F.h; y++) { const Y = y + F.oy, i = y * F.w, a = Math.max(0, -F.ox), b = Math.min(F.w, KW - F.ox); if (Y >= 0 && Y < KH && b > a) P.set(Q.subarray(Y * KW + F.ox + a, Y * KW + F.ox + b), i + a); if (a > 0 || b < F.w || Y < 0 || Y >= KH) tisch(P, i, Y); }
    maleGeister(F); maleQualm(F); const E = [...einheiten.values()].sort((a, b) => (a.flug ? 1e4 : 0) + a.y - (b.flug ? 1e4 : 0) - b.y); for (const e of E) maleEinheit(F, e);
    malePfeile(F); maleSchilder(F); for (const e of E) maleSchild(F, e); for (const w of wirkungen) w(F);
    for (let i = 0; i < P.length; i++) bits[i] = pal[P[i]]; g.putImageData(bild, 0, 0);
  }

  // ---- Bild für Bild ----
  let lt = 0, fc = 0, ft = 0, bps = 0, steht = false, tot = false, takt = 0, rotorTakt = 0, tempo = 1, abbruch = false, last = 0; const laufend = new Set();
  function schritt(ms) {
    if (tot) return; requestAnimationFrame(schritt); const d = Math.min(100, ms - lt); lt = ms; uhr += d; fc++; if (ms - ft > 1000) { bps = Math.round(fc * 1000 / (ms - ft)); fc = 0; ft = ms; }
    for (const l of [...laufend]) { l.t = abbruch ? 1 : Math.min(1, l.t + d * tempo / l.ms); l.f(l.t); bildAlt = true; if (l.t >= 1) { laufend.delete(l); l.r(); } }
    if (n !== nt) { n = nt > n ? Math.min(1, n + d / 1500) : Math.max(0, n - d / 1500); palette(); bildAlt = true; }
    if (ziel) { const k = Math.min(1, d * .007); vx += (ziel[0] - vx) * k; vy += (ziel[1] - vy) * k; if (Math.hypot(ziel[0] - vx, ziel[1] - vy) < .6) { [vx, vy] = ziel; ziel = null; } bildAlt = true; }
    const tk = Math.floor(uhr / 260); if (tk !== takt) { takt = tk; if (folgt && !ps.size) { const u = frei.u, o = frei.o; raenderNeu(); if (frei.u > u || frei.o > o) mitteEigene(); } // Leisten öffnen sich erst nach der Übersicht
      if (boden?.wasser) { glanz = tk % 4; palette(); bildAlt = true; } if (linien.length || gruppen.length || [...einheiten.values()].some(e => e.flug || e.tief)) bildAlt = true; }
    const rt = Math.floor(uhr / 130); if (rt !== rotorTakt) { rotorTakt = rt; if (stand.wracks?.length || (Gang && [...einheiten.values()].some(e => ROTOR.has(e.typ)))) bildAlt = true; }
    if (steht || !T || !bildAlt) return; bildAlt = false; const t0 = performance.now(); if (duell.an) { duell.male(uhr); last = last * .9 + (performance.now() - t0) * .1; return; } male(); last = last * .9 + (performance.now() - t0) * .1; pult.zeichne({ vx, vy, w: breit * dpr / z, h: hoch * dpr / z });
  }

  // ---- Schnittstelle ----
  function nebel(b) { nebelBild = b; karteAlt = bildAlt = true; pult.neu(); }
  function uebernimm(e, u, q = {}) { e.u = u; e.lp = u.lp; e.rang = u.rang ?? rang(u); Object.assign(e, q); }
  function zeige(zu, { zeichen = {}, matt = new Set() } = {}) {
    stand = { ...zu, gebaeude: zu.gebaeude.map(g => ({ ...g })) }; const da = new Set(), voll = new Set(zu.einheiten.filter(u => u.in !== null).map(u => u.in));
    for (const u of zu.einheiten) {
      if (u.in !== null) continue; da.add(u.id); const e = einheiten.get(u.id) ?? neu(u); [e.x, e.y] = mitte(u.x, u.y); e.vx = e.vy = e.blass = 0; const tief = getaucht(zu, u); if (tief && e.tief === false) ton('tauchen', 1); // nach einem Schuss geht es wieder hinab
      uebernimm(e, u, { tief, zeichen: zeichen[u.id] ?? (voll.has(u.id) ? '+' : tief ? '≈' : undefined), matt: matt.has(u.id), traegtKopf: traegt(zu.sprengkopf, u.id) });
    }
    for (const id of [...einheiten.keys()]) if (!da.has(id)) einheiten.delete(id); karteAlt = bildAlt = true; pult.neu();
  }
  const traegt = (k, id) => !!k && !k.verborgen && !k.gezuendet && k.traeger === id;
  function markiere(gr = [], li = []) { gruppen = gr; linien = li; markenAlt = bildAlt = true; const w = gr.find(q => q.felder.length === 1), f = w?.felder[0]; pult.waehle(f ? [...einheiten.values()].find(e => e.u.x === f.x && e.u.y === f.y) ?? null : null); }

  // ---- Ablauf der Ereignisse ----
  const dauer = (ms, f = () => {}) => new Promise(r => { if (abbruch || steht && document.hidden) { f(1); return r(); } laufend.add({ t: 0, ms, f, r }); });
  /** Eine Wirkung über ms Millisekunden: tu(F, t) malt */
  const wirke = async (ms, tu) => { let t = 0; const w = q => tu(q, t); wirkungen.add(w); await dauer(ms, v => { t = v; }); wirkungen.delete(w); };
  const text = (x, y, s, farbe, gr = 1) => { const [a, b] = mitte(x, y), n = nummer(farbe), gross = Math.max(1, Math.round((gr > 1.2 ? 24 : 18) * dpr / (7 * z))), lang = new Flaeche(1, 1).text(-999, -999, s, 0, { umriss: null }); return wirke(950, (q, t) => {
    if (t >= .8 && !(Math.floor(t * 40) & 1)) return;
    let k = gross; while (k > 1 && lang * k + 8 > q.w) k--; // lange Texte so klein, dass sie ganz ins Bild passen, und so weit vom Rand weg, wie sie breit sind
    const r = Math.min(q.w / 2, lang * k / 2 + 4); q.text(Math.round(cl(a, q.ox + r, q.ox + q.w - r)), Math.round(b - 26 - 14 * Math.min(1, t * 1.6)) - 7 * k, s, n, { s: k });
  }); };
  let keim = 1; const wolke = (x, y, r, ms, farben, steig = 10) => { const k = keim++; return wirke(ms, (q, t) => (farben || t > .12) && rauch(q, x + t * 4, y - t * steig, r * (.5 + t * .6), t, farben, k)); };
  const knall = (x, y, r, ms = 420) => { const k = keim++; wirke(ms, (q, t) => feuer(q, x, y, r, t, k)); }, schrott = (x, y, m = 16) => { const k = keim++; wirke(800, (q, t) => truemmer(q, x, y, t, k, m)); };
  const schlag = macheSchlag({ dauer, wirke, ton, knall, schrott, wolke });
  const spritzer = (x, y) => { for (let i = 0; i < 4; i++) wolke(x + (i - 1.5) * 4, y - i * 3, 7 - i, 700 + i * 90, WEISS, 14); };
  const nass = (x, y) => '~M'.includes(stand.gelaende[y]?.[x] ?? 'E');

  async function kampf(e, b, waffe, getroffen, laut, aufschlag) {
    const L = Math.hypot(b.x - e.x, b.y - e.y) || 1; ziel = halteDrin([(e.x + b.x) / 2, (e.y + b.y) / 2]); nah(); if (L * z / dpr > Math.min(breit, hoch) * .8) { z = Math.max(kleinst(), z - 1); masse(); } richte(e, b.x - e.x, b.y - e.y);
    const zeig = wirke(620, q => { for (const [w, f] of [[e, '#ffe08a'], [b, '#ff6a4a']]) { const l = feldVon(w.x, w.y); if (l) kreuz(q, l[0], l[1], nummer(f)); } }); await zeig; ton('schuss', laut);
    const x0 = e.x, y0 = e.y - 2 - e.flug, x1 = b.x, y1 = b.y - 2 - b.flug, dx = (x1 - x0) / L, dy = (y1 - y0) / L, bogen = waffe === 'rakete' || waffe === 'sporen' ? L * .22 + 8 : 0, torpedo = waffe === 'torpedo', zahlS = waffe === 'mg' ? 6 : torpedo ? 2 : waffe === 'dorn' || bogen ? 3 : 1, flug = bogen ? 380 + L * 2.2 : torpedo ? 480 + L * 5 : waffe === 'strahl' ? 160 : 120 + L * 1.4;
    const stoss = waffe === 'mg' ? 1 : waffe === 'strahl' ? 2 : 5; dauer(380, t => { const r = stoss * (t < .15 ? t / .15 : (1 - (t - .15) / .85) ** 2); e.vx = -dx * r; e.vy = -dy * r; });
    const schuss = async i => {
      await dauer(1 + i * (bogen ? 130 : torpedo ? 220 : 85)); const sx = x0 + dx * 17, sy = y0 + dy * 15, s = waffe === 'mg' ? (i % 3 - 1) * 3 : bogen ? (i - 1) * 5 : 0; if (waffe !== 'dorn' && waffe !== 'sporen' && !torpedo) { wirke(waffe === 'mg' ? 70 : 150, q => blitz(q, sx, sy, dx, dy, waffe === 'mg' ? 3 : 6)); if (waffe !== 'mg' && waffe !== 'strahl') wolke(sx, sy, 6, 700, HELLRAUCH, 8); }
      const ort = t => [sx + (x1 + s - sx) * t, sy + (y1 + s / 2 - sy) * t - Math.sin(t * Math.PI) * bogen]; let puff = 0;
      if (waffe === 'strahl') await wirke(flug * 1.6, (q, t) => { q.linie(Math.round(sx), Math.round(sy), Math.round(x1), Math.round(y1), (a, c) => { q.kasten(a - 1, c - 1, 3, 3, hell(NR.rot[t < .5 ? 3 : 1])); }); q.linie(Math.round(sx), Math.round(sy), Math.round(x1), Math.round(y1), (a, c) => q.punkt(a, c, hell(t < .6 ? NR.hell[0] : NR.rot[4]))); });
      else await wirke(flug, (q, t) => { const [a, c] = ort(t), [p, r] = ort(Math.min(1, t + .04)), [u, v] = ort(Math.max(0, t - .04)), l = Math.hypot(p - u, r - v) || 1; if (t > puff && (bogen || torpedo)) { puff += .1; wolke(a, c, torpedo ? 3 : 4, 500, torpedo ? WEISS : waffe === 'sporen' ? GIFT : HELLRAUCH, 4); } if (torpedo) for (let j = 3, weit = Math.min(38, Math.hypot(a - sx, c - sy)); j < weit; j++) { const n = Math.sin((j + Math.floor(t * 30)) * 91.7) * 437.5, m = (n - Math.floor(n) - .5) * (2 + j * .16); if (j % 3) q.kasten(Math.round(a - dx * j - dy * m), Math.round(c - dy * j + dx * m), j < 24 ? 2 : 1, 1, j < 15 ? HELL : NR.wasser[j < 28 ? 6 : 5]); } (GESCHOSS[waffe] ?? GESCHOSS.kanone)(q, a, c, (p - u) / l, (r - v) / l); });
      knall(x1 + s, y1 + s / 2, waffe === 'mg' ? 5 : 16, waffe === 'mg' ? 200 : 520);
    };
    await Promise.all(Array.from({ length: zahlS }, (_, i) => schuss(i))); ton(aufschlag); getroffen(); if (torpedo) spritzer(x1, y1); if (waffe !== 'mg') schrott(x1, y1, 9); for (let k = 0; k < (waffe === 'mg' ? 1 : 3); k++) wolke(x1 + 3 + (k - 1) * 6, y1 - 6 - k * 3, 9 + k, 1000 + k * 260, undefined, 18);
    await dauer(420, t => { b.vx = Math.round(Math.sin(t * 40) * 3 * (1 - t)); b.vy = Math.round(Math.cos(t * 33) * 2 * (1 - t)); }); e.vx = e.vy = b.vx = b.vy = 0; await dauer(700);
  }

  // ---- Gegenüberstellung, auf Wunsch statt der Nahansicht auf der Karte ----
  let gross = false; const duell = macheDuell({ eltern, pal: () => pal, dauer, ton, lack, flug: FLUG, gruen, raender: () => { raenderNeu(); return { oben: frei.o, unten: frei.u }; } });
  const kaempfer = (u, e) => {
    const bau = stand.gebaeude.find(g => g.x === u.x && g.y === u.y)?.art, feld = bau === 'hafen' ? 'N' : bau ? 'H' : stand.geflutet && stand.flut?.[u.y][u.x] === '#' ? '~' : stand.gelaende[u.y][u.x], g = gelaende[bau === 'bunker' ? 'B' : feld], r = u.rang ?? rang(u);
    return { id: u.id, typ: u.typ, seite: u.seite, lager: lager(u), wer: u, lp: u.lp, feld, bau, tief: !!e.tief, name: titel(u), zusatz: [r ? tx(RAENGE[r]) : '', g ? g.name + (g.deckung ? tx`, Deckung ${g.deckung}` : '') : ''].filter(Boolean).join(' · ') };
  };

  /** Spielt Ereignisse ab dem Zustand „vorher“ ab. melde(ereignis) beschreibt den Schritt, davor hält an, solange etwas anderes läuft. */
  async function spiele(vorher, ereignisse, melde, davor) {
    abbruch = false; tempo = 1; markiere(); zeige(vorher); const U = new Map(vorher.einheiten.map(u => [u.id, { ...u }])), innen = new Map(vorher.einheiten.filter(u => u.in !== null).map(u => [u.id, u.in])), bau = (x, y) => stand.gebaeude.find(g => g.x === x && g.y === y);
    const lp = (id, wert) => { const u = U.get(id), e = einheiten.get(id); if (!u) return; u.lp = wert ?? u.lp; if (e) { e.lp = u.lp; e.rang = u.rang ?? rang(u); e.zeichen = [...innen.values()].includes(id) ? '+' : undefined; } };
    const weg = id => { einheiten.delete(id); karteAlt = true; }, neuDa = w => { const u = { in: null, lp: 100, ...w }; U.set(u.id, u); const e = neu(u); uebernimm(e, u); return e; }, schau = v => { melde?.(v); blicke(v.x, v.y); };
    const gruenT = '#a8e07a', rotT = '#ff8a70', gelbT = '#ffe08a', kopf = q => { stand.sprengkopf = { ...stand.sprengkopf, ...q }; for (const e of einheiten.values()) e.traegtKopf = traegt(stand.sprengkopf, e.id); karteAlt = true; }, ohne = (L, v) => (L ?? []).filter(q => q.x !== v.x || q.y !== v.y);
    for (const [i, v] of ereignisse.entries()) {
      const u = U.get(v.id), e = einheiten.get(v.id); if (!u && ['repariert', 'befoerdert', 'gewachsen', 'verseucht', 'verstrahlt', 'eingestiegen'].includes(v.art)) continue; // im Nebel erst danach aufgetaucht
      if (!abbruch) await davor?.(v); bildAlt = true; if (e) pult.waehle(e);
      switch (v.art) {
        case 'bewegt': case 'ausgestiegen': {
          const a = e ?? neuDa(u); if (!e) { [a.x, a.y] = mitte(...v.weg[0]); innen.delete(v.id); lp(v.aus); lp(v.id); } melde?.(v); blicke(...v.weg.at(-1)); nah(); await dauer(250); ton('fahren', v.weg.length * .24 / tempo, u.seite, !LEICHT.has(u.typ), u.typ);
          for (let j = 1; j < v.weg.length; j++) { const [x, y] = mitte(...v.weg[j - 1]), [p, q] = mitte(...v.weg[j]); richte(a, p - x, q - y); karteAlt = true; if (!a.flug) wolke(x, y + 6, 4, 450, nass(...v.weg[j - 1]) ? WEISS : STAUB, 3); const schwer = KETTE.has(a.typ) && !nass(...v.weg[j - 1]); let puff = .3; await dauer(230, t => { a.x = x + (p - x) * t; a.y = y + (q - y) * t; a.weit = j - 1 + t || .01; if (t > puff && !a.flug && !LEICHT.has(a.typ)) { puff += .35; wolke(a.x - (p - x) * .3, a.y + 7 - (q - y) * .3, schwer ? 5 : 4, 520, nass(...v.weg[j - 1]) ? WEISS : STAUB, 5); } }); }
          a.weit = 0;
          [u.x, u.y] = v.weg.at(-1); a.u = u; karteAlt = true; break;
        }
        case 'verschwunden': melde?.(v); if (!e) break; blicke(u.x, u.y); await dauer(450, t => { e.blass = t; }); weg(v.id); break;
        case 'hinterhalt': schau(v); ton('treffer'); await text(u.x, u.y, tx('Hinterhalt!'), rotT, 1.4); break;
        case 'eingestiegen': melde?.(v); weg(v.id); innen.set(v.id, v.in); lp(v.in); ton('befehl'); await text(u.x, u.y, tx('Eingestiegen'), gruenT); break;
        case 'angriff': { const q = U.get(v.ziel), b = einheiten.get(v.ziel); melde?.(v); if (!e || !b) break; const w = WAFFE[u.typ] ?? (u.seite === 'B' ? 'strahl' : 'kanone'); 
          if (gross && !abbruch) {
            const f = ereignisse[i + 1], bleibt = f?.art === 'angriff' && [f.id, f.ziel].sort().join() === [v.id, v.ziel].sort().join(), a = kaempfer(u, e), c = kaempfer(q, b); blicke(q.x, q.y); richte(e, b.x - e.x, b.y - e.y); e.tief = false;
            try { await duell.zeige(a, c, w, v.lp, { bleibt, getroffen: () => lp(v.ziel, v.lp) }); break; } catch (x) { duell.schluss(); console.warn('Gegenüberstellung lädt nicht', x); } // ohne Bildtafel weiter auf der Karte
          }
          e.tief = false; await kampf(e, b, w, () => { lp(v.ziel, v.lp); text(q.x, q.y, '−' + v.schaden, '#ffb070', 1.5); }, schussKlang(u.typ, w), trefferKlang(q.typ)); break; }
        case 'zerstoert': {
          schau(v); nah(); const [x, y] = mitte(v.x, v.y), hoehe = e?.flug ?? 0; ton(endeKlang(u?.typ ?? v.typ)); const wucht = MASSIG.has(u?.typ ?? v.typ) ? 1.35 : 1; wirke(90, q => q.kasten(x - 60, y - hoehe - 1, 120, 2, hell(NR.hell[0]))); knall(x, y - hoehe, 32 * wucht, 850); schrott(x, y - hoehe, 34); await dauer(140); weg(v.id); if (v.wrack) stand.wracks = [...stand.wracks, { x: v.x, y: v.y, typ: v.typ ?? u?.typ, wert: v.wrack }];
          if (v.wrack && !nass(v.x, v.y)) brand.set(v.x + ',' + v.y, uhr + 9000); for (let k = 0; k < 9; k++) { const a = x + (Math.random() * 36 - 18) * wucht, b = y - Math.random() * 20; k < 6 ? knall(a, b, 10 + Math.random() * 7, 460) : 0; wolke(a, b, 10 + Math.random() * 6, 1200 + k * 150, undefined, 34); await dauer(80); } if (nass(v.x, v.y)) spritzer(x, y); text(v.x, v.y, tx('Zerstört'), rotT, 1.5); await dauer(900); break;
        }
        case 'abgestuerzt': { schau(v); nah(); const [x, y] = mitte(v.x, v.y); if (e) { ton('fahren', 1, u.seite, false, u.typ); const h = e.flug; await dauer(900, t => { e.flug = h * (1 - t * t) || .01; }); } weg(v.id); ton('treffer'); spritzer(x, y); await text(v.x, v.y, tx('Kein Treibstoff'), rotT, 1.3); break; }
        case 'verstrahlt': lp(v.id, v.lp); melde?.(v); await text(u.x, u.y, '−' + v.schaden, '#f0e050'); break;
        case 'verseucht': lp(v.id, v.lp); melde?.(v); await text(u.x, u.y, '−' + v.schaden, '#d890e0'); break;
        case 'repariert': ton('repariert'); blicke(u.x, u.y); lp(v.id, v.lp); melde?.(v); await text(u.x, u.y, '+' + v.plus, gruenT); break;
        case 'befoerdert': case 'gewachsen': u.rang = v.rang; melde?.(v); if (!e) break; if (v.art === 'befoerdert') ton('repariert'); blicke(u.x, u.y); lp(v.id); await text(u.x, u.y, v.art === 'befoerdert' ? tx(RAENGE[v.rang]) + '!' : tx('Gewachsen'), v.art === 'befoerdert' ? '#ffc25a' : '#b8e070'); break;
        case 'getrieben': neuDa({ id: v.id, typ: v.typ, seite: v.seite ?? 'B', freund: v.freund, x: v.x, y: v.y }); schau(v); await text(v.x, v.y, tx('Neuer Trieb'), '#b8e070'); break;
        case 'bemannt': case 'uebergelaufen': if (e) weg(v.id); neuDa({ ...u, id: v.id, typ: v.typ, seite: v.seite, freund: v.art === 'uebergelaufen' ? true : undefined, verlassen: undefined, x: v.x, y: v.y, lp: v.lp, ep: v.ep ?? u?.ep, in: null }); schau(v); ton('befehl'); await text(v.x, v.y, v.art === 'bemannt' ? tx('An Bord!') : tx('Läuft über!'), gruenT, 1.4); break;
        case 'verstaerkung': { for (const w of v.einheiten) neuDa({ ...w, seite: v.seite, in: null, lp: 100 }); const m = v.einheiten[v.einheiten.length >> 1]; melde?.(v); ton('befehl'); if (m) { blicke(m.x, m.y); await text(m.x, m.y, tx('Verstärkung!'), v.seite === 'B' ? rotT : gruenT, 1.6); } await dauer(900); break; }
        case 'entkommen': { schau(v); nah(); const [x, y] = mitte(v.x, v.y); for (let k = 0; k < 5; k++) { wolke(x + Math.random() * 20 - 10, y, 9, 900, STAUB); await dauer(90); } weg(v.id); await text(v.x, v.y, tx('Entkommen'), '#ffc25a', 1.4); break; }
        case 'satellit': {
          const k = stand.gebaeude.find(g => g.art === 'zentrum' && g.seite === v.seite), [fx, fy] = v.x !== undefined ? [v.x, v.y] : k ? [k.x, k.y] : [W >> 1, H >> 1], farbe = { orbital: SCHLAGFARBE[v.waffe] ?? '#ff7050', stoerung: '#d890e0', aufklaerung: '#8fe0ff' }[v.einsatz] ?? gruenT, [x, y] = mitte(fx, fy); melde?.(v); ton('satellit'); blicke(fx, fy);
          if (v.x !== undefined && v.id === undefined) for (const r of v.einsatz === 'orbital' ? [2, 1, 0] : [1, 2, 3]) { const f = v.einsatz === 'orbital' ? schlagfelder(v).filter(q => abstand(fx, fy, q.x, q.y) >= r) : []; if (v.einsatz !== 'orbital') for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) if (abstand(fx, fy, a, b) === r) f.push({ x: a, y: b }); markiere([{ felder: f, farbe, staerke: .4, rand: .6 }]); await dauer(260); } else if (v.plus !== 0) wolke(x, y, 12, 900, STAUB);
          if (v.id !== undefined && u) lp(v.id, v.lp); await text(fx, fy, { orbital: v.waffe === 'komet' ? tx('Ein Komet kommt') : tx('Ziel erfasst'), aufklaerung: tx('Aufklärung'), stoerung: tx('Gestört'), material: `+${v.wert} M` }[v.einsatz] ?? (v.plus ? `+${v.plus}` : tx('Kapsel verloren')), farbe, 1.4); markiere(); break;
        }
        case 'geborgen': stand.wracks = ohne(stand.wracks, v); karteAlt = true; melde?.(v); await text(v.x, v.y, '+' + v.wert + ' M', gelbT); break;
        case 'gebaut': neuDa({ id: v.id, typ: v.typ, seite: ziehende(vorher), x: v.x, y: v.y }); schau(v); ton('befehl'); await text(v.x, v.y, tx('Fertiggestellt'), gruenT); break;
        case 'baubeginn': schau(v); ton('bauen'); if (bau(v.x, v.y)) bau(v.x, v.y).bau = { typ: v.typ, seite: v.seite, fertig: v.fertig }; karteAlt = true; await text(v.x, v.y, tx('Baubeginn!'), '#ffc25a', 1.5); break;
        case 'bau_fertig': case 'bau_verloren': schau(v); ton(v.art === 'bau_fertig' ? 'satellit' : 'treffer'); if (bau(v.x, v.y)) delete bau(v.x, v.y).bau; karteAlt = true; if (v.art === 'bau_verloren') await text(v.x, v.y, tx('Bau verloren'), rotT, 1.5); break;
        case 'eingewurzelt': schau(v); ton('fahren', .8, v.seite, true, 'urbaum'); markiere([{ felder: v.felder.map(([x, y]) => ({ x, y })), farbe: gruenT, staerke: .5, rand: .8 }]); await text(v.x, v.y, tx('Eingewurzelt'), gruenT, 1.5); await dauer(500); markiere(); break;
        case 'moralschock': schau(v); ton('treffer'); for (const id of v.ids) { const w = U.get(id); if (w) text(w.x, w.y, `−${v.abzug ?? 30}`, '#d890e0'); } await text(v.x, v.y, tx('Moralschock'), '#d890e0', 1.6); await dauer(600); break;
        case 'bau_blockiert': schau(v); await text(v.x, v.y, tx('Kein Platz'), rotT); break;
        case 'eingenommen': schau(v); if (bau(v.x, v.y)) bau(v.x, v.y).seite = v.seite; karteAlt = true; pult.neu(); await text(v.x, v.y, tx('Erobert'), gelbT); break;
        case 'vermint': case 'gesperrt': case 'geraeumt': {
          if (v.art === 'vermint') stand.minen = [...(stand.minen ?? []), { x: v.x, y: v.y, seite: v.seite }]; else if (v.art === 'gesperrt') stand.sperren = [...(stand.sperren ?? []), { x: v.x, y: v.y }]; else { stand.minen = ohne(stand.minen, v); stand.sperren = ohne(stand.sperren, v); }
          schau(v); if (e) { const [x, y] = mitte(v.x, v.y); richte(e, x - e.x, y - e.y); } ton('bauen'); karteAlt = true; await text(v.x, v.y, { vermint: tx('Mine gelegt'), gesperrt: tx('Sperre'), geraeumt: tx('Geräumt') }[v.art], gelbT); break;
        }
        case 'mine': { schau(v); nah(); const [x, y] = mitte(v.x, v.y); await dauer(350); ton('mine'); knall(x, y, 19, 600); schrott(x, y, 20); wolke(x, y - 6, 12, 1200); stand.minen = ohne(stand.minen, v); karteAlt = true; if (u) lp(v.id, v.lp); await text(v.x, v.y, '−' + v.schaden, rotT, 1.5); break; }
        case 'fund': schau(v); ton('repariert'); stand.fund = null; karteAlt = true; await text(v.x, v.y, tx('Fund!'), '#8fe0ff', 1.5); break;
        case 'einschlag': {
          schau(v); nah(); const felder = schlagfelder(v); await dauer(700); await schlag(v, felder, () => { Object.assign(stand, nachEinschlag(stand, v, felder)); karteAlt = true; });
          for (const q of v.treffer) if (U.has(q.id)) lp(q.id, q.lp); await text(v.x, v.y, v.treffer.length ? tx`${v.treffer.length} getroffen` : tx('Niemand getroffen'), rotT, 1.5); break;
        }
        case 'aufgenommen': case 'abgesetzt': case 'geschaerft': case 'entschaerft': case 'zuender': {
          schau(v); ton(v.art === 'zuender' ? 'tipp' : 'bauen'); const hier = { x: v.x, y: v.y, verborgen: false, weg: false };
          kopf({ aufgenommen: { ...hier, traeger: v.id ?? null, stand: 0, seite: null }, abgesetzt: { ...hier, traeger: null }, entschaerft: { ...hier, stand: 0, seite: null, rest: null } }[v.art] ?? { ...hier, traeger: null, seite: v.seite, rest: v.rest, ...(v.art === 'geschaerft' ? { stand: v.stand } : {}) });
          await text(v.x, v.y, v.art === 'geschaerft' ? (v.rest ? tx('Scharf!') : tx`${v.stand}/2 scharf`) : v.art === 'zuender' ? tx`Noch ${v.rest}` : v.art === 'abgesetzt' && v.liegt ? tx('Liegen geblieben') : { aufgenommen: tx('Aufgenommen'), abgesetzt: tx('Abgesetzt'), entschaerft: tx('Entschärft') }[v.art], v.rest ? rotT : gelbT, 1.4); break;
        }
        case 'zuendung': {
          blicke(v.x, v.y); z = Math.max(kleinst(), Math.min(z, gut() - 1)); masse(); const [x, y] = mitte(v.x, v.y); await dauer(1300); melde?.(v); ton('orbital'); let weit = 0; // Einen Moment Stille
          const ball = wirke(2100, (q, t) => { const r = 6 + 230 * Math.sqrt(Math.min(1, t * 1.6)); for (const [k, f] of [[1, NR.rot[2]], [.95, NR.gelb[0]], [.85, NR.gelb[1]], [.68, NR.hell[0]]]) { // Ringe von außen nach innen, der äußere gerastert
            if (k < .7 && t >= .85) continue; const R = r * k; for (let Y = Math.max(q.oy, Math.floor(y - R * .75)); Y < Math.min(q.oy + q.h, y + R * .75); Y++) { if ((t > .7 || k === 1) && Y & 1) continue; const b = Math.sqrt(Math.max(0, 1 - ((Y - y) / (R * .75)) ** 2)) * R; q.kasten(Math.round(x - b), Y, Math.round(b * 2), 1, hell(f)); }
          } });
          await dauer(1300, t => { const m = Math.floor((6 + 230 * Math.sqrt(t)) / 46); if (m > weit) { weit = m; for (const id of v.ids) { const w = U.get(id); if (w && einheiten.has(id) && abstand(v.x, v.y, w.x, w.y) < m) weg(id); } } }); for (const id of v.ids) weg(id); kopf({ gezuendet: true, rest: 0, traeger: null }); ton('explosion'); for (let k = 0; k < 9; k++) wolke(x + Math.cos(k * .7) * 90, y + Math.sin(k * .7) * 55, 26, 2000, undefined, 30); await ball; break;
        }
        case 'flut': {
          schau(v); nah(); const [x, y] = mitte(v.x, v.y); await dauer(900); ton('explosion'); for (let k = 0; k < 6; k++) { knall(x + (k - 2.5) * 24, y - 10, 18, 500); schrott(x + (k - 2.5) * 24, y - 10); await dauer(120); }
          const Z = vorher.flut.map((r, b) => [...r].flatMap((c, a) => (c === '#' ? [a] : []))), schluss = Math.max(...Z.flatMap((r, b) => (r.length ? [b] : [])));
          for (let b = v.y + 1; b <= schluss; b++) { const r = Z[b]; if (!r.length) continue; blicke(r[r.length >> 1], b); ton('treffer'); for (const a of r) { const [p, q] = mitte(a, b); spritzer(p, q); } for (const id of v.ids) if (U.get(id)?.y === b) weg(id); await dauer(260); }
          stand.geflutet = true; karteAlt = true; await text(v.x, v.y, v.maschinen + ' versenkt', '#8fe0ff', 1.6); await dauer(900); break;
        }
        default: melde?.(v); if (v.x !== undefined) blicke(v.x, v.y); await dauer(700); // Neues Ereignis ohne eigene Darstellung: Der Meldetext genügt
      }
    }
  }

  const pult = machePult({ eltern, W, H, holeTafel, titel, blicke: (x, y) => { ziel = halteDrin([x, y]); bildAlt = true; }, stand: () => ({ z: stand, nebel: nebelBild, einheiten: [...einheiten.values()], boden }), lack });
  palette(); const beo = new ResizeObserver(groesse); beo.observe(eltern); groesse(); uebersicht(); const bereit = holeTafel().then(t => { T = t; karteAlt = bildAlt = true; if (!tot) male(); setTimeout(() => { if (!tot) holeGang(); }, 400); }); requestAnimationFrame(schritt);

  return {
    zeige, nebel, markiere, spiele, uebersicht, blicke, nacht(an, sofort) { nt = an ? 1 : 0; if (sofort) n = nt; palette(); bildAlt = true; },
    set aufTipp(f) { aufTipp = f; }, get bps() { return bps; }, /** Rechenzeit je Bild in Millisekunden */ get last() { return last; },
    set gross(ja) { gross = ja; if (ja) duell.lade(); }, halte(ja) { steht = ja; bildAlt = true; }, schneller() { tempo = 2.5; }, ueberspringe() { abbruch = true; }, bereit: () => bereit,
    punkt(x, y) { const [a, b] = mitte(x, y), r = eltern.getBoundingClientRect(); return [r.left + breit / 2 + (a - vx) * z / dpr, r.top + hoch / 2 + (b - vy) * z / dpr]; },
    weg() { tot = true; beo.disconnect(); pult.weg(); duell.weg(); },
  };
}
