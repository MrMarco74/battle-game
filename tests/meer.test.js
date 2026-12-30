// Meeres-Akt, Etappe 1: Kanonenboot, U-Boot mit Tauchfahrt, Abfangjäger und Bomber.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { macheRegeln } from '../regeln/regeln.js';
import { macheBot } from '../regeln/bot.js';
import { mangel } from '../app/staende.js';

const lies = p => JSON.parse(readFileSync(new URL('../daten/' + p, import.meta.url)));
const D = { einheiten: lies('einheiten.json'), gelaende: lies('gelaende.json'), technik: lies('technik.json') };
const R = macheRegeln(D), B = macheBot(D, R), INSEL = lies('karten/inselmeer.json');
const PAARE = [['kanonenboot', 'schwimmdrohne'], ['uboot', 'tauchdrohne'], ['abfangjaeger', 'abfangdrohne'], ['bomber', 'bombendrohne']];
const NEU = PAARE.flat(), FLIEGER = PAARE.slice(2).flat();

// 11 x 8: oben Land mit Strand, dann flach, dann tief
const MEER = ['EEEEEEEEEEE', 'AAAAAAAAAAA', '~~~~~~~~~~~', ...Array(5).fill('MMMMMMMMMMM')];
function stand(einheiten, { gebaeude = [], phase = 1, material = 0, nebel = false, gelaende = MEER } = {}) {
  const z = R.neuePartie({ breite: 11, hoehe: 8, material, gebaeude, gelaende, einheiten: einheiten.map(([typ, seite, x, y]) => ({ typ, seite, x, y })) }, 'test', { nebel });
  einheiten.forEach((e, i) => Object.assign(z.einheiten[i], e[4]));
  z.phase = phase;
  return z;
}
const zug = (id, x, y) => ({ art: 'zug', id, x, y }), hole = (z, id) => R.einheit(z, id);
const ids = z => z.einheiten.map(u => u.id);

test('Beide Seiten bekommen gleichwertige Einheiten, Pflanzen keine', () => {
  const kern = ({ name, partei, text, ...t }) => t;
  for (const [a, b] of PAARE) { assert.deepEqual(kern(D.einheiten[a]), kern(D.einheiten[b]), a); assert.equal(D.einheiten[a].partei, 'menschen'); assert.equal(D.einheiten[b].partei, 'maschinen'); }
});

test('Jäger und Bomber gibt es nur auf Seekarten: Kein anderes Schlachtfeld bekommt etwas Neues zu bauen', () => {
  for (const f of readdirSync(new URL('../daten/karten/', import.meta.url))) {
    const karte = lies('karten/' + f), z = R.neuePartie(karte, f.replace('.json', ''), { ausbau: true }), see = karte.gelaende.some(r => r.includes('M'));
    for (const s of ['A', 'B']) for (const art of ['fabrik', 'hafen']) {
      const da = R.baubar(s, z, art).filter(n => NEU.includes(n));
      if (art === 'fabrik') assert.equal(da.length, see ? 2 : 0, f);
      if (!see) assert.ok(!z.einheiten.some(u => NEU.includes(u.typ)), f);
    }
  }
  assert.ok(!R.baubar('A').some(n => NEU.includes(n)));
});

test('Tauchfahrt: Der Gegner sieht das U-Boot nicht, sein Besitzer schon, auch ganz ohne Nebel', () => {
  const z = stand([['uboot', 'A', 5, 5], ['kreuzer', 'B', 9, 3], ['zerstoerer', 'A', 0, 5]]);
  assert.equal(R.sieht(z, 'B', hole(z, 1)), false); assert.equal(R.sieht(z, 'A', hole(z, 1)), true);
  assert.ok(R.getaucht(z, hole(z, 1)));
  assert.deepEqual(ids(R.sicht(z, 'B')), [2, 3]); assert.deepEqual(ids(R.sicht(z, 'A')), [1, 2, 3]);
  assert.equal(R.sicht(z, 'B').naechsteId, 4);
  const w = stand([['panzer', 'B', 0, 0], ['uboot', 'A', 5, 5]]); // auch die Zahl der Einheiten verrät nichts
  assert.equal(R.sicht(w, 'B').naechsteId, 2);
});

