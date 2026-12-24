"""What there is only one place for in the school: the way in, the canteen, the stage, the yard."""
import math
from kit import *
from school_walls import mould, screw, quad, rose
from school_things import foot, rnd

PI = math.pi

# ---------------------------------------------------------------- the way everybody else came in: glazed, shut, and chained from this side
t = Thing('main_doors'); w, h = 1.9, 2.75; S, R = 'slate_paint', 'rim_slate'
# a casing on the wall, that the hole does not show past
t.add(loft([[(sx * (w + k), hh + up * k, z) for k, z in ((.11, .096), (.11, .122), (.10, .130), (.02, .130), (0, .118), (-.012, .060), (-.012, -.06))] for sx, hh, up in ((-1, 0, 0), (-1, h, 1), (1, h, 1), (1, 0, 0))], (False, False), False), R, sharp=25, fine=.35, one=(0, 0, 1))
for a, b in ((h - .08, h), (2.15, 2.25)): t.add(box(-w, w, a, b, -.06, .06), R, .005, 2, fine=.35)
for x in (-1.875, -.95, .95, 1.875): t.add(box(x - .045, x + .045, 0, h - .04, -.06, .06), R, .005, 2, fine=.35)
t.add(box(-w, w, 0, .012, -.06, .075), 'brushed', .004, 1, fine=.35)
def glazed(x0, x1, T):
    """Stiles, rails, a panel below, and beads round where the glass goes."""
    m, st = (x0 + x1) / 2, .075; a, b = x0 + st, x1 - st

    for c in ((x0, a, .01, 2.15), (b, x1, .01, 2.15), (a, b, .01, .10), (a, b, .90, 1.02), (a, b, 2.07, 2.15)): t.add(box(*c, -T, T), S, .003, 1, fine=.35)
    mould(t, (b - a) / 2, .525, [(.016, T), (.016, T + .005), (.008, T + .008), (-.004, T + .002), (-.012, .008), (-.012, .003)], R, (m, 1.545), fine=.35)
    q = lambda k, z: quad((b - a) / 2 - k, .40 - k, z, (m, .50)); t.add(loft([q(-.002, T - .001), q(.004, T - .012), q(.040, T - .012), q(.058, T - .002), q(.070, T - .002)], (False, True)), S, sharp=20, fine=.3, one=(0, 0, 1))
    t.add(loft([q(-.002, -T + .004), q(.05, -T + .004)], (False, True)), S, one=(0, 0, -1))
for x0, x1, T in ((-1.83, -.995, .026), (-.905, -.004, .026), (.004, .905, .026), (.995, 1.83, .026)):
    glazed(x0, x1, T)
    if abs(x0) < .95: t.add(box(x0 + .04, x1 - .04, .035, .24, T, T + .003), 'brushed', .001, 1, fine=.35)
t.add(box(-.014, .014, .012, 2.15, -.036, -.027), R, fine=.3)
for s in (-1, 1):
    X = s * .115; t.add(tube(curve([(X, .97, .026), (X, .97, .066), (X, .995, .084), (X, 1.17, .084), (X, 1.345, .084), (X, 1.37, .066), (X, 1.37, .026)], 4), .0130, 12, up=(1, 0, 0)), 'chain_iron', sharp=60)
    for y in (.97, 1.37): t.add(lathe([(.024, .026), (.024, .030), (.017, .035), (.013, .036)], 18, (X, y, 0), 'z'), 'chain_iron', sharp=45, one='out')
    for y in (.30, 1.2, 1.95): t.add(lathe([(0, y - .055), (.010, y - .053), (.010, y + .053), (0, y + .055)], 12, (s * .925, 0, .058)), 'chain_iron', sharp=50)
def link(at, along, roll):
    """One link of a chain: 34 mm, its long way `along`."""
    d = unit(along); n = np.cross(d, (0, 0, 1)); n = unit(n if np.linalg.norm(n) > .1 else np.cross(d, (0, 1, 0))); b = np.cross(d, n); n, b = n * math.cos(roll) + b * math.sin(roll), b * math.cos(roll) - n * math.sin(roll)
    P = [np.array(at) + d * (math.copysign(.0085, math.cos(a)) + .0085 * math.cos(a)) + n * .0095 * math.sin(a) for a in (np.arange(12) + .5) / 12 * TAU]; t.add(tube(P, .0033, 6, up=tuple(b), cap='loop'), 'chain_iron', sharp=80)
