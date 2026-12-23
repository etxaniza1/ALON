"""The living room."""
from kit import *

# ---- the set: a cabinet on its own legs would be another set. This one stands on a low sideboard.
t = Thing('tv_stand')
t.add(box(-.72, .72, .13, .42, -.32, .24), 'wood', .012, 3, fine=.16)
for s in (-1, 1):
    x = s * .345
    t.add(box(x - .325, x + .325, .155, .395, .232, .25), 'wood_light', .005, 2, fine=.16)
    t.add(lathe([(0, .0), (.013, .0), (.013, .004), (.006, .008), (.006, .016), (.015, .022), (.013, .03), (0, .032)], 16, (s * .06, .275, .25), 'z'), 'brass')
    for z in (-.25, .17): t.add(tube([(s * .62, .14, z), (s * .66, .0, z * 1.08)], [.022, .013], 12), 'wood_dark'); t.add(lathe([(.0145, 0), (.015, .012), (0, .012)], 12, (s * .659, 0, z * 1.075)), 'brass')
t.add(box(-.70, .70, .128, .134, -.30, .22), 'wood_dark')

t = Thing('tv')      # y from the floor, as it was; its glass is another model, 0.205 in front of its middle
N = 64
hole = lambda k, z: front(egg(.375 * k, .285 * k, 4.4, N), z, (-.0, .86))
body = lambda hx, hy, z, r=.09, y=.86: front(egg(hx, hy, 9 if r < .1 else 6, N), z, (0, y))
t.add(loft([body(.36, .27, -.40, .12), body(.385, .295, -.385, .12), body(.42, .33, -.26, .12), body(.535, .425, -.09), body(.545, .435, -.07), body(.545, .435, .19), body(.538, .428, .214), body(.522, .412, .224), body(.47, .36, .226), hole(1.10, .222), hole(1.06, .214)], (True, False)), 'cream', sharp=50, fine=.14)
t.add(loft([hole(1.075, .212), hole(1.07, .227), hole(1.045, .232), hole(1.02, .228), hole(1.0, .214), hole(.985, .16)], (False, False)), 'chrome', sharp=60)
# what is under the screen's edge, at the right: two knobs and a grille
for i, y in enumerate((.60, .52)):
    t.add(lathe([(0, 0), (.034, 0), (.034, .006), (.030, .009), (.026, .010), (.025, .026), (.021, .030), (0, .031)], 28, (.468, y, .2255), 'z'), 'ink_shiny')
    t.add(moved(box(-.003, .003, .004, .024, .030, .034), (.468, y, .2255), (0, 0, -.7 + i * 1.1)), 'chrome')
for k in range(9): t.add(box(-.36 + k * .028, -.345 + k * .028, .462, .500, .222, .2285), 'ink', .002, 1)
t.add(box(-.02, .075, .474, .488, .2235, .2275), 'chrome', .002, 1)
t.add(lathe([(.05, 1.285), (.075, 1.288), (.07, 1.30), (.035, 1.318), (0, 1.322)], 24, (0, 0, -.1)), 'ink_shiny')
for s in (-1, 1):
    t.add(tube([(s * .012, 1.305, -.1), (s * .14, 1.52, -.12)], .0055, 8), 'chrome'); t.add(tube([(s * .135, 1.512, -.1195), (s * .25, 1.70, -.14)], .0035, 8), 'chrome'); t.add(lathe([(0, -.009), (.006, -.006), (.009, 0), (.006, .006), (0, .009)], 12, (s * .25, 1.70, -.14)), 'chrome')
for k in range(7): t.add(box(-.21 + k * .062, -.17 + k * .062, .95, .99, -.409, -.395), 'ink', .004, 1)

