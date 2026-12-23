"""The kitchen. The things that stand against its walls are said in the space of the house, from the floor up."""
from kit import *

def leaf(w, h, t=.02, frame=.055):
    """A cupboard door, facing whoever looks, from its lower left corner: a frame and a sunk panel."""
    return [(box(0, frame, 0, h, 0, t), .003), (box(w - frame, w, 0, h, 0, t), .003), (box(frame, w - frame, 0, frame, 0, t), .003), (box(frame, w - frame, h - frame, h, 0, t), .003), (box(frame - .004, w - frame + .004, frame - .004, h - frame + .004, 0, t * .45), 0)]

def pull(w=.09):
    """A bar to open it by."""
    return tube(curve([(-w / 2, 0, 0), (-w / 2, 0, .018), (-w / 2 + .012, 0, .026), (w / 2 - .012, 0, .026), (w / 2, 0, .018), (w / 2, 0, 0)], 4), .0045, 8, up=(0, 1, 0))

t = Thing('kitchen')
SIDE = (0, -math.pi / 2, 0)      # what looks at +z turned to look at -x
def doors(spans, y0, y1, face, side, up=False):
    for a, b, hinge in spans:
        g = .003; at = (face, 0, 0) if side else (0, 0, face); turn = SIDE if side else (0, 0, 0)
        put = lambda sh, st, bv=0, **k: t.add(moved(sh, at, turn), st, bv, **k)
        rows = [(y0, y1)] if hinge in 'lr' else [(y0 + (y1 - y0) * q / 3, y0 + (y1 - y0) * (q + 1) / 3) for q in range(3)]
        for lo, hi in rows:
            for sh, bv in leaf(b - a - 2 * g, hi - lo - 2 * g, frame=.055 if hinge in 'lr' else .03): put(moved(sh, (a + g, lo + g, 0)), 'mint', bv, seg=1, fine=.2)
            if hinge in 'lr': put(moved(pull(), (b - .032 if hinge == 'l' else a + .032, (lo + .09 if up else hi - .09), .019), (0, 0, math.pi / 2)), 'chrome')
            else: put(moved(pull(.11), ((a + b) / 2, (lo + hi) / 2, .019)), 'chrome')
