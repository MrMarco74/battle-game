import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { macheAuswahl, STANDARD, VORGABE, ORT, SPAR } from '../app/grafikstil.js';
import { STILE, finde, kleidtext } from '../ansicht/stile/verzeichnis.js';

const ort = p => new URL('../' + p, import.meta.url), lies = p => readFileSync(ort(p), 'utf8');
const PROBE = [{ kennung: 'eins', fertig: true }, { kennung: 'leicht', fertig: true, spar: 'leicht' }, { kennung: 'roh', fertig: false }];
const macheLager = (o = {}) => { const m = new Map(Object.entries(o)); return { schreibt: 0, getItem: k => m.get(k) ?? null, setItem(k, v) { this.schreibt++; m.set(k, String(v)); } }; };
const wahl = (adresse = '', lager = macheLager(), mehr = {}) => macheAuswahl({ stile: PROBE, adresse, lager, ...mehr });

test('Ohne Angabe gilt Standard, die gespeicherte Wahl gilt beim nächsten Start', () => {
  const l = macheLager(); assert.equal(wahl('', l).aktuell(), STANDARD);
  assert.equal(wahl('', l).merke('eins'), true); assert.equal(wahl('', l).aktuell().kennung, 'eins');
  assert.equal(wahl('', l).merke('standard'), true); assert.equal(wahl('', l).aktuell(), STANDARD);
});
test('Voreinstellung: gilt ohne und bei ungültiger Wahl, eine gespeicherte Wahl und die Adresse gehen vor', () => {
  const w = (a, o) => wahl(a, macheLager(o), { vorgabe: 'eins' }).aktuell().kennung;
  assert.equal(w('', {}), 'eins'); assert.equal(w('', { [ORT]: 'gibtsnicht' }), 'eins'); assert.equal(w('', { [ORT]: 'standard' }), 'standard'); assert.equal(w('', { [ORT]: 'leicht' }), 'leicht'); assert.equal(w('?stil=standard', {}), 'standard');
  assert.equal(wahl('', macheLager(), { vorgabe: 'roh' }).aktuell(), STANDARD);
  const echt = STILE.find(s => s.kennung === VORGABE); assert.ok(echt?.fertig, VORGABE); assert.equal(macheAuswahl({ stile: STILE, lager: macheLager() }).aktuell(), echt);
});
test('Die Adresse hat Vorrang und ändert die gespeicherte Wahl nicht', () => {
  const l = macheLager({ [ORT]: 'eins' });
  for (const [a, k] of [['?stil=roh', 'roh'], ['?stil=leicht&spar', 'leicht'], ['?stil=standard', 'standard']]) {
    const w = wahl(a, l); assert.equal(w.aktuell().kennung, k); assert.equal(w.fest, true); w.spar(); w.angebot(); assert.equal(w.gespeichert().kennung, 'eins');
  }
  assert.equal(l.schreibt, 0); assert.equal(l.getItem(ORT), 'eins'); assert.equal(wahl('', l).fest, false);
});
test('Unbekanntes und Unfertiges fällt still auf Standard zurück', () => {
  for (const wert of ['gibtsnicht', '', 'roh', '__proto__', '{"a":1}']) assert.equal(wahl('', macheLager({ [ORT]: wert })).aktuell(), STANDARD, wert);
  const w = wahl('?stil=gibtsnicht', macheLager({ [ORT]: 'eins' })); assert.equal(w.aktuell().kennung, 'eins'); assert.equal(w.fest, false);
});
test('Im Menü stehen nur fertige Stile, mit ?stilwahl alle, ohne fertigen Stil gar keine', () => {
  const namen = w => w.angebot().map(s => s.kennung);
  assert.deepEqual(namen(wahl()), ['standard', 'eins', 'leicht']); assert.deepEqual(namen(wahl('?stilwahl')), ['standard', 'eins', 'leicht', 'roh']);
  assert.deepEqual(macheAuswahl({ stile: [PROBE[2]], lager: macheLager() }).angebot(), []);
  const l = macheLager(); assert.equal(wahl('', l).merke('roh'), false); assert.equal(l.schreibt, 0);
  assert.equal(wahl('?stilwahl', l).merke('roh'), true); assert.equal(wahl('?stilwahl', l).aktuell().kennung, 'roh'); assert.equal(wahl('', l).aktuell(), STANDARD);
});
test('Gesperrter oder voller Speicher stört nicht', () => {
  const zu = { getItem() { throw new Error('gesperrt'); }, setItem() { throw new Error('gesperrt'); } }, stumm = { getItem: () => null, setItem() {} };
  assert.equal(wahl('', zu).aktuell(), STANDARD); assert.equal(wahl('', zu).merke('eins'), false); assert.equal(wahl('', null).aktuell(), STANDARD); assert.equal(wahl('', null).merke('eins'), false);
  assert.equal(wahl('', stumm).merke('eins'), false); assert.equal(wahl('?stil=roh', zu).aktuell().kennung, 'roh');
});
test('Sparstufe: Adresse vor Speicher vor Vorgabe, im Standard nie', () => {
  const s = (a, o, handy) => wahl(a, macheLager(o), { handy }).spar();
  assert.equal(s('?stil=eins', {}, true), false); assert.equal(s('?stil=leicht', {}, true), true); assert.equal(s('?stil=leicht', {}, false), false);
  assert.equal(s('?stil=leicht', { [SPAR]: 'aus' }, true), false); assert.equal(s('?stil=eins', { [SPAR]: 'an' }, false), true);
  assert.equal(s('?stil=eins&spar', { [SPAR]: 'aus' }), true); assert.equal(s('?stil=eins&spar=0', { [SPAR]: 'an' }), false); assert.equal(s('?spar', { [SPAR]: 'an' }, true), false);
  const l = macheLager(); wahl('', l).merke('eins', true); assert.equal(wahl('', l).spar(), true); wahl('', l).merke('eins'); assert.equal(wahl('', l).spar(), true); wahl('', l).merke('eins', false); assert.equal(wahl('', l).spar(), false);
});
test('Nach der Wahl lädt die Seite ohne ?stil und ?spar, alles andere bleibt', () => {
  assert.equal(wahl('?stil=roh&spar').ohneStil(), ''); assert.equal(wahl('?stilwahl&stil=roh&x=1').ohneStil(), '?stilwahl&x=1');
});

