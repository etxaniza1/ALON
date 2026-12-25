"""What is seen through the windows of the corridor and of the school: the hill with the house on it, the hills behind,
the grass under the window. Rendered in Blender into two pictures that src/rendering/meadow.ts puts together again, each
part at its own distance.

    pip install bpy numpy pillow && python tools/blender/meadow.py [ridge|hill|grass|lawn|join] [--draft]

Whoever looks out looks towards +Y here, and +X is on their right. Its measures are in src/config/meadow.ts, and must agree."""
import math, os, random, sys
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'textures'); TMP = os.environ.get('MEADOW_TMP', '/tmp/meadow'); os.makedirs(TMP, exist_ok=True)
DRAFT = '--draft' in sys.argv; WHAT = [a for a in sys.argv[1:] if a[0] != '-'] or ['ridge', 'hill', 'grass', 'lawn', 'join']
W = 2048
# the hill: how far off it stands, how wide the picture is there, its lowest and highest point; the eye over the lawn
FAR, WIDE, LOW, HIGH, EYE = 74., 170.6667, -8., 24., 2.2
STRIP, TALL = 4., .75      # of grass: metres across, metres high
PATCH = 48.                # of lawn, from above
RIDGE = (-1., 8.)          # degrees over the horizon
ROWS = {'ridge': 96, 'hill': 384, 'grass': 384}
SUN = (-.52, -.42, .74)    # SUN_DIRECTION of src/rendering/shared.ts, as seen from a window
rnd = random.Random(7)

def scene(w, h, samples, transparent=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; r = s.render
    r.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 12 if DRAFT else samples; s.cycles.use_denoising = False; s.cycles.max_bounces = 3; s.cycles.use_adaptive_sampling = True
    k = .5 if DRAFT else 1; r.resolution_x, r.resolution_y, r.resolution_percentage = int(w * k), int(h * k), 100; r.film_transparent = transparent; r.filter_size = 1.1
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '8'; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; b = wd.node_tree.nodes['Background']; b.inputs[0].default_value = (.42, .62, .95, 1); b.inputs[1].default_value = .75
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.1; l.angle = .02; l.color = (1, .95, .84); o = bpy.data.objects.new('sun', l); s.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler = Vector(SUN).to_track_quat('Z', 'Y').to_euler(); return s

def camera(s, kind, at, **k):
    c = bpy.data.cameras.new('c'); c.type = kind; c.clip_end = 5000; o = bpy.data.objects.new('c', c); o.location = at; o.rotation_euler = (k.pop('tilt', math.pi / 2), 0, 0); s.collection.objects.link(o); s.camera = o
    for a, b in k.items(): setattr(c, a, b)
    return c

def shoot(name): bpy.context.scene.render.filepath = os.path.join(TMP, name + '.png'); bpy.ops.render.render(write_still=True)

def mesh(name, verts, faces, mat=None, colors=None, smooth=False):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces]); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    if colors is not None: a = m.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.asarray(colors, float), np.ones(len(verts))].ravel())
    if mat: m.materials.append(mat)
    if smooth: m.shade_smooth()
    return o

def material(name, color=None, haze=None, rough=.8, through=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .25
    if color is None: a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'tint'; src = a.outputs['Color']; t.links.new(src, b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*color, 1)
    last = b.outputs[0]
    if through:   # light comes through a blade
        d = t.nodes.new('ShaderNodeBsdfTranslucent'); x = t.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = through
        if color is None: t.links.new(src, d.inputs[0])
        else: d.inputs[0].default_value = (*color, 1)
        t.links.new(last, x.inputs[1]); t.links.new(d.outputs[0], x.inputs[2]); last = x.outputs[0]
    if haze:
        c = t.nodes.new('ShaderNodeCameraData'); r = t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value, r.inputs['From Max'].default_value, r.inputs['To Max'].default_value = haze; t.links.new(c.outputs['View Distance'], r.inputs['Value'])
        e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (.36, .6, .9, 1); x = t.nodes.new('ShaderNodeMixShader'); t.links.new(r.outputs[0], x.inputs[0]); t.links.new(last, x.inputs[1]); t.links.new(e.outputs[0], x.inputs[2]); last = x.outputs[0]
    t.links.new(last, t.nodes['Material Output'].inputs[0]); return m

def noise(x, y, seed=0, size=256):
    g = np.random.default_rng(seed).random((size, size)); x, y = np.asarray(x, float), np.asarray(y, float); i, j = np.floor(x).astype(int), np.floor(y).astype(int); a, b = x - i, y - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b); q = lambda u, v: g[u % size, v % size]
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b

