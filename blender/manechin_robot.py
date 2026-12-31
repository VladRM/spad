"""Level 1, new: the training robot that went wild, his workshop turntable and the ceiling pistons -> public/models/joc/manechin/robot.glb
    /opt/homebrew/bin/blender -b -P blender/manechin_robot.py
Game axes (x right, y up, z to the camera). The robot stands in the middle; whatever is cloned or thrown about by the code (arm pieces, junk, piston) is authored far
from everything else (SHOP), each at its own pivot, arm pieces pointing along +x. src/manechin/art/robot.ts puts them together."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
# kit.py still asks for the colours at their old place (src/joc/view/frame.ts); they live in src/comun/frame.ts now
import builtins
_open = builtins.open
builtins.open = lambda f, *a, **k: _open(str(f).replace("src/joc/view/frame.ts", "src/comun/frame.ts") if isinstance(f, str) else f, *a, **k)
from kit import *
builtins.open = _open

WOOD, IRON, CREAM, ORANGE, GOLD, RED = "#A05A36", "#55506B", C.heroCream, "#F0671F", "#F0A41E", "#C8372C"
rig = Rig("manechin")

# ---------------------------------------------------------------- the wheel and what holds it
W = V((0, .78, 0))
rig.node("base", (0, 0, 0), [
    [box((s * .42, 1.02, 0), (.16, .95, .5), IRON, .05, top=(1, 1.5)) for s in (-1, 1)],
    [bolt((s * .5, .78, 0), (s, 0, 0), .2, GOLD) for s in (-1, 1)],
    lathe((0, 1.2, 0), Y, [(.55, 0), (.98, .3), (.98, .42), (0, .42)], 14).solid(shade(IRON, .8), "joint", True)])
tyre = lathe(W, X, [(.5, -.3), (.7, -.3), (.78, -.2), (.78, .2), (.7, .3), (.5, .3)], 20)
rig.node("wheel", W, [
    armour(tyre, lambda k: shade(IRON, .62), lambda r, c, p: (0, c // 2) if r == 2 else None, gap=.05, h=.04, vary=.06),
    [ring(W + X * s * .27, X, .3, .2, .08, IRON, n=20) for s in (-1, 1)],
    [box(W + X * s * .24 + V((0, math.cos(a), math.sin(a))) * .24, (.08, .34, .1), GOLD, .02, mat="metal", rot=(X, math.degrees(a))) for s in (-1, 1) for a in (2 * PI * i / 5 for i in range(5))]])

# ---------------------------------------------------------------- the barrel: staves over a dark drum, two rails on which the shoulders run
prof = [(1.0, 1.5), (1.24, 1.85), (1.4, 2.35), (1.42, 2.75), (1.3, 3.25), (1.14, 3.55), (0, 3.55)]
N = 18
barrel = lathe((0, 0, 0), Y, prof, N)
# the staves in front come off in the last part: columns around 0 look at the camera
PANEL = {0: 0, 1: 0, 2: 1, 3: 1, 17: 2, 16: 2, 15: 3, 4: 3}


def stave(want):
    return lambda r, c, p: ("s", c) if 0 <= r < 5 and PANEL.get(c) == want else None


rig.node("body", (0, 1.5, 0), [
    barrel.plates(lambda k: WOOD, stave(None), gap=.035, h=.06, bevel=.03, vary=.2),
    barrel.grow(-.1).solid("#2A1B1E", "joint", only=lambda r, c, p: not (0 <= r < 5 and c in PANEL)),
    ring((0, 1.62, 0), Y, 1.08, .16, .3, IRON, n=30, mat="paint"), ring((0, 3.42, 0), Y, 1.18, .16, .3, IRON, n=30, mat="paint"),
    bolts((0, 1.62, 0), Y, 1.25, 10, .075, 18, col=GOLD), bolts((0, 3.42, 0), Y, 1.35, 10, .075, 18, col=GOLD),
    lathe((0, 3.5, 0), Y, [(.95, 0), (.62, .16), (0, .16)], 14).solid(C.joint, "joint", True),
    # what is seen when the staves are off: a warm lamp behind gears
    plate(poly(20, .82), (0, 2.45, .92), Z, .05, "#FF8A1E", .01, mat="glow"),
    [ring((x, y, 1.02), Z, r * .55, r * .3, .1, k, n=14) for x, y, r, k in ((-.3, 2.7, .52, GOLD), (.36, 2.25, .46, "#8D93A3"), (.4, 2.95, .3, GOLD), (-.4, 2.0, .34, "#8D93A3"))],
    [box((x + math.cos(a) * r * .92, y + math.sin(a) * r * .92, 1.02), (.12 * r / .4, .1, .1), k, .01, mat="metal", rot=(Z, math.degrees(a)))
     for x, y, r, k in ((-.3, 2.7, .52, GOLD), (.36, 2.25, .46, "#8D93A3"), (.4, 2.95, .3, GOLD), (-.4, 2.0, .34, "#8D93A3")) for a in (2 * PI * i / 9 for i in range(9))],
    ])
for y, r, n in ((2.05, 1.32, "lo"), (2.98, 1.36, "hi")):
    rig.node(f"rail_{n}", (0, y, 0), [ring((0, y, 0), Y, r, .1, .1, shade(IRON, .75), n=30, mat="joint")])
for i in range(4):
    p = barrel.plates(lambda k: WOOD, stave(i), gap=.035, h=.06, bevel=.03, vary=.2)
    m = sum((sum(q.v, V((0, 0, 0))) / len(q.v) for q in p), V((0, 0, 0))) / len(p)
    rig.node(f"panel_{i}", m, p, parent="body")
T = V((0, 2.5, 1.44))
rig.node("target", T, [plate(poly(24, r), T + Z * z, Z, .1, k, .025) for r, z, k in ((.86, -.02, CREAM), (.7, .05, RED), (.5, .1, CREAM), (.28, .15, RED))]
         + [plate(poly(24, .93), T - Z * .08, Z, .1, shade(IRON, .8), .02)], parent="body")

# ---------------------------------------------------------------- the helmet with its dark window; the eyes are painted by the code
H = V((0, 3.66, 0))
helm = dome(H + Y * .55, (1.0, .98, .95), 16, 8, -34, 90, .12)
hole = lambda p: p.z > .52 and abs(p.x) < .8 and H.y + .24 < p.y < H.y + .92
rig.node("head", H, [
    armour(helm, lambda k: CREAM, lambda r, c, p: None if hole(p) else ((r // 2, (c + 1) // 2 % 8) if 0 <= r < 8 else None), gap=.04, h=.07, vary=.05),
    ring(H + Y * .1, Y, .74, .22, .2, IRON, n=24, mat="paint"), bolts(H + Y * .1, Y, .97, 8, .06, 22, col=GOLD),
    [box(H + V((0, y, .84)), (1.6, .13, .3), CREAM, .05) for y in (.2,)],
    [box(H + V((s * .4, 1.0, .8)), (.86, .17, .34), CREAM, .05, rot=(Z, -s * -14)) for s in (-1, 1)],
    [box(H + V((s * .84, .58, .62)), (.17, .72, .34), CREAM, .05) for s in (-1, 1)]])
rig.node("visor", H + V((0, .56, .4)), [dome(H + V((0, .56, .1)), (.84, .5, .78), 16, 8).solid("#15121C", "gloss", True)], parent="head")
rig.node("crest", H + Y * 1.4, [box(H + V((0, y, z)), (.34, h, .42), ORANGE, .05, rot=(X, a)) for y, z, h, a in ((1.62, .34, .46, 24), (1.72, -.06, .5, 0), (1.58, -.44, .46, -28))], parent="head")
for s, n in ((1, "R"), (-1, "L")):
    e = H + V((s * 1.0, .62, 0))
    rig.node(f"ear_{n}", e, [cyl(e - X * s * .12, e + X * s * .16, .17, C.joint, mat="joint"), cyl(e + X * s * .1, e + X * s * .42, .27, GOLD, n=6, mat="metal"), bolt(e + X * s * .42, (s, 0, 0), .12, shade(GOLD, .8))], parent="head")

# ---------------------------------------------------------------- the shop: pieces that are cloned, each alone at its pivot
SHOP = lambda i: V((12 + 9 * i, 12, 0))


def at(name, i, fn):
    rig.node(name, SHOP(i), fn(SHOP(i)))


# shoulder: a golden ring looking outwards, dark inside, on a slide that runs on the rail
at("socket", 0, lambda o: [box(o - X * .16, (.24, .8, .8), IRON, .08), ring(o + X * .06, X, .36, .17, .26, GOLD, n=18), cyl(o - X * .05, o + X * .02, .38, "#1A1218", mat="joint"),
                           bolts(o + X * .19, X, .45, 6, .05, 0, col=shade(GOLD, .75))])
LU, LF = 2.0, 2.0


def upper(o):
    w = lathe(o, X, [(.2, .0), (.25, .12), (.21, LU * .5), (.25, LU - .2), (.2, LU - .1)], 10)
    return [w.solid(WOOD, "paint"), ball(o, .3, shade(IRON, .8), "joint"), ring(o + X * .36, X, .2, .12, .16, IRON, n=12, mat="paint"), ring(o + X * (LU - .3), X, .2, .12, .2, IRON, n=12, mat="paint"),
            bolts(o + X * (LU - .3), X, .33, 5, .045, 0, col=GOLD)]


def fore(o):
    w = lathe(o, X, [(.2, .1), (.27, .2), (.24, LF * .45), (.33, LF - .1), (0, LF - .1)], 10)
    return [w.solid(WOOD, "paint"), cyl(o - Z * .3, o + Z * .3, .3, IRON, n=14), [bolt(o + Z * s * .3, (0, 0, s), .15, GOLD) for s in (-1, 1)], ring(o + X * .5, X, .22, .12, .14, IRON, n=12, mat="paint"),
            coil(o + X * (LF - .12), o + X * (LF + .3), .16, .035, 2.5)]


def glove(o):
    """Origin = wrist; a fist along +x, knuckles in front, thumb on +z's side."""
    s = [lathe(o, X, [(.36, -.36), (.45, -.3), (.45, .02), (0, .02)], 14).solid(IRON, "paint"), bolts(o - X * .14, X, .46, 6, .07, 0, col=GOLD),
         ring(o + X * .13, X, .36, .2, .26, GOLD, n=8), box(o + X * .62, (.78, .86, .82), CREAM, .16)]
    for i in range(4):                                             # four fingers folded over the front
        y = (i - 1.5) * .27
        s += [box(o + V((1.06, y, .1)), (.36, .25, .8), CREAM, .08), box(o + V((.8, y, .5)), (.46, .24, .26), CREAM, .08), box(o + V((.72, y, -.42)), (.5, .24, .16), shade(CREAM, .94), .06)]
    return s + [box(o + V((.6, .5, .3)), (.62, .26, .36), CREAM, .1, rot=(Z, -8)), box(o + V((.52, 0, -.47)), (.4, .5, .12), GOLD, .05, mat="metal")]


