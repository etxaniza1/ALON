"""Three heads, each with what the other two were never given. Metres, round the middle of each: x to its left, y up, z forward.
`make(which)` gives its skin, fine; what else there is of it (eyes, teeth, thread) comes from `extras`."""
import numpy as np
from scipy import ndimage as nd
from scipy.interpolate import CubicSpline
from skimage.measure import marching_cubes

V = lambda *a: np.array(a, float)
LO, HI = V(-.37, -.40, -.29), V(.37, .30, .33)


def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(P, c, r): q = [P[i] - c[i] for i in range(3)]; k0 = np.sqrt(sum((q[i] / r[i]) ** 2 for i in range(3))); k1 = np.sqrt(sum((q[i] / r[i] ** 2) ** 2 for i in range(3))) + 1e-6; return k0 * (k0 - 1) / k1
def cap(P, a, b, ra, rb):
    a, b = V(*a), V(*b); d = b - a; t = np.clip(sum((P[i] - a[i]) * d[i] for i in range(3)) / (d @ d + 1e-12), 0, 1); return np.sqrt(sum((P[i] - a[i] - t * d[i]) ** 2 for i in range(3))) - (ra + (rb - ra) * t)
def rod(P, pts, rs): return np.minimum.reduce([cap(P, pts[i], pts[i + 1], rs[i], rs[i + 1]) for i in range(len(pts) - 1)])
def flat(x, y, pts):
    """How far, seen from in front, from a line."""
    out = np.full(np.broadcast(x, y).shape, 9., np.float32)
    for a, b in zip(pts[:-1], pts[1:]): d = V(*b) - V(*a); t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d @ d), 0, 1); out = np.minimum(out, np.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1]))
    return out
def groove(s, d, w, deep, k=.004): return smax(s, -np.maximum(d - w, -s - deep), k)
def bend(pts, n=14): p = np.array(pts, float); t = np.linspace(0, 1, len(p)); return CubicSpline(t, p)(np.linspace(0, 1, n))


def rough(P, seed, scale):
    g = np.random.default_rng(seed).standard_normal((32, 32, 32)).astype(np.float32); return nd.map_coordinates(g, np.stack([(p * scale + seed * 3.7) % 32 for p in P]), order=1, mode='grid-wrap')


SEEN = {'ojo': (.083, .004, .140), 'r': .060}
grin = lambda x: -.108 + .088 * (x / .145) ** 2          # the line its teeth meet on
gape = lambda x: .043 * np.clip(1 - (x / .150) ** 2, 0, 1) ** .55
STITCH = {  # what is sewn shut, seen from in front
    'I': bend([(.030, -.004), (.062, .006), (.098, .000), (.128, -.018)]), 'D': bend([(-.030, -.008), (-.060, .004), (-.097, .002), (-.126, -.014)]),
    'boca': bend([(-.092, -.150), (-.060, -.124), (-.015, -.112), (.030, -.115), (.068, -.130), (.090, -.152)]),
}


def ear(P, m, big=1.):
    """An ear, on the side `m`, held away from the head."""
    c = V(.205 * m, -.012, -.020); a = np.radians(38); out, back = V(np.sin(a) * m * 1.25, .10, -np.cos(a)), None
    out = out / np.linalg.norm(out); up = V(-.10 * m, 1, -.10); up = up - out * (up @ out); up /= np.linalg.norm(up); n = -np.cross(up, out) * m
    q = [(P[i] - c[i]) / big for i in range(3)]; u, v, w = (sum(q[i] * e[i] for i in range(3)) for e in (out, up, n)); w = w + 1.3 * (u - .02) ** 2
    rim = bend([(.006, .020), (.012, .070), (.045, .112), (.088, .104), (.108, .058), (.098, .000), (.074, -.050), (.050, -.088), (.024, -.100), (.006, -.074)], 26); fold = bend([(.030, .070), (.066, .066), (.074, .024), (.056, -.026), (.030, -.052)], 14)
    body = flat(u, v, rim); from matplotlib.path import Path
    inside = Path(rim).contains_points(np.stack([u.ravel(), v.ravel()], 1)).reshape(u.shape); lid = np.where(inside, -body, body)
    s = np.maximum(lid, np.abs(w + .006) - .0055); s = smin(s, np.hypot(body, w) - .0105, .006); s = smin(s, np.hypot(flat(u, v, fold), w - .002) - .0075, .010)
    s = smin(s, np.sqrt((u - .034) ** 2 + ((v + .088) * .8) ** 2 + (w * 1.5) ** 2) - .020, .014); s = smin(s, cap([u, v, w], (.006, -.018, .004), (.018, -.028, .012), .012, .008), .010)
    return s * big


