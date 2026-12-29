"""What stands in those rooms besides what works: for tools/blender/search.py. Columns, rails, a table with hills on it, a window, what hangs and what is lined."""
import math
from kit import *
from school_walls import mould, screw
from lab import PI, rnd

ROOMS = {'foam': dict(color='#6f6a60', pattern=17), 'black_glass': dict(color='#08090a', gloss=.9), 'table_wood': dict(color='#7d4a26', pattern=16, gloss=.35), 'table_dark': dict(color='#5d4c3a', pattern=16, gloss=.3), 'brass': dict(color='#b08d4a', pattern=18, gloss=.75),
         'house_wall': dict(color='#e9e2cf'), 'house_roof': dict(color='#8f3a2a'), 'house_dark': dict(color='#4a3a30'), 'slat': dict(color='#7f8784', gloss=.35), 'grease': dict(color='#26221c', gloss=.7), 'pin_red': dict(color='#b02a1f', gloss=.8)}
def bolt(t, at, r=.016, axis='y', st='galvanised', face=1):
    """A washer, a six-sided head, and the end of its thread."""
    f = lambda sh: moved(sh, at) if face > 0 else moved(sh, at, (PI, 0, 0) if axis != 'x' else (0, PI, 0))
    t.add(f(lathe([(r * 1.5, 0), (r * 1.5, r * .2), (0, r * .2)], 14, axis=axis)), st, sharp=40); t.add(f(lathe([(r, r * .2), (r, r * .85), (r * .85, r), (0, r)], 6, axis=axis)), st, sharp=25); t.add(f(lathe([(r * .5, r), (r * .5, r * 1.6), (0, r * 1.7)], 8, axis=axis)), st, sharp=40)

def pour(t, half, lo, hi, axis, lifts, corner=.05, at=(0, 0, 0)):
    """Concrete as it comes out of its boards: corners taken off, a joint at the end of each lift with a lip on it. half: the two half sizes."""
    q = np.array([(half[0] - corner, -half[1]), (half[0], corner - half[1]), (half[0], half[1] - corner), (half[0] - corner, half[1]), (corner - half[0], half[1]), (-half[0], half[1] - corner), (-half[0], corner - half[1]), (corner - half[0], -half[1])])
    row = lambda k, h: [{'y': (a * k, h, -b * k), 'x': (h, b * k, -a * k), 'z': (a * k, b * k, h)}[axis] for a, b in q]
    L, step = [row(1, lo)], (hi - lo) / lifts
    for i in range(1, lifts): h = lo + i * step; L += [row(1, h - .014), row(.982, h - .006), row(.982, h + .002), row(1.010, h + .006), row(1.006, h + .020), row(1, h + .05)]
    t.add(moved(loft(L + [row(1, hi)]), at), 'ripple', sharp=25, fine=.45)

# ---------------------------------------------------------------- what holds the great room up. A column: 8 high, .84 square; its foot, its corners cased where they get knocked, and what carries the beam
t = Thing('column'); H = 8.; h = .42
pour(t, (h, h), 0, H, 'y', 6); t.add(loft([level(rect(h + a, h + a, .03, 2), y) for a, y in ((.10, 0), (.10, .10), (.06, .15), (.0, .16))]), 'ripple', sharp=25, fine=.4)
for a in (-1, 1):
    for b in (-1, 1):
        L = [(a * (h + .004), b * (h - .085)), (a * (h + .004), b * (h - .046)), (a * (h - .046), b * (h + .004)), (a * (h - .085), b * (h + .004)), (a * (h - .085), b * (h + .012)), (a * (h - .040), b * (h + .012)), (a * (h + .012), b * (h - .040)), (a * (h + .012), b * (h - .085))]
        t.add(loft([[(x, y, z) for x, z in L] for y in (.16, .8, 1.45)]), 'cell_steel', .0015, 1, sharp=25)
        for y in (.30, .80, 1.32): t.add(moved(lathe([(.012, 0), (.009, .005), (0, .006)], 8, axis='x'), (a * (h + .012), y, b * (h - .066)), (0, 0 if a > 0 else PI, 0)), 'galvanised', sharp=50)
