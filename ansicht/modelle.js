// Fassungen eines Modells: gewohnte Datei, gröbere Stufen und die eigene eines Grafikstils.
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js';

/**
 * Ladewege für den Haken lade(n, laden, stufe, eigen) eines Stils, jeder lädt erst beim Aufruf:
 *   laden()       gewohnte Fassung, auf Handys die leichte
 *   stufe(s)      bestimmte Stufe der gewohnten Fassung: '', '_leicht' oder '_fern'
 *   eigen(s?)     modelle/stile/<kennung>/<n>.glb, auf Handys und in der Sparstufe zuerst <n>_leicht.glb
 */
export function fassungen(ort, kennung, n, leicht) {
  const hole = pfad => new GLTFLoader().loadAsync(`${ort}${pfad}.glb`), da = `stile/${kennung}/${n}`;
  return [() => hole(n + (leicht ? '_leicht' : '')), s => hole(n + s), s => (s !== undefined ? hole(da + s) : leicht ? hole(da + '_leicht').catch(() => hole(da)) : hole(da))];
}
