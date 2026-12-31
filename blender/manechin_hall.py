"""Level 1, new: the workshop hall at dusk round the wild robot -> public/models/joc/manechin/hall.glb
    /opt/homebrew/bin/blender -b -P blender/manechin_hall.py
Game axes. Floor at y = 0 is made by the code (src/manechin/art/hall.ts); here: walls with arches, the warm window, shelf, benches, chests, lanterns (nodes, they swing)."""
import os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import builtins
_open = builtins.open          # kit.py reads a file that has moved
builtins.open = lambda f, *a, **k: _open(str(f).replace("src/joc/view/frame.ts", "src/comun/frame.ts") if "frame.ts" in str(f) else f, *a, **k)
from kit import *
builtins.open = _open

random.seed(4)
STONE, DARK, WOOD, BEAM, GOLD, IRON, CYAN = "#4A3F5C", "#30283F", "#8A5238", "#74452F", "#F0A41E", "#55506B", "#5FE9FF"
rig = Rig("manechin_hall")


def put(parts, x, z, deg, y=0):
    """From the frame of a wall (x along it, y up, z into the hall) to its place."""
    return move(turn(flat(parts), Y, deg), (x, y, z))


def wall(w, h, hole=None):
    """Big rough stones on a dark sheet. hole: (x, half width, sill, top) left free."""
    p = [box((0, h / 2, -.45), (w, h, .3), DARK, .02)] if not hole else [
        box((0, hole[2] / 2, -.45), (w, hole[2], .3), DARK, .02), box((0, (h + hole[3]) / 2, -.45), (w, h - hole[3], .3), DARK, .02),
        *[box((s * (w / 2 + hole[1]) / 2 + hole[0] / 2, (hole[2] + hole[3]) / 2, -.45), (w / 2 - hole[1] - s * hole[0], hole[3] - hole[2], .3), DARK, .02) for s in (-1, 1)]]
    y, r = 0, 0
    while y < h:
        k = .78 + .3 * random.random()
        x = -w / 2 - random.random()
        while x < w / 2:
            l = 1.1 + 1.1 * random.random()
            a, b = max(x, -w / 2), min(x + l, w / 2)
            m = (a + b) / 2
            if b - a > .3 and not (hole and abs(m - hole[0]) < hole[1] + (b - a) / 2 + .2 and hole[2] - .5 < y + k / 2 < hole[3] + .5):
                p.append(box((m, y + k / 2, -.28), (b - a - .06, k - .06, .26 + .1 * random.random()), shade(STONE, .82 + .3 * random.random()), .06))
            x += l
        y += k
        r += 1
    return p


def arch(w, y0, t, d, col, n=9, z=0):
    """Half a ring of blocks on two posts, w = half width to the middle of the stones."""
    p = []
    for i in range(n):
        a = PI * (i + .5) / n
        p.append(box((math.cos(a) * w, y0 + math.sin(a) * w, z), (t, PI * w / n - .05, d), shade(col, .9 + .2 * random.random()), .05, rot=(Z, math.degrees(a))))
    return p


def post(x, h, t, d, col, z=0):
    return [box((x, h / 2, z), (t, h, d), col, .06), box((x, h + .1, z), (t + .3, .36, d + .3), shade(col, 1.15), .06), box((x, .3, z), (t + .3, .6, d + .3), shade(col, .85), .06)]


# ---------------------------------------------------------------- walls: back, two slanted corners, sides
H = 11
bays = [put(wall(13, H), 0, -15.5, 0), put(wall(9.4, H), -9.6, -12.2, 45), put(wall(9.4, H, (0, 1.75, 2.5, 7.1)), 9.6, -12.2, -45), put(wall(18, H), -12.9, 0, 90), put(wall(18, H), 12.9, 0, -90)]
rig.node("walls", (0, 0, 0), bays)
wood = [put([arch(2.6, 4.6, .55, .5, BEAM), post(-2.6, 4.4, .6, .55, BEAM), post(2.6, 4.4, .6, .55, BEAM)], x, -15.1, 0) for x in (-3.3, 3.3)]
# dark niches inside the two arches of the back wall
wood += [put([plate([V((-2.35, 0, 0))[:2], (2.35, 0)] + [(2.35 * math.cos(PI * i / 12), 4.6 + 2.35 * math.sin(PI * i / 12)) for i in range(13)], (0, 0, .02), Z, .1, "#1D1730", .02)], x, -15.2, 0) for x in (-3.3, 3.3)]
wood += [put(post(0, 6.6, .75, .7, BEAM), x, z, 0) for x, z in ((-6.4, -15), (6.4, -15), (-12.3, -8.6), (12.3, -8.6))]
# great ribs over the hall
for z in (-15, -8.7):
    w = 6.4 if z < -12 else 12.2
    if w < 8:
        wood += [put(arch(w, 6.6, .6, .6, BEAM, 13), 0, z, 0)]
    else:
        wood += [box((s * (w - 1.8 - .2), 7.6, z), (.5, 5, .5), BEAM, .05, rot=(Z, s * 42)) for s in (-1, 1)] + [box((0, 9.6, z), (18, .6, .6), BEAM, .06)]
