// Eigene Schriften der Probe-Stile, nur aus Zahlen: ein Punktraster (5 x 7) für pixel und amiga, Linienzüge für bleistift.
// Dazu Schilder, Abzeichen und Tafeln, die damit gezeichnet werden.

// Je Zeichen sieben Zeilen zu fünf Punkten, als Ziffern im 32er-System (0 bis v), oberste Zeile zuerst
const RASTER = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehgggHe', D: 'uhhhhhu', E: 'vggUggv', F: 'vggUggg', G: 'fggnhhf', H: 'hhhvhhh', I: 'e44444e', J: '7222iic', K: 'hikoKih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444',
  U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllra', X: 'hha4ahh', Y: 'hha4444', Z: 'v1248gv', 0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '+': '044v440', '-': '000v000', '!': '4444404', '?': 'eh12404', '.': '00000cc', ',': '00000c8', '·': '00cc000', '/': '01248g0', ':': '0cc0cc0', '★': '44verah', '✓': '0012k80', '✕': '0ha4ah0', '➤': '8cefec8', '◉': '0ehlhe0', ' ': '0000000',
};
const UMLAUT = { Ä: 'A', Ö: 'O', Ü: 'U' };
const gross = s => String(s).toUpperCase().replaceAll('ß', 'SS').replaceAll('−', '-');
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
  '+': '21 25|03 43', '-': '03 43', '!': '20 24|26 26', '?': '01 10 30 41 42 24|26 26', '.': '26 26', ',': '25 16', '·': '23 23', '★': '05 20 45 02 42 05', '✓': '04 26 40', '✕': '01 45|41 05', '➤': '03 43|21 43 25', '◉': O + '|23 23',
};
export function handText(g, s, x, y, h, farbe, dick, rn) {
  const e = h / 6, w = [...gross(s)]; x -= (w.length * 5.4 - 1.4) * e / 2; y -= h / 2; g.strokeStyle = farbe; g.lineWidth = dick; g.lineCap = g.lineJoin = 'round';
  w.forEach((z, i) => {
    const u = UMLAUT[z], r = ZUG[u ?? z]; if (!r) return; const q = v => v + (rn() - .5) * .42;
    for (const l of (r + (u ? '|1a 1a|3a 3a' : '')).split('|')) { g.beginPath(); l.split(' ').forEach((p, k) => { const X = x + (i * 5.4 + q(+p[0])) * e, Y = y + q(p[1] === 'a' ? -1.4 : +p[1]) * e; k ? g.lineTo(X, Y + .01) : g.moveTo(X, Y); }); g.stroke(); }
  });
}

/** Leinwand auf ein neues Rastermass bringen; k: Grösse eines Punkts im Verhältnis zum Bildraster, mx: Ankerpunkt in Punkten */
const raster = (c, b, h, k = 1, mx = b / 2) => { c.width = b; c.height = h; c.px = { k, mx }; const g = c.getContext('2d'); g.clearRect(0, 0, b, h); return g; };
const kasten = (g, x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x, y, b, h); };
/** Parteizeichen: Dreieck für die eigene Seite, Raute für den Gegner */
const wappen = (g, x, y, seite, f) => { g.fillStyle = f; for (let j = 0; j < 7; j++) { const w = seite === 'B' ? 3 - Math.abs(3 - j) : j >> 1; g.fillRect(x + 3 - w, y + j, w * 2 + 1, 1); } };
const winkelPx = (g, x, y, n, f) => { g.fillStyle = f; if (n > 3) return pixelText(g, '★', x, y + 1, f); for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) g.fillRect(x + k, y + (n === 1 ? 3 : n === 2 ? 1 : 0) + i * 3 + Math.abs(2 - k), 1, 2); };
/** Metallplatte mit heller Kante oben links und dunkler unten rechts */
export const platte = (g, x, y, b, h, tief = false, [hell, mitte, dunkel] = ['#eeeedd', '#999999', '#333344']) => { kasten(g, x, y, b, h, mitte); kasten(g, x, y, b, 1, tief ? dunkel : hell); kasten(g, x, y, 1, h, tief ? dunkel : hell); kasten(g, x, y + h - 1, b, 1, tief ? hell : dunkel); kasten(g, x + b - 1, y, 1, h, tief ? hell : dunkel); };

