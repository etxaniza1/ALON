"""What is to be found round the house in The Hills. Where each stands, and how large it is, is said in src/world/hills/hints/layout.ts.
Run: python tools/blender/hints/near.py out/near.glb [size]; then pack.mjs (see there)."""
import sys
from craft import *

WIRE, ARM, HIGH = 7.28, .62, 7.6
GREY = ('#4f463b', '#7e7262', '#a89d8b', '#3a2c20', '#b9b1a2')
trunk = timber('trunk', ('#3d3127', '#66564a', '#8c7c6a', '#2a1d14', '#93877a'), moss=.35, foot=.7, coarse=.55)
old = timber('old', GREY, moss=.8)
board = timber('board', GREY, paint=('#ece7d8', '#d3ccb8', '#a79f88'), gone=.545, moss=.45)
pale = timber('pale', ('#6d5a43', '#a08a6b', '#c4b08f', '#4c3825', '#b5a78f'), paint=('#d9d3bf', '#bdb59c', '#978c72'), gone=.44, moss=.3)
sawn = timber('sawn', ('#7a6446', '#b29a72', '#d0ba92', '#553f28', '#b7ab93'), moss=.25)
red = timber('red', ('#7a6446', '#b29a72', '#d0ba92', '#553f28', '#b7ab93'), paint=('#b8321f', '#9c2c1c', '#7c2a1d'), gone=.60, moss=0)
zinc = metal('zinc', ('#6f7678', '#8a9192', '#a3aaaa'), rust=.47)
iron = metal('iron', ('#4a4b4b', '#5d5d5b', '#6d6b67'), rust=.62, gloss=.3, flakes=False)
enamel = metal('enamel', ('#55524c', '#6c675f', '#7c766c'), rust=.5, paint=('#ece8da', '#dcd6c3', '#ab9f82'), chips=.655, gloss=.6, flakes=False)
cast = metal('cast', ('#4b4a47', '#605d57', '#6c6860'), rust=.55, paint=('#46574f', '#394942', '#66705f'), chips=.63, gloss=.5, flakes=False)
brass = metal('brass', ('#8a6d35', '#a78946', '#6d5b38'), rust=.2, gloss=.68, flakes=False, streak=False)
poured = stone('poured', ('#7d796d', '#a19c8e', '#bab5a6'))
cutface = stone('cutface', ('#8b877b', '#a5a092', '#b7b2a4'), broken=True, moss=0)
china = plain('china', '#e6ebe4', '#cfd8cf', .12, 14, .0001, .5)
bakelite = plain('bakelite', '#141316', '#1f1c1d', .16, 60, .00012, .25, '#4a413b')
cloth = plain('cloth', '#2b2622', '#45392e', .85, 400, .0006)
card = plain('card', '#e3d8b8', '#cbbc94', .9, 24, .0004)
hemp = plain('hemp', '#b7a37c', '#8f7c58', .95, 300, .0006)
dark = plain('dark', '#050506', '#08080a', .95)
bolt = lambda r=.011, h=.008: lathe([(r * 1.7, 0), (r * 1.7, h * .3), (r, h * .3), (r, h), (r * .8, h * 1.2), (0, h * 1.25)], 6)


# ---------------------------------------------------------------- a post of the line
t = Piece('post', 190); n = 14; rows = []
for i, y in enumerate(np.r_[-.5, np.linspace(0, HIGH - .06, 13), HIGH]):
    r = np.interp(y, [0, .5, HIGH], [.172, .158, .092]) * (.72 if i == 14 else 1); k = np.arange(n) / n * TAU; w = 1 + .025 * np.sin(k * 2 + y * .8) + .016 * np.sin(k * 5 + y * 1.7); rows.append(np.c_[r * w * np.cos(k) + .012 * math.sin(y * .9), np.full(n, y), -r * w * np.sin(k)])