rig.node("wood", (0, 0, 0), wood)

# ---------------------------------------------------------------- the window, in the right corner
W = [arch(1.95, 5.1, .5, .75, "#A5653C", 9), [box((s * 1.95, 3.8, 0), (.5, 2.6, .75), "#A5653C", .06) for s in (-1, 1)], box((0, 2.35, .15), (5.0, .42, 1.1), "#A5653C", .07), box((0, 2.05, .05), (4.4, .25, .8), shade(WOOD, .8), .05)]
bars = [box((x, 4.4, -.2), (.13, 4.6 if x == 0 else 4.1, .13), "#8A4A24", .02) for x in (-.85, 0, .85)] + [box((0, y, -.2), (3.6, .13, .13), "#8A4A24", .02) for y in (3.5, 4.4, 5.2)] + [arch(.95, 5.2, .13, .13, "#8A4A24", 9, -.2)]
rig.node("window", (9.6, 0, -12.2), put([W, bars], 9.6, -12.2, -45))
pane = [(-1.8, 2.5), (1.8, 2.5)] + [(1.8 * math.cos(PI * i / 14), 5.1 + 1.8 * math.sin(PI * i / 14)) for i in range(15)]
rig.node("panes", (9.6, 0, -12.2), put([plate(pane, (0, 0, -.42), Z, .05, "#FFB347", .01, mat="glow")], 9.6, -12.2, -45))


# ---------------------------------------------------------------- things
def chest(w=1.7, h=.95, d=1.0):
    return [box((0, h / 2, 0), (w, h, d), WOOD, .05), box((0, h + .08, 0), (w + .12, .2, d + .12), shade(WOOD, 1.15), .05), [box((s * w * .46, h / 2, d * .46), (.2, h + .1, .2), GOLD, .04, mat="metal") for s in (-1, 1)],
            box((0, h * .62, d / 2 + .02), (w * .5, .3, .08), IRON, .03), strip((0, h * .62, d / 2 + .08), Z, w * .4, .14)]


def table(w=3.4, h=1.7):
    return [box((0, h, 0), (w, .24, 1.3), shade(WOOD, 1.1), .05), [box((s * (w / 2 - .2), h / 2, zz), (.24, h, .24), WOOD, .04) for s in (-1, 1) for zz in (-.45, .45)], box((0, h * .3, 0), (w - .3, .14, 1.0), shade(WOOD, .85), .03)]


def wrench(x, y):
    return [box((x, y + .14, 0), (.6, .28, .5), WOOD, .04), box((x, y + .72, 0), (.16, 1.0, .1), "#A9AEBF", .03, mat="metal"), [box((x + s * .17, y + 1.36, 0), (.13, .36, .12), "#A9AEBF", .03, mat="metal", rot=(Z, -s * 14)) for s in (-1, 1)], box((x, y + 1.18, 0), (.4, .18, .12), "#A9AEBF", .03, mat="metal")]


def hammer(x, y):
    return [box((x, y + .14, 0), (.6, .28, .5), GOLD, .04, mat="metal"), box((x + .06, y + .8, 0), (.15, 1.15, .15), "#A5653C", .03, rot=(Z, -7)), box((x + .13, y + 1.4, 0), (.74, .32, .34), GOLD, .05, mat="metal", rot=(Z, -7))]


def jar(x, y, k=1.0):
    o = V((x, y, 0))
    return [cyl(o, o + Y * .14 * k, .34 * k, "#8D93A3", mat="metal"), cyl(o + Y * .14 * k, o + Y * .82 * k, .27 * k, CYAN, mat="glow"), cyl(o + Y * .82 * k, o + Y * 1.0 * k, .34 * k, "#8D93A3", mat="metal"), dome(o + Y * 1.0 * k, (.2 * k, .16 * k, .2 * k), 10, 5, 0).solid("#8D93A3", "metal"),
            [cyl(o + V((math.cos(a) * .3 * k, .1 * k, math.sin(a) * .3 * k)), o + V((math.cos(a) * .3 * k, .85 * k, math.sin(a) * .3 * k)), .03 * k, "#8D93A3", n=5, mat="metal") for a in (PI / 4 + PI / 2 * i for i in range(4))]]


