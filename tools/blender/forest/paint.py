"""What the forest is covered with: bark, a branch of needles, a frond, and what lies on the ground.
Everything is drawn here, from nothing. python3 paint.py OUT_DIR [NAME...]"""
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


def oakbark(h=1024, w=512):
    """Long ridges that part and meet again, with deep cracks between them and across them."""
    yy, xx = np.mgrid[0:h, 0:w].astype(float); bend = (noise(h, w, 7, 3) - .5) * 95 + (noise(h, w, 20, 8) - .5) * 34
    n = 9; u = (xx + bend) / w * n; ridge = np.abs(np.sin(np.pi * u)) ** .55
    u2 = (xx - bend * .8) / w * 6 + .3; ridge = np.minimum(ridge, .25 + np.abs(np.sin(np.pi * u2)) ** .5)
    across = noise(h, w, 34, 7, 3); cut = np.clip((np.abs(across - .5) - .012) * 26, 0, 1); fine = noise(h, w, 128, 90, 3); fibre = noise(h, w, 12, 100, 3)
    height = np.clip(ridge * (.55 + .45 * cut) + .16 * (fibre - .5) + .1 * (fine - .5), 0, 1)
    c = ramp(height * .75 + .5 * (noise(h, w, 9, 6, 5) - .5), (30, 25, 21), (74, 64, 54), (112, 100, 86), (150, 139, 122)) * (1 + .4 * (fine - .5) + .5 * (np.roll(height, 3, 0) - height))[..., None]
    lichen = np.clip((noise(h, w, 7, 4, 5) - .56) * 9, 0, 1) * np.clip((fine - .36) * 5, 0, 1) * np.clip(height * 1.6 - .5, 0, 1)
    c += (np.array([140, 152, 116]) - c) * (.6 * lichen)[..., None]; save('oakbark', c, np.clip(height, .02, 1) * 255, 80)


def birchbark(h=1024, w=512, S=2):
    """White, peeling round, with its dark mouths, and black and broken where a bough was."""
    r = np.random.default_rng(21); a = noise(h, w, 24, 3, 5); fine = noise(h, w, 128, 64, 3)
    base = ramp(.55 + .9 * (a - .5) + .25 * (fine - .5), (186, 176, 160), (222, 217, 206), (240, 238, 231)); im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).resize((w * S, h * S), Image.BICUBIC); d = ImageDraw.Draw(im); W, H = w * S, h * S
    for _ in range(420):
        x, y, L, t = r.random() * W, r.random() * H, r.uniform(8, 74) * S * r.random() ** .6 + 5, r.uniform(1, 3.4) * S; c = tuple(int(v * r.uniform(.7, 1.3)) for v in (72, 60, 52))
        for ox in (-W, 0, W): d.ellipse((x + ox - L / 2, y - t / 2, x + ox + L / 2, y + t / 2), fill=c)
    for _ in range(11):
        x, y, R = r.random() * W, r.uniform(.06, .94) * H, r.uniform(12, 32) * S
        for ox in (-W, 0, W):
            for k in range(70):
                q = r.normal(0, .36, 2); d.ellipse((x + ox + q[0] * R * 1.5 - 5, y + abs(q[0]) * R * .9 + q[1] * R * .5 - 5, x + ox + q[0] * R * 1.5 + r.uniform(5, 26), y + abs(q[0]) * R * .9 + q[1] * R * .5 + r.uniform(3, 11)), fill=(38, 32, 30))
    c = np.asarray(im.resize((w, h), Image.LANCZOS)).astype(float); peel = np.clip((noise(h, w, 40, 2, 3) - .62) * 9, 0, 1); c += (np.array([196, 150, 118]) - c) * (.5 * peel)[..., None]
    save('birchbark', c, np.clip(.4 + .5 * c[..., 0] / 255 + .15 * (fine - .5), .02, 1) * 255, 80)


def outline(kind, L):
    """Half a leaf along x, from its stalk."""
    t = np.linspace(0, 1, 26)
    if kind == 'oak': w = .30 * np.sin(np.pi * t ** 1.35) ** .8 * (.72 + .34 * np.cos(t * 2 * np.pi * 3.6 + .6)) + .012
    elif kind == 'birch': w = .36 * np.sin(np.pi * t ** .62) ** 1.15 * (1 + .1 * np.sign(np.sin(t * 60)))
    elif kind == 'hazel': w = .42 * np.sin(np.pi * t ** .85) ** .75 * (1 + .06 * np.sign(np.sin(t * 50)))
    else: w = .27 * np.sin(np.pi * t ** .7) * (1 + .1 * np.sign(np.sin(t * 55)))
    return t * L, w * L


