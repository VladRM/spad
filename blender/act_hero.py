"""The hero of the action level: the robot knight of blender/hero.py grown into an athlete -> public/models/joc/act/hero.glb
    /opt/homebrew/bin/blender -b -P blender/act_hero.py
Longer legs with knee pads, broad shoulders, slim waist, a slightly smaller head, shield emitters on both forearms, light in the heels.
Looks along -z (his back is at +z). Rest pose: standing, arms and legs straight down, because src/act/art/hero.ts places every
limb by itself: arm_*, fore_*, hand_*, thigh_*, shin_*, foot_* have no parent and hang along -y from their pivot.
The sword handle ('hilt') and the claw shield are authored far to the side so they do not shade the body."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

U = .08                                                   # everything above the legs stands this much higher than in hero.py
NECK, HEAD = V((0, 1.05 + U, 0)), .92
lift = lambda parts: move(parts, Y * U)
top = lambda parts: scale(lift(parts), HEAD, NECK)        # head, crest, eyes, horns
topv = lambda p: NECK + (V(p) + Y * U - NECK) * HEAD

CREAM, ORANGE, DARK = C.heroCream, mix(C.heroOrange, "#E8480A", .55), "#3A3B46"
THIN = dict(gap=.012, h=.014, bevel=.01, sink=.01)        # horns: hardly any gap
FINE = dict(gap=.018, h=.022, bevel=.012, sink=.02)
rig = Rig("hero")
squash = lambda k: (lambda p: V((p.x, p.y, p.z * k)))

# ---------------------------------------------------------------- hips, chest
hips = lathe((0, 0, 0), Y, [(.13, .47), (.17, .5), (.17, .58), (.13, .62)], 10).deform(squash(.8))
rig.node("hips", (0, .56 + U, 0), lift([
    hips.solid(C.joint, "joint"), cyl((0, .58, 0), (0, .72, 0), .115, C.joint, n=10, mat="joint", bevel=.01),
    ring((0, .605, 0), Y, .125, .03, .035, n=14)]))
# skirt of five panels: orange in the middle of the back and of the front
def panel(deg, w, l, col, out=.165):
    p = box((0, .47, out), (w, l, .05), col, .014, top=(.74, 1), rot=(X, -20))
    return turn(p, Y, deg)
rig.node("hips", (0, 0, 0), lift([panel(0, .16, .25, ORANGE), panel(180, .15, .22, ORANGE)] + [panel(s * d, .17, .21, CREAM, .175) for s in (1, -1) for d in (50, 100, 142)]))

chest = lathe((0, 0, 0), Y, [(.135, .68), (.2, .73), (.272, .855), (.282, .945), (.21, 1.01), (.1, 1.03)], 12).deform(squash(.78))
def cg(r, c, p):
    if r < 0 or r > 4: return None
    if c in (0, 1, 11) and r in (1, 2): return ("back",)
    return ("low", c // 2) if r == 0 else ("mid", (c + 10) // 2 % 6 if c % 2 == 0 else (c - 1) // 2) if r in (1, 2) else ("top", (c + 1) // 3 % 4)
rig.node("chest", (0, .68 + U, 0), lift([
    armour(chest, lambda k: DARK if k[0] == "back" else CREAM, cg, core=.012, **FINE),
    strip((0, .71, .162), Z, .13, .06, C.light, rim=.016, thick=.012),
    plate(poly(6, .055, 30), (0, .86, .205), Z, .03, ORANGE, .01), plate(poly(6, .034, 30), (0, .86, .225), Z, .018, C.light, .004, mat="glow"),
    # front: round heart of light
    ring((0, .85, -.226), Z, .05, .022, .035, n=12), plate(poly(12, .052), (0, .85, -.226), -Z, .012, C.light, .004, mat="glow"),
    both(joint((.25, .93, 0), X, .06, .1, cap=False))]), parent="hips")
# scarf: a fat uneven red roll around the neck; the cape itself is made in code from here
scarf = [V(((.225 + .012 * math.cos(3 * a)) * math.sin(a), 1.035 + .014 * math.sin(2 * a + 1) - .02 * math.cos(a) * -1, .205 * math.cos(a))) for a in (2 * PI * i / 20 for i in range(21))]
rig.node("chest", (0, 0, 0), lift([sweep(scarf, [(.06, .05)] * 2, 20, poly(8), smooth=0, caps=False).solid(C.cape, "paint", True),
                              ball((.17, 1.03, .16), (.065, .055, .055), C.cape, "paint", 8)]))

# ---------------------------------------------------------------- head
HC = V((0, 1.27, 0))
skull = dome(HC, (.325, .272, .315), 16, 8, boxy=.12)
front = lambda r, c: r in (3, 4) and 5 <= c <= 11
def hg(r, c, p):
    if front(r, c): return None
    if r < 1: return ("chin", 0)
    if r in (1, 2): return ("jaw", (c + 1) // 2 % 8)
    if r in (3, 4): return ("mid", (c + 2) // 4 % 4) if c not in (4, 12) else ("mid", 1 if c == 4 else 3)
    return ("top", (c // 4) % 4)
rig.node("head", NECK, top([
    armour(skull, CREAM, hg, core=.01, vary=.05, facet=.03, **FINE),
    skull.grow(.012).solid(C.ink, "gloss", True, only=lambda r, c, p: front(r, c)),
    cyl((0, .98, 0), (0, 1.06, 0), .13, C.joint, n=12, mat="joint")]), parent="chest")
# ears: orange drums with a light in the middle
E = V((.325, 1.26, 0))
rig.node("head", (0, 0, 0), top(both([cyl(E - X * .04, E + X * .02, .115, C.joint, n=14, mat="joint"), cyl(E, E + X * .075, .15, ORANGE, r1=.125, n=14, bevel=.018),
                                  ring(E + X * .075, X, .078, .022, .022, ORANGE, "paint", 14), plate(poly(14, .08), E + X * .07, X, .02, C.light, .006, mat="glow")])))
# crest: five orange blocks over a dark rail, from the forehead down the back of the head
def block(a0, a1, h0, h1, r=.268, w=.16, col=ORANGE):
    q = lambda a, k: ((r + k) * 1.1 * math.cos(a), (r + k) * math.sin(a))
    a0, a1 = math.radians(a0), math.radians(a1)
    return plate([q(a0, 0), q(a0, h0), q(a1, h1), q(a1, 0)], HC - X * w / 2, X, w, col, .014, Y, back=True)
hs = [.09, .15, .175, .17, .145, .1]
at = [52, 75, 97, 119, 141, 163]
rig.node("crest", topv(HC), top([block(at[i], at[i + 1] - 1.6, hs[i], hs[i + 1], col=shade(ORANGE, 1 - .05 * (i % 2))) for i in range(5)] + [block(47, 168, .022, .022, .262, .19, C.joint)]), parent="head")
# eyes on the visor: open ones and happy arcs (the code shows one pair)
for s, n in ((1, "R"), (-1, "L")):
    d = V((s * .36, .02, -1)).normalized()
    o = HC + V((d.x * .335, .0, d.z * .335))
    rig.node(f"eye_{n}", topv(o), top(plate([(q[0] * .042, q[1] * .066) for q in poly(14)], o, d, .012, C.light, .003, mat="glow")), parent="head")
    rig.node(f"glad_{n}", topv(o), top(arc(o - Y * .03, d, .055, .026, 20, 160, .012, C.light, mat="glow", bevel=.003)), parent="head")

# ---------------------------------------------------------------- arms: pivot at the shoulder / elbow / wrist, hanging down
S, LU, LF = V((.3, .935 + U, 0)), .35, .35
OCT8 = poly(8)
def sleeve(o, prof, col, n=10, **kw):
    return armour(lathe(o, -Y, prof, n), col, lambda r, c, p: None if r < 0 or r >= len(prof) - 1 else ("s", (c + 1) // 5 % 2), core=.008, **{**FINE, **kw})
rig.pair("arm", S, [ball(S, .085, C.joint, n=10), cyl(S, S - Y * LU, .048, C.joint, n=8, mat="joint", bevel=.01),
                    armour(dome(S + V((.012, .005, 0)), (.13, .115, .125), 10, 5, lat0=-20), CREAM, lambda r, c, p: ("c", 0) if r < 4 else ("t", 0), core=.01, **FINE),
                    ring(S - Y * .185, Y, .046, .032, .05, ORANGE, "paint", 10), ring(S - Y * .25, Y, .046, .016, .022, C.bronze, n=10)])
L = S - Y * LU
rig.pair("fore", L, [ball(L, .062, C.joint, n=10), cyl(L, L - Y * LF, .046, C.joint, n=8, mat="joint", bevel=.01),
                     sleeve(L, [(.066, .055), (.094, .085), (.108, .225), (.094, .275), (.07, .28)], CREAM), ring(L - Y * .282, Y, .056, .03, .03, ORANGE, "paint", 12),
                     # shield emitter on the outside of the gauntlet
                     plate(poly(6, .062, 30), L + V((.092, -.18, 0)), X, .026, ORANGE, .008, up=Y), plate(poly(6, .036, 30), L + V((.114, -.18, 0)), X, .014, C.light, .004, up=Y, mat="glow")])
W = L - Y * LF
def fist(o):
    """closed around a vertical handle; knuckles away from the arm"""
    return [box(o, (.115, .125, .12), C.joint, .03, mat="joint")] + [box(o + V((0, y, -.062)), (.105, .029, .05), DARK, .01, mat="joint") for y in (-.047, -.016, .016, .047)] + [box(o + V((-.055, .02, -.02)), (.035, .05, .09), DARK, .012, mat="joint")]
rig.pair("hand", W, fist(W))

# ---------------------------------------------------------------- legs
H, LT, LS = V((.125, .612, 0)), .24, .24
rig.pair("thigh", H, [ball(H, .078, C.joint, n=10), cyl(H, H - Y * LT, .06, C.joint, n=8, mat="joint", bevel=.01),
                      ring(H - Y * .1, Y, .058, .018, .025, DARK, "joint", 10),
                      armour(dome(H + V((.025, -.03, 0)), (.105, .1, .115), 10, 5, lat0=-25), CREAM, lambda r, c, p: ("t", 0), core=.01, **FINE)])
K = H - Y * LT
rig.pair("shin", K, [ball(K, .066, C.joint, n=10), cyl(K, K - Y * LS, .055, C.joint, n=8, mat="joint", bevel=.01),
                     sleeve(K, [(.078, .02), (.1, .035), (.118, .1), (.132, .165), (.108, .172)], CREAM, 10),
                     # knee pad, turned forwards
                     armour(dome(K + V((.004, -.005, -.062)), (.074, .08, .05), 8, 4).deform(lambda p: p), ORANGE, lambda r, c, p: ("k", 0) if p.z < K.z - .06 else None, core=.006, gap=.0, h=.012, bevel=.01, sink=.015)])
A = K - Y * LS
boot = dome(A + V((0, -.07, -.045)), (.142, .15, .2), 12, 6, lat0=0, boxy=.1)
sole = lathe(A + V((0, -.07, -.045)), -Y, [(1, 0), (1.04, .012), (1.04, .055), (.98, .062)], 12).deform(lambda p: V((A.x + (p.x - A.x) * .142, p.y, A.z - .045 + (p.z - A.z + .045) * .2)))
rig.pair("foot", A, [armour(boot, ORANGE, lambda r, c, p: None if r < 0 or r > 4 else ("toe", 0) if p.z < A.z - .09 else ("heel", 0), core=.008, **FINE),
                     sole.solid(DARK, "joint"), ring(A + Y * .055, Y, .07, .045, .035, C.joint, "joint", 12),
                     strip(A + V((0, -.075, .152)), Z, .1, .034, C.light, rim=.01, thick=.012),
                     plate(poly(6, .058, 30), A + V((0, -.1315, -.02)), -Y, .008, C.light, .003, mat="glow")])      # light under the sole, seen when he jumps

# ---------------------------------------------------------------- sword handle
G = V((3, 1, 0))
guard = lathe(G, Y, [(.06, -.085), (.15, -.07), (.17, -.045), (.17, -.012), (.12, .012), (.0, .012)], 12)
rig.node("hilt", G, [
    guard.solid(DARK, "joint"), ring(G - Y * .03, Y, .162, .026, .042, C.bronze, n=20),
    cyl(G - Y * .34, G - Y * .06, .034, C.joint, n=10, mat="joint", bevel=.005),
    [ring(G - Y * y, Y, .03, .014, .02, ORANGE, "paint", 10) for y in (.095, .285)],
    ball(G - Y * .37, .062, C.bronze, "metal", 12), ring(G - Y * .37, Y, .05, .022, .026, DARK, "joint", 12), plate(poly(8, .03), G - Y * .425, -Y, .01, C.light, .003, mat="glow"),
    box(G + Y * .045, (.17, .08, .06), DARK, .015, top=(.6, 1), mat="joint")])

# ---------------------------------------------------------------- won parts
# claw shield, authored aside (x = -3): face to -x, claw opening upwards; the code hangs it on the left forearm
SH = V((-3, 1, 0))
at2 = lambda u, w: SH + V((0, -u * 1.1, w * 1.1))
GREEN = lambda k: shade(C.crab, 1.15 if k % 2 else .95)
disc = dome((0, 0, 0), (.23, .08, .23), 12, 4, lat0=-20).turn(Z, 90).deform(lambda p: p + SH)
rig.node("shield", SH, [
    armour(disc, C.crab, lambda r, c, p: (0, c // 2) if r < 3 else (1, 0), core=.01, **FINE),
    hexplate(SH - X * .07, -X, .115, thick=.03),
    horn([at2(-.05, .16), at2(-.23, .25), at2(-.42, .17), at2(-.5, .02)], [(.05, .085), (.05, .095), (.035, .06), 0], GREEN, 8, OCT, per=3, **THIN),
    horn([at2(-.05, -.16), at2(-.22, -.25), at2(-.36, -.19), at2(-.42, -.09)], [(.05, .08), (.045, .08), (.035, .05), 0], GREEN, 6, OCT, per=3, **THIN),
    horn([at2(.1, .1), at2(.27, .15), at2(.38, .06)], [(.045, .07), (.035, .055), 0], GREEN, 4, OCT, per=4, **THIN),
    [bolt(at2(u, w) - X * .045, -X, .026) for u, w in ((.12, -.13), (.12, .13), (-.14, .0))],
    cyl(SH, SH + X * .09, .05, C.joint, n=8, mat="joint")], parent=None)
# beetle horns on both sides of the crest
PURPLE = lambda k: shade(C.beetle, 1.1 if k % 2 else .95)
h0 = HC + V((.17, .19, .03))
rig.node("horns", topv(HC), top(both([ring(h0, (.6, .8, 0), .03, .045, .05, C.beetleGold, n=12),
    horn([h0, h0 + V((.11, .06, .02)), h0 + V((.17, .17, .0)), h0 + V((.1, .29, -.03))], [.058, .062, .046, 0], PURPLE, 8, per=3, **THIN),
    horn([h0 + V((.14, .12, 0)), h0 + V((.08, .17, -.01)), h0 + V((.05, .2, -.01))], [.032, .024, 0], C.beetle, 3, per=3, **THIN)])), parent="head")
# scorpion tail: from the belt, low and to the right, curling up
T = [V(q) + Y * U for q in ((.05, .6, .17), (.2, .55, .29), (.37, .58, .33), (.5, .7, .33), (.54, .85, .31))]
rig.node("tail", T[0], [horn(T, [.052, .06, .06, .054, .05], lambda k: shade(C.scorpion, 1.15 if k % 2 else .95), 6, OCT, gap=.03, h=.02, bevel=.012, sink=.02),
                        strip(T[2] + V((-.02, .015, .066)), (0, .1, 1), .06, .03, C.block, up=(-.5, 1, 0), rim=.01, thick=.01)], parent="hips")
rig.node("tailtip", T[4], [ball(T[4], .055, C.joint, n=10), armour(dome(T[4] + V((-.02, .075, 0)), (.078, .085, .075), 8, 4), C.scorpion, lambda r, c, p: (0, 0), core=.008, **FINE),
                           horn([T[4] + V((-.03, .13, 0)), T[4] + V((-.12, .2, 0)), T[4] + V((-.21, .13, 0))], [.05, .038, 0], C.scorpionYellow, 4, per=4, **THIN)], parent="tail")
# little dragon wings on the shoulder blades
w0 = V((.09, .92 + U, .2))
tips = [V(q) + Y * U for q in ((.42, 1.1, .3), (.56, .93, .33), (.47, .76, .31), (.3, .68, .27))]
def web(a, b, c, t=.008):
    n = (b - a).cross(c - a).normalized() * t
    return Part([a + n, b + n, c + n, a - n, b - n, c - n], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], shade(C.dragonGold, 1.25))
wing = [joint(w0, Z, .045, .05, C.dragonGold)]
for a, b in zip(tips, tips[1:]):
    m = (a + b) / 2 * .8 + w0 * .2
    wing += [web(w0, m, a), web(w0, b, m)]
wing += [tube([w0, w0.lerp(q, .5) + Y * .015, q], [.02, .014, .006], C.dragonGold, "metal", 6, 4) for q in tips]
rig.pair("wing", w0, wing, parent="chest")
rig.export(ao=.35, path=os.path.join(OUT, "act", "hero.glb"))
