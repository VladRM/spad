"""The emerald crab of the water slide (src/tobogan) -> public/models/joc/tobogan/crab.glb
    /opt/homebrew/bin/blender -b -P blender/crab_smarald.py
Fuller sibling of blender/crab.py (which the older levels keep): rounder claws with chunky teeth, a deeper mouth, livelier eyes, sturdier legs.
Same node names, pivots, hips, knees and feet, so that the same rig moves both. src/tobogan/art/emerald.ts paints it: whatever is GREEN here becomes polished stone there, worn edges included.
Game axes, see kit.py. Armour that can come off: plate_0..6 and extra_0..3. light_0..2: where the cyan lights sit."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GREEN, CREAM, DARK = "#07705F", C.crabCream, "#074C45"
GOLD = "#F0AE34"
UNDER = "#A9BCC6"
rig = Rig("tobogan/crab")
GUM, TONGUE, TONGUE2 = "#3A0E16", "#E5675F", "#F58A7C"
CUT = dict(vary=.16, facet=.13)                            # a cut stone: every facet a little different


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
KW = dict(gap=.07, h=.13, bevel=.07, **CUT)
only = lambda ids: hull.plates(hue, lambda r, c, p: r if r in ids else None, **KW)


def on_hull(x, y):
    """point and normal of the hull seen from the front"""
    f = [q for q in hull.f if _nrm_(q).z > 0]
    t = BVHTree.FromPolygons(hull.v, f)
    h = t.ray_cast(V((x, y, 6)), V((0, 0, -1)))
    return h[0], h[1]


def _nrm_(q):
    return (hull.v[q[1]] - hull.v[q[0]]).cross(hull.v[q[2]] - hull.v[q[0]])


M, S0 = V((0, 3.27, 1.42)), V((0, 2.55, 1.74))
L1 = on_hull(.8, 1.75)[0] + V((0, 0, .13))
rig.node("body", (0, 1.9, 0), [
    hull.plates(hue, lambda r, c, p: None if r in taken else r, **KW), hull.grow(-.04).solid(C.joint, "joint"),
    hull.plates(UNDER, lambda r, c, p: r if r in taken else None, gap=.16, h=.0, bevel=.02, sink=.05),      # what shows when a plate is gone
    # muzzle: a sturdy green jaw frame around the mouth, the glowing visor slot under it
    plate(rect(1.96, .98, .3), M + V((0, .02, -.32)), (0, .2, 1), .4, GREEN, .09), plate(rect(1.5, .76, .24), M + V((0, .02, .06)), (0, .16, 1), .07, CREAM, .035),
    box(M + V((0, .54, -.2)), (2.1, .22, .72), GREEN, .08, (.84, .75)),
    strip(S0 + Z * .04, (0, 0, 1), .74, .2, '#22DDF2', rim=.08, thick=.07, rimcol=DARK),
    both(strip(L1, (.35, -.35, 1), .4, .14, '#22DDF2', up=(.45, 1, 0), rim=.06)),
    both(bolt(on_hull(1.75, 2.95)[0] + V((.05, 0, .1)), (.7, .2, .8), .15, GOLD)),
    both(bolt(on_hull(.78, 2.62)[0] + V((0, 0, .1)), (.3, 0, 1), .1, GOLD)),
    # vents on the back, seen above the hull
    both([box((.7, 3.78, -.6), (.62, .34, .8), GREEN, .08, (.8, .8)), box((.7, 3.86, -.22), (.4, .16, .12), C.joint, .03, mat="joint")]),
    # sockets of the arms
    both([ring((2.03, 2.76, .82), X, .3, .15, .24, GOLD, n=10), ball((1.95, 2.76, .82), .36, C.joint)]),
])
# underside block in which the legs turn
rig.node("body", (0, 0, 0), [box((0, 1.68, -.1), (2.7, .5, 1.9), C.joint, .15, (1.15, 1.1), "joint")])

for i, p in enumerate((S0 + Z * .1, L1, V((-L1.x, L1.y, L1.z)))):
    rig.socket(f"light_{i}", p, parent="body")

# mouths, used one at a time: a lip, a dark hollow that goes up into black, teeth, a tongue that catches the light; one draw call each
MN = V((0, .16, 1)).normalized()
MU = V((0, 1, -.16)).normalized()
on = lambda x, y, z: M + X * x + MU * y + MN * z


def mouth(edge, teeth, tongue, lip=.055):
    c = (sum(x for x, _ in edge) / len(edge), sum(y for _, y in edge) / len(edge))
    small = [(c[0] + (x - c[0]) * .72, c[1] + (y - c[1]) * .6 + .035) for x, y in edge]
    ring_ = [on(x, y, .16) for x, y in edge]
    parts = [plate(edge, on(0, 0, .12), MN, .035, GUM, .01, mat="paint"), plate(small, on(0, 0, .13), MN, .035, "#0B0508", .01, mat="paint"),
             sweep(ring_ + ring_[:2], [lip, lip], len(edge) * 2, poly(6), up=MN, smooth=1).solid(GREEN)]
    for x, y, w, h in teeth:
        parts.append(plate(rect(w, h, .025), on(x, y, .15), MN, .07, "#FFF6E4", .018))
    x, y, w, h = tongue
    parts.append(dome(on(x, y, .15), (w, h, .1), 12, 6).solid(lambda r, c_, p: mix(TONGUE, TONGUE2, max(0, min(1, (p.y - on(x, y, .15).y) / h * .5 + .5))), "paint", True))
    parts.append(dome(on(x, y - h * .1, .235), (w * .1, h * .6, .02), 6, 4).solid("#B8433F", "paint", True))
    return parts


half = [(.56 * math.cos(a), .46 * math.sin(a) + .19) for a in (math.radians(180 + 180 * i / 12) for i in range(13))]
rig.node("smile", M + Z * .16, mouth(half, [(x, .125, .2, .13) for x in (-.33, -.11, .11, .33)], (0, -.15, .27, .1)), parent="body")
rig.node("oh", M + Z * .16, mouth([(.5 * a, .31 * b) for a, b in poly(16, 1)], [(-.12, .235, .2, .12), (.12, .235, .2, .12)], (0, -.17, .3, .12)), parent="body")
rig.node("frown", M + Z * .16, [arc(on(0, -.42, .1), MN, .5, .17, 46, 134, .07, GREEN, mat="paint", seg=10), arc(on(0, -.42, .12), MN, .5, .09, 48, 132, .07, "#0B0508", mat="paint", seg=10)], parent="body")

# ---------------------------------------------------------------- eyes on stalks
E, R = V((.62, 4.5, .74)), .45
rig.pair("stalk", (.5, 3.68, .6), as_paint([
    cyl((.5, 3.6, .6), (.6, 4.15, .68), .13, C.joint, mat="joint"), ring((.52, 3.8, .62), (.1, 1, .08), .12, .1, .13, GOLD, "paint", 10),
    lathe(E, -Z, [(R + .06, -.1), (R + .13, -.02), (R + .12, .16), (R - .04, .4), (R - .24, .54), (0, .56)], 12, False).solid(GREEN),
    lathe(E, Z, [(R + .06, .1), (R - .1, .02)], 12, False).solid(C.joint)]), parent="body")


def eye(o, r):
    """Glossy ball: black pupil, an iris that grows lighter inwards with a dark rim, a white that greys towards the back, two catch lights"""
    deg = [0, 15, 23, 31, 36, 39, 60, 90, 135]
    col = ["#08090C", "#4FF0E6", "#17B6C4", "#0A7391", "#063A4C", "#FFFFFF", "#F6F8FB", "#C9D6E2"]
    s = lathe(o, Z, [(r * math.sin(math.radians(q)), r * math.cos(math.radians(q))) for q in reversed(deg)], 20)
    out = [s.solid(lambda k, c, p: col[max(0, min(7, 7 - k))], "gloss", True)]
    for x, y, k in ((-.27, .36, .17), (.24, -.25, .08)):
        d = V((x, y, 1)).normalized()
        out.append(plate(poly(10, r * k), V(o) + d * r * .985, d, r * .03, C.white, r * .01, mat="glow"))
    return out


rig.pair("eye", E, eye(E, R), parent="stalk")
rig.pair("lid", E, eyelid(E, R, GREEN, gap=.03), parent="stalk")

# ---------------------------------------------------------------- claws: two crescents, cream and jagged inside
W = V((2.95, 2.76, .82))                   # wrist
K = W + V((.38, 1.5, .1))                 # middle of the claw


def crescent(a0, a1, outer, inner, dep, seg, grow=0):
    """The green half of a claw: a full round shell from the middle of the moon outwards, hollow side left dark"""
    rows = []
    for i in range(seg + 1):
        t = i / seg
        a, ro, ri, d = math.radians(a0 + (a1 - a0) * t), along(outer, t) + grow, along(inner, t) - grow, along(dep, t) + grow
        w, u = ro - ri, V((math.cos(a), math.sin(a), 0))
        rows.append([K + u * (ri + w * x) + Z * d * z for x, z in
                     [(1, -.36), (1, .36), (.86, .82), (.6, 1), (.37, .9), (.34, .3), (.34, -.3), (.37, -.9), (.6, -1), (.86, -.82)]])
    return loft(rows)


def teeth(a0, a1, outer, inner, dep, n, long=.29):
    """The cream half: thick blocks side by side, each with one blunt tooth that leans towards the tip of the claw"""
    out = []
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        at = lambda t, x, more=0: (lambda a, r: (r * math.cos(a), r * math.sin(a)))(math.radians(a0 + (a1 - a0) * t), along(inner, t) + (along(outer, t) - along(inner, t)) * x - more)
        g, tm = .012, t0 + (t1 - t0) * .62
        d = along(dep, (t0 + t1) / 2) * .93 + .07
        k = long * (.75 + .5 * math.sin(PI * (i + .8) / (n + .6)))
        line = [at(t0 + g, .43), at((t0 + t1) / 2, .43), at(t1 - g, .43), at(t1 - g, .16), at(tm + .1 / n, .1, k * .92), at(tm - .12 / n, .1, k), at(t0 + g, .14)]
        if i == n - 1:                        # the last one is the point of the claw itself
            line = [at(t0 + g, .5), at((t0 + t1) / 2, .55), at(1.02, .8), at(1.03, .3), at(t0 + (t1 - t0) * .5, -.02, .1), at(t0 + g, .1)]
        if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(line, line[1:] + line[:1])) < 0:
            line = line[::-1]
        out.append(plate(line, K - Z * d, Z, 2 * d, CREAM, .055, up=Y, back=True))
    return out


def claw_plates(s, skip=lambda r, c: False, keep=None):
    def g(r, c, p):
        r = max(0, r)
        if c in (4, 5, 6) or (skip(r, c) if keep is None else not keep(r, c)):
            return None
        return (r // 2, "top" if c == 0 else "front" if c < 4 else "back")
    return s.plates(GREEN, g, gap=.06, h=.09, bevel=.06, **CUT)


UP = (-14, 152, [1.74, 2.08, 2.22, 2.12, 1.66], [.72, .6, .66, .88, 1.42], [.74, 1.06, 1.08, .78, .16])
LOW = (-32, -142, [1.74, 1.92, 1.84, 1.46], [.72, .68, .8, 1.24], [.74, .98, .8, .16])
upper, lower = crescent(*UP, 10), crescent(*LOW, 6)
H = K + V((math.cos(math.radians(-23)), math.sin(math.radians(-23)), 0)) * 1.2
PALM = lambda r, c: 1 < r < 4 and c in (1, 2, 3)
rig.pair("claw", W, [
    claw_plates(lower, PALM), teeth(*LOW, 3), lower.plates(UNDER, lambda r, c, p: 0 if PALM(r, c) else None, gap=.16, h=.0, bevel=.02, sink=.03), lower.grow(-.04).solid(C.joint),
    crescent(-15, -31, [1.88, 1.88], [.62, .62], [.86, .86], 1, 0).solid(GOLD, "metal"),
    ball(W + V((.04, .1, 0)), .34, C.joint, "paint"), cyl(W, W + V((.12, .5, .04)), .3, C.joint), ring(W + V((.07, .2, .02)), (.35, 1, .05), .27, .14, .2, GOLD, n=10),
], parent="body")
rig.pair("jaw", H, [claw_plates(upper), teeth(*UP, 5), upper.grow(-.04).solid(C.joint), bolt(H + V((0, 0, .86)), Z, .24, GOLD)], parent="claw")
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
    thigh = sweep([a, a.lerp(b, .5) + Y * .06, b], [(.29, .32), (.44, .48), (.4, .44)], 4, OCT, Y, 1)
    rig.pair(f"leg{i}", h, as_paint([
        thigh.plates(GREEN, lambda r, c, p: min(3, max(0, r)) // 2, h=.07, bevel=.06, **CUT), sweep([h, k], [.24, .28], 1, OCT, Y, 0).solid(C.joint, "joint"), ball(h, .3, C.joint),
        cyl(k - side * .4, k + side * .4, .27, C.joint, mat="joint")]) + [ring(k + side * .4, side, .17, .1, .1, GOLD, "paint", 12), bolt(k + side * .42, side, .2, GOLD, "paint")])
    d = (f - k)
    bulge = V((out.x, 0, out.z)).normalized()
    path = [k + Y * .22 - bulge * .02, k + d * .12 + bulge * .24, k + d * .5 + bulge * .2, f]
    shin = sweep(path, [(.3, .28), (.5, .47), (.45, .42), (.31, .3), (.09, .09)], 8, OCT, side.cross(d), 2)
    tone = [GREEN, CREAM, GREEN, DARK]
    rig.pair(f"shin{i}", k, as_paint([shin.plates(lambda g: tone[g], lambda r, c, p: 0 if r < 2 else 1 if r < 4 else 2 if r < 6 else 3, gap=.06, h=.07, bevel=.055, **CUT), shin.grow(-.04).solid(C.joint, "joint")]), parent=f"leg{i}")
    rig.pair(f"foot{i}", f, parent=f"shin{i}")

# ---------------------------------------------------------------- armour that comes off
def boss(o, n, r=.3):
    return hexplate(o, n, r, GOLD, thick=.1)


o, n = on_hull(*cells[SP0[0]].xy)
rig.node("plate_0", o, [only(SP0), boss(o + n * .09, n, .31)], parent="body")
s = claw_plates(lower, keep=PALM)
o = K + V((math.cos(math.radians(-88)), math.sin(math.radians(-88)), 0)) * 1.46 + Z * .93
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
