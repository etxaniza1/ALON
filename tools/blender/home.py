"""Where they lived, for tools/models/home.ts: four rooms, a table, a room to play in, a bathroom, and a garden that is not one. Run: python tools/blender/home.py"""
import math, os
from kit import *
from school_walls import mould, screw
import kitchen, rooms
from lab import PI, S as LAB, SUITS, ink, rnd, stamp, suit
from search_rooms import bolt

HOME = {
    'kite_cloth': dict(color='#b3281f', pattern=17), 'kite_dark': dict(color='#7c1a15', pattern=17), 'heart_cloth': dict(color='#a32a22', pattern=17), 'spar': dict(color='#c8a06a', pattern=16, gloss=.2), 'string': dict(color='#e2dcc8'),
    'spade_iron': dict(color='#1b1c20', gloss=.65), 'clover': dict(color='#2f6a30', gloss=.35), 'clover_pale': dict(color='#6d9a5a', gloss=.3), 'stalk': dict(color='#6f8f4a'), 'trace': dict(color='#3a3c3e'), 'unfaded': dict(color='#c9cfc4'),
    'quilt_red': dict(color='#b5564a', pattern=17), 'quilt_green': dict(color='#6c8466', pattern=17), 'quilt_rose': dict(color='#c98a86', pattern=17), 'quilt_grey': dict(color='#5b6067', pattern=17), 'quilt_edge': dict(color='#e3ddcd', pattern=17),
    'pillow': dict(color='#ece8dc', pattern=17), 'cot_paint': dict(color='#cfd6d0', pattern=45, gloss=.5), 'tray': dict(color='#c8d2cc', gloss=.6), 'bowl_white': dict(color='#dcdad2', gloss=1.), 'crumb': dict(color='#a7794a'), 'stew': dict(color='#7d4b28', gloss=.6),
    'toy_blue': dict(color='#4a7fae', pattern=46, gloss=.5), 'toy_yellow': dict(color='#d9ad3a', pattern=46, gloss=.5), 'toy_red': dict(color='#b8412f', pattern=46, gloss=.5), 'toy_green': dict(color='#5b8a57', pattern=46, gloss=.5), 'toy_wood': dict(color='#c79a62', pattern=16, gloss=.35),
    'sand': dict(color='#cdb27f', pattern=9), 'horse': dict(color='#b98b57', pattern=16, gloss=.4), 'horse_dark': dict(color='#6a4528', pattern=16, gloss=.4), 'mane': dict(color='#3a2c22', pattern=17), 'rope': dict(color='#b9a57c', pattern=17),
    'ply_sky': dict(color='#7f9a86'), 'ply_leaf': dict(color='#4f7a42', pattern=47), 'ply_leaf_dark': dict(color='#3c6236', pattern=47), 'ply_trunk': dict(color='#7a5638'), 'ply_back': dict(color='#c1965f', pattern=16), 'ply_white': dict(color='#e6e1d2', pattern=46), 'plastic_leaf': dict(color='#4c8a3a', gloss=.5),
    'plastic_red': dict(color='#c23a2c', gloss=.6), 'plastic_yellow': dict(color='#e0b83e', gloss=.6), 'plastic_white': dict(color='#ece8dc', gloss=.6), 'sun_face': dict(color='#fff1c8', lampGlow=1.), 'curtain': dict(color='#d9cfb4', pattern=17), 'curtain_wet': dict(color='#c9d6d3', gloss=.5),
    'towel_a': dict(color='#b5564a', pattern=17), 'towel_b': dict(color='#6c8466', pattern=17), 'towel_c': dict(color='#c98a86', pattern=17), 'towel_d': dict(color='#4a4e55', pattern=17), 'towel_e': dict(color='#efeadd', pattern=17), 'glaze': dict(color='#dfe4df', gloss=1.), 'mirror_steel': dict(color='#b9c4c6', pattern=18, gloss=1.),
    'machine_red': dict(color='#a8382c', pattern=45, gloss=.6), 'machine_cream': dict(color='#e4d8b8', pattern=45, gloss=.5), 'throat': dict(color='#0d0e10'), 'bulb_off': dict(color='#7a5a3a', gloss=.9), 'bulb_on': dict(color='#ffd890', lampGlow=1.), 'float_red': dict(color='#b8412f', pattern=17), 'shutter': dict(color='#9fa8a4', pattern=18, gloss=.35), 'floor_mark': dict(color='#d9d2ba', pattern=9),
}
S = {**LAB, **HOME}
own = []
def new(name): own.append(name); return Thing(name)
grown = lambda q, d: q + d * np.array([unit(A(*(q[(i + 1) % len(q)] - q[i - 1]))[[1, 0]] * (1, -1)) for i in range(len(q))])

# ---------------------------------------------------------------- something of each of them, in the shape of its own sign
# a kite: .92 high from its middle, its face towards +z, a tail that hangs
KH, KW = .46, .33; tip = [(0, KH), (-KW, .10), (0, -KH), (KW, .10)]
t = new('own_diamonds'); belly = lambda x, y: .035 * max(0., 1 - abs(x) / KW - abs(y - .1 * (1 - abs(y) / KH)) / KH) ** .6
def kite_quarter(u, v, a, b): x = a[0] * u * (1 - v) + b[0] * v; y = a[1] * u * (1 - v) + b[1] * v; return x, y, belly(x, y)
for k in range(4):
    a, b = tip[k], tip[(k + 1) % 4]; c = (0, .10)
    f = lambda u, v, a=a, b=b: (lambda s, w: (c[0] + s * ((a[0] - c[0]) * (1 - w) + (b[0] - c[0]) * w), c[1] + s * ((a[1] - c[1]) * (1 - w) + (b[1] - c[1]) * w), .006 + .030 * (1 - s) ** .8))(u, v)
    t.add(sheet(f, 7, 6, .003), 'kite_cloth' if k % 2 == 0 else 'kite_dark', sharp=70)
t.add(tube([(0, KH + .01, -.004), (0, 0, .004), (0, -KH - .01, -.004)], .005, 7), 'spar'); t.add(tube([(-KW - .01, .10, -.006), (0, .10, .002), (KW + .01, .10, -.006)], .005, 7), 'spar')
for a, b in zip(tip, tip[1:] + tip[:1]): t.add(tube([(*a, .004), (*b, .004)], .003, 6), 'string')
tail = curve([(0, -KH, 0), (.05, -.60, .015), (-.04, -.76, .02), (.05, -.92, .015), (.0, -1.06, .01)], 7); t.add(tube(tail, .0025, 5), 'string')
for i in (6, 13, 20, 26):
    p = tail[i]
    for s in (-1, 1): t.add(moved(sheet(lambda u, v, s=s: (s * u * .055, (v - .5) * (.012 + .05 * u), .008 * math.sin(u * 3 + v)), 4, 3, .002), p, (0, 0, .5 * math.sin(i))), 'kite_cloth' if i % 2 else 'kite_dark', sharp=80)
