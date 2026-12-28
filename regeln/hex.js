// Versetzte Reihen: jede ungerade Reihe liegt ein halbes Feld weiter rechts.
// Die Reihenfolge der Richtungen ist fest, sie entscheidet bei Gleichstand.
const GERADE = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
const UNGERADE = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];

export const nachbarn = (x, y) => (y % 2 ? UNGERADE : GERADE).map(([a, b]) => [x + a, y + b]);

const wuerfel = (x, y) => { const q = x - (y - y % 2) / 2; return [q, y, -q - y]; };
function linie(a, b, e) {
  const n = Math.max(...a.map((v, i) => Math.abs(v - b[i]))), L = [];
  for (let i = 1; i < n; i++) {
    const p = a.map((v, k) => v + (b[k] - v) * i / n + e[k]), r = p.map(Math.round), d = r.map((v, k) => Math.abs(v - p[k]));
    if (d[0] > d[1] && d[0] > d[2]) r[0] = -r[1] - r[2]; else if (d[1] > d[2]) r[1] = -r[0] - r[2];
    L.push([r[0] + (r[1] - (r[1] & 1)) / 2, r[1]]);
  }
  return L;
}
/**
 * Die Felder zwischen zwei Feldern, ohne Anfang und Ende, in zwei Fassungen: Läuft die Linie genau
 * auf einer Kante, liegt sie einmal auf der einen und einmal auf der anderen Seite.
 */
export function dazwischen(x1, y1, x2, y2) {
  const a = wuerfel(x1, y1), b = wuerfel(x2, y2), e = [1e-4, 2e-4, -3e-4];
  return [linie(a, b, e), linie(a, b, e.map(v => -v))];
}

export function abstand(x1, y1, x2, y2) {
  const q1 = x1 - (y1 - y1 % 2) / 2, q2 = x2 - (y2 - y2 % 2) / 2;
  const dq = q1 - q2, dr = y1 - y2;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}
