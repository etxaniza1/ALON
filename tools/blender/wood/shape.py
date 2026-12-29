"""What the things in the wood are made with: rough boards, poles, stones and earth, and the way they are put together into one mesh.
Everything is said in the axes of the game: x right, y up, z towards whoever looks. Metres."""
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import noise, Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from kit import TAU, box, lathe, curve, loft, rect, front, level, tube, moved, join, sheet, cushion  # noqa: F401  (shapes shared with the houses)

A = lambda *v: np.array(v, float)
rnd = lambda n: abs(math.sin(n * 127.1 + 11.7) * 43758.5453) % 1
swing = lambda n, k=1.: (rnd(n) * 2 - 1) * k
bump = lambda p, s=1., seed=0.: noise.noise(Vector((p[0] * s + seed * 7.3, p[1] * s - seed * 3.1, p[2] * s + seed * 1.7)))
def rough(p, s=1., seed=0., n=4): return sum(bump(p, s * 2 ** k, seed + k) / 2 ** k for k in range(n))


INSIDE = ('paper', 'ceiling', 'ghost', 'strata')
class Piece:
    """One thing. Its parts keep where they were before they were put in place: that is what the grain follows."""
    all = {}

    def __init__(self, name): self.name = name; self.P, self.F, self.L, self.M, self.n = [], [], [], [], 0; Piece.all[name] = self

    def add(self, shape, stuff, at=(0, 0, 0), turn=(0, 0, 0), bevel=0., seg=2, seed=None, along=None):
        """`along`: which of its own axes the grain runs along; else the longest."""
        p, f = shape; p = np.asarray(p, float)
        if bevel: p, f = bevelled(p, f, bevel, seg)
        k = int(np.argmax(np.ptp(p, axis=0))) if along is None else 'xyz'.index(along)
        loc = np.roll(p, -k, axis=1) + np.array([rnd((seed or self.n) + 3.3 * i) * 40 for i in range(3)])
        q, _ = moved((p, f), at, turn)
        self.P.append(q); self.L.append(loc); self.F += [[int(i) + self.n for i in g] for g in f]; self.M += [stuff] * len(f); self.n += len(q)
        return self

    def mesh(self):
        P = np.vstack(self.P); L = np.vstack(self.L); names = sorted(set(self.M))
        me = bpy.data.meshes.new(self.name); me.from_pydata([(x, -z, y) for x, y, z in P], [], self.F)
        a = me.attributes.new('loc', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', L.astype('f4').ravel())
        for n in names: me.materials.append(bpy.data.materials[n])
        me.polygons.foreach_set('material_index', [names.index(m) for m in self.M])
        o = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(o)
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); lim = math.radians(40)
        # What is only ever seen from inside looks at its middle.
        c = Vector(((P[:, 0].min() + P[:, 0].max()) / 2, -(P[:, 2].min() + P[:, 2].max()) / 2, 0))
        for q in [q for q in b.faces if names[q.material_index] in INSIDE]:
            to = c - q.calc_center_median(); to.z = 0
            if (q.normal.z > 0 if names[q.material_index] == 'ceiling' else q.normal.dot(to) < 0): q.normal_flip()
        for q in b.faces: q.smooth = True
        for e in b.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
        b.to_mesh(me); b.free()
        return o


def bevelled(p, f, w, seg):
    b = bmesh.new(); vs = [b.verts.new(q) for q in p]
    for g in f: b.faces.new([vs[int(i)] for i in g])
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces)
    es = [e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(30)]
    bmesh.ops.bevel(b, geom=es, offset=w, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True); b.verts.index_update()
    r = np.array([v.co[:] for v in b.verts]), [[v.index for v in g.verts] for g in b.faces]; b.free(); return r


# ---------------------------------------------------------------- wood

def board(l, w, t, seed, n=None, wear=1., bow=0.):
    """Sawn by hand and left outside: along x, w high, t thick. Its ends are not straight and neither is anything else."""
    n = n or max(3, int(l / .35)); L = []; e = min(w, t) * .22
    for k in range(n + 1):
        u = k / n; x = (u - .5) * l; a = 1 - .05 * wear * abs(bump((x, 0, 0), 1.7, seed)); dy = .008 * wear * bump((x, 5, 0), 1.1, seed) + bow * (1 - (2 * u - 1) ** 2); dz = .006 * wear * bump((x, 9, 0), .9, seed); tw = .03 * wear * bump((x, 3, 3), .6, seed)
        ring = [(w / 2 * a, t / 2 - e), (w / 2 * a - e, t / 2), (0, t / 2), (e - w / 2 * a, t / 2), (-w / 2 * a, t / 2 - e), (-w / 2 * a, e - t / 2), (e - w / 2 * a, -t / 2), (0, -t / 2), (w / 2 * a - e, -t / 2), (w / 2 * a, e - t / 2)]
        q = []
        for i, (y, z) in enumerate(ring):
            chip = wear * (.012 + .03 * (rnd(seed * 3 + round(y / w * 3)) ** 3)) * rnd(seed + i * .37) if k in (0, n) else 0
            y2, z2 = y * math.cos(tw) - z * math.sin(tw), y * math.sin(tw) + z * math.cos(tw); q.append((x - math.copysign(chip, x), y2 + dy, z2 + dz))
        L.append(q)
    return loft(L)


