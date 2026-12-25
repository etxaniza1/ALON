"""Its face: the painting, given relief, cut along the teeth so that it can open, and its crown, ray by ray."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage import measure
from shape import V, HEAD, DISC, lerp

C, R = np.array([1024., 997.]), 664.   # the disc in the painting, in pixels
S = DISC / R
DOME = .150
crop = lambda *p: np.array([(560 + x / 1.5, 1000 + y / 1.5) for x, y in p])
CUT = crop((130, 455), (200, 492), (305, 535), (380, 553), (440, 553), (510, 552), (580, 550), (665, 545), (750, 540), (850, 522), (935, 500), (1012, 470), (1085, 437), (1145, 403), (1200, 372), (1255, 330), (1300, 288), (1350, 230), (1400, 160), (1440, 92))
UP = crop((130, 455), (250, 490), (400, 487), (550, 462), (700, 435), (800, 428), (900, 395), (1050, 340), (1200, 275), (1300, 210), (1400, 125), (1440, 92))
LOW = crop((130, 455), (230, 520), (380, 570), (550, 597), (700, 597), (850, 580), (1000, 545), (1130, 490), (1230, 420), (1320, 320), (1400, 200), (1440, 92))
EYES = [(np.array([734., 846.]), np.array([68., 54.])), (np.array([1328., 788.]), np.array([70., 56.]))]


def alpha(img):
    a = np.asarray(img).astype(int); m = ~((a[..., 2] > a[..., 0] + 45) & (a[..., 2] > a[..., 1] + 45)); m = nd.binary_opening(m, iterations=2); l, n = nd.label(m)
    return nd.binary_erosion(nd.binary_fill_holes(l == np.argmax(np.bincount(l.ravel())[1:]) + 1), iterations=2)


def resample(p, step):
    p = np.asarray(p, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.linspace(0, s[-1], max(2, int(round(s[-1] / step)) + 1)); return np.stack([np.interp(t, s, p[:, i]) for i in (0, 1)], 1)


def signed(p, poly):
    """How far below (+) or above (-) the line of the mouth a point is, and how far along it."""
    x = np.clip(p[:, 0], poly[0, 0], poly[-1, 0]); return p[:, 1] - np.interp(x, poly[:, 0], poly[:, 1])


def relief(p, detail):
    """Forwards, in metres, for points of the painting inside the disc."""
    q = (p - C) / R; r2 = (q ** 2).sum(1); z = DOME * np.sqrt(np.clip(1 - .985 * r2, .015, 1)); mm = .001
    g = lambda c, a, b=None, t=0.: np.exp(-((((p[:, 0] - c[0]) * np.cos(t) + (p[:, 1] - c[1]) * np.sin(t)) / a) ** 2 + ((-(p[:, 0] - c[0]) * np.sin(t) + (p[:, 1] - c[1]) * np.cos(t)) / (b or a)) ** 2))
    for (c, rr), sgn in zip(EYES, (-1, 1)):
        z -= 34 * mm * g(c + [-sgn * 12, -8], 165, 120); z += 11 * mm * (g(c, rr[0] * 1.75, rr[1] * 1.75) - g(c, rr[0] * 1.15, rr[1] * 1.15))
        z += 24 * mm * g(c + [sgn * 10, -150], 210, 62, sgn * .12); z += 20 * mm * g(c + [sgn * 55, 215], 190, 115, -sgn * .25); z += 7 * mm * g(c + [sgn * 5, 95], 110, 26)
    z += 52 * mm * g((1054, 940), 62, 210) + 40 * mm * g((1062, 1062), 82, 72); z += 24 * mm * (g((968, 1094), 42, 46) + g((1162, 1078), 42, 46))
    z -= 26 * mm * (g((986, 1118), 24, 15) + g((1144, 1100), 24, 16)); z -= 9 * mm * g((1062, 1180), 30, 60)
    z += 20 * mm * g((1090, 1530), 210, 100); z -= 10 * mm * g((1080, 1420), 260, 36)
    inside = (p[:, 0] > CUT[0, 0]) & (p[:, 0] < CUT[-1, 0]); up, low, cut = signed(p, UP), signed(p, LOW), signed(p, CUT); gap = np.interp(p[:, 0], LOW[:, 0], LOW[:, 1]) - np.interp(p[:, 0], UP[:, 0], UP[:, 1])
    end = np.clip(gap / 60, 0, 1) * inside
    z += 15 * mm * end * np.exp(-((up + 24) / 26) ** 2) + 17 * mm * end * np.exp(-((low - 26) / 26) ** 2)
    hole = np.clip(np.minimum(up, -low) / 9 + .3, 0, 1) * inside; z -= 19 * mm * hole * np.clip(gap / 45, 0, 1)
    for c in (CUT[0], CUT[-1]): z -= 16 * mm * g(c, 46, 40); z += 13 * mm * g(c + np.sign(c - C) * [70, -22], 46, 80)
    if detail is not None:
        ix = np.clip(p.astype(int), 0, 2047); z += detail[ix[:, 1], ix[:, 0]] * np.clip((1 - np.sqrt(r2)) * 12, 0, 1)
    return z


def build(path):
    """Points, triangles, uv, weights by bone, and the rays: {name: (root, tip)}."""
    import bpy  # noqa: brings mathutils
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector
    img = Image.open(path).convert('RGB'); a = alpha(img); grey = np.asarray(img.convert('L')).astype(float) / 255
    d = nd.gaussian_filter(grey, 5) - nd.gaussian_filter(grey, 26); detail = .020 * np.clip(nd.gaussian_filter(d, 2), -.12, .12)
    yy, xx = np.mgrid[:2048, :2048]; r = np.hypot(xx - C[0], yy - C[1]); rays = []
    # They grow into one another at the root: told apart where they are free, and then each point goes to the nearest
    lab, n = np.zeros(a.shape, int), 0
    for k in (1.30, 1.24, 1.19, 1.15, 1.115, 1.085):
        l, m = nd.label(a & (r > R * k))
        for i in range(1, m + 1):
            q = l == i; had = np.unique(lab[q]); had = had[had > 0]
            if len(had) == 1: lab[q] = had[0]
            elif not len(had) and q.sum() > 500: n += 1; lab[q] = n
    size = np.bincount(lab.ravel())
    for i in range(1, n + 1):
        if size[i] < 700: continue
        m = lab == i; far = np.unravel_index(np.argmax(np.where(m, r, 0)), r.shape); rn = r[m].min(); near = m & (r < rn + 14); rays.append((i, np.array([xx[near].mean(), yy[near].mean()]), np.array([far[1], far[0]], float)))
    # what has to stay an edge: the outline, the cut, the rims of the eyes
    out = max(measure.find_contours(np.pad(nd.gaussian_filter(a.astype(float), 2.5), 1), .5), key=len)[:, ::-1] - 1; out = measure.approximate_polygon(out[:-1], 2.2)
    outline = np.concatenate([resample([out[i], out[(i + 1) % len(out)]], 34)[:-1] for i in range(len(out))])
    cut = resample(CUT, 17); pts, edges = [], []
    def ring(p, closed=True): o = len(pts); pts.extend(p); edges.extend([(o + i, o + (i + 1) % len(p)) for i in range(len(p) if closed else len(p) - 1)])
    ring(outline); ncut = len(pts); ring(cut, False); T = np.linspace(0, 2 * np.pi, 26, endpoint=False); rng = np.random.default_rng(5)
    for c, rr in EYES:
        for k in (1.45, 1.18, 1.0, .82): ring(c + rr * k * np.c_[np.cos(T), np.sin(T)])
        pts.extend(c + rr * .45 * np.c_[np.cos(T[::4]), np.sin(T[::4])]); pts.append(c)
    keep = np.array(pts)
    for step, region in ((17, lambda p: (np.abs(signed(p, CUT)) < 95) & (p[:, 0] > 570) & (p[:, 0] < 1600)), (20, lambda p: (np.abs(p[:, 0] - 1064) < 170) & (p[:, 1] > 800) & (p[:, 1] < 1190)), (24, lambda p: np.min([np.linalg.norm(p - c, axis=1) for c, _ in EYES], 0) < 210), (37, lambda p: np.ones(len(p), bool))):
        gx, gy = np.meshgrid(np.arange(20, 2040, step), np.arange(20, 2040, step * .87)); gx = gx + (np.arange(gx.shape[0]) % 2)[:, None] * step / 2; p = np.c_[gx.ravel(), gy.ravel()] + rng.uniform(-.12, .12, (gx.size, 2)) * step
        p = p[(p < 2047).all(1)]; p = p[a[p[:, 1].astype(int), p[:, 0].astype(int)] & region(p)]
        from scipy.spatial import cKDTree
        p = p[cKDTree(keep).query(p)[0] > step * .72]; keep = np.concatenate([keep, p])
    v2, _, f, orig, *_ = delaunay_2d_cdt([Vector(p) for p in keep], edges, [], 0, 1e-4); P = np.array([tuple(v) for v in v2]); F = np.array([t for t in f]); src = {k: i for i, o in enumerate(orig) for k in o}
    mid = P[F].mean(1).astype(int); F = F[a[np.clip(mid[:, 1], 0, 2047), np.clip(mid[:, 0], 0, 2047)]]
    c0 = [src[ncut + i] for i in range(len(cut))]
    # split along the cut: those below get points of their own
    P = np.concatenate([P, P[c0[1:-1]]]); twin = {c: len(P) - len(c0) + 2 + i for i, c in enumerate(c0[1:-1])}; below = signed(P[F].mean(1), CUT) > 0
    for t in np.nonzero(below)[0]: F[t] = [twin.get(i, i) for i in F[t]]
    low = [c0[0]] + [twin[c] for c in c0[1:-1]] + [c0[-1]]; under = np.zeros(len(P), bool); under[[i for i in low[1:-1]]] = True; under |= signed(P, CUT) > .5; under[c0] = False; under[low[1:-1]] = True
    rr = np.hypot(*(P - C).T); disc = np.minimum(1, rr / R); z = relief(C + (P - C) * (np.minimum(rr, R * .999) / np.maximum(rr, 1e-6))[:, None], detail)
    for c, e in EYES: k = np.sqrt((((P - c) / e) ** 2).sum(1)); z -= .085 * np.clip((1.04 - k) / .26, 0, 1)
    # the crown bends to and fro, each ray as it dried
    who = np.full(len(P), -1); W = {}; ix = np.clip(P.astype(int), 0, 2047); out_ = rr > R * 1.0; info = {}
    for j, (i, root, tip) in enumerate(rays):
        dl = nd.distance_transform_edt(lab != i)[::1, ::1]; info[j] = (root, tip)
        W[j] = dl[ix[:, 1], ix[:, 0]]
    M = np.stack([W[j] for j in range(len(rays))], 1); who[out_] = np.argmin(M[out_], 1); side = np.zeros(len(P)); along = np.zeros(len(P))
    for j, (root, tip) in info.items():
        m = who == j; u = tip - C; L = np.linalg.norm(u) - R; u /= np.linalg.norm(u); q = P[m] - C; along[m] = np.clip((rr[m] - R) / L, 0, 1); w = np.array([-u[1], u[0]]); side[m] = (P[m] - root) @ w / 60
        bend = [.050, -.060, .085, -.030, .065, -.075, .020][j % 7] * (.7 + .3 * L / 300); z[m] += bend * along[m] ** 1.6 + .016 * np.cos(side[m] * 2.2 + j) * np.clip(along[m] * 5, 0, 1) * (1 - .6 * along[m])
    z -= .012 * np.clip((rr - R) / 40, 0, 1)
    X = np.c_[(P[:, 0] - C[0]) * S, (C[1] - P[:, 1]) * S, z] + HEAD; uv = np.c_[P[:, 0] / 2048, 1 - P[:, 1] / 2048]
    # weights: the jaw takes what is below the cut, less and less towards its ends and up the cheeks
    x = P[:, 0]; ends = np.clip(np.minimum(x - (CUT[0, 0] - 150 * np.clip(signed(P, CUT) / 200, 0, 1)), (CUT[-1, 0] + 150 * np.clip(signed(P, CUT) / 200, 0, 1)) - x) / 330, 0, 1); ends = np.sin(ends * np.pi / 2) ** 1.5; ends = ends * (1 - .42 * np.clip((rr / R - .70) / .30, 0, 1) ** 1.5)
    jaw = np.where(under, ends, 0.); lower_ray = np.array([jaw[np.argmin(np.hypot(*(P[:, :] - info[j][0]).T))] if info[j][0][1] > C[1] else 0 for j in info])
    weights = []
    for i in range(len(P)):
        if who[i] < 0: weights.append({'Cabeza': 1 - jaw[i], 'Mandibula': jaw[i]}); continue
        j = who[i]; t = along[i]; a_ = np.clip(t / .22, 0, 1); b_ = np.clip((t - .40) / .35, 0, 1); weights.append({'Cabeza': (1 - a_) * (1 - jaw[i]), 'Mandibula': (1 - a_) * jaw[i], f'Rayo{j + 1:02d}a': a_ * (1 - b_), f'Rayo{j + 1:02d}b': a_ * b_})
    # the backs of the rays
    ftri = [list(t) for t in F]; rim = (rr > R * .955); back = {}
    X, uv = list(X), list(uv)
    for t in F:
        if rim[t].all():
            for i in t:
                if i not in back: back[i] = len(X); X.append(X[i] - V(0, 0, .007)); uv.append(uv[i]); weights.append(weights[i])
            ftri.append([back[t[0]], back[t[2]], back[t[1]]])
    # and the inside of its mouth, from one row of teeth to the other
    rows, n, depth = [c0], len(c0), [.014, .05, .125, .175, .175, .125, .05, .014]; dark = np.array([736 / 2048, 1 - 846 / 2048]); mid_ = np.array([X[i] for i in c0]).mean(0)
    for k, dd in enumerate(depth):
        row, t = [], (k + 1) / (len(depth) + 1); updown = .055 * np.sin(np.pi * 2 * t) * (dd > .02)
        for m, (i, l) in enumerate(zip(c0, low)):
            if m in (0, n - 1): row.append(i); continue
            taper = np.sin(np.pi * m / (n - 1)) ** .6; p = lerp(X[i], X[l], t) + V(0, updown * taper, -dd * taper); j_ = jaw[l] * np.clip((t - .15) / .7, 0, 1); row.append(len(X)); X.append(p); uv.append(uv[i] + (dark - uv[i]) * 0 if dd < .02 else dark); weights.append({'Cabeza': 1 - j_, 'Mandibula': j_})
        rows.append(row)
    rows.append(low)
    for A_, B_ in zip(rows, rows[1:]):
        for m in range(n - 1): ftri += [t for t in ([A_[m], A_[m + 1], B_[m + 1]], [A_[m], B_[m + 1], B_[m]]) if len(set(t)) == 3]
    pos = lambda p, zz=0.: V((p[0] - C[0]) * S, (C[1] - p[1]) * S, zz) + HEAD
    F = np.array(ftri); X = np.array(X); uv = np.array(uv)
    # image rows run downwards: turn every triangle of the front to face forwards
    nf = len(below); g = np.cross(X[F[:nf, 1]] - X[F[:nf, 0]], X[F[:nf, 2]] - X[F[:nf, 0]])
    if np.median(g[:, 2]) < 0: F = F[:, [0, 2, 1]]
    bones = {}
    for j, (root, tip) in info.items():
        u = (tip - C) / np.linalg.norm(tip - C); p0 = pos(C + u * R * 1.0); L = np.linalg.norm(tip - C) * S - DISC; d3 = V(u[0], -u[1], 0); parent = 'Mandibula' if lower_ray[j] > .5 else 'Cabeza'
        bones[f'Rayo{j + 1:02d}a'] = (parent, p0, p0 + d3 * L * .5); bones[f'Rayo{j + 1:02d}b'] = (f'Rayo{j + 1:02d}a', p0 + d3 * L * .5, p0 + d3 * L)
    ray_faces = {j: [t for t in range(len(F)) if (who[F[t][F[t] < len(who)]] == j).all() and (F[t] < len(who)).all()] for j in info}
    return dict(X=X, F=F, uv=uv, W=weights, bones=bones, rays=ray_faces, alpha=a)


if __name__ == '__main__':
    import time; t = time.time(); q = build('/mnt/project-files/sol/fuente/cara.png'); print(q['X'].shape, q['F'].shape, len(q['bones']) // 2, 'rays', round(time.time() - t, 1)); import pickle; pickle.dump(q, open('/tmp/sol/face.pkl', 'wb'))
