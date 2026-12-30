"""What is under the cellar, for tools/models/lab.ts: stairs, a room with a window, and four cells. Run: python tools/blender/lab.py"""
import math, os
from kit import *
from school_walls import mould, holed, screw, quad, class_leaf, lining
from stuffs import STUFFS

PI = math.pi
rnd = lambda n: abs(math.sin(n * 127.1 + 11.7) * 43758.5453) % 1
OWN = {
    'lab_paint': dict(color='#a9b6b0', pattern=45, gloss=.4), 'lab_dark': dict(color='#59645f', pattern=45, gloss=.35), 'cell_steel': dict(color='#8d9896', pattern=18, gloss=.6), 'galvanised': dict(color='#9aa3a4', pattern=18, gloss=.35),
    'rust': dict(color='#7a4a2f', gloss=.1, pattern=9), 'ticking': dict(color='#d9d6cb', pattern=17), 'linen': dict(color='#f1efe8', pattern=17), 'gown': dict(color='#e9ecea', pattern=17), 'strap_hide': dict(color='#6b4a30', gloss=.4, pattern=24),
    'gun_paint': dict(color='#3b4442', pattern=45, gloss=.5), 'gun_steel': dict(color='#aeb5b6', pattern=18, gloss=.85), 'eye_red': dict(color='#ff5a3c', lampGlow=.9), 'warning': dict(color='#c9a02c', gloss=.5), 'dial': dict(color='#e8e2cf', gloss=.4, lampGlow=.12), 'needle': dict(color='#b52a1e'),
    'suit_red': dict(color='#a32a22', gloss=.6), 'suit_black': dict(color='#17181b', gloss=.6), 'plate': dict(color='#d8dad3', gloss=.7), 'crystal': dict(color='#b3122a', gloss=1., pattern=27), 'crystal_deep': dict(color='#5e0716', gloss=1., pattern=27), 'root': dict(color='#4d3d2c', gloss=.05), 'clover': dict(color='#3f6b2e', gloss=.15), 'clover_dry': dict(color='#7c7a3a', gloss=.05),
    'print': dict(color='#262523'), 'worn_white': dict(color='#b9bab2', pattern=9), 'worn_red': dict(color='#8c2f27', pattern=9), 'worn_black': dict(color='#1d1e20', pattern=9), 'copper': dict(color='#b8713f', pattern=18, gloss=.7), 'ripple': dict(color='#9b9a92', pattern=10),
    'red_lamp': dict(color='#ff4a3a', lampGlow=1.), 'cell_lamp': dict(color='#eef6ff', lampGlow=1.), 'dead_tube': dict(color='#aab1ae', gloss=.8), 'reel': dict(color='#1f2022', gloss=.7), 'tape': dict(color='#4a2d1c', gloss=.8), 'folder': dict(color='#b79a63', gloss=.1), 'ball_steel': dict(color='#c9ced2', pattern=18, gloss=1.),
}
S = {**STUFFS, **OWN}


# ---------------------------------------------------------------- the four signs
def suit(kind, r=1., n=64):
    """The outline of one, `r` high from its middle, counter-clockwise."""
    if kind == 'diamonds': return np.array([(.76 * r * np.sign(math.cos(a)) * abs(math.cos(a)) ** 2.24, r * np.sign(math.sin(a)) * abs(math.sin(a)) ** 2.24) for a in np.arange(n) / n * TAU])
    heart = lambda t: (16 * math.sin(t) ** 3 / 17, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17 + .12)
    if kind == 'hearts': return np.array([heart(-t) for t in np.arange(n) / n * TAU]) * r
    if kind == 'spades':
        body = [(-x * .92, -y * .82 + .24) for x, y in (heart(t) for t in np.linspace(.18, TAU - .18, n))]
        body = body if body[0][0] > body[-1][0] else body[::-1]
        return np.array([(-.36, -.98), (.36, -.98), (.17, -.84), (.08, -.60)] + body + [(-.08, -.60), (-.17, -.84)]) * r
    out = []; discs = [(0, .46, .46), (-.47, -.20, .46), (.47, -.20, .46), (0, .05, .3)]
    for a in np.linspace(-PI / 2 + .24, 1.5 * PI - .24, n):
        d = A(math.cos(a), math.sin(a)); best = 0
        for x, y, k in discs:
            c = A(x, y); b = c @ d; q = b * b - c @ c + k * k
            if q > 0: best = max(best, b + math.sqrt(q))
        out.append(tuple(d * best))
    return np.array([(-.36, -.98), (.36, -.98), (.17, -.84), (.09, -.60)] + out + [(-.09, -.60), (-.17, -.84)]) * r
SUITS = ('diamonds', 'clubs', 'hearts', 'spades')
ink = lambda k: 'suit_red' if k in ('diamonds', 'hearts') else 'suit_black'
def stamp(t, k, r, z0, z1, at, st=None): t.add(loft([front(suit(k, r), z, at) for z in (z0, z1)]), st or ink(k), sharp=30)

for k in SUITS:
    # over each cell: an enamel plate on two brackets
    t = Thing(f'sign_{k}'); t.add(loft([front(rect(.27, .27, .03, 4), z) for z in (.03, .042)]), 'plate', .003, 2, sharp=35); stamp(t, k, .185, .040, .0455, (0, 0))
    for x in (-.2, .2):
        for y in (-.2, .2): t.add(lathe([(.011, 0), (.011, .03)], 8, (x, y, 0), 'z'), 'galvanised'); screw(t, x, y, .042, .009)
    # one of four lamps over the way out: only the light of it, behind the shape cut out of the box
    t = Thing(f'lamp_{k}'); t.add(loft([front(suit(k, .085), z) for z in (.100, .106)]), 'red_lamp', sharp=30)
t = Thing('lamps'); t.add(loft([front(rect(.62, .15, .02, 3), z) for z in (0, .10)]), 'gun_paint', .006, 2, fine=.3)
for i in range(4): mould(t, .105, .105, [(.012, .100), (.012, .112), (0, .112), (0, .1005)], 'galvanised', (-.45 + .3 * i, 0)); t.add(loft([front(suit(SUITS[i], .085), z, (-.45 + .3 * i, 0)) for z in (.098, .1015)]), 'dark_glass', sharp=30)