def field(which, P):
    x, y, z = P; ax = np.abs(x)
    s = smin(ell(P, (0, .035, -.020), (.205, .222, .212)), ell(P, (0, -.105, .040), (.142, .150, .150)), .09)
    Q = [ax, y, z]; s = smin(s, ell(Q, (.112, -.050, .100), (.055, .045, .062)), .05)     # cheekbones
    s = smin(s, ell(Q, (.150, .035, .085), (.05, .07, .07)), .05); s = smax(s, -ell(Q, (.215, -.105, .055), (.065, .085, .10)), .06)       # hollow under them
    if which == 've':
        c, r = SEEN['ojo'], SEEN['r']
        s = smax(s, -ell(Q, (c[0], c[1], .235), (.085, .075, .055)), .045)
        s = smin(s, ell(Q, c, (r + .010,) * 3), .022)
        hole = np.sqrt(((ax - c[0]) / .0535) ** 2 + ((y - c[1] - .002) / .0465) ** 2) * .05 - .05; s = smax(s, -np.maximum(np.maximum(hole, .10 - z), ell(Q, c, (r + .017,) * 3)), .006)
        for k, w in ((.066, .0022), (.077, .0018), (.089, .0014)): s = groove(s, np.abs(np.hypot((ax - c[0]) * .94, (y - c[1]) * (1.04 if k < .07 else 1.0)) - k) + .02 * (y > c[1] + .05), w, .004)
        s = smin(s, rod(P, [(0, .030, .188), (0, -.020, .208), (0, -.058, .222)], [.013, .013, .017]), .025); s = smin(s, ell(Q, (.017, -.062, .204), (.012, .010, .014)), .010); s = smax(s, -ell(Q, (.010, -.074, .214), (.006, .006, .010)), .004)
        s = smin(s, ell(P, (0, -.150, .120), (.075, .060, .070)), .05)      # where there would have been a mouth
        for i in range(4): s = groove(s, flat(x, y, bend([(-.10, .118 + .022 * i), (-.03, .128 + .022 * i), (.04, .124 + .022 * i), (.105, .114 + .022 * i)])), .0012, .0035)
    if which == 'oye':
        s = smax(s, -ell(Q, (.080, .012, .245), (.075, .050, .065)), .04); s = smin(s, ell(Q, (.079, -.002, .148), (.048, .036, .042)), .02)
        s = smin(s, rod(Q, [(.022, .078, .190), (.070, .062, .186), (.130, .026, .150)], [.012, .016, .010]), .03)     # brows that have given up
        s = smin(s, rod(P, [(0, .045, .186), (.004, -.010, .212), (.002, -.062, .236)], [.014, .015, .021]), .024); s = smin(s, ell(Q, (.021, -.066, .208), (.015, .012, .017)), .010); s = smax(s, -ell(Q, (.012, -.080, .222), (.007, .007, .011)), .004)
        s = smin(s, ell(P, (0, -.185, .125), (.060, .045, .055)), .04)
        for k in 'ID': s = groove(s, flat(x, y, STITCH[k]), .0028, .012)
        d = flat(x, y, STITCH['boca']); s = s - .008 * np.exp(-((d - .013) / .010) ** 2) * (z > .05); s = groove(s, d, .0032, .014)
        for m in (1, -1): s = groove(s, flat(x, y, bend([(.036 * m, -.075), (.075 * m, -.100), (.105 * m, -.150)])), .0016, .006, .008); s = groove(s, flat(x, y, bend([(.055 * m, -.040), (.085 * m, -.048), (.120 * m, -.044)])), .0014, .005, .006); s = smin(s, ear(P, m, 1.22 if m > 0 else 1.12), .012)
    if which == 'habla':
        s = smax(s, -ell(Q, (.078, .030, .262), (.080, .048, .070)), .06)       # nothing there, not even a lid
        s = smin(s, ell(Q, (.120, -.010, .125), (.050, .042, .048)), .035)
        s = smin(s, rod(P, [(0, .040, .186), (0, .000, .204), (0, -.028, .214)], [.016, .017, .020]), .03); s = smin(s, ell(Q, (.022, -.030, .200), (.015, .012, .015)), .012); s = smax(s, -ell(Q, (.012, -.040, .214), (.007, .006, .010)), .004)
        s = smin(s, ell(P, (0, -.205, .115), (.070, .045, .060)), .045)
        up = np.clip((y - grin(x)), -.2, .2); e = (np.abs(up) - gape(x)) * .85; e = np.maximum(e, ax - .148); front = z > .02
        s = s - .0085 * np.exp(-((e - .008) / .0085) ** 2) * front; s = smax(s, -np.maximum(np.where(front, e, .2), -s - .15), .005)
        for i, k in enumerate((.158, .176, .196)): s = groove(s, flat(ax, y, bend([(k - .030, .055 - .010 * i), (k - .002, .012), (k - .002, -.040), (k - .022, -.105 - .012 * i)])), .0018, .006, .007)
        for i in range(3): s = groove(s, flat(x, y, bend([(-.09, .108 + .024 * i), (-.03, .098 + .026 * i), (.03, .100 + .026 * i), (.09, .110 + .024 * i)])), .0013, .004)
        for m in (1, -1): s = smin(s, ear(P, m, .72), .010)
    return smin(s, cap(P, (0, -.262, -.050), (0, -.10, -.040), .062, .070), .035)