def pole(pts, r0, r1, seed, sides=10, step=.28, knots=3):
    """A young trunk with its branches cut off, through some points."""
    p = curve(pts, 6); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; l = d[-1]; n = max(3, int(l / step)); at = np.linspace(0, l, n + 1); q = np.c_[[np.interp(at, d, p[:, i]) for i in range(3)]].T
    q += np.array([[.012 * bump((s, 1, 0), .9, seed), 0, .012 * bump((s, 7, 0), .9, seed)] for s in at])
    r = np.array([(r0 + (r1 - r0) * s / l) * (1 + .09 * bump((s, 0, 4), 2.2, seed)) for s in at]); P, F = tube(q, r, sides); P = np.array(P)
    for k in range(knots):
        s = rnd(seed + k * 1.7) * l * .8 + .1 * l; c = np.array([np.interp(s, d, p[:, i]) for i in range(3)]); a = rnd(seed + k * 2.9) * TAU; T = q[-1] - q[0]; T /= np.linalg.norm(T); u = np.cross(T, (0, 0, 1) if abs(T[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(T, u); w = u * math.cos(a) + v * math.sin(a)
        rr = (r0 + r1) / 2; K, G = tube([c + w * rr * .5, c + w * rr * 1.25 + T * .01], [rr * .42, rr * .3], 7); P, F = join((P, F), (K, G)); P = np.array(P)
    return P, F


def lash(c, axis, r, turns=5, seed=0, thick=.007):
    """Cord wound round a pole that goes along `axis`."""
    T = A(*axis) / np.linalg.norm(axis); u = np.cross(T, (0, 0, 1) if abs(T[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(T, u); o = []
    for k in range(turns * 14 + 1): a = k / 14 * TAU; o.append(A(*c) + T * ((k / 14 - turns / 2) * thick * 2.1 + .004 * bump((a, 0, 0), 1, seed)) + (u * math.cos(a) + v * math.sin(a)) * (r + thick * .8 + .003 * bump((a, 2, 0), 1, seed)))
    return tube(o, thick, 5)


def nail(r=.007, h=.004): return lathe([(r, 0), (r * .95, h * .7), (r * .4, h), (0, h)], 7, axis='z')


# ---------------------------------------------------------------- stone and earth

def stone(size, seed, sub=3, cuts=5, lump=.22):
    """Broken once and rained on since."""
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); P = []
    planes = [(lambda v: v / np.linalg.norm(v))(A(swing(seed + k), swing(seed + k + .3), swing(seed + k + .6))) for k in range(cuts)]
    for v in b.verts:
        p = A(*v.co); p = p * (1 + lump * rough(p, 1.1, seed, 4))
        for k, n in enumerate(planes): d = p @ n - (.62 + .2 * rnd(seed + k * 5.1)); p = p - n * max(0, d) * .82
        P.append(p + .02 * A(bump(p, 6, seed), bump(p, 6, seed + 1), bump(p, 6, seed + 2)))
    b.verts.index_update(); F = [[v.index for v in f.verts] for f in b.faces]; b.free(); return np.array(P) * np.array(size), F


def slab(w, h, d, seed):
    """Split off something larger, and stood on end by somebody: nobody has written on it."""
    L = []
    for z, k in ((-1, .93), (-.72, 1.), (0, 1.015), (.72, 1.), (1, .93)):
        q = []
        for i in range(44):
            a = i / 44 * TAU; c, s = math.cos(a), math.sin(a); x = math.copysign(abs(c) ** (.72 if s > 0 else .3), c) * w * k; y = (math.copysign(abs(s) ** (.80 if s > 0 else .3), s) * .5 + .5) * (h + .30) * k - .30
            q.append((x + .014 * rough((x, y, z * .1), 5, seed), y + .016 * rough((x, y, 2 + z * .1), 5, seed), z * d * (1 + .25 * bump((x, y, 0), 4, seed)) + .012 * rough((x, y, 5 + z), 6, seed)))
        L.append(q)
    # its two faces in rings, so that they are not flat
    for e, base in ((0, L[0]), (1, L[-1])):
        c = np.mean(base, axis=0); more = [[tuple(c + (A(*p) - c) * u + A(0, 0, (.010 if e else -.010) + .012 * rough((A(*p) * u), 6, seed + e))) for p in base] for u in (.8, .55, .28)]; L = more[::-1] + L if e == 0 else L + more
    return loft(L)


def heap(hx, hy, hz, seed, n=40, rows=13, lumps=1.):
    """Earth that was dug and put back: it runs out into the ground all round."""
    P, F = [(0, 0, 0)], []
    for j in range(1, rows + 1):
        u = j / rows
        for i in range(n):
            a = i / n * TAU; c, s = math.cos(a), math.sin(a); e = 1 + .10 * bump((c, s, 0), 1.6, seed) + .05 * bump((c, s, 0), 4, seed); P.append((c * hx * u * e, 0, s * hz * u * e))
    Q = []
    for x, _, z in P:
        u = min(1, math.hypot(x / hx, z / hz)); h = (1 - u ** 2.1) ** 1.2 if u < 1 else 0; e = 1 - u ** 6
        Q.append((x, hy * h * (1 + .22 * bump((x, 0, z), 2.1, seed)) + lumps * e * (.05 * bump((x, 1, z), 5, seed) + .035 * max(0, bump((x, 2, z), 11, seed)) + .015 * bump((x, 3, z), 23, seed)) - .05 * u ** 8 - .01, z))
    for i in range(n): F.append((0, 1 + (i + 1) % n, 1 + i))
    for j in range(rows - 1):
        for i in range(n): a, b = 1 + j * n + i, 1 + j * n + (i + 1) % n; F.append((a, b, b + n, a + n))
    return np.array(Q), F