# ---------------------------------------------------------------- doors
class_leaf('leaf_watch', .488, 2.08, 'lab_paint', -1); class_leaf('leaf_hall', .588, 2.18, 'lab_paint', -1)
for n, w, h in (('lining_watch', .5, 2.1), ('lining_hall', .6, 2.2)): lining(Thing(n), w, h, -.115, .115, 'lab_dark')
t = Thing('lining_out'); lining(t, .8, 2.25, -.125, .125, 'gun_paint', .14)
for s in (-1, 1):
    for i in range(6):
        for f, z in ((1, .125), (-1, -.125)): t.add(moved(lathe([(.018, 0), (.018, .006), (.010, .014), (0, .015)], 6, (0, 0, 0), 'z'), (s * .87, .2 + i * .38, z), (0, 0 if f > 0 else PI, 0)), 'galvanised', sharp=30)
def heavy(name, s):
    """One half of the way out, from its hinge at x = 0 towards `s`: plate, ribs across it, and a bar that goes down into the floor."""
    t = Thing(name); o = lambda a, b: (min(s * a, s * b), max(s * a, s * b)); W = .796
    t.add(box(*o(.004, W), .012, 2.238, -.03, .03), 'lab_dark', .004, 2, fine=.25)
    for f in (1, -1):
        for y in (.16, .74, 1.42, 2.02): t.add(box(*o(.03, W - .03), y, y + .075, *sorted((f * .029, f * .052))), 'gun_paint', .006, 2, fine=.3)
        for x in (.05, .70): t.add(box(*o(x, x + .05), .05, 2.2, *sorted((f * .029, f * .044))), 'gun_paint', .004, 2, fine=.3)
        for i in range(9): t.add(box(*sorted((s * (.13 + .062 * i), s * (.165 + .062 * i))), .90, 1.28, *sorted((f * .0295, f * .034))), 'warning' if i % 2 else 'gun_paint', 0, fine=.3)
        t.add(tube([(s * .66, .30, f * .066), (s * .66, 1.95, f * .066)], .012, 10), 'gun_steel', fine=.3)
        for y in (.42, 1.05, 1.80): t.add(box(*o(.635, .685), y, y + .05, *sorted((f * .029, f * .082))), 'galvanised', .004, 1)
        t.add(tube(curve([(s * .66, 1.32, f * .066), (s * .64, 1.32, f * .11), (s * .58, 1.32, f * .125), (s * .50, 1.32, f * .125)], 4), .013, 10), 'gun_steel', sharp=60)
heavy('out_a', 1); heavy('out_b', -1)

# ---------------------------------------------------------------- what holds the glass: 3.1 wide, 2.7 high; its door from .48 to 1.5 to one side
W, H = 1.55, 2.7
t = Thing('front')
for x0, x1, y0, y1 in ((-W, -W + .06, 0, H), (W - .05, W, 0, H), (-W, W, H - .09, H), (.42, .48, 0, H - .09), (-W, .48, 0, .07)): t.add(box(x0, x1, y0, y1, -.05, .05), 'cell_steel', .005, 2, fine=.25)
t.add(box(-W, W, -.004, .006, -.07, .07), 'galvanised', .002, 1, fine=.3); t.add(box(-.62, W, H - .14, H - .085, .052, .105), 'gun_paint', .004, 2, fine=.3)
for x in (-1.4, -.5, .3, 1.0, 1.45):
    for z, f in ((.05, 1), (-.05, -1)): screw(t, x, H - .045, z if f > 0 else z - .004, .008)
# the door in it, its left edge at x = 0: glass in a thin frame that slides along behind the rest
t = Thing('slide'); w, h = 1.06, 2.60
for x0, x1, y0, y1 in ((0, .035, .01, h), (w - .035, w, .01, h), (0, w, h - .035, h), (0, w, .01, .075)): t.add(box(x0, x1, y0, y1, -.014, .014), 'cell_steel', .003, 2, fine=.3)
for f in (1, -1): t.add(tube(curve([(.075, .90, 0), (.075, .90, f * .045), (.075, .93, f * .055), (.075, 1.22, f * .055), (.075, 1.25, f * .045), (.075, 1.25, 0)], 3), .009, 10, up=(1, 0, 0)), 'gun_steel', sharp=60)
for x in (.2, w - .2): t.add(box(x - .05, x + .05, h - .01, h + .05, -.008, .008), 'galvanised', .003, 1); t.add(lathe([(0, -.012), (.03, -.012), (.03, .012), (0, .012)], 16, (x, h + .045, .0), 'z'), 'gun_paint', sharp=40)
# the ring the machine looks in by
t = Thing('port'); t.add(lathe([(.125, -.03), (.175, -.03), (.180, -.022), (.180, .022), (.175, .03), (.125, .03), (.118, 0), (.125, -.03)], 32, (0, 0, 0), 'z'), 'gun_steel', sharp=40)
for i in range(8): a = i / 8 * TAU; screw(t, .152 * math.cos(a), .152 * math.sin(a), .03, .009); screw(t, .152 * math.cos(a), .152 * math.sin(a), -.034, .009)

# ---------------------------------------------------------------- the machine. It stands in the hall and looks in: the origin is where it turns, in the port, 1.32 above the floor; the hall is towards +z
for name in ('gun_stand', 'gun_stand_bare'):
    t = Thing(name); y = -1.32
    for a in (0, TAU / 3, 2 * TAU / 3):
        c, s = math.sin(a + .5), math.cos(a + .5); t.add(tube([(c * .05, y + .34, .62 + s * .05), (c * .40, y + .03, .62 + s * .40)], .020, 10), 'gun_paint'); t.add(lathe([(0, 0), (.045, 0), (.045, .02), (.02, .034), (0, .034)], 14, (c * .41, y, .62 + s * .41)), 'rubber', sharp=40)
    t.add(lathe([(.034, y + .22), (.055, y + .24), (.055, y + .48), (.040, y + .50), (.040, y + 1.02), (.066, y + 1.03), (.066, y + 1.10), (.03, y + 1.11)], 20, (0, 0, .62)), 'gun_paint', sharp=40)
    if name == 'gun_stand': t.add(tube(curve([(.05, y + .55, .62), (.16, y + .45, .66), (.22, y + .12, .80), (.34, y + .015, 1.20), (.30, y + .015, 2.2), (.05, y + .015, 3.4), (0, y + .015, 5.1)], 8), .013, 7), 'ink_dull', fine=.4)
