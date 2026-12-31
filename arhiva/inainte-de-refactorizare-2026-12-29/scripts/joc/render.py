"""Quick Blender picture of a finished glb from the game camera, when no browser is at hand (the lab page is the real test).
    /opt/homebrew/bin/blender -b -P scripts/joc/render.py -- public/models/joc/dummy.glb out.png [game|front|side|three-quarter]
"""
import bpy, math, sys
from mathutils import Vector as V
src, out, view = (sys.argv[sys.argv.index("--") + 1:] + ["game"])[:3]
B = lambda x, y, z: V((x, -z, y))            # game axes -> Blender
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=src)
for o in sc.objects:
    if o.parent is None:
        o.location += B(0, 0, -7)            # ENEMY_POS
for m in bpy.data.materials:                 # colours live in the vertices
    b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if b:
        c = m.node_tree.nodes.new("ShaderNodeVertexColor")
        for k in ["Base Color"] + (["Emission Color"] if m.name.startswith("glow") else []):
            m.node_tree.links.new(c.outputs["Color"], b.inputs[k])


def link(name, data):
    o = bpy.data.objects.new(name, data)
    sc.collection.objects.link(o)
    return o


me = bpy.data.meshes.new("floor")
me.from_pydata([B(-60, 0, 60), B(60, 0, 60), B(60, 0, -60), B(-60, 0, -60)], [], [(0, 1, 2, 3)])
link("floor", me)
for d, e, col in ((B(-6, -10, -6), 3.2, (1, .92, .82)), (B(6, -6, 14), 1.5, (.65, .8, 1))):
    s = bpy.data.lights.new("sun", "SUN")
    s.energy, s.color, s.angle = e, col, .05
    link("sun", s).rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
sc.world = bpy.data.worlds.new("w")
sc.world.use_nodes = True
next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (.35, .4, .5, 1)
pos, look, fov = {"game": ((0, 3, 6.2), (0, 2.45, -2), 45), "front": ((0, 3, 7), (0, 2.4, -7), 28), "side": ((14, 3, -7), (0, 2.4, -7), 28), "three-quarter": ((8, 6, 4.5), (0, 2.3, -7), 28)}[view]
cam = link("cam", bpy.data.cameras.new("cam"))
cam.location, cam.rotation_euler = B(*pos), (B(*look) - B(*pos)).to_track_quat("-Z", "Y").to_euler()
cam.data.sensor_fit, cam.data.angle_y = "VERTICAL", math.radians(fov)
sc.camera = cam
sc.render.engine = "BLENDER_EEVEE"
sc.eevee.taa_render_samples = 16
sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath = 960, 540, out
sc.view_settings.view_transform = "Standard"
bpy.ops.render.render(write_still=True)
