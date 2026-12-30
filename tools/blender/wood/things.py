"""What four people left in the wood, and what they found there. Each stands on the origin of its place (src/world/forest/Hidden.ts)."""
from shape import *

PI = math.pi
def nails(t, at, z, seed=0):
    for x, y in at: t.add(nail(), 'iron', (x + swing(seed + x, .006), y + swing(seed + y, .006), z))
def stick(t, a, b, r, stuff='pole', seed=0, r1=None, **k): m = (A(*a) + A(*b)) / 2; t.add(pole([a, m + A(swing(seed, .02), 0, swing(seed + 1, .02)), b], r, r1 or r * .85, seed, **k), stuff, along='y' if abs(b[1] - a[1]) > max(abs(b[0] - a[0]), abs(b[2] - a[2])) else None)

# ---------------------------------------------------------------- planks to write on
SIGNS = {'dial': 2.1, 'hide': 1.2, 'mounds': 1.6, 'pond': 1.3, 'front': 1.8, 'hole': 1.5}
for i, (k, wide) in enumerate(SIGNS.items()):
    t = Piece(f'sign_{k}'); s = 10 * i + 3
    stick(t, (.01, -.25, -.058), (swing(s, .03), 1.50 + .05 * rnd(s), -.058), .043, seed=s, sides=9)
    for j, (y, lean, more, back) in enumerate(((1.36, .010, .02, 0), (1.13, -.012, -.03, 0))): t.add(board(wide + .16, .214, .030, s + j, max(6, int(wide * 5)), .55), 'old', (more, y, -.004), (0, 0, lean)); nails(t, [(-.012, y + .055), (.014, y - .05)], .011, s + j)
    t.add(board(.36, .07, .026, s + 5, 3), 'old', (-wide * .30, 1.245, -.032), (0, 0, PI / 2)); t.add(board(.36, .07, .026, s + 6, 3), 'old', (wide * .30, 1.245, -.032), (0, 0, PI / 2 + .04))
    for e in (-1, 1): nails(t, [(e * wide * .30, 1.36), (e * wide * .30, 1.13)], .011, s + e)
    t.add(stone((.10, .07, .09), s, 2), 'stone', (.12, .02, -.02)); t.add(stone((.08, .06, .10), s + 1, 2), 'stone', (-.08, .01, .06)); t.add(stone((.09, .06, .08), s + 2, 2), 'stone', (-.02, .01, -.17))

# ---------------------------------------------------------------- the tower, what is missing from it, and where they slept
t = Piece('rung'); stick(t, (0, 0, -.31), (0, .004, .31), .036, 'peeled', 61, sides=12, step=.07, knots=2); 
for e in (-1, 1): t.add(lash((0, 0, e * .235), (0, 0, 1), .024, 3, 5 + e, .005), 'rope')
# a tin with its sides cut out and the end of a candle in it, and what it hangs from: a stake that was bent while it was green, and a peg in a trunk. Its origin is where it hangs
t = Piece('lamp'); t.add(tube(curve([(-.052, -.115, 0), (-.05, -.05, 0), (-.016, -.004, 0), (.016, -.004, 0), (.05, -.05, 0), (.052, -.115, 0)], 5), .0035, 6), 'iron')
t.add(lathe([(.002, -.095), (.022, -.097), (.026, -.112), (.076, -.142), (.080, -.148), (.074, -.150), (.02, -.122), (.002, -.120)], 16), 'iron'); t.add(lathe([(.002, -.352), (.070, -.352), (.074, -.346), (.074, -.318), (.070, -.316), (.069, -.340), (.002, -.341)], 16), 'iron')
for k in range(6): a = k * TAU / 6 + .2; t.add(moved(board(.182, .017, .003, 500 + k, 4, .3), (0, 0, 0), (0, 0, PI / 2)), 'iron', (math.cos(a) * .0705, -.236, math.sin(a) * .0705), (0, PI / 2 - a, 0))
t.add(lathe([(.074, -.232), (.0765, -.230), (.0765, -.222), (.074, -.220)], 16), 'iron')
t.add(lathe([(.002, -.262), (.017, -.263), (.0225, -.268), (.024, -.285), (.0235, -.318), (.031, -.334), (.040, -.341), (.002, -.341)], 12), 'china'); t.add(tube([(0, -.264, 0), (.001, -.254, 0), (.004, -.247, .001)], .0022, 5), 'char')
t = Piece('crook'); P = curve([(.02, -.35, 0), (-.015, .5, .015), (.01, 1.2, -.01), (0, 1.74, 0), (.05, 1.98, .005), (.18, 2.07, 0), (.31, 2.03, 0), (.385, 1.94, 0)], 7); t.add(tube(P, [.034 - .020 * k / (len(P) - 1) for k in range(len(P))], 9), 'pole', along='y')
t.add(lash((.005, 1.30, -.008), (0, 1, 0), .024, 4, 3, .005), 'rope'); stick(t, (.0, 1.12, -.01), (-.10, 1.33, .03), .011, seed=521, sides=6, knots=0); t.add(tube(curve([(.352, 1.99, 0), (.360, 1.955, .012), (.36, 1.925, 0), (.348, 1.955, -.010), (.350, 1.992, 0)], 4), .0035, 5), 'rope')
for k, (x, z) in enumerate(((.09, .03), (-.07, .06), (-.02, -.09), (.05, -.07))): t.add(stone((.075, .06, .07), 530 + k, 2), 'stone', (x, .01, z))
t = Piece('peg'); t.add(pole([(-.16, -.015, 0), (.08, .01, .006), (.22, .035, 0), (.34, .095, 0)], .019, .012, 541, sides=8, step=.07, knots=1), 'pole', along='x'); t.add(tube(curve([(.235, .055, 0), (.24, .02, .012), (.24, -.006, 0), (.232, .02, -.010), (.233, .056, 0)], 4), .0035, 5), 'rope')
t = Piece('tower'); leg = lambda x, z, y: A(x * (.95 - .35 * (y + .2) / 5.3), y, z * (.95 - .35 * (y + .2) / 5.3))
for i, (x, z) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))): stick(t, leg(x, z, -.35), leg(x, z, 5.18), .083, seed=71 + i, r1=.058, sides=11, knots=6)
def cross(a, b, s): stick(t, a, b, .042, seed=s, sides=8); [t.add(lash(q, b - a, .044, 4, s + n), 'rope') for n, q in enumerate((a + (b - a) * .035, b - (b - a) * .035))]
out = lambda p, x, z: p + A(x, 0, z)
cross(out(leg(-1, -1, .5), 0, -.085), out(leg(1, -1, 2.75), 0, -.085), 81); cross(out(leg(1, -1, .6), 0, -.15), out(leg(-1, -1, 2.7), 0, -.15), 82); cross(out(leg(1, 1, .5), 0, .085), out(leg(-1, 1, 2.75), 0, .085), 83); cross(out(leg(1, -1, .55), .085, 0), out(leg(1, 1, 2.8), .085, 0), 84)
for i, z in enumerate((-.80, .80)): cross(A(-.95, 2.99, z), A(.92, 3.0, z), 86 + i)
for k in range(9): t.add(board(1.72 + swing(k, .10), .152, .03, 91 + k, 6), 'old', (-.66 + k * .167, 3.085, swing(k + 9, .04)), (PI / 2, 0, 0) if 0 else (0, PI / 2 + swing(k, .02), 0)) if 0 else t.add(moved(board(1.72 + swing(k, .10), .152, .03, 91 + k, 6), (0, 0, 0), (PI / 2, 0, 0)), 'old', (-.66 + k * .167, 3.085, swing(k + 9, .04)), (0, PI / 2 + swing(k, .02), 0))
# to sit on, against the back
t.add(moved(board(1.28, .30, .032, 111, 6), (0, 0, 0), (PI / 2, 0, 0)), 'old', (-.35, 3.52, 0), (0, PI / 2, 0))
for z in (-.5, .5): t.add(board(.42, .24, .03, 112 + z, 3), 'old', (-.35, 3.30, z), (0, 0, PI / 2))
for j, y in enumerate((3.74, 4.02)):
    t.add(board(1.46, .13, .024, 121 + j, 6), 'old', (.70 - .03 * j, y, 0), (0, PI / 2, swing(j, .03))); 
    for e in (-1, 1): t.add(board(1.42, .13, .024, 125 + j + e, 6), 'old', (0, y + swing(j + e, .02), e * (.725 - .02 * j)), (0, 0, swing(j * 3 + e, .035))); [t.add(nail(), 'iron', (x, y + .02, e * (.725 - .02 * j) + e * .012), (0, 0 if e > 0 else PI, 0)) for x in (-.62, .62)]
