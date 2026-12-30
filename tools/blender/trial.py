"""What is behind the cell that was got ready for a fifth, for tools/models/trial.ts: gowns, the front of a house with nothing behind it, chairs behind a glass, a tower, a passage, and somewhere to play for one. Run: python tools/blender/trial.py [outdir names...]"""
import math, os
from kit import *
from joinery import crowned, framed, hinge, knob, pegged, plate_, ring, run
from school_walls import mould, screw, quad
from park import PARK, ball, slide
from home import HOME
from lab import PI, S as LAB, rnd, stamp
from search_rooms import ROOMS, bolt

TRIAL = {
    'flat_paint': dict(color='#e9dfc4', pattern=46, gloss=.15), 'flat_trim': dict(color='#f2eddd', pattern=46, gloss=.3), 'flat_door': dict(color='#6aabd9', pattern=46, gloss=.4), 'stud': dict(color='#c49a63', pattern=16, gloss=.1), 'stud_dark': dict(color='#9c7646', pattern=16, gloss=.1), 'ply_raw': dict(color='#cfa873', pattern=16, gloss=.15),
    'sham_pane': dict(color='#1b232b', gloss=1.), 'net': dict(color='#e6dfcb', pattern=17), 'sandbag': dict(color='#8d7d5a', pattern=17), 'ball_red': dict(color='#c2331f', gloss=.85), 'rig': dict(color='#2f3335', pattern=45, gloss=.4), 'rig_steel': dict(color='#a4abad', pattern=18, gloss=.6), 'flood_glass': dict(color='#fff3d6', dayGlow=1., gloss=.6), 'gel': dict(color='#e9b64b', gloss=.6),
    'seat_hide': dict(color='#3d3a37', pattern=24, gloss=.45), 'desk_paint': dict(color='#7d8a84', pattern=45, gloss=.4), 'desk_top_': dict(color='#4b463f', gloss=.35), 'cup': dict(color='#e6e2d6', gloss=1.), 'coffee': dict(color='#2a1a10', gloss=1.), 'ash': dict(color='#8b8882'), 'key_white': dict(color='#e2dfd3', gloss=.5), 'key_red': dict(color='#a8382c', gloss=.5),
    'gown_new': dict(color='#e4e6e1', pattern=17), 'gown_old': dict(color='#d3cfc0', pattern=17), 'felt_sole': dict(color='#5b5449', pattern=17), 'pencil': dict(color='#4a4c4d'), 'tower_paint': dict(color='#b7bdb6', pattern=45, gloss=.35), 'tower_red': dict(color='#a8382c', pattern=45, gloss=.4), 'cushion_hide': dict(color='#5c3a2c', pattern=24, gloss=.4), 'rubber_black': dict(color='#1e1f20', gloss=.25),
    'film': dict(color='#0e1a22', gloss=1.), 'film_bone': dict(color='#b9d3dc', lampGlow=.32), 'film_flesh': dict(color='#3b5563', lampGlow=.16), 'film_card': dict(color='#ffffff', lampGlow=.85), 'viewer_off': dict(color='#9ba6a6', gloss=.6), 'viewer_on': dict(color='#dff1f4', lampGlow=.55), 'exam_hide': dict(color='#58746e', pattern=24, gloss=.45), 'jar': dict(color='#a9c0bb', gloss=1.), 'lid_tin': dict(color='#4b4d4e', pattern=18, gloss=.5),
    'dead_bark': dict(color='#8b8478', pattern=16, gloss=.02), 'lone_steel': dict(color='#8b9390', pattern=45, gloss=.3), 'lone_board': dict(color='#8f7f66', pattern=16, gloss=.1), 'worn_earth': dict(color='#6b5a44', pattern=9), 'pad_wall': dict(color='#c6c0ae', pattern=17), 'letter': dict(color='#ebe4d1'), 'letter_ink': dict(color='#2b2a2e'), 'crayon_y': dict(color='#dba92d'), 'sheet_slept': dict(color='#dcd8cc', pattern=17),
    'curtain_ward': dict(color='#a8b8ae', pattern=17), 'exit_lamp': dict(color='#ffe2ad', lampGlow=1.),
}
S = {**LAB, **ROOMS, **HOME, **PARK, **TRIAL}
made = []
def new(name): made.append(name); return Thing(name)
def blank(t, half, z, at, st='ink'):
    """The sign that is no sign: a square, and nothing in it."""
    for q in ((-half, half, half - .012, half), (-half, half, -half, -half + .012), (-half, -half + .012, -half, half), (half - .012, half, -half, half)): t.add(box(at[0] + q[0], at[0] + q[1], at[1] + q[2], at[1] + q[3], z, z + .002), st)

# ---------------------------------------------------------------- a door without a handle, 1 wide: its hinges at x = .488, as the others have them
t = new('leaf_own'); w, h = .488, 2.08
for z, s in ((.012, 1), (-.020, -1)):
    t.add(loft([ring(-w, w, .01, h, z - s * .012), ring(-w, w, .01, h, z - s * .002), ring(-w + .003, w - .003, .013, h - .003, z), ring(-w + .055, w - .055, .30, h - .055, z), ring(-w + .058, w - .058, .303, h - .058, z - s * .004), ring(-w + .058, w - .058, .303, h - .058, z - s * .004)], (False, True)), 'gun_paint', sharp=18, fine=.25, one=(0, 0, s))
    t.add(box(-w + .05, w - .05, .035, .275, min(z, z + s * .0025), max(z, z + s * .0025)), 'brushed', .001, 1, fine=.3)
    for x in (-w + .075, 0, w - .075): [screw(t, x, y, z + (.0025 if s > 0 else -.0045)) for y in (.055, .255)]
    for x in np.linspace(-w + .028, w - .028, 7): [t.add(moved(lathe([(.009, 0), (.007, .004), (0, .005)], 10, (0, 0, 0), 'z'), (x, y, z), (0, 0 if s > 0 else PI, 0)), 'galvanised', sharp=60) for y in (h - .028, .29)]
    p = Thing('_p'); p.add(loft([front(rect(.15, .15, .01, 3), zz) for zz in (0, .004)]), 'plate', .001, 1); blank(p, .10, .0042, (0, 0)); Thing.all.pop('_p'); t.put(p, (0, 1.55, z), 0 if s > 0 else PI)
for y in (.22, h * .5, h - .22): t.add(lathe([(0, y - .052), (.0070, y - .050), (.0070, y + .050), (0, y + .052)], 10, (w + .001, 0, .016)), 'brushed', sharp=50)

# ---------------------------------------------------------------- what one of them was dressed in, from the first to the last. On hooks along a wall, 5.2 long, its back at z = 0
def dress(t, x, long, st, seed=0, drop=0.):
    """A gown on its hook at (x, 1.86): shoulders, two sleeves that hang, ties. `long` from the neck to the hem."""
    k = long / 1.05; y0 = 1.80 - drop; W = .235 * k ** .8
    def body(side):
        def f(u, v):
            q = u * 2 - 1; wide = W * (.42 + .58 * min(1, v / .16) ** .6) * (1 + .38 * v) * (1 + .03 * math.sin(v * 5 + seed)); sh = .16 * k * abs(q) ** 1.6 * (1 - min(1, v / .5)); fold = (.012 + .034 * v) * (math.sin(q * 8 + seed + 1.2 * v) + .5 * math.sin(q * 17 + seed * 2.3)); belly = .065 * k * math.sqrt(max(0, 1 - q * q)) * (.45 + .55 * v)
            return x + q * wide, y0 - sh - long * v * (1 + .01 * math.sin(q * 5 + seed)), .075 + side * (belly + .004 * math.sqrt(max(0, 1 - q * q))) + fold * .6
        return f
    for side in (1, -1): t.add(sheet(body(side), 26, 18, .0022 * side), st, sharp=80); g = body(side); t.add(tube([tuple(A(*g(u, .985)) + (0, 0, .002 * side)) for u in np.linspace(0, 1, 27)], .0022, 4), st)
    for s in (-1, 1):
        P = curve([(x + s * W * .46, y0 - .075 * k, .076), (x + s * W * .86, y0 - .115 * k, .078), (x + s * W * 1.22, y0 - .24 * k, .085), (x + s * W * 1.36, y0 - .42 * k, .080 + .01 * math.sin(seed)), (x + s * W * 1.33, y0 - .58 * k, .072)], 5); n = len(P)
        t.add(loft([[(p[0] + .058 * k * (1 + .25 * i / n) * math.cos(a) * (1 + .1 * math.sin(3 * a + i)), p[1] + .012 * math.cos(a) * s, p[2] + .034 * k * (1 + .2 * i / n) * math.sin(a)) for a in np.arange(14) / 14 * TAU] for i, p in enumerate(P)], (False, False)), st, sharp=80, one='out')
    for q in (-.05, .05): t.add(tube(curve([(x + q * k, y0 - .02, .115 * k + .02), (x + q * 1.4 * k, y0 - .11 * k, .13 * k + .02), (x + q * 1.1 * k, y0 - .24 * k, .125 * k + .02)], 4), .0032, 5), st)
    t.add(tube(curve([(x - .035, y0 - .004, .075), (x, y0 + .045 + drop, .062), (x + .035, y0 - .004, .075)], 5), .003, 5), st)
