"""What is further down, for tools/models/search.ts: what they looked for somebody with. Run: python tools/blender/search.py (it needs contourpy as well)"""
import math, os
from contourpy import contour_generator
from kit import *
from school_walls import mould, screw
from lab import S as LAB, suit, stamp, ink, SUITS, PI, rnd
from search_rooms import ROOMS, NAMED, bolt

OWN = {
    'file_paint': dict(color='#8f9c94', gloss=.35), 'file_dark': dict(color='#4b5551', gloss=.2), 'engine_paint': dict(color='#4f6b5f', gloss=.5), 'engine_dark': dict(color='#2d3835', gloss=.4), 'needle_red': dict(color='#b02a1f', gloss=.55),
    'cap_red': dict(color='#a32a22', gloss=.7), 'go_lamp': dict(color='#ffd9a0', lampGlow=.55), 'dead_lamp': dict(color='#6b5a44', gloss=.8), 'plaque_back': dict(color='#7e211b', gloss=.6), 'plaque_edge': dict(color='#cfc9b8', gloss=.5), 'baize': dict(color='#37564a', pattern=17),
}
S = {**LAB, **OWN, **ROOMS}


def cap(r=1.):
    """The sign that is none of the four: src/rendering/joker.ts, as outlines."""
    def d(x, y):
        x = abs(x); c = .1 * x * x; mid = max(x - .46 * (1 - min(1, max(0, (y + .36) / 1.14))) ** .8, y - .78)
        a, b = x - .47, y + .06; t = math.atan2(b, a); t = t + TAU if t < -1.9 else t; k = min(1, max(0, (3.3 - t) / 3.75)); q = 3.3 - 3.75 * k
        side = math.hypot(a - .4 * math.cos(q), b - .4 * math.sin(q)) - .27 * (1 - k) ** .8 - .045; bells = min(math.hypot(x, y - .88), math.hypot(x - .87, y + .33)) - .12
        tooth = abs((x / .36 + .5) % 1 - .5) * 2; return min(max(min(mid, side), c - .34 - y), bells, .8 * max(y + .425 - c, c - .8 + .24 * tooth - y, x - .54))
    n = 150; g = np.linspace(-1.1, 1.1, n); z = np.array([[d(x, y) for x in g] for y in g]); out = []
    for l in contour_generator(g, g, z).lines(0.):
        l = l[:-1]; keep = [l[0]]
        for q in l[1:]:
            if np.hypot(*(q - keep[-1])) > .022: keep.append(q)
        l = np.array(keep)
        if len(l) < 6: continue
        area = .5 * np.sum(l[:, 0] * np.roll(l[:, 1], -1) - np.roll(l[:, 0], -1) * l[:, 1]); out.append((l if area > 0 else l[::-1]) * r)
    return out
CAP = cap()
def crown(t, r, z0, z1, at=(0, 0), st='cap_red'):
    for l in CAP: t.add(loft([front(l * r, z, at) for z in (z0, z1)]), st, sharp=30)

# ---------------------------------------------------------------- signs over the ways: like those of the cells, and two that are like none
def plate(name):
    t = Thing(name); t.add(loft([front(rect(.27, .27, .03, 4), z) for z in (.03, .042)]), 'plate', .003, 2, sharp=35)
    for x in (-.2, .2):
        for y in (-.2, .2): t.add(lathe([(.011, 0), (.011, .03)], 8, (x, y, 0), 'z'), 'galvanised'); screw(t, x, y, .042, .009)
    return t
plate('sign_none'); t = plate('sign_cap'); crown(t, .2, .040, .0455)

