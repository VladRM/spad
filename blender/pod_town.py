"""The bridge to the dragon's terrace (docs/POD.md) -> public/models/joc/pod/town.glb       /opt/homebrew/bin/blender -b -P blender/pod_town.py
Laid out by src/pod/art/town.ts; the pieces of the Sun Dragon's platform (duel_lib.py) in darker, more neutral stone, with the small things of pod_lib.py. y = 0 is the road, the clouds begin at about -9.
What stands beside the road looks along +z (towards the road) and runs along x: rail (2.75 long), post, lamp (glow = its glass), obelisk, city0..city5 and city0_far.. with less on them (front at z = 0, lips of the falls: LIPS in town.ts).
What spans the road lies along x: arch, overbridge, pylon. ring: a mini-arena, middle = origin, wall 7.5 out, top 1.22, open towards +z and -z. gate, door_R, door_L (hinge at x 3.95): seen from +z. crown: what carries the terrace, seen from the road."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pod_lib import *
rig = Rig("pod/town")
# every node far from the others, so that none lies in the shade of another; the game reads only what is round the pivot
def put(name, pivot, parts): o = V((300. * len(rig.nodes), 0, 0)); rig.node(name, V(pivot) + o, move(flat(parts), o))

# ── balustrade: step, foot rail, hand rail with a bronze line, a stout baluster; outside the girder of the bridge
L = 2.75
put("rail", (0, 0, 0), [raw((0, .02, .1), (L, .28, 1.2), DEEPST, "slab"), box((0, .2, 0), (L, .2, .7), STONE, .05, mat="slab"),
    # the hand rail: broad, its upper edges cut off so that the evening lies on them, a wide bronze band on top
    sweep([V((-L / 2, .92, 0)), V((L / 2, .92, 0))], [(1, 1)] * 2, 1, [(-.27, -.16), (.27, -.16), (.29, .0), (.17, .15), (-.17, .15), (-.29, .0)], smooth=0).solid(lambda a, b, p: PALE if b in (1, 2, 4) else STONE, "slab"),
    raw((0, 1.085, 0), (L, .05, .25), GOLD, "metal"), raw((0, .52, 0), (L, .13, .15), DEEPST, "slab"), raw((0, .315, .24), (L, .05, .1), TRIM, "metal"),
    box((0, .54, 0), (.42, .54, .32), STONE, .06, mat="slab"), box((-.92, .54, 0), (.2, .54, .22), DUSK, .03, mat="slab"), box((.92, .54, 0), (.2, .54, .22), DUSK, .03, mat="slab"), raw((0, -.62, -.36), (L, 1.05, .4), STONE), raw((0, -.34, -.6), (L, .16, .1), TRIM, "metal"), raw((0, .165, .68), (L, .06, .09), GOLD, "metal")])
# a stout post with its panel of amber light on the side of the road and on the sides seen along it
def panel(o, deg, w=.36, h=.5): return face([plate(rect(w + .24, h + .24, .1), (0, 0, 0), Z, .13, GOLD, .05, mat="metal"), plate(rect(w, h, .06), (0, 0, .1), Z, .04, AMBER, .012, mat="glow")], o, deg)
put("post", (0, 0, 0), [box((0, .12, 0), (1.14, .36, 1.06), DEEPST, .07, mat="slab"), box((0, .62, 0), (.92, .98, .86), STONE, .13, (.88, .86), mat="slab"), box((0, 1.14, 0), (1.06, .28, 1.0), PALE, .11, (.8, .78), mat="slab"), box((0, 1.32, 0), (.66, .09, .62), GOLD, .035, mat="metal"), raw((0, -.8, -.3), (.8, 1.6, .8), DEEPST), panel((0, .64, .4), 0), panel((.42, .64, 0), 90, .3), panel((-.42, .64, 0), -90, .3)])

# ── lamp: a pillar on the balustrade that holds up a little sun: a bronze ring with rays, in it a ball of glass
def lamp():
    p = [box((0, .14, 0), (1.26, .4, 1.14), DEEPST, .07, mat="slab"), box((0, .74, 0), (.96, 1.1, .9), STONE, .13, (.84, .82), mat="slab"), box((0, 1.34, 0), (1.06, .24, .98), PALE, .09, (.82, .8), mat="slab"), box((0, 1.49, 0), (.7, .09, .66), GOLD, .035, mat="metal"), panel((0, .74, .41), 0), panel((.42, .74, 0), 90, .3), panel((-.42, .74, 0), -90, .3),
         box((0, 1.78, 0), (.44, .5, .42), STONE, .09, (.7, .7), mat="slab"), turned([(.2, 2.0), (.29, 2.06), (.29, 2.14), (.16, 2.2), (.17, 2.3), (.27, 2.40), (.35, 2.51), (.32, 2.55)], 12, lambda a, b, q: GOLD if a in (1, 5, 6) else TRIM, (0, 0, 0), "metal")]
    # the sun stands across the road, round the glass: a flat ring with pointed rays, long and short
    o = V((0, 2.86, 0)); p += [ring(o, X, .575, .1, .13, GOLD, "metal", 20)]
    for i in range(16):
        a = 2 * PI * i / 16; d = V((0, math.cos(a), math.sin(a))); t = V((0, -math.sin(a), math.cos(a))); big = i % 2 == 0
        if d.y < -.8: continue
        b, e, w = o + d * .6, o + d * (1.02 if big else .82), .11 if big else .075
        p.append(loft([[b + t * w + X * .05, b + X * .09, b - t * w + X * .05, b - t * w - X * .05, b - X * .09, b + t * w - X * .05], [e]]).solid(GOLD if big else TRIM, "metal"))
    p += [turned([(.13, 3.26), (.15, 3.31), (.07, 3.4), (.02, 3.56)], 8, GOLD, (0, 0, 0), "metal"), dome(o, .43, 18, 12).solid(CYAN, "glow", True)]; return p
put("lamp", (0, 0, 0), lamp())
put("lamp_far", (0, 0, 0), [raw((0, .7, 0), (.96, 1.5, .9), STONE, "slab"), raw((0, 1.4, 0), (1, .2, .92), PALE, "slab"), plate(rect(.44, .6), (0, .76, .43), Z, .05, AMBER, .01, mat="glow"), plate(rect(.4, .6), (-.46, .76, 0), -X, .05, AMBER, .01, mat="glow"), turned([(.3, 1.5), (.16, 1.8), (.16, 2.3), (.34, 2.52)], 6, TRIM, (0, 0, 0), "metal"),
    ring((0, 2.86, 0), X, .575, .1, .13, GOLD, "metal", 10), [plate([(-.12, .58), (.12, .58), (0, 1.0)], (.03, 2.86, 0), X, .05, GOLD, .01, up=V((0, math.cos(a), math.sin(a))), mat="metal") for a in (PI / 4 * i for i in range(8)) if math.cos(a) > -.8], dome((0, 2.86, 0), .43, 9, 6).solid(CYAN, "glow", True)])

# ── things that pass by
def obelisk():
    p = [turned([(1.5, -16), (1.5, -1.6), (1.75, -1.3), (1.75, -.5), (1.3, -.2), (1.05, .4)], 8, lambda a, b, q: TRIM if a == 3 else shade(STONE, .85 if b % 2 else 1), (0, 0, -1.6)), box((0, 2.1, -1.6), (1.5, 3.6, 1.5), STONE, .14, (.74, .74)), box((0, 4.05, -1.6), (1.5, .4, 1.5), PALE, .12, mat="slab"), box((0, 4.32, -1.6), (1.1, .16, 1.1), GOLD, .04, mat="metal"),
         box((0, 4.75, -1.6), (.95, .7, .95), STONE, .06, (.86, .86), mat="slab"), loft([[V((a * .4, 5.1, -1.6 + b * .4)) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))], [V((0, 7.8, -1.6))]]).solid(STONE, "slab"), box((0, 5.12, -1.6), (.92, .1, .92), GOLD, .03, mat="metal")]
    p += [plate(rect(.3, 1.9, .08), (0, 2.2, -.93), Z, .1, TRIM, .02, mat="metal"), plate(rect(.17, 1.6, .05), (0, 2.2, -.86), Z, .06, CYAN, .01, mat="glow")]
    p += [move(bush(1.3, .3), (0, .42, -.75)), move(vines(1.5, 1.2), (0, .4, -.5))]
    return p
put("obelisk", (0, 0, 0), obelisk())

def arch():
    p = []
    for s in (-1, 1):
        p += [box((s * 5.7, -5, 0), (2, 11, 2.2), DEEPST, .15), box((s * 5.6, 3, 0), (1.7, 5.4, 1.9), STONE, .16, (.86, .9)), box((s * 5.55, .5, 0), (2.2, .9, 2.4), PALE, .12, mat="slab"), box((s * 5.5, 5.8, 0), (1.9, .5, 2.1), PALE, .12, mat="slab"), box((s * 5.5, 6.12, 0), (1.5, .16, 1.7), GOLD, .04, mat="metal")]
        for k in (-1, 1): p += [plate(rect(.44, 3.1, .1), (s * 5.55, 3.1, k * .88), Z * k, .1, TRIM, .02, mat="metal"), plate(rect(.24, 2.7, .06), (s * 5.55, 3.1, k * .95), Z * k, .06, CYAN, .01, mat="glow")]
    p += [arc((0, 5.2, -.75), Z, 5.5, 1.0, 12, 168, 1.5, STONE, seg=14, bevel=.1), arc((0, 5.2, -.9), Z, 4.95, .16, 8, 172, 1.8, TRIM, seg=14, bevel=.03, mat="metal"), arc((0, 5.2, -.6), Z, 6.1, .22, 30, 150, 1.2, PALE, seg=10, bevel=.05)]
    # keystone: a sun
    p += [box((0, 10.75, 0), (1.7, 1.7, 1.9), PALE, .16), ring((0, 10.75, 0), Z, .62, .16, 2.2, GOLD, "metal", 16), plate(poly(12, .6), (0, 10.75, .95), Z, .12, AMBER, .03, mat="glow"), plate(poly(12, .6), (0, 10.75, -.95), -Z, .12, AMBER, .03, mat="glow")]
    p += [horn([(0, 11.5, 0), (0, 12.6, 0), (0, 14.2, 0)], [(.34, .34), (.22, .22), .03], GOLD, 3, per=3, section=OCT, mat="metal", up=Z)] + [turn(horn([(0, 11.4, 0), (0, 12.2, 0), (0, 13.1, 0)], [(.26, .26), (.18, .18), .03], GOLD, 3, per=3, section=OCT, mat="metal", up=Z), Z, k * 24, (0, 5.2, 0)) for k in (-1, 1)]
    for s in (-1, 1): p += [face(hung(1.0, 2.6, INDIGO), (s * 4.78, 5.2, 0), -90 * s), [move(bush(1.5, .34), (s * 5.5, 6.2, k * .75)) for k in (-1, 1)], face(vines(1.6, 1.5), (s * 5.5, 6.2, -1.08), 180)]
    return p
put("arch", (0, 0, 0), arch())

def overbridge():
    p = [box((0, 8.2, 0), (24, 1.5, 3), STONE, .12), box((0, 9.1, 0), (24, .34, 3.4), PALE, .08, mat="slab"), box((0, 7.42, 0), (24, .2, 3.2), GOLD, .04, mat="metal"), [box((s * x, y, 0), (w, .5, 2.2), PALE if y > 7 else STONE, .08, mat="slab") for s in (-1, 1) for x, y, w in ((5.9, 7.1, 1.9), (6.2, 6.65, 1.2))]]
    for k in (-1, 1):
        p += [plate(rect(.5, .74, .12), (x, 8.2, k * 1.49), Z * k, .06, TRIM, .02, mat="metal") for x in (-9.6, -7.2, -4.8, -2.4, 2.4, 4.8, 7.2, 9.6)] + [plate(rect(.32, .54, .08), (x, 8.2, k * 1.54), Z * k, .05, AMBER, .01, mat="glow") for x in (-9.6, -7.2, -4.8, -2.4, 2.4, 4.8, 7.2, 9.6)]
        p += [box((x, 9.6, k * 1.4), (.5, .7, .4), STONE, .06) for x in range(-11, 12, 2)] + [raw((0, 9.98, k * 1.4), (24, .16, .4), PALE), plate(poly(16, 1.0), (0, 8.3, k * 1.48), Z * k, .16, GOLD, .05, mat="gloss"), plate(poly(16, .5), (0, 8.3, k * 1.64), Z * k, .08, AMBER, .02, mat="glow")]
    # it is somebody's garden: plants over the edge, banners and lanterns under it
    for k in (-1, 1): p += [move(bush(2.6, .42, k < 0), (x, 9.32, k * 1.5)) for x in ((-4, 4) if k < 0 else (4,))] + [face(vines(2.8, 1.9, 8), (x, 9.2, k * 1.72), 0 if k > 0 else 180) for x in ((-7.6, -4, 4, 7.6) if k < 0 else (-4,))]
    p += [face(banner(1.1, 2.3, INDIGO if x < 0 else TEAL, -.55), (x, 7.2, 0), 90) for x in (-3.9, 3.9)] + [[lantern((x, 6.35, z)), raw((x, 7.0, z), (.04, 1.0, .04), TRIM, "metal")] for x in (-2.6, 2.6) for z in (-.9, .9)]
    return p
put("overbridge", (0, 0, 0), overbridge())

def pylon():
    p, H = [], 27.
    for s in (-1, 1):
        a, b, c = V((s * 6.7, -16, 0)), V((s * 6.1, 0, 0)), V((s * 4.6, H, 0))
        p += [strut(a, b, 2.7, 3.2, DEEPST, bevel=.2), strut(b, b.lerp(c, .46), 1.9, 2.4, STONE), strut(b.lerp(c, .46), c, 1.5, 1.9, STONE)]
        p += [box(b.lerp(c, k), (w, .7, w * 1.24), PALE, .14) for k, w in ((.02, 2.5), (.46, 2.2), (.78, 1.9))] + [box(b.lerp(c, k) + Y * .42, (w, .18, w * 1.24), GOLD, .04, mat="metal") for k, w in ((.02, 2.2), (.46, 1.95), (.78, 1.65))]
        for k in (-1, 1):
            for t0, t1 in ((.08, .4), (.52, .74)):
                q0, q1 = b.lerp(c, t0), b.lerp(c, t1); m = (q0 + q1) / 2; h = (q1 - q0).length; w = 1.24 if t0 < .5 else .97
                p += [plate(rect(.5, h, .1), m + Z * k * (w - .03), Z * k, .08, TRIM, .02, mat="metal"), plate(rect(.28, h - .3, .06), m + Z * k * (w + .05), Z * k, .05, CYAN, .01, mat="glow")]
        p += [horn([c, c + V((s * .1, 2.4, 0)), c + V((-s * .9, 5.4, 0))], [(.7, .8), (.5, .55), .04], GOLD, 4, per=4, section=OCT, mat="metal", up=Z)]
        # cables down to the balustrade, before and behind
        for t, z in ((.93, 25), (.84, 15)):
            for k in (-1, 1): p.append(strut(b.lerp(c, t) + X * s * .7, (s * 5.1, .2, k * z), .075, .075, TRIM, "metal", .01))
    p += [box((0, 13.2, 0), (9.6, 1.3, 1.7), STONE, .14), box((0, 13.98, 0), (9.4, .2, 1.4), GOLD, .04, mat="metal"), box((0, 21.4, 0), (8.6, 1.1, 1.4), STONE, .12), box((0, 26.6, 0), (9.2, 1.2, 1.6), PALE, .14)]
    o = V((0, 17.4, 0)); p += [ring(o, Z, 2.2, .5, 1.0, TRIM, "metal", 24), ring(o, Z, 1.0, .22, 1.2, GOLD, "metal", 16)] + [plate(poly(16, 1.0), o + Z * k * .2, Z * k, .2, AMBER, .03, mat="glow") for k in (-1, 1)] + [strut(o + V((math.cos(a), math.sin(a), 0)) * 1.2, o + V((math.cos(a), math.sin(a), 0)) * 2.25, .16, .3, GOLD, "metal") for a in (i * PI / 4 for i in range(8))]
    return p
put("pylon", (0, 0, 0), pylon())

# ── the sun city, close by: piers out of the clouds, on them halls, towers, gates; front at z = 0
def pier(x, z, r, top=0., n=12, col=STONE):
    return turned([(r * .92, -17), (r * .92, top - 2.2), (r * 1.1, top - 1.7), (r * 1.12, top - .5), (r * 1.0, top)], n, lambda a, b, q: GOLD if a == 2 else shade(DEEPST if a == 0 else col, .86 if b % 2 else 1.02), (x, 0, z))
def cap(x, z, r, y, n=12): return turned([(r, y), (0, y + .02)], n, STONE, (x, 0, z))
def columns(o, r, y, h, k, a0=-80, a1=80, w=.34): return [[cyl(V(o) + V((math.sin(a) * r, y, math.cos(a) * r)), V(o) + V((math.sin(a) * r, y + h, math.cos(a) * r)), w, PALE, w * .86, 7, .03), box(V(o) + V((math.sin(a) * r, y + h, math.cos(a) * r)), (w * 2.7, .22, w * 2.7), TRIM, .03, mat="metal", rot=(Y, math.degrees(a)))] for a in (math.radians(a0 + (a1 - a0) * (i + .5) / k) for i in range(k))]
def tall(x, z, r, h, y=0., k=4, tone=STONE):      # round tower: base, shaft with long slits, crown of a balcony, cone
    o = (x, y, z); return [lathe(o, Y, [(r * 1.3, -1), (r * 1.3, h * .07), (r * 1.02, h * .1), (r * .96, h * .5), (r * 1.18, h * .53), (r * 1.18, h * .58), (r * .84, h * .6), (r * .8, h * .8), (r * 1.06, h * .83), (r * 1.06, h * .87), (r * .5, h * .95), (r * .12, h * 1.12), (0, h * 1.25)], 10, False).solid(lambda a, b, p: GOLD if a in (4, 8) else PALE if a in (5, 9) else DUSK if a > 9 else shade(tone, (.88 if b % 2 else 1.04) * (.86 if a in (3, 5) else 1))),
        windows(o, r * .97, h * .3, h * .24, r * .22, 3, -66, 66, CYAN), windows(o, r * .8, h * .7, h * .11, r * .2, k, -80, 80, AMBER), cyl((x, y + h * 1.08, z), (x, y + h * 1.4, z), r * .2, GOLD, .02, 6, .01, 'gloss')]
around = lambda o, r, y, k, a0, a1, make: [face(make(i), V(o) + V((math.sin(a) * r, y, math.cos(a) * r)), math.degrees(a)) for i in range(k) for a in (math.radians(a0 + (a1 - a0) * (i + .5) / k),)]
G = lambda p: move(scale(p, 1.24), (0, .4, -2.6))
quay = lambda w, z=0.: [box((0, -.02, z - .7), (w, .4, 1.5), PALE, .08, mat="slab"), raw((0, -.3, z + .02), (w, .12, .08), GOLD, "metal")]
full = lambda make: make() if FULL.on else []

def sun_hall():      # round, a walk of columns, a garden on its roof, a dome
    o = (0, 0, -5.6); return [pier(0, -5.6, 5.4, 0, 16), cap(0, -5.6, 5.4, 0, 16), columns(o, 4.9, 0, 3.2, 7),
        turned([(4.1, 0), (4.1, 3.3), (5.4, 3.4), (5.5, 3.9), (4.7, 4.0), (4.2, 4.2), (4.2, 7.3), (4.7, 7.5), (4.75, 7.95), (4.0, 8.1)], 16, lambda a, b, p: PALE if a in (2, 3, 7) else shade(SAND if a < 2 else STONE, .92 if b % 2 else 1.06), o), ribs(3.9, 8.2, 16, o, w=.16), turned([(5.5, 3.5), (5.58, 3.56), (5.58, 3.76), (5.5, 3.82)], 16, GOLD, o, "metal"),
        around(o, 4.1, 1.7, 4, -84, 84, lambda i: win(.9, 2.0)), around(o, 4.2, 5.75, 6, -88, 88, lambda i: win(.86, 1.7, flowers=i % 2 == 0)), full(lambda: around(o, 5.1, 3.95, 8, -95, 95, lambda i: [bush(1.5, .34), move(vines(1.7, 1.5), (0, 0, .42))])),
        tall(-5.9, -7.6, 1.2, 13, -1), tall(5.8, -6.8, .9, 9.6, -1, tone=CLAY), full(lambda: [crate((-3.7, 0, -1.3), .8, 20), crate((-3.5, .8, -1.4), .6, 50), jar((3.6, 0, -1.5)), jar((4.3, 0, -2.0), .7)])]
def gold_gate():
    return [box((0, -8, -4.6), (12.6, 17, 8), DEEPST, .3), box((0, .1, -4.4), (13.2, .8, 8.6), PALE, .16, mat="slab"), box((0, 4.2, -5.4), (12, 7.6, 6.4), STONE, .3, (.95, .95)), box((0, 8.2, -5.4), (12.4, .7, 6.8), PALE, .14, mat="slab"), box((0, 7.76, -5.4), (12.1, .22, 6.5), GOLD, .05, mat="metal"), hall(0, 8.6, -5.8, 3.7, 3.2, 2, 14, 5),
        G([arc((0, 2.4, 0), Z, 2.9, 1.1, 0, 180, 1.0, PALE, seg=12, bevel=.1, mat="slab"), arc((0, 2.4, 1), Z, 2.45, .3, 0, 180, .3, GOLD, seg=12, bevel=.05, mat="gloss"), [box((k * 2.9, 1.0, .5), (1.1, 3.2, 1.1), PALE, .1, mat="slab") for k in (-1, 1)], plate([(-2.3, -1.6), (2.3, -1.6), (2.3, 0)] + [(2.3 * math.cos(PI * i / 8), 2.3 * math.sin(PI * i / 8)) for i in range(1, 8)] + [(-2.3, 0)], (0, 2.4, .1), Z, .2, MOLTEN, .02, mat="molten"), box((0, 5.55, .7), (.9, .9, .8), GOLD, .12, mat="gloss")]),
        [box((k * 3.2, .8, -.7), (.6, .8, 3.0), TRIM, .08, mat="metal") for k in (-1, 1)], [move(win(.8, 2.1, flowers=True), (k * 5.15, 5.0, -2.3)) for k in (-1, 1)], [face(win(.8, 1.7), (s * 5.85, 4.6, -5.2), 90 * s) for s in (-1, 1)],
        full(lambda: [[move(banner(1.0, 3.2, INDIGO if k > 0 else TEAL, .25), (k * 4.2, 7.6, -2.3)) for k in (-1, 1)], [move([bush(3.4, .42), move(vines(3.6, 1.6), (0, 0, .3))], (k * 4.1, 8.56, -2.2)) for k in (-1, 1)], [urn((k * 5.3, .5, -.9), .5) for k in (-1, 1)], [face(balcony(2.2), (s * 5.85, 3.0, -5.2), 90 * s) for s in (-1, 1)]]), tall(-7.4, -4.4, 1.15, 13, -1), tall(7.4, -4.4, 1.0, 11, -1)]
def water_steps():
    return [rock(0, -6, 6.4, .2, 311, n=10, col=STONE), rock(-6.4, -5, 3.4, -1.4, 312, n=8, col=STONE), rock(6, -4.4, 3.2, -.6, 313, n=8, col=DUSK), box((0, 3.4, -7), (8.4, 6.8, 4.6), STONE, .26, (.92, .92)), box((0, 7.0, -6.6), (9.2, .8, 5.8), PALE, .16, mat="slab"), box((0, 6.5, -6.6), (8.9, .2, 5.5), GOLD, .04, mat="metal"), [box((k * 1.9, 7.7, -4.6), (.5, 1.0, 2.6), SAND, .1, mat="slab") for k in (-1, 1)], hall(0, 7.3, -7.6, 2.6, 2.4, 2, 14, 5),
        [box((x, 2.2, -4.5), (.9, 4.6, .8), PALE, .12, mat="slab") for x in (-3.8, 3.8)], box((0, .5, -2.4), (6.4, .7, 3.4), PALE, .14, mat="slab"), [box((k * 3, .9, -2.4), (.5, .7, 3.4), SAND, .1, mat="slab") for k in (-1, 1)], tall(-6.4, -5.4, 1.0, 11, -1.4), house(6.1, -3.0, 3.2, 4.4, 3.2, CLAY, "tent", -.6), move(win(.8, 1.5, flowers=True), (6.1, 2.2, -3.0)), face(win(.7, 1.4, shut=True), (4.5, 2.2, -4.6), -90),
        full(lambda: [[move(hung(1.0, 2.6, INDIGO), (k * 2.75, 6.0, -4.7)) for k in (-1, 1)], [move([bush(1.7, .45), move(vines(1.9, 2.6), (0, 0, .4))], (k * 3.3, 7.4, -4.0)) for k in (-1, 1)], [move(bush(2.6, .5), (k * 4.4, .3, -2.4)) for k in (-1, 1)], [urn((k * 3, 1.25, -.9), .42) for k in (-1, 1)], turned([(.16, 0), (.12, 1.7)], 6, WOOD, (-5.2, -.6, -2.8), "cloth"), [tuft((-5.2 + x, 1.7 + y, -2.8 + z), r, None, 7) for x, y, z, r in ((0, 0, .3, .6), (-.6, .3, 0, .55), (.6, .25, 0, .55), (.1, .75, .1, .6), (-.35, 1.2, 0, .45), (.4, 1.1, .1, .42), (0, 1.55, 0, .36))]])]
def dish_tower():
    o = (0, 0, -4.6); return [pier(0, -4.6, 3.9, 0, 14), cap(0, -4.6, 3.9, 0, 14), turned([(3.0, 0), (3.0, .8), (2.5, 1.0), (2.4, 4.6), (3.0, 4.9), (3.05, 5.4), (1.8, 5.6), (1.4, 7.2)], 14, lambda a, b, p: PALE if a in (3, 4) else shade(CLAY if a == 2 else STONE, .92 if b % 2 else 1.06), o), turned([(3.03, 4.95), (3.12, 5.0), (3.12, 5.18), (3.05, 5.24)], 14, GOLD, o, "metal"), around(o, 2.45, 2.9, 4, -85, 85, lambda i: win(.72, 1.7, flowers=i in (1, 2))), cyl((0, 6.8, -4.6), (0, 9, -4.6), .7, DEEPST, .5, 8), ring((0, 7.5, -4.6), Y, .72, .16, .3, GOLD, "metal", 12),
        aim([bowl(4.3, 20, 4, near=FULL.on), feed(4.3)], (0, 9.4, -4.4), (.0, .62, .55)), full(lambda: [around(o, 2.95, 5.42, 7, -100, 100, lambda i: [bush(1.1, .3), move(vines(1.2, 1.3), (0, 0, .16))]), crate((2.4, 0, -1.6), .8, 10), crate((1.6, 0, -1.3), .6, 40), jar((-2.3, 0, -1.7), .9)]), house(5.4, -4.6, 3.0, 5.4, 3.4, SAND, "dome", -.4), move(win(.8, 1.6, flowers=True), (5.4, 3.0, -4.6)), face(win(.7, 1.5), (3.9, 3.0, -6.2), -90), pier(5.4, -6.2, 2.2, -.4, 10), pier(-5, -5.6, 1.7, -.6, 10, SAND), tall(-5, -5.6, 1.0, 12, -.8)]
def spires():
    return [pier(-.4, -4.4, 4.6, 0, 12), cap(-.4, -4.4, 4.6, 0, 12), tall(-1.6, -4.4, 1.7, 20, 0, 5), tall(2.4, -5.6, 1.35, 15, 0, 4, tone=CLAY), house(1.9, -1.4, 2.2, 3.4, 2.4, SAND, "tent"), move(door(.9, 1.8), (1.9, .1, -1.4)), face(win(.6, 1.1, flowers=True), (3.0, 2.0, -2.6), 90), face(win(.6, 1.1), (.8, 2.0, -2.6), -90), box((.4, 8.4, -4.8), (3.4, .5, 1.2), PALE, .08, mat="slab"), arc((.4, 6.8, -5.2), Z, 1.5, .4, 0, 180, .8, STONE, seg=8, bevel=.04),
        full(lambda: [move(balcony(2.0), (-1.6, 5.4, -2.75)), move(win(.8, 1.5), (-1.6, 6.5, -2.8)), move(banner(.9, 3, INDIGO, .2), (-3.1, 8.6, -3.8)), [box((.4, 8.95, k * .5 - 4.8), (3.2, .5, .12), SAND, .03, mat="slab") for k in (-1, 1)], move(vines(3, 1.6), (.4, 8.4, -4.15)), urn((-3.4, 0, -1.9), .5), urn((-.2, 0, -.7), .42), jar((3.6, 0, -2.2)), lantern((.5, 2.9, -.9))])]
def houses():        # a row of town houses, no two alike
    return [box((0, -8.6, -3.6), (11, 17, 6.6), DEEPST, .3), quay(11.2),
        house(-3.7, -1.1, 3.4, 6.2, 4.6, CLAY, "flat"), house(.1, -1.5, 3.8, 8.8, 4.6, SAND, "tent"), house(4.0, -1.0, 3.2, 5.0, 4.6, DUSK, "dome"),
        move(door(), (-4.3, .15, -1.1)), move(win(.7, 1.3), (-2.9, 1.7, -1.1)), move(win(.8, 1.4, flowers=True), (-4.4, 4.5, -1.1)), move(win(.8, 1.4, shut=True), (-2.8, 4.5, -1.1)),
        move(win(1.5, 1.7, False), (.1, 1.6, -1.5)), move(win(1.0, 1.9), (.1, 5.6, -1.5)), move(win(.6, .9), (.1, 7.7, -1.5)), move(win(.8, 1.5, flowers=True), (3.2, 2.0, -1.0)), move(win(.8, 1.5, flowers=True), (4.8, 2.0, -1.0)), move(win(.6, .8), (4.0, 3.9, -1.0)),
        face(win(.8, 1.5, shut=True), (-5.4, 4.4, -3.2), -90), face(win(.8, 1.5, flowers=True), (5.6, 2.4, -3.2), 90), face(win(.8, 1.4), (-1.8, 7.4, -3.4), -90), face(win(.8, 1.4), (2.0, 7.0, -3.4), 90),
        full(lambda: [move(awning(2.6), (.1, 3.2, -1.5)), move(balcony(2.8), (.1, 4.2, -1.5)), move(banner(.9, 2.6, INDIGO, .2), (-1.75, 5.6, -1.1)), move(banner(.8, 2.0, TEAL, .2), (2.2, 4.3, -1.2)), move([bush(2.8, .4), move(vines(3, 1.7), (0, 0, .36))], (-3.7, 6.5, -1.25)), crate((-3.0, 6.3, -2.6), .9, 15), jar((-4.6, 6.3, -2.8), 1.1), crate((1.7, .15, -.6), .8, 8), crate((1.8, .95, -.65), .55, 35), crate((-1.2, .15, -.6), .6, 60), jar((2.4, .15, -.35), .8), urn((-5.3, .15, -.5), .4), lantern((-3.55, 2.9, -.7)), lantern((2.35, 2.9, -.6))])]
for i, make in enumerate((sun_hall, gold_gate, water_steps, dish_tower, spires, houses)):
    for on in (True, False): FULL.on = on; put(f"city{i}" + ("" if on else "_far"), (0, 0, 0), make())
FULL.on = True

# ── a mini-arena: round wall with a flat top for the guards, open where the road goes through; its plate over the clouds
at = lambda a, r, y=0.: V((math.sin(math.radians(a)) * r, y, math.cos(math.radians(a)) * r))
band = lambda prof, a0, a1, n, col, mat="paint": loft([[at(a0 + (a1 - a0) * i / n, r, y) for r, y in prof] for i in range(n + 1)], a1 - a0 < 359).solid(col, mat)
E0, r = 32.7, []
for s in (-1, 1):
    B = lambda prof, a0, a1, n, col, mat="paint": band(prof, a0 if s > 0 else -a1, a1 if s > 0 else -a0, n, col, mat)
    r += [B(((7.2, -.1), (7.2, .18), (7.3, .26), (7.3, .9), (7.2, .96), (7.2, 1.17), (7.25, 1.22), (7.78, 1.22), (7.83, 1.17), (7.83, .2), (7.95, -.1)), E0, 180 - E0, 30, lambda a, b, p: PALE if b in (4, 5, 6, 7) else DEEPST if b < 2 else shade(STONE, 1 if a % 2 else .92)), B(((7.17, .98), (7.17, 1.06), (7.22, 1.06), (7.22, .98)), E0, 180 - E0, 30, TRIM, "metal")]
    for a in [E0 + 9.5 + 11.95 * i for i in range(9)]:      # panels of light between flat pilasters, as on the posts of the road
        r += [turn([plate(rect(.5, .5, .07), (0, .58, 7.3), -Z, .05, TRIM, .015, mat="metal"), plate(rect(.32, .32, .04), (0, .58, 7.26), -Z, .04, AMBER, .01, mat="glow")], Y, s * a)]
    for a in (E0, 180 - E0): r += [move(turn([box((0, .56, 0), (1.05, 1.32, 1.05), STONE, .1), box((0, 1.1, 0), (1.16, .24, 1.16), PALE, .07), box((0, .12, 0), (1.24, .3, 1.24), DEEPST, .06)], Y, s * a), at(s * a, 7.5))]
    # feet of the four lamps outside the wall
    r += [move(turn(box((0, -.1, 0), (1.5, .5, 1.5), DEEPST, .08), Y, s * a), at(s * a, 8.45)) for a in (71, 133)]
r += [band(((7.2, -.02), (9.1, -.02), (9.3, -.16), (9.3, -.5), (9.0, -.7), (8.4, -1.6), (6, -3.2), (3.2, -4.6)), 0, 360, 48, lambda a, b, p: TRIM if b == 2 else shade(DEEPST, 1 if a % 2 else .9)), turned([(3.2, -4.6), (2.8, -7), (2.8, -17)], 12, DEEPST)]
put("ring", (0, 0, 0), r)

# ── the gate of the terrace
g = []
for s in (-1, 1):
    x = s * 6.5
    g += [box((x, -8, -.3), (5.6, 16, 5), DEEPST, .3), box((x, .6, 0), (5.2, 1.4, 4.4), PALE, .2), box((x, 6.4, 0), (4.5, 11, 3.8), STONE, .3, (.84, .86)), box((x * .97, 12.1, 0), (4.5, .9, 4), PALE, .2), box((x * .97, 12.66, 0), (4, .24, 3.6), TRIM, .05, mat="metal"), box((x * .97, 13.4, 0), (3.2, 1.5, 2.9), STONE, .24, (.8, .8))]
    g += [horn([(x * .97, 13.8, 0), (x * 1.02, 16.6, 0), (x * .78, 20.6, 0)], [(.95, .95), (.72, .72), .05], GOLD, 5, per=5, section=OCT, mat="metal", up=Z), horn([(x * 1.32, 12.2, 0), (x * 1.55, 14.4, 0), (x * 1.5, 17, 0)], [(.6, .6), (.44, .44), .04], GOLD, 4, per=4, section=OCT, mat="metal", up=Z)]
    for k, w, h in ((-1.15, .42, 5.4), (0, .56, 7), (1.15, .42, 5.4)): g += [plate(rect(w + .26, h + .26, .14), (x + k * .92, 6.6, 1.72), Z, .16, TRIM, .03, mat="metal"), plate(rect(w, h, .1), (x + k * .92, 6.6, 1.82), Z, .1, CYAN, .02, mat="glow")]
    g += [plate(rect(1.5, .9, .2), (x * .97, 13.3, 1.36), Z, .14, TRIM, .03, mat="metal"), plate(rect(1.1, .56, .12), (x * .97, 13.3, 1.46), Z, .1, AMBER, .02, mat="glow")]
    g += [box((s * 11.4, 2.4, -.3), (5.6, 6, 2.6), STONE, .24, (.96, .9)), box((s * 11.4, 5.6, -.3), (5.9, .6, 2.9), PALE, .14), box((s * 14.6, 2.6, -.3), (2, 7.8, 3.2), STONE, .2, (.88, .88)), box((s * 14.6, 6.7, -.3), (2.1, .5, 3.2), PALE, .12), box((s * 12.6, -8, -.3), (7, 16, 3.6), DEEPST, .3), [plate(rect(.5, 1.6, .1), (s * (10.6 + 1.5 * i), 3, .92), Z, .1, AMBER, .02, mat="glow") for i in range(2)]]
    g += [box((s * 4.35, 2.1, .2), (.75, 4.4, 2.6), PALE, .1)]
g += [arc((0, 4.0, -1.2), Z, 4.55, 1.15, 0, 180, 2.8, PALE, seg=16, bevel=.12), arc((0, 4.0, 1.6), Z, 4.15, .3, 0, 180, .22, GOLD, seg=16, bevel=.05, mat="metal"), arc((0, 4.0, -1.1), Z, 5.6, 1.1, 14, 166, 2.2, STONE, seg=14, bevel=.1), box((0, 10.4, 0), (8.4, 1.3, 2.6), STONE, .2), box((0, 11.14, 0), (8.6, .3, 2.9), TRIM, .05, mat="metal")]
o = V((0, 12.9, .3)); g += [plate(poly(20, 2.0), o, Z, .5, GOLD, .12, mat="gloss"), ring(o + Z * .3, Z, 1.95, .34, .9, TRIM, "metal", 24), plate(poly(12, 1.05), o + Z * .5, Z, .2, AMBER, .04, mat="glow")]
g += [turn(horn([o + Y * 2.2, o + Y * 3.1, o + Y * (4.3 if i % 2 == 0 else 3.6)], [(.34, .3), (.24, .2), .03], GOLD, 2, per=2, section=OCT, mat="metal", up=Z), Z, i * 24 - 72, o) for i in range(7)]
put("gate", (0, 0, 0), g)
def door(s):
    w, m = 3.93, 12; q = [(0, 0), (w, 0), (w, 4)] + [(w * math.cos(PI / 2 * i / m), 4 + w * math.sin(PI / 2 * i / m)) for i in range(1, m)] + [(0, 4 + w)]
    inn = [(.34, .4), (w - .36, .4), (w - .36, 4)] + [((w - .36) * math.cos(PI / 2 * i / m), 4 + (w - .36) * math.sin(PI / 2 * i / m)) for i in range(1, m - 1)] + [(.34, 4 + (w - .36) * .985)]
    p = [plate(q, (0, 0, -.25), Z, .4, DEEPST, .05, back=True), plate(inn, (0, 0, .14), Z, .1, "#6E5C78", .05)]
    hs = [(0, -1.55)] + [(1.55 * math.sin(PI * i / 10), -1.55 * math.cos(PI * i / 10)) for i in range(1, 10)] + [(0, 1.55)]
    p += [plate(hs, (0, 4, .2), Z, .18, GOLD, .06, mat="gloss"), plate([(a * .56, b * .56) for a, b in hs], (0, 4, .36), Z, .1, AMBER, .03, mat="glow")]
    for i in range(6):
        a = math.radians(-75 + 30 * i); d = V((math.cos(a), math.sin(a), 0)); p.append(strut(V((0, 4, .26)) + d * 1.7, V((0, 4, .26)) + d * (3.3 if i % 2 else 2.7), .24, .14, TRIM, "metal", .03))
    p += [box((.09, 1.2, .24), (.16, 2.1, .14), CYAN, .02, mat="glow"), box((.09, 6.7, .24), (.16, 1.9, .14), CYAN, .02, mat="glow"), box((w - .2, 2, .1), (.34, .7, .5), TRIM, .06, mat="metal"), box((w - .2, .8, .1), (.34, .4, .5), TRIM, .06, mat="metal")]
    return p if s > 0 else mirror(p)
put("door_R", (3.95, 0, 0), door(1)); put("door_L", (-3.95, 0, 0), door(-1))

# ── what carries the terrace: a golden goblet over the clouds (its petals are those of solar_arena.glb)
put("crown", (0, 0, 0), [turned([(27.6, .2), (28.2, -.6), (27.2, -1.6), (22, -3.6), (15, -6.4), (10, -10), (8.4, -14), (8, -24)], 36, lambda a, b, p: TRIM if a < 2 else shade(PANEL2, .74 if b % 3 == 0 else .92) if a < 5 else shade(STONE, .85 if b % 2 else 1)),
    turned([(15.4, .02), (11.6, .02), (11.1, .02), (8.5, .02), (8.3, .02), (5.1, .02), (2.7, .02), (2.55, .02), (0, .02)], 36, lambda a, b, p: "#2E3350" if a in (0, 2, 4, 5, 7) else TRIM if a in (3, 6) else "#16202E")])
# the same from far away, instead of the petals: the golden slope and the points of the crown
put("points", (0, 0, 0), [turned([(16, -2.4), (22, -1.7), (27.6, .3)], 24, lambda a, b, p: shade(PANEL, .8 if b % 2 else 1)), [turn(horn([(0, .5, 26), (0, 3, 28.2), (0, 5.4 if k % 2 == 0 else 3.8, 27.4)], [(1.1, .8), (.7, .5), .05], GOLD, 2, per=2, section=OCT, mat="metal", up=X), Y, 30 * k) for k in range(12)]])
rig.export(floor=False, cull=False)