DEEP, MID, PALE, STRAW = map(np.array, ((.035, .17, .008), (.085, .32, .014), (.20, .47, .03), (.42, .46, .10)))
def greens(x, y, scale=1.):
    """Colour of the grass at a place: it is not one lawn, but patches of several."""
    n = .55 * noise(x / (9 * scale) + 40, y / (9 * scale) + 40, 1) + .3 * noise(x / (2.6 * scale) + 40, y / (2.6 * scale) + 40, 2) + .15 * noise(x / (.7 * scale) + 90, y / (.7 * scale) + 90, 3); n = np.clip((n - .25) / .5, 0, 1)[..., None]
    c = np.where(n < .5, DEEP + (MID - DEEP) * n * 2, MID + (PALE - MID) * (n * 2 - 1)); s = np.clip((noise(x / (5 * scale) + 7, y / (3 * scale) + 7, 4) - .72) * 3, 0, .5)[..., None]; return c * (1 - s) + STRAW * s

def tuft(name, blades, h, spread, wide, tint, mat, flat=False):
    v, f, c = [], [], []
    for _ in range(blades):
        a = rnd.uniform(0, 2 * math.pi); r = spread * math.sqrt(rnd.random()); x, y = r * math.cos(a), r * math.sin(a); H = h * rnd.uniform(.5, 1.1); lean = rnd.uniform(.08, .55) * H; d = rnd.uniform(0, 2 * math.pi); t = d + math.pi / 2 + rnd.uniform(-.5, .5); w = wide * rnd.uniform(.6, 1.2); i0 = len(v); b = rnd.uniform(.72, 1.25)
        for q in range(4):
            u = q / 3; px, py, pz = x + math.cos(d) * lean * u * u, y + math.sin(d) * lean * u * u, H * (u - .18 * u * u * lean / H); k = w * (1 - u) ** .7
            col = np.array(tint) * b * (.45 + .65 * u) * np.array((1 + .25 * u, 1, 1 - .2 * u))
            if q < 3: v += [(px - math.cos(t) * k, py - math.sin(t) * k, pz), (px + math.cos(t) * k, py + math.sin(t) * k, pz)]; c += [col, col]
            else: v.append((px, py, pz)); c.append(col)
        f += [(i0, i0 + 1, i0 + 3, i0 + 2), (i0 + 2, i0 + 3, i0 + 5, i0 + 4), (i0 + 4, i0 + 5, i0 + 6)]
    return mesh(name, v, f, mat, c)

def flower(name, h, r, petal, heart, mat, n=11):
    v, f, c = [], [], []; k = .0016
    for i in range(3): a = i * 2 * math.pi / 3; v += [(k * math.cos(a), k * math.sin(a), 0), (k * math.cos(a) + .01, k * math.sin(a), h)]; c += [(.05, .2, .02)] * 2
    f += [(0, 2, 3, 1), (2, 4, 5, 3), (4, 0, 1, 5)]
    for i in range(n):
        a = i * 2 * math.pi / n + rnd.uniform(-.08, .08); i0 = len(v); s = math.pi / n * .85; z = h + .004
        v += [(.01 + .25 * r * math.cos(a), .25 * r * math.sin(a), z)] + [(.01 + r * q * math.cos(a + d), r * q * math.sin(a + d), z + e) for q, d, e in ((.7, -s, .004), (1, -.4 * s, .001), (1, .4 * s, .001), (.7, s, .004))]; c += [petal] * 5; f.append((i0, i0 + 1, i0 + 2, i0 + 3, i0 + 4))
    i0 = len(v); v += [(.01 + .3 * r * math.cos(i * math.pi / 4), .3 * r * math.sin(i * math.pi / 4), h + .008) for i in range(8)] + [(.01, 0, h + .016)]; c += [heart] * 9; f += [(i0 + i, i0 + (i + 1) % 8, i0 + 8) for i in range(8)]
    return mesh(name, v, f, mat, c)