# a clover in a pot, one leaf of it larger than any clover's
t = new('own_clubs')
t.add(lathe([(.062, 0), (.066, .004), (.082, .115), (.090, .118), (.092, .148), (.086, .152), (.080, .148), (.078, .128), (0, .128)], 30), 'terracotta', sharp=40); t.add(lathe([(0, .138), (.05, .136), (.079, .130)], 24), 'soil', sharp=80)
def leaf(at, r, lean, yaw, st):
    q = suit('clubs', r, 60)[3:-2]; m = q.mean(0); L = [np.c_[(q - m) * k + m, np.full(len(q), z)] for k, z in ((1, 0), (.86, .10 * r), (.45, .05 * r), (.04, -.04 * r))]; t.add(moved(loft(L, (True, True)), at, (lean, yaw, 0)), st, sharp=60)
def stalk(a, b): m = (A(*a) + A(*b)) / 2 + A(.012, .02, 0); t.add(tube(curve([a, m, b], 5), .0035, 6), 'stalk')
stalk((0, .13, 0), (0, .235, .012)); leaf((0, .335, .010), .105, -.10, 0, 'clover')
for i, (x, z, y, r, le, ya) in enumerate(((-.075, .035, .205, .036, -.9, .5), (.082, .02, .215, .040, -.8, -.6), (.035, .07, .185, .034, -1.1, .2), (-.03, -.055, .23, .038, -.7, 2.8), (.06, -.05, .20, .034, -.9, 2.2), (-.09, -.02, .18, .030, -1., 1.3))): stalk((x * .2, .13, z * .2), (x, y, z)); leaf((x, y + .012, z), r, le, ya, 'clover_pale' if i % 3 == 0 else 'clover')
# a cushion: a heart, sewn round its edge
t = new('own_hearts'); q = suit('hearts', .185, 72) * (1.08, 1); c = A(0, .01)
up = .17; ring = lambda k, z: np.c_[(q - c) * k + c + (0, up), np.full(len(q), z)]
ks = [(1.0, 0), (.985, .018), (.93, .036), (.83, .052), (.68, .064), (.48, .071), (.25, .074), (.03, .074)]
t.add(loft([ring(k, -z * .8) for k, z in ks[::-1]] + [ring(k, z) for k, z in ks[1:]]), 'heart_cloth', sharp=80); t.add(tube(ring(1.01, 0), .0045, 7, cap='loop'), 'kite_dark', sharp=80)
t.add(lathe([(0, .069), (.012, .071), (.012, .076), (0, .079)], 14, (0, up + .01, 0), 'z'), 'kite_dark', sharp=60)
# a spade for sand, all of iron but what it is held by. The right way up it is what it is
t = new('own_spades'); q = suit('spades', .15, 64)[4:-2]; m = A(0, .02); dish = lambda k: .018 * (1 - k * k)
face = [np.c_[(q - m) * k + m + (0, .10), -.022 * (1 - (np.abs(q[:, 0]) * k / .14) ** 2)] for k in (1, .8, .55, .3, .05)]
t.add(loft(face + [a + (0, 0, -.004) for a in face[::-1]], (True, True)), 'spade_iron', sharp=60)
t.add(tube(curve([(0, .08, -.024), (0, .02, -.016), (0, -.04, 0), (0, -.10, 0)], 5), [.008] * 5 + [.011] * 5 + [.013] * 6, 12), 'spade_iron', sharp=60); t.add(lathe([(.016, -.24), (.0175, -.17), (.016, -.09), (.0135, -.085)], 16), 'toy_wood', sharp=60)
t.add(tube(curve([(0, -.235, 0), (-.035, -.262, 0), (-.052, -.295, 0), (-.045, -.330, 0)], 5), .009, 10), 'spade_iron'); t.add(tube(curve([(0, -.235, 0), (.035, -.262, 0), (.052, -.295, 0), (.045, -.330, 0)], 5), .009, 10), 'spade_iron'); t.add(tube([(-.055, -.330, 0), (.055, -.330, 0)], .0145, 14), 'toy_wood', sharp=60)

# ---------------------------------------------------------------- and where each has been: the wall has not faded behind it. Backs at z = 0
def trace(t, q, at=(0, 0), w=.009, z=.0015):
    q = np.array(q); t.add(loft([front(q, z, at), front(q, z + .0004, at)]), 'unfaded', sharp=30); o = [grown(q, w), q]; t.add(loft([front(o[0], z), front(o[0], z + .001), front(o[1], z + .001), front(o[1], z)] if at == (0, 0) else [front(o[0], z, at), front(o[0], z + .001, at), front(o[1], z + .001, at), front(o[1], z, at)], (False, False)), 'trace', sharp=30, one=(0, 0, 1))
def peg(t, x, y): t.add(tube(curve([(x, y, 0), (x, y, .035), (x, y + .006, .05), (x, y + .03, .055)], 4), .005, 8), 'gun_steel'); t.add(lathe([(.016, 0), (.016, .004), (.010, .007), (0, .007)], 14, (x, y, 0), 'z'), 'galvanised', sharp=40)
dense = lambda p, n: np.array([A(*a) * (1 - i / n) + A(*b) * i / n for a, b in zip(p, p[1:] + p[:1]) for i in range(n)])
t = new('trace_diamonds'); trace(t, dense([(x * 1.04, y * 1.04) for x, y in tip], 6)); peg(t, 0, KH - .03)
t = new('trace_spades'); b = suit('spades', .158, 64)[4:-2] + (0, .10); trace(t, np.vstack([[(.018, -.06)], b, [(-.018, -.06), (-.018, -.23), (-.065, -.27), (-.066, -.345), (.066, -.345), (.065, -.27), (.018, -.23)]])); peg(t, -.03, -.215); peg(t, .03, -.215)
t = new('trace_hearts'); trace(t, grown(suit('hearts', .185, 72) * (1.08, 1), .006), (0, .17))
t = new('trace_clubs'); t.add(lathe([(0, .004), (.062, .004), (.078, .012), (.100, .018), (.104, .022), (.101, .025), (.078, .019), (.060, .010), (0, .010)][::-1], 34), 'terracotta', sharp=60); t.add(lathe([(.108, .0008), (.120, .0012)], 34), 'trace', one=(0, 1, 0))
trace(t, suit('clubs', .10, 60), (0, -.17), .005, -.0985)