t = Thing('gun')
t.add(lathe([(0, .30), (.055, .30), (.060, .29), (.060, .10), (.050, .09), (.050, .02), (.058, .01), (.058, -.075), (.050, -.085), (.043, -.085), (.041, .02), (0, .03)][::-1], 24, (0, 0, 0), 'z'), 'gun_steel', sharp=35)
t.add(lathe([(.111, -.040), (.112, 0), (.103, .045), (.080, .080), (.05, .100)], 28, (0, 0, 0), 'z'), 'gun_paint', sharp=60)
t.add(box(-.115, .115, -.12, .115, .28, .92), 'gun_paint', .02, 3, fine=.25); t.add(box(-.119, .119, -.02, .01, .33, .88), 'warning', .002, 1, fine=.3)
for i in range(7): t.add(box(-.121, .121, .035, .075, .42 + .055 * i, .445 + .055 * i), 'ink', .002, 1)
t.add(lathe([(.03, .115), (.05, .13), (.13, .24), (.135, .245), (.135, .265), (.125, .265), (.12, .25), (.045, .135), (0, .13)], 24, (0, 0, .62)), 'galvanised', sharp=35)
for x, yy, z in ((.04, .19, .60), (-.05, .195, .64), (0, .235, .57), (.01, .24, .68), (-.055, .24, .58), (.065, .245, .65)): t.add(lathe([(0, -.045), (.026, -.037), (.045, 0), (.026, .037), (0, .045)], 12, (x, yy, z)), 'ball_steel', sharp=80)
t.add(tube(curve([(.115, .05, .5), (.17, .06, .5), (.18, .02, .3), (.13, -.02, .14), (.07, -.02, .12)], 4), .011, 8), 'ink_dull')
t.add(lathe([(.030, 0), (.034, .012), (.034, .05), (.0, .05)], 18, (0, .155, .30), 'z'), 'gun_paint', sharp=40); t.add(lathe([(.027, 0), (0, -.006)], 18, (0, .155, .302), 'z'), 'eye_red', one=(0, 0, -1))
t = Thing('ball_steel'); t.add(lathe([(.055 * math.sin(a), -.055 * math.cos(a)) for a in np.linspace(0, PI, 11)], 18), 'ball_steel', sharp=180)

# ---------------------------------------------------------------- a cell
def bunk(name, made_up):
    t = Thing(name)
    for x in (-.96, .96):
        t.add(tube(curve([(x, .02, -.36), (x, .60, -.36), (x, .68, -.30), (x, .68, .30), (x, .60, .36), (x, .02, .36)], 4), .019, 10, up=(1, 0, 0)), 'cell_steel', sharp=60)
        for z in (-.18, 0, .18): t.add(tube([(x, .33, z), (x, .67, z)], .008, 8), 'cell_steel')
        for z in (-.36, .36): t.add(box(x - .05, x + .05, 0, .012, z - .05, z + .05), 'galvanised', .003, 1)
    for z in (-.36, .36): t.add(box(-.96, .96, .30, .345, z - .014, z + .014), 'cell_steel', .003, 1, fine=.3)
    for i in range(12): x = -.88 + .16 * i; t.add(box(x - .022, x + .022, .318, .326, -.35, .35), 'galvanised', fine=.3)
    if made_up:
        t.add(cushion(.93, .065, .345, (0, .395, 0), 6, 44, 7), 'ticking', sharp=80); t.add(cushion(.21, .055, .29, (-.68, .51, 0), 3.2, 36, 8, .02), 'linen', sharp=80)
        # a sheet drawn tight and turned down once
        t.add(sheet(lambda u, v: (-.34 + u * 1.28, .472 + .006 * math.sin(v * PI) - .16 * smooth(.86, 1, abs(v * 2 - 1)) ** 1.5 + .0015 * math.sin(u * 40 + v * 9), (v * 2 - 1) * (.35 + .012 * smooth(.8, 1, abs(v * 2 - 1)))), 26, 22, .006), 'linen', sharp=70)
        t.add(box(-.40, -.20, .478, .492, -.352, .352), 'linen', .006, 3, fine=.15)
    return t
bunk('bunk', True); t = bunk('bunk_bare', False); t.add(moved(cushion(.90, .06, .33, (0, 0, 0), 6, 40, 7, .03), (.06, .42, .10), (.10, .22, -.04)), 'ticking', sharp=80)
# taken off and left on the floor: a gown, and what went round the wrists, cut through
t = Thing('gown')
def dropped(u, v):
    a, b = u * 2 - 1, v * 2 - 1; r = 1 + .16 * math.sin(3 * math.atan2(b, a) + 1) + .09 * math.sin(7 * math.atan2(b, a)); d = max(abs(a), abs(b))
    fold = .5 + .5 * math.sin(a * 9 + 2.2 * math.sin(b * 4 + 1)) * math.cos(b * 6 + 1.6 * math.sin(a * 5))
    return (a * .40 * r + .03 * math.sin(b * 8), .006 + (.085 * fold + .03) * (1 - d ** 3), b * .30 * r + .03 * math.sin(a * 7))
t.add(sheet(lambda u, v: dropped(1 - u, v), 34, 30, .004), 'gown', sharp=80); t.add(sheet(lambda u, v: (lambda p: (.42 + .30 * u, .008 + .03 * math.sin(u * PI) * (.6 + .4 * math.sin(v * 9)), -.05 + (v - .5) * (.20 - .05 * u) + .06 * u))(0), 12, 8, .004), 'gown', sharp=80)
t = Thing('cuffs')
for s in (-1, 1):
    a = [(s * .16 + .038 * math.cos(q), .009, .034 * math.sin(q) + s * .03) for q in np.linspace(.5 + s, TAU - .4 + s, 18)]; t.add(tube(a, .0085, 8, 1.4), 'gun_steel', sharp=70)
    for i in range(2): t.add(tube([(s * (.105 - .024 * i) + .014 * math.cos(q), .006 + (.004 if i % 2 else 0), .02 * s + .01 * i + .008 * math.sin(q)) for q in np.arange(10) / 10 * TAU], .0025, 6, cap='loop'), 'gun_steel')
# where a wall has been gone through as if it were nothing: one stroke each, thin at both ends. Origin at the foot of the wall
def strokes(name, all_):
    t = Thing(name)
    for x, y, l, a in all_:
        n = 14; w = .008 + .007 * l; line = [(q * l / 2, w * (1 - q * q)) for q in np.linspace(-1, 1, n)] + [(q * l / 2, -w * .6 * (1 - q * q)) for q in np.linspace(1, -1, n)[1:-1]]; c, s = math.cos(a), math.sin(a)
        out = np.array([(x + u * c - v * s, y + u * s + v * c) for u, v in line]); mid = out.mean(0)
        t.add(loft([front(mid + (out - mid) * (1.0, 1.0), .0015), front(out, .003)]), 'ink', sharp=30)
