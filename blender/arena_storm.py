"""Level 4: a round platform above the storm clouds -> public/models/joc/arena_storm.glb
    /opt/homebrew/bin/blender -b -P blender/arena_storm.py
World axes and units, as in src/joc/view/frame.ts (camera at z = 6.2, enemy at z = -7, round floor centred on z = -4).
Nodes: floor, inlay (light), props, jib, load, isles, rotor_0..3. src/joc/arena/storm.ts gives them their materials and moves them."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

rig = Rig("arena_storm")
SLAB, DARK, STEEL, CONC = "#5C6078", "#2C3040", "#6E7488", "#767A8C"
YELLOW, LAMP, TEAL = "#C8923A", "#FFBE6A", "#74D6E6"
FZ = -4
O = V((0, 0, FZ))
on = lambda deg, r, y=0: V((math.sin(math.radians(deg)) * r, y, FZ - math.cos(math.radians(deg)) * r))      # 0 = straight behind the enemy, + = right

# ---------------------------------------------------------------- floor: rings of steel-grey stone, two grooves with light in them
N = 48
RINGS = [(1.7, 48, "#686C82"), (2.0, 4, None), (4.9, 6, "#5A5E75"), (5.45, 4, None), (8.1, 4, "#62667D"), (10.2, 3, "#565A70"), (11, 4, "#6C7084")]
disc = lathe((0, -.1, FZ), Y, [(11, -.9)] + [(r, 0) for r, _, _ in RINGS[::-1]] + [(0, 0)], N)
K = len(RINGS)


def slab(r, c, p):
    if r < 1 or p.z > 4.6 or r > K:
        return None
    _, per, col = RINGS[K - r]
    return (r, ((c + (r % 2) * per // 2) % N) // per) if col else None


rig.node("floor", (0, 0, 0), [
    disc.plates(lambda k: RINGS[K - k[0]][2], slab, gap=.07, h=.1, bevel=.035, vary=.1, facet=.015),
    disc.solid(lambda r, c, p: DARK),
    turn([ring((0, -.045, FZ), Y, a, .08, .1, "#8A7A62", n=N) for a in (4.9, 5.37)], Y, 180 / N, O),      # half a column, like the plates
    ring((0, -.35, FZ), Y, 10.95, .45, .5, shade(STEEL, .75), "paint", n=N)])
rig.node("inlay", (0, 0, 0), [arc((0, -.09, FZ), Y, 5.17, .15, a, a + 26, .05, TEAL, mat="glow", seg=8, bevel=.01) for a in (20, 74, 128, 182, 236, 290)] +
         [arc((0, -.09, FZ), Y, 1.85, .1, a, a + 50, .05, TEAL, mat="glow", seg=8, bevel=.01) for a in (35, 155, 275)])


# ---------------------------------------------------------------- the edge: low railing, lamp blocks
def lampblock(deg, r=10.75, w=1.5):
    p = [box((0, .26, 0), (w, .52, .62), shade(STEEL, .72), .08, top=(.92, .7)), box((0, .05, .1), (w * 1.12, .16, .8), DARK, .04),
         strip((0, .28, .29), (0, .12, 1), w * .74, .2, LAMP)]
    return move(turn(p, Y, -deg), on(deg, r))


rail = []
for i in range(-8, 8):                             # posts and two rails between them
    a, b = on(i * 13 + 6.5, 11.22), on(i * 13 + 19.5, 11.22)
    rail += [box(a + Y * .42, (.26, 1.05, .26), shade(STEEL, .7), .05, rot=(Y, -(i * 13 + 6.5))), box(a + Y * .97, (.36, .14, .36), shade(YELLOW, .7), .03, rot=(Y, -(i * 13 + 6.5)))]
    rail += [cyl(a + Y * h, b + Y * h, q, shade(STEEL, .85), n=6) for h, q in ((.82, .07), (.45, .045)) if i < 7]

# ---------------------------------------------------------------- near props, outside the free middle
# left: a storm tower that collects lightning, on its own pier
T = V((-14.3, 0, -16.2))
tower = [lathe(T, Y, [(2.7, -5), (2.7, -.3), (2.5, 0), (0, 0)], 12).solid(lambda r, c, p: shade(CONC, .5 if r == 0 else .62)),
         armour(lathe(T, Y, [(1.75, 0), (1.75, 1.0), (1.4, 1.35), (1.3, 5.2), (1.95, 5.8), (1.95, 6.5), (1.5, 6.95)], 12), lambda k: shade(YELLOW, .72) if k[0] == 5 else shade(CONC, .72 + .1 * (k[0] == 1)),
                lambda r, c, p: (r, c // 2) if r in (1, 3, 5) else (r, 0) if r in (2, 4, 6) else (r, c // 3) if r == 0 else None, h=.07),
         [strip(T + V((math.sin(a) * 1.42, 3.3, math.cos(a) * 1.42)), (math.sin(a), 0, math.cos(a)), .3, 2.4, TEAL) for a in (math.radians(q) for q in (15, 75, -45))],
         [strip(T + V((math.sin(a) * 2.0, 6.14, math.cos(a) * 2.0)), (math.sin(a), 0, math.cos(a)), .62, .22, LAMP) for a in (math.radians(q) for q in (0, 30, 60))],
         dome(T + Y * 6.9, (1.45, .9, 1.45), 12, 3, 0, 90).solid(shade(CONC, .7), "paint", True),
         cyl(T + Y * 7.6, T + Y * 9.4, .16, STEEL, .07, 8), [ring(T + Y * h, Y, .12, r, .12, shade(YELLOW, .8), n=12) for h, r in ((8.0, .42), (8.35, .32), (8.7, .22))], ball(T + Y * 9.5, .22, STEEL, "metal")]
# tanks and a thick pipe between the tower and the platform
Q = V((-10.6, 0, -13.7))
tanks = [cyl(Q + V((d, -.2, e)), Q + V((d, h, e)), r, shade(c, .75), n=12, bevel=.14) for d, e, h, r, c in ((0, -.3, 1.7, .62, YELLOW), (-1.15, .3, 1.2, .5, CONC))]
tanks += [ring(Q + V((0, 1.1, -.3)), Y, .6, .08, .16, DARK, "paint"), tube([Q + V((0, 1.6, -.3)), Q + V((-.3, 2.5, -.6)), Q + V((-1.6, 2.7, -1.2)), T + V((1.2, 2.6, .5))], .17, shade(STEEL, .7), "paint", 8, 10)]
# right: a crane with a crate on two cables
M = V((12.9, 0, -14.8))
H = 7.3
mast = [box(M + Y * -1.9, (3.4, 4.2, 3.2), shade(CONC, .5), .14), box(M + Y * .3, (2.3, .7, 2.3), shade(CONC, .68), .1),
        [box(M + V((a * .55, H / 2 + .4, b * .55)), (.24, H, .24), YELLOW, .05) for a in (-1, 1) for b in (-1, 1)]]
for i in range(4):
    y0, y1 = .7 + i * 1.7, .7 + (i + 1) * 1.7
    mast += [box(M + Y * y1, (1.42, .2, 1.42), shade(YELLOW, .8), .04)]
    s = 1 if i % 2 else -1
    mast += [cyl(M + V((-.55 * s, y0, .55)), M + V((.55 * s, y1, .55)), .07, shade(YELLOW, .7), n=5), cyl(M + V((-.55, y0, -.55 * s)), M + V((-.55, y1, .55 * s)), .07, shade(YELLOW, .7), n=5)]
mast += [strip(M + V((0, .32, 1.17)), Z, 1.3, .22, LAMP)]
rig.node("props", (0, 0, 0), [rail, [lampblock(a) for a in (-56, -35, -15, 15, 35, 56)], tower, tanks, mast])
J = M + Y * (H + .6)
TIP = J + V((-4.6, .55, 0))
beam = [cyl(J - Y * .35, J + Y * .1, .8, DARK, n=12), box(J + V((.1, .65, 0)), (1.5, 1.2, 1.3), shade(CONC, .8), .12), strip(J + V((-.15, .75, .68)), Z, .75, .4, LAMP),
        box(J + V((2.0, .5, 0)), (1.4, 1.0, 1.1), shade(DARK, 1.3), .1), box(J + V((1.1, .4, 0)), (1.0, .4, .6), YELLOW, .05), [box(J + V((-2.6, .2, b * .32)), (4.3, .2, .18), YELLOW, .04) for b in (-1, 1)], box(J + V((-2.4, .98, 0)), (3.7, .18, .2), YELLOW, .04)]
beam += [cyl(J + V((-.7 - i * .62, .2 if i % 2 else .98, 0)), J + V((-.7 - (i + 1) * .62, .98 if i % 2 else .2, 0)), .06, shade(YELLOW, .75), n=5) for i in range(6)]
beam += [cyl(TIP + V((.1, -.35, -.35)), TIP + V((.1, -.35, .35)), .34, DARK, n=12)]
rig.node("jib", J, beam)
B = TIP + V((.1, -3.6, 0))
rig.node("load", TIP + V((.1, -.35, 0)), [[cyl(TIP + V((.1 + s * .1, -.4, 0)), B + V((s * .5, .55, 0)), .035, DARK, n=5) for s in (-1, 1)], box(B, (1.5, 1.05, 1.2), shade("#8A6A4A", .9), .06),
        [box(B + V((s * .62, 0, 0)), (.2, 1.12, 1.28), shade(STEEL, .7), .03) for s in (-1, 1)], [box(B + Y * h, (1.56, .16, 1.28), shade(STEEL, .7), .03) for h in (-.46, .46)]], parent="jib")


# ---------------------------------------------------------------- far away, in the haze: a harbour city with waterfalls, windmills on floating rocks
def rock(c, r, seed, deep=1.0):
    q, c = random.Random(seed), V(c)
    return lathe(c, Y, [(0, -r * 1.3 * deep), (r * .3, -r * .9 * deep), (r * .75, -r * .35 * deep), (r, -.06 * r), (r * .94, .05 * r), (0, .07 * r)], 12).deform(
        lambda p: V((p.x + (p.y < c.y - .1 * r) * .12 * r * math.sin(p.x * 3 + seed), p.y + (p.y < c.y - .1 * r) * .1 * r * math.sin(p.x * 2 + seed * 2), (p.z - c.z) * .6 + c.z))).solid(lambda k, _, p: "#5E7068" if k >= 3 else "#4E5468")


def house(b, W, h, cap=True, glow=True):
    """round tower with a wide saucer head, dome and spire"""
    b = V(b)
    o = [cyl(b, b + Y * h, W, "#6A7086", W * .88, 10)]
    if cap:
        o += [lathe(b + Y * h, Y, [(W * .9, 0), (W * 1.55, W * .45), (W * 1.55, W * .8), (W * 1.2, W * 1.05), (0, W * 1.05)], 12).solid(lambda k, c, p: "#FFC888" if k == 1 and c % 3 == 0 else "#7C8298"),
              dome(b + Y * (h + W), (W * 1.05, W * .8, W * 1.05), 10, 3, 0, 90).solid("#8A90A6", "paint", True), cyl(b + Y * (h + W * 1.7), b + Y * (h + W * 3.6), W * .1, "#8A90A6", .02, 5)]
    if glow:
        o += [box(b + V((s * W * .45, h * .55, W * .82)), (W * .2, h * .6, W * .14), "#7FE0EE", .02) for s in (-1, 1)]
    return o


def deck(c, w, h, d, lights=0, col="#5A6078"):
    c = V(c)
    return [box(c - Y * h / 2, (w, h, d), col, .15), box(c + Y * .12, (w + .5, .34, d + .5), "#787E94", .08)] + \
           [box(c + V((w * ((i + .5) / lights - .5), -h * .32, d / 2 + .02)), (.9, .3, .12), "#FFC888", .02) for i in range(lights)]


D = -46
city = [deck((-34, 7.6, D), 15, 5.0, 8, 5), deck((-25.4, 6.2, D + 1), 7.5, 3.0, 6, 3), deck((-20.6, 5.2, D + 1.5), 4.6, 1.2, 4.5, 2),
        [box((x, y, D + 1), (1.3, h, 2.2), "#4C5268", .1) for x, y, h in ((-37, 1, 9), (-32.5, 1.5, 8), (-28, 1.2, 7.5), (-24.4, 2, 5))], rock((-32, 3.2, D - 3), 9, 3, .8),
        house((-37.5, 7.7, D), 1.7, 3.4), house((-31.4, 7.7, D), 1.45, 5.6), house((-34.2, 7.7, D - 2), 1.0, 7.4), house((-28.4, 6.3, D), .9, 4.2), house((-24.0, 6.3, D), 1.0, 2.2),
        # its own little crane
        box((-26.4, 9.0, D + 2), (.5, 5.2, .5), "#B98A48", .05), box((-24.8, 11.5, D + 2), (5.2, .45, .45), "#B98A48", .05, rot=(Z, 10)), box((-22.8, 10.4, D + 2), (.12, 2.4, .12), "#4C5268", .01)]
mills = [((-13.6, 6.6, -62), 3.0, [(-1.0, 6.0), (1.3, 4.2)], 5), ((28.0, 6.2, -52), 4.6, [(-2.2, 7.4), (1.6, 5.6)], 9)]
isles, k = [move(city, (4.5, 0, 0))], 0
for c, r, tw, seed in mills:
    isles += [rock(c, r, seed), deck(V(c) + Y * .5, r * 1.2, .5, r * .7, 2)]
    for dx, h in tw:
        b = V(c) + V((dx, .4, .5))
        isles += [cyl(b, b + Y * h, .24, "#A9AFC2", .13, 8), box(b + V((0, h, .1)), (.42, .42, .9), "#A9AFC2", .08)]
        hub = b + V((0, h, .7))
        L = h * .42
        rig.node(f"rotor_{k}", hub, [[turn(plate([(-.1, .1), (.12, .1), (.2, L * .3), (.03, L), (-.05, L)], hub, Z, .08, "#C4C9D8", .01), Z, 120 * i + 25 * k, hub) for i in range(3)], ball(hub, .24, "#A9AFC2", "paint", 8)])
        k += 1
# one more low outline far to the right, behind the crane
isles += [deck((42, 6.4, -58), 13, 4.5, 6, 3), rock((42, 3, -60), 7, 4, .8), house((38.6, 6.6, -58), 1.3, 4.4), house((43, 6.6, -58), 1.7, 3.0), house((47, 6.6, -58), 1.1, 6)]
rig.node("isles", (0, 0, 0), isles)
rig.export(ao=1.6, floor=False)
