"""Macht aus den Zahlenfeldern von rendern.py Pixelbilder nach festen Palettenregeln und packt sie in Bildtafeln.
Aufruf: python3 werkzeuge/retro/tafel.py <ordner mit den npz> [bogen.png]
Schreibt ansicht/stile/retro/tafel.png + tafel.json (Karte) gross.png (Einzelansicht), gang.png (Schritte, Rotoren) und duell.png (Gegenüberstellung)."""
import json, os, re, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HIER = os.path.dirname(os.path.abspath(__file__)); AUS = os.path.join(HIER, '../../ansicht/stile/retro'); ROH = sys.argv[1]
RAMPE = json.loads(re.search(r'/\*JSON\*/(.*?)/\*ENDE\*/', open(f'{AUS}/farben.js').read(), re.S)[1])
PAL = np.array([c for r in RAMPE.values() for c in r], float); NR = {}; _i = 0
for k, r in RAMPE.items(): NR[k] = np.arange(_i, _i + len(r)); _i += len(r)
SCHWARZ = NR['schwarz'][0]; SCHATTEN, LEER = 82, 84; NB4 = ((0, 1), (0, -1), (1, 0), (-1, 0))
MENSCH = 'kundschafter gelaende panzer raketen flak hubschrauber depot pionier sturm haubitze traeger zerstoerer landungsboot kanonenboot uboot abfangjaeger bomber landkreuzer'.split()
MASCHINE = 'spinne jaeger roboter geschuetz abwehr drohne berger leger greifer belagerer schwarmtraeger kreuzer ponton schwimmdrohne tauchdrohne abfangdrohne bombendrohne schreiter'.split()
PFLANZE = 'ranke roller pflanze sporen peitsche samen herz urbaum'.split()
FLIEGER = 'hubschrauber drohne samen abfangjaeger abfangdrohne bomber bombendrohne'.split()
SEE = 'traeger zerstoerer landungsboot kanonenboot uboot abfangjaeger bomber'.split()

# Fahrwerk: bis zu dieser Höhe (Anteil) dunkler Stahl statt Lack, damit Ketten und Räder klar abgesetzt sind
FAHRWERK = dict(panzer=.38, raketen=.24, flak=.3, haubitze=.34, gelaende=.36, depot=.34, landkreuzer=.24)

def lab(c):
    c = np.asarray(c, float) / 255; c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
    l = np.cbrt(c @ np.array([[.4122, .2119, .0883], [.5363, .6807, .2817], [.0515, .1074, .63]])); return l @ np.array([[.2105, 1.978, .0259], [.7936, -2.4286, .7828], [-.0041, .4506, -.8087]])
PLAB = lab(PAL)
def quant(rgb, reihen):
    e = np.concatenate([NR[r] for r in reihen]); d = ((lab(rgb.reshape(-1, 3))[:, None] - PLAB[e][None]) ** 2 * (1, 1.6, 1.6)).sum(2); return e[d.argmin(1)].reshape(rgb.shape[:-1])