# ---------------------------------------------------------------- the great needle. The origin is where it turns; its point is towards +z
t = Thing('finder'); L = 2.7
prof = [(.012, L), (.030, L - .22), (.055, L - .5), (.035, L - .56), (.040, .30)]
t.add(lathe(prof[::-1], 16, (0, 0, 0), 'z'), 'gun_steel', sharp=35, fine=.35)
t.add(loft([[(x * k, y * k * .16, z) for x, y in rect(.17, .17, .02, 2)] for z, k in ((L - .62, .1), (L - .48, 1), (L - .02, .06))]), 'needle_red', .003, 1, sharp=25, fine=.25)
t.add(lathe([(.040, -.30), (.045, -1.10), (.0, -1.12)][::-1], 16, (0, 0, 0), 'z'), 'gun_steel', sharp=35, fine=.35)
t.add(lathe([(0, -1.62), (.20, -1.60), (.24, -1.52), (.24, -1.14), (.20, -1.06), (0, -1.04)], 28, (0, 0, 0), 'z'), 'engine_dark', .008, 2, sharp=35, fine=.25)
for z in (-1.46, -1.33, -1.20): t.add(lathe([(.238, z - .03), (.252, z - .025), (.252, z + .025), (.238, z + .03)], 28, (0, 0, 0), 'z'), 'copper', sharp=35)
t.add(lathe([(0, -.24), (.13, -.23), (.24, -.12), (.27, 0), (.24, .12), (.13, .23), (0, .24)], 32), 'gun_paint', sharp=50); t.add(lathe([(.272, -.03), (.30, -.025), (.30, .025), (.272, .03)], 36), 'copper', sharp=35)
t.add(lathe([(0, -.34), (.05, -.33), (.07, -.27), (.09, -.21)], 20), 'gun_steel', sharp=50)
# what it hangs from: up to y = 4.6, a fork, a sleeve, and a ring wound with copper that it turns inside of
t = Thing('finder_hang'); t.add(tube([(0, .62, 0), (0, 4.7, 0)], .06, 14), 'gun_paint', fine=.4); t.add(lathe([(.0, .50), (.12, .50), (.15, .54), (.15, .70), (.09, .80), (.06, .82)], 24), 'gun_paint', sharp=40)
for s in (-1, 1): t.add(tube(curve([(0, .60, 0), (s * .26, .56, 0), (s * .40, .32, 0), (s * .37, 0, 0), (s * .29, 0, 0)], 5), .032, 10), 'gun_steel', sharp=60)
t.add(lathe([(.0, 4.48), (.34, 4.48), (.36, 4.52), (.36, 4.70), (0, 4.70)], 28), 'gun_paint', sharp=40)
ring = lambda r, w, h, y, st, n=72: t.add(lathe([(r - w, y - h), (r + w, y - h), (r + w, y + h), (r - w, y + h), (r - w, y - h)], n), st, sharp=35)
ring(3.0, .05, .09, .95, 'gun_paint')
for i in range(36):
    a0 = i / 36 * TAU; a1 = a0 + TAU / 36 * .62; t.add(loft([[((3.0 + u) * math.cos(a), .95 + v, (3.0 + u) * math.sin(a)) for u, v in ((-.075, -.115), (.075, -.115), (.075, .115), (-.075, .115))] for a in np.linspace(a0, a1, 3)]), 'copper' if i % 3 else 'gun_steel', .012, 1, sharp=35)
for i in range(4):
    a = i / 4 * TAU + PI / 4; c, s = math.cos(a), math.sin(a); t.add(tube([(3 * c, 1.05, 3 * s), (.35 * c, 4.55, .35 * s)], .014, 7), 'gun_steel', fine=.5)
t.add(tube(curve([(.05, 4.4, .05), (.4, 3.2, .3), (1.5, 1.9, 1.2), (2.12, 1.07, 2.12)], 8), .022, 7), 'ink_dull', fine=.4)