test('Ein Zerstörer ortet drei Felder weit, alle anderen und der Hafen nur direkt daneben', () => {
  const sieht = (typ, weite) => R.sieht(stand([['tauchdrohne', 'B', 5, 5], [typ, 'A', 5 + weite, 5]]), 'A', { ...stand([['tauchdrohne', 'B', 5, 5]]).einheiten[0] });
  assert.equal(sieht('zerstoerer', 3), true); assert.equal(sieht('zerstoerer', 4), false);
  for (const typ of ['kanonenboot', 'traeger', 'uboot', 'hubschrauber', 'abfangjaeger']) { assert.equal(sieht(typ, 1), true, typ); assert.equal(sieht(typ, 2), false, typ); }
  for (const [y, da] of [[2, true], [3, false]]) {
    const z = stand([['tauchdrohne', 'B', 5, y], ['panzer', 'A', 0, 0]], { gebaeude: [{ art: 'hafen', seite: 'A', x: 5, y: 1 }] });
    assert.equal(R.sieht(z, 'A', hole(z, 1)), da);
  }
  const drin = stand([['tauchdrohne', 'B', 5, 5], ['traeger', 'A', 0, 7], ['hubschrauber', 'A', 5, 6, { in: 2 }]]);
  assert.equal(R.sieht(drin, 'A', hole(drin, 1)), false, 'Wer an Bord ist, sieht nichts');
});

test('Auf ein unbemerktes U-Boot kann niemand schießen, auch nicht aus der Lauer', () => {
  const z = stand([['uboot', 'A', 5, 5], ['schwimmdrohne', 'B', 7, 5]]);
  assert.deepEqual(R.ziele(z, 2), []);
  assert.throws(() => R.loeseAuf(z, [], [{ id: 2, ziel: 1 }]), /Ziel/);
  assert.equal(hole(R.loeseAuf(z, [], []).zustand, 1).lp, 100);
  const nah = stand([['uboot', 'A', 5, 5], ['kreuzer', 'B', 8, 5]]);
  assert.equal(R.ziele(nah, 2).length, 1); assert.ok(hole(R.loeseAuf(nah, [], []).zustand, 1).lp < 100);
});

test('Wer aus der Tiefe schießt, bleibt bis zum nächsten Angriff des Gegners zu sehen, auch wenn er wegfährt', () => {
  let z = stand([['traeger', 'A', 5, 5], ['tauchdrohne', 'B', 7, 5], ['kanonenboot', 'A', 9, 5]]);
  z = R.loeseAuf(z, [], [{ id: 2, ziel: 1 }]).zustand; // Phase 1: A zieht, B schießt
  assert.ok(R.sieht(z, 'A', hole(z, 2)) && !R.getaucht(z, hole(z, 2)));
  assert.equal(hole(z, 1).blitz, undefined); // Ohne Nebel merkt sich das sonst niemand
  assert.equal(R.ziele(z, 3).length, 1);
  const weg = R.loeseAuf(z, [zug(2, 8, 3)], []).zustand; // Phase 2: B fährt weg und gerät dabei aus der Lauer unter Feuer
  assert.ok(hole(weg, 2).lp < 100);
  assert.equal(hole(weg, 2).blitz, undefined);
});

test('Der wechselnde Rundenbeginn verlängert die Entdeckung, bis der Gegner angreifen durfte', () => {
  let z = stand([['traeger', 'A', 0, 7], ['tauchdrohne', 'B', 2, 7]]); z.beginn = 'wechsel'; z.runde = 2; z.phase = 2; // A zieht, B schießt, danach zieht in Runde 3 wieder A
  z = R.loeseAuf(z, [], [{ id: 2, ziel: 1 }]).zustand; assert.equal(R.ziehende(z), 'A'); assert.ok(hole(z, 2).blitz);
  z = R.loeseAuf(z, [zug(1, 0, 4)], [{ id: 2, ziel: null }]).zustand; assert.equal(R.angreifende(z), 'A'); assert.ok(hole(z, 2).blitz, 'A durfte noch nicht angreifen');
  z = R.loeseAuf(z, [], []).zustand; assert.equal(hole(z, 2).blitz, undefined);
});

test('Nur Zerstörer treffen Taucher richtig, alle anderen halb', () => {
  const s = (a, typ, f = {}) => { const z = stand([[a, 'A', 5, 5, f], [typ, 'B', 6, 5]]); return R.schaden(z, hole(z, 1), hole(z, 2)); };
  assert.equal(s('zerstoerer', 'tauchdrohne'), 55); // 60 - 5
  assert.equal(s('bomber', 'tauchdrohne'), 30);     // 70 / 2 - 5
  assert.equal(s('kanonenboot', 'tauchdrohne'), 17); // 45 / 2 = 22, - 5
  assert.equal(s('bomber', 'schwarmtraeger'), 55);  // aufgetaucht gilt der volle Wert
  assert.equal(s('uboot', 'schwarmtraeger'), 60);
});

