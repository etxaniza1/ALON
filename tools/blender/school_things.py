"""What stands in a school, and in the hall that turns into one. Each at the origin, looking along +z."""
import math
from kit import *
from school_walls import mould, screw, quad, pin

PI = math.pi
rnd = lambda n: abs(math.sin(n * 127.1 + 11.7) * 43758.5453) % 1


def board(hx, hz, r, th, f, nu=6, rows=(0, .25, .5, .75, 1)):
    """A bent board: a rounded rectangle whose height, or whatever else, is f(x, z)."""
    zs = [-hz + r * (1 - math.cos(k * PI / 6)) for k in range(4)]; zs = zs + [-hz + r + (2 * hz - 2 * r) * k for k in rows[1:-1]] + [-z for z in zs[::-1]]
    half = lambda z: hx - r + math.sqrt(max(0, r * r - max(0, abs(z) - hz + r) ** 2))
    def at(u, v): z = zs[int(round(v * (len(zs) - 1)))]; x = (u * 2 - 1) * half(z); return f(x, z)
    return sheet(at, nu, len(zs) - 1, th)


def foot(t, x, z, r=.0155): t.add(lathe([(r * .92, 0), (r, .004), (r, .026), (r * .85, .030)], 8, (x, 0, z)), 'rubber', sharp=45, one='out')


# ---------------------------------------------------------------- a chair: bent tube, and two bent boards. Hands carry it by the sides of its back: BURDEN in src/tools/catalogue.ts
t = Thing('chair')
for s in (-1, 1):
    t.add(tube(curve([(s * .200, .012, .210), (s * .186, .300, .190), (s * .172, .425, .176), (s * .168, .440, .140), (s * .168, .438, -.080), (s * .169, .450, -.150), (s * .171, .500, -.180), (s * .172, .855, -.2405)], 3), .0112, 7, up=(1, 0, 0)), 'leg_blue', sharp=70)
    t.add(tube([(s * .168, .432, -.060), (s * .184, .240, -.140), (s * .200, .012, -.220)], .0112, 7, up=(1, 0, 0)), 'leg_blue', sharp=70)
    foot(t, s * .200, .210); foot(t, s * .200, -.220)
t.add(tube([(-.168, .434, .110), (.168, .434, .110)], .009, 6), 'leg_blue')
t.add(board(.195, .188, .045, .012, lambda x, z: (x, .4625 - .010 * (1 - (x / .195) ** 2) * (1 - max(0, z / .19) ** 2) - .030 * max(0, (z - .10) / .088) ** 2 + .006 * max(0, (-z - .12) / .068) ** 2, z + .015), 6, (0, .2, .45, .7, .85, 1)), 'ply', sharp=60)
c, s_ = math.cos(-.17), math.sin(-.17)
def back(x, z): d = -.012 * (1 - (x / .19) ** 2) + .007; return x, .755 + z * c - d * s_, -.205 + z * s_ + d * c
t.add(board(.19, .100, .040, .013, back, 6, (0, .5, 1)), 'ply', sharp=60)
for x in (-.168, .168):
    for y in (.715, .795): z = -.205 + (y - .755) * s_ / c; t.add(moved(lathe([(.0075, 0), (.0055, .0030), (0, .0040)], 7, (0, 0, 0), 'z'), (x, y, z + .0045), (.17, 0, 0)), 'brushed', one=(0, 0, 1))

# one person's desk. They sit on its -z side
t = Thing('desk')
L = lambda k, y: level(rect(.33 - k, .24 - k, .030 - k, 4), y); t.add(loft([L(.003, .7345), L(0, .7375), L(0, .7535), L(.003, .7570)]), 'desk_top', sharp=35)
t.add(loft([L(-.0012, .7380), L(-.0012, .7530)], (False, False)), 'ply_edge', one='out')
tray = [(-.200, .640), (-.200, .652), (-.194, .652), (-.194, .628), (.176, .628), (.176, .734), (.182, .734), (.182, .620), (-.200, .620)]
t.add(loft([[(x, y, z) for z, y in tray] for x in (-.288, .288)]), 'tray_tin', sharp=25, fine=.25)
for s in (-1, 1):
    t.add(box(s * .288 - .003, s * .288 + .003, .620, .734, -.150, .182), 'tray_tin')
    t.add(tube(curve([(s * .302, .012, .205), (s * .293, .600, .184), (s * .291, .700, .176), (s * .291, .724, .150), (s * .291, .724, -.150), (s * .291, .700, -.176), (s * .293, .600, -.184), (s * .302, .012, -.205)], 2), .0122, 7, up=(1, 0, 0)), 'leg_blue', sharp=70)
    t.add(tube([(s * .2995, .130, .200), (s * .2995, .130, -.200)], .0085, 6), 'leg_blue'); foot(t, s * .302, .205); foot(t, s * .302, -.205)
    t.add(tube(curve([(s * .306, .690, -.055), (s * .322, .684, -.055), (s * .334, .670, -.055), (s * .338, .684, -.055)], 2), .0038, 6), 'brushed')
