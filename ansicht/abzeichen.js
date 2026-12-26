// Rangabzeichen: ein bis drei goldene Winkel übereinander, Spitze oben, mittig um (x, y), etwa 52 breit und hoch.
export function winkel(g, x, y, anzahl) {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#ffc94d';
  for (let i = 0; i < anzahl; i++) {
    const h = y - 6 + (i - (anzahl - 1) / 2) * 16;
    g.beginPath(); g.moveTo(x - 22, h + 12); g.lineTo(x, h); g.lineTo(x + 22, h + 12); g.stroke();
  }
}
