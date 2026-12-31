#!/usr/bin/env python3
"""Nimmt für einen Grafikstil eine feste Reihe von Bildern auf und meldet Zeichenaufrufe, Dreiecke und Konsolenfehler.

  python3 werkzeuge/stilbilder.py <kennung|standard> <zielordner> [--szenen gelaende,nacht] [--spar] [--gegen <ordner>] [--software]

--szenen   nur diese, sonst alle (Liste mit --liste)
--spar     mit Sparstufe
--gegen    vergleicht danach Punkt für Punkt mit einem früheren Lauf
--software rechnet ohne Grafikkarte. Gut für einzelne Szenen, menue_spiel und menue_partie dauern so viele Minuten
Ein Stil ohne 3D (ohne3d im Verzeichnis) zeichnet dieselben Szenen mit seiner eigenen Ansicht, Mitte und Feldgröße etwa wie bei den anderen;
lädt oder zeichnet dabei doch die 3D-Ansicht, steht das als Fehler im Bericht.
Uhr und Zufall sind angehalten, zwei Läufe auf demselben Rechner ergeben dieselben Bilder. Braucht playwright mit Chromium, für --gegen
und die Übersicht bogen.jpg auch Pillow und numpy. Rückgabewert 1 bei Fehlern in der Konsole oder ausgefallenen Szenen.
"""
import argparse, functools, http.server, json, os, re, signal, socketserver, subprocess, sys, threading
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
lade = lambda n: json.loads((WURZEL / 'daten' / n).read_text(encoding='utf8'))
FARBKARTE = '#e8e0d0'

# ---- Stellungen ----
def stellung(g, einh=(), geb=(), **k):
    es = [dict({'in': None}, id=f'e{i}', typ=t, seite=s[0], freund=len(s) > 1, x=x, y=y, lp=lp, ep=ep) for i, (t, s, x, y, lp, ep) in enumerate(einh)]
    return dict(dict(breite=len(g[0]), hoehe=len(g), gruen=False, gelaende=g, gebaeude=[dict(art=a, seite=s, x=x, y=y) for a, s, x, y in geb], einheiten=es, wracks=[], minen=[], sperren=[], ziel=None, phase=1, runde=1), **k)

def mission(n, einh, ordner='missionen', **k):
    """einh None: die Startaufstellung der Karte"""
    z = lade(f'{ordner}/{n}.json'); einh = einh if einh is not None else [(e['typ'], e['seite'], e['x'], e['y'], 100, 0) for e in z['einheiten']]
    return dict(stellung(z['gelaende'], einh), gruen=z.get('gruen', False), gebaeude=[dict(dict(seite=None), **g) for g in z['gebaeude']], **k)

# Jede Geländeart als Block, dazu Übergänge und jedes Bauwerk in allen Farben
GELAENDE = ['EEEWWWGGGSSS', 'EEEWWWGGGSSS', 'EEWWWGGGGSSS', '~~~~WWGGSSSE', 'E~~~~EEESSEE', 'EEE~~~~EEEEE', 'VVVE~~~~EPPP', 'VVVVEE~~~PTT', 'VVVVEEEEEPTR', 'EVVEEPPPPPRR', 'EEEEEPEERRTT', 'EEEEEPEETTRR', 'EEEEEEEEEEEE']
BAUTEN = [('hq', 'A', 1, 11), ('fabrik', 'A', 3, 11), ('mine', 'A', 4, 9), ('labor', None, 6, 8), ('hq', 'B', 1, 1), ('fabrik', 'B', 7, 4), ('zentrum', 'B', 9, 5), ('bunker', 'B', 4, 8), ('bunker', None, 7, 11), ('mine', None, 10, 4)]
D = lade('einheiten.json'); ALLE = list(D)
def parade():
    """Alle Einheiten: Menschen, Maschinen, Pflanzen als Gegner, dieselben noch einmal als Verbündete"""
    L, x, y = [], 0, 0
    for partei, seite in (('menschen', 'A'), ('maschinen', 'B'), ('pflanzen', 'B'), ('pflanzen', 'AF'), ('maschinen', 'AF')):
        for i, n in enumerate(n for n in ALLE if D[n]['partei'] == partei):
            if x > 9: x, y = 0, y + 1
            L.append((n, seite, x, y, 100 - i * 9, [0, 3, 6, 12, 25][i % 5])); x += 1
        x, y = 0, y + 1
    return stellung(['E' * 10] * (y + 1), L)

