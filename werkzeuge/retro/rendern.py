# blender -b -t 3 -P werkzeuge/retro/rendern.py -- <zielordner> [name ...]
# Vorstufe der Bildtafeln für den Stil „Retro 2D“: rendert die eigenen Modelle (modelle/*_leicht.glb) und ein paar hier gebaute
# Kästen (Ruinen, Schutt, Hafen, Damm, Sperre, Krater) schräg von oben und legt je Bild Zahlenfelder ab: Licht, Grundfarbe,
# Parteilack, Tiefe, Deckung, Schatten. Erst werkzeuge/retro/tafel.py macht daraus nach festen Regeln Pixelbilder.
import bpy, math, os, sys, mathutils, random
import numpy as np
hier = os.path.dirname(os.path.abspath(__file__)); Q = os.path.join(hier, '../../modelle')
arg = sys.argv[sys.argv.index('--') + 1:]; ZIEL = arg[0]; nur = arg[1:]
EL = math.radians(42.3); SS = 5   # Blickhöhe, Überabtastung

# Breite in Bildpunkten über alle Richtungen (ein Feld ist 48 breit) und größte Höhe
EIN = dict(kundschafter=31, gelaende=33, panzer=37, raketen=35, flak=35, hubschrauber=40, depot=35, pionier=33, sturm=34, haubitze=39,
  spinne=33, jaeger=33, roboter=32, geschuetz=36, abwehr=34, drohne=35, berger=35, leger=34, greifer=35, belagerer=39,
  ranke=33, roller=30, pflanze=34, sporen=33, peitsche=35, samen=31, herz=37,
  traeger=54, zerstoerer=48, landungsboot=42, kanonenboot=38, uboot=44, abfangjaeger=37, bomber=44,
  schwarmtraeger=52, kreuzer=48, ponton=42, schwimmdrohne=34, tauchdrohne=36, abfangdrohne=34, bombendrohne=40,
  landkreuzer=50, schreiter=46, urbaum=48)
HOEHE = dict(urbaum=62, schreiter=58, traeger=52, herz=48)
FLIEGER = 'hubschrauber drohne samen abfangjaeger abfangdrohne bomber bombendrohne'.split()
# Ab welcher Höhe (Anteil) Flächen nach oben Parteilack tragen
LACK = dict(gelaende=.5, raketen=.72, flak=.56, panzer=.5, depot=.3, hubschrauber=.55, kundschafter=.3, sturm=.66, pionier=.66, haubitze=.5,
  spinne=.7, jaeger=.74, roboter=.76, geschuetz=.62, berger=.62, drohne=.45, leger=.55, greifer=.6, belagerer=.55, abwehr=.6,
  traeger=.2, zerstoerer=.28, landungsboot=.5, kanonenboot=.35, uboot=.5, abfangjaeger=.4, bomber=.4, schwarmtraeger=.3, kreuzer=.32, ponton=.4, schwimmdrohne=.4,
  tauchdrohne=.5, abfangdrohne=.4, bombendrohne=.4, landkreuzer=.55, schreiter=.7, urbaum=.7)
# Bauten: Breite, Höhe in Punkten, Drehungen
BAU = dict(bunker=(50, 46, [20]), fabrik=(50, 46, [20]), mine=(46, 48, [20]), ruine=(46, 44, [60]), zentrum=(48, 48, [20]), stellung=(46, 38, [20]), ruestungswerk=(54, 50, [20]), kernschmiede=(54, 52, [20]),
  mutterbaum=(64, 74, [0]), festung=(66, 62, [20]), sprengkopf=(26, 24, [25]))
NATUR = dict(kiefer=(18, 32, [0, 130]), kiefer2=(18, 31, [0, 130]), laubbaum=(26, 26, [0, 90, 200]), laubbaum2=(21, 29, [0, 140]), busch=(14, 12, [0, 120]), trockenbusch=(13, 11, [0]), totbaum=(26, 32, [0, 140]),
  stamm=(22, 12, [0, 70]), pilze=(18, 18, [0]), fels=(34, 32, [0, 80, 170, 250]), felsnadel=(27, 41, [0, 120, 240]), felsplatte=(39, 31, [0, 120, 240]))

