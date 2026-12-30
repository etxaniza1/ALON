"""The largest of what is under the cellar, for tools/models/rift.ts: a ring and what stood in front of it, three gates one after another, a floor to fight on, a room to learn in. Run: python tools/blender/rift.py [outdir names...]"""
import math, os
from kit import *
from joinery import plate_, ring, run
from school_walls import mould, screw
from park import PARK, ball
from home import HOME
from lab import PI, S as LAB, SUITS, crystal, flat, ink, rnd, stamp, suit, vine
from search_rooms import ROOMS, bolt

RIFT = {
    'hull': dict(color='#39423f', pattern=45, gloss=.45), 'hull_pale': dict(color='#8c9893', pattern=45, gloss=.4), 'hull_edge': dict(color='#aab2b1', pattern=18, gloss=.75), 'coil': dict(color='#b0683a', pattern=18, gloss=.75), 'coil_burnt': dict(color='#3a2a22', pattern=18, gloss=.35), 'scorch': dict(color='#4d463c', gloss=.05), 'scorch_pale': dict(color='#6b6254', gloss=.05), 'soot': dict(color='#1a1918', gloss=.05), 'ring_glass': dict(color='#8f9f9c', gloss=1.), 'ring_lit': dict(color='#e7f3ff', lampGlow=1.),
    'rubber_': dict(color='#1e1f20', gloss=.25), 'cable_red': dict(color='#6f221b', gloss=.35), 'hazard': dict(color='#c79a28', pattern=45, gloss=.4), 'pad_hide': dict(color='#4a3428', pattern=24, gloss=.4), 'rebar': dict(color='#6a4632', pattern=9), 'broken': dict(color='#9b9a92', pattern=10), 'dial_face': dict(color='#e8e2cf', gloss=.4, lampGlow=.2), 'eye_glass': dict(color='#0c0f12', gloss=1.),
    'pad_cloth': dict(color='#5c6a55', pattern=17, gloss=.1), 'brick_a': dict(color='#8f4f3a', pattern=10), 'brick_b': dict(color='#7a4030', pattern=10), 'brick_c': dict(color='#a0654c', pattern=10), 'flag_cloth': dict(color='#d8cfb8', pattern=17), 'ply_': dict(color='#cfa873', pattern=16, gloss=.15), 'cut_grey': dict(color='#59605f', pattern=46, gloss=.15), 'cut_pale': dict(color='#d8d2c0', pattern=46, gloss=.15), 'cut_line': dict(color='#ece7d8'), 'bagcloth': dict(color='#8d7d5a', pattern=17), 'log_': dict(color='#7a6248', pattern=16, gloss=.05), 'net_rope': dict(color='#6b6350', pattern=17), 'score_off': dict(color='#4a4f4e', gloss=.7), 'score_on': dict(color='#ffc56e', lampGlow=1.), 'score_board': dict(color='#23302c', pattern=45, gloss=.3),
    'wood_study': dict(color='#7a4a28', pattern=16, gloss=.35), 'wood_deep': dict(color='#55341e', pattern=16, gloss=.35), 'book_a': dict(color='#7d2a22', gloss=.2), 'book_b': dict(color='#2f4a3a', gloss=.2), 'book_c': dict(color='#33425e', gloss=.2), 'book_d': dict(color='#a07b3f', gloss=.2), 'book_e': dict(color='#4a3a34', gloss=.2), 'leafs': dict(color='#e6dcc2'), 'sea': dict(color='#6f98a4', gloss=.6), 'land': dict(color='#b39a5c', gloss=.5), 'shade_green': dict(color='#2f7a55', gloss=.8, lampGlow=.22), 'bulb_warm': dict(color='#fff0cf', lampGlow=1.), 'brass_': dict(color='#b08d4a', pattern=18, gloss=.7),
    'linen_screen': dict(color='#e9e6da', pattern=17), 'beam_white': dict(color='#fff6df', lampGlow=.8), 'slide_ink': dict(color='#2e2a26', lampGlow=.05), 'slide_sun': dict(color='#e8b24a', lampGlow=.75), 'slide_green': dict(color='#8aa05c', lampGlow=.5), 'slide_grey': dict(color='#a59d8c', lampGlow=.45),
}
S = {**LAB, **ROOMS, **HOME, **PARK, **RIFT}
made = []
def new(name): made.append(name); return Thing(name)
def blank(t, half, z, at, st='ink', w=.012):
    """The sign that is no sign: a square, and nothing in it."""
    for q in ((-half, half, half - w, half), (-half, half, -half, -half + w), (-half, -half + w, -half, half), (half - w, half, -half, half)): t.add(box(at[0] + q[0], at[0] + q[1], at[1] + q[2], at[1] + q[3], z, z + .002), st)
def studs(t, pts, st='hull_edge', r=.016):
    """Heads of bolts on a face that looks to +z."""
    for x, y, z in pts: t.add(lathe([(r, 0), (r * .9, r * .5), (0, r * .75)], 8, (x, y, z), 'z'), st, sharp=60)

# ---------------------------------------------------------------- the ring. Its middle at 0, half as wide as R, and it is looked through along z. Gone from 38 to 74 degrees, where it burst outwards
R = 2.75; G0, G1 = math.radians(38), math.radians(74)
def arc(t, a0, a1, r0, r1, z, st, bevel=.02, n=None, bend=None, soft=2):
    n = n or max(3, int(abs(a1 - a0) / .075)); L = []
    for a in np.linspace(a0, a1, n):
        k = bend(a) if bend else 0; L.append([((r + k) * math.cos(a), (r + k) * math.sin(a), v + k * .5) for r, v in ((r0, -z), (r1, -z), (r1, z), (r0, z))])
    t.add(loft(L), st, bevel, soft, sharp=32, fine=.55)
t = new('ring_big'); out = lambda a: .34 * max(0, 1 - abs(a - G0) / .30) ** 2 if a <= G0 else 0; out2 = lambda a: .26 * max(0, 1 - abs(a - G1) / .26) ** 2
spans = [(math.radians(a), math.radians(b)) for a, b in ((-270, -232), (-230, -192), (-190, -152), (-150, -112), (-110, -72), (-70, -32), (-30, 5))]      # seven plates that are whole
for a, b in spans: arc(t, a + TAU if a < -PI else a, b + TAU if a < -PI else b, R + .02, R + .46, .34, 'hull')
arc(t, math.radians(7), G0, R + .02, R + .46, .34, 'hull', bend=out); arc(t, G1, math.radians(90 - 1), R + .02, R + .46, .34, 'hull', bend=lambda a: .26 * max(0, 1 - abs(a - G1) / .26) ** 2)
arc(t, G1, TAU + G0, R - .05, R + .04, .22, 'hull_edge', .01, bend=lambda a: (.20 * max(0, 1 - (a - G1) / .2) ** 2 if a < 3 else .26 * max(0, 1 - (TAU + G0 - a) / .22) ** 2))
arc(t, G1 + .16, TAU + G0 - .2, R + .44, R + .56, .12, 'hull_pale', .012)
for i in range(38):      # wound with copper all the way round; blackened next to where it went
    a = G1 + .09 + i * (TAU - (G1 - G0) - .18) / 37; near = min(a - G1, TAU + G0 - a); k = .34 * max(0, 1 - near / .3) ** 2
    if i % 5 == 2: continue
    t.add(loft([[((r + k) * math.cos(a + q), (r + k) * math.sin(a + q), v + k * .5) for r, v in ((R - .02, -.40), (R + .50, -.40), (R + .50, .40), (R - .02, .40))] for q in np.linspace(-.032, .032, 3)]), 'coil_burnt' if near < .42 else 'coil', .02, 2, sharp=35)
for i in range(8):      # where its lamps are
    a = math.radians(90 + 22 + i * 40.5); x, y = (R + .24) * math.cos(a), (R + .24) * math.sin(a); t.add(moved(lathe([(.15, .33), (.15, .39), (.12, .41), (.10, .39)], 24, axis='z'), (x, y, 0)), 'hull_edge', sharp=40); t.add(moved(lathe([(.105, .385), (.06, .405), (0, .41)], 22, axis='z'), (x, y, 0)), 'ring_glass', one=(0, 0, 1))
for a0 in (G0, G1):      # what sticks out where it is torn
    for j in range(7):
        q = rnd(j * 3 + a0 * 9); s = 1 if a0 == G0 else -1; r = R + .05 + .42 * q; z = -.24 + .08 * j; k = .3; d = lambda u: a0 + s * u
        t.add(tube(curve([((r + k) * math.cos(d(-.05)), (r + k) * math.sin(d(-.05)), z + .14), ((r + k + .05) * math.cos(d(.04)), (r + k + .05) * math.sin(d(.04)), z + .18), ((r + k + .16 * q) * math.cos(d(.10 + .05 * q)), (r + k + .16 * q) * math.sin(d(.10 + .05 * q)), z + .30 + .2 * q)], 4), .013 + .012 * q, 7), ('coil_burnt', 'rubber_', 'coil')[j % 3])
for s in (-1, 1):      # what it stands in
    for z in (-.95, .95):
        t.add(loft([[(s * x + u, y, z * k) for u in (-.09, .09)] + [(s * x + u, y, z * k + (.14 if z > 0 else -.14)) for u in (.09, -.09)] for x, y, k in ((1.95, -3.28, 1.2), (2.05, -2.6, .86), (2.42, -1.55, .42))]), 'hull', .015, 2, sharp=30, fine=.4)
    t.add(box(s * 1.95 - .30, s * 1.95 + .30, -3.30, -3.22, -1.5, 1.5), 'hull', .012, 2, fine=.4); [bolt(t, (s * 1.95 + a, -3.22, b), .03) for a in (-.22, .22) for b in (-1.4, -.6, .6, 1.4)]