G7 = [('panzer', 'A', 5, 10, 80, 3), ('panzer', 'A', 7, 9, 100, 0), ('gelaende', 'A', 8, 10, 60, 0), ('kundschafter', 'A', 6, 9, 100, 1), ('raketen', 'A', 6, 11, 100, 0), ('hubschrauber', 'A', 3, 9, 90, 0), ('haubitze', 'A', 4, 11, 100, 0), ('pflanze', 'AF', 4, 7, 100, 0), ('ranke', 'AF', 5, 8, 70, 0), ('spinne', 'B', 7, 7, 100, 0), ('jaeger', 'B', 8, 7, 30, 0), ('roboter', 'B', 6, 8, 100, 0), ('geschuetz', 'B', 7, 5, 100, 0), ('drohne', 'B', 9, 8, 80, 0), ('greifer', 'B', 4, 5, 100, 0)]
STADT = [('panzer', 'A', 5, 11, 100, 1), ('sturm', 'A', 4, 10, 100, 0), ('kundschafter', 'A', 7, 11, 45, 0), ('pionier', 'A', 6, 12, 100, 0), ('roboter', 'B', 5, 7, 100, 0), ('spinne', 'B', 7, 8, 60, 0), ('belagerer', 'B', 8, 7, 100, 0), ('abwehr', 'B', 2, 6, 100, 0)]
NACHT = [('panzer', 'A', 4, 8, 100, 1), ('kundschafter', 'A', 5, 9, 100, 0), ('gelaende', 'A', 7, 8, 100, 0), ('raketen', 'A', 5, 10, 100, 0), ('spinne', 'B', 5, 6, 100, 0), ('jaeger', 'B', 7, 6, 70, 0)]
SPUREN = [dict(id='x1', typ='roboter', seite='B', x=3, y=4), dict(id='x2', typ='geschuetz', seite='B', x=6, y=3)]
STELLUNGEN = dict(sperren=[dict(x=5, y=8), dict(x=6, y=8)], minen=[dict(x=4, y=9, seite='A'), dict(x=7, y=9, seite='B')], wracks=[dict(x=3, y=8, typ='panzer'), dict(x=8, y=8, typ='jaeger')])
bunkerkarte = lambda: stellung(['E' * 12] * 14, [('kundschafter', 'A', 5, 10, 100, 0), ('greifer', 'B', 6, 6, 80, 0), ('pionier', 'A', 3, 10, 100, 0)], [('bunker', 'A', 5, 10), ('bunker', 'B', 6, 6), ('bunker', None, 8, 10), ('zentrum', 'A', 3, 6)], **STELLUNGEN)
# Sondereinheiten und Sondergebäude, Schiffe und Häfen, der Sprengkopf. Der Urbaum steht hier neben den anderen, obwohl eine Partie höchstens zwei davon hat
SONDER = [('landkreuzer', 'A', 8, 11, 90, 6), ('panzer', 'A', 7, 12, 100, 0), ('sturm', 'A', 9, 12, 100, 0), ('schreiter', 'B', 6, 9, 70, 3), ('jaeger', 'B', 7, 8, 100, 0), ('urbaum', 'AF', 10, 10, 100, 0), ('ranke', 'AF', 11, 11, 100, 0), ('roboter', 'B', 5, 10, 100, 0)]
FLOTTE = [('traeger', 'A', 8, 14, 100, 3), ('zerstoerer', 'A', 7, 11, 80, 0), ('landungsboot', 'A', 7, 14, 100, 0), ('hubschrauber', 'A', 6, 13, 100, 0), ('panzer', 'A', 6, 17, 100, 0), ('schwarmtraeger', 'B', 7, 8, 100, 0), ('kreuzer', 'B', 8, 11, 60, 1), ('ponton', 'B', 6, 9, 100, 0), ('drohne', 'B', 8, 9, 100, 0)]
# Die neuen Boote und Flieger beider Seiten, dazu je ein U-Boot aufgetaucht und getaucht
MEERESAKT = [('kanonenboot', 'A', 6, 14, 100, 0), ('uboot', 'A', 7, 13, 100, 0), ('uboot', 'A', 8, 14, 80, 1), ('abfangjaeger', 'A', 6, 12, 100, 0), ('bomber', 'A', 8, 12, 100, 3), ('schwimmdrohne', 'B', 6, 9, 70, 0), ('tauchdrohne', 'B', 7, 10, 100, 0), ('tauchdrohne', 'B', 8, 9, 100, 0), ('abfangdrohne', 'B', 6, 7, 100, 0), ('bombendrohne', 'B', 8, 7, 90, 0)]
def tauche(z, *ids):
    for u in z['einheiten']: u['tief'] = u['id'] in ids
    return z
def sonder(z, bau=()):
    """Weist den Sondergebäuden ihre Seite zu"""
    for g in z['gebaeude']: g.update(dict(bau).get((g['x'], g['y']), {}))
    return z
kronwerk = lambda L: sonder(mission('kronwerk', L, 'karten'), {(9, 13): dict(seite='A', bau=dict(typ='landkreuzer', seite='A', fertig=4)), (4, 4): dict(seite='B'), (2, 12): dict(art='mutterbaum', seite='A', freund=True)})
insel = lambda L: mission('inselmeer', L, 'karten', meer=True)
kopf = lambda **k: dict(sprengkopf=dict(dict(x=7, y=0, traeger=None, stand=0, seite=None, rest=None), **k))
def damm(voll):
    z = lade('missionen/m9.json'); d = next(g for g in z['gebaeude'] if g['art'] == 'damm')
    return dict(z=mission('m9', [('panzer', 'A', 3, d['y'] + 3, 100, 0), ('roboter', 'B', 8, d['y'] + 2, 100, 0)], flut=z['flut'], geflutet=voll), blick=(d['x'], d['y'] + 3), zoom=.75)

