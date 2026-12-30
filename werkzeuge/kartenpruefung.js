// Prüft eine Karte und zeichnet sie als SVG. Benutzt von karte.mjs und tests/karten.test.js.
import { nachbarn } from '../regeln/hex.js';
import { SONDERBAU } from '../regeln/regeln.js';

const NAME = { A: 'Menschen', B: 'Maschinen' }, PARTEI = { A: 'menschen', B: 'maschinen' };

/** Günstigste Wege ab den Startfeldern: Map "x,y" → Bewegungspunkte. Gebäude zählen wie im Spiel als Feld „H“.
 *  Mit boot rechnet er Überfahrten im Landungsboot mit: Wasser geht dann auch, betreten und verlassen nur an Strand und Hafen. */
export function wege(karte, D, start, antrieb, boot = false) {
  const bau = new Set((karte.gebaeude ?? []).map(g => g.x + ',' + g.y)), aus = new Map(), offen = [];
  const hafen = new Set((karte.gebaeude ?? []).filter(g => g.art === 'hafen').map(g => g.x + ',' + g.y));
  const nass = (x, y) => !bau.has(x + ',' + y) && '~M'.includes(karte.gelaende[y]?.[x] ?? '-'), ufer = (x, y) => hafen.has(x + ',' + y) || karte.gelaende[y]?.[x] === 'A';
  const kosten = (x, y) => (boot && nass(x, y) ? 1 : (bau.has(x + ',' + y) ? D.gelaende[hafen.has(x + ',' + y) ? 'N' : 'H'] : D.gelaende[karte.gelaende[y]?.[x]])?.kosten[antrieb] ?? null);
  const geht = (x, y, a, b) => !boot || nass(x, y) === nass(a, b) || ufer(x, y) || ufer(a, b);
  for (const [x, y] of start) offen.push([0, x, y]);
  while (offen.length) {
    offen.sort((a, b) => a[0] - b[0]); const [k, x, y] = offen.shift(), n = x + ',' + y;
    if (aus.has(n)) continue; aus.set(n, k);
    for (const [a, b] of nachbarn(x, y)) { const c = kosten(a, b); if (c !== null && geht(x, y, a, b) && !aus.has(a + ',' + b)) offen.push([k + c, a, b]); }
  }
  return aus;
}

/** Karten mit tiefem Meer rechnen Überfahrten mit, wenn die Seite Landungsboote hat oder bauen kann. */
const setztUeber = (karte, D, s) => karte.gelaende.some(r => r.includes('M')) && (karte.einheiten.some(u => u.seite === s && D.einheiten[u.typ]?.antrieb === 'boot') || karte.gebaeude.some(b => b.art === 'hafen' && b.seite === s));

