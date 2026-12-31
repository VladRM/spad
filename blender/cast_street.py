"""What the street throws at him (src/drum/art/cast/chimney.ts, lantern.ts): a brick chimney, a turret top, its weathercock, a street clock, a long factory chimney,
the ledge they stood on, the rubble they land in, a ball of scrap and lamps, the brass cage of a hanging lantern -> public/models/joc/drum/cast-street.glb
    /opt/homebrew/bin/blender -b -P blender/cast_street.py
Every node is authored round its own origin and put aside. What falls looks to -z (towards him). Materials as in drum_things.py."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

BRICK, BRICK2, BRICK3, MORTAR = "#D0704C", "#B8583E", "#E08A5C", "#7A4A52"
CREAM, TEAL, TEAL2, PLUM, PLUM2 = "#F6E6C4", "#2F9C94", "#237A7C", "#6A3F78", "#48305E"
BRONZE, BRASS, INK, RED, WOOD = "#B0702E", "#EDB04C", "#2A2538", "#E2483E", "#8A4E38"
rig, G = Rig("drum/cast-street"), {}


def node(name, parts):
    i = len(G)
    G[name] = o = V((i % 4 * 30.0, 12 + i // 4 * 14.0, 0))
    rig.node(name, o, move(flat(parts), o))


def cheap(c, size, col):
    """a brick without chamfers: there are many"""
    (x, y, z), (a, b, d) = c, (q / 2 for q in size)
    v = [(x + i * a, y + j * b, z + k * d) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    return Part(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], col)


def courses(w, d, y0, y1, rows):
    """bricks round a square shaft, every second row shifted"""
    out, h = [], (y1 - y0) / rows
    for r in range(rows):
        y = y0 + h * (r + .5)
        for face, (span, at) in enumerate(((w, d), (d, w), (w, d), (d, w))):
            n = 3 if span > 1 else 2
            cuts = [-span / 2] + [-span / 2 + span * (i + (.5 if r % 2 else 0)) / n for i in range(0 if r % 2 else 1, n)] + [span / 2]
            for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
                m, s = (a + b) / 2, b - a - .035
                z = at / 2 - .03
                c, size = [((m, y, -z), (s, h - .035, .1)), ((z, y, m), (.1, h - .035, s)), ((m, y, z), (s, h - .035, .1)), ((-z, y, m), (.1, h - .035, s))][face]
                out.append(cheap(c, size, (BRICK, BRICK2, BRICK, BRICK3)[(r * 3 + i + face) % 4]))
    return out


# ================================================================ the chimney of a house: 1.45 high with its cowl
node("brick", [
    box((0, .55, 0), (1.04, 1.0, .82), MORTAR, .02), courses(1.14, .92, .14, .98, 4),
    box((0, .07, 0), (1.3, .15, 1.08), PLUM2, .05), box((0, 1.04, 0), (1.34, .14, 1.12), CREAM, .05), box((0, 1.14, 0), (1.12, .08, .92), CREAM, .03),
    # two pots, one with its teal hat
    lathe((-.28, 0, 0), Y, [(.2, 1.16), (.16, 1.42), (.2, 1.46), (.2, 1.52), (.12, 1.52)], 10, False).solid(lambda r, c, p: BRICK3 if r < 2 else CREAM, "paint", True),
    lathe((.27, 0, 0), Y, [(.19, 1.16), (.17, 1.36), (.17, 1.4)], 10).solid(PLUM, "paint", True),
    [box((.27 + x, 1.47, z), (.045, .16, .045), BRONZE, .01, mat="metal") for x in (-.12, .12) for z in (-.12, .12)],
    lathe((.27, 0, 0), Y, [(.34, 1.53), (.3, 1.6), (.16, 1.72), (0, 1.78)], 10).solid(TEAL, "paint", True), ball((.27, 1.81, 0), .065, BRASS, "metal", 8),
])
# ================================================================ the top of a turret; the weathercock stands on it at y = 1.3
win = lambda a: turn([plate(rect(.3, .36, .12), (0, .36, -.62), -Z, .05, BRASS, .015, Y, "metal"), plate(rect(.2, .26, .09), (0, .36, -.67), -Z, .03, "#FFD98A", .01, Y, "glow")], Y, a)
node("turret", [
    lathe((0, 0, 0), Y, [(.68, 0), (.7, .1), (.6, .14), (.6, .58), (.68, .62)], 8).solid(lambda r, c, p: PLUM if r < 1 else CREAM), win(0), win(90), win(-90),
    lathe((0, 0, 0), Y, [(.84, .6), (.82, .68), (.5, .88), (.24, 1.14), (.07, 1.32)], 10).solid(lambda r, c, p: PLUM if r < 1 else (TEAL if (r + c) % 2 else TEAL2)),
    ball((0, 1.35, 0), .1, BRASS, "metal", 10),
])
# ================================================================ the weathercock, standing on y = 0, seen from its side; turns about y
node("cock", [
    cyl((0, 0, 0), (0, .24, 0), .035, BRONZE, n=8, mat="metal"), box((0, .1, 0), (.5, .045, .045), BRONZE, .01, mat="metal"),
    plate([(-.34, .36), (-.14, .24), (.12, .24), (.26, .36), (.3, .5), (.42, .54), (.3, .6), (.24, .7), (.12, .68), (.1, .5), (-.1, .46), (-.2, .62), (-.34, .74), (-.48, .72), (-.4, .62), (-.52, .56), (-.4, .52), (-.5, .42)], (0, 0, -.045), Z, .09, BRASS, .02, Y, "metal", True),
    plate([(.14, .69), (.14, .8), (.19, .74), (.23, .82), (.26, .7)], (0, 0, -.035), Z, .07, RED, .015, Y, "paint", True),
    ball((.22, .59, -.06), .035, INK, "joint", 6), ball((.22, .59, .06), .035, INK, "joint", 6),
])
# ================================================================ the street clock: 1.4 across, on its rim at y = 0, its face to -z
C0 = V((0, .72, 0))
hand = lambda a, l, w: turn([box((0, .72 + l / 2 - .04, -.34), (w, l, .03), INK, .008)], Z, a, C0)
node("clock", [
    cyl((0, .72, -.24), (0, .72, .24), .68, PLUM, n=18, bevel=.07), ring((0, .72, -.24), Z, .55, .15, .14, BRASS, "metal", 20), ring((0, .72, .24), Z, .55, .13, .1, BRONZE, "metal", 20),
    lathe((0, .72, -.25), -Z, [(.57, 0), (.55, .045), (0, .06)], 20, False).solid("#FFF0CC", "glow"),
    [turn([box((0, 1.19, -.32), (.05 if i % 3 else .09, .09 if i % 3 else .15, .02), INK, .006)], Z, 30 * i, C0) for i in range(12)],
    hand(58, .34, .09), hand(-62, .48, .065), ball((0, .72, -.36), .07, RED, "paint", 10),
    # the foot it lost and the arm it hung by
    box((0, .05, 0), (.62, .14, .44), PLUM2, .04), tube([(0, 1.38, 0), (.02, 1.52, 0), (.2, 1.6, 0), (.4, 1.5, 0)], [.07, .06, .045], BRONZE, "metal", 6, 8),
    ball((0, 1.45, 0), .1, BRASS, "metal", 8), bolts((0, .72, -.31), -Z, .625, 6, .05, 30),
])
# ================================================================ the long chimney of a works: 3.2 long about y = 0, its crown at +y
prof = [(.6, -1.6), (.57, -1.2), (.5, 1.3)]
rad = lambda y: .6 - (.1 * (y + 1.6) / 2.9)
brickband = [lathe((0, 0, 0), Y, [(rad(y) + .02, y), (rad(y + .24) + .02, y + .24)], 12, False).solid(lambda r, c, p, j=j: (BRICK, BRICK2, BRICK, BRICK3)[(c * 3 + j) % 4]) for j, y in enumerate([-1.45 + .26 * i for i in range(11)])]
node("long", [
    lathe((0, 0, 0), Y, prof, 12).solid(MORTAR), brickband,
    lathe((0, 0, 0), Y, [(.66, -1.6), (.7, -1.54), (.7, -1.34), (.61, -1.28)], 12).solid(PLUM2),
    [ring((0, y, 0), Y, rad(y) + .02, .065, .17, c, m, 16) for y, c, m in ((-.55, CREAM, "paint"), (.72, CREAM, "paint"))],
    [[ring((0, y, 0), Y, rad(y) + .02, .05, .09, BRASS, "metal", 16), bolt((0, y, -rad(y) - .08), -Z, .06, BRASS)] for y in (.1, -1.0)],
    lathe((0, 0, 0), Y, [(.52, 1.26), (.68, 1.34), (.7, 1.56), (.6, 1.62), (.42, 1.62), (.4, 1.45)], 14, False).solid(lambda r, c, p: CREAM if r < 3 else INK),
    lathe((0, 0, 0), Y, [(.42, 1.46), (0, 1.47)], 14, False).solid("#15101E", "joint"),
    # a vent with a teal hat on each flank: lying down, one of them stands up (nothing to jump over)
    [[lathe((0, .5, 0), X * k, [(.2, .42), (.16, .8), (.22, .83), (.22, .9)], 8).solid(lambda r, c, p: BRICK3 if r < 1 else CREAM), lathe((0, .5, 0), X * k, [(.34, .93), (.24, 1.04), (0, 1.14)], 8).solid(TEAL), ball((k * 1.16, .5, 0), .07, BRASS, "metal", 8)] for k in (-1, 1)],
])
# ================================================================ the ledge it stood on: wall at x = 0, out to x = -1.5, its top at y = 0
tile = [box((-1.42 + .28 * i, -.02 + .03 * i, z + (.11 if i % 2 else 0)), (.34, .07, .4), TEAL if (i + j) % 2 else TEAL2, .025, rot=(Z, 5)) for i in range(5) for j, z in enumerate((-.62, -.2, .22, .62))]
node("perch", [
    box((-.72, -.16, 0), (1.5, .2, 1.7), WOOD, .05), move(tile, (0, -.14, 0)), box((-1.5, -.18, 0), (.14, .2, 1.8), CREAM, .04),
    # it is propped up from the pavement
    box((-.14, -2.4, 0), (.24, 4.45, .24), WOOD, .04), box((-.14, -4.42, 0), (.44, .3, .44), PLUM2, .05),
    [[box((-.55, -.5, z), (1.25, .14, .16), WOOD, .03, rot=(Z, -34)), box((-.08, -.55, z), (.16, .8, .18), PLUM2, .03), bolt((-1.02, -.26, z - .09), -Z, .05, BRASS)] for z in (-.6, .6)],
])
# ================================================================ the rubble it lands in: low and wide
random.seed(3)
node("rubble", [
    [box((math.cos(a) * r, .07 + .03 * (i % 3), math.sin(a) * r * .75), (.3, .15, .18), (BRICK, BRICK2, BRICK3, CREAM, PLUM2)[i % 5], .03, rot=(V((random.uniform(-1, 1), 1, random.uniform(-1, 1))), random.uniform(-70, 70)))
     for i, (a, r) in enumerate((i * 2.4, .52 + .16 * random.random()) for i in range(14))],
    lathe((0, 0, 0), Y, [(.72, 0), (.5, .08), (0, .12)], 9, False).solid(MORTAR),
])
# ================================================================ a ball of scrap and stolen lamps, radius .6
random.seed(5)
dirs = []
for i in range(12):
    y = 1 - 2 * (i + .5) / 12
    q = math.sqrt(1 - y * y)
    dirs.append(V((math.cos(i * 2.39996) * q, y, math.sin(i * 2.39996) * q)))
junk = [geode((0, 0, 0), .46, 1).solid(lambda r, c, p: (PLUM2, PLUM, INK)[r % 3])]
for i, d in enumerate(dirs):
    p = d * .47
    if i % 4 == 0:
        junk += [ball(p * 1.08, .13, "#E4DAFF", "glow", 6), ring(p, d, .1, .05, .1, BRASS, "metal", 6)]
    elif i % 4 == 1:
        junk.append(box(p, (.3, .24, .18), (TEAL, BRICK, CREAM)[i // 4 % 3], .04, rot=(V((d.y, d.z, d.x)), 30 + i * 17)))
    elif i % 4 == 2:
        junk += [ring(p, d, .09, .09, .09, BRONZE, "metal", 6), bolt(p + d * .06, d, .06, BRASS)]
    else:
        junk.append(horn([p * .8, p * 1.2, p * 1.34 + V((0, .08, 0))], [.09, .06, .0], BRASS, 3, poly(4), gap=0, h=.01, mat="metal"))
node("junk", junk)


# ================================================================ the cage of a lantern (the glass, radius .5, is drawn by a shader)
R = .52


def strap(a, lat0, lat1, seg, w, t, col):
    v, f, s = [], [], V((math.cos(a), 0, -math.sin(a)))
    for i in range(seg + 1):
        l = math.radians(lat0 + (lat1 - lat0) * i / seg)
        d = V((math.sin(a) * math.cos(l), math.sin(l), math.cos(a) * math.cos(l)))
        v += [d * (R - .004) - s * w / 2, d * (R + t) - s * w * .38, d * (R + t) + s * w * .38, d * (R - .004) + s * w / 2]
    for i in range(seg):
        for j in range(4):
            f.append((i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j))
    return Part(v, f, col, "metal", [EDGE if k % 4 in (0, 2) else TOP for k in range(len(f))], smooth=True)


node("cage", [
    [strap(PI * i / 3 + PI / 6, -58, 58, 7, .07, .035, BRONZE) for i in range(6)],
    lathe((0, 0, 0), Y, [(R + .004, -.04), (R + .05, -.026), (R + .05, .026), (R + .004, .04)], 16, False).solid(BRASS, "metal", True),
    lathe((0, 0, 0), Y, [(.36, .38), (.46, .39), (.44, .45), (.3, .5), (.22, .62), (.09, .68), (.07, .72)], 12, False).solid(lambda r, c, p: BRASS if r < 2 else BRONZE, "metal", True),
    ring((0, .8, 0), Z, .055, .04, .06, BRASS, "metal", 10),
    lathe((0, 0, 0), Y, [(.36, -.38), (.4, -.45), (.3, -.52), (.13, -.6), (.06, -.62), (.09, -.68), (0, -.74)], 12, False).solid(lambda r, c, p: BRASS if r in (0, 4, 5) else BRONZE, "metal", True),
])
# ================================================================ the robber: a coral beetle of the ladder pair's kind, sitting on y = 0, looking to -z. Its pupils, arms, brows and feelers live by themselves
CORAL, RUST, CREAM2, WHITE_ = "#F0813F", "#A8481F", "#FFE7C2", "#FFF8EC"
node("bug", [
    dome((0, .27, .05), (.34, .28, .3), 10, 5).solid(CORAL, "paint", True), dome((0, .25, -.05), (.25, .22, .23), 8, 4).solid(CREAM2, "paint", True),
    dome((0, .64, -.04), (.37, .28, .29), 10, 5).solid(CORAL, "paint", True), dome((0, .73, 0), (.3, .24, .25), 8, 4).solid(RUST, "paint", True),
    [ball((x, .69, -.27), .175, WHITE_, "glow", 10) for x in (-.165, .165)],
    [ball((x, .07, -.3), (.13, .09, .17), RUST, "paint", 6) for x in (-.2, .2)],
])
node("bugeye", [ball((0, 0, 0), (.082, .092, .05), INK, "joint", 8), ball((-.025, .032, -.045), .022, WHITE_, "glow", 5)])
# a limb one long, from its root down, with a mitten
node("bugarm", [lathe((0, 0, 0), Y, [(.06, 0), (.05, -.8)], 5, False).solid(RUST, "paint", True), ball((0, -.86, 0), (.11, .16, .11), CORAL, "paint", 6)])
# ================================================================ the lamp it stole: white, so that the game tints it violet and later warm; a brass cap and ring
node("lamp", [
    ball((0, 0, 0), .25, "#FFFFFF", "glow", 10), ring((0, 0, 0), Y, .245, .025, .05, BRASS, "metal", 12),
    lathe((0, 0, 0), Y, [(.14, .2), (.12, .29), (.05, .31), (0, .36)], 8).solid(BRONZE, "metal", True), lathe((0, 0, 0), Y, [(0, -.31), (.1, -.27), (.12, -.21)], 8).solid(BRONZE, "metal", True),
])
rig.export(ao=.6, floor=False, cull=False)
for name, (_, _, parts) in rig.nodes.items():
    print("  ", name, sum(len(f) - 2 for p in parts for f in p.f))