# ---- Szenen: Karte (z), Ablauf (lauf: Ereignisse, bis: Augenblick in ms, bis2d: abweichend für Stile ohne 3D), Einzelansicht oder Seite der App ----
DUELL = dict(z=mission('m7', [('panzer', 'A', 5, 10, 80, 6), ('roboter', 'B', 6, 8, 100, 3)]), blick=(5, 9), zoom=.5, gross=True, lauf=[dict(art='angriff', id='e0', ziel='e1', schaden=45, lp=55)])
SZENEN = {
    'gelaende': dict(z=stellung(GELAENDE, geb=BAUTEN), blick=(6, 6), zoom=1),
    'gelaende_gruen': dict(z=stellung(GELAENDE, geb=BAUTEN, gruen=True), blick=(6, 6), zoom=1),
    'gelaende_nah': dict(z=stellung(GELAENDE, geb=BAUTEN), blick=(5, 4), zoom=.45),
    'gelaende_nacht': dict(z=stellung(GELAENDE, geb=BAUTEN), blick=(6, 6), zoom=1, nacht=True),
    'einheiten': dict(z=parade(), blick=(4, 3), zoom=.8),
    'spiel': dict(z=mission('m7', G7), blick=(5, 8), zoom=.5),
    'marken': dict(z=mission('m7', G7), blick=(6, 8), zoom=.55, marken=True),
    'stellungen': dict(z=bunkerkarte(), blick=(5, 8), zoom=.5),
    'stellungen_nacht': dict(z=bunkerkarte(), blick=(5, 8), zoom=.5, nacht=True),
    'stadt': dict(z=mission('o1', STADT, sperren=[dict(x=6, y=11)]), blick=(5, 9), zoom=.62),
    'nacht': dict(z=mission('n2', NACHT), blick=(5, 7), zoom=.66, nacht=True),
    'nebel': dict(z=mission('m7', G7), blick=(5, 7), zoom=.66, nebel=2, spuren=SPUREN),
    'nebel_nacht': dict(z=mission('n2', NACHT), blick=(5, 7), zoom=.66, nacht=True, nebel=2, spuren=SPUREN),
    'kronwerk': dict(z=kronwerk(None), blick=(6, 9), zoom=1), 'sonder': dict(z=kronwerk(SONDER), blick=(8, 11), zoom=.45), 'sonder_bauten': dict(z=kronwerk(SONDER), blick=(6, 10), zoom=.75),
    'inselmeer': dict(z=insel(None), blick=(6, 10), zoom=1), 'flotte': dict(z=insel(FLOTTE), blick=(7, 12), zoom=.55), 'flotte_nacht': dict(z=insel(FLOTTE), blick=(7, 12), zoom=.55, nacht=True),
    'meeresakt': dict(z=tauche(insel(MEERESAKT), 'e2', 'e7'), blick=(7, 11), zoom=.5), 'meeresakt_nacht': dict(z=tauche(insel(MEERESAKT), 'e2', 'e7'), blick=(7, 11), zoom=.5, nacht=True),
    'torpedo': dict(z=tauche(insel(MEERESAKT), 'e2', 'e7'), blick=(7, 11), zoom=.5, bis=1650, bis2d=1000, lauf=[dict(art='angriff', id='e2', ziel='e5', schaden=40, lp=30)]),
    'zweikampf_uboot': dict(z=tauche(insel(MEERESAKT), 'e2', 'e7'), blick=(7, 11), zoom=.5, gross=True, bis=1650, lauf=[dict(art='angriff', id='e2', ziel='e5', schaden=40, lp=30)]), 'zweikampf_flieger': dict(z=insel(MEERESAKT), blick=(7, 11), zoom=.5, gross=True, bis=1750, lauf=[dict(art='angriff', id='e4', ziel='e8', schaden=40, lp=60)]),
    'zweikampf_drohnen': dict(z=insel(MEERESAKT), blick=(7, 11), zoom=.5, gross=True, bis=1750, lauf=[dict(art='angriff', id='e9', ziel='e0', schaden=40, lp=60)]),
    'sprengkopf': dict(z=mission('p5', None, **kopf()), blick=(9, 7), zoom=1), 'sprengkopf_nah': dict(z=mission('p5', None, **kopf()), blick=(8, 2), zoom=.45),
    'festung': dict(z=mission('p5', None, **kopf(x=5, y=11, stand=2, rest=2, seite='A')), blick=(5, 11), zoom=.5), 'nullpunkt': dict(z=mission('p5', [('panzer', 'A', 9, 8, 60, 0), ('jaeger', 'B', 2, 5, 50, 0)], **kopf(x=5, y=11, stand=2, rest=0, seite='A', gezuendet=True)), blick=(6, 10), zoom=.7),
    'flutzone': damm(False), 'flut': damm(True),
    'satellit': dict(z=mission('m7', G7), blick=(5, 8), zoom=.6, lauf=[dict(art='satellit', einsatz='aufklaerung', seite='A', x=5, y=7)], bis=700),
    'orbital_ziel': dict(z=mission('m7', G7), blick=(5, 8), zoom=.6, lauf=[dict(art='satellit', einsatz='orbital', seite='B', x=5, y=8)], bis=700),
    'orbital': dict(z=mission('m7', G7), blick=(5, 8), zoom=.6, lauf=[dict(art='einschlag', seite='B', x=5, y=8, treffer=[])], bis=1300),
    # Die drei Weltraumwaffen im Einschlag, dazu ihre bleibenden Spuren nebeneinander (die alten Szenen oben haben keine Waffe)
    **{n: dict(z=mission('m7', G7), blick=(5, 8), zoom=.6, lauf=[dict(art='einschlag', seite='B', x=5, y=8, waffe=n, treffer=[], felder=[], **k)], bis=b, bis2d=c) for n, b, c, k in (('staebe', 1700, 1700, dict(richtung=1)), ('laser', 1450, 1450, {}), ('komet', 2050, 2050, {}))},
    'narben': dict(z=stellung(['EEEEEEEEEE', 'EWWEEEEEWE', 'EEEEEEVVEE', 'EEPPPEEVVV', 'TTEETEEVVE', 'EEEEEEEEEE', 'EEWEEEEEEE', 'EWEEEEEEEE'], [], narben=[dict(x=x, y=4, waffe='staebe') for x in range(5)] + [dict(x=x, y=y, waffe='laser') for x, y in ((6, 6), (5, 6), (7, 6), (6, 5), (7, 5), (6, 7), (7, 7))]), blick=(5, 4), zoom=.6),
    'kampf': dict(z=mission('m7', G7), blick=(5, 9), zoom=.5, lauf=[dict(art='angriff', id='e1', ziel='e9', schaden=45, lp=55)], bis=1720, bis2d=1050),
    'zweikampf': dict(DUELL, bis=1750), 'zweikampf_nacht': dict(DUELL, bis=1750, nacht=True),
    'zweikampf_sonder': dict(z=kronwerk(SONDER), blick=(7, 10), zoom=.5, gross=True, bis=1750, lauf=[dict(art='angriff', id='e0', ziel='e3', schaden=40, lp=30)]), 'zweikampf_urbaum': dict(z=kronwerk(SONDER), blick=(7, 10), zoom=.5, gross=True, bis=1750, lauf=[dict(art='angriff', id='e5', ziel='e3', schaden=40, lp=30)]),
    'zweikampf_schiff': dict(z=insel(FLOTTE), blick=(7, 11), zoom=.5, gross=True, bis=1750, lauf=[dict(art='angriff', id='e1', ziel='e6', schaden=30, lp=30)]), 'zweikampf_traeger': dict(z=insel(FLOTTE), blick=(7, 11), zoom=.5, gross=True, bis=1750, lauf=[dict(art='angriff', id='e5', ziel='e0', schaden=30, lp=70)]),
    'einzel_mensch': dict(einzel='panzer', farbe='#5aa0f2', rang=2), 'einzel_maschine': dict(einzel='spinne', farbe='#f0553c'), 'einzel_verbuendet': dict(einzel='pflanze', farbe='#5fd0a8'), 'einzel_nacht': dict(einzel='hubschrauber', farbe='#5aa0f2', nacht=1),
    'menue_start': dict(app=[]), 'menue_stil': dict(app=['Grafikstil']), 'menue_einheiten': dict(app=['Einheiten']), 'menue_einheit': dict(app=['Einheiten', 'Panzer']), 'menue_hilfe': dict(app=['Hilfe']),
    'menue_spiel': dict(app='spiel'), 'menue_partie': dict(app='spiel', menue=True),
    'handy_spiel': dict(z=mission('m7', G7), blick=(5, 8.6), zoom=.62, handy=True, marken=True, nebel=2), 'handy_zweikampf': dict(DUELL, bis=1750, handy=True),
    'handy_einzel': dict(einzel='jaeger', farbe='#f0553c', handy=True), 'handy_start': dict(app=[], handy=True), 'handy_partie': dict(app='spiel', handy=True), 'handy_menue': dict(app='spiel', menue=True, handy=True),
    # Kein Bild, sondern ein Ablauf: Wechsel mitten in der Partie, Tastatur, Vorrang der Adresse, Ladefehler
    'wechsel': dict(wechsel=True),
}