# carcasses, a dark kick below them
t.add(box(2.45, 3.17, .09, .858, -.3, .28), 'mint_dim', fine=.2); t.add(box(3.77, 5.15, .09, .858, -.3, .28), 'mint_dim', fine=.2); t.add(box(4.57, 5.15, .09, .70, .28, 3.1), 'mint_dim', fine=.2)
t.add(box(4.57, 4.6, .70, .858, .28, 3.1), 'mint_dim'); t.add(box(4.57, 5.15, .70, .858, 3.07, 3.1), 'mint_dim')
t.add(box(2.45, 4.62, 0, .09, -.3, .22), 'ink'); t.add(box(4.62, 5.15, 0, .09, .2, 3.08), 'ink')
doors([(2.45, 2.81, 'l'), (2.81, 3.17, 'r'), (3.77, 4.165, 'l'), (4.165, 4.55, 'r')], .10, .845, .28, False)
doors([(.31, .90, 'l'), (.90, 1.44, 'd'), (1.44, 1.80, 'l'), (1.80, 2.16, 'r'), (2.16, 2.63, 'd'), (2.63, 3.10, 'l')], .10, .845, 4.57, True)
# the worktop, round the sink
top = 'counter'
for x0, x1, z0, z1 in ((2.42, 3.17, -.3, .315), (3.77, 4.535, -.3, .315), (4.535, 5.15, -.3, 1.48), (4.535, 5.15, 2.12, 3.115), (4.535, 4.625, 1.48, 2.12), (5.055, 5.15, 1.48, 2.12)): t.add(box(x0, x1, .86, .90, z0, z1), top, fine=.17)
nose = lambda a, b: tube([a, b], .02, 12)
for a, b in (((2.42, .88, .315), (3.17, .88, .315)), ((3.77, .88, .315), (4.535, .88, .315)), ((4.535, .88, .315), (4.535, .88, 3.115)), ((4.535, .88, 3.115), (5.15, .88, 3.115)), ((2.42, .88, -.3), (2.42, .88, .315))): t.add(nose(a, b), top)
t.add(box(2.42, 5.15, .90, .955, -.3, -.285), top, .003, 1, fine=.2); t.add(box(5.135, 5.15, .90, .955, -.285, 3.115), top, .003, 1, fine=.2)
# the sink and its tap
s = lambda hx, hz, r, y: level(rect(hx, hz, r), y, (4.84, 1.8))
t.add(loft([s(.236, .336, .05, .900), s(.234, .334, .05, .9045), s(.212, .312, .055, .9055), s(.200, .300, .06, .900), s(.195, .295, .06, .885), s(.186, .286, .065, .77), s(.170, .27, .07, .748), s(.12, .2, .07, .742)], (False, True)), 'steel', sharp=60)
t.add(lathe([(.028, .7425), (.03, .7445), (.022, .7455), (.019, .7435), (0, .7435)], 20, (4.84, 0, 1.8)), 'chrome')
for a in range(4): t.add(moved(box(-.017, .017, .7438, .7452, -.0018, .0018), (4.84, 0, 1.8), (0, a * TAU / 8, 0)), 'ink')
def tap(t, at, turn, reach=.17, h=.22, handles=.085):
    """It looks along +z before it is turned."""
    p = lambda sh, st, **k: t.add(moved(sh, at, (0, turn, 0)), st, **k)
    p(lathe([(.024, 0), (.025, .006), (.019, .014), (.0145, .024), (.0135, .06)], 20), 'chrome')
    p(tube(curve([(0, .05, 0), (0, h * .75, 0), (0, h * .97, reach * .18), (0, h, reach * .5), (0, h * .93, reach * .86), (0, h * .76, reach)], 6), .0105, 12), 'chrome'); p(lathe([(.0125, -.012), (.0135, -.01), (.0135, .006), (.0105, .01)], 14, (0, h * .77, reach)), 'chrome')
    for s in (-1, 1):
        p(lathe([(.022, 0), (.023, .005), (.015, .014), (.011, .03), (.0115, .042), (.016, .046), (.0165, .054), (.012, .058), (0, .059)], 18, (s * handles, 0, 0)), 'chrome')
        for a in range(4): b = a * TAU / 4 + s * .5; p(tube([(s * handles, .05, 0), (s * handles + .034 * math.cos(b), .052, .034 * math.sin(b))], [.0065, .0055], 8), 'chrome'); p(lathe([(0, -.0075), (.0065, -.004), (.0075, 0), (.0065, .004), (0, .0075)], 10, (s * handles + .035 * math.cos(b), .052, .035 * math.sin(b))), 'china')
        p(lathe([(.008, .0585), (.007, .0605), (0, .0605)], 14, (s * handles, 0, 0)), 'red_paint' if s < 0 else 'blue_paint')
tap(t, (5.098, .90, 1.8), -math.pi / 2, .19, .25)
# the cooker: four rings, four knobs, a dark window
X0, X1 = 3.175, 3.765
t.add(box(X0, X1, .06, .885, -.3, .30), 'enamel', .008, 2, fine=.2); t.add(box(X0 - .001, X1 + .001, .888, .905, -.3, .325), 'enamel', .007, 3, fine=.17)
t.add(box(X0 + .02, X1 - .02, .905, .985, -.3, -.275), 'enamel', .006, 2)
for x in (3.32, 3.62):
    for z, r in ((-.135, .068), (.135, .085)):
        t.add(lathe([(r + .022, .905), (r + .022, .908), (r + .012, .910), (r + .004, .9065), (0, .9065)], 28, (x, 0, z)), 'chrome')
        for k in range(4): t.add(lathe([(r - k * r * .23 + .0, .907), (r - k * r * .23 + .002, .913), (r - k * r * .23 - .006, .9165), (r - k * r * .23 - .0135, .913), (r - k * r * .23 - .012, .907)], 28, (x, 0, z)), 'iron')
        for a in range(3): t.add(moved(box(0, r, .907, .9115, -.003, .003), (x, 0, z), (0, a * TAU / 3 + .5, 0)), 'chrome')
