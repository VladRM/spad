"""Act 2 of the duel, the crown -> public/models/joc/duel_crown.glb       /opt/homebrew/bin/blender -b -P blender/duel_crown.py
The near rim of a gigantic collector: a deck (its floor: src/duel/view/places/floor.ts), the golden bowl beyond it, its far rim, points of a crown all around, three arms that hold the great sun.
The bowl: middle of the rim circle B, radius R, leaning by TILT so that the far rim stands higher. The sun sits at SUN. All three numbers also in crown.ts. Nodes: deck, bowl, rim, cradle."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duel_lib import *; from kit import _nrm
rig, B, R, TILT, SUN = Rig("duel_crown"), V((-7, 2.7, -32)), 23., 7.2, V((-14.4, .5, -27.8))
lean = lambda parts: move(turn(parts, X, TILT), B)      # authored around the origin, y up
at = lambda a, r=R, y=0.: V((math.sin(math.radians(a)) * r, y, math.cos(math.radians(a)) * r))      # 0 = towards the camera

s = lathe((0, 0, 0), Y, [(q * R, 7.5 * (q * q - 1)) for q in (.985, .86, .72, .57, .41, .24, .09)], 44, False)
if sum(_nrm(s.v, q).y for q in s.f) < 0: s.f = [q[::-1] for q in s.f]
rig.node("bowl", (0, 0, 0), lean([s.plates(lambda k: PANEL if (k[0] + k[1]) % 2 else PANEL2, lambda a, b, p: (a, b if a < 3 else b // 2 if a < 5 else b // 4), gap=.13, h=.12, bevel=.08, sink=.1, mat="gloss", vary=.13, facet=.02), s.solid("#5A3A2C", "joint"),
    lathe((0, 0, 0), Y, [(2.6, -7.6), (2.6, -6.6), (2.1, -6.3), (2.0, -5.6), (1.2, -5.2), (0, -5.1)], 16).solid(lambda a, c, p: TRIM if a == 2 else DEEPST, "metal")]))
out = lathe((0, 0, 0), Y, [(5, -10), (R * .5, -7.6), (R * .8, -4.2), (R * 1.03, -1.2)], 44, False)
rig.node("bowl", (0, 0, 0), lean(out.solid(lambda a, b, p: shade("#7E7390", 1 if b % 2 else .86))))

rim = [loft([[at(6 * i, r, y) for r, y in ((R - .3, -.5), (R - .3, .1), (R - .1, .3), (R + 1.2, .3), (R + 1.5, 0), (R + 1.5, -1.3), (R + .9, -1.6))] for i in range(61)], False).solid(lambda a, b, p: GOLD if b in (1, 3) else shade(PALE, 1 if a % 2 else .9))]
for i in range(20):
    a = 18 * i + 9
    if min(a, 360 - a) < 30: continue
    big = i % 2
    p = [horn([(0, .2, .5), (0, 1.6, 1.15), (0, 3.6 if big else 2.4, .9), (0, 5.6 if big else 3.6, .1)], [(.75, .5), (.62, .42), (.4, .28), .04], GOLD, 5, per=5, section=OCT, mat="metal", up=X), box((0, .25, .55), (2.1, .9, 1.5), DEEPST, .14, (.8, .8)),
         plate(rect(.5, .5, .15), (0, .32, -.2), -Z, .12, AMBER, .03, mat="glow")]
    rim.append(turn(move(p, (0, 0, R)), Y, a))
rig.node("rim", (0, 0, 0), lean(rim))

# deck: kerb at the sides, three points of the crown on each, the great lip with teeth where the dragon holds on
D, deck = 8.6, []
edge = lambda x: B.z + math.sqrt((R + 1.45) ** 2 - (x - B.x) ** 2)
for k in (-1, 1):
    deck += [box((k * (D + .3), -.06, .2), (.9, .5, 17.6), PALE, .12), box((k * (D + .5), -1.1, .2), (1.0, 1.7, 17.4), DEEPST, .1), box((k * (D + .82), -.35, .2), (.1, .2, 17.4), TRIM, .02, mat="metal")]
    for i, z in enumerate((-6.6, -2.2, 2.2, 6.6)):
        h = (2.9, 2.2, 2.2, 2.2)[i]
        deck.append(move([box((k * .1, .3, 0), (1.5, .9, 1.7), DEEPST, .14, (.8, .8)), horn([(k * .1, .5, 0), (k * .75, h * .5, 0), (k * .7, h, 0), (k * .1, h * 1.5, 0)], [(.5, .62), (.42, .5), (.26, .3), .03], GOLD, 5, per=5, section=OCT, mat="metal", up=Z), plate(rect(.5, .42, .1), (-k * .5, .36, 0), X * -k, .12, AMBER, .02, mat="glow")], (k * (D + .4), 0, z)))
xs = [-D - .7 + (2 * D + 1.4) * i / 10 for i in range(11)]
deck.append(loft([[V((x, y, edge(x) + z)) for z, y in ((-1.0, -.6), (-1.0, .2), (-.75, .36), (.1, .36), (.35, .12), (.35, -.6))] for x in xs]).solid(lambda a, b, p: GOLD if b in (1, 3) else shade(PALE, 1 if a % 2 else .9)))
for x in (-7.4, -4.6, 4.6, 7.4):
    deck.append(move([box((0, .3, 0), (1.3, .8, 1.2), DEEPST, .12, (.8, .8)), box((0, .74, 0), (.8, .16, .8), TRIM, .04, mat="metal"), plate(rect(.5, .3, .08), (0, .32, .56), Z, .12, AMBER, .02, mat="glow")], (x, 0, edge(x) - .3)))
deck += [box((0, -1.2, .4), (2 * D, 1.6, 17), DEEPST, .1), box((0, -9, 2), (9, 15, 9), ROCK, .5, (1.2, 1.2))]
rig.node("deck", (0, 0, 0), deck)

cr = []
for a in (-60, 60, 180):
    d = V((math.sin(math.radians(a)), 0, math.cos(math.radians(a)))); f = SUN + d * 4.0 + Y * -5.4
    cr.append(horn([f, f + d * .9 + Y * 2.4, SUN + d * 4.3, SUN + d * 3.6 + Y * 2.6, SUN + d * 2.4 + Y * 4.0], [(.8, .9), (.7, .8), (.55, .65), (.36, .42), .05], GOLD, 9, per=3, section=OCT, mat="metal"))
rig.node("cradle", (0, 0, 0), [cr])
rig.export(floor=False, cull=False)