def chain(path):
    p = curve(path, 14); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; n = max(2, int(round(L[-1] / .0245))); at = lambda l: np.array([np.interp(l, L, p[:, j]) for j in range(3)])
    for i in range(n): l = L[-1] * i / (n - 1); link(at(l), at(min(L[-1], l + .01)) - at(max(0, l - .01)), PI / 2 * (i % 2) + .5)
chain([(-.115, 1.150, .061), (-.142, 1.155, .084), (-.115, 1.158, .109), (-.05, 1.128, .108), (0, 1.116, .108), (.05, 1.126, .108), (.115, 1.152, .109), (.142, 1.150, .084), (.115, 1.146, .061), (.04, 1.120, .056), (-.04, 1.112, .056), (-.115, 1.118, .061)])
chain([(-.115, 1.118, .061), (-.143, 1.108, .084), (-.115, 1.096, .110), (-.055, 1.054, .112), (-.012, 1.024, .114)]); chain([(.115, 1.112, .062), (.143, 1.100, .084), (.115, 1.090, .110), (.055, 1.050, .112), (.012, 1.024, .114)])
c = lambda k, z: front(rect(.031 - k, .027 - k * .7, .008, 5), z, (0, .952)); t.add(loft([c(.003, .096), c(0, .099), c(0, .119), c(.003, .122)]), 'old_brass', sharp=50)
t.add(tube(curve([(-.019, .974, .109), (-.019, 1.004, .109), (-.013, 1.020, .109), (0, 1.026, .109), (.013, 1.020, .109), (.019, 1.004, .109), (.019, .974, .109)], 4), .0048, 10, up=(0, 0, 1)), 'chain_iron', sharp=70)
t.add(lathe([(.0085, .1218), (.0085, .1230), (0, .1232)], 16, (0, .950, 0), 'z'), 'brass', sharp=50, one=(0, 0, 1)); t.add(lathe([(.0028, .1234), (0, .1235)], 10, (0, .953, 0), 'z'), 'ink', one=(0, 0, 1)); t.add(box(-.0010, .0010, .944, .953, .1230, .1236), 'ink')

t = Thing('mat'); L = lambda k, y: level(rect(1.5 - k, .6 - k, .03, 3), y); t.add(loft([L(0, 0), L(.002, .008), L(.03, .010), L(.034, .0085)], (False, False)), 'rubber', sharp=40, fine=.4, one=(0, 1, 0)); t.add(loft([L(.033, .0085), L(.037, .013), L(.045, .015)], (False, True)), 'coir', sharp=60, fine=.3, one=(0, 1, 0))
for k in range(13): x = -1.38 + k * .23; t.add(box(x - .003, x + .003, .0145, .0156, -.55, .55), 'ink_dull', fine=.4)

# ---------------------------------------------------------------- somebody has won something, every year. The plates have nothing on them
t = Thing('cabinet'); W = 'school_wood'
t.add(box(-1.09, 1.09, .08, .70, 0, .395), W, .003, 1, fine=.35); t.add(box(-1.06, 1.06, 0, .085, 0, .360), 'ebony', fine=.4); t.add(box(-1.115, 1.115, .690, .722, 0, .418), W, .006, 2, fine=.35)
for i in range(4):
    x = -.8175 + i * .545; q = lambda k, z, x=x: quad(.266 - k, .290 - k, z, (x, .388)); t.add(loft([q(-.002, .394), q(-.002, .3965)]), 'ink'); t.add(loft([q(0, .395), q(0, .409), q(.004, .413), q(.050, .413), q(.056, .406), (q(.064, .406)), q(.084, .4115)]), W, sharp=22, fine=.3)
    t.add(lathe([(.007, .412), (.005, .421), (.012, .430), (.0125, .436), (.008, .441), (0, .442)], 16, (x + (.225 if i % 2 == 0 else -.225), .50, 0), 'z'), 'brass', sharp=60, one='out')
