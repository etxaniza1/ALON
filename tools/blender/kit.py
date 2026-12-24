"""What the things of ALON are made with in Blender (`pip install bpy`): clean shapes, real bevels, sharp and soft edges
where they belong. Everything is said in the axes of the game: x right, y up, z towards whoever looks. Metres."""
import gzip, json, math, struct
import bpy, bmesh
import numpy as np

TAU = math.tau
A = lambda *v: np.array(v, float)
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
smooth = lambda a, b, v: (lambda q: q * q * (3 - 2 * q))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))


class Thing:
    """One thing: its parts, each with what it is made of. Its origin is where it stands."""
    all = {}

    def __init__(self, name): self.name, self.parts = name, []; Thing.all[name] = self

    def add(self, shape, stuff, bevel=0., seg=2, sharp=38, sub=0, fine=0., mirror=None, bend=None, one=None):
        """shape: (points, faces). bevel: rounds every edge sharper than 30 degrees. sub: rounds the whole. fine: no edge longer than this, for the light.
        one: an open strip that is only ever seen from this side (a direction, or 'out' of its middle)."""
        p, f = shape
        me = bpy.data.meshes.new('m'); me.from_pydata([(x, -z, y) for x, y, z in np.asarray(p, float)], [], [list(map(int, q)) for q in f]); me.validate()
        o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o)
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
        if bevel:
            m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(30); m.harden_normals = False; m.use_clamp_overlap = True
        if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
        dg = bpy.context.evaluated_depsgraph_get(); done = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
        b = bmesh.new(); b.from_mesh(done); open_ = any(e.is_boundary for e in b.edges)
        if fine:
            for _ in range(5):
                long = [e for e in b.edges if e.calc_length() > fine]
                if not long: break
                bmesh.ops.subdivide_edges(b, edges=long, cuts=1, use_grid_fill=True)
        lim = math.radians(sharp)
        for q in b.faces: q.smooth = True
        for e in b.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
        bmesh.ops.triangulate(b, faces=[q for q in b.faces if len(q.verts) > 3], quad_method='SHORT_EDGE'); b.to_mesh(done); b.free()
        o = bpy.data.objects.new('m', done); bpy.context.collection.objects.link(o)
        m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60
        fin = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        n = len(fin.loops); vi = np.empty(n, 'i4'); fin.loops.foreach_get('vertex_index', vi); no = np.empty(n * 3, 'f4'); fin.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)
        co = np.empty(len(fin.vertices) * 3, 'f4'); fin.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]
        t = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]]
        P, N = t(co), t(no)
        if bend: P, N = bent(P, N, bend)
        tris = np.arange(n).reshape(-1, 3)
        if open_ and one is not None:
            g = np.cross(P[1::3] - P[::3], P[2::3] - P[::3]); away = (P[::3] - (P.min(0) + P.max(0)) / 2) if isinstance(one, str) else np.array(one, float)
            if (g * away).sum() < 0: N = -N; tris = tris[:, ::-1]
            open_ = False
        for sgn in ((1,) if mirror is None else (1, -1)):
            q, k = P.copy(), N.copy()
            if sgn < 0: q[:, 'xyz'.index(mirror)] *= -1; k[:, 'xyz'.index(mirror)] *= -1
            tri = tris; self.parts.append((q, k, tri[:, ::-1] if sgn < 0 else tri, stuff))
            # an open strip has no inside to tell its face by, so it gets both
            if open_: self.parts.append((q, -k, tri[:, ::-1], stuff))
        for x in (me, done, fin): bpy.data.meshes.remove(x)
        return self

    def solid(self, *boxes):
        """What is walked into: (x0, x1, y0, y1, z0, z1) each."""
        self.solids = getattr(self, 'solids', []) + [box(*b) for b in boxes]; return self

    def put(self, other, at=(0, 0, 0), turn=0., size=1.):
        """Another thing, as a part of this one."""
        c, s = math.cos(turn), math.sin(turn); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
        for p, n, f, m in other.parts: self.parts.append((p * size @ R.T + np.array(at), n @ R.T, f, m))
        for p, f in getattr(other, 'solids', []): self.solids = getattr(self, 'solids', []) + [(np.array(p) * size @ R.T + np.array(at), f)]
        return self