for s in (-1, 1):  # a bracket on two of its sides, up to the beam along x
    t.add(loft([[(s * x, y, z) for x, y in ((h - .01, H - 1.12), (h + .10, H - 1.02), (h + .56, H - .64), (h + .56, H - .585), (h - .01, H - .585))] for z in (-.26, .26)]), 'ripple', .018, 2, sharp=25, fine=.35)
    for z in (-.12, .12):
        for y in (1.9, 3.23, 4.57, 5.9): t.add(moved(lathe([(.020, .002), (.016, .001), (.012, -.008), (0, -.010)], 10, axis='z'), (z * 1.7, y, s * h), (0, 0 if s > 0 else PI, 0)), 'house_dark', sharp=60)
t.add(tube([(.20, .16, -h - .022), (.20, H - .62, -h - .022)], .016, 8), 'galvanised', fine=.5); t.add(box(.14, .26, 1.28, 1.46, -h - .055, -h), 'galvanised', .006, 2)
for y in (.5, 2.4, 4., 5.6, 7.): t.add(box(.165, .235, y - .012, y + .012, -h - .041, -h), 'galvanised', .003, 1)

def beam(name, half, long, axis, over=()):
    t = Thing(name); pour(t, half, 0, long, axis, max(2, round(long / 2.6)), .035)
    for d in over:  # what hangs from it is bolted through
        for s in (-1, 1):
            p = (d, -half[1] if axis == 'x' else 0, s * half[0] * .5) if axis == 'x' else (s * half[0] * .5, -half[1], d); bolt(t, p, .018, 'y', face=-1)
        t.add(box(*((d - .11, d + .11, -half[1] - .012, -half[1], -half[0] * .8, half[0] * .8) if axis == 'x' else (-half[0] * .8, half[0] * .8, -half[1] - .012, -half[1], d - .11, d + .11))), 'cell_steel', .003, 1)
    return t
beam('beam_nave', (.30, .30), 17.8, 'x', (4.4, 13.6)); beam('beam_plant', (.20, .20), 10.8, 'x', (2.8, 8.)); beam('beam_tank', (.20, .225), 13.6, 'z',(4.2, 9.4))

# ---------------------------------------------------------------- the window over the great room, 5 by 1.5: its back at z = 0, its sill at y = 0
t = Thing('lookout'); mould(t, 2.40, .65, [(.12, 0), (.12, .085), (.10, .10), (.035, .10), (.022, .088), (.022, .060), (0, .052), (0, .012)], 'cell_steel', (0, .75), fine=.35)
t.add(([(-2.41, .09, .012), (2.41, .09, .012), (2.41, 1.41, .012), (-2.41, 1.41, .012)], [(0, 1, 2, 3)]), 'black_glass', one=(0, 0, 1), fine=.6)
for x in (-.8, .8):
    t.add(loft([[(x + a, y, z) for a, z in ((-.035, .010), (-.035, .068), (-.018, .090), (.018, .090), (.035, .068), (.035, .010))] for y in (.10, 1.40)]), 'cell_steel', .002, 1, sharp=25, fine=.4)
t.add(loft([[(x, y, z) for y, z in ((-.05, 0), (-.05, .16), (-.025, .185), (.0, .18), (.045, .09), (.045, 0))] for x in (-2.62, 2.62)]), 'cell_steel', .003, 1, sharp=25, fine=.4)
for x in np.linspace(-2.45, 2.45, 13):
    for y in (.035, 1.465): t.add(lathe([(.013, .099), (.011, .106), (0, .109)], 9, (x, y, 0), 'z'), 'galvanised', sharp=60)