t.add(tube([(-.2995, .130, .150), (.2995, .130, .150)], .0085, 6), 'leg_blue')

# a sheet and a pencil, left as they were
t = Thing('paper')
t.add(sheet(lambda u, v: (u * .150 - .075, .7576 + .0009 * math.sin(u * 3) + .013 * max(0, u + v - 1.55) ** 1.4 * 2.2, .105 - v * .210), 5, 6), 'paper_sheet', sharp=80, one=(0, 1, 0))
p = Thing('_'); hexa = lambda r, z: [(r * math.cos((i + .5) * TAU / 6), .0042 + r * math.sin((i + .5) * TAU / 6), z) for i in range(6)]
p.add(loft([hexa(.0042, -.062), hexa(.0042, .068)]), 'pin_yellow'); p.add(loft([hexa(.0041, -.0619), hexa(.0014, -.0800)]), 'ply'); p.add(loft([hexa(.0014, -.0799), hexa(.0003, -.0850)]), 'ink'); p.add(tube([(0, .0042, .068), (0, .0042, .077)], .0043, 8), 'brass'); p.add(tube([(0, .0042, .077), (0, .0042, .085)], .0040, 8), 'rubber_pink')
t.put(p, (.13, .757, -.03), .5)

# ---------------------------------------------------------------- a bench
def bench():
    t = Thing('bench')
    for z in (-.105, 0, .105): c = rect(.0125, .046, .008, 2); t.add(loft([[(x, .4325 + a, z + b) for a, b in c] for x in (-1.08, 1.08)]), 'school_wood', sharp=40, fine=.4)
    for x in (-.9, 0, .9):
        t.add(tube(curve([(x, .012, .140), (x, .360, .128), (x, .404, .110), (x, .408, .060), (x, .408, -.060), (x, .404, -.110), (x, .360, -.128), (x, .012, -.140)], 2), .0140, 8, up=(1, 0, 0)), 'leg_blue', sharp=70); foot(t, x, .140, .018); foot(t, x, -.140, .018)
        for z in (-.105, 0, .105): t.add(lathe([(.0075, .4445), (.0060, .4470), (0, .4478)], 8, (x, 0, z)), 'brushed', one=(0, 1, 0))
    for z in (-.1335,): t.add(tube([(-.9, .16, z), (.9, .16, z)], .0095, 7), 'leg_blue', fine=.4)
bench()

