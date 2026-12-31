"""Level 5: the wide round platform of the bronze bridge above the clouds -> public/models/joc/arena_bridge.glb
    /opt/homebrew/bin/blender -b -P blender/arena_bridge.py
World axes and units, as in src/joc/view/frame.ts (camera at z = 6.2, enemy at z = -7, round floor centred on z = -4).
Nodes: floor, inlay, rail (balustrade, lamps, road to the city), land (city and dish island), dish_0..1 (turn slowly), far (silhouettes).
Falling gold and water, clouds, sky and sparks are made in src/joc/arena/bridge.ts; FALLS there must match the lips built here."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

rig = Rig("arena_bridge")
FZ, DEEP = -4, -13
WALL, TRIM, ROCK, GRASS = "#93829A", "#B5824F", "#6B5D7E", "#6E8456"
DARK, METAL, LAMP, BLUE = "#5E5268", "#857080", "#E0874C", "#86D6EC"
BRONZE = shade(C.bronze, .85)

# ---------------------------------------------------------------- floor: rings of matte plates between bronze bands
N = 48
RINGS = [(1.3, 48, "#8A7686"), (3.1, 4, "#756476"), (5.2, 6, "#7F6D7D"), (5.62, 48, None), (8.3, 4, "#776577"), (11, 6, "#6F5E72")]
radii = [r for r, _, _ in RINGS][::-1]
disc = lathe((0, -.1, FZ), Y, [(11, -.9)] + [(r, 0) for r in radii] + [(0, 0)], N)
K = len(RINGS)


def slab(r, c, p):
    if r < 1 or p.z > 4.8 or r > K:
        return None
    _, per, col = RINGS[K - r]
    return (r, ((c + (r % 2) * per // 2) % N) // per) if col else None


rig.node("floor", (0, 0, 0), [
    disc.plates(lambda k: RINGS[K - k[0]][2], slab, gap=.06, h=.1, bevel=.035, vary=.07, facet=.01),
    disc.solid(lambda r, c, p: "#453B4E"),
    [ring((0, -.04, FZ), Y, a, .09, .1, BRONZE, n=N) for a in (1.27, 5.16, 5.6, 8.26)],
    ring((0, -.1, FZ), Y, 11, 1.25, .36, "#85727F", "paint", n=N), ring((0, -.02, FZ), Y, 10.98, .12, .3, BRONZE, n=N)])
# light-blue inlays in the narrow channel; the front belongs to the hero
rig.node("inlay", (0, 0, 0), [arc((0, -.09, FZ), Y, 5.42, .2, a + 8, a + 37, .05, "#6FC3D2", mat="glow", seg=6, bevel=.01) for a in range(0, 360, 45)]
         + [arc((0, -.0, FZ), Y, 9.7, .16, a - 5, a + 5, .03, "#6FC3D2", mat="glow", seg=4, bevel=.01) for a in (20, 45, 135, 160)])


# ---------------------------------------------------------------- balustrade. Angle 0 = straight behind the enemy, positive to the right
def at(a, r, y=0.):
    a = math.radians(a)
    return V((math.sin(a) * r, y, FZ - math.cos(a) * r))


def post(o, deg, k=1., lamp=True):
    """Stout chamfered pillar with a cap and a warm lamp, its lamp side looks along -deg"""
    p = [box((0, .62 * k, 0), (.95 * k, 1.3 * k, .85 * k), METAL, .1 * k, (.86, .86)), box((0, 1.32 * k, 0), (1.08 * k, .22 * k, .98 * k), shade(METAL, 1.12), .08 * k), box((0, .08 * k, 0), (1.15 * k, .26 * k, 1.05 * k), DARK, .06 * k)]
    if lamp:
        p.append(strip((0, .68 * k, .41 * k), Z, .13 * k, .62 * k, LAMP, rim=.06, thick=.05, rimcol=DARK))
    return move(turn(p, Y, deg), o)


def beam(a, b, y, w, h, col, mat="paint"):
    d = b - a
    return box((a + b) / 2 + Y * y, (d.length + .1, h, w), col, .05, mat=mat, rot=(Y, math.degrees(math.atan2(-d.z, d.x))))


rail, STEP, R = [], 11.5, 11.65
turns = [23 + STEP * i for i in range(8)]
for s in (-1, 1):
    for i, a in enumerate(turns):
        rail.append(post(at(s * a, R), -s * a, 1.25 if i == 0 else 1, i % 2 == 0))
        if i:
            p, q = at(s * turns[i - 1], R), at(s * a, R)
            rail += [beam(p, q, 1.05, .42, .3, shade(METAL, 1.05)), beam(p, q, .42, .24, .2, DARK), beam(p, q, 1.24, .2, .08, BRONZE, "metal")]
# the road that leaves the platform and bends to the city on the left
way = curve([(0, 0, FZ - 11), (0, 0, -20), (-3.5, .1, -26), (-10, .3, -31), (-17, .6, -34.5), (-20, .8, -35.5)], 19, 2)
HALF = 3.9


def side(i, k):
    d = (way[min(i + 1, len(way) - 1)] - way[max(i - 1, 0)]).normalized()
    return way[i] + V((-d.z, 0, d.x)) * k


w = lambda i: HALF - 1.2 * i / 18
road = loft([[side(i, -w(i)) + Y * -.12, side(i, w(i)) + Y * -.12, side(i, w(i)) + Y * -1.1, side(i, -w(i)) + Y * -1.1] for i in range(len(way))])
rail.append(road.solid(lambda r, c, p: shade("#78677A", 1 if r % 2 else .9)))
for s in (-1, 1):
    for i in range(1, len(way)):
        p, q = side(i - 1, s * w(i - 1)), side(i, s * w(i))
        rail += [beam(p, q, .8, .34, .3, METAL), beam(p, q, .15, .3, .4, DARK)]
        if i % 3 == 0:
            rail.append(box(q + Y * .5, (.7, 1.3, .7), shade(METAL, 1.08), .08, (.85, .85)))
for i in (4, 7, 10, 13, 16):
    p = way[i]
    d = (way[i + 1] - way[i - 1]).normalized()
    rail.append(box(p + Y * -6.2, (2.4, 10.5, w(i) * 1.7), shade(WALL, .7), .2, (1.0, 1.0), rot=(Y, math.degrees(math.atan2(-d.z, d.x)))))
rig.node("rail", (0, 0, 0), rail)


# ---------------------------------------------------------------- pieces of the city
def rock(x, z, r, top, seed, base=DEEP, n=8, grass=True, col=ROCK):
    """Chunky faceted column with a mossy cap, narrower below: an island in the clouds"""
    q = random.Random(seed)
    k = [q.uniform(.9, 1.1) for _ in range(n)]
    tw, rows = q.uniform(0, 6), []
    for h, g in zip([0, .4, .42, .74, .76, 1], [.6, .84, .8, .98, .94, 1]):
        rows.append([V((x + math.cos(a) * r * g * k[i], base + (top - base) * h, z - math.sin(a) * r * g * k[i])) for i, a in ((i, tw + 2 * PI * i / n) for i in range(n))])
    sh = [q.uniform(.86, 1.1) for _ in range(n * 6)]
    out = [loft(rows).solid(lambda a, b, p: shade(col, sh[(a % 5) * n + b] * (.8 if a in (1, 3) else 1)))]
    if grass:
        g = [[V((x + math.cos(a) * r * m * k[i], top + h, z - math.sin(a) * r * m * k[i])) for i, a in ((i, tw + 2 * PI * i / n) for i in range(n))] for m, h in ((1.0, -.3), (1.05, -.05), (.85, .15))]
        out.append(loft(g).solid(lambda a, b, p: shade(GRASS, 1.05 if a > 0 else .8)))
    return out


def drum(x, y, z, r, h, windows=3, roof=.35, n=16, col=WALL, glow=LAMP, spike=True):
    """Round hall: stone wall, two bronze bands, a stepped dome, glowing windows"""
    o = V((x, y, z))
    body = lathe(o, Y, [(r * 1.1, -.8), (r * 1.1, h * .12), (r, h * .16), (r, h * .74), (r * 1.14, h * .8), (r * 1.14, h * .92), (r * 1.0, h)], n, False)
    d = r * roof
    top = lathe(o + Y * h, Y, [(r, 0), (r * .92, d * .45), (r * .72, d * .8), (r * .7, d * .95), (r * .42, d * 1.25), (r * .3, d * 1.3), (r * .28, d * 1.6), (0, d * 1.85)], n, False)
    out = [body.solid(lambda a, b, p: TRIM if a == 4 else shade(col, (.8, .9, 1, .8, 1, .92, 1)[a] * (1 if b % 2 else .95))), top.solid(lambda a, b, p: shade(TRIM, .9) if a in (2, 4) else shade(col, .92 if b % 2 else 1.04))]
    if spike:
        out.append(cyl(o + Y * (h + d * 1.8), o + Y * (h + d * 1.8 + r * .8), r * .05, TRIM, r * .015, 5, .01))
    for i in range(windows):
        a = math.radians((i - (windows - 1) / 2) * 42)
        k = V((math.sin(a), 0, math.cos(a)))
        out.append(strip(o + Y * h * .46 + k * r * 1.0, k, r * .17, h * .4, glow, rim=r * .05, thick=.08, rimcol=TRIM))
    return out


def spire(x, y, z, r, h, col=WALL):
    prof = [(r * 1.4, -.8), (r * 1.4, h * .12), (r, h * .16), (r * .95, h * .5), (r * 1.25, h * .52), (r * 1.25, h * .57), (r * .7, h * .6), (r * .65, h * .82), (r * .85, h * .84), (r * .85, h * .87), (r * .3, h * .92), (0, h * 1.15)]
    return [lathe((x, y, z), Y, prof, 8, False).solid(lambda a, b, p: TRIM if a in (4, 8, 9) else shade(col, .86 if a in (3, 7) else 1)), strip((x, y + h * .33, z + r * .95), Z, r * .4, h * .24, BLUE, rim=.05, thick=.08, rimcol=TRIM)]


# ---------------------------------------------------------------- left: the city with the golden fall (lip at x = -22.6, z = -36.4, y = 3.0)
GX, GZ = -22.6, -37.5
land = [rock(x, z, r, t, 20 + i) for i, (x, z, r, t) in enumerate([(-19.3, -40, 3.2, 1.6), (-26.4, -40.5, 3.4, 1.8), (-22.6, -44, 6, 2.0), (-30.8, -40, 3.2, 1.2), (-31.5, -45, 5, 2.4), (-14.6, -43.5, 3, .6), (-27.9, -36.2, 1.4, -1.2), (-17.2, -37.2, 1.7, -.2)])]
hall = lathe((GX, 1.4, GZ - 7.4), Y, [(6.6, -.6), (6.6, 1.1), (6.0, 1.3), (6.0, 4.3), (6.5, 4.6), (6.5, 5.3), (5.6, 5.6), (4.6, 6.8), (4.5, 7.2), (3, 8.1), (1.6, 8.5), (1.5, 9.4), (0, 9.9)], 20)
land += [hall.solid(lambda a, b, p: TRIM if a in (4, 8, 10) else shade(WALL, (.78, .9, 1, .8, 1, .95, 1, .9, 1, 1, 1, 1, .8, 1)[a + 1] * (1 if b % 2 else .95))),
         cyl((GX, 11.2, GZ - 7.4), (GX, 13.6, GZ - 7.4), .16, TRIM, .04, 6, .02)]
# the gate: a deep arch with golden light inside, a lip in front
gate = [arc((GX, 4.0, GZ - .5), Z, 2.75, .95, 0, 180, 1.5, shade(WALL, 1.1), seg=9, bevel=.1), arc((GX, 4.0, GZ + .8), Z, 2.3, .26, 0, 180, .34, TRIM, seg=9, bevel=.05)]
gate += [box((GX + s * 2.75, 2.2, GZ + .25), (.95, 3.7, 1.5), shade(WALL, 1.1), .1) for s in (-1, 1)] + [box((GX + s * 3.8, 2.2, GZ - .6), (1.3, 4.4, 2.2), shade(WALL, .86), .15) for s in (-1, 1)]
gate += [plate([(-2.2, -1.6), (2.2, -1.6), (2.2, 0)] + [(2.2 * math.cos(PI * i / 8), 2.2 * math.sin(PI * i / 8)) for i in range(1, 8)] + [(-2.2, 0)], (GX, 4.0, GZ - .3), Z, .2, "#F6A83C", .02, mat="glow"),
         box((GX, 2.35, GZ + .55), (5.0, .9, 2.6), shade(WALL, .8), .12), box((GX - 2.15, 2.95, GZ + .75), (.5, .5, 2.4), TRIM, .06), box((GX + 2.15, 2.95, GZ + .75), (.5, .5, 2.4), TRIM, .06), box((GX, -3, GZ - .2), (6, 10, 2.4), shade(ROCK, .8), .3)]
land += gate
land += [drum(-28.8, 1.5, -40.5, 2.3, 3.2), drum(-17.0, 1.2, -41, 1.9, 2.6), drum(-32.8, 2, -43, 2, 4.4), drum(-13.4, .7, -43.5, 1.3, 2.2, 2),
         spire(-29.6, 2, -45, 1.0, 10.5), spire(-31.6, 1.8, -41.5, .6, 6.5), spire(-17.0, 1.6, -45, .9, 8.6), spire(-15.2, .8, -42.4, .5, 5.2), spire(-25.2, 2, -47.5, .8, 12.5)]


# ---------------------------------------------------------------- sun dishes: a shallow gold bowl of panels on a fork
def bowl(o, r, n=20):
    """Authored around o, looking along +y; the node then leans it. Cells: rows go from the rim outside, over the edge, to the middle inside"""
    f = lambda q: .34 * r * (q / r) ** 2
    out = [(0, -.12 * r)] + [(r * k, f(r * k) - .06 * r) for k in (.3, .7, 1.0)]
    ins = [(r * k, f(r * k)) for k in (.94, .72, .48, .24)] + [(0, 0)]
    s = lathe((0, 0, 0), Y, out + [(r * 1.04, f(r) + .0), (r * .97, f(r) + .03 * r)] + ins, n)
    q = random.Random(int(r * 10))
    tone = [[q.uniform(.86, 1.1) for _ in range(n)] for _ in range(12)]
    return move([s.solid(lambda a, b, p: shade("#7B5A48", .9) if a < 3 else shade(TRIM, 1.1) if a in (3, 4) else shade("#E2A550" if (a + b // 2) % 2 else "#CF9146", tone[a][b])),
                 cyl((0, 0, 0), (0, .52 * r, 0), .035 * r, DARK, .02 * r, 6, .01), ball((0, .54 * r, 0), .07 * r, TRIM, "paint", 8)], o)


def dish(i, o, r, dirn, base):
    """o: middle of the bowl's back; dirn: where it looks; base: y of the ground"""
    o, d = V(o), V(dirn).normalized()
    m = Y.rotation_difference(d).to_matrix()
    rig.node(f"dish_{i}", o, deform(bowl(o, r), lambda p: m @ (p - o) + o))
    foot = V((o.x, base, o.z - .1 * r))
    return [lathe(foot, Y, [(r * .5, -.8), (r * .5, r * .16), (r * .42, r * .2), (r * .42, r * .42), (r * .48, r * .45), (r * .48, r * .54), (r * .3, r * .58)], 14).solid(lambda a, b, p: TRIM if a == 4 else shade(WALL, .85 if a in (0, 3) else 1)),
            cyl(foot + Y * r * .5, o - d * r * .12, r * .13, DARK, r * .1, 8, .05), ball(o - d * r * .1, r * .17, shade(METAL, .9), "paint", 8),
            [strip(foot + Y * r * .3 + V((math.sin(t), 0, math.cos(t))) * r * .42, (math.sin(t), 0, math.cos(t)), r * .05, r * .15, LAMP, rim=.05, thick=.05, rimcol=TRIM) for t in (-.7, 0, .7)]]


