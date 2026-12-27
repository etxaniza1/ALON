"""The body all three have, worn for years: a tailcoat, trousers, shoes. The bones are those of the one in the wood, so it can move as it does."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sun'))
import numpy as np
import shape as s
from shape import V, unit, lerp

NECK = V(0, 2.93, -.012)     # where a head goes on
_old = list(s.PRIMS); s.PRIMS[:] = []; KIND = []; _kind = 'piel'


def of(kind):
    global _kind; _flush(); _kind = kind


def _flush(): KIND.extend([_kind] * (len(s.PRIMS) - len(KIND)))


line, cone, ball, limb, trunk = s.line, s.cone, s.ball, s.limb, s.trunk
SH, EL, WR, HI, KN, AN, BA = s.SHOULDER, s.ELBOW, s.WRIST, s.HIP, s.KNEE, s.ANKLE, s.BALL
arm, across, KNUCKLE, FINGERS = s.arm, s.across, s.KNUCKLE, s.FINGERS

# ---------------------------------------------------------------- skin: a neck, and from halfway down the forearms
line([V(0, 2.44, -.052), V(0, 2.61, -.050), V(0, 2.75, -.045), V(0, 2.90, -.045), V(0, 2.95, -.048)], [.070, .054, .050, .046, .034], .04)
for a, b in (((.026, 2.42, .040), (.040, 2.88, -.020)), ((.012, 2.44, .012), (.016, 2.87, -.004))): line([V(*a), lerp(V(*a), V(*b), .4) + V(-.004, 0, -.012), V(*b)], [.012, .013, .013], .012)
line([V(.115, 2.45, -.045), V(.052, 2.60, -.062), V(.044, 2.76, -.070), V(.034, 2.90, -.062)], [.016, .015, .014, .016], .022)
ball((0, 2.665, .006), (.013, .022, .014), .012)
for i in range(8): ball((0, 2.49 + i * .056, np.interp(2.49 + i * .056, [2.47, 2.61, 2.75, 2.93], [-.112, -.102, -.094, -.088])), (.013, .017, .016), .016)
limb(EL, WR, [(.4, .031), (.55, .028), (.7, .024), (.88, .021), (1, .023)], .03, V(0, 0, -.010))
for k, z in ((1, .010), (1, -.010), (-1, .0)): line([lerp(EL, WR, .4) + across * k * .024 + V(0, 0, z), lerp(EL, WR, .7) + across * k * .019 + V(0, 0, z), WR + across * k * .016 + V(0, 0, z)], [.008, .007, .006], .010)
ball(WR + V(0, 0, -.021) - arm * .012 + across * .008, .013, .014); ball(WR + V(0, 0, .021), .012, .014)
for n, p in FINGERS.items():
    if n != 'Pulgar':
        z = p[0][2] - KNUCKLE[2]; line([WR + V(0, 0, z * .45), lerp(WR, p[0], .55), p[0]], [.017, .0165, .0155], .016); line([WR + V(0, 0, z * .4) + across * .013, lerp(WR, p[0], .6) + across * .015, p[0] + across * .010], [.004, .0045, .006], .006)
    thick = 1.12 if n == 'Pulgar' else .86 if n == 'Menique' else 1
    if n == 'Pulgar': line([WR + V(0, 0, .016), p[0], p[1]], [.018, .020, .0155], .018)
    for j in range(3):
        a, b = p[j], p[j + 1]; ra, rb = [.0142, .0125, .0108][j] * thick, [.0125, .0108, .0042][j] * thick; line([a, lerp(a, b, .5), b], [ra * 1.06, ra * .80, rb * (1.10 if j < 2 else 1)], .008); ball(a + across * ra * .35, ra * .95, .007)
    d = unit(p[3] - p[2]); cone(p[3] - d * .030 + across * .004, p[3] + d * .030 - across * .006, .0062 * thick, .0012, .005)

# ---------------------------------------------------------------- what is under the coat
of('camisa')
trunk([(2.10, .126, .080, -.006, 2.3), (2.26, .150, .098, -.010, 2.4), (2.40, .128, .084, -.016, 2.3), (2.455, .080, .060, -.030, 2)], .02)
for x, y in ((.022, 2.34), (.024, 2.28), (.023, 2.22), (.045, 2.32), (.046, 2.24)): cone(V(x, y + .03, .076), V(x + .003, y - .03, .083), .007, .007, .008)
line([V(0, 2.475, -.045), V(0, 2.535, -.040)], [.066, .064], .008); ball((.034, 2.492, .040), (.030, .026, .008), .008); cone(V(.030, 2.500, .044), V(.064, 2.462, .056), .010, .003, .012)
of('corbata')
line([V(0, 2.500, .044), V(0, 2.470, .064), V(.002, 2.38, .088), V(.004, 2.24, .102), V(.004, 2.15, .100)], [.017, .015, .017, .023, .024], .006)
of('chaleco')
trunk([(1.70, .118, .070, -.004, 2.2), (1.80, .118, .072, .000, 2.2), (1.92, .108, .070, .002, 2.2), (2.10, .136, .092, -.006, 2.3), (2.16, .140, .094, -.008, 2.3)], .012)
for i in range(5): ball((.018, 1.79 + i * .066, [.077, .077, .080, .086, .092][i]), (.0085, .0085, .006), .002)
of('pantalon')
trunk([(1.58, .100, .070, -.004, 2.2), (1.66, .120, .078, -.006, 2.2), (1.76, .112, .070, -.002, 2.2)], .03)
limb(HI, KN, [(-.04, .080), (.05, .084), (.2, .080), (.45, .066), (.75, .056), (1, .054)], .04, V(0, 0, .012))
limb(KN, AN, [(0, .054), (.15, .055), (.4, .053), (.7, .049), (.88, .051), (.97, .056)], .03, V(0, 0, -.010))
of('zapato')
line([AN + V(0, .03, -.022), AN + V(0, -.030, -.030)], [.040, .044], .02); line([AN + V(0, -.050, -.045), lerp(AN, BA, .5) + V(0, -.004, 0), BA + V(0, .006, -.01), BA + V(.006, .002, .085), BA + V(.008, -.002, .135)], [.040, .044, .048, .043, .030], .02)
cone(AN + V(0, -.078, -.050), AN + V(0, -.086, -.050), .036, .036, .006)
for i in range(4): t = i / 3; line([lerp(AN + V(-.022, .000, .030), BA + V(-.022, .044, -.06), t), lerp(AN + V(.022, .006, .030), BA + V(.022, .046, -.05), t)], [.0035, .0035], .002)

# ---------------------------------------------------------------- the coat, open in front
of('abrigo')
COAT = [(1.640, .172, .108, -.026, 2.3), (1.74, .160, .104, -.024, 2.3), (1.86, .136, .094, -.020, 2.3), (1.98, .136, .096, -.022, 2.3), (2.12, .162, .114, -.026, 2.4), (2.26, .188, .126, -.030, 2.5), (2.38, .190, .116, -.034, 2.5), (2.445, .150, .092, -.042, 2.3), (2.485, .092, .070, -.050, 2)]
trunk(COAT, .02)
ball(SH + V(-.012, .016, 0), (.088, .062, .082), .03); cone(V(.10, 2.440, -.045), SH + V(.012, .034, -.002), .055, .052, .03)
limb(SH, EL, [(0, .074), (.12, .078), (.35, .066), (.65, .058), (.9, .060), (1, .058)], .03, V(0, 0, .010))
limb(EL, WR, [(0, .056), (.12, .057), (.3, .054), (.5, .056), (.62, .063)], .03, V(0, 0, -.008))
line([V(.050, 2.500, .020), V(.068, 2.500, -.050), V(.045, 2.515, -.115), V(0, 2.520, -.128)], [.018, .021, .021, .021], .012)      # its collar
line([V(.052, 2.490, .028), V(.104, 2.40, .066), V(.106, 2.27, .090), V(.062, 2.06, .088)], [.012, .020, .020, .007], .012)       # and its lapels
for i in range(2): ball((.086, 1.99 - i * .10, .070 - .002 * i), (.012, .012, .009), .003)
_flush()
s.PRIMS.reverse(); KIND.reverse()   # the largest first does not matter; the coat must be cut before the rest is added


def opening(P):
    """Where the coat is not: a long V from the neck to where its tails begin, and the hole of each sleeve."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; w = np.interp(y, [1.60, 1.88, 2.04, 2.26, 2.42, 2.50], [.135, .078, .046, .080, .078, .050]); front = np.maximum(x - w, .028 - z); d = front
    t = (P * [1, 1, 1] - WR); t = np.stack([x - WR[0], y - WR[1], z - WR[2]], -1) @ arm; ax = np.stack([x - EL[0], y - EL[1], z - EL[2]], -1); r = np.linalg.norm(ax - (ax @ arm)[..., None] * arm, axis=-1); L = np.linalg.norm(WR - EL); u = (ax @ arm) / L
    a = np.arctan2(ax[..., 2], ax @ across); torn = .55 + .035 * np.sin(a * 5) + .02 * np.sin(a * 11 + 1); return np.minimum(d, np.maximum(r - .049, (torn - .11 - u) * L) * 1.), (torn - u) * L * -1


