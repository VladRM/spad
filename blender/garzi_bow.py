"""The Cricket of "Garzile Scorpionului": a vain violinist whose violin is a bow -> public/models/joc/garzi/bow.glb
    /opt/homebrew/bin/blender -b -P blender/garzi_bow.py
Game axes (x right on the screen, y up, he looks along +z), see kit.py. Every node is authored around (0, 0, 0) of its own and stands on a shelf of
its own, so nothing darkens what it will uncover later; src/garzi/art/bow.ts puts them together, makes ONE skinned mesh of them and lays them every frame.
Limbs hang down along -y from their pivot; antennae stand up along +y. The bow: arrow through its origin along +z, scroll up, string behind it (-z)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

VIO, DEEP, LILAC, CREAM, INK, BRASS = "#8A5BEA", "#5836AE", "#BBA0FF", "#FFF0D2", "#211D30", "#C9893C"
WOOD, HONEY, BURNT, EBONY, PINK, SHIRT = "#C85E14", "#F0922E", "#6E2A0C", "#231713", "#FF5FB4", "#FFFBF0"
rig, shelf = Rig("garzi/bow"), [0]


def one(parts, keep=("glow", "gloss")):
    """bronze stays metal, dark stays joint: the code turns the material into a number of the corner"""
    return flat(parts)


def node(name, parts, pair=False):
    """authored around the origin; pair: as x > 0, and its mirror image"""
    for s, m in (("_R", False), ("_L", True)) if pair else (("", False),):
        shelf[0] += 1
        at = V((shelf[0] * 6, 20, 0))
        rig.node(name + s, at, move(mirror(parts) if m else parts, at))


def slab(half, z0, z1, col, bevel=.02, mat="paint"):
    """symmetric plate from the right half of an outline (bottom to top), between two depths, chamfered on both sides"""
    out = [q for q in half] + [(-x, y) for x, y in reversed(half) if x > 1e-6]
    return plate(out, (0, 0, z0), Z, z1 - z0, col, bevel, mat=mat, back=True)


# ================================================================ body
# hips: polka-dot shorts, a dark waist
sh = lathe((0, 0, 0), Y, [(.2, -.2), (.27, -.12), (.26, .02), (.19, .12)], 12).deform(lambda p: V((p.x * 1.12, p.y, p.z * .82)))
dots = [((.0, -.06), 1), ((.13, .03), 1), ((-.13, .03), 1), ((.17, -.11), 1), ((-.17, -.11), 1), ((.0, .07), .8)]
node("pelvis", [sh.solid(SHIRT, smooth=True), ball((0, .16, 0), (.13, .12, .12), INK),
                [plate(poly(8, .04 * k), (x, y, .2), (x * 1.6, 0, 1), .03, PINK, .006) for (x, y), k in dots],
                ring((0, .11, 0), Y, .17, .05, .06, PINK, "paint", 14),
                both([ball((.23, -.06, 0), .115, INK), ring((.28, -.06, 0), X, .07, .05, .06, BRASS, n=12)])])
# the violet skirt over them: comes off
front = [(-.07, -.3), (0, -.36), (.07, -.3), (.12, -.02), (.1, .1), (-.1, .1), (-.12, -.02)]
node("plate1", [both([plate([(-.13, -.2), (.03, -.27), (.13, -.12), (.14, .1), (-.11, .12)], (.2, 0, .19), (.62, .1, 1), .06, VIO, .025),
                      plate([(-.13, -.24), (.1, -.24), (.14, .1), (-.14, .1)], (.31, .02, -.02), (1, .15, -.1), .05, DEEP, .025)]),
                plate(front, (0, 0, .25), (0, .06, 1), .07, CREAM, .03), plate(poly(6, .055, 30), (0, -.02, .31), (0, .06, 1), .03, BRASS, .012, mat="metal"),
                plate([(-.2, -.1), (.2, -.1), (.22, .12), (-.22, .12)], (0, 0, -.22), (0, .1, -1), .05, DEEP, .02)])

# chest: a dress shirt with frills and a bow tie, violet back with a high collar, a dark neck
trunk = lambda k=1, f=1: loft([[V((x * w * k, y, z * d * k * (f if z > 0 else 1))) for x, z in ((.35, 1), (1, .45), (1, -.5), (.45, -1), (-.45, -1), (-1, -.5), (-1, .45), (-.35, 1))]
                              for y, w, d in ((.02, .13, .11), (.16, .17, .15), (.34, .27, .2), (.5, .33, .21), (.6, .24, .17), (.66, .12, .11))])
t = trunk()
bow_tie = [plate([(.02, -.035), (.2, -.1), (.22, 0), (.2, .1), (.02, .035)], (0, .61, .22), (0, .1, 1), .07, PINK, .02), plate([(-.02, .035), (-.2, .1), (-.22, 0), (-.2, -.1), (-.02, -.035)], (0, .61, .22), (0, .1, 1), .07, PINK, .02),
           box((0, .61, .27), (.09, .1, .08), shade(PINK, .7), .02)]
node("chest", [t.solid(lambda r, c, p: SHIRT if p.z > .02 else DEEP), t.grow(-.02).solid(INK, "joint"),
               [plate([(-.1 + .012 * i, -.028), (.1 - .012 * i, -.028), (.12 - .012 * i, .02), (.05, .035), (0, .018), (-.05, .035), (-.12 + .012 * i, .02)], (0, .5 - i * .085, .205 - i * .022), (0, .3, 1), .05, SHIRT if i % 2 else "#E9DDF8", .015) for i in range(5)],
               bow_tie, [bolt((0, .46 - i * .13, .27 - i * .03), Z, .022, INK, "joint") for i in range(3)],
               cyl((0, .62, 0), (0, .8, 0), .085, INK, n=10, mat="joint"), ring((0, .7, 0), Y, .08, .035, .04, BRASS, n=12), ball((0, 0, 0), (.12, .1, .11), INK),
               both([ball((.35, .5, 0), .125, INK), plate([(0, -.1), (.17, -.06), (.24, .2), (.02, .13)], (.05, .66, -.16), (.5, .1, -1), .045, VIO, .015, back=True),
                     plate([(-.15, -.16), (.13, -.1), (.15, .14), (-.13, .2)], (.17, .42, -.2), (.35, .15, -1), .05, VIO, .02)])])
# breast plate: two violet wings, cream lapels, a brass treble curl
node("plate2", [both([plate([(-.15, -.24), (.02, -.2), (.17, .02), (.15, .15), (-.06, .17), (-.17, .06)], (.17, .43, .24), (.52, .12, 1), .075, VIO, .03),
                      plate([(-.045, -.21), (.03, -.13), (.06, .13), (-.02, .2), (-.06, .02)], (.075, .44, .3), (.2, .1, 1), .06, CREAM, .02),
                      plate([(-.12, -.07), (.1, -.09), (.12, .06), (-.08, .1)], (.24, .62, .1), (.6, 1, .5), .05, LILAC, .02)]),
                plate(poly(6, .085, 30), (0, .36, .33), (0, .05, 1), .06, BRASS, .02, mat="metal"), plate(poly(6, .045, 30), (0, .36, .385), (0, .05, 1), .02, "#FFD9F6", .006, mat="glow")])

# ================================================================ head (pivot at the neck): cream face that ends in a chin, dark visor, a powdered wig, a helmet over it
face = loft([[V((x * w, y, z * d + o)) for x, z in ((.32, 1), (.85, .72), (1, 0), (.7, -.8), (-.7, -.8), (-1, 0), (-.85, .72), (-.32, 1))]
             for y, w, d, o in ((-.02, .06, .08, .17), (.05, .16, .17, .08), (.17, .29, .27, .01), (.3, .345, .3, 0), (.46, .34, .3, -.01), (.56, .25, .22, -.02), (.61, .1, .1, -.03))])
VIS = [(-.02 + .335 * math.sin(a), .315 * math.cos(a) + .012) for a in ()]
rim = lambda k, dz: [(x * k, y) for x, y in ((0, .19), (.18, .185), (.31, .22), (.335, .3), (.32, .4), (.2, .43), (0, .435))]
node("head", [face.solid(lambda r, c, p: CREAM if p.z > -.05 else DEEP), face.grow(-.02).solid(INK, "joint"),
              both([plate([(-.12, -.12), (.05, -.08), (.12, .06), (.08, .1), (-.12, .03)], (.18, .15, .235), (.62, -.32, 1), .035, CREAM, .015),
                    cyl((.33, .29, 0), (.41, .29, 0), .115, BRASS, .09, n=12, mat="metal"), cyl((.4, .29, 0), (.44, .29, 0), .065, "#FFB6EC", n=10, mat="glow", bevel=.01),
                    ball((.13, .6, .05), .05, INK)]),
              plate([(-.05, -.012), (.05, -.012), (.035, .012), (-.035, .012)], (0, .085, .265), (0, -.35, 1), .02, INK, .004, mat="joint")])
wig = [[lathe(V((x, y, z)) - X * l, X, [(r * .5, 0), (r, .03), (r, 2 * l - .03), (r * .5, 2 * l)], 10).solid(c, smooth=True), both(ball((x + l, y, z), (.012, r * .4, r * .4), "#CDBBEA", "paint", 8)) if x == 0 else []] for x, y, z, r, l, c in
       ((0, .66, .13, .11, .15, SHIRT), (0, .74, -.06, .12, .16, "#EFE6FF"), (0, .64, -.24, .12, .16, SHIRT), (.25, .6, .06, .1, .08, "#EFE6FF"), (-.25, .6, .06, .1, .08, "#EFE6FF"), (.27, .58, -.14, .1, .08, SHIRT), (-.27, .58, -.14, .1, .08, SHIRT),
        (.4, .46, -.06, .105, .07, SHIRT), (-.4, .46, -.06, .105, .07, SHIRT), (.41, .27, -.1, .1, .07, "#EFE6FF"), (-.41, .27, -.1, .1, .07, "#EFE6FF"), (0, .44, -.33, .12, .14, "#EFE6FF"), (0, .22, -.33, .11, .12, SHIRT))]
node("wig", [wig, dome((0, .47, -.03), (.3, .2, .27), 10, 4, lat0=-20).solid(SHIRT), plate([(.0, -.03), (.09, -.06), (.09, .06), (0, .03), (-.09, .06), (-.09, -.06)], (0, .33, -.45), (0, 0, -1), .05, PINK, .012)])
cap = dome((0, .42, -.03), (.4, .33, .37), 12, 5, lat0=-6).deform(lambda p: V((p.x * (1 + .12 * max(0, p.y - .45)), p.y + .06 * max(0, -p.z), p.z)))
brow = [(-.4, .0), (-.2, -.075), (0, -.12), (.2, -.075), (.4, .0), (.34, .12), (.16, .1), (0, .13), (-.16, .1), (-.34, .12)]
node("plate0", [cap.plates(lambda k: DEEP if k == "low" else LILAC if k == "mid" else VIO, lambda r, c, p: ("s", p.x > 0) if p.z > -.12 else "low", h=.05, gap=.03, bevel=.03),
                cap.grow(-.015).solid(INK, "joint"),
                sweep([(-.4, .47, .13), (-.24, .435, .33), (0, .405, .41), (.24, .435, .33), (.4, .47, .13)], [(.03, .045), (.045, .065), (.05, .075), (.045, .065), (.03, .045)], 8, OCT, Y, 1).solid(CREAM),
                horn([(0, .5, .36), (0, .7, .24), (0, .83, -.05), (0, .86, -.36), (0, .8, -.66)], [(.05, .04), (.075, .06), (.08, .1), (.055, .09), (.01, .02)], LILAC, 10, OCT, per=10, h=.02),
                both([horn([(.36, .46, -.06), (.44, .55, -.26), (.46, .64, -.5), (.42, .72, -.72)], [(.035, .07), (.05, .1), (.035, .07), (.006, .01)], DEEP, 6, OCT, per=6, h=.02), cyl((.13, .7, .08), (.15, .78, .07), .06, BRASS, .045, n=10, mat="metal")])])
# the visor: one curved band; the eye is drawn on it by the code (x, y in head units)
cols, rows = 14, 4
va = [math.radians(-74 + 148 * i / cols) for i in range(cols + 1)]
vy = [.185, .24, .3, .36, .425]
vp = [V((math.sin(a) * .345, y, math.cos(a) * (.305 + .03 * (1 - abs(y - .305) / .12)) + .012)) for y in vy for a in va]
vf = [(r * (cols + 1) + c, r * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c) for r in range(rows) for c in range(cols)]
node("visor", Part(vp, vf, INK, "gloss", smooth=True, orient=False))

# antennae: five links each, thin and springy, a bead of light at the end
R = [.042, .037, .032, .027, .022, .017]
for i in range(5):
    node(f"ant{i}", [tube([(0, 0, 0), (0, .3, 0)], [R[i], R[i + 1]], LILAC if i % 2 else VIO, "paint", 7, 2), ball((0, 0, 0), R[i] * 1.12, LILAC if i % 2 else VIO, "paint", 7),
                     [ring((0, .02, 0), Y, R[i], .018, .035, BRASS, n=8)] if i in (0, 2) else [], [dome((0, .33, 0), (.05, .075, .05), 8, 5).solid(C.white, "glow", True)] if i == 4 else []], True)

# ================================================================ arms and hands
node("upper", [limb((0, -.06, 0), (0, -.38, 0), (.06, .065), (.05, .055), DEEP, 1, h=.03, gap=.03), ball((0, 0, 0), .09, INK), ball((0, -.46, 0), .075, INK),
               [q for q in dome((0, .0, 0), (.17, .17, .18), 10, 5, lat0=-20).turn(Z, -26).plates(lambda k: LILAC if k == 0 else VIO, lambda r, c, p: 0 if r == 0 else 1 + (c // 5), h=.03, gap=.03, bevel=.02)], dome((0, .0, 0), (.16, .16, .17), 10, 4, lat0=-20).turn(Z, -26).solid(INK, "joint"),
               cyl((-.075, -.46, 0), (.075, -.46, 0), .06, BRASS, n=10, mat="metal", bevel=.012)], True)
node("fore", [horn([(0, -.03, 0), (0, -.14, 0), (0, -.36, 0), (0, -.41, 0)], [(.06, .06), (.105, .11), (.085, .085), (.07, .07)], VIO, 4, OCT, up=Z, per=4, h=.02), lathe((0, -.42, 0), Y, [(.07, -.03), (.1, -.01), (.112, .04), (.085, .055)], 10).solid(SHIRT),
              plate([(-.035, -.13), (.035, -.13), (.05, .1), (0, .15), (-.05, .1)], (0, -.23, .1), Z, .03, LILAC, .012), cyl((0, -.38, 0), (0, -.47, 0), .045, INK, n=8, mat="joint")], True)
# a fist around a bar along y; the wrist is behind it (-z)
fing = lambda y, r: [box((.0, y, .075), (.13, .062, .06), CREAM, .02), box((-.055 * 1, y, .035), (.05, .06, .1), CREAM, .018), box((.062, y, .03), (.045, .058, .09), CREAM, .018)]
node("fist", [box((0, 0, -.05), (.13, .24, .085), CREAM, .03), [fing(y, 1) for y in (-.085, -.018, .05)], box((.035, .125, .02), (.06, .06, .15), CREAM, .02, rot=(X, -18)), cyl((0, 0, -.13), (0, 0, -.07), .055, INK, n=8, mat="joint"),
              box((0, .0, -.095), (.1, .16, .03), LILAC, .012)], True)
# an open hand, for the public: fingers along +z, palm down (-y)
node("open", [box((0, 0, .02), (.17, .07, .16), CREAM, .025), [box((x, .012, .19), (.05, .05, .2), CREAM, .018, rot=(Y, x * 170)) for x in (-.07, 0, .07)], box((-.11, 0, .06), (.05, .05, .15), CREAM, .018, rot=(Y, -50)), cyl((0, 0, -.1), (0, 0, -.04), .055, INK, n=8, mat="joint"),
              box((0, .04, .02), (.11, .02, .1), LILAC, .008)], True)

# ================================================================ jumping legs: a thigh like a ham, a thin shin with spikes, long patent shoes
LT, LS = 1.02 / .86, 1.16 / .95     # what the code knows as THIGH and SHIN
node("thigh", [deform([horn([(0, .02, 0), (0, -.2, .01), (0, -.5, .02), (0, -.8, 0)], [(.09, .1), (.15, .185), (.115, .14), (.06, .065)], VIO, 8, OCT, up=Z, per=8, h=.025, gap=.02),
               plate([(-.035, -.26), (.035, -.26), (.07, .1), (.0, .24), (-.07, .1)], (.14, -.33, .03), (1, -.12, .15), .045, CREAM, .018), plate([(-.03, -.2), (.03, -.2), (.055, .1), (0, .18), (-.055, .1)], (.02, -.3, .19), (0, -.1, 1), .035, LILAC, .014),
               ring((0, -.06, .0), Y, .1, .04, .05, BRASS, n=12), ball((0, 0, 0), .11, INK), cyl((-.1, -.86, 0), (.1, -.86, 0), .09, INK, n=12, mat="joint"), both([cyl((.09, -.86, 0), (.125, -.86, 0), .075, BRASS, n=12, mat="metal", bevel=.012), bolt((.12, -.86, 0), X, .032)])], lambda p: V((p.x * 1.06, p.y * LT, p.z * 1.06)))], True)
node("shin", [deform([horn([(0, -.02, 0), (0, -.14, .01), (0, -.5, 0), (0, -.86, 0)], [(.06, .07), (.085, .1), (.06, .07), (.045, .05)], lambda k: VIO if k == 0 else CREAM, 8, OCT, up=Z, per=4, h=.02, gap=.03),
              plate([(-.05, -.12), (.05, -.12), (.085, .06), (0, .14), (-.085, .06)], (0, -.06, .1), (0, .12, 1), .045, LILAC, .018), [horn([(0, y, -.05), (0, y + .03, -.13), (0, y + .09, -.18)], [.03, .02, .004], DEEP, 3, OCT, per=3, h=.01) for y in (-.28, -.44, -.6)],
              ring((0, -.84, 0), Y, .05, .035, .05, BRASS, n=10), ball((0, -.95, 0), .065, INK)], lambda p: V((p.x * 1.1, p.y * LS, p.z * 1.1)))], True)
node("foot", [horn([(0, -.02, -.13), (0, .0, .0), (0, -.045, .17), (0, -.07, .3), (0, -.03, .42)], [(.05, .055), (.085, .085), (.08, .055), (.055, .035), (.012, .012)], lambda k: CREAM if k == 0 else VIO, 8, OCT, per=4, h=.018, gap=.02), box((0, -.085, -.12), (.09, .06, .09), INK, .015)], True)
# tails of his coat: violet outside, pink silk inside
tail = lambda l, w0, w1, tip: [plate([(-w1, -l), (0, -l - tip), (w1, -l), (w0, 0), (-w0, 0)] if tip else [(-w1, -l), (w1, -l), (w0, 0), (-w0, 0)], (0, 0, -.012), (0, 0, -1), .035, VIO, .014), plate([(-w1, -l), (0, -l - tip), (w1, -l), (w0, 0), (-w0, 0)] if tip else [(-w1, -l), (w1, -l), (w0, 0), (-w0, 0)], (0, 0, -.012), Z, .025, PINK, .01)]
node("tailA", tail(.42, .1, .125, 0), True)
node("tailB", [tail(.34, .125, .075, .16), bolt((0, -.05, -.045), -Z, .028, C.gold)], True)

# ================================================================ the violin that is a bow
half = [(0, -.66), (.17, -.65), (.31, -.57), (.355, -.44), (.33, -.32), (.255, -.245), (.27, -.2), (.15, -.15), (.105, -.06), (.105, .06), (.14, .14), (.245, .19), (.235, .235), (.295, .3), (.315, .4), (.28, .5), (.18, .57), (0, .58)]
inner = [(x * .86, -.04 + (y + .04) * .91) for x, y in half]
fhole = lambda s, z: [plate([(p[0] * s, p[1]) for p in (q if s > 0 else q[::-1])], (.185 * s, y, z), Z if z > 0 else -Z, .012, EBONY, .002) for y, q in ((-.36, [(-.018, -.13), (.012, -.12), (.03, -.02), (.02, .1), (-.012, .13), (-.0, .0)]),)]


def deco(f):
    """what is painted on a face: f = 1 the front, -1 the side of the string"""
    n = Z * f
    hole = [sweep([(s * .2, -.5, f * .083), (s * .15, -.46, f * .083), (s * .165, -.37, f * .083), (s * .205, -.29, f * .083), (s * .165, -.24, f * .083)], [(.012, .02), (.02, .02), (.026, .02), (.02, .02), (.012, .02)], 8, OCT, Z, 1).solid(EBONY, "paint", True) for s in (-1, 1)]
    dot = [plate(poly(8, .032), (x, y, f * .078), n, .022, EBONY, .004) for x, y in ((.2, -.5), (-.2, -.5), (.165, -.24), (-.165, -.24))]
    top = [sweep([(s * .15, .24, f * .083), (s * .185, .31, f * .083), (s * .15, .4, f * .083), (s * .17, .47, f * .083)], [(.01, .02), (.018, .02), (.018, .02), (.01, .02)], 6, OCT, Z, 1).solid(EBONY, "paint", True) for s in (-1, 1)]
    return [hole, dot, top, ring((0, 0, f * .085), n, .055, .035, .035, BRASS, n=14), plate(poly(10, .058), (0, 0, f * .07), n, .015, EBONY, .002)]


node("bow", [slab(half, -.055, .055, BURNT, .025), slab(inner, -.08, .08, HONEY, .03), slab([(x * .55, -.04 + (y + .04) * .8) for x, y in half], -.088, .088, WOOD, .012), deco(1), deco(-1),
             box((0, -.17, 0), (.23, .2, .19), EBONY, .03), ring((0, -.06, 0), Y, .11, .03, .03, BRASS, n=12), ring((0, -.28, 0), Y, .12, .03, .03, BRASS, n=12),
             # chin rest, bridge
             plate(poly(8, .1), (.1, -.58, -.08), -Z, .05, EBONY, .02), box((0, .17, -.11), (.16, .03, .07), CREAM, .01)])
arcz = lambda y: -.02 - .34 * max(0, (y - .5) / .62) ** 1.5
node("limbT", move([loft([[V((x * w, y, z * d + arcz(y))) for x, z in ((1, -.6), (1, .3), (.5, 1), (-.5, 1), (-1, .3), (-1, -.6))] for y, w, d in ((.48, .1, .07), (.62, .066, .062), (.8, .056, .055), (.98, .062, .055), (1.12, .075, .06))]).plates(WOOD, lambda r, c, p: r if 0 <= r < 4 else None, h=.012, gap=.006, bevel=.012, sink=.02),
                    loft([[V((x * w, y, z * .02 + arcz(y) - .06)) for x, z in ((1, -1), (1, 1), (-1, 1), (-1, -1))] for y, w in ((.4, .066), (.62, .056), (.8, .05), (.98, .046), (1.1, .044))]).solid(EBONY),
                    # peg box with four pegs that are seen from ahead
                    box((0, 1.17, -.37), (.15, .17, .15), WOOD, .03, rot=(X, -20)), [[cyl((s * .07, y, z), (s * .2, y + .015, z), .022, EBONY, n=8), ball((s * .225, y + .017, z), (.045, .05, .022), BRASS, "metal", 8)] for s, y, z in ((1, 1.13, -.36), (-1, 1.09, -.34), (1, 1.23, -.39), (-1, 1.19, -.38))],
                    # the scroll: a spiral with two big ears
                    sweep([V((0, 1.36 + math.sin(a) * r, -.36 + math.cos(a) * r)) for a, r in ((math.radians(-140 + 34 * i), .155 - .0098 * i) for i in range(14))], [(.075 + .0035 * i, .05 - .0018 * i) for i in range(14)], 26, OCT, X, 0).solid(lambda r, c, p: HONEY if c in (2, 3, 4) else WOOD, smooth=True),
                    both([ring((.075, 1.36, -.36), X, .085, .035, .04, HONEY, "paint", 14), cyl((.0, 1.36, -.36), (.15, 1.36, -.36), .045, BRASS, n=10, mat="metal")]), ball((0, 1.12, -.44), .035, BRASS, "metal", 8)], (0, -.5, 0)))
low = lambda y: -.02 - .36 * max(0, (-y - .56) / .62) ** 1.4 + (.5 * max(0, -y - 1.2) if y < -1.2 else 0)
node("limbB", move([loft([[V((x * w, y, z * d + low(y))) for x, z in ((1, -.6), (1, .3), (.45, 1), (-.45, 1), (-1, .3), (-1, -.6))] for y, w, d in ((-1.42, .012, .012), (-1.33, .06, .04), (-1.2, .1, .055), (-1.05, .085, .058), (-.88, .085, .058), (-.7, .12, .065), (-.56, .16, .07))]).plates(lambda r: HONEY if r in (1, 5) else WOOD, lambda r, c, p: r if 0 <= r < 6 else None, h=.012, gap=.006, bevel=.014, sink=.02),
                    # tail piece and the edge that is burnt dark
                    loft([[V((x * w, y, z * .02 + low(y) - .07)) for x, z in ((1, -1), (1, 1), (-1, 1), (-1, -1))] for y, w in ((-1.18, .035), (-1.0, .05), (-.8, .065), (-.5, .085))]).solid(EBONY),
                    ring((0, -1.02, low(-1.02)), Y, .085, .03, .05, BRASS, n=10), ball((0, -1.18, low(-1.18) - .07), .035, BRASS, "metal", 8)], (0, .5, 0)))

# notes that dance around his head when he is dizzy
for i in range(4):
    stem = [cyl((.05, 0, 0), (.05, .24, 0), .014, C.white, n=5, mat="glow", bevel=0), dome((0, 0, 0), (.065, .048, .03), 8, 4).turn(Z, 24).solid(C.white, "glow")]
    node(f"note{i}", stem + ([plate([(0, -.1), (.09, -.05), (.1, .02), (0, .0)], (.05, .24, -.01), Z, .02, C.white, .001, mat="glow")] if i % 2 else [cyl((.21, .02, 0), (.21, .26, 0), .014, C.white, n=5, mat="glow", bevel=0), dome((.16, .02, 0), (.065, .048, .03), 8, 4).turn(Z, 24, (.16, .02, 0)).solid(C.white, "glow"),
                                       plate([(0, -.03), (.16, -.01), (.16, .03), (0, .01)], (.05, .24, -.01), Z, .02, C.white, .001, mat="glow")]))
rig.export(ao=.4, floor=False)
for name, (p, _, parts) in rig.nodes.items():
    print(f"{name} {sum(len(q) - 2 for a in parts for q in a.f)}", end="  ")
print()
