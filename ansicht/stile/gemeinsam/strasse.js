// Straßen für alle Grafikstile: Der Verlauf kommt fertig als Bild aus asphalt.js, der Stil zeichnet damit seine eigene Fahrbahn in den Boden.
import { BREITE } from '../../strassen.js';

/**
 * Zusatz für den Bodenstoff. Danach liefert weg(p) am Ort p (Weltmaß, xz):
 *   x Abstand zum Rand der Fahrbahn, darauf negativ, in der Mitte -BREITE, weit weg höchstens etwa .6
 *   y Mittelstrich 0 bis 1, auch an Kreuzungen, Kurven und Enden richtig unterbrochen; seine Breite wählt der Stil (mittelstrich, imStrich)
 *   z ruhiges Rauschen für Flicken und ausgefranste Ränder, um .5
 *   w Risse 0 bis 1
 */
export const wegStoff = strasse => ({
  uniforms: { ...strasse.uniforms, wegMass: { value: strasse.mass } },
  kopf: 'uniform sampler2D t_strasse;uniform vec4 wegMass;',
  code: `vec4 weg(vec2 p){vec4 s=texture2D(t_strasse,(p+wegMass.zw)/wegMass.xy);s.x-=${BREITE.toFixed(3)};return s;}\n`,
});
/** 1 auf dem Mittelstrich, mit weichem Rand der Breite fw. g: Ergebnis von weg(), b: halbe Breite des Strichs */
export const mittelstrich = (g, b = '.03') => `(smoothstep(.35,.65,${g}.y)*(1.-smoothstep(${b}-fw*.5,${b}+fw*.5,${g}.x+${BREITE.toFixed(3)})))`;
/** Dasselbe hart, für Pixelstile */
export const imStrich = (g, b = '.03') => `(${g}.y>.5&&${g}.x<${b}-${BREITE.toFixed(3)})`;