# ---------------------------------------------------------------- bags, and what is under the benches
def satchel(name, st):
    t = Thing(name); body = lambda k, y, d=0: level(rect(.168 - k, .047 - k * .6, .022, 4), y, (0, -.003))
    t.add(loft([body(.012, 0), body(.003, .004), body(0, .014), body(-.003, .090), body(0, .180), body(.004, .235), body(.016, .247), body(.040, .250)]), st, sharp=60)
    def flap(u, v):
        x = (u * 2 - 1) * (.172 - .010 * max(0, v - .85) / .15); l = v * .300; bulge = .004 * math.cos((u * 2 - 1) * PI / 2)
        if l < .070: return x, .2535 + bulge * .5 - .004 * (abs(u * 2 - 1) ** 6), -.045 + l
        a = min(1, (l - .070) / .045); q = a * PI / 2; r = .028
        if l < .115: return x, .2535 - r * (1 - math.cos(q)) + bulge * .5 * (1 - a), .025 + r * math.sin(q) + bulge * a
        return x, .2255 - (l - .115), .053 + bulge * (1 - (l - .115) / .3)
    t.add(sheet(flap, 8, 20, .0035), st, sharp=50)
    for x in (-.092, .092):
        t.add(sheet(lambda u, v, x=x: (x + (u - .5) * .022, .2360 - v * .205, .0545 + .0055 * math.sin(min(1, v * 6) * PI / 2)), 1, 8, .0025), 'strap', sharp=50)
        mould(t, .0085, .0085, [(.0050, .0600), (.0050, .0628), (0, .0628), (0, .0600)], 'brass', (x, .088)); t.add(box(x - .001, x + .001, .080, .098, .0605, .0632), 'brass'); t.add(box(x - .0135, x + .0135, .062, .069, .0590, .0635), 'strap', .001, 1)
        for y in (.044, .054): t.add(lathe([(.0014, .0612), (0, .0616)], 6, (x, y, 0), 'z'), 'ink')
    t.add(tube(curve([(-.058, .250, -.010), (-.056, .278, -.010), (-.036, .293, -.010), (.036, .293, -.010), (.056, .278, -.010), (.058, .250, -.010)], 4), .0068, 8, .8), 'strap', sharp=70)
    for x in (-.058, .058): t.add(box(x - .012, x + .012, .2525, .2575, -.020, 0), 'brass', .0015, 1)
    for s in (-1, 1): t.add(loft([[(s * .1700, y, z) for y, z in ((.020, -.028), (.020, .022), (.125, .022), (.125, -.028))], [(s * .1790, y, z) for y, z in ((.026, -.022), (.026, .016), (.118, .016), (.118, -.022))]]), st, .003, 2)
for n, st in (('satchel_red', 'leather_red'), ('satchel_blue', 'leather_blue'), ('satchel_olive', 'leather_olive')): satchel(n, st)

def shoe(st):
    """Indoors one wears these. The toe looks along +z."""
    t = Thing('_shoe'); n = 22
    def out(k):
        P = []
        for i in range(n):
            a = i / n * TAU; z = .115 * math.sin(a); w = (.0365 if z > 0 else .0315) - .0035 * math.cos(z * 30); P.append(((w + k) * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) + .003 * math.sin(a) * (z > 0), z + math.copysign(k, z) * abs(math.sin(a)) + .004))
        return np.array(P)
    lay = lambda q, y: [(x, y, z) for x, z in q][::-1]
    t.add(loft([lay(out(-.003), 0), lay(out(.002), .003), lay(out(.002), .013), lay(out(-.001), .017)]), 'shoe_sole', sharp=45)
    base, rim = out(-.001), []
    for i in range(n): a = i / n * TAU; rim.append((.0225 * math.cos(a), -.040 + .058 * math.sin(a)))
    rim = np.array(rim); top = .047 + .016 * np.clip(-(rim[:, 1] + .03) / .07, 0, 1) + .006 * np.clip((rim[:, 1] + .0) / .02, 0, 1); rows = []
    for k in range(6): q = k / 5 * PI / 2; m = 1 - math.cos(q); xz = base * (1 - m) + rim * m; y = .015 + (top - .015) * math.sin(q); rows.append([(xz[i, 0], y[i], xz[i, 1]) for i in range(n)][::-1])
    rows.append([(rim[i, 0] * .93, top[i] - .003, rim[i, 1] * .97 - .001) for i in range(n)][::-1]); t.add(loft(rows, (False, False)), st, sharp=75, one=(0, 1, 0))
    t.add(loft([rows[-1], [(rim[i, 0] * 1.15, .020, rim[i, 1] * 1.05) for i in range(n)][::-1]], (False, True)), 'insole', sharp=70, one=(0, 1, 0))
    t.add(tube([rows[5][i] for i in range(n)], .0022, 5, cap='loop'), 'shoe_sole')
    t.add(sheet(lambda u, v: ((u * 2 - 1) * .0335, .0195 + .0415 * math.sin((u * .86 + .07) * PI), -.018 + .020 * v), 10, 2, .0022), 'shoe_sole', sharp=60)
    return t
for n, st in (('red', 'shoe_red'), ('blue', 'shoe_blue'), ('grey', 'shoe_grey')):
    a = shoe(st); t = Thing('shoes_' + n); t.put(a, (-.058, 0, 0), .05); t.put(a, (.060, 0, .010), -.07)