/** fehler: so nicht spielbar. hinweise: ansehen und entscheiden. zeiten: Züge bis zu jedem Ort. */
export function pruefe(karte, D) {
  const fehler = [], hinweise = [], zeiten = [], { breite: W, hoehe: H } = karte, ort = q => `(${q.x},${q.y})`;
  if (karte.gelaende?.length !== H) return { fehler: [`gelaende hat ${karte.gelaende?.length} Zeilen, hoehe ist ${H}`], hinweise, zeiten };
  karte.gelaende.forEach((r, y) => { if (r.length !== W) fehler.push(`Zeile ${y} hat ${r.length} Zeichen, breite ist ${W}`); for (const c of r) if (!D.gelaende[c] || 'HB'.includes(c)) fehler.push(`Zeile ${y}: unbekanntes Gelände „${c}“`); });
  if (fehler.length) return { fehler, hinweise, zeiten };
  const bauten = [...karte.gebaeude, ...(karte.bunker ?? []).map(b => ({ art: 'bunker', seite: null, ...b })), ...(karte.zentrum ?? []).map(b => ({ art: 'zentrum', seite: null, ...b }))];
  const imFeld = q => Number.isInteger(q.x) && Number.isInteger(q.y) && q.x >= 0 && q.y >= 0 && q.x < W && q.y < H;
  const doppelt = (L, was) => { const da = new Set(); for (const q of L) { if (!imFeld(q)) fehler.push(`${was} ${q.art ?? q.typ} ${ort(q)} liegt außerhalb`); else if (da.has(ort(q))) fehler.push(`${was} doppelt auf ${ort(q)}`); da.add(ort(q)); } };
  doppelt(bauten, 'Gebäude'); doppelt(karte.einheiten, 'Einheit'); for (const w of karte.wellen ?? []) doppelt(w.einheiten, `Welle in Runde ${w.runde}:`);
  if (fehler.length) return { fehler, hinweise, zeiten };
  const alle = { ...karte, gebaeude: bauten };
  for (const u of [...karte.einheiten, ...(karte.wellen ?? []).flatMap(w => w.einheiten)]) {
    const t = D.einheiten[u.typ]; if (!t) { fehler.push(`Unbekannte Einheit ${u.typ}`); continue; }
    const g = bauten.find(b => b.x === u.x && b.y === u.y), feld = g ? (g.art === 'hafen' ? 'N' : 'H') : karte.gelaende[u.y][u.x];
    if (D.gelaende[feld].kosten[t.antrieb] === null) fehler.push(`${t.name} ${ort(u)} steht auf ${D.gelaende[feld].name}, dort kommt sie nicht hin`);
    else if (t.antrieb !== 'luft' && wege(alle, D, [[u.x, u.y]], t.antrieb).size < 6) hinweise.push(`${t.name} ${ort(u)} ist eingeschlossen`);
  }
  for (const s of ['A', 'B']) if (!karte.einheiten.some(u => u.seite === s)) fehler.push(`${NAME[s]} haben keine Einheit`);
  if (fehler.length) return { fehler, hinweise, zeiten };

  // Wer kann hier überhaupt einnehmen, und wie viele Züge dauert es ohne Gegenwehr?
  const ausbau = Boolean(karte.ausbau ?? karte.bunker);
  const quellen = s => {
    const fabriken = bauten.filter(b => (b.art === 'fabrik' || b.art in SONDERBAU) && b.seite === s), L = [];
    for (const [typ, t] of Object.entries(D.einheiten)) {
      if (!t.einnehmen || t.partei !== PARTEI[s] || (t.ausbau && !ausbau)) continue;
      const start = [...karte.einheiten.filter(u => u.seite === s && u.typ === typ), ...fabriken].map(q => [q.x, q.y]);
      if (start.length) L.push({ t, felder: wege(alle, D, start, t.antrieb, setztUeber(karte, D, s)) });
    }
    return L;
  }, Q = { A: quellen('A'), B: quellen('B') };
  const dauer = (s, q) => { const L = Q[s].filter(w => w.felder.has(q.x + ',' + q.y)).map(w => Math.ceil(w.felder.get(q.x + ',' + q.y) / w.t.bewegung)); return L.length ? Math.min(...L) : null; };
  for (const b of bauten) {
    const z = { art: b.art, x: b.x, y: b.y, seite: b.seite, A: dauer('A', b), B: dauer('B', b) }; zeiten.push(z);
    if (z.A === null && z.B === null) (Q.A.length || Q.B.length ? fehler : hinweise).push(`${b.art} ${ort(b)}: Keine Seite kommt mit einem Einnehmer hin`);
    else for (const s of ['A', 'B']) {
      if (z[s] !== null || b.seite === s || !Q[s].length) continue;
      hinweise.push(`${b.art} ${ort(b)}: Die ${NAME[s]} kommen mit keinem Einnehmer hin`);
    }
    if (!b.seite && z.A !== null && z.B !== null && Math.abs(z.A - z.B) >= 3) hinweise.push(`${b.art} ${ort(b)}: Die ${NAME[z.A < z.B ? 'A' : 'B']} sind ${Math.abs(z.A - z.B)} Züge früher da`);
  }
  // Ein verlassenes Schiff braucht Land daneben, das ein Einnehmer erreicht, sonst bringt es niemand in Gang
  for (const u of karte.einheiten.filter(u => u.verlassen)) {
    if (!nachbarn(u.x, u.y).some(([x, y]) => (D.gelaende[karte.gelaende[y]?.[x]]?.kosten.fuss ?? null) !== null && Q[u.seite].some(w => w.felder.has(x + ',' + y)))) fehler.push(`Verlassenes Schiff ${ort(u)}: Kein Einnehmer kommt daneben`);
  }
  const ziel = karte.ziel;
  if (ziel) {
    const s = ziel.seite, g = s === 'A' ? 'B' : 'A', da = (x, y, t) => karte.einheiten.some(u => u.seite === s && D.einheiten[u.typ].antrieb !== 'luft' && (!ziel.wer || ziel.wer === 'herz' || u.typ === ziel.wer) && wege(alle, D, [[u.x, u.y]], D.einheiten[u.typ].antrieb, D.einheiten[u.typ].antrieb !== 'schiff' && setztUeber(karte, D, s)).has(x + ',' + y));
    if (ziel.art === 'erreichen' && !da(ziel.x, ziel.y)) fehler.push(`Ziel ${ort(ziel)} ist am Boden nicht erreichbar`);
    if (ziel.art === 'hq') {
      const hq = zeiten.find(z => z.art === 'hq' && z.seite === g);
      if (!hq) fehler.push('Ziel „hq“, aber der Gegner hat kein Hauptquartier'); else if (hq[s] === null) fehler.push('Das gegnerische Hauptquartier ist nicht erreichbar'); else if (hq[s] * 1.5 > ziel.runde) hinweise.push(`Schon ohne Gegenwehr ${hq[s]} Züge bis zum Hauptquartier, Grenze ist Runde ${ziel.runde}`);
    }
    if (ziel.art === 'sprengkopf') {
      const Q = karte.sprengkopf, F = bauten.find(b => b.art === 'festung' && b.seite === g), hq = bauten.find(b => b.art === 'hq' && b.seite === s);
      if (!Q) fehler.push('Ziel „sprengkopf“, aber es gibt keinen Sprengkopf'); else if (!da(Q.x, Q.y)) fehler.push(`Sprengkopf ${ort(Q)} ist am Boden nicht erreichbar`);
      if (!F) fehler.push('Ziel „sprengkopf“, aber es gibt keine Festung des Gegners'); if (!hq) fehler.push('Ziel „sprengkopf“, aber es gibt kein eigenes Hauptquartier');
    }
    if (ziel.art === 'halten' && !bauten.some(b => b.art === 'hq' && b.seite === s)) fehler.push('Ziel „halten“, aber es gibt kein eigenes Hauptquartier');
  }
  if (karte.fund && !(imFeld(karte.fund) && Q.A.concat(karte.einheiten.filter(u => u.seite === 'A').map(u => ({ felder: wege(alle, D, [[u.x, u.y]], D.einheiten[u.typ].antrieb) }))).some(w => w.felder.has(karte.fund.x + ',' + karte.fund.y)))) fehler.push('Der Fund ist nicht erreichbar');
  return { fehler, hinweise, zeiten };
}

