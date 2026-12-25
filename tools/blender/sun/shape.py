"""The body of the one that looked in at the window: its bones, and the solid they carry, as a distance field.
Metres; x to its left, y up, z forward. Everything is said for its left side and mirrored."""
import numpy as np
from scipy.interpolate import CubicSpline

from skimage.measure import marching_cubes

V = lambda *a: np.array(a, float)
unit = lambda v: v / np.linalg.norm(v)
lerp = lambda a, b, t: a + (b - a) * t

# ---------------------------------------------------------------- bones, standing with its arms halfway down
SHOULDER, ELBOW, WRIST = V(.232, 2.395, -.035), V(.800, 1.755, -.062), V(1.385, 1.098, .000)
HIP, KNEE, ANKLE, BALL, TOE = V(.112, 1.650, .0), V(.142, .870, .035), V(.150, .095, -.025), V(.168, .034, .165), V(.176, .026, .290)
HEAD = V(0, 3.13, .115)          # the middle of the disc of its face
DISC = .42
arm = unit(WRIST - ELBOW)
across = unit(np.cross(arm, V(0, 0, 1)))  # out of the back of its hand
if across[1] < 0: across = -across
KNUCKLE = WRIST + arm * .19

BONES = {  # name: (parent, head, tail)
    'Cadera': (None, V(0, 1.72, 0), V(0, 1.90, .0)),
    'Columna1': ('Cadera', V(0, 1.90, .0), V(0, 2.08, -.02)),
    'Columna2': ('Columna1', V(0, 2.08, -.02), V(0, 2.27, -.045)),
    'Pecho': ('Columna2', V(0, 2.27, -.045), V(0, 2.47, -.055)),
    'Cuello1': ('Pecho', V(0, 2.47, -.055), V(0, 2.61, -.050)),
    'Cuello2': ('Cuello1', V(0, 2.61, -.050), V(0, 2.75, -.045)),
    'Cuello3': ('Cuello2', V(0, 2.75, -.045), V(0, 2.89, -.030)),
    'Cabeza': ('Cuello3', V(0, 2.89, -.030), V(0, 3.20, .0)),
    'Mandibula': ('Cabeza', HEAD + V(0, .0, -.10), HEAD + V(0, -.30, .05)),
}
SIDE = {
    'Clavicula': ('Pecho', V(.030, 2.425, .010), SHOULDER),
    'Brazo': ('Clavicula', SHOULDER, ELBOW),
    'Antebrazo': ('Brazo', ELBOW, lerp(ELBOW, WRIST, .5)),
    'Giro': ('Antebrazo', lerp(ELBOW, WRIST, .5), WRIST),
    'Mano': ('Giro', WRIST, KNUCKLE),
    'Muslo': ('Cadera', HIP, KNEE),
    'Pierna': ('Muslo', KNEE, ANKLE),
    'Pie': ('Pierna', ANKLE, BALL),
    'Dedos': ('Pie', BALL, TOE),
}
FINGERS = {}
for i, (n, z, out, long) in enumerate((('Indice', .040, .10, .305), ('Medio', .013, .025, .345), ('Anular', -.014, -.05, .325), ('Menique', -.039, -.14, .255))):
    a = KNUCKLE + V(0, 0, z) - arm * (.004 + .012 * abs(i - 1.2)); d = unit(arm + V(0, 0, out) - across * .05); k = [0, .42, .73, 1]
    pts = [a]
    for j in range(3): dd = unit(d - across * (.05 + .10 * j)); pts.append(pts[-1] + dd * long * (k[j + 1] - k[j]))
    FINGERS[n] = pts
a = WRIST + arm * .045 + V(0, 0, .036); d = unit(arm * .75 + V(0, 0, .66) - across * .25)
FINGERS['Pulgar'] = [a, a + d * .085, a + unit(d + arm * .15) * .165, a + unit(d + arm * .25) * .250]
for n, p in FINGERS.items():
    for j in range(3): SIDE[f'{n}{j + 1}'] = ('Mano' if j == 0 else f'{n}{j}', p[j], p[j + 1])
M = V(-1, 1, 1)
for n, (parent, h, t) in SIDE.items():
    for s, m in (('_I', V(1, 1, 1)), ('_D', M)): BONES[n + s] = (parent if parent in ('Pecho', 'Cadera') else parent + s, h * m, t * m)

# ---------------------------------------------------------------- solids
PRIMS = []  # (kind, data, box, k, sign)


def cone(a, b, ra, rb, k=.03, sign=1, flat=None):
    """A tapered rod. flat: (direction, factor) makes it thinner that way."""
    a, b = np.asarray(a, float), np.asarray(b, float); r = max(ra, rb)
    PRIMS.append(('cone', (a, b, ra, rb, flat), (np.minimum(a, b) - r, np.maximum(a, b) + r), k, sign))