t = Thing('bin')
t.add(lathe([(0, .006), (.112, .006), (.118, 0), (.122, .004), (.126, .060), (.129, .064), (.129, .072), (.1275, .076), (.142, .270), (.145, .274), (.145, .282), (.143, .286), (.149, .350), (.155, .354), (.158, .361), (.155, .368), (.149, .368), (.146, .360), (.119, .022), (0, .020)], 28), 'bin_green', sharp=40)
def ball(at, r, seed):
    P, F = lathe([(0, -1), (.38, -.92), (.72, -.69), (.95, -.3), (1, .1), (.85, .52), (.52, .85), (0, 1)], 11); P = np.array(P); k = np.array([.72 + .42 * rnd(seed + i * 3.1) for i in range(len(P))]); return P * (k * r)[:, None] + np.array(at), F
t.add(ball((.035, .062, .02), .046, 3), 'paper_sheet', sharp=12); t.add(ball((-.052, .058, -.03), .040, 9), 'paper_sheet', sharp=12)

# ---------------------------------------------------------------- the front of a classroom
t = Thing('blackboard')
t.add(panel(1.8, .6, .018, (0, 1.5), .2), 'slate_board', one=(0, 0, 1)); mould(t, 1.8, .6, [(.050, 0), (.050, .028), (.043, .036), (.014, .036), (.006, .030), (0, .027), (0, .012)], 'school_wood', (0, 1.5), fine=.3)
for x in (-.6, .6): t.add(box(x - .0012, x + .0012, .9, 2.1, .0175, .0184), 'ink', fine=.4)
t.add(loft([[(x, y, z) for y, z in ((.832, 0), (.832, .092), (.836, .096), (.856, .096), (.858, .092), (.858, .086), (.846, .080), (.846, 0))] for x in (-1.8, 1.8)]), 'school_wood', sharp=25, fine=.3)
for x in (-1.79, 1.79): t.add(box(x - .012, x + .012, .826, .866, 0, .100), 'brushed', .003, 2)
for x, l, a, st in ((-1.2, .055, .1, 'chalk'), (-1.1, .030, -.3, 'chalk'), (.4, .065, .04, 'chalk'), (.52, .042, .5, 'pin_yellow')): t.add(moved(lathe([(.0050, 0), (.0056, .001), (.0052, l - .002), (.0036, l)], 9, (0, 0, 0), 'x'), (x, .8516, .050), (0, a, 0)), st, sharp=50); t.add(moved(lathe([(0, 0), (.0050, 0)], 9, (0, 0, 0), 'x'), (x, .8516, .050), (0, a, 0)), st)
t.add(box(.90, 1.05, .846, .866, .022, .076), 'felt', .003, 1); t.add(loft([[(x, y, z) for y, z in ((.865, .020), (.865, .078), (.878, .078), (.892, .062), (.892, .036), (.878, .020))] for x in (.895, 1.055)]), 'school_wood', .003, 1, sharp=40)

t = Thing('teacher_desk'); W = 'school_wood'
L = lambda k, y: level(rect(.75 - k, .36 - k, .020, 3), y); t.add(loft([L(.004, .738), L(0, .742), L(0, .764), L(.005, .770)]), W, sharp=35, fine=.3)
t.add(box(-.70, .70, .180, .738, -.325, -.305), W, .002, 1, fine=.3)
for x0, x1 in ((-.70, -.672), (.672, .70), (.315, .343)): t.add(box(x0, x1, .070 if x0 > 0 else .012, .738, -.32, .32), W, .003, 1, fine=.3)
t.add(box(.32, .70, .070, .095, -.31, .31), W, fine=.3); t.add(box(.335, .685, 0, .072, -.29, .285), 'ebony', .002, 1); t.add(box(-.70, -.672, 0, .02, -.31, .31), 'ebony')
t.add(box(-.672, .315, .650, .738, .285, .303), W, .002, 1, fine=.3); t.add(box(.340, .675, .095, .738, .285, .292), 'ink', fine=.3)
for y0, y1 in ((.100, .300), (.308, .508), (.516, .732)):
    m = (y0 + y1) / 2; hy = (y1 - y0) / 2; q = lambda k, z: quad(.163 - k, hy - k, z, (.5075, m)); t.add(loft([q(0, .288), q(0, .316), q(.004, .320), q(.018, .320), q(.022, .316)]), W, sharp=25, fine=.25)
    t.add(moved(tube(curve([(-.055, 0, 0), (-.055, 0, .016), (-.044, 0, .026), (.044, 0, .026), (.055, 0, .016), (.055, 0, 0)], 3), .0050, 8), (.5075, m, .315)), 'brushed', sharp=70)
    for s in (-1, 1): t.add(lathe([(.010, .3155), (.010, .3185), (.006, .3205)], 12, (.5075 + s * .055, m, 0), 'z'), 'brushed', one=(0, 0, 1))