def field(h, whole=False):
    lo, hi = V(-.012, -.02, -.24), V(1.80, 3.06, .40); n = np.ceil((hi - lo) / h).astype(int); n += (8 - n % 8) % 8; F = np.full(n, .05, np.float32); T = np.zeros(n, np.uint8); B = 24; pad = .055; boxes = np.array([np.r_[b[0], b[1]] for _, _, b, _, _ in s.PRIMS]); names = ['piel', 'camisa', 'corbata', 'chaleco', 'pantalon', 'zapato', 'abrigo']; kind = np.array([names.index(k) for k in KIND])
    for i in range(0, n[0], B):
        for j in range(0, n[1], B):
            for l in range(0, n[2], B):
                a = lo + np.array([i, j, l]) * h; b = a + B * h; hit = np.nonzero(((boxes[:, :3] - pad < b) & (boxes[:, 3:] + pad > a)).all(1))[0]
                if not len(hit): continue
                sl = [slice(v, min(v + B, m)) for v, m in zip((i, j, l), n)]; g = np.stack(np.meshgrid(*[lo[d] + np.arange(sl[d].start, sl[d].stop) * h for d in range(3)], indexing='ij'), -1); g[..., 0] = np.abs(g[..., 0]); best = np.full(g.shape[:3], .06); which = np.zeros(g.shape[:3], np.uint8); cut = None
                for k in np.unique(kind[hit]):
                    d = np.full(g.shape[:3], .06)
                    for m in hit[kind[hit] == k]: q_, data, _, kk, _ = s.PRIMS[m]; e = s.dist(q_, data, g); q = np.clip(.5 + .5 * (d - e) / kk, 0, 1); d = d + (e - d) * q - kk * q * (1 - q)
                    if names[k] == 'abrigo' and not whole: o, end = opening(g); d = np.maximum(d, -o); far = (g[..., 0] > .55) & (g[..., 1] < 2.1); d = np.where(far, np.maximum(d, end), d); d = np.where(g[..., 0] < .4, np.maximum(d, 1.655 - g[..., 1]), d)
                    if names[k] == 'zapato': d = np.maximum(d, .004 - g[..., 1])
                    c = d < best; best = np.where(c, d, best); which = np.where(c, k, which)
                F[sl[0], sl[1], sl[2]] = best; T[sl[0], sl[1], sl[2]] = which
    return F, T, lo, h, names


