"""What hangs on the walls of a school, or goes through them. Each has its back at z = 0 and looks along +z."""
import math
from kit import *

PI = math.pi
quad = lambda hx, hy, z, at=(0, 0): [(at[0] - hx, at[1] - hy, z), (at[0] + hx, at[1] - hy, z), (at[0] + hx, at[1] + hy, z), (at[0] - hx, at[1] + hy, z)]


def mould(t, hx, hy, cut, stuff, at=(0, 0), closed=False, face=1, **k):
    """A moulding round a rectangle, mitred. cut: (how far out from the rectangle, z), from the wall over to the inside."""
    loops = [quad(hx + o, hy + o, z, at) for o, z in cut]
    t.add(loft(loops + loops[:1] if closed else loops, (False, False)), stuff, sharp=25, one=(0, 0, face), **k)


def holed(t, x0, x1, y0, y1, hole, z0, z1, stuff, **k):
    """A board with a rectangle out of it."""
    a, b, c, d = hole; o = lambda z: [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]; i = lambda z: [(a, c, z), (b, c, z), (b, d, z), (a, d, z)]
    t.add(loft([o(z0), o(z1), i(z1), i(z0), o(z0)], (False, False)), stuff, sharp=30, **k)


def screw(t, x, y, z, r=.004, stuff='brushed'): t.add(lathe([(r, 0), (r * .8, r * .35), (0, r * .5)], 8, (x, y, z), 'z'), stuff, sharp=60)


def lever(t, x, s, z, face=1):
    """Rose, bar and keyhole. `s`: which way it points; `face` -1: on the back."""
    g = lambda sh: moved(sh, (x, 1.03, z * face), (0, 0 if face > 0 else PI, 0)); s = s * face
    t.add(g(loft([front(rect(.021, .088, .012, 5), 0), front(rect(.021, .088, .012, 5), .005), front(rect(.018, .085, .010, 5), .0075)])), 'brushed', sharp=40)
    t.add(g(lathe([(.0145, .007), (.0145, .015), (.0125, .018), (.0100, .019)], 18, (0, .028, 0), 'z')), 'brushed', sharp=45)
    t.add(g(tube(curve([(0, .028, .012), (0, .028, .040), (s * .012, .028, .053), (s * .040, .028, .056), (s * .108, .028, .055), (s * .122, .028, .049), (s * .125, .028, .040)], 4), .0085, 10, up=(0, 1, 0))), 'brushed', sharp=60)
    t.add(g(lathe([(.0042, .0077), (0, .0079)], 10, (0, -.040, 0), 'z')), 'ink'); t.add(g(box(-.0016, .0016, -.056, -.041, .0074, .0080)), 'ink')


def class_leaf(name, half, h, stuff, handle, both=True, t=None):
    """A flush door with a pane in it. handle: -1 or 1, the side it is opened by; its hinges are on the other."""
    t = t or Thing(name); T, B = .012, -.020; W, H0, H1 = .20, 1.42, 1.90
    holed(t, -half, half, .01, h, (-W, W, H0, H1), B, T, stuff, bevel=.003, fine=.3)
    for z, s in ((T, 1), (B, -1)): mould(t, W, .24, [(.024, z), (.024, z + s * .006), (.017, z + s * .010), (.006, z + s * .008), (-.004, z + s * .001), (-.004, z - s * .012)], 'rim_green', (0, 1.66), face=s)
    t.add(box(-W, W, H0, H1, -.0065, -.0015), 'dark_pane')
    for z, s in ((T, 1), (B, -1)) if both else ((T, 1),):
        t.add(box(-half + .055, half - .055, .035, .275, min(z, z + s * .0025), max(z, z + s * .0025)), 'brushed', .001, 1, fine=.3)
        for x in (-half + .075, 0, half - .075):
            for y in (.055, .255): screw(t, x, y, z + (.0025 if s > 0 else -.0045))
        lever(t, handle * (half - .070), -handle, T if s > 0 else -B, s)
    for y in (.22, h * .5, h - .22): t.add(lathe([(0, y - .052), (.0070, y - .050), (.0070, y + .050), (0, y + .052)], 10, (-handle * (half + .001), 0, T + .004)), 'brushed', sharp=50)
    return t


def lining(t, w, h, z0, z1, stuff='rim_green', wide=.085, sill=True):
    """Folded steel round a way through a wall, with a rebate for a door, from the wall's one face to the other."""
    cut = [(wide, z0 + .012), (wide, z0), (0, z0), (0, (z0 + z1) / 2 - .012), (.012, (z0 + z1) / 2 - .012), (.012, (z0 + z1) / 2 + .012), (0, (z0 + z1) / 2 + .012), (0, z1), (wide, z1), (wide, z1 - .012)]
    t.add(loft([[(sx * (w + k), hh + up * k, z) for k, z in cut] for sx, hh, up in ((-1, 0, 0), (-1, h, 1), (1, h, 1), (1, 0, 0))], (False, False), False), stuff, sharp=25, fine=.3)
    if sill:
        a, b = z0 + .03, z1 - .03; t.add(loft([[(x, 0, a), (x, .006, a + .012), (x, .009, a + .03), (x, .009, b - .03), (x, .006, b - .012), (x, 0, b)] for x in (-w, w)]), 'brushed', sharp=20, fine=.3)