t.add(lathe([(.0095, .316), (.0095, .3185), (.0080, .3200), (0, .3200)], 14, (.5075, .705, 0), 'z'), 'brass', sharp=50, one=(0, 0, 1)); t.add(box(.5067, .5083, .700, .709, .3195, .3204), 'ink')

# a long, thin book, open. Its lines have been filled in as far as half way down
t = Thing('register')
C = lambda k, y: level(rect(.236 - k, .170 - k, .010, 3), y); t.add(loft([C(.002, .7702), C(0, .7710), C(0, .7738), C(.002, .7746)]), 'register_cover', sharp=40)
for s in (-1, 1):
    h = lambda u: .0062 + .0105 * math.sin(min(1, u * 2.4) * PI / 2) * (1 - .55 * max(0, u - .35) / .65)
    top = lambda u, v, s=s: (s * (.0015 + u * .2205), .7746 + h(u), (.160 - v * .320))
    t.add(sheet(top, 8, 4), 'register_page', sharp=80, one=(0, 1, 0))
    edge = [(s * (.0015 + u * .2205), h(u)) for u in np.linspace(0, 1, 9)]
    for z in (-.160, .160): t.add(loft([[(x, .7746, z) for x, _ in edge], [(x, .7746 + y, z) for x, y in edge]], (False, False), False), 'pages', one=(0, 0, 1 if z > 0 else -1))
    t.add(loft([[(s * .222, .7746, z) for z in (-.16, .16)], [(s * .222, .7746 + h(1), z) for z in (-.16, .16)]], (False, False), False), 'pages', one=(s, 0, 0))
t.add(sheet(lambda u, v: (.012 + .004 * u + .010 * math.sin(v * 5) * v, .7895 - .0125 * max(0, v - .80) / .2 + .0006 * u, .150 - v * .372), 1, 12), 'pin_red', sharp=80)

def shelves(name, seed):
    t = Thing(name); W = 'school_wood'
    for s in (-1, 1): t.add(box(min(s * .572, s * .600), max(s * .572, s * .600), 0, 1.5, 0, .30), W, .003, 1, fine=.35)
    t.add(box(-.575, .575, .03, 1.48, .004, .012), 'case_back', fine=.3)
    for i in range(4): t.add(box(-.574, .574, .06 + i * .46, .085 + i * .46, .010, .292), W, .002, 1, fine=.3)
    t.add(box(-.572, .572, 0, .062, .240, .258), W, fine=.3); t.add(box(-.612, .612, 1.488, 1.512, -.0, .312), W, .005, 2, fine=.3)
    for i in range(3):
        x, k, y = -.560, 0, .0850 + i * .46
        while x < .50:
            r, r2, r3 = rnd(seed * 31 + i * 97 + k), rnd(seed * 17 + i * 53 + k * 7 + 5), rnd(seed * 7 + i * 11 + k * 3 + 9); k += 1
            if r < .10: x += .05 + .12 * r2; continue
            w, h, d = .020 + .034 * r2, .215 + .115 * r3, .150 + .050 * r; st = f'book_{1 + int(r * 50) % 6}'; b = Thing('_'); z1 = d
            spine = [(-w / 2, z1 - .012), (-w * .42, z1 - .003), (-w * .2, z1), (w * .2, z1), (w * .42, z1 - .003), (w / 2, z1 - .012)]
            if r3 > .93 and w > .03:
                # lying down, a few on top of each other
                for q in range(3): g = .175 + .02 * rnd(q + k); b.add(box(0, g, q * .034, q * .034 + .031, .05, .05 + .20), f'book_{1 + int(rnd(k + q * 5) * 6) % 6}', .003, 1)
                t.put(b, (x, y, 0)); x += .20; continue
            b.add(loft([[(a, yy, zz) for a, zz in spine] + [(w / 2, yy, .0), (-w / 2, yy, .0)] for yy in (0, h)]), st, sharp=40); b.add(box(-w / 2 + .002, w / 2 - .002, h - .001, h + .0004, .002, z1 - .010), 'pages')
            for e in ((.16, .80) if r2 < .5 else (.72, .78, .86)): b.add(loft([[(a * 1.03, yy, zz + .0006) for a, zz in spine] for yy in (h * e, h * e + .0035)], (False, False), False), 'gilt', one=(0, 0, 1))
            if r2 > .55: b.add(box(-w * .20, w * .20, h * .52, h * .62, z1 - .001, z1 + .0008), 'card')
            lean = -.16 if r > .90 and x < .40 else 0
            if lean: b.parts = [(p @ np.array([[math.cos(lean), math.sin(lean), 0], [-math.sin(lean), math.cos(lean), 0], [0, 0, 1]]), n @ np.array([[math.cos(lean), math.sin(lean), 0], [-math.sin(lean), math.cos(lean), 0], [0, 0, 1]]), f, m) for p, n, f, m in b.parts]
            t.put(b, (x + w / 2 + (.008 if lean else 0), y + (w * .08 if lean else 0), .045 + .015 * r2)); x += w + .0015 + (h * .165 if lean else 0)
