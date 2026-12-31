"""The small round spider that weaves stolen cable across the road (src/drum/art/cast/web.ts), and what its web is made of -> public/models/joc/drum/cast-spider.glb
    /opt/homebrew/bin/blender -b -P blender/cast_spider.py
Game axes (x right, y up, it looks along +z), see kit.py. Nodes: body (with the spool on its back), eye (looks along +z), leg: one piece from the origin to (0, 1, 0), drawn 16 times, stretched;
cable: a pipe of radius 1 from the origin to (0, 1, 0), drawn for every piece of the web; knot (radius about 1); lamp: a stolen little lamp, hangs from the origin."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

TEAL, TEALD, FACE, PLUM, INK = "#2FB3A4", "#136B69", "#7FDCCB", "#96397F", "#1D1730"
BRONZE, BRASS, WIRE, ROSE = "#B9762F", "#F0AE4A", "#D9CCF5", "#F28FB4"
material("live", 0, .3)
rig, G = Rig("drum/cast-spider"), {}


def node(name, parts):
    G[name] = o = V((len(G) * 12.0, 12, 0))
    rig.node(name, o, move(flat(parts), o))


skin = dome((0, 0, 0), (.42, .38, .38), 16, 9)
node("body", [
    skin.solid(lambda r, c, p: FACE if p.z > .16 and p.y < .10 else TEALD if r in (2, 6) else TEAL, smooth=True),
    lathe((0, 0, 0), Y, [(.425, -.03), (.45, -.015), (.45, .035), (.425, .05)], 16, False).deform(lambda q: V((q.x, q.y, q.z * .9))).solid(BRASS, "metal", True),
    # a smile with one tooth, rosy cheeks, a bobble on the head
    arc((0, -.10, .355), V((0, -.25, 1)), .095, .03, 200, 340, .02, INK, seg=6, bevel=.004), box((.04, -.185, .355), (.045, .05, .02), "#FFFFFF", .006), both([ball((.24, -.10, .285), (.055, .04, .03), ROSE, "paint", 8)]),
    cyl((0, .34, 0), (0, .45, 0), .06, BRONZE, n=8, mat="metal"), ball((0, .48, 0), .065, BRASS, "metal", 8),
    # the spool on its back, full of wire
    cyl((0, .06, -.30), (0, .06, -.40), .36, BRASS, n=14, mat="metal"), cyl((0, .06, -.38), (0, .06, -.66), .28, WIRE, n=14, bevel=.02), [ring((0, .06, z), Z, .265, .035, .05, "#A79AD0", "paint", 14) for z in (-.44, -.52, -.60)],
    cyl((0, .06, -.64), (0, .06, -.72), .36, BRASS, n=14, mat="metal"), bolt((0, .06, -.72), -Z, .09, BRONZE)])
R = .155
prof = lambda a: (R * math.sin(math.radians(a)), R * math.cos(math.radians(a)))
eye = lathe((0, 0, 0), Z, [prof(a) for a in (165, 125, 90, 60, 42, 40, 28, 14, 0)], 12, False)
node("eye", [eye.solid(lambda r, c, p: "#FFFFFF" if r < 4 else BRASS if r == 5 else INK, "gloss", True), plate(poly(8, .035), V((-.3, .34, 1)).normalized() * R * .985, (-.3, .34, 1), .01, "#FFFFFF", .002, mat="gloss")])
node("leg", [lathe((0, 0, 0), Y, [(.045, -.02), (.062, .1), (.05, .5), (.042, .9)], 6).solid(lambda r, c, p: PLUM if p.y < .75 else BRASS, "paint", True), ball((0, .97, 0), (.07, .06, .07), BRASS, "metal", 7)])
node("cable", [lathe((0, 0, 0), Y, [(1, 0), (1, 1)], 6, False).solid(WIRE, "live", True)])
node("knot", [ball((0, 0, 0), (1, .8, .8), WIRE, "paint", 9), ring((0, 0, 0), X, .75, .35, .5, "#A79AD0", "paint", 7), ring((0, 0, 0), Y, .8, .3, .42, WIRE, "paint", 7),
              sweep([(.2, -.5, .3), (.7, -1.6, .5), (.5, -2.6, .3)], [.28, .22], 3, poly(5)).solid(WIRE), sweep([(-.3, -.5, .3), (-.9, -1.2, .4), (-1.3, -2.0, .2)], [.28, .22], 3, poly(5)).solid(WIRE)])
node("lamp", [cyl((0, -.13, 0), (0, .02, 0), .085, BRASS, .05, n=9, mat="metal", bevel=.015), ball((0, -.25, 0), (.15, .17, .15), "#A98CFF", "live", 10),
              ring((0, -.25, 0), Y, .148, .02, .035, BRONZE, "metal", 10), lathe((0, 0, 0), Y, [(0, -.46), (.05, -.44), (.07, -.40)], 8, False).solid(BRASS, "metal", True)])
rig.export(ao=.4, floor=False)
