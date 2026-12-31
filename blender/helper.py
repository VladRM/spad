"""Șurubel ("Bolty"), the helper: a round flying robot with one orange ear and a wrench -> public/models/joc/helper.glb
    /opt/homebrew/bin/blender -b -P blender/helper.py
Origin = the middle of the body (he hovers), faces +z, about 0.7 across. Moved by src/joc/art/helper.ts."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

CREAM, ORANGE = C.heroCream, mix(C.heroOrange, "#E8480A", .55)
FINE = dict(gap=.016, h=.02, bevel=.011, sink=.02)
rig = Rig("helper")
O = V((0, 0, 0))
skull = dome(O, (.31, .255, .28), 16, 8, boxy=.1)
face = lambda r, c: r in (3, 4) and (c <= 2 or c >= 14)
def grp(r, c, p):
    if face(r, c) or r == 0: return None
    if r >= 6: return ("cap", (c + 2) // 4 % 4)
    if r == 5: return ("brow", (c + 1) // 4 % 4)
    return ("low", (c + 1) // 4 % 4) if r < 3 else ("side", 0 if c < 8 else 1)
rig.node("body", O, [
    armour(skull, lambda k: ORANGE if k[0] == "cap" and k[1] % 2 == 0 else CREAM, grp, core=.01, vary=.05, facet=.03, **FINE),
    skull.grow(.01).solid(C.ink, "gloss", True, only=lambda r, c, p: face(r, c)),
    # engine under the belly
    cyl((0, -.2, 0), (0, -.27, 0), .15, C.joint, n=14, mat="joint", bevel=.012), ring((0, -.255, 0), Y, .13, .03, .035, n=16),
    # ear discs like the hero's
    both([cyl((.28, 0, 0), (.355, 0, 0), .115, ORANGE, r1=.095, n=14, bevel=.014), ring((.355, 0, 0), X, .058, .018, .018, ORANGE, "paint", 14), plate(poly(14, .06), (.35, 0, 0), X, .016, C.light, .004, mat="glow")])])
rig.node("jet", (0, -.28, 0), [lathe((0, -.27, 0), -Y, [(.115, 0), (.09, .03), (.0, .05)], 14, False).solid(C.light, "glow", True)], parent="body")
# the one big ear: a long leaf of three plates, up and to his left (right on the screen)
o = V((.2, .2, -.02))
leaf = [(-.045, 0), (.045, 0), (.1, .16), (.085, .32), (.0, .46), (-.07, .32), (-.085, .15)]
rig.node("ear", o, [ball(o, .05, C.joint, n=10)] + turn([plate(leaf, o - Z * .022, Z, .044, ORANGE, .012, back=True), plate([(x * .55, y * .72 + .05) for x, y in leaf], o + Z * .015, Z, .02, shade(ORANGE, .72), .008)], Z, -52, o), parent="body")
# eyes: open, glad arcs
for s, n in ((1, "R"), (-1, "L")):
    d = V((s * .36, .0, 1)).normalized()
    e = V((d.x * .302, 0, d.z * .302))
    rig.node(f"eye_{n}", e, plate([(q[0] * .044, q[1] * .064) for q in poly(14)], e, d, .012, C.light, .003, mat="glow"), parent="body")
    rig.node(f"glad_{n}", e, arc(e - Y * .03, d, .05, .026, 20, 160, .012, C.light, mat="glow", bevel=.003), parent="body")
# little arms: the left one on the screen holds the wrench
for s, n in ((-1, "L"), (1, "R")):
    a, h = V((s * .25, -.13, .08)), V((s * .4, -.19, .2))
    rig.node(f"arm_{n}", a, [ball(a, .045, C.joint, n=8), tube([a, h], .026), ball(h, .052, C.joint, n=10), ring(a.lerp(h, .55), h - a, .024, .018, .03, CREAM, "paint", 10)], parent="body")
w = V((-.4, -.19, .225))
jaw = [(-.03, -.2), (.03, -.2), (.03, .12), (.085, .17), (.09, .27), (.045, .3), (.04, .215), (-.04, .215), (-.045, .3), (-.09, .27), (-.085, .17), (-.03, .12)]
rig.node("wrench", w, turn([plate(jaw, w - Z * .02, Z, .04, C.steel, .01, back=True, mat="metal"), ring(w - Y * .235, Z, .028, .035, .04, C.steel, n=12)], Z, 14, w), parent="arm_L")
rig.export(ao=.25, floor=False)