t.add(loft([[(x, y, z) for y, z in ((-3.30, -.70), (-3.30, .70), (-2.98, .52), (-2.98, -.52))] for x in (-1.6, 1.6)]), 'hull', .02, 2, sharp=30, fine=.4)
t = new('ring_lamp'); t.add(lathe([(.106, .004), (.06, .028), (0, .034)], 22, (0, 0, .385), 'z'), 'ring_lit', one=(0, 0, 1))
t = new('ring_piece'); arc(t, PI / 2 - .30, PI / 2 + .30, R + .02, R + .46, .34, 'hull', bend=lambda a: .10 * abs(a - PI / 2) / .3); arc(t, PI / 2 - .27, PI / 2 + .29, R - .05, R + .04, .22, 'hull_edge', .01)
for i in range(4): a = PI / 2 - .21 + .14 * i; t.add(loft([[(r * math.cos(a + q), r * math.sin(a + q), v) for r, v in ((R - .02, -.40), (R + .50, -.40), (R + .50, .40), (R - .02, .40))] for q in (-.032, 0, .032)]), 'coil_burnt', .02, 2, sharp=35)
t.parts = [(p - A(0, R + .22, 0), n, f, m) for p, n, f, m in t.parts]
# three cables from it to what stood before it, along the floor: from z = 0 to z = -3, 2.4 wide at the ring
t = new('floor_cables')
for i in range(7):
    s = -1 if i < 3 else 1; x = (-.62, -.44, -.28, .24, .40, .55, .70)[i]; w = 1.1 + .22 * (i % 4); r = (.055, .035, .045)[i % 3]
    t.add(tube(curve([(s * w, .30, .1), (s * (w + .1), r + .02, -.35), (x + s * .25 + .08 * math.sin(i * 5), r, -1.1), (x + .12 * math.sin(i * 3 + 1), r, -1.9), (x * .8, r, -2.45), (x * .6, .16, -2.62)], 9), r, 9), ('rubber_', 'cable_red', 'rubber_', 'rubber_')[i % 4], fine=.4)
for z in (-.9, -1.75): t.add(loft([[(x, y, z + q) for x, y in ((-1.0, 0), (1.0, 0), (.92, .10), (-.92, .10))] for q in (-.05, .05)]), 'hull_edge', .006, 1, sharp=30, fine=.4)

# ---------------------------------------------------------------- what stood in front of it: eight-sided, .42 high, 1.5 across; a square on it, a place for each foot, and what held whoever was up there. They look to -z, their back to the ring
t = new('plinth'); oct_ = lambda r, y: [(r * math.cos(a), y, -r * math.sin(a)) for a in (np.arange(8) + .5) / 8 * TAU]
t.add(loft([oct_(r, y) for r, y in ((.98, 0), (.98, .10), (.86, .13), (.82, .13), (.78, .40), (.80, .42))]), 'hull', .008, 2, sharp=25, fine=.35)
t.add(loft([oct_(r, y) for r, y in ((.74, .418), (.74, .432), (.72, .434))]), 'hull_edge', .002, 1, sharp=25, fine=.3); q = Thing('_b'); blank(q, .43, 0, (0, 0), 'soot', .035); Thing.all.pop('_b')
for p, n, f, m in q.parts: t.parts.append((np.c_[p[:, 0], p[:, 2] + .434, -p[:, 1]], np.c_[n[:, 0], n[:, 2], -n[:, 1]], f, m))
for s in (-1, 1):      # under the feet: small ones
    sole = [(s * .12 + .045 * (1 + .25 * math.sin(b)) * math.cos(b), .115 * math.sin(b)) for b in np.arange(26) / 26 * TAU]; t.add(loft([[(x, y, z) for x, z in sole] for y in (.434, .4365)]), 'coil', .0005, 1, sharp=50)
    t.add(loft([[(s * .56 + a, y, b + .30) for a, b in ((-.05, -.05), (.05, -.05), (.05, .05), (-.05, .05))] for y in (.42, 1.62)]), 'hull', .008, 2, sharp=30, fine=.3)      # a post on each side, and the arm that shut
    t.add(tube(curve([(s * .56, 1.02, .30), (s * .50, 1.02, .06), (s * .36, 1.02, -.02)], 5), .024, 9), 'hull_edge'); t.add(tube([(s * .30 + .052 * math.cos(b), 1.02 + .052 * math.sin(b), -.02) for b in np.linspace(.5, TAU - .5, 20) + (0 if s < 0 else PI)], .013, 8, 2.), 'hull_edge', sharp=70)
    t.add(tube(curve([(s * .56, .62, .30), (s * .40, .60, .20), (s * .20, .56, .13)], 5), .020, 9), 'hull_edge'); t.add(tube([(s * .15 + .056 * math.cos(b), .55, .07 + .056 * math.sin(b)) for b in np.linspace(.6, TAU - .6, 20) + (0 if s < 0 else PI)], .013, 8, 2.), 'hull_edge', sharp=70)
    for y in (.75, 1.25): t.add(moved(lathe([(.03, 0), (.03, .02), (0, .026)], 12, axis='x'), (s * .612, y, .30), (0, 0 if s > 0 else PI, 0)), 'hazard', sharp=50)
t.add(loft([[(a, y, z) for a, z in ((-.62, .24), (.62, .24), (.62, .36), (-.62, .36))] for y in (1.60, 1.70)]), 'hull', .010, 2, sharp=30, fine=.3)
t.add(moved(cushion(.10, .12, .035, (0, 0, 0), 3.4, 30, 8), (0, 1.38, .21)), 'pad_hide', sharp=80); t.add(tube([(0, 1.38, .23), (0, 1.65, .30)], .018, 8), 'hull_edge')
t.add(tube([(.19 * math.cos(b), 1.76 + .02, .28 + .19 * math.sin(b)) for b in np.arange(30) / 30 * TAU], .022, 9, 1.5, cap='loop'), 'coil', sharp=70); [t.add(tube(curve([(s * .10, 1.70, .33), (s * .16, 1.95, .42), (s * .30, 1.60, .50), (s * .34, .8, .48), (s * .3, .42, .55)], 6), .018, 8), 'cable_red' if s > 0 else 'rubber_') for s in (-1, 1)]

# ---------------------------------------------------------------- what is still where it was thrown: pieces of floor and wall, none of them on the ground. Their middle at 0
def lump(name, k, seed, bars=2):
    t = new(name); rng = np.random.default_rng(seed); L = []; m = 7; hy = k * (.24 + .16 * rng.random()); shape = [(math.cos(a) * k * (.62 + .38 * rng.random()), math.sin(a) * k * (.45 + .35 * rng.random())) for a in np.arange(m) / m * TAU]
    for y, s in ((-hy, .82), (-hy * .3, 1.), (hy * .5, .96), (hy, .80)): L.append([(x * s + .05 * k * rng.normal(), y + .05 * k * rng.normal(), z * s + .05 * k * rng.normal()) for x, z in shape])
    t.add(loft(L), 'broken', .006 * (1 + k), 1, sharp=20, fine=.25)
    for i in range(bars): a = rng.random() * TAU; t.add(tube(curve([(0, 0, 0), (math.cos(a) * k * .8, .03, math.sin(a) * k * .6), (math.cos(a) * k * 1.35, .10 * rng.normal() * k, math.sin(a) * k * 1.1)], 4), .009, 6), 'rebar')
for i, (k, b) in enumerate(((.52, 3), (.34, 2), (.24, 1), (.13, 0), (.42, 2))): lump(f'lump_{i}', k, 40 + i, b)
# how it went across the floor: burnt, in rays, further to one side. From the middle of the ring, R 6
t = new('burst')
for i in range(110):
    a = i / 110 * TAU + .05 * math.sin(i * 7); l = (1.2 + 4.2 * rnd(i * 5.3) ** 1.5) * (1.1 if math.sin(a) > -.3 else .6); r0 = .9 + 1.7 * rnd(i * 2.1); w = .02 + .085 * rnd(i * 3.7) ** 1.6; c, s = math.cos(a), math.sin(a)
    P = [(r0, 0), (r0 + .22 * l, -w), (r0 + .5 * l, -w * .55), (r0 + l, 0), (r0 + .55 * l, w * .4), (r0 + .25 * l, w * .9)]; flat(t, [(c * x - s * y, s * x + c * y) for x, y in P], .001 + .0002 * (i % 5), .002 + .0002 * (i % 5), ('scorch', 'scorch_pale')[i % 2])
# over it: what carried it all, 7 long along x, and what still hangs from there
t = new('gantry')
for z in (-.5, .5):
    for y in (0, .7): t.add(box(-3.6, 3.6, y - .05, y + .05, z - .05, z + .05), 'hull', .006, 1, fine=.5)
    for i in range(12): x = -3.6 + .6 * i; t.add(tube([(x, 0 if i % 2 else .7, z), (x + .6, .7 if i % 2 else 0, z)], .022, 6), 'hull_pale')
for i in range(7): x = -3.6 + 1.2 * i; t.add(box(x - .03, x + .03, -.03, .03, -.5, .5), 'hull', .004, 1, fine=.4)
for i, (x, l) in enumerate(((-2.6, 1.6), (-1.9, 2.4), (-.4, 1.1), (1.2, 2.9), (1.5, 2.2), (2.8, 1.4))): t.add(tube(curve([(x, 0, .2 - .1 * (i % 3)), (x + .06, -l * .5, .2), (x - .04, -l * .9, .1), (x + .10, -l, .05)], 6), .022 + .01 * (i % 2), 8), 'rubber_' if i % 3 else 'cable_red', fine=.4)
t.add(lathe([(.02, -.75), (.10, -.72), (.14, -.60), (.14, -.10), (.05, -.05), (.05, 0)], 18), 'hull', sharp=40)
t = new('ledge_rail')      # two metres of it along x, 1.05 high, one post at 0
t.add(tube([(0, .52, 0), (2, .52, 0)], .017, 9, cap=False), 'galvanised', fine=.5); t.add(tube([(0, 1.05, 0), (2, 1.05, 0)], .022, 10, cap=False), 'galvanised', fine=.5); t.add(tube([(0, 0, 0), (0, 1.05, 0)], .020, 9), 'galvanised', fine=.4); t.add(box(-.06, .06, 0, .012, -.06, .06), 'galvanised', .002, 1)
t = new('blast_wall')      # they stood behind this, 2.6 wide and 2 high, and looked through a slit. Its front looks to +z
[t.add(box(*q, -.06, .06), 'hull_pale', fine=.4) for q in ((-1.3, 1.3, 0, 1.38), (-1.3, 1.3, 1.62, 2.0), (-1.3, -1.1, 1.38, 1.62), (1.1, 1.3, 1.38, 1.62))]; t.add(box(-1.1, 1.1, 1.38, 1.62, -.012, .012), 'eye_glass', fine=.4)
for s in (-1, 1): t.add(loft([[(s * 1.1 + q, y, z) for y, z in ((0, -.06), (1.3, -.06), (.0, -.75))] for q in (-.025, .025)]), 'hull', .005, 1, sharp=30, fine=.4)
studs(t, [(x, y, .06) for x in np.linspace(-1.2, 1.2, 9) for y in (.10, 1.90)]); t.add(moved(box(-1.28, 1.28, -.05, .05, .061, .063), (0, .72, 0)), 'hazard', fine=.4)
for i, (x, y) in enumerate(((-.7, 1.1), (.3, .5), (.9, 1.25), (.5, 1.8), (-.2, .3))): t.add(moved(lathe([(.10 + .05 * rnd(i), 0), (.05, .001), (0, .002)], 9, axis='z'), (x, y, .064)), 'soot', one=(0, 0, 1))      # and it was as well that they did
t = new('heart_lamp')      # over it all, in a cage
t.add(lathe([(.05, .55), (.05, .16), (.20, .12), (.22, .04), (.20, .03)], 26), 'hull', sharp=40); t.add(lathe([(0, -.34), (.10, -.32), (.165, -.22), (.175, -.08), (.16, .03)], 26), 'red_lamp', sharp=80)
for i in range(6): a = i * TAU / 6; t.add(tube(curve([(.20 * math.cos(a), .04, .20 * math.sin(a)), (.21 * math.cos(a), -.18, .21 * math.sin(a)), (.12 * math.cos(a), -.36, .12 * math.sin(a)), (0, -.40, 0)], 5), .008, 6), 'galvanised')
t.add(tube([(.212 * math.cos(b), -.16, .212 * math.sin(b)) for b in np.arange(30) / 30 * TAU], .007, 6, cap='loop'), 'galvanised', sharp=70)