# ---- the clock: hours without numbers
t = Thing('clock')
R = .165; arch = []
for a in np.linspace(-.42, math.pi + .42, 34): arch.append((.205 * math.cos(a), .225 + .205 * math.sin(a)))
prof = np.array([(.262, .045), (.262, .05)] + [(.235, .058), (.213, .10)] + arch + [(-.213, .10), (-.235, .058), (-.262, .05), (-.262, .045)])
prof = np.array([(.245, .045)] + [(.232, .075), (.209, .12)] + arch + [(-.209, .12), (-.232, .075), (-.245, .045)])
t.add(loft([front(prof * k + (0, .22 * (1 - k)), z) for k, z in ((.955, -.082), (.985, -.078), (1, -.068), (1, .046), (.985, .055), (.955, .059))]), 'wood', sharp=50, fine=.12)
t.add(box(-.275, .275, .016, .047, -.095, .078), 'wood_dark', .008, 3)
for x in (-.235, .235):
    for z in (-.065, .05): t.add(lathe([(.012, 0), (.019, .005), (.017, .012), (.012, .017)], 16, (x, 0, z)), 'brass')
c = (0, .235, .059)
t.add(lathe([(.150, -.004), (.172, -.004), (.174, .004), (.168, .013), (.159, .015), (.152, .010), (.150, .002)], 56, c, 'z'), 'brass')
t.add(lathe([(.151, .0), (.10, .0025), (0, .003)], 56, c, 'z'), 'paper')
for k in range(60):
    a = k / 60 * TAU; long = k % 5 == 0; r0 = .120 if long else .134
    t.add(moved(box(-.0032 if long else -.001, .0032 if long else .001, r0, .143, .0028, .0042), c, (0, 0, a)), 'ink')
hand = lambda w, l, z, a: moved(([(-w * .5, -.022, z), (w * .5, -.022, z), (w, l * .62, z), (0, l, z), (-w, l * .62, z), (-w * .5, -.022, z + .0016), (w * .5, -.022, z + .0016), (w, l * .62, z + .0016), (0, l, z + .0016), (-w, l * .62, z + .0016)], [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7), (3, 4, 9, 8), (4, 0, 5, 9)]), c, (0, 0, a))
t.add(hand(.0058, .118, .006, 0), 'ink_shiny'); t.add(hand(.0075, .080, .008, -2.16), 'ink_shiny')
t.add(lathe([(.009, .003), (.009, .011), (.005, .0135), (0, .014)], 16, c, 'z'), 'brass')

# ---- the sofa. In its middle someone has always sat
t = Thing('sofa')
t.add(box(-1.06, 1.06, .115, .30, -.42, .40), 'red_cloth', .03, 3, fine=.13)
back = lambda y, dz, s: level(egg(1.07 * s, .125 * s, 7, 56), y) + A(0, 0, -.33 - dz)
t.add(loft([back(y, .10 * smooth(.3, .95, y), s) for y, s in ((.26, 1), (.45, 1), (.62, 1.0), (.74, 1.), (.82, .985), (.865, .93), (.885, .80), (.89, .55))]), 'red_cloth', sharp=70, fine=.14)
for s in (-1, 1):
    arm = lambda z, k, s=s: front(np.array([(-.115, .11), (-.118, .30), (-.125, .47), (-.145, .53), (-.150, .575), (-.13, .625), (-.085, .655), (-.02, .663), (.05, .655), (.095, .625), (.115, .575), (.11, .53), (.095, .47), (.09, .30), (.09, .11)]) * (k, 1) * (1, 1 if k == 1 else .985) + (s * 1.08, 0), z)
    sh = lambda z, k: arm(z, k) * (1, 1, 1)
    P, F = loft([sh(-.44, .93), sh(-.425, 1), sh(-.2, 1), sh(.05, 1), sh(.30, 1), sh(.435, 1), sh(.452, .94)])
    P = np.array(P); P[:, 0] = np.where(s > 0, P[:, 0], 2 * -1.08 - P[:, 0]); t.add((P, F), 'red_cloth', .012, 2, sharp=45, fine=.15)
    ring = np.array([(-.118, .30), (-.125, .47), (-.147, .53), (-.152, .575), (-.13, .627), (-.085, .657), (-.02, .665), (.05, .657), (.095, .627), (.117, .575), (.11, .53), (.095, .47), (.09, .30), (.09, .12)]); ring = np.vstack([[(-.115, .12)], ring]); ring[:, 0] *= s
    t.add(tube(curve(front(ring * (.985, .99) + (s * 1.08, .004), .449), 4), .0065, 6), 'red_piping')
    for z in (-.34, .34): t.add(lathe([(.016, 0), (.018, .008), (.028, .118), (.028, .125)], 14, (s * .96, 0, z)), 'wood_dark')
