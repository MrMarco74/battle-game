import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { macheRegeln, RUNDEN_MAX } from '../regeln/regeln.js';
import { macheBot, STUFEN } from '../regeln/bot.js';
import { trageNach } from '../regeln/kampagne.js';
import { mangel } from '../app/staende.js';
const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') }, R = macheRegeln(D), B = macheBot(D, R);
const karten = Object.fromEntries(['abhang', 'taeler', 'senke'].map(k => [k, lies(`karten/${k}.json`)]));

function partie(k, a, b, saat, phasen = Infinity) {
  let z = R.neuePartie(karten[k], k); const st = { A: a, B: b };
  // loeseAuf wirft bei jedem unerlaubten Befehl
  for (let n = 0; !z.sieger && n < phasen; n++) {
    const vorher = JSON.stringify(z);
    const zuege = B.planeZug(z, st[R.ziehende(z)], saat), angriffe = B.planeAngriff(z, st[R.angreifende(z)], saat);
    assert.equal(JSON.stringify(z), vorher, 'Der Bot verändert die Stellung nicht');
    z = R.loeseAuf(z, zuege, angriffe).zustand;
    assert.ok(z.runde <= RUNDEN_MAX);
  }
  return z;
}
for (const k of Object.keys(karten)) test(`Bot: gültige Partien auf ${k}`, () => {
  for (let i = 1; i <= 3; i++) { assert.ok(partie(k, 'leicht', 'mittel', i).sieger); assert.ok(partie(k, 'mittel', 'leicht', i).sieger); }
});
test('Bot: Schwer plant auf jeder Karte gültig', () => { for (const k of Object.keys(karten)) partie(k, 'schwer', 'schwer', 5, 6); });
test('Bot: gleiche Saat, gleiche Partie', () => assert.deepEqual(partie('abhang', 'schwer', 'mittel', 9, 8), partie('abhang', 'schwer', 'mittel', 9, 8)));
test('Bot: Mittel schlägt Leicht deutlich', () => {
  let n = 0;
  for (let i = 1; i <= 8; i++) { if (partie('taeler', 'mittel', 'leicht', i * 31).sieger === 'A') n++; if (partie('taeler', 'leicht', 'mittel', i * 31).sieger === 'B') n++; }
  assert.ok(n >= 13, `${n} von 16`);
});

// ---- Bauwahl gegen eine Panzermasse ----

