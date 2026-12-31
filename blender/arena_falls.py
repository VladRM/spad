"""Level 2: the round stone floor in the shallow water below the white city -> public/models/joc/arena_falls.glb
    /opt/homebrew/bin/blender -b -P blender/arena_falls.py
World axes and units, as in src/joc/view/frame.ts (camera at z = 6.2, enemy at z = -7, round floor centred on z = -4). Water level: y = -0.35.
Nodes: floor, props (planters, lamps), palm_0.. (crowns that sway), land (cliffs and city), far (hazy silhouettes). The falling water
itself is made in src/joc/arena/falls.ts from the list FALLS there; it must match the gaps between the rocks here."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

rig = Rig("arena_falls")
FZ, SEA = -4, -.35
WALL, ROOF, ROCK, GRASS = "#D9DCE6", "#E0703A", "#837F9A", "#5E9A4A"
BRONZE = shade(C.bronze, .9)
Q = random.Random(11)

# ---------------------------------------------------------------- floor: rings of matte plates, one shallow channel of water
N = 48
RINGS = [(1.5, 48, "#8E88A0"), (4.3, 6, "#827C95"), (4.75, 4, None), (7.6, 4, "#8B859B"), (8.5, 48, None), (11, 3, "#7E7991")]
radii = [r for r, _, _ in RINGS][::-1]
disc = lathe((0, -.1, FZ), Y, [(11, -.9)] + [(r, 0) for r in radii] + [(0, 0)], N)
K = len(RINGS)


def slab(r, c, p):
    if r < 1 or p.z > 4.6 or r > K:
        return None
    _, per, col = RINGS[K - r]
    return (r, ((c + (r % 2) * per // 2) % N) // per) if col else None


rig.node("floor", (0, 0, 0), [
    disc.plates(lambda k: RINGS[K - k[0]][2], slab, gap=.06, h=.1, bevel=.035, vary=.08, facet=.012),
    disc.solid(lambda r, c, p: "#4A4860"),
    [ring((0, -.04, FZ), Y, a, .09, .1, BRONZE, n=N) for a in (4.24, 7.54, 8.42)],
    ring((0, -.12, FZ), Y, 11, .42, .3, "#A29DB2", "paint", n=N)])
# light-blue inlays between two rings of plates, only at the sides and behind: the front belongs to the hero
rig.node("inlay", (0, 0, 0), [arc((0, -.09, FZ), Y, 4.52, .2, a + 9, a + 36, .05, "#6FC3D2", mat="glow", seg=6, bevel=.01) for a in range(0, 360, 45)])


# ---------------------------------------------------------------- pieces
def rock(x, z, r, top, seed, base=SEA - .3, n=7, grass=True, col=ROCK):
    """Chunky faceted column with a grassy cap; a few of them side by side make a cliff"""
    q = random.Random(seed)
    k = [q.uniform(.88, 1.12) for _ in range(n)]
    tw, rows = q.uniform(0, 6), []
    hs = [0, .28, .3, .62, .64, 1]
    rr = [1.12, 1.08, 1.0, .97, 1.03, .95]
    for h, w in zip(hs, rr):
        rows.append([V((x + math.cos(a) * r * w * k[i], base + (top - base) * h, z - math.sin(a) * r * w * k[i])) for i, a in ((i, tw + 2 * PI * i / n) for i in range(n))])
    shades = [q.uniform(.86, 1.1) for _ in range(n * 6)]
    out = [loft(rows).solid(lambda a, b, p: shade(col, shades[(a % 5) * n + b] * (.78 if a in (1, 3) else 1)))]
    if grass:
        g = [[V((x + math.cos(a) * r * w * k[i], top + h, z - math.sin(a) * r * w * k[i])) for i, a in ((i, tw + 2 * PI * i / n) for i in range(n))] for w, h in ((1.0, -.32), (1.06, -.05), (.8, .22))]
        out.append(loft(g).solid(lambda a, b, p: shade(GRASS, 1.05 if a > 0 else .8)))
    return out


def bush(x, y, z, r, seed):
    q = random.Random(seed)
    return [dome((x + q.uniform(-1, 1) * r, y + r * .3, z + q.uniform(-.5, .5) * r), r * q.uniform(.6, 1), 7, 4, -20).solid(shade(GRASS, q.uniform(.75, 1.15))) for _ in range(3)]


def tower(x, y, z, r, h, windows=3, dome_h=.55, spike=True, n=14, col=WALL, roof=ROOF):
    """White drum with a stone rim, blue slots and an orange dome"""
    body = lathe((x, y, z), Y, [(r * 1.12, -.6), (r * 1.12, h * .1), (r, h * .14), (r * .96, h * .78), (r * 1.2, h * .86), (r * 1.2, h * .96), (r * 1.02, h), (r * .98, h)], n, False)
    top = lathe((x, y + h, z), Y, [(r * 1.02, 0)] + [(r * math.cos(a), r * dome_h * math.sin(a)) for a in (.12, .5, .9, 1.25)] + [(r * .18, r * dome_h), (r * .18, r * dome_h + r * .16), (0, r * dome_h + r * .24)], n, False)
    out = [body.solid(lambda a, b, p: shade(col, (.86, .92, 1, .8, .97, .9, 1)[a] * (1 if b % 2 else .96))), top.solid(lambda a, b, p: roof if a < 4 else col)]
    if spike:
        out.append(cyl((x, y + h + r * dome_h, z), (x, y + h + r * (dome_h + .75), z), r * .06, BRONZE, r * .02, 6, .01))
    for i in range(windows):
        a = math.radians((i - (windows - 1) / 2) * 46)
        d = V((math.sin(a), 0, math.cos(a)))
        out.append(strip(V((x, y + h * .47, z)) + d * r * 1.0, d, r * .24, h * .34, "#86D6E8", rim=r * .05, thick=.06, rimcol="#A9AEC2"))
    return out


def spire(x, y, z, r, h, col=WALL):
    prof = [(r * 1.3, -.5), (r * 1.3, h * .1), (r, h * .13), (r * .92, h * .48), (r * 1.25, h * .5), (r * 1.25, h * .55), (r * .7, h * .57), (r * .62, h * .8), (r * .85, h * .82), (r * .85, h * .85), (r * .4, h * .87), (0, h * 1.12)]
    return [lathe((x, y, z), Y, prof, 10, False).solid(lambda a, b, p: ROOF if a == 10 else shade(col, .84 if a in (3, 4, 7, 8) else 1)), strip((x, y + h * .3, z + r * .98), Z, r * .35, h * .2, "#86D6E8", rim=.05, thick=.06, rimcol="#A9AEC2")]


def trunk(x, y, z, h, lean, seed):
    """Palm trunk and the point where its crown sits"""
    q = random.Random(seed)
    top = V((x + lean, y + h, z + q.uniform(-.2, .2)))
    path = [(x, y, z), (x + lean * .15, y + h * .5, z), top]
    s = sweep(path, [.2, .17, .15, .13], 7, poly(6))
    return s.solid(lambda a, b, p: shade("#9A7350", .82 if a % 2 else 1.08)), top


def crown(o, r, seed):
    q, out = random.Random(seed), [ball(o + Y * .02, .2, "#7A5A3C", "paint", 7, False)]
    k = 9
    for i in range(k):
        a = 2 * PI * i / k + q.uniform(-.15, .15)
        d, l, up_ = V((math.cos(a), 0, math.sin(a))), r * q.uniform(.85, 1.1), q.uniform(.28, .5)
        p = [o, o + d * l * .4 + Y * r * up_, o + d * l * .85 + Y * r * (up_ - .28), o + d * l + Y * r * (up_ - .72)]
        # a leaf: broad, folded along the middle, seen from both sides
        out.append(sweep(p, [(.07, .03), (.3 * r / 1.6, .05), (.33 * r / 1.6, .05), (.2 * r / 1.6, .04), 0], 6, [(-1, -1.6), (0, .2), (1, -1.6), (0, 1.4)]).solid(shade("#5DA044", q.uniform(.75, 1.15)), "paint"))
    return out


palms = 0


def palm(x, y, z, h, lean, r, seed, node="props"):
    global palms
    t, top = trunk(x, y, z, h, lean, seed)
    rig.node(node, (0, 0, 0), t)
    rig.node(f"palm_{palms}", top, crown(top, r, seed))
    palms += 1


# ---------------------------------------------------------------- near props: planters with palms in the water, two lamps on the rim
def planter(x, z, r):
    a = lathe((x, SEA - .3, z), Y, [(r * 1.15, 0), (r * 1.15, .55), (r * 1.02, .6), (r, 1.15), (r * 1.12, 1.2), (r * 1.12, 1.45), (r * .9, 1.45), (r * .85, 1.35), (0, 1.5)], 10)
    return [a.solid(lambda q, b, p: "#6E9A50" if q >= 7 else shade("#B5B0C4", (.7, .9, .82, .7, .95, 1, .8)[max(0, min(q, 6))]))] + [bush(x + dx * r, .75, z + dz * r, r * .3, i + int(x * 3)) for i, (dx, dz) in enumerate(((-.5, .35), (.45, .4), (.1, .6)))]


rig.node("props", (0, 0, 0), [planter(-12.6, -13.2, 1.9), planter(13.3, -13.8, 1.7)])
palm(-13.1, .8, -13.4, 4.3, -.7, 1.9, 1)
palm(-11.9, .8, -13.6, 3.1, .6, 1.6, 2)
palm(13.0, .8, -13.8, 3.7, .5, 1.8, 3)
palm(14.1, .8, -14.2, 2.7, .7, 1.5, 4)
for sx in (-1, 1):
    for x, z in ((9.75, -9.7),):
        o = V((sx * x, -.1, z))
        rig.node("props", (0, 0, 0), [lathe(o, Y, [(.52, 0), (.52, .22), (.38, .3), (.3, 1.05), (.46, 1.15), (.46, 1.28), (0, 1.28)], 8).solid(lambda q, b, p: shade("#B5B0C4", .85 if q in (1, 4) else 1)),
                                      cyl(o + Y * 1.28, o + Y * 1.62, .27, "#A9E4EE", n=8, mat="glow", bevel=.03), lathe(o + Y * 1.6, Y, [(.44, 0), (.4, .1), (.22, .3), (0, .4)], 8).solid(ROOF)])

# ---------------------------------------------------------------- the cliffs and the white city. FALLS in falls.ts: the gaps below
land = []
# left: three terraces (x from -12 outwards), falls at x = -15.4, -21, -26.7
for i, (x, z, r, top) in enumerate([(-12.4, -27.5, 1.7, 4.6), (-13.6, -29.5, 2.2, 5.6), (-18.1, -26.6, 1.5, 5.6), (-18.3, -29.5, 2.3, 6.6), (-24.0, -25.8, 1.6, 6.4), (-23.4, -29, 2.6, 7.3), (-29.6, -25, 1.8, 7), (-29.5, -28, 3, 7.6), (-34, -26, 3, 6.6),
                                   (-15.6, -31, 2.5, 5.4), (-20.7, -31, 2.6, 6.4), (-26, -30, 2.7, 7), (-11.6, -24.9, 1.0, 1.2), (-17.6, -23.8, 1.1, .9), (-23.0, -23.2, 1.2, 1.5)]):
    land.append(rock(x, z, r, top, 20 + i))
# right: lower, further away, falls at x = 18.3, 23.8
for i, (x, z, r, top) in enumerate([(15.4, -31.5, 1.7, 4.0), (16.2, -33.6, 2.1, 5.0), (21, -30.6, 1.6, 5.4), (21.2, -33.5, 2.4, 6.2), (27, -29.5, 2.0, 6.4), (27, -32.5, 3, 7.0), (32.5, -30, 3, 6.2),
                                   (18.4, -35, 2.4, 4.9), (23.8, -34.5, 2.5, 5.9), (14.6, -28.6, .9, .7), (20.6, -27.8, 1.1, 1.2)]):
    land.append(rock(x, z, r, top, 60 + i))
rig.node("land", (0, 0, 0), land)
city = [
    tower(-19.6, 6.4, -33, 3.1, 2.6, 5, .42), tower(-19.6, 9.3, -33, 1.7, 1.7, 3, .5),
    tower(-24.6, 7.2, -31, 1.7, 3.1, 3), tower(-29.4, 7.6, -28.6, 1.6, 2.7, 3), tower(-14.6, 5.5, -31.5, 1.15, 2.4, 3),
    spire(-22.3, 7.2, -35, 1.0, 9.2), spire(-26.8, 7, -34, .75, 6.4), spire(-12.9, 5.4, -30.4, .5, 3.6),
    tower(22.6, 6.0, -36, 2.4, 2.5, 4, .45), tower(27.2, 6.9, -33.5, 1.6, 2.9, 3), tower(17.4, 4.9, -35.4, 1.1, 2.2, 3), spire(25, 6.4, -37.5, .85, 7.2),
    [bush(x, y, z, r, i) for i, (x, y, z, r) in enumerate([(-13.2, 5.6, -28.2, .9), (-18.3, 6.6, -28.2, .9), (-23.0, 7.3, -27.4, 1), (-28.2, 7.6, -26.2, 1), (16.2, 5, -32.4, .8), (21.4, 6.2, -32, .9), (26.6, 7, -30.8, 1), (-16.8, 6.4, -28.6, .7)])]]
rig.node("land", (0, 0, 0), city)
palm(-12.4, 4.7, -27.4, 2.2, .5, 1.5, 5, "land")
palm(-18.0, 5.7, -26.6, 2.0, -.4, 1.3, 6, "land")
palm(15.3, 4.1, -31.4, 2.2, -.4, 1.4, 7, "land")

# ---------------------------------------------------------------- far: the big stone ring, a viaduct, low cliffs. Simple shapes, the fog does the rest
O, R = V((0, 0, 0)), 9.5
gate = []
for i in range(20):
    a = 18 * i - 90
    gate.append(arc(O, Z, R, 1.7, a + .5, a + 17.5, 1.5, shade(WALL, .92 if i % 2 else 1), seg=3, bevel=.12))
    if i % 5 == 2:
        gate.append(arc(O, Z, R, 2.4, a + 4, a + 14, 1.8, shade(WALL, .82), seg=2, bevel=.12))
gate += [arc(O + Z * 1.5, Z, R, .3, 18 * i - 84, 18 * i - 78, .06, "#BFE9F2", mat="glow", seg=2) for i in range(20)]
gate = move(turn(gate, Y, 16), (-17.5, 6.2, -50))
far = [gate, [box((-17.5 + s * 7.4, .2, -50 - s * 2.1), (4.2, 3.4, 4), shade(WALL, .8), .3, top=(.85, .85)) for s in (-1, 1)]]
far += [rock(x, z, r, t, 100 + i, n=6, col="#8286A8") for i, (x, z, r, t) in enumerate([(-34, -62, 7, 9), (-25, -66, 5, 6), (-13, -70, 5, 2.6), (-3, -76, 6, 1.6), (8, -74, 5, 2.2), (17, -68, 5, 4.2), (25, -62, 5, 7.4), (34, -58, 6, 10), (43, -56, 7, 8), (-45, -56, 7, 11)])]
far += [tower(25, 7.4, -62, 2.6, 3, 0, .5, n=10), tower(33, 10, -58, 3, 3.6, 0, .5, n=10), spire(29, 7, -61, 1, 9), tower(-27, 6.2, -66, 2.6, 3, 0, n=10), spire(-33, 9, -62, 1.1, 8), tower(17, 4.2, -68, 1.8, 2.6, 0, n=10)]
rig.node("far", (0, 0, 0), far)
rig.export(floor=False, cull=False)
