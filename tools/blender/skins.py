"""What the laboratory is lined with, by the metre: tiles, plaster, concrete, turf, boards... Each is laid out in Blender as it would be on a bench, thing by thing,
lit softly from one side and photographed from straight above. Every piece goes on where it ends: `Loop` bends the noise round a ring, and whatever lies across an edge
is laid again on the other side.

/tmp/bv/bin/python skins.py <out dir> [names...] [--size=1024]   writes <name>.png (colour) and <name>_a.png (gloss, or how firmly the paint holds)"""
import importlib.util, math, os, random, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

here = os.path.dirname(os.path.abspath(__file__)); s = importlib.util.spec_from_file_location('stuff', os.path.join(here, 'wood', 'stuff.py')); stuff = importlib.util.module_from_spec(s); s.loader.exec_module(stuff)
TAU = math.tau; QUICK = '--quick' in sys.argv


class Loop(stuff.Graph):
    """A stuff `size` metres square that repeats without a seam. Frequencies are per metre, along x and along y."""
    def __init__(self, name, size):
        super().__init__(name); self.size = size; p = self.world
        ring = lambda k: (self.math('COSINE', self.math('MULTIPLY', self.axis(p, k), TAU / size)), self.math('SINE', self.math('MULTIPLY', self.axis(p, k), TAU / size)))
        self.u, self.v = ring('X'), ring('Y')
    def at(self, fx, fy, seed=0., push=None):
        a, b = fx * self.size / TAU, fy * self.size / TAU; m = lambda q, k: self.math('ADD', self.math('MULTIPLY', q, k), seed); x, y, z, w = m(self.u[0], a), m(self.u[1], a), m(self.v[0], b), m(self.v[1], b)
        if push is not None: x, y, z, w = (self.math('ADD', q, push) for q in (x, y, z, w))
        return self.node('ShaderNodeCombineXYZ', x, y, z).outputs[0], w
    def n(self, fx, fy=None, seed=0., detail=5., rough=.6, warp=0.):
        v, w = self.at(fx, fx if fy is None else fy, seed); q = self.node('ShaderNodeTexNoise', noise_dimensions='4D')
        for k, x in (('Vector', v), ('W', w), ('Scale', 1.), ('Detail', detail), ('Roughness', rough), ('Distortion', warp)): self.put(q.inputs[k], x)
        return q.outputs[0]
    def c(self, fx, fy=None, feature='DISTANCE_TO_EDGE', seed=0., push=None, out='Distance'):
        v, w = self.at(fx, fx if fy is None else fy, seed, push); q = self.node('ShaderNodeTexVoronoi', voronoi_dimensions='4D', feature=feature)
        for k, x in (('Vector', v), ('W', w), ('Scale', 1.)): self.put(q.inputs[k], x)
        return q.outputs[out]
    def sub(self, a, b): return self.math('SUBTRACT', a, b)
    def mul(self, a, b): return self.math('MULTIPLY', a, b)
    def add(self, a, b): return self.math('ADD', a, b)
    def finish(self, colour, height=None, deep=.002, dull=.6, extra=.3, dirt=.55, ao=.02, real=False):
        """`extra`: what goes into the second picture. `real`: the height moves the surface, and is not only painted on."""
        k = self.ao(ao); colour = self.mix(dirt, colour, self.ramp(k, (0., (.15, .14, .13)), (.55, (.6, .58, .55)), (1., (1, 1, 1))), 'MULTIPLY'); p = self.node('ShaderNodeBsdfPrincipled')
        self.put(p.inputs['Base Color'], colour); self.put(p.inputs['Roughness'], dull); self.put(p.inputs['Specular IOR Level'], .25); o = self.node('ShaderNodeOutputMaterial')
        if height is not None and real: d = self.node('ShaderNodeDisplacement'); d.inputs['Scale'].default_value = deep; d.inputs['Midlevel'].default_value = 0; self.put(d.inputs['Height'], height); self.t.links.new(d.outputs[0], o.inputs['Displacement']); self.m.displacement_method = 'DISPLACEMENT'
        elif height is not None: b = self.node('ShaderNodeBump'); b.inputs['Strength'].default_value = 1; b.inputs['Distance'].default_value = deep; self.put(b.inputs['Height'], height); self.put(p.inputs['Normal'], b.outputs[0])
        self.lit, self.flat, self.out = p.outputs[0], self.node('ShaderNodeEmission', self.node('ShaderNodeCombineColor', extra, extra, extra).outputs[0] if isinstance(extra, bpy.types.NodeSocket) else (extra,) * 3).outputs[0], o.inputs[0]; self.t.links.new(self.lit, self.out); stuff.ALL[self.m.name] = self; return self


def clean():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
    stuff.ALL.clear()
def mesh(name, P, F, g, smooth=False, rnd=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in P], [], [tuple(map(int, f)) for f in F]); me.materials.append(g.m)
    if smooth: me.shade_smooth()
    if rnd is not None: a = me.attributes.new('rnd', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(rnd, 'f4'))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def ground(size, g, n=2, z=0.):
    """What is under it all, a little larger than the picture."""
    if n == 2: return mesh('ground', [(-size, -size, z), (5 * size, -size, z), (-size, 5 * size, z)], [(0, 1, 2)], g, True)
    m = size * .06; x = np.linspace(-m, size + m, n); P = [(a, b, z) for b in x for a in x]; F = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)]; return mesh('ground', P, F, g, True)
rnd = lambda g: g.node('ShaderNodeAttribute', attribute_name='rnd').outputs['Fac']