t.add(loft(rows, (False, True)), trunk, ring=n, sharp=60)
t.add(box(-.05, .05, WIRE - .285, WIRE - .165, -ARM - .13, ARM + .13), old, 'z', .012, warp=.004, cut=.4, at=(.085, 0, 0), dense=1.2)
for s in (-1, 1):
    a, b = np.array([.144, WIRE - .73, s * .02]), np.array([.144, WIRE - .22, s * .44]); d = b - a; w = np.array([0, -d[2], d[1]]) / np.linalg.norm(d) * .017; t.add(loft([np.array([q - w, q + w, q + w + (.006, 0, 0), q - w + (.006, 0, 0)]) for q in (a, b)]), zinc)
    t.add(tube([(.085, WIRE - .17, s * ARM), (.085, WIRE - .06, s * ARM)], .011, 6), iron)
    t.add(lathe([(.03, 0), (.047, .004), (.05, .018), (.034, .032), (.031, .044), (.046, .056), (.047, .07), (.03, .082), (.024, .094), (.031, .104), (.029, .118), (.015, .127), (0, .129)], 12), china, ring=12, at=(.085, WIRE - .1, s * ARM), sharp=60, dense=2.)
    t.add(moved(bolt(.012, .012), turn=(0, 0, -TAU / 4)), iron, at=(.149, WIRE - .235, s * .44))
t.add(moved(bolt(.016, .014), turn=(0, 0, -TAU / 4)), iron, at=(.136, WIRE - .225, 0)); t.add(moved(bolt(.014, .012), turn=(0, 0, -TAU / 4)), iron, at=(.15, WIRE - .72, 0))
for y in (HIGH - .2, 5.2): r = float(np.interp(y, [.5, HIGH], [.158, .092])) + .006; t.add(lathe([(r, 0), (r, .035)], 14), zinc, ring=14, at=(.012 * math.sin(y * .9), y, 0))
# What one climbs it by, from higher than one reaches.
for i in range(9): y = 2.6 + i * .46; s = 1 if i % 2 else -1; r = float(np.interp(y, [.5, HIGH], [.158, .092])); t.add(tube([(0, y, s * (r - .02)), (0, y, s * (r + .135)), (0, y + .01, s * (r + .15)), (0, y + .04, s * (r + .155))], .0105, 6), iron)
# Its number goes on these. A wire goes down into the ground.
for s in (-1, 1):
    t.add(box(-.004, .004, -.066, .066, -.1, .1), enamel, 'z', .002, 1, at=(s * .1575, 1.75, 0), dense=2.6)
    for z in (-.089, .089): t.add(moved(bolt(.004, .003), turn=(0, 0, -s * TAU / 4)), iron, at=(s * .1615, 1.75, z))
t.add(tube([(.03, y, -float(np.interp(y, [0, .5, HIGH], [.172, .158, .092])) - .004) for y in (0, 1.2, 2.4, 4, 5.6, HIGH - .3)], .0055, 5), iron)

# ---------------------------------------------------------------- the sign: four boards on two posts, and what holds them together behind
t = Piece('sign', 430); W, Y0, Y1 = .95, .95, 2.05; h = (Y1 - Y0) / 4
for s in (-1, 1):
    k = Y1 + .15 + .02 * s; p, f = box(-.055, .055, -.5, k, -.056, .056); p = [(x, y - (.035 if y > 1 and z > 0 else 0) - (.012 * s * x / .055 if y > 1 else 0), z) for x, y, z in p]
    t.add((p, f), old, 'y', .009, warp=.004, cut=.35, at=(s * (W - .16), 0, -.077), dense=.8)
for i in range(4):
    a, b = rng.uniform(-.02, .006, 2); y = Y0 + i * h; e = (-W - a * .6, W + b * .6, y + .004 + .003 * (i % 2), y + h - .003); t.add(box(*e, -.004, .0175), board, 'x', .0045, 2, cut=.5); t.add(box(*e, -.02, -.004), old, 'x', .003, 1, dense=.7)      # nobody painted the back
    for s in (-1, 1):
        for q in (.25, .75): t.add(moved(lathe([(.0085, 0), (.008, .003), (0, .0045)], 8), turn=(TAU / 4, 0, 0)), iron, at=(s * (W - .16) + .012 * math.sin(i * 5 + q), y + h * q, .0172))

# ---------------------------------------------------------------- one of the numbers: enamelled tin, hung from two nails by its top edge
t = Piece('plate', 700); q = rect(.31, .18, .016, 3); t.add(loft([front(q, z, (0, -.18)) for z in (0., .006)]), enamel, 'x', .0018, 2)
for s in (-1, 1):
    t.add(tube(curve([(s * .24, -.021, .0055), (s * .24, -.012, .013), (s * .24, .008, .013), (s * .24, .022, .006), (s * .24, .02, -.008)], 4), .0024, 6), iron); t.add(moved(lathe([(.0075, 0), (.0072, .002), (0, .0035)], 9), turn=(TAU / 4, 0, 0)), iron, at=(s * .24, .022, .006))
    t.add(moved(lathe([(.009, 0), (.0085, .0012), (.0045, .0014), (.0045, .0004)], 10), turn=(TAU / 4, 0, 0)), iron, at=(s * .24, -.021, .0058))

