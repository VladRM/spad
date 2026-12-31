"""The place of the duels (docs/GARZI.md, src/garzi/art/arena.ts) -> public/models/joc/garzi/arena.glb and arena_far.glb
    /opt/homebrew/bin/blender -b -P blender/garzi_arena.py [-- near | far]
near: everything turns about the middle of the court; authored in the direction -z (180 degrees), the code makes four of each:
  gate, door_R, door_L (hinges at x = +-HALF, front side towards the court), rail (from gate to gate, middle at 180), bug (one of the crowd, at the origin).
far: mill > rotor, town (islands, origin on their top), boss (the scorpion who waits, looks along +z).
Materials: paint = stone, metal = bronze, glow = light, gloss = panels that take the colour of the round. The floor of the court is made in code."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

WHAT = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["near", "far"]
DIR = os.path.join(OUT, "garzi")
STONE, STONE2, DARK, BRONZE, GOLD, WARM, WOOD = "#8A8299", "#746D86", "#4A4660", "#B98246", "#E8A640", "#FFC45A", "#5A5268"
RG, IN, OUTER, HALF, SPRING = 18.6, 15.6, 19.6, 3.7, 3.0           # gate, ring of floor (inner, outer edge), half opening, height where the arch begins
at = lambda deg, r, y=0.0: V((math.sin(math.radians(deg)) * r, y, math.cos(math.radians(deg)) * r))


def sector(a0, a1, r0, r1, y0, y1, col, mat="paint", bev=.03, M=2):
    """bent block, chamfered on top; angles in world degrees"""
    L, da = 2 * M + 2, lambda d, r: math.degrees(d / r)
    v = [at(a, r, y) for y, d in ((y0, 0), (y1 - bev, 0), (y1, bev)) for a, r in
         [(a0 + da(d, r0) + (a1 - a0 - 2 * da(d, r0)) * k / M, r0 + d) for k in range(M + 1)] + [(a1 - da(d, r1) - (a1 - a0 - 2 * da(d, r1)) * k / M, r1 - d) for k in range(M + 1)]]
    f = [(i * L + k, i * L + (k + 1) % L, i * L + L + (k + 1) % L, i * L + L + k) for i in range(2) for k in range(L)] + [(2 * L + k, 2 * L + k + 1, 3 * L - 2 - k, 3 * L - 1 - k) for k in range(M)]
    return Part(v, f, col, mat, [TOP] * L + [EDGE] * L + [TOP] * M)


def lantern(c, s=1.0, bowl=True):
    """bronze cage with light behind it, a bowl on top where the fire of the second round burns"""
    c = V(c)
    o = [box(c + Y * .06 * s, (.95 * s, .12 * s, .95 * s), BRONZE, .03 * s, mat="metal"), box(c + Y * .42 * s, (.66 * s, .62 * s, .66 * s), WARM, .05 * s, mat="glow"), box(c + Y * .78 * s, (.98 * s, .13 * s, .98 * s), BRONZE, .04 * s, mat="metal")]
    o += [box(c + V((x * .37 * s, .42 * s, z * .37 * s)), (.12 * s, .64 * s, .12 * s), BRONZE, .02 * s, mat="metal") for x in (-1, 1) for z in (-1, 1)]
    if bowl:
        o += [lathe(c + Y * .84 * s, Y, [(.26 * s, 0), (.5 * s, .2 * s), (.42 * s, .22 * s), (.2 * s, .1 * s), (0, .1 * s)], 8).solid(lambda r, k, p: DARK if r > 1 else BRONZE, "metal")]
    return o


def near():
    rig = Rig("garzi_arena")
    O = V((0, 0, 0))
    g = lambda x, y, z=0.0: V((x, y, z - RG))
    # ------------------------------------------------ the gate
    p, w = [], 2.5
    X0 = HALF + .1 + w / 2
    for s in (-1, 1):                                                                       # pillars of big blocks, a window of light, a lantern on top
        p += [box(g(s * X0, .45), (w + .9, .9, 3.0), STONE2, .12, top=(.94, .94)), box(g(s * X0, 1.05), (w + .4, .3, 2.6), BRONZE, .06, mat="metal")]
        for i, (y, h) in enumerate(((1.2, 1.35), (2.6, 1.3), (3.95, 1.25))):
            p += [box(g(s * X0 + s * .02 * i, y + h / 2), (w - .12 * i, h - .06, 2.3 - .1 * i), (STONE, STONE2, STONE)[i], .1)]
        p += [box(g(s * X0, 5.4), (w + .15, .32, 2.45), BRONZE, .07, mat="metal"), box(g(s * X0, 5.82), (w + .5, .5, 2.7), STONE, .12, top=(.9, .9))]
        p += [strip(g(s * X0, 4.62, 1.03), Z, .95, .34, WARM, rim=.1, thick=.08, rimcol=BRONZE)]
        p += lantern(g(s * X0, 6.06), 1.25, False) + [dome(g(s * X0, 7.1), (.55, .42, .55), 8, 2, 0, 90).solid(BRONZE, "metal")]
        p += [bolt(g(s * X0 + q * .95, 1.05, 1.3), Z, .11, GOLD) for q in (-1, 1)]
    # the arch: wedge stones, a bronze rim inside, lights between the stones
    K = 9
    for i in range(K):
        a, b = 180 * i / K, 180 * (i + 1) / K
        q = lambda r, t, z=0: g(math.cos(math.radians(t)) * r, SPRING + math.sin(math.radians(t)) * r, z)
        big = i == K // 2
        p += [arc(g(0, SPRING, -.8), Z, HALF + .32, 1.25 + (.35 if big else 0), a + .7, b - .7, 1.7 if big else 1.5, STONE if i % 2 else STONE2, up=Y, seg=2, bevel=.07)]
        if i not in (0, K // 2, K - 1):
            m = (a + b) / 2
            p += [arc(g(0, SPRING, .62), Z, HALF + .82, .26, m - 4.5, m + 4.5, .14, WARM, up=Y, seg=2, bevel=.02, mat="glow")]
    p += [arc(g(0, SPRING, -.9), Z, HALF, .34, 0, 180, 1.95, BRONZE, up=Y, seg=14, bevel=.05, mat="metal"), hexplate(g(0, SPRING + HALF + 1.05, .92), Z, .74, BRONZE, thick=.18), plate(poly(6, .36), g(0, SPRING + HALF + 1.05, 1.06), Z, .1, WARM, .03, mat="glow")]
    p += [box(g(s * (HALF + .17), SPRING / 2, .07), (.34, SPRING, 1.95), BRONZE, .05, mat="metal") for s in (-1, 1)]
    # shoulders between arch and pillars
    p += [box(g(s * (X0 - .25), 5.0, -.45), (1.9, 1.9, .9), STONE2, .1) for s in (-1, 1)]
    p += [box(g(0, .03, 0), (2 * HALF, .1, 2.3), BRONZE, .03, mat="metal")]
    # the scorpion's tail over it: from the left pillar over the arch, the golden sting looks down into the court
    path = curve([(-6.9, 5.2, -1.0), (-7.3, 7.1, -1.0), (-6.1, 8.9, -.8), (-3.3, 10.0, -.5), (-.2, 10.0, .1), (1.75, 9.35, .5)], 8)
    path = [g(*q) for q in path]
    for i in range(7):
        a, b = path[i], path[i + 1]
        r = 1.18 - .085 * i
        d = (b - a).normalized()
        sk = sweep([a - d * .02, a.lerp(b, .5), b - d * .16], [(r * .9, r * .86), (r * 1.04, r), (r * .84, r * .8)], 8, OCT, up=Z, smooth=0)
        p += [sk.solid(lambda k, c, q, i=i: shade(STONE2 if i % 2 else STONE, .9 if k < 0 or k > 1 else 1), "paint"), ball(b - d * .02, r * .62, C.joint, n=8)]
        o = a.lerp(b, .47)
        n = Z
        p += [strip(o + n * (r * .98), n, .26, r * .95, WARM, up=d, rim=.06, thick=.08, rimcol=BRONZE)]
    e = path[-1]
    p += [ring(e + V((.12, -.08, .02)), V((.85, -.5, .2)), .5, .16, .34, BRONZE, n=10)]
    p += horn([e + V((.1, 0, 0)), e + V((1.25, -.45, .15)), e + V((1.75, -1.7, .3)), e + V((1.25, -3.0, .4))], [.62, .78, .5, .04], GOLD, 5, gap=0, mat="metal")
    rig.node("gate", O, p)
    # ------------------------------------------------ one leaf of the gate, mirrored: planks, a bronze rim, half of a wheel at the inner edge
    N, d = 9, []
    out = [(.03, .1), (HALF - .06, .1)] + [(math.cos(math.radians(t)) * (HALF - .06), SPRING + math.sin(math.radians(t)) * (HALF - .06)) for t in [88.8 * i / N for i in range(N + 1)]]
    d += [plate(out, g(0, 0, -.12), Z, .26, WOOD, .03, back=True)]
    for i in range(4):                                                                      # panels in the colour of the round, between the ribs
        x0, x1 = .22 + i * .84, .22 + i * .84 + .74
        top = lambda x: SPRING + math.sqrt(max(0, (HALF - .42) ** 2 - x * x)) - .02
        d += [plate([(x0, .34), (x1, .34), (x1, top(min(x1, HALF - .43))), ((x0 + x1) / 2, top((x0 + x1) / 2)), (x0, top(x0))], g(0, 0, .13), Z, .07, "#FFFFFF", .03, mat="gloss")]
    d += [arc(g(0, SPRING, .12), Z, HALF - .42, .36, 0, 88.8, .2, BRONZE, up=Y, seg=N, bevel=.04, mat="metal"), box(g(HALF - .24, SPRING / 2 + .05, .22), (.36, SPRING, .2), BRONZE, .04, mat="metal"), box(g(.14, 3.3, .22), (.24, 6.3, .2), BRONZE, .04, mat="metal"), box(g(HALF / 2, .26, .22), (HALF - .1, .34, .2), BRONZE, .04, mat="metal")]
    H = 2.75
    d += [arc(g(0, H, .16), Z, 1.12, .34, -88, 88, .24, BRONZE, up=Y, seg=8, bevel=.04, mat="metal"), arc(g(0, H, .16), Z, .02, .62, -88, 88, .34, GOLD, up=Y, seg=6, bevel=.05, mat="metal"), arc(g(0, H, .36), Z, .02, .3, -88, 88, .2, WARM, up=Y, seg=5, bevel=.03, mat="glow")]
    for t in (-48, 0, 48):
        c_, s_ = math.cos(math.radians(t)), math.sin(math.radians(t))
        a, b = 1.42, (3.3 - .1) / max(c_, .1) if t <= 0 else 3.25
        b = min(b, 2.0 / abs(s_) if t < 0 else b) if t else 3.2
        m = (a + b) / 2
        d += [box(g(c_ * m, H + s_ * m, .23), (b - a, .26, .18), BRONZE, .04, mat="metal", rot=(Z, t)), bolt(g(c_ * 1.29, H + s_ * 1.29, .38), Z, .12, GOLD)]
    rig.pair("door", (HALF, 0, -RG), d)
    # ------------------------------------------------ from gate to gate: ring of floor, low wall with lanterns
    r = []
    for i in range(12):                                                                     # paving
        a = 135 + i * 7.5
        r += [sector(a + .12, a + 7.5 - .12, IN + .34, IN + 1.92, -.5, -.02, STONE2 if i % 3 else shade(STONE2, 1.12), M=2), sector(a + 3.75 + .1, a + 11.25 - .1, IN + 2.0, OUTER, -.5, -.02, shade(STONE2, .86 if i % 2 else .95), M=2)]
    r += [sector(135 + 15 * i + .1, 150 + 15 * i - .1, IN, IN + .28, -.4, 0, BRONZE, "metal", .03, 4) for i in range(6)]
    r += [cyl(at(142.5 + 15 * i, IN + .14, -.05), at(142.5 + 15 * i, IN + .14, .07), .17, GOLD, n=6, bevel=.04, mat="metal", smooth=False) for i in range(6)]
    r += [sector(a - 1.6, a + 1.6, IN + .72, IN + 1.0, -.1, .0, WARM, "glow", .02, 1) for a in (157.5, 172.5, 187.5, 202.5)]
    posts, RW = (152.2, 180, 207.8), 18.3
    for a in posts:
        b = [box((0, .22, 0), (1.7, .44, 1.5), STONE2, .08), box((0, .95, 0), (1.35, 1.1, 1.2), STONE, .09, top=(.93, .93)), box((0, 1.56, 0), (1.62, .2, 1.45), BRONZE, .05, mat="metal"), strip((0, .95, .6), Z, .5, .5, WARM, rim=.09, thick=.06, rimcol=BRONZE)] + lantern((0, 1.65, 0), 1.0)
        r += [move(turn(b, Y, a - 180), at(a, RW))]
    for a0, a1 in ((154.6, 177.6), (182.4, 205.4)):                                         # wall: foot, openings, top where the crowd sits
        r += [sector(a0, a1, RW - .34, RW + .34, 0, .34, STONE2, bev=.05, M=4), sector(a0, a1, RW - .4, RW + .4, .94, 1.18, STONE, bev=.06, M=6)]
        n = 6
        for i in range(n):
            a = a0 + (a1 - a0) * (i + .5) / n
            r += [move(turn([box((0, .64, 0), (.42, .62, .4), STONE2, .05)], Y, a - 180), at(a, RW))]
    r += [sector(135, 225, OUTER - .3, OUTER + .1, -1.6, -.03, DARK, bev=.05, M=8)]
    rig.node("rail", O, r)
    # ------------------------------------------------ one of the crowd: a round beetle with two feelers and big eyes, .5 tall, looks along +z
    q = [dome((0, .2, 0), (.24, .2, .22), 7, 3, -20, 90).solid(lambda k, c, p: "#FFFFFF" if k else "#5A5672", "gloss"), dome((0, .33, .13), (.17, .15, .13), 6, 3, -60, 90).solid("#A79CC4")]
    q += [plate(poly(6, .062), (s * .08, .37, .245), Z, .02, "#FFD36A", .004, mat="glow") for s in (-1, 1)]
    q += [Part([V((s * .06, .44, .12)), V((s * .1, .43, .12)), V((s * .2, .68, .16)), V((s * .08, .44, .08))], [(0, 1, 2), (1, 3, 2), (3, 0, 2)], "#3A3650") for s in (-1, 1)]
    rig.node("bug", O, q)
    rig.export(ao=1.4, floor=True, cull=True, path=os.path.join(DIR, "arena.glb"))


ROCK, ROCK2, MOSS, WALL, WALL2 = "#6A6484", "#565070", "#6F8276", "#8C86A0", "#A39CB2"


def rock(c, r, seed, deep=1.0, n=10):
    q, c = random.Random(seed), V(c)
    s = lathe((0, 0, 0), Y, [(r * .05, -r * 1.7 * deep), (r * .34, -r * 1.05 * deep), (r * .66, -r * .55 * deep), (r * .97, -r * .18 * deep), (r, -.05 * r), (r * .92, .0), (0, .02 * r)], n)
    j = [q.uniform(.8, 1.12) for _ in range(n)]
    s.v = [c + V((p.x * j[i % n], p.y * (1 + .12 * math.sin(i * 2.3 + seed)), p.z * j[(i + 3) % n])) for i, p in enumerate(s.v)]
    return s.solid(lambda k, _, p: MOSS if k >= 4 else shade(ROCK if k == 3 else ROCK2, q.uniform(.85, 1.15)))


def lit(c, w, h):
    return plate(rect(w, h), c, Z, .05, WARM, .01, mat="glow")


def far():
    rig = Rig("garzi_arena_far")
    M = V((-30, 0, 0))
    m = [rock(M, 5.0, 4), box(M + V((-1.2, .5, .4)), (4.4, 1.0, 2.8), WALL, .12), box(M + V((-1.2, 1.15, .4)), (4.9, .3, 3.2), WALL2, .08)] + [lit(M + V((-2.7 + i * 1.0, .55, 1.82)), .5, .34) for i in range(4)]
    m += [cyl(M + V((1.9, 0, 0)), M + V((1.9, 6.6, 0)), .42, "#C9C6D6", .2, 8, bevel=.02), box(M + V((1.9, 6.6, .2)), (.6, .6, 1.3), "#C9C6D6", .1), box(M + V((1.9, .5, 0)), (1.6, 1.0, 1.6), WALL, .12), lit(M + V((1.9, .6, .82)), .5, .4), dome(M + V((-2.4, 1.3, .2)), (1.0, .8, 1.0), 8, 2, 0, 90).solid(WALL2)]
    rig.node("mill", M, m)
    P = M + V((1.9, 6.6, .95))
    b = [cyl(P - Z * .2, P + Z * .16, .32, WALL2, n=8, bevel=.05)]
    for i in range(3):
        b += [turn([plate([(-.14, .2), (.14, .2), (.34, 1.2), (.06, 4.0), (-.06, 4.0)], P - Z * .05, Z, .1, "#D5D2E0", .02, back=True)], Z, i * 120, P)]
    rig.node("rotor", P, b)
    T = V((0, 0, 0))
    t = [rock(T, 6.6, 11, .9), box(T + V((0, .7, .4)), (8.6, 1.4, 4.6), WALL, .15), box(T + V((0, 1.5, .4)), (9.2, .34, 5.2), WALL2, .1)] + [lit(T + V((-3.4 + i * 1.36, .75, 2.73)), .72, .46) for i in range(6)]
    for x, z, W, h in ((-2.7, .3, 1.25, 2.4), (0, -.4, 1.6, 3.7), (2.9, .5, 1.05, 1.9)):
        B = T + V((x, 1.6, z))
        t += [cyl(B, B + Y * h, W, WALL, W * .9, 9, bevel=.03), cyl(B + Y * h, B + Y * (h + .36), W * 1.32, WALL2, n=9, bevel=.06), dome(B + Y * (h + .3), (W * 1.05, W * .92, W * 1.05), 9, 3, 0, 90).solid(WALL2), cyl(B + Y * (h + W), B + Y * (h + W * 2.2), .09, WALL2, .02, 4)]
        t += [lit(B + V((s * W * .42, h * .55, W * .86)), W * .32, h * .36) for s in (-1, 1)]
    rig.node("town", T, t)
    # ------------------------------------------------ the scorpion who waits: a silhouette, about 15 wide; only his eyes shine
    S, k = V((34, 0, 0)), "#FFFFFF"
    b = [dome(S + V((0, 2.9, 0)), (3.1, 1.7, 2.6), 12, 5).solid(k), dome(S + V((0, 2.8, 1.9)), (2.0, 1.25, 1.3), 10, 4).solid(k), dome(S + V((0, 3.0, -2.6)), (2.2, 1.35, 1.8), 10, 4).solid(k)]
    b += [Part([V(S + V((s * .28, 2.98, 3.12))), V(S + V((s * 1.18, 3.52, 2.95))), V(S + V((s * 1.3, 3.05, 2.98))), V(S + V((s * .62, 2.76, 3.12)))], [(0, 1, 2, 3)] if s < 0 else [(3, 2, 1, 0)], "#FFD040", "glow", orient=False) for s in (-1, 1)]
    for s in (-1, 1):
        A = lambda x, y, z: S + V((s * x, y, z))
        b += [limb(A(2.0, 2.6, 1.4), A(4.6, 3.3, 2.0), .5, .42, k, 1), limb(A(4.6, 3.3, 2.0), A(6.0, 2.5, 2.8), .42, .5, k, 1), dome(A(6.3, 2.2, 3.0), (1.25, 1.5, .9), 9, 4).solid(k)]
        b += [horn([A(6.9, 2.4, 3.0), A(7.7, 3.5, 3.1), A(7.0, 5.0, 3.2), A(6.1, 5.35, 3.2)], [.8, .85, .5, .06], k, 5, gap=0), horn([A(5.8, 2.6, 3.0), A(5.0, 3.6, 3.1), A(5.35, 4.5, 3.2)], [.6, .5, .05], k, 5, gap=0)]
        for i in range(3):
            z = .8 - i * 1.3
            b += [tube([A(2.2, 2.4, z), A(4.2 + .3 * i, 3.4 - .3 * i, z - .2 * i), A(5.0 + .5 * i, 0, z - .5 * i)], [.34, .3, .1], k, "paint", 5, 4)]
    tail = curve([(0, 3.0, -4.0), (.3, 5.6, -5.4), (1.4, 8.4, -5.2), (3.0, 10.0, -4.0), (4.2, 9.5, -2.6), (4.2, 8.3, -1.8)], 10)
    b += [dome(S + V(q), 1.5 - .085 * i, 9, 4).solid(k) for i, q in enumerate(tail[:-1])] + [horn([S + V(tail[-2]), S + V((4.5, 8.2, -1.6)), S + V((3.7, 6.7, -.9))], [.75, .7, .05], k, 6, gap=0)]
    b += [ball(S + V((3.72, 6.75, -.9)), .3, "#BFF6FF", "glow", 6)]
    rig.node("boss", S, b)
    rig.export(ao=.8, floor=False, cull=True, path=os.path.join(DIR, "arena_far.glb"))


for name, make in (("near", near), ("far", far)):
    if name in WHAT:
        make()
