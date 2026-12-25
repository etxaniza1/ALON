"""Puts it together: skin, crown, petals on its back, one painted texture for the body, bones and weights.
python3 build.py painting.png out.blend [--quick]"""
import sys, math, os, numpy as np, bpy, bmesh
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from mathutils import Vector
import shape, face
from shape import V, HEAD, DISC, BONES, unit, lerp

src, out = sys.argv[1:3]; QUICK = '--quick' in sys.argv; TMP = os.path.dirname(out) or '.'
rng = np.random.default_rng(11)
B = lambda X: np.c_[X[:, 0], -X[:, 2], X[:, 1]]   # the game's axes to Blender's
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; link = bpy.context.collection.objects.link


def obj(name, X, F, uv=None):
    m = bpy.data.meshes.new(name); m.vertices.add(len(X)); m.vertices.foreach_set('co', B(np.asarray(X, float)).ravel()); F = np.asarray(F, int); m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, F.size, 3)); m.update(calc_edges=True); m.validate()
    if uv is not None: m.uv_layers.new(name='UV').data.foreach_set('uv', uv[F.ravel()].ravel())
    m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool)); o = bpy.data.objects.new(name, m); link(o); return o


def noise(P, seed, scale):
    """Smooth noise in space, about -1..1."""
    r_ = np.random.default_rng(seed); g = r_.standard_normal((32, 32, 32)); return nd.map_coordinates(g, (P * scale + seed * 3.7).T % 32, order=2, mode='grid-wrap') * 1.1


# ---------------------------------------------------------------- the skin, fine
X, F = shape.solid(.005 if QUICK else .004); print('solid', X.shape)
hi = obj('hi', X, F); hi.data.update(); N = np.empty(len(X) * 3); hi.data.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); N = np.c_[N[:, 0], N[:, 2], -N[:, 1]]
# which limb each point is on, how far along it and round it
A_ = np.abs(X[:, 0]); P = np.c_[A_, X[:, 1:]]; s = shape
def along(a, b, P): d = b - a; return ((P - a) @ d) / (d @ d)
def off(a, b, P): t = np.clip(along(a, b, P), 0, 1); return np.linalg.norm(P - a - t[:, None] * (b - a), axis=1)
armd = np.minimum.reduce([off(s.SHOULDER, s.ELBOW, P), off(s.ELBOW, s.WRIST, P), off(s.WRIST, s.WRIST + s.arm * .5, P) - .04]); arm = (armd < .066) | ((np.linalg.norm(P - s.WRIST, axis=1) < .60) & ((P - s.WRIST) @ s.arm > .02))
tarm = np.where(along(s.ELBOW, s.WRIST, P) > 0, 1 + along(s.ELBOW, s.WRIST, P), np.clip(along(s.SHOULDER, s.ELBOW, P), 0, 1)) * arm   # 0 shoulder, 1 elbow, 2 wrist
tleg = np.where(P[:, 1] < s.KNEE[1], 1 + (s.KNEE[1] - P[:, 1]) / (s.KNEE[1] - s.ANKLE[1]), (s.HIP[1] - P[:, 1]) / (s.HIP[1] - s.KNEE[1])) * (~arm)
head = np.linalg.norm((X - HEAD) * [1, 1, 1.6], axis=1) < .47
# drawn tight along its bones, and creased across its joints
axis = np.where(arm[:, None], s.arm, [0, 1, 0]); axis = np.where(head[:, None], [0, .2, .1], axis); axis = axis * np.where(X[:, :1] < 0, [-1, 1, 1], 1)
squeeze = P * 1.0 - (P * axis).sum(1)[:, None] * axis * .88
Q = X - (X * axis).sum(1)[:, None] * axis * .88
fibre = noise(Q, 3, 95) * .6 + noise(Q, 4, 190) * .4; lump = noise(X, 5, 26); pore = noise(X, 6, 210)
joint = np.exp(-((tarm - 1) / .055) ** 2) + np.exp(-((tarm - 2) / .05) ** 2) + np.exp(-((tleg - 1) / .07) ** 2) + np.exp(-((tleg - 2) / .06) ** 2); joint = np.clip(joint, 0, 1)
phase = np.where(arm, tarm * 105, tleg * 100) + noise(X, 7, 22) * 2.2; crease = -np.exp(-(np.sin(phase) / .33) ** 2) * joint
hand = np.clip((tarm - 1.95) / .1, 0, 1); foot = np.clip((tleg - 1.92) / .1, 0, 1) * (~arm)
amp = np.where(head, .5, 1.) * (1 - .55 * np.maximum(hand, foot))
X = X + N * (amp * (fibre * .0021 + lump * .0024 + pore * .0005) + crease * .0022)[:, None]
hi.data.vertices.foreach_set('co', B(X).ravel()); hi.data.update()
burn = np.clip(np.maximum(np.clip((tarm - .72) / .62, 0, 1), np.clip((tleg - .16) / .95, 0, 1) * (~arm) * (P[:, 1] < 1.72)) + .26 * noise(Q, 8, 12) * np.where(arm, np.clip((tarm - .45) / .3, 0, 1), np.clip((tleg - .02) / .25, 0, 1)), 0, 1)
c = hi.data.color_attributes.new('burn', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.c_[burn, joint, np.clip(-fibre, 0, 1), np.ones(len(X))].ravel())