for k, (a, b, down, tilt) in enumerate(((-2.36, -.85, .92, 0), (-.75, .75, .30, .05), (.85, 2.36, .62, 0))):  # a blind in each, as they were left; one has a cord gone
    t.add(box(a + .02, b - .02, 1.345, 1.39, .016, .050), 'slat', .004, 1); n = int(down / .042)
    for i in range(n): y = 1.335 - .042 * i; w = tilt * i / n * 6; t.add(moved(box(-(b - a) / 2 + .03, (b - a) / 2 - .03, -.0008, .0008, -.017, .017), ((a + b) / 2, y - w * .12, .032), (.62, 0, w * .13)), 'slat')
    for x in (a + .25, b - .25): t.add(tube([(x, 1.35, .034), (x, 1.335 - .042 * n, .034)], .0016, 4), 'dial')

# ---------------------------------------------------------------- rails of the tank: three bars, posts with a ball where each goes through, a foot bolted down, a board to stop what rolls
def post(t, x, y, z, side, drop=0.):
    t.add(tube([(x, y + h, z) for h in (-drop, .06, .18, .31, .41, .53, .65, .75, .87, 1.0, 1.05)], .021, 8), 'cell_steel'); t.add(lathe([(.062, y - drop), (.062, y - drop + .010), (.034, y - drop + .014), (.028, y - drop + .040), (.021, y - drop + .044)], 16, (x, 0, z)), 'cell_steel', sharp=35)
    for i in range(3): a = i / 3 * TAU + .5; bolt(t, (x + .047 * math.cos(a), y - drop + .009, z + .047 * math.sin(a)), .008)
    for h in (.36, .70, 1.05): t.add(lathe([(.016, -.034), (.030, -.026), (.037, 0), (.030, .026), (.016, .034)], 14, (x, y + h, z)), 'cell_steel', sharp=70)
t = Thing('rail_ledge'); L = 12.15
for h in (.36, .70, 1.05): t.add(tube([(0, h, .02), (0, h, L)], .019 if h < 1 else .023, 10), 'cell_steel', fine=.5)
for z in [.4 + 1.5 * i for i in range(8)]: post(t, 0, 0, z, 1)
t.add(box(-.030, -.024, .012, .125, .02, L - .02), 'cell_steel', .001, 1, fine=.5)
for h in (.36, .70, 1.05): t.add(lathe([(.046, .0), (.046, .008), (.026, .012), (.024, .035)], 14, (0, h, 0), 'z'), 'cell_steel', sharp=35)
t = Thing('rail_slope'); x, y, line, posts = 0., 0., [], []
for k, n in enumerate((7, 7, 6)):
    line += [(x, y, 0), (x - .3 * n, y - .18 * n, 0)]; posts += [(x, y), (x - .15 * n, y - .09 * n), (x - .3 * n, y - .18 * n)]; x -= .3 * n + 1.4; y -= .18 * n
soft = lambda q, r=.09: [np.array(q[0], float)] + [p for a, b, c in zip(q, q[1:], q[2:]) for p in [(1 - u) ** 2 * (A(*b) + r * unit(A(*a) - A(*b))) + 2 * u * (1 - u) * A(*b) + u * u * (A(*b) + r * unit(A(*c) - A(*b))) for u in np.linspace(0, 1, 6)]] + [np.array(q[-1], float)]
for h in (.36, .70, 1.05): t.add(tube(np.array(soft(line)) + (0, h, 0), .019 if h < 1 else .023, 10), 'cell_steel', fine=.5)
for px, py in posts: post(t, px, py, 0, 1, .05)
e = np.array(line[-1]); t.add(tube(curve([e + (0, 1.05, 0), e + (-.10, 1.03, 0), e + (-.17, .92, 0), e + (-.17, .82, 0), e + (-.10, .72, 0), e + (0, .70, 0)], 5), .021, 10), 'cell_steel')
# and the edge of each step: ribbed, let into it, and worn. It lies along z, 1.43 long, its front at x = 0
t = Thing('nosing'); ribs = [(-.005, -.034), (-.005, .002)] + [q for i in range(5) for q in ((.004 + .010 * i, .005), (.009 + .010 * i, .005), (.0105 + .010 * i, .0022), (.0125 + .010 * i, .0022))] + [(.060, .003), (.060, -.004), (.002, -.004), (.002, -.034)]
t.add(loft([[(a, b, z) for a, b in ribs] for z in (0, 1.43)]), 'cell_steel', sharp=25, fine=.5)
for z in (.12, .52, .91, 1.31): t.add(lathe([(.007, .0022), (.004, .0040), (0, .0042)], 8, (.053, 0, z)), 'galvanised', sharp=60)