test('Verzeichnis und Stildateien passen zusammen', () => {
  const K = STILE.map(s => s.kennung); assert.equal(new Set(K).size, K.length); assert.ok(!K.includes('standard'));
  assert.deepEqual(readdirSync(ort('ansicht/stile')).filter(d => d.endsWith('.js') && d !== 'verzeichnis.js').map(d => d.slice(0, -3)).sort(), [...K].sort());
  for (const s of STILE) {
    assert.match(s.kennung, /^[a-z0-9]+$/); assert.ok(s.name && s.text && typeof s.fertig === 'boolean', s.kennung); assert.ok(s.laden.toString().includes(`'./${s.kennung}.js'`), s.kennung);
    const t = lies(`ansicht/stile/${s.kennung}.js`); assert.match(t, /export const kleid\b/, s.kennung); assert.match(t, /export function macheStil\b/, s.kennung);
  }
  assert.equal(finde('gibtsnicht'), null); assert.equal(finde(null), null); assert.ok(!STILE.find(s => s.kennung === 'vorlage').fertig);
});
test('Stildateien kommen nur auf Abruf', () => {
  // Stildateien ändern beim Laden die Shader der ganzen Seite. Nur das Verzeichnis darf sie holen, und nur auf Abruf.
  for (const v of ['app', 'ansicht', 'regeln']) for (const d of readdirSync(ort(v)).filter(d => d.endsWith('.js'))) for (const [, p] of lies(`${v}/${d}`).matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]*stile\/[^'"]*)['"]/g)) assert.match(p, /stile\/verzeichnis\.js$/, d);
  assert.doesNotMatch(lies('ansicht/stile/verzeichnis.js'), /^\s*(import|export .* from)\b/m);
});
test('Kleid: jede gesetzte Variable gibt es im Stilblatt', () => {
  assert.equal(kleidtext({ variablen: { '--a': '1', '--b': '2' }, css: 'p{}' }), ':root:root{--a:1;--b:2}\np{}'); assert.equal(typeof kleidtext(undefined), 'string');
  const css = lies('app/stil.css');
  for (const s of STILE) { const t = lies(`ansicht/stile/${s.kennung}.js`), v = /variablen:\s*\{([^}]*)\}/.exec(t); for (const [, n] of (v?.[1] ?? '').matchAll(/'(--[\w-]+)':/g)) assert.ok(css.includes(`var(${n},`) || css.includes(`var(${n})`) || /:root\{[^}]*/.exec(css)[0].includes(`${n}:`), `${s.kennung}: ${n}`); }
});
test('Eigene Modelle eines Stils haben eine leichte Fassung, sonst fehlen sie ohne Netz', () => {
  if (!existsSync(ort('modelle/stile'))) return;
  for (const k of readdirSync(ort('modelle/stile'))) { assert.ok(finde(k), k); const L = readdirSync(ort(`modelle/stile/${k}`)); for (const d of L) if (/\.glb$/.test(d) && !/_(leicht|fern)\.glb$/.test(d)) assert.ok(L.includes(d.replace('.glb', '_leicht.glb')), `${k}/${d}`); }
});