t = new('gowns'); t.add(box(-2.6, 2.6, 1.80, 1.92, 0, .022), 'plank_dark', .004, 2, fine=.3); XS = [-2.35 + .5222 * i for i in range(10)]; LONGS = [.36, .43, .50, .58, .66, .75, .84, .94, 1.04]
for x in XS: t.add(tube(curve([(x, 1.875, .02), (x, 1.868, .06), (x, 1.852, .085), (x, 1.862, .102), (x, 1.878, .104)], 4), .0055, 8), 'chrome'); t.add(lathe([(.020, .022), (.018, .028), (0, .029)], 14, (x, 1.875, 0), 'z'), 'chrome', sharp=50)
for i, (x, l) in enumerate(zip(XS, LONGS)): dress(t, x, l, 'gown_old' if i < 5 else 'gown_new', i * 1.7)
for x in XS: t.add(loft([front(rect(.045, .045, .004, 2), z, (x, 1.99)) for z in (0, .003)]), 'plate', .0008, 1); blank(t, .028, .0032, (x, 1.99))
t = new('gown_last'); dress(t, XS[-1], 1.14, 'gown_new', 9.1)
# and under them: what went on the feet. The last place is empty here as well
t = new('slippers'); t.add(box(-2.6, 2.6, .10, .13, 0, .34), 'plank_dark', .004, 2, fine=.3); [t.add(box(x - .015, x + .015, 0, .10, .03, .31), 'plank_dark', .003, 1) for x in (-2.5, -.85, .85, 2.5)]
for i, x in enumerate(XS[:-1]):
    L = .125 + .0165 * i
    for s in (-1, 1):
        a = s * (.06 + .1 * rnd(i * 3 + s)); q = Thing('_s'); f = lambda u: (.34 + .16 * math.sin(PI * min(1, u * 1.15)) + (.10 if u > .55 else 0) * (1 - ((u - .75) / .25) ** 2)) * L * .5
        sole = [(math.copysign(1, k) * f(abs(k)), L * abs(k)) for k in np.r_[np.linspace(.02, .985, 12), -np.linspace(.985, .02, 12)]]
        q.add(loft([[(p, y, z) for p, z in sole] for y in (0, .010)]), 'felt_sole', .002, 1, sharp=50)
        q.add(sheet(lambda u, v: (lambda z: ((u * 2 - 1) * f(z / L) * .97, .012 + .046 * (1 - (u * 2 - 1) ** 2) ** .6 * (1 - .45 * v ** 3) * (L / .25) ** .5, z))(L * (.42 + .555 * v)), 12, 8, .002), 'gown_old', sharp=80); Thing.all.pop('_s'); t.put(q, (x + s * .058, .131, .07 + .02 * rnd(i + s * 9)), a)
# how tall: a board on a wall, somebody's back against it every so often. It goes on for longer than for the four
t = new('heights_own'); t.add(box(-.09, .09, .30, 2.02, 0, .018), 'plank_pale', .003, 2, fine=.3); blank(t, .045, .0185, (0, 1.95))
for i in range(34): y = .62 + 1.13 * (1 - math.exp(-i / 15)) / (1 - math.exp(-33 / 15)); w_ = .030 + .035 * rnd(i * 7); t.add(moved(box(-w_, w_, -.0012, .0012, .018, .0186), (.012 * math.sin(i * 3), y, 0), (0, 0, .05 * math.sin(i * 5))), 'pencil')
for i in range(0, 200, 10): t.add(box(-.09, -.075 if i % 50 else -.055, .31 + i * .0082, .312 + i * .0082, .018, .0185), 'ink')

# ---------------------------------------------------------------- the front of a house, 10.8 by 5.9, and all of it there is. Its face at z = 0, looking to +z; what holds it up is behind
WIN = [(-2.9, .95, 2.1, .75), (3.2, .95, 2.1, .75), (-2.9, 3.85, 5.0, .75), (3.2, 3.85, 5.0, .75), (0, 4.1, 5.0, .5)]; HX = 5.4; HY = 5.9
t = new('flat')
def boards(x0, x1, y0, y1):
    n0, n1 = math.floor(y0 / .19), math.ceil(y1 / .19)
    for i in range(n0, n1):
        a, b = max(y0, i * .19), min(y1, i * .19 + .19)
        if b - a < .004: continue
        k = (a - i * .19) / .19; z = lambda y: .034 - .020 * ((y - i * .19) / .19); t.add(loft([[(x, a, 0), (x, a, z(a)), (x, b, z(b)), (x, b, 0)] for x in (x0, x1)], (True, True)), 'flat_paint', .0015, 1, sharp=25, fine=.45)
holes = [(x - h_, x + h_, a, b) for x, a, b, h_ in WIN] + [(-.5, .5, 0, 2.05)]; xs = sorted({-HX, HX, *[q for o in holes for q in o[:2]]})
for a, b in zip(xs, xs[1:]):
    m = (a + b) / 2; cut = sorted((o[2], o[3]) for o in holes if o[0] < m < o[1]); y = 0
    for c, d in cut + [(HY, HY)]:
        if c > y: boards(a, b, y, c)
        y = d
for x, a, b, w_ in WIN:
    mould(t, w_, (b - a) / 2, [(.11, 0), (.11, .055), (.10, .062), (.02, .062), (.008, .05), (0, .04), (0, -.03)], 'flat_trim', (x, (a + b) / 2), fine=.35); t.add(box(x - w_ - .16, x + w_ + .16, a - .16, a - .10, 0, .13), 'flat_trim', .008, 2, fine=.3)
    t.add(panel(w_, (b - a) / 2, -.028, (x, (a + b) / 2), .4), 'sham_pane', one=(0, 0, 1)); t.add(box(x - .018, x + .018, a, b, -.026, .004), 'flat_trim', .003, 1, fine=.3); t.add(box(x - w_, x + w_, (a + b) / 2 - .016, (a + b) / 2 + .016, -.026, .004), 'flat_trim', .003, 1, fine=.3)