# and the small ones, on the walls
t = Thing('seek'); t.add(lathe([(0, 0), (.165, 0), (.170, .006), (.170, .030), (.158, .036), (.150, .024), (.0, .024)], 40, (0, 0, 0), 'z'), 'gun_paint', sharp=40); t.add(lathe([(.150, .0245), (0, .0245)][::-1], 40, (0, 0, 0), 'z'), 'dial', one=(0, 0, 1))
for i in range(24): a = i / 24 * TAU; t.add(moved(box(-.0014, .0014, .122 if i % 6 else .112, .142, .0246, .0258), (0, 0, 0), (0, 0, a)), 'ink')
t.add(lathe([(.014, .024), (.014, .031), (0, .032)], 14, (0, 0, 0), 'z'), 'gun_steel', sharp=40)
t = Thing('seek_needle'); t.add(loft([[(x, y, z) for x, y in ((-.0065, 0), (0, -.045), (.0065, 0), (0, .128))] for z in (.0285, .0305)]), 'needle_red', sharp=20)

# ---------------------------------------------------------------- the engine: it lies along x, its wheel is at the end towards -x. The origin is on the floor, in its middle
t = Thing('engine')
for z in (-.62, .62): t.add(box(-1.9, 1.7, 0, .22, z - .13, z + .13), 'engine_dark', .012, 2, fine=.3)
t.add(lathe([(0, -.95), (.62, -.95), (.70, -.88), (.72, -.80), (.72, .55), (.70, .63), (.60, .70), (0, .70)], 40, (0, .98, 0), 'x'), 'engine_paint', .01, 2, sharp=35, fine=.22)
for x in (-.72, -.42, -.12, .18, .48): t.add(lathe([(.715, x - .03), (.752, x - .026), (.752, x + .026), (.715, x + .03)], 40, (0, .98, 0), 'x'), 'engine_dark', sharp=35)
t.add(lathe([(0, .68), (.34, .68), (.36, .72), (.36, 1.25), (.33, 1.30), (0, 1.30)], 30, (0, .98, 0), 'x'), 'engine_dark', .008, 2, sharp=35, fine=.25); t.add(lathe([(.361, .86), (.385, .87), (.385, 1.08), (.361, 1.09)], 30, (0, .98, 0), 'x'), 'copper', sharp=35)
for x in (-1.38, 1.46):
    t.add(loft([[(x - .10, y, z) for z, y in ((-.34, .2), (.34, .2), (.20, .98), (-.20, .98))], [(x + .10, y, z) for z, y in ((-.34, .2), (.34, .2), (.20, .98), (-.20, .98))]]), 'engine_dark', .012, 2, sharp=30, fine=.3); t.add(lathe([(0, x - .13), (.19, x - .13), (.205, x - .11), (.205, x + .11), (.19, x + .13), (0, x + .13)], 26, (0, .98, 0), 'x'), 'gun_steel', sharp=35)
for x in (-.86, .61):  # what closes it at each end is bolted on all the way round
    for i in range(14): a = (i + .5) / 14 * TAU; s_ = -1 if x < 0 else 1; bolt(t, (x + (.0 if x < 0 else .04), .98 + .655 * math.cos(a), .655 * math.sin(a)), .018, 'x', 'gun_steel', s_)
for i in range(11):  # fins, along it
    a = (i - 5) * .2; t.add(moved(box(-.70, .52, .712, .765, -.007, .007), (0, .98, 0), (a + (PI if i % 2 and abs(i - 5) > 3 else 0), 0, 0)), 'engine_paint', .002, 1, fine=.4) if abs(i - 5) > 1 else None
t.add(loft([front(rect(.17, .10, .01, 3), z, (.05, .98)) for z in (.752, .757)]), 'brass', .001, 1, sharp=35); [screw(t, .05 + x, .98 + y, .757, .008) for x in (-.15, .15) for y in (-.08, .08)]
t.add(tube(curve([(-1.38, 1.18, 0), (-1.38, 1.42, 0), (-1.30, 1.50, 0)], 5), .014, 8), 'copper'); t.add(lathe([(0, 1.42), (.034, 1.42), (.040, 1.44), (.040, 1.52), (.026, 1.545), (0, 1.55)], 14, (-1.30, 0, 0)), 'brass', sharp=45)
t.add(box(-.34, .30, 1.62, 1.86, -.24, .24), 'engine_dark', .015, 2, fine=.25); t.add(box(-.30, .26, 1.858, 1.875, -.20, .20), 'engine_paint', .004, 1, fine=.25)
for x in (-.27, .23):
    for z in (-.17, .17): bolt(t, (x, 1.875, z), .014)