# ---------------------------------------------------------------- the chair: turned legs, three slats, a seat somebody wove
t = Piece('chair', 560); S = .45
leg = lambda y0, y1, r=.0165: lathe([(r * .7, y0), (r * .82, y0 + .03), (r, y0 + .12), (r * 1.06, (y0 + y1) / 2), (r * .98, y1 - .05), (r * .8, y1 - .012), (r * .55, y1), (0, y1 + .002)], 12)
back = curve([(0, -.1, .012), (0, .2, 0), (0, S, 0), (0, .68, .024), (0, .92, .072)], 4)
for s in (-1, 1):
    t.add(leg(-.1, S + .012), pale, ring=12, at=(s * .188, 0, -.175), sharp=60)
    r = np.interp(np.linspace(0, 1, len(back)), [0, .2, .55, .93, 1], [.0125, .0165, .0175, .0145, .010]); t.add(tube(back, r, 12), pale, ring=12, at=(s * .165, 0, .165), sharp=60)
    for y in (.15, .27): t.add(moved(lathe([(.007, -.17), (.0105, -.1), (.012, 0), (.0105, .1), (.007, .17)], 10), turn=(TAU / 4, 0, 0)), pale, 'z', ring=10, at=(s * .177, y, -.004), sharp=60)
for y, z, w in ((.12, -.175, .188), (.24, -.175, .188), (.2, .165, .165)): t.add(moved(lathe([(.007, -w), (.0105, -w * .6), (.0125, 0), (.0105, w * .6), (.007, w)], 10), turn=(0, 0, TAU / 4)), pale, 'x', ring=10, at=(0, y, z), sharp=60)
for y, tall in ((.585, .058), (.70, .062), (.82, .074)):
    z = float(np.interp(y, [.45, .68, .92], [0, .024, .072])) + .165; t.add(sheet(lambda u, v: ((u - .5) * .322, y + (v - .5) * tall * (1 + .22 * math.sin(u * math.pi)) + (.010 * math.sin(u * math.pi) if v > .5 else 0), z + .026 * math.sin(u * math.pi) + (v - .5) * .012), 8, 2, .009), pale, 'x', .002, 1, sharp=50)


def rush():
    """Four wedges of twisted cord that meet in the middle, each cord over the rail and back."""
    s = Stuff('rush'); f = lambda v: s.sum('ABSOLUTE', v); x, z = f(s.wx), f(s.wz); near = s.sum('MAXIMUM', x, z); other = s.sum('MINIMUM', x, z); row = s.times(near, 1 / .0066); d = s.sum('PINGPONG', row, .5); d = s.times(d, 2)
    twist = s.sum('PINGPONG', s.plus(s.times(other, 95.), s.times(s.sum('FLOOR', row), .37)), .5); h = s.plus(s.sum('SQRT', d), s.times(twist, .4)); n = s.noise('world', 55, 4); w = s.new('ShaderNodeTexWhiteNoise'); w.noise_dimensions = '1D'; s.link(s.sum('FLOOR', row), w.inputs['W'])
    c = s.mix(n, '#a8895a', '#cdb482'); c = s.mix(s.times(w.outputs[0], .45), c, '#8a7046'); c = s.mix(s.step(d, .5, .05), c, '#3a2b18'); c = s.mix(s.step(s.noise('world', 9, 4), .5, .7, 0., .5), c, '#8f8b7c'); return s.done(c, .95, h, .0022)



def seat(u, v):
    x, z = (u - .5) * 2, (v - .5) * 2; e = max(abs(x), abs(z)); sag = -.017 * (1 - x * x) * (1 - z * z); roll_ = -.016 * max(0, (e - .86) / .14) ** 2; return (x * (.2 - .012 * z), S - .004 + sag + roll_, z * .188 - .003)
t.add(sheet(seat, 14, 14, .026), rush(), sharp=70, dense=1.25)

