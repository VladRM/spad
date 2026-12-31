"""Pieces shared by the places of the duel (docs/DUEL.md): blender/duel_terrace.py, duel_bridge.py, duel_crown.py, duel_far.py.
Axes and units as in kit.py. Colours are albedo; the light is painted by src/duel/view/places/stone.ts, which reads the material names:
paint, joint = stone; metal = bronze; gloss = polished gold panels; glow = lamps, windows and molten gold.
kit.py reads the colours from src/joc/view/frame.ts, which has moved to src/comun/frame.ts: the import below shows it the new place."""
import builtins, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
_open = builtins.open
builtins.open = lambda f, *a, **k: _open(str(f).replace("src/joc/view/frame.ts", "src/comun/frame.ts") if "frame.ts" in str(f) else f, *a, **k)
from kit import *
builtins.open = _open

STONE, PALE, DEEPST, SEAM = "#8F8BAA", "#B4AEC4", "#5F5C80", "#3E3A52"
TRIM, GOLD, PANEL, PANEL2 = "#B4783C", "#DFA648", "#F0B84C", "#D2963A"
AMBER, MOLTEN, CYAN, MOSS, ROCK = "#FFB24A", "#FFC860", "#7FE6F5", "#6F8A52", "#756C8C"
material("molten", 0, .5, 1)
S = lambda a, k: tuple(a + b for a, b in zip(a, k))


def post(o, deg, h=1.25, w=1., lamp=1, col=STONE):
    """Stout chamfered post of a balustrade; its amber lamp looks along +z turned by deg"""
    p = [box((0, .12, 0), (1.12 * w, .34, 1.02 * w), DEEPST, .06), box((0, h * .5 + .05, 0), (.86 * w, h, .8 * w), col, .1, (.88, .86)),
         box((0, h + .1, 0), (1.02 * w, .3, .96 * w), PALE, .11, (.8, .78)), box((0, h + .27, 0), (.5 * w, .06, .5 * w), TRIM, .02, mat="metal")]
    if lamp:
        p += [plate(rect(.44 * w, .66 * h, .07), (0, h * .53, .37 * w), Z, .1, TRIM, .03, mat="metal"), plate(rect(.27 * w, .5 * h, .05), (0, h * .53, .45 * w), Z, .05, AMBER, .015, mat="glow")]
    return move(turn(p, Y, deg), o)


def beam(a, b, y, w, h, col=STONE, mat="paint", over=.08, bevel=.05):
    a, b = V(a), V(b); d = b - a
    return box((a + b) / 2 + Y * y, (d.length + over, h, w), col, bevel, mat=mat, rot=(Y, math.degrees(math.atan2(-d.z, d.x))))


def rail(a, b, h=1.25):
    """Hand rail, foot rail and a thin bronze line between two posts"""
    return [beam(a, b, h - .12, .46, .34, PALE, bevel=.1), beam(a, b, h * .42, .2, .16, DEEPST), beam(a, b, h + .07, .2, .05, TRIM, "metal", bevel=.01), beam(a, b, .08, .62, .3, STONE)]


def strut(a, b, w, h, col=STONE, mat="paint", bevel=.06):
    """Straight bar between any two points"""
    a, b = V(a), V(b)
    return sweep([a, b], [(w / 2, h / 2)] * 2, 1, rect(2, 2, .3), smooth=0).solid(col, mat)


def rock(x, z, r, top, seed, base=-16, n=9, grass=True, col=ROCK):
    """Faceted island in the clouds, narrower below, mossy cap"""
    q = random.Random(seed); k = [q.uniform(.86, 1.12) for _ in range(n)]; tw, rows = q.uniform(0, 6), []
    at = lambda i, m, y: V((x + math.cos(tw + 2 * PI * i / n) * r * m * k[i], y, z - math.sin(tw + 2 * PI * i / n) * r * m * k[i]))
    for h, g in ((0, .3), (.3, .55), (.34, .5), (.62, .8), (.66, .74), (.86, .97), (1, 1)):
        rows.append([at(i, g, base + (top - base) * h) for i in range(n)])
    sh = [q.uniform(.82, 1.12) for _ in range(n * 8)]
    out = [loft(rows).solid(lambda a, b, p: shade(col, sh[(a % 7) * n + b] * (.78 if a in (1, 3) else 1)))]
    if grass:
        out.append(loft([[at(i, m, top + h) for i in range(n)] for m, h in ((.99, -.5), (1.05, -.12), (.9, .14))]).solid(lambda a, b, p: shade(MOSS, 1.08 if a > 0 else .78)))
    return out


def windows(o, r, y, h, w, k, a0=-70, a1=70, col=AMBER):
    """k glowing windows on a round wall, facing the camera side"""
    out = []
    for i in range(k):
        a = math.radians(a0 + (a1 - a0) * (i + .5) / k); d = V((math.sin(a), 0, math.cos(a)))
        out += [plate(rect(w * 1.5, h * 1.25, w * .3), V(o) + Y * y + d * (r - .02), d, .08 * r ** .5, TRIM, .02, mat="metal"), plate(rect(w, h, w * .25), V(o) + Y * y + d * (r + .06 * r ** .5), d, .05, col, .01, mat="glow")]
    return out