t.add(tube(curve([(0, 1.86, 0), (0, 2.5, 0), (.2, 3.0, 0), (.2, 4.6, 0)], 6), .10, 14), 'galvanised', fine=.35)
for i in range(4): t.add(tube(curve([(1.3, 1.0 + .06 * i, .36), (1.7, .9 + .05 * i, .6), (2.0, .06, .62 + .09 * i), (3.1, .03, .60 + .09 * i), (5.3, .03, .5 + .06 * i)], 8), .026, 7), 'ink_dull', fine=.4)
for x in (-.6, .3): screw(t, x, 1.0, .75, .02)
t = Thing('rotor')  # its wheel; it turns about x, and the origin is its middle
t.add(lathe([(.66, -.09), (.82, -.09), (.84, -.07), (.84, .07), (.82, .09), (.66, .09), (.64, .06), (.64, -.06), (.66, -.09)], 48, (0, 0, 0), 'x'), 'gun_steel', sharp=35, fine=.25); t.add(lathe([(0, -.14), (.13, -.14), (.14, -.12), (.14, .12), (.13, .14), (0, .14)], 24, (0, 0, 0), 'x'), 'engine_dark', sharp=35)
for i in range(6): a = i / 6 * TAU; t.add(tube([(0, .12 * math.cos(a), .12 * math.sin(a)), (0, .66 * math.cos(a), .66 * math.sin(a))], .038, 8), 'engine_dark', fine=.3)
t.add(moved(box(-.092, -.088, .67, .81, -.10, .10)), 'warning')
# a wheel to be turned by hand, and what it sits on. It turns about z
t = Thing('wheel'); t.add(tube([(.21 * math.cos(a), .21 * math.sin(a), .20) for a in np.arange(40) / 40 * TAU], .018, 10, cap='loop', up=(0, 0, 1)), 'cap_red', sharp=80); t.add(lathe([(0, .15), (.045, .15), (.05, .16), (.05, .22), (.03, .235), (0, .235)], 20, (0, 0, 0), 'z'), 'gun_steel', sharp=40)
for i in range(5): a = i / 5 * TAU; t.add(tube([(.04 * math.cos(a), .04 * math.sin(a), .19), (.20 * math.cos(a), .20 * math.sin(a), .20)], .012, 8), 'cap_red')
t = Thing('wheel_base'); t.add(tube([(0, -1.05, .055), (0, 1.2, .055)], .055, 14), 'galvanised', fine=.3); t.add(lathe([(0, 0), (.085, 0), (.095, .02), (.095, .10), (.05, .115), (.026, .12), (.026, .16)], 22, (0, 0, 0), 'z'), 'engine_dark', sharp=40)
for y in (-.62, .62): t.add(lathe([(.056, y - .02), (.085, y - .02), (.085, y + .02), (.056, y + .02)], 18, (0, 0, .055)), 'galvanised', sharp=35)

# ---------------------------------------------------------------- the board: five switches, .34 apart, and a sign over four of them. Its back at z = 0, its origin where the switches turn
t = Thing('board'); W = .98; t.add(box(-W, W, -.62, .74, 0, .09), 'gun_paint', .010, 2, fine=.25); t.add(box(-W + .05, W - .05, -.56, .68, .088, .098), 'slate_paint', .002, 1, fine=.25)
mould(t, W - .055, .615, [(.055, .088), (.055, .104), (.046, .114), (.014, .114), (.004, .106), (0, .097)], 'gun_paint', (0, .06), fine=.3)
for x in (-W + .028, W - .028):
    for y in (-.585, -.15, .27, .705): bolt(t, (x, y, .114), .009, 'z')
