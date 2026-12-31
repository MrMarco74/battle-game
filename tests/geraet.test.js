import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { macheAuswahl } from '../app/grafikstil.js';
import { STILE } from '../ansicht/stile/verzeichnis.js';
const lies = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

function lauf(getContext, language = 'de-DE', search = '') {
  const horcher = [], teil = () => ({ kinder: [], appendChild(k) { this.kinder.push(k); }, getContext }), blatt = teil();
  const c = vm.createContext({ document: { getElementById: () => blatt, createElement: teil, createTextNode: t => t }, addEventListener: (n, f) => horcher.push([n, f]), location: { search }, navigator: { language } });
  c.self = c; vm.runInContext(lies('app/geraet.js'), c); return { c, blatt, horcher };
}
const gut = (chip = 'Adreno (TM) 660') => ({ RENDERER: 1, getParameter: n => (n === 1 ? 'WebKit WebGL' : chip), getExtension: n => (n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 2 } : null) });
test('ohne WebGL 2 startet das Spiel in „Retro 2D“ statt mit schwarzem Bild', () => {
  for (const g of [() => null, n => (n === 'webgl2' ? null : gut()), () => { throw new Error('gesperrt'); }]) { const { c } = lauf(g); assert.equal(c.battleOhne3d, true); assert.equal(c.battleGeraet, undefined); }
  for (const adresse of ['', '?stil=voxel', '?stil=standard']) {
    const w = macheAuswahl({ stile: STILE, adresse, lager: { getItem: () => 'voxel' }, nur2d: true });
    assert.equal(w.aktuell().kennung, 'retro', adresse); assert.deepEqual(w.angebot().map(s => s.kennung), ['retro']);
  }
});
test('mit WebGL 2 bleibt alles still, erst ein gescheiterter Start meldet sich', () => {
  const { c, blatt, horcher: [[art, f]] } = lauf(() => gut()); assert.equal(c.battleOhne3d, undefined); assert.equal(blatt.kinder.length, 0); assert.equal(art, 'error');
  f({ target: { tagName: 'IMG' } }); assert.equal(c.battleGeraet, undefined);
  c.battle = {}; f({ target: c }); assert.equal(c.battleGeraet, undefined, 'läuft das Spiel, meldet es seine Fehler selbst');
  delete c.battle; f({ target: { tagName: 'SCRIPT' } }); assert.equal(c.battleGeraet, 'start'); assert.match(blatt.kinder[0].innerHTML, /zu alt/);
});
test('die Meldung spricht die Sprache des Browsers oder der Adresse', () => {
  for (const [s, a, muster] of [['en-US', '', /too old/], ['fr', '', /too old/], ['de', '?sprache=en', /too old/], ['en', '?sprache=de', /zu alt/]]) { const { c, blatt, horcher } = lauf(() => gut(), s, a); horcher[0][1]({ target: { tagName: 'SCRIPT' } }); assert.match(blatt.kinder[0].innerHTML, muster); }
});
test('Prüfung läuft vor dem Spiel, in altem JavaScript, und das Spiel hält sich daran', () => {
  const h = lies('index.html'), i = h.indexOf('<script src="app/geraet.js">'); assert.ok(i > h.indexOf('id="blatt"') && i < h.indexOf('src="app/app.js"'));
  assert.doesNotMatch(lies('app/geraet.js').replace(/\/\/.*$/gm, ''), /=>|\b(const|let|class)\b|`|\?\.|\?\?/);
  assert.match(lies('app/app.js'), /if \(self\.battleGeraet\) return/); assert.match(lies('app/app.js'), /nur2d: Boolean\(self\.battleOhne3d\), schwach: Boolean\(self\.battleSchwach\)/);
});
test('schwache Grafikchips werden am Namen erkannt, andere nicht', () => {
  const schwach = chip => lauf(() => gut(chip)).c.battleSchwach === true;
  for (const c of ['Adreno (TM) 330', 'ANGLE (Qualcomm, Adreno (TM) 330, OpenGL ES 3.0)', 'Adreno (TM) 305', 'Adreno (TM) 505', 'Mali-T628', 'Mali-T720']) assert.equal(schwach(c), true, c);
  for (const c of ['Adreno (TM) 530', 'Adreno (TM) 660', 'Adreno (TM) 750', 'Mali-T880', 'Mali-G71', 'Mali-G310', 'Apple GPU', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080)', 'Mesa Intel(R) UHD Graphics 620', 'AMD Radeon RX 330']) assert.equal(schwach(c), false, c);
  const offen = { RENDERER: 1, getParameter: () => 'Adreno (TM) 330', getExtension: () => null }; assert.equal(lauf(() => offen).c.battleSchwach, true, 'Name ohne Umweg');
});
test('auf schwachen Geräten ist „Retro 2D“ nur voreingestellt, die eigene Wahl und die Adresse gehen vor', () => {
  const lager = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; }, w = (l, adresse = '') => macheAuswahl({ stile: STILE, adresse, lager: l, handy: true, schwach: true });
  const l = lager(); assert.equal(w(l).aktuell().kennung, 'retro'); assert.equal(l.m.size, 0, 'nichts wird gespeichert');
  assert.deepEqual(w(l).angebot(), macheAuswahl({ stile: STILE }).angebot(), 'alle Stile bleiben wählbar');
  for (const k of ['voxel', 'standard', 'comic']) { const q = lager(); assert.equal(w(q).merke(k), true); assert.equal(w(q).aktuell().kennung, k); }
  assert.equal(w(l, '?stil=voxel').aktuell().kennung, 'voxel');
  assert.equal(macheAuswahl({ stile: STILE, lager: lager() }).aktuell().kennung, 'voxel', 'sonst bleibt es bei der bisherigen Vorgabe');
});
test('scheitert 3D erst später, führt die Adresse nach „Retro 2D“, ohne die Wahl zu ändern', () => {
  assert.equal(macheAuswahl({ stile: STILE, adresse: '?sprache=en&stil=voxel&spar' }).mitStil('retro'), '?sprache=en&stil=retro');
});