/** Offene Ebene, 12 mal 16: B hat unten rechts Hauptquartier und Fabrik, A steht oben. eigen und fremd: Typen von B und A. */
function bauplatz(eigen, fremd, { stufe = 'mittel', nebel = true, sichtbar = true, saat = 1, material = 5000, ziel, meer = false } = {}) {
  const reihe = (typen, seite, y) => typen.map((typ, i) => ({ typ, seite, x: 1 + i % 10, y: y + Math.floor(i / 10) }));
  const z = R.neuePartie({ breite: 12, hoehe: 16, gelaende: Array(16).fill('E'.repeat(12)), material, ziel, gebaeude: [{ art: 'hq', seite: 'A', x: 0, y: 0 }, { art: 'hq', seite: 'B', x: 11, y: 15 }, { art: 'fabrik', seite: 'B', x: 9, y: 14 }],
    einheiten: [...reihe(fremd, 'A', sichtbar ? 9 : 2), ...reihe(eigen, 'B', 12)] }, 'probe', { nebel, ausbau: true });
  z.phase = 2; if (meer) z.meer = true; assert.equal(R.ziehende(z), 'B');
  return { z, kauft: B.planeZug(z, stufe, saat).find(b => b.art === 'bauen')?.typ };
}
const MASSE = ['panzer', 'panzer', 'panzer', 'panzer', 'panzer', 'panzer'], SAATEN = [1, 2, 3, 4, 5, 6, 7, 8];
const einkauf = (eigen, fremd, mehr) => SAATEN.map(saat => bauplatz(eigen, fremd, { ...mehr, saat }).kauft);
test('Bauwahl: gegen Panzermasse zuerst eigene Panzer, dann ein Flieger je drei', () => {
  assert.deepEqual(new Set(einkauf(['berger', 'roboter', 'jaeger'], MASSE)), new Set(['roboter']));
  assert.deepEqual(new Set(einkauf(['berger', 'roboter', 'roboter', 'roboter'], MASSE)), new Set(['drohne']));
  assert.deepEqual(new Set(einkauf(['berger', 'roboter', 'roboter', 'roboter', 'drohne'], MASSE)), new Set(['roboter']));
});
test('Bauwahl: viel Flugabwehr hält ihn von Fliegern ab, gegnerische Flieger bringen Abwehr', () => {
  assert.deepEqual(new Set(einkauf(['berger', 'roboter', 'roboter', 'roboter'], ['flak', 'flak', ...MASSE])), new Set(['roboter']));
  assert.deepEqual(new Set(einkauf(['berger', 'roboter', 'roboter', 'roboter'], ['hubschrauber', ...MASSE])), new Set(['abwehr']));
});
test('Bauwahl: hat er gleichgezogen oder ist die Armee gemischt, kauft er wie sonst', () => {
  const satt = ['berger', 'berger', 'berger', ...Array(12).fill('roboter')];
  assert.ok(einkauf(satt, MASSE).every(t => t !== 'roboter' && t !== 'drohne'), 'Nach dem Gleichziehen kommt anderes dran');
  assert.ok(einkauf(['berger', 'roboter', 'jaeger'], ['panzer', 'gelaende', 'gelaende', 'raketen']).some(t => t !== 'roboter'));
});
test('Bauwahl: in Missionen antwortet sie nur auf Schwer, auf Seekarten nie', () => {
  const eigen = ['berger', 'roboter', 'roboter', 'roboter'], ziel = { art: 'hq', seite: 'A' };
  assert.ok(einkauf(eigen, MASSE).every(t => t === 'drohne'));
  for (const stufe of ['leicht', 'mittel']) assert.ok(einkauf(eigen, MASSE, { ziel, stufe }).some(t => t !== 'drohne'), stufe);
  assert.ok(einkauf(eigen, MASSE, { ziel, stufe: 'schwer' }).every(t => t === 'drohne'));
  assert.deepEqual(einkauf(eigen, MASSE, { ziel, stufe: 'schwer', sichtbar: false }), einkauf(eigen, [], { ziel, stufe: 'schwer', sichtbar: false }), 'Verborgenes zählt auch dort nicht');
  const klein = ['berger', 'roboter', 'jaeger'], see = einkauf(klein, MASSE, { ziel, stufe: 'schwer', meer: true });
  assert.ok(einkauf(klein, MASSE, { ziel, stufe: 'schwer' }).every(t => t === 'roboter')); assert.ok(see.every(t => t !== 'roboter'), 'Auf Seekarten gilt die Bauwahl für Boote und Inseln');
});
test('Bauwahl: Sechs Missionen behalten auch auf Schwer die alte, alle anderen nicht', () => {
  const alt = ['b2', 'm8', 'o1', 'o2', 'p3', 'p4'], karten = readdirSync(new URL('../daten/missionen/', import.meta.url)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  const karte = n => lies(`missionen/${n}.json`), stand = n => R.neuePartie(karte(n), n, { nebel: true, ausbau: true });
  assert.deepEqual(karten.filter(n => 'bauwahl' in karte(n)).sort(), alt); assert.ok(karten.includes('m10'));
  // Kaufen wie auf dieser Karte: Ziel und Kennzeichen kommen aus der Mission, die Lage ist überall dieselbe
  const eigen = ['berger', 'roboter', 'roboter', 'roboter'], kauf = (n, stufe) => SAATEN.map(saat => { const { z } = bauplatz(eigen, MASSE, { ziel: { art: 'hq', seite: 'A' } }), q = stand(n); if (q.bauwahl) z.bauwahl = q.bauwahl; return B.planeZug(z, stufe, saat).find(b => b.art === 'bauen')?.typ; });
  const frueher = SAATEN.map(saat => { const { z } = bauplatz(eigen, MASSE, { ziel: { art: 'hq', seite: 'A' } }); z.bauwahl = 'alt'; return B.planeZug(z, 'schwer', saat).find(b => b.art === 'bauen')?.typ; });
  assert.ok(frueher.some(t => t !== 'drohne'), 'ohne Antwort auf die Panzermasse');
  for (const n of alt) { assert.equal(stand(n).bauwahl, 'alt', n); assert.deepEqual(kauf(n, 'schwer'), frueher, n); assert.deepEqual(kauf(n, 'mittel'), kauf('m10', 'mittel'), n); }
  assert.ok(kauf('m10', 'schwer').every(t => t === 'drohne'), 'm10 antwortet auf die Panzermasse');
  const frei = SAATEN.map(saat => { const { z } = bauplatz(eigen, MASSE); z.bauwahl = 'alt'; return B.planeZug(z, 'schwer', saat).find(b => b.art === 'bauen')?.typ; });
  assert.ok(frei.every(t => t === 'drohne'), 'Freie Partien betrifft das Kennzeichen nicht');
});
test('Bauwahl: Ein früher begonnener Stand lädt weiter und bekommt das Kennzeichen aus der Karte', () => {
  const namen = ['m8', 'm10'], k = n => lies(`missionen/${n}.json`);
  const p = zustand => ({ bot: { seite: 'B', stufe: 'schwer', saat: 7 }, zustand, schritt: 'zug', zuege: [], angriffe: [], letzte: null }), neu = R.neuePartie(k('m8'), 'm8', { nebel: true, ausbau: true }), { bauwahl, ...frueher } = neu;
  assert.equal(bauwahl, 'alt'); assert.equal(mangel(p(frueher), D, namen), null); assert.equal(mangel(p(neu), D, namen), null); assert.ok(mangel(p({ ...neu, bauwahl: 'x' }), D, namen));
  assert.deepEqual(trageNach(frueher, k('m8')), { ...frueher, bauwahl: 'alt' }); assert.equal(trageNach(neu, k('m8')), neu); assert.equal(trageNach(frueher, k('m10')), frueher);
});
test('Bauwahl: im Nebel zählt nur, was er gesehen hat', () => {
  const kenntKeine = einkauf(['berger', 'roboter', 'roboter', 'roboter'], [], { sichtbar: false });
  assert.deepEqual(einkauf(['berger', 'roboter', 'roboter', 'roboter'], MASSE, { sichtbar: false }), kenntKeine);
  assert.notDeepEqual(einkauf(['berger', 'roboter', 'roboter', 'roboter'], MASSE), kenntKeine);
});
test('Pionier arbeitet nicht in der Ausfahrt der Fabrik', () => {
  const { z } = bauplatz(['berger', 'roboter', 'roboter', 'roboter', 'leger'], MASSE), u = z.einheiten.find(q => q.typ === 'leger');
  Object.assign(u, { x: 9, y: 14 });
  assert.ok(R.pionierarbeit(z, u.id).length, 'Von hier aus gäbe es Arbeit');
  for (const saat of SAATEN) {
    const plan = B.planeZug(z, 'mittel', saat), b = plan.find(q => q.id === u.id);
    assert.equal(b?.art, 'zug'); assert.ok(plan.some(q => q.art === 'bauen'), 'Die Fabrik baut weiter');
  }
});
// Früher ging bei gleich guten Feldern immer das oberste vor. Dadurch rückte Seite A von unten vor und Seite B von oben zurück.
test('Bot: In freien Partien plant er auf der gedrehten Karte dasselbe', () => {
  const alt = STUFEN.mittel.rauschen, kopie = o => JSON.parse(JSON.stringify(o));
  const um = z0 => q => ({ ...q, x: z0.breite - 1 - q.x, y: z0.hoehe - 1 - q.y });
  const gedreht = z0 => {
    const z = kopie(z0), p = um(z0);
    z.gelaende = z.gelaende.reverse().map(r => [...r].reverse().join(''));
    for (const f of ['gebaeude', 'einheiten', 'sperren', 'minen', 'signale', 'wracks']) if (z[f]) z[f] = z[f].map(p);
    z.gebaeude.reverse(); // Auch die Reihenfolge in der Kartendatei darf keine Rolle spielen
    if (z.spuren) for (const s of 'AB') z.spuren[s] = z.spuren[s].map(p);
    return z;
  };
  let phasen = 0, anders = 0;
  for (const k of ['taeler', 'senke', 'kronwerk']) {
    let z = R.neuePartie(lies(`karten/${k}.json`), k, { nebel: true, ausbau: true });
    while (!z.sieger) {
      STUFEN.mittel.rauschen = 0; // Der Zufall hängt an der Reihenfolge, hier zählen nur die Gleichstände
      let a, b;
      try { a = B.planeZug(z, 'mittel', 1); b = B.planeZug(gedreht(z), 'mittel', 1).map(q => ('x' in q ? um(z)(q) : q)); } finally { STUFEN.mittel.rauschen = alt; }
      phasen++; if (JSON.stringify(a) !== JSON.stringify(b)) anders++;
      z = R.loeseAuf(z, B.planeZug(z, 'mittel', 7919), B.planeAngriff(z, 'mittel', 7919)).zustand;
    }
  }
  assert.ok(phasen > 60); assert.equal(anders, 0, `${anders} von ${phasen} Plänen anders`);
});
