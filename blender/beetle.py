"""Level 3: the purple stag beetle, a stubborn bull of a bug with two toothed horns like a crescent -> public/models/joc/beetle.glb
    /opt/homebrew/bin/blender -b -P blender/beetle.py
Game axes (x right on the screen, y up, z to the camera), see kit.py. Rest pose: standing square, looking straight at the hero.
Legs hang on the ROOT, not on the body: src/joc/art/beetle.ts plants the feet and solves the knees.
The 13 loose pieces of armour (LOOSE in beetle.ts) are nodes of their own, so that they can fly off."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

PURPLE, DEEP, LILAC = "#6E3798", "#4B2370", "#8E5ABE"
DARK, GREY, GOLD = "#37323F", "#5B5464", "#E0A22E"
rig = Rig("beetle")


def one(parts):
    """everything in the `paint` material: one draw call per node"""
    out = flat(parts)
    for p in out:
        if p.mat in ("joint", "metal"):
            p.mat = "paint"
    return out


# ---------------------------------------------------------------- body: dark hull, wing cases, shoulder shield
HULL = V((0, 2.3, -1.05))
hull = dome((0, 0, 0), (2.0, 1.75, 1.4), 14, 7).turn(X, 90).deform(lambda p: p + HULL)
rig.node("body", (0, 2.1, -.5), one([
    hull.plates(lambda k: GREY if k[1] % 2 else DARK, lambda r, c, p: (r // 2, c // 2) if p.y < 2.0 else None, h=.07, gap=.07),
    hull.solid(shade(DARK, .7)),
    # ribbed neck between shield and head
    [ring((0, 2.62, z), Z, r - .2, .26, .2, GREY if i % 2 else DARK, n=14) for i, (z, r) in enumerate(((.45, 1.35), (.68, 1.2), (.9, 1.05)))],
    cyl((0, 2.62, -.2), (0, 2.62, 1.1), .95, DARK, n=12),
    both([ball(p, .44, DARK, n=10) for p in ((1.35, 1.75, .55), (1.75, 1.8, -.75), (1.45, 1.75, -1.95))]),
]))
# wing cases: half a dome on each side of the middle line
cols = 16
wing = dome((0, 0, 0), (2.75, 2.1, 1.98), cols, 7).turn(Y, 180 / cols).turn(X, 90).deform(lambda p: V((p.x, p.y * (1 if p.y > 0 else .9), p.z)) + V((0, 2.32, -1.12)))
lat = lambda p: math.degrees(math.atan2(p.x / 2.75, (p.y - 2.32) / 1.98))      # 0 = top, 90 = right side


def case(r, c, p):
    a = lat(p)
    if a < 0 or a > 118 or r > 5:
        return None
    return ("side", 2 if r > 3 else r // 2) if a > 58 else ("top", 2 if r > 3 else r // 2)


# (rows grow from the back, z < 0, to the front)
zs = [p.z for p in wing.v]
hue = {"top": PURPLE, "side": shade(PURPLE, .86)}
front = lambda k: k[0] == "side" and k[1] == 2
inner = wing.grow(-.05).solid(lambda r, c, p: mix(DARK, LILAC, .3) if r % 2 else shade(DARK, .8), only=lambda r, c, p: 0 < lat(p) < 118 and r <= 5)
rig.pair("wing", (.25, 3.95, .1), one([
    wing.plates(lambda k: hue[k[0]], lambda r, c, p: None if (k := case(r, c, p)) is None or front(k) else k, h=.13, bevel=.07, gap=.07, facet=.09), inner]), parent="body")
rig.pair("wingplate", (2.0, 2.6, -.2), one(wing.plates(shade(PURPLE, .95), lambda r, c, p: k if (k := case(r, c, p)) and front(k) else None, h=.17, bevel=.07, gap=.07, facet=.09)), parent="wing")

# shoulder shield: a flared arch of three big plates on each side
arch = lathe((0, 0, 0), Z, [(2.76, -.7), (2.84, -.3), (2.6, .28), (1.95, .72)], 16, False).deform(lambda p: V((p.x, p.y * .8, p.z)) + V((0, 2.42, .12)))
ang = lambda p: math.degrees(math.atan2(p.x, (p.y - 2.42) / .8))


def shield(i):
    return lambda r, c, p: i if (0, 48, 88)[i] < ang(p) < (48, 88, 126)[i] else None


for i in range(3):
    m = [(1.0, 4.3, .2), (2.4, 3.3, .2), (2.5, 2.0, .2)][i]
    rig.pair(f"shield{i}", m, one(arch.plates((PURPLE, PURPLE, shade(PURPLE, .85))[i], shield(i), h=.16, bevel=.08, gap=.07, facet=.09)), parent="body")
rig.node("body", (0, 0, 0), one([arch.grow(-.06).solid(lambda r, c, p: mix(DARK, LILAC, .3) if r == 1 else shade(DARK, .8), only=lambda r, c, p: abs(ang(p)) < 112), both([bolt((2.32, 3.1, .78), (.5, .3, .8), .15, GOLD)])]))

# ---------------------------------------------------------------- head
E = V((.76, 2.86, 1.66))                         # eye
skull = dome((0, 2.78, 1.2), (1.32, 1.02, .8), 12, 6, boxy=.22)
face = lambda o, n, pts, th, col, bv=.07: plate(pts, o, n, th, col, bv)
rig.node("head", (0, 2.62, .75), one([
    armour(skull, lambda k: DARK if (k[0] + k[1]) % 2 else shade(DARK, 1.12), lambda r, c, p: (r // 2, c // 2), h=.06, gap=.05),
    # purple forehead between the eyes, running down to the nose
    face((0, 3.2, 1.86), (0, .42, 1), [(-.3, -.62), (.3, -.62), (.44, -.3), (.72, .42), (.62, .56), (-.62, .56), (-.72, .42), (-.44, -.3)], .2, PURPLE, .08),
    # sockets: chunky dark rings, open towards the nose
    both([ring(E - Z * .08, (.12, 0, 1), .5, .17, .42, shade(DARK, 1.05), n=10, bevel=.06), cyl(E - Z * .6, E - Z * .2, .55, C.ink, n=10)]),
    # snout and cheeks
    box((0, 2.42, 2.0), (.62, .34, .46), GREY, .09, (.8, .8)), both([box((.98, 2.2, 1.62), (.6, .32, .5), GREY, .1, (1.1, 1), rot=(Z, 24)), bolt((1.42, 2.86, 1.25), (1, 0, .5), .13, GOLD)]),
    # roof of the mouth
    plate([(math.cos(q) * .5, math.sin(q) * .52) for q in (PI + PI * i / 8 for i in range(9))], (0, 2.26, 1.5), Z, .24, "#2A1520", .03),
    both(horn([(.5, 2.42, 1.95), (.6, 2.24, 2.12), (.5, 2.0, 2.16)], [.15, .15, .06], shade(GREY, 1.15), 2, poly(6))),
]), parent="body")
rig.node("crown", (0, 3.75, 1.4), one([
    face((0, 3.86, 1.36), (0, 1, .55), [(-.7, -.36), (.7, -.36), (.84, .1), (.56, .5), (-.56, .5), (-.84, .1)], .2, LILAC, .08),
    face((0, 3.95, 1.28), (0, 1, .55), rect(.6, .4, .1), .2, PURPLE, .06)]), parent="head")
rig.node("jaw", (0, 2.3, 1.2), one([
    arc((0, 2.24, 1.7), Z, .44, .2, 186, 354, .34, GREY, seg=8, bevel=.07), arc((0, 2.14, 1.72), Z, .17, .2, 180, 360, .2, "#E0708A", seg=6, bevel=.05)]), parent="head")

eye = eyeball(E, .5, "#33294A", size=1.02, glint=False)
g = (Z + X * -.3 + Y * .34).normalized()
eye.append(plate(poly(8, .085), E + g * .488, g, .02, C.white, .008, mat="gloss"))
g = (Z + X * .22 - Y * .2).normalized()
eye.append(plate(poly(6, .04), E + g * .492, g, .015, C.white, .006, mat="gloss"))
rig.pair("eye", E, eye, parent="head")
rig.pair("lid", E, eyelid(E, .5, DEEP), parent="head")
rig.pair("low", E, turn(eyelid(E, .5, DEEP), Z, 180, E), parent="head")
# brow: a heavy wedge that dives to the nose
brow = box((0, 0, 0), (1.22, .3, .36), PURPLE, .09, (.9, .8))
rig.pair("brow", E + V((0, .3, .42)), turn(move(deform(brow, lambda p: V((p.x, p.y * (1 + .25 * p.x), p.z))), E + V((.02, .36, .4))), Z, 27, E + V((0, .3, .42))), parent="head")

# ---------------------------------------------------------------- horns
PATH = [(.92, 3.2, 1.0), (1.5, 3.36, 1.05), (2.35, 3.68, 1.15), (2.98, 4.45, 1.3), (2.86, 5.3, 1.45), (2.2, 5.88, 1.6), (1.18, 6.08, 1.75)]
RAD = [(.3, .3), (.36, .33), (.52, .4), (.64, .44), (.62, .42), (.46, .32), (.17, .15)]
SEC = [(-1, -.22), (-1, .22), (-.3, 1), (.62, .66), (1, .16), (1, -.16), (.62, -.66), (-.3, -1)][::-1]   # x < 0 = outer edge, y = to the camera
SEG = 12
body = sweep(PATH, RAD, SEG, SEC, Z, 2)


def horncol(k):
    return {"o": PURPLE, "i": DEEP, "b": shade(DEEP, .8)}[k[1]] if k[0] != "cap" else LILAC


mids = curve(PATH, SEG + 1, 2)


def hornplate(r, c, p):
    if r < 0 or r >= SEG:
        return ("cap", r)
    q = min(range(SEG), key=lambda i: (mids[i].lerp(mids[i + 1], .5) - p).length)
    a, t = mids[r].lerp(mids[r + 1], .5), (mids[r + 1] - mids[r]).normalized()
    out = (p - a).dot(V((t.y, -t.x, 0)))         # right of the way we go = outer side
    return (r // 4, "b" if p.z - a.z < -.12 else "o" if out > -.02 else "i")


def tooth(t, l, r, rise=.12):
    """chamfered thorn on the inner edge at share t of the horn"""
    i = t * SEG
    a, b = mids[int(i)], mids[int(i) + 1]
    d, o = (b - a).normalized(), a.lerp(b, i % 1)
    n, w = V((-d.y, d.x, 0)).normalized(), along([k[0] for k in RAD], t)
    e = V((d.x, d.y, 0)).normalized()
    pts = [o + n * w * .45 - e * r * 1.2, o + n * w * .45 + e * r, o + n * (w + l) + e * (rise + .06), o + n * (w + l) + e * (rise - .06)]
    th = along([k[1] for k in RAD], t) * 1.15
    return plate([(q.x, q.y) for q in pts], (0, 0, o.z - th * .5 + .04), Z, th, shade(PURPLE, 1.08), .07, back=True)


rig.pair("horn", (.95, 3.2, 1.0), one([
    body.plates(horncol, hornplate, gap=.025, h=.05, bevel=.05, sink=.04, facet=.08, vary=.05), body.grow(-.02).solid(shade(DARK, .9)),
    tooth(.3, .4, .24, -.3), tooth(.52, .56, .32, -.12), tooth(.77, .42, .22, .12),
    ball((.95, 3.2, 1.0), .46, DARK, n=10), ring((1.08, 3.24, 1.02), (1, .22, .05), .34, .16, .2, GOLD, n=12)]), parent="head")
rig.pair("cuff", (1.5, 3.4, 1.05), one(sweep([(1.24, 3.29, 1.03), (1.55, 3.38, 1.06), (1.98, 3.52, 1.1)], [(.42, .42), (.47, .47), (.56, .5)], 2, poly(8), Z, 1).plates(LILAC, lambda r, c, p: 0 if 0 <= r < 2 else None, h=.07, bevel=.05, gap=0)), parent="horn")
# golden light that climbs the horn during the windup (beetle.ts draws as much of it as the attack has progressed)
vein = [p + V((0, 0, along([k[1] for k in RAD], i / SEG) + .055)) - V((-(mids[min(i + 1, SEG)] - mids[max(i - 1, 0)]).normalized().y, (mids[min(i + 1, SEG)] - mids[max(i - 1, 0)]).normalized().x, 0)) * along([k[0] for k in RAD], i / SEG) * .3 for i, p in enumerate(mids)]
rig.pair("vein", (.95, 3.2, 1.0), sweep(vein[1:], [(.07, .04), (.12, .05), (.13, .05), (.1, .04), (.04, .03)], 22, poly(4), Z, 1).solid(C.block, "glow"), parent="horn")
rig.pair("horntip", mids[-1], (), parent="horn")

# ---------------------------------------------------------------- legs: hip, knee, toe. thighX and shinX are moved by code
LEGS = {"A": ((1.35, 1.75, .55), (2.72, 2.02, 1.4), (3.3, 0, 2.1), .98),
        "B": ((1.75, 1.8, -.75), (3.72, 2.3, -.6), (4.78, 0, -.35), .95),
        "C": ((1.45, 1.75, -1.95), (3.1, 2.1, -2.0), (4.05, 0, -2.5), .84)}
for n, (h, k, f, w) in LEGS.items():
    h, k, f = V(h), V(k), V(f)
    face_ = (V((0, 0, 1)) if n != "C" else V((.3, 0, 1))).normalized()
    a, m = h.lerp(k, .14), h.lerp(k, .8)
    thigh = [limb(a, m, (.3 * w, .34 * w), (.36 * w, .4 * w), GREY, 2, h=.06, gap=.08), ball(k, .42 * w, DARK, n=10),
             cyl(k - face_ * .5 * w, k + face_ * .5 * w, .36 * w, shade(GREY, .9), n=8, smooth=False, bevel=.07), ring(k + face_ * .49 * w, face_, .17 * w, .1, .1, shade(DARK, .9), n=10), bolt(k + face_ * .5 * w, face_, .2 * w, GOLD)]
    rig.pair("thigh" + n, h, one(thigh) if n != "A" else [*one(thigh[:-1]), thigh[-1]])
    d = (f - k).normalized()
    side = V((1, 0, 0)) if n != "A" else V((.7, 0, .7))
    bow = lambda t, b: k.lerp(f, t) + (side - d * side.dot(d)).normalized() * b
    up = (side - d * side.dot(d)).normalized()
    guard = sweep([bow(.03, .12), bow(.2, .2), bow(.42, .17), bow(.64, .02)], [(.36 * w, .32 * w), (.52 * w, .45 * w), (.53 * w, .46 * w), (.45 * w, .42 * w)], 3, OCT, up, 1)
    gp = one(guard.plates(PURPLE, lambda r, c, p: 0, h=.1, bevel=.08, gap=0, facet=.08))
    foot = sweep([bow(.5, .06), bow(.64, .02), bow(.8, .02), bow(1, 0)], [(.34 * w, .32 * w), (.36 * w, .34 * w), (.32 * w, .3 * w), (.2 * w, .2 * w)], 3, OCT, up, 0).plates(GREY, lambda r, c, p: 0, h=.02, bevel=.06, gap=0)
    bone = sweep([k, bow(.3, .06), bow(.62, 0)], [.22 * w, .26 * w, .3 * w], 2, OCT, up, 0).plates(DARK, lambda r, c, p: r, h=.02, gap=.05)
    rig.pair("shin" + n, k, one([foot, bone]) + ([] if n == "A" else gp))
    if n == "A":
        rig.pair("guard", bow(.3, .2), gp, parent="shinA")
    rig.pair("toe" + n, f, (), parent="shin" + n)
rig.export()
