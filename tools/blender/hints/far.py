"""What is seen from The Hills and never gets any nearer: a stair nobody finished, made a hundredth of its size.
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


stone_ = masonry('stone', ('#cfc3a8', '#b5a98f', '#dcd3bd'), .30, .16, .35)
frame = plain('frame', '#b7966a', '#94754c', .9, 4.)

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

if __name__ == '__main__': bake(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1024, 3, 1.4)