for k, x in enumerate((-.638, 0, .638)):
    dip = .045 if k == 1 else 0
    t.add(cushion(.312, .078, .375, (x, .385, .055), dip=dip), 'coral_cloth', sharp=80)
    e = level(egg(.312, .375, 3.6, 44), 0) * .985
    for y in (.418, .352): t.add(tube(np.vstack([e, e[:2]]) + A(x, y, .055), .006, 6), 'red_piping')
    # and one against the back
    b = cushion(.308, .075, .205, (0, 0, 0), dip=.02 if k == 1 else -.01); t.add(moved(b, (x, .665 - (.012 if k == 1 else 0), -.175), (1.38, 0, 0)), 'red_cloth', sharp=80)
    t.add(moved(lathe([(.014, -.006), (.013, .002), (.007, .006), (0, .007)], 14), (x, .66, -.088 if k != 1 else -.098), (1.38, 0, 0)), 'red_piping')

# ---- a low table, and a glass
t = Thing('low_table')
t.add(loft([level(rect(.5 * k, .28 * k, .05), y) for k, y in ((.985, .355), (1, .361), (1, .384), (.99, .392))]), 'wood', .0, sharp=30, fine=.13)
t.add(box(-.40, .40, .305, .356, -.20, .20), 'wood_dark', .004, 1, fine=.2)
for a in (-1, 1):
    for b in (-1, 1): t.add(tube([(a * .395, .356, b * .195), (a * .45, 0, b * .235)], [.024, .012], 14), 'wood'); t.add(lathe([(.0135, 0), (.0145, .03), (0, .03)], 14, (a * .4465, 0, b * .2325)), 'brass')
t = Thing('glass')
t.add(lathe([(0, 0), (.027, 0), (.029, .003), (.031, .06), (.035, .118), (.0345, .12), (.0325, .118), (.029, .06), (.027, .012), (0, .010)], 32), 'blue_glass', sharp=50)

# ---- the lamp
t = Thing('lamp')
t.add(lathe([(0, 0), (.155, 0), (.158, .006), (.150, .016), (.09, .026), (.035, .036), (.018, .055), (.0125, .08), (.0125, .70), (.019, .706), (.019, .722), (.0125, .728), (.0125, 1.36), (.02, 1.362), (.02, 1.40), (0, 1.40)], 32), 'brass', sharp=40, fine=.22)
sh = lambda r, y: [np.array([(r + .004 * (-1) ** i) * math.cos(i / 72 * TAU), y, (r + .004 * (-1) ** i) * math.sin(i / 72 * TAU)]) for i in range(72)]
t.add(loft([sh(.238, 1.325), sh(.205, 1.43), sh(.175, 1.53), sh(.148, 1.615), sh(.144, 1.615), sh(.171, 1.53), sh(.201, 1.43), sh(.234, 1.325)], (False, False)), 'shade', sharp=80)
for r, y in ((.239, 1.325), (.1475, 1.615)): t.add(tube([(r * math.cos(a), y, r * math.sin(a)) for a in np.linspace(0, TAU, 49)], .0055, 6), 'brass')
t.add(tube([(.06, 1.36, .02), (.06, 1.20, .02)], .0015, 5), 'brass'); t.add(lathe([(0, -.012), (.006, -.008), (.007, 0), (.002, .008), (0, .009)], 10, (.06, 1.195, .02)), 'brass')

# ---- a stand, and a raincoat much too small
t = Thing('stand')
t.add(lathe([(.017, .10), (.024, .16), (.026, .5), (.024, 1.1), (.019, 1.5), (.021, 1.60), (.026, 1.63), (.026, 1.65), (.016, 1.665), (.024, 1.69), (.020, 1.715), (0, 1.728)], 20), 'wood', sharp=50, fine=.25)
for k in range(4):
    a = k / 4 * TAU; c, s = math.cos(a), math.sin(a)
    t.add(tube(curve([(c * .015, .20, s * .015), (c * .08, .16, s * .08), (c * .16, .07, s * .16), (c * .215, .013, s * .215)], 5), np.linspace(.017, .012, 16), 10), 'wood')
    t.add(tube(curve([(c * .018, 1.50, s * .018), (c * .07, 1.515, s * .07), (c * .125, 1.56, s * .125), (c * .15, 1.625, s * .15)], 5), np.linspace(.0115, .009, 16), 9), 'wood'); t.add(lathe([(0, -.014), (.011, -.008), (.0135, 0), (.010, .009), (0, .013)], 12, (c * .152, 1.632, s * .152)), 'wood_dark')
