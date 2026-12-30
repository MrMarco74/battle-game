// Die gemeinsame Farbtafel des Stils „Retro 2D“. Boden, Bauten, Einheiten, Zeichen und Pult benutzen nur diese Farben.
// werkzeuge/retro/tafel.py liest dieselbe Stelle: Zwischen den Marken steht deshalb reines JSON.
export const RAMPEN = /*JSON*/{
  "gras": [[34,44,24],[50,62,28],[66,82,34],[84,102,42],[104,122,52],[128,142,66],[156,162,92]],
  "wald": [[14,26,18],[24,42,24],[36,60,30],[52,80,38],[76,104,50]],
  "erde": [[36,26,20],[58,42,30],[82,60,42],[106,80,56],[132,104,74],[160,132,98],[188,162,124],[212,190,150]],
  "stahl": [[14,16,20],[28,32,38],[44,50,58],[62,70,78],[84,92,100],[108,116,122],[136,144,148],[168,174,174],[206,210,206]],
  "beton": [[48,44,40],[70,66,60],[94,88,80],[122,116,104],[150,142,128],[182,174,156]],
  "wasser": [[14,30,46],[20,42,62],[28,58,80],[40,78,100],[62,104,122],[100,146,152],[172,200,192]],
  "blau": [[16,26,82],[28,52,140],[44,90,204],[88,146,244],[168,208,255]],
  "rot": [[74,12,14],[132,24,20],[196,42,28],[238,92,58],[255,172,132]],
  "freund": [[10,48,48],[18,88,82],[34,142,124],[84,200,170],[182,242,214]],
  "pflanze": [[34,74,20],[58,120,26],[102,176,40],[166,222,82]],
  "khaki": [[24,28,26],[44,54,46],[74,88,72],[112,126,102],[160,170,138],[220,222,186]],
  "rost": [[96,44,28],[138,66,40],[176,96,62]],
  "gelb": [[196,130,30],[250,204,76]],
  "hell": [[244,238,216]],
  "violett": [[52,38,62],[84,62,92],[124,94,126]],
  "schwarz": [[6,7,9]]
}/*ENDE*/;
/** Alle Farben hintereinander und je Reihe die Nummern darin, dunkel zuerst. */
export const FARBEN = Object.values(RAMPEN).flat();
export const NR = {}; { let i = 0; for (const [k, r] of Object.entries(RAMPEN)) { NR[k] = r.map(() => i++); } }
/** Besondere Werte in den Bildtafeln (gespeichert wird Nummer mal drei als Grauwert). */
export const SCHATTEN = 82, LEER = 84;
export const SCHWARZ = NR.schwarz[0], HELL = NR.hell[0];
