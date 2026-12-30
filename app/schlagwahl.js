// Weltraumwaffen in der Bedienung: Namen, Texte und die Wahl der Richtung. Ohne Oberfläche, damit es sich prüfen lässt.
import { nachbarn } from '../regeln/hex.js';

/** Ohne Waffe: angekündigter Schlag aus einem älteren Spielstand. */
export const WAFFEN = {
  staebe: { name: 'Wolframstäbe', wahl: 'Fünf Felder in einer Linie, dort tödlich für alles am Boden. Daneben passiert nichts. Straßen und Bunker auf der Linie werden zu Trümmern.', gemeldet: 'Wolframstäbe angekündigt. Sie schlagen in einer Runde ein, die Linie ist auf der Karte markiert', ruf: 'Die Wolframstäbe schlagen ein!' },
  laser: { name: 'Orbitallaser', wahl: 'Im Ziel und daneben tödlich für alles am Boden, zwei Felder weiter 50 LP. Danach ist der Boden verbrannt, und Wald daneben ist weg.', gemeldet: 'Orbitallaser angekündigt. Er feuert in einer Runde, das Gebiet ist auf der Karte markiert', ruf: 'Der Orbitallaser feuert!' },
  komet: { name: 'Saatkomet', wahl: '60 LP Schaden im Ziel, 30 daneben. Das Land dort ist danach verseucht, und im Ziel wächst ein neuer Ableger für dich.', gemeldet: 'Ein Saatkomet ist unterwegs. Er schlägt in einer Runde ein, das Gebiet ist auf der Karte markiert', ruf: 'Der Saatkomet schlägt ein!' },
  undefined: { name: 'Orbitalschlag', wahl: '', gemeldet: 'Orbitalschlag angekündigt. Er kommt in einer Runde, das Gebiet ist auf der Karte markiert', ruf: 'Orbitalschlag!' },
};

const mitte = ([x, y]) => [(x + (y & 1) / 2) * Math.sqrt(3), y * 1.5];
/** Achse 0 bis 2, die vom Ziel aus am ehesten auf das angetippte Feld zeigt. So muss niemand genau das Nachbarfeld treffen. */
export function richtungZu(ziel, feld) {
  const m = mitte([ziel.x, ziel.y]), f = mitte([feld.x, feld.y]), dx = f[0] - m[0], dy = f[1] - m[1]; let best = 0, wert = -Infinity;
  nachbarn(ziel.x, ziel.y).forEach((n, i) => { const [a, b] = mitte(n), w = (a - m[0]) * dx + (b - m[1]) * dy; if (w > wert + 1e-9) { wert = w; best = i; } });
  return best % 3;
}