for s in (-1, 1): t.add(box(min(s * 1.05, s * 1.09), max(s * 1.05, s * 1.09), .72, 2.04, 0, .395), W, .003, 1, fine=.35)
t.add(loft([[(x, y, z) for x, y, z in ((-1.09 - k, y, 0), (1.09 + k, y, 0), (1.09 + k, y, .395 + k), (-1.09 - k, y, .395 + k))][::-1] for y, k in ((2.02, 0), (2.045, 0), (2.052, .008), (2.075, .022), (2.095, .034), (2.110, .034))]), W, sharp=25, fine=.35); t.add(box(-1.055, 1.055, .72, 2.03, .002, .012), 'case_back', fine=.25)
for y in (1.140, 1.580): t.add(box(-1.052, 1.052, y, y + .010, .014, .345), 'shelf_glass', .002, 1, fine=.3); [t.add(box(x - .010, x + .010, y - .012, y, .02, .34), 'brushed', .002, 1) for x in (-1.040, 0, 1.040)]
for y in (.722, 2.005): t.add(box(-1.05, 1.05, y, y + .014, .345, .385), 'brushed', .002, 1, fine=.4)
for x in (-.355, .355): t.add(box(x - .009, x + .009, .735, 2.005, .358, .376), 'brushed', .002, 1, fine=.4)
def cup(kind, st):
    c = Thing('_'); c.add(loft([level(rect(.052, .052, .005, 2), 0), level(rect(.052, .052, .005, 2), .014), level(rect(.044, .044, .005, 2), .020), level(rect(.044, .044, .005, 2), .052), level(rect(.036, .036, .004, 2), .058)]), 'ebony', sharp=30); c.add(box(-.026, .026, .025, .045, .0440, .0455), 'brushed', .0005, 1)
    if kind == 0:
        c.add(lathe([(.030, .058), (.028, .064), (.012, .072), (.009, .086), (.014, .092), (.009, .098), (.012, .110), (.034, .126), (.050, .150), (.055, .185), (.054, .216), (.059, .226), (.056, .228), (.050, .218), (.050, .186), (.044, .156), (.026, .132), (0, .126)], 22), st, sharp=55, one='out')
        for s in (-1, 1): c.add(tube(curve([(s * .053, .212, 0), (s * .078, .222, 0), (s * .092, .204, 0), (s * .084, .174, 0), (s * .062, .152, 0), (s * .044, .146, 0)], 4), .0042, 7, up=(0, 0, 1)), st, sharp=70)
    elif kind == 1:
        c.add(lathe([(.028, .058), (.022, .068), (.008, .080), (.007, .150), (.012, .156), (.008, .164), (.020, .174), (.034, .196), (.036, .222), (.040, .234), (.037, .235), (.032, .222), (.028, .200), (0, .182)], 20), st, sharp=55, one='out'); c.add(lathe([(.037, .234), (.034, .246), (.016, .258), (.005, .264), (.008, .272), (.005, .280), (0, .281)], 20), st, sharp=60, one='out')
    else:
        c.add(lathe([(.030, .058), (.026, .066), (.010, .074), (.010, .084)], 18), st, sharp=50, one='out'); c.add(loft([front(egg(.070, .078, 2.4, 26, .6), z, (0, .158)) for z in (-.008, .004)]), st, .003, 2); c.add(lathe([(.044, .0045), (.040, .010), (.036, .0065), (0, .0075)], 24, (0, .162, 0), 'z'), 'gold_cup' if st == 'silver_cup' else 'silver_cup', sharp=60, one=(0, 0, 1))
    return c
for i in range(13):
    if i == 6: continue
    k = .8 + .5 * rnd(i + 3); y = (.722, 1.150, 1.590)[i % 3]; k = min(k, 1.25 if y < 1.5 else 1.3); t.put(cup((0, 1, 0, 2, 0)[i % 5], 'silver_cup' if i % 4 == 0 else 'gold_cup'), (-.92 + (i % 5) * .46 + .06 * rnd(i), y, .19), .5 * math.sin(i * 2.3), k)
t.add(lathe([(.045, .7225), (.045, .7231), (0, .7231)], 24, (.02 - .46 + .48, 0, .19)), 'faded', one=(0, 1, 0))

# ---------------------------------------------------------------- the canteen: a long table and its two benches, in one piece, as they come
t = Thing('table')
L = lambda k, y: level(rect(1.15 - k, .38 - k, .05, 4), y); t.add(loft([L(.004, .702), L(0, .706), L(0, .731), L(.004, .735)]), 'laminate', sharp=35, fine=.35); t.add(loft([L(-.002, .707), L(-.0035, .712), L(-.0035, .725), L(-.002, .730)], (False, False)), 'brushed', sharp=50, one='out', fine=.4)
for s in (-1, 1):
    B = lambda k, y, s=s: level(rect(1.15 - k, .13 - k, .035, 4), y, (0, s * .68)); t.add(loft([B(.006, .420), B(0, .426), B(0, .444), B(.006, .450)]), 'school_wood', sharp=35, fine=.35)