def stoff(name, farbe, rau=.9):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Roughness'].default_value = rau; return m
class Bau:
    """Kleiner Baukasten aus Kästen und Rohren; Maße in Bildpunkten, 48 = ein Feld."""
    def __init__(s, keim):
        s.r = random.Random(keim); g = .8
        s.f = dict(putz=stoff('putz', (.42, .36, .28)), hell=stoff('hell', (.55, .49, .39)), dunkel=stoff('dunkel', (.05, .045, .04)), ziegel=stoff('ziegel', (.30, .12, .07)), beton=stoff('beton', (.28, .27, .25)), stahl=stoff('stahl', (.12, .14, .17)),
          holz=stoff('holz', (.22, .13, .07)), rost=stoff('rost', (.28, .10, .04)), schutt=stoff('schutt', (.23, .19, .15)), glut=stoff('glutrot', (.6, .02, .01)))
    def k(s, x, y, z, b, t, h, f, dreh=0, kipp=0, neig=0):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h / 2)); o = bpy.context.object; o.scale = (b, t, h); o.rotation_euler = (math.radians(kipp), math.radians(neig), math.radians(dreh)); o.data.materials.append(s.f[f]); return o
    def rohr(s, x, y, z, r, h, f, kipp=0, dreh=0):
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=(x, y, z + (h / 2 if not kipp else 0)), vertices=14); o = bpy.context.object; o.rotation_euler = (math.radians(kipp), 0, math.radians(dreh)); o.data.materials.append(s.f[f]); return o
    def brocken(s, n, bx, by, f=('schutt', 'beton', 'ziegel', 'putz'), g=(1.5, 5), mx=0, my=0):
        for _ in range(n):
            a, q = s.r.uniform(0, 6.3), s.r.random() ** .6; w = s.r.uniform(*g); s.k(mx + math.cos(a) * bx * q, my + math.sin(a) * by * q, -w * .3, w * s.r.uniform(.8, 1.7), w * s.r.uniform(.7, 1.3), w * s.r.uniform(.5, 1), s.r.choice(f), s.r.uniform(0, 180), s.r.uniform(-25, 25), s.r.uniform(-25, 25))
    def haus(s, x, y, b, t, stock, putz='putz', zerstoert=.5, hoehe=8.5):
        """Hohles Haus mit Fensterreihen; die Mauerkrone ist zackig weggebrochen, Vorderseite niedriger."""
        w = 2.0; s.k(x, y, 0, b, t, .8, 'schutt')
        def wand(L, ort, laengs, vorn):
            n = max(2, round(L / 6.2)); st = L / n; auf = [max(.5, stock - (s.r.random() * zerstoert * stock * (1.35 if vorn else .8))) for _ in range(n)]
            for i in range(n):
                q = -L / 2 + (i + .5) * st; h = auf[i] * hoehe
                for e in range(math.ceil(auf[i])):
                    z = e * hoehe; hh = min(hoehe, h - z)
                    def teil(dq, bb, z0, h0, f, tief=w):
                        if h0 <= .3: return
                        p = (x + q + dq, y + ort) if laengs else (x + ort, y + q + dq); s.k(*p, z0, bb if laengs else tief, tief if laengs else bb, h0, f)
                    teil(0, st, z, min(hh, 2.6), putz); 
                    if hh > 2.6: teil(-st * .36, st * .3, z + 2.6, min(hh, 7) - 2.6, putz); teil(st * .36, st * .3, z + 2.6, min(hh, 7) - 2.6, putz); teil(0, st * .46, z + 2.6, min(hh, 7) - 2.6, 'dunkel', .6)
                    if hh > 7: teil(0, st, z + 7, hh - 7, 'hell', w * 1.25)
        wand(b, t / 2, True, False); wand(b, -t / 2, True, True); wand(t, -b / 2, False, False); wand(t, b / 2, False, True)
        for e in range(1, int(stock)):   # Reste der Decken
            if s.r.random() < .75: s.k(x + b * .18 * s.r.choice((-1, 1)), y + t * .15, e * hoehe - 1, b * .55, t * .6, 1.2, 'beton', 0, 0, s.r.uniform(-8, 8))
        s.brocken(16, b * .62, t * .7, mx=x, my=y - 2)

