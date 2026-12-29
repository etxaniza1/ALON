"""What they are made of. Every one is worked out in Blender from where a point was before its part was put in place (`loc`, grain along x) and then
painted onto the things (build.py): nothing here is a photograph."""
import bpy


class Graph:
    """A few nodes at a time, so that a stuff reads as a sum."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree; self.t.nodes.clear()
        self.loc = self.node('ShaderNodeAttribute', attribute_name='loc').outputs['Vector']; self.world = self.node('ShaderNodeNewGeometry').outputs['Position']
    def node(self, kind, *ins, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items(): setattr(n, k, v)
        for i, v in enumerate(ins):
            if v is not None: self.put(n.inputs[i], v)
        return n
    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, sock)
        elif isinstance(v, (tuple, list)): sock.default_value = (*v, 1) if len(v) == 3 and len(sock.default_value) == 4 else v
        else: sock.default_value = v
    def math(self, op, a, b=0., c=None): return self.node('ShaderNodeMath', a, b, *([] if c is None else [c]), operation=op).outputs[0]
    def scale(self, v, s): return self.node('ShaderNodeVectorMath', v, s, operation='MULTIPLY').outputs[0]
    def noise(self, v, s=(1, 1, 1), detail=6., rough=.6, warp=0.):
        n = self.node('ShaderNodeTexNoise'); self.put(n.inputs['Vector'], self.scale(v, s)); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = warp; return n.outputs[0]
    def cells(self, v, s, feature='DISTANCE_TO_EDGE'): n = self.node('ShaderNodeTexVoronoi', feature=feature); self.put(n.inputs['Vector'], self.scale(v, s)); n.inputs['Scale'].default_value = 1; return n.outputs['Distance']
    def bent(self, v, s, k):
        """A little out of its place, so that nothing is as even as it is worked out."""
        n = self.node('ShaderNodeTexNoise'); self.put(n.inputs['Vector'], self.scale(v, (s, s, s))); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 4; return self.node('ShaderNodeVectorMath', v, self.node('ShaderNodeVectorMath', n.outputs[1], (k, k, k), operation='MULTIPLY').outputs[0], operation='ADD').outputs[0]
    def step(self, v, a, b, x=0., y=1.):
        n = self.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); 
        for k, q in zip(('Value', 'From Min', 'From Max', 'To Min', 'To Max'), (v, a, b, x, y)): self.put(n.inputs[k], q)
        return n.outputs['Result']
    def mix(self, k, a, b, how='MIX'):
        n = self.node('ShaderNodeMix', data_type='RGBA', blend_type=how); q = [i for i in n.inputs if i.type == 'RGBA']; self.put(n.inputs[0], k); self.put(q[0], a); self.put(q[1], b); return [o for o in n.outputs if o.type == 'RGBA'][0]
    def ramp(self, v, *stops):
        n = self.node('ShaderNodeValToRGB'); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (at, c) in zip(e, stops): q.position = at; q.color = (*c, 1)
        self.put(n.inputs[0], v); return n.outputs[0]
    def axis(self, v, k): return self.node('ShaderNodeSeparateXYZ', v).outputs['XYZ'.index(k)]
    def up(self): return self.axis(self.node('ShaderNodeNewGeometry').outputs['Normal'], 'Z')
    def ao(self, dist=.12, samples=12): n = self.node('ShaderNodeAmbientOcclusion', samples=samples); n.inputs['Distance'].default_value = dist; return n.outputs['AO']
    def edge(self, r=.006):
        """1 where it is worn: where the way it faces is not the way it would, were its corners round."""
        b = self.node('ShaderNodeBevel', samples=6); b.inputs['Radius'].default_value = r; g = self.node('ShaderNodeNewGeometry').outputs['Normal']; d = self.node('ShaderNodeVectorMath', b.outputs[0], g, operation='DOT_PRODUCT').outputs['Value']; return self.step(d, .995, .93)
    def done(self, colour, height, deep=.004, dull=.85, dirt=.75, ao=.12, metal=0.):
        """`deep`: how far, in metres, from the lowest of `height` to the highest."""
        k = self.ao(ao); colour = self.mix(dirt, colour, self.ramp(k, (0., (.12, .11, .10)), (.55, (.55, .53, .5)), (1., (1, 1, 1))), 'MULTIPLY')
        b = self.node('ShaderNodeBump'); b.inputs['Strength'].default_value = 1; b.inputs['Distance'].default_value = deep; self.put(b.inputs['Height'], height)
        p = self.node('ShaderNodeBsdfPrincipled'); self.put(p.inputs['Base Color'], colour); p.inputs['Roughness'].default_value = dull; p.inputs['Metallic'].default_value = metal; self.put(p.inputs['Normal'], b.outputs[0])
        e = self.node('ShaderNodeEmission', colour); o = self.node('ShaderNodeOutputMaterial'); self.lit, self.flat, self.out = p.outputs[0], e.outputs[0], o.inputs[0]; self.t.links.new(self.lit, self.out); ALL[self.m.name] = self; return self


ALL = {}
def show(flat):
    """Its colour alone, or as it would look in a room."""
    for g in ALL.values(): g.t.links.new(g.flat if flat else g.lit, g.out)


def grain(g, v=None):
    """Rings cut along their length, and the cracks that come of years outside: (tone, cracks, height)."""
    v = v or g.loc; long = g.noise(v, (1.1, 26, 26), 5, .62, .35); fine = g.noise(v, (5, 170, 170), 3, .6); wave = g.noise(v, (.9, 9, 9), 3, .5, .8)
    crack = g.step(g.noise(v, (1.7, 60, 60), 4, .7, .2), .36, .29); tone = g.math('ADD', g.math('MULTIPLY', long, .55), g.math('ADD', g.math('MULTIPLY', fine, .2), g.math('MULTIPLY', wave, .25)))
    return tone, crack, g.math('SUBTRACT', tone, g.math('MULTIPLY', crack, .8))
def moss(g, colour, height, much=.5, v=None):
    v = v or g.world; k = g.math('MULTIPLY', g.step(g.up(), .25, .8), g.step(g.noise(v, (5, 5, 5), 6, .65), .62 - .2 * much, .72 - .2 * much)); green = g.ramp(g.noise(v, (90, 90, 90), 3, .6), (.3, (.030, .040, .016)), (.7, (.088, .108, .046)))
    lichen = g.math('MULTIPLY', g.step(g.cells(g.bent(v, 9, .06), (13, 13, 13), 'F1'), .36, .22), g.step(g.noise(v, (3.1, 3.1, 3.1), 6, .7), .53, .62)); colour = g.mix(g.math('MULTIPLY', lichen, .7), colour, (.40, .42, .33))
    return g.mix(k, colour, green), g.math('ADD', height, g.math('MULTIPLY', k, g.math('ADD', .5, g.noise(v, (120, 120, 120), 2))))

def make():
    def wood(name, dark, mid, pale, green=.3, deep=.005):
        g = Graph(name); tone, crack, h = grain(g); c = g.ramp(tone, (.3, dark), (.5, mid), (.72, pale)); c = g.mix(crack, c, tuple(q * .22 for q in dark)); c = g.mix(g.math('MULTIPLY', g.edge(), .5), c, tuple(q * 1.25 for q in pale))
        c = g.mix(g.math('MULTIPLY', g.step(g.noise(g.world, (1.6, 1.6, .7), 4), .5, .7), .45), c, tuple(q * .5 for q in dark))
        if green: c, h = moss(g, c, h, green)
        g.done(c, h, deep)
    wood('old', (.075, .062, .05), (.19, .165, .138), (.36, .33, .29)); wood('fresh', (.12, .08, .045), (.27, .19, .115), (.42, .32, .21), 0); wood('peeled', (.30, .235, .15), (.56, .47, .33), (.74, .66, .50), 0); wood('dark', (.022, .018, .015), (.06, .05, .042), (.13, .115, .10), .2)
    # bark that is coming off, over wood that has gone grey
    g = Graph('pole'); tone, crack, h = grain(g); c = g.ramp(tone, (.3, (.10, .085, .07)), (.7, (.36, .33, .29))); k = g.step(g.noise(g.loc, (1.3, 7, 7), 5, .6, .3), .50, .54); v = g.scale(g.loc, (9, 34, 34)); b = g.cells(v, (1, 1, 1)); bk = g.ramp(g.noise(g.loc, (14, 50, 50), 5), (.3, (.028, .022, .018)), (.7, (.13, .105, .085)))
    c = g.mix(g.math('MULTIPLY', crack, g.math('SUBTRACT', 1, k)), c, (.02, .016, .013)); c = g.mix(k, c, g.mix(g.step(b, .12, 0), bk, (.012, .01, .008))); h = g.math('ADD', g.math('MULTIPLY', h, .5), g.math('MULTIPLY', k, g.math('ADD', 1.2, g.step(b, 0, .25)))); c, h = moss(g, c, h, .35); g.done(c, h, .006)
    # white lead over boards, where there is any of it left
    def peel(name, paint, stain, left, under=((.07, .058, .048), (.30, .27, .235)), deep=.003):
        g = Graph(name); tone, crack, h = grain(g); bare = g.mix(crack, g.ramp(tone, (.3, under[0]), (.7, under[1])), (.02, .017, .014)); q = g.math('ADD', g.math('MULTIPLY', g.noise(g.loc, (3.2, 9, 9), 7, .68, .3), .75), g.math('ADD', g.math('MULTIPLY', g.noise(g.world, (.8, .8, .8), 3), .25), g.math('MULTIPLY', tone, .12)))
        on = g.step(q, left - .012, left + .012); near = g.step(q, left + .05, left); flake = g.step(g.cells(g.loc, (10, 26, 26)), .05, 0); on = g.math('MULTIPLY', on, g.math('SUBTRACT', 1, g.math('MULTIPLY', flake, g.step(g.noise(g.loc, (2, 6, 6), 3), .48, .58))))
        p = g.mix(g.step(g.noise(g.world, (2.2, 2.2, .45), 5), .42, .72), paint, stain); p = g.mix(g.math('MULTIPLY', near, .3), p, tuple(k * 1.15 for k in paint)); p = g.mix(g.math('MULTIPLY', g.noise(g.loc, (6, 90, 90), 3), .35), p, tuple(k * .7 for k in stain))
        wet = g.step(g.axis(g.world, 'Z'), .75, .05); p = g.mix(g.math('MULTIPLY', wet, .55), p, (.10, .105, .07)); c = g.mix(on, bare, p); g.done(c, g.math('ADD', g.math('MULTIPLY', h, .7), g.math('MULTIPLY', on, .75)), deep)
    peel('white', (.60, .60, .565), (.40, .395, .355), .455); peel('trim', (.66, .64, .58), (.45, .42, .35), .43); peel('door', (.165, .050, .040), (.10, .032, .027), .42, ((.10, .07, .045), (.30, .22, .15)), .002)
    g = Graph('iron'); a = g.noise(g.loc, (9, 9, 9), 8, .7, .4); b = g.noise(g.loc, (60, 60, 60), 5, .65); c = g.ramp(a, (.35, (.035, .033, .034)), (.5, (.085, .050, .034)), (.62, (.155, .082, .046)), (.75, (.23, .135, .08))); c = g.mix(g.math('MULTIPLY', b, .5), c, (.05, .03, .022)); c = g.mix(g.math('MULTIPLY', g.edge(.004), .45), c, (.24, .215, .20)); g.done(c, g.math('ADD', g.math('MULTIPLY', a, .8), g.math('MULTIPLY', b, .5)), .0035, .6, metal=.2)
    g = Graph('concrete'); a = g.noise(g.loc, (3, 3, 3), 8, .7); b = g.noise(g.loc, (110, 110, 110), 3, .7); pit = g.step(g.cells(g.loc, (38, 38, 38), 'F1'), .2, .1); c = g.ramp(a, (.35, (.10, .097, .085)), (.65, (.29, .28, .25))); c = g.mix(g.math('MULTIPLY', pit, .6), c, (.05, .048, .04)); c, h = moss(g, c, g.math('SUBTRACT', g.math('ADD', a, g.math('MULTIPLY', b, .3)), pit), .4); g.done(c, h, .006)
    g = Graph('stone'); a = g.noise(g.loc, (2.4, 2.4, 2.4), 9, .72, .3); b = g.noise(g.loc, (55, 55, 55), 6, .75); vein = g.math('MULTIPLY', g.step(g.cells(g.bent(g.loc, 3, .5), (1.6, 2.2, 1.8)), .018, 0), g.step(g.noise(g.loc, (2, 2, 2), 3), .50, .58)); c = g.ramp(a, (.32, (.075, .074, .07)), (.5, (.17, .168, .158)), (.68, (.31, .305, .285))); c = g.mix(g.math('MULTIPLY', b, .45), c, (.07, .068, .064)); c = g.mix(g.math('MULTIPLY', vein, .7), c, (.03, .029, .027)); c, h = moss(g, c, g.math('SUBTRACT', g.math('ADD', a, g.math('MULTIPLY', b, .45)), g.math('MULTIPLY', vein, .5)), .75); g.done(c, h, .018)
    g = Graph('rope'); d = g.axis(g.loc, 'X'); w = g.node('ShaderNodeTexWave', bands_direction='DIAGONAL'); g.put(w.inputs['Vector'], g.loc); w.inputs['Scale'].default_value = 45; w.inputs['Distortion'].default_value = 1.; c = g.ramp(w.outputs[1], (.1, (.07, .055, .036)), (.8, (.36, .285, .18))); g.done(c, w.outputs[1], .003)
    g = Graph('char'); a = g.cells(g.loc, (22, 40, 40)); c = g.ramp(g.math('ADD', a, g.math('MULTIPLY', g.noise(g.loc, (30, 30, 30), 4), .3)), (.1, (.006, .006, .006)), (.45, (.03, .028, .027)), (.8, (.17, .165, .16))); g.done(c, g.step(a, 0, .3), .006)
    g = Graph('ash'); a = g.noise(g.world, (14, 14, 14), 8, .7); c = g.ramp(a, (.35, (.03, .028, .026)), (.6, (.17, .165, .155)), (.75, (.30, .295, .28))); g.done(c, a, .015)
    # what is dug up: clods, small stones, roots and what has fallen on it
    def earth(name, dry, litter):
        g = Graph(name); a = g.noise(g.world, (4, 4, 4), 9, .7, .2); b = g.cells(g.world, (26, 26, 26), 'F1'); f = g.noise(g.world, (70, 70, 70), 5, .7); c = g.ramp(g.math('ADD', g.math('MULTIPLY', a, .6), g.math('MULTIPLY', f, .4)), (.33, (.021 * dry, .0155 * dry, .0115 * dry)), (.52, (.064 * dry, .048 * dry, .036 * dry)), (.7, (.13 * dry, .103 * dry, .079 * dry)))
        p = g.step(g.math('ADD', g.cells(g.bent(g.world, 14, .10), (9, 9, 9), 'F1'), g.math('MULTIPLY', g.noise(g.world, (3, 3, 3), 2), .5)), .44, .36); c = g.mix(p, c, g.ramp(f, (.3, (.12, .115, .105)), (.7, (.30, .285, .26)))); h = g.math('ADD', g.math('ADD', a, g.math('MULTIPLY', f, .35)), g.math('MULTIPLY', p, .4))
        if litter:
            lie = g.step(g.cells(g.scale(g.node('ShaderNodeVectorMath', g.world, g.scale(g.node('ShaderNodeTexNoise', g.scale(g.world, (5, 5, 5))).outputs[1], (.5, .5, .5)), operation='ADD').outputs[0], (1, 1, 1)), (19, 34, 25), 'F1'), .50, .44); lie = g.math('MULTIPLY', lie, g.step(g.noise(g.world, (3, 3, 3), 4), .34, .46))
            c = g.mix(lie, c, g.ramp(g.noise(g.world, (17, 17, 17), 2), (.3, (.095, .066, .043)), (.5, (.19, .142, .10)), (.7, (.28, .225, .165)))); h = g.math('ADD', h, g.math('MULTIPLY', lie, .35)); c, h = moss(g, c, h, .32)
        g.done(c, h, .02, ao=.2)
    earth('grave', 1.7, True); earth('dug', 1.15, False); earth('pit', .22, False)
    g = Graph('hollow'); g.done((.012, .0085, .006), .5, .001)
    g = Graph('pane'); a = g.noise(g.world, (4, 4, 4), 6); g.done(g.ramp(a, (.3, (.008, .009, .010)), (.75, (.06, .062, .06))), a, .0005, .2)
    # ---------------------------------------------------------------- the room
    g = Graph('paper'); x = g.math('ADD', g.axis(g.world, 'X'), g.axis(g.world, 'Y')); z = g.axis(g.world, 'Z')
    st = g.step(g.math('PINGPONG', x, .065), .030, .036); cell = lambda ox, oz: g.math('POWER', g.math('ADD', g.math('POWER', g.math('SUBTRACT', g.math('PINGPONG', g.math('ADD', x, ox), .13), 0), 2), g.math('POWER', g.math('PINGPONG', g.math('ADD', z, oz), .16), 2)), .5)
    r = g.math('MINIMUM', cell(0, 0), cell(.13, .16)); petal = g.math('ADD', r, g.math('MULTIPLY', g.math('SINE', g.math('MULTIPLY', g.math('ARCTAN2', g.math('PINGPONG', z, .08), g.math('PINGPONG', x, .065)), 8)), .006)); fl = g.step(petal, .034, .030); mid = g.step(r, .011, .009)
    c = g.mix(st, (.43, .365, .235), (.49, .425, .29)); c = g.mix(g.math('MULTIPLY', fl, .8), c, (.33, .13, .085)); c = g.mix(mid, c, (.50, .37, .14)); c = g.mix(g.math('MULTIPLY', g.step(g.noise(g.world, (1.3, 1.3, .8), 7, .65), .50, .72), .55), c, (.24, .175, .10)); f = g.noise(g.world, (200, 200, 200), 2); g.done(c, g.math('ADD', f, g.math('MULTIPLY', fl, .5)), .0008, .9, .5)
    g = Graph('ghost'); g.done(g.mix(g.noise(g.world, (3, 3, 3), 5), (.60, .53, .37), (.52, .45, .31)), .5, .0005, .9, .3)
    g = Graph('ceiling'); a = g.noise(g.world, (1.4, 1.4, 1.4), 8, .65); g.done(g.mix(g.step(a, .52, .7), (.55, .52, .45), (.33, .27, .19)), g.step(g.cells(g.world, (1.1, 1.3, 1.2)), .008, 0, 1, 0), .002)
    def polished(name, dark, mid, pale, dull=.35, deep=.0012): g = Graph(name); tone, crack, h = grain(g); c = g.ramp(tone, (.3, dark), (.5, mid), (.72, pale)); c = g.mix(g.math('MULTIPLY', g.edge(.005), .55), c, tuple(k * 1.5 for k in pale)); g.done(c, h, deep, dull)
    polished('floor', (.055, .03, .015), (.15, .085, .042), (.27, .165, .085), .4, .002); polished('oak', (.07, .034, .015), (.19, .10, .045), (.33, .19, .09)); polished('skirt', (.22, .20, .155), (.36, .33, .26), (.45, .42, .34), .5)
    def cloth(name, colour, fold, s=430, deep=.0009):
        g = Graph(name); w = g.math('MULTIPLY', g.math('ADD', g.math('SINE', g.math('MULTIPLY', g.axis(g.world, 'X'), s * 3)), g.math('SINE', g.math('MULTIPLY', g.axis(g.world, 'Y'), s * 3))), .25); g.done(colour(g) if callable(colour) else g.mix(g.noise(g.world, (4, 4, 4), 5), colour, fold), g.math('ADD', w, .5), deep, .95)
    def check(g):
        a = g.step(g.math('PINGPONG', g.axis(g.loc, 'X'), .05), .024, .026); b = g.step(g.math('PINGPONG', g.axis(g.loc, 'Y'), .05), .024, .026); c = g.mix(g.math('MULTIPLY', a, .55), (.62, .585, .49), (.38, .075, .05)); return g.mix(g.math('MULTIPLY', b, .55), c, (.38, .075, .05))
    cloth('cloth', (.62, .585, .49), (.53, .49, .39))
    def rug(g):
        x = g.math('ABSOLUTE', g.axis(g.world, 'X')); y = g.math('ABSOLUTE', g.math('SUBTRACT', g.axis(g.world, 'Y'), 2.75)); d = g.math('MINIMUM', g.math('SUBTRACT', 1.18, x), g.math('SUBTRACT', 1.02, y)); q = g.math('ADD', g.math('PINGPONG', x, .15), g.math('PINGPONG', y, .15)); dia = g.step(g.math('ABSOLUTE', g.math('SUBTRACT', q, .15)), .035, .030); dot = g.step(q, .05, .044)
        c = g.mix(dia, (.23, .04, .03), (.40, .29, .15)); c = g.mix(dot, c, (.055, .075, .10)); band = g.step(d, .25, .245); teeth = g.step(g.math('PINGPONG', g.math('ADD', x, y), .05), .024, .028); c = g.mix(band, c, g.mix(teeth, (.055, .07, .09), (.38, .28, .15))); c = g.mix(g.step(g.math('ABSOLUTE', g.math('SUBTRACT', d, .245)), .02, .016), c, (.42, .32, .18)); c = g.mix(g.step(d, .07, .065), c, (.20, .035, .027)); return g.mix(g.math('MULTIPLY', g.noise(g.world, (7, 7, 7), 7, .7), .55), c, (.17, .11, .075))
    cloth('rug', rug, None, 260, .003); g = Graph('china'); a = g.noise(g.loc, (6, 6, 6), 5); g.done(g.mix(a, (.74, .73, .68), (.62, .60, .53)), .5, .0002, .15, .5); g = Graph('china_line'); g.done((.07, .13, .24), .5, .0002, .15, .5)
    g = Graph('brass'); a = g.noise(g.loc, (22, 22, 22), 6); g.done(g.ramp(a, (.35, (.16, .10, .035)), (.7, (.42, .29, .10))), a, .0006, .35); g = Graph('silver'); g.done((.42, .41, .38), .5, .0002, .3)
    g = Graph('shade'); g.done((.80, .62, .36), .5, .0004, .9, 0); g.t.links.new(g.node('ShaderNodeEmission', (1., .70, .36), 2.6).outputs[0], g.out); g.lit = g.out.links[0].from_socket
    # ---------------------------------------------------------------- the ground, seen from the side
    g = Graph('strata'); z = g.axis(g.world, 'Z'); w = g.math('ADD', z, g.math('MULTIPLY', g.noise(g.world, (.16, .16, .1), 4, .5), 1.7)); band = g.noise(g.node('ShaderNodeCombineXYZ', 0., 0., w).outputs[0], (1, 1, .95), 5, .72); a = g.noise(g.world, (1.5, 1.5, 4), 9, .7, .5); f = g.noise(g.world, (22, 22, 40), 6, .72)
    c = g.ramp(band, (.28, (.05, .036, .026)), (.40, (.155, .105, .067)), (.48, (.235, .185, .135)), (.55, (.12, .095, .078)), (.62, (.36, .325, .265)), (.74, (.17, .16, .15))); c = g.mix(.55, c, g.ramp(a, (.3, (.22, .21, .2)), (.7, (1.25, 1.2, 1.15))), 'MULTIPLY'); c = g.mix(g.math('MULTIPLY', g.step(f, .42, .68), .4), c, (.045, .036, .03)); peb = g.step(g.cells(g.world, (4.4, 4.4, 6), 'F1'), .20, .15); c = g.mix(g.math('MULTIPLY', peb, g.step(band, .5, .4)), c, g.ramp(f, (.3, (.13, .125, .115)), (.7, (.34, .33, .30))))
    c = g.mix(g.step(z, -1.1, -.45), c, g.ramp(f, (.3, (.018, .011, .007)), (.7, (.075, .05, .033)))); wet = g.step(g.noise(g.world, (1.9, 1.9, .10), 5, .6), .56, .70); c = g.mix(g.math('MULTIPLY', wet, .6), c, (.035, .03, .024)); g.done(c, g.math('ADD', g.math('ADD', a, g.math('MULTIPLY', band, .8)), g.math('ADD', g.math('MULTIPLY', f, .3), g.math('MULTIPLY', peb, .3))), .09, ao=.9)
    g = Graph('root'); a = g.noise(g.loc, (3, 60, 60), 5, .65); g.done(g.ramp(a, (.3, (.035, .024, .016)), (.7, (.17, .125, .085))), a, .006)
    peel('blue', (.055, .13, .27), (.03, .07, .15), .40, ((.10, .07, .045), (.30, .22, .15)), .002)
    g = Graph('glow'); g.done((.72, .55, .27), .5, .0004, .9, .5)
