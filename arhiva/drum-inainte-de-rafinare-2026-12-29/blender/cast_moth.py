"""The big robot moth that is in love with the light of the sword (src/drum/art/cast/moth.ts): fat fluffy body, patched cloth wings on brass ribs with a painted eye spot, comb feelers -> public/models/joc/drum/cast-moth.glb
    /opt/homebrew/bin/blender -b -P blender/cast_moth.py
Game axes (x right, y up, it looks along +z), see kit.py. Nodes: body, head (pivot in its middle), eye (looks along +z), wing: lies flat in the xz plane, root at the origin, runs to +x, both faces painted alike,
so that the other wing is the same one turned by half a turn about z."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

PLUM, LILAC, DEEP, CREAM, FLUFF, SAND, INK = "#8E3A86", "#C98AD0", "#4A1F55", "#FBEBCB", "#FFF6E2", "#E9C08C", "#1D1730"
BRONZE, BRASS, TEAL, ROSE, MINT = "#B9762F", "#F0AE4A", "#2BA39A", "#F28FB4", "#8FE0CF"
for n, m, r in (("cloth", 0, .95), ("live", 0, .3)):
    material(n, m, r)
rig, G = Rig("drum/cast-moth"), {}


def node(name, parts):
    G[name] = o = V((len(G) * 12.0, 12, 0))
    rig.node(name, o, move(flat(parts), o))


def tuft(p, d, r, h, col, n=4):
    """one lock of fluff: a fat short cone"""
    return lathe(p, d, [(r * .8, 0), (r, h * .4), (0, h)], n, False).solid(col, "paint", True)


# ================================================================ body: a round chest in a fur collar, a striped belly behind that curls up a little
chest = dome((0, 0, .06), (.40, .38, .40), 14, 8)
belly = sweep([(0, .0, -.18), (0, .02, -.5), (0, .10, -.82), (0, .24, -1.06)], [.33, .37, .34, .24, .07], 9, poly(12))
parts = [chest.solid(FLUFF, smooth=True), belly.solid(lambda r, c, p: PLUM if r % 2 == 0 else CREAM, smooth=True)]
for row, (z, R, n, l, col) in enumerate(((.30, .30, 13, .27, FLUFF), (.12, .37, 15, .26, CREAM), (-.08, .36, 14, .25, FLUFF))):
    for i in range(n):
        a = 2 * PI * (i + .5 * (row % 2)) / n
        d = V((math.cos(a), math.sin(a), 0))
        parts.append(tuft(V((0, 0, z)) + d * R * .86, d * .9 + V((0, 0, -.75 + .3 * row)), .10, l, col))
# two rows of windows in the belly: light it has licked from the lamps
parts += [[ball((s * .30, -.02 + .04 * i, -.36 - .24 * i), (.07, .085, .075), "#FFFFFF", "live", 8) for i in range(2)] for s in (-1, 1)]
# short folded legs under the chest, the wing joints
parts += both([[tube([(.16, -.28, z), (.27, -.40, z + .10), (.16, -.40, z + .22)], [.045, .04, .03], INK, "joint", 5, 4), ball((.16, -.40, z + .22), .045, BRASS, "metal", 6)] for z in (.16, -.06)])
parts += both([cyl((.26, .10, .02), (.44, .12, .02), .13, BRONZE, .10, n=10, mat="metal")])
node("body", parts)

# ================================================================ head: round, rosy cheeks, a rolled brass tongue, two combs
def comb():
    path = curve([(.12, .24, .02), (.26, .52, .02), (.55, .74, -.02), (.92, .74, -.06)], 9)
    out = [sweep(path, [.032, .028, .016], 8, poly(5), smooth=0).solid(BRASS, "metal", True)]
    for i in range(1, 9):
        t = (path[min(i + 1, 8)] - path[i - 1]).normalized()
        s = V((-t.y, t.x, 0)).normalized()
        l = .24 * math.sin(PI * (i + 1.5) / 11)
        out += [sweep([path[i], path[i] + (s * k + t * .55).normalized() * l], [.024, .010], 1, poly(4), smooth=0).solid(SAND, "metal") for k in (-1, 1)]
    return out


node("head", [ball((0, 0, 0), (.33, .29, .27), PLUM, "paint", 14), dome((0, -.05, .04), (.29, .21, .25), 12, 6).solid(CREAM, smooth=True), both(comb()),
              both([ball((.20, -.13, .20), (.055, .04, .03), ROSE, "paint", 8)]), arc((0, -.10, .262), Z, .07, .026, 200, 340, .02, DEEP, seg=6, bevel=.004),
              [tuft((x, .25, .02), (x * 1.6, 1, .15), .075, .2, FLUFF) for x in (-.09, 0, .09)]])
# the eye: white, a wide iris that takes the colour of the sword, a big pupil, two lights in it
R = .205
prof = lambda a, r=R: (r * math.sin(math.radians(a)), r * math.cos(math.radians(a)))
eye = lathe((0, 0, 0), Z, [prof(a) for a in (165, 120, 90, 68, 50, 47, 32, 30, 14, 0)], 12, False)
node("eye", [eye.solid(lambda r, c, p: "#FFFFFF" if r < 4 else INK, "gloss", True, only=lambda r, c, p: r != 5), eye.solid("#FFFFFF", "live", True, only=lambda r, c, p: r == 5),
             [plate(poly(8, r), V(d).normalized() * (R * .985), d, .012, "#FFFFFF", .003, mat="gloss") for d, r in (((-.30, .36, 1), .052), ((.24, -.22, 1), .026))]])

# ================================================================ wing: a fore and a hind wing in one, 2.45 long; dark hem, pale cloth, ribs, the eye spot, patches
def smooth(pts, k=2):
    p = [V((*q, 0)) for q in pts]
    for _ in range(k):
        p = [q for a, b in zip(p, p[1:] + p[:1]) for q in (a.lerp(b, .25), a.lerp(b, .75))]
    return [(q.x, q.y) for q in p]


def cloth(pts, t, col, k=2, name="cloth"):
    """a flat piece that shows on both faces; pts = (x, z), t thick"""
    p = [(x, -z) for x, z in smooth(pts, k)]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) < 0:
        p.reverse()
    return plate(p, (0, -t / 2, 0), Y, t, col, .008, up=-Z, back=True, mat=name)


FORE = [(0, -.10), (0, .24), (.7, .60), (1.55, .78), (2.30, .74), (2.52, .50), (2.30, .12), (2.02, .02), (1.86, -.22), (1.50, -.24), (1.2, -.34), (.5, -.30)]
HIND = [(0, .05), (.6, .0), (1.25, -.22), (1.72, -.40), (1.86, -.66), (1.62, -.84), (1.50, -1.08), (1.16, -1.08), (.96, -1.26), (.66, -1.10), (.34, -.98), (.12, -.5)]
inner = lambda pts, c, k: [(c[0] + (x - c[0]) * k, c[1] + (z - c[1]) * k) for x, z in pts]


def spot(c, rs, cols, t):
    return [cloth([(c[0] + math.cos(2 * PI * i / 11) * r, c[1] + math.sin(2 * PI * i / 11) * r) for i in range(11)], t + .012 * j, col, 0, "paint") for j, (r, col) in enumerate(zip(rs, cols))]


rib = lambda *p: sweep([(x, 0, z) for x, z in p], [.052, .046, .026], 6, poly(5), smooth=1).solid(BRASS, "metal", True)
node("wing", [
    cloth(HIND, .030, LILAC), cloth(inner(HIND, (.92, -.56), .80), .044, SAND, 1), cloth(FORE, .052, PLUM), cloth(inner(FORE, (1.25, .22), .85), .066, CREAM, 1),
    # a band along the outer edge, the eye that frightens birds, a small one behind
    cloth([(1.98, .62), (2.22, .62), (2.34, .48), (2.16, .18), (1.98, .10), (2.04, .36)], .080, LILAC),
    spot((1.42, .24), (.36, .28, .20, .115), (PLUM, BRASS, TEAL, INK), .084), spot((1.505, .32), (.05,), (FLUFF,), .136),
    spot((1.22, -.70), (.21, .15, .075), (DEEP, MINT, PLUM), .056),
    # patches with their stitches
    cloth([(.52, -.02), (.86, .04), (.82, .32), (.50, .26)], .082, ROSE, 0), [box((x, 0, z), (.035, .10, .085), DEEP, .004, rot=(Y, a)) for x, z, a in ((.60, -.02, 5), (.76, .01, 5), (.58, .29, 0), (.73, .32, 0))],
    cloth([(.44, -.66), (.70, -.62), (.68, -.88), (.46, -.88)], .058, TEAL, 0),
    rib((0, .14), (.8, .57), (1.6, .73), (2.38, .62)), rib((0, .08), (.6, .20), (1.05, .20)), rib((.0, .02), (.7, -.20), (1.3, -.42), (1.74, -.58)), rib((0, -.02), (.42, -.45), (.78, -.80), (.95, -1.14)),
    [ball((x, 0, z), .055, BRONZE, "metal", 7) for x, z in ((2.38, .62), (1.74, -.58), (.95, -1.14))]])
rig.export(ao=.5, floor=False)