def ruine(b, i):
    if i == 0: b.haus(0, 3, 30, 20, 4)
    if i == 1: b.haus(-7, 3, 19, 20, 5.4, 'beton', .35); b.haus(13, 0, 15, 16, 2, 'ziegel', .8)
    if i == 2: b.haus(0, 4, 38, 17, 2.4, 'ziegel', .7); b.rohr(13, 6, 0, 2.6, 36, 'ziegel')
    if i == 3: b.haus(-10, 3, 16, 18, 3, 'hell', .6); b.haus(10, 4, 17, 20, 4.4, 'putz', .5)
    if i == 4:   # Halle mit Sheddach
        b.haus(0, 3, 38, 22, 1.8, 'ziegel', .5)
        for q in range(4):
            if q != b.r.randrange(4): b.k(-13.5 + q * 9, 4, 13.5, 8, 18, 1.1, 'stahl', 0, 0, -28)
        b.rohr(-14, 9, 0, 2.2, 34, 'ziegel')
    if i == 5:   # Kirche
        b.haus(5, 2, 26, 15, 2.6, 'hell', .5); b.haus(-12, 3, 11, 11, 5.6, 'putz', .12); b.k(-12, 3, 47, 7, 7, 7, 'ziegel', 45)
        for q in (-1, 1): b.k(5, 2 + q * 4.5, 20, 22, 7, .9, 'ziegel', 0, q * -38)
    if i == 6:   # Parkhaus: Platten auf Stützen, eine gekippt
        for e in range(4):
            b.k(b.r.uniform(-1, 1), 3, e * 7.6 + 6, 34 - e * 2.5, 21, 1.6, 'beton', 0, 0, 0 if e < 3 else 9)
            for u in (-14, -5, 5, 14):
                for v in (-6, 12): b.k(u, v, e * 7.6, 1.8, 1.8, 6.4, 'hell')
        b.brocken(22, 21, 14)
    if i == 7:   # Wasserturm und Schuppen
        for q in range(4): b.k(-9 + 7 * math.cos(q * 1.57 + .8), 5 + 7 * math.sin(q * 1.57 + .8), 0, 1.4, 1.4, 26, 'rost')
        b.rohr(-9, 5, 25, 8.5, 12, 'stahl'); b.rohr(-9, 5, 37, 6, 3, 'rost'); b.haus(11, 2, 17, 15, 1.9, 'ziegel', .7)
def schutt(b, i):
    b.brocken([46, 38, 40, 34][i], 21, 15, g=(2, 6.5))
    if i == 0: b.haus(6, 5, 15, 9, 1.4, 'putz', .9)
    if i == 1: b.k(-6, 2, 1, 17, 11, 1.6, 'beton', 20, 14, 10); b.k(9, -2, 0, 1.2, 1.2, 14, 'rost', 0, 12, 20); b.k(12, 1, 0, 1, 1, 10, 'rost', 0, -16, 8)
    if i == 2: b.k(-9, 6, 0, 13, 2, 11, 'ziegel', 8); b.k(-3, 6, 0, 3, 2, 6, 'ziegel', 8); b.k(9, -3, 1, 13, 5.5, 3, 'rost', 25); b.k(8, -3, 4, 6.5, 5, 2.6, 'stahl', 25)
    if i == 3: b.haus(-5, 3, 19, 13, .9, 'ziegel', .7)
def sperre(b, i):
    for x, y, d in ((-15, 5, 10), (0, 0, 50), (15, -5, 85)):
        for a, c in ((52, 0), (-52, 0), (0, 52)): b.k(x, y, 1, 2, 2, 17, 'stahl', d, a, c)
def hafen(b, i):
    b.k(0, 6, -2, 46, 17, 6, 'beton'); b.k(0, -2.5, -2, 46, 1.6, 6.6, 'hell')
    for x in (-14, 4): 
        b.k(x, -12, 0, 6, 20, 3, 'holz')
        for y in (-5, -13, -20): b.k(x - 3.4, y, -3, 1.6, 1.6, 9, 'dunkel'); b.k(x + 3.4, y, -3, 1.6, 1.6, 9, 'dunkel')
    b.haus(-12, 8, 17, 11, 1.3, 'ziegel', .0); b.k(-12, 8, 10.5, 19, 13, 1.6, 'stahl')
    b.k(14, 7, 4, 3, 3, 30, 'rost'); b.k(9, 7, 31, 24, 2.2, 2.2, 'rost'); b.k(20, 7, 26, 4, 4, 5, 'beton'); b.k(0, 7, 18, .7, .7, 14, 'dunkel')
    for x, y, f in ((4, 9, 'ziegel'), (4, 4, 'stahl')): b.k(x, y, 4, 8, 4, 4.4, f)