# the way in to it: 5.2 wide, 3.2 high, through a wall .2 thick and more; and what shut it, which went outwards
t = new('core_frame')
for s in (-1, 1): t.add(box(*sorted((s * 2.60, s * 2.50)), 0, 3.2, -.16, .16), 'hull', fine=.4); [t.add(box(*sorted((s * 2.50, s * 2.94)), 0, 3.52, *sorted((f * .10, f * .17))), 'hull_pale', .008, 1, fine=.4) for f in (-1, 1)]
t.add(box(-2.6, 2.6, 3.10, 3.2, -.16, .16), 'hull', fine=.4); [t.add(box(-2.94, 2.94, 3.10, 3.54, *sorted((f * .10, f * .175))), 'hazard', .008, 1, fine=.4) for f in (-1, 1)]; t.add(box(-2.6, 2.6, -.01, .008, -.16, .16), 'hull_edge', fine=.4)
for s in (-1, 1):
    q = Thing('_p'); studs(q, [(s * 2.72, y, 0) for y in np.arange(.25, 3.3, .42)], r=.024); Thing.all.pop('_p'); [t.put(q, (0, 0, f * .172), 0 if f > 0 else PI) for f in (-1, 1)]
    for y in (.5, 2.5): t.add(moved(box(-.14, .14, -.16, .16, 0, .05), (s * 2.42, y, -.12), (0, -s * .5, .1 * s)), 'hull_edge', .01, 1)
def leaf_big(t, bend, k=1):
    q = dict(bend=bend); t.add(box(-1.27, 1.27, 0, 3.06, -.06, .06), 'hull_pale', .012, 1, fine=.2, **q)
    for z, f in ((.06, 1), (-.06, -1)): [t.add(box(-1.2, 1.2, y - .08, y + .08, *sorted((z, z + f * .05))), 'hull', .008, 1, fine=.2, **q) for y in (.35, 1.5, 2.7)]
    P = suit('hearts', .42); t.add(loft([[(x, y + 2.1, z) for x, y in P] for z in (.055, .078)]), 'red_paint' if 'red_paint' in S else 'suit_red', sharp=40, fine=.12, **q)
def blow(P): Q = P.copy(); Q[:, 2] += .55 * np.exp(-((P[:, 0] - .5) ** 2 + (P[:, 1] - 1.4) ** 2) / .9) + .12 * np.sin(P[:, 0] * 2.2 + P[:, 1]); return Q
t = new('core_leaf'); leaf_big(t, blow)

# ---------------------------------------------------------------- three gates, one after another, 4 wide and 3.4 high, with a hole 1.6 by 2.25 in each; what goes up in them; and the last, that did not
t = new('bulkhead'); W, H, h, T = 2., 3.4, .80, .16
[t.add(box(*q, -T, T), 'hull', fine=.35) for q in ((-W, -h, 0, H), (h, W, 0, H), (-h, h, 2.25, H))]
for z, f in ((T, 1), (-T, -1)):
    for a in range(2):
        s = 1 if a else -1; t.add(box(*sorted((s * (h + .02), s * (h + .22))), 0, 2.45, *sorted((z, z + f * .05))), 'hull_pale', .008, 2, fine=.35); t.add(box(*sorted((s * 1.55, s * 1.70))
            , 0, H, *sorted((z, z + f * .07))), 'hull_pale', .008, 1, fine=.4)
    t.add(box(-h - .22, h + .22, 2.27, 2.52, *sorted((z, z + f * .055))), 'hazard', .008, 2, fine=.3)
    q = Thing('_p'); q.add(loft([front(rect(.17, .17, .01, 3), v) for v in (0, .006)]), 'plate', .002, 1); blank(q, .115, .0062, (0, 0)); studs(q, [(a, b, .006) for a in (-.145, .145) for b in (-.145, .145)], r=.008); Thing.all.pop('_p'); t.put(q, (0, 2.86, z), 0 if f > 0 else PI)
    q = Thing('_p'); studs(q, [(x, y, 0) for x in (-1.88, -1.40, 1.40, 1.88) for y in np.arange(.2, 3.3, .44)], r=.022); Thing.all.pop('_p'); t.put(q, (0, 0, z), 0 if f > 0 else PI)
def slab(t, bend=None):
    k = dict(bend=bend); t.add(box(-.86, .86, .01, 2.33, -.07, .07), 'hull_pale', .012, 2, fine=.14, **k)
    for z, f in ((.07, 1), (-.07, -1)):
        for y in (.35, 1.17, 1.99): t.add(box(-.80, .80, y - .07, y + .07, *sorted((z, z + f * .035))), 'hull', .008, 1, fine=.14, **k)
        for q in ((-.28, .28, 1.70, 1.735), (-.28, .28, 1.215 - .0, 1.25), (-.28, -.245, 1.215, 1.735), (.245, .28, 1.215, 1.735)): t.add(box(*q, *sorted((z, z + f * .004))), 'soot', fine=.14, **k)
t = new('gate_slab'); slab(t)
# struck from the other side, more than once, until it gave
hits = ((.12, 1.35, .42, .34), (-.30, .85, .26, .24), (.36, 1.80, .22, .24), (.05, .55, .16, .2))
def give(P): Q = P.copy(); d = sum(k * np.exp(-((P[:, 0] - x) ** 2 + (P[:, 1] - y) ** 2) / (2 * r * r)) for x, y, k, r in hits); Q[:, 2] -= d + .25 * np.clip(P[:, 0], 0, 1) ** 2; Q[:, 0] -= .10 * d; return Q
t = new('gate_torn'); slab(t, give)
t = new('gate_scars')      # and what it hung in: bent out, on the side towards whoever comes. The edges of a hole 1.6 by 2.25
for s in (-1, 1):
    for i in range(6): y = .3 + .36 * i + .1 * rnd(i + s); q = .10 + .16 * rnd(i * 3 + s); t.add(loft([[(s * .82, y - .13, -.20), (s * .82, y + .13, -.20), (s * (.82 - q * .3), y + .04, -.22 - q), (s * (.82 - q * .3), y - .05, -.22 - q)], [(s * .84, y - .13, -.215), (s * .84, y + .13, -.215), (s * (.84 - q * .3), y + .04, -.235 - q), (s * (.84 - q * .3), y - .05, -.235 - q)]]), 'hull_edge', .002, 1, sharp=25)
t = new('count_dial')      # how many there are between two gates: none, one, two, and more than that. Its back at z = 0
t.add(lathe([(.34, -.09), (.34, .05), (.32, .075), (.295, .075), (.29, .05)], 40, (0, 0, 0), 'z'), 'hull_edge', sharp=35); t.add(lathe([(.292, .048), (0, .048)], 38, (0, 0, 0), 'z'), 'dial_face', one=(0, 0, 1)); t.add(lathe([(.03, .048), (.03, .07), (0, .075)], 16, (0, -.09, 0), 'z'), 'hull', sharp=50)
for i in range(4):
    a = PI * (.80 - .20 * i * 1.0); c, s = math.cos(a), math.sin(a); t.add(moved(box(-.004, .004, .235, .272, .0485, .0495), (0, -.09, 0), (0, 0, a - PI / 2)), 'ink')
    for j in range(max(1, i)):      # that many, as marks; for none, a ring
        x, y = .20 * c + (j - (i - 1) / 2) * .026, -.09 + .20 * s
        if i: t.add(box(x - .005, x + .005, y - .028, y + .028, .0485, .0495), 'ink')
        else: t.add(tube([(x + .018 * math.cos(b), y + .022 * math.sin(b), .049) for b in np.arange(18) / 18 * TAU], .0035, 5, cap='loop'), 'ink')