def hall(x, y, z, r, h, tiers=2, n=16, win=5, spike=True):
    """Round hall in steps, each with a bronze band and lit windows, a dome on top"""
    o, out = V((x, y, z)), []
    for t in range(tiers):
        q, b, d = r * (1 - .24 * t), h * t * .82, h * (1 - .1 * t)
        out.append(lathe(o + Y * b, Y, [(q * 1.1, -.9 if t else -1.5), (q * 1.1, d * .1), (q, d * .15), (q, d * .72), (q * 1.1, d * .78), (q * 1.12, d * .92), (q * 1.0, d)], n, False).solid(lambda a, c, p: TRIM if a == 4 else shade(STONE, (.75, .95, 1, .8, 1, 1.12, 1)[a] * (1 if c % 2 else .93))))
        out += windows(o + Y * b, q, d * .43, d * .36, q * .13, win)
    q, b = r * (1 - .24 * (tiers - 1)), h * (tiers - 1) * .82 + h * (1 - .1 * (tiers - 1))
    out.append(lathe(o + Y * b, Y, [(q, 0), (q * .93, q * .22), (q * .74, q * .42), (q * .72, q * .5), (q * .42, q * .64), (q * .3, q * .66), (q * .28, q * .86), (0, q * 1.0)], n, False).solid(lambda a, c, p: TRIM if a in (2, 4) else shade(STONE, .9 if c % 2 else 1.08)))
    if spike:
        out.append(cyl(o + Y * (b + q * .95), o + Y * (b + q * 1.75), q * .05, TRIM, q * .012, 5, .01, "metal"))
    return out


def spire(x, y, z, r, h, blue=True):
    prof = [(r * 1.5, -1), (r * 1.5, h * .1), (r, h * .15), (r * .94, h * .46), (r * 1.28, h * .49), (r * 1.28, h * .55), (r * .74, h * .58), (r * .68, h * .8), (r * .9, h * .82), (r * .9, h * .86), (r * .3, h * .92), (0, h * 1.15)]
    d = [math.radians(a) for a in (-32, 32)]
    return [lathe((x, y, z), Y, prof, 8, False).solid(lambda a, b, p: TRIM if a in (4, 8, 9) else shade(STONE, .84 if a in (3, 7) else 1.05)),
            [plate(rect(r * .34, h * .22, r * .1), V((x, y + h * .31, z)) + V((math.sin(a), 0, math.cos(a))) * r * .93, (math.sin(a), 0, math.cos(a)), .08, CYAN if blue else AMBER, .01, mat="glow") for a in d]]


def bowl(r, n=24, rows=5, deep=.3, back=True, near=False):
    """A collector's golden bowl around the origin, looking along +y: raised polished panels, bronze edge, feed in the middle"""
    f = lambda q: deep * r * (q / r) ** 2
    s = lathe((0, 0, 0), Y, [(r * .97 * (1 - i / rows), f(r * .97 * (1 - i / rows))) for i in range(rows)] + [(0, 0)], n, False)
    s.f = [q[::-1] for q in s.f] if _down(s) else s.f
    if not near:      # from far the panels are only painted
        q = random.Random(int(r * 10)); tone = [[q.uniform(.82, 1.14) for _ in range(n)] for _ in range(rows)]
        out = [s.solid(lambda a, b, p: shade(PANEL if (a + b // (1 if a < rows - 2 else 2)) % 2 else PANEL2, tone[a][b]), "gloss")]
    else:
      out = [s.plates(lambda k: PANEL if (k[0] + k[1]) % 2 else PANEL2, lambda a, b, p: (a, b if a < rows - 2 else b // 2 if a < rows - 1 else b // 6), gap=.035 * r ** .5, h=.02 * r, bevel=.012 * r, sink=.02 * r, mat="gloss", vary=.12, facet=.02), s.solid("#6B4630", "joint")]
    if back:
        out.append(lathe((0, 0, 0), Y, [(0, -.1 * r), (r * .3, f(r * .3) - .08 * r), (r * .7, f(r * .7) - .07 * r), (r, f(r) - .05 * r), (r * 1.04, f(r) - .0 * r), (r * .96, f(r) + .025 * r)], n, False).solid(lambda a, b, p: TRIM if a > 2 else shade("#8A7480", 1 if b % 2 else .85)))
    return out


def _down(s):
    return sum(_n(s, q).y for q in s.f) < 0


def _n(s, q):
    return (s.v[q[1]] - s.v[q[0]]).cross(s.v[q[2]] - s.v[q[0]])


def feed(r, deep=.3):
    """Three thin arms and the bright little ball above the middle of a bowl"""
    t = V((0, .62 * r, 0))
    return [[strut(V((math.sin(a), 0, math.cos(a))) * r * .9 + Y * deep * r * .81, t, .035 * r, .035 * r, TRIM, "metal") for a in (0, 2.09, 4.19)], ball(t, .075 * r, AMBER, "glow", 8, False)]


def aim(parts, o, d):
    """from "looking along +y at the origin" to "standing at o, looking along d" """
    m = Y.rotation_difference(V(d).normalized()).to_matrix(); o = V(o)
    return deform(parts, lambda p: o + m @ p)