at("upper", 1, upper)
at("fore", 2, fore)
at("glove", 3, glove)
# junk that he sticks into an empty joint: origin = where it is held, along +x, as long as forearm and fist together
at("broom", 4, lambda o: [cyl(o, o + X * 2.1, .1, "#C98F4E", n=8), ring(o + X * 2.02, X, .1, .12, .2, RED, n=10, mat="paint"),
                          lathe(o, X, [(.2, 2.08), (.34, 2.3), (.5, 2.98), (0, 2.9)], 12).deform(lambda p: V((p.x, o.y + (p.y - o.y) * 1.25, o.z + (p.z - o.z) * .7))).solid(lambda r, c, p: "#E3B04B" if c % 2 else "#C98F2F"),
                          ring(o + X * 2.42, X, .3, .08, .07, RED, n=12, mat="paint")])


def brolly(o):
    k = 10
    top = lathe(o, X, [(0, 3.05), (.55, 2.86), (.98, 2.42), (1.12, 2.05)], k, False)
    inn = lathe(o, X, [(0, 2.97), (.53, 2.79), (.95, 2.37), (1.1, 2.05)], k, False)
    c = lambda r, q, p: "#2FA39A" if q % 2 else CREAM
    p = top.solid(c)
    q = inn.solid(lambda r, q, p: "#1D6F69" if q % 2 else shade(CREAM, .7))
    return [cyl(o, o + X * 3.0, .07, IRON, n=8, mat="metal"), cyl(o + X * 3.0, o + X * 3.3, .06, GOLD, .02, 8, mat="metal"), p, Part(q.v, [f[::-1] for f in q.f], "#1D6F69", "paint"),
            tube([o + X * .1, o - X * .25, o + V((-.38, -.22, 0)), o + V((-.2, -.42, 0))], .08, "#7A3B22", "paint")]


