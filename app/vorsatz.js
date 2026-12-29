// Vorsatz aller gespeicherten Schlüssel. Die Probefassung hat einen eigenen, damit sie auf derselben Adresse keinen Spielstand der richtigen Fassung anfasst.
import { VERSION } from './version.js';
export const PROBE = VERSION.includes('see-probe');
export const VORSATZ = PROBE ? 'battle-see' : 'battle';
