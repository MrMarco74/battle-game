// Einheiten ohne eigenes Modell leihen sich vorläufig das einer ähnlichen. Eintrag löschen, sobald das Modell da ist.
const LEIHT = { pionier: 'kundschafter', sturm: 'kundschafter', haubitze: 'raketen', leger: 'spinne', greifer: 'jaeger', belagerer: 'geschuetz' };
export const bild = typ => LEIHT[typ] ?? typ;