t = Thing('coat')     # hangs from y = 1.52 at its back; its front is +z
folds = lambda a, y: 1 + (.055 * np.sin(a * 7 + 1) + .03 * np.sin(a * 11)) * smooth(1.15, .72, y)
def coat(y, hx, hz, z=0, n=60):
    a = np.arange(n) / n * TAU; f = folds(a, y); return np.c_[hx * np.cos(a) * f, np.full(n, y) + .006 * np.sin(a * 7 + 1) * smooth(1., .72, y), z - hz * np.sin(a) * f]
out_ = [(.70, .205, .125), (.708, .208, .128), (.78, .200, .121), (.88, .183, .108), (.98, .165, .096), (1.08, .152, .086), (1.17, .147, .078), (1.245, .140, .068), (1.285, .115, .056), (1.31, .075, .046), (1.325, .055, .042)]
t.add(loft([coat(y, a - .006, b - .006) for y, a, b in out_[:1]] + [coat(*q) for q in out_], (True, True)), 'raincoat', sharp=60)
for s in (-1, 1):
    arm = curve([(s * .070, 1.268, -.004), (s * .128, 1.236, .002), (s * .176, 1.165, .008), (s * .205, 1.08, .018), (s * .216, .97, .030), (s * .218, .885, .036)], 5); r = np.interp(np.arange(len(arm)), [0, 5, 10, len(arm) - 1], [.026, .044, .049, .044]) * (1 + .05 * np.sin(np.arange(len(arm)) * 1.7))
    t.add(tube(arm, r, 18, cap=True), 'raincoat', sharp=60); t.add(tube(arm[-3:] + A(0, .004, 0), [.0465, .0475, .0465], 18, cap=False), 'raincoat', sharp=60)
    pk = sheet(lambda u, v, s=s: (s * (.055 + .085 * u), .80 + .10 * v, .1255 - .035 * v - .028 * u ** 2 - .01 * u), 6, 6, .004); t.add(moved(pk, (0, 0, .004)), 'raincoat', sharp=60)
    fl = sheet(lambda u, v, s=s: (s * (.050 + .095 * u), .885 + .032 * v, .1025 - .012 * v - .029 * u ** 2 - .01 * u), 6, 3, .005); t.add(moved(fl, (0, 0, .008)), 'raincoat', sharp=60)
hood = [(1.30, .070, .05, -.01), (1.335, .092, .068, -.028), (1.39, .102, .078, -.038), (1.445, .092, .072, -.036), (1.49, .062, .054, -.030), (1.51, .022, .026, -.026)]
t.add(loft([coat(y, a, b, z, 40) for y, a, b, z in hood]), 'raincoat', sharp=70)
oval = lambda k, z: front(egg(.066 * k, .058 * k, 2.2, 36), z) * (1, 1, 1) + A(0, 1.392, 0)
tilt = lambda q: moved((q, []), (0, 0, 0), (-.16, 0, 0), about=(0, 1.392, .04))[0]
t.add(loft([tilt(oval(k, z)) for k, z in ((1.10, .018), (1.14, .034), (1.10, .046), (1.0, .046), (.94, .038))], (False, False)), 'raincoat', sharp=70); t.add(loft([tilt(oval(k, z)) for k, z in ((.97, .042), (.5, .0412))], (False, True)), 'raincoat_in')
strip = sheet(lambda u, v: (.026 * (u - .5) * 2, .712 + .585 * v, np.interp(.712 + .585 * v, [q[0] for q in out_], [q[2] for q in out_]) + .003), 2, 16, .005); t.add(strip, 'raincoat', sharp=50)
for y in (.80, .90, 1.0, 1.1, 1.2): t.add(lathe([(.011, -.002), (.0115, .003), (.008, .005), (.0065, .003), (0, .003)], 14, (0, y, np.interp(y, [q[0] for q in out_], [q[2] for q in out_]) + .004), 'z'), 'ink_shiny')
t.add(tube(curve([(-.012, 1.50, -.045), (-.010, 1.53, -.05), (.010, 1.53, -.05), (.012, 1.50, -.045)], 4), .003, 6), 'raincoat')

