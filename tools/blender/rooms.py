"""The bedroom, the bathroom, the cellar, and what every room has: lamps, frames, windows, doors."""
from kit import *
from kitchen import tap

# ---- the bed. The blanket is raised along the middle, as if someone small were under it. There is nobody
t = Thing('bed')
for z, h in ((-1.04, .99), (1.04, .60)):
    n = 24; arch = [(-.52, .16)] + [(-.52 + 1.04 * i / n, h - .10 + .10 * math.sin(math.pi * i / n) ** .8) for i in range(n + 1)] + [(.52, .16)]
    P = [front(np.array(arch) * (k, 1) + (0, 0), z + q) for k, q in ((1, -.018), (1, .018))]; t.add(loft(P), 'wood', .007, 2, sharp=50, fine=.15)
    for s in (-1, 1): t.add(lathe([(.020, 0), (.026, .03), (.030, .14), (.030, h - .08), (.034, h - .07), (.034, h - .055), (.024, h - .04), (.034, h - .01), (.036, h + .012), (.026, h + .034), (0, h + .042)], 20, (s * .53, 0, z)), 'wood_dark', sharp=50, fine=.2)
for s in (-1, 1): t.add(box(s * .50 - .016, s * .50 + .016, .20, .33, -1.02, 1.02), 'wood', .005, 2, fine=.2)
t.add(box(-.485, .485, .24, .30, -1.02, 1.02), 'wood_dark', fine=.2)
t.add(loft([level(rect(.475 * k, 1.005 * k2, .07), y) for k, k2, y in ((.97, .985, .30), (1, 1, .325), (1, 1, .47), (.975, .988, .50))]), 'sheet', sharp=60, fine=.15)
def bedding(z0, z1, lift, drop, wob=1.):
    half = .492; r = .045; L = half + r * math.pi / 2 + drop
    def f(u, v):
        s = (2 * u - 1) * L; a = abs(s); g = 1 if s > 0 else -1; z = z0 + (z1 - z0) * v
        if a < half - r: x, y = a, .505 + lift
        elif a < half - r + r * math.pi / 2: q = (a - half + r) / r; x, y = half - r + (r + lift) * math.sin(q), .505 - r + (r + lift) * math.cos(q)
        else: d = a - half + r - r * math.pi / 2; x, y = half + lift + (.012 + .016 * d / .2) * (1 + math.sin(z * 17 + g) * .8) * min(1, d / .06) * wob, .505 - r - d
        x *= g; q = math.exp(-(x / .17) ** 2 * 1.2) * float(smooth(-.62, -.30, z) * (1 - smooth(.32, .62, z))); y += .125 * q * (a < half)
        y += wob * (.0055 * math.sin(x * 15 + z * 6) + .004 * math.sin(z * 23 - x * 9) + .010 * q * math.sin(z * 14 + x * 5)) * (1 if a < half else .3)
        if v > .93: y -= .10 * ((v - .93) / .07) ** 2
        return x, y, z
    return f
t.add(sheet(bedding(-.60, 1.012, .012, .215), 34, 40, .010), 'blanket', sharp=75); t.add(sheet(bedding(-.74, -.55, .026, .20, .7), 34, 8, .012), 'sheet', sharp=75)
P, F = cushion(.335, .070, .185, (0, .575, -.80), e=3.0); P = np.array(P); P[:, 1] -= .045 * np.exp(-((P[:, 0] - .03) / .13) ** 2 - ((P[:, 2] + .80) / .11) ** 2) * (P[:, 1] > .575); t.add((P, F), 'sheet', sharp=80)

t = Thing('nightstand')
t.add(box(-.22, .22, .16, .455, -.19, .175), 'white', .006, 2, fine=.16); t.add(box(-.235, .235, .455, .48, -.2, .2), 'white', .008, 3, fine=.16)
for y0, y1 in ((.175, .305), (.315, .445)): t.add(box(-.205, .205, y0, y1, .17, .190), 'white', .006, 2); t.add(lathe([(.008, 0), (.007, .010), (.014, .018), (.013, .027), (0, .030)], 16, (0, (y0 + y1) / 2, .189), 'z'), 'brass')
for a in (-1, 1):
    for b in (-1, 1): t.add(tube([(a * .185, .165, b * .155), (a * .195, 0, b * .165)], [.017, .010], 12), 'white')