def bent(P, N, f, e=1e-3):
    """Moves every point by `f`, and turns the normals with it."""
    Q = f(P); J = np.stack([(f(P + np.eye(3)[i] * e) - f(P - np.eye(3)[i] * e)) / (2 * e) for i in range(3)], -1)
    M = np.linalg.inv(J).transpose(0, 2, 1); K = np.einsum('nij,nj->ni', M, N); return Q, K / np.linalg.norm(K, axis=1, keepdims=True)


# ---------------------------------------------------------------- shapes

def box(x0, x1, y0, y1, z0, z1):
    p = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    return p, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


def join(*shapes):
    P, F, o = [], [], 0
    for p, f in shapes: P += [tuple(q) for q in p]; F += [[i + o for i in q] for q in f]; o += len(p)
    return P, F


def loft(loops, close=(True, True), ring=True):
    """Skin over a row of loops of as many points each."""
    n = len(loops[0]); P = [tuple(q) for l in loops for q in l]; F = []
    for k in range(len(loops) - 1):
        for i in range(n if ring else n - 1): j = (i + 1) % n; F.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    if close[0]: F.append(tuple(range(n))[::-1])
    if close[1]: F.append(tuple(range((len(loops) - 1) * n, len(loops) * n)))
    return P, F


def rect(hx, hy, r, n=6):
    """A rounded rectangle about 0, as points of a plane."""
    r = min(r, hx, hy); o = []
    for cx, cy, a in ((hx - r, hy - r, 0), (r - hx, hy - r, 1), (r - hx, r - hy, 2), (hx - r, r - hy, 3)):
        for k in range(n + 1): t = (a + k / n) * TAU / 4; o.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return np.array(o)


def egg(hx, hy, e=2., n=32, flat=0.):
    """A superellipse. `flat` squares its upper half."""
    t = np.arange(n) / n * TAU; c, s = np.cos(t), np.sin(t); q = np.where(s > 0, e + flat, e)
    return np.c_[hx * np.sign(c) * np.abs(c) ** (2 / q), hy * np.sign(s) * np.abs(s) ** (2 / q)]


front = lambda q, z=0., at=(0, 0): np.c_[q[:, 0] + at[0], q[:, 1] + at[1], np.full(len(q), z)]      # a loop that faces whoever looks
level = lambda q, y=0., at=(0, 0): np.c_[q[:, 0] + at[0], np.full(len(q), y), at[1] - q[:, 1]]      # a loop lying down


def lathe(profile, n=28, at=(0, 0, 0), axis='y'):
    """Turned: (radius, height) from below to above."""
    P, rows, F = [], [], []
    for r, h in profile:
        if r < 1e-6: rows.append([len(P)]); P.append((0, h, 0))
        else: rows.append(list(range(len(P), len(P) + n))); P += [(r * math.cos(i / n * TAU), h, -r * math.sin(i / n * TAU)) for i in range(n)]
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1: break
            F.append((a[0], b[i], b[j]) if len(a) == 1 else (a[i], a[j], b[0]) if len(b) == 1 else (a[i], a[j], b[j], b[i]))
    P = np.array(P)
    if axis == 'z': P = P[:, [0, 2, 1]] * (1, -1, 1)
    if axis == 'x': P = P[:, [1, 0, 2]] * (1, -1, 1)
    return P + np.array(at, float), F


def curve(pts, n=8):
    """A smooth line through some points."""
    p = np.array(pts, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for t in np.arange(n) / n: o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o + [p[-1]])