def take(size, name, out, px, samples=28, sun=1.6, sky=.75, high=None, view=None):
    """The picture. `view`: (width, height, at) when it is not looked at from above."""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples if QUICK == 0 else 10; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.film_transparent = False; sc.render.filter_size = 1.2
    sc.render.resolution_x, sc.render.resolution_y = px if isinstance(px, tuple) else (px, px)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = size if view is None else view[0]; c = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(c); sc.camera = c
    if view is None: c.location = (size / 2, size / 2, 5)
    else: c.matrix_world = view[2]
    l = bpy.data.lights.new('l', 'SUN'); l.energy = sun; l.angle = .5; q = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(q); q.rotation_euler = (math.radians(38), math.radians(-24), 0) if view is None else view[3]
    w = bpy.data.worlds.get('w') or bpy.data.worlds.new('w'); w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = sky; sc.world = w
    sc.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True)
    if view is None:
        stuff.show(True); sc.cycles.samples = 4; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Raw'; sc.render.filepath = os.path.join(out, name + '_a.png'); bpy.ops.render.render(write_still=True); stuff.show(False)


# ---------------------------------------------------------------- tiles

def tiled(name, out, px, broken):
    S, k = 1.2, 8; a = S / k; r = random.Random(7 if broken else 3)
    g = Loop('glaze', S); q = rnd(g); c = g.mix(q, (.60, .64, .62), (.72, .75, .72)); craze = g.step(g.c(46, seed=2), .035, .0); c = g.mix(g.mul(craze, .28 if broken else .12), c, (.26, .24, .2)); c = g.mix(g.mul(g.step(g.n(5, 2.2, 4), .5, .8), .35), c, (.42, .39, .31)); g.finish(c, g.n(9), .0012, .12, g.sub(.62, g.mul(g.step(g.n(5, 2.2, 4), .45, .8), .35)), .7, .012)
    e = Loop('biscuit', S); e.finish(e.mix(e.n(160), (.40, .29, .21), (.52, .40, .30)), e.n(200), .001, .9, .02)
    b = Loop('bed', S); x, y = (b.axis(b.world, t) for t in 'XY'); comb = b.math('PINGPONG', b.add(x, b.mul(b.sub(b.n(7), .5), .012)), .006); h = b.add(b.mul(b.step(comb, .0015, .0045), .8), b.mul(b.n(90), .4)); b.finish(b.mix(b.n(11), (.27, .255, .225), (.41, .39, .34)), h, .004, .95, .02, .9, .02)
    j = Loop('joint', S); j.finish(j.mix(j.n(9), (.10, .098, .088), (.24, .23, .205)), j.n(160), .001, .95, .02, .9, .012)
    ground(S, b if broken else j, z=0)
    rim = [(-1, 1)]
    for v in range(k):
        for u in range(k):
            gone = broken and r.random() < .24; crack = broken and not gone and r.random() < .55; tone = r.random(); tilt = (r.gauss(0, .006), r.gauss(0, .006)); lift = r.uniform(0, .0012); cuts = [(r.uniform(-.045, .045), r.uniform(0, TAU)) for _ in range(r.randint(1, 3))] if crack else []; lost = r.random(); seed = r.random()
            for dv in (-k, 0, k):
                for du in (-k, 0, k):
                    cu, cv = u + du, v + dv
                    if not (-1 <= cu <= k and -1 <= cv <= k): continue
                    cx, cy = (cu + .5) * a, (cv + .5) * a; h = a / 2 - .0016
                    # the joint, as deep as the tiles, that stays when one has gone
                    if broken: J = [(cx - a / 2, cy - a / 2), (cx + a / 2, cy - a / 2), (cx + a / 2, cy + a / 2), (cx - a / 2, cy + a / 2)]; T = [(cx + (x - cx) * .955, cy + (y - cy) * .955) for x, y in J]; mesh('j', [(*p, .0062) for p in J] + [(*p, .0062) for p in T] + [(*p, 0) for p in T], [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(4 + i, 4 + (i + 1) % 4, 8 + (i + 1) % 4, 8 + i) for i in range(4)], j)
                    if gone: continue
                    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.transform(bm, matrix=Matrix.Diagonal((2 * h, 2 * h, .007, 1)), verts=bm.verts); pieces = [bm]
                    for d, t in cuts:
                        nx = []
                        for p in pieces:
                            for side in (1, -1):
                                q_ = p.copy(); geo = q_.verts[:] + q_.edges[:] + q_.faces[:]; res = bmesh.ops.bisect_plane(q_, geom=geo, plane_co=(d * math.cos(t), d * math.sin(t), 0), plane_no=(side * math.cos(t), side * math.sin(t), 0), clear_outer=True); ed = [x for x in res['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]
                                if ed: bmesh.ops.edgeloop_fill(q_, edges=ed)
                                if len(q_.faces) > 3: nx.append(q_)
                                else: q_.free()
                            p.free()
                        pieces = nx
                    pr = random.Random(seed)
                    for i, p in enumerate(pieces):
                        off = (pr.gauss(0, .0011), pr.gauss(0, .0011), pr.uniform(-.001, .0008)) if cuts else (0, 0, 0); skip = cuts and len(pieces) > 1 and pr.random() < .26
                        if skip: p.free(); continue
                        me = bpy.data.meshes.new('t'); p.normal_update(); p.to_mesh(me); p.free(); me.materials.append(g.m); me.materials.append(e.m)
                        if cuts:
                            for f in me.polygons:
                                n = f.normal
                                if abs(n.z) < .5 and max(abs(n.x), abs(n.y)) < .999: f.material_index = 1
                        at = me.attributes.new('rnd', 'FLOAT', 'POINT'); at.data.foreach_set('value', [tone] * len(me.vertices)); me.shade_smooth()
                        o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o); o.location = (cx + off[0], cy + off[1], .0045 + lift + off[2]); o.rotation_euler = (tilt[0] + (pr.gauss(0, .012) if cuts else 0), tilt[1] + (pr.gauss(0, .012) if cuts else 0), pr.gauss(0, .012) if cuts else 0); m = o.modifiers.new('b', 'BEVEL'); m.width = .0024 if not cuts else .0009; m.segments = 3; m.limit_method = 'ANGLE'
    take(S, name, out, px, 24)


# ---------------------------------------------------------------- walls, floors

def plaster(name, out, px):
    S = 2.4; g = Loop(name, S); fine = g.n(230, detail=3); roll = g.n(70, 40, 1, 3); wave = g.n(2.6, 1.4, 5, 3); crack = g.mul(g.step(g.c(2.1, 1.7, seed=3, push=g.mul(g.n(9), .22)), .0065, 0), g.step(g.n(1.7, seed=8), .53, .58))
    run = g.step(g.n(9, .7, 6, 5), .5, .78); hand = g.step(g.n(3.1, seed=12), .52, .75); c = g.mix(g.n(1.6, seed=20), (.205, .205, .20), (.245, .245, .24)); c = g.mix(g.mul(run, .34), c, (.125, .11, .082)); c = g.mix(g.mul(hand, .2), c, (.13, .12, .10)); c = g.mix(g.mul(crack, .75), c, (.05, .046, .04))
    # how firmly it holds: whole flakes of it at a time, and smaller ones along their edge
    push = g.mul(g.n(14, seed=33), .30); cell = lambda f, sd: g.c(f, feature='F1', seed=sd, push=push, out='Color'); lum = lambda q: g.node('ShaderNodeRGBToBW', q).outputs[0]
    hold = g.add(g.add(g.mul(g.n(1.5, seed=40, detail=4), .62), g.mul(lum(cell(9, 4)), .20)), g.add(g.mul(lum(cell(26, 9)), .10), g.mul(g.n(60, seed=2), .08)))
    g.finish(c, g.add(g.add(g.mul(fine, .18), g.mul(roll, .22)), g.sub(g.mul(wave, 2.2), g.mul(crack, .9))), .0035, .55, hold, .8); ground(S, g); take(S, name, out, px)
def bare(name, out, px):
    """What is under the paint: a coat of lime and sand, and where that has gone too, brick."""
    S = 2.4; r = random.Random(5); b = Loop('brick', S); q = rnd(b); c = b.mix(q, (.20, .095, .062), (.36, .19, .125)); c = b.mix(b.mul(b.step(b.n(24), .45, .7), .5), c, (.40, .33, .27)); b.finish(c, b.add(b.n(60), b.mul(b.n(14), .6)), .005, .95, .02, .9, .03)
    m = Loop('mortar', S); m.finish(m.mix(m.n(30), (.25, .235, .205), (.37, .35, .31)), m.n(120), .004, .95, .02, .9, .03); ground(S, m, z=-.004)
    w, h = .24, .08
    for j in range(-1, 31):
        for i in range(-1, 11):
            rr = random.Random((j % 30) * 100 + (i % 10)); cx, cy = (i + .5 + .5 * (j % 2)) * w, (j + .5) * h; o = mesh('b', *cube(w / 2 - .006, h / 2 - .005, .02), b, True, [rr.random()] * 8); o.location = (cx, cy, -.014 + rr.uniform(-.003, .002)); o.rotation_euler = (0, 0, rr.gauss(0, .008)); q_ = o.modifiers.new('b', 'BEVEL'); q_.width = .005; q_.segments = 2
    g = Loop('lime', S); f = g.n(150, detail=4); a = g.n(2.4, seed=5); crack = g.mul(g.step(g.c(4, 3.4, seed=9, push=g.mul(g.n(9), .3)), .011, 0), g.step(g.n(1.6, seed=2), .47, .55)); c = g.mix(a, (.255, .243, .215), (.40, .385, .345)); c = g.mix(g.mul(g.step(g.n(5, seed=14), .55, .75), .4), c, (.205, .185, .15)); c = g.mix(g.mul(g.step(g.c(60, feature='F1'), .22, .12), .5), c, (.16, .15, .135)); c = g.mix(g.mul(crack, .8), c, (.07, .065, .055))
    push = g.mul(g.n(16, seed=3), .3); left = g.add(g.mul(g.n(1.3, seed=60, detail=5), .75), g.mul(g.node('ShaderNodeRGBToBW', g.c(12, feature='F1', seed=4, push=push, out='Color')).outputs[0], .25)); on = g.step(left, .37, .385)
    g.finish(c, g.add(g.mul(on, 1.), g.add(g.mul(f, .09), g.sub(g.mul(a, .3), g.mul(crack, .1)))), .016, .95, .02, .9, .03, True); ground(S, g, 900, -.0095); take(S, name, out, px, 24)
def cube(x, y, z): return [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
def concrete(name, out, px):
    """As the boards left it that it was poured between."""
    S = 2.4; g = Loop(name, S); y = g.axis(g.world, 'Y'); row = g.math('FLOOR', g.math('DIVIDE', g.add(y, 2.4), .2)); rr = g.node('ShaderNodeTexWhiteNoise', noise_dimensions='1D'); g.put(rr.inputs['W'], g.math('MODULO', row, 12.)); tone = rr.outputs['Value']
    seam = g.step(g.math('PINGPONG', y, .1), .0045, .0); grain = g.n(1.3, 70, 3, 5, .62, .3); ring = g.n(.8, 22, 9, 3, .5, .7); pit = g.mul(g.step(g.c(34, feature='F1', seed=6), .26, .16), g.step(g.n(4, seed=3), .47, .6)); a = g.n(2.2, seed=4, detail=8); f = g.n(170)
    c = g.mix(a, (.26, .255, .235), (.40, .395, .37)); c = g.mix(g.mul(g.sub(tone, .5), .5), c, (.20, .195, .18)); c = g.mix(g.mul(g.step(ring, .5, .7), .22), c, (.17, .162, .145)); c = g.mix(g.mul(pit, .8), c, (.07, .067, .06)); c = g.mix(g.mul(g.step(g.n(6, .8, 21), .55, .8), .45), c, (.20, .165, .115)); lime = g.step(g.n(7, .5, 31), .66, .78); c = g.mix(g.mul(lime, .35), c, (.56, .55, .52)); c = g.mix(g.mul(seam, .5), c, (.12, .115, .10))
    h = g.add(g.add(g.mul(tone, .35), g.mul(grain, .5)), g.sub(g.add(g.mul(ring, .3), g.mul(f, .12)), g.add(g.mul(pit, .8), g.mul(seam, .55)))); g.finish(c, h, .008, .85, g.sub(.06, 0), .95, .02, True); ground(S, g, 900); take(S, name, out, px, 24)
def terrazzo(name, out, px):
    S = 1.2; g = Loop(name, S); chip = lambda f, sd: (g.c(f, seed=sd, push=g.mul(g.n(30, seed=sd), .15)), g.node('ShaderNodeRGBToBW', g.c(f, feature='F1', seed=sd, push=g.mul(g.n(30, seed=sd), .15), out='Color')).outputs[0]); c = g.mix(g.n(60), (.215, .24, .222), (.275, .30, .28)); tot = 0.
    for f, sd, few in ((52, 1, .5), (95, 7, .46), (30, 13, .72)):
        d, q = chip(f, sd); on = g.mul(g.step(d, .10, .13), g.step(q, few, few + .015)); c = g.mix(on, c, g.ramp(g.math('FRACT', g.mul(q, 17.)), (.1, (.50, .50, .46)), (.4, (.33, .345, .32)), (.6, (.075, .09, .085)), (.8, (.44, .39, .30)), (.95, (.60, .59, .55)))); tot = on
    worn = g.step(g.n(2.2, seed=30, detail=7), .5, .75); scr = g.mul(g.step(g.n(3, 90, 50, 3, .5, .6), .62, .70), .3); c = g.mix(g.mul(worn, .35), c, (.17, .155, .125)); c = g.mix(scr, c, (.33, .33, .31)); g.finish(c, g.mul(g.n(3), .5), .0008, .25, g.sub(.55, g.mul(worn, .4)), .3); ground(S, g); take(S, name, out, px)
def lino(name, out, px):
    """Four by four, two shades of whatever it is dyed with."""
    S = 1.5384; g = Loop(name, S); a = S / 4; x, y = (g.math('DIVIDE', g.add(g.axis(g.world, t), S), a) for t in 'XY'); chk = g.math('MODULO', g.add(g.math('FLOOR', x), g.math('FLOOR', y)), 2.); w = g.node('ShaderNodeTexWhiteNoise', noise_dimensions='2D'); g.put(w.inputs['Vector'], g.node('ShaderNodeCombineXYZ', g.math('MODULO', g.math('FLOOR', x), 4.), g.math('MODULO', g.math('FLOOR', y), 4.), 0.).outputs[0]); t = w.outputs['Value']
    mar = g.mix(chk, g.n(4, 34, 2, 6, .65, 1.2), g.n(34, 4, 5, 6, .65, 1.2)); mar = g.node('ShaderNodeRGBToBW', mar).outputs[0]; c = g.mix(chk, (.235, .235, .23), (.135, .135, .132)); c = g.mix(g.mul(g.step(mar, .52, .68), .5), c, (.33, .33, .32)); c = g.mix(g.mul(g.step(mar, .46, .32), .5), c, (.09, .09, .088)); c = g.mix(g.mul(t, .22), c, (.13, .125, .115))
    e = g.math('MINIMUM', g.math('PINGPONG', x, .5), g.math('PINGPONG', y, .5)); seam = g.step(e, .008, .002); near = g.step(e, .09, .0); worn = g.step(g.n(1.9, seed=11, detail=7), .48, .72); c = g.mix(g.mul(near, g.mul(g.n(20), .55)), c, (.075, .07, .06)); c = g.mix(g.mul(worn, .42), c, (.16, .145, .115)); scr = g.step(g.n(2.4, 60, 41, 3, .5, 1.4), .64, .70); c = g.mix(g.mul(scr, .3), c, (.30, .295, .28)); c = g.mix(seam, c, (.025, .024, .022))
    g.finish(c, g.sub(g.add(g.mul(g.n(2.5, seed=3), 1.), g.add(g.mul(t, .25), g.mul(g.n(120), .05))), g.add(g.mul(seam, .7), g.mul(near, .18))), .0028, .35, g.sub(.42, g.mul(worn, .34)), .6); ground(S, g); take(S, name, out, px)
def boards(name, out, px):
    """Planed wood, along x, with whatever it is stained with taken out of it."""
    S = 1.2; g = Loop(name, S); long = g.n(.9, 34, 1, 5, .62, .5); fine = g.n(6, 210, 2, 3); wave = g.n(.85, 9, 4, 3, .5, 1.); pore = g.step(g.n(9, 260, 6, 2), .38, .30); tone = g.add(g.mul(long, .55), g.add(g.mul(fine, .2), g.mul(wave, .25))); c = g.ramp(tone, (.32, (.105, .098, .09)), (.5, (.215, .212, .205)), (.68, (.33, .33, .325))); c = g.mix(g.mul(pore, .55), c, (.06, .055, .05)); c = g.mix(g.mul(g.step(g.n(3, seed=9), .55, .8), .22), c, (.10, .09, .075))
    g.finish(c, g.sub(tone, g.mul(pore, .4)), .0022, .4, g.add(.18, g.mul(tone, .2)), .7); ground(S, g); take(S, name, out, px)
def enamel(name, out, px):
    """Metal, painted long ago, and leant on ever since."""
    S = 1.2; g = Loop(name, S); orange = g.n(150, detail=2); c = g.mix(g.n(3, seed=2), (.200, .200, .198), (.235, .235, .232)); smear = g.step(g.n(8, 1.4, 5), .52, .8); c = g.mix(g.mul(smear, .22), c, (.125, .115, .095)); scr = g.math('MAXIMUM', g.step(g.n(3, 75, 8, 3, .5, 1.8), .66, .71), g.step(g.n(80, 2.6, 18, 3, .5, 1.8), .68, .73)); c = g.mix(g.mul(scr, .3), c, (.34, .335, .32))
    chip = g.mul(g.step(g.c(17, feature='F1', seed=4, push=g.mul(g.n(40), .3)), .17, .15), g.step(g.n(2.2, seed=6), .55, .60)); halo = g.mul(g.step(g.c(17, feature='F1', seed=4, push=g.mul(g.n(40), .3)), .34, .15), g.step(g.n(2.2, seed=6), .55, .60)); c = g.mix(g.mul(halo, .3), c, (.15, .10, .065)); c = g.mix(chip, c, g.ramp(g.n(70), (.35, (.055, .032, .022)), (.65, (.15, .078, .045))))
    g.finish(c, g.sub(g.mul(orange, .25), g.add(g.mul(chip, .9), g.mul(scr, .12))), .0011, .3, g.sub(.55, g.add(g.mul(smear, .25), g.mul(chip, .3))), .6); ground(S, g); take(S, name, out, px)
def cloth(name, out, px):
    S = .16; g = Loop(name, S); n = 64; x, y = (g.mul(g.axis(g.world, t), math.pi * n / S) for t in 'XY'); sx, sy = g.math('ABSOLUTE', g.math('SINE', x)), g.math('ABSOLUTE', g.math('SINE', y)); cell = g.math('MODULO', g.add(g.math('FLOOR', g.math('DIVIDE', x, math.pi)), g.math('FLOOR', g.math('DIVIDE', y, math.pi))), 2.); over = g.node('ShaderNodeRGBToBW', g.mix(cell, g.mul(sx, g.add(.45, g.mul(sy, .55))), g.mul(sy, g.add(.45, g.mul(sx, .55))))).outputs[0]
    slub = g.mul(g.add(g.n(6, 160, 1), g.n(160, 6, 9)), .5); c = g.mix(slub, (.15, .15, .148), (.30, .30, .295)); c = g.mix(g.step(over, .5, .1), c, (.075, .073, .07)); g.finish(c, g.add(over, g.mul(slub, .5)), .0009, .95, .02, .6, .003); ground(S, g); take(S, name, out, px)


# ---------------------------------------------------------------- where they played

def strewn(size, n, r, sp, seed):
    """Places for n things, and again wherever one lies over an edge."""
    rr = np.random.default_rng(seed); p = rr.uniform(0, size, (n, 2)); idx = np.arange(n); P, I = [p], [idx]
    for dx in (-size, 0, size):
        for dy in (-size, 0, size):
            if dx or dy: q = p + (dx, dy); k = ((q > -sp) & (q < size + sp)).all(1); P.append(q[k]); I.append(idx[k])
    return np.vstack(P), np.concatenate(I)
def turf(name, out, px):
    """Grass that never grew: some sixty thousand blades of it, and sand between them."""
    S = 1.2; b = Loop('blade', S); q = rnd(b); h = b.math('DIVIDE', b.axis(b.world, 'Z'), .028); c = b.ramp(q, (0., (.045, .19, .028)), (.35, (.085, .30, .045)), (.7, (.14, .40, .07)), (.9, (.26, .43, .11)), (1., (.42, .40, .18))); c = b.mix(b.step(h, .75, .1), c, (.012, .035, .010)); b.finish(c, None, 0, .45, .08, 0., .01)
    s = Loop('infill', S); s.finish(s.mix(s.n(300), (.03, .045, .015), (.13, .14, .05)), s.n(300), .002, .95, .02); ground(S, s); n = 88000; p, i = strewn(S, n, 0, .045, 4); rr = np.random.default_rng(8); lean = rr.normal((.010, .004), .013, (n, 2)); hgt = rr.uniform(.013, .028, n); wid = rr.uniform(.0011, .0019, n); tone = np.clip(rr.normal(.42, .22, n), 0, 1); tone[rr.random(n) < .05] = 1; turn = rr.uniform(0, TAU, n)
    k = len(p); d = np.c_[np.cos(turn), np.sin(turn)][i] * wid[i][:, None]; L = lean[i]; H = hgt[i]; rows = []
    for t, wd in ((0, 1.), (.4, 1.), (.75, .75), (1., .12)): m = np.c_[p + L * (t ** 1.7), H * (1 - .35 * t * np.linalg.norm(L, axis=1) / .02) * t]; rows += [m - np.c_[d * wd, np.zeros(k)], m + np.c_[d * wd, np.zeros(k)]]
    P = np.stack(rows, 1).reshape(-1, 3); o = np.arange(k)[:, None] * 8; F = np.vstack([o + (0, 1, 3, 2), o + (2, 3, 5, 4), o + (4, 5, 7, 6)]); me = bpy.data.meshes.new('g'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype('i4').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype='i4')); me.update(calc_edges=True); me.materials.append(b.m); a = me.attributes.new('rnd', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.repeat(tone[i], 8).astype('f4')); ob = bpy.data.objects.new('g', me); bpy.context.collection.objects.link(ob); take(S, name, out, px, 28, 2.6, .8)
def stones(S, n, lo, hi, g, seed, z=0., flat=.6, ico=1):
    p, i = strewn(S, n, 0, hi, seed); rr = np.random.default_rng(seed + 1); size = lo + (hi - lo) * rr.random(n) ** 2.4; sq = rr.uniform(.65, 1.2, (n, 3)); turn = rr.uniform(0, TAU, n); tone = rr.random(n); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=ico, radius=1); V = np.array([v.co for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); lump = rr.uniform(.8, 1.15, (n, len(V)))
    k = len(p); Q = V[None] * lump[i][..., None] * sq[i][:, None] * size[i][:, None, None]; Q[..., 2] *= flat; c, s = np.cos(turn[i])[:, None], np.sin(turn[i])[:, None]; X = Q[..., 0] * c - Q[..., 1] * s + p[:, :1]; Y = Q[..., 0] * s + Q[..., 1] * c + p[:, 1:]; P = np.stack([X, Y, Q[..., 2] + z + size[i][:, None] * .2], -1).reshape(-1, 3); G = (F[None] + np.arange(k)[:, None, None] * len(V)).reshape(-1, 3)
    me = bpy.data.meshes.new('s'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel()); me.loops.add(G.size); me.loops.foreach_set('vertex_index', G.astype('i4').ravel()); me.polygons.add(len(G)); me.polygons.foreach_set('loop_start', np.arange(0, G.size, 3, dtype='i4')); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(g.m); a = me.attributes.new('rnd', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.repeat(tone[i], len(V)).astype('f4')); o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o)