def line(pts, rs, k=.02):
    """One rod with many bends: it does not swell where its pieces meet."""
    p, r = np.array(pts, float), np.array(rs, float); PRIMS.append(('line', (p, r), ((p - r[:, None]).min(0), (p + r[:, None]).max(0)), k, 1))


def trunk(rows, k):
    """Rings on top of one another: (y, half width, half depth, z of its middle, how square) each, from below."""
    t = np.array(rows, float); w, d, z = t[:, 1].max(), t[:, 2].max(), t[:, 3]
    PRIMS.append(('trunk', t, (V(-w, t[0, 0], z.min() - d), V(w, t[-1, 0], z.max() + d)), k, 1))


def ball(c, r, k=.03, sign=1, turn=None):
    c, r = np.asarray(c, float), np.asarray(r, float) * np.ones(3)
    PRIMS.append(('ball', (c, r, turn), (c - r.max(), c + r.max()), k, sign))


def limb(a, b, prof, k=.03, bow=V(0, 0, 0)):
    pts = [lerp(a, b, t) + bow * 4 * t * (1 - t) for t, _ in prof]; line(pts, [r for _, r in prof], k)


# trunk: a long cage with nothing under it
trunk([(1.640, .060, .050, -.010, 2), (1.68, .118, .072, -.010, 2.2), (1.74, .134, .072, -.008, 2.2), (1.80, .112, .060, -.002, 2.1), (1.88, .082, .052, .000, 2), (1.97, .078, .052, -.006, 2),
       (2.04, .104, .068, -.016, 2.1), (2.12, .134, .086, -.022, 2.2), (2.22, .153, .098, -.024, 2.3), (2.32, .150, .096, -.024, 2.3), (2.40, .128, .080, -.026, 2.3), (2.44, .100, .064, -.032, 2.2), (2.475, .058, .046, -.044, 2)], .04)
ball((.135, 2.405, -.040), (.085, .034, .050), .04)
line([V(.040, 1.735, .062), V(.090, 1.790, .044), V(.116, 1.800, .0), V(.085, 1.790, -.045)], [.010, .015, .017, .012], .026)   # hip bones
for i in range(9):   # ribs
    y, w = 2.415 - i * .044, [.108, .134, .149, .155, .155, .152, .144, .130, .112][i]; d = [.066, .083, .094, .099, .099, .097, .091, .083, .072][i]; far = [2.75, 2.8, 2.8, 2.75, 2.65, 2.45, 2.2, 1.85, 1.45][i]
    pts = []
    for q in np.linspace(.12, far, 13): pts.append(V(w * np.sin(q), y + .02 - .085 * np.sin(q * .5) ** 2 - .02 * i / 8 + (.045 * max(0, q - 2.1) if i > 2 else 0), -.022 - d * np.cos(q)))
    line(pts, [.0105] * 13, .012)
line([V(0, 2.42, .062), V(0, 2.30, .080), V(0, 2.19, .083)], [.016, .017, .012], .02)   # breastbone
cone(V(.018, 2.432, .052), V(.120, 2.445, .045), .0125, .0125, .016); cone(V(.120, 2.445, .045), V(.222, 2.432, -.015), .0125, .016, .016)   # collarbone
line([V(.060, 2.41, -.112), V(.150, 2.43, -.105), V(.222, 2.425, -.055)], [.010, .012, .015], .02)   # shoulder blades
line([V(.060, 2.41, -.112), V(.068, 2.31, -.128), V(.098, 2.215, -.118), V(.150, 2.35, -.095)], [.012, .014, .012, .010], .022)
for i in range(22):  # spine
    y = 1.70 + i * .0545; z = np.interp(y, [1.70, 1.90, 2.08, 2.27, 2.47, 2.61, 2.75, 2.89], [-.088, -.066, -.094, -.128, -.108, -.092, -.086, -.076])
    ball((0, y, z), (.014, .017, .017) if y < 2.48 else (.012, .016, .015), .018)
# neck: too long, all cords
line([V(0, 2.44, -.052), V(0, 2.61, -.050), V(0, 2.75, -.045), V(0, 2.93, -.020)], [.060, .040, .040, .056], .04)
line([V(.022, 2.440, .045), V(.030, 2.60, .000), V(.040, 2.76, -.012), V(.066, 2.93, -.010)], [.010, .012, .012, .012], .014)
line([V(.110, 2.440, -.045), V(.045, 2.58, -.062), V(.036, 2.75, -.070), V(.050, 2.92, -.050)], [.014, .013, .012, .014], .022)
line([V(0, 2.52, -.006), V(0, 2.66, -.003), V(0, 2.80, .006)], [.014, .016, .012], .014); ball((0, 2.685, .010), (.012, .018, .012), .012)
# the back of its head
ball(HEAD + V(0, 0, -.045), (.424, .424, .200), .05)