test('Ein U-Boot ist bewaffnet und hält fremde Schiffe auf, trifft aber weder Land noch Flieger', () => {
  const z = stand([['uboot', 'A', 5, 2], ['panzer', 'B', 5, 1], ['drohne', 'B', 6, 2], ['ponton', 'B', 4, 2]]);
  assert.ok(R.bewaffnet(hole(z, 1)) && R.feuerbereit(hole(z, 1), z));
  assert.deepEqual(R.ziele(z, 1).map(q => q.id), [4]);
});

test('Fährt jemand in ein getauchtes U-Boot, hält er davor an und die Planung verrät vorher nichts', () => {
  const z = stand([['zerstoerer', 'A', 0, 0, { x: 0, y: 7 }], ['traeger', 'A', 2, 5], ['tauchdrohne', 'B', 4, 5]]);
  const plan = R.plane(z, []); assert.deepEqual(ids(plan.zustand), [1, 2]);
  assert.ok(R.erreichbar(z, 2).some(f => f.x === 4 && f.y === 5)); // Das Feld sieht frei aus
  const weg = R.erreichbar(R.sicht(z, 'A'), 2).find(f => f.x === 5 && f.y === 5)?.weg ?? null;
  const { zustand, ereignisse } = R.loeseAuf(z, [zug(2, 4, 5)], [{ id: 3, ziel: null }]);
  assert.deepEqual([hole(zustand, 2).x, hole(zustand, 2).y], [3, 5]);
  assert.ok(ereignisse.some(e => e.art === 'hinterhalt' && e.id === 2 && e.gegner === 3));
  assert.ok(R.sieht(zustand, 'A', hole(zustand, 3))); assert.ok(weg === null || weg.length);
});

test('Die Wiedergabe zeigt ein U-Boot nur dort, wo es bemerkt wird', () => {
  const z = stand([['zerstoerer', 'A', 0, 5], ['tauchdrohne', 'B', 8, 5], ['schwimmdrohne', 'B', 9, 3]], { phase: 2 });
  const fern = R.loeseAuf(z, [zug(2, 7, 5), zug(3, 8, 3)], []), sehe = (q, s) => R.wahrnehmung(z, q.zustand, q.ereignisse, s);
  assert.ok(!sehe(fern, 'A').ereignisse.some(e => e.id === 2)); assert.deepEqual(ids(sehe(fern, 'A').vorher), [1, 3]);
  assert.ok(sehe(fern, 'A').ereignisse.some(e => e.art === 'bewegt' && e.id === 3), 'Über Wasser bleibt alles zu sehen');
  assert.ok(sehe(fern, 'B').ereignisse.some(e => e.art === 'bewegt' && e.id === 2));
  const y = stand([['zerstoerer', 'A', 2, 5], ['tauchdrohne', 'B', 8, 5]], { phase: 2 }), q = R.loeseAuf(y, [zug(2, 5, 5)], []), sicht = R.wahrnehmung(y, q.zustand, q.ereignisse, 'A');
  assert.deepEqual(sicht.ereignisse.find(e => e.art === 'bewegt').weg.at(-1), [5, 5]);
  assert.ok(sicht.ereignisse.find(e => e.art === 'bewegt').weg.length < 4, 'Nur das letzte Stück');
  assert.ok(sicht.vorher.einheiten.some(u => u.id === 2));
});

test('Ein neues U-Boot läuft unbemerkt vom Stapel', () => {
  const z = stand([['panzer', 'A', 0, 0], ['berger', 'B', 10, 0]], { material: 2000, phase: 2, gebaeude: [{ art: 'hafen', seite: 'B', x: 8, y: 1 }] });
  const q = R.loeseAuf(z, [{ art: 'bauen', x: 8, y: 1, typ: 'tauchdrohne' }], []);
  assert.ok(q.zustand.einheiten.some(u => u.typ === 'tauchdrohne'));
  assert.ok(!R.wahrnehmung(z, q.zustand, q.ereignisse, 'A').ereignisse.some(e => e.art === 'gebaut'));
  assert.ok(R.wahrnehmung(z, q.zustand, q.ereignisse, 'B').ereignisse.some(e => e.art === 'gebaut'));
});

test('Im Nebel hilft freie Sicht nicht gegen Tauchfahrt', () => {
  const z = stand([['uboot', 'A', 5, 5], ['schwimmdrohne', 'B', 7, 5]], { nebel: true });
  assert.ok(R.siehtFeld(z, 'B', 5, 5)); assert.equal(R.sieht(z, 'B', hole(z, 1)), false);
  assert.deepEqual(ids(R.sicht(z, 'B')), [2]);
});