def path(name, out, px):
    S = 1.2; s = Loop('sand', S); a = s.n(4, seed=3, detail=7); s.finish(s.mix(s.n(260), s.mix(a, (.33, .245, .145), (.42, .325, .20)), (.56, .455, .30)), s.add(s.mul(a, 1.), s.mul(s.n(260), .22)), .012, .95, .03, .8, .02, True); ground(S, s, 700); g = Loop('grit', S); g.finish(g.mix(g.n(90), g.ramp(rnd(g), (0., (.24, .19, .13)), (.4, (.46, .38, .27)), (.75, (.56, .50, .41)), (1., (.18, .17, .16))), (.40, .33, .24)), None, 0, .9, .04, .6, .01); stones(S, 15000, .0012, .0048, g, 6, .005); stones(S, 260, .004, .010, g, 16, .005, .55, 2); take(S, name, out, px, 24, 2.)
def rubber(name, out, px):
    """What one falls on: crumbs of old tyres, glued together and dyed."""
    S = 1.0; s = Loop('glue', S); s.finish((.055, .02, .014), None, 0, .9, .03); ground(S, s, z=-.002); g = Loop('crumb', S); g.finish(g.ramp(rnd(g), (0., (.205, .048, .030)), (.5, (.31, .085, .052)), (.86, (.40, .14, .09)), (.93, (.05, .045, .042)), (1., (.09, .08, .075))), None, 0, .8, .08, .7, .008); stones(S, 42000, .0022, .0046, g, 3, 0, .7); take(S, name, out, px, 24, 2.)