for x in (-.85, .85):
    t.add(tube(curve([(x, .014, -.740), (x, .330, -.700), (x, .392, -.670), (x, .400, -.600), (x, .400, .600), (x, .392, .670), (x, .330, .700), (x, .014, .740)], 3), .0190, 9, up=(1, 0, 0)), 'leg_blue', sharp=70, fine=.4)
    for z in (-.25, .25): t.add(tube(curve([(x, .402, z), (x, .66, z), (x, .690, z * .92), (x, .694, z * .6)], 3), .0165, 8, up=(1, 0, 0)), 'leg_blue', sharp=70)
    t.add(box(x - .03, x + .03, .692, .704, -.30, .30), 'leg_blue', .002, 1)
    for z in (-.74, .74): foot(t, x, z, .0235)
t.add(tube([(-.85, .400, 0), (.85, .400, 0)], .0150, 8), 'leg_blue', fine=.35)
def flat_ware(kind):
    """Pressed out of sheet, as in canteens. 18 cm, its business end towards -z."""
    grip = [(.0030, -.030), (.0033, 0), (.0062, .040), (.0088, .075), (.0080, .088), (.0045, .092)]; y = lambda z: .0025 + .0045 * math.exp(-((z + .028) / .022) ** 2)
    if kind == 'fork':
        half = [(.0032, -.036), (.0085, -.044), (.0112, -.052), (.0112, -.060)]; right = [(x, z) for x, z in grip[::-1]] + half; tines = []
        for k in range(4): c = .0084 - k * .0056; tines += [(c + .0018, -.062), (c + .0011, -.088), (c - .0011, -.088), (c - .0018, -.062)]
        out = right + tines + [(-x, z) for x, z in right[::-1]]
    if kind == 'knife': out = [(x, z) for x, z in grip[::-1]][:-1] + [(.0070, -.004), (.0078, -.040), (.0072, -.070), (.0030, -.088), (-.0040, -.084), (-.0052, -.050), (-.0050, 0)] + [(-x, z) for x, z in grip[2:]]
    if kind == 'spoon': out = [(x, z) for x, z in grip[::-1]] + [(.0036, -.034), (.0110, -.044), (.0165, -.058), (.0160, -.074), (.0095, -.087), (0, -.091), (-.0095, -.087), (-.0160, -.074), (-.0165, -.058), (-.0110, -.044), (-.0036, -.034)] + [(-x, z) for x, z in grip]
    dish = (lambda x, z: -.0030 * max(0, 1 - (x / .0165) ** 2 - ((z + .062) / .029) ** 2)) if kind == 'spoon' else (lambda x, z: 0)
    out = out[::-1]; return loft([[(x, y(z) + q, z) for x, z in out] for q in (0, .0014)])
def plate(t, y=0, n=26, at=(0, 0)): t.add(lathe([(0, .002), (.058, .002), (.062, 0), (.068, .002), (.100, .0125), (.118, .0165), (.1195, .0185), (.1175, .0200), (.098, .0162), (.072, .0068), (.064, .0052), (0, .0050)], n, (at[0], y, at[1])), 'porcelain', sharp=60)
t = Thing('place'); plate(t); t.add(lathe([(.1005, .0170), (.0985, .0172), (.0965, .0166)], 26), 'china_line', one=(0, 1, 0))
t.add(lathe([(0, 0), (.0250, 0), (.0265, .003), (.0275, .030), (.0320, .088), (.0326, .0905), (.0316, .0915), (.0305, .0900), (.0262, .032), (.0250, .010), (0, .008)], 16, (.130, 0, -.120)), 'tumbler', sharp=60)
t.add(lathe([(.0282, .034), (.0290, .0365), (.0286, .039)], 16, (.130, 0, -.120)), 'tumbler', one='out')
t.add(moved(flat_ware('fork'), (-.150, 0, .005), (0, .03, 0)), 'steel', sharp=40); t.add(moved(flat_ware('knife'), (.146, 0, .005), (0, -.02, 0)), 'steel', sharp=40); t.add(moved(flat_ware('spoon'), (.176, 0, .008), (0, .04, 0)), 'steel', sharp=40)
t = Thing('soup'); t.add(lathe([(.0885, .0118), (.0860, .0128), (0, .0128)], 30), 'broth', sharp=70, one=(0, 1, 0))
for i in range(9): a, r = i * 2.4, .018 + .055 * rnd(i + 60); t.add(moved(lathe([(.0085, 0), (.0080, .0022), (0, .0026)], 9), (r * math.cos(a), .0122, r * math.sin(a)), (.15 * math.sin(i), 0, .15 * math.cos(i))), 'carrot' if i % 3 else 'crayon_green', sharp=50, one=(0, 1, 0))