def leaf(d, x, y, a, L, kind, c, S, r):
    t, w = outline(kind, L); ca, sa = np.cos(a), np.sin(a); pt = lambda u, v: (x + ca * u - sa * v, y + sa * u + ca * v); f = lambda k: tuple(int(np.clip(v * k, 0, 255)) for v in c) + (255,)
    k = r.uniform(.86, 1.1); d.polygon([pt(u, v) for u, v in zip(t, w)] + [pt(u, 0) for u in t[::-1]], fill=f(k * 1.1)); d.polygon([pt(u, -v) for u, v in zip(t, w)] + [pt(u, 0) for u in t[::-1]], fill=f(k * .86))
    d.line([pt(0, 0), pt(L * .94, 0)], fill=f(1.45), width=max(1, round(.9 * S)))
    for i in range(3, 22, 4):
        for e in (-1, 1): d.line([pt(t[i], 0), pt(t[min(25, i + 3)], e * w[min(25, i + 2)] * .8)], fill=f(1.24), width=max(1, round(.5 * S)))


def cluster(kind, tones, size, count, seed, n=512, S=3, thorn=False):
    """The end of a bough: twigs from the middle outwards, and what grows on them, as one picture."""
    r = np.random.default_rng(seed); N = n * S; im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im); at = []
    for k in range(9 if not thorn else 6):
        a = k / (9 if not thorn else 6) * 6.283 + r.normal(0, .25); x = y = N / 2; L = N * r.uniform(.27, .4); pts = [(x, y)]
        for q in range(9): a += r.normal(0, .17); x += np.cos(a) * L / 9; y += np.sin(a) * L / 9; pts.append((x, y)); at += [(x, y, a + e * r.uniform(.4, 1.2)) for e in (-1, 1)] if q else []
        at.append((x, y, a)); d.line(pts, fill=(82, 66, 50, 255), width=round(2.6 * S), joint='curve')
    r.shuffle(at); jobs = [at[i % len(at)] for i in range(count)]
    for i, (x, y, a) in enumerate(jobs):
        L = size * S * r.uniform(.7, 1.15); a += r.normal(0, .5) * (i >= len(at)); x += r.normal(0, 5 * S) * (i >= len(at)); y += r.normal(0, 5 * S) * (i >= len(at)); lit = .62 + .45 * i / len(jobs)
        ex, ey = x + np.cos(a) * L * 1.1, y + np.sin(a) * L * 1.1
        if min(ex, ey) < 8 * S or max(ex, ey) > N - 8 * S: continue
        leaf(d, x, y, a, L, kind, np.array(tones[r.integers(len(tones))]) * lit, S, r)
    return im.resize((n, n), Image.LANCZOS)


