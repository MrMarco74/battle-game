// Welche Einheit wie klingt. Reine Zuordnung ohne Browser, damit sie sich prüfen lässt; abgespielt wird in app/ton.js.
export const SCHIFFE = new Set(['traeger', 'zerstoerer', 'landungsboot', 'schwarmtraeger', 'kreuzer', 'ponton', 'kanonenboot', 'uboot', 'schwimmdrohne', 'tauchdrohne']);
export const FAHRT = {
  kundschafter: 'fuss', pionier: 'fuss', sturm: 'fuss', haubitze: 'kette', gelaende: 'rad', depot: 'rad', panzer: 'kette', raketen: 'kette', flak: 'kette', berger: 'kette', hubschrauber: 'hubschrauber', drohne: 'drohne',
  ranke: 'wurzel', roller: 'wurzel', pflanze: 'wurzel', sporen: 'wurzel', peitsche: 'wurzel', samen: 'wurzel', herz: 'wurzel',
  landkreuzer: 'kette', schreiter: 'beine', urbaum: 'wurzel',
  traeger: 'schiff', zerstoerer: 'schiff', landungsboot: 'boot', schwarmtraeger: 'schiffsturbine', kreuzer: 'schiffsturbine', ponton: 'boot',
  kanonenboot: 'boot', uboot: 'schiff', schwimmdrohne: 'boot', tauchdrohne: 'schiffsturbine',
  abfangjaeger: 'drohne', bomber: 'drohne', abfangdrohne: 'drohne', bombendrohne: 'drohne',   // eigene Düsenklänge fehlen noch
};
/** Maschinen an Land laufen auf Beinen. */
export const fahrKlang = typ => FAHRT[typ] ?? 'beine';
const SCHWERE = new Set(['haubitze', 'belagerer', 'landkreuzer']);
export const schussKlang = (typ, waffe) => (waffe === 'torpedo' ? 'rakete' : SCHWERE.has(typ) ? 'haubitze' : SCHIFFE.has(typ) && waffe === 'kanone' ? 'schiffsgeschuetz' : waffe);
export const trefferKlang = typ => (SCHIFFE.has(typ) ? 'schiffstreffer' : 'treffer');
export const endeKlang = typ => (SCHIFFE.has(typ) ? 'untergang' : 'explosion');
