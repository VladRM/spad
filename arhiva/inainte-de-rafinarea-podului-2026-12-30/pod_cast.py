"""The baby dragons and the heavy things of the road to the dragon (src/pod/art/things*.ts, src/pod/art/cast) -> public/models/joc/pod/{cast,heavy}.glb
    /opt/homebrew/bin/blender -b -P blender/pod_cast.py [-- cast|heavy]
Axes of the game; here everybody looks to -z (to the hero).
cast: a head is about a ball of radius .5 round the origin. Nodes: pup0 pup1 puff (head and trunk), wing0 wing1 (right one, root in the origin; the left is its mirror image), eye (radius 1, painted by the shader), lid, brow,
      grin laugh oh blow (muzzle with its jaw), arm (a bone along +y, ends at y = 1; what is above .5 is moved to its true length), paw (right one, round a ball of radius 1 in the origin), foot (hangs from the origin), tail (from the origin to +z), sun, chip.
heavy: true size. wheel giant (axle along x, middle in the origin), trolley (on the ground), truck (one pair of its wheels, middle in the origin), column (along x, middle in the origin), girder (along x, y = 0 its underside, chains up to 11).
The names of the materials are the kinds of the shaders (things-coat.ts, cast/heavy-mat.ts)."""
import builtins, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_open = builtins.open          # kit.py reads a file that has moved
builtins.open = lambda f, *a, **k: _open(str(f).replace("src/joc/view/frame.ts", "src/comun/frame.ts") if "frame.ts" in str(f) else f, *a, **k)
from kit import *
builtins.open = _open

for n in ("own", "sun", "eye", "skin", "tail", "tailgold", "tint", "stone", "bronze", "rubble", "iron"):
    material(n)
WHAT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else ""
CRIM, WINE, NIGHT, CREAM, CREAM2, GOLD = "#D22F48", "#7A1530", "#2A0E1E", "#FFE6BE", "#F2C48C", "#F2AE3C"
AMBER, FLAME = "#FFB02E", "#F2701E"
VIO, VIOD, MINT, MINT2 = "#6B3FD0", "#33186E", "#E6FBE4", "#A6E6CC"
TEAL, TEALD = "#27C49C", "#0E7F78"


def sheet(rows, col, mat="paint", closed=False, smooth=True):
    """rows of points, all of one length -> a surface; col(i, j) or one colour"""
    n, v = len(rows[0]), [p for r in rows for p in r]
    f, c = [], []
    for i in range(len(rows) - 1):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n
            f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
            c.append(rgb(col(i, j) if callable(col) else col))
    return Part(v, f, c, mat, None, smooth)


class Set:
    def __init__(s, name):
        s.rig, s.n = Rig(name), 0

    def node(s, name, parts):
        o = V((s.n * 14.0, 30, 0)); s.n += 1
        s.rig.node(name, o, move(flat(parts), o))


