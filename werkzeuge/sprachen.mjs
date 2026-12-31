// Sprachdateien prüfen und ausgeben. Der deutsche Text ist der Schlüssel (siehe app/sprache.js, Begriffe in doku/englisch.md).
//   node werkzeuge/sprachen.mjs                 fehlende und überzählige Einträge je Sprache
//   node werkzeuge/sprachen.mjs --json [datei]  { de: [Schlüssel …], en: { deutsch: englisch } }, zum Beispiel für die PC-Fassung
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { AKTE, MISSIONEN, FILME, FUNDTEXT } from '../app/missionen.js';
import { SPRUECHE } from '../app/fern.js';
import { STANDARD } from '../app/grafikstil.js';
import { STILE } from '../ansicht/stile/verzeichnis.js';
import { RAENGE, nameVon } from '../regeln/erfahrung.js';

const W = new URL('../', import.meta.url), lies = p => readFileSync(new URL(p, W), 'utf8');
const dateien = d => readdirSync(new URL(d, W), { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'sprachen' ? [] : dateien(d + e.name + '/')) : e.name.endsWith('.js') ? [d + e.name] : []);
const fest = roh => new Function('return ' + roh)();

/** Ende der Zeichenkette oder Vorlage ab s[i], dazu die festen Stücke der Vorlage */
function kette(s, i) {
  const q = s[i], teile = []; let a = i + 1;
  for (let k = i + 1; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === q) { teile.push(s.slice(a, k)); return { ende: k + 1, teile: teile.map(t => fest(q === '`' ? '`' + t + '`' : q + t + q)) }; }
    if (q === '`' && s[k] === '$' && s[k + 1] === '{') {
      teile.push(s.slice(a, k)); let tief = 1; k += 2;
      while (tief) { if (`'"\``.includes(s[k])) { k = kette(s, k).ende; continue; } if (s[k] === '{') tief++; else if (s[k] === '}') tief--; k++; }
      a = k; k--;
    }
  }
  throw new Error('Offene Zeichenkette: ' + s.slice(i, i + 60));
}
/** Alle Schlüssel in tx('…'), tx`…` und txIn('Bereich', '…') eines Quelltexts */
export function schluesselAus(s) {
  const L = [];
  for (const m of s.matchAll(/(?<![\w.])tx\(?(?=['"`])/g)) { const k = kette(s, m.index + m[0].length); L.push(k.teile.reduce((a, t, i) => a + (i ? `{${i - 1}}` : '') + t, '')); }
  for (const m of s.matchAll(/(?<![\w.])txIn\('([^']+)', '([^']+)'\)/g)) L.push(`${m[1]}|${m[2]}`);
  return L;
}
const texte = (o, felder, an = false) => typeof o === 'string' ? (an && o ? [o] : []) : Array.isArray(o) ? o.flatMap(x => texte(x, felder, an)) : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, x]) => texte(x, felder, felder.includes(k))) : [];
const FELDER = [...lies('app/app.js').matchAll(/(\w+) = txTief\((\w+)_DE, (\[[^\]]*\])\)/g)].reduce((o, m) => ({ ...o, [m[1]]: fest(m[3]) }), {});

/** Deutsche Schlüssel nach Herkunft: oberflaeche, daten, missionen */
export function schluessel() {
  const code = [...dateien('app/'), ...dateien('ansicht/')], O = new Set(), D = new Set(), M = new Set();
  for (const f of code) if (f !== 'app/sprache.js') for (const k of schluesselAus(lies(f))) O.add(k);
  for (const m of lies('index.html').matchAll(/aria-label="([^"]*)"/g)) O.add(m[1]);
  for (const s of [STANDARD, ...STILE]) { O.add(s.name); O.add(s.text); }
  for (const s of Object.values(SPRUECHE)) O.add(s);
  for (const z of ['erledigt', 'offen', 'gesperrt', 'verloren', 'laeuft']) O.add('Lage|' + z);
  for (const f of ['ansicht/karte.js', 'ansicht/stile/retro/ansicht.js']) for (const z of Object.values(fest('(' + lies(f).match(/BAUZEICHEN = Object\.fromEntries\(Object\.entries\((\{[^}]*\})/)[1] + ')'))) if (/[A-Z]/.test(z)) O.add('Bauzeichen|' + z);
  // Meldungen der Regeln kommen als Fehler herauf
  for (const f of dateien('regeln/')) for (const m of lies(f).matchAll(/new Error\((?=['"`])/g)) for (const t of kette(lies(f), m.index + m[0].length).teile) for (const u of t.split(': ')) if (/\p{L}{3}/u.test(u)) O.add(u);
  for (const f of readdirSync(new URL('daten/', W))) if (f.endsWith('.json')) for (const t of texte(JSON.parse(lies('daten/' + f)), ['name', 'text'])) D.add(t);
  for (const t of [...RAENGE, ...['A', 'B'].flatMap(seite => Array.from({ length: 200 }, (_, name) => nameVon({ seite, name })).filter(n => !/ \d$/.test(n)))]) D.add(t);
  for (const t of [...Object.values(AKTE), ...Object.values(FUNDTEXT), ...texte(MISSIONEN, FELDER.MISSIONEN), ...texte(FILME, FELDER.FILME)]) if (typeof t === 'string') M.add(t);
  for (const k of O) { D.delete(k); M.delete(k); } for (const k of D) M.delete(k);
  return { oberflaeche: [...O], daten: [...D], missionen: [...M] };
}
export const sprachen = () => readdirSync(new URL('app/sprachen/', W));
export const woerter = async s => Object.fromEntries(await Promise.all(['oberflaeche', 'daten', 'missionen'].map(async t => [t, (await import(new URL(`app/sprachen/${s}/${t}.js`, W))).default])));

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const K = schluessel(), alle = Object.values(K).flat(), i = process.argv.indexOf('--json');
  if (i > 0) {
    const aus = { de: alle }; for (const s of sprachen()) aus[s] = Object.assign({}, ...Object.values(await woerter(s)));
    const t = JSON.stringify(aus, null, 1) + '\n'; if (process.argv[i + 1]) writeFileSync(process.argv[i + 1], t); else process.stdout.write(t);
  } else for (const s of sprachen()) {
    const V = await woerter(s);
    for (const [t, L] of Object.entries(K)) { const da = new Set(L), hat = Object.keys(V[t]), f = L.filter(k => !Object.hasOwn(V[t], k)), z = hat.filter(k => !da.has(k)); console.log(`${s}/${t}: ${L.length} Texte, ${f.length} fehlen, ${z.length} zu viel`); for (const k of f) console.log('  fehlt  ' + JSON.stringify(k)); for (const k of z) console.log('  zu viel ' + JSON.stringify(k)); }
  }
}