t = Thing('small_lamp')
t.add(lathe([(0, 0), (.058, 0), (.060, .006), (.052, .013), (.028, .020), (.022, .03), (.034, .05), (.040, .068), (.034, .088), (.016, .105), (.010, .112), (.010, .15)], 28), 'blue_enamel', sharp=50)
sh = lambda r, y: [np.array([(r + .0022 * (-1) ** i) * math.cos(i / 52 * TAU), y, (r + .0022 * (-1) ** i) * math.sin(i / 52 * TAU)]) for i in range(52)]
t.add(loft([sh(.121, .118), sh(.103, .19), sh(.075, .295), sh(.073, .295), sh(.100, .19), sh(.118, .118)], (False, False)), 'shade', sharp=80)
for r, y in ((.1215, .118), (.0745, .295)): t.add(tube([(r * math.cos(a), y, r * math.sin(a)) for a in np.linspace(0, TAU, 37)], .003, 6), 'brass')

# ---- a chest at the foot of the wall, and a ball
t = Thing('chest')
t.add(box(-.42, .42, .03, .385, -.25, .25), 'yellow_paint_dull', .010, 2, fine=.16); t.add(box(-.44, .44, .390, .455, -.27, .27), 'yellow_paint_dull', .018, 4, fine=.16); t.add(box(-.40, .40, .0, .035, -.23, .23), 'wood_dark')
t.add(box(-.37, .37, .075, .345, .249, .257), 'cream', .003, 1, fine=.2); t.add(box(-.352, .352, .093, .327, .2505, .2585), 'yellow_paint_dull', .002, 1, fine=.2)
for x in (-.26, .26): t.add(box(x - .016, x + .016, .30, .415, .262, .2735), 'brass', .003, 2)
for s in (-1, 1): t.add(tube(curve([(s * .421, .26, -.06), (s * .447, .245, -.05), (s * .449, .235, 0), (s * .447, .245, .05), (s * .421, .26, .06)], 5), .0065, 8), 'brass')
t = Thing('ball'); t.add(lathe([(0 if abs(abs(a) - math.pi / 2) < 1e-6 else .155 * math.cos(a), .155 * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 21)], 36), 'ball', sharp=80)

# ---- the bath
t = Thing('bath')
b = lambda hx, hz, r, y, dz=0: level(rect(hx, hz, r, 10), y, (0, dz))
t.add(loft([b(.24, .70, .12, .045), b(.275, .74, .14, .07), b(.315, .785, .17, .22), b(.335, .815, .18, .42), b(.340, .825, .18, .52), b(.352, .838, .19, .540), b(.362, .850, .20, .553), b(.362, .850, .20, .567), b(.352, .840, .19, .578), b(.325, .812, .18, .581), b(.300, .757, .17, .574, -.025), b(.285, .74, .165, .55, -.025), b(.268, .72, .16, .40, -.025), b(.238, .685, .15, .22, -.02), b(.195, .63, .13, .145, -.02), b(.13, .5, .1, .130, -.02)], (True, True)), 'bath_enamel', sharp=60, fine=.14)
for a in (-1, 1):
    for c in (-1, 1): t.add(moved(loft([level(egg(.05, .035, 2.4, 20), .10, (0, 0)), level(egg(.040, .030, 2.4, 20), .06, (0, .008)), level(egg(.026, .024, 2.4, 20), .025, (0, .018)), level(egg(.034, .032, 2.4, 20), .012, (0, .024)), level(egg(.030, .028, 2.4, 20), 0, (0, .024))]), (a * .22, 0, c * .62), (0, math.atan2(a * .5, c), 0)), 'brass', sharp=50)
t.add(lathe([(.026, .1305), (.028, .133), (.020, .1345), (0, .1325)], 20, (0, 0, .52)), 'chrome'); t.add(moved(lathe([(.030, -.002), (.032, .002), (.026, .006), (0, .007)], 22), (0, .47, .702), (-1.45, 0, 0)), 'chrome')
tap(t, (0, .578, .792), math.pi, .15, .17, .09)