t = Thing('counter'); C = 'counter_paint'
t.add(box(-2.4, 2.4, .10, .885, -.35, .33), C, .006, 2, fine=.35); t.add(box(-2.36, 2.36, 0, .105, -.34, .27), 'ink_dull', fine=.4)
for i in range(6):
    x = -2.0 + i * .8; q = lambda k, z, x=x: quad(.385 - k, .355 - k, z, (x, .49)); t.add(loft([q(0, .329), q(0, .343), q(.005, .347), q(.040, .347), q(.046, .342)]), C, sharp=22, fine=.3)
TOP = 'steel'
t.add(loft([[(x, y, z) for y, z in ((.880, -.40), (.880, .40), (.886, .408), (.914, .408), (.921, .400), (.921, -.372), (.980, -.386), (.980, -.40))] for x in (-2.45, 2.45)]), TOP, .003, 1, sharp=30, fine=.25)
for z in (.47, .54, .61): t.add(tube([(-2.42, .800, z), (2.42, .800, z)], .0130, 10), 'chrome', fine=.4); [t.add(lathe([(0, 0), (.0130, 0), (.0150, .004), (.0150, .016), (.0130, .019)], 12, (0, 0, 0), 'x'), 'rubber', sharp=50, bend=lambda P, s=s, z=z: P * (s, 1, 1) + np.array((s * 2.405, .800, z))) for s in (-1, 1)]
for x in (-2.0, -1.0, 0, 1.0, 2.0): t.add(loft([[(x + e, y, z) for y, z in ((.62, .345), (.66, .345), (.782, .47), (.782, .625), (.770, .625), (.752, .48))] for e in (-.008, .008)]), 'brushed', .001, 1)
for i, x in enumerate((-1.5, -.5, .5, 1.5)):
    r = lambda k, y, x=x: level(rect(.36 - k, .235 - k, .03, 4), y, (x, -.02)); t.add(loft([r(-.012, .921), r(-.012, .928), r(0, .930), r(.006, .926), r(.016, .895), r(.026, .893)], (False, True)), 'steel', sharp=40, one=(0, 1, 0))
    if i in (0, 2):
        d = lambda k, y, x=x: level(rect(.350 - k, .225 - k, .03, 4), y, (x, -.02)); t.add(loft([d(0, .931), d(.002, .936), d(.05, .950), d(.09, .953)], (True, True)), 'brushed', sharp=40); t.add(tube(curve([(x - .055, .952, -.02), (x - .050, .975, -.02), (x - .030, .983, -.02), (x + .030, .983, -.02), (x + .050, .975, -.02), (x + .055, .952, -.02)], 3), .0060, 8), 'ink_shiny', sharp=70)
    else: t.add(loft([level(rect(.330, .205, .03, 4), y, (x, -.02)) for y in (.8932, .8945)]), 'pan_dark')
t.add(tube(curve([(.42, .905, .02), (.55, .930, -.02), (.66, .985, -.06), (.70, 1.010, -.075)], 4), .0052, 8, .6), 'steel', sharp=70); t.add(lathe([(0, 0), (.028, .006), (.042, .022), (.045, .036), (.043, .036), (.036, .020), (0, .008)], 18, (.40, .896, .03)), 'steel', sharp=60)
for i in range(7): plate(t, .921 + i * .0105, 24, (2.15, -.05 + .003 * math.sin(i * 2)))
for i in range(5): r = lambda k, y, i=i: level(rect(.21 - k, .15 - k, .03, 4), y, (-2.17, .02 + .004 * math.sin(i * 3))); y = .921 + i * .009; t.add(loft([r(.016, y), r(.010, y + .001), r(0, y + .015), r(.003, y + .017), r(.016, y + .004), r(.026, y + .003)]), ('mint_paint', 'tomato_paint')[i % 2] if i != 2 else 'cream_paint', sharp=45)

