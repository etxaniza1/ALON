"""Models them, paints onto each what it is made of and what light there is where it stands, and writes one file.
python build.py out.glb [group ...]    and then pack.mjs -> public/models/wood.glb. A few minutes."""
import os, sys, time
import stuff, things; from shape import *
OUT = sys.argv[1]; ONLY = sys.argv[2:]; QUICK = os.environ.get('QUICK'); s = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
stuff.make(); P = things.Piece.all; r = s.render; r.engine = 'CYCLES'; s.cycles.use_denoising = False; r.bake.margin = 6; r.bake.use_clear = False
# name: (what is on it, how large, lit by whom)
SHEETS = {
    'left': (['tower', 'rung', 'lamp', 'crook', 'peg', 'camp', 'sluice', 'wheel', 'hatch'] + [f'sign_{k}' for k in things.SIGNS], 2048, None), 'house': (['house', 'leaf'], 2048, None),
    'earth': ([f'mound_{k}' for k in range(3)] + [f'open_{k}' for k in range(2)] + [f'head_{k}' for k in range(3)] + ['loose'], 1024, None), 'room': (['room'], 2048, 'lamp'), 'shaft': (['shaft'], 2048, 'sky'), 'shape': (['passer'], 0, None),
}
# How much of it one sees. AGAIN=1 changes only this, with the light of the last time.
GAIN = {'room': 1.5, 'shaft': 1.2}
def pick(os_, on=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = on or os_[0]
def image(name, size, colour, exact=False): im = bpy.data.images.new(name, size, size, float_buffer=exact); im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'; im.generated_color = (.5, .5, 1, 1) if not colour else (.1, .1, .1, 1); return im
def onto(objects, im, kind, samples, **k):
    s.cycles.samples = samples
    for m in {m for o in objects for m in o.data.materials}:
        n = m.node_tree.nodes.get('onto') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'onto'; n.image = im; m.node_tree.nodes.active = n
    # Each by itself: they all stand on the same spot.
    for o in objects:
        for q in all_: q.hide_render = q is not o
        pick([o]); bpy.ops.object.bake(type=kind, **k)
def pixels(im): a = np.empty(im.size[0] * im.size[1] * 4, 'f4'); im.pixels.foreach_get(a); return a.reshape(-1, 4)
def calm(im, albedo, normal):
    """The light on it without its grain, by Blender's own denoiser: what is painted on it goes on afterwards, and stays sharp."""
    t = bpy.data.node_groups.new('calm', 'CompositorNodeTree'); t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); d = t.nodes.new('CompositorNodeDenoise'); end = t.nodes.new('NodeGroupOutput')
    for k, i in (('Image', im), ('Albedo', albedo), ('Normal', normal)): n = t.nodes.new('CompositorNodeImage'); n.image = i; t.links.new(n.outputs['Image'], d.inputs[k])
    t.links.new(d.outputs[0], end.inputs[0]); s.compositing_node_group = t; r.use_compositing = True; r.compositor_device = 'CPU'; r.resolution_x = r.resolution_y = im.size[0]; r.resolution_percentage = 100; s.cycles.samples = 1
    if not s.camera: s.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(s.camera)
    for o in bpy.data.objects: o.hide_render = True
    r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.filepath = f'{OUT}.light.exr'; bpy.ops.render.render(write_still=True); s.compositing_node_group = None
    back = bpy.data.images.load(r.filepath); back.colorspace_settings.name = 'Non-Color'; out = pixels(back); os.remove(r.filepath); return out
def light(kind):
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT': bpy.data.objects.remove(o)
    w = s.world = bpy.data.worlds.new('w'); w.use_nodes = True; b = w.node_tree.nodes['Background'].inputs
    if kind == 'sky': b[0].default_value = (.80, .87, .95, 1); b[1].default_value = 2.6; return
    b[1].default_value = 0.
    x, y, z = things.LAMP
    for h, e, c in ((y - .02, 84, (1., .74, .46)), (y + .16, 21, (1., .66, .34))): l = bpy.data.lights.new('l', 'POINT'); l.energy = e; l.color = c; l.shadow_soft_size = .05; o = bpy.data.objects.new('l', l); o.location = (x, -z, h); s.collection.objects.link(o)