# ---------------------------------------------------------------- and light
low = hi.copy(); low.data = hi.data.copy(); low.name = 'Cuerpo'; link(low)
g = low.vertex_groups.new(name='keep'); w = np.clip(.18 + .55 * np.maximum(hand, foot) + .35 * joint + .25 * (P[:, 1] > 2.0) * (~head), 0, 1); q = np.round(w * 10).astype(int)
for k in range(11): g.add(np.nonzero(q == k)[0].tolist(), k / 10, 'REPLACE')
m = low.modifiers.new('d', 'DECIMATE'); m.ratio = 27000 / len(F); m.vertex_group = 'keep'; m.invert_vertex_group = True; m.vertex_group_factor = 2.5; m.use_symmetry = False
bpy.context.view_layer.objects.active = low; bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); bpy.ops.object.modifier_apply(modifier='d'); low.vertex_groups.clear(); low.data.color_attributes.remove(low.data.color_attributes['burn'])
# what is behind the painting is not there
b = bmesh.new(); b.from_mesh(low.data)
bmesh.ops.delete(b, geom=[f for f in b.faces if (lambda c: -c.y > HEAD[2] - .012 and math.hypot(c.x, c.z - HEAD[1]) < DISC * .95)(f.calc_center_median())], context='FACES'); b.to_mesh(low.data); b.free(); print('low', len(low.data.polygons))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.003, area_weight=.3); bpy.ops.uv.pack_islands(margin=.003, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- its skin is that of its face
img = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255


def quilt(boxes, size=1024, patch=120, lap=36):
    """More of the same skin: pieces of it, cut where they meet best."""
    n = (size) // (patch - lap); step = patch - lap; big = np.zeros((n * step + patch, n * step + patch, 3), np.float32); pool = []
    for x0, y0, x1, y1 in boxes:
        for _ in range(170): a, b = rng.integers(x0, x1 - patch), rng.integers(y0, y1 - patch); t = img[b:b + patch, a:a + patch]; pool += [t, t[:, ::-1]]
    pool = np.array(pool); pool = pool / pool.mean((1, 2), keepdims=True) * (.65 * pool.mean((0, 1, 2)) + .35 * pool.mean((1, 2), keepdims=True))
    def seam(e):
        c = e.copy()
        for i in range(1, len(c)): c[i] += nd.minimum_filter1d(c[i - 1], 3, mode='nearest')
        o = np.zeros(len(c), int); o[-1] = c[-1].argmin()
        for i in range(len(c) - 2, -1, -1): lo = max(0, o[i + 1] - 1); o[i] = lo + c[i, lo:o[i + 1] + 2].argmin()
        return o
    for i in range(n + 1):
        for j in range(n + 1):
            y, x = i * step, j * step; was = big[y:y + patch, x:x + patch]; e = np.zeros(len(pool))
            if j: e += ((pool[:, :, :lap] - was[:, :lap]) ** 2).sum((1, 2, 3))
            if i: e += ((pool[:, :lap] - was[:lap]) ** 2).sum((1, 2, 3))
            p = pool[rng.choice(np.argsort(e)[:6])]; k = np.ones((patch, patch), np.float32)
            if j: o = seam(((p[:, :lap] - was[:, :lap]) ** 2).sum(-1)); k *= np.arange(patch)[None] >= o[:, None]
            if i: o = seam(((p[:lap] - was[:lap]) ** 2).sum(-1).T); k *= np.arange(patch)[:, None] >= o[None]
            k = nd.gaussian_filter(k, 1.6)[..., None] if i or j else k[..., None]; big[y:y + patch, x:x + patch] = was * (1 - k) + p * k
    return big[:size, :size]


tile = quilt([(640, 400, 1400, 700), (420, 860, 640, 1180)]); Image.fromarray((np.clip(tile, 0, 1) * 255).astype('u1')).save(f'{TMP}/skin.png')

mt = bpy.data.materials.new('bake'); mt.use_nodes = True; nt = mt.node_tree; nd_ = nt.nodes; ln = nt.links; nd_.clear(); new = nd_.new
def node(kind, **kw):
    n_ = new(kind)
    for k, v in kw.items(): setattr(n_, k, v)
    return n_
tc = node('ShaderNodeTexCoord'); mp = node('ShaderNodeMapping'); mp.inputs['Scale'].default_value = [1 / (1024 * face.S)] * 3; mp.inputs['Rotation'].default_value = (.35, .55, .2); ln.new(tc.outputs['Object'], mp.inputs[0])
ti = node('ShaderNodeTexImage', projection='BOX', projection_blend=.35, extension='MIRROR'); ti.image = bpy.data.images.load(f'{TMP}/skin.png'); ln.new(mp.outputs[0], ti.inputs[0])
at = node('ShaderNodeAttribute', attribute_name='burn'); sp = node('ShaderNodeSeparateColor'); ln.new(at.outputs['Color'], sp.inputs[0])
def math_(op, a, b=None, clamp=False):
    n_ = node('ShaderNodeMath', operation=op, use_clamp=clamp)
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n_.inputs[i].default_value = v
        else: ln.new(v, n_.inputs[i])
    return n_.outputs[0]
def mix(kind, f, a, b):
    n_ = node('ShaderNodeMix', data_type='RGBA', blend_type=kind)
    for k, v in ((0, f), (6, a), (7, b)):
        if isinstance(v, (int, float, tuple)): n_.inputs[k].default_value = v
        else: ln.new(v, n_.inputs[k])
    return n_.outputs[2]
ao = node('ShaderNodeAmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .10; fineao = node('ShaderNodeAmbientOcclusion', samples=8); fineao.inputs['Distance'].default_value = .012
hollow = math_('SUBTRACT', 1, ao.outputs['AO'], True); deep = math_('MULTIPLY', math_('SUBTRACT', 1, fineao.outputs['AO'], True), 1.9, True)
skin = mix('MULTIPLY', 1., ti.outputs[0], (.80, .84, .84, 1)); skin = mix('MULTIPLY', math_('MULTIPLY', hollow, 1.7, True), skin, (.27, .15, .08, 1)); skin = mix('MULTIPLY', deep, skin, (.22, .12, .06, 1)); skin = mix('MULTIPLY', math_('MULTIPLY', sp.outputs[1], .5), skin, (.50, .36, .24, 1)); skin = mix('MULTIPLY', math_('MULTIPLY', sp.outputs[2], .55, True), skin, (.36, .22, .12, 1))
# scorched from the elbows and the knees on, and where it cracks there is still gold
vo = node('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = 34; vm = node('ShaderNodeMapping'); nz = node('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 24; ln.new(tc.outputs['Object'], nz.inputs[0]); ad = node('ShaderNodeMix', data_type='RGBA', blend_type='ADD'); ad.inputs[0].default_value = .045; ln.new(tc.outputs['Object'], ad.inputs[6]); ln.new(nz.outputs['Color'], ad.inputs[7]); ln.new(ad.outputs[2], vo.inputs[0])
line_ = math_('SUBTRACT', 1, math_('MULTIPLY', vo.outputs[0], 17), True); line_ = math_('POWER', line_, 3.)
v2 = node('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); v2.inputs['Scale'].default_value = 13; ln.new(ad.outputs[2], v2.inputs[0]); l2 = math_('POWER', math_('SUBTRACT', 1, math_('MULTIPLY', v2.outputs[0], 15), True), 4.); skin = mix('MIX', math_('MULTIPLY', l2, .85), skin, (.20, .085, .022, 1))
bw = node('ShaderNodeRGBToBW'); ln.new(ti.outputs[0], bw.inputs[0]); coal = mix('MIX', math_('MULTIPLY', bw.outputs[0], .9, True), (.010, .007, .006, 1), (.085, .050, .030, 1)); coal = mix('MULTIPLY', deep, coal, (.25, .2, .2, 1))
b0 = sp.outputs[0]; edge = math_('MULTIPLY', math_('MULTIPLY', b0, math_('SUBTRACT', 1, b0)), 4, True); skin = mix('MULTIPLY', edge, skin, (.55, .27, .10, 1)); col = mix('MIX', math_('POWER', b0, .8), skin, coal)
gold = math_('MULTIPLY', line_, math_('MULTIPLY', math_('MULTIPLY', b0, 1.6, True), math_('SUBTRACT', 1.15, math_('MULTIPLY', b0, .55)), True), True); col = mix('MIX', gold, col, (.62, .30, .045, 1))
em = node('ShaderNodeEmission'); ln.new(col, em.inputs[0]); om = node('ShaderNodeOutputMaterial'); ln.new(em.outputs[0], om.inputs[0]); hi.data.materials.append(mt)
SIZE = 1024 if QUICK else 2048; body = bpy.data.materials.new('Cuerpo'); body.use_nodes = True; tgt = body.node_tree.nodes.new('ShaderNodeTexImage'); low.data.materials.clear(); low.data.materials.append(body)
r = scene.render; r.engine = 'CYCLES'; scene.cycles.samples = 4 if QUICK else 8; scene.cycles.use_denoising = False; r.bake.use_selected_to_active = True; r.bake.cage_extrusion = .012; r.bake.max_ray_distance = .03; r.bake.margin = 12
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
def bake(name, kind, colour):
    im = bpy.data.images.new(name, SIZE, SIZE); im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'; tgt.image = im; body.node_tree.nodes.active = tgt; bpy.ops.object.bake(type=kind); im.filepath_raw = f'{TMP}/{name}.png'; im.file_format = 'PNG'; im.save(); return im
colour = bake('cuerpo', 'EMIT', True); scene.cycles.samples = 1; normal = bake('cuerpo_normal', 'NORMAL', False); print('baked')
bpy.data.objects.remove(hi)

# ---------------------------------------------------------------- its crown, and what has come off it on to its back
q = face.build(src); allb = dict(BONES); allb.update(q['bones']); fx, ff, fuv, fw = q['X'], q['F'], q['uv'], q['W']
lowX = np.empty(len(low.data.vertices) * 3); low.data.vertices.foreach_get('co', lowX); lowX = lowX.reshape(-1, 3); lowX = np.c_[lowX[:, 0], lowX[:, 2], -lowX[:, 1]]; ln_ = np.empty(len(lowX) * 3); low.data.vertices.foreach_get('normal', ln_); ln_ = ln_.reshape(-1, 3); lowN = np.c_[ln_[:, 0], ln_[:, 2], -ln_[:, 1]]; tree = cKDTree(lowX)
petals = []
spots = []
for i in range(11): y = 2.56 - i * .075; spots.append((V((-1) ** i * .020, y, -.40), V(0, 0, 1), V((-1) ** i * .55, -.8, 0), .92 - .045 * i, .9))
for i in range(26): a_ = (i + .5 * (i % 2)) * 2 * np.pi / 26; r_ = .355 if i % 2 else .275; spots.append((HEAD + V(r_ * np.sin(a_), r_ * np.cos(a_), -.6), V(0, 0, 1), V(np.sin(a_), np.cos(a_), 0), 1.0 if i % 2 else .8, .35))
for side in (1, -1):
    m_ = V(side, 1, 1)
    for t, k in ((.02, .95), (.09, .85), (.18, .75), (.29, .6), (.42, .48), (.93, .55)): p = lerp(s.SHOULDER, s.ELBOW, t); spots.append(((p + s.across * .3 + V(0, 0, -.10 + .05 * (k * 100 % 3))) * m_, -unit(s.across + V(0, 0, -.25)) * m_, unit(s.arm + V(0, 0, -.2)) * m_, k, .5))
    for t, k in ((.12, .55), (.27, .45), (.45, .36)): p = lerp(s.ELBOW, s.WRIST, t); spots.append(((p + s.across * .3) * m_, -s.across * m_, s.arm * m_, k, .5))
    for y, k in ((1.80, .75), (1.70, .6), (.90, .5), (.66, .4)): spots.append((V(side * .5, y, -.02 if y > 1 else .03), V(-side, 0, 0), V(0, -1, -.35), k, .5))
rays = [j for j in q['rays'] if len(q['rays'][j]) > 20]
for n_, (p, d, down, k, up_) in enumerate(spots):
    d = unit(d); hits = low.ray_cast(Vector((p[0], -p[2], p[1])), Vector((d[0], -d[2], d[1])))
    if not hits[0]: continue
    at_ = V(hits[1].x, hits[1].z, -hits[1].y); no = V(hits[2].x, hits[2].z, -hits[2].y); down = unit(down - no * (down @ no)); j = rays[(n_ * 5) % len(rays)]; f_ = ff[q['rays'][j]]; ids, inv = np.unique(f_, return_inverse=True); root, tip = q['bones'][f'Rayo{j + 1:02d}a'][1], q['bones'][f'Rayo{j + 1:02d}b'][2]
    u = unit(tip - root); side_ = np.cross(V(0, 0, 1), u); rel = fx[ids] - root; a, b_, c_ = rel @ u, rel @ side_, rel[:, 2]; L = np.linalg.norm(tip - root); t = np.clip(a / L, 0, 1); out_ = np.cross(no, down); lift = up_ + .5 * t ** 1.3
    Y = at_ - no * .012 + k * (a[:, None] * down * .94 + b_[:, None] * out_ * 1.0 + (np.abs(c_) * .4 + lift * L * .55 * t)[:, None] * no); tri = inv.reshape(-1, 3)
    g_ = np.cross(Y[tri[:, 1]] - Y[tri[:, 0]], Y[tri[:, 2]] - Y[tri[:, 0]]).sum(0) @ no
    if g_ < 0: tri = tri[:, ::-1]
    Y2 = np.r_[Y, Y - no * .003]; petals.append((Y2, np.r_[tri, tri[:, ::-1] + len(Y)], np.r_[fuv[ids], fuv[ids]], at_))
print('petals', len(petals))

# ---------------------------------------------------------------- bones
arm_ = bpy.data.armatures.new('Huesos'); rig = bpy.data.objects.new('Sol', arm_); link(rig); bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
v3 = lambda p: Vector((p[0], -p[2], p[1]))
order = []
def make(n_):
    if n_ in order: return
    p, h, t = allb[n_]
    if p: make(p)
    e = arm_.edit_bones.new(n_); e.head, e.tail = v3(h), v3(t); e.roll = 0; e.parent = arm_.edit_bones[p] if p else None; order.append(n_)
for n_ in allb: make(n_)
# what it holds when it is going to throw
h = allb['Mano_D']; e = arm_.edit_bones.new('Agarre'); e.head = v3(h[2] - V(0, 0, 0) - s.across * V(-1, 1, 1) * .035); e.tail = e.head + Vector((0, 0, .1)); e.parent = arm_.edit_bones['Mano_D']; order.append('Agarre')
bpy.ops.object.mode_set(mode='OBJECT')
bones = [n_ for n_ in order if not n_.startswith('Rayo') and n_ not in ('Mandibula', 'Agarre')]
# bone heat gives every point of the skin to the bones that see it
for n_ in order: arm_.bones[n_].use_deform = n_ in bones
PX, PF = shape.solid(.005); px = obj('px', PX, PF); m = px.modifiers.new('d', 'DECIMATE'); m.ratio = 40000 / len(PF); bpy.ops.object.select_all(action='DESELECT'); px.select_set(True); bpy.context.view_layer.objects.active = px; bpy.ops.object.modifier_apply(modifier='d')
# on a plain copy of it, whole and closed, which never fails; and from there to the one that is seen
rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for n_ in order: arm_.bones[n_].use_deform = True
names = [g_.name for g_ in px.vertex_groups]; W = np.zeros((len(px.data.vertices), len(bones))); col_ = {n_: i for i, n_ in enumerate(bones)}
for v in px.data.vertices:
    for g_ in v.groups: W[v.index, col_[names[g_.group]]] = g_.weight
ok = W.sum(1) > .5; print('heat on', int(ok.sum()), 'of', len(ok)); assert ok.mean() > .98
near, at_ = cKDTree(np.array([(v.co.x, v.co.z, -v.co.y) for v in px.data.vertices])[ok]).query(lowX, 4); k = 1 / (near + .002) ** 2; W = (W[ok][at_] * k[..., None]).sum(1) / k.sum(1)[:, None]; bpy.data.objects.remove(px)
low.parent = rig; md = low.modifiers.new('Huesos', 'ARMATURE'); md.object = rig
# the ball of its head goes with the head and nothing else
hd = np.linalg.norm((lowX - HEAD) * [1, 1, 1.7], axis=1); k = np.clip((.50 - hd) / .07, 0, 1) * (lowX[:, 1] > 2.84); W *= (1 - k)[:, None]; W[:, col_['Cabeza']] += k
E_ = np.array([(e.vertices[0], e.vertices[1]) for e in low.data.edges]); deg = np.bincount(E_.ravel(), minlength=len(W))[:, None] + 1e-9
for _ in range(3 if QUICK else 4): S_ = np.zeros_like(W); np.add.at(S_, E_[:, 0], W[E_[:, 1]]); np.add.at(S_, E_[:, 1], W[E_[:, 0]]); W = .5 * W + .5 * S_ / deg
top = np.argsort(-W, 1)[:, 4:]; np.put_along_axis(W, top, 0, 1); W /= W.sum(1, keepdims=True); low.vertex_groups.clear()
for i, n_ in enumerate(bones):
    g_ = low.vertex_groups.new(name=n_)
    for v in np.nonzero(W[:, i] > .004)[0]: g_.add([int(v)], float(W[v, i]), 'REPLACE')

# the painting: its face, its crown and the petals share it
XX, FF, UU, WW, n0 = [fx], [ff], [fuv], list(fw), len(fx)
for Y, tri, uv_, at_ in petals: XX.append(Y); FF.append(tri + n0); UU.append(uv_); n0 += len(Y); w_ = W[tree.query(at_)[1]]; WW += [{bones[i]: w_[i] for i in np.nonzero(w_)[0]}] * len(Y)
fo = obj('Cara', np.concatenate(XX), np.concatenate(FF), np.concatenate(UU))
def weigh(o, ws):
    by = {}
    for i, w_ in enumerate(ws):
        for n_, v in w_.items():
            if v > .003: by.setdefault(n_, []).append((i, float(v)))
    for n_, l in by.items():
        g_ = o.vertex_groups.new(name=n_)
        for i, v in l: g_.add([i], v, 'REPLACE')
    o.parent = rig; md = o.modifiers.new('Huesos', 'ARMATURE'); md.object = rig
weigh(fo, WW)
# the ray in its hand, a little larger than life
j = max(rays, key=lambda j: np.linalg.norm(q['bones'][f'Rayo{j + 1:02d}b'][2] - q['bones'][f'Rayo{j + 1:02d}a'][1])); f_ = ff[q['rays'][j]]; ids, inv = np.unique(f_, return_inverse=True); root, tip = q['bones'][f'Rayo{j + 1:02d}a'][1], q['bones'][f'Rayo{j + 1:02d}b'][2]; hold = V(*[rig.data.bones['Agarre'].head_local[i] for i in (0, 2, 1)]) * [1, 1, -1]
u = unit(tip - root); sd = np.cross(V(0, 0, 1), u); rel = fx[ids] - root; L = np.linalg.norm(tip - root); m_ = V(-1, 1, 1); k = 2.1; Y = k * ((rel @ u - L * .22)[:, None] * V(0, 0, 1) + (rel @ sd * .8)[:, None] * (s.arm * m_) + rel[:, 2:] * (s.across * m_)); tri = inv.reshape(-1, 3); Y = np.r_[Y, Y - s.across * m_ * .012] + hold; ro = obj('Rayo', Y, np.r_[tri, tri[:, ::-1] + len(ids)], np.r_[fuv[ids], fuv[ids]]); weigh(ro, [{'Agarre': 1.}] * len(Y))

# the painting without its blue: what is round it goes on outwards
a = q['alpha']; a2 = nd.binary_erosion(a, iterations=3); i_ = nd.distance_transform_edt(~a2, return_distances=False, return_indices=True); im = (img[i_[0], i_[1]] * 255).astype('u1'); Image.fromarray(im).resize((SIZE, SIZE), Image.LANCZOS).save(f'{TMP}/cara.png')
def paint(m_, col, nor=None):
    t = m_.node_tree; p = t.nodes.get('Principled BSDF') or t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = .72; i = t.nodes.new('ShaderNodeTexImage'); i.image = col; t.links.new(i.outputs[0], p.inputs['Base Color'])
    if nor: j = t.nodes.new('ShaderNodeTexImage'); j.image = nor; k = t.nodes.new('ShaderNodeNormalMap'); t.links.new(j.outputs[0], k.inputs[1]); t.links.new(k.outputs[0], p.inputs['Normal'])
body.node_tree.nodes.remove(tgt); paint(body, colour, normal); fm = bpy.data.materials.new('Cara'); fm.use_nodes = True; paint(fm, bpy.data.images.load(f'{TMP}/cara.png')); fo.data.materials.append(fm); ro.data.materials.append(fm)
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('tris', len(low.data.polygons), len(fo.data.polygons), 'bones', len(arm_.bones))