# ---------------------------------------------------------------- the stage. A piano nobody has shut
t = Thing('piano'); K = 'piano_wood'
for s in (-1, 1):
    cut = [(.02, -.30), (.02, .06), (.06, .32), (.10, .335), (.10, .06), (.52, .05), (.60, .10), (.62, .30), (.66, .34), (.72, .345), (.80, .335), (.835, .28), (.850, .07), (1.215, .04), (1.215, -.30)]
    t.add(loft([[(s * x, y, z) for y, z in cut] for x in (.700, .745)]), K, .004, 2, sharp=35, fine=.3)
t.add(box(-.702, .702, .10, .58, -.28, .015), K, .003, 1, fine=.3); q = lambda k, z: quad(.62 - k, .185 - k, z, (0, .335)); t.add(loft([q(0, .013), q(.006, .006), q(.020, .006), q(.036, .013), q(.05, .013)], (False, True)), K, sharp=22, one=(0, 0, 1), fine=.3)
t.add(box(-.702, .702, 0, .105, -.28, .03), K, .003, 1, fine=.3); t.add(box(-.702, .702, .575, .645, -.10, .325), K, .004, 1, fine=.3); t.add(box(-.702, .702, .640, .672, .300, .335), K, .004, 2, fine=.3)
t.add(box(-.702, .702, .60, 1.215, -.30, -.02), K, .003, 1, fine=.3); t.add(box(-.702, .702, .700, .815, -.03, .070), K, .003, 1, fine=.3)
for x, hw in ((-.355, .315), (.355, .315)): q = lambda k, z, x=x, hw=hw: quad(hw - k, .165 - k, z, (x, 1.015)); t.add(loft([q(0, -.021), q(0, -.014), q(.012, -.010), q(.026, -.016), q(.034, -.016)], (False, True)), K, sharp=22, one=(0, 0, 1), fine=.3)
t.add(loft([[(x, y, z) for y, z in ((1.212, -.315), (1.212, .055), (1.222, .066), (1.236, .066), (1.246, .054), (1.246, -.315))] for x in (-.765, .765)]), K, .002, 1, sharp=30, fine=.3)
# its lid, folded back; the felt, and the keys: one of them has stayed down
t.add(moved(box(-.700, .700, 0, .175, -.008, .008), (0, .815, .058), (-.20, 0, 0)), K, .004, 2, fine=.3); t.add(box(-.695, .695, .690, .702, .066, .078), 'safety_red_dark'); t.add(box(-.700, .700, .640, .652, .06, .302), 'ink', fine=.4)
n = 52; wide = 1.39 / n
for i in range(n): x = -.695 + i * wide; d = -.009 if i == 30 else 0; t.add(box(x + .0005, x + wide - .0005, .655 + d, .690 + d, .075, .2985), 'key_white', .0016, 1)
for i in range(n - 1):
    if (i + 5) % 7 in (1, 2, 4, 5, 6): x = -.695 + (i + 1) * wide; t.add(loft([level(rect(.0062, .0490, .0015, 1), .688, (x, .127)), level(rect(.0062, .0490, .0015, 1), .698, (x, .127)), level(rect(.0050, .0455, .0015, 1), .7025, (x, .125))]), 'key_black', sharp=40)
t.add(moved(box(-.30, .30, 0, .20, -.005, .005), (0, .845, .070), (-.24, 0, 0)), K, .003, 2, fine=.25); t.add(box(-.31, .31, .836, .846, .060, .098), K, .003, 1, fine=.3)
for x in (-.075, 0, .075): t.add(loft([level(rect(.012, .020, .010, 4), y, (x, .115)) for y in (.052, .060)]), 'brass', .002, 1); t.add(box(x - .006, x + .006, .052, .060, .02, .10), 'brass', .002, 1)
for s in (-1, 1):
    for z in (-.22, .29): t.add(lathe([(0, 0), (.022, 0), (.022, .02), (0, .02)], 14, (0, 0, 0), 'x'), 'brass', bend=lambda P, s=s, z=z: P + np.array((s * .722 - .01, .022, z)))
for x in (-.60, .60): t.add(tube([(x, 1.16, -.012), (x, 1.16, .02), (x * .97, 1.16, .045)], .0045, 8), 'brass')
t.add(tube([(0, .80, .0705), (0, .80, .0735)], .008, 14), 'brass')