# ---------------------------------------------------------------- pipes: lengths with collars bolted to each other, bends, straps, and what one shuts them with
def flange(t, at, r, axis):
    for s in (-1, 1): t.add(moved(lathe([(r, s * .002), (r * 1.62, s * .002), (r * 1.62, s * .020), (r * 1.2, s * .024), (r, s * .05)][::s], 20, axis=axis), at), 'galvanised', sharp=30)
    for i in range(6):
        a = i / 6 * TAU; u, v = r * 1.42 * math.cos(a), r * 1.42 * math.sin(a); p = {'x': (0, u, v), 'y': (u, 0, v), 'z': (u, v, 0)}[axis]
        t.add(moved(lathe([(0, -.034), (r * .15, -.034), (r * .15, .034), (0, .034)], 6, axis=axis), A(*at) + p), 'galvanised', sharp=25)
t = Thing('fuel_pipe'); r = .05  # from over the wheel on its wall to the engine: x from the wall, z from the wheel; the engine's middle is 5.4 on and .8 across
t.add(tube(soft([(.055, 1.1, 0), (.055, 2.45, 0), (.055, 2.65, 0), (5.2, 2.65, 0), (5.2, 2.65, .8), (5.2, .72, .8)], .16), r, 14), 'galvanised', fine=.4)
for at, ax in (((.055, 1.16, 0), 'y'), ((1.4, 2.65, 0), 'x'), ((3.4, 2.65, 0), 'x'), ((4.95, 2.65, 0), 'x'), ((5.2, .78, .8), 'y'), ((5.2, 1.9, .8), 'y')): flange(t, at, r, ax)
for x in (.7, 2.4, 4.4): t.add(tube([(x, 2.72, 0), (x, 3.45, 0)], .008, 6), 'galvanised'); t.add(lathe([(r + .001, x - .016), (r + .008, x - .016), (r + .008, x + .016), (r + .001, x + .016)], 16, (0, 2.65, 0), 'x'), 'galvanised', sharp=35); t.add(box(x - .012, x + .012, 2.70, 2.74, -.012, .012), 'galvanised', .002, 1)
t.add(lathe([(r, 2.70), (.085, 2.74), (.10, 2.80), (.10, 2.88), (.085, 2.94), (r, 2.98)], 20, (0, 2.65, 0), 'x'), 'engine_dark', sharp=50); t.add(tube([(2.84, 2.60, 0), (2.84, 2.44, 0)], .020, 10), 'engine_dark'); t.add(tube([(2.84 + .10 * math.cos(a), 2.42, .10 * math.sin(a)) for a in np.arange(24) / 24 * TAU], .010, 8, cap='loop'), 'cap_red', sharp=80)
for i in range(4): a = i / 4 * TAU; t.add(tube([(2.84, 2.43, 0), (2.84 + .10 * math.cos(a), 2.42, .10 * math.sin(a))], .006, 6), 'cap_red')
t = Thing('main_pipe'); L = 13.6; t.add(tube([(0, 0, 0), (0, 0, L)], .14, 20), 'galvanised', fine=.4)  # over the way in to the tank
for z in (2.2, 4.9, 7.6, 10.3, 12.6): flange(t, (0, 0, z), .14, 'z')
for z in (1.2, 3.6, 6.2, 9., 11.6):
    t.add(tube([(.152 * math.cos(a), .152 * math.sin(a), z) for a in np.linspace(PI, TAU, 14)], .012, 6), 'cell_steel')
    for s in (-1, 1): t.add(tube([(s * .152, 0, z), (s * .152, .96, z)], .010, 6), 'cell_steel')
    t.add(box(-.19, .19, .235, .262, z - .022, z + .022), 'cell_steel', .003, 1)
