// Erfahrung, Ränge und Namen der Einheiten. Reine Daten und Funktionen.
export const RAENGE = ['Rekrut', 'Erfahren', 'Veteran', 'Elite', 'Legende'];
export const SCHWELLEN = [0, 100, 300, 700, 1500];
export const JE_RANG = 5; // Prozent Angriff und Verteidigung
export const EP = { abschuss: 30, einnehmen: 60, transport: 15 }; // dazu 1 je angerichtetem oder repariertem LP
export const VETERAN = 2; // ab hier mit Namen
export const ELITE = 3; // höher wächst der Kampfbonus nicht; eine Legende bekommt dafür eine zweite Spezialität

/** Kampfbonus in Prozent. */
export const bonus = u => JE_RANG * Math.min(ELITE, rang(u));

/** Rang 0 bis 4. Ältere Spielstände kennen keine Erfahrung, das zählt als 0. */
export const rang = u => { let r = 0; while (r < 4 && (u.ep ?? 0) >= SCHWELLEN[r + 1]) r++; return r; };

// Im Spielstand steht nur die Nummer des Namens, nie der Text.
const NAMEN = {
  A: ['Grauer Wolf', 'Alte Eiche', 'Letzte Wache', 'Eisenherz', 'Morgenrot', 'Nordstern', 'Rostiger Nagel', 'Sturmvogel', 'Langer Atem', 'Stiller Hammer', 'Glückspilz', 'Feuertaufe', 'Zäher Hund', 'Blaue Stunde', 'Dicker Brocken', 'Nachtlicht', 'Lindwurm', 'Donnerkeil', 'Heimweh', 'Steinbock', 'Kupferkopf', 'Zweiter Frühling', 'Rauer Wind', 'Sonntagskind'],
  B: ['Kern 17', 'Echo Neun', 'Nullzeit', 'Kalter Takt', 'Rotfilter', 'Letzte Schleife', 'Prüfsumme', 'Schwarzes Lot', 'Dauerstrom', 'Leerlauf', 'Stahlzahl', 'Vektor Elf', 'Grenzwert', 'Blinder Fleck', 'Taktgeber', 'Restwärme', 'Signal Rot', 'Achse Null', 'Endlosband', 'Messfehler', 'Siebte Kopie', 'Totmann', 'Gegenprobe', 'Kaltstart'],
};
export const nameVon = u => {
  if (!Number.isSafeInteger(u.name) || u.name < 0) return null;
  const L = NAMEN[u.seite], n = Math.floor(u.name / L.length);
  return L[u.name % L.length] + (n ? ` ${n + 1}` : '');
};
