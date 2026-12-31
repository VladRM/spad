"""Act 1 of the duel, the collector bridge -> public/models/joc/duel_bridge.glb       /opt/homebrew/bin/blender -b -P blender/duel_bridge.py
One stretch of 11 units, laid again and again by src/duel/view/places/bridge.ts. The road bends to the right with radius 80: middle of the circle at (80, 0, 0), the stretch starts at the origin and goes towards -z.
Nodes: span (rails, girder, pillar), arm (carries a collector, outside the right rail, straight), dish (looks along +y, turns in code)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duel_lib import *
rig, L, BEND, W = Rig("duel_bridge"), 11., 80., 4.45


def bend(p):
    a, r = -p.z / BEND, BEND - p.x
    return V((BEND - r * math.cos(a), p.y, -r * math.sin(a)))


span, N = [], 3
for s in (-1, 1):
    x = s * W
    for i in range(N):
        a, b = V((x, 0, -L * i / N)), V((x, 0, -L * (i + 1) / N))
        span += [post(a, -s * 90, 1.15, .92 if i else 1.12, 1), rail(a, b, 1.1)]
        span += [box(((x + s * .25), -.55, (a.z + b.z) / 2), (.5, .95, L / N + .03), DEEPST, .05), box((x + s * .52, -.3, (a.z + b.z) / 2), (.08, .16, L / N + .02), TRIM, .02, mat="metal")]
    # arches between two pillars, on both faces of the bridge
    span.append(arc((x + s * .1, -5.2, -L / 2), X * s, 4.5, .8, 0, 180, .5, STONE, seg=8, bevel=.06))
    span += [box((x + s * .05, -1.4, -L / 2), (.6, .9, L + .03), STONE, .05)]
span += [box((0, -.75, -L * (i + .5) / 4), (W * 2, .8, .5), DEEPST, .05) for i in range(4)]
span += [box((0, -10.5, 0), (W * 2 + .6, 12, 1.5), STONE, .2, (.98, .9)), box((0, -4.9, 0), (W * 2 + 1.1, .7, 2), PALE, .12), box((0, -1.35, 0), (W * 2 + 1.0, .9, 1.9), PALE, .12)]
span += [plate(rect(.5, 1.6, .1), (s * (W + .29), -3.1, 0), X * s, .1, AMBER, .02, mat="glow") for s in (-1, 1)]
span += [box((0, -.2, -L * (i + .5) / 3), (W * 2 + .2, .2, L / 3 + .02), "#7C7C9C", .02) for i in range(3)]      # seen only where no polished floor lies on it
rig.node("span", (0, 0, 0), deform(span, bend))
# the same from far away: a sixth of the triangles
raw = lambda c, size, col, mat="paint": loft([[V((c[0] + a * size[0] / 2, c[1] + b * size[1] / 2, c[2] + k * size[2] / 2)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k in (-1, 1)]).solid(col, mat)
lo = []
for s in (-1, 1):
    x = s * W
    for i in range(N):
        z = -L * i / N
        lo += [raw((x, .68, z), (.9, 1.36, .9), STONE), raw((x, 1.42, z), (.6, .1, .6), TRIM, "metal"), raw((x - s * .46, .62, z), (.06, .6, .3), AMBER, "glow")]
        m = z - L / N / 2
        lo += [raw((x, .98, m), (.46, .34, L / N), PALE), raw((x, .3, m), (.5, .5, L / N), DEEPST), raw((x + s * .3, -.6, m), (.5, 1.1, L / N), STONE)]
    lo.append(arc((x + s * .1, -5.2, -L / 2), X * s, 4.5, .8, 0, 180, .5, STONE, seg=6, bevel=.0))
lo += [raw((0, -.2, -L * (i + .5) / 3), (W * 2, .2, L / 3), "#7C7C9C") for i in range(3)] + [raw((0, -10, 0), (W * 2 + .8, 17, 1.6), STONE)]
rig.node("span_lo", (0, 0, 0), deform(lo, bend))

# the carrier of a collector: a bracket out of the girder, a round pedestal, a fork. Bowl turns about (8.4, 1.55, 0)
o = V((8.4, 1.55, 0))
arm = [strut((W, -.9, -1), (8.2, -1.1, 0), .7, .8, STONE), strut((W, -.9, 1), (8.2, -1.1, 0), .7, .8, STONE), strut((W + .2, -4.2, 0), (8.2, -1.6, 0), .6, .7, DEEPST),
       lathe((8.4, -1.9, 0), Y, [(.4, -.6), (1.3, 0), (1.45, .5), (1.45, .85), (1.1, 1.0), (1.0, 1.7), (1.2, 1.8), (1.2, 2.1), (.8, 2.25)], 12).solid(lambda a, c, p: TRIM if a in (2, 6) else shade(STONE, 1.05 if c % 2 else .9)),
       cyl(o - Y * 1.4, o - Y * .3, .34, DEEPST, .28, 8), ball(o - Y * .15, .5, TRIM, "metal", 10)]
arm += [plate(rect(.26, .5, .06), V((8.4, -.45, 0)) + V((math.sin(a), 0, math.cos(a))) * 1.04, (math.sin(a), 0, math.cos(a)), .08, AMBER, .02, mat="glow") for a in (-1.2, 0, 1.2)]
rig.node("arm", (0, 0, 0), arm)
rig.node("dish", o, move([bowl(2.5, 16, 4, near=True), feed(2.5)], o + Y * .25))
rig.export(floor=False, cull=False)
