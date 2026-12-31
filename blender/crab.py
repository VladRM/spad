"""Level 2: the vain emerald crab -> public/models/joc/crab.glb
    /opt/homebrew/bin/blender -b -P blender/crab.py
Game axes, see kit.py. src/joc/art/crab.ts moves it: the feet stand still and the legs follow the body (two-bone reach),
the claws are moved freely and the arms (authored along x) are turned and stretched to meet them.
Armour that can come off: plate_0..6 (a gold hexagon with the green plate under it) and extra_0..3."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GREEN, CREAM, DARK = "#07705F", C.crabCream, "#074C45"
GOLD = "#F0AE34"
UNDER = "#A9BCC6"
rig = Rig("crab")


def as_paint(parts):
    """joint-coloured cores drawn with the paint material: one draw call per leg piece"""
    for p in flat(parts):
        if p.mat == "joint":
            p.mat = "paint"
    return parts


# ---------------------------------------------------------------- body: a wide hull of hexagons, green above, cream below
B = V((0, 2.6, 0))
hull = geode(B, (2.3, 1.3, 1.65), 2)


def shape(p):
    q = p - B
    k = 1 - .2 * max(0, -q.y)                              # belly narrower, back a little flatter
    return B + V((q.x * k, q.y * (.9 if q.y > 0 else 1), q.z * k + .05 * q.y))


hull = hull.deform(shape)
cells = {}
for i, k in enumerate(hull.cell):
    cells.setdefault(k[0], []).append(hull.centre(i))
cells = {k: sum(q, V((0, 0, 0))) / len(q) for k, q in cells.items()}
near = lambda p, n=1: sorted(cells, key=lambda k: (cells[k] - V(p)).length)[:n]
SP0, SP3 = near((0, 1.9, 1.5)), near((1.35, 3.2, 1.05))
SP4 = near((-cells[SP3[0]].x, cells[SP3[0]].y, cells[SP3[0]].z))
EX = [near((1.0, 3.6, .1)), near((-1.0, 3.6, .1)), near((1.7, 2.4, .95)), near((-1.7, 2.4, .95))]
taken = {k for q in (SP0, SP3, SP4, *EX) for k in q}
print("cells", {n: tuple(round(x, 2) for x in cells[q[0]]) for n, q in (("0", SP0), ("3", SP3), ("4", SP4), *((f"x{i}", e) for i, e in enumerate(EX)))}, len(taken))
hue = lambda k: CREAM if cells[k].y < 2.7 and cells[k].z > .55 and abs(cells[k].x) < 1.6 else DARK if cells[k].y < 2.0 else GREEN
KW = dict(gap=.07, h=.1, bevel=.05)
only = lambda ids: hull.plates(hue, lambda r, c, p: r if r in ids else None, **KW)


def on_hull(x, y):
    """point and normal of the hull seen from the front"""
    f = [q for q in hull.f if _nrm_(q).z > 0]
    t = BVHTree.FromPolygons(hull.v, f)
    h = t.ray_cast(V((x, y, 6)), V((0, 0, -1)))
    return h[0], h[1]


def _nrm_(q):
    return (hull.v[q[1]] - hull.v[q[0]]).cross(hull.v[q[2]] - hull.v[q[0]])


M, S0 = V((0, 3.22, 1.42)), V((0, 2.62, 1.72))
rig.node("body", (0, 1.9, 0), [
    hull.plates(hue, lambda r, c, p: None if r in taken else r, **KW), hull.grow(-.04).solid(C.joint, "joint"),
    hull.plates(UNDER, lambda r, c, p: r if r in taken else None, gap=.16, h=.0, bevel=.02, sink=.05),      # what shows when a plate is gone
    # muzzle: a sturdy green jaw frame around the mouth, the glowing visor slot under it
    plate(rect(1.7, .8, .24), M + V((0, .02, -.32)), (0, .2, 1), .4, GREEN, .08), plate(rect(1.2, .54, .18), M + V((0, .02, .07)), (0, .16, 1), .07, CREAM, .03),
    box(M + V((0, .47, -.2)), (2.0, .24, .7), GREEN, .08, (.84, .75)),
    strip(S0 + Z * .04, (0, 0, 1), .74, .2, C.light, rim=.08, thick=.07, rimcol=DARK),
    both(strip(on_hull(.8, 1.75)[0] + V((0, 0, .13)), (.35, -.35, 1), .4, .14, C.light, up=(.45, 1, 0), rim=.06)),
    both(bolt(on_hull(1.75, 2.95)[0] + V((.05, 0, .1)), (.7, .2, .8), .15, GOLD)),
    both(bolt(on_hull(.78, 2.62)[0] + V((0, 0, .1)), (.3, 0, 1), .1, GOLD)),
    # vents on the back, seen above the hull
    both([box((.7, 3.78, -.6), (.62, .34, .8), GREEN, .08, (.8, .8)), box((.7, 3.86, -.22), (.4, .16, .12), C.joint, .03, mat="joint")]),
    # sockets of the arms
    both([ring((2.03, 2.76, .82), X, .3, .15, .24, GOLD, n=10), ball((1.95, 2.76, .82), .36, C.joint)]),
])
# underside block in which the legs turn
rig.node("body", (0, 0, 0), [box((0, 1.68, -.1), (2.7, .5, 1.9), C.joint, .15, (1.15, 1.1), "joint")])

# mouths, used one at a time
grin = [(.42 * math.cos(a), .3 * math.sin(a) + .1) for a in (math.radians(180 + 180 * i / 12) for i in range(13))]
rig.node("smile", M + Z * .16, [plate(grin, M + Z * .14, (0, .16, 1), .05, C.ink, .02, mat="joint"), plate([(.24 * a, .08 * b) for a, b in poly(12, 1)], M + V((0, -.1, .17)), (0, .16, 1), .05, "#E0857C", .02, mat="joint")], parent="body")
rig.node("frown", M + Z * .16, arc(M + V((0, -.42, .23)), (0, .16, 1), .5, .1, 48, 132, .05, C.ink, mat="joint", seg=10), parent="body")
rig.node("oh", M + Z * .16, [plate([(.46 * a, .24 * b - .03) for a, b in poly(14, 1)], M + Z * .13, (0, .12, 1), .06, C.ink, .02, mat="joint"),
                             plate([(.27 * a, .1 * b) for a, b in poly(12, 1)], M + V((0, -.14, .16)), (0, .12, 1), .05, "#E0857C", .02, mat="joint")], parent="body")

# ---------------------------------------------------------------- eyes on stalks
E, R = V((.62, 4.5, .74)), .45
rig.pair("stalk", (.5, 3.68, .6), as_paint([
    cyl((.5, 3.6, .6), (.6, 4.15, .68), .13, C.joint, mat="joint"), ring((.52, 3.8, .62), (.1, 1, .08), .12, .1, .13, GOLD, "paint", 10),
    lathe(E, -Z, [(R + .06, -.1), (R + .13, -.02), (R + .12, .16), (R - .04, .4), (R - .24, .54), (0, .56)], 12, False).solid(GREEN),
    lathe(E, Z, [(R + .06, .1), (R - .1, .02)], 12, False).solid(C.joint)]), parent="body")
rig.pair("eye", E, eyeball(E, R, "#23B9C9", size=1.12), parent="stalk")
rig.pair("lid", E, eyelid(E, R, GREEN, gap=.03), parent="stalk")

# ---------------------------------------------------------------- claws: two crescents, cream and jagged inside
W = V((2.95, 2.76, .82))                   # wrist
K = W + V((.38, 1.5, .1))                 # middle of the claw


def crescent(a0, a1, outer, inner, dep, seg, jag=.22, grow=0, split=(-.4, .3)):
    """A moon: outer and inner radius along the way; every second row of the inner edge sticks out as a blunt tooth"""
    rows = []
    for i in range(seg + 1):
        t = i / seg
        a, ro, ri, d, m = math.radians(a0 + (a1 - a0) * t), along(outer, t) + grow, along(inner, t) - grow, along(dep, t) + grow, along(split, t)
        w, u, c = ro - ri, V((math.cos(a), math.sin(a), 0)), a
        tooth = jag * w * (1 if i % 2 else -.6) * (0 < i < seg)
        rows.append([K + u * (ri + w * x - tooth * q) + Z * d * z for x, z, q in
                     [(1, -.45, 0), (1, .45, 0), (.8, .9, 0), (.5 + m / 2, 1, 0), (.2, .8, .5), (0, .34, 1), (0, -.34, 1), (.2, -.8, .5), (.5 + m / 2, -1, 0), (.8, -.9, 0)]])
    return loft(rows)


CREAMY = (3, 4, 5, 6, 7)


def claw_plates(s, skip=lambda r, c: False, keep=None):
    def g(r, c, p):
        r = max(0, r)
        if skip(r, c) if keep is None else not keep(r, c):
            return None
        return ("c", r // 2) if c in CREAMY else ("g", r // 2, "top" if c == 0 else "front" if c < 3 else "back")
    return s.plates(lambda k: CREAM if k[0] == "c" else GREEN, g, gap=.06, h=.07, bevel=.05)


upper = crescent(-14, 150, [1.7, 1.86, 1.92, 1.86, 1.62], [.72, .52, .66, 1.0, 1.5], [.66, .86, .84, .56, .14], 8)
lower = crescent(-32, -140, [1.7, 1.72, 1.62, 1.42], [.72, .66, .82, 1.3], [.66, .78, .62, .14], 6)
H = K + V((math.cos(math.radians(-23)), math.sin(math.radians(-23)), 0)) * 1.2
PALM = lambda r, c: 1 < r < 4 and c in (1, 2)
rig.pair("claw", W, [
    claw_plates(lower, PALM), lower.plates(UNDER, lambda r, c, p: 0 if PALM(r, c) else None, gap=.16, h=.0, bevel=.02, sink=.03), lower.grow(-.04).solid(C.joint),
    crescent(-15, -31, [1.83, 1.83], [.62, .62], [.78, .78], 1, 0).solid(GOLD, "metal"),
    ball(W + V((.04, .1, 0)), .34, C.joint, "paint"), cyl(W, W + V((.12, .5, .04)), .3, C.joint), ring(W + V((.07, .2, .02)), (.35, 1, .05), .27, .14, .2, GOLD, n=10),
], parent="body")
rig.pair("jaw", H, [claw_plates(upper), upper.grow(-.04).solid(C.joint), bolt(H + V((0, 0, .72)), Z, .2, GOLD)], parent="claw")
rig.pair("spark", K, geode(K, .34, 2).solid(lambda r, c, p: mix("#FFA81C", "#FFF6D8", max(0, (p - K).z / .34) ** 3), "glow"), parent="claw")       # fills with light while it winds up
# arm: a ribbed hose straight along x, so that code may stretch it
A = V((1.95, 2.76, .82))
rig.pair("arm", A, [cyl(A, W, .2, C.joint, mat="joint"), [ring(A.lerp(W, t), X, .16, .12, .1, C.joint, "joint", 10) for t in (.25, .42, .58)],
                    ring(A.lerp(W, .78), X, .18, .17, .2, GOLD, n=10)], parent="body")

# ---------------------------------------------------------------- six legs; hips, knees and feet must match src/joc/art/crab.ts (it reads the nodes)
LEGS = [((1.55, 1.85, .85), (2.85, 2.1, 1.35), (3.4, 0, 2.05)), ((1.7, 1.85, .05), (3.6, 2.5, .1), (4.75, 0, .3)), ((1.4, 1.85, -.75), (3.1, 2.4, -1.35), (4.0, 0, -2.2))]
for i, (h, k, f) in enumerate(LEGS):
    h, k, f = V(h), V(k), V(f)
    out = (k - h).normalized()
    side = V((-(k - h).z, 0, (k - h).x)).normalized() * (1 if (k - h).x > 0 else -1)          # faces the camera
    a, b = h.lerp(k, .16), h.lerp(k, .93)
    thigh = sweep([a, a.lerp(b, .5) + Y * .06, b], [(.27, .3), (.38, .42), (.36, .4)], 4, OCT, Y, 1)
    rig.pair(f"leg{i}", h, as_paint([
        thigh.plates(GREEN, lambda r, c, p: min(3, max(0, r)) // 2, h=.05), sweep([h, k], [.24, .28], 1, OCT, Y, 0).solid(C.joint, "joint"), ball(h, .3, C.joint),
        cyl(k - side * .4, k + side * .4, .27, C.joint, mat="joint")]) + [ring(k + side * .4, side, .17, .1, .1, GOLD, "paint", 12), bolt(k + side * .42, side, .2, GOLD, "paint")])
    d = (f - k)
    bulge = V((out.x, 0, out.z)).normalized()
    path = [k + Y * .22 - bulge * .02, k + d * .12 + bulge * .24, k + d * .5 + bulge * .2, f]
    shin = sweep(path, [(.27, .25), (.42, .4), (.38, .36), (.27, .26), (.1, .1)], 8, OCT, side.cross(d), 2)
    tone = [GREEN, CREAM, GREEN, DARK]
    rig.pair(f"shin{i}", k, as_paint([shin.plates(lambda g: tone[g], lambda r, c, p: 0 if r < 2 else 1 if r < 4 else 2 if r < 6 else 3, gap=.06, h=.05, bevel=.045), shin.grow(-.04).solid(C.joint, "joint")]), parent=f"leg{i}")
    rig.pair(f"foot{i}", f, parent=f"shin{i}")

# ---------------------------------------------------------------- armour that comes off
def boss(o, n, r=.3):
    return hexplate(o, n, r, GOLD, thick=.1)


o, n = on_hull(*cells[SP0[0]].xy)
rig.node("plate_0", o, [only(SP0), boss(o + n * .09, n, .31)], parent="body")
s = claw_plates(lower, keep=PALM)
o = K + V((math.cos(math.radians(-88)), math.sin(math.radians(-88)), 0)) * 1.42 + Z * .74
p = [s, boss(o, (-.1, -.25, 1), .29)]
rig.node("plate_1", o, p, parent="claw_R"), rig.node("plate_2", V((-o.x, o.y, o.z)), mirror(p), parent="claw_L")
for name, sp in (("plate_3", SP3), ("plate_4", SP4)):
    o, n = on_hull(*cells[sp[0]].xy)
    rig.node(name, o, [only(sp), boss(o + n * .09, n, .29)], parent="body")
h, k, f = (V(q) for q in LEGS[0])
o, n = h.lerp(k, .62), V((-.45, .1, 1)).normalized()
p = [plate(rect(.78, .74, .2), o + n * .32, n, .13, CREAM, .05), boss(o + n * .45, n, .27)]
rig.node("plate_5", o + n * .45, p, parent="leg0_R")
rig.node("plate_6", V((-o.x - n.x * .45, o.y + n.y * .45, o.z + n.z * .45)), mirror(p), parent="leg0_L")
for i, e in enumerate(EX):
    rig.node(f"extra_{i}", cells[e[0]], only(e), parent="body")
rig.export()