# ---------------------------------------------------------------- a bed each. Its head towards -x, .8 wide
def cot(name, quilt, worn=0):
    t = new(name)
    for x, h in ((-.98, .95), (.98, .62)):
        t.add(tube(curve([(x, .015, -.38), (x, h - .10, -.38), (x, h - .02, -.33), (x, h, -.22), (x, h, .22), (x, h - .02, .33), (x, h - .10, .38), (x, .015, .38)], 5), .019, 10, up=(1, 0, 0)), 'cot_paint', sharp=60)
        if x < 0: t.add(loft([[(x + q, y, z) for y, z in ((.40, -.355), (h - .06, -.345), (h - .025, -.24), (h - .025, .24), (h - .06, .345), (.40, .355))] for q in (-.008, .008)]), 'cot_paint', .003, 1, sharp=30, fine=.2)
        else: [t.add(tube([(x, .30, z), (x, h - .01, z)], .008, 8), 'cot_paint') for z in (-.19, 0, .19)]
        for z in (-.38, .38): t.add(lathe([(.024, 0), (.024, .03), (.019, .035)], 12, (x, 0, z)), 'rubber', sharp=40)
    for z in (-.38, .38): t.add(box(-.97, .97, .28, .335, z - .012, z + .012), 'cot_paint', .003, 1, fine=.3)
    t.add(cushion(.95, .075, .365, (0, .40, 0), 6, 44, 7), 'ticking', sharp=80)
    t.add(moved(cushion(.19, .06, .29, (0, 0, 0), 3.2, 36, 8, .02), (-.72, .535, .0), (0, .06 * worn, .10)), 'pillow', sharp=80)
    # patches, one beside the other; the ones that have been slept under most hang lowest
    def lie(u, v):
        x, s = -.42 + 1.36 * u, v * 2 - 1; e = smooth(.82, 1, abs(s)); fold = .012 * math.sin(u * 13 + 3 * math.sin(v * 5 + worn)) * math.sin(v * 9 + worn) + (.05 * worn * math.exp(-((u - .35) * 5) ** 2 - ((v - .6) * 5) ** 2))
        return x + .02 * math.sin(v * 7) * worn, .492 + fold * (1 - e) - .23 * e ** 1.3 + .018 * math.cos(s * 1.2), s * (.40 + .025 * e)
    n, m = 9, 7
    for i in range(n):
        for j in range(m): t.add(sheet(lambda u, v, i=i, j=j: (lambda p: (p[0], p[1] + .010 * (16 * u * (1 - u) * v * (1 - v)) ** .4, p[2]))(lie((i + u) / n, (j + v) / m)), 4, 4), quilt if (i + j) % 2 else 'quilt_edge' if rnd(i * 7 + j) > .45 else {'quilt_red': 'quilt_rose', 'quilt_green': 'towel_b', 'quilt_rose': 'heart_cloth', 'quilt_grey': 'towel_d'}[quilt], sharp=80)
    t.add(sheet(lambda u, v: (lambda p: (p[0] - .001, p[1] - .004, p[2]))(lie(0, v)) if u > .5 else (lambda p: (p[0] - .06, p[1] + .004, p[2] * .99))(lie(0, v)), 2, 24), quilt, sharp=80)
    return t
cot('cot_diamonds', 'quilt_red'); cot('cot_clubs', 'quilt_green', 1); cot('cot_hearts', 'quilt_rose'); cot('cot_spades', 'quilt_grey', 2)
# beside it, low enough to reach from it: a box with a drawer
t = new('bedside'); t.add(box(-.21, .21, .06, .46, -.18, .17), 'toy_wood', .006, 2, fine=.2); t.add(box(-.225, .225, .46, .482, -.19, .19), 'toy_wood', .006, 2, fine=.2); t.add(box(-.18, .18, .29, .43, .168, .184), 'toy_wood', .004, 2, fine=.2); t.add(lathe([(.010, .184), (.012, .20), (.018, .208), (.016, .216), (0, .219)], 14, (0, .36, 0), 'z'), 'galvanised', sharp=50)
for x in (-.17, .17):
    for z in (-.14, .13): t.add(lathe([(.012, 0), (.018, .06)], 10, (x, 0, z)), 'toy_wood', sharp=40)

# ---------------------------------------------------------------- the window each has, from both sides: 1.6 by 1.1 between .95 and 2.05, its wall from z = -.1 to .1, the room at -z
t = new('sham_window'); WW = 1.2
for f in (-1, 1): mould(t, WW, .55, [(.075, f * .098), (.075, f * .118), (.062, f * .126), (.012, f * .122), (0, f * .112), (0, f * .02)], 'sash', (0, 1.5), face=f, fine=.3)
for x0, x1, y0, y1 in ((-WW, -WW + .045, .95, 2.05), (WW - .045, WW, .95, 2.05), (-WW, WW, .95, .995), (-WW, WW, 2.005, 2.05), (-.42, -.38, .95, 2.05), (.38, .42, .95, 2.05), (-WW, WW, 1.62, 1.655)): t.add(box(x0, x1, y0, y1, -.022, .022), 'sash', .004, 2, fine=.25)
t.add(box(-WW - .1, WW + .1, .925, .955, -.31, -.02), 'sash', .008, 3, fine=.25)
for x in (-WW + .1, WW - .1): t.add(loft([[(x + q, y, z) for y, z in ((.925, -.10), (.925, -.27), (.905, -.27), (.78, -.10))] for q in (-.012, .012)]), 'galvanised', .002, 1)
t.add(tube([(-WW - .18, 2.17, -.19), (WW + .18, 2.17, -.19)], .010, 10), 'galvanised', fine=.4)
for x in (-WW - .1, WW + .1): t.add(tube([(x, 2.17, -.10), (x, 2.17, -.19)], .007, 8), 'galvanised')
for s in (-1, 1):
    drape = lambda u, v, s=s: (s * (WW + .13 - (.38 + .05 * math.sin(v * 3)) * u * (1 - .28 * math.exp(-((v - .42) * 5) ** 2))), 2.165 - 1.36 * v, -.19 + .032 * math.sin(u * 27 + v * 1.4 * s) * (.55 + .45 * v))
    t.add(sheet(drape, 40, 12), 'curtain', sharp=80)
    for i in range(7): t.add(tube([(s * (WW + .12 - .058 * i), 2.17 + .017 * math.cos(a), -.19 + .017 * math.sin(a)) for a in np.arange(10) / 10 * TAU], .0025, 5, cap='loop'), 'galvanised')

# ---------------------------------------------------------------- where they ate: five places. The table is 2.3 by 1
t = new('mess_table'); t.add(loft([level(rect(1.15, .50, .06, 5), y) for y in (.715, .75)]), 'laminate', .004, 2, sharp=35, fine=.18); t.add(loft([level(rect(1.155, .505, .065, 5), y) for y in (.724, .741)], (False, False)), 'brushed', sharp=60, one='out')
for x in (-.98, .98):
    for z in (-.36, .36): t.add(tube([(x, .02, z), (x * .97, .70, z * .97)], .017, 10), 'galvanised'); t.add(lathe([(.022, 0), (.022, .03), (.017, .034)], 12, (x, 0, z)), 'rubber', sharp=40)
    t.add(tube([(x * .985, .32, -.36), (x * .985, .32, .36)], .011, 8), 'galvanised')
