"""How the things out in the meadow are made in Blender: parts with their own grain, materials that have been out for years,
and one picture for all of them, baked. Everything is said in the axes of the game: x right, y up, z towards whoever looks. Metres."""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
import numpy as np
from kit import box, lathe, tube, curve, loft, sheet, moved, rect, front, level, join, TAU, A

rng = np.random.default_rng(11)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
TO = lambda p: np.c_[p[:, 0], -p[:, 2], p[:, 1]]


class Piece:
    """One thing. `dense`: points of the picture for each metre of it."""
    all = []

    def __init__(self, name, dense): self.name, self.dense, self.parts = name, dense, []; Piece.all.append(self)

    def add(self, shape, stuff, grain='y', bevel=0., seg=2, ring=0, sharp=40, at=(0, 0, 0), turn=(0, 0, 0), warp=0., cut=0., dense=1., about=(0, 0, 0)):
        """grain: which way its fibres run, before it is turned. ring: so many points in each of its loops, so that it is opened along one line.
        warp: how far out of true it has gone. cut: no longer than this between points, for the warp."""
        p, f = shape; p = np.array(p, float)
        if stuff.name == 'iron' and np.ptp(p, axis=0).max() < .06: dense *= .45
        me = bpy.data.meshes.new('m'); me.from_pydata(p.tolist(), [], [list(map(int, q)) for q in f]); me.validate()
        b = bmesh.new(); b.from_mesh(me); b.verts.ensure_lookup_table()
        if ring:
            for e in b.edges:
                i, j = (v.index for v in e.verts)
                if i % ring == 0 and j % ring == 0: e.seam = True
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        if cut:
            for _ in range(6):
                long = [e for e in b.edges if e.calc_length() > cut]
                if not long: break
                bmesh.ops.subdivide_edges(b, edges=long, cuts=1, use_grid_fill=True)
        b.to_mesh(me); b.free(); o = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(o)
        if bevel: m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(35); m.use_clamp_overlap = True
        done = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
        q = np.empty(len(done.vertices) * 3, 'f4'); done.vertices.foreach_get('co', q); q = q.reshape(-1, 3).astype(float)
        # Its fibres run along the second number.
        g = {'y': q, 'x': q[:, [1, 0, 2]], 'z': q[:, [0, 2, 1]]}[grain] + rng.uniform(-40, 40, 3); at_ = done.attributes.new('grain', 'FLOAT_VECTOR', 'POINT'); at_.data.foreach_set('vector', g.astype('f4').ravel())
        if warp:
            k = rng.uniform(0, TAU, 6); l = {'x': 0, 'y': 1, 'z': 2}[grain]
            for n, a in enumerate(i for i in range(3) if i != l): q[:, a] += warp * (np.sin(q[:, l] * 2.3 + k[n]) + .4 * np.sin(q[:, l] * 7.1 + k[n + 2])) * (1 if n else .6)
        q, _ = moved((q, []), at, turn, 1., about); done.vertices.foreach_set('co', TO(q).astype('f4').ravel())
        o = bpy.data.objects.new(self.name, done); bpy.context.collection.objects.link(o); done.materials.append(stuff)
        b = bmesh.new(); b.from_mesh(done)
        for e in b.edges:
            a = e.calc_face_angle(0) if len(e.link_faces) == 2 else 9
            if ring and a > math.radians(55): e.seam = True
            e.smooth = a < math.radians(sharp)
        for q_ in b.faces: q_.smooth = True
        b.to_mesh(done); b.free(); self.open(o, ring, self.dense * dense); self.parts.append(o); return self

    def open(self, o, ring, dense):
        bpy.context.view_layer.objects.active = o
        for k in bpy.context.selected_objects: k.select_set(False)
        o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        if ring: bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.)
        else: bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0., area_weight=0., correct_aspect=False)
        bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        me = o.data; me.calc_loop_triangles(); uv = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        t = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('loops', t); a, b, c = uv[t.reshape(-1, 3)].transpose(1, 0, 2)
        flat = np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])).sum() / 2; real = sum(k.area for k in me.loop_triangles)
        uv *= math.sqrt(real / max(flat, 1e-12)) * dense / 1000; me.uv_layers[0].data.foreach_set('uv', uv.ravel())

    def joined(self):
        for k in bpy.context.selected_objects: k.select_set(False)
        for o in self.parts: o.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = self.name
        m = o.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); return o


