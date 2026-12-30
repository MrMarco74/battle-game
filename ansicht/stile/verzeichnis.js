// Verzeichnis der Grafikstile. Reine Daten ohne three.js: das Menü liest es beim Start, die Stildatei kommt erst bei Auswahl.
//   kennung  Name der Datei und Wert in ?stil=
//   fertig   nur diese Stile stehen im Menü, über die Adresse gehen alle
//   ohne3d   bringt eigene Karte und Einzelansicht mit, three.js lädt dann nicht
//   spar     'leicht': auf Handys gilt die Sparstufe, solange niemand etwas anderes einstellt
export const STILE = [
  { kennung: 'retro', name: 'Retro 2D', text: 'Sechseckfelder in Pixelgrafik von schräg oben, dazu ein Bedienpult aus Blech. Ohne 3D, sparsam auf dem Handy.', fertig: true, ohne3d: true, laden: () => import('./retro.js') },
  { kennung: 'tusche', name: 'Tusche', text: 'Feine Federstriche und gedeckte Wasserfarben auf rauem Papier.', fertig: true, laden: () => import('./tusche.js') },
  { kennung: 'papier', name: 'Papier', text: 'Ein Diorama aus Tonpapier und Pappe auf dem Holztisch.', fertig: true, laden: () => import('./papier.js') },
  { kennung: 'voxel', name: 'Voxel', text: 'Eine Welt aus kleinen Würfeln mit klarem Licht und spiegelndem Wasser.', fertig: true, laden: () => import('./voxel.js') },
  { kennung: 'feinpixel', name: 'Feine Pixel', text: 'Detailreiche Pixelgrafik mit fester Farbtafel, Streumustern und dunklen Konturen.', fertig: true, laden: () => import('./feinpixel.js') },
  { kennung: 'comic', name: 'Comic', text: 'Kräftige Tuschelinien, zwei Lichtstufen und Rasterpunkte wie im gedruckten Heft.', fertig: true, laden: () => import('./comic.js') },
  { kennung: 'pixel', name: 'Pixel Art', text: 'Bunte Kacheln, grobe Punkte, feste Farbtafel und dunkle Umrisse.', fertig: true, laden: () => import('./pixel.js') },
  { kennung: 'indie', name: 'Diorama', text: 'Kleine Spielzeugwelt mit weichen Formen, zarten Farben und Tiefenunschärfe.', fertig: true, laden: () => import('./indie.js') },
  { kennung: 'bleistift', name: 'Bleistift', text: 'Schraffuren auf Papier im Skizzenbuch, nur die Parteien tragen Farbe.', fertig: true, laden: () => import('./bleistift.js') },
  { kennung: 'terminal', name: 'Terminal', text: 'Leuchtende Linien auf schwarzem Glas.', fertig: false, laden: () => import('./terminal.js') },
  { kennung: 'amiga', name: 'Heimcomputer', text: 'Wenige Farben, gerasterte Verläufe und Bildzeilen.', fertig: false, laden: () => import('./amiga.js') },
  { kennung: 'vorlage', name: 'Vorlage', text: 'Kopiervorlage für neue Stile, zeigt jeden Einhängepunkt.', fertig: false, laden: () => import('./vorlage.js') },
];

/** Eintrag zur Kennung oder null */
export const finde = kennung => STILE.find(s => s.kennung === kennung) ?? null;

/** Stilblatt aus dem Kleid eines Stils: { variablen: { '--akzent': '#…' }, css: '…' } */
export const kleidtext = ({ variablen = {}, css = '' } = {}) => `:root:root{${Object.entries(variablen).map(([k, v]) => `${k}:${v}`).join(';')}}\n${css}`;

/** Lädt die Stildatei, zieht der Seite das Kleid an und liefert macheStil für Karte und Einzelansicht. Unbekannt: null */
export async function ladeStil(kennung) {
  const e = finde(kennung); if (!e) return null;
  const m = await e.laden();
  document.documentElement.dataset.stil = kennung;
  const b = document.getElementById('stilblatt') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'stilblatt' }));
  b.textContent = kleidtext(m.kleid); return m.macheStil;
}