def scatter(child, pts, size, lean=.12):
    """One copy of a thing at each point, turned and sized at random: a small triangle for each."""
    v, f = [], []
    for (x, y, z), s in zip(pts, size):
        a = rnd.uniform(0, 2 * math.pi); lx, ly = rnd.gauss(0, lean), rnd.gauss(0, lean); L = s * 1.5196714; i = len(v)
        for q in range(3): b = a + q * 2 * math.pi / 3; dx, dy = math.cos(b) * L / math.sqrt(3), math.sin(b) * L / math.sqrt(3); v.append((x + dx, y + dy, z + dx * lx + dy * ly))
        f.append((i, i + 1, i + 2))
    o = mesh('at_' + child.name, v, f); child.parent = o; o.instance_type = 'FACES'; o.use_instance_faces_scale = True; o.show_instancer_for_render = False; return o

def hill_at(x, y):
    """The lawn is flat to begin with; the hill comes up out of it, and the house stands on top."""
    x, y = np.asarray(x, float), np.asarray(y, float); d = np.sqrt((x / 66) ** 2 + ((y - FAR - 12) / 50) ** 2); k = np.clip(1 - d * d, 0, 1)
    top = 9.4 * k * k * (3 - 2 * k); out = 1.1 * (noise(x / 26 + 60, y / 26 + 60, 11) - .5) + .3 * (noise(x / 7 + 60, y / 7 + 60, 12) - .5); flat = np.clip(1 - (np.sqrt(x * x + (y - FAR - 6) ** 2) - 9) / 9, 0, 1)
    return (top + out * np.clip((y - 26) / 20, 0, 1)) * (1 - flat) + (9.05) * flat

def ground(f, x0, x1, y0, y1, nx, ny, mat, shade=1.):
    X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(0, 1, ny) ** 1.25 * (y1 - y0) + y0); Z = f(X, Y); i = np.arange(nx * ny).reshape(ny, nx)
    return mesh('ground', np.c_[X.ravel(), Y.ravel(), Z.ravel()], np.c_[i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()], mat, greens(X.ravel(), Y.ravel()) * shade, True)

