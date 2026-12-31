"""Things of Spinarea (docs/TITAN.md) that get cut in two -> public/models/joc/titan/props.glb
    /opt/homebrew/bin/blender -b -P blender/titan_props.py
Every part is a CLOSED shell (checked below): src/titan/art/slice.ts needs that. Origins: mast = middle of its foot, on the ground; crate = its middle, 1 unit wide;
flea = between its feet, looking along +z. src/titan/art/props.ts welds each of mast, great, crate and the pieces of the flea into one mesh and moves them."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GOLD, AMBER, BLUE, INK, IRON, STEEL, COPPER, CREAM = "#FFC02C", "#E9A91F", C.scorpion, "#262A3A", "#4E556E", "#7B839C", "#C07A35", C.crabCream


def rims(p):
    """open outlines of a part as lists of point numbers, running the way that closes it"""
    e = {(a, b) for q in p.f for a, b in zip(q, q[1:] + q[:1])}
    nxt = {b: a for a, b in e if (b, a) not in e}
    out = []
    while nxt:
        a = next(iter(nxt))
        l = [a]
        k = nxt.pop(a)
        while k != a:
            l.append(k)
            k = nxt.pop(k)
        out.append(tuple(l))
    return out


def close(parts):
    """fills every open outline with a flat face"""
    for p in flat(parts):
        for l in rims(p):
            p.f.append(l), p.fc.append(tuple(q * .5 for q in p.fc[0]) if p.mat != "glow" else p.fc[0]), p.fk.append(TOP)
    return flat(parts)


def beam(a, b, r, col, r1=None, up=Y, cut=0, mat="paint"):
    """square bar from a to b, 12 triangles; with cut (share of its half size) its corners are cut: 28"""
    s = sweep([a, b], [r, r1 or r], 1, rect(2, 2, cut) if cut else rect(2, 2), up, 0)
    p = s.solid(col, mat)
    if cut:
        p.fk = [EDGE if c[0] == 0 and c[1] % 2 else TOP for c in s.cell]
    return p


def stud(o, n, r, col=GOLD):
    return lathe(V(o) - V(n).normalized() * r * .3, n, [(r * 1.1, 0), (r * .7, r)], 6).solid(col, "metal", False)


def wide(q, lo, hi):
    return along([lo, hi], q)


def mast(rig, name, H, R0, R1, top, levels, grand=False):
    """square tower up to `top`, insulator, coils, claws and a glowing ball at H. R0, R1: half width below and above."""
    y0, k = .68 * R0, R0                                      # the foot stands under it; k = scale of the details
    at = lambda t: (y0 + (top - y0) * t, wide(t, R0, R1))     # height and half width at a share of the tower
    p = [beam((0, y0 - .2, 0), (0, top, 0), R0 * .8, INK, R1 * .8, Z)]
    for sx in (-1, 1):
        for sz in (-1, 1):                                     # corner girders
            p.append(beam((sx * R0 * .88, y0 - .15, sz * R0 * .88), (sx * R1 * .88, top, sz * R1 * .88), .15 * k, STEEL, .12 * k, Z, .5))
    for i, t in enumerate(levels):                             # bands with bolts
        y, w = at(t)
        p.append(box((0, y, 0), (2 * w + .16 * k, .26 * k, 2 * w + .16 * k), shade(STEEL, 1.15) if i % 2 else IRON, .05 * k))
        for s in (-1, 1):
            p += [stud((x * w * .84, y, s * (w + .08 * k)), Z * s, .085 * k) for x in (-1, 1)]
    for i, (t0, t1) in enumerate(zip(levels, levels[1:])):     # crossed bars and a lit slot on each side
        (ya, wa), (yb, wb) = at(t0), at(t1)
        ya, yb = ya + .13 * k, yb - .13 * k
        side = []
        for s in (-1, 1):
            side.append(beam((-s * wa * .8, ya, wa * .93 - .02 * s * k), (s * wb * .8, yb, wb * .93 - .02 * s * k), (.085 * k, .05 * k), AMBER, up=Z))
        m, w, n = (ya + yb) / 2, (wa + wb) / 2, V((0, (wa - wb) * .8, yb - ya)).normalized()
        h = (yb - ya) * .72
        side += plate(rect(w * .44, h, w * .12), (0, m, w * .8 - .03 * k), n, .05 * k, GOLD, .01, Y, "glow", True),
        for a in range(4):
            p += turn(side, Y, 90 * a)
    # neck: blue collar, cream insulator, copper coils
    c = R1 * 1.05
    U = H - top
    p += [lathe((0, top, 0), Y, [(c * 1.2, -.02), (c * 1.42, .06 * U), (c * 1.42, .15 * U), (c * .9, .22 * U)], 8).solid(lambda r, q, m: shade(BLUE, 1.15) if r == 1 else BLUE)]
    prof = [(c * .62, .2 * U)]
    for i in range(3):
        a = .24 * U + i * .1 * U
        prof += [(c * (.95 - .1 * i), a + .02 * U), (c * (.95 - .1 * i), a + .055 * U), (c * (.5 - .05 * i), a + .085 * U)]
    p += [lathe((0, top, 0), Y, prof, 10).solid(lambda r, q, m: CREAM if r % 3 else shade(CREAM, .7), "paint", False)]
    p += [cyl((0, top + .5 * U, 0), (0, H - .04 * U, 0), c * .26, STEEL, c * .13, 6, .03, "metal", False), ball((0, H, 0), c * .36, GOLD, "glow", 8, False)]
    p += [ring((0, top + (.58 + .12 * i) * U, 0), Y, c * (.44 - .07 * i), c * .24, .07 * U, COPPER, "metal", 10) for i in range(2)]
    # claws that hold the lightning
    N = 6 if grand else 4
    for i in range(N):
        a = 2 * PI * (i + .5) / N
        d = V((math.sin(a), 0, math.cos(a)))
        q = lambda r, h: d * c * r + Y * (top + h * U)
        p += [sweep([q(1.1, .12), q(2.0, .32), q(1.95, .62), q(1.15, .9)], [(.21 * c, .17 * c), (.25 * c, .2 * c), (.17 * c, .15 * c), .03 * c], 4, rect(2, 2), Y, 2).solid(lambda r, _, m: IRON if r < 1 else AMBER)]
    # arms with hanging insulators: the outline of a power mast
    y, w = at(levels[-2])
    for s in (-1, 1):
        L = w + (1.25 if not grand else 1.1) * k
        p += [beam((s * w * .8, y + .12 * k, 0), (s * L, y + .3 * k, 0), .13 * k, STEEL, .08 * k, Y, .5), beam((s * w * .8, y - .5 * k, 0), (s * (L - .15 * k), y + .2 * k, 0), .06 * k, AMBER)]
        p += [lathe((s * (L - .1 * k), y + .22 * k, 0), -Y, [(.07 * k, 0), (.17 * k, .12 * k), (.17 * k, .2 * k), (.08 * k, .26 * k), (.15 * k, .36 * k), (.15 * k, .43 * k), (.04 * k, .5 * k)], 7).solid(lambda r, q, m: CREAM if r % 3 != 2 else shade(CREAM, .65)),
              ball((s * (L - .1 * k), y - .36 * k, 0), .11 * k, GOLD, "glow", 6, False)]
    if grand:                                                  # the great one: armour of the giant grown around it
        for a in range(4):
            leg = [beam((0, y0 - .3, R0 * 1.62), (0, at(.62)[0], at(.62)[1] * 1.08), (.4, .34), BLUE, (.22, .2), Z, .5)]
            leg += [box((0, at(t)[0] * 1.02, wide(t / .62, R0 * 1.62, at(.62)[1] * 1.08)), (1.06 - t * .5, .34, .96 - t * .4), IRON if i else AMBER, .07) for i, t in enumerate((.06, .3, .52))]
            leg += [stud((x, at(.06)[0] * 1.02, R0 * 1.62 + .42), Z, .1) for x in (-.3, .3)]
            p += turn(leg, Y, 90 * a)
        y, w = at(.8)
        for a in range(4):                                     # lamps like the eyes of the scorpion, on all sides
            p += turn([plate(poly(8, .74), (0, y, w + .02), Z, .2, IRON, .06, back=True), plate(poly(8, .54), (0, y, w + .2), Z, .07, GOLD, .03, mat="glow", back=True), beam((-.62, y + .62, w + .26), (.62, y + .34, w + .26), (.12, .1), BLUE, up=Z) if a % 2 == 0 else None][:2 + (a % 2 == 0)], Y, 90 * a)
        p += [ring((0, top + .84 * U, 0), Y, c * .2, c * .3, .06 * U, COPPER, "metal", 10)]
    rig.node(name, (0, 0, 0), p)


def foot(rig):
    """pedestal of a mast of half width 1; stays behind when the mast falls"""
    s = lathe((0, 0, 0), Y, [(1.35, -4.5), (1.5, -.15), (1.62, .1), (1.45, .45), (1.22, .7)], 8)
    p = [s.solid(lambda r, c, m: shade(BLUE, .55) if r == 0 else IRON if r == 1 else BLUE if r == 2 else INK if r > 3 else STEEL)]
    p.append(ring((0, .02, 0), Y, 1.48, .2, .28, AMBER, "paint", 8, .06))
    for i in range(8):
        a = 2 * PI * i / 8
        d = V((math.sin(a), 0, math.cos(a)))
        n = (d * .35 + Y * .17).normalized()
        p += strip(d * 1.43 + Y * .28, n, .7, .16, GOLD, rim=.05, thick=.03) if i % 2 == 0 else [stud(d * 1.43 + Y * .28, n, .1)]
    rig.node("foot", (0, 0, 0), p)


def crate(rig):
    WOOD, h = "#A97C4C", .5
    p = [box((0, 0, 0), (.92, .92, .92), WOOD, .03)]
    for ax in range(3):                                        # steel edges
        for u in (-1, 1):
            for v in (-1, 1):
                a, b = [0, 0, 0], [0, 0, 0]
                a[ax], b[ax] = -h, h
                for q in (a, b):
                    q[(ax + 1) % 3], q[(ax + 2) % 3] = u * (h - .06), v * (h - .06)
                p.append(beam(a, b, .068 + ax * .002, IRON if ax != 1 else shade(IRON, 1.2), up=Z if ax != 2 else Y))
    for a in range(4):                                         # planks and the sign of the storm works
        q = [beam((-.38, -.36, .455), (.38, .36, .455), (.075, .035), shade(WOOD, .72), up=Z)]
        if a % 2 == 0:
            q += plate([(.03, .27), (-.17, -.03), (-.03, -.03), (-.05, -.27), (.17, .05), (.03, .05), (.1, .27)], (0, 0, .475), Z, .03, GOLD, .006, mat="glow", back=True),
        p += turn(q, Y, 90 * a)
    p += [stud((x * .43, y * .43, s * .5), Z * s, .05, STEEL) for s in (-1, 1) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    p += [beam((-.4, .458, z), (.4, .458, z), (.09, .02), shade(WOOD, .8 + .1 * i), up=Z) for i, z in enumerate((-.26, 0, .26))]
    rig.node("crate", (0, 0, 0), p)


def flea(rig):
    B, r = V((0, .66, 0)), .36
    s = dome(B, (r, r * .94, r), 10, 5)
    g = dome(B, (r * .95, r * .9, r * .95), 8, 4)
    b = [g.solid(C.joint, "joint"),
         *close(s.plates(lambda k: AMBER if k[0] == 1 else BLUE, lambda r_, c, p: None if r_ == 0 else (1, (c + 1) % 10 // 5) if r_ == 1 else (2, (c + 1) // 2 % 5) if r_ == 2 else (3, 0), gap=.035, h=.035, bevel=.02, sink=.04))]
    # a small tail with a spark: cousin of the scorpion
    b += [sweep([B + V((0, .18, -.28)), B + V((0, .42, -.46)), B + V((0, .68, -.34)), B + V((0, .74, -.12))], [.07, .06, .05, .04], 5, rect(2, 2)).solid(lambda r_, c, p: AMBER if r_ == 4 else BLUE if r_ % 2 else C.joint), ball(B + V((0, .74, -.08)), .085, GOLD, "glow", 6, False)]
    for q in (-1, 1):                                          # small pincers
        b += [beam(B + V((q * .3, -.08, .12)), B + V((q * .46, -.02, .26)), .045, C.joint), beam(B + V((q * .47, -.03, .22)), B + V((q * .3, .03, .48)), (.085, .07), AMBER, .02)]
    rig.node("flea", B, b)
    E, e = B + V((0, .08, .2)), .27
    a = [0, 21, 25, 45, 49, 90, 180]
    k = lathe(E, Z, [(e * math.sin(math.radians(q)), e * math.cos(math.radians(q))) if 0 < q < 180 else (0, e * math.cos(math.radians(q))) for q in reversed(a)], 10)
    n = len(a) - 2
    rig.node("flea_eye", E, [k.solid(lambda r_, c, p: C.ink if r_ >= n - 1 else GOLD if r_ == n - 2 else shade(GOLD, .4) if r_ == n - 3 else C.white, "gloss", True), close(plate(poly(6, .045), E + V((-.07, .09, .245)), V((-.25, .3, 1)), .02, C.white, .005, mat="glow"))], parent="flea")
    l = lathe(E, Y, [(e * .98, -.02), (e * 1.17, -.02), (e * 1.02, e * .62), (0, e * 1.16), (0, e * .98)][:4], 10).turn(X, -52, E)
    rig.node("flea_lid", E, close(l.solid(BLUE)), parent="flea")
    for q, x in (("R", .2), ("L", -.2)):
        rig.node("flea_spring_" + q, (x, .06, 0), coil((x, .06, 0), (x, .42, 0), .09, .03, 2.25, STEEL, "metal", 3, 4))
        rig.node("flea_foot_" + q, (x, 0, 0), beam((x, .06, -.12), (x, .06, .24), (.11, .06), AMBER, (.08, .045), cut=.5))


rig = Rig("props")
mast(rig, "mast", 8, 1.0, .5, 5.1, (0.02, .38, .7, 1))
mast(rig, "great", 14, 1.75, .95, 9.6, (0.02, .32, .6, 1), True)
foot(rig)
crate(rig)
flea(rig)
rig.node("bit_nut", (0, 0, 0), cyl((0, -.05, 0), (0, .05, 0), .12, STEEL, n=6, mat="metal", smooth=False))
rig.node("bit_shard", (0, 0, 0), plate([(-.24, -.1), (.12, -.13), (.27, .02), (.02, .12), (-.2, .09)], (0, 0, -.03), Z, .06, IRON, .015, back=True))
for name, (_, _, parts) in rig.nodes.items():
    if name != "foot":
        for i, p in enumerate(parts):
            e = {}
            for q in p.f:
                for a, b in zip(q, q[1:] + q[:1]):
                    e[a, b] = e.get((a, b), 0) + 1
            bad = [k for k, n in e.items() if n != 1 or (k[1], k[0]) not in e]
            assert not bad, f"{name}: part {i} is not closed ({len(bad)} edges, material {p.mat})"
print({n: sum(len(f) - 2 for p in q[2] for f in p.f) for n, q in rig.nodes.items()})
rig.export(ao=.8, floor=False, cull=False, path=os.path.join(OUT, "titan", "props.glb"))