mould(t, .5, 1.025, [(.13, 0), (.13, .055), (.12, .062), (.02, .062), (.008, .05), (0, .04), (0, -.10)], 'flat_trim', (0, 1.025), fine=.35)
for s in (-1, 1): t.add(box(s * HX - .07, s * HX + .07, 0, HY, -.02, .062), 'flat_trim', .006, 2, fine=.4)
t.add(box(-HX - .1, HX + .1, HY - .02, HY + .10, -.04, .15), 'flat_trim', .010, 2, fine=.4)
# a little roof over the door, a lamp by it, a mat, a step
t.add(loft([[(x, y, z) for z, y in ((.03, 2.62), (.03, 2.68), (.80, 2.44), (.80, 2.38))] for x in (-.85, .85)]), 'shingle', .006, 2, sharp=30, fine=.3)
for s in (-1, 1): t.add(tube([(s * .72, 2.10, .05), (s * .72, 2.42, .66)], .022, 8), 'flat_trim'); t.add(tube([(s * .72, 2.10, .05), (s * .72, 2.56, .05)], .022, 8), 'flat_trim')
t.add(box(-.42, .42, .032, .050, .16, .66), 'rope', .006, 2, fine=.2)
t.add(lathe([(.045, 0), (.045, .02), (.02, .03), (.02, .10)], 16, (.80, 1.78, .03), 'z'), 'brass', sharp=50); t.add(ball(.062, (.80, 1.86, .13), 18), 'viewer_off')
# and behind it: studs, braces, bags of sand
for x in np.arange(-HX + .05, HX, .765):
    y1 = HY
    if any(o[0] - .03 < x < o[1] + .03 for o in holes): continue
    t.add(box(x - .024, x + .024, 0, y1, -.10, -.001), 'stud', .002, 1, fine=.5)
for y in (.05, 2.75, 5.85): t.add(box(-HX, HX if y > 2.1 else -.60, y - .024, y + .024, -.10, -.001), 'stud', .002, 1, fine=.5)
t.add(box(.60, HX, .026, .074, -.10, -.001), 'stud', .002, 1, fine=.5)
for x in (-5.0, -2.0, 1.6, 4.9):
    t.add(loft([[(x + q, y, z) for y, z in ((4.55, -.10), (4.45, -.10), (.02, -2.15), (.02, -2.27))] for q in (-.024, .024)]), 'stud_dark', .002, 1, sharp=30, fine=.5); t.add(box(x - .024, x + .024, 0, .07, -2.45, -.10), 'stud_dark', .002, 1, fine=.4); t.add(loft([[(x + q, y, z) for y, z in ((2.35, -.10), (2.27, -.10), (1.62, -1.32), (1.70, -1.34))] for q in (.026, .062)]), 'stud', .002, 1, sharp=30, fine=.4)
    for k, (dz, a) in enumerate(((-2.18, .2), (-1.86, -.3), (-2.02, .1))): t.add(moved(cushion(.21, .075, .13, (0, 0, 0), 3, 22, 6, .012), (x + .02, .14 + .125 * (k == 2), dz), (0, a, 0)), 'sandbag', sharp=80)
for x, y in ((-4.2, 1.1), (2.1, 1.4), (4.1, 3.2)): t.add(box(x - .30, x + .30, y - .09, y + .09, -.112, -.100), 'ply_raw', .001, 1, fine=.3); blank(t, .05, -.1145, (x, y))
# boards round the grass in front of it, 12 by 7.6, its far side against the front; and a way across to the door
t = new('lawn_edge')
for a, b, c, d in ((-6.05, 6.05, 7.55, 7.60), (-6.05, -6.0, 0, 7.6), (6.0, 6.05, 0, 7.6)): t.add(box(a, b, 0, .055, c, d), 'stud_dark', .004, 1, fine=.4)
for i in range(9): z = .55 + .80 * i; r = .26 + .03 * math.sin(i * 5); t.add(loft([level(egg(r * k, r * .82 * k, 2.6 + .5 * math.sin(i), 22), y) + A(.05 * math.sin(i * 2.4), 0, z) for k, y in ((1, .02), (1, .045), (.95, .052))]), 'stone', sharp=50)
t = new('sign_blank')
for s in (-1, 1): t.add(box(s * .42 - .035, s * .42 + .035, 0, 1.20, -.035, .035), 'plank_dark', .006, 2, fine=.3)
for i in range(2): t.add(moved(box(-.58, .58, -.105, .105, .035, .060), (0, .82 + .225 * i, 0), (0, 0, .012 * (1 - 2 * i))), 'plank_pale', .004, 2, fine=.25); [screw(t, s * .42, .82 + .225 * i, .060, .007, 'galvanised') for s in (-1, 1)]
# the way from its door into the wall: sheets of ply on studs, 1 wide inside, 3.2 long towards -z
t = new('tunnel')
for s in (-1, 1):
    for i in range(3): a, b = -.10 - 1.03 * i, -.10 - 1.03 * (i + 1) + .006; t.add(box(*sorted((s * .52, s * .535)), 0, 2.10, b, a), 'ply_raw', .001, 1, fine=.28)
    for z in (-.14, -.68, -1.2, -1.72, -2.24, -2.76, -3.14): t.add(box(*sorted((s * .536, s * .60)), 0, 2.16, z - .022, z + .022), 'stud', .002, 1, fine=.4)
for i in range(3): a, b = -.10 - 1.03 * i, -.10 - 1.03 * (i + 1) + .006; t.add(box(-.535, .535, 2.10, 2.115, b, a), 'ply_raw', .001, 1, fine=.28)
for z in (-.14, -.68, -1.2, -1.72, -2.24, -2.76, -3.14): t.add(box(-.60, .60, 2.116, 2.18, z - .022, z + .022), 'stud', .002, 1, fine=.4)

# ---------------------------------------------------------------- what would have been the day. A frame 12.6 long along x, its middle at 0; four of what hangs from it; and three small ones that say how far one has got
t = new('truss')
for y, z in ((0, -.16), (0, .16), (.28, 0)): t.add(tube([(-6.3, y, z), (6.3, y, z)], .024, 8), 'rig_steel', fine=.6)
for i in range(21): x = -6.3 + .63 * i; s = 1 if i % 2 else -1; [t.add(tube([(x, 0, .16 * q), (min(6.3, x + .315), .28, 0)], .010, 6), 'rig_steel') for q in (-1, 1)]; [t.add(tube([(min(6.3, x + .315), .28, 0), (min(6.3, x + .63), 0, .16 * q)], .010, 6), 'rig_steel') for q in (-1, 1)]; t.add(tube([(x, 0, -.16), (x, 0, .16)], .010, 6), 'rig_steel')
for x in (-5.6, 0, 5.6): t.add(tube([(x, .28, 0), (x, .95, 0)], .008, 6), 'chain_iron')
t.add(tube(curve([(-6.2, .02, .20), (-3, -.05, .21), (0, .02, .20), (3, -.06, .21), (6.2, .02, .20)], 8), .011, 6), 'rubber_black')
t = new('flood'); t.add(tube(curve([(-.20, -.30, 0), (-.215, -.10, 0), (-.12, 0, 0), (.12, 0, 0), (.215, -.10, 0), (.20, -.30, 0)], 5), .013, 8), 'rig'); t.add(lathe([(.03, -.02), (.03, .06), (0, .07)], 12), 'rig', sharp=40)
q = Thing('_f'); q.add(lathe([(0, -.24), (.11, -.23), (.155, -.17), (.165, .10), (.185, .13), (.185, .17), (.168, .17), (.168, .14)], 30, (0, 0, 0), 'z'), 'rig', sharp=30); q.add(lathe([(.166, .150), (.12, .165), (.06, .172), (0, .174)], 28, (0, 0, 0), 'z'), 'flood_glass', one=(0, 0, 1)); [q.add(lathe([(.172, z), (.180, z + .008), (.172, z + .016)], 30, (0, 0, 0), 'z'), 'rig', one='out') for z in (-.14, -.09, -.04, .01)]
for a in range(4): b = a * PI / 2; q.add(moved(sheet(lambda u, v: ((u - .5) * (.25 + .10 * v), .19 + .10 * v, .17 + .15 * v), 2, 2, .003), (0, 0, 0), (0, 0, b)), 'rig')
Thing.all.pop('_f'); c, s = math.cos(.62), math.sin(.62); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
for p, n, f, m in q.parts: t.parts.append((p @ R.T + A(0, -.30, 0), n @ R.T, f, m))
t = new('count')      # three lamps on a post, the blank square on each: off. And what lies over one when it is on
t.add(box(-.04, .04, 0, 1.95, -.03, .03), 'rig', .006, 2, fine=.3); t.add(lathe([(.22, 0), (.22, .02), (.05, .05), (.04, .10)], 24), 'rig', sharp=40); t.add(box(-.15, .15, .98, 1.92, .028, .075), 'gun_paint', .010, 2, fine=.25)
for i in range(3): t.add(lathe([(.112, .075), (.118, .092), (.104, .098), (.098, .085)], 30, (0, 1.14 + .31 * i, 0), 'z'), 'rig_steel', sharp=40); t.add(lathe([(.099, .080), (.05, .090), (0, .093)], 26, (0, 1.14 + .31 * i, 0), 'z'), 'viewer_off', one=(0, 0, 1)); blank(t, .045, .0925, (0, 1.14 + .31 * i))
t = new('count_on'); t.add(lathe([(.099, .0805), (.05, .0945), (0, .0965)], 26, (0, 0, 0), 'z'), 'exit_lamp', one=(0, 0, 1)); blank(t, .045, .097, (0, 0))
t = new('chair_mark')
for q in ((-.42, .42, .40, .43), (-.42, .42, -.43, -.40), (-.43, -.40, -.43, .43), (.40, .43, -.43, .43)): t.add(box(q[0], q[1], .001, .003, q[2], q[3]), 'worn_white')

