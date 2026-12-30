"""What a joiner, a seamstress and a gardener know, for park.py and fifth.py: framed doors with raised panels, cupboards, cloth that hangs, crowns of leaves."""
import math
from kit import *
import bmesh, bpy
from mathutils import Vector, noise

PI = math.pi
def ring(x0, x1, y0, y1, z): return [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]


def framed(t, x0, x1, y0, y1, z, st, panels, thick=.022, stile=.075, both=True, field=None):
    """A door or a side of stiles, rails and raised panels. Its back at z - thick, its face at z. `panels`: the heights at which each begins and ends."""
    s = stile; t.add(box(x0, x0 + s, y0, y1, z - thick, z), st, .0025, 2, fine=.25); t.add(box(x1 - s, x1, y0, y1, z - thick, z), st, .0025, 2, fine=.25)
    ys = [y0] + [v for p in panels for v in p] + [y1]
    for a, b in zip(ys[::2], ys[1::2]): t.add(box(x0 + s - .001, x1 - s + .001, a, b, z - thick, z - .0004), st, .0025, 2, fine=.25)
    a, b = x0 + s, x1 - s
    for c, d in panels:
        for f, zz in ((1, z), (-1, z - thick)) if both else ((1, z),):
            r = lambda k, dz: ring(a + k, b - k, c + k, d - k, zz - f * dz)
            # an ovolo run round it, a flat, a bevel, and what stands up in the middle
            t.add(loft([r(0, 0), r(.003, .0012), r(.008, .0035), r(.011, .0085), r(.017, .0090), r(.050, .0035), r(.053, .0020), r(.056, .0020)], (False, True)), field or st, sharp=16, fine=.22, one=(0, 0, f))


def knob(t, at, st='brass', r=.017, axis='z'): t.add(lathe([(r * 1.1, 0), (r * 1.1, .003), (r * .55, .006), (r * .45, .014), (r * .85, .022), (r, .030), (r * .8, .038), (0, .041)], 18, at, axis), st, sharp=60)
def plate_(t, x, y, z, st='brass'):
    """A keyhole."""
    t.add(loft([[(x + .011 * math.cos(a) * k, y + .021 * math.sin(a) * k, zz) for a in np.arange(20) / 20 * TAU] for k, zz in ((1, z), (1, z + .0014), (.9, z + .0022))], (False, True)), st, sharp=40)
    t.add(lathe([(.0032, 0), (0, .0002)], 10, (x, y + .004, z + .0024), 'z'), 'throat', one=(0, 0, 1)); t.add(box(x - .0013, x + .0013, y - .009, y + .003, z + .0022, z + .0026), 'throat')
def hinge(t, x, y, z, st='brass', h=.07): t.add(lathe([(0, y - h / 2 - .005), (.0055, y - h / 2 - .002), (.0055, y + h / 2 + .002), (0, y + h / 2 + .005)], 10, (x, 0, z)), st, sharp=50)
def run(t, x0, x1, d, cut, st, back=0.):
    """A moulding along the front of a cupboard and back along both its sides, mitred. cut: (out, up)."""
    L = [[(x0 - o, y, back) for o, y in cut], [(x0 - o, y, d + o) for o, y in cut], [(x1 + o, y, d + o) for o, y in cut], [(x1 + o, y, back) for o, y in cut]]
    t.add(loft(L, (True, True)), st, sharp=28, fine=.3)
def cupboard(t, w, d, h, st, inside, panels):
    """Its box, without its doors: sides with panels, a cornice, a plinth on four feet, a back of boards. Its back at z = 0, 2 w wide."""
    for s in (-1, 1):
        q = Thing('_side'); framed(q, 0, d - .028, .11, h, 0, st, panels, .020, .062, both=False); Thing.all.pop('_side')
        t.put(q, (-w, 0, 0) if s < 0 else (w, 0, d - .028), -PI / 2 if s < 0 else PI / 2)
    run(t, -w, w, d, [(-.02, h - .012), (.004, h - .012), (.006, h + .004), (.014, h + .008), (.018, h + .024), (.032, h + .036), (.046, h + .042), (.048, h + .058), (.040, h + .064), (-.02, h + .064)], st)
    t.add(box(-w - .03, w + .03, h + .056, h + .0635, 0, d + .03), st, fine=.3)
    run(t, -w, w, d - .004, [(-.03, .035), (.010, .035), (.012, .085), (.006, .098), (.0, .108), (-.03, .108)], st)
    for x in (-1, 1):
        for z in (.05, d - .05): t.add(lathe([(.016, 0), (.026, .004), (.030, .018), (.024, .032), (.030, .038)], 16, (x * (w - .045), 0, z)), st, sharp=60)
    n = 5
    for i in range(n): a, b = -w + .02 + (2 * w - .04) * i / n, -w + .02 + (2 * w - .04) * (i + 1) / n; t.add(box(a + .0015, b - .0015, .10, h - .01, .002, .012), inside, .002, 1, fine=.25)
    t.add(box(-w + .018, w - .018, .092, .110, .01, d - .03), inside, fine=.25); t.add(box(-w + .018, w - .018, h - .02, h - .008, .01, d - .03), inside, fine=.25)


