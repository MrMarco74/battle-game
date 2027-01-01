import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { schluessel, sprachen, woerter } from '../werkzeuge/sprachen.mjs';
import { waehle, ohneSprache, tx, txIn, txTief, txMeldung, SPRACHE } from '../app/sprache.js';
const K = schluessel(), ALLE = await Promise.all(sprachen().map(async s => [s, await woerter(s)]));
const jeder = tu => { for (const [s, W] of ALLE) for (const [teil, w] of Object.entries(W)) for (const [de, t] of Object.entries(w)) tu(de, t, `${s}/${teil}: ${de}`); };
/** Führt Code mit englischer Anzeige aus, wie im Browser */
const englisch = code => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `globalThis.crypto ??= (await import('node:crypto')).webcrypto; globalThis.navigator ??= { language: 'de' }; globalThis.document = { documentElement: {}, querySelectorAll: () => [] }; globalThis.location = { search: '?sprache=en' }; const S = await import(${JSON.stringify(new URL('../app/sprache.js', import.meta.url).href)}); ${code}`], { encoding: 'utf8' }));

test('Jeder deutsche Text hat eine Übersetzung und keine Übersetzung ist verwaist', () => {
  assert.ok(K.oberflaeche.length > 900 && K.daten.length > 150 && K.missionen.length > 550, 'Schlüssel werden nicht mehr gefunden');
  for (const [s, W] of ALLE) for (const teil of Object.keys(K)) {
    const da = Object.keys(W[teil]);
    assert.deepEqual(K[teil].filter(k => !da.includes(k)), [], `${s}/${teil}: fehlt`);
    assert.deepEqual(da.filter(k => !K[teil].includes(k)), [], `${s}/${teil}: ohne deutschen Text`);
  }
});
test('Platzhalter, Auszeichnung, Zeichen und Ränder stimmen überein', () => {
  const alle = (s, r) => (s.match(r) ?? []).sort();
  jeder((de, t, wo) => {
    assert.ok(typeof t === 'string' && t.trim(), wo);
    for (const r of [/\{\d+\}/g, /<\/?[a-z][^>]*>/g, /[★♥⚓⚠▲◆☾≈◉⚔]/g]) assert.deepEqual(alle(t, r), alle(de.split('|').pop(), r), wo);
    assert.equal(/^[\s,]/.test(t), /^[\s,]/.test(de.split('|').pop()), wo); assert.equal(/\s$/.test(t), /\s$/.test(de), wo);
  });
});
test('Im Englischen steht kein Deutsch', () => {
  jeder((de, t, wo) => {
    assert.doesNotMatch(t, /[äöüÄÖÜß„]|\b(der|das|und|oder|nicht|ist|ein|eine|Runde|Zug|Feld|Einheit|mit|auf|von|noch|nur|dein|du|wird|kein)\b/, wo);
    if (de.split(' ').length > 3 && !/^[^a-zäöü]*$/.test(de)) assert.notEqual(t, de, wo);
  });
});
test('Verschiedene Einheiten, Gebäudezeichen und Filme heißen auch englisch verschieden', async () => {
  const W = Object.assign({}, ...Object.values(ALLE.find(([s]) => s === 'en')[1])), einzeln = (L, was) => { const T = [...new Set(L)].map(n => W[n] ?? n); assert.equal(new Set(T).size, T.length, was + ': ' + T.filter((t, i) => T.indexOf(t) !== i)); };
  const { FILME, MISSIONEN } = await import('../app/missionen.js'), E = JSON.parse(readFileSync(new URL('../daten/einheiten.json', import.meta.url)));
  einzeln(Object.values(E).map(e => e.name), 'Einheiten'); einzeln(MISSIONEN.map(m => m.name), 'Missionen'); einzeln(Object.values(FILME).map(f => f.name), 'Filme'); einzeln(Object.keys(W).filter(k => k.startsWith('Bauzeichen|')), 'Gebäudezeichen');
});
test('Sprachwahl: Adresse vor Einstellung vor Browser', () => {
  for (const [a, g, b, soll] of [['', null, 'de-AT', 'de'], ['', null, 'de', 'de'], ['', null, 'en-GB', 'en'], ['', null, 'fr', 'en'], ['', null, 'den', 'en'], ['', 'de', 'en', 'de'], ['', 'en', 'de', 'en'], ['?sprache=en', 'de', 'de', 'en'], ['?x&sprache=de', 'en', 'en', 'de'], ['?sprache=xx', 'kaputt', 'de', 'de'], ['', 'constructor', 'fr', 'en'], ['', null, undefined, 'de']]) assert.equal(waehle(a, g, b), soll, `${a} ${g} ${b}`);
  assert.equal(ohneSprache('http://x/y?stil=retro&sprache=en'), 'http://x/y?stil=retro');
});
test('Deutsch erscheint unverändert, ohne Browser immer', () => {
  assert.equal(SPRACHE, 'de'); assert.equal(tx`Runde ${3}`, 'Runde 3'); assert.equal(txIn('Bauzeichen', 'K'), 'K'); assert.equal(txMeldung('Unerlaubter Befehl: x'), 'Unerlaubter Befehl: x');
  const o = { name: 'Panzer' }; assert.equal(txTief(o, ['name']), o);
});
test('Englisch: Werte werden nur einmal eingesetzt, Fehlendes bleibt deutsch und wird gemerkt', () => {
  const r = englisch("console.log(JSON.stringify([S.SPRACHE, S.tx`Runde ${'{0}'}`, S.txIn('Bauzeichen', 'K'), S.txIn('Bauzeichen', 'XY'), S.tx('Gibt es nicht'), S.fehlende(), S.txMeldung('Unerlaubter Angriff: Failed to fetch')]))");
  assert.deepEqual(r, ['en', 'Round {0}', 'C', 'XY', 'Gibt es nicht', ['Gibt es nicht'], 'Invalid attack: Failed to fetch']);
});
test('Prüfsumme der Fernpartie, Spieldaten und Partie hängen nicht von der Sprache ab', async () => {
  const code = `const { readFileSync } = await import('node:fs'), B = ${JSON.stringify(new URL('../', import.meta.url).href)}, lies = p => JSON.parse(readFileSync(new URL('daten/' + p, B)));
    const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, vorher = JSON.stringify(D), DT = S.txTief(D, ['name', 'text']);
    const { regelstand } = await import(B + 'app/fern.js'), { macheRegeln } = await import(B + 'regeln/regeln.js'), R = macheRegeln(D), karte = lies('karten/abhang.json');
    const z = R.neuePartie(karte, 'abhang');
    console.log(JSON.stringify([S.SPRACHE, DT.einheiten.panzer.name, vorher === JSON.stringify(D), await regelstand(D, karte), JSON.stringify(z)]));`;
  const en = englisch(code), de = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `const S = await import(${JSON.stringify(new URL('../app/sprache.js', import.meta.url).href)}); ${code}`], { encoding: 'utf8' }));
  assert.deepEqual([en[0], en[1], en[2]], ['en', 'Tank', true]); assert.deepEqual([de[0], de[1], de[2]], ['de', 'Panzer', true]); assert.deepEqual(en.slice(3), de.slice(3));
});
test('Regeln und Fernpartie-Daten kennen die Übersetzung nicht', () => {
  const L = d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => f.endsWith('.js')).map(f => d + f);
  for (const f of [...L('regeln/'), 'app/fern.js', 'app/missionen.js', 'app/clips.js']) assert.doesNotMatch(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /sprache\.js|sprachen\//, f);
  const app = readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');
  assert.match(app, /macheRegeln\(D\)/); assert.doesNotMatch(app, /(macheRegeln|macheBot|regelstand|stelleAuf|kampagneGut)\([^;]{0,40}\bDT\b/); assert.doesNotMatch(app, /(naechste|lage|besitz|folgeVon)\([^)]*_DE/);
});
