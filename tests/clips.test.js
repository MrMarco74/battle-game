import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { clipZu, clipNachMission, fassung, freigespielt, mussSpielen, videoliste } from '../app/clips.js';
import { FILME, FUNDTEXT, MISSIONEN } from '../app/missionen.js';
const E = JSON.parse(readFileSync(new URL('../daten/einheiten.json', import.meta.url)));
const vorher = {
  gebaeude: [{ art: 'zentrum', x: 3, y: 4 }, { art: 'fabrik', x: 1, y: 1 }],
  einheiten: [{ id: 1, typ: 'panzer', seite: 'A' }, { id: 2, typ: 'panzer', seite: 'A', freund: true }, { id: 3, typ: Object.keys(E).find(n => E[n].partei === 'maschinen'), seite: 'B' }],
};
const zu = (e, seite) => clipZu(e, vorher, seite, E);

test('Clips folgen nur eigenen Erfolgen', () => {
  const nimm = { art: 'eingenommen', id: 1, x: 3, y: 4, seite: 'A' };
  assert.equal(zu(nimm, 'A'), 'satelliten'); assert.equal(zu(nimm, null), 'satelliten'); assert.equal(zu(nimm, 'B'), null);
  assert.equal(zu({ ...nimm, x: 1, y: 1 }, 'A'), null);
  const auge = { art: 'satellit', einsatz: 'aufklaerung', seite: 'A', x: 1, y: 1 };
  assert.equal(zu(auge, 'A'), 'satellit_all'); assert.equal(zu(auge, 'B'), null); assert.equal(zu({ ...auge, einsatz: 'orbital' }, 'A'), null);
  for (const s of ['A', 'B', null]) for (const [waffe, film] of [[undefined, 'orbitalschlag'], ['staebe', 'orbital_staebe'], ['laser', 'orbital_laser'], ['komet', 'orbital_saat']]) { assert.equal(zu({ art: 'einschlag', seite: 'B', x: 1, y: 1, treffer: [], waffe }, s), film); assert.ok(FILME[film].kurz); }
});
test('Legende: nur eigene Menschen und nur der höchste Rang', () => {
  const auf = (id, rang) => ({ art: 'befoerdert', id, rang });
  assert.equal(zu(auf(1, 4), 'A'), 'legende'); assert.equal(zu(auf(1, 3), 'A'), null); assert.equal(zu(auf(1, 4), 'B'), null);
  assert.equal(zu(auf(2, 4), 'A'), null); assert.equal(zu(auf(3, 4), 'B'), null); assert.equal(zu(auf(9, 4), 'A'), null);
});
test('Erobertes Gebiet: genau einmal, nach der Einnahme eines HQ der Maschinen, wo kein eigener Film läuft', () => {
  const L = MISSIONEN.filter(m => clipNachMission(m)); assert.deepEqual(L.map(m => m.datei), ['m4']);
  for (const m of L) { assert.equal(clipNachMission(m), 'gebiet_erobert'); assert.ok(!m.neben && !m.gegner && /feindliche HQ/.test(m.auftrag)); }
  for (const m of MISSIONEN.filter(q => q.clipSieg)) { assert.ok(FILME[m.clipSieg]?.kurz); assert.ok(!m.filmSieg); }
  assert.equal(clipNachMission({ clipSieg: 'gebiet_erobert', filmSieg: 'wecker' }), null);
});
test('Schalter und Gedächtnis', () => {
  assert.equal(mussSpielen('legende', { an: true, gesehen: [] }), true);
  assert.equal(mussSpielen('legende', { an: false, gesehen: [] }), false);
  assert.equal(mussSpielen('legende', { an: true, gesehen: ['legende'] }), false);
});
test('Zu jedem Film gibt es beide Fassungen, Clips bleiben klein (die Weltraumwaffen sind Filmsequenzen von rund 25 s)', () => {
  for (const [n, f] of Object.entries(FILME)) for (const e of ['', '_hoch']) {
    const u = new URL(`../intro/${n}${e}.mp4`, import.meta.url); assert.ok(existsSync(u), `${n}${e}.mp4 fehlt`);
    if (f.kurz) assert.ok(statSync(u).size < (n.startsWith('orbital') ? (n.endsWith('_lang') ? 11e6 : 4e6) : n.endsWith('_lang') ? 3.5e6 : 1.6e6), `${n}${e}.mp4 ist zu groß`);
  }
});
test('Lange Fassung nur beim allerersten Mal, danach der kurze Clip', () => {
  const lang = Object.keys(FILME).filter(n => n.endsWith('_lang') && FILME[n].kurz); assert.equal(lang.length, 11);
  for (const l of lang) {
    const n = l.slice(0, -5), je = []; assert.ok(FILME[n]?.kurz && FILME[l].kurz, n); assert.equal(FILME[l].name, FILME[n].name); assert.equal(FILME[l].text[0]?.[1], FILME[n].text[0]?.[1]);
    je.push(fassung(n, { filme: FILME, je })); assert.deepEqual(je, [l]);
    je.push(fassung(n, { filme: FILME, je })); assert.deepEqual(je, [l, n]);
    assert.equal(fassung(n, { filme: FILME, je }), n);
    assert.equal(fassung(n, { filme: FILME, je: [n] }), l, 'alte Spielstände kennen nur den kurzen Clip und sehen den langen noch einmal');
    assert.equal(fassung(n, { filme: FILME, je: lang.filter(x => x !== l) }), l, 'andere Filme zählen nicht');
  }
  assert.equal(fassung('archiv', { filme: FILME, je: [] }), 'archiv', 'ohne lange Fassung bleibt es beim Film');
});
test('Kinofassungen der Geschichte: einmal lang, danach der kürzere Film, gleicher Schlusssatz', () => {
  const kino = Object.keys(FILME).filter(n => n.endsWith('_lang') && !FILME[n].kurz).map(n => n.slice(0, -5)); assert.deepEqual(kino.sort(), ['bombe_festung', 'bombe_lager', 'flut', 'mond', 'sieg', 'tal', 'wurzel', 'wurzel_wartet']);
  for (const n of kino) {
    const l = `${n}_lang`, T = FILME[l].text, schluss = L => L.map(([, z]) => z).filter(Boolean).at(-1);
    assert.equal(fassung(n, { filme: FILME, je: [] }), l); assert.equal(fassung(n, { filme: FILME, je: [l] }), n); assert.equal(FILME[l].name, FILME[n].name); assert.equal(schluss(T), schluss(FILME[n].text));
    T.forEach(([s], i) => assert.ok(i === 0 || s > T[i - 1][0], `${l} Zeile ${i}`));
    for (const e of ['', '_hoch']) assert.ok(statSync(new URL(`../intro/${l}${e}.mp4`, import.meta.url)).size < 11e6, `${l}${e}.mp4 ist zu groß`);
  }
});
test('Archiv-Film: nach dem Sieg in Mission 5, vor dem grünen Tal, Untertitel in der Reihenfolge des Drehbuchs', () => {
  assert.deepEqual(MISSIONEN.filter(m => m.filmSieg === 'archiv' || m.film === 'archiv').map(m => m.datei), ['m5']);
  const m5 = MISSIONEN.find(m => m.datei === 'm5'), haupt = MISSIONEN.filter(m => !m.neben), folgt = haupt[haupt.indexOf(m5) + 1];
  assert.equal(m5.filmSieg, 'archiv'); assert.equal(folgt.datei, 'm6'); assert.equal(folgt.film, 'tal');
  const T = FILME.archiv.text, worte = T.filter(([, z]) => z); assert.equal(worte.length, 8); assert.match(worte.at(-1)[1], /Jahrtausende/);
  for (const [, z] of worte.slice(0, -1)) assert.doesNotMatch(z, /Jahrtausend/);
  T.forEach(([s], i) => assert.ok(i === 0 || s > T[i - 1][0], `Zeile ${i}`));
  assert.match(m5.sieg.join(' '), /Jahrtausende/); // wer den Film überspringt, erfährt es hier
});
test('Vor dem Archiv verrät nichts, wie lange der Krieg schon dauert', () => {
  const m5 = MISSIONEN.findIndex(m => m.datei === 'm5'), vorher = MISSIONEN.slice(0, m5 + 1), filme = [...new Set(['intro', ...Object.keys(FILME).filter(n => FILME[n].kurz), ...vorher.flatMap(m => [m.film, m.datei === 'm5' ? null : m.filmSieg, m.clipSieg]).filter(Boolean)])];
  const texte = [...vorher.flatMap(m => [m.name, m.auftrag, m.lohn, m.niederlage, ...(m.neu ?? []), ...m.vor, ...(m.datei === 'm5' ? [] : [...m.sieg, FUNDTEXT[m.datei]])]), ...filme.flatMap(n => FILME[n].text.map(([, z]) => z))].filter(Boolean);
  assert.ok(texte.length > 100);
  for (const t of texte) assert.doesNotMatch(t, /jahrhundert|jahrtausend|(\d|hundert|tausend)e? jahre/i);
});

test('Videos: nur Freigespieltes, ohne doppelte Fassungen, Filme vor Clips', () => {
  assert.deepEqual(freigespielt(), ['intro']);
  assert.deepEqual(freigespielt(['tal'], ['legende'], ['tal_lang', 'legende_lang']), ['intro', 'tal', 'legende']);
  const zeige = (frei, je = []) => videoliste({ filme: FILME, frei, je });
  assert.deepEqual(zeige(['intro']).videos, [{ name: 'intro', film: 'intro', titel: 'Intro' }]);
  const { videos, gesamt } = zeige(freigespielt(['legende', 'tal', 'wurzel_wartet', 'wurzel'], ['tal_lang']), ['tal_lang']);
  assert.deepEqual(videos.map(v => v.film), ['intro', 'tal_lang', 'wurzel', 'wurzel_wartet', 'legende']);
  assert.deepEqual(videos.slice(2, 4).map(v => v.titel), ['Wurzelsprache', 'Wurzelsprache (2)']);
  assert.equal(gesamt, Object.keys(FILME).filter(n => !n.endsWith('_lang')).length);
  assert.equal(zeige(Object.keys(FILME)).videos.length, gesamt); // alles frei: keine Lücke
});