at("umbrella", 5, brolly)
at("pan", 6, lambda o: [box(o + X * .85, (1.8, .2, .14), "#7A3B22", .05), bolt(o + V((.2, 0, .08)), Z, .06, GOLD), box(o + X * 1.75, (.3, .28, .16), "#8D93A3", .04, mat="metal"),
                        lathe(o + V((2.5, 0, 0)), Z, [(.6, -.1), (.74, -.04), (.82, .26), (.76, .26), (.68, .02), (0, .02)], 20).solid("#6E7488", "metal", True),
                        lathe(o + V((2.42, .1, .03)), Z, [(.36, 0), (.33, .04), (0, .05)], 9).solid("#FFF6E6"), dome(o + V((2.46, .1, .07)), (.17, .17, .1), 10, 5).solid("#FFB02C", "gloss", True)])
# the small hand that comes out of an empty shoulder at the very end
at("stub", 7, lambda o: [coil(o, o + X * .9, .13, .035, 6), ring(o + X * .92, X, .1, .1, .12, GOLD, n=10), box(o + X * 1.2, (.4, .4, .2), CREAM, .08),
                         [box(o + V((1.52, y, 0)), (.36, .13, .16), CREAM, .05, rot=(Z, y * 60)) for y in (-.24, -.08, .08, .24)], box(o + V((1.16, .3, 0)), (.16, .34, .16), CREAM, .05, rot=(Z, -35))])
