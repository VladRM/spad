"""The baby dragons and the heavy things of the road to the dragon (src/pod/art/things*.ts, src/pod/art/cast) -> public/models/joc/pod/{cast,heavy}.glb
    /opt/homebrew/bin/blender -b -P blender/pod_cast.py [-- cast|heavy]
Axes of the game; here everybody looks to -z (to the hero).
cast: a head is about a ball of radius .5 round the origin. Nodes: pup0 pup1 puff (head and trunk), wing0 wing1 (right one, root in the origin; the left is its mirror image), eye (radius 1, painted by the shader), lid, brow,
      grin laugh oh blow (muzzle with its jaw), arm (a bone along +y, ends at y = 1; what is above .5 is moved to its true length), paw (right one, round a ball of radius 1 in the origin), foot (hangs from the origin), tail (from the origin to +z), sun, chip.
heavy: true size. dish (stands on its foot, axis y), gear giant (axle along x, middle in the origin), spire (along x), arm (hinge in the origin, along +x), planet cog (radius 1, middle in the origin), post (on the ground).
The names of the materials are the kinds of the shaders (things-coat.ts, cast/heavy-mat.ts)."""
import builtins, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_open = builtins.open          # kit.py reads a file that has moved
builtins.open = lambda f, *a, **k: _open(str(f).replace("src/joc/view/frame.ts", "src/comun/frame.ts") if "frame.ts" in str(f) else f, *a, **k)
from kit import *
builtins.open = _open