def tube(pts, r, n=10, squash=1., up=(0, 1, 0), cap=True):
    """Along a line, or round and back to where it began (cap='loop'). `r` may be one for each point."""
    p = np.array(pts, float); r = np.broadcast_to(np.asarray(r, float), len(p)); T = np.roll(p, -1, 0) - np.roll(p, 1, 0) if cap == 'loop' else np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); u = np.array(up, float)
    if abs(T[0] @ u) > .95: u = A(1, 0, 0) if abs(T[0][0]) < .9 else A(0, 0, 1)
    L = []; s = unit(np.cross(T[0], u))
    for q, t, k in zip(p, T, r):
        s = unit(s - t * (s @ t)); w = np.cross(s, t); L.append([q + k * (math.cos(a) * s + math.sin(a) * w * squash) for a in np.arange(n) / n * TAU])
    return loft(L + L[:1], (False, False)) if cap == 'loop' else loft(L, (cap, cap))


def panel(w, h, z, at=(0, 0), step=.15, tuck=.01):
    """What a frame holds, facing +Z: its rim goes in under the frame, and what is seen of it takes the light from close by."""
    ax = lambda k: np.r_[-k - tuck, np.linspace(-k + .012, k - .012, max(2, math.ceil(2 * k / step) + 1)), k + tuck]
    X, Y = ax(w), ax(h); return sheet(lambda u, v: (at[0] + X[round(u * (len(X) - 1))], at[1] + Y[round(v * (len(Y) - 1))], z), len(X) - 1, len(Y) - 1)


def sheet(f, nu, nv, thick=0.):
    """A surface: f(u, v) for u, v from 0 to 1. With a thickness it has a back as well."""
    g = [[f(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)]; P = [q for row in g for q in row]; w = nu + 1
    F = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    if thick:
        G = np.array(P, float).reshape(nv + 1, nu + 1, 3); N = np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0)); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12
        o = len(P); P = [tuple(q) for q in P] + [tuple(q) for q in (G - N * thick).reshape(-1, 3)]; F += [tuple(i + o for i in q)[::-1] for q in F[:]]
        rim = [i for i in range(nu)] + [nu + j * w for j in range(nv)] + [nv * w + nu - i for i in range(nu)] + [(nv - j) * w for j in range(nv)]
        F += [(a, rim[(k + 1) % len(rim)], rim[(k + 1) % len(rim)] + o, a + o)[::-1] for k, a in enumerate(rim)]
    return P, F


def cushion(hx, hy, hz, at=(0, 0, 0), e=3.6, n=36, m=9, dip=0.):
    """Soft, and fuller in its middle. `dip`: how far it has been sat in."""
    L = []
    for k in range(m + 1):
        t = (k / m * 2 - 1) * .985; s = (1 - abs(t) ** 2.6) ** (1 / 2.6); q = egg(hx * (.80 + .20 * s), hz * (.80 + .20 * s), e, n)
        if k in (0, m): q *= .72
        L.append(level(q, 0) + A(at[0], at[1] + hy * t, at[2]))
    P, F = loft(L); P = np.array(P); d = np.exp(-(((P[:, 0] - at[0]) / (hx * .55)) ** 2 + ((P[:, 2] - at[2]) / (hz * .6)) ** 2)); P[:, 1] += (hy * .35 - dip) * d * (P[:, 1] > at[1]); return P, F


def moved(shape, at=(0, 0, 0), turn=(0, 0, 0), size=1., about=(0, 0, 0)):
    """turn: radians about x, y and z, in that order."""
    p, f = shape; p = (np.array(p, float) - about) * size
    for i, a in enumerate(turn):
        if a: c, s = math.cos(a), math.sin(a); j, k = [(1, 2), (2, 0), (0, 1)][i]; u, v = p[:, j].copy(), p[:, k].copy(); p[:, j], p[:, k] = u * c - v * s, u * s + v * c
    return p + np.array(at, float) + about, f


