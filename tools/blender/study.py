"""What came with the second floor: the study, the foot of the stairs with their rail, and the long room."""
from kit import *

# ---- a writing desk. Whoever sits at it is on its +z side
t = Thing('writing_desk')
t.add(loft([level(rect(.72 * k, .34 * q, .02), y) for k, q, y in ((.99, .98, .705), (1, 1, .711), (1, 1, .732), (.992, .984, .74))]), 'wood', sharp=30, fine=.13)
t.add(box(-.67, .67, .60, .705, -.30, .27), 'wood', .004, 1, fine=.16)
for x in (-.45, 0, .45):
    t.add(box(x - .205, x + .205, .612, .695, .262, .282), 'wood_light', .005, 2, fine=.16)
    t.add(lathe([(.009, 0), (.006, .008), (.014, .016), (.012, .025), (0, .027)], 16, (x, .653, .282), 'z'), 'brass')
for a in (-1, 1):
    for b in (-1, 1): t.add(tube([(a * .64, .61, -.015 + b * .255), (a * .645, .30, -.015 + b * .26), (a * .65, 0, -.015 + b * .265)], [.026, .021, .015], 14), 'wood', fine=.25)
t.add(tube([(-.645, .16, -.275), (.645, .16, -.275)], .012, 10), 'wood_dark', fine=.25)

# a pile of paper with nothing on it, a sheet by itself, and a pencil
t = Thing('sheets')
for k in range(9): t.add(moved(box(-.105, .105, 0, .0028, -.148, .148), (.004 * math.sin(k * 2.3), k * .0029, .004 * math.cos(k * 1.7)), (0, .02 * math.sin(k * 3.1), 0)), 'paper')
t.add(moved(box(-.105, .105, 0, .001, -.148, .148), (-.33, .0004, .06), (0, .16, 0)), 'paper', fine=.1)
t.add(moved(join(lathe([(.0036, -.075), (.0036, .062)], 6, axis='x')), (-.17, .0042, .11), (0, 1.15, 0)), 'yellow_paint'); t.add(moved(lathe([(.0036, .062), (.0008, .078), (0, .079)], 6, axis='x'), (-.17, .0042, .11), (0, 1.15, 0)), 'wood_light')

# ---- shelves for books, against a wall at their back
t = Thing('bookshelf'); W, H, D = .60, 1.98, .15
for s in (-1, 1): t.add(box(s * W - .014, s * W + .014, 0, H, -D, D), 'wood_dark', .004, 2, fine=.17)
t.add(box(-W, W, .05, H - .01, -D, -D + .012), 'wood_dark', fine=.17); t.add(box(-W - .03, W + .03, H, H + .032, -D, D + .02), 'wood_dark', .008, 3, fine=.17); t.add(box(-W, W, 0, .065, -D + .02, D - .012), 'wood_dark', .003, 1, fine=.2)
rng = np.random.default_rng(23); ROWS = (.065, .455, .835, 1.215, 1.595)
for k, y in enumerate(ROWS):
    t.add(box(-W + .012, W - .012, y, y + .022, -D + .01, D - .006), 'wood_dark', .003, 1, fine=.17); y += .022; x = -W + .02; stop = (W - .03, .30, W - .03, .12, -.16)[k]
    while x < stop - .05:
        w, h, d = rng.uniform(.018, .046), rng.uniform(.20, .30), rng.uniform(.15, .20); c = ('book_a', 'book_b', 'book_c', 'book_d')[int(rng.integers(4))]; z1 = D - .02 - rng.uniform(0, .02)
        t.add(box(x, x + w, y, y + h, z1 - d, z1), c, .003, 1); t.add(box(x + .003, x + w - .003, y + h - .001, y + h + .0006, z1 - d, z1 - .004), 'paper')
        if rng.random() < .6: t.add(box(x - .0005, x + w + .0005, y + h * .78, y + h * .80, z1 - .03, z1 + .0008), 'brass')
        x += w + .0016
    # the last one of a row that is not full leans on the rest
    if stop < W - .05: t.add(moved(box(0, .03, 0, .25, -.17, 0), (x + .062, y, D - .03), (0, 0, .235)), 'book_c', .003, 1)
