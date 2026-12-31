// Geräusche. Zuerst die Aufnahmen aus toene/toene.bin (Herkunft: battle-assets/toene), sonst im Browser erzeugt.
import { tx } from './sprache.js';
import { VORSATZ } from './vorsatz.js';
import { SCHIFFE, fahrKlang } from '../ansicht/klang.js';

/** Baut alle Geräusche für einen (auch Offline-)Audiokontext. */
export function macheKlang(ctx, aus) {
  const rausch = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const huelle = (t, laut, dauer, an = .004) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + an); g.gain.exponentialRampToValueAtTime(.0001, t + dauer); g.connect(aus); return g; };
  const krach = (t, dauer, laut, von, bis, art = 'lowpass', q = .8, an) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = rausch; s.loop = true; f.type = art; f.Q.value = q;
    f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(bis, t + dauer); s.connect(f).connect(huelle(t, laut, dauer, an)); s.start(t, Math.random()); s.stop(t + dauer + .02);
  };
  const ton = (t, dauer, laut, von, bis, art = 'sine', an) => { const o = ctx.createOscillator(); o.type = art; o.frequency.setValueAtTime(von, t); o.frequency.exponentialRampToValueAtTime(bis, t + dauer); o.connect(huelle(t, laut, dauer, an)); o.start(t); o.stop(t + dauer + .02); };
  const jetzt = () => ctx.currentTime + .01;
  return {
    tipp() { ton(jetzt(), .05, .12, 900, 700, 'triangle'); },
    /** Ein Anschlag am Terminal, jedes Mal etwas anders. */
    zeichen() { const t = jetzt(), h = 1500 + Math.random() * 900; krach(t, .018, .16, h * 1.6, h, 'bandpass', 2, .001); ton(t, .014, .05, h, h * .7, 'square', .001); },
    befehl() { const t = jetzt(); ton(t, .07, .16, 520, 520, 'triangle'); ton(t + .07, .1, .16, 780, 780, 'triangle'); },
    dran() { const t = jetzt(); ton(t, .22, .2, 330, 330, 'triangle'); ton(t + .16, .35, .2, 495, 495, 'triangle'); },
    /** schwer: tiefes Brummen, sonst heller. Maschinen klingen metallisch. */
    fahren(dauer, seite, schwer) {
      const t = jetzt(); krach(t, dauer, schwer ? .3 : .18, schwer ? 260 : 480, schwer ? 200 : 380, 'lowpass', 2, .08);
      if (seite === 'A') ton(t, dauer, .16, schwer ? 52 : 84, schwer ? 46 : 74, 'sawtooth', .08);
      else for (let i = 0; i < dauer / .16; i++) ton(t + i * .16, .07, .13, 210 + (i % 2) * 60, 120, 'square');
    },
    /** Rauschendes Wasser über einem tiefen Motor. */
    schwimmen(dauer) { const t = jetzt(); krach(t, dauer, .22, 900, 600, 'lowpass', .7, .1); ton(t, dauer, .18, 44, 40, 'triangle', .1); },
    schuss(art) {
      const t = jetzt();
      if (art === 'mg') for (let i = 0; i < 5; i++) { krach(t + i * .08, .07, .55, 3200, 500); ton(t + i * .08, .05, .3, 220, 70); }
      else if (art === 'strahl') { ton(t, .3, .28, 1500, 180, 'sawtooth'); krach(t, .2, .2, 5000, 900, 'bandpass', 3); }
      else if (art === 'dorn' || art === 'sporen') { for (let i = 0; i < 3; i++) krach(t + i * .1, .16, .4, 2200, 600, 'bandpass', 2); ton(t, .3, .25, 160, 60); }
      else if (art === 'rakete' || art === 'torpedo') { krach(t, .75, .6, 500, 2600, 'bandpass', 1, .06); ton(t, .25, .4, 90, 45); }
      else { krach(t, .38, .9, 2600, 120); ton(t, .32, .8, 130, 36); }
    },
    treffer() { const t = jetzt(); krach(t, .4, .75, 1700, 90); ton(t, .28, .5, 95, 34); krach(t, .12, .3, 4200, 2200, 'bandpass', 4); },
    explosion() { const t = jetzt(); krach(t, 1.5, 1, 1500, 45); ton(t, .9, .9, 80, 24); krach(t + .12, .9, .4, 2600, 300, 'bandpass', 1); },
    repariert() { const t = jetzt(); for (const [i, f] of [[0, 1200], [.13, 1500], [.26, 1350]]) ton(t + i, .09, .13, f, f * .8, 'square'); },
    sieg() { const t = jetzt(); [262, 330, 392, 523].forEach((f, i) => { ton(t + i * .17, i === 3 ? 1 : .24, .25, f, f, 'triangle'); ton(t + i * .17, i === 3 ? 1 : .24, .12, f / 2, f / 2, 'sawtooth'); }); },
  };
}