at("nut", 8, lambda o: [ring(o, Y, .13, .13, .16, GOLD, n=6, bevel=.03)])

# ---------------------------------------------------------------- the piston: head (its lower face at the pivot), rod, housing on the ceiling
PR = 1.12


def head(o):
    s = lathe(o, Y, [(PR * .86, 0), (PR, .1), (PR, .62), (PR * .92, .74), (PR * .6, .92), (0, .92)], 16)
    return [s.solid(lambda r, c, p: GOLD if r in (2, 3) else shade(GOLD, .72) if r == 1 else shade(IRON, .75), "metal"), ring(o + Y * .98, Y, .5, .2, .26, GOLD, n=18), bolts(o + Y * .36, Y, PR, 8, .1, 0, col=shade(GOLD, .8)),
            [box(o + V((math.cos(a) * PR * .93, .36, math.sin(a) * PR * .93)), (.2, .16, .2), IRON, .03, rot=(Y, -math.degrees(a))) for a in ()]]


at("piston", 10, head)
at("rod", 11, lambda o: [cyl(o, o + Y * 8, .44, "#A9AEBF", n=16, mat="metal"), [ring(o + Y * y, Y, .43, .06, .12, shade(IRON, .9), n=16, mat="paint") for y in (1.5, 3.5, 5.5)]])
at("case", 13, lambda o: [cyl(o, o + Y * 6, 1.02, IRON, n=12), ring(o + Y * .25, Y, 1.0, .22, .5, GOLD, n=12), ring(o + Y * 2.4, Y, 1.0, .16, .3, GOLD, n=12), bolts(o + Y * .25, Y, 1.2, 6, .12, 0, col=shade(GOLD, .8)),
                          [box(o + V((math.cos(a) * 1.08, 1.4, math.sin(a) * 1.08)), (.2, 1.9, .34), GOLD, .05, mat="metal", rot=(Y, -math.degrees(a))) for a in (PI / 4 + PI / 2 * i for i in range(4))]])

# ---------------------------------------------------------------- the turntable on which he stands (its top at 0)
D = V((12, 0, -30))
disc = lathe(D, Y, [(2.95, -.42), (2.95, -.14), (2.8, 0), (2.36, 0), (2.2, .05), (0, .05)], 40)
rig.node("disc", D, [disc.solid(lambda r, c, p: "#4B4359"), disc.plates(lambda k: "#6E6478" if k[0] != 4 else "#5E5569", lambda r, c, p: (r, c // 4) if r in (1, 4) else None, gap=.05, h=.05, bevel=.025, vary=.09),
                     ring(D + Y * .03, Y, 2.2, .06, .1, GOLD, n=40), ring(D + Y * .07, Y, 1.0, .08, .06, IRON, n=24)])
rig.node("lights", D, [arc(D + Y * .005, Y, 2.53, .2, 30 * i + 4, 30 * i + 26, .04, "#FFB02C", mat="glow", seg=5, bevel=.01) for i in range(12)])
os.makedirs(os.path.join(OUT, "manechin"), exist_ok=True)
rig.export(ao=.7, path=os.path.join(OUT, "manechin", "robot.glb"))