def ivy(x, y, n, reach):
    p = []
    for i in range(n):
        u = i / n
        c = V((x + (random.random() - .5) * .9 * (1 - u * .5), y - u * reach + .25 * random.random(), .1 + .35 * random.random()))
        s = .3 + .16 * random.random()
        p.append(plate([(0, -s), (s * .62, -s * .1), (s * .36, s * .6), (0, s), (-s * .36, s * .6), (-s * .62, -s * .1)], c, V((random.random() - .5, .5 * random.random(), 1)), .05, ["#4F8A35", "#6FA83C", "#8FC24A"][i % 3], .015))
    return p


right = [put([table(), wrench(-.9, 1.82), hammer(.5, 1.82)], 9.4, -6.6, -58), put(chest(), 9.0, -5.3, -50), put([chest(1.3, .8, .9)], 11.2, -3.4, -75)]
left = [put([[box((s * 1.7, 3.2, 0), (.3, 6.4, 1.1), WOOD, .05) for s in (-1, 1)], [box((0, y, 0), (3.6, .2, 1.2), shade(WOOD, 1.12), .04) for y in (1.7, 3.4, 5.1, 6.4)], jar(-.7, 3.5, 1.25), jar(.75, 1.8, .9), box((.55, 3.75, 0), (.6, .5, .6), WOOD, .05), box((-.8, 2.1, 0), (.9, .6, .7), shade(WOOD, .9), .05),
              [cyl((.2 + .4 * i, 5.2, 0), (.2 + .4 * i, 5.75, 0), .16, k, n=8, mat="paint") for i, k in enumerate(("#C8372C", "#EFE3D0", "#2FA39A"))], ivy(-1.3, 7.0, 20, 2.6), ivy(1.5, 6.9, 9, 1.2)], -9.3, -7.4, 55),
        put(chest(2.0, 1.2, 1.2), -8.4, -5.3, 40), put(chest(1.4, .9, 1.0), -10.6, -3.6, 70)]
# ladder and barrels far behind, a rack of training swords: he is a training robot
far = [put([[box((s * .42, 2.9, 0), (.14, 5.8, .14), WOOD, .03) for s in (-1, 1)], [box((0, .5 + .55 * i, 0), (.8, .1, .1), shade(WOOD, 1.1), .02) for i in range(10)]], -4.8, -14.3, 0),
       [put([lathe((0, 0, 0), Y, [(.5, 0), (.68, .55), (.68, .9), (.5, 1.45), (0, 1.45)], 12).solid(lambda r, c, p: shade(WOOD, .8 + .12 * (c % 3))), ring((0, .35, 0), Y, .6, .08, .12, IRON, n=14), ring((0, 1.1, 0), Y, .6, .08, .12, IRON, n=14)], x, z, 0) for x, z in ((5.2, -13.6), (6.6, -13.0), (-6.9, -12.8))],
       put([box((0, 1.0, 0), (2.4, .16, .3), BEAM, .03), box((0, 2.3, 0), (2.4, .16, .3), BEAM, .03), [box((s * 1.15, 1.4, 0), (.18, 2.8, .3), BEAM, .03) for s in (-1, 1)],
            [[box((-.8 + .52 * i, 1.9, .16), (.13, 1.7, .08), "#C98F4E", .02), box((-.8 + .52 * i, 1.12, .16), (.4, .1, .12), GOLD, .02, mat="metal")] for i in range(4)]], 2.2, -14.4, 0)]
rig.node("things", (0, 0, 0), [right, left, far])

# ---------------------------------------------------------------- lanterns: pivot where the chain is fixed
LAMP = [(-4.3, 8.6, -7.4), (4.9, 8.6, -8.2), (-8.6, 8.6, -4.4), (0.4, 9.4, -13)]
for i, (x, y, z) in enumerate(LAMP):
    o, b = V((x, y, z)), V((x, y - (3.3 if i < 2 else 3.6), z))
    rig.node(f"lamp_{i}", o, [cyl(o, b + Y * .5, .035, IRON, n=5), ring(b + Y * .5, X, .12, .05, .06, GOLD, n=8), lathe(b, Y, [(.62, 0), (.34, .3), (.14, .44), (0, .44)], 6).solid(lambda r, c, p: shade(GOLD, .7), "metal"),
                              lathe(b - Y * .8, Y, [(.3, 0), (.42, .8), (0, .8)], 6).solid("#FFC25C", "glow"), [cyl(b + V((math.cos(a) * .45, 0, math.sin(a) * .45)), b + V((math.cos(a) * .32, -.82, math.sin(a) * .32)), .045, shade(GOLD, .6), n=5, mat="metal") for a in (PI / 3 * k for k in range(6))],
                              lathe(b - Y * .98, Y, [(.2, 0), (.42, .1), (.42, .2), (0, .2)], 6).solid(shade(GOLD, .7), "metal"), ball(b - Y * 1.05, .1, GOLD, "metal", 6)])
rig.export(ao=1.4, path=os.path.join(OUT, "manechin", "hall.glb"))