# ---------------------------------------------------------------- where air comes up: a kerb of concrete, and a flue on it with a hat
def kerb(rows, inner=None):
    P = [level(rect(k, k, .012, 1), y) for k, y in rows]; return loft(P, (False, True))
ring_of = lambda r, y, th=.004, w=.03, m=22: lathe([(r, y), (r + w, y), (r + w, y + th), (r, y + th + .001)], m)
t = Piece('collar', 430); t.add(kerb([(.462, -.12), (.455, 0), (.45, .135), (.436, .158), (.43, .16)]), poured, sharp=30)
t.add(ring_of(.158, .16, .007, .055), zinc, sharp=30)
for i in range(6): a = i / 6 * TAU + .3; t.add(bolt(.009, .011), iron, at=(.193 * math.cos(a), .167, .193 * math.sin(a)))

def flue(t, turn=(0, 0, 0), at=(0, 0, 0), about=(0, 0, 0), y0=.055, inside=False):
    k = dict(turn=turn, at=at, about=about); m = 22
    t.add(lathe([(.16, y0), (.16, .19), (.167, .197), (.16, .204), (.16, .40), (.167, .407), (.16, .414), (.16, .585), (.166, .59), (.168, .6), (.163, .606), (.152, .6), (.150, .57)], m), zinc, ring=m, sharp=45, **k)
    t.add(box(-.007, .007, y0, .585, .158, .1655), zinc, 'y', .002, 1, **k)
    t.add(lathe([(.151, .575), (0, .575)], m), dark, ring=m, **k)
    if inside: t.add(lathe([(0, y0 + .012), (.157, y0 + .012)], m), dark, ring=m, **k); t.add(lathe([(.160, y0), (.152, y0), (.152, y0 + .014)], m), zinc, ring=m, **k)
    for i in range(3): a = i / 3 * TAU + .5; c, s = math.cos(a), math.sin(a); o = np.array([-s, 0, c]) * .012; t.add(loft([np.array([p - o, p + o, p + o + np.array([c, 0, s]) * .004, p - o + np.array([c, 0, s]) * .004]) for p in (np.array([c * .167, .50, s * .167]), np.array([c * .167, .62, s * .167]), np.array([c * .205, .72, s * .205]))]), zinc, sharp=60, **k)
    t.add(lathe([(0, .716), (.27, .706), (.298, .698), (.308, .702), (.309, .712), (.300, .720), (.225, .775), (.12, .842), (.045, .876), (.03, .888), (.018, .905), (0, .91)], 40), zinc, ring=40, sharp=35, **k)
t = Piece('flue', 400); flue(t)

# ---------------------------------------------------------------- and the one that is open: cut through as cleanly as paper, and what was over the cut beside it
t = Piece('opened', 430); K, I = .45, .27
outer = kerb([(.462, -.12), (.455, 0), (.45, .135), (.438, .158)]); t.add((outer[0], outer[1][:-1]), poured, sharp=30)
top = lambda x0, x1, z0, z1: box(x0, x1, -.05, .16, z0, z1)
for q in ((-.438, .438, -.438, -I), (-.438, .438, I, .438), (-.438, -I, -I, I), (I, .438, -I, I)): t.add(top(*q), poured, bevel=0)
for a in range(4): t.add(loft([[(-I, y, -I + .0015), (I, y, -I + .0015)] for y in (-.05, .159)], (False, False), False), cutface, turn=(0, a * TAU / 4, 0))
# Iron there was in it, cut with the rest.
for a in range(4):
    for x in (-.17, 0, .17): t.add(moved(moved(lathe([(.0075, 0), (.0072, .0022), (0, .0024)], 8), turn=(TAU / 4, 0, 0)), (x, .085, -I + .0015)), brass, turn=(0, a * TAU / 4, 0))
t.add(box(-I, I, 0, .034, -I, I), dark)
flue(t, turn=(0, 0, TAU / 4 - .055), at=(1.12, -.215, .55), about=(0, .4, 0), y0=.02, inside=True)
slab = lambda y0, y1: box(-.262, .262, y0, y1, -.262, .262)
t.add(slab(0, .17), cutface, bevel=.0015, seg=1, turn=(0, .2, .34), at=(-.86, .04, .36)); t.add(box(-.2615, .2615, .168, .1722, -.2615, .2615), poured, bevel=.001, seg=1, turn=(0, .2, .34), at=(-.86, .04, .36))
for i in range(9): k = rng.uniform(.012, .034); p, f = box(-k, k, -k * .7, k * .7, -k * .8, k * .8); p = np.array(p) * rng.uniform(.6, 1.2, (8, 3)); t.add((p, f), poured, bevel=k * .2, seg=1, turn=tuple(rng.uniform(0, 6, 3)), at=(rng.uniform(-.95, .95), k * .4, rng.uniform(.5, .82) * rng.choice([-1, 1])))

