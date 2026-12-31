"""The old mountain town of the road to the guards (docs/DRUM.md, src/drum/art/town.ts) -> public/models/joc/drum/town.glb and town_far.glb
    /opt/homebrew/bin/blender -b -P blender/drum_town.py [-- near | far]
near: everything is authored at the origin and looks along +z (houses: middle of the front on the ground, the front at z = 0, width along x);
  house0..7 and house0_far..7_far (the same silhouette and windows with a tenth of the triangles), sail (hub at the origin), fence (3.3 long), lamp / lamp_far (the light at LIGHT),
  barrels, planter, bottles, bollard, garland, washing (across the street, ends at x = +-5.4), ring (wall of a mini-arena with eight lamps), fan, fan_arm (pivot = shoulder).
far: bastion (towers and walls beside the gate), trio (the three guards as shadows), citadel.
MATERIALS: paint = own colour, wall / gloss = takes the wall / roof colour of the house, metal = bronze, cloth = waves in the wind, glow = window, glass = lamp.
  The face colour of glow and glass is no colour: red * 32 = number of the window (lamp); the code finds out by itself where on the pane a point lies."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

WHAT = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["near", "far"]
DIR = os.path.join(OUT, "drum")
material("wall", 0, .9), material("cloth", 0, .9), material("glass", 0, .5, 1)
O = V((0, 0, 0))
STONE, STONE2, DARK, WOOD, WOOD2, BRONZE, GOLD, TINT = "#8F869B", "#776F88", "#4B4760", "#6A4650", "#4C3A4C", "#8A5F3E", "#9C6E45", "#FFFFFF"
TEAL, LEAF, LEAF2, ROSE, CREAM, CLAY = "#3E7A72", "#55806A", "#456C60", "#C67C92", "#E4D8C8", "#93605A"
LIGHT = (0, 3.46, .62)
at = lambda deg, r, y=0.0: V((math.sin(math.radians(deg)) * r, y, math.cos(math.radians(deg)) * r))
fine = True                     # False while the far copies are made


# ---------------------------------------------------------------- small pieces
def cube(c, size, col, mat="paint", top=(1, 1), skip=""):
    """plain block, 12 triangles; skip: sides nobody sees, of 'bkfud' (bottom, bacK, Front, Up, sides = d)"""
    a, b, d = (q / 2 for q in size)
    c = V(c)
    v = [c + V((x * a * (top[0] if y > 0 else 1), y * b, z * d * (top[1] if y > 0 else 1))) for y in (-1, 1) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    f = {"b": [(3, 2, 1, 0)], "u": [(4, 5, 6, 7)], "f": [(0, 1, 5, 4)], "k": [(2, 3, 7, 6)], "d": [(1, 2, 6, 5), (3, 0, 4, 7)]}
    return Part(v, [q for k, fs in f.items() if k not in skip for q in fs], col, mat, orient=False)


def block(c, size, col, mat="paint", bevel=.07, top=(1, 1)):
    return box(c, size, col, bevel, top, mat) if fine else cube(c, size, col, mat, top, "b")


def slab(o, w, h, t, col, mat="paint", n=Z, bevel=.04):
    """flat stone lying on a surface: 18 triangles"""
    return plate(rect(w, h), o, n, t, col, bevel, Y, mat)


def arch(w, h, k=5):
    """outline with a round head, standing on the origin"""
    r = w / 2
    return [(-r, 0), (r, 0)] + [(math.cos(PI * i / k) * r, h - r + math.sin(PI * i / k) * r) for i in range(k + 1)]


def circle(r, k=10):
    return [(math.cos(2 * PI * i / k) * r, math.sin(2 * PI * i / k) * r) for i in range(k)]


def pane(outline, o, n, num, mat="glow"):
    x, y, z = frame(n, Y)
    return Part([V(o) + x * p[0] + y * p[1] for p in outline], [tuple(range(len(outline)))], (num / 32, 0, 0), mat, orient=False)


class Count:
    n = 0


def num():
    Count.n += 1
    return Count.n


def window(c, w=.9, h=1.35, n=Z, col=WOOD, sill=True, flowers=False, shutters=None, head=True):
    """c: middle of its foot, on the wall"""
    c, n = V(c), V(n).normalized()
    x = frame(n, Y)[0]
    out = (lambda a, b, k: arch(a, b, k)) if head else (lambda a, b, k: [(-a / 2, 0), (a / 2, 0), (a / 2, b), (-a / 2, b)])
    if not fine:
        return [pane(out(w * 1.06, h * 1.04, 3), c + n * .05, n, num())]
    p = [plate(out(w + .3, h + .15, 5), c - Y * .04, n, .12, col, .035, Y), pane(out(w, h, 5), c + n * .13 + Y * .02, n, num())]
    tilt = math.degrees(math.atan2(n.x, n.z))
    if sill:
        p += [turn([cube((0, -.05, .14), (w + .46, .13, .32), STONE, skip="k")], Y, tilt)]
        p[-1] = move(p[-1], c)
    if flowers:
        b = [cube((0, .1, .3), (w + .2, .24, .28), CLAY, skip="kb", top=(1.06, 1.1))]
        for i in range(4):
            q = (i - 1.5) * w * .3
            b += [dome((q, .28 + .05 * (i % 2), .3), (.17, .15, .16), 5, 2, -20, 90).solid(ROSE if i % 2 else LEAF)]
        p += move(turn(b, Y, tilt), c)
    if shutters:
        for s in (-1, 1):
            p += [slab(c + x * s * (w / 2 + .33) + Y * (h * .46), .34, h * .92, .07, shutters, n=n, bevel=.03)]
    return p


def rose(c, r, n=Z, col=WOOD):
    """round window"""
    c, n = V(c), V(n)
    return [pane(circle(r, 6), c + n * .05, n, num())] if not fine else [plate(circle(r + .16, 12), c, n, .13, col, .04, Y), pane(circle(r, 12), c + n * .14, n, num())]


def door(c, w=1.05, h=1.95, col=WOOD2, steps=2):
    c = V(c)
    if not fine:
        return [plate(arch(w, h, 2), c, Z, .06, col, .01, Y)]
    p = [plate(arch(w + .42, h + .22, 6), c, Z, .13, STONE, .05, Y), plate(arch(w, h, 6), c + Z * .12, Z, .05, col, .02, Y), pane(arch(w * .52, h * .36, 4), c + V((0, h * .55, .18)), Z, num()), bolt(c + V((w * .3, h * .42, .17)), Z, .07, GOLD)]
    p += [cube(c + V((0, .1 + .16 * (steps - 1 - i), .28 + .26 * i)), (w + .5 + .16 * i, .2 + .0 * i, .5), STONE if i % 2 else STONE2, skip="k") for i in range(steps)]
    return p


def pipe(path, r=.1, rings=(.3, .7)):
    """bronze gutter down a wall"""
    if not fine:
        return []
    c = curve(path, 9)
    p = [tube(path, r, BRONZE, "metal", 6, 7)]
    for t in rings:
        a = c[int(t * 8)]
        d = (c[int(t * 8) + 1] - a).normalized()
        p += [ring(a, d, r * .8, r * .75, .14, GOLD, n=7)]
    return p


def slope(a, b, z0, z1, t=.17, bend=.22, col=TINT, mat="gloss"):
    """one side of a roof whose ridge runs along z: a = eave (x, y), b = ridge; hangs a little in the middle, the end towards the street is cut slightly askew"""
    a, b = V((*a, 0)), V((*b, 0))
    m = a.lerp(b, .42) - Y * bend
    up = V((-(b - a).y, (b - a).x, 0)).normalized()
    up = -up if up.y < 0 else up
    low = [a, m, b]
    hi = [q + up * t for q in low]
    v = [V((q.x, q.y, z)) for z in (z0, z1) for q in low + hi]
    f = [(3, 4, 10, 9), (4, 5, 11, 10), (0, 3, 9, 6), (0, 1, 4, 3), (1, 2, 5, 4), (6, 9, 10, 7), (7, 10, 11, 8), (0, 6, 7, 1), (1, 7, 8, 2)]
    if a.x < b.x:
        f = [q[::-1] for q in f]
    p = Part(v, f, col, mat, [TOP, TOP] + [EDGE] * 5 + [SIDE] * 2, orient=False)
    return p


def gable(w, d, y, h, z=0.0, over=.42, wall=TINT, bend=.22, trim=WOOD, x=0.0):
    """steep roof, ridge at right angles to the street, its gable looks at it"""
    e = w / 2 + over
    drop = over * h / (w / 2) * .8
    p = [slope((x + s * e, y - drop), (x, y + h), z - d, z + over, bend=bend) for s in (-1, 1)]
    p += [Part([(x - w / 2, y, z), (x + w / 2, y, z), (x, y + h * .97, z)], [(0, 1, 2)], wall, "wall", orient=False), Part([(x - w / 2, y, z - d), (x + w / 2, y, z - d), (x, y + h * .97, z - d)], [(2, 1, 0)], wall, "wall", orient=False)]
    if fine:
        for s in (-1, 1):                                                                   # barge boards with a bronze ball at the foot
            a, b = V((x + s * (e + .02), y - drop - .05, z + over + .04)), V((x, y + h - .02, z + over + .04))
            m = a.lerp(b, .42) - Y * bend
            p += [sweep([a, m, b], [(.07, .16), (.07, .15), (.07, .14)], 3, rect(2, 2), smooth=0).solid(trim), ball(a, .17, GOLD, "metal", 7)]
        p += [cyl(V((x, y + h + .02, z + over)), V((x, y + h + .75, z + over)), .1, GOLD, .02, 6, .02, "metal"), ball((x, y + h + .3, z + over), .17, GOLD, "metal", 7)]
    return p


def ridge(w, d, y, h, x=0.0, z=0.0, over=.4, bend=.2):
    """roof with its ridge along the street"""
    p = [gable(d, w + over, y, h, 0, over, bend=bend)]
    return move(turn(p, Y, 90), (x - w / 2 - over * .0, 0, z - d / 2))


def chimney(c, h=1.8, w=.8, col=CLAY):
    c = V(c)
    p = [block(c + Y * h / 2, (w, h, w), col, bevel=.06, top=(.9, .9))]
    if fine:
        p += [cube(c + Y * (h + .06), (w * 1.25, .2, w * 1.25), STONE), cyl(c + Y * (h + .1), c + Y * (h + .55), .2, CLAY, .16, 7, .03)]
    return p


def beam(a, b, w=.2, col=WOOD):
    a, b = V(a), V(b)
    return [box(a.lerp(b, .5), ((b - a).length, w, w), col, .04, rot=(Z, math.degrees(math.atan2(b.y - a.y, b.x - a.x))))] if fine else []


def corners(w, h, z=0.0, y=0.0, x=0.0, k=4, col=STONE):
    """big stones at the corners"""
    return [slab((x + s * (w / 2 - (.26 if i % 2 else .34)), y + (i + .5) * h / k, z - .02), .52 if i % 2 else .68, h / k - .07, .1, col if i % 3 else STONE2) for s in (-1, 1) for i in range(k)] if fine else []


def crooked(parts, lean=.03, belly=.12, twist=0.0):
    """old houses have settled"""
    return deform(parts, lambda q: V((q.x + lean * max(0, q.y - .4) + .05 * math.sin(q.y * 1.1), q.y + twist * q.x * min(1, max(0, q.y) / 3), q.z + belly * math.sin(min(1, max(0, q.y) / 6) * PI) * (1 if q.z > -1 else 0))))


# ---------------------------------------------------------------- the houses
def house0():
    """tall house of a glass-maker: each floor steps out over the one below, steep gable, balcony"""
    p = [block((0, 1.4, -2.1), (5.2, 2.8, 4.2), TINT, "wall"), block((0, 3.95, -1.95), (5.6, 2.3, 4.5), TINT, "wall"), block((0, 6.2, -1.8), (5.9, 2.3, 4.8), TINT, "wall")]
    p += corners(5.2, 2.75) + beam((-3.0, 2.78, .28), (3.0, 2.82, .28), .3) + beam((-3.1, 5.08, .5), (3.1, 5.02, .5), .3)
    p += door((-1.45, .3, 0)) + window((1.1, .95, 0), 1.35, 1.6, flowers=True)
    p += window((-1.5, 3.35, .3), .9, 1.3, shutters=TEAL) + window((1.5, 3.35, .3), .9, 1.3, flowers=True)
    p += window((-1.75, 5.65, .6), .8, 1.25) + window((0, 5.4, .6), .95, 1.65, sill=False) + window((1.75, 5.65, .6), .8, 1.25)
    p += gable(5.9, 4.8, 7.3, 3.3, .6) + rose((0, 8.35, .6), .5)
    if fine:
        p += [box((0, 5.28, 1.05), (2.3, .16, .95), WOOD, .04)] + [cyl((-1.05 + i * .42, 5.35, 1.45), (-1.05 + i * .42, 6.0, 1.45), .045, BRONZE, n=4, bevel=.01, mat="metal") for i in range(6)] + [cube((0, 6.02, 1.45), (2.3, .1, .12), GOLD, "metal")]
        p += [box((s * .9, 5.05, .85), (.16, .5, .6), WOOD2, .03) for s in (-1, 1)]
        p += pipe([(3.05, 7.1, .75), (2.95, 6.2, .75), (2.75, 5.0, .5), (2.68, 3.0, .45), (2.55, 2.4, .2), (2.55, .25, .2)], .11, (.15, .5, .85))
    return crooked(p, .035, .1) + chimney((1.9, 8.1, -2.6), 2.4)


def house1():
    """shop: a wide lit window under a striped awning, a glass ball as its sign"""
    p = [block((0, 1.55, -2.2), (6.0, 3.1, 4.4), TINT, "wall"), block((0, 4.2, -2.1), (6.1, 2.3, 4.5), TINT, "wall")] + corners(6.0, 3.0) + beam((-3.15, 3.12, .16), (3.15, 3.06, .16), .34)
    p += window((-1.0, .85, 0), 2.7, 1.75, head=False, col=WOOD2) + door((1.85, .3, 0), 1.0, 1.9)
    p += window((-1.8, 3.65, .13), .95, 1.35, flowers=True) + window((0, 3.65, .13), .95, 1.35) + window((1.8, 3.65, .13), .95, 1.35, flowers=True)
    p += ridge(6.1, 4.5, 5.3, 2.5, 0, .15)
    p += [cube((0, 6.35, -.55), (1.5, 1.5, 1.6), TINT, "wall")] + gable(1.5, 1.7, 7.05, .95, .27, .22, bend=.06) + rose((0, 6.55, .26), .42)
    if fine:
        for i in range(6):                                                                  # awning
            x0 = -2.5 + i * .5
            p += [Part([(x0, 3.0, .12), (x0 + .5, 3.0, .12), (x0 + .5, 2.52, 1.0), (x0, 2.52, 1.0), (x0 + .5, 2.3, 1.02), (x0 + .25, 2.2, 1.02), (x0, 2.3, 1.02)], [(3, 2, 1, 0), (6, 5, 4, 2, 3)], CREAM if i % 2 else "#8C4358", "paint", orient=False)]
        p += [tube([(2.75, 3.35, .1), (2.75, 3.5, .7), (2.75, 3.45, 1.15)], .05, BRONZE, "metal", 5, 4), ring((2.75, 3.38, 1.15), Y, .1, .07, .12, GOLD, n=7), dome((2.75, 3.0, 1.15), .33, 8, 5).solid((num() / 32, 0, 0), "glow"), ring((2.75, 3.0, 1.15), Y, .31, .06, .09, GOLD, n=10)]
        p += pipe([(-3.1, 5.2, .35), (-3.0, 4.6, .4), (-2.85, 3.2, .4), (-2.85, .2, .2)], .1, (.2, .6))
    return crooked(p, -.025, .06) + chimney((-1.9, 6.0, -3.0), 2.5, .95)


def house2():
    """corner tower with a pointed hat, a low wing beside it"""
    T = V((-1.55, 0, -1.55))
    prof = [(1.72, 0), (1.6, .9), (1.5, 3.1), (1.5, 5.2), (1.78, 5.7), (1.78, 7.1)]
    p = [lathe(T, Y, prof, 10 if fine else 7, False).solid(TINT, "wall"), lathe(T, Y, [(2.2, 6.95), (1.35, 8.1), (.55, 9.6), (0, 11.0)], 10 if fine else 7, False).solid(TINT, "gloss"), Part([T + at(36 * i, 2.2, 6.95) for i in range(10)], [tuple(reversed(range(10)))], WOOD2, orient=False)]
    if fine:
        p += [ring(T + Y * 5.45, Y, 1.52, .2, .2, WOOD, "paint", 10), ring(T + Y * 6.98, Y, 2.08, .16, .16, GOLD, n=10), ring(T + Y * 1.0, Y, 1.55, .12, .2, STONE, "paint", 10), ball(T + Y * 11.0, .19, GOLD, "metal", 7), cyl(T + Y * 11.0, T + Y * 11.7, .06, GOLD, .01, 5, .01, "metal")]
    for a in (-52, 0, 52):
        p += window(T + at(a, 1.72 if fine else 1.74, 5.85), .72, 1.0, at(a, 1), sill=False)
    p += window(T + at(0, 1.42, 3.5), .8, 1.25, flowers=True) + window(T + at(-58, 1.42, 3.2), .7, 1.1, at(-58, 1)) + door(T + at(0, 1.5, .2), .95, 1.8)
    p += [block((1.45, 1.75, -2.2), (3.2, 3.5, 4.0), TINT, "wall")] + corners(3.2, 3.4, -.2, x=1.45) + gable(3.2, 4.0, 3.5, 2.6, -.2, .36, x=1.45)
    p += window((1.45, .95, -.2), 1.35, 1.6, flowers=True, col=WOOD2) + rose((1.45, 4.35, -.2), .42)
    p += pipe([(3.25, 3.3, .1), (3.1, 2.9, .05), (3.0, 2.2, .0), (3.0, .2, .0)], .1, (.4, .8))
    return crooked(p, .02, .04) + chimney((2.3, 4.2, -2.9), 2.2, .7)


def house3():
    """glass works: a big kiln like a bottle behind a low workshop with a round fire window"""
    K = V((1.2, 0, -3.1))
    p = [lathe(K, Y, [(2.3, 0), (2.45, 1.6), (2.2, 3.8), (1.45, 5.8), (.95, 7.4), (.9, 8.6), (1.15, 8.75), (1.1, 9.1)], 10 if fine else 7, False).solid(CLAY if fine else shade(CLAY, .85))]
    if fine:
        p += [ring(K + Y * h, Y, r, .12, .22, BRONZE, n=10) for h, r in ((4.2, 2.02), (6.2, 1.32), (8.1, .9))]
    p += [block((-.1, 1.6, -1.6), (5.9, 3.2, 3.2), TINT, "wall")] + corners(5.9, 3.1, x=-.1) + ridge(5.9, 3.2, 3.2, 1.35, -.1, .05, .42, .08)
    p += rose((-1.45, 1.75, 0), .92, col=BRONZE) + door((1.0, .3, 0), 1.1, 1.95) + window((2.35, 1.1, 0), .7, 1.2)
    if fine:
        p += [box((-1.45, .5, .38), (2.5, .12, .6), WOOD, .03), cube((-2.4, .24, .38), (.14, .46, .5), WOOD2), cube((-.5, .24, .38), (.14, .46, .5), WOOD2)]
        for i in range(4):                                                                  # what they made today
            x = -2.35 + i * .6
            r = .2 + .06 * (i % 2)
            p += [dome((x, .58 + r, .38), r, 7, 4).solid((num() / 32, 0, 0), "glow"), cyl((x, .56 + r * 1.9, .38), (x, .66 + r * 2.1, .38), .07, GOLD, n=5, bevel=.01, mat="metal")]
        p += pipe([(2.95, 3.1, .3), (2.8, 2.6, .25), (2.75, 1.6, .2), (2.75, .2, .2)], .1, (.35, .8))
    return crooked(p, -.012, .03)


def house4():
    """mill: a tower that narrows, wooden gallery; its sails are a model of their own, hub at (0, 6.6, -2.4)"""
    T = V((0, 0, -2.4))
    k = 10 if fine else 7
    p = [lathe(T, Y, [(2.55, 0), (2.4, .7), (2.15, 2.9)], k, False).solid(STONE2), lathe(T, Y, [(2.0, 2.9), (1.45, 6.6)], k, False).solid(TINT, "wall"), lathe(T, Y, [(1.8, 6.5), (1.72, 7.1), (1.2, 7.95), (0, 8.4)], k, False).solid(TINT, "gloss")]
    p += door((0, .25, -.05), 1.1, 1.95) + window((0, 3.6, -.55), .85, 1.25) + window((0, 5.25, -.8), .6, .85, sill=False) + window(T + at(62, 2.38, 1.0), .75, 1.1, at(62, 1)) + window(T + at(-62, 2.38, 1.0), .75, 1.1, at(-62, 1)) + window(T + at(70, 1.88, 3.8), .6, 1.0, at(70, 1), sill=False) + window(T + at(-70, 1.88, 3.8), .6, 1.0, at(-70, 1), sill=False)
    if fine:
        p += [ring(T + Y * 2.95, Y, 2.1, .75, .16, WOOD, "paint", 12), ring(T + Y * 3.62, Y, 2.72, .1, .1, GOLD, n=12), ring(T + Y * 6.55, Y, 1.5, .4, .18, GOLD, n=10), ball(T + Y * 8.5, .22, GOLD, "metal", 7)]
        p += [cyl(T + at(30 * i, 2.76, 2.95), T + at(30 * i, 2.76, 3.6), .05, WOOD, n=4, bevel=.01, smooth=False) for i in range(12)]
        p += [box((2.1, .42, .1), (.85, .84, .7), "#7C6A66", .12), box((2.55, .28, .75), (.7, .56, .6), "#8D7A70", .12)]          # sacks
    return crooked(p, .015, 0)


def house5():
    """round roof like a barrel, one big round window"""
    r, n = 2.95, 8 if fine else 5
    pts = [(math.cos(PI * i / n) * r, 3.0 + math.sin(PI * i / n) * r * .92) for i in range(n + 1)]
    p = [block((0, 1.5, -2.0), (5.7, 3.0, 4.0), TINT, "wall"), plate([(-2.85, 2.9), (2.85, 2.9)] + [(x * .965, 3.0 + (y - 3.0) * .965) for x, y in pts], (0, 0, -.12), Z, .12, TINT, .02, Y, "wall")] + corners(5.7, 2.95)
    q = [(x * 1.12, 3.0 + (y - 3.0) * 1.12) for x, y in pts]
    v = [V((x, y, z)) for z in (.42, -4.2) for x, y in pts + q]
    m = n + 1
    f = [(m + i, 3 * m + i, 3 * m + i + 1, m + i + 1) for i in range(n)] + [(i, m + i, m + i + 1, i + 1) for i in range(n)] + [(i, i + 1, 2 * m + i + 1, 2 * m + i) for i in range(n)]
    p += [Part(v, [k[::-1] for k in f], TINT, "gloss", [TOP] * n + [EDGE] * n + [SIDE] * n, orient=False)]
    if fine:
        p += [sweep([(x * 1.08, 3.0 + (y - 3.0) * 1.08, .46) for x, y in pts], [(.09, .16)] * 3, n, rect(2, 2), up=Z, smooth=0).solid(GOLD, "metal")] + [ball((s * 3.18, 3.0, .46), .24, GOLD, "metal", 8) for s in (-1, 1)] + beam((-3.0, 3.0, .08), (3.0, 3.0, .08), .26)
        p += [cube((0, 6.05, -.6), (.7, .34, .7), WOOD), cyl((0, 6.1, -.6), (0, 6.6, -.6), .26, STONE, .2, 7)]
        p += pipe([(-2.75, 2.9, .3), (-2.65, 2.2, .24), (-2.65, .2, .2)], .1, (.4, .8))
    p += rose((0, 4.25, 0), .86, col=BRONZE) + door((-1.45, .3, 0), 1.1, 1.95) + window((.35, .95, 0), .85, 1.4, flowers=True) + window((1.75, .95, 0), .85, 1.4, flowers=True)
    return crooked(p, .012, .03)


def house6():
    """round hall with a dome, arches all around"""
    T, k = V((0, 0, -2.7)), 12 if fine else 8
    p = [lathe(T, Y, [(2.85, 0), (2.85, .5), (2.6, .55), (2.6, 3.7), (2.95, 3.8), (2.95, 4.15), (2.5, 4.3)], k, False).solid(TINT, "wall"), lathe(T, Y, [(2.62, 4.2), (2.5, 5.0), (1.95, 6.0), (1.1, 6.6), (.55, 6.75)], k, False).solid(TINT, "gloss"), lathe(T, Y, [(.62, 6.6), (.62, 7.5), (.8, 7.55), (.5, 8.0), (0, 8.7)], 6, False).solid(lambda r, c, q: STONE if r < 2 else BRONZE)]
    for a in (-72, -36, 0, 36, 72):
        c = T + at(a, 2.52, .85)
        p += window(c, .92, 2.15, at(a, 1), STONE, sill=False)
        if fine:
            p += [slab(T + at(a + 18, 2.5, 2.1), .42, 3.2, .22, STONE, n=at(a + 18, 1), bevel=.05)]
    p += [pane([(-.22, 0), (.22, 0), (.22, .55), (-.22, .55)], T + at(a, .64, 6.8), at(a, 1), num()) for a in (-60, 0, 60)]
    if fine:
        p += [ring(T + Y * 3.98, Y, 2.9, .12, .16, GOLD, n=12), ring(T + Y * 6.72, Y, .6, .22, .14, GOLD, n=8)] + [sweep([T + at(30 * i, 2.62, 4.4), T + at(30 * i, 2.5, 5.1), T + at(30 * i, 1.95, 6.05), T + at(30 * i, .9, 6.7)], [(.06, .06)] * 2, 3, rect(2, 2), smooth=0).solid(BRONZE, "metal") for i in range(-3, 4)]
        p += [cube((0, .12, .35), (2.6, .24, .9), STONE2), cube((0, .32, .15), (2.1, .2, .6), STONE)]
    return p


def house7():
    """tall hall of the avenue: a high lit arch between pillars, a banner"""
    p = [block((0, 3.3, -2.2), (5.6, 6.6, 4.2), TINT, "wall"), block((0, 6.95, -2.1), (6.3, .7, 4.9), STONE), block((0, .35, -2.1), (6.2, .7, 4.7), STONE2)]
    p += window((-1.0, 1.1, -.1), 1.9, 4.4, col=STONE, sill=False)
    p += [cube((0, 7.75, -2.1), (3.4, 1.0, 3.2), TINT, "wall", skip="b"), lathe((0, 0, -2.1), Y, [(1.75, 8.2), (1.6, 8.9), (1.0, 9.6), (0, 9.9)], 10 if fine else 6, False).solid(TINT, "gloss")] + rose((0, 7.8, -.5), .32)
    if fine:
        for x in (-2.55, .55, 2.55):
            p += [slab((x, 3.75, -.12), .62, 5.9, .4, STONE), slab((x, 1.0, .2), .8, .55, .2, STONE2), slab((x, 6.35, .2), .8, .4, .2, GOLD, "metal")]
        p += [cyl((.95, 6.15, .52), (2.25, 6.15, .52), .07, GOLD, n=6, bevel=.02, mat="metal"), ball((.9, 6.15, .52), .13, GOLD, "metal", 6), ball((2.3, 6.15, .52), .13, GOLD, "metal", 6), ball((0, 9.95, -2.1), .2, GOLD, "metal", 7)]
        v = [V((1.05 + .55 * i, 6.1 - .72 * j - (.35 if j == 5 and i != 1 else 0) + (.0), .53)) for j in range(6) for i in range(3)]
        q = [(j * 3 + i, j * 3 + 3 + i, j * 3 + 4 + i, j * 3 + 1 + i) for j in range(5) for i in range(2)]
        p += [Part(v, q, "#74314C", "cloth", orient=False), plate([(-.26, .34), (0, .12), (.26, .34), (.26, .12), (0, -.1), (-.26, .12)][::-1], (1.6, 4.6, .56), Z, .02, "#B08A5C", .005, Y, "cloth"), plate([(-.26, .34), (0, .12), (.26, .34), (.26, .12), (0, -.1), (-.26, .12)][::-1], (1.6, 4.1, .56), Z, .02, "#B08A5C", .005, Y, "cloth")]
    return p


# ---------------------------------------------------------------- things of the street
def sail():
    p = [cyl((0, 0, -.9), (0, 0, .2), .24, WOOD2, n=8), cyl((0, 0, .1), (0, 0, .34), .42, GOLD, .3, 8, .05, "metal")]
    for i in range(4):
        b = [cube((0, 1.75, .12), (.13, 3.0, .1), WOOD, skip="b")] + [Part([(.08, .75, .1), (.86, .9, .02), (.98, 3.2, .02), (.08, 3.1, .1)], [q], CREAM, "cloth", orient=False) for q in ((0, 1, 2, 3), (3, 2, 1, 0))]
        b += [cube((.5, y, .07), (.95, .07, .07), WOOD, skip="b") for y in (.85, 1.6, 2.35, 3.1)]
        p += turn(b, Z, 90 * i + 20)
    return p


def fence():
    """3.3 of a balustrade, its post at x = -1.65 (half of it belongs to the next one)"""
    Count.n = 0
    p = [box((0, .16, 0), (3.3, .32, .56), STONE2, .05), box((0, .98, 0), (3.3, .2, .6), STONE, .05), cube((.1, .6, 0), (2.7, .64, .3), DARK)]
    p += [lathe((-.85 + .5 * i, .3, .06), Y, [(.13, 0), (.19, .2), (.09, .42), (.14, .6)], 6, False).solid(STONE, smooth=True) for i in range(5)]
    p += [box((-1.65, .62, 0), (.74, 1.24, .74), STONE, .07), box((-1.65, 1.32, 0), (.94, .18, .94), STONE2, .05), box((-1.65, 1.47, 0), (.6, .14, .6), BRONZE, .04, mat="metal"), slab((-1.65, .72, .36), .46, .56, .05, BRONZE, "metal"), pane([(-.15, 0), (.15, 0), (.15, .36), (-.15, .36)], (-1.65, .54, .42), Z, num()), pane([(-.15, 0), (.15, 0), (.15, .36), (-.15, .36)], (-2.03, .54, 0), -X, num()), pane([(-.15, 0), (.15, 0), (.15, .36), (-.15, .36)], (-1.27, .54, 0), X, num())]
    return p


def lantern(c, s=1.0, lid=TEAL, n=6, id=1, full=True):
    """glass between bronze bars, a green hat; c = middle of the light"""
    c = V(c)
    glass = lathe(c, Y, [(.2 * s, -.3 * s), (.32 * s, .26 * s)], n, False).solid((id / 32, 0, 0), "glass")
    p = [glass, lathe(c, Y, [(.48 * s, .24 * s), (.42 * s, .36 * s), (.17 * s, .58 * s), (0, .62 * s)], n, False).solid(lid)]
    if not full:
        return p
    p += [lathe(c, Y, [(0, -.5 * s), (.08 * s, -.48 * s), (.12 * s, -.36 * s), (.27 * s, -.33 * s), (.27 * s, -.27 * s), (0, -.27 * s)], n, False).solid(BRONZE, "metal"), ring(c + Y * .27 * s, Y, .33 * s, .15 * s, .08 * s, GOLD, n=n), ball(c + Y * .66 * s, .1 * s, GOLD, "metal", 6)]
    for i in range(n):
        a = 360 * (i + .5) / n
        p += [tube([c + at(a, .22 * s, -.3 * s), c + at(a, .34 * s, .26 * s)], .03 * s, BRONZE, "metal", 3, 1)]
    return p


def lamp():
    L = V(LIGHT)
    if not fine:
        return [cyl((0, 0, 0), (0, .8, 0), .26, DARK, .14, 5, .02), cyl((0, .8, 0), (0, 4.3, 0), .09, DARK, .07, 4, .01), tube([(0, 4.1, 0), (0, 4.75, .1), (0, 4.75, .5), (0, 4.15, .62)], .05, BRONZE, "metal", 3, 4)] + lantern(L, 1.12, n=5, full=False)
    p = [cyl((0, 0, 0), (0, .24, 0), .44, STONE2, .42, 8, .05, smooth=False), lathe(O, Y, [(.34, .24), (.27, .5), (.2, .95), (.16, 1.0)], 8, False).solid(TEAL), ring((0, .3, 0), Y, .3, .1, .12, GOLD, n=8), ring((0, 1.0, 0), Y, .12, .12, .12, GOLD, n=8)]
    p += [cyl((0, 1.0, 0), (0, 4.35, 0), .1, DARK, .075, 8, .01, "joint"), ring((0, 1.45, 0), Y, .08, .09, .1, GOLD, n=8), ring((0, 3.05, 0), Y, .07, .08, .1, GOLD, n=8), ring((0, 4.0, 0), Y, .06, .1, .14, GOLD, n=8), ball((0, 4.5, 0), .15, GOLD, "metal", 7)]
    p += [tube([(0, 4.05, .02), (0, 4.75, .12), (0, 5.0, .42), (0, 4.78, .7), (0, 4.4, .66), (0, 4.14, .62)], .055, GOLD, "metal", 6, 9), tube([(0, 3.1, .05), (0, 3.35, .3), (0, 3.8, .22), (0, 4.1, .1)], .035, BRONZE, "metal", 4, 5)]
    return p + lantern(L, 1.12)


def barrel(c, r=.4, h=.95):
    c = V(c)
    return [lathe(c, Y, [(r * .82, 0), (r, h * .3), (r, h * .7), (r * .82, h), (0, h - .04)], 7, False).solid(lambda k, q, p: WOOD if q % 2 else "#7A5358")] + [ring(c + Y * h * q, Y, r * .93,   .05, .09, BRONZE, n=7) for q in (.22, .78)]


def barrels():
    return barrel((-.45, 0, 0)) + barrel((.42, 0, -.12), .36, .85) + [box((1.15, .3, .02), (.6, .6, .6), WOOD, .04), cube((1.15, .3, .33), (.62, .1, .03), WOOD2), cube((1.12, .72, 0), (.4, .24, .4), "#7C6A66")]


def planter():
    p = [box((0, .26, 0), (1.9, .52, .66), STONE, .06, top=(1.04, 1.08)), cube((0, .53, 0), (1.7, .06, .5), "#3A3440", skip="b")]
    p += [dome((x, .55 + r * .5, z), (r, r * .95, r * .9), 7, 3, -30, 90).solid(c) for x, r, z, c in ((-.58, .4, 0, LEAF), (.08, .5, -.05, LEAF2), (.66, .36, .03, LEAF))] + [dome((x, y, z), .09, 4, 2, 0, 90).solid(ROSE) for x, y, z in ((-.7, 1.05, .16), (-.4, 1.0, .24), (.0, 1.18, .28), (.3, 1.05, .3), (.7, .98, .18))]
    return p


def bottles():
    """hand cart with glass balls"""
    Count.n = 0
    p = [box((0, .62, 0), (1.5, .14, .85), WOOD, .03), cube((0, .82, .4), (1.5, .24, .07), WOOD2), cube((0, .82, -.4), (1.5, .24, .07), WOOD2), cube((-1.05, .7, .3), (.8, .07, .07), WOOD), cube((-1.05, .7, -.3), (.8, .07, .07), WOOD)]
    p += [ring((.25, .42, z), Z, .3, .11, .1, WOOD2, "paint", 9) for z in (-.5, .5)] + [ball((.25, .42, .54), .12, GOLD, "metal", 6)]
    return p + [dome((x, .7 + r, z), r, 7, 4).solid((num() / 32, 0, 0), "glow") for x, r, z in ((-.45, .24, .1), (.02, .29, -.08), (.5, .25, .08))]


def bollard():
    return [lathe(O, Y, [(.2, 0), (.17, .1), (.12, .16), (.105, .5), (.15, .54), (.15, .6), (.1, .7), (0, .74)], 5, False).solid(lambda r, c, p: GOLD if r in (4, 5) else DARK, "paint")]


def rope(sag, y=6.6, w=5.4, n=12):
    return [V((-w + 2 * w * i / n, y - sag * (1 - (2 * i / n - 1) ** 2), 0)) for i in range(n + 1)]


def garland():
    """a wire over the street with glass balls that wait for light"""
    Count.n = 0
    r = rope(1.1)
    p = [sweep(r, [.03, .03], 12, poly(3), smooth=0, caps=False).solid(DARK)]
    for i in range(1, 12):
        if i % 2 or i == 6:
            k = .2 + .05 * (i % 3)
            p += [dome(r[i] - Y * (k + .1), k, 6, 4).solid((num() / 32, 0, 0), "glow"), cyl(r[i] - Y * .16, r[i] + Y * .02, .08, GOLD, n=5, bevel=.01, mat="metal", smooth=False)]
    return p


def washing():
    """shirts, socks, a sheet and flags on a line"""
    r = rope(.9, 6.2)
    p = [sweep(r, [.028, .028], 12, poly(3), smooth=0, caps=False).solid(DARK)]

    def hang(x, outline, col):
        i = (x + 5.4) / 10.8 * 12
        a = r[int(i)].lerp(r[int(i) + 1], i % 1)
        v = [a + V((q[0], q[1], .0)) for q in outline]
        k = tuple(range(len(v)))
        return [Part(v, [q], col, "cloth", orient=False) for q in (k, k[::-1])]
    shirt = [(-.28, -.95), (.28, -.95), (.26, -.32), (.52, -.5), (.62, -.28), (.24, 0), (-.24, 0), (-.62, -.28), (-.52, -.5), (-.26, -.32)]
    sheet = [(-.6, -1.15), (.6, -1.1), (.62, 0), (-.62, 0)]
    trousers = [(-.32, -1.05), (-.06, -1.05), (0, -.45), (.06, -1.05), (.32, -1.05), (.28, 0), (-.28, 0)]
    for x, o, c in ((-3.9, shirt, "#8FA0B8"), (-2.55, trousers, "#5F6C94"), (-1.0, sheet, "#C9BFCB"), (.7, shirt, "#A9697A"), (1.9, shirt, "#7FA39A"), (3.2, trousers, "#8C7A8E"), (4.2, sheet, "#B9A9A6")):
        p += hang(x, o, c)
    return p


def sector(a0, a1, r0, r1, y0, y1, col, mat="paint", bev=.05, M=3):
    """bent block, chamfered on top; angles in degrees from +z"""
    L, da = 2 * M + 2, lambda d, r: math.degrees(d / r)
    v = [at(a, r, y) for y, d in ((y0, 0), (y1 - bev, 0), (y1, bev)) for a, r in
         [(a0 + da(d, r0) + (a1 - a0 - 2 * da(d, r0)) * k / M, r0 + d) for k in range(M + 1)] + [(a1 - da(d, r1) - (a1 - a0 - 2 * da(d, r1)) * k / M, r1 - d) for k in range(M + 1)]]
    f = [(i * L + k, i * L + (k + 1) % L, i * L + L + (k + 1) % L, i * L + L + k) for i in range(2) for k in range(L)] + [(2 * L + k, 2 * L + k + 1, 3 * L - 2 - k, 3 * L - 1 - k) for k in range(M)]
    return Part(v, f, col, mat, [TOP] * L + [EDGE] * L + [TOP] * M)


R, TOPY, TORCH = 7.5, 1.22, [math.degrees(q) for q in (-2.35, -1.7, -1.1, -.68, .68, 1.1, 1.7, 2.35)]


def ringwall():
    """wall of a mini-arena, open where the road goes through; lamp i at TORCH[i], light at R, 3.55"""
    p = []
    for s in (-1, 1):
        for i in range(8):                                                                  # stones, two rows; a coping to stand on
            a0, a1 = 30 + 15 * i, 45 + 15 * i
            for lo, hi, off in ((0, .5, 0), (.52, 1.0, 7.5)):
                b0, b1 = a0 + off + .35, min(a1 + off, 150) - .35
                if b1 - b0 > 2:
                    q = sorted((s * b0, s * b1))
                    p += [sector(q[0], q[1], R - .3, R + .3, lo, hi, STONE2 if (i + (lo > 0)) % 3 else shade(STONE2, 1.15), bev=.04, M=2)]
            q = sorted((s * (a0 + .2), s * (a1 - .2)))
            p += [sector(q[0], q[1], R - .42, R + .42, 1.0, TOPY, STONE, bev=.06, M=3)]
    for i, a in enumerate(TORCH):
        b = [box((0, .72, 0), (.95, 1.44, .95), STONE, .08, top=(.92, .92)), box((0, 1.5, 0), (1.12, .16, 1.12), STONE2, .05), box((0, 1.66, 0), (.56, .16, .56), BRONZE, .04, mat="metal")]
        b += [cyl((0, 1.7, 0), (0, 3.1, 0), .1, DARK, .075, 7, .01, "joint"), ring((0, 1.95, 0), Y, .08, .09, .1, GOLD, n=7), ring((0, 3.0, 0), Y, .07, .12, .1, GOLD, n=7)] + lantern((0, 3.55, 0), 1.15, id=i + 1, n=5)
        p += move(turn(b, Y, a), at(a, R))
    return p


def fans():
    """a small round robot who sits on the wall and looks along +z; his face is drawn by the code on its glow plate (number 1)"""
    b = [dome((0, .42, 0), (.4, .4, .36), 10, 6).solid(lambda r, c, p: TINT if r > 1 else "#CFC4D8", "gloss"), plate([(math.cos(q) * .3, math.sin(q) * .22) for q in (2 * PI * i / 12 for i in range(12))], (0, .48, .27), Z + Y * .06, .1, "#1B1A2C", .03, Y)]
    b += [pane([(math.cos(q) * .27, math.sin(q) * .19) for q in (2 * PI * i / 12 for i in range(12))], V((0, .48, .27)) + (Z + Y * .06).normalized() * .105, Z + Y * .06, 1)]
    b += [ring((0, .42, 0), Z, .39, .0301, .1, BRONZE, n=12), cyl((0, .8, 0), (0, .92, 0), .07, BRONZE, n=6, bevel=.02, mat="metal"), ball((0, .97, 0), .07, TINT, "gloss", 6)]
    for s in (-1, 1):
        b += [cyl((s * .38, .5, 0), (s * .47, .5, 0), .12, BRONZE, n=7, bevel=.03, mat="metal"), tube([(s * .16, .12, .2), (s * .17, .1, .42), (s * .17, -.12, .5)], .07, DARK, "joint", 5, 3), box((s * .17, -.16, .55), (.17, .13, .26), TINT, .04, mat="gloss")]
    a = [tube([(0, 0, 0), (0, -.13, .02), (0, -.24, .05)], .055, DARK, "joint", 5, 2), ball((0, -.31, .06), (.1, .11, .1), TINT, "gloss", 6)]
    return b, a


HOUSES = [house0, house1, house2, house3, house4, house5, house6, house7]


def near():
    global fine
    rig = Rig("drum_town")
    for i, h in enumerate(HOUSES):
        for fine in (True, False):
            Count.n = 0
            random.seed(i)
            rig.node(f"house{i}" + ("" if fine else "_far"), O, move(h(), (i * 40, 0, 0 if fine else -60)))
            rig.nodes[f"house{i}" + ("" if fine else "_far")][0].xyz = (i * 40, 0, 0 if fine else -60)
    fine = True
    k = 0

    def put(name, parts):
        nonlocal k
        k += 1
        rig.node(name, (k * 24, 0, 80), move(parts, (k * 24, 0, 80)))
    put("lamp", lamp())
    fine = False
    put("lamp_far", lamp())
    fine = True
    for n, f in (("fence", fence), ("barrels", barrels), ("planter", planter), ("bottles", bottles), ("bollard", bollard), ("garland", garland), ("washing", washing), ("ring", ringwall)):
        put(n, f())
    b, a = fans()
    put("fan", move(b, (0, 0, 0))), put("fan_arm", a), put("sail", sail())
    rig.export(ao=1.1, floor=True, cull=True, path=os.path.join(DIR, "town.glb"))


# ---------------------------------------------------------------- the end of the road, and what is far away
def far():
    rig = Rig("drum_town_far")
    Count.n = 0
    p = []
    for s in (-1, 1):
        B = V((s * 9.0, 0, .3))
        p += [lathe(B, Y, [(2.75, 0), (2.6, 1.2), (2.25, 1.4), (2.05, 7.6), (2.35, 7.8), (2.35, 8.3), (2.0, 8.35), (1.95, 10.6), (2.5, 11.0), (2.55, 12.1), (2.1, 12.2), (0, 12.2)], 12, False).solid(lambda r, c, q: STONE if r in (0, 3, 4, 8, 9) else shade(STONE2, .92 + .12 * (c % 3)))]
        p += [ring(B + Y * 7.75, Y, 2.3, .14, .16, BRONZE, n=12), ring(B + Y * 1.35, Y, 2.3, .2, .16, BRONZE, n=12)]
        p += window(B + at(0, 1.92, 8.95), .75, 1.3, Z, STONE, sill=False) + window(B + at(s * -52, 1.92, 8.95), .75, 1.3, at(s * -52, 1), STONE, sill=False) + rose(B + at(0, 2.1, 5.9), .42, Z, BRONZE) + window(B + at(0, 2.16, 2.6), .7, 1.4, Z, STONE, sill=False)
        p += [box((s * (16 + 0), 3.2, .5), (11.0, 6.4, 1.8), STONE2, .12), box((s * 16, 6.5, .5), (11.2, .36, 2.2), STONE, .08)] + [box((s * (11.6 + 1.5 * i), 7.05, .5), (.85, .8, 1.7), STONE, .08) for i in range(7)]
        p += [slab((s * (12.6 + 3.2 * i), 3.0, 1.35), .9, 5.8, .5, STONE, bevel=.08) for i in range(3)]
        p += [q for i in range(3) for q in window((s * (14.2 + 3.2 * i), 3.2, 1.4), .8, 1.6, Z, STONE, sill=False)]
    rig.node("bastion", O, p)
    # ------------------------------------------------ three shadows in the light: lantern head with a lance, round beetle with a hammer, thin cricket with a bow
    k, T = "#FFFFFF", V((0, 0, 60))
    L, B, G = T + V((-2.15, 0, 0)), T + V((0, 0, 0)), T + V((2.15, 0, 0))
    W = lambda o, *q: [o + V(e) for e in q]
    one = lambda o, a, b, r0, r1: [sweep(W(o, a, b), [r0, r1], 1, poly(6), smooth=0).solid(k)]
    p = [lathe(L, Y, [(.24, 2.12), (.36, 2.62)], 8).solid((1 / 32, 0, 0), "glow"), lathe(L, Y, [(.62, 2.6), (.5, 2.75), (.2, 3.15), (.07, 3.3), (0, 3.5)], 8).solid(k), lathe(L, Y, [(.12, 1.95), (.32, 2.03), (.3, 2.13)], 8).solid(k), dome(L + Y * 1.65, (.42, .36, .3), 8, 4).solid(k), dome(L + Y * 1.15, (.24, .24, .2), 7, 3).solid(k)]
    for s in (-1, 1):
        p += [dome(L + V((s * .55, 1.82, 0)), (.24, .2, .22), 7, 3).solid(k)] + one(L, (s * .14, 1.1, 0), (s * .42, .3, 0), .12, .16) + [dome(L + V((s * .48, .12, .1)), (.24, .2, .3), 7, 3).solid(k)]
    p += one(L, (.55, 1.8, 0), (.9, 1.4, .2), .1, .15) + one(L, (-.55, 1.8, 0), (-.85, 1.2, .1), .1, .17) + one(L, (.95, .1, .25), (.95, 3.1, .25), .05, .05) + [lathe(L + V((.95, 0, .25)), Y, [(.06, 3.0), (.2, 3.15), (0, 3.95)], 4).solid(k)]
    p += [dome(B + Y * 1.3, (.98, .95, .8), 12, 6).solid(k), dome(B + Y * 2.25, (.46, .38, .4), 9, 4).solid(k), horn(W(B, (0, 2.5, .2), (.1, 2.95, .3), (-.2, 3.2, .3)), [.12, .1, .02], k, 4, gap=0)]
    p += [Part(W(B, (s * .08, 2.24, .44), (s * .3, 2.36, .42), (s * .28, 2.2, .44)), [(2, 1, 0) if s > 0 else (0, 1, 2)], (2 / 32, 0, 0), "glow", orient=False) for s in (-1, 1)]
    for s in (-1, 1):
        p += [dome(B + V((s * .5, .2, .1)), (.36, .26, .42), 8, 3).solid(k), dome(B + V((s * 1.02, 1.95, 0)), (.44, .38, .4), 8, 3).solid(k)]
    p += one(B, (1.05, 1.8, 0), (1.2, 2.5, .2), .16, .2) + one(B, (-1.05, 1.8, 0), (-1.3, 1.1, .2), .16, .24) + one(B, (1.0, 1.95, .3), (1.5, 3.4, .3), .07, .07) + [cyl(B + V((.95, 3.72, .3)), B + V((2.05, 3.3, .3)), .36, k, n=8, bevel=.06)]
    p += [dome(G + Y * 2.35, (.24, .28, .22), 8, 4).solid(k), dome(G + Y * 1.6, (.22, .42, .2), 8, 4).solid(k)] + [Part(W(G, (s * .06, 2.4, .22), (s * .2, 2.48, .2), (s * .19, 2.32, .2)), [(2, 1, 0) if s > 0 else (0, 1, 2)], (3 / 32, 0, 0), "glow", orient=False) for s in (-1, 1)]
    for s in (-1, 1):
        p += [tube(W(G, (s * .08, 2.6, 0), (s * .25, 3.0, 0), (s * .55, 3.2, 0)), [.035, .02], k, "paint", 4, 4)] + one(G, (s * .1, 1.3, 0), (s * .55, .85, .1), .08, .08) + one(G, (s * .55, .85, .1), (s * .5, .0, .0), .07, .06) + one(G, (s * .18, 1.85, 0), (s * .5, 1.65, .25), .06, .07)
    p += one(G, (.5, 1.65, .25), (.85, 2.0, .3), .06, .07) + one(G, (-.5, 1.65, .25), (-.1, 1.95, .35), .06, .07) + [arc(G + V((.55, 2.0, .35)), Z, .95, .07, -82, 82, .08, k, up=Y, seg=8), plate([(0, -.02), (.02, 0), (0, .02), (-.02, 0)], G, Z, .01, k)] + [Part(W(G, (-.15, 1.9, -.15), (-1.0, 2.45, -.2), (-1.15, 2.2, -.2), (-.25, 1.6, -.15)), [e], k, orient=False) for e in ((0, 1, 2, 3), (3, 2, 1, 0))]
    rig.node("trio", T, p)
    # ------------------------------------------------ mountain with the round fortress, 46 wide, 27 high
    M, q = V((0, 0, 200)), random.Random(5)
    n = 14
    s = lathe((0, 0, 0), Y, [(24, -3), (18, 2.6), (12.5, 6.8), (8.6, 11.6), (6.4, 14.2), (0, 14.4)], n)
    j = [q.uniform(.78, 1.22) for _ in range(n * 6)]
    s.v = [M + V((v.x * j[i % n] * (1.15 if v.y < 7 else 1), v.y * (1 + .14 * math.sin(i * 2.1)) if v.y < 13 else v.y, v.z * .55)) for i, v in enumerate(s.v)]
    p = [s.solid(lambda r, c, v: shade("#5C5678", q.uniform(.82, 1.18)))]
    for x, z, h in ((-15, -4, 11.5), (15.5, -5, 13.5), (-9.5, -6, 13), (22, -3, 7)):
        p += [lathe(M + V((x, -2, z)), Y, [(6.2, 0), (3.9, h * .5), (1.7, h * .85), (0, h)], 6).solid(lambda r, c, v: shade("#565072", q.uniform(.82, 1.15)))]
    for r, y, h in ((6.6, 13.2, 2.4), (5.1, 15.6, 2.3), (3.5, 17.9, 2.6)):
        p += [cyl(M + Y * y, M + Y * (y + h), r, "#6B6488", r * .95, 14, bevel=.05), cyl(M + Y * (y + h - .1), M + Y * (y + h + .35), r * 1.06, "#7C7596", n=14, bevel=.05)]
        p += [pane([(-.32, 0), (.32, 0), (.32, 1.0), (-.32, 1.0)], M + at(a, r * 1.0, y + .8), at(a, 1), 1 + i % 5) for i, a in enumerate(range(-78, 79, 12 if r > 5.5 else 15 if r > 4 else 22))]
    p += [dome(M + Y * 20.6, (3.3, 2.6, 3.3), 12, 4, 0, 90).solid("#4E4A6C"), cyl(M + Y * 23, M + Y * 27, .22, "#6B6488", .03, 5)]
    for i in range(6):                                                                      # bridge to the fortress
        x = 7.2 + i * 2.5
        p += [cube(M + V((x, 9.6, -1.5)), (.6, 6.4, .8), "#6B6488"), arc(M + V((x + 1.25, 12.2, -1.9)), Z, 1.0, .5, 0, 180, .8, "#6B6488", up=Y, seg=5)]
    p += [cube(M + V((14.4, 13.7, -1.5)), (16, .6, 1.0), "#7C7596")] + [pane([(-.2, 0), (.2, 0), (.2, .5), (-.2, .5)], M + V((x, y, z)), Z, 3) for x, y, z in ((-7.2, 7.2, 5.4), (-6.2, 7.0, 5.6), (-5.1, 7.3, 5.8), (3.4, 5.0, 7.6), (4.4, 5.2, 7.4), (-2.4, 9.6, 5.2), (-1.4, 9.5, 5.3))]
    rig.node("citadel", M, p)
    rig.export(ao=1.2, floor=False, cull=True, path=os.path.join(DIR, "town_far.glb"))


for name, make in (("near", near), ("far", far)):
    if name in WHAT:
        make()
