// Baut die Probekarte „Kronwerk“: node werkzeuge/kronwerk.mjs
// Beschrieben ist nur die Hälfte unten (Seite A), die andere entsteht durch Drehen um die Kartenmitte. So sind beide Seiten gleich.
// Truppen und Startmaterial hängen an der Partei, nicht an der Seite: So lässt sich jede Paarung spielen.
import { writeFileSync } from 'node:fs';
const W = 14, H = 18, drehe = (x, y) => [W - 1 - x, H - 1 - y];
const halb = [ // Zeilen 9 bis 17
  'EWGGEEGGGEEWEE',
  'EEGGWEEGGEEEWE',
  'EEEWEEEEWEEEEE',
  'WEEEEVEEEEEGGE',
  'WWEEEEEEEWEEGE',
  'EEEEGEEEEEEEEE',
  'EWEEEEEEPEEEWW',
  'GWEEEEEEPEEEWG',
  'GGEEEEEEPEEEGG',
];
const oben = [...halb].reverse().map(r => [...r].reverse().join(''));
const bau = [['hq', 7, 17], ['fabrik', 4, 16]], sonder = [9, 13], frei = [['mine', 2, 12], ['fabrik', 12, 11]], sperren = [[10, 9], [5, 9]];
const plaetze = [[8, 15], [3, 14], [7, 14], [6, 14], [5, 16], [9, 16], [6, 16]];
// zulage: zusätzliches Material je Runde. Ausgemessen, denn Pflanzen schlafen jede dritte Runde und haben die kleinste Reichweite.
const aufstellung = {
  menschen: { material: 300, truppen: ['kundschafter', 'kundschafter', 'gelaende', 'panzer', 'raketen', 'flak', 'pionier'] },
  maschinen: { material: 300, zulage: 25, truppen: ['berger', 'berger', 'jaeger', 'roboter', 'geschuetz', 'abwehr', 'spinne'] },
  pflanzen: { material: 900, zulage: 300, truppen: ['ranke', 'ranke', 'roller', 'pflanze', 'sporen', 'peitsche', 'herz'] },
};
const parteien = { A: 'menschen', B: 'maschinen' }, werk = { A: 'ruestungswerk', B: 'kernschmiede' };
const zeile = o => '    ' + JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
const g = [], e = [];
for (const [s, um] of [['A', (x, y) => [x, y]], ['B', drehe]]) {
  const ort = (x, y) => { const [a, b] = um(x, y); return { x: a, y: b }; };
  for (const [art, x, y] of bau) g.push(zeile({ art, seite: s, ...ort(x, y) }));
  g.push(zeile({ art: werk[s], seite: null, fuer: s, ...ort(...sonder) }));
  for (const [art, x, y] of frei) g.push(zeile({ art, seite: null, ...ort(x, y) }));
  plaetze.forEach(([x, y], i) => e.push(zeile({ typ: aufstellung[parteien[s]].truppen[i], seite: s, ...ort(x, y) })));
}
const sp = sperren.flatMap(([x, y]) => [[x, y], drehe(x, y)]).map(([x, y]) => zeile({ x, y }));
writeFileSync(new URL('../daten/karten/kronwerk.json', import.meta.url), `{
  "name": "Probekarte: Kronwerk",
  "breite": ${W},
  "hoehe": ${H},
  "material": 300,
  "ausbau": true,
  "parteien": ${JSON.stringify(parteien)},
  "aufstellung": {
${Object.entries(aufstellung).map(([p, a]) => `    "${p}": ${JSON.stringify(a)}`).join(',\n')}
  },
  "gelaende": [
${[...oben, ...halb].map(r => `    "${r}"`).join(',\n')}
  ],
  "sperren": [
${sp.join(',\n')}
  ],
  "gebaeude": [
${g.join(',\n')}
  ],
  "einheiten": [
${e.join(',\n')}
  ]
}
`);
