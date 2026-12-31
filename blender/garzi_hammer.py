"""The Beetle with the hammer, second guard of the scorpion (src/garzi): a grumpy wardrobe on tiny legs -> public/models/joc/garzi/hammer.glb
    /opt/homebrew/bin/blender -b -P blender/garzi_hammer.py
Game axes (x right, y up, he looks along +z), see kit.py. Helmet top at 3.0, horn above it.
Body, head, shell, wings and the small middle legs stand in place. Everything that src/garzi/art/hammer.ts lays by itself is authored
far aside so that it does not shade him: limbs hang along -y from their pivot and are the same for both sides; the hammer's handle runs
along +y from the point held, its striking face looks along +z; the three pieces of armour that fly off stand FAR to the side of their place."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

BURG, DEEP, ROSE = "#76193A", "#4E1230", "#8C2A48"
BRONZE, HORN, CREAM = "#B47A36", "#CF9544", "#EFDFC2"
DARK, STEEL, GREY = "#322F3C", "#474354", "#625D70"
CLOTH, DOT, SKIN = "#F1EDE2", "#7B4FC0", "#E9A9A0"
FINE = dict(gap=.028, h=.045, bevel=.024, sink=.04)
rig = Rig("garzi/hammer")
FAR = {"plate1": V((12, 0, 0)), "plate2": V((18, 0, 0)), "plate3": V((24, 0, 0))}


def bronze(p):
    for q in flat(p):
        q.mat = "metal"
    return p


def soft(parts):
    """rounded shading over the facets of big domes"""
    out = flat(parts)
    for q in out:
        q.smooth = True
    return out


def on(c, r, az, lat):
    """point and normal on an ellipsoid; az 0 = +z, 90 = +x"""
    a, b = math.radians(az), math.radians(lat)
    d = V((math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)))
    n = V((d.x / r[0], d.y / r[1], d.z / r[2])).normalized()
    return V(c) + V((d.x * r[0], d.y * r[1], d.z * r[2])), n


def plaster(o, n, s, up=Y, rot=0):
    """a sticking plaster: two crossed strips with a pad"""
    x, y, z = frame(n, up)
    out = []
    for d in (rot + 38, rot - 38):
        a = math.radians(d)
        out.append(plate(rect(s * 2, s * .62, s * .2), V(o) - z * .02 + z * (.0 if d > rot else .012), n, .035, "#F4C9A0", .01, y * math.cos(a) + x * math.sin(a)))
    return out + [plate(rect(s * .56, s * .5, .02), V(o) + z * .022, n, .012, "#FFF4E2", .004, y)]


# ================================================================ body: an egg; cream belly and spotted shorts under the armour
BC, BR = V((0, 1.42, 0)), (.90, .88, .80)
egg = dome(BC, BR, 14, 8)
az = lambda p: math.degrees(math.atan2(p.x, p.z))
lat = lambda p: math.degrees(math.asin(max(-1, min(1, (p.y - BC.y) / BR[1]))))


def eg(r, c, p):
    a = abs(az(p))
    if lat(p) < -24 or a < 54 and lat(p) < 32:
        return None
    if r >= 7: return ("neck", 0)
    if a < 54: return ("bib", 0 if a < 14 else p.x > 0)
    return ("side", r // 2, int(a // 62), p.x > 0)


BELLY, LR = V((0, 1.36, .13)), (.75, .70, .76)
belly = dome(BELLY, LR, 16, 9)
SHORT = (.965, .925, .945)
shorts = dome(BC, SHORT, 16, 5, lat0=-90, lat1=-8)
dots = []
for a, l, s in ((-12, -26, .12), (20, -36, .11), (50, -24, .12), (-46, -34, .12), (-22, -48, .1), (88, -38, .095), (-88, -32, .09), (4, -58, .08), (-34, -62, .07), (44, -60, .08), (128, -36, .1), (-128, -36, .1), (170, -40, .1)):
    o, n = on(BC, SHORT, a, l)
    dots.append(plate(poly(8, s), o - n * .012, n, .022, DOT, .004))
collar = [V((-.62, 2.12, .40)), V((-.42, 1.93, .70)), V((0, 1.80, .86)), V((.42, 1.93, .70)), V((.62, 2.12, .40))]
lamp = [on(BC, BR, s * 40, 20) for s in (1, -1)]
rig.node("body", (0, .74, 0), [
    soft(egg.plates(lambda k: ROSE if k[0] == "neck" else BURG, eg, **{**FINE, "facet": .02})), egg.solid(DARK, "joint"),
    belly.solid(CREAM, "paint", True, only=lambda r, c, p: p.z > .1),
    shorts.solid(CLOTH, "paint", True), dots, bronze(tube([on(BC, SHORT, a, -8)[0] for a in range(0, 361, 30)], .04, BRONZE, "metal", 6, 24)),
    # belly button and what happened last week
    plate(poly(8, .05), on(BELLY, LR, 0, -8)[0], Z, .012, shade(SKIN, .75), .004), plaster(*on(BELLY, LR, 26, 14), .15, rot=18),
    bronze(sweep(collar, [(.075, .06)] * 2, 8, OCT, Y, 1).solid(BRONZE)),
    [strip(o + n * .05, n, .2, .085, C.white, up=Y + X * s * .5, rim=.03, thick=.02) for (o, n), s in zip(lamp, (1, -1))],
    both([ball((.62, 1.98, .50), .25, DARK, n=10), ring((.66, 1.985, .56), (.62, .1, .75), .2, .065, .1, BRONZE, n=14), ball((.42, .68, .04), .2, DARK, n=8)]),
    cyl((0, 1.9, .1), (0, 2.2, .14), .4, DARK, n=12, mat="joint")])

# the belly armour (first to go): bronze bands in a burgundy frame
PB = tuple(q + .035 for q in LR)
front = dome(BELLY, PB, 16, 10)
baz = lambda p: math.degrees(math.atan2(p.x, p.z - BELLY.z))
blat = lambda p: math.degrees(math.asin(max(-1, min(1, (p.y - BELLY.y) / PB[1]))))


def fg(r, c, p):
    a = abs(baz(p))
    if a > 62 or blat(p) < -44 or blat(p) > 40: return None
    return ("band", r // 1) if a < 36 and blat(p) < 26 else ("frame", p.x > 0 if a >= 36 else 0)


rig.node("plate1", V((0, 1.4, .8)) + FAR["plate1"], move([
    soft(front.plates(lambda k: shade(BRONZE, 1.0 + .12 * (k[1] % 2)) if k[0] == "band" else BURG, fg, gap=.022, h=.05, bevel=.024, sink=.05, mat="paint", facet=.02)),
    deform(front.grow(-.01).solid(DARK, "joint", only=lambda r, c, p: fg(r, c, p) is not None), lambda p: p, True),
    both([bolt(on(BELLY, PB, 49, l)[0] + on(BELLY, PB, 49, l)[1] * .05, on(BELLY, PB, 49, l)[1], .045, BRONZE) for l in (-24, 22)])], FAR["plate1"]))
# the belt with its skirt (second to go)
belt = dome(BC, tuple(q + .03 for q in SHORT), 16, 8, lat0=-90, lat1=-6)
gg = lambda r, c, p: None if abs(az(p)) > 112 or lat(p) < -50 else ("rim", 0) if r >= 7 else ("skirt", round((az(p)) / 45))
o, n = on(BC, SHORT, 0, -20)
rig.node("plate2", V((0, .95, .7)) + FAR["plate2"], move([
    belt.plates(lambda k: BRONZE if k[0] == "rim" else BURG if k[1] % 2 == 0 else DEEP, gg, gap=.03, h=.06, bevel=.028, sink=.05),
    deform(belt.grow(-.01).solid(DARK, "joint", only=lambda r, c, p: gg(r, c, p) is not None), lambda p: p, True),
    hexplate(o + n * .06, n, .2, BRONZE, thick=.08)], FAR["plate2"]))

# ================================================================ head: bald and cream, one wide eye; the helmet with the horn goes last
HC, HR, NECK = V((0, 2.36, .22)), (.52, .50, .50), V((0, 2.04, .1))
E, ER, EW = V((0, 2.36, .50)), .27, 1.62
wide = lambda parts: scale(parts, (EW, 1, 1), E)
skull = dome(HC, HR, 14, 8)
rig.node("head", NECK, [
    skull.solid(CREAM, "paint", True),
    scale(ring(E + Z * .02, Z, ER * 1.0, .07, .26, DARK, "joint", 18), (EW * .97, 1, 1), E), scale(cyl(E - Z * .2, E + Z * .0, ER * 1.02, C.ink, n=14, mat="joint"), (EW * .97, 1, 1), E),
    plaster(*on(HC, HR, -26, 47), .13, rot=-12), cyl((0, 1.98, .1), (0, 2.2, .14), .36, DARK, n=12, mat="joint"),
    both([ball(HC + X * .5, (.07, .11, .11), SKIN, "paint", 8)])], parent="body")
eye = lathe(E, Z, [(ER * math.sin(math.radians(a)), ER * math.cos(math.radians(a))) for a in (100, 78, 60, 40, 20, 0)], 18)
rig.node("eye", E, eye.solid(lambda r, c, p: shade("#FFFFFF", (.62, .85, 1, 1, 1)[max(0, min(4, r))]), "glow", True), parent="head")


def squeeze(parts, r=1.03):
    """round after the eye has been made wide, and still lying on the ball"""
    def put(p, k):
        x, y = (p.x - E.x) / EW, p.y - E.y
        return E + V((x, y, math.sqrt(max(0, (ER * k) ** 2 - x * x - y * y))))
    return [q.map(lambda p, k=r + .018 * i: put(p, k)) for i, q in enumerate(flat(parts))]



cap = lambda R, a0, col, mat, r=1.02: lathe(E, Z, [(ER * r * math.sin(math.radians(a)), ER * r * math.cos(math.radians(a))) for a in (a0, a0 * .75, a0 * .5, a0 * .25, 0)], 18, False).solid(col, mat, True)
rig.node("pupil", E, squeeze([cap(0, 42, "#D9691E", "gloss", 1.02), cap(0, 26, "#241016", "gloss", 1.04), plate(poly(8, .035), E + V((-.05, .065, ER * 1.03)), Z, .02, C.white, .004, mat="gloss")]), parent="eye")
sp = [(.035 + .20 * i / 34) for i in range(35)]
rig.node("swirl", E, squeeze(sweep([E + V((r * math.cos(i * .42), r * math.sin(i * .42), math.sqrt(max(0, ER * ER * 1.08 - r * r)))) for i, r in enumerate(sp)], [(.012, .02), (.028, .02), (.024, .02)], 34, poly(4), Z, 0).solid("#2A1018", "gloss")), parent="eye")
rig.node("lid", E, wide(eyelid(E, ER * .98, DEEP, gap=.07)), parent="head")
rig.node("low", E, wide(turn(eyelid(E, ER * .98, DEEP, gap=.05), Z, 180, E)), parent="head")
# underbite with two teeth
J = V((0, 2.10, .30))
jaw = dome((0, 2.08, .32), (.47, .24, .46), 14, 4, lat0=-90, lat1=8)
rig.node("jaw", J - Z * .15, [
    jaw.plates(BURG, lambda r, c, p: None if p.z < .2 and p.y > 2.0 and False else ("j", (c + 1) // 5 % 3) if r < 4 else None, **FINE), jaw.grow(-.02).solid(lambda r, c, p: "#4A1626" if r >= 4 else DARK, "joint"),
    ring((0, 2.10, .32), Y, .40, .075, .07, BRONZE, n=18), ball((0, 2.10, .52), (.17, .05, .16), "#D9707E", "paint", 10),
    both([box((.2, 2.17, .70), (.11, .14, .08), "#FFF6E0", .025, (.7, .8), rot=(X, -6))])], parent="head")
# three hairs that were kept secret
TU = HC + V((0, .48, .02))
rig.node("tuft", TU, [tube([TU - Y * .03, TU + V((x * .5, .14, z)), TU + V((x * 1.4, .25, z * 2)), TU + V((x * 2.6, .27, z * 3))], [.022, .018, .012, .004], DEEP, "paint", 5, 6) for x, z in ((-.09, .0), (.02, .03), (.1, -.01))], parent="head")

HR2 = (.60, .61, .59)
helm = dome(HC, HR2, 16, 10)


def hg(r, c, p):
    if p.z > HC.z + .22 and p.y < HC.y + .27 or p.y < HC.y - .26: return None
    if p.y > HC.y + .47: return ("top", 0)
    a = az(p - V((0, 0, HC.z)))
    return ("brow", 0) if abs(a) < 34 else ("s", p.x > 0, abs(a) > 105)


PATH = [(0, 2.60, .52), (0, 2.80, .90), (.02, 3.10, 1.06), (.09, 3.46, .98), (.24, 3.80, .70)]
hornsec = [(-.5, -1), (.5, -1), (1, -.35), (1, .3), (.35, 1), (-.35, 1), (-1, .3), (-1, -.35)]
fin = [(-.24, 0), (.2, 0), (.1, .13), (-.12, .3), (-.36, .4), (-.22, .2)]
rig.node("plate3", NECK + FAR["plate3"], move([
    soft(helm.plates(lambda k: ROSE if k[0] == "top" else BURG, hg, **{**FINE, "h": .055, "facet": .02})),
    deform(helm.grow(-.015).solid(DARK, "joint", only=lambda r, c, p: hg(r, c, p) is not None), lambda p: p, True),
    soft(sweep(PATH, [(.205, .20), (.22, .205), (.175, .17), (.11, .11), 0], 12, hornsec, Z, 2).plates(lambda k: (BRONZE, HORN, "#E0B060")[k], lambda r, c, p: 0 if r < 3 else 1 if r < 8 else 2, gap=.012, h=.02, bevel=.02, sink=.03, mat="metal", facet=.02, vary=.03)),
    sweep(PATH, [(.2, .195), (.21, .195), (.165, .165), (.1, .1), 0], 8, hornsec, Z, 2).solid(BRONZE, "metal"),
    ring((0, 2.67, .62), (0, .55, .8), .2, .075, .1, BRONZE, n=14),
    [plate(fin, (x, HC.y + .52, HC.z - .14), X, .1, DEEP if x < 0 else DEEP, .03, Y, back=True) for x in (-.05,)],
    # cheeks, with the round bolts of the drawing
    both([box((.52, 2.24, .42), (.14, .34, .32), BURG, .05, (1, .8), rot=(Y, -28)), bolt((.60, 2.46, .42), (.9, .1, .45), .085, BRONZE)])], FAR["plate3"]))
# brow: a heavy wedge that dives to the nose; belongs to the helmet
BO = V((0, HC.y + .27, .70))
wedge = [(-.52, .16), (-.50, .01), (0, -.115), (.50, .01), (.52, .16), (0, .13)]
rig.node("brow", BO + FAR["plate3"], move([
    plate(wedge[::1], BO + Z * -.02, (0, -.06, 1), .17, BURG, .04).map(lambda p: V((p.x, p.y, p.z - .62 * p.x * p.x))),
    bronze(plate([(-.52, .012), (-.5, -.045), (0, -.175), (.5, -.045), (.52, .012), (0, -.11)], BO + Z * -.0, (0, -.06, 1), .17, BRONZE, .02).map(lambda p: V((p.x, p.y, p.z - .62 * p.x * p.x))))], FAR["plate3"]), parent="plate3")

# ================================================================ shell: two enormous domes that cover his sides, open towards him; small wings under them
SC, SR = V((.62, 1.58, -.36)), (1.02, 1.08, 1.02)
cup = dome((0, 0, 0), (SR[1], SR[0], SR[2]), 18, 6, lat0=-14, lat1=90).turn(Z, -90).deform(lambda p: p + SC)
ca = lambda p: math.degrees(math.atan2((p.y - SC.y) / SR[1], (p.z - SC.z) / SR[2]))      # 0 = front, 90 = top
rim = [SC + V((-.27, SR[1] * .985 * math.sin(math.radians(a)), SR[2] * .985 * math.cos(math.radians(a)))) for a in range(180, -181, -15)]


def cg(r, c, p):
    a = ca(p)
    if r < 1: return ("rim", int(a // 90))
    if r >= 5: return ("cap", 0)
    return ("top", 0) if 52 < a < 170 else ("front", 0) if -38 < a <= 52 else ("bot", 0)


rig.pair("shell", (.40, 2.30, -1.0), [
    soft(cup.plates(lambda k: {"rim": BRONZE, "cap": BURG, "top": shade(BURG, 1.05), "front": shade(BURG, 1.03), "bot": shade(BURG, .86)}[k[0]], cg, gap=.026, h=.06, bevel=.034, sink=.03, facet=.025)),
    deform(cup.grow(-.012).solid(lambda r, c, p: DEEP if c % 2 else shade(DEEP, .7), "joint"), lambda p: p, True),
    bronze(sweep(rim, [(.05, .075)] * 2, 24, OCT, X, 0, False).solid(BRONZE)),
    [bolt(o + n * .055, n, .085, BRONZE) for o, n in (on(SC, SR, a, l) for a, l in ((38, 26), (44, -24), (84, 48)))]], parent="body")
W0 = V((.30, 2.20, -.55))
leaf = [(0, -.05), (.28, -.17), (.72, -.23), (1.06, -.12), (1.16, .06), (.98, .2), (.55, .2), (.2, .1)]
small = [(q[0] * .66, q[1] * .8 - .0) for q in leaf]
ribs = lambda pts, z: [tube([W0 + V((0, 0, z)), W0 + V((a * .5, b * .5 + .02, z)), W0 + V((a, b, z))], [.022, .016, .006], BRONZE, "metal", 5, 4) for a, b in pts]
rig.pair("wing", W0, turn([plate(leaf, W0, Z, .022, "#E9D7F2", .006, back=True), ribs(((1.05, .06), (.86, -.14), (.7, .15)), .02)], Z, 34, W0)
         + turn([plate(small, W0 - Z * .05, Z, .022, "#CDB6E0", .006, back=True)], Z, -4, W0), parent="body")
# small middle legs with mittens
M0 = V((.66, 1.02, .50))
rig.pair("mini", M0, [ball(M0, .085, DARK, n=8), tube([M0, M0 + V((.2, .03, .12)), M0 + V((.24, -.12, .24))], [.055, .05, .045], DARK, "joint", 6, 4), ring(M0 + V((.235, -.06, .2)), (.2, -.8, .5), .045, .03, .05, BRONZE, n=8), ball(M0 + V((.24, -.17, .28)), (.085, .08, .09), BURG, "paint", 8)], parent="body")

# ================================================================ limbs, the same for both sides, hanging along -y
at = lambda i: V((i * 3, 4, 30))
A, LU = at(0), .66
ribbed = lambda o, a, b, r, k: [cyl(o - Y * (a + (b - a) * i / k), o - Y * (a + (b - a) * (i + .86) / k), r * (1.0 if i % 2 else 1.09), DARK if i % 2 else STEEL, n=10, mat="joint", bevel=.022) for i in range(k)]
rig.node("upper", A, [cyl(A, A - Y * LU, .12, DARK, n=8, mat="joint"), ball(A, .19, DARK, n=10), ribbed(A, .14, .52, .155, 3), ring(A - Y * .56, Y, .13, .085, .1, BRONZE, n=12)])
B, LF = at(1), .62
rig.node("fore", B, [ball(B, .18, DARK, n=10), ribbed(B, .1, .26, .15, 1), cyl(B, B - Y * LF, .11, DARK, n=8, mat="joint"),
                     armour(lathe(B, -Y, [(.16, .17), (.225, .21), (.275, .42), (.25, .47)], 10), BURG, lambda r, c, p: None if r < 0 or r > 2 else ("g", (c + 1) // 5 % 2), core=.01, **FINE), ring(B - Y * .46, Y, .2, .10, .075, BRONZE, n=14)])
H = at(2)
knuckle = lambda y, z, w=.35: box(H + V((0, y, z)), (w, .082, .13), STEEL, .026, mat="joint")
rig.node("fist", H, [box(H, (.33, .35, .30), DARK, .07, mat="joint"), [knuckle(y, .15) for y in (-.132, -.044, .044, .132)], [box(H + V((s * .165, 0, .03)), (.07, .30, .2), STEEL, .025, mat="joint") for s in (1, -1)], ring(H - Z * .16, Z, .12, .06, .07, STEEL, "joint", 10)])
P = at(3)
finger = lambda a: turn([box(P + V((0, 0, .235)), (.095, .11, .18), STEEL, .03, mat="joint"), box(P + V((0, .012, .375)), (.085, .1, .13), DARK, .03, mat="joint")], Y, a, P + Z * .02)
rig.node("palm", P, [box(P + Z * .03, (.33, .15, .27), DARK, .055, mat="joint"), [finger(a) for a in (-38, -13, 13, 38)], turn(box(P + V((0, .13, .1)), (.1, .2, .11), STEEL, .035, mat="joint"), X, 32, P), ring(P - Z * .13, Z, .11, .06, .07, STEEL, "joint", 10)])
T, LT = at(4), .30
rig.node("thigh", T, [ball(T, .17, DARK, n=10), cyl(T, T - Y * LT, .13, DARK, n=8, mat="joint"), armour(lathe(T, -Y, [(.17, .02), (.215, .06), (.2, .2), (.17, .23)], 10), BURG, lambda r, c, p: None if r < 0 or r > 2 else ("t", 0), core=.01, **FINE)])
S, LS = at(5), .28
rig.node("shin", S, [ball(S, .145, DARK, n=10), ribbed(S, .06, .26, .125, 2), ring(S - Y * .2, Y, .13, .055, .07, BRONZE, n=12)])
F = V((18, .14, 30))
boot = dome(F + V((0, -.14, .10)), (.255, .27, .36), 12, 5, lat0=0, boxy=.1)
rig.node("foot", F, [armour(boot, BURG, lambda r, c, p: None if r < 0 or r > 4 or p.z > F.z + .26 else ("b", 0), core=.012, **FINE), cyl(F - Y * .145, F - Y * .09, .1, DARK, mat="joint").map(lambda p: V((F.x + (p.x - F.x) * 2.7, p.y, F.z + .10 + (p.z - F.z) * 3.75))),
                     bronze([dome(F + V((x, -.12, .34)), (.125, .165, .17), 8, 4, lat0=-10).solid(BRONZE, "metal", True) for x in (-.125, .125)]), ring(F + Y * .07, Y, .13, .06, .06, DARK, "joint", 12)])

# ================================================================ hammer: held at G, handle along +y, striking face along +z
G, HY, BIG = V((24, 4, 30)), 1.40, 1.22
HM = G + Y * HY
block = sweep([HM - Z * .40, HM + Z * .40], [(.35, .35)] * 2, 1, OCT, Y, 0)
face = lambda s: [plate(rect(.94, .94, .27), HM + Z * s * .40, Z * s, .10, BRONZE, .03, Y, "metal", back=True), plate(rect(.92, .92, .26), HM + Z * s * .50, Z * s, .15, GREY, .045, Y, "metal"), plate(rect(.70, .70, .2), HM + Z * s * .62, Z * s, .05, C.white, .02, Y, "glow"),
                  plate(rect(.34, .34, .1), HM + Z * s * .655, Z * s, .035, "#D8D8D8", .012, Y, "glow")]
win = lambda n, up: [strip(HM + V(n) * .35, n, .34, .17, C.white, up=up, rim=.05, thick=.03)]
rig.node("hammer", G, [
    [cyl(G + Y * (-.64 + .19 * i), G + Y * (-.64 + .19 * i + .182), .078 if i % 2 else .088, DARK if i % 2 else STEEL, n=10, mat="joint", bevel=.014) for i in range(8)],
    ring(G + Y * .70, Y, .07, .06, .1, BRONZE, n=12), cyl(G + Y * .84, G + Y * .99, .14, BRONZE, r1=.19, n=12, mat="metal", bevel=.025), ball(G - Y * .68, .13, BRONZE, "metal", 10), ring(G - Y * .55, Y, .062, .05, .06, BRONZE, n=12),
    scale([block.plates(STEEL, lambda r, c, p: None if r != 0 else ("b", c // 1), gap=.012, h=.03, bevel=.02, sink=.03, vary=.06), block.grow(-.01).solid(DARK, "joint"),
           face(1), face(-1), win(X, Y), win(-X, Y), win(Y, X), [bolt(HM + V((sx * .36, 0, sz * .3)), (sx, 0, 0), .04, BRONZE) for sx in (1, -1) for sz in (1, -1)]], BIG, HM)])
# a tear
Q = at(9)
rig.node("tear", Q, lathe(Q, Y, [(0, -.085), (.06, -.06), (.082, -.01), (.06, .05), (0, .12)], 8).solid("#D5E4F2", "gloss", True))
os.makedirs(os.path.join(OUT, "garzi"), exist_ok=True)
rig.export(ao=.5)