def damm(b, i):
    b.k(0, 0, 0, 50, 9, 20, 'beton'); b.k(0, 0, 20, 50, 11, 1.8, 'hell')
    for x in (-19, -9.5, 0, 9.5, 19): b.k(x, -6, 0, 3, 5, 17, 'hell', 0, -8)
    for x in (-14, 14): b.k(x, -4.8, 4, 5, 1, 8, 'dunkel')
    b.k(0, 1, 21, 9, 7, 8, 'putz'); b.k(0, 1, 29, 11, 9, 1.4, 'stahl')
def wrack(b, i):
    b.k(0, 0, 1, 21, 11, 5, 'rost', 14, 0, 4); b.k(-2, 0, 6, 10, 8, 4, 'dunkel', 30, 8, -6); b.k(7, 1, 8, 13, 1.6, 1.6, 'stahl', 24, 0, 12); b.brocken(12, 17, 10, ('dunkel', 'rost', 'stahl'), (1.4, 3.6))
def schiffswrack(b, i):
    b.k(0, 0, -5, 34, 10, 10, 'rost', 10, 14, 9); b.k(-6, 1, 3, 10, 6, 9, 'stahl', 10, 14, 9); b.k(4, 1, 5, 1.4, 1.4, 17, 'dunkel', 0, 16, 9)
def riff(b, i): b.brocken(9, 13, 7, ('beton', 'schutt'), (4, 9))
def grube(b, i):  # eingegrabene Stellung im Bau: Gerüst und Material
    b.k(0, 3, 0, 32, 18, 2, 'beton')
    for u in (-14, 0, 14):
        for v in (-5, 11): b.k(u, v, 0, 1.4, 1.4, 17, 'holz')
    for v in (-5, 11): b.k(0, v, 15, 31, 1.4, 1.4, 'holz')
    b.k(-7, 4, 2, 12, 8, 7, 'ziegel'); b.k(16, -8, 0, 7, 5, 4, 'holz', 20); b.k(-16, -9, 0, 8, 3, 3, 'stahl', -15)
def hoehen(b, hoehe, rx, ry, masche=2.6):
    """Kantiges Gebirge aus einem Höhenfeld: Dreiecke, je nach Höhe und Steilheit Geröll, Fels oder heller Grat."""
    nx, ny = int(rx / masche), int(ry / masche); P, D = [], {}
    for j in range(-ny, ny + 1):
        for i in range(-nx, nx + 1):
            x, y = (i + (j & 1) * .5) * masche + b.r.uniform(-.7, .7), j * masche + b.r.uniform(-.7, .7); D[i, j] = len(P); P.append((x, y, max(-3, hoehe(x, y) + b.r.uniform(-1, 1))))
    F = []
    for j in range(-ny, ny):
        for i in range(-nx, nx):
            a, c, d, e = D[i, j], D[i + 1, j], D[i, j + 1], D[i + 1, j + 1]; F += [(a, c, e), (a, e, d)] if j & 1 else [(a, c, d), (c, e, d)]
    F = [f for f in F if max(P[k][2] for k in f) > .3]; da = sorted({k for f in F for k in f}); P = [P[k] for k in da]; da = {k: q for q, k in enumerate(da)}; F = [tuple(da[k] for k in f) for f in F]; m = bpy.data.meshes.new('berg'); m.from_pydata(P, [], F); o = bpy.data.objects.new('berg', m); bpy.context.scene.collection.objects.link(o)
    for n, c in (('geroell', (.17, .15, .10)), ('wand', (.25, .225, .19)), ('grat', (.52, .49, .43))): m.materials.append(stoff(n, c))
    top = max(q[2] for q in P)
    for q in m.polygons: z = sum(P[k][2] for k in q.vertices) / 3 / top; q.material_index = 0 if z < .17 else 2 if z > .74 or (q.normal.z > .8 and z > .4) else 1
def zacken(gipfel, rau, keim):
    """Höhe über der Ebene aus Gipfeln (x, y, Höhe, Radius) mit Rippen, die vom Gipfel herablaufen."""
    def h(x, y):
        w = 0
        for n, (gx, gy, H, R) in enumerate(gipfel):
            a, r = math.atan2(y - gy, x - gx), math.hypot(x - gx, y - gy) / R; r *= 1 + rau * math.sin(4 * a + keim + n * 2) + rau * .55 * math.sin(9 * a + keim * 2.3 + n); w = max(w, H * max(0, 1 - r) ** .92)
        return w - 1.2
    return h
