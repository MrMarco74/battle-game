// Schriften und Zeichenhilfen nur aus Zahlen: Punktraster (5 x 7) und Linienzüge, dazu Kästen, Parteizeichen, Rangwinkel, Handstriche.

// Je Zeichen sieben Zeilen zu fünf Punkten, als Ziffern im 32er-System (0 bis v), oberste Zeile zuerst
const RASTER = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehgggHe', D: 'uhhhhhu', E: 'vggUggv', F: 'vggUggg', G: 'fggnhhf', H: 'hhhvhhh', I: 'e44444e', J: '7222iic', K: 'hikoKih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444',
  U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllra', X: 'hha4ahh', Y: 'hha4444', Z: 'v1248gv', 0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '+': '044v440', '-': '000v000', '!': '4444404', '?': 'eh12404', '.': '00000cc', ',': '00000c8', '·': '00cc000', '/': '01248g0', ':': '0cc0cc0', '★': '44verah', '✓': '0012k80', '✕': '0ha4ah0', '➤': '8cefec8', '◉': '0ehlhe0', '≈': '09m09m0', ' ': '0000000',
};
const UMLAUT = { Ä: 'A', Ö: 'O', Ü: 'U' };
export const gross = s => String(s).toUpperCase().replaceAll('ß', 'SS').replaceAll('−', '-');
export const breite = s => { const n = gross(s).length; return n * 6 - 1; };
/** Schreibt im Punktraster, (x, y) ist die linke obere Ecke. Umlautpunkte sitzen in der Zeile darüber. */
export function pixelText(g, s, x, y, farbe, schatten = null) {
  [...gross(s)].forEach((z, i) => {
    const u = UMLAUT[z], r = RASTER[u ?? z]; if (!r) return;
    for (const [f, d] of schatten ? [[schatten, 1], [farbe, 0]] : [[farbe, 0]]) {
      g.fillStyle = f; for (let j = 0; j < 7; j++) { const w = parseInt(r[j], 32); for (let k = 0; k < 5; k++) if (w >> (4 - k) & 1) g.fillRect(x + i * 6 + k + d, y + j + d, 1, 1); }
      if (u) { g.fillRect(x + i * 6 + 1 + d, y - 2 + d, 1, 1); g.fillRect(x + i * 6 + 3 + d, y - 2 + d, 1, 1); }
    }
  });
}

// Linienzüge auf einem Feld 4 x 6, Punkte als Ziffernpaare
const O = '10 01 05 16 36 45 41 30 10', P = '06 00 30 41 42 33 03';
const ZUG = {
  A: '06 20 46|14 34', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '41 30 10 01 05 16 36 45', D: '00 06 26 45 41 20 00', E: '40 00 06 46|03 33', F: '40 00 06|03 33', G: '41 30 10 01 05 16 36 45 43 23', H: '00 06|40 46|03 43', I: '20 26', J: '30 35 26 16 05', K: '00 06|40 03 46', L: '00 06 46', M: '06 00 23 40 46', N: '06 00 46 40', O, P, Q: O + '|34 46', R: P + '|23 46',
  S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40|20 26', U: '00 05 16 36 45 40', V: '00 26 40', W: '00 16 22 36 40', X: '00 46|40 06', Y: '00 23 40|23 26', Z: '00 40 06 46', 0: O, 1: '11 20 26', 2: '01 10 30 41 42 06 46', 3: '01 10 30 41 42 33 23|33 44 45 36 16 05', 4: '36 30 04 44', 5: '40 00 03 33 44 45 36 16 05', 6: '40 20 02 05 16 36 45 44 33 13 04', 7: '00 40 16', 8: '23 12 11 20 30 41 42 23 14 05 16 36 45 34 23', 9: '43 13 02 01 10 30 41 43 36',
  '+': '21 25|03 43', '-': '03 43', '!': '20 24|26 26', '?': '01 10 30 41 42 24|26 26', '.': '26 26', ',': '25 16', '·': '23 23', '★': '05 20 45 02 42 05', '✓': '04 26 40', '✕': '01 45|41 05', '➤': '03 43|21 43 25', '◉': O + '|23 23', '≈': '02 11 22 33 42|05 14 25 36 45',
};
export function handText(g, s, x, y, h, farbe, dick, rn) {
  const e = h / 6, w = [...gross(s)]; x -= (w.length * 5.4 - 1.4) * e / 2; y -= h / 2; g.strokeStyle = farbe; g.lineWidth = dick; g.lineCap = g.lineJoin = 'round';
  w.forEach((z, i) => {
    const u = UMLAUT[z], r = ZUG[u ?? z]; if (!r) return; const q = v => v + (rn() - .5) * .42;
    for (const l of (r + (u ? '|1a 1a|3a 3a' : '')).split('|')) { g.beginPath(); l.split(' ').forEach((p, k) => { const X = x + (i * 5.4 + q(+p[0])) * e, Y = y + q(p[1] === 'a' ? -1.4 : +p[1]) * e; k ? g.lineTo(X, Y + .01) : g.moveTo(X, Y); }); g.stroke(); }
  });
}