def leaves(name, out, px):
    """What a hedge looks like from as near as one gets: leaves over leaves, and the dark between them."""
    S = .8; g = Loop('leaf', S); q = rnd(g); h = g.step(g.axis(g.world, 'Z'), 0, .10); c = g.ramp(q, (0., (.055, .15, .03)), (.4, (.10, .24, .045)), (.75, (.17, .34, .07)), (1., (.30, .42, .12))); c = g.mix(h, g.mix(.75, c, (.008, .022, .006)), c); g.finish(c, None, 0, .5, .12, .5, .03); d = Loop('deep', S); d.finish((.006, .014, .004), None, 0, 1, .02); ground(S, d)
    n = 2600; p, i = strewn(S, n, 0, .07, 9); rr = np.random.default_rng(3); L, turn, tip, roll_, tone, z = rr.uniform(.045, .075, n), rr.uniform(0, TAU, n), rr.normal(.25, .4, n), rr.normal(0, .35, n), rr.random(n), rr.uniform(.012, .12, n); U = [(0, 0), (.22, .30), (.5, .40), (.78, .24), (1, 0)]; Q = [(u, s * w, -.22 * u * u - .35 * w * w + .03) for u, w in U for s in (-1, 0, 1)]; F0 = np.array([(3 * a + b, 3 * a + b + 1, 3 * a + b + 4, 3 * a + b + 3) for a in range(4) for b in range(2)]); P, F, R = [], [], []
    for k, (at, j) in enumerate(zip(p, i)):
        m = Matrix.Translation((*at, z[j])) @ Matrix.Rotation(turn[j], 4, 'Z') @ Matrix.Rotation(tip[j], 4, 'Y') @ Matrix.Rotation(roll_[j], 4, 'X') @ Matrix.Scale(L[j], 4); P += [tuple(m @ Vector(v)) for v in Q]; F += (F0 + 15 * k).tolist(); R += [tone[j]] * 15
    mesh('leaves', P, F, g, True, R); take(S, name, out, px, 28, 2.4, .8)