# arms
u, f = unit(ELBOW - SHOULDER), unit(WRIST - ELBOW)
ball(SHOULDER, (.052, .050, .050), .035)
limb(SHOULDER, ELBOW, [(0, .044), (.12, .046), (.30, .037), (.5, .037), (.68, .034), (.85, .029), (1, .030)], .03, V(0, 0, .012))
line([SHOULDER + V(0, .0, .035), lerp(SHOULDER, ELBOW, .4) + V(0, 0, .040), lerp(SHOULDER, ELBOW, .93) + V(0, 0, .018)], [.012, .017, .008], .018)
line([SHOULDER + V(0, .0, -.035), lerp(SHOULDER, ELBOW, .45) + V(0, 0, -.030), ELBOW + V(0, 0, -.030)], [.012, .015, .009], .018)
ball(ELBOW + V(0, 0, -.026) - f * .005, (.020, .020, .020), .02); ball(ELBOW + across * .026, .016, .022); ball(ELBOW - across * .026, .017, .022)
limb(ELBOW, WRIST, [(0, .031), (.10, .037), (.25, .036), (.45, .029), (.7, .022), (.88, .020), (1, .022)], .03, V(0, 0, -.010))
for s, z in ((1, .010), (1, -.010), (-1, .0)): line([lerp(ELBOW, WRIST, .18) + across * s * .025 + V(0, 0, z), lerp(ELBOW, WRIST, .6) + across * s * .019 + V(0, 0, z), WRIST + across * s * .016 + V(0, 0, z)], [.008, .007, .006], .010)
ball(WRIST + V(0, 0, -.021) - f * .012 + across * .008, .013, .014); ball(WRIST + V(0, 0, .021), .012, .014)
# hands
for n, p in FINGERS.items():
    if n != 'Pulgar':
        z = p[0][2] - KNUCKLE[2]
        line([WRIST + V(0, 0, z * .45), lerp(WRIST, p[0], .55) + V(0, 0, 0), p[0]], [.017, .0165, .0155], .016)
        line([WRIST + V(0, 0, z * .4) + across * .013, lerp(WRIST, p[0], .6) + across * .015, p[0] + across * .010], [.004, .0045, .006], .006)
    thick = 1.12 if n == 'Pulgar' else .86 if n == 'Menique' else 1
    if n == 'Pulgar': line([WRIST + V(0, 0, .016), p[0], p[1]], [.018, .020, .0155], .018)
    for j in range(3):
        a, b = p[j], p[j + 1]; ra = [.0142, .0125, .0108][j] * thick; rb = [.0125, .0108, .0042][j] * thick
        line([a, lerp(a, b, .5), b], [ra * 1.06, ra * .80, rb * (1.10 if j < 2 else 1)], .008)
        ball(a + across * ra * .35, ra * .95, .007)
    d = unit(p[3] - p[2]); cone(p[3] - d * .030 + across * .004, p[3] + d * .030 - across * .006, .0062 * thick, .0012, .005)   # nails

# legs
limb(HIP, KNEE, [(-.03, .062), (.05, .068), (.15, .066), (.35, .053), (.6, .042), (.85, .036), (1, .038)], .06, V(.0, 0, .014))
line([HIP + V(.01, .02, .045), lerp(HIP, KNEE, .45) + V(.0, 0, .055), KNEE + V(0, .06, .030)], [.018, .022, .012], .026)
line([HIP + V(.045, .06, -.01), lerp(HIP, KNEE, .5) + V(.040, 0, .005), KNEE + V(.028, .04, .0)], [.014, .012, .010], .02)
line([HIP + V(0, -.02, -.05), lerp(HIP, KNEE, .5) + V(0, 0, -.030), KNEE + V(.022, .0, -.032)], [.020, .020, .008], .025); cone(lerp(HIP, KNEE, .6) + V(0, 0, -.030), KNEE + V(-.022, 0, -.030), .016, .007, .02)
ball(KNEE + V(0, .008, .034), (.024, .030, .018), .016); ball(KNEE + V(.024, -.01, 0), .024, .02); ball(KNEE + V(-.024, -.01, 0), .024, .02)
limb(KNEE, ANKLE, [(0, .036), (.12, .038), (.28, .042), (.5, .032), (.75, .023), (.93, .022), (1, .026)], .03, V(0, 0, -.012))
line([KNEE + V(0, -.06, .034), lerp(KNEE, ANKLE, .5) + V(0, 0, .022), ANKLE + V(0, .04, .024)], [.011, .010, .008], .012)   # shin
cone(lerp(KNEE, ANKLE, .55) + V(0, 0, -.036), ANKLE + V(0, .0, -.040), .010, .0085, .012); ball(ANKLE + V(.026, .0, .0), .014, .012); ball(ANKLE + V(-.026, .012, .004), .015, .012)
line([ANKLE + V(0, -.052, -.050), ANKLE + V(0, -.02, .0), lerp(ANKLE, BALL, .55) + V(0, .006, 0), BALL + V(0, .0, 0)], [.028, .032, .027, .020], .03)
for i in range(5):
    q = (i - 1.6) * .0205; L = [.150, .140, .124, .106, .086][i]; r = [.0165, .0125, .0118, .011, .0105][i]; a = BALL + V(q, .0, -.004 - .010 * abs(i - 1)); b = a + V(q * .38, .006, L * .45); c = a + V(q * .62, -.013, L)
    line([lerp(ANKLE, a, .35), a], [.016, r * 1.1], .014); line([a, b, c], [r, r * .92, r * .55], .008); ball(b + V(0, .003, 0), r * 1.02, .006); cone(c - V(0, 0, .010), c + V(0, -.004, .030), r * .5, .0015, .005)