# wall bars, for climbing up to nothing
t = Thing('bars'); W = 'school_wood'
for s in (-1, 1): t.add(loft([[(s * x, y, z) for x, z in ((.430, 0), (.430, .115), (.436, .122), (.464, .122), (.470, .115), (.470, 0))] for y in (.06, 2.74)]), W, sharp=30, fine=.3)
for i in range(14):
    y = .20 + i * .18; t.add(moved(lathe([(.0150, 0), (.0180, .06), (.0180, .80), (.0150, .86)], 10, (0, 0, 0), 'x'), (-.43, y, .072)), W, sharp=60, fine=.16, one='out')
    for s in (-1, 1): t.add(lathe([(.0150, 0), (.0150, .002), (0, .0025)], 10, (0, 0, 0), 'x'), 'ply_edge', one=(s, 0, 0), bend=lambda P, s=s, y=y: P * (s, 1, 1) + np.array((s * .470, y, .072)))
for s in (-1, 1):
    for y in (.45, 1.4, 2.35): t.add(box(s * .45 - .035, s * .45 + .035, y - .02, y + .02, 0, .004), 'brushed', .001, 1)

# ---------------------------------------------------------------- the yard. The house, as it is on its own hill, for somebody of the height of a hand
t = Thing('little_house'); w, d, h, top = .378, .306, .27, .243
t.add(loft([[(x, y, z) for z, y in ((-d, -.12), (d, -.12), (d, h), (0, h + top), (-d, h))] for x in (-w, w)]), 'little_wall', .002, 1, fine=.12)
sl = math.atan2(top, d); k = lambda e: (h + top + .012 - (e * math.sin(sl)), e * math.cos(sl))
for s in (-1, 1):
    n_ = 9; E = (d + .045) / math.cos(sl)
    for i in range(n_):
        e0, e1 = E * i / n_, E * (i + 1) / n_ + .006; (y0, z0), (y1, z1) = k(e0), k(e1); t.add(loft([[(x, y0 + .004, s * z0), (x, y1 + .010, s * z1), (x, y1 + .002, s * z1), (x, y0 - .006, s * z0)] for x in (-w - .036, w + .036)]), 'little_roof', sharp=25, fine=.14)
    for x in (-w - .036, w + .028): (y0, z0), (y1, z1) = k(0), k(E); t.add(loft([[(x + q, y0 + .002, s * z0), (x + q, y1 + .002, s * z1), (x + q, y1 - .022, s * z1), (x + q, y0 - .024, s * z0)] for q in (0, .008)]), 'white_dim')
t.add(tube([(-w - .038, h + top + .018, 0), (w + .038, h + top + .018, 0)], .008, 8), 'little_roof', fine=.14)
t.add(box(.162, .216, h + .09, h + .315, -.108, -.054), 'little_brick', .002, 1); t.add(box(.157, .221, h + .315, h + .328, -.113, -.049), 'little_brick', .002, 1); t.add(lathe([(.012, h + .328), (.014, h + .350), (.010, h + .350), (.009, h + .33)], 10, (.189, 0, -.081)), 'little_brick')
def pane(x, y, s=1):
    q = lambda k, z: quad(.0315 - k, .0405 - k, z, (x, y)); t.add(loft([q(0, d), q(0, d + .002)]), 'little_light'); mould(t, .0315, .0405, [(.008, d), (.008, d + .007), (.001, d + .008), (0, d + .003)], 'white_dim', (x, y)); t.add(box(x - .0018, x + .0018, y - .040, y + .040, d + .001, d + .005), 'white_dim'); t.add(box(x - .031, x + .031, y - .0018, y + .0018, d + .001, d + .005), 'white_dim'); t.add(box(x - .043, x + .043, y - .052, y - .046, d, d + .014), 'white_dim', .001, 1)
for x in (-.216, .216): pane(x, .140)
# its door is blue, and is not quite shut
t.add(box(-.0405, .0405, 0, .1485, d - .002, d + .001), 'little_dark'); mould(t, .0405, .0750, [(.009, d), (.009, d + .008), (.001, d + .009), (0, d + .002)], 'white_dim', (0, .0745)); D = Thing('_'); D.add(box(0, .076, .002, .1465, -.0025, .0025), 'little_door', .0008, 1)
for y0, y1 in ((.012, .062), (.074, .134)): D.add(box(.012, .064, y0, y1, .002, .0038), 'little_door', .0008, 1)
D.add(lathe([(0, .004), (.0028, .0055), (.0025, .008), (0, .009)], 8, (.066, .068, 0), 'z'), 'brass'); t.put(D, (-.0385, 0, d + .003), -.7)
t.add(box(-.062, .062, -.03, .003, d, d + .055), 'little_stone', .003, 1); t.add(box(-.075, .075, -.05, -.008, d + .03, d + .10), 'little_stone', .003, 1)