for x in (-.5, .5): t.add(tube([(x, .74, .045), (x, 1.9, .045)], .020, 10), 'galvanised', fine=.4); t.add(lathe([(.020, .738), (.034, .738), (.034, .775), (.028, .785), (.020, .785)], 6, (x, 0, .045)), 'galvanised', sharp=25); t.add(box(x - .045, x + .045, 1.40, 1.43, 0, .068), 'galvanised', .004, 1)
for i in range(5):
    x = -.68 + .34 * i; t.add(box(x - .055, x + .055, -.20, .20, .097, .112), 'bakelite', .004, 2); t.add(box(x - .012, x + .012, -.13, .13, .1121, .1135), 'ink')
    for y in (-.155, .155): t.add(lathe([(.016, .112), (.016, .128), (.008, .134), (0, .134)], 10, (x, y, 0), 'z'), 'copper', sharp=40)
    t.add(loft([front(rect(.085, .085, .008, 3), z, (x, .40)) for z in (.097, .102)]), 'plate', .0015, 1, sharp=35)
    if i < 4: stamp(t, SUITS[i], .055, .1015, .1045, (x, .40))
    for s in (-1, 1): t.add(tube([(x + s * .028, .20, .105), (x + s * .028, .29, .105)], .006, 6), 'copper')
    t.add(tube(curve([(x, -.20, .105), (x, -.40, .105), (x * .8, -.50, .10), (x * .5, -.62, .07)], 4), .010, 7), 'ink_dull')
for x in (-.42, 0, .42): t.add(lathe([(0, .098), (.062, .098), (.068, .104), (.068, .122), (.060, .126), (.056, .116), (0, .116)], 28, (x, .585, 0), 'z'), 'gun_steel', sharp=40); t.add(lathe([(.056, .1165), (0, .1165)][::-1], 28, (x, .585, 0), 'z'), 'dial', one=(0, 0, 1))
t = Thing('lever'); t.add(tube([(0, 0, .11), (0, 0, .20)], .014, 10), 'copper'); t.add(tube([(0, 0, .19), (0, .02, .225), (0, .02, .29)], [.012, .013, .020], 12), 'bakelite', sharp=50); t.add(box(-.030, .030, -.012, .012, .108, .124), 'copper', .003, 1)

# ---------------------------------------------------------------- where it is all kept: four files side by side, higher than anybody can reach. Nothing is written on any of them
t = Thing('bank'); t.add(box(-.955, .955, .055, 2.335, -.29, .272), 'file_paint', .008, 2, fine=.4); t.add(box(-.93, .93, 0, .058, -.27, .235), 'file_dark', fine=.4)
t.add(loft([[(x, y, z) for z, y in ((-.292, 2.325), (.288, 2.325), (.296, 2.333), (.296, 2.350), (.288, 2.360), (-.292, 2.360))] for x in (-.965, .965)]), 'file_paint', .002, 1, sharp=30, fine=.4)
for i in range(5): x = -.96 + .48 * i; t.add(box(x - .010, x + .010, .06, 2.325, .270, .284), 'file_dark', fine=.6)
for i in range(4):
    for j in range(7):
        x, y, o = -.72 + .48 * i, .09 + .322 * j, .012 * (rnd(i * 7 + j * 3.1) > .86); t.add(loft([front(rect(k, .152 - (.222 - k), .006, 1), z, (x, y + .152)) for k, z in ((.222, .270), (.222, .2905 + o), (.217, .2945 + o), (.209, .2925 + o))]), 'file_paint', sharp=35)
        z = .2925 + o; t.add(([(x - .054, y + .189, z + .0012), (x + .054, y + .189, z + .0012), (x + .054, y + .241, z + .0012), (x - .054, y + .241, z + .0012)], [(0, 1, 2, 3)]), 'card', one=(0, 0, 1)); mould(t, .052, .025, [(.010, z), (.009, z + .005), (0, z + .005), (0, z + .001)], 'brushed', (x, y + .215))
        t.add(moved(loft([[(u, .030 * math.cos(v) * c - .012, .026 * math.sin(v) * c) for u, c in ((-.050, .4), (-.038, 1), (.038, 1), (.050, .4))] for v in np.linspace(0, PI * .62, 5)], (False, False), False), (x, y + .115, .2925 + o)), 'brushed', sharp=70, one=(0, 0, 1))