for i, x in enumerate((-.62, .60)): stick(t, (x, 5.13 + (-.09 if x > 0 else .10), -.98), (x, 5.13 + (-.09 if x > 0 else .10), .98), .038, seed=131 + i, sides=8)
for k in range(8): t.add(moved(board(2.06 + swing(k, .14), .27, .02, 135 + k, 6, 1.6), (0, 0, 0), (PI / 2, 0, 0)), 'old', (-.98 + k * .262, 5.335 - k * .040 + .014 * (k % 2), swing(k + 5, .05)), (0, PI / 2 + swing(k, .025), 0))
for e in (-.27, .27): stick(t, (-1.80, -.18, e), (-.70, 3.67, e), .038, seed=151 + e * 10, r1=.032, sides=9, knots=4)
for k in range(1, 10):
    if k in (3, 4): continue
    u = k / 10; p = A(-1.75 + u, 3.5 * u, 0); stick(t, p + A(-.03, 0, -.33), p + A(-.03, swing(k, .02), .33), .024, 'fresh' if k == 7 else 'pole', 161 + k, sides=8, step=.12, knots=1)
    for e in (-1, 1): t.add(lash(p + A(-.012, 0, e * .27), (1, 3.5, 0), .043, 3, k + e, .0055), 'rope')
for k in (3, 4):  # what held them
    u = k / 10; p = A(-1.75 + u, 3.5 * u, 0); t.add(lash(p + A(-.004, 0, .27), (1, 3.5, 0), .036, 2, k, .0055), 'rope')
t = Piece('camp')
for k in range(11): a = k * TAU / 11; t.add(stone((.125 + .04 * rnd(k), .095 + .03 * rnd(k + 5), .11 + .03 * rnd(k + 9)), 201 + k, 2), 'stone', (math.cos(a) * .47, .03, math.sin(a) * .47), (0, k * 2., 0))
t.add(heap(.44, .06, .44, 7, 24, 6, .4), 'ash', (0, .015, 0))
for k in range(6): a = k * 1.08; stick(t, (math.cos(a) * .36, .04 + .02 * (k % 2), math.sin(a) * .36), (-math.cos(a + .4) * .16, .11 + .02 * k, -math.sin(a + .4) * .16), .036, 'char', 221 + k, sides=7, step=.1, knots=1)
for e in (-1, 1): stick(t, (e * .62, -.15, 0), (e * .60, .82, .01), .024, seed=231 + e, sides=7); stick(t, (e * .60, .76, 0), (e * .67, .92, .03), .015, seed=233 + e, sides=6, knots=0); stick(t, (e * .60, .76, 0), (e * .53, .93, -.02), .016, seed=236 + e, sides=6, knots=0)
stick(t, (-.80, .845, 0), (.84, .83, .01), .019, seed=239, sides=7)
t.add(lathe([(.002, 0), (.085, 0), (.098, .012), (.105, .15), (.111, .155), (.104, .158), (.098, .15), (.092, .015), (.002, .012)], 20), 'iron', (.12, .50, .005)); t.add(tube(curve([(.12 - .104, .645, .005), (.05, .77, .005), (.12, .82, .005), (.19, .77, .005), (.12 + .104, .645, .005)], 5), .004, 6), 'iron')
# four to sit on
for k in range(4):
    a = .5 + k * PI / 2; c = A(math.cos(a), 0, math.sin(a)) * 1.35; d = A(-math.sin(a), 0, math.cos(a)); l = .36 + .10 * rnd(k); stick(t, c - d * l + A(0, .12, 0), c + d * l + A(0, .125, 0), .145, seed=241 + k, sides=14, step=.12, knots=2)

