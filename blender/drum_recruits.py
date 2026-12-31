"""The recruits of the road to the guards (src/drum/art/recruit-*.ts): apprentices of the Lantern, the Cricket and the Beetle, with everything too large for them
-> public/models/joc/drum/recruit-{lance,bow,hammer}.glb
    /opt/homebrew/bin/blender -b -P blender/drum_recruits.py            (all three; or ... -- bow)
Game axes (x right, y up, he looks along +z), see kit.py. Every node is authored around its own pivot, on a shelf of its own; src/drum/art/recruit-kit.ts melts
them into ONE skinned mesh with a bone per node. Pairs are authored once, for the side x > 0, and mirrored in code. Limbs hang from their pivot along -y.
Material names tell the shader what a face is: paint joint metal glow gloss, and cloth, hot (gold in danger), pane (inside of the lantern), glass and face (drawn apart)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

for m in ("cloth", "hot", "pane", "face"):
    material(m, 0, .8)
material("glass", 0, .1, 0, .3)
CREAM, SAND, INK, COAL, WOOD, SOLE = "#F8E8C6", "#D9C29A", "#332D45", "#453E58", "#7A4E34", "#5A4A48"
BRONZE, BRASS, ORANGE, LINEN = "#C98436", "#F0AA3C", "#FF8A2A", "#FFF8EA"
WANT = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["lance", "bow", "hammer"]


class Shelf:
    def __init__(s, name):
        s.rig, s.n = Rig("drum/recruit-" + name), 0

    def __call__(s, name, parts):
        o = V((s.n % 8 * 5.0, 6 + s.n // 8 * 5.0, 0))
        s.n += 1
        s.rig.node(name, o, move(flat(parts), o))

    def done(s):
        s.rig.export(ao=.32, floor=False)
        print("   " + "  ".join(f"{k} {sum(len(q) - 2 for a in p for q in a.f)}" for k, (_, _, p) in s.rig.nodes.items()))


def mat(name, parts):
    for p in flat(parts):
        p.mat = name
    return parts


def soft(parts):
    for p in flat(parts):
        p.smooth = True
    return parts


cloth = lambda parts: mat("cloth", parts)
band = lambda o, axis, R, w, h, col=BRASS, n=14: ring(o, axis, R, w, h, col, "metal", n)
hoop = lambda y, prof, col, n=14, m="paint": lathe((0, y, 0), Y, prof, n).solid(col, m, True)


def limbs(node, col, deep, k=1.0, up=.26, fo=.28, th=.20, sh=.20, toe=None, stout=1.0, cuff=CREAM, thin=1.0):
    """fat armour on thin dark arms and legs: shoulder, gauntlet between two cream cuffs, big dark hands, gaiter, round boot"""
    r = k * stout
    shell = dome((.02, -.02, 0), (.185 * r, .175 * r, .185 * r), 12, 5, lat0=-30, lat1=90).turn(Z, -20, (.02, 0, 0))
    lip = lathe((.02, -.02, 0), Y, [(.155 * r, -.105 * r), (.182 * r, -.115 * r), (.196 * r, -.07 * r), (.186 * r, -.035 * r)], 12, False).turn(Z, -20, (.02, 0, 0))
    node("pad", [shell.solid(col, smooth=True), lip.solid(cuff, "paint", True), bolt((.11 * r, .05 * r, .15 * r), (.5, .3, 1), .058 * r, BRASS)])
    node("upper", [ball((0, 0, 0), .085 * k, INK, n=8), cyl((0, 0, 0), (0, -up, 0), .058 * k * thin, COAL, n=8, mat="joint", bevel=.01), [band((0, -up * q, 0), Y, .05 * k * thin, .02, .03, INK, 8) for q in (.45, .7)]])
    g = lambda y: -fo * y
    node("fore", [ball((0, 0, 0), .078 * k, INK, n=8), cyl((0, 0, 0), (0, -fo, 0), .052 * k * thin, COAL, n=8, mat="joint", bevel=.01),
                  hoop(g(.86), [(.115 * r, 0), (.138 * r, fo * .1), (.136 * r, fo * .34), (.112 * r, fo * .5)], col, 12),
                  hoop(g(.88), [(.08 * r, -.03 * k), (.142 * r, -.03 * k), (.156 * r, .0), (.146 * r, .035 * k), (.09 * r, .04 * k)], cuff, 12),
                  hoop(g(.38), [(.08 * r, -.03 * k), (.128 * r, -.025 * k), (.138 * r, .005), (.124 * r, .035 * k), (.07 * r, .035 * k)], cuff, 12)])
    # hands: the grip runs along z, the wrist is at -y; closed, and open with the fingers along +y
    h = 1.02 * k
    node("fist", scale([box((0, -.055, 0), (.16, .10, .19), INK, .035), [box((.055, .028, z), (.085, .125, .046), COAL, .02) for z in (-.072, -.024, .024, .072)], box((-.062, .012, .03), (.06, .10, .075), COAL, .024), cyl((0, -.16, 0), (0, -.08, 0), .06, INK, n=8, mat="joint")], h))
    node("open", scale([box((0, -.02, 0), (.075, .13, .17), INK, .03), [turn([box((0, .10, z), (.05, .15, .044), COAL, .018)], X, a, (0, .03, z)) for z, a in ((-.07, -14), (-.023, -4), (.024, 5), (.071, 15))], turn([box((-.0, .02, .10), (.05, .055, .13), COAL, .02)], X, -38, (0, 0, .06)), cyl((0, -.16, 0), (0, -.07, 0), .055, INK, n=8, mat="joint")], h))
    node("thigh", [ball((0, 0, 0), .088 * k, INK, n=8), cyl((0, 0, 0), (0, -th, 0), .064 * k * thin, COAL, n=8, mat="joint", bevel=.01)])
    node("shin", [ball((0, 0, 0), .078 * k * (1 + thin) / 2, INK, n=8), cyl((0, 0, 0), (0, -sh, 0), .058 * k * thin, COAL, n=8, mat="joint", bevel=.01)])
    # gaiter and boot, pivot at the ankle, .12 above the ground
    a = .12
    shoe = lathe((0, 0, 0), Y, [(.142, -.082), (.152, -.04), (.142, .01), (.112, .05), (.06, .075), (0, .082)], 14)
    put = lambda p: V((p.x * r * .98, p.y if p.y < 0 else p.y * r, (p.z * (1.75 if p.z > 0 else 1.05) + .01) * r)) - V((0, max(0, p.z) * .16 * (p.y > -.06), 0))
    sole = lathe((0, 0, 0), Y, [(.155, -a), (.166, -a + .012), (.166, -.09), (.150, -.078)], 14)
    half = lambda p: V((p.x * r, p.y, (p.z * (1.75 if p.z > 0 else 1.1) + .01) * r))
    tip = rgb(toe) if toe else None
    node("foot", [shoe.deform(put).solid(lambda r_, c, p: tip if tip and p.z > .10 * r else rgb(col), smooth=True), sole.deform(half).solid(SOLE),
                  hoop(.04 * k, [(.10 * r, -.03), (.140 * r, -.03), (.150 * r, .0), (.132 * r, .085 * k), (.108 * r, .10 * k), (.06 * r, .10 * k)], cuff, 12), bolt((.105 * r, .055 * k, .105 * r), (.8, .1, .8), .042 * k, BRASS)])


def belt(node, r, extra=()):
    node("hips", [ball((0, -.03, 0), (r * .92, .12, r * .8), INK, n=10), hoop(.0, [(r * .9, -.01), (r * 1.08, .0), (r * 1.06, .075), (r * .85, .085)], WOOD, 14),
                  plate(rect(.17, .135, .02), (0, .038, r * 1.02), Z, .035, BRASS, .012, mat="metal"), plate(rect(.095, .07, .01), (0, .038, r * 1.02 + .03), Z, .016, WOOD, .006), *extra])


def tongue(w, l, col=CREAM, edge=ORANGE, cut=.07):
    """cloth that hangs from the belt: a cream shield with a coloured chevron"""
    o = [(-w * .55, -l), (0, -l - cut), (w * .55, -l), (w * .45, 0), (-w * .45, 0)]
    m = [(-w * .38, -l + .035), (0, -l - cut + .045), (w * .38, -l + .035), (w * .3, -.03), (-w * .3, -.03)]
    i = [(-w * .24, -l + .075), (0, -l - cut + .095), (w * .24, -l + .075), (w * .18, -.03), (-w * .18, -.03)]
    return cloth([plate(o, (0, 0, 0), Z, .022, col, .006, back=True), plate(m, (0, 0, .021), Z, .006, edge, .002), plate(i, (0, 0, .026), Z, .005, col, .002)])


# ================================================================ the little lantern
def lance():
    node = Shelf("lance")
    GREEN, DEEP = "#1E9A62", "#0F5A40"
    limbs(node, GREEN, DEEP, 1.0, up=.25, fo=.27, th=.20, sh=.20, stout=1.14)
    # ---- head, pivot at the neck
    FLOOR, HIGH, R0, R1 = .075, .39, .265, .37
    CORNERS = [-43, 43, 100, 152, 208, 260]
    at = lambda deg, t, k=1.0: V((math.sin(math.radians(deg)) * (R0 + (R1 - R0) * t) * k, FLOOR + HIGH * t, math.cos(math.radians(deg)) * (R0 + (R1 - R0) * t) * k))

    def pane(a, b, k, name, inside, col="#FFFFFF"):
        v, f = [at(d, i, k) for i in (0, 1) for d in (a, b)], [(0, 1, 3, 2)]
        return Part(v, [q[::-1] for q in f] if inside else f, col, name, orient=False)

    def post(deg, r):
        return sweep([at(deg, -.02), at(deg, 1.02)], [(r, r * .8), (r * 1.15, r * .9)], 1, OCT, V((math.sin(math.radians(deg)), 0, math.cos(math.radians(deg)))), 0).solid(BRONZE, "metal")

    def loop(t, k, h, w):
        v, f, n = [], [], 6
        for y, q in ((-h, 0), (h, 0), (h, -w), (-h, -w)):
            for d in CORNERS:
                p = at(d, t, k)
                v.append(p + V((p.x, 0, p.z)).normalized() * q + V((0, y, 0)))
        for i in range(4):
            for j in range(n):
                f.append((i * n + j, i * n + (j + 1) % n, (i + 1) % 4 * n + (j + 1) % n, (i + 1) % 4 * n + j))
        return Part(v, f, BRASS, "metal", orient=False)

    node("head", [cyl((0, -.06, 0), (0, .03, 0), .115, INK, .13, n=10, mat="joint", bevel=.01),
                  lathe((0, -.02, 0), Y, [(.15, 0), (.24, .02), (.315, .05), (.325, .085), (.30, .10), (0, .10)], 16).solid(lambda r, c, p: BRASS if r in (2, 3) else BRONZE, "metal", True),
                  mat("pane", [Part([V((0, FLOOR + .015, 0))] + [at(d, 0, .99) + V((0, .015, 0)) for d in CORNERS], [(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)], "#FFFFFF", orient=False)]),
                  [post(d, .021 if abs(d) == 43 else .024) for d in CORNERS],
                  [pane(a, b, .97, "pane", True) for a, b in ((100, 152), (152, 208), (208, 260))], [pane(a, b, 1.0, "paint", False, "#A86A30") for a, b in ((100, 152), (152, 208), (208, 260))],
                  loop(.99, 1.04, .024, .045), loop(.04, 1.05, .016, .045)])
    node("glass", [pane(-43, 43, .985, "glass", False), pane(43, 100, .985, "glass", False), pane(260, 317, .985, "glass", False)])
    # ---- the hat of a grown-up guard: pivot in the middle of its brim
    prof = [(.45, .015), (.375, .10), (.265, .215), (.165, .33), (.105, .405), (.085, .425)]
    bell = lathe((0, 0, 0), Y, prof, 8).turn(Y, 22.5)
    k8 = [(math.sin(PI * i / 4), math.cos(PI * i / 4)) for i in range(8)]
    droop = lambda p: V((p.x, p.y - .05 * max(0, math.hypot(p.x, p.z) - .45) / .2, p.z))
    node("hat", [
        bell.plates(GREEN, lambda r, c, p: c if 0 <= r < 4 else None, h=.016, gap=.010, bevel=.012, sink=.02, vary=.06), bell.grow(-.008).solid(DEEP, "joint"),
        lathe((0, 0, 0), Y, [(.40, .02), (.452, .012), (.452, .085), (.38, .10)], 8, False).turn(Y, 22.5).grow(.018).solid(CREAM),
        # a wide soft brim with a rolled bronze edge
        lathe((0, 0, 0), Y, [(.44, .035), (.56, .012), (.645, -.035)], 16, False).solid(GREEN, smooth=True), deform(lathe((0, 0, 0), Y, [(.40, -.004), (.56, -.008), (.645, -.045)], 16, False).solid(DEEP, smooth=True), lambda p: p, True),
        band((0, -.036, 0), Y, .632, .030, .045, BRASS, 16),
        mat("pane", [Part([V((0, .24, 0))] + [V((x * .42, -.012, z * .42)) for x, z in k8], [(0, 1 + (i + 1) % 8, 1 + i) for i in range(8)], "#000000", orient=False)]),
        [bolt((x * .462, .05, z * .462), (x, .15, z), .054, BRASS) for x, z in k8[::2]], [bolt((x * .60, .005, z * .60), (x * .4, 1, z * .4), .044, BRASS) for x, z in k8[1::2]],
        band((0, .415, 0), Y, .078, .05, .05, BRASS, 12), lathe((0, .43, 0), Y, [(.075, 0), (.06, .025), (.07, .045), (.045, .10), (0, .165)], 8).solid(BRASS, "metal")])
    # ---- trunk
    belt(node, .165)
    skirt = lathe((0, .03, 0), Y, [(.255, -.20), (.205, -.08), (.165, .0)], 10, False)
    node("coat", [skirt.plates(GREEN, lambda r, c, p: c if abs(p.x) > .06 or p.z < 0 else None, h=.018, gap=.012, bevel=.012, sink=.02), skirt.grow(-.006).solid(DEEP, "joint"), deform(skirt.grow(-.012).solid(INK, "joint"), lambda p: p, True),
                  lathe((0, .03, 0), Y, [(.262, -.225), (.285, -.215), (.272, -.175), (.248, -.18)], 14, False).solid(BRASS, "metal", True)])
    node("flap", tongue(.17, .22))
    bust = lathe((0, 0, 0), Y, [(.10, -.02), (.15, .04), (.205, .12), (.215, .21), (.17, .29), (.10, .32)], 14)
    node("chest", [bust.solid(lambda r, c, p: CREAM if r < 2 else GREEN, smooth=True), cyl((0, -.09, 0), (0, .04, 0), .10, COAL, n=10, mat="joint", bevel=.01), band((0, .185, 0), Y, .198, .03, .03, BRASS, 16), band((0, .305, 0), Y, .10, .045, .04, BRASS, 14),
                   cyl((0, .15, .19), (0, .155, .235), .066, BRASS, .06, n=12, mat="metal", bevel=.012), both([ball((.20, .235, 0), .075, INK, n=8)])])
    # ---- the lance: hand at 0, point at 1.70, butt at -1.35
    spike = lathe((0, 0, .90), Z, [(0, 0), (.16, .0), (.215, .08), (.165, .32), (0, .80)], 8)
    node("lance", [
        cyl((0, 0, -1.28), (0, 0, .60), .040, WOOD, n=8, bevel=.008, smooth=False), [band((0, 0, z), Z, .036, .022, .055, BRASS, 10) for z in (-.85, -.4, .36)], ball((0, 0, -1.31), (.07, .07, .075), BRASS, "metal", 8),
        band((0, 0, .575), Z, .04, .04, .06, BRASS, 10), mat("hot", [lathe((0, 0, 0), Z, [(.055, .59), (.18, .83)], 8, False).solid(BRASS)]),
        [cyl((math.cos(a) * .06, math.sin(a) * .06, .59), (math.cos(a) * .19, math.sin(a) * .19, .84), .015, BRONZE, n=5, bevel=.003, mat="metal") for a in (PI * (i + .5) / 4 for i in range(8))],
        lathe((0, 0, .815), Z, [(.15, 0), (.235, .012), (.258, .04), (.258, .075), (.23, .11), (.15, .12)], 14).solid(BRONZE, "metal", True), mat("hot", [spike.solid(BRASS)])])
    # a drop of sweat, and a plaster for the second of the two brothers
    node("drop", lathe((0, 0, 0), Y, [(0, -.045), (.032, -.03), (.042, -.005), (.03, .025), (0, .07)], 8).solid("#DDF6FF", "glow", True))
    node("patch", [plate(rect(.15, .055, .02), (0, 0, .0), Z, .02, "#F4C9A0", .006, V((math.sin(q), math.cos(q), 0))) for q in (.7, -.7)])
    node.done()


# ================================================================ the little cricket
def bow():
    node = Shelf("bow")
    VIO, DEEP, LILAC, PINK = "#9A68FF", "#6540C8", "#C8AEFF", "#FF7CC4"
    HONEY, RED, BURNT, EBONY = "#F59A34", "#CE6418", "#7A300E", "#2B1A18"
    limbs(node, VIO, DEEP, .92, up=.23, fo=.25, th=.34, sh=.36, toe=ORANGE, thin=.82)
    # ---- head: a dark hood with a shining face, a violet helmet; pivot at the neck
    C0 = V((0, .27, 0))
    skull = dome(C0, (.335, .30, .305), 14, 8)
    cap = dome(C0 + Y * .015, (.37, .335, .345), 14, 8)

    def cg(r, c, p):
        q = p - C0
        if q.z > .0 and q.y < .09 + .22 * abs(q.x) or q.y < -.10: return None
        return ("mid", 0) if abs(q.x) < .075 else ("s", q.x > 0)
    node("head", [skull.solid(INK, "paint", True), cyl((0, -.06, 0), (0, .06, 0), .075, INK, n=8, mat="joint", bevel=.01),
                  soft(cap.plates(lambda k: LILAC if k[0] == "mid" else VIO, cg, gap=.012, h=.02, bevel=.014, sink=.03, facet=.02)), deform(cap.grow(-.005).solid(DEEP, "joint", only=lambda r, c, p: cg(r, c, p) is not None), lambda p: p, True),
                  # a brow that dips to the nose
                  sweep([(-.335, .335, .10), (-.21, .395, .27), (0, .325, .352), (.21, .395, .27), (.335, .335, .10)], [(.022, .03), (.028, .038), (.032, .048), (.028, .038), (.022, .03)], 8, OCT, Y, 1).solid(CREAM, "paint", True),
                  # ears like the pegs of a violin
                  both([cyl((.315, .25, .0), (.385, .25, .0), .105, BRASS, .09, n=12, mat="metal", bevel=.014), cyl((.38, .25, 0), (.41, .25, 0), .058, PINK, n=10, bevel=.008)]),
                  # a lock of the great master's wig, much too grand
                  [soft(lathe(V((x, y, z)) - X * l, X, [(r * .55, 0), (r, .02), (r, 2 * l - .02), (r * .55, 2 * l)], 9).solid(c)) for x, y, z, r, l, c in ((.0, .08, -.30, .085, .20, LINEN), (0, .21, -.335, .085, .17, "#EFE6FF"), (.0, -.03, -.25, .07, .13, "#EFE6FF"))]])
    # the face: one curved pane, painted by the shader
    cols, rows = 14, 6
    va, vy = [math.radians(-66 + 132 * i / cols) for i in range(cols + 1)], [.085 + .30 * i / rows for i in range(rows + 1)]

    def fp(a, y):
        s = math.sqrt(max(.05, 1 - ((y - C0.y) / .32) ** 2))
        return V((math.sin(a) * .348 * s, y, math.cos(a) * .322 * s))
    node("face", Part([fp(a, y) for y in vy for a in va], [(r * (cols + 1) + c, r * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c) for r in range(rows) for c in range(cols)], "#FFFFFF", "face", smooth=True, orient=False))
    for i, r in enumerate((.026, .022, .018)):
        node(f"ant{i}", [tube([(0, 0, 0), (0, .19, 0)], [r, r - .004], VIO if i % 2 == 0 else LILAC, "paint", 6, 2), ball((0, 0, 0), r * 1.15, VIO, "paint", 6), [band((0, .02, 0), Y, r, .014, .028, BRASS, 8)] if i == 0 else [], [dome((0, .215, 0), (.045, .062, .045), 8, 5).solid(C.white, "glow", True)] if i == 2 else []])
    # ---- trunk: dress shirt, bow tie, short tail coat, belt with a tongue
    belt(node, .135)
    t = loft([[V((x * w, y, z * d)) for x, z in ((.35, 1), (1, .45), (1, -.5), (.45, -1), (-.45, -1), (-1, -.5), (-1, .45), (-.35, 1))] for y, w, d in ((-.02, .085, .075), (.06, .12, .105), (.16, .185, .14), (.24, .20, .135), (.29, .14, .10), (.32, .07, .065))])
    node("chest", [soft(t.solid(lambda r, c, p: LINEN if p.z > .03 and abs(p.x) < .1 else VIO)), cyl((0, -.08, 0), (0, .02, 0), .075, COAL, n=8, mat="joint", bevel=.01), cyl((0, .28, 0), (0, .36, 0), .06, INK, n=8, mat="joint", bevel=.01),
                   both([plate([(-.035, -.13), (.03, -.08), (.06, .07), (-.0, .12), (-.045, .02)], (.075, .17, .145), (.35, .12, 1), .03, LILAC, .012), ball((.185, .225, 0), .07, INK, n=8),
                         plate([(-.02, -.02), (-.13, -.065), (-.145, 0), (-.13, .065), (-.02, .02)][::-1], (-.0, .285, .145), (0, .1, 1), .04, PINK, .012)]), box((0, .285, .165), (.055, .06, .045), "#D9509A", .012),
                   [bolt((0, .19 - i * .075, .15 - i * .02), Z, .015, INK, "joint") for i in range(2)]])
    skirt = lathe((0, .03, 0), Y, [(.235, -.15), (.18, -.06), (.135, .0)], 10, False)
    node("coat", [skirt.plates(VIO, lambda r, c, p: c if abs(p.x) > .07 or p.z < 0 else None, h=.016, gap=.012, bevel=.01, sink=.02), skirt.grow(-.006).solid(DEEP, "joint"), deform(skirt.grow(-.012).solid(INK, "joint"), lambda p: p, True), lathe((0, .03, 0), Y, [(.24, -.175), (.262, -.165), (.25, -.125), (.226, -.13)], 14, False).solid(CREAM, "paint", True)])
    node("flap", tongue(.15, .20))
    node("tail", cloth([plate([(-.10, -.34), (-.02, -.42), (.075, -.30), (.055, 0), (-.055, 0)], (.0, 0, 0), -Z, .022, VIO, .008, back=True), plate([(-.075, -.30), (.02, -.38), (.10, -.32), (.05, 0), (-.05, 0)], (0, 0, .002), Z, .008, PINK, .003)]))
    leaf = [(0, -.02), (.14, -.075), (.36, -.105), (.53, -.065), (.60, .02), (.53, .10), (.34, .115), (.12, .06)]
    node("wing", [plate(leaf, (0, 0, 0), Z, .012, "#FFE9D8", .004, back=True), plate([(x * .86 + .03, y * .74) for x, y in leaf], (0, 0, .011), Z, .003, "#F7CFE4", .001), [tube([(.01, 0, .016), (a * .5, b * .4, .018), (a, b, .016)], [.010, .008, .003], BRASS, "metal", 4, 3) for a, b in ((.56, .02), (.40, .085), (.42, -.075))]])
    # ---- the violin that is a bow: arrow through 0 along +z, scroll up, string behind
    k = .70
    half = [(0, -.66), (.17, -.65), (.31, -.57), (.355, -.44), (.33, -.32), (.255, -.245), (.27, -.2), (.15, -.15), (.105, -.06), (.105, .06), (.14, .14), (.245, .19), (.235, .235), (.295, .3), (.315, .4), (.28, .5), (.18, .57), (0, .58)]
    slab = lambda h, z0, z1, col, bevel: plate(list(h) + [(-x, y) for x, y in reversed(h) if x > 1e-6], (0, 0, z0), Z, z1 - z0, col, bevel, back=True)
    inner = [(x * .86, -.04 + (y + .04) * .91) for x, y in half]
    hole = [sweep([(s * .2, -.5, f * .083), (s * .15, -.44, f * .083), (s * .165, -.35, f * .083), (s * .205, -.27, f * .083)], [(.014, .02), (.024, .02), (.024, .02), (.014, .02)], 5, OCT, Z, 1).solid(EBONY, "paint", True) for s in (-1, 1) for f in (1, -1)]
    node("bow", scale([slab(half, -.06, .06, BURNT, .025), slab(inner, -.085, .085, HONEY, .03), slab([(x * .5, -.04 + (y + .04) * .78) for x, y in half], -.092, .092, RED, .012), hole,
                       box((0, -.17, 0), (.21, .2, .21), EBONY, .03), band((0, -.06, 0), Y, .10, .03, .035, BRASS, 12), band((0, -.28, 0), Y, .11, .03, .035, BRASS, 12), band((0, 0, .09), Z, .055, .035, .035, BRASS, 12)], k))
    arcz = lambda y: -.02 - .34 * max(0, (y - .5) / .62) ** 1.5
    low = lambda y: -.02 - .36 * max(0, (-y - .56) / .62) ** 1.4 + (.5 * max(0, -y - 1.2) if y < -1.2 else 0)
    six = ((1, -.6), (1, .3), (.5, 1), (-.5, 1), (-1, .3), (-1, -.6))
    node("limbs", scale([loft([[V((x * w, y, z * d + arcz(y))) for x, z in six] for y, w, d in ((.48, .11, .075), (.66, .072, .066), (.86, .064, .06), (1.12, .08, .065))]).solid(RED), box((0, 1.17, -.37), (.16, .17, .16), RED, .03, rot=(X, -20)),
                         [[cyl((s * .07, y, z), (s * .2, y + .015, z), .026, EBONY, n=6, bevel=.004), ball((s * .23, y + .017, z), (.055, .06, .03), BRASS, "metal", 6)] for s, y, z in ((1, 1.13, -.36), (-1, 1.19, -.38))],
                         sweep([V((0, 1.36 + math.sin(a) * r, -.36 + math.cos(a) * r)) for a, r in ((math.radians(-140 + 40 * i), .165 - .0125 * i) for i in range(11))], [(.085 + .004 * i, .055 - .0022 * i) for i in range(11)], 16, OCT, X, 0).solid(lambda r, c, p: HONEY if c in (2, 3, 4) else RED, smooth=True),
                         both([cyl((.0, 1.36, -.36), (.165, 1.36, -.36), .06, BRASS, n=8, mat="metal", bevel=.01)]),
                         loft([[V((x * w, y, z * d + low(y))) for x, z in six] for y, w, d in ((-1.42, .014, .014), (-1.33, .07, .045), (-1.2, .11, .06), (-.95, .09, .062), (-.7, .125, .07), (-.56, .17, .075))]).solid(lambda r, c, p: HONEY if r in (1,) else RED), band((0, -1.02, low(-1.02)), Y, .09, .03, .05, BRASS, 8)], k))
    node.done()


# ================================================================ the little beetle in his pot
def hammer():
    node = Shelf("hammer")
    BURG, DEEP, ROSE = "#B02A50", "#6E1A38", "#C94468"
    IRON, IRON2, SOOT, INSIDE = "#A9B2C2", "#CBD2DC", "#5E6478", "#4A4C62"
    DOT, SKIN = "#7B4FC0", "#F2B7A6"
    limbs(node, BURG, DEEP, 1.12, up=.32, fo=.34, th=.18, sh=.18, stout=1.12)
    # ---- the pot: pivot = the hips, .62 above the ground; two halves (seam before and behind), hoops, lid
    P = [(.10, -.345), (.40, -.32), (.60, -.20), (.715, -.03), (.745, .14), (.715, .32), (.655, .47), (.625, .56), (.665, .605), (.70, .64), (.685, .675)]
    n = 20
    pot = lathe((0, 0, 0), Y, P, n, False).turn(Y, 180 / n)
    inn = lathe((0, 0, 0), Y, [(max(.05, r - .045), h + (.04 if h < 0 else 0)) for r, h in P], n, False).turn(Y, 180 / n)

    def tone(r, c, p):
        q = shade(IRON, .97 + .06 * ((c * 7 + r * 3) % 5) / 4)
        return mix(SOOT, q, min(1, max(0, (p.y + .30) / .26))) if r < 7 else rgb(IRON2)
    side = lambda r, c, p: p.x > 0
    edge = []                    # the thickness of the iron, seen when he is in two halves
    for s in (1, -1):
        a, b = [V((0, h, s * r)) for r, h in P], [V((0, h + (.04 if h < 0 else 0), s * max(.05, r - .045))) for r, h in P]
        f = [(i, i + 1, i + 1 + len(P), i + len(P)) for i in range(len(P) - 1)]
        edge += [Part(a + b, f, IRON2, "metal", orient=False), Part(a + b, [q[::-1] for q in f], IRON2, "metal", orient=False)]
    chain = lambda x, z: [plate(rect(.17, .12, .03), (x, .33, z), (x, .1, z), .035, BRASS, .012, mat="metal"), band(V((x, .215, z)) + V((x, 0, z)).normalized() * .045, (z, 0, -x), .062, .034, .045, BRASS, 10)]
    halfpot = [pot.solid(tone, "metal", True, only=side), deform(inn.solid(INSIDE, "joint", only=side), lambda p: p, True), edge,
               # rivets under the lip, a handle to the front and one behind, a dent with a patch
               [bolt((math.sin(a) * .665, .475, math.cos(a) * .665), (math.sin(a), .25, math.cos(a)), .036, BRASS) for a in (math.radians(12 + 26 * i) for i in range(7))], chain(.42, .56), chain(.42, -.56)]
    node("pot", halfpot)
    node("hoop", [band((0, .02, 0), Y, .722, .042, .125, BRASS, 24), [bolt((math.sin(a) * .765, .02, math.cos(a) * .765), (math.sin(a), 0, math.cos(a)), .044, "#FFC45A") for a in (2 * PI * (i + .5) / 14 for i in range(14))]])
    node("hoop2", [band((0, .605, 0), Y, .650, .05, .06, IRON2, 24)])
    node("flap", scale(tongue(.40, .30, cut=.10), (1, 1, 1.3)))
    # ---- who is inside: a cream belly, spotted underwear, wing cases like two round buttons
    belly = dome((0, .10, .02), (.40, .43, .38), 14, 8)
    pants = lathe((0, 0, 0), Y, [(.30, -.27), (.415, -.17), (.44, -.03), (.425, .065)], 16, True)
    dots = []
    for a, y, s in ((-20, -.06, .058), (16, .0, .05), (48, -.08, .06), (-55, .01, .05), (2, -.15, .05), (80, .0, .05), (-88, -.09, .058), (34, -.18, .042), (-40, -.17, .046), (120, -.06, .055), (-125, -.02, .055), (165, -.08, .055)):
        q = math.radians(a)
        r = along([.415, .44, .435, .425], (y + .17) / .235)
        dots.append(plate(poly(8, s), (math.sin(q) * (r - .004), y, math.cos(q) * (r - .004)), (math.sin(q), .05, math.cos(q)), .012, DOT, .003))
    node("body", [belly.solid(CREAM, "paint", True), cloth([pants.solid(LINEN, smooth=True), dots, band((0, .065, 0), Y, .405, .04, .055, "#FF9EC4", 16)]),
                  plate(poly(8, .03), (0, .20, .395), (0, .25, 1), .01, SKIN, .003), cyl((0, .40, 0), (0, .62, 0), .20, INK, n=10, mat="joint", bevel=.02), both([ball((.40, .50, 0), .14, INK, n=8), ball((.21, -.24, 0), .125, LINEN, "cloth", 10)])])
    node("shell", [soft(dome((.20, -.22, -.04), (.27, .33, .20), 12, 6).turn(Z, 8).plates(BURG, lambda r, c, p: 0 if p.z < .0 else None, h=.03, gap=0, bevel=.02, sink=.02)), bolt((.22, -.16, -.27), (0, .1, -1), .05, BRASS)])
    leaf = [(0, -.03), (.20, -.10), (.46, -.12), (.62, -.02), (.58, .09), (.34, .12), (.10, .06)]
    node("wing", [plate(leaf, (0, 0, 0), Z, .014, "#F1E2FF", .005, back=True), [tube([(0, 0, .016), (a * .5, b * .5, .018), (a, b, .016)], [.012, .009, .003], BRASS, "metal", 4, 3) for a, b in ((.58, .02), (.40, -.08), (.38, .08))]])
    # ---- head: burgundy hood, a horn like a night cap, a dark face with one enormous eye; pivot at the neck, on the lip of the pot
    C0, R = V((0, .27, .04)), (.40, .335, .35)
    skull, hood = dome(C0, R, 14, 8), dome(C0 + Y * .01, (.45, .385, .395), 16, 10)

    def hg(r, c, p):
        q = p - C0
        if q.z > .06 and q.y < .215 - .55 * q.x * q.x and abs(q.x) < .40 and q.y > -.24: return None
        return ("top", 0) if q.y > .24 and q.z > -.1 else ("s", q.x > 0)
    PATH = [(0, .56, .10), (0, .78, .13), (.03, .98, .02), (.10, 1.10, -.16), (.20, 1.08, -.30)]
    node("head", [skull.solid(INK, "paint", True), ball((0, .0, .0), (.33, .16, .30), INK, n=12),
                  soft(hood.plates(lambda k: ROSE if k[0] == "top" else BURG, hg, gap=.014, h=.026, bevel=.018, sink=.03, facet=.02)), deform(hood.grow(-.006).solid(DEEP, "joint", only=lambda r, c, p: hg(r, c, p) is not None), lambda p: p, True),
                  sweep([(-.425, .37, .12), (-.29, .455, .30), (0, .505, .385), (.29, .455, .30), (.425, .37, .12)], [(.028, .036), (.036, .048), (.042, .06), (.036, .048), (.028, .036)], 8, OCT, Y, 1).solid(ROSE, "paint", True),
                  band((0, .02, .02), Y, .36, .06, .085, DEEP, 16), both([bolt((.43, .32, .08), (1, .15, .25), .062, BRASS)])])
    node("horn", move([soft(sweep(PATH, [(.17, .16), (.155, .14), (.105, .10), (.055, .055), 0], 10, poly(7), Z, 2).plates(lambda k: (BURG, ROSE, BRASS)[k], lambda r, c, p: 0 if r < 3 else 1 if r < 7 else 2, gap=.010, h=.014, bevel=.012, sink=.02, mat="metal", facet=.02, vary=.03)), band((0, .60, .11), (0, 1, .1), .155, .035, .06, BRASS, 14)], (0, -.56, -.08)))
    cols, rows = 14, 6
    va, vy = [math.radians(-64 + 128 * i / cols) for i in range(cols + 1)], [.045 + .375 * i / rows for i in range(rows + 1)]

    def fp(a, y):
        s = math.sqrt(max(.05, 1 - ((y - C0.y) / .36) ** 2))
        return V((math.sin(a) * .412 * s, y, .04 + math.cos(a) * .365 * s))
    node("face", Part([fp(a, y) for y in vy for a in va], [(r * (cols + 1) + c, r * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c) for r in range(rows) for c in range(cols)], "#FFFFFF", "face", smooth=True, orient=False))
    # ---- a wooden mallet: held at 0, handle along +y, striking face along +z; its faces and hoops turn gold
    HY, L, RR = .92, .36, .285
    barrel = lathe((0, HY, -L), Z, [(.235, 0), (RR, .06), (RR * 1.06, L), (RR, 2 * L - .06), (.235, 2 * L)], 12)
    wood = ["#8A5636", "#9C6440", "#7A4A30"]
    node("hammer", [cyl((0, -.42, 0), (0, .72, 0), .048, WOOD, n=8, bevel=.01), ball((0, -.45, 0), .075, BRASS, "metal", 8), band((0, -.33, 0), Y, .044, .022, .05, BRASS, 10), cyl((0, .58, 0), (0, .68, 0), .078, BRASS, .11, n=10, mat="metal", bevel=.014),
                    barrel.plates(lambda k: wood[k % 3], lambda r, c, p: c if 0 <= r < 4 else None, h=.012, gap=.012, bevel=.01, sink=.02, vary=.05), barrel.grow(-.006).solid("#5A3524", "paint"),
                    mat("hot", [ring((0, HY, s * .215), Z, .27, .05, .085, BRASS, "metal", 16) for s in (1, -1)]), [bolt((math.cos(a) * .32, HY + math.sin(a) * .32, s * .215), (math.cos(a), math.sin(a), 0), .034, BRASS) for s in (1, -1) for a in (math.radians(30 + 60 * i) for i in range(6))],
                    mat("hot", [plate(poly(12, .225), (0, HY, s * (L - .005)), Z * s, .03, BRASS, .012) for s in (1, -1)]), [ring((0, HY, s * (L + .026)), Z, .10, .03, .012, "#8A5636", "paint", 12) for s in (1, -1)]])
    node("drop", lathe((0, 0, 0), Y, [(0, -.06), (.045, -.04), (.058, -.005), (.04, .035), (0, .09)], 8).solid("#DDF6FF", "glow", True))
    node.done()


for w in WANT:
    globals()[w]()