HEADS = {'ve': (V(.015, 3.20, -.020), V(0, 0, -5)), 'oye': (V(.335, 2.960, -.005), V(4, 14, -20)), 'habla': (V(-.330, 2.800, .035), V(8, -12, 24))}   # the three of them on one neck: where the foot of each goes, and how it leans (nods, turns, tilts)
BASE = V(0, -.235, -.048)      # the foot of a head, from its middle


def _up(r): a, b, c = np.radians(r); return V(-np.sin(c) * np.cos(b) + np.sin(a) * np.cos(c) * np.sin(b), np.cos(a) * np.cos(c), np.sin(c) * np.sin(b) + np.sin(a) * np.cos(b) * np.cos(c))


def branches(h=.004):
    """One neck, and then three."""
    keep = s.PRIMS[:]; s.PRIMS[:] = []
    for k, (p, r) in HEADS.items():
        x = p[0]; up = unit(p - V(x * .35, p[1] - .30, -.05)) * .35 + _up(r) * .65; q = p + V(0, 0, -.004); l = [V(x * .04, 2.58, -.050), V(x * .12, 2.72, -.050), lerp(V(x * .12, 2.72, -.050), q - up * .13, .55) + V(x * .06, -.018, .006), q - up * .10, q - up * .03, q + up * .05]; line(l, [.052, .058, .055, .054, .056, .050], .035)
        for k_, w in ((-1, .8), (1, 1.)): line([l[0] + V(.020 * k_, .03, .044), l[2] + V(.018 * k_, 0, .046), l[4] + V(.026 * k_, 0, .044)], [.010 * w, .013 * w, .011 * w], .014)
    from skimage.measure import marching_cubes
    lo, hi = V(-.5, 2.5, -.2), V(.5, 3.32, .16); n = np.ceil((hi - lo) / h).astype(int); P = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1); d = np.full(P.shape[:3], .06)
    for q_, data, _, kk, _ in s.PRIMS: e = s.dist(q_, data, P); q = np.clip(.5 + .5 * (d - e) / kk, 0, 1); d = d + (e - d) * q - kk * q * (1 - q)
    s.PRIMS[:] = keep; v, f, _, _ = marching_cubes(d, 0, spacing=(h,) * 3); return v + lo, f