strokes('cuts_a', ((.1, 1.3, 1.5, .95), (.42, 1.05, 1.1, 1.0), (-.35, 1.62, .8, .9), (.75, 1.75, 1.3, -.72), (-.7, .85, .5, 1.1))); strokes('cuts_b', ((0, 2.1, 1.5, 1.25), (.32, 2.25, 1.2, 1.32), (-.35, 1.9, .8, 1.2)))
t = Thing('drain'); t.add(lathe([(0, .002), (.10, .002), (.105, .005), (.125, .005), (.130, 0)][::-1], 28), 'galvanised', sharp=40)
for i in range(5): x = -.064 + .032 * i; l = math.sqrt(.09 ** 2 - x * x); t.add(box(x - .006, x + .006, .0021, .0032, -l, l), 'ink')
t = Thing('cell_light'); t.add(loft([level(rect(.42, .17, .02, 3), y) for y in (0, -.05)]), 'plate', .004, 2, fine=.25); t.add(loft([level(rect(.38, .13, .02, 3), y) for y in (-.0505, -.058)]), 'cell_lamp', .003, 1, fine=.2)
t = Thing('heart_light'); t.add(lathe([(.10, 0), (.10, -.03), (.085, -.045), (.085, -.05)], 20), 'galvanised', sharp=40, one='out'); t.add(lathe([(0, -.16), (.045, -.15), (.072, -.115), (.078, -.075), (.075, -.045)], 20), 'red_lamp', sharp=80)
for i in range(6): a = i / 6 * TAU; t.add(tube(curve([(.092 * math.cos(a), -.04, .092 * math.sin(a)), (.095 * math.cos(a), -.10, .095 * math.sin(a)), (.06 * math.cos(a), -.165, .06 * math.sin(a)), (0, -.180, 0)], 3), .004, 6), 'galvanised')
# what held somebody down, by the last hole of every strap, and what is left of them
t = Thing('straps')
for i, x in enumerate((-.6, -.2, .22, .62)):
    for s in (-1, 1):
        l = .30 + .22 * rnd(i * 2 + s); q = rnd(i * 5 + s) - .5
        t.add(sheet(lambda u, v, s=s, l=l, q=q, x=x: (x + (u - .5) * .055 + q * .22 * max(0, v - .4), .34 - .33 * min(1, v * l / .33) ** 1.2 + .004, s * (.372 + .03 * math.sin(min(1, v * 1.6) * PI) + max(0, v * l - .30) * .9)), 2, 10, .004), 'strap_hide', sharp=60)
    t.add(box(x - .036, x + .036, .20, .245, .378, .386), 'galvanised', .003, 1)

# ---------------------------------------------------------------- the room before the cells
t = Thing('console'); w = 1.32
side = [(0, -.34), (0, .30), (.70, .30), (.74, .26), (.90, -.16), (.90, -.34)]
t.add(loft([[(x, yy, z) for yy, z in side] for x in (-w, w)]), 'lab_paint', .008, 2, sharp=25, fine=.25); t.add(box(-w - .01, w + .01, 0, .07, -.33, .27), 'ink_dull', .003, 1, fine=.3)
slope = lambda x, v, up=0: (x, .752 + v * .148 + up * .93, .262 - v * .40 + up * .36)
def on(shape, x, v): return moved(shape, slope(x, v), (-1.2, 0, 0))
for i, k in enumerate(SUITS):
    x = -.96 + .64 * i
    t.add(on(loft([front(rect(.27, .175, .012, 3), z) for z in (0, .008)]), x, .5), 'lab_dark', .002, 1)
    for d in (-.13, .13):
        t.add(on(lathe([(.082, .006), (.088, .010), (.088, .022), (.080, .026), (.076, .018)], 28, (d, .055, 0), 'z'), x, .5), 'gun_paint', sharp=40); t.add(on(lathe([(.077, .012), (0, .012)], 28, (d, .055, 0), 'z'), x, .5), 'dial', one=(0, 1, .4))
        for a in np.linspace(-2.1, 2.1, 9): t.add(on(moved(box(-.0015, .0015, .055, .069, .0122, .0130), (d, .055, 0), (0, 0, a)), x, .5), 'ink')
        # all of them have gone round as far as they go
        a = -2.1; t.add(on(moved(box(-.0025, .0025, -.012, .060, .0135, .0150), (d, .055, 0), (0, 0, a)), x, .5), 'needle')
    for j in range(5): t.add(on(lathe([(.013, .008), (.013, .012), (.006, .014), (.005, .034), (.007, .036), (0, .038)], 10, (-.18 + .06 * j, -.095, 0), 'z'), x, .5), 'gun_steel', sharp=50)
    t.add(on(loft([front(suit(k, .040), z, (.19, -.095)) for z in (.008, .0105)]), x, .5), 'suit_red' if ink(k) == 'suit_red' else 'plate', sharp=30)
t = Thing('reels'); t.add(box(-.30, .30, 0, .44, -.14, .10), 'lab_dark', .012, 3, fine=.2); t.add(box(-.285, .285, .015, .425, .10, .108), 'brushed', .002, 1, fine=.2)
for s in (-1, 1):
    t.add(lathe([(0, .108), (.118, .108), (.120, .112), (.120, .117), (0, .117)], 30, (s * .14, .28, 0), 'z'), 'reel', sharp=40); t.add(lathe([(.075 if s < 0 else .045, .118), (.075 if s < 0 else .045, .128), (.02, .128)], 30, (s * .14, .28, 0), 'z'), 'tape', sharp=40)
    for i in range(3): t.add(moved(box(-.012, .012, .02, .114, .128, .132), (s * .14, .28, 0), (0, 0, i * TAU / 3 + s)), 'gun_steel', .002, 1)
    t.add(lathe([(.018, .117), (.018, .140), (0, .142)], 14, (s * .14, .28, 0), 'z'), 'gun_steel', sharp=50)
