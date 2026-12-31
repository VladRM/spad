"""The Mosquito, first guard of the scorpion (src/garzi): spindly insect robot with a needle nose, a goggle helmet and a very long lance
-> public/models/joc/garzi/lance.glb
    /opt/homebrew/bin/blender -b -P blender/garzi_lance.py
Game axes (x right, y up, he looks along +z), see kit.py. Every node is authored around its own pivot, far from the others; src/garzi/art/lance.ts
melts all of them into ONE skinned mesh with a bone per node, so any number of nodes costs one draw call. Pairs (legs, arms, wings, pads) are authored
once, for the side x > 0, and mirrored in code. Limbs hang from their pivot along -y, the lance runs along +z from the hand.
Material names tell the shader what a face is: paint joint metal glow gloss, and here cloth (what is under the armour), hot (gold in danger), wing."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GREEN, DEEP, CREAM, SAND, INK, STEEL, LIME = "#14804C", "#0B4C35", "#EBD8B2", "#CDB68C", "#22232B", "#7E8494", "#CDF23C"
NAVY, LINEN, LILAC = "#31408F", "#FBF3E2", "#C77BD8"
material("cloth", 0, .95), material("hot", 0, .4), material("wing", 0, .2, 0, .4)
rig = Rig("garzi/lance")
G = {}


def node(name, pivot, parts):
    """authored around the origin, put aside so that nodes do not darken each other"""
    i = len(G)
    G[name] = o = V((i % 6 * 5.0, 6 + i // 6 * 5.0, 0))
    rig.node(name, o, move(flat(parts), o))


def hot(parts):
    for p in flat(parts):
        p.mat = "hot"
    return parts


def cloth(parts):
    for p in flat(parts):
        p.mat = "cloth"
    return parts


def lamp(o, n, w, h, up=None):
    return strip(o, n, w, h, LIME, up, .025, .02, INK)


# ================================================================ trunk
# hips: a dark ball with belt; under the armour a pair of dotted boxer shorts
node("hips", None, [
    ball((0, 0, 0), (.17, .15, .15), INK), ring((0, .1, 0), Y, .13, .06, .07, C.bronze, n=14), joint((0, -.03, 0), X, .09, .38, cap=False),
    cyl((0, .1, 0), (0, .3, 0), .065, INK, n=8, mat="joint"), [ring((0, .15 + i * .06, 0), Y, .055, .03, .03, STEEL, n=10) for i in range(3)]])
DOTS = [(-.13, .0, .5), (.1, .05, .5), (.0, -.09, .5), (.21, -.06, .3), (-.24, -.1, .3), (.15, -.16, .5), (-.12, -.18, .5), (.05, .02, -.5), (-.15, -.08, -.5), (.18, -.12, -.5)]
short = lambda x: lathe((x, -.27, 0), Y, [(.155, 0), (.165, .02), (.15, .14), (.12, .3)], 12)
node("shorts", None, cloth([
    dome((0, -.02, 0), (.25, .16, .2), 14, 6).solid(LINEN, smooth=True), both([short(.13).solid(LINEN, smooth=True), ring((.13, -.262, 0), Y, .14, .03, .035, LILAC, n=12)]),
    ring((0, .09, 0), Y, .185, .035, .05, LILAC, n=16),
    [bolt(V((x, y, z * .36 + (.02 if z > 0 else -.02))), (x * .6, 0, z), .034, LILAC) for x, y, z in DOTS]]))
node("skirt", None, [
    dome((0, 0, 0), (.27, .2, .24), 12, 5, lat0=-62, lat1=48).plates(lambda k: GREEN if k[1] % 3 else CREAM, lambda r, c, p: (0, (c + 1) // 2 % 6), h=.03, gap=.02, bevel=.015, sink=.05),
    both([box((.3, -.1, .02), (.07, .3, .26), GREEN, .025, (1, .7), rot=(Z, 12))]), plate(rect(.2, .24, .05), (0, -.1, .245), (0, -.12, 1), .05, CREAM, .02), lamp((0, -.06, .3), (0, -.12, 1), .1, .045)])
# abdomen: hangs behind the hips (along -z from the pivot); without its shells it is a bare spring with a bulb
AB = [(0, 0, 0), (0, .0, -.2), (0, -.07, -.5), (0, -.2, -.85), (0, -.36, -1.1)]
node("tail", None, [
    ball((0, 0, 0), .09, INK), coil((0, 0, -.03), (0, -.05, -.5), [.09, .13], .02, 5, STEEL, n=5, per=9), coil((0, -.05, -.5), (0, -.22, -.86), [.13, .06], .02, 4, STEEL, n=5, per=9),
    ball((0, -.25, -.93), .075, LIME, "glow", 10), ring((0, -.22, -.87), (0, -.35, -.9), .05, .03, .05, C.bronze, n=10)])
belly = sweep(AB, [.1, .2, .23, .15, .012], 8, poly(10), Y, 1)
node("shell", None, [belly.plates(lambda k: [GREEN, CREAM, GREEN, DEEP][k], lambda r, c, p: min(3, max(0, r) // 2), h=.03, gap=.025, bevel=.018, sink=.05), belly.grow(-.02).solid(INK, "joint")])
# chest, pivot at the waist: under the armour a sailor's striped shirt
rib = dome((0, .3, 0), (.25, .27, .2), 14, 9)
node("chest", None, [
    cloth(rib.solid(lambda r, c, p: NAVY if r % 2 else LINEN)), ball((0, .02, 0), (.12, .08, .11), INK), cyl((0, .5, 0), (0, .68, .02), .06, INK, n=10, mat="joint"), ring((0, .55, .0), Y, .085, .04, .05, C.bronze, n=14),
    both([joint((.27, .43, 0), X, .085, .14, cap=False), cloth(lathe((.2, .42, 0), X, [(.12, 0), (.125, .06), (.105, .07)], 10).solid(LINEN)), cyl((.12, .42, -.15), (.13, .5, -.24), .05, STEEL, n=8)])])
bust = dome((0, .31, 0), (.3, .29, .25), 12, 6)
node("breast", None, [
    bust.plates(lambda k: CREAM if k == "neck" else DEEP if k == "low" else GREEN, lambda r, c, p: None if r == 5 else "neck" if r == 4 else "low" if r == 0 else (min(1, (r - 1) // 2), (c + 1) // 2 % 6), h=.04, gap=.022, bevel=.02, sink=.05),
    lamp((0, .3, .285), Z, .17, .06), both([lamp((.135, .19, .262), (.42, -.2, 1), .1, .045, (.3, 1, 0)), bolt((.17, .42, .2), (.5, .4, 1), .026)]),
    plate([(-.13, 0), (.13, 0), (.07, .3), (-.07, .3)], (0, .18, -.25), (0, .1, -1), .06, CREAM, .02)])
# ================================================================ head, pivot at the neck; the eye is drawn in code on a ball of radius .385 around (0, .4, .03)
E = V((0, .4, .03))
node("head", None, [
    ball((0, .02, 0), .09, INK), dome(E, (.36, .37, .36), 16, 9).solid(lambda r, c, p: INK if r < 5 else CREAM, "paint", True),
    # goggles: a dark rim all round the eye and a strap
    Part(*(lambda rows: ([p for r in rows for p in r], [(i * 24 + j, i * 24 + (j + 1) % 24, (i + 1) % 4 * 24 + (j + 1) % 24, (i + 1) % 4 * 24 + j) for i in range(4) for j in range(24)]))(
        [[E + (lambda a, b: V((math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b))))(math.cos(t) * w, math.sin(t) * h - .06) * r for t in (2 * PI * j / 24 for j in range(24))] for w, h, r in ((1.08, .50, .39), (1.1, .52, .435), (1.2, .62, .435), (1.22, .64, .36))]), INK, "paint", smooth=False),
    ring(E, Y, .355, .02, .1, INK, "paint", 18), both([cyl(E + V((.33, -.03, 0)), E + V((.43, -.03, 0)), .13, CREAM, .11, n=12, bevel=.02), cyl(E + V((.42, -.03, 0)), E + V((.45, -.03, 0)), .07, LIME, n=10, mat="glow", bevel=.01)]),
    # chin
    dome(E + V((0, -.2, .09)), (.2, .16, .24), 10, 5).solid(INK)])
helmet = dome(E, (.42, .43, .42), 16, 9)
node("helmet", None, [
    helmet.plates(lambda k: CREAM if k in ("mid", "chin") else GREEN if k[0] != "rim" else DEEP,
                  lambda r, c, p: (None if r < 2 or (p.z > E.z + .1 and p.y < E.y + .19) or abs(p.x) > .385 else "mid" if abs(p.x) < .13 and p.y > E.y + .1 else ("rim" if r < 4 else "top", p.x > 0, p.z > 0)), h=.035, gap=.022, bevel=.02, sink=.06),
    helmet.grow(-.015).solid(INK, "joint", True, lambda r, c, p: r >= 2 and not (p.z > E.z + .1 and p.y < E.y + .19)),
    # brow: a heavy visor edge over the eye
    sweep([E + V((math.sin(a) * .435, .165 - abs(math.sin(a)) * .02, math.cos(a) * .435)) for a in (-1.25, -.85, -.4, 0, .4, .85, 1.25)], [(.035, .035), (.05, .05), (.055, .055), (.05, .05), (.035, .035)], 12, OCT, Y, 1).solid(CREAM),
    both([ring(E + V((.41, -.03, 0)), X, .115, .045, .07, C.bronze, n=14), bolt(E + V((.23, .26, .245)), (.6, .7, .7), .03)])])
# what the helmet hid: three hairs on springs
node("hair", None, [[tube([(x, .74, 0), (x * 1.8, .86, .02), (x * 3.2 + .04, .97, .0), (x * 3.4 + .1, .95, .04)], [.014, .012, .008, .004], INK, "paint", 5, 8)] for x in (-.05, 0, .05)])
# nose, pivot between the eyes and the chin, a needle along +z
node("nose", None, [
    cyl((0, 0, -.05), (0, 0, .05), .1, C.bronze, .09, n=12, mat="metal", bevel=.02), lathe((0, 0, .04), Z, [(.088, 0), (.07, .1), (.052, .3), (.03, .62), (0, 1.0)], 9).solid(lambda r, c, p: SAND if r % 2 else CREAM, "paint", False),
    [ring((0, 0, z), Z, r, .014, .035, C.bronze, n=10) for z, r in ((.14, .064), (.34, .048))]])
# antenna: one piece along +y, .19 long, drawn five times; the last one is the lamp
node("feeler", None, [cyl((0, 0, 0), (0, .19, 0), .026, C.bronze, .022, n=6, bevel=.008), ball((0, 0, 0), .031, INK, n=6)])
node("bulb", None, [ball((0, 0, 0), .031, INK, n=6), cyl((0, .0, 0), (0, .21, 0), .03, LIME, .042, n=8, mat="glow", bevel=.02)])
# ================================================================ limbs
node("thigh", None, [
    ball((0, 0, 0), .095, INK), sweep([(0, -.04, 0), (0, -.8, 0)], [.05, .045], 1, OCT, Z, 0).solid(CREAM),
    limb((0, -.1, 0), (0, -.42, 0), (.088, .095), (.068, .072), GREEN, 1, up=Z, h=.03, gap=.02, bevel=.02), ring((0, -.46, 0), Y, .05, .025, .04, C.bronze, n=10)])
node("shin", None, [
    joint((0, 0, 0), X, .085, .2), sweep([(0, 0, 0), (0, -.8, 0)], [.045, .05], 1, OCT, Z, 0).solid(CREAM),
    limb((0, .06, .045), (0, -.48, .02), (.112, .11), (.06, .06), GREEN, 1, up=Z, h=.03, gap=.02, bevel=.025), dome((0, .05, .05), (.105, .1, .115), 10, 5).solid(CREAM, smooth=True), ring((0, -.72, 0), Y, .05, .03, .06, C.bronze, n=10)])
node("foot", None, [
    joint((0, 0, 0), X, .07, .18), box((0, -.075, .1), (.24, .13, .44), GREEN, .03, (.62, .5)), box((0, -.095, .29), (.2, .09, .15), CREAM, .025, (.8, .6)), box((0, -.128, .1), (.27, .03, .5), INK, .01), lamp((0, -.015, .2), (0, 1, .55), .1, .045)])
node("upper", None, [ball((0, 0, 0), .075, INK), sweep([(0, -.03, 0), (0, -.58, 0)], [.043, .04], 1, OCT, Z, 0).solid(CREAM), ring((0, -.13, 0), Y, .04, .025, .04, C.bronze, n=10), ring((0, -.5, 0), Y, .04, .025, .04, C.bronze, n=10)])
node("pad", None, [dome((.03, .0, 0), (.17, .16, .17), 10, 5, lat0=-22).plates(lambda k: GREEN if k else CREAM, lambda r, c, p: min(1, r), h=.03, gap=.02, bevel=.018, sink=.06), dome((.03, .0, 0), (.155, .145, .155), 10, 4, lat0=-22).solid(INK, "joint")])
node("fore", None, [
    joint((0, 0, 0), X, .068, .16), limb((0, -.06, 0), (0, -.43, 0), (.075, .08), (.125, .13), GREEN, 1, up=Z, h=.03, gap=.02, bevel=.025), ring((0, -.45, 0), Y, .1, .05, .06, CREAM, "paint", 12), cyl((0, -.4, 0), (0, -.56, 0), .05, INK, n=8, mat="joint")])
# hand: the grip runs along z, the palm is at -y of the shaft
node("hand", None, [box((0, -.07, 0), (.17, .1, .2), CREAM, .03), ball((0, -.1, 0), .06, INK, n=8), box((-.1, -.01, .05), (.06, .13, .075), CREAM, .02)])
node("finger", None, [[box((.02, .06, z), (.13, .1, .058), CREAM, .02), box((.09, .0, z), (.06, .12, .058), CREAM, .02)] for z in (-.068, 0, .068)])
# ================================================================ lance: the hand at 0, the point at z = 2.1, the butt at -1.6
body = lathe((0, 0, .2), Z, [(.0, 0), (.2, .0), (.195, .3), (.17, .62), (.145, .95), (.0, .96)], 10)
node("lance", None, [
    cyl((0, 0, -1.5), (0, 0, .2), .042, "#6B4A34", n=8, bevel=.01), [ring((0, 0, z), Z, .038, .026, .06, C.bronze, n=10) for z in (-1.42, -1.1, -.5, -.2)], ball((0, 0, -1.55), .085, C.gold if False else C.bronze, "metal", 10),
    # the guard for the hand: a bell with a burning ring, a full moon when he points at you
    lathe((0, 0, .1), Z, [(.07, 0), (.36, .1), (.41, .13), (.41, .2), (.38, .22), (.0, .22)], 18).solid(lambda r, c, p: DEEP if r in (0, 1) else C.bronze, "paint", False),
    hot([ring((0, 0, .325), Z, .235, .125, .03, C.gold, n=20)]), 
    body.solid(lambda r, c, p: GREEN if (r == 2) else CREAM), ring((0, 0, .52), Z, .185, .03, .06, C.bronze, n=12), ring((0, 0, 1.17), Z, .13, .055, .1, C.bronze, n=12),
    hot([lathe((0, 0, 1.2), Z, [(.0, 0), (.145, .02), (.115, .32), (0, .9)], 8).solid(C.gold)])])
# ================================================================ wing (x > 0), pivot at the root, flat, facing +z, growing along +y and a little outwards
def blade(l, w, bend, n=11):
    a = [(math.sin(PI * i / n) ** .75 * w * (.55 + .75 * i / n), l * i / n) for i in range(n + 1)]
    b = [(-math.sin(PI * i / n) ** .8 * w * .55, l * i / n) for i in range(n, -1, -1)]
    return [(x + bend * (y / l) ** 2, y) for x, y in a + b[1:-1]]


def vein(pts, r=.011):
    return tube([(x, y, 0) for x, y in pts], [r, r * .5], "#8C8F84", "paint", 4, 5)


def leaf(l, w, bend, turned):
    o = blade(l, w, bend)
    m = Part([(x, y, 0) for x, y in o] + [(bend * .25, l * .5, 0)], [(i, (i + 1) % len(o), len(o)) for i in range(len(o))], ["#F4F8E4"] * len(o), "wing", orient=False)
    rim = sweep([(x, y, 0) for x, y in o + o[:1]], [.013, .013], 24, poly(4), Z, 0, False).solid("#B9BDA6")
    return turn([m, rim, vein([(0, 0), (bend * .3, l * .5), (bend * .9, l * .93)]), vein([(0, .1), (w * .45, l * .5), (w * .5 + bend * .4, l * .75)]), vein([(0, .15), (-w * .3, l * .45), (-w * .2 + bend * .5, l * .78)])], Z, turned)


node("wing", None, [leaf(1.35, .3, .1, -8), leaf(.95, .22, .06, -52), ball((0, 0, 0), .05, INK, n=8)])
rig.export(ao=.5, floor=False)