t.add(box(X0 + .012, X1 - .012, .775, .872, .298, .312), 'enamel', .005, 2)
for k in range(5):
    x = X0 + .075 + k * .110; t.add(lathe([(0, 0), (.025, 0), (.0255, .004), (.021, .008), (.019, .026), (.016, .029), (0, .03)], 22, (x, .823, .311), 'z'), 'ink_shiny'); t.add(moved(box(-.0017, .0017, .003, .0185, .029, .0315), (x, .823, .311), (0, 0, (0, .9, 0, 0, 0)[k])), 'china')
t.add(box(X0 + .012, X1 - .012, .215, .762, .298, .322), 'enamel', .008, 3)
w = lambda k, z: front(rect(.205 * k + (k - 1) * .02, .125 * k + (k - 1) * .02, .035), z, (3.47, .455))
t.add(loft([w(1.07, .321), w(1.055, .3265), w(1.02, .3265), w(1.0, .3195)], (False, False)), 'chrome', sharp=50); t.add((w(1.01, .3215), [tuple(range(len(w(1, 0))))]), 'dark_glass')
t.add(tube([(X0 + .06, .690, .352), (X1 - .06, .690, .352)], .009, 12), 'chrome')
for x in (X0 + .09, X1 - .09): t.add(tube([(x, .690, .318), (x, .690, .352)], .007, 10), 'chrome')
t.add(box(X0 + .012, X1 - .012, .085, .203, .298, .318), 'enamel', .006, 2); t.add(box(3.39, 3.55, .140, .150, .317, .326), 'chrome', .003, 2); t.add(box(X0 + .02, X1 - .02, 0, .062, -.28, .26), 'ink')
# the kettle, still on
k = (3.62, .9165, .135)
t.add(lathe([(0, 0), (.088, 0), (.098, .006), (.103, .020), (.101, .05), (.090, .088), (.070, .118), (.050, .134), (.048, .139)], 36, k), 'yellow_enamel', sharp=50); t.add(lathe([(.105, .014), (.1065, .02), (.104, .026)], 36, k), 'chrome')
t.add(lathe([(.051, .137), (.052, .142), (.040, .152), (.018, .160), (.008, .163), (.008, .170), (.015, .176), (.016, .184), (.010, .191), (0, .192)], 28, k), 'yellow_enamel'); t.add(lathe([(.0125, .172), (.0165, .177), (.0165, .185), (.010, .192), (0, .193)], 18, k), 'ink_shiny')
t.add(tube(curve([(.080, .045, 0), (.115, .062, 0), (.140, .095, 0), (.165, .128, 0)], 5) @ np.array([[math.cos(.5), 0, -math.sin(.5)], [0, 1, 0], [math.sin(.5), 0, math.cos(.5)]]) + A(*k), np.linspace(.024, .0115, 16), 14), 'yellow_enamel')
hd = curve([(-.078, .105, 0), (-.088, .16, 0), (-.070, .215, 0), (0, .242, 0), (.070, .215, 0), (.088, .16, 0), (.078, .105, 0)], 6) @ np.array([[math.cos(.5), 0, -math.sin(.5)], [0, 1, 0], [math.sin(.5), 0, math.cos(.5)]]) + A(*k)
t.add(tube(hd, .0042, 8), 'chrome'); t.add(tube(hd[12:25], [.007] + [.0105] * 11 + [.007], 12), 'ink_shiny')
# cupboards on the wall
t.add(box(2.9, 4.6, 1.5, 2.15, -.3, .0), 'mint_dim', .004, 1, fine=.2); t.add(box(2.875, 4.625, 2.15, 2.175, -.3, .042), 'mint', .008, 3, fine=.2)
doors([(2.9 + i * .425, 2.9 + (i + 1) * .425, 'lr'[i % 2]) for i in range(4)], 1.505, 2.145, .0, False, up=True)

