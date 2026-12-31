"""The Lantern, first guard of the scorpion (src/garzi): a pompous night watchman whose head is an antique street lantern with a living flame in it
-> public/models/joc/garzi/lantern.glb
    /opt/homebrew/bin/blender -b -P blender/garzi_lantern.py
Game axes (x right, y up, he looks along +z), see kit.py. Every node is authored around its own pivot, far from the others; src/garzi/art/lantern.ts
melts all of them into ONE skinned mesh with a bone per node. Pairs are authored once, for the side x > 0, and mirrored in code.
Limbs hang from their pivot along -y, the lance runs along +z from the hand (point at 2.1, butt at -1.7). The flame (src/garzi/art/flame.ts) stands at FLOOR in `head`.
Material names tell the shader what a face is: paint joint metal glow, and here cloth (what is under the armour), hot (gold in danger),
pane (inner walls of the lantern, lit by the flame), glass (its clear panes; drawn apart)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GREEN, DEEP, CREAM, SAND, INK, COAL, WOOD, SOLE = "#1C8A5A", "#0C4A36", "#F4E0B4", "#CDB68C", "#2A2530", "#3B343F", "#5A3B2C", "#4A3E3A"
BRONZE, BRASS, LINEN, STRIPE, PATCH = "#B9762F", "#E09A34", "#FBF1DF", "#6C78C9", "#D98AA8"
material("cloth", 0, .95), material("hot", 0, .4), material("pane", 0, .9), material("glass", 0, .1, 0, .3)
rig = Rig("garzi/lantern")
G = {}


def node(name, parts):
    """authored around the origin, put aside so that nodes do not darken each other"""
    i = len(G)
    G[name] = o = V((i % 6 * 5.0, 6 + i // 6 * 5.0, 0))
    rig.node(name, o, move(flat(parts), o))


def mat(name, parts):
    for p in flat(parts):
        p.mat = name
    return parts


cloth = lambda parts: mat("cloth", parts)
band = lambda o, axis, R, w, h, col=BRONZE, n=16: ring(o, axis, R, w, h, col, "metal", n)

# ================================================================ head, pivot at the neck
FLOOR, HIGH = .17, .66           # floor of the lantern and height of the panes
R0, R1 = .37, .51                # corner radius at the floor and under the roof
CORNERS = [-42, 42, 100, 152, 208, 260]     # degrees from +z towards +x: a wide clear pane in front, no bar before the face
at = lambda deg, t, k=1.0: V((math.sin(math.radians(deg)) * (R0 + (R1 - R0) * t) * k, FLOOR + HIGH * t, math.cos(math.radians(deg)) * (R0 + (R1 - R0) * t) * k))


def pane(a, b, k, name, inside, rows=1):
    """flat pane between two corners, seen from inside or from outside"""
    v = [at(d, i / rows, k) for i in range(rows + 1) for d in (a, b)]
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(rows)]
    return Part(v, [q[::-1] for q in f] if inside else f, "#FFFFFF", name, orient=False)


def post(deg, r):
    """a bar in a corner, a little faceted, its flat side outwards"""
    return sweep([at(deg, -.02, 1.0), at(deg, 1.02, 1.0)], [(r, r * .8), (r * 1.15, r * .9)], 1, OCT, V((math.sin(math.radians(deg)), 0, math.cos(math.radians(deg)))), 0).solid(BRONZE, "metal")


def loop(t, k, h, w):
    """bronze frame that follows the corners"""
    v, f, n = [], [], 6
    for y, q in ((-h, 0), (h, 0), (h, -w), (-h, -w)):
        for d in CORNERS:
            p = at(d, t, k)
            e = V((p.x, 0, p.z)).normalized()
            v.append(p + e * q + V((0, y, 0)))
    for i in range(4):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) % 4 * n + (j + 1) % n, (i + 1) % 4 * n + j))
    return Part(v, f, BRONZE, "metal", orient=False)


node("head", [
    cyl((0, -.07, 0), (0, .06, 0), .15, INK, .17, n=14, mat="joint"), band((0, .03, 0), Y, .17, .045, .05, BRASS),
    # the dish he stands on
    lathe((0, .05, 0), Y, [(.2, 0), (.30, .03), (.40, .065), (.43, .09), (.43, .125), (.40, .145), (0, .145)], 20).solid(lambda r, c, p: BRASS if r in (3, 4) else BRONZE, "metal", True),
    mat("pane", [Part([V((0, FLOOR + .032, 0))] + [at(d, 0, .99) + V((0, .032, 0)) for d in CORNERS], [(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)], "#FFFFFF", orient=False)]),
    [post(d, .026 if abs(d) == 42 else .03) for d in CORNERS],
    [pane(a, b, .97, "pane", True, 1) for a, b in ((100, 152), (152, 208), (208, 260))],
    [pane(a, b, 1.0, "paint", False).map(lambda q: q) for a, b in ((100, 152), (152, 208), (208, 260))],
    loop(.99, 1.05, .032, .06), loop(.055, 1.05, .022, .06)])
for q in rig.nodes["head"][2]:           # the back seen from behind: smoked glass
    if q.mat == "paint" and len(q.f) == 1:
        q.fc = [rgb("#7A4A22")]
node("glass", [pane(-42, 42, .985, "glass", False), pane(42, 100, .985, "glass", False), pane(260, 318, .985, "glass", False)])
# roof, pivot in the middle of its brim: a bell with eight ridges, one of them in front
prof = [(.60, .02), (.47, .085), (.335, .155), (.215, .24), (.135, .325), (.115, .345)]
bell = lathe((0, 0, 0), Y, prof, 8).turn(Y, 22.5)
k8 = [(math.sin(PI * i / 4), math.cos(PI * i / 4)) for i in range(8)]
node("roof", [
    bell.plates(GREEN, lambda r, c, p: c if 0 <= r < 4 else None, h=.02, gap=.012, bevel=.014, sink=.03, vary=.07), bell.grow(-.012).solid(DEEP, "joint"),
    [sweep([V((x * r * 1.01, y + .022, z * r * 1.01)) for r, y in prof[:5]], [.017, .012], 4, poly(5), V((x, 0, z)), 0, False).solid(GREEN) for x, z in k8],
    # a fat rolled brim
    lathe((0, 0, 0), Y, [(.55, -.045), (.63, -.05), (.675, -.015), (.675, .03), (.63, .06), (.56, .055)], 8, False).turn(Y, 22.5).solid(lambda r, c, p: DEEP if r in (0,) else shade(GREEN, 1.12 if r > 2 else .92)),
    lathe((0, 0, 0), Y, [(.56, -.045), (.50, -.025)], 8, False).turn(Y, 22.5).solid(BRONZE, "metal"),
    # its lining, a hollow cone with room for the tip of the flame; black tells the shader what it is
    mat("pane", [Part([V((0, .28, 0))] + [V((x * .56, -.03, z * .56)) for x, z in k8], [(0, 1 + (i + 1) % 8, 1 + i) for i in range(8)], "#000000", orient=False)]),
    [[bolt((x * .645, .012, z * .645), (x, .25, z), .062, BRASS)] for x, z in k8],
    band((0, .335, 0), Y, .10, .08, .07, BRASS, 14), lathe((0, .355, 0), Y, [(.10, 0), (.085, .035), (.092, .055), (.05, .12), (0, .19)], 8).solid(BRASS, "metal")])

# ================================================================ trunk
node("hips", [
    ball((0, -.02, 0), (.185, .15, .15), INK, n=12), cyl((0, .06, 0), (0, .30, 0), .105, COAL, .12, n=8, mat="joint", smooth=False), [band((0, .17 + i * .055, 0), Y, .10, .02, .025, INK, 10) for i in range(2)],
    joint((0, -.05, 0), X, .1, .42, cap=False),
    # belt with a buckle as big as his pride
    lathe((0, .03, 0), Y, [(.185, 0), (.215, .015), (.205, .10), (.17, .115)], 16).solid(WOOD, "paint", True),
    [plate(o, (0, .085, z), Z, .045, BRASS, .015, mat="metal") for o, z in ((rect(.21, .175, .02), .175),)], plate(rect(.125, .09, .01), (0, .085, .212), Z, .02, WOOD, .008), box((.02, .085, .24), (.09, .022, .025), BRASS, .008, mat="metal"),
    band((.17, .06, .145), (.6, 0, 1), .028, .018, .02, BRASS, 8)])
# coat: hangs from the belt, hinges at y = 0 and falls along -y; + the nightshirt it hides
def flap(w0, w1, l, col, cut, thick=.03, edge=.03):
    """a tail of cloth with a bronze hem and a swallow cut"""
    o = [(-w1 / 2 - .02, -l), (0, -l + cut), (w1 / 2 + .02, -l), (w0 / 2, 0), (-w0 / 2, 0)]
    m = [(-w1 / 2 + edge * .9, -l + edge * 2.1), (0, -l + cut + edge * 1.3), (w1 / 2 - edge * .9, -l + edge * 2.1), (w0 / 2 - edge, -.0), (-w0 / 2 + edge, -.0)]
    return [plate(o, (0, 0, 0), Z, thick, BRASS, .01, back=True), plate(m, (0, 0, thick), Z, .012, col, .005), plate([(-x, y) for x, y in reversed(m)], (0, 0, 0), -Z, .008, DEEP, .004, up=Y)]


node("flap", flap(.20, .27, .50, GREEN, .12))
node("side", flap(.20, .24, .36, CREAM, -.03))
node("tail", flap(.24, .27, .40, GREEN, .0, edge=.024))
node("tail2", flap(.27, .16, .40, GREEN, -.10, edge=.024))
node("coat", [lathe((0, .035, 0), Y, [(.275, -.13), (.215, 0), (.2, .0)], 10, False).plates(lambda k: GREEN, lambda r, c, p: c if r == 0 else None, h=.02, gap=.015, bevel=.012, sink=.02)])
# nightshirt below the belt: stripes, a patch
hem = lathe((0, 0, 0), Y, [(.30, -.44), (.285, -.33), (.262, -.22), (.235, -.11), (.2, .0), (.18, .04)], 14, False)
frill = lathe((0, 0, 0), Y, [(.27, -.40), (.335, -.475), (.30, -.44)], 14, False)
node("night", cloth([hem.solid(lambda r, c, p: STRIPE if r % 2 else LINEN), frill.solid(LINEN), hem.grow(-.012).solid(shade(LINEN, .5)).map(lambda q: q, True),
    turn([plate(rect(.13, .12), (0, -.24, .27), (0, .15, 1), .015, PATCH, .005)], Y, -24)]))
# chest, pivot at the waist: the striped nightshirt, slim
rib = lathe((0, 0, 0), Y, [(.11, .0), (.15, .06), (.205, .15), (.235, .25), (.22, .35), (.15, .43), (.10, .455)], 14)
node("chest", [
    cloth(rib.solid(lambda r, c, p: STRIPE if r % 2 else LINEN)), cyl((0, -.05, 0), (0, .06, 0), .11, COAL, n=10, mat="joint"), cyl((0, .42, 0), (0, .50, 0), .1, INK, n=10, mat="joint"),
    cloth([bolt((0, y, z), (0, .1, 1), .02, PATCH) for y, z in ((.16, .205), (.26, .232))]), both([joint((.27, .33, 0), X, .095, .2, cap=False)])])
bust = lathe((0, 0, 0), Y, [(.155, .06), (.24, .10), (.285, .20), (.275, .32), (.21, .41), (.17, .43)], 16)
node("breast", [
    bust.grow(.025).solid(lambda r, c, p: CREAM if r < 3 else GREEN, smooth=True), band((0, .335, 0), Y, .262, .045, .035, BRASS, 18),
    band((0, .075, 0), Y, .15, .06, .045, BRONZE), band((0, .43, 0), Y, .15, .055, .05, BRASS),
    cyl((0, .27, .285), (0, .28, .345), .098, BRASS, .09, n=16, mat="metal", bevel=.018), cyl((0, .28, .34), (0, .282, .36), .06, "#F2B24A", n=14, mat="metal", bevel=.012)])

# ================================================================ limbs
seg = lambda y, r, n=8: band((0, y, 0), Y, r, .018, .03, INK, n)
node("thigh", [ball((0, 0, 0), .11, INK), sweep([(0, -.02, 0), (0, -.46, 0)], [.088, .076], 1, OCT, Z, 0).solid(COAL, "joint"), seg(-.16, .078, 10), seg(-.30, .074, 10)])
node("shin", [ball((0, 0, 0), .102, COAL), sweep([(0, 0, 0), (0, -.46, 0)], [.078, .07], 1, OCT, Z, 0).solid(COAL, "joint"), seg(-.12, .07, 10)])
# boot: a fat cuff over a big faceted shoe; `cuff` flies off with the last plate, striped socks remain
node("sock", cloth([lathe((0, -.20, 0), Y, [(.095, 0), (.105, .06), (.1, .12), (.105, .18), (.1, .24), (.07, .25)], 10).solid(lambda r, c, p: STRIPE if r % 2 else LINEN)]))
gaiter = lathe((0, -.24, .01), Y, [(.165, 0), (.172, .05), (.178, .16), (.19, .24)], 12)
node("cuff", [
    gaiter.grow(.015).solid(GREEN, smooth=True),
    lathe((0, .0, .01), Y, [(.165, -.05), (.215, -.04), (.235, .02), (.225, .06), (.14, .06)], 16).solid(CREAM), band((0, -.17, .01), Y, .185, .035, .045, BRASS, 12)])
shoe = lathe((0, 0, 0), Y, [(.20, -.135), (.215, -.07), (.20, .0), (.16, .06), (.10, .10), (0, .115)], 16)
long = lambda p: V((p.x * .92, p.y - max(0, p.z) * .20 * (p.y > -.1), p.z * (1.85 if p.z > 0 else 1.0) + .02))
node("foot", [
    shoe.deform(long).grow(.018).solid(GREEN, smooth=True),
    Skin([V((p.x * 1.02, p.y, p.z * (1.85 if p.z > 0 else 1.05) + .02)) for p in lathe((0, 0, 0), Y, [(.225, -.20), (.235, -.19), (.235, -.145), (.21, -.135)], 12).v], lathe((0, 0, 0), Y, [(.225, -.20), (.235, -.19), (.235, -.145), (.21, -.135)], 12).f, lathe((0, 0, 0), Y, [(.225, -.20), (.235, -.19), (.235, -.145), (.21, -.135)], 12).cell).solid(SOLE),
    # strap over the instep with a button
    sweep([(-.19, -.10, .12), (-.15, .03, .13), (0, .085, .135), (.15, .03, .13), (.19, -.10, .12)], [(.04, .018), (.04, .018)], 8, rect(2, 2, .4), V((0, 0, 1)), 1).solid(BRASS, "metal"), bolt((.185, -.03, .13), (1, .25, .15), .05, BRASS)])
node("upper", [ball((0, 0, 0), .115, INK), sweep([(0, 0, 0), (0, -.5, 0)], [.076, .066], 1, OCT, Z, 0).solid(COAL, "joint"), seg(-.2, .066, 10), seg(-.34, .062, 10)])
shell = dome((.03, -.01, 0), (.235, .22, .235), 14, 6, lat0=-32, lat1=90).turn(Z, -22, (.02, 0, 0))
node("pad", [
    shell.solid(GREEN, smooth=True, only=lambda r, c, p: r >= 0), shell.plates(BRASS, lambda r, c, p: 0 if r == 0 else None, h=.035, gap=0, bevel=.015, sink=.03, vary=0, facet=0), bolt((.12, .10, .195), (.4, .45, 1), .068, BRASS)])
node("fore", [ball((0, 0, 0), .098, COAL), sweep([(0, 0, 0), (0, -.46, 0)], [.068, .07], 1, OCT, Z, 0).solid(COAL, "joint"), seg(-.1, .064, 10)])
node("sleeve", cloth([lathe((0, -.40, 0), Y, [(.13, 0), (.125, .06), (.112, .12), (.1, .18), (.085, .24), (.06, .26)], 10).solid(lambda r, c, p: STRIPE if r % 2 else LINEN)]))
glove = lathe((0, -.40, 0), Y, [(.205, .0), (.218, .08), (.205, .17), (.185, .22)], 16)
node("gauntlet", [
    glove.solid(GREEN, smooth=True),
    lathe((0, -.185, 0), Y, [(.13, -.045), (.235, -.04), (.252, .01), (.235, .055), (.12, .06)], 16).solid(CREAM), lathe((0, -.405, 0), Y, [(.12, -.05), (.232, -.045), (.248, 0), (.23, .04), (.12, .045)], 16).solid(BRASS, "metal")])
# hand: the grip runs along z, the palm is at -y of the shaft, fingers close over it: finger = first joints (hinge at the knuckles), tip = second ones
node("hand", [ball((0, -.16, 0), .085, INK, n=8), box((0, -.095, 0), (.225, .13, .27), COAL, .045), [box((.10, -.045, z), (.055, .09, .06), INK, .02) for z in (-.1, -.033, .033, .1)],
              box((-.115, -.035, .055), (.08, .16, .10), COAL, .032), box((-.085, .045, .06), (.10, .08, .09), COAL, .03)])
node("finger", [box((0, .055, z), (.082, .13, .064), COAL, .024) for z in (-.1, -.033, .033, .1)])
node("tip", [box((0, .045, z), (.078, .115, .062), COAL, .024, (.85, .9)) for z in (-.1, -.033, .033, .1)])
# keys on a ring: hang along -y
key = lambda: [band((0, -.04, 0), Z, .035, .02, .022, BRASS, 10), cyl((0, -.09, 0), (0, -.27, 0), .015, BRASS, n=6, mat="metal", bevel=.004), box((.032, -.245, 0), (.055, .035, .02), BRASS, .005, mat="metal"), box((.026, -.19, 0), (.04, .025, .02), BRASS, .005, mat="metal")]
node("ring", scale([band((0, -.06, 0), Z, .05, .016, .018, BRONZE, 12)], 1.25))
node("key", scale(key(), 1.25))
# ================================================================ lance: the hand at 0, the point at z = 2.1, the butt at -1.5
spike = lathe((0, 0, .98), Z, [(0, 0), (.155, .0), (.205, .10), (.165, .42), (0, 1.12)], 8)
cage = [(.062, .60), (.185, .90)]
node("lance", [
    cyl((0, 0, -1.6), (0, 0, .62), .044, WOOD, n=8, bevel=.01, smooth=False), [band((0, 0, z), Z, .04, .026, .06, BRONZE, 10) for z in (-1.0, -.55, .32)], cyl((0, 0, -1.7), (0, 0, -1.5), .075, BRASS, .055, n=10, mat="metal", bevel=.02),
    band((0, 0, .585), Z, .045, .05, .07, BRASS, 12),
    mat("hot", [lathe((0, 0, 0), Z, cage, 8, False).solid(BRASS)]), [cyl((math.cos(a) * .068, math.sin(a) * .068, .60), (math.cos(a) * .195, math.sin(a) * .195, .91), .015, BRONZE, n=5, bevel=.003, mat="metal") for a in (PI * (i + .5) / 4 for i in range(8))],
    lathe((0, 0, .885), Z, [(.15, 0), (.235, .015), (.255, .05), (.255, .085), (.23, .12), (.15, .13)], 16).solid(BRONZE, "metal", True),
    mat("hot", [spike.solid(BRASS)])])
rig.export(ao=.4, floor=False)