t.add(box(-.06, .06, .09, .145, .106, .135), 'ink_shiny', .005, 2)
for i in range(6): t.add(box(-.20 + .07 * i, -.16 + .07 * i, .035, .058, .106, .118), 'ivory' if i != 4 else 'pin_red', .003, 1)
def drawers(name, labels, out):
    """Four of them, one over the other. `labels`: what is on each card, or nothing; `out`: which stand open."""
    t = Thing(name); t.add(box(-.24, .24, 0, 1.32, -.31, .30), 'lab_paint', .006, 2, fine=.3)
    for i, k in enumerate(labels):
        y0 = 1.005 - .315 * i; pull = .24 if i in out else 0
        t.add(box(-.222, .222, y0, y0 + .298, .29, .318 + pull), 'lab_paint', .004, 2, fine=.25) if not pull else [t.add(box(-.222, .222, y0, y0 + .298, .30 + pull, .318 + pull), 'lab_paint', .004, 2, fine=.25), t.add(box(-.21, .21, y0 + .01, y0 + .02, .29, .31 + pull), 'lab_dark'), t.add(box(-.21, -.205, y0 + .01, y0 + .24, .29, .31 + pull), 'lab_dark'), t.add(box(.205, .21, y0 + .01, y0 + .24, .29, .31 + pull), 'lab_dark')]
        mould(t, .055, .035, [(.006, .318 + pull), (.006, .324 + pull), (0, .324 + pull), (0, .319 + pull)], 'brushed', (0, y0 + .20)); t.add(box(-.055, .055, y0 + .165, y0 + .235, .318 + pull, .320 + pull), 'card')
        if k: stamp(t, k, .024, .3195 + pull, .3212 + pull, (0, y0 + .20))
        t.add(tube(curve([(-.06, y0 + .10, .318 + pull), (-.06, y0 + .10, .342 + pull), (-.045, y0 + .10, .35 + pull), (.045, y0 + .10, .35 + pull), (.06, y0 + .10, .342 + pull), (.06, y0 + .10, .318 + pull)], 3), .006, 8), 'brushed')
drawers('drawers', SUITS, (0,)); drawers('drawers_shut', SUITS, ()); drawers('drawers_heart', ('hearts',) * 4, (1, 3)); drawers('drawers_blank', (None,) * 4, (2,))
t = Thing('folders')
for i in range(5): t.add(moved(box(-.155, .155, 0, .012 + .006 * rnd(i), -.11, .11), (.012 * math.sin(i * 4), .019 * i, .01 * math.sin(i * 7)), (0, .18 * math.sin(i * 3.1), 0)), 'folder', .002, 1)
t = Thing('sheet_table'); t.add(sheet(lambda u, v: (u * .21 - .105, .0012 + .0012 * math.sin(u * 4), .148 - v * .296), 4, 6), 'paper_sheet', one=(0, 1, 0))
t = Thing('stool'); t.add(lathe([(0, .50), (.165, .50), (.172, .512), (.172, .535), (.160, .548), (0, .552)], 26), 'ink_dull', sharp=50); t.add(tube([(0, .14, 0), (0, .50, 0)], .020, 12), 'gun_steel')
for i in range(5):
    a = i / 5 * TAU + .3; t.add(tube([(0, .15, 0), (.25 * math.cos(a), .075, .25 * math.sin(a))], [.022, .014], 8), 'cell_steel'); t.add(lathe([(0, -.03), (.022, -.022), (.03, 0), (.022, .022), (0, .03)], 10, (.25 * math.cos(a), .03, .25 * math.sin(a))), 'rubber', sharp=80)

# ---------------------------------------------------------------- the hall
t = Thing('gurney')
for s in (-1, 1):
    t.add(tube([(-.95, .72, s * .30), (.95, .72, s * .30)], .017, 10), 'cell_steel', fine=.3); t.add(tube([(-.70, .16, s * .27), (.70, .16, s * .27)], .014, 8), 'cell_steel', fine=.3)
    for x in (-.70, .70): t.add(tube([(x, .72, s * .30), (x, .11, s * .27)], .015, 8), 'cell_steel'); t.add(lathe([(0, -.014), (.05, -.014), (.056, -.006), (.056, .006), (.05, .014), (0, .014)], 18, (x + .02, .056, s * .27), 'z'), 'rubber', sharp=40)
    t.add(tube(curve([(-.5, .72, s * .32), (-.5, .90, s * .335), (-.45, .95, s * .335), (.45, .95, s * .335), (.5, .90, s * .335), (.5, .72, s * .32)], 3), .011, 8), 'cell_steel', sharp=60)
for x in (-.95, .95): t.add(tube([(x, .72, -.30), (x, .72, .30)], .017, 10), 'cell_steel')
t.add(box(-.93, .93, .725, .740, -.285, .285), 'galvanised', .002, 1, fine=.3); t.add(cushion(.90, .040, .275, (0, .785, 0), 7, 44, 6), 'dark_hide', sharp=80)
for x in (-.45, .1, .55): t.add(sheet(lambda u, v, x=x: (x + (u - .5) * .05 + .03 * v, .832 - .50 * max(0, v - .12) + .004, .26 + .06 * min(1, v * 6)), 2, 9, .004), 'strap_hide', sharp=60)
t = Thing('trolley')
for y in (.24, .82): t.add(loft([level(rect(.34, .22, .03, 4), y), level(rect(.35, .23, .03, 4), y + .03), level(rect(.346, .226, .03, 4), y + .03), level(rect(.336, .216, .03, 4), y + .004)], (True, True)), 'galvanised', sharp=30, fine=.25)
for x in (-.33, .33):
    for z in (-.21, .21): t.add(tube([(x, .06, z), (x, .92, z)], .011, 8), 'cell_steel', fine=.4); t.add(lathe([(0, -.01), (.032, -.01), (.032, .01), (0, .01)], 14, (x, .032, z), 'z'), 'rubber', sharp=40)
t.add(tube(curve([(.33, .92, -.21), (.38, .97, -.21), (.38, .97, .21), (.33, .92, .21)], 4), .011, 8), 'cell_steel')
for i in range(5): t.add(moved(box(-.075, .075, 0, .005, -.006, .006), (-.18 + .055 * i, .826, .02 * math.sin(i * 3)), (0, 1.4 + .1 * i, 0)), 'gun_steel', .002, 1)
# somebody laid them out: four cards, all of them turned over by now
for i in range(4):
    t.add(moved(box(-.032, .032, 0, .0012, -.045, .045), (-.16 + .085 * i, .271, .05), (0, .1 * math.sin(i * 5), 0)), 'white_card', .0004, 1); t.add(moved(loft([level(suit(SUITS[i], .020), y) for y in (.0013, .0018)]), (-.16 + .085 * i, .271, .05), (0, .1 * math.sin(i * 5), 0)), ink(SUITS[i]))