for z in (-.36, .36): t.add(box(-.96, .96, .655, .712, z * .97 - .010, z * .97 + .010), 'galvanised', .002, 1, fine=.3)
def spoon(t, x, z, a, y=.004):
    P = curve([(0, y + .003, 0), (0, y + .012, .05), (0, y + .004, .11)], 5); t.add(moved(tube(P, [.0055] * 4 + [.003] * 5 + [.0045] * 2, 8, .5), (x, 0, z), (0, a, 0)), 'brushed', sharp=80)
    b = [np.c_[egg(.016 * k, .023 * k, 2, 18)[:, 0], np.full(18, y + .001 + .007 * k * k), egg(.016 * k, .023 * k, 2, 18)[:, 1] - .022] for k in (.1, .5, .8, 1)]; t.add(moved(loft(b, (True, False)), (x, 0, z), (0, a, 0)), 'brushed', sharp=80)
def place(name, used, colour):
    t = new(name); t.add(loft([level(rect(.21, .15, .025, 5), y) for y in (0, .006)]), 'tray', .002, 1); t.add(loft([level(rect(.21 + a, .15 + a, .025, 5), y) for a, y in ((-.006, .004), (0, .016), (.006, .018), (.006, .014), (0, 0))], (False, False)), 'tray', sharp=50)
    t.add(lathe([(.034, .006), (.036, .010), (.030, .014), (.055, .030), (.076, .058), (.080, .064), (.077, .065), (.070, .056), (.045, .026), (0, .019)], 32, (-.06, 0, .01)), 'bowl_white', sharp=60); t.add(lathe([(.0765, .0585), (.0805, .0645)], 32, (-.06, 0, .01)), colour, one='out')
    cup = (.13, 0, -.05); t.add(lathe([(.026, .006), (.030, .010), (.034, .075), (.036, .077), (.034, .079), (.031, .074), (.027, .014), (0, .012)], 24, cup), 'bowl_white', sharp=60); t.add(tube(curve([(cup[0] + .032, .062, cup[2]), (cup[0] + .056, .058, cup[2]), (cup[0] + .054, .034, cup[2]), (cup[0] + .031, .026, cup[2])], 5), .004, 8), colour)
    if used:
        t.add(lathe([(0, .024), (.034, .0255), (.047, .029)], 20, (-.058, 0, .012)), 'stew', sharp=80); spoon(t, -.02, -.01, .9 + used, .05); [t.add(moved(cushion(.004 + .003 * rnd(i + used * 9), .003, .004, (0, 0, 0), 2.5, 8, 3), (.02 + .15 * rnd(i * 3 + used), .009, -.10 + .2 * rnd(i * 5 + used))), 'crumb') for i in range(7)]
        t.add(moved(sheet(lambda u, v: (.10 * (u - .5) + .008 * math.sin(v * 8), .010 + .016 * abs(math.sin(u * 5 + v * 4 + used)), .09 * (v - .5)), 9, 8), (.12, 0, .085), (0, used, 0)), 'napkin', sharp=80)
    else:
        spoon(t, .125, .075, 0, .008); t.add(box(.075, .110, .006, .013, .03, .13), 'napkin', .003, 2)
        # nobody has come: a cloth lies over it, folded the way it was the first day
    return t
for i, k in enumerate(('toy_red', 'clover', 'heart_cloth', 'suit_black')): place(f'place_{i}', i + 1, k)
place('place_4', 0, 'brass')
# where it was handed in to them: 1.5 wide, shut
t = new('hatch'); mould(t, .75, .42, [(.07, 0), (.07, .035), (.055, .045), (.01, .040), (0, .03), (0, 0)], 'cell_steel', (0, 1.42), fine=.3)
for i in range(17): y = 1.0 + .84 * i / 17; t.add(loft([[(x, y + a, z) for a, z in ((0, .004), (.006, .012), (.040, .012), (.0494, .004))] for x in (-.75, .75)], ring=False), 'shutter', sharp=25, one=(0, 0, 1), fine=.35)
t.add(box(-.92, .92, .955, .990, 0, .34), 'cell_steel', .006, 2, fine=.25); t.add(box(-.12, .12, 1.03, 1.055, .012, .030), 'galvanised', .004, 2)
for x in (-.8, .8): t.add(loft([[(x + q, y, z) for y, z in ((.955, 0), (.955, .28), (.935, .28), (.74, 0))] for q in (-.012, .012)]), 'galvanised', .002, 1)
for x in (-.82, .82):
    for y in (1.05, 1.42, 1.79): screw(t, x if abs(x) < .78 else x * .957, y, .040, .008)
# five hooks with a sign over each, but for one; and what hung there
t = new('five_pegs'); t.add(box(-.78, .78, 1.42, 1.54, 0, .02), 'toy_wood', .004, 2, fine=.25)
for i in range(5):
    x = -.62 + .31 * i; peg(t, x, 1.455)
    if i < 4: t.add(loft([front(rect(.045, .045, .01, 4), z, (x, 1.63)) for z in (0, .006)]), 'plate', .001, 1); stamp(t, SUITS[i], .030, .006, .0075, (x, 1.63))
    else: t.add(loft([front(rect(.045, .045, .01, 4), z, (x, 1.63)) for z in (0, .006)]), 'plate', .001, 1)
    if i in (1, 2, 4): t.add(sheet(lambda u, v, i=i, x=x: (x + (u - .5) * (.10 + .10 * min(1, v * 2.5)) + .006 * math.sin(v * 9 + i), 1.455 - .48 * v, .045 + .018 * math.sin(u * 15 + i + v * 2) * min(1, v * 3) + .02 * math.sin(u * PI)), 20, 12), {1: 'towel_b', 2: 'towel_c', 4: 'towel_e'}[i], sharp=80)

