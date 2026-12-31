// Rechnet den Computergegner neben der Oberfläche, damit die Karte flüssig bleibt.
import './ersatz.js'; // zuerst: Ältere Browser brauchen die Ersatzfunktionen auch hier
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
onmessage = ({ data: { nr, D, art, zustand, stufe, saat } }) => {
  try { postMessage({ nr, plan: macheBot(D, macheRegeln(D))[art](zustand, stufe, saat) }); } catch (e) { postMessage({ nr, fehler: e.message }); }
};