t.add(tube(curve([(0, -.13, 8.4), (0, -.30, 8.4), (-.08, -.38, 8.4), (-.20, -.40, 8.4)], 5), .035, 12), 'galvanised'); t.add(lathe([(.036, -.21), (.054, -.20), (.054, -.165), (.036, -.155)], 14, (0, 0, 8.4)), 'engine_dark', sharp=35)

# ---------------------------------------------------------------- the way up that nobody comes by: what is behind the gate, seen from +x. 2.4 wide along z, 3 high
t = Thing('shaft')
for s in (-1, 1):
    t.add(loft([[(-1.2 + a, y, s * 1.14 + s * b) for a, b in ((-.045, 0), (.045, 0), (.045, -.010), (.007, -.012), (.006, -.075), (-.006, -.075), (-.007, -.012), (-.045, -.010))][::s] for y in (0, 3)]), 'gun_steel', sharp=25, fine=.5)
    for y in (.45, 1.65, 2.75): t.add(box(-1.30, -1.10, y - .05, y + .05, *sorted((s * 1.135, s * 1.20))), 'engine_dark', .005, 1); bolt(t, (-1.27, y + .05, s * 1.16), .012); bolt(t, (-1.13, y + .05, s * 1.16), .012)
for i in range(4):
    z = -.12 + .08 * i; a = np.linspace(0, 1, 14); t.add(tube([(-1.2 + .004 * math.sin(9 * k + i), 3 * k, z + .006 * math.sin(6 * k + 2 * i)) for k in a], .011, 7), 'grease', fine=.5)
for z in (-.5, .5):  # what it would come down on
    t.add(lathe([(0, 0), (.15, 0), (.15, .03), (.05, .04), (.05, .10), (0, .10)], 20, (-1.2, 0, z)), 'engine_dark', .003, 1, sharp=35); t.add(tube([(-1.2 + .085 * math.cos(k), .05 + .0105 * k, z + .085 * math.sin(k)) for k in np.linspace(0, 6.5 * TAU, 90)], .011, 7), 'gun_steel'); t.add(lathe([(0, .47), (.11, .47), (.11, .50), (0, .50)], 20, (-1.2, 0, z)), 'engine_dark', .003, 1, sharp=35)
t.add(tube(curve([(-.5, 3, -.7), (-.55, 1.6, -.72), (-.7, .62, -.6), (-.9, .5, -.3), (-.95, .9, -.05), (-.9, 3, 0)], 8), .014, 7), 'ink_dull', fine=.4)
for i in range(7): y = .3 + .38 * i; t.add(tube(soft([(-2.38, y, .5), (-2.24, y, .5), (-2.24, y, .9), (-2.38, y, .9)], .03), .011, 7), 'rust')

# ---------------------------------------------------------------- the hills on a table: 4.8 by 3.2 of them, from y = .86 up. The table: a frame round them, legs that are turned, and what ties them
t = Thing('hill_table'); w, d, y = 2.4, 1.6, .86
prof = [(0, y - .10), (.075, y - .10), (.085, y - .085), (.085, y - .055), (.070, y - .042), (.070, y - .020), (.080, y - .008), (.074, y + .022), (.050, y + .030), (.006, y + .024), (.006, y - .01)]
t.add(loft([[(sx * (w + o), h, sz * (d + o)) for sx, sz in ((1, -1), (-1, -1), (-1, 1), (1, 1))] for o, h in prof], (False, False)), 'table_wood', .002, 2, sharp=28, fine=.35, one='out')
t.add(box(-w, w, y - .06, y - .002, -d, d), 'table_dark', fine=.5); t.add(loft([[(sx * (w - .16), h, sz * (d - .16)) for sx, sz in ((1, -1), (-1, -1), (-1, 1), (1, 1))] for h in (y - .24, y - .06)]), 'table_dark', .006, 2, sharp=30, fine=.4)
leg = [(.030, 0), (.044, .012), (.046, .05), (.030, .075), (.027, .10), (.040, .13), (.050, .20), (.053, .30), (.046, .42), (.034, .50), (.030, .52), (.044, .535), (.044, .555), (.030, .57), (.052, .60), (.052, .62)]
for x in (-2.12, 0, 2.12):
    for z in (-1.32, 1.32): t.add(lathe(leg, 20, (x, 0, z)), 'table_dark', sharp=45); t.add(box(x - .055, x + .055, .615, .80, z - .055, z + .055), 'table_dark', .006, 2)
    t.add(tube([(x, .15, -1.32), (x, .15, 1.32)], .020, 10), 'table_dark', fine=.4)