def berg(b, i):
    G = [[(-3, 5, 40, 26), (12, -8, 23, 17)], [(5, 4, 44, 26), (-13, -6, 25, 16)], [(-9, 5, 34, 21), (9, 2, 38, 22)], [(0, 6, 46, 27), (-14, -9, 18, 14), (14, -10, 20, 14)], [(8, 6, 36, 22), (-10, 0, 31, 20), (4, -13, 17, 13)]][i]; hoehen(b, zacken(G, .16, i * 1.7), 32, 32); b.brocken(7, 25, 21, ('schutt', 'beton'), (1.5, 3.5))
def grat(b, i):
    (dx, dy) = [(1, 0), (.5, -.87), (-.5, -.87)][i]; G = [(dx * t + b.r.uniform(-3, 3), dy * t + b.r.uniform(-2, 2), q, 14) for t, q in ((-16, 21), (-5, 27), (6, 23), (16, 25))]; hoehen(b, zacken(G, .2, i * 2.1 + 1), 34, 34)
EIGEN = dict(berg=(berg, 5), grat=(grat, 3), ruinen=(ruine, 8), schutt=(schutt, 4), sperre=(sperre, 1), hafen=(hafen, 1), damm=(damm, 1), wrack=(wrack, 1), schiffswrack=(schiffswrack, 1), riff=(riff, 2), bau=(grube, 1))

def lackiere(m, zmax, schwelle, seitlich=False):
    """Grundfarbe und Parteilack jedes Stoffs als eigene Ausgaben, Glut leuchtet."""
    nt = m.node_tree; b = next((k for k in nt.nodes if k.type == 'BSDF_PRINCIPLED'), None); N = nt.nodes.new; L = nt.links.new
    glut = m.name.startswith('glut'); a1 = N('ShaderNodeOutputAOV'); a1.aov_name = 'grund'; a2 = N('ShaderNodeOutputAOV'); a2.aov_name = 'lack'
    c = N('ShaderNodeCombineXYZ'); L(c.outputs[0], a2.inputs[0]); c.inputs[1].default_value = float(glut)
    lage = N('ShaderNodeNewGeometry'); hs = N('ShaderNodeSeparateXYZ'); L(lage.outputs['Position'], hs.inputs[0]); ht = N('ShaderNodeMath'); ht.operation = 'DIVIDE'; ht.inputs[1].default_value = max(zmax, 1e-3); L(hs.outputs[2], ht.inputs[0]); L(ht.outputs[0], c.inputs[2])
    if not b: return
    for q in ('Metallic',):
        for l in list(b.inputs[q].links): nt.links.remove(l)
        b.inputs[q].default_value = 0
    bc = b.inputs['Base Color']
    if bc.is_linked: L(bc.links[0].from_socket, a1.inputs[0])
    else: a1.inputs[0].default_value = bc.default_value
    # Für das Licht zählt nur die Helligkeit einer ausgeglichenen Grundfarbe
    if glut or not schwelle: return
    geo = N('ShaderNodeNewGeometry'); s1 = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Normal'], s1.inputs[0]); s2 = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], s2.inputs[0])
    def ab(q, w):
        r = N('ShaderNodeMath'); r.operation = 'GREATER_THAN'; r.inputs[1].default_value = w; L(q, r.inputs[0]); return r.outputs[0]
    r = N('ShaderNodeMath'); r.operation = 'MULTIPLY'; L(ab(s1.outputs[2], -.3 if seitlich else .62), r.inputs[0]); L(ab(s2.outputs[2], zmax * schwelle), r.inputs[1]); L(r.outputs[0], c.inputs[0])

LAEUFER = dict(kundschafter='trupp', pionier='trupp', sturm='trupp', spinne='drei', greifer='drei', jaeger='trab', leger='trab', abwehr='trab', geschuetz='trab', schreiter='trab', roboter='zwei', ranke='schlange', peitsche='schlange', urbaum='schlange', roller='rolle',
  hubschrauber='rotor', drohne='rotor', samen='rotor')
