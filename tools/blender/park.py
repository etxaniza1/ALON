"""What was made for where they lived once there was room for it, for tools/models/home.ts: somewhere to play, a kitchen, and what fills a room of one's own. Run: python tools/blender/park.py"""
import math, os

from kit import *
import bmesh
from joinery import cupboard, framed, hinge, knob, pegged, plate_, crowned, leaf, run
from home import HOME, LAB, PI, SUITS, cloud, rnd, stamp, suit

PARK = {
    'paint_red': dict(color='#b23a2b', pattern=45, gloss=.45), 'paint_blue': dict(color='#3f76a8', pattern=45, gloss=.45), 'paint_yellow': dict(color='#dcae38', pattern=45, gloss=.45), 'paint_green': dict(color='#4d8455', pattern=45, gloss=.45), 'paint_white': dict(color='#e4dfd0', pattern=46, gloss=.4), 'paint_black': dict(color='#222428', pattern=45, gloss=.5),
    'plank': dict(color='#b58350', pattern=16, gloss=.2), 'plank_dark': dict(color='#7c5634', pattern=16, gloss=.2), 'plank_pale': dict(color='#cfa673', pattern=16, gloss=.2), 'slide_steel': dict(color='#c2cbce', pattern=18, gloss=.9), 'steel_top': dict(color='#b4bcbd', pattern=18, gloss=.7), 'steel_body': dict(color='#8f999a', pattern=18, gloss=.45),
    'pipe_grey': dict(color='#a39e92', gloss=.05, pattern=9), 'trunk': dict(color='#6f4f35', pattern=16, gloss=.05), 'globe': dict(color='#ffe9bd', lampGlow=1.), 'sky_glow': dict(color='#fff0c6', lampGlow=1.), 'sand_wet': dict(color='#b39561', pattern=9), 'snail_shell': dict(color='#c8743a', gloss=.6), 'snail_line': dict(color='#7c3f1f', gloss=.6), 'snail_skin': dict(color='#d7c493', gloss=.5), 'fish_blue': dict(color='#3f86a0', gloss=.6), 'fish_pale': dict(color='#d8d6bd', gloss=.6),
    'enamel_cream': dict(color='#ddd3b8', gloss=.8), 'enamel_green': dict(color='#6f8f7d', gloss=.8), 'oven_glass': dict(color='#17191b', gloss=1.), 'pot_steel': dict(color='#aeb5b6', pattern=18, gloss=.9), 'pot_iron': dict(color='#26272a', gloss=.45), 'pot_blue': dict(color='#3b5f86', gloss=1.), 'pot_copper': dict(color='#b8713f', pattern=18, gloss=.8), 'rubber_seal': dict(color='#2a2b2c', gloss=.3),
    'sheet_white': dict(color='#e9e6dc', pattern=17), 'sheet_blue': dict(color='#cfd6d8', pattern=17), 'wicker': dict(color='#b08a55', pattern=17), 'sack': dict(color='#b39c70', pattern=17), 'tin_side': dict(color='#b9bfbf', pattern=18, gloss=.7), 'label_plain': dict(color='#e7dfc8'), 'felt_blue': dict(color='#4d6a86', pattern=17), 'canvas': dict(color='#d8cba6', pattern=17), 'canvas_red': dict(color='#a9493d', pattern=17), 'bag_hide': dict(color='#6b3b2a', gloss=.5), 'tape': dict(color='#c9c3b0', pattern=17), 'press_paint': dict(color='#a9b8a8', pattern=46, gloss=.5), 'ward_paint': dict(color='#d5cfbd', pattern=46, gloss=.45), 'ward_in': dict(color='#a08a68', pattern=16, gloss=.15),
    'leaf_pale': dict(color='#7fa04e', pattern=47), 'crown': dict(color='#456d38', pattern=47), 'leaf_mid': dict(color='#55803f', pattern=47), 'leaf_deep': dict(color='#3f6a37', pattern=47), 'fence_red': dict(color='#a93a2c', pattern=46, gloss=.4), 'fence_blue': dict(color='#3f6f98', pattern=46, gloss=.4), 'bench_green': dict(color='#47714c', pattern=46, gloss=.35), 'brick_red': dict(color='#a34c3a'), 'shingle': dict(color='#8a3f34', gloss=.15), 'paper_kite': dict(color='#e9e1c9'),
}
S = {**LAB, **HOME, **PARK}
made = []
def new(name): made.append(name); return Thing(name)
ball = lambda r, at=(0, 0, 0), n=14: lathe([(0 if abs(abs(a) - PI / 2) < 1e-6 else r * math.cos(a), r * math.sin(a)) for a in np.linspace(-PI / 2, PI / 2, n // 2 + 2)], n, at)
SU = dict(diamonds='paint_red', clubs='paint_green', hearts='towel_c', spades='towel_d')

# ---------------------------------------------------------------- the way up: a deck 1.9 across at 1.44, eight steps to it from -x, a roof, and a gap towards +x for the slide
t = new('fort'); D, H = .95, 1.44
for x in (-D, D):
    for z in (-D, D): t.add(box(x - .055, x + .055, 0, 3.02, z - .055, z + .055), 'plank', .010, 2, fine=.3); t.add(lathe([(.075, 0), (.075, .05), (.06, .06)], 4, (x, 0, z)), 'galvanised', sharp=30)
for i in range(9): z = -D + .1056 + (2 * D - .2111) * i / 8; t.add(box(-D, D, H - .045, H, z - .1, z + .1), ('plank', 'plank_pale')[i * 3 % 2], .005, 1, fine=.24)
for z in (-D, D): t.add(box(-D, D, H - .17, H - .045, z - .03, z + .03), 'plank_dark', .004, 1, fine=.3)
for x in (-D, D): t.add(box(x - .03, x + .03, H - .17, H - .045, -D, D), 'plank_dark', .004, 1, fine=.3)
for i in range(8):
    x, y = -D - .28 * (8 - i), .18 * (i + 1); t.add(box(x, x + .30, y - .045, y, -.52, .52), ('paint_red', 'paint_yellow', 'paint_blue', 'paint_green')[i % 4], .006, 2, fine=.24)
for s in (-1, 1):
    t.add(loft([[(x, y, s * .53 + q) for x, y in ((-3.24, 0), (-2.98, 0), (-D, H - .21), (-D, H), (-1.0, H), (-3.24, .16))] for q in (-.022, .022)]), 'plank_dark', .003, 1, sharp=30, fine=.4)
    t.add(tube([(-3.1, .95, s * .56), (-D, .95 + H - .10, s * .56)], .024, 10), 'paint_red', fine=.4)
    for x in (-3.1, -2.05): t.add(tube([(x, .10 + max(0, (x + 3.19) * .643), s * .56), (x, .95 + (x + 3.1) * .623, s * .56)], .020, 8), 'paint_red', fine=.4)
    # boards to hold on to, and to look out between
    t.add(box(-D, D, H + .74, H + .80, s * D - .035, s * D + .035), 'paint_red', .008, 2, fine=.3); t.add(box(-D, D, H + .10, H + .15, s * D - .02, s * D + .02), 'plank_dark', .004, 1, fine=.3)
    for i in range(8): x = -.77 + .22 * i; t.add(box(x - .07, x + .07, H + .06, H + .74, s * D - .032 * s, s * D - .010 * s), ('paint_blue', 'paint_yellow')[i % 2], .006, 1, fine=.3)
    for x in (-D, D): t.add(box(x - .035, x + .035, H + .74, H + .80, s * D, s * (.36 if x > 0 else .54)), 'paint_red', .008, 2, fine=.3); t.add(box(x - .016, x + .016, H + .06, H + .74, s * .91, s * (.38 if x > 0 else .56)), 'paint_green', .006, 1, fine=.3)
    # a roof of boards, laid over one another
    for i in range(7):
        f = lambda k: (s * (1.22 - 1.22 * k), 2.86 + .72 * k); (z0, y0), (z1, y1) = f(i / 7 - .02), f((i + 1) / 7); t.add(loft([[(x, y0 + .022, z0), (x, y0 + .048, z0), (x, y1 + .030, z1), (x, y1 + .004, z1)] for x in (-1.2, 1.2)]), ('shingle', 'brick_red')[i % 2], .003, 1, sharp=30, fine=.35)
    for x in (-D, D): t.add(tube([(x, 2.9, s * 1.12), (x, 3.54, 0)], .035, 6), 'plank_dark', sharp=30)
for x in (-D, D): t.add(loft([[(x + q, y, z) for z, y in ((-.92, 3.0), (.92, 3.0), (0, 3.50))] for q in (-.012, .012)]), 'paint_yellow', .003, 1, sharp=30, fine=.3)
for z in (-D, D): t.add(box(-D, D, 2.94, 3.02, z - .04, z + .04), 'plank_dark', .004, 1, fine=.3)
# to steer it by, and a flag that nothing moves
t.add(moved(lathe([(.150, -.012), (.168, -.012), (.172, 0), (.168, .012), (.150, .012), (.146, 0), (.150, -.012)], 28, (0, 0, 0), 'z'), (-.35, H + .92, -.80)), 'plank', sharp=50)
for k in range(4): a = k * PI / 4; t.add(moved(box(-.215, .215, -.012, .012, -.009, .009), (-.35, H + .92, -.80), (0, 0, a)), 'plank_dark', .004, 2)
t.add(tube([(-.35, H + .92, -.95), (-.35, H + .92, -.77)], .018, 10), 'galvanised'); t.add(tube([(D, 3.5, 0), (D, 4.12, 0)], .012, 8), 'galvanised')
t.add(sheet(lambda u, v: (D + .42 * u, 4.10 - .26 * v - .10 * u * u, .03 * math.sin(u * 7)), 10, 6), 'kite_cloth', sharp=80)

# ---------------------------------------------------------------- and down again: from (0, 0) along +x, `run` far and `drop` deep, and out over .5 more
def slide(name, run, drop, floor, side):
    t = new(name); P = curve([(-.14, 0), (.10, 0), (run * .30, -drop * .24), (run * .62, -drop * .66), (run * .90, -drop * .965), (run + .06, -drop), (run + .45, -drop + .005)], 6)
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); n = np.c_[-T[:, 1], T[:, 0]]
    at = lambda i, h, z: (P[i, 0] + n[i, 0] * h, P[i, 1] + n[i, 1] * h, z); I = range(len(P))
    bed = lambda d: [(.02 - d, -.27), (-d, -.20), (-d, 0), (-d, .20), (.02 - d, .27)]
    t.add(loft([[at(i, h, z) for h, z in bed(0) + bed(.018)[::-1]] for i in I]), 'slide_steel', sharp=50)
    for s in (-1, 1):
        t.add(loft([[at(i, h * min(1, .45 + i * .16) if h > 0 else h, s * z) for h, z in ((-.05, .262), (.20, .262), (.20, .305), (-.05, .305))] for i in I]), side, .008, 2, sharp=50)
        for k in (.36, .74): i = int(len(P) * k); x, y = P[i]; t.add(tube([(x, floor, s * .30), (x, y - .03, s * .28)], .022, 8), 'galvanised', fine=.5)
        t.add(tube(curve([(-.10, .02, s * .30), (-.06, .55, s * .30), (.10, .68, s * .30), (.42, .40, s * .30), (.52, .02 - drop * .1, s * .30)], 5), .017, 8), side)
    for k in (.36, .74): i = int(len(P) * k); t.add(tube([(P[i, 0], P[i, 1] - .06, -.29), (P[i, 0], P[i, 1] - .06, .29)], .018, 8), 'galvanised')
slide('slide_long', 4.0, 1.86, -2.16, 'paint_red'); slide('slide_short', 2.5, 1.14, -1.44, 'paint_yellow')

# ---------------------------------------------------------------- seats that hang: a frame for four, 1.05 from one to the next, their hooks at 2.45
t = new('swing_frame'); L = 1.5 * 1.05 + .62
t.add(tube([(-L - .12, 2.53, 0), (L + .12, 2.53, 0)], .045, 14), 'paint_blue', sharp=60, fine=.35)
for x in (-L, 0, L):
    for s in (-1, 1): t.add(tube([(x, 2.53, 0), (x, .0, s * .95)], .036, 12), 'paint_yellow' if x else 'paint_red', fine=.35); t.add(lathe([(.075, 0), (.075, .015), (.05, .03)], 14, (x, 0, s * .95)), 'galvanised', sharp=40)
    t.add(tube([(x, 1.05, -.555), (x, 1.05, .555)], .022, 8), 'galvanised', fine=.35); t.add(lathe([(.062, -.07), (.066, -.06), (.066, .06), (.062, .07)], 16, (x, 2.53, 0), 'x'), 'galvanised', sharp=40)
for i in range(4):
    for s in (-1, 1): x = (i - 1.5) * 1.05 + s * .22; t.add(lathe([(.050, -.018), (.054, 0), (.050, .018)], 14, (x, 2.53, 0), 'x'), 'gun_steel', sharp=40); t.add(tube([(x + .014 * math.cos(a), 2.462 + .022 * math.sin(a), 0) for a in np.arange(12) / 12 * TAU], .005, 6, cap='loop'), 'gun_steel')
def hung(name, st):
    t = new(name); L = 1.97
    for s in (-1, 1):
        for k in range(26): y = -.02 - .072 * k; t.add(moved(tube([(.012 * math.cos(a), .044 * math.sin(a), 0) for a in np.arange(8) / 8 * TAU], .0036, 5, cap='loop'), (s * .22, y - .03, 0), (0, PI / 2 * (k % 2), 0)), 'chain_iron')
        t.add(box(s * .22 - .012, s * .22 + .012, -L - .02, -L + .10, -.022, .022), 'galvanised', .003, 1)
    t.add(sheet(lambda u, v: (-.23 + .46 * u, -L - .035 * math.sin(u * PI) - .012 * (2 * v - 1) ** 2, -.10 + .20 * v), 12, 5, .022), st, sharp=60)
hung('swing_a', 'paint_red'); hung('swing_b', 'paint_black')

# ---------------------------------------------------------------- a board on a trestle: it turns about (0, 0), which is .52 over the floor
t = new('seesaw'); t.add(box(-1.6, 1.6, -.03, .03, -.115, .115), 'paint_yellow', .010, 3, fine=.2); t.add(box(-1.56, 1.56, -.075, -.03, -.03, .03), 'plank_dark', .004, 1, fine=.3)
for s in (-1, 1):
    t.add(box(min(s * 1.22, s * 1.58), max(s * 1.22, s * 1.58), .03, .055, -.15, .15), 'paint_red' if s < 0 else 'paint_blue', .010, 3, fine=.15); t.add(tube(curve([(s * 1.02, .03, -.10), (s * 1.02, .22, -.12), (s * 1.02, .29, 0), (s * 1.02, .22, .12), (s * 1.02, .03, .10)], 6), .014, 9), 'galvanised'); t.add(lathe([(.055, 0), (.075, -.02), (.085, -.07), (.075, -.10), (0, -.105)], 16, (s * 1.42, -.05, 0)), 'rubber', sharp=60)
t = new('seesaw_foot'); t.add(tube([(0, .47, -.24), (0, .47, .24)], .030, 12), 'galvanised')
for s in (-1, 1): [t.add(tube([(0, .47, s * .22), (d * .30, 0, s * .30)], .030, 10), 'paint_green') for d in (-1, 1)]; t.add(tube([(-.18, .19, s * .264), (.18, .19, s * .264)], .016, 8), 'paint_green')

# ---------------------------------------------------------------- what goes round
t = new('roundabout'); R = 1.35
t.add(lathe([(.30, .055), (R - .06, .055), (R - .01, .075), (R, .105), (R - .01, .135), (R - .05, .150)], 64), 'paint_red', sharp=50, fine=.2)
for i in range(8): t.add(loft([[(r * math.cos(a), .150 + .004, -r * math.sin(a)) for r in (.12, .5, .9, R - .05)] for a in np.linspace(i / 8 * TAU, (i + 1) / 8 * TAU, 7)], (False, False), False), ('paint_yellow', 'paint_blue')[i % 2], sharp=60, one=(0, 1, 0), fine=.2)
t.add(lathe([(.13, .15), (.12, .19), (.05, .21), (.045, .92), (.075, .94), (.075, .97), (0, .985)], 24), 'paint_white', sharp=45, fine=.2)
for i in range(4): a = i / 4 * TAU + .3; e = lambda r, y, b=0: (r * math.cos(a + b), y, -r * math.sin(a + b)); t.add(tube(curve([e(R - .13, .15, -.32), e(R - .13, .66, -.32), e(R - .15, .84, -.22), e(R - .15, .86, 0), e(R - .15, .84, .22), e(R - .13, .66, .32), e(R - .13, .15, .32)], 6), .020, 10), 'galvanised'); t.add(tube([e(R - .15, .86), e(.05, .90)], .016, 8), 'galvanised', fine=.3)
# ---------------------------------------------------------------- sand, 3.2 across, and something that somebody took trouble over
t = new('sand_big'); W = 1.6
for a in range(4):
    turn = (0, a * PI / 2, 0); t.add(moved(box(-W - .05, W - .05, 0, .24, W - .05, W + .05), (0, 0, 0), turn), 'plank', .008, 2, fine=.25); t.add(moved(box(-W + .3, W - .3, .24, .265, W - .19, W + .07), (0, 0, 0), turn), ('paint_red', 'paint_yellow', 'paint_blue', 'paint_green')[a], .006, 2, fine=.25)
KEEP = (-.45, -.35)
def dune(u, v):
    x, z = (u * 2 - 1) * (W - .05), (v * 2 - 1) * (W - .05); g = lambda a, b, h, k: h * math.exp(-((x - a) ** 2 + (z - b) ** 2) * k)
    r = math.hypot(x - KEEP[0], z - KEEP[1]); moat = -.085 * math.exp(-((r - .72) * 9) ** 2); return x, .15 + g(.1, .05, .09, 7) + g(*KEEP, .11, 5) + g(1.05, .9, .13, 5) - g(.95, .25, .13, 7) + moat + .014 * math.sin(x * 9) * math.sin(z * 11 + 2) + .006 * math.sin(x * 29 + z * 17), z
t.add(sheet(dune, 50, 50), 'sand', sharp=80, one=(0, 1, 0))
def tower(x, z, r, h, y=.16):
    x, z = x + KEEP[0], z + KEEP[1]; t.add(lathe([(r * 1.12, y), (r, y + h * .5), (r * .93, y + h), (r * .74, y + h), (r * .72, y + h - .02), (0, y + h - .02)], 26, (x, 0, z)), 'sand_wet', sharp=45)
    for k in range(6): a = k / 6 * TAU; t.add(moved(box(-.012, .012, 0, .028, -.017, .017), (x + r * .84 * math.cos(a), y + h - .003, z - r * .84 * math.sin(a)), (0, a, 0)), 'sand_wet', .003, 1)
for i in range(4): a = i * PI / 2 + PI / 4; tower(.42 * math.cos(a), .42 * math.sin(a), .085, .26)
tower(0, 0, .15, .44)
for i in range(4): a = i * PI / 2; t.add(moved(box(-.22, .22, .16, .31, -.030, .030), (KEEP[0] + .297 * math.cos(a), 0, KEEP[1] - .297 * math.sin(a)), (0, a + PI / 2, 0)), 'sand_wet', .012, 2, fine=.12)
t.add(tube([(KEEP[0], .56, KEEP[1]), (KEEP[0], .78, KEEP[1])], .004, 5), 'toy_wood'); t.add(sheet(lambda u, v: (KEEP[0] + .10 * u, .775 - .07 * v * (1 - u) - .035 * u, KEEP[1] + .008 * math.sin(u * 6)), 5, 4), 'kite_cloth', sharp=80)
for x, z, a in ((.75, -.95, 1.35), (1.1, -.55, 0)): t.add(moved(lathe([(.070, 0), (.092, .165), (.100, .168), (.098, .174), (.088, .163), (.064, .008), (0, .008)], 26), (x, .19 if a else .155, z), (a, .4, 0)), 'toy_blue' if a else 'toy_red', sharp=50)

# ---------------------------------------------------------------- to climb over: half a ball of pipe
t = new('dome'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.6); up = lambda v: A(v.co.x, max(0, v.co.z), -v.co.y)
for e in bm.edges:
    a, b = e.verts
    if min(a.co.z, b.co.z) < -.02: continue
    p, q = up(a), up(b); k = (p + q) / 2; t.add(tube([p, q], .019, 8), ('paint_red', 'paint_yellow', 'paint_blue', 'paint_green')[int(k[1] * 2.6) % 4], fine=.5)
for v in bm.verts:
    if v.co.z > -.02: t.add(ball(.036, up(v), 10), 'galvanised')
bm.free()

# ---------------------------------------------------------------- on springs
def coil(t, y1=.42): t.add(tube([(.085 * math.cos(a), .03 + (y1 - .03) * a / (5 * TAU), .085 * math.sin(a)) for a in np.linspace(0, 5 * TAU, 91)], .014, 7), 'gun_steel'); t.add(lathe([(.17, 0), (.17, .02), (.10, .035), (0, .035)], 24), 'galvanised', sharp=40); t.add(lathe([(0, y1), (.12, y1), (.12, y1 + .02), (0, y1 + .02)], 24), 'galvanised', sharp=40)
def grips(t, x, y): t.add(tube([(x, y, -.17), (x, y, .17)], .015, 10), 'galvanised'); [t.add(tube([(x, y, s * .10), (x, y, s * .175)], .021, 10), 'rubber') for s in (-1, 1)]; t.add(tube([(-.02, .50, -.19), (-.02, .50, .19)], .014, 8), 'galvanised')
t = new('snail'); coil(t)
body = [(-.46, .47, .02, .012), (-.40, .48, .05, .03), (-.22, .50, .085, .055), (0, .51, .095, .065), (.20, .52, .09, .065), (.34, .58, .075, .075), (.42, .70, .065, .07), (.45, .82, .068, .065), (.46, .90, .045, .04), (.46, .925, .012, .01)]
P = np.array([(x, y) for x, y, *_ in body]); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
t.add(loft([[(x - d[1] * q[1], y + d[0] * q[1], q[0]) for q in egg(w, h, 2.2, 22)] for (x, y, w, h), d in zip(body, T)]), 'snail_skin', sharp=70, sub=1)
for s in (-1, 1): t.add(tube(curve([(.46, .90, s * .03), (.48, 1.0, s * .05), (.50, 1.06, s * .065)], 4), .008, 7), 'snail_skin'); t.add(ball(.017, (.50, 1.065, s * .066), 10), 'ink_shiny')
for s in (-1, 1): t.add(moved(lathe([(.245, 0), (.235, .045), (.17, .085), (.08, .105), (0, .11)] if s > 0 else [(.245, 0), (.235, -.045), (.17, -.085), (.08, -.105), (0, -.11)], 36, (0, 0, 0), 'z'), (-.12, .78, 0)), 'snail_shell', sharp=70); t.add(tube([(-.12 + r * math.cos(a), .78 + r * math.sin(a), s * (.012 + .108 * (1 - (r / .25) ** 2) ** .62)) for a, r in ((q, .235 - .0115 * q) for q in np.linspace(0, 5.6 * PI, 80))], .009, 6), 'snail_line')
t.add(cushion(.12, .035, .11, (.12, .60, 0), 2.8, 24, 6, .01), 'paint_red', sharp=80); grips(t, .36, .74)
t = new('fish'); coil(t); side = np.array([(.50 * math.cos(a), .72 + (.24 + .02 * math.cos(a)) * math.sin(a)) for a in np.arange(40) / 40 * TAU]); side[:, 0] -= .02
c = A(-.02, .72); t.add(loft([front((side - c) * k + c, z) for k, z in ((.80, -.105), (.95, -.085), (1, -.04), (1, .04), (.95, .085), (.80, .105))]), 'fish_blue', sharp=60, fine=.16)
for s in (-1, 1):
    t.add(loft([front(np.array(q), s * z) for q in ([(.12, .56), (.40, .62), (.44, .72), (.38, .83), (.14, .90), (.05, .72)],) for z in (.100, .112)]), 'fish_pale', .004, 2, sharp=40); t.add(moved(lathe([(.034, 0), (.032, .010), (0, .014)] if s > 0 else [(.034, 0), (.032, -.010), (0, -.014)], 20, (0, 0, 0), 'z'), (.29, .77, s * .112)), 'ink_shiny')
    for k in range(3): t.add(tube([(-.05 - .13 * k + .055 * math.cos(a), .72 + .13 * math.sin(a), s * .107) for a in np.linspace(-1.2, 1.2, 9)], .007, 6), 'fish_pale')
t.add(loft([front(np.array([(-.46, .72), (-.74, .94), (-.70, .72), (-.74, .50)]), z) for z in (-.035, .035)]), 'fish_blue', .015, 3, sharp=40); t.add(loft([front(np.array([(-.20, .93), (.02, .955), (-.10, 1.10), (-.26, 1.06)]), z) for z in (-.025, .025)]), 'fish_pale', .010, 2, sharp=40); t.add(cushion(.13, .03, .13, (.10, .97, 0), 2.8, 24, 6, .01), 'paint_yellow', sharp=80); grips(t, .30, .97)

# ---------------------------------------------------------------- a pipe one can get through, lying as deep as its own wall is thick. Along x, 3.4 long
t = new('pipe'); r0, r1, cy, hx = .62, .75, .63, 1.7; ring = lambda r, x, n=40: [(x, cy + r * math.sin(a), r * math.cos(a)) for a in np.arange(n) / n * TAU]
t.add(loft([ring(r0, x) for x in np.linspace(-hx, hx, 18)] + [ring(r0 + .03, hx + .03), ring(r1 - .02, hx + .03), ring(r1, hx)] + [ring(r1, x) for x in np.linspace(hx, -hx, 18)[1:]] + [ring(r1 - .02, -hx - .03), ring(r0 + .03, -hx - .03), ring(r0, -hx)], (False, False)), 'pipe_grey', sharp=40)
for x, st in ((-1.15, 'paint_yellow'), (0, 'paint_red'), (1.15, 'paint_blue')): t.add(loft([ring(r1 + .003, x - .22), ring(r1 + .004, x - .21), ring(r1 + .004, x + .21), ring(r1 + .003, x + .22)], (False, False)), st, one='out', sharp=60)
# somebody has been in here with a piece of chalk: four of them, holding hands, and a fifth a little way off
def man(x, a0, k=1.):
    q = lambda u, v: (x + u * k, cy + (r0 - .004) * math.sin(a0 + v * k / r0), (r0 - .004) * math.cos(a0 + v * k / r0)); w = .0045; line = lambda pts: t.add(tube([q(*p) for p in pts], w, 5), 'chalk')
    line([(.032 * math.cos(b), .16 + .032 * math.sin(b)) for b in np.linspace(0, TAU, 13)]); line([(0, .128), (0, .05)]); line([(0, .05), (-.028, 0)]); line([(0, .05), (.028, 0)]); line([(-.055, .085), (0, .105), (.055, .085)])
for x in (-.6, -.49, -.38, -.27): man(x, -.25)
man(.55, -.25, 1.25)

# ---------------------------------------------------------------- a house as high as somebody of nine. 2.3 square, its door at +z, .76 wide
t = new('cottage'); h = 1.15; X = .38; T_ = .035
def wall(x0, x1, y0, y1, side):
    n = max(1, round((y1 - y0) / .16))
    for i in range(n): a, b = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n; s = box(x0, x1, a + .004, b, h - T_, h + (.010 if i % 2 else .004)); t.add(moved(s, (0, 0, 0), (0, side * PI / 2, 0)), 'paint_white' if side % 2 == 0 else 'paint_white', fine=.3)
for x0, x1, y0, y1 in ((-h, -.98, 0, 1.92), (-.98, -.54, 0, .85), (-.98, -.54, 1.42, 1.92), (-.54, -X, 0, 1.92), (X, .54, 0, 1.92), (.54, .98, 0, .85), (.54, .98, 1.42, 1.92), (.98, h, 0, 1.92), (-X, X, 1.82, 1.92)): wall(x0, x1, y0, y1, 0)
wall(-h, h, 0, 1.92, 2)
for side in (1, 3): [wall(*q, side) for q in ((-h, -.4, 0, 1.92), (.4, h, 0, 1.92), (-.4, .4, 0, .85), (-.4, .4, 1.42, 1.92))]
for a in range(4): t.add(moved(box(h - .05, h + .03, 0, 1.94, h - .05, h + .03), (0, 0, 0), (0, a * PI / 2, 0)), 'fence_blue', .008, 2, fine=.3)
def frame(x0, x1, y0, y1, side, w=.045):
    for q in ((x0 - w, x1 + w, y1, y1 + w), (x0 - w, x1 + w, y0 - w, y0), (x0 - w, x0, y0, y1), (x1, x1 + w, y0, y1)): t.add(moved(box(*q, h - .05, h + .025), (0, 0, 0), (0, side * PI / 2, 0)), 'fence_blue', .005, 1, fine=.3)
for x in (-.76, .76): frame(x - .22, x + .22, .85, 1.42, 0); t.add(box(x - .010, x + .010, .85, 1.42, h - .02, h), 'fence_blue', .003, 1); t.add(box(x - .30, x + .30, .66, .80, h, h + .14), 'fence_red', .008, 2); [t.add(moved(cushion(.035, .03, .03, (0, 0, 0), 2.2, 10, 4), (x - .22 + .11 * i, .83 + .02 * (i % 2), h + .07)), ('plastic_red', 'plastic_yellow', 'plastic_white')[i % 3]) for i in range(5)]
for side in (1, 3): frame(-.4, .4, .85, 1.42, side); t.add(moved(box(-.01, .01, .85, 1.42, h - .02, h), (0, 0, 0), (0, side * PI / 2, 0)), 'fence_blue', .003, 1)
for q in ((-X - .05, -X, 0, 1.82), (X, X + .05, 0, 1.82), (-X - .05, X + .05, 1.82, 1.87)): t.add(box(*q, h - .06, h + .03), 'fence_blue', .005, 1, fine=.3)
for s in (-1, 1):
    for i in range(7): f = lambda k: (s * (1.42 - 1.42 * k), 1.80 + .86 * k); (x0, y0), (x1, y1) = f(i / 7 - .02), f((i + 1) / 7); t.add(loft([[(x0, y0 + .022, z), (x0, y0 + .050, z), (x1, y1 + .032, z), (x1, y1 + .004, z)] for z in (-1.40, 1.40)]), ('shingle', 'brick_red')[i % 2], .003, 1, sharp=30, fine=.4)
    t.add(loft([[(x, y, s * h + q) for x, y in ((-h, 1.92), (h, 1.92), (0, 2.63))] for q in (-.02, .02)]), 'paint_white', .003, 1, sharp=30, fine=.3)
t.add(box(-.09, .09, 2.10, 2.28, h, h + .035), 'paint_yellow', .010, 2)
for i in range(4): t.add(moved(box(-.13, .13, 2.42 + .11 * i, 2.52 + .11 * i, -.13, .13), (.62, 0, -.4), (0, .02 * i, 0)), 'brick_red', .006, 1)
# a table for two inside, and what they were having
t.add(lathe([(.02, .44), (.30, .44), (.31, .452), (.30, .465), (0, .465)], 30, (-.35, 0, -.45)), 'paint_yellow', sharp=40); t.add(lathe([(.14, 0), (.13, .02), (.035, .05), (.035, .44)], 18, (-.35, 0, -.45)), 'plank', sharp=50)
for x, z in ((-.35, .05), (.17, -.45)): t.add(lathe([(.15, .255), (.155, .27), (.15, .285), (0, .285)], 22, (x, 0, z)), 'fence_red', sharp=40); [t.add(tube([(x + .10 * math.cos(a), .26, z + .10 * math.sin(a)), (x + .135 * math.cos(a), 0, z + .135 * math.sin(a))], .014, 8), 'plank') for a in (0.4, 2.5, 4.6)]
for x, z in ((-.35, -.29), (-.18, -.47)): t.add(lathe([(.030, .466), (.058, .472), (.060, .476), (0, .474)], 20, (x, 0, z)), 'bowl_white', sharp=60); t.add(lathe([(.014, .476), (.026, .490), (.030, .515), (.028, .515), (.022, .490), (0, .484)], 18, (x, 0, z)), 'bowl_white', sharp=60)
t.add(lathe([(.030, .466), (.055, .49), (.058, .53), (.035, .565), (.030, .572), (.012, .580), (.012, .592), (0, .598)], 24, (-.46, 0, -.50)), 'bowl_white', sharp=60); t.add(tube(curve([(-.405, .505, -.50), (-.37, .52, -.50), (-.35, .56, -.50)], 4), [.012] * 4 + [.007] * 5, 8), 'bowl_white')
t = new('cottage_door'); w = .752       # its hinge at 0, along +x
for i in range(5): a = i * w / 5; t.add(box(a + .003, a + w / 5 - .001, .015, 1.80, -.014, .014), 'fence_red', .004, 1, fine=.3)
for y in (.25, 1.45): t.add(box(.03, w - .03, y, y + .10, .014, .028), 'fence_blue', .004, 1, fine=.3); t.add(box(.03, w - .03, y, y + .10, -.028, -.014), 'fence_blue', .004, 1, fine=.3)
for s in (-1, 1): t.add(ball(.028, (w - .07, .92, s * .045), 12), 'brass'); t.add(tube([(w - .07, .92, 0), (w - .07, .92, s * .04)], .010, 8), 'brass')

# ---------------------------------------------------------------- and what stands about
t = new('park_bench')
for x in (-.68, .68): t.add(tube(curve([(x, 0, .22), (x, .22, .19), (x, .42, .20), (x, .44, .0), (x, .42, -.17), (x, .62, -.24), (x, .86, -.30)], 5), .022, 9), 'gun_paint'); t.add(tube(curve([(x, .40, -.13), (x, .20, -.22), (x, 0, -.27)], 4), .022, 9), 'gun_paint')
for i in range(4): z = .175 - .105 * i; t.add(box(-.86, .86, .452, .480, z - .044, z + .044), 'bench_green', .007, 2, fine=.25)
for i in range(3): y = .56 + .115 * i; t.add(moved(box(-.86, .86, -.044, .044, -.013, .013), (0, y, -.205 - .034 * i), (-.28, 0, 0)), 'bench_green', .007, 2, fine=.25)
t = new('lamp_post'); t.add(lathe([(.13, 0), (.13, .03), (.10, .06), (.075, .22), (.082, .25), (.05, .30), (.042, .9), (.036, 1.9), (.05, 1.93), (.05, 1.97), (.034, 2.0), (.034, 2.10), (.085, 2.16), (.095, 2.19), (0, 2.19)], 22), 'gun_paint', sharp=45, fine=.3); t.add(ball(.165, (0, 2.35, 0), 26), 'globe', sharp=80); t.add(lathe([(.10, 2.495), (.075, 2.53), (.02, 2.55), (.012, 2.60), (0, 2.605)], 22), 'gun_paint', sharp=45)
# a clump of them, to be seen from further off
t = new('clump'); t.add(cushion(.36, .02, .20, (0, .01, 0), 2.6, 14, 3), 'grass_felt', sharp=80)
for i in range(13):
    x, z, h = rnd(i) * .62 - .31, rnd(i + 40) * .32 - .16, .15 + .13 * rnd(i + 80); t.add(tube([(x, .02, z), (x + .01, h, z)], .0032, 3), 'plastic_leaf')
    for k in range(2): t.add(moved(sheet(lambda u, v: ((v - .5) * .030 * math.sin(PI * min(1, u + .05)), .07 * u, .025 * u * u), 2, 1), (x, .03 + .04 * k, z), (0, k * 2.4 + i, 0)), 'plastic_leaf', sharp=80)
    q = [((.036 if j % 2 == 0 else .017) * math.cos(j / 10 * TAU), (.004 if j % 2 == 0 else 0), (.036 if j % 2 == 0 else .017) * math.sin(j / 10 * TAU)) for j in range(10)]; t.add(moved(loft([q, [(a * .2, .008, b * .2) for a, _, b in q]], (True, True)), (x + .01, h, z), (.6, i, 0)), ('plastic_red', 'plastic_yellow', 'plastic_white')[i % 3], sharp=60); t.add(moved(box(-.007, .007, .004, .014, -.007, .007), (x + .01, h, z), (.6, i, 0)), 'plastic_yellow' if i % 3 != 1 else 'toy_wood')
# a tree, moulded and hung with leaves of cloth; whatever the season is
def tree(name, seed, k, crown):
    t = new(name); P = curve([(0, -.02, 0), (.02, .25, .01), (.04, .7, .01), (-.03, 1.25, .03), (.02, 1.8, 0), (.0, 2.3, 0)], 5); n = len(P)
    f = lambda a, i: 1 + .16 * max(0, 1 - i / 5) * math.cos(a * 5 + seed) + .05 * math.sin(a * 3 + i * .5)
    R = [(.155 * math.exp(-i / 2.2) + .098 - .045 * i / n) * k for i in range(n)]
    t.add(loft([[(p[0] * k + r * f(a, i) * math.cos(a), p[1] * k, p[2] * k + r * f(a, i) * math.sin(a)) for a in np.arange(14) / 14 * TAU] for i, (p, r) in enumerate(zip(P, R))]), 'trunk', sharp=80, fine=.3)
    for (x, y, z), _ in crown[1:5]: Q = curve([(0, 1.35, .02), (x * .35, 1.68, z * .35), (x * .85, y - .05, z * .85)], 5) * k; t.add(tube(Q, [(.052 - .0032 * i) * k for i in range(len(Q))], 8), 'trunk', sharp=80)
    crowned(t, [(tuple(np.array(c) * k), r * k) for c, r in crown], seed, ('crown', 'leaf_mid', 'leaf_deep', 'leaf_pale', 'leaf_mid'), 'trunk')
    # set in a ring of stone, with what has been put over its foot
    for i in range(9): a, b = i / 9 * TAU + .02, (i + 1) / 9 * TAU - .02; t.add(loft([[(r * math.cos(q), y, r * math.sin(q)) for r, y in ((.36, 0), (.36, .075), (.46, .075), (.46, 0))] for q in np.linspace(a, b, 5)]), 'pipe_grey', .008, 2, sharp=40)
    t.add(lathe([(.37, .035), (.25, .05), (0, .055)], 22), 'soil', one=(0, 1, 0), sharp=80)
tree('tree_a', 1, 1., [((0, 2.55, 0), .72), ((.58, 2.30, .12), .50), ((-.50, 2.38, .36), .50), ((-.22, 2.24, -.56), .48), ((.34, 2.85, -.30), .50), ((-.14, 3.12, .14), .48)])
tree('tree_b', 4, .82, [((0, 2.6, 0), .66), ((.50, 2.55, -.22), .46), ((-.46, 2.30, -.18), .50), ((.10, 2.28, .52), .48), ((-.24, 2.95, .20), .46), ((.16, 3.30, -.06), .40)])
# little flags on a string, 6 long
t = new('bunting'); sag = lambda x: -.34 * (1 - (x / 3) ** 2); t.add(tube([(x, sag(x), 0) for x in np.linspace(-3, 3, 31)], .004, 5), 'string')
for i in range(19): x = -2.85 + .3167 * i; t.add(sheet(lambda u, v, x=x, i=i: (x + (u - .5) * .21 * (1 - v), sag(x + (u - .5) * .2) * (1 - v) + sag(x) * v - .25 * v, .025 * math.sin(v * 4 + i) * v), 4, 5), ('paint_red', 'canvas', 'paint_blue', 'paint_yellow', 'paint_green')[i % 5], sharp=80)
# what is over each of their doors, as if it were a front door: its wall at z = 0
def porch(s, st):
    t = new(f'porch_{s}')
    for x in (-.86, .86): t.add(box(x - .045, x + .045, 0, 2.28, .84, .93), 'paint_white', .008, 2, fine=.3); t.add(box(x - .07, x + .07, 0, .14, .815, .955), 'paint_white', .008, 2); t.add(box(x - .035, x + .035, 2.20, 2.28, 0, .90), 'paint_white', .004, 1, fine=.3)
    t.add(box(-.95, .95, 2.28, 2.37, .84, .93), 'paint_white', .006, 2, fine=.3)
    for k in (-1, 1):
        for i in range(6): f = lambda q: (k * (1.16 - 1.16 * q), 2.27 + .56 * q); (x0, y0), (x1, y1) = f(i / 6 - .02), f((i + 1) / 6); t.add(loft([[(x0, y0 + .015, z), (x0, y0 + .040, z), (x1, y1 + .026, z), (x1, y1, z)] for z in (0, 1.06)]), st, .003, 1, sharp=30, fine=.35)
        t.add(box(k * .72 - .13, k * .72 + .13, 0, .24, .12, .34), 'terracotta', .02, 3); crowned(t, [((k * .72, .37, .23), .150), ((k * .72 + .04, .45, .24), .10)], k + 3, ('crown', 'leaf_mid', 'leaf_pale', 'leaf_deep'), None, .12, 70, .055, step=2); [t.add(moved(cushion(.022, .02, .022, (0, 0, 0), 2, 8, 4), (k * .72 + .15 * math.cos(j * 2.4), .36 + .03 * j, .23 + .14 * math.sin(j * 2.4))), 'plastic_white') for j in range(5)]
    t.add(loft([[(x, y, z) for x, y in ((-1.0, 2.33), (1.0, 2.33), (0, 2.80))] for z in (.86, .885)]), 'paint_white', .003, 1, sharp=30, fine=.3); stamp(t, s, .13, .886, .894, (0, 2.50))
    t.add(box(-.42, .42, 0, .022, .16, .66), 'rope', .006, 2, fine=.2)
for s in SUITS: porch(s, SU[s])
# the way down: twelve steps of .18, .30 deep and 1.9 broad, from (0, 0) along +x; and the landing they go down from, 2 by 4, its middle at 0
t = new('stairway'); B = .95
for i in range(11):
    x, y = .30 * i, -.18 * (i + 1); f = lambda z: [(x - .012, y - .042, z), (x - .012, y, z), (x + .318, y, z), (x + .330, y - .004, z), (x + .336, y - .013, z), (x + .336, y - .029, z), (x + .330, y - .038, z), (x + .318, y - .042, z)]
    for z0, z1 in ((-B, -.02), (-.016, B)) if i % 3 == 1 else ((-B, B),): t.add(loft([f(z0), f(z1)]), ('plank', 'plank_pale', 'plank')[i % 3], sharp=30, fine=.24)
    t.add(box(x - .004, x + .012, y - .002, y + .140, -B, B), 'fence_blue' if i % 2 else 'paint_yellow', .002, 1, fine=.24); t.add(loft([[(x + .012, y + a, z), (x + .030, y + a, z), (x + .012, y + a + .018, z)] for a in (0,) for z in (-B, B)]), 'plank_dark', sharp=30, fine=.3)
    for z in (-B + .07, 0, B - .07): t.add(lathe([(.006, 0), (.0055, .0012), (0, .0016)], 8, (x + .29, y, z)), 'galvanised', sharp=60)
t.add(box(3.296, 3.312, -2.158, -2.02, -B, B), 'fence_blue', .002, 1, fine=.24)
for s_ in (-1, 1): t.add(loft([[(x, y, s_ * (B + .02) + q) for x, y in ((-.05, .03), (.06, .03), (3.40, -1.975), (3.40, -2.16), (3.20, -2.16), (-.05, -.30))] for q in (-.020, .020)]), 'plank_dark', .006, 2, sharp=30, fine=.35)
t = new('landing')
for i in range(12):
    z = -2 + 4 * (i + .5) / 12; k = .9 * (rnd(i * 5) - .5); [t.add(box(a, b, -.038, 0, z - .1645, z + .1645), ('plank', 'plank_pale', 'plank')[(i * 5 + j) % 3], .003, 2, fine=.26) for j, (a, b) in enumerate(((-1, k - .0015), (k + .0015, 1.035)))]
    for x in (-.93, k - .05, k + .05, .95): [t.add(lathe([(.0055, 0), (.005, .0010), (0, .0014)], 7, (x, 0, z + q)), 'galvanised', sharp=60) for q in (-.10, .10)]
t.add(box(.985, 1.010, -.20, -.036, -2, 2), 'plank_dark', .004, 1, fine=.3)
# boards to stand behind: a metre of them, and the post at its left
t = new('rail_board'); t.add(box(-.05, .05, 0, 1.06, -.05, .05), 'plank_dark', .008, 2, fine=.3); t.add(box(0, 1, .94, 1.0, -.035, .035), 'fence_red', .008, 2, fine=.25); t.add(box(0, 1, .10, .16, -.02, .02), 'plank_dark', .004, 1, fine=.3)
for i in range(5): x = .145 + .178 * i; t.add(box(x - .055, x + .055, .05, .94, -.012, .012), 'paint_white', .005, 1, fine=.3)
# what the day comes in by: 1.7 square, just under the ceiling, which is y = 0
t = new('sky_light')
for a in range(4): t.add(moved(box(-.85, .77, -.10, 0, .77, .85), (0, 0, 0), (0, a * PI / 2, 0)), 'paint_white', .006, 2, fine=.3)
for i in range(3):
    for j in range(3): t.add(sheet(lambda u, v, i=i, j=j: (-.76 + .513 * (i + .02 + .96 * u), -.055 - .02 * math.sin(u * PI) * math.sin(v * PI), -.76 + .513 * (j + .02 + .96 * v)), 4, 4), 'sky_glow', one=(0, -1, 0), sharp=80)
for q in (-.257, .257): t.add(box(q - .012, q + .012, -.075, -.05, -.77, .77), 'paint_white', .002, 1, fine=.3); t.add(box(-.77, .77, -.075, -.05, q - .012, q + .012), 'paint_white', .002, 1, fine=.3)

# ---------------------------------------------------------------- a room of one's own
t = new('wardrobe'); w, d, hh = .76, .60, 2.08      # its back at z = 0; it opens to +z
cupboard(t, w, d, hh, 'ward_paint', 'ward_in', [(.19, .95), (1.05, 1.98)])
t.add(box(-w + .022, w - .022, 1.72, 1.738, .012, d - .06), 'ward_in', .002, 1, fine=.2); t.add(tube([(-w + .02, 1.62, .30), (w - .02, 1.62, .30)], .014, 10), 'chrome', fine=.3)
for x in (-w + .02, w - .02): t.add(lathe([(.026, -.006), (.026, 0), (.016, .004)], 16, (x, 1.62, .30), 'x'), 'chrome', sharp=50)
t = new('wardrobe_door'); q = w - .003     # hinge at 0, along +x, its face towards +z
framed(t, .002, q, .112, 2.064, 0, 'ward_paint', [(.20, .94), (1.04, 1.97)]); knob(t, (q - .036, 1.00, 0)); plate_(t, q - .036, .93, 0); [hinge(t, .001, y, .002) for y in (.32, 1.10, 1.86)]
def hanger(t, x, tilt=0): t.add(moved(tube(curve([(0, .0, 0), (.02, .05, 0), (0, .075, 0), (-.02, .06, 0)], 4), .0028, 6), (x, 1.565, .30), (0, PI / 2, 0)), 'galvanised'); t.add(moved(tube([(0, 0, 0), (-.20, -.09, 0), (.20, -.09, 0), (0, 0, 0)], .0065, 7), (x, 1.565, .30), (0, PI / 2 + tilt, 0)), 'toy_wood')
def gown(t, x, st, long=.95, i=0): hanger(t, x); t.add(sheet(lambda u, v: (x + .055 * math.sin(u * TAU) * (.6 + .5 * v) + .008 * math.sin(u * 19 + v * 3 + i), 1.555 - .10 * abs(math.cos(u * TAU)) * (1 if v < .02 else 1) - long * v, .30 + (.205 + .03 * v) * math.cos(u * TAU)), 32, 12), st, sharp=80)
t = new('kept_shut_hearts'); [gown(t, -.5 + .16 * i, 'sheet_white', .95, i) for i in range(5)]; [t.add(cushion(.20, .035, .16, (-.30 + .5 * (k // 3), .14 + .072 * (k % 3), .30), 5, 28, 5), ('quilt_rose', 'sheet_white', 'heart_cloth')[k % 3], sharp=80) for k in range(6)]
t = new('kept_shut_spades'); hanger(t, -.1, .5); hanger(t, .22, -.2)
for k in range(26): x = -.60 + 1.2 * rnd(k * 3); y = .4 + 1.0 * rnd(k * 5); t.add(moved(box(-.0035, .0035, -.06 - .10 * rnd(k), .06, 0, .0016), (x, y, .012), (0, 0, .35 * math.sin(k * 5))), 'trace')
t = new('kept_shut_diamonds'); [gown(t, -.55 + .17 * i, 'quilt_red', .8, i) for i in range(2)]
t = new('kept_shut_clubs'); t.add(cushion(.70, .14, .27, (0, .16, .30), 4, 40, 6), 'soil', sharp=80)
for i in range(30):
    x, z, L = -.62 + 1.24 * rnd(i), .10 + .40 * rnd(i + 50), .35 + .95 * rnd(i + 90); a = i * 2.4; P = curve([(x, .22, z), (x + .04 * math.cos(a), .22 + L * .6, z + .03 * math.sin(a)), (x + .10 * math.cos(a), .22 + L, z + .05 * math.sin(a))], 4); t.add(tube(P, [.0055 - .0004 * k for k in range(9)], 5), 'stalk')
    for k in range(3): b = a + k * 2.1; t.add(moved(sheet(lambda u, v: ((v - .5) * .075 * math.sin(PI * min(1, u * .92 + .06)), .02 * u, .15 * u), 5, 3), P[4 + 2 * k], (-.3 - .3 * k, b, 0)), 'clover' if k % 2 else 'clover_pale', sharp=80)
# a rug in rings, 2.5 by 1.8
def mat(name, cs):
    t = new(name); n = len(cs); f = lambda k, y, w=1.: [((.30 + .95 * k) * w * math.cos(a), y, (.95 * k - .05) * w * math.sin(a)) for a in np.arange(56) / 56 * TAU]
    for i in range(n): a, b = 1 - i / n * .78, 1 - (i + 1) / n * .78; t.add(loft([f(a, .002), f(a - .01, .010), f(b + .01, .010), f(b, .004)], (False, False)), cs[i], one=(0, 1, 0), sharp=70, fine=.25)
    t.add(loft([f(.22, .004), f(.21, .010), f(.21, .0105, .5), f(.21, .0105, .03)], (False, True)), cs[0], one=(0, 1, 0), sharp=70)
mat('mat_diamonds', ('quilt_red', 'canvas', 'kite_dark', 'canvas', 'quilt_red')); mat('mat_clubs', ('quilt_green', 'canvas', 'towel_b', 'wicker', 'quilt_green')); mat('mat_hearts', ('quilt_rose', 'sheet_white', 'heart_cloth', 'sheet_white', 'quilt_rose')); mat('mat_spades', ('quilt_grey', 'towel_d', 'felt_blue', 'towel_d', 'quilt_grey'))
# a table where kites were made: one half done, paper, reels
t = new('kite_bench')
for x in (-.85, .85):
    for z in (-.30, .30): t.add(tube([(x + .06 * (1 if x > 0 else -1), 0, z * 1.25), (x, .80, z * .7)], .022, 8), 'plank_dark')
    t.add(tube([(x, .35, -.32), (x, .35, .32)], .015, 7), 'plank_dark')
t.add(box(-1.1, 1.1, .80, .835, -.42, .42), 'plank', .008, 2, fine=.2)
kk = [(0, .36), (-.27, .07), (0, -.37), (.27, .07)]; t.add(loft([level(np.array(kk), y, (-.35, .02)) for y in (.8362, .8372)]), 'paper_kite', sharp=30); t.add(tube([(-.35, .846, -.38), (-.35, .846, .42)], .006, 6), 'spar'); t.add(tube([(-.66, .848, -.05), (-.04, .848, -.05)], .006, 6), 'spar')
for i, st in enumerate(('kite_cloth', 'paper_kite', 'kite_dark')): t.add(tube([(.30, .87 + .055 * (i == 2), -.24 + .085 * (i % 2) + .04 * (i == 2)), (1.0, .87 + .055 * (i == 2), -.24 + .085 * (i % 2) + .04 * (i == 2))], .034, 16), st)
for x, z in ((.45, .15), (.62, .22)): t.add(lathe([(.035, .836), (.035, .842), (.022, .845), (.022, .885), (.035, .888), (.035, .894), (0, .894)], 18, (x, 0, z)), 'toy_wood', sharp=40); t.add(lathe([(.024, .845), (.029, .865), (.024, .885)], 18, (x, 0, z)), 'string', one='out')
t.add(moved(box(-.09, .09, 0, .004, -.013, .013), (.10, .838, .24), (0, .6, 0)), 'chrome', .001, 1); t.add(tube(curve([(.02, .84, .30), (-.02, .845, .36), (.05, .845, .37), (.03, .84, .31)], 4), .005, 6), 'ink_shiny')
t = new('kite_plain'); t.add(loft([front(np.array(kk) * 1.15, z) for z in (.010, .013)]), 'paper_kite', sharp=30); t.add(tube([(0, .43, .008), (0, -.44, .008)], .005, 6), 'spar'); t.add(tube([(-.32, .08, .006), (.32, .08, .006)], .005, 6), 'spar'); t.add(tube(curve([(0, -.43, .01), (.05, -.58, .02), (-.03, -.72, .02), (.03, -.85, .01)], 5), .0025, 5), 'string')
# where things were sown, under a lamp of their own: what came up has not stopped
t = new('trough')
for x in (-.9, .9): [t.add(tube([(x, 0, z), (x, .62, z)], .022, 8), 'plank_dark') for z in (-.26, .26)]
t.add(box(-1.05, 1.05, .56, .60, -.33, .33), 'plank_dark', .004, 1, fine=.3)
for q in ((-1.05, 1.05, -.33, -.30), (-1.05, 1.05, .30, .33), (-1.05, -1.02, -.30, .30), (1.02, 1.05, -.30, .30)): t.add(box(q[0], q[1], .56, .80, q[2], q[3]), 'plank', .004, 1, fine=.25)
t.add(sheet(lambda u, v: (-1.02 + 2.04 * u, .755 + .012 * math.sin(u * 40) * math.sin(v * 9 + u * 7), -.30 + .60 * v), 30, 8), 'soil', one=(0, 1, 0), sharp=80)
for i in range(44):
    x, z = -.95 + 1.9 * rnd(i * 3 + 1), -.24 + .48 * rnd(i * 7 + 2); far = max(0, x) ** 2; L = .06 + .10 * rnd(i) + .55 * far * rnd(i + 31); a = i * 1.7; P = curve([(x, .755, z), (x + .01, .755 + L * .6, z), (x + .07 * L * math.cos(a), .755 + L, z + .2 * L * math.sin(a))], 3); t.add(tube(P, .0035, 5), 'stalk')
    for k in range(3 if L > .2 else 2): t.add(moved(sheet(lambda u, v, L=L: ((v - .5) * (.03 + .06 * L) * math.sin(PI * min(1, u * .92 + .06)), .01 * u, (.05 + .10 * L) * u), 4, 3), P[-1 - k * (1 if L > .2 else 0)], (-.35, a + k * 2.1 if L > .2 else a + k * PI, 0)), 'clover' if (i + k) % 2 else 'clover_pale', sharp=80)
# blankets over a line, and cushions: whoever is in there cannot be seen, and cannot see
t = new('tent')
for x in (-.75, .75): [t.add(tube(curve([(x, 0, s * .64), (x, .66, s * .33), (x, 1.32, 0), (x, 1.42, -s * .055)], 3), .015, 9), 'toy_wood') for s in (-1, 1)]; t.add(tube(np.array([(x + .021 * math.cos(a), 1.315 + .012 * math.sin(a * .5), .021 * math.sin(a)) for a in np.arange(30) / 10 * TAU]), .004, 5), 'string')
t.add(tube([(-.95, 1.335, 0), (.95, 1.335, 0)], .014, 10), 'toy_wood'); [t.add(ball(.024, (x, 1.335, 0), 12), 'toy_red') for x in (-.955, .955)]
# two blankets over one pole: they sag between what holds them, and lie down on the floor where they are too long
def draped(s, st, x0, x1, long, seed):
    def f(u, v):
        x = x0 + (x1 - x0) * u; d = long * v; fall = 1.52; slack = .05 * math.sin(PI * min(1, d / fall)) * (.55 + .45 * math.sin(PI * u)); k = min(1, d / fall); y = 1.352 - 1.342 * k; z = s * (.016 + .80 * k ** 1.02 - slack)
        fold = .030 * k * math.sin(u * 17 + seed + 1.3 * k) + .018 * k * math.sin(u * 31 + seed * 2.7)
        if d > fall: e = d - fall; z += s * e; y = .012 + .010 * (1 + math.sin(u * 21 + seed)) * min(1, e * 8); fold *= .5
        return x + .015 * math.sin(v * 5 + seed), y - .12 * abs(fold), z + s * (.022 + fold)
    t.add(sheet(f, 44, 26, -.006 * s), st, sharp=80)
    for v in (.004, .996): t.add(tube([f(u, v) for u in np.linspace(0, 1, 44)], .0055, 5), 'quilt_edge')
    for u in (0, 1): t.add(tube([f(u, v) for v in np.linspace(0, 1, 26)], .0055, 5), 'quilt_edge')
draped(1, 'quilt_rose', -.86, .80, 1.66, 1.); draped(-1, 'sheet_white', -.78, .88, 1.60, 4.)
t.add(cushion(.62, .06, .52, (0, .07, 0), 4, 40, 6), 'heart_cloth', sharp=80); t.add(moved(cushion(.20, .07, .20, (0, 0, 0), 3, 30, 7, .02), (-.3, .19, -.1), (0, .4, .1)), 'quilt_edge', sharp=80); t.add(moved(cushion(.20, .07, .20, (0, 0, 0), 3, 30, 7, .02), (.28, .19, .15), (.1, 1., 0)), 'quilt_rose', sharp=80)
# hung from the ceiling, 3 over the floor: struck so many times in one place that it has a dent as deep as a fist
t = new('strung'); t.add(tube([(0, 0, 0), (0, -1.0, 0)], .012, 7), 'chain_iron', fine=.3); t.add(lathe([(.05, 0), (.05, -.02), (0, -.025)], 14), 'galvanised', sharp=40)
for k in range(4): a = k * PI / 2 + .3; t.add(tube([(0, -1.0, 0), (.15 * math.cos(a), -1.22, .15 * math.sin(a))], .006, 6), 'chain_iron')
def hide(u, v): a = u * TAU; y = -1.22 - 1.02 * v; r = .185 * min(1, .86 + 4 * v, .86 + 4 * (1 - v)) + .004 * math.sin(v * 40); r -= .065 * math.exp(-((a - PI / 2) / .38) ** 2 - ((v - .42) / .13) ** 2); return r * math.cos(a), y, r * math.sin(a)
t.add(sheet(hide, 40, 30), 'bag_hide', one='out', sharp=80); t.add(lathe([(0, -1.222), (.160, -1.222)], 30), 'bag_hide', one=(0, 1, 0)); t.add(lathe([(.160, -2.24), (0, -2.24)], 30), 'bag_hide', one=(0, -1, 0))
for y in (-1.5, -1.56, -1.84): t.add(lathe([(.1875, y), (.1885, y + .022), (.1875, y + .044)], 40), 'tape', one='out')

# ---------------------------------------------------------------- where it was cooked. An island 2.4 by 1.1: six rings, four ovens
t = new('range'); t.add(box(-1.18, 1.18, .10, .86, -.53, .53), 'steel_body', .006, 2, fine=.2); t.add(box(-1.12, 1.12, 0, .10, -.47, .47), 'pot_iron', fine=.3); t.add(box(-1.2, 1.2, .86, .90, -.55, .55), 'steel_top', .010, 3, fine=.16)
for s in (-1, 1):
    turn = (0, 0 if s > 0 else PI, 0)
    for x in (-.60, .60): t.add(moved(box(x - .50, x + .50, .16, .66, .53, .555), (0, 0, 0), turn), 'enamel_cream', .012, 3, fine=.2); t.add(moved(box(x - .30, x + .30, .27, .50, .554, .560), (0, 0, 0), turn), 'oven_glass', .004, 2); t.add(moved(tube(curve([(x - .40, .60, .553), (x - .40, .60, .60), (x - .36, .60, .605), (x + .36, .60, .605), (x + .40, .60, .60), (x + .40, .60, .553)], 4), .011, 8), (0, 0, 0), turn), 'chrome')
    for i in range(6): x = -.95 + .38 * i; t.add(moved(lathe([(.030, .53), (.032, .545), (.026, .575), (0, .577)], 18, (x, .755, 0), 'z'), (0, 0, 0), turn), 'pot_iron', sharp=50); t.add(moved(box(x - .003, x + .003, .757, .783, .575, .580), (0, 0, 0), turn), 'paint_red')
    t.add(moved(tube([(-1.16, .845, .60), (1.16, .845, .60)], .014, 9), (0, 0, 0), turn), 'chrome', fine=.3); [t.add(moved(tube([(x, .845, .54), (x, .845, .60)], .010, 7), (0, 0, 0), turn), 'chrome') for x in (-1.1, 0, 1.1)]
for x in (-.78, 0, .78):
    for z in (-.26, .26):
        t.add(box(x - .30, x + .30, .900, .906, z - .22, z + .22), 'pot_iron', .003, 1, fine=.2); t.add(lathe([(.075, .906), (.080, .918), (.060, .926), (.030, .924), (0, .926)], 26, (x, 0, z)), 'pot_iron', sharp=50); t.add(lathe([(.030, .924), (.032, .932), (0, .934)], 18, (x, 0, z)), 'brass', sharp=50)
        for a in range(6): b = a * TAU / 6 + .26; t.add(moved(box(.055, .19, .938, .950, -.005, .005), (x, 0, z), (0, b, 0)), 'pot_iron', .002, 1); t.add(moved(box(.178, .19, .906, .950, -.005, .005), (x, 0, z), (0, b, 0)), 'pot_iron', .002, 1)
def pot(t, x, y, z, r, h, st, lid=True, turn=0.):
    t.add(lathe([(0, y), (r * .94, y), (r, y + .010), (r, y + h), (r + .008, y + h + .004), (r - .006, y + h + .002), (r - .008, y + .02), (0, y + .016)], 34, (x, 0, z)), st, sharp=50)
    if lid: t.add(lathe([(r + .004, y + h + .005), (r * .9, y + h + .018), (r * .3, y + h + .034), (.016, y + h + .036), (.012, y + h + .052), (.026, y + h + .060), (.022, y + h + .072), (0, y + h + .075)], 34, (x, 0, z)), st, sharp=50)
    for s in (-1, 1): e = lambda u, v, w: (x + s * u * math.cos(turn) + w * math.sin(turn), y + h * .8 + v, z - s * u * math.sin(turn) + w * math.cos(turn)); t.add(tube(curve([e(r - .004, 0, -.045), e(r + .035, .004, -.040), e(r + .042, .004, 0), e(r + .035, .004, .040), e(r - .004, 0, .045)], 4), .007, 7), st)
def pan(t, at, r, st, turn=(0, 0, 0), h=.05): t.add(moved(lathe([(r * .86, 0), (r, h), (r + .006, h + .002), (r - .006, h), (r * .82, .008), (0, .006)], 30), at, turn), st, sharp=50); t.add(moved(tube(curve([(r - .003, h * .8, 0), (r + .06, h * .95, 0), (r + .20, h * 1.1, 0), (r + .235, h * 1.1, 0)], 4), .009, 8, .6), at, turn), 'pot_iron')
t = new('pot_big'); pot(t, 0, 0, 0, .20, .30, 'pot_steel'); t = new('pot_small'); pot(t, 0, 0, 0, .135, .16, 'pot_blue', True, .6); t = new('pan_flat'); pan(t, (0, 0, 0), .14, 'pot_iron')
t = new('ladle'); t.add(moved(tube(curve([(0, 0, 0), (0, -.16, 0), (0, -.27, .008), (0, -.30, .03)], 4), .0055, 7), (0, 0, 0)), 'chrome'); t.add(lathe([(0, -.345), (.028, -.338), (.042, -.315), (.045, -.295), (.042, -.296), (.026, -.330), (0, -.337)], 20, (0, 0, .055)), 'chrome', sharp=60)
# over it: what took the smoke away. y = 0 is the ceiling. And what hangs from its rim
t = new('hood'); lv = lambda hx, hz, y: level(rect(hx, hz, .03, 2), y); t.add(loft([lv(.32, .30, 0), lv(.32, .30, -.32), lv(1.30, .66, -.82), lv(1.30, .66, -.97)], (False, False)), 'steel_top', sharp=25, fine=.22, one='out'); t.add(loft([lv(1.30, .66, -.97), lv(1.27, .63, -.97)], (False, False)), 'steel_top', one=(0, -1, 0)); t.add(loft([lv(1.27, .63, -.97), lv(1.27, .63, -.84), lv(.30, .28, -.36)], (False, False)), 'steel_body', sharp=25, fine=.25, one=(0, -1, 0)); t.add(loft([lv(.30, .28, -.361), lv(.01, .01, -.36)], (False, False)), 'pot_iron', one=(0, -1, 0))
t.add(loft([[(p * 1.0, y, q) for p, _, q in lv(1.24, .60, 0)] for y in (-1.02, -1.005)], (False, False)), 'chrome', sharp=60)
for i in range(9):
    x, z = -1.05 + .26 * i, .60 if i % 2 else -.60; t.add(tube(curve([(x, -1.0, z), (x, -1.05, z + .012), (x, -1.07, z), (x, -1.055, z - .010)], 4), .004, 6), 'chrome')
    if i % 3 != 2: r = .10 + .025 * (i % 3); t.add(moved(lathe([(r * .86, 0), (r, .05), (r + .006, .052), (r - .006, .05), (r * .82, .008), (0, .006)], 28), (x, -1.32 - r, z + (.02 if z > 0 else -.02)), (PI / 2 if z > 0 else -PI / 2, 0, 0)), ('pot_copper', 'pot_iron')[i % 2], sharp=50); t.add(tube([(x, -1.06, z), (x, -1.32, z + (.05 if z > 0 else -.05) * .5)], .008, 7), 'pot_iron')
    else: t.put(Thing.all['ladle'], (x, -1.06, z), 0 if z > 0 else PI)
made.remove('ladle')
# a table to work at, 2 by .8: something was being got ready on it
t = new('worktable'); t.add(box(-1, 1, .87, .90, -.4, .4), 'steel_top', .008, 3, fine=.18); t.add(box(-.95, .95, .30, .32, -.36, .36), 'steel_body', .004, 1, fine=.25)
for x in (-.94, .94):
    for z in (-.34, .34): t.add(box(x - .02, x + .02, 0, .87, z - .02, z + .02), 'steel_body', .004, 1, fine=.4)
t.add(box(-.92, -.44, .90, .925, -.16, .16), 'plank_pale', .006, 2, fine=.2); t.add(moved(box(-.13, .06, 0, .0025, -.018, .018), (-.60, .927, .06), (0, .3, 0)), 'chrome'); t.add(moved(box(.06, .17, -.004, .012, -.011, .011), (-.60, .927, .06), (0, .3, 0)), 'ink', .004, 2)
t.add(lathe([(.05, .925), (.075, .945), (.078, .975), (.055, .995), (0, 1.0)], 24, (-.80, 0, -.04)), 'crumb', sharp=80); [t.add(moved(cushion(.055, .008, .045, (0, 0, 0), 2.6, 18, 4), (-.55 - .035 * i, .945 + .003 * i, -.07), (0, .1 * i, .35)), 'crumb', sharp=80) for i in range(3)]
for i in range(5): t.add(moved(lathe([(.034, 0), (.036, .004), (.030, .008), (.055, .024), (.076, .052), (.080, .058), (.077, .059), (.070, .050), (.045, .020), (0, .013)], 30), (.12, .90 + .016 * i, -.10)), 'bowl_white', sharp=60)
for i in range(4): t.add(lathe([(.026, .90), (.034, .97), (.036, .975), (.034, .977), (.031, .972), (.026, .908), (0, .906)], 20, (.40 + .10 * (i % 2), 0, -.20 + .10 * (i // 2))), 'bowl_white', sharp=60)
for x, r, h, st in ((-.55, .18, .20, 'pot_steel'), (0, .16, .14, 'pot_copper'), (.5, .20, .24, 'pot_steel')): pot(t, x, .32, 0, r, h, st, st != 'pot_copper', x)
# where it was washed up, 2.2 wide, its back at z = 0
t = new('washup'); t.add(box(-1.1, 1.1, .98, 1.28, 0, .012), 'steel_top', .003, 1, fine=.2)
for q in ((-1.1, 1.1, .02, .12), (-1.1, 1.1, .58, .66), (-1.1, -1.0, .12, .58), (-.10, 0, .12, .58), (.90, 1.1, .12, .58)): t.add(box(q[0], q[1], .86, .90, q[2], q[3]), 'steel_top', .003, 1, fine=.18)
for x in (-.55, .45):
    q = lambda k, y: level(rect(.45 * k, .23 * k, .05, 4), y, (x, .35)); t.add(loft([q(1, .895), q(.985, .88), q(.95, .58), q(.86, .56), q(.08, .553)], (False, True)), 'steel_top', sharp=60, one=(0, 1, 0), fine=.2); t.add(lathe([(.030, .5545), (.032, .558), (0, .556)], 18, (x, 0, .35)), 'chrome')
    q2 = lambda k, y: level(rect(.46 * k, .24 * k, .05, 4), y, (x, .35)); t.add(loft([q2(1, .89), q2(1, .55), q2(.1, .54)], (False, True)), 'steel_body', sharp=40, one='out')
    t.add(tube(curve([(x, 1.08, 0), (x, 1.08, .06), (x, 1.22, .09), (x, 1.28, .20), (x, 1.20, .30), (x, 1.12, .32)], 6), .012, 10), 'chrome'); [t.add(lathe([(.022, .012), (.022, .03), (.012, .035), (.012, .055), (.026, .06), (.026, .072), (0, .074)], 16, (x + d, 1.08, 0), 'z'), 'chrome', sharp=50) for d in (-.12, .12)]
for x in (-1.05, 0, 1.05): [t.add(box(x - .018, x + .018, 0, .86, z - .018, z + .018), 'steel_body', .003, 1, fine=.4) for z in (.08, .62)]
t.add(box(-1.05, 1.05, .20, .22, .06, .64), 'steel_body', .003, 1, fine=.25)
for i in range(4): t.add(moved(lathe([(.05, 0), (.095, .012), (.10, .016), (.097, .018), (.05, .006), (0, .005)], 26), (.96, .92 + .012 * i, .36), (0, 0, 0)), 'bowl_white', sharp=60)
# a cupboard as high as a man, for plates: 1.3 wide, open but for its doors
t = new('press'); w, d = .65, .42
cupboard(t, w, d, 2.1, 'press_paint', 'ward_in', [(.19, .95), (1.05, 2.0)])
for y in (.09, .55, .98, 1.42, 1.80): t.add(box(-w + .02, w - .02, y, y + .018, .01, d - .04), 'press_paint', .002, 1, fine=.22)
for j, y in enumerate((.108, .568, .998, 1.438)):
    for i in range(5):
        x = -.48 + .24 * i; n = 7 - (i * 3 + j) % 4 if j != 2 else 5
        if j % 2: [t.add(lathe([(.05, 0), (.095, .012), (.095, .015), (.05, .005)][:4 if k == n - 1 else 3] + [(0, .005)] * (k == n - 1), 11, (x, y + .011 * k, .19)), 'bowl_white', sharp=60) for k in range(n)]
        else: [t.add(lathe([(.034, 0), (.078, .054), (.077, .058), (.045, .020), (0, .013)][:5 if k == 3 else 2], 11, (x, y + .018 * k, .19)), 'bowl_white', sharp=60) for k in range(4)]
t = new('press_door'); q = w - .003
framed(t, .002, q, .112, 2.084, 0, 'press_paint', [(.19, .95), (1.05, 2.0)], .020, .058); knob(t, (q - .028, 1.00, 0), 'chrome', .015); plate_(t, q - .028, .93, 0, 'chrome'); [hinge(t, .001, y, .002, 'chrome') for y in (.32, 1.10, 1.86)]
# where it was handed through: a hole 1.5 wide from 1.0 to 1.84, in a wall that goes from z = -.1 to .1
t = new('hatch_through')
for s in (-1, 1): [t.add(box(*q, min(s * .095, s * .125), max(s * .095, s * .125)), 'cell_steel', .005, 2, fine=.3) for q in ((-.83, -.75, .93, 1.92), (.75, .83, .93, 1.92), (-.749, .749, 1.84, 1.92))]
t.add(box(-.90, .90, .955, .995, -.36, .36), 'steel_top', .008, 2, fine=.2)
for q in ((-.75, -.735, 1.0, 1.84), (.735, .75, 1.0, 1.84), (-.75, .75, 1.825, 1.84)): t.add(box(*q, -.1, .1), 'cell_steel', fine=.2)
for s in (-1, 1): [t.add(loft([[(x + q, y, s * z) for y, z in ((.955, .10), (.955, .32), (.935, .32), (.74, .10))] for q in (-.012, .012)]), 'galvanised', .002, 1) for x in (-.7, .7)]
t.add(tube([(-.74, 1.86, 0), (.74, 1.86, 0)], .075, 18), 'shutter', sharp=60, fine=.3)
t = new('hatch_shutter')
for i in range(17):
    y = .84 * i / 17
    for s in (-1, 1): t.add(loft([[(x, y + a, s * z) for a, z in ((0, .002), (.006, .009), (.040, .009), (.0494, .002))] for x in (-.733, .733)], ring=False), 'shutter', sharp=25, one=(0, 0, s), fine=.35)
t.add(box(-.735, .735, -.005, .018, -.016, .016), 'galvanised', .004, 2, fine=.3); [t.add(box(-.10, .10, .03, .05, min(s * .008, s * .028), max(s * .008, s * .028)), 'galvanised', .004, 2) for s in (-1, 1)]
# what it was kept in: tins to eat for years. 1.7 wide. `left`: how much there still is
def rack(name, left, s):
    t = new(name)
    for x in (-.85, .85): [t.add(box(x - .02, x + .02, 0, 1.95, z - .02, z + .02), 'plank_dark', .004, 1, fine=.4) for z in (.03, .42)]
    for y in (.12, .56, 1.0, 1.44, 1.88): t.add(box(-.87, .87, y, y + .024, 0, .45), 'plank', .004, 1, fine=.25)
    n = 0
    for j, y in enumerate((.144, .584, 1.024, 1.464)):
        for i in range(8):
            for k in range(2):
                for h in range(2):
                    n += 1
                    if rnd(n * 3 + 1) > left or (h and rnd((n - 1) * 3 + 1) > left): continue
                    if k and rnd((n - 2) * 3 + 1) <= left and rnd((n - 3) * 3 + 1) <= left: continue      # nobody sees it
                    c = (-.74 + .211 * i, y + .137 * h, .32 - .20 * k); t.add(lathe([(.083, 0), (.083, .010)], 12, c), 'tin_side', one='out'); t.add(lathe([(.080, .010), (.080, .122)], 12, c), 'label_plain', one='out', sharp=60); t.add(lathe([(.083, .122), (.083, .131), (.077, .131), (0, .127)], 12, c), 'tin_side', sharp=40)
                    if k == 0 and s: t.add(loft([front(suit(s, .032, 18), z, (c[0], c[1] + .064)) + (0, 0, c[2] + .0) for z in (.0795, .0812)]), 'paint_red' if s in ('hearts', 'diamonds') else 'paint_black', sharp=30)
    t.add(loft([front(rect(.10, .055, .01, 3), z, (0, 1.89)) for z in (.445, .455)]), 'plate', .001, 1)
    if s: stamp(t, s, .038, .455, .4575, (0, 1.89))
for s, k in zip(SUITS, (.42, .30, .55, .16)): rack(f'rack_{s}', k, s)
rack('rack_fifth', 1.1, None)
t = new('sacks')
def sack(x, y, z, a, k, seed, tied=True):
    prof = ((.62, 0), (.93, .025), (1.03, .10), (1.05, .20), (1.0, .32), (.90, .43), (.70, .51), (.42, .565), (.21, .59), (.19, .605), (.30, .635), (.40, .675), (.41, .690)); L = []
    for w, h in prof: L.append([(lambda c, s, q: (x + q * .245 * w * k * math.cos(v + a) * c / max(abs(c), 1e-9) * abs(c), y + h * k + .006 * math.sin(v * 5 + seed) * (h > .02), z + q * .19 * w * k * math.sin(v + a)))(1, 1, 1 + (.035 + .11 * max(0, h - .42) / .27) * math.sin(v * (9 if h > .45 else 4) + seed + h * 5) + .02 * math.sin(v * 17 + h * 30)) for v in np.arange(36) / 36 * TAU])
    t.add(loft(L), 'sack', sharp=80, fine=.12); r = .052 * k; t.add(tube([(x + r * math.cos(v) * 1.05, y + .598 * k + .006 * math.sin(v / 3), z + r * .82 * math.sin(v)) for v in np.linspace(0, 3 * TAU, 40)], .004, 5), 'string')
sack(-.30, 0, 0, .2, 1., 0); sack(.27, 0, .05, -.3, .93, 2.)
t.add(moved(cushion(.30, .085, .19, (0, 0, 0), 2.8, 34, 9, .01), (.02, .10, .36), (.05, .25, .0)), 'sack', sharp=80)
t = new('crate')
for a in range(4): [t.add(moved(box(-.29, .29, y, y + .085, .20, .215) if a % 2 == 0 else box(-.215, .215, y, y + .085, .275, .29), (0, 0, 0), (0, a * PI / 2, 0)), 'plank_pale', .003, 1, fine=.3) for y in (.02, .125, .23)]
[t.add(box(x - .02, x + .02, .0, .33, z - .02, z + .02), 'plank_dark', .003, 1) for x in (-.255, .255) for z in (-.18, .18)]; t.add(box(-.275, .275, .02, .035, -.2, .2), 'plank_pale', fine=.25)
for i in range(16): t.add(moved(cushion(.055, .042, .045, (0, 0, 0), 2.2, 12, 5), (-.21 + .14 * (i % 4), .24 + .05 * rnd(i), -.13 + .087 * (i // 4)), (rnd(i), i, 0)), 'horse_dark' if i % 3 else 'crumb', sharp=80)

# ---------------------------------------------------------------- where it was washed and hung up. A machine 1 wide, its back at z = 0; what turns in it turns about (0, .66)
t = new('washer'); t.add(box(-.50, .50, .10, 1.30, 0, .72), 'enamel_cream', .03, 4, fine=.2); t.add(box(-.46, .46, 0, .10, .04, .68), 'pot_iron', fine=.3); t.add(box(-.44, .44, 1.12, 1.24, .715, .735), 'steel_top', .005, 2, fine=.2)
t.add(lathe([(.33, .715), (.34, .745), (.32, .760), (.285, .755), (.275, .735)], 44, (0, .62, 0), 'z'), 'chrome', sharp=50); t.add(lathe([(.278, .738), (.27, .724), (0, .722)], 40, (0, .62, 0), 'z'), 'rubber_seal', sharp=50)
for x in (-.32, -.18): t.add(lathe([(.030, .735), (.030, .755), (.022, .765), (0, .766)], 18, (x, 1.18, 0), 'z'), 'pot_iron', sharp=50)
t.add(lathe([(.045, .735), (.045, .742), (0, .743)], 24, (.28, 1.18, 0), 'z'), 'white', sharp=50); t.add(box(.279, .281, 1.18, 1.215, .743, .746), 'paint_red')
t = new('washer_drum')      # about (0, 0), its face at z = 0
t.add(lathe([(0, .004), (.262, .004)], 40, (0, 0, 0), 'z'), 'steel_body', one=(0, 0, 1), fine=.1)
for i in range(3): a = i * TAU / 3; t.add(moved(cushion(.030, .11, .008, (0, .13, .012), 3, 14, 5), (0, 0, 0), (0, 0, a)), 'steel_top')
t.add(moved(cushion(.17, .075, .018, (0, 0, 0), 2.4, 30, 6), (.02, -.13, .02), (0, 0, .2)), 'sheet_white', sharp=80); t.add(moved(cushion(.09, .05, .018, (0, 0, 0), 2.2, 24, 6), (-.09, -.05, .026), (0, 0, -.8)), 'heart_cloth', sharp=80)
t = new('washer_glass'); t.add(lathe([(.275, 0), (.285, .02), (.275, .035), (.24, .032), (.235, .010)], 44, (0, 0, 0), 'z'), 'chrome', sharp=50); t.add(box(.255, .315, -.03, .03, .012, .045), 'chrome', .008, 2)
# sheets on a line, 3 wide, its ends at 2.12
def line(name, sheets):
    t = new(name); t.add(tube([(x, 2.12 - .05 * (1 - (x / 1.62) ** 2), 0) for x in np.linspace(-1.62, 1.62, 25)], .005, 5), 'string')
    for i, (x0, x1, long, st, n) in enumerate(sheets): pegged(t, x0, x1, 2.085, long, st, i + len(name) + x0, n)
line('line_a', [(-1.5, -.15, 1.55, 'sheet_white', 4), (.0, 1.45, 1.50, 'sheet_blue', 4)]); line('line_b', [(-1.35, .10, 1.52, 'sheet_white', 4), (.30, .72, .82, 'quilt_rose', 2), (.90, 1.36, .78, 'quilt_green', 2)])
t = new('basket'); t.add(loft([level(egg(.26 * k, .19 * k, 2.6, 30), y) for k, y in ((.86, 0), (.92, .10), (1, .28), (1.03, .30), (.99, .30), (.90, .12), (.84, .02))], (True, True)), 'wicker', sharp=60)
for i in range(5): t.add(tube([tuple(q) for q in level(egg(.265 * (.88 + .025 * i), .195 * (.88 + .025 * i), 2.6, 30), .03 + .055 * i)], .008, 6, cap='loop'), 'wicker')
t.add(moved(cushion(.21, .09, .15, (0, 0, 0), 2.6, 26, 6, .02), (0, .27, 0), (0, .3, .1)), 'sheet_white', sharp=80); t.add(moved(sheet(lambda u, v: (-.10 + .2 * u, .10 - .26 * v ** 1.4, .19 + .035 * v + .012 * math.sin(u * 12)), 10, 8), (.05, .20, 0)), 'sheet_white', sharp=80)
t = new('linen')      # folded, five piles
for i in range(5):
    for k in range((4, 3, 5, 1, 6)[i]): t.add(cushion(.17, .030, .13, (-.80 + .40 * i, .030 + .058 * k, 0), 6, 30, 4), ('quilt_red', 'quilt_green', 'quilt_rose', 'quilt_grey', 'sheet_white')[i] if k % 2 == 0 else 'sheet_white', sharp=80)
# ---------------------------------------------------------------- partitions: one, and what a door between two of them hangs in. 1.1 wide, 1.5 deep, their back at z = 0
t = new('stall_side'); t.add(box(-.015, .015, .14, 1.98, 0, 1.5), 'locker_paint', .003, 1, fine=.3); [t.add(lathe([(.022, 0), (.022, .02), (.012, .03), (.012, .14)], 12, (0, 0, z)), 'galvanised', sharp=40) for z in (.15, 1.35)]
t = new('stall_front'); t.add(box(-.55, -.36, .14, 1.98, 1.47, 1.5), 'locker_paint', .003, 1, fine=.3); t.add(box(.36, .55, .14, 1.98, 1.47, 1.5), 'locker_paint', .003, 1, fine=.3); t.add(box(-.55, .55, 1.98, 2.02, 1.465, 1.505), 'galvanised', .003, 1, fine=.3)
t = new('stall_door'); t.add(box(0, .716, .16, 1.96, -.013, .013), 'locker_paint', .004, 1, fine=.25)      # hinge at 0, along +x
for s in (-1, 1): t.add(lathe([(.028, 0), (.028, .006), (.012, .010), (.012, .026), (.022, .030), (.022, .042), (0, .044)] if s > 0 else [(.028, 0), (.028, -.006), (.012, -.010), (.012, -.026), (.022, -.030), (.022, -.042), (0, -.044)], 16, (.655, 1.02, s * .013), 'z'), 'chrome', sharp=50)
t.add(tube([(.25, 1.62, -.013), (.25, 1.62, -.06), (.25, 1.65, -.07)], .006, 6), 'chrome')

NAMES = made + ['bath']
if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        view = (.55, .5, 1)
        for n in sys.argv[2:] or NAMES: picture(n, f'{sys.argv[1]}/{n}.jpg', view=view, res=420, samples=10, stuffs=S)
    else: save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'park.bin.gz'), {k: v for k, v in S.items() if any(m == k for n in NAMES for *_, m in Thing.all[n].parts)}, [Thing.all[n] for n in NAMES])