# ---- the fridge
t = Thing('fridge')
t.add(box(-.34, .34, .05, 1.58, -.34, .235), 'pink_enamel', .055, 5, fine=.17)
for y0, y1 in ((.075, 1.055), (1.068, 1.565)): t.add(box(-.336, .336, y0, y1, .240, .325), 'pink_enamel', .04, 5, fine=.17); t.add(box(-.31, .31, y0 + .02, y1 - .02, .22, .245), 'ink')
for y0, y1 in ((1.13, 1.30), (.83, 1.00)): t.add(tube(curve([(.275, y0, .322), (.275, y0 + .004, .350), (.275, y0 + .03, .366), (.275, (y0 + y1) / 2, .370), (.275, y1 - .03, .366), (.275, y1 - .004, .350), (.275, y1, .322)], 5), .0095, 12, .75), 'chrome'); [t.add(lathe([(.0, 0), (.017, 0), (.018, .004), (.013, .007), (0, .007)], 18, (.275, y, .324), 'z'), 'chrome') for y in (y0, y1)]
t.add(box(-.27, -.10, 1.44, 1.462, .3235, .3315), 'chrome', .004, 2); t.add(box(-.32, .32, .02, .07, -.30, .27), 'ink')
for x in (-.28, .28): t.add(lathe([(.02, 0), (.022, .01), (.012, .02), (.012, .055)], 14, (x, 0, .22)), 'chrome')
# a drawing nobody took down: a hill, a house. No one in it
t.add(sheet(lambda u, v: (-.215 + .165 * u, .70 + .215 * v, .3262 + .010 * (1 - v) ** 3 * u), 5, 5, .001), 'paper'); q = lambda x, y, z=.0032: (-.215 + x, .70 + y, .3262 + z)
t.add(([q(.012 + .141 * i / 10, .045) for i in range(11)] + [q(.012 + .141 * i / 10, .06 + .045 * math.sin(math.pi * i / 10)) for i in range(11)], [(i, i + 1, i + 12, i + 11) for i in range(10)]), 'crayon_green')
t.add(([q(.066, .098, .0036), q(.100, .098, .0036), q(.100, .128, .0036), q(.066, .128, .0036)], [(0, 1, 2, 3)]), 'crayon_red'); t.add(([q(.060, .128, .0036), q(.106, .128, .0036), q(.083, .150, .0036)], [(0, 1, 2)]), 'crayon_blue')
t.add(lathe([(0, 0), (.011, 0), (.012, .003), (.009, .006), (0, .006)], 16, (-.133, .902, .3265), 'z'), 'red_paint')

# ---- the table. Laid for one, and sometimes for two
t = Thing('table')
t.add(loft([level(rect(.62 * 1, .48, .05), y) for y in (.708, .740)]), 'table_top', sharp=30, fine=.15); t.add(loft([level(rect(.62 + d, .48 + d, .05 + d), y) for d, y in ((0, .704), (.0045, .708), (.006, .716), (.004, .722), (.006, .728), (.0045, .737), (0, .7405))], (False, False)), 'chrome', sharp=70)
t.add(box(-.55, .55, .63, .706, -.41, .41), 'enamel', .006, 2, fine=.22)
for a in (-1, 1):
    for b in (-1, 1): t.add(tube([(a * .535, .70, b * .395), (a * .555, .02, b * .415)], [.021, .016], 16), 'chrome'); t.add(lathe([(.018, 0), (.0205, .004), (.0195, .028), (.016, .03)], 16, (a * .5555, 0, b * .4155)), 'ink')

