// Versionsprüfung gegen die Homepage. Die Anfragen gehen an einen eigenen Server auf 127.0.0.1, die echte Adresse wird nie gefragt.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const lager = new Map();
globalThis.localStorage = { getItem: k => lager.get(k) ?? null, setItem: (k, v) => lager.set(k, String(v)), removeItem: k => lager.delete(k) };
const { gueltig, bewerte, frage, an, schalte, merke, neuere, pruefeSpaeter, HOMEPAGE } = await import('../app/neufassung.js');
const { VERSION } = await import('../app/version.js');
const E = '2026-12-29d', mit = v => JSON.stringify({ browser: v, pc: null });

/** Fragt einen Server, der so antwortet wie tu(anfrage, antwort). Liefert Ergebnis, Dauer, Kopfzeilen und die Angaben an fetch. */
async function gegen(tu, dazu = {}) {
  const koepfe = [], angaben = [], server = http.createServer((q, a) => { koepfe.push(q.headers); tu(q, a); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ab = performance.now(), ergebnis = await frage({ eigene: E, holen: (u, o) => { angaben.push([u, o]); return fetch(`http://127.0.0.1:${server.address().port}/`, o); }, ...dazu });
  const dauer = performance.now() - ab; server.closeAllConnections(); await new Promise(r => server.close(r));
  return { ergebnis, dauer, koepfe, angaben };
}

test('Nur streng passende Versionen gelten', () => {
  for (const v of ['2026-12-31', '2026-12-29d', '2027-01-01a', VERSION.replace(/-see-probe.*/, '')]) assert.ok(gueltig(v), v);
  for (const v of [null, undefined, 20261231, '', '2026-12-31 ', ' 2026-12-31', '2026-12-31\n', '2026-12-31D', '2026-12-31ab', '2026-13-01', '2026-00-01', '2026-12-32', '2026-12-00', '26-12-31', '2026-1-1', '2026-12-29-see-probe', '<b>', ['2026-12-31'], '２026-12-31']) assert.ok(!gueltig(v), String(v));
});
test('Älter, gleich, neuer, Buchstabe, nichts veröffentlicht', () => {
  for (const v of ['2026-12-29', '2026-12-29c', '2025-12-31', E]) assert.deepEqual(bewerte(mit(v), E), { art: 'aktuell' }, v);
  for (const v of ['2026-12-29e', '2026-12-30', '2026-12-31', '2027-01-01']) assert.deepEqual(bewerte(mit(v), E), { art: 'neuer', version: v }, v);
  assert.deepEqual(bewerte(mit('2026-12-29a'), '2026-12-29'), { art: 'neuer', version: '2026-12-29a' });
  assert.deepEqual(bewerte(mit(null), E), { art: 'keine' });
});
test('Unbekannte Felder stören nicht', () => {
  for (const dazu of [{ mond: null }, { mond: 'kaputt' }, { mond: { browser: '2099-01-01' } }, { größe: [1, 'schön'] }]) for (const [v, soll] of [['2026-12-31', { art: 'neuer', version: '2026-12-31' }], [E, { art: 'aktuell' }], [null, { art: 'keine' }]])
    assert.deepEqual(bewerte(JSON.stringify({ ...dazu, browser: v, pc: null, x: 1 }), E), soll, JSON.stringify(dazu));
});
test('Kaputte und zu große Antworten gelten nicht', () => {
  for (const t of ['', 'kein json', 'null', '[]', '"2027-01-01"', '{}', '{"pc":"2027-01-01"}', mit('9999-99-99'), mit('<img src=x>'), mit(['2027-01-01']), mit({}), mit(true), `${mit('2027-01-01')}x`, mit('2027-01-01') + ' '.repeat(1000)]) assert.equal(bewerte(t, E), null, t.slice(0, 40));
});
test('Die Anfrage verrät nichts und folgt keiner Weiterleitung', async () => {
  const { ergebnis, koepfe, angaben: [[adresse, o]] } = await gegen((q, a) => a.end(mit('2027-01-01')));
  assert.deepEqual(ergebnis, { art: 'neuer', version: '2027-01-01' });
  assert.equal(adresse, 'https://battle-ironbloom.de/version.json'); assert.equal(HOMEPAGE, 'https://battle-ironbloom.de/');
  assert.deepEqual([o.credentials, o.referrerPolicy, o.cache, o.redirect, o.priority, o.headers, o.method, o.body], ['omit', 'no-referrer', 'no-store', 'error', 'low', undefined, undefined, undefined]);
  assert.equal(koepfe[0].cookie, undefined); assert.equal(koepfe[0].referer, undefined); assert.ok(!JSON.stringify(koepfe[0]).includes(E));
  assert.equal((await gegen((q, a) => { if (q.url === '/') a.writeHead(302, { Location: '/x' }).end(); else a.end(mit('2027-01-01')); })).ergebnis, null);
});
test('Fehler und Übergröße bleiben still', async () => {
  assert.equal((await gegen((q, a) => a.writeHead(404).end(mit('2027-01-01')))).ergebnis, null);
  let geschrieben = 0; // ohne Längenangabe, endlos
  const { ergebnis, dauer } = await gegen((q, a) => { const t = setInterval(() => { a.write(' '.repeat(400)); geschrieben += 400; }, 5); a.on('close', () => clearInterval(t)); }, { frist: 3000 });
  assert.equal(ergebnis, null); assert.ok(dauer < 1500 && geschrieben < 100000, `${dauer} ms, ${geschrieben} Bytes`);
  assert.equal(await frage({ holen: () => Promise.reject(new TypeError('kein Netz')) }), null);
});
test('Hängender Server: nach 5 Sekunden ist Schluss, auch wenn schon Kopfzeilen da sind', { timeout: 20000 }, async () => {
  const [stumm, halb] = await Promise.all([gegen(() => {}), gegen((q, a) => { a.writeHead(200); a.write('{'); })]);
  for (const r of [stumm, halb]) { assert.equal(r.ergebnis, null); assert.ok(r.dauer > 4900 && r.dauer < 5600, `${r.dauer} ms`); }
});
test('Hängender Server hält den Start nicht auf, das Ergebnis kommt nur bei Erfolg an', async () => {
  let spaeter = null, abstand = 0, gefragt = 0, gemeldet = 0; const warte = (f, ms) => { spaeter = f; abstand = ms; };
  const ab = performance.now(); assert.equal(pruefeSpaeter(() => { gemeldet++; }, { warte, frist: 60, holen: (u, { signal }) => { gefragt++; return new Promise((_, nein) => signal.addEventListener('abort', () => nein(signal.reason))); } }), undefined);
  assert.ok(performance.now() - ab < 20); assert.equal(gefragt, 0, 'fragt nicht im Startweg'); assert.ok(abstand >= 1000);
  await spaeter(); assert.equal(gefragt, 1); assert.equal(gemeldet, 0); assert.equal(neuere(), null);
});
test('Schalter: voreingestellt an; aus heißt keine Anfrage und kein Hinweis', async () => {
  let gefragt = 0, spaeter = null; const o = { eigene: E, warte: f => { spaeter = f; }, holen: async () => { gefragt++; return new Response(mit('2027-01-01')); } };
  assert.equal(an(), true); schalte(false); assert.equal(an(), false);
  pruefeSpaeter(() => {}, o); assert.equal(spaeter, null);
  schalte(true); pruefeSpaeter(() => {}, o); schalte(false); await spaeter(); assert.equal(gefragt, 0, 'zwischen Start und Anfrage ausgeschaltet');
  schalte(true); await spaeter(); assert.equal(gefragt, 1); assert.equal(neuere(), '2027-01-01');
  schalte(false); assert.equal(neuere(), null); schalte(true); merke({ art: 'aktuell' }); assert.equal(neuere(), null);
});
test('Der Service Worker lässt die Versionsangabe durch', () => {
  const lauscher = {}, W = 'https://spiel.example/'; const u = { self: { location: `${W}sw.js`, addEventListener: (n, f) => { lauscher[n] = f; } }, URL, Map, importScripts: () => { u.BATTLE = { version: '2026-01-01', stand: 'x', dateien: [['index.html', 'h']] }; }, caches: { open: async () => ({ match: async () => null }) }, fetch: async () => null, decodeURIComponent };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), u);
  const beantwortet = url => { let ja = false; lauscher.fetch({ request: { url, method: 'GET' }, respondWith: p => { ja = true; p.catch(() => {}); } }); return ja; };
  assert.equal(beantwortet(`${W}index.html`), true); assert.equal(beantwortet(`${W}version.json`), false); assert.equal(beantwortet(`${HOMEPAGE}version.json`), false);
});