def house(at, turn=0.):
    """The house of the meadow, as src/world/hills/houseSite.ts has it: its front towards whoever looks."""
    X, B, F, EAVES, RIDGE_, S = 5.4, 5.2, 4.2, 5.9, 9.68, .7; UP = 2.9   # UP: from one floor to the next
    white, red, blue, dark, trim, brick, stone = (material(n, c, rough=r) for n, c, r in (('white', (.80, .79, .72), .6), ('red', (.62, .085, .035), .6), ('blue', (.09, .36, .72), .4), ('dark', (.035, .05, .06), .1), ('trim', (.9, .89, .84), .5), ('brick', (.42, .12, .07), .9), ('stone', (.42, .4, .36), .9)))
    parts = []; add = lambda v, f, m: parts.append(mesh('h', v, f, m))
    def box(x0, x1, y0, y1, z0, z1, m): add([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m)
    top = lambda x: RIDGE_ - S * abs(x)
    box(-X + .03, X - .03, -F + .03, B, -.6, EAVES, white); add([(-X + .03, y, EAVES) for y in (-F + .03, B)] + [(X - .03, y, EAVES) for y in (-F + .03, B)] + [(0, y, top(0)) for y in (-F + .03, B)], [(0, 2, 4), (1, 5, 3), (0, 4, 5, 1), (2, 3, 5, 4)], white)
    for i in range(34):   # boards, each over the one below it: from there, not one by one
        z = i * .29
        if z > RIDGE_ - .2: break
        w, u = (X if q < EAVES else (RIDGE_ - q) / S - .02 for q in (z, z + .3))
        if u > .1: add([(-w, -F - .028, z), (w, -F - .028, z), (u, -F + .004, z + .3), (-u, -F + .004, z + .3), (-w, -F + .02, z), (w, -F + .02, z)], [(0, 1, 2, 3), (4, 5, 1, 0)], white)
        if z + .3 < EAVES:
            for s in (-1, 1): add([(s * (X + .028), -F, z), (s * (X + .028), B, z), (s * (X - .004), B, z + .3), (s * (X - .004), -F, z + .3)], [(0, 1, 2, 3)], white)
    for s in (-1, 1):     # the roof, in rows of tiles
        for i in range(26):
            a, b = i * .235, (i + 1.12) * .235
            if a > 5.95: break
            add([(s * x, y, top(x) + e) for x, e in ((a, .1), (b, .145)) for y in (-F - .42, B + .42)] + [(s * b, y, top(b) + .1) for y in (-F - .42, B + .42)], [(0, 1, 3, 2), (2, 3, 5, 4)], red)
        add([(s * x, y, top(x) + z) for x in (0, 6.05) for y in (-F - .43, -F - .39) for z in (-.1, .1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], trim)
        box(s * X - .07, s * X + .07, -F - .05, -F + .09, -.2, EAVES, trim)
    for at_, h, z0, z1 in ((-2.9, .75, 1.15, 2.3), (3.2, .75, 1.15, 2.3), (-2.9, .75, 4.05, 5.2), (3.2, .75, 4.05, 5.2), (0, .5, 4.3, 5.2)):
        box(at_ - h, at_ + h, -F - .034, -F, z0, z1, dark)
        for a, b, c, d in ((-h - .1, -h, z0 - .1, z1 + .1), (h, h + .1, z0 - .1, z1 + .1), (-h, h, z1, z1 + .1), (-h - .16, h + .16, z0 - .12, z0), (-.03, .03, z0, z1), (-h, h, (z0 + z1) / 2 - .025, (z0 + z1) / 2 + .025)): box(at_ + a, at_ + b, -F - .08, -F, c, d, trim)
        for s in (-1, 1): box(at_ + s * (h - .13) - .13, at_ + s * (h - .13) + .13, -F - .04, -F, z0, z1, material('curtain', (.62, .55, .40)))
    box(-.5, .5, -F - .05, -F, .2, 2.25, blue); box(-.62, -.5, -F - .09, -F, .1, 2.37, trim); box(.5, .62, -F - .09, -F, .1, 2.37, trim); box(-.62, .62, -F - .09, -F, 2.25, 2.37, trim); box(-.85, .85, -F - .75, -F, -.4, .1, stone)
    n = 28; add([(.38 * math.cos(i * 2 * math.pi / n), -F - .06, 5.35 + UP + .38 * math.sin(i * 2 * math.pi / n)) for i in range(n)], [tuple(range(n))], trim); add([(.30 * math.cos(i * 2 * math.pi / n), -F - .07, 5.35 + UP + .30 * math.sin(i * 2 * math.pi / n)) for i in range(n)], [tuple(range(n))], dark); box(-.3, .3, -F - .085, -F - .06, 5.335 + UP, 5.365 + UP, trim); box(-.015, .015, -F - .085, -F - .06, 5.05 + UP, 5.65 + UP, trim)
    box(2.9, 3.5, 1.2, 1.8, 3.6 + UP, 6.1 + UP, brick); box(2.84, 3.56, 1.14, 1.86, 6.1 + UP, 6.24 + UP, brick); box(3.05, 3.35, 1.35, 1.65, 6.24 + UP, 6.46 + UP, brick)
    for o in parts: o.location = at; o.rotation_euler = (0, 0, turn)

def do_ridge():
    s = scene(W, ROWS['ridge'], 48); camera(s, 'PANO', (0, 0, EYE), panorama_type='EQUIRECTANGULAR', latitude_min=math.radians(RIDGE[0]), latitude_max=math.radians(RIDGE[1]), longitude_min=-math.pi / 2, longitude_max=math.pi / 2); m = material('hills', haze=(120, 1500, .62), rough=1)
    for k, (R, H, w) in enumerate(((330, 13, 90), (560, 34, 150), (900, 66, 230))):
        a = np.linspace(-.6, math.pi + .6, 900); r = np.linspace(-1, 1, 40); A, D = np.meshgrid(a, r); q = R + D * w; X, Y = q * np.cos(A), q * np.sin(A); top = (.35 + 1.1 * noise(A * 5.2 + 31 * k, A * 0 + 3.3, 20 + k) ** 1.4 + .16 * noise(A * 17, A * 0 + 1.7, 30 + k)) * H
        Z = top * np.cos(D * math.pi / 2) - 2 + H * .05 * noise(X / 22 + 200, Y / 22 + 200, 40); n = len(a); i = np.arange(n * len(r)).reshape(len(r), n)
        c = greens(X.ravel(), Y.ravel(), 7) * .85; mesh('range', np.c_[X.ravel(), Y.ravel(), Z.ravel()], np.c_[i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()], m, c, True)
    shoot('ridge')

def do_hill():
    s = scene(W, ROWS['hill'], 96); c = camera(s, 'PERSP', (0, 0, EYE), sensor_fit='HORIZONTAL', lens_unit='FOV'); c.angle = 2 * math.atan(WIDE / 2 / FAR); c.shift_y = ((LOW + HIGH) / 2 - 0) / WIDE   # heights are measured from the eye
    leaf = material('blade', through=.35, haze=(20, 1500, .62)); ground(hill_at, -170, 170, 20, 170, 420, 300, material('lawn', haze=(20, 1500, .62), rough=1), .8)
    n = 60000 if DRAFT else 230000; x, y = np.random.default_rng(3).uniform(-1, 1, n), np.random.default_rng(4).random(n); y = 21 + y ** .8 * 86; x = x * (y * WIDE / 2 / FAR + 6); keep = np.hypot(x, y - FAR - 6) > 6.6; x, y = x[keep], y[keep]; z = hill_at(x, y); col = greens(x, y); shade = col @ np.array((.3, .6, .1)); band = np.digitize(shade, np.quantile(shade, (.2, .4, .6, .8)))
    for b in range(5):
        tint = col[band == b].mean(0) * 1.15; pick = np.where(band == b)[0]
        for v in range(3): t = tuft(f't{b}{v}', 16, .34, .26, .022, tint, leaf); q = pick[v::3]; scatter(t, np.c_[x[q], y[q], z[q] - .02], .7 + .6 * np.random.default_rng(b * 9 + v).random(len(q)))
    r = np.random.default_rng(8); m = 6500; fx, fy = r.uniform(-100, 100, m), 23 + 72 * r.random(m); near = noise(fx / 8 + 9, fy / 5 + 9, 50) > .55; near &= ~(np.hypot(fx, fy - FAR - 6) < 6.6); fx, fy = fx[near], fy[near]; petal = material('petal')
    for k, (p, h) in enumerate((((.95, .95, .9), (.9, .6, .05)), ((.95, .72, .05), (.8, .45, .02)))): q = slice(k, None, 2 + k); fl = flower(f'f{k}', .36, .075, p, h, petal); scatter(fl, np.c_[fx[q], fy[q], hill_at(fx[q], fy[q])], .8 + .5 * r.random(len(fx[q])), .3)
    house((0, FAR + 6, 9.05 + .5), -.62); shoot('hill')

def do_grass():
    s = scene(W, ROWS['grass'], 160); camera(s, 'ORTHO', (0, -6, TALL / 2 + .66), tilt=math.pi / 2 - .11, ortho_scale=STRIP); blade = material('blade', through=.45); petal = material('petal', through=.3); r = np.random.default_rng(5)
    def strip(child, n, size, y0, y1, dens=None):
        x, y = r.uniform(-STRIP / 2, STRIP / 2, n), r.uniform(y0, y1, n); k = size[0] + size[1] * r.random(n); a = [rnd.uniform(0, 1) for _ in range(n)]
        for off in (-STRIP, 0, STRIP):   # the same grass again at either side: it goes on for ever
            rnd.seed(child.name); c = child if off == 0 else child.copy()
            if off: bpy.context.scene.collection.objects.link(c)
            scatter(c, np.c_[x + off, y, np.zeros(n)], k, .16)
    for b, tone in enumerate((DEEP * 1.6, MID, MID * 1.35, PALE, PALE * .8 + STRAW * .25)):
        for v in range(3): strip(tuft(f'g{b}{v}', 14, .34, .07, .0046, tone, blade), 62, (.55, .75), 0, .8)
    for v in range(3): strip(tuft(f'tall{v}', 5, .52, .05, .0032, PALE * .7 + STRAW * .5, blade), 9, (.7, .5), .1, .7)
    strip(flower('daisy', .37, .024, (.95, .95, .92), (.95, .62, .04), petal), 9, (.8, .35), -.02, .5); strip(flower('butter', .33, .014, (.96, .74, .04), (.85, .5, .02), petal, 6), 8, (.8, .4), -.02, .5)
    mesh('soil', [(-9, -.02, -3), (9, -.02, -3), (9, .02, .02), (-9, .02, .02), (9, 2, .02), (-9, 2, .02)], [(0, 1, 2, 3), (3, 2, 4, 5)], material('soil', tuple(DEEP * .8))); shoot('grass')

def do_lawn():
    n = 1024; s = scene(n, n, 48, False); camera(s, 'ORTHO', (0, 0, 40), tilt=0, ortho_scale=PATCH); half = PATCH / 2; r = np.random.default_rng(6); leaf = material('blade', through=.35)
    # patches that meet themselves at the edges
    def tone(x, y): u, v = x / PATCH, y / PATCH; a, b = np.stack([x, x - np.sign(x) * PATCH]), np.stack([y, y - np.sign(y) * PATCH]); wx, wy = np.clip((abs(x) - half * .7) / (half * .6), 0, .5), np.clip((abs(y) - half * .7) / (half * .6), 0, .5); return greens(a[0], b[0]) * ((1 - wx) * (1 - wy))[:, None] + greens(a[1], b[0]) * (wx * (1 - wy))[:, None] + greens(a[0], b[1]) * ((1 - wx) * wy)[:, None] + greens(a[1], b[1]) * (wx * wy)[:, None]
    g = np.linspace(-half - 2, half + 2, 200); X, Y = np.meshgrid(g, g); i = np.arange(40000).reshape(200, 200); wrap = lambda q: (q + half) % PATCH - half; mesh('g', np.c_[X.ravel(), Y.ravel(), np.zeros(40000)], np.c_[i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()], material('l', rough=1), tone(wrap(X.ravel()), wrap(Y.ravel())) * .7)
    m = 26000 if DRAFT else 90000; x, y = r.uniform(-half, half, m), r.uniform(-half, half, m); col = tone(x, y); sh = col @ np.array((.3, .6, .1)); band = np.digitize(sh, np.quantile(sh, (.2, .4, .6, .8))); size = .7 + .6 * r.random(m)
    for b in range(5):
        q = np.where(band == b)[0]; t = tuft(f't{b}', 16, .3, .2, .014, col[q].mean(0) * 1.15, leaf); P = np.c_[x[q], y[q], np.zeros(len(q))]; S = size[q]; e = np.where((abs(P[:, 0]) > half - .6) | (abs(P[:, 1]) > half - .6))[0]; more = [P]; ms = [S]
        for dx in (-PATCH, 0, PATCH):
            for dy in (-PATCH, 0, PATCH):
                if dx or dy: more.append(P[e] + (dx, dy, 0)); ms.append(S[e])
        scatter(t, np.concatenate(more), np.concatenate(ms))
    shoot('lawn')

def do_join():
    from PIL import Image
    H = 1024; sheet = np.zeros((H, W, 4), np.float32); y = 0; gap = 32
    before = Image.open(os.path.join(OUT, 'meadow.webp')).convert('RGBA'); drawn = lambda name: os.path.exists(os.path.join(TMP, name + '.png'))   # What has not been drawn again stays as it was.
    for name, h in ROWS.items():
        a = np.asarray(Image.open(os.path.join(TMP, name + '.png')).convert('RGBA').resize((W, h), Image.LANCZOS) if drawn(name) else before.crop((0, y + gap, W, y + gap + h)), np.float32) / 255; al = a[..., 3:]
        # Where there is nothing the colour of what is nearest goes on, so that no edge turns dark from afar.
        c = a[..., :3].copy(); known = al[..., 0] > .5
        for _ in range(40):
            if known.all(): break
            k = known[..., None].astype(np.float32); s = sum(np.roll(c * k, d, x) for d, x in ((1, 0), (-1, 0), (1, 1), (-1, 1))); n = sum(np.roll(k, d, x) for d, x in ((1, 0), (-1, 0), (1, 1), (-1, 1))); new = (n[..., 0] > 0) & ~known; c[new] = (s / np.maximum(n, 1))[new]; known |= new
        c[~known] = c[al[..., 0] > .5].mean(0); block = np.concatenate([c, al], 2); top, bottom = np.repeat(block[:1], gap, 0), np.repeat(block[-1:], gap, 0); top[..., 3] = 0
        sheet[y:y + gap] = top; sheet[y + gap:y + gap + h] = block; sheet[y + gap + h:y + 2 * gap + h][:max(0, H - y - gap - h)] = bottom[:max(0, H - y - gap - h)]; print(name, 'from', y + gap, 'to', y + gap + h); y += h + 2 * gap - (24 if name != 'grass' else 0)
    Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'meadow.webp'), quality=88, method=6, exact=True)
    if drawn('lawn'): Image.open(os.path.join(TMP, 'lawn.png')).convert('RGB').resize((1024, 1024)).save(os.path.join(OUT, 'lawn.webp'), quality=80, method=6)

for w in WHAT: globals()['do_' + w]()