def architrave(t, w, h, stuff='rim_green', wide=.088):
    cut = [(wide, 0), (wide, .026), (wide - .010, .032), (.030, .030), (.018, .022), (.004, .022), (0, .018), (0, -.02)]
    t.add(loft([[(sx * (w + k), hh + up * k, z) for k, z in cut] for sx, hh, up in ((-1, 0, 0), (-1, h, 1), (1, h, 1), (1, 0, 0))], (False, False), False), stuff, sharp=25, fine=.3)


# shut, with a holder beside it whose card has nothing on it
t = Thing('class_door'); architrave(t, .46, 2.08); class_leaf('', .455, 2.075, 'school_green', -1, False, t)
def holder(t, hx, hy, at):
    t.add(loft([front(rect(hx, hy, .004, 2), 0, at), front(rect(hx, hy, .004, 2), .003, at)]), 'brushed'); mould(t, hx - .010, hy - .010, [(.010, .003), (.010, .008), (.007, .010), (.001, .010), (0, .004)], 'brushed', at); t.add(loft([quad(hx - .010, hy - .010, .003, at), quad(hx - .010, hy - .010, .0042, at)]), 'card')
holder(t, .118, .060, (.76, 1.62)); holder(t, .150, .062, (0, 2.29))

for n, half, h, st in (('leaf_room', .49, 2.09, 'school_green'), ('leaf_yard', .47, 2.28, 'slate_paint')):
    for side, s in (('l', -1), ('r', 1)): class_leaf(f'{n}_{side}', half, h, st, s)
for n, w, h, z0, z1 in (('lining_room', .5, 2.1, -.235, .035), ('lining_class', .5, 2.1, -.13, .13), ('lining_yard', .95, 2.3, -.13, .13), ('lining_way', .98, 2.3, -.13, .13), ('lining_foyer', 3.6, 2.9, -.12, .12), ('lining_last', 1.08, 2.92, -.07, .07)): t = Thing(n); lining(t, w, h, z0, z1)


# ---------------------------------------------------------------- the last doors: two leaves full of light. The glass is added by the game's own tools, which know what is behind it
def last_leaf(name, s, W, H):
    t = Thing(name); w = W - .006; T = .022; o = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
    st, lock = .125, (.90, 1.02)
    x0, x1 = o(.004, w); a, b = o(st, w - st)
    holed(t, x0, x1, lock[1] - .06, H - .008, (a, b, lock[1], H - .150), -T, T, 'slate_paint', bevel=.003, fine=.3); t.add(box(x0, x1, .012, lock[1] - .06, -T, T), 'slate_paint', .003, 1, fine=.3)
    mid, hy = (a + b) / 2, (H - .150 - lock[1]) / 2; cy = lock[1] + hy
    for f in (1, -1):
        mould(t, (b - a) / 2, hy, [(.020, f * T), (.020, f * (T + .006)), (.012, f * (T + .009)), (0, f * (T + .004)), (-.012, f * .008), (-.012, f * .003)], 'rim_slate', (mid, cy), face=f, fine=.3)
        r = lambda k, z: quad((b - a) / 2 - k, .245 - k, z, (mid, .60)); t.add(loft([r(0, f * T), r(.006, f * (T - .007)), r(.030, f * (T - .007)), r(.046, f * (T + .001)), r(.055, f * (T + .001))], (False, True)), 'slate_paint', sharp=20, fine=.3)
        p, q = o(.045, w - .045); z = sorted((f * T, f * (T + .003))); t.add(box(p, q, .040, .255, *z), 'brushed', .001, 1, fine=.3)
        for x in (p + .02, (p + q) / 2, q - .02):
            for y in (.060, .235): screw(t, x, y, z[1] if f > 0 else z[0] - .002)
        X = s * (w - .070); d = lambda y: (X, y, f * T)
        t.add(tube(curve([(X, .94, f * T), (X, .94, f * .060), (X, .965, f * .078), (X, 1.15, f * .078), (X, 1.335, f * .078), (X, 1.36, f * .060), (X, 1.36, f * T)], 4), .0115, 12, up=(1, 0, 0)), 'chrome', sharp=60)
        for y in (.94, 1.36): t.add(moved(lathe([(.022, 0), (.022, .004), (.016, .008), (.012, .009)], 18, (0, 0, 0), 'z'), d(y), (0, 0 if f > 0 else PI, 0)), 'chrome', sharp=45)
last_leaf('last_a', 1, .98, 2.3); last_leaf('last_b', -1, .98, 2.3)
t = Thing('last_frame'); w, h, Z = .98, 2.3, .12
for s in (-1, 1): t.add(box(min(s * w, s * (w + .1)), max(s * w, s * (w + .1)), 0, h + .62, -Z, Z), 'rim_slate', .006, 2, fine=.3)
for a, b in ((h, h + .09), (h + .53, h + .62)): t.add(box(-w, w, a, b, -Z, Z), 'rim_slate', .005, 2, fine=.3)
for f in (1, -1): mould(t, w, .22, [(0, f * .05), (-.006, f * .05), (-.022, f * .030), (-.022, f * .004)], 'rim_slate', (0, h + .31), face=f, fine=.3)