export function macheSchrift(art, SEITE, zufall) {
  const PX = art === 'pixel', AM = art === 'amiga', BL = art === 'bleistift', TINTE = '#14121f';
  const f = farbe => SEITE[farbe] ?? farbe;
  /** Handgezogene Linie: zweimal, jedes Mal etwas daneben */
  const strich = (g, L, rn, dick = 3, farbe = '#3a3a42', zu = false) => { g.strokeStyle = farbe; g.lineWidth = dick; g.lineCap = g.lineJoin = 'round'; for (let n = 0; n < 2; n++) { g.globalAlpha *= n ? .55 : 1; g.beginPath(); (zu ? [...L, L[0]] : L).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + (rn() - .5) * 4, y + (rn() - .5) * 4)); g.stroke(); } g.globalAlpha /= .55; };
  const schraffur = (g, x, y, b, h, rn, farbe, schritt = 5) => { g.save(); g.beginPath(); g.rect(x, y, b, h); g.clip(); g.strokeStyle = farbe; g.lineWidth = 3.2; for (let i = -h; i < b; i += schritt) { g.beginPath(); g.moveTo(x + i + rn() * 2, y + h); g.lineTo(x + i + h * .8 + rn() * 2, y); g.stroke(); } g.restore(); };

  function schild(g, seite, farbe, lp, zeichen, matt, rg, winkel) {
    const c = g.canvas, F = f(farbe), rn = zufall(lp * 13 + seite.charCodeAt(0));
    if (PX) {
      const b = zeichen ? 37 : 30; g = raster(c, 48, 13, 1, b / 2); g.globalAlpha = 1;
      kasten(g, 1, 0, b - 2, 13, TINTE); kasten(g, 0, 1, b, 11, TINTE); kasten(g, 1, 1, 9, 11, matt ? '#5c6079' : F); kasten(g, 10, 1, b - 11, 8, matt ? '#8d93a8' : '#ffffff'); wappen(g, 2, 3, seite, '#ffffff');
      const w = breite(lp); pixelText(g, lp, 11 + Math.floor((17 - w) / 2) + (w < 17 ? 1 : 0), 1, lp < 35 ? '#dc2f3c' : TINTE); if (zeichen) pixelText(g, zeichen === '+' ? '+' : zeichen, 30, 1, '#a8643c');
      kasten(g, 10, 9, b - 11, 1, TINTE); kasten(g, 10, 10, b - 11, 2, '#5c6079'); kasten(g, 10, 10, Math.max(1, Math.round((b - 11) * lp / 100)), 2, lp < 35 ? '#ff6a4a' : '#5dbb3f');
      if (rg) { kasten(g, b, 1, 9, 11, TINTE); winkelPx(g, b + 1, 2, rg, '#ffd52e'); }
    } else if (AM) {
      const b = zeichen ? 46 : 39; g = raster(c, 54, 17, .5, b / 2); g.globalAlpha = 1; const M = matt ? ['#bbbbbb', '#777777', '#222233'] : undefined;
      platte(g, 0, 0, b, 17, false, M); platte(g, 2, 2, 13, 13, true, ['#bbbbbb', F, '#111122']); wappen(g, 5, 5, seite, '#eeeedd'); platte(g, 16, 2, b - 18, 10, true, ['#bbbbbb', '#111122', '#333344']);
      const w = breite(lp); pixelText(g, lp, 18 + ((17 - w) >> 1), 3, lp < 35 ? '#ee7755' : '#ffbb33'); if (zeichen) pixelText(g, zeichen, 37, 3, '#66ddaa');
      kasten(g, 16, 13, b - 18, 2, '#111122'); kasten(g, 16, 13, Math.max(1, Math.round((b - 18) * lp / 100)), 2, lp < 35 ? '#bb4433' : '#22aa77'); if (rg) { platte(g, b, 2, 11, 13); winkelPx(g, b + 3, 5, rg, '#885500'); }
    } else if (BL) {
      g.globalAlpha = matt ? .6 : 1; const K = [[8, 9], [182, 7], [184, 70], [7, 71]]; g.fillStyle = '#fbf9f2'; g.fillRect(8, 8, 175, 62); schraffur(g, 11, 11, 54, 57, rn, F, 4); strich(g, K, rn, 3.5, '#34343c', true);
      const Z = seite === 'B' ? [[38, 15], [58, 39], [38, 64], [18, 39]] : [[38, 17], [58, 60], [18, 60]]; g.fillStyle = F; g.beginPath(); for (const p of Z) g.lineTo(...p); g.fill(); strich(g, Z, rn, 3, '#25252c', true);
      handText(g, lp, zeichen ? 106 : 124, 35, 31, lp < 35 ? '#b8281e' : '#222228', 5.5, rn); if (zeichen) handText(g, zeichen, 163, 36, 24, '#444', 5, rn); strich(g, [[72, 61], [72 + 104 * lp / 100, 61]], rn, 6, F);
      if (rg) { g.fillStyle = '#fbf9f2'; g.beginPath(); g.arc(228, 40, 31, 0, 7); g.fill(); strich(g, Array.from({ length: 13 }, (_, i) => [228 + 31 * Math.cos(i * .524), 40 + 31 * Math.sin(i * .524)]), rn, 3); g.save(); g.filter = 'grayscale(1) brightness(.45)'; winkel(g, 228, 40, rg); g.restore(); }
    } else { // indie: runde helle Marke mit weichem Schatten
      g.globalAlpha = matt ? .6 : 1; g.save(); g.shadowColor = '#4a3a5a66'; g.shadowBlur = 7; g.shadowOffsetY = 3; g.fillStyle = '#fffaf2'; g.beginPath(); g.roundRect(8, 8, 174, 58, 29); g.fill(); g.restore();
      g.fillStyle = F; g.beginPath(); g.arc(37, 37, 25, 0, 7); g.fill(); g.fillStyle = '#fffaf2'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#fffaf2'; g.beginPath(); for (const p of seite === 'B' ? [[37, 24], [49, 37], [37, 50], [25, 37]] : [[37, 25], [49, 46], [25, 46]]) g.lineTo(...p); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = lp < 35 ? '#d2483c' : '#4a3f55'; g.font = '700 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lp, zeichen ? 102 : 118, 36); if (zeichen) { g.fillStyle = '#c98a3a'; g.fillText(zeichen, 156, 34); }
      g.fillStyle = '#e6dcd6'; g.beginPath(); g.roundRect(72, 56, 92, 5, 3); g.fill(); g.fillStyle = lp < 35 ? '#e2604f' : '#7cbf7a'; g.beginPath(); g.roundRect(72, 56, Math.max(5, .92 * lp), 5, 3); g.fill();
      if (rg) { g.fillStyle = '#6a5a7a'; g.beginPath(); g.arc(222, 37, 29, 0, 7); g.fill(); g.save(); g.translate(222, 37); g.scale(.72, .72); winkel(g, 0, 0, rg); g.restore(); }
    }
  }

  /** Übrige Beschriftungen auf der Karte: Text, Hausmarken, Fragezeichen */
  function zeichnung(c, was, s = '?', farbe = '#c9c4ba', ziel = false) {
    const rn = zufall(String(s).length * 97 + 5); let g = c.getContext('2d');
    if (PX || AM) {
      const k = AM ? .5 : 1;
      if (was === 'text') { const b = breite(s) + 4; g = raster(c, b, 12, AM ? .75 : 1); for (const [a, d] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) pixelText(g, s, 2 + a, 3 + d, AM ? '#111122' : TINTE); pixelText(g, s, 2, 3, farbe); return; }
      const z = was === 'frage' ? '?' : s, b = Math.max(13, breite(z) + 6), h = AM ? 15 : 13; g = raster(c, b, h, k);
      if (AM) { platte(g, 0, 0, b, h, false, ziel ? ['#eeeedd', '#ffbb33', '#885522'] : undefined); pixelText(g, z, (b - breite(z)) >> 1, 4, '#111122'); kasten(g, 2, h - 3, b - 4, 1, f(farbe)); return; }
      kasten(g, 1, 0, b - 2, h, TINTE); kasten(g, 0, 1, b, h - 2, TINTE); kasten(g, 1, 1, b - 2, h - 2, was === 'frage' ? '#5c6079' : f(farbe)); pixelText(g, z, (b - breite(z)) >> 1, 3, '#ffffff', TINTE); return;
    }
    if (BL) {
      g.clearRect(0, 0, c.width, c.height); g.globalAlpha = 1;
      if (was === 'text') { handText(g, s, 192, 50, 50, '#fbf9f2', 24, zufall(3)); handText(g, s, 192, 50, 50, '#26262c', 8, zufall(3)); return; }
      const m = c.width / 2, r = m * .82, L = Array.from({ length: 15 }, (_, i) => [m + r * Math.cos(i * .449), m + r * Math.sin(i * .449)]); g.fillStyle = '#fbf9f2'; g.beginPath(); g.arc(m, m, r, 0, 7); g.fill(); strich(g, L, rn, 5, was === 'frage' ? '#55555c' : f(farbe)); handText(g, was === 'frage' ? '?' : s, m, m, m * (s.length > 1 ? .62 : .85), '#2a2a30', 6, rn); return;
    }
    if (was === 'text') return;
    const m = c.width / 2; g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#fffaf2'; g.beginPath(); g.arc(m, m, m * .9, 0, 7); g.fill(); g.fillStyle = was === 'frage' ? '#9a90a8' : f(farbe); g.beginPath(); g.arc(m, m, m * .76, 0, 7); g.fill(); g.fillStyle = '#fffaf2'; g.font = `800 ${m * (s.length > 1 ? .75 : 1)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(was === 'frage' ? '?' : s, m, m * 1.05);
  }

  /** Anzeige im Zweikampf als Leinwand. punkt: Grösse eines Rasterpunkts in CSS-Bildpunkten */
  function tafel(el, u, punkt) {
    let c = el.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); el.append(c); } const F = f(u.farbe), zusatz = u.zusatz ?? '';
    if (BL) {
      c.width = 760; c.height = 150; c.style.cssText = 'width:min(380px,94%);height:auto'; const g = c.getContext('2d'), rn = zufall(u.name.length * 31 + 3);
      g.fillStyle = '#fbf9f2'; g.fillRect(8, 8, 744, 134); strich(g, [[8, 9], [752, 7], [750, 141], [9, 143]], rn, 4, '#34343c', true); const n = (s, x, y, h, d, q = '#26262c') => handText(g, s, x + (gross(s).length * 5.4 - 1.4) * h / 12, y, h, q, d, rn);
      n(u.name, 26, 40, 32, 5); handText(g, u.lp + ' LP', 660, 40, 32, '#26262c', 5, rn); n(zusatz, 26, 122, 17, 3, '#66666e'); schraffur(g, 26, 72, 706 * u.lp / 100, 24, rn, F, 5); schraffur(g, 26, 72, 706 * u.lp / 100, 24, rn, F, 7); strich(g, [[26, 71], [732, 72], [731, 97], [25, 96]], rn, 3, '#34343c', true); return;
    }
    const k = AM ? .5 : 1, B = AM ? 330 : 170, H = AM ? 40 : 33; c.width = B; c.height = H; c.style.cssText = `width:${B * k * punkt}px;height:${H * k * punkt}px;image-rendering:pixelated`; const g = c.getContext('2d');
    if (PX) {
      kasten(g, 1, 0, B - 2, H, TINTE); kasten(g, 0, 1, B, H - 2, TINTE); kasten(g, 1, 1, B - 2, H - 2, '#33324a'); kasten(g, 1, 1, B - 2, 1, '#5c6079'); kasten(g, 2, 2, 4, H - 4, F); pixelText(g, u.name, 10, 5, '#ffffff', TINTE); pixelText(g, u.lp + ' LP', B - 5 - breite(u.lp + ' LP'), 5, u.lp < 35 ? '#ff6a4a' : '#ffd52e', TINTE);
      kasten(g, 9, 14, B - 14, 6, TINTE); for (let i = 0; i < 20; i++) kasten(g, 10 + i * (B - 16) / 20, 15, Math.floor((B - 16) / 20) - 1, 4, i * 5 < u.lp ? F : '#5c6079'); for (let i = 0; i * 5 < u.lp; i++) kasten(g, 10 + i * (B - 16) / 20, 15, Math.floor((B - 16) / 20) - 1, 1, '#ffffff'); pixelText(g, zusatz.slice(0, 26), 10, 23, '#c2c8d2');
    } else {
      platte(g, 0, 0, B, H); platte(g, 1, 1, B - 2, H - 2, false, ['#bbbbbb', '#999999', '#555555']); for (const [x, y] of [[4, 4], [B - 6, 4], [4, H - 6], [B - 6, H - 6]]) { kasten(g, x, y, 2, 2, '#333344'); kasten(g, x, y, 1, 1, '#eeeedd'); }
      platte(g, 10, 5, 178, 13, true, ['#eeeedd', '#111122', '#333344']); pixelText(g, u.name, 14, 9, '#ffbb33'); platte(g, 192, 5, 60, 13, true, ['#eeeedd', '#111122', '#333344']); pixelText(g, u.lp + ' LP', 198, 9, u.lp < 35 ? '#ee7755' : '#66ddaa'); platte(g, 256, 5, 64, 13, true, ['#eeeedd', F, '#111122']); wappen(g, 285, 8, u.seite, '#eeeedd');
      platte(g, 10, 21, B - 20, 7, true, ['#eeeedd', '#111122', '#333344']); const w = Math.round((B - 24) * u.lp / 100); for (const [i, q] of [[0, '#ffffff66'], [1, '#ffffff33'], [2, '#0000'], [3, '#0006']]) { kasten(g, 12, 22 + i, w, 1, F); kasten(g, 12, 22 + i, w, 1, q); } pixelText(g, zusatz.slice(0, 50), 12, 30, '#222233');
    }
  }
  return { schild, zeichnung, tafel: art === 'indie' ? null : tafel };
}