# ---------------------------------------------------------------- where they played
t = new('sandbox'); W = .80
for a in range(4): t.add(moved(box(-W - .03, W + .03 - .06, 0, .22, W - .03, W + .03), (0, 0, 0), (0, a * PI / 2, 0)), 'toy_wood', .006, 2, fine=.25); t.add(moved(box(-.14, .14, .22, .24, W - .16, W + .04), (0, 0, 0), (0, a * PI / 2, 0)), ('toy_red', 'toy_yellow', 'toy_blue', 'toy_green')[a], .004, 2)
def dune(u, v): x, z = (u * 2 - 1) * (W - .03), (v * 2 - 1) * (W - .03); return x, .13 + .10 * math.exp(-((x - .1) ** 2 + (z - .05) ** 2) * 7) - .10 * math.exp(-((x + .35) ** 2 + (z - .3) ** 2) * 16) + .014 * math.sin(x * 11) * math.sin(z * 13 + 2) + .006 * math.sin(x * 31 + z * 17), z
t.add(sheet(dune, 40, 40), 'sand', sharp=80, one=(0, 1, 0))
for x, z, r in ((.42, -.35, .075), (.55, -.1, .06)): t.add(lathe([(0, .11), (r, .11), (r * .86, .11 + r * 1.4), (r * .80, .115 + r * 1.45), (0, .115 + r * 1.45)], 24, (x, 0, z)), 'sand', sharp=40)
t.add(moved(lathe([(.055, 0), (.075, .13), (.081, .132), (.079, .136), (.071, .128), (.050, .006), (0, .006)], 26), (-.45, .155, -.42), (1.2, .4, 0)), 'toy_blue', sharp=50)
# a horse that rocks
t = new('rocker')
for s in (-1, 1):
    arc = [(-.48 + .96 * i / 16, .02 + .20 * ((i / 8 - 1) ** 2) * .55, s * (.15)) for i in range(17)]; t.add(loft([[(x, y + a, z + b) for a, b in ((0, -.018), (0, .018), (.045, .018), (.045, -.018))] for x, y, z in arc]), 'horse_dark', .003, 1, sharp=40)
    for x0, x1 in ((-.20, -.30), (.20, .30)): t.add(tube([(x0, .46, s * .06), (x1, .10, s * .15)], .020, 10), 'horse', sharp=50)
for x in (-.36, .36): t.add(box(x - .025, x + .025, .062, .082, -.15, .15), 'horse_dark', .003, 1)
t.add(loft([np.c_[np.full(24, x), .47 + dy + egg(w, h, 2.3, 24)[:, 1], egg(w, h, 2.3, 24)[:, 0]] for x, w, h, dy in ((-.30, .02, .03, .02), (-.28, .07, .07, .01), (-.18, .105, .10, 0), (0, .10, .092, -.01), (.18, .10, .10, .01), (.27, .07, .08, .04), (.30, .02, .03, .05))]), 'horse', sharp=60)
neck = [np.c_[(lambda e: np.c_[cx + e[:, 1] * c_, cy + e[:, 1] * s_, e[:, 0]])(egg(w, h, 2.4, 22))] for cx, cy, w, h, c_, s_ in ((.18, .50, .065, .10, 1, .2), (.27, .60, .055, .085, .93, .36), (.33, .72, .045, .07, .85, .52), (.36, .80, .045, .068, .72, .7))]; t.add(loft(neck), 'horse', sharp=60)
head = [np.c_[np.full(20, 0.) + cx + egg(w, h, 2.4, 20)[:, 1] * .55, cy + egg(w, h, 2.4, 20)[:, 1] * .83, egg(w, h, 2.4, 20)[:, 0]] for cx, cy, w, h in ((.31, .85, .03, .045), (.35, .83, .046, .065), (.42, .785, .042, .055), (.50, .74, .034, .043), (.54, .715, .025, .03))]; t.add(loft(head), 'horse', sharp=60)
for s in (-1, 1): t.add(moved(lathe([(.014, 0), (.010, .035), (0, .055)], 8), (.325, .885, s * .025), (s * .25, 0, .15)), 'horse_dark'); t.add(lathe([(.007, .040), (.004, .0445), (0, .0455)], 10, (.40, .815, 0), 'z') if s > 0 else moved(lathe([(.007, .040), (.004, .0445), (0, .0455)], 10, (0, 0, 0), 'z'), (.40, .815, 0), (0, PI, 0)), 'ink_shiny')
t.add(tube([(.33, .74, -.13), (.33, .74, .13)], .013, 10), 'horse_dark')
for i in range(9): k = i / 8; t.add(moved(cushion(.035, .03, .018, (0, 0, 0), 2.4, 10, 4), (.20 + .10 * k, .60 + .29 * k, .012 * (-1) ** i), (.3 * (-1) ** i, 0, .9)), 'mane')
t.add(tube(curve([(-.29, .50, 0), (-.36, .50, .01), (-.41, .40, .0), (-.42, .27, .01)], 6), [.012 + .014 * math.sin(k / 18 * PI) for k in range(19)], 8), 'mane'); t.add(loft([level(egg(.13, .10, 2.6, 26), y, (-.03, 0)) for y in (.555, .585)]), 'heart_cloth', .008, 2, sharp=50)
# a seat on two ropes, from the hook: it hangs from y = 0
t = new('swing'); L = 2.62 - .46
for s in (-1, 1): t.add(tube([(s * .20, -.02, 0), (s * .20, -L / 3, 0), (s * .20, -2 * L / 3, 0), (s * .20, -L, 0)], .009, 8), 'rope', fine=.4); t.add(cushion(.017, .02, .017, (s * .20, -L - .035, 0), 2.2, 12, 5), 'rope')
t.add(box(-.25, .25, -L - .012, -L + .012, -.10, .10), 'toy_wood', .006, 3, fine=.12)
t = new('swing_hang'); t.add(box(-.32, .32, -.035, 0, -.06, .06), 'cell_steel', .004, 2)
for s in (-1, 1): t.add(tube([(s * .20 + .018 * math.cos(a), -.05 + .022 * math.sin(a), 0) for a in np.arange(14) / 14 * TAU], .005, 7, cap='loop'), 'gun_steel'); bolt(t, (s * .27, -.035, 0), .010, face=-1)
# low shelves with what there was to play with on them
t = new('toys')
for x in (-.75, 0, .75): t.add(box(x - .012, x + .012, 0, .82, 0, .32), 'toy_wood', .003, 1, fine=.25)
for y in (.05, .42, .80): t.add(box(-.76, .76, y, y + .022, 0, .33), 'toy_wood', .003, 1, fine=.25)
t.add(box(-.75, .75, .05, .82, 0, .008), 'toy_wood', fine=.3); C = ('toy_red', 'toy_yellow', 'toy_blue', 'toy_green')
for i, (x, y, a, s) in enumerate(((-.62, .442, .1, .045), (-.51, .442, .5, .045), (-.565, .532, .2, .045), (-.36, .442, 1.1, .045), (-.62, .822, .3, .045), (.60, .072, .4, .055), (.45, .072, .9, .055))): t.add(moved(box(-s, s, 0, 2 * s, -s, s), (x, y, .16 + .02 * math.sin(i * 3)), (0, a, 0)), C[i % 4], .005, 2)
for i in range(5): t.add(lathe([(.062 - .010 * i, .822 + .024 * i), (.066 - .010 * i, .834 + .024 * i), (.062 - .010 * i, .846 + .024 * i)], 24, (-.28, 0, .16)), C[i % 4], sharp=80)
t.add(lathe([(.008, .82), (.008, .96), (.016, .965), (0, .985)], 12, (-.28, 0, .16)), 'toy_wood')
for i, x in enumerate((.12, .165, .205, .25)): t.add(moved(box(-.018, .018, 0, .20 + .02 * (i % 2), -.09, .09), (x, .442, .14), (0, 0, -.12 if i == 3 else 0)), ('quilt_red', 'towel_b', 'toy_blue', 'quilt_edge')[i], .003, 2)
t.add(loft([[(x, y + .09, z + .16) for y, z in ((0, -.05), (.05, -.055), (.062, -.03), (.10, -.025), (.10, .025), (.062, .03), (.05, .055), (0, .05))] for x in (-.66, -.40)]), 'toy_red', .006, 2, sharp=35)
for x in (-.60, -.46):
    for z in (-.058, .058): t.add(moved(lathe([(0, -.008), (.026, -.008), (.026, .008), (0, .008)], 18, (0, 0, 0), 'z'), (x, .100, z + .16)), 'rubber', sharp=40)