/** Leinwand auf ein neues Rastermass bringen; k: Grösse eines Punkts im Verhältnis zum Bildraster, mx: Ankerpunkt in Punkten */
export const raster = (c, b, h, k = 1, mx = b / 2) => { c.width = b; c.height = h; c.px = { k, mx }; const g = c.getContext('2d'); g.clearRect(0, 0, b, h); return g; };
export const kasten = (g, x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x, y, b, h); };
/** Parteizeichen: Dreieck für die eigene Seite, Raute für den Gegner */
export const wappen = (g, x, y, seite, f) => { g.fillStyle = f; for (let j = 0; j < 7; j++) { const w = seite === 'B' ? 3 - Math.abs(3 - j) : j >> 1; g.fillRect(x + 3 - w, y + j, w * 2 + 1, 1); } };
export const winkelPx = (g, x, y, n, f) => { g.fillStyle = f; if (n > 3) return pixelText(g, '★', x, y + 1, f); for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) g.fillRect(x + k, y + (n === 1 ? 3 : n === 2 ? 1 : 0) + i * 3 + Math.abs(2 - k), 1, 2); };
/** Metallplatte mit heller Kante oben links und dunkler unten rechts */
export const platte = (g, x, y, b, h, tief = false, [hell, mitte, dunkel] = ['#eeeedd', '#999999', '#333344']) => { kasten(g, x, y, b, h, mitte); kasten(g, x, y, b, 1, tief ? dunkel : hell); kasten(g, x, y, 1, h, tief ? dunkel : hell); kasten(g, x, y + h - 1, b, 1, tief ? hell : dunkel); kasten(g, x + b - 1, y, 1, h, tief ? hell : dunkel); };

/** Handgezogene Linie: zweimal, jedes Mal etwas daneben */
export const strich = (g, L, rn, dick = 3, farbe = '#3a3a42', zu = false) => { g.strokeStyle = farbe; g.lineWidth = dick; g.lineCap = g.lineJoin = 'round'; for (let n = 0; n < 2; n++) { g.globalAlpha *= n ? .55 : 1; g.beginPath(); (zu ? [...L, L[0]] : L).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + (rn() - .5) * 4, y + (rn() - .5) * 4)); g.stroke(); } g.globalAlpha /= .55; };
export const schraffur = (g, x, y, b, h, rn, farbe, schritt = 5) => { g.save(); g.beginPath(); g.rect(x, y, b, h); g.clip(); g.strokeStyle = farbe; g.lineWidth = 3.2; for (let i = -h; i < b; i += schritt) { g.beginPath(); g.moveTo(x + i + rn() * 2, y + h); g.lineTo(x + i + h * .8 + rn() * 2, y); g.stroke(); } g.restore(); };