t.add(moved(box(-.05, .05, -.012, .012, .0485, .0495), (0, .18, 0)), 'needle')
t = new('count_needle'); t.add(loft([[(x, y, z) for x, y in ((-.009, -.05), (.009, -.05), (.0025, .245), (-.0025, .245))] for z in (.056, .060)]), 'needle')
t = new('gate_button'); t.add(lathe([(.16, 0), (.16, .02), (.05, .04), (.042, .07), (.042, .92)], 22), 'hull', sharp=40, fine=.3); t.add(moved(box(-.13, .13, -.10, .10, -.05, .05), (0, 1.0, .02), (-.5, 0, 0)), 'hull_pale', .012, 2); t.add(moved(lathe([(.075, .05), (.075, .065), (.055, .068)], 24, axis='z'), (0, 1.0, .02), (-.5, 0, 0)), 'hazard', sharp=40); t.add(moved(lathe([(.052, .05), (.052, .085), (.044, .095), (0, .098)], 22, axis='z'), (0, 1.0, .02), (-.5, 0, 0)), 'suit_red', sharp=50)
t = new('stand_plate')      # to be weighed on, and looked at from all sides
t.add(box(-.62, .62, 0, .035, -.62, .62), 'hull_edge', .006, 2, fine=.3); [t.add(box(-.56, .56, .035, .037, z - .012, z + .012), 'rubber_', fine=.4) for z in np.linspace(-.5, .5, 11)]; [t.add(box(*q, .036, .0385, *z), 'hazard', fine=.3) for q, z in (((-.62, .62), (.56, .62)), ((-.62, .62), (-.62, -.56)))]
t = new('watch_eye')      # on a wall: a lens on a bracket, and it looks down. Its back at z = 0
t.add(box(-.07, .07, -.10, .10, 0, .02), 'hull', .004, 1); t.add(tube([(0, .02, .02), (0, .03, .16)], .018, 8), 'hull_edge'); q = Thing('_e'); q.add(box(-.075, .075, -.065, .065, -.13, .13), 'hull_pale', .014, 2, fine=.2); q.add(lathe([(.055, .13), (.058, .20), (.048, .20), (.044, .15)], 20, (0, 0, 0), 'z'), 'hull', sharp=40); q.add(lathe([(.045, .155), (.02, .172), (0, .175)], 18, (0, 0, 0), 'z'), 'eye_glass', one=(0, 0, 1)); q.add(ball(.010, (.05, .05, .132), 8), 'eye_red'); Thing.all.pop('_e')
c, s = math.cos(.5), math.sin(.5); M = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); [t.parts.append((p @ M.T + A(0, .02, .24), n @ M.T, f, m)) for p, n, f, m in q.parts]
t = new('nozzles')      # along a wall, 2 long: what could be let in if it had to be
t.add(tube([(-1, 0, .06), (1, 0, .06)], .028, 9, cap=False), 'hazard', fine=.5); [t.add(moved(lathe([(.020, 0), (.020, -.06), (.045, -.12), (.040, -.122), (0, -.09)], 14), (x, 0, .06), (-.5, 0, 0)), 'hull_edge', sharp=40) for x in (-.6, 0, .6)]; [t.add(box(x - .02, x + .02, -.04, .04, 0, .06), 'hull', .003, 1) for x in (-.9, .3)]
t = new('pole_rack')      # to keep somebody at arm's length: three poles with a loop, and two shields. On a wall
t.add(box(-1.1, 1.1, 1.50, 1.60, 0, .03), 'wood_deep', .004, 1, fine=.3); t.add(box(-1.1, .1, .12, .20, 0, .12), 'wood_deep', .004, 1, fine=.3)
for i in range(3):
    x = -.95 + .36 * i; t.add(tube([(x, .20, .07), (x, 1.95, .07)], .016, 9), 'galvanised', fine=.4); t.add(tube([(x + .13 * math.sin(b), 2.09 - .15 * math.cos(b), .07) for b in np.linspace(.12, TAU - .12, 26)], .010, 7), 'hull_edge', sharp=70); t.add(box(x - .03, x + .03, 1.52, 1.58, .03, .095), 'hull', .003, 1); t.add(lathe([(.022, .7), (.022, .95)], 12, (x, 0, .07)), 'rubber_', sharp=40)
for x in (.36, .84): t.add(sheet(lambda u, v, x=x: (x + (u - .5) * .44, .55 + .98 * v, .10 + .07 * (1 - (2 * u - 1) ** 2)), 12, 8, .008), 'hull_pale', sharp=60, fine=.2); t.add(sheet(lambda u, v, x=x: (x + (u - .5) * .26, 1.24 + .12 * v, .118 + .07 * (1 - ((u - .5) * 1.18) ** 2)), 8, 2, .006), 'eye_glass', sharp=60)
# in the cell itself. A frame that stands in the middle of it, for somebody not tall; four chains, all of them cut; and bars before the glass
t = new('restraint')
for s in (-1, 1): t.add(loft([[(s * .62 + a, y, b) for a, b in ((-.05, -.06), (.05, -.06), (.05, .06), (-.05, .06))] for y in (0, 2.05)]), 'hull', .008, 2, sharp=30, fine=.3); t.add(box(s * .62 - .18, s * .62 + .18, 0, .03, -.45, .45), 'hull', .006, 1, fine=.3); t.add(tube([(s * .62, 1.2, 0), (s * .62, .03, -.42)], .026, 8), 'hull', fine=.4)
t.add(box(-.70, .70, 2.05, 2.15, -.06, .06), 'hull', .008, 2, fine=.3); t.add(moved(cushion(.16, .32, .045, (0, 0, 0), 4, 32, 9), (0, 1.0, -.02)), 'pad_hide', sharp=80); t.add(box(-.60, .60, .97, 1.03, -.075, -.045), 'hull_edge', .004, 1, fine=.3); t.add(moved(cushion(.10, .08, .04, (0, 0, 0), 4, 26, 7), (0, 1.48, -.01)), 'pad_hide', sharp=80); t.add(box(-.60, .60, 1.45, 1.50, -.075, -.045), 'hull_edge', .004, 1, fine=.3)
for y, w in ((1.18, .19), (.82, .18)): t.add(tube(curve([(-w, y, -.02), (-w * 1.35, y - .02, .06), (-w * 1.3, y - .16, .09), (-w * 1.4, y - .30, .07)], 5), .020, 7, .2), 'strap_hide'); t.add(tube(curve([(w, y, -.02), (w * 1.35, y - .03, .07), (w * 1.5, y - .20, .08)], 5), .020, 7, .2), 'strap_hide')
t = new('chain_cut')      # from a wall at z = 0, out and down, 1.3 long
P = curve([(0, 0, .03), (.02, -.16, .24), (-.03, -.62, .33), (.02, -1.02, .36), (.10, -1.25, .52)], 8); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = int(L[-1] / .052)
for i in range(n):
    a, b = [A(*[np.interp(L[-1] * v / n, L, P[:, j]) for j in range(3)]) for v in (i, i + 1)]; d = unit(b - a); u = unit(np.cross(d, A(1, .2, .1))); w = np.cross(d, u); side = u if i % 2 else w; m = (a + b) / 2; t.add(tube([m + d * .038 * math.cos(q) + side * .020 * math.sin(q) for q in np.arange(12) / 12 * TAU], .0072, 6, cap='loop'), 'gun_steel', sharp=70)
t.add(lathe([(.09, 0), (.09, .012), (.03, .02), (.03, .04), (0, .042)], 18, (0, 0, 0), 'z'), 'hull', sharp=40)
t = new('cage')      # 3.1 wide, 2.7 high, .3 before the glass, open in the middle where one goes in: from .42 to 1.5 of it
for x in [*np.arange(-1.5, .41, .16), 1.5]: t.add(tube([(x, 0, 0), (x, 2.70, 0)], .017, 8), 'hull', fine=.4)
for y in (.5, 1.35, 2.2): t.add(box(-1.55, .42, y - .03, y + .03, -.008, .008), 'hull', .002, 1, fine=.4)
t.add(box(-1.55, 1.55, 2.70, 2.78, -.04, .04), 'hull', .006, 1, fine=.4)

# ---------------------------------------------------------------- where they were taught to fight. What shoots, out of a hole in the wall: the hole at z = 0, its barrel along +z
t = new('cannon'); mould(t, .46, .36, [(.16, 0), (.16, .05), (.13, .08), (.02, .08), (0, .05), (0, -.05)], 'hull', (0, 0), fine=.3); t.add(panel(.46, .36, -.045, (0, 0), .3), 'soot', one=(0, 0, 1)); studs(t, [(s * .55, v * .45, .06) for s in (-1, 1) for v in (-1, 0, 1)], r=.02)
t.add(ball(.21, (0, 0, .03), 24), 'hull_pale', sharp=80); t.add(lathe([(.13, .15), (.14, .19), (.115, .24), (.105, .52), (.135, .54), (.135, .62), (.10, .62), (.088, .50), (0, .40)], 26, (0, 0, 0), 'z'), 'hull_edge', sharp=35); [t.add(lathe([(.112, z), (.125, z + .012), (.112, z + .024)], 24, (0, 0, 0), 'z'), 'coil', one='out') for z in (.30, .36, .42)]
t.add(tube(curve([(.30, -.36, .06), (.32, -.7, .10), (.30, -1.1, .06), (.31, -1.45, .07)], 6), .03, 8), 'rubber_', fine=.4)
t = new('cannon_lamp'); t.add(lathe([(.075, 0), (.07, .05), (.04, .085), (0, .09)], 20, (0, 0, 0), 'z'), 'red_lamp', sharp=80)      # over it, while it is not done
t = new('cannon_socket'); t.add(lathe([(.11, 0), (.11, .03), (.085, .04), (.08, .02), (0, .02)], 22, (0, 0, 0), 'z'), 'hull', sharp=40)
def person(n=44, k=1.):
    """Somebody, from the front and all of one piece: the outline, from the left foot round to the right."""
    H = [(.13, 0), (.15, .42), (.165, .80), (.19, .95), (.20, 1.05), (.245, 1.02), (.285, .80), (.335, .80), (.325, 1.10), (.285, 1.36), (.22, 1.45), (.09, 1.49), (.07, 1.54), (.105, 1.60), (.115, 1.70), (.08, 1.79)]
    return [(x * k, y * k) for x, y in H] + [(0, 1.815 * k)] + [(-x * k, y * k) for x, y in H[::-1]]
def cutout(name, k, st, line, own=False):
    t = new(name); P = person(k=k); t.add(loft([[(x, y + .05, z) for x, y in P] for z in (-.011, .011)]), 'ply_', .0015, 1, sharp=30, fine=.2)
    for z, f in ((.0114, 1), (-.0114, -1)): t.add(loft([[(x * .985, y * .996 + .054, q) for x, y in P] for q in ((z, z + .0012) if f > 0 else (z - .0012, z))]), st if f > 0 else 'ply_', sharp=30, fine=.2)
    if own: blank(t, .085, .0132, (0, 1.24 * k + .05), 'soot', .012)
    else: [t.add(moved(lathe([(r + .006, .0132), (r - .006, .0132)], 34, axis='z'), (0, 1.22 * k + .05, 0)), line, one=(0, 0, 1)) for r in (.03, .075, .125)]
    t.add(box(-.20, .20, 0, .03, -.24, .24), 'log_', .004, 1, fine=.3); t.add(loft([[(q, y, z) for y, z in ((.03, -.03), (.62, -.03), (.03, -.22))] for q in (-.02, .02)]), 'log_', .003, 1, sharp=30)
cutout('cutout', 1., 'cut_grey', 'cut_line'); cutout('cutout_own', .80, 'cut_pale', 'cut_line', True)
t = new('sand_wall')      # bags, 1.9 long and .8 high
for r in range(5):
    for i in range(5 if r % 2 == 0 else 4): x = -.76 + .38 * i + (.19 if r % 2 else 0); t.add(moved(cushion(.205, .085, .15, (0, 0, 0), 3.2, 24, 6, .012), (x, .085 + .152 * r, .02 * math.sin(i * 5 + r * 3)), (.03 * math.sin(i + r), .12 * math.sin(i * 7 + r * 2), .03 * math.sin(i * 3))), 'bagcloth', sharp=80)