# ---- the basin, and the glass over it
t = Thing('basin')
q = lambda hx, hz, y, dz=0, e=3.0, fl=1.6: level(egg(hx, hz, e, 48, fl), y, (0, dz))
t.add(loft([q(.105, .085, .0, -.03, 2.6), q(.108, .088, .02, -.03, 2.6), q(.085, .070, .07, -.03, 2.4), q(.068, .060, .30, -.03, 2.2), q(.070, .062, .55, -.03, 2.2), q(.092, .082, .66, -.03, 2.3), q(.16, .13, .70, -.02), q(.235, .185, .755, 0), q(.272, .213, .805, 0), q(.282, .222, .845, 0), q(.284, .224, .868, 0), q(.278, .218, .880, 0), q(.262, .204, .884, 0),
    q(.216, .142, .882, .030, 2.4, 0), q(.208, .135, .872, .030, 2.4, 0), q(.190, .120, .825, .030, 2.3, 0), q(.140, .090, .775, .028, 2.2, 0), q(.05, .035, .757, .026, 2.1, 0)], (True, True)), 'pink_enamel', sharp=60, fine=.14)
tap(t, (0, .884, -.158), 0, .115, .13, .085); t.add(lathe([(.019, .757), (.021, .7595), (.014, .761), (0, .7595)], 18, (0, 0, .026)), 'chrome')
P, F = loft([level(egg(.030, .019, 3, 24), y) * (1, 1, 1) for y in (0, .012, .018)]); t.add(moved((P, F), (.205, .884, .10), (0, .5, 0)), 'soap', .004, 2)
t = Thing('mirror')      # its glass is at z = 0; the wall behind it
for a, bb in ((.243, .313),):
    f = lambda k, z: [(-a - k, -bb - k, z), (a + k, -bb - k, z), (a + k, bb + k, z), (-a - k, bb + k, z)]
    t.add(loft([f(.044, -.032), f(.046, .012), f(.038, .021), f(.024, .023), f(.012, .016), f(-.002, .013), f(-.002, -.02)], (False, False)), 'wood', sharp=25, fine=.13)
t.add(box(-.25, .25, -.32, .32, -.03, -.005), 'glass_back')

# ---- the lavatory
t = Thing('lavatory')
o = lambda hx, hz, y, dz=.05, e=2.3: level(egg(hx, hz, e, 44), y, (0, dz))
t.add(loft([o(.125, .20, 0, .0, 2.8), o(.128, .205, .018, .0, 2.8), o(.112, .185, .04, .0, 2.6), o(.100, .165, .15, .0, 2.4), o(.115, .185, .24, .015), o(.160, .235, .33, .035), o(.183, .255, .375, .045), o(.186, .258, .392, .045), o(.180, .252, .400, .045), o(.135, .200, .400, .050), o(.125, .190, .385, .050), o(.105, .160, .30, .045), o(.06, .09, .235, .03), o(.03, .04, .225, .02)]), 'pink_enamel', sharp=60, fine=.14)
ring = lambda k, h, y: o(.188 + k, .238 + k, y, .062); hole = lambda k, y: o(.118 - k, .165 - k, y, .072)
t.add(loft([hole(0, .405), ring(-.004, 0, .405), ring(0, 0, .411), ring(-.003, 0, .421), ring(-.014, 0, .426), hole(-.012, .426), hole(-.001, .420), hole(0, .405)], (False, False)), 'white_shiny', sharp=60)
lid = lambda k, z: front(egg(.180 + k, .195 + k, 2.3, 44), z, (0, .618)); t.add(moved(loft([lid(-.012, -.014), lid(0, -.008), lid(0, .004), lid(-.016, .008)]), (0, 0, -.165), (-.09, 0, 0), about=(0, .42, 0)), 'white_shiny', sharp=50, fine=.14)
for s in (-1, 1): t.add(moved(lathe([(0, -.02), (.011, -.019), (.011, .019), (0, .02)], 12, axis='x'), (s * .075, .428, -.160)), 'chrome')
t.add(box(-.205, .205, .385, .735, -.355, -.195), 'pink_enamel', .022, 4, fine=.14); t.add(box(-.218, .218, .738, .772, -.365, -.183), 'pink_enamel', .012, 4, fine=.16); t.add(box(-.10, .10, .30, .40, -.32, -.12), 'pink_enamel', .02, 3)
t.add(lathe([(.030, .771), (.031, .775), (.026, .778), (.024, .776), (.021, .777), (.019, .782), (0, .783)], 26, (0, 0, -.274)), 'chrome')
t = Thing('roll')        # on the wall, x is along it
t.add(tube([(-.055, 0, .052), (.055, 0, .052)], .044, 24), 'paper'); t.add(tube([(-.0555, 0, .052), (.0555, 0, .052)], .018, 14), 'cardboard'); t.add(sheet(lambda u, v: (-.054 + .108 * u, -.075 * v, .0965 - .003 * v), 4, 4, .0012), 'paper')
for s in (-1, 1): t.add(tube(curve([(s * .070, .03, 0), (s * .070, .02, .035), (s * .068, 0, .052), (s * .052, 0, .052)], 4), .0045, 8), 'chrome')