# right: the island of the great dish, with one thin blue fall (lip at x = 16.2, z = -23.6, y = .6)
land += [rock(x, z, r, t, 60 + i) for i, (x, z, r, t) in enumerate([(18.4, -28, 3.9, .9), (23.4, -27, 3, 1.3), (14.6, -29.5, 1.6, -.4), (21, -24.4, 1.5, -.6), (24.5, -31, 4, 1.6)])]
land += [dish(0, (18.4, 6.0, -28), 4.5, (-.62, .62, .66), 1.0), drum(23.6, 1.3, -28.2, 1.5, 2.4, 3), spire(25.3, 1.4, -30.5, .75, 7.6), spire(22.0, 1.2, -31.5, .5, 5)]
land += [rock(19, -51, 3.4, .2, 80), dish(1, (19, 3.8, -51), 3.4, (-.5, .66, .7), .2)]
rig.node("land", (0, 0, 0), land)

# ---------------------------------------------------------------- far: arches of the old bridge, faint towers, one more dish. The fog does the rest
far = []
for i in range(9):
    x, z = -12 + i * 5.2, -66 - i * .8
    far += [box((x, -5, z), (1.3, 11, 1.6), shade(WALL, .8), .1), arc((x + 2.6, -1.6, z - .5), Z, 2.35, .6, 0, 180, 1, shade(WALL, .88), seg=6, bevel=.05)]
far.append(box((8.8, 1.15, -69.2), (45, .9, 1.9), shade(WALL, .9), .1, rot=(Y, math.degrees(math.atan2(.8, 5.2)))))
far += [rock(x, z, r, t, 100 + i, n=7, grass=False, col="#7C6C90") for i, (x, z, r, t) in enumerate([(-41, -62, 7, 4), (-34, -72, 6, 2.5), (31, -64, 6, 2.6), (40, -58, 7, 4.4), (47, -66, 8, 5), (-14, -78, 5, 1)])]
far += [drum(-40, 4, -62, 3.2, 4.5, 0), spire(-35, 2.4, -70, 1.3, 13), spire(-44, 4, -63, 1, 10), drum(-14, 1, -78, 2.4, 3, 0), spire(-16.8, .8, -78, .8, 8),
        drum(31, 2.6, -64, 3, 4, 0), spire(35.5, 2.6, -66, 1.2, 12), drum(41, 4.4, -58, 3.4, 4.6, 0)]
rig.node("far", (0, 0, 0), far)
rig.export(floor=False, cull=False)