t = Thing('stray')  # one of its drawers, that comes out: its front at z = 0, .6 deep behind it
t.add(box(-.222, .222, 0, .304, -.019, 0), 'file_paint', .003, 1); t.add(box(-.06, .06, .185, .245, 0, .0025), 'card'); t.add(box(-.055, .055, .10, .118, 0, .025), 'brushed', .003, 1); t.add(box(-.21, .21, .008, .014, -.54, -.018), 'file_dark')
for s in (-1, 1): t.add(box(*sorted((s * .205, s * .211)), .008, .24, -.54, -.018), 'file_dark')
t.add(box(-.21, .21, .008, .24, -.545, -.54), 'file_dark')
for i in range(11): t.add(moved(box(-.17, .17, 0, .215, -.002, .002), (.008 * math.sin(i * 5), .016, -.50 + .036 * i), (-.10 - .02 * math.sin(i * 3), 0, 0)), 'folder', .0008, 1)

# ---------------------------------------------------------------- the lift: a gate across it, 1.6 by 2.25, folded steel; over it, where it is; and one button
t = Thing('gate')
for i in range(17): x = -.8 + .1 * i; t.add(box(x - .008, x + .008, .03, 2.22, -.014, .014), 'galvanised', fine=.6)
for k in range(5):
    for i in range(16):
        x, y = -.8 + .1 * i, .16 + .42 * k
        for s in (0, 1): t.add(tube([(x, y + .2 * s, .016 - .032 * s), (x + .1, y + .2 - .2 * s, .016 - .032 * s)], .005, 5), 'galvanised')
for y in (.03, 2.2): t.add(box(-.8, .8, y - .02, y + .02, -.03, .03), 'gun_paint', .003, 1, fine=.3)
t = Thing('lift_dial'); n = 28; arc = [(.62 * math.cos(a), .62 * math.sin(a)) for a in np.linspace(0, PI, n)]
t.add(loft([[(x, y - .06, z) for x, y in arc + [(-.62, -.10), (.62, -.10)]] for z in (0, .035)]), 'gun_paint', .006, 2, sharp=35, fine=.2); arc = [(.56 * math.cos(a), .56 * math.sin(a)) for a in np.linspace(0, PI, n)]
t.add(loft([[(x, y - .05, z) for x, y in arc] for z in (.034, .038)]), 'dial', sharp=35, fine=.2)
for i in range(5):  # five places it can be at: as many strokes as it is down
    a = PI - (.16 + .67 * i / 4 + .005) * PI; c, s = math.cos(a), math.sin(a)
    for j in range(i + 1): d = (j - i / 2) * .055; t.add(moved(box(-.006, .006, .40, .50, .0385, .0405), (0, -.05, 0), (0, 0, a - PI / 2 - d)), 'ink')