for n in (1, 2, 4, 5): shelves(f'shelves_{n}', n)

# ---------------------------------------------------------------- an old telephone, off its hook
t = Thing('telephone'); K = 'bakelite'
def shell(k, y, w, z0, z1, r): return level(rect(w - k, (z1 - z0) / 2 - k, r, 7), y, (0, (z0 + z1) / 2))
t.add(loft([shell(.004, 0, .104, -.082, .094, .022), shell(0, .003, .104, -.082, .094, .022), shell(0, .010, .104, -.082, .094, .022), shell(.003, .014, .102, -.080, .090, .022), shell(0, .030, .096, -.078, .080, .024), shell(0, .052, .086, -.074, .060, .026), shell(0, .074, .074, -.068, .036, .026), shell(0, .090, .064, -.062, .014, .024), shell(.003, .097, .060, -.058, .006, .022), shell(.012, .100, .058, -.056, .002, .018)]), K, sharp=60)
# its cradle: two pairs of horns and the button that is up
for s in (-1, 1):
    t.add(loft([level(rect(.013, .030, .008, 4), .094, (s * .046, -.028)), level(rect(.011, .028, .008, 4), .106, (s * .047, -.028)), level(rect(.010, .029, .008, 4), .110, (s * .048, -.028))]), K, sharp=60)
    for z in (-.050, -.006): t.add(tube(curve([(s * .048, .104, z), (s * .050, .118, z * 1.05 - .001), (s * .053, .130, z * 1.18 - .001)], 3), [.0082, .0080, .0075, .0070, .0064, .0056, .0046], 9), K, sharp=70)
    t.add(lathe([(.0052, .108), (.0052, .121), (.0040, .1225), (0, .123)], 12, (s * .047, 0, -.028)), 'chrome', sharp=50, one='out')
# the dial, on the slope in front
D = Thing('_'); D.add(lathe([(.0500, -.004), (.0500, .003), (.0470, .006), (.0452, .0062)], 40, (0, 0, 0), 'z'), 'chrome', sharp=45, one='out'); D.add(lathe([(.0462, .0050), (0, .0050)], 36, (0, 0, 0), 'z'), 'dial_paper', one=(0, 0, 1))
D.add(lathe([(.0455, .0078), (.0455, .0092), (.0440, .0098), (.0432, .0098)], 40, (0, 0, 0), 'z'), 'ink_shiny', sharp=45, one='out')
hole = .0066; R0 = .0335
for i in range(10):
    a = math.radians(58 + i * 27.5); c = (R0 * math.cos(a), R0 * math.sin(a)); D.add(lathe([(hole + .0016, .0100), (hole + .0008, .0106), (hole, .0100), (hole, .0072)], 14, (c[0], c[1], 0), 'z'), 'chrome', one=(0, 0, 1)); D.add(lathe([(.0022, .0052), (0, .0052)], 6, (c[0], c[1], 0), 'z'), 'ink', one=(0, 0, 1))