def regung(typ, bild):
    """Bewegungsbild 1 oder 2: Beine schwingen gegengleich, Ranken schlängeln, Kugel und Rotoren drehen. Vorn ist +x."""
    art = LAEUFER[typ]; vz = 1 if bild == 1 else -1; netze = [o for o in bpy.context.scene.objects if o.type == 'MESH']; bpy.context.view_layer.update()
    if art == 'rotor':
        for o in netze:
            if not o.name.startswith('rotor'): continue
            m = o.matrix_world.copy(); c = m.translation.copy(); o.matrix_world = mathutils.Matrix.Translation(c) @ mathutils.Matrix.Rotation(math.radians(30 * bild), 4, 'Z') @ mathutils.Matrix.Translation(-c) @ m
        bpy.context.view_layer.update(); return
    W = []
    for o in netze: v = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); m = np.array(o.matrix_world); W.append((o, m, v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]))
    A = np.vstack([w[2] for w in W]); mi, ma = A.min(0), A.max(0); c = (mi + ma) / 2; g = ma - mi
    for o, m, v in W:
        if art == 'rolle':
            if o.name.startswith('boden'): continue
            a = math.radians(24 * bild); x, z = v[:, 0] - c[0], v[:, 2] - c[2]; v[:, 0] = c[0] + x * math.cos(a) + z * math.sin(a); v[:, 2] = c[2] - x * math.sin(a) + z * math.cos(a)
        else:
            x, y, h = v[:, 0] - c[0], v[:, 1] - c[1], (v[:, 2] - mi[2]) / g[2]; unten = np.clip(1 - h / dict(trupp=.42, zwei=.5, drei=.7, trab=.62, schlange=.45)[art], 0, 1)
            if art == 'schlange': v[:, 1] += np.sin(x / g[0] * 9 + vz * 1.6) * unten * g[1] * .07; v[:, 0] += np.cos(y / g[1] * 9 + vz * 1.6) * unten * g[0] * .05
            else:
                seite = dict(trupp=np.sin(y / g[1] * 22), zwei=np.sign(y), trab=np.sign(x * y), drei=np.sign(np.sin(3 * np.arctan2(y, x) + .5)))[art] * vz
                v[:, 0] += seite * unten * g[0] * dict(trupp=.07, zwei=.24, trab=.11, drei=.1)[art]; v[:, 2] += np.maximum(0, seite) * unten * g[2] * .07
        i = np.linalg.inv(m); o.data.vertices.foreach_set('co', (v @ i[:3, :3].T + i[:3, 3]).ravel()); o.data.update()
    bpy.context.view_layer.update()