t.add(tube([(-2.12, .15, 0), (2.12, .15, 0)], .022, 10), 'table_dark', fine=.4)
for sx in (-1, 1):
    for sz in (-1, 1):  # brass on its corners
        t.add(loft([[(sx * (w + a), h, sz * (d + b)) for a, b in ((.0875, -.16), (.0875, .0875), (-.16, .0875), (-.16, .084), (.084, .084), (.084, -.16))][::sx * sz] for h in (y - .084, y - .056)]), 'brass', sharp=25)
t.add(loft([front(rect(.16, .035, .006, 3), z, (0, y - .068)) for z in (d + .085, d + .088)]), 'brass', .001, 1, sharp=35); [screw(t, x, y - .068, d + .088, .006, 'brass') for x in (-.145, .145)]
for x in (-1.2, 1.2):  # drawers under it, one not quite shut
    o = .05 if x > 0 else 0; t.add(box(x - .42, x + .42, y - .225, y - .118, d - .165 + o, d - .140 + o), 'table_wood', .004, 2); t.add(tube(curve([(x - .06, y - .17, d - .14 + o), (x - .05, y - .175, d - .112 + o), (x + .05, y - .175, d - .112 + o), (x + .06, y - .17, d - .14 + o)], 4), .006, 8), 'brass')
# the house, no larger than it is: 44 mm along x. Its origin is on the ground
t = Thing('hill_house'); a, b, h, top = .022, .017, .021, .037
t.add(loft([[(x, y, z) for z, y in ((b, -.008), (b, h), (0, top - .001), (-b, h), (-b, -.008))] for x in (-a, a)]), 'house_wall', .0004, 1, sharp=25)
for s in (-1, 1): t.add(loft([[(x, y, s * z) for z, y in ((b + .004, h - .0035), (0, top), (0, top + .0018), (b + .0048, h - .0015))][::s] for x in (-a - .003, a + .003)]), 'house_roof', .0003, 1, sharp=25)
t.add(box(.008, .014, .026, .045, -.010, -.004), 'house_roof', .0004, 1); t.add(box(.0072, .0148, .0445, .046, -.0108, -.0032), 'house_dark')
t.add(box(-.003, .003, 0, .0125, b, b + .0007), 'house_dark'); t.add(box(-.005, .005, -.001, .0008, b, b + .004), 'house_wall')
for x in (-.014, .013):
    t.add(box(x - .0034, x + .0034, .0065, .0135, b, b + .0006), 'house_dark'); t.add(box(x - .0004, x + .0004, .0065, .0135, b + .0005, b + .001), 'house_wall'); t.add(box(x - .0034, x + .0034, .0065, .0135, -b - .0006, -b), 'house_dark')
