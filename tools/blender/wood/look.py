"""One of them, to judge before it goes into the game: python look.py out.jpg name [x y z of where it is seen from] [size]"""
import sys; import stuff, things; from shape import *
bpy.ops.wm.read_factory_settings(use_empty=True) if 0 else [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
stuff.make(); out, name = sys.argv[1:3]; v = [float(q) for q in sys.argv[3:]]; view = v[:3] or [.6, .35, 1]; o = things.Piece.all[name].mesh(); s = bpy.context.scene
print(name, len(o.data.vertices), sum(len(p.vertices) - 2 for p in o.data.polygons))
P = np.vstack(things.Piece.all[name].P); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2 if len(v) < 7 else A(*v[4:7]); size = v[3] if len(v) > 3 else np.linalg.norm(hi - lo) * .95; g = lambda q: Vector((q[0], -q[2], q[1]))
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .78, .82, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
l = bpy.data.lights.new('s', 'SUN'); l.energy = 2.2; l.angle = .1; q = bpy.data.objects.new('s', l); q.rotation_euler = (.8, .2, .6); s.collection.objects.link(q)
cam = bpy.data.cameras.new('c'); cam.lens = 50; k = bpy.data.objects.new('c', cam); s.collection.objects.link(k); d = g(A(*view) / np.linalg.norm(view)); k.location = g(c) + d * size * 1.5; k.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); s.camera = k
r = s.render; r.engine = 'CYCLES'; s.cycles.samples = 20; s.cycles.use_denoising = True; s.view_settings.view_transform = 'Standard'; r.resolution_x, r.resolution_y = 560, 420; r.image_settings.file_format = 'JPEG'; r.filepath = out; s.cycles.max_bounces = 3; r.threads_mode = 'FIXED'; r.threads = 2; bpy.ops.render.render(write_still=True)