t = Thing('duct'); t.add(box(-1, 1, -.20, .20, -.20, .20), 'galvanised', .008, 2, fine=.25)
for x in (-.98, 0, .98): t.add(box(x - .02, x + .02, -.225, .225, -.225, .225), 'galvanised', .004, 1, fine=.25)
for i in range(9): t.add(box(.35, .75, -.202 - .0, -.206, -.14 + .032 * i, -.128 + .032 * i), 'ink')
t = Thing('cables')
for i, r in enumerate((.022, .014, .018, .012)): t.add(tube([(-1, .012 * math.sin(i * 3), .03 + .045 * i), (0, -.012, .03 + .045 * i), (1, .012 * math.sin(i * 3), .03 + .045 * i)], r, 8), ('ink_dull', 'gun_paint', 'rubber', 'pin_red')[i], fine=.4)
for x in (-.7, .7): t.add(box(x - .012, x + .012, .02, .032, 0, .20), 'galvanised', .001, 1)
t = Thing('wall_lamp'); t.add(loft([front(egg(.085, .12, 2.4, 28), z) for z in (0, .03)]), 'galvanised', .004, 2, sharp=40); t.add(loft([front(egg(.068, .10, 2.4, 28) * k, z) for k, z in ((1, .03), (.98, .05), (.80, .075), (.4, .088))]), 'warm_glass', sharp=80)
for yy in (-.05, .02): t.add(tube(curve([(-.082, yy, .025), (-.075, yy, .075), (0, yy, .102), (.075, yy, .075), (.082, yy, .025)], 3), .0045, 6), 'galvanised')
t.add(tube(curve([(0, -.12, .028), (0, -.10, .080), (0, 0, .102), (0, .10, .080), (0, .12, .028)], 3), .0045, 6, up=(1, 0, 0)), 'galvanised')
t = Thing('rail')
for y in (.90,): t.add(tube([(-1, y, .06), (1, y, .06)], .019, 10), 'galvanised', fine=.3)
for x in (-.8, .8): t.add(tube(curve([(x, .84, 0), (x, .84, .05), (x, .885, .06)], 3), .009, 8, up=(1, 0, 0)), 'galvanised'); t.add(lathe([(.032, 0), (.032, .006), (0, .006)], 14, (x, .84, 0), 'z'), 'galvanised', sharp=40)

# ---------------------------------------------------------------- what has grown in them
def crystal(t, at, way, l, r, seed, st='crystal'):
    """A rhombus drawn out to a point, one side longer than the other, as on a card."""
    d = unit(way); u = unit(np.cross(d, A(0, 1, 0) if abs(d[1]) < .9 else A(1, 0, 0))); w = np.cross(d, u); a = rnd(seed) * TAU; u, w = u * math.cos(a) + w * math.sin(a), w * math.cos(a) - u * math.sin(a)
    ring = lambda k, s, tip=0: [tuple(A(*at) + d * (l * k + tip * (i % 2) * r) + s * r * v) for i, v in enumerate((u, w * .62, -u, -w * .62))]
    t.add(loft([ring(-.12, .72), ring(.18 + .2 * rnd(seed + 1), 1.), ring(.66 + .15 * rnd(seed + 2), .80, .3), ring(1., .02)]), st, sharp=1)
def cluster(name, n, spread, tall, seed):
    t = Thing(name)
    for i in range(n):
        a, k = rnd(seed + i * 3.3) * TAU, math.sqrt(rnd(seed + i * 5.1)); out = A(math.cos(a), 0, math.sin(a)) * k; l = tall * (.35 + .75 * (1 - k * .8)) * (.6 + .6 * rnd(seed + i * 7.7))
        crystal(t, out * spread, out * (.75 + .5 * rnd(seed + i)) + A(0, 1, 0), l, .10 * l + .012, seed + i * 11, 'crystal' if i % 3 else 'crystal_deep')
cluster('crystals_a', 26, .55, .95, 1); cluster('crystals_b', 17, .34, .55, 40); cluster('crystals_c', 9, .16, .24, 77); cluster('crystals_d', 5, .07, .12, 95)

def vine(t, pts, r, leaves, seed, face):
    """A stem along a wall or the floor. `face`: which way the leaves look."""
    p = curve(pts, 10); n = len(p); p = p + np.array([[.02 * math.sin(i * 1.3 + seed), .02 * math.sin(i * 1.7 + seed * 2), .01 * math.sin(i * .9)] for i in range(n)]); t.add(tube(p, np.linspace(r, r * .35, n), 6), 'root', sharp=80)
    N = unit(A(*face)); U = unit(np.cross(N, A(0, 1, 0) if abs(N[1]) < .9 else A(1, 0, 0))); V = np.cross(N, U)
    for i in range(leaves):
        q = p[int(rnd(seed + i * 2.9) * (n - 1))]; a = rnd(seed + i * 4.7) * TAU; l = .05 + .09 * rnd(seed + i * 1.9); c = q + (U * math.cos(a) + V * math.sin(a)) * l + N * (.03 + .06 * rnd(seed + i * 8.1)); t.add(tube([q, (q + c) / 2 + N * .02, c], .0022, 3), 'clover'); s = .036 + .034 * rnd(seed + i * 6.1); st = 'clover' if rnd(seed + i * 3.7) < .78 else 'clover_dry'
        # three to a stem, always three
        tilt = (U * math.cos(a) + V * math.sin(a)) * .35
        for j in range(3):
            b = a + j * TAU / 3; e, g = U * math.cos(b) + V * math.sin(b), V * math.cos(b) - U * math.sin(b); m = c + e * s; k = lambda x, y, z: tuple(m + (e * x + g * y) * s + N * z * s + tilt * x * s * .4)
            t.add(([tuple(c), k(-.2, .8, .22), k(.75, .75, .15), k(.62, 0, -.05), k(.75, -.75, .15), k(-.2, -.8, .22)], [(0, 1, 2, 3), (0, 3, 4, 5)]), st, sharp=80, one=tuple(N))