for n in ("own", "sun", "eye", "skin", "tail", "tailgold", "tint", "stone", "bronze", "gold", "iron", "ball"):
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
    node("pup0", [shell((0, .04, .03), (.54, .50, .46), 18, 9, CRIM, lambda r, c, p: (0 if r > 5 else 1 if r > 2 else 2, (c + (0 if r > 5 else 1)) // 6 % 3), skull, gap=.018),
                  # three plates of the crest run over his head
                  [turn([box((0, .56, .02), (.13, .10, .20), "#E8506A" if i % 2 else CRIM, .035, (.55, .7))], X, a, (0, .04, .03)) for i, a in enumerate((-22, 14, 50, 84))],
                  diamond(.40, -.36, .95, 26), both(horned([(.22, .44, .02), (.34, .70, .06), (.33, .95, .00)], [.095, .075, .012])),
                  both([horned([(.47, .10, .02), (.66, .16, .12), (.76, .28, .20)], [.07, .05, .008], seg=4), horned([(.46, -.10, .02), (.60, -.10, .12), (.68, -.04, .20)], [.055, .04, .008], seg=3)]),
                  # trunk: crimson back, a cream belly of three bands
                  shell((0, -.70, .18), (.42, .42, .37), 18, 10, lambda k: (CREAM if k[0] % 2 else CREAM2) if k[1] == "b" else CRIM, lambda r, c, p: (r // 2, "b") if p.z < .12 and abs(p.x) < .31 else (r // 4, "l" if p.x < 0 else "r"), gap=.018),
                  ring((0, -.42, .10), (0, 1, -.12), .27, .055, .07, GOLD, "metal", 18, .015),
                  ])
    # ───────────── violet and teal, slim, all ears
    slim = lambda p: V((p.x * (.88 + .10 * p.y), p.y * 1.08, p.z))

    def ear():
        o = [(0, -.10), (.16, -.02), (.21, .22), (.15, .52), (0, .84), (-.13, .50), (-.17, .20), (-.12, 0)]
        q = [(x * .62, .04 + y * .80) for x, y in o]
        e = [plate(o, (0, 0, 0), -Z, .07, VIO, .03, back=True), plate(q, (0, 0, -.07), -Z, .012, "#FF9FC4", .008, mat="own")]
        return move(turn(turn(e, Y, 14), Z, -38), (.33, .28, .06))
    node("pup1", [shell((0, .04, .03), (.50, .50, .44), 18, 9, VIO, lambda r, c, p: (0 if r > 5 else 1 if r > 2 else 2, (c + (0 if r > 5 else 1)) // 6 % 3), slim, core=VIOD, gap=.018), both(ear()), diamond(.42, -.33, .8, 26),
                  both(horned([(.12, .52, .0), (.15, .72, .06), (.10, .88, .16)], [.055, .042, .008], seg=4)), both([horned([(.44, -.06, .02), (.58, -.10, .12), (.66, -.06, .22)], [.055, .04, .008], TEAL, seg=3)]),
                  shell((0, -.78, .16), (.32, .48, .29), 18, 10, lambda k: (MINT if k[0] % 2 else MINT2) if k[1] == "b" else VIO, lambda r, c, p: (r // 2, "b") if p.z < .10 and abs(p.x) < .235 else (r // 4, "l" if p.x < 0 else "r"), core=VIOD, gap=.018), ring((0, -.44, .09), (0, 1, -.12), .215, .05, .06, GOLD, "metal", 18, .013)])
    # ───────────── the fat one: a ball that is nearly bursting, its plates far apart, cream skin between them
    node("puff", [shell((0, -.02, .04), (.545, .52, .50), 16, 9, lambda k: (CREAM if k[0] % 2 else CREAM2) if k[1] == "b" else CRIM, lambda r, c, p: (r, "b") if p.z < -.02 and p.y < -.05 and abs(p.x) < .34 else (r // 3, (c + (r // 3) % 2 * 2) // 4 % 4), core="#FF9A62", gap=.045, h=.028),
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
SLATE, SLATE2, DARK, BRONZE, BRONZE2, IRON, GOLD_, COPPER_ = "#2B2949", "#45426A", "#15131F", "#332F50", "#211E36", "#2A2842", "#F6A733", "#B4603A"   # bodies nearly black, warm gold only where it makes the outline
UMBER, UMBER2, SUNNY, ASHLAR, ASHLAR2, BRASS, BRASS2, SHINE = "#33203A", "#1E1428", "#FFC250", "#C4AF9E", "#A08890", "#D08A3C", "#7A4326", "#FFE092"   # the wheel: nearly black body, lighter gold (brown sank into the golden road); the spire: stone clearly lighter than the road


def heavy():
    """things of the sun city that have broken loose: dead, metal and dark stone, each with one strong outline"""
    S = Set("pod/heavy"); node = S.node
    rng = random.Random(11)

    def cone(rows, col, mat, smooth=False):
        return loft(rows).solid(col, mat, smooth)

    # ───────────── the dish: stands on its foot (origin), axis y; twelve panels with dark seams, one of them torn: so one sees it spin
    prof = [(.15, .52), (.50, .66), (.84, .96), (.97, 1.20), (1.04, 1.28), (1.03, 1.44), (.90, 1.45), (.87, 1.27), (.735, 1.06), (.715, 1.04), (.45, .85), (.43, .84), (.20, .77), (0, .76)]
    cuts, rows = (0, .05, .36, .68), []
    prof = [(r, h + .22) for r, h in prof]
    for r, h in prof:
        rows.append([V((0, h, 0))] if r == 0 else [V((math.sin(a) * r * k, h, -math.cos(a) * r * k)) for sec in range(12) for c in cuts for a in (2 * PI * (sec + c) / 12,) for k in ((.84 if sec == 4 and r > .85 else 1),)])
    def pane(r, c, q):
        if c < 0 or r < 0: return DARK
        sec, seam = c // 4, c % 4 == 0
        if r < 3: return shade(BRONZE2, .55 if seam else (.95 if sec % 2 else 1.25))
        if r < 6: return shade(GOLD_, .62 if sec == 4 else 1.)
        if seam or r in (8, 10): return BRONZE2
        return shade(COPPER_ if sec == 4 else GOLD_, (1.02 if (sec + r // 2) % 2 else .86) * (.80 + .20 * min(1, (r - 6) / 5)))
    def bowl(r, c, q):
        """the bright face: pale at the rim, amber in the middle, dark seams"""
        r += 7
        if c < 0 or c % 4 == 0 or r in (8, 10): return UMBER
        t = min(1, max(0, (12 - r) / 5)); a, b = ("#C9562C", "#E8803A") if c // 4 == 4 else ("#FF9A2C", "#FFDF86")
        return shade(b if t > .5 else "#FFC052" if t > .15 else a, 1.0 if (c // 4) % 2 else .88)
    face = loft(rows[7:], False).solid(bowl, "glow", True); face.f = [tuple(reversed(q)) for q in face.f]          # an open shell: it was turned to the outside
    dish = [loft(rows[:8], False).solid(pane, "gold", True), face, cyl((0, .94, 0), (0, 1.15, 0), .19, GOLD_, .165, 20, .03, "gold"), cyl((0, 1.15, 0), (0, 1.19, 0), .09, BRONZE2, n=12, bevel=.012, mat="bronze")]
    dish += [bolt((math.sin(a) * 1.02, 1.55, -math.cos(a) * 1.02), (math.sin(a), 0, -math.cos(a)), .035, BRONZE, "bronze") for a in (2 * PI * (i + .5) / 12 for i in range(12)) if not 2.0 < a < 2.6]
    dish += [cyl((0, .16, 0), (0, .84, 0), .17, UMBER2, .31, 10, .02, "bronze", False), ring((0, .15, 0), Y, .15, .15, .25, GOLD_, "gold", 20, .035), ring((0, .62, 0), Y, .20, .09, .10, GOLD_, "gold", 20, .025)] + [bolt((math.sin(a) * .30, .15, math.cos(a) * .30), (math.sin(a), 0, math.cos(a)), .045, UMBER, "bronze") for a in (2 * PI * i / 8 for i in range(8))]
    dish += [sweep([(math.sin(a) * .20, .24, math.cos(a) * .20), (math.sin(a) * .56, .96, math.cos(a) * .56)], [.035, .035], 1, poly(4), smooth=0).solid(IRON, "iron", False) for a in (2 * PI * (i + .5) / 4 for i in range(4))]
    dish += [cone([[V((math.sin(a) * .15, .06, math.cos(a) * .15)) for a in (2 * PI * k / 9 for k in range(9))], [V((math.sin(a) * .13, rng.uniform(-.02, .05), math.cos(a) * .13)) for a in (2 * PI * k / 9 for k in range(9))]], DARK, "iron")]
    node("dish", dish)

    # ───────────── the sun wheel, axle along x: a broad rim, ray teeth, spokes, a golden boss
    def gear(r, half, teeth, spokes):
        """thin and open, so that from afar its spokes and the points of its rays are its shape: a wheel, never a drum"""
        k = r / 1.05; out = [ring((0, 0, 0), X, .53 * r, .18 * r, half * 1.7, UMBER, "bronze", 48, .03 * k)]
        for q in (-1, 1):
            out += [ring((q * half * .86, 0, 0), X, .655 * r, .062 * r, half * .34, SUNNY, "gold", 48, .016 * k), ring((q * half * .86, 0, 0), X, .520 * r, .040 * r, half * .30, SUNNY, "gold", 48, .012 * k)]
        for i in range(teeth):
            z = .165 * r * (10 / teeth); base = [V((x, .69 * r, w)) for x, w in ((-half * .80, -z), (half * .80, -z), (half * .80, z), (-half * .80, z))]; mid = [V((x * .92, .75 * r, w * .86)) for x, w in ((p.x, p.z) for p in base)]
            tip = [V((x, r, w)) for x, w in ((-half * .30, -.022 * k), (half * .30, -.022 * k), (half * .30, .022 * k), (-half * .30, .022 * k))]; t = rng.uniform(.90, 1.05)
            out += turn([cone([base, mid, tip], lambda a, b, _, t=t: shade(SUNNY, t * (.80 if b in (0, 2) else 1.06)), "gold")], X, 360 / teeth * i)
            out += turn([bolt((q * half * .88, .607 * r, 0), X * q, .030 * k, SUNNY, "gold") for q in (-1, 1)], X, 360 / teeth * (i + .5))
        for i in range(spokes): out += turn([box((0, .36 * r, 0), (half * 1.15, .40 * r, .105 * r), shade(UMBER, rng.uniform(.95, 1.2)), .025 * k, (1, 1.35), "bronze"), box((0, .22 * r, 0), (half * 1.45, .07 * r, .135 * r), SUNNY, .012 * k, mat="gold")], X, 360 / spokes * i)
        out.append(cyl((-half * 1.05, 0, 0), (half * 1.05, 0, 0), .20 * r, UMBER2, n=20, bevel=.03 * k, mat="bronze"))
        for q in (-1, 1): out += [cyl((q * half * .9, 0, 0), (q * half * 1.05 + q * .10 * k, 0, 0), .150 * r, SUNNY, .095 * r, 20, .03 * k, "gold"), ring((q * half * 1.08, 0, 0), X, .155 * r, .045 * r, .05 * k, SUNNY, "gold", 20, .012 * k)]
        return out
    node("gear", gear(1.05, .17, 10, 8)); node("giant", gear(1.62, .34, 12, 8))

    # ───────────── the spire along x: eight sides, dark stone in drums, bands of bronze, a golden point; its foot is broken off
    def eight(x, r, wild=0):
        return [V((x + (wild * noise.noise(V((math.cos(a) * 2.4, math.sin(a) * 2.4, 7.7))) if wild else 0), math.cos(a) * r, math.sin(a) * r)) for a in (2 * PI * (k + .5) / 8 for k in range(8))]
    def girth(x): return .322 - .022 * (x + 2.9) / 4.9
    sp = []; joints = [-2.62, -1.72, -.70, .32, 1.30, 2.0]
    for a, b in zip(joints, joints[1:]):
        rows = [eight(a + .008, girth(a) * .94), eight(a + .035, girth(a)), eight(b - .035, girth(b)), eight(b - .008, girth(b) * .94)]; t = rng.uniform(.9, 1.12); q = loft(rows); part = q.solid(lambda r, c, _: shade(ASHLAR, t * (1.08 if c % 2 else .80)), "stone"); part.fk = [EDGE if c[0] in (0, 2) else TOP for c in q.cell]; sp.append(part)
    sp.append(cyl((-2.6, 0, 0), (2.0, 0, 0), .20, DARK, n=8, mat="iron", smooth=False))
    sp.append(loft([eight(-2.61, .32), eight(-2.78, .325, .18), eight(-2.92, .24, .42), eight(-2.95, .10, .30), [V((-2.84, 0, 0))]]).solid(lambda r, c, _: shade(ASHLAR2, rng.uniform(.8, 1.2)), "stone", False))
    for i in range(7):
        a = i * 2.4; g = dome((0, 0, 0), (.11, .09, .10), 5, 3).deform(lambda p: p * (1 + .4 * noise.noise(p * 9 + V((i * 3.1, 0, 0))))); sp += move([Part(g.v, g.f, shade(ASHLAR2, rng.uniform(.9, 1.3)), "stone", orient=False)], (-2.80 - .05 * (i % 3), math.cos(a) * .19, math.sin(a) * .19))
    def band(x, w, col, mat, up): return loft([eight(x - w, girth(x)), eight(x - w, girth(x) + up * .7), eight(x - w * .7, girth(x) + up), eight(x + w * .7, girth(x) + up), eight(x + w, girth(x) + up * .7), eight(x + w, girth(x))]).solid(col, mat, False)
    sp += [band(-2.42, .17, GOLD_, "gold", .050), band(-.70, .15, GOLD_, "gold", .056), band(1.0, .15, GOLD_, "gold", .062), band(1.62, .06, GOLD_, "gold", .050), loft([eight(1.72, .29), eight(1.86, .33), eight(1.98, .372), eight(2.10, .372), eight(2.14, .33)]).solid(lambda r, c, _: shade(ASHLAR, 1.12 if c % 2 else .9), "stone", False), band(2.14, .05, GOLD_, "gold", .060)]
    sp += [bolt((x, math.cos(a) * (girth(x) + up), math.sin(a) * (girth(x) + up)), (0, math.cos(a), math.sin(a)), .028, BRONZE2, "bronze") for x, up in ((-2.42, .044), (-.70, .050), (1.0, .056)) for a in (2 * PI * k / 8 for k in range(8))]
    sp.append(loft([eight(2.16, .30), eight(2.22, .31), [V((3.12, 0, 0))]]).solid(lambda r, c, _: shade(GOLD_, 1.04 if c % 2 else .84), "gold", False))
    node("spire", sp)

    # ───────────── the arm of the orrery: its hinge in the origin, along +x to the other post; its lowest line is y = -.12
    A = 7.1; arm = [box((A / 2, .125, 0), (A - .3, .47, .38), BRASS, .09, mat="gold"), [box((A / 2, y, q * z), (A - .5, h, .07), c, .02, mat=m) for q in (-1, 1) for y, z, h, c, m in ((-.060, .180, .12, SHINE, "glow"), (.015, .178, .035, UMBER2, "iron"), (.335, .165, .05, UMBER2, "iron"))]]      # dark and thick; its lower edge is one line of light gold
    arm += [box((x, .125, 0), (.14, .488, .415), UMBER, .02, mat="iron") for x in (1.75, 2.65, 3.50, 5.30)]
    for x, k in ((.85, 1.25), (4.40, .85), (6.20, 1.05)):          # sockets, as PLANETS in cast/girder.ts
        arm += [box((x, .175, 0), (.50 * k, .59, .50), UMBER, .05, mat="bronze"), [bolt((x, .175, q * .255), Z * q, .09, GOLD_, "gold") for q in (-1, 1)], cyl((x, .45, 0), (x, .59, 0), .15 * k, GOLD_, .10 * k, 14, .015, "gold")]
    for x in (0, A): arm += [cyl((x, .06, -.21), (x, .06, .21), .36, BRASS2, n=20, bevel=.05, mat="bronze"), [cyl((x, .06, q * .18), (x, .06, q * .29), .19, GOLD_, n=16, bevel=.03, mat="gold") for q in (-1, 1)]]
    arm += [box((x, .125, 0), (.16, .488, .46), GOLD_, .03, mat="gold") for x in (.40, A - .40)]
    node("arm", arm)

    # a planet of radius 1: riveted plates and a tilted ring
    def plate_(r, c, q): return shade("#FFFFFF", .42 if c % 6 == 0 or r == 4 else (1.0 if (c // 6 + r // 5) % 2 else .86))
    ball_ = dome((0, 0, 0), (1, 1, 1), 24, 10); node("planet", [ball_.solid(plate_, "ball", True)] + turn([ring((0, 0, 0), Y, 1.27, .27, .07, GOLD_, "gold", 40, .02)], Z, 17))

    # a cog of radius 1, axis z, twelve teeth
    cog = [ring((0, 0, 0), Z, .52, .30, .34, BRONZE, "bronze", 24, .04), cyl((0, 0, -.22), (0, 0, .22), .24, GOLD_, n=16, bevel=.05, mat="gold")]
    for i in range(12): cog += turn([box((0, .89, 0), (.23, .24, .32), GOLD_, .03, (.72, 1), "gold")], Z, 30 * i)
    for i in range(5): cog += turn([box((0, .38, 0), (.14, .36, .22), BRONZE2, .02, mat="bronze")], Z, 72 * i)
    node("cog", cog)

    # the post on the balustrade: dark stone, an open case of bronze before it in which the cogs run; origin on the ground, its front looks to -z
    post = [box((0, .34, .34), (1.22, .68, 1.04), SLATE, .08, mat="stone"), box((0, 1.60, .52), (1.10, 2.04, .66), SLATE, .08, (.92, .92), "stone"), box((0, 1.60, .14), (.86, 1.92, .16), DARK, .02, mat="iron"), box((0, 2.70, .40), (1.22, .20, 1.00), SLATE2, .06, mat="stone")]
    post += [cone([[V((x, 2.80, .40 + z)) for x, z in ((-.46, -.38), (.46, -.38), (.46, .38), (-.46, .38))], [V((x, 3.14, .40 + z)) for x, z in ((-.16, -.13), (.16, -.13), (.16, .13), (-.16, .13))]], SLATE, "stone"), cone([[V((x, 3.14, .40 + z)) for x, z in ((-.17, -.14), (.17, -.14), (.17, .14), (-.17, .14))], [V((0, 3.42, .40))]], GOLD_, "gold")]
    post += [box((q * .50, 1.60, .08), (.13, 2.00, .30), BRONZE, .03, mat="bronze") for q in (-1, 1)] + [box((q * .435, 1.60, -.075), (.045, 1.90, .03), GOLD_, .008, mat="gold") for q in (-1, 1)] + [box((0, y, .06), (1.12, .12, .36), GOLD_ if y < 1 else BRONZE, .03, mat="gold" if y < 1 else "bronze") for y in (.70, 2.56)] + [bolt((q * .53, y, -.07), -Z, .036, GOLD_, "gold") for q in (-1, 1) for y in (.90, 1.60, 2.34)]
    node("post", post)
    S.rig.export(ao=.55, floor=False)


if WHAT != "heavy": living()
if WHAT != "cast": heavy()
