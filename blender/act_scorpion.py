"""The scorpion of the action level (src/act): seen from all sides, a glass battery in each flank, a glowing tail root, a core behind shutters
-> public/models/joc/act/scorpion.glb
    /opt/homebrew/bin/blender -b -P blender/act_scorpion.py
Game axes (x right, y up, the scorpion looks along +z), see kit.py. Final size: no scaling in code.
Loose pieces laid by src/act/art/scorpion.ts every frame: legs (thigh, shin; two-bone IK to planted feet), the tail (ONE segment `seg`,
drawn many times, and `tip`, both authored straight up along +y). Battery cells, tail lamps, hose, halos and sparks are made in code."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

BLUE, NAVY, YEL, INK, STEEL, LAMP, PALE = "#3F4CC4", "#2C3490", "#FFAE12", "#23242C", "#4A4C5C", "#FFC93A", "#A9AEC2"
rig = Rig("act/scorpion")
material("glass", 0, .05, 0, .3)


def one(parts):
    """dark and bronze pieces join the paint material: one draw call per node instead of three"""
    out = flat(parts)
    for p in out:
        if p.mat not in ("glow", "glass"):
            p.mat = "paint"
    return out


def _out(v, q):
    n = V((0, 0, 0))
    for i in range(1, len(q) - 1):
        n += (v[q[i]] - v[q[0]]).cross(v[q[i + 1]] - v[q[0]])
    return n


def shell(pts, faces, col, both_sides=True, **kw):
    """Armour plates over hand-placed corners. faces: (key, corner names), '-a' = mirrored corner; each face is a plate."""
    flip = lambda q: q[1:] if q[0] == "-" else "-" + q
    names = sorted({r for _, f in faces for q in f for r in ((q, flip(q)) if both_sides else (q,))})
    at = lambda q: V(pts[q]) if q[0] != "-" else V((-pts[q[1:]][0], *pts[q[1:]][1:]))
    v, F, cell, c = [at(q) for q in names], [], [], V((0, 3.4, .2))
    for k, f in faces:
        for m in ((0, 1) if both_sides else (0,)):
            ids = [names.index(flip(q) if m else q) for q in f]
            if set(ids) in [set(x) for x in F]:
                continue
            mid = sum((v[i] for i in ids), V((0, 0, 0))) / len(ids)
            F.append(tuple(ids if _out(v, ids).dot(mid - c) > 0 else ids[::-1])), cell.append((k, m))
    s = Skin.__new__(Skin)
    s.v, s.f, s.cell = v, F, cell
    return s.plates(col, **kw)


def scrape(o, n, r=.12, up=None):
    """bare metal where the paint is gone"""
    k = random.randrange(5, 8)
    return plate([(math.cos(a) * r * random.uniform(.5, 1.5), math.sin(a) * r * random.uniform(.25, .7)) for a in (2 * PI * i / k for i in range(k))], o, n, .012, PALE, .002, up)


def stripes(a, b, up, n, w, thick, k=7):
    """hazard band from a to b (slanted yellow and black bars), facing n"""
    a, b, u, l = V(a), V(b), V(up).normalized(), (V(b) - V(a)).length
    x = (b - a).normalized()
    s = l / k
    out = []
    for i in range(k):
        o = a + x * s * (i + .5)
        q = [(-s / 2 - s * .3, -w / 2), (s / 2 - s * .3, -w / 2), (s / 2 + s * .3, w / 2), (-s / 2 + s * .3, w / 2)]
        if x.dot(frame(n, u)[0]) < 0:
            q = [(-c, d) for c, d in reversed(q)]
        out.append(plate(q, o, n, thick, YEL if i % 2 == 0 else INK, .012, u))
    return out


# ================================================================ body
BAT, BR, BL = V((2.06, 2.02, -.32)), .6, .92                  # battery: middle, radius, half length (along z)
hole = lambda p: abs(p.x) > 1.0 and 1.25 < p.y < 2.75 and abs(p.z - BAT.z) < 1.15
thorax = dome((0, 2.15, -.4), (1.5, 1.2, 2.0), 14, 7)
rear = dome((0, 2.05, -2.05), (1.25, 1.02, 1.12), 12, 6)
TR, TA = V((0, 2.78, -2.72)), V((0, .85, -1)).normalized()     # root of the tail and the way it leaves the body
FAN, FN = V((0, 1.72, -3.06)), V((0, -.12, -1)).normalized()
near = lambda p, q, r: (p - q).length < r


def skin_of_thorax(r, c, p):
    return None if r == 0 or hole(p) else (r, (c + r % 2) // 2 % 7)


def skin_of_rear(r, c, p):
    return None if r == 0 or near(p, TR, .62) or near(p, FAN, .5) else (r, (c + r % 2) // 2 % 6)


rig.node("body", (0, 2.0, -.2), one([
    armour(thorax, lambda k: NAVY if k[0] < 2 else BLUE, skin_of_thorax, h=.1, gap=.08),
    armour(rear, lambda k: NAVY if k[0] < 2 else BLUE, skin_of_rear, h=.1, gap=.08),
    # a yellow spine from the neck to the tail
    [plate(rect(.52 - .05 * i, .5, .12), (0, y, z), n, .2, YEL if i != 1 else INK, .05, up=(0, 0, 1)) for i, (y, z, n) in enumerate(((3.38, -.55, (0, 1, -.05)), (3.3, -1.12, (0, 1, -.3)), (3.08, -1.66, (0, 1, -.55))))],
    # root of the tail: heavy collar, dark ball, bolts; the glowing ring between is its own node
    ring(TR - TA * .22, TA, .52, .38, .26, STEEL, n=18), bolts(TR - TA * .1, TA, .73, 8, .06, 22), ring(TR + TA * .24, TA, .46, .2, .14, NAVY, n=18), ball(TR + TA * .1, .54, INK, n=14),
    # behind: the fan in its housing, two tail lamps, a striped bumper
    ring(FAN, FN, .5, .17, .3, STEEL, n=18), ring(FAN + FN * .1, FN, .46, .07, .14, C.bronze, n=18), cyl(FAN - FN * .22, FAN - FN * .02, .52, INK, n=16), bolts(FAN + FN * .15, FN, .59, 6, .055),
    both([strip((.86, 1.9, -2.82), (.75, 0, -1), .2, .46, LAMP), tube([(.55, 1.05, -2.3), (.6, .95, -2.8)], .09, STEEL)]),
    sweep([(-1.05, 1.02, -2.62), (-.5, .92, -2.98), (.5, .92, -2.98), (1.05, 1.02, -2.62)], [(.1, .14), (.14, .19), (.14, .19), (.1, .14)], 10, OCT, Y, 1).plates(lambda k: YEL if k % 2 else INK, lambda r, c, p: max(0, min(9, r)), h=.02, gap=.01, sink=.12),
    # belly and chest: dark ribs, the well of the core
    dome((0, 1.72, 1.2), (1.16, .82, 1.12), 14, 7).solid(INK), [ring((0, 1.3 + i * .26, 1.15), Y, .92 + i * .09, .12, .12, STEEL, n=18) for i in range(3)],
    cyl((0, 1.4, 1.9), (0, 1.38, 2.36), .62, INK, n=16), ring((0, 1.38, 2.32), (0, -.04, 1), .5, .16, .2, STEEL, n=18), bolts((0, 1.38, 2.42), (0, -.04, 1), .59, 6, .05, 30),
    # front bumper: striped, scraped to the metal
    sweep([(-1.62, .74, 1.7), (-1.15, .76, 2.5), (0, .8, 2.86), (1.15, .76, 2.5), (1.62, .74, 1.7)], [(.1, .13), (.17, .2), (.19, .22), (.17, .2), (.1, .13)], 14, OCT, Y, 2).plates(lambda k: YEL if k % 2 else INK, lambda r, c, p: max(0, min(13, r)), h=.02, gap=.012, sink=.15, vary=.16),
    [scrape((x, y, z), (x * .35, .1, 1), .12) for x, y, z in ((-.9, .84, 2.8), (-.35, .76, 3.02), (.2, .86, 3.03), (.62, .76, 2.95), (1.05, .92, 2.72))],
    both([
        # the cradle of the battery: dark half pipe, big striped end caps, lips above and below
        [Part(q.v, [f[::-1] for f in q.f], q.fc, "paint", smooth=True, orient=False) for q in [lathe(BAT - Z * (BL + .1), Z, [(BR + .07, 0), (BR + .07, 2 * BL + .2)], 16, False).solid(INK, only=lambda r, c, p: p.x < BAT.x + .02)]],
        lathe(BAT - Z * (BL + .1), Z, [(BR + .15, 0), (BR + .15, 2 * BL + .2)], 16, False).solid(NAVY, only=lambda r, c, p: p.x < BAT.x + .02),
        [[cyl(BAT + Z * s * (BL + .02), BAT + Z * s * (BL + .3), BR + .17, YEL if s > 0 else BLUE, BR + .06, n=14, bevel=.07), ring(BAT + Z * s * (BL + .03), Z, BR + .02, .1, .12, STEEL, n=16),
          cyl(BAT + Z * s * (BL + .28), BAT + Z * s * (BL + .42), .34, STEEL, n=10), bolts(BAT + Z * s * (BL + .3), Z * s, .5, 6, .06),
          box((1.42, 2.0, BAT.z + s * (BL + .16)), (.7, .8, .3), NAVY, .08)] for s in (-1, 1)],
        plate(rect(1.9, .3, .1), (1.62, 2.66, BAT.z), (.45, 1, 0), .13, BLUE, .05, up=(1, 0, 0)), stripes((1.86, 1.36, BAT.z + .85), (1.86, 1.36, BAT.z - .85), (0, 1, 0), (1, -.35, 0), .22, .09, 8),
        # cables from the battery to the tail, a rod for lightning, pipes along the flank
        tube([BAT + V((0, .1, -BL - .38)), (1.95, 2.55, -1.95), (1.25, 2.95, -2.3), (.62, 2.9, -2.6)], .09, INK, seg=12), tube([BAT + V((-.16, -.12, -BL - .38)), (1.75, 2.1, -2.0), (1.1, 2.5, -2.65), (.6, 2.62, -2.75)], .07, C.bronze, seg=12),
        tube([BAT + V((-.05, .1, BL + .38)), (1.95, 2.45, 1.35), (1.3, 2.7, 1.35)], .09, INK, seg=8),
        cyl((1.02, 3.0, -1.15), (1.16, 3.3, -1.25), .2, STEEL, .16, n=10), cyl((1.16, 3.3, -1.25), (1.42, 3.95, -1.45), .055, C.bronze, n=8), [ring(V((1.16, 3.3, -1.25)).lerp(V((1.42, 3.95, -1.45)), t), (.26, .65, -.2), .04, .1, .07, PALE, n=10) for t in (.15, .32, .49)], ball((1.44, 4.0, -1.46), .13, YEL, n=10),
        # roots of arm and legs, with short pistons
        joint((1.38, 2.2, 1.42), (.5, 0, 1), .36, .5), joint((1.3, 1.72, .98), Z, .3, .44), joint((1.2, 1.75, -1.82), Z, .3, .44), joint((.92, 1.72, -2.42), (.5, 0, 1), .26, .4),
        ball((1.5, 2.85, 1.1), (.46, .4, .56), INK), bolt((1.62, 3.16, 1.3), (.3, 1, .4), .11),
        strip((1.14, 1.72, 1.86), (.75, -.25, 1), .32, .13, LAMP)])]))
rig.node("ring", TR, ring(TR + TA * .04, TA, .55, .27, .24, C.white, "glow", 22), parent="body")
hub = FAN + FN * .02
rig.node("fan", hub, one([cyl(hub, hub + FN * .1, .13, YEL, n=10)] + [turn(plate([(-.08, .1), (.05, .1), (.2, .42), (-.06, .44)], hub, FN, .035, PALE, .01), FN, 60 * i, hub) for i in range(6)]), parent="body")

# shoulder shells: big blue shields with a yellow rim; one comes off with its battery
sh = dome((0, 0, 0), (.7, .52, .92), 10, 4, lat0=-12).turn(Z, -28).turn(Y, 24).deform(lambda p: p + V((1.6, 2.98, 1.08)))
rig.pair("shoulder", (1.55, 2.9, 1.05), one([sh.plates(lambda k: YEL if k[0] == 0 else BLUE, lambda r, c, p: (0, c // 2) if r == 0 else (1, (c + 1) // 2 % 5) if r == 1 else (2, 0), h=.11, gap=.06), sh.grow(-.02).solid(INK)]), parent="body")
# hind shells over the legs, also loose
hs = dome((0, 0, 0), (.6, .42, .74), 10, 4, lat0=-12).turn(Z, -34).turn(Y, 150).deform(lambda p: p + V((1.28, 2.72, -1.98)))
rig.pair("fender", (1.2, 2.6, -1.95), one([hs.plates(lambda k: NAVY if k[0] == 0 else BLUE, lambda r, c, p: (0, c // 2) if r == 0 else (1, (c + 1) // 2 % 5) if r == 1 else (2, 0), h=.09, gap=.05), hs.grow(-.02).solid(INK)]), parent="body")

# batteries: glass with a pale rim, coils that go with it, and what is left afterwards
glass = lathe(BAT - Z * BL, Z, [(BR - .02, 0), (BR, .1), (BR + .02, BL), (BR, 2 * BL - .1), (BR - .02, 2 * BL)], 20, False)
rig.pair("battery", BAT, glass.solid("#FFFFFF", "glass", True), parent="body")
rig.pair("coil", BAT, one([[ring(BAT + Z * z, Z, BR + .015, .05, .09, STEEL, n=20) for z in (-.46, 0, .46)], cyl(BAT - Z * BL, BAT + Z * BL, .1, STEEL, n=8),
                           plate(rect(.5, .3, .08), BAT + V((BR + .03, 0, 0)), X, .05, YEL, .02, up=Y), plate([(.03, .11), (-.09, -.01), (-.01, -.01), (-.03, -.11), (.09, .01), (.01, .01)], BAT + V((BR + .08, 0, 0)), X, .02, INK, .002, up=Y)]), parent="body")
shard = lambda a, z, s, l: plate([(-.1, 0), (.1, 0), (.02, l)], BAT + V((math.cos(a) * BR, math.sin(a) * BR, z)), V((math.cos(a), math.sin(a), 0)), .03, "#BFE6F2", .008, up=Z * s)
wire = lambda *p: tube([BAT + V(q) for q in p], .045, C.bronze, n=5, seg=8)
rig.pair("wreck", BAT, one([[shard(math.radians(a), -BL * s, s, l) for a, s, l in ((-50, 1, .3), (-12, 1, .2), (30, 1, .34), (75, 1, .2), (-30, -1, .24), (10, -1, .36), (52, -1, .22))],
                            wire((0, 0, -BL), (.1, .1, -.5), (.35, .1, -.35), (.42, -.18, -.3)), wire((-.1, 0, BL), (.05, .2, .55), (.3, .25, .3), (.5, .1, .28)), wire((0, -.1, BL), (.1, -.2, .5), (.35, -.35, .5)),
                            # a plaster, because it will be all right
                            [plate(rect(.62, .2, .08), BAT + V((-.62, .02, .1)) + Z * 0, (1, .0, 0), .1 + .02 * i, "#F0C9A0", .02, up=(0, 1, .9 if i else -.9)) for i in (0, 1)]]), parent="body")

# the core in the chest and its two doors
CO, CN = V((0, 1.38, 2.3)), V((0, -.04, 1)).normalized()
rig.node("core", CO, dome(CO, (.45, .45, .24), 16, 8).solid(C.white, "glow", True), parent="body")
half = [(-.012, -.5), (.29, -.5), (.56, -.2), (.56, .2), (.29, .5), (-.012, .5)]
rig.pair("door", CO + V((.56, 0, .17)), one([plate(half, CO + CN * .12, CN, .1, YEL, .035, back=True), plate([(.1, -.42), (.24, -.42), (.5, .06), (.5, .2), (.44, .28)], CO + CN * .2, CN, .035, INK, .01),
                                            plate([(.04, -.05), (.3, .43), (.16, .43), (.04, .2)], CO + CN * .2, CN, .035, INK, .01), box(CO + V((.58, 0, .16)), (.1, .4, .12), STEEL, .03)]), parent="body")

# ================================================================ head: authored where the small scorpion has it, then moved to the front
HK, HO = .92, V((0, -.12, .78))
H = lambda parts: deform(parts, lambda p: p * HK + HO)
h_ = lambda p: V(p) * HK + HO
P = dict(a=(.52, 4.72, 1.08), b=(.64, 4.2, 1.6), b2=(.74, 3.78, 1.9), c=(.34, 3.42, 2.12), h=(.7, 4.66, 0), v=(1.4, 4.24, 1.06), g=(1.42, 4.0, .05), g2=(1.6, 3.1, .3), w=(1.55, 3.66, 1.3),
         d=(.33, 3.12, 2.28), t=(1.66, 3.9, 1.5), hb=(.6, 4.0, -.7))
E, R = V((.76, 3.06, 1.62)), .5
nose = loft([[V((x * w, y, z)) for x, z in ((-1, z0), (1, z0), (1.0, z1), (.55, z2), (-.55, z2), (-1.0, z1))] for y, w, z0, z1, z2 in
             ((2.42, .2, 1.4, 2.0, 2.14), (2.62, .27, 1.4, 2.12, 2.3), (3.0, .3, 1.4, 2.14, 2.36), (3.45, .36, 1.4, 2.04, 2.2))])
rig.node("head", h_((0, 3.0, .5)), one(H([
    dome((0, 3.35, .5), (1.38, 1.08, 1.3), 12, 8).solid(INK),
    shell(P, [("top", ["a", "-a", "-h", "h"]), ("front", ["b", "-b", "-a", "a"]), ("temple", ["a", "b", "v"]), ("side", ["a", "v", "g", "h"]), ("back", ["h", "-h", "-hb", "hb"]), ("ear", ["g", "v", "w", "g2"])],
          lambda k: BLUE, h=.12, gap=.05, bevel=.05, sink=.12),
    nose.plates(BLUE, lambda r, c, p: 0 if r in (-1, 0, 1) else 1, h=.05, gap=.05), nose.grow(-.03).solid(INK),
    plate(poly(6, .5, 30), (0, 3.8, 1.72), (0, .62, 1), .16, STEEL, .04), bolts((0, 3.87, 1.86), (0, .62, 1), .26, 3, .08),
    both([ring(E + V((0, 0, .1)), (.12, 0, 1), R * .98, .15, .36, STEEL, n=20), ring(E + V((0, 0, .2)), (.12, 0, 1), R * .97, .06, .3, C.bronze, n=20),
          ball((1.28, 2.72, 1.2), (.34, .34, .5), INK),
          # horns swept back: the silhouette of the big brother; neck cables
          cyl((1.05, 4.28, .62), (1.16, 4.44, .5), .26, STEEL, .24, n=10), horn([(1.12, 4.4, .55), (1.42, 4.86, .22), (1.5, 5.2, -.42), (1.36, 5.3, -1.0)], [.23, .22, .15, .03], lambda k: BLUE if k == 0 else YEL, 6, OCT, up=Z, per=2, tip=YEL, h=.04),
          tube([(.7, 3.2, -.5), (1.1, 2.9, -.9), (1.0, 2.6, -1.3)], .1, INK)]),
    dome((0, 2.5, 1.45), (.72, .3, .55), 10, 5).solid(INK),
    plate(rect(.62, .27, .08), (0, 4.56, 1.44), (0, .75, 1), .05, INK, .02)])), parent="body")
# all lamps that glare: forehead bar and a round one beside each eye
lamp = h_((1.6, 3.3, 1.36))
rig.node("lights", h_((0, 3.0, .5)), [H(plate(rect(.5, .15, .05), (0, 4.56, 1.46), (0, .75, 1), .06, C.white, .012, mat="glow")), both(dome(lamp, (.16, .16, .1), 12, 4).solid(C.white, "glow", True))], parent="head")
rig.node("head", (0, 0, 0), one(both([ring(lamp, (.15, 0, 1), .15, .08, .2, STEEL, n=14), cyl(lamp - V((.05, 0, .3)), lamp - V((0, 0, .02)), .2, INK, n=12)])))
rig.node("crown", h_((0, 3.8, 1.9)), one(H(shell({**P, "b": (.52, 4.2, 1.7), "b2": (.6, 3.8, 1.98), "c": (.26, 3.44, 2.24)}, [("gold", ["b", "b2", "c", "-c", "-b2", "-b"])], lambda k: YEL, h=.13, gap=.02, bevel=.07, sink=.14))), parent="head")
rig.pair("brow", h_((.95, 3.62, 1.7)), one(H(shell(P, [("in", ["b", "b2", "t", "v"]), ("mid", ["b2", "c", "d", "t"])], lambda k: BLUE, both_sides=False, group=lambda r, c, p: r, h=.13, gap=.03, bevel=.06, sink=.13))), parent="head")
s = lathe(E, Z, [(R * math.sin(math.radians(q)), R * math.cos(math.radians(q))) for q in (125, 80, 62, 46, 23, 20, 0)], 20)
eye = s.solid(lambda k, c, p: INK if k >= 5 else "#B85A08" if k == 4 else "#FFE04A" if k == 3 else "#FFC21E" if k == 2 else "#E08A10", "glow")
EP = h_(E)
rig.pair("eye", EP, H([eye, plate(poly(10, .085), E + V((-.13, .19, .455)), (-.25, .38, 1), .02, C.white, .005, mat="glow")]), parent="head")
rig.pair("lid", EP, one(H(eyelid(E, R, NAVY))), parent="head")
rig.pair("cheek", EP, one(H(turn(eyelid(E, R, NAVY), Z, 180, E))), parent="head")      # lower lid: up = a smile with the eyes
rig.pair("jaw", h_((.42, 2.7, 1.75)), one(H(horn([(.44, 2.78, 1.75), (.58, 2.46, 2.0), (.5, 2.24, 2.18), (.3, 2.12, 2.24)], [.22, .26, .2, .08], BLUE, 6, OCT, per=2, tip=YEL, h=.04))), parent="head")
rig.node("smile", h_((0, 2.36, 2.1)), H(arc((0, 2.74, 2.26), Z, .54, .11, 222, 318, .06, LAMP, mat="glow", seg=10)), parent="head")

# ================================================================ arms and claws, right side; they guard the front, clear of the batteries
S, W, W0 = V((1.45, 2.22, 1.48)), V((2.72, 2.38, 2.3)), V((3.05, 2.92, 1.4))
EL = S.lerp(W, .82) + V((.2, .02, .3))
en = V((.55, 0, 1)).normalized()
rig.pair("arm", S, one([limb(S.lerp(W, .1), S.lerp(W, .66), .31, .28, NAVY, 1, h=.06), tube([S, W], .24), ring(S.lerp(W, .72), W - S, .25, .1, .12, C.bronze), joint(S.lerp(W, .86), en, .31, .64),
                        plate(poly(6, .44, 30), EL, en, .13, YEL, .05), plate(poly(6, .24, 30), EL + en * .12, en, .07, BLUE, .03), bolts(EL + en * .12, en, .33, 6, .045, 30),
                        cyl(S + V((.1, -.3, .1)), S.lerp(W, .55) + V((0, -.34, 0)), .08, STEEL, n=8), cyl(S.lerp(W, .45) + V((0, -.33, 0)), S.lerp(W, .92) + V((0, -.24, 0)), .05, PALE, n=8)]), parent="body")
CM = Matrix.Rotation(math.radians(-32), 3, Y)
K = lambda parts: deform(parts, lambda p: W + CM @ ((p - W0) * 1.06))
k_ = lambda p: W + CM @ ((V(p) - W0) * 1.06)
path = [(3.1, 2.92, 1.4), (3.75, 3.42, 1.42), (4.5, 2.95, 1.5), (4.45, 1.8, 1.65), (3.5, .82, 1.95)]
claw = sweep(path, [(.4, .42), (.6, .6), (.7, .68), (.68, .62), (.56, .5), (.36, .34), (.03, .03)], 12, poly(8), Z)


def paint_claw(k):
    r, c = k
    return BLUE if r == "root" else STEEL if c == "o" else INK if r == "stripe" and c % 2 == 0 or r == "tip" else YEL


def cut_claw(r, c, p):
    if r < 2:
        return ("root", (c + 1) // 2 % 4)
    if r >= 11:
        return ("tip", 0)
    if 7 <= r and c in (1, 2):
        return ("stripe", r)
    return ((r - 2) // 3, "f" if c in (3, 4, 5) else "i" if c == 6 else "b" if c in (0, 7) else "o")


rig.pair("claw", W, one(K([armour(claw, paint_claw, cut_claw, h=.06, gap=.045), ball((3.72, 3.0, 1.42), .3, STEEL)])), parent="arm")
rig.pair("cap", k_((4.2, 2.9, 1.5)), one(K(claw.grow(.085).plates(BLUE, lambda r, c, p: (r // 3, 0) if c in (1, 2) and 1 <= r < 7 or c == 3 and 1 <= r < 3 else None, h=.08, gap=.05, sink=.1))), parent="claw")
rig.pair("thumb", k_((3.25, 2.55, 1.45)), one(K([ball((3.28, 2.55, 1.45), .3, STEEL), horn([(3.28, 2.55, 1.45), (3.62, 2.2, 1.55), (3.66, 1.7, 1.7), (3.3, 1.3, 1.85)], [.28, .27, .2, .03], lambda k: STEEL, 6, OCT, up=Z, per=2, tip=INK, h=.04)])), parent="claw")
rig.socket("grip_R", k_((3.72, 1.6, 1.75)), "claw_R"), rig.socket("grip_L", V((-1, 1, 1)) * k_((3.72, 1.6, 1.75)), "claw_L")
# ================================================================ legs: hip, knee, foot are read back in code; none stands before a battery
for i, (h, k, f, r) in enumerate((((1.32, 1.72, 1.0), (2.5, 2.0, 1.32), (3.0, 0, 1.75), 1.0), ((1.25, 1.78, -1.84), (2.55, 2.6, -2.2), (3.2, 0, -2.15), 1.08), ((.98, 1.74, -2.46), (1.72, 2.45, -3.25), (1.95, 0, -3.5), .95))):
    h, k, f = V(h), V(k), V(f)
    side = (k - h).cross(Y).normalized()
    rig.pair(f"thigh{i}", h, one([limb(h.lerp(k, .14), h.lerp(k, .84), .25 * r, .32 * r, BLUE, 1, h=.07, mid=1.15), joint(k, side, .28 * r, .54 * r), cyl(h.lerp(k, .1) - Y * .3 * r, h.lerp(k, .6) - Y * .34 * r, .07, STEEL, n=8), cyl(h.lerp(k, .5) - Y * .33 * r, k - Y * .2, .045, PALE, n=8)]))
    m = k.lerp(f, .46) + (f - k).cross(side).normalized() * -.12
    rig.pair(f"shin{i}", k, one([horn([k.lerp(f, .1), m, f + Y * .05], [(.28 * r, .3 * r), (.32 * r, .34 * r), (.22 * r, .24 * r), (.09, .09)], lambda q: BLUE if q == 0 else STEEL if q == 1 else INK, 6, OCT, up=Z, per=2, h=.05, gap=.05), ring(k.lerp(f, .4), f - k, .25 * r, .1, .12, YEL, n=12)]))
    rig.socket(f"foot{i}_R", f), rig.socket(f"foot{i}_L", (-f.x, f.y, f.z))

# ================================================================ tail, straight up; one segment (code scales it), then the cannon
o = V((0, 8, -2))
sl = lathe(o, Y, [(.46, -.46), (.6, -.27), (.62, .12), (.5, .42)], 10)
st = [plate(rect(.31, .52, .1), o + a * .67 - Y * .03, a, .07, INK, .02, up=Y) for a in (V((math.sin(q), 0, math.cos(q))) for q in (0, PI / 2, PI, -PI / 2))]
rig.node("seg", o, one([armour(sl, lambda q: BLUE if q[0] == 0 else NAVY, lambda r, c, p: (0, (c + 1) // 2 % 5) if r in (0, 1) else (1, 0) if r == 2 else None, h=.07, gap=.05, core=.02), ring(o - Y * .47, Y, .38, .13, .1, STEEL, n=12), st]))
T = V((0, 12, -2))
bulb = lathe(T, Y, [(.36, -.42), (.62, -.2), (.74, .15), (.68, .48), (.56, .6)], 10)
petal = lathe(T, Y, [(.66, -.22), (.82, .12), (.8, .52), (.66, .84)], 10, False)
B = lambda parts: scale(parts, 1.12, T)
rig.node("tip", T, one(B([ball(T - Y * .45, (.42, .3, .42), INK), ring(T - Y * .4, Y, .36, .12, .14, STEEL), armour(bulb, lambda q: BLUE, lambda r, c, p: ((c + 1) // 2 % 5) if 0 <= r < 3 else None, h=.05),
                          petal.plates(YEL, lambda r, c, p: c // 2, h=.07, gap=.16, sink=.1, bevel=.06),
                          lathe(T, Y, [(.6, .5), (.6, .72), (.54, .74), (.54, .92), (.6, .94), (.6, 1.06), (.5, 1.12), (.38, 1.12), (.34, .9), (0, .9)], 16, False).solid(lambda r, c, p: STEEL if r < 5 else YEL if r < 7 else "#7A4A10", smooth=True)])))
rig.node("lamp", T + Y * .93, B(ring(T + Y * .83, Y, .545, .075, .17, C.white, "glow", 16)), parent="tip")
rig.node("spark", T + Y * 1.06, B(dome(T + Y * .92, (.33, .22, .33), 14, 6).solid(C.white, "glow", True)), parent="tip")
# the drill: slides out of the mouth for a stab
D, N = T + Y * 1.1, 9
rows = [[D + Y * (1.35 * i / N) + V((math.cos(a), 0, math.sin(a))) * (.4 * (1 - i / N) ** .85 + .02) * (1 if j % 2 else .74) for j in range(8) for a in (2 * PI * j / 8 + i * .42,)] for i in range(N)] + [[D + Y * 1.4]]
rig.node("drill", D, one([loft(rows).solid(lambda r, c, p: PALE if c % 2 else YEL, smooth=False), ring(D + Y * .04, Y, .38, .06, .1, INK, n=14)]), parent="tip")
rig.node("muzzle", T + Y * 1.34, (), parent="tip")
rig.export()