CLOTH = .0015
def cutlery(kind):
    """Flat on the table, 19 cm, its business end towards -z."""
    out = []
    def body(rows, n=14): return loft([[(w * math.cos(a), y + h * math.sin(a), z) for a in np.arange(n) / n * TAU] for z, w, h, y in rows])
    grip = [(.097, .0035, .0010, .0035), (.095, .0085, .0014, .0036), (.088, .0108, .0016, .0037), (.070, .0098, .0017, .0042), (.045, .0072, .0018, .0055), (.020, .0048, .0019, .0075), (.000, .0036, .0020, .0090), (-.012, .0036, .0020, .0088)]
    if kind == 'fork':
        out.append(body(grip + [(-.020, .0055, .0018, .0080), (-.027, .0095, .0014, .0068), (-.034, .0120, .0011, .0056), (-.044, .0125, .0010, .0042), (-.050, .0126, .0010, .0036)]))
        for k in range(4):
            x = -.0108 + k * .0072; r = [.00185, .00185, .0018, .0017, .0013, .0006]
            out.append(tube([(x, .0036, -.047), (x, .0028, -.058), (x, .0028, -.070), (x, .0040, -.082), (x, .0060, -.0915), (x, .0074, -.0960)], r, 8, .6))
    if kind == 'spoon':
        out.append(body(grip + [(-.020, .0046, .0016, .0080)]))
        def bowl(u, v): a = u * TAU; w = .0200 * (1 - .12 * -math.sin(a)); z = -.054 - .036 * v * -math.sin(a); return (w * v * math.cos(a), .0022 + .0080 * v ** 2.2 + .0012 * (z + .054) / -.036, z)
        out.append(sheet(bowl, 28, 7, .0011))
    if kind == 'knife':
        out.append(body([(.097, .003, .0010, .0036), (.094, .0080, .0022, .0038), (.080, .0092, .0028, .0040), (.050, .0085, .0030, .0040), (.020, .0072, .0030, .0040), (.008, .0068, .0028, .0040), (.004, .0050, .0024, .0040)]))
        n = 22; up, lo = [], []
        for i in range(n + 1): z = .005 - .101 * i / n; q = i / n; up.append((-.0062 + .0045 * smooth(.72, 1, q), z)); lo.append((.0068 + .0022 * math.sin(math.pi * min(1, q * 1.15)) - .0118 * smooth(.80, 1, q) ** 1.6, z))
        P = [(a[0], .0050, a[1]) for a in up] + [(b[0], .0040, b[1]) for b in lo] + [(a[0], .0032, a[1]) for a in up] + [(b[0], .0038, b[1]) for b in lo]; m = n + 1; F = []
        for i in range(n): F += [(i, i + 1, m + i + 1, m + i), (2 * m + i, 3 * m + i, 3 * m + i + 1, 2 * m + i + 1), (i, 2 * m + i, 2 * m + i + 1, i + 1), (m + i, m + i + 1, 3 * m + i + 1, 3 * m + i)]
        out.append((P, F + [(0, m, 3 * m, 2 * m), (n, 2 * m + n, 3 * m + n, m + n)]))
    return out

t = Thing('setting')     # someone sits at +z and looks at -z
t.add(lathe([(0, .0035), (.060, .0035), (.062, 0), (.068, 0), (.070, .004), (.088, .008), (.122, .0165), (.1255, .019), (.1245, .0205), (.118, .0195), (.090, .0115), (.080, .0075), (.070, .0066), (0, .0066)], 48), 'china', sharp=50); t.add(lathe([(.1130, .0190), (.1155, .0197), (.1190, .0204)], 48), 'china_line'); t.add(lathe([(.0835, .0091), (.0855, .0101), (.0870, .0108)], 48), 'china_line')
t.add(moved(sheet(lambda u, v: (-.215 + .1 * u, .0015 + .0012 * math.sin(u * 9) * (1 - v), -.105 + .21 * v), 8, 6, .0012), (0, .0012, 0)), 'napkin')
for kind, x, a in (('fork', -.166, .02), ('knife', .158, -.02), ('spoon', .192, .03)):
    for sh in cutlery(kind): t.add(moved(sh, (x, .0032 if kind == 'fork' else .0004, .005), (0, a, 0)), 'chrome', sharp=60 if kind != 'knife' else 35)