D.add(lathe([(.0234, .0078), (.0234, .0098), (.0220, .0104), (.0150, .0104)], 32, (0, 0, 0), 'z'), 'ink_shiny', sharp=45, one='out')
# spokes of the wheel between the holes
for i in range(11):
    a = math.radians(58 - 13.75 + i * 27.5); u = np.array([math.cos(a), math.sin(a)]); n = np.array([-u[1], u[0]]); w0, w1 = .0024, .0062; q = [u * .0225 - n * w0, u * .0225 + n * w0, u * .0440 + n * w1, u * .0440 - n * w1]
    D.add(loft([[(x, y, .0080) for x, y in q], [(x, y, .0097) for x, y in q]]), 'ink_shiny', .0004, 1)
q = [np.array([r * math.cos(b), r * math.sin(b)]) for r, bs in ((.0225, np.linspace(math.radians(-34), math.radians(44), 7)), (.0440, np.linspace(math.radians(44), math.radians(-34), 7))) for b in bs]; D.add(loft([[(x, y, .0080) for x, y in q], [(x, y, .0097) for x, y in q]]), 'ink_shiny')
D.add(lathe([(.0152, .0100), (.0152, .0112), (.0135, .0118), (.0128, .0114), (0, .0114)], 28, (0, 0, 0), 'z'), 'chrome', sharp=45, one='out'); D.add(lathe([(.0126, .0116), (0, .0116)], 24, (0, 0, 0), 'z'), 'card', one=(0, 0, 1))
D.add(moved(box(.0330, .0520, -.0022, .0022, .0060, .0135), (0, 0, 0), (0, 0, -.62)), 'chrome', .001, 1)
tilt = -1.02; c, s = math.cos(tilt), math.sin(tilt); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); at = np.array([0, .0540, .0560])
for p, n, f, m in D.parts: t.parts.append((p @ R.T + at, n @ R.T, f, m))
for x in (-.08, .08):
    for z in (-.062, .072): t.add(lathe([(.009, -.001), (.009, .003)], 10, (x, 0, z)), 'rubber')
# the receiver, lying beside it, and the cord between them
H = Thing('_'); bow = curve([(-.092, .040, 0), (-.070, .050, 0), (-.035, .0535, 0), (0, .0545, 0), (.035, .0535, 0), (.070, .050, 0), (.092, .040, 0)], 4); m = len(bow); k = np.abs(np.linspace(-1, 1, m))
H.add(tube(bow, .0112 + .0050 * k ** 3, 14, .82, up=(0, 1, 0)), K, sharp=70)
for s in (-1, 1):
    tip = lambda sh: moved(sh, (s * .096, .034, 0), (0, 0, -s * .30)); H.add(tip(lathe([(0, .016), (.0140, .0150), (.0215, .0100), (.0262, .0020), (.0275, -.0060), (.0280, -.0200), (.0262, -.0240), (.0235, -.0250)][::-1], 28)), K, sharp=60)
    H.add(tip(lathe([(0, -.0225), (.0236, -.0250)], 28)), 'ink_shiny', one=(0, -1, 0)); H.add(tip(lathe([(.0284, -.0090), (.0290, -.0100), (.0284, -.0112)], 28)), 'chrome', one='out')
H.add(tube([(-.112, .026, 0), (-.121, .020, 0), (-.126, .012, .002)], [.0050, .0042, .0036], 8), 'rubber', sharp=70)
t.put(H, (.235, .0, .040), .72)
P0, path = [], curve([(-.070, .010, -.080), (-.055, .010, -.112), (.010, .010, -.128), (.080, .010, -.112), (.118, .010, -.070), (.108, .010, -.010), (.112, .010, .060), (.138, .010, .108), (.142, .012, .122)], 10)
L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; turns, n = 46, 46 * 7
for i in range(n + 1):
    l = L[-1] * i / n; p = np.array([np.interp(l, L, path[:, j]) for j in range(3)]); q = np.array([np.interp(min(L[-1], l + .004), L, path[:, j]) for j in range(3)]); d = unit(q - p) if i < n else d; side = unit(np.cross(d, (0, 1, 0))); a = i / 7 * TAU; P0.append(p + .0052 * (math.cos(a) * side + math.sin(a) * np.array([0, 1, 0])))
