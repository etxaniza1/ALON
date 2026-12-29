"""What is seen from The Hills and never gets any nearer: a stair nobody finished, and one house, again and again, as far as somebody
got with it. The stair is made a hundredth of its size. The house is the one in houseSite.ts.
Run: python tools/blender/hints/far.py out/far.glb [size]; then pack.mjs."""
import sys
from craft import *

# ---------------------------------------------------------------- what they are made of

def masonry(name, tones, w, h, moss):
    """Blocks in courses, streaked by the rain."""
    s = Stuff(name); b = s.new('ShaderNodeTexBrick'); m = s.new('ShaderNodeCombineXYZ'); s.link(s.plus(s.x, s.times(s.y, .71)), m.inputs[0]); s.link(s.up, m.inputs[1]); s.link(m.outputs[0], b.inputs['Vector'])
    for k, v in (('Scale', 1.), ('Mortar Size', h * .045), ('Brick Width', w), ('Row Height', h), ('Mortar Smooth', .3)): b.inputs[k].default_value = v
    s.put(tones[0], b.inputs['Color1']); s.put(tones[1], b.inputs['Color2']); s.put('#6b6353', b.inputs['Mortar'])
    c = s.mix(s.step(s.noise('world', 1.6, 5), .35, .7, 0., .5), b.outputs['Color'], tones[2]); c = s.mix(s.step(s.noise('world', (7, 7, .55), 4), .48, .72, 0., .6), c, '#625a4c', 'MULTIPLY')
    c = s.mix(s.times(s.step(s.noise('world', 3., 5, .7), .5, .64), moss), c, '#5a6636'); return s.done(c, .95, s.plus(s.times(b.outputs['Fac'], -1.), s.times(s.noise('world', 14, 4), .3)), h * .16)


def lapped(name, a, b, pitch, along=False):
    """Boards or tiles, each row over the one below."""
    s = Stuff(name); row = s.times(s.up, 1 / pitch); f = s.sum('FRACT', row); n = s.new('ShaderNodeTexWhiteNoise'); n.noise_dimensions = '2D'; m = s.new('ShaderNodeCombineXYZ'); s.link(s.sum('FLOOR', row), m.inputs[0]); s.link(s.sum('FLOOR', s.times(s.plus(s.x, s.y), .9 / pitch if along else .22)), m.inputs[1]); s.link(m.outputs[0], n.inputs['Vector'])
    c = s.mix(n.outputs[0], a, b); c = s.mix(s.step(f, .16, .02, 0., .62), c, '#2c2822', 'MULTIPLY'); c = s.mix(s.step(s.noise('world', (1.7, 1.7, .3), 5), .5, .74, 0., .5), c, '#8f8a78', 'MULTIPLY'); return s.done(c, .9, s.sum('SUBTRACT', 1., f), .03)


stone_ = masonry('stone', ('#cfc3a8', '#b5a98f', '#dcd3bd'), .30, .16, .35)
walls = lapped('walls', '#efe9db', '#ddd6c4', .19); tiles = lapped('tiles', '#a14a36', '#7f3427', .27, True); bricks = masonry('bricks', ('#a04a35', '#8a3c2b', '#b0604a'), .24, .08, 0)
trim = plain('trim', '#f4f0e6', '#e2dccd', .8, 3.); frame = plain('frame', '#b7966a', '#94754c', .9, 4.); glass = plain('glass', '#26303a', '#3a4853', .2, 1.); blue = plain('blue', '#3d78b8', '#2f659f', .6, 3.); slab = plain('slab', '#a8a294', '#8d877a', .95, 2.)

# ---------------------------------------------------------------- the stair: a flight on arches, that stops in the middle of one
C = .01; STEPS, LOOSE, RISE, TREAD, WIDE = 23, 2, 34 * C, 27 * C, 95 * C; T = STEPS - LOOSE; BAY, PIER = 5, .36
right = 3.; low = .2      # its foot, and how high above the ground its first step is
at = lambda i: (right - i * TREAD, low + (i + 1) * RISE)
line = lambda x: low + (right - x) / TREAD * RISE      # the slope that all its corners lie on
top = [(right, -2.)]
for i in range(T): x, y = at(i); top += [(x, y), (x - TREAD, y)]
# Back down along the underside: arches between the piers, and half of one where they left off.
under, k = [], 0; end = right - T * TREAD; mids = [right - (3.5 + BAY * j) * TREAD for j in range(4)]
under += [(end, line(end) - RISE * .5), (end + .05, line(end) - RISE * .95), (end + .02, line(end) - RISE * 1.25)]
feet = [m for m in mids if m > end + .3][::-1]      # from the highest
def arch(a, b, n=14, part=1.):
    """From the pier at a to the one at b, leaning as the stair does."""
    r = (b - a) / 2; m = (a + b) / 2; crown = line(b) - RISE * 1.25 - r * .1; return [(m - r * math.cos(t), crown - r * 1.05 + r * 1.05 * math.sin(t)) for t in np.linspace(math.pi / 2 * (1 - part) * 2 if part < 1 else 0, math.pi, n)]
