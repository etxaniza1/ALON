"""What the forest is covered with: bark, a branch of needles, a frond, and what lies on the ground.
Everything is drawn here, from nothing. python3 paint.py OUT_DIR"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, zoom
from scipy.spatial import cKDTree

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(41)


def noise(h, w, cells_y, cells_x, octaves=4):
    """Smooth noise that repeats at its edges, 0 to 1."""
    out, amp, total = np.zeros((h, w)), 1., 0.
    for o in range(octaves):
        cy, cx = cells_y * 2 ** o, cells_x * 2 ** o
        if cy > h or cx > w: break
        g = rng.random((cy, cx)); g = np.pad(g, ((3, 3), (3, 3)), mode='wrap')
        z = zoom(g, (h / cy, w / cx), order=3, mode='grid-wrap', grid_mode=True)
        oy, ox = round(3 * h / cy), round(3 * w / cx)
        out += amp * z[oy:oy + h, ox:ox + w]; total += amp; amp *= .5
    return out / total


def ramp(t, *stops):
    t = np.clip(t, 0, 1)[..., None]; k = np.linspace(0, 1, len(stops)); s = np.array(stops, float); out = np.zeros(t.shape[:2] + (3,))
    for i in range(3): out[..., i] = np.interp(t[..., 0], k, s[:, i])
    return out


def save(name, rgb, alpha=None, quality=86):
    a = np.clip(rgb, 0, 255).astype(np.uint8)
    im = Image.fromarray(a if alpha is None else np.dstack([a, np.clip(alpha, 0, 255).astype(np.uint8)]))
    im.save(OUT / f'{name}.webp', quality=quality, method=6, exact=True); im.save(OUT / f'{name}.png')


def bark(h=1024, w=512):
    """Plates, longer than they are wide, with dark gaps between them. The height of it goes in the alpha."""
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    n = 150; p = np.c_[rng.random(n) * w, rng.random(n) * h]; S = np.array([1., .36])
    tiles = np.concatenate([p + [i * w, j * h] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    bend = (noise(h, w, 8, 4) - .5) * 60; bend2 = (noise(h, w, 24, 10) - .5) * 26
    d, i = cKDTree(tiles * S).query(np.c_[(xx + bend + bend2).ravel(), (yy + bend * .7).ravel()] * S, k=2)
    gap = (d[:, 1] - d[:, 0]).reshape(h, w); which = (i[:, 0] % n).reshape(h, w); one = rng.random(n)[which]
    fibre = noise(h, w, 10, 90, 3); fine = noise(h, w, 128, 128, 3); flake = noise(h, w, 30, 16, 4)
    top = np.clip(gap / 15, 0, 1) ** .7
    height = top * (.55 + .3 * one + .3 * (flake - .5)) + .16 * (fibre - .5) + .08 * (fine - .5)
    c = ramp(.15 + .55 * one + .7 * (flake - .5) + .35 * (fibre - .5), (84, 62, 50), (124, 96, 78), (150, 122, 101), (172, 148, 128))
    c = c * (.62 + .38 * top)[..., None] + np.array([34, 24, 19]) * ((1 - top) * .4)[..., None]
    c *= (1 + .3 * (fine - .5) + .25 * (np.roll(height, 2, 0) - height))[..., None]
    lichen = np.clip((noise(h, w, 6, 4, 5) - .6) * 9, 0, 1) * np.clip((fine - .4) * 5, 0, 1) * top
    c += (np.array([146, 156, 128]) - c) * (.5 * lichen)[..., None]
    save('bark', c, np.clip(height, .02, 1) * 255)


def twig(d, x, y, a, length, colour, seed, needle, S):
    """A shoot and the needles all round it."""
    r = np.random.default_rng(seed); steps = int(length / (2.1 * S))
    for k in range(steps):
        t = k / max(1, steps - 1); a += r.normal(0, .03); x2, y2 = x + np.cos(a) * 2.1 * S, y + np.sin(a) * 2.1 * S
        d.line((x, y, x2, y2), fill=(92, 66, 44, 255), width=max(1, round((2.6 - 1.7 * t) * S)))
        for side in (-1, 1):
            for _ in range(2):
                ang = a + side * r.uniform(.35, 1.15) * (1 - .45 * t); L = needle * r.uniform(.65, 1.1) * S * (1 - .25 * t); v = r.uniform(.6, 1.25)
                col = tuple(int(np.clip(c * v + r.normal(0, 7), 0, 255)) for c in colour)
                d.line((x, y, x + np.cos(ang) * L, y + np.sin(ang) * L), fill=(*col, 255), width=max(1, round(.95 * S)))
        x, y = x2, y2


def bleed(im, tone):
    """Colour under what is clear, so that no edge is dark."""
    a = np.asarray(im).astype(float); al = a[..., 3:] / 255; rgb = a[..., :3] * al; out = rgb.copy(); w = al.copy()
    for s in (1.5, 4, 12):
        g = gaussian_filter(rgb, (s, s, 0)); gw = gaussian_filter(al, (s, s, 0)); out += g * .05; w += gw * .05
    return np.where(w > 1e-3, out / np.maximum(w, 1e-3), tone), a[..., 3]


def branch(w=512, h=512, S=3):
    """A bough from the left edge to the right, shoots along both its sides."""
    im = Image.new('RGBA', (w * S, h * S)); d = ImageDraw.Draw(im); y = h * S / 2; x, a = 0., 0.
    r = np.random.default_rng(3); pts = []
    for k in range(60): pts.append((x, y, a)); a += r.normal(-.002, .03) - (y / (h * S) - .5) * .05; x += w * S * .9 / 60 * np.cos(a); y += w * S * .9 / 60 * np.sin(a)
    jobs = []
    for k in range(4, 60, 2):
        px, py, pa = pts[k]; t = k / 60
        for side in (-1, 1):
            L = (215 * (1 - t) ** .75 * min(1, .35 + t * 2.6) + 34) * r.uniform(.72, 1.1); jobs.append((px, py, pa + side * r.uniform(.62, .95), L * S, t))
    r.shuffle(jobs)
    for i, (px, py, pa, L, t) in enumerate(jobs):
        tone = np.array([(58, 86, 48), (72, 102, 52), (88, 116, 58), (50, 78, 50)][i % 4]) * r.uniform(.85, 1.12); twig(d, px, py, pa, L, tone, 100 + i, 24, S)
        if L > 90 * S:
            for s2 in (-1, 1): twig(d, px + np.cos(pa) * L * .45, py + np.sin(pa) * L * .45, pa + s2 * .6, L * .42, tone * 1.06, 400 + i * 2 + s2, 22, S)
    twig(d, *pts[-1], 30 * S, (86, 112, 58), 9, 24, S)
    for (ax, ay, _), (bx, by, _) in zip(pts, pts[1:]): d.line((ax, ay, bx, by), fill=(84, 62, 46, 255), width=max(1, round((7 - 5.5 * ax / (w * S)) * S)))
    im = im.resize((w, h), Image.LANCZOS); rgb, al = bleed(im, np.array([62, 88, 48.])); save('branch', rgb, np.clip((al - 10) * 1.5, 0, 255))


def frond(w=256, h=512, S=4):
    """Of a fern: from the bottom edge up."""
    im = Image.new('RGBA', (w * S, h * S)); d = ImageDraw.Draw(im); r = np.random.default_rng(8); cx = w * S / 2; n = 30
    for k in range(n):
        t = k / (n - 1); y = h * S * (.96 - .9 * t); L = w * S * .47 * np.sin(np.pi * min(1, .16 + t * .84) ** .8) ** .8 * (1 - .1 * r.random()) + 4 * S
        for side in (-1, 1):
            a = side * (1.42 - .5 * t); m = 13; v = r.uniform(.85, 1.15); col = np.array([92, 128, 50]) * v
            for j in range(m):
                q = j / m; px, py = cx + np.sin(a) * L * q, y - np.cos(a) * L * q - L * .1 * q * q; s = (1 - q) ** .7 * h * S * .032 + 1.2 * S
                for e in (-1, 1):
                    n_ = a + e * 1.05; c = tuple(int(np.clip(x_ * r.uniform(.86, 1.14), 0, 255)) for x_ in col); tx, ty = px + np.sin(n_) * s, py - np.cos(n_) * s; o = s * .3
                    d.polygon([(px - np.sin(a) * o, py + np.cos(a) * o), (tx, ty), (px + np.sin(a) * o * 1.3, py - np.cos(a) * o * 1.3)], fill=(*c, 255))
            d.line((cx, y, cx + np.sin(a) * L * .96, y - np.cos(a) * L * .96 - L * .09), fill=(104, 124, 58, 255), width=S)
    d.line((cx, h * S, cx, h * S * .07), fill=(124, 118, 66, 255), width=round(2.4 * S))
    im = im.resize((w, h), Image.LANCZOS); rgb, al = bleed(im, np.array([88, 118, 50.])); save('frond', rgb, np.clip((al - 10) * 1.5, 0, 255))


def litter(n=1024, S=2):
    """Years of needles, a few cones and twigs, and dark earth where they part."""
    N = n * S; base = ramp(noise(n, n, 6, 6, 6), (58, 40, 27), (84, 58, 37), (104, 74, 47)); im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).resize((N, N), Image.BICUBIC); r = np.random.default_rng(12)
    def layer(im, count, long, width, tones, dark):
        d = ImageDraw.Draw(im)
        for _ in range(count):
            x, y, a = r.random() * N, r.random() * N, r.random() * 6.3; L = long * S * r.uniform(.6, 1.2); b = a + r.normal(0, .22); m = (x + np.cos(a) * L / 2, y + np.sin(a) * L / 2); e = (m[0] + np.cos(b) * L / 2, m[1] + np.sin(b) * L / 2)
            c = np.array(tones[r.integers(len(tones))]) * r.uniform(.72, 1.18) * dark; c = tuple(int(min(255, v)) for v in c)
            for ox in ((0,) if L < x < N - L else (-N, 0, N)):
                for oy in ((0,) if L < y < N - L else (-N, 0, N)): d.line([(p + ox, q + oy) for p, q in ((x, y), m, e)], fill=c, width=width, joint='curve')
        return im
    tones = [(150, 101, 58), (171, 120, 70), (128, 84, 50), (186, 142, 90), (112, 78, 52)]
    im = layer(im, 15000, 30, 3, tones, .6); im = Image.blend(im, im.filter(ImageFilter.GaussianBlur(2)), .5)
    im = layer(im, 15000, 30, 3, tones, .8); im = layer(im, 9000, 31, 3, tones, 1.); im = layer(im, 60, 70, 8, [(96, 74, 58)], 1.)
    a = np.asarray(im.resize((n, n), Image.LANCZOS)).astype(float) * (.84 + .32 * noise(n, n, 5, 5, 4))[..., None]
    save('litter', a, quality=80)


for f in (bark, branch, frond, litter): f()
S = Image.new('RGB', (2048, 1024), (150, 175, 200)); x = 0
for n, w, h in (('bark', 512, 1024), ('branch', 512, 512), ('litter', 512, 512), ('frond', 256, 512)):
    i = Image.open(OUT / f'{n}.png'); i = i.resize((w, h)); S.paste(i.convert('RGB'), (x, 0), i if n in ('branch', 'frond') else None); x += w
S.save(OUT / 'sheet.jpg')
