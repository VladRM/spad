"""What stands far around the platform of the Sun Dragon, besides the pieces of duel_far.glb -> public/models/joc/solar_far.glb       /opt/homebrew/bin/blender -b -P blender/solar_far.py
Each around its own origin on the level of the clouds, looking along +z (towards the platform); src/solar/art/arena-world.ts places them.
citadel: the solar city on its terraces, the golden gate in the middle (fall: lip at x 0, y 5.6, z 9.6); falls: the high cliffs with three waterfalls (FALLS in arena-world.ts)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duel_lib import *
rig = Rig("solar_far")

# ── the city: three terraces of rock, round halls, a great dome behind, towers with cyan windows
c = [rock(x, z, r, t, 100 + i, base=-18) for i, (x, z, r, t) in enumerate([(0, 0, 11, 4.4), (-13, 2, 7, 2.6), (13.5, 1, 7.4, 3.0), (-23, 3, 5.4, .8), (24, 2, 5.6, 1.4), (-7, 9, 4.4, .6), (8, 9, 4.2, .8), (-31, 1, 3.4, -.8), (32, 0, 3.8, -.2)])]
c += [hall(0, 4.2, -3, 8.6, 6.4, 3, 24, 0), hall(-12.6, 2.6, 1.5, 4.6, 4.2, 3, 18, 5), hall(13.4, 3.0, 1, 5, 4.2, 2, 18, 5), hall(-22.8, .8, 2.6, 3.5, 3.4, 2, 14, 4), hall(24, 1.4, 1.6, 3.6, 4, 3, 14, 4), hall(-7.2, .6, 9.2, 2.5, 2.2, 1, 14, 4), hall(8, .8, 9, 2.4, 2.4, 2, 14, 4), hall(32, -.2, 0, 2, 2.4, 2, 10, 3)]
c += [spire(*q) for q in ((-7.8, 4.2, -6, 1.3, 22), (8.0, 4.2, -7, 1.15, 18), (-17.8, 2.4, -2, 1.1, 15), (18.6, 2.8, -3, 1.2, 16.5), (-27, .6, 0, .8, 10), (28, 1, -1, .8, 11), (-4.4, 4.2, 5.6, .6, 9), (4.4, 4.2, 5.6, .6, 9), (-31, -.8, 1, .6, 7.5), (-10, 2.6, 5, .5, 7.5), (17.6, 3, 5.6, .55, 8))]
G = lambda p: move(scale(p, 1.55), (0, 4.4, 2.6))
c += G([arc((0, 2.4, 1.6), Z, 2.9, 1.1, 0, 180, 1.6, PALE, seg=10, bevel=.1), arc((0, 2.4, 3.1), Z, 2.45, .3, 0, 180, .3, GOLD, seg=10, bevel=.05, mat="metal"), [box((k * 2.9, 1.0, 2.4), (1.1, 3.2, 1.7), PALE, .1) for k in (-1, 1)],
        plate([(-2.3, -1.6), (2.3, -1.6), (2.3, 0)] + [(2.3 * math.cos(PI * i / 8), 2.3 * math.sin(PI * i / 8)) for i in range(1, 8)] + [(-2.3, 0)], (0, 2.4, 1.9), Z, .2, MOLTEN, .02, mat="molten"), box((0, .5, 3.2), (6, .9, 3), DEEPST, .1), box((0, -6, 2.6), (6.4, 12, 3), ROCK, .3)] + [box((k * 2.3, 1.1, 3.4), (.45, .5, 2.4), TRIM, .06, mat="metal") for k in (-1, 1)])
# bridges between the terraces
for x0, x1, y, z in ((-19.5, -16, 2.4, 3.2), (17.5, 21, 3.0, 2.4), (-29.5, -26, .4, 2.4), (27, 30.5, .8, 1.4)):
    m = (x0 + x1) / 2; c += [box((m, y, z), (x1 - x0 + 1, .5, 1.5), PALE, .06), box((m, y + .5, z + .7), (x1 - x0 + 1, .16, .16), TRIM, .03), arc((m, y - 2.2, z - .5), Z, (x1 - x0) / 2, .6, 0, 180, 1, STONE, seg=7, bevel=.04)]
rig.node("citadel", (0, 0, 0), c)

# ── the cliffs of the water: a horseshoe of tall rocks, moss on top, a temple above, basins below
f = [rock(x, z, r, t, 200 + i, base=-20, n=8) for i, (x, z, r, t) in enumerate([(0, -5, 9, 12), (-12, -2, 7, 9.5), (12, -3, 7.4, 10.4), (-21, 2, 5.6, 6), (21.5, 1.4, 5.6, 7), (-5.4, 5, 3.6, 1), (6.4, 5.6, 3.2, .2), (-15, 7, 3.4, -1), (27.5, 5, 3.4, 2.4), (-27, 6, 3.2, 1.8), (15, 7.5, 2.8, -1.6)])]
f += [hall(0, 12, -6, 4.4, 3.4, 2, 18, 5), hall(-12, 9.5, -3, 2.4, 2.6, 2, 12, 4), hall(12.4, 10.4, -4, 2.8, 2.4, 1, 14, 4), hall(21.5, 7, 1, 2, 2.4, 2, 12, 3), hall(-5.4, 1, 5, 1.6, 1.6, 1, 12, 3)]
f += [spire(*q) for q in ((-5.4, 12, -8, .8, 11), (5.6, 12, -8.4, .7, 9), (-16, 9, -4, .6, 8), (16.6, 10, -5, .7, 9), (-21, 6, 1.6, .6, 7), (27.5, 2.4, 5, .5, 5.6))]
f += [box((x, y - .2, z), (w + 1, .7, 2.4), PALE, .12) for x, y, z, w in ((0, 12, 3.2, 5), (-12.2, 9.5, 4.2, 3), (12.4, 10.4, 3.6, 3.4), (21.8, 7, 6.2, 1.8))]
f += [box((x + k * (w / 2 + .35), y + .3, z), (.5, 1.1, 2.5), STONE, .1) for x, y, z, w in ((0, 12, 3.2, 5), (-12.2, 9.5, 4.2, 3), (12.4, 10.4, 3.6, 3.4), (21.8, 7, 6.2, 1.8)) for k in (-1, 1)]
rig.node("falls", (0, 0, 0), f)
rig.export(floor=False, cull=False)
