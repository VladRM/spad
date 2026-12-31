"""Level 1: the round workshop at golden hour -> public/models/joc/arena_workshop.glb
    /opt/homebrew/bin/blender -b -P blender/arena_workshop.py
World axes and units, as in src/joc/view/frame.ts (camera at z = 6.2, enemy at z = -7, round floor centred on z = -4).
Nodes: floor, segments (light), room, props, gear_a, gear_b, arm, fore, lantern_R/_L, isles, ship. src/joc/arena/workshop.ts gives them their materials."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

rig = Rig("arena_workshop")
WOOD, DARK, PANEL, STONE = "#7E5238", "#503527", "#5C4238", "#7F7285"
WARM, BRONZE = "#FFD2A0", shade(C.bronze, .8)
FZ = -4
WZ, WX, WH = -17, 8.4, 13.5                       # back wall: z, half width, height
CY, R = 6.5, 6.3                                  # round window

# ---------------------------------------------------------------- floor: rings of stone plates, a turntable groove with light in it
N = 48
RINGS = [(1.3, 48, "#8C7A7C"), (3.95, 6, "#7E6C70"), (4.55, 4, None), (7.7, 4, "#88767A"), (8.3, 4, None), (11, 3, "#77666C")]
radii = [r for r, _, _ in RINGS][::-1]
disc = lathe((0, -.1, FZ), Y, [(11, -.6)] + [(r, 0) for r in radii] + [(0, 0)], N)
K = len(RINGS)


def slab(r, c, p):
    if r < 1 or p.z > 4.6 or r > K:
        return None
    _, per, col = RINGS[K - r]
    return (r, ((c + (r % 2) * per // 2) % N) // per) if col else None


rig.node("floor", (0, 0, 0), [
    disc.plates(lambda k: RINGS[K - k[0]][2], slab, gap=.07, h=.1, bevel=.035, vary=.09, facet=.015),
    disc.solid(lambda r, c, p: "#3A323C"),
    [ring((0, -.045, FZ), Y, a, .09, .1, BRONZE, n=N) for a in (3.95, 4.46, 7.7, 8.21)],
    ring((0, -.05, FZ), Y, 11, .3, .22, BRONZE, n=N),
    # boards between the turntable and the walls
    [plate(rect(1.92, 24), (x * 2, -.22, FZ - 4), Y, .06, shade(DARK, .9 + .2 * (x % 3 == 0) - .15 * (x % 2)), .02) for x in range(-8, 9) if x],
    plate(rect(34, 30), (0, -.5, FZ), Y, .1, "#2E2427", .02)])
rig.node("segments", (0, 0, 0), [arc((0, -.09, FZ), Y, rr, .13, a + 360 / k * .3, a + 360 / k * .7, .05, "#79CFDC", mat="glow", seg=6, bevel=.01)
                                 for rr, k in ((4.25, 12), (8.0, 16)) for a in (360 / k * (i + .5) for i in range(k)) if FZ - rr * math.sin(math.radians(a + 180 / k)) < 3])

# ---------------------------------------------------------------- back wall with the round window
ang = sorted([2 * PI * i / 56 for i in range(56)] + [math.atan2(y - CY, x) % (2 * PI) for x in (-WX, WX) for y in (-.3, WH)])


def onrect(a):
    c, s = math.cos(a), math.sin(a)
    k = min((WX if c > 0 else -WX) / c if abs(c) > 1e-6 else 1e9, ((WH if s > 0 else -.3) - CY) / s if abs(s) > 1e-6 else 1e9)
    return V((c * k, CY + s * k, WZ))


n = len(ang)
wall = Part([V((R * math.cos(a), CY + R * math.sin(a), WZ)) for a in ang] + [onrect(a) for a in ang],
            [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], PANEL, orient=False)
O = V((0, CY, WZ))
frame_ = [
    # chunky wooden segments around the glass, bronze inside, bolts on the joints
    [arc(O, Z, R + .42, .95, a + .8, a + 29.2, .75, WOOD if i % 2 else shade(WOOD, .86), bevel=.09, seg=5) for i, a in enumerate(range(0, 360, 30))],
    ring(O + Z * .3, Z, R - .16, .2, .5, BRONZE, n=56), [bolt(O + Z * .75 + V((math.cos(a), math.sin(a), 0)) * (R + .42), Z, .13, BRONZE) for a in (2 * PI * i / 12 for i in range(12))],
    # inner ring and short spokes leave the middle, behind the enemy, free
    ring(O + Z * .2, Z, 4.55, .16, .28, shade(WOOD, .8), "paint", n=48),
    [box(O + Z * .2 + V((math.cos(a), math.sin(a), 0)) * 5.45, (1.75, .16, .24), shade(WOOD, .8), .03, rot=(Z, math.degrees(a))) for a in (math.radians(22.5 + 45 * i) for i in range(8))],
    [box((s * (WX - .15), WH / 2, WZ + .35), (.95, WH + .4, .9), DARK, .1) for s in (-1, 1)],
    [box((s * (WX - .15), y, WZ + .5), (1.15, .3, 1.0), BRONZE, .06, mat="metal") for s in (-1, 1) for y in (1.2, 9.4)]]


# ---------------------------------------------------------------- side walls with shelves: authored facing +z, x from the window (-5) outwards
def books(x, y, z, seed, k=6):
    q, out = random.Random(seed), []
    for _ in range(k):
        w, h = q.uniform(.16, .28), q.uniform(.85, 1.25)
        out.append(box((x + w / 2, y + h / 2, z), (w * .94, h, .75), q.choice(["#8C3B34", "#3F5077", "#A9773F", "#5B6B4E", "#7A4A6A"]), .03))
        x += w
    return out


def shelfwall(items):
    o, bays = [], (-4.9, -1.75, 1.4, 4.55)
    o += [box((0, WH / 2, -.15), (10.4, WH + .5, .2), PANEL, .01)]
    o += [box((x, WH / 2, .55), (.32, WH, 1.3), WOOD, .06) for x in bays]
    o += [box((-.1, y, .6), (10, .26, 1.45), shade(WOOD, 1.08), .06) for y in (5.0, 8.2, 11.6)]
    o += [box((-.1, 2.2, .85), (10, .3, 2.0), shade(WOOD, 1.12), .07), box((-.1, 1.0, .65), (9.8, 2.1, 1.5), DARK, .05)]
    for i, (a, b) in enumerate(zip(bays, bays[1:])):
        m = (a + b) / 2
        o += [box((m, 1.05, 1.42), (2.6, 1.55, .12), shade(STONE, .62), .05), strip((m, 1.35, 1.5), Z, .95, .16, "#4E98A6")]
        for y in (5.0, 8.2, 11.6):               # rounded corners under each shelf, a round lamp in the middle
            for s in (-1, 1):
                e = m + s * 1.42
                o.append(plate([(0, 0), (-.75, 0), (-.42, -.1), (-.14, -.38), (0, -.8)][::1] if s > 0 else [(0, 0), (0, -.8), (.14, -.38), (.42, -.1), (.75, 0)], (e, y - .12, .85), Z, .3, shade(WOOD, .9), .04))
            o.append(cyl((m, y - .11, .75), (m, y - .2, .75), .3, WARM, n=12, mat="glow", bevel=.02))
            o.append(ring((m, y - .15, .75), Y, .3, .08, .1, BRONZE, n=12))
    return o + items


def pedestal(x, y, w=1.3):
    return [box((x, y + .19, .7), (w, .38, .95), shade(STONE, .8), .07, top=(.78, .78)), box((x, y + .2, 1.12), (w * .42, .12, .1), BRONZE, .02, mat="metal")]


def cup(x, y):
    p = lathe((x, y + .38, .7), Y, [(.3, 0), (.3, .1), (.09, .22), (.09, .42), (.4, .66), (.5, 1.2), (.42, 1.2), (.3, .8), (0, .7)], 12)
    h = [tube([(x + s * .42, y + 1.45, .7), (x + s * .8, y + 1.4, .7), (x + s * .35, y + 1.02, .7)], .05, BRONZE, "metal") for s in (-1, 1)]
    return [pedestal(x, y), p.solid(BRONZE, "metal", True), h]


def cog(c, axis, r, teeth, w, col=BRONZE, mat="metal", up=None):
    pts = []
    for i in range(teeth):
        for f, q in ((-.27, .82), (-.17, 1), (.17, 1), (.27, .82)):
            a = 2 * PI * (i + f) / teeth
            pts.append((math.cos(a) * r * q, math.sin(a) * r * q))
    a = V(axis).normalized()
    return [plate(pts, V(c) - a * w / 2, axis, w, col, min(.05, w * .3), up, mat), ring(V(c), axis, r * .5, r * .12, w * 1.5, shade(col, .75), mat, 16), cyl(V(c), V(c) + a * w * .95, r * .22, C.joint, n=10, mat="joint")]


def star(x, y):
    pts = [(math.cos(a) * r, math.sin(a) * r) for a, r in ((PI / 2 + PI * i / 5, .62 if i % 2 == 0 else .3) for i in range(10))]
    return [pedestal(x, y), cyl((x, y + .36, .7), (x, y + .7, .7), .08, C.joint, mat="joint"), plate(pts, (x, y + 1.15, .62), Z, .16, C.heroOrange, .05)]


def windmill(x, y):
    o = V((x, y + 1.35, .95))
    blades = [turn(box(o + Y * .42, (.24, .75, .05), C.heroCream, .02), Z, 45 + 90 * i, o) for i in range(4)]
    return [cyl((x, y, .7), (x, y + 1.3, .7), .34, "#8B4B3A", .2, 8), cyl((x, y + 1.3, .7), (x, y + 1.65, .7), .26, C.heroOrange, .02, 8), blades, bolt(o, Z, .09, BRONZE)]


def pot(x, y, z=.8, k=1.0, seed=1, pal=("#5E7F3E", "#6F9148", "#4C6B38")):
    q, out = random.Random(seed), [lathe((x, y, z), Y, [(.3 * k, 0), (.48 * k, .3 * k), (.42 * k, .62 * k), (.34 * k, .62 * k), (0, .5 * k)], 10).solid("#8D8796", "paint", True)]
    for i in range(9):
        a, l = i * 2.4 + q.random() * .4, q.uniform(.75, 1.15) * k
        d = V((math.cos(a), 0, math.sin(a)))
        b = V((x, y + .55 * k, z))
        p = [b, b + d * l * .35 + Y * l * .75, b + d * l * .95 + Y * l * (.55 + .4 * q.random())]
        out.append(sweep(p, [(.03 * k, .02 * k), (.24 * k, .025 * k), (.2 * k, .02 * k), 0], 5, rect(2, 2)).solid(pal[i % 3], "paint", True))
    return out


def vine(x, y, z, l, seed):
    q, out = random.Random(seed), [tube([(x, y, z), (x + .1, y - l * .5, z + .1), (x, y - l, z)], .03, "#4C6B38", "paint", 5, 6)]
    for i in range(int(l * 5)):
        s = -1 if i % 2 else 1
        out.append(plate([(0, -.2), (.13, 0), (0, .22), (-.13, 0)], (x + s * .13, y - (i + .5) / 5, z + .1), (s * .4, .2, 1), .02, q.choice(["#5E7F3E", "#6F9148", "#4C6B38"]), .005, up=(s * .6, -.7, 0)))
    return out


def crate(x, y, z, s, col=STONE):
    return [box((x, y + s * .4, z), (s * 1.4, s * .8, s), shade(col, .85), .06), box((x, y + s * .84, z), (s * 1.5, .12, s * 1.1), BRONZE, .03, mat="metal")]


def blade_plaque(x, y):                           # the first sword of the helper: steel, no light in it
    return [plate(rect(1.5, 4.6, .4), (x, y, .1), Z, .2, shade(STONE, .7), .06), plate(rect(1.15, 4.1, .3), (x, y, .3), Z, .08, DARK, .03),
            plate([(-.17, -1.3), (0, -1.7), (.17, -1.3), (.2, .55), (-.2, .55)], (x, y, .42), Z, .14, "#8FA6B2", .06), box((x, y + .68, .5), (.95, .26, .3), BRONZE, .05, mat="metal"),
            cyl((x, y + .8, .5), (x, y + 1.5, .5), .11, C.joint, mat="joint"), ball((x, y + 1.6, .5), .19, BRONZE, "metal"),
            box((x, y - 2.05, .35), (.8, .3, .3), BRONZE, .05, mat="metal"), box((x, y + 2.05, .35), (.8, .3, .3), BRONZE, .05, mat="metal")]


right = shelfwall([cup(-3.3, 5.13), star(-.2, 5.13), pot(3, 5.13, seed=4), books(-4.5, 8.33, .7, 3, 7), crate(-.3, 8.33, .8, 1.1),
                   crate(-3.9, 2.35, .9, .95), books(-1.4, 2.35, .8, 5, 6), pot(.6, 2.35, 1.0, .9, seed=2), crate(2.6, 2.35, .9, 1.1), vine(-1.75, 8.0, 1.35, 2.2, 1), vine(-4.4, 11.5, 1.3, 2.6, 2)])
left = shelfwall([windmill(-.2, 5.13), cup(2.6, 5.13), crate(-3.9, 8.33, .8, .9), books(-1.4, 8.33, .7, 8, 8),
                  crate(-.6, 2.35, .9, 1.0), books(.3, 2.35, .8, 12, 5), pot(2.6, 2.35, 1.0, 1.0, seed=6), vine(1.4, 8.0, 1.35, 2.4, 3), vine(-1.75, 11.5, 1.3, 2.0, 4)])
left = left + blade_plaque(-3.32, 5.4)
ALPHA = math.degrees(math.atan2(7.8, 6.2))
MID = V((WX + 2.95, 0, -13.1))
place = lambda p: move(turn(p, Y, -ALPHA), MID)
ends = [box((15.2, WH / 2, -2.5), (.4, WH + .5, 15), PANEL, .05)]
rig.node("room", (0, 0, 0), [wall, frame_, place(right), mirror(place(left)), both(ends)])


# ---------------------------------------------------------------- near props: they stand outside the free middle (|x| > 6)
P = V((8.6, 0, -9.0))
base = lathe(P, Y, [(1.15, -.1), (1.15, .35), (.95, .5), (.95, .8), (.7, .95), (0, .95)], 12)
E_, W_ = P + V((.55, 2.75, 0)), P + V((-.75, 4.1, .3))
rig.node("props", (0, 0, 0), [
    armour(base, lambda k: C.heroOrange if k[0] == 2 else shade(C.heroCream, .8), lambda r, c, p: (r, (c + r) // 2 % 6) if r in (0, 2, 3) else None, h=.05), ring(P + Y * .42, Y, .95, .16, .14, BRONZE),
    # crate with big screws in front of the arm, canister behind it
    box((10.0, .45, -7.6), (1.7, 1.0, 1.3), shade(STONE, .8), .09), box((10.0, .98, -7.6), (1.8, .14, 1.4), BRONZE, .04, mat="metal"),
    # bench with a plant and a blueprint on the left
    box((-9.3, 1.05, -8.9), (2.6, .26, 2.3), shade(WOOD, 1.15), .07), [box((-9.3 + a, .45, -8.9 + b), (.3, 1.1, .3), DARK, .05) for a in (-1, 1) for b in (-.85, .85)],
    pot(-9.6, 1.18, -9.2, 1.45, 11), plate(rect(1.5, .95), (-8.75, 1.18, -8.2), Y, .03, "#4A6296", .01),
    crate(-8.7, -.1, -11.0, 1.2, "#8A6A58"),
    cyl((-7.9, -.1, -9.9), (-7.9, .9, -9.9), .42, shade(C.heroOrange, .75), n=12), cyl((-7.9, .9, -9.9), (-7.9, 1.05, -9.9), .3, C.steel, n=12, mat="metal")])
rig.node("arm", P + Y * .95, [ball(P + Y * 1.05, .55, C.joint), cyl(P + V((0, 1.05, -.5)), P + V((0, 1.05, .5)), .42, C.heroOrange, n=12), limb(P + Y * 1.3, E_ - Y * .1, (.36, .34), (.3, .3), shade(C.heroCream, .85), 2)], parent="props")
rig.node("fore", E_, [cyl(E_ - Z * .48, E_ + Z * .48, .44, C.heroOrange, n=12), limb(E_ + (W_ - E_) * .15, W_, .27, .2, shade(C.heroCream, .85), 2),
                      ball(W_, .24, C.joint), cyl(W_, W_ + V((-.35, .1, .1)), .13, C.heroOrange), [horn([W_ + V((-.3, .08 + s * .06, .1)), W_ + V((-.6, .1 + s * .3, .1)), W_ + V((-.85, .12 + s * .05, .1))], [.08, .08, .03], C.steel, 4) for s in (-1, 1)]], parent="arm")

# lanterns on chains, they sway; pivot above the picture
L = V((7.0, 7.6, -12.4))
rig.pair("lantern", (7.0, 12.5, -12.4), [cyl(L + Y * .75, (7.0, 12.5, -12.4), .035, C.joint, n=5, mat="paint"), lathe(L, Y, [(.42, -.55), (.48, -.45), (.3, -.4)], 8).solid(DARK), lathe(L, Y, [(.55, .42), (.5, .55), (.12, .82), (0, .85)], 8).solid(DARK),
    lathe(L, Y, [(.26, -.42), (.4, -.1), (.4, .2), (.3, .45)], 8).solid(WARM, "glow", True), [box(L + V((math.cos(a) * .44, 0, math.sin(a) * .44)), (.06, 1.0, .06), DARK, .01) for a in (PI / 4 + PI / 2 * i for i in range(4))]])
# two cogs over the left shelves, turning slowly
face = V((.78, 0, .62))
for nm, g, r, t in (("gear_a", V((-10.0, 9.95, -13.6)), 1.15, 12), ("gear_b", V((-8.95, 10.85, -15.0)), .85, 9)):
    rig.node(nm, g, cog(g, face, r, t, .22))


# ---------------------------------------------------------------- far away, outside: floating islands with domes, in the haze
def isle(c, r, seed, towers):
    q, c = random.Random(seed), V(c)
    rock = lathe(c, Y, [(0, -r * 1.1), (r * .3, -r * .75), (r * .72, -r * .3), (r, -.06 * r), (r * .92, .05 * r), (0, .08 * r)], 12).deform(lambda p: V((p.x + (p.y - c.y) * .12, p.y, (p.z - c.z) * .6 + c.z)) + V(((p.y - c.y < 0) * .1 * r * math.sin(p.x * 3 + p.z * 5), 0, 0)))
    out = [rock.solid(lambda k, _, p: "#7E8A62" if k >= 3 else "#8A7488")]
    for dx, w, h in towers:
        b = c + V((dx * r, 0, q.uniform(-.1, .1) * r))
        W, H = w * r, h * r
        out += [cyl(b, b + Y * H, W, "#CDB6B0", W * .86, 10), cyl(b + Y * H, b + Y * (H + W * .22), W * 1.2, "#A8705F", n=10), dome(b + Y * (H + W * .2), (W * .95, W * .75, W * .95), 10, 3, 0, 90).solid("#D98A62", "paint", True), cyl(b + Y * (H + W * .8), b + Y * (H + W * 1.9), W * .1, "#CDB6B0", .01, 5)]
    return out


big = isle((-10.5, 8.0, -46), 4.6, 3, [(-.55, .16, .35), (-.2, .2, .75), (.12, .27, .5), (.45, .15, .95), (.7, .11, .3)])
sml = isle((11.6, 9.6, -54), 3.6, 9, [(-.5, .17, .5), (0, .25, .8), (.5, .16, .4)])
rig.node("isles", (0, 0, 0), [big, sml, arc((12.0, 9.6, -55.5), Z, 5.2, .7, 0, 180, .7, "#C4AAA8", seg=18, bevel=.1)])
# a little airship
S_ = V((0, 15.5, -50))                          # not at the origin: it would shade the floor
rig.node("ship", S_, move([dome((0, 0, 0), (.72, 1.5, .72), 10, 6).turn(Z, 90).solid(lambda r, c, p: "#D9825A" if c % 2 else "#EAD8C6"),
                      box((0, -.95, 0), (1.0, .3, .4), "#7E5238", .05), [plate([(0, 0), (.6, .5), (.75, .5), (.6, 0)], (-1.95, 0, 0), Z, .06, "#C96A48", .01), plate([(0, 0), (.6, 0), (.75, -.5), (.6, -.5)], (-1.95, 0, 0), Z, .06, "#C96A48", .01)]], S_))
rig.export(ao=1.6, floor=False)