# ---------------------------------------------------------------- windows: a casing, the hole, and in it a sash with its bars
def window_frame(name, w, y0, y1, deep, across=True):
    t = Thing(name); y, hy = (y0 + y1) / 2, (y1 - y0) / 2; W = 'sash'; Z = -deep
    mould(t, w, hy, [(.085, 0), (.085, .024), (.076, .029), (.060, .026), (.030, .022), (.012, .024), (-.006, .018), (-.006, 0)], W, (0, y), fine=.35)
    loops = [quad(w - .006, hy - .006, z, (0, y)) for z in (.004, Z - .02)]; t.add(loft(loops, (False, False)), W, fine=.3)
    mould(t, w - .052, hy - .052, [(.0455, Z + .006), (.0455, Z + .052), (.014, Z + .052), (.006, Z + .040), (0, Z + .036), (0, Z + .006)], W, (0, y), fine=.35)
    a, b = y0 + .052, y1 - .052
    def bar(x0, x1, c, d, k):
        t.add(box(x0, x1, c, d, Z + .008, Z + .036), W, fine=.35); e = .007
        if k: t.add(box(x0 + e, x1 - e, c, d, Z + .034, Z + .050), W, .004, 1, fine=.35)
        else: t.add(box(x0, x1, c + e, d - e, Z + .034, Z + .050), W, .004, 1, fine=.35)
    bar(-.024, .024, a, b, True)
    if across:
        m = y + hy * .36
        for s in (-1, 1): bar(min(s * .024, s * (w - .052)), max(s * .024, s * (w - .052)), m, m + .034, False)
    # its board, and what it is opened by
    cut = [(y0 - .045, -.004), (y0 - .045, .058), (y0 - .034, .070), (y0 - .034, .088), (y0 - .026, .096), (y0 - .010, .096), (y0 + .003, .086), (y0 + .003, -deep + .01)]
    t.add(loft([[(x, v, z) for v, z in cut][::-1] for x in (-w - .125, w + .125)]), W, sharp=25, fine=.3)
    if y0 < 3:
        hx = -.055; t.add(loft([front(rect(.011, .030, .006, 3), Z + .050, (hx + .055, y - .10)), front(rect(.011, .030, .006, 3), Z + .055, (hx + .055, y - .10))]), 'brushed'); t.add(tube(curve([(0, y - .10, Z + .054), (0, y - .10, Z + .078), (-.012, y - .105, Z + .086), (-.075, y - .125, Z + .084), (-.095, y - .125, Z + .084)], 3), [.006] * 9 + [.0075, .0085, .0085, .007], 8), 'brushed', sharp=60)
    return t
for n, w, y0, y1, d, a in (('window_corridor', .95, 1.05, 2.35, .27, True), ('window_room', .85, .95, 2.45, .24, True), ('window_yard', 1.1, .85, 2.55, .2, False), ('window_class', .95, .95, 2.45, .24, True), ('window_canteen', .95, 1.2, 2.6, .2, True), ('window_hall', .8, 3.3, 4.9, .2, True)): window_frame(n, w, y0, y1, d, a)

# slats, let down
t = Thing('blind'); w, y0, y1 = .79, 1.0, 2.4; t.add(box(-w, w, y1 - .045, y1, -.028, .028), 'sash', .003, 2, fine=.4); t.add(box(-w, w, y0 - .008, y0 + .010, -.022, .022), 'sash', .004, 2, fine=.4)
for i in range(29):
    y = y0 + .040 + i * .0455; c = [(z, .0045 * (1 - (z / .024) ** 2)) for z in (-.024, -.009, .009, .024)]; k, q = math.cos(.72), math.sin(.72)
    t.add(loft([[(x, y + b * k - a * q, a * k + b * q) for a, b in c] for x in (-w, -.26, .26, w)], (False, False), False), 'slat', sharp=70)
for x in (-.52, .52):
    for z in (-.0235, .0235): t.add(box(x - .0045, x + .0045, y0, y1 - .04, z - .0006, z + .0006), 'cord', fine=.4)
for x, l in ((w - .07, .62), (w - .055, .70)): t.add(tube([(x, y1 - .04, .034), (x, y1 - l, .034)], .0014, 5), 'cord', fine=.4); t.add(lathe([(.002, .028), (.006, .020), (.0085, .004), (.007, 0), (0, -.001)][::-1], 10, (x, y1 - l - .025, .034)), 'card', sharp=60)

# ---------------------------------------------------------------- lamps
t = Thing('tube_lamp')
cut = [(-.062, 0), (-.062, -.030), (-.052, -.046), (-.026, -.052), (.026, -.052), (.052, -.046), (.062, -.030), (.062, 0)]
t.add(loft([[(x, y, z) for z, y in cut] for x in (-.70, .70)]), 'lamp_white', sharp=40, fine=.35)
for s in (-1, 1):
    wing = [(s * .050, -.040), (s * .078, -.050), (s * .118, -.092), (s * .124, -.094), (s * .124, -.090), (s * .080, -.045), (s * .052, -.034)]
    t.add(loft([[(x, y, z) for z, y in wing] for x in (-.695, .695)]), 'lamp_wing', sharp=30, fine=.35)
    t.add(tube([(-.63, -.082, s * .040), (.63, -.082, s * .040)], .0130, 12), 'tube_light', sharp=60)
    for e in (-1, 1):
        t.add(lathe([(.0135, 0), (.0135, .018), (.0125, .020), (0, .020)], 12, (0, 0, 0), 'x'), 'brushed', one='out', bend=lambda P, e=e, s=s: np.c_[e * (P[:, 0] + .626), P[:, 1] - .082, P[:, 2] + s * .040])
        t.add(box(min(e * .645, e * .668), max(e * .645, e * .668), -.100, -.044, s * .040 - .018, s * .040 + .018), 'lamp_white', .006, 2)