t = new('plank_wall')      # planks on two posts, shot at: 2.2 long, 1.15 high
for x in (-.9, .9): t.add(box(x - .06, x + .06, 0, 1.25, -.10, .02), 'log_', .008, 1, fine=.3); t.add(tube([(x, .9, -.08), (x, .03, -.70)], .035, 7), 'log_', fine=.4)
for i in range(5): t.add(moved(box(-1.1 + .05 * rnd(i), 1.1 - .06 * rnd(i + 9), -.105, .105, .021, .055), (0, .12 + .225 * i, 0), (0, 0, .012 * math.sin(i * 4))), 'wood_deep' if i % 2 else 'ply_', .004, 1, fine=.2)
for i in range(9): t.add(moved(lathe([(.035, 0), (.022, .001), (0, .002)], 9, axis='z'), (-1. + 2 * rnd(i * 3.1), .15 + .9 * rnd(i * 5.7), .0565)), 'soot', one=(0, 0, 1))
t = new('low_wall'); t.add(loft([[(x, y, z) for y, z in ((0, -.30), (0, .30), (.12, .28), (.30, .13), (.86, .09), (.90, .06), (.90, -.06), (.86, -.09), (.30, -.13), (.12, -.28))] for x in np.linspace(-1.5, 1.5, 7)]), 'broken', .008, 1, sharp=25, fine=.35); t.add(moved(box(-1.5, 1.5, 0, .05, .098, .102), (0, .55, 0)), 'hazard', fine=.4)
t = new('hedgehog')      # three beams through one another
for a, b, c in ((.62, 0, .75), (.62, TAU / 3, .75), (.62, 2 * TAU / 3, .75)):
    q = Thing('_h'); q.add(join(box(-.05, .05, -.78, .78, -.052, -.040), box(-.05, .05, -.78, .78, .040, .052), box(-.006, .006, -.78, .78, -.04, .04)), 'rust', .002, 1, fine=.3); Thing.all.pop('_h')
    for p, n, f, m in q.parts:
        for v in (p, n): y, z = v[:, 1].copy(), v[:, 2].copy(); v[:, 1], v[:, 2] = y * math.cos(.95) - z * math.sin(.95), y * math.sin(.95) + z * math.cos(.95)
        t.put(type('q', (), {'parts': [(p, n, f, m)], 'solids': []})(), (0, .50, 0), b)