def szene(name, winkel, breite, hoehe, laden, schwelle=0, rund=False, fest=False, faktor=1, art='', EL=EL, bild=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.use_denoising = False; S.cycles.samples = 10; S.render.film_transparent = True
    S.cycles.pixel_filter_type = 'BOX'; S.cycles.filter_width = 1; S.cycles.max_bounces = 3; S.view_settings.view_transform = 'Raw'; S.render.threads_mode = 'FIXED'; S.render.threads = 3
    laden(); netze = [o for o in S.objects if o.type == 'MESH']; halt = bpy.data.objects.new('halt', None); S.collection.objects.link(halt)
    for o in [o for o in S.objects if o.parent is None and o != halt]: o.parent = halt
    bpy.context.view_layer.update()
    def punkte():
        pk = []
        for o in netze:
            m = np.array(o.matrix_world); v = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); e = np.zeros(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
            L = [v] + [v[e[:, 0]] * (1 - t) + v[e[:, 1]] * t for t in (.25, .5, .75)]; c = np.zeros(len(o.data.polygons) * 3); o.data.polygons.foreach_get('center', c); pk.append(np.vstack([*L, c.reshape(-1, 3)]) @ m[:3, :3].T + m[:3, 3])
        return np.vstack(pk)
    P = punkte(); mi, ma = P.min(0), P.max(0); mitte = np.array([0, 0, 0.]) if fest else np.array([(mi[0] + ma[0]) / 2, (mi[1] + ma[1]) / 2, mi[2]]); P = P - mitte
    dreh = lambda p, w: np.stack([p[:, 0] * math.cos(w) - p[:, 1] * math.sin(w), p[:, 0] * math.sin(w) + p[:, 1] * math.cos(w), p[:, 2]], 1)
    alle = [dreh(P, math.radians(w)) for w in winkel]; auf = np.array([0, math.sin(EL), math.cos(EL)])
    px = 1. if fest else max(max(np.ptp(q[:, 0]) for q in alle) / breite, max(np.ptp(q @ auf) for q in alle) / hoehe)
    px /= faktor
    if bild: regung(name, bild); P = punkte() - mitte; alle = [dreh(P, math.radians(w)) for w in winkel] # Maßstab und Fußpunkt bleiben die der Ruhestellung
    n = max(1, math.ceil(max(np.abs(q[:, 0]).max() for q in alle) / px)); lo = min((q @ auf).min() for q in alle) / px; hi = max((q @ auf).max() for q in alle) / px
    ZB, ZH = 2 * n + 6, math.ceil(hi - lo) + 6; AX, AY = ZB // 2, math.ceil(hi) + 3; F = max(ZB, ZH)
    S.render.resolution_x, S.render.resolution_y = ZB * SS, ZH * SS
    for m in list(bpy.data.materials):
        if m.use_nodes: lackiere(m, ma[2] - mi[2], schwelle, art == '_duell')
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.74, .8, .9, 1); bg.inputs[1].default_value = .75
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 5.5; l.angle = .03; so = bpy.data.objects.new('s', l); so.rotation_euler = (math.radians(38), math.radians(-32), 0); S.collection.objects.link(so)
    k = bpy.data.cameras.new('k'); k.type = 'ORTHO'; ko = bpy.data.objects.new('k', k); S.collection.objects.link(ko); S.camera = ko; ko.rotation_euler = (math.pi / 2 - EL, 0, 0); bpy.context.view_layer.update()
    R3 = np.array(ko.matrix_world)[:3, :3]; k.ortho_scale = F * px; weit = 200 * px; ko.location = mathutils.Vector(R3 @ np.array([(ZB / 2 - AX) * px, (AY - ZH / 2) * px, weit])); k.clip_end = weit * 3; sonne = np.array(so.matrix_world)[:3, :3] @ np.array([0, 0, -1.])
    V = S.view_layers[0]; V.use_pass_z = True; V.use_pass_normal = True
    for a in ('grund', 'lack'): V.aovs.add().name = a
    S.use_nodes = True; nt = S.node_tree; nt.nodes.clear(); rl = nt.nodes.new('CompositorNodeRLayers'); aus = nt.nodes.new('CompositorNodeOutputFile'); aus.base_path = f'{ZIEL}/tmp_{os.getpid()}'; aus.format.file_format = 'OPEN_EXR'; aus.format.color_depth = '32'; aus.format.color_mode = 'RGBA'; aus.file_slots.clear()
    comp = nt.nodes.new('CompositorNodeComposite'); nt.links.new(rl.outputs['Image'], comp.inputs[0])
    for a, q in (('licht', 'Image'), ('tiefe', 'Depth'), ('norm', 'Normal'), ('grund', 'grund'), ('lack', 'lack')): aus.file_slots.new(a); nt.links.new(rl.outputs[q], aus.inputs[a])
    erg = {}
    for i, wi in enumerate(winkel):
        a = math.radians(wi); halt.rotation_euler = (0, 0, a); halt.location = mathutils.Vector(-dreh(mitte[None], a)[0]); S.render.filepath = f'{aus.base_path}/voll.png'; bpy.ops.render.render(write_still=False)
        roh = {}
        for q in ('licht', 'tiefe', 'norm', 'grund', 'lack'):
            im = bpy.data.images.load(f'{aus.base_path}/{q}{S.frame_current:04d}.exr', check_existing=False); im.colorspace_settings.name = 'Non-Color'; z = np.empty(ZB * SS * ZH * SS * 4, 'f4'); im.pixels.foreach_get(z); bpy.data.images.remove(im); roh[q] = z.reshape(ZH * SS, ZB * SS, 4)[::-1].reshape(ZH, SS, ZB, SS, 4)
        al = roh['licht'][..., 3:]; deck = al.mean((1, 3)); mit = lambda z: (z[..., :3] * al).sum((1, 3)) / np.maximum(al.sum((1, 3)), 1e-5); h = SS // 2
        p = dreh(P, a); q = p + sonne * (p[:, 2] / -sonne[2])[:, None] if name not in FLIEGER else p * (1, 1, 0); s = q @ R3; s2 = np.unique(np.stack([np.round((s[:, 0] / px + AX) * 2), np.round((AY - s[:, 1] / px) * 2)], 1).astype(int), axis=0)
        erg.update({f'licht{i}': mit(roh['licht'] / np.maximum(al, 1e-4)), f'grund{i}': mit(roh['grund']), f'lack{i}': mit(roh['lack']), f'norm{i}': mit(roh['norm']), f'deck{i}': deck[..., 0], f'tiefe{i}': (weit - np.where(al[:, h, :, h, 0] > .5, roh['tiefe'][:, h, :, h, 0], weit)) / px, f'schatten{i}': s2})
    np.savez_compressed(f'{ZIEL}/{name}{art or ("_gross" if faktor > 1 else "")}.npz', anzahl=len(winkel), ax=AX, ay=AY, **{k: (v.astype('f2') if v.dtype.kind == 'f' else v.astype('i2')) for k, v in erg.items()}); print('FERTIG', name, ZB, ZH, flush=True)

