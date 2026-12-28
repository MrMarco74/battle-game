// Rangabzeichen: ein bis drei goldene Winkel übereinander, Spitze oben, mittig um (x, y), etwa 52 breit und hoch.
// Die Legende (4) trägt statt der Winkel einen Stern.
export function winkel(g, x, y, anzahl) {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#ffc94d';
  if (anzahl > 3) {
    g.fillStyle = '#ffc94d'; g.beginPath();
    for (let i = 0; i < 10; i++) { const w = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 27; g.lineTo(x + r * Math.cos(w), y + 2 + r * Math.sin(w)); }
    g.closePath(); g.fill(); return;
  }
  for (let i = 0; i < anzahl; i++) {
    const h = y - 6 + (i - (anzahl - 1) / 2) * 16;
    g.beginPath(); g.moveTo(x - 22, h + 12); g.lineTo(x, h); g.lineTo(x + 22, h + 12); g.stroke();
  }
}