def save(path, stuffs, things):
    """One small file: what each is made of, and its triangles."""
    head, blob = {'stuff': stuffs, 'things': {}}, bytearray()
    # grain runs along the longest side of each part: 16 along x, 19 along y, 20 along z
    stuffs = {**stuffs, **{f'{k}|{a}': {**v, 'pattern': q} for k, v in stuffs.items() if v.get('pattern') == 16 for a, q in (('y', 19), ('z', 20))}}; head['stuff'] = stuffs
    grain = lambda p, m: m if stuffs[m].get('pattern') != 16 else m + ('', '|y', '|z')[int(np.argmax(np.ptp(p, axis=0)))]
    order = list(stuffs)
    for t in things:
        name = t.name; P = np.vstack([p for p, *_ in t.parts]); N = np.vstack([n for _, n, *_ in t.parts]); M = np.concatenate([np.full(len(p), order.index(grain(p, m))) for p, _, _, m in t.parts]); F, o = [], 0
        for p, _, f, _ in t.parts: F.append(f + o); o += len(p)
        F = np.vstack(F); key = np.c_[np.round(P * 20000), np.round(N * 100), M].astype('i8'); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); F = inv.ravel()[F]
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; P, N, M = P[first], N[first], M[first]
        # turned the way the normals look
        g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); bad = (g * N[F].sum(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]
        head['things'][name] = {'at': len(blob), 'points': len(P), 'triangles': len(F)}
        blob += P.astype('<f4').tobytes() + F.astype('<u4').tobytes() + np.round(N * 127).astype('i1').tobytes() + M.astype('u1').tobytes(); blob += b'\0' * (-len(blob) % 4)
        print(f'  {name:16s} {len(P):6d} points {len(F):6d} triangles')
    h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4)
    with open(path, 'wb') as out: out.write(gzip.compress(struct.pack('<I', len(h)) + h + bytes(blob), 9, mtime=0))


def picture(name, out, view=(.5, .35, 1), size=None, res=640, samples=24, stuffs=None):
    """What one looks like, to judge it before it goes into the game."""
    from mathutils import Matrix, Vector
    s = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    t = Thing.all[name]; al = np.vstack([p for p, *_ in t.parts]); lo, hi = al.min(0), al.max(0); c = (lo + hi) / 2; v = lambda q: Vector((q[0], -q[2], q[1]))
    for i, (p, n, f, m) in enumerate(t.parts):
        me = bpy.data.meshes.new('v'); me.from_pydata([tuple(v(q)) for q in p], [], f.tolist()); me.shade_smooth(); me.normals_split_custom_set([tuple(v(q)) for q in n[f].reshape(-1, 3)])
        mt = bpy.data.materials.get('k_' + m) or bpy.data.materials.new('k_' + m); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; look = stuffs[m]; h = look['color']; rgb = [((int(h[k:k + 2], 16) / 255 + .055) / 1.055) ** 2.4 for k in (1, 3, 5)]
        b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = 1 - .8 * look.get('gloss', .1); b.inputs['Metallic'].default_value = 1. if look.get('pattern') == 18 else 0.
        if look.get('lampGlow'): b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = 1.5
        me.materials.append(mt); s.collection.objects.link(bpy.data.objects.new('v', me))
    fl = bpy.data.meshes.new('f'); q = 40; fl.from_pydata([(-q, -q, lo[1] - .001), (q, -q, lo[1] - .001), (q, q, lo[1] - .001), (-q, q, lo[1] - .001)], [], [(0, 1, 2, 3)]); s.collection.objects.link(bpy.data.objects.new('f', fl))
    if s.world is None: s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .75, .82, 1)
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 2.5; l.angle = .25; lo_ = bpy.data.objects.new('s', l); lo_.rotation_euler = (.75, .25, -.5); s.collection.objects.link(lo_)
    cam = bpy.data.cameras.new('c'); cam.lens = 60; o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); d = v(view).normalized(); r = size or float(np.linalg.norm(hi - lo)); x = Vector((0, 0, 1)).cross(d).normalized()
    o.matrix_world = Matrix((x, d.cross(x), d)).transposed().to_4x4(); o.location = v(c) + d * r * 1.95; s.camera = o
    s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False; s.view_settings.view_transform = 'Standard'; s.render.resolution_x = s.render.resolution_y = res; s.render.image_settings.file_format = 'JPEG'; s.render.filepath = out; bpy.ops.render.render(write_still=True)
