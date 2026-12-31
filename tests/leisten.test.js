import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { kurzfassung, hinweisHtml, tagesstand, tageHtml } from '../app/leisten.js';
import { handystufe } from '../ansicht/stile/retro/ansicht.js';
import { B } from '../ansicht/stile/retro/bild.js';
const lies = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

/** Frische Welt ohne die neueren Funktionen, wie in Chromium 89 */
const alt = () => {
  const c = vm.createContext({ setTimeout, AbortController, AbortSignal: class {} });
  vm.runInContext("for(const C of [Array,String,Object.getPrototypeOf(Int8Array)])delete C.prototype.at;delete Array.prototype.findLast;delete Array.prototype.findLastIndex;delete Object.hasOwn;delete globalThis.structuredClone;class CanvasRenderingContext2D{};globalThis.CanvasRenderingContext2D=CanvasRenderingContext2D", c);
  assert.equal(vm.runInContext("typeof [].at+typeof ''.at+typeof Object.hasOwn+typeof structuredClone", c), 'undefined'.repeat(4));
  vm.runInContext(lies('app/ersatz.js'), c); return t => vm.runInContext(t, c);
};
test('Ersatzfunktionen für ältere Browser', () => {
  const r = alt();
  assert.equal(r("[1,2,3].at(-1)+'abc'.at(-2)+new Uint8Array([7,8]).at(1)+[4].at()"), '3b84'); assert.equal(r('[1].at(5)'), undefined); assert.equal(r('Object.keys([1]).join()'), '0', 'nicht aufzählbar');
  assert.equal(r('[1,2,3,4].findLast(x=>x%2)'), 3); assert.equal(r('[1].findLastIndex(x=>x>1)'), -1);
  assert.equal(r("Object.hasOwn({a:1},'a')&&!Object.hasOwn({},'toString')&&Object.hasOwn(Object.assign(Object.create(null),{b:1}),'b')"), true);
  assert.equal(r('typeof AbortSignal.timeout+typeof CanvasRenderingContext2D.prototype.roundRect'), 'functionfunction');
});
test('Kopie von Spielständen bleibt vollständig', () => {
  const r = alt();
  r("const o={u:undefined,n:null,z:-0,x:NaN,s:new Set([1,{a:2}]),m:new Map([['k',[1,undefined]]]),d:new Date(5),f:new Uint16Array([1,2,300]),l:[,1],g:'t'};o.ring=o;o.zwei=o.s;const k=structuredClone(o)");
  for (const t of ["'u' in k&&k.u===undefined", 'k.n===null', 'Object.is(k.z,-0)&&Number.isNaN(k.x)', 'k!==o&&k.ring===k&&k.zwei===k.s', 'k.s instanceof Set&&k.s.size===2&&[...k.s][1].a===2&&[...k.s][1]!==[...o.s][1]', "k.m.get('k').length===2&&k.m.get('k')!==o.m.get('k')", 'k.d.getTime()===5&&k.d!==o.d', 'k.f[2]===300&&k.f.buffer!==o.f.buffer', 'k.l.length===2&&!(0 in k.l)']) assert.equal(r(t), true, t);
  assert.throws(() => r('structuredClone({f(){}})'));
});
test('Ersatz überschreibt nichts Vorhandenes und lädt zuerst', () => {
  const c = vm.createContext({}); assert.equal(vm.runInContext(`const v=[].at,w=Object.hasOwn;${lies('app/ersatz.js')};v===[].at&&w===Object.hasOwn`, c), true);
  const h = lies('index.html'), i = h.indexOf('<script src="app/ersatz.js">'); assert.ok(i > 0 && i < h.indexOf('type="importmap"') && i < h.indexOf('type="module"'));
  assert.match(/^import.*$/m.exec(lies('app/denker.js'))[0], /'\.\/ersatz\.js'/); assert.doesNotMatch(lies('app/ersatz.js'), /^\s*(import|export)\b/m);
});
test('Kurzer Hinweis: zwei Zeilen, Warnungen vorn, der ganze Text bleibt im Dokument', () => {
  assert.deepEqual(kurzfassung('<b>Titel</b>'), { oben: '<b>Titel</b>', unten: '' });
  assert.deepEqual(kurzfassung('<b>Titel</b><br>Erstens.<br>Im Bau: Panzer'), { oben: '<b>Titel</b>', unten: 'Erstens. Im Bau: Panzer' });
  const w = '<b class="warnung">⚠ Tank leer</b>', lang = `<b>Titel</b><br>Erstens.<br>${w}<br>Drittens`; assert.deepEqual(kurzfassung(lang), { oben: '<b>Titel</b>', unten: `${w} Erstens. Drittens` });
  assert.ok(hinweisHtml(lang).endsWith(`<div class="text">${lang}</div>`));
});
test('Tageszeit: vier Runden Tag, zwei Runden Nacht', () => {
  assert.deepEqual([1, 4, 5, 6, 7].map(tagesstand), ['Tag, Nacht in 4 Runden', 'Tag, Nacht nächste Runde', 'Nacht, Tag in 2 Runden', 'Nacht, Tag nächste Runde', 'Tag, Nacht in 4 Runden']);
  assert.equal(tageHtml(5).match(/<b class="nacht">/g).length, 1); assert.equal(tageHtml(9).match(/class=/g).length, 6);
});
test('Retro startet auf dem Handy klein, aber antippbar', () => {
  for (const [dpr, z] of [[1.5, 1], [2, 2], [2.625, 2], [3, 2], [3.5, 3], [4, 3]]) { assert.equal(handystufe(dpr), z); assert.ok(B * z / dpr >= 30); }
});
test('Jeder lange Text hat im schmalen Layout einen Ort', () => {
  const css = lies('app/stil.css'), h = lies('index.html'); assert.match(h, /id="genau"/);
  for (const t of ['.kurz,#genau{display:none}', '#info>.text{display:contents}', '#kopf.auf>#genau{display:grid', '.auf #info>.text{display:block']) assert.ok(css.includes(t), t);
});