for x in (-.62, .62): t.add(lathe([(0, -.056), (.007, -.0555), (.008, -.052)], 10, (x, 0, 0)), 'brushed')
rose = lambda t, y, st='lamp_white', r=.055: t.add(lathe([(.006, y - .040), (.014, y - .036), (r * .72, y - .022), (r, y - .008), (r, y)], 24), st, sharp=50)
t = Thing('globe')
t.add(lathe([(0, -.172), (.045, -.166), (.086, -.147), (.120, -.119), (.147, -.081), (.163, -.042), (.168, 0), (.163, .042), (.147, .081), (.120, .118), (.086, .143), (.062, .152)], 28), 'opal', sharp=80)
t.add(lathe([(.060, .146), (.074, .148), (.077, .156), (.072, .164), (.060, .170), (.055, .196), (.038, .212), (.016, .220), (.0085, .236)], 26), 'brass', sharp=45); t.add(tube([(0, .23, 0), (0, .98, 0)], .0065, 10), 'brass', fine=.3); t.add(lathe([(.0065, .950), (.014, .954), (.044, .970), (.056, .986), (.056, 1.)], 24), 'brass', sharp=50)
for k in range(3): a = k * TAU / 3 + .4; t.add(moved(lathe([(0, .012), (.005, .011), (.006, .004), (.003, 0)][::-1], 8, (0, 0, 0), 'z'), (.076 * math.sin(a), .157, .076 * math.cos(a)), (0, a, 0)), 'brass')
t = Thing('pendant_green')
t.add(lathe([(.236, .001), (.241, 0), (.244, .004), (.241, .009), (.222, .036), (.180, .074), (.120, .112), (.072, .134), (.052, .150), (.046, .176), (.030, .192), (.012, .198), (.007, .212)], 26), 'green_enamel', sharp=45); t.add(lathe([(.236, .002), (.216, .032), (.174, .068), (.116, .104), (.060, .124), (0, .126)][::-1], 26), 'lamp_white', sharp=60)
t.add(lathe([(0, .006), (.018, .009), (.033, .022), (.038, .040), (.033, .060), (.020, .082), (.016, .100)], 20), 'warm_bulb', sharp=80); t.add(tube([(0, .205, 0), (0, .88, 0)], .0040, 7), 'ink', fine=.3); rose(t, .9)
t = Thing('stage_lamp')
t.add(lathe([(.128, 0), (.132, .003), (.128, .012), (.112, .190), (.092, .240), (.056, .286), (.030, .306), (.014, .312)], 28), 'iron_paint', sharp=45); t.add(lathe([(.124, .002), (.110, .14), (.0, .15)][::-1], 28), 'reflector', sharp=60); t.add(lathe([(.0, .045), (.06, .043), (.114, .050)], 28), 'warm_glass', sharp=80)
for k in range(5): t.add(lathe([(.121 - .0018 * k, .060 + k * .020), (.1255 - .0018 * k, .063 + k * .020), (.1195 - .0018 * k, .068 + k * .020)], 28), 'iron_paint')
t.add(tube([(0, .30, 0), (0, 1.38, 0)], .0105, 10), 'iron_paint', fine=.3); rose(t, 1.4, 'iron_paint', .07)

# ---------------------------------------------------------------- photographs without photographs
def picture_frame(name, w, h, wood, mount):
    t = Thing(name); mould(t, w - .012, h - .012, [(.042, 0), (.042, .018), (.036, .026), (.024, .029), (.012, .024), (.006, .018), (0, .017), (0, .004)], wood, fine=.3)
    mould(t, w - .012 - mount, h - .012 - mount, [(mount, .0095), (.0, .0095), (-.004, .006)], 'mount', fine=.25); q = quad(w - .016 - mount, h - .016 - mount, .006); t.add(loft([[(x, y, .001) for x, y, _ in q], q]), 'faded', fine=.12)
    return t
for i, hy in enumerate((.26, .21, .16)):
    for n, st in (('wood', 'school_wood'), ('pale', 'pale_wood')): picture_frame(f'frame_{n}_{i}', .2, hy, st, .032)
picture_frame('frame_wide', .42, .3, 'brown_wood', .050); picture_frame('frame_tall', .3, .42, 'brown_wood', .050); picture_frame('frame_big', .42, .55, 'brown_wood', .062)

# ---------------------------------------------------------------- cork
def cork(t):
    mould(t, .78, .48, [(.040, 0), (.040, .020), (.034, .028), (.012, .028), (.004, .022), (0, .021), (0, .010)], 'school_wood', fine=.35); t.add(panel(.78, .48, .014), 'cork', one=(0, 0, 1))
    for x in (-.80, .80):
        for y in (-.50, .50): screw(t, x, y, .028, .005)
def pin(t, x, y, z, c):
    at = (x, y, z); t.add(lathe([(.0022, 0), (.0022, .004)], 6, at, 'z'), c); t.add(lathe([(.0070, .0035), (.0072, .005), (.0042, .008), (.0040, .013), (.0062, .016), (.0058, .0185), (0, .0195)], 10, at, 'z'), c, sharp=50)