# ---------------------------------------------------------------- the glass, 3.4 by 1.4 from .95 up, its middle at 0, z the way out; a desk under it on the other side; and what was sat on
t = new('booth_frame')
for s in (1, -1): mould(t, 1.7, .70, [(.085, 0), (.085, .018), (.075, .026), (.012, .026), (0, .016), (0, -.06)] if s > 0 else [(.085, 0), (.085, -.018), (.075, -.026), (.012, -.026), (0, -.016), (0, .06)], 'gun_paint', (0, 1.65), face=s, fine=.35)
for p in t.parts[-2:-1]: p[0][:, 2] += .10
t.parts[-1][0][:, 2] -= .10
t.add(loft([[(x * 1.7, 1.65 + y * .70, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in (-.10, .10)], (False, False)), 'gun_paint', sharp=25, fine=.35)
for x in (-.57, .57): t.add(box(x - .016, x + .016, .95, 2.35, -.022, .022), 'gun_paint', .004, 1, fine=.3)
t = new('booth_desk')      # 4.4 long, its front at z = .62, its back at 0 against the wall under the glass
t.add(box(-2.2, 2.2, .70, .735, 0, .62), 'desk_top_', .006, 2, fine=.25)
for x in (-2.14, -.75, .75, 2.14): t.add(box(x - .02, x + .02, 0, .70, .04, .56), 'desk_paint', .004, 1, fine=.3)
t.add(box(-2.12, 2.12, .10, .70, .02, .04), 'desk_paint', .003, 1, fine=.3)
t.add(loft([[(x, y, z) for y, z in ((.735, .02), (.735, .34), (.775, .34), (.905, .05), (.905, .02))] for x in (-1.9, 1.9)]), 'desk_paint', .006, 2, sharp=28, fine=.25)
tilt = math.atan2(.13, .29)
for i in range(5):
    x = -1.42 + .71 * i
    def on(shape, u, v, lift_=0., st='key_white', **k): t.add(moved(moved(shape, (0, 0, 0), (tilt - PI / 2 + PI / 2, 0, 0)), (x + u, .775 + .13 * v + lift_ * math.cos(tilt), .34 - .29 * v + lift_ * math.sin(tilt))), st, **k)
    for j in range(5): on(box(-.013, .013, -.004, .010, -.013, .013), -.20 + .055 * j, .22, 0, 'key_red' if (i * 3 + j) % 7 == 0 else 'key_white', bevel=.003, seg=2)
    for j in range(2): on(lathe([(.024, 0), (.022, .014), (.018, .020), (0, .020)], 18), .13 + .09 * j, .24, 0, 'bakelite', sharp=50); on(box(-.002, .002, .020, .023, -.018, 0), .13 + .09 * j, .24, 0, 'white')
    on(lathe([(.062, 0), (.066, .008), (.058, .012), (.056, .004)], 30), -.13, .66, 0, 'galvanised', sharp=40); on(lathe([(.056, .004), (0, .004)], 26), -.13, .66, 0, 'dial'); on(box(-.0012, .0012, .0045, .0065, -.045, .006), -.13, .66, 0, 'needle')
    on(lathe([(.012, 0), (.012, .008), (0, .014)], 12), .06, .70, 0, 'red_lamp' if i == 2 else 'viewer_off', sharp=60); on(box(-.035, .035, .000, .003, -.035, .035), .18, .70, 0, 'plate')
    t.add(lathe([(.045, .735), (.045, .745), (.012, .752)], 18, (x + .28, 0, .46)), 'rig', sharp=40); t.add(tube(curve([(x + .28, .75, .46), (x + .28, .90, .47), (x + .24, 1.02, .44), (x + .17, 1.05, .40)], 5), .006, 8), 'rig_steel'); t.add(moved(lathe([(.0, -.03), (.016, -.026), (.020, 0), (.020, .03), (0, .036)], 14, axis='z'), (x + .16, 1.05, .39), (.3, -1.0, 0)), 'rig', sharp=60)
    t.add(lathe([(.026, .735), (.034, .74), (.037, .815), (.034, .815), (.031, .745), (0, .743)], 20, (x - .16, 0, .47 + .04 * math.sin(i * 4))), 'cup', sharp=50); t.add(lathe([(.034, .795), (0, .796)], 18, (x - .16, 0, .47 + .04 * math.sin(i * 4))), 'coffee', one=(0, 1, 0)); t.add(tube(curve([(x - .124, .80, .47 + .04 * math.sin(i * 4)), (x - .100, .79, .47 + .04 * math.sin(i * 4)), (x - .102, .757, .47 + .04 * math.sin(i * 4)), (x - .126, .752, .47 + .04 * math.sin(i * 4))], 4), .0042, 6), 'cup')
t = new('watcher')      # it turns about its foot, and faces +z
for i in range(5): a = i * TAU / 5; P = [(0, .085, 0), (.27 * math.cos(a), .060, .27 * math.sin(a))]; t.add(tube(P, [.026, .016], 8), 'rig_steel'); t.add(moved(lathe([(.024, -.012), (.028, 0), (.024, .012)], 14, axis='x'), (.27 * math.cos(a), .028, .27 * math.sin(a)), (0, a + .6, 0)), 'rubber_black', sharp=50)
t.add(lathe([(.030, .07), (.030, .22), (.022, .23), (.022, .40)], 16), 'rig_steel', sharp=40); t.add(box(-.10, .10, .40, .418, -.10, .10), 'rig', .004, 1)
t.add(cushion(.235, .045, .225, (0, .46, .01), 4.2, 40, 9, .018), 'seat_hide', sharp=80); t.add(tube(curve([(0, .41, -.10), (0, .42, -.27), (0, .60, -.285), (0, .80, -.255)], 5), .015, 8, 1.8), 'rig_steel')
t.add(moved(cushion(.215, .16, .035, (0, 0, 0), 3.4, 36, 9), (0, .86, -.235), (.10, 0, 0)), 'seat_hide', sharp=80)
for s in (-1, 1): t.add(tube(curve([(s * .21, .43, -.05), (s * .29, .45, -.05), (s * .295, .64, -.06), (s * .285, .655, .12)], 5), .011, 8), 'rig_steel'); t.add(moved(cushion(.028, .014, .13, (0, 0, 0), 4, 20, 5), (s * .287, .675, .05)), 'seat_hide', sharp=80)

# ---------------------------------------------------------------- what things were dropped from. Four legs, 7.3 high, a rule up one of them, what lets go at 2.75; and where they land
t = new('tower'); H = 7.3; k = .42
for x in (-k, k):
    for z in (-k, k): t.add(loft([[(x + a * (1 if x < 0 else -1), y, z + b * (1 if z < 0 else -1)) for a, b in ((0, 0), (.055, 0), (.055, .006), (.006, .006), (.006, .055), (0, .055))] for y in np.linspace(0, H, 9)]), 'tower_paint', .0015, 1, sharp=25); t.add(box(x - .08, x + .08, 0, .014, z - .08, z + .08), 'rig_steel', .003, 1); bolt(t, (x + (.05 if x > 0 else -.05), .014, z + (.05 if z > 0 else -.05)), .010)
for i in range(8):
    y = .90 + .905 * i
    if y < H:
        for a in range(4): t.add(moved(box(-k, k, y - .022, y + .022, k - .008, k - .002), (0, 0, 0), (0, a * PI / 2, 0)), 'tower_red' if i % 2 else 'tower_paint', .001, 1, fine=.4)
    if i < 7:
        for a in (1, 3): s = 1 if i % 2 else -1; t.add(moved(tube([(-k * s, y, k - .012), (k * s, y + .905, k - .012)], .007, 6), (0, 0, 0), (0, a * PI / 2, 0)), 'rig_steel')
for i in range(146): t.add(box(-k - .001, -k + (.045 if i % 10 == 0 else .024), .05 * i, .05 * i + .0035, k + .0002, k + .0012), 'ink')
t.add(box(-k, k, H - .03, H, -k, k), 'tower_paint', .004, 1, fine=.3)
t.add(box(-k, k, 3.02, 3.07, -.03, .03), 'rig', .004, 1, fine=.3); t.add(box(-.03, .03, 3.02, 3.07, -k, k), 'rig', .004, 1, fine=.3); t.add(lathe([(.05, 2.92), (.055, 2.94), (.055, 3.02), (0, 3.02)], 20), 'rig', sharp=40); [t.add(tube(curve([(.045 * math.cos(a), 2.95, .045 * math.sin(a)), (.10 * math.cos(a), 2.88, .10 * math.sin(a)), (.095 * math.cos(a), 2.78, .095 * math.sin(a))], 4), .008, 7), 'rig_steel') for a in (.5, 2.6, 4.7)]
t.add(lathe([(.30, .52), (.32, .53), (.33, .62), (.315, .62), (.30, .545), (0, .535)], 34), 'rig_steel', sharp=40); t.add(cushion(.29, .035, .29, (0, .565, 0), 2.1, 34, 6, .03), 'cushion_hide', sharp=80); [t.add(tube([(.25 * math.cos(a), .53, .25 * math.sin(a)), (.33 * math.cos(a), 0, .33 * math.sin(a))], .016, 8), 'rig_steel') for a in (.785, 2.356, 3.927, 5.498)]
t = new('drop_ball'); t.add(ball(.11, (0, 0, 0), 30), 'ball_red', sharp=80)
t = new('ball_rack')      # those that are left, on a stand by the lever
t.add(box(-.36, .36, .70, .73, -.10, .10), 'plank_dark', .004, 2, fine=.25); [t.add(box(x - .02, x + .02, 0, .70, -.08, .08), 'plank_dark', .004, 1, fine=.3) for x in (-.32, .32)]; [t.add(lathe([(.045, .730), (.050, .736), (.040, .738)], 20, (-.24 + .16 * i, 0, 0)), 'rig_steel', sharp=40) for i in range(4)]; t.add(ball(.11, (.24, .842, 0), 26), 'ball_red', sharp=80)
t = new('lever_post'); t.add(lathe([(.17, 0), (.17, .015), (.05, .03), (.04, .06), (.04, .86)], 22), 'rig', sharp=40, fine=.3); t.add(box(-.10, .10, .86, 1.16, -.04, .035), 'rig', .010, 2, fine=.25)

# ---------------------------------------------------------------- the passage: what comes round every four metres of it, 2.4 wide, 2.8 high, its middle at 0; and its end
t = new('rib'); B = 1.2
t.add(loft([[(z_, y, x) for z_, y in ((-B, 0), (-B, 2.8), (B, 2.8), (B, 0), (B - .09, 0), (B - .09, 2.71), (-B + .09, 2.71), (-B + .09, 0))] for x in (-.07, .07)]), 'lab_dark', .006, 1, sharp=30, fine=.4)
for s in (-1, 1):
    for y in (.25, 1.25, 2.3): t.add(moved(lathe([(.014, 0), (.010, .006), (0, .008)], 10, axis='x'), (s * (B - .09), y, 0), (0, 0 if s < 0 else PI, 0)), 'galvanised', sharp=60)
made[-1] = 'rib'
t = new('hand_rail')      # 4 long along z, on the wall at x = 0, facing +x
t.add(tube([(.075, .92, 0), (.075, .92, 4)], .020, 10, cap=False), 'plank_dark', sharp=80, fine=.5); [t.add(tube(curve([(0, .86, z), (.05, .862, z), (.075, .90, z)], 4), .008, 7), 'galvanised') for z in (1, 3)]; [t.add(lathe([(.024, 0), (.022, .006), (0, .007)], 14, (0, .86, z), 'x'), 'galvanised', sharp=50) for z in (1, 3)]
t = new('long_end')      # a wall 2.4 by 2.8 facing +z, a door in it, a lamp over the door
def solid(q): t.add(box(*q), 'lab_dark', .003, 1, fine=.35)
for q in ((-B, -.62, 0, 2.8, -.05, 0), (.62, B, 0, 2.8, -.05, 0), (-.62, .62, 2.26, 2.8, -.05, 0)): solid(q)
mould(t, .60, 1.12, [(.10, 0), (.10, .035), (.085, .045), (.015, .045), (0, .030), (0, -.05)], 'gun_paint', (0, 1.12), fine=.35)
t.add(lathe([(.09, 0), (.09, .02), (.05, .035), (.05, .06)], 22, (0, 2.50, 0), 'z'), 'rig', sharp=40); t.add(lathe([(.07, .05), (.075, .11), (.055, .16), (0, .18)], 24, (0, 2.50, 0), 'z'), 'exit_lamp', sharp=80)
for a in range(4): b = a * PI / 2 + .4; t.add(tube(curve([(.085 * math.cos(b), 2.50 + .085 * math.sin(b), .03), (.088 * math.cos(b), 2.50 + .088 * math.sin(b), .12), (0, 2.50, .20)], 4), .004, 6), 'galvanised')
t = new('long_leaf'); framed(t, 0, 1.196, .01, 2.236, .012, 'gun_paint', [(.16, 1.02), (1.16, 2.10)], .036, .10); p = Thing('_q'); p.add(loft([front(rect(.10, .10, .008, 3), z) for z in (0, .003)]), 'plate', .001, 1); blank(p, .065, .0032, (0, 0)); Thing.all.pop('_q'); t.put(p, (.598, 1.62, .0105)); 
for z in (.012, -.024): s = 1 if z > 0 else -1; t.add(tube(curve([(1.135, .98, z), (1.135, .98, z + s * .045), (1.135, 1.00, z + s * .06), (1.135, 1.20, z + s * .06), (1.135, 1.22, z + s * .045), (1.135, 1.22, z)], 4), .010, 9), 'chrome')

# ---------------------------------------------------------------- where it was worked. A chair that lies back, a lamp on an arm, plates against a light, things in jars
t = new('exam_chair')      # one lies in it with the head at -z, the feet towards +z
t.add(lathe([(.30, 0), (.30, .03), (.13, .06), (.10, .10), (.10, .42), (.13, .44)], 26), 'enamel_cream', sharp=35)
def pad(y0, z0, y1, z1, hx, st='exam_hide', th=.05): c = ((y0 + y1) / 2, (z0 + z1) / 2); L = math.hypot(y1 - y0, z1 - z0); a = math.atan2(y0 - y1, z1 - z0); t.add(moved(cushion(hx, th, L / 2, (0, 0, 0), 5, 40, 8), (0, c[0], c[1]), (a, 0, 0)), st, sharp=80); t.add(moved(box(-hx * .9, hx * .9, -th - .018, -th + .004, -L / 2 * .96, L / 2 * .96), (0, c[0], c[1]), (a, 0, 0)), 'rig_steel', .004, 1, fine=.3)
pad(.55, -.30, .52, .28, .27); pad(1.02, -.86, .60, -.32, .26); pad(.50, .30, .28, .86, .22); pad(1.22, -1.02, 1.04, -.90, .13, th=.045)
for s in (-1, 1):
    t.add(tube(curve([(s * .25, .50, -.12), (s * .34, .52, -.12), (s * .345, .72, -.14), (s * .34, .735, .16)], 5), .013, 9), 'chrome'); t.add(moved(cushion(.045, .020, .19, (0, 0, 0), 4, 22, 5), (s * .34, .765, .02)), 'exam_hide', sharp=80)
    for z in (-.06, .12): t.add(moved(loft([level(rect(.052, .018, .004, 2), y) for y in (-.0, .003)]), (s * .34, .787, z)), 'strap_hide', .001, 1); t.add(tube(curve([(s * .392, .786, z), (s * .41, .74, z + .01), (s * .405, .62, z + .02), (s * .42, .55, z)], 4), .012, 6, .22), 'strap_hide')
t = new('exam_lamp')      # on a stand: it leans over +x
t.add(lathe([(.24, 0), (.24, .025), (.06, .05), (.022, .07), (.022, 1.75), (.03, 1.76), (.03, 1.82), (0, 1.83)], 22), 'enamel_cream', sharp=40, fine=.35); t.add(tube(curve([(-.20, 1.72, 0), (0, 1.80, 0), (.35, 1.95, 0), (.62, 1.93, 0)], 5), .014, 9), 'chrome'); t.add(ball(.06, (-.22, 1.71, 0), 16), 'rig'); t.add(moved(lathe([(.03, .16), (.06, .14), (.10, .08), (.21, .0), (.215, -.02), (.20, -.015), (.05, .07)], 32), (.66, 1.80, 0), (0, 0, -.25)), 'enamel_cream', sharp=50)
t = new('exam_glow'); t.add(moved(lathe([(.18, .004), (.10, .012), (0, .016)], 28), (.66, 1.80, 0), (0, 0, -.25)), 'exit_lamp', one=(0, -1, 0))
def viewer(t, on_):
    st = 'viewer_on' if on_ else 'viewer_off'
    if not on_:
        t.add(box(-1.14, 1.14, -.40, .40, 0, .085), 'enamel_cream', .012, 3, fine=.25); [t.add(tube([(x - .33, .385, .092), (x + .33, .385, .092)], .006, 7), 'chrome') for x in (-.74, 0, .74)]
    for x in (-.74, 0, .74): t.add(panel(.33, .355, .0865 if not on_ else .0875, (x, 0), .16), st, one=(0, 0, 1))
t = new('viewer'); viewer(t, False)
t = new('viewer_on'); viewer(t, True)
# three plates. A head from the side; a hand, and what lies in it as thin as a line and as white as only metal is; the same again, larger
def film(x, hx=.28, hy=.33): t.add(loft([front(rect(hx, hy, .012, 3), z, (x, 0)) for z in (.0885, .0895)]), 'film', one=(0, 0, 1))
def bone(P, r0, r1, knob_=1.35, st='film_bone', z=.0905):
    P = curve(P, 6); n = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; N = np.c_[-T[:, 1], T[:, 0]]; R = [(r0 + (r1 - r0) * i / (n - 1)) * (1 + (knob_ - 1) * (math.exp(-(i / 1.6) ** 2) + math.exp(-((n - 1 - i) / 1.6) ** 2))) for i in range(n)]
    L = [tuple(P[i, :2] + N[i] * R[i]) for i in range(n)] + [tuple(P[i, :2] - N[i] * R[i]) for i in range(n)][::-1]; t.add(sheet(lambda u, v: (*((A(*L[round(v * (n - 1))]) * (1 - u) + A(*L[2 * n - 1 - round(v * (n - 1))]) * u)), z), 1, n - 1), st, one=(0, 0, 1))
def hand(cx, cy, k, card=True):
    at = lambda *q: [(cx + a * k, cy + b * k, 0) for a, b in q]
    for (a, b, c, d) in ((-.060, .045, -.075, .175), (-.022, .058, -.026, .205), (.018, .055, .024, .188), (.055, .038, .070, .140)):
        m = lambda q: (a + (c - a) * q, b + (d - b) * q); bone(at(m(-.62), m(.0)), .0085 * k, .0085 * k, 1.5); bone(at(m(.06), m(.42)), .0078 * k, .0068 * k, 1.4); bone(at(m(.47), m(.74)), .0066 * k, .0058 * k, 1.4); bone(at(m(.79), m(1.)), .0055 * k, .0035 * k, 1.2)
    for q in (((-.050, -.055), (-.085, -.005)), ((-.090, .004), (-.115, .050)), ((-.118, .057), (-.135, .088))): bone(at(*q), .0088 * k, .0070 * k, 1.4)
    for i in range(7): x, y = ((-.035, -.060), (-.010, -.058), (.016, -.060), (.038, -.055), (-.028, -.085), (.000, -.086), (.026, -.084))[i]; t.add(sheet(lambda u, v: (cx + k * (x + .0125 * u * math.cos(TAU * v)), cy + k * (y + .0115 * u * math.sin(TAU * v)), .0905), 2, 12), 'film_bone', one=(0, 0, 1))
    bone(at((-.024, -.105), (-.030, -.185)), .013 * k, .011 * k, 1.3); bone(at((.020, -.105), (.024, -.185)), .009 * k, .009 * k, 1.3)
    if card: c, s = math.cos(.16), math.sin(.16); q = [(cx + k * (-.003 + a * c - b * s), cy + k * (.012 + a * s + b * c), .0912) for a, b in ((-.0315, -.044), (.0315, -.044), (.0315, .044), (-.0315, .044))]; [t.add(tube([q[i], q[(i + 1) % 4]], .0012 * k, 4), 'film_card') for i in range(4)]
t = new('films')
for x in (-.74, 0, .74): film(x)
t.add(sheet(lambda u, v: (-.76 + (.165 + .02 * math.sin(3 * TAU * v)) * u * math.cos(TAU * v) - .02 * u, .06 + (.150 + .012 * math.cos(2 * TAU * v)) * u * math.sin(TAU * v), .0900), 8, 40), 'film_flesh', one=(0, 0, 1))
for k_, z in ((1., .0903), (.90, .0906)): t.add(sheet(lambda u, v: (lambda a, r: (-.735 + r * math.cos(a) * .140 * k_, .085 + r * math.sin(a) * .118 * k_, z))(TAU * v, .93 + .07 * u), 1, 44), 'film_bone', one=(0, 0, 1))
bone([(-.845, .01, 0), (-.835, -.06, 0), (-.79, -.085, 0), (-.735, -.075, 0)], .012, .010, 1.1); bone([(-.70, .00, 0), (-.715, -.055, 0), (-.735, -.075, 0)], .010, .010, 1.1); t.add(sheet(lambda u, v: (-.832 + .026 * u * math.cos(TAU * v), .060 + .024 * u * math.sin(TAU * v), .0909), 2, 18), 'film_bone', one=(0, 0, 1))
for i in range(6): t.add(moved(box(-.017, .017, -.009, .009, .0902, .0906), (-.69 + .006 * i, -.075 - .032 * i, 0), (0, 0, -.12)), 'film_bone', .003, 1)
hand(-.01, -.01, 1.25); hand(.74, -.015, 1.58)
t = new('jars')      # a shelf 1.9 long, its back at z = 0: the same thing in every one of five, and in the fifth nothing
for y in (0, .42): t.add(box(-.95, .95, y, y + .028, 0, .26), 'plank_dark', .004, 2, fine=.25); [t.add(tube(curve([(x, y - .16, .01), (x, y - .03, .03), (x, y - .006, .22)], 4), .008, 7), 'iron_paint') for x in (-.8, .8)]
for j, y in enumerate((.028, .448)):
    for i in range(5):
        x = -.74 + .37 * i; h_ = .24 if j == 0 else .19; r = .085 if j == 0 else .07; t.add(lathe([(r * .92, y), (r, y + .012), (r, y + h_ - .03), (r * .82, y + h_), (r * .82, y + h_ + .012)], 26, (x, 0, .13)), 'jar', sharp=60, one='out'); t.add(lathe([(r * .88, y + h_ + .008), (r * .90, y + h_ + .030), (r * .85, y + h_ + .036), (0, y + h_ + .037)], 24, (x, 0, .13)), 'lid_tin', sharp=40)
        t.add(box(x - .038, x + .038, y + .06, y + .115, .13 + r - .003, .13 + r + .0012), 'label_plain', .001, 1)
        if i < 4: stamp(t, ('diamonds', 'clubs', 'hearts', 'spades')[i], .020, .13 + r + .0012, .13 + r + .0022, (x, y + .0875))
        else: blank(t, .018, .13 + r + .0012, (x, y + .0875))
t = new('screen')      # a folding screen, three leaves, 1.7 high
for i, (x, a) in enumerate(((-.62, .35), (0, -.35), (.62, .35))):
    q = Thing('_c'); [q.add(tube([(s * .31, .02, 0), (s * .31, 1.72, 0)], .012, 9), 'chrome', fine=.5) for s in (-1, 1)]; [q.add(tube([(-.31, y, 0), (.31, y, 0)], .009, 8), 'chrome') for y in (.30, 1.68)]
    q.add(sheet(lambda u, v, i=i: (-.295 + .59 * u, 1.67 - 1.36 * v, .016 * math.sin(u * TAU * 4.5 + i) * (.5 + .5 * abs(math.sin(PI * v)))), 44, 8, .0016), 'curtain_ward', sharp=80); Thing.all.pop('_c'); t.put(q, (x * .94, 0, 0), a)
t = new('tools'); t.add(loft([level(rect(.21, .14, .03, 4), y) for y in (.004, .0)] + [level(rect(.225, .155, .035, 4), .022)], (False, False)), 'chrome', one=(0, 1, 0), sharp=50); t.add(loft([level(rect(.225, .155, .035, 4), .022), level(rect(.232, .162, .035, 4), .020), level(rect(.215, .145, .03, 4), -.001)], (False, True)), 'chrome', sharp=50)
for i in range(6): x = -.15 + .058 * i; t.add(tube([(x, .010, -.10), (x + .004, .010, .02)], .0045, 7), 'gun_steel'); t.add(tube(curve([(x + .004, .010, .02), (x + .005, .010, .07), (x + .010 * (i % 3 - 1), .012, .10)], 4), [.003, .0028, .0026, .0024, .002, .0018, .0016, .0012, .0008], 6), 'gun_steel')

# ---------------------------------------------------------------- somewhere to play, for one. The frame has room for a single seat; its hook at 2.45
t = new('lone_frame')
t.add(tube([(-.92, 2.53, 0), (.92, 2.53, 0)], .045, 14), 'lone_steel', sharp=60, fine=.35)
for x in (-.80, .80):
    for s in (-1, 1): t.add(tube([(x, 2.53, 0), (x, 0, s * .95)], .036, 12), 'lone_steel', fine=.35); t.add(lathe([(.075, 0), (.075, .015), (.05, .03)], 14, (x, 0, s * .95)), 'galvanised', sharp=40)
    t.add(tube([(x, 1.05, -.555), (x, 1.05, .555)], .022, 8), 'galvanised', fine=.35)
for s in (-1, 1): t.add(tube([(s * .22 + .014 * math.cos(a), 2.462 + .022 * math.sin(a), 0) for a in np.arange(12) / 12 * TAU], .005, 6, cap='loop'), 'gun_steel'); t.add(lathe([(.050, -.018), (.054, 0), (.050, .018)], 14, (s * .22, 2.53, 0), 'x'), 'gun_steel', sharp=40)
t = new('lone_seat'); L = 1.97      # hangs from (0, 0, 0)
for s in (-1, 1):
    for i in range(38): y = -.02 - .0505 * i; q = [(s * .22 + (.011 * math.cos(a) if i % 2 else 0), y + .031 * math.sin(a), (0 if i % 2 else .011 * math.cos(a))) for a in np.arange(8) / 8 * TAU]; t.add(tube(q, .0032, 4, cap='loop'), 'chain_iron')
t.add(box(-.25, .25, -L - .02, -L + .015, -.09, .09), 'lone_board', .010, 3, fine=.15); [t.add(tube(curve([(s * .22, -L + .05, 0), (s * .245, -L + .02, 0), (s * .245, -L - .03, 0), (s * .2, -L - .035, 0)], 4), .006, 7), 'galvanised') for s in (-1, 1)]
t = new('lone_seesaw')      # it wants two. There is a bag tied to the other end, as heavy as somebody of nine
q = Thing('_b'); q.add(box(-1.6, 1.6, -.03, .03, -.115, .115), 'lone_board', .010, 3, fine=.2)
for s in (-1, 1): q.add(tube(curve([(s * 1.15, .03, -.10), (s * 1.15, .26, -.09), (s * 1.15, .29, 0), (s * 1.15, .26, .09), (s * 1.15, .03, .10)], 5), .014, 9), 'galvanised')
q.add(moved(cushion(.26, .15, .19, (0, 0, 0), 2.6, 34, 10, .0), (1.38, .17, 0), (.0, .2, -.1)), 'sandbag', sharp=80); [q.add(tube([(1.38 + d + .02 * math.sin(a * 2), .16 + .175 * math.sin(a), .215 * math.cos(a)) for a in np.arange(26) / 26 * TAU], .008, 6, cap='loop'), 'rope') for d in (-.12, .10)]
Thing.all.pop('_b'); a = -.30; c, s = math.cos(a), math.sin(a); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
for p, n, f, m in q.parts: t.parts.append((p @ R.T + A(0, .50, 0), n @ R.T, f, m))
t.add(tube([(0, .47, -.24), (0, .47, .24)], .030, 12), 'galvanised', sharp=60); [t.add(tube([(0, .49, z), (x, 0, z * 1.25)], .026, 9), 'lone_steel') for z in (-.2, .2) for x in (-.26, .26)]
def bare_tree(t, seed, h, n0=5):
    def branch(p, d, l, r, k):
        d = unit(d); m = 5; P = [A(*p)]
        for i in range(m): d = unit(d + .22 * (np.array([rnd(seed + k * 7.1 + i * 3 + j * 11.3) for j in range(3)]) - .5) + A(0, .05, 0)); P.append(P[-1] + d * l / m)
        t.add(tube(P, [r * (1 - .13 * i) for i in range(m + 1)], max(5, 10 - 2 * (k > 9) - 2 * (k > 90)), up=(0, 0, 1)), 'dead_bark', sharp=80)
        if r > .010 and l > .20:
            for j in range(3 if r > .03 else 2): a = seed + k + j * 2.3 + rnd(k + j) * 1.2; q = P[m - (j % 2)]; branch(q, unit(d * .9 + A(math.cos(a), .25 + .3 * rnd(k * 3 + j), math.sin(a)) * .75), l * (.62 + .16 * rnd(k + j * 5)), r * (.62 if j else .70), k * 3 + j + 1)
    branch((0, -.03, 0), (.04, 1, .02), h * .40, .105, 1)
t = new('tree_bare'); bare_tree(t, 3, 4.4)
for i in range(9): a, b = i / 9 * TAU + .02, (i + 1) / 9 * TAU - .02; t.add(loft([[(r * math.cos(q), y, r * math.sin(q)) for r, y in ((.36, 0), (.36, .075), (.46, .075), (.46, 0))] for q in np.linspace(a, b, 5)]), 'pipe_grey', .008, 2, sharp=40)
t.add(lathe([(.37, .035), (.25, .05), (0, .055)], 22), 'worn_earth', one=(0, 1, 0), sharp=80)
t = new('worn_round')      # where somebody has gone round and round, by themselves, for years: 3.1 from the middle
R0 = lambda a: 3.1 + .10 * math.sin(a * 3 + 1) + .05 * math.sin(a * 7); W0 = lambda a: .24 + .05 * math.sin(a * 5 + 2) + .03 * math.sin(a * 13)
t.add(sheet(lambda u, v: (lambda a: ((R0(a) + (v - .5) * 2 * W0(a)) * math.cos(a), .004 + .001 * math.sin(v * PI), (R0(a) + (v - .5) * 2 * W0(a)) * math.sin(a)))(TAU * (1 - u)), 110, 4), 'worn_earth', one=(0, 1, 0), sharp=80)
t = new('worn_seat'); t.add(sheet(lambda u, v: (lambda a, r: (r * .34 * math.cos(a), .0042, r * .95 * math.sin(a)))(TAU * (1 - u), v * (1 + .09 * math.sin(TAU * u * 3) + .05 * math.sin(TAU * u * 8))), 40, 4), 'worn_earth', one=(0, 1, 0))
t = new('lone_ball'); t.add(ball(.105, (0, .105, 0), 26), 'rubber_old', sharp=80) if 'rubber_old' in S else t.add(ball(.105, (0, .105, 0), 26), 'paint_red', sharp=80)
t = new('high_row')      # a window high on the wall, 6 long: whoever sat behind it could see all of it. Its back at z = 0
mould(t, 2.95, .55, [(.10, 0), (.10, .06), (.085, .072), (.02, .072), (0, .055), (0, .010)], 'gun_paint', (0, .55), fine=.4); t.add(panel(2.95, .55, .011, (0, .55), .6), 'sham_pane', one=(0, 0, 1)); [t.add(box(x - .02, x + .02, 0, 1.1, .008, .058), 'gun_paint', .004, 1, fine=.4) for x in (-1.96, -.98, 0, .98, 1.96)]

# ---------------------------------------------------------------- where he slept. A bed with somebody's shape still in it; what was written on the wall, day after day; and a great many letters
t = new('nest_bed')      # its head at -x, 1.75 long, its side at z = -.42 against a wall
for x in (-.88, .88):
    t.add(tube(curve([(x, 0, -.38), (x, .62 if x < 0 else .46, -.38), (x, .70 if x < 0 else .54, -.30), (x, .70 if x < 0 else .54, .30), (x, .62 if x < 0 else .46, .38), (x, 0, .38)], 5), .019, 10, up=(1, 0, 0)), 'cot_paint', sharp=80); [t.add(tube([(x, .30, z), (x, .68 if x < 0 else .52, z)], .009, 8), 'cot_paint') for z in (-.2, -.07, .07, .2)]
for z in (-.38, .38): t.add(box(-.88, .88, .28, .32, z - .012, z + .012), 'cot_paint', .003, 1, fine=.3)
t.add(cushion(.86, .07, .365, (0, .385, 0), 6, 50, 9, .035), 'ticking', sharp=80); t.add(moved(cushion(.20, .055, .28, (0, 0, 0), 3.2, 36, 9, .045), (-.64, .50, .02), (0, .12, .05)), 'sheet_slept', sharp=80)
def thrown(u, v): x = -.30 + 1.18 * u; z = -.40 + (.98 + .10 * math.sin(u * 4)) * v; over = max(0, z - .400); hump = .045 * math.exp(-((x - .1) / .34) ** 2 - ((z + .02) / .16) ** 2); f = .016 * math.sin(x * 17 + z * 9) + .012 * math.sin(z * 23 - x * 8 + 2); return x + .03 * math.sin(z * 9), .468 + hump + f * (1 if over < .02 else .4) - 1.25 * over + .05 * max(0, .16 - u) * 6 * math.sin(PI * min(1, v * 1.1)), min(z, .402 + .012 * math.sin(x * 11)) + over * .12
t.add(sheet(thrown, 46, 34, .006), 'quilt_grey', sharp=80)
t = new('tallies')      # on a wall, 4.4 by 1.5: by fives, and by fives, and by fives
def stroke(x0, y0, x1, y1, w_=.0016): d = unit(A(x1 - x0, y1 - y0)); n = A(-d[1], d[0]) * w_; t.add(([(x0 - n[0], y0 - n[1], .0012), (x1 - n[0] * .5, y1 - n[1] * .5, .0012), (x1 + n[0] * .5, y1 + n[1] * .5, .0012), (x0 + n[0], y0 + n[1], .0012)], [(0, 1, 2, 3)]), 'pencil', one=(0, 0, 1))
n = 0
for r in range(13):
    y = 1.42 - .112 * r + .01 * math.sin(r * 3); x = -2.15 + .05 * rnd(r)
    while x < 2.12 - (1.9 if r == 12 else .2 * rnd(r + 50)):
        n += 1; h_ = .072 + .014 * rnd(n)
        for i in range(4): e = .006 * (rnd(n * 5 + i) - .5); stroke(x + .0125 * i + e, y + .006 * rnd(n + i * 3), x + .0125 * i - e + .003, y + h_, .0015 + .0009 * rnd(n * 3 + i))
        stroke(x - .008, y + .016, x + .048, y + h_ - .012); x += .083 + .012 * rnd(n * 7)
t = new('letters')      # a crate of them, all alike; some of them on the floor
t.add(box(-.30, .30, 0, .02, -.21, .21), 'plank_pale', .003, 1, fine=.3); [t.add(box(*q), 'plank_pale', .003, 1, fine=.3) for q in ((-.30, -.285, .02, .26, -.21, .21), (.285, .30, .02, .26, -.21, .21), (-.285, .285, .02, .26, -.21, -.195), (-.285, .285, .02, .26, .195, .21))]
for i in range(2):
    for j in range(26): y = .022 + .0095 * j; a = .05 * (rnd(j * 3 + i) - .5); t.add(moved(box(-.128, .128, 0, .008, -.175, .175), (-.143 + .286 * i + .006 * math.sin(j * 5), y, .004 * math.sin(j * 3)), (0, a, 0)), 'letter', fine=.2)
t = new('letter_loose'); t.add(sheet(lambda u, v: ((u - .5) * .21, .0015 + .006 * (2 * u - 1) ** 2 * v, (v - .5) * .297), 6, 6), 'letter', one=(0, 1, 0), sharp=80); t.add(box(-.055, .03, .0035, .0038, -.085, -.078), 'letter_ink'); 
t = new('nest_window')      # a frame nailed to the wall with a sheet of paper in it, and on that, in wax: a hill, a house, a sun with a face
mould(t, .42, .32, [(.055, 0), (.055, .022), (.045, .030), (.010, .030), (0, .022), (0, .004)], 'stud', fine=.3); t.add(panel(.42, .32, .004, (0, 0), .2), 'paper', one=(0, 0, 1))
def wax(P, st, r=.0042): t.add(tube([(x, y, .0058) for x, y, *_ in curve([(*p, 0) for p in P], 4)], r, 4, .35), st)
for k in range(9): wax([(-.41, -.12 - .021 * k), (-.18, -.03 - .024 * k + .004 * math.sin(k * 5)), (.10, -.06 - .025 * k), (.41, -.16 - .017 * k)], 'crayon_green', .0065)
for P in ([(-.02, -.05), (-.02, .06)], [(.13, -.06), (.13, .06)], [(-.02, .06), (.13, .06)], [(-.045, .055), (.055, .135), (.155, .055)], [(.04, -.055), (.04, .01), (.07, .01), (.07, -.06)]): [wax([a, b], 'crayon_red') for a, b in zip(P, P[1:])]
wax([(-.24 + .062 * math.cos(a), .17 + .062 * math.sin(a)) for a in np.linspace(0, TAU + .2, 15)], 'crayon_y', .006); [wax([(-.24 + .08 * math.cos(a), .17 + .08 * math.sin(a)), (-.24 + .115 * math.cos(a), .17 + .115 * math.sin(a))], 'crayon_y', .005) for a in np.arange(11) / 11 * TAU]
for s in (-1, 1): wax([(-.24 + s * .02, .185), (-.24 + s * .02, .175)], 'ink', .0045)
wax([(-.268, .158), (-.24, .142), (-.212, .158)], 'ink', .003)

NAMES = made
if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        view = tuple(map(float, os.environ.get('VIEW', '.55,.4,1').split(',')))
        for n in sys.argv[2:] or NAMES: picture(n, f'{sys.argv[1]}/{n}.jpg', view=view, res=420, samples=10, stuffs=S)
    else: save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trial.bin.gz'), {k: v for k, v in S.items() if any(m == k for n in NAMES for *_, m in Thing.all[n].parts)}, [Thing.all[n] for n in NAMES])
