"""Level 4: the electric scorpion, blue and yellow armour, a cannon at the end of its tail -> public/models/joc/scorpion.glb
    /opt/homebrew/bin/blender -b -P blender/scorpion.py
Game axes (x right on the screen, y up, z to the camera), see kit.py.
Body, head and arms are authored in place. The LEGS are loose pieces in place (code plants the feet, two-bone IK), and the TAIL is
authored straight up along +y above the body: src/joc/art/scorpion.ts lays seg_0..seg_5 and tip on a curve every frame."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

BLUE, NAVY, YEL, INK, STEEL, LAMP = "#3F4CC4", "#2C3490", "#FFAE12", "#23242C", "#4A4C5C", "#FFC93A"
rig = Rig("scorpion")


def one(parts):
    """dark and bronze pieces join the paint material: one draw call per node instead of three"""
    out = flat(parts)
    for p in out:
        if p.mat != "glow":
            p.mat = "paint"
    return out


def shell(pts, faces, col, both_sides=True, **kw):
    """Armour plates over hand-placed corners. faces: name lists, '-a' = mirrored corner; each face is a plate (key = its index)."""
    names = sorted({q for _, f in faces for q in f} | {q[1:] if q[0] == "-" else "-" + q for _, f in faces for q in f} if both_sides else {q for _, f in faces for q in f})
    at = lambda q: V(pts[q]) if q[0] != "-" else V((-pts[q[1:]][0], *pts[q[1:]][1:]))
    v, F, cell = [at(q) for q in names], [], []
    c = V((0, 3.4, .2))                      # inside of the head: every face looks away from it
    for k, f in faces:
        for m in ((0, 1) if both_sides else (0,)):
            ids = [names.index((q[1:] if q[0] == "-" else "-" + q) if m else q) for q in f]
            if set(ids) in [set(x) for x in F]:
                continue                     # a face across the middle is its own mirror image
            mid = sum((v[i] for i in ids), V((0, 0, 0))) / len(ids)
            F.append(tuple(ids if _out(v, ids).dot(mid - c) > 0 else ids[::-1])), cell.append((k, m))
    s = Skin.__new__(Skin)
    s.v, s.f, s.cell = v, F, cell
    return s.plates(col, **kw)


def _out(v, q):
    n = V((0, 0, 0))
    for i in range(1, len(q) - 1):
        n += (v[q[i]] - v[q[0]]).cross(v[q[i + 1]] - v[q[0]])
    return n


# ---------------------------------------------------------------- body: broad carapace, dark belly
thorax = dome((0, 2.55, -.45), (1.8, 1.25, 1.75), 12, 6)
rear = dome((0, 2.75, -1.75), (1.15, .95, .95), 10, 5)
rig.node("body", (0, 2.2, -.2), one([
    armour(thorax, lambda k: NAVY if k[0] < 2 else BLUE, lambda r, c, p: (r, (c + r % 2) // 2 % 6) if r > 0 else None, h=.1, gap=.08),
    armour(rear, lambda k: BLUE, lambda r, c, p: (r, (c + r % 2) // 2 % 5) if r > 0 else None, h=.08),
    # chest: dark ribs, a frame with bolts where the chest plate sits
    dome((0, 2.0, .75), (1.05, .62, .8), 12, 6).solid(INK), [ring((0, 1.75 + i * .22, .75), Y, .78 + i * .1, .1, .1, STEEL, n=16) for i in range(3)],
    plate(poly(6, .36, 30), (0, 1.86, 1.46), (0, -.1, 1), .1, STEEL, .03), bolts((0, 1.86, 1.55), (0, -.1, 1), .2, 3, .07),
    both([joint((1.6, 2.62, .85), (.5, 0, 1), .36, .5), ball((1.72, 3.42, .1), (.5, .42, .6), INK), bolt((1.86, 3.8, .3), (.3, 1, .4), .12), bolt((1.98, 3.62, .55), (.5, .6, .8), .1),
          strip((1.18, 1.95, 1.02), (.75, -.25, 1), .34, .12, LAMP)]),
    ring((0, 3.05, -2.0), (0, 1, -.5), .5, .16, .22, STEEL), ball((0, 3.1, -2.0), .5, INK)]))

# shoulder shells: big blue shields with a yellow rim; they come off
sh = dome((0, 0, 0), (.74, .5, .95), 10, 4, lat0=-12).turn(Z, -30).deform(lambda p: p + V((1.8, 3.62, .15)))
rig.pair("shoulder", (1.75, 3.5, .1), one([sh.plates(lambda k: YEL if k[0] == 0 else BLUE, lambda r, c, p: (0, c // 2) if r == 0 else (1, (c + 1) // 2 % 5) if r == 1 else (2, 0), h=.11, gap=.06),
                                          sh.grow(-.02).solid(INK)]), parent="body")
rig.node("chest", (0, 1.86, 1.56), one([plate([(-.44, .2), (-.3, -.26), (0, -.42), (.3, -.26), (.44, .2), (.26, .36), (-.26, .36)], (0, 1.86, 1.52), (0, -.1, 1), .16, YEL, .05),
                                        bolt((-.27, 2.03, 1.67), Z, .06, STEEL), bolt((.27, 2.03, 1.67), Z, .06, STEEL)]), parent="body")

# ---------------------------------------------------------------- head: a wedge of blue plates, brows that move, round lamps for eyes
HP = (0, 3.0, .5)
P = dict(a=(.52, 4.72, 1.08), b=(.64, 4.2, 1.6), b2=(.74, 3.78, 1.9), c=(.34, 3.42, 2.12), h=(.7, 4.66, 0), v=(1.4, 4.24, 1.06), g=(1.42, 4.0, .05), g2=(1.6, 3.1, .3), w=(1.55, 3.66, 1.3),
         d=(.33, 3.12, 2.28), t=(1.66, 3.9, 1.5), hb=(.6, 4.0, -.7))
E, R = V((.76, 3.06, 1.62)), .5
nose = loft([[V((x * w, y, z)) for x, z in ((-1, z0), (1, z0), (1.0, z1), (.55, z2), (-.55, z2), (-1.0, z1))] for y, w, z0, z1, z2 in
             ((2.42, .2, 1.4, 2.0, 2.14), (2.62, .27, 1.4, 2.12, 2.3), (3.0, .3, 1.4, 2.14, 2.36), (3.45, .36, 1.4, 2.04, 2.2))])
rig.node("head", HP, one([
    dome((0, 3.35, .5), (1.38, 1.08, 1.3), 12, 8).solid(INK),
    shell(P, [("top", ["a", "-a", "-h", "h"]), ("front", ["b", "-b", "-a", "a"]), ("temple", ["a", "b", "v"]), ("side", ["a", "v", "g", "h"]), ("back", ["h", "-h", "-hb", "hb"]), ("ear", ["g", "v", "w", "g2"])],
          lambda k: BLUE, h=.12, gap=.05, bevel=.05, sink=.12),
    nose.plates(BLUE, lambda r, c, p: 0 if r in (-1, 0, 1) else 1, h=.05, gap=.05), nose.grow(-.03).solid(INK),
    plate(poly(6, .5, 30), (0, 3.8, 1.72), (0, .62, 1), .16, STEEL, .04), bolts((0, 3.87, 1.86), (0, .62, 1), .26, 3, .08),
    both([ring(E + V((0, 0, .1)), (.12, 0, 1), R * .98, .15, .36, STEEL, n=20), ring(E + V((0, 0, .2)), (.12, 0, 1), R * .97, .06, .3, C.bronze, n=20),
          ball((1.28, 2.72, 1.2), (.34, .34, .5), INK), ]), strip((0, 4.56, 1.46), (0, .75, 1), .5, .15, LAMP),
    dome((0, 2.5, 1.45), (.72, .3, .55), 10, 5).solid(INK)]), parent="body")
# the golden forehead plate of the reference picture
rig.node("crown", (0, 3.8, 1.9), one(shell({**P, "b": (.52, 4.2, 1.7), "b2": (.6, 3.8, 1.98), "c": (.26, 3.44, 2.24)}, [("gold", ["b", "b2", "c", "-c", "-b2", "-b"])], lambda k: YEL, h=.13, gap=.02, bevel=.07, sink=.14)), parent="head")
rig.pair("brow", (.95, 3.62, 1.7), one(shell(P, [("in", ["b", "b2", "t", "v"]), ("mid", ["b2", "c", "d", "t"])], lambda k: BLUE, both_sides=False, group=lambda r, c, p: r, h=.13, gap=.03, bevel=.06, sink=.13)), parent="head")
s = lathe(E, Z, [(R * math.sin(math.radians(q)), R * math.cos(math.radians(q))) for q in (125, 80, 62, 46, 23, 20, 0)], 20)
eye = s.solid(lambda k, c, p: INK if k >= 5 else "#B85A08" if k == 4 else "#FFE04A" if k == 3 else "#FFC21E" if k == 2 else "#E08A10", "glow")
rig.pair("eye", E, [eye, plate(poly(10, .085), E + V((-.12, .16, 0)).normalized() * 0 + V((-.13, .19, .455)), (-.25, .38, 1), .02, C.white, .005, mat="glow")], parent="head")
rig.pair("lid", E, one(eyelid(E, R, NAVY)), parent="head")
rig.pair("cheek", E, one(turn(eyelid(E, R, NAVY), Z, 180, E)), parent="head")          # lower lid: up = a smile with the eyes
rig.pair("jaw", (.42, 2.7, 1.75), one(horn([(.44, 2.78, 1.75), (.56, 2.48, 1.98), (.48, 2.26, 2.14), (.3, 2.14, 2.2)], [.2, .24, .19, .08], BLUE, 6, OCT, per=2, tip=NAVY, h=.04)), parent="head")
rig.node("smile", (0, 2.36, 2.1), arc((0, 2.74, 2.26), Z, .54, .11, 222, 318, .06, LAMP, mat="glow", seg=10), parent="head")

# ---------------------------------------------------------------- arms and claws, right side; the left one is the mirror image
S, W = V((1.7, 2.68, .95)), V((3.05, 2.92, 1.4))
rig.pair("arm", S, one([limb(S.lerp(W, .1), S.lerp(W, .62), .3, .27, NAVY, 1, h=.06), tube([S, W], .24), ring(S.lerp(W, .7), W - S, .24, .1, .12, C.bronze), joint(S.lerp(W, .82), Z, .3, .62)]), parent="body")
EL = S.lerp(W, .8) + V((-.04, .02, .36))
rig.pair("elbow", EL, one([plate(poly(6, .46, 30), EL, Z, .13, YEL, .05), plate(poly(6, .25, 30), EL + Z * .12, Z, .07, BLUE, .03), bolts(EL + Z * .12, Z, .34, 6, .045, 30)]), parent="arm")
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


rig.pair("claw", W, one(armour(claw, paint_claw, cut_claw, h=.06, gap=.045)), parent="arm")
rig.pair("cap", (4.2, 2.9, 1.5), one(claw.grow(.085).plates(BLUE, lambda r, c, p: (r // 3, 0) if c in (1, 2) and 1 <= r < 7 or c == 3 and 1 <= r < 3 else None, h=.08, gap=.05, sink=.1)), parent="claw")
rig.pair("thumb", (3.25, 2.55, 1.45), one([ball((3.28, 2.55, 1.45), .3, STEEL), horn([(3.28, 2.55, 1.45), (3.62, 2.2, 1.55), (3.66, 1.7, 1.7), (3.3, 1.3, 1.85)], [.28, .27, .2, .03], lambda k: STEEL, 6, OCT, up=Z, per=2, tip=INK, h=.04)]), parent="claw")

# ---------------------------------------------------------------- legs: hip, knee, foot are read back in code from the node positions
for i, (h, k, f, r) in enumerate((((1.25, 2.0, .35), (2.55, 2.5, .45), (2.7, 0, 1.0), 1.0), ((1.45, 2.15, -.55), (3.1, 3.05, -.7), (3.95, 0, -.6), 1.05), ((1.1, 2.2, -1.35), (2.5, 3.3, -2.0), (3.2, 0, -2.6), 1.0))):
    h, k, f = V(h), V(k), V(f)
    rig.pair(f"thigh{i}", h, one([limb(h.lerp(k, .16), h.lerp(k, .84), .24 * r, .31 * r, BLUE, 1, h=.07, mid=1.15), joint(k, Z, .27 * r, .52 * r)]))
    m = k.lerp(f, .46) + V((.14, 0, 0))
    rig.pair(f"shin{i}", k, one(horn([k.lerp(f, .1), m, f], [(.27 * r, .3 * r), (.3 * r, .32 * r), (.2 * r, .22 * r), (.05, .05)], lambda q: BLUE if q == 0 else STEEL, 6, OCT, up=Z, per=2 if i else 2, h=.05, gap=.05)))
    rig.socket(f"foot{i}_R", f), rig.socket(f"foot{i}_L", (-f.x, f.y, f.z))

# ---------------------------------------------------------------- tail, straight up; every segment is centred on its pivot, LEN apart
LEN, B = 1.02, V((0, 5.2, -2.0))
for i in range(6):
    k, o = 1.15 - .05 * i, B + Y * LEN * i
    prof = [(.45 * k, -.44), (.56 * k, -.26), (.58 * k, .14), (.48 * k, .42)]
    sl = lathe(o, Y, prof, 10)
    st = [strip(o + V((math.sin(a), 0, math.cos(a))) * (.575 * k * .97 + .075) + Y * -.03, (math.sin(a), 0, math.cos(a)), .21, .42, LAMP, up=Y, rim=.055) for a in (0, 2 * PI / 5 * 2, -2 * PI / 5 * 2)]
    rig.node(f"seg_{i}", o, one([armour(sl, lambda q: BLUE, lambda r, c, p: (0, (c + 1) // 2 % 5) if 0 <= r < 3 else None, h=.07, gap=.06, core=.02), ring(o - Y * .46, Y, .36 * k, .12 * k, .1, STEEL, n=12)] + st))
# the cannon: blue bulb, five yellow petals, a lamp ring, a golden mouth. ring and core are white: code tints them
T = B + Y * (LEN * 6 + .1)
bulb = lathe(T, Y, [(.36, -.42), (.62, -.2), (.74, .15), (.68, .48), (.56, .6)], 10)
petal = lathe(T, Y, [(.66, -.22), (.82, .12), (.8, .52), (.66, .84)], 10, False)
rig.node("tip", T, one([ball(T - Y * .45, (.42, .3, .42), INK), ring(T - Y * .4, Y, .36, .12, .14, STEEL), armour(bulb, lambda q: BLUE, lambda r, c, p: ((c + 1) // 2 % 5) if 0 <= r < 3 else None, h=.05),
                        petal.plates(YEL, lambda r, c, p: (c // 2) if c % 10 not in () else None, h=.07, gap=.16, sink=.1, bevel=.06),
                        lathe(T, Y, [(.6, .5), (.6, .72), (.54, .74), (.54, .92), (.6, .94), (.6, 1.06), (.5, 1.12), (.38, 1.12), (.34, .9), (0, .9)], 16, False).solid(lambda r, c, p: STEEL if r < 5 else YEL if r < 7 else "#7A4A10", smooth=True)]))
rig.node("lamp", T + Y * .83, ring(T + Y * .83, Y, .545, .075, .17, C.white, "glow", 16), parent="tip")
rig.node("core", T + Y * .95, dome(T + Y * .92, (.33, .22, .33), 14, 6).solid(C.white, "glow", True), parent="tip")
rig.node("muzzle", T + Y * 1.2, (), parent="tip")
rig.export()
