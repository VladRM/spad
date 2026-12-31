"""The action level (docs/LUPTA.md): the place and its loose things -> public/models/joc/act/arena.glb and act/props.glb
    /opt/homebrew/bin/blender -b -P blender/act_arena.py [-- props | arena]
World axes and units of src/act/types.ts: centre of the round floor = origin, y up, dir(a) = (sin a, 0, cos a).
arena: floor, inlay, bumper (one, at angle 0; the code makes 12), rail, lamps | far away: land, lights, coils, rotor (one), jib > load.
props: barrel (lies along x), crate, bit_* (single pieces for the debris pool). src/act/art/arena.ts and props.ts dress and move them."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

WHAT = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["props", "arena"]
ACT = os.path.join(OUT, "act")
GOLD, BLUE, INK, SLATE = "#FFC02C", C.scorpion, "#262A3A", "#4E556E"


def props():
    rig = Rig("props")
    # ------------------------------------------------ electric barrel: a big coil between two ribbed drums
    L, R = 3.4, .55
    H = L / 2
    b = [lathe((0, 0, 0), X, [(R * .5, -H), (R * .84, -H), (R, -H + .1), (R, -H + .3), (R * .9, -H + .36), (R * .9, -.72), (R, -.66), (R, -.46), (R * .74, -.4),
                              (R * .74, .4), (R, .46), (R, .66), (R * .9, .72), (R * .9, H - .36), (R, H - .3), (R, H - .1), (R * .84, H), (R * .5, H)], 14)
         .solid(lambda r, c, p: C.scorpionYellow if r in (2, 14) and c % 2 else INK if r in (8, 2, 14) else shade(BLUE, .95) if r in (4, 12) else shade(SLATE, 1.15) if r in (6, 10) else shade(SLATE, .8), smooth=False)]
    for s in (-1, 1):
        b += [cyl((s * (H - .02), 0, 0), (s * (H + .05), 0, 0), .26, INK, n=10), [box((s * 1.07, math.sin(a) * R * .93, math.cos(a) * R * .93), (.5, .1, .13), shade(SLATE, 1.3), .025, rot=(X, -math.degrees(a))) for a in (k * PI / 3 for k in range(6))]]
        b += turn(ring((s * 1.42, 0, 0), X, R * .9, .07, .07, "#C98A2A", "paint", 14), X, 180 / 14)
    rig.node("barrel", (0, 0, 0), b)
    g = turn([ring((x, 0, 0), X, R * .74, .1, .1, GOLD, "glow", 14) for x in (-.27, 0, .27)] + [ring((s * .8, 0, 0), X, R * .9, .035, .07, "#FFDB7A", "glow", 14) for s in (-1, 1)], X, 180 / 14)     # half a column, like the drum
    g += [plate(poly(6, .15), (s * (H + .05), 0, 0), X * s, .03, GOLD, .01, mat="glow") for s in (-1, 1)]
    rig.node("barrel_light", (0, 0, 0), g, parent="barrel")
    # ------------------------------------------------ crate of the crane
    c = [box((0, 0, 0), (1.5, 1.05, 1.2), "#94704A", .05)]
    c += [box((s * .62, 0, 0), (.2, 1.13, 1.29), SLATE, .03) for s in (-1, 1)] + [box((0, h, 0), (1.57, .15, 1.29), SLATE, .03) for h in (-.46, .46)]
    c += [box((0, 0, s * .6), (1.42, .13, .06), shade("#94704A", .75), .02, rot=(Z, 33 * s)) for s in (-1, 1)]
    rig.node("crate", (0, 0, 0), c)
    # ------------------------------------------------ debris, one material each, about .4 big
    rig.node("bit_glass", (0, 0, 0), plate([(-.16, -.2), (.1, -.24), (.2, .02), (.02, .26), (-.14, .1)], (0, 0, -.03), Z, .06, "#A8F2FF", .02, mat="glow", back=True))
    rig.node("bit_shard", (0, 0, 0), plate([(-.08, -.2), (.1, -.12), (.03, .24)], (0, 0, -.025), Z, .05, "#D8FAFF", .015, mat="glow", back=True))
    rig.node("bit_coil", (0, 0, 0), coil((0, -.2, 0), (0, .2, 0), .13, .035, 3, "#D08A3C", "paint", 4, 7))
    rig.node("bit_plate", (0, 0, 0), [plate([(-.26, -.17), (.2, -.2), (.28, .06), (.08, .22), (-.22, .16)], (0, 0, -.05), Z, .1, BLUE, .035, back=True), bolt((.1, .02, .05), Z, .05, C.scorpionYellow, "paint")])
    rig.node("bit_gold", (0, 0, 0), plate([(-.2, -.13), (.17, -.16), (.22, .1), (-.1, .17)], (0, 0, -.045), Z, .09, C.scorpionYellow, .03, back=True))
    rig.node("bit_nut", (0, 0, 0), [cyl((0, -.05, 0), (0, .05, 0), .13, "#A9AFC2", n=6, mat="paint", smooth=False), cyl((0, -.055, 0), (0, .055, 0), .06, INK, n=6, bevel=0.005)])
    rig.export(ao=.5, floor=False, cull=False, path=os.path.join(ACT, "props.glb"))


if "props" in WHAT:
    props()

# ================================================================ the arena
CONC, STEEL, LAMP, TEAL, OCHRE = "#6E7590", "#7F88A2", "#FFBE6A", "#74D6E6", "#6B5F47"
at = lambda deg, r, y=0.0: V((math.sin(math.radians(deg)) * r, y, math.cos(math.radians(deg)) * r))
BREAK, CITY, MILLS, TOWER, CRANE = 150, 207, 262, 330, 60          # where the landmarks stand (degrees); arena.ts and the sky picture agree


def place(parts, deg, r, y=0.0):
    """parts authored around the origin as seen from the platform (x right, z towards the viewer) -> their place in the world"""
    return move(turn(parts, Y, deg + 180), at(deg, r, y))


def spot(p, deg, r, y=0.0):
    return at(deg, r, y) + Matrix.Rotation(math.radians(deg + 180), 3, Y) @ V(p)


def lip(R, w, y, col, n, h=.05, e=.022):
    """flat steel band lying in the floor, open underneath"""
    prof = [(R, y - h), (R + e, y), (R + w - e, y), (R + w, y - h)]
    v = [at(360 * j / n, r_, y_) for r_, y_ in prof for j in range(n)]
    return Part(v, [(i * n + j, i * n + (j + 1) % n, i * n + n + (j + 1) % n, i * n + n + j) for i in range(3) for j in range(n)], col, "paint", [EDGE] * n + [TOP] * n + [EDGE] * n, orient=False).map(lambda q: q, True)


def floor(rig):
    N = 72
    # outer radius, columns per plate (None = groove), colour
    R = [(1.35, 72, "#5E6680"), (1.62, 0, None), (4.12, 6, "#4D546C"), (4.42, 0, None), (6.22, 4, "#565E78"), (6.6, 0, None), (7.52, 0, None),
         (10.1, 4, "#4F5770"), (10.4, 0, None), (12.75, 3, "#596179"), (13.5, 2, "#474E64")]
    K = len(R)
    disc = lathe((0, -.1, 0), Y, [(13.5, -.9)] + [(r, 0) for r, _, _ in R[::-1]] + [(0, 0)], N)
    grille = lambda c: any(abs((c + .5 - q + 36) % 72 - 36) < 2 for q in (10, 28, 46, 64))

    def slab(r, c, p):
        if r < 1 or r > K:
            return None
        k = K - r
        _, per, col = R[k]
        if not col or (k == 7 and grille(c)):
            return None
        return (k, 0) if k == 0 else (k, ((c + (k % 4 == 1) * per // 2) % N) // per)
    tone = lambda k: OCHRE if k[0] == 10 and k[1] % 3 == 0 else shade(R[k[0]][2], (.93, 1.05, 1.0)[(k[1] * 7 + k[0]) % 3])
    half = lambda q: turn(q, Y, 180 / N)                       # rings start half a column away from the plates
    top = [disc.plates(tone, slab, gap=.06, h=.1, bevel=.03, sink=.04, vary=.09, facet=.012), disc.solid(lambda r, c, p: "#20242F")]
    # steel lips beside the grooves: they draw the distances
    top += half([lip(a, .07, .004, c, N) for a, c in ((1.33, STEEL), (1.56, STEEL), (4.1, "#6A728A"), (6.2, STEEL), (6.55, STEEL), (7.5, STEEL), (10.08, "#6A728A"), (10.36, "#6A728A"))])
    # drain grilles
    for g in (10, 28, 46, 64):
        a = g * 5 - 2.5
        for i in range(9):
            top += [move(turn(box((0, -.06, 0), (.11, .09, 2.1), "#3C4357", .02), Y, a - 7.6 + i * 1.9), at(a - 7.6 + i * 1.9, 8.8))]
        top += [arc((0, -.09, 0), Y, r, .12, a - 90 - 9.4, a - 90 + 9.4, .09, "#6A728A", seg=4, bevel=.02) for r in (7.72, 8.8, 9.95)]
    # hub: a six-armed cover with a dim ring
    top += [plate(poly(6, .95), (0, -.02, 0), Y, .03, "#6E7794", .012), plate(poly(6, .5), (0, 0, 0), Y, .03, "#474E64", .012)] + [bolt(at(60 * i, 1.12), Y, .07, STEEL, "paint") for i in range(6)]
    # bolts on the big plates
    top += [cyl(at(20 * i + 10 + s * 8.3, r, -.02), at(20 * i + 10 + s * 8.3, r, .025), .06, "#7A829A", n=6, bevel=.015) for i in range(18) for s in (-1, 1) for r in (7.9, 9.75)]
    # worn painted signs, one under each landmark, so the floor says where you are too
    pale, sign = "#7C879F", lambda deg, r, shapes: [move(turn([plate(q, (0, 0, 0), Y, .006, "#7C879F", .001) for q in shapes], Y, deg), at(deg, r)) for _ in (0,)]
    # frame of a plate lying on the floor: x right, y up in the outline = towards -z; signs are turned so that they read from the middle of the arena
    sun = [poly(10, .3)] + [[(math.cos(a - .1) * .42, math.sin(a - .1) * .42), (math.cos(a + .1) * .42, math.sin(a + .1) * .42), (math.cos(a) * .72, math.sin(a) * .72)] for a in (i * PI / 4 for i in range(8))]
    bolt_ = [[(.12, .75), (-.38, -.08), (-.02, -.08)], [(-.12, -.75), (.38, .1), (.02, .1)], [(-.1, -.1), (.1, -.1), (.1, .12), (-.1, .12)]]
    drop = [[(0, .75), (-.36, -.05), (-.36, -.32), (-.18, -.55), (.18, -.55), (.36, -.32), (.36, -.05)]]
    mill = [[(math.cos(a) * .1, math.sin(a) * .1), (math.cos(a - .22) * .4, math.sin(a - .22) * .4), (math.cos(a) * .78, math.sin(a) * .78), (math.cos(a + .1) * .4, math.sin(a + .1) * .4)] for a in (PI / 2 + i * 2 * PI / 3 for i in range(3))] + [poly(6, .13)]
    hook = [[(-.07, .1), (.07, .1), (.07, .75), (-.07, .75)], [(-.3, .1), (-.3, -.06), (.3, -.06), (.3, .1)], [(-.3, -.12), (-.14, -.12), (-.02, -.4), (-.12, -.56)], [(-.12, -.56), (-.02, -.4), (.22, -.36), (.34, -.6), (.1, -.68)]]
    for d, q in ((BREAK, sun), (CITY, drop), (MILLS, mill), (TOWER, bolt_), (CRANE, hook)):
        top += [move(turn(scale([plate(_ccw(p), (0, 0, 0), Y, .008, pale, .001) for p in q], 1.35), Y, d + 180), at(d, 11.55, .002))]
    # dashes of old paint around the inside of the boss circle
    top += [arc((0, -.002, 0), Y, 5.95, .1, a, a + 5, .008, "#7A829A", seg=2, bevel=.001) for a in range(0, 360, 10)]
    # the outer step, the body underneath
    top += [half(ring((0, -.12, 0), Y, 13.45, 1.75, .36, "#3D4458", "paint", N, .07)), lathe((0, 0, 0), Y, [(0, -9), (4, -8.4), (6.5, -5), (12, -2.6), (15.1, -1.1), (15.1, -.3)], 36, False).solid(lambda r, c, p: "#343A4C" if (r + c // 3) % 2 else "#2C3142")]
    rig.node("floor", (0, 0, 0), top)
    # light inlays: the hero's ring, the ring of a blow, the outer ring
    lit = [arc((0, -.09, 0), Y, 6.4, .1, a + 3, a + 27, .05, TEAL, mat="glow", seg=6, bevel=.01) for a in range(0, 360, 30)]
    lit += [arc((0, -.09, 0), Y, 4.27, .1, a, a + 34, .05, shade(TEAL, .6), mat="glow", seg=6, bevel=.01) for a in range(13, 360, 60)]
    lit += [arc((0, -.09, 0), Y, 10.25, .1, a, a + 10, .05, shade(TEAL, .7), mat="glow", seg=3, bevel=.01) for a in range(10, 360, 30)]
    lit += [arc((0, -.09, 0), Y, 1.47, .08, a, a + 90, .05, shade(TEAL, .55), mat="glow", seg=8, bevel=.01) for a in (15, 135, 255)]
    rig.node("inlay", (0, 0, 0), lit)

    # one bumper of 12, in its groove at angle 0 (the +z side): top flush with the floor, the code lets it jump up
    b, w = [], 12.6
    out = lambda a0, a1, r0, r1, y0, y1, col, mat="paint", bev=.03, M=1: (lambda L: Part(
        [at(a, r, y) for y, d in ((y0, 0), (y1 - bev, 0), (y1, bev)) for a, r in [(a0 + d * 8 + (a1 - a0 - d * 16) * k / M, r0 + d) for k in range(M + 1)] + [(a1 - d * 8 - (a1 - a0 - d * 16) * k / M, r1 - d) for k in range(M + 1)]],
        [(i * L + k, i * L + (k + 1) % L, i * L + L + (k + 1) % L, i * L + L + k) for i in range(2) for k in range(L)] + [(2 * L + k, 2 * L + k + 1, 3 * L - 2 - k, 3 * L - 1 - k) for k in range(M)], col, mat, [TOP] * L + [EDGE] * L + [TOP] * M))(2 * M + 2)
    b += [out(-w + .4, w - .4, 6.74, 7.42, -.75, 0, "#333A4D", M=5)]
    for i in range(5):                                         # worn stripes on the pad
        a = -9.6 + i * 4.8
        b += [out(a - 1.1, a + 1.1, 6.9, 7.27, -.05, .012, OCHRE if i % 2 == 0 else "#565E74", bev=.008)]
        b += [out(a - 1.9, a + 1.9, 6.69, 6.8, -.6, -.16, "#475069", bev=.02)]
    rig.node("bumper", (0, 0, 0), b)
    rig.node("bumper_light", (0, 0, 0), [out(-w + 1.2, w - 1.2, 7.3, 7.36, -.05, .014, TEAL, "glow", .008, 5), out(-w + 1.5, w - 1.5, 6.68, 6.73, -.3, -.1, TEAL, "glow", .008, 5)], parent="bumper")

    # ------------------------------------------------ low rail and lamp blocks (nothing above .9)
    rail, lamps = [], []
    for y, w in ((.8, .1), (.47, .055)):
        rail += [ring((0, y, 0), Y, 14.5 - w / 2, w, w, STEEL if y > .6 else "#626A84", "paint", 72, w * .3)]
    for i in range(30):
        d = i * 12 + 6
        rail += [move(turn([box((0, .4, 0), (.2, .82, .24), "#59617A", .04), box((0, .78, 0), (.34, .16, .3), OCHRE if i % 5 == 0 else "#6E7690", .04)], Y, d), at(d, 14.5))]
    for i in range(15):
        d = i * 24
        rail += [place([box((0, .2, 0), (1.7, .3, .62), "#4C546B", .07, top=(.94, .7)), box((0, .07, .06), (1.9, .12, .85), "#363D50", .04)], d, 14.02)]
        lamps += [place([plate(rect(1.25, .17, .05), (0, .215, .285), (0, .28, 1), .03, LAMP, .01, mat="glow")], d, 14.02)]
    rig.node("rail", (0, 0, 0), rail)
    rig.node("lamps", (0, 0, 0), lamps)


def _ccw(q):
    return q if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) > 0 else q[::-1]


# ---------------------------------------------------------------- far away. Paint and glow only: one material, one draw call each
ROCK, ROCK2, MOSS, WALL, WALL2, WARM, COLD = "#5B6078", "#4A4F66", "#5F7F70", "#737A94", "#8A91AA", "#FFC888", "#7FE0EE"


def rock(c, r, seed, deep=1.0, n=11, moss=True):
    q, c = random.Random(seed), V(c)
    s = lathe((0, 0, 0), Y, [(r * .06, -r * 2.1 * deep), (r * .3, -r * 1.35 * deep), (r * .62, -r * .62 * deep), (r * .95, -r * .2 * deep), (r, -.05 * r), (r * .93, .03 * r), (0, .07 * r)], n)
    j = [q.uniform(.82, 1.12) for _ in range(n)]
    s.v = [c + V((p.x * j[i % n], p.y * (1 + .12 * math.sin(i * 2.3 + seed)), p.z * j[(i + 3) % n])) for i, p in enumerate(s.v)]
    return s.solid(lambda k, _, p: MOSS if k >= 4 and moss else shade(ROCK if k == 3 else ROCK2, q.uniform(.85, 1.15)))


def glow(c, size, col=WARM):
    """lit window: only the side towards the platform (z)"""
    c, s = V(c), V(size)
    return plate(rect(s.x, s.y), c, Z, s.z / 2, col, .01, mat="glow")


def house(b, W, h, cap=True, lit=True):
    """round tower with a wide saucer head, dome and spire"""
    b = V(b)
    o = [cyl(b, b + Y * h, W, WALL, W * .88, 10, bevel=.02)]
    if cap:
        o += [lathe(b + Y * h, Y, [(W * .9, 0), (W * 1.55, W * .45), (W * 1.55, W * .8), (W * 1.2, W * 1.05), (0, W * 1.05)], 12, False).solid(lambda k, c, p: WALL2),
              ring(b + Y * (h + W * .62), Y, W * 1.52, W * .06, W * .18, WARM, "glow", 12), dome(b + Y * (h + W), (W * 1.05, W * .8, W * 1.05), 10, 3, 0, 90).solid(WALL2, "paint", True),
              cyl(b + Y * (h + W * 1.7), b + Y * (h + W * 3.6), W * .1, WALL2, .02, 5)]
    if lit:
        o += [glow(b + V((s * W * .45, h * .55, W * .82)), (W * .2, h * .6, W * .14), COLD) for s in (-1, 1)]
    return o


def deck(c, w, h, d, lights=0, col=ROCK):
    c = V(c)
    return [box(c - Y * h / 2, (w, h, d), col, .15), box(c + Y * .12, (w + .5, .34, d + .5), WALL2, .08)] + [box(c + V((w * ((i + .5) / (lights + 1) - .45), -h / 2, d / 2)), (.5, h, .4), ROCK2, .08) for i in range(lights + 1)] + \
           [glow(c + V((w * ((i + .5) / lights - .5), -min(h * .32, 1.2), d / 2 + .02)), (.9, .3, .12)) for i in range(lights)]


def lattice(a, b, w, n, col, r=.07):
    """square lattice beam from a to b"""
    a, b = V(a), V(b)
    x, y, z = frame(b - a)
    c = [x * i * w / 2 + y * j * w / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    o = [cyl(a + q, b + q, r, col, n=4, bevel=.01, smooth=False) for q in c]
    for i in range(n):
        p, q = a.lerp(b, i / n), a.lerp(b, (i + 1) / n)
        for k in range(4):
            u, v = c[k], c[(k + 1) % 4]
            o += [cyl(p + (u if i % 2 else v), q + (v if i % 2 else u), r * .6, shade(col, .8), n=3, bevel=.005, smooth=False)]
    return o


def land(rig):
    far, coils = [], []
    # ------------------------------------------------ TOWER: catches the lightning
    t = [rock((0, -1.2, 0), 7.2, 3, 1.1, 12, False), lathe((0, -1, 0), Y, [(5.4, 0), (5.4, 1.0), (4.6, 1.4), (0, 1.4)], 12).solid(lambda r, c, p: ROCK if r == 0 and c % 2 else ROCK2 if r < 2 else ROCK), [glow((math.sin(a) * 5.4, -.5, math.cos(a) * 5.4), (.7, .3, .3)) for a in (-.52, 0, .52)],
         armour(lathe((0, 0, 0), Y, [(2.9, .3), (2.9, 1.7), (2.1, 2.3), (1.55, 7.6), (2.25, 8.4), (2.25, 9.3), (1.5, 9.9), (.75, 13)], 12), lambda k: "#6A5FA8" if k[0] in (3, 5) else "#565C7C" if k[0] % 2 else "#3A3F5A",
                lambda r, c, p: (r, c // 2) if 0 <= r else None, core=.05, corecol="#30344A", h=.12, gap=.12, bevel=.06)]
    t = [Part(p.v, p.f, p.fc, "paint" if p.mat != "glow" else "glow", p.fk, p.smooth, False) for p in flat(t)]
    for i in range(4):                                         # buttresses with lamps
        a = PI / 4 + i * PI / 2
        d = V((math.sin(a), 0, math.cos(a)))
        t += [box(d * 3.4 + Y * 1.3, (.7, 3.2, 1.9), ROCK, .12, rot=(Y, math.degrees(a)), top=(.8, .45)), glow(d * 4.2 + Y * 1.2, (.42, .5, .3))]
    coils += [ring((0, y, 0), Y, r, .34, .34, "#B9B4FF", "glow", 18, .1) for y, r in ((3.6, 1.93), (4.7, 1.82), (5.8, 1.71), (6.9, 1.62), (10.9, 1.12), (11.7, .98), (12.5, .85))]
    t += [cyl((0, 12.8, 0), (0, 14.6, 0), .22, WALL2, .1, 8)]
    coils += [ball((0, 14.8, 0), .52, "#D6D2FF", "glow", 10)]
    for i in range(3):                                         # prongs around the ball
        a = i * 2 * PI / 3 + .5
        d = V((math.sin(a), 0, math.cos(a)))
        t += [tube([d * .7 + Y * 12.9, d * 1.7 + Y * 13.6, d * 1.5 + Y * 15.2], [.16, .06], WALL2, "paint", 5, 5)]
    for s in (-1, 1):                                          # two small collectors at its feet
        t += [rock((s * 9.5, -3.2, 2), 2.3, 8 + s, 1.2, 9, False), cyl((s * 9.5, -3, 2), (s * 9.5, 1.2, 2), .55, WALL, .35, 8), tube([(s * 9.5, 1.4, 2), (s * 6.2, 1.2, 1), (s * 2.4, 5.2, .3)], .09, "#30344A", "paint", 4, 9)]
        coils += [ring((s * 9.5, y, 2), Y, .5, .2, .2, "#B9B4FF", "glow", 12, .06) for y in (-.6, .3)] + [ball((s * 9.5, 1.5, 2), .36, "#D6D2FF", "glow", 8)]
    far += place(t, TOWER, 35)
    coils = place(coils, TOWER, 35)

    # ------------------------------------------------ CRANE: mast here, its arm is a node of its own
    Y1, YK = "#C08C3C", "#D9A24A"
    m = [box((0, -7, 0), (5.4, 12, 5.4), ROCK2, .3), box((0, -.7, 0), (7.2, 1.0, 7.2), WALL, .15), box((0, .3, 0), (4.4, 1.2, 4.4), ROCK, .2), lattice((0, .8, 0), (0, 10.6, 0), 1.9, 6, Y1, .16),
         [box((0, y, 0), (2.5, .3, 2.5), WALL, .06) for y in (4.0, 7.3)], [glow((s * 2.4, -.65, 3.62), (1.6, .35, .1)) for s in (-1, 1)], [glow((x, .4, 2.22), (.7, .4, .1)) for x in (-1.3, 0, 1.3)],
         [box((s * 2.9, -7.5, 2.9), (1.1, 13, 1.1), ROCK, .1) for s in (-1, 1)], [cyl((s * 3.35, -.2, 3.35), (s * 3.35, .8, 3.35), .1, WALL2, n=5) for s in (-1, 1)],
         # stacked crates and a tank on its deck
         box((-2.7, .35, 1.4), (1.2, 1.1, 1.2), "#8A6A4A", .06), box((-2.5, 1.35, 1.3), (1, .9, 1), "#7B6148", .06), cyl((2.8, -.2, .6), (2.8, 1.6, .6), .8, "#6A63A0", n=10, bevel=.15)]
    far += place(m, CRANE, 31)
    J = V((0, 11.2, 0))
    TIP = J + V((-11.4, .5, 0))
    j = [cyl(J - Y * .7, J + Y * .1, 1.2, ROCK2, n=10), box(J + V((.2, 1.1, 0)), (2.3, 2.0, 2.1), YK, .2), box(J + V((-.6, 1.2, 1.06)), (1.0, .9, .1), "#30344A", .03), glow(J + V((-.6, 1.2, 1.1)), (.8, .7, .1), COLD),
         lattice(J + V((-1, .6, 0)), TIP, 1.0, 9, YK, .1), box(J + V((2.9, .8, 0)), (3.4, .7, 1.2), Y1, .08), box(J + V((4.3, .3, 0)), (1.6, 2.0, 1.7), ROCK2, .15),
         lattice(J + V((.2, 2, 0)), J + V((.2, 4.4, 0)), .6, 2, Y1, .08), cyl(J + V((.2, 4.4, 0)), TIP + V((1.4, .5, 0)), .05, "#30344A", n=3, bevel=.005), cyl(J + V((.2, 4.4, 0)), J + V((4.3, 1.1, 0)), .05, "#30344A", n=3, bevel=.005),
         glow(TIP + V((0, .75, 0)), (.35, .35, .35), "#FF9A6A"), box(TIP + V((.9, -.65, 0)), (1.0, .35, 1.1), ROCK2, .06)]
    for k, p in (("jib", j),):
        rig.node(k, spot(J, CRANE, 31), place(p, CRANE, 31))
    H = TIP + V((.9, -.8, 0))
    B = H - Y * 5.2
    l = [cyl(H + V((s * .1, 0, 0)), B + V((s * .9, 1.0, 0)), .05, "#30344A", n=3, bevel=.005) for s in (-1, 1)] + \
        [box(B, (2.6, 1.8, 2.0), "#8A6A4A", .1), [box(B + V((s * 1.1, 0, 0)), (.34, 1.94, 2.16), ROCK, .05) for s in (-1, 1)], [box(B + Y * h, (2.72, .28, 2.16), ROCK, .05) for h in (-.8, .8)],
         plate([(-.5, -.35), (0, -.65), (.5, -.35), (.5, .1), (0, -.2), (-.5, .1)][::-1] if False else _ccw([(-.5, .35), (0, -.1), (.5, .35), (.5, -.05), (0, -.5), (-.5, -.05)]), B + Z * 1.0, Z, .08, YK, .02)]
    rig.node("load", spot(H, CRANE, 31), place(l, CRANE, 31), parent="jib")

    # ------------------------------------------------ CITY with waterfalls (their water is made in code, see FALLS there)
    c = [deck((-9.5, 6.2, 0), 15, 6.0, 8, 5), deck((1.6, 4.8, 1.2), 8.6, 3.6, 7, 3), deck((9.4, 3.4, 2.4), 7.0, 2.4, 6, 3), [box((x, y, .6), (1.5, h, 2.4), ROCK2, .1) for x, y, h in ((-14.5, -2, 12), (-9.6, -2, 12), (-4.6, -1.5, 11), (.4, -1.5, 9), (4.6, -1.5, 9), (8.2, -2.5, 9), (11.6, -2.5, 9))],
         rock((-8.5, .6, -3), 9.5, 3, .8), rock((8, -.8, -2), 6, 5, .8),
         house((-13.6, 6.3, 0), 1.9, 3.2), house((-7.2, 6.3, -.5), 1.65, 5.4), house((-10.4, 6.3, -2.4), 1.15, 7.0), house((-3.6, 6.3, 1), .95, 2.8), house((-.6, 4.9, 1), 1.3, 3.4), house((3.0, 4.9, 0), 1.1, 5.2), house((8.0, 3.5, 2), 1.3, 2.2), house((11.2, 3.5, 2), .9, 3.8),
         # bridge between the parts, a dish
         [box((5.6, 4.3, 2.8), (2.6, .3, 1.2), WALL2, .05)], lathe((5.0, 9.6, 1.0), (.5, .6, .8), [(.15, 0), (1.0, .25), (1.55, .8)], 10, False).solid(YK), lathe((5.0, 9.6, 1.0), (.5, .6, .8), [(1.6, .84), (1.05, .33), (0, .1)], 10, False).solid(Y1), cyl((4.9, 4.9, .8), (4.9, 9.7, .8), .22, WALL2, .14, 6)]
    far += place(c, CITY, 43)

    # ------------------------------------------------ MILLS: three islands, each with its windmills; rotors are instances in code (same list there)
    for x, y, z, r, tw in MILL:
        far += place([rock((x, y, z), r, int(r * 10), 1.0), deck(V((x, y + .45, z)), r * 1.05, .6, r * .7, 2)], MILLS, 38)
        for dx, dz, h in tw:
            b = V((x + dx, y + .5, z + dz))
            far += place([cyl(b, b + Y * h, .3, "#AEB4C6", .16, 8, bevel=.02), box(b + V((0, h, .15)), (.52, .52, 1.15), "#AEB4C6", .1), box(b + Y * .35, (1, .7, 1), WALL, .1), glow(b + V((0, .4, .52)), (.35, .3, .06))], MILLS, 38)
        far += place([cyl((x - r * .5, y + .3, z + r * .3), (x - r * .5, y + 1.1, z + r * .3), .28, "#7A5A46", .2, 5), dome((x - r * .5, y + 1.7, z + r * .3), (.8, .95, .8), 7, 4).solid("#5D8A72"), dome((x - r * .28, y + 1.0, z + r * .5), (.5, .55, .5), 6, 3).solid("#548068")], MILLS, 38)
    rig.node("rotor", (0, 0, 0), [[turn(plate([(-.11, .1), (.13, .1), (.24, .34), (.05, 1.0), (-.05, 1.0)], (0, 0, 0), Z, .06, "#D2D6E4", .012, back=True), Z, 120 * i) for i in range(3)], ball((0, 0, .02), .13, "#AEB4C6", "paint", 7)])

    # ------------------------------------------------ BREAK in the clouds: only small far rocks and a gate, so that the light stays open
    b = [rock((-13, -1.5, -6), 3.2, 21, 1.0), house((-13, -1.2, -6), .8, 2.6), rock((10.5, .6, 0), 2.2, 22, 1.0), house((10.5, .9, 0), .6, 1.6), rock((17, -2.6, 5), 2.9, 23, 1.0), rock((2, -3.4, -14), 4.5, 24, .8), house((1, -3.2, -14), 1.1, 3.4), house((4.2, -3.2, -14), .8, 2.0)]
    far += place(b, BREAK, 50)
    # ------------------------------------------------ marker posts rising from the clouds all around: they slide past each other when the camera turns
    for i, (d, r, h) in enumerate(((12, 25, 1.6), (34, 31, 3.0), (88, 26, 1.2), (104, 33, 3.2), (124, 25, .9), (176, 27, 1.1), (232, 26, 1.4), (288, 25, 1.3), (300, 33, 3.0), (352, 34, 3.4))):
        if i % 3 == 1:
            far += place([rock((0, h - 1.6, 0), 2.1, 30 + i, 1.1, 9), cyl((.3, h - 1.6, 0), (.3, h - .8, 0), .16, "#7A5A46", .12, 5), dome((.3, h - .3, 0), (.62, .75, .62), 6, 4).solid("#5D8A72"), dome((-.6, h - 1.0, .3), (.42, .46, .42), 6, 3).solid("#548068"), box((-.2, h - 1.3, .9), (.5, .4, .4), WALL, .05), glow((-.2, h - 1.25, 1.12), (.28, .2, .04))], d, r)
            continue
        far += place([cyl((0, -9, 0), (0, h, 0), .75, ROCK2, .5, 7), lathe((0, h, 0), Y, [(.5, 0), (1.0, .35), (1.0, .7), (.6, .95), (0, .95)], 8, False).solid(WALL), ring((0, h + .52, 0), Y, .97, .06, .2, WARM, "glow", 8), cyl((0, h + .9, 0), (0, h + 2.3, 0), .07, WALL2, n=4)], d, r)
    rig.node("land", (0, 0, 0), [p for p in flat(far) if p.mat != "glow"])
    rig.node("lights", (0, 0, 0), [p for p in flat(far) if p.mat == "glow"])
    rig.node("coils", (0, 0, 0), coils)


# x, y, z, radius of the island; windmills on it: dx, dz, height   (as seen from the platform, 38 away at MILLS)
MILL = [(-9, .6, 2, 4.2, [(-1.4, .4, 8.2), (1.7, -.6, 5.8)]), (3.5, -1.2, -8, 5.0, [(-1.8, .5, 10.4), (2.2, 0, 7.6)]), (13.5, .4, 0, 3.4, [(.5, .2, 7.2)])]

if "arena" in WHAT:
    rig = Rig("arena")
    floor(rig)
    land(rig)
    rig.export(ao=1.6, floor=False, cull=False, path=os.path.join(ACT, "arena.glb"))
    print({n: sum(len(f) - 2 for p in q[2] for f in p.f) for n, q in rig.nodes.items()})
    print("rotors:", [[round(q, 2) for q in spot(V((x + dx, y + .5 + h, z + dz + .8)), MILLS, 38)] + [round(h * .46, 2)] for x, y, z, r, tw in MILL for dx, dz, h in tw])