# ---------------------------------------------------------------- a day out of doors, on boards

def painted(path, r):
    """The picture, put down again with a brush `r` pixels wide: of the eight ways a stroke can lie at each spot, those that are most of one colour."""
    im = bpy.data.images.load(path); w, h = im.size; A_ = np.array(im.pixels[:], 'f4').reshape(h, w, 4)[..., :3]; bpy.data.images.remove(im); y, x = np.mgrid[-r:r + 1, -r:r + 1]; d = np.hypot(x, y); t = np.arctan2(y, x); num, den = 0, 0
    pad = np.pad(A_, ((r, r), (r, r), (0, 0)), 'wrap'); H, W = pad.shape[:2]; fp, fq = np.fft.rfft2(pad, axes=(0, 1)), np.fft.rfft2(pad ** 2, axes=(0, 1))
    for k in range(8):
        a = np.angle(np.exp(1j * (t - k * TAU / 8))); q = np.exp(-(a / .42) ** 2) * (d <= r) * np.exp(-(d / r) ** 2) * (d > 0) + (d == 0) * .3; q /= q.sum(); K = np.zeros((H, W)); K[:2 * r + 1, :2 * r + 1] = q; fk = np.fft.rfft2(np.roll(K, (-r, -r), (0, 1)))[..., None]
        m, v = (np.fft.irfft2(f * fk, (H, W), axes=(0, 1))[r:-r, r:-r] for f in (fp, fq)); sd = np.sqrt(np.maximum(v - m * m, 0)).sum(-1, keepdims=True); g = 1 / (1 + (sd * 60) ** 5); num, den = num + m * g, den + g
    o = bpy.data.images.new('o', w, h); o.pixels = np.dstack([num / den, np.ones((h, w))]).astype('f4').ravel(); o.filepath_raw = path; o.file_format = 'PNG'; o.save(); bpy.data.images.remove(o)
