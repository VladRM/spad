"""The centipede that lies across the road and the thief's copper pot (src/drum/art/cast/centipede.ts, loot.ts; the thief pours 'pot' and 'lid' too) -> public/models/joc/drum/cast-centipede.glb
    /opt/homebrew/bin/blender -b -P blender/cast_centipede.py
Game axes (x right, y up, z forward), see kit.py. seg / head: origin on the ground under their middle, they walk along +z. leg: pivot at the hip, reaches out to +x and down.
feeler: pivot at its root, grows up and along +z. lamp: pivot at its foot on a back. tail: the last segment. pot: pivot in its middle, .65 across; lid: pivot at its own middle, rests at y = .25 of the pot."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

TEAL, CREAM, PLUM2, ORANGE, INK, COAL = "#1FB5A6", "#F8E9CC", "#7E45B8", "#F58A2A", "#231B30", "#3A3045"
BRASS, YELLOW, GOLD, COPPER, COPPER2, RIMC = "#E8AA48", "#F2A92E", "#FFC02C", "#D9743A", "#A84E2A", "#FFC58A"
material("hot", 0, .4)
rig, G = Rig("drum/cast-centipede"), {}


def node(name, parts):
    i = len(G)
    G[name] = o = V((i * 4.0, 8, 0))
    rig.node(name, o, move(flat(parts), o))


def mat(name, parts):
    for p in flat(parts):
        p.mat = name
    return parts


# ================================================================ one fat round segment (.60 wide and long, its belly .12 over the ground, .64 high): teal above, cream below, one gold button on each side. They overlap: one soft body, no gaps
def ballseg(k, top, y=.38):
    r = (.32 * k, .27 * k, .31 * k)
    return [dome((0, y, 0), r, 12, 5, -14, 90).solid(top, smooth=False), dome((0, y, 0), r, 12, 3, -90, -14).solid(CREAM, "paint", True)]


node("seg", [ballseg(1, TEAL), [ball((s * .312, .40, 0), (.022, .040, .040), GOLD, "metal", 8) for s in (1, -1)]])
# the tail: smaller, and ends in a stubby cone that curls up, with an orange tip; it points to -z
node("tail", [ballseg(.86, TEAL, .35), sweep([V((0, .38, -.14)), V((0, .42, -.34)), V((0, .56, -.48)), V((0, .72, -.50))], [.17, .125, .075, .045], 7, poly(8)).solid(TEAL, "paint", True), ball((0, .76, -.50), .075, ORANGE, "paint", 8)])
# one short leg to +x: comes out under the belly, bends, a big cream boot that points along +z
node("leg", [tube([(0, 0, 0), (.10, -.02, 0), (.13, -.09, 0), (.13, -.16, 0)], [.050, .046, .042, .042], YELLOW, "paint", 6, 5), ball((.14, -.185, .035), (.068, .050, .108), CREAM, "paint", 8), lathe((.13, -.15, 0), Y, [(.058, 0), (.060, .03)], 8).solid(ORANGE, "paint", True)])
# the small lantern on every second back: a brass foot, warm glass, a plum hat with a ring; .30 high
hexa = lambda y, r: [V((math.sin(PI * i / 3) * r, y, math.cos(PI * i / 3) * r)) for i in range(6)]
node("lamp", [
    lathe((0, 0, 0), Y, [(.105, 0), (.115, .025), (.085, .05)], 8, True).solid(YELLOW, "paint", True),
    mat("hot", [loft([hexa(.045, .072), hexa(.18, .092)], False).solid("#FFD98A", "hot")]),
    [tube([hexa(.045, .076)[i], hexa(.18, .096)[i]], .011, YELLOW, "paint", 3, 1) for i in range(6)],
    lathe((0, 0, 0), Y, [(.128, .175), (.130, .20), (.060, .245), (0, .255)], 8, True).solid(PLUM2, "paint", True),
    ring((0, .285, 0), Z, .040, .016, .018, YELLOW, "paint", 10, .004),
])
# ================================================================ the head: one big teal ball with a cream face, two large dark eyes, an open smile, orange ears; .76 wide
at = lambda x, y, k=1: V((x, .46 + y, .34 * math.sqrt(max(0, 1 - (x / .38) ** 2 - (y / .35) ** 2)) * k))   # a point on its front
eyes = []
for s in (1, -1):
    o = at(s * .140, .05)
    eyes += [ball(o, (.066, .094, .046), INK, "joint", 12), ball(o + V((s * -.02, .045, .043)), (.030, .034, .014), "#FFFFFF", "glow", 8), ball(o + V((s * .028, -.045, .040)), .014, "#FFFFFF", "glow", 6)]
node("head", [
    dome((0, .46, 0), (.38, .35, .34), 14, 9).solid(TEAL, smooth=False),
    dome((0, .445, .055), (.320, .285, .312), 14, 8).solid(CREAM, "paint", True),
    eyes,
    ball(at(0, -.125, 1.06), (.056, .040, .030), INK, "joint", 10), ball(at(0, -.15, 1.10) + V((0, 0, .012)), (.036, .020, .016), "#F0627E", "paint", 8),
    [ball(at(s * .235, -.075, 1.06), (.042, .030, .022), "#FF9FA8", "paint", 8) for s in (1, -1)],
    [ball((s * .37, .43, -.03), (.055, .095, .095), ORANGE, "paint", 10) for s in (1, -1)],
])
node("feeler", [tube([(0, 0, 0), (0, .12, .0), (0, .23, .03), (0, .31, .08)], [.034, .030, .026, .024], YELLOW, "paint", 6, 6), mat("hot", [ball((0, .35, .09), .072, "#FFE9A0", "hot", 10)])])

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