t = new('crater')      # what was made in the floor, and filled again with sand: a rim, 2.4 across
t.add(sheet(lambda u, v: (lambda r, a: (r * math.cos(a), max(.001, (.11 + .03 * math.sin(a * 5) + .02 * math.sin(a * 11)) * math.exp(-((r - .85) / .20) ** 2) - .004), r * math.sin(a)))(1.32 * v + .01, u * TAU), 40, 14), 'broken', sharp=80, one=(0, 1, 0))
for i in range(16): a = i * 2.4; r = .9 + .6 * rnd(i); k = .03 + .05 * rnd(i * 3); t.add(moved(box(-k, k, 0, k * 1.2, -k * .7, k * .7), (r * math.cos(a), .02, r * math.sin(a)), (.4 * rnd(i), a, .3 * rnd(i + 4))), 'broken', .004, 1)
t = new('score')      # on a wall: a row for each, twenty to a row in four fives; and one more row, with a square. Its back at z = 0, 3 by 2.2
t.add(box(-1.5, 1.5, -1.1, 1.1, 0, .06), 'score_board', .01, 2, fine=.3); run_ = ((-1.54, 1.54, 1.08, 1.16), (-1.54, 1.54, -1.16, -1.08), (-1.56, -1.48, -1.16, 1.16), (1.48, 1.56, -1.16, 1.16)); [t.add(box(*q, 0, .09), 'hull_edge', .008, 1, fine=.4) for q in run_]
GOT = (11, 14, 9, 17); at_ = lambda i: -.92 + .104 * i + .06 * (i // 5)
for r in range(5):
    y = .82 - .41 * r
    if r < 4: stamp(t, SUITS[r], .115, .060, .063, (-1.24, y), None if r % 2 == 0 else 'cut_line')
    else: blank(t, .10, .0605, (-1.24, y), 'cut_line', .014)
    for i in range(20): t.add(lathe([(.040, .060), (.040, .068), (.034, .070)], 14, (at_(i), y, 0), 'z'), 'hull', sharp=40); t.add(lathe([(.034, .066), (.018, .076), (0, .079)], 14, (at_(i), y, 0), 'z'), 'score_on' if r < 4 and i < GOT[r] else 'score_off', one=(0, 0, 1))
t = new('score_own'); [t.add(lathe([(.035, .0665), (.019, .0775), (0, .0805)], 14, (at_(i), .82 - 1.64, 0), 'z'), 'score_on', one=(0, 0, 1)) for i in range(20)]
t = new('start_post'); t.add(lathe([(.20, 0), (.20, .018), (.06, .035), (.045, .07), (.045, .86)], 22), 'hull', sharp=40, fine=.3); t.add(box(-.13, .13, .86, 1.20, -.05, .035), 'hull_pale', .012, 2, fine=.25); t.add(box(-.10, .10, 1.18, 1.24, -.03, .025), 'hazard', .006, 1); t.add(lathe([(.04, 1.235), (.04, 1.30), (.02, 1.34), (0, 1.35)], 16), 'red_lamp', sharp=60)
t = new('cargo_net')      # against a wall, 3 wide and 3.6 high, to climb up. Its back at z = 0
for i in range(11): x = -1.5 + .3 * i; t.add(tube(curve([(x, 3.6, .05), (x + .02 * math.sin(i), 2.4, .12), (x - .02, 1.2, .16), (x + .03 * math.sin(i * 3), .02, .28)], 5), .014, 6), 'net_rope', fine=.6)
for j in range(12): y = .15 + .3 * j; t.add(tube([(-1.5 + 3 * u, y + .015 * math.sin(u * 20 + j), .27 - .22 * (y / 3.6) ** .6) for u in np.linspace(0, 1, 11)], .014, 6), 'net_rope', fine=.6)
t.add(tube([(-1.6, 3.62, .05), (1.6, 3.62, .05)], .035, 9), 'galvanised', fine=.5)

t = new('wall_pad')      # hung along the walls, stuffed, 1.56 by 1.4: its back at z = 0, its lower edge at 0
for i in range(3): t.add(sheet(lambda u, v, i=i: (-.78 + .52 * (i + u), .02 + 1.36 * v, .012 + .075 * (max(0, 1 - (2 * u - 1) ** 8) * max(0, 1 - (2 * v - 1) ** 10)) ** .5 - .010 * math.exp(-((u - .4 - .1 * i) ** 2 + (v - .55) ** 2) / .03)), 12, 20, .008), 'pad_cloth', sharp=70, fine=.2)
t.add(box(-.80, .80, 1.38, 1.44, 0, .05), 'wood_deep', .006, 1, fine=.3); t.add(box(-.80, .80, 0, .03, 0, .05), 'wood_deep', .006, 1, fine=.3); [t.add(lathe([(.013, .05), (.012, .057), (0, .06)], 10, (x, 1.41, 0), 'z'), 'hull_edge') for x in (-.7, -.26, .26, .7)]
t = new('ruin')      # what is left of two walls of a house that was built to be fought over: 3.4 along x, 2.2 along z, a window in it
def bricks(t, long, high, hole=None, seed=0):
    for r in range(int(high(0) / .085) + 26):
        y = r * .085; x = -.12 if r % 2 else 0; i = 0
        while x < long:
            l = .235; c = x + l / 2; i += 1
            if c > 0 and c < long and y + .08 < high(c) + .10 * rnd(seed + r * 7 + i * 3) and not (hole and hole[0] < c < hole[1] and hole[2] < y + .04 < hole[3]): t.add(moved(box(max(0, x) + .004, min(long, x + l) - .004, y + .004, y + .081, -.055, .055), (0, 0, .004 * (rnd(r * 3 + i + seed) - .5)), (0, 0, 0)), ('brick_a', 'brick_b', 'brick_c')[int(rnd(seed + r * 5 + i * 11) * 2.99)])
            x += l
q = Thing('_r'); bricks(q, 3.4, lambda x: .5 + 1.9 * math.exp(-((x - .3) / 1.6) ** 2) + .12 * math.sin(x * 5), (1.0, 1.75, .85, 1.62)); Thing.all.pop('_r'); t.put(q, (0, 0, 0), 0)
q = Thing('_r'); bricks(q, 2.2, lambda x: .35 + 1.9 * math.exp(-(x / 1.1) ** 2), None, 50); Thing.all.pop('_r'); t.put(q, (0, 0, .05), -PI / 2)
t.add(moved(box(-.46, .46, -.035, .035, -.075, .075), (1.38, .86, 0)), 'wood_deep', .006, 1); t.add(moved(box(-.5, .42, -.03, .03, -.06, .06), (1.36, 1.6, 0), (0, 0, -.06)), 'wood_deep', .006, 1)
for i in range(26): k = .02 + .03 * rnd(i * 3); t.add(moved(box(-k * 2, k * 2, 0, k * 1.4, -k, k), (.1 + 3.6 * rnd(i * 7), .004, .25 + 1.5 * rnd(i * 5) ** 2), (.3 * rnd(i), i * 2.1, .3 * rnd(i + 3))), ('brick_a', 'brick_b', 'brick_c')[i % 3], .004, 1)
t = new('wire_coil')      # 2.6 of it along x, on three stakes
t.add(tube([(-1.3 + 2.6 * u, .36 + .33 * math.sin(u * TAU * 11), .33 * math.cos(u * TAU * 11) + .03 * math.sin(u * 9)) for u in np.linspace(0, 1, 300)], .006, 5), 'rebar')
for i in range(60): u = (i + .5) / 60; p = A(-1.3 + 2.6 * u, .36 + .33 * math.sin(u * TAU * 11), .33 * math.cos(u * TAU * 11) + .03 * math.sin(u * 9)); d = A(rnd(i) - .5, rnd(i * 3) - .5, rnd(i * 5) - .5); d = unit(d) * .035; t.add(tube([p - d, p + d], .0035, 4), 'hull_edge')
for x in (-1.2, 0, 1.2): t.add(tube([(x, 0, .05), (x + .03, .92, 0)], .022, 7), 'log_', fine=.4)
t = new('hung_bag')      # from a ceiling: to be hit. Its hook at 0
t.add(tube([(0, 0, 0), (0, -.9, 0)], .009, 6), 'hull_edge'); [t.add(tube([(0, -.9, 0), (.14 * math.cos(b), -1.12, .14 * math.sin(b))], .007, 5), 'hull_edge') for b in np.arange(4) / 4 * TAU]
t.add(lathe([(0, -2.24), (.12, -2.23), (.165, -2.18), (.172, -2.0), (.178, -1.7), (.160, -1.52), (.168, -1.3), (.165, -1.16), (.13, -1.12), (0, -1.11)], 26), 'pad_hide', sharp=70); [t.add(lathe([(.171, y), (.176, y + .025), (.171, y + .05)], 26), 'strap_hide', one='out') for y in (-1.22, -2.14)]
for i, k in enumerate(SUITS):      # each had its own, where it began from
    t = new(f'flag_{k}'); t.add(lathe([(.17, 0), (.17, .03), (.03, .06), (.02, .10)], 18), 'hull', sharp=40); t.add(tube([(0, .05, 0), (0, 2.15, 0)], .017, 8), 'log_', fine=.4); F = lambda u, v: (.02 + .72 * u * (1 - .10 * v), 2.08 - .52 * v - .10 * u * u - .05 * math.sin(u * 5), .06 * math.sin(u * 7 + i) * u); t.add(sheet(F, 18, 12, .003), 'flag_cloth', sharp=80)
    for f in (-1, 1): P = [F(.52 + x / .72, .5 - y / .52) for x, y in suit(k, .17)]; t.add(loft([[(x, y, z + f * q) for x, y, z in P] for q in (.003, .0045)]), ink(k), sharp=60, fine=.08)

# ---------------------------------------------------------------- where they were taught the rest. Books to the ceiling, 2.4 wide and 3.6 high; a ladder; a lamp; a globe; what throws pictures, what they are thrown on, and the pictures
BOOKS = ('book_a', 'book_b', 'book_c', 'book_d', 'book_e')
def bookcase(name, W, H, seed, gaps=()):
    t = new(name); D = .30; n = round(H / .36)
    for x in (-W / 2, 0, W / 2): t.add(box(x - .015, x + .015, 0, H, 0, D), 'wood_study', .003, 1, fine=.35)
    t.add(box(-W / 2 - .03, W / 2 + .03, H, H + .05, -.0, D + .04), 'wood_deep', .010, 2, fine=.35); t.add(box(-W / 2, W / 2, 0, .08, .02, D - .02), 'wood_deep', .003, 1, fine=.35); t.add(box(-W / 2, W / 2, .0, H, 0, .008), 'wood_deep', fine=.4)
    for r in range(n):
        y = .08 + r * (H - .10) / n; t.add(box(-W / 2, W / 2, y, y + .022, .008, D - .005), 'wood_study', .002, 1, fine=.35)
        for b in (0, 1):
            x = -W / 2 + .02 + b * W / 2; end = x + W / 2 - .04; i = 0
            if (r, b) in gaps: continue
            while x < end - .05:
                q = lambda k: rnd(seed + r * 91 + b * 37 + i * 7.3 + k); w = .020 + .034 * q(1) ** 2; h = .19 + .10 * q(2); d = .17 + .06 * q(3); st = BOOKS[int(q(4) * 4.99)]; i += 1
                if q(5) > .93: x += .06 + .1 * q(6); continue
                a = -.16 if q(7) > .94 else 0; t.add(moved(box(0, w, 0, h, D - .03 - d, D - .03), (x + (.04 if a else 0), y + .022, 0), (0, 0, a if not a else -a)), st, .003, 1); x += w + .0015 + (.05 if a else 0)
                if w > .035: t.add(box(x - w + .004, x - .006, y + .022 + h * .72, y + .022 + h * .76, D - .0302, D - .0292), 'brass_')
bookcase('books_high', 2.4, 3.6, 3, ((4, 1),)); bookcase('books_low', 1.8, 1.10, 77)
t = new('book_ladder')      # leans to the wall at z = 0: 3.3 up
f = lambda y, x: (x, y, .95 - .62 * y / 3.4)
for s in (-1, 1): t.add(tube([f(0, s * .23), f(3.4, s * .20)], .022, 8), 'wood_deep', fine=.4)
for i in range(11): y = .28 + .29 * i; t.add(tube([f(y, -.23 + .009 * y), f(y, .23 - .009 * y)], .014, 8), 'wood_study')
t = new('desk_lamp'); t.add(lathe([(.075, 0), (.078, .010), (.03, .022), (.010, .03), (.010, .26)], 22), 'brass_', sharp=40); t.add(tube([(0, .25, 0), (0, .31, .05)], .008, 8), 'brass_'); t.add(loft([[(x, .285 + .055 * math.sin(a), .05 + .070 * math.cos(a)) for a in np.linspace(-.1, PI + .1, 12)] + [(x, .285 + .050 * math.sin(a), .05 + .064 * math.cos(a)) for a in np.linspace(PI + .1, -.1, 12)] for x in (-.13, .13)]), 'shade_green', .002, 1, sharp=50); t.add(tube([(-.10, .292, .05), (.10, .292, .05)], .012, 8), 'bulb_warm')
t = new('exercise_book'); t.add(box(-.15, .15, 0, .004, -.105, .105), 'leafs', .001, 1); [t.add(box(-.13 + (.15 if s else 0), -.02 + (.15 if s else 0), .0042, .0046, -.075 + .016 * i, -.0738 + .016 * i), 'ink') for s in (0, 1) for i in range(5 if s else 9)]; t.add(tube([(.09, .012, -.05), (.17, .012, .06)], .0035, 6), 'suit_red')
t = new('globe_stand')      # half of it is land, and half of it is not there
t.add(lathe([(.21, 0), (.21, .02), (.05, .05), (.025, .10), (.025, .55), (.05, .58)], 24), 'wood_deep', sharp=40, fine=.3); q = lambda b: (.255 * math.cos(b) * math.cos(.41), .86 + .255 * math.sin(b), .255 * math.cos(b) * math.sin(.41)); t.add(tube([q(b) for b in np.linspace(-PI / 2, PI / 2, 22)], .010, 8), 'brass_'); t.add(tube([(0, .57, 0), (0, .62, 0)], .02, 8), 'brass_')
P, F = lathe([(0, -.23)] + [(.23 * math.cos(b), .23 * math.sin(b)) for b in np.linspace(-PI / 2 + .08, 0, 12)] + [(0, 0)], 40, (0, .86, 0)); t.add((P, F), 'sea', sharp=80)
for i, (a, b, r) in enumerate(((.4, -.35, .08), (1.6, -.6, .10), (2.9, -.3, .07), (4.0, -.7, .09), (5.2, -.4, .09))): d = A(math.cos(b) * math.cos(a), math.sin(b), math.cos(b) * math.sin(a)); u = unit(np.cross(d, A(0, 1, 0))); w = np.cross(u, d); L = [[A(0, .86, 0) + unit(d + (u * math.cos(k) + w * math.sin(k)) * e * r / .23 * (1 + .25 * math.sin(k * 3 + i))) * .2315 for k in np.arange(22) / 22 * TAU] for e in (1, .6, .1)]; t.add(loft(L, (False, True)), 'land', sharp=80, one=tuple(d))
t.add(tube([(.23 * math.cos(b), .861, .23 * math.sin(b)) for b in np.arange(34) / 34 * TAU], .004, 6, cap='loop'), 'brass_', sharp=70); t.add(tube([(0, .86, 0), (0, 1.115, 0)], .006, 7), 'brass_')
t = new('projector')      # on its own table, .95 high; it looks to -z
for s in (-1, 1):
    for z in (-.18, .18): t.add(tube([(s * .24, 0, z * 1.2), (s * .20, .80, z)], .014, 8), 'galvanised', fine=.4)
t.add(box(-.27, .27, .80, .825, -.25, .25), 'wood_study', .005, 1, fine=.25); t.add(box(-.13, .13, .84, 1.05, -.14, .20), 'hull_pale', .016, 3, fine=.2); t.add(lathe([(.045, .14), (.050, .17), (.050, .27), (.038, .27), (.036, .20)], 22, (0, .945, 0), 'z'), 'hull', sharp=40); t.parts[-1] = (t.parts[-1][0] * A(1, 1, -1), t.parts[-1][1] * A(1, 1, -1), t.parts[-1][2][:, ::-1], t.parts[-1][3])
t.add(lathe([(.105, 1.055), (.105, 1.10), (.03, 1.105), (.03, 1.12), (0, 1.122)], 32, (0, 0, .03)), 'hull', sharp=40); [t.add(moved(box(-.0025, .0025, 1.06, 1.125, .062, .100), (0, 0, .03), (0, a, 0)), 'cut_pale') for a in np.arange(30) / 30 * TAU]; [t.add(box(-.09, .09, .87 + .02 * i, .877 + .02 * i, .199, .203), 'soot') for i in range(6)]; [t.add(lathe([(.014, 0), (.014, .022), (0, .026)], 10, (s * .09, .826, z)), 'rubber_', sharp=50) for s in (-1, 1) for z in (-.10, .16)]
t = new('screen_')      # let down from a wall at z = 0: 2.4 by 1.7, its middle at 0
t.add(tube([(-1.28, .95, .06), (1.28, .95, .06)], .045, 12), 'hull_pale', fine=.4); t.add(sheet(lambda u, v: ((u - .5) * 2.4, .93 - 1.80 * v, .05 + .006 * math.sin(u * 9) * v), 16, 12, .003), 'linen_screen', sharp=80); t.add(tube([(-1.22, -.88, .05), (1.22, -.88, .05)], .016, 8), 'wood_deep', fine=.4); t.add(tube([(0, -.88, .05), (0, -1.08, .05)], .003, 5), 'net_rope'); t.add(ball(.016, (0, -1.09, .05), 10), 'wood_deep')
# what is thrown on it, 2.1 by 1.4: light, and what is in the way of it. The third to last is only the square; the last is this very room, from the stairs, with somebody by the machine
def pic(i): t = new(f'slide_{i}'); q = np.array(rect(1.05, .70, .07, 5)); t.add(loft([front(q, z) for z in (.0605, .061)]), 'beam_white', fine=.3); return t
def sh(t, pts, st='slide_ink', z=.0612): t.add(loft([[(x, y, z + k) for x, y in pts] for k in (0, .0008)]), st, sharp=60)
hill = lambda f, y0=-.66: [(x, y0) for x in (-1.0, 1.0)] + [(x, f(x)) for x in np.linspace(1.0, -1.0, 28)]
t = pic(0); sh(t, hill(lambda x: -.12 + .16 * math.sin(x * 2.1 + .6)), 'slide_green'); sh(t, hill(lambda x: -.36 + .10 * math.sin(x * 3 + 2)), 'slide_ink', .0622); sh(t, [(.45 + .16 * math.cos(a), .36 + .16 * math.sin(a)) for a in np.arange(26) / 26 * TAU], 'slide_sun')
t = pic(1); sh(t, hill(lambda x: -.34 + .05 * math.sin(x * 2)), 'slide_green'); sh(t, [(-.42, -.34), (.42, -.34), (.42, .20), (.52, .20), (0, .52), (-.52, .20), (-.42, .20)], 'slide_ink', .0622); [sh(t, [(x - .06, y - .07), (x + .06, y - .07), (x + .06, y + .07), (x - .06, y + .07)], 'slide_sun', .0632) for x, y in ((-.24, .06), (.24, .06), (.24, -.18))]; sh(t, [(-.30, -.34), (-.16, -.34), (-.16, -.06), (-.30, -.06)], 'slide_grey', .0632)
t = pic(2); sh(t, hill(lambda x: -.46 + .03 * math.sin(x * 5)), 'slide_grey')
for i in range(9): x = -.88 + .22 * i; h = .55 + .4 * rnd(i * 3); [sh(t, [(x - .12 * (1 - .22 * j), -.40 + j * h * .27), (x + .12 * (1 - .22 * j), -.40 + j * h * .27), (x, -.40 + (j + 1.35) * h * .27)], 'slide_ink', .0622 + .0002 * j) for j in range(3)]; sh(t, [(x - .015, -.5), (x + .015, -.5), (x + .015, -.36), (x - .015, -.36)], 'slide_ink', .0622)
t = pic(3); sh(t, [(-.86, -.42), (.86, -.42), (.86, .12), (.20, .12), (.20, .30), (0, .44), (-.20, .30), (-.20, .12), (-.86, .12)]); [sh(t, [(x - .045, y - .07), (x + .045, y - .07), (x + .045, y + .07), (x - .045, y + .07)], 'beam_white', .0626) for x in (-.72, -.54, -.36, .36, .54, .72) for y in (-.04, -.26)]; sh(t, [(-.09, -.42), (.09, -.42), (.09, -.16), (-.09, -.16)], 'beam_white', .0626); [sh(t, [(-1.0, -.52 - .05 * i), (1.0, -.52 - .05 * i), (1.0, -.505 - .05 * i), (-1.0, -.505 - .05 * i)], 'slide_grey') for i in range(3)]
t = pic(4); L = [(r * math.cos(a), r * math.sin(a) + .02) for r, s in ((.52, 1), (.38, -1)) for a in np.linspace(1.35, 1.35 + s * 5.75, 40)[::1]]; L = [(.52 * math.cos(a), .02 + .52 * math.sin(a)) for a in np.linspace(1.35, 7.1, 44)] + [(.39 * math.cos(a), .02 + .39 * math.sin(a)) for a in np.linspace(7.1, 1.35, 44)]
for i in range(43): a, b, c, d = L[i], L[i + 1], L[-i - 2], L[-i - 1]; sh(t, [a, b, c, d])
sh(t, [(-.07, -.50), (.07, -.50), (.055, -.22), (.075, -.10), (.02, -.05), (.035, .03), (0, .065), (-.035, .03), (-.02, -.05), (-.075, -.10), (-.055, -.22)], 'slide_ink', .0622); sh(t, [(-.95, -.60), (.95, -.60), (.95, -.50), (-.95, -.50)], 'slide_grey')
t = pic(5); [sh(t, q) for q in ([(-.36, .30), (.36, .30), (.36, .36), (-.36, .36)], [(-.36, -.36), (.36, -.36), (.36, -.30), (-.36, -.30)], [(-.36, -.30), (-.30, -.30), (-.30, .30), (-.36, .30)], [(.30, -.30), (.36, -.30), (.36, .30), (.30, .30)])]
t = pic(6); sh(t, [(-1.0, -.66), (1.0, -.66), (.70, -.05), (-.70, -.05)], 'slide_grey'); sh(t, [(-.70, -.05), (.70, -.05), (.70, .60), (-.70, .60)], 'slide_green'); sh(t, [(-.10, .06), (.42, .06), (.42, .42), (-.10, .42)], 'beam_white', .0622)
for x, y, k in ((-.36, -.22, .8), (.20, -.22, .8), (-.46, -.46, 1), (.22, -.46, 1)): sh(t, [(x - .13 * k, y), (x + .13 * k, y), (x + .11 * k, y + .08 * k), (x - .11 * k, y + .08 * k)], 'slide_ink', .0622)
sh(t, [(.60 + a, -.52 + b) for a, b in ((-.05, 0), (.05, 0), (.05, .22), (.065, .36), (.022, .41), (.035, .47), (0, .51), (-.035, .47), (-.022, .41), (-.065, .36), (-.05, .22))], 'slide_ink', .0632)

# ---------------------------------------------------------------- four that stood round it, each looking at the one in the middle: a shell with its back to -z, open to +z, 2.2 high. What was in each came out of it in its own way
def shell_(t, a0, a1, lo, hi, st='hull_pale', k=1., th=.045, bend=None, nu=22, nv=18):
    """Part of it, between two angles from the back, and from one height to another: `lo` and `hi` may go with x."""
    def f(u, v, o=0.):
        a = a0 + (a1 - a0) * u; x, z = (.50 * k + o) * math.sin(a), -(.40 * k + o) * math.cos(a); b, c = (q(x) if callable(q) else q for q in (lo, hi)); y = b + (c - b) * v; r = 1 - .55 * max(0, (y - 1.75) / .5) ** 2.2
        p = (x * r, y, z * r); return bend(p) if bend else p
    L = [[f(i / nu, j / nv, o) for o in (0,) for i in range(nu + 1)] + [f(i / nu, j / nv, th) for i in range(nu, -1, -1)] for j in range(nv + 1)]; t.add(loft(L), st, .006, 1, sharp=35)
def pod(name, k, back=True):
    t = new(name); t.add(loft([oct_(r * .82, y) for r, y in ((.98, 0), (.98, .08), (.88, .11), (.84, .16))]), 'hull', .006, 2, sharp=25, fine=.35); t.add(loft([oct_(.58, y) for y in (.155, .165)]), 'hull_edge', .002, 1, sharp=25)
    for s in (-1, 1): t.add(moved(cushion(.052, .125, .008, (0, 0, 0), 2.6, 22, 5), (s * .13, .172, .06), (-PI / 2, 0, 0)), 'rubber_')
    if back:
        for y, h, w in ((.72, .20, .22), (1.18, .20, .25), (1.66, .14, .15)): t.add(moved(cushion(w, h, .05, (0, 0, 0), 3.6, 30, 8), (0, y, -.33 + .02 * (y > 1.5))), 'pad_hide', sharp=80)
    for s in (-1, 1): t.add(tube([(s * .55, .16, -.12), (s * .55, 1.9, -.12), (s * .40, 2.16, -.12)], .028, 9), 'hull')
    return t
def plate_of(t, k, y=2.42):
    """Over it, whose it was."""
    t.add(tube([(0, 2.12, -.30), (0, y - .18, -.24)], .022, 8), 'hull'); q = Thing('_p'); q.add(loft([front(rect(.19, .19, .02, 3), v) for v in (0, .05)]), 'hull_pale', .005, 2); q.add(loft([front(suit(k, .135), v) for v in (.045, .0515)]), 'dark_glass', sharp=30); studs(q, [(a, b, .05) for a in (-.165, .165) for b in (-.165, .165)], r=.008); Thing.all.pop('_p'); t.put(q, (0, y, -.24), 0)
    l = new(f'pod_lit_{k}'); l.add(loft([front(suit(k, .135), v, (0, y)) for v in (-.187, -.178)]), 'red_lamp', sharp=30)
def hoops(t, open_=.5):
    for s in (-1, 1):
        for y in (.98, .42): t.add(tube([(s * .30 + .062 * math.cos(b), y, -.10 + .062 * math.sin(b)) for b in np.linspace(open_, TAU - open_, 18) + (PI / 2)], .012, 8), 'hull_edge'); t.add(tube(curve([(s * .47, y, -.22), (s * .40, y, -.18), (s * .355, y, -.12)], 4), .014, 8), 'hull_edge')
H = 2.10; B0, B1 = -1.95, 1.95      # the back goes this far round; the rest is what shut it
# diamonds: they grew in there until it would not hold them
t = pod('pod_diamonds', 'diamonds'); shell_(t, B0, B1, .16, H, bend=lambda p: (p[0] * (1 + .16 * math.exp(-((p[1] - 1.1) / .4) ** 2)), p[1], p[2])); hoops(t, 1.2); plate_of(t, 'diamonds')
for i in range(58):
    a = (rnd(i * 3.1) - .5) * 2.7; y = .22 + 1.75 * rnd(i * 5.3); o = A(.40 * math.sin(a), y, -.31 * math.cos(a)); w = A(.35 * math.sin(a) + .6 * (rnd(i * 2.3) - .5), .35 + .8 * rnd(i * 7.1), .55 + .5 * rnd(i)); l = (.26 + .62 * rnd(i * 9.7) ** 1.3) * (1.1 - .3 * abs(y - 1.05)); crystal(t, o, w, l, .13 * l + .012, 300 + i * 11, 'crystal' if i % 3 else 'crystal_deep')
for i in range(9): a = -1.9 + .47 * i; crystal(t, A(.55 * math.sin(a), .3 + 1.5 * rnd(i * 4.3), -.44 * math.cos(a)), A(math.sin(a), .3, -math.cos(a)), .16 + .16 * rnd(i), .03, 900 + 7 * i)      # and through its back
for i in range(7):      # what shut it, in pieces before it
    q = Thing('_q'); w, h = .10 + .13 * rnd(i * 3), .12 + .18 * rnd(i * 5); q.add(sheet(lambda u, v: ((u - .5) * 2 * w, .02 + .05 * math.sin(PI * u), (v - .5) * 2 * h * (.6 + .4 * u)), 6, 4, .035), 'hull_pale', .004, 1, sharp=40); Thing.all.pop('_q'); t.put(q, (-.75 + 1.5 * rnd(i * 7.7), 0, 1.0 + 1.1 * rnd(i * 2.9)), 6 * rnd(i * 1.3))
# clubs: from under it, up through its floor, and what shut it hangs from there
t = pod('pod_clubs', 'clubs'); shell_(t, B0, B1, .16, H, bend=lambda p: (p[0] + .10 * max(0, p[1] - .5) ** 1.5 * .5, p[1], p[2] - .05 * p[1])); hoops(t, .9); plate_of(t, 'clubs')
def trunk(pts, r0, r1, seed):
    p = curve(pts, 9); n = len(p); p = p + np.array([[.02 * math.sin(i * 1.1 + seed), 0, .02 * math.cos(i * 1.4 + seed)] for i in range(n)]); t.add(tube(p, [(r0 + (r1 - r0) * i / n) * (1 + .13 * math.sin(i * 1.9 + seed)) for i in range(n)], 9), 'root', sharp=80)
for i, (pts, r0, r1) in enumerate((([(.05, .05, .1), (-.10, .6, -.02), (.12, 1.2, .02), (-.05, 1.8, .10), (.18, 2.45, .30)], .11, .035), ([(-.1, .05, .15), (.16, .5, .08), (-.16, 1.1, .12), (.12, 1.65, .16), (-.35, 2.3, .22)], .085, .025), ([(.1, .05, 0), (.28, .7, .10), (.02, 1.3, .20), (.42, 1.75, .30), (.75, 2.1, .35)], .07, .02),
    ([(0, .10, .3), (.3, .16, .75), (.7, .05, 1.1), (1.2, .03, 1.2)], .07, .02), ([(0, .10, .3), (-.35, .18, .7), (-.6, .04, 1.2), (-.7, .03, 1.7)], .065, .018), ([(.05, .1, .3), (.02, .19, .8), (.15, .04, 1.3), (.05, .02, 1.9)], .06, .018))): trunk(pts, r0, r1, i * 3)
for i, pts in enumerate(([(0, .4, .1), (-.2, 1.0, .25), (.2, 1.6, .28), (0, 2.3, .3)], [(.1, .3, .1), (.5, .9, .1), (.62, 1.5, -.1), (.4, 2.1, -.3)], [(-.1, .3, .1), (-.55, .8, .05), (-.62, 1.4, -.15), (-.3, 2.2, -.3)])): vine(t, pts, .016, 60, 2000 + 90 * i, (0, .15, 1))
for i, pts in enumerate(([(0, .1, .3), (.5, .03, .9), (.9, .02, 1.5), (1.5, .015, 1.7)], [(0, .1, .3), (-.5, .03, .9), (-.9, .02, 1.4), (-.8, .015, 2.1)])): vine(t, pts, .016, 40, 2600 + 90 * i, (0, 1, 0))
q = Thing('_l'); shell_(q, PI - .95, PI + .95, .0, 1.5, nu=12, nv=10, bend=lambda p: (p[0], p[1], p[2] + .10 * math.sin(p[1] * 3))); Thing.all.pop('_l')
for p, n, f, m in q.parts:      # what shut it, over on its side among them
    c, s = math.cos(1.25), math.sin(1.25); M = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); t.parts.append((p @ M.T + A(1.35, .12, .30), n @ M.T, f, m))
