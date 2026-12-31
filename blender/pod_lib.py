"""Small things that make the bridge and its city lived in (blender/pod_town.py), over duel_lib.py: dark neutral stones in several tones, bright bronze, framed windows, sills with flowers, balconies, banners, crates, jars, lanterns.
Materials beside those of duel_lib.py: slab = polished stone without courses (sills, rails, caps), cloth = leaves, cloth, wood (dull). FULL.on = False leaves out what nobody sees from fifty units away."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import duel_lib as _d
_d.STONE, _d.PALE, _d.DEEPST, _d.TRIM, _d.GOLD = "#847A7E", "#A69B9A", "#5A5460", "#BD8748", "#E6B45E"
from duel_lib import *
SAND, CLAY, DUSK, VERD, VERD2 = "#988A82", "#8F7770", "#6E6878", "#56808C", "#2A5F70"
LEAF, LEAF2, BLOOM, CREAM, TEAL, INDIGO, WOOD, JAR = "#4F8A3C", "#86B14C", "#F58CB0", "#EBDCC0", "#1F7480", "#47409A", "#A87848", "#A8694C"
material("slab", 0, .3); material("cloth", 0, .9)
class FULL: on = True
_q = random.Random(5)

def raw(c, size, col, mat="paint"):
    return loft([[V((c[0] + a * size[0] / 2, c[1] + b * size[1] / 2, c[2] + k * size[2] / 2)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k in (-1, 1)]).solid(col, mat)
def turned(prof, n, col, o=(0, 0, 0), mat="paint"): return lathe(o, Y, prof, n, False).solid(col, mat)
def face(parts, o, deg=0): return move(turn(parts, Y, deg), o)          # built at the origin looking along +z

def tuft(c, r, col=None, n=5):
    c = V(c); body = dome(c, (r * _q.uniform(.9, 1.3), r * _q.uniform(.7, .95), r), n, 3, -50, 90).solid(col or shade(LEAF, _q.uniform(.5, .7)), "cloth")
    if not FULL.on: return body
    v, f, cs = [], [], []        # a dark heart with leaves all round it
    for i in range(max(7, round(r * 26))):
        a, b = _q.uniform(0, 6.283), _q.uniform(-.15, 1.4); d = V((math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b))); x, y, z = frame(d + V((0, .5, .3)), (_q.uniform(-1, 1), .6, _q.uniform(-1, 1))); s = _q.uniform(.1, .15) * (1 + r * .4); o = c + V((d.x * r * 1.05, d.y * r * .85, d.z * r)); k = len(v)
        v += [o + y * s * 1.5, o + x * s * .8, o - y * s, o - x * s * .8]; f.append((k, k + 1, k + 2, k + 3)); cs.append(shade(LEAF if _q.random() < .45 else LEAF2, _q.uniform(.8, 1.2)))
    return [body, Part(v, f, cs, "cloth", orient=False)]
def bush(w, d=.34, blooms=True):
    """A row of leaves w wide, standing on y = 0, some in flower"""
    k = max(2, round(w / .42)); out = [tuft((-w / 2 + w * (i + .5) / k, .06, _q.uniform(-.05, .05)), d * _q.uniform(.75, 1.1)) for i in range(k)]
    if blooms and FULL.on: out += [dome((_q.uniform(-w / 2, w / 2), d * _q.uniform(.5, .9), d * _q.uniform(.3, .9)), .1, 5, 2).solid(BLOOM if _q.random() < .8 else CREAM, "cloth") for _ in range(k + 1)]
    return out
def vines(w, h, k=None):
    """Leaves that hang down from y = 0 over an edge w wide"""
    if not FULL.on: return []
    v, f, col = [], [], []
    for i in range(k or max(2, round(w / .3))):
        x, l = _q.uniform(-w / 2, w / 2), h * _q.uniform(.35, 1); n = max(2, round(l / .2))
        for j in range(n):
            s = .14 * (1.15 - .6 * j / n); c = V((x + _q.uniform(-.06, .06), -l * j / n, .05 + _q.uniform(0, .05))); a = _q.uniform(-.7, .7); r = V((math.cos(a), 0, math.sin(a))) * s
            b = len(v); v += [c + r, c + Y * s * 1.2, c - r, c - Y * s * 1.5]; f.append((b, b + 1, b + 2, b + 3)); col.append(shade(LEAF if _q.random() < .6 else LEAF2, _q.uniform(.75, 1.15)))
    return Part(v, f, col, "cloth", orient=False)

def arched(w, h, n=5):
    r = w / 2; return [(-r, -h / 2), (r, -h / 2)] + [(r * math.cos(PI * i / n), h / 2 - r + r * math.sin(PI * i / n)) for i in range(n + 1)]
def win(w=.8, h=1.5, arch=True, flowers=False, shut=False):
    """Window at the origin (its middle), looking along +z: stone surround, bronze frame, small panes each a little different, bars, sill"""
    out = lambda k: arched(w + k, h + k) if arch else rect(w + k, h + k, .06)
    if not FULL.on: return [plate(out(.3), (0, 0, 0), Z, .1, TRIM, .03, mat="metal"), plate(out(0), (0, 0, .08), Z, .05, AMBER, .01, mat="glow")]
    p = [plate(out(.5), (0, 0, -.04), Z, .14, PALE, .04, mat="slab"), plate(out(.2), (0, 0, .06), Z, .1, GOLD, .03, mat="metal")]
    rows = 3 if h > 1.2 else 2; tone = ("#FFD877", "#FFB746", "#EE8A2E")
    if arch: p.append(plate(out(0), (0, 0, .12), Z, .05, tone[2], .01, mat="glow"))
    top = h / 2 - (w / 2 if arch else 0); step = (top + h / 2) / rows
    for i in range(rows):
        for k in (-1, 1): p.append(raw((k * w / 4, -h / 2 + step * (i + .5), .17), (w / 2 - .02, step - .02, .02), shade(tone[min(2, i)], _q.uniform(.72, 1.05)), "glow"))
        if i: p.append(raw((0, -h / 2 + step * i, .2), (w, .06, .07), TRIM, "metal"))
    p.append(raw((0, 0, .2), (.07, h - .04, .07), TRIM, "metal"))
    if arch: p.append(raw((0, top, .2), (w, .07, .07), TRIM, "metal"))
    p.append(box((0, -h / 2 - .2, .16), (w + .62, .17, .42), PALE, .04, mat="slab"))
    if shut: p += [box((k * (w * .78 + .1), -.05, .1), (w * .46, h * .92, .09), TEAL, .03, mat="cloth") for k in (-1, 1)] + [raw((k * (w * .78 + .1), y, .16), (w * .46, .07, .05), GOLD, "metal") for k in (-1, 1) for y in (-h * .25, h * .2)]
    if flowers: p += [box((0, -h / 2 - .02, .36), (w + .3, .22, .3), TRIM, .04, mat="metal"), move(bush(w + .2, .24), (0, -h / 2 + .06, .38)), move(vines(w + .2, .6), (0, -h / 2 - .05, .52))]
    return p
def door(w=1.1, h=2.2):
    """Its sill is the origin"""
    if not FULL.on: return [plate(arched(w, h), (0, h / 2, 0), Z, .12, WOOD, .03)]
    return [plate(arched(w + .6, h + .3), (0, h / 2 + .15, -.04), Z, .2, PALE, .05, mat="slab"), plate(arched(w + .14, h + .07), (0, h / 2 + .03, .1), Z, .1, GOLD, .03, mat="metal"), plate(arched(w, h), (0, h / 2, .16), Z, .06, WOOD, .02, mat="cloth"), [raw((k * w * .25, h * .38, .25), (.05, h * .7, .04), shade(WOOD, .55), "cloth") for k in (-1, 0, 1)], plate(poly(8, w * .2), (0, h * .74, .22), Z, .05, AMBER, .01, mat="glow"), box((0, .02, .4), (w + .8, .2, .7), PALE, .05, mat="slab")]
def balcony(w, d=.9, green=True):
    """Its floor is y = 0, the wall z = 0"""
    p = [box((0, -.1, d / 2), (w, .24, d + .1), PALE, .06, mat="slab"), box((0, .78, d - .06), (w, .14, .2), TRIM, .04, mat="metal")]
    if not FULL.on: return p + [raw((0, .35, d - .06), (w, .7, .08), DUSK)]
    p += [raw((0, -.23, d + .02), (w, .05, .06), GOLD, "metal")] + [box((s * (w / 2 - .1), .36, d - .08), (.2, .9, .22), SAND, .04, mat="slab") for s in (-1, 1)]
    n = max(3, round(w / .36)); p += [turned([(.05, 0), (.095, .2), (.05, .48), (.075, .7)], 5, PALE, (-w / 2 + .1 + (w - .2) * (i + 1) / (n + 1), 0, d - .06), "slab") for i in range(n)]
    p += [strut((s * w * .34, -.75, 0), (s * w * .34, -.2, d * .75), .16, .18, SAND, "slab", .03) for s in (-1, 1)]
    if green: p += [move(bush(w * .8, .26), (0, .06, d - .26)), move(vines(w * .85, 1.1), (0, -.02, d + .02))]
    return p
def cloth(w, h, col, o, d):
    """A banner that hangs from o and looks along d: gold border, golden sun"""
    o, d = V(o), V(d); q = lambda k: [(-w / 2 + k, -h + k * .4), (0, -h * 1.12 + k * 1.4), (w / 2 - k, -h + k * .4), (w / 2 - k, 0), (-w / 2 + k, 0)]
    p = [plate(q(0), o, d, .04, GOLD, .01, mat="metal"), plate(q(w * .08), o + d * .035, d, .02, col, .006, mat="cloth")]
    if FULL.on: c = o + d * .055 - Y * h * .42; p += [plate(poly(10, w * .17), c, d, .03, GOLD, .01, mat="gloss")] + [plate([(-w * .045, w * .2), (w * .045, w * .2), (0, w * (.38 if i % 2 else .31))], c, d, .02, GOLD, .005, up=Y * math.cos(PI / 4 * i) + frame(d)[0] * math.sin(PI / 4 * i), mat="gloss") for i in range(8)]
    return p
def banner(w, h, col=INDIGO, out=.5):
    """From a pole that stands out of the wall along +z; its two sides look along the road (x)"""
    o = (0, 0, out + w / 2); return [cloth(w, h, col, o, X), cloth(w, h, col, o, -X), strut((0, .06, -.1), (0, .06, out + w + .18), .1, .1, TRIM, "metal", .01), ball((0, .06, out + w + .24), .12, GOLD, "gloss", 6, False)]
def hung(w, h, col=INDIGO): return [cloth(w, h, col, (0, 0, .1), Z), strut((-w * .62, .05, .12), (w * .62, .05, .12), .1, .1, GOLD, "metal", .01)]
def lantern(o):
    """A small amber light on a hook; o = its middle"""
    o = V(o); return [turned([(.05, .34), (.24, .2), (.24, .14)], 6, TRIM, o, "metal"), turned([(.17, .15), (.19, 0), (.15, -.18)], 6, lambda a, b, p: "#FFD070" if b % 2 else AMBER, o, "glow"), turned([(.2, -.16), (.2, -.22), (.05, -.32)], 6, TRIM, o, "metal"), raw(o + Y * .5, (.04, .4, .04), TRIM, "metal")]
def crate(o, s=.8, deg=0):
    a = s / 2; p = [raw((0, a, 0), (s * .9, s * .92, s * .9), shade(WOOD, .8), "cloth")] + [raw((x * a * .9, a, z * a * .9), (s * .14, s, s * .14), WOOD, "cloth") for x in (-1, 1) for z in (-1, 1)] + [raw((0, y, z * a * .93), (s, s * .13, s * .08), shade(WOOD, 1.1), "cloth") for y in (s * .07, s * .93) for z in (-1, 1)] + [raw((x * a * .93, y, 0), (s * .08, s * .13, s), shade(WOOD, 1.1), "cloth") for y in (s * .07, s * .93) for x in (-1, 1)]
    return face(p, o, deg)
def jar(o, h=.9, col=JAR): return [turned([(h * .2, 0), (h * .36, h * .35), (h * .34, h * .62), (h * .15, h * .84), (h * .21, h)], 8, lambda a, b, p: CREAM if a == 1 and b % 2 else col, o, "slab")]
def urn(o, r=.34): return [turned([(r * .5, 0), (r * .4, r * .4), (r, r * 1.1), (r * 1.1, r * 1.35), (r * .8, r * 1.3)], 8, lambda a, b, p: GOLD if a == 2 else SAND, o, "slab"), tuft(V(o) + Y * r * 1.5, r * 1.05), move(vines(r * 1.6, r * 1.6), V(o) + V((0, r * 1.3, r * .95)))]
def awning(w, d=1.0, a=CREAM, b=TEAL):
    """From the wall at y = 0 down and out"""
    n = max(4, round(w / .34)); return [loft([[V((x0, 0, 0)), V((x1, 0, 0)), V((x1, -.06, 0)), V((x0, -.06, 0))], [V((x0, -.42, d)), V((x1, -.42, d)), V((x1, -.62, d)), V((x0, -.62, d))]]).solid(a if i % 2 else b, "cloth") for i in range(n) for x0, x1 in ((-w / 2 + w * i / n, -w / 2 + w * (i + 1) / n),)]
def ribs(r, y, n, o, prof=((1, 0), (.95, .3), (.78, .58), (.5, .8), (.2, .92), (0, .95)), col=DUSK, w=.12):
    """Dome of stone or copper with bronze ribs and a golden point"""
    p = [turned([(r * a, y + r * b) for a, b in prof], n, lambda a, b, q: shade(col, (.84, 1.12)[b % 2] * (1 + .05 * a)), o, "slab"), turned([(r * 1.1, y - .3), (r * 1.14, y - .04), (r * .99, y + .08)], n, GOLD, o, "metal")]
    if FULL.on: p += [sweep([V(o) + V((math.sin(t) * r * a * 1.01, y + r * b, math.cos(t) * r * a * 1.01)) for a, b in prof[:5]], [(w / 2, w / 2)] * 5, 5, rect(2, 2), smooth=0).solid(GOLD, "metal") for t in (2 * PI * i / 8 for i in range(8)) if math.cos(t) > -.5]
    t = V(o) + Y * (y + r * prof[-1][1]); return p + [cyl(t - Y * .1, t + Y * r * .8, r * .1, GOLD, .02, 6, .01, "gloss"), ball(t + Y * r * .1, r * .15, GOLD, "gloss", 8, False)]
def house(x, z, w, h, d, col, roof="flat", y=0.):
    """Block with corner stones, a cornice and a roof; its front is z"""
    c = V((x, y, z - d / 2)); p = [box(c + Y * (h / 2 - .4), (w, h + .8, d), col, .1), box(c + Y * .2, (w + .24, .9, d + .24), DEEPST, .08), box(c + Y * h, (w + .4, .34, d + .4), PALE, .08, mat="slab"), box(c + Y * (h - .28), (w + .2, .18, d + .2), GOLD, .04, mat="metal")]
    if FULL.on: p += [box((x + s * w / 2, y + .85 + .62 * i, z - .02), (.42 if i % 2 else .62, .5, .42), PALE, .06, mat="slab") for s in (-1, 1) for i in range(int((h - 1.2) / .62))]
    if roof == "flat": p += [box(c + V((0, h + .4, s * d / 2 - s * .1)), (w + .1, .5, .22), SAND, .05, mat="slab") for s in (1, -1)] + [box(c + V((s * w / 2 - s * .1, h + .4, 0)), (.22, .5, d), SAND, .05, mat="slab") for s in (-1, 1)]
    elif roof == "tent":
        e = max(w, d) * .5 + .3; q, m = [[c + V((a * (w * k + g), y1, b * (d * k + g))) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for k, g, y1 in ((.5, .35, h + .16), (.27, 0, h + e * .72))]; t = c + Y * (h + e * 1.5)
        p += [loft([q, m, [t]]).solid(lambda a, b, k: shade(VERD, (.9, 1.06, .84, .76)[b] * (1.1 if a else 1)), "slab"), cyl(t - Y * .25, t + Y * 1.0, .1, GOLD, .02, 6, .01, "gloss"), ball(t, .2, GOLD, "gloss", 8, False)]
        if FULL.on: p += [strut(a, b, .13, .13, GOLD, "metal", .02) for a, b in zip(q + m, m + [t] * 4)]
    elif roof == "dome": p += ribs(min(w, d) * .5, h + .3, 16, c)
    return p
