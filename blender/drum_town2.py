"""The old mountain town, second version, for src/drum-nou/art/town.ts -> public/models/joc/drum/town2.glb  (town.glb belongs to the old road and is not touched)
    /opt/homebrew/bin/blender -b -P blender/drum_town2.py
Same houses, sizes and lamp positions as blender/drum_town.py, whose small pieces are replaced here: windows with a real reveal, roofs of overlapping courses, planks, bevelled sills, faceted lamps;
walls are cut fine so that the baked shade sits under every sill. New: house8 (timber), house9 (clock tower), bridge (over the street, underside above 7.2), bunting.
More MATERIALS: wood, brick, leaf. gloss with blue = .5 is a course of tiles: red = shade, green * 16 = its number."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_argv, sys.argv = sys.argv, ["x", "--", "nothing"]
import drum_town as T
sys.argv = _argv
from kit import *
from drum_town import at, cube, block, slab, arch, circle, pane, num, ring, pipe, crooked, gable, ridge, corners, rope, O, TINT, STONE, STONE2, DARK, WOOD, WOOD2, BRONZE, GOLD, TEAL, LEAF, LEAF2, ROSE, CREAM, CLAY, LIGHT

material("wood", 0, .9), material("brick", 0, .9), material("leaf", 0, .9)
NEW = {WOOD: ("#85503F", "wood"), WOOD2: ("#5C3A38", "wood"), CLAY: ("#8E5148", "brick"), LEAF: ("#3F8A63", "leaf"), LEAF2: ("#2F7359", "leaf"), ROSE: ("#E77FA0", "leaf"), BRONZE: ("#7A573F", "metal"), GOLD: ("#A8783A", "metal"), "#7C6A66": ("#A87E52", "wood"),
       STONE: ("#A297AC", "paint"), STONE2: ("#857B95", "paint"), "#8C4358": ("#A8394F", "paint")}
SWAP = {rgb(k): (rgb(c), m) for k, (c, m) in NEW.items()}


def dressed(parts):
    """new colours, and wood is wood"""
    out = []
    for p in flat(parts):
        if p.mat in ("paint", "metal") and p.fc:
            hit = SWAP.get(tuple(p.fc[0]))
            if hit and p.mat == "paint":
                p.mat = hit[1]
            p.fc = [SWAP[tuple(c)][0] if tuple(c) in SWAP else c for c in p.fc]
        out.append(p)
    return out


def fine_walls(parts, size=.55):
    """big faces of walls in small pieces: places for the baked shade"""
    for p in parts:
        if p.mat not in ("wall", "brick"):
            continue
        f, fc, fk = [], [], []
        for q, c, k in zip(p.f, p.fc, p.fk):
            a = [p.v[i] for i in q]
            n = max(1, min(14, round(max((a[1] - a[0]).length, (a[2] - a[-1]).length) / size)))
            m = max(1, min(14, round(max((a[-1] - a[0]).length, (a[2] - a[1]).length) / size)))
            if len(q) not in (3, 4) or (n == 1 and m == 1):
                f.append(q), fc.append(c), fk.append(k)
                continue
            b, tri = len(p.v), len(q) == 3
            for j in range(m + 1):
                for i in range(n + 1):
                    s, t = i / n, j / m
                    p.v.append((a[0].lerp(a[1], s)).lerp(a[2], t) if tri else a[0].lerp(a[1], s).lerp(a[3].lerp(a[2], s), t))
            for j in range(m):
                for i in range(n):
                    e = b + j * (n + 1) + i
                    f.append((e, e + 1, e + n + 1) if tri and j == m - 1 else (e, e + 1, e + n + 2, e + n + 1)), fc.append(c), fk.append(k)
        p.f, p.fc, p.fk = f, fc, fk
    return parts


# ---------------------------------------------------------------- the pieces, better
def rim(inner, outer, c, n, t, col, mat="wood", back=.03, bev=.035):
    """frame that stands out of the wall; inside one looks down its reveal"""
    x, y, z = frame(n, Y)
    P = lambda o, h: [V(c) + x * a + y * b + z * h for a, b in o]
    mid = [(a[0] + (b[0] - a[0]) * .82, a[1] + (b[1] - a[1]) * .82) for a, b in zip(inner, outer)]
    lip = [(a[0] + (b[0] - a[0]) * .18, a[1] + (b[1] - a[1]) * .18) for a, b in zip(inner, outer)]
    m = len(inner)
    rows = [P(outer, 0), P(outer, t - bev), P(mid, t), P(lip, t), P(inner, t - bev), P(inner, back)]
    f, k = [], []
    for r in range(5):
        for i in range(m):
            j = (i + 1) % m
            f.append((r * m + i, r * m + j, r * m + m + j, r * m + m + i)), k.append([TOP, EDGE, TOP, EDGE, SIDE][r])
    return Part([q for r in rows for q in r], f, col, mat, k, orient=False)


def bush(c, r, col, n=6):
    return dome(c, (r, r * .88, r * .92), n, 3, -25, 90).solid(col, "leaf")


def flowerbox(w, tilt, c):
    b = [box((0, .1, .34), (w + .22, .26, .3), WOOD, .03, (1.05, 1.08), "wood"), cube((0, .24, .34), (w + .1, .03, .24), "#33283A", skip="b")]
    k = max(4, round(w / .2))
    for i in range(k):
        q, r = (i / (k - 1) - .5) * w * .98, .135 + .035 * ((i * 7) % 3)
        b += [bush((q, .27 + .05 * (i % 2), .33 + .05 * ((i * 5) % 3 - 1)), r, LEAF if i % 2 else LEAF2)]
        if i % 3 != 1:
            b += [bush((q + .05, .38 + .06 * (i % 2), .42), .085, ROSE, 5)]
    return move(turn(b, Y, tilt), c)


def window(c, w=.9, h=1.35, n=Z, col=WOOD, sill=True, flowers=False, shutters=None, head=True):
    c, n = V(c), V(n).normalized()
    out = (lambda a, b, k: arch(a, b, k)) if head else (lambda a, b, k: [(-a / 2, 0), (a / 2, 0), (a / 2, b), (-a / 2, b)])
    if not T.fine:
        return [pane(out(w * 1.06, h * 1.04, 3), c + n * .05, n, num())]
    x, tilt, stony = frame(n, Y)[0], math.degrees(math.atan2(n.x, n.z)), col == STONE
    inner, outer = out(w, h, 6), [(a, b - .06) if b <= .001 else (a, b) for a, b in out(w + .32, h + .16, 6)]
    p = [rim(inner, outer, c, n, .2, col, "paint" if stony else "wood"), pane(inner, c + n * .035, n, num())]
    if head:                                                                                # key stone
        p += move(turn([box((0, h + .1, .13), (.2, .27, .26), STONE, .03, (1.25, 1))], Y, tilt), c)
    if sill:
        p += move(turn([box((0, -.11, .18), (w + .5, .13, .38), STONE, .035)] + [cube((s * w * .38, -.25, .12), (.12, .18, .22), STONE2, skip="k") for s in (-1, 1)], Y, tilt), c)
    if flowers:
        p += flowerbox(w, tilt, c)
    if shutters:
        for s in (-1, 1):
            q = c + x * s * (w / 2 + .37) + Y * (h * .46)
            p += [plate(rect(.36, h * .94), q, n, .09, shutters, .03, Y, "wood")] + [slab(q + Y * h * k + n * .08, .32, .08, .04, STONE2, "wood", n, .015) for k in (-.32, .3)]
    return p


def rose_(c, r, n=Z, col=WOOD):
    c, n = V(c), V(n)
    if not T.fine:
        return [pane(circle(r, 6), c + n * .05, n, num())]
    return [rim(circle(r, 14), circle(r + .18, 14), c, n, .2, col, "metal" if col == BRONZE else "wood"), pane(circle(r, 14), c + n * .035, n, num())]


def door(c, w=1.05, h=1.95, col=WOOD2, steps=2):
    c = V(c)
    if not T.fine:
        return [plate(arch(w, h, 2), c, Z, .06, col, .01, Y)]
    p = [rim(arch(w, h, 7), [(a, max(b, 0)) for a, b in arch(w + .5, h + .25, 7)], c, Z, .26, STONE, "paint"), plate(arch(w, h, 7), c, Z, .06, col, .02, Y, "wood")]
    p += [rim(arch(w * .5, h * .34, 5), arch(w * .5 + .12, h * .34 + .07, 5), c + V((0, h * .54, .06)), Z, .07, WOOD, "wood", .02, .015), pane(arch(w * .5, h * .34, 5), c + V((0, h * .54, .075)), Z, num()), ball(c + V((w * .33, h * .42, .13)), .07, GOLD, "metal", 7)]
    p += [slab(c + V((-w * .12, h * k, .055)), w * .7, .07, .03, BRONZE, "metal", bevel=.01) for k in (.2, .46)]
    p += [box(c + V((0, .1 + .16 * (steps - 1 - i) - .02, .32 + .26 * i)), (w + .62 + .16 * i, .22, .54), STONE if i % 2 else STONE2, .04) for i in range(steps)]
    return p


_slope = T.slope


def slope(a, b, z0, z1, t=.17, bend=.22, col=TINT, mat="gloss"):
    """courses of tiles, each lying on the one below"""
    if not T.fine:
        return _slope(a, b, z0, z1, t, bend, col, mat)
    a, b = V((*a, 0)), V((*b, 0))
    m = a.lerp(b, .42) - Y * bend
    up = V((-(b - a).y, (b - a).x, 0)).normalized()
    up = -up if up.y < 0 else up
    n = max(4, round((b - a).length / .46))
    c = [(a.lerp(m, s / .42) if s < .42 else m.lerp(b, (s - .42) / .58)) for s in (i / n for i in range(n + 1))]
    v, f, col_ = [], [], []
    small = (b - a).length < 3.9                                                            # porch, dormer: seen edge-on from the street, so flat courses and a closed rim
    step = .035 if small else .085

    def quad(p, q, shade_, i, z=None):
        k = len(v)
        v.extend([V((p.x, p.y, z0)), V((p.x, p.y, z1)), V((q.x, q.y, z1)), V((q.x, q.y, z0))])
        f.append((k, k + 1, k + 2, k + 3)), col_.append((shade_, ((i * 5) % 16 + .5) / 16, .5))
    for i in range(n):
        lo, hi = c[i] + up * (t + step), c[i + 1] + up * t
        quad(c[i] + up * (t - .02), lo, .42, i), quad(lo, lo.lerp(hi, .8), 1.0, i), quad(lo.lerp(hi, .8), hi, .58, i)
        for z, s in ((z1, 1), (z0, -1)):
            k = len(v)
            q = [c[i], lo, hi, c[i + 1]]
            v.extend(V((e.x, e.y, z)) for e in q)
            f.append((k, k + 1, k + 2, k + 3) if s < 0 else (k + 3, k + 2, k + 1, k)), col_.append((.5, .5, .5))
    quad(c[0] - up * .0, c[0] + up * t, .4, 0), quad(b, a, .22, 0)
    if small:
        for z, w in ((z1, -.13), (z0, .13)):                                                # the rim: one smooth line of tile over both ends
            for i in range(n):
                k, q = len(v), [c[i], c[i] + up * (t + .07), c[i + 1] + up * (t + .07), c[i + 1]]
                v.extend(V((e.x, e.y, z)) for e in q), v.extend(V((e.x, e.y, z + w)) for e in q)
                f.extend([(k, k + 1, k + 2, k + 3), (k + 1, k + 5, k + 6, k + 2), (k + 5, k + 4, k + 7, k + 6)]), col_.extend([(.62, .5, .5), (.95, .5, .5), (.4, .5, .5)])
        top, peak = b + up * (t + .07), b + Y * ((t + .07) / up.y)                          # and the ridge is shut
        quad(top, peak, .9, 0)
        k = len(v)
        for z in (z0, z1):
            v.extend([V((b.x, b.y, z)), V((top.x, top.y, z)), V((peak.x, peak.y, z))]), f.append((len(v) - 3, len(v) - 2, len(v) - 1)), col_.append((.6, .5, .5))
    for i, q in enumerate(f):                                                               # every face looks outwards, or kit.py takes it for a buried one and drops it
        e = [v[k] for k in q]
        s = (e[1] - e[0]).cross(e[2] - e[0])
        if s.length < 1e-9:
            continue
        s.normalize()
        if abs(s.z) > .7:
            z = e[0].z
            want = Z if z == z1 or (z != z0 and abs(z - z0) < abs(z - z1)) else -Z
        else:
            want = -up if col_[i][0] == .22 else up if abs(s.dot(up)) > .5 else a - b
        if s.dot(want) < 0:
            f[i] = q[::-1]
    p = Part(v, f, "#FFFFFF", mat, orient=False)
    p.fc = col_
    return p


def chimney(c, h=1.8, w=.8, col=CLAY):
    c = V(c)
    if not T.fine:
        return [cube(c + Y * h / 2, (w, h, w), col, "paint", (.9, .9), "b")]
    return [box(c + Y * h / 2, (w, h, w), col, .05, (.9, .9), "brick"), box(c + Y * (h * .72), (w * 1.1, .14, w * 1.1), STONE2, .03), box(c + Y * (h + .07), (w * 1.3, .2, w * 1.3), STONE, .05)] + \
        [cyl(c + V((s * w * .24, h + .12, 0)), c + V((s * w * .24, h + .62, 0)), .17, "#A5604A", .13, 8, .03) for s in (-1, 1)]


def beam(a, b, w=.2, col=WOOD):
    a, b = V(a), V(b)
    return [box(a.lerp(b, .5), ((b - a).length, w, w), col, .035, rot=(Z, math.degrees(math.atan2(b.y - a.y, b.x - a.x))), mat="wood")] if T.fine else []


def lantern(c, s=1.0, lid=TEAL, n=6, id=1, full=True):
    c = V(c)
    p = [lathe(c, Y, [(.21 * s, -.32 * s), (.335 * s, .24 * s)], n, False).solid((id / 32, 0, 0), "glass")]
    p += [lathe(c, Y, [(.40 * s, .20 * s), (.53 * s, .22 * s), (.50 * s, .30 * s), (.30 * s, .47 * s), (.16 * s, .60 * s), (0, .63 * s)], n, False).solid("#1B5F60")]
    if not full:
        return p
    p += [lathe(c, Y, [(0, -.56 * s), (.06 * s, -.53 * s), (.11 * s, -.42 * s), (.25 * s, -.38 * s), (.28 * s, -.33 * s), (.25 * s, -.29 * s), (0, -.29 * s)], n, False).solid(GOLD, "metal"), ring(c + Y * .235 * s, Y, .35 * s, .07 * s, .07 * s, GOLD, n=n), ring(c + Y * .60 * s, Y, .1 * s, .09 * s, .07 * s, GOLD, n=n), ball(c + Y * .72 * s, .085 * s, GOLD, "metal", 7)]
    for i in range(n):
        a = 360 * i / n
        q = lathe(c, Y, [(.21 * s, -.32 * s), (.335 * s, .24 * s)], n, False).v                          # bars exactly on the edges of the glass
        lo, hi = q[i], q[n + i]
        d = V((lo.x - c.x, 0, lo.z - c.z)).normalized() * .012 * s
        p += [tube([lo + d, hi + d], .026 * s, BRONZE, "metal", 4, 1)]
    return p


def lamp():
    L = V(LIGHT)
    if not T.fine:
        return [cyl((0, 0, 0), (0, .95, 0), .3, "#23605F", .16, 6, .02), cyl((0, .9, 0), (0, 4.3, 0), .09, "#2B3A52", .07, 5, .01), tube([(0, 4.1, 0), (0, 4.8, .1), (0, 4.9, .4), (0, 4.6, .62), (0, 4.15, .62)], .055, GOLD, "metal", 4, 5)] + lantern(L, 1.14, n=6, full=False)
    p = [lathe(O, Y, [(.47, 0), (.47, .14), (.42, .2), (.42, .27), (.37, .32)], 8, False).solid(GOLD, "metal"), lathe(O, Y, [(.35, .3), (.31, .42), (.21, .98), (.2, 1.04)], 8, False).solid("#23716C"), ring((0, 1.05, 0), Y, .15, .15, .13, GOLD, n=8), ring((0, .47, 0), Y, .26, .09, .06, GOLD, n=8)]
    p += [cyl((0, 1.05, 0), (0, 4.4, 0), .1, "#2B3A52", .078, 8, .01, "paint")] + [ring((0, y, 0), Y, .07, .1 if i else .12, .12, GOLD, n=8) for i, y in enumerate((1.55, 2.1, 3.0, 3.95))] + [ball((0, 4.55, 0), .15, GOLD, "metal", 9)]
    p += [tube([(0, 4.2, .02), (0, 4.8, .06), (0, 5.08, .32), (0, 4.95, .6), (0, 4.6, .68), (0, 4.28, .62)], .062, GOLD, "metal", 8, 12), ring((0, 4.98, .52), V((0, -.4, 1)), .05, .07, .1, BRONZE, n=8), tube([(0, 3.1, .05), (0, 3.3, .24), (0, 3.62, .27), (0, 3.9, .08)], .032, BRONZE, "metal", 5, 6)]
    return p + lantern(L, 1.14)


T.window, T.rose, T.door, T.slope, T.chimney, T.beam, T.lantern = window, rose_, door, slope, chimney, beam, lantern


# ---------------------------------------------------------------- new
def cat(c, turn_=0, col="#3C3658"):
    """a small robot cat, looks along +z; his tail moves"""
    if not T.fine:
        return []
    p = [dome((0, .16, 0), (.15, .2, .17), 8, 5, -50, 90).solid(col), dome((0, .42, .06), (.14, .125, .12), 8, 5).solid(col), ring((0, .32, .03), Y, .08, .04, .035, GOLD, n=8)]
    p += [Part([V((s * .12, .49, .06)), V((s * .035, .53, .06)), V((s * .095, .64, .05)), V((s * .08, .49, .0))], [(0, 1, 2), (1, 3, 2), (3, 0, 2)], col) for s in (-1, 1)] + [ball((s * .055, .44, .165), .032, "#FFD27A", "metal", 6) for s in (-1, 1)]
    p += [tube([(.1, .06, -.1), (.26, .02, -.05), (.32, -.12, .06), (.28, -.3, .12), (.34, -.4, .14)], .032, col, "cloth", 5, 8)]
    return move(turn(p, Y, turn_), c)


def ivy(points, r=.2):
    if not T.fine:
        return []
    g, p = random.Random(7), []
    for a, b in zip(points, points[1:]):
        for j in range(5):
            q, u = V(a).lerp(V(b), j / 5), g.uniform(.6, 1.1)
            p += [dome(q + V((g.uniform(-.24, .24), g.uniform(-.12, .12), .0)), (r * u, r * u * .8, r * u * .45), 5, 2, -20, 90).solid(LEAF if g.random() < .6 else LEAF2, "leaf")]
    return p


def house8():
    """timber house: stone below, a wide floor of beams and plaster above, two small gables"""
    p = [block((0, 1.35, -2.1), (5.4, 2.7, 4.2), TINT, "wall"), block((0, 4.1, -1.85), (6.0, 2.8, 4.7), TINT, "wall")] + corners(5.4, 2.65)
    p += beam((-3.1, 2.78, .56), (3.1, 2.78, .56), .3) + beam((-3.05, 5.4, .55), (3.05, 5.4, .55), .24) + beam((-3.0, 3.42, .52), (3.0, 3.42, .52), .16)
    for x in (-2.9, -1.0, 1.0, 2.9):
        p += beam((x, 2.9, .52), (x, 5.35, .52), .2)
    for x, s in ((-2.8, 1), (-1.1, -1), (1.1, 1), (2.8, -1)):
        p += beam((x, 4.55, .5), (x + s * .5, 5.3, .5), .14)
    if T.fine:
        p += [box((x, 2.5, .3), (.18, .45, .5), WOOD2, .03) for x in (-2.4, -.4, .75, 2.4)]
    p += window((-1.95, 3.62, .5), .95, 1.25, flowers=True, head=False) + window((0, 3.62, .5), 1.1, 1.35, head=False) + window((1.95, 3.62, .5), .95, 1.25, flowers=True, head=False)
    p += window((-1.35, .95, 0), 1.6, 1.4, head=False, col=WOOD2, flowers=True) + door((1.3, .3, 0), 1.15, 1.95)
    p += ridge(6.0, 4.7, 5.5, 2.6, 0, .5)
    for x in (-1.5, 1.5):
        p += [cube((x, 6.1, -.3), (1.7, 1.3, 1.7), TINT, "wall")] + gable(1.7, 1.9, 6.7, 1.3, .55, .24, bend=.08, x=x) + rose_((x, 6.35, .55), .36)
    if T.fine:
        p += pipe([(2.95, 5.4, .75), (2.85, 4.4, .75), (2.78, 2.9, .7), (2.62, 2.3, .22), (2.62, .2, .2)], .1, (.2, .8))
    return crooked(p, -.02, .05) + chimney((.2, 7.0, -3.0), 2.5, .9)


def house9():
    """clock tower of the avenue"""
    p = [block((0, .4, -2.2), (5.2, .8, 4.8), STONE2), block((0, 4.0, -2.2), (4.6, 6.6, 4.2), TINT, "wall"), block((0, 7.4, -2.2), (5.2, .5, 4.8), STONE), block((0, 9.0, -2.2), (3.7, 2.8, 3.5), TINT, "wall"), block((0, 10.5, -2.2), (4.2, .35, 4.0), STONE)]
    p += [lathe((0, 0, -2.2), Y, [(2.1, 10.65), (1.85, 11.5), (1.2, 12.4), (.35, 13.0), (0, 13.1)], 8, False).solid(TINT, "gloss")]
    p += window((-1.25, 1.2, -.1), 1.1, 2.7, col=STONE, sill=False) + window((1.25, 1.2, -.1), 1.1, 2.7, col=STONE, sill=False) + window((-1.25, 4.8, -.1), .9, 1.6, col=STONE) + window((1.25, 4.8, -.1), .9, 1.6, col=STONE) + window((0, 4.8, -.1), .9, 1.6, col=STONE)
    p += rose_((0, 9.0, -.45), 1.0, col=BRONZE)
    if T.fine:
        p += [slab((s * 2.25, 4.0, -.1), .5, 6.4, .3, STONE) for s in (-1, 1)] + [slab((0, 2.6, -.1), .4, 3.6, .25, STONE), slab((0, 4.45, -.1), 4.6, .22, .3, GOLD, "metal"), ball((0, 13.2, -2.2), .22, GOLD, "metal", 8), cyl((0, 13.2, -2.2), (0, 14.1, -2.2), .05, GOLD, .01, 5, .01, "metal")]
        p += [slab((0, 9.32, -.38), .1, .72, .04, DARK, bevel=.01), box((.22, 9.0, -.36), (.5, .09, .04), DARK, .01)] + [ball((s * 1.95, 10.75, -.35), .2, GOLD, "metal", 7) for s in (-1, 1)]
    return p


def bridge():
    """house over the street: a covered bridge from wall to wall, everything above 7.2"""
    n, W = 10, 7.4
    p = []
    for i in range(n):                                                                       # flat arch of long stones
        a, b = -W + 2 * W * i / n, -W + 2 * W * (i + 1) / n
        y = lambda x: 7.25 + .75 * (1 - (x / W) ** 2)
        for z, s in ((1.15, 1), (-1.15, -1)):
            q = [V((a + .02, y(a), z)), V((b - .02, y(b), z)), V((b - .02, y(b) + .5, z)), V((a + .02, y(a) + .5, z))]
            p += [Part(q, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], STONE if i % 2 else STONE2, orient=False)]
        p += [Part([V((a, y(a), -1.15)), V((b, y(b), -1.15)), V((b, y(b), 1.15)), V((a, y(a), 1.15))], [(0, 1, 2, 3)], STONE2, orient=False)]
    p += [box((0, 9.0, 0), (2 * W, 1.5, 2.2), TINT, .03, mat="wall"), box((0, 8.35, 0), (2 * W, .2, 2.6), WOOD, .04, mat="wood"), box((0, 9.72, 0), (2 * W, .16, 2.45), WOOD, .04, mat="wood")]
    for z in (Z, -Z):
        for x in (-4.4, -2.2, 0, 2.2, 4.4):
            p += window(V((x, 8.62, 0)) + z * 1.1, .8, .92, z, sill=False)
        p += [box(V((x, 9.05, 0)) + z * 1.13, (.16, 1.3, .12), WOOD2, .02, mat="wood") for x in (-5.5, -3.3, -1.1, 1.1, 3.3, 5.5)]
    return p + turn([slope((s * 1.6, 9.65), (0, 10.95), -W, W, bend=.1) for s in (-1, 1)], Y, 90)


def bunting():
    r = rope(1.0, 6.5)
    p = [sweep(r, [.028, .028], 12, poly(3), smooth=0, caps=False).solid(DARK)]
    for i in range(17):
        x = (i + .5) / 17 * 12
        a = r[int(x)].lerp(r[int(x) + 1], x % 1)
        q = tuple(range(5))
        v = [a + V(e) for e in ((-.23, 0, 0), (-.23, -.5, 0), (0, -.36, 0), (.23, -.5, 0), (.23, 0, 0))]
        p += [Part(v, [k], ("#4C7D8C", "#C9A25E", "#8D5B8E", "#5A6CA6")[i % 4], "cloth", orient=False) for k in (q, q[::-1])]
    return p


def extra(i):
    """who lives there"""
    if i == 0: return cat((.55, 5.36, 1.15), -20)
    if i == 1: return cat((-.1, 3.58, .38), 25, "#6E4A5E")
    if i == 2: return ivy([(.35 + .22 * math.sin(k * 1.7), .2 + .42 * k, -.17) for k in range(7)])
    if i == 4: return cat((1.5, 3.03, .05), 15, "#8A7A86")
    if i == 5: return ivy([(2.62 + .12 * math.sin(k * 2.1), .2 + .4 * k, .06) for k in range(8)], .22)
    if i == 6: return cat((-.75, .42, .3), 10, "#4A4468")
    if i == 8: return ivy([(-2.55 + .14 * math.sin(k * 1.9), .2 + .36 * k, .08) for k in range(7)], .2)
    return []


def sides(i):
    """windows towards the gaps, where a neighbour is missing"""
    d = {5: (2.85, 1.0, -1.9, .95, 1.5), 7: (2.8, 1.1, -2.2, 1.3, 4.2), 8: (3.0, 3.5, -1.9, 1.0, 1.35), 9: (2.3, 1.3, -2.2, 1.0, 2.7), 1: (3.05, 3.6, -2.1, .95, 1.35)}.get(i)
    if not d:
        return []
    x, y, z, w, h = d
    return [q for s in (-1, 1) for q in window((s * x, y, z), w, h, X * s, STONE if i in (7, 9) else WOOD)] + ([q for s in (-1, 1) for q in window((s * 2.3, 4.9, -2.2), .9, 1.6, X * s, STONE)] if i == 9 else [])


def crate(c, s=.7, deg=0):
    """planks between corner posts"""
    a = s / 2
    p = [box((0, a, 0), (s * .94, s * .94, s * .94), "#8A5F48", .02, mat="wood")] + [box((x * a * .9, a, z * a * .9), (s * .15, s, s * .15), WOOD, .02, mat="wood") for x in (-1, 1) for z in (-1, 1)]
    p += [box((0, y, z * a * .95), (s * .8, s * .14, s * .08), WOOD, .015, mat="wood") for y in (s * .08, s * .5, s * .92) for z in (-1, 1)] + [box((x * a * .95, y, 0), (s * .08, s * .14, s * .8), WOOD, .015, mat="wood") for y in (s * .08, s * .5, s * .92) for x in (-1, 1)]
    return move(turn(p, Y, deg), c)


def mended(i, parts):
    """small faults of the first version"""
    out, bad = [], [rgb("#7C6A66"), rgb("#8D7A70")]
    for p in flat(parts):
        lo, hi = [[f(q[k] for q in p.v) for k in range(3)] for f in (min, max)]
        c, big = [(a + b) / 2 for a, b in zip(lo, hi)], max(b - a for a, b in zip(lo, hi))
        if i == 4 and tuple(p.fc[0]) in bad:
            continue                                                                        # grey sacks: crates instead
        if i == 4 and hi[1] < 3.1 and big > 4:
            p.mat = "wall"; p.fc = [rgb("#E4DCEC")] * len(p.fc)                                                                  # the foot of the mill is stone
        if i == 3 and .7 < c[1] < 2.8 and hi[1] < 3 and c[2] > -.1 and (abs(c[0] - 2.38) < .11 or (big < .35 and abs(abs(c[0] - 2.38) - .266) < .06)):
            continue                                                                        # a window behind the corner stones
        out.append(p)
    if i == 4 and T.fine:
        out += crate((2.1, 0, .25), .78, 14) + crate((2.95, 0, .5), .56, -20) + [bush((2.1 + x, .86 + y, .25 + z), .17, c) for x, y, z, c in ((-.2, 0, .1, LEAF), (.14, .03, .12, LEAF2), (.02, .1, -.08, LEAF))]
    return out


HOUSES = T.HOUSES + [house8, house9]
rig, T.fine, k = Rig("drum_town2"), True, 0
for i, h in enumerate(HOUSES):
    for T.fine in (True, False):
        T.Count.n = 0
        random.seed(i)
        name, d = f"house{i}" + ("" if T.fine else "_far"), (i * 40, 0, 0 if T.fine else -60)
        q = dressed(mended(i, h()) + extra(i) + sides(i))
        rig.node(name, d, move(fine_walls(flat(q)) if T.fine else q, d))
T.fine = True


def put(name, parts, walls=False):
    global k
    k += 1
    q = dressed(parts)
    rig.node(name, (k * 24, 0, 80), move(fine_walls(q) if walls else q, (k * 24, 0, 80)))


put("lamp", lamp())
T.fine = False
put("lamp_far", lamp())
T.fine = True
for n, f in (("fence", T.fence), ("barrels", T.barrels), ("planter", T.planter), ("bottles", T.bottles), ("bollard", T.bollard), ("garland", T.garland), ("washing", T.washing), ("bunting", bunting), ("ring", T.ringwall)):
    T.Count.n = 0 if n != "ring" else T.Count.n
    put(n, f())
T.Count.n = 0
put("bridge", bridge(), True)
b, a = T.fans()
put("fan", b), put("fan_arm", a), put("sail", T.sail())
rig.export(ao=1.0, floor=True, cull=True, path=os.path.join(OUT, "drum", "town2.glb"))