glb = lambda n: (lambda: bpy.ops.import_scene.gltf(filepath=f'{Q}/{n}_leicht.glb'))
R6 = [0, 60, 120, 180, 240, 300]
GR = 1.1   # alle Einheiten etwas größer: dicht gefüllte Felder
jobs = [(n, lambda n=n, b=b: szene(n, R6, min(b * GR, 56), HOEHE.get(n, 46) * GR, glb(n), LACK.get(n, .5))) for n, b in EIN.items()]
jobs += [(n + '_gross', lambda n=n, b=b: szene(n, [300, 240], b, HOEHE.get(n, 46), glb(n), LACK.get(n, .5), faktor=96 / b)) for n, b in EIN.items()]
jobs += [(n, lambda n=n, q=q: szene(n, q[2], q[0], q[1], glb(n))) for n, q in {**BAU, **NATUR}.items()]
jobs += [(f'{n}_{i}', lambda n=n, f=f, i=i: szene(f'{n}_{i}', [0], 0, 0, lambda: f(Bau(i * 7 + 3), i), fest=True)) for n, (f, z) in EIGEN.items() for i in range(z)]
# Bewegungsbilder für die Karte
jobs += [(f'{n}_gang{k}', lambda n=n, k=k: szene(n, R6, min(EIN[n] * GR, 56), HOEHE.get(n, 46) * GR, glb(n), LACK.get(n, .5), art=f'_gang{k}', bild=k)) for n in LAEUFER for k in (1, 2)]
# Duellbilder: flach von der Seite, Blick nach rechts; die Gegenseite wird im Spiel gespiegelt
FLACH = math.radians(13); GROB = dict(landkreuzer=128, schreiter=104, urbaum=112, herz=92, traeger=132, schwarmtraeger=128, zerstoerer=124, kreuzer=124, landungsboot=104, ponton=104, uboot=112, bomber=112, bombendrohne=104, abfangjaeger=92, haubitze=94, belagerer=94)
SEITLICH = dict(panzer=.4, raketen=.52, flak=.44, haubitze=.42, landkreuzer=.46, gelaende=.42, landungsboot=.42, roboter=.66, geschuetz=.46, abwehr=.46, berger=.45, belagerer=.45, spinne=.62, uboot=.46, tauchdrohne=.5, abfangjaeger=.36, abfangdrohne=.4) # von der Seite: ab dieser Höhe Parteilack
jobs += [(n + '_duell', lambda n=n: szene(n, [336], GROB.get(n, 84), 118 if n in GROB else 72, glb(n), SEITLICH.get(n, LACK.get(n, .5) + .1), art='_duell', EL=FLACH)) for n in EIN]
KULISSE = dict(kiefer=(52, 92, [0]), kiefer2=(50, 88, [0]), laubbaum=(74, 78, [0]), laubbaum2=(62, 84, [0]), totbaum=(60, 80, [0]), busch=(32, 24, [0]), trockenbusch=(30, 22, [0]), pilze=(40, 40, [0]), fels=(70, 56, [0]), felsnadel=(54, 84, [0]), felsplatte=(84, 50, [0]))
jobs += [(n + '_duell', lambda n=n, q=q: szene(n, q[2], q[0], q[1], glb(n), art='_duell', EL=FLACH)) for n, q in KULISSE.items()]
jobs += [(n + '_duell', lambda n=n, q=q: szene(n, q[2], 116, 96, glb(n), art='_duell', EL=FLACH)) for n, q in BAU.items() if n != 'sprengkopf']
jobs += [(f'{n}_{i}_duell', lambda n=n, i=i: szene(f'{n}_{i}', [0], 0, 0, lambda: EIGEN[n][0](Bau(i * 7 + 3), i), fest=True, faktor=2, art='_duell', EL=FLACH)) for n, L in dict(ruinen=(0, 1, 3, 4), hafen=(0,)).items() for i in L]
for n, f in jobs:
    if (not nur or n in nur) and not (not nur and os.path.exists(f'{ZIEL}/{n}.npz')): f()