t.add(tube(np.array(P0) + np.array([0, -.0028, 0]), .0017, 5), 'ink_shiny', sharp=80)
t.add(tube([(.142, .012, .122), tuple(np.array([.235, .012, .040]) + np.array([-.126 * math.cos(.72) + .002 * math.sin(.72), 0, .126 * math.sin(.72) + .002 * math.cos(.72)]))], .0030, 6), 'ink_shiny')

# a narrow table against a wall
t = Thing('side_table'); W = 'school_wood'
L = lambda k, y: [(x, y, z) for x, z in ((-.42 + k, 0), (.42 - k, 0), (.42 - k, .30 - k), (-.42 + k, .30 - k))][::-1]
t.add(loft([L(.012, .716), L(.004, .720), L(0, .728), L(0, .738), L(.004, .745)]), W, sharp=25, fine=.3); t.add(box(-.385, .385, .628, .718, .035, .272), W, .002, 1, fine=.3)
q = lambda k, z: quad(.150 - k, .036 - k, z, (0, .672)); t.add(loft([q(-.003, .268), q(-.003, .2725)]), 'ink'); t.add(loft([q(0, .268), q(0, .2770), q(.004, .2800)]), W, sharp=25); t.add(lathe([(.006, .279), (.005, .288), (.012, .296), (.0125, .302), (.008, .307), (0, .308)], 16, (0, .672, 0), 'z'), 'brass', sharp=60, one='out')
for x in (-.375, .375):
    for z in (.045, .262): t.add(loft([level(rect(.0110, .0110, .002, 1), 0, (x, z)), level(rect(.0190, .0190, .003, 1), .60, (x, z)), level(rect(.0195, .0195, .003, 1), .72, (x, z))]), W, sharp=30, fine=.3)

# something that has been watered by nobody for a long time, and has gone on
t = Thing('plant')
t.add(lathe([(0, 0), (.140, 0), (.168, .018), (.172, .022), (.168, .024), (.140, .008), (0, .008)], 30), 'terracotta', sharp=40)
t.add(lathe([(0, .009), (.110, .009), (.116, .014), (.146, .232), (.148, .236), (.166, .238), (.170, .244), (.172, .288), (.168, .294), (.154, .294), (.150, .288), (.146, .250)], 32), 'terracotta', sharp=40); t.add(lathe([(.150, .262), (.10, .268), (.05, .264), (0, .270)], 20), 'soil', sharp=80, one=(0, 1, 0))
for i in range(17):
    a = i * 2.39996; h, reach = .34 + .30 * rnd(i + 2), .10 + .26 * rnd(i + 40); w = .017 + .010 * rnd(i + 80); r0 = .012 + .030 * rnd(i + 5); droop = .55 * rnd(i + 9) ** 2; u, v_ = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
    def blade(p, q, h=h, reach=reach, w=w, r0=r0, droop=droop, u=u, v_=v_): k = p * 2 - 1; y = .264 + h * (math.sin(q * PI * (.5 + .32 * droop)) if q < 1 else math.sin(PI * (.5 + .32 * droop))); d = r0 + reach * q ** 1.7; ww = w * (.35 + 1.3 * q) * (1 - q ** 3.2) + .0008; return tuple(u * (d - .25 * abs(k) * ww) + v_ * k * ww + np.array([0, y + .45 * abs(k) * ww, 0]))
    t.add(sheet(blade, 2, 9), 'leaf_dry' if i % 5 == 2 or droop > .42 else 'leaf_green', sharp=80)
t.add(sheet(lambda u, v: (.225 + (u * 2 - 1) * .015 * (.3 + 1.2 * v) * (1 - v ** 3) + .03 * math.sin(v * 3), .002 + .007 * math.sin(v * 4) ** 2 + .004 * abs(u * 2 - 1), .10 - .22 * v), 2, 8), 'leaf_dry', sharp=80)

# the fringe at the end of a strip of carpet 84 cm wide
t = Thing('fringe')
for i in range(84): x = -.415 + i * .010; a = .004 * math.sin(i * 7.7); b = .005 * math.sin(i * 3.1); t.add(sheet(lambda u, v, x=x, a=a, b=b: (x + (u - .5) * .0058 * (1 - .25 * v) + a * v + b * v * v, .0065 - .0052 * v ** .5 + .0012 * math.sin(u * PI), -.002 + .044 * v), 2, 2), 'fringe', sharp=80, one=(0, 1, 0))