def plain(name, colour, dark=None, f=3., dull=.95):
    g = stuff.Graph(name); c = g.mix(g.noise(g.world, (f, f, f), 6, .65), dark or tuple(q * .7 for q in colour), colour); g.done(c, g.noise(g.world, (f * 4,) * 3, 4), .02, dull, 0, .3); return g
def lumps(balls, g, detail=.05, rough=0., seed=0):
    """One soft body out of many balls: (x, y, z, r) each."""
    bm = bmesh.new()
    for x, y, z, r in balls: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=Matrix.Translation((x, y, z)))
    me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); me.materials.append(g.m); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = detail; m.use_smooth_shade = True; q = o.modifiers.new('s', 'SMOOTH'); q.iterations = 3
    if rough: t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = detail * 7; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = rough; d.texture_coords = 'GLOBAL'
    return o
def cloud(r, x, z, w, y):
    n = max(5, int(w * 5)); B = []
    for i in range(n): t = (i + .5) / n * 2 - 1; h = (1 - t * t) ** .6; q = w * .17 * (.55 + .75 * h) * r.uniform(.8, 1.2); B += [(x + t * w / 2, y + r.uniform(-.1, .1), z + q * .5, q)]; B += [(x + t * w * .4 + r.uniform(-.1, .1), y + r.uniform(-.1, .1), z + q * (.9 + .8 * h * r.random()), q * r.uniform(.5, .85))] if h > .5 else []
    return B