t.add(lathe([(0 if abs(abs(a) - PI / 2) < 1e-6 else .085 * math.cos(a), .085 * math.sin(a)) for a in np.linspace(-PI / 2, PI / 2, 15)], 24, (.40, .905, .17)), 'toy_blue', sharp=80); t.add(moved(lathe([(.0862 * math.cos(a), .0862 * math.sin(a)) for a in np.linspace(-.25, .25, 5)], 24), (.40, .905, .17), (.5, 0, .3)), 'toy_yellow', one='out')
# a rug to sit on in a ring, five colours
t = new('ring_rug'); R = 1.25
for i in range(5): t.add(loft([[(r * math.cos(a), y, -r * math.sin(a)) for r, y in ((.36, .006), (R - .03, .008), (R, .001))] for a in np.linspace(i / 5 * TAU, (i + 1) / 5 * TAU, 15)], (False, False), False), ('towel_a', 'towel_b', 'towel_c', 'towel_d', 'towel_e')[i], sharp=60, fine=.2, one=(0, 1, 0))
t.add(lathe([(0, .009), (.36, .008)], 40), 'quilt_edge', one=(0, 1, 0), fine=.2)
# squares to hop along, painted, five of them numbered by nothing
t = new('hop')
for i, (x, z) in enumerate(((0, 0), (0, .42), (-.21, .84), (.21, .84), (0, 1.26))): t.add(loft([level(rect(.20, .20, .01, 2), .0012, (x, z)), level(rect(.178, .178, .01, 2), .0012, (x, z))], (False, False)), 'floor_mark', one=(0, 1, 0), fine=.15)
# what threw balls at them, for a game: a drum on a foot, a mouth, a hopper; .6 wide. Its mouth is at y = 1.12, and it throws towards +z
t = new('pitcher'); H = 1.12
t.add(loft([level(rect(.27, .24, .05, 5), y) for y in (0, .05)]), 'gun_paint', .008, 2, sharp=35); t.add(lathe([(.10, .05), (.07, .09), (.055, .16), (.055, .80), (.09, .86)], 26), 'machine_cream', sharp=50, fine=.25)
drum = [(0, -.22), (.17, -.22), (.215, -.19), (.225, -.15), (.225, .14), (.215, .18), (.18, .205), (.125, .215), (.120, .28), (.132, .29), (.132, .31), (.112, .31), (.106, .20), (0, .10)]; t.add(lathe(drum[:9], 40, (0, H, 0), 'z'), 'machine_red', sharp=40, fine=.12); t.add(lathe(drum[8:13], 40, (0, H, 0), 'z'), 'galvanised', sharp=40); t.add(lathe(drum[12:], 40, (0, H, 0), 'z'), 'throat', sharp=60)
t.add(lathe([(.227, -.05), (.229, -.045), (.229, .035), (.227, .04)], 40, (0, H, 0), 'z'), 'machine_cream', sharp=40)
t.add(lathe([(.06, H + .20), (.075, H + .24), (.17, H + .40), (.175, H + .405), (.170, H + .41), (.065, H + .245), (0, H + .235)], 34, (0, 0, -.04)), 'machine_cream', sharp=50)
for i, (x, y, z) in enumerate(((.0, .335, -.06), (-.07, .385, -.03), (.07, .39, -.05), (.0, .395, .03), (.01, .445, -.045))): t.add(lathe([(0 if abs(abs(a) - PI / 2) < 1e-6 else .056 * math.cos(a), .056 * math.sin(a)) for a in np.linspace(-PI / 2, PI / 2, 11)], 16, (x, H + y, z)), C[i % 4], sharp=80)
for s in (-1, 1): t.add(lathe([(.030, 0), (.030, .012), (.018, .018), (0, .018)] if s > 0 else [(.030, 0), (.030, -.012), (.018, -.018), (0, -.018)], 20, (s * .225, H, 0), 'x'), 'galvanised', sharp=40)
t.add(box(-.10, .10, .55, .74, .05, .075), 'gun_paint', .006, 2); t.add(lathe([(.030, .075), (.030, .085), (.024, .092), (0, .094)], 20, (0, .60, 0), 'z'), 'toy_red', sharp=50)
for i in range(3): t.add(lathe([(.020, .075), (.020, .080), (.015, .082)], 16, (-.06 + .06 * i, .69, 0), 'z'), 'brushed', sharp=40); t.add(lathe([(.014, .080), (.012, .089), (0, .093)], 14, (-.06 + .06 * i, .69, 0), 'z'), 'bulb_off', sharp=80)
t = new('pitcher_bulb'); t.add(lathe([(.0145, .080), (.0125, .0895), (0, .0936)], 14, (0, 0, 0), 'z'), 'bulb_on', sharp=80, one=(0, 0, 1))
t = new('soft_ball'); t.add(lathe([(0 if abs(abs(a) - PI / 2) < 1e-6 else .075 * math.cos(a), .075 * math.sin(a)) for a in np.linspace(-PI / 2, PI / 2, 15)], 22), 'float_red', sharp=80); t.add(tube([(.075 * math.cos(a), .012 * math.sin(3 * a), .075 * math.sin(a)) for a in np.arange(30) / 30 * TAU], .0022, 5, cap='loop'), 'quilt_edge')

# ---------------------------------------------------------------- where they washed. Two basins under one mirror, 1.5 long, their backs at z = 0; y = 0 is the floor
t = new('washing')
for s in (-1, 1):
    q = lambda k, y, s=s: level(rect(.25 * k + .12 * (k > 1), .17 * k + .06 * (k > 1), .08 * k, 6), y, (s * .39, -.25)); t.add(loft([q(1.0, .838), q(.96, .825), q(.90, .74), q(.70, .715), q(.10, .710)], (False, True)), 'glaze', sharp=70, one=(0, 1, 0)); t.add(lathe([(.022, .7125), (.024, .716), (.012, .717), (0, .714)], 18, (s * .39, 0, .25)), 'chrome')
