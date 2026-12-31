"""The city around all three places of the duel -> public/models/joc/duel_far.glb       /opt/homebrew/bin/blender -b -P blender/duel_far.py
Four groups, each around its own origin on the level of the clouds (y = 0 is about the horizon of the camera), placed by src/duel/view/places/world.ts:
hall (the golden gate; its fall leaves the lip at x 0, y 2.4, z 4.6), dishes (island with two great collectors), towers (slim island), arches (old viaduct along x), great (the crown seen from far)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duel_lib import *
rig = Rig("duel_far")

h = [rock(x, z, r, t, i) for i, (x, z, r, t) in enumerate([(-6.5, 1, 4.6, .8), (6.5, 0, 4.8, 1), (0, -4, 8, 1.6), (-13.5, -1, 4.2, 1.6), (13.5, -2, 4, .2), (-11, 5, 2.4, -1.2), (10, 5.5, 2, -1.6)])]
h += [hall(0, 1.4, -5, 6.4, 4.6, 2, 20, 0), hall(-7.6, .8, .6, 2.6, 2.8, 2, 14, 4), hall(7.8, 1, -.2, 2.8, 2.6, 2, 14, 4), hall(-13.4, 1.6, -1, 2.3, 3.4, 2, 12, 4), hall(13.4, .2, -2, 2, 2.4, 1, 12, 3)]
h += [spire(*q) for q in ((-4.8, 1.4, -8.5, .9, 15), (4.6, 1.4, -9, .8, 12.5), (-10.4, 1, -2.6, .8, 10), (-15.4, 1.6, 1, .5, 6.5), (10.6, .8, -3.4, .7, 9), (15.2, .2, -.6, .45, 5.4), (-12, 1.4, -4, .55, 12), (-2.9, 1.4, 1.9, .42, 6.4), (2.9, 1.4, 1.9, .42, 6.4))]
h += [arc((0, 3.6, 1.6), Z, 2.9, 1.1, 0, 180, 1.6, PALE, seg=10, bevel=.1), arc((0, 3.6, 3.1), Z, 2.45, .3, 0, 180, .3, GOLD, seg=10, bevel=.05, mat="metal"), [box((k * 2.9, 2.2, 2.4), (1.1, 3.2, 1.7), PALE, .1) for k in (-1, 1)],
      plate([(-2.3, -1.6), (2.3, -1.6), (2.3, 0)] + [(2.3 * math.cos(PI * i / 8), 2.3 * math.sin(PI * i / 8)) for i in range(1, 8)] + [(-2.3, 0)], (0, 3.6, 1.9), Z, .2, MOLTEN, .02, mat="molten"),
      box((0, 1.7, 3.2), (6, .9, 3), DEEPST, .1), box((0, -5, 2.6), (6.4, 12, 3), ROCK, .3)] + [box((k * 2.3, 2.3, 3.4), (.45, .5, 2.4), TRIM, .06, mat="metal") for k in (-1, 1)]
rig.node("hall", (0, 0, 0), h)


def stand(x, y, z, r, d, k=5):
    o = V((x, y + r * .95, z)); q = V(d).normalized()
    return [lathe((x, y, z), Y, [(r * .62, -1), (r * .62, r * .14), (r * .5, r * .18), (r * .5, r * .42), (r * .58, r * .46), (r * .58, r * .56), (r * .3, r * .62)], 14).solid(lambda a, b, p: TRIM if a == 4 else shade(STONE, .9 if b % 2 else 1.05)), windows((x, y, z), r * .5, r * .3, r * .16, r * .07, k),
            cyl((x, y + r * .5, z), o, r * .15, DEEPST, r * .11, 8, .05), aim([bowl(r, 22, 5), feed(r)], o + q * r * .12, q)]


rig.node("dishes", (0, 0, 0), [[rock(x, z, r, t, 40 + i) for i, (x, z, r, t) in enumerate([(0, 0, 6.4, 1), (7, 1.5, 4.2, .2), (-6.8, -1, 3.6, 0), (3, 6, 2.6, -1.2), (11.4, -3, 3.4, 1.2)])],
    stand(0, 1, 0, 5.2, (-.55, .62, .68)), stand(8.2, .4, 2, 2.6, (-.6, .6, .7), 3), hall(-6.8, 0, -1, 2, 2.2, 2, 12, 4), hall(11.4, 1.2, -3, 2.2, 3, 2, 12, 4), spire(-4.2, .6, -4, .7, 9), spire(13.6, 1, -4, .5, 7), spire(5, .8, -4.4, .8, 11)])
rig.node("towers", (0, 0, 0), [[rock(x, z, r, t, 70 + i) for i, (x, z, r, t) in enumerate([(0, 0, 4.4, 0), (5, -1, 3, -1), (-4.4, 1, 2.6, -1.4)])], hall(0, 0, 0, 2.9, 3, 3, 14, 4), spire(3.6, -.6, -1, .8, 10), spire(-2.9, -.2, -2, .7, 13), spire(-4.4, -1.4, 1, .5, 6), hall(5.4, -1, -.6, 1.5, 1.8, 1, 10, 3)])
rig.node("arches", (0, 0, 0), [[box((x, -6, 0), (1.4, 14, 2), STONE, .1), arc((x + 3, -1.9, -.8), Z, 2.7, .7, 0, 180, 1.6, STONE, seg=7, bevel=.05), box((x + 3, 1.25, 0), (6.05, .8, 2.4), PALE, .08), box((x + 3, 1.75, 1.1), (6.05, .3, .2), TRIM, .04), box((x, 1.9, 1.1), (.5, .9, .5), PALE, .06), plate(rect(.3, .4, .05), (x, 1.9, 1.36), Z, .05, AMBER, .01, mat="glow")] for x in range(-24, 25, 6)])
# the crown from far: tower, bowl, points
t = [rock(0, 0, 9, -4, 90), lathe((0, -5, 0), Y, [(6, 0), (6, 1.4), (4.4, 2), (3.8, 9), (4.6, 9.8), (4.6, 11), (3, 11.6), (2.6, 15)], 16).solid(lambda a, b, p: TRIM if a in (4, 5) else shade(STONE, .9 if b % 2 else 1.05)), windows((0, -5, 0), 4.1, 5, 2.6, .5, 5)]
c = [bowl(13, 32, 5, .34)] + [turn(horn([(0, 4.6, 13.2), (0, 6.4, 14.1), (0, 8.6, 13.6)], [(.9, .5), (.6, .4), .04], GOLD, 3, per=3, section=OCT, mat="metal", up=X), Y, a) for a in range(0, 360, 30)]
rig.node("great", (0, 0, 0), [t, aim(c, (0, 11, 0), (-.5, .8, .42)), hall(8, -4, 2, 2.2, 2.6, 2, 12, 4), rock(8.6, 2, 4, -4, 91)])
rig.export(floor=False, cull=False)
