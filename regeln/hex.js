// Versetzte Reihen: jede ungerade Reihe liegt ein halbes Feld weiter rechts.
// Die Reihenfolge der Richtungen ist fest, sie entscheidet bei Gleichstand.
const GERADE = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
const UNGERADE = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];

export const nachbarn = (x, y) => (y % 2 ? UNGERADE : GERADE).map(([a, b]) => [x + a, y + b]);

export function abstand(x1, y1, x2, y2) {
  const q1 = x1 - (y1 - y1 % 2) / 2, q2 = x2 - (y2 - y2 % 2) / 2;
  const dq = q1 - q2, dr = y1 - y2;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}