def leafed(t, x, y, a, w, h, stuff, curl, seed):
    """A sheet pinned by its top. Its lower corners have come away from the board."""
    def f(u, v):
        X, Y = (u * 2 - 1) * w, (v * 2 - 1) * h; d = 1 - v; z = .0155 + curl * d ** 2 * (.5 + .5 * abs(u * 2 - 1) ** 2) + .002 * math.sin(u * 5 + seed) * d; c, s = math.cos(a), math.sin(a); return x + X * c - Y * s, y + X * s + Y * c, z
    t.add(sheet(f, 5, 6), stuff, sharp=80); c, s = math.cos(a), math.sin(a); pin(t, x - (h - .018) * -s * -1, y + (h - .018) * c, .0155, ('pin_red', 'pin_blue', 'pin_yellow')[seed % 3])
t = Thing('board'); cork(t)
for i, (x, y, a, w, h) in enumerate([(-.52, .12, .05, .1, .145), (-.2, .2, -.04, .1, .145), (.16, .08, .03, .1, .145), (-.38, -.28, .02, .1, .13), (.3, -.27, .06, .1, .145), (.5, .28, -.07, .1, .03)]): leafed(t, x, y, a, w, h, 'paper_sheet', .020 + .012 * (i % 3), i)
for x, y in ((-.66, -.36), (.05, -.12), (.62, .02)): pin(t, x, y, .014, 'pin_yellow')
t = Thing('drawings_board'); cork(t)
for i in range(10): a = math.sin(i * 7.1) * .07; pin(t, -.58 + (i % 5) * .29 - .076 * math.sin(a), (.22 if i < 5 else -.22) + .076 * math.cos(a), .016, ('pin_red', 'pin_blue', 'pin_yellow')[i % 3])

# ---------------------------------------------------------------- pegs, and a shelf over them
t = Thing('hooks')
t.add(loft([[(x, y, z) for y, z in ((1.515, 0), (1.515, .016), (1.522, .023), (1.603, .023), (1.610, .016), (1.610, 0))][::-1] for x in (-1.1, 1.1)]), 'school_wood', sharp=25, fine=.3)
for z in (.045, .110, .175): t.add(box(-1.1, 1.1, 1.722, 1.738, z - .026, z + .026), 'school_wood', .005, 2, fine=.3)
for x in (-.9, 0, .9):
    for q in (-.011, .011): t.add(loft([[(x + q + e, y, z) for y, z in ((1.575, .022), (1.590, .022), (1.660, .060), (1.708, .130), (1.714, .200), (1.722, .200), (1.722, .022), (1.722, .008), (1.575, .008))] for e in (-.0015, .0015)]), 'leg_blue')
    t.add(box(x - .016, x + .016, 1.575, 1.722, .022, .0255), 'leg_blue', .001, 1)
for i in range(8):
    x = -.96 + i * .274
    t.add(loft([front(rect(.013, .034, .010, 3), .022, (x, 1.560)), front(rect(.013, .034, .010, 3), .026, (x, 1.560))]), 'brushed', sharp=40)
    t.add(tube(curve([(x, 1.572, .024), (x, 1.566, .052), (x, 1.578, .082), (x, 1.606, .094)], 3), .0062, 8, up=(1, 0, 0)), 'brushed', sharp=70); t.add(tube(curve([(x, 1.545, .024), (x, 1.528, .040), (x, 1.530, .058), (x, 1.546, .064)], 3), .0055, 8, up=(1, 0, 0)), 'brushed', sharp=70)
    for y, z, r in ((1.610, .0945, .0105), (1.550, .0645, .0085)): t.add(lathe([(0, -r), (r * .75, -r * .65), (r, 0), (r * .75, r * .65), (0, r)], 10, (x, y, z)), 'brushed', sharp=80)
    for y in (1.538, 1.584): screw(t, x, y, .026, .003)

# ---------------------------------------------------------------- a clock. All of them stopped together
t = Thing('school_clock')
t.add(lathe([(.172, 0), (.180, .006), (.182, .034), (.177, .043), (.168, .046), (.160, .042), (.157, .032)], 44, (0, 0, 0), 'z'), 'clock_case', sharp=40, one='out'); t.add(lathe([(.159, .0290), (0, .0290)], 44, (0, 0, 0), 'z'), 'clock_face', one=(0, 0, 1))
for i in range(60):
    a = i * TAU / 60; big = i % 5 == 0; w, r = (.0036, .118 if i % 15 == 0 else .126) if big else (.0011, .140); t.add(moved(box(-w, w, r, .149, .0288, .0300), (0, 0, 0), (0, 0, a)), 'ink')
hand = lambda l, w, z, a, st, back=.030: t.add(moved(loft([[(-w * .75, -back, z), (w * .75, -back, z), (w, 0, z), (w * .55, l, z), (-w * .55, l, z), (-w, 0, z)], [(-w * .75, -back, z + .0016), (w * .75, -back, z + .0016), (w, 0, z + .0016), (w * .55, l, z + .0016), (-w * .55, l, z + .0016), (-w, 0, z + .0016)]]), (0, 0, 0), (0, 0, a)), st)
hand(.080, .0062, .0315, -TAU / 3, 'ink'); hand(.126, .0044, .0345, 0, 'ink'); hand(.132, .0013, .0372, 2.3, 'pin_red', .042); t.add(lathe([(.0085, .031), (.0085, .0395), (.006, .0415), (0, .042)], 14, (0, 0, 0), 'z'), 'ink', sharp=50)

