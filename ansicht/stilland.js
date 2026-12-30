// Geländearten, wie die Grafikstile sie kennen. Neuere Arten laufen dort unter der nächstverwandten alten.
const VERWANDT = { M: '~', A: 'S', N: 'H', K: 'S' };
/** Tiefes Meer ist Wasser, Strand ist Sand, ein Hafen ein Bauplatz, ein Krater nackter Boden */
export const stilland = t => VERWANDT[t] ?? t;