# ---------------------------------------------------------------- what they are made of

class Stuff:
    """A material, written down as sums. `v` of a noise is where on the thing: 'grain' (fibres along y), or 'world' (z is up)."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree; self.t.nodes.clear(); n = self.new
        self.bsdf = n('ShaderNodeBsdfPrincipled'); out = n('ShaderNodeOutputMaterial'); self.t.links.new(self.bsdf.outputs[0], out.inputs[0])
        a = n('ShaderNodeAttribute'); a.attribute_name = 'grain'; g = n('ShaderNodeNewGeometry'); self.at = {'grain': a.outputs['Vector'], 'world': g.outputs['Position']}
        s = n('ShaderNodeSeparateXYZ'); self.link(g.outputs['Position'], s.inputs[0]); self.x, self.y, self.up = s.outputs
        s = n('ShaderNodeSeparateXYZ'); self.link(g.outputs['Normal'], s.inputs[0]); self.faces = s.outputs[2]
        s = n('ShaderNodeSeparateXYZ'); o = n('ShaderNodeTexCoord'); self.link(o.outputs['Object'], s.inputs[0]); self.wx, self.wz = s.outputs[0], s.outputs[1]

    def new(self, kind): return self.t.nodes.new(kind)
    def link(self, a, b): self.t.links.new(a, b)
    def put(self, v, to):
        if hasattr(v, 'links'): self.link(v, to)
        elif isinstance(v, str): to.default_value = (*[((int(v[k:k + 2], 16) / 255 + .055) / 1.055) ** 2.4 for k in (1, 3, 5)], 1)
        elif to.type == 'RGBA': to.default_value = (v, v, v, 1)
        else: to.default_value = v
    def sum(self, op, a, b=0., c=None):
        n = self.new('ShaderNodeMath'); n.operation = op; self.put(a, n.inputs[0]); self.put(b, n.inputs[1])
        if c is not None: self.put(c, n.inputs[2])
        return n.outputs[0]
    def times(self, a, b): return self.sum('MULTIPLY', a, b)
    def plus(self, a, b): return self.sum('ADD', a, b)
    def step(self, v, a, b, lo=0., hi=1.):
        """Softly from lo to hi while v goes from a to b."""
        n = self.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'
        if a > b: a, b, lo, hi = b, a, hi, lo
        for i, q in enumerate((v, a, b, lo, hi)): self.put(q, n.inputs[i])
        return n.outputs[0]
    def scaled(self, v, s):
        n = self.new('ShaderNodeVectorMath'); n.operation = 'MULTIPLY'; self.link(self.at[v] if isinstance(v, str) else v, n.inputs[0]); n.inputs[1].default_value = s if isinstance(s, tuple) else (s, s, s); return n.outputs[0]
    def noise(self, v, s, detail=4., rough=.55, bend=0.):
        n = self.new('ShaderNodeTexNoise'); self.link(self.scaled(v, s), n.inputs['Vector']); n.inputs['Scale'].default_value = 1.; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = bend; return n.outputs[0]
    def cells(self, v, s, what='F1', out='Distance'):
        n = self.new('ShaderNodeTexVoronoi'); n.feature = what; self.link(self.scaled(v, s), n.inputs['Vector']); n.inputs['Scale'].default_value = 1.; return n.outputs[out]
    def mix(self, k, a, b, how='MIX'):
        n = self.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = how; n.clamp_factor = True; self.put(k, n.inputs[0]); self.put(a, n.inputs[6]); self.put(b, n.inputs[7]); return n.outputs[2]
    def ramp(self, v, *stops):
        n = self.new('ShaderNodeValToRGB'); self.link(v, n.inputs[0]); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for k, (p, c) in zip(e, stops): k.position = p; k.color = (*[((int(c[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)], 1)
        return n.outputs[0]
    def edge(self, r):
        """1 on whatever sticks out, and is rubbed first."""
        n = self.new('ShaderNodeBevel'); n.samples = 6; n.inputs['Radius'].default_value = r; g = self.new('ShaderNodeNewGeometry'); d = self.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'
        self.link(n.outputs[0], d.inputs[0]); self.link(g.outputs['Normal'], d.inputs[1]); return self.step(d.outputs['Value'], .995, .82)
    def done(self, colour, rough, height=None, deep=.002):
        self.put(colour, self.bsdf.inputs['Base Color']); self.put(rough, self.bsdf.inputs['Roughness'])
        if height is not None: b = self.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 1.; b.inputs['Distance'].default_value = deep; self.link(height, b.inputs['Height']); self.link(b.outputs[0], self.bsdf.inputs['Normal'])
        return self.m


def timber(name, tones, paint=None, gone=.5, moss=.5, foot=None, coarse=1.):
    """Wood that has been out for years: split along its fibres, silver where the rain gets to it. `paint`: what is left on it; `gone`: how much is not."""
    s = Stuff(name); k = coarse
    fibre = s.noise('grain', (170 * k, 3.2 * k, 170 * k), 5, .6); rings = s.noise('grain', (26 * k, .9 * k, 26 * k), 3, .5, .6); broad = s.noise('grain', (4, 1.1, 4), 3)
    crack = s.times(s.step(s.sum('ABSOLUTE', s.plus(s.noise('grain', (34 * k, .8 * k, 34 * k), 2, .4, .3), -.5)), .016, .003), s.step(s.noise('grain', (5, 1.7, 5), 2), .47, .58))
    knot = s.cells('grain', (9 * k, 2.1 * k, 9 * k)); eye = s.step(knot, .17, .07)
    v = s.plus(s.times(fibre, .55), s.times(rings, .45)); c = s.ramp(v, (.30, tones[0]), (.47, tones[1]), (.63, tones[2]))
    c = s.mix(s.times(eye, .75), c, tones[3]); c = s.mix(s.step(broad, .42, .68, 0., .5), c, tones[4]); h = s.plus(s.times(v, .55), s.times(crack, -1.)); h = s.plus(h, s.times(eye, .12))
    c = s.mix(s.times(crack, .88), c, '#17130f'); rough = .92
    if paint:
        left = s.plus(s.plus(s.times(s.noise('grain', (13, 3.4, 13), 5, .65), .62), s.times(fibre, .38)), s.times(s.edge(.012), .16)); left = s.plus(left, s.times(crack, .22)); on = s.step(left, gone + .012, gone - .012)
        lip = s.times(s.step(left, gone + .05, gone + .004), s.step(left, gone - .03, gone))
        dirt = s.noise('grain', (7, .8, 7), 5, .6); run = s.mix(s.step(dirt, .38, .66), paint[0], paint[1]); run = s.mix(s.step(s.noise('world', 38, 3), .62, .72, 0., .35), run, paint[2])
        c = s.mix(on, c, run); c = s.mix(s.times(lip, .5), c, '#3b3228'); h = s.plus(s.times(h, s.sum('SUBTRACT', 1., s.times(on, .62))), s.times(on, .5)); rough = s.sum('SUBTRACT', .92, s.times(on, .22))
    if moss: g = s.times(s.step(s.noise('world', 23, 5, .7), .5, .62), s.step(s.up, .75, .02)); g = s.plus(g, s.times(s.step(s.faces, .55, .95), s.step(s.noise('world', 31, 5, .7), .52, .6))); c = s.mix(s.times(g, moss), c, '#5d6a2c')
    if foot: c = s.mix(s.step(s.plus(s.up, s.times(broad, .8)), foot + .5, foot + .1, 0., .8), c, '#221c17')
    c = s.mix(s.step(s.up, .22, .0, 0., .55), c, '#4a3d28', 'MULTIPLY')
    return s.done(c, rough, h, .0028)


def metal(name, tones, rust=.45, paint=None, chips=.6, gloss=.42, flakes=True, streak=True):
    """Zinc, iron or tin. `paint`: enamel over it, that has come off where it was knocked."""
    s = Stuff(name); fine = s.noise('grain', 60, 6, .7); cloud = s.noise('grain', 9, 5, .6)
    c = s.mix(s.step(cloud, .35, .65), tones[0], tones[1]); h = s.times(fine, .3)
    if flakes: f = s.cells('grain', 75, 'F1', 'Color'); b = s.new('ShaderNodeSeparateColor'); s.link(f, b.inputs[0]); c = s.mix(s.times(b.outputs[0], .42), c, tones[2])
    e = s.edge(.006); r = s.plus(s.plus(s.times(s.noise('grain', 21, 6, .7), .7), s.times(cloud, .3)), s.times(e, .11))
    if streak: r = s.plus(r, s.times(s.step(s.noise('world', (55, 55, 2.2), 3), .5, .75), .07))
    on = s.step(r, 1.08 - rust, 1.18 - rust); red = s.ramp(s.noise('grain', 130, 5, .7), (.32, '#3a1d11'), (.5, '#6e3416'), (.68, '#9a5526')); rough = s.plus(s.sum('SUBTRACT', 1., gloss), s.times(fine, .12))
    if paint:
        off = s.step(s.plus(s.plus(s.times(s.noise('grain', 34, 6, .72), .66), s.times(cloud, .34)), s.times(e, .17)), chips - .012, chips + .012); q = s.mix(s.step(cloud, .35, .7), paint[0], paint[1]); q = s.mix(s.step(s.noise('world', (70, 70, 3), 4), .52, .78, 0., .4), q, paint[2])
        c = s.mix(off, q, s.mix(.65, c, red)); h = s.plus(h, s.times(s.sum('SUBTRACT', 1., off), .7)); on = s.times(on, s.plus(s.times(off, .9), .1))
    c = s.mix(on, c, red); h = s.plus(h, s.times(on, s.times(s.noise('grain', 160, 4, .7), .9))); rough = s.mix(on, rough, .95)
    return s.done(c, rough, h, .0007)


def stone(name, tones, broken=False, moss=.7):
    """Poured concrete. `broken`: cut through, so that one sees what is in it."""
    s = Stuff(name); cloud = s.noise('grain', 6, 6, .6); sand = s.noise('grain', 210, 3, .7); c = s.ramp(s.plus(s.times(cloud, .75), s.times(sand, .25)), (.34, tones[0]), (.5, tones[1]), (.66, tones[2]))
    hole = s.step(s.cells('grain', 52), .17, .09); h = s.plus(s.times(sand, .25), s.times(hole, -.9)); c = s.mix(s.times(hole, .55), c, '#3b3a34')
    if broken:
        d = s.cells('grain', 44); far = s.cells('grain', 44, 'DISTANCE_TO_EDGE'); b = s.new('ShaderNodeSeparateColor'); s.link(s.cells('grain', 44, 'F1', 'Color'), b.inputs[0]); peb = s.times(s.step(far, .07, .13), s.step(b.outputs[1], .25, .3))
        c = s.mix(peb, s.mix(.4, c, '#d5cfc0'), s.ramp(b.outputs[0], (.1, '#6c655b'), (.4, '#a1917a'), (.6, '#7f8486'), (.9, '#c0b7a4'))); h = s.times(sand, .15); rough = .7
    else:
        crack = s.times(s.step(s.sum('ABSOLUTE', s.plus(s.noise('grain', 4.2, 6, .62, .4), -.5)), .006, .0015), s.step(s.noise('grain', 2.1, 2), .5, .56)); h = s.plus(h, s.times(crack, -1.3)); c = s.mix(s.times(crack, .8), c, '#26241f'); rough = .95
        c = s.mix(s.step(s.noise('world', (24, 24, 1.8), 4), .5, .74, 0., .45), c, '#5f5b4f', 'MULTIPLY'); c = s.mix(s.times(s.edge(.02), .28), c, '#dcd7c9')
    if moss: g = s.times(s.step(s.noise('world', 19, 6, .72), .5, .6), s.plus(s.step(s.up, .13, .0), .25)); c = s.mix(s.times(g, moss), c, s.mix(s.noise('world', 90, 3), '#3f4a1d', '#7d8440')); h = s.plus(h, s.times(g, .7))
    return s.done(c, rough, h, .0022)


def plain(name, a, b, rough=.5, scale=30., deep=.0004, dust=0., wear=None):
    s = Stuff(name); n = s.noise('grain', scale, 6, .65); c = s.mix(s.step(n, .35, .68), a, b)
    if wear: c = s.mix(s.times(s.edge(.004), .7), c, wear)
    if dust: c = s.mix(s.times(s.step(s.faces, .1, .9), s.step(s.noise('world', 40, 4), .3, .7, 0., dust)), c, '#a59a80')
    return s.done(c, s.plus(rough, s.times(n, .2)), n, deep)


# ---------------------------------------------------------------- one picture for all of them

def bake(out, size, margin=5, near=.6):
    """Lays all of it out on one square, paints that, and writes the model with it."""
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    objs = [p.joined() for p in Piece.all]; s = bpy.context.scene
    for k in bpy.context.selected_objects: k.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=margin / size, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    # Far enough from one another not to put each other in the shade.
    for i, o in enumerate(objs): o.location.x = 40. * i
    for o in objs:
        me = o.data; uv = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('loops', t); a, b, c = uv[t.reshape(-1, 3)].transpose(1, 0, 2)
        flat = np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])).sum() / 2; print(f'  {o.name:12s} {len(t) // 3:6d} triangles  {size * math.sqrt(flat / sum(k.area for k in me.loop_triangles)):6.0f} points/m  {100 * flat:4.1f} %', flush=True)
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = False; s.render.bake.margin = margin; s.render.bake.margin_type = 'EXTEND'
    mats = {m for o in objs for m in o.data.materials}; got = {}
    if s.world is None: s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = near
    for what, kind, samples in (('colour', 'DIFFUSE', 8), ('gloss', 'ROUGHNESS', 4), ('normal', 'NORMAL', 8), ('shade', 'AO', 32)):
        im = bpy.data.images.new(what, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
        for m in mats: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
        s.cycles.samples = samples; kw = dict(pass_filter={'COLOR'}) if kind == 'DIFFUSE' else {}
        bpy.ops.object.bake(type=kind, use_clear=True, **kw); px = np.empty(size * size * 4, 'f4'); im.pixels.foreach_get(px); got[what] = px.reshape(size, size, 4)[..., :3][::-1].copy(); print('  baked', what, flush=True)
    from PIL import Image
    srgb = lambda v: np.where(v < .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055); byte = lambda v: np.round(np.clip(v, 0, 1) * 255).astype('u1')
    # Where light hardly gets it is darker, and dirtier.
    ao = got['shade'].mean(-1, keepdims=True); colour = got['colour'] * (.42 + .58 * np.clip(ao * 1.08, 0, 1)); d = os.path.dirname(out)
    # What shines goes where the picture keeps nothing else.
    n = got['normal'].copy(); n[..., 2] = 1 - got['gloss'].mean(-1); Image.fromarray(byte(srgb(colour))).save(f'{d}/colour.png'); Image.fromarray(byte(n)).save(f'{d}/normal.png'); print('  used', f"{100 * (got['normal'].sum(-1) > 0).mean():.0f} %")
    for o in objs:
        o.data.attributes.remove(o.data.attributes['grain']); o.location = (0, 0, 0); m = bpy.data.materials.get('one') or bpy.data.materials.new('one'); o.data.materials.clear(); o.data.materials.append(m)
        o.data.polygons.foreach_set('material_index', np.zeros(len(o.data.polygons), 'i4'))
    for k in bpy.context.selected_objects: k.select_set(False)
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_normals=True, export_texcoords=True, export_tangents=False)