# ---------------------------------------------------------------- whoever speaks out of it
t = Thing('speaker')
P = lambda k, z: front(rect(.16 - k, .11 - k, .018 - k * .5, 5), z)
t.add(loft([P(.0, 0), P(0, .092), P(.003, .102), P(.010, .106), P(.022, .104), P(.026, .092)], (True, False)), 'school_wood', sharp=40, fine=.2); t.add(loft([P(.0255, .084), P(.0255, .093)]), 'grille_cloth')
for i in range(8): y = -.070 + i * .020; t.add(moved(box(-.133, .133, -.0045, .0045, -.0035, .0035), (0, y, .099), (.5, 0, 0)), 'school_wood', .0015, 1)
t.add(lathe([(.012, .1055), (.012, .109), (.009, .111), (0, .1115)], 16, (.0, -.0975, 0), 'z'), 'brass', sharp=50)

# ---------------------------------------------------------------- a round red one, in its bracket, and over it a sign
t = Thing('extinguisher')
t.add(lathe([(0, .4530), (.060, .4530), (.074, .4500), (.0785, .4530), (.0785, .4700), (.0760, .4740)], 30), 'rubber', sharp=45)
t.add(lathe([(.0765, .4720), (.0795, .4780), (.0800, .4860), (.0800, .8300), (.0785, .8480), (.0720, .8740), (.0600, .8960), (.0440, .9120), (.0290, .9200), (.0250, .9240), (.0250, .9340)], 32), 'safety_red', sharp=50, fine=.2)
t.add(lathe([(.0805, .8160), (.0806, .8130), (.0800, .8110)], 32), 'safety_red'); t.add(lathe([(.0270, .9320), (.0290, .9350), (.0290, .9470), (.0265, .9500), (.0180, .9510)], 20), 'brass', sharp=40)
t.add(lathe([(.0170, .9500), (.0170, .9860), (.0130, .9900), (0, .9905)], 18), 'brass', sharp=45)
lab = lambda a0, a1, y0, y1, r, st: t.add(loft([[(r * math.sin(a), y, r * math.cos(a)) for a in np.linspace(a0, a1, 9)] for y in (y0, y1)], (False, False), False), st, sharp=80)
lab(-.82, .82, .5900, .7800, .0806, 'label'); lab(-.82, .82, .7480, .7800, .0809, 'safety_red_dark')
for k in range(3): lab(-.70 + .50 * k, -.32 + .50 * k, .6760, .7260, .0810, ('pin_blue', 'safety_red_dark', 'ink')[k]); lab(-.62 + .50 * k, -.40 + .50 * k, .6860, .7160, .0813, 'label')
for k in range(5): lab(-.70, (.68, .60, .66, .52, .30)[k], .6100 + (4 - k) * .0105, .6130 + (4 - k) * .0105, .0810, 'ink')
for y, y2, st in ((.9760, 1.0010, 'ink_shiny'), (1.0120, 1.0380, 'ink_shiny')):
    c = [(y, -.022), (y, .020), (y + .006, .070), (y2 - .012, .108), (y2 - .006, .112), (y2 - .002, .106), (y + .016, .066), (y + .011, .020), (y + .011, -.022)]
    t.add(loft([[(x, q, z) for q, z in c] for x in (-.0125, .0125)]), st, .0022, 2, sharp=40)
t.add(tube([(-.0165, .9990, -.012), (.0165, .9990, -.012)], .0042, 10), 'chrome'); t.add(tube([(.0135, 1.004, .012), (.030, 1.004, .012)], .0020, 6), 'chrome'); t.add(tube([(.030 + .0005, 1.004 - .0125 + .0125 * math.cos(a), .012 + .0125 * math.sin(a)) for a in np.linspace(0, TAU, 19)], .0016, 6), 'chrome')
t.add(moved(lathe([(.0060, -.010), (.0060, .0), (.0165, .001), (.0172, .005), (.0172, .012), (.0155, .0135)], 20, (0, 0, 0), 'z'), (-.013, .9680, .014), (0, -.9, 0)), 'chrome', sharp=45); t.add(moved(lathe([(.0156, .0125), (0, .0127)], 20, (0, 0, 0), 'z'), (-.013, .9680, .014), (0, -.9, 0)), 'label'); t.add(moved(box(-.0008, .0008, -.002, .0105, .0128, .0134), (-.013, .9680, .014), (0, -.9, 0)), 'safety_red_dark')
hose = curve([(.012, .9640, .004), (.034, .9640, .010), (.074, .9480, .020), (.0985, .9000, .028), (.1010, .8300, .030), (.0985, .7600, .030), (.0970, .7000, .030)], 6)
t.add(lathe([(.0095, .012), (.0105, .014), (.0105, .030), (.0085, .032)], 14, (0, 0, 0), 'x'), 'brass', bend=lambda P: P + np.array((0, .964, .006))); t.add(tube(hose, .0082, 10), 'rubber', sharp=70)
t.add(lathe([(.0100, .7060), (.0112, .7040), (.0112, .6900), (.0100, .6860), (.0110, .6700), (.0150, .6200), (.0165, .6140), (.0150, .6120), (.0120, .6150)][::-1], 18, (.0970, 0, .030)), 'ink_shiny', sharp=45)
t.add(loft([[(.0808 * math.sin(a), y, .0808 * math.cos(a)) for a in np.linspace(1.10, TAU - 1.4, 22)] for y in (.7950, .8130)], (False, False), False), 'brushed', sharp=80); t.add(moved(box(.079, .112, .6930, .7030, .024, .036), (0, 0, 0)), 'ink_shiny', .002, 1)
t.add(loft([front(rect(.030, .090, .008, 3), -.0990, (0, .82)), front(rect(.030, .090, .008, 3), -.0950, (0, .82))]), 'brushed'); t.add(box(-.012, .012, .790, .818, -.0960, -.0780), 'brushed', .002, 1)
for y in (.745, .895): screw(t, 0, y, -.095)
s = lambda k, z: front(rect(.10 - k, .10 - k, .008, 3), z, (0, 1.34)); t.add(loft([s(0, -.0990), s(0, -.0955), s(.0015, -.0945)]), 'safety_red', sharp=40); m = lambda sh: t.add(sh, 'label')
mould(t, .088, .088, [(.0030, -.0946), (.0030, -.0938), (0, -.0938), (0, -.0946)], 'label', (0, 1.34)); m(loft([front(rect(.021, .040, .012, 4), -.0946, (-.010, 1.325)), front(rect(.021, .040, .012, 4), -.0938, (-.010, 1.325))])); m(box(-.016, -.004, 1.362, 1.380, -.0946, -.0938)); m(moved(box(-.022, .018, -.0035, .0035, -.0946, -.0938), (0, 1.386, 0), (0, 0, .25)))
m(loft([[(x + o * nx, 1.34 + y + o * ny, z) for z, o in ((-.0946, -.0035), (-.0938, -.0035), (-.0938, .0035), (-.0946, .0035))] for x, y, nx, ny in ((.002, .034, 0, 1), (.026, .028, .6, .8), (.036, .008, 1, .1), (.036, -.030, 1, 0))]))