# ---- the cellar
t = Thing('shelves')      # in the space of the house, from the cellar's floor
for h in (.35, .80, 1.25):
    for z0, z1 in ((.62, .742), (.748, .872), (.878, 1.0)): t.add(box(2.0, 4.1, h - .018, h + .02, z0, z1), 'wood_old', .004, 1, fine=.2)
    for x in (2.045, 4.055): t.add(box(x - .02, x + .02, h - .06, h - .018, .63, .99), 'wood_old', .003, 1)
for x in (2.02, 4.08):
    for z in (.645, .975): t.add(box(x - .024, x + .024, 0, 1.52, z - .022, z + .022), 'wood_old', .004, 1, fine=.2)
t.add(moved(box(-1.15, 1.15, -.02, .02, -.008, .008), (3.05, .80, 1.006), (0, 0, .36)), 'wood_old', .003, 1, fine=.2)
def jar(x, h, r, stuff, z=.80, cloth=None):
    c = (x, h + .0205, z); t.add(lathe([(0, 0), (r * .92, 0), (r, .008), (r * 1.0, .125), (r * .97, .145), (r * .80, .166), (r * .78, .170), (r * .78, .182)], 28, c), stuff, sharp=60)
    if cloth: t.add(lathe([(r * 1.02 + .003 * math.sin(3), .160), (r * .86, .178), (r * .83, .190), (r * .7, .200), (0, .203)], 28, c), cloth, sharp=60); t.add(tube([(c[0] + r * .84 * math.cos(a), c[1] + .180, c[2] + r * .84 * math.sin(a)) for a in np.linspace(0, TAU, 25)], .0025, 6), 'cream')
    else: t.add(lathe([(r * .83, .172), (r * .85, .175), (r * .85, .192), (r * .80, .1965), (r * .3, .195), (0, .195)], 28, c), 'brass')
    t.add(sheet(lambda u, v: (c[0] + (r + .0012) * math.sin((u - .5) * 1.25), c[1] + .045 + .05 * v, c[2] - (r + .0012) * math.cos((u - .5) * 1.25)), 6, 1), 'paper')