t = Thing('hill_pin'); t.add(tube([(0, h, 0) for h in (.03, .08, .16, .24, .31, .335)], .0028, 6), 'gun_steel'); t.add(lathe([(0, .325), (.008, .328), (.0125, .338), (.0125, .345), (.008, .354), (0, .357)], 14), 'pin_red', sharp=80); t.add(tube([(.0045 * math.cos(k), .312 + .0006 * k, .0045 * math.sin(k)) for k in np.linspace(0, 3 * TAU, 26)], .0011, 4), 'house_wall')
# and what is under them, on a wall: 3.5 by 2.5 about its middle, its back at z = 0. The sheet itself is only the face of it
t = Thing('chart_frame'); mould(t, 1.68, 1.18, [(.085, 0), (.085, .022), (.075, .040), (.052, .046), (.040, .036), (.022, .034), (.010, .042), (0, .040), (0, .026)], 'table_dark', fine=.35)
for y, s in ((1.27, 1), (-1.27, -1)):
    t.add(tube([(-1.80, y, .035), (1.80, y, .035)], .024, 14), 'table_wood', fine=.4)
    for x in (-1, 1): t.add(moved(lathe([(.024, 0), (.034, .006), (.034, .018), (.020, .028), (.030, .046), (.026, .066), (0, .076)], 16, axis='x'), (x * 1.80, y, .035), (0, 0 if x > 0 else PI, 0)), 'brass', sharp=50)
for x in (-1.2, 1.2): t.add(tube(curve([(x, 1.29, .035), (x * .5, 1.42, .02), (0, 1.52, .012)], 6), .004, 6), 'dial')
t.add(lathe([(.014, 0), (.014, .012), (.022, .020), (0, .024)], 12, (0, 1.52, 0), 'z'), 'brass', sharp=50)
t.add(tube([(-.9, -1.32, .055), (.35, -1.335, .062)], .008, 8), 'table_wood'); t.add(lathe([(.009, 0), (.009, .03), (0, .034)], 10, (.35, -1.335, .062), 'x'), 'pin_red', sharp=50)  # what one points at it with

# ---------------------------------------------------------------- the room where nothing is heard: three wedges side by side, .84 square, .42 long towards +z. Cut from something soft: no edge of them is quite sharp or quite straight
def wedges(name, seed, across):
    t = Thing(name); W = .28
    for i in range(3):
        c = -.28 + W * i; tip = .012 * (rnd(seed + i) - .5); long = .412 + .008 * rnd(seed + i + 9); q = W / 2 - .004; L = []
        for k in range(4):
            v = -.417 + .834 * k / 3; e = .010 if k in (0, 3) else 0; sag = .006 * math.sin(k * 2.3 + seed + i); L.append([(c + x + s_, v, z) for x, z, s_ in ((-q + e, 0, 0), (-q + e, .035, 0), (-.016 + tip, long - .030 - e, sag), (-.007 + tip, long - .006 - e, sag), (.007 + tip, long - .006 - e, sag), (.016 + tip, long - .030 - e, sag), (q - e, .035, 0), (q - e, 0, 0))])
        p, f = loft(L); p = np.array(p); p = np.c_[-p[:, 1], p[:, 0], p[:, 2]] if across else p; t.add((p, f), 'foam', sharp=50)
for n in range(2): wedges(f'wedge_up_{n}', 3 + 7 * n, False); wedges(f'wedge_across_{n}', 5 + 7 * n, True)
t = Thing('meter_stand'); t.add(lathe([(0, 0), (.20, 0), (.21, .012), (.20, .030), (.09, .055), (.045, .075), (.034, .11)], 28), 'gun_paint', sharp=50); t.add(tube([(0, .08, 0), (0, .74, 0)], .030, 14), 'cell_steel', fine=.3); t.add(tube([(0, .70, 0), (0, 1.12, 0)], .023, 14), 'gun_steel', fine=.3)
t.add(lathe([(.031, .69), (.043, .70), (.043, .765), (.024, .78)], 18), 'gun_paint', sharp=40); t.add(tube([(.04, .73, 0), (.085, .73, 0)], .008, 8), 'gun_steel'); t.add(moved(lathe([(0, 0), (.020, .004), (.020, .020), (0, .026)], 8, axis='x'), (.083, .73, 0)), 'bakelite', sharp=30)
t.add(tube(curve([(-.02, 1.08, .03), (-.10, .8, .06), (-.05, .4, .05), (-.12, .07, .10), (-.34, .012, .16), (-.7, .010, .12)], 7), .008, 7), 'ink_dull')