# ---------------------------------------------------------------- lockers: eight narrow doors. The ajar one stands a hand's breadth open, and there is nothing in it
def lockers(name, ajar=-1):
    t = Thing(name); L, w = 'locker_paint', .342
    t.add(box(-1.372, 1.372, 0, .09, -.19, .135), 'locker_dark', .003, 1, fine=.35); t.add(box(-1.38, 1.38, 1.745, 1.80, -.2, .185), L, .008, 2, fine=.3); t.add(box(-1.38, 1.38, .085, .115, -.2, .165), L, .004, 1, fine=.3)
    for x in (-1.38, 1.364): t.add(box(x, x + .016, .11, 1.75, -.2, .165), L, .003, 1, fine=.3)
    t.add(box(-1.37, 1.37, .11, 1.75, -.2, -.188), L, fine=.35)
    for i in range(1, 8): x = -1.368 + i * w; t.add(box(x - .012, x + .012, .11, 1.75, .120 if i not in (ajar, ajar + 1) else -.19, .160), L, fine=.3)
    t.add(box(-1.37, 1.37, .11, 1.75, .118, .124), 'ink') if ajar < 0 else [t.add(box(a, b, .11, 1.75, .118, .124), 'ink') for a, b in ((-1.37, -1.368 + ajar * w), (-1.368 + (ajar + 1) * w, 1.37)) if b > a]
    if ajar >= 0: x = -1.368 + (ajar + .5) * w; t.add(box(x - w / 2 + .01, x + w / 2 - .01, 1.42, 1.436, -.19, .14), L, fine=.2); t.add(tube([(x - w / 2 + .01, 1.36, -.02), (x + w / 2 - .01, 1.36, -.02)], .007, 8), 'brushed')
    for i in range(8):
        d = Thing('_'); W = w - .018; y0, y1 = .122, 1.738
        o = lambda k, z: [(k, y0 + k, z), (W - k, y0 + k, z), (W - k, y1 - k, z), (k, y1 - k, z)]
        d.add(loft([o(0, 0), o(0, .014), o(.005, .019), o(.030, .019), o(.036, .0155)]), L, sharp=25, fine=.3)
        for k in range(5): d.add(loft([[(x, 1.560 + k * .030 + a, z) for a, z in ((0, .0155), (0, .0230), (.0040, .0235), (.0160, .0165), (.0160, .0155))] for x in (.080, W - .080)]), L, sharp=30, one=(0, 0, 1)); d.add(box(.084, W - .084, 1.5560 + k * .030, 1.5600 + k * .030, .0152, .0160), 'ink')
        d.add(loft([front(rect(.052, .026, .003, 2), .0155, (W / 2, 1.45)), front(rect(.052, .026, .003, 2), .0185, (W / 2, 1.45))]), 'brushed'); d.add(box(W / 2 - .045, W / 2 + .045, 1.431, 1.469, .0180, .0190), 'card')
        d.add(loft([front(rect(.020, .062, .010, 4), .0155, (W - .062, .98)), front(rect(.020, .062, .010, 4), .0200, (W - .062, .98)), front(rect(.017, .059, .008, 4), .0215, (W - .062, .98)), front(rect(.013, .055, .006, 4), .0165, (W - .062, .98))]), 'brushed', sharp=35)
        d.add(box(W - .073, W - .051, .945, .958, .0165, .034), 'brushed', .003, 2); d.add(lathe([(.0065, .0165), (.0065, .022), (0, .0225)], 12, (W - .062, 1.012, 0), 'z'), 'brass')
        for y in (.30, .93, 1.56): d.add(lathe([(0, y - .030), (.0050, y - .029), (.0050, y + .029), (0, y + .030)], 8, (-.001, 0, .012)), L, sharp=50)
        a = .62 if i == ajar else 0.; x = -1.368 + i * w + .009; t.put(d, (x, 0, .160), -a)
    del Thing.all['_']; return t