def sheet(name, four, tone, quality=84):
    im = Image.new('RGBA', (1024, 1024))
    for k, i in enumerate(four): im.paste(i, ((k % 2) * 512, (k // 2) * 512))
    rgb, al = bleed(im, np.array(tone, float)); save(name, rgb, np.clip((al - 10) * 1.5, 0, 255), quality)


def leaves():
    sheet('leaves', (cluster('oak', [(86, 110, 40), (104, 124, 46), (74, 96, 38), (128, 126, 48)], 86, 150, 5), cluster('birch', [(128, 150, 54), (146, 162, 62), (112, 138, 50), (172, 160, 60)], 46, 210, 6),
                     cluster('hazel', [(98, 128, 52), (112, 142, 58), (84, 114, 48)], 100, 95, 7), cluster('bramble', [(70, 98, 42), (86, 112, 46), (112, 92, 48)], 74, 130, 8, thorn=True)), (92, 116, 46))


def blade(d, x, y, a, L, w, c, S, r, droop=.5):
    pts = []; k = 10
    for i in range(k + 1): pts.append((x, y, a)); x += np.sin(a) * L / k; y -= np.cos(a) * L / k; a += droop / k * np.sign(a or 1) * (1 + i / 4)
    left = [(px - np.cos(q) * w * (1 - i / k) ** .7, py - np.sin(q) * w * (1 - i / k) ** .7) for i, (px, py, q) in enumerate(pts)]; right = [(px + np.cos(q) * w * (1 - i / k) ** .7, py + np.sin(q) * w * (1 - i / k) ** .7) for i, (px, py, q) in enumerate(pts)]
    v = r.uniform(.75, 1.2); f = lambda m: tuple(int(np.clip(t * v * m, 0, 255)) for t in c) + (255,); mid = [(p[0], p[1]) for p in pts]; d.polygon(left + mid[::-1], fill=f(.88)); d.polygon(right + mid[::-1], fill=f(1.1))
    return pts


def plants(n=512, S=3):
    """Grass, wood anemones, foxgloves and reeds, each standing on the lower edge of its quarter."""
    N = n * S; out = []
    def new(): im = Image.new('RGBA', (N, N)); return im, ImageDraw.Draw(im)
    r = np.random.default_rng(31); im, d = new()
    for _ in range(95): x = r.normal(.5, .13); blade(d, x * N, N, (x - .5) * 2.6 + r.normal(0, .16), N * r.uniform(.4, .9), 2.6 * S, [(118, 134, 60), (96, 120, 52), (150, 146, 82)][r.integers(3)], S, r, r.uniform(.3, 1.3))
    out.append(im); im, d = new()
    for _ in range(26):
        x, y = N * r.uniform(.12, .88), N * r.uniform(.55, .8); d.line((N * .5 + (x - N * .5) * .6, N, x, y), fill=(92, 104, 52, 255), width=2 * S)
        for a in np.arange(5) * 1.256 + r.random() * 6: leaf(d, x, y, a, N * r.uniform(.07, .1), 'bramble', np.array((86, 118, 54)) * r.uniform(.75, 1.15), S, r)
    for _ in range(12):
        x, y = N * r.uniform(.14, .86), N * r.uniform(.2, .52); d.line((N * .5 + (x - N * .5) * .7, N, x, y), fill=(112, 104, 62, 255), width=round(1.7 * S)); R = N * r.uniform(.038, .055)
        for a in np.arange(6) * 1.047 + r.random():
            cx, cy = x + np.cos(a) * R * .75, y + np.sin(a) * R * .5; v = int(r.uniform(218, 250)); d.ellipse((cx - R * .55, cy - R * .4, cx + R * .55, cy + R * .4), fill=(v, v, min(255, v + 4), 255), outline=(188, 186, 196, 255))
        d.ellipse((x - R * .28, y - R * .2, x + R * .28, y + R * .2), fill=(216, 196, 74, 255))
    out.append(im); im, d = new()
    for _ in range(16): a = r.uniform(-1.4, 1.4); leaf(d, N * .5, N * .97, -1.571 + a, N * r.uniform(.22, .36), 'plain', np.array((104, 132, 70)) * r.uniform(.75, 1.1), S, r)
    for x0, top, lean in ((.5, .06, .02), (.37, .3, -.1), (.66, .24, .1)):
        for k in range(60):
            t = k / 59; y = N * (.96 - (.96 - top) * t); x = N * (x0 + lean * t * t + (.5 - x0) * (1 - t) ** 3); d.ellipse((x - 2.4 * S, y - 3 * S, x + 2.4 * S, y + 3 * S), fill=(118, 134, 78, 255))
            if t < .34 or k % 2: continue
            q = (t - .34) / .66; L = N * (.088 - .062 * q); e = 1 if (k // 2) % 2 else -1
            for m in range(8): f = m / 7; w = L * (.2 + .2 * f); bx, by = x + e * L * f * .75, y + L * f * .75; g = 1 - .25 * f + r.normal(0, .02); d.ellipse((bx - w, by - w * .8, bx + w, by + w * .8), fill=(int(182 * g), int(92 * g), int(158 * g), 255))
            d.ellipse((bx - w * .7, by - w * .35, bx + w * .7, by + w * .6), fill=(226, 190, 214, 255))
    out.append(im); im, d = new()
    for k in range(34):
        x = r.normal(.5, .15); pts = blade(d, x * N, N, (x - .5) * .9 + r.normal(0, .05), N * r.uniform(.6, .97), 3.4 * S, [(120, 132, 74), (148, 142, 92), (98, 116, 62)][r.integers(3)], S, r, r.uniform(.05, .4))
        if k % 5 == 0: px, py, a = pts[8]; d.line((px, py, px + np.sin(a) * 52 * S, py - np.cos(a) * 52 * S), fill=(86, 58, 40, 255), width=11 * S)
    out.append(im); sheet('plants', [i.resize((n, n), Image.LANCZOS) for i in out], (108, 124, 60))


def fall(n=1024, S=2):
    """Under the oaks: last year's leaves, one over another."""
    N = n * S; r = np.random.default_rng(51); im = Image.fromarray(np.clip(ramp(noise(n, n, 6, 6, 6), (40, 30, 22), (62, 46, 32), (80, 60, 40)), 0, 255).astype(np.uint8)).resize((N, N)).convert('RGBA'); d = ImageDraw.Draw(im)
    for i in range(3600):
        x, y, a, L = r.random() * N, r.random() * N, r.random() * 6.3, r.uniform(44, 78) * S * .8; c = np.array([(142, 98, 58), (166, 122, 76), (116, 78, 50), (150, 116, 84), (96, 68, 48), (176, 140, 92)][r.integers(6)]) * (.5 + .5 * i / 3600)
        for ox in ((0,) if L < x < N - L else (-N, 0, N)):
            for oy in ((0,) if L < y < N - L else (-N, 0, N)): leaf(d, x + ox, y + oy, a, L, 'oak' if i % 4 else 'birch', c, S, np.random.default_rng(i))
    save('fall', np.asarray(im.convert('RGB').resize((n, n), Image.LANCZOS)).astype(float) * (.84 + .32 * noise(n, n, 5, 5, 4))[..., None], quality=76)


ALL = dict(bark=bark, branch=branch, frond=frond, litter=litter, oakbark=oakbark, birchbark=birchbark, leaves=leaves, plants=plants, fall=fall)
for f in sys.argv[2:] or ALL: ALL[f]()