# ---- Im Browser ----
UHR = """(()=>{const q=[];let i=0,t=1000;performance.now=()=>t;window.requestAnimationFrame=f=>{q.push(f);return ++i};window.cancelAnimationFrame=()=>{};
window.schritt=(n,dt)=>{for(let k=0;k<n;k++){t+=dt;for(const f of q.splice(0))f(t)}};window.warte=ms=>new Promise(r=>setTimeout(r,ms));
let s=7;window.auf=z=>{s=7;t=z};Math.random=()=>(s=s*16807%2147483647)/2147483647;
window.lauf=async(n,dt)=>{for(let k=0;k<n;k++){schritt(1,dt);await warte(0);await warte(0)}};
window.Zahl={a:0,d:0,g:0};const P=WebGL2RenderingContext.prototype,w=(n,f)=>{const o=P[n];P[n]=function(...a){if(a[0]===4){Zahl.a++;Zahl.g++;Zahl.d+=f(a)/3}return o.apply(this,a)}};
w('drawElements',a=>a[1]);w('drawArrays',a=>a[2]);w('drawElementsInstanced',a=>a[1]*a[4]);w('drawArraysInstanced',a=>a[2]*a[3])})()"""
SEITE = """<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app/stil.css"><link rel="icon" href="data:,">
<style>#feld{position:fixed;inset:0}#blatt{display:flex}</style><script type="importmap">{"imports":{"three":"./lib/three.module.js"}}</script><div id="feld"><canvas id="c"></canvas></div>
<script type="module">
import { ladeStil } from './ansicht/stile/verzeichnis.js';
import { abstand } from './regeln/hex.js';
import { macheRegeln } from './regeln/regeln.js';
const R = macheRegeln(Object.fromEntries(await Promise.all(['einheiten', 'gelaende', 'technik'].map(async n => [n, await (await fetch(`daten/${n}.json`)).json()]))));
const q = new URLSearchParams(location.search), spar = q.has('spar'), macheStil = await ladeStil(q.get('stil')), c = document.getElementById('c');
// Ein Stil ohne 3D bringt Karte und Einzelansicht selbst mit. Er bekommt hier das ganze Bild wie die anderen, ohne sein Pult am Rand
const eigen = !!macheStil?.ansicht, macheAnsicht = macheStil?.ansicht ?? (await import('./ansicht/karte.js')).macheAnsicht, macheVitrine = macheStil?.vitrine ?? (await import('./ansicht/vitrine.js')).macheVitrine;
if (eigen) document.head.insertAdjacentHTML('beforeend', '<style>#feld{right:0!important}#feld .lagebild,#feld .bildnis{display:none!important}</style>');
/** Vergrößerung wie im Spiel mit dem Rad, bis ein Feld ungefähr so breit ist wie in der 3D-Ansicht bei diesem zoom (gleiche Rechnung wie dort) */
const naehere = (A, o) => {
  const W = o.z.breite, H = o.z.hoehe, s = Math.sqrt(3), mass = (10 * s + 1.4) / (W * s + 1.4), t2 = 2 * Math.tan(Math.PI / 12), hoch = innerHeight;
  const basis = Math.max((W * s + 1.4) / (t2 * innerWidth / hoch), H * 1.5 * 1.12 / t2), soll = hoch * s / (t2 * basis * Math.min(1.15, Math.max(.3 * mass, o.zoom)));
  const breit = () => { const [a, b] = o.blick.map(Math.round), p = A.punkt(a, b), q = A.punkt(a + 1, b); return q[0] - p[0]; }, fern = () => Math.abs(Math.log(breit() / soll)), rad = d => c.dispatchEvent(new WheelEvent('wheel', { deltaY: d * 100, cancelable: true, clientX: innerWidth / 2, clientY: hoch / 2 }));
  for (let k = 0; k < 20; k++) { const d = breit() < soll ? -1 : 1, vorher = fern(), stand = breit(); rad(d); if (breit() === stand) return; if (fern() >= vorher) return rad(-d); }
};
window.karte = async (o, namen, gelaende) => {
  const z = o.z, leicht = !!o.handy || spar; let nebel = null, marken = null, linien = [];
  if (o.nebel) {
    const A = z.einheiten.filter(u => u.seite === 'A'), felder = []; for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if (!A.some(u => abstand(u.x, u.y, x, y) <= o.nebel)) felder.push({ x, y });
    const v = new Set(felder.map(f => f.x + ',' + f.y)); nebel = { felder, spuren: (o.spuren ?? []).filter(s => v.has(s.x + ',' + s.y)) }; z.einheiten = z.einheiten.filter(u => !v.has(u.x + ',' + u.y));
  }
  if (o.marken) {
    const F = []; for (let y = 0; y < z.hoehe; y++) for (let x = 0; x < z.breite; x++) if ([1, 2].includes(abstand(7, 9, x, y)) && !z.einheiten.some(u => u.x === x && u.y === y)) F.push({ x, y });
    marken = [{ felder: [{ x: 7, y: 9 }], farbe: '#ffe08a' }, { felder: F, farbe: '#5aa0f2', staerke: .24 }, { felder: z.einheiten.filter(u => u.seite === 'B'), farbe: '#f0553c', staerke: .5 }]; linien = [{ punkte: [[7, 9], [7, 8]], farbe: '#ffe08a' }];
  }
  const A = window.A = macheAnsicht(c, z, { macheStil, spar, leicht, modelle: 'modelle/', titel: u => namen[u.typ], getaucht: (_, u) => !!u.tief, schlagfelder: v => R.schlagfelder(z, v), gelaende, raender: () => ({ oben: 0, unten: 0 }) });
  A.nebel(nebel); A.zeige(z); A.nacht(!!o.nacht, true); if (marken) A.markiere(marken, linien);
  const ruhe = async () => { for (let i = 0; i < 3; i++) { await A.bereit(); await warte(250); } };
  const stelle = zeit => { auf(zeit); A.blicke(...o.blick.map(Math.round)); A.halte(true); schritt(90, 33); A.halte(false); schritt(2, 33); };
  await ruhe(); if (eigen) naehere(A, o); else c.dispatchEvent(new WheelEvent('wheel', { deltaY: (o.zoom - 1) * 1000, cancelable: true })); stelle(5000);
  if (!o.lauf) return;
  // Einmal ganz zur Probe, damit alle Modelle und Shader da sind, dann von vorn bis zum gewünschten Augenblick
  A.gross = !!o.gross; const spiele = () => { let da = false; A.spiele(structuredClone(z), structuredClone(o.lauf), () => {}).then(() => { da = true; }); return () => da; };
  A.halte(true); let da = spiele(); for (let i = 0; i < 600 && !da(); i++) { await lauf(1, 25); if (i % 10 === 0) await warte(8); } if (!da()) throw new Error('Der Ablauf endet nicht'); await ruhe();
  A.zeige(z); if (eigen) naehere(A, o); stelle(60000); A.halte(true); auf(70000); da = spiele(); await warte(120); await lauf(Math.round((eigen && o.bis2d || o.bis) / 25), 25); A.halte(false);
};
window.einzel = async o => {
  document.getElementById('feld').remove(); const d = document.createElement('div'); d.id = 'blatt'; d.className = 'offen'; d.innerHTML = '<div><canvas id="vitrine"></canvas></div>'; document.body.append(d);
  let offen = 0, zuletzt = 0; const f = fetch; window.fetch = (...a) => { offen++; return f(...a).finally(() => { offen--; zuletzt = Date.now(); }); };
  macheVitrine(document.getElementById('vitrine'), o.einzel, { modelle: 'modelle/', leicht: !!o.handy || spar, rang: o.rang ?? 0, farbe: o.farbe, nacht: o.nacht ?? 0, macheStil, spar });
  schritt(1, 33); do await warte(400); while (offen || Date.now() - zuletzt < 700); auf(5000); schritt(1, 33);
};
window.fertig = true;
</script>"""
class Helfer(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_GET(self):
        if self.path.split('?')[0] != '/stilbilder.html': return super().do_GET()
        b = SEITE.encode(); self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
class Dienst(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True

def drueck(p, name): p.get_by_role('button', name=name).first.click(); p.evaluate('lauf(3,33)')
def partie(p):
    """Freie Partie zu zweit bis zum ersten Zug"""
    drueck(p, 'Einzelpartie'); drueck(p, 'Zu zweit'); drueck(p, 'Zwei Täler'); tief = 0
    while not p.evaluate("()=>Boolean(battle.ansicht&&battle.p?.schritt==='zug'&&!battle.spielt&&!document.getElementById('blatt').className)"):
        p.evaluate('lauf(5,33)'); p.wait_for_timeout(100); tief += 1
        k = p.locator('#blatt.offen button.haupt')
        if tief % 10 == 0 and k.count() and k.first.is_visible(): k.first.click()
        if tief > 400: raise RuntimeError('Die Partie beginnt nicht')
def ruhe(p): p.wait_for_load_state('networkidle'); p.wait_for_timeout(300); p.evaluate('lauf(60,33)'); p.evaluate('auf(90000);schritt(2,33)')

def ablauf(p, url, stil):
    """Wechsel des Stils in der App: die laufende Partie muss danach genau gleich weitergehen"""
    p.goto(url); ort = p.evaluate("import('./app/grafikstil.js').then(m=>m.ORT)"); p.evaluate(f"localStorage.setItem('{ort}','standard')")
    p.goto(url + '?stilwahl'); p.wait_for_function('window.battle?.R', polling=50); partie(p); stand = p.evaluate('JSON.stringify(battle.p)'); gut = []
    pruefe = lambda was, wahr: gut.append((was, bool(wahr)))
    ziel = json.loads(p.evaluate("import('./ansicht/stile/verzeichnis.js').then(m=>JSON.stringify(m.finde('" + stil + "')))"))
    p.evaluate("document.getElementById('menue').click()"); drueck(p, 'Grafikstil'); k = p.locator('#stile button').filter(has=p.locator('b', has_text=re.compile('^' + re.escape(ziel['name']) + '$'))).first
    pruefe('gespeicherte Wahl ist markiert', p.locator('#stile button').first.get_attribute('aria-pressed') == 'true')
    k.focus(); pruefe('Knopf nimmt den Fokus', k.evaluate('e=>document.activeElement===e'))
    with p.expect_navigation(): p.keyboard.press('Enter')
    def da():
        p.wait_for_function('window.battle?.R', polling=50)
        for _ in range(200):
            p.evaluate('lauf(3,33)'); p.wait_for_timeout(60)
            if p.evaluate("()=>Boolean(battle.ansicht&&!battle.spielt&&!document.getElementById('blatt').className)"): return True
    pruefe('zurück in der Partie', da()); pruefe('Partie unverändert', p.evaluate('JSON.stringify(battle.p)') == stand)
    an = lambda: p.evaluate('document.documentElement.dataset.stil??null'); wahl = lambda: p.evaluate(f"localStorage.getItem('{ort}')")
    pruefe('Stil an und gespeichert', an() == stil and wahl() == stil)
    p.goto(url + '?stilwahl&stil=standard'); p.wait_for_function('window.battle?.R', polling=50); p.wait_for_selector('#blatt.titel'); pruefe('Adresse hat Vorrang und speichert nicht', an() is None and wahl() == stil)
    p.goto(url); p.wait_for_function('window.battle?.R', polling=50); p.wait_for_selector('#blatt.titel'); fertig = ziel['fertig']; pruefe('im Menü nur fertige Stile', (an() == stil) == fertig and (p.get_by_role('button', name='Grafikstil').count() > 0 or not fertig))
    p.evaluate(f"localStorage.setItem('{ort}','gibtsnicht')"); p.goto(url + '?stilwahl'); p.wait_for_function('window.battle?.R', polling=50); p.wait_for_selector('#blatt.titel'); pruefe('unbekannte Wahl ergibt die Voreinstellung', an() == 'voxel')
    p.route(f'**/ansicht/stile/{stil}.js', lambda r: r.abort()); p.goto(url + '?stil=' + stil); p.wait_for_function('window.battle?.R', polling=50); p.wait_for_selector('#blatt.titel'); pruefe('fehlende Stildatei ergibt Standard', an() is None)
    return [w for w, ok in gut if not ok]

ohne3d = lambda stil: bool(re.search(r"kennung: '" + re.escape(stil) + r"'[^\n]*ohne3d: true", (WURZEL / 'ansicht/stile/verzeichnis.js').read_text(encoding='utf8')))
def dreid(p, geladen):
    """Mängel bei einem Stil ohne 3D: Es darf keine 3D-Ansicht laden oder zeichnen, das Bild muss aus einer 2D-Leinwand kommen"""
    F = ['3D-Ansicht geladen: ' + u for u in sorted(set(geladen))]; n = p.evaluate('Zahl.g')
    if n: F.append(f'WebGL hat gezeichnet: {n} Aufrufe')
    L = p.evaluate("()=>[...document.querySelectorAll('canvas')].filter(c=>c.getClientRects().length&&!c.getContext('2d')).map(c=>c.id||c.className||'canvas')")
    return F + [f'keine 2D-Leinwand: {n}' for n in L]

def eine(a, name):
    from playwright.sync_api import sync_playwright
    o = SZENEN[name]; srv = Dienst(('127.0.0.1', 0), functools.partial(Helfer, directory=str(WURZEL))); threading.Thread(target=srv.serve_forever, daemon=True).start(); basis = f'http://127.0.0.1:{srv.server_address[1]}/'
    F, args = [], ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] if a.software else ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu']
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=args); hd = bool(o.get('handy'))
        c = b.new_context(viewport={'width': 390, 'height': 844} if hd else {'width': 1600, 'height': 900}, device_scale_factor=3 if hd else 1, has_touch=hd, is_mobile=hd, service_workers='block', reduced_motion='reduce')
        c.route('https://battle-ironbloom.de/**', lambda r: r.fulfill(status=204, headers={'Access-Control-Allow-Origin': '*'}))  # keine Versionsabfrage aus den Aufnahmen
        p = c.new_page(); p.set_default_timeout(400000 if a.software else 60000)
        p.on('pageerror', lambda e: F.append(str(e)[:400])); p.on('console', lambda m: F.append(m.text[:600]) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None)
        geladen = []; p.on('request', lambda q: geladen.append(q.url.split('/', 3)[3]) if re.search(r'/(lib/three[^/]*|ansicht/(karte|vitrine|gegenueber))\.js', q.url) else None)
        p.add_init_script(UHR); wahl = f'?stil={a.stil}' + ('&spar' if a.spar else '')
        if o.get('wechsel'):
            stil = 'vorlage' if a.stil == 'standard' else a.stil; mangel = ablauf(p, basis, stil); F = [f for f in F if 'ERR_FAILED' not in f and 'Grafikstil lädt nicht' not in f] + ['Ablauf: ' + m for m in mangel]
            b.close(); return dict(szene=name, aufrufe=0, dreiecke=0, fehler=F)
        if 'app' in o:
            p.goto(basis + wahl + '&stilwahl'); p.wait_for_function('window.battle?.R', polling=50); p.wait_for_selector('#blatt.offen'); p.add_style_tag(content='#bps{visibility:hidden}*{transition:none!important;animation:none!important}')
            if o['app'] == 'spiel':
                partie(p)
                if o.get('menue'): p.evaluate("document.getElementById('menue').click()")
            else:
                for k in o['app']: drueck(p, k)
            ruhe(p)
        else:
            p.goto(basis + 'stilbilder.html' + wahl); p.wait_for_function('window.fertig', polling=50); p.add_style_tag(content='*{transition:none!important;animation:none!important}')
            if 'einzel' in o: p.evaluate('o=>einzel(o)', o)
            else: p.evaluate('([o,n,g])=>karte(o,n,g)', [o, {k: v['name'] for k, v in D.items()}, lade('gelaende.json')])
        zahl = p.evaluate('()=>{Zahl.a=Zahl.d=0;schritt(1,33);return [Zahl.a,Math.round(Zahl.d)]}'); p.screenshot(path=str(Path(a.ziel) / f'{name}.png'))
        if ohne3d(a.stil): F += dreid(p, geladen)
        b.close()
    return dict(szene=name, aufrufe=zahl[0], dreiecke=zahl[1], fehler=F)

