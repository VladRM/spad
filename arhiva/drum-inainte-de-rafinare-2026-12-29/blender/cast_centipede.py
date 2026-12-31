"""The centipede that lies across the road and the thief's copper pot (src/drum/art/cast/centipede.ts, loot.ts; the thief pours 'pot' and 'lid' too) -> public/models/joc/drum/cast-centipede.glb
    /opt/homebrew/bin/blender -b -P blender/cast_centipede.py
Game axes (x right, y up, z forward), see kit.py. seg / head: origin on the ground under their middle, they walk along +z. leg: pivot at the hip, reaches out to +x and down.
feeler: pivot at its root, grows up and along +z. lamp: pivot at its foot on a back. pot: pivot in its middle, .65 across; lid: pivot at its own middle, rests at y = .25 of the pot."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

TEAL, TEAL2, CREAM, PLUM, INK, COAL = "#1FA88E", "#116A5E", "#F6E7C4", "#B4509C", "#231B30", "#3A3045"
BRONZE, BRASS, GOLD, COPPER, COPPER2, RIMC, CHINA = "#B0702E", "#E8AA48", "#FFC02C", "#D9743A", "#A84E2A", "#FFC58A", "#B9A0FF"
for n, m, r in (("hot", 0, .4), ("live", 0, .3)):
    material(n, m, r)
rig, G = Rig("drum/cast-centipede"), {}


def node(name, parts):
    i = len(G)
    G[name] = o = V((i * 4.0, 8, 0))
    rig.node(name, o, move(flat(parts), o))


def mat(name, parts):
    for p in flat(parts):
        p.mat = name
    return parts


# ================================================================ one round segment, .56 across: a high teal back with a cream saddle rim, a pale belly, a brass joint to the next one
back = dome((0, .29, 0), (.29, .22, .26), 10, 4, 0, 90)
node("seg", [
    back.solid(lambda r, c, p: TEAL if r < 3 else TEAL2, smooth=True),
    lathe((0, 0, 0), Y, [(.26, .24), (.315, .265), (.315, .305), (.285, .325)], 10, False).solid(CREAM, "paint", True),
    lathe((0, 0, 0), Y, [(.10, .09), (.22, .14), (.27, .24)], 10, False).solid(PLUM, "paint", True),
    [bolt((s * .225, .41, 0), (s * .75, .66, 0), .032, BRASS) for s in (1, -1)],
    cyl((0, .27, -.29), (0, .27, -.20), .13, BRONZE, n=8, bevel=.02, mat="metal"),
])
# one little leg to +x: thigh up and out, shin down, a round brass shoe
node("leg", [tube([(0, 0, 0), (.13, .03, 0), (.20, -.08, 0), (.22, -.19, 0)], [.040, .036, .030, .028], BRASS, "metal", 5, 4), ball((.235, -.205, .015), (.058, .040, .070), CREAM, "paint", 6)])
# the stolen street lamp on a back: a stub, a six-sided glass with the captive light, a teal cap with a brass knob; .38 high
hexa = lambda y, r: [V((math.sin(PI * i / 3) * r, y, math.cos(PI * i / 3) * r)) for i in range(6)]
node("lamp", [
    lathe((0, 0, 0), Y, [(.070, 0), (.045, .025), (.038, .055), (.092, .07)], 6, False).solid(BRASS, "metal"),
    mat("live", [loft([hexa(.07, .085), hexa(.27, .135)], False).solid(CHINA, "live")]),
    [tube([hexa(.07, .09)[i], hexa(.27, .14)[i]], .014, COAL, "joint", 3, 1) for i in range(0, 6, 2)],
    lathe((0, 0, 0), Y, [(.165, .265), (.170, .29), (.060, .335), (.025, .345)], 6, False).solid(COAL, "metal"),
    ball((0, .355, 0), .030, GOLD, "metal", 6),
])
# ================================================================ the head: a big teal ball, two huge eyes, a smiling mouth with one tooth, pink cheeks; .66 wide
eyes = []
for s in (1, -1):
    o = V((s * .145, .485, .23))
    d = V((s * .12, .06, 1)).normalized()
    eyes += [ball(o, (.135, .15, .11), "#FFFFFF", "paint", 10), ball(o + d * .098, (.062, .075, .030), INK, "joint", 8), ball(o + d * .124 + V((s * -.018, .028, 0)), .017, "#FFFFFF", "glow", 6),
             sweep([o + V((-.13, .135, .04)), o + V((0, .185, .09)), o + V((.13, .135, .04))], [.022, .030, .022], 4, poly(5)).solid(PLUM, smooth=True)]
node("head", [
    dome((0, .37, 0), (.33, .29, .30), 12, 7).solid(lambda r, c, p: TEAL if p.y > .25 else CREAM, smooth=True),
    lathe((0, 0, 0), Y, [(.30, .22), (.345, .245), (.33, .285)], 12, False).solid(BRASS, "metal", True),
    eyes,
    sweep([V((-.13, .245, .285)), V((0, .195, .325)), V((.13, .245, .285))], [.014, .026, .014], 6, poly(5)).solid(INK, "joint", True),
    box((.035, .212, .325), (.05, .055, .02), "#FFFFFF", .012),
    [ball((s * .25, .29, .19), (.055, .040, .030), "#F27FA8", "paint", 8) for s in (1, -1)],
    cyl((0, .27, -.34), (0, .27, -.24), .13, BRONZE, n=8, bevel=.02, mat="metal"),
])
node("feeler", [tube([(0, 0, 0), (0, .12, .02), (0, .20, .11), (0, .20, .22)], [.030, .024, .020, .018], BRASS, "metal", 5, 6), ball((0, .19, .245), .058, GOLD, "metal", 8)])

# ================================================================ the copper pot: fat belly, a bright rim, two ears with a bail, a short spout; the lid with its knob apart
pot = lathe((0, 0, 0), Y, [(0, -.285), (.17, -.28), (.27, -.21), (.325, -.075), (.315, .06), (.25, .155), (.225, .185)], 16, False)
node("pot", [
    pot.solid(lambda r, c, p: COPPER2 if r < 1 else COPPER, "metal", True),
    lathe((0, 0, 0), Y, [(.22, .17), (.285, .19), (.29, .235), (.25, .25), (.21, .235)], 16, False).solid(RIMC, "metal", True),
    mat("hot", [ring((0, -.07, 0), Y, .318, .022, .040, GOLD, "hot", 16, .008)]),
    ring((0, -.205, 0), Y, .262, .022, .035, RIMC, "metal", 16, .008),
    lathe((0, 0, 0), Y, [(0, .20), (.215, .215)], 14, False).solid(INK, "joint"),
    [bolt((s * .30, .07, 0), (s, .15, 0), .050, BRASS) for s in (1, -1)],
    tube([(.30, .07, 0), (.39, .20, 0), (.30, .40, 0), (0, .48, 0), (-.30, .40, 0), (-.39, .20, 0), (-.30, .07, 0)], .030, COAL, "joint", 6, 14),
    tube([(-.07, .47, 0), (.07, .47, 0)], .048, "#8A4E38", "paint", 7, 2),
    sweep([V((0, -.06, .26)), V((0, .02, .37)), V((0, .15, .43))], [.085, .062, .045], 5, poly(8)).solid(COPPER, "metal", True),
])
node("lid", [
    lathe((0, 0, 0), Y, [(.255, -.02), (.26, .008), (.17, .065), (.06, .085), (0, .088)], 16, False).solid(lambda r, c, p: RIMC if r < 1 else COPPER, "metal", True),
    lathe((0, 0, 0), Y, [(.045, .08), (.028, .105), (.065, .135), (.045, .17), (0, .175)], 8, False).solid(BRASS, "metal", True),
])
rig.export(ao=.28, floor=False)
print({k: sum(len(q) - 2 for p in n[2] for q in p.f) for k, n in rig.nodes.items()})