t = Thing('vines')  # on the back wall of its cell, 3.7 wide: origin at the foot of the wall, in the middle
for i, (a, b, c, d) in enumerate(((-.9, -.5, -1.2, -1.5), (-.7, -.3, .1, -.4), (-.5, .2, .5, .9), (-.6, .5, 1.1, 1.7), (-.8, -1.3, -1.6, -1.75))): vine(t, [(-.7, 0, .55), (a, .05, .12), (b, .9, .03), (c, 1.7, .03), (d, 2.5 + .2 * math.sin(i), .03)], .026, 44, 100 * i + 3, (0, 0, 1))
for i, (x, z) in enumerate(((-1.6, 1.2), (-.5, 2.0), (.4, 1.7), (.9, 3.2), (-.9, 3.4), (1.5, 1.0))): vine(t, [(-.7, 0, .55), ((x - .7) * .5, .02, .5 + z * .4), (x, .015, z), (x * 1.1 + .1, .01, z + .7)], .022, 34, 700 + 90 * i, (0, 1, 0))
t = Thing('heave')  # the floor where it came up
for i in range(11):
    a = i / 11 * TAU + .3 * rnd(i); r0, r1 = .12 + .05 * rnd(i + 3), .42 + .22 * rnd(i + 9); w = .24
    q = [(r0 * math.cos(a - w * .5), .16 + .05 * rnd(i), r0 * math.sin(a - w * .5)), (r1 * math.cos(a - w), .0, r1 * math.sin(a - w)), (r1 * 1.1 * math.cos(a), .0, r1 * 1.1 * math.sin(a)), (r1 * math.cos(a + w), .0, r1 * math.sin(a + w)), (r0 * math.cos(a + w * .5), .13 + .06 * rnd(i + 5), r0 * math.sin(a + w * .5))]
    t.add(loft([[(x, y - .07, z) for x, y, z in q], q]), 'stone', .004, 1, sharp=20)
t = Thing('roots')  # in the way out, under its ceiling: along z = 0, hanging down from y = 0
for i in range(15):
    x, z, l = -2.9 + .42 * i + .1 * rnd(i), -.75 + 1.5 * rnd(i * 3 + 1), .25 + .75 * rnd(i * 7 + 2); s = i * 2.1
    p = curve([(x, .05, z), (x + .05 * math.sin(s), -.3 * l, z + .06 * math.cos(s)), (x + .12 * math.sin(s * 1.7), -.7 * l, z + .10 * math.sin(s)), (x + .16 * math.sin(s * 2.3), -l, z + .12 * math.cos(s * 1.3))], 6); t.add(tube(p, np.linspace(.022, .003, len(p)), 6), 'root', sharp=80)
    for j in range(3): k = p[4 + 4 * j]; t.add(tube([k, k + A(.07 * math.sin(s + j * 2), -.09, .07 * math.cos(s + j * 2)), k + A(.10 * math.sin(s + j * 2), -.20, .09 * math.cos(s + j * 2))], [.007, .005, .002], 5), 'root')

# ---------------------------------------------------------------- behind the hall
def flat(t, outline, y0, y1, st, at=(0, 0), turn=0.):
    c, s = math.cos(turn), math.sin(turn); q = [(x * c - y * s + at[0], x * s + y * c + at[1]) for x, y in outline]
    t.add(loft([[(x, yy, -z) for x, z in q] for yy in (y0, y1)]), st, sharp=30)
def band(t, r0, r1, y, st, a0=0., a1=TAU, n=72):
    """Painted on a floor."""
    t.add(sheet(lambda u, v: ((r0 + (r1 - r0) * v) * math.cos(a0 + (a1 - a0) * u), y, (r0 + (r1 - r0) * v) * math.sin(a0 + (a1 - a0) * u)), n, 1), st, one=(0, 1, 0))
# five hands were dealt, and four taken up
t = Thing('deep_table'); t.add(lathe([(0, .70), (.60, .70), (.62, .712), (.62, .732), (.605, .742), (0, .742)], 40), 'lab_paint', sharp=40, fine=.2); t.add(lathe([(.05, .02), (.045, .70)], 14), 'cell_steel')
t.add(lathe([(0, 0), (.30, 0), (.30, .015), (.06, .05), (0, .05)], 28), 'gun_paint', sharp=40)
def card(t, x, z, a, k=None, y=.7425):
    t.add(moved(box(-.032, .032, 0, .0009, -.045, .045), (x, y, z), (0, a, 0)), 'white_card' if k else 'suit_red', .0004, 1)
    if k: t.add(moved(loft([level(suit(k, .020), h) for h in (.0010, .0014)]), (x, y, z), (0, a, 0)), ink(k))
for h in range(5):
    a = h * TAU / 5 + PI / 2; c, s = math.cos(a), math.sin(a)
    for i in range(5):
        # each in its own way; the fifth as it was put down
        if h == 0: card(t, .43 * c, .43 * s, -a + PI / 2, None, .7425 + .001 * i); continue
        w = (i - 2) * .075 + .03 * (rnd(h * 9 + i) - .5); d = .40 + .07 * (rnd(h * 5 + i * 3) - .5); card(t, d * c - w * s, d * s + w * c, -a + PI / 2 + .5 * (rnd(h * 7 + i) - .5), SUITS[h - 1] if i != 2 or h != 2 else None, .7425 + .0011 * i)