for k in range(3): t.add(moved(box(-.12, .12, 0, .034, -.085, .085), (.40, ROWS[3] + .022 + k * .0345, .02), (0, .1 * (k - 1), 0)), ('book_b', 'book_a', 'book_d')[k], .003, 1)

# ---- an armchair, looking at +z
t = Thing('armchair')
t.add(box(-.33, .33, .14, .30, -.34, .33), 'green_cloth', .03, 3, fine=.13); t.add(cushion(.265, .075, .30, (0, .36, .045), dip=.03), 'green_cloth', sharp=80)
t.add(loft([level(egg(.36 * s, .105 * s, 5, 44), y) + A(0, 0, -.30 - .13 * smooth(.3, 1., y)) for y, s in ((.16, 1), (.45, 1), (.70, 1.), (.86, .97), (.94, .88), (.985, .70), (1.0, .45))]), 'green_cloth', sharp=70, fine=.13)
for s in (-1, 1):
    arm = lambda z, k: front(egg(.075 * k, .245 * k, 4, 30, 0), z, (s * .36, .375)); t.add(loft([arm(-.36, .93), arm(-.34, 1), arm(-.1, 1), arm(.15, 1), arm(.325, 1), arm(.345, .93)]), 'green_cloth', sharp=60, fine=.14)
    for z in (-.30, .28): t.add(lathe([(.014, 0), (.017, .01), (.025, .14), (.025, .15)], 14, (s * .30, 0, z)), 'wood_dark')

# ---- a bench along a wall at its back, and what is folded on it
t = Thing('bench')
t.add(loft([level(rect(.62 * k, .17 * q, .02), y) for k, q, y in ((.99, .97, .415), (1, 1, .42), (1, 1, .44), (.99, .97, .446))]), 'wood', sharp=30, fine=.14)
for s in (-1, 1): t.add(box(s * .52 - .015, s * .52 + .015, 0, .416, -.145, .145), 'wood', .005, 2, fine=.17)
t.add(box(-.51, .51, .16, .19, -.02, .02), 'wood_dark', .004, 1, fine=.2)
for k in range(3): t.add(cushion(.20 - .004 * k, .021, .125 - .003 * k, (.24, .468 + k * .039, 0)), ('blanket', 'sheet', 'coral_cloth')[k], sharp=80)

# ---- a plant in a pot
t = Thing('plant')
t.add(lathe([(0, 0), (.125, 0), (.135, .01), (.165, .25), (.182, .255), (.184, .30), (.168, .303), (.160, .275), (0, .27)], 34), 'terracotta', sharp=45); t.add(lathe([(.158, .268), (.10, .276), (0, .279)], 24), 'soil')
rng = np.random.default_rng(5)
for k in range(17):
    a = k * 2.399; reach = .16 + .24 * rng.random(); top = .62 + .52 * (1 - k / 17) + .1 * rng.random(); c, s = math.cos(a), math.sin(a); root = A(.05 * c, .275, .05 * s); tip = A(reach * c, top, reach * s)
    t.add(tube(curve([root, root * .6 + tip * .4 + A(0, .09, 0), tip], 4), .0055, 6), 'leaf_green', sharp=80)
    L, w = .17 + .07 * rng.random(), .052 + .02 * rng.random()
    def blade(u, v, a=a, tip=tip, L=L, w=w):
        r = L * v; q = w * math.sin(math.pi * min(1, .04 + v * .96)) ** .7 * (1 - .35 * v) * (2 * u - 1); y = .05 * math.sin(v * 2.2) - .42 * L * v * v + abs(2 * u - 1) * .016
        return tip[0] + r * math.cos(a) - q * math.sin(a), tip[1] + y, tip[2] + r * math.sin(a) + q * math.cos(a)
    t.add(sheet(blade, 4, 7, .0015), 'leaf_green', sharp=80)