# ---- a bookcase, and what children leave
t = Thing('bookcase')
for x0, x1 in ((-.6, -.574), (-.013, .013), (.574, .6)): t.add(box(x0, x1, .05 if abs(x0) < .1 else 0, .776, -.2, .195), 'white', .003, 2, fine=.16)
t.add(box(-.612, .612, .774, .8, -.2, .206), 'white', .006, 3, fine=.13); t.add(box(-.575, .575, .05, .076, -.2, .19), 'white', .003, 2, fine=.16); t.add(box(-.575, .575, .0, .052, -.17, .17), 'white', .002, 1, fine=.2)
t.add(box(-.58, .58, .06, .78, -.2, -.19), 'white_dim', fine=.14)
t.add(box(.012, .575, .452, .472, -.195, .185), 'white', .003, 2, fine=.16)
def block(x, y, z, turn, stuff): t.add(moved(box(-.075, .075, 0, .15, -.075, .075), (x, y, z), (0, turn, 0)), stuff, .011, 3); t.add(moved(box(-.05, .05, .025, .125, .0735, .0765), (x, y, z), (0, turn, 0)), 'cream', .003, 1)
block(-.44, .076, .04, .14, 'red_paint'); block(-.24, .076, .055, -.22, 'blue_paint'); block(-.345, .226, .045, .32, 'yellow_paint')
for r, y, h, c in ((.105, .472, .046, 'lilac_paint'), (.088, .517, .042, 'blue_paint'), (.071, .558, .038, 'yellow_paint'), (.055, .595, .034, 'red_paint')):
    a = np.linspace(-math.pi / 2, math.pi * 1.5, 13); t.add(lathe([(r - h / 2 + h / 2 * math.cos(q), y + h / 2 + h / 2 * math.sin(q)) for q in a], 32, (.30, 0, .03)), c, sharp=80)
t.add(lathe([(.014, .47), (.012, .63), (.018, .636), (.024, .650), (.022, .667), (.012, .677), (0, .68)], 20, (.30, 0, .03)), 'wood')
x = .06; rng = np.random.default_rng(7)
for k in range(11):
    w, h, d = rng.uniform(.018, .042), rng.uniform(.22, .33), rng.uniform(.15, .19); c = ('book_a', 'book_b', 'book_c', 'book_d')[int(rng.integers(4))]; lean = .17 if k == 10 else 0; zf = .13 - rng.uniform(0, .02)
    parts = [(box(0, w, 0, h, zf - d, zf - .0), c, .003), (box(.003, w - .003, .004, h - .004 + .0005, zf - d - .001, zf - .004), 'paper', 0), (box(-.0006, w + .0006, h * .80, h * .815, zf - d * .3, zf + .0008), 'brass', 0), (box(-.0006, w + .0006, h * .16, h * .175, zf - d * .3, zf + .0008), 'brass', 0)]
    for shp, st, bv in parts: t.add(moved(shp, (x + (.012 if lean else 0), .076, 0), (0, 0, lean)), st, bv, 2)
    x += w + .0015

# ---- the rug: a little thickness, and a fringe
t = Thing('rug')
t.add(loft([level(rect(1.3 * 1, .725, .02, 2), 0), level(rect(1.3, .725, .02, 2), .010), level(rect(1.292, .717, .02, 2), .016)]), 'rug', sharp=30, fine=.16)
for s in (-1, 1):
    for k in range(72): z = -.71 + k * .02; q = .012 * math.sin(k * 2.1); t.add(([(s * 1.295, .009, z - .005), (s * 1.295, .009, z + .005), (s * 1.345, .003, z + q + .003), (s * 1.345, .003, z + q - .003)], [(0, 1, 2, 3)]), 'cream')