def mural(name, out, px):
    """Twenty-four metres of it: hills, trees, and one house. Whoever painted it had been told about them."""
    W, H = 24.4, 4.8; r = random.Random(11); brush = max(2, round(px / 150))
    g = stuff.Graph('sky'); z = g.axis(g.world, 'Z'); c = g.ramp(g.math('DIVIDE', z, H), (0., (.62, .74, .74)), (.30, (.50, .70, .78)), (.62, (.20, .47, .74)), (1., (.085, .29, .60))); c = g.mix(g.math('MULTIPLY', g.noise(g.world, (.5, 1, 3.4), 6, .6), .16), c, (.75, .82, .80)); g.done(c, .5, .001, 1, 0); g.t.links.new(g.flat, g.out)
    mesh('sky', [(-W, 9, -1), (2 * W, 9, -1), (2 * W, 9, H + 1), (-W, 9, H + 1)], [(0, 1, 2, 3)], g)
    white = plain('cloud', (.93, .92, .88), (.84, .85, .84), 1.2)
    for i in range(13):
        x, zz, w = (i + r.uniform(.1, .9)) * W / 13, r.choice([2.3, 2.75, 3.3, 3.8]) + r.uniform(-.15, .15), r.uniform(.9, 2.6); B = cloud(r, x, zz, w, 7 + .1 * i)
        for d in (-W, 0, W):
            if -3 < x + d < W + 3: lumps([(a + d, b, q, k) for a, b, q, k in B], white, .035, .07)
    P = TAU / W; lines = [lambda x: 1.62 + .20 * math.sin(3 * P * x + .4) + .10 * math.sin(7 * P * x + 2), lambda x: 1.32 + .22 * math.sin(2 * P * x + 2.2) + .10 * math.sin(5 * P * x), lambda x: .98 + .16 * math.sin(3 * P * x + 4) + .08 * math.sin(8 * P * x + 1), lambda x: .52 + .10 * math.sin(2 * P * x + 1) + .05 * math.sin(9 * P * x + 3)]
    greens = [((.27, .42, .32), (.21, .35, .28)), ((.27, .46, .20), (.20, .37, .16)), ((.25, .47, .115), (.17, .35, .09)), ((.21, .43, .08), (.13, .30, .055))]
    for i, (f, (a, b)) in enumerate(zip(lines, greens)):
        g = stuff.Graph(f'hill{i}'); st = g.noise(g.world, (2.2, 1, 14), 5, .65); c = g.mix(st, b, a); c = g.mix(g.math('MULTIPLY', g.step(g.noise(g.world, (.7, .7, 2.6), 4), .5, .7), .4), c, tuple(q * 1.35 for q in a)); g.done(c, st, .02, 1, 0); X = np.linspace(-1, W + 1, 260); n = 14; Q, F = [], []
        for j in range(n): t = j / (n - 1); Q += [(x, 5 - i - 1.2 * math.sin(t * math.pi / 2) * 0 - .9 * t, f(x) * math.cos(t * 1.35) + (-.6) * (1 - math.cos(t * 1.35))) for x in X]
        F = [(j * 260 + k, j * 260 + k + 1, (j + 1) * 260 + k + 1, (j + 1) * 260 + k) for j in range(n - 1) for k in range(259)]; mesh('hill', Q, F, g, True)
    leaf = [plain(f'leaf{i}', c, None, 5) for i, c in enumerate([(.16, .34, .10), (.12, .28, .12), (.24, .40, .10), (.33, .40, .11)])]; bark = plain('bark', (.24, .145, .08)); K = random.Random(4)
    def tree(x, i, s, l):
        z0 = lines[i](x); y = 5 - i - .05; B = [(x + s * .42 * K.uniform(-1, 1) * q, y + K.uniform(-.1, .1) * s, z0 + s * (1.05 + .75 * h), s * .30 * K.uniform(.8, 1.15)) for q, h in ((1, 0), (.9, .15), (.8, .4), (.5, .7), (1, .3), (.7, .55), (.3, .9), (.9, .05), (.2, .3))]
        for d in (-W, 0, W):
            if -2 < x + d < W + 2: lumps([(a + d, b, c, k) for a, b, c, k in B], l, .022 * max(1, s * 1.4), .07 * s); mesh('t', *tubular((x + d, y, z0 - .1), (x + d + .03 * s, y, z0 + s * 1.05), .055 * s), bark, True)
    for i, n, s0, s1 in ((0, 24, .14, .24), (1, 15, .24, .42), (2, 6, .55, .85)):
        for k in range(n):
            x = (k + K.uniform(.05, .95)) * W / n
            if i == 2 and 9.2 < x < 13.4: continue
            tree(x, i, K.uniform(s0, s1), K.choice(leaf))
    # the house, no larger than a hand, and a way to it
    hx = 11.4; hy, hz = 2.93, lines[2](hx) - .04; wall_, roof, dark, way = plain('wall', (.78, .72, .58), (.68, .62, .50)), plain('roof', (.48, .13, .08)), plain('dark', (.045, .05, .055)), plain('way', (.62, .52, .34), (.52, .43, .28)); b = lambda x0, x1, z0, z1, y0, y1, g: mesh('b', [(hx + x, y, hz + z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], cube(1, 1, 1)[1], g)
    b(-.36, .36, 0, .40, hy - .2, hy + .2, wall_); mesh('r', [(hx + x, hy + y, hz + z) for y in (-.27, .27) for x, z in ((-.45, .36), (0, .66), (.45, .36), (.45, .41), (0, .72), (-.45, .41))], [(0, 1, 2, 3, 4, 5), (11, 10, 9, 8, 7, 6)] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], roof); mesh('g', [(hx + x, hy - .2, hz + z) for x, z in ((-.36, .39), (.36, .39), (0, .64))], [(0, 1, 2)], wall_); b(-.05, .07, 0, .26, hy - .215, hy - .19, dark)
    for u in (-.22, .22): b(u - .055, u + .055, .15, .28, hy - .215, hy - .19, dark)
    b(.2, .27, .5, .82, hy - .05, hy + .05, roof)
    mesh('way', [(hx + .01 + .35 * math.sin(t * 5) * t + s * (.05 + .16 * t), 2.95 - 1.02 * t - .06, hz + .012 - t * .62 + .02) for t in np.linspace(0, 1, 40) for s in (-1, 1)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(39)], way, True)
    # a fence that goes nowhere, and flowers in front
    post = plain('post', (.80, .77, .68), (.66, .63, .55), 8)
    for k in range(17):
        x = 15.6 + k * .27; z0 = lines[3](x) + .02
        mesh('p', [(x + a, y, z0 + z) for y in (1.88, 1.92) for a, z in ((-.05, -.1), (.05, -.1), (.05, .40), (0, .48), (-.05, .40))], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)], post)
    for dz in (.12, .30): mesh('q', [(15.45 + 4.6 * t, 1.94, lines[3](15.45 + 4.6 * t) + dz + s * .025) for t in np.linspace(0, 1, 30) for s in (-1, 1)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(29)], post)
    heads = [plain(f'f{i}', c, None, 9) for i, c in enumerate([(.72, .12, .08), (.85, .62, .10), (.88, .86, .78), (.62, .25, .42)])]; stem = plain('stem', (.12, .30, .06))
    for k in range(150):
        x, zz = K.uniform(0, W), K.uniform(.03, .40); h = K.uniform(.06, .13); lump = [(x, 1., zz + h, K.uniform(.022, .042))]; g = K.choice(heads); mesh('s', *tubular((x, 1., zz), (x, 1., zz + h), .005), stem)
        for d in (-W, 0, W):
            if -.2 < x + d < W + .2: bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=lump[0][3], matrix=Matrix.Translation((x + d, 1., zz + h))); me = bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free(); me.materials.append(g.m); me.shade_smooth(); bpy.context.collection.objects.link(bpy.data.objects.new('f', me))
    tuft = plain('tuft', (.20, .44, .07), (.11, .27, .04), 9); T, F = [], []
    for k in range(5200): x, zz, h, l, w = K.uniform(-.2, W + .2), K.random() ** 1.5 * .55, K.uniform(.05, .15), K.gauss(0, .03), K.uniform(.006, .012); o = len(T); T += [(x - w, 1.1 + zz, zz), (x + w, 1.1 + zz, zz), (x + l, 1.1 + zz, zz + h)]; F.append((o, o + 1, o + 2))
    mesh('tuft', T, F, tuft)
    cam = Matrix.Translation((W / 2, -10, H / 2)) @ Matrix.Rotation(math.pi / 2, 4, 'X'); take(W, name, out, (px * 4, round(px * 4 * H / W)), 24, 1.95, .62, view=(W, H, cam, (math.radians(48), math.radians(-30), 0))); painted(os.path.join(out, name + '.png'), brush)