for i, (x, h, r, s, k) in enumerate(((2.20, .80, .065, 'jar_green', None), (2.42, .80, .075, 'jar_red', 'red_cloth'), (2.68, .80, .065, 'jar_green', None), (3.50, 1.25, .060, 'jar_honey', 'coral_cloth'), (3.75, 1.25, .060, 'jar_honey', None), (2.30, 1.25, .055, 'jar_empty', None))): jar(x, h, r, s, .80 + .03 * math.sin(i * 2.3), k)
t.add(box(3.2, 3.75, .372, .640, .67, .95), 'cardboard', .004, 1, fine=.18); t.add(box(3.198, 3.752, .6405, .646, .668, .806), 'cardboard', .002, 1, fine=.2); t.add(box(3.198, 3.752, .6405, .6475, .812, .952), 'cardboard', .002, 1, fine=.2); t.add(box(3.43, 3.52, .55, .650, .6685, .9515), 'tape', 0)
t.add(moved(box(-.17, .17, 0, .10, -.12, .12), (2.35, .371, .81), (0, .15, 0)), 'cardboard', .003, 1); t.add(moved(box(-.175, .175, .075, .108, -.125, .125), (2.35, .371, .81), (0, .15, 0)), 'cardboard_dark', .003, 1)
t.add(lathe([(0, 0), (.085, 0), (.09, .006), (.09, .19), (.086, .196), (.081, .192), (.080, .18), (0, .178)], 30, (3.05, .82, .82)), 'steel', sharp=50); t.add(tube(curve([(2.962, .99, .82), (2.97, 1.06, .77), (3.05, 1.075, .735), (3.13, 1.06, .77), (3.138, .99, .82)], 6), .0035, 7), 'iron')
t = Thing('boiler')
t.add(lathe([(0, .10), (.27, .10), (.295, .115), (.30, .14), (.30, 1.22), (.29, 1.27), (.24, 1.325), (.14, 1.355), (0, 1.36)], 44), 'enamel_old', sharp=45, fine=.17)
for y in (.20, 1.16): t.add(lathe([(.3005, y), (.306, y + .004), (.306, y + .026), (.3005, y + .03)], 44), 'steel')
for a in range(3): b_ = a * TAU / 3 + .5; t.add(tube([(.24 * math.cos(b_), .12, .24 * math.sin(b_)), (.25 * math.cos(b_), 0, .25 * math.sin(b_))], .018, 12), 'iron')
t.add(tube(curve([(0, 1.34, 0), (0, 1.8, 0), (0, 2.26, 0)], 6), .05, 20), 'copper', fine=.2)
for y in (1.375, 1.9): t.add(lathe([(.051, y), (.062, y + .003), (.062, y + .022), (.051, y + .025)], 24), 'brass')
F_ = -math.pi * .72      # its face looks at the stairs
fc = lambda sh: moved(sh, (0, 0, 0), (0, F_, 0))
t.add(fc(lathe([(.062, -.02), (.066, 0), (.066, .014), (.058, .020), (.054, .014)], 32, (0, 1.02, .300), 'z')), 'brass'); t.add(fc(lathe([(.055, .013), (0, .0135)], 32, (0, 1.02, .300), 'z')), 'paper'); t.add(fc(moved(box(-.0018, .0018, -.01, .042, .0145, .017), (0, 1.02, .300), (0, 0, .9))), 'red_paint')
for k in range(9): t.add(fc(moved(box(-.001, .001, .040, .049, .0138, .0148), (0, 1.02, .300), (0, 0, (k - 4) * .52))), 'ink')
t.add(fc(box(-.12, .12, .22, .42, .285, .318)), 'iron', .012, 3, fine=.1); t.add(fc(box(-.085, .085, .275, .285, .316, .321)), 'ember', .002, 1); t.add(fc(tube([(.09, .30, .315), (.09, .30, .345), (.09, .36, .345)], .006, 8)), 'brass')
for x, z in ((-.09, .22), (.09, .22)): t.add(fc(tube(curve([(x, .75, z + .05), (x, .75, .36), (x, .70, .385), (x, .4, .385), (x, 0, .385)], 5), .0125, 12)), 'copper', fine=.2)
t = Thing('bulb')        # the bulb's middle is 0
t.add(lathe([(0, -.058), (.022, -.053), (.040, -.037), (.048, -.012), (.046, .010), (.033, .034), (.021, .05), (.019, .06)], 28), 'bulb', sharp=70); t.add(lathe([(.0195, .055), (.022, .06), (.024, .075), (.024, .105), (.014, .118), (.005, .124)], 22), 'ink_shiny'); t.add(tube(curve([(0, .12, 0), (.002, .2, .002), (0, .40, 0)], 4), .0035, 6), 'ink')

# ---- in every room
t = Thing('dome')        # hangs under y = 0
t.add(lathe([(.172, 0), (.176, -.006), (.176, -.018), (.166, -.024), (.158, -.022)], 44), 'brass'); t.add(lathe([(.160, -.020), (.150, -.045), (.122, -.068), (.080, -.084), (.03, -.092), (0, -.093)], 44), 'lamp_glass', sharp=80); t.add(lathe([(0, -.108), (.006, -.106), (.008, -.099), (.012, -.093), (.006, -.090)], 14), 'brass')
t = Thing('frame')       # round .26 by .195, against a wall at z = 0
f = lambda k, z: [(-.26 - k, -.195 - k, z), (.26 + k, -.195 - k, z), (.26 + k, .195 + k, z), (-.26 - k, .195 + k, z)]
t.add(loft([f(.034, .0), f(.034, .022), f(.026, .030), f(.012, .028), f(.004, .020), f(0, .018), f(0, .0)], (False, False)), 'wood_dark', sharp=25, fine=.13)