test('Ein verborgenes U-Boot zählt: Die Seite ist nicht vernichtet', () => {
  const z = stand([['uboot', 'A', 5, 5], ['kreuzer', 'B', 10, 7], ['panzer', 'A', 0, 0, { lp: 1 }], ['roboter', 'B', 1, 0]]);
  const q = R.loeseAuf(z, [], [{ id: 4, ziel: 3 }]).zustand;
  assert.equal(q.einheiten.some(u => u.id === 3), false); assert.equal(q.sieger, null);
  assert.equal(R.loeseAuf(R.sicht(z, 'B'), [], [{ id: 4, ziel: 3 }]).zustand.sieger, null, 'Auch die Vorausschau hält den Gegner nicht für besiegt');
});

test('Jäger und Bomber starten vom Träger, landen dort und brauchen über tiefem Meer Treibstoff', () => {
  for (const [typ, schiff] of [['abfangjaeger', 'traeger'], ['bomber', 'traeger']]) {
    let z = stand([[schiff, 'A', 5, 5], [typ, 'A', 5, 5, { in: 1, lp: 50 }], ['berger', 'B', 0, 0]]);
    assert.ok(R.aussteigen(z, 2).length > 0);
    z = R.loeseAuf(z, [{ art: 'aussteigen', id: 2, x: 7, y: 5 }], []).zustand;
    assert.equal(R.treibstoff(z, hole(z, 2)), R.TREIBSTOFF - 1);
    z.phase = 1; const q = R.loeseAuf(z, [zug(2, 5, 5)], []).zustand;
    assert.equal(hole(q, 2).in, 1); assert.equal(hole(q, 2).lp, 75);
  }
});

test('Rollen: Der Jäger schlägt den Bomber, der Bomber das Schiff, das Kanonenboot das Ufer', () => {
  const s = (a, b) => { const z = stand([[a, 'A', 5, 2], [b, 'B', 5, 1 + (D.einheiten[b].antrieb === 'schiff' || D.einheiten[b].antrieb === 'luft' ? 1 : 0), D.einheiten[b].antrieb === 'schiff' ? { x: 6 } : {}]]); return R.schaden(z, hole(z, 1), hole(z, 2)); };
  assert.ok(s('abfangjaeger', 'bombendrohne') >= 50 && s('abfangjaeger', 'roboter') < 10);
  assert.ok(s('bomber', 'kreuzer') >= 50);
  assert.equal(D.einheiten.bomber.luft, 0); assert.ok(s('kanonenboot', 'berger') > s('zerstoerer', 'berger'));
  assert.ok(Math.ceil(100 / s('uboot', 'schwarmtraeger')) === 2);
});

test('Spielstände mit getauchten und verratenen U-Booten bleiben gültig', () => {
  const z = R.neuePartie(INSEL, 'inselmeer'); z.einheiten[0].typ = 'uboot'; z.einheiten[0].blitz = true;
  assert.equal(mangel({ zustand: z, schritt: 'zug', zuege: [], angriffe: [] }, D, ['inselmeer']), null);
});

// ---- Computergegner ----

/** Die Probekarte, nur mit diesen Einheiten. */
function insel(einheiten) {
  const z = R.neuePartie({ ...INSEL, material: 0, einheiten: einheiten.map(([typ, seite, x, y]) => ({ typ, seite, x, y })) }, 'inselmeer');
  return z;
}

test('Der Computergegner plant ohne Nebel genauso, ob ein unbemerktes U-Boot da ist oder nicht', () => {
  const mit = insel([['traeger', 'A', 5, 5], ['zerstoerer', 'A', 4, 7], ['bomber', 'A', 6, 6], ['tauchdrohne', 'B', 10, 5], ['kreuzer', 'B', 11, 9]]);
  const ohne = structuredClone(mit); ohne.einheiten = ohne.einheiten.filter(u => u.typ !== 'tauchdrohne');
  assert.equal(R.sieht(mit, 'A', hole(mit, 4)), false);
  for (const stufe of ['mittel', 'schwer']) for (const saat of [1, 2, 3]) {
    assert.deepEqual(B.planeZug(mit, stufe, saat), B.planeZug(ohne, stufe, saat));
    const m = { ...mit, phase: 2 }, o = { ...ohne, phase: 2 };
    assert.deepEqual(B.planeAngriff(m, stufe, saat), B.planeAngriff(o, stufe, saat));
  }
});