def tubular(a, b, r, n=7):
    a, b = np.array(a, float), np.array(b, float); P = [tuple(q + r * k * np.array((math.cos(i / n * TAU), math.sin(i / n * TAU), 0))) for q, k in ((a, 1.2), (b, .8)) for i in range(n)]; return P, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
def sky(name, out, px):
    """And overhead: boards of it, side by side."""
    S = 12.2; r = random.Random(23);  g = Loop('blue', S); c = g.mix(g.n(.35, seed=3), (.12, .36, .66), (.24, .50, .76)); g.finish(c, None, 0, 1, .03, 0); g.lit = g.node('ShaderNodeEmission', c).outputs[0]; g.t.links.new(g.lit, g.out); ground(S, g, z=-3); white = plain('cloud', (.93, .92, .88), (.80, .82, .82), 1.2)
    for i in range(15):
        x, y, w, t = r.uniform(0, S), r.uniform(0, S), r.uniform(1., 3.1), r.uniform(-.35, .35); B = cloud(r, 0, 0, w, 0); B = [(x + a * math.cos(t) - z * math.sin(t), y + a * math.sin(t) + z * math.cos(t), -1.4 + .06 * i, k * 1.1) for a, _, z, k in B]
        for dx in (-S, 0, S):
            for dy in (-S, 0, S):
                if -3 < x + dx < S + 3 and -3 < y + dy < S + 3: lumps([(a + dx, b + dy, q, k) for a, b, q, k in B], white, .05, .10)
    take(S, name, out, px, 24, 1.35, .55); painted(os.path.join(out, name + '.png'), max(2, round(px / 200)))


MADE = {'leaves': leaves, 'mural': mural, 'sky': sky, 'tile': lambda n, o, p: tiled(n, o, p, False), 'chipped': lambda n, o, p: tiled(n, o, p, True), 'plaster': plaster, 'bare': bare, 'concrete': concrete, 'terrazzo': terrazzo, 'lino': lino, 'boards': boards, 'enamel': enamel, 'cloth': cloth, 'turf': turf, 'path': path, 'rubber': rubber}
if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; px = int(next((a[7:] for a in sys.argv if a.startswith('--size=')), 1024)); out = args[0]; os.makedirs(out, exist_ok=True)
    for name in args[1:] or MADE: clean(); MADE[name](name, out, px); print('made', name, flush=True)