# ---------------------------------------------------------------- stakes, and what hangs from one of them
t = Piece('stake', 640); H = .62; p, f = box(-.0215, .0215, -.25, H - .075, -.0165, .0165); t.add((p, f), sawn, 'y', .003, 1, warp=.0015, cut=.25)
t.add(loft([level(rect(a, b, .004, 1), y) for a, b, y in ((.0215, .0165, H - .075), (.0222, .0172, H - .02), (.0255, .0205, H - .006), (.023, .018, H), (.014, .01, H + .002))]), red, sharp=50, dense=1.2)
t.add(tube([(.026 * math.cos(a), H - .1 + .0035 * math.sin(a * 2) + k * .005, .021 * math.sin(a)) for k in range(2) for a in np.linspace(0, TAU, 11)], .0024, 5), hemp)
t = Piece('label', 1500)
t.add(sheet(lambda u, v: ((u - .5) * .11, -.17 + v * .17, .0008 + .004 * math.sin(u * 3.3 + .4) * (1 - v) ** 2 * 0 + .0), 4, 6, .0016), card, 'y')
t.add(moved(lathe([(.0075, 0), (.0072, .0012), (.0042, .0014), (.0038, .0002)], 14), turn=(TAU / 4, 0, 0)), brass, at=(0, -.013, .0009))
t.add(tube(curve([(-.001, -.013, .0035), (.006, .008, .006), (.004, .04, .001), (0, .055, -.02)], 5), .0014, 5), hemp); t.add(tube(curve([(.001, -.013, -.003), (-.006, .012, .0), (-.003, .042, -.004), (0, .055, -.02)], 5), .0014, 5), hemp)

# ---------------------------------------------------------------- the telephone: a cast box on the side of a post, under a hood, with its two bells
t = Piece('box', 950); w, y0, y1 = .125, -.205, .19
q = lambda k, z, o=0.: front(rect(w - k, (y1 - y0) / 2 - k, .022, 4), z, (0, (y0 + y1) / 2))
t.add(loft([q(0, -.006), q(0, .088)], (True, False)), cast, sharp=50); t.add(loft([q(.003, .088), q(.003, .092)], (False, False)), dark); t.add(loft([q(-.002, .092), q(-.002, .118), q(.004, .126), q(.012, .1285)], (True, True)), cast, sharp=50)
# a raised rim on its door, hinges, and a lock
t.add(tube(np.vstack([front(rect(w - .02, .175, .014, 4), .1285, (0, -.0075))]), .0028, 6, cap='loop'), cast)
for y in (.115, -.13): t.add(lathe([(.0075, -.026), (.0085, -.024), (.0085, .024), (.0075, .026), (0, .027)], 10), cast, ring=10, at=(-w - .003, y, .09))
t.add(moved(lathe([(.012, 0), (.012, .004), (.009, .006), (0, .006)], 14), turn=(TAU / 4, 0, 0)), brass, at=(.088, -.045, .1275)); t.add(box(-.0012, .0012, -.005, .005, 0, .0068), dark, at=(.088, -.045, .1275))
# hood
hood = lambda y, th: [np.array([(x, y + .012 * (1 - (x / .158) ** 2) - d, z) for x in np.linspace(-.158, .158, 9)] + [(x, y + .012 * (1 - (x / .158) ** 2) - d - th, z) for x in np.linspace(.158, -.158, 9)]) for z, d in ((-.012, -.012), (.06, -.003), (.17, .012), (.196, .02), (.199, .031))]
t.add(loft(hood(.216, .008)), cast, 'z', bevel=.0015, seg=1, sharp=40)
# the bells on it, and what strikes them
for x in (-.056, .056):
    t.add(lathe([(.012, 0), (.012, .014)], 10), iron, at=(x, .223, .082)); t.add(lathe([(.046, 0), (.0475, .003), (.0455, .013), (.037, .028), (.022, .038), (.008, .0415), (0, .042)], 26), brass, ring=26, at=(x, .236, .082), sharp=60); t.add(bolt(.0055, .008), iron, at=(x, .277, .082))