const ABLAGE = `${VORSATZ}.ton`;
let ctx = null, klang = null, an = true, ausgang = null;
const VARIANTEN = 2, DATEIEN = ['mg', 'kanone', 'rakete', 'strahl', 'treffer', 'explosion', 'kette', 'rad', 'fuss', 'beine', 'hubschrauber', 'drohne', 'repariert', 'dran', 'befehl', 'sieg', 'haubitze', 'dorn', 'sporen', 'wurzel', 'mine', 'bauen', 'satellit', 'orbital', 'boot', 'schiff', 'schiffsturbine', 'schiffsgeschuetz', 'schiffstreffer', 'untergang', 'duese', 'torpedo', 'tauchen'];
const LAUT = { kette: .5, rad: .5, fuss: .6, beine: .55, hubschrauber: .55, drohne: .5, befehl: .4, dran: .5, mg: .8, treffer: .8, wurzel: .55, satellit: .4, bauen: .8, boot: .5, schiff: .5, schiffsturbine: .5, duese: .3, tauchen: .75 };
const puffer = {};
/** Alle Aufnahmen stecken in einer Datei, gepackt von werkzeuge/toene.mjs. */
async function ladeToene() {
  try {
    const a = await fetch('toene/toene.bin'); if (!a.ok) throw new Error(a.status);
    const b = await a.arrayBuffer(), n = new DataView(b).getUint32(0, true), wo = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    for (const name of DATEIEN) for (let i = 1; i <= VARIANTEN; i++) {
      const [ort, lang] = wo[`${name}_${i}`] ?? []; if (!lang) continue;
      new Promise((ja, nein) => ctx.decodeAudioData(b.slice(4 + n + ort, 4 + n + ort + lang), ja, nein)).then(p => { (puffer[name] ??= []).push(p); }).catch(() => { /* dann gilt das erzeugte Geräusch */ });
    }
  } catch (e) { console.warn('Geräusche', e); }
}
/** Spielt eine Aufnahme, bei dauer als Schleife mit Ausblenden. Falsch, wenn keine geladen ist. */
function aufnahme(name, dauer) {
  const L = puffer[name]; if (!L?.length) return false;
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, laut = LAUT[name] ?? 1; s.buffer = L[Math.floor(Math.random() * L.length)]; s.playbackRate.value = .95 + Math.random() * .1; s.connect(g).connect(ausgang); g.gain.setValueAtTime(laut, t); s.start();
  if (dauer) { const ende = t + Math.max(.5, dauer); s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + .12); g.gain.setValueAtTime(laut, ende - .2); g.gain.linearRampToValueAtTime(0, ende + .15); s.stop(ende + .2); }
  return true;
}
/** Ohne Aufnahme springt das nächstliegende erzeugte Geräusch ein. */
const ERSATZ = { mine: 'explosion', orbital: 'explosion', bauen: 'repariert', satellit: 'befehl', schiffstreffer: 'treffer', untergang: 'explosion', tauchen: 'schwimmen' };
try { an = localStorage.getItem(ABLAGE) !== 'aus'; } catch { /* ohne Speicher bleibt der Ton an */ }
/**
 * iOS schaltet Webton mit dem Stummschalter stumm, solange die Seite nicht als Medienwiedergabe gilt.
 * Neuere Fassungen kennen dafür audioSession, ältere brauchen ein laufendes (stilles) Audioelement.
 */
let still = null;
function alsMedien() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch { /* dann gilt der Stummschalter */ } return; }
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
  if (!still) {
    const n = 8000, d = new DataView(new ArrayBuffer(44 + n)), s = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
    s(0, 'RIFF'); d.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); s(36, 'data'); d.setUint32(40, n, true);
    for (let i = 0; i < n; i++) d.setUint8(44 + i, 128);
    still = new Audio(URL.createObjectURL(new Blob([d.buffer], { type: 'audio/wav' }))); still.loop = true; still.setAttribute('playsinline', '');
  }
  if (still.paused) still.play().catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { still?.pause(); lied?.pause(); } else spieleLied(); });