t.add(lathe([(.034, .038), (.034, .060), (.02, .068), (0, .068)], 20, (0, -.05, 0), 'z'), 'gun_steel', sharp=40)
t = Thing('lift_needle'); t.add(loft([[(x, y, z) for x, y in ((-.014, 0), (0, -.07), (.014, 0), (0, .37))] for z in (.045, .049)]), 'needle_red', sharp=20)
t = Thing('button'); t.add(loft([front(rect(.06, .10, .012, 3), z) for z in (0, .016)]), 'brushed', .003, 2, sharp=35); t.add(lathe([(.030, .016), (.030, .022), (.026, .024), (.024, .018), (0, .018)], 20, (0, 0, 0), 'z'), 'gun_steel', sharp=40); t.add(lathe([(0, .017), (.021, .017), (.021, .028), (.017, .032), (0, .033)], 18, (0, 0, 0), 'z'), 'cap_red', sharp=40)

# ---------------------------------------------------------------- where somebody was asked which one it was: five places in a table; the origin is on the floor under the middle one, and one stands at +z
t = Thing('deal_table'); t.add(loft([level(rect(.98 + a, .42 + a, .05, 4), y) for a, y in ((-.05, .862), (-.012, .868), (0, .884), (0, .926), (-.008, .938), (-.022, .940), (-.050, .940), (-.054, .936), (-.06, .934))]), 'lab_paint', sharp=30, fine=.22); t.add(box(-.92, .92, .930, .941, -.36, .36), 'baize', .001, 1, fine=.2)
t.add(box(-.80, .80, .16, .862, -.30, .24), 'lab_dark', .008, 2, fine=.3); t.add(box(-.76, .76, .10, .16, -.27, .20), 'engine_dark', .004, 1)
for x in (-.40, .40):  # what works it is behind two doors, with slots to let the warmth out
    t.add(loft([front(rect(.375, .315, .012, 3), z, (x, .505)) for z in (.240, .252)]), 'lab_dark', .003, 2, sharp=35, fine=.3); t.add(lathe([(.016, .252), (.016, .262), (.010, .268), (0, .268)], 14, (x - .33 * (1 if x > 0 else -1), .52, 0), 'z'), 'gun_steel', sharp=40)
    for k in range(6): t.add(box(x - .16, x + .16, .26 + .022 * k, .268 + .022 * k, .2521, .2535), 'ink')
    for y in (.27, .74): t.add(lathe([(.010, y - .03), (.010, y + .03)], 10, (x + .378 * (1 if x > 0 else -1), 0, .25)), 'gun_steel')
for i in range(5):
    x = -.6 + .3 * i
    for x0, x1, z0, z1 in ((-.115, .115, -.165, -.150), (-.115, .115, .150, .165), (-.115, -.102, -.15, .15), (.102, .115, -.15, .15)): t.add(box(x + x0, x + x1, .940, .952, z0, z1), 'gun_steel', .002, 1)
for s in (-1, 1):
    for z in (-.36, .36): t.add(loft([level(rect(k, k, .006, 2), y, (s * .9, z)) for k, y in ((.020, .04), (.023, .20), (.026, .38), (.029, .56), (.032, .74), (.032, .84))]), 'cell_steel', sharp=35); t.add(lathe([(.030, 0), (.032, .008), (.030, .022), (.018, .034)], 14, (s * .9, 0, z)), 'bakelite', sharp=50)
    t.add(tube([(s * .9, .20, -.36), (s * .9, .20, .36)], .013, 9), 'cell_steel')
for i in range(3): t.add(lathe([(.034, .94), (.034, .956), (.026, .960), (.024, .950), (0, .950)], 20, (-.2 + .2 * i, 0, -.29)), 'gun_steel', sharp=40)
def plaque(name, face):
    """Lying on its face, its origin in its middle: its back is up."""
    t = Thing(name); t.add(loft([level(rect(.095, .140, .012, 4), y) for y in (-.004, .004)]), 'plaque_edge', .0015, 1, sharp=35); t.add(loft([level(rect(.083, .128, .008, 3), y) for y in (.004, .0046)]), 'plaque_back', sharp=35)
    for k in range(5): t.add(loft([level(np.array([(0, .012), (.012, 0), (0, -.012), (-.012, 0)])[::-1], y, (0, -.088 + .044 * k)) for y in (.0046, .0050)]), 'plaque_edge', sharp=35)
    if face:
        for l in CAP: t.add(([(x * .072, -.0046, z * .072) for x, z in l], [tuple(range(len(l)))]), 'cap_red', sharp=30, one=(0, -1, 0))
