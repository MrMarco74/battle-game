// Platz für die Tafeln auf der Karte: Buchstaben der Gebäude weichen den Schildern der Einheiten aus, damit beides lesbar bleibt.
// Ein Kasten ist [links, oben, breite, höhe] samt schwarzem Rand.
const VERSATZ = []; for (let y = -26; y <= 28; y++) for (let x = -18; x <= 18; x++) VERSATZ.push([x, y, Math.hypot(x, y * (y > 0 ? 1.6 : 1))]);
VERSATZ.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
export const ueberdeckt = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
/** Nächster freier Platz am Wunschort. Ist ringsum alles belegt, der mit der kleinsten Überdeckung. */
export function platz([x, y, w, h], belegt) {
  const nah = belegt.filter(k => ueberdeckt([x - 18, y - 26, w + 36, h + 54], k)); let best = [x, y], wenig = Infinity;
  for (const [dx, dy] of nah.length ? VERSATZ : []) { let s = 0; for (const k of nah) s += ueberdeckt([x + dx, y + dy, w, h], k); if (s < wenig) { wenig = s; best = [x + dx, y + dy]; if (!s) break; } }
  return best;
}
