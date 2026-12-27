"""Puts them together: a body in its clothes, three heads, what they are sewn with, bones and weights.
python3 build.py out.blend [--quick]"""
import sys, math, os, numpy as np, bpy
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from mathutils import Vector
import body, heads
from body import V, unit, lerp, s

out = sys.argv[1]; QUICK = '--quick' in sys.argv; TMP = os.path.dirname(out) or '.'
B = lambda X: np.c_[X[:, 0], -X[:, 2], X[:, 1]]   # the game's axes to Blender's
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; link = bpy.context.collection.objects.link
D = math.pi / 180


def turn(e):
    a, b, c = np.array(e) * D; X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]]); return Y @ X @ Z


def obj(name, X, F, uv=None, col=None):
    m = bpy.data.meshes.new(name); m.vertices.add(len(X)); m.vertices.foreach_set('co', B(np.asarray(X, float)).ravel()); F = np.asarray(F, int); m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, F.size, 3)); m.update(calc_edges=True)
    if uv is not None: m.uv_layers.new(name='UV').data.foreach_set('uv', uv[F.ravel()].ravel())
    if col is not None: m.color_attributes.new('c', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[col, np.ones(len(X))].ravel())
    m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool)); o = bpy.data.objects.new(name, m); link(o); return o


def noise(P, seed, scale):
    g = np.random.default_rng(seed).standard_normal((32, 32, 32)); return nd.map_coordinates(g, (P * scale + seed * 3.7).T % 32, order=2, mode='grid-wrap') * 1.1


def outward(X, F, N=None):
    """Normals of a closed skin, and its triangles facing the same way."""
    g = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); vol = np.einsum('ij,ij->', X[F[:, 0]] - X.mean(0), g)
    if vol < 0: F = F[:, ::-1]; g = -g
    n = np.zeros_like(X)
    for i in range(3): np.add.at(n, F[:, i], g)
    return F, n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


def select(*l):
    bpy.ops.object.select_all(action='DESELECT')
    for o in l: o.select_set(True)
    bpy.context.view_layer.objects.active = l[-1]


def light(o, n, name, keep=None):
    """The same with fewer triangles."""
    low = o.copy(); low.data = o.data.copy(); low.name = name; link(low); m = low.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(o.data.polygons)
    if keep is not None:
        g = low.vertex_groups.new(name='keep'); q = np.round(np.clip(keep, 0, 1) * 10).astype(int)
        for k in range(11): g.add(np.nonzero(q == k)[0].tolist(), k / 10, 'REPLACE')
        m.vertex_group = 'keep'; m.invert_vertex_group = True; m.vertex_group_factor = 2.5
    select(low); bpy.ops.object.modifier_apply(modifier='d'); low.vertex_groups.clear()
    if 'c' in low.data.color_attributes: low.data.color_attributes.remove(low.data.color_attributes['c'])
    return low


def points(o): x = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', x); x = x.reshape(-1, 3); return np.c_[x[:, 0], x[:, 2], -x[:, 1]]