# what was in the yard before: the hill has come up under it
t = Thing('goal'); P = 'post_paint'
t.add(tube([(-.9, 0, 0), (-.9, 2.92, 0)], .0365, 14), P, fine=.35); t.add(lathe([(.044, 2.915), (.040, 2.935), (0, 2.945)], 14, (-.9, 0, 0)), 'ink_shiny', sharp=50); t.add(tube([(-.9, .02, 0), (-.9, 1.55, 0)], .062, 14), 'leather_red', sharp=60, fine=.35)
for y in (.30, .80, 1.30): t.add(tube([(-.9, y, 0), (-.9, y + .02, 0)], .064, 14), 'strap', sharp=60)
for y in (2.62, 2.98): t.add(tube(curve([(-.9, y - .16, 0), (-.74, y - .02, 0), (-.555, y, 0)], 4), .020, 9, up=(0, 0, 1)), P, sharp=70)
t.add(tube([(-.9, 2.62, 0), (-.57, 2.62, 0)], .016, 8), P)
B = lambda k, x: [(x, 2.825 + b, -a) for a, b in rect(.50 - k, .375 - k, .05, 4)]; t.add(loft([B(.003, -.556), B(0, -.553), B(0, -.531), B(.003, -.528)]), 'hoop_board', sharp=40, fine=.3)
def stripe(cy, hy, hz, st, w_=.022):
    q = lambda k, x: [(x, cy - hy + k, hz - k), (x, cy - hy + k, -hz + k), (x, cy + hy - k, -hz + k), (x, cy + hy - k, hz - k)]; t.add(loft([q(0, -.5279), q(0, -.5268), q(w_, -.5268), q(w_, -.5279)], (False, False)), st, sharp=30, one=(1, 0, 0), fine=.3)
stripe(2.825, .355, .480, 'hoop_red'); stripe(2.735, .150, .200, 'hoop_red')
for z in (-.45, .45):
    for y in (2.50, 3.15): t.add(lathe([(.008, 0), (.006, .004), (0, .005)], 8, (0, 0, 0), 'x'), 'brushed', one=(1, 0, 0), bend=lambda P, y=y, z=z: P + np.array((-.528, y, z)))
t.add(box(-.53, -.52, 2.575, 2.685, -.07, .07), 'hoop_red', .002, 1); t.add(box(-.525, -.49, 2.612, 2.628, -.05, .05), 'hoop_red', .002, 1)
ring = [(-.275 + .225 * math.cos(a), 2.62, .225 * math.sin(a)) for a in np.arange(26) / 26 * TAU]; t.add(tube(ring, .0095, 8, cap='loop'), 'hoop_red', sharp=80)
for i in range(12):
    a0 = i * TAU / 12
    for s in (-1, 1):
        if (i * 5 + s) % 9 == 0: continue
        L = [(-.275 + r * math.cos(a0 + s * q * .52), 2.612 - q * .13, r * math.sin(a0 + s * q * .52)) for q, r in ((0, .222), (1, .185), (2, .150), (3, .135))]; t.add(tube(L, .0035, 4), 'net', sharp=80)

t = Thing('flower'); t.add(tube(curve([(0, 0, 0), (.004, .08, .003), (0, .160, 0)], 3), .0026, 5), 'stem', sharp=80); t.add(lathe([(.006, .158), (.016, .163), (.017, .170), (.010, .177), (0, .179)], 10), 'pollen', sharp=60)
for i in range(11):
    a = i * TAU / 11; u, v_ = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)]); t.add(sheet(lambda p, q, u=u, v_=v_, i=i: tuple(u * (.013 + .040 * q) + v_ * (p * 2 - 1) * .0095 * math.sin(min(1, .25 + q * 1.05) * PI * .62 + .3) * (1 if q < .99 else .45) + np.array([0, .165 + .010 * q - .016 * q * q + .002 * math.sin(i * 2), 0])), 1, 3), 'petal', sharp=80)
for a in (.6, 3.4): u = np.array([math.cos(a), 0, math.sin(a)]); t.add(sheet(lambda p, q, u=u: tuple(u * (.045 * q) + np.array([-u[2], 0, u[0]]) * (p * 2 - 1) * .008 * math.sin(q * PI * .9 + .2) + np.array([0, .004 + .045 * q - .03 * q * q, 0])), 2, 3), 'stem', sharp=80)