t.add(tube([(0, .222, .075), (0, .262, .079)], .0022, 6), iron); t.add(lathe([(0, -.008), (.006, -.0055), (.008, 0), (.006, .0055), (0, .008)], 10), brass, at=(0, .265, .0795))
# the fork the handset lies in
for s in (-1, 1): t.add(tube(curve([(s * .012, .078, .127), (s * .02, .08, .150), (s * .034, .088, .172), (s * .036, .104, .186), (s * .034, .118, .184)], 4), .0052, 8), brass)
t.add(moved(lathe([(.026, 0), (.026, .004), (.018, .008), (.012, .012), (0, .012)], 18), turn=(TAU / 4, 0, 0)), brass, at=(0, .078, .1285), ring=0)
# where a voice would come out, a card nobody filled in, and a crank
for i in range(5): t.add(box(-.045 + .006 * abs(i - 2), .045 - .006 * abs(i - 2), -.0022, .0022, 0, .0012), dark, at=(0, -.118 - i * .0105, .1283))
t.add(moved(lathe([(.019, 0), (.019, .008), (.011, .012), (.009, .03), (0, .031)], 16), turn=(0, 0, -TAU / 4)), iron, at=(w, -.02, .05)); t.add(tube(curve([(w + .026, -.02, .05), (w + .034, -.045, .05), (w + .034, -.085, .05)], 4), .0055, 8), iron); t.add(moved(lathe([(.006, 0), (.0105, .008), (.012, .022), (.009, .034), (0, .036)], 14), turn=(0, 0, -TAU / 4)), bakelite, at=(w + .036, -.085, .05), ring=14)
# down into the ground, and two bands round the post
t.add(tube([(-.06, y0 + .004, .045), (-.06, -.3, .045), (-.055, -.42, .02), (-.05, -.6, -.012), (-.05, -1.5, -.02)], .0115, 9), zinc, dense=.35); t.add(lathe([(.017, 0), (.017, .02), (.013, .024)], 8), iron, at=(-.06, y0 - .02, .045))
for y in (-.15, .13): t.add(lathe([(.1625, 0), (.166, .001), (.166, .027), (.1625, .028)], 20), zinc, ring=20, at=(0, y, -.155), dense=.4)

t = Piece('handset', 1500)
grip = curve([(0, .088, .010), (0, .06, -.0), (0, .02, -.0045), (0, -.02, -.0045), (0, -.06, 0), (0, -.088, .010)], 4); r = np.interp(np.linspace(0, 1, len(grip)), [0, .18, .5, .82, 1], [.0150, .0125, .0140, .0125, .0150]); t.add(tube(grip, r, 14, 1.18), bakelite, ring=14, sharp=70)
for s, a in ((1, .27), (-1, -.27)):
    cup = [(0, -.024), (.012, -.0235), (.021, -.019), (.0265, -.009), (.0275, .002), (.0290, .0035), (.0315, .006), (.0320, .017), (.0305, .021), (.0265, .0225), (.022, .0195), (.0, .0185)]; t.add(moved(lathe(cup, 24), turn=(TAU / 4 + a, 0, 0)), bakelite, at=(0, s * .1, .0135), ring=0, sharp=45)
    for i in range(7): b = i / 6 * TAU; o = (0, 0) if i == 6 else (.0105 * math.cos(b), .0105 * math.sin(b)); t.add(moved(moved(lathe([(.0022, 0), (0, .0002)], 7), (o[0], .0190, o[1])), turn=(TAU / 4 + a, 0, 0)), dark, at=(0, s * .1, .0135))
# its cord, down and round to the bottom of the box
cord = curve([(0, -.122, .002), (.004, -.15, .012), (.022, -.24, .022), (.052, -.32, -.012), (.075, -.31, -.075), (.07, -.235, -.12), (.07, -.212, -.12)], 5); t.add(tube(cord, .0042, 7), cloth, ring=7, dense=.6)
t.add(lathe([(.0055, -.012), (.007, 0), (.0065, .012)], 10), bakelite, at=(0, -.125, .003))

if __name__ == '__main__': bake(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1024)
