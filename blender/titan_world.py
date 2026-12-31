"""The walking giant of "Spinarea" (docs/TITAN.md) -> public/models/joc/titan/world_plates.glb and world_giant.glb
    /opt/homebrew/bin/blender -b -P blender/titan_world.py [-- plates | giant]
plates: in world units, origin = where the hero stands: plate0..2 (three looks, same playable measures: PLATE in src/titan/frame.ts), fan (one, the code lays it).
giant: everything 1:10 (src/titan/art/world.ts scales it), each piece around its own origin and laid by the code:
  sega, segb (a ring of the back: origin on top of its rear rim, it runs to -z) | hump (shoulder shell) | thigh, shin (along +y from the joint) | arm, claw, thumb
  head (looks along +z) with brow, eye, lid, jaw, lights | tail, tip (straight up, as in act_scorpion.py) | isle0, isle1, rotor
Materials: 'deck' = the floor (lit by the scene, takes shadows), all others are drawn by the giant's own shader; 'glow' shines."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

WHAT = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["plates", "giant"]
BLUE, NAVY, YEL, INK, STEEL, LAMP, PALE = "#3F4CC4", "#2C3490", "#FFAE12", "#23242C", "#4A4C5C", "#FFC93A", "#A9AEC2"
SLATE, OCHRE = "#4E556E", "#C08A2C"
material("deck", 0, .8)


def one(parts, mat="paint"):
    """dark and bronze pieces join one material"""
    out = flat(parts)
    for p in out:
        if p.mat not in ("glow", "deck"):
            p.mat = mat
    return out


# ================================================================ the three plates
HALF, FRONT, BACK = 7.2, -9.0, 3.5


def slab(pts, col, top=0.0, thick=.1, bevel=.018, mat="deck"):
    """flat tile from corners (x, z), its top at y = top"""
    q = [(-x, z) for x, z in pts]
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))
    p = plate(q if area > 0 else q[::-1], (0, top - thick, 0), Y, thick, col, bevel, up=Z, mat=mat)
    p.fk = [SIDE if k == EDGE else k for k in p.fk]      # dark seams: no bright lines on the floor, those are signs of the game
    return p


def tile(x0, z0, x1, z1, col, cut=.0, gap=.025, **kw):
    x0, x1, z0, z1 = min(x0, x1) + gap, max(x0, x1) - gap, min(z0, z1) + gap, max(z0, z1) - gap
    return slab([((x0 + x1) / 2 + a, (z0 + z1) / 2 + b) for a, b in rect(x1 - x0, z1 - z0, cut)], col, **kw)


def clip(pts, x1, z0, z1):
    """polygon (x, z) cut by |x| < x1 and z0 < z < z1"""
    for f in (lambda p: x1 - p[0], lambda p: x1 + p[0], lambda p: p[1] - z0, lambda p: z1 - p[1]):
        out = []
        for a, b in zip(pts, pts[1:] + pts[:1]):
            u, w = f(a), f(b)
            if u >= 0:
                out.append(a)
            if u * w < 0:
                t = u / (u - w)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        pts = out
        if not pts:
            return []
    clean = [p for p, q in zip(pts, pts[1:] + pts[:1]) if math.hypot(p[0] - q[0], p[1] - q[1]) > .02]
    return clean


def rail(z0, z1, n, x=7.5, h=.62, col=OCHRE):
    """low rail outside the edge, right side"""
    s = [box((x, h, (z0 + z1) / 2), (.09, .09, abs(z1 - z0)), col, .025), box((x, h * .52, (z0 + z1) / 2), (.05, .05, abs(z1 - z0)), STEEL, .015)]
    for i in range(n):
        z = z0 + (z1 - z0) * i / (n - 1)
        s += [box((x, h / 2 - .15, z), (.12, h + .3, .12), SLATE, .025)]
    return s


def lamp(x, z, y=.0, w=.7, side=1):
    """low lamp block; it shines to the hero and to the middle"""
    return [box((x, y + .1, z), (.34, .34, w + .2), SLATE, .06, top=(.8, .9)), plate(rect(w, .13, .04), (x - .17 * side, y + .12, z), (-side, .2, 0), .03, LAMP, .01, up=Y, mat="glow"),
            plate(rect(.2, .13, .03), (x, y + .12, z + w / 2 + .1), (0, .1, 1), .02, LAMP, .008, up=Y, mat="glow")]


# half section of the back under the plate: x, y
SIDE = [(7.7, -.75), (11.0, -1.9), (14.2, -5.0), (15.6, -10.5)]


def saddle(rows, col, group=None, h=.22, gap=.16, bevel=.1, drop=0.0):
    """the body around and before the plate: rows = (z, scale, lower by)"""
    sec = [(x, y) for x, y in SIDE] + [(-x, y) for x, y in reversed(SIDE)]
    s = loft([[V((x * k, y * 1.0 - d, z)) for x, y in sec] for z, k, d in rows])
    return [*s.plates(col, group, gap=gap, h=h, bevel=bevel, sink=.2, vary=.12, facet=.06), s.grow(-.05).solid(INK)]


def pedestal(x, z, r, y0, col=NAVY, n=8):
    """round foot of a mast; its top is level with the plate"""
    o = V((x, 0, z))
    out = [cyl(o + Y * y0, o - Y * .42, r * 1.32, col, r * 1.12, n=n, bevel=.12, smooth=False), cyl(o - Y * .5, o - Y * .02, r * 1.0, SLATE, r * .92, n=n * 2, bevel=.1, smooth=False),
           ring(o - Y * .44, Y, r * 1.0, r * .12, .16, YEL, "paint", n * 2)]
    out += [bolt(o + V((math.cos(a) * r * .8, -.04, math.sin(a) * r * .8)), Y, .13 * max(1, r / 2), PALE, "paint") for a in (PI / 4 + k * PI / 2 for k in range(4))]
    out += [turn(plate(rect(r * .5, .2, .06), o + V((0, -.62 - (abs(y0) - .62) * .25, r * 1.24)), (0, .3, 1), .06, LAMP, .02, mat="glow"), Y, a, o) for a in (-45, 0, 45)]
    return out


def ladder(a, b, w, col=PALE, n=8, r=.05):
    a, b = V(a), V(b)
    x = (b - a).cross(Z).normalized() * w / 2
    if x.length < 1e-3:
        x = X * w / 2
    return [cyl(a + x * s, b + x * s, r, col, n=5, bevel=.01) for s in (-1, 1)] + [cyl(a.lerp(b, (i + .5) / n) - x, a.lerp(b, (i + .5) / n) + x, r * .7, col, n=4, bevel=.005) for i in range(n)]


def base(lipcol=PALE):
    """body of the plate, its lips and what all three have in common"""
    out = [box((0, -.66, (FRONT + BACK) / 2), (HALF * 2 - .02, .98, BACK - FRONT - .02), "#232633", .12)]
    # pale lips: the edge must be read in one look
    out += both([tile(6.86, FRONT, HALF, BACK, lipcol, gap=.0, thick=.14, bevel=.05)])
    out += both([box((HALF + .02, -.42, z), (.14, .34, 1.5), YEL if i % 2 == 0 else NAVY, .05) for i, z in enumerate((-8.1, -6.1, -4.1, -2.1, -.1, 1.9))])
    return out


def plates():
    rig = Rig("titan/world_plates")
    D0, D1, D2 = "#4A5068", "#424860", "#545B74"
    # ------------------------------------------------ 0, the shoulder: big cut-corner steel tiles, a round hatch
    p = [base()]
    xs, zs = [-6.84, -3.9, -1.3, 1.3, 3.9, 6.84], [FRONT + .3, -6.0, -3.0, 0, BACK]
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        for j, (c, d) in enumerate(zip(zs, zs[1:])):
            p += [tile(a, c, b, d, (D0, D1, D2)[(i * 2 + j) % 3] if (i + j) % 2 else D1, .32)]
    p += [tile(-6.84, FRONT, 6.84, FRONT + .3, PALE, gap=.0, thick=.14, bevel=.05)]
    p += [saddle([(5, 1, 0), (-3.4, 1, 0), (-10.2, .99, .05), (-10.9, .93, 1.1), (-16, .92, 1.0), (-22, .88, 1.3)], lambda k: YEL if k[0] in (1, 3) and k[1] == 4 and k[0] == 3 else NAVY if k[0] == 2 else BLUE,
                 lambda r, c, q: None if c in (3, 7) and r < 2 else (r, c))]
    p += [pedestal(3.2, -15, 1.9, -1.9)]
    p += both([rail(-8.7, -5.3, 4), rail(-3.4, 2.8, 6), lamp(7.55, -4.4), strip((11.7, -2.5, -7), (.7, 1, 0), 2.6, .5, LAMP, up=X, rim=.16, thick=.1), strip((11.7, -2.5, -.6), (.7, 1, 0), 2.6, .5, LAMP, up=X, rim=.16, thick=.1)])
    p += [ladder((-6.2, -2.0, -11.2), (-6.2, .15, -9.15), .7, OCHRE, 6), box((-4.6, -1.3, -14.4), (2.4, 1.5, 2.0), SLATE, .12, top=(.9, .9)), strip((-4.6, -1.15, -13.34), (0, .1, 1), 1.3, .4, LAMP, rim=.1),
          cyl((-5.3, -.6, -14.7), (-5.3, 1.7, -14.7), .07, PALE, n=6), ball((-5.3, 1.8, -14.7), .16, LAMP, "glow", 8)]
    rig.node("plate0", (0, 0, 0), one(p))

    # ------------------------------------------------ 1, the spine: ribs across, two flush fan wells ahead, big fans in the flanks
    p, WX, WZ, WR = [base()], 4.5, -6.35, 1.75
    ribs = [-4.1, -2.7, -1.3, .1, 1.5, BACK]
    for j, (c, d) in enumerate(zip(ribs, ribs[1:])):
        for a, b in ((-6.84, -2.3), (-2.3, 2.3), (2.3, 6.84)):
            p += [tile(a, c, b, d, (D1, D0)[j % 2] if a != -2.3 else (D2, D0)[j % 2], .12)]
    p += [tile(-2.3, FRONT + .3, 2.3, -6.4, D0, .3), tile(-2.3, -6.4, 2.3, -4.1, D2, .3), tile(-6.84, FRONT, 6.84, FRONT + .3, PALE, gap=.0, thick=.14, bevel=.05)]
    N = 24
    for s in (-1, 1):                                            # square frame with a round well: four corner pieces
        x0, x1, z0, z1 = 2.3, 6.84, FRONT + .3, -4.1
        for q in range(4):
            arcp = [(WX + math.cos(a) * WR, WZ + math.sin(a) * WR) for a in (q * PI / 2 + PI / 2 * i / (N // 4) for i in range(N // 4 + 1))]
            sx, sz = (x1 if q in (0, 3) else x0), (z1 if q < 2 else z0)
            e = [(sx, arcp[0][1]), (sx, sz), (arcp[-1][0], sz)] if q % 2 == 0 else [(arcp[0][0], sz), (sx, sz), (sx, arcp[-1][1])]
            pts = [(s * x, z) for x, z in arcp + e[::-1]]
            v = [V((x, y, z)) for y in (-.1, 0) for x, z in pts]
            m = len(pts)
            f = [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)] + [tuple(m + k for k in t) for t in _fan(pts)]
            p += [Part(v, [t if _nrm_y(v, t) >= 0 else t[::-1] for t in f], D1, "deck", orient=False)]
        o = V((s * WX, -.02, WZ))
        p += [ring(o - Y * .0, Y, WR - .02, .1, .05, PALE, "deck", N), cyl(o - Y * .62, o - Y * .5, WR, "#141620", n=N, mat="deck")]
        p += [box((o.x, -.05, o.z + k), (2 * math.sqrt(WR * WR - k * k), .08, .07), "#6A728A", .02, mat="deck") for k in (-1.2, -.6, 0, .6, 1.2)]
    p += [saddle([(5, 1, 0), (-1.2, 1, 0), (-3.6, 1, 0), (-10.2, 1, 0), (-10.9, .95, .9), (-15.5, .95, .8), (-22, .9, 1.2)], lambda k: YEL if k[0] == 1 else NAVY if k[0] in (3, 4) else BLUE, lambda r, c, q: None if c in (3, 7) and r < 3 else (r, c))]
    p += [pedestal(s * 8.5, -15, 2.1, -3.2) for s in (-1, 1)]
    for o, n, r in FANS:                                         # housings of the big fans
        p += [ring(o, n, r, .3, .55, NAVY, "paint", 20, .1), ring(V(o) + V(n).normalized() * .22, n, r + .02, .16, .2, YEL, "paint", 20), cyl(V(o) - V(n).normalized() * .3, V(o) - V(n).normalized() * .2, r, "#141620", n=20), bolts(V(o) + V(n).normalized() * .26, n, r + .24, 8, .1, col=PALE, mat="paint")]
    p += both([rail(-8.7, -6.2, 3), rail(-1.6, 2.8, 5), lamp(7.55, -5.3), lamp(7.55, -2.4), strip((11.7, -2.5, 1.2), (.7, 1, 0), 2.6, .5, LAMP, up=X, rim=.16, thick=.1)])
    p += both([ladder((5.6, -1.9, -11.2), (5.6, .15, -9.15), .7, OCHRE, 6)])
    rig.node("plate1", (0, 0, 0), one(p))
    b = [cyl((0, -.1, 0), (0, .12, 0), .2, YEL, n=10)] + [turn(plate([(-.1, .12), (.07, .12), (.26, .93), (-.1, .97)], (0, 0, 0), Y, .05, PALE, .012), Y, 60 * i) for i in range(6)]
    rig.node("fan", (0, 0, 0), one(b))

    # ------------------------------------------------ 2, the neck: hexagons of heavy armour, huge flank plates, a collar ahead
    p, R = [base("#C3C9DC")], 1.95
    for i in range(-3, 4):
        for j in range(-5, 4):
            cx, cz = i * R * 1.5, j * R * math.sqrt(3) + (i % 2) * R * math.sqrt(3) / 2 - .4
            pts = clip([(cx + math.cos(k * PI / 3) * (R - .035), cz + math.sin(k * PI / 3) * (R - .035)) for k in range(6)], 6.8, FRONT + .34, BACK)
            if len(pts) > 2 and abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))) > .5:
                p += [slab(pts, (D1, D0, D2)[(i * 2 + j) % 3])]
    p += [tile(-6.84, FRONT, 6.84, FRONT + .3, "#C3C9DC", gap=.0, thick=.14, bevel=.05)]
    p += [saddle([(5, 1.02, 0), (-1.8, 1.02, 0), (-2.4, 1.1, -.55), (-10.2, 1.08, -.45), (-10.9, .95, .9), (-23, .9, 1.0)], lambda k: YEL if k == (2, 0) or k == (2, 6) else BLUE if k[0] in (2, 4) else NAVY,
                 lambda r, c, q: None if c in (3, 7) and r < 4 else (r, c), h=.34, bevel=.16)]
    p += [pedestal(0, -19, 3.4, -2.2, n=10)]
    p += both([rail(-1.2, 2.8, 4), lamp(7.55, -1.9), [box((7.72, .12, z), (.62, .8, 2.3), YEL if i % 2 else NAVY, .16, top=(.7, .92)) for i, z in enumerate((-7.8, -5.2, -2.95)[:3])],
               [strip((7.4, .22, z), (-1, .3, 0), 1.2, .16, LAMP, up=Y, rim=.05) for z in (-7.8, -5.2)], strip((12.6, -2.6, -6.2), (.75, 1, 0), 3.4, .6, LAMP, up=X, rim=.2, thick=.12)])
    # the collar: thick horns of armour to the left and right of the great mast
    p += both([horn([(9.8, -3.2, -15.5), (11.6, 1.0, -16.4), (10.6, 3.6, -17.2)], [(1.7, 1.2), (1.5, 1.1), (.9, .7), (.2, .2)], lambda k: BLUE if k < 2 else YEL, 6, OCT, up=Z, per=2, h=.14, gap=.14, bevel=.09), strip((10.6, -.9, -15.2), (0, .2, 1), 1.0, .4, LAMP, rim=.12)])
    rig.node("plate2", (0, 0, 0), one(p))
    # what is seen in the seams; a node of its own, or the kit would take it for buried
    quad = lambda x0, x1, z0, z1: Part([V((x, -.095, z)) for x, z in ((x0, z0), (x0, z1), (x1, z1), (x1, z0))], [(0, 1, 2, 3)], "#12141F", "deck", orient=False)
    rig.node("bed", (0, 0, 0), quad(-7, 7, FRONT + .1, BACK - .1))
    rig.node("bed1", (0, 0, 0), [quad(-7, 7, -4.45, BACK - .1), quad(-7, 7, FRONT + .1, -8.4), quad(-7, -6.4, -8.4, -4.45), quad(-2.65, 2.65, -8.4, -4.45), quad(6.4, 7, -8.4, -4.45)])
    spread(rig, 60)
    rig.export(ao=1.3, floor=False)


def spread(rig, step):
    """every family of nodes gets its own place, so that they do not shade each other; the code lays the pieces and ignores it"""
    top = lambda n: n if rig.nodes[n][1] is None else top(rig.nodes[n][1])
    roots = [n for n, q in rig.nodes.items() if q[1] is None]
    off = {n: X * step * roots.index(top(n)) for n in rig.nodes}
    rig.nodes = {n: (p + off[n], par, move(parts, off[n])) for n, (p, par, parts) in rig.nodes.items()}


def _nrm_y(v, t):
    n = V((0, 0, 0))
    for i in range(1, len(t) - 1):
        n += (v[t[i]] - v[t[0]]).cross(v[t[i + 1]] - v[t[0]])
    m = sum((v[k] for k in t), V((0, 0, 0))) / len(t)
    return n.y if abs(n.y) > 1e-4 else 1


def _fan(pts):
    """triangles of a corner piece: from its outer corner"""
    m, k = len(pts), len(pts) - 2
    return [(k, (k + i) % m, (k + i + 1) % m) for i in range(1, m - 1)]


FANS = [((10.9, -1.35, -7.0), (.36, 1, 0), 2.15), ((-10.9, -1.35, -7.0), (-.36, 1, 0), 2.15), ((0, -.75, -15.2), (0, 1, .22), 2.9)]


# ================================================================ the giant, 1:10
def shell(pts, faces, col, both_sides=True, middle=(0, 3.4, .2), **kw):
    """Armour plates over hand-placed corners, see act_scorpion.py"""
    flip = lambda q: q[1:] if q[0] == "-" else "-" + q
    names = sorted({r for _, f in faces for q in f for r in ((q, flip(q)) if both_sides else (q,))})
    at = lambda q: V(pts[q]) if q[0] != "-" else V((-pts[q[1:]][0], *pts[q[1:]][1:]))
    v, F, cell, c = [at(q) for q in names], [], [], V(middle)
    for k, f in faces:
        for m in ((0, 1) if both_sides else (0,)):
            ids = [names.index(flip(q) if m else q) for q in f]
            if set(ids) in [set(x) for x in F]:
                continue
            mid, n = sum((v[i] for i in ids), V((0, 0, 0))) / len(ids), V((0, 0, 0))
            for i in range(1, len(ids) - 1):
                n += (v[ids[i]] - v[ids[0]]).cross(v[ids[i + 1]] - v[ids[0]])
            F.append(tuple(ids if n.dot(mid - c) > 0 else ids[::-1])), cell.append((k, m))
    s = Skin.__new__(Skin)
    s.v, s.f, s.cell = v, F, cell
    return s.plates(col, **kw)


_strip = strip


def strip(o, n, w, h, col=C.light, up=None, rim=.05, thick=.05, rimcol=C.joint):
    """small windows of the giant are two flat panes (4 triangles instead of 76)"""
    if max(w, h) > .14:
        return _strip(o, n, w, h, col, up, rim, thick, rimcol)
    x, y, z = frame(n, up)
    q = lambda a, b, t, c, m: Part([V(o) + x * i * a / 2 + y * j * b / 2 + z * t for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], c, m, orient=False)
    return [q(w + 2 * rim, h + 2 * rim, thick + .008, rimcol, "joint"), q(w, h, thick + .016, col, "glow")]


def giant():
    rig = Rig("titan/world_giant")
    # ------------------------------------------------ rings of the back
    sec = [(.62, 0), (1.08, -.2), (1.42, -.62), (1.5, -1.25)]
    sec = sec + [(-x, y) for x, y in reversed(sec)]
    for name, gold in (("sega", False), ("segb", True)):
        rows = [[V((x * k, (y + 1) * k - 1, z)) for x, y in sec] for z, k in ((0, .97), (-.07, 1.0), (-.5, .95), (-1.0, .86))]
        s = loft(rows)
        g = lambda r, c, p: None if r < 0 or c == 3 or r > 2 else ("rim", c) if r == 0 else (c, 0)
        col = lambda k: (YEL if gold and k[1] in (7, 1, 5) else NAVY) if k[0] == "rim" else YEL if gold and k[0] == 7 else BLUE
        p = [s.plates(col, g, gap=.035, h=.045, bevel=.025, sink=.05, vary=.1, facet=.07), s.grow(-.02).solid(lambda r, c, q: "#2E3142" if r < 0 else INK)]
        # the rear wall looks at the player: rows of lit windows, a railing on the rim
        p += [strip((x, -.105, .0), Z, w, .05, LAMP, rim=.014, thick=.02) for x, w in ((-.46, .09), (-.33, .09), (-.2, .09), (.2, .09), (.33, .09), (.46, .09))]
        p += both([strip((.92, -.2, 0), Z, .13, .05, LAMP, up=(.4, 1, 0), rim=.014, thick=.02), strip((1.24, -.5, 0), Z, .13, .05, LAMP, up=(1, .8, 0), rim=.014, thick=.02), strip((1.42, -.95, 0), Z, .13, .05, LAMP, up=(1, .1, 0), rim=.014, thick=.02)])
        if gold:
            p += [strip((0, .035, -.5), Y, .34, .1, LAMP, up=Z, rim=.03, thick=.02)]
            p += both([cyl((.7, 0, -.12), (.7, .2, -.12), .012, PALE, n=5, bevel=.002), ball((.7, .22, -.12), .028, LAMP, "glow", 6)])
        else:
            p += [box((0, .125, -.05), (1.1, .014, .014), OCHRE, .003), box((0, .085, -.05), (1.1, .008, .008), OCHRE, .002)] + [box((-.55 + i * .1833, .075, -.05), (.014, .11, .014), OCHRE, .003) for i in range(7)]
            p += [box((.3, .1, -.42), (.3, .14, .22), SLATE, .02, top=(.85, .85)), strip((.3, .1, -.3), Z, .14, .05, LAMP, rim=.012, thick=.012), cyl((.38, .16, -.45), (.38, .42, -.45), .01, PALE, n=5, bevel=.002)]
            p += [ladder((-.86, -.32, .03), (-.6, -.02, .03), .09, PALE, 6, .009)]
        rig.node(name, (0, 0, 0), one(p))
    # ------------------------------------------------ shoulder shell
    h = dome((0, 0, 0), (1.0, .72, 1.05), 12, 5, lat0=-14)
    p = [h.plates(lambda k: YEL if k[0] == 0 else BLUE if k[0] == 1 else NAVY, lambda r, c, q: (0, c // 2) if r == 0 else (1, (c + 1) // 2 % 6) if r < 4 else (2, 0), h=.07, gap=.045, bevel=.035), h.grow(-.02).solid(INK)]
    p += [strip(V((math.sin(a) * .93, .3, math.cos(a) * .97)), V((math.sin(a), .55, math.cos(a))), .11, .06, LAMP, rim=.018, thick=.05) for a in (.12, -.12, .92, 1.16, -.92, -1.16)]
    p += [cyl((0, .74, 0), (0, .98, 0), .014, PALE, n=5, bevel=.002), ball((0, 1.0, 0), .034, LAMP, "glow", 6), ring((0, .73, 0), Y, .26, .015, .012, OCHRE, "paint", 12)]
    rig.node("hump", (0, 0, 0), one(p))
    # ------------------------------------------------ leg, straight up from the joint: thigh 2.2, shin 2.9
    t = [limb((0, .3, 0), (0, 1.85, 0), .32, .4, BLUE, 1, h=.07, mid=1.15, up=Z, gap=.05), ball((0, 0, 0), .4, STEEL, n=10), ball((0, 2.2, 0), .42, INK, n=10), cyl((-.46, 2.2, 0), (.46, 2.2, 0), .27, YEL, n=10, bevel=.05), cyl((-.52, 2.2, 0), (.52, 2.2, 0), .13, STEEL, n=8, bevel=.03),
         ring((0, 1.95, 0), Y, .3, .1, .12, C.bronze, n=12)]
    t += [strip((x, y, .5), Z, .07, .13, LAMP, rim=.02, thick=.04) for y in (.82, 1.06, 1.3) for x in (-.1, .1)] + [ladder((.27, .5, .5), (.27, 1.7, .5), .09, PALE, 9, .01)]
    rig.node("thigh", (0, 0, 0), one(t))
    s = sweep([(0, .28, 0), (0, 1.4, 0), (0, 2.9, 0)], [(.36, .38), (.44, .48), (.36, .4), (.25, .28), (.2, .22)], 6, OCT, Z, 0)
    t = [s.plates(lambda k: (BLUE, YEL, STEEL, INK)[k], lambda r, c, q: None if r < 0 or r > 5 else 0 if r < 2 else 1 if r == 2 else 2 if r < 5 else 3, h=.06, gap=.05, bevel=.035), s.grow(-.04).solid(INK),
         [strip((x, y, .52), Z, .07, .12, LAMP, rim=.02, thick=.05) for y in (.72, .95) for x in (-.1, .1)]]
    t += [ladder((.12, 1.45, .44), (.1, 2.5, .33), .1, PALE, 9, .01)]
    rig.node("shin", (0, 0, 0), one(t))
    # ------------------------------------------------ arm piece (up, 1.6 long) and claw with its wrist at the origin, right side
    rig.node("arm", (0, 0, 0), one([limb((0, .22, 0), (0, 1.36, 0), .27, .31, BLUE, 1, h=.05, mid=1.1, up=Z), ball((0, 0, 0), .3, INK, n=10), ball((0, 1.6, 0), .32, INK, n=10), ring((0, 1.4, 0), Y, .25, .09, .12, YEL, n=12), ring((0, .2, 0), Y, .22, .08, .1, C.bronze, n=12), [strip((0, y, .34), Z, .07, .1, LAMP, rim=.018, thick=.04) for y in (.62, .8, .98)]]))
    W0 = V((3.05, 2.92, 1.4))
    K = lambda parts: deform(parts, lambda q: (q - W0))
    path = [(3.1, 2.92, 1.4), (3.75, 3.42, 1.42), (4.5, 2.95, 1.5), (4.45, 1.8, 1.65), (3.5, .82, 1.95)]
    claw = sweep(path, [(.4, .42), (.6, .6), (.7, .68), (.68, .62), (.56, .5), (.36, .34), (.03, .03)], 12, poly(8), Z)

    def paint_claw(k):
        r, c = k
        return BLUE if r == "root" else STEEL if c == "o" else INK if r == "tip" else BLUE if c == "b" and r < 2 else YEL

    def cut_claw(r, c, q):
        return ("root", (c + 1) // 2 % 4) if r < 2 else ("tip", 0) if r >= 10 else ((r - 2) // 3, "f" if c in (3, 4, 5) else "i" if c == 6 else "b" if c in (0, 7) else "o")
    rig.pair("claw", (0, 0, 0), one(K([claw.plates(paint_claw, cut_claw, h=.06, gap=.045), claw.grow(-.03).solid(INK), claw.grow(.085).plates(BLUE, lambda r, c, q: (r // 3, 0) if c in (1, 2) and 1 <= r < 7 or c == 3 and 1 <= r < 3 else None, h=.08, gap=.05, sink=.1),
                                       ball((3.72, 3.0, 1.42), .3, STEEL), ball(W0, .42, INK, n=10), [strip((3.98 + x, 3.28 - abs(x) * .1, 2.13), (-.1, .35, 1), .1, .08, LAMP, rim=.02) for x in (-.16, 0, .16)]])))
    rig.pair("thumb", V((3.25, 2.55, 1.45)) - W0, one(K([ball((3.28, 2.55, 1.45), .3, STEEL), horn([(3.28, 2.55, 1.45), (3.62, 2.2, 1.55), (3.66, 1.7, 1.7), (3.3, 1.3, 1.85)], [.28, .27, .2, .03], lambda k: STEEL, 6, OCT, up=Z, per=2, tip=INK, h=.04)])), parent="claw")
    # ------------------------------------------------ head of the family (act_scorpion.py), with a back worth looking at; the pivot is the neck
    NK = V((0, 3.0, .1))
    H = lambda parts: move(parts, -NK)
    P = dict(a=(.52, 4.72, 1.08), b=(.64, 4.2, 1.6), b2=(.74, 3.78, 1.9), c=(.34, 3.42, 2.12), h=(.7, 4.66, 0), v=(1.4, 4.24, 1.06), g=(1.42, 4.0, .05), g2=(1.6, 3.1, .3), w=(1.55, 3.66, 1.3), d=(.33, 3.12, 2.28), t=(1.66, 3.9, 1.5),
             hb=(.6, 4.02, -.72), gb=(1.22, 3.5, -.6), lb=(.55, 3.0, -.95), lg=(1.15, 2.7, -.62), g3=(1.5, 2.5, .2))
    E, R = V((.76, 3.06, 1.62)), .5
    nose = loft([[V((x * w, y, z)) for x, z in ((-1, z0), (1, z0), (1.0, z1), (.55, z2), (-.55, z2), (-1.0, z1))] for y, w, z0, z1, z2 in ((2.42, .2, 1.4, 2.0, 2.14), (2.62, .27, 1.4, 2.12, 2.3), (3.0, .3, 1.4, 2.14, 2.36), (3.45, .36, 1.4, 2.04, 2.2))])
    parts = [dome((0, 3.35, .5), (1.38, 1.08, 1.3), 12, 8).solid(INK),
             shell(P, [("top", ["a", "-a", "-h", "h"]), ("front", ["b", "-b", "-a", "a"]), ("temple", ["a", "b", "v"]), ("side", ["a", "v", "g", "h"]), ("back", ["h", "-h", "-hb", "hb"]), ("ear", ["g", "v", "w", "g2"]),
                       ("rear", ["h", "g", "gb", "hb"]), ("nape", ["hb", "-hb", "-lb", "lb"]), ("cheekb", ["hb", "gb", "lg", "lb"]), ("jawb", ["g", "g2", "g3", "lg", "gb"])],
                   lambda k: YEL if k[0] == "nape" else NAVY if k[0] in ("rear", "jawb") else BLUE, h=.12, gap=.05, bevel=.05, sink=.12),
             nose.plates(BLUE, lambda r, c, p: 0 if r in (-1, 0, 1) else 1, h=.05, gap=.05), nose.grow(-.03).solid(INK),
             both([ring(E + V((0, 0, .1)), (.12, 0, 1), R * .98, .15, .36, STEEL, n=18), ring(E + V((0, 0, .2)), (.12, 0, 1), R * .97, .06, .3, C.bronze, n=18), ball((1.28, 2.72, 1.2), (.34, .34, .5), INK),
                   cyl((1.05, 4.28, .62), (1.16, 4.44, .5), .26, STEEL, .24, n=10), horn([(1.12, 4.4, .55), (1.42, 4.86, .22), (1.5, 5.2, -.42), (1.36, 5.3, -1.0)], [.23, .22, .15, .03], lambda k: BLUE if k == 0 else YEL, 6, OCT, up=Z, per=2, tip=YEL, h=.04),
                   # windows and lamps: somebody could live up there
                   [strip((x, 3.62, -.78 - (x - .97) * -.35), (.35, .3, -1), .1, .07, LAMP, rim=.018) for x in (.82, .97, 1.12)], [strip((1.63, 3.5, z), (1, .1, 0), .1, .07, LAMP, rim=.018) for z in (.55, .72, .89)],
                   tube([(.7, 3.2, -.7), (.8, 2.7, -1.0), (.6, 2.3, -.9)], .1, INK, n=5, seg=5)]),
             [strip((x, 3.72, -.98), (0, .3, -1), .1, .07, LAMP, rim=.018) for x in (-.18, 0, .18)], dome((0, 2.5, 1.45), (.72, .3, .55), 10, 5).solid(INK), dome((0, 2.75, -.1), (.95, .8, .9), 10, 6).solid("#2E3142"), plate(rect(.62, .27, .08), (0, 4.56, 1.44), (0, .75, 1), .05, INK, .02),
             # a mast with a lamp and a railing on the crown
             cyl((0, 4.75, .4), (0, 5.45, .3), .025, PALE, n=5, bevel=.004), ball((0, 5.5, .3), .06, LAMP, "glow", 6), box((0, 4.98, .3), (.62, .02, .02), OCHRE, .004), [box((x, 4.9, .3), (.02, .18, .02), OCHRE, .004) for x in (-.3, -.1, .1, .3)]]
    crown = shell({**P, "b": (.52, 4.2, 1.7), "b2": (.6, 3.8, 1.98), "c": (.26, 3.44, 2.24)}, [("gold", ["b", "b2", "c", "-c", "-b2", "-b"])], lambda k: YEL, h=.13, gap=.02, bevel=.07, sink=.14)
    lamps = [plate(rect(.5, .15, .05), (0, 4.56, 1.46), (0, .75, 1), .06, LAMP, .012, mat="glow")]
    rig.node("head", (0, 0, 0), one(H([parts, crown, lamps])))
    rig.pair("brow", V((.95, 3.62, 1.7)) - NK, one(H(shell(P, [("in", ["b", "b2", "t", "v"]), ("mid", ["b2", "c", "d", "t"])], lambda k: BLUE, both_sides=False, group=lambda r, c, p: r, h=.13, gap=.03, bevel=.06, sink=.13))), parent="head")
    s = lathe(E, Z, [(R * math.sin(math.radians(q)), R * math.cos(math.radians(q))) for q in (125, 80, 62, 46, 23, 20, 0)], 18)
    eye = s.solid(lambda k, c, p: INK if k >= 5 else "#B85A08" if k == 4 else "#FFE04A" if k == 3 else "#FFC21E" if k == 2 else "#E08A10", "glow")
    rig.pair("eye", E - NK, H([eye, plate(poly(8, .085), E + V((-.13, .19, .455)), (-.25, .38, 1), .02, C.white, .005, mat="glow")]), parent="head")
    rig.pair("lid", E - NK, one(H(eyelid(E, R, NAVY))), parent="head")
    rig.pair("jaw", V((.42, 2.7, 1.75)) - NK, one(H(horn([(.44, 2.78, 1.75), (.58, 2.46, 2.0), (.5, 2.24, 2.18), (.3, 2.12, 2.24)], [.22, .26, .2, .08], BLUE, 6, OCT, per=2, tip=YEL, h=.04))), parent="head")
    # ------------------------------------------------ tail: one ring and the cannon, straight up
    o = V((0, 0, 0))
    sl = lathe(o, Y, [(.46, -.46), (.6, -.27), (.62, .12), (.5, .42)], 10)
    st = [turn(strip((0, -.03, .64), Z, .18, .36, LAMP, rim=.05, thick=.05), Y, a) for a in (45, 180, 315)]
    rig.node("tail", o, one([sl.plates(lambda q: BLUE if q[0] == 0 else NAVY, lambda r, c, p: (0, (c + 1) // 2 % 5) if r in (0, 1) else (1, 0) if r == 2 else None, h=.07, gap=.05), sl.grow(-.02).solid(INK), ring(o - Y * .47, Y, .38, .13, .1, STEEL, n=12), st]))
    bulb, petal = lathe(o, Y, [(.36, -.42), (.62, -.2), (.74, .15), (.68, .48), (.56, .6)], 10), lathe(o, Y, [(.66, -.22), (.82, .12), (.8, .52), (.66, .84)], 10, False)
    rig.node("tip", o, one([ball(o - Y * .45, (.42, .3, .42), INK), ring(o - Y * .4, Y, .36, .12, .14, STEEL), bulb.plates(BLUE, lambda r, c, p: ((c + 1) // 2 % 5) if 0 <= r < 3 else None, h=.05), bulb.grow(-.02).solid(INK),
                            petal.plates(YEL, lambda r, c, p: c // 2, h=.07, gap=.16, sink=.1, bevel=.06),
                            lathe(o, Y, [(.6, .5), (.6, .72), (.54, .74), (.54, .92), (.6, .94), (.6, 1.06), (.5, 1.12), (.38, 1.12), (.34, .9), (0, .9)], 16, False).solid(lambda r, c, p: STEEL if r < 5 else YEL if r < 7 else "#7A4A10", smooth=True),
                            ring(o + Y * .83, Y, .545, .075, .17, LAMP, "glow", 16), dome(o + Y * .92, (.33, .22, .33), 12, 5).solid("#FFE08A", "glow", True)]))
    # ------------------------------------------------ windmill islands, 1:10 too: rock below, turf, houses with lit windows
    rock = lambda top, bot, seed: loft([[V((math.cos(a) * r * rx * (1 + .16 * noise.noise((math.cos(a) * 2 + seed, y * 2, math.sin(a) * 2))), y, math.sin(a) * r * .72 * rx * (1 + .16 * noise.noise((math.cos(a) * 2, y * 3 + seed, math.sin(a) * 2))))) for a in (2 * PI * i / 12 for i in range(12))] for y, r in ((0, 1), (-.12, 1.03), (-.5, .8), (-1.1, .5), (-1.9, .22)) for rx in (top,)])
    house = lambda x, z, w, hh, d, roof: [box((x, hh / 2, z), (w, hh, d), "#6E7590", .02), box((x, hh + .03, z), (w * 1.18, .07, d * 1.2), roof, .02), strip((x, hh * .5, z + d / 2), Z, w * .7, hh * .28, LAMP, rim=.012, thick=.012)]
    mill = lambda x, z, hh: [cyl((x, 0, z), (x, hh, z), .055, "#C9CEE0", .03, n=8, bevel=.005), box((x, hh, z + .01), (.07, .07, .16), "#E4E7F2", .015)]
    green = lambda r, c, q: "#5C8A4E" if r < 0 else "#4E7A48" if r == 0 else mix("#6A6480", "#3E3B58", min(1, -q.y / 1.6))
    for name, top, things in (("isle0", 1.15, [house(-.45, .05, .5, .2, .34, OCHRE), house(-.05, -.1, .3, .3, .3, NAVY), house(.02, .35, .26, .13, .2, OCHRE), mill(.5, -.05, 1.15), mill(-.78, -.2, .72)]),
                              ("isle1", .85, [cyl((-.1, 0, -.02), (-.1, .16, -.02), .34, "#6E7590", .3, n=10, bevel=.02), cyl((-.1, .16, -.02), (-.1, .22, -.02), .38, OCHRE, .2, n=10, bevel=.02), [strip((-.1 + math.sin(a) * .33, .08, -.02 + math.cos(a) * .33), V((math.sin(a), 0, math.cos(a))), .14, .05, LAMP, rim=.01, thick=.01) for a in (-1, 0, 1)], mill(.42, .05, .9)])):
        s = rock(top, 0, len(things))
        rig.node(name, (0, 0, 0), one([s.solid(green), things, [dome((x, .05, z), (.1, .09, .1), 6, 4).solid("#3F6B45") for x, z in ((.75 * top, .2), (.2, .5 * top), (-.6 * top, .4))]]))
    rig.node("rotor", (0, 0, 0), one([cyl((0, 0, -.02), (0, 0, .04), .06, "#E4E7F2", n=8, bevel=.01)] + [turn(plate([(-.03, .04), (.03, .04), (.075, .35), (.02, 1), (-.03, 1)], (0, 0, 0), Z, .02, "#E4E7F2", .004, back=True), Z, 120 * i) for i in range(3)]))
    spread(rig, 9)
    rig.export(ao=.9, floor=False)


for w in WHAT:
    globals()[w]()
