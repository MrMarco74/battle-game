# Erzeugt aus den leichten Modellen die Fernfassung für die Übersicht: gleiche Teile, weniger Dreiecke, ohne Texturen.
# Aufruf: blender -b --factory-startup -P werkzeuge/fernmodelle.py -- <Zielordner>
import bpy, glob, os, sys
ziel = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
os.makedirs(ziel, exist_ok=True)
hier = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'modelle')
for f in sorted(glob.glob(os.path.join(hier, '*_leicht.glb'))):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f, merge_vertices=True)
    # Baumkronen werden sonst dürr
    anteil = .5 if os.path.basename(f).startswith(('kiefer', 'totbaum', 'laubbaum', 'busch', 'trockenbusch', 'mutterbaum', 'urbaum')) else .2
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        n = len(o.data.polygons)
        if n > 60:
            m = o.modifiers.new('weniger', 'DECIMATE')
            m.ratio = max(anteil, 40 / n)
    bpy.ops.export_scene.gltf(filepath=os.path.join(ziel, os.path.basename(f).replace('_leicht', '_fern')), export_format='GLB',
                              export_apply=True, export_materials='NONE', export_animations=False, export_yup=True)