# ---------------------------------------------------------------- nine who are not there
for k in range(3): Piece(f'mound_{k}').add(heap(.66, .30, 1.04, 301 + k, 56, 20, 1.5), 'grave', along='z')
for k in range(2):
    t = Piece(f'open_{k}'); t.add(heap(.60, .40, 1.0, 321 + k, 52, 18, 2.2), 'dug', (.86, -.01, .10)); n = 40; L = []
    for r, y in ((1.40, -.03), (1.20, .07), (1.03, .105), (.93, .075), (.82, .032), (.60, .018), (.30, .016)): L.append([(math.cos(i / n * TAU) * .44 * r * (1 + .07 * bump((math.cos(i / n * TAU), math.sin(i / n * TAU), r), 2.4, k)), y + .022 * bump((i, r * 3, 0), .9, k), math.sin(i / n * TAU) * .78 * r * (1 + .05 * bump((math.cos(i / n * TAU), 4, math.sin(i / n * TAU)), 2.4, k))) for i in range(n)])
    P, F = loft(L[:5], (False, False)); t.add((P, F), 'dug', along='z'); P, F = loft(L[4:], (False, True)); t.add((P, F), 'pit', along='z')
    for i in range(16): a = i * .39 + k; e = 1.0 + .25 * rnd(i); t.add(stone((.05 + .05 * rnd(i), .04, .05 + .04 * rnd(i + 7)), 341 + i + 20 * k, 1, 2), 'dug' if i % 3 else 'stone', (math.cos(a) * .47 * e, .08, math.sin(a) * .82 * e))
for k in range(3):
    t = Piece(f'head_{k}'); w, h = (.21, .19, .235)[k], (.60, .52, .68)[k]; t.add(slab(w, h, .062, 361 + k), 'stone', (0, 0, 0), ((.10, -.07, .05)[k], 0, (.05, -.08, .03)[k]))

# ---------------------------------------------------------------- what holds the water back
t = Piece('sluice')
for i, x in enumerate((-.42, .42)): t.add(board(1.75, .15, .14, 401 + i, 7), 'dark', (x, .43, 0), (0, 0, PI / 2)); t.add(moved(board(.24, .21, .035, 403 + i, 3), (0, 0, 0), (PI / 2, 0, 0)), 'old', (x, 1.325, 0), (0, swing(i, .1), 0))
t.add(board(1.18, .15, .16, 405, 5), 'dark', (0, 1.18, 0)); t.add(board(1.02, .10, .12, 406, 5), 'dark', (0, .40, -.02))
for k in range(5): t.add(board(.80, .156, .042, 411 + k, 5, .8), 'dark', (0, .02 + k * .160, -.062), (0, 0, swing(k, .008)))
for x in (-.24, .24): t.add(box(x - .024, x + .024, -.04, .72, -.036, -.026), 'iron', bevel=.002); [t.add(lathe([(.016, 0), (.015, .008), (.006, .012), (0, .012)], 8, axis='z'), 'iron', (x, .03 + j * .160, -.026)) for j in range(5)]
t.add(lathe([(.021, .55)] + [q for j in range(24) for q in ((.021, .60 + j * .026), (.026, .613 + j * .026))] + [(.021, 1.23), (.0, 1.23)], 12), 'iron', (0, 0, .0)); t.add(box(-.055, .055, .50, .60, -.05, .045), 'iron', bevel=.006)
for s in (-1, 1): t.add(box(-.085 if s < 0 else .055, -.055 if s < 0 else .085, 1.10, 1.26, -.095, .095), 'iron', bevel=.004)
t.add(box(-.083, .083, 1.103, 1.257, .088, .098), 'iron', bevel=.004); t.add(lathe([(.050, .095), (.050, .115), (.038, .122), (.038, .10)], 18, axis='z'), 'iron', (0, 1.18, 0))
for x, z in ((-.66, .1), (.62, -.05), (.56, .20)): t.add(stone((.20, .15, .17), 421 + x * 10, 2), 'stone', (x, .02, z))
t = Piece('wheel'); R = .27; t.add(tube([(R * math.cos(a), R * math.sin(a), 0) for a in np.arange(40) / 40 * TAU], .019, 10, cap='loop'), 'iron')
for k in range(5):
    a = k * TAU / 5; c, s = math.cos(a), math.sin(a); L = []
    for r, w, h in ((.028, .021, .013), (.09, .0145, .010), (.18, .012, .009), (.262, .019, .012)): L.append([(r * c - v * s, r * s + v * c, z) for v, z in ((-w, -h), (w, -h), (w, h), (-w, h))])
    t.add(bevelled(*loft(L), .004, 1), 'iron')
t.add(lathe([(.0, -.17), (.024, -.17), (.024, -.03), (.044, -.026), (.047, .022), (.036, .032), (.020, .034), (.020, .050), (.0, .052)], 16, axis='z'), 'iron'); t.add(lathe([(.030, .034), (.030, .050), (.0, .051)], 6, axis='z'), 'iron')
t.add(lathe([(.012, 0), (.014, .02), (.016, .05), (.017, .085), (.010, .10), (0, .102)], 12, axis='z'), 'old', (R * math.cos(.94), R * math.sin(.94), .012))

# ---------------------------------------------------------------- a lid at the bottom of the pond
t = Piece('hatch'); n = 4
for x0, x1, z0, z1 in ((-.90, .90, -.90, -.70), (-.90, .90, .70, .90), (-.90, -.70, -.70, .70), (.70, .90, -.70, .70)):
    P, F = bevelled(*box(x0, x1, -.30, .105, z0, z1), .018, 2); P = np.array([p + .010 * A(bump(p, 5), bump(p, 5, 2), bump(p, 5, 3)) for p in P]); t.add((P, F), 'concrete')