top = lambda x0, x1, z0, z1: t.add(box(x0, x1, .80, .84, z0, z1), 'glaze', 0, fine=.14)
top(-.78, .78, 0, .08); top(-.78, .78, .42, .47); top(-.78, -.64, .08, .42); top(-.14, .14, .08, .42); top(.64, .78, .08, .42); t.add(box(-.78, .78, .66, .80, .455, .47), 'glaze', fine=.2); [t.add(box(x - .008, x + .008, .66, .80, 0, .47), 'glaze', fine=.2) for x in (-.772, .772)]; t.add(box(-.78, .78, .84, .98, 0, .022), 'glaze', .008, 3, fine=.2)
for x in (-.6, .6): t.add(tube(curve([(x, .02, .40), (x, .50, .40), (x, .66, .38)], 5), .016, 10), 'galvanised'); t.add(lathe([(.03, 0), (.03, .012), (.017, .02)], 14, (x, 0, .40)), 'galvanised', sharp=40)
for s in (-1, 1):
    t.add(tube(curve([(s * .39, .72, .25), (s * .39, .55, .25), (s * .39, .48, .20), (s * .39, .52, .12), (s * .39, .50, .05), (s * .39, .50, 0)], 5), .018, 10), 'chrome'); t.add(tube(curve([(s * .39, .90, .02), (s * .39, .93, .07), (s * .39, .935, .14), (s * .39, .915, .18)], 6), .011, 10), 'chrome')
    for d in (-.09, .09): t.add(lathe([(.016, .84), (.014, .875), (.010, .88)], 14, (s * .39 + d, 0, .055)), 'chrome'); [t.add(tube([(s * .39 + d - .028 * math.cos(a), .888, .055 - .028 * math.sin(a)), (s * .39 + d + .028 * math.cos(a), .888, .055 + .028 * math.sin(a))], .006, 8), 'chrome') for a in (.3, .3 + PI / 2)]
mould(t, .72, .34, [(.03, 0), (.03, .012), (.022, .017), (.004, .015), (0, .009)], 'brushed', (0, 1.5), fine=.25); t.add(sheet(lambda u, v: (-.72 + 1.44 * u, 1.16 + .68 * v, .008), 10, 5), 'mirror_steel', one=(0, 0, 1)); t.add(box(-.70, .70, 1.05, 1.062, 0, .11), 'dark_glass', .003, 1)
# a glass with four brushes in it, and beside it one that is still in its paper
t.add(lathe([(.030, 1.063), (.034, 1.15), (.032, 1.151), (.028, 1.068), (0, 1.068)], 22, (.08, 0, .06)), 'tumbler', sharp=60)
for i, k in enumerate(('toy_red', 'toy_green', 'heart_cloth', 'ink')): a = i * 1.6 + .4; b = A(.08, 1.07, .06); e = b + (.045 * math.cos(a), .165, .030 * math.sin(a)); t.add(tube([b + (e - b) * f for f in (0, .4, .8, 1)], [.004, .0035, .003, .0045], 7), k); t.add(moved(box(-.005, .005, 0, .024, 0, .010), e - (0, .012, 0), (0, a, 0)), 'white')
t.add(box(.20, .37, 1.062, 1.070, .04, .066), 'paper_sheet', .003, 2); t.add(box(-.22, -.14, 1.062, 1.085, .035, .085), 'soap', .010, 3)
# water comes from here: a tray, a rail with a curtain, a rose. Its corner is at (0, 0), and it goes to +x and -z... .95 each way
t = new('shower'); W = .95; t.add(loft([[(x, y, z) for x, z in ((a, -a), (W - a, -a), (W - a, a - W), (a, a - W))] for a, y in ((0, 0), (0, .10), (.045, .105), (.06, .06), (.44, .052))]), 'glaze', .004, 2, sharp=50, fine=.14)
t.add(lathe([(.035, .0535), (.037, .057), (0, .055)], 20, (W / 2, 0, -W / 2)), 'chrome'); t.add(tube(curve([(.02, .95, -W / 2), (.05, .95, -W / 2), (.05, 1.3, -W / 2), (.05, 2.0, -W / 2), (.10, 2.10, -W / 2), (.26, 2.10, -W / 2), (.33, 2.06, -W / 2)], 6), .011, 10), 'chrome', fine=.4); t.add(moved(lathe([(.012, .05), (.016, .03), (.075, .008), (.078, 0), (0, -.001)], 26), (.36, 2.0, -W / 2), (0, 0, -.35)), 'chrome', sharp=50)
for d in (-.10, .10): t.add(lathe([(.012, 0), (.012, .05), (.026, .055), (.026, .075), (0, .08)], 14, (0, 1.05, -W / 2 + d), 'x'), 'chrome', sharp=50)
rail = [(W, 2.02, -.0), (W, 2.02, -.80), (W - .05, 2.02, -W + .04), (W - .2, 2.02, -W), (0, 2.02, -W)]; t.add(tube(curve(rail, 5), .010, 10), 'chrome', fine=.4)
t.add(sheet(lambda u, v: (W + .035 * math.sin(u * 34 + v) * (.5 + .5 * v), 2.0 - 1.86 * v, -.03 - .40 * u), 40, 14), 'curtain_wet', sharp=80)
# and where one is alone: two partitions, a door that stands open
t = new('stall')
t.add(box(-.45, -.42, .12, 1.95, .0, 1.25), 'locker_paint', .003, 1, fine=.3); t.add(box(-.45, -.42, 0, .12, 1.15, 1.22), 'galvanised', .003, 1); t.add(box(-.45, .45, 1.95, 1.99, 1.20, 1.25), 'galvanised', .003, 1, fine=.3); t.add(box(-.45, -.35, .12, 1.95, 1.21, 1.24), 'locker_paint', .003, 1, fine=.3)
t.add(moved(box(0, .66, .15, 1.90, -.012, .012), (-.35, 0, 1.225), (0, -1.9, 0)), 'locker_paint', .003, 1, fine=.3)
# a place on the wall for each one's towel: five
t = new('towels'); t.add(tube([(-.80, 1.32, .06), (.80, 1.32, .06)], .010, 10), 'chrome', fine=.3)
for x in (-.78, 0, .78): t.add(tube([(x, 1.32, 0), (x, 1.32, .06)], .008, 8), 'chrome')
for i in range(5):
    x = -.62 + .31 * i; L = .52 - .06 * (i == 3) + .03 * math.sin(i * 5); hang = lambda u, v, i=i, x=x, L=L: (x + (u - .5) * .235 + .006 * math.sin(v * 5 + i), 1.332 - (abs(v - .42) - .0) * L * (1.75 if v > .42 else 1.0) - .012 * (1 - smooth(0, .04, abs(v - .42))), .06 + (.018 if v > .42 else -.018) * float(smooth(0, .03, abs(v - .42))) + .006 * math.sin(u * 13 + i) * abs(v - .42))
    t.add(sheet(hang, 14, 40), f'towel_{"abcde"[i]}', sharp=80)
    if i < 4: t.add(loft([front(rect(.035, .035, .008, 3), z, (x, 1.46)) for z in (0, .005)]), 'plate', .001, 1); stamp(t, SUITS[i], .024, .005, .0062, (x, 1.46))
    else: t.add(loft([front(rect(.035, .035, .008, 3), z, (x, 1.46)) for z in (0, .005)]), 'plate', .001, 1)