def window(name, h, y0, y1, curtain):
    """d (here z) is out of the house; the middle of the hole is x = 0. The wall is 25 cm thick."""
    t = Thing(name); W = 'trim'
    for a, b, c, d in ((-h - .09, h + .09, y1, y1 + .10), (-h - .09, -h + .008, y0 - .05, y1), (h - .008, h + .09, y0 - .05, y1)): t.add(box(a, b, c, d, -.03, .030), W, .005, 1, fine=.26)
    t.add(box(-h - .115, h + .115, y1 + .10, y1 + .125, -.03, .05), W, .006, 1, fine=.26)
    P = [(-h - .13, y0 - .10, -.03), (-h - .13, y0 - .10, .085), (-h - .13, y0 - .065, .085), (-h - .13, y0 - .045, -.03)]; t.add((P + [(h + .13, y, z) for _, y, z in P], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]), W, .005, 1, fine=.26)
    # the reveal, the frame in it, two sashes one behind the other
    for s in (-1, 1): t.add(box(min(s * h, s * (h - .012)), max(s * h, s * (h - .012)), y0, y1, -.255, .0), W, fine=.26)
    t.add(box(-h, h, y1 - .012, y1, -.255, 0), W, fine=.26); t.add(box(-h, h, y0, y0 + .012, -.16, 0), W, fine=.26)
    ym = (y0 + y1) / 2
    for a, b, z in ((y0 + .010, ym + .02, -.128), (ym - .02, y1 - .010, -.098)):
        for x0, x1 in ((-h + .01, -h + .052), (h - .052, h - .01)): t.add(box(x0, x1, a, b, z - .015, z + .015), W, .003, 1, fine=.3)
        for c, d in ((a, a + .048), (b - .042, b)): t.add(box(-h + .05, h - .05, c, d, z - .015, z + .015), W, .003, 1, fine=.3)
        t.add(box(-.011, .011, a + .04, b - .035, z - .010, z + .010), W, .003, 1, fine=.3)
    t.add(box(-.03, .03, ym + .020, ym + .030, -.15, -.118), 'brass', .003, 2); t.add(lathe([(.013, 0), (.012, .008), (0, .012)], 14, (0, ym + .03, -.134)), 'brass')
    # inside: a casing, a sill to put things on
    for a, b, c, d in ((-h - .075, h + .075, y1 - .004, y1 + .075), (-h - .075, -h + .004, y0 + .01, y1), (h - .004, h + .075, y0 + .01, y1)): t.add(box(a, b, c, d, -.268, -.24), W, .005, 1, fine=.26)
    t.add(box(-h - .10, h + .10, y0 - .012, y0 + .014, -.325, -.13), W, .008, 2, fine=.22); t.add(box(-h - .075, h + .075, y0 - .075, y0 - .010, -.266, -.24), W, .005, 1, fine=.26)
    if curtain:
        y = y1 + .115; t.add(tube([(-h - .19, y, -.345), (h + .19, y, -.345)], .0095, 12), 'brass', fine=.25)
        for s in (-1, 1):
            t.add(moved(lathe([(0, -.02), (.014, -.015), (.02, 0), (.014, .015), (0, .02)], 16), (s * (h + .20), y, -.345)), 'brass')
            t.add(tube([(s * (h + .13), y, -.345), (s * (h + .13), y, -.255)], .006, 8), 'brass')
            def cloth(u, v, s=s):
                x0, x1 = h - .15, h + .15; tie = math.exp(-((v - .62) / .16) ** 2); x = x0 + (x1 - x0) * u; x = x + (h + .10 - x) * .52 * tie; k = u * TAU * 5.5
                return s * x, y - .012 - (y1 + .10 - y0 - .055) * v, -.345 + (.024 - .009 * tie) * math.sin(k) + .006 * math.sin(k * .5 + v * 5)
            t.add(sheet(cloth, 40, 9, .004), curtain, sharp=80); ty = y - .012 - (y1 + .10 - y0 - .055) * .62
            t.add(tube([(s * (h + .068) + .088 * math.cos(a), ty + .012 * math.cos(a) * s, -.345 + .034 * math.sin(a)) for a in np.linspace(0, TAU, 17)], .012, 6, 1., up=(0, 1, 0)), curtain)
            for i in range(5): t.add(tube([(s * (h - .13 + .065 * i), y + .016 * math.cos(a), -.345 + .016 * math.sin(a)) for a in np.linspace(0, TAU, 10)], .0025, 4), 'brass')
    return t

