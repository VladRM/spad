"""Level 3: the round terrace on a rocky hill above the clouds, sunset -> public/models/joc/arena_hill.glb
    /opt/homebrew/bin/blender -b -P blender/arena_hill.py
World axes and units, as in src/joc/view/frame.ts (camera at z = 6.2, enemy at z = -7, round floor centred on z = -4).
Nodes: floor, segments (light), rim, sides (rocks, bridges, mill), sails, lantern_R/_L, city, windows. src/joc/arena/hill.ts gives them their materials."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

rig = Rig("arena_hill")
STONE, ROCK, GRASS = "#8D7F96", "#75637A", "#6E7657"
BRONZE, CREAM = shade(C.bronze, .8), "#CDB9B4"
FZ, F = -4, V((0, 0, -4))
at = lambda deg, r, y=0: F + V((math.sin(math.radians(deg)) * r, y, -math.cos(math.radians(deg)) * r))   # deg from straight behind the enemy, + = right

# ---------------------------------------------------------------- floor: rings of stone plates, two grooves with light in them
N = 48
RINGS = [(1.6, 48, "#8A7B90"), (4.1, 6, "#7B6D84"), (4.7, 4, None), (7.6, 4, "#85778D"), (8.2, 4, None), (11, 3, "#76687F")]
radii, K = [r for r, _, _ in RINGS][::-1], len(RINGS)
disc = lathe((0, -.1, FZ), Y, [(11, -.6)] + [(r, 0) for r in radii] + [(0, 0)], N)


def slab(r, c, p):
    if r < 1 or p.z > 4.6 or r > K:
        return None
    _, per, col = RINGS[K - r]
    return (r, ((c + (r % 2) * per // 2) % N) // per) if col else None


rig.node("floor", (0, 0, 0), [
    disc.plates(lambda k: RINGS[K - k[0]][2], slab, gap=.07, h=.1, bevel=.035, vary=.08, facet=.012),
    disc.solid(lambda r, c, p: "#40364A"),
    [ring((0, -.045, FZ), Y, a, .09, .1, BRONZE, n=N) for a in (4.1, 4.61, 7.6, 8.11)]])
rig.node("segments", (0, 0, 0), [arc((0, -.09, FZ), Y, rr, .15, a + 360 / k * .3, a + 360 / k * .7, .05, "#79CFDC", mat="glow", seg=6, bevel=.01)
                                 for rr, k in ((4.4, 8), (7.9, 12)) for a in (360 / k * (i + .5) for i in range(k)) if FZ + rr * math.sin(math.radians(a + 180 / k)) < 3])

# ---------------------------------------------------------------- low rim at the back and the sides, open where the bridges start
GATE = 50
rim = []
for i in range(-13, 13):
    a = 9 * i + 4.5
    if abs(abs(a) - GATE) < 7:
        continue
    d = a - 90                                    # on the ground arc() counts from -x towards +z; the rim is symmetric
    rim += [arc((0, -.35, FZ), Y, 11.55, .95, d - 4.2, d + 4.2, .78, shade(STONE, .8 + .06 * (i % 3)), bevel=.09, seg=3),
            arc((0, .4, FZ), Y, 11.55, .5, d - 4.2, d + 4.2, .1, shade(STONE, .98), bevel=.03, seg=3)]
rim += [box(at(s * (GATE + e), 11.55, .3), (.95, 1.5, .95), shade(STONE, .85), .1, (.86, .86), rot=(Y, -s * (GATE + e))) for s in (-1, 1) for e in (-7.2, 7.2)]
rim += [box(at(s * (GATE + e), 11.55, 1.1), (1.05, .16, 1.05), BRONZE, .05, mat="metal", rot=(Y, -s * (GATE + e))) for s in (-1, 1) for e in (-7.2, 7.2)]
rim += [strip(at(9 * i + 4.5, 11.04, .08), at(9 * i + 4.5, -1) - F, .95, .14, "#5BA7B6") for i in (-4, 3, 8, -9)]
rig.node("rim", (0, 0, 0), rim)


# ---------------------------------------------------------------- rocks: faceted, layered, a little moss on top
def tri(s):
    """bent four-cornered faces of a skin -> flat triangles"""
    f, cell = [], []
    for q, c in zip(s.f, s.cell):
        for i in range(1, len(q) - 1):
            f.append((q[0], q[i], q[i + 1])), cell.append((c[0], c[1] * 2 + i % 2))
    s.f, s.cell = f, cell
    return s


def rock(c, r, top, deep, seed, col=ROCK, n=9, cap=GRASS, squash=1.0):
    """c: a point on the ground line; rises `top` above it, goes `deep` below"""
    q, c = random.Random(seed), V(c)
    prof = [(r * .55, -deep), (r * .8, -deep * .55), (r * 1.02, -deep * .2), (r, top * .35), (r * .8, top * .82), (r * .5, top), (0, top * 1.03)]
    jit = {}

    def bump(p):
        k = (round(p.x, 3), round(p.y, 3), round(p.z, 3))
        a = jit.setdefault(k, (q.uniform(.84, 1.16), q.uniform(-.1, .1)))
        d = p - c
        return c + V((d.x * a[0], d.y + a[1] * min(top, 2), d.z * a[0] * squash))
    s = tri(lathe(c, Y, prof, n).deform(bump))
    tone = {}
    return s.solid(lambda k, j, p: shade(cap, tone.setdefault((k, j), q.uniform(.9, 1.1))) if cap and k >= 4 else shade(col, tone.setdefault((k, j), q.uniform(.82, 1.12))))


def bridge(a, b, w=1.9, rise=.75, n=11):
    """small humpback bridge of stone slabs with low bronze-topped walls"""
    a, b, out = V(a), V(b), []
    d, l = (b - a).normalized(), (b - a).length
    yaw, side = math.degrees(math.atan2(d.x, d.z)), d.cross(Y).normalized()
    h = lambda t: a.lerp(b, t) + Y * math.sin(PI * t) * rise
    for i in range(n):
        p, k = h((i + .5) / n), l / n
        slope = math.degrees(math.atan2((h((i + 1) / n) - h(i / n)).y, k))
        for c, sz, col, m in [((0, -.15), (w, .3, k * .94), shade(STONE, .9 + .1 * (i % 2)), "paint")] + [((s * (w / 2 + .1), .22), (.26, .72, k * 1.0), shade(STONE, .78), "paint") for s in (-1, 1)] + [((s * (w / 2 + .1), .62), (.34, .1, k * 1.02), BRONZE, "metal") for s in (-1, 1)]:
            o = turn(box((0, 0, 0), sz, col, .04, mat=m), X, -slope)
            out.append(move(turn(o, Y, yaw), p + side * c[0] + Y * c[1]))
    out.append(sweep([a - Y * 1.6, a.lerp(b, .3) - Y * .1, a.lerp(b, .7) - Y * .1, b - Y * 1.6], [(w * .42, .3)] * 4, 8, rect(2, 2)).solid(shade(ROCK, .7)))
    return out


def lamp(p, h=1.5):
    return [cyl(p, p + Y * h, .11, C.joint, .08, 8), box(p + Y * .12, (.5, .28, .5), shade(STONE, .8), .06), ]


SR, SL = V((15.6, 0, -19.6)), V((-15.6, -.4, -19.6))
mill = SR + V((1.2, 1.1, -.9))
sides = [
    # the hill under the terrace
    [rock(at(a, 13.2, -.75), 2.3, .5, 6, 40 + a, cap=GRASS if a % 2 else None) for a in (-84, -68, -33, -17, 0, 16, 34, 69, 85)],
    # right: bridge, rock, windmill
    bridge(at(GATE, 11.6), SR + V((-2.2, .55, 1.9))), rock(SR, 4.1, 1.05, 12, 3, n=11),
    cyl(mill, mill + Y * 4.3, 1.15, CREAM, .78, 10, .06), cyl(mill + Y * 1.35, mill + Y * 1.6, 1.12, BRONZE, 1.1, 10, .04, "metal"), cyl(mill + Y * 4.25, mill + Y * 4.5, 1.0, BRONZE, 1.0, 10, .05, "metal"),
    dome(mill + Y * 4.45, (.92, 1.0, .92), 10, 4, 0, 90).solid("#B8643E", "paint", True),
    box(mill + V((-.35, .75, 1.0)), (.6, 1.2, .3), "#5C4238", .08), rock(SR + V((-2.6, .7, -1.0)), .8, .8, .5, 11, cap=None),
    # left: bridge, low rock with standing stones
    bridge(at(-GATE, 11.6), SL + V((2.2, .9, 1.9))), rock(SL, 4.1, 1.0, 12, 8, n=11),
    rock(SL + V((-1.9, .7, -.6)), .9, 1.9, .5, 21, cap=None, n=7), rock(SL + V((.3, .7, -1.8)), .7, 1.2, .5, 22, cap=None, n=7),
    # rocks that close the picture at the edges
    rock(at(66, 13.4, -.3), 1.5, 2.3, 3, 31, n=8), rock(at(76, 13.2, -.3), 1.3, 1.5, 3, 32, n=8), rock(at(-66, 13.5, -.3), 1.5, 2.0, 3, 33, n=8), rock(at(-75, 13.2, -.3), 1.2, 2.7, 3, 34, n=8),
    # rounded bushes
    [ball(at(a, r, y), k, shade(GRASS, t), "paint", 8, False) for a, r, y, k, t in ((62, 12.9, .5, .6, .9), (-61.5, 12.9, .45, .55, 1.0), (40, 13.0, .0, .55, .95), (-39, 13.0, .0, .6, .9), (-37, 13.3, .1, .4, 1.1))],
    [lamp(at(s * (GATE + 7.2), 11.55, 1.15), 1.7) for s in (-1, 1)]]
rig.node("sides", (0, 0, 0), sides)
hub = mill + V((-.15, 3.75, 1.05))
blade = lambda a: turn([box(hub + V((0, 1.5, .12)), (.12, 2.9, .1), "#5C4238", .02), box(hub + V((.36, 1.75, .12)), (.62, 2.2, .05), "#E4CFC0", .015)], Z, a, hub)
rig.node("sails", hub, [[blade(20 + 90 * i) for i in range(4)], cyl(hub - Z * .3, hub + Z * .3, .26, BRONZE, n=8, mat="metal")])
# lanterns hang from the posts by the bridges, they sway
LP = at(GATE + 7.2, 11.55, 3.0)
rig.pair("lantern", LP, [box(LP + V((-.3, 0, 0)), (.75, .09, .09), C.joint, .02), cyl(LP + V((-.6, -.28, 0)), LP + V((-.6, 0, 0)), .03, C.joint, n=5),
    lathe(LP + V((-.6, -.62, 0)), Y, [(.3, .2), (.26, .3), (.06, .42), (0, .44)], 8).solid("#4A3A44"), lathe(LP + V((-.6, -.62, 0)), Y, [(.16, -.24), (.24, -.05), (.24, .1), (.18, .22)], 8).solid("#FFCBA6", "glow", True),
    lathe(LP + V((-.6, -.62, 0)), Y, [(.2, -.32), (.24, -.26), (.14, -.22)], 8).solid("#4A3A44")])


# ---------------------------------------------------------------- far away, in the haze: the city with its falls (left), a small island (right)
glass = []


def tower(b, w, h, roof="dome", col=CREAM, win=True):
    b = V(b)
    t = b + Y * h
    out = [cyl(b - Y, t, w, col, w * .9, 10, .05), cyl(t, t + Y * w * .22, w * 1.2, "#A87362", n=10, bevel=.08)]
    if roof == "dome":
        out += [dome(t + Y * w * .2, (w * .98, w * .72, w * .98), 10, 3, 0, 90).solid("#C97650", "paint", True), cyl(t + Y * w * .85, t + Y * w * 1.7, w * .09, CREAM, .01, 5)]
    else:
        out += [cyl(t + Y * w * .2, t + Y * w * 2.0, w * 1.05, "#C97650", .02, 8)]
    if win:
        glass.append(box(t + V((0, -h * .32, w * .93)), (w * .3, h * .3, .12), "#8FC9D6", .02, mat="glow"))
        glass.append(box(t + V((w * .6, -h * .4, w * .72)), (w * .24, h * .22, .12), "#8FC9D6", .02, mat="glow"))
    return out


def cliff(c, rx, rz, h, seed, n=12, foot=.12):
    """table of rock with a green top at c, falling into the clouds"""
    q, c = random.Random(seed), V(c)
    k = lambda t: foot + (1 - foot) * t
    prof = [(foot, -h), (k(.45), -h * .72), (k(.74), -h * .4), (k(.95), -h * .12), (1, -.05 * h), (.97, 0), (0, .02 * h)]
    jit = [q.uniform(.86, 1.14) for _ in range(n)]
    s = lathe((0, 0, 0), Y, prof, n)
    v = []
    for i, p in enumerate(s.v):
        w = jit[i % n] * (1 + q.uniform(-.08, .08))
        v.append(c + V((p.x * rx * w, p.y, p.z * rz * w)))
    s.v = v
    return tri(s).solid(lambda k, j, p: GRASS if k >= 4 else shade("#86707F", q.uniform(.85, 1.12)))


CT = V((-29.5, 4.2, -52))
city = [cliff(CT, 10.5, 5.5, 13, 5, 14, .45), cliff(CT + V((-3.5, 2.4, -2.5)), 6.3, 3.5, 2.8, 6, 12, .95), cliff(CT + V((9.8, -3.0, 4)), 3.6, 2.6, 8, 7, 10, .4),
        [tower(CT + V((x, y, z)), w, h, r) for x, y, z, w, h, r in (
            (-6.7, 0, .4, 1.7, 3.6, "dome"), (-3.6, 2.4, -2, 2.1, 3.4, "dome"), (-1.0, 2.0, -2, 1.3, 7.2, "cone"), (1.4, 0, 0, 2.5, 4.0, "dome"), (4.6, 0, -.5, 1.3, 5.6, "cone"), (6.8, 0, 1, 1.5, 2.4, "dome"), (-5.9, 2.4, -3, .9, 5.4, "cone"), (10.2, -3, 4, .9, 2.4, "dome"))],
        # the great half ring behind the city
        arc(CT + V((5.6, -1.5, -5)), Z, 9.0, 1.1, -52, 172, 1.2, "#B79FA0", seg=22, bevel=.12)]
IR = V((26.8, 5.2, -60))
city += [cliff(IR, 5.0, 3.4, 12, 12, 11, .4), [tower(IR + V((x, 0, z)), w, h, r) for x, z, w, h, r in ((-1.8, 0, 1.2, 2.6, "dome"), (.8, -.5, 1.0, 5.2, "cone"), (2.7, .5, .8, 1.9, "dome"))],
         cliff(IR + V((12, -4.5, -6)), 6.5, 4, 8, 13, 11, .5), tower(IR + V((12, -4.5, -6)), 1.4, 3.4)]
rig.node("city", (0, 0, 0), city)
rig.node("windows", (0, 0, 0), glass)
rig.export(ao=1.4, floor=False, cull=False)      # culling would open holes under the wide gaps of the floor