# ---------------------------------------------------------------- the garden: boards, plastic, and a lamp. Backs at -z, what is painted at +z
def cut(name, q, layers, high=1.05):
    t = new(name)
    for shape, z, st in layers: t.add(loft([front(np.array(shape), z - .010), front(np.array(shape), z)]), 'ply_back', sharp=30, fine=.3); t.add(loft([front(np.array(shape), z + .0006), front(np.array(shape), z + .001)]), st, sharp=30, fine=.3)
    for x in q:
        t.add(moved(box(-.018, .018, 0, high, -.012, .012), (x, 0, -.38), (math.atan2(.37, high), 0, 0)), 'ply_back', .002, 1); t.add(box(x - .02, x + .02, 0, .03, -.42, -.01), 'ply_back', .002, 1); t.add(moved(cushion(.13, .05, .08, (0, 0, 0), 3, 18, 5), (x, .07, -.33), (0, .2 * x, 0)), 'rope', sharp=80)
    return t
cloud = lambda cx, cy, r, n, k: np.array([(cx + (r + .07 * r * math.sin(n * a) + .04 * r * math.sin((2 * n + 1) * a + k)) * math.cos(a) * 1.0, cy + (r + .07 * r * math.sin(n * a) + .04 * r * math.sin((2 * n + 1) * a + k)) * math.sin(a) * .92) for a in np.arange(72) / 72 * TAU])
trunk = [(-.09, 0), (.10, 0), (.07, .5), (.075, 1.15), (.30, 1.45), (.26, 1.5), (.05, 1.32), (-.03, 1.5), (-.22, 1.62), (-.24, 1.56), (-.07, 1.2), (-.065, .5)]
cut('ply_tree', (-.05, .06), [(trunk, 0, 'ply_trunk'), (cloud(0, 1.85, .62, 9, 1), .014, 'ply_leaf'), (cloud(-.22, 2.02, .28, 7, 2), .026, 'ply_leaf_dark'), (cloud(.26, 1.68, .24, 7, 4), .026, 'ply_leaf_dark')])
cut('ply_bush', (-.3, .3), [(np.array([(-.62, 0), (.62, 0)] + [(.62 * math.cos(a) + .03 * math.sin(a * 11), .42 * math.sin(a) ** .8 + .035 * math.sin(a * 13)) for a in np.linspace(.12, PI - .12, 40)]), 0, 'ply_leaf_dark'), (np.array([(-.40, 0), (.30, 0)] + [(-.05 + .35 * math.cos(a), .27 * math.sin(a) + .02 * math.sin(a * 11)) for a in np.linspace(.12, PI - .12, 30)]), .014, 'ply_leaf')], .34)
t = new('pickets')
for i in range(9): x = -.96 + .24 * i; h = .62 + .012 * math.sin(i * 7); t.add(moved(loft([front(np.array([(-.042, 0), (.042, 0), (.042, h - .06), (0, h), (-.042, h - .06)]), z) for z in (0, .014)]), (x, 0, 0), (0, 0, .03 * math.sin(i * 5))), 'ply_white', .002, 1, sharp=30, fine=.3)
for y in (.16, .44): t.add(box(-1.06, 1.06, y, y + .06, -.018, 0), 'ply_white', .002, 1, fine=.3)
t = new('plastic_flowers'); rows = [(rnd(i) * .7 - .35, rnd(i + 40) * .3 - .15, .16 + .12 * rnd(i + 80), i) for i in range(16)]; t.add(cushion(.40, .025, .17, (0, .012, 0), 2.6, 26, 5), 'grass_felt', sharp=80)
for x, z, h, i in rows:
    t.add(tube([(x, .02, z), (x + .01, h, z)], .0026, 5), 'plastic_leaf'); [t.add(moved(sheet(lambda u, v: ((v - .5) * .022 * math.sin(PI * min(1, u + .05)), .06 * u, .02 * u * u), 3, 2), (x, .03 + .03 * k, z), (0, k * 2.4 + i, 0)), 'plastic_leaf', sharp=80) for k in range(2)]
    for k in range(5): a = k / 5 * TAU; t.add(moved(moved(cushion(.014, .0035, .010, (.017, 0, 0), 2.2, 9, 3), (0, 0, 0), (0, a, 0)), (x + .01, h, z), (.7, 0, .1)), ('plastic_red', 'plastic_yellow', 'plastic_white')[i % 3])
    t.add(moved(cushion(.008, .006, .008, (0, 0, 0), 2, 9, 3), (x + .01, h + .003, z + .002)), 'plastic_yellow' if i % 3 != 1 else 'toy_wood')
# the sun: a lamp behind a pane as round as it is, in a hood, on a bracket. Its back at z = 0, it shines to +z
t = new('sham_sun'); t.add(lathe([(.10, .0), (.16, .02), (.36, .09), (.40, .12), (.40, .17), (.385, .18), (.375, .165)], 48, (0, 0, 0), 'z'), 'machine_cream', sharp=45, fine=.15); t.add(lathe([(.376, .160), (.25, .185), (.12, .197), (0, .20)], 48, (0, 0, 0), 'z'), 'sun_face', sharp=80, one=(0, 0, 1))
for i in range(12): a = i / 12 * TAU; t.add(moved(loft([front(np.array([(-.045, 0), (.045, 0), (0, .17)]), z) for z in (.10, .106)]), (.42 * math.cos(a), .42 * math.sin(a), 0), (0, 0, a - PI / 2)), 'toy_yellow', .001, 1, sharp=30)
t.add(tube(curve([(0, .30, .06), (0, .55, .04), (0, .80, .02)], 4), .014, 8), 'gun_paint'); t.add(tube(curve([(.1, .30, .05), (.16, .5, .04), (.12, .80, .02)], 5), .008, 7), 'ink_dull')

NAMES = own + ['lavatory', 'roll']
if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        for n in sys.argv[2:] or NAMES: picture(n, f'{sys.argv[1]}/{n}.jpg', view=(.5, .45, 1), res=360, samples=8, stuffs=S)
    else: save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'home.bin.gz'), {k: v for k, v in S.items() if any(m == k for n in NAMES for *_, m in Thing.all[n].parts)}, [Thing.all[n] for n in NAMES])
