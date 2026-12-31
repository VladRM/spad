"""Level 1: the training dummy, a jolly barrel on a spring with a target for a face -> public/models/joc/dummy.glb
    /opt/homebrew/bin/blender -b -P blender/dummy.py
Game axes (x right on the screen, y up, z to the camera), see kit.py. The rest pose has the arms straight out to the sides."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

WOOD, CREAM, ORANGE = "#A9652F", C.heroCream, C.heroOrange
rig = Rig("dummy")

# base: a heavy round foot with two slippers
foot = lathe((0, 0, 0), Y, [(1.12, .02), (1.12, .24), (.8, .44), (0, .46)], 12)
rig.node("base", (0, 0, 0), [armour(foot, lambda k: ORANGE if k[1] % 2 else CREAM, lambda r, c, p: (0, c // 2) if r in (0, 1) else None, h=.05), ring((0, .47, 0), Y, .5, .14, .14)])
slipper = dome((.52, .2, 1.0), (.36, .3, .5), 8, 4, lat0=-35)
rig.pair("foot", (.52, .15, .7), armour(slipper, lambda k: CREAM if k[0] == 0 else ORANGE, lambda r, c, p: (0 if r < 1 else 1, 0), h=.04, gap=.04), parent="base")
rig.node("spring", (0, .45, 0), coil((0, .45, 0), (0, 1.0, 0), .5, .075, 3, C.steel), parent="base")

# body: barrel of wooden staves held by bronze bands, cream collar on top
barrel = lathe((0, 0, 0), Y, [(.78, .95), (1.0, 1.2), (1.08, 1.6), (1.0, 2.0), (.8, 2.25), (.45, 2.42), (0, 2.42)], 14)
rig.node("body", (0, .95, 0), [
    armour(barrel, lambda k: WOOD if k[0] == "stave" else CREAM, lambda r, c, p: ("stave", c) if 0 <= r < 4 else ("collar", c // 2) if r == 4 else None, gap=.045, h=.06, vary=.2),
    ring((0, 1.27, 0), Y, 1.02, .13, .13, n=28), ring((0, 1.97, 0), Y, .99, .13, .13, n=28),
    [bolt((1.17 * math.sin(a), y, 1.17 * math.cos(a)), (math.sin(a), 0, math.cos(a)), .06) for y in (1.27, 1.97) for a in (-1.1, -.55, .55, 1.1)],
    coil((0, 2.4, 0), (0, 2.75, 0), .26, .06, 2, C.steel)], parent="base")        # beside the spring, not on it: the spring gets squashed

# head: a drum looking at the player, painted like a target, with a button nose in the bull's eye
F = .42                                      # z of the face
drum = lathe((0, 3.15, 0), Z, [(.55, -.5), (.86, -.34), (.98, -.05), (.98, .22), (.9, F)], 14)
rig.node("head", (0, 2.6, 0), [
    armour(drum, lambda k: WOOD if k[0] < 2 else ORANGE, lambda r, c, p: (0, c // 2) if r in (-1, 0, 1) else (r, (c + r) // 2 % 7) if r < 4 else None, gap=.05, h=.05, vary=.14),
    plate(poly(28, .9), (0, 3.15, F - .1), Z, .17, ORANGE, .03), plate(poly(28, .7), (0, 3.15, F), Z, .11, CREAM, .03),
    ball((0, 3.08, F + .16), (.13, .12, .11), ORANGE, "gloss", 12),
    ring((0, 3.15, F - .02), Z, .9, .1, .14, n=28)], parent="body")
rig.pair("eye", (.3, 3.33, F + .06), eyeball((.3, 3.33, F + .06), .22, C.bronze, size=1.25), parent="head")
rig.pair("lid", (.3, 3.33, F + .06), eyelid((.3, 3.33, F + .06), .22, ORANGE), parent="head")
rig.node("smile", (0, 3.0, F + .1), arc((0, 3.06, F + .08), Z, .34, .085, 205, 335, .06, C.ink, mat="joint", seg=12), parent="head")
rig.node("oh", (0, 2.78, F + .1), [plate(poly(14, .15), (0, 2.78, F + .08), Z, .05, C.ink, .02, mat="joint"), plate(poly(14, .08), (0, 2.73, F + .1), Z, .05, "#D98A7A", .01)], parent="head")

# lamp on the hat: the training light starts here
L = V((0, 4.28, .1))
rig.node("lamp", (0, 4.2, .1), [
    cyl((0, 4.02, .1), (0, 4.24, .1), .1, C.joint, mat="joint"), ring((0, 4.08, .02), Y, .1, .18, .1),
    lathe(L, Z, [(.12, -.32), (.22, -.24), (.3, .2), (.3, .26), (.24, .26)], 10, False).solid(ORANGE), lathe(L, Z, [(0, -.32), (.12, -.32)], 10, False).solid(ORANGE),
    lathe(L, Z, [(.24, .26), (.2, .1), (0, .1)], 10, False).solid(C.joint, "joint")], parent="head")
rig.node("lens", L + Z * .2, dome(L + Z * .18, (.2, .2, .12), 10, 6).solid(C.block, "glow", True), parent="lamp")

# arms: padded mitts on hoses, pointing straight out
S, H = V((.98, 1.98, .1)), V((2.0, 1.98, .2))
rig.pair("arm", S, [ball(S, .27, C.bronze, "metal", 12), tube([S, (1.4, 1.98, .15), H], .13), [ring(S.lerp(H, t), X, .1, .1, .09, C.joint, "joint", 10) for t in (.3, .42, .54)]], parent="body")
mitt = dome((0, 0, 0), (.5, .56, .46), 10, 6).turn(Z, -90).deform(lambda p: p + H + V((.1, 0, 0)))
rig.pair("hand", (1.62, 1.98, .16), [armour(mitt, lambda k: ORANGE if k[0] < 1 else CREAM, lambda r, c, p: (0, c // 2) if r == 0 else (1, c // 2) if r < 4 else (2, 0), gap=.05, h=.05),
                                    ring((1.63, 1.98, .16), X, .2, .14, .14)], parent="arm")

# golden plates it wears; each disappears when it has been cut. The game draws the plate being cut over these places.
G = .27
rig.node("plate_0", (0, 1.62, 1.12), hexplate((0, 1.62, 1.1), Z, G + .05, thick=.1), parent="body")
rig.node("plate_1", (2.12, 2.0, .68), hexplate((2.12, 2.0, .66), Z, G, thick=.1), parent="hand_R")
rig.node("plate_2", (-2.12, 2.0, .68), hexplate((-2.12, 2.0, .66), Z, G, thick=.1), parent="hand_L")
for i, s in ((3, 1), (4, -1)):
    o = V((1.22 * s, 3.42, .12))
    rig.node("head", (0, 0, 0), [cyl((.9 * s, 3.3, 0), o - Z * .06, .13, C.joint, mat="joint"), cyl(o - Z * .14, o, .34, C.bronze, n=12, mat="metal")])
    rig.node(f"plate_{i}", o + Z * .02, hexplate(o, Z, G, thick=.1), parent="head")
rig.export()
