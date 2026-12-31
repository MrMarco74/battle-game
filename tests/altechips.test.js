// Ältere Grafikchips lesen Verbünde als Funktionsparameter falsch, die Karte bleibt dann schwarz (gemessen auf Adreno 330).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../lib/three.module.js';
import '../ansicht/altechips.js';

const ganz = t => t.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, n) => ganz(T.ShaderChunk[n]));
for (const art of ['physical', 'lambert']) test(`Licht ohne Verbünde als Parameter: ${art}`, () => {
  const f = ganz(T.ShaderLib[art].fragmentShader);
  assert.doesNotMatch(f, /(?:in|inout) (?:ReflectedLight|IncidentLight|\w+Material) \w+/); // Köpfe („out IncidentLight“ der ungenutzten Lampen bleibt)
  assert.doesNotMatch(f, /,\s*(?:material|reflectedLight)\s*[,)]/); // Aufrufe
  assert.doesNotMatch(f, /(?:directionalLight|directionalLightShadow) = |getDirectionalLightInfo\( directionalLight,|getHemisphereLightIrradiance\( hemisphereLights/); // Kopien und Übergaben
  for (const n of ['directLight', 'reflectedLight', 'material']) assert.equal(f.match(new RegExp(`^\\s*\\w+ ${n};`, 'gm'))?.length, 1, `${n} genau einmal`);
  assert.match(f, /reflectedLight\.directDiffuse = vec3\( 0\.0 \);/); assert.match(f, /directLight\.color = directionalLights\[ i \]\.color;/); assert.match(f, /hemisphereLights\[ i \]\.skyColor/);
});
test('Karte und Einzelansicht binden die Umstellung ein', () => { for (const n of ['karte', 'vitrine']) assert.match(readFileSync(new URL(`../ansicht/${n}.js`, import.meta.url), 'utf8'), /^import '\.\/altechips\.js';$/m); });
test('Auch die eigene Lichtrechnung der Stile kommt ohne Verbünde als Parameter aus', () => {
  const t = readFileSync(new URL('../ansicht/stile/gemeinsam/grund.js', import.meta.url), 'utf8'), kopf = /void RE_Direct_Stufen\(([^)]*)\)/.exec(t)[1], ruf = /RE_Direct\(([^)]*)\);/.exec(T.ShaderChunk.lights_fragment_begin)[1];
  assert.doesNotMatch(kopf, /Light|Material/); assert.equal(kopf.split(',').length, ruf.split(',').length, 'so viele Angaben wie im Aufruf'); assert.match(t, /^import '\.\.\/\.\.\/altechips\.js';/m);
});