def solid(h=.004, whole=False):
    """`whole`: with nothing open, for the bones to be measured in."""
    from skimage.measure import marching_cubes
    F, T, lo, h, names = field(h, whole); k = int(round(-lo[0] / h)); full = np.concatenate([F[:k:-1], F[k:]], 0); T = np.concatenate([T[:k:-1], T[k:]], 0); v, f, _, _ = marching_cubes(full, 0, spacing=(h,) * 3); i = np.clip(np.round(v / h).astype(int), 0, np.array(T.shape) - 1); t = T[i[:, 0], i[:, 1], i[:, 2]]; v += V(-(len(F) - 1 - k) * h, lo[1], lo[2]); return v, f, t, names


# ---------------------------------------------------------------- what is left of its tails, in strips
def tails(seed=5):
    """[(points, triangles, uv, how far down each point is, which chain)]"""
    r = np.random.default_rng(seed); out = []
    ring = lambda a, y: V(.176 * np.sin(a), y, -.026 - .110 * np.cos(a))
    # from behind round to each side; nothing in front
    edges = np.array([-2.25, -1.72, -1.22, -.72, -.30, .02, .40, .86, 1.30, 1.78, 2.25]); long = np.array([.62, .92, 1.02, .86, 1.12, 1.05, .90, 1.10, .82, .66])
    for i in range(10):
        a0, a1 = edges[i] - .10, edges[i + 1] + .10; nu, nv = 9, 26; L = long[i] * 1.0; X, uv, dn = [], [], []; w = r.normal(size=8); bite = np.cumsum(r.normal(size=nu)) * .05
        for v in range(nv):
            t = v / (nv - 1)
            for u in range(nu):
                q = u / (nu - 1); narrow = 1 - .55 * t ** 1.6 - .06 * np.sin(t * 17 + w[0] * 3) * t; a = (a0 + a1) / 2 + (a1 - a0) * (q - .5) * narrow + .06 * w[1] * t; far = t * L * (1 + .16 * bite[u] - .22 * abs(q - .5) ** 1.5 * 2 * (1 if u % 2 else .6)); flare = .055 * t + .020 * np.sin(q * 9 + w[2] * 2 + t * 2) * t + .030 * w[3] * t * t; p = ring(a, 1.70 - far); n = unit(V(np.sin(a), 0, -np.cos(a))); p = p + n * (flare + .004 * (i % 2)); X.append(p); uv.append((.5 * i + q * .45, t * 1.5)); dn.append(t)
        F = []
        for v in range(nv - 1):
            for u in range(nu - 1):
                if (v > 12 and r.random() < .05): continue
                k = v * nu + u; F += [(k, k + nu, k + 1), (k + 1, k + nu, k + nu + 1)]
        c = (a0 + a1) / 2; out.append((np.array(X), np.array(F), np.array(uv), np.array(dn), 'Faldon_' + ('I' if c > .75 else 'D' if c < -.75 else 'A')))
    return out


BONES = dict(s.BONES)
for n in ('Mandibula',): BONES.pop(n)
for k, a in (('I', 1.45), ('D', -1.45), ('A', 0.)):
    p = V(.176 * np.sin(a), 1.70, -.026 - .11 * np.cos(a)); q = p + V(.03 * np.sin(a), -.5, -.03 * np.cos(a)); BONES[f'Faldon_{k}1'] = ('Cadera', p, q); BONES[f'Faldon_{k}2'] = (f'Faldon_{k}1', q, q + V(0, -.5, 0))
_t = V(0, 3.13, 0); BONES['Cabeza'] = ('Cuello3', NECK, NECK + V(0, .2, 0))
for k, (p, r) in HEADS.items(): BONES['Cabeza_' + k] = ('Cabeza', p, p + V(0, .3, 0))