a = feet[0] - PIER / 2; r = .62; springs = line(a) - RISE * 2.4 - r
under += [(a - r * (1 - math.cos(t)), springs + r * math.sin(t)) for t in np.linspace(1.15, 0, 8)]
for j, m in enumerate(feet):
    under += [(m - PIER / 2, -2.), (m + PIER / 2, -2.)]
    if j + 1 < len(feet): under += arch(m + PIER / 2, feet[j + 1] - PIER / 2)
under += arch(feet[-1] + PIER / 2, right - .22, 12)[:-1] + [(right - .22, -2.)]
t = Piece('stair', 115); P = top + under; n = len(P); t.add(([(x, y, z) for z in (WIDE / 2, -WIDE / 2) for x, y in P], [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]), stone_, sharp=30)
# A course that sticks out where the arches begin, and the edges of the steps.
for m in feet: y = line(m) - RISE * 3.1 - (.45 if m != feet[0] else .5); t.add(box(m - PIER / 2 - .035, m + PIER / 2 + .035, y - .07, y + .02, -WIDE / 2 - .035, WIDE / 2 + .035), stone_, bevel=.012, seg=1)
for i in range(T): x, y = at(i); t.add(box(x - TREAD - .0, x + .035, y - .055, y + .012, -WIDE / 2 - .03, WIDE / 2 + .03), stone_)
for i in range(LOOSE): x, y = at(T + i); o = .26 + .24 * i; t.add(box(x - TREAD - .02, x + .02, y - RISE * .62, y, -WIDE / 2, WIDE / 2), stone_, bevel=.012, seg=1, at=(-o, o * .55, 0), turn=(.03 - .08 * i, .06, .05 + .07 * i), about=(x, y, 0))
# What they stood on while they built it is still up there.
for z in (-WIDE / 2 - .06, WIDE / 2 + .06):
    for x in (end - .1, end + .42): t.add(box(x - .012, x + .012, line(end) - 3.1, line(end) + .55, z - .012, z + .012), frame)
    for y in (-2.4, -1.5, -.6, .3): t.add(box(end - .2, end + .52, line(end) + y - .01, line(end) + y + .01, z - .02, z + .008), frame)

# ---------------------------------------------------------------- the house: 3 all of it, 2 no roof, 1 only its timbers, 0 where it was going to be
X, EAVES, RIDGE, FRONT, BACK, UPPER = 5.4, 5.9, 9.68, 4.2, -5.2, 3.1; Z = (FRONT + BACK) / 2
WIN = [(-2.9, 1.15, 2.3, .75), (3.2, 1.15, 2.3, .75), (-2.9, 4.05, 5.2, .75), (3.2, 4.05, 5.2, .75), (0, 4.3, 5.2, .5)]

def shell(t, gable):
    q = [(-X, -2.), (X, -2.), (X, EAVES)] + ([(0, RIDGE)] if gable else []) + [(-X, EAVES)]; n = len(q); t.add(([(x, y, z) for z in (FRONT, BACK) for x, y in q], [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n) if gable or i != 2]), walls, sharp=20)
    for x in (-X, X):
        for z in (FRONT, BACK): t.add(box(x - .09, x + .09, -2, EAVES, z - .09, z + .09), trim)
    for turn in (0, math.pi):
        for x, y0, y1, h in WIN:
            f = FRONT if not turn else -BACK; t.add(box(x - h, x + h, y0, y1, f - .1, f + .03), glass, turn=(0, turn, 0))
            for a in ((x - h - .12, x - h, y0 - .12, y1 + .12), (x + h, x + h + .12, y0 - .12, y1 + .12), (x - h, x + h, y1, y1 + .14), (x - h - .2, x + h + .2, y0 - .14, y0), (x - .035, x + .035, y0, y1), (x - h, x + h, (y0 + y1) / 2 - .035, (y0 + y1) / 2 + .035)): t.add(box(*a, f, f + .09), trim, turn=(0, turn, 0))
    for turn, k in ((TAU / 4, X), (-TAU / 4, X)):
        for x in (-1.6, 2.):
            for y0, y1 in ((1.15, 2.3), (4.05, 5.2)): t.add(box(x - .6, x + .6, y0, y1, k - .1, k + .03), glass, turn=(0, turn, 0)); [t.add(box(*a, k, k + .09), trim, turn=(0, turn, 0)) for a in ((x - .72, x - .6, y0 - .12, y1 + .12), (x + .6, x + .72, y0 - .12, y1 + .12), (x - .6, x + .6, y1, y1 + .14), (x - .8, x + .8, y0 - .14, y0), (x - .035, x + .035, y0, y1))]
    t.add(box(-.5, .5, .1, 2.1, FRONT, FRONT + .05), blue); t.add(box(-.62, .62, 2.1, 2.24, FRONT, FRONT + .1), trim); [t.add(box(s * .56 - .06, s * .56 + .06, .1, 2.1, FRONT, FRONT + .1), trim) for s in (-1, 1)]; t.add(box(-.8, .8, -.6, .1, FRONT, FRONT + .7), slab)

