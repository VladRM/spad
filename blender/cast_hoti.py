"""The living thieves of the new road: ladybird, moth, cricket, bumble fly and spider (src/drum-nou/art/thief-kin.ts) -> public/models/joc/drum/cast-hoti.glb
    /opt/homebrew/bin/blender -b -P blender/cast_hoti.py
Axes of the game, and here they look to -z (to the hero). A head is a ball of radius .5 round the origin; the light hangs at (0, -.66, -.36).
Nodes: ladybird moth cricket bumble spider (head and trunk); shell, wing, sail (right one, root in the origin; the left is its mirror image); eye (radius 1, painted by the shader), lid (half shell for it), brow;
grin laugh oh (mouths, lie on the head); rod (a bone along +y, ends at y = 1; what is above .5 is moved to its true length); hand (right one, round a light in the origin); lamp; cable; drop.
The names of the materials are the kinds of the shader (thief-enamel.ts); "gloss" = the gold tip of a feeler, its colour is the height of its middle."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

for n in ("own", "lamp", "cloth", "feeler", "scarf", "wing", "eye", "trunk", "silk", "dew", "fur"):
    material(n)
RED, DEEP, WINE, NIGHT = "#EE2433", "#B8142B", "#6A1026", "#26101C"
FACE, ORANGE, CREAM, ROSE, GOLD = "#FF6F50", "#FF6A2E", "#FFE9D2", "#FF8FA0", "#F0A63C"
rig, G = Rig("drum/cast-hoti"), {}


def node(name, parts):
    G[name] = o = V((len(G) * 12.0, 12, 0))
    rig.node(name, o, move(flat(parts), o))


def sheet(rows, col, mat="paint", closed=False):
    """rows of points, all of one length -> a smooth surface; col(i, j) or one colour"""
    n, v = len(rows[0]), [p for r in rows for p in r]
    f, c = [], []
    for i in range(len(rows) - 1):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n
            f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
            c.append(rgb(col(i, j) if callable(col) else col))
    return Part(v, f, c, mat, None, True)


def orb(c, r, rows, seams=(), peak=lambda a: 0, mat="paint", n=30, after=None, deep=.05):
    """Ball with its pole to the hero. rows: (degrees from the pole, height, colour up to the next row, how much of `peak` it takes).
    seams: azimuths (0 = up) with a panel gap, on the rows that take a colour with '|' in front."""
    r = V(r if hasattr(r, "__len__") else (r, r, r))
    az = sorted(set([round(360 * i / n, 3) for i in range(n) if all(abs((360 * i / n - s + 180) % 360 - 180) > 4.5 for s in seams)] + [(s + d) % 360 for s in seams for d in (-3.4, -1.2, 1.2, 3.4)]))
    gap = lambda a: any(abs((a - s + 180) % 360 - 180) < 2 for s in seams)
    P, plain = [], [q[2].lstrip("|") for q in rows]
    for th, h, col, w in rows:
        row = []
        for a in az:
            t, b = math.radians(max(.2, th + w * peak((a + 180) % 360 - 180))), math.radians(a)
            k = 1 + h - (deep if gap(a) and col[0] == "|" else 0)
            p = V((math.sin(t) * math.sin(b), math.sin(t) * math.cos(b), -math.cos(t))) * k
            row.append(V(c) + V((p.x * r.x, p.y * r.y, p.z * r.z)))
        P.append(row)
    s = sheet(P, lambda i, j: WINE if rows[i][2][0] == "|" and gap(az[j]) and gap(az[(j + 1) % len(az)]) else plain[i], mat, True)
    return s.map(after) if after else s


def head(cowl=RED, face=FACE, dark=WINE, seams=(0,), after=None, edge=72, dip=30, hood=.03):
    """The face in a cowl that comes down between the eyes; a deep gap round the face"""
    peak = lambda a: -dip * math.exp(-(a / 15) ** 2) + 9 * math.exp(-((abs(a) - 48) / 26) ** 2) - 6 * math.exp(-((abs(a) - 180) / 40) ** 2)
    return orb((0, 0, 0), .5, [(0, 0, face, 0), (18, 0, face, 0), (36, 0, face, .3), (50, 0, face, .7), (edge - 3, 0, face, 1), (edge, -.02, WINE, 1), (edge + 1.6, -.015, cowl, 1), (edge + 2.6, hood, cowl, 1), (edge + 7, hood + .025, "|" + cowl, 1),
                               (90, hood + .02, "|" + cowl, .5), (108, hood + .01, "|" + cowl, 0), (111, -.02, NIGHT, 0), (113, -.02, NIGHT, 0), (116, .01, dark, 0), (140, 0, dark, 0), (180, 0, dark, 0)], seams, peak, after=after)


def barrel(rows, z=.2, mat="trunk", n=18):
    """The trunk from top to bottom: (y, half width, half depth, z more, colour of the band down to the next one)"""
    return sheet([[V((w * math.sin(2 * PI * j / n), y, z + dz + d * math.cos(2 * PI * j / n))) for j in range(n)] for y, w, d, dz, _ in rows], lambda i, j: rows[i][4], mat, True)


def rings(cy, ry, rx, rz, cols, z=.2, lean=0, gap=.05):
    """An egg of rings with gaps between them"""
    rows, n = [], len(cols)
    for i, c in enumerate(cols):
        a, b = math.cos(PI * i / n), math.cos(PI * (i + 1) / n)
        for t, k in ((0, .93), (.12, 1), (.5, 1.01), (.88, 1), (1, .93)):
            y = a + (b - a) * t
            q = math.sqrt(max(.004, 1 - y * y)) * k
            rows.append((cy + ry * y, rx * q, rz * q, lean * (1 - y) * .5, c if .05 < t + .1 < 1 else NIGHT))
    return barrel(rows, z)


def tuft(p, d, r, h, col, n=6, mat="fur"):
    return lathe(p, d, [(r * .8, 0), (r, h * .35), (r * .55, h * .75), (0, h)], n, False).solid(col, mat, True)


def on(x, y, off=0, r=.5):
    """point on the face"""
    k = 1 + off / r
    return V((x * k, y * k, -math.sqrt(max(.01, r * r - x * x - y * y)) * k))


# ================================================================ the ladybird: hood, gold bobbles; the dome is the node shell
gold_feeler = lambda s, a, b, c, tip=.07: [tube([a, b, c], .026, WINE, "feeler", 7, 9), ball(c, tip, (c[1], c[1], c[1]), "gloss", 12)]
node("ladybird", [head(), both(gold_feeler(1, (.13, .46, -.10), (.20, .70, -.16), (.42, .86, -.26))),
                  rings(-.56, .30, .25, .22, (WINE, RED, WINE, RED, WINE)), both([ball((.505, .02, -.02), (.05, .11, .11), GOLD, "metal", 12)])])

# ================================================================ the moth: cream fluff, feathers of fire for feelers
def feather():
    path = curve([(.12, .44, -.10), (.20, .72, -.16), (.46, .98, -.16)], 12)
    out = [sweep(path, [.024, .02, .012], 10, poly(5)).solid(WINE, "feeler", True)]
    for i in range(3, 12):
        t = (path[min(11, i + 1)] - path[i - 1]).normalized()
        q = V((-t.y, t.x, 0)).normalized()
        l = .13 * math.sin(PI * (i - 1.2) / 11.5) + .02
        out += [sweep([path[i], path[i] + (q * k + t * .7).normalized() * l], [(.034, .012), (.024, .010), 0], 2, poly(5), smooth=0).solid(ORANGE, "feeler", True) for k in (-1, 1)]
    return out


node("moth", [head(DEEP, FACE, WINE, seams=(-28, 28)), both(feather()), rings(-.56, .34, .25, .23, (CREAM, DEEP, ROSE, DEEP, ROSE, DEEP)),
              [tuft(V((math.sin(a) * .40, math.cos(a) * .42, .13 + .07 * (i % 2))), V((math.sin(a), math.cos(a), .10 + .5 * (i % 2))), .105, .24, CREAM if i % 2 else "#FFD3C0") for i in range(22) for a in [2 * PI * i / 22]]])

# ================================================================ the cricket: a long narrow head, whips for feelers, a small scarf
def lanky(p):
    k = min(1, max(0, (.12 - p.y) / .6))
    return V((p.x * (.93 - .24 * k * k), p.y * 1.13 + .02, p.z))


node("cricket", [head("#F0402A", "#FF7A48", DEEP, seams=(-24, 24), after=lanky, dip=34), both([tube([(.10, .52, -.08), (.16, .84, -.12), (.40, 1.10, .02), (.78, 1.16, .22)], .02, DEEP, "feeler", 6, 14), ball((.10, .52, -.08), .045, GOLD, "metal", 8)]),
                 rings(-.74, .40, .155, .15, (ORANGE, DEEP, ORANGE, DEEP, ORANGE, DEEP, ORANGE), z=.16, lean=.30),
                 ring((0, -.47, .06), Y, .19, .085, .13, "#8E0F2E", "scarf", 18, .03), ball((-.17, -.47, -.10), (.075, .065, .06), "#8E0F2E", "scarf", 10),
                 [sheet([[V((-.17 - .62 * t, -.45 + .10 * math.sin(t * 5 + k) - .10 * t + w * (.055 + .05 * t), .02 + .30 * t + z)) for w in (-1, -.5, 0, .5, 1)] for t in (i / 8 for i in range(9))], lambda i, j: ORANGE if i == 6 else "#A81232", "scarf") for k, z in ((0, 0), (1.1, .06))]])

# ================================================================ the bumble fly: a small head on a big striped barrel
chub = lambda p: V((p.x * 1.05, p.y * .94, p.z))
node("bumble", [head("#FF4A3A", "#FF7756", WINE, seams=(0,), after=chub, dip=22), both(gold_feeler(1, (.12, .45, -.12), (.15, .58, -.20), (.24, .64, -.30), .058)),
                rings(-.60, .44, .45, .40, ("#FF4A3A", CREAM, "#FF4A3A", WINE, "#FF4A3A"), z=.30), [tuft(V((math.sin(a) * .34, -.33 + .05 * math.cos(a), .22 + .20 * math.cos(a))), V((math.sin(a), .1, .7 * math.cos(a))), .09, .17, CREAM) for i in range(16) for a in [2 * PI * i / 16]],
                lathe((0, -1.0, .34), (0, -1, .15), [(.06, 0), (.05, .05), (0, .18)], 8, False).solid(GOLD, "trunk", True)])

# ================================================================ the spider: sack with hot hoops, two fangs
hoop = lambda x: [V((x, .24 + .66 * math.sqrt(1 - (x / .72) ** 2) * math.sin(a), .42 - .62 * math.sqrt(1 - (x / .72) ** 2) * math.cos(a))) for a in (math.radians(q) for q in range(18, 166, 12))]
node("spider", [head(RED, "#FF6C50", DEEP, seams=(-32, 32), dip=20), orb((0, .24, .42), (.66, .62, .58), [(0, 0, DEEP, 0), (40, 0, DEEP, 0), (62, 0, DEEP, 0), (86, 0, DEEP, 0), (88, -.03, NIGHT, 0), (91, -.03, NIGHT, 0), (93, 0, WINE, 0), (135, 0, WINE, 0), (180, 0, WINE, 0)]),
                [sweep(hoop(x), [(.050, .042)], 13, [(-1, -1), (1, -1), (1, .5), (.6, 1), (-.6, 1), (-1, .5)], up=X, smooth=0).solid(ORANGE, "paint", True) for x in (-.33, 0, .33)],
                both([lathe(on(.20, -.36, -.01), (0, -1, -.25), [(.038, 0), (.032, .06), (0, .15)], 8, False).solid(CREAM, "own", True)]), both([ball((.40, -.24, -.10), .085, GOLD, "metal", 10)])])

# ================================================================ wings
ER = V((.76, .74, .60))
dome_at = lambda la, lo, k=1.0: V((math.cos(la) * math.sin(lo) * ER.x, math.sin(la) * ER.y, math.cos(la) * math.cos(lo) * ER.z)) * k   # la: up, lo: 0 = to the back .. 90 = to the side
HINGE = V((.04, .60, .16))
MID_ = V((0, .06, .14))


def shell():
    lo, la = [math.radians(q) for q in (1.5, 4, 14, 28, 42, 56, 70, 84, 98, 112, 118, 120)], [math.radians(q) for q in (-52, -50, -38, -24, -10, 4, 18, 32, 46, 60, 74, 86)]
    k = lambda i, j: .965 if i in (0, len(la) - 1) or j in (0, len(lo) - 1) else 1
    out = [sheet([[dome_at(a, b, k(i, j)) for j, b in enumerate(lo)] for i, a in enumerate(la)], lambda i, j: WINE if j >= len(lo) - 3 or i == 0 or j == 0 else RED), sheet([[dome_at(a, b, .955) for b in lo] for a in la], WINE).map(lambda p: p, True)]
    for a, b, r in ((28, 100, .15), (-12, 96, .13), (60, 66, .13), (12, 58, .15), (-22, 50, .13), (38, 26, .15), (-6, 18, .13)):
        n = dome_at(math.radians(a), math.radians(b))
        d = V((n.x / ER.x ** 2, n.y / ER.y ** 2, n.z / ER.z ** 2)).normalized()
        x, y, z = frame(d)
        def pr(p):
            q = V((p.x / ER.x, p.y / ER.y, p.z / ER.z)).normalized()
            return V((q.x * ER.x, q.y * ER.y, q.z * ER.z))
        out.append(sheet([[pr(n + (x * math.cos(t) + y * math.sin(t)) * r * s) * h for t in (2 * PI * j / 16 for j in range(16))] for s, h in ((.02, 1.022), (.6, 1.021), (.93, 1.016), (1, .99))], NIGHT, "paint", True))
    return move(out, MID_ - HINGE)


node("shell", shell())


def blade(l, w, up):
    """a clear wing: drop shaped, with veins"""
    out = [V((l * (t - .06 * math.sin(PI * t)), up * t * t + s * w * math.sin(PI * min(1, t ** .75 * .97 + .02)) ** .8, .05 * t)) for t, s in [(i / 12, 1) for i in range(13)]]
    low = [V((p.x, 2 * up * (i / 12) ** 2 - p.y, p.z)) for i, p in enumerate(out)]
    rows = [[a.lerp(b, k) + V((0, 0, .03 * math.sin(PI * k))) for a, b in zip(out, low)] for k in (0, .06, .3, .5, .7, .94, 1)]
    vein = lambda k: sweep([rows[3][0].lerp(rows[3][0], 0)] + [out[i].lerp(low[i], k) + V((0, 0, .03)) for i in (3, 6, 9, 11)], [.013, .008], 8, poly(4)).solid(ROSE, "wing", True)
    return [sheet(rows, lambda i, j: ROSE if i in (0, 5) or j == 11 else "#FFF1F4", "wing"), [vein(k) for k in (.25, .5, .75)]]


node("wing", [blade(.82, .20, .20), turn(scale(blade(.82, .17, .05), .68), Z, -34)])


def lobe(a0, a1, size, bays, eye, z=0):
    """a scalloped sail in the xy plane"""
    m, S = 6, [0, .16, .34, .52, .58, .62, .72, .82, .92, .96, 1]
    A = [i / (bays * m) for i in range(bays * m + 1)]
    R = lambda t: size * (.70 + .34 * math.sin(PI * (t * .80 + .16))) * (.90 + .10 * abs(math.sin(PI * t * bays)) ** .6)
    pt = lambda t, s: V((math.cos(math.radians(a0 + (a1 - a0) * t)) * R(t) * s, math.sin(math.radians(a0 + (a1 - a0) * t)) * R(t) * s, z + .10 * s * s))
    def col(i, j):
        s, bay = S[i], j % m
        if s >= .92: return DEEP
        if s >= .58:
            return CREAM
        return "#F23A44"
    out = [sheet([[pt(t, s) for t in A] for s in S], col, "cloth"), tube([pt(t, 1) for t in A], .016, WINE, "cloth", 5, bays * 6)]
    c, r = pt(.5, .36), eye * size
    for k, (q, colr) in enumerate(((1, CREAM), (.66, WINE), (.34, ROSE))):
        out += [sheet([[c + V((math.cos(b) * r * q * s, math.sin(b) * r * q * s, sg * (.022 + .006 * k) + .07 * r / size * q * s * math.cos(b - math.radians((a0 + a1) / 2)))) for b in (2 * PI * j / 14 for j in range(14))] for s in (.03, 1)], colr, "cloth", True) for sg in (-1, 1)]
    return out


node("sail", [lobe(-4, 72, .98, 5, .17), lobe(-66, 2, .70, 4, .15, .03)])

# ================================================================ the face
EYE_ROWS = [[V((math.sin(t) * math.sin(a), math.sin(t) * math.cos(a), -math.cos(t))) for a in (2 * PI * j / 24 for j in range(24))] for t in (math.radians(q) for q in (.5, 15, 30, 45, 60, 75, 90, 110))]
node("eye", [sheet(EYE_ROWS, "#FFFFFF", "eye", True)])
lid = lambda r, la: [V((math.cos(la) * math.sin(b) * r, math.sin(la) * r, -math.cos(la) * math.cos(b) * r)) for b in (math.radians(q) for q in range(-110, 111, 11))]
node("lid", [sheet([lid(1.02, 0), lid(1.12, 0), lid(1.17, .05), lid(1.17, .14)] + [lid(1.13, math.radians(q)) for q in (12, 25, 40, 55, 70, 85, 100, 120)], lambda i, j: (.5, .5, .5) if i < 2 else "#FFFFFF")])
node("brow", [sweep([(-.5, -.10, 0), (-.2, .06, -.03), (.15, .09, -.03), (.5, 0, .04)], [(.05, .05), (.13, .085), (.12, .08), (.05, .04)], 10, poly(8)).solid(NIGHT, "joint", True)])


def mouth(w, top, low, teeth, lip=.02, tongue=None):
    """top(x), low(x): its edges; teeth: (row from, row to, how many), shares of the height"""
    N, xs = 14, None
    xs = [w * math.sin(PI / 2 * (i / N * 2 - 1)) for i in range(N + 1)]
    e = lambda x, k, off: on(x, top(x) + (low(x) - top(x)) * k, off)
    out = [sheet([[e(x, k, .012) for x in xs] for k in (0, .25, .5, .75, 1)], "#3A0714", "own")]
    rim = [e(x, 0, .012) for x in xs] + [e(x, 1, .012) for x in xs[::-1][1:-1]]
    out.append(sheet([[p + (p.normalized() * math.sin(b) + (p - c).normalized() * math.cos(b)) * lip for p in rim] for c in [sum(rim, V((0, 0, 0))) / len(rim)] for b in (2 * PI * i / 7 for i in range(8))], WINE, "joint", True))
    for a, b, n in teeth:
        ww = w * .95
        for i in range(n):
            x0, x1 = -ww + 2 * ww * i / n, -ww + 2 * ww * (i + 1) / n
            g = [-1, -.8, 0, .8, 1]
            out.append(sheet([[e((x0 + x1) / 2 + u * (x1 - x0) * .47, a + (b - a) * (v * .485 + .5), .014 + .024 * (1 - u ** 4) ** .5 * (1 - v ** 4) ** .5) for u in g] for v in g], "#FFFBF0", "own"))
    if tongue:
        out.append(ball(on(0, tongue[0], -.012), (tongue[1], tongue[2], .035), "#FF6F86", "own", 14))
    return out


arch = lambda x, w, p=.55: max(0, 1 - (x / w) ** 2) ** p
node("grin", mouth(.32, lambda x: -.185 + 1.25 * x * x + .035 * arch(x, .32), lambda x: -.185 + 1.25 * x * x - .125 * arch(x, .32), [(.04, .82, 6)]))
node("laugh", mouth(.31, lambda x: -.10 + .5 * x * x + .02 * arch(x, .31), lambda x: -.10 + .5 * x * x - .285 * arch(x, .31), [(.03, .36, 6)], tongue=(-.325, .125, .055)))
node("oh", mouth(.17, lambda x: -.175 - .9 * x * x + .035 * arch(x, .17), lambda x: -.175 - .9 * x * x - .185 * arch(x, .17, .4), [(.05, .30, 4)], tongue=(-.325, .075, .04)))

# ================================================================ bones, hands, the light
seg = lambda rows, col, mat: lathe((0, 0, 0), Y, rows, 12).solid(col, mat, True)
node("rod", [seg([(.036, -.05), (.060, -.035), (.069, 0), (.060, .035), (.036, .05)], GOLD, "metal"), seg([(.038, .04), (.038, .09)], NIGHT, "joint"), seg([(.045, .075), (.058, .085), (.063, .12), (.061, .27), (.050, .28), (.050, .295), (.059, .305), (.050, .82), (.046, .92), (.036, .935)], "#FFFFFF", "paint"),
             seg([(.034, .92), (.034, 1.0)], NIGHT, "joint")])
gl = lambda az, el, r: V((math.cos(el) * math.cos(az) * r, math.sin(el) * r, -math.cos(el) * math.sin(az) * r))
hand = [ball((.262, -.05, .02), (.07, .085, .085), NIGHT, "joint", 12), ball((.292, -.05, .02), (.055, .07, .07), RED, "paint", 12), ball((.33, -.03, .04), .045, GOLD, "metal", 10)]
for el, a1, r in ((.42, 1.10, .036), (.02, 1.22, .040), (-.42, 1.05, .036)):
    p = [gl(.05 + (a1 - .05) * t, el * (.55 + .45 * t), .246 + .022 * math.sin(PI * t)) for t in (0, .33, .66, 1)]
    hand += [sweep(p[:3], [r * .9, r * 1.12, r], 6, poly(8)).solid(RED, "paint", True), ball(p[2], r * .95, NIGHT, "joint", 8), sweep(p[2:], [r * .95, r * .6, 0], 4, poly(8), smooth=0).solid(WINE, "joint", True)]
p = [gl(-.2 - .9 * t, -.35 - .4 * t, .25) for t in (0, .5, 1)]
node("hand", [hand, sweep(p, [.036, .034, .018], 6, poly(7)).solid(RED, "paint", True)])
node("lamp", [ball((0, 0, 0), .21, "#FFFFFF", "lamp", 24), lathe((0, 0, 0), Y, [(.085, .185), (.10, .195), (.10, .225), (.07, .235), (.07, .26), (.045, .275), (0, .28)], 14, False).solid(GOLD, "metal", True)])
node("cable", [lathe((0, 0, 0), Y, [(1, 0), (1, 1)], 6, False).solid("#FFFFFF", "silk", True)])
node("drop", [lathe((0, 0, 0), Y, [(0, 1.7), (.22, 1.2), (.62, .6), (.95, .1), (1, -.2), (.8, -.65), (.45, -.92), (0, -1)], 10, False).solid("#FFFFFF", "dew", True)])
rig.export(ao=.35, floor=False)