all_ = []; t0 = time.time()
for sheet_, (names, size, lit) in SHEETS.items():
    if ONLY and sheet_ not in ONLY: continue
    if QUICK: size //= 2
    objects = [P[n].mesh() for n in names]; all_ += objects
    if not size:
        m = bpy.data.materials.new(sheet_)
        for o in objects: o.data.materials.clear(); o.data.materials.append(m); [setattr(f, 'material_index', 0) for f in o.data.polygons]; o.data.attributes.remove(o.data.attributes['loc'])
        continue
    for o in objects:
        pick([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(74), island_margin=0., area_weight=0., correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
        if sheet_ == 'shaft':
            # Round it once, and most of the picture for what is nearest.
            me = o.data; uv = me.uv_layers.active.data; wall = me.materials.find('strata')
            for f in me.polygons:
                if f.material_index != wall: continue
                a = [math.atan2(-me.vertices[v].co.y, me.vertices[v].co.x) / TAU % 1 for v in f.vertices]; a = [q + 1 if max(a) - min(a) > .5 and q < .5 else q for q in a]
                for i, v, q in zip(f.loop_indices, f.vertices, a): uv[i].uv = (.002 + q * .996, 1 - .84 * (max(0, -me.vertices[v].co.z - .36) / 43.64) ** .55)
    pick(objects); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    if sheet_ == 'shaft':
        # The rest of it goes below, packed by itself.
        o = objects[0]; bpy.ops.object.mode_set(mode='OBJECT'); me = o.data; wall = me.materials.find('strata'); rest = [i for f in me.polygons if f.material_index != wall for i in f.loop_indices]; keep = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers.active.data.foreach_get('uv', keep); keep = keep.reshape(-1, 2).copy()
        for f in me.polygons: f.select = f.material_index != wall
        bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.004, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
        new = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers.active.data.foreach_get('uv', new); new = new.reshape(-1, 2); q = new[rest]; q = (q - q.min(0)) / (q.max(0) - q.min(0)); keep[rest] = q * (.99, .145) + (.005, .005); me.uv_layers.active.data.foreach_set('uv', keep.ravel())
    else: bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=3 / size, margin_method='FRACTION', rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    print(sheet_, 'laid out', round(time.time() - t0), flush=True)
    colour = image(sheet_, size, True)
    if lit and os.environ.get('AGAIN'): one = np.load(f'{OUT}.{sheet_}.npz'); one = one['flat'] * one['light'] * GAIN[sheet_] + one['shines']
    elif lit:
        light('none'); stuff.show(True); flat = image('flat', size, False, True); onto(objects, flat, 'EMIT', 2 if QUICK else 6); stuff.show(False); shines = image('shines', size, False, True); onto(objects, shines, 'EMIT', 1); n = image('n', size, False, True); onto(objects, n, 'NORMAL', 1); p = pixels(n); p[:, :3] = p[:, :3] * 2 - 1; n.pixels.foreach_set(p.ravel())
        light(lit); s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 4; s.cycles.sample_clamp_indirect = 4; on = image('on', size, False, True); onto(objects, on, 'DIFFUSE', 24 if QUICK else 36, pass_filter={'DIRECT', 'INDIRECT'})
        flat, bright, shines = pixels(flat)[:, :3], calm(on, flat, n)[:, :3], pixels(shines)[:, :3]; np.savez(f'{OUT}.{sheet_}.npz', flat=flat.astype('f2'), light=bright.astype('f2'), shines=shines.astype('f2')); one = flat * bright * GAIN[sheet_] + shines
    else: stuff.show(True); light('none'); onto(objects, colour, 'EMIT', 2 if QUICK else 6)
    if lit: one = np.clip(one, 0, 1).astype('f4'); one = np.where(one < .0031308, one * 12.92, 1.055 * one ** (1 / 2.4) - .055); colour.pixels.foreach_set(np.concatenate([one, np.ones((len(one), 1), 'f4')], 1).astype('f4').ravel()); colour.update()
    print(sheet_, 'coloured', round(time.time() - t0), flush=True)
    m = bpy.data.materials.new(sheet_); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 1; i = nt.nodes.new('ShaderNodeTexImage'); i.image = colour; nt.links.new(i.outputs[0], b.inputs['Base Color'])
    colour.filepath_raw = f'{OUT}.{sheet_}.png'; colour.file_format = 'PNG'; colour.save()
    if not lit:
        stuff.show(False); normal = image(sheet_ + '_normal', size, False); onto(objects, normal, 'NORMAL', 1); normal.filepath_raw = f'{OUT}.{sheet_}_normal.png'; normal.file_format = 'PNG'; normal.save(); i = nt.nodes.new('ShaderNodeTexImage'); i.image = normal; k = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(i.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
    print(sheet_, 'done', round(time.time() - t0), flush=True)
    for o in objects: o.data.materials.clear(); o.data.materials.append(m); [setattr(f, 'material_index', 0) for f in o.data.polygons]; o.data.attributes.remove(o.data.attributes['loc'])
for o in all_: o.hide_render = False
pick(all_); bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_image_format='AUTO', export_animations=False)
print('written', round(time.time() - t0))