def stick(t, a, b, w=.09, d=.09):
    """A timber from a to b."""
    a, b = np.array(a, float), np.array(b, float); u = (b - a) / np.linalg.norm(b - a); s = np.cross(u, (0, 0, 1) if abs(u[2]) < .9 else (0, 1, 0)); s /= np.linalg.norm(s); v = np.cross(s, u); t.add(loft([[p + s * i * w + v * j * d for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p in (a, b)]), frame)

def rafters(t, zs):
    for z in zs:
        for k in (-1, 1): stick(t, (k * (X + .2), EAVES - .14, z), (0, RIDGE, z), .07, .11)
        stick(t, (-2.2, EAVES + 2.24, z), (2.2, EAVES + 2.24, z), .05, .09)

t = Piece('house3', 17); shell(t, True); o, th = .4, .16; low_ = EAVES - o * .7
for k in (-1, 1): q = [(0, RIDGE + .06), (k * (X + o), low_ + .06), (k * (X + o), low_ + .06 + th), (0, RIDGE + .06 + th)]; t.add(([(x, y, z) for z in (FRONT + o, BACK - o) for x, y in q], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]), tiles); [t.add(loft([[(0, RIDGE - .1, z), (0, RIDGE + .12, z), (0, RIDGE + .12, z + .07), (0, RIDGE - .1, z + .07)], [(k * (X + o), low_ - .1, z), (k * (X + o), low_ + .12, z), (k * (X + o), low_ + .12, z + .07), (k * (X + o), low_ - .1, z + .07)]]), trim) for z in (FRONT + o, BACK - o - .07)]
t.add(box(-.13, .13, RIDGE + .14, RIDGE + .3, BACK - o, FRONT + o), tiles); t.add(box(2.6, 3.4, 6.6, 10.4, -2.4, -1.7), bricks); t.add(box(2.5, 3.5, 10.4, 10.6, -2.5, -1.6), slab); t.add(lathe([(.16, 10.6), (.12, 11.0), (.0, 11.0)], 8, (3, 0, -2.05)), bricks); t.add(moved(lathe([(.42, 0), (.42, .06), (0, .06)], 16), turn=(TAU / 4, 0, 0)), trim, at=(0, 7.4, FRONT)); t.add(moved(lathe([(.3, 0), (.3, .08), (0, .08)], 16), turn=(TAU / 4, 0, 0)), glass, at=(0, 7.4, FRONT))
t = Piece('house2', 17); shell(t, False); rafters(t, (BACK + .1, BACK + 1.6, BACK + 3.1)); stick(t, (0, RIDGE - .1, BACK + .1), (0, RIDGE - .1, BACK + 3.1)); stick(t, (0, EAVES, BACK + .1), (0, RIDGE, BACK + .1)); t.add(box(-X + .1, X - .1, EAVES - .3, EAVES - .1, BACK + .1, FRONT - .1), frame); t.add(box(2.6, 3.4, 5.6, 7.3, -2.4, -1.7), bricks)
t = Piece('house1', 14); t.add(box(-X, X, -2, .1, BACK, FRONT), slab)
for z in (BACK, FRONT):
    for y in (.15, UPPER, EAVES): stick(t, (-X, y, z), (X, y, z), .1, .1)
    for x in np.linspace(-X, X, 10): stick(t, (x, .1, z), (x, EAVES, z), .075, .075)
    for k in (-1, 1): stick(t, (k * X, UPPER, z), (k * (X - 2.4), .15, z), .06, .06)
for x in (-X, X):
    for y in (.15, UPPER, EAVES): stick(t, (x, y, BACK), (x, y, FRONT), .1, .1)
    for z in np.linspace(BACK, FRONT, 8)[1:-1]: stick(t, (x, .1, z), (x, EAVES, z), .075, .075)
for z in np.linspace(BACK, FRONT, 7)[1:-1]: stick(t, (-X, UPPER, z), (X, UPPER, z), .07, .1)
rafters(t, np.linspace(BACK, FRONT, 5)[:4]); stick(t, (0, RIDGE - .1, BACK), (0, RIDGE - .1, BACK + 7), .06, .12)
t = Piece('house0', 14); t.add(box(-X, X, -2, .22, BACK, FRONT), slab)
for x, z, h in ((-X, FRONT, 1.9), (X, FRONT, 1.7), (X, BACK, 1.8), (-X, BACK, 1.6)): stick(t, (x * 1.1, -1, z * 1.1), (x * 1.1 + .06, h, z * 1.1), .09, .09)
for i in range(5): t.add(box(-1.6, 2., .22 + i * .16, .35 + i * .16, -1.2 + .05 * i, -.2 + .04 * i), frame, turn=(0, .5, 0)); 

if __name__ == '__main__': bake(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1024, 3, 1.4)