# ════════════════════════════════════════════════ the living
def living():
    S = Set("pod/cast"); node = S.node

    def shell(c, r, cols, rows, col, group=None, dent=None, core=WINE, gap=.03, h=.03, **kw):
        s = dome(c, r, cols, rows, **kw)
        if dent: s = s.deform(dent)
        return armour(s, col, group, core=.02, corecol=core, gap=gap, h=h, bevel=.022, sink=.03, vary=.07, facet=.05)

    def horned(path, radii, col=GOLD, seg=5, **kw):
        return horn(path, radii, col, seg, per=5, mat="metal", section=poly(6), gap=0, h=.012, bevel=.012, sink=.02, **kw)

    diamond = lambda y, z, k, tilt: turn([plate([(0, -.15 * k), (.095 * k, 0), (0, .15 * k), (-.095 * k, 0)], (0, y, z), -Z, .05, GOLD, .025, mat="metal"), plate([(0, -.085 * k), (.05 * k, 0), (0, .085 * k), (-.05 * k, 0)], (0, y, z - .05), -Z, .025, "#FFE9A8", .012, mat="own")], X, tilt, (0, y, z))

    def fin(path, w, col, rib, n=6):
        """a frill of wing skin along a spine"""
        p = curve(path, n + 1)
        return [sheet([[q + V((0, 0, 0)) for q in p], [q + V(w) * math.sin(PI * min(1, .15 + .85 * i / n)) for i, q in enumerate(p)]], col, "skin"), tube(path, [.03, .012], rib, "paint", 5, n)]

    # ───────────── crimson, round as a plum
    skull = lambda p: V((p.x * (1 + .06 * max(0, -p.y)), p.y * .94, p.z))
    node("pup0", [shell((0, .04, .03), (.54, .50, .46), 12, 7, CRIM, lambda r, c, p: (r, (c + r % 2) // 2 % 6), skull),
                  # three plates of the crest run over his head
                  [turn([box((0, .56, .02), (.13, .10, .20), "#E8506A" if i % 2 else CRIM, .035, (.55, .7))], X, a, (0, .04, .03)) for i, a in enumerate((-22, 14, 50, 84))],
                  diamond(.40, -.36, .95, 26), both(horned([(.22, .44, .02), (.34, .70, .06), (.33, .95, .00)], [.095, .075, .012])),
                  both([horned([(.47, .10, .02), (.66, .16, .12), (.76, .28, .20)], [.07, .05, .008], seg=4), horned([(.46, -.10, .02), (.60, -.10, .12), (.68, -.04, .20)], [.055, .04, .008], seg=3)]),
                  # trunk: crimson back, a cream belly of three bands
                  shell((0, -.66, .20), (.37, .37, .34), 12, 6, lambda k: CREAM if k[1] == "b" else CRIM, lambda r, c, p: (r // 2, "b") if p.z < .10 and abs(p.x) < .27 else (r // 2, c // 2), gap=.025),
                  ])
    # ───────────── violet and teal, slim, all ears
    slim = lambda p: V((p.x * (.88 + .10 * p.y), p.y * 1.08, p.z))

    def ear():
        o = [(0, -.10), (.16, -.02), (.21, .22), (.15, .52), (0, .84), (-.13, .50), (-.17, .20), (-.12, 0)]
        q = [(x * .62, .04 + y * .80) for x, y in o]
        e = [plate(o, (0, 0, 0), -Z, .07, VIO, .03, back=True), plate(q, (0, 0, -.07), -Z, .012, "#FF9FC4", .008, mat="own")]
        return move(turn(turn(e, Y, 14), Z, -38), (.33, .28, .06))
    node("pup1", [shell((0, .04, .03), (.50, .50, .44), 12, 7, VIO, lambda r, c, p: (r, (c + r % 2) // 2 % 6), slim, core=VIOD), both(ear()), diamond(.42, -.33, .8, 26),
                  both(horned([(.12, .52, .0), (.15, .72, .06), (.10, .88, .16)], [.055, .042, .008], seg=4)), both([horned([(.44, -.06, .02), (.58, -.10, .12), (.66, -.06, .22)], [.055, .04, .008], TEAL, seg=3)]),
                  shell((0, -.74, .18), (.26, .45, .25), 10, 7, lambda k: MINT if k[1] == "b" else VIO, lambda r, c, p: (r // 2, "b") if p.z < .10 and abs(p.x) < .19 else (r // 2, c // 2), core=VIOD, gap=.025)])
    # ───────────── the fat one: a ball that is nearly bursting, its plates far apart, cream skin between them
    node("puff", [shell((0, -.02, .04), (.545, .52, .50), 16, 9, lambda k: CREAM if k[1] == "b" else CRIM, lambda r, c, p: (r // 2, "b") if p.z < -.02 and p.y < -.05 and abs(p.x) < .30 else (r // 2, (c + (r // 2) % 2) // 2 % 8), core="#FF9A62", gap=.045, h=.028),
                  diamond(.40, -.31, .7, 38), both(horned([(.17, .46, .02), (.25, .62, .04), (.24, .76, .0)], [.062, .05, .01])), both(horned([(.52, .06, .02), (.64, .11, .08), (.70, .19, .14)], [.045, .034, .006], seg=3)),
                  # cheeks full of fire
                  both([ball((.285, -.02, -.405), (.165, .145, .125), "#FF7A5C", "paint", 14), ball((.30, -.01, -.475), (.095, .085, .065), "#FFC25A", "own", 12)]),
                  [turn([box((0, .52, .04), (.085, .06, .13), "#E8506A", .02, (.5, .7))], X, a, (0, 0, .04)) for a in (0, 26, 52, 78)]])

    # ───────────── wings: hub, arm, three fingers, scalloped skin between them
    def wing(tips, wrist, hot, deep, bone, hub):
        W = V(wrist); T = [V(t) for t in tips]; out = []
        chain = [V((0, -.05, 0))] + T[::-1]
        for a, b in zip(T, T[1:] + [V((.02, -.16, .02))]):
            m, rows = 7, []
            for s in (0, .3, .55, .8, .93, 1):
                row = []
                for j in range(m + 1):
                    t = j / m; e = a.lerp(b, t); c = W.lerp(V((.0, .0, 0)), .0 if b is not None and (b - V((.02, -.16, .02))).length > .01 else t)
                    dip = 1 - .20 * math.sin(PI * t) * s ** 2
                    p = c.lerp(e, s * dip); p.z += .06 * math.sin(PI * t) * s
                    row.append(p)
                rows.append(row)
            out.append(sheet(rows, lambda i, j: deep if i == 4 else hot if i > 1 else mix(hot, deep, .5), "skin"))
        out += [tube([(0, 0, 0), W * .5 + V((0, .05, 0)), W], [.055, .045, .05], bone, "paint", 6, 5)] + [tube([W, W.lerp(t, .5) + (t - W).cross(Z).normalized() * -.03, t], [.042, .03, .012], bone, "paint", 5, 6) for t in T]
        return out + [ball(W, .072, hub, "metal", 10), ball((0, 0, 0), .08, hub, "metal", 10), horned([W, W + V((-.02, .10, 0)), W + V((.05, .19, 0))], [.035, .028, .005], seg=3)]
    node("wing0", wing([(1.02, .52, .10), (1.00, .05, .08), (.62, -.24, .05)], (.40, .42, 0), AMBER, FLAME, CRIM, GOLD))
    node("wing1", wing([(.98, .74, .10), (1.10, .24, .08), (.74, -.16, .05)], (.34, .48, 0), TEAL, TEALD, VIO, GOLD))

    # ───────────── eyes (as those of the thieves of the town before)
    node("eye", [sheet([[V((math.sin(t) * math.sin(a), math.sin(t) * math.cos(a), -math.cos(t))) for a in (2 * PI * j / 24 for j in range(24))] for t in (math.radians(q) for q in (.5, 15, 30, 45, 60, 75, 90, 110))], "#FFFFFF", "eye", True)])
    lid = lambda r, la: [V((math.cos(la) * math.sin(b) * r, math.sin(la) * r, -math.cos(la) * math.cos(b) * r)) for b in (math.radians(q) for q in range(-110, 111, 11))]
    node("lid", [sheet([lid(1.02, 0), lid(1.12, 0), lid(1.17, .05), lid(1.17, .14)] + [lid(1.13, math.radians(q)) for q in (12, 25, 40, 55, 70, 85, 100, 120)], lambda i, j: (.45, .45, .45) if i < 2 else "#FFFFFF", "tint")])
    node("brow", [sweep([(-.62, -.14, 0), (-.25, .06, -.05), (.15, .12, -.05), (.62, .16, .06)], [(.06, .05), (.17, .10), (.16, .10), (.03, .03)], 8, poly(6)).solid("#FFFFFF", "tint", False)])

    # ───────────── the muzzle: a soft box before the eyes, nostrils; the jaw below it, by mood
    M, R = V((0, -.135, -.40)), V((.30, .155, .235))
    def on(x, y, off=0.):
        """front of the muzzle"""
        k = max(.0, 1 - (abs(x) / (R.x + .02)) ** 3 - (abs(y - M.y) / (R.y + .06)) ** 3) ** .4
        return V((x, y, M.z - (R.z + off) * k))
    snout = [dome(M, R, 14, 8, boxy=.22).solid(lambda r, c, p: "#FFFFFF", "tint", True), both(ball((.105, -.055, -.612), (.036, .030, .024), NIGHT, "joint", 8)), both(ball((.105, -.045, -.585), (.062, .050, .045), "#FFFFFF", "tint", 10))]
    lip = -.165

    def jaw(open_, wide, deep=.10):
        """upper teeth, the dark of the mouth, tongue, a cream jaw that hangs `open_` lower"""
        xs = [wide * math.sin(PI / 2 * (i / 6 - 1)) for i in range(13)]
        up = lambda x: lip + .30 * x * x; low = lambda x: up(x) - .012 - open_ * (1 - (x / wide) ** 2) ** .55
        out = [sheet([[on(x, up(x) + (low(x) - up(x)) * k, .012 - .05 * math.sin(PI * k)) for x in xs] for k in (0, .25, .5, .75, 1)], "#4A0818", "own")]
        out += [sheet([[on(x, low(x) + .012 - (deep + .012) * k * (1 - .5 * (x / wide) ** 2), .015 + .03 * math.sin(PI * min(1, k * 1.2))) for x in xs] for k in (0, .15, .45, .75, 1)], CREAM, "paint")]
        out += [sweep([on(x, up(x) + .004, .012) for x in xs[::2]], [(.017, .017)] * 7, 6, poly(6), smooth=0).solid(NIGHT, "joint", True)]
        return out, up, low, xs
    tooth = lambda x, y, h, w: lathe(on(x, y, .012), (0, -1, 0), [(w, 0), (w * .8, h * .4), (0, h)], 6, False).solid("#FFFDF4", "own", True)
    j, up, low, _ = jaw(.055, .27); node("grin", [snout, j, [tooth(x, up(x) + .005, .075, .034) for x in (-.20, -.115, .115, .20)], [tooth(x, up(x), .04, .03) for x in (-.04, .04)]])
    j, up, low, _ = jaw(.25, .255); node("laugh", [snout, j, [tooth(x, up(x) + .005, .085, .036) for x in (-.19, -.105, .105, .19)], ball(on(0, lip - .21, -.02), (.12, .055, .05), "#FF7C93", "own", 12)])
    j, up, low, _ = jaw(.20, .15); node("oh", [snout, j, [tooth(x, up(x) + .005, .055, .03) for x in (-.085, .085)], ball(on(0, lip - .165, -.02), (.07, .04, .04), "#FF7C93", "own", 10)])
    # blowing: lips pressed together in the middle, a hot opening at each corner
    node("blow", [dome((0, -.06, -.43), (.16, .115, .17), 12, 7, boxy=.2).solid("#FFFFFF", "tint", True), both(ball((.055, -.015, -.585), (.022, .02, .02), NIGHT, "joint", 8)), sweep([(-.13, -.125, -.55), (0, -.105, -.60), (.13, -.125, -.55)], [(.02, .022)] * 3, 6, poly(6)).solid(NIGHT, "joint", True),
                  both([lathe((.125, -.115, -.545), (.80, -.06, -.60), [(.030, -.02), (.058, .02), (.062, .06), (.046, .07)], 10, False).solid(WINE, "paint", True), ball((.165, -.118, -.575), (.042, .042, .042), "#FFE27A", "own", 10)])])

    # ───────────── limbs
    seg = lambda rows, col, mat: lathe((0, 0, 0), Y, rows, 8).solid(col, mat, False)
    node("arm", [seg([(.05, -.05), (.082, 0), (.05, .05)], NIGHT, "joint"), seg([(.050, .05), (.080, .12), (.074, .30), (.066, .80), (.05, .93)], "#FFFFFF", "tint"), seg([(.045, .92), (.045, 1.0)], NIGHT, "joint")])
    gl = lambda az, el, r: V((math.cos(el) * math.cos(az) * r, math.sin(el) * r, -math.cos(el) * math.sin(az) * r))
    paw = [ball((1.10, -.02, .10), (.30, .34, .36), "#FFFFFF", "tint", 10)]
    for el, a1 in ((.50, .92), (.03, 1.02), (-.44, .90)):
        p = [gl(-.05 + (a1 + .05) * t, el * (.6 + .4 * t), 1.12 + .08 * math.sin(PI * t)) for t in (0, .4, .7, 1)]
        paw += [sweep(p[:3], [.17, .16, .13], 5, poly(6)).solid("#FFFFFF", "tint", True), sweep(p[2:], [.12, .08, 0], 3, poly(6), smooth=0).solid(CREAM, "paint", True)]
    node("paw", paw)
    node("foot", [ball((0, -.06, .02), (.13, .15, .15), "#FFFFFF", "tint", 10), box((0, -.22, -.05), (.19, .12, .27), "#FFFFFF", .045, (.8, .7), "tint")] + [horn([(x, -.23, -.16), (x * 1.15, -.235, -.25), (x * 1.2, -.27, -.31)], [.040, .033, .006], CREAM, 3, per=3, gap=0, h=.004, bevel=.004, sink=.01) for x in (-.062, 0, .062)])
    path = [(0, 0, 0), (0, -.16, .22), (0, -.20, .52), (0, -.06, .82), (0, .16, 1.0)]
    s = sweep(path, [.15, .125, .10, .07, .045], 9, poly(8), smooth=2)
    node("tail", [s.plates("#FFFFFF", lambda r, c, p: max(0, min(8, r)) , gap=.025, h=.012, bevel=.012, sink=.02, mat="tail", vary=.06), s.grow(-.015).solid(NIGHT, "tail"),
                  turn(plate([(0, -.12), (.15, .05), (0, .30), (-.15, .05)], (0, .16, 1.0), (0, -.55, .83), .05, GOLD, .022, up=(0, .83, .55), mat="tailgold", back=True), X, 0)])
    # ───────────── the stolen piece of the sun; a splinter of his plates
    node("sun", [geode((0, 0, 0), 1, 2).solid("#FFFFFF", "sun", False)])
    node("chip", [box((0, 0, 0), (1, .28, .8), "#FFFFFF", .1, (.7, .6), "tint")])
    S.rig.export(ao=.35, floor=False)


# ════════════════════════════════════════════════ the dead
STONE, PALE, DEEP, DARK, BRONZE, BRONZE2, IRON = "#8C879C", "#A29DB0", "#6A6680", "#2C2836", "#84583A", "#6A452E", "#4A4452"


def heavy():
    S = Set("pod/heavy"); node = S.node
    rng = random.Random(11)

    def wedge(a0, a1, r0, r1, half, col, mat="stone", bev=.05, n=3, off=0.):
        """a curved block of a wheel, axle along x"""
        A = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
        o = [(math.sin(a) * r1, math.cos(a) * r1) for a in reversed(A)] + ([(math.sin(a) * r0, math.cos(a) * r0) for a in A])
        return plate(o, (off - half, 0, 0), X, half * 2, col, bev, mat=mat, back=True)

    def wheel(r, half, blocks, spokes):
        """heavy stone felloes, hoops of dull bronze on both edges, broad spokes, dark holes between them, a square bronze hub"""
        k, out = r, []
        for i in range(blocks):
            g = 1.2 / k; a = 360 / blocks
            out.append(wedge(a * i + g, a * (i + 1) - g, r * .70, r * .985, half * .97, shade(STONE if i % 2 else PALE, rng.uniform(.88, 1.04)), bev=.045 * k))
        for s in (-1, 1):
            q = ring((s * half * .80, 0, 0), X, r * .965, r * .045, half * .34, BRONZE, "bronze", 32, .02 * k); out.append(q)
            out += [bolt((s * half * .80, math.cos(a) * r * 1.008, math.sin(a) * r * 1.008), (0, math.cos(a), math.sin(a)), .045 * k, BRONZE2, "bronze") for a in (2 * PI * (i + .5) / blocks for i in range(blocks))]
            out.append(ring((s * half * .985, 0, 0), X, r * .885, r * .075, half * .06, BRONZE, "bronze", 32, .012 * k))
        out.append(cyl((-half * .55, 0, 0), (half * .55, 0, 0), r * .73, DARK, n=24, mat="stone", smooth=False))
        for i in range(spokes):
            for s in (-1, 1):
                b = box((s * half * .60, r * .44, 0), (half * .50, r * .58, r * .30), shade(STONE, rng.uniform(.86, 1.0)), .04 * k, (1, 1.12), "stone"); out += turn(b, X, 360 / spokes * i)
        for s in (-1, 1):
            out += turn([box((s * half * .80, 0, 0), (half * .52, r * .40, r * .40), BRONZE2, .05 * k, mat="bronze"), box((s * half * 1.04, 0, 0), (half * .16, r * .24, r * .24), BRONZE, .04 * k, mat="bronze")], X, 20)
        return out
    node("wheel", wheel(1.05, .52, 10, 5)); node("giant", wheel(1.62, 1.02, 12, 6))

    def stones(n, sx, sz, y, size, seed):
        """a heap of broken stone"""
        r = random.Random(seed); out = []
        for i in range(n):
            u, w = r.uniform(-1, 1), r.uniform(-1, 1); high = max(0, 1 - .62 * (u * u + w * w)); d = size * r.uniform(.7, 1.25)
            g = dome((0, 0, 0), (d, d * r.uniform(.72, 1), d * r.uniform(.8, 1.1)), 6, 3).deform(lambda p: p * (1 + .28 * noise.noise(p * 3.1 + V((i * 3.7, 0, seed)))))
            b = Part(g.v, g.f, shade(PALE if r.random() > .5 else STONE, r.uniform(.80, 1.12)), "rubble", orient=False)
            out += move(turn(turn([b], X, r.uniform(0, 180)), Y, r.uniform(0, 360)), (u * sx, y + high * size * 2.1 + r.uniform(-.05, .05), w * sz))
        return out

    # ───────────── mine wagon: a tub of bronze plate, wider above, ribs, no paired round things in front; heaped with rubble
    W, D, H = .74, .86, .98
    tub = [box((0, .32 + H / 2, 0), (W * 1.55, H, D * 1.6), BRONZE2, .05, (1.24, 1.16), "bronze")]
    rim = .32 + H
    tub += [box((0, rim + .02, s * D * .93), (W * 2.02, .16, .13), BRONZE, .035, mat="bronze") for s in (-1, 1)] + [box((s * W * .965, rim + .02, 0), (.13, .16, D * 1.98), BRONZE, .035, mat="bronze") for s in (-1, 1)]
    for s in (-1, 1):
        for x in (-.44, 0, .44):
            tub.append(turn([box((x, .32 + H * .5, 0), (.115, H * .98, .07), BRONZE, .025, mat="bronze")], X, 0) and move([box((x * 1.12, .32 + H * .5, 0), (.115, H * .98, .08), BRONZE, .025, mat="bronze", rot=(X, s * 7.5))], (0, 0, s * D * .872))[0])
        tub.append(box((0, .40, s * D * .86), (W * 1.62, .15, .10), IRON, .03, mat="iron"))
        for z in (-.45, .05, .5):
            tub += move([box((0, .32 + H * .5, z), (.08, H * .98, .12), BRONZE, .025, mat="bronze", rot=(Z, -s * 9))], (s * W * .872, 0, 0))
    tub += [box((0, .30, 0), (W * 1.3, .16, D * 1.7), IRON, .04, mat="iron"), box((0, .30, -D * 1.0), (.62, .15, .20), IRON, .04, mat="iron")]
    node("trolley", tub + stones(26, W * .74, D * .74, rim + .02, .30, 5) + [box((0, rim - .05, 0), (W * 1.7, .2, D * 1.7), DARK, .04, mat="rubble")])
    node("truck", [cyl((-.66, 0, 0), (.66, 0, 0), .06, IRON, n=8, mat="iron")] + [q for s in (-1, 1) for q in (cyl((s * .56, 0, 0), (s * .72, 0, 0), .27, IRON, n=14, bevel=.03, mat="iron", smooth=False), ring((s * .575, 0, 0), X, .24, .08, .05, BRONZE2, "bronze", 14, .012), box((s * .74, 0, 0), (.05, .40, .09), BRONZE2, .015, mat="bronze"))])

    # ───────────── the column: sixteen flutes, three drums with joints, a square head with a bronze band, the other end broken
    def drum(x0, x1, r0, r1, col, rough=0):
        n = 16; rows = []
        def loop(x, r, k=0):
            out = []
            for i in range(n * 4):
                a = 2 * PI * i / (n * 4); f = (0, .055, .075, .055)[i % 4]; rr = r * (1 - f * (1.35 if not k else k))
                out.append(V((x + (rough * (noise.noise(V((math.cos(a) * 2.2, math.sin(a) * 2.2, 4.1))) * 1.5 + .12 * math.sin(a * 3)) if k == 9 else 0), math.cos(a) * rr if k != 9 else math.cos(a) * r * (1 - f * 1.35), math.sin(a) * rr if k != 9 else math.sin(a) * r * (1 - f * 1.35))))
            return out
        rows = [loop(x0 + .001, r0 * .95), loop(x0 + .03, r0), loop((x0 + x1) / 2, (r0 + r1) / 2), loop(x1 - .03, r1), loop(x1 - .001, r1 * .95)] if not rough else [loop(x0 + .001, r0 * .95), loop(x0 + .03, r0), loop((x0 + x1) / 2, (r0 + r1) / 2), loop(x1, r1, 9)]
        s = loft(rows); p = s.solid(lambda r, c, q: shade(col, .72 if c % 4 in (1, 2) and 0 <= r else 1.) if r in (0, 1, 2, 3) else shade(DEEP, .9), "stone")
        p.fk = [EDGE if (c[0] == 0 or (c[0] == 3 and not rough)) else TOP for c in s.cell]; return p
    L = 2.95
    node("column", [drum(-L, -1.15, .325, .335, PALE), drum(-1.12, .75, .335, .33, STONE), drum(.78, 2.32, .33, .32, PALE), ring((2.40, 0, 0), X, .28, .10, .14, BRONZE, "bronze", 20, .03),
                    cyl((2.45, 0, 0), (2.68, 0, 0), .34, STONE, .43, 16, .03, "stone", False), box((2.80, 0, 0), (.26, .90, .90), PALE, .05, mat="stone"), ring((-2.55, 0, 0), X, .315, .04, .12, BRONZE, "bronze", 20, .015), drum(-3.05, -2.9, .33, .33, STONE)])

    # ───────────── the girder: a heavy I of dull bronze, stiffeners, rivets; a stone in each end; two chains to the sky
    G, h = 3.05, .56
    g = [box((0, .06, 0), (G * 2, .12, .52), BRONZE, .025, mat="bronze"), box((0, h - .06, 0), (G * 2, .12, .52), BRONZE, .025, mat="bronze"), box((0, h / 2, 0), (G * 2 - .04, h - .2, .16), BRONZE2, .01, mat="bronze")]
    g += [box((x, h / 2, s * .16), (.10, h - .22, .18), BRONZE, .02, mat="bronze") for x in (-2.35, -1.55, -.775, 0, .775, 1.55, 2.35) for s in (-1, 1)]
    g += [bolt((x, .06, -.26), -Z, .034, BRONZE2, "bronze") for x in [-2.9 + .4833 * i for i in range(13)]] + [bolt((x, h - .06, -.26), -Z, .034, BRONZE2, "bronze") for x in [-2.9 + .4833 * i for i in range(13)]]
    g += [box((s * (G - .04), h / 2, 0), (.34, h + .10, .62), STONE, .05, mat="stone") for s in (-1, 1)]
    for s in (-1, 1):
        x = s * 2.0; g += [box((x, h / 2, 0), (.24, h + .10, .64), IRON, .035, mat="iron"), box((x, h + .12, 0), (.16, .20, .16), IRON, .03, mat="iron")]
        for i in range(38):
            y = h + .30 + i * .275; o = [V((math.cos(a) * .085, math.sin(a) * .175, 0)) for a in (2 * PI * j / 8 for j in range(8))]
            l = [sweep([p + V((0, 0, 0)) for p in o] + [o[0]], [.036, .036], 8, poly(4), smooth=0, up=Z, caps=False).solid(IRON, "iron", False)]
            g += move(turn(l, Y, 90 * (i % 2) + 20), (x, y, 0))
    node("girder", g)
    S.rig.export(ao=.55, floor=False)


if WHAT != "heavy": living()
if WHAT != "cast": heavy()