const FARBE = { E: '#c9a368', W: '#5d7a3c', G: '#8d8780', S: '#e3c98a', '~': '#33697c', V: '#8a5f8f', M: '#1d4356', A: '#efdfae', N: '#9fb3b8', P: '#d9d2c0', R: '#7a736a', T: '#a4927c', K: '#3b3632' };
const BAU = { hq: 'HQ', fabrik: 'F', mine: 'M', labor: 'L', damm: 'D', bunker: 'B', festung: 'FEST', zentrum: 'K', hafen: 'S', ruestungswerk: 'R', kernschmiede: 'KS', mutterbaum: 'U' };
/** Draufsicht mit Koordinaten, Gebäuden, Einheiten, Ziel, Fund und Flut. */
export function zeichne(karte, D) {
  const s = 26, w = s * Math.sqrt(3), X = (x, y) => 30 + w / 2 + x * w + (y & 1 ? w / 2 : 0), Y = y => 34 + s + y * s * 1.5, T = [];
  const sechs = (x, y, r, mehr) => `<polygon points="${[0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 3 * i + Math.PI / 6; return `${(X(x, y) + r * Math.cos(a)).toFixed(1)},${(Y(y) + r * Math.sin(a)).toFixed(1)}`; }).join(' ')}" ${mehr}/>`;
  const wort = (x, y, t, f, g) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${f}" font-size="${g}" font-family="DejaVu-Sans" text-anchor="middle">${t}</text>`;
  const seite = q => (q === 'A' ? '#1f6fd0' : q === 'B' ? '#c93a22' : '#3a342c');
  karte.gelaende.forEach((r, y) => [...r].forEach((c, x) => { T.push(sechs(x, y, s - .5, `fill="${FARBE[c]}"`)); if (karte.flut?.[y]?.[x] === '#') T.push(sechs(x, y, s - 3, 'fill="none" stroke="#3fa9ff" stroke-width="2"')); T.push(wort(X(x, y), Y(y) + s - 5, `${x},${y}`, '#00000088', 7)); }));
  for (const b of [...karte.gebaeude, ...(karte.bunker ?? []).map(q => ({ art: 'bunker', ...q })), ...(karte.zentrum ?? []).map(q => ({ art: 'zentrum', ...q }))]) T.push(sechs(b.x, b.y, s - 3, `fill="#f4ead6" stroke="${seite(b.seite)}" stroke-width="4"`), wort(X(b.x, b.y), Y(b.y) - 6, BAU[b.art], seite(b.seite), 14));
  if (karte.ziel?.x !== undefined) T.push(wort(X(karte.ziel.x, karte.ziel.y), Y(karte.ziel.y) - 4, 'ZIEL', '#7a3b00', 12));
  if (karte.fund) T.push(wort(X(karte.fund.x, karte.fund.y), Y(karte.fund.y) - 4, 'FUND', '#005a7a', 11));
  for (const u of karte.einheiten) T.push(`<rect x="${(X(u.x, u.y) - 20).toFixed(1)}" y="${(Y(u.y) - 3).toFixed(1)}" width="40" height="13" rx="4" fill="${u.freund ? '#3d7a2c' : seite(u.seite)}"/>`, wort(X(u.x, u.y), Y(u.y) + 7, D.einheiten[u.typ].name.slice(0, 7), '#ffffff', 9));
  const B = Math.ceil(60 + (karte.breite + .5) * w), H = Math.ceil(56 + s * 2 + karte.hoehe * s * 1.5);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${B}" height="${H}" viewBox="0 0 ${B} ${H}"><rect width="${B}" height="${H}" fill="#f7f1e4"/>${wort(B / 2, 22, karte.name ?? '', '#2a241c', 16)}${T.join('')}</svg>`;
}