def leaf(name, w, h, stuff, lift=.012):
    """A door from its hinge along +x, both of its faces alike."""
    t = Thing(name); T = .024; y1 = h - .01; st = .115; mid = (h * .43, h * .43 + .13)
    for x0, x1, a, b in ((.005, st, lift, y1), (w - st, w - .005, lift, y1), (st, w - st, lift, .20), (st, w - st, y1 - .12, y1), (st, w - st, *mid)): t.add(box(x0, x1, a, b, -T, T), stuff, .004, 2, fine=.17)
    half = w / 2
    t.add(box(half - .05, half + .05, .20, mid[0], -T, T), stuff, .004, 2, fine=.17)
    for x0, x1, a, b in ((st, half - .05, .20, mid[0]), (half + .05, w - st, .20, mid[0]), (st, w - st, mid[1], y1 - .12)):
        t.add(box(x0 - .003, x1 + .003, a - .003, b + .003, -.009, .009), stuff, fine=.17)
        for s in (-1, 1):
            r = lambda k, z: [(x0 + k, a + k, z * s), (x1 - k, a + k, z * s), (x1 - k, b - k, z * s), (x0 + k, b - k, z * s)]
            t.add(loft([r(-.002, .020), r(.008, .019), r(.014, .010)], (False, False)), stuff, sharp=25); t.add(loft([r(.030, .009), r(.052, .0165)], (False, True)), stuff, sharp=25, fine=.17)
    for s in (-1, 1):
        k = lambda sh: moved(sh, (w - .062, 1.0, s * T), (0, 0 if s > 0 else math.pi, 0))
        t.add(k(loft([front(egg(.024, .078, 5, 32), 0), front(egg(.024, .078, 5, 32), .003), front(egg(.021, .075, 5, 32), .0045)])), 'brass', sharp=40)
        t.add(k(lathe([(.014, .004), (.0095, .010), (.0085, .028), (.013, .034), (.024, .041), (.0285, .051), (.0275, .061), (.019, .069), (0, .072)], 26, (0, .025, 0), 'z')), 'brass', sharp=60)
        t.add(k(lathe([(.0045, 0), (0, .0002)], 12, (0, -.040, .0047), 'z')), 'ink'); t.add(k(box(-.0018, .0018, -.055, -.040, .0046, .0049)), 'ink')
    for y in (.22, h / 2 + .1, h - .25): t.add(lathe([(0, y - .045), (.0075, y - .043), (.0075, y + .043), (0, y + .046)], 12, (.002, 0, T + .004)), 'brass')
    return t

def casing(t, w, h, deep, wide=.088, at=(0, 0, 0), turn=0., stuff='trim'):
    """Round a doorway w either side of 0: what lines the hole, and a moulding on both faces of the wall."""
    p = lambda sh, **k: t.add(moved(sh, at, (0, turn, 0)), stuff, fine=.17, **k)
    for s in (-1, 1): p(box(min(s * w, s * (w + .02)), max(s * w, s * (w + .02)), 0, h, -deep, deep))
    p(box(-w - .02, w + .02, h, h + .02, -deep, deep))
    for s in (-1, 1):
        cut = [(0, deep), (0, deep + .010), (.012, deep + .016), (wide * .6, deep + .018), (wide * .72, deep + .026), (wide, deep + .024), (wide, deep - .02), (.022, deep - .02), (.022, deep)]
        p(loft([[(sx * (w + k), hh + k * up, z * s) for k, z in cut] for sx, hh, up in ((-1, 0, 0), (-1, h, 1), (1, h, 1), (1, 0, 0))]), sharp=25)