def nd_label(F, n):
    """Which piece each point is part of."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    return connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (n, n)), directed=False)[1]


mixc = lambda a, b, k: a + (np.asarray(b) - a) * np.clip(k, 0, 1)[:, None]

# ---------------------------------------------------------------- the body: what is skin and what is cloth
X, F, T, names = body.solid(.005 if QUICK else .004); F, N = outward(X, F); P = np.c_[np.abs(X[:, 0]), X[:, 1:]]; kind = lambda n: T == names.index(n)
def along(a, b): d = b - a; return ((P - a) @ d) / (d @ d)
arm = P[:, 0] > np.interp(P[:, 1], [1.7, 2.2, 2.4, 2.5], [.20, .22, .21, .25]); leg = ~arm & (P[:, 1] < 1.66); tarm = np.where(along(s.ELBOW, s.WRIST) > 0, 1 + along(s.ELBOW, s.WRIST), np.clip(along(s.SHOULDER, s.ELBOW), 0, 1)); tleg = np.where(P[:, 1] < s.KNEE[1], 1 + (s.KNEE[1] - P[:, 1]) / (s.KNEE[1] - s.ANKLE[1]), (s.HIP[1] - P[:, 1]) / (s.HIP[1] - s.KNEE[1]))
axis = np.where(arm[:, None], s.arm, [0, 1, 0]) * np.where(X[:, :1] < 0, [-1, 1, 1], 1); a_ = (X * axis).sum(1)[:, None] * axis; cloth = kind('abrigo') | kind('pantalon') | kind('chaleco') | kind('camisa') | kind('corbata')
round_ = X - a_ * .35; fold = noise(X - a_ * -1.1, 3, 11); fold = 1 - 2 * np.abs(np.clip(fold, -1, 1)); long = noise(X - a_ * .8, 4, 15)
bent = np.exp(-((tarm - 1) / .17) ** 2) * arm + (np.exp(-((tleg - 1) / .16) ** 2) + 1.1 * np.exp(-((tleg - 1.93) / .12) ** 2)) * leg + .6 * np.exp(-((tarm - .05) / .1) ** 2) * arm + .35 * np.exp(-((P[:, 1] - 1.84) / .07) ** 2) * ~arm
Q = X - a_ * .86; fibre = noise(Q, 5, 100); skin = kind('piel'); big = np.where(kind('abrigo') | kind('pantalon'), 1., .35) * cloth; knuckle = np.zeros(len(X))
for n, p in s.FINGERS.items():
    for j in range(3): knuckle = np.maximum(knuckle, np.exp(-(np.linalg.norm(P - p[j], axis=1) / .016) ** 2))
move = big * (fold * .0075 * bent + long * .0032 + noise(X, 6, 6) * .0035 + noise(X, 7, 240) * .0005) + skin * (fibre * .0011 + noise(X, 8, 200) * .0003 - knuckle * .0012 * (np.sin((P @ s.arm) * 900) > .2)); X = X + N * move[:, None]
c = np.zeros((len(X), 3)); worn = noise(X, 9, 9) * .5 + .5; dust = noise(X, 10, 30) * .5 + .5; col = lambda *a: np.array(a)
for n, v in dict(piel=(.50, .43, .33), camisa=(.56, .53, .43), corbata=(.012, .011, .012), chaleco=(.060, .050, .043), pantalon=(.034, .031, .031), zapato=(.013, .012, .012), abrigo=(.024, .021, .022)).items(): c[kind(n)] = v
wool = kind('abrigo') | kind('pantalon'); c = mixc(c, col(.095, .080, .062), wool * np.clip(worn - .45, 0, 1) * .8 + wool * np.clip(long * .5 + fold * .3, 0, 1) * .28 * dust); c = mixc(c, col(.11, .092, .070), leg * np.clip((.55 - P[:, 1]) / .5, 0, 1) * .6 * dust)
stripe = kind('chaleco') & (np.abs((P[:, 0] * 1000) % 17 - 8) < 1.3); c[stripe] *= 1.9
grey = np.clip((tarm - 1.55) / .7, 0, 1) * arm; c = mixc(c, col(.27, .24, .20), skin * grey * .75); c = mixc(c, col(.20, .095, .07), skin * knuckle * .75); c = mixc(c, col(.20, .15, .10), skin * np.clip(dust * 1.6 - .9, 0, 1) * .7)
tip = np.zeros(len(X))
for n, p in s.FINGERS.items(): tip = np.maximum(tip, np.exp(-(np.linalg.norm(P - p[3], axis=1) / .022) ** 2))
c = mixc(c, col(.055, .042, .032), skin * tip * .9); X0, F0, c0, T0 = X, F, np.clip(c, 0, 1), T
# its tails, with some thickness
tail = body.tails(); TX, TF, TC, TW, n0 = [], [], [], [], 0; rag = np.random.default_rng(2)
for i, (Y, f, uv, dn, chain) in enumerate(tail):
    g = np.zeros_like(Y); q = np.cross(Y[f[:, 1]] - Y[f[:, 0]], Y[f[:, 2]] - Y[f[:, 0]])
    for j in range(3): np.add.at(g, f[:, j], q)
    g /= np.linalg.norm(g, axis=1)[:, None] + 1e-9; Y = Y + g * (.006 * noise(Y * [1, .3, 1], 12, 20))[:, None]
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, idx, cnt = np.unique(e, axis=0, return_index=True, return_counts=True); rim = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])[idx[cnt == 1]]; m = len(Y)
    TX.append(np.r_[Y + g * .0022, Y - g * .0022]); TF.append(np.r_[f, f[:, ::-1] + m, np.c_[rim[:, 1], rim[:, 0], rim[:, 0] + m], np.c_[rim[:, 1], rim[:, 0] + m, rim[:, 1] + m]] + n0); n0 += 2 * m
    k = mixc(np.tile(col(.022, .019, .020), (m, 1)), col(.115, .094, .070), np.clip(dn * .8 - .1 + .35 * noise(Y, 13, 14), 0, 1) * .75); TC.append(np.r_[k, k * (.8 if chain != '' else 1)]); TW += [(chain, d) for d in dn] * 2
TX, TF, TC = np.concatenate(TX), np.concatenate(TF), np.concatenate(TC)
hib = [obj('hi', X0, F0, col=c0), obj('hit', TX, TF, col=TC)]
hand = np.clip((np.where(arm, tarm, 0) - 1.95) / .1, 0, 1); low0 = light(hib[0], 21000 if not QUICK else 16000, 'Cuerpo', .15 + .55 * hand + .3 * np.clip(bent, 0, 1) + .35 * (np.abs(P[:, 1] - 2.3) < .22) * ~arm + .55 * (skin & (P[:, 1] > 2.4))); low1 = obj('t', TX, TF); nlow = len(low0.data.vertices); select(low1, low0); bpy.ops.object.join(); low = low0

# ---------------------------------------------------------------- the heads
def place(which, Y): p, r = body.HEADS[which]; return (Y - body.BASE) @ turn(r).T + p


HX, lows, extra = {}, {}, {}
for which in ('ve', 'oye', 'habla'):
    X, F, N, crack = heads.make(which, .0038 if QUICK else .0026); F, N = outward(X, F); x, y, z = X.T; front = np.clip((z - .02) / .08, 0, 1); ax = np.abs(x)
    base = np.array({'ve': (.60, .55, .45), 'oye': (.56, .46, .36), 'habla': (.63, .55, .44)}[which]); c = np.tile(base, (len(X), 1)); a, b = noise(X, 21, 8), noise(X, 22, 28); fine = noise(X, 23, 90)
    c = mixc(c, col(.36, .28, .19), np.clip(a * .5 + .25, 0, 1) * .75); c = mixc(c, col(.25, .175, .11), np.clip(b * .8 - .1, 0, 1) * .55 + np.clip(fine - .9, 0, 1) * .6); c = mixc(c, col(.24, .20, .16), np.clip((-.13 - y) / .16, 0, 1) * .65); c = mixc(c, col(.30, .22, .15), np.clip((-.02 - z) / .2, 0, 1) * .5)
    c = mixc(c, col(.030, .020, .014), np.clip(crack * 1.5, 0, 1))
    if which == 've':
        e = heads.SEEN['ojo']; d = np.hypot((ax - e[0]) * .95, y - e[1]); c = mixc(c, col(.17, .070, .050), front * np.exp(-((d - .052) / .012) ** 2) * .95); c = mixc(c, col(.17, .12, .10), front * np.exp(-((d - .075) / .030) ** 2) * .75); w = np.exp(-((ax - e[0] - .012 * np.sin(y * 60)) / .008) ** 2) * (y < -.05) * np.clip((y + .19) / .10, 0, 1) * front; c = mixc(c, col(.10, .07, .05), w * .75)
        c = mixc(c, col(.36, .20, .15), np.exp(-((x) ** 2 + (y + .068) ** 2) / .0008) * front * .5)
    if which == 'oye':
        d = np.minimum.reduce([heads.flat(x, y, heads.STITCH[k]) for k in heads.STITCH]); c = mixc(c, col(.22, .075, .055), front * np.exp(-(d / .017) ** 2) * .85); c = mixc(c, col(.020, .012, .010), front * np.exp(-(d / .0045) ** 2)); ear = np.clip((ax - .215) / .03, 0, 1); c = mixc(c, col(.44, .20, .15), ear * .55); c = mixc(c, col(.13, .05, .04), ear * np.exp(-((ax - .245) ** 2 + (y + .02) ** 2) / .0009) * .8)
        for k in 'ID': q = np.exp(-((heads.flat(x, y, heads.STITCH[k]) - .03) / .02) ** 2); c = mixc(c, col(.20, .13, .13), front * q * .5)
    if which == 'habla':
        up = y - heads.grin(x); e = np.maximum((np.abs(up) - heads.gape(x)) * .85, ax - .148); lip = np.exp(-((e - .006) / .009) ** 2) * front; c = mixc(c, col(.26, .035, .030), lip * .92); c = mixc(c, col(.055, .012, .012), np.clip(-e / .004, 0, 1) * (z > .02)); c = mixc(c, col(.38, .13, .10), front * np.exp(-((ax - .12) ** 2 + (y + .03) ** 2) / .0014) * .55); c = mixc(c, col(.25, .12, .09), front * np.exp(-((e - .022) / .012) ** 2) * .45)
        c = mixc(c, col(.21, .17, .15), front * np.exp(-((ax - .078) ** 2 + (y - .03) ** 2) / .0016) * .6)
    g = np.maximum.reduce([front * .55, np.clip((ax - .2) / .03, 0, 1) * (.8 if which == 'oye' else .4), np.zeros(len(X)) + .12]); hi = obj('hi_' + which, place(which, X), F, col=np.clip(c, 0, 1)); lo = light(hi, 9000, 'Cabeza_' + which, g); HX[which] = X; hs, ls = [hi], [lo]
    more = [(heads.thread(which), (.016, .012, .012))]
    if which == 'habla':
        for part, (te, gum) in heads.teeth().items(): more += [(te, (.52, .43, .25)), (gum, (.15, .035, .032))]
    for i, ((Y, f), v) in enumerate(more):
        k = np.tile(v, (len(Y), 1)) * (1 + .18 * noise(Y, 31, 60))[:, None]
        if v[0] > .4: t = np.arange(len(Y)) % 72 // 12; k = mixc(k, col(.20, .11, .05), np.interp(t, [0, 1, 2, 3, 4, 5], [.95, .75, .25, .05, .08, .25]))
        hs.append(obj('x', place(which, Y), f, col=np.clip(k, 0, 1))); lo2 = obj('y', place(which, Y), f); lo2['part'] = i; ls.append(lo2)
    lows[which], extra[which] = ls, hs
    print(which, len(X), len(lo.data.polygons))

# ---------------------------------------------------------------- where one neck becomes three
X, F = body.branches(); F, N = outward(X, F); X = X + N * (.0014 * noise(X * [1, .25, 1], 5, 90) + .0008 * noise(X, 8, 180))[:, None]; c = mixc(np.tile(col(.47, .40, .31), (len(X), 1)), col(.20, .14, .095), np.clip(noise(X, 21, 20) * .7 + .1, 0, 1) * .8); hbr = [obj('hi_r', X, F, col=c)]; lbr = [light(hbr[0], 3600, 'Ramas')]
# and it is sewn there too
r = np.random.default_rng(6); st = []; tree = cKDTree(X)
for x0, y0, x1, y1, n in ((.030, 2.70, .10, 2.93, 9), (-.030, 2.68, -.115, 2.83, 8), (.00, 2.66, .01, 2.96, 9)):
    for t in np.linspace(0, 1, n):
        for zz in (.03, -.13):
            m = V(lerp(x0, x1, t), lerp(y0, y1, t), zz); w = .021 * r.uniform(.8, 1.2); l = V(1, r.normal() * .35, 0); e = np.linspace(-1, 1, 7); p = m + np.outer(e * w, l); d, i = tree.query(p); q = X[i] + N[i] * (.0045 * (1 - e ** 6) - .002)[:, None]
            q = nd.gaussian_filter1d(q, .8, axis=0, mode='nearest'); g = np.linalg.norm(np.diff(q, axis=0), axis=1)
            if g.max() < .022 and g.min() > .0008: st.append(heads.pipe(q, .0025))
Y, f = heads.join(st); hbr.append(obj('x', Y, f, col=np.tile((.016, .012, .012), (len(Y), 1)))); lbr.append(obj('y', Y, f))

# ---------------------------------------------------------------- one picture for the body, another for the heads
def join(l, name): select(*l[::-1]); bpy.ops.object.join() if len(l) > 1 else None; o = bpy.context.view_layer.objects.active; o.name = name; return o


# (what each point of a head belongs to is remembered by a number)
for which, ls in lows.items():
    for i, o in enumerate(ls): o.data.attributes.new('part', 'INT', 'POINT').data.foreach_set('value', np.full(len(o.data.vertices), i, np.int32))
low.name = 'Cuerpo'; headlow = {w: join(l, 'Cabeza_' + w) for w, l in lows.items()}; ramas = join(lbr, 'Ramas'); hbody = join(hib, 'hb'); hheads = join([o for l in extra.values() for o in l] + hbr, 'hh')


def unwrap(l):
    select(*l); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(64), island_margin=.002, area_weight=.3); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.002, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')


unwrap([low]); unwrap(list(headlow.values()) + [ramas])
mt = bpy.data.materials.new('bake'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear(); ln = nt.links
def node(k, **kw):
    n_ = nt.nodes.new(k)
    for a, v in kw.items(): setattr(n_, a, v)
    return n_
def mix(kind_, f, a, b):
    n_ = node('ShaderNodeMix', data_type='RGBA', blend_type=kind_)
    for k, v in ((0, f), (6, a), (7, b)):
        if isinstance(v, (int, float, tuple)): n_.inputs[k].default_value = v
        else: ln.new(v, n_.inputs[k])
    return n_.outputs[2]
def math_(op, a, b, clamp=True):
    n_ = node('ShaderNodeMath', operation=op, use_clamp=clamp)
    for i, v in enumerate((a, b)):
        if isinstance(v, (int, float)): n_.inputs[i].default_value = v
        else: ln.new(v, n_.inputs[i])
    return n_.outputs[0]
at = node('ShaderNodeAttribute', attribute_name='c'); tc = node('ShaderNodeTexCoord'); ao = node('ShaderNodeAmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .06; a2 = node('ShaderNodeAmbientOcclusion', samples=8); a2.inputs['Distance'].default_value = .010; ao.only_local = a2.only_local = True   # not of the lighter one, which lies on it
nz = node('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 260; nz.inputs['Detail'].default_value = 3; ln.new(tc.outputs['Object'], nz.inputs[0]); grain = mix('MULTIPLY', .55, at.outputs['Color'], (1, 1, 1, 1)); rp = node('ShaderNodeMapRange'); rp.inputs[1].default_value = .3; rp.inputs[2].default_value = .7; rp.inputs[3].default_value = .62; rp.inputs[4].default_value = 1.25; ln.new(nz.outputs[0], rp.inputs[0]); cb = node('ShaderNodeCombineColor'); [ln.new(rp.outputs[0], cb.inputs[i]) for i in range(3)]
nt.nodes.remove(grain.node); grain = mix('MULTIPLY', 1., at.outputs['Color'], cb.outputs[0]); grain = mix('MULTIPLY', math_('MULTIPLY', math_('SUBTRACT', 1, ao.outputs['AO']), 1.35), grain, (.20, .115, .070, 1)); grain = mix('MULTIPLY', math_('MULTIPLY', math_('SUBTRACT', 1, a2.outputs['AO']), 1.7), grain, (.16, .085, .050, 1))
em = node('ShaderNodeEmission'); ln.new(grain, em.inputs[0]); om = node('ShaderNodeOutputMaterial'); ln.new(em.outputs[0], om.inputs[0])
for o in (hbody, hheads): o.data.materials.clear(); o.data.materials.append(mt)
SIZE = 1024 if QUICK else 2048; r = scene.render; r.engine = 'CYCLES'; r.bake.use_selected_to_active = True; r.bake.cage_extrusion = .010; r.bake.max_ray_distance = .035; r.bake.margin = 10; r.bake.use_clear = False
def dress(name, hi, lows_, rough, cage=None):
    r.bake.use_cage = cage is not None; r.bake.cage_object = cage
    m = bpy.data.materials.new(name); m.use_nodes = True; tgt = m.node_tree.nodes.new('ShaderNodeTexImage'); ims = []
    for o in lows_: o.data.materials.clear(); o.data.materials.append(m)
    for suffix, k, colour in (('', 'EMIT', True), ('_normal', 'NORMAL', False)):
        im = bpy.data.images.new(name.lower() + suffix, SIZE, SIZE); im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'; im.generated_color = (.2, .2, .2, 1) if colour else (.5, .5, 1, 1); tgt.image = im; m.node_tree.nodes.active = tgt; scene.cycles.samples = (2 if QUICK else 8) if colour else 1
        for o in lows_: select(hi, o); bpy.ops.object.bake(type=k)
        # where nothing was found, what is next to it
        px_ = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(px_); px_ = px_.reshape(SIZE, SIZE, 4); none = px_[..., :3].max(-1) < .006; none = nd.binary_dilation(none, iterations=1) if none.any() else none; i_ = nd.distance_transform_edt(none, return_distances=False, return_indices=True); im.pixels.foreach_set(px_[i_[0], i_[1]].ravel()); im.update()
        im.filepath_raw = f'{TMP}/{name.lower()}{suffix}.png'; im.file_format = 'PNG'; im.save(); ims.append(im)
    t = m.node_tree; t.nodes.remove(tgt); p = t.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = rough; i = t.nodes.new('ShaderNodeTexImage'); i.image = ims[0]; t.links.new(i.outputs[0], p.inputs['Base Color']); j = t.nodes.new('ShaderNodeTexImage'); j.image = ims[1]; k = t.nodes.new('ShaderNodeNormalMap'); t.links.new(j.outputs[0], k.inputs[1]); t.links.new(k.outputs[0], p.inputs['Normal'])
# between its fingers there is little room to look from; everywhere else, more than enough
select(low); cage = low.copy(); cage.data = low.data.copy(); link(cage); Y = points(low); n = np.empty(len(Y) * 3); low.data.vertices.foreach_get('normal', n); n = n.reshape(-1, 3); far = np.where((np.abs(Y[:, 0]) > .95) & (Y[:, 1] < 1.5), .006, .017); cage.data.vertices.foreach_set('co', (B(Y) + n * far[:, None]).ravel()); cage.hide_render = True
dress('Ropa', hbody, [low], .82, cage); bpy.data.objects.remove(cage); dress('Porcelana', hheads, list(headlow.values()) + [ramas], .38); print('baked')
for o in (hbody, hheads): bpy.data.objects.remove(o)

# ---------------------------------------------------------------- bones
allb = dict(body.BONES)
for k, m in (('I', 1), ('D', -1)): p = place('ve', np.array([[heads.SEEN['ojo'][0] * m, *heads.SEEN['ojo'][1:]]]))[0]; allb['Ojo_' + k] = ('Cabeza_ve', p, p + V(0, .05, 0))
p = place('habla', np.array([[0, -.03, .0]]))[0]; allb['Mandibula'] = ('Cabeza_habla', p, p + V(0, .05, 0))
arm_ = bpy.data.armatures.new('Huesos'); rig = bpy.data.objects.new('Tres', arm_); link(rig); select(rig); bpy.ops.object.mode_set(mode='EDIT'); v3 = lambda p: Vector((p[0], -p[2], p[1])); order = []
def make(n_):
    if n_ in order: return
    p, h, t = allb[n_]
    if p: make(p)
    e = arm_.edit_bones.new(n_); e.head, e.tail = v3(h), v3(t); e.roll = 0; e.parent = arm_.edit_bones[p] if p else None; order.append(n_)
for n_ in allb: make(n_)
h = allb['Mano_D']; e = arm_.edit_bones.new('Agarre'); e.head = v3(h[2] - s.across * V(-1, 1, 1) * .035); e.tail = e.head + Vector((0, 0, .1)); e.parent = arm_.edit_bones['Mano_D']; order.append('Agarre'); bpy.ops.object.mode_set(mode='OBJECT')
free = lambda n_: n_ in ('Agarre', 'Mandibula') or n_.startswith(('Faldon', 'Ojo', 'Cabeza_')); bones = [n_ for n_ in order if not free(n_)]
for n_ in order: arm_.bones[n_].use_deform = n_ in bones
PX, PF, _, _ = body.solid(.0055, True); lab = nd_label(PF, len(PX)); keep = lab[PF[:, 0]] == np.bincount(lab).argmax(); PF = PF[keep]; ids, inv = np.unique(PF, return_inverse=True); PX, PF = PX[ids], inv.reshape(-1, 3); px = obj('px', PX, PF); m = px.modifiers.new('d', 'DECIMATE'); m.ratio = 36000 / len(PF); select(px); bpy.ops.object.modifier_apply(modifier='d'); select(px, rig); bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for n_ in order: arm_.bones[n_].use_deform = True
names_ = [g_.name for g_ in px.vertex_groups]; W = np.zeros((len(px.data.vertices), len(bones))); at_ = {n_: i for i, n_ in enumerate(bones)}
for v in px.data.vertices:
    for g_ in v.groups: W[v.index, at_[names_[g_.group]]] = g_.weight
ok = W.sum(1) > .5; print('heat on', int(ok.sum()), 'of', len(ok)); assert ok.mean() > .97
PT = cKDTree(points(px)[ok]); PW = W[ok]; bpy.data.objects.remove(px)
def heat(X): d, i = PT.query(X, 4); k = 1 / (d + .002) ** 2; return (PW[i] * k[..., None]).sum(1) / k.sum(1)[:, None]


def weigh(o, W, bones):
    E_ = np.array([(e.vertices[0], e.vertices[1]) for e in o.data.edges]); top = np.argsort(-W, 1)[:, 4:]; W = W.copy(); np.put_along_axis(W, top, 0, 1); W /= W.sum(1, keepdims=True); o.vertex_groups.clear()
    for i, n_ in enumerate(bones):
        l = np.nonzero(W[:, i] > .004)[0]
        if len(l):
            g_ = o.vertex_groups.new(name=n_)
            for v in l: g_.add([int(v)], float(W[v, i]), 'REPLACE')
    o.parent = rig; md = o.modifiers.new('Huesos', 'ARMATURE'); md.object = rig


X = points(low); W = heat(X); E_ = np.array([(e.vertices[0], e.vertices[1]) for e in low.data.edges]); deg = np.bincount(E_.ravel(), minlength=len(W))[:, None] + 1e-9
for _ in range(5): S_ = np.zeros_like(W); np.add.at(S_, E_[:, 0], W[E_[:, 1]]); np.add.at(S_, E_[:, 1], W[E_[:, 0]]); W = .5 * W + .5 * S_ / deg
chains = ['Faldon_' + c + n for c in 'IDA' for n in '12']; W = np.c_[W, np.zeros((len(W), 6))]
# the tails hang from the hips, and not from the legs
d, i = cKDTree(TX).query(X[nlow:]); print('tails off by', d.max())
for v, j in enumerate(i):
    chain, t = TW[j]; W[nlow + v] = 0; a = np.clip(t / .25, 0, 1); b = np.clip((t - .30) / .4, 0, 1); W[nlow + v, at_['Cadera']] = 1 - a; W[nlow + v, len(bones) + chains.index(chain + '1')] = a * (1 - b); W[nlow + v, len(bones) + chains.index(chain + '2')] = a * b
weigh(low, W, bones + chains)
for which, o in headlow.items():
    n = len(o.data.vertices); W = np.zeros((n, 2)); W[:, 0] = 1
    if which == 'habla':
        part = np.empty(n, np.int32); o.data.attributes['part'].data.foreach_get('value', part); p, q = body.HEADS[which]; X = (points(o) - p) @ turn(q) + body.BASE; x, y, z = X.T; k = np.clip((heads.grin(x) - y) / .012, 0, 1) * np.clip((z + .015) / .06, 0, 1) * np.clip((y + .30) / .06, 0, 1) * np.clip((.185 - np.abs(x)) / .05, 0, 1); inside = z < .10; W[:, 1] = np.where(part == 0, k, np.where(part >= 4, 1., 0.)); W[:, 0] = 1 - W[:, 1]   # its lower teeth, and the gum under them
    weigh(o, W, ['Cabeza_' + which, 'Mandibula']) if which == 'habla' else weigh(o, W[:, :1], ['Cabeza_' + which])
X = points(ramas); W = np.zeros((len(X), 5)); base = np.clip((X[:, 1] - 2.62) / .12, 0, 1); W[:, 0] = 1 - base; near = np.stack([np.exp(-(np.linalg.norm(X - p, axis=1) / .085) ** 2) for p, _ in body.HEADS.values()], 1); near[near < .02] = 0; W[:, 1] = base * np.clip(1 - near.sum(1), 0, 1); W[:, 2:] = near * base[:, None]; weigh(ramas, W, ['Cuello3', 'Cabeza', 'Cabeza_ve', 'Cabeza_oye', 'Cabeza_habla'])

# ---------------------------------------------------------------- its eyes: wet, and never shut
n = 512; v, u = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; a = np.hypot(u, v) * 1.75; t = np.arctan2(v, u); G = np.stack([u, v, u * 0], -1).reshape(-1, 3); im = np.tile(np.array([.66, .60, .50]), (n, n, 1)); q = lambda k, sc: noise(G, k, sc).reshape(n, n)
vein = np.clip(1 - np.abs(np.sin(t * 11 + q(1, 5) * 1.6 + q(2, 14) * .5)) * 9 * (.25 + .5 / (a + .2)), 0, 1) * np.clip((a - .62) / .5, 0, 1); im = im + (np.array([.42, .05, .04]) - im) * (vein * .75)[..., None]; im = im + (np.array([.40, .13, .10]) - im) * (np.clip((a - .85) / .55, 0, 1) * .6)[..., None]
iris = .5 + .5 * np.sin(t * 90 + q(3, 9) * 5) * .5 + .3 * q(4, 20); ir = np.array([.33, .36, .33]) * (.55 + .7 * iris[..., None]); k = np.clip((.50 - a) / .03, 0, 1)[..., None]; im = im + (ir - im) * k; im *= (1 - .88 * np.exp(-((a - .50) / .045) ** 2))[..., None]; im *= (1 - np.clip((.115 + .006 * np.sin(t * 5) - a) / .02, 0, 1))[..., None]
srgb = np.where(im < .0031308, im * 12.92, 1.055 * np.clip(im, 0, 1) ** (1 / 2.4) - .055); e = bpy.data.images.new('ojo', n, n); e.pixels.foreach_set(np.c_[np.clip(srgb, 0, 1).reshape(-1, 3), np.ones(n * n)].astype('f').ravel()); e.filepath_raw = f'{TMP}/ojo.png'; e.file_format = 'PNG'; e.save()
em_ = bpy.data.materials.new('Ojo'); em_.use_nodes = True; p = em_.node_tree.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = .06; i = em_.node_tree.nodes.new('ShaderNodeTexImage'); i.image = e; em_.node_tree.links.new(i.outputs[0], p.inputs['Base Color'])
for k, m in (('I', 1), ('D', -1)): Y, f, uv = heads.eye(); o = obj('Ojo_' + k, place('ve', Y + V(heads.SEEN['ojo'][0] * m, *heads.SEEN['ojo'][1:])), f, uv); o.data.materials.append(em_); weigh(o, np.ones((len(Y), 1)), ['Ojo_' + k])
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('tris', {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}, 'bones', len(arm_.bones))