line([ANKLE + V(0, .0, .02), lerp(ANKLE, BALL, .6) + V(0, .024, 0), BALL + V(0, .014, .02)], [.007, .006, .005], .008)

# ---------------------------------------------------------------- the field


def dist(kind, data, P):
    if kind == 'ball':
        c, r, _ = data; q = P - c; k0 = np.sqrt(((q / r) ** 2).sum(-1)); k1 = np.sqrt(((q / (r * r)) ** 2).sum(-1)) + 1e-9; return k0 * (k0 - 1) / k1
    if kind == 'line':
        p, r = data; d = np.full(P.shape[:-1], 9.)
        for i in range(len(p) - 1): d = np.minimum(d, dist('cone', (p[i], p[i + 1], r[i], r[i + 1], None), P))
        return d
    if kind == 'trunk':
        y = P[..., 1]; w, d, z, e = (CubicSpline(data[:, 0], data[:, c])(np.clip(y, data[0, 0], data[-1, 0])) for c in (1, 2, 3, 4)); u, v = np.abs(P[..., 0]) / w, np.abs(P[..., 2] - z) / d
        side = ((u ** e + v ** e) ** (1 / e) - 1) * np.minimum(w, d); return np.maximum(side, np.maximum(data[0, 0] - y, y - data[-1, 0]))
    a, b, ra, rb, _ = data; ab = b - a; L2 = ab @ ab + 1e-12; t = np.clip(((P - a) @ ab) / L2, 0, 1); q = P - a - t[..., None] * ab
    return np.sqrt((q * q).sum(-1)) - (ra + (rb - ra) * t)


def field(h=.004, lo=V(-.012, -.02, -.24), hi=V(1.80, 3.58, .40)):
    n = np.ceil((hi - lo) / h).astype(int); n += (8 - n % 8) % 8; F = np.full(n, .05, np.float32); B = 24; pad = .055
    boxes = np.array([np.r_[b[0], b[1]] for _, _, b, _, _ in PRIMS])
    for i in range(0, n[0], B):
        for j in range(0, n[1], B):
            for l in range(0, n[2], B):
                a = lo + np.array([i, j, l]) * h; b = a + B * h
                hit = np.nonzero(((boxes[:, :3] - pad < b) & (boxes[:, 3:] + pad > a)).all(1))[0]
                if not len(hit): continue
                s = [slice(v, min(v + B, m)) for v, m in zip((i, j, l), n)]; g = np.stack(np.meshgrid(*[lo[d] + np.arange(s[d].start, s[d].stop) * h for d in range(3)], indexing='ij'), -1)
                g[..., 0] = np.abs(g[..., 0]); d = np.full(g.shape[:3], .06)
                for m in hit:
                    kind, data, _, k, _ = PRIMS[m]; e = dist(kind, data, g); q = np.clip(.5 + .5 * (d - e) / k, 0, 1); d = d + (e - d) * q - k * q * (1 - q)
                F[s[0], s[1], s[2]] = d
    return F, lo, h


def solid(h=.004):
    """Both halves of it, as one closed skin: points, normals (outwards) and triangles."""
    F, lo, h = field(h); k = int(round(-lo[0] / h)); full = np.concatenate([F[:k:-1], F[k:]], 0)   # index k is x = 0
    v, f, n, _ = marching_cubes(full, 0, spacing=(h, h, h)); v += V(-(len(F) - 1 - k) * h, lo[1], lo[2]); return v, f


if __name__ == '__main__':
    import time; t = time.time(); v, f = solid(); np.savez('/tmp/sol/solid.npz', v=v, f=f); print(v.shape, f.shape, v.min(0), v.max(0), round(time.time() - t, 1))