def vergleiche(neu, alt):
    import numpy as np; from PIL import Image
    n = g = 0
    for f in sorted(Path(neu).glob('*.png')):
        q = Path(alt) / f.name
        if not q.exists(): print(f'  {f.stem}: fehlt im Vergleich'); continue
        x, y = [np.asarray(Image.open(d).convert('RGB')).astype(int) for d in (f, q)]; n += 1
        if x.shape != y.shape: print(f'  {f.stem}: andere Grösse'); continue
        d = abs(x - y).max(2)
        if d.any(): print(f'  {f.stem}: {(d > 0).sum()} Punkte anders, höchstens um {d.max()}')
        else: g += 1
    print(f'{g} von {n} Bildern gleich'); return g == n

def bogen(ziel, namen):
    try: from PIL import Image, ImageDraw
    except ImportError: return
    L = [n for n in namen if (Path(ziel) / f'{n}.png').exists()]
    if not L: return
    b, h, sp = 480, 290, 4; B = Image.new('RGB', (b * sp, h * -(-len(L) // sp)), FARBKARTE); z = ImageDraw.Draw(B)
    for i, n in enumerate(L):
        q = Image.open(Path(ziel) / f'{n}.png').convert('RGB'); q.thumbnail((b - 6, h - 20)); x, y = i % sp * b, i // sp * h; B.paste(q, (x + 3, y + 16)); z.text((x + 4, y + 2), n, fill='#000')
    B.save(Path(ziel) / 'bogen.jpg', quality=85)

def main():
    q = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); q.add_argument('stil', nargs='?'); q.add_argument('ziel', nargs='?'); q.add_argument('--szenen'); q.add_argument('--gegen')
    for s in ('spar', 'software', 'liste', 'einzeln'): q.add_argument('--' + s, action='store_true')
    a = q.parse_args()
    if a.liste: print(*SZENEN, sep='\n'); return 0
    if not a.ziel: q.error('Stil und Zielordner angeben')
    namen = a.szenen.split(',') if a.szenen else list(SZENEN); fremd = [n for n in namen if n not in SZENEN]
    if fremd: q.error('unbekannte Szene: ' + ', '.join(fremd))
    if a.stil != 'standard' and not (WURZEL / 'ansicht/stile' / f'{a.stil}.js').exists(): q.error(f'unbekannter Stil: {a.stil}')
    Path(a.ziel).mkdir(parents=True, exist_ok=True)
    if a.einzeln: print(json.dumps(eine(a, namen[0]))); return 0
    # Jede Szene läuft für sich, damit ein hängender Browser nur diese kostet
    schalter = ['--' + s for s in ('spar', 'software') if getattr(a, s)]; L = []; print(f"{'Szene':<20}{'Aufrufe':>8}{'Dreiecke':>11}  Fehler")
    for n in namen:
        r, grund = None, ''
        for _ in range(3):
            k = subprocess.Popen([sys.executable, __file__, a.stil, a.ziel, '--szenen', n, '--einzeln', *schalter], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True)
            try:
                raus, err = k.communicate(timeout=600 if a.software else 120)
                if k.returncode == 0: r = json.loads(raus.splitlines()[-1]); break
                grund = (err.strip().splitlines() or ['?'])[-1]
            except subprocess.TimeoutExpired: os.killpg(k.pid, signal.SIGKILL); k.communicate(); grund = 'Zeit abgelaufen'
        r = r or dict(szene=n, aufrufe=0, dreiecke=0, fehler=['ausgefallen: ' + grund[:300]]); L.append(r); F = list(dict.fromkeys(r['fehler']))
        print(f"{n:<20}{r['aufrufe']:>8}{r['dreiecke']:>11}  {len(F) or '-'}", *[f'\n    {f[:300]}' for f in F[:3]], sep='', flush=True)
    (Path(a.ziel) / 'bericht.json').write_text(json.dumps(dict(stil=a.stil, spar=a.spar, szenen=L), indent=1, ensure_ascii=False), encoding='utf8'); bogen(a.ziel, namen)
    schlecht = [r['szene'] for r in L if r['fehler']]; print(f'{len(L)} Szenen, ' + (f"mit Fehlern: {', '.join(schlecht)}" if schlecht else 'keine Fehler in der Konsole'))
    return 1 if (not vergleiche(a.ziel, a.gegen) if a.gegen else False) or schlecht else 0
if __name__ == '__main__': sys.exit(main())