# ---------------------------------------------------------------- what came up through the floor of the tank: from its middle outwards, thick to thin, each with others out of it
t = Thing('roots')
def root(p, a, long, r, seed, deep=0):
    n = 13; L, R = [], []; h = .30 * rnd(seed) + .10 if not deep else .02
    for k in range(n):
        u = k / (n - 1); a += .30 * (rnd(seed + k * 1.3) - .5); p = p + A(math.cos(a), 0, math.sin(a)) * long / n
        L.append((p[0], h * math.sin(PI * min(1, u * 1.25 + .2)) * (1 - u) + r * (1 - u) * .7 + .008 + .03 * (rnd(seed + k * 2.1) - .5) * (1 - u), p[2])); R.append(r * (1 - .86 * u) * (1 + .30 * (rnd(seed + 5 * k) - .5)))
        if deep < 2 and k in (3, 6, 9) and rnd(seed + k * 3.7) > .28: root(np.array([p[0], 0, p[2]]), a + (.7 if rnd(seed + k) > .5 else -.7), long * (.44 - .02 * k), r * .5 * (1 - .5 * u), seed + 31 * k, deep + 1)
    c = np.array(L); m = 2 if deep < 2 else 1; t.add(tube(curve(c, m), np.interp(np.linspace(0, 1, (n - 1) * m + 1), np.linspace(0, 1, n), R), 9 if not deep else 5, squash=.86), 'root', sharp=75)
for i in range(9): a = i / 9 * TAU + .3 * rnd(i + 2); root(A(.25 * math.cos(a), 0, .25 * math.sin(a)), a, 1.9 + 2.1 * rnd(i + 40), .085 - .02 * rnd(i + 60), 100 + 17 * i)

# what those desks turn to whoever comes in: panels that come off, slots, a plug as thick as an arm. The back of a desk is at z = 0, looking towards +z
t = Thing('desk_back')
for i in range(3):
    x = -.86 + .86 * i; t.add(loft([front(rect(k, .335 - (.405 - k), .02, 3), z, (x, .47)) for k, z in ((.405, 0), (.405, .010), (.398, .015), (.375, .015), (.368, .011))]), 'lab_dark' if i == 1 else 'lab_paint', sharp=30, fine=.3)
    for a in (-.375, .375):
        for b in (-.305, .305): t.add(lathe([(.012, .013), (.011, .019), (.004, .021), (.004, .018), (0, .018)], 9, (x + a, .47 + b, 0), 'z'), 'galvanised', sharp=50)
    if i != 1:
        for k in range(9): y = .30 + .042 * k; t.add(([(x - .24, y, .012), (x + .24, y, .012), (x + .24, y + .010, .027), (x - .24, y + .010, .027), (x + .24, y + .024, .012), (x - .24, y + .024, .012)], [(0, 1, 2, 3), (3, 2, 4, 5), (0, 3, 5), (1, 4, 2)]), 'lab_paint', sharp=20, one=(0, 0, 1)); t.add(box(x - .23, x + .23, y - .008, y, .0112, .0120), 'ink')
t.add(lathe([(.085, .010), (.085, .035), (.066, .040), (.066, .10), (.072, .104), (.072, .150), (.040, .185), (.030, .21)], 22, (0, .34, 0), 'z'), 'gun_steel', sharp=35); t.add(tube(curve([(0, .34, .19), (0, .33, .28), (.03, .14, .36), (.10, .02, .46), (.28, .018, .60), (.55, .018, .66)], 7), .024, 9), 'ink_dull')
t.add(loft([front(rect(.12, .05, .006, 2), z, (0, .66)) for z in (.011, .0145)]), 'plate', sharp=35)
t.add(tube([(-1.24, .855, .0), (-1.24, .855, .035), (1.24, .855, .035), (1.24, .855, .0)], .011, 8), 'cell_steel', fine=.4)

NAMED = 'desk_back column beam_nave beam_plant beam_tank lookout rail_ledge rail_slope nosing fuel_pipe main_pipe shaft hill_table hill_house hill_pin chart_frame wedge_up_0 wedge_up_1 wedge_across_0 wedge_across_1 meter_stand roots'.split()
