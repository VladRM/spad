"""Act 0 of the duel, the furnace terrace -> public/models/joc/duel_terrace.glb       /opt/homebrew/bin/blender -b -P blender/duel_terrace.py
Half round, middle (0, 0, -1), rail at R = 10.4; the floor itself is made in src/duel/view/places/floor.ts. Nodes: rail, wall (below), forge (the two furnaces), break_0..7 (the part of the rail that he tears away)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duel_lib import *
rig, R, CZ = Rig("duel_terrace"), 10.4, -1
at = lambda a, r=R, y=0.: V((math.sin(math.radians(a)) * r, y, CZ - math.cos(math.radians(a)) * r))

parts = []
for s in (-1, 1):
    prev = None
    for i, a in enumerate((15, 30, 45, 60, 75, 90)):
        p = at(s * a); parts.append(post(p, -s * a, 1.5 if i == 0 else 1.25, 1.25 if i == 0 else 1))
        if prev is not None: parts.append(rail(prev, p))
        prev = p
    for z in (1.8, 4.6, 7.4):
        p = V((s * R, 0, z)); parts += [post(p, -s * 90), rail(prev, p)]; prev = p
# the kerb on which it stands, open at the back where the rail breaks
kerb = lambda a0, a1, n: loft([[at(a0 + (a1 - a0) * i / n, r, y) for r, y in ((R - .62, -.3), (R - .62, .07), (R - .5, .16), (R + .55, .16), (R + .7, .02), (R + .7, -.6))] for i in range(n + 1)]).solid(lambda a, b, p: PALE if b == 2 else STONE)
parts += [kerb(-90, -15, 15), kerb(15, 90, 15)] + [box((s * (R + .04), -.1, 4.2), (1.3, .52, 10.4), STONE, .1) for s in (-1, 1)]
rig.node("rail", (0, 0, 0), parts)

b = [[post(at(-5), 5)], [post(at(5), -5)], [rail(at(-14.4), at(-5))[0:1], beam(at(-14.4), at(-5), .5, .2, .16, DEEPST)], [rail(at(-5), at(5))[0:1]], [beam(at(-5), at(5), .5, .2, .16, DEEPST), beam(at(-5), at(5), 1.32, .2, .05, TRIM, "metal")],
     [rail(at(5), at(14.4))[0:1], beam(at(5), at(14.4), .5, .2, .16, DEEPST)], [kerb(-15, 0, 3)], [kerb(0, 15, 3)]]
mid = [at(-5), at(5), at(-10, y=1), at(0, y=1.1), at(0, y=.8), at(10, y=1), at(-7.5), at(7.5)]
for i, (q, m) in enumerate(zip(b, mid)): rig.node(f"break_{i}", m, q)

# the drum below: ribs, a bronze band, slits of light
wall = [loft([[at(-90 + 180 * i / 24, r, y) for r, y in ((R + .5, -.35), (R + .5, -1.5), (R + .15, -1.8), (R + .15, -5), (R + .6, -5.4), (R + .6, -6.2), (R - .6, -14))] for i in range(25)], False).solid(lambda a, c, p: TRIM if c == 1 else shade(STONE, .95 if a % 2 else .85))]
for a in range(-82, 83, 20):
    wall += [turn(box(at(0, R + .5, -4), (1, 6.4, 1.2), DEEPST, .1, (.8, .7)), Y, -a, (0, 0, CZ)), turn(plate(rect(.4, 1.8, .1), at(0, R + .16, -3.6) + X * 1.7, -Z, .1, AMBER, .02, mat="glow"), Y, -a, (0, 0, CZ))]
rig.node("wall", (0, 0, 0), wall)


def forge():
    """Furnace at the origin, looking along +z: the mouth (middle y 3.3, radius 1.75) pours over a lip at y 1.75, z 1.5"""
    q = [box((0, .1, -.6), (8.2, 3.0, 5), DEEPST, .2), box((0, 1.65, -.6), (7.8, .3, 4.8), TRIM, .06, mat="metal"), box((0, -6, -.6), (7.4, 10, 4.4), ROCK, .3, (1.08, 1.08)),
         arc((0, 3.3, -.4), Z, 2.35, 1.1, 0, 180, 1.7, PALE, seg=10, bevel=.12), arc((0, 3.3, 1.2), Z, 2.0, .3, 0, 180, .28, GOLD, seg=12, bevel=.05, mat="metal"), arc((0, 3.3, 1.1), Z, 2.62, .14, 0, 180, .28, TRIM, seg=12, bevel=.03, mat="metal")]
    for k in (-1, 1):
        q += [box((k * 2.35, 2.5, .45), (1.1, 1.7, 1.7), PALE, .12), box((k * 3.35, 3.3, -.5), (1.2, 3.4, 3.2), STONE, .14, (.86, .9)), box((k * 3.35, 5.1, -.5), (1.34, .35, 3.1), TRIM, .08, mat="metal"),
              plate(rect(.36, 1.5, .1), (k * 3.35, 3.3, 1.04), Z, .1, AMBER, .02, mat="glow"),
              lathe((k * 3.2, 5, -1.4), Y, [(.95, 0), (.95, 1.1), (.75, 1.3), (.7, 2.9), (.95, 3.05), (.95, 3.4), (.6, 3.6)], 10).solid(lambda a, c, p: TRIM if a in (1, 4) else shade(STONE, 1 if c % 2 else .88)),
              tube([(k * 2.5, 5.4, .2), (k * 3.0, 6.2, .3), (k * 3.2, 6.6, -.5)], .2, TRIM, "metal", 7, 6)]
    # dome behind the arch, with ribs
    q += [lathe((0, 2.2, -4.1), Y, [(3.0, -2), (3.0, 2.4), (3.15, 2.5), (3.15, 2.95), (2.8, 3.1), (2.1, 4.2), (1.1, 4.9), (1.05, 5.4), (.6, 5.9), (0, 6.1)], 16, False).solid(lambda a, c, p: TRIM if a in (2, 6) else shade(STONE, 1.05 if c % 2 else .92)),
          plate([(-1.75, -1.3), (1.75, -1.3), (1.75, 0)] + [(1.75 * math.cos(PI * i / 10), 1.75 * math.sin(PI * i / 10)) for i in range(1, 10)] + [(-1.75, 0)], (0, 3.3, -.3), Z, .2, MOLTEN, .02, mat="molten"), box((0, 3.4, -1.1), (5.6, 3.6, 1.2), DEEPST, .1),
          box((0, 1.62, .9), (3.9, .5, 1.7), DEEPST, .1), box((0, -.5, 2.6), (5, .5, 2.2), DEEPST, .1), box((0, -.18, 2.6), (4.5, .16, 1.7), MOLTEN, .02, mat="molten"),
          box((0, -.1, 3.62), (5.2, .5, .3), TRIM, .08, mat="metal")] + [box((k * 1.8, 1.98, 1.0), (.36, .5, 1.6), TRIM, .08, mat="metal") for k in (-1, 1)] + [box((k * 2.5, -.1, 2.6), (.3, .5, 2.2), TRIM, .08, mat="metal") for k in (-1, 1)]
    return q


rig.node("forge", (0, 0, 0), [move(turn(forge(), Y, 36), (-13.4, 0, -11.2)), move(turn(forge(), Y, -36), (13.4, 0, -11.2))])
rig.export(floor=False, cull=False)