srgb = lambda c: np.where(c > .0031308, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055, c * 12.92)
def schieb(a, dy, dx, f=0):
    o = np.full_like(a, f); h, w = a.shape[:2]; o[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = a[max(-dy, 0):h + min(-dy, 0), max(-dx, 0):w + min(-dx, 0)]; return o
def weich(v, k, s): return nd.gaussian_filter(np.where(k, v, 0), s) / np.maximum(nd.gaussian_filter(k.astype(float), s), .05)
def stufe(reihe, v): r = NR[reihe]; return r[np.clip(np.round(v), 0, len(r) - 1).astype(int)]
def saeubern(q, k):
    """Einzelne Punkte ohne gleichen Nachbarn nehmen die häufigste Farbe ringsum an: Flächen statt Rauschen."""
    o = q.copy(); N = np.stack([schieb(np.where(k, q, -1), a, b, -1) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b])
    allein = k & ~(N == q).any(0)
    for y, x in zip(*np.nonzero(allein)):
        n = N[:, y, x]; n = n[n >= 0]
        if len(n) >= 4: w, z = np.unique(n, return_counts=True); o[y, x] = w[z.argmax()]
    return o
def schattenmaske(d, i, form, zu=3):
    s = d[f'schatten{i}'].astype(int); m = np.zeros((form[0] * 2 + 80, form[1] * 2 + 80), bool); s = s[(s[:, 0] >= 0) & (s[:, 1] >= 0) & (s[:, 0] < m.shape[1]) & (s[:, 1] < m.shape[0])]; m[s[:, 1], s[:, 0]] = True
    m = nd.binary_closing(m, iterations=zu); h, w = m.shape; m = m[:h // 2 * 2, :w // 2 * 2].reshape(h // 2, 2, w // 2, 2).mean((1, 3)) > .4; return nd.binary_opening(m, np.ones((2, 2)))
def rahmen(q, sch, ax, ay, eng=False):
    """Umriss, Schatten dahinter, Zuschnitt: (Bild, Fußpunkt)."""
    p = 40; H, W = q.shape; b = np.full((H + p + 2, W + p + 2), LEER); b[1:H + 1, 1:W + 1] = np.where(q >= 0, q, LEER); g = b != LEER; n = np.zeros_like(g)
    for dy, dx in NB4: n |= schieb(g, dy, dx, False)
    b[n & ~g] = SCHWARZ
    if sch is not None:
        s = np.zeros_like(g); h, w = min(sch.shape[0], b.shape[0] - 1), min(sch.shape[1], b.shape[1] - 1); s[1:h + 1, 1:w + 1] = sch[:h, :w]; b[s & (b == LEER)] = SCHATTEN
    y, x = np.nonzero(b != LEER); return b[y.min():y.max() + 1, x.min():x.max() + 1], ax + 1 - x.min(), ay + 1 - y.min()

def einheit(n, i, d, gross=False):
    al = d[f'deck{i}'].astype(float); k = al > .45; L, G, P, Z = (d[f'{q}{i}'].astype(float) for q in ('licht', 'grund', 'lack', 'tiefe')); W = np.array([.3, .59, .11])
    hell = srgb(np.clip(L @ W, 0, 1.6)); grund = srgb(np.clip(G @ W, 0, 1)); schein = np.clip((L @ W) / np.maximum(G @ W, .015), 0, 2.2)   # Lichteinfall ohne Farbe
    g0 = np.median(grund[k]); rel = grund - g0; lack = (P[..., 0] > .42) & k; glut = (P[..., 1] > .35) & k; hoch = P[..., 2]
    fl = nd.binary_opening(lack, np.ones((3, 3))) | nd.binary_opening(lack, np.ones((2, 4))) if not gross else nd.binary_opening(lack, np.ones((5, 5))); rohr = lack & ~nd.binary_dilation(fl, np.ones((3, 3))); lack = lack & ~rohr   # dünne Teile (Rohre, Rotoren) bleiben Stahl
    # Grundton der Fläche: Licht bestimmt die Stufe, die gemalte Farbe verschiebt sie
    v = schein * 1.55 + rel * 3.4; v = v + (v - weich(v, k, 1.3)) * (.55 if gross else .9)
    kante = np.zeros_like(k); tief = 3.2 * (2.4 if gross else 1)
    for dy, dx in NB4: kante |= (schieb(Z, dy, dx, 0) - Z > tief) & schieb(k, dy, dx, False)
    nw = k & ~(schieb(k, 1, 0, False) & schieb(k, 0, 1, False)); so = k & ~(schieb(k, -1, 0, False) & schieb(k, 0, -1, False))
    v = v + nw * .9 - so * .7 - (kante & k) * 1.5
    bunt = G.max(-1) - G.min(-1)
    if n in PFLANZE:
        rgb = np.clip(srgb(np.clip(L, 0, 1.6)) * 255, 0, 255); m = rgb @ W; rgb = np.clip(m[..., None] + (rgb - m[..., None]) * 1.5, 0, 255) * 1.12; rgb = np.clip(rgb + (v - weich(v, k, 2))[..., None] * 20, 0, 255); q = quant(rgb, ['wald', 'pflanze', 'erde', 'violett', 'gelb', 'rot', 'hell'])
        q = np.where(np.isin(q, NR['pflanze']) & (v < 1.0), NR['wald'][1], q)
    elif n in MENSCH:
        dunkel = grund < max(.2, g0 * .62); q = np.where(dunkel, stufe('stahl', .4 + schein * 1.5 + nw * 1), stufe('khaki', v * 1.15 + .3)) if n not in SEE else np.where(dunkel, stufe('stahl', .6 + schein * 1.6), stufe('beton', v + .1))
        holz = (G[..., 0] > G[..., 2] * 2.2) & (bunt > .06) & (grund > .25); q = np.where(holz & ~dunkel, stufe('erde', v + .8), q)
    else:
        q = stufe('stahl', v * 1.25 + .7); rost = (G[..., 0] > G[..., 2] * 1.9) & (bunt > .05); q = np.where(rost, stufe('rost', v * .7 - .4), q)
    if n in FAHRWERK: q = np.where(hoch < FAHRWERK[n], stufe('stahl', .5 + v * .95), q)
    q = np.where(rohr, stufe('stahl', 1.4 + schein * 2 + nw * 1), q); q = saeubern(q, k)
    q = np.where(lack, stufe('blau', .45 + schein * 1.15 + rel * 1.2 + nw * .6 - so * .5 - (kante & k) * 1), q)
    q = np.where(glut, NR['blau'][4 if n in MASCHINE else 3], q)
    if n in PFLANZE: q = np.where(lack & (grund < g0 * 1.1), np.where(v > 2, NR['blau'][3], NR['blau'][2]), q)
    q = np.where(k, q, -1); m, z = nd.label(q >= 0, np.ones((3, 3)))
    if z > 1: gr = nd.sum(q >= 0, m, range(1, z + 1)); q[np.isin(m, [j + 1 for j, s in enumerate(gr) if s < (20 if gross else 5)])] = -1
    return q

DING = {  # erlaubte Reihen, Helligkeit, Kontrast, Sättigung, Ton
 'kiefer': (['wald', 'gras'], 1.5, 1.2, 1.2, (.62, .86, .5)), 'kiefer2': (['wald', 'gras'], 1.5, 1.2, 1.2, (.62, .86, .5)), 'laubbaum': (['wald', 'gras'], 1.0, 1.25, 1.1, (.72, .95, .56)), 'laubbaum2': (['wald', 'gras', 'erde'], 1.0, 1.2, 1.1, (.86, .96, .56)),
 'busch': (['wald', 'gras'], 1.0, 1.2, 1.1, (.76, .94, .6)), 'trockenbusch': (['gras', 'erde'], 1.05, 1.1, 1, (1, .97, .85)), 'totbaum': (['erde', 'stahl'], 1.1, 1.2, .8, (1, 1, 1)), 'stamm': (['erde', 'wald'], 1.1, 1.2, 1, (1, .97, .9)), 'pilze': (['violett', 'erde', 'pflanze', 'hell'], 1.1, 1.2, 1.3, (1, .95, 1.1)),
 'ruinen': (['beton', 'erde', 'stahl'], .6, 1.15, .8, (1, .96, .88)), 'schutt': (['beton', 'erde', 'stahl'], .58, 1.2, .8, (1, .95, .87)), 'damm': (['beton', 'stahl'], .74, 1.2, .5, (1, .98, .94)), 'hafen': (['beton', 'stahl', 'rost', 'erde'], .72, 1.2, 1, (1, .98, .92)), 'bau': (['beton', 'erde', 'stahl', 'gelb'], .8, 1.2, 1, (1, .97, .88)), 'sperre': (['stahl', 'rost'], .72, 1.2, 1, (1, .95, .9)),
 'berg': (['beton', 'erde', 'stahl'], .64, 1.5, .8, (1, .98, .93)), 'grat': (['beton', 'erde', 'stahl'], .64, 1.5, .8, (1, .98, .93)),
 'fels': (['beton', 'erde', 'stahl'], .95, 1.35, .9, (1, .99, .95)), 'mutterbaum': (['wald', 'pflanze', 'erde', 'gelb'], 1.1, 1.25, 1.3, (.9, 1, .8)), 'riff': (['beton', 'stahl', 'wasser'], .7, 1.2, .7, (.85, .95, 1))}
RUSS = {'ruinen': .34, 'schutt': .3, 'damm': .16, 'hafen': .16}   # wie stark Ruß und Flecken die glatten Flächen brechen
def flecken(form, keim):
    r = np.random.default_rng(keim); f = sum(g * nd.gaussian_filter(r.standard_normal(form), s) * s for s, g in ((3.2, 1), (1.3, .8), (.55, .7))); return f / f.std()
def ding(n, i, d):
    art = n.split('_')[0]; reihen, hell, kon, satt, ton = DING.get(art) or DING['fels'] if art.startswith('fels') and art != 'festung' or art in DING else (['stahl', 'beton', 'erde', 'rost', 'khaki'], 1.0, 1.25, .95, (1, .98, .93))
    k = d[f'deck{i}'].astype(float) > .45; rgb = srgb(np.clip(d[f'licht{i}'].astype(float), 0, 1.6)) * 255 * hell; W = np.array([.3, .59, .11]); rgb = (rgb - 105) * kon + 105; m = rgb @ W; rgb = np.clip(m[..., None] + (rgb - m[..., None]) * satt, 0, 255) * np.array(ton)
    if art in RUSS: keim = sum(map(ord, n)); oben = 1 - np.arange(k.shape[0])[:, None] / k.shape[0]; rgb = rgb * np.clip(1 + flecken(k.shape, keim) * RUSS[art] * .62 - .12 * (flecken(k.shape, keim + 1) + oben > 1.2), .3, 1.3)[..., None]
    w = np.stack([weich(rgb[..., j], k, 1.1) for j in range(3)], -1); rgb = rgb + (rgb - w) * .7; Z = d[f'tiefe{i}'].astype(float); kante = np.zeros_like(k)
    for dy, dx in NB4: kante |= (schieb(Z, dy, dx, 0) - Z > 5) & schieb(k, dy, dx, False)
    nw = k & ~(schieb(k, 1, 0, False) & schieb(k, 0, 1, False)); rgb = np.clip(rgb * np.where(kante & k, .62, 1)[..., None] + nw[..., None] * 18, 0, 255); q = saeubern(quant(rgb, reihen + ['schwarz']), k); q = np.where(d[f'lack{i}'][..., 1] > .35, NR['rot'][3], q); return np.where(k, q, -1)

BILDER, GROSS, GANG, DUELL = [], [], [], []
for f in sorted(os.listdir(ROH)):
    if not f.endswith('.npz'): continue
    n = f[:-4]; d = {k: np.nan_to_num(v.astype(float), posinf=0, neginf=0) if v.dtype.kind == 'f' else v for k, v in np.load(f'{ROH}/{f}').items()}; ax, ay, z = int(d['ax']), int(d['ay']), int(d['anzahl']); gross = n.endswith('_gross'); duell = n.endswith('_duell'); gang = n[-1] if n[-6:-1] == '_gang' else ''; u = re.sub('_(gross|duell|gang.)$', '', n); ist = u in MENSCH + MASCHINE + PFLANZE
    for i in range(z):
        q = einheit(u, i, d, gross or duell) if ist else ding(u, i, d); sch = None if gross or duell or u in FLIEGER and gang else schattenmaske(d, i, q.shape, 8 if n.startswith(('berg', 'grat')) else 3); name = f'{u}_{i}' if z > 1 else n
        if duell: DUELL.append((u, *rahmen(q, None, ax, ay)))
        elif gang: GANG.append((f'{u}_{i}_{gang}', *rahmen(q, sch, ax, ay)))
        elif ist and u in FLIEGER and not gross:
            BILDER.append((name, *rahmen(q, None, ax, ay))); y, x = np.nonzero(sch); b = np.where(sch, SCHATTEN, LEER)[y.min():y.max() + 1, x.min():x.max() + 1]; BILDER.append((name + 's', b, ax - x.min(), ay - y.min()))
        else: (GROSS if gross else BILDER).append((name, *rahmen(q, sch, ax, ay)))
def packe(L, breite):
    """Regale nach Höhe. Gibt Tafel und Verzeichnis {name: [x, y, b, h, fussx, fussy]} zurück."""
    x = y = h = 0; orte = {}; T = np.full((6000, breite), LEER)
    for n, b, ax, ay in sorted(L, key=lambda t: (-t[1].shape[0], t[0])):
        bh, bw = b.shape
        if x + bw > breite: x = 0; y += h; h = 0
        T[y:y + bh, x:x + bw] = b; orte[n] = [x, y, bw, bh, int(ax), int(ay)]; x += bw; h = max(h, bh)
    return T[:y + h], dict(sorted(orte.items()))
V = {}
for name, L, br in (('tafel', BILDER, 1024), ('gross', GROSS, 1024), ('gang', GANG, 1024), ('duell', DUELL, 1024)):
    if not L: continue
    T, V[name] = packe(L, br); Image.fromarray((T * 3).astype('u1'), 'L').save(f'{AUS}/{name}.png', optimize=True); print(name, len(L), T.shape, os.path.getsize(f'{AUS}/{name}.png') // 1024, 'KB')
    if len(sys.argv) > 2:
        P = np.vstack([PAL, np.zeros((86 - len(PAL), 3))]); P[SCHATTEN] = (44, 58, 28); P[LEER] = (84, 102, 42); im = Image.fromarray(P[T].astype('u1')); im.save(sys.argv[2].replace('.png', f'_{name}.png'))
json.dump(V, open(f'{AUS}/tafel.json', 'w'), separators=(',', ':'))