for a in (-1, 2, 3, 5): lockers(f'lockers_{a}' if a >= 0 else 'lockers', a)

# ---------------------------------------------------------------- iron, and cold
t = Thing('radiator')
for i in range(14):
    x = -.71 + i * .109; loop = [(x, .45 + (.290 + .028) * math.copysign(abs(math.sin(a)) ** .38, math.sin(a)), .005 + .050 * math.copysign(abs(math.cos(a)) ** .75, math.cos(a))) for a in np.arange(14) / 14 * TAU]
    t.add(tube(loop, .0215, 6, 1.25, up=(1, 0, 0), cap='loop'), 'ivory_iron', sharp=80)
for y in (.185, .715):
    t.add(tube([(-.766, y, .005), (.763, y, .005)], .0210, 8), 'ivory_iron', sharp=60, fine=.15)
    for e in (-1, 1): t.add(moved(lathe([(.024, 0), (.026, .004), (.026, .014), (.014, .018), (0, .019)], 8, (0, 0, 0), 'z'), (e * .770, y, .005), (0, e * PI / 2, 0)), 'ivory_iron', sharp=40)
for x in (-.601, .489): t.add(loft([level(rect(.030, .040, .012, 3), 0, (x, .005)), level(rect(.026, .036, .012, 3), .012, (x, .005)), level(rect(.013, .022, .010, 3), .05, (x, .005)), level(rect(.016, .026, .010, 3), .15, (x, .005))]), 'ivory_iron', sharp=50)
t.add(tube(curve([(-.780, .185, .005), (-.835, .185, .005), (-.870, .165, .005), (-.880, .120, .005), (-.880, -.01, .005)], 4), .0125, 10), 'ivory_iron', sharp=60); t.add(lathe([(.016, .170), (.019, .173), (.019, .196), (.016, .200), (.011, .204), (.011, .222)], 10, (-.838, 0, .005)), 'brass', sharp=40)
t.add(lathe([(.012, .218), (.026, .220), (.028, .225), (.028, .240), (.024, .247), (0, .249)], 16, (-.838, 0, .005)), 'ink_shiny', sharp=45); t.add(lathe([(.030, 0), (.030, .004), (.014, .010)], 16, (-.88, 0, .005)), 'ivory_iron', sharp=50)

# ---------------------------------------------------------------- water used to come out of it
t = Thing('fountain')
B = lambda hx, z0, z1, r, y: level(rect(hx, (z1 - z0) / 2, r, 6), y, (0, (z0 + z1) / 2))
t.add(loft([B(.120, .02, .20, .05, .640), B(.185, .005, .270, .07, .690), B(.222, 0, .310, .08, .770), B(.236, 0, .322, .08, .860), B(.240, 0, .326, .08, .895), B(.236, .004, .322, .078, .906), B(.226, .014, .312, .072, .908), B(.216, .030, .302, .068, .902), B(.200, .046, .286, .064, .860), B(.160, .070, .250, .060, .800), B(.080, .110, .200, .040, .772), B(.030, .135, .175, .018, .768)]), 'porcelain', sharp=70)
S = lambda k, z: front(rect(.238 - k, .150 - k, .040, 6), z, (0, 1.045)); t.add(loft([S(0, 0), S(0, .016), S(.004, .022), S(.012, .024)]), 'porcelain', sharp=50)
t.add(lathe([(.024, .7690), (.024, .7715), (.018, .7725), (0, .7710)], 20, (0, 0, .155)), 'chrome', sharp=50)
for k in range(4): t.add(lathe([(.0032, .7722), (0, .7724)], 6, (.009 * math.cos(k * TAU / 4), 0, .155 + .009 * math.sin(k * TAU / 4))), 'ink')
c = (-.130, .908, .050); t.add(lathe([(.021, -.004), (.021, .004), (.014, .010), (.012, .040), (.015, .046), (.015, .066), (.011, .072), (0, .073)], 20, c), 'chrome', sharp=45); t.add(tube(curve([(-.130, .960, .055), (-.130, .985, .080), (-.128, .992, .110), (-.124, .976, .138), (-.122, .962, .146)], 5), .0085, 12), 'chrome', sharp=70); t.add(lathe([(.0110, 0), (.0110, .016), (.0085, .018)], 14, (-.122, .950, .147)), 'chrome', sharp=45)
t.add(moved(lathe([(.017, 0), (.018, .003), (.018, .010), (.013, .014), (.012, .022), (.010, .024), (0, .0245)], 18, (0, 0, 0), 'z'), (0, 1.09, .024)), 'chrome', sharp=45)
t.add(tube(curve([(0, .765, .155), (0, .640, .155), (0, .500, .155), (0, .440, .145), (0, .412, .105), (0, .440, .065), (0, .500, .055), (0, .525, .035), (0, .530, 0)], 4), .0165, 12, up=(1, 0, 0)), 'chrome', sharp=70)
for p, ax, r in (((0, .590, .155), 'y', .0225), ((0, .500, .155), 'y', .0215), ((0, .530, .012), 'z', .030)): t.add(moved(lathe([(.016, -.012), (r, -.010), (r, .010), (.016, .012)], 14, (0, 0, 0), ax), p), 'chrome', sharp=45)