# how tall they were, year after year: four on one line, beside a door
t = Thing('deep_heights'); t.add(box(-.004, .004, .50, 1.86, 0, .0015), 'ink')
for j, (k, first, step) in enumerate((('diamonds', .80, .115), ('clubs', .72, .100), ('hearts', .66, .125), ('spades', .86, .105))):
    for i in range(7 if k == 'hearts' else 8):
        y = first + step * i * (1 - .025 * i); s = 1 if j % 2 else -1; x = s * (.05 + .07 * (j // 2)); t.add(box(*sorted((0, s * .05 + (x - s * .05))), y - .0012, y + .0012, 0, .0015), 'ink'); stamp(t, k, .017, .0004, .0018, (x + s * .028, y))
# somebody went one way, with nothing on their feet; from z = 0 towards -z
t = Thing('deep_prints')
for i in range(8):
    s = 1 if i % 2 else -1; z = -.46 * i; x = s * .075; toe = lambda a, l, r, q=0: flat(t, [(x + s * a + r * math.cos(b), -z + l + r * 1.25 * math.sin(b)) for b in np.arange(12) / 12 * TAU], .002, .0032, 'print')
    flat(t, [(x + s * (.032 + .008 * math.sin(b * 2)) * math.cos(b) - s * .012 * math.exp(-((math.sin(b) - .0) / .3) ** 2) * (math.cos(b) < 0), -z + .088 * math.sin(b)) for b in np.arange(28) / 28 * TAU], .002, .0032, 'print')
    for a, l, r in ((-.026, .100, .0125), (-.006, .108, .0085), (.009, .104, .0075), (.022, .096, .0068), (.033, .085, .006)): toe(a, l, r)
# the floor of the hole: a sign to each quarter of it, and the middle, which has none
t = Thing('deep_mark'); band(t, 3.55, 3.67, .002, 'worn_white'); band(t, .78, .88, .002, 'worn_white', n=40)
for i, k in enumerate(SUITS):
    a = PI / 4 + i * PI / 2; c, s = math.cos(a), math.sin(a); flat(t, suit(k, .62), .0015, .003, 'worn_red' if ink(k) == 'suit_red' else 'worn_black', (2.2 * c, 2.2 * s), a - PI / 2)
    b = i * PI / 2; t.add(moved(box(.88, 3.55, .0015, .003, -.03, .03), (0, 0, 0), (0, b, 0)), 'worn_white', fine=.4)
# where one of them leant against the wall, or shouted at it: it has gone in, and stayed like water. Its back at z = 0
t = Thing('deep_ripple'); prof = [(r, .003 + .075 * (.5 + .5 * math.cos(r * 21)) * math.exp(-r * .5) * (1 - (r / 1.8) ** 2)) for r in np.linspace(1.75, .02, 60)]; t.add(lathe([(1.80, 0)] + prof + [(0, prof[-1][1])], 64, (0, 0, 0), 'z'), 'ripple', sharp=60, one=(0, 0, 1))
# what stands at the bottom: a ring one could walk through, wound with copper, and gone at the top, where it burst. Its middle at 0
t = Thing('deep_ring'); R = 1.42
def arc(a0, a1, r, w, st, n=26, bend=0.):
    ring = [(-w, -w * .8), (w, -w * .8), (w, w * .8), (-w, w * .8)]; L = []
    for a in np.linspace(a0, a1, n): k = r + bend * max(0, (a - a0) / (a1 - a0) - .6) ** 2; L.append([((k + u) * math.cos(a), (k + u) * math.sin(a), v) for u, v in ring])
    t.add(loft(L), st, .012, 2, sharp=35)
arc(PI / 2 + .52, PI / 2 + PI + .02, R, .11, 'gun_paint', 30); arc(PI / 2 - .30, PI / 2 - PI + .02, R, .11, 'gun_paint', 30, .3)
for i in range(22):
    a = PI / 2 + .62 + i * (TAU - 1.1) / 22; c, s = math.cos(a), math.sin(a); L = []
    for q in np.linspace(-.075, .075, 4): d = a + q; L.append([((R + u) * math.cos(d), (R + u) * math.sin(d), v) for u, v in ((-.15, -.13), (.15, -.13), (.15, .13), (-.15, .13))])
    t.add(loft(L), 'copper' if i % 2 else 'gun_steel', .015, 2, sharp=35)
for s in (-1, 1):
    t.add(tube([(s * .95, -1.40, .75), (s * 1.10, -1.0, .10)], .05, 10), 'gun_paint', fine=.3); t.add(tube([(s * .95, -1.40, -.75), (s * 1.10, -1.0, -.10)], .05, 10), 'gun_paint', fine=.3); t.add(box(s * .95 - .14, s * .95 + .14, -1.40, -1.37, -.95, .95), 'gun_paint', .006, 1, fine=.3)
    for i in range(3): t.add(tube(curve([(s * (1.55 + .02 * i), -.2 + .15 * i, -.1), (s * (1.9 + .1 * i), -.7, -.5), (s * (2.1 + .15 * i), -1.36, -1.4), (s * (2.0 + .4 * i), -1.37, -3.4)], 9), .028 - .005 * i, 8), 'ink_dull', fine=.4)
# and the piece that is not in it any more
t = Thing('deep_piece'); arc(PI / 2 - .33, PI / 2 + .33, R, .11, 'gun_paint', 10)
for i in range(3): a = PI / 2 - .2 + .2 * i; t.add(loft([[((R + u) * math.cos(a + q), (R + u) * math.sin(a + q), v) for u, v in ((-.15, -.13), (.15, -.13), (.15, .13), (-.15, .13))] for q in np.linspace(-.06, .06, 3)]), 'copper' if i % 2 else 'gun_steel', .015, 2, sharp=35)
# taken off and folded, this one
t = Thing('deep_folded')
for i in range(3): t.add(cushion(.17 - .004 * i, .016, .13 - .004 * i, (.004 * math.sin(i * 3), .016 + .03 * i, .004 * math.cos(i * 2)), 7, 32, 5), 'gown', sharp=80)
for s in (-1, 1): t.add(tube([(s * .05 + .036 * math.cos(q), .10, .034 * math.sin(q)) for q in np.arange(18) / 18 * TAU], .0085, 8, 1.4, cap='loop'), 'gun_steel', sharp=70)
# in a bed, coming up through it
t = Thing('deep_sprout')
for i in range(5): a = i * 1.3; vine(t, [(0, 0, 0), (.10 * math.cos(a), .10, .08 * math.sin(a)), (.25 * math.cos(a), .06, .2 * math.sin(a)), (.42 * math.cos(a), .03, .27 * math.sin(a))], .010, 11, 1300 + 40 * i, (0, 1, 0))

NAMES = [n for n in Thing.all if n.split('_')[0] in 'sign lamp lamps leaf lining out front slide port gun bunk gown cuffs drain cell heart cuts straps console reels drawers folders sheet stool deep gurney trolley duct cables wall rail crystals vines heave roots ball'.split() and n not in ('leaf_room_l', 'leaf_room_r', 'leaf_yard_l', 'leaf_yard_r', 'lining_room', 'lining_class', 'lining_yard', 'lining_way', 'lining_foyer', 'lining_last')]
if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        for n in sys.argv[2:]: picture(n, f'{sys.argv[1]}/{n}.jpg', res=420, samples=10, stuffs=S)
    else: save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lab.bin.gz'), {k: v for k, v in S.items() if any(m == k for n in NAMES for *_, m in Thing.all[n].parts)}, [Thing.all[n] for n in NAMES])