plaque('plaque_cap', True); plaque('plaque_none', False)

# ---------------------------------------------------------------- how still somebody was: its back at z = 0
t = Thing('meter'); t.add(box(-.34, .34, -.24, .30, 0, .12), 'gun_paint', .014, 3, fine=.2); arc = [(.27 * math.cos(a), .27 * math.sin(a) - .10) for a in np.linspace(.35, PI - .35, 24)]
rim_ = arc + [(-.20, -.12), (.20, -.12)]; out_ = lambda k, z: [(x * k, (y - .03) * k + .03, z) for x, y in rim_]; t.add(loft([out_(1.075, .118), out_(1.075, .134), out_(1.055, .142), out_(1.02, .142), out_(1.0, .130), out_(1.0, .120)], (False, False)), 'gun_steel', sharp=35, one=(0, 0, 1))
for x in (-.305, .305):
    for y in (-.205, .265): screw(t, x, y, .12, .012)
for i in range(8): t.add(box(.3401, .3412, -.12 + .03 * i, -.108 + .03 * i, .03, .09), 'ink')
t.add(tube([(-.10, .30, .06), (-.10, .345, .06), (.10, .345, .06), (.10, .30, .06)], .010, 8), 'gun_steel')
t.add(loft([[(x, y, z) for x, y in arc + [(-.20, -.12), (.20, -.12)]] for z in (.119, .123)]), 'dial', sharp=35, fine=.12)
for i in range(13): a = PI - .55 - (PI - 1.1) * i / 12; t.add(moved(box(-.0025, .0025, .20 if i % 3 else .185, .232, .1232, .1245), (0, -.10, 0), (0, 0, a - PI / 2)), 'needle' if i > 8 else 'ink')
t.add(lathe([(.03, .12), (.03, .14), (0, .142)], 18, (0, -.10, 0), 'z'), 'gun_steel', sharp=40); stamp(t, 'hearts', .03, .1195, .123, (0, -.185))
t = Thing('meter_needle'); t.add(loft([[(x, y, z) for x, y in ((-.005, 0), (0, -.03), (.005, 0), (0, .215))] for z in (.1255, .1275)]), 'needle_red', sharp=20)
# a small lamp in a cage, on a switch box: one for each thing that has been done
t = Thing('box_switch'); t.add(box(-.10, .10, -.16, .16, 0, .08), 'gun_paint', .008, 2, fine=.2); t.add(box(-.012, .012, -.07, .07, .0801, .0812), 'ink'); t.add(tube(curve([(0, .16, .04), (0, .6, .03), (0, 1.4, .03), (0, 3.4, .03)], 4), .016, 8), 'galvanised', fine=.35); t.add(loft([front(rect(.05, .05, .006, 3), z, (0, .115)) for z in (.08, .084)]), 'plate', sharp=35); stamp(t, 'clubs', .034, .0835, .086, (0, .115))

NAMES = [n for n in Thing.all if n in 'sign_none sign_cap finder finder_hang seek seek_needle engine rotor wheel wheel_base board lever bank stray gate lift_dial lift_needle button deal_table plaque_cap plaque_none meter meter_needle box_switch'.split()] + NAMED
if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        for n in sys.argv[2:] or NAMES: picture(n, f'{sys.argv[1]}/{n}.jpg', res=360, samples=8, stuffs=S)
    else: save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'search.bin.gz'), {k: v for k, v in S.items() if any(m == k for n in NAMES for *_, m in Thing.all[n].parts)}, [Thing.all[n] for n in NAMES])