t.add(box(-.695, .695, .07, .118, -.695, .695), 'iron', bevel=.007); t.add(box(-.60, .60, .118, .134, -.60, .60), 'iron', bevel=.005, along='x')
for a in np.arange(28): x, z = ((-.645, .645)[a % 2], -.60 + (a // 4) * .20) if a % 4 < 2 else (-.60 + (a // 4) * .20, (-.645, .645)[a % 2]); t.add(lathe([(.020, 0), (.019, .008), (.012, .015), (0, .017)], 9), 'iron', (x, .118, z))
for x in (-.42, .42):
    t.add(tube([(x - .11, .150, -.70), (x + .11, .150, -.70)], .026, 12), 'iron'); t.add(tube([(x - .125, .150, -.70), (x + .125, .150, -.70)], .012, 8), 'iron')
    t.add(box(x - .035, x + .035, .118, .142, -.70, -.40), 'iron', bevel=.004); [t.add(box(x + e - .03, x + e + .03, .10, .128, -.88, -.70), 'iron', bevel=.004) for e in (-.072, .072)]
t.add(tube([(.13 * math.cos(a), .158 + .012 * math.sin(a), .40 + .13 * math.sin(a)) for a in np.arange(26) / 26 * TAU], .014, 9, cap='loop'), 'iron')
for e in (-1, 1): t.add(tube(curve([(e * .035, .13, .27), (e * .035, .165, .27), (e * .012, .178, .27), (0, .178, .27)], 4), .011, 8), 'iron')
t.add(lathe([(.045, .134), (.045, .142), (.030, .144), (.030, .136)], 16), 'iron', (.42, 0, .42)); t.add(lathe([(.030, .1355), (0, .1355)], 16), 'hollow', (.42, 0, .42))

# ---------------------------------------------------------------- a house, from the front; and what is behind it
DOOR, HALF, WALL, TOP = (.46, 2.1), 5., 3.1, 5.3
t = Piece('house'); slope = (TOP - WALL) / HALF
def run(x0, x1, y, s):
    """Boards end where there is something to nail them to."""
    x = x0; cuts = [x0] + [q for q in (x0 + (x1 - x0) * u for u in (.38 + .3 * rnd(s),)) if x1 - x0 > 2.4] + [x1]
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        gone = rnd(s * 1.7 + i) 
        if gone < .035 and b - a < 3.2: continue
        lean = swing(s + i, .004) + (swing(s, .05) if gone > .97 else 0); t.add(board(b - a - .006, .268, .019, s * 3 + i, max(3, int((b - a) / .5)), .55), 'white', ((a + b) / 2, y, .030), (-.062, 0, lean))
        nails(t, [(q, y - .085) for q in (a + .06, b - .06)], .044, s + i)
windows = ((-2.75, 1.55, .52, .66), (2.75, 1.55, .52, .66), (0, 3.55, .40, .42)); row = 0; y = .13
while y < TOP - .12:
    row += 1; w = HALF if y < WALL else max(.1, (TOP - y - .03) / slope); spans = [(-w, w)]
    for cx, cy, a, b in windows + ((0, DOOR[1] / 2, DOOR[0], DOOR[1] / 2),):
        if abs(y - cy) < b + .10: spans = [q for x0, x1 in spans for q in (((x0, cx - a - .04), (cx + a + .04, x1)) if x0 < cx < x1 else ((x0, x1),))]
    for i, (x0, x1) in enumerate(spans):
        if x1 - x0 > .15: run(x0, x1, y, 500 + row * 7 + i)
    y += .235
# behind the boards: what they are nailed to, and one from inside where one of them is gone
t.add(board(1.80, .33, .018, 599, 6, .6), 'old', (1.37, 1.305, .000))
for i, x in enumerate(np.arange(-4.9, 5, .70)):
    h = WALL + (HALF - abs(x)) * slope - .14
    if abs(x) > DOOR[0] + .12: t.add(board(h, .095, .05, 601 + i, 5), 'old', (x, h / 2 - .02, -.035), (0, PI / 2, PI / 2) if 0 else (0, 0, PI / 2))
for j, y in enumerate((.05, 2.30, 3.05)):
    for e in (-1, 1): t.add(board(HALF - .55, .10, .05, 621 + j + e, 6), 'old', (e * (HALF + .55) / 2, y, -.078))
for e in (-1, 1): t.add(board(math.hypot(HALF, TOP - WALL), .12, .05, 631 + e, 7), 'old', (e * HALF / 2, (WALL + TOP) / 2 - .10, -.08), (0, 0, -e * math.atan(slope)))
def framed(cx, cy, a, b, s):
    t.add(box(cx - a, cx + a, cy - b, cy + b, -.006, .004), 'pane')
    for e in (-1, 1): t.add(board(2 * b + .02, .05, .03, s + e, 3, .3), 'trim', (cx + e * (a - .025), cy, .020), (0, 0, PI / 2)); t.add(board(2 * a, .05, .03, s + 3 + e, 3, .3), 'trim', (cx, cy + e * (b - .025), .020))
    t.add(board(2 * b, .028, .028, s + 6, 3, .3), 'trim', (cx, cy, .018), (0, 0, PI / 2)); t.add(board(2 * a, .028, .028, s + 7, 3, .3), 'trim', (cx, cy + b * .05, .018))
    for e in (-1, 1): t.add(board(2 * b + .12, .115, .038, s + 8 + e, 4, .5), 'trim', (cx + e * (a + .055), cy, .055), (0, 0, PI / 2))
    t.add(board(2 * a + .34, .13, .045, s + 11, 4, .5), 'trim', (cx, cy + b + .075, .058)); t.add(moved(board(2 * a + .36, .15, .045, s + 12, 4, .5), (0, 0, 0), (PI / 2 - .12, 0, 0)), 'trim', (cx, cy - b - .06, .075))
    for k, u in enumerate((-.62, -.05, .55)):
        l = 2 * a + .34 + .16 * rnd(s + k); r = (.09, -.06, .04)[k] * (1 if cx < 0 else -1); t.add(board(l, .175 + .03 * rnd(s + k * 2), .026, s + 20 + k, 5, 1.3), 'old', (cx + swing(s + k, .04), cy + u * b, .093 + .003 * k), (0, 0, r)); nails(t, [(cx + e * (a + .06), cy + u * b + e * (a + .06) * r + d) for e in (-1, 1) for d in (-.04, .04)], .108 + .003 * k, s + k)
for i, q in enumerate(windows): framed(*q, 641 + 40 * i)
# round the door, and what one steps on
for e in (-1, 1): t.add(board(DOOR[1] + .02, .125, .05, 771 + e, 5, .5), 'trim', (e * (DOOR[0] + .068), DOOR[1] / 2, .050), (0, 0, PI / 2)); t.add(box(*sorted((e * DOOR[0], e * (DOOR[0] + .035))), 0, DOOR[1] + .03, -.165, .06), 'trim', bevel=.003); t.add(board(WALL + .05, .15, .045, 775 + e, 6, .5), 'trim', (e * (HALF - .03), WALL / 2, .055), (0, 0, PI / 2))
t.add(box(-DOOR[0], DOOR[0], DOOR[1] - .0, DOOR[1] + .035, -.165, .06), 'trim', bevel=.003); t.add(board(2 * DOOR[0] + .40, .15, .055, 779, 4, .5), 'trim', (0, DOOR[1] + .10, .055)); t.add(moved(board(2 * DOOR[0] + .50, .14, .03, 780, 4, .5), (0, 0, 0), (PI / 2 + .10, 0, 0)), 'trim', (0, DOOR[1] + .19, .085)); t.add(box(-DOOR[0], DOOR[0], -.02, .018, -.165, .07), 'old', bevel=.004)
P, F = stone((.86, .13, .46), 781, 3, 7, .06); t.add((P, F), 'stone', (0, .03, .50)); P, F = stone((.60, .10, .30), 782, 3, 7, .06); t.add((P, F), 'stone', (.10, .01, 1.12), (0, .15, 0))
# where a roof would start
for e in (-1, 1):
    L = math.hypot(HALF, TOP - WALL) + .28; m = A(e * (HALF / 2 + .06), (WALL + TOP) / 2 + .02, 0); a = -e * math.atan(slope); t.add(board(L, .19, .04, 791 + e, 9, .5), 'trim', m + A(0, 0, .085), (0, 0, a)); t.add(moved(board(L, .34, .03, 793 + e, 9, .7), (0, 0, 0), (PI / 2, 0, 0)), 'old', m + A(e * .035, .095, -.02), (0, 0, a))
    for r in range(2):
        for k in range(int(L / .20)): u = -L / 2 + .10 + k * .20; c, s = math.cos(a), math.sin(a); 
        for k in range(int(L / .20)):
            u = -L / 2 + .10 + k * .20
            if rnd(k * 3 + r + e) < .09: continue
            t.add(moved(board(.24, .19, .012, 800 + k + 40 * r, 2, 1.1), (0, 0, 0), (PI / 2 + (.10 if r else .07), 0, 0) if 0 else (0, 0, 0)), 'dark', m + A(e * .035 + u * math.cos(a) - .125 * math.sin(a), .095 + u * math.sin(a) + .125 * math.cos(a) + .008 * r, -.10 + .15 * r), (PI / 2, 0, 0) if 0 else (PI / 2 + swing(k, .05), 0, a)) if 0 else t.add(moved(moved(board(.24, .19, .012, 800 + k + 40 * r, 2, 1.1), (0, 0, 0), (0, 0, PI / 2)), (0, 0, 0), (PI / 2 - .05, 0, swing(k, .03))), 'dark', m + A(e * .035 + u * math.cos(a) - .13 * math.sin(a), .095 + u * math.sin(a) + .13 * math.cos(a) - .10 + .010 * r, -.10 + .16 * r), (0, 0, a))
# and what keeps it from falling over
for i, x in enumerate((-4.5, -2.45, 2.45, 4.5)):
    stick(t, (x, -.22, -2.32), (x, 2.78, -.06), .058, seed=901 + i, sides=9, knots=4); stick(t, (x, .72, -1.62), (x, .86, -.06), .036, seed=905 + i, sides=8); t.add(lash((x, .74, -1.58), (0, 3, 2.26), .058, 5, i), 'rope'); stick(t, (x + .09, -.28, -2.26), (x + .07, .42, -2.40), .036, 'dark', 909 + i, sides=7, knots=0); t.add(stone((.20, .13, .17), 913 + i, 2), 'stone', (x - .16, .02, -2.36))
# what opens. Its hinge is the origin, and it goes along x
t = Piece('leaf'); w, h = DOOR[0] * 2, DOOR[1]
for x0, x1 in ((.008, .125), (w - .125, w - .008)): t.add(box(x0, x1, .012, h - .014, -.022, .022), 'door', bevel=.004)
for y0, y1 in ((.012, .22), (.86, 1.04), (h - .15, h - .014)): t.add(box(.125, w - .125, y0, y1, -.0215, .0215), 'door', bevel=.003, along='x')
t.add(box(w / 2 - .05, w / 2 + .05, .22, h - .15, -.0212, .0212), 'door', bevel=.003)
for x0, x1 in ((.125, w / 2 - .05), (w / 2 + .05, w - .125)):
    for y0, y1 in ((.22, .86), (1.04, h - .15)):
        c = ((x0 + x1) / 2, (y0 + y1) / 2); a, b = (x1 - x0) / 2, (y1 - y0) / 2; ring = lambda k, z: [(c[0] + u * (a - k), c[1] + v * (b - k), z) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for s in (-1, 1): P, F = loft([ring(-.002, s * .010), ring(.012, s * .017), ring(.018, s * .009), ring(.030, s * .009), ring(.055, s * .017)], (False, True)); t.add((P, F), 'door', along='y')
for s in (-1, 1):
    t.add(box(w - .098, w - .052, .93, 1.13, *sorted((s * .022, s * .0255))), 'brass', bevel=.001); t.add(lathe([(.020, .0255), (.013, .032), (.010, .045), (.017, .052), (.027, .064), (.028, .074), (.020, .084), (0, .087)], 20, axis='z') if s > 0 else moved(lathe([(.020, .0255), (.013, .032), (.010, .045), (.017, .052), (.027, .064), (.028, .074), (.020, .084), (0, .087)], 20, axis='z'), (0, 0, 0), (0, PI, 0)), 'brass', (w - .075, 1.06, 0)); t.add(lathe([(.006, 0), (0, .0005)], 10, axis='z') if s > 0 else moved(lathe([(.006, 0), (0, .0005)], 10, axis='z'), (0, 0, 0), (0, PI, 0)), 'hollow', (w - .075, .97, s * .0258))
for y in (.25, 1.05, 1.85): t.add(tube([(.002, y - .05, .026), (.002, y + .05, .026)], .008, 8), 'iron')

# ---------------------------------------------------------------- a room laid for two, and no window in it
X, Z, Y, F0 = 1.95, 4.3, 2.55, .02; FR = -.16; TB, TH = -2.75, .74; LAMP = A(1.25, 1.32, -3.55)
t = Piece('room')
def topped(s):
    """Nobody will see what a floor lies on."""
    p, f = s; return p, [g for g in f if max(p[int(i)][1] for i in g) > .003]
for k in range(27): 
    x = -X + (k + .5) * 2 * X / 27; cut = -Z + Z * (.25 + .5 * rnd(k))
    for i, (a, b) in enumerate(((-Z, cut), (cut, FR))): t.add(topped(bevelled(*box(-(b - a) / 2 + .001, (b - a) / 2 - .001, 0, F0, -X / 27 + .0012, X / 27 - .0012), .0015, 1)), 'floor', (x, 0, (a + b) / 2), (0, PI / 2, 0), seed=k * 2 + i + 1)
inner = lambda f, n, m: sheet(f, n, m)
t.add(inner(lambda u, v: (-X + 2 * X * u, v * Y, -Z), 6, 4), 'paper'); t.add(inner(lambda u, v: (-X, v * Y, -Z * (1 - u) + FR * u), 6, 4), 'paper'); t.add(inner(lambda u, v: (X, v * Y, FR * (1 - u) - Z * u), 6, 4), 'paper'); t.add(inner(lambda u, v: (-X + 2 * X * u, Y, -Z * v + FR * (1 - v)), 5, 5), 'ceiling')
for e in (-1, 1): t.add(inner(lambda u, v: (e * (DOOR[0] + (X - DOOR[0]) * u), v * Y, FR), 4, 4), 'paper')
t.add(inner(lambda u, v: (-DOOR[0] + 2 * DOOR[0] * u, DOOR[1] + .02 + v * (Y - DOOR[1] - .02), FR), 2, 1), 'paper')
prof = [(0, 0), (.018, 0), (.018, .11), (.013, .125), (.008, .135), (.008, .145), (0, .15)]; crown = [(0, 0), (.0, -.075), (.012, -.07), (.03, -.04), (.06, -.015), (.075, 0)]
def mould(a, b, n, pr, y, st):  # along a wall, from a to b; n: into the room
    L = [[(p[0] + n[0] * d, y + h, p[1] + n[1] * d) for d, h in pr] for p in (a, b)]; t.add(loft(L), st)
for a, b, n in (((-X, -Z), (X, -Z), (0, 1)), ((-X, FR), (-X, -Z), (1, 0)), ((X, -Z), (X, FR), (-1, 0)), ((-X, FR), (X, FR), (0, -1))):
    mould(a, b, n, crown, Y, 'skirt')
    if n != (0, -1): mould(a, b, n, prof, F0, 'skirt')
for e in (-1, 1): mould((e * (DOOR[0] + .12), FR), (e * X, FR), (0, -1), prof, F0, 'skirt'); t.add(box(*sorted((e * (DOOR[0] + .002), e * (DOOR[0] + .10))), F0, DOOR[1] + .10, FR - .022, FR), 'skirt', bevel=.005)
t.add(box(-DOOR[0] - .13, DOOR[0] + .13, DOOR[1] + .02, DOOR[1] + .13, FR - .026, FR), 'skirt', bevel=.005)
# paler, where something used to hang; and what it hung from
for z, y, w, h in ((-1.3, 1.55, .5, .62), (-2.3, 1.62, .42, .42), (-3.2, 1.5, .36, .5)): t.add(([(-X + .003, y - h / 2, z + w / 2), (-X + .003, y - h / 2, z - w / 2), (-X + .003, y + h / 2, z - w / 2), (-X + .003, y + h / 2, z + w / 2)], [(0, 1, 2, 3)]), 'ghost'); t.add(tube([(-X, y + h / 2 + .03, z), (-X + .022, y + h / 2 + .038, z)], .0025, 6), 'iron')
# one that was left, with nothing in it
for y0, y1, x0, x1 in ((1.32, 1.36, -.62, -.12), (1.88, 1.92, -.62, -.12), (1.36, 1.88, -.62, -.58), (1.36, 1.88, -.16, -.12)): t.add(box(x0, x1, y0, y1, -Z, -Z + .028), 'oak', bevel=.007)
t.add(box(-.59, -.15, 1.35, 1.89, -Z + .001, -Z + .008), 'ghost')
t.add(sheet(lambda u, v: (-1.18 + 2.36 * u, .031 + .003 * bump((u * 9, v * 9, 0), 1) + .014 * math.exp(-((u - .93) ** 2 + (v - .06) ** 2) * 300), -1.73 - 2.04 * v), 18, 16, .010), 'rug')
for e in (0, 1):
    for k in range(46): x = -1.16 + k * .0516; z = -1.73 if e == 0 else -3.77; d = .06 if e == 0 else -.06; t.add(tube([(x, .030, z), (x + swing(k, .008), .025, z + d)], [.006, .003], 4), 'skirt')
# the table, under its cloth
for x in (-.52, .52):
    for z in (-.32, .32): t.add(lathe([(.020, 0), (.024, .02), (.018, .05), (.030, .12), (.034, .20), (.026, .30), (.020, .34), (.028, .36), (.028, .39), (.020, .41), (.027, .48), (.034, .56), (.034, .70)], 14), 'oak', (x, F0, TB + z), seed=30)
t.add(box(-.55, .55, .60, .70, TB - .35, TB + .35), 'oak', bevel=.004); t.add(box(-.61, .61, .702, .732, TB - .41, TB + .41), 'oak', bevel=.006)
def drape(u, v):
    x, z = (u - .5) * 1.72, (v - .5) * 1.32; hx, hz = .615, .415; ox, oz = max(0, abs(x) - hx), max(0, abs(z) - hz); d = math.hypot(ox, oz); s, q = math.copysign(1, x), math.copysign(1, z); r = .016
    if d == 0: return (x, TH + .001 + .0012 * bump((x * 6, z * 6, 0), 1), TB + z)
    along = z * 9 if ox > oz else x * 9; f = min(1, d / .1); w = f * (.016 * math.sin(along * 1.9 + 1) + .010 * math.sin(along * 4.1)) + (.05 * min(ox, oz) / .2 if min(ox, oz) > 0 else 0); cx, cz = (ox / d, oz / d)
    return (s * (min(abs(x), hx) + cx * (r + w)), TH - d + r * .4, TB + q * (min(abs(z), hz) + cz * (r + w)))
t.add(sheet(drape, 62, 48), 'cloth', along='x')
def chair(x, turn):
    """Turned legs, six spindles and a rail that has been leant on."""
    c = Piece('_'); del Piece.all['_']
    P, F = cushion(.205, .016, .20, (0, .445, 0), 4., 36, 5); P[:, 1] -= .012 * np.exp(-((P[:, 0] / .10) ** 2 + ((P[:, 2] - .02) / .10) ** 2)) * (P[:, 1] > .445); c.add((P, F), 'oak', along='x', seed=3)
    for a in (-1, 1):
        for b in (-1, 1): p0, p1 = A(a * .20, 0, b * .19), A(a * .145, .435, b * .14); n = np.linspace(0, 1, 11); c.add(tube([p0 + (p1 - p0) * u for u in n], [.012, .014, .017, .013, .019, .021, .019, .013, .018, .017, .012], 10), 'oak', along='y', seed=5 + a + 2 * b)
        c.add(tube([(a * .182, .15, -.172), (a * .182, .15, 0), (a * .182, .15, .172)], [.009, .014, .009], 8), 'oak', along='z')
    c.add(tube([(-.182, .15, 0), (0, .15, 0), (.182, .15, 0)], [.009, .014, .009], 8), 'oak', along='x')
    for k in range(6): u = (k - 2.5) / 2.5; c.add(tube([(u * .155, .45, -.165 - .012 * (1 - u * u)), (u * .172, .66, -.205 - .016 * (1 - u * u)), (u * .188, .885, -.235 - .025 * (1 - u * u))], [.007, .0095, .006] if abs(u) < 1 else [.012, .015, .011], 8), 'oak', along='y')
    L = []
    for u in np.linspace(-1, 1, 13): y = .925 + .022 * (1 - u * u); h = .042 * (1 - .35 * u ** 4); L.append([(u * .225, y + h * p, -.238 - .030 * (1 - u * u) + .0095 * q) for p, q in ((-1, -1), (1, -1), (1.12, 0), (1, 1), (-1, 1))])
    c.add(loft(L), 'oak', along='x')
    for P, L_, F_, M_ in [(np.vstack(c.P), np.vstack(c.L), c.F, c.M)]: q, _ = moved((P, F_), (x, F0, TB + .02), (0, turn, 0)); base = t.n; t.P.append(q); t.L.append(L_); t.F += [[i + base for i in g] for g in F_]; t.M += M_; t.n += len(q)
chair(-.90, PI / 2 + .06); chair(.92, -PI / 2 - .16)
for e in (-1, 1):
    x = e * .38; pl = [(0, .004), (.060, .004), (.066, .003), (.112, .015), (.117, .0165), (.114, .019), (.068, .008), (0, .007)]; t.add(lathe(pl, 34), 'china', (x, TH, TB)); t.add(lathe([(.104, .0157), (.1075, .0170)], 34), 'china_line', (x, TH + .0008, TB))
    cup = [(0, .004), (.022, .003), (.024, .0), (.026, .004), (.036, .030), (.039, .070), (.040, .076), (.0375, .076), (.0345, .032), (.022, .010), (0, .010)]; t.add(lathe(cup, 24), 'china', (x + e * .02, TH + .002, TB - .22)); t.add(tube(curve([(x + e * .02 + .036, TH + .062, TB - .22), (x + e * .02 + .062, TH + .060, TB - .22), (x + e * .02 + .060, TH + .032, TB - .22), (x + e * .02 + .034, TH + .028, TB - .22)], 5), .0042, 8), 'china')
    for s, k in ((-1, 0), (1, 1)):
        z = TB + s * .150; t.add(tube([(x - .085, TH + .005, z), (x - .02, TH + .008, z), (x + .035, TH + .005, z)], [.0045, .0030, .0030], 7, .6), 'silver'); t.add(sheet(lambda u, v: (x + .03 + .072 * u, TH + .005 + .003 * math.sin(u * PI), z + (v - .5) * (.018 if k else .021) * (1 - .55 * u * k)), 6, 3, .0014), 'silver')
# the lamp, on something low with a drawer in it
lx, lz = LAMP[0], LAMP[2]; t.add(box(lx - .25, lx + .25, .765, .795, lz - .21, lz + .21), 'oak', bevel=.008); t.add(box(lx - .225, lx + .225, .10, .765, lz - .19, lz + .185), 'oak', bevel=.004, along='y')
for a in (-1, 1):
    for b in (-1, 1): t.add(lathe([(.014, 0), (.020, .03), (.024, .08), (.020, .10)], 10), 'oak', (lx + a * .195, F0, lz + b * .16))
for y0, y1 in ((.60, .745), (.13, .58)): t.add(box(lx - .200, lx + .200, y0, y1, lz + .180, lz + .197), 'oak', bevel=.005, along='x' if y0 > .5 else 'y')
for x, y in ((0, .672), (.165, .37)): t.add(lathe([(.007, .195), (.007, .205), (.014, .213), (.013, .221), (0, .224)], 14, axis='z'), 'brass', (lx + x, y, lz))
t.add(lathe([(0, .795), (.075, .795), (.077, .803), (.062, .812), (.030, .822), (.018, .84), (.030, .875), (.044, .92), (.040, .965), (.018, 1.0), (.012, 1.03), (.017, 1.04), (.012, 1.05), (.008, 1.16), (.008, 1.24)], 28), 'brass', (lx, 0, lz))
n = 72; L = []
for u in np.linspace(0, 1, 6): r = .185 - .085 * u ** .85; L.append([((r + .0035 * (-1) ** i) * math.cos(i / n * TAU), 1.15 + .25 * u, (r + .0035 * (-1) ** i) * math.sin(i / n * TAU)) for i in range(n)])
t.add(loft(L, (False, False)), 'shade', (lx, 0, lz)); [t.add(tube([(r * math.cos(a), y, r * math.sin(a)) for a in np.arange(36) / 36 * TAU], .0045, 6, cap='loop'), 'skirt', (lx, 0, lz)) for r, y in ((.186, 1.15), (.101, 1.40))]

# ---------------------------------------------------------------- where there is no ground
rim = lambda a: 7.3 - .35 + .3 * math.sin(3 * a + 1) + .16 * math.sin(7 * a)
DEEP = 44.
def side(a, y):
    """How far out it is there: what is hard stands out, what is soft has gone."""
    p = (math.cos(a) * 7, y, math.sin(a) * 7); r = rim(a) - .12; k = min(1, max(0, -y - .36) * .6); w = y + 1.2 * bump(p, .16, 5)
    hard = bump((0, w * .75, 0), 1, 9) + .5 * bump((0, w * 1.9, 3), 1, 9); return r + k * (.70 - .50 * hard + .42 * rough(p, .42, 3) + .16 * rough(p, 1.6, 8)) - y * .05
t = Piece('shaft'); n, rows = 120, 84; P, F = [], []
for j in range(rows + 1):
    y = -.36 - (DEEP - .36) * (j / rows) ** 1.75
    for i in range(n): a = i / n * TAU; r = side(a, y); P.append((math.cos(a) * r, y, math.sin(a) * r))
for j in range(rows):
    for i in range(n): b = (i + 1) % n; F.append((j * n + i, j * n + b, (j + 1) * n + b, (j + 1) * n + i))
t.add((P, F), 'strata', along='x')
at = lambda a, y, d=0.: A(math.cos(a) * (side(a, y) - d), y, math.sin(a) * (side(a, y) - d))
for k in range(26):  # roots, out of the top of it and back in
    a = k * .2417 * 1.0 + swing(k, .1); y = -.55 - 1.5 * rnd(k); l = .6 + 1.9 * rnd(k + 3); b = a + swing(k + 7, .20); r = .014 + .040 * rnd(k + 1) ** 2; q = [at(a, y, -.15), at(a + (b - a) * .3, y - l * .25, .10 + .16 * rnd(k)), at(a + (b - a) * .7, y - l * .7, .06 + .18 * rnd(k + 2)), at(b, y - l, -.04 if k % 2 else .20)]; L = curve(q, 6); t.add(tube(L, np.linspace(r, r * .3, len(L)), 7), 'root', along='y')
for k in range(20): a = k * 1.93; y = -2.2 - 13 * rnd(k); s = .25 + .55 * rnd(k + 5); t.add(stone((s, s * .7, s * .8), 951 + k, 2), 'stone', at(a, y, -.12 * s), (0, k, 0))
def stuck(a, y, make):
    """Built against the wall there, as if that were straight: its own z looks at the middle."""
    s = Piece('_'); del Piece.all['_']; make(s); r = side(a, y + .6) + .10; P = np.vstack(s.P); c, d = math.cos(a), math.sin(a); z = r - P[:, 2]; q = np.c_[c * z - d * P[:, 0], P[:, 1] + y, d * z + c * P[:, 0]]; base = t.n; t.P.append(q); t.L.append(np.vstack(s.L)); t.F += [[i + base for i in g] for g in s.F]; t.M += s.M; t.n += len(q)
def a_door(s):
    s.add(box(-.43, .43, 0, 2.02, .10, .15), 'blue', bevel=.004)
    for y0, y1 in ((.18, .84), (1.02, 1.86)):
        for x0, x1 in ((-.34, -.05), (.05, .34)): s.add(box(x0, x1, y0, y1, .15, .165), 'blue', bevel=.010)
    for e in (-1, 1): s.add(board(2.14, .12, .30, 971 + e, 5, .5), 'trim', (e * .50, 1.03, .05), (0, 0, PI / 2))
    s.add(board(1.16, .13, .30, 973, 4, .5), 'trim', (0, 2.09, .05)); s.add(lathe([(.014, .165), (.012, .19), (.028, .205), (.024, .225), (0, .23)], 14, axis='z'), 'brass', (.33, .95, 0))
def some_stairs(s):
    for k in range(7): s.add(box(-1.42 + k * .4, -.98 + k * .4, k * .26 - .05, k * .26 + .02, -.7, .82), 'concrete', bevel=.012); s.add(box(-1.40 + k * .4, -1.02 + k * .4, k * .26 - .24, k * .26 - .05, -.7, .74), 'concrete', bevel=.012)
    for k in (0, 3, 6): s.add(tube([(-1.2 + k * .4, k * .26, .74), (-1.2 + k * .4, k * .26 + .9, .74)], .014, 8), 'iron')
    s.add(tube(curve([(-1.35, .84, .74), (-1.2, .90, .74), (0, 1.68, .74), (1.2, 2.46, .74), (1.5, 2.50, .70)], 5), .022, 9), 'iron')
def a_window(s):
    s.add(box(-.74, .74, -.58, .58, .02, .06), 'glow')
    for e in (-1, 1): s.add(board(1.32, .11, .16, 975 + e, 4, .5), 'trim', (e * .79, 0, .10), (0, 0, PI / 2)); s.add(board(1.72, .11, .18, 978 + e, 4, .5), 'trim', (0, e * .635, .10))
    s.add(board(1.2, .045, .05, 981, 3, .4), 'trim', (0, 0, .09), (0, 0, PI / 2)); s.add(board(1.5, .045, .05, 982, 3, .4), 'trim', (0, .02, .09))
def a_chair(s):
    c, d = math.cos(.35), math.sin(.35); add = lambda shp, tr=(0, 0, 0): s.add(moved(shp, (0, 0, .55), (.5, .2, .35)), 'oak')
    add(box(-.22, .22, .44, .475, -.22, .22)); [add(tube([(a * .19, 0, b * .19), (a * .17, .44, b * .17)], .018, 8)) for a in (-1, 1) for b in (-1, 1)]; [add(tube([(a * .18, .47, -.19), (a * .19, .95, -.26)], .016, 8)) for a in (-1, 1)]; [add(box(-.19, .19, y, y + .07, -.262 + (.95 - y) * .12, -.245 + (.95 - y) * .12)) for y in (.66, .80, .92)]
stuck(3.5, -6.6, a_door); stuck(4.7, -10.8, some_stairs); stuck(2.5, -13.5, a_window); stuck(5.6, -16.0, a_chair)
t = Piece('loose'); t.add(stone((.74, .62, .70), 411, 4, 3, .30), 'stone')
# Something large, seen through the mist. It has no shape that one could name, and it is longer than the hole is wide: nobody sees both ends of it
t = Piece('passer'); L = []
for k in range(73):
    u = k / 72; r = .10 + 3.3 * math.sin(PI * u ** .6) ** .7 * (1 + .05 * math.sin(k * 1.35)) if 0 < k < 72 else .1; c = A(-20 + 40 * u, .9 * math.sin(u * 6), 1.8 * math.sin(u * 5)); q = []
    for i in range(30): a = i / 30 * TAU; e = r * (1 + .10 * math.sin(3 * a + k * .45) + .07 * rough((u * 26, math.cos(a) * 1.4, math.sin(a) * 1.4), 1, 4) + .16 * max(0, math.cos(a)) ** 9 * math.sin(k * .8) ** 2); q.append(c + A(0, math.cos(a) * e, math.sin(a) * e * 1.08))
    L.append(q)
t.add(loft(L), 'pit')
