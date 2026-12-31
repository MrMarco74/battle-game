// Fernpartien über einen abgeglichenen Ordner, gleiches Protokoll wie app/fern.gd der Godot-Fassung. Ohne Oberfläche, damit es sich prüfen lässt.
// Ein Ordner ist hier { lies(name) → Text oder '', schreib(name, text) }. Umschlag: IV (16) + AES-256-CBC + HMAC-SHA256 (32).
const ZEICHEN = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // ohne I, L, O, U: Verwechslungsgefahr
export const LAENGE = 16, HOECHSTENS = 12000;
const REGELN = 5; // erhöhen, sobald sich an den Regeln etwas ändert, in beiden Fassungen
const STUPS_SPERRE = 43200; // Sekunden
export const SPRUECHE = [ // Reihenfolge ist Teil des Protokolls, es reist nur die Nummer
  'Willst du deinen Zug nicht endlich mal machen?', 'Meine Truppen setzen schon Rost an.',
  'Der Kaffee im Hauptquartier wird kalt, General.', 'Ich warte. Geduldig. Noch.'];

const bytes = t => new TextEncoder().encode(t), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const zufall = n => crypto.getRandomValues(new Uint8Array(n));
const verbinde = (...L) => { const a = new Uint8Array(L.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of L) { a.set(b, i); i += b.length; } return a; };
const sha = async t => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(t))));
const macSchluessel = roh => crypto.subtle.importKey('raw', roh, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const ab = async (code, zweck) => new Uint8Array(await crypto.subtle.sign('HMAC', await macSchluessel(bytes(code)), bytes('battle-1-' + zweck)));
const aes = async (code, art) => crypto.subtle.importKey('raw', await ab(code, 'enc'), 'AES-CBC', false, [art]);
/** JSON mit sortierten Schlüsseln, wie Godot es schreibt. Die Prüfsummen hängen daran. */
export const kanon = o => (Array.isArray(o) ? `[${o.map(kanon).join(',')}]` : o && typeof o === 'object' ? `{${Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${kanon(o[k])}`).join(',')}}` : JSON.stringify(o));

export const neuerCode = () => [...zufall(LAENGE)].map(b => ZEICHEN[b & 31]).join('');
export const neuesToken = () => hex(zufall(32));
export const putzeCode = t => [...t.slice(0, 200).toUpperCase().replaceAll('O', '0').replaceAll('I', '1').replaceAll('L', '1')].filter(c => ZEICHEN.includes(c)).join('');
export const schoen = code => code.match(/.{1,4}/g)?.join('-') ?? '';
export const kennung = async code => hex((await ab(code, 'id')).slice(0, 16));
export const pruefsumme = async z => (await sha(kanon(z))).slice(0, 24);
/** Regeln und Karte beider Geräte müssen gleich sein. */
export const regelstand = async (D, karte) => (await sha(`${REGELN}|${kanon(D)}${kanon(karte)}`)).slice(0, 24);

const siegeltext = async (code, wofuer, d) => verbinde(bytes(`${await kennung(code)}|${wofuer}|`), d);
export async function packe(code, wofuer, was) {
  const iv = zufall(16), d = verbinde(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, await aes(code, 'encrypt'), bytes(JSON.stringify(was)))));
  const s = await crypto.subtle.sign('HMAC', await macSchluessel(await ab(code, 'mac')), await siegeltext(code, wofuer, d));
  return btoa(String.fromCharCode(...verbinde(d, new Uint8Array(s))));
}
/** Liefert null, wenn etwas nicht stimmt. Entschlüsselt wird erst nach geprüftem Siegel. */
export async function oeffne(code, wofuer, umschlag) {
  if (typeof umschlag !== 'string' || umschlag.length > HOECHSTENS) return null;
  try {
    const a = Uint8Array.from(atob(umschlag), c => c.charCodeAt(0));
    if (a.length < 64 || a.length % 16) return null;
    const d = a.slice(0, -32);
    if (!await crypto.subtle.verify('HMAC', await macSchluessel(await ab(code, 'mac')), a.slice(-32), await siegeltext(code, wofuer, d))) return null;
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: d.slice(0, 16) }, await aes(code, 'decrypt'), d.slice(16))));
  } catch { return null; }
}

const FELDER = { zug: ['art', 'id', 'x', 'y'], aussteigen: ['art', 'id', 'x', 'y'], zuenden: ['art', 'id'], einwurzeln: ['art', 'id'], bauen: ['art', 'typ', 'x', 'y'], legen: ['art', 'id', 'x', 'y'], sperren: ['art', 'id', 'x', 'y'], raeumen: ['art', 'id', 'x', 'y'] };
const EINSATZ = { material: [], kapsel: ['id'], aufklaerung: ['x', 'y'], stoerung: ['x', 'y'], orbital: ['x', 'y'] };
const felderVon = b => (b.art !== 'satellit' ? (Object.hasOwn(FELDER, b.art) ? FELDER[b.art] : null) : Object.hasOwn(EINSATZ, b.einsatz) ? ['art', 'einsatz', ...EINSATZ[b.einsatz], ...(b.einsatz === 'orbital' && Object.hasOwn(b, 'richtung') ? ['richtung'] : [])] : null);
/** Fremde Befehle sind nur Daten: Form und Grenzen hier, Erlaubtes prüfen danach die Regeln. */
export const befehleOk = (L, zug, z, einheiten) => Array.isArray(L) && L.length <= 300 && L.every(b => {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return false;
  const felder = !zug ? ['id', 'ziel'] : felderVon(b), hat = k => Object.hasOwn(b, k);
  return felder && Object.keys(b).length === felder.length && felder.every(hat)
    && ['id', 'x', 'y'].every(k => !hat(k) || (Number.isInteger(b[k]) && b[k] >= 0 && b[k] < 100000))
    && (!hat('richtung') || (Number.isInteger(b.richtung) && b.richtung >= 0 && b.richtung < 6))
    && (!hat('x') || (b.x < z.breite && b.y < z.hoehe)) && (!hat('typ') || (typeof b.typ === 'string' && Object.hasOwn(einheiten, b.typ)))
    && (!hat('ziel') || b.ziel === null || Number.isInteger(b.ziel));
});

const ok = async (o, name, text) => { try { await o.schreib(name, text); return { ok: true }; } catch { return { fehler: 'ablage' }; } };
/** f: { code, token, platz }. Jeder schreibt nur eigene Dateien, so entstehen beim Abgleich keine Konflikte. */
export async function frage(o, f, art, was = {}) {
  const basis = 'battle-' + await kennung(f.code), kopf = await o.lies(basis + '.kopf');
  if (art === 'anlegen') return kopf ? { fehler: 'ablage' } : ok(o, basis + '.kopf', was.kopf);
  if (!kopf) return { fehler: 'unbekannt' };
  const gast = await o.lies(basis + '.gast');
  if (art === 'schau') return { kopf, voll: gast !== '' };
  if (art === 'beitreten') { const marke = await sha(f.token); return gast === marke ? { ok: true } : gast ? { fehler: 'voll' } : ok(o, basis + '.gast', marke); }
  const er = 1 - f.platz, post = (platz, n) => `${basis}.${platz}.${String(n).padStart(3, '0')}`;
  const zahl = async platz => { let n = 0; while (n < 400 && await o.lies(post(platz, n + 1))) n++; return n; };
  const stups = async platz => { try { const s = JSON.parse(await o.lies(`${basis}.${platz}.stups`)); return Number.isInteger(s.spruch) && SPRUECHE[s.spruch] && Number.isInteger(s.phase) && Number.isInteger(s.zeit) ? s : null; } catch { return null; } };
  const meine = await zahl(f.platz), seine = await zahl(er), jetzt = Math.floor(Date.now() / 1000);
  const warten = Math.min(Math.max(((await stups(f.platz))?.zeit ?? 0) + STUPS_SPERRE - jetzt, 0), STUPS_SPERRE);
  if (art === 'senden') {
    const alt = await o.lies(post(f.platz, was.phase));
    if (alt) return alt === was.daten ? { ok: true } : { fehler: 'schon gesendet' };
    return was.phase === meine + 1 ? ok(o, post(f.platz, was.phase), was.daten) : { fehler: 'nicht dran' };
  }
  if (art === 'stand') {
    const an = await stups(er);
    return { da: gast !== '', daten: meine >= was.phase && seine >= was.phase ? await o.lies(post(er, was.phase)) : null, stups: an && an.phase > meine ? an.spruch : null, stupsen: gast && meine > seine ? warten : null };
  }
  if (!gast || meine <= seine) return { fehler: 'nicht noetig' };
  return warten ? { fehler: 'zu oft' } : ok(o, `${basis}.${f.platz}.stups`, JSON.stringify({ spruch: was.spruch, phase: meine, zeit: jetzt }));
}

// ---- Anstupser aufs Handy über ntfy.sh: Dorthin geht nur der Spruch, kein Code, kein Name und nichts aus der Partie ----
export const themaOk = t => typeof t === 'string' && /^battle-[0-9a-z]{12}$/.test(t);
export const neuesThema = () => 'battle-' + neuerCode().slice(0, 12).toLowerCase();
const handyDatei = async (f, platz) => `battle-${await kennung(f.code)}.${platz}.handy`;
export const handyVon = async (o, f, platz) => { const t = (await oeffne(f.code, `handy|${platz}`, await o.lies(await handyDatei(f, platz))))?.thema; return themaOk(t) ? t : ''; };
/** Legt das eigene Thema für den Mitspieler ab, oder nimmt es mit '' zurück. */
export async function meldeHandy(o, f, thema) {
  if (await handyVon(o, f, f.platz) !== thema) await ok(o, await handyDatei(f, f.platz), await packe(f.code, `handy|${f.platz}`, { thema }));
}
export async function klingle(thema, spruch) {
  if (!themaOk(thema)) return false;
  try { return (await fetch('https://ntfy.sh/' + thema, { method: 'POST', headers: { Title: 'Battle' }, body: spruch, signal: AbortSignal.timeout(12000) })).ok; } catch { return false; }
}