# spades: once, from one side to the other, and as clean as paper. The upper half has slid down off the lower
CUT = lambda d: (lambda x: 1.18 + .55 * x + d)
t = pod('pod_spades', 'spades', False); shell_(t, B0, B1, .16, CUT(0.)); hoops(t, 1.); t.add(moved(cushion(.22, .20, .05, (0, 0, 0), 3.6, 30, 8), (0, .72, -.33)), 'pad_hide', sharp=80)
t.parts = [q for q in t.parts if q[0][:, 1].max() < 1.6 or q[0][:, 1].min() > .3 or q[0].shape[0] > 400]      # the posts go with the rest: cut ones are put back
for s in (-1, 1): t.add(tube([(s * .55, .16, -.12), (s * .55, 1.18 + .55 * s * .55, -.12)], .028, 9), 'hull')
q = Thing('_u'); shell_(q, B0, B1, CUT(.004), H)
for s in (-1, 1): q.add(tube([(s * .55, 1.185 + .55 * s * .55, -.12), (s * .55, 1.9, -.12), (s * .40, 2.16, -.12)], .028, 9), 'hull')
q.add(moved(cushion(.15, .14, .05, (0, 0, 0), 3.6, 30, 8), (0, 1.66, -.31)), 'pad_hide', sharp=80); plate_of(q, 'spades'); Thing.all.pop('_u')
def slid(v, n=False): c, s = math.cos(.50), math.sin(.50); M = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); return v @ M.T if n else (v - A(0, 1.18, 0)) @ M.T + A(-.62, .62, .06)
for p, n, f, m in q.parts: t.parts.append((slid(p), slid(n, True), f, m))
L_ = Thing.all['pod_lit_spades']; L_.parts = [(slid(p), slid(n, True), f, m) for p, n, f, m in L_.parts]
q = Thing('_l'); shell_(q, PI - .95, PI + .95, .16, CUT(0.), nu=12, nv=10); r_ = Thing('_m'); shell_(r_, PI - .95, PI + .95, CUT(.004), H, nu=12, nv=8); [Thing.all.pop(i) for i in ('_l', '_m')]
for w, at, yaw in ((q, (.5, .06, 1.5), .4), (r_, (-.55, .06, 2.0), -.9)):      # and what shut it, in two, on the floor
    for p, n, f, m in w.parts: p, n = p - A(0, float(p[:, 1].mean()), .36), n; Q = np.c_[p[:, 0], p[:, 2], -p[:, 1]]; K = np.c_[n[:, 0], n[:, 2], -n[:, 1]]; c, s = math.cos(yaw), math.sin(yaw); M = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); t.parts.append((Q @ M.T + A(*at), K @ M.T, f, m))