def pegged(t, x0, x1, top, long, st, seed=0, pegs=3, peg='toy_wood', hem=True, deep=.05, dz=0.):
    """Cloth on a line: it sags from peg to peg, its folds begin there and go down, and it has a hem."""
    w = x1 - x0; nu, nv = max(18, int(w * 44)), max(10, int(long * 15)); at = [.012 + (.976) * i / (pegs - 1) for i in range(pegs)]
    def f(u, v):
        near = min(abs(u - q) for q in at) * (pegs - 1); sag = .030 * math.sin(PI * min(1, near)) * (1 - v) ** 3
        fold = sum(math.sin((u - q) * 23 + (seed + k) * 1.9) * math.exp(-((u - q) * 2.6 * (1.1 - .6 * v)) ** 2) for k, q in enumerate(at)); x = x0 + w * u
        z = deep * (.18 + .82 * v ** .7) * (.62 * fold + .55 * math.sin(u * w * 8.5 + seed * 2.1 + .8 * v)) + .010 * noise.noise(Vector((x * 5, v * 6, seed * 3.1))) + .05 * v * v * math.sin(seed)
        return x + .012 * math.sin(v * 3 + seed) * v, top - sag - long * v, z + dz
    t.add(sheet(f, nu, nv, .0022), st, sharp=80)
    if hem:
        for y in (1 - .022 / long, .5 * .022 / long + .001): t.add(tube([tuple(A(*f(u, y)) + (0, 0, .0016)) for u in np.linspace(.004, .996, nu)], .0021, 4), st)
    for q in at:
        x, y, z = f(q, 0)
        for s in (-1, 1): t.add(loft([[(x + a, y + b, z + s * c) for a, b, c in ((-.006, -.045, .0025), (.006, -.045, .0025), (.006, .035, .010 if b_ else .002), (-.006, .035, .010 if b_ else .002))] for b_ in (0, 1)]) if False else box(x - .0055, x + .0055, y - .040, y + .032, *sorted((z + s * .0015, z + s * .0085))), peg, .002, 1)
        t.add(tube([(x + .008 * math.cos(a), y - .006, z + .011 * math.sin(a)) for a in np.arange(8) / 8 * TAU], .0012, 4, cap='loop'), 'galvanised')


def leaf(L, wide=.62, fold=.22, curl=.35, n=5):
    """One leaf: pointed, folded along its middle, its tip bent over. Its stalk at 0, along +z."""
    P, F = [], []
    for i in range(n + 1):
        u = i / n; b = L * wide * .5 * math.sin(PI * u ** .78) ** .85 if 0 < i < n else 0; y = -curl * L * u * u; z = L * u * (1 - .10 * u)
        P += [(-b, y + b * fold * 2, z), (0, y, z), (b, y + b * fold * 2, z)]
    for i in range(n): a, c = 3 * i, 3 * i + 3; F += [(a, a + 1, c + 1, c), (a + 1, a + 2, c + 2, c + 1)]
    return P, F


def crowned(t, blobs, seed, sts, bark, lumps=.10, leaves=330, L=.15, step=3):
    """A crown: masses of leaves run together, lumpy all over, and leaves of its own standing out of it. blobs: (middle, radius)."""
    mid = np.mean([b[0] for b in blobs], axis=0); C = [(np.array(c, float), r) for c, r in blobs]
    def out(d):
        best = []
        for c, r in C:
            o = mid - c; b = o @ d; q = b * b - (o @ o - r * r)
            if q > 0: best.append(-b + math.sqrt(q))
        return math.log(sum(math.exp(9 / max(.2, C[0][1]) * .72 * v) for v in best)) / (9 / max(.2, C[0][1]) * .72) if best else .1
    def at(d, extra=1.):
        d = unit(d); r = out(d); p = mid + d * r; v = Vector(p * 3.4 * (.72 / C[0][1]) ** .8 + seed * 7.3); k = noise.noise(v) * .9 + .55 * noise.noise(v * 2.3) + .30 * noise.noise(v * 4.9); under = max(0, -d[1]) ** 1.5
        return mid + d * r * (1 + extra * lumps * k - .16 * under), k
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=step, radius=1); P = []
    for v in b.verts: P.append(at(np.array(v.co))[0])
    b.verts.ensure_lookup_table(); F = [[q.index for q in f.verts] for f in b.faces]; b.free(); t.add((P, F), sts[0], sharp=80)
    for i in range(leaves):
        y = 1 - 1.72 * (i + .5) / leaves; a = i * 2.399963 + seed; h = math.sqrt(max(0, 1 - y * y)); d = np.array([h * math.cos(a), y, h * math.sin(a)]); q, k = at(d); s = abs(math.sin(i * 12.9898 + seed) * 43758.5453) % 1; s2 = abs(math.sin(i * 78.233 + seed) * 12543.123) % 1
        size = L * (.75 + .55 * s); up = math.asin(max(-1, min(1, d[1]))); t.add(moved(leaf(size, .55 + .15 * s2, .2, .30 + .35 * s, 3), q - d * size * .30, (-up * .55 + .55 * (s - .35), PI / 2 - a + 1.5 * (s2 - .5), 0)), sts[1 + (i % (len(sts) - 1))], sharp=80)
