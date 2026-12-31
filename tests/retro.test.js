import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { maleBoden } from '../ansicht/stile/retro/boden.js';
import { FARBEN } from '../ansicht/stile/retro/farben.js';
import { GLANZ } from '../ansicht/stile/retro/bild.js'; // wandernde Farbnummern für das Glitzern
import { figuren } from '../ansicht/stile/retro/duell.js';
import { macheStil } from '../ansicht/stile/retro.js';

const ort = p => new URL('../' + p, import.meta.url), json = p => JSON.parse(readFileSync(ort(p), 'utf8'));
const T = json('ansicht/stile/retro/tafel.json'), einheiten = json('daten/einheiten.json'), orte = t => T[t].orte ?? T[t];
const karten = readdirSync(ort('daten/missionen')).filter(f => f.endsWith('.json')).map(f => [f, json('daten/missionen/' + f)]);
const boden = m => maleBoden({ W: m.breite, H: m.hoehe, gelaende: m.gelaende, gruen: m.gruen, gebaeude: m.gebaeude ?? [] });

test('Retro 2D: jede Einheit hat sechs Richtungen und zwei Großbilder', () => {
  for (const typ of Object.keys(einheiten)) {
    for (let r = 0; r < 6; r++) assert.ok(orte('tafel')[`${typ}_${r}`], `${typ}_${r}`);
    for (const r of [0, 1]) assert.ok(orte('gross')[`${typ}_${r}`], `gross ${typ}_${r}`);
  }
});
test('Retro 2D: Bilder liegen ganz in der Tafel', () => {
  for (const t of ['tafel', 'gross', 'gang', 'duell']) { const b = readFileSync(ort(`ansicht/stile/retro/${t}.png`)), w = b.readUInt32BE(16), h = b.readUInt32BE(20); for (const [n, [x, y, bw, bh]] of Object.entries(orte(t))) assert.ok(x >= 0 && y >= 0 && x + bw <= w && y + bh <= h, `${t} ${n}`); }
});
test('Retro 2D: jede Karte lässt sich malen, nur mit bekannten Farben und vorhandenen Bildern', () => {
  for (const [name, m] of karten) {
    const b = boden(m), farben = new Set(b.p); assert.equal(b.p.length, b.w * b.h, name);
    for (const f of farben) assert.ok(FARBEN[f & 127] || GLANZ.includes(f & 127), `${name}: Farbe ${f}`);
    for (const d of b.dinge) assert.ok(orte('tafel')[d.name], `${name}: ${d.name}`);
  }
});
test('Retro 2D: gleiche Karte, gleiches Bild', () => { const m = karten.find(([f]) => f === 's4.json')[1], a = boden(m), b = boden(m); assert.deepEqual(a.p, b.p); assert.deepEqual(a.dinge, b.dinge); });
test('Retro 2D: Narben ändern den Boden nur am getroffenen Feld, mit bekannten Farben, Wasser bleibt', () => {
  const G = Array.from({ length: 9 }, () => 'EEEEEEEEE'); G[4] = 'EEEEWEEEE'; G[2] = 'EE~EEEEEE';
  const male = narben => maleBoden({ W: 9, H: 9, gelaende: G, gebaeude: [], narben }), ohne = male([]), anders = b => { let n = 0; for (let i = 0; i < b.p.length; i++) if (b.p[i] !== ohne.p[i]) n++; return n; };
  assert.equal(anders(maleBoden({ W: 9, H: 9, gelaende: G, gebaeude: [] })), 0);
  for (const waffe of ['staebe', 'laser']) {
    const b = male([{ x: 6, y: 6, waffe }]), n = anders(b); assert.ok(n > 60, `${waffe}: ${n}`); assert.ok(n < b.p.length / 10, `${waffe}: ${n}`);
    for (const f of new Set(b.p)) assert.ok(FARBEN[f & 127] || GLANZ.includes(f & 127), `${waffe}: Farbe ${f}`); for (const d of b.dinge) assert.ok(orte('tafel')[d.name], d.name);
    const ufer = male([{ x: 3, y: 2, waffe }]); assert.ok(anders(ufer) > 60); assert.ok(ohne.klasse.includes(5)); assert.ok(ufer.p.every((f, i) => ohne.klasse[i] !== 5 || f === ohne.p[i]), waffe + ': Wasser neben dem Ufer');
  }
});
test('Retro 2D bringt Karte und Einzelansicht selbst mit', () => { assert.equal(typeof macheStil.ansicht, 'function'); assert.equal(typeof macheStil.vitrine, 'function'); assert.equal(macheStil({}), null); });
test('Retro 2D: jede Einheit steht in der Gegenüberstellung, Schrittbilder sind vollständig', () => {
  for (const typ of Object.keys(einheiten)) assert.ok(orte('duell')[typ], `duell ${typ}`);
  const gang = Object.keys(orte('gang')), typen = new Set(gang.map(n => n.replace(/_\d_\d$/, ''))); assert.equal(gang.length, typen.size * 12);
  for (const typ of typen) { assert.ok(einheiten[typ], typ); for (let r = 0; r < 6; r++) for (const k of [1, 2]) assert.ok(orte('gang')[`${typ}_${r}_${k}`], `${typ}_${r}_${k}`); }
});
test('Retro 2D: je 20 Lebenspunkte eine Figur, wer lebt, zeigt mindestens eine', () => {
  assert.deepEqual([100, 81, 80, 21, 20, 1, 0, -5].map(l => figuren(l)), [5, 5, 4, 2, 1, 1, 0, 0]); assert.deepEqual([300, 1, 0].map(l => figuren(l, true)), [1, 1, 0]);
});
test('Retro 2D lädt kein three.js: weder app.js noch der Stil binden die 3D-Ansicht fest ein', () => {
  const gesehen = new Set(), geh = p => { if (gesehen.has(p)) return; gesehen.add(p); for (const [, ziel] of readFileSync(ort(p), 'utf8').matchAll(/^import\s[^;]*?from '([^']+)'/gm)) { assert.notEqual(ziel, 'three', p); geh(new URL(ziel, 'file:///' + p).pathname.slice(1)); } };
  geh('app/app.js'); geh('ansicht/stile/retro.js'); assert.ok(gesehen.has('ansicht/stile/retro/duell.js') && !gesehen.has('ansicht/karte.js'));
});