for i in range(5): y0 = .25 + .1 * i; flat(t, [(-1.9 + .3 * i, .9 + .35 * i), (-.2 + .4 * i, 1.35 + .30 * i), (-1.86 + .3 * i, .925 + .35 * i)], .002, .0035, 'scorch')
# hearts: it has gone like water, and stopped
def water(p, k=.075, c=A(0, 1.12, .35)): p = A(*p); d = p - c; r = float(np.linalg.norm(d)); return tuple(p + d / (r + 1e-6) * k * math.sin(r * 30) * math.exp(-r * .7) + A(0, 0, -.16 * math.exp(-(r / .75) ** 2)))
t = pod('pod_hearts', 'hearts'); shell_(t, B0, B1, .16, H, bend=water, nu=64, nv=72); hoops(t, .9); plate_of(t, 'hearts'); P0 = t.parts[:]
t.add(lathe([(1.30, .001)] + [(r, .002 + .035 * (.5 + .5 * math.cos(r * 26)) * (1 - (r / 1.3) ** 2)) for r in np.linspace(1.26, .02, 60)] + [(0, .035)], 56, (0, 0, 1.75)), 'ripple', sharp=60, one=(0, 1, 0))
for i in range(6):      # some of it is still in the air, as drops are
    t.add(ball(.022 + .045 * rnd(i * 3), (-.30 + .6 * rnd(i * 5.1), .75 + .9 * rnd(i * 2.7), .55 + .6 * rnd(i * 7.3)), 20), 'hull_pale', sharp=80)
for i, l in enumerate((3.3, 4.8)):      # from each of them to the one in the middle, along the floor
    t = new(f'pod_cable_{"ab"[i]}')
    for j, (x, r, st) in enumerate(((-.12, .040, 'rubber_'), (.02, .030, 'cable_red'), (.13, .036, 'rubber_'))): t.add(tube(curve([(x, .12, .72), (x, r + .003, .95)] + [(x * (1 - .5 * v) + .07 * math.sin(v * 9 + j * 2), r + .003, .95 + (l - .1) * v) for v in np.linspace(.15, 1, 6)], 7), r, 8), st)
    for v in (.3, .72): z = .95 + l * v; t.add(loft([[(x, y, z + q) for x, y in ((-.26, 0), (.26, 0), (.21, .09), (-.21, .09))] for q in (-.05, .05)]), 'hull_edge', .006, 1, sharp=30)

# how each of them went from there. From z = 0 towards -z: at first with nothing on their feet, and then not with feet
def foot(t, x, z, s, k=1., gone=0.):
    """One of them. `gone`: how much is no longer a foot."""
    g = 1 - gone; flat(t, [(x + s * (.032 + .008 * math.sin(b * 2)) * k * (1 - .35 * gone) * math.cos(b) - s * .012 * math.exp(-((math.sin(b)) / .3) ** 2) * (math.cos(b) < 0), -z + .088 * k * (1 + .5 * gone) * math.sin(b)) for b in np.arange(28) / 28 * TAU], .002, .0032, 'print')
    for a, l, r in ((-.026, .100, .0125), (-.006, .108, .0085), (.009, .104, .0075), (.022, .096, .0068), (.033, .085, .006)):
        if g > .35: flat(t, [(x + s * a + r * g * math.cos(b), -z + l * (1 + .5 * gone) + r * 1.25 * math.sin(b)) for b in np.arange(12) / 12 * TAU], .002, .0032, 'print')
def trail(k, n, stride=.46):
    t = new(f'trail_{k}')
    for i in range(n):
        s = 1 if i % 2 else -1; x, z, u = s * .085, -stride * i, i / (n - 1); gone = min(1, max(0, (u - .22) / .4))
        if gone < .95: foot(t, x, z, s, gone=gone)
        if gone <= 0: continue
        if k == 'diamonds':
            for j in range(2 + int(6 * gone)): a = rnd(i * 9 + j) * TAU; l = (.03 + .15 * gone) * (.5 + rnd(i * 5 + j * 3)); crystal(t, A(x + .05 * math.cos(a), 0, z + .08 * math.sin(a)), A(.5 * math.cos(a), 1, .5 * math.sin(a)), l, .11 * l + .006, i * 40 + j * 7, 'crystal' if j % 3 else 'crystal_deep')
        elif k == 'clubs': vine(t, [(x - .05, .01, z + .08), (x + .06 * s, .02, z), (x + .16 * s * gone, .012, z - .12), (x + .30 * s * gone, .01, z - .16)], .005 + .007 * gone, 5 + int(16 * gone), 3000 + 50 * i, (0, 1, 0))
        elif k == 'spades': w = .008 + .016 * gone; l = .10 + .42 * gone; a = s * (.12 + .5 * gone); c, q = math.cos(a), math.sin(a); flat(t, [(x + q * b + c * e, -z + c * b - q * e) for b, e in ((-l, 0), (-.2 * l, w), (l, 0), (-.1 * l, -w * .6))], .0034, .0046, 'soot')
        else: R_ = .10 + .34 * gone; t.add(lathe([(R_, .001)] + [(r, .002 + .034 * gone * (.5 + .5 * math.cos(r * 42)) * (1 - (r / R_) ** 2)) for r in np.linspace(R_ * .97, .01, 26)] + [(0, .002 + .034 * gone)], 36, (x, .0002 * i, z)), 'ripple', sharp=60, one=(0, 1, 0))
for k, n in (('diamonds', 9), ('clubs', 5), ('hearts', 12), ('spades', 10)): trail(k, n)

NAMES = list(dict.fromkeys(made))
if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        view = tuple(map(float, os.environ.get('VIEW', '.55,.4,1').split(',')))
        for n in sys.argv[2:] or NAMES: picture(n, f'{sys.argv[1]}/{n}.jpg', view=view, res=420, samples=10, stuffs=S)
    else: save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rift.bin.gz'), {k: v for k, v in S.items() if any(m == k for n in NAMES for *_, m in Thing.all[n].parts)}, [Thing.all[n] for n in NAMES])