// ---- Musik ----
// Als Ganzes geladen, weil iOS sonst Teilabrufe verlangt, die einfache Webserver nicht können.
// Ein einziges Audioelement für alle Stücke: iOS gibt nur das Element frei, das eine Berührung gestartet hat.
let lied = null, liedRegler = null, liedWunsch = null, geladen = null, musikAn = true, liedSeit = 0, liedStopp = 0, melde = () => {};
const LIEDLAUT = { titel: .7 }, lager = {}, liedLaut = () => LIEDLAUT[geladen] ?? .45;
try { musikAn = localStorage.getItem(`${VORSATZ}.musik`) !== 'aus'; } catch { /* bleibt an */ }
async function ladeLied() {
  const n = liedWunsch; if (!n || n === geladen || !musikAn) return;
  if (!lied) { lied = new Audio(); lied.loop = true; lied.setAttribute('playsinline', ''); lied.onplay = lied.onpause = () => melde(); }
  try {
    lager[n] ??= fetch(`musik/${n}.mp3`).then(async a => { if (!a.ok) throw new Error(a.status); return URL.createObjectURL(await a.blob()); });
    const url = await lager[n]; if (liedWunsch !== n || geladen === n) return;
    clearTimeout(liedStopp); lied.pause(); lied.src = url; geladen = n; spieleLied();
  } catch (e) { console.warn('Musik', e); delete lager[n]; }
}
/** Startet das Lied, wenn es gewünscht und erlaubt ist. Vor der ersten Berührung passiert nichts. */
function spieleLied() {
  if (!liedWunsch || geladen !== liedWunsch || !musikAn || !an || !ctx || document.hidden) return;
  if (!liedRegler) { liedRegler = ctx.createGain(); ctx.createMediaElementSource(lied).connect(liedRegler).connect(ctx.destination); }
  clearTimeout(liedStopp); const t = ctx.currentTime; liedRegler.gain.cancelScheduledValues(t); liedRegler.gain.setValueAtTime(liedLaut(), t);
  if (lied.paused) { liedSeit = performance.now(); lied.play().catch(() => {}); }
}
/** Wechselt weich zu einem Stück aus musik/ (true: Titelmusik) oder blendet aus (false). */
export function musik(was) {
  liedWunsch = was === true ? 'titel' : was || null;
  if (liedWunsch && geladen === liedWunsch) return spieleLied();
  if (!lied || lied.paused || !liedRegler) { ladeLied(); return; }
  const t = ctx.currentTime; liedRegler.gain.cancelScheduledValues(t); liedRegler.gain.setValueAtTime(liedLaut(), t); liedRegler.gain.linearRampToValueAtTime(0, t + 2);
  clearTimeout(liedStopp); liedStopp = setTimeout(() => { lied.pause(); lied.currentTime = 0; ladeLied(); }, 2100);
}
export const musikText = () => (!musikAn || !an ? tx('♪ Musik: aus') : lied && !lied.paused ? tx('♪ Musik: an') : tx('♪ Musik starten'));
export const beiMusik = f => { melde = f; };
export function schalteMusik() {
  // Dieselbe Berührung hat das Lied gerade erst gestartet: nicht gleich wieder ausschalten.
  if (lied && !lied.paused && performance.now() - liedSeit < 800) return;
  musikAn = !an || !musikAn || !lied || lied.paused; if (musikAn && !an) schalteTon(true);
  try { localStorage.setItem(`${VORSATZ}.musik`, musikAn ? 'an' : 'aus'); } catch { /* gilt nur jetzt */ }
  if (musikAn) { ladeLied(); wecke(); } else lied?.pause();
  melde();
}
/** iOS erlaubt Ton erst nach einer Berührung, deshalb bei jeder Berührung aufwecken. */
function wecke() {
  if (!an) return;
  alsMedien();
  if (!ctx) {
    const K = window.AudioContext ?? window.webkitAudioContext; if (!K) return;
    ctx = new K(); const begrenzer = ctx.createDynamicsCompressor(), laut = ctx.createGain(); laut.gain.value = .7; laut.connect(begrenzer).connect(ctx.destination); klang = macheKlang(ctx, laut); ausgang = laut; ladeToene();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  spieleLied();
}
for (const e of ['pointerup', 'touchend', 'click']) document.addEventListener(e, wecke, { capture: true, passive: true });
export const tonAn = () => an;
export function schalteTon(ein) { an = ein; try { localStorage.setItem(ABLAGE, ein ? 'an' : 'aus'); } catch { /* gilt dann nur bis zum Schliessen */ } if (ein) wecke(); else { still?.pause(); lied?.pause(); } }
/** Spielt eine Explosion und sagt in einem Satz, was der Browser dazu meldet. */
export async function testeTon() {
  if (!an) return tx('Der Ton ist ausgeschaltet.');
  wecke(); if (!ctx) return tx('Dieser Browser kann keinen Ton.');
  await Promise.race([ctx.resume().catch(() => {}), new Promise(f => setTimeout(f, 1500))]);
  if (ctx.state !== 'running') return tx`Der Browser sperrt den Ton (${ctx.state}).`;
  spiele('explosion');
  return tx`Explosion läuft, ${Object.values(puffer).flat().length} von ${DATEIEN.length * VARIANTEN} Geräuschen geladen. Nichts zu hören? Lautstärke hochdrehen.`;
}
/** spiele('schuss', 'mg') – still, wenn der Ton aus ist oder noch keine Berührung kam. */
export function spiele(name, ...a) {
  if (!an || !klang || ctx.state !== 'running') return;
  // Ein Tonfehler darf nie die Partie anhalten.
  try {
    if (name === 'fahren' ? aufnahme(fahrKlang(a[3]), a[0]) : aufnahme(name === 'schuss' ? a[0] : name)) return;
    klang[name === 'fahren' && SCHIFFE.has(a[3]) ? 'schwimmen' : ERSATZ[name] ?? name](...a);
  } catch (e) { console.error('Ton', name, e); }
}
