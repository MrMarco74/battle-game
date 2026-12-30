// Baut die Probekarte „Inselmeer“: node werkzeuge/inselmeer.mjs
// Beschrieben ist nur die Hälfte der Menschen, die andere entsteht durch Drehen um die Kartenmitte. So sind beide Seiten gleich.
import { writeFileSync } from 'node:fs';
import { nachbarn } from '../regeln/hex.js';
const W = 14, H = 20, drehe = ([x, y]) => [W - 1 - x, H - 1 - y];
const ufer = [ // Heimatufer, Zeilen 16 bis 19
  '~GAAAEWEWAAAG~',
  '~WEEEEEEEEEEWE',
  'GEEWEESEEWEEEG',
  'GGWEEEEEEEWGGG',
];
const inseln = { // Feld: Gelände
  '1,9': 'G', '2,9': 'E', '1,8': 'W', '2,8': 'A', '3,8': 'E', '3,9': 'A', '2,10': 'A', '3,10': 'A', // Westinsel, die Ostinsel ist ihr Gegenstück
  '4,13': 'E', '4,12': 'A', '5,12': 'W', '3,13': 'G', '5,13': 'A', '4,14': 'A', '5,14': 'E', // Vorinsel
};
const F = Array.from({ length: H }, () => Array(W).fill('M'));
const setze = (x, y, c) => { F[y][x] = c; const [a, b] = drehe([x, y]); F[b][a] = c; };
ufer.forEach((r, i) => [...r].forEach((c, x) => setze(x, 16 + i, c)));
for (const [q, c] of Object.entries(inseln)) setze(...q.split(',').map(Number), c);
// Rund um jedes Land liegt ein Ring flachen Wassers
const land = F.map(r => r.map(c => !'M~'.includes(c)));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (F[y][x] === 'M' && nachbarn(x, y).some(([a, b]) => land[b]?.[a])) F[y][x] = '~';
const bau = [['hq', 7, 19], ['fabrik', 4, 18], ['hafen', 6, 16]], frei = [['fabrik', 2, 9], ['mine', 4, 13]];
const A = [['kundschafter', 4, 17], ['kundschafter', 9, 17], ['panzer', 6, 18], ['gelaende', 8, 17], ['hubschrauber', 6, 17], ['landungsboot', 3, 15], ['landungsboot', 9, 15], ['zerstoerer', 6, 14], ['traeger', 7, 15], ['kanonenboot', 4, 15], ['uboot', 8, 14], ['abfangjaeger', 7, 17], ['bomber', 5, 18]];
const B = [['berger', 4, 17], ['berger', 9, 17], ['roboter', 6, 18], ['jaeger', 8, 17], ['drohne', 6, 17], ['ponton', 3, 15], ['ponton', 9, 15], ['kreuzer', 6, 14], ['schwarmtraeger', 7, 15], ['schwimmdrohne', 4, 15], ['tauchdrohne', 8, 14], ['abfangdrohne', 7, 17], ['bombendrohne', 5, 18]];
const an = (L, seite, dreh) => L.map(([n, x, y]) => { const [a, b] = dreh ? drehe([x, y]) : [x, y]; return { n, seite, x: a, y: b }; });
const zeile = o => '    ' + JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
const g = [...an(bau, 'A'), ...an(bau, 'B', true), ...an(frei, null), ...an(frei, null, true)].map(({ n, ...r }) => zeile({ art: n, ...r }));
const e = [...an(A, 'A'), ...an(B, 'B', true)].map(({ n, ...r }) => zeile({ typ: n, ...r }));
writeFileSync(new URL('../daten/karten/inselmeer.json', import.meta.url), `{
  "name": "Probekarte: Inselmeer",
  "breite": ${W},
  "hoehe": ${H},
  "material": 400,
  "beginn": "wechsel",
  "gelaende": [
${F.map(r => `    "${r.join('')}"`).join(',\n')}
  ],
  "gebaeude": [
${g.join(',\n')}
  ],
  "einheiten": [
${e.join(',\n')}
  ]
}
`);