c = (.185, 0, -.165)
t.add(lathe([(0, .004), (.024, .004), (.025, 0), (.029, 0), (.030, .004), (.037, .014), (.0405, .032), (.041, .080), (.0425, .088), (.0415, .0895), (.0395, .088), (.0380, .080), (.0375, .034), (.031, .014), (0, .011)], 40, c), 'red_enamel', sharp=55)
t.add(tube(curve([(.039, .072, 0), (.056, .076, 0), (.069, .066, 0), (.071, .046, 0), (.060, .028, 0), (.038, .024, 0)], 6) @ np.array([[math.cos(.6), 0, math.sin(.6)], [0, 1, 0], [-math.sin(.6), 0, math.cos(.6)]]) + A(*c), .0046, 10, 1.4), 'red_enamel')

# ---- a chair, looking at +z
def chair(name, stuff):
    t = Thing(name)
    seat = lambda hx, hz, y: level(egg(hx, hz, 4.6, 48), y); P, F = loft([seat(.200, .190, .438), seat(.212, .202, .444), seat(.215, .205, .455), seat(.212, .202, .467), seat(.200, .190, .4725), seat(.13, .12, .4725), seat(.04, .035, .4725)]); P = np.array(P); up = P[:, 1] > .47
    P[:, 1] -= up * .011 * np.exp(-((P[:, 0] / .13) ** 2 + ((P[:, 2] + .01) / .13) ** 2)); t.add((P, F), stuff, sharp=60)
    for a in (-1, 1):
        t.add(tube(curve([(a * .165, .445, .152), (a * .178, .22, .166), (a * .190, 0, .180)], 4), np.linspace(.0195, .0125, 9), 14), stuff)
        t.add(tube(curve([(a * .186, 0, -.215), (a * .176, .22, -.180), (a * .168, .45, -.172), (a * .172, .70, -.196), (a * .180, .955, -.236)], 6), np.r_[np.linspace(.0125, .0190, 12), np.linspace(.0188, .0125, 13)], 14), stuff)
        t.add(tube([(a * .181, .165, .168), (a * .179, .165, -.187)], [.0085, .0085], 10), stuff)
    t.add(tube([(-.180, .20, -.010), (.180, .20, -.010)], .0085, 10), stuff); t.add(tube([(-.172, .30, .160), (.172, .30, .160)], .0085, 10), stuff)
    for y, h, z in ((.865, .062, -.222), (.715, .026, -.198)): 
        f = lambda u, v, y=y, h=h, z=z: (-.176 + .352 * u, y - h + 2 * h * v - (.012 * (2 * u - 1) ** 2 if v > .5 else 0), z + .012 - .034 * math.sin(math.pi * u) - .012 * v); t.add(sheet(f, 16, 3, .0165), stuff, .005, 2, sharp=50)
    return t
chair('chair', 'wood'); chair('chair_blue', 'blue_wood')

# ---- the lamp over it. Its cord goes up to the ceiling
t = Thing('pendant')      # y from the floor
t.add(tube([(0, 1.96, 0), (0, 2.6, 0)], .0035, 6), 'ink'); t.add(lathe([(0, 2.555), (.03, 2.56), (.05, 2.585), (.052, 2.6)], 24), 'enamel')
t.add(lathe([(.0045, 2.01), (.017, 2.0), (.021, 1.985), (.021, 1.955), (.05, 1.945), (.105, 1.925), (.165, 1.880), (.210, 1.820), (.238, 1.750), (.243, 1.735), (.2465, 1.730), (.247, 1.725)], 44), 'red_enamel', sharp=50, fine=.2); t.add(lathe([(.247, 1.725), (.2435, 1.722), (.240, 1.728)], 44), 'chrome')
t.add(lathe([(.240, 1.728), (.234, 1.750), (.206, 1.816), (.162, 1.874), (.103, 1.918), (.02, 1.940)], 44), 'lit_white'); t.add(lathe([(.017, 1.93), (.018, 1.88), (.03, 1.86), (.045, 1.825), (.049, 1.79), (.040, 1.755), (.020, 1.738), (0, 1.735)], 24), 'bulb'); t.add(lathe([(.020, 1.945), (.021, 1.88), (.017, 1.875)], 20), 'ink_shiny')