def grid(h):
    n = np.ceil((HI - LO) / h).astype(int); return [a.astype(np.float32) for a in np.meshgrid(*[LO[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij')]


def cracks(X, seed, n=46):
    """How near each point is to where it has cracked: 0 on it."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed); c = r.normal(size=(n, 3)); c = c / np.linalg.norm(c, axis=1)[:, None] * .2; w = X + .020 * np.stack([rough(X.T, seed + i, 30) for i in range(3)], 1); d, _ = cKDTree(c).query(w, 2); return d[:, 1] - d[:, 0]


def make(which, h=.0028):
    P = grid(h); s = field(which, P); X, F, N, _ = marching_cubes(s, 0, spacing=(h,) * 3); X = X + LO
    q = {'ve': 21, 'oye': 34, 'habla': 55}[which]; keep = rough(X.T, q + 7, 7); c = cracks(X, q); mark = np.exp(-(c / .0032) ** 2) * np.clip(keep * 1.4 + .35, 0, 1)
    N = -N if (N * X).sum(1).mean() < 0 else N; X = X + N * (.0011 * rough(X.T, q + 1, 55) + .0022 * rough(X.T, q + 2, 17) + .0005 * rough(X.T, q + 3, 170) - .0030 * mark)[:, None]
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); n = np.bincount(E.ravel(), minlength=len(X))[:, None]
    for k in (.5, -.3): S = np.zeros_like(X); np.add.at(S, E[:, 0], X[E[:, 1]]); np.add.at(S, E[:, 1], X[E[:, 0]]); X = X + k * (S / n - X)
    return X, F, N, mark


def front(which, pts):
    """How far forward its skin is at points seen from in front."""
    z = np.linspace(.30, 0, 500, dtype=np.float32)[None, None]; out = []
    for x, y in pts: s = field(which, [np.full(z.shape, x, np.float32), np.full(z.shape, y, np.float32), z])[0, 0]; i = int(np.argmax(s < 0)); out.append(z[0, 0, i])
    return np.array(out)


def pipe(pts, r, sides=6, ends=True):
    """Thread: a thin round line."""
    p = np.array(pts, float); r = np.broadcast_to(r, len(p)); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; a = np.cross(d, V(.13, .97, .21)); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(d, a); t = np.arange(sides) * 2 * np.pi / sides
    X = (p[:, None] + r[:, None, None] * (np.cos(t)[None, :, None] * a[:, None] + np.sin(t)[None, :, None] * b[:, None])).reshape(-1, 3); F = []
    for i in range(len(p) - 1):
        for j in range(sides): k = (j + 1) % sides; q = i * sides; F += [(q + j, q + sides + j, q + k), (q + k, q + sides + j, q + sides + k)]
    return X, np.array(F)


def join(parts):
    X, F, n = [], [], 0
    for x, f in parts: X.append(x); F.append(f + n); n += len(x)
    return np.concatenate(X), np.concatenate(F)


def thread(which, seed=3):
    """What it has been sewn shut with."""
    r = np.random.default_rng(seed); out = []
    # round its neck, where it was put on
    for i in range(15): a = i / 15 * 2 * np.pi + r.normal() * .06; e = np.linspace(-1, 1, 7); w = .020 * r.uniform(.8, 1.2); b = a + .10 * e * r.uniform(.4, 1.6); rr = .0655 + .005 * (1 - e ** 6); out.append(pipe(np.c_[rr * np.sin(b), -.240 + e * w + .006 * np.sin(a * 2), -.050 + rr * np.cos(b)], .0025))
    if which != 'oye': return join(out)
    for k, l in STITCH.items():
        n = 9 if k == 'boca' else 5; s = np.linspace(.06, .94, n); q = CubicSpline(np.linspace(0, 1, len(l)), l)
        for t in s:
            c = q(t); d = q(t, 1); d /= np.linalg.norm(d); a = np.array([-d[1], d[0]]); lean = r.normal() * .28; a = a + d * lean; w = (.021 if k == 'boca' else .019) * r.uniform(.85, 1.2); e = np.linspace(-1, 1, 7); xy = c + np.outer(e * w, a); z = front(which, xy); z = np.maximum(z, np.interp(e, e[[0, -1]], z[[0, -1]])) + .0045 * (1 - e ** 6) - .004 * (np.abs(e) > .99); out.append(pipe(np.c_[xy, z], .0024))
    # and an end of it, left hanging
    c = STITCH['boca'][-1]; z = front(which, [c])[0]; y = np.linspace(0, .11, 9); out.append(pipe(np.c_[c[0] + .012 * np.sin(y * 40), c[1] - y, z + .006 + .10 * y * (y < .05) + .004], .0018, 5)); return join(out)


def tooth(c, w, h, d, yaw, tilt, down, r):
    """Long, worn, and a person's."""
    u = np.linspace(0, 2 * np.pi, 13)[:-1]; v = np.array([0, .10, .35, .7, .92, 1.]); X = []
    for i, q in enumerate(v): k = [.62, .70, .86, 1.0, .93, .62][i]; t = [.75, .9, 1, .8, .5, .22][i]; e = .62; X.append(np.stack([np.sign(np.cos(u)) * np.abs(np.cos(u)) ** e * w * k, np.full(12, -q * h * down), np.sign(np.sin(u)) * np.abs(np.sin(u)) ** e * d * t], 1))
    X = np.concatenate(X); X[-12:, 1] += r.normal(size=12) * h * .02; a, b = yaw, tilt; X = X @ np.array([[np.cos(b), np.sin(b), 0], [-np.sin(b), np.cos(b), 0], [0, 0, 1]]) @ np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]]); F = []
    for i in range(5):
        for j in range(12): k = (j + 1) % 12; q = i * 12; F += [(q + j, q + 12 + j, q + k), (q + k, q + 12 + j, q + 12 + k)]
    F += [(60, 60 + j + 1, 60 + j) for j in range(1, 11)]; F = np.array(F)
    if down > 0: F = F[:, ::-1]
    return X + c, F


def teeth(seed=9):
    """Upper and lower, and what they stand in."""
    r = np.random.default_rng(seed); out = {}
    arch = lambda x: .172 - 5.2 * x ** 2 - 60 * x ** 4
    for name, down in (('arriba', 1), ('abajo', -1)):
        parts, gum, n = [], [], 13; xs = np.linspace(-.118, .118, n) + (0 if down > 0 else .006)
        for i, x in enumerate(xs):
            if name == 'abajo' and i == 9: continue
            w = (xs[1] - xs[0]) * .50 * r.uniform(.94, 1.03) * np.sqrt(1 + (10.4 * x) ** 2) ** .5; h = (gape(x) + .016) * r.uniform(.96, 1.05); yaw = np.arctan(10.4 * x + 240 * x ** 3) * .8; parts.append(tooth(V(x, grin(x) + down * (gape(x) + .014), arch(x)), w, h, .0115, yaw, r.normal() * .05, down, r))
        x = np.linspace(-.136, .136, 22); gum = pipe(np.c_[x, grin(x) + down * (gape(x) + .014), arch(x) - .006], .0145, 8); out[name] = (join(parts), gum)
    return out


def eye(r=.0585, n=12):
    """Points, triangles, and where on its picture: seen from in front."""
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 2 * n + 1), np.linspace(0, 1.75, n)); X = np.stack([np.sin(v) * np.cos(u), np.sin(v) * np.sin(u), np.cos(v)], -1).reshape(-1, 3); uv = np.stack([.5 + .5 * v / 1.75 * np.cos(u), .5 + .5 * v / 1.75 * np.sin(u)], -1).reshape(-1, 2); F = []; m = 2 * n + 1
    for i in range(n - 1):
        for j in range(m - 1): q = i * m + j; F += [(q, q + m, q + 1), (q + 1, q + m, q + m + 1)]
    return X * r, np.array(F), uv
