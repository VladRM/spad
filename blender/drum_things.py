"""Things on the road to the guards (src/drum): glass globes in brass cages, striped insulator posts, a bent pole with its torn cable, the broken wing of a windmill on a crooked stump,
the golden rings of the ball of lightning, splinters -> public/models/joc/drum/things.glb
    /opt/homebrew/bin/blender -b -P blender/drum_things.py
Game axes (x right, y up, z to the camera), see kit.py. Every node is authored round its own origin and put aside; src/drum/art/things-solid.ts melts each into one geometry
and draws many of it at once. The material name says what a face is: paint joint metal glow, and here hot (gold in danger), cloth (canvas, flutters), live (lit by the current), wood."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GREEN, CREAM, INK = "#1E7A5C", "#F2E2C0", "#2A2538"
BRONZE, BRASS, GOLD = "#B0702E", "#E2A040", "#FFC02C"
WOOD, WOOD2, WOOD3, PALE_ = "#8A4E38", "#74402F", "#9E6044", "#C99B6E"
STONE, STONE2, CANVAS, SAND, PATCH, CHINA = "#8A8098", "#6F667F", "#E3CFA2", "#B98E62", "#6C78C9", "#F3ECF7"
for n, m, r in (("hot", 0, .4), ("cloth", 0, .95), ("live", 0, .3), ("wood", 0, .85)):
    material(n, m, r)
rig, G = Rig("drum/things"), {}


def node(name, parts):
    i = len(G)
    G[name] = o = V((i % 4 * 30.0, 12 + i // 4 * 14.0, 0))
    rig.node(name, o, move(flat(parts), o))


def mat(name, parts):
    parts = flat(parts)
    for p in parts:
        p.mat = name
    return parts


def rough(parts, k=.02, f=2.7):
    """nothing here is quite straight"""
    return deform(parts, lambda q: q + V((noise.noise(q * f), noise.noise(q * f + V((7, 1, 3))), noise.noise(q * f + V((2, 9, 5))))) * k)


# ================================================================ the globe: glass (drawn by a shader, radius R) in a brass cage
R = .56


def strap(a, lat0, lat1, seg, w, t, col, r=R):
    """flat band that follows a meridian"""
    v, f = [], []
    s = V((math.cos(a), 0, -math.sin(a)))
    for i in range(seg + 1):
        l = math.radians(lat0 + (lat1 - lat0) * i / seg)
        d = V((math.sin(a) * math.cos(l), math.sin(l), math.cos(a) * math.cos(l)))
        v += [d * (r - .004) - s * w / 2, d * (r + t) - s * w * .38, d * (r + t) + s * w * .38, d * (r - .004) + s * w / 2]
    for i in range(seg):
        for j in range(4):
            f.append((i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j))
    return Part(v, f, col, "metal", [EDGE if k % 4 in (0, 2) else TOP for k in range(len(f))], smooth=True)


node("globe", [
    [strap(PI * i / 3 + PI / 6, -56, 56, 7, .085, .034, BRONZE) for i in range(6)],
    lathe((0, 0, 0), Y, [(R + .004, -.04), (R + .045, -.026), (R + .045, .026), (R + .004, .04)], 18, False).solid(BRASS, "metal", True),
    # lid: a wide brim, a small dome, a ball, a hook that caught nothing
    lathe((0, 0, 0), Y, [(.345, .425), (.385, .43), (.385, .475), (.33, .515), (.2, .60), (.095, .635), (.075, .675), (.1, .70)], 14, False).solid(lambda r, c, p: BRASS if r in (0, 1) else BRONZE, "metal", True),
    ball((0, .745, 0), .088, BRASS, "metal", 8),
    tube([(0, .81, 0), (0, .90, 0), (.075, .955, 0), (.13, .90, 0), (.10, .845, 0)], [.024, .024, .02, .012], BRONZE, "metal", 4, 6),
    # dish below with a drop
    lathe((0, 0, 0), Y, [(.385, -.43), (.385, -.475), (.31, -.53), (.15, -.60), (.07, -.63), (.085, -.665), (.06, -.72), (0, -.745)], 14, False).solid(lambda r, c, p: BRASS if r in (0, 5, 6) else BRONZE, "metal", True),
])

# ================================================================ insulator post of the net, 3.1 high; wires come off towards -x
twist = lathe((0, 0, 0), Y, [(.19 - .02 * i / 7, .74 + .98 * i / 7) for i in range(8)], 12, False).deform(lambda q: Matrix.Rotation((q.y - .74) * 2.6, 3, Y) @ q)
shaft = Part(twist.v, twist.f, [CREAM if c % 6 < 3 else GREEN for r, c in twist.cell], "paint", smooth=True, orient=False)
node("post", rough([
    box((0, .15, 0), (.86, .3, .86), STONE, .06, (.93, .93)),
    box((0, .50, 0), (.56, .42, .56), BRONZE, .05, (.72, .72), "metal"), bolt((-.255, .50, 0), -X, .085, BRASS), bolt((0, .50, .255), Z, .085, BRASS),
    lathe((0, 0, 0), Y, [(.25, .69), (.25, .75), (.19, .78)], 12, False).solid(BRASS, "metal", True),
    shaft,
    lathe((0, 0, 0), Y, [(.17, 1.70), (.27, 1.72), (.27, 1.90), (.2, 1.95), (.13, 1.97)], 12, False).solid(lambda r, c, p: BRASS if r == 1 else BRONZE, "metal", True),
    lathe((0, 0, 0), Y, [(.12, 1.96), (.12, 2.06)], 10, False).solid(INK, "joint", True),
], .012) + [
    # two plates of china, warm from the current
    [mat("live", lathe((0, 0, 0), Y, [(.12, y - .10), (.28, y - .055), (.30, y), (.28, y + .055), (.12, y + .10)], 14, False).solid(CHINA, "live", True)) for y in (2.17, 2.41)],
    lathe((0, 0, 0), Y, [(.12, 2.50), (.23, 2.53), (.25, 2.60), (.25, 2.68), (.16, 2.75), (.09, 2.78), (.09, 2.84), (0, 2.85)], 12, False).solid(lambda r, c, p: INK if r == 5 else BRONZE, "metal", True),
    ball((0, 2.95, 0), .135, BRASS, "metal", 12),
    # knobs the wires are tied to
    [[lathe((0, y, 0), -X, [(.05, .1), (.08, .2), (.05, .27)], 7, False).solid(CHINA, "live", True), lathe((0, y, 0), -X, [(.045, .26), (.045, .33), (0, .34)], 7, False).solid(BRASS, "metal", True)] for y in (.98, 1.42, 1.82)],
    [lathe((0, y, 0), -X, [(.06, .1), (.05, .33), (0, .34)], 7, False).solid(BRASS, "metal", True) for y in (.52, 2.29, 2.62)],
])

# ================================================================ bent pole of the torn cable; it leans over the road (-x), the cable comes off at (-.42, 1.60)
knee = [(0, 0, 0), (.02, .9, 0), (-.03, 1.5, 0), (-.30, 2.0, .03), (-.78, 2.42, .05)]
node("pole", [
    rough(box((0, .13, 0), (.8, .26, .8), STONE2, .06, (.88, .88)), .02),
    mat("wood", rough(sweep(knee, [.17, .155, .15, .13, .12], 8, poly(8), smooth=1).solid(lambda r, c, p: shade(WOOD, .82 + .3 * (c % 3) / 2), "wood"), .025)),
    # iron shoe, hazard band
    lathe((0, 0, 0), Y, [(.20, .24), (.23, .3), (.21, .5), (.18, .54)], 10, False).solid(BRONZE, "metal", True),
    [lathe((.012 * i, 0, 0), Y, [(.166, .72 + .15 * i), (.176, .74 + .15 * i), (.174, .86 + .15 * i), (.162, .88 + .15 * i)], 10, False).solid(GOLD if i % 2 == 0 else INK, "paint", True) for i in range(4)],
    # splinters at the knee, where it broke
    mat("wood", [horn([(-.02 + x, 1.66, z), (.06 + x, 1.86, z * 1.6), (.12 + x, 2.02 + h, z * 2)], [.05, .035, .0], PALE_, 2, poly(3)) for x, z, h in ((.05, .07, .08), (.08, -.04, .0), (.0, .13, -.08))]),
    # cross arm with china bells
    mat("wood", box((-.62, 2.30, .05), (.16, .16, 1.5), WOOD2, .03)), turn([
        lathe((-.60, 2.38, z), Y, [(.03, 0), (.10, .02), (.10, .08), (.06, .11), (.085, .15), (.05, .21), (0, .23)], 9, False).solid(CHINA, "live", True) for z in (-.52, .56)], Z, 8, (-.6, 2.3, 0)),
    ring((-.45, 2.15, .04), (-.75, .8, .03), .135, .035, .12, BRASS, "metal", 10),
    # clamp that still holds the cable
    ring((-.03, 1.52, 0), Y, .15, .04, .16, BRASS, "metal", 10), cyl((-.12, 1.52, 0), (-.42, 1.60, 0), .10, BRONZE, .13, 10, .03, "metal"),
])
# torn end of the cable: ferrule, core, copper hairs; it looks along +z
hair = [(.25, .1), (.9, -.2), (1.7, .15), (2.6, -.1), (3.4, .2), (4.3, 0), (5.3, -.15)]
node("plug", [
    cyl((0, 0, -.16), (0, 0, .10), .215, BRASS, .20, 10, .03, "metal"), cyl((0, 0, .08), (0, 0, .20), .13, INK, .10, 8, .02, "joint"),
    [sweep([(0, 0, .16), (math.cos(a) * .09, math.sin(a) * .09, .3), (math.cos(a + b) * .24, math.sin(a + b) * .24, .42 + .1 * math.sin(a * 5))], [.028, .02, .008], 3, poly(3)).solid("#F29A54", "metal") for a, b in hair]])

# ================================================================ the mill: crooked stump with a hub, and its last wing. The wing lies along +x from its hub, its broad side in x/y (y up), 7.4 long
EYE = 1.76          # height of the hub
trunk = [(.10, 0, .05), (.02, .5, .02), (-.04, 1.1, 0), (0, EYE - .16, 0)]
node("mill", [
    mat("wood", rough([sweep(trunk, [.46, .27, .22, .27], 6, poly(9), smooth=1).solid(lambda r, c, p: shade(WOOD2, .78 + .34 * ((c * 5) % 4) / 3), "wood"),
        # roots
        [horn([(math.cos(a) * .22, .34, math.sin(a) * .22), (math.cos(a) * .52, .12, math.sin(a) * .52), (math.cos(a) * l, -.04, math.sin(a) * l)], [.15, .12, .04], shade(WOOD2, .8 + .08 * i), 3, poly(5), gap=0, h=.01) for i, (a, l) in enumerate(((.3, .95), (1.5, .8), (2.6, .9), (3.9, .85), (5.2, .95)))],
        # what is left of the house of the mill
        box((.95, .26, -.62), (1.5, .16, .22), WOOD, .03, rot=(V((.2, .3, 1)), 17)), box((.62, .5, .5), (.18, 1.2, .16), WOOD3, .03, rot=(V((.4, 0, 1)), -38))], .03)),
    ring((-.02, 1.0, 0), (0, 1, .06), .235, .05, .15, BRONZE, "metal", 12), bolt((-.02, 1.0, .28), Z, .05, BRASS),
    cyl((0, EYE - .2, 0), (0, EYE - .06, 0), .33, BRONZE, .30, 14, .04, "metal"), cyl((0, EYE - .07, 0), (0, EYE + .02, 0), .19, INK, n=10, mat="joint"),
    [rough(box((x, .1, z), (s, s * .7, s * .9), STONE2, .05, rot=(V((x, 1, z)), 40 * x)), .03) for x, z, s in ((-.55, .5, .34), (.35, .85, .24), (1.3, .3, .3))],
])
half = lambda x: .20 + .26 * min(1, max(0, (x - .5) / 5.6))          # half breadth of the wing
boards, n = [], 4
for i in range(n):
    a, b = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
    end = 7.05 + (.32, -.18, .28, -.05)[i]
    xs = [-.75 + .1 * (i % 2), 1.6, 3.8, 5.6, end - .3]
    low, up = [(x, a * half(x) + .012) for x in xs], [(x, b * half(x) - .012) for x in xs]
    m = (low[-1][1] + up[-1][1]) / 2
    tip = [(end - .02, low[-1][1] + .05), (end - .16, m - .01), (end + (.1 if i % 2 else -.05), up[-1][1] - .04)]      # broken, not sawn
    boards.append(plate(low + tip + up[::-1], (0, 0, -.035), Z, .07, shade((WOOD, WOOD3, WOOD2, WOOD)[i], 1 + .06 * (i % 2)), .016, back=True, mat="wood"))
band = lambda x, w=.17: [box((x, 0, 0), (w, half(x) * 2 + .09, .15), BRONZE, .03, mat="metal"), bolt((x, half(x) * .78, .075), Z, .042, BRASS), bolt((x, -half(x) * .78, .075), Z, .042, BRASS)]
gold = lambda s: plate([(q[0] * s, q[1]) for q in ([(.42, -.055), (6.75, -.085), (6.62, 0), (6.8, .085), (.42, .055)][::1 if s > 0 else -1])], (0, 0, .036 * s), Z * s, .035, GOLD, .015, mat="hot")
# lattice on the trailing edge (up) with what is left of the canvas; nothing hangs below, into the way of somebody who squats
slat = [box((x, half(x) + .20 + h / 2, 0), (.075, h + .44, .055), WOOD3 if i % 2 else PALE_, .015, mat="wood") for i, (x, h) in enumerate(((2.1, .28), (2.95, .36), (3.8, .30), (4.65, .44), (5.5, .34), (6.3, .12)))]
rail = [box((4.35, half(4.3) + .36, .0), (4.7, .06, .06), WOOD2, .015, mat="wood", rot=(Z, 1.8))]


def sail(x0, x1, cols, rows, edge, colour):
    """torn canvas between the slats; the shader makes it flutter"""
    v, f, c = [], [], []
    for j in range(rows + 1):
        for i in range(cols + 1):
            x, k = x0 + (x1 - x0) * i / cols, j / rows
            v.append((x + .06 * noise.noise(V((i * 1.7, j, 1))), half(x) - .03 + k * edge[i], .045 + .05 * math.sin(i * 2.1) * k))
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i
            f.append((a, a + 1, a + cols + 2, a + cols + 1))
            c.append(colour(i, j))
    return Part(v, f, c, "cloth", smooth=True, orient=False)


node("wing", [boards, [band(x) for x in (.55, 2.45, 4.4, 6.1)], gold(1), gold(-1), slat, rail,
    sail(1.95, 3.95, 10, 3, [.30, .46, .50, .42, .26, .34, .50, .56, .50, .34, .10], lambda i, j: PATCH if i in (4, 5, 6) and j == 0 else SAND if i % 5 == 1 else CANVAS), sail(4.5, 6.4, 10, 3, [.36, .58, .64, .60, .44, .30, .42, .46, .34, .16, .08], lambda i, j: SAND if i % 5 == 3 else CANVAS),
    # hub: a brass boss that turns with the wing
    cyl((0, 0, -.2), (0, 0, .2), .30, BRONZE, n=14, bevel=.05, mat="metal"), cyl((0, 0, .18), (0, 0, .25), .19, BRASS, n=12, bevel=.03, mat="metal"), cyl((0, 0, -.18), (0, 0, -.25), .19, BRASS, n=12, bevel=.03, mat="metal"),
    # counterweight
    mat("wood", box((-.82, 0, 0), (.5, .34, .2), WOOD2, .04))])

# ================================================================ small things
node("ring", mat("hot", lathe((0, 0, 0), Z, [(.95, -.04), (1.045, -.07), (1.045, .07), (.95, .04), (.95, -.04)], 30, False).solid(GOLD, "hot", True)))
node("chip", loft([[(0, -1, 0)], [(.55, -.1, .12), (.05, .1, .5), (-.5, -.05, .1), (-.05, .05, -.45)], [(.1, 1, 0)]]).solid("#FFFFFF", "paint"))
rig.export(ao=.8, floor=False, cull=False)
for name, (_, _, parts) in rig.nodes.items():
    print("  ", name, sum(len(f) - 2 for p in parts for f in p.f))