# ---- boxes, taped shut
t = Thing('packed')
def carton(x, y, z, hx, h, hz, turn):
    put = lambda s: moved(s, (x, y, z), (0, turn, 0)); t.add(put(box(-hx, hx, 0, h, -hz, hz)), 'cardboard', .006, 1, fine=.15)
    t.add(put(box(-hx + .003, -.001, h - .001, h + .004, -hz + .003, hz - .003)), 'cardboard', .001, 1, fine=.15); t.add(put(box(.001, hx - .003, h - .001, h + .004, -hz + .003, hz - .003)), 'cardboard', .001, 1, fine=.15)
    t.add(put(box(-.03, .03, h * .72, h + .0052, -hz - .001, hz + .001)), 'tape', fine=.15)
carton(0, 0, 0, .29, .36, .22, .06); carton(.64, 0, .03, .25, .42, .25, -.12); carton(.05, .365, .01, .24, .27, .19, -.14)

def flight(x0, y0, x1, y1, n):
    """The treads and what closes them, between two walls. What is walked on is the slope through their middles. The last is the floor."""
    t = Thing('flight'); run = (x0 - x1) / n; rise = (y1 - y0) / n
    for i in range(n):
        x = x0 - (i + .5) * run; y = y0 + (i + 1) * rise
        t.add(box(x - .02, x, y - rise - .02, y - .02, -4.97, -3.88), 'trim', fine=.2)
        t.add(box(x - (run + .02 if i < n - 1 else .14), x + .028, y - .036, y if i < n - 1 else y + .003, -4.97, -3.88), 'wood', .008, 3, fine=.2)
    return t

def rail(x0, y0, x1, y1, stop, up):
    """Beside a flight that climbs from (x0, y0) to (x1, y1), on a side wall `up` over it, until it goes in under the ceiling at `stop`."""
    t = Thing('rail'); k = (y1 - y0) / (x1 - x0); at = lambda x: y0 + (x - x0) * k + up; z = -3.8; end = x0 + (stop - up - y0) / k; high = x0 + (stop - .88 - up - y0) / k
    slope = lambda a, b, y, h, w: loft([[(x, at(x) + y, z - w), (x, at(x) + y, z + w), (x, at(x) + y + h, z + w), (x, at(x) + y + h, z - w)] for x in np.linspace(a, b, 24)])
    t.add(slope(x0 - .02, end, -.012, .034, .125), 'trim', .004, 1); t.add(slope(x0 - .02, high, .84, .055, .032), 'wood_dark', .012, 3)
    n = int((x0 - end) / .125)
    for i in range(1, n):
        x = x0 - .02 - i * .125; a = at(x) + .02; b = min(stop + .02, at(x) + .85)
        if b - a > .06: t.add(lathe([(.017, a), (.017, a + (b - a) * .16), (.011, a + (b - a) * .22), (.016, a + (b - a) * .55), (.011, a + (b - a) * .85), (.015, b)], 9, (x, 0, z)), 'trim', sharp=50, fine=.25)
    # the post it begins with
    q = lambda r, y: [(x0 + .03 + a * r, y, z + b * r) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    t.add(loft([q(.052, y0), q(.052, y0 + 1.10), q(.066, y0 + 1.115), q(.066, y0 + 1.14), q(.05, y0 + 1.155)]), 'trim', .004, 1, fine=.2); t.add(lathe([(.02, y0 + 1.15), (.03, y0 + 1.165), (.052, y0 + 1.20), (.052, y0 + 1.225), (.034, y0 + 1.262), (0, y0 + 1.272)], 22, (x0 + .03, 0, z)), 'wood_dark')
    t.solid((x0 - .03, x0 + .09, y0, y0 + 1.2, z - .06, z + .06))
    # as high as the ceiling to whoever walks into it: nobody climbs over
    t.solids.append(([(x, y, z + s) for s in (-.05, .05) for x, y in ((x0, at(x0) - .1), (x0, stop), (end, stop), (end, stop - .1))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]))
    return t