test('Der Computergegner greift mit U-Booten Schiffe an und beachtet dabei den Wert gegen Schiffe', () => {
  const z = stand([['uboot', 'B', 7, 5], ['traeger', 'A', 5, 5]]);
  assert.deepEqual(B.planeAngriff(z, 'mittel', 3), [{ id: 1, ziel: 2 }]);
  const wahl = { ...insel([['uboot', 'A', 7, 11], ['kreuzer', 'B', 6, 13], ['schwimmdrohne', 'B', 8, 10], ['zerstoerer', 'A', 9, 13]]), phase: 2 };
  for (const saat of [1, 3, 5, 7]) assert.equal(B.planeAngriff(wahl, 'schwer', saat).find(a => a.id === 1).ziel, 2, 'Der Torpedo gehört dem großen Schiff');
});

test('Auch beim Vorausdenken im Angriff verrät nichts ein unbemerktes U-Boot in der Nähe', () => {
  for (const [saat, ...orte] of [[334, [4, 9], [8, 8], [11, 7], [6, 10], [7, 10], [9, 14]], [338, [6, 10], [3, 7], [5, 8], [4, 6], [4, 9], [3, 12]], [763, [0, 7], [7, 10], [3, 12], [5, 9], [6, 9], [4, 7]]]) {
    const typen = [['kanonenboot', 'A'], ['zerstoerer', 'A'], ['traeger', 'A'], ['kreuzer', 'B'], ['schwimmdrohne', 'B'], ['tauchdrohne', 'B']];
    const mit = { ...insel(typen.map((t, i) => [...t, ...orte[i]])), phase: 2 };
    assert.equal(R.sieht(mit, 'A', hole(mit, 6)), false);
    const ohne = { ...mit, einheiten: mit.einheiten.filter(u => u.id !== 6) };
    assert.deepEqual(B.planeAngriff(mit, 'schwer', saat), B.planeAngriff(ohne, 'schwer', saat));
  }
});

test('Ein U-Boot des Computers bleibt aus der Ortung eines Zerstörers, wenn dort nichts zu holen ist', () => {
  let nah = 0;
  for (const lage of [[['uboot', 'A', 7, 14], ['kreuzer', 'B', 7, 7], ['kundschafter', 'A', 7, 18]], [['uboot', 'A', 8, 9], ['kreuzer', 'B', 7, 11], ['kanonenboot', 'A', 7, 5]]]) for (let saat = 1; saat <= 10; saat++) {
    const z = insel(lage);
    const n = R.loeseAuf(z, B.planeZug(z, 'mittel', saat), []).zustand, u = hole(n, 1);
    if (R.geortet(n, 'B', u.x, u.y)) nah++;
  }
  assert.equal(nah, 0);
});

test('Der Geleitschutz des Computers ist der Zerstörer, auch wenn ein Kanonenboot näher am Träger liegt', () => {
  const z = insel([['traeger', 'A', 7, 14], ['kanonenboot', 'A', 7, 13], ['zerstoerer', 'A', 1, 11]]);
  const n = R.loeseAuf(z, B.planeZug(z, 'mittel', 4), []).zustand, t = hole(n, 1), d = hole(n, 3);
  assert.ok(R.abstand(d.x, d.y, t.x, t.y) < R.abstand(1, 11, 7, 14));
});

test('Der Computer baut Jäger nur gegen Flieger und Bomber nur gegen Schiffe oder Gepanzertes', () => {
  const baut = feinde => { const L = new Set(); for (let saat = 1; saat <= 12; saat++) {
    const z = R.neuePartie(INSEL, 'inselmeer'); z.material.A = 2000;
    z.einheiten = z.einheiten.filter(u => u.seite === 'A' && !['abfangjaeger', 'bomber', 'hubschrauber'].includes(u.typ));
    z.einheiten = z.einheiten.filter(u => u.x !== 4 || u.y !== 18);
    ['kundschafter', 'kundschafter', 'kundschafter', 'sturm', 'sturm', 'flak', 'flak', 'gelaende', 'panzer'].forEach((typ, i) => z.einheiten.push({ ...z.einheiten[0], id: 50 + i, typ, x: 1 + i, y: 19 }));
    feinde.forEach((typ, i) => z.einheiten.push({ ...z.einheiten[0], id: 90 + i, seite: 'B', typ, x: 3 + i * 2, y: 6 }));
    for (const b of B.planeZug(z, 'mittel', saat)) if (b.art === 'bauen') L.add(b.typ);
  } return L; };
  const luft = baut(['drohne', 'drohne', 'bombendrohne']), see = baut(['kreuzer', 'ponton', 'schwarmtraeger', 'kreuzer']);
  assert.ok(luft.has('abfangjaeger') && !luft.has('bomber'), [...luft].join());
  assert.ok(see.has('bomber') && !see.has('abfangjaeger'), [...see].join());
});
